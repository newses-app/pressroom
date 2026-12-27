import { describe, expect, it } from 'vitest';
import { createMarkdown, markdownToVue, parseMarkdown, slugify } from './markdown.ts';

const md = createMarkdown();
const render = (source: string) => md.render(source, {});

describe('slugify', () => {
  it('makes the slugs VitePress makes', () => {
    expect(slugify('Step 1: Request Widget Access')).toBe('step-1-request-widget-access');
    expect(slugify('Live Demos')).toBe('live-demos');
    expect(slugify('Café & Crème')).toBe('cafe-creme');
    expect(slugify('2024 Update')).toBe('_2024-update');
  });
});

describe('headings', () => {
  it('have an id, a tabindex, and a permalink', () => {
    expect(render('## Live Demos')).toBe(
      '<h2 id="live-demos" tabindex="-1">Live Demos <a class="header-anchor" href="#live-demos" aria-label="Permalink to &quot;Live Demos&quot;">&ZeroWidthSpace;</a></h2>\n',
    );
  });

  it('get distinct ids when repeated', () => {
    const html = render('## Tips\n\n## Tips\n\n## Tips');
    expect(html).toContain('id="tips"');
    expect(html).toContain('id="tips-1"');
    expect(html).toContain('id="tips-2"');
  });

  it('keep an id of their own', () => {
    expect(render('## Live Demos {#demos}')).toContain(
      '<h2 id="demos" tabindex="-1">Live Demos <a',
    );
  });
});

describe('links', () => {
  it('open other sites in a new tab', () => {
    expect(render('[x](https://example.com)')).toContain(
      '<a href="https://example.com" target="_blank" rel="noreferrer">x</a>',
    );
    expect(render('[x](mailto:a@example.com)')).toContain('target="_blank" rel="noreferrer"');
  });

  it('stay as they are within the site', () => {
    expect(render('[x](/guide/)')).toContain('<a href="/guide/">x</a>');
  });

  it('take {attributes}, and keep a target of their own', () => {
    expect(render('**[App](/app.html){target="_self"}**')).toContain(
      '<strong><a href="/app.html" target="_self">App</a></strong>',
    );
    expect(render('[x](https://example.com){target="_self"}')).toContain(
      '<a href="https://example.com" target="_self">x</a>',
    );
  });

  it('are made of bare URLs, but not of bare domains', () => {
    expect(render('see https://example.com now')).toContain(
      '<a href="https://example.com" target="_blank" rel="noreferrer">https://example.com</a>',
    );
    expect(render('see example.com now')).not.toContain('<a');
  });
});

describe('code', () => {
  it('has a copy button, and is not a Vue template', () => {
    expect(render('```html\n<b>{{ x }}</b>\n```')).toBe(
      '<div class="language-html"><button title="Copy Code" class="copy"></button><span class="lang">html</span>' +
        '<pre v-pre tabindex="0"><code>&lt;b&gt;{{ x }}&lt;/b&gt;\n</code></pre></div>\n',
    );
    expect(render('    {{ x }}')).toBe('<pre v-pre tabindex="0"><code>{{ x }}\n</code></pre>\n');
  });

  it('is not a Vue template within text either', () => {
    expect(render('Write `{{ <b> }}`{.new}')).toBe(
      '<p>Write <code v-pre class="new">{{ &lt;b&gt; }}</code></p>\n',
    );
  });

  it('may have no language', () => {
    expect(render('```\nplain\n```')).toContain(
      '<div class="language-"><button title="Copy Code" class="copy"></button><span class="lang"></span>',
    );
  });
});

it('makes tables focusable', () => {
  expect(render('| a |\n| - |\n| b |')).toContain('<table tabindex="0">');
});

describe('Vue components', () => {
  it('may have a tag that spans lines', () => {
    expect(render('<Question text="What?"\n  answer="This."/>\n\nNext')).toBe(
      '<Question text="What?"\n  answer="This."/>\n<p>Next</p>\n',
    );
  });

  it('may have Markdown between their tags', () => {
    const html = render('<Question text="Q">\nIntro\n\n**[Go](/app.html)**\n\n</Question>');
    expect(html).toContain('<Question text="Q">\nIntro\n');
    expect(html).toContain('<p><strong><a href="/app.html">Go</a></strong></p>');
    expect(html).toContain('</Question>');
  });

  it('stay inside the HTML around them', () => {
    const source =
      '<div style="border: 2px dashed #ddd;">\n  <Widget\n    data-file="1"\n  />\n</div>\n';
    expect(render(source)).toBe(source);
  });
});

it("lets a site add its own plugins, after Pressroom's", () => {
  const custom = createMarkdown({
    config: (it) => {
      it.renderer.rules['fence'] = () => '<pre>mine</pre>';
    },
  });
  expect(custom.render('```\nx\n```', {})).toBe('<pre>mine</pre>');
});

describe('a page', () => {
  const parse = (source: string) =>
    parseMarkdown(md, source, { file: '/site/a.md', srcDir: '/site' });
  const toVue = (source: string) => markdownToVue(md, parse(source));

  it('has its headings as text, with their ids', () => {
    expect(parse('# **C**hris `H`\n\n## Tips <Badge/>\n\n### Tips\n').headings).toEqual([
      { level: 1, id: 'chris-h', text: 'Chris H' },
      { level: 2, id: 'tips', text: 'Tips' },
      { level: 3, id: 'tips-1', text: 'Tips' },
    ]);
  });

  it('is a Vue component with one root element', () => {
    expect(toVue('# Hi\n').startsWith('<template><div><h1 id="hi"')).toBe(true);
    expect(toVue('Hi {{ name }}')).toBe('<template><div><p>Hi {{ name }}</p>\n</div></template>\n');
  });

  it('has the headings below its title in a block of their own', () => {
    expect(toVue('# Title\n\n## `</headings>` {#end}\n')).toMatch(
      /\n<headings>\[\{"level":2,"id":"end","text":"\\u003c\/headings>"\}\]<\/headings>\n$/,
    );
  });

  it('has its scripts and styles beside the template', () => {
    const script = '<script setup>\nimport A from "./A.vue";\n\nconst b = 1;\n</script>';
    const style = '<style scoped>\np { color: red }\n</style>';
    expect(toVue(`${script}\n\nText\n\n${style}\n`)).toBe(
      `<template><div><p>Text</p>\n</div></template>\n${script}\n${style}\n`,
    );
  });

  it('keeps scripts that are examples', () => {
    expect(toVue('```html\n<script setup></script>\n```\n')).toContain(
      '&lt;script setup&gt;&lt;/script&gt;',
    );
  });
});
