import { SiteError } from './errors.ts';

const PARTS_RE =
  /<!--(ssr-outlet|headTags|preload-links)-->|<[a-z][^<>]*\sid=(?:"app"|'app'|app(?=[\s>]))[^<>]*/gi;

/** Refuses a page shell that a page can't be put in. */
export function checkTemplate(template: string, file: string): void {
  const parts = [...template.matchAll(PARTS_RE)].map(([text, marker]) => marker ?? text);
  const missing = [
    !parts.some((part) => part.startsWith('<')) && 'an element with id="app"',
    !parts.includes('ssr-outlet') && '<!--ssr-outlet--> in that element',
    !parts.includes('headTags') && '<!--headTags--> in its head',
  ].filter((part) => part !== false);
  if (missing.length) throw new SiteError(`${file} needs ${missing.join(', and ')}`);
}

/**
 * Puts a page in the page shell, and its URL on `#app` for the browser to tell whose HTML it got.
 * One pass, so nothing in the page itself is taken for a marker.
 */
export function fillTemplate(
  template: string,
  page: { url: string; html: string; headTags: string; preloadLinks: string },
): string {
  const parts: Record<string, string> = {
    'ssr-outlet': page.html,
    headTags: page.headTags,
    'preload-links': page.preloadLinks,
  };
  const url = page.url.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

  let output = template;
  let previous: string;
  do {
    previous = output;
    output = output.replace(PARTS_RE, (text, marker?: string) =>
      marker ? (parts[marker] ?? '') : `${text} data-page="${url}"`,
    );
  } while (output !== previous);

  return output;
}

const basename = (file: string) => file.slice(file.lastIndexOf('/') + 1);

function preloadLink(file: string): string {
  if (file.endsWith('.js')) return `<link rel="modulepreload" crossorigin href="${file}">`;
  if (file.endsWith('.css')) return `<link rel="stylesheet" href="${file}">`;
  return '';
}

/**
 * Links to the scripts and styles of the modules a page shows, their dependencies first, without
 * those the page shell has. `manifest` is Vite's SSR manifest.
 */
export function renderPreloadLinks(
  modules: string[],
  manifest: Record<string, string[]>,
  template: string,
): string {
  const files = new Set<string>();
  for (const file of modules.flatMap((id) => manifest[id] ?? [])) {
    for (const dependency of manifest[basename(file)] ?? []) files.add(dependency);
    files.add(file);
  }
  return [...files]
    .filter((file) => !template.includes(basename(file)))
    .map(preloadLink)
    .filter(Boolean)
    .join('\n');
}
