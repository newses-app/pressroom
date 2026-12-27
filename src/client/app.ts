import { type App, createApp, createSSRApp, defineComponent, h } from 'vue';
import {
  createRouter,
  type Router,
  type RouterHistory,
  type RouterScrollBehavior,
  type RouteRecordRaw,
} from 'vue-router';
import { NOT_FOUND_PAGE, type Page, type Site } from '../shared/page.ts';
import { ClientOnly, Content } from './components.ts';
import { createHead, type Head, type HeadEntry, useHead } from './head.ts';
import { SITE_KEY, usePage } from './page.ts';
import { createSearch, SEARCH_KEY } from './search.ts';
import type { EnhancedApp, SiteData } from './theme.ts';

const NotFound = defineComponent({ name: 'NotFound', render: () => null });

/** Vue Router reads `:` in a route's path as the start of a parameter. */
const routePath = (url: string) => url.replace(/:/g, '\\:');

export function createRoutes({ pages, components }: SiteData): RouteRecordRaw[] {
  const urls = new Set(pages.map((page) => page.url));
  const routes = pages.map((page): RouteRecordRaw => {
    const component = components[page.url];
    if (!component) throw new Error(`No component for ${page.url}`);
    // Hosts often serve /about.html at /about too, and the other way round.
    const short = page.url.replace(/\.html$/, '');
    const other = short === page.url ? page.url + '.html' : short;
    const hasFolder = urls.has(short + '/');
    const isAlias = !page.url.endsWith('/') && !urls.has(other) && !(other === short && hasFolder);
    return {
      path: routePath(page.url),
      alias: isAlias ? [routePath(other)] : [],
      // Vue Router would show /about at /about/ too.
      strict: hasFolder,
      component,
      meta: { page },
    };
  });
  return [
    ...routes,
    { path: '/:pathMatch(.*)*', component: NotFound, meta: { page: NOT_FOUND_PAGE } },
  ];
}

export const scrollBehavior: RouterScrollBehavior = (to, _from, savedPosition) => {
  if (savedPosition) return savedPosition;
  if (!to.hash) return { top: 0 };
  // Browsers leave this space above a heading themselves, such as for a header that stays in view.
  const { scrollPaddingTop } = getComputedStyle(document.documentElement);
  return { el: to.hash, top: parseFloat(scrollPaddingTop) || 0 };
};

export function createSiteRouter(data: SiteData, history: RouterHistory): Router {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- its replacement is experimental, and not in Vue Router 4
  return createRouter({ history, routes: createRoutes(data), scrollBehavior });
}

/** The title and description every page gets: `<page> | <site>`, or the site's title alone. */
export function defaultHead(page: Page, site: Site): HeadEntry {
  const description = page.description || site.description;
  return {
    title: page.title && page.title !== site.title ? `${page.title} | ${site.title}` : site.title,
    meta: description ? [{ name: 'description', content: description }] : [],
  };
}

export interface CreatedSite {
  app: App;
  head: Head;
  enhanced: EnhancedApp;
}

/** The site's app, to hydrate a prerendered page or to mount from scratch. */
export function createSite(
  data: SiteData,
  router: Router,
  { hydrate }: { hydrate: boolean },
): CreatedSite {
  const { theme, site, pages } = data;
  const Root = defineComponent({
    name: 'PressroomSite',
    setup() {
      const { page } = usePage();
      useHead(() => defaultHead(page.value, site));
      useHead(() => theme.head?.(page.value, { site, pages }));
      return () => h(theme.Layout);
    },
  });
  const app = hydrate ? createSSRApp(Root) : createApp(Root);
  const head = createHead();
  app.provide(SITE_KEY, { site, pages });
  if (data.search) app.provide(SEARCH_KEY, createSearch(data.search));
  app.use(router);
  app.use(head);
  app.component('Content', Content);
  app.component('ClientOnly', ClientOnly);
  const enhanced = theme.enhanceApp?.({ app, router, site, pages }) ?? {};
  return { app, head, enhanced };
}
