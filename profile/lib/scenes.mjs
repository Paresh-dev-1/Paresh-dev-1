// Small animated pictures for the project cards, made of squares like everything else.
// Each one fills the 582x150 area at the top of a half-width card. Pick one with "scene" in config.json.
import { random } from './random.mjs';

const [LEFT, TOP, WIDTH, HEIGHT] = [24, 24, 582, 150];
const PITCH = 15;
const SIZE = 12;
const COLS = 39;
const ROWS = 10;
const at = (col, row) => [LEFT + col * PITCH, TOP + row * PITCH];

const ground = (card, colors) => card.squaresPath(Array.from({ length: COLS * ROWS }, (_, i) => at(i % COLS, Math.floor(i / COLS))), SIZE, colors.squares[0]);
const line = (col, row, length) => Array.from({ length }, (_, i) => [col + i, row]);
const box = (col, row, w, h) => [...line(col, row, w), ...Array.from({ length: h - 2 }, (_, i) => [col + w - 1, row + 1 + i]),
  ...line(col, row + h - 1, w).reverse(), ...Array.from({ length: h - 2 }, (_, i) => [col, row + h - 2 - i])];
/** Lights cells one after another, `each` seconds apart. */
const light = (card, cells, fill, start, each) => cells.map(([c, r], i) => card.rect(...at(c, r), SIZE, fill, card.anim('pop', start + i * each))).join('');
/** A pulse that keeps travelling along cells which are already lit. */
const pulse = (card, cells, fill, seconds = 2.4) => cells.map(([c, r], i) => card.rect(...at(c, r), SIZE, fill, card.twinkle(i / cells.length, seconds))).join('');

/** Documents feed a stream that becomes an answer with its sources. */
function answers(card, colors) {
  const sq = colors.squares;
  const stream = line(15, 4, 9);
  const bubble = [...box(25, 0, 13, 8), [27, 8], [27, 9], [28, 8]];
  return [
    ground(card, colors),
    light(card, box(1, 1, 6, 8), sq[2], 0.1, 0.02), light(card, box(8, 1, 6, 8), sq[2], 0.3, 0.02),
    ...[3, 4, 6].map((row, i) => light(card, line(3, row, i === 2 ? 1 : 2), sq[1], 0.6 + i * 0.1, 0.05)),
    ...[3, 4, 6].map((row, i) => light(card, line(10, row, i === 2 ? 1 : 2), sq[1], 0.8 + i * 0.1, 0.05)),
    light(card, stream, sq[1], 1, 0.05), pulse(card, stream, sq[4], 1.8),
    light(card, bubble, sq[3], 1.3, 0.015),
    light(card, line(27, 2, 9), sq[4], 1.9, 0.05), light(card, line(27, 3, 6), sq[4], 2.3, 0.05),
    light(card, [[27, 5], [29, 5], [31, 5]], sq[2], 2.7, 0.1), pulse(card, [[27, 5], [29, 5], [31, 5]], sq[4], 3),
  ].join('');
}

/** A repository's branches are read, and a page of documentation is written. */
function pages(card, colors) {
  const sq = colors.squares;
  const up = [[3, 4], [4, 4], [5, 4], [5, 3], [5, 2], [5, 1], [6, 1], [7, 1], [8, 1]];
  const down = [[3, 5], [4, 5], [5, 5], [5, 6], [5, 7], [5, 8], [6, 8], [7, 8], [8, 8]];
  const on = (row) => line(11, row, 5);
  const into = [[18, 1], [19, 1], [19, 2], [19, 3], [19, 4], [20, 4], [21, 4], [22, 4]];
  const low = [[18, 8], [19, 8], [19, 7], [19, 6], [19, 5]];
  const node = (c, r) => [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]];
  return [
    ground(card, colors),
    light(card, node(1, 4), sq[4], 0.1, 0.04),
    light(card, up, sq[2], 0.3, 0.05), light(card, down, sq[2], 0.3, 0.05),
    light(card, node(9, 0), sq[3], 0.8, 0.04), light(card, node(9, 8), sq[3], 0.8, 0.04),
    light(card, on(1), sq[2], 1, 0.04), light(card, on(8), sq[2], 1, 0.04),
    light(card, node(16, 0), sq[3], 1.2, 0.04), light(card, node(16, 8), sq[3], 1.2, 0.04),
    light(card, into, sq[2], 1.4, 0.04), light(card, low, sq[2], 1.4, 0.04),
    pulse(card, [...up, ...on(1), ...into], sq[4], 3), pulse(card, [...down, ...on(8), ...low], sq[4], 3),
    light(card, box(24, 0, 14, 10), sq[2], 1.5, 0.012),
    light(card, line(26, 2, 6), sq[4], 2, 0.05),
    light(card, line(26, 4, 10), sq[3], 2.2, 0.03), light(card, line(26, 5, 8), sq[3], 2.4, 0.03), light(card, line(26, 7, 9), sq[3], 2.6, 0.03),
  ].join('');
}

/** Planets circling a sun, with a sky of squares behind them. */
function orbits(card, colors) {
  const sq = colors.squares;
  const [cx, cy] = [LEFT + WIDTH / 2, TOP + HEIGHT / 2];
  const next = random('orbits');
  const out = [];
  for (let i = 0; i < 46; i++) {
    const [x, y, size] = [LEFT + next() * (WIDTH - 10), TOP + next() * (HEIGHT - 10), 4 + Math.round(next() * 4)];
    out.push(card.rect(x, y, size, sq[i % 3 ? 0 : 1]), card.rect(x, y, size, sq[3], card.twinkle(next(), 4)));
  }
  const rings = [[92, 32, 8, 15, sq[4], 0.1], [172, 50, 14, 20, sq[3], 0.55], [258, 66, 24, 13, sq[2], 0.8]];
  rings.forEach(([rx, ry, seconds, size, fill, phase], n) => {
    const point = (t) => [Math.cos(t * 2 * Math.PI) * rx, Math.sin(t * 2 * Math.PI) * ry];
    const dots = Math.round((rx + ry) / 5);
    for (let i = 0; i < dots; i++) {
      const [x, y] = point(i / dots);
      out.push(card.rect(cx + x - 2.5, cy + y - 2.5, 5, sq[1], card.anim('pop', 0.2 + n * 0.4 + (i / dots) * 0.9)));
    }
    const [hx, hy] = point(phase);
    const steps = Array.from({ length: 33 }, (_, i) => {
      const [x, y] = point(phase + i / 32);
      return `${+((i / 32) * 100).toFixed(2)}%{transform:translate(${(x - hx).toFixed(1)}px,${(y - hy).toFixed(1)}px)}`;
    }).join('');
    out.push(card.rect(cx + hx - size / 2, cy + hy - size / 2, size, fill, card.idle(`orbit${n}`, seconds, steps)));
  });
  const sun = [];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) if ((c % 3 || r % 3)) sun.push([cx - 23 + c * 12, cy - 23 + r * 12]);
  out.push(`<g class="${card.idle('sun', 3, '0%,100%{transform:scale(1)}50%{transform:scale(1.15)}', { timing: 'ease-in-out' })}">${card.squaresPath(sun, 10, sq[4])}</g>`);
  return out.join('');
}

const RUN = [
  ['....##...', '....##...', '..####...', '.#.##.#..', '.#.##..#.', '...###...', '...#..#..', '..#...#..', '.#....#..', '.#.....##'],
  ['....##...', '....##...', '...###...', '..####...', '..#####..', '...##....', '...##....', '..#.#....', '..##.....', '...##....'],
];

/** An athlete running past a stadium: the stands move slowly, the track moves fast. */
function runner(card, colors) {
  const sq = colors.squares;
  const next = random('stadium');
  const band = (rows, pitch, size, shades, seconds, name) => {
    const cols = Math.ceil(WIDTH / pitch / 4) * 4;
    const groups = new Map(shades.map((s) => [s, []]));
    for (const y of rows) for (let c = 0; c < cols; c++) {
      const shade = shades[Math.floor(next() * shades.length)];
      for (const copy of [c, c + cols]) groups.get(shade).push([LEFT + copy * pitch, y]);
    }
    const move = card.idle(name, seconds, `0%{transform:translateX(0)}100%{transform:translateX(-${+(cols * pitch).toFixed(1)}px)}`);
    return `<g class="${move}">${[...groups].map(([fill, points]) => card.squaresPath(points, size, fill)).join('')}</g>`;
  };
  const stands = band([0, 1, 2, 3].map((r) => TOP + r * 15), 15, 12, [sq[0], sq[0], sq[1], sq[0], sq[2]].filter((v, i, a) => a.indexOf(v) === i), 24, 'stands');
  const wind = band([TOP + 72, TOP + 96], 97, 7, [sq[2], sq[1]], 5, 'wind');
  const track = band([TOP + 128, TOP + 141], 12, 9, [sq[2], sq[3]], 6, 'track');
  const [x, y] = [LEFT + WIDTH / 2 - 45, TOP + 34];
  const frames = RUN.map((rows, n) => {
    const cells = rows.flatMap((row, r) => [...row].map((c, i) => c === '#' && [x + i * 9, y + r * 9]).filter(Boolean));
    const show = card.idle(`step${n}`, 0.5, n ? '0%,49%{opacity:0}50%,100%{opacity:1}' : '0%,49%{opacity:1}50%,100%{opacity:0}');
    return `<g class="${n ? 'ghost ' : ''}${show}">${card.squaresPath(cells, 9.4, colors.card)}${card.squaresPath(cells, 8, sq[4])}</g>`;
  });
  card.defs.push(`<clipPath id="field"><rect x="${LEFT}" y="${TOP}" width="${WIDTH}" height="${HEIGHT}" rx="4"/></clipPath>`);
  return `<g clip-path="url(#field)">${stands}${wind}${track}</g>${frames.join('')}`;
}

export const scenes = { answers, pages, orbits, runner };
