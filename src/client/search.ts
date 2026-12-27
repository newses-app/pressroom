import { inject, type InjectionKey } from 'vue';
import { INDEX_OPTIONS, type SearchSection } from '../shared/search.ts';

/** A part of a page that a search found. */
export interface SearchResult {
  /** The URL of the page, with the heading's `#id` for a part under one. */
  url: string;
  /** The heading, or the page's title. */
  title: string;
  /** The titles it is under: the page's, and those of the headings above it. */
  titles: string[];
  /** The words that matched, in lower case, as the page has them. */
  terms: string[];
}

/** Finds the parts of pages that match, the best first. */
export type Search = (query: string) => SearchResult[];

type Match = Pick<SearchSection, 'id' | 'title' | 'titles'> & { terms: string[] };

/**
 * The module the plugin generates for a site with a search index. It brings MiniSearch, which is
 * described here by what is used of it, as sites without search don't have its types.
 */
export interface SearchModule {
  MiniSearch: {
    loadJSONAsync: (
      json: string,
      options: typeof INDEX_OPTIONS,
    ) => Promise<{ search: (query: string, options: typeof SEARCH_OPTIONS) => unknown[] }>;
  };
  index: string;
}

/** Those of VitePress. */
const SEARCH_OPTIONS = {
  prefix: true,
  fuzzy: 0.2,
  boost: { title: 4, text: 2, titles: 1 },
};

async function open({ MiniSearch, index }: SearchModule): Promise<Search> {
  const opened = await MiniSearch.loadJSONAsync(index, INDEX_OPTIONS);
  return (query) =>
    (opened.search(query, SEARCH_OPTIONS) as Match[]).map(({ id, title, titles, terms }) => ({
      url: id,
      title,
      titles,
      terms,
    }));
}

export type LoadSearch = () => Promise<Search>;

export const SEARCH_KEY: InjectionKey<LoadSearch> = Symbol('pressroom search');

/** Loads the index the first time it's needed, and again only when that failed. */
export function createSearch(load: () => Promise<SearchModule>): LoadSearch {
  let search: Promise<Search> | undefined;
  return () => {
    search ??= load()
      .then(open)
      .catch((error: unknown) => {
        search = undefined;
        throw error;
      });
    return search;
  };
}

/**
 * A function that loads the site's search, in a component's setup. The index is large, so call it
 * once the reader wants to search. `undefined` for a site without the plugin's `search` option.
 */
export function useSearch(): LoadSearch | undefined {
  return inject(SEARCH_KEY, undefined);
}
