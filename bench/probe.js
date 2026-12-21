const { webFrame } = require('electron');
if (location.hostname === 'app.slack.com' && location.pathname.startsWith('/client')) {
  webFrame.executeJavaScript(`(() => {
    const now = () => performance.timeOrigin + performance.now();
    console.log('BENCH document ' + performance.timeOrigin);
    const seen = new Set();
    const look = () => { for (const k of ['theme', 'user']) {
      if (!seen.has(k) && document.querySelector('style[data-slick-style="' + k + '"]')) { seen.add(k); console.log('BENCH style-' + k + ' ' + now()); }
    } if (seen.size === 2) mo.disconnect(); };
    const mo = new MutationObserver(look); mo.observe(document, { childList: true, subtree: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) console.log('BENCH ' + e.name + ' ' + (performance.timeOrigin + e.startTime)); }).observe({ type: 'paint', buffered: true });
  })()`);
}
