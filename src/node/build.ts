import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  build as viteBuild,
  type InlineConfig,
  mergeConfig,
  type Plugin,
  type ResolvedConfig,
  type Rolldown,
} from 'vite';
import { NOT_FOUND_PAGE, type Page, type RenderedPage, type Site } from '../shared/page.ts';
import { describeDeadLinks, findDeadLinks } from './dead-links.ts';
import { SiteError } from './errors.ts';
import { feedFile, renderFeed } from './feed.ts';
import { checkTemplate, fillTemplate, renderPreloadLinks } from './html.ts';
import { findPressroom, SERVER_ENTRY, type PressroomOptions } from './plugin.ts';
import { toHtmlFile } from './routes.ts';
import { type BuildSession, sessionPlugin } from './session.ts';
import { renderSitemap } from './sitemap.ts';

type Render = (url: string) => Promise<RenderedPage>;

/** Where the site is. Everything else about its build is in its Vite config. */
export interface BuildOptions {
  /** The folder of the site. Defaults to the current one. */
  root?: string;
  /** The Vite config, when Vite wouldn't find it in `root`. */
  configFile?: string;
  /** Vite's mode. Defaults to `production`. */
  mode?: string;
  /** The folder to write, relative to `root`. Defaults to the Vite config's. */
  outDir?: string;
}

/**
 * Builds a site: the browser's files, every page as HTML, the sitemap, and the feed. Rejects when
 * a page can't be rendered or has a dead link.
 */
export async function build({ outDir, ...options }: BuildOptions = {}): Promise<void> {
  await buildSite(() => ({ ...options, ...(outDir && { build: { outDir } }) }));
}

/** `getConfig` is called for each of the two builds, as Vite's plugins serve one only. */
export async function buildSite(getConfig: () => InlineConfig): Promise<void> {
  const session: BuildSession = { data: new Map() };
  let config: ResolvedConfig | undefined;
  const run = async (overrides: InlineConfig, plugin: Partial<Plugin>) => {
    const plugins = [{ ...sessionPlugin(session), ...plugin }];
    const config = mergeConfig(mergeConfig(getConfig(), overrides), { plugins });
    const output = await viteBuild(config).catch(async (error: unknown) => {
      // Vite wraps what a plugin throws. Pages that can't be read say so themselves.
      await session.pages;
      throw error;
    });
    return (output as Rolldown.RolldownOutput).output;
  };

  await run(
    { build: { ssrManifest: true, watch: null } },
    {
      configResolved(resolved) {
        checkOptions(findPressroom(resolved).options);
        config = resolved;
      },
    },
  );
  if (!config) throw new Error('Vite did not resolve its config');
  const { root, logger } = config;
  const { options, template: templateFile } = findPressroom(config);
  const outDir = path.resolve(root, config.build.outDir);
  const pages = ((await session.pages) ?? []).map((entry) => entry.page);

  const shellFile = path.join(outDir, path.relative(root, templateFile));
  const template = fs.readFileSync(shellFile, 'utf8');
  checkTemplate(template, path.relative(root, templateFile));
  // Unless a page takes its place.
  fs.rmSync(shellFile);
  const manifest = takeManifest(outDir);

  // In the project, for its dependencies to resolve from there.
  fs.mkdirSync(config.cacheDir, { recursive: true });
  const serverDir = fs.mkdtempSync(path.join(config.cacheDir, 'pressroom-'));
  let rendered: { url: string; html: string }[];
  try {
    const output = await run(
      {
        // Its files are of no interest to anyone.
        ...(config.logLevel !== 'silent' && { logLevel: 'warn' }),
        build: {
          ssr: true,
          outDir: serverDir,
          emptyOutDir: true,
          copyPublicDir: false,
          manifest: false,
          ssrManifest: false,
          watch: null,
        },
      },
      {
        config(user) {
          // Merging would add this to the site's own inputs.
          user.build ??= {};
          user.build.rolldownOptions = { ...user.build.rolldownOptions, input: SERVER_ENTRY };
        },
      },
    );
    const entry = output.find((file) => file.type === 'chunk' && file.isEntry);
    if (!entry) throw new Error('The server build has no entry');
    const url = pathToFileURL(path.join(serverDir, entry.fileName)).href;
    const { render } = (await import(/* @vite-ignore */ url)) as { render: Render };

    rendered = [];
    for (const url of new Set([...pages.map((page) => page.url), NOT_FOUND_PAGE.url])) {
      const page = await renderAt(url, render);
      const preloadLinks = renderPreloadLinks(page.modules, manifest, template);
      const html = fillTemplate(template, { ...page, preloadLinks });
      write(outDir, toHtmlFile(url), html);
      rendered.push({ url, html });
    }
  } finally {
    fs.rmSync(serverDir, { recursive: true, force: true });
  }
  logger.info(`Rendered ${String(rendered.length)} pages`);

  const { site, sitemap, feed } = options;
  if (hasUrl(site)) {
    if (sitemap) {
      const sitemapOptions = sitemap === true ? {} : sitemap;
      write(outDir, 'sitemap.xml', renderSitemap(pages, site.url, sitemapOptions));
    }
    if (feed) {
      const feedOptions = feed === true ? {} : feed;
      write(outDir, feedFile(feedOptions), renderFeed(pages, site, feedOptions));
    }
  }
  await options.buildEnd?.({ outDir, pages });

  // Last, as pages may link to anything written before.
  const dead = findDeadLinks(rendered, { outDir, ignore: options.ignoreDeadLinks });
  if (dead.size) throw new SiteError(describeDeadLinks(dead));
}

const hasUrl = (site: Site): site is Site & { url: string } => Boolean(site.url);

function checkOptions({ site, sitemap, feed }: PressroomOptions): void {
  if ((sitemap || feed) && !hasUrl(site)) {
    throw new SiteError(`The ${sitemap ? 'sitemap' : 'feed'} needs the site's \`url\``);
  }
}

/** Reads Vite's SSR manifest and removes it: it isn't for visitors. */
function takeManifest(outDir: string): Record<string, string[]> {
  const folder = path.join(outDir, '.vite');
  const file = path.join(folder, 'ssr-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, string[]>;
  fs.rmSync(file);
  // A site may have asked for Vite's other manifest, which is there too.
  if (fs.readdirSync(folder).length === 0) fs.rmdirSync(folder);
  return manifest;
}

async function renderAt(url: string, render: Render): Promise<RenderedPage> {
  try {
    return await render(url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Can't render ${url}: ${reason}`, { cause: error });
  }
}

function write(outDir: string, name: string, text: string): void {
  const file = path.join(outDir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/** What `buildEnd` gets, once the site is written. */
export interface BuildEndContext {
  /** The build's folder, as a full path. */
  outDir: string;
  pages: Page[];
}
