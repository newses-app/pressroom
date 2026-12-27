import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import type { InlineConfig } from 'vite';
import { pressroom, type PressroomOptions } from './plugin.ts';

// A small site for tests to serve and build.

const src = (file: string) => fileURLToPath(new URL(`../${file}`, import.meta.url));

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

/** Writes the site, with other files or changed ones, to a folder that `onCleanup` gets the removal of. */
export function createSite(
  onCleanup: (cleanup: () => void) => void,
  files: Record<string, string> = {},
) {
  // Inside the repository, so the site finds Vue.
  const parent = path.join(src('..'), 'out');
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, 'site-'));
  onCleanup(() => {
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
        '@newses/pressroom/theme-docs': src('theme-docs/index.ts'),
      },
    },
  });
  return { root, write, config };
}
