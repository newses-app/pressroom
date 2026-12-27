import path from 'node:path';
import { NOT_FOUND_PAGE } from '../shared/page.ts';

export interface RouteOptions {
  indexFile: string;
  /** Serves pages without `.html`. */
  cleanUrls?: boolean | undefined;
  /** The path to serve a file as, when it isn't its own. */
  rewrite?: ((filePath: string) => string) | undefined;
}

/**
 * The URL a Markdown file is served at: index files as their folder, any other as `.html`, or
 * without it for clean URLs.
 */
export function toUrl(filePath: string, options: RouteOptions): string {
  const { indexFile, cleanUrls, rewrite } = options;
  const served = rewrite?.(filePath) ?? filePath;
  // Hosts look for this file by its name.
  if (served === NOT_FOUND_PAGE.filePath) return NOT_FOUND_PAGE.url;
  const slash = served.lastIndexOf('/') + 1;
  const pathname =
    served.slice(slash) === indexFile
      ? served.slice(0, slash)
      : served.replace(/\.md$/, cleanUrls ? '' : '.html');
  // As browsers encode a path; `?` and `#` would otherwise end it.
  return '/' + encodeURI(pathname).replace(/[?#]/g, encodeURIComponent);
}

/** The file a build writes a page's HTML to, relative to its folder. */
export function toHtmlFile(url: string): string {
  const pathname = decodeURIComponent(url).slice(1);
  if (url.endsWith('/')) return pathname + 'index.html';
  return url.endsWith('.html') ? pathname : pathname + '.html';
}

/**
 * The page file that a link names by its path, relative to the linking file or to the source
 * folder (`/guide/install.md`), and what follows the path; `undefined` for any other link.
 */
export function parseFileLink(
  href: string,
  from: string,
): { filePath: string; suffix: string } | undefined {
  const [, link = '', suffix = ''] = /^([^?#]*)([^]*)$/.exec(href) ?? [];
  if (!link.endsWith('.md') || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(link)) return undefined;
  let decoded: string;
  try {
    decoded = decodeURIComponent(link);
  } catch {
    return undefined;
  }
  const folder = decoded.startsWith('/') ? '.' : path.posix.dirname(from);
  return { filePath: path.posix.join(folder, decoded.replace(/^\/+/, '')), suffix };
}
