# AGENTS.md

Pressroom (`@newses/pressroom`): a Vite plugin and build command that turn Markdown and Vue into prerendered documentation sites and blogs. A standalone package: it knows nothing of the sites that use it.

## Commands

| Command | Does |
|---|---|
| `nvm use` | Switch to Node 24 (`.nvmrc`), which development uses |
| `pnpm install` | Install dependencies |
| `pnpm check` | Lint, typecheck, format check, tests (run before every commit) |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format` | Individual steps |
| `pnpm build` | JavaScript, declarations, and the docs theme's components and styles in `dist/`, which is what npm gets |
| `pnpm test:sites` | Builds the package, then typechecks, builds, and tests the sites in `docs/` and `examples/` with it (CI runs it on Node 24 and 22) |
| `pnpm test:e2e` | Builds the package and `docs/`, then tests that site in Chromium, Firefox, and WebKit with Playwright, and with axe; `--project chromium` for one of them. `pnpm exec playwright install` gets the browsers |
| `pnpm --filter pressroom-docs dev` | The docs' dev server, with the package's last `pnpm build`; `example-custom-theme` for the example site |
| `pnpm pack --dry-run` | Builds, and lists the files npm would get |

## Code conventions

- The package supports Node 22.12 and later: `target`, `lib`, and `@types/node` match Node 22, though development runs on Node 24.
- TypeScript with erasable syntax only (no enums, namespaces, parameter properties), which Node runs directly; relative imports use the `.ts` extension, rewritten to `.js` in the build.
- Tests live next to code as `*.test.ts` (Vitest).
- `src/node/` runs in Node and is exported as `@newses/pressroom`. `src/client/` runs in the browser and when prerendering, without Node's types or modules, and is exported as `@newses/pressroom/client`. `src/shared/` is for both, with neither's types.
- `@newses/pressroom/server` renders pages. Only the modules the plugin generates import it.
- `src/client/` never imports the plugin's virtual modules: the generated entries pass it the site's data.
- `src/theme-docs/` is the docs theme, exported as `@newses/pressroom/theme-docs`. It uses only what `src/client/` exports, as other themes do. Sites compile its `.vue` files, so those stay free of anything a site would have to configure.
- The theme's styles are in `@layer pressroom`, use logical properties (`inline-start`, not `left`), and take colours from `--pr-*` variables. Its words are `labels`.
- Tests that need a site write one to `out/`, with `src/node/site.fixture.ts`. `*.fixture.ts` files stay out of the build.
- `e2e/` tests what needs a browser: hydration, navigation, search, and accessibility. A test there fails when the page logs an error or a warning, and new pages in `docs/` are tested without being named.
- `docs/` and `examples/` hold workspace packages that use the package's build, as other sites do. ESLint leaves them out, as their types need that build.
- `pressroom build` runs Vite twice, each time with a fresh Vite config, so with another instance of the plugin. What both must agree on goes in the `BuildSession`.
- A problem in the site itself is a `SiteError`: the command prints its message without a stack.
- A feature lands when a real site needs it. A new dependency for sites needs an ADR.
- Nothing about a particular site (names, URLs, brands) belongs in the code; it is an option.

## Release

`version` in `package.json` is the release being worked towards. A pushed tag publishes it, through `.github/workflows/publish.yml`:

| Tag | Publishes |
|---|---|
| `git tag v0.1.0-rc.2 origin/dev && git push origin v0.1.0-rc.2` | A release candidate of `version` 0.1.0, to npm's `next` dist-tag |
| `git push origin dev:main && git tag v0.1.0 origin/main && git push origin v0.1.0` | `version` itself, to `latest`; the commit must be on `main`. Raise `version` on `dev` afterwards |

npm configures trusted publishing only for packages that exist, so the first version is published by hand:

1. `npm login`, with two-factor authentication on.
2. `node scripts/release.ts v0.1.0-rc.1`, then `pnpm publish --access public --tag next --no-git-checks`, then `git restore package.json`.
3. On npmjs.com, in the package's settings, add a trusted publisher: GitHub Actions, this repository, workflow `publish.yml`, environment `npm`, with `npm publish` among its allowed actions. Then require two-factor authentication and disallow tokens.

## Commits

- Agents never commit, amend, or push on their own. Leave changes in the working tree for the maintainer's review, and commit only when asked.

## Docs map

| Doc | Owns |
|---|---|
| `README.md` | The npm page: what Pressroom is, the shortest site, and links to the guides |
| `docs/guide/getting-started.md` | A first site, and its commands |
| `docs/guide/pages.md` | Files, URLs, and frontmatter |
| `docs/guide/markdown.md` | The Markdown that pages can have |
| `docs/guide/data-loaders.md` | Data loaders |
| `docs/guide/docs-theme.md` | The docs theme: its options, frontmatter, components, and styles |
| `docs/guide/custom-theme.md` | The theme contract, and what `@newses/pressroom/client` exports |
| `docs/guide/configuration.md` | The plugin's options, the page shell, and the build command |
| `docs/guide/deploying.md` | What a site's host and CI need to do |
| `AGENTS.md` | Commands, conventions, releasing |
| `CONTRIBUTING.md` | The contribution workflow |
| `docs/adr/` | Decision history, which the docs site shows too |
| `.github/` | CI and publishing, security policy, issue forms, pull request template |

A new guide also goes in the sidebar, in `docs/theme/index.ts`. Put each new fact in the doc that owns it. Never state the same fact in two places.

## Doc rules

- Current state only. When something changes, edit the doc in place.
- No history, alternatives, rationale narratives, dates, or status in docs; decisions are ADRs.
- Tables and bullets. No preambles, summaries, or filler.

## ADRs

Write an ADR for decisions that change the architecture, the public API, the dependencies sites get, or the scope. Not for routine implementation choices.

- File: `docs/adr/NNNN-kebab-title.md`, next sequential number.
- Template: `# NNNN. Title`, then `Status`, `Date`, `Context`, `Decision`, `Consequences`. Keep to ~20 lines.
- Accepted ADRs are immutable. To change a decision, write a new ADR with `Supersedes NNNN` and set the old one's status to `Superseded by NNNN` (the only permitted edit).

## Tracking

Progress, TODOs, and open questions go in GitHub Issues, never in docs.
