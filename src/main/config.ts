// Fixed settings for the app. No secrets live here: the desktop app only uses the public API.

export const SITE_URL = 'https://truly-available.onrender.com/';
export const SITE_ORIGIN = new URL(SITE_URL).origin;
export const HEALTH_URL = new URL('/api/health', SITE_URL).toString();

/** Free hosting can take about a minute to wake up, so wait up to 2 minutes in total. */
export const WAKE_TIMEOUT_MS = 120_000;
/** One health request may hang while the server boots; give up on it after 20 seconds and try again. */
export const ATTEMPT_TIMEOUT_MS = 20_000;
export const RETRY_DELAY_MS = 3_000;

// Background check. Step 4 moves languages, stars and interval into a Settings window.
export const DEFAULT_LANGUAGES = ['Python', 'JavaScript'];
export const DEFAULT_MIN_STARS = 50;
export const DEFAULT_INTERVAL_MINUTES = 60;
/** The server caches results for 30 minutes, so checking more often would only repeat the same answer. */
export const MIN_INTERVAL_MINUTES = 30;
export const RESULT_LIMIT = 30;
/** The first check starts a few seconds after launch, so it does not slow down opening the window. */
export const FIRST_CHECK_DELAY_MS = 5_000;
/** After a failed check (no internet, server down), try again sooner than the normal interval. */
export const RETRY_AFTER_ERROR_MS = 15 * 60_000;
/** A search that is not cached on the server can take 20 seconds or more. */
export const API_TIMEOUT_MS = 90_000;
