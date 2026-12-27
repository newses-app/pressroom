import { expect, it } from 'vitest';
import { parseFileLink, toHtmlFile, toUrl as url } from './routes.ts';

const toUrl = (filePath: string, indexFile: string) => url(filePath, { indexFile });

it('serves the index file as its folder', () => {
  expect(toUrl('index.md', 'index.md')).toBe('/');
  expect(toUrl('guide/index.md', 'index.md')).toBe('/guide/');
  expect(toUrl('guide/advice/README.md', 'README.md')).toBe('/guide/advice/');
});

it('serves other files as .html', () => {
  expect(toUrl('about/team.md', 'index.md')).toBe('/about/team.html');
  expect(toUrl('README.md', 'index.md')).toBe('/README.html');
  expect(toUrl('my-index.md', 'index.md')).toBe('/my-index.html');
});

it('encodes a path as browsers do', () => {
  expect(toUrl('café/a b.md', 'index.md')).toBe('/caf%C3%A9/a%20b.html');
  expect(toUrl('why?/c#.md', 'index.md')).toBe('/why%3F/c%23.html');
});

it('leaves .html out of clean URLs, except for the 404 page that hosts look for', () => {
  const clean = (filePath: string) => url(filePath, { indexFile: 'index.md', cleanUrls: true });
  expect(clean('guide/install.md')).toBe('/guide/install');
  expect(clean('guide/index.md')).toBe('/guide/');
  expect(clean('404.md')).toBe('/404.html');
});

it('serves a file as the path it is rewritten to', () => {
  const rewrite = (filePath: string) => filePath.replace(/^app\/docs\//, 'contributing/');
  const options = { indexFile: 'index.md', rewrite };
  expect(url('app/docs/adr/0001.md', options)).toBe('/contributing/adr/0001.html');
  expect(url('app/docs/index.md', options)).toBe('/contributing/');
  expect(url('guide.md', options)).toBe('/guide.html');
});

it('writes every page as an HTML file', () => {
  expect(['/', '/a%20b/', '/a/b', '/a/b.html', '/v1.2'].map(toHtmlFile)).toEqual([
    'index.html',
    'a b/index.html',
    'a/b.html',
    'a/b.html',
    'v1.2.html',
  ]);
});

it('reads the file and the rest of a link to Markdown', () => {
  expect(parseFileLink('./b%20c.md?x#y', 'a/index.md')).toEqual({
    filePath: 'a/b c.md',
    suffix: '?x#y',
  });
  expect(parseFileLink('/b.md', 'a/index.md')).toEqual({ filePath: 'b.md', suffix: '' });
  for (const link of ['/b', '#b.md', 'https://example.com/b.md', '//b.md', '%E0.md']) {
    expect(parseFileLink(link, 'a.md'), link).toBeUndefined();
  }
});
