import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontFiles = new Map();
const subsets = new Map();

export const esc = (text) => String(text)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** JetBrains Mono letters are all 0.6 of the font size wide, so text can be measured without a browser. */
export const textWidth = (text, size) => [...text].length * size * 0.6;

/** The largest size up to `size` that fits `width`; below `min` the text is cut with an ellipsis. */
export function fit(text, size, width, min = 17) {
  const fitted = Math.min(size, width / (Math.max(1, [...text].length) * 0.6));
  if (fitted >= min) return { text, size: Math.floor(fitted * 10) / 10 };
  return { text: `${[...text].slice(0, Math.floor(width / (min * 0.6)) - 1).join('').trimEnd()}…`, size: min };
}

export function wrap(text, size, width, maxLines) {
  const limit = Math.floor(width / (size * 0.6));
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const line = lines.at(-1);
    if (!line) lines[lines.length - 1] = word;
    else if (line.length + 1 + word.length <= limit) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines) kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, limit - 1)}…`;
  return kept.map((line) => fit(line, size, width, size).text);
}

export const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => {
  const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
  return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
}).join('');

async function fontFace(weight, letters) {
  const text = [...new Set(letters)].sort().join('');
  const key = `${weight}:${text}`;
  if (!subsets.has(key)) {
    if (!fontFiles.has(weight)) {
      fontFiles.set(weight, readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`)));
    }
    subsets.set(key, subsetFont(await fontFiles.get(weight), text, { targetFormat: 'woff2' }));
  }
  const base64 = Buffer.from(await subsets.get(key)).toString('base64');
  return `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${base64}) format("woff2")}`;
}

const CLEAR = 0.9; // seconds the squares take to ripple away
const REST = 0.25; // seconds of emptiness before building again

/**
 * One card. Shapes are drawn in their finished state; `anim()` returns a class that hides a shape at the
 * start of the loop, brings it in at a given second, holds it and clears it. Every class has its own
 * keyframes with the same length, so nothing drifts and removing the animation leaves the finished card.
 */
export class Card {
  constructor({ name, width, height, loop, build, title, colors }) {
    Object.assign(this, { name, width, height, loop, build, title, colors });
    this.squares = colors.squares;
    this.body = [];
    this.defs = [];
    this.keyframes = new Map();
    this.idles = new Map();
    this.letters = { 400: '', 700: '' };
  }

  add(...parts) { this.body.push(...parts); }

  anim(kind, at, options = {}) {
    const time = Math.round(Math.min(Math.max(at, 0), this.build) * 25) / 25;
    const key = `${kind}${Math.round(time * 25)}${options.id ?? ''}`;
    if (!this.keyframes.has(key)) this.keyframes.set(key, this.#frames(kind, time, options));
    return `a ${key}`;
  }

  /** Motion that never stops, on top of the build and clear. `frames` must start and end in the same state. */
  idle(name, seconds, frames, { delay = 0, timing = 'linear' } = {}) {
    const late = Math.round(delay * 20) / 20;
    const key = `${name}${late ? `-${Math.round(late * 20)}` : ''}`;
    if (!this.idles.has(key)) {
      const shared = [...this.idles.values()].some((i) => i.name === name);
      this.idles.set(key, { name, css: `${shared ? '' : `@keyframes ${name}{${frames}}`}.${key}{animation:${name} ${seconds}s ${timing} ${late ? `-${late}s ` : ''}infinite}` });
    }
    return `i ${key}`;
  }

  /** A soft blink. Neighbours with rising `phase` (0 to 1) make a light that travels. */
  twinkle(phase, seconds = 4, name = 'tw') {
    return `ghost ${this.idle(`${name}${seconds * 10}`, seconds, '0%,100%{opacity:0}8%{opacity:1}30%{opacity:0}', { delay: (1 - (phase % 1)) * seconds })}`;
  }

  #frames(kind, t, { distance = 0, duration = 0.4 } = {}) {
    const out = this.loop - REST - CLEAR + (t / this.build) * (CLEAR - 0.25); // when this shape clears
    const frame = (seconds, css) => `${+((Math.min(seconds, this.loop) / this.loop) * 100).toFixed(2)}%{${css}}`;
    const range = (a, b, css) => `${+((a / this.loop) * 100).toFixed(2)}%,${+((Math.min(b, this.loop) / this.loop) * 100).toFixed(2)}%{${css}}`;
    const inOut = (hidden, ...steps) => range(0, t, hidden) + steps.join('');
    switch (kind) {
      case 'pop': {
        const off = 'opacity:0;transform:scale(0)';
        const on = 'opacity:1;transform:scale(1)';
        return inOut(off, frame(t + 0.16, 'opacity:1;transform:scale(1.22)'), range(t + 0.32, out, on), range(out + 0.25, this.loop, off));
      }
      case 'drop': {
        const off = `opacity:0;transform:translateY(-${distance}px)`;
        const on = 'opacity:1;transform:translateY(0)';
        return inOut(off, frame(t + 0.22, on), frame(t + 0.3, 'opacity:1;transform:translateY(-4px)'), range(t + 0.38, out, on), range(out + 0.25, this.loop, 'opacity:0;transform:translateY(0)'));
      }
      case 'flip': {
        const off = 'opacity:0;transform:scaleX(0)';
        return inOut(off, frame(t + 0.2, 'opacity:1;transform:scaleX(.5)'), range(t + 0.4, out, 'opacity:1;transform:scaleX(1)'), range(out + 0.25, this.loop, off));
      }
      case 'rise': {
        const off = `opacity:0;transform:translateY(${distance || 16}px)`;
        return inOut(off, range(t + duration, out, 'opacity:1;transform:translateY(0)'), range(out + 0.25, this.loop, off));
      }
      case 'fade':
        return inOut('opacity:0', range(t + duration, out, 'opacity:1'), range(out + 0.25, this.loop, 'opacity:0'));
      case 'light': // a square that is already there flares, then keeps its ring
        return inOut('opacity:0;transform:scale(1)', frame(t + 0.14, 'opacity:1;transform:scale(1.7)'), range(t + 0.36, out, 'opacity:1;transform:scale(1)'), range(out + 0.25, this.loop, 'opacity:0;transform:scale(1)'));
      case 'sweep': // only exists while moving
        return range(0, t, 'opacity:1;transform:translateX(0)') + frame(t + duration, `opacity:1;transform:translateX(${distance}px)`)
          + range(t + duration + 0.01, this.loop, `opacity:0;transform:translateX(${distance}px)`);
    }
    throw new Error(`Unknown animation ${kind}`);
  }

  text(x, y, value, { size = 20, weight = 400, fill = this.colors.text, anchor, cls } = {}) {
    this.letters[weight] += value;
    return `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}"${weight === 400 ? '' : ` font-weight="${weight}"`} fill="${fill}"`
      + `${anchor ? ` text-anchor="${anchor}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(value)}</text>`;
  }

  rect(x, y, size, fill, cls = '', radius = size * 0.18) {
    return `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${size}" height="${size}" rx="${+radius.toFixed(1)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`;
  }

  /** Many same-coloured squares as one path, which keeps big grids light. */
  squaresPath(points, size, fill, cls = '') {
    const r = +(size * 0.18).toFixed(1); // a stroke with round joins makes the rounded corners
    const s = +(size - 2 * r).toFixed(2);
    const d = points.map(([x, y]) => `M${+(x + r).toFixed(1)} ${+(y + r).toFixed(1)}h${s}v${s}h-${s}z`).join('');
    return `<path fill="${fill}" stroke="${fill}" stroke-width="${2 * r}" stroke-linejoin="round"${cls ? ` class="${cls}"` : ''} d="${d}"/>`;
  }

  async render() {
    // A slow light around the edge, for the one card that asks for it.
    const trace = this.edgeLight && this.idle('trace', 16, '0%{opacity:1;stroke-dashoffset:100}100%{opacity:1;stroke-dashoffset:0}');
    const edge = !trace ? '' : `<rect class="ghost ${trace}" x="1.5" y="1.5" width="${this.width - 3}" height="${this.height - 3}" rx="13.5" fill="none" stroke="${this.squares[3]}" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="9 91"/>`;
    const fonts = [];
    for (const weight of [400, 700]) if (this.letters[weight]) fonts.push(await fontFace(weight, this.letters[weight]));
    const moving = [...this.keyframes].map(([key, frames]) => `@keyframes ${key}{${frames}}.${key}{animation-name:${key}}`).join('');
    const style = `${fonts.join('')}text{font-family:JBM,"JetBrains Mono",ui-monospace,monospace;white-space:pre}`
      + `.a{transform-box:fill-box;transform-origin:center;animation-duration:${this.loop}s;animation-timing-function:ease-out;animation-iteration-count:infinite}`
      + `.ghost{opacity:0}.i{transform-box:fill-box;transform-origin:center}${moving}${[...this.idles.values()].map((i) => i.css).join('')}`
      + '@media (prefers-reduced-motion:reduce){.a,.i{animation:none}}';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}" role="img">`
      + `<title>${esc(this.title)}</title><style>${style.replaceAll('<', '\\3c ')}</style>`
      + (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '')
      + `<rect x="1" y="1" width="${this.width - 2}" height="${this.height - 2}" rx="14" fill="${this.colors.card}" stroke="${this.colors.border}" stroke-width="2"/>`
      + `${this.body.join('')}${edge}</svg>\n`;
  }
}
