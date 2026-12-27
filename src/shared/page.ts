/** What the site says about itself, the same on every page. */
export interface Site {
  title: string;
  /** For pages without a description of their own. */
  description?: string;
  /** The `lang` of the built-in page shell. Defaults to `en`. */
  lang?: string;
  /** Where the site is served, such as `https://example.com`, without a trailing slash. */
  url?: string;
}

/** One page of the site. Every page's entry ships to the browser, so keep frontmatter small. */
export interface Page<Frontmatter = Record<string, unknown>> {
  /** The path the page is served at, percent-encoded: `/guide/` or `/guide/install.html`. */
  url: string;
  /** The Markdown file, relative to the source folder, with forward slashes. */
  filePath: string;
  /** The frontmatter's title, else the text of the first `# ` heading, else empty. */
  title: string;
  description: string;
  frontmatter: Frontmatter;
  /** When the file was last committed, or else modified, in milliseconds since the epoch. */
  lastUpdated?: number;
  /** Set on the page shown for URLs the site doesn't have. */
  isNotFound?: true;
}

/** A heading in a page's text, such as for an outline of the page. */
export interface Heading {
  /** 1 for `# `, 2 for `## `, and so on. */
  level: number;
  /** The id of its element, for a link to `#id`. */
  id: string;
  text: string;
}

export const NOT_FOUND_PAGE: Page = {
  url: '/404.html',
  filePath: '404.md',
  title: '404',
  description: 'Not Found',
  frontmatter: {},
  isNotFound: true,
};

/** A page as the server entry renders it, for the build to put in the page shell. */
export interface RenderedPage {
  /** The page's own URL, which `#app` carries as `data-page` for the browser to hydrate it. */
  url: string;
  /** What goes in `#app`. */
  html: string;
  headTags: string;
  /** The ids of the modules whose components the page shows, as in Vite's SSR manifest. */
  modules: string[];
}
