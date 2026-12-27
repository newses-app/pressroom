/** Splits a title into the words that a search matched and the text between them. */
export function highlight(text: string, terms: string[]): { text: string; isMatch: boolean }[] {
  const matched = new Set(terms);
  // The words MiniSearch reads.
  return text
    .split(/([\s\p{Z}\p{P}]+)/u)
    .filter(Boolean)
    .map((word) => ({ text: word, isMatch: matched.has(word.toLowerCase()) }));
}

/** The position `step` places on in a list, which goes round. */
export function move(position: number, step: number, length: number): number {
  return length ? (position + step + length) % length : 0;
}
