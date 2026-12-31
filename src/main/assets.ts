// Paths to files that ship with the app (icons, the status page). Works in development and inside the installer.

import path from 'node:path';

const ROOT = path.join(__dirname, '..', '..');

/**
 * Icons are copied out of the app.asar archive at install time ("asarUnpack" in package.json), because
 * Windows itself reads the notification icon and cannot look inside the archive.
 */
export function assetPath(name: string): string {
  return path.join(ROOT, 'assets', name).replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
}

export function staticPath(name: string): string {
  return path.join(ROOT, 'static', name);
}
