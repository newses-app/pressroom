import { inject, type InjectionKey } from 'vue';
import type { Page } from '../shared/page.ts';

export interface DocsLink {
  text: string;
  /** A page's URL, or an address elsewhere. */
  link: string;
}

export interface NavLink extends DocsLink {
  /** The paths on which the link is marked as the current section, when not only its own. */
  activeMatch?: RegExp;
}

export interface SidebarGroup {
  text: string;
  /** Makes the group's title a link. */
  link?: string;
  /** Folds the links away until the reader opens the group, or is on one of its pages. */
  collapsed?: boolean;
  items: DocsLink[];
}

export interface SocialLink {
  icon: 'github';
  link: string;
}

export interface NotFoundOptions {
  title?: string;
  text?: string;
  /** Where to go instead. Defaults to the home page. */
  links?: DocsLink[];
}

const LABELS = {
  skipToContent: 'Skip to content',
  mainNav: 'Main',
  menu: 'Menu',
  closeMenu: 'Close menu',
  sidebar: 'Pages in this section',
  search: 'Search',
  closeSearch: 'Close search',
  noResults: 'No results',
  searchFailed: "Search didn't load. Try again, or reload the page.",
  appearance: 'Switch between light and dark',
  outline: 'On this page',
  editLink: 'Edit this page',
  lastUpdated: 'Last updated',
  pager: 'Previous and next page',
  previous: 'Previous page',
  next: 'Next page',
  home: 'Home',
};

/** The words the theme puts on a page. */
export type DocsLabels = typeof LABELS;

export interface DocsThemeOptions {
  /** The URL of an image to show beside the site's title. */
  logo?: string;
  /** The links at the top of every page. */
  nav?: NavLink[];
  /**
   * The links beside a section's pages, by the start of the section's URLs, such as `/guide/`. The
   * longest that matches wins, and pages that none matches have no sidebar.
   */
  sidebar?: Record<string, SidebarGroup[]>;
  socialLinks?: SocialLink[];
  /** Where to edit a page. Pages without one have no link. */
  editLink?: (page: Page) => string | undefined;
  /** Shows when a page was last updated: on all of them, or those the function picks. */
  lastUpdated?: boolean | ((page: Page) => boolean);
  /** The text at the bottom of every page. */
  footer?: string;
  notFound?: NotFoundOptions;
  /** Replaces the theme's own words, such as in another language. */
  labels?: Partial<DocsLabels>;
}

export type DocsSettings = Omit<DocsThemeOptions, 'labels'> & { labels: DocsLabels };

export const SETTINGS_KEY: InjectionKey<DocsSettings> = Symbol('pressroom docs theme');

export function toSettings(options: DocsThemeOptions): DocsSettings {
  return { ...options, labels: { ...LABELS, ...options.labels } };
}

/** The theme's options, in one of its components. */
export function useSettings(): DocsSettings {
  const settings = inject(SETTINGS_KEY, null);
  if (!settings) throw new Error("The docs theme's components need its layout around them");
  return settings;
}
