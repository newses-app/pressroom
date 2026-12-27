import { computed, type ComputedRef, inject, type InjectionKey, onUnmounted } from 'vue';
import { type RouteLocationNormalizedLoaded, useRoute, useRouter } from 'vue-router';
import { type Heading, NOT_FOUND_PAGE, type Page } from '../shared/page.ts';
import type { SiteInfo } from './theme.ts';

export const SITE_KEY: InjectionKey<SiteInfo> = Symbol('pressroom site');

/** The page a route shows. */
export function pageOf(route: Pick<RouteLocationNormalizedLoaded, 'meta'>): Page {
  return (route.meta['page'] as Page | undefined) ?? NOT_FOUND_PAGE;
}

/** The plugin puts them on the page's component, so that they load with the page. */
function headingsOf(route: RouteLocationNormalizedLoaded): Heading[] {
  const component = route.matched.at(-1)?.components?.['default'];
  return (component as { headings?: Heading[] } | undefined)?.headings ?? [];
}

export interface PageContext<Frontmatter> extends SiteInfo {
  /** The page being shown; `isNotFound` is set when the site has none at the URL. */
  page: ComputedRef<Page<Frontmatter>>;
  frontmatter: ComputedRef<Frontmatter>;
  /** The headings below the page's title, in order. */
  headings: ComputedRef<Heading[]>;
}

/**
 * The current page, the site, and its page index, in a component's setup. The type of the
 * frontmatter is the caller's word: nothing checks it.
 */
export function usePage<Frontmatter = Record<string, unknown>>(): PageContext<Frontmatter> {
  const info = inject(SITE_KEY, null);
  if (!info) throw new Error('usePage() only works in the components of a Pressroom site');
  const route = useRoute();
  const page = computed(() => pageOf(route) as Page<Frontmatter>);
  return {
    ...info,
    page,
    frontmatter: computed(() => page.value.frontmatter),
    headings: computed(() => headingsOf(route)),
  };
}

/** Calls back after every navigation, with the new path, while the calling component is mounted. */
export function onRouteChange(callback: (path: string) => void): void {
  const remove = useRouter().afterEach((to) => {
    callback(to.fullPath);
  });
  onUnmounted(remove);
}
