import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { describeDeadLinks, findDeadLinks, internalPaths } from './dead-links.ts';

describe('internalPaths', () => {
  it('collects the paths on the site, without query or hash', () => {
    const html =
      '<a href="/a/?s=x&amp;t=y">a</a><img src="/x%20y.jpg"><a href="#top">t</a><a href=\'../b.html\'>b</a>' +
      '<a href="https://example.com/b/">b</a><a href="//cdn.example.com/c">c</a><a href="mailto:a@b.c">m</a>' +
      '<a data-href="/no" href="/it&#39;s">i</a>';
    expect([...internalPaths(html, '/guide/page.html')]).toEqual([
      '/a/',
      '/x y.jpg',
      '/guide/page.html',
      '/b.html',
      "/it's",
    ]);
  });

  it('keeps malformed URLs, to report them', () => {
    expect([...internalPaths('<a href="http://">a</a><a href="/%zz">b</a>', '/')]).toEqual([
      'http://',
      '/%zz',
    ]);
  });
});

describe('findDeadLinks', () => {
  let outDir: string;
  beforeAll(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pressroom-links-'));
    fs.mkdirSync(path.join(outDir, 'a'));
    for (const file of ['a/index.html', 'about.html', 'x.jpg']) {
      fs.writeFileSync(path.join(outDir, file), '');
    }
  });
  afterAll(() => {
    fs.rmSync(outDir, { recursive: true, force: true });
  });
  const find = (html: string, ignore?: (string | RegExp)[]) =>
    [...findDeadLinks([{ url: '/a/', html }], { outDir, ignore }).keys()].sort();

  it('accepts pages, with or without their extension, and files', () => {
    const links = ['/a/', './', '/about.html', '/about', '/x.jpg'];
    expect(find(links.map((link) => `<a href="${link}">l</a>`).join(''))).toEqual([]);
  });

  it('reports missing pages and files, and folders without their slash', () => {
    const html = '<a href="/gone/">m</a><a href="/a">a</a><img src="gone.jpg">';
    expect(find(html)).toEqual(['/a', '/a/gone.jpg', '/gone/']);
  });

  it('leaves what the site ignores', () => {
    const html = '<a href="/app">a</a><a href="/app/x">x</a><a href="/files/1.zip">z</a>';
    expect(find(html, ['/app', /^\/files\//])).toEqual(['/app/x']);
  });

  it('lists each link once, with the pages that have it', () => {
    const html = '<a href="/gone">g</a>';
    const pages = ['/1', '/2', '/3', '/4', '/5'].map((url) => ({ url, html }));
    expect(describeDeadLinks(findDeadLinks(pages, { outDir }))).toBe(
      'Dead links:\n  /gone on /1, /2, /3 and 2 more',
    );
  });
});
