// A tiny log file, so problems in the installed app (where there is no terminal) can still be found.
// File: %APPDATA%\Truly Available\logs\main.log (renamed to main.old.log once it passes 1 MB).

import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

type Level = 'info' | 'warn' | 'error';

const MAX_BYTES = 1_000_000;

function write(level: Level, scope: string, message: string): void {
  const line = `${new Date().toISOString()} [${level}] [${scope}] ${message}`;
  if (level === 'error') console.error(line);
  else console.log(line);

  try {
    const file = path.join(app.getPath('logs'), 'main.log');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) {
      fs.renameSync(file, path.join(path.dirname(file), 'main.old.log'));
    }
    fs.appendFileSync(file, `${line}\n`, 'utf8');
  } catch {
    // Logging must never crash the app.
  }
}

function text(message: unknown): string {
  return message instanceof Error ? message.message : String(message);
}

export interface Logger {
  info(message: unknown): void;
  warn(message: unknown): void;
  error(message: unknown): void;
  debug(message: unknown): void;
}

/** A logger for one part of the app. It also fits electron-updater's logger interface. */
export function createLogger(scope: string): Logger {
  return {
    info: (message) => write('info', scope, text(message)),
    warn: (message) => write('warn', scope, text(message)),
    error: (message) => write('error', scope, text(message)),
    debug: () => {
      /* too noisy for the file */
    },
  };
}
