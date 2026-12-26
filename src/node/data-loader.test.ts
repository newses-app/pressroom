import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { isDataLoader, openLoader } from './data-loader.ts';

describe('isDataLoader', () => {
  it('goes by the name, outside of dependencies', () => {
    for (const id of ['/a/posts.data.ts', '/a/posts.data.mjs', '/a/posts.data.js']) {
      expect(isDataLoader(id), id).toBe(true);
    }
    for (const id of [
      '/a/data.ts',
      '/a/x.data.json',
      '/node_modules/a/x.data.js',
      '/x.data.ts?raw',
    ]) {
      expect(isDataLoader(id), id).toBe(false);
    }
  });
});

describe('openLoader', () => {
  let folder: string;
  afterEach(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });
  function write(files: Record<string, string>) {
    // Glob characters in the site's own path mean nothing.
    folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pressroom-(data)-')));
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      fs.writeFileSync(path.join(folder, file), text);
    }
    return (file: string) => path.posix.join(folder, file);
  }

  it('gives load() the files it watches, and knows what changes the data', async () => {
    const at = write({
      'data/b.json': '',
      'data/a.json': '',
      'data/c.txt': '',
      'lib/name.ts': `export const name = (file: string): string => file.split('/').pop()!;`,
      'theme/files.data.ts': `
        import { name } from '../lib/name.ts';
        export default {
          watch: ['../data/*.json', './files.txt'],
          load: async (files: string[]) => ({ names: files.map(name), url: import.meta.url }),
        };`,
    });
    const loader = await openLoader(at('theme/files.data.ts'));
    const url = `file://${at('theme/files.data.ts')}`;
    const data = JSON.stringify({ names: ['a.json', 'b.json'], url });
    expect(await loader.run()).toBe(`export const data = JSON.parse(${JSON.stringify(data)});\n`);

    for (const file of ['data/a.json', 'data/new.json', 'theme/files.txt', 'lib/name.ts']) {
      expect(loader.isWatched(at(file)), file).toBe(true);
    }
    for (const file of ['data/c.txt', 'data/deep/a.json', 'theme/other.txt']) {
      expect(loader.isWatched(at(file)), file).toBe(false);
    }
    expect(loader.roots).toEqual([at('data'), at('theme/files.txt'), at('lib/name.ts')]);
  });

  it('works without anything to watch', async () => {
    const at = write({ 'x.data.mjs': 'export default { load: () => undefined };' });
    const loader = await openLoader(at('x.data.mjs'));
    expect(loader.isWatched(at('x.txt'))).toBe(false);
    expect(await loader.run()).toBe('export const data = JSON.parse("null");\n');
  });

  it('says when a file has no loader', async () => {
    const at = write({ 'x.data.js': 'export const load = 1;' });
    await expect(openLoader(at('x.data.js'))).rejects.toThrow(
      'needs a default export with a load()',
    );
  });
});
