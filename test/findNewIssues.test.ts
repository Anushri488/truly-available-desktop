import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EMPTY_SEEN, findNewIssues, MAX_SEEN_IDS, type SeenState } from '../src/main/issues';
import { issue } from './helpers';

const KEY = 'python-50';

describe('findNewIssues', () => {
  it('stays quiet on the very first check but remembers every free issue', () => {
    const { newIssues, nextState } = findNewIssues([issue('a'), issue('b')], EMPTY_SEEN, KEY);
    assert.deepEqual(newIssues, []);
    assert.deepEqual(nextState, { baselineKey: KEY, seenIds: ['a', 'b'] });
  });

  it('reports only free issues that were not seen before', () => {
    const previous: SeenState = { baselineKey: KEY, seenIds: ['a'] };
    const { newIssues } = findNewIssues([issue('a'), issue('b'), issue('c', 'taken')], previous, KEY);
    assert.deepEqual(newIssues.map((i) => i.id), ['b']);
  });

  it('never repeats an issue on the next check', () => {
    const first = findNewIssues([issue('a')], { baselineKey: KEY, seenIds: [] }, KEY);
    assert.equal(first.newIssues.length, 1);
    const second = findNewIssues([issue('a')], first.nextState, KEY);
    assert.deepEqual(second.newIssues, []);
  });

  it('sorts new issues by score, best first', () => {
    const previous: SeenState = { baselineKey: KEY, seenIds: [] };
    const results = [issue('low', 'available', 10), issue('high', 'available', 90), issue('mid', 'available', 50)];
    const { newIssues } = findNewIssues(results, previous, KEY);
    assert.deepEqual(newIssues.map((i) => i.id), ['high', 'mid', 'low']);
  });

  it('ignores issues that are taken, likely taken or have an old claim, and does not remember them', () => {
    const previous: SeenState = { baselineKey: KEY, seenIds: [] };
    const results = [issue('t', 'taken'), issue('l', 'likely_taken'), issue('s', 'stale_claim')];
    const { newIssues, nextState } = findNewIssues(results, previous, KEY);
    assert.deepEqual(newIssues, []);
    assert.deepEqual(nextState.seenIds, []);
  });

  it('reports an issue that was taken before and is free now', () => {
    const before = findNewIssues([issue('x', 'taken')], { baselineKey: KEY, seenIds: [] }, KEY);
    const after = findNewIssues([issue('x', 'available')], before.nextState, KEY);
    assert.deepEqual(after.newIssues.map((i) => i.id), ['x']);
  });

  it('counts an issue only once when the API returns it twice', () => {
    const { newIssues, nextState } = findNewIssues([issue('a'), issue('a')], { baselineKey: KEY, seenIds: [] }, KEY);
    assert.equal(newIssues.length, 1);
    assert.deepEqual(nextState.seenIds, ['a']);
  });

  it('starts a quiet new baseline when the search changes, and keeps the old IDs', () => {
    const previous: SeenState = { baselineKey: 'python-50', seenIds: ['old'] };
    const { newIssues, nextState } = findNewIssues([issue('java1')], previous, 'java-50');
    assert.deepEqual(newIssues, []);
    assert.deepEqual(nextState, { baselineKey: 'java-50', seenIds: ['java1', 'old'] });
  });

  it(`keeps at most ${MAX_SEEN_IDS} IDs and drops the oldest`, () => {
    const old = Array.from({ length: MAX_SEEN_IDS }, (_, n) => `old${n}`);
    const { nextState } = findNewIssues([issue('new')], { baselineKey: KEY, seenIds: old }, KEY);
    assert.equal(nextState.seenIds.length, MAX_SEEN_IDS);
    assert.equal(nextState.seenIds[0], 'new');
    assert.ok(!nextState.seenIds.includes(`old${MAX_SEEN_IDS - 1}`));
  });

  it('does not change its inputs', () => {
    const results = [issue('b', 'available', 1), issue('a', 'available', 2)];
    const previous: SeenState = { baselineKey: KEY, seenIds: ['z'] };
    const resultsCopy = structuredClone(results);
    const previousCopy = structuredClone(previous);
    findNewIssues(results, previous, KEY);
    assert.deepEqual(results, resultsCopy);
    assert.deepEqual(previous, previousCopy);
  });

  it('handles an empty result list', () => {
    const { newIssues, nextState } = findNewIssues([], { baselineKey: KEY, seenIds: ['a'] }, KEY);
    assert.deepEqual(newIssues, []);
    assert.deepEqual(nextState.seenIds, ['a']);
  });
});
