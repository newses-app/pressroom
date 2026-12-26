// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHead, type HeadInput, renderHeadTags, useHead } from './head.ts';

const flush = async () => {
  await nextTick();
  await nextTick();
};

function mountWith(setup: () => void) {
  const app = createApp(
    defineComponent({
      setup() {
        setup();
        return () => h('div');
      },
    }),
  );
  app.use(createHead());
  app.mount(document.createElement('div'));
}

function render(...inputs: HeadInput[]) {
  const head = createHead();
  for (const input of inputs) head.add(input);
  return renderHeadTags(head);
}

const marked = (selector: string) => [...document.head.querySelectorAll(`${selector}[data-head]`)];
const contents = () => marked('meta').map((element) => element.getAttribute('content'));

describe('renderHeadTags', () => {
  it('merges entries: later titles and meta win, and the character set and viewport lead', () => {
    const html = render(
      {
        title: 'Old',
        meta: [
          { name: 'description', content: 'first' },
          { property: 'og:type', content: 'article' },
        ],
        link: [{ rel: 'icon', href: '/favicon.ico' }],
      },
      {
        title: 'New',
        titleTemplate: '%s | Site',
        meta: [
          { name: 'description', content: 'second' },
          { name: 'viewport', content: 'width=device-width' },
          { charset: 'utf-8' },
        ],
      },
    );
    expect(html.split('\n')).toEqual([
      '<meta charset="utf-8" data-head>',
      '<meta name="viewport" content="width=device-width" data-head>',
      '<title>New | Site</title>',
      '<meta name="description" content="second" data-head>',
      '<meta property="og:type" content="article" data-head>',
      '<link rel="icon" href="/favicon.ico" data-head>',
    ]);
  });

  it('reads getters and refs when it renders', () => {
    const title = ref('Loading');
    const head = createHead();
    head.add(() => ({ title: title.value, meta: [{ name: 'description', content: title }] }));
    title.value = 'Loaded';
    expect(renderHeadTags(head)).toBe(
      '<title>Loaded</title>\n<meta name="description" content="Loaded" data-head>',
    );
  });

  it('escapes attributes, titles, and scripts', () => {
    const data = { name: '</script><!--x' };
    const [title, meta, script] = render({
      title: '<b>Tom & Jerry</b>',
      meta: [{ name: 'description', content: 'Say "hi" <now> & later' }],
      script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(data) }],
    }).split('\n');
    expect(title).toBe('<title>&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;</title>');
    expect(meta).toContain('content="Say &quot;hi&quot; &lt;now&gt; &amp; later"');
    const doc = new DOMParser().parseFromString(script ?? '', 'text/html');
    const content = doc.querySelector('script')?.textContent ?? '';
    expect(content).toBe('{"name":"\\u003c/script>\\u003c!--x"}');
    expect(JSON.parse(content)).toEqual(data);
  });

  it('keeps a $ in a title', () => {
    expect(render({ title: 'From $& to $$', titleTemplate: '%s | Site' })).toBe(
      '<title>From $&amp; to $$ | Site</title>',
    );
  });

  it('leaves out null and false attributes, and writes true without a value', () => {
    expect(render({ script: [{ src: '/a.js', async: true, defer: false, nonce: null }] })).toBe(
      '<script src="/a.js" async data-head></script>',
    );
  });

  it('refuses invalid attribute names', () => {
    expect(() => render({ meta: [{ 'onload="x"': 'y' }] })).toThrow('Invalid head attribute name');
  });

  it('writes noscript content as it is', () => {
    expect(render({ noscript: [{ innerHTML: '<img src="/x">' }] })).toBe(
      '<noscript data-head><img src="/x"></noscript>',
    );
  });
});

describe('useHead in the browser', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.title = '';
  });

  it('fails outside a site', () => {
    const app = createApp({
      setup() {
        useHead({ title: 'x' });
        return () => null;
      },
    });
    app.config.warnHandler = () => undefined;
    expect(() => app.mount(document.createElement('div'))).toThrow('Pressroom site');
  });

  it('adopts the tags of a prerendered page', async () => {
    const input: HeadInput = {
      title: 'Search',
      meta: [{ charset: 'utf-8' }, { name: 'description', content: 'Find it' }],
      link: [{ rel: 'icon', href: '/favicon.ico' }],
      script: [{ type: 'application/ld+json', innerHTML: '{"a":1}' }],
    };
    document.head.innerHTML = render(input);
    const before = marked('*');
    expect(before).toHaveLength(4);

    mountWith(() => {
      useHead(input);
    });
    await flush();
    expect(document.title).toBe('Search');
    expect(marked('*')).toEqual(before);
  });

  it('changes only what changed', async () => {
    const title = ref('Loading');
    mountWith(() => {
      useHead(() => ({
        title: title.value,
        titleTemplate: '%s | Site',
        meta: [{ name: 'description', content: `About ${title.value}` }],
        script: [{ type: 'text/plain', innerHTML: 'kept' }],
      }));
    });
    await flush();
    const [script] = marked('script');
    expect(document.title).toBe('Loading | Site');

    title.value = 'Loaded';
    await flush();
    expect(document.title).toBe('Loaded | Site');
    expect(contents()).toEqual(['About Loaded']);
    expect(marked('script')).toEqual([script]);
  });

  it("removes stale tags of its own, but not the page shell's", async () => {
    document.head.innerHTML =
      '<meta name="description" content="old" data-head><meta name="keep" content="shell">';
    mountWith(() => {
      useHead({
        meta: [{ name: 'description', content: 'new' }],
        noscript: [{ innerHTML: '<p>x</p>' }],
      });
    });
    await flush();
    expect(contents()).toEqual(['new']);
    expect(document.head.querySelector('meta[name="keep"]')).not.toBeNull();
    expect(document.head.querySelector('noscript')).toBeNull();
  });

  it("removes a component's tags when it unmounts", async () => {
    const show = ref(true);
    const Child = defineComponent({
      setup() {
        useHead({ meta: [{ name: 'robots', content: 'noindex' }] });
        return () => h('span');
      },
    });
    const app = createApp({
      setup() {
        useHead({ title: 'Page' });
        return () => (show.value ? h(Child) : h('div'));
      },
    });
    app.use(createHead());
    app.mount(document.createElement('div'));
    await flush();
    expect(contents()).toEqual(['noindex']);

    show.value = false;
    await flush();
    expect(contents()).toEqual([]);
    expect(document.title).toBe('Page');
  });
});
