// Waits for the free-hosted server to wake up before the window loads the site.

import { net } from 'electron';
import { ATTEMPT_TIMEOUT_MS, HEALTH_URL, RETRY_DELAY_MS, WAKE_TIMEOUT_MS } from './config';

export type WakeResult = { ok: true } | { ok: false; reason: 'offline' | 'timeout' };

// Chromium network errors that mean "this computer has no internet", not "the server is asleep".
const NO_INTERNET_ERRORS = ['ERR_INTERNET_DISCONNECTED', 'ERR_NAME_NOT_RESOLVED', 'ERR_NETWORK_CHANGED'];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function looksOffline(error: unknown): boolean {
  const text = String(error);
  return NO_INTERNET_ERRORS.some((code) => text.includes(code));
}

/** Calls /api/health again and again until it answers, the internet is gone, or time runs out. */
export async function waitForServer(): Promise<WakeResult> {
  const deadline = Date.now() + WAKE_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (!net.isOnline()) return { ok: false, reason: 'offline' };

    try {
      const response = await net.fetch(HEALTH_URL, { signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS) });
      if (response.ok) return { ok: true };
      // A 502 or 503 while the server boots: keep waiting.
    } catch (error) {
      if (looksOffline(error)) return { ok: false, reason: 'offline' };
      // A timeout or a refused connection while the server boots: keep waiting.
    }

    await delay(RETRY_DELAY_MS);
  }

  return { ok: false, reason: net.isOnline() ? 'timeout' : 'offline' };
}
