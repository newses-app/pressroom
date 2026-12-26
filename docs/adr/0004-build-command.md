# 0004. A build command around two Vite builds

- Status: Accepted
- Date: 2026-12-25

## Context
A prerendered site needs a build for the browser, a build for the server, and then every page rendered with both. Vite can run all of that inside `vite build` through its environment API, which is still changing.

## Decision
- `pressroom build`, or `build()` from Node, runs Vite's `build()` for the browser and then for the server, and renders the pages one after another.
- Each build reads the site's Vite config afresh, as `isSsrBuild` may change it and Vite's plugins serve one build only. `build()` therefore takes where the config is, not a config.
- The page index and the results of data loaders are made once and shared, so the browser hydrates what the server rendered.
- Vite itself serves the site: `vite` in development, and `vite preview` for the build.
- Whatever else a site wants written goes in `buildEnd`, not in an option for each file.

## Consequences
- `vite build` alone gives a site without prerendered pages.
- The orchestration is one file, `src/node/build.ts`, to replace when the environment API is stable.
