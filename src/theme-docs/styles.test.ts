import fs from 'node:fs';
import { expect, it } from 'vitest';

const files = fs
  .readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(vue|css)$/.test(file));

const stylesOf = (file: string) => {
  const text = fs.readFileSync(`${import.meta.dirname}/${file}`, 'utf8');
  const styles = file.endsWith('.css')
    ? text
    : (/<style[^>]*>([^]*)<\/style>/.exec(text)?.[1] ?? '');
  return styles.replace(/\/\*[^]*?\*\//g, '');
};

it.each(files)('%s has no left or right, for languages of either direction', (file) => {
  const physical =
    /(?:^|[\s;{])(?:left|right|(?:margin|padding|border)-(?:left|right)[\w-]*|(?:text-align|float):\s*(?:left|right))\b/g;
  expect(stylesOf(file).match(physical)).toBeNull();
});

it.each(files)("%s leaves the last word to the site's own styles", (file) => {
  expect(stylesOf(file).replace(/^\s*@layer pressroom \{[^]*\}\s*$/, '')).toBe('');
});
