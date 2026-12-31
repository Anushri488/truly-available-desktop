// Types shared by the main process, the Settings preload and the Settings page. Types only: no code.

export interface Settings {
  languages: string[];
  minStars: number;
  intervalMinutes: number;
  notifications: boolean;
  startWithWindows: boolean;
}

/** What the Settings page needs to draw itself: the current values plus the allowed choices. */
export interface SettingsView {
  settings: Settings;
  languageOptions: readonly string[];
  maxLanguages: number;
  intervalOptions: readonly number[];
  maxStars: number;
}

export type SaveResult = { ok: true; settings: Settings } | { ok: false; errors: string[] };

/** The only thing the preload exposes to the Settings page, as window.settingsApi. */
export interface SettingsApi {
  get(): Promise<SettingsView>;
  save(settings: Settings): Promise<SaveResult>;
}

export const IPC_CHANNELS = {
  get: 'settings:get',
  save: 'settings:save',
} as const;
