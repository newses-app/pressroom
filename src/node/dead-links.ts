import fs from 'node:fs';
import path from 'node:path';

const LINK_RE = /\s(?:href|src)=(?:"([^"]*)"|'([^']*)')/g;
const ORIGIN = 'http://site.invalid';

const unescapeAttr = (value: string) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/** The paths on the site that a page links to or loads, decoded; malformed URLs as they are. */
export function internalPaths(html: string, pageUrl: string): Set<string> {
  const paths = new Set<string>();
  for (const [, double, single] of html.matchAll(LINK_RE)) {
    const link = unescapeAttr(double ?? single ?? '');
    try {
      const url = new URL(link, ORIGIN + pageUrl);
      if (url.origin === ORIGIN) paths.add(decodeURIComponent(url.pathname));
    } catch {
      paths.add(link);
    }
  }
  return paths;
}

/**
 * The links to neither a page nor a file in the build, each with the pages that have it. `/about`
 * is as good as `/about.html`, as many hosts serve it.
 */
export function findDeadLinks(
  rendered: { url: string; html: string }[],
  { outDir, ignore = [] }: { outDir: string; ignore?: (string | RegExp)[] | undefined },
): Map<string, string[]> {
  const isFile = (file: string) =>
    fs.statSync(path.join(outDir, file), { throwIfNoEntry: false })?.isFile() ?? false;
  const isAlive = (pathname: string) =>
    ignore.some((rule) => (typeof rule === 'string' ? rule === pathname : rule.test(pathname))) ||
    (pathname.endsWith('/')
      ? isFile(pathname + 'index.html')
      : isFile(pathname) || isFile(pathname + '.html'));

  const known = new Map<string, boolean>();
  const dead = new Map<string, string[]>();
  for (const { url, html } of rendered) {
    for (const pathname of internalPaths(html, url)) {
      const alive = known.get(pathname) ?? isAlive(pathname);
      known.set(pathname, alive);
      if (!alive) dead.set(pathname, [...(dead.get(pathname) ?? []), url]);
    }
  }
  return dead;
}

export function describeDeadLinks(dead: Map<string, string[]>): string {
  const links = [...dead].map(([link, pages]) => {
    const more = pages.length > 3 ? ` and ${String(pages.length - 3)} more` : '';
    return `  ${link} on ${pages.slice(0, 3).join(', ')}${more}`;
  });
  return `Dead links:\n${links.join('\n')}`;
}
