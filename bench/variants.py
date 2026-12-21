# first / first0 = window before Slack loads, giving the outline 40 ms / 0 ms to reach the screen
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
run('git', 'fetch', '-q', '--depth', '1', 'origin', '07754dba4b3ca54f40e306937a2de59966b3c44e')
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'first/dist/desktop')
f = 'head/src/desktop/windowFirst.ts'; s = open(f).read(); a = 'const CHECK_SETTINGS = true;'
assert s.count(a) == 1; open(f, 'w').write(s.replace(a, 'const CHECK_SETTINGS = false;')); build()
shutil.copytree('head/dist/desktop', 'firstany/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
