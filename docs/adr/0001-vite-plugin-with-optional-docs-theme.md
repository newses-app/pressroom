# 0001. A Vite plugin with an optional docs theme, in one package

- Status: Accepted
- Date: 2026-12-25

## Context
Sites that prerender Markdown with Vue come in two shapes: those with a layout of their own, often sharing components and a dev server with an app, and documentation sites that want a ready-made layout with navigation and search. VitePress serves both, but owns the Vite configuration, and its stable release stays on an old Vite major.

## Decision
- Pressroom is a Vite plugin the site adds to its own configuration, and a command that builds and prerenders the site.
- The core has no layout or styles. A documentation theme ships in the same package behind its own export, and sites that don't import it get none of it.
- Vite, Vue, Vue Router, and Vite's Vue plugin are peer dependencies. Libraries only the theme needs are optional peers.
- Content conventions follow VitePress where a site relies on them (heading anchors, includes, data loaders). The API is Pressroom's own.

## Consequences
- One version, one changelog, and one npm publisher for the core and the theme.
- A theme change releases the core too.
- A site upgrades Vite and Vue on its own schedule, within the supported majors.
