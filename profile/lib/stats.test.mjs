import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dateRange, languageSquares, streaks, towerHeight } from './stats.mjs';

const days = (...counts) => counts.map((count, i) => ({ date: addDays('2026-01-01', i), count }));

test('longest streak is found with its dates', () => {
  const { longest } = streaks(days(1, 0, 2, 3, 1, 0, 1));
  assert.deepEqual(longest, { length: 3, start: '2026-01-03', end: '2026-01-05' });
});
test('an empty today does not break the current streak, an empty yesterday does', () => {
  assert.equal(streaks(days(0, 1, 1, 0)).current.length, 2);
  assert.equal(streaks(days(1, 1, 0, 0)).current.length, 0);
});
test('no contributions gives zero streaks', () => {
  const s = streaks(days(0, 0, 0));
  assert.equal(s.longest.length, 0);
  assert.equal(s.current.length, 0);
  assert.equal(streaks([]).longest.length, 0);
});
test('languages always fill exactly 100 squares', () => {
  for (const set of [{ A: 1, B: 1, C: 1 }, { A: 999, B: 1 }, { A: 5, B: 4, C: 3, D: 2, E: 1, F: 1, G: 1 }, { A: 7 }]) {
    assert.equal(languageSquares(set).reduce((n, g) => n + g.squares, 0), 100);
  }
  assert.deepEqual(languageSquares({}), []);
});
test('towers keep small numbers visible and zero empty', () => {
  assert.deepEqual([0, 1, 10, 100, 1000, 1e6].map(towerHeight), [0, 1, 3, 6, 8, 10]);
});
test('date ranges', () => {
  assert.equal(dateRange('2026-01-03', '2026-02-01'), '3 Jan - 1 Feb 2026');
  assert.equal(dateRange('2025-12-30', '2026-01-02'), '30 Dec 2025 - 2 Jan 2026');
  assert.equal(dateRange(null, null), '');
});
