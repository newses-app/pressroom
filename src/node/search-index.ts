import { createRequire } from 'node:module';
import path from 'node:path';
import type { MarkdownIt } from 'markdown-it';
import type MiniSearch from 'minisearch';
import { INDEX_OPTIONS, type SearchSection } from '../shared/search.ts';
import { SiteError } from './errors.ts';
import type { ParsedMarkdown } from './markdown.ts';

/** The site's own MiniSearch: the browser reads the index with that one, so it has to write it. */
export function loadMiniSearch(root: string): typeof MiniSearch {
  try {
    return createRequire(path.join(root, 'package.json'))('minisearch') as typeof MiniSearch;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND') throw error;
    throw new SiteError("The `search` option needs minisearch: add it to the site's dependencies");
  }
}

const CODE_OR_EXPRESSION_RE = /(<(?:pre|code) v-pre[^]*?<\/code>)|\{\{[^]*?\}\}/g;
const TAG_RE =
  /<!--[^]*?-->|<span class="lang">[^<]*<\/span>|<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };

/** The words in a page's HTML, without those that only its components know. */
function textOf(html: string): string {
  return html
    .replace(CODE_OR_EXPRESSION_RE, (_, code?: string) => code ?? ' ')
    .replace(TAG_RE, ' ')
    .replace(/&#?\w+;/g, (entity) => ENTITIES[entity] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A page's parts to search, by heading. `title` is for a page without one of level 1. */
export function toSections(
  md: MarkdownIt,
  { url, title }: { url: string; title: string },
  { tokens, headings, env }: Pick<ParsedMarkdown, 'tokens' | 'headings' | 'env'>,
): SearchSection[] {
  // As the page shows it, for what the site's own Markdown plugins make of it.
  const text = (start: number, end?: number) =>
    textOf(md.renderer.render(tokens.slice(start, end), md.options, env));
  const starts = tokens.flatMap((token, i) => (token.type === 'heading_open' ? [i] : []));

  const top: SearchSection = { id: url, title, titles: [], text: text(0, starts[0]) };
  const sections = [top];
  // The headings that the next one may be under.
  const above = [{ level: 0, section: top }];
  headings.forEach(({ level, id, text: heading }, i) => {
    // After the heading itself: its start, its text, and its end.
    const body = text((starts[i] ?? 0) + 3, starts[i + 1]);
    if (i === 0 && level === 1) {
      top.title = heading;
      top.text = `${top.text} ${body}`.trim();
      return;
    }
    while ((above.at(-1)?.level ?? 0) >= level) above.pop();
    const titles = above.map(({ section }) => section.title);
    const section = { id: `${url}#${id}`, title: heading, titles, text: body };
    sections.push(section);
    above.push({ level, section });
  });
  return sections;
}

/** The module with the index, which the browser loads once a reader searches. */
export function searchModule(Search: typeof MiniSearch, sections: SearchSection[]): string {
  const index = new Search<SearchSection>(INDEX_OPTIONS);
  index.addAll(sections);
  return (
    `export { default as MiniSearch } from 'minisearch';\n` +
    `export const index = ${JSON.stringify(JSON.stringify(index))};\n`
  );
}
