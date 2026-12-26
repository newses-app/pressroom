import { describe, expect, it } from 'vitest';
import { checkTemplate, fillTemplate, renderPreloadLinks } from './html.ts';
import { defaultShell } from './shell.ts';

const TEMPLATE =
  '<head><!--preload-links--><!--headTags--></head><div class="a" id="app"><!--ssr-outlet--></div>';
const fill = (page: Partial<Parameters<typeof fillTemplate>[1]>) =>
  fillTemplate(TEMPLATE, { url: '/', html: '', headTags: '', preloadLinks: '', ...page });

describe('fillTemplate', () => {
  it('fills each marker, and puts the URL on #app', () => {
    const page = { url: '/a&b/', html: '<p>hi</p>', headTags: '<title>T</title>' };
    expect(fill(page)).toBe(
      '<head><title>T</title></head><div class="a" id="app" data-page="/a&amp;b/"><p>hi</p></div>',
    );
  });

  it('leaves the page alone: $ patterns, markers, and ids', () => {
    const html = '<p>$&amp; $$50, $\' and $`</p><!--headTags--><i id="app"></i>';
    expect(fill({ html, headTags: '<title>T</title>' })).toContain(`data-page="/">${html}</div>`);
  });
});

describe('checkTemplate', () => {
  it('accepts the built-in shell, and says what others lack', () => {
    expect(() => {
      checkTemplate(defaultShell({ title: 'S' }), 'index.html');
    }).not.toThrow();
    expect(() => {
      checkTemplate('<!--headTags--><div id="application"></div>', 'site.html');
    }).toThrow('site.html needs an element with id="app", and <!--ssr-outlet--> in that element');
  });
});

describe('renderPreloadLinks', () => {
  const manifest = {
    'a.vue': ['/assets/main.js', '/assets/style.css', '/assets/img.png'],
    'main.js': ['/assets/main-dep.js'],
    'b.vue': ['/assets/other.woff2', '/assets/main.js'],
  };

  it('links each script and style once, dependencies first', () => {
    expect(renderPreloadLinks(['a.vue', 'b.vue', 'c.vue'], manifest, '').split('\n')).toEqual([
      '<link rel="modulepreload" crossorigin href="/assets/main-dep.js">',
      '<link rel="modulepreload" crossorigin href="/assets/main.js">',
      '<link rel="stylesheet" href="/assets/style.css">',
    ]);
  });

  it('skips what the page shell has', () => {
    const template = '<link rel="stylesheet" href="/assets/style.css">';
    expect(renderPreloadLinks(['a.vue'], manifest, template)).not.toContain('style.css');
  });
});
