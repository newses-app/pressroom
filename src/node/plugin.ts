import fs from 'node:fs';
import path from 'node:path';
import type { Api as VuePluginApi } from '@vitejs/plugin-vue';
import type { MarkdownIt } from 'markdown-it';
import { normalizePath, type Plugin, type ResolvedConfig, type ViteDevServer } from 'vite';
import { NOT_FOUND_PAGE, type Page, type Site } from '../shared/page.ts';
import type { BuildEndContext } from './build.ts';
import { isDataLoader, openLoader, type OpenLoader } from './data-loader.ts';
import { SiteError } from './errors.ts';
import type { FeedOptions } from './feed.ts';
import { createMarkdown, markdownToVue, type MarkdownOptions } from './markdown.ts';
import { createPageFilter, loadPages, parseFrontmatter, toPage } from './pages.ts';
import type { PageSource } from './pages.ts';
import { type BuildSession, findSession } from './session.ts';
import { CLIENT_ENTRY, defaultShell } from './shell.ts';
import type { SitemapOptions } from './sitemap.ts';

const NAME = 'pressroom';
const PACKAGE = '@newses/pressroom';
export const SERVER_ENTRY = 'virtual:pressroom/server';
const DATA = 'virtual:pressroom/data';
const VIRTUAL_IDS = new Set([CLIENT_ENTRY, SERVER_ENTRY, DATA]);
const resolved = (id: string) => '\0' + id;

export interface PressroomOptions {
  site: Site;
  /** The module whose default export is the site's `Theme`, relative to Vite's root. */
  theme: string;
  /** The folder of Markdown pages, relative to Vite's root. Defaults to the root. */
  srcDir?: string;
  /** The file served as its folder's URL. Defaults to `index.md`. */
  indexFile?: string;
  /** Globs of Markdown files that aren't pages, relative to `srcDir`. */
  exclude?: string[];
  /**
   * The HTML file around every page, relative to Vite's root. Defaults to `index.html`, or to a
   * built-in one when that doesn't exist.
   */
  template?: string;
  markdown?: MarkdownOptions;
  /** Writes `sitemap.xml`, which needs the site's `url`. */
  sitemap?: boolean | SitemapOptions;
  /** Writes an RSS feed, which needs the site's `url`. */
  feed?: boolean | FeedOptions;
  /** Paths on the site that a build doesn't have but its host does: whole ones, or patterns. */
  ignoreDeadLinks?: (string | RegExp)[];
  /** Runs once a build has written the site, before it checks the links. */
  buildEnd?: (context: BuildEndContext) => void | Promise<void>;
}

/** What the build needs from the plugin in the site's Vite config. */
interface PressroomApi {
  options: PressroomOptions;
  /** The page shell, as a full path. */
  template: string;
}

export function findPressroom(config: ResolvedConfig): PressroomApi {
  const plugin = config.plugins.find(({ name }) => name === NAME) as
    Plugin<PressroomApi> | undefined;
  if (!plugin?.api) throw new SiteError('The Vite config has no pressroom() among its plugins');
  return plugin.api;
}

/** The module that hands the runtime the theme, the site, and its pages. */
export function dataModule(options: {
  site: Site;
  theme: string;
  srcDir: string;
  pages: Page[];
}): string {
  const literal = (value: unknown) => JSON.stringify(value);
  const components = options.pages.map(
    (page) =>
      `    ${literal(page.url)}: () => import(${literal(path.posix.join(options.srcDir, page.filePath))}),\n`,
  );
  return (
    `import theme from ${literal(options.theme)};\n` +
    `export const data = {\n` +
    `  theme,\n` +
    `  site: ${literal(options.site)},\n` +
    `  pages: JSON.parse(${literal(literal(options.pages))}),\n` +
    `  components: {\n${components.join('')}  },\n` +
    `};\n`
  );
}

/** Whether a dev server proxy key covers the path: those starting with `^` are patterns. */
function matchesProxy(pathname: string, key: string): boolean {
  if (key.startsWith('^')) return new RegExp(key).test(pathname);
  return pathname === key || pathname.startsWith(key.endsWith('/') ? key : key + '/');
}

/**
 * Whether the dev server answers a request with the page shell: navigations to a page, or to a
 * URL that nothing else serves, which gets the site's 404 page.
 */
export function isPageRequest(
  request: {
    method?: string | undefined;
    url?: string | undefined;
    headers: { accept?: string | undefined };
  },
  {
    isPage,
    isFile,
    proxyKeys = [],
  }: {
    isPage: (pathname: string) => boolean;
    isFile: (pathname: string) => boolean;
    proxyKeys?: string[];
  },
): boolean {
  if (request.method !== 'GET' || !request.headers.accept?.includes('text/html')) return false;
  const pathname = (request.url ?? '/').split(/[?#]/)[0] ?? '/';
  if (proxyKeys.some((key) => matchesProxy(pathname, key))) return false;
  if (isPage(pathname)) return true;
  if (isFile(pathname)) return false;
  return pathname.endsWith('/') || ['', '.html'].includes(path.posix.extname(pathname));
}

/** Serves a folder of Markdown as a Vue site, in the dev server and in builds. */
export function pressroom(options: PressroomOptions): Plugin<PressroomApi> {
  const { site, indexFile = 'index.md', exclude = [], template = 'index.html' } = options;
  const md: MarkdownIt = createMarkdown(options.markdown);

  // Known once Vite has resolved its root.
  let root: string;
  let source: PageSource;
  let theme: string;
  let templateFile: string;
  let isPageFile: (filePath: string) => boolean;
  /** Set in the build command. */
  let session: BuildSession | undefined;
  /** The data loaders the dev server has run, by file. */
  const loaders = new Map<string, OpenLoader>();
  /** Set in the dev server. */
  let watch: ((files: string[]) => void) | undefined;

  let index: Promise<Page[]> | undefined;
  const getPages = () => {
    index ??=
      session?.pages ??
      loadPages(source).catch((error: unknown) => {
        // Reads the files again next time, when they may be fixed.
        index = undefined;
        throw error;
      });
    if (session) session.pages = index;
    return index;
  };

  /** The page file a module id or watched path names, relative to `srcDir`. */
  const pageFile = (id: string): string | undefined => {
    const file = normalizePath(id);
    if (!file.startsWith(source.srcDir + '/')) return undefined;
    const filePath = file.slice(source.srcDir.length + 1);
    return isPageFile(filePath) ? filePath : undefined;
  };

  const shell = () =>
    fs.existsSync(templateFile) ? fs.readFileSync(templateFile, 'utf8') : defaultShell(site);

  const loadData = async (file: string) => {
    const loader = await openLoader(file);
    loaders.set(file, loader);
    // Vite watches only its own root.
    watch?.(loader.roots.filter((folder) => !folder.startsWith(normalizePath(root) + '/')));
    return loader.run();
  };

  const reload = (server: ViteDevServer) => {
    for (const environment of Object.values(server.environments)) {
      const module = environment.moduleGraph.getModuleById(resolved(DATA));
      if (module) environment.moduleGraph.invalidateModule(module);
    }
    server.ws.send({ type: 'full-reload' });
  };

  return {
    name: NAME,
    enforce: 'pre',
    api: {
      options,
      get template() {
        return templateFile;
      },
    },

    config(config, { isSsrBuild }) {
      const { input } = config.build?.rolldownOptions ?? {};
      const inputs = typeof input === 'string' ? [input] : Object.values(input ?? {});
      return {
        // Vite would answer any URL with the home page, rather than the site's 404 page.
        appType: config.appType ?? 'mpa',
        ...(isSsrBuild || input ? {} : { build: { rolldownOptions: { input: template } } }),
        // The site and the runtime must share one copy of each.
        resolve: { dedupe: ['vue', 'vue-router'] },
        optimizeDeps: {
          exclude: [PACKAGE],
          include: ['vue', 'vue-router'],
          // Vite would look for dependencies in the page shell, which may have no file.
          entries: [...inputs, path.posix.normalize(options.theme)],
        },
        ssr: { noExternal: [PACKAGE] },
      };
    },

    configResolved(config) {
      root = config.root;
      const fromRoot = (file: string) => normalizePath(path.resolve(root, file));
      source = { srcDir: fromRoot(options.srcDir ?? '.'), indexFile, exclude, md };
      theme = fromRoot(options.theme);
      templateFile = fromRoot(template);
      isPageFile = createPageFilter(source);
      session = findSession(config);

      const vue = config.plugins.find((plugin) => plugin.name === 'vite:vue') as
        Plugin<VuePluginApi> | undefined;
      if (!vue?.api) {
        throw new SiteError(`${PACKAGE} needs @vitejs/plugin-vue: add vue() to Vite's plugins`);
      }
      vue.api.include = [
        vue.api.include ?? /\.vue$/,
        new RegExp(`^${escapeRegExp(source.srcDir)}/.*\\.md$`),
      ].flat();
    },

    resolveId(id) {
      if (VIRTUAL_IDS.has(id)) return resolved(id);
      // Lets a build start from the built-in shell, which has no file.
      const isShell = normalizePath(path.resolve(root, id)) === templateFile;
      return isShell && !fs.existsSync(templateFile) ? templateFile : undefined;
    },

    async load(id) {
      switch (id) {
        case resolved(CLIENT_ENTRY):
          return (
            `import { startClient } from '${PACKAGE}/client';\n` +
            `import { data } from '${DATA}';\n` +
            `void startClient(data);\n`
          );
        case resolved(SERVER_ENTRY):
          return (
            `import { renderPage } from '${PACKAGE}/server';\n` +
            `import { data } from '${DATA}';\n` +
            `export const { pages } = data;\n` +
            `export const render = (url) => renderPage(data, url);\n`
          );
        case resolved(DATA):
          return dataModule({ site, theme, srcDir: source.srcDir, pages: await getPages() });
        case templateFile:
          return shell();
      }
      if (!isDataLoader(id)) return undefined;
      const data = session?.data.get(id) ?? loadData(id);
      session?.data.set(id, data);
      return data;
    },

    transform(code, id) {
      if (pageFile(id) === undefined) return undefined;
      return { code: markdownToVue(md, parseFrontmatter(code).content), map: null };
    },

    // Vite keeps this hook for now, and its newer `hotUpdate` can't change what plugin-vue reads.
    async handleHotUpdate(context) {
      const filePath = pageFile(context.file);
      if (filePath === undefined) return undefined;
      const text = await context.read();
      const updated = toPage(filePath, text, source);
      const pages = await getPages();
      const known = pages.find((page) => page.filePath === filePath);
      if (known) {
        const { lastUpdated: _, ...entry } = known;
        // Every page may show another's title or frontmatter, so those reload.
        if (JSON.stringify(entry) !== JSON.stringify(updated)) {
          Object.assign(known, updated);
          reload(context.server);
          return [];
        }
      }
      // A change to the text alone replaces the page's component, and leaves the layout as it is.
      context.read = () => markdownToVue(md, parseFrontmatter(text).content);
      return undefined;
    },

    configureServer(server) {
      const logError = (error: unknown) => {
        server.config.logger.error(String(error));
      };
      // Adding a folder again makes the watcher scan it again, and miss files created meanwhile.
      const watched = new Set<string>();
      watch = (files) => {
        const added = files.filter((file) => !watched.has(file));
        for (const file of added) watched.add(file);
        server.watcher.add(added);
      };
      server.watcher.on('all', (event, file) => {
        if ((event === 'add' || event === 'unlink') && pageFile(file) !== undefined) {
          index = undefined;
          reload(server);
        }
        const changed = normalizePath(file);
        // Watched again if it returns.
        if (event === 'unlink' || event === 'unlinkDir') watched.delete(changed);
        for (const [id, loader] of loaders) {
          if (!loader.isWatched(changed)) continue;
          for (const environment of Object.values(server.environments)) {
            const module = environment.moduleGraph.getModuleById(id);
            if (!module) continue;
            // Reloading alone would keep the data of a loader that is still running.
            environment.moduleGraph.invalidateModule(module);
            environment.reloadModule(module).catch(logError);
          }
        }
      });

      const { publicDir } = server.config;
      const shellUrl = '/' + path.posix.relative(normalizePath(root), templateFile);
      const isFile = (pathname: string) => {
        const file = decode(pathname) + (pathname.endsWith('/') ? 'index.html' : '');
        return [root, publicDir]
          .filter(Boolean)
          .map((folder) => path.join(folder, file))
          .some(
            (candidate) =>
              normalizePath(candidate) !== templateFile &&
              fs.statSync(candidate, { throwIfNoEntry: false })?.isFile(),
          );
      };
      const proxyKeys = Object.keys(server.config.server.proxy ?? {});
      server.middlewares.use((request, response, next) => {
        const respond = async () => {
          const urls = new Set((await getPages()).map((page) => page.url));
          const isPage = (pathname: string) => urls.has(pathname);
          if (!isPageRequest(request, { isPage, isFile, proxyKeys })) {
            next();
            return;
          }
          const html = await server.transformIndexHtml(shellUrl, shell(), request.url);
          response.setHeader('Content-Type', 'text/html');
          response.end(html);
        };
        respond().catch(next);
      });
    },

    configurePreviewServer(server) {
      const outDir = path.resolve(root, server.config.build.outDir);
      const exists = (pathname: string) => fs.existsSync(path.join(outDir, pathname));
      // Once Vite has looked for the file, as hosts do.
      return () => {
        server.middlewares.use((request, response, next) => {
          const pathname = decode((request.url ?? '/').split(/[?#]/)[0] ?? '/');
          const isPage = pathname.endsWith('.html') && exists(pathname);
          if (isPage || !exists(NOT_FOUND_PAGE.url)) {
            next();
            return;
          }
          response.statusCode = 404;
          response.setHeader('Content-Type', 'text/html');
          response.end(fs.readFileSync(path.join(outDir, NOT_FOUND_PAGE.url)));
        });
      };
    },
  };
}

function escapeRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

function decode(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}
