# nowait = slick.js attached at once; preload = fetched at once, run after first paint
import shutil, subprocess
F = 'head/src/desktop/preload.ts'
SRC = open(F).read()
A = "afterFirstPaint(() => attachRuntimeScript(appUrl, failRuntime));"
assert SRC.count(A) == 1
def build(): subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
LINK = """{ const hint = () => { const h = document.head; if (!h) return false; const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = appUrl; h.appendChild(l); return true; };
      if (!hint()) { const mo = new MutationObserver(() => { if (hint()) mo.disconnect(); }); mo.observe(document, { childList: true, subtree: true }); } }
      """
for name, code in {'nowait': 'attachRuntimeScript(appUrl, failRuntime);', 'preload': LINK + A}.items():
    open(F, 'w').write(SRC.replace(A, code)); build()
    shutil.copytree('head/dist/desktop', f'{name}/dist/desktop')
open(F, 'w').write(SRC); build()
