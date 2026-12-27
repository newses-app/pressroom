# 0005. Includes, page blocks, headings, and paths

- Status: Accepted
- Date: 2026-12-26

## Context
Documentation sites share text between pages, publish Markdown that lives elsewhere, and show an outline of each page. VitePress has a syntax or an option for each, which sites moving from it rely on.

## Decision
- `<!--@include: file#region-->`, `<script>`, and `<style>` in a page work as in VitePress, except that an include without its file or region is an error, and one in a code sample is text. Includes have no line ranges, and regions are marked in Markdown only.
- Links to `.md` files lead to the pages those files are, wherever the pages are served.
- `rewrite` is a function on a file's path, not a table of patterns. Two files served at one URL are an error.
- `cleanUrls` changes the pages' URLs. The files keep `.html`, which most hosts can serve without it.
- A page's headings load with the page's component, and `usePage()` returns them. The page index, which every visitor downloads, doesn't have them.

## Consequences
- An outline can be in the prerendered page.
- In the dev server, changing a heading reloads the page, as changing a title does. Other text and styles don't, in included files too.
