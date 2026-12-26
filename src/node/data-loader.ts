import fs from 'node:fs';
import path from 'node:path';
import { createFilter, normalizePath, runnerImport } from 'vite';

/** The default export of a `*.data.ts` file. */
export interface DataLoader<Data = unknown> {
  /** Globs of the files the data comes from, relative to the loader. */
  watch?: string | string[];
  /** Returns the data, which must survive JSON. Gets the files `watch` matches, as full paths. */
  load: (watchedFiles: string[]) => Data | Promise<Data>;
}

/** Gives a data loader its types. */
export function defineLoader<Data>(loader: DataLoader<Data>): DataLoader<Data> {
  return loader;
}

/** A module whose `data` export is what its loader returned: `posts.data.ts`, `.mjs`, or `.js`. */
export function isDataLoader(id: string): boolean {
  return /\.data\.m?[jt]s$/.test(id) && !id.includes('/node_modules/');
}

export interface OpenLoader {
  /** The folders and files that change the data. */
  roots: string[];
  /** Whether a change to a file, given with forward slashes, changes the data. */
  isWatched: (file: string) => boolean;
  /** Runs the loader, for the code of the module that stands in for it. */
  run: () => Promise<string>;
}

export async function openLoader(file: string): Promise<OpenLoader> {
  const { module, dependencies } = await runnerImport<{ default?: Partial<DataLoader> }>(file);
  const { load, watch = [] } = module.default ?? {};
  if (typeof load !== 'function') {
    throw new Error(`${file} needs a default export with a load() function`);
  }
  const folder = path.posix.dirname(file);
  const globs = [watch].flat();
  const imported = dependencies.map((dependency) => normalizePath(dependency));
  const matches = createFilter(globs, undefined, { resolve: folder });
  return {
    roots: [...globs.map((glob) => path.posix.join(folder, globRoot(glob))), ...imported],
    isWatched: (changed) => imported.includes(changed) || (globs.length > 0 && matches(changed)),
    async run() {
      const files = fs
        .globSync(globs, { cwd: folder })
        .map((match) => path.posix.join(folder, normalizePath(match)));
      const data: unknown = await load([...new Set(files)].sort());
      return `export const data = JSON.parse(${JSON.stringify(JSON.stringify(data ?? null))});\n`;
    },
  };
}

/** The part of a glob before its first wildcard. */
function globRoot(glob: string): string {
  const segments = glob.split('/');
  const wildcard = segments.findIndex((segment) => /[*?[\]{}()!]/.test(segment));
  return segments.slice(0, wildcard === -1 ? undefined : wildcard).join('/');
}
