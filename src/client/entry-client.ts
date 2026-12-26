import { createWebHistory } from 'vue-router';
import { createSite, createSiteRouter } from './app.ts';
import { installCopyCode, installLinkInterception } from './navigation.ts';
import { pageOf } from './page.ts';
import type { SiteData } from './theme.ts';

/** Starts the site in the browser, in the page shell's `#app`. */
export async function startClient(data: SiteData): Promise<void> {
  const container = document.getElementById('app');
  if (!container) throw new Error('The page has no element with the id "app"');
  const router = createSiteRouter(data, createWebHistory());

  // Hosts may answer a URL with another page's HTML, and the dev server answers with an empty
  // shell: only the page's own HTML, which names its URL, can be hydrated.
  const page = pageOf(router.resolve(window.location.pathname));
  const { app } = createSite(data, router, { hydrate: container.dataset['page'] === page.url });

  installLinkInterception(router);
  installCopyCode();
  // Until the page's component has loaded, there is nothing that matches the HTML.
  await router.isReady();
  app.mount(container);
}
