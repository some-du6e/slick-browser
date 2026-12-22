// Experiment: V8 code cache of Slack's main bundles taken after startup, so functions compiled lazily are in it.
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
const dir = path.join(process.env.SLICK_HANDOFF_PROFILE, 'warm-cache');
const original = Module.prototype._compile;
const pending = [];
Module.prototype._compile = function (content, filename, format) {
  if (!/app\.asar[\\/]dist[\\/][^\\/]+\.cjs$/.test(filename)) return original.call(this, content, filename, format);
  const t = performance.now();
  const file = path.join(dir, crypto.createHash('sha256').update(content).digest('hex').slice(0, 24));
  let cachedData;
  try { cachedData = fs.readFileSync(file); } catch {}
  const script = new vm.Script(Module.wrap(content), { filename, cachedData, importModuleDynamically: vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER });
  console.log(`BENCH warm-${path.basename(filename)}-${cachedData ? (script.cachedDataRejected ? 'rejected' : 'hit') : 'miss'} ${Math.round(Date.now() - Number(process.env.BENCH_T0))}`, `(${(performance.now() - t).toFixed(1)} ms, ${cachedData?.length ?? 0} bytes)`);
  if (!cachedData || script.cachedDataRejected) pending.push([file, script]);
  const require = (id) => this.require(id);
  require.resolve = (id, options) => Module._resolveFilename(id, this, false, options);
  require.main = process.mainModule; require.cache = Module._cache; require.extensions = Module._extensions;
  return script.runInThisContext().call(this.exports, this.exports, require, this, filename, path.dirname(filename));
};
setTimeout(() => { fs.mkdirSync(dir, { recursive: true }); for (const [file, script] of pending) fs.writeFileSync(file, script.createCachedData()); }, 3000).unref();
