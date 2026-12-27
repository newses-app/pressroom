import { expect, it } from 'vitest';
import { highlight, move } from './search.ts';

it('marks the words of a title that matched, whatever their case', () => {
  const parts = highlight('Installing `Newses`, on Linux', ['installing', 'linux', 'new']);
  expect(parts.map(({ text }) => text).join('')).toBe('Installing `Newses`, on Linux');
  expect(parts.filter(({ isMatch }) => isMatch).map(({ text }) => text)).toEqual([
    'Installing',
    'Linux',
  ]);
});

it('goes round the list of results', () => {
  expect([move(0, 1, 3), move(2, 1, 3), move(0, -1, 3), move(0, 1, 0)]).toEqual([1, 0, 2, 0]);
});
