// 상세페이지 프레임 → 최상위 섹션별 JPG(최적화) 저장
//   프레임 통 내보내기 → 섹션 y좌표로 자르기 → 품질82 · 프로그레시브 · 4:2:0 · 메타데이터 제거
// 사용: node bridge/sections.js "<Figma 링크 | 노드ID | 레이어 이름>" <저장폴더> [폭=1200] [품질=82]
//   레이어 이름은 현재 페이지에서 정확히 일치하는 1개만 허용 (여러 개면 후보 목록 출력 후 종료)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { run } = require('./client');
const [arg, outDir, W = '1200', Q = '82'] = process.argv.slice(2);
if (!arg || !outDir) { console.log('사용: node bridge/sections.js "<링크|노드ID|레이어이름>" <저장폴더> [폭] [품질]'); process.exit(1); }

const m = arg.match(/node-id=([0-9]+)[-:]([0-9]+)/) || arg.match(/^([0-9]+)[-:]([0-9]+)$/);
const nodeId = m ? `${m[1]}:${m[2]}` : null;
const width = +W;

const code = `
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
  .map(c => ({ name: c.name, top: c.absoluteBoundingBox.y - b.y, h: c.absoluteBoundingBox.height }))
  .sort((a, c) => a.top - c.top);
const img = await n.exportAsync({ format: 'JPG', constraint: { type: 'WIDTH', value: ${width} }, contentsOnly: true });
return { name: n.name, id: n.id, w: b.width, h: b.height, kids, __png: new Uint8Array(img) };`;

const safe = (s) => s.replace(/[\/\\:*?"<>|\n]/g, '_').trim().slice(0, 40) || 'section';
const mb = (n) => (n / 1e6).toFixed(2) + 'MB';

run(code).then(({ result: r, png }) => {
  const raw = path.join(outDir, '원본'), opt = path.join(outDir, '최적화');
  fs.mkdirSync(raw, { recursive: true });
  fs.rmSync(opt, { recursive: true, force: true }); fs.mkdirSync(opt, { recursive: true });
  const full = path.join(raw, `00_전체_${safe(r.name)}.jpg`);
  fs.writeFileSync(full, png);
  const H = +execFileSync('magick', ['identify', '-format', '%h', full]).toString();
  const s = width / r.w;
  const kids = r.kids.length ? r.kids : [{ name: r.name, top: 0 }];
  const tops = kids.map((k) => Math.max(0, Math.round(k.top * s))).concat([H]);
  let total = 0;
  const files = [];
  console.log(`프레임 "${r.name}" (${r.id}) ${Math.round(r.w)}x${Math.round(r.h)} → 섹션 ${kids.length}개`);
  kids.forEach((k, i) => {
    const y = tops[i], h = tops[i + 1] - y; if (h <= 0) return;
    const out = path.join(opt, `${String(i + 1).padStart(2, '0')}_${safe(k.name)}.jpg`);
    execFileSync('magick', [full, '-crop', `${width}x${h}+0+${y}`, '+repage', '-strip', '-interlace', 'Plane',
      '-sampling-factor', '4:2:0', '-quality', Q, out]);
    const sz = fs.statSync(out).size; total += sz;
    files.push({ file: path.basename(out), w: width, h, bytes: sz });
    console.log(`${path.basename(out)}  ${width}x${h}  ${mb(sz)}`);
  });
  const fullSz = fs.statSync(full).size;
  console.log(`합계: 통이미지 ${mb(fullSz)} → 섹션 ${mb(total)}  (${path.resolve(opt)})`);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify({
    frame: r.name, nodeId: r.id, width, quality: +Q, exportedAt: new Date().toISOString(), originalBytes: fullSz, totalBytes: total, files,
  }, null, 1));
}).catch((e) => { console.log('실패:', e.message); process.exit(1); });
