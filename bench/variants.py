# first / first0 = window before Slack loads, giving the outline 40 ms / 0 ms to reach the screen
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
run('git', 'fetch', '-q', '--depth', '1', 'origin', 'e97dd4d005d010ab0dbaf1bf0bd78790d8de830b')
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'first/dist/desktop')
f = 'head/src/desktop/main.ts'; s = open(f).read(); a = 'const SPLASH_WAIT_MS = 40;'
assert s.count(a) == 1
for ms in (80, 120, 160):
    open(f, 'w').write(s.replace(a, f'const SPLASH_WAIT_MS = {ms};')); build()
    shutil.copytree('head/dist/desktop', f'first{ms}/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
