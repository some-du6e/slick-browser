import { colours, png } from './screen.mjs';
mkdirSync('shots', { recursive: true });
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';
const electron = createRequire(path.resolve('head/package.json'))('electron');
const rounds = Number(process.env.ROUNDS ?? 10), builds = process.env.BUILDS.split(','), runs = Object.fromEntries(builds.map((b) => [b, []]));
const profiles = {};
for (const b of builds) {
  profiles[b] = mkdtempSync(path.join(os.tmpdir(), `slick-${b}-`));
  mkdirSync(path.join(profiles[b], 'slick'));
  writeFileSync(path.join(profiles[b], 'slick/settings.json'), b === 'notrackoff' ? '{"theme":"amoled","plugins":{"NoTrack":{"enabled":false}}}' : '{"theme":"amoled"}');
  if (process.env.SEED) {
    for (const place of ['storage', 'profile/storage', 'cfg/SlackDevMode/storage', 'cfg/Slack/storage']) {
    if (b !== 'stock' && place === 'storage') continue;
    const dir = path.join(profiles[b], place);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'root-state.json'), JSON.stringify({ workspaces: { T00000000: { id: 'T00000000', order: 0, name: 'Bench', domain: 'bench', url: 'https://bench.slack.com/' } }, workspacesMeta: { selectedWorkspaceId: 'T00000000' } })); }
  }
  writeFileSync(path.join(profiles[b], 'slick/custom.css'), 'body { --bench: 1 }');
}
const real = (b) => b.split('+')[0], flags = (b) => b.split('+').slice(1).map((f) => '--' + f);
const launch = (b, verbose, prof, trace) => new Promise((resolve) => {
  const out = {};
  const t0 = Date.now();
  const child = spawn(electron, ['--no-sandbox', ...flags(b), '-r', path.resolve('bench/hook.cjs'), real(b) === 'stock' ? path.join(process.env.SLICK_SLACK_RESOURCES, 'app.asar') : path.resolve(real(b), 'dist/desktop'), ...(real(b) === 'stock' ? [`--user-data-dir=${profiles[b]}`] : [])], {
    detached: true, env: { ...process.env, ...(prof ? { NODE_DEBUG_NATIVE: 'COMPILE_CACHE' } : {}), BENCH_T0: String(t0), ...(trace ? { BENCH_TRACE: path.resolve(`shots/${b}.trace.json`) } : {}), XDG_CONFIG_HOME: path.join(profiles[b], 'cfg'),  SLICK_HANDOFF_PROFILE: profiles[b], SLICK_CODE_UPDATES: '0' } });
  let done = false;
  const eye = setInterval(() => {
    const n = colours(), at = Date.now() - t0;
    if (n >= 1) out['px-window'] ??= at;
    if (colours(0.1) >= 2 && !out['px-layout']) { out['px-layout'] = at; if (verbose) png(`shots/${prof ? 'later' : 'first'}-${b}-layout-${at}.png`); }
  }, 8);
  const shots = verbose ? [150, 250, 350, 400, 450, 500, 550, 600, 650, 700, 750, 900].map((ms) => setTimeout(() => png(`shots/${prof ? 'later' : 'first'}-${b}-${ms}.png`), ms)) : [];
  const finish = () => { if (done) return; done = true; clearTimeout(timer); clearInterval(eye); shots.forEach(clearTimeout); try { process.kill(-child.pid, 'SIGKILL'); } catch {} setTimeout(() => resolve(out), 400); };
  out.t0 = t0;
  const timer = setTimeout(finish, trace ? 30000 : verbose ? 14000 : 7000);
  const read = (d) => { for (const line of String(d).split('\n')) {
    const m = /BENCH (\S+) (-?\d+)(?: \(.*\))?$/.exec(line.trim());
    if (m) out[m[1]] ??= Number(m[2]);
    if (verbose && /^(BENCH|PAGE|NAV|OUTLINE)|compile cache.*app\.asar.*(accept|reject|success|hit|miss)|\[slick\] (could|window)/.test(line.trim())) console.log(`${b}| ${line.slice(0, 220)}`);
    if (process.env.NATURAL) { if ((trace ? out['trace-done'] : out['first-paint'] || out['client-paint']) && !out.fin) { out.fin = 0; setTimeout(finish, verbose ? 5000 : 600); } }
    else if (out['plugins-running'] || (['stock', 'bare', 'nojs'].includes(b) && out['first-paint'])) setTimeout(finish, verbose ? 7000 : 500);
  } };
  child.stdout.on('data', read); child.stderr.on('data', read); child.on('exit', finish);
});
for (const b of builds) await launch(b, true); // warm-up, not counted
for (let i = 0; i < rounds; i++) for (const b of [...builds.slice(i % builds.length), ...builds.slice(0, i % builds.length)]) runs[b].push(await launch(b, false));
const med = (a) => { a = a.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? `${a[a.length >> 1]} (${a[0]}-${a.at(-1)}, n=${a.length})` : '-'; };
const keys = [...new Set(builds.flatMap((b) => runs[b].flatMap(Object.keys)))].filter((k) => !['fin', 't0', 'trace-done'].includes(k));
for (const b of builds) {
  const f = path.join(profiles[b], 'slick/boot-skeleton.json');
  console.log(`RESULT skeleton ${b} ${existsSync(f) ? readFileSync(f, 'utf8') : 'none'}`);
  console.log(`RESULT each ${b} px-layout ${runs[b].map((r) => r['px-layout']).join(' ')}`);
  await launch(b, true, true);
  const o = await launch(b, false, false, true);
  writeFileSync(`shots/${b}.t0`, String(o.t0)); console.log('RESULT traced', b, o['trace-done'] ?? 'NO');
}
for (const [title, f] of [['spawn', (r, k) => r[k]], ['client-load', (r, k) => r[k] - r['client-load']]]) {
  console.log(`\nRESULT ms since ${title}, median (min-max)\nRESULT mark | ${builds.join(' | ')}`);
  for (const k of keys) console.log(`RESULT ${k} | ${builds.map((b) => med(runs[b].map((r) => f(r, k)))).join(' | ')}`);
}
for (const b of builds) console.log(`RESULT each ${b} plugins ${runs[b].map((r) => r['plugins-running'] - r['client-load']).join(' ')} | style ${runs[b].map((r) => r['style-user'] - r['client-load']).join(' ')}`);
