// "Start with Windows": registers the app to open at sign-in, hidden in the tray.

import { app } from 'electron';

/** Passed when Windows starts the app at sign-in, so it opens in the tray instead of showing a window. */
export const HIDDEN_FLAG = '--hidden';

// In development Windows has to start electron.exe with the project folder, otherwise it would open an
// empty Electron. The installed app is a normal .exe and only needs the flag.
function loginItem(): { path: string; args: string[] } {
  return app.isPackaged
    ? { path: process.execPath, args: [HIDDEN_FLAG] }
    : { path: process.execPath, args: [app.getAppPath(), HIDDEN_FLAG] };
}

export function setStartWithWindows(enabled: boolean): void {
  app.setLoginItemSettings({ openAtLogin: enabled, ...loginItem() });
}

/** Asks Windows, not our settings file: the user may have turned it off in Task Manager > Startup apps. */
export function isStartWithWindowsOn(): boolean {
  return app.getLoginItemSettings(loginItem()).openAtLogin;
}

export function startedHidden(): boolean {
  return process.argv.includes(HIDDEN_FLAG);
}
