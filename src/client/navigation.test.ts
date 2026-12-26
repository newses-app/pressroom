// @vitest-environment happy-dom
import type { RouteLocationResolved } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installCopyCode, installLinkInterception, pageLinkTarget } from './navigation.ts';

const PAGES = ['/', '/a/', '/blog/'];
const router = {
  resolve: (to: unknown) =>
    ({ meta: PAGES.includes(to as string) ? { page: { url: to } } : {} }) as RouteLocationResolved,
  push: vi.fn(() => Promise.resolve()),
};
const location = new URL('/now/?q=1', window.location.href);

/** The target of a click on the element marked `data-click`, or else the first one. */
function click(html: string, init: MouseEventInit = {}) {
  document.body.innerHTML = html;
  const element = document.querySelector('[data-click]') ?? document.body.children[0];
  let target: string | null = null;
  const listener = (event: MouseEvent) => {
    target = pageLinkTarget(event, router, location);
    event.preventDefault();
  };
  document.addEventListener('click', listener);
  element?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  document.removeEventListener('click', listener);
  return target;
}

describe('pageLinkTarget', () => {
  it('takes links to pages, with their query and hash', () => {
    expect(click('<a href="/blog/?s=cat">x</a>')).toBe('/blog/?s=cat');
    expect(click(`<a href="${location.origin}/a/#top"><b data-click>x</b></a>`)).toBe('/a/#top');
  });

  it('leaves files, other sites, targeted links, and downloads', () => {
    expect(click('<a href="/app.html">x</a>')).toBeNull();
    expect(click('<a href="https://example.org/a/">x</a>')).toBeNull();
    expect(click('<a href="/a/" target="_self">x</a>')).toBeNull();
    expect(click('<a href="/a/" download>x</a>')).toBeNull();
    expect(click('<a>x</a>')).toBeNull();
    expect(click('<span>x</span>')).toBeNull();
  });

  it("leaves the page's own headings, and clicks that open a tab", () => {
    expect(click('<a href="/now/?q=1#live">x</a>')).toBeNull();
    expect(click('<a href="/blog/">x</a>', { ctrlKey: true })).toBeNull();
    expect(click('<a href="/blog/">x</a>', { button: 1 })).toBeNull();
  });
});

it('navigates in the page', () => {
  const doc = document.implementation.createHTMLDocument('');
  doc.body.innerHTML = `<a href="${location.origin}/blog/">x</a>`;
  installLinkInterception(router, doc, location);
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  doc.querySelector('a')?.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(router.push).toHaveBeenCalledWith('/blog/');
});

describe('copy buttons', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('copy the code, and say so for a moment', async () => {
    const doc = document.implementation.createHTMLDocument('');
    doc.body.innerHTML =
      '<div class="language-html"><button class="copy"></button><span class="lang">html</span><pre><code>&lt;b&gt;</code></pre></div>';
    const writeText = vi.fn(() => Promise.resolve());
    installCopyCode(doc, { writeText });
    const button = doc.querySelector('button');
    button?.click();
    expect(writeText).toHaveBeenCalledWith('<b>');
    await Promise.resolve();
    expect(button?.classList.contains('copied')).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(button?.classList.contains('copied')).toBe(false);
  });
});
