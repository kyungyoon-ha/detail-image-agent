// 상세페이지 프레임 → 최상위 섹션(자식 레이어)별로 하나씩 내보내기
//   원본/   : 섹션별 Figma 기본 JPG (가로 [폭]px) — `--png` 붙이면 무손실 PNG (Figma PNG 인코딩이 ~6배 느림)
//   최적화/ : 섹션별 JPG (품질[품질] · 프로그레시브 · 4:2:0 · 메타데이터 제거)
//   프레임 통으로는 내보내지 않는다 (Figma 한 장 최대 32768px 제한 때문에 긴 상세페이지가 깨짐)
// 사용: node bridge/sections.js "<Figma 링크 | 노드ID | 레이어 이름>" <저장폴더> [폭=1200] [품질=82]
//   레이어 이름은 현재 페이지에서 정확히 일치하는 1개만 허용 (여러 개면 후보 목록 출력 후 종료)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { run } = require('./client');
const argv = process.argv.slice(2);
const usePng = argv.includes('--png');
const [arg, outDir, W = '1200', Q = '82'] = argv.filter((a) => a !== '--png');
const fmt = usePng ? 'PNG' : 'JPG', ext = usePng ? '.png' : '.jpg';
if (!arg || !outDir) { console.log('사용: node bridge/sections.js "<링크|노드ID|레이어이름>" <저장폴더> [폭] [품질]'); process.exit(1); }

const m = arg.match(/node-id=([0-9]+)[-:]([0-9]+)/) || arg.match(/^([0-9]+)[-:]([0-9]+)$/);
const nodeId = m ? `${m[1]}:${m[2]}` : null;
const width = +W;

// 1) 프레임·섹션 정보 조회 (섹션 없으면 프레임 자체를 1장으로)
const infoCode = `
let n;
if (${JSON.stringify(nodeId)}) {
  n = await figma.getNodeByIdAsync(${JSON.stringify(nodeId)});
  if (!n) return { err: '노드 없음 ${nodeId} — 링크의 파일이 지금 Figma에 열린 파일인지 확인' };
} else {
  const name = ${JSON.stringify(arg)};
  const hits = figma.currentPage.findAll(x => ['FRAME','SECTION','GROUP','COMPONENT','INSTANCE'].includes(x.type) && x.name === name);
  if (hits.length !== 1) return { err: hits.length ? '같은 이름 ' + hits.length + '개: ' + hits.map(h => h.id + ' ' + Math.round(h.width) + 'x' + Math.round(h.height)).join(', ') + ' → 노드ID로 다시' : '현재 페이지에 "' + name + '" 레이어 없음 → node bridge/layers.js "' + name + '" --all 로 검색' };
  n = hits[0];
}
let p = n; while (p && p.type !== 'PAGE') p = p.parent; if (p && p !== figma.currentPage) await figma.setCurrentPageAsync(p);
const b = n.absoluteBoundingBox;
const kids = ('children' in n ? n.children : []).filter(c => c.visible && c.absoluteBoundingBox)
  .sort((a, c) => a.absoluteBoundingBox.y - c.absoluteBoundingBox.y);
return { name: n.name, id: n.id, w: b.width, h: b.height,
  kids: (kids.length ? kids : [n]).map(c => ({ id: c.id, name: c.name, w: c.absoluteBoundingBox.width, h: c.absoluteBoundingBox.height })) };`;

// 2) 섹션 전부를 한 번에 내보내기 → 바이트를 이어붙여 한 덩어리로 받고, 길이로 다시 나눈다 (섹션마다 왕복 X)
const exportAllCode = (items) => `
const lens = [], bufs = [];
for (const it of ${JSON.stringify(items)}) {
  const c = await figma.getNodeByIdAsync(it.id);
  if (!c) return { err: '섹션 노드 없음 ' + it.id };
  const b = await c.exportAsync({ format: '${fmt}', constraint: { type: 'WIDTH', value: it.w } });
  lens.push(b.length); bufs.push(b);
}
const all = new Uint8Array(lens.reduce((a, b) => a + b, 0));
let o = 0; for (const b of bufs) { all.set(b, o); o += b.length; }
return { lens, __png: all };`;

const pExec = require('util').promisify(require('child_process').execFile);
async function pool(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); } })); }

const safe = (s) => s.replace(/[\/\\:*?"<>|\n]/g, '_').trim().slice(0, 40) || 'section';
const mb = (n) => (n / 1e6).toFixed(2) + 'MB';

(async () => {
  const { result: r } = await run(infoCode);
  const raw = path.join(outDir, '원본'), opt = path.join(outDir, '최적화');
  for (const d of [raw, opt]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const s = width / r.w;
  console.log(`프레임 "${r.name}" (${r.id}) ${Math.round(r.w)}x${Math.round(r.h)} → 섹션 ${r.kids.length}개`);

  const t0 = Date.now();
  const { result: ex, png: blob } = await run(exportAllCode(r.kids.map((k) => ({ id: k.id, w: Math.max(1, Math.round(k.w * s)) }))));
  const t1 = Date.now();
  const files = new Array(r.kids.length);
  let off = 0;
  const jobs = r.kids.map((k, i) => {
    const base = `${String(i + 1).padStart(2, '0')}_${safe(k.name)}`;
    const src = path.join(raw, base + ext);
    fs.writeFileSync(src, blob.subarray(off, off + ex.lens[i])); off += ex.lens[i];
    return { i, base, src };
  });
  // 최적화는 CPU 코어 수만큼 동시에
  await pool(jobs, Math.max(2, require('os').cpus().length), async ({ i, base, src }) => {
    const out = path.join(opt, base + '.jpg');
    // 투명 부분은 흰 배경으로 (JPG는 투명 불가)
    await pExec('magick', [src, '-background', 'white', '-alpha', 'remove', '-alpha', 'off', '-strip', '-interlace', 'Plane',
      '-sampling-factor', '4:2:0', '-quality', Q, out]);
    const [w, h] = (await pExec('magick', ['identify', '-format', '%w %h', out])).stdout.split(' ').map(Number);
    files[i] = { file: path.basename(out), original: path.basename(src), w, h, bytes: fs.statSync(out).size, originalBytes: fs.statSync(src).size };
  });
  let rawTotal = 0, total = 0;
  for (const f of files) {
    rawTotal += f.originalBytes; total += f.bytes;
    console.log(`${f.file}  ${f.w}x${f.h}  ${mb(f.originalBytes)} → ${mb(f.bytes)}  (-${Math.round((1 - f.bytes / f.originalBytes) * 100)}%)`);
  }
  console.log(`시간: Figma 내보내기 ${((t1 - t0) / 1000).toFixed(1)}초 · 최적화 ${((Date.now() - t1) / 1000).toFixed(1)}초`);
  console.log(`합계: 원본 ${mb(rawTotal)} → 최적화 ${mb(total)}  (${Math.round((1 - total / rawTotal) * 100)}% 줄어듦)  ${path.resolve(opt)}`);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify({
    frame: r.name, nodeId: r.id, width, originalFormat: fmt, quality: +Q, exportedAt: new Date().toISOString(), originalBytes: rawTotal, totalBytes: total, files,
  }, null, 1));
})().catch((e) => { console.log('실패:', e.message); process.exit(1); });
