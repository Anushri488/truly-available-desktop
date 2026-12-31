// Tells TypeScript that the Settings page has window.settingsApi (added by the preload).
// Written without import/export so the page script compiles to a plain browser script.

interface Window {
  settingsApi: import('../shared/settingsApi').SettingsApi;
}
