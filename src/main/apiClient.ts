// Calls the live Truly Available API. It needs no token: the server holds its own GitHub token.

import { net } from 'electron';
import { API_TIMEOUT_MS, SITE_URL } from './config';
import { type FoundIssue, type IssueQuery, normalizeLanguages, parseIssuesResponse } from './issues';

export type ApiErrorKind = 'offline' | 'timeout' | 'rate_limited' | 'server' | 'bad_response';

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function issuesUrl(query: IssueQuery): string {
  const params = new URLSearchParams({
    languages: normalizeLanguages(query.languages).join(','),
    min_stars: String(query.minStars),
    limit: String(query.limit),
  });
  return new URL(`/api/issues?${params.toString()}`, SITE_URL).toString();
}

export async function fetchIssues(query: IssueQuery): Promise<FoundIssue[]> {
  let response: Response;
  try {
    response = await net.fetch(issuesUrl(query), { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new ApiError('timeout', 'The server did not answer in time');
    }
    throw new ApiError('offline', `Network error: ${String(error)}`);
  }

  if (response.status === 429) throw new ApiError('rate_limited', 'Too many requests, the server asked us to wait');
  if (!response.ok) throw new ApiError('server', `The server answered HTTP ${response.status}`);

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('bad_response', 'The server answer was not JSON');
  }
  try {
    return parseIssuesResponse(data);
  } catch (error) {
    throw new ApiError('bad_response', String(error));
  }
}
