# prev = PR branch before the startup code cache; head = with it; first = window-first prototype with it
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
def clean(): run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src')
for name, sha in (('prev', '4b791b97e94f3d34d79aeb975aeffb76e212c422'), ('first', 'b865bfdaccca0698c13f8f42a4f899e7c7c866a2')):
    run('git', 'fetch', '-q', '--depth', '1', 'origin', sha)
    run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
    shutil.copytree('head/dist/desktop', f'{name}/dist/desktop'); clean()
build()
