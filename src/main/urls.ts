// Pure URL checks. No Electron import here, so these can be unit tested with plain Node.

import { SITE_ORIGIN } from './config';

function parse(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/** Only https links may leave the app and open in the normal browser. */
export function isHttpsUrl(raw: string): boolean {
  return parse(raw)?.protocol === 'https:';
}

/** True when the URL belongs to the Truly Available site, so it may load inside the window. */
export function isSiteUrl(raw: string): boolean {
  return parse(raw)?.origin === SITE_ORIGIN;
}
