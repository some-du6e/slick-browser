// Prototype. Slack's code normally loads before Electron can open a window. Replay what Slack set up before
// app-ready last launch, show its outline, then load Slack. Any change to Slack or its settings means a normal boot.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { app, BaseWindow, protocol, View } from 'electron';
import { placeBlock, type Skeleton } from './skeleton.ts';

type Recorded = {
  key: string;
  switches: [string, string][];
  schemes: Electron.CustomScheme[];
  sandbox: boolean;
  noGpu: boolean;
};
const FILE = 'pre-ready.json';
const CHECK_SETTINGS = true;
const HANDOVER_MS = 200;
const FRAME_MS = 50;
const MAX_DRAW_MS = 250;

export function bootKey(asar: string, profile: string): string {
  const digest = (value: unknown) =>
    createHash('sha256')
      .update(JSON.stringify(value) ?? '')
      .digest('hex')
      .slice(0, 12);
  // Electron's fs shows an asar as a folder with a made-up time.
  const { noAsar } = process;
  process.noAsar = true;
  const { size, mtimeMs } = fs.statSync(asar);
  process.noAsar = noAsar;
  const parts: Record<string, string> = {
    asar: digest([asar, size, mtimeMs]),
    electron: process.versions.electron,
    argv: digest(process.argv.slice(1)),
  };
  if (CHECK_SETTINGS) {
    try {
      const settings = JSON.parse(fs.readFileSync(path.join(profile, 'local-settings.json'), 'utf8'));
      for (const [name, value] of Object.entries(settings)) parts[`setting ${name}`] = digest(value);
    } catch (error) {
      parts.settings = String((error as NodeJS.ErrnoException).code);
    }
  }
  return JSON.stringify(parts);
}

export function readRecorded(dir: string, key: string): Recorded | null {
  try {
    const value = JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8')) as Recorded;
    if (value.key === key) return value;
    const [was, now] = [JSON.parse(value.key), JSON.parse(key)];
    const names = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((name) => was[name] !== now[name]);
    console.log('[slick] window not first, changed:', names.join(', '));
    return null;
  } catch (error) {
    console.log('[slick] window not first:', String(error).slice(0, 120));
    return null;
  }
}

/** Runs `load` as a normal boot and notes what it set up before app-ready. */
export function record(load: () => void): Omit<Recorded, 'key'> {
  const seen: Omit<Recorded, 'key'> = { switches: [], schemes: [], sandbox: false, noGpu: false };
  const { appendSwitch } = app.commandLine;
  const { registerSchemesAsPrivileged } = protocol;
  const { enableSandbox, disableHardwareAcceleration } = app;
  app.commandLine.appendSwitch = (name: string, value?: string) => {
    seen.switches.push([name, value ?? '']);
    appendSwitch.call(app.commandLine, name, value);
  };
  protocol.registerSchemesAsPrivileged = (list) => {
    seen.schemes.push(...list);
    registerSchemesAsPrivileged.call(protocol, list);
  };
  app.enableSandbox = () => ((seen.sandbox = true), enableSandbox.call(app));
  app.disableHardwareAcceleration = () => ((seen.noGpu = true), disableHardwareAcceleration.call(app));
  try {
    load();
  } finally {
    app.commandLine.appendSwitch = appendSwitch;
    app.enableSandbox = enableSandbox;
    app.disableHardwareAcceleration = disableHardwareAcceleration;
  }
  return seen;
}

export function save(dir: string, recorded: Recorded): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, FILE), JSON.stringify(recorded));
}

export function replay(recorded: Recorded): void {
  for (const [name, value] of recorded.switches) app.commandLine.appendSwitch(name, value);
  protocol.registerSchemesAsPrivileged(recorded.schemes);
  if (recorded.sandbox) app.enableSandbox();
  if (recorded.noGpu) app.disableHardwareAcceleration();
}

/** Loads Slack after app-ready as though it were still before it. */
export function loadLate(load: () => void): void {
  const before = new Set(app.listeners('ready'));
  const { isReady } = app;
  app.isReady = () => false;
  app.enableSandbox = () => {};
  app.disableHardwareAcceleration = () => {};
  protocol.registerSchemesAsPrivileged = () => {};
  try {
    load();
  } finally {
    app.isReady = isReady;
  }
  for (const listener of app.listeners('ready')) if (!before.has(listener)) listener.call(app, {}, {});
}

export function splash(skeleton: Skeleton, bounds?: Electron.Rectangle): BaseWindow {
  const size = { width: 1200, height: 800 };
  const window = new BaseWindow({
    ...(bounds ?? size),
    show: false,
    frame: false,
    backgroundColor: skeleton.background,
    title: 'Slack',
  });
  const { width, height } = window.contentView.getBounds();
  window.contentView.setBackgroundColor(skeleton.background);
  for (const block of skeleton.blocks) {
    const view = new View();
    view.setBackgroundColor(block.color);
    window.contentView.addChildView(view);
    view.setBounds(placeBlock(block, width || size.width, height || size.height));
  }
  window.show();
  return window;
}

/** Loading Slack blocks this process, so let the splash's first frame out first. The GPU process has to be up for that. */
export function whenDrawn(run: () => void): void {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    clearTimeout(limit);
    run();
  };
  const limit = setTimeout(go, MAX_DRAW_MS);
  app.once('gpu-info-update', () => {
    console.log('[slick] window gpu up');
    setTimeout(go, FRAME_MS);
  });
}

/** Keeps the splash in front until the real window underneath has had time to draw its own outline. */
export function handOver(early: BaseWindow, window: Electron.BrowserWindow): void {
  const close = () => {
    if (!early.isDestroyed()) early.destroy();
  };
  window.once('show', () => {
    if (!early.isDestroyed()) early.moveTop();
    setTimeout(close, HANDOVER_MS);
  });
  window.once('closed', close);
  setTimeout(close, 5_000);
}
