import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { build, createServer, type InlineConfig, type Rolldown, type ViteDevServer } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import type { Page, RenderedPage } from '../shared/page.ts';
import { dataModule, isPageRequest, pressroom, type PressroomOptions } from './plugin.ts';

describe('dataModule', () => {
  it('has each page with its component by URL, and quotes everything', () => {
    const page: Page = {
      url: '/a/',
      filePath: "a/it's.md",
      title: 'Say "hi"\u2028',
      description: '',
      frontmatter: {},
    };
    const code = dataModule({
      site: { title: 'S' },
      theme: '/t.ts',
      srcDir: '/src',
      pages: [page],
    });
    expect(code).toContain('import theme from "/t.ts";');
    expect(code).toContain(`pages: JSON.parse(${JSON.stringify(JSON.stringify([page]))})`);
    expect(code).toContain(`"/a/": () => import("/src/a/it's.md"),`);
  });
});

describe('isPageRequest', () => {
  const files = ['/app.html', '/photo.jpg', '/game/'];
  const pages = ['/', '/guide/', '/about.html', '/proxied/page.html'];
  const check = (
    url: string,
    { accept = 'text/html,*/*', method = 'GET', proxyKeys = [''] } = {},
  ) =>
    isPageRequest(
      { url, method, headers: { accept } },
      {
        isPage: (pathname) => pages.includes(pathname),
        isFile: (pathname) => files.includes(pathname),
        proxyKeys: proxyKeys.filter(Boolean),
      },
    );

  it('takes navigations to pages, and to URLs with nothing behind them', () => {
    for (const url of ['/', '/guide/?s=cat', '/about.html#team', '/missing', '/missing.html']) {
      expect(check(url), url).toBe(true);
    }
  });

  it('leaves files, assets, and other kinds of requests', () => {
    for (const url of ['/app.html', '/photo.jpg', '/game/', '/missing.jpg']) {
      expect(check(url), url).toBe(false);
    }
    expect(check('/', { accept: '*/*' })).toBe(false);
    expect(check('/', { method: 'POST' })).toBe(false);
  });

  it('leaves what the dev server proxies', () => {
    const proxyKeys = ['/widget', '^/api/.*', '/proxied/'];
    for (const url of ['/widget', '/widget/a', '/api/x', '/proxied/page.html']) {
      expect(check(url, { proxyKeys }), url).toBe(false);
    }
    expect(check('/widgets-guide/', { proxyKeys })).toBe(true);
  });
});

describe('a site', () => {
  const src = (file: string) => fileURLToPath(new URL(`../${file}`, import.meta.url));
  const cleanups: (() => unknown)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  const FILES = {
    'theme.ts': `
      import { h } from 'vue';
      import { Content, usePage } from '@newses/pressroom/client';
      export default {
        Layout: {
          setup() {
            const { page, pages, site } = usePage();
            return () => h('main', [
              h('nav', site.title + ': ' + pages.map((p) => p.title).join(', ')),
              page.value.isNotFound ? h('p', 'Nothing here') : h(Content),
            ]);
          },
        },
        enhanceApp: ({ app }) => {
          app.component('Hello', { props: ['name'], render() { return h('b', 'Hello ' + this.name); } });
          return { renderHead: () => '<style id="theme"></style>' };
        },
        head: (page, { site }) => ({ link: [{ rel: 'canonical', href: site.url + page.url }] }),
      };`,
    'pages/index.md': '---\ntitle: Home\n---\n\n{{ 1 + 1 }} `code`\n\n<Hello name="you" />\n',
    'pages/guide/install.md': '# Install\n\nRun it.\n',
    'pages/drafts/secret.md': '# Secret\n',
    'public/app.html': '<p>An app</p>',
  };

  function createSite(files: Record<string, string> = {}) {
    // Inside the repository, so the site finds Vue.
    const parent = path.join(src('..'), 'out');
    fs.mkdirSync(parent, { recursive: true });
    const root = fs.mkdtempSync(path.join(parent, 'site-'));
    cleanups.push(() => {
      fs.rmSync(root, { recursive: true, force: true });
    });
    const write = (file: string, text: string) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    };
    for (const [file, text] of Object.entries({ ...FILES, ...files })) write(file, text);
    const config = (options: Partial<PressroomOptions> = {}): InlineConfig => ({
      root,
      configFile: false,
      logLevel: 'silent',
      cacheDir: path.join(root, '.vite'),
      plugins: [
        vue(),
        pressroom({
          site: { title: 'Site', description: 'All of it', url: 'https://example.com', lang: 'nl' },
          theme: './theme.ts',
          srcDir: 'pages',
          exclude: ['drafts/**'],
          ...options,
        }),
        {
          // No browser loads these sites, and Vite would go on writing its dependency cache after
          // the server has closed.
          name: 'no-dependency-cache',
          configResolved(config) {
            Object.assign(config.environments['client']?.optimizeDeps ?? {}, {
              noDiscovery: true,
              include: [],
            });
          },
        },
      ],
      resolve: {
        alias: {
          '@newses/pressroom/client': src('client/index.ts'),
          '@newses/pressroom/server': src('client/entry-server.ts'),
        },
      },
    });
    return { root, write, config };
  }

  async function serve(config: InlineConfig) {
    const server = await createServer({ ...config, server: { port: 0, host: '127.0.0.1' } });
    cleanups.push(() => server.close());
    await server.listen();
    const { port } = server.httpServer?.address() as AddressInfo;
    const get = (url: string, accept = 'text/html') =>
      fetch(`http://127.0.0.1:${String(port)}${url}`, { headers: { accept } });
    return { server, get };
  }

  interface ServerModule {
    pages: Page[];
    render: (url: string) => Promise<RenderedPage>;
  }
  const loadServer = (server: ViteDevServer) =>
    server.ssrLoadModule('virtual:pressroom/server') as Promise<unknown> as Promise<ServerModule>;

  it('renders its pages on the server', async () => {
    const { server } = await serve(createSite().config());
    const { pages, render } = await loadServer(server);
    expect(pages.map((page) => page.url)).toEqual(['/guide/install.html', '/']);

    const home = await render('/');
    expect(home.url).toBe('/');
    expect(home.html).toContain('<nav>Site: Install, Home</nav>');
    expect(home.html).toContain('<p>2 <code>code</code></p>');
    expect(home.html).toContain('<b>Hello you</b>');
    expect(home.headTags.split('\n')).toEqual([
      '<title>Home | Site</title>',
      '<meta name="description" content="All of it" data-head>',
      '<link rel="canonical" href="https://example.com/" data-head>',
      '<style id="theme"></style>',
    ]);
    expect(home.modules.join()).toContain('pages/index.md');

    const missing = await render('/missing');
    expect(missing.url).toBe('/404.html');
    expect(missing.html).toContain('Nothing here');
  });

  it('answers page URLs with the shell in the dev server', async () => {
    const { get } = await serve(createSite().config());
    for (const url of ['/', '/guide/install.html', '/guide/install', '/missing']) {
      const response = await get(url);
      expect(response.status, url).toBe(200);
      const html = await response.text();
      expect(html, url).toContain('<html lang="nl">');
      expect(html, url).toContain('src="/@pressroom/client"');
      expect(html, url).toContain('/@vite/client');
    }
    expect(await (await get('/app.html')).text()).toContain('An app');

    const entry = await get('/@pressroom/client', '*/*');
    expect(entry.headers.get('content-type')).toContain('javascript');
    expect(await entry.text()).toContain('startClient(data)');
  });

  it('uses the HTML file of a site that has one', async () => {
    const { write, config } = createSite();
    write('blog.html', '<div id="app"></div><p>My shell</p>');
    const { get } = await serve(config({ template: './blog.html' }));
    expect(await (await get('/guide/install.html')).text()).toContain('My shell');
  });

  it('updates the page index when files and frontmatter change', async () => {
    const { root, write, config } = createSite();
    const { server } = await serve(config());
    const titles = async () => (await loadServer(server)).pages.map((page) => page.title);
    expect(await titles()).toEqual(['Install', 'Home']);

    write('pages/new.md', '# New\n');
    await expect.poll(titles, { timeout: 5000 }).toEqual(['Install', 'Home', 'New']);
    write('pages/new.md', '---\ntitle: "unfinished\n---\n');
    write('pages/new.md', '# Newer\n');
    await expect.poll(titles, { timeout: 5000 }).toEqual(['Install', 'Home', 'Newer']);
    fs.rmSync(path.join(root, 'pages/new.md'));
    await expect.poll(titles, { timeout: 5000 }).toEqual(['Install', 'Home']);
  });

  it('builds from the built-in shell, which has no file', async () => {
    const { output } = (await build({
      ...createSite().config(),
      build: { write: false },
    })) as Rolldown.RolldownOutput;
    const html = output.find((file) => file.fileName === 'index.html');
    expect(html?.type === 'asset' && String(html.source)).toMatch(
      /<html lang="nl">[^]*<script type="module" crossorigin src="\/assets\/[^"]+\.js">[^]*<!--ssr-outlet-->/,
    );
  });

  it("says when Vite's Vue plugin is missing", async () => {
    const { config } = createSite();
    const { plugins, ...rest } = config();
    await expect(createServer({ ...rest, plugins: plugins?.slice(1) ?? [] })).rejects.toThrow(
      'needs @vitejs/plugin-vue',
    );
  });
});
