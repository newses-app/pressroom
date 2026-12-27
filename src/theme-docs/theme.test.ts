import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildSite } from '../node/build.ts';
import { createSite } from '../node/site.fixture.ts';

const cleanups: (() => void)[] = [];
let read: (file: string) => string;

afterAll(() => {
  for (const cleanup of cleanups) cleanup();
});

beforeAll(async () => {
  const { root, config } = createSite((cleanup) => cleanups.push(cleanup), {
    'theme.ts': `
      import { Badge, Button, docsTheme } from '@newses/pressroom/theme-docs';
      const link = (text, link) => ({ text, link });
      export default {
        ...docsTheme({
          logo: '/logo.svg',
          nav: [{ ...link('Guide', '/guide/install'), activeMatch: /^\\/guide\\// }],
          sidebar: {
            '/guide/': [
              { text: 'Start', items: [link('Install', '/guide/install'), link('Use', '/guide/use')] },
              { ...link('Records', '/guide/records/'), collapsed: true, items: [link('One', '/guide/records/1')] },
            ],
          },
          socialLinks: [{ icon: 'github', link: 'https://github.com/example' }],
          editLink: (page) => page.filePath.includes('records') ? undefined : 'https://example.com/edit/' + page.filePath,
          lastUpdated: (page) => !page.filePath.includes('records'),
          footer: 'The end',
          notFound: { links: [link('Install it', '/guide/install')] },
          labels: { next: 'Volgende' },
        }),
        enhanceApp: ({ app }) => void app.component('Badge', Badge).component('Button', Button),
      };`,
    'public/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'pages/index.md': [
      '---',
      'layout: home',
      'hero:',
      '  text: All of it',
      '  actions: [{ text: Start, link: /guide/install }]',
      'features:',
      '  - { title: Small, details: Not big, link: "https://example.com/", linkText: How }',
      '---',
      '## More',
    ].join('\n'),
    'pages/guide/install.md':
      '# Install\n\n## On *Linux*\n\n### Details\n\n## Elsewhere\n\n<Badge type="warning">Beta</Badge> <Button href="/" theme="alt">Home</Button>\n',
    'pages/guide/use.md': '---\neditLink: false\nlastUpdated: false\nnext: false\n---\n\n# Use\n',
    'pages/guide/records/index.md': '# Records\n',
    'pages/guide/records/1.md': '# One\n',
  });
  await buildSite(() => config({ search: true }));
  read = (file) => fs.readFileSync(path.join(root, 'dist', file), 'utf8');
});

/** An element's HTML without what only styles and hydration need. */
function part(file: string, pattern: RegExp): string {
  const [html = ''] = pattern.exec(read(file)) ?? [];
  return html.replace(/ (?:class|data-v-\w+)="[^"]*"| data-v-\w+|<!--.*?-->/g, '');
}

describe('a page', () => {
  it('has a header that marks the section, and landmarks of each kind', () => {
    const html = read('guide/use.html');
    expect(part('guide/use.html', /<header[^]*?<\/header>/)).toContain(
      '<a href="/guide/install" aria-current="true">Guide</a>',
    );
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toMatch(/<a class="pr-skip" href="#pr-content">[^]*<main id="pr-content"/);
    expect(part('guide/use.html', /<footer class="pr-footer[^]*?<\/footer>/)).toBe(
      '<footer>The end</footer>',
    );
  });

  it('has a search in its header, closed', () => {
    const header = part('guide/use.html', /<header[^]*?<\/header>/);
    expect(header).toMatch(/<button type="button">.*?<span>Search<\/span>/);
    expect(header).toMatch(/<dialog aria-label="Search">.*<input[^>]* role="combobox"/);
  });

  it('has a sidebar, open at the page', () => {
    expect(part('guide/use.html', /<details[^]*?<\/details>/)).toMatch(/^<details>/);
    expect(read('guide/use.html')).toMatch(/<a href="\/guide\/use" aria-current="page"[^>]*>Use</);
    const group = part('guide/records/1.html', /<details[^]*?<\/details>/);
    expect(group).toMatch(/^<details open>.*<a href="\/guide\/records\/1" aria-current="page">One/);
  });

  it('has an outline of its sections', () => {
    expect(part('guide/install.html', /<nav[^>]*aria-label="On this page"[^]*?<\/nav>/)).toContain(
      '<ul><li><a href="#on-linux">On Linux</a></li><li><a href="#elsewhere">Elsewhere</a></li></ul>',
    );
    expect(read('guide/use.html')).not.toContain('On this page');
  });

  it('ends with where to edit it, its date, and its neighbours', () => {
    const footer = part('guide/install.html', /<footer[^]*?<\/footer>/);
    expect(footer).toContain('href="https://example.com/edit/guide/install.md"');
    // In the site's language.
    expect(footer).toMatch(/<time datetime="[^"]+" data-allow-mismatch="text">\d+ [a-z]+ \d{4}</);
    expect(footer).toMatch(/rel="next"[^>]*><span>Volgende<\/span> Use/);
    expect(footer).not.toContain('rel="prev"');
  });

  it("leaves out the parts that its frontmatter or the theme's functions turn off", () => {
    const footer = part('guide/use.html', /<footer[^]*?<\/footer>/);
    expect(footer).toContain('rel="prev"');
    expect(footer).not.toMatch(/rel="next"|<time|\/edit\//);
    expect(part('guide/records/1.html', /<footer[^]*?<\/footer>/)).not.toMatch(/<time|\/edit\//);
  });

  it('can show badges and buttons', () => {
    expect(read('guide/install.html')).toMatch(/<span class="pr-badge warning"[^>]*>.*?Beta/);
    expect(read('guide/install.html')).toMatch(/<a class="pr-button alt" href="\/"[^>]*>.*?Home/);
  });
});

it('sets the appearance in the head, with one script for every page', () => {
  const scripts = ['index.html', 'guide/use.html', '404.html'].map(
    (file) => /<script data-head>[^]*?<\/script>/.exec(read(file))?.[0],
  );
  expect(scripts[0]).toContain("classList.toggle('dark'");
  expect(new Set(scripts).size).toBe(1);
});

it('has a home page made from its frontmatter and text', () => {
  expect(part('index.html', /<h1[^]*?<\/h1>/)).toBe('<h1><span>Site</span> All of it</h1>');
  expect(part('index.html', /<li><h2[^]*?<\/li>|<li[^>]*><h2[^]*?<\/li>/)).toBe(
    '<li><h2>Small</h2><p>Not big</p>' +
      '<a href="https://example.com/" target="_blank" rel="noreferrer">How</a></li>',
  );
  expect(read('index.html')).toMatch(/<div class="pr-doc"[^>]*>[^]*id="more"/);
  expect(read('index.html')).not.toContain('Pages in this section');
});

it('has a 404 page with ways on', () => {
  expect(part('404.html', /<main[^]*<\/main>/)).toMatch(
    /<h1>Page not found<\/h1>.*<a href="\/guide\/install">Install it<\/a>/,
  );
});
