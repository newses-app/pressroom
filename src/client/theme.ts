import type { App, Component } from 'vue';
import type { Router } from 'vue-router';
import type { Page, Site } from '../shared/page.ts';
import type { HeadEntry } from './head.ts';
import type { SearchModule } from './search.ts';

export interface SiteInfo {
  site: Site;
  /** Every page of the site, sorted by file path; the 404 page isn't one of them. */
  pages: Page[];
}

export interface EnhanceAppContext extends SiteInfo {
  app: App;
  router: Router;
}

export interface EnhancedApp {
  /**
   * HTML for the head of a prerendered page, such as a component library's stylesheet. Called on
   * the server once the page is rendered; the browser leaves it alone.
   */
  renderHead?: () => string;
}

/** The default export of the module the plugin's `theme` option names. */
export interface Theme {
  /** The component around every page, which shows the page with `<Content />`. */
  Layout: Component;
  /** Adds plugins and components to the app: once in the browser, and for every prerendered page. */
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- most have nothing to return
  enhanceApp?: (context: EnhanceAppContext) => EnhancedApp | void;
  /** Tags for a page's head, on top of its title and description, which they can replace. */
  head?: (page: Page, info: SiteInfo) => HeadEntry;
}

/** What the plugin generates for a site. */
export interface SiteData extends SiteInfo {
  theme: Theme;
  /** Each page's component, by the page's URL. */
  components: Record<string, () => Promise<{ default: Component }>>;
  /** Loads the search index, of a site that has one. */
  search?: () => Promise<SearchModule>;
}
