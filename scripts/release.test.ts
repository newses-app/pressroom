import { describe, expect, it } from 'vitest';
import { distTag, releaseVersion } from './release.ts';

describe('releaseVersion', () => {
  it("takes package.json's version and its release candidates", () => {
    expect(releaseVersion('v0.2.0', '0.2.0')).toBe('0.2.0');
    expect(releaseVersion('v0.2.0-rc.1', '0.2.0')).toBe('0.2.0-rc.1');
    expect(releaseVersion('v0.2.0-rc.12', '0.2.0')).toBe('0.2.0-rc.12');
  });

  it.each(['v0.2.1', 'v0.2.1-rc.1', '0.2.0', 'v0.2.0-rc.0', 'v0.2.0-rc', 'v0.2.0-beta.1', 'v', ''])(
    'refuses %j',
    (tag) => {
      expect(() => releaseVersion(tag, '0.2.0')).toThrow(/is not package.json's version/);
    },
  );
});

describe('distTag', () => {
  it('keeps release candidates off latest', () => {
    expect(distTag('0.2.0')).toBe('latest');
    expect(distTag('0.2.0-rc.1')).toBe('next');
  });
});
