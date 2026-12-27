import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { MarkdownIt } from 'markdown-it';
import { createFilter } from 'vite';
import type { Heading, Page } from '../shared/page.ts';
import { SiteError } from './errors.ts';
import { parseFrontmatter } from './frontmatter.ts';
import { parseMarkdown, type ParsedMarkdown } from './markdown.ts';
import { parseFileLink, type RouteOptions, toUrl } from './routes.ts';

const run = promisify(execFile);

const SKIPPED_FOLDERS = new Set(['node_modules', 'dist']);
const CONCURRENT_GIT_PROCESSES = 16;

export interface PageSource extends RouteOptions {
  /** Absolute, with forward slashes. */
  srcDir: string;
  /** Globs relative to `srcDir`. */
  exclude: string[];
  md: MarkdownIt;
}

/** A page in the index, with what its text tells of it. */
export interface PageEntry {
  page: Page;
  headings: Heading[];
  /** The files its text includes, as full paths. */
  includes: string[];
}

/** Tells whether a path relative to `srcDir` is a page: Markdown, not excluded, not hidden. */
export function createPageFilter({
  srcDir,
  exclude,
}: Pick<PageSource, 'srcDir' | 'exclude'>): (filePath: string) => boolean {
  const included = createFilter(undefined, exclude, { resolve: srcDir });
  return (filePath) => {
    const folders = filePath.split('/').slice(0, -1);
    return (
      filePath.endsWith('.md') &&
      !folders.some(isSkippedFolder) &&
      included(path.posix.join(srcDir, filePath))
    );
  };
}

function isSkippedFolder(name: string): boolean {
  return name.startsWith('.') || SKIPPED_FOLDERS.has(name);
}

export function listMarkdownFiles(source: Pick<PageSource, 'srcDir' | 'exclude'>): string[] {
  const isPage = createPageFilter(source);
  const walk = (folder: string): string[] =>
    fs.readdirSync(path.join(source.srcDir, folder), { withFileTypes: true }).flatMap((entry) => {
      const filePath = path.posix.join(folder, entry.name);
      if (entry.isDirectory()) return isSkippedFolder(entry.name) ? [] : walk(filePath);
      return isPage(filePath) ? [filePath] : [];
    });
  return walk('').sort();
}

/** The file's last commit, or its modification time when it has none. */
async function lastUpdated(file: string): Promise<number> {
  try {
    const { stdout } = await run('git', ['log', '-1', '--pretty=%at', '--', path.basename(file)], {
      cwd: path.dirname(file),
    });
    if (stdout.trim()) return Number(stdout) * 1000;
  } catch {
    // Not a git checkout, or no git.
  }
  return Math.round(fs.statSync(file).mtimeMs);
}

/** Reads a page from its file's text. */
export function readPage(
  filePath: string,
  text: string,
  source: PageSource,
): PageEntry & { markdown: ParsedMarkdown } {
  let parsed: ReturnType<typeof parseFrontmatter>;
  try {
    parsed = parseFrontmatter(text);
  } catch (error) {
    throw new SiteError(`${filePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const { frontmatter, content } = parsed;
  const { srcDir, md } = source;
  const markdown = parseMarkdown(md, content, {
    file: path.posix.join(srcDir, filePath),
    srcDir,
    resolveLink(href) {
      const link = parseFileLink(href, filePath);
      return link && createPageFilter(source)(link.filePath)
        ? toUrl(link.filePath, source) + link.suffix
        : undefined;
    },
  });
  const { headings, includes } = markdown;
  const page: Page = {
    url: toUrl(filePath, source),
    filePath,
    title: toText(frontmatter['title']) || (headings.find(({ level }) => level === 1)?.text ?? ''),
    description: toText(frontmatter['description']),
    frontmatter,
  };
  return { page, headings, includes, markdown };
}

/** YAML reads `title: 2024` as a number. */
function toText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export async function loadPages(source: PageSource): Promise<PageEntry[]> {
  const files = listMarkdownFiles(source);
  const entries: PageEntry[] = [];
  for (let i = 0; i < files.length; i += CONCURRENT_GIT_PROCESSES) {
    const batch = files.slice(i, i + CONCURRENT_GIT_PROCESSES).map(async (filePath) => {
      const file = path.join(source.srcDir, filePath);
      const { page, headings, includes } = readPage(
        filePath,
        fs.readFileSync(file, 'utf8'),
        source,
      );
      return { page: { ...page, lastUpdated: await lastUpdated(file) }, headings, includes };
    });
    entries.push(...(await Promise.all(batch)));
  }
  const served = new Map<string, string>();
  for (const { page } of entries) {
    const other = served.get(page.url);
    if (other) throw new SiteError(`${other} and ${page.filePath} are both served at ${page.url}`);
    served.set(page.url, page.filePath);
  }
  return entries;
}
