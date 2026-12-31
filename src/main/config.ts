// Fixed settings for the app. No secrets live here: the desktop app only uses the public API.

export const SITE_URL = 'https://truly-available.onrender.com/';
export const SITE_ORIGIN = new URL(SITE_URL).origin;
export const HEALTH_URL = new URL('/api/health', SITE_URL).toString();

/** Free hosting can take about a minute to wake up, so wait up to 2 minutes in total. */
export const WAKE_TIMEOUT_MS = 120_000;
/** One health request may hang while the server boots; give up on it after 20 seconds and try again. */
export const ATTEMPT_TIMEOUT_MS = 20_000;
export const RETRY_DELAY_MS = 3_000;
