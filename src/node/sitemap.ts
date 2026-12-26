import { NOT_FOUND_PAGE, type Page } from '../shared/page.ts';
import { element, xmlHeader } from './xml.ts';

export interface SitemapItem {
  /** A path on the site, or a whole URL. */
  url: string;
  /** An ISO 8601 date. */
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
}

export interface SitemapOptions {
  /** Changes the list, such as to add what isn't a page of the site. */
  items?: (items: SitemapItem[]) => SitemapItem[];
  /** The URL of an XSL stylesheet, which browsers show the file with. */
  stylesheet?: string;
}

export function renderSitemap(
  pages: Page[],
  siteUrl: string,
  { items = (list) => list, stylesheet }: SitemapOptions = {},
): string {
  const listed = pages
    .filter((page) => page.url !== NOT_FOUND_PAGE.url)
    .map(({ url, lastUpdated }): SitemapItem => {
      return lastUpdated ? { url, lastmod: new Date(lastUpdated).toISOString() } : { url };
    });
  const urls = items(listed).map(
    (item) =>
      '  <url>' +
      element('loc', new URL(item.url, siteUrl).href) +
      element('lastmod', item.lastmod) +
      element('changefreq', item.changefreq) +
      '</url>\n',
  );
  return (
    xmlHeader(stylesheet) +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`
  );
}
