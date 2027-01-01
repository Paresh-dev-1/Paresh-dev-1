// Draws every card in light and dark into profile/cards/ and writes README.md.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { icon } from './lib/icons.mjs';
import { GRID, TONES, portrait } from './lib/photo.mjs';
import { pixelWord } from './lib/pixelfont.mjs';
import { hash, random } from './lib/random.mjs';
import { sampleData } from './lib/sample.mjs';
import { compact, dateRange, languageSquares, streaks, towerHeight, weekday } from './lib/stats.mjs';
import { Card, esc, fit, mix, textWidth, wrap } from './lib/svg.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const OUT = 'profile/cards';
const FULL = 1280;
const HALF = 630;

const config = JSON.parse(await readFile('profile/config.json', 'utf8'));
const data = await loadData();
const face = await portrait(config.photo, config.name);
const sampleNote = data.sample ? ' (sample data)' : '';

async function loadData() {
  const file = 'profile/data/github.json';
  if (!existsSync(file)) return sampleData();
  const saved = JSON.parse(await readFile(file, 'utf8'));
  if (saved.username?.toLowerCase() === config.username.toLowerCase()) return saved;
  console.log(`Saved data belongs to ${saved.username}, not ${config.username}: using sample data. Run the fetch again.`);
  return sampleData();
}

const accent = (colors, mode) => colors.squares[mode === 'light' ? 3 : 4];

// ---------------------------------------------------------------- 1. Header

function header(colors, mode) {
  const card = new Card({ name: 'header', width: FULL, height: 420, loop: 14, build: 3.6, colors, title: `${config.fullName}. ${config.role}. ${config.location}` });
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
  const rows = 11;
  const cell = +(step * 0.84).toFixed(2);
  const top = 42;
  const x0 = left + (room - cols * step + step * 0.16) / 2;
  const shift = Math.floor((cols - word.width) / 2);
  const lit = new Set(word.cells.map(([x, y]) => `${x + shift},${y + 2}`));
  const at = (col) => 1 + (col / cols) * 1.9;
  const all = [];
  const graph = new Map();
  for (let col = 0; col < cols; col++) for (let row = 0; row < rows; row++) {
    const point = [x0 + col * step, top + row * step];
    all.push(point);
    const roll = next();
    const level = roll < 0.45 ? 0 : roll < 0.72 ? 1 : roll < 0.9 ? 2 : 3;
    if (!level) continue;
    const key = `${col}:${level}`;
    if (!graph.has(key)) graph.set(key, []);
    graph.get(key).push(point);
  }
  card.add(card.squaresPath(all, cell, sq[0]));
  const rest = { 1: 0.45, 2: 0.16, 3: 0.08 };
  for (const [key, points] of graph) {
    const [col, level] = key.split(':').map(Number);
    card.add(`<g opacity="${rest[level]}" class="${card.anim('dim', at(col), { from: 1, to: rest[level], duration: 0.5, id: `l${level}` })}">${card.squaresPath(points, cell, sq[level])}</g>`);
  }
  const letters = word.cells.map(([x, y]) => [x + shift, y + 2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [col, row] of letters) {
    card.add(card.rect(x0 + col * step, top + row * step, cell, accent(colors, mode), card.anim('pop', at(col) + row * 0.025)));
  }

  const beam = 190;
  card.defs.push(
    `<clipPath id="name">${letters.map(([c, r]) => `<rect x="${+(x0 + c * step).toFixed(2)}" y="${+(top + r * step).toFixed(2)}" width="${cell}" height="${cell}" rx="${+(cell * 0.18).toFixed(1)}"/>`).join('')}</clipPath>`,
    `<linearGradient id="beam"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  card.add(`<g clip-path="url(#name)"><rect class="ghost ${card.anim('sweep', 3.6, { distance: room + beam, duration: 2.2 })}" x="${left - beam}" y="${top}" width="${beam}" height="${rows * step}" fill="url(#beam)"/></g>`);

  const below = top + rows * step;
  const role = fit(config.role, 27, room);
  card.add(card.text(left, below + 54, role.text, { size: role.size, weight: 700 }));
  card.add(card.rect(left, below + 77, 16, accent(colors, mode)));
  card.add(card.text(left + 28, below + 93, config.location, { size: 22, fill: colors.secondary }));
  return card;
}

// ---------------------------------------------------------------- 2. About

function about(colors, mode) {
  const commits = config.about.map((c) => ({ ...c, id: hash(c.message + c.date).slice(0, 7) }));
  const gap = 56;
  const first = 118;
  const card = new Card({
    name: 'about', width: FULL, height: first + gap * (commits.length - 1) + 48, loop: 12, build: 2.6, colors,
    title: `About, as a git log. ${commits.map((c) => `${c.message} (${c.date})`).join('. ')}`,
  });
  const red = accent(colors, mode);
  card.add(card.text(40, 58, '$', { size: 23, fill: colors.secondary }), card.text(68, 58, 'git log --graph', { size: 23, weight: 700 }));
  const per = 2.3 / Math.max(1, commits.length);
  commits.forEach((commit, n) => {
    const y = first + n * gap;
    const start = 0.15 + n * per;
    card.add(card.rect(42, y - 10, 20, red, card.anim('pop', start)));
    if (n < commits.length - 1) {
      for (let i = 0; i < 4; i++) card.add(card.rect(49, y + 15 + i * 8, 6, colors.squares[2], card.anim('pop', start + 0.15 + i * per * 0.2)));
    }
    const show = card.anim('fade', start + 0.1, { duration: 0.35 });
    let x = 92;
    card.add(card.text(x, y + 8, commit.id, { size: 22, fill: red, cls: show }));
    x += textWidth(commit.id, 22) + 20;
    if (n === 0) {
      const head = '(HEAD -> main)';
      card.add(card.text(x, y + 8, head, { size: 22, weight: 700, cls: show }));
      x += textWidth(head, 22) + 20;
    }
    const message = fit(commit.message, 22, FULL - 40 - textWidth(commit.date, 20) - 28 - x, 19);
    card.add(card.text(x, y + 8, message.text, { size: message.size, cls: show }));
    card.add(card.text(FULL - 40, y + 8, commit.date, { size: 20, fill: colors.secondary, anchor: 'end', cls: show }));
  });
  return card;
}

// ---------------------------------------------------------------- 3. Stack

function stack(colors, mode) {
  const tools = config.stack.slice(0, 16);
  const gap = 12;
  const side = (FULL - 80 - gap * 7) / 8;
  const rows = Math.ceil(tools.length / 8);
  const card = new Card({
    name: 'stack', width: FULL, height: Math.round(84 + rows * (side + gap) - gap + 40), loop: 12, build: 2.6, colors,
    title: `Stack: ${tools.map((t) => t.name).join(', ')}`,
  });
  card.add(card.text(40, 56, 'Stack', { size: 26, weight: 700 }));
  tools.forEach((tool, n) => {
    const x = 40 + (n % 8) * (side + gap);
    const y = 84 + Math.floor(n / 8) * (side + gap);
    const label = fit(tool.name, 18, side - 14, 14);
    card.add(
      card.rect(x, y, side, 'none', '', 12).replace('/>', ` stroke="${colors.border}" stroke-width="2"/>`),
      `<g class="${card.anim('flip', 0.1 + n * 0.155)}">`,
      card.rect(x, y, side, colors.squares[0], '', 12),
      icon(tool.icon, +(x + side / 2 - 28).toFixed(1), +(y + 24).toFixed(1), 56, accent(colors, mode)),
      card.text(x + side / 2, y + side - 22, label.text, { size: label.size, anchor: 'middle' }),
      '</g>',
    );
  });
  return card;
}

// ---------------------------------------------------------------- 4. Stats

const statList = [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];

function stats(colors, mode) {
  const card = new Card({
    name: 'stats', width: HALF, height: 380, loop: 11, build: 2.8, colors,
    title: `GitHub stats${sampleNote}: ${statList.map(([label, n]) => `${label} ${n.toLocaleString('en-US')}`).join(', ')}. Tower heights use a log scale.`,
  });
  card.add(card.text(32, 52, 'All-time stats', { size: 24, weight: 700 }), card.text(248, 52, 'log scale', { size: 17, fill: colors.secondary }));
  if (data.sample) card.add(card.sampleLabel());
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

// ---------------------------------------------------------------- 5. Languages

const languages = languageSquares(data.languages);

function languageCard(colors) {
  const sq = colors.squares;
  const card = new Card({
    name: 'languages', width: HALF, height: 380, loop: 12, build: 3.2, colors,
    title: languages.length ? `Languages${sampleNote}: ${languages.map((l) => `${l.name} ${l.squares}%`).join(', ')}` : 'Languages: no public code yet',
  });
  card.add(card.text(32, 52, 'Languages', { size: 24, weight: 700 }));
  if (data.sample) card.add(card.sampleLabel());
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

// ---------------------------------------------------------------- 6. Streak

const { longest, current } = streaks(data.days);
const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

function streakCard(colors, mode) {
  const sq = colors.squares;
  const facts = [
    [data.totalContributions.toLocaleString('en-US'), 'contributions', data.days.length ? dateRange(data.days[0].date, data.days.at(-1).date) : ''],
    [dayWord(current.length), 'current streak', dateRange(current.start, current.end)],
    [dayWord(longest.length), 'longest streak', dateRange(longest.start, longest.end)],
  ];
  const card = new Card({
    name: 'streak', width: FULL, height: 320, loop: 14, build: 4.2, colors,
    title: `Contributions in the last year${sampleNote}: ${facts.map(([n, label, dates]) => `${n} ${label}${dates ? `, ${dates}` : ''}`).join('. ')}`,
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

  if (data.sample) card.add(card.sampleLabel());
  facts.forEach(([number, label, dates], n) => {
    const y = 104 + n * 76;
    const show = card.anim('fade', [0.9, 1.2, 1.5 + longest.length * beat][n]);
    card.add(
      card.text(940, y, number, { size: 30, weight: 700, fill: n === 2 ? accent(colors, mode) : colors.text, cls: show }),
      card.text(940 + textWidth(number, 30) + 14, y, label, { size: 18, cls: show }),
    );
    if (dates) card.add(card.text(940, y + 27, dates, { size: 17, fill: colors.secondary, cls: show }));
  });
  return card;
}

// ---------------------------------------------------------------- 7. Projects

function projectsHeading(colors) {
  const card = new Card({ name: 'projects', width: FULL, height: 92, loop: 12, build: 1.8, colors, title: 'Projects' });
  const next = random('projects');
  card.add(card.text(40, 56, 'Projects', { size: 28, weight: 700 }));
  const start = 220;
  const count = Math.floor((FULL - 40 - start) / 24);
  for (let i = 0; i < count; i++) {
    const x = FULL - 40 - (count - i) * 24 + 4;
    card.add(card.rect(x, 36, 20, colors.squares[0]));
    const level = Math.floor(next() * 5);
    if (level) card.add(card.rect(x, 36, 20, colors.squares[level], card.anim('pop', 0.05 + i * 0.038)));
  }
  return card;
}

const projectName = (n) => `project-${n + 1}`;

function project(item, n, colors, mode) {
  const card = new Card({
    name: projectName(n), width: HALF, height: 262, loop: 12, build: 2, colors,
    title: `${item.name}: ${item.description} ${item.language}. ${item.tags.join(', ')}`,
  });
  // A mirrored 5x5 badge made from the name, the way GitHub draws default avatars.
  const bits = hash(item.name);
  const pitch = 15;
  const bx = HALF - 32 - 5 * pitch + 2;
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
    const column = x < 3 ? x : 4 - x;
    const value = parseInt(bits[column * 5 + y], 16);
    const spot = [bx + x * pitch, 30 + y * pitch, 13];
    card.add(card.rect(...spot, colors.squares[0]));
    if (value % 2) card.add(card.rect(...spot, colors.squares[2 + (value % 3)], card.anim('pop', 0.1 + (x + y) * 0.1)));
  }
  const name = fit(item.name, 28, bx - 32 - 20, 20);
  card.add(card.text(32, 58, name.text, { size: name.size, weight: 700 }));
  card.add(card.rect(32, 79, 16, accent(colors, mode), card.anim('pop', 0.5)), card.text(58, 94, item.language, { size: 19, fill: colors.secondary }));
  const show = card.anim('fade', 0.7);
  wrap(item.description, 20, HALF - 64, 2).forEach((line, i) => card.add(card.text(32, 144 + i * 29, line, { size: 20, cls: show })));
  let x = 32;
  item.tags.slice(0, 3).forEach((tag, i) => {
    const width = textWidth(tag, 18) + 26;
    if (x + width > HALF - 32) return;
    card.add(
      `<g class="${card.anim('pop', 1.1 + i * 0.25)}"><rect x="${x}" y="200" width="${+width.toFixed(1)}" height="36" rx="6" fill="${colors.squares[0]}"/>`,
      card.text(x + width / 2, 224, tag, { size: 18, anchor: 'middle' }), '</g>',
    );
    x += width + 10;
  });
  return card;
}

// ---------------------------------------------------------------- 8. Links

const linkName = (n) => `link-${n + 1}`;

function link(item, n, colors, mode) {
  const card = new Card({ name: linkName(n), width: 300, height: 88, loop: 10, build: 1.2, colors, title: item.label });
  const label = fit(item.label, 24, 150, 16);
  card.add(
    card.rect(18, 18, 52, colors.squares[0], '', 9),
    `<g class="${card.anim('flip', 0.1 + n * 0.12)}">${icon(item.icon, 28, 28, 32, accent(colors, mode))}</g>`,
    card.text(86, 52, label.text, { size: label.size, weight: 700 }),
  );
  for (let i = 0; i < 3; i++) {
    card.add(card.rect(266, 21 + i * 17, 13, colors.squares[0]), card.rect(266, 21 + i * 17, 13, colors.squares[i + 2], card.anim('pop', 0.35 + n * 0.12 + i * 0.14)));
  }
  return card;
}

// ---------------------------------------------------------------- 9. Footer

function footer(colors, mode) {
  const card = new Card({ name: 'footer', width: FULL, height: 168, loop: 12, build: 3.4, colors, title: 'git push origin main. Everything up-to-date' });
  card.add(card.text(40, 52, '$', { size: 23, fill: colors.secondary }));
  [...'git push origin main'].forEach((letter, i) => {
    if (letter !== ' ') card.add(card.text(68 + i * 13.8, 52, letter, { size: 23, weight: 700, cls: card.anim('fade', 0.05 + i * 0.04, { duration: 0.04 }) }));
  });
  const count = 48;
  const pitch = (FULL - 80 + 4) / count;
  for (let i = 0; i < count; i++) {
    card.add(card.rect(40 + i * pitch, 74, 21, colors.squares[0]), card.rect(40 + i * pitch, 74, 21, colors.squares[i < 12 ? 1 : i < 24 ? 2 : i < 36 ? 3 : 4], card.anim('pop', 0.9 + i * 0.045)));
  }
  card.add(card.text(40, 136, 'Everything up-to-date', { size: 22, fill: accent(colors, mode), cls: card.anim('fade', 3.2, { duration: 0.2 }) }));
  return card;
}

// ---------------------------------------------------------------- Files

function allCards(mode) {
  const colors = config.colors[mode];
  return [
    header(colors, mode), about(colors, mode), stack(colors, mode), stats(colors, mode), languageCard(colors, mode), streakCard(colors, mode),
    projectsHeading(colors, mode), ...config.projects.map((p, n) => project(p, n, colors, mode)),
    ...config.links.map((l, n) => link(l, n, colors, mode)), footer(colors, mode),
  ];
}

function safeUrl(url) {
  if (!/^(https?:\/\/|mailto:)/i.test(url)) throw new Error(`config.json: links must start with https:// or mailto:, got "${url}"`);
  return esc(url);
}

function readme(cards) {
  const titles = new Map(cards.map((c) => [c.name, c.title]));
  const picture = (name, width) => [
    '<picture>',
    `<source media="(prefers-color-scheme: dark)" srcset="./${OUT}/${name}-dark.svg">`,
    `<source media="(prefers-color-scheme: light)" srcset="./${OUT}/${name}-light.svg">`,
    `<img src="./${OUT}/${name}-light.svg" width="${width}" alt="${esc(titles.get(name))}">`,
    '</picture>',
  ].join('');
  const linked = (url, html) => (url ? `<a href="${safeUrl(url)}">${html}</a>` : html);
  const row = (...items) => `<p align="center">\n${items.map((i) => `  ${i}`).join('\n')}\n</p>\n`;
  const projects = config.projects.map((p, n) => linked(p.link, picture(projectName(n), '49%')));
  const pairs = [];
  for (let i = 0; i < projects.length; i += 2) pairs.push(row(...projects.slice(i, i + 2)));
  return [
    '<!-- Written by profile/render.mjs. Edit profile/config.json instead of this file. -->\n',
    row(picture('header', '100%')), row(picture('about', '100%')), row(picture('stack', '100%')),
    row(picture('stats', '49%'), picture('languages', '49%')), row(picture('streak', '100%')),
    row(picture('projects', '100%')), ...pairs,
    row(...config.links.map((l, n) => linked(l.url, picture(linkName(n), '23%')))), row(picture('footer', '100%')),
  ].join('\n');
}

await mkdir(OUT, { recursive: true });
const files = new Map();
for (const mode of ['light', 'dark']) {
  const cards = allCards(mode);
  const drawn = await Promise.all(cards.map((card) => card.render()));
  cards.forEach((card, i) => files.set(`${card.name}-${mode}.svg`, drawn[i]));
  if (mode === 'light') files.set('README', readme(cards));
}
await writeFile('README.md', files.get('README'));
files.delete('README');
for (const [name, svg] of files) await writeFile(`${OUT}/${name}`, svg);
for (const old of await readdir(OUT)) if (old.endsWith('.svg') && !files.has(old)) await unlink(`${OUT}/${old}`);
const bytes = [...files.values()].reduce((sum, svg) => sum + svg.length, 0);
console.log(`Drew ${files.size} files (${Math.round(bytes / 1024)} KB) with ${data.sample ? 'sample data' : `real data for ${data.username}`}.`);
