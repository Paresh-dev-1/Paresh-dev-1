import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { pixelWord } from './pixelfont.mjs';

export const GRID = 40;
export const TONES = 7;
const EMPTY = -1;

/** The photo as 40x40 tones, 0 (darkest) to 6 (brightest), or -1 for the background. */
export async function portrait(photo, name) {
  if (!photo?.file || !existsSync(photo.file)) return monogram(name);

  let image = sharp(photo.file, { autoOrient: true });
  const { width, height } = await sharp(photo.file).metadata().then((m) => m.autoOrient ?? m);
  const crop = photo.crop ?? null;
  if (crop) {
    if (crop.x < 0 || crop.y < 0 || crop.x + crop.size > width || crop.y + crop.size > height) {
      throw new Error(`config.json: photo.crop is outside the photo, which is ${width}x${height}`);
    }
    image = image.extract({ left: crop.x, top: crop.y, width: crop.size, height: crop.size });
  }
  const { data } = await image
    .resize(GRID, GRID, { fit: 'cover', position: sharp.strategy.attention })
    .ensureAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });

  const pixel = (i) => data.subarray(i * 4, i * 4 + 4);
  const subject = crop && photo.outline ? insideOutline(photo.outline, crop) : notBackground(pixel);
  const light = Array.from({ length: GRID * GRID }, (_, i) => {
    const [r, g, b] = pixel(i);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });

  // Stretch the contrast over the subject only, ignoring the extreme 3% at each end.
  const sorted = light.filter((_, i) => subject[i]).sort((a, b) => a - b);
  if (sorted.length < 40) return monogram(name);
  const low = sorted[Math.floor(sorted.length * 0.03)];
  const high = sorted[Math.floor(sorted.length * 0.97)];
  return light.map((v, i) => {
    if (!subject[i]) return EMPTY;
    const t = Math.min(1, Math.max(0, (v - low) / (high - low || 1)));
    return Math.min(TONES - 1, Math.floor(t * TONES));
  });
}

/** Point-in-polygon test. The outline is in photo pixels, like the crop. */
function insideOutline(outline, crop) {
  return Array.from({ length: GRID * GRID }, (_, i) => {
    const px = crop.x + (((i % GRID) + 0.5) * crop.size) / GRID;
    const py = crop.y + ((Math.floor(i / GRID) + 0.5) * crop.size) / GRID;
    let inside = false;
    outline.forEach(([x1, y1], n) => {
      const [x2, y2] = outline[(n + 1) % outline.length];
      if (y1 > py !== y2 > py && px < ((x2 - x1) * (py - y1)) / (y2 - y1) + x1) inside = !inside;
    });
    return inside;
  });
}

/** Spreads in from the top and side edges over neighbouring pixels of a similar colour. */
function notBackground(pixel) {
  const keep = new Array(GRID * GRID).fill(true);
  const queue = [];
  const visit = (x, y, from) => {
    const i = y * GRID + x;
    if (x < 0 || y < 0 || x >= GRID || y >= GRID || !keep[i]) return;
    const [r, g, b, a] = pixel(i);
    const near = from === null || Math.hypot(r - from[0], g - from[1], b - from[2]) < 22;
    if (a > 40 && !near) return;
    keep[i] = false;
    queue.push([x, y]);
  };
  for (let n = 0; n < GRID; n++) {
    visit(n, 0, null);
    if (n < GRID / 2) { visit(0, n, null); visit(GRID - 1, n, null); }
  }
  while (queue.length) {
    const [x, y] = queue.shift();
    const from = pixel(y * GRID + x);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) visit(x + dx, y + dy, from);
  }
  return keep;
}

/** With no photo, the first letter of the name fills the grid. */
function monogram(name) {
  const grid = new Array(GRID * GRID).fill(EMPTY);
  for (const [cx, cy] of pixelWord(name.slice(0, 1)).cells) {
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) grid[(3 + cy * 5 + y) * GRID + 8 + cx * 5 + x] = (cx + cy) % 3 + 2;
  }
  return grid;
}
