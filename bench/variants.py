import shutil, subprocess
def build(): subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
shutil.copytree('head/dist/desktop', 'notrackoff/dist/desktop')
