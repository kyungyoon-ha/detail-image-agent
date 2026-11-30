figma.showUI(__html__, { width: 220, height: 90 });
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
figma.ui.onmessage = async (msg) => {
  if (msg.type !== 'job') return;
  try {
    const fn = new AsyncFunction('figma', msg.code);
    const result = await fn(figma);
    figma.ui.postMessage({ type: 'result', id: msg.id, ok: true, result: result === undefined ? null : result });
  } catch (e) {
    figma.ui.postMessage({ type: 'result', id: msg.id, ok: false, error: String(e && e.stack || e) });
  }
};
