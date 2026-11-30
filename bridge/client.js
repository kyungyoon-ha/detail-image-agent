// 브릿지 클라이언트: Figma 플러그인 안에서 code를 실행하고 결과를 돌려받는다.
const http = require('http');
const PORT = +process.env.BRIDGE_PORT || 38917;

function request(method, path, data) {
  return new Promise((ok, fail) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path, method }, (res) => {
      let b = ''; res.on('data', (d) => (b += d));
      res.on('end', () => ok({ status: res.statusCode, body: b }));
    });
    req.on('error', fail);
    req.end(data ? JSON.stringify(data) : undefined);
  });
}

async function health() {
  try {
    const r = await request('GET', '/health');
    const j = JSON.parse(r.body);
    return j.app === 'lokalpage-bridge' ? j : { foreign: true };
  } catch { return null; }
}

// code: async 함수 본문 (figma 사용 가능). 이미지 바이트는 결과 객체의 __png 필드(Uint8Array)로 반환.
async function run(code, timeoutMs = 420000) {
  const h = await health();
  if (!h) throw new Error('서버 안 켜짐 → ./scripts/start.sh');
  if (h.foreign) throw new Error('38917 포트를 다른(구버전) 서버가 쓰는 중 → 그 서버 종료 후 ./scripts/start.sh');
  if (!h.plugin) throw new Error('Figma 플러그인 연결 안 됨 → Figma 데스크톱에서 Plugins → Development → Lokalpage bridge 실행');
  const id = 'j' + Date.now() + Math.random().toString(36).slice(2, 6);
  await request('POST', '/enqueue', { id, code: 'try{' + code + '\n}catch(e){return {err:String(e.message||e)}}' });
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await request('GET', '/result?id=' + id);
    if (r.status === 200) {
      const j = JSON.parse(r.body);
      if (!j.ok) throw new Error(j.error);
      if (j.result && j.result.err) throw new Error(j.result.err);
      return { result: j.result, png: j.png ? Buffer.from(j.png, 'base64') : null };
    }
    await new Promise((s) => setTimeout(s, 400));
  }
  throw new Error('시간초과 — Figma 플러그인 창이 열려 있는지 확인');
}

module.exports = { run, health };
