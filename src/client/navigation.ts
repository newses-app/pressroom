import type { Router } from 'vue-router';
import { pageOf } from './page.ts';

/**
 * Where a click navigates within the site, or null to leave it to the browser: links to anything
 * but a page, targeted and download links, and clicks that open a new tab.
 */
export function pageLinkTarget(
  event: MouseEvent,
  router: Pick<Router, 'resolve'>,
  location: Pick<Location, 'href' | 'origin' | 'pathname' | 'search'>,
): string | null {
  const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (event.defaultPrevented || event.button !== 0 || modified) return null;
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  // An SVG link's href is an object.
  if (!link || typeof link.href !== 'string' || !link.href) return null;
  if (link.target || link.hasAttribute('download')) return null;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin) return null;
  // The browser scrolls to a heading of the same page.
  if (url.hash && url.pathname === location.pathname && url.search === location.search) return null;
  if (pageOf(router.resolve(url.pathname)).isNotFound) return null;
  return url.pathname + url.search + url.hash;
}

export function installLinkInterception(
  router: Pick<Router, 'resolve' | 'push'>,
  doc: Document = document,
  location: Location | URL = window.location,
): void {
  doc.addEventListener('click', (event) => {
    const to = pageLinkTarget(event, router, location);
    if (to === null) return;
    event.preventDefault();
    void router.push(to);
  });
}

const COPIED_MS = 2000;

/** Makes the copy buttons on code blocks work, with the class `copied` for a moment after. */
export function installCopyCode(
  doc: Document = document,
  // Only pages served over HTTPS, or from localhost, have one.
  clipboard = navigator.clipboard as Pick<Clipboard, 'writeText'> | undefined,
): void {
  doc.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('div[class*="language-"] > button.copy');
    const pre = button?.parentElement?.querySelector('pre');
    if (!button || !pre || !clipboard) return;
    const showCopied = () => {
      button.classList.add('copied');
      setTimeout(() => {
        button.classList.remove('copied');
      }, COPIED_MS);
    };
    // A browser that refuses leaves the button as it was.
    clipboard.writeText(pre.textContent).then(showCopied, () => undefined);
  });
}
