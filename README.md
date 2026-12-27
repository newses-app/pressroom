# Pressroom

A Vite plugin and build command that turn Markdown and Vue into prerendered documentation sites and blogs.

- **A plugin, not a framework.** Your site keeps its own `vite.config.ts`, so it can share a dev server and Vue plugins with an app.
- **Your layout or ours.** The core has no look of its own; a documentation theme is optional.
- **Few dependencies.** It builds on the Vite, Vue, and Vue Router your site installs.

## Use

Pressroom needs Node 22.12 or later.

```sh
npm install -D @newses/pressroom vite @vitejs/plugin-vue vue vue-router
```

```ts
// vite.config.ts
import { pressroom } from '@newses/pressroom';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    vue(),
    pressroom({
      site: { title: 'My site' },
      srcDir: 'pages',
      theme: './theme/index.ts',
    }),
  ],
});
```

```ts
// theme/index.ts
import { docsTheme } from '@newses/pressroom/theme-docs';

export default docsTheme();
```

Write `pages/index.md`, and `npx vite` serves it. `npx pressroom build` writes the site to `dist/`.

## Guides

| Guide | Has |
|---|---|
| [Getting started](https://github.com/newses-app/pressroom/blob/dev/docs/guide/getting-started.md) | A first site, and its commands |
| [Pages](https://github.com/newses-app/pressroom/blob/dev/docs/guide/pages.md) | Files and their URLs, and frontmatter |
| [Markdown](https://github.com/newses-app/pressroom/blob/dev/docs/guide/markdown.md) | Links, includes, code, and Vue in pages |
| [Data loaders](https://github.com/newses-app/pressroom/blob/dev/docs/guide/data-loaders.md) | Showing what the site knows when it is built |
| [The docs theme](https://github.com/newses-app/pressroom/blob/dev/docs/guide/docs-theme.md) | A layout for documentation, with a sidebar, an outline, and a search |
| [A theme of your own](https://github.com/newses-app/pressroom/blob/dev/docs/guide/custom-theme.md) | Writing the layout yourself |
| [Configuration](https://github.com/newses-app/pressroom/blob/dev/docs/guide/configuration.md) | The plugin's options, and the build command's |
| [Deploying](https://github.com/newses-app/pressroom/blob/dev/docs/guide/deploying.md) | What the site's host needs to do |

Pages are Vue templates, so treat their Markdown as code, and never build one from text you don't trust.

See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute. Licensed under [MIT](LICENSE).
