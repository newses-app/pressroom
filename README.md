# Pressroom

A Vite plugin and build command that turn Markdown and Vue into prerendered documentation sites and blogs.

**In development: there is no release yet.**

- **A plugin, not a framework.** Your site keeps its own `vite.config.ts`, so it can share a dev server and Vue plugins with an app.
- **Your layout or ours.** The core has no look of its own; a documentation theme is optional.
- **Few dependencies.** It builds on the Vite, Vue, and Vue Router your site installs.

## Use

Pressroom needs Node 22.12 or later, and Vite 8, `@vitejs/plugin-vue`, Vue, and Vue Router in your site.

```ts
// vite.config.ts
import { pressroom } from '@newses/pressroom';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    vue(),
    pressroom({
      site: { title: 'My site', url: 'https://example.com' },
      srcDir: 'pages',
      theme: './theme/index.ts',
    }),
  ],
});
```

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
  <header>{{ site.title }}</header>
  <main>
    <h1 v-if="page.isNotFound">Page not found</h1>
    <Content v-else />
  </main>
</template>
```

`pages/index.md` is served at `/`, and `pages/guide/install.md` at `/guide/install.html`. Pages are Vue templates: `{{ }}` and components work in them, so treat a page's Markdown as code, and never build one from text you don't trust.

| Command | Does |
|---|---|
| `vite` | Serves the site while you write it |
| `pressroom build` | Writes every page as HTML to `dist/`, with `404.html`; fails when a page can't be rendered or has a dead link (`--help` lists its options) |
| `vite preview` | Serves the build |

[`examples/custom-theme`](https://github.com/newses-app/pressroom/tree/dev/examples/custom-theme) is a whole site, with a feed, a sitemap, and a data loader.

### Options

| Option | Does |
|---|---|
| `site` | The site's `title`, `description`, `lang`, and `url` |
| `theme` | The module whose default export is the theme |
| `srcDir`, `indexFile`, `exclude` | Where the pages are, the file a folder's URL shows (`index.md`), and the Markdown that isn't a page |
| `template` | An HTML file of your own around every page. It needs `<!--headTags-->` in its head, `<div id="app"><!--ssr-outlet--></div>`, and a script with the source `/@pressroom/client`; `<!--preload-links-->` in its head loads pages sooner |
| `markdown.config` | Adds plugins to [markdown-it](https://github.com/markdown-it/markdown-it) |
| `sitemap` | Writes `sitemap.xml`. `items` changes its list |
| `feed` | Writes `rss.xml`, with the pages that have a `date`. `item` decides which pages are in it, and how |
| `ignoreDeadLinks` | Paths that the site's host serves and the build doesn't have |
| `buildEnd` | Runs once the site is written, to add files of your own |

A page's date in the sitemap is its last commit's, so a build in CI needs the repository's whole history.

### Data loaders

A file named `*.data.ts` (or `.js`, `.mjs`) runs in Node, when the site is built and in the dev server. Components import what it returned:

```ts
// theme/birds.data.ts
import fs from 'node:fs';
import { defineLoader } from '@newses/pressroom';

declare const data: string[];
export { data };

export default defineLoader({
  // Relative to this file. A change to one of these loads the data again in the dev server.
  watch: '../birds/*.json',
  load: (files) => files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).name),
});
```

```ts
import { data } from './birds.data.ts';
```

What a loader returns is in the site's scripts, for anyone to read.

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute. Licensed under [MIT](LICENSE).
