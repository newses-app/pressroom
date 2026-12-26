import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { MarkdownIt } from 'markdown-it';
import { createFilter } from 'vite';
import { parse } from 'yaml';
import type { Page } from '../shared/page.ts';
import { firstHeading } from './markdown.ts';
import { toUrl } from './routes.ts';

const run = promisify(execFile);

const FRONTMATTER_RE = /^---\r?\n(?:([\s\S]*?)\r?\n)??---(?:\r?\n|$)/;
const SKIPPED_FOLDERS = new Set(['node_modules', 'dist']);
const CONCURRENT_GIT_PROCESSES = 16;

export interface PageSource {
  /** Absolute, with forward slashes. */
  srcDir: string;
  indexFile: string;
  /** Globs relative to `srcDir`. */
  exclude: string[];
  md: MarkdownIt;
}

export function parseFrontmatter(source: string): {
  frontmatter: Record<string, unknown>;
  content: string;
} {
  const match = FRONTMATTER_RE.exec(source);
  if (!match) return { frontmatter: {}, content: source };
  const frontmatter: unknown = parse(match[1] ?? '') ?? {};
  if (typeof frontmatter !== 'object' || Array.isArray(frontmatter)) {
    throw new Error('Frontmatter must be a list of `key: value` pairs');
  }
  return {
    frontmatter: frontmatter as Record<string, unknown>,
    content: source.slice(match[0].length),
  };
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

/** A page's index entry, from its file's text. */
export function toPage(
  filePath: string,
  text: string,
  { indexFile, md }: Pick<PageSource, 'indexFile' | 'md'>,
): Page {
  let parsed: ReturnType<typeof parseFrontmatter>;
  try {
    parsed = parseFrontmatter(text);
  } catch (error) {
    throw new Error(`${filePath}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
  const { frontmatter, content } = parsed;
  return {
    url: toUrl(filePath, indexFile),
    filePath,
    title: toText(frontmatter['title']) || firstHeading(md, content),
    description: toText(frontmatter['description']),
    frontmatter,
  };
}

/** YAML reads `title: 2024` as a number. */
function toText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export async function loadPages(source: PageSource): Promise<Page[]> {
  const files = listMarkdownFiles(source);
  const pages: Page[] = [];
  for (let i = 0; i < files.length; i += CONCURRENT_GIT_PROCESSES) {
    const batch = files.slice(i, i + CONCURRENT_GIT_PROCESSES).map(async (filePath) => {
      const file = path.join(source.srcDir, filePath);
      const page = toPage(filePath, fs.readFileSync(file, 'utf8'), source);
      return { ...page, lastUpdated: await lastUpdated(file) };
    });
    pages.push(...(await Promise.all(batch)));
  }
  return pages;
}
