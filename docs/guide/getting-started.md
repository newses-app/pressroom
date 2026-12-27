# Getting started

Pressroom needs Node 22.12 or later, and Vite 8, `@vitejs/plugin-vue`, Vue, and Vue Router in your site.

```sh
npm install -D @newses/pressroom vite @vitejs/plugin-vue vue vue-router
```

## A first site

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

export default docsTheme({
  nav: [{ text: 'Guide', link: '/guide/install.html' }],
  sidebar: {
    '/guide/': [{ text: 'Start', items: [{ text: 'Install', link: '/guide/install.html' }] }],
  },
});
```

```md
<!-- pages/index.md -->
# Welcome

Start with [how to install it](./guide/install.md).
```

```md
<!-- pages/guide/install.md -->
# Install

Download it, and run it.
```

```json
// package.json, beside its dependencies
{
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "pressroom build",
    "preview": "vite preview"
  }
}
```

| Command | Does |
|---|---|
| `npm run dev` | Serves the site while you write it |
| `npm run build` | Writes every page as HTML to `dist/`, with `404.html`; fails when a page can't be rendered or has a dead link |
| `npm run preview` | Serves the build |

## What to read next

| Guide | Has |
|---|---|
| [Pages](./pages.md) | Files and their URLs, and frontmatter |
| [Markdown](./markdown.md) | Links, includes, code, and Vue in pages |
| [The docs theme](./docs-theme.md) | The layout above: its options, components, and styles |
| [A theme of your own](./custom-theme.md) | Writing the layout yourself |
| [Data loaders](./data-loaders.md) | Showing what the site knows when it is built |
| [Configuration](./configuration.md) | The plugin's options, and the build command's |
| [Deploying](./deploying.md) | What the site's host needs to do |
