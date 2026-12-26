import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMarkdown } from './markdown.ts';
import { listMarkdownFiles, loadPages, parseFrontmatter, toPage } from './pages.ts';

const md = createMarkdown();

describe('parseFrontmatter', () => {
  it('splits YAML frontmatter from the body', () => {
    const { frontmatter, content } = parseFrontmatter(
      '---\ntitle: Hi\nid: 7832\ntags:\n- a\n---\n\n# Body\n',
    );
    expect(frontmatter).toEqual({ title: 'Hi', id: 7832, tags: ['a'] });
    expect(content).toBe('\n# Body\n');
  });

  it('keeps dates as the text they are written as', () => {
    const date = (text: string) =>
      parseFrontmatter(`---\ndate: ${text}\n---\n`).frontmatter['date'];
    expect(date('2016-01-13 12:16:39 -0500')).toBe('2016-01-13 12:16:39 -0500');
    expect(date('2025-09-29')).toBe('2025-09-29');
  });

  it('takes a page without frontmatter, or with an empty one', () => {
    expect(parseFrontmatter('# Only body')).toEqual({ frontmatter: {}, content: '# Only body' });
    expect(parseFrontmatter('---\n---\nBody\n\n---\n')).toEqual({
      frontmatter: {},
      content: 'Body\n\n---\n',
    });
  });

  it('ends at a line of its own, and reads Windows line ends', () => {
    expect(parseFrontmatter('---\r\ntitle: a---\r\n---\r\nBody')).toEqual({
      frontmatter: { title: 'a---' },
      content: 'Body',
    });
  });

  it('refuses frontmatter that has no keys', () => {
    expect(() => parseFrontmatter('---\n- a\n---\n')).toThrow('key: value');
  });
});

describe('toPage', () => {
  const options = { indexFile: 'index.md', md };

  it('makes the index entry', () => {
    expect(toPage('a/index.md', '---\ntitle: A\ndescription: About A\n---\n# B', options)).toEqual({
      url: '/a/',
      filePath: 'a/index.md',
      title: 'A',
      description: 'About A',
      frontmatter: { title: 'A', description: 'About A' },
    });
  });

  it('takes the title from the first heading when the frontmatter has none', () => {
    const title = (text: string) => toPage('a.md', text, options).title;
    expect(title('## Before\n\n# **Install** `it`\n\n# Again')).toBe('Install it');
    expect(title('No heading')).toBe('');
    expect(title('---\ntitle: 2024\n---\n# Other')).toBe('2024');
  });

  it('names the file whose frontmatter it cannot read', () => {
    expect(() => toPage('a/b.md', '---\ntitle: "x\n---\n', options)).toThrow('a/b.md: ');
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
    const pages = await loadPages({ srcDir, indexFile: 'index.md', exclude: ['plans/**'], md });
    expect(pages.map((page) => page.url)).toEqual(['/a/nested/page.html', '/b/', '/']);
    expect(pages[2]).toMatchObject({ title: 'Home', frontmatter: { layout: 'home' } });
    expect(pages.every((page) => (page.lastUpdated ?? 0) > 0)).toBe(true);
  });
});
