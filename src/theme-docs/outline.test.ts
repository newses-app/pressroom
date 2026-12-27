import { expect, it } from 'vitest';
import { headingAt } from './outline.ts';

it('is in the section whose heading was last to pass the line', () => {
  expect(headingAt([-500, 90, 700], 100, false)).toBe(1);
  expect(headingAt([300, 700], 100, false)).toBe(-1);
});

it('is in the last section at the end of the page', () => {
  expect(headingAt([-500, 300, 700], 100, true)).toBe(2);
});
