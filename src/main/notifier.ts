// Shows Windows notifications for new free issues.

import { Notification } from 'electron';
import { openExternalSafe } from './external';
import { type FoundIssue, notificationContent } from './issues';

// Keep a reference until the notification is gone. Without it, garbage collection can remove the
// Notification object and its click handler stops working.
const active = new Set<Notification>();

export function notifyNewIssues(newIssues: readonly FoundIssue[]): boolean {
  const content = notificationContent(newIssues);
  if (!content || !Notification.isSupported()) return false;

  const notification = new Notification({ title: content.title, body: content.body });
  active.add(notification);
  const release = (): void => {
    active.delete(notification);
  };

  notification.on('click', () => {
    openExternalSafe(content.url);
    release();
  });
  notification.on('close', release);
  notification.on('failed', (_event, error) => {
    console.error('[notifier] Windows could not show the notification:', error);
    release();
  });

  notification.show();
  return true;
}
