import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SiteError } from './errors.ts';
import { createMarkdown, parseMarkdown } from './markdown.ts';

describe('includes', () => {
  const md = createMarkdown();
  let root: string;
  let srcDir: string;

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'pressroom-includes-'));
    srcDir = path.join(root, 'pages');
    const files = {
      'README.md': '---\ntitle: Readme\n---\n## Readme\n',
      'pages/guide/install.md':
        '# Install\r\n\r\n<!-- #region steps -->\r\n1. Get it.\r\n2. Run it.\r\n<!-- #endregion steps -->\r\n\r\nMore\r\n',
      'pages/guide/nested.md': 'Nested:\n<!--@include: ./install.md#steps-->\n',
      'pages/loop.md': '<!--@include: ./guide/back.md-->\n',
      'pages/guide/back.md': '<!--@include: @/loop.md-->\n',
    };
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
  });
  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function read(text: string, file = 'index.md') {
    const parsed = parseMarkdown(md, text, { file: path.join(srcDir, file), srcDir });
    return {
      html: md.renderer.render(parsed.tokens, md.options, parsed.env),
      headings: parsed.headings.map((heading) => heading.id),
      includes: parsed.includes.map((included) => path.relative(root, included)),
    };
  }
  const steps = '<ol>\n<li>Get it.</li>\n<li>Run it.</li>\n</ol>\n';

  it('put a region where they stand', () => {
    const { html, includes } = read('Before\n<!--@include: @/guide/install.md#steps-->\nAfter\n');
    expect(html).toBe(`<p>Before</p>\n${steps}<p>After</p>\n`);
    expect(includes).toEqual(['pages/guide/install.md']);
  });

  it('put a whole file, without its frontmatter, and tell its headings from the page’s', () => {
    const { html, headings } = read('## Readme\n\n<!-- @include: ../README.md -->\n');
    expect(html).not.toContain('title:');
    expect(headings).toEqual(['readme', 'readme-1']);
  });

  it('read a file’s own from its folder', () => {
    const { html, includes } = read('<!--@include: ./guide/nested.md-->');
    expect(html).toBe(`<p>Nested:</p>\n${steps}`);
    expect(includes).toEqual(['pages/guide/nested.md', 'pages/guide/install.md']);
  });

  it('work in a list', () => {
    expect(read('- a\n\n  <!--@include: ./guide/install.md#steps-->\n').html).toBe(
      `<ul>\n<li>\n<p>a</p>\n${steps}</li>\n</ul>\n`,
    );
  });

  it('stay as they are in code', () => {
    const { html, includes } = read('```\n<!--@include: ./x.md-->\n```\n\n`<!--@include: x-->`\n');
    expect(html).toContain('<pre v-pre tabindex="0"><code>&lt;!--@include: ./x.md--&gt;');
    expect(html).toContain('<p><code v-pre>&lt;!--@include: x--&gt;</code></p>');
    expect(includes).toEqual([]);
  });

  it('are refused without the file or its region, and in a circle', () => {
    expect(() => read('<!--@include: ./x.md-->')).toThrow(SiteError);
    expect(() => read('<!--@include: ./x.md-->')).toThrow("includes ./x.md, which doesn't exist");
    expect(() => read('<!--@include: ./guide/install.md#x-->')).toThrow('has no region "x"');
    expect(() => read('<!--@include: ./guide/back.md-->', 'loop.md')).toThrow(
      'includes @/loop.md, which includes it',
    );
  });
});
