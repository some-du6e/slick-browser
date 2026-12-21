# first / first0 = window before Slack loads, giving the outline 40 ms / 0 ms to reach the screen
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
run('git', 'fetch', '-q', '--depth', '1', 'origin', '6196e5cb609bece54247c3dc88ff770eddf35c83')
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'first/dist/desktop')
f = 'head/src/desktop/main.ts'; s = open(f).read(); a = 'const SPLASH_WAIT_MS = 40;'
assert s.count(a) == 1; open(f, 'w').write(s.replace(a, 'const SPLASH_WAIT_MS = 0;')); build()
shutil.copytree('head/dist/desktop', 'first0/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
