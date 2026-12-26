import fs from 'node:fs';
import path from 'node:path';
import type { Api as VuePluginApi } from '@vitejs/plugin-vue';
import type { MarkdownIt } from 'markdown-it';
import { normalizePath, type Plugin, type ViteDevServer } from 'vite';
import type { Page, Site } from '../shared/page.ts';
import { createMarkdown, markdownToVue, type MarkdownOptions } from './markdown.ts';
import { createPageFilter, loadPages, parseFrontmatter, toPage } from './pages.ts';
import type { PageSource } from './pages.ts';
import { CLIENT_ENTRY, defaultShell } from './shell.ts';

const PACKAGE = '@newses/pressroom';
const SERVER_ENTRY = 'virtual:pressroom/server';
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
export function pressroom(options: PressroomOptions): Plugin {
  const { site, indexFile = 'index.md', exclude = [], template = 'index.html' } = options;
  const md: MarkdownIt = createMarkdown(options.markdown);

  // Known once Vite has resolved its root.
  let root: string;
  let source: PageSource;
  let theme: string;
  let templateFile: string;
  let isPageFile: (filePath: string) => boolean;

  let index: Promise<Page[]> | undefined;
  const getPages = () => {
    index ??= loadPages(source).catch((error: unknown) => {
      // Reads the files again next time, when they may be fixed.
      index = undefined;
      throw error;
    });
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

  const reload = (server: ViteDevServer) => {
    for (const environment of Object.values(server.environments)) {
      const module = environment.moduleGraph.getModuleById(resolved(DATA));
      if (module) environment.moduleGraph.invalidateModule(module);
    }
    server.ws.send({ type: 'full-reload' });
  };

  return {
    name: 'pressroom',
    enforce: 'pre',

    config(config, { isSsrBuild }) {
      const { input } = config.build?.rolldownOptions ?? {};
      const inputs = typeof input === 'string' ? [input] : Object.values(input ?? {});
      return {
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

      const vue = config.plugins.find((plugin) => plugin.name === 'vite:vue') as
        Plugin<VuePluginApi> | undefined;
      if (!vue?.api) {
        throw new Error(`${PACKAGE} needs @vitejs/plugin-vue: add vue() to Vite's plugins`);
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
            `await startClient(data);\n`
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
        default:
          return undefined;
      }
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
      server.watcher.on('all', (event, file) => {
        if ((event === 'add' || event === 'unlink') && pageFile(file) !== undefined) {
          index = undefined;
          reload(server);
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
