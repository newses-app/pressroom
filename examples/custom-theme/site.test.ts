import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

// What `pnpm test:sites` checks once it has built the site with the package's own build.

const dist = path.join(import.meta.dirname, 'dist');
const read = (file: string) => fs.readFileSync(path.join(dist, file), 'utf8');

it('has every page, and nothing of the build itself', () => {
  const files = fs.readdirSync(dist, { recursive: true, encoding: 'utf8' });
  expect(files.filter((file) => /\.\w+$/.test(file) && !file.startsWith('assets')).sort()).toEqual([
    '404.html',
    'about.html',
    'index.html',
    'photos.txt',
    'posts/heron.html',
    'posts/wren.html',
    'rss.xml',
    'sitemap.xml',
  ]);
  expect(files.filter((file) => file.startsWith('.'))).toEqual([]);
});

it('has pages that read without scripts', () => {
  const home = read('index.html');
  expect(home).toContain('<title>Field notes</title>');
  expect(home).toContain('<link rel="canonical" href="https://example.com/" data-head>');
  expect(home).toMatch(/<strong>15<\/strong> sightings of Heron and Wren\./);
  expect(home).toMatch(/Wrens &amp; rain[^]*The heron is back/);
  expect(home).toMatch(/<link rel="stylesheet"[^>]* href="\/assets\/[^"]+\.css">/);
  expect(read('posts/heron.html')).toContain('{{ not a template }}');
  expect(read('404.html')).toContain('Page not found');
});

it('lists the pages for search engines and feed readers', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  expect(urls).toEqual([
    'https://example.com/about.html',
    'https://example.com/',
    'https://example.com/posts/heron.html',
    'https://example.com/posts/wren.html',
  ]);
  const titles = [...read('rss.xml').matchAll(/<title>(.*?)<\/title>/g)].map(([, title]) => title);
  expect(titles).toEqual(['Field notes', 'Wrens &amp; rain', 'The heron is back']);
});
