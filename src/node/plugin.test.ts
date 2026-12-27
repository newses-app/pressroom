import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import {
  build,
  createServer,
  type InlineConfig,
  normalizePath,
  type Rolldown,
  type ViteDevServer,
} from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Page, RenderedPage } from '../shared/page.ts';
import { dataModule, isPageRequest } from './plugin.ts';
import { createSite as createSiteFiles } from './site.fixture.ts';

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

// Longer than the polls below, so a failing one says what it got.
describe('a site', { timeout: 20_000 }, () => {
  const cleanups: (() => unknown)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });
  const createSite = (files?: Record<string, string>) =>
    createSiteFiles((cleanup) => cleanups.push(cleanup), files);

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

  it('runs data loaders, again when what they watch changes', async () => {
    const { root, write, config } = createSite({
      'data/a.json': '"a"',
      'data/format.ts': `export const format = (text: string) => text.toUpperCase();`,
      'theme/letters.data.ts': `
        import fs from 'node:fs';
        import { format } from '../data/format.ts';
        declare const data: string[];
        export { data };
        export default {
          watch: '../data/*.json',
          load: (files: string[]) => files.map((f) => format(JSON.parse(fs.readFileSync(f, 'utf8')))),
        };`,
    });
    // Vite watches its root, and this data is outside of it.
    const options = { srcDir: '../pages', theme: '../theme.ts' };
    const { server } = await serve({ ...config(options), root: path.join(root, 'theme') });
    const letters = async () => {
      const module = await server.ssrLoadModule('/letters.data.ts');
      return module['data'] as string[];
    };
    expect(await letters()).toEqual(['A']);
    // Until the watcher has read the folder, it takes a change for how the file was.
    const watched = () => Object.values(server.watcher.getWatched()).flat();
    await expect.poll(watched).toEqual(expect.arrayContaining(['a.json', 'format.ts']));
    write('data/a.json', '"b"');
    await expect.poll(letters, { timeout: 5000 }).toEqual(['B']);
    write('data/c.json', '"c"');
    await expect.poll(letters, { timeout: 5000 }).toEqual(['B', 'C']);
    write('data/format.ts', `export const format = (text: string) => text + '!';`);
    await expect.poll(letters, { timeout: 5000 }).toEqual(['b!', 'c!']);
  });

  it('runs a data loader again when a file is added while it runs', async () => {
    const { root, write, config } = createSite({
      'data/a.json': '"a"',
      'theme/letters.data.ts': `
        import fs from 'node:fs';
        import path from 'node:path';
        export default {
          watch: '../data/*.json',
          load(files: string[]) {
            const letters = files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
            if (letters.join() === 'b') {
              fs.writeFileSync(path.join(path.dirname(files[0]!), 'c.json'), '"c"');
            }
            return letters;
          },
        };`,
    });
    const options = { srcDir: '../pages', theme: '../theme.ts' };
    const { server } = await serve({ ...config(options), root: path.join(root, 'theme') });
    const letters = async () => {
      const module = await server.ssrLoadModule('/letters.data.ts');
      return module['data'] as string[];
    };
    expect(await letters()).toEqual(['a']);
    const watched = () => Object.values(server.watcher.getWatched()).flat();
    await expect.poll(watched).toContain('a.json');

    const add = vi.spyOn(server.watcher, 'add');
    write('data/a.json', '"b"');
    await expect.poll(letters, { timeout: 5000 }).toEqual(['b', 'c']);
    // The watcher would miss files created while it scans the folder again.
    expect(add.mock.calls.flat(2)).not.toContain(normalizePath(path.join(root, 'data')));
  });

  it('gives a page its own scripts, styles, and headings', async () => {
    const { config } = createSite({
      'pages/index.md':
        '<script setup lang="ts">\nimport { data as names } from "./names.data.ts";\nconst all: string = names.join("+");\n</script>\n\n# Home\n\n## Names\n\n{{ all }}\n\n<style>\np { color: red }\n</style>\n',
      'pages/names.data.ts': 'export default { load: () => ["a", "b"] };',
      'theme.ts': `
        import { h } from 'vue';
        import { Content, usePage } from '@newses/pressroom/client';
        export default {
          Layout: {
            setup() {
              const { headings } = usePage();
              return () => [h(Content), h('nav', headings.value.map((x) => x.id).join())];
            },
          },
        };`,
    });
    const { server } = await serve(config());
    const { render } = await loadServer(server);
    const home = await render('/');
    expect(home.html).toContain('<p>a+b</p>');
    expect(home.html).toContain('<nav>names</nav>');
    expect((await render('/guide/install')).html).toContain('<nav></nav>');
    const script = await server.transformRequest('/pages/index.md');
    expect(script?.code).toMatch(/import [^\n]+\.md\?vue&type=style/);
  });

  it('shows what a page includes, as it changes', async () => {
    const { write, config } = createSite({
      'pages/index.md': '# Home\n\n<!--@include: ../notes/README.md#news-->\n',
      'notes/README.md': '<!-- #region news -->\nOne\n<!-- #endregion news -->\n',
      'theme.ts': `
        import { h } from 'vue';
        import { Content, usePage } from '@newses/pressroom/client';
        export default {
          Layout: () => [h(Content), h('nav', usePage().headings.value.map((x) => x.id).join())],
        };`,
    });
    const { server } = await serve(config());
    const html = async () => (await (await loadServer(server)).render('/')).html;
    expect(await html()).toContain('<p>One</p>');

    const send = vi.spyOn(server.ws, 'send');
    const note = (text: string) => {
      write('notes/README.md', `<!-- #region news -->\n${text}\n<!-- #endregion news -->\n`);
    };
    note('Two');
    await expect.poll(html, { timeout: 5000 }).toContain('<p>Two</p>');
    expect(send).not.toHaveBeenCalledWith({ type: 'full-reload' });
    note('## Three');
    await expect.poll(html, { timeout: 5000 }).toContain('<h2 id="three"');
    expect(await html()).toContain('<nav>three</nav>');
    note('## Four');
    await expect.poll(html, { timeout: 5000 }).toContain('<nav>four</nav>');
    expect(send).toHaveBeenCalledWith({ type: 'full-reload' });
  });

  it('indexes the text as it is when the browser asks for it', async () => {
    const { write, config } = createSite({
      'pages/index.md': '# Home\n\n<!--@include: ../notes/news.md-->\n',
      'notes/news.md': 'First\n',
    });
    const { server } = await serve(config({ search: true }));
    const index = async () =>
      (await server.transformRequest('virtual:pressroom/search'))?.code.toLowerCase();
    expect(await index()).toMatch(/first[^]*run|run[^]*first/);
    await expect
      .poll(() => Object.values(server.watcher.getWatched()).flat())
      .toEqual(expect.arrayContaining(['install.md', 'news.md']));
    write('pages/guide/install.md', '# Install\n\nStart it.\n');
    await expect.poll(index, { timeout: 5000 }).toContain('start');
    write('notes/news.md', 'Second\n');
    await expect.poll(index, { timeout: 5000 }).toContain('second');
  });

  it('updates a page that includes part of another page, along with that one', async () => {
    const install = (text: string) =>
      `# Install\n\n<!-- #region run -->\n${text}\n<!-- #endregion run -->\n`;
    const { write, config } = createSite({
      'pages/index.md': '# Home\n\n<!--@include: ./guide/install.md#run-->\n',
      'pages/guide/install.md': install('One'),
    });
    const { server } = await serve(config());
    const urls = ['/pages/guide/install.md', '/pages/index.md'];
    const code = async () =>
      (await Promise.all(urls.map((url) => server.transformRequest(url)))).map((it) => it?.code);
    expect(await code()).toEqual([expect.stringContaining('One'), expect.stringContaining('One')]);

    const watched = () => Object.values(server.watcher.getWatched()).flat();
    await expect.poll(watched).toContain('install.md');
    const updated: string[] = [];
    vi.spyOn(server.environments.client.hot, 'send').mockImplementation((payload: unknown) => {
      const { updates = [] } = payload as { updates?: { path: string }[] };
      updated.push(...updates.map((update) => update.path));
    });
    write('pages/guide/install.md', install('Two'));
    await expect.poll(() => [...updated].sort(), { timeout: 5000 }).toEqual([...urls].sort());
    expect(await code()).toEqual([expect.stringContaining('Two'), expect.stringContaining('Two')]);
  });

  it("says when Vite's Vue plugin is missing", async () => {
    const { config } = createSite();
    const { plugins, ...rest } = config();
    await expect(createServer({ ...rest, plugins: plugins?.slice(1) ?? [] })).rejects.toThrow(
      'needs @vitejs/plugin-vue',
    );
  });
});
