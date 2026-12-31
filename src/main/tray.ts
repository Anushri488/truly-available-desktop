// The system tray icon: keeps the app reachable after the window closes.

import { app, Menu, type MenuItemConstructorOptions, nativeImage, Tray } from 'electron';
import { assetPath } from './assets';
import type { CheckResult } from './checker';
import { notifyInfo } from './notifier';

export interface TrayActions {
  open: () => void;
  checkNow: () => Promise<CheckResult>;
  openSettings: () => void;
  checkForUpdates: () => void;
  restartToUpdate: () => void;
  quit: () => void;
}

/** One manual check a minute is plenty: the server caches results for 30 minutes anyway. */
const MANUAL_CHECK_COOLDOWN_MS = 60_000;

function timeText(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** The grey status line in the menu and the hover text, for example "Last check 5:07 PM: 2 new". */
export function describeResult(result: CheckResult, at: Date): string {
  const time = timeText(at);
  if (result.status === 'error') return `Last check ${time} failed`;
  if (result.baseline) return `Last check ${time}: started watching`;
  return `Last check ${time}: ${result.newCount === 0 ? 'nothing new' : `${result.newCount} new`}`;
}

export class AppTray {
  private readonly tray: Tray;
  private status = 'Not checked yet';
  private checking = false;
  private lastManualCheck = 0;
  private updateVersion: string | null = null;

  constructor(private readonly actions: TrayActions) {
    // Electron picks tray@2x.png by itself on screens scaled to 200%.
    this.tray = new Tray(nativeImage.createFromPath(assetPath('tray.png')));
    this.tray.on('click', () => actions.open());
    this.tray.on('double-click', () => actions.open());
    this.refresh();
  }

  /** Called after every check, the timed ones and the manual ones. */
  showResult(result: CheckResult): void {
    this.status = describeResult(result, new Date());
    this.refresh();
  }

  /** A one-time hint so the user knows that closing the window did not quit the app. */
  showStillRunningHint(): void {
    notifyInfo('Truly Available is still running', 'It keeps checking for new issues. Right-click the tray icon to quit.');
  }

  /** An update finished downloading: offer to restart into it. */
  showUpdateReady(version: string): void {
    this.updateVersion = version;
    this.refresh();
  }

  destroy(): void {
    this.tray.destroy();
  }

  private refresh(): void {
    this.tray.setToolTip(`Truly Available\n${this.status}`);
    const update: MenuItemConstructorOptions = this.updateVersion
      ? { label: `Restart to update to ${this.updateVersion}`, click: () => this.actions.restartToUpdate() }
      : { label: 'Check for updates', click: () => this.actions.checkForUpdates() };
    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Truly Available', click: () => this.actions.open() },
        { label: this.checking ? 'Checking…' : 'Check now', enabled: !this.checking, click: () => void this.manualCheck() },
        { label: this.status, enabled: false },
        { type: 'separator' },
        { label: 'Settings…', click: () => this.actions.openSettings() },
        update,
        { label: `Version ${app.getVersion()}`, enabled: false },
        { type: 'separator' },
        { label: 'Quit', click: () => this.actions.quit() },
      ]),
    );
  }

  private async manualCheck(): Promise<void> {
    const wait = MANUAL_CHECK_COOLDOWN_MS - (Date.now() - this.lastManualCheck);
    if (wait > 0) {
      notifyInfo('Just checked', `Try again in ${Math.ceil(wait / 1000)} seconds.`);
      return;
    }
    this.lastManualCheck = Date.now();
    this.checking = true;
    this.refresh();
    const result = await this.actions.checkNow();
    this.checking = false;
    this.refresh();

    // New issues already got their own notification from the checker. Tell the user about every other outcome,
    // so clicking "Check now" never seems to do nothing.
    if (result.status === 'error') {
      notifyInfo('Check failed', result.message);
    } else if (result.baseline) {
      notifyInfo('Started watching', `Saved ${result.checked} current issues. You will hear about new ones.`);
    } else if (result.newCount === 0) {
      notifyInfo('No new free issues', `Checked ${result.checked} issues. Nothing new since the last check.`);
    }
  }
}
