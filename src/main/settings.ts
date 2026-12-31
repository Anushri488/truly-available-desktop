// Pure settings rules: defaults, allowed values and validation. No Electron here, so it is easy to test.

import type { Settings } from '../shared/settingsApi';

/** The same languages the website offers. */
export const LANGUAGE_OPTIONS = [
  'Python', 'JavaScript', 'TypeScript', 'Java', 'Go', 'Rust',
  'C++', 'C#', 'Ruby', 'PHP', 'Kotlin', 'Dart',
] as const;

/** The API only searches the first 4 languages. */
export const MAX_LANGUAGES = 4;
/** The server caches results for 30 minutes, so checking more often only repeats the same answer. */
export const MIN_INTERVAL_MINUTES = 30;
export const MAX_INTERVAL_MINUTES = 24 * 60;
export const INTERVAL_OPTIONS = [30, 60, 120, 180, 360, 720, 1440] as const;
export const MAX_STARS = 100_000;

export const DEFAULT_SETTINGS: Settings = {
  languages: ['Python', 'JavaScript'],
  minStars: 50,
  intervalMinutes: 60,
  notifications: true,
  startWithWindows: false,
};

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWholeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/**
 * Checks settings that came from the Settings page or from the settings file.
 * Returns clean settings (bad fields fall back to the defaults) and a list of problems.
 * Saving is refused when there are problems; loading a file just uses the clean settings.
 */
export function validateSettings(input: unknown): { settings: Settings; errors: string[] } {
  const raw: Json = isObject(input) ? input : {};
  const errors: string[] = [];
  const settings: Settings = { ...DEFAULT_SETTINGS, languages: [...DEFAULT_SETTINGS.languages] };

  if (Array.isArray(raw.languages)) {
    const byLowerCase = new Map<string, string>(LANGUAGE_OPTIONS.map((name) => [name.toLowerCase(), name]));
    const picked: string[] = [];
    for (const item of raw.languages) {
      const name = typeof item === 'string' ? byLowerCase.get(item.trim().toLowerCase()) : undefined;
      if (name && !picked.includes(name)) picked.push(name);
    }
    if (picked.length === 0) errors.push('Pick at least one language.');
    else if (picked.length > MAX_LANGUAGES) errors.push(`Pick at most ${MAX_LANGUAGES} languages.`);
    else settings.languages = picked;
  } else {
    errors.push('Pick at least one language.');
  }

  if (isWholeNumber(raw.minStars) && raw.minStars >= 0 && raw.minStars <= MAX_STARS) {
    settings.minStars = raw.minStars;
  } else {
    errors.push(`Minimum stars must be a whole number from 0 to ${MAX_STARS.toLocaleString('en-US')}.`);
  }

  if (isWholeNumber(raw.intervalMinutes) && raw.intervalMinutes >= MIN_INTERVAL_MINUTES && raw.intervalMinutes <= MAX_INTERVAL_MINUTES) {
    settings.intervalMinutes = raw.intervalMinutes;
  } else {
    errors.push(`Check interval must be between ${MIN_INTERVAL_MINUTES} minutes and 24 hours.`);
  }

  if (typeof raw.notifications === 'boolean') settings.notifications = raw.notifications;
  else errors.push('Notifications must be on or off.');

  if (typeof raw.startWithWindows === 'boolean') settings.startWithWindows = raw.startWithWindows;
  else errors.push('Start with Windows must be on or off.');

  return { settings, errors };
}

/** True when the change needs a fresh search (and so a new silent baseline), not just a new timer. */
export function searchChanged(before: Settings, after: Settings): boolean {
  const key = (s: Settings): string => JSON.stringify([[...s.languages].sort(), s.minStars]);
  return key(before) !== key(after);
}
