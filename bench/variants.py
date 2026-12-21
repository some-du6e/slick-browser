# splits NoTrack's main half: nomatch = listener that matches nothing, allow = same patterns but lets requests through, late = blocker added after 1.5 s
import shutil, subprocess
F = 'head/src/plugins/NoTrack/main.ts'
SRC = open(F).read()
A = "const dispose = ctx.net.block(TELEMETRY);"
assert SRC.count(A) == 1
def build(): subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
shutil.copytree('head/dist/desktop', 'notrackoff/dist/desktop')
for name, code in {
    'nomatch': "const dispose = ctx.net.block(['*://nothing.invalid/*']);",
    'allow': "const dispose = ctx.net.intercept(TELEMETRY, () => {});",
}.items():
    open(F, 'w').write(SRC.replace(A, code)); build()
    shutil.copytree('head/dist/desktop', f'{name}/dist/desktop')
open(F, 'w').write(SRC); build()
