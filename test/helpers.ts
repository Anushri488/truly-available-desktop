// Small builders that keep the tests short and readable.

import type { Availability, FoundIssue } from '../src/main/issues';

export function issue(id: string, availability: Availability = 'available', score = 50): FoundIssue {
  return {
    id,
    title: `Issue ${id}`,
    url: `https://github.com/owner/repo/issues/${id}`,
    repo: 'owner/repo',
    stars: 100,
    language: 'Python',
    availability,
    score,
  };
}

/** One result in the shape the live /api/issues endpoint returns. */
export function apiResult(overrides: { issue?: Record<string, unknown>; [key: string]: unknown } = {}): Record<string, unknown> {
  const { issue: issueOverrides, ...rest } = overrides;
  return {
    issue: {
      id: 'I_kwDOabc',
      number: 42,
      title: 'Fix typo in README',
      url: 'https://github.com/owner/repo/issues/42',
      repo_full_name: 'owner/repo',
      repo_stars: 1200,
      repo_language: 'Python',
      ...issueOverrides,
    },
    availability: 'available',
    final_score: 87.5,
    reasons: [],
    warnings: [],
    ...rest,
  };
}
