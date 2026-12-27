import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import MiniSearch from 'minisearch';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { SearchModule } from '../client/search.ts';
import { createMarkdown, parseMarkdown } from './markdown.ts';
import { loadMiniSearch, searchModule, toSections } from './search-index.ts';

const md = createMarkdown({
  config(md) {
    const { fence } = md.renderer.rules;
    md.renderer.rules['fence'] = (tokens, idx, ...rest) =>
      tokens[idx]?.info === 'chart'
        ? '<TheChart code="a > b" />'
        : (fence?.(tokens, idx, ...rest) ?? '');
  },
});
const sectionsOf = (text: string) =>
  toSections(
    md,
    { url: '/a', title: 'Front' },
    parseMarkdown(md, text, { file: '/src/a.md', srcDir: '/src' }),
  );

describe('toSections', () => {
  it('has a section for the page and for each heading, under those above it', () => {
    const text =
      'Lead.\n\n# Install\n\nRun it.\n\n### Deep\n\n## On Linux\n\nA\n\n### Debian\n\nB\n';
    expect(sectionsOf(text)).toEqual([
      { id: '/a', title: 'Install', titles: [], text: 'Lead. Run it.' },
      { id: '/a#deep', title: 'Deep', titles: ['Install'], text: '' },
      { id: '/a#on-linux', title: 'On Linux', titles: ['Install'], text: 'A' },
      { id: '/a#debian', title: 'Debian', titles: ['Install', 'On Linux'], text: 'B' },
    ]);
  });

  it('gives a page without a heading of its own its title', () => {
    expect(sectionsOf('Hi\n\n## More\n')).toEqual([
      { id: '/a', title: 'Front', titles: [], text: 'Hi' },
      { id: '/a#more', title: 'More', titles: ['Front'], text: '' },
    ]);
  });

  it('has the words a reader sees, and leaves markup and expressions out', () => {
    const text = [
      '*Use* `a < b` or `{{ b }}` & [this](/x "Tip").',
      '| One | Two |\n|---|---|\n| 1 | 2 |',
      '```yaml\nurl: "{{ host }}" <&>\n```',
      '<Badge\n  title="x > y">New</Badge> {{ count }}&nbsp;of them <!-- hidden -->',
      '```chart\nx\n```',
    ].join('\n\n');
    expect(sectionsOf(text)[0]?.text).toBe(
      'Use a < b or {{ b }} & this . One Two 1 2 url: "{{ host }}" <&> New of them',
    );
  });
});

it('writes an index that its MiniSearch can read back', async () => {
  const code = searchModule(MiniSearch, sectionsOf('# Install\n\nIt\'s "easy"\u2028.\n'));
  const url = import.meta.resolve('minisearch');
  const module = (await import(
    /* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code.replace(`'minisearch'`, `'${url}'`))}`
  )) as SearchModule;
  const index = MiniSearch.loadJSON(module.index, { fields: ['title', 'titles', 'text'] });
  expect(index.search('easy')).toMatchObject([{ id: '/a', title: 'Install' }]);
});

it('says when the site has no MiniSearch', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pressroom-'));
  onTestFinished(() => {
    fs.rmSync(root, { recursive: true });
  });
  expect(() => loadMiniSearch(root)).toThrow("add it to the site's dependencies");
  expect(loadMiniSearch(import.meta.dirname)).toBeTypeOf('function');
});
