import { attrs } from '@mdit/plugin-attrs';
import createMarkdownIt, { type MarkdownIt, type StateBlock, type Token } from 'markdown-it';

// The slugs VitePress makes, so links to a heading survive a move from it.
// eslint-disable-next-line no-control-regex -- control characters are what it strips
const CONTROL_RE = /[\u0000-\u001f]/g;
const SPECIAL_RE = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g;
const COMBINING_RE = /[\u0300-\u036F]/g;

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(COMBINING_RE, '')
    .replace(CONTROL_RE, '')
    .replace(SPECIAL_RE, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase();
}

const EXTERNAL_URL_RE = /^(?:[a-z]+:|\/\/)/i;
const COMPONENT_TAG_RE = /^<\/?[A-Z][A-Za-z0-9]*(?=\s|\/?>|$)/;

/**
 * A line starting with a component's tag starts an HTML block that runs to the next blank line,
 * even when the tag itself spans lines.
 */
function componentBlock(
  state: StateBlock,
  startLine: number,
  endLine: number,
  silent: boolean,
): boolean {
  const indent = (line: number) => state.sCount[line] ?? 0;
  if (indent(startLine) - state.blkIndent >= 4) return false;
  const start = (state.bMarks[startLine] ?? 0) + (state.tShift[startLine] ?? 0);
  if (!COMPONENT_TAG_RE.test(state.src.slice(start, state.eMarks[startLine]))) return false;
  if (silent) return true;

  let nextLine = startLine + 1;
  while (nextLine < endLine && !state.isEmpty(nextLine) && indent(nextLine) >= state.blkIndent) {
    nextLine++;
  }
  const token = state.push('html_block', '', 0);
  token.map = [startLine, nextLine];
  token.content = state.getLines(startLine, nextLine, state.blkIndent, true);
  state.line = nextLine;
  return true;
}

function plainText(inline: Token | undefined): string {
  return (inline?.children ?? [])
    .filter((token) => token.type === 'text' || token.type === 'code_inline')
    .map((token) => token.content)
    .join('');
}

/** Gives headings an id, a tabindex, and a permalink. */
function headingAnchors(md: MarkdownIt): void {
  md.core.ruler.push('heading_anchor', (state) => {
    const used = new Set<string>();
    state.tokens.forEach((open, i) => {
      const inline = state.tokens[i + 1];
      if (open.type !== 'heading_open' || !inline?.children) return;
      const base = String(open.attrGet('id') ?? slugify(plainText(inline)));
      let slug = base;
      for (let n = 1; used.has(slug); n++) slug = `${base}-${String(n)}`;
      used.add(slug);
      open.attrSet('id', slug);
      open.attrSet('tabindex', '-1');

      const space = new state.Token('text', '', 0);
      space.content = ' ';
      const linkOpen = new state.Token('link_open', 'a', 1);
      linkOpen.attrs = [
        ['class', 'header-anchor'],
        ['href', `#${slug}`],
        ['aria-label', `Permalink to "${inline.content}"`],
      ];
      const symbol = new state.Token('html_inline', '', 0);
      symbol.content = '&ZeroWidthSpace;';
      inline.children.push(space, linkOpen, symbol, new state.Token('link_close', 'a', -1));
    });
  });
}

export interface MarkdownOptions {
  /** Adds the site's own markdown-it plugins and rules. */
  config?: (md: MarkdownIt) => void;
}

export function createMarkdown({ config }: MarkdownOptions = {}): MarkdownIt {
  const md = createMarkdownIt({ html: true, linkify: true });
  // Links `https://example.com`, not `example.com`.
  md.linkify.set({ fuzzyLink: false });

  md.block.ruler.before('html_block', 'vue_component', componentBlock, {
    alt: ['paragraph', 'reference', 'blockquote'],
  });
  md.use(attrs);
  md.use(headingAnchors);

  const escape = md.utils.escapeHtml;
  // Pages compile as Vue templates: v-pre keeps `{{ }}` in code as it is written.
  md.renderer.rules['fence'] = (tokens, idx) => {
    const token = tokens[idx];
    const lang = escape(token?.info.trim().split(/\s+/)[0] ?? '');
    return (
      `<div class="language-${lang}"><button title="Copy Code" class="copy"></button>` +
      `<span class="lang">${lang}</span>` +
      `<pre v-pre><code>${escape(token?.content ?? '')}</code></pre></div>\n`
    );
  };
  md.renderer.rules['code_block'] = (tokens, idx) =>
    `<pre v-pre><code>${escape(tokens[idx]?.content ?? '')}</code></pre>\n`;
  // Wide tables scroll, which the keyboard can do only once they take focus.
  md.renderer.rules['table_open'] = () => '<table tabindex="0">\n';
  md.renderer.rules['link_open'] = (tokens, idx, options, _env, renderer) => {
    const token = tokens[idx];
    const href = token?.attrGet('href');
    if (
      token &&
      href &&
      EXTERNAL_URL_RE.test(String(href)) &&
      token.attrIndex('target') < 0 &&
      token.attrIndex('download') < 0
    ) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noreferrer');
    }
    return renderer.renderToken(tokens, idx, options);
  };

  config?.(md);
  return md;
}

/** The text of the page's first `# ` heading, or an empty string. */
export function firstHeading(md: MarkdownIt, content: string): string {
  const tokens = md.parse(content, {});
  const index = tokens.findIndex((token) => token.type === 'heading_open' && token.tag === 'h1');
  // Without the space before the permalink.
  return index === -1 ? '' : plainText(tokens[index + 1]).trim();
}

/** A page's Markdown, without its frontmatter, as a Vue component with one root element. */
export function markdownToVue(md: MarkdownIt, content: string): string {
  return `<template><div>${md.render(content, {})}</div></template>\n`;
}
