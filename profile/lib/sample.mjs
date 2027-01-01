import { random } from './random.mjs';
import { addDays, weekday } from './stats.mjs';

/** Made-up numbers for previewing. Every card that uses them is marked "Sample data". */
export function sampleData() {
  const next = random('sample');
  const end = '2026-12-31';
  let start = addDays(end, -364);
  start = addDays(start, -weekday(start));
  const days = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const inStreak = date >= '2026-08-10' && date <= '2026-09-06';
    const level = inStreak ? 1 + Math.floor(next() * 4) : next() < 0.42 ? 0 : 1 + Math.floor(next() ** 1.6 * 4);
    days.push({ date, level, count: level ? level * 2 - Math.floor(next() * 2) : 0 });
  }
  return {
    sample: true,
    totalContributions: days.reduce((sum, d) => sum + d.count, 0),
    days,
    commits: 640, pullRequests: 48, issues: 17, stars: 32, repos: 24, followers: 12,
    languages: { JavaScript: 46200, TypeScript: 28400, CSS: 11800, HTML: 8100, Python: 3900, Shell: 1600 },
  };
}
