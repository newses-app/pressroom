# Pressroom

A Vite plugin and build command that turn Markdown and Vue into prerendered documentation sites and blogs.

**In development: there is no release yet.** The dev server works; the command that builds and prerenders a site doesn't exist yet.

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

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute. Licensed under [MIT](LICENSE).
