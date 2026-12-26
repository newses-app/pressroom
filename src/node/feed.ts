import type { Page, Site } from '../shared/page.ts';
import { SiteError } from './errors.ts';
import { element, escapeXml, xmlHeader } from './xml.ts';

export interface FeedItem {
  /** When the item was published: a `Date`, or what `new Date()` takes. */
  date: Date | string | number;
  /** Defaults to the page's title. */
  title?: string;
  /** Defaults to the page's description. */
  description?: string;
  /** Defaults to the page's URL. */
  url?: string;
  /** An email address, with or without a name. */
  author?: string;
  /** The URL of an image, on the site or elsewhere. */
  image?: string;
  /** The URL of a smaller image. */
  thumbnail?: string;
}

export interface FeedOptions {
  /** The file to write, relative to the build's folder. Defaults to `rss.xml`. */
  file?: string;
  /** Defaults to the site's title. */
  title?: string;
  /** Defaults to the site's description. */
  description?: string;
  /** How many of the newest items to keep. Defaults to 20. */
  maxItems?: number;
  /**
   * A page's item, or `undefined` to leave the page out. By default, the pages with a `date` in
   * their frontmatter are in the feed.
   */
  item?: (page: Page) => FeedItem | undefined;
  /** The URL of an XSL stylesheet, which browsers show the feed with. */
  stylesheet?: string;
}

const datedPage = ({ frontmatter }: Page): FeedItem | undefined => {
  const date = frontmatter['date'];
  return typeof date === 'string' || typeof date === 'number' ? { date } : undefined;
};

export function feedFile({ file = 'rss.xml' }: FeedOptions): string {
  return file;
}

/** An RSS 2.0 feed, newest item first. */
export function renderFeed(
  pages: Page[],
  site: Site & { url: string },
  options: FeedOptions = {},
): string {
  const { item: toItem = datedPage, maxItems = 20, stylesheet } = options;
  const absolute = (url: string) => new URL(url, site.url).href;
  const media = (name: string, url: string | undefined, attrs = '') =>
    url ? `<media:${name} url="${escapeXml(absolute(url))}"${attrs}/>` : '';

  const items = pages
    .flatMap((page) => {
      const item = toItem(page);
      if (!item) return [];
      const date = new Date(item.date);
      if (Number.isNaN(date.getTime())) {
        throw new SiteError(`${page.filePath}: "${String(item.date)}" isn't a date`);
      }
      return [{ ...item, page, date }];
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, maxItems)
    .map(({ page, date, ...item }) => {
      const url = absolute(item.url ?? page.url);
      const parts = [
        element('title', item.title ?? page.title),
        element('link', url),
        element('description', item.description ?? page.description),
        element('author', item.author),
        `<guid isPermaLink="true">${escapeXml(url)}</guid>`,
        element('pubDate', date.toUTCString()),
        media('thumbnail', item.thumbnail),
        media('content', item.image, ' medium="image"'),
      ];
      return `    <item>\n${lines(parts, 6)}    </item>\n`;
    });

  const self = escapeXml(absolute(feedFile(options)));
  const channel = [
    element('title', options.title ?? site.title),
    element('link', absolute('/')),
    // RSS requires one.
    `<description>${escapeXml(options.description ?? site.description ?? '')}</description>`,
    `<atom:link href="${self}" rel="self" type="application/rss+xml"/>`,
  ];
  return (
    xmlHeader(stylesheet) +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">\n' +
    `  <channel>\n${lines(channel, 4)}${items.join('')}  </channel>\n</rss>\n`
  );
}

const lines = (parts: string[], indent: number) =>
  parts
    .filter(Boolean)
    .map((part) => ' '.repeat(indent) + part + '\n')
    .join('');
