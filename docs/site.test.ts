import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

// What `pnpm test:sites` checks once it has built the site with the package's own build.

const read = (file: string) =>
  fs.readFileSync(path.join(import.meta.dirname, 'dist', file), 'utf8');

it("shows its pages in the docs theme, with the theme's styles", () => {
  for (const file of ['index.html', 'guide/docs-theme.html', '404.html']) {
    expect(read(file)).toMatch(/<header [^]*<main [^]*<footer class="pr-footer"/);
    const [, styles = ''] = /<link rel="stylesheet"[^>]* href="\/([^"]+)"/.exec(read(file)) ?? [];
    // Those of the stylesheets, and those of the components.
    expect(read(styles)).toMatch(/--pr-bg:[^]*\.pr-badge/);
  }
});

it('has the decision records, in a sidebar made from their files', () => {
  const records = fs.readdirSync(path.join(import.meta.dirname, 'adr'));
  const [first = ''] = records;
  const page = read(`adr/${first.replace('.md', '.html')}`);
  for (const file of records) expect(page).toContain(`href="/adr/${file.replace('.md', '')}"`);
});

it('has a search, whose index no page loads by itself', () => {
  expect(read('index.html')).toContain('aria-label="Search"');
  const scripts = fs
    .readdirSync(path.join(import.meta.dirname, 'dist/assets'))
    .filter((file) => file.endsWith('.js') && read(`assets/${file}`).includes('documentIds'));
  expect(scripts).toHaveLength(1);
  expect(read('index.html')).not.toContain(scripts[0]);
});
