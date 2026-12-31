// Tells Windows who this app is, so it shows the app's notifications as pop-ups.
//
// Windows only shows pop-up notifications for apps that have a Start Menu shortcut carrying an
// AppUserModelID. The installer (step 6) creates that shortcut. When the app runs with `npm start`
// there is no shortcut, so Windows silently keeps the notifications in the notification centre only.
// In development we therefore create a "Truly Available (dev)" shortcut ourselves.

import fs from 'node:fs';
import path from 'node:path';
import { app, shell } from 'electron';

export const APP_ID = 'com.anushrimishra.trulyavailable';
const DEV_APP_ID = `${APP_ID}.dev`;

export function setupAppIdentity(): void {
  if (process.platform !== 'win32') return;

  if (app.isPackaged) {
    app.setAppUserModelId(APP_ID);
    return;
  }

  app.setAppUserModelId(DEV_APP_ID);
  const shortcut = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Truly Available (dev).lnk');
  const written = shell.writeShortcutLink(shortcut, fs.existsSync(shortcut) ? 'replace' : 'create', {
    target: process.execPath,
    args: `"${app.getAppPath()}"`,
    appUserModelId: DEV_APP_ID,
    description: 'Truly Available (development build)',
  });
  if (!written) console.warn('[identity] Could not create the Start Menu shortcut, notifications may not pop up');
}
