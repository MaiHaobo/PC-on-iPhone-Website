import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const ORIGIN = 'https://maihaobo.github.io/PC-on-iPhone-Website/';

// `build.format: 'file'` maps src/pages/en-GB/index.astro to dist/en-GB.html.
// Move it to dist/en-GB/index.html so /PC-on-iPhone-Website/en-GB/ works.
const flat = join(dist, 'en-GB.html');
if (existsSync(flat)) {
  const dir = join(dist, 'en-GB');
  mkdirSync(dir, { recursive: true });
  renameSync(flat, join(dir, 'index.html'));
}

// Static sitemap covering every Chinese and English page.
const keys = ['index', 'features', 'download', 'install', 'guide', 'faq', 'fandback', 'gallery', 'about'];
const today = new Date().toISOString().slice(0, 10);
const urls = [
  ...keys.map((k) => `${ORIGIN}${k === 'index' ? '' : `${k}.html`}`),
  ...keys.map((k) => `${ORIGIN}en-GB/${k === 'index' ? '' : `${k}.html`}`),
];
const body = urls
  .map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`)
  .join('\n');
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
);
console.log('postbuild: moved en-GB/index.html, wrote sitemap.xml');
