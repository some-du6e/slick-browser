# dbg = head with outline logging; noskel = early window, no outline; noearly = neither
import shutil, subprocess
def build(): subprocess.run(['node', 'scripts/build.ts'], cwd='head', check=True, stdout=subprocess.DEVNULL)
K, P = 'head/src/desktop/skeleton.ts', 'head/src/desktop/patch.ts'
SK, SP = open(K).read(), open(P).read()
def sub(s, a, b):
    assert s.count(a) == 1, (a, s.count(a)); return s.replace(a, b)
def save(name, sk, sp):
    open(K, 'w').write(sk); open(P, 'w').write(sp); build()
    shutil.copytree('head/dist/desktop', f'{name}/dist/desktop')
d = sub(SK, "  place();\n  window.contentView.addChildView(cover);", """  place();
  window.contentView.addChildView(cover);
  const say = (what: string) => console.log('OUTLINE', what, Date.now() - Number(process.env.BENCH_T0), JSON.stringify(cover.getBounds()), 'children', window.contentView.children.length, 'top', window.contentView.children.at(-1) === cover);
  say('drawn');
  setTimeout(() => say('50ms'), 50); setTimeout(() => say('150ms'), 150);
  for (const e of ['dom-ready', 'did-fail-load', 'render-process-gone', 'did-start-navigation', 'did-navigate']) window.webContents.on(e as any, () => say(e + ' ' + window.webContents.getURL().slice(0, 60)));
  window.webContents.ipc.once('slick:painted', () => say('painted'));""")
d = sub(d, "    done = true;\n", "    done = true;\n    say('removed');\n")
save('dbg', d, SP)
save('noskel', SK, sub(SP, "const skeleton = how && readSkeleton(settingsDir());", "const skeleton = null as any;"))
save('noearly', SK, sub(SP, "const how = inBackground() ? null : earlyShow(profileDir(), atLogin());", "const how = null as any;"))
open(K, 'w').write(SK); open(P, 'w').write(SP); build()
