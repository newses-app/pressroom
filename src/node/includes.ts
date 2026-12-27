import fs from 'node:fs';
import path from 'node:path';
import { SiteError } from './errors.ts';
import { parseFrontmatter } from './frontmatter.ts';

const REGION_RE = /^\s*<!--\s*#?(end)?region\s+([\w-]+)\s*-->\s*$/;

/** The lines between a region's markers, or `undefined` when the text has no such region. */
function findRegion(text: string, name: string): string | undefined {
  const lines = text.split(/\r?\n/);
  const marker = (end: boolean) => (line: string) => {
    const match = REGION_RE.exec(line);
    return match?.[2] === name && Boolean(match[1]) === end;
  };
  const start = lines.findIndex(marker(false));
  const length = lines.slice(start + 1).findIndex(marker(true));
  return start === -1 || length === -1
    ? undefined
    : lines.slice(start + 1, start + 1 + length).join('\n');
}

/**
 * Reads what `<!--@include: target-->` names: a Markdown file without its frontmatter, or a region
 * of one (`file.md#region`). A target is relative to the file that names it, or to `srcDir` when it
 * starts with `@/`.
 */
export function readInclude(
  target: string,
  { from, srcDir }: { from: string; srcDir: string },
): { file: string; content: string } {
  const [name = '', region] = target.split('#');
  const file = name.startsWith('@/')
    ? path.posix.join(srcDir, name.slice(2))
    : path.posix.join(path.posix.dirname(from), name);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    throw new SiteError(`${from} includes ${target}, which doesn't exist`);
  }
  const text = fs.readFileSync(file, 'utf8');
  if (region === undefined) return { file, content: parseFrontmatter(text).content };
  const content = findRegion(text, region);
  if (content === undefined) {
    throw new SiteError(`${from} includes ${target}, but the file has no region "${region}"`);
  }
  return { file, content };
}
