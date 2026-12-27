import { describe, expect, it } from 'vitest';
import { currentState, hasCurrent, isCurrent, neighbours, sidebarFor, targetOf } from './links.ts';

const link = (path: string) => ({ text: `To ${path}`, link: path });

describe('isCurrent', () => {
  it('knows a page by any link to it', () => {
    expect(isCurrent('/guide/install', '/guide/install.html')).toBe(true);
    expect(isCurrent('/guide/install.html#linux', '/guide/install')).toBe(true);
    expect(isCurrent('/café', '/caf%C3%A9.html')).toBe(true);
    expect(isCurrent('/guide/', '/guide/install.html')).toBe(false);
  });

  it('is never a page of another site', () => {
    expect(isCurrent('https://example.com/', '/')).toBe(false);
  });
});

it('marks a link as the page or its section', () => {
  const guide = { ...link('/guide/install'), activeMatch: /^\/guide\// };
  expect(currentState(guide, '/guide/install.html')).toBe('page');
  expect(currentState(guide, '/guide/other.html')).toBe('true');
  expect(currentState(guide, '/')).toBeUndefined();
  expect(currentState(link('/guide/'), '/guide/other.html')).toBeUndefined();
});

it('opens only links to other sites in a new tab', () => {
  expect(targetOf('/guide/')).toEqual({});
  expect(targetOf('https://example.com')).toEqual({ target: '_blank', rel: 'noreferrer' });
});

describe('sidebarFor', () => {
  const all = [{ text: 'All', items: [] }];
  const guide = [{ text: 'Guide', items: [] }];

  it("takes the longest start of the page's URL", () => {
    expect(sidebarFor({ '/': all, '/guide/': guide }, '/guide/x')).toBe(guide);
    expect(sidebarFor({ '/': all, '/guide/': guide }, '/about')).toBe(all);
  });

  it('has nothing for other pages', () => {
    expect(sidebarFor({ '/guide/': guide }, '/about')).toEqual([]);
    expect(sidebarFor(undefined, '/')).toEqual([]);
  });
});

describe('in a sidebar', () => {
  const groups = [
    { text: 'Start', items: [link('/a'), link('/b#part'), link('https://example.com')] },
    { text: 'Records', link: '/records/', items: [link('/a'), link('/records/1')] },
  ];

  it('goes through its pages once, in order, with those of the group titles', () => {
    expect(neighbours(groups, '/a.html')).toEqual({ previous: undefined, next: link('/b#part') });
    expect(neighbours(groups, '/b')).toEqual({
      previous: link('/a'),
      next: { text: 'Records', link: '/records/' },
    });
    expect(neighbours(groups, '/records/1').next).toBeUndefined();
    expect(neighbours(groups, '/elsewhere')).toEqual({});
  });

  it("finds the group of a page, by the group's own link too", () => {
    expect(groups.map((group) => hasCurrent(group, '/records/'))).toEqual([false, true]);
    expect(groups.map((group) => hasCurrent(group, '/records/1'))).toEqual([false, true]);
    expect(groups.map((group) => hasCurrent(group, '/b'))).toEqual([true, false]);
  });
});
