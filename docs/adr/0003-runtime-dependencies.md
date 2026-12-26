# 0003. Three runtime dependencies

- Status: Accepted
- Date: 2026-12-25

## Context
What Pressroom depends on, every site installs and has to keep free of advisories. It needs a Markdown parser, a YAML parser for frontmatter, and a way to manage the document's head.

## Decision
- `markdown-it` parses Markdown, with `@mdit/plugin-attrs` for `{target="_self"}` and the like: VitePress uses the same parser and syntax, so existing pages keep working.
- `yaml` parses frontmatter. It leaves dates as text.
- The head manager is Pressroom's own: titles, meta, links, and scripts take one small module.
- Anything else a site wants from Markdown, such as image sizes, diagrams, or highlighting, it adds through `markdown.config`.

## Consequences
- Sites install few packages for Pressroom.
- markdown-it's API is part of Pressroom's: its next major version is one for Pressroom too.
