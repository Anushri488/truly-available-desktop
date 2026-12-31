// Shows Windows notifications for new free issues.

import { Notification } from 'electron';
import { assetPath } from './assets';
import { openExternalSafe } from './external';
import { type FoundIssue, notificationContent } from './issues';
import { createLogger } from './logger';

const log = createLogger('notifier');

// Keep a reference until the notification is gone. Without it, garbage collection can remove the
// Notification object and its click handler stops working.
const active = new Set<Notification>();

export function notifyNewIssues(newIssues: readonly FoundIssue[]): boolean {
  const content = notificationContent(newIssues);
  if (!content) return false;
  return show(content.title, content.body, () => openExternalSafe(content.url));
}

/** A plain message, for example the result of "Check now". onClick is optional. */
export function notifyInfo(title: string, body: string, onClick?: () => void): boolean {
  return show(title, body, onClick);
}

function show(title: string, body: string, onClick?: () => void): boolean {
  if (!Notification.isSupported()) return false;

  const notification = new Notification({ title, body, icon: assetPath('icon.png') });
  active.add(notification);
  const release = (): void => {
    active.delete(notification);
  };

  notification.on('click', () => {
    onClick?.();
    release();
  });
  notification.on('close', release);
  notification.on('failed', (_event, error) => {
    log.error(`Windows could not show the notification: ${error}`);
    release();
  });

  notification.show();
  return true;
}
