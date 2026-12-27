import MiniSearch from 'minisearch';
import { expect, it, vi } from 'vitest';
import { INDEX_OPTIONS, type SearchSection } from '../shared/search.ts';
import { createSearch, type SearchModule } from './search.ts';

const section = (id: string, title: string, titles: string[], text: string): SearchSection => ({
  id,
  title,
  titles,
  text,
});

function searchData(): SearchModule {
  const index = new MiniSearch<SearchSection>(INDEX_OPTIONS);
  index.addAll([
    section('/use', 'Use', [], 'Back up before you install a new version.'),
    section('/install', 'Install', [], 'Run it.'),
    section('/install#linux', 'Linux', ['Install'], 'Any distribution'),
  ]);
  return { MiniSearch, index: JSON.stringify(index) };
}

it('finds parts of pages by their titles and text, titles first', async () => {
  const search = await createSearch(() => Promise.resolve(searchData()))();
  expect(search('inst').map(({ url }) => url)).toEqual(['/install', '/use', '/install#linux']);
  expect(search('Distrubution')).toEqual([
    { url: '/install#linux', title: 'Linux', titles: ['Install'], terms: ['distribution'] },
  ]);
  expect(search('')).toEqual([]);
});

it('loads the index once, and again after a failure', async () => {
  const load = vi.fn(() => Promise.resolve(searchData()));
  load.mockRejectedValueOnce(new Error('offline'));
  const open = createSearch(load);
  await expect(open()).rejects.toThrow('offline');
  expect(await open()).toBe(await open());
  expect(load).toHaveBeenCalledTimes(2);
});
