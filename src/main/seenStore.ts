// Saves the seen issue IDs to disk, so a restart does not bring back old notifications.
// File: %APPDATA%\truly-available-desktop\seen-issues.json

import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { EMPTY_SEEN, parseSeenState, type SeenState } from './issues';

function filePath(): string {
  return path.join(app.getPath('userData'), 'seen-issues.json');
}

export function loadSeen(): SeenState {
  try {
    // Strip a byte order mark: Windows PowerShell 5.1 adds one when it saves a file as UTF-8.
    const text = fs.readFileSync(filePath(), 'utf8').replace(/^\uFEFF/, '');
    return parseSeenState(JSON.parse(text));
  } catch {
    // No file yet (first run) or a broken file: start fresh. The next check is then a silent baseline.
    return { ...EMPTY_SEEN };
  }
}

export function saveSeen(state: SeenState): void {
  const target = filePath();
  const temp = `${target}.tmp`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  // Write to a temp file first, then rename: a crash halfway never leaves a half-written file.
  fs.writeFileSync(temp, JSON.stringify(state), 'utf8');
  fs.renameSync(temp, target);
}
