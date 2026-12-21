# first / first0 = window before Slack loads, giving the outline 40 ms / 0 ms to reach the screen
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
run('git', 'fetch', '-q', '--depth', '1', 'origin', '9b12a99c2bbd2838a56d8417c7c30239d1f884b7')
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'first/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
