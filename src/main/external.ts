// The one place that opens links in the normal browser.

import { shell } from 'electron';
import { isHttpsUrl } from './urls';

/** Opens an https link in the default browser. Anything else (http, file:, javascript:) is ignored. */
export function openExternalSafe(url: string): void {
  if (isHttpsUrl(url)) void shell.openExternal(url);
}
