// Runs the background check on a timer: wake the server, fetch issues, find new ones, notify.

import { powerMonitor } from 'electron';
import { ApiError, fetchIssues } from './apiClient';
import { FIRST_CHECK_DELAY_MS, RETRY_AFTER_ERROR_MS } from './config';
import { waitForServer } from './health';
import { findNewIssues, type IssueQuery, queryKey } from './issues';
import { createLogger } from './logger';
import { notifyNewIssues } from './notifier';
import { loadSeen, saveSeen } from './seenStore';
import { MIN_INTERVAL_MINUTES } from './settings';

export interface CheckerOptions {
  getQuery: () => IssueQuery;
  getIntervalMinutes: () => number;
  notificationsEnabled: () => boolean;
  /** Called after every check, so the tray can show when the last check ran. */
  onResult?: (result: CheckResult) => void;
}

export type CheckResult =
  | { status: 'ok'; checked: number; newCount: number; baseline: boolean }
  | { status: 'error'; message: string };

const logger = createLogger('checker');

function log(message: string): void {
  logger.info(message);
}

export class IssueChecker {
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<CheckResult> | null = null;
  private lastCheckAt = 0;

  constructor(private readonly options: CheckerOptions) {}

  start(): void {
    this.scheduleIn(FIRST_CHECK_DELAY_MS);
    // Timers do not run while the laptop sleeps. After waking up, check soon if a check is overdue.
    powerMonitor.on('resume', () => {
      if (Date.now() - this.lastCheckAt >= this.intervalMs()) this.scheduleIn(FIRST_CHECK_DELAY_MS);
    });
  }

  /** The interval changed: plan the next check from the last one, using the new interval. */
  reschedule(): void {
    if (this.running) return; // The running check schedules the next one when it ends.
    const sinceLast = Date.now() - this.lastCheckAt;
    this.scheduleIn(Math.max(FIRST_CHECK_DELAY_MS, this.intervalMs() - sinceLast));
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Runs a check now. If one is already running, returns that one instead of starting a second. */
  checkNow(): Promise<CheckResult> {
    if (this.running) return this.running;
    this.stop();
    this.running = this.run().then((result) => {
      this.running = null;
      this.scheduleIn(result.status === 'ok' ? this.intervalMs() : RETRY_AFTER_ERROR_MS);
      this.options.onResult?.(result);
      return result;
    });
    return this.running;
  }

  /** The interval from the settings, but never below 30 minutes: the server caches results for 30 minutes. */
  private intervalMs(): number {
    return Math.max(MIN_INTERVAL_MINUTES, this.options.getIntervalMinutes()) * 60_000;
  }

  private scheduleIn(ms: number): void {
    this.stop();
    this.timer = setTimeout(() => void this.checkNow(), ms);
  }

  private async run(): Promise<CheckResult> {
    this.lastCheckAt = Date.now();
    try {
      const wake = await waitForServer();
      if (!wake.ok) return this.fail(wake.reason === 'offline' ? 'No internet connection' : 'The server did not wake up');

      const query = this.options.getQuery();
      const results = await fetchIssues(query);
      const previous = loadSeen();
      const key = queryKey(query);
      const { newIssues, nextState } = findNewIssues(results, previous, key);
      saveSeen(nextState);

      const baseline = previous.baselineKey !== key;
      if (baseline) {
        log(`First check for this search: saved ${nextState.seenIds.length} issue IDs, no notification`);
      } else {
        log(`Checked ${results.length} issues, ${newIssues.length} new`);
      }
      if (newIssues.length > 0 && this.options.notificationsEnabled()) notifyNewIssues(newIssues);

      return { status: 'ok', checked: results.length, newCount: newIssues.length, baseline };
    } catch (error) {
      return this.fail(error instanceof ApiError ? error.message : `Unexpected error: ${String(error)}`);
    }
  }

  private fail(message: string): CheckResult {
    log(`Check failed: ${message}. Trying again in ${RETRY_AFTER_ERROR_MS / 60_000} minutes`);
    return { status: 'error', message };
  }
}
