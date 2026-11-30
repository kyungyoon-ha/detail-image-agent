// 사용:
//   node bridge/layers.js                 현재 열린 파일/페이지 + 최상위 프레임 목록 + 선택된 레이어
//   node bridge/layers.js "<이름>"        현재 페이지에서 이름에 <이름>이 들어간 프레임/섹션/그룹 검색
//   node bridge/layers.js "<이름>" --all  모든 페이지에서 검색 (느릴 수 있음)
const { run } = require('./client');
const [q, flag] = process.argv.slice(2);

const code = `
const q = ${JSON.stringify(q || '')}, all = ${flag === '--all'};
const info = (n) => ({ id: n.id, name: n.name, type: n.type, w: Math.round(n.width), h: Math.round(n.height),
  sections: 'children' in n ? n.children.filter(c => c.visible).length : 0,
  page: (() => { let p = n; while (p && p.type !== 'PAGE') p = p.parent; return p ? p.name : ''; })() });
const page = figma.currentPage;
const out = { file: figma.root.name, page: page.name, selection: page.selection.map(info) };
if (!q) { out.top = page.children.filter(n => 'children' in n).map(info); return out; }
const types = ['FRAME', 'SECTION', 'GROUP', 'COMPONENT', 'INSTANCE'];
const match = n => types.includes(n.type) && n.name.toLowerCase().includes(q.toLowerCase());
let found = [];
if (all) { await figma.loadAllPagesAsync(); for (const p of figma.root.children) found.push(...p.findAll(match)); }
else found = page.findAll(match);
out.matches = found.slice(0, 50).map(info);
out.total = found.length;
return out;`;

run(code, 120000)
  .then(({ result }) => console.log(JSON.stringify(result, null, 1)))
  .catch((e) => { console.log('실패:', e.message); process.exit(1); });
