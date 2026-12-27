import type { DocsLink, NavLink, SidebarGroup } from './options.ts';

const ORIGIN = 'https://site.invalid';

/** A link's path as page URLs have it, without `.html`; `undefined` for a link elsewhere. */
function pathOf(link: string): string | undefined {
  const url = new URL(link, ORIGIN);
  return url.origin === ORIGIN ? url.pathname.replace(/\.html$/, '') : undefined;
}

/** Whether a link, to the page or to a heading in it, leads to the page at a URL. */
export function isCurrent(link: string, url: string): boolean {
  return pathOf(link) === pathOf(url);
}

/** A navigation link's `aria-current` on the page at a URL. */
export function currentState({ link, activeMatch }: NavLink, url: string) {
  if (isCurrent(link, url)) return 'page';
  return activeMatch?.test(url) ? 'true' : undefined;
}

/** Links to other sites open in a new tab. */
export function targetOf(link: string) {
  return pathOf(link) === undefined ? { target: '_blank', rel: 'noreferrer' } : {};
}

/** The sidebar of the page at a URL. */
export function sidebarFor(
  sidebar: Record<string, SidebarGroup[]> = {},
  url: string,
): SidebarGroup[] {
  const [section] = Object.keys(sidebar)
    .filter((prefix) => url.startsWith(prefix))
    .sort((a, b) => b.length - a.length);
  return (section !== undefined && sidebar[section]) || [];
}

export function hasCurrent({ link, items }: SidebarGroup, url: string): boolean {
  return [...(link === undefined ? [] : [{ link }]), ...items].some((item) =>
    isCurrent(item.link, url),
  );
}

/** The pages before and after one, in the order of its sidebar. */
export function neighbours(
  groups: SidebarGroup[],
  url: string,
): { previous?: DocsLink | undefined; next?: DocsLink | undefined } {
  const links: DocsLink[] = [];
  for (const { text, link, items } of groups) {
    for (const item of [...(link === undefined ? [] : [{ text, link }]), ...items]) {
      const isPage = pathOf(item.link) !== undefined;
      if (isPage && !links.some((other) => isCurrent(other.link, item.link))) links.push(item);
    }
  }
  const at = links.findIndex((item) => isCurrent(item.link, url));
  return at === -1 ? {} : { previous: links[at - 1], next: links[at + 1] };
}
