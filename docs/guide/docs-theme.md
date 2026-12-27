# The docs theme

A layout for documentation: a header, a sidebar, an outline of the page, a home page, and a 404 page, in light and dark.

```ts
// theme/index.ts
import { docsTheme } from '@newses/pressroom/theme-docs';

export default docsTheme({
  logo: '/logo.svg',
  nav: [{ text: 'Guide', link: '/guide/install', activeMatch: /^\/guide\// }],
  sidebar: {
    '/guide/': [
      {
        text: 'Start',
        items: [
          { text: 'Install', link: '/guide/install' },
          { text: 'Configure', link: '/guide/configure' },
        ],
      },
    ],
  },
});
```

It returns a theme, to which a site adds its own `enhanceApp` and `head`:

```ts
export default {
  ...docsTheme({ logo: '/logo.svg' }),
  enhanceApp({ app }) {
    app.component('PriceList', PriceList);
  },
};
```

## Options

| Option | Does |
|---|---|
| `logo` | The URL of an image beside the site's title |
| `nav` | The links in the header. `activeMatch` is a pattern for the paths on which one is the current section |
| `sidebar` | Groups of links beside the pages, by the start of the pages' URLs. A group can have a `link` of its own, and be `collapsed` |
| `socialLinks` | Links with an icon: `github` |
| `editLink` | A function from a page to the address where it is edited, such as its `filePath` in a repository |
| `lastUpdated` | Shows when each page was last updated: `true`, or a function that picks the pages |
| `footer` | The text at the bottom of every page |
| `notFound` | The 404 page's `title`, `text`, and `links` |
| `labels` | The theme's own words, such as for a site in another language |

The order of a sidebar's links is that of the links to the previous and next page.

## Frontmatter

| Key | Does |
|---|---|
| `layout: home` | Shows the page as a home page |
| `hero` | A home page's `name` (the site's title when left out), `text`, `tagline`, `image` (`src`, `alt`), and `actions` (`text`, `link`, `theme`: `brand` or `alt`) |
| `features` | A home page's cards, each with a `title`, `details`, `link`, and `linkText` |
| `editLink: false`, `lastUpdated: false`, `prev: false`, `next: false` | Leave out that part of the page's footer |

A home page's text follows its features.

## Components

`Badge` and `Button` are exported for the site's components. Its pages can use them once `enhanceApp` adds them to the app.

| Markdown | Shows |
|---|---|
| `<Badge>New</Badge>` | <Badge>New</Badge> |
| `<Badge type="warning">Beta</Badge>` | <Badge type="warning">Beta</Badge> |
| `<Button href="/">Home</Button>` | <Button href="/">Home</Button> |
| `<Button href="/" theme="alt">Home</Button>` | <Button href="/" theme="alt">Home</Button> |

## Search

With the plugin's [`search`](./configuration.md) option, the header has a search through every page's headings and text:

| Key | Does |
|---|---|
| <kbd>Ctrl</kbd> <kbd>K</kbd>, or <kbd>⌘</kbd> <kbd>K</kbd> on a Mac | Opens and closes it |
| <kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Enter</kbd> | Choose a result, and open it |

The index is made from the Markdown, so it doesn't have what components and expressions show. The browser loads it when the reader first opens the search.

## Styles

The theme's styles are in a cascade layer, so a site's own win without `!important`. Most sites only need to change some of the variables:

```css
/* theme/style.css, which theme/index.ts imports */
:root {
  --pr-link: #a35100;
  --pr-link-hover: #8f4700;
  --pr-brand: #b35900;
  --pr-brand-hover: #8f4700;
}

.dark {
  --pr-link: #ff9a3c;
  --pr-link-hover: #ffb066;
}
```

| Variables | Are for |
|---|---|
| `--pr-link`, `--pr-link-hover` | Links and what is current |
| `--pr-brand`, `--pr-brand-hover`, `--pr-on-brand` | Solid buttons, and the text on them |
| `--pr-text`, `--pr-text-muted` | Text |
| `--pr-bg`, `--pr-bg-soft`, `--pr-divider` | The page; cards, code, and the menu; lines |
| `--pr-soft`, `--pr-soft-hover`, `--pr-warning`, `--pr-warning-soft` | Badges, other buttons, and code within text |
| `--pr-font`, `--pr-font-mono` | Fonts |
| `--pr-width`, `--pr-gutter`, `--pr-header-height` | The layout |

`<html class="dark">` says that the page is dark. In a component, `useAppearance()` has `isDark` and `toggle()`; `isDark` is `false` until the component has mounted, as pages are prerendered without knowing.
