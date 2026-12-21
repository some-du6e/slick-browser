// Slack creates its main window hidden and shows it once the page has loaded. Show it as soon as it
// exists instead, in Slack's own background colour, unless Slack would start hidden or full screen.

import fs from 'node:fs';
import path from 'node:path';
import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron';

export type EarlyShow = 'show' | 'maximize' | null;

const record = (value: unknown): Record<string, any> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, any>) : {};

/** What Slack last saved about its main window. Slack keeps a user's own choices apart from its defaults. */
function savedSettings(profile: string): Record<string, any> | null {
  const file = path.join(profile, 'storage', 'root-state.json');
  try {
    const settings = record(record(JSON.parse(fs.readFileSync(file, 'utf8'))).settings);
    return { ...settings, ...record(settings.userChoices) };
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : null;
  }
}

export function isMainWindow(options: BrowserWindowConstructorOptions): boolean {
  return (
    options.show === false &&
    !options.parent &&
    !options.transparent &&
    path.basename(options.webPreferences?.preload ?? '') === 'preload.bundle.js'
  );
}

export function earlyShow(profile: string, atLogin: boolean): EarlyShow {
  // Slack may start hidden at login. Whether it does also depends on admin policy, so leave that to Slack.
  if (atLogin) return null;
  const settings = savedSettings(profile);
  if (!settings) return null;
  const { fullScreen, maximized } = record(settings.mainWindowSettings);
  if (fullScreen) return null;
  return maximized ? 'maximize' : 'show';
}

/** Where Slack will put its main window, when it saved a place that is still on a display. */
export function savedBounds(profile: string, areas: Electron.Rectangle[]): Electron.Rectangle | undefined {
  const { x, y, width, height } = record(record(savedSettings(profile)?.mainWindowSettings).bounds);
  if (![x, y, width, height].every(Number.isFinite) || width < 300 || height < 300) return undefined;
  const inside = areas.some(
    (area) => x >= area.x && y >= area.y && x + width <= area.x + area.width && y + height <= area.y + area.height,
  );
  return inside ? { x, y, width, height } : undefined;
}

/** Slack's own login launches carry --startup, except on macOS. */
export function launchedAtLogin(app: Electron.App): boolean {
  return (
    process.argv.some((arg) => arg === '--startup' || arg === '-u') ||
    (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin)
  );
}

export function showEarly(window: BrowserWindow, how: EarlyShow): void {
  if (!how) return;
  // Slack restores the window's place in the same turn it creates it.
  setImmediate(() => {
    if (window.isDestroyed() || window.isVisible()) return;
    if (how === 'maximize') window.maximize();
    window.show();
  });
}
