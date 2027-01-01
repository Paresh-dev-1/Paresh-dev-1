// Draws the animated cards and logos in light and dark into profile/cards/, and writes README.md.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { logo } from './lib/icons.mjs';
import { scenes } from './lib/scenes.mjs';
import { GRID, TONES, portrait } from './lib/photo.mjs';
import { pixelWord } from './lib/pixelfont.mjs';
import { random } from './lib/random.mjs';
import { compact, dateRange, languageSquares, streaks, towerHeight, weekday } from './lib/stats.mjs';
import { Card, esc, fit, mix, textWidth, wrap } from './lib/svg.mjs';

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
  const card = new Card({ name: 'header', width: FULL, height: 420, loop: 14, build: 3.6, colors, title: `${config.fullName}. ${config.role}. ${config.location}. ${config.summary}` });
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
  const rows = Math.min(11, Math.floor(232 / step));
  const top = 30;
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

  const below = top + rows * step;
  const role = fit(config.role, 26, room - 24);
  [...role.text].forEach((letter, i) => {
    if (letter !== ' ') card.add(card.text(left + i * role.size * 0.6, below + 44, letter, { size: role.size, weight: 700, cls: card.anim('fade', 1.2 + i * 0.045, { duration: 0.04 }) }));
  });
  card.add(`<rect class="${card.idle('blink', 1, '0%,49%{opacity:1}50%,100%{opacity:0}')}" x="${+(left + textWidth(role.text, role.size) + 6).toFixed(1)}" y="${+(below + 24).toFixed(1)}" width="13" height="24" rx="2" fill="${accent(colors, mode)}"/>`);
  wrap(config.summary, 20, room, 2).forEach((line, i) => card.add(card.text(left, below + 80 + i * 27, line, { size: 20, fill: colors.secondary, cls: card.anim('rise', 2.6 + i * 0.2) })));
  card.add(card.rect(left, below + 123, 15, accent(colors, mode), card.anim('pop', 3.1)), card.text(left + 26, below + 137, config.location, { size: 20, cls: card.anim('rise', 3.1) }));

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

// ---------------------------------------------------------------- 5. Links

const linkName = (n) => `link-${n + 1}`;

function link(item, n, colors) {
  const card = new Card({ name: linkName(n), width: 300, height: 88, loop: 10, build: 1.2, colors, title: item.label });
  const label = fit(item.label, 24, 150, 16);
  card.add(
    card.rect(18, 18, 52, colors.squares[0], '', 9),
    `<g class="${card.anim('flip', 0.1 + n * 0.12)}"><g class="${card.idle('sway', 3, '0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}', { timing: 'ease-in-out', delay: n * 0.4 })}">${logo(item.icon, 28, 28, 32, colors)}</g></g>`,
    card.text(86, 52, label.text, { size: label.size, weight: 700 }),
  );
  for (let i = 0; i < 3; i++) card.add(card.rect(266, 21 + i * 17, 13, colors.squares[0]), card.rect(266, 21 + i * 17, 13, colors.squares[i + 2], card.twinkle(n * 0.1 + i * 0.12, 2.4)));
  return card;
}

// ---------------------------------------------------------------- 6. Experience

function experience(colors, mode) {
  const first = 120;
  const gap = 112;
  const card = new Card({
    name: 'experience', width: FULL, height: first + gap * config.about.length - 12, loop: 13, build: 2.8, colors,
    title: `Experience. ${config.about.map((e) => `${e.date}: ${e.title}, ${e.place}. ${e.detail}`).join(' ')}`,
  });
  const green = accent(colors, mode);
  card.add(card.text(40, 58, '$', { size: 23, fill: colors.secondary }), card.text(68, 58, 'git log --graph experience', { size: 23, weight: 700 }));
  const squares = config.about.length * 7;
  config.about.forEach((entry, n) => {
    const y = first + n * gap;
    const start = 0.15 + n * 0.75;
    for (let i = 0; i < 7; i++) {
      if (n === config.about.length - 1 && i > 4) break;
      const spot = [50, y + 20 + i * 12.6, 8];
      card.add(card.rect(...spot, colors.squares[mode === 'light' ? 1 : 2], card.anim('pop', start + 0.2 + i * 0.07)), card.rect(...spot, colors.squares[4], card.twinkle((n * 7 + i) / squares, 5)));
    }
    if (n === 0) card.add(`<rect class="ghost ${card.idle('ping', 2, '0%{opacity:.7;transform:scale(1)}80%,100%{opacity:0;transform:scale(2.3)}', { timing: 'ease-out' })}" x="42" y="${y - 14}" width="24" height="24" rx="5" fill="${green}"/>`);
    card.add(card.rect(42, y - 14, 24, green, card.anim('pop', start)));
    const show = card.anim('rise', start + 0.1);
    const place = fit(entry.place, 21, 460, 15);
    const title = fit(entry.title, 25, FULL - 96 - 40 - 250 - textWidth(place.text, place.size) - 50, 17);
    const after = 96 + textWidth(title.text, title.size) + 18;
    const detail = fit(entry.detail, 21, FULL - 136, 17);
    card.add(
      `<g class="${show}">`, card.text(96, y + 6, title.text, { size: title.size, weight: 700 }), card.text(after, y + 6, place.text, { size: place.size, fill: mode === 'light' ? colors.squares[4] : green }), '</g>',
      card.text(FULL - 40, y + 6, entry.date, { size: 19, fill: colors.secondary, anchor: 'end', cls: card.anim('fade', start + 0.35) }),
      card.text(96, y + 42, detail.text, { size: detail.size, fill: colors.secondary, cls: card.anim('rise', start + 0.3) }),
    );
  });
  return card;
}

// ---------------------------------------------------------------- 7. Tech stack

function chip(card, x, y, item, phase, colors, { height = 46, size = 19 } = {}) {
  const mark = item.icon ? 24 : 0;
  const width = +(textWidth(item.name, size) + 28 + (mark ? mark + 10 : 0)).toFixed(1);
  const box = (extra) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" ${extra}/>`;
  const svg = box(item.icon ? `fill="${colors.squares[0]}"` : `fill="none" stroke="${colors.border}" stroke-width="2"`)
    + box(`class="${card.twinkle(phase, 6)}" fill="none" stroke="${colors.squares[3]}" stroke-width="2.5"`)
    + (mark ? logo(item.icon, x + 14, y + (height - mark) / 2, mark, colors) : '')
    + card.text(x + 14 + (mark ? mark + 10 : 0), y + height / 2 + size * 0.35, item.name, { size });
  return { svg, width };
}

function stack(colors, mode) {
  const tools = [...new Map(config.stack.flatMap((g) => g.items).filter((i) => i.icon).map((i) => [i.icon, i])).values()];
  const card = new Card({
    name: 'stack', width: FULL, height: 100, loop: 14, build: 3.6, colors,
    title: `Tech stack. ${config.stack.map((g) => `${g.group}: ${g.items.map((i) => i.name).join(', ')}`).join('. ')}`,
  });
  card.add(card.text(40, 58, 'Tech stack', { size: 26, weight: 700 }));

  // A belt of every logo, moving without a seam.
  const pitch = 94;
  const belt = tools.length * pitch;
  const enough = Math.ceil(FULL / pitch) + 1;
  card.defs.push(`<clipPath id="belt"><rect x="2" y="84" width="${FULL - 4}" height="80"/></clipPath>`,
    ...['l', 'r'].map((side) => `<linearGradient id="${side}" x1="${side === 'l' ? 0 : 1}" x2="${side === 'l' ? 1 : 0}"><stop stop-color="${colors.card}"/><stop offset="1" stop-color="${colors.card}" stop-opacity="0"/></linearGradient>`),
    ...tools.map((t, i) => `<g id="t${i}"><rect width="80" height="80" rx="12" fill="${colors.squares[0]}"/>${logo(t.icon, 20, 20, 40, colors)}</g>`));
  const tiles = Array.from({ length: tools.length + enough }, (_, i) => `<use href="#t${i % tools.length}" x="${i * pitch}" y="84"/>`).join('');
  card.add(`<g clip-path="url(#belt)"><g class="${card.idle('belt', Math.round(tools.length * 1.4), `0%{transform:translateX(0)}100%{transform:translateX(-${belt}px)}`)}">${tiles}</g></g>`,
    `<rect x="2" y="84" width="150" height="80" fill="url(#l)"/><rect x="${FULL - 152}" y="84" width="150" height="80" fill="url(#r)"/>`);

  // Every skill, in the groups from the resume.
  const total = config.stack.reduce((sum, g) => sum + g.items.length, 0);
  let y = 196;
  let n = 0;
  for (const { group, items } of config.stack) {
    const at = () => 0.1 + (n / total) * 3.2;
    card.add(card.rect(40, y + 15, 16, accent(colors, mode), card.anim('pop', at())), card.text(68, y + 30, group, { size: 20, weight: 700, cls: card.anim('fade', at()) }));
    let x = 262;
    for (const item of [...items.filter((i) => i.icon), ...items.filter((i) => !i.icon)]) {
      const width = textWidth(item.name, 19) + 28 + (item.icon ? 34 : 0);
      if (x > 262 && x + width > FULL - 40) { x = 262; y += 56; }
      card.add(`<g class="${card.anim('pop', at())}">${chip(card, +x.toFixed(1), y, item, n / total, colors).svg}</g>`);
      x += width + 10;
      n++;
    }
    y += 74;
  }
  card.height = y + 12;
  return card;
}

// ---------------------------------------------------------------- 8. Section headings and projects

function heading(name, title, colors) {
  const card = new Card({ name, width: FULL, height: 88, loop: 12, build: 1.6, colors, title });
  card.add(card.text(40, 54, title, { size: 28, weight: 700 }));
  const start = 40 + textWidth(title, 28) + 40;
  const count = Math.floor((FULL - 40 - start) / 24);
  for (let i = 0; i < count; i++) {
    const x = FULL - 36 - (count - i) * 24;
    card.add(card.rect(x, 34, 20, colors.squares[0]));
    ['1', '2', '3', '4'].forEach((level) => { if (i % 4 === level - 1) card.add(card.rect(x, 34, 20, colors.squares[level], card.twinkle(i / count, 4))); });
  }
  return card;
}

const projectName = (n) => `project-${n + 1}`;
const iconFor = new Map(config.stack.flatMap((g) => g.items).filter((i) => i.icon).map((i) => [i.name, i.icon]));
iconFor.set('MCP', 'modelcontextprotocol');

function project(item, n, colors, mode) {
  const card = new Card({
    name: projectName(n), width: HALF, height: 404, loop: 12, build: 3, colors,
    title: `${item.name}: ${item.description} Built with ${item.tags.join(', ')}.`,
  });
  card.add((scenes[item.scene] ?? scenes.pages)(card, colors, mode));
  const name = fit(item.name, 28, HALF - 64 - (item.link ? 70 : 0), 20);
  card.add(card.text(32, 228, name.text, { size: name.size, weight: 700 }));
  if (item.link) {
    // A pixel arrow: this card opens something.
    const arrow = ['11111', '00011', '00101', '01001', '10000'];
    const bits = arrow.flatMap((row, y) => [...row].map((on, x) => on === '1' && [556 + x * 8, 204 + y * 8])).filter(Boolean);
    card.add(`<g class="${card.idle('nudge', 1.6, '0%,100%{transform:translate(0,0)}50%{transform:translate(5px,-5px)}', { timing: 'ease-in-out' })}">${card.squaresPath(bits, 7, accent(colors, mode))}</g>`);
  }
  wrap(item.description, 20, HALF - 64, 3).forEach((line, i) => card.add(card.text(32, 264 + i * 28, line, { size: 20, fill: colors.secondary, cls: card.anim('rise', 0.4 + i * 0.18) })));
  let x = 32;
  item.tags.forEach((tag, i) => {
    const made = chip(card, +x.toFixed(1), 344, { name: tag, icon: iconFor.get(tag) }, i / item.tags.length, colors, { height: 40, size: 17 });
    if (x + made.width > HALF - 24) return;
    card.add(`<g class="${card.anim('pop', 1 + i * 0.22)}">${made.svg}</g>`);
    x += made.width + 8;
  });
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
  const pitch = (FULL - 76) / count;
  for (let i = 0; i < count; i++) {
    const x = 40 + i * pitch;
    card.add(card.rect(x, 74, 21, colors.squares[0]), card.rect(x, 74, 21, colors.squares[1 + Math.floor(i / 12)], card.anim('pop', 0.9 + i * 0.045)));
  }
  card.add(card.text(40, 136, 'Everything up-to-date', { size: 22, fill: mode === 'light' ? colors.squares[4] : accent(colors, mode), cls: card.anim('fade', 3.2, { duration: 0.2 }) }));
  return card;
}

// ---------------------------------------------------------------- README.md

const safeUrl = (url) => {
  if (!/^(https?:\/\/|mailto:)/i.test(url)) throw new Error(`config.json: links must start with https:// or mailto:, got "${url}"`);
  return esc(url);
};

function readme(titles) {
  const picture = (name, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="./${OUT}/${name}-dark.svg">`
    + `<source media="(prefers-color-scheme: light)" srcset="./${OUT}/${name}-light.svg">`
    + `<img src="./${OUT}/${name}-light.svg" width="${width}" alt="${esc(titles.get(name))}"></picture>`;
  const linked = (url, html) => (url ? `<a href="${safeUrl(url)}">${html}</a>` : html);
  const row = (...items) => `<p align="center">\n${items.map((i) => `  ${i}`).join('\n')}\n</p>\n`;
  const projects = config.projects.map((p, n) => linked(p.link, picture(projectName(n), '49%')));
  const pairs = [];
  for (let i = 0; i < projects.length; i += 2) pairs.push(row(...projects.slice(i, i + 2)));
  // The same words as plain text, for copying, searching and screen readers.
  const text = [
    '<details>', '<summary>Read this profile as text</summary>\n',
    `**${esc(config.fullName)}**, ${esc(config.role)}, ${esc(config.location)}. ${esc(config.summary)}\n`,
    '**Experience**\n',
    `${config.about.map((e) => `- ${esc(e.date)}: ${esc(e.title)}, ${esc(e.place)}. ${esc(e.detail)}`).join('\n')}\n`,
    '**Tech stack**\n',
    `${config.stack.map((g) => `- ${esc(g.group)}: ${g.items.map((i) => esc(i.name)).join(', ')}`).join('\n')}\n`,
    '**Projects**\n',
    `${config.projects.map((p) => `- ${linked(p.link, esc(p.name))}: ${esc(p.description)}`).join('\n')}\n`,
    '</details>\n',
  ];
  return [
    '<!-- Written by profile/render.mjs. Edit profile/config.json instead of this file. -->\n',
    row(picture('header', '100%')),
    row(...config.links.map((l, n) => linked(l.url, picture(linkName(n), '23%')))),
    row(picture('experience', '100%')), row(picture('stack', '100%')),
    row(picture('projects', '100%')), ...pairs,
    row(picture('activity', '100%')), row(picture('stats', '49%'), picture('languages', '49%')), row(picture('streak', '100%')),
    row(picture('footer', '100%')), ...text,
  ].join('\n');
}

// ---------------------------------------------------------------- Files

const files = new Map();
const titles = new Map();
for (const mode of ['light', 'dark']) {
  const colors = config.colors[mode];
  const cards = [
    header(colors, mode), ...config.links.map((l, n) => link(l, n, colors)), experience(colors, mode), stack(colors, mode),
    heading('projects', 'Projects', colors), ...config.projects.map((p, n) => project(p, n, colors, mode)),
    heading('activity', 'GitHub activity', colors), ...(data ? [stats(colors, mode), languageCard(colors, mode), streakCard(colors, mode)] : []), footer(colors, mode),
  ];
  const drawn = await Promise.all(cards.map((card) => card.render()));
  cards.forEach((card, i) => {
    files.set(`${card.name}-${mode}.svg`, drawn[i]);
    titles.set(card.name, card.title);
  });
}
if (!data) {
  console.log('No fetched GitHub data, so the stats, languages and streak cards were left as they are.');
  for (const name of ['stats', 'languages', 'streak']) {
    for (const mode of ['light', 'dark']) files.set(`${name}-${mode}.svg`, await readFile(`${OUT}/${name}-${mode}.svg`, 'utf8'));
    titles.set(name, files.get(`${name}-light.svg`).match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&'));
  }
}

await mkdir(OUT, { recursive: true });
for (const [name, svg] of files) await writeFile(`${OUT}/${name}`, svg);
for (const old of await readdir(OUT)) if (!files.has(old)) await rm(`${OUT}/${old}`, { recursive: true });
await writeFile('README.md', readme(titles));
console.log(`Wrote README.md and ${files.size} images${data ? ` with real data for ${data.username}` : ''}.`);
