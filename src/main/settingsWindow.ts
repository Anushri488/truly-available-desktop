// The Settings window and the two IPC handlers behind it.

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { IPC_CHANNELS, type SaveResult, type SettingsView } from '../shared/settingsApi';
import { assetPath, staticPath } from './assets';
import { INTERVAL_OPTIONS, LANGUAGE_OPTIONS, MAX_LANGUAGES, MAX_STARS } from './settings';
import type { SettingsStore } from './settingsStore';
import { isStartWithWindowsOn } from './startup';

const SETTINGS_PAGE = staticPath('settings.html');
const SETTINGS_PAGE_URL = pathToFileURL(SETTINGS_PAGE).href;
const PRELOAD = path.join(__dirname, '..', 'preload', 'settingsPreload.js');

let settingsWindow: BrowserWindow | null = null;

/** Only our own Settings page may call the settings handlers, never the live site or any other page. */
function fromSettingsPage(event: IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url;
  if (!url) return false;
  const { href } = new URL(url);
  return href.split(/[?#]/)[0] === SETTINGS_PAGE_URL;
}

export function registerSettingsIpc(store: SettingsStore): void {
  ipcMain.handle(IPC_CHANNELS.get, (event): SettingsView => {
    if (!fromSettingsPage(event)) throw new Error('Not allowed');
    // Windows is the source of truth for "start with Windows": it can be switched off in Task Manager.
    const settings = { ...store.get(), startWithWindows: isStartWithWindowsOn() };
    return {
      settings,
      languageOptions: LANGUAGE_OPTIONS,
      maxLanguages: MAX_LANGUAGES,
      intervalOptions: INTERVAL_OPTIONS,
      maxStars: MAX_STARS,
    };
  });

  ipcMain.handle(IPC_CHANNELS.save, (event, input: unknown): SaveResult => {
    if (!fromSettingsPage(event)) throw new Error('Not allowed');
    try {
      return store.save(input);
    } catch (error) {
      return { ok: false, errors: [`Could not save the settings file: ${String(error)}`] };
    }
  });
}

export function openSettingsWindow(): void {
  if (settingsWindow) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 560,
    height: 680,
    resizable: false,
    minimizable: false,
    maximizable: false,
    show: false,
    title: 'Truly Available Settings',
    icon: assetPath('icon.png'),
    backgroundColor: '#eef2ff',
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  settingsWindow.once('ready-to-show', () => settingsWindow?.show());
  // The Settings page never navigates anywhere.
  settingsWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
  void settingsWindow.loadFile(SETTINGS_PAGE);
}
