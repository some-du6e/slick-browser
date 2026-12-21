# skel = the branch when it still drew Slack's outline natively
import shutil, subprocess
def run(*a, **k): subprocess.run(a, cwd='head', check=True, **k)
def build(): run('node', 'scripts/build.ts', stdout=subprocess.DEVNULL)
SHA = 'ec1b35c937addd8fa3ed67222fa95a3037f4c9a0'
run('git', 'fetch', '-q', '--depth', '1', 'origin', SHA)
run('git', 'checkout', '-q', 'FETCH_HEAD', '--', 'src'); build()
shutil.copytree('head/dist/desktop', 'skel/dist/desktop')
run('git', 'reset', '-q', '--hard'); run('git', 'clean', '-fdq', 'src'); build()
