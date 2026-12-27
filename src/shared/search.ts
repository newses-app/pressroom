/** The part of a page under one of its headings, or above the first. */
export interface SearchSection {
  /** The URL that shows it. */
  id: string;
  title: string;
  /** The titles it is under: the page's, and those of the headings above it. */
  titles: string[];
  text: string;
}

/** What MiniSearch needs to know of an index, both to write it and to read it back. */
export const INDEX_OPTIONS = {
  fields: ['title', 'titles', 'text'],
  storeFields: ['title', 'titles'],
} satisfies Record<string, (keyof SearchSection)[]>;
