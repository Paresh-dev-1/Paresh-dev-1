import * as simpleIcons from 'simple-icons';

const bySlug = new Map(Object.values(simpleIcons).filter((i) => i?.slug).map((i) => [i.slug, i]));

// Simple line drawings on a 24x24 grid, for anything simple-icons doesn't have.
const LINES = {
  openai: 'M5 7h9v7H9l-4 3zM17 3v4M15 5h4M18 11v6h-3v3l-4-3',
  linkedin: 'M3 3h18v18H3zM7.5 10.5v6M7.5 7.2v.1M11.5 16.5v-6M11.5 13c0-3.4 5-3.4 5 0v3.5',
  email: 'M3 5h18v14H3zM3.5 6l8.5 7 8.5-7',
  website: 'M3 4h18v16H3zM3 9h18M6 6.5h.1M9 6.5h.1',
  amazons3: 'M4 6h16l-2 14H6zM4 6c0-3 16-3 16 0M5 11h14',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
};

const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

/** A logo in a `size` square at x, y, in its brand colour unless that would disappear against the card. */
export function logo(slug, x, y, size, colors) {
  const place = `transform="translate(${+x.toFixed(1)} ${+y.toFixed(1)}) scale(${+(size / 24).toFixed(4)})"`;
  const found = bySlug.get(slug);
  if (!found) return `<path ${place} fill="none" stroke="${colors.text}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${LINES[slug] ?? LINES.code}"/>`;
  const brand = `#${found.hex}`;
  const lost = luminance(colors.card) < 0.2 && (luminance(brand) + 0.05) / (luminance(colors.card) + 0.05) < 2.5;
  return `<path ${place} fill="${lost ? colors.text : brand}" d="${found.path}"/>`;
}
