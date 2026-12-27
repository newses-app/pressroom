# Pages

Every Markdown file in `srcDir` is a page, except those that `exclude` matches and those in `dist`, `node_modules`, and folders whose name starts with a dot.

| File in `srcDir` | URL | With `cleanUrls` |
|---|---|---|
| `index.md` | `/` | `/` |
| `about.md` | `/about.html` | `/about` |
| `guide/index.md` | `/guide/` | `/guide/` |
| `guide/install.md` | `/guide/install.html` | `/guide/install` |

- Links work both with and without `.html`, whichever the page's own URL has.
- `indexFile` names another file for a folder's URL, such as `README.md`.
- `rewrite` serves files at other paths: `(file) => file.replace(/^notes\//, 'blog/')`.
- Two files with the same URL are an error.

## Frontmatter

```md
---
title: Install
description: How to install it on Linux and Windows
---
```

| Key | Does |
|---|---|
| `title` | The page's title. Defaults to its first `#` heading |
| `description` | What search engines show of the page. Defaults to the site's |
| `date` | Puts the page in the [feed](./configuration.md#sitemap-and-feed) |

A theme can read any other key. Every page's frontmatter is in a script that each visitor downloads, so keep it small, and keep secrets out of it. Dates stay the text they are.

## Pages are code

Pages are Vue templates, whose scripts and expressions run when the site is built and in the reader's browser. Treat their Markdown as code, and never build a page from text you don't trust.
