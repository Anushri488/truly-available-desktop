// The main window: shows a local status page while the server wakes up, then the live site.

import path from 'node:path';
import { BrowserWindow, shell } from 'electron';
import { SITE_URL } from './config';
import { waitForServer } from './health';
import { isHttpsUrl, isSiteUrl } from './urls';

type StatusState = 'loading' | 'offline' | 'timeout';

const STATUS_PAGE = path.join(__dirname, '..', '..', 'static', 'status.html');
// Chromium's "navigation aborted" code. It fires when one page load replaces another, so it is not a real failure.
const ERR_ABORTED = -3;

export function openExternalSafe(url: string): void {
  if (isHttpsUrl(url)) void shell.openExternal(url);
}

function showStatus(win: BrowserWindow, state: StatusState): Promise<void> {
  return win.loadFile(STATUS_PAGE, { query: { state } });
}

let loading = false;

/** Shows the loading page, waits for the server, then loads the site or shows an error page. */
async function loadSite(win: BrowserWindow): Promise<void> {
  if (loading) return;
  loading = true;
  try {
    await showStatus(win, 'loading');
    const result = await waitForServer();
    if (win.isDestroyed()) return;
    if (result.ok) {
      await win.loadURL(SITE_URL);
    } else {
      await showStatus(win, result.reason);
    }
  } catch {
    // loadURL rejects when the page fails to load. The did-fail-load handler below shows the error page.
  } finally {
    loading = false;
  }
}

function lockDownNavigation(win: BrowserWindow): void {
  const contents = win.webContents;

  // Links that try to leave the site open in the normal browser instead, and only if they are https.
  contents.on('will-navigate', (event, url) => {
    if (isSiteUrl(url)) return;
    event.preventDefault();
    openExternalSafe(url);
  });

  // The Retry button on the status page sets the URL hash to #retry.
  contents.on('did-navigate-in-page', (_event, url) => {
    if (url.startsWith('file:') && new URL(url).hash === '#retry') void loadSite(win);
  });

  // The site was reachable a moment ago but the page load failed, for example because the Wi-Fi dropped.
  contents.on('did-fail-load', (_event, errorCode, _description, url, isMainFrame) => {
    if (!isMainFrame || errorCode === ERR_ABORTED || !isSiteUrl(url)) return;
    void showStatus(win, 'offline');
  });
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 520,
    minHeight: 480,
    show: false,
    title: 'Truly Available',
    backgroundColor: '#eef2ff',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      // No preload: the live site gets no access to Node or to the app.
    },
  });

  win.once('ready-to-show', () => win.show());
  lockDownNavigation(win);
  void loadSite(win);
  return win;
}
