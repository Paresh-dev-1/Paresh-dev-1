// Pure number work: no drawing, no network.

const DAY = 86400000;

/** Longest and current run of days with at least one contribution. `days` is oldest first. */
export function streaks(days) {
  let run = null;
  let longest = { length: 0, start: null, end: null };
  for (const day of days) {
    if (day.count > 0) {
      run = run ? { length: run.length + 1, start: run.start, end: day.date } : { length: 1, start: day.date, end: day.date };
      if (run.length > longest.length) longest = { ...run };
    } else if (day !== days.at(-1)) {
      run = null; // an empty last day is today: the streak is still alive until tomorrow
    }
  }
  return { longest, current: run ?? { length: 0, start: null, end: null } };
}

/** Turns language byte counts into exactly 100 squares; anything too small for a square joins "Other". */
export function languageSquares(languages, limit = 5) {
  const list = Object.entries(languages).filter(([, size]) => size > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = list.reduce((sum, [, size]) => sum + size, 0);
  if (!total) return [];
  const main = list.slice(0, limit).filter(([, size]) => size / total >= 0.01);
  const rest = total - main.reduce((sum, [, size]) => sum + size, 0);
  const groups = main.map(([name, size]) => ({ name, share: (size / total) * 100 }));
  if (rest > 0) groups.push({ name: 'Other', share: (rest / total) * 100 });
  for (const g of groups) g.squares = Math.floor(g.share);
  let left = 100 - groups.reduce((sum, g) => sum + g.squares, 0);
  for (const g of [...groups].sort((a, b) => (b.share % 1) - (a.share % 1))) if (left-- > 0) g.squares += 1;
  return groups.filter((g) => g.squares > 0);
}

/** Log scale: 1 block for 1, about 3 for 10, 6 for 100, 8 for 1,000, 10 at the top. */
export const towerHeight = (n) => (n > 0 ? Math.min(10, 1 + Math.round(Math.log10(n) * 2.25)) : 0);

export const compact = (n) => (n < 10000 ? n.toLocaleString('en-US') : `${(n / 1000).toFixed(n < 100000 ? 1 : 0)}k`);

const parts = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return { day: d.getUTCDate(), month: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), year: d.getUTCFullYear() };
};

export function dateRange(start, end) {
  if (!start) return '';
  const a = parts(start);
  const b = parts(end);
  const last = `${b.day} ${b.month} ${b.year}`;
  if (start === end) return last;
  return a.year === b.year ? `${a.day} ${a.month} - ${last}` : `${a.day} ${a.month} ${a.year} - ${last}`;
}

export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
