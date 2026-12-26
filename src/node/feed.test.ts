import { describe, expect, it } from 'vitest';
import type { Page } from '../shared/page.ts';
import { renderFeed } from './feed.ts';

const site = { title: 'Cats & dogs', description: 'All of them', url: 'https://example.com' };
const post = (name: string, date?: string | number): Page => ({
  url: `/${name}/`,
  filePath: `${name}/index.md`,
  title: name,
  description: `About <${name}>`,
  frontmatter: date === undefined ? {} : { date },
});
const titles = (xml: string) =>
  [...xml.matchAll(/<title>(.*?)<\/title>/g)].map(([, title]) => title).slice(1);

describe('renderFeed', () => {
  it('has the pages with a date, newest first', () => {
    const pages = [post('old', '2015-01-01'), post('none'), post('new', '2020-01-01 10:00 -0500')];
    const xml = renderFeed(pages, site);
    expect(titles(xml)).toEqual(['new', 'old']);
    expect(xml).toContain('<title>Cats &amp; dogs</title>');
    expect(xml).toContain('<atom:link href="https://example.com/rss.xml" rel="self"');
    expect(xml).toContain('<link>https://example.com/new/</link>');
    expect(xml).toContain('<description>About &lt;new&gt;</description>');
    expect(xml).toContain('<guid isPermaLink="true">https://example.com/new/</guid>');
    expect(xml).toContain('<pubDate>Wed, 01 Jan 2020 15:00:00 GMT</pubDate>');
    expect(titles(renderFeed(pages, site, { maxItems: 1 }))).toEqual(['new']);
  });

  it('takes the items the site makes of its pages', () => {
    const xml = renderFeed([post('a'), post('b')], site, {
      title: 'News',
      file: 'news.xml',
      stylesheet: '/rss.xsl',
      item: (page) =>
        page.title === 'a'
          ? {
              date: new Date(0),
              title: 'A!',
              author: 'Cat <cat@example.com>',
              image: '/a.jpg',
              thumbnail: 'https://cdn.example.com/a.jpg?w=1&h=2',
            }
          : undefined,
    });
    expect(titles(xml)).toEqual(['A!']);
    expect(xml).toContain('<title>News</title>');
    expect(xml).toContain('href="https://example.com/news.xml"');
    expect(xml).toContain('<?xml-stylesheet type="text/xsl" href="/rss.xsl"?>');
    expect(xml).toContain('<author>Cat &lt;cat@example.com&gt;</author>');
    expect(xml).toContain('<media:content url="https://example.com/a.jpg" medium="image"/>');
    expect(xml).toContain('<media:thumbnail url="https://cdn.example.com/a.jpg?w=1&amp;h=2"/>');
  });

  it('names the page whose date is wrong', () => {
    expect(() => renderFeed([post('a', 'soon')], site)).toThrow('a/index.md: "soon" isn\'t a date');
  });
});
