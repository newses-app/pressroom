import { renderToString, type SSRContext } from 'vue/server-renderer';
import { createMemoryHistory } from 'vue-router';
import { createSite, createSiteRouter } from './app.ts';
import type { RenderedPage } from '../shared/page.ts';
import { renderHeadTags } from './head.ts';
import { pageOf } from './page.ts';
import type { SiteData } from './theme.ts';

/** Renders the page at a URL; the 404 page when the site has none there. */
export async function renderPage(data: SiteData, url: string): Promise<RenderedPage> {
  const router = createSiteRouter(data, createMemoryHistory());
  const { app, head, enhanced } = createSite(data, router, { hydrate: true });
  await router.push(url);
  await router.isReady();

  const context: SSRContext = {};
  const html = await renderToString(app, context);
  return {
    url: pageOf(router.currentRoute.value).url,
    html,
    headTags: [renderHeadTags(head), enhanced.renderHead?.()].filter(Boolean).join('\n'),
    // Vite's Vue plugin has each component add itself.
    modules: [...((context['modules'] as Set<string> | undefined) ?? [])],
  };
}
