// Summarise a Chromium trace: process starts, what each main thread was busy with, and first frames. Times are ms since spawn.
const fs = require('fs');
const [, , file, label, t0] = process.argv;
const ev = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
const sync = ev.find((e) => e.name === 'BENCH_SYNC' || (e.args && JSON.stringify(e.args).includes('BENCH_SYNC')));
const meta = JSON.parse(fs.readFileSync(file + '.sync', 'utf8'));
const off = meta.wall - Number(t0) - meta.mono / 1000; // trace ts is the monotonic clock in us
const at = (ts) => Math.round(ts / 1000 + off);
const P = {}, T = {};
for (const e of ev) if (e.ph === 'M') { if (e.name === 'process_name') P[e.pid] = e.args.name; if (e.name === 'thread_name') T[e.pid + ':' + e.tid] = e.args.name; }
const say = (...a) => console.log('TRACE', label, ...a);
const first = {}; for (const e of ev) if (e.ts && e.ph !== 'M') first[e.pid] = Math.min(first[e.pid] ?? Infinity, e.ts);
for (const [p, ts] of Object.entries(first)) say('process', P[p], 'first event', at(ts));
const re = /GpuProcessHost|GpuMain|GpuInit|InitializeGL|InitializeOneOff|CollectGraphicsInfo|SwiftShader|EstablishGpuChannel|SkiaOutputDevice|OutputSurface|CompositorFrameSink|SwapBuffers|DrawAndSwap|Display::Draw|firstPaint|firstContentfulPaint|navigationStart|commitNavigation|CommitNavigation|responseStart|ShaderCache|CreateContextProvider|FrameSinkManager|LayerTreeFrameSink|VizProcess/i;
const seen = {};
for (const e of ev.filter((e) => e.ts && e.ph !== 'M' && re.test(e.name)).sort((a, b) => a.ts - b.ts)) {
  const k = P[e.pid] + ' ' + e.name; seen[k] = (seen[k] ?? 0) + 1; if (seen[k] > 2) continue;
  say('mark', at(e.ts), P[e.pid], T[e.pid + ':' + e.tid], e.name, e.dur ? `dur=${(e.dur / 1000).toFixed(1)}` : '');
}
for (const e of ev.filter((e) => e.ph === 'X' && e.dur > 12000 && at(e.ts) < 1300).sort((a, b) => a.ts - b.ts)) {
  const a = JSON.stringify(e.args ?? {}).replace(/https:\/\/[^"]*\//g, '').slice(0, 130);
  say('long', at(e.ts), `dur=${(e.dur / 1000).toFixed(0)}`, P[e.pid], T[e.pid + ':' + e.tid], e.name, a);
}
