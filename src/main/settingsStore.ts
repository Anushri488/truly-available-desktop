// Loads and saves the settings file: %APPDATA%\truly-available-desktop\settings.json

import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import type { Settings } from '../shared/settingsApi';
import { DEFAULT_SETTINGS, validateSettings } from './settings';

type Listener = (next: Settings, previous: Settings) => void;

function filePath(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

export class SettingsStore {
  private current: Settings;
  private readonly listeners: Listener[] = [];

  constructor() {
    this.current = SettingsStore.readFile();
  }

  private static readFile(): Settings {
    try {
      const text = fs.readFileSync(filePath(), 'utf8').replace(/^\uFEFF/, '');
      // A field that is missing or broken falls back to its default, the rest is kept.
      return validateSettings({ ...DEFAULT_SETTINGS, ...(JSON.parse(text) as object) }).settings;
    } catch {
      return { ...DEFAULT_SETTINGS, languages: [...DEFAULT_SETTINGS.languages] };
    }
  }

  get(): Settings {
    return { ...this.current, languages: [...this.current.languages] };
  }

  /** Validates, saves to disk and tells listeners. Returns the problems instead when the input is invalid. */
  save(input: unknown): { ok: true; settings: Settings } | { ok: false; errors: string[] } {
    const { settings, errors } = validateSettings(input);
    if (errors.length > 0) return { ok: false, errors };

    const target = filePath();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(`${target}.tmp`, JSON.stringify(settings, null, 2), 'utf8');
    fs.renameSync(`${target}.tmp`, target);

    const previous = this.current;
    this.current = settings;
    for (const listener of this.listeners) listener(this.get(), previous);
    return { ok: true, settings: this.get() };
  }

  onChange(listener: Listener): void {
    this.listeners.push(listener);
  }
}
