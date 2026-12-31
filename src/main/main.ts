// App entry point: one copy only, a locked-down browser session, the main window and the background check.

import { app, BrowserWindow, session } from 'electron';
import { setupAppIdentity } from './appIdentity';
import { IssueChecker } from './checker';
import { DEFAULT_INTERVAL_MINUTES, DEFAULT_LANGUAGES, DEFAULT_MIN_STARS, RESULT_LIMIT } from './config';
import { openExternalSafe } from './external';
import { createMainWindow } from './window';

function hardenSession(): void {
  // The site never needs the camera, location or notifications from Chromium. The one exception is
  // clipboard writes, which the Help page's "Copy" button uses.
  const allowed = new Set(['clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(allowed.has(permission));
  });
  session.defaultSession.setPermissionCheckHandler((_contents, permission) => allowed.has(permission));
}

if (!app.requestSingleInstanceLock()) {
  // Another copy is already running. It receives 'second-instance' and shows its window.
  app.quit();
} else {
  let mainWindow: BrowserWindow | null = null;

  setupAppIdentity();

  // Step 4 replaces these fixed values with the user's settings.
  const checker = new IssueChecker({
    getQuery: () => ({ languages: DEFAULT_LANGUAGES, minStars: DEFAULT_MIN_STARS, limit: RESULT_LIMIT }),
    getIntervalMinutes: () => DEFAULT_INTERVAL_MINUTES,
    notificationsEnabled: () => true,
  });

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  // Applies to every window and page the app ever creates.
  app.on('web-contents-created', (_event, contents) => {
    // target="_blank" links and window.open(): open in the normal browser, never in a new app window.
    contents.setWindowOpenHandler(({ url }) => {
      openExternalSafe(url);
      return { action: 'deny' };
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });

  // In step 3 the tray keeps the app running after the window closes. Until then, closing quits.
  app.on('window-all-closed', () => app.quit());

  void app.whenReady().then(() => {
    hardenSession();
    mainWindow = createMainWindow();
    mainWindow.on('closed', () => {
      mainWindow = null;
    });
    checker.start();
  });
}
