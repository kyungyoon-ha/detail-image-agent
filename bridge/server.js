// 로컬 브릿지 서버 (localhost 전용)
//   GET  /next        플러그인이 다음 작업을 가져감
//   POST /enqueue     스크립트가 작업을 넣음 {id, code}
//   POST /result      플러그인이 결과를 보냄 {id, ok, result, error, png}
//   GET  /result?id=  스크립트가 결과를 가져감 (없으면 204)
//   GET  /health      서버·플러그인 연결 상태
const http = require('http');
const PORT = +process.env.BRIDGE_PORT || 38917;
const queue = [];
const results = new Map();
let lastPoll = 0;

function body(req) {
  return new Promise((ok) => { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => ok(b)); });
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x');

  if (url.pathname === '/health') {
    const ago = lastPoll ? Date.now() - lastPoll : null;
    return json(res, 200, { app: 'lokalpage-bridge', plugin: ago !== null && ago < 5000, lastPollMsAgo: ago, queued: queue.length });
  }
  if (url.pathname === '/next') {
    lastPoll = Date.now();
    const j = queue.shift();
    if (!j) { res.writeHead(204); return res.end(); }
    return json(res, 200, j);
  }
  if (url.pathname === '/enqueue' && req.method === 'POST') {
    queue.push(JSON.parse(await body(req)));
    return json(res, 200, { ok: true });
  }
  if (url.pathname === '/result' && req.method === 'POST') {
    const j = JSON.parse(await body(req));
    results.set(j.id, j);
    return json(res, 200, { ok: true });
  }
  if (url.pathname === '/result' && req.method === 'GET') {
    const id = url.searchParams.get('id');
    if (!results.has(id)) { res.writeHead(204); return res.end(); }
    const j = results.get(id); results.delete(id);
    return json(res, 200, j);
  }
  res.writeHead(404); res.end();
}).listen(PORT, '127.0.0.1', () => console.log(`브릿지 서버 켜짐 :${PORT}`));
