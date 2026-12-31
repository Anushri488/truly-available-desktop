import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Settings } from '../src/shared/settingsApi';
import { DEFAULT_SETTINGS, searchChanged, validateSettings } from '../src/main/settings';

function withChange(change: Record<string, unknown>): Record<string, unknown> {
  return { ...DEFAULT_SETTINGS, ...change };
}

describe('validateSettings', () => {
  it('accepts the defaults', () => {
    assert.deepEqual(validateSettings(DEFAULT_SETTINGS), { settings: DEFAULT_SETTINGS, errors: [] });
  });

  it('fixes the spelling of known languages and drops unknown ones and duplicates', () => {
    const { settings, errors } = validateSettings(withChange({ languages: [' python', 'JAVA', 'Cobol', 'Python'] }));
    assert.deepEqual(errors, []);
    assert.deepEqual(settings.languages, ['Python', 'Java']);
  });

  it('needs between 1 and 4 languages', () => {
    assert.equal(validateSettings(withChange({ languages: [] })).errors.length, 1);
    assert.equal(validateSettings(withChange({ languages: 'Python' })).errors.length, 1);
    assert.equal(validateSettings(withChange({ languages: ['Python', 'Java', 'Go', 'Rust', 'Ruby'] })).errors.length, 1);
    assert.deepEqual(validateSettings(withChange({ languages: ['Python', 'Java', 'Go', 'Rust'] })).errors, []);
  });

  it('needs minimum stars to be a whole number from 0 to 100,000', () => {
    for (const bad of [-1, 1.5, '50', 100_001, Number.NaN, null]) {
      assert.equal(validateSettings(withChange({ minStars: bad })).errors.length, 1, `minStars ${String(bad)}`);
    }
    for (const good of [0, 50, 100_000]) {
      assert.deepEqual(validateSettings(withChange({ minStars: good })).errors, [], `minStars ${good}`);
    }
  });

  it('never allows checking more often than every 30 minutes', () => {
    for (const bad of [0, 5, 29, 1441, 30.5, '60']) {
      assert.equal(validateSettings(withChange({ intervalMinutes: bad })).errors.length, 1, `interval ${String(bad)}`);
    }
    for (const good of [30, 60, 1440]) {
      assert.deepEqual(validateSettings(withChange({ intervalMinutes: good })).errors, [], `interval ${good}`);
    }
  });

  it('needs real true or false for the switches', () => {
    assert.equal(validateSettings(withChange({ notifications: 'yes' })).errors.length, 1);
    assert.equal(validateSettings(withChange({ startWithWindows: 1 })).errors.length, 1);
  });

  it('falls back to the defaults for broken fields, so a bad settings file still loads', () => {
    const { settings, errors } = validateSettings({ languages: ['Go'], minStars: 'lots' });
    assert.ok(errors.length > 0);
    assert.deepEqual(settings, { ...DEFAULT_SETTINGS, languages: ['Go'] });
  });

  it('copes with input that is not an object at all', () => {
    for (const input of [null, undefined, 'text', 42, []]) {
      const { settings, errors } = validateSettings(input);
      assert.ok(errors.length > 0);
      assert.deepEqual(settings, DEFAULT_SETTINGS);
    }
  });

  it('does not let a caller change the defaults through the result', () => {
    validateSettings({}).settings.languages.push('Rust');
    assert.deepEqual(DEFAULT_SETTINGS.languages, ['Python', 'JavaScript']);
  });
});

describe('searchChanged', () => {
  const base: Settings = { ...DEFAULT_SETTINGS, languages: ['Python', 'Java'] };

  it('is false when only the order of languages changes', () => {
    assert.equal(searchChanged(base, { ...base, languages: ['Java', 'Python'] }), false);
  });

  it('is false when only the timer or the switches change', () => {
    assert.equal(searchChanged(base, { ...base, intervalMinutes: 120, notifications: false, startWithWindows: true }), false);
  });

  it('is true when languages or stars change', () => {
    assert.equal(searchChanged(base, { ...base, languages: ['Python'] }), true);
    assert.equal(searchChanged(base, { ...base, minStars: 500 }), true);
  });
});
