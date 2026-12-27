// @vitest-environment happy-dom
import { defineComponent, h, nextTick } from 'vue';
import { createMemoryHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '../shared/page.ts';
import { createSiteRouter, defaultHead, scrollBehavior } from './app.ts';
import { ClientOnly, Content } from './components.ts';
import { startClient } from './entry-client.ts';
import { renderPage } from './entry-server.ts';
import { onRouteChange, pageOf, usePage } from './page.ts';
import type { SiteData } from './theme.ts';

const page = (url: string, title: string): Page => ({
  url,
  filePath: url + '.md',
  title,
  description: '',
  frontmatter: { note: `About ${title}` },
});

const routes: string[] = [];
const data: SiteData = {
  site: { title: 'Site' },
  pages: [
    '/',
    '/about.html',
    '/both.html',
    '/both/',
    '/caf%C3%A9.html',
    '/a:b.html',
    '/clean',
    '/two',
    '/two/',
  ].map((url) => page(url, `Page ${url}`)),
  components: {},
  theme: {
    Layout: defineComponent({
      setup() {
        const { page, frontmatter, headings } = usePage<{ note?: string }>();
        onRouteChange((path) => routes.push(path));
        return () =>
          h('main', [
            h('h1', page.value.title),
            h('p', frontmatter.value.note),
            h(Content),
            h('nav', headings.value.map((heading) => heading.text).join()),
            h(ClientOnly, () => h('i', 'browser')),
          ]);
      },
    }),
  },
};
for (const { url } of data.pages) {
  data.components[url] = () => {
    const headings = url === '/clean' ? [{ level: 2, id: 'tidy', text: 'Tidy' }] : undefined;
    return Promise.resolve({ default: { render: () => h('b', url), headings } });
  };
}

describe('routes', () => {
  const at = (path: string) =>
    pageOf(createSiteRouter(data, createMemoryHistory()).resolve(path)).url;

  it('match pages as browsers write their URLs', () => {
    for (const { url } of data.pages) expect(at(url)).toBe(url);
    expect(at('/caf%C3%A9')).toBe('/caf%C3%A9.html');
  });

  it('match pages without .html, unless a folder has the name', () => {
    expect(at('/about')).toBe('/about.html');
    expect(at('/both')).toBe('/both/');
  });

  it('match clean URLs, with .html too', () => {
    expect(at('/clean.html')).toBe('/clean');
    expect(at('/clean/')).toBe('/clean');
    expect(at('/two.html')).toBe('/two');
  });

  it('have the 404 page for the rest', () => {
    expect(at('/missing/page.html')).toBe('/404.html');
  });
});

it('scrolls to a heading as browsers do, with the space the styles want above it', () => {
  const router = createSiteRouter(data, createMemoryHistory());
  const scrollTo = (path: string) =>
    scrollBehavior(router.resolve(path) as never, router.currentRoute.value, null);
  expect(scrollTo('/about#part')).toEqual({ el: '#part', top: 0 });
  document.documentElement.style.setProperty('scroll-padding-top', '88px');
  expect(scrollTo('/about#part')).toEqual({ el: '#part', top: 88 });
  expect(scrollTo('/about')).toEqual({ top: 0 });
  document.documentElement.removeAttribute('style');
});

describe('defaultHead', () => {
  it("puts the site's title after the page's", () => {
    const site = { title: 'Site', description: 'Default' };
    expect(defaultHead(page('/', 'Home'), site).title).toBe('Home | Site');
    expect(defaultHead(page('/', 'Site'), site).title).toBe('Site');
    expect(defaultHead(page('/', ''), site).title).toBe('Site');
  });

  it('describes the page, or else the site, or else nothing', () => {
    const site = { title: 'Site', description: 'Default' };
    const described = { ...page('/', 'Home'), description: 'Mine' };
    expect(defaultHead(described, site).meta).toEqual([{ name: 'description', content: 'Mine' }]);
    expect(defaultHead(page('/', 'Home'), site).meta).toEqual([
      { name: 'description', content: 'Default' },
    ]);
    expect(defaultHead(page('/', 'Home'), { title: 'Site' }).meta).toEqual([]);
  });
});

describe('startClient', () => {
  const app = () => document.querySelector<HTMLElement>('#app');
  const warn = vi.spyOn(console, 'warn');
  const error = vi.spyOn(console, 'error');
  const listen = vi.spyOn(document, 'addEventListener');

  beforeEach(() => {
    warn.mockClear();
    error.mockClear();
    routes.length = 0;
  });
  afterEach(() => {
    // A site never stops, so the next test's would find its clicks taken.
    for (const [type, listener] of listen.mock.calls) document.removeEventListener(type, listener);
    listen.mockClear();
    document.body.innerHTML = '';
  });

  async function open(path: string, prerendered?: string) {
    const rendered = prerendered === undefined ? undefined : await renderPage(data, prerendered);
    document.body.innerHTML = `<div id="app" data-page="${rendered?.url ?? ''}">${rendered?.html ?? ''}</div>`;
    window.history.replaceState(null, '', path);
    const before = app()?.querySelector('main');
    await startClient(data);
    await nextTick();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    return { kept: before === app()?.querySelector('main') };
  }

  it("hydrates the page's own HTML", async () => {
    expect(await open('/about.html', '/about.html')).toEqual({ kept: true });
    expect(app()?.textContent).toBe('Page /about.htmlAbout Page /about.html/about.htmlbrowser');
  });

  it('hydrates a page served without .html, and the 404 page at any URL', async () => {
    expect(await open('/about', '/about.html')).toEqual({ kept: true });
    expect(await open('/missing', '/404.html')).toEqual({ kept: true });
  });

  it('hydrates clean URLs, and shows the headings of the page', async () => {
    expect(await open('/clean', '/clean')).toEqual({ kept: true });
    expect(app()?.querySelector('nav')?.textContent).toBe('Tidy');
    expect(await open('/clean.html', '/clean')).toEqual({ kept: true });
  });

  it("replaces another page's HTML, and fills an empty shell", async () => {
    expect(await open('/about', '/')).toEqual({ kept: false });
    expect(app()?.querySelectorAll('main')).toHaveLength(1);
    expect(app()?.querySelector('b')?.textContent).toBe('/about.html');
    await open('/about.html');
    expect(app()?.querySelector('b')?.textContent).toBe('/about.html');
  });

  it('follows links without loading the page again', async () => {
    await open('/', '/');
    const main = app()?.querySelector('main');
    const link = document.body.appendChild(document.createElement('a'));
    link.href = '/about.html';
    link.click();
    await vi.waitFor(() => {
      expect(document.title).toBe('Page /about.html | Site');
    });
    expect(app()?.querySelector('main')).toBe(main);
    expect(window.location.pathname).toBe('/about.html');
    expect(routes).toContain('/about.html');
  });
});
