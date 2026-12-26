import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseCommand, run } from './cli.ts';

describe('parseCommand', () => {
  it('turns options into those of a build', () => {
    expect(parseCommand(['build'])).toEqual({});
    expect(
      parseCommand(['build', 'site', '-c', 'blog.config.ts', '--outDir', 'out', '-m', 'qa']),
    ).toEqual({ root: 'site', configFile: 'blog.config.ts', mode: 'qa', outDir: 'out' });
  });
});

describe('run', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('explains itself, and refuses what it does not know', async () => {
    const log = vi.spyOn(console, 'log').mockReturnValue();
    const error = vi.spyOn(console, 'error').mockReturnValue();
    expect(await run(['--help'])).toBe(0);
    expect(log.mock.lastCall?.[0]).toContain('Usage: pressroom build');
    for (const args of [[], ['serve'], ['build', 'a', 'b'], ['build', '--nope']]) {
      expect(await run(args), args.join(' ')).toBe(2);
      expect(error.mock.lastCall?.[0]).toContain('Usage: pressroom build');
    }
  });
});
