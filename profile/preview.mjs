// A local page that shows README.md in light and dark at the width GitHub uses.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT) || 4322;

async function page() {
  const readme = (await readFile('README.md', 'utf8')).replace(/<!--.*?-->/gs, '');
  const version = Date.now(); // restarts every animation on reload
  const panel = (mode) => readme.replace(/<picture>.*?(<img[^>]*>)<\/picture>/gs, (_, img) => img.replace('-light.svg', `-${mode}.svg?v=${version}`));
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile README preview</title>
<style>
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; background: #d0d7de; color: #1f2328; }
  nav { display: flex; gap: 16px; align-items: center; padding: 12px 24px; }
  button { font: inherit; padding: 4px 12px; cursor: pointer; }
  main { display: flex; flex-wrap: wrap; justify-content: center; }
  section { flex: 1 1 898px; padding: 24px 0; }
  article { box-sizing: border-box; width: min(898px, 100%); margin: auto; padding: 25px; border: 1px solid; border-radius: 6px; line-height: 1.5; font-size: 16px; }
  .phone article { width: 358px; padding: 16px; } .phone section { flex-basis: 358px; }
  article p { margin: 0 0 16px; } article img { max-width: 100%; box-sizing: content-box; vertical-align: middle; }
  .light { background: #fff; } .light article { border-color: #d1d9e0; }
  .dark { background: #0d1117; } .dark article { border-color: #3d444d; }
</style>
<nav><strong>README preview</strong><button onclick="document.body.classList.toggle('phone')">Switch desktop / phone width</button><button onclick="location.reload()">Replay</button></nav>
<main><section class="light"><article>${panel('light')}</article></section><section class="dark"><article>${panel('dark')}</article></section></main></html>`;
}

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  try {
    if (pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(await page());
    } else if (/^\/profile\/cards\/[\w-]+\.svg$/.test(pathname)) {
      response.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(await readFile(`.${pathname}`));
    } else response.writeHead(404).end('Not found');
  } catch (error) {
    response.writeHead(500, { 'content-type': 'text/plain' }).end(error.message);
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
