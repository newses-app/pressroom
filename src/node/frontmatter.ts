import { parse } from 'yaml';

const FRONTMATTER_RE = /^---\r?\n(?:([\s\S]*?)\r?\n)??---(?:\r?\n|$)/;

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
