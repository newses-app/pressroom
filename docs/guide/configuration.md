# Configuration

The options of `pressroom()`, in the site's Vite config. Paths are relative to Vite's root.

| Option | Does |
|---|---|
| `site` | The site's `title`, `description`, `lang` (`en`), and `url`, such as `https://example.com` |
| `theme` | The module whose default export is the theme |
| `srcDir` | The folder with the [pages](./pages.md). Defaults to the root |
| `indexFile` | The file a folder's URL shows. Defaults to `index.md` |
| `exclude` | Globs of Markdown files that aren't pages, relative to `srcDir` |
| `cleanUrls` | Serves pages without `.html`. The files keep it, so the [site's host](./deploying.md) must know |
| `rewrite` | A function from a Markdown file's path to the one to serve it as |
| `template` | The [HTML around every page](#the-html-around-a-page). Defaults to `index.html`, or to a built-in one |
| `markdown.config` | Changes [markdown-it](#markdown-plugins) |
| `sitemap`, `feed` | Write a [sitemap and a feed](#sitemap-and-feed) |
| `search` | Indexes the pages for a [search](./docs-theme.md#search) in the browser. It needs [`minisearch`](https://github.com/lucaong/minisearch) among the site's dependencies |
| `ignoreDeadLinks` | Paths, or patterns for them, that the site's host serves and the build doesn't have |
| `buildEnd` | [Runs once the site is written](#files-of-your-own) |

## The HTML around a page

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="/favicon.svg">
    <!--headTags-->
    <!--preload-links-->
  </head>
  <body>
    <div id="app"><!--ssr-outlet--></div>
    <script type="module" src="/@pressroom/client"></script>
  </body>
</html>
```

A site without an `index.html` gets this one, without the icon. In a file of your own, only `<!--preload-links-->` can be left out: it has the browser load a page's scripts and styles sooner.

## Markdown plugins

```ts
pressroom({
  markdown: {
    config(md) {
      md.use(footnotes);
    },
  },
});
```

`md` is [markdown-it](https://github.com/markdown-it/markdown-it), with Pressroom's own rules. What its rules return is part of a Vue template.

## Sitemap and feed

Both need the site's `url`. `true` turns one on, and an object changes it:

| Option | Does |
|---|---|
| `sitemap.items` | A function from the list of pages to the one to write, such as to add more URLs |
| `feed.item` | A function from a page to its `date`, `title`, `description`, `url`, `author`, `image`, and `thumbnail`, or to `undefined` to leave it out. By default, pages with a `date` in their frontmatter are in the feed |
| `feed.title`, `feed.description` | Default to the site's |
| `feed.maxItems` | How many of the newest pages to have. Defaults to 20 |
| `feed.file` | Defaults to `rss.xml` |
| `sitemap.stylesheet`, `feed.stylesheet` | The URL of an XSL stylesheet for browsers to show the file with |

## Files of your own

```ts
pressroom({
  async buildEnd({ outDir, pages }) {
    await writeFile(path.join(outDir, 'pages.json'), JSON.stringify(pages));
  },
});
```

It runs before the check for dead links, so pages can link to what it writes.

## The build command

`pressroom build [root]` builds the site of the Vite config in `root`, or in the current folder.

| Option | Does |
|---|---|
| `-c`, `--config <file>` | Names the Vite config |
| `-m`, `--mode <mode>` | Sets Vite's mode. Defaults to `production` |
| `--outDir <dir>` | Names the folder to write. Defaults to the Vite config's, `dist` |

A script can run the same build with `build({ root, configFile, mode, outDir })`, from `@newses/pressroom`. It reads the Vite config twice, once for the browser's files and once for the server's.
