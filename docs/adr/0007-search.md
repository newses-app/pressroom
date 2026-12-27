# 0007. Search in the browser, with MiniSearch

- Status: Accepted
- Date: 2026-12-26

## Context
Documentation sites want a search. They are static files, so without a service of someone else's it runs in the browser, over an index made with the site.

## Decision
- The plugin's `search` option writes the index: a section for every heading of every page, from the Markdown. The docs theme shows a search when a site has one, and `useSearch()` gives it to other themes.
- MiniSearch makes and searches the index. It has no dependencies, and VitePress uses it, so results are like those of sites that move from it.
- It is an optional peer dependency, `minisearch`. Only sites with the option install it. The build and the browser both use the site's copy, as its format can change between versions.
- `useSearch()` returns a function from a query to results. MiniSearch isn't part of Pressroom's API.
- The index and MiniSearch are one script, which the browser loads when the reader opens the search.

## Consequences
- The first search waits for the whole index, whose size grows with the site's text.
- What components and expressions show isn't found.
- A site can't tune the index or the ranking until an option for it is needed.
