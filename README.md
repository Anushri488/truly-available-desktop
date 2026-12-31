# Truly Available Desktop

[![CI](https://github.com/Anushri488/truly-available-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/Anushri488/truly-available-desktop/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/Anushri488/truly-available-desktop)](https://github.com/Anushri488/truly-available-desktop/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Windows desktop app that watches GitHub for beginner-friendly issues **nobody has taken yet** and notifies you the moment a new one appears.

Good first issues go fast. By the time you find one on the website, someone has often claimed it in the comments or opened a pull request. This app checks in the background, so you hear about a free issue while it is still free.

It is the desktop companion to **[Truly Available](https://github.com/Anushri488/truly-available)** ([live site](https://truly-available.onrender.com)). That project decides whether an issue is really free: it checks assignees and linked pull requests, and uses a small ML model to spot comments like "I'd like to work on this". The desktop app uses its public API and needs no GitHub token.

**[Download the latest release](https://github.com/Anushri488/truly-available-desktop/releases/latest)** · [Web app and API code](https://github.com/Anushri488/truly-available) · [Live site](https://truly-available.onrender.com)

## Features

- **Background checks.** Every 60 minutes by default (30 minutes at the least), the app looks for issues in your languages that are still free.
- **Windows notifications.** A new free issue shows a notification. Clicking it opens the issue in your normal browser. Several new issues at once come as one combined notification, not a flood.
- **No repeats, no noise.** The first check after install, and the first check after you change your languages or stars, stays silent and only remembers what is already there. Seen issues are saved on disk, so a restart never repeats a notification.
- **System tray.** Closing the window keeps the app running. The tray menu has Open, Check now, Settings, Check for updates and Quit, and shows when the last check ran.
- **Settings.** Up to 4 languages, minimum stars, check interval, notifications on or off, and start with Windows (it then opens straight into the tray).
- **The full website inside.** The main window opens the live site, with a loading screen while the free server wakes up and a Retry screen when there is no internet.
- **Automatic updates** on Windows from GitHub Releases.
- **One copy at a time.** Starting the app again brings the open window to the front.

## Screenshots

| Main window | Waking up the server |
|---|---|
| ![The main window showing the Truly Available site](docs/screenshots/main-window.png) | ![The loading screen while the server wakes up](docs/screenshots/loading.png) |

| Settings |
|---|
| <img src="docs/screenshots/settings.png" alt="The Settings window" width="420"> |

<!-- To add: a notification and the tray menu. Windows + Shift + S takes a screenshot of part of the screen.
     Save them as docs/screenshots/notification.png and docs/screenshots/tray.png, then add them to the table above. -->

## Install

### Windows 10 and 11

1. Download `Truly-Available-Setup-<version>.exe` from the [latest release](https://github.com/Anushri488/truly-available-desktop/releases/latest).
2. Run it. Windows shows a blue **"Windows protected your PC"** screen because the app is not code-signed (see [Unsigned app warnings](#unsigned-app-warnings)). Click **More info**, then **Run anyway**.
3. Pick a folder (the default is fine) and click **Install**. No administrator rights are needed.
4. The app opens. Look for the blue ✓ icon next to the clock (click **^** if it is hidden). Right-click it and choose **Settings…** to pick your languages.

Updates install themselves: the app downloads a new version in the background and installs it when you quit, or right away if you click the "Update is ready" notification.

To uninstall: **Settings → Apps → Installed apps → Truly Available → Uninstall**. Your settings stay in `%APPDATA%\Truly Available` in case you install again; delete that folder to remove them too.

### macOS (not tested on a Mac)

Each release also has `.dmg` files: `arm64` for Apple Silicon (M1 and later) and `x64` for Intel Macs. They are built automatically but **have not been tried on real Mac hardware**, and automatic updates are off on macOS. To open the unsigned app the first time, right-click it and choose **Open**, or allow it in **System Settings → Privacy & Security**. If macOS says the app "is damaged", run:

```sh
xattr -cr "/Applications/Truly Available.app"
```

### Unsigned app warnings

The app is not code-signed. A signing certificate costs money every year, and this is a free student project. What users see:

| | Warning | What to do |
|---|---|---|
| Browser download | "isn't commonly downloaded" | Choose **Keep** |
| Windows SmartScreen | "Windows protected your PC. Unknown publisher" | **More info → Run anyway** |
| macOS Gatekeeper | "cannot be opened because Apple cannot check it" or "is damaged" | Right-click **→ Open**, or the `xattr` command above |

## How it works

```mermaid
flowchart LR
  subgraph App["Electron app"]
    direction TB
    Main["Main process<br/>checker · notifier · tray<br/>settings store · updater"]
    SiteWin["Main window<br/>live site, no preload"]
    SetWin["Settings window<br/>preload: get / save only"]
    Main --- SiteWin
    Main -- "IPC, sender checked" --- SetWin
  end
  API["Truly Available API<br/>truly-available.onrender.com"]
  GH["GitHub GraphQL API"]
  Rel["GitHub Releases<br/>latest.yml + installer"]
  Disk[("%APPDATA%\Truly Available<br/>settings · seen IDs · logs")]

  Main -- "GET /api/issues every 60 min" --> API
  API --> GH
  Main -- "check every 6 h" --> Rel
  Main <--> Disk
```

One background check:

1. **Wake the server.** The API runs on free hosting that sleeps when idle, so the app calls `/api/health` until it answers (up to 2 minutes).
2. **Fetch.** `GET /api/issues?languages=...&min_stars=...&limit=30`. The server caches results for 30 minutes, which is why the app never checks more often than that.
3. **Find what is new.** [`findNewIssues()`](src/main/issues.ts) is a pure function: given this check's results and the saved state, it returns the free issues never seen before, best score first, and the state to save next.
4. **Save and notify.** The seen IDs are written to disk (temp file, then rename, so a crash never leaves half a file), then one notification is shown.

### Project layout

| Path | What it does |
|---|---|
| [`src/main/main.ts`](src/main/main.ts) | Entry point: single-instance lock, permissions, wires everything together |
| [`src/main/window.ts`](src/main/window.ts), [`health.ts`](src/main/health.ts) | Main window, loading and offline screens, navigation lock |
| [`src/main/checker.ts`](src/main/checker.ts) | Background timer, catch-up after sleep, retry after errors |
| [`src/main/apiClient.ts`](src/main/apiClient.ts) | Calls the live API with typed errors |
| [`src/main/issues.ts`](src/main/issues.ts) | **Pure** logic: parse the API answer, find new issues, word the notification |
| [`src/main/notifier.ts`](src/main/notifier.ts) | Windows notifications |
| [`src/main/seenStore.ts`](src/main/seenStore.ts) | Seen issue IDs on disk |
| [`src/main/tray.ts`](src/main/tray.ts) | Tray icon and menu |
| [`src/main/settings.ts`](src/main/settings.ts) | **Pure** settings rules and validation |
| [`src/main/settingsStore.ts`](src/main/settingsStore.ts), [`settingsWindow.ts`](src/main/settingsWindow.ts) | Settings file, Settings window, IPC handlers |
| [`src/preload/settingsPreload.ts`](src/preload/settingsPreload.ts) | The only preload: exposes `get` and `save` to the Settings page |
| [`src/renderer/settings.ts`](src/renderer/settings.ts), [`static/`](static/) | Settings page and the local status pages |
| [`src/main/startup.ts`](src/main/startup.ts), [`appIdentity.ts`](src/main/appIdentity.ts) | Start with Windows, and the app ID Windows needs for notifications |
| [`src/main/updater.ts`](src/main/updater.ts), [`logger.ts`](src/main/logger.ts) | Auto-update and the log file |
| [`test/`](test/) | 42 unit tests for the pure modules |
| [`build/installer.nsh`](build/installer.nsh) | Uninstaller step that removes the start-with-Windows entry |
| [`.github/workflows/`](.github/workflows/) | CI on every push, release on every version tag |

### Security

- The live site runs with `contextIsolation`, `sandbox` and no Node.js access, and it gets **no preload**. It cannot reach the app or the computer.
- Only the local Settings page has a preload, and it exposes exactly two functions through `contextBridge`, not `ipcRenderer`. The main process also checks that every settings call comes from the Settings page itself.
- Settings are validated in the main process, so a tampered page still cannot save a 1-minute interval or 10 languages.
- The window cannot be navigated away from the site. Other links open in the default browser, and only `https` links at all. Notification links must be `https://github.com/...`.
- Chromium permissions (camera, location and so on) are refused, except clipboard writes for the site's Copy button. Local pages have a strict Content Security Policy.
- No tokens or secrets in the app: the API is public and the server keeps its own GitHub token.
- Updates are checked against the SHA-512 hash in the release's `latest.yml` before they install.

## Development

You need Windows and Node.js 24 (the version it is built and tested with).

```powershell
git clone https://github.com/Anushri488/truly-available-desktop.git
cd truly-available-desktop
npm install
npm start          # build and run
npm test           # 42 unit tests
npm run typecheck
npm run dist:win   # installer in release\
```

`npm start` creates a **Truly Available (dev)** Start Menu shortcut. Windows only shows pop-up notifications for apps with such a shortcut; the installer makes the real one.

Logs are in `%APPDATA%\Truly Available\logs\main.log`.

To test a notification without waiting an hour, quit the app, make it forget two issues, and start it again:

```powershell
$f = "$env:APPDATA\Truly Available\seen-issues.json"
$s = Get-Content $f -Raw | ConvertFrom-Json
$s.seenIds = @($s.seenIds | Select-Object -Skip 2)
$s | ConvertTo-Json -Compress | Set-Content $f -Encoding utf8
npm start
```

### Releasing

```powershell
npm version 1.2.0 -m "Release %s"   # updates package.json, commits and tags v1.2.0
git push
git push origin v1.2.0
```

The [release workflow](.github/workflows/release.yml) then checks that the tag matches `package.json`, runs the tests, builds the Windows installer and the macOS disk images, and publishes them as one GitHub Release. Tags with a dash, such as `v1.2.0-beta.1`, become pre-releases. Windows is required; if the macOS runner is unavailable, the release goes out without the `.dmg` files. Installed apps pick up the new version the next time they start, or within 6 hours if they keep running.

## Built with

Electron 45 · TypeScript 7 (strict) · electron-builder (NSIS, DMG) · electron-updater · Node's built-in test runner · GitHub Actions

## Known limitations

- **Unsigned.** Users see SmartScreen and Gatekeeper warnings. Update files are checked against `latest.yml`, but without code signing, someone who took over the GitHub account could publish a bad release that passes that check.
- **macOS is untested** on real hardware and has no automatic updates (macOS requires an Apple-signed app for that). "Start with Windows" is built for Windows.
- **Depends on a free server.** After a quiet spell the API takes up to a minute to wake up. If it is down, the app tries again every 15 minutes.
- **Not instant.** The server caches results for 30 minutes and the app checks every 30 minutes at the most, so a new issue can take up to 60 minutes to show up with a 30-minute interval, or up to 90 minutes with the default 60.
- **Limited search.** Each check looks at up to 30 results for up to 4 languages. Only issues marked "available" are announced, not ones with an old claim.
- **A combined notification opens only the best match.** The others are listed in the notification text but have no link.
- **Large download.** The installer is about 116 MB because Electron includes Chromium.
- English only, and tested on Windows 11 only.

## License

[MIT](LICENSE) © 2026 Anushri Mishra
