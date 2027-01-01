// Draws the animated cards and logos in light and dark into profile/cards/, and writes README.md.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { logo } from './lib/icons.mjs';
import { GRID, TONES, portrait } from './lib/photo.mjs';
import { pixelWord } from './lib/pixelfont.mjs';
import { random } from './lib/random.mjs';
import { compact, dateRange, languageSquares, streaks, towerHeight, weekday } from './lib/stats.mjs';
import { Card, esc, fit, mix, textWidth } from './lib/svg.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const OUT = 'profile/cards';
const FULL = 1280;
const HALF = 630;

const config = JSON.parse(await readFile('profile/config.json', 'utf8'));
const data = await loadData();
const face = await portrait(config.photo, config.name);

/** Only real numbers: with nothing fetched, the cards that need data are left as they are. */
async function loadData() {
  const file = 'profile/data/github.json';
  if (!existsSync(file)) return null;
  const saved = JSON.parse(await readFile(file, 'utf8'));
  return saved.username?.toLowerCase() === config.username.toLowerCase() ? saved : null;
}

const accent = (colors, mode) => colors.squares[mode === 'light' ? 3 : 4];

// ---------------------------------------------------------------- 1. Header

function header(colors, mode) {
  const card = new Card({ name: 'header', width: FULL, height: 420, loop: 14, build: 3.6, colors, title: `Pixel portrait of ${config.fullName} next to the name ${config.name}, drawn in squares` });
  const sq = colors.squares;
  const next = random(config.name);

  // Dark tones are deep red in both modes; bright tones are pale on light and glowing on dark.
  const ramp = mode === 'light'
    ? [mix(sq[4], colors.text, 0.45), sq[4], mix(sq[4], sq[3], 0.6), mix(sq[3], sq[2], 0.35), sq[2], mix(sq[2], sq[1], 0.55), sq[1]]
    : [sq[1], mix(sq[1], sq[2], 0.7), mix(sq[2], sq[3], 0.35), mix(sq[2], sq[3], 0.85), mix(sq[3], sq[4], 0.6), mix(sq[4], colors.text, 0.25), mix(sq[4], colors.text, 0.6)];
  const pitch = 9;
  const size = 7.6;
  const empty = [];
  const groups = new Map(); // squares that share a moment and a shade are one path
  face.forEach((tone, i) => {
    const [cx, cy] = [i % GRID, Math.floor(i / GRID)];
    const point = [30 + cx * pitch, 30 + cy * pitch];
    if (tone < 0) return empty.push(point);
    const moment = Math.round(((GRID - cy + cx * 0.5) / (GRID * 1.5)) * 28 + next() * 6);
    const key = moment * TONES + tone;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(point);
  });
  card.add(card.squaresPath(empty, size, sq[0]));
  for (const [key, points] of [...groups].sort((a, b) => a[0] - b[0])) {
    card.add(card.squaresPath(points, size, ramp[key % TONES], card.anim('fade', Math.floor(key / TONES) * 0.07, { duration: 0.12 })));
  }

  // The name, on a grid that starts as a contribution graph.
  const left = 432;
  const room = FULL - 40 - left;
  const word = pixelWord(config.name);
  const step = Math.min(21, Math.floor((room / (word.width + 2)) * 10) / 10);
  const cols = Math.floor((room + step * 0.16) / step);
  const cell = +(step * 0.84).toFixed(2);
  const rows = Math.floor((GRID * pitch + step * 0.16) / step);
  const top = 30 + (GRID * pitch - rows * step) / 2;
  const x0 = left + (room - cols * step + step * 0.16) / 2;
  const shift = Math.floor((cols - word.width) / 2);
  const down = Math.floor((rows - 7) / 2);
  const all = [];
  for (let col = 0; col < cols; col++) for (let row = 0; row < rows; row++) all.push([x0 + col * step, top + row * step]);
  card.add(card.squaresPath(all, cell, sq[0]));
  const letters = word.cells.map(([x, y]) => [x + shift, y + down]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [col, row] of letters) {
    card.add(card.rect(x0 + col * step, top + row * step, cell, accent(colors, mode), card.anim('pop', 0.9 + (col / cols) * 1.9 + row * 0.025)));
  }

  const beam = 190;
  card.defs.push(
    `<clipPath id="name">${letters.map(([c, r]) => `<rect x="${+(x0 + c * step).toFixed(2)}" y="${+(top + r * step).toFixed(2)}" width="${cell}" height="${cell}" rx="${+(cell * 0.18).toFixed(1)}"/>`).join('')}</clipPath>`,
    `<linearGradient id="beam"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  card.add(`<g clip-path="url(#name)"><rect class="ghost ${card.anim('sweep', 3.6, { distance: room + beam, duration: 2.2 })}" x="${left - beam}" y="${top}" width="${beam}" height="${rows * step}" fill="url(#beam)"/></g>`);

  return card;
}

// ---------------------------------------------------------------- 2. Stats

function stats(colors, mode) {
  const statList = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
  const card = new Card({
    name: 'stats', width: HALF, height: 380, loop: 11, build: 2.8, colors,
    title: `GitHub stats: ${statList.map(([label, n]) => `${label} ${n.toLocaleString('en-US')}`).join(', ')}. Tower heights use a log scale.`,
  });
  card.add(card.text(32, 52, 'All-time stats', { size: 24, weight: 700 }), card.text(248, 52, 'log scale', { size: 17, fill: colors.secondary }));
  const lane = (HALF - 64) / statList.length;
  const size = 18;
  const pitch = 20.5;
  const base = 314;
  const width = 2 * pitch + size;
  statList.forEach(([label, value], n) => {
    const x = 32 + lane * n + (lane - width) / 2;
    const height = towerHeight(value);
    for (let row = 0; row < Math.max(1, height); row++) for (let col = 0; col < 3; col++) {
      const spot = [x + col * pitch, base - size - row * pitch, size];
      if (!height) { card.add(card.rect(...spot, colors.squares[0])); continue; }
      const shade = colors.squares[row === height - 1 ? 4 : 3];
      card.add(card.rect(...spot, shade, card.anim('drop', 0.1 + n * 0.22 + row * 0.13 + col * 0.04, { distance: 70 })));
    }
    const top = base - Math.max(1, height) * pitch - 10;
    const number = card.text(x + width / 2, top, compact(value), { size: 25, weight: 700, anchor: 'middle', cls: card.anim('fade', 0.4 + n * 0.22 + height * 0.13, { duration: 0.25 }) });
    card.add(number, card.text(x + width / 2, 346, label, { size: 19, fill: colors.secondary, anchor: 'middle' }));
  });
  return card;
}

// ---------------------------------------------------------------- 3. Languages

function languageCard(colors) {
  const languages = languageSquares(data.languages);
  const sq = colors.squares;
  const card = new Card({
    name: 'languages', width: HALF, height: 380, loop: 12, build: 3.2, colors,
    title: languages.length ? `Languages: ${languages.map((l) => `${l.name} ${l.squares}%`).join(', ')}` : 'Languages: no public code yet',
  });
  card.add(card.text(32, 52, 'Languages', { size: 24, weight: 700 }));
  const shades = [sq[4], sq[3], sq[2], sq[1], colors.secondary];
  const shade = (l, n) => (l.name === 'Other' ? colors.border : shades[n]);
  const pitch = 26.4;
  const size = 23;
  const spot = (i) => [32 + (i % 10) * pitch, 84 + Math.floor(i / 10) * pitch];
  card.add(card.squaresPath(Array.from({ length: 100 }, (_, i) => spot(i)), size, sq[0]));
  let index = 0;
  languages.forEach((language, n) => {
    const show = card.anim('fade', 0.1 + index * 0.03, { duration: 0.3 });
    for (let k = 0; k < language.squares; k++, index++) card.add(card.rect(...spot(index), size, shade(language, n), card.anim('pop', 0.1 + index * 0.03)));
    const y = 104 + n * 46;
    const name = fit(language.name, 20, 170, 15);
    card.add(
      card.rect(330, y - 16, 20, shade(language, n), card.anim('pop', 0.1 + (index - language.squares) * 0.03)),
      card.text(364, y + 1, name.text, { size: name.size, cls: show }),
      card.text(HALF - 32, y + 1, `${language.squares}%`, { size: 20, weight: 700, anchor: 'end', cls: show }),
    );
  });
  if (!languages.length) card.add(card.text(330, 110, 'No public code yet', { size: 20, fill: colors.secondary }));
  return card;
}

// ---------------------------------------------------------------- 4. Streak

const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

function streakCard(colors, mode) {
  const { longest, current } = streaks(data.days);
  const sq = colors.squares;
  const facts = [
    [data.totalContributions.toLocaleString('en-US'), 'contributions', data.days.length ? dateRange(data.days[0].date, data.days.at(-1).date) : ''],
    [dayWord(current.length), 'current streak', dateRange(current.start, current.end)],
    [dayWord(longest.length), 'longest streak', dateRange(longest.start, longest.end)],
  ];
  const card = new Card({
    name: 'streak', width: FULL, height: 320, loop: 14, build: 4.2, colors,
    title: `Contributions in the last year: ${facts.map(([n, label, dates]) => `${n} ${label}${dates ? `, ${dates}` : ''}`).join('. ')}`,
  });
  card.add(card.text(40, 56, 'The last year', { size: 26, weight: 700 }));
  const pitch = 16;
  const size = 13.4;
  const [x0, y0] = [40, 122];
  const offset = data.days.length ? weekday(data.days[0].date) : 0;
  const place = (i) => [x0 + Math.floor((i + offset) / 7) * pitch, y0 + ((i + offset) % 7) * pitch];
  card.add(card.squaresPath(data.days.map((_, i) => place(i)), size, sq[0]));
  let lastLabel = -99;
  data.days.forEach((day, i) => {
    const [x, y] = place(i);
    if (day.date.endsWith('-01') && x - lastLabel > 44 && x < x0 + 51 * pitch) {
      const month = new Date(`${day.date}T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      card.add(card.text(x, y0 - 14, month, { size: 17, fill: colors.secondary }));
      lastLabel = x;
    }
    if (day.level) card.add(card.rect(x, y, size, sq[day.level], card.anim('pop', 0.05 + ((x - x0) / (53 * pitch)) * 1.3 + ((y - y0) / pitch) * 0.03)));
  });

  // Each day of the longest streak flares in turn and keeps a ring, so its real shade stays visible.
  const from = data.days.findIndex((d) => d.date === longest.start);
  const beat = Math.min(0.14, 2.3 / Math.max(1, longest.length));
  for (let n = 0; n < longest.length; n++) {
    const [x, y] = place(from + n);
    card.add(card.rect(x, y, size, accent(colors, mode), card.anim('light', 1.6 + n * beat))
      .replace(`fill="${accent(colors, mode)}"`, `fill="${sq[data.days[from + n].level]}" stroke="${colors.text}" stroke-width="2"`));
  }

  const legendY = y0 + 7 * pitch + 24;
  card.add(card.text(x0, legendY + 12, 'Less', { size: 17, fill: colors.secondary }));
  sq.forEach((fill, i) => card.add(card.rect(x0 + 52 + i * pitch, legendY, size, fill)));
  card.add(card.text(x0 + 52 + 5 * pitch + 8, legendY + 12, 'More', { size: 17, fill: colors.secondary }));
  if (longest.length) {
    const x = x0 + 230;
    card.add(card.rect(x, legendY, size, sq[3]).replace('/>', ` stroke="${colors.text}" stroke-width="2"/>`));
    card.add(card.text(x + 24, legendY + 12, 'Longest streak', { size: 17, fill: colors.secondary }));
  }

  facts.forEach(([number, label, dates], n) => {
    const y = 104 + n * 76;
    const show = card.anim('fade', [0.9, 1.2, 1.5 + longest.length * beat][n]);
    card.add(
      card.text(940, y, number, { size: 30, weight: 700, fill: n === 2 ? colors.squares[4] : colors.text, cls: show }),
      card.text(940 + textWidth(number, 30) + 14, y, label, { size: 18, cls: show }),
    );
    if (dates) card.add(card.text(940, y + 27, dates, { size: 17, fill: colors.secondary, cls: show }));
  });
  return card;
}

// ---------------------------------------------------------------- README text

const safeUrl = (url) => {
  if (!/^(https?:\/\/|mailto:)/i.test(url)) throw new Error(`config.json: links must start with https:// or mailto:, got "${url}"`);
  return esc(url);
};

const picture = (name, width, alt) => `<picture><source media="(prefers-color-scheme: dark)" srcset="./${OUT}/${name}-dark.svg">`
  + `<source media="(prefers-color-scheme: light)" srcset="./${OUT}/${name}-light.svg">`
  + `<img src="./${OUT}/${name}-light.svg" ${width} alt="${esc(alt)}"></picture>`;

/** A logo followed by its name as real text, kept together on one line. */
const withLogo = (name, slug) => `${picture(`icons/${slug}`, 'height="18"', `${name} logo`)}&nbsp;${esc(name).replaceAll(' ', '&nbsp;')}`;

function readme(titles) {
  const row = (...names) => `<p align="center">\n${names.map(([name, width]) => `  ${picture(name, `width="${width}"`, titles.get(name))}`).join('\n')}\n</p>\n`;
  const tools = ({ group, items }) => {
    // Four to a line: GitHub may otherwise break a line between a logo and its name.
    const logos = items.filter((i) => i.icon).map((i, n) => (n ? (n % 4 ? ' &emsp;' : '<br>') : '') + withLogo(i.name, i.icon)).join('');
    const words = items.filter((i) => !i.icon).map((i) => esc(i.name)).join(' · ');
    return `<tr><th align="left">${esc(group).replaceAll(' ', '&nbsp;')}</th><td>${[logos, words].filter(Boolean).join('<br>')}</td></tr>`;
  };
  const project = (p) => [
    `### ${p.link ? `<a href="${safeUrl(p.link)}">${esc(p.name)}</a>` : esc(p.name)}\n`,
    `${esc(p.description)}\n`, `${p.tags.map((tag) => `<code>${esc(tag)}</code>`).join(' ')}\n`,
  ].join('\n');
  return [
    '<!-- Written by profile/render.mjs. Edit profile/config.json instead of this file. -->\n',
    row(['header', '100%']),
    `# ${esc(config.fullName)}\n`,
    `**${esc(config.role)}**<br>${esc(config.location)}\n`,
    `${esc(config.summary)}\n`,
    config.links.map((l) => `<a href="${safeUrl(l.url)}">${withLogo(l.label, l.icon)}</a>`).join(' &emsp;') + '\n',
    '## About me\n',
    config.about.map((a) => `- **${esc(a.date)}:** ${esc(a.message)}`).join('\n') + '\n',
    '## Tech stack\n',
    `<table>\n${config.stack.map(tools).join('\n')}\n</table>\n`,
    '## Projects\n',
    ...config.projects.map(project),
    '## GitHub activity\n',
    row(['stats', '49%'], ['languages', '49%']),
    row(['streak', '100%']),
  ].join('\n');
}

// ---------------------------------------------------------------- Files

const files = new Map();
const titles = new Map();
for (const mode of ['light', 'dark']) {
  const colors = config.colors[mode];
  const cards = [header(colors, mode), ...(data ? [stats(colors, mode), languageCard(colors, mode), streakCard(colors, mode)] : [])];
  const drawn = await Promise.all(cards.map((card) => card.render()));
  cards.forEach((card, i) => {
    files.set(`${card.name}-${mode}.svg`, drawn[i]);
    titles.set(card.name, card.title);
  });
  for (const { icon } of [...config.stack.flatMap((g) => g.items), ...config.links]) if (icon) files.set(`icons/${icon}-${mode}.svg`, logo(icon, colors));
}
if (!data) {
  console.log('No fetched GitHub data, so the stats, languages and streak cards were left as they are.');
  for (const name of ['stats', 'languages', 'streak']) {
    for (const mode of ['light', 'dark']) files.set(`${name}-${mode}.svg`, await readFile(`${OUT}/${name}-${mode}.svg`, 'utf8'));
    titles.set(name, files.get(`${name}-light.svg`).match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&'));
  }
}

await mkdir(`${OUT}/icons`, { recursive: true });
for (const [name, svg] of files) await writeFile(`${OUT}/${name}`, svg);
for (const old of await readdir(OUT, { recursive: true })) {
  if (old.endsWith('.svg') && !files.has(old.replaceAll('\\', '/'))) await unlink(`${OUT}/${old}`);
}
await writeFile('README.md', readme(titles));
console.log(`Wrote README.md and ${files.size} images${data ? ` with real data for ${data.username}` : ''}.`);
