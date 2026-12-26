import { describe, expect, it } from 'vitest';
import type { Page } from '../shared/page.ts';
import { renderSitemap } from './sitemap.ts';

const page = (url: string, lastUpdated?: number): Page => ({
  url,
  filePath: '',
  title: '',
  description: '',
  frontmatter: {},
  ...(lastUpdated && { lastUpdated }),
});

describe('renderSitemap', () => {
  const pages = [page('/'), page('/a&b/', Date.parse('2025-04-10T01:31:51Z')), page('/404.html')];

  it('lists the pages, without the 404 page', () => {
    expect(renderSitemap(pages, 'https://example.com')).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        '  <url><loc>https://example.com/</loc></url>\n' +
        '  <url><loc>https://example.com/a&amp;b/</loc><lastmod>2025-04-10T01:31:51.000Z</lastmod></url>\n' +
        '</urlset>\n',
    );
  });

  it('takes the site’s changes to the list, and its stylesheet', () => {
    const xml = renderSitemap(pages, 'https://example.com', {
      items: (items) => [...items.slice(0, 1), { url: '/app.html', changefreq: 'daily' }],
      stylesheet: '/sitemap.xsl',
    });
    expect(xml).toContain('?>\n<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>\n<urlset');
    expect(xml).toContain(
      '<loc>https://example.com/app.html</loc><changefreq>daily</changefreq></url>',
    );
    expect(xml).not.toContain('a&amp;b');
  });
});
