// Auto-update for the installed Windows app, using the installers that GitHub Releases already holds.
//
// How it works: electron-updater reads latest.yml from the newest GitHub Release. If its version is newer
// than this app, it downloads the installer in the background and checks its SHA-512 against latest.yml.
// The update installs when the user quits, or right away if they click the notification.
//
// Windows only: on macOS, updates need an Apple-signed app, which this free project does not have.

import { app } from 'electron';
import { autoUpdater } from 'electron-updater';
import { createLogger } from './logger';
import { notifyInfo } from './notifier';

const log = createLogger('updater');

const FIRST_CHECK_DELAY_MS = 30_000;
const CHECK_EVERY_MS = 6 * 60 * 60_000;

export interface UpdaterHooks {
  /** An update finished downloading: the tray shows a "Restart to update" item. */
  onUpdateReady: (version: string) => void;
  /** Called right before the app quits to install, so the window really closes instead of hiding. */
  beforeRestart: () => void;
}

export class AppUpdater {
  /** Updates only make sense in the installed Windows app, not with `npm start`. */
  readonly enabled = app.isPackaged && process.platform === 'win32';
  private readyVersion: string | null = null;
  private checking = false;

  constructor(private readonly hooks: UpdaterHooks) {}

  start(): void {
    if (!this.enabled) {
      log.info('Auto-update is off: this is a development build or not Windows');
      return;
    }

    autoUpdater.logger = log;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    // We ship the full installer, not the small "web installer" that downloads the app later.
    autoUpdater.disableWebInstaller = true;

    autoUpdater.on('update-downloaded', (info) => {
      this.readyVersion = info.version;
      log.info(`Version ${info.version} is downloaded and ready`);
      this.hooks.onUpdateReady(info.version);
      notifyInfo(
        `Update ${info.version} is ready`,
        'Click to restart now. Otherwise it installs the next time you quit.',
        () => this.restartToUpdate(),
      );
    });
    autoUpdater.on('error', (error) => log.error(`Update error: ${error.message}`));

    setTimeout(() => void this.check(false), FIRST_CHECK_DELAY_MS);
    setInterval(() => void this.check(false), CHECK_EVERY_MS);
  }

  /** manual = the user clicked "Check for updates", so always tell them the outcome. */
  async check(manual: boolean): Promise<void> {
    if (!this.enabled) {
      if (manual) notifyInfo('Updates', 'Updates work in the installed app, not in development.');
      return;
    }
    if (this.readyVersion) {
      if (manual) notifyInfo(`Update ${this.readyVersion} is ready`, 'Use "Restart to update" in the tray menu.');
      return;
    }
    if (this.checking) return;

    this.checking = true;
    try {
      const result = await autoUpdater.checkForUpdates();
      if (!manual) return;
      if (result?.isUpdateAvailable) {
        notifyInfo('Update found', `Downloading version ${result.updateInfo.version}. You will be told when it is ready.`);
      } else {
        notifyInfo("You're up to date", `Version ${app.getVersion()} is the latest.`);
      }
    } catch (error) {
      log.error(`Update check failed: ${error instanceof Error ? error.message : String(error)}`);
      if (manual) notifyInfo('Update check failed', 'Check your internet connection and try again later.');
    } finally {
      this.checking = false;
    }
  }

  restartToUpdate(): void {
    if (!this.readyVersion) return;
    log.info(`Restarting to install ${this.readyVersion}`);
    this.hooks.beforeRestart();
    // Install silently, then start the new version.
    autoUpdater.quitAndInstall(true, true);
  }
}
