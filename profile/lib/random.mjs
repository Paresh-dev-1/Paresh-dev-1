import { createHash } from 'node:crypto';

export const hash = (text) => createHash('sha1').update(text).digest('hex');

/** Repeatable random numbers: the same seed always draws the same card, so Git only sees real changes. */
export function random(seed) {
  let a = parseInt(hash(seed).slice(0, 8), 16);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
