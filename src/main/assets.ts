// Paths to files that ship with the app (icons, the status page). Works in development and inside the installer.

import path from 'node:path';

const ROOT = path.join(__dirname, '..', '..');

export function assetPath(name: string): string {
  return path.join(ROOT, 'assets', name);
}

export function staticPath(name: string): string {
  return path.join(ROOT, 'static', name);
}
