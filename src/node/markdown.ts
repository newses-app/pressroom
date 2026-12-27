import { attrs } from '@mdit/plugin-attrs';
import createMarkdownIt, {
  type MarkdownIt,
  type StateBlock,
  type StateCore,
  type Token,
} from 'markdown-it';
import type { Heading } from '../shared/page.ts';
import { SiteError } from './errors.ts';
import { readInclude } from './includes.ts';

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

/** The page being parsed. */
export interface MarkdownContext {
  /** The page's file and the source folder, as full paths with forward slashes. */
  file: string;
  srcDir: string;
  /** The URL a link should have instead of its own, such as for a link to a page's file. */
  resolveLink?: (href: string) => string | undefined;
}

export interface ParsedMarkdown {
  tokens: Token[];
  headings: Heading[];
  /** Every file the page includes, as full paths. */
  includes: string[];
  /** The page's `<script>` and `<style>` elements. */
  blocks: string[];
  /** What markdown-it's rules share, for rendering the tokens. */
  env: Env;
}

/** markdown-it's `env`: a page's, or an empty one for Markdown on its own. */
type Env = Partial<Pick<ParsedMarkdown, 'headings' | 'includes' | 'blocks'>> &
  Partial<Pick<MarkdownContext, 'srcDir' | 'resolveLink'>> & {
    /** The file being read, after those that include it. */
    files?: string[];
  };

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

const INCLUDE_RE = /^<!--\s*@include:\s*(\S.*?)\s*-->\s*$/;

/** A line `<!--@include: file.md#region-->` stands for that Markdown, headings and all. */
function include(state: StateBlock, line: number, _endLine: number, silent: boolean): boolean {
  if ((state.sCount[line] ?? 0) - state.blkIndent >= 4) return false;
  const start = (state.bMarks[line] ?? 0) + (state.tShift[line] ?? 0);
  const [, target] = INCLUDE_RE.exec(state.src.slice(start, state.eMarks[line])) ?? [];
  const { srcDir, files = [], includes } = state.env as Env;
  const from = files.at(-1);
  if (target === undefined || srcDir === undefined || from === undefined) return false;
  if (silent) return true;

  const { file, content } = readInclude(target, { from, srcDir });
  if (files.includes(file)) throw new SiteError(`${from} includes ${target}, which includes it`);
  includes?.push(file);
  files.push(file);
  const first = state.tokens.length;
  state.md.block.parse(content.replace(/\r\n?/g, '\n'), state.md, state.env, state.tokens);
  for (const token of state.tokens.slice(first)) token.level += state.level;
  files.pop();
  state.line = line + 1;
  return true;
}

const BLOCK_RE = /^\s*<(script|style)\b[^]*<\/\1\s*>\s*$/i;

/** Takes `<script>` and `<style>` out of the page's text, as a Vue template can't have them. */
function componentBlocks(state: StateCore): void {
  const { blocks } = state.env as Env;
  if (!blocks) return;
  state.tokens = state.tokens.filter((token) => {
    if (token.type !== 'html_block' || !BLOCK_RE.test(token.content)) return true;
    blocks.push(token.content.trim());
    return false;
  });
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
    const { headings } = state.env as Env;
    state.tokens.forEach((open, i) => {
      const inline = state.tokens[i + 1];
      if (open.type !== 'heading_open' || !inline?.children) return;
      const text = plainText(inline).trim();
      const base = String(open.attrGet('id') ?? slugify(text));
      let slug = base;
      for (let n = 1; used.has(slug); n++) slug = `${base}-${String(n)}`;
      used.add(slug);
      open.attrSet('id', slug);
      open.attrSet('tabindex', '-1');
      headings?.push({ level: Number(open.tag.slice(1)), id: slug, text });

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
  md.block.ruler.before('html_block', 'include', include, {
    alt: ['paragraph', 'reference', 'blockquote'],
  });
  md.core.ruler.after('block', 'component_blocks', componentBlocks);
  md.use(attrs);
  md.use(headingAnchors);

  const escape = md.utils.escapeHtml;
  // Pages compile as Vue templates: v-pre keeps `{{ }}` in code as it is written. Wide code and
  // tables scroll, which the keyboard can do only once they take focus.
  md.renderer.rules['fence'] = (tokens, idx) => {
    const token = tokens[idx];
    const lang = escape(token?.info.trim().split(/\s+/)[0] ?? '');
    return (
      `<div class="language-${lang}"><button title="Copy Code" class="copy"></button>` +
      `<span class="lang">${lang}</span>` +
      `<pre v-pre tabindex="0"><code>${escape(token?.content ?? '')}</code></pre></div>\n`
    );
  };
  md.renderer.rules['code_block'] = (tokens, idx) =>
    `<pre v-pre tabindex="0"><code>${escape(tokens[idx]?.content ?? '')}</code></pre>\n`;
  md.renderer.rules['code_inline'] = (tokens, idx, _options, _env, renderer) => {
    const token = tokens[idx];
    return token ? `<code v-pre${renderer.renderAttrs(token)}>${escape(token.content)}</code>` : '';
  };
  md.renderer.rules['table_open'] = () => '<table tabindex="0">\n';
  md.renderer.rules['link_open'] = (tokens, idx, options, env, renderer) => {
    const token = tokens[idx];
    const written = token?.attrGet('href');
    const href = written && ((env as Env).resolveLink?.(String(written)) ?? written);
    if (href) token?.attrSet('href', String(href));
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

/** Parses a page's Markdown, without its frontmatter. */
export function parseMarkdown(
  md: MarkdownIt,
  content: string,
  { file, srcDir, resolveLink }: MarkdownContext,
): ParsedMarkdown {
  const found = { headings: [], includes: [], blocks: [] };
  const env: Env = { ...found, srcDir, files: [file], ...(resolveLink && { resolveLink }) };
  return { ...found, tokens: md.parse(content, env), env };
}

/** The type of the block that carries a page's headings, which the plugin turns into a module. */
export const HEADINGS_BLOCK = 'headings';

/** A page as a Vue component with one root element, and the headings below its title. */
export function markdownToVue(md: MarkdownIt, page: ParsedMarkdown): string {
  const html = md.renderer.render(page.tokens, md.options, page.env);
  const headings = page.headings.filter((heading) => heading.level > 1);
  // No heading can end the block.
  const json = JSON.stringify(headings).replace(/</g, '\\u003c');
  return [
    `<template><div>${html}</div></template>`,
    ...page.blocks,
    ...(headings.length ? [`<${HEADINGS_BLOCK}>${json}</${HEADINGS_BLOCK}>`] : []),
  ]
    .map((block) => block + '\n')
    .join('');
}
