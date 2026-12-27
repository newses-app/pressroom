# Markdown

Pages are [CommonMark](https://commonmark.org), with tables and the syntax below. A site adds more with [markdown-it plugins](./configuration.md#markdown-plugins).

| Markdown | Does |
|---|---|
| `[Install](./install.md#linux)` | Links to the page, whatever its URL. Paths starting with `/` are relative to `srcDir` |
| `![Diagram](./diagram.png)` | Shows an image beside the page. Paths starting with `/` are of files in `public` |
| `[App](/app/){target="_self"}` | Gives the element before it attributes |
| `## Linux {#linux}` | Gives a heading an id of its own |
| `https://example.com` | Becomes a link |

Links to other sites open in a new tab, unless they have a `target` of their own.

## Headings

Each heading has an id made from its text, the same as VitePress makes, and a link to itself. A heading whose id is taken gets a number: `tips`, `tips-1`.

## Includes

| Markdown | Stands for |
|---|---|
| `<!--@include: ./install.md-->` | The file's text, without its frontmatter |
| `<!--@include: ./install.md#steps-->` | The part between `<!-- #region steps -->` and `<!-- #endregion steps -->` |

- An include has a line to itself.
- Its path is relative to the file it is in, or to `srcDir` when it starts with `@/`. The file needn't be a page.
- Links in the included text are relative to the page.
- A build fails when the file or the region doesn't exist.

## Code

Code blocks have a button that copies them, and show their language. Their colours are a site's own to add, with a markdown-it `fence` rule.

`{{ }}` and tags in code, blocks or not, are shown as they are written.

## Vue in pages

```md
<script setup>
import { ref } from 'vue';
import PriceList from '../components/PriceList.vue';

const year = ref(2026);
</script>

# Prices

Those of {{ year }}:

<PriceList :year="year">

Text between a component's tags is **Markdown** when empty lines surround it.

</PriceList>

<style>
.price { font-weight: 600 }
</style>
```

- `<script setup>`, `<script>`, and `<style>` are the page's own, as in a Vue component.
- Components that a theme's `enhanceApp` adds to the app need no import.
- What only a browser has, such as `window`, goes in `onMounted()` or inside `<ClientOnly>`, as pages are rendered in Node first.
