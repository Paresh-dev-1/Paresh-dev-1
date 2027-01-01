// Checks that every card is valid and follows GitHub's rules for images.
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const problems = [];
const files = (await readdir('profile/cards', { recursive: true })).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.svg'));
if (!files.length) problems.push('profile/cards has no cards: run npm run render');

await Promise.all(files.map(async (file) => {
  const svg = await readFile(`profile/cards/${file}`, 'utf8');
  const fail = (why) => problems.push(`${file}: ${why}`);
  try {
    await sharp(Buffer.from(svg)).raw().toBuffer(); // parses the XML and draws it
  } catch (error) { fail(`not a valid SVG (${error.message})`); }
  if (/<script|<foreignObject|\son\w+=/i.test(svg)) fail('contains a script, event handler or foreignObject');
  if (/NaN|undefined|Infinity/.test(svg.replace(/base64,[^)]*/g, ''))) fail('contains a broken number');
  const outside = [...svg.matchAll(/(?:href|src)\s*=\s*"([^"#][^"]*)"|url\((?!#|data:)([^)]*)\)|@import/g)];
  if (outside.length) fail(`loads an outside file: ${outside[0][0]}`);
  if (/<text/.test(svg) && !svg.includes('data:font/woff2;base64,')) fail('has text but no embedded font');
  const twin = file.endsWith('-light.svg') ? file.replace('-light.svg', '-dark.svg') : file.replace('-dark.svg', '-light.svg');
  if (!files.includes(twin)) fail(`has no ${twin}`);
  if (file.startsWith('icons/')) return;
  if (!svg.includes('prefers-reduced-motion:reduce')) fail('has no reduced-motion rule');
  const used = new Set([...svg.matchAll(/class="(?:ghost )?a (\w+)"/g)].map((m) => m[1]));
  for (const key of used) if (!svg.includes(`@keyframes ${key}{`)) fail(`animation ${key} has no keyframes`);
  const loop = Number(svg.match(/animation-duration:(\d+)s/)?.[1]);
  if (!(loop >= 10 && loop <= 14)) fail(`loops every ${loop}s instead of 10 to 14s`);
}));

const readme = await readFile('README.md', 'utf8');
const pictures = readme.match(/<picture>.*?<\/picture>/gs) ?? [];
for (const picture of pictures) {
  for (const [, path] of picture.matchAll(/(?:src|srcset)="([^"]+)"/g)) if (!existsSync(path)) problems.push(`README.md: ${path} is missing`);
  if (!/alt="[^"]+"/.test(picture)) problems.push('README.md: an image has no alt text');
}
for (const file of files) if (!readme.includes(`/cards/${file}`)) problems.push(`README.md never shows ${file}`);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${files.length} SVG files are valid, and README.md uses all of them.`);
