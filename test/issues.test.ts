import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizeLanguages,
  notificationContent,
  parseIssuesResponse,
  parseSeenState,
  queryKey,
} from '../src/main/issues';
import { apiResult, issue } from './helpers';

describe('parseIssuesResponse', () => {
  it('reads a normal API result', () => {
    const [parsed] = parseIssuesResponse({ results: [apiResult()] });
    assert.deepEqual(parsed, {
      id: 'I_kwDOabc',
      title: 'Fix typo in README',
      url: 'https://github.com/owner/repo/issues/42',
      repo: 'owner/repo',
      stars: 1200,
      language: 'Python',
      availability: 'available',
      score: 87.5,
    });
  });

  it('throws when the answer has no results list', () => {
    assert.throws(() => parseIssuesResponse({ detail: 'error' }));
    assert.throws(() => parseIssuesResponse(null));
    assert.throws(() => parseIssuesResponse([]));
  });

  it('skips results with missing fields or an unknown status', () => {
    const results = [
      apiResult({ issue: { id: 123 } }),
      apiResult({ issue: { title: undefined } }),
      apiResult({ availability: 'maybe' }),
      'not an object',
      apiResult({ issue: { id: 'ok' } }),
    ];
    assert.deepEqual(parseIssuesResponse({ results }).map((i) => i.id), ['ok']);
  });

  it('only accepts https links on github.com, so a notification can never open anything else', () => {
    const urls = ['javascript:alert(1)', 'http://github.com/a/b/issues/1', 'https://evil.example/a', 'https://github.com.evil.example/x', 'not a url'];
    const results = urls.map((url) => apiResult({ issue: { url } }));
    assert.deepEqual(parseIssuesResponse({ results }), []);
  });

  it('uses safe defaults for optional fields', () => {
    const [parsed] = parseIssuesResponse({
      results: [apiResult({ final_score: 'high', issue: { repo_stars: null, repo_language: null } })],
    });
    assert.equal(parsed?.stars, 0);
    assert.equal(parsed?.language, null);
    assert.equal(parsed?.score, 0);
  });
});

describe('normalizeLanguages and queryKey', () => {
  it('trims, removes duplicates whatever the case, and keeps at most 4', () => {
    assert.deepEqual(normalizeLanguages([' Python ', 'python', 'Java', '', 'Go', 'Rust', 'Ruby']), ['Python', 'Java', 'Go', 'Rust']);
  });

  it('gives the same key whatever the order or case of the languages', () => {
    assert.equal(
      queryKey({ languages: ['Python', 'Java'], minStars: 50, limit: 30 }),
      queryKey({ languages: ['java', 'PYTHON'], minStars: 50, limit: 10 }),
    );
  });

  it('gives a different key when the stars change', () => {
    assert.notEqual(
      queryKey({ languages: ['Python'], minStars: 50, limit: 30 }),
      queryKey({ languages: ['Python'], minStars: 100, limit: 30 }),
    );
  });
});

describe('parseSeenState', () => {
  it('turns a broken file into an empty state', () => {
    assert.deepEqual(parseSeenState('garbage'), { baselineKey: null, seenIds: [] });
    assert.deepEqual(parseSeenState({ seenIds: 'nope' }), { baselineKey: null, seenIds: [] });
  });

  it('keeps only string IDs', () => {
    assert.deepEqual(parseSeenState({ baselineKey: 5, seenIds: ['a', 1, null, 'b'] }), { baselineKey: null, seenIds: ['a', 'b'] });
  });
});

describe('notificationContent', () => {
  it('returns nothing when there is nothing new', () => {
    assert.equal(notificationContent([]), null);
  });

  it('names the repo and opens the issue when there is one', () => {
    const content = notificationContent([issue('1')]);
    assert.equal(content?.title, 'New free issue in owner/repo');
    assert.equal(content?.body, 'Issue 1');
    assert.equal(content?.url, 'https://github.com/owner/repo/issues/1');
  });

  it('combines several issues into one notification that opens the first (best) one', () => {
    const content = notificationContent([issue('1'), issue('2'), issue('3')]);
    assert.equal(content?.title, '3 new free issues');
    assert.equal(content?.url, 'https://github.com/owner/repo/issues/1');
    assert.equal(content?.body.split('\n').filter((line) => line.startsWith('•')).length, 3);
  });

  it('lists 3 issues and counts the rest', () => {
    const content = notificationContent(['1', '2', '3', '4', '5'].map((id) => issue(id)));
    assert.match(content?.body ?? '', /and 2 more/);
  });

  it('shortens very long titles', () => {
    const long = { ...issue('1'), title: 'x'.repeat(300) };
    const content = notificationContent([long]);
    assert.ok((content?.body.length ?? 0) <= 120);
    assert.ok(content?.body.endsWith('…'));
  });
});
