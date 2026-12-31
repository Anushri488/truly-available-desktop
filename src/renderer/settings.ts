// Script for the Settings page. It runs in a sandbox and talks to the app only through window.settingsApi.
// No import/export on purpose: this compiles to a plain script that the page loads with <script src>.

type SettingsData = import('../shared/settingsApi').Settings;
type SettingsViewData = import('../shared/settingsApi').SettingsView;

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

function intervalLabel(minutes: number): string {
  if (minutes < 60) return `Every ${minutes} minutes`;
  const hours = minutes / 60;
  return hours === 1 ? 'Every hour' : `Every ${hours} hours`;
}

function setMessage(text: string, kind: 'error' | 'ok' | ''): void {
  const box = byId<HTMLDivElement>('message');
  box.textContent = text;
  box.className = `message ${kind}`;
  box.hidden = text === '';
}

async function init(): Promise<void> {
  const view: SettingsViewData = await window.settingsApi.get();
  const selected = new Set(view.settings.languages);

  const chips = byId<HTMLDivElement>('languages');
  const counter = byId<HTMLSpanElement>('langCount');
  const drawChips = (): void => {
    chips.replaceChildren();
    for (const name of view.languageOptions) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.textContent = name;
      const on = selected.has(name);
      chip.setAttribute('aria-pressed', String(on));
      // Once 4 are picked, the others are disabled: the API only searches 4 languages.
      chip.disabled = !on && selected.size >= view.maxLanguages;
      chip.addEventListener('click', () => {
        if (selected.has(name)) selected.delete(name);
        else selected.add(name);
        drawChips();
      });
      chips.append(chip);
    }
    counter.textContent = `${selected.size} of ${view.maxLanguages}`;
  };
  drawChips();

  const stars = byId<HTMLInputElement>('minStars');
  stars.max = String(view.maxStars);
  stars.value = String(view.settings.minStars);

  const interval = byId<HTMLSelectElement>('interval');
  for (const minutes of view.intervalOptions) {
    const option = document.createElement('option');
    option.value = String(minutes);
    option.textContent = intervalLabel(minutes);
    interval.append(option);
  }
  interval.value = String(view.settings.intervalMinutes);

  const notifications = byId<HTMLInputElement>('notifications');
  notifications.checked = view.settings.notifications;
  const startWithWindows = byId<HTMLInputElement>('startWithWindows');
  startWithWindows.checked = view.settings.startWithWindows;

  byId<HTMLButtonElement>('cancel').addEventListener('click', () => window.close());

  byId<HTMLFormElement>('form').addEventListener('submit', (event) => {
    event.preventDefault();
    void (async () => {
      // Keep the order the user sees, not the order they clicked.
      const settings: SettingsData = {
        languages: view.languageOptions.filter((name) => selected.has(name)),
        minStars: Number(stars.value),
        intervalMinutes: Number(interval.value),
        notifications: notifications.checked,
        startWithWindows: startWithWindows.checked,
      };
      const save = byId<HTMLButtonElement>('save');
      save.disabled = true;
      setMessage('', '');
      try {
        const result = await window.settingsApi.save(settings);
        if (result.ok) {
          setMessage('Saved.', 'ok');
          setTimeout(() => window.close(), 600);
        } else {
          setMessage(result.errors.join(' '), 'error');
          save.disabled = false;
        }
      } catch {
        setMessage('Could not save. Please try again.', 'error');
        save.disabled = false;
      }
    })();
  });

  byId<HTMLFormElement>('form').hidden = false;
}

init().catch(() => setMessage('Could not load the settings.', 'error'));
