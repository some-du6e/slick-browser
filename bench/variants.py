# quiet = account diagnostics sent after the blocking IPC; nav = also request the client page as soon as the window exists
import shutil, subprocess
def build(): subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
files = {}
def sub(f, a, b):
    s = open('head/' + f).read(); files.setdefault(f, s)
    assert s.count(a) == 1, (f, a, s.count(a)); open('head/' + f, 'w').write(s.replace(a, b))
def save(name): build(); shutil.copytree('head/dist/desktop', f'{name}/dist/desktop')
P = 'src/desktop/preload.ts'
sub(P, "const accountDiagnostic = (event: string) => {\n", "let held: string[] | null = ['preload.start'];\nconst accountDiagnostic = (event: string) => {\n  if (held && event !== 'preload.failed') { held.push(event); return; }\n  release();\n")
sub(P, "accountDiagnostic('preload.start');", "function release() { const events = held; held = null; for (const e of events ?? []) accountDiagnostic(e); }")
sub(P, "  const safeMode = typeof boot?.safeMode", "  setTimeout(release);\n  const safeMode = typeof boot?.safeMode")
save('quiet')
sub('src/desktop/patch.ts', "      try {\n        onWindow?.(window);\n      } catch (error) {\n        console.error('[slick] window hook failed:', error);\n      }\n      return window;", """      try {
        onWindow?.(window);
      } catch (error) {
        console.error('[slick] window hook failed:', error);
      }
      if (isMainWindow(opts)) {
        try {
          const state = JSON.parse(require('node:fs').readFileSync(path.join(profileDir(), 'storage/root-state.json'), 'utf8'));
          const id = state.workspacesMeta?.selectedWorkspaceId;
          if (id && state.workspaces?.[id]) {
            const url = 'https://app.slack.com/client/' + id;
            const load = window.loadURL.bind(window);
            let early: Promise<void> | undefined;
            setImmediate(() => { if (!window.isDestroyed()) { early = load(url); early!.catch(() => {}); } });
            window.loadURL = (next: string, ...rest: any[]) => {
              window.loadURL = load;
              console.log('[slick] early nav', early ? 'used' : 'unused', next === url, next.slice(0, 60));
              return early && next === url ? early : load(next, ...rest);
            };
          }
        } catch (error) { console.error('[slick] early nav', error); }
      }
      return window;""")
save('nav')
for f, s in files.items(): open('head/' + f, 'w').write(s)
build()
