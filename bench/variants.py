# *cc = code cache of Slack's main bundles taken after startup; headv8 = page script cache without the "seen twice" rule
import glob, shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
def cc(d):
    shutil.copy('bench/warmcache.mjs', f'{d}/dist/desktop/warmcache.mjs')
    p = f'{d}/dist/desktop/boot.js'; s = open(p).read(); open(p, 'w').write("import './warmcache.mjs';\n" + s)
run('git', 'fetch', '-q', '--depth', '1', 'origin', '9b12a99c2bbd2838a56d8417c7c30239d1f884b7')
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'first/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
for n in ('headcc', 'headv8'): shutil.copytree('head/dist/desktop', f'{n}/dist/desktop')
shutil.copytree('first/dist/desktop', 'firstcc/dist/desktop')
cc('headcc'); cc('firstcc')
hits = 0
for p in glob.glob('headv8/dist/desktop/*.js'):
    s = open(p).read(); n = s.count('scrollBounce:'); hits += n
    if n: open(p, 'w').write(s.replace('scrollBounce:', 'v8CacheOptions: "bypassHeatCheck", scrollBounce:'))
print('v8 patched', hits); assert hits
