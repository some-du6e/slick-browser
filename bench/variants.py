# builds experiment copies of head: marks (timings inside the page), nojs (early hooks only), late (slick.js after first paint), bare (no page code)
import re, shutil, subprocess
SRC = open('head/src/desktop/preload.ts').read()
def sub(s, a, b):
    assert s.count(a) == 1, (a, s.count(a)); return s.replace(a, b)
now = "(performance.timeOrigin + performance.now())"
log = lambda n: f"console.log('BENCH {n} ' + {now});"
CALL = "attachRuntimeScript(appUrl, failRuntime);"
marks = sub(SRC, "function runClientPreload() {\n", "function runClientPreload() {\n" + log('p-start'))
marks = sub(marks, "  let recovering = false;", log('p-handoff') + "\n  let recovering = false;")
marks = sub(marks, "  const safeMode = typeof", log('p-bootsync') + "\n  const safeMode = typeof")
marks = sub(marks, "      " + CALL, "      " + log('p-early-done') + CALL)
late = sub(SRC, CALL, """{ let done = false; const go = () => { if (done) return; done = true; attachRuntimeScript(appUrl, failRuntime); };
      new PerformanceObserver(go).observe({ type: 'paint', buffered: true }); setTimeout(go, 1500); }""")
bare = sub(SRC, "function runClientPreload() {\n", "function runClientPreload() {\n  if (location) return;\n")
for name, src in {'marks': marks, 'nojs': sub(SRC, CALL, ''), 'late': late, 'bare': bare}.items():
    open('head/src/desktop/preload.ts', 'w').write(src)
    subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
    shutil.copytree('head/dist/desktop', f'{name}/dist/desktop')
    if name == 'marks':
        f = f'{name}/dist/desktop/slick.js'; s = open(f).read()
        open(f, 'w').write(log('js-start') + s.replace('\n//# sourceURL', ';' + log('js-end') + '\n//# sourceURL'))
open('head/src/desktop/preload.ts', 'w').write(SRC)
subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
