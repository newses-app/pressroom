import { describe, expect, it } from 'vitest';
import { parseFrontmatter } from './frontmatter.ts';

describe('parseFrontmatter', () => {
  it('splits YAML frontmatter from the body', () => {
    const { frontmatter, content } = parseFrontmatter(
      '---\ntitle: Hi\nid: 7832\ntags:\n- a\n---\n\n# Body\n',
    );
    expect(frontmatter).toEqual({ title: 'Hi', id: 7832, tags: ['a'] });
    expect(content).toBe('\n# Body\n');
  });

  it('keeps dates as the text they are written as', () => {
    const date = (text: string) =>
      parseFrontmatter(`---\ndate: ${text}\n---\n`).frontmatter['date'];
    expect(date('2016-01-13 12:16:39 -0500')).toBe('2016-01-13 12:16:39 -0500');
    expect(date('2025-09-29')).toBe('2025-09-29');
  });

  it('takes a page without frontmatter, or with an empty one', () => {
    expect(parseFrontmatter('# Only body')).toEqual({ frontmatter: {}, content: '# Only body' });
    expect(parseFrontmatter('---\n---\nBody\n\n---\n')).toEqual({
      frontmatter: {},
      content: 'Body\n\n---\n',
    });
  });

  it('ends at a line of its own, and reads Windows line ends', () => {
    expect(parseFrontmatter('---\r\ntitle: a---\r\n---\r\nBody')).toEqual({
      frontmatter: { title: 'a---' },
      content: 'Body',
    });
  });

  it('refuses frontmatter that has no keys', () => {
    expect(() => parseFrontmatter('---\n- a\n---\n')).toThrow('key: value');
  });
});
