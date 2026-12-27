# A theme of your own

A theme is a module whose default export has the component around every page:

```ts
// theme/index.ts
import type { Theme } from '@newses/pressroom/client';
import Layout from './Layout.vue';

export default { Layout } satisfies Theme;
```

```vue
<!-- theme/Layout.vue -->
<script setup lang="ts">
import { usePage } from '@newses/pressroom/client';

const { page, site } = usePage();
</script>

<template>
  <header><a href="/">{{ site.title }}</a></header>
  <main>
    <h1 v-if="page.isNotFound">Page not found</h1>
    <Content v-else />
  </main>
</template>
```

| Key | Does |
|---|---|
| `Layout` | The component around every page. `<Content />` in it shows the page's Markdown |
| `enhanceApp({ app, router, site, pages })` | Adds plugins and components to the app |
| `head(page, { site, pages })` | Returns the page's own tags for the head, as `useHead()` takes them |

[`examples/custom-theme`](https://github.com/newses-app/pressroom/tree/dev/examples/custom-theme) is a whole site with one.

## In components

`@newses/pressroom/client` exports:

| Function | Does |
|---|---|
| `usePage()` | Returns the current `page`, its `frontmatter`, and its `headings`; the `site`; and all of its `pages` |
| `useHead(entry)` | Adds a `title`, `meta`, `link`, `script`, or `noscript` to the head while the component is mounted. A later `title`, or `meta` of the same name, replaces an earlier one |
| `onRouteChange(callback)` | Calls back with the new path after every navigation |
| `useSearch()` | Returns a function that loads the [search](#search) |

- `page`, `frontmatter`, and `headings` are refs, which follow the reader from page to page.
- `usePage<{ date: string }>()` gives the frontmatter a type.
- A page has a `url`, `filePath`, `title`, `description`, `frontmatter`, and `lastUpdated`, the time of its file's last commit.
- `headings` are those below the page's title, each with its `level`, `id`, and `text`.
- `<Content />` and `<ClientOnly>` need no import. The latter shows what is in it in the browser only.
- Links are plain `<a href>` elements. Those to pages of the site load without leaving it.

## Head

```ts
export default {
  Layout,
  head: (page, { site }) => ({
    meta: [{ property: 'og:title', content: page.title || site.title }],
    link: page.isNotFound ? [] : [{ rel: 'canonical', href: site.url + page.url }],
  }),
} satisfies Theme;
```

Every page has a title, `<page> | <site>`, and a description without it. `titleTemplate` wraps the title, whose place in it is `%s`.

`enhanceApp` can return `renderHead`, a function whose HTML goes in the head of each prerendered page once that is rendered, such as the styles a component library made for it. The browser leaves it alone.

## Styles for Markdown

| Element | Is |
|---|---|
| `div[class*='language-']` | Around a code block. It has the `button.copy`, the `span.lang`, and the `pre` |
| `button.copy.copied` | The copy button, for a moment after it copied |
| `a.header-anchor` | A heading's link to itself. It has no visible text |

## Search

With the plugin's [`search`](./configuration.md) option, a theme has an index of every page to search:

```ts
import { useSearch } from '@newses/pressroom/client';

// `undefined` for a site without the option.
const loadSearch = useSearch();
// Once the reader wants to search, as the index is large.
const search = await loadSearch?.();
const results = search?.('install');
```

| Key of a result | Is |
|---|---|
| `url` | The page's, with `#id` for the part under a heading |
| `title` | The heading, or the page's title |
| `titles` | The titles it is under: the page's, and those of the headings above it |
| `terms` | The words that matched |
