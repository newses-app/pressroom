import { expect, it } from 'vitest';
import { toUrl } from './routes.ts';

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
