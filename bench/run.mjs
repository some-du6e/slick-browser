import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
const electron = createRequire(path.resolve('head/package.json'))('electron');
const rounds = Number(process.env.ROUNDS ?? 6), builds = ['stock', 'base', 'head'], runs = { stock: [], base: [], head: [] };
const profiles = {};
for (const b of builds) {
  profiles[b] = mkdtempSync(path.join(os.tmpdir(), `slick-${b}-`));
  mkdirSync(path.join(profiles[b], 'slick'));
  writeFileSync(path.join(profiles[b], 'slick/settings.json'), '{"theme":"amoled"}');
  writeFileSync(path.join(profiles[b], 'slick/custom.css'), 'body { --bench: 1 }');
}
const launch = (b, verbose) => new Promise((resolve) => {
  const out = {};
  const t0 = Date.now();
  const child = spawn(electron, ['--no-sandbox', '-r', path.resolve('bench/hook.cjs'), b === 'stock' ? path.join(process.env.SLICK_SLACK_RESOURCES, 'app.asar') : path.resolve(b, 'dist/desktop'), ...(b === 'stock' ? [`--user-data-dir=${profiles[b]}`] : [])], {
    detached: true, env: { ...process.env, BENCH_T0: String(t0), SLICK_HANDOFF_PROFILE: profiles[b], SLICK_CODE_UPDATES: '0' } });
  let done = false;
  const finish = () => { if (done) return; done = true; clearTimeout(timer); try { process.kill(-child.pid, 'SIGKILL'); } catch {} setTimeout(() => resolve(out), 400); };
  const timer = setTimeout(finish, 7000);
  const read = (d) => { for (const line of String(d).split('\n')) {
    const m = /BENCH (\S+) (-?\d+)$/.exec(line.trim());
    if (m) out[m[1]] ??= Number(m[2]);
    if (verbose && /^(BENCH|PAGE|NAV)|rror/.test(line.trim())) console.log(`${b}| ${line.slice(0, 220)}`);
    if (out['plugins-running'] || (b === 'stock' && out['first-contentful-paint'])) setTimeout(finish, 500);
  } };
  child.stdout.on('data', read); child.stderr.on('data', read); child.on('exit', finish);
});
for (const b of builds) await launch(b, true); // warm-up, not counted
for (let i = 0; i < rounds; i++) for (const b of [...builds.slice(i % 3), ...builds.slice(0, i % 3)]) runs[b].push(await launch(b, false));
const med = (a) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? `${a[a.length >> 1]} (${a[0]}-${a.at(-1)}, n=${a.length})` : '-'; };
const keys = [...new Set(builds.flatMap((b) => runs[b].flatMap(Object.keys)))];
console.log('\nms since spawn, median (min-max)\nmark | stock | base | head');
for (const k of keys) console.log(`${k} | ${med(runs.stock.map((r) => r[k]))} | ${med(runs.base.map((r) => r[k]))} | ${med(runs.head.map((r) => r[k]))}`);
console.log('\nms since the client page began loading\nmark | stock | base | head');
for (const k of keys) { const d = (b) => med(runs[b].map((r) => r[k] - r['client-load'])); console.log(`${k} | ${d('stock')} | ${d('base')} | ${d('head')}`); }
