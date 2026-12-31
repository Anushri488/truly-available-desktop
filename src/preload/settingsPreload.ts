// Preload for the Settings window only. The live site window has no preload at all.
// It exposes exactly two functions as window.settingsApi. The page never gets ipcRenderer itself.
// Sandboxed preloads can only require 'electron', so this file imports nothing else at run time.

import { contextBridge, ipcRenderer } from 'electron';
import type { Settings, SettingsApi } from '../shared/settingsApi';

// Kept in sync with IPC_CHANNELS in src/shared/settingsApi.ts (a sandboxed preload cannot import that file).
const api: SettingsApi = {
  get: () => ipcRenderer.invoke('settings:get'),
  save: (settings: Settings) => ipcRenderer.invoke('settings:save', settings),
};

contextBridge.exposeInMainWorld('settingsApi', api);
