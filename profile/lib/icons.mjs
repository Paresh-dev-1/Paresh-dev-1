import * as simpleIcons from 'simple-icons';

const bySlug = new Map(Object.values(simpleIcons).filter((i) => i?.slug).map((i) => [i.slug, i.path]));

// Simple line drawings on a 24x24 grid, for anything simple-icons doesn't have.
const LINES = {
  openai: 'M5 7h9v7H9l-4 3zM17 3v4M15 5h4M18 11v6h-3v3l-4-3',
  linkedin: 'M3 3h18v18H3zM7.5 10.5v6M7.5 7.2v.1M11.5 16.5v-6M11.5 13c0-3.4 5-3.4 5 0v3.5',
  email: 'M3 5h18v14H3zM3.5 6l8.5 7 8.5-7',
  website: 'M3 4h18v16H3zM3 9h18M6 6.5h.1M9 6.5h.1',
  amazons3: 'M4 6h16l-2 14H6zM4 6c0-3 16-3 16 0M5 11h14',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
};

/** Draws a logo in one colour inside a `size` square at x, y. */
export function icon(slug, x, y, size, color) {
  const place = `transform="translate(${x} ${y}) scale(${+(size / 24).toFixed(4)})"`;
  if (bySlug.has(slug)) return `<path ${place} fill="${color}" d="${bySlug.get(slug)}"/>`;
  return `<path ${place} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${LINES[slug] ?? LINES.code}"/>`;
}
