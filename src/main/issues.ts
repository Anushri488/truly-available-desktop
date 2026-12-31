// Pure logic for issues: read the API response, find the new free ones, and word the notification.
// No Electron or file system here, so every function can be unit tested with plain Node.

export type Availability = 'available' | 'stale_claim' | 'likely_taken' | 'taken';

const AVAILABILITIES: ReadonlySet<string> = new Set(['available', 'stale_claim', 'likely_taken', 'taken']);

export interface FoundIssue {
  id: string;
  title: string;
  url: string;
  repo: string;
  stars: number;
  language: string | null;
  availability: Availability;
  score: number;
}

export interface IssueQuery {
  languages: string[];
  minStars: number;
  limit: number;
}

/** What we remember between checks. baselineKey says which search the seen IDs were collected for. */
export interface SeenState {
  baselineKey: string | null;
  seenIds: string[];
}

export const EMPTY_SEEN: SeenState = { baselineKey: null, seenIds: [] };
/** Enough for years of hourly checks, while the file stays small. */
export const MAX_SEEN_IDS = 5000;
/** The API only searches the first 4 languages. */
export const MAX_LANGUAGES = 4;

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Only real GitHub links may end up in a notification that opens the browser. */
function isGitHubUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.hostname === 'github.com';
  } catch {
    return false;
  }
}

/** Cleans the languages list the same way every time, so the same search always gets the same key. */
export function normalizeLanguages(languages: readonly string[]): string[] {
  const unique = new Map<string, string>();
  for (const raw of languages) {
    const name = raw.trim();
    if (name && !unique.has(name.toLowerCase())) unique.set(name.toLowerCase(), name);
  }
  return [...unique.values()].slice(0, MAX_LANGUAGES);
}

/** A short ID for a search. When it changes (new languages or stars), the next check starts a new baseline. */
export function queryKey(query: IssueQuery): string {
  const languages = normalizeLanguages(query.languages)
    .map((name) => name.toLowerCase())
    .sort();
  return JSON.stringify({ languages, minStars: query.minStars });
}

/** Turns the /api/issues JSON into FoundIssue objects. Results with missing or odd fields are skipped. */
export function parseIssuesResponse(data: unknown): FoundIssue[] {
  if (!isObject(data) || !Array.isArray(data.results)) {
    throw new Error('The API answer has no results list');
  }
  const issues: FoundIssue[] = [];
  for (const item of data.results) {
    if (!isObject(item) || !isObject(item.issue)) continue;
    const { issue } = item;
    const { availability } = item;
    if (
      typeof issue.id !== 'string' ||
      typeof issue.title !== 'string' ||
      typeof issue.url !== 'string' ||
      typeof issue.repo_full_name !== 'string' ||
      typeof availability !== 'string' ||
      !AVAILABILITIES.has(availability) ||
      !isGitHubUrl(issue.url)
    ) {
      continue;
    }
    issues.push({
      id: issue.id,
      title: issue.title,
      url: issue.url,
      repo: issue.repo_full_name,
      stars: typeof issue.repo_stars === 'number' ? issue.repo_stars : 0,
      language: typeof issue.repo_language === 'string' ? issue.repo_language : null,
      availability: availability as Availability,
      score: typeof item.final_score === 'number' ? item.final_score : 0,
    });
  }
  return issues;
}

/**
 * The heart of the app. Given this check's results and what we saw before, returns:
 * - newIssues: free issues we have never seen, best score first. Empty when this check is a new baseline:
 *   the very first check, or the first check after the search settings changed.
 * - nextState: what to save to disk for the next check.
 * Issues that were taken stay unseen, so one that becomes free later still counts as new.
 */
export function findNewIssues(
  results: readonly FoundIssue[],
  previous: SeenState,
  key: string,
): { newIssues: FoundIssue[]; nextState: SeenState } {
  const seen = new Set(previous.seenIds);
  const fresh = new Map<string, FoundIssue>();
  for (const issue of results) {
    if (issue.availability === 'available' && !seen.has(issue.id) && !fresh.has(issue.id)) {
      fresh.set(issue.id, issue);
    }
  }

  const isBaseline = previous.baselineKey !== key;
  const newIssues = isBaseline ? [] : [...fresh.values()].sort((a, b) => b.score - a.score);
  // Newest IDs first, so the oldest ones drop off when the list is full.
  const seenIds = [...fresh.keys(), ...previous.seenIds].slice(0, MAX_SEEN_IDS);

  return { newIssues, nextState: { baselineKey: key, seenIds } };
}

/** Reads the saved state. Anything broken gives an empty state, so the next check is a silent baseline. */
export function parseSeenState(data: unknown): SeenState {
  if (!isObject(data) || !Array.isArray(data.seenIds)) return { ...EMPTY_SEEN };
  const baselineKey = typeof data.baselineKey === 'string' ? data.baselineKey : null;
  const seenIds = data.seenIds.filter((id): id is string => typeof id === 'string').slice(0, MAX_SEEN_IDS);
  return { baselineKey, seenIds };
}

export interface NotificationContent {
  title: string;
  body: string;
  /** The issue that opens when the notification is clicked: the only one, or the best match. */
  url: string;
}

function shorten(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** One notification for any number of new issues, so several at once never flood the screen. */
export function notificationContent(newIssues: readonly FoundIssue[]): NotificationContent | null {
  const [top] = newIssues;
  if (!top) return null;

  if (newIssues.length === 1) {
    return { title: `New free issue in ${top.repo}`, body: shorten(top.title, 120), url: top.url };
  }

  const shown = 3;
  const lines = newIssues.slice(0, shown).map((issue) => `• ${shorten(`${issue.repo}: ${issue.title}`, 70)}`);
  const more = newIssues.length - shown;
  if (more > 0) lines.push(`and ${more} more`);
  lines.push('Click to open the best match.');
  return { title: `${newIssues.length} new free issues`, body: lines.join('\n'), url: top.url };
}
