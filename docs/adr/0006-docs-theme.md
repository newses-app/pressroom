# 0006. The docs theme

- Status: Accepted
- Date: 2026-12-26

## Context
Documentation sites want a layout with navigation, an outline, and light and dark, without writing one. Those that move from VitePress use a small part of its default theme.

## Decision
- `docsTheme(options)`, from `@newses/pressroom/theme-docs`, returns a theme. Its options are values in the site's theme module, not in the Vite config, so they can be functions and patterns, and come from data loaders.
- The package has the theme's components as `.vue` files, which the site's own Vue plugin compiles, with declarations beside them.
- Its styles are in the cascade layer `pressroom`, so a site's own always win. Colours, fonts, and sizes are `--pr-*` variables.
- The sidebar is an HTML popover on narrow screens, and collapsed groups are `<details>`: the browser opens and closes them, before scripts load too.
- One inline script, the same on every page, sets `<html class="dark">` before the first paint. It reads the key VitePress stores the reader's choice under.
- The theme has what the sites that use it need. It isn't a copy of VitePress's, whose options, slots, and class names it doesn't have.

## Consequences
- A site that moves from VitePress rewrites its theme config, and its use of `--vp-*` variables and `VP*` components.
- Browsers from before popovers (2024) show the menu above the page on narrow screens.
- A content security policy needs one hash for the theme.
