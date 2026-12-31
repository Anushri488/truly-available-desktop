// App entry point: one copy only, a locked-down browser session, the main window, the tray and the background check.

import { app, BrowserWindow, session } from 'electron';
import { setupAppIdentity } from './appIdentity';
import { IssueChecker } from './checker';
import { RESULT_LIMIT } from './config';
import { openExternalSafe } from './external';
import { searchChanged } from './settings';
import { SettingsStore } from './settingsStore';
import { openSettingsWindow, registerSettingsIpc } from './settingsWindow';
import { isStartWithWindowsOn, setStartWithWindows, startedHidden } from './startup';
import { AppTray } from './tray';
import { AppUpdater } from './updater';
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

  // Created once the app is ready, because the store reads from the app's data folder.
  let store: SettingsStore;

  // The checker reads the settings again before every check, so a change applies to the next check.
  const checker = new IssueChecker({
    getQuery: () => {
      const { languages, minStars } = store.get();
      return { languages, minStars, limit: RESULT_LIMIT };
    },
    getIntervalMinutes: () => store.get().intervalMinutes,
    notificationsEnabled: () => store.get().notifications,
    onResult: (result) => tray?.showResult(result),
  });

  const updater = new AppUpdater({
    onUpdateReady: (version) => tray?.showUpdateReady(version),
    // The installer must be able to close the window, so stop hiding it in the tray.
    beforeRestart: () => {
      quitting = true;
    },
  });

  function applySettingsChange(next: ReturnType<SettingsStore['get']>, previous: ReturnType<SettingsStore['get']>): void {
    if (next.startWithWindows !== isStartWithWindowsOn()) setStartWithWindows(next.startWithWindows);
    if (searchChanged(previous, next)) {
      // New languages or stars: check now. That check quietly saves a new baseline, so no flood of old issues.
      void checker.checkNow();
    } else if (next.intervalMinutes !== previous.intervalMinutes) {
      checker.reschedule();
    }
  }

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

    store = new SettingsStore();
    store.onChange(applySettingsChange);
    registerSettingsIpc(store);

    tray = new AppTray({
      open: showMainWindow,
      checkNow: () => checker.checkNow(),
      openSettings: openSettingsWindow,
      checkForUpdates: () => void updater.check(true),
      restartToUpdate: () => updater.restartToUpdate(),
      quit,
    });

    mainWindow = createMainWindow({
      showOnStart: !startedHidden(),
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
    updater.start();
  });
}
