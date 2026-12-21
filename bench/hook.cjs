// electron -r hook: observes launch from outside either build
const { app, session } = require('electron');
const path = require('path');
const t0 = Number(process.env.BENCH_T0);
const mark = (name, at = Date.now()) => console.log(`BENCH ${name} ${Math.round(at - t0)}`);
mark('hook');
const M = require('module'); const load = M._load;
M._load = function (r, ...a) {
  const slack = typeof r === 'string' && /app\.asar$|main\.bundle\.cjs$/.test(r); if (slack) mark('slack-require');
  try { return load.call(this, r, ...a); } finally { if (slack) mark('slack-required'); }
};
app.whenReady().then(() => {
  mark('app-ready');
  const seen = {};
  session.defaultSession.webRequest.onErrorOccurred({ urls: ['<all_urls>'] }, (d) => {
    const u = new URL(d.url); const k = u.host + u.pathname.split('/').slice(0, 2).join('/') + ' ' + d.error;
    if (!seen[k]) { seen[k] = 1; console.log('NAV failed', k, Date.now() - t0); }
  });
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://*.slack.com/api/*'] }, (_d, cb) => cb({ cancel: true }));
  session.defaultSession.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'probe.js') });
});
let forced = false;
app.on('web-contents-created', (_e, c) => {
  c.on('console-message', (e) => {
    const m = e.message ?? '';
    if (m.startsWith('BENCH ')) console.log(m.replace(/ (\d+(\.\d+)?)$/, (_, n) => ` ${Math.round(Number(n) - t0)}`));
    else if (m.includes('React patched')) mark('react-patched');
    else if (/plugins running/.test(m)) mark('plugins-running');
    else if (m.includes('[slick]')) console.log('PAGE', m.slice(0, 200));
  });
  c.on('did-navigate', (_e, url) => console.log('NAV', url.split('?')[0]));
});
app.on('browser-window-created', (_e, w) => {
  mark('window');
  const L = w.loadURL.bind(w); let first = true;
  w.loadURL = (...x) => { if (first) { first = false; mark('first-load'); } return L(...x); };
  w.webContents.once('did-start-navigation', () => mark('first-nav'));
  w.webContents.once('did-navigate', () => mark('first-response'));
  w.webContents.once('dom-ready', () => mark('first-dom'));
  w.once('show', () => mark('shown'));
  if (w.isVisible()) mark('shown');
  // Signed out, Slack opens its first-run page; go to the client from there. API calls are blocked below.
  w.webContents.on('did-navigate', () => {
    if (forced || process.env.NATURAL) return;
    forced = true;
    setImmediate(() => { mark('client-load'); w.loadURL('https://app.slack.com/client/T00000000/C00000000').catch(() => {}); });
  });
});
