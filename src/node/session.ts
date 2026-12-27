import type { ResolvedConfig } from 'vite';
import type { PageEntry } from './pages.ts';

const NAME = 'pressroom:build';

/**
 * What the browser's and the server's builds of a site share. Each reads the Vite config afresh,
 * so gets a plugin of its own, but both must see the same pages and data.
 */
export interface BuildSession {
  pages?: Promise<PageEntry[]>;
  /** What each data loader returned, by the loader's file. */
  data: Map<string, Promise<string>>;
}

/** The plugin that hands a build's session to `pressroom()`. */
export function sessionPlugin(session: BuildSession) {
  return { name: NAME, api: session };
}

export function findSession(config: ResolvedConfig): BuildSession | undefined {
  return config.plugins.find((plugin) => plugin.name === NAME)?.api as BuildSession | undefined;
}
