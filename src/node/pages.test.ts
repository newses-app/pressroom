import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMarkdown } from './markdown.ts';
import { listMarkdownFiles, loadPages, type PageSource, readPage } from './pages.ts';

const md = createMarkdown();

describe('readPage', () => {
  const source: PageSource = { srcDir: '/site', indexFile: 'index.md', exclude: ['drafts/**'], md };
  const toPage = (filePath: string, text: string) => readPage(filePath, text, source).page;

  it('makes the index entry', () => {
    expect(toPage('a/index.md', '---\ntitle: A\ndescription: About A\n---\n# B')).toEqual({
      url: '/a/',
      filePath: 'a/index.md',
      title: 'A',
      description: 'About A',
      frontmatter: { title: 'A', description: 'About A' },
    });
  });

  it('takes the title from the first heading when the frontmatter has none', () => {
    const title = (text: string) => toPage('a.md', text).title;
    expect(title('## Before\n\n# **Install** `it`\n\n# Again')).toBe('Install it');
    expect(title('No heading')).toBe('');
    expect(title('---\ntitle: 2024\n---\n# Other')).toBe('2024');
  });

  it('names the file whose frontmatter it cannot read', () => {
    expect(() => toPage('a/b.md', '---\ntitle: "x\n---\n')).toThrow('a/b.md: ');
  });

  it('has its links to page files lead to the pages', () => {
    const html = (text: string, options: Partial<PageSource> = {}) => {
      const { markdown } = readPage('guide/index.md', text, { ...source, ...options });
      return md.renderer.render(markdown.tokens, md.options, markdown.env);
    };
    expect(html('[a](./install.md#run) [b](../about.md) [c](/guide/index.md?x)')).toBe(
      '<p><a href="/guide/install.html#run">a</a> <a href="/about.html">b</a> <a href="/guide/?x">c</a></p>\n',
    );
    expect(html('[a](a%20b.md)', { cleanUrls: true })).toContain('href="/guide/a%20b"');
    expect(
      html('[a](../docs/a.md)', { rewrite: (file) => file.replace('docs/', 'guide/') }),
    ).toContain('href="/guide/a.html"');
  });

  it('leaves links to other sites, and to Markdown that is no page', () => {
    const { markdown } = readPage(
      'index.md',
      '[a](https://example.com/a.md) [b](drafts/b.md) [c](../c.md) [d](#d.md)',
      source,
    );
    const html = md.renderer.render(markdown.tokens, md.options, markdown.env);
    expect([...html.matchAll(/href="(.*?)"/g)].map(([, href]) => href)).toEqual([
      'https://example.com/a.md',
      'drafts/b.md',
      '../c.md',
      '#d.md',
    ]);
  });
});

describe('listMarkdownFiles and loadPages', () => {
  let srcDir: string;

  beforeAll(() => {
    srcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pressroom-pages-'));
    const files = {
      'index.md': '---\nlayout: home\n---\n# Home',
      'b/index.md': '# B',
      'a/nested/page.md': '# Nested',
      'a/notes.txt': 'ignored',
      'plans/secret.md': 'ignored',
      '.cache/index.md': 'ignored',
      'node_modules/x/README.md': 'ignored',
    };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(srcDir, file)), { recursive: true });
      fs.writeFileSync(path.join(srcDir, file), text);
    }
  });
  afterAll(() => {
    fs.rmSync(srcDir, { recursive: true, force: true });
  });

  it('lists Markdown files sorted, without hidden, excluded, and package folders', () => {
    expect(listMarkdownFiles({ srcDir, exclude: ['plans/**'] })).toEqual([
      'a/nested/page.md',
      'b/index.md',
      'index.md',
    ]);
    expect(listMarkdownFiles({ srcDir, exclude: [] })).toContain('plans/secret.md');
  });

  it('dates pages by their files outside a git checkout', async () => {
    const entries = await loadPages({
      srcDir,
      indexFile: 'index.md',
      exclude: ['plans/**'],
      md,
    });
    const pages = entries.map((entry) => entry.page);
    expect(pages.map((page) => page.url)).toEqual(['/a/nested/page.html', '/b/', '/']);
    expect(pages[2]).toMatchObject({ title: 'Home', frontmatter: { layout: 'home' } });
    expect(pages.every((page) => (page.lastUpdated ?? 0) > 0)).toBe(true);
  });

  it('refuses two pages at one URL', async () => {
    const rewrite = (file: string) => (file === 'index.md' ? 'b/index.md' : file);
    const source = { srcDir, indexFile: 'index.md', exclude: [], md, rewrite };
    await expect(loadPages(source)).rejects.toThrow(
      'b/index.md and index.md are both served at /b/',
    );
  });
});
