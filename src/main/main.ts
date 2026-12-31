// App entry point: one copy only, a locked-down browser session, the main window, the tray and the background check.

import { app, BrowserWindow, dialog, session } from 'electron';
import { setupAppIdentity } from './appIdentity';
import { IssueChecker } from './checker';
import { DEFAULT_INTERVAL_MINUTES, DEFAULT_LANGUAGES, DEFAULT_MIN_STARS, RESULT_LIMIT } from './config';
import { openExternalSafe } from './external';
import { AppTray } from './tray';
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
  let tray: AppTray | null = null;
  // True once the user chose Quit (or Windows is shutting down). Until then, closing the window only hides it.
  let quitting = false;
  let hintShown = false;

  setupAppIdentity();

  // Step 4 replaces these fixed values with the user's settings.
  const checker = new IssueChecker({
    getQuery: () => ({ languages: DEFAULT_LANGUAGES, minStars: DEFAULT_MIN_STARS, limit: RESULT_LIMIT }),
    getIntervalMinutes: () => DEFAULT_INTERVAL_MINUTES,
    notificationsEnabled: () => true,
    onResult: (result) => tray?.showResult(result),
  });

  function showMainWindow(): void {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }

  function quit(): void {
    quitting = true;
    app.quit();
  }

  app.on('second-instance', showMainWindow);

  // Applies to every window and page the app ever creates.
  app.on('web-contents-created', (_event, contents) => {
    // target="_blank" links and window.open(): open in the normal browser, never in a new app window.
    contents.setWindowOpenHandler(({ url }) => {
      openExternalSafe(url);
      return { action: 'deny' };
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });

  // Quitting from anywhere (tray, Alt+F4 during shutdown, the updater later) must really close the window.
  app.on('before-quit', () => {
    quitting = true;
    checker.stop();
  });

  // The tray keeps the app alive, so closing the last window must not quit.
  app.on('window-all-closed', () => {
    /* stay in the tray */
  });

  void app.whenReady().then(() => {
    hardenSession();

    tray = new AppTray({
      open: showMainWindow,
      checkNow: () => checker.checkNow(),
      openSettings: () => {
        // Step 4 adds the Settings window.
        void dialog.showMessageBox({ type: 'info', title: 'Settings', message: 'Settings are coming in the next step.' });
      },
      quit,
    });

    mainWindow = createMainWindow({
      hideOnClose: () => !quitting,
      onHidden: () => {
        if (hintShown) return;
        hintShown = true;
        tray?.showStillRunningHint();
      },
    });
    // Windows is logging off or shutting down: let the window close instead of hiding it.
    mainWindow.on('session-end', () => {
      quitting = true;
    });
    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    checker.start();
  });
}
