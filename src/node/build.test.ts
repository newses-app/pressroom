import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { preview } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { buildSite } from './build.ts';
import type { PressroomOptions } from './plugin.ts';
import { createSite as createSiteFiles } from './site.fixture.ts';

describe('buildSite', () => {
  const cleanups: (() => unknown)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  function createSite(files: Record<string, string> = {}) {
    const site = createSiteFiles((cleanup) => cleanups.push(cleanup), files);
    const outDir = path.join(site.root, 'dist');
    const list = () =>
      fs
        .readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.relative(outDir, path.join(entry.parentPath, entry.name)))
        .sort();
    const read = (file: string) => fs.readFileSync(path.join(outDir, file), 'utf8');
    return { ...site, outDir, list, read };
  }

  it('writes every page as HTML, with the sitemap and feed', async () => {
    const { root, config, list, read, outDir } = createSite({
      'pages/index.md': '---\ntitle: Home\ndate: 2026-01-02\n---\n\n[Install](/guide/install)\n',
      'pages/a b.md':
        '# Spaced $& out\n\n```html\n<a href="/not-a-link">\n```\n\n[Extra](/extra.txt)\n',
    });
    const options: Partial<PressroomOptions> = {
      sitemap: true,
      feed: true,
      async buildEnd(context) {
        await fs.promises.writeFile(path.join(context.outDir, 'extra.txt'), 'x');
        expect(context).toMatchObject({ outDir, pages: [{ url: '/a%20b.html' }, {}, {}] });
      },
    };
    // The oldest target of the sites it was made for.
    await buildSite(() => ({ ...config(options), build: { target: 'es2018' } }));

    expect(list().filter((file) => !file.startsWith('assets/'))).toEqual([
      '404.html',
      'a b.html',
      'app.html',
      'extra.txt',
      'guide/install.html',
      'index.html',
      'rss.xml',
      'sitemap.xml',
    ]);
    const home = read('index.html');
    expect(home).toContain('<div id="app" data-page="/"><main>');
    expect(home).toContain('<title>Home | Site</title>');
    expect(home).toContain('<style id="theme"></style>');
    expect(home).toMatch(/<link rel="modulepreload" crossorigin href="\/assets\/pages-[^"]+\.js">/);
    expect(home).not.toContain('<!--ssr-outlet-->');
    expect(read('a b.html')).toContain('data-page="/a%20b.html"');
    expect(read('a b.html')).toContain('<title>Spaced $&amp; out | Site</title>');
    expect(read('404.html')).toContain('<p>Nothing here</p>');
    expect(read('sitemap.xml').match(/<loc>[^<]*/g)).toHaveLength(3);
    expect(read('rss.xml')).toContain('<pubDate>Fri, 02 Jan 2026 00:00:00 GMT</pubDate>');
    expect(fs.readdirSync(path.join(root, '.vite'))).toEqual([]);
  });

  it('runs a data loader once for both the browser and the server', async () => {
    const { config, list, read } = createSite({
      'pages/index.md': '<Random />\n',
      'random.data.js': 'export default { load: () => `n${Math.random()}n` };',
      'theme.ts': `
        import { h } from 'vue';
        import { Content } from '@newses/pressroom/client';
        import { data } from './random.data.js';
        export default {
          Layout: () => h(Content),
          enhanceApp: ({ app }) => void app.component('Random', () => h('p', data)),
        };`,
    });
    await buildSite(() => config());
    const number = /<p>(n0\.\d+n)<\/p>/.exec(read('index.html'))?.[1];
    expect(number).toBeDefined();
    const scripts = list().filter((file) => file.endsWith('.js'));
    expect(scripts.filter((file) => read(file).includes(String(number)))).toHaveLength(1);
  });

  it('indexes the pages for a search, in a script that no page starts with', async () => {
    const { config, list, read } = createSite({
      'theme.ts': `
        import { h } from 'vue';
        import { Content, useSearch } from '@newses/pressroom/client';
        export default { Layout: () => [h('i', typeof useSearch()), h(Content)] };`,
    });
    await buildSite(() => config({ search: true }));
    expect(read('index.html')).toContain('<i>function</i>');
    const isIndex = (file: string) => read(file).includes('documentIds');
    const [index, ...others] = list().filter((file) => file.endsWith('.js') && isIndex(file));
    expect(others).toEqual([]);
    expect(read(String(index))).toContain('/guide/install.html');
    expect(read('index.html')).not.toContain(String(index));

    await buildSite(() => config());
    expect(read('index.html')).toContain('<i>undefined</i>');
    expect(list().filter((file) => file.endsWith('.js') && isIndex(file))).toEqual([]);
  });

  it('keeps a page shell of the site’s own out of the build', async () => {
    const { write, config, list, read } = createSite();
    write(
      'shells/blog.html',
      '<head><!--headTags--></head><div id="app"><!--ssr-outlet--></div>' +
        '<script type="module" src="/@pressroom/client"></script><p>Mine</p>',
    );
    await buildSite(() => config({ template: 'shells/blog.html' }));
    expect(list()).not.toContain('shells/blog.html');
    expect(read('guide/install.html')).toMatch(/data-page="\/guide\/install.html"[^]*<p>Mine<\/p>/);
  });

  it('fails on dead links, once the site is written', async () => {
    const { config, list } = createSite({
      'pages/index.md': '[Gone](/gone.html) [App](/other-app/)\n',
    });
    await expect(buildSite(() => config({ ignoreDeadLinks: ['/other-app/'] }))).rejects.toThrow(
      /^Dead links:\n {2}\/gone\.html on \/$/,
    );
    expect(list()).toContain('index.html');
  });

  it('names the page that fails to render, and cleans up', async () => {
    const { root, config } = createSite({ 'pages/index.md': '{{ missing.value }}\n' });
    await expect(buildSite(() => config())).rejects.toThrow("Can't render /: ");
    expect(fs.readdirSync(path.join(root, '.vite'))).toEqual([]);
  });

  it('serves clean URLs, files at other paths, and links to files', async () => {
    const { config, list, read } = createSite({
      'pages/index.md': '[Install](./guide/install.md#run) [Record](/app/adr/1.md)\n',
      'pages/app/adr/1.md':
        '<script setup>\nconst one = 1;\n</script>\n\n# Record {{ one }}\n\n[Back](../../guide/install.md)\n\n<style>\nh1 { color: teal }\n</style>\n',
    });
    const rewrite = (file: string) => file.replace(/^app\//, 'contributing/');
    await buildSite(() => config({ cleanUrls: true, rewrite, sitemap: true }));

    expect(list().filter((file) => file.endsWith('.html') && file !== 'app.html')).toEqual([
      '404.html',
      'contributing/adr/1.html',
      'guide/install.html',
      'index.html',
    ]);
    expect(read('index.html')).toContain('<a href="/guide/install#run">');
    expect(read('index.html')).toContain('<a href="/contributing/adr/1">');
    const record = read('contributing/adr/1.html');
    expect(record).toContain('data-page="/contributing/adr/1"');
    expect(record).toContain('>Record 1 <');
    expect(record).toContain('<a href="/guide/install">');
    const styles = [...record.matchAll(/<link rel="stylesheet"[^>]* href="\/(.*?)"/g)];
    expect(styles.map(([, file]) => read(String(file))).join()).toContain('teal');
    expect(read('sitemap.xml')).toContain('<loc>https://example.com/contributing/adr/1</loc>');

    const server = await preview({ ...config(), preview: { port: 0, host: '127.0.0.1' } });
    cleanups.push(() => server.close());
    const { port } = server.httpServer.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${String(port)}/contributing/adr/1`);
    expect([response.status, await response.text()]).toEqual([200, record]);
  });

  it('says what is wrong with a page that it cannot read', async () => {
    const { config } = createSite({ 'pages/index.md': '<!--@include: ./gone.md-->\n' });
    await expect(buildSite(() => config())).rejects.toThrow(
      expect.objectContaining({
        name: 'SiteError',
        message: expect.stringMatching(/pages\/index\.md includes \.\/gone\.md, which/) as string,
      }),
    );
  });

  it('refuses a sitemap without the address of the site', async () => {
    const { config } = createSite();
    const options = { site: { title: 'Site' }, sitemap: true };
    await expect(buildSite(() => config(options))).rejects.toThrow(
      "The sitemap needs the site's `url`",
    );
  });

  it('is served by `vite preview` as hosts do, with the 404 page', async () => {
    const { config } = createSite();
    await buildSite(() => config());
    const server = await preview({ ...config(), preview: { port: 0, host: '127.0.0.1' } });
    cleanups.push(() => server.close());
    const { port } = server.httpServer.address() as AddressInfo;
    const get = async (url: string) => {
      const response = await fetch(`http://127.0.0.1:${String(port)}${url}`);
      return [response.status, /data-page="(.*?)"/.exec(await response.text())?.[1]];
    };
    expect(await get('/')).toEqual([200, '/']);
    expect(await get('/guide/install.html')).toEqual([200, '/guide/install.html']);
    expect(await get('/guide/install?a')).toEqual([200, '/guide/install.html']);
    expect(await get('/missing')).toEqual([404, '/404.html']);
    expect(await get('/missing.html')).toEqual([404, '/404.html']);
  });
});
