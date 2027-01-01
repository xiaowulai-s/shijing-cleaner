import fs from 'node:fs';
import pathMod from 'node:path';

export async function connect(port = 9333, urlMatch = null) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  let page = list.find(t => t.type === 'page' && (!urlMatch || t.url.includes(urlMatch))) || list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push((msg.params.args || []).map(a => a.value || a.description || '').join(' '));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  const s = {
    send, errors,
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    viewport: (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    navigate: async (url) => { await send('Page.navigate', { url }); await s.sleep(600); },
    evaluate: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error('Eval error: ' + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails)));
      return r.result.value;
    },
    click: async (sel) => {
      const ok = await s.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'missing'; el.click(); return 'ok'; })()`);
      if (ok !== 'ok') throw new Error('click target ' + sel + ': ' + ok);
    },
    mouseClick: async (sel) => {
      const rect = await s.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; })()`);
      if (!rect) throw new Error('mouseClick missing ' + sel);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    },
    wait: async (expr, timeout = 15000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try { if (await s.evaluate(expr)) return true; } catch {}
        await s.sleep(200);
      }
      throw new Error('timeout waiting: ' + expr);
    },
    shot: async (path) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.mkdirSync(pathMod.dirname(path), { recursive: true });
      fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    collect: () => errors,
    close: () => { try { ws.close(); } catch {} }
  };
  return s;
}
