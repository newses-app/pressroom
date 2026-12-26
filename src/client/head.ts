import {
  type App,
  getCurrentScope,
  inject,
  type InjectionKey,
  type MaybeRefOrGetter,
  nextTick,
  onScopeDispose,
  toValue,
  watch,
} from 'vue';

// The document's head: useHead() entries merged into title, meta, link, script, and noscript tags,
// rendered to text on the server and patched in the browser.

type AttrValue = string | number | boolean | null | undefined;

/** A tag's attributes; those that are `null`, `undefined`, or `false` are left out. */
export type HeadAttrs = Record<string, MaybeRefOrGetter<AttrValue>>;
/** `innerHTML` is written as it is: never put a visitor's input in it. */
export type HeadContentAttrs = HeadAttrs & { innerHTML?: MaybeRefOrGetter<string | undefined> };

export interface HeadEntry {
  title?: MaybeRefOrGetter<string | undefined>;
  /** Wraps the title, whose place is `%s`. */
  titleTemplate?: MaybeRefOrGetter<string | undefined>;
  meta?: MaybeRefOrGetter<HeadAttrs[] | undefined>;
  link?: MaybeRefOrGetter<HeadAttrs[] | undefined>;
  script?: MaybeRefOrGetter<HeadContentAttrs[] | undefined>;
  noscript?: MaybeRefOrGetter<HeadContentAttrs[] | undefined>;
}

export type HeadInput = MaybeRefOrGetter<HeadEntry | undefined>;

type ListTag = 'meta' | 'link' | 'script' | 'noscript';
type ResolvedAttrs = Record<string, AttrValue>;
interface ResolvedEntry extends Record<ListTag, ResolvedAttrs[]> {
  title: string | undefined;
  titleTemplate: string | undefined;
}
interface Tag {
  tag: ListTag | 'title';
  attrs: Record<string, string>;
  content: string;
}

export interface Head {
  install: (app: App) => void;
  /** Adds an entry, and returns what removes it. */
  add: (input: HeadInput) => () => void;
  tags: () => Tag[];
  schedulePatch: () => void;
}

const HEAD_KEY: InjectionKey<Head> = Symbol('pressroom head');
const MARKER = 'data-head';
const ATTR_NAME = /^[a-zA-Z][\w:-]*$/;
const isBrowser = typeof document !== 'undefined';

export function createHead(): Head {
  const entries = new Set<{ input: HeadInput }>();
  let pending = false;
  const head: Head = {
    install(app) {
      app.provide(HEAD_KEY, head);
    },
    add(input) {
      const entry = { input };
      entries.add(entry);
      return () => {
        entries.delete(entry);
      };
    },
    tags() {
      return mergeTags([...entries].map((entry) => resolveInput(entry.input)));
    },
    schedulePatch() {
      if (pending || !isBrowser) return;
      pending = true;
      void nextTick(() => {
        pending = false;
        patchDom(head.tags());
      });
    },
  };
  return head;
}

/**
 * Adds tags to the document's head for as long as the calling component is mounted. Entries added
 * later win: the last title, and the last `meta` of each name.
 */
export function useHead(input: HeadInput): void {
  const head = inject(HEAD_KEY, null);
  if (!head) throw new Error('useHead() only works in the components of a Pressroom site');
  const remove = head.add(input);
  if (!isBrowser) return;
  const stop = watch(
    () => resolveInput(input),
    () => {
      head.schedulePatch();
    },
    { immediate: true },
  );
  if (getCurrentScope()) {
    onScopeDispose(() => {
      stop();
      remove();
      head.schedulePatch();
    });
  }
}

export function renderHeadTags(head: Head): string {
  return head.tags().map(renderTag).join('\n');
}

function resolveInput(input: HeadInput): ResolvedEntry {
  const entry = toValue(input) ?? {};
  const list = (tag: ListTag) => (toValue(entry[tag]) ?? []).map(resolveAttrs);
  return {
    title: toValue(entry.title),
    titleTemplate: toValue(entry.titleTemplate),
    meta: list('meta'),
    link: list('link'),
    script: list('script'),
    noscript: list('noscript'),
  };
}

function resolveAttrs(attrs: HeadAttrs | HeadContentAttrs): ResolvedAttrs {
  return Object.fromEntries(Object.entries(attrs).map(([name, value]) => [name, toValue(value)]));
}

function metaKey(attrs: ResolvedAttrs): string | undefined {
  if (attrs['charset'] != null) return 'charset';
  const name = ['name', 'property', 'http-equiv'].find((key) => attrs[key] != null);
  return name && `${name}:${String(attrs[name])}`;
}

/** The character set, viewport, and title come first. */
function rank({ tag, attrs }: Tag): number {
  if (attrs['charset'] !== undefined) return 0;
  if (attrs['name'] === 'viewport') return 1;
  return tag === 'title' ? 2 : 3;
}

function mergeTags(entries: ResolvedEntry[]): Tag[] {
  let title: string | undefined;
  let titleTemplate: string | undefined;
  const meta = new Map<string | symbol, ResolvedAttrs>();
  const rest: Tag[] = [];
  for (const entry of entries) {
    title = entry.title ?? title;
    titleTemplate = entry.titleTemplate ?? titleTemplate;
    for (const attrs of entry.meta) meta.set(metaKey(attrs) ?? Symbol(), attrs);
    for (const tag of ['link', 'script', 'noscript'] as const) {
      rest.push(...entry[tag].map((attrs) => toTag(tag, attrs)));
    }
  }
  const tags = [...[...meta.values()].map((attrs) => toTag('meta', attrs)), ...rest];
  if (title !== undefined) {
    // A function, so a `$` in the title stays one.
    const text = title;
    const content = titleTemplate ? titleTemplate.replace('%s', () => text) : text;
    tags.push({ tag: 'title', attrs: {}, content });
  }
  return tags.sort((a, b) => rank(a) - rank(b));
}

function toTag(tag: ListTag, { innerHTML, ...rest }: ResolvedAttrs): Tag {
  const attrs: Record<string, string> = {};
  for (const [name, value] of Object.entries(rest)) {
    if (value == null || value === false) continue;
    if (!ATTR_NAME.test(name)) throw new Error(`Invalid head attribute name: ${name}`);
    attrs[name] = value === true ? '' : String(value);
  }
  const content = innerHTML == null ? '' : String(innerHTML);
  return { tag, attrs, content: tag === 'script' ? escapeScript(content) : content };
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;');
}

/** Keeps a script from closing its own tag or opening a comment; `\u003c` is `<` in JS and JSON. */
function escapeScript(value: string): string {
  return value.replace(/<(\/script|!--)/gi, '\\u003c$1');
}

function renderTag({ tag, attrs, content }: Tag): string {
  if (tag === 'title') return `<title>${escapeText(content)}</title>`;
  const rendered = Object.entries(attrs)
    .map(([name, value]) => (value === '' ? ` ${name}` : ` ${name}="${escapeAttr(value)}"`))
    .join('');
  const open = `<${tag}${rendered} ${MARKER}>`;
  return tag === 'meta' || tag === 'link' ? open : `${open}${content}</${tag}>`;
}

function signature(tag: string, attrs: [string, string][], content: string): string {
  const sorted = attrs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([tag, sorted, tag === 'script' ? content : '']);
}

function elementSignature(element: Element): string {
  const attrs = [...element.attributes]
    .filter((attr) => attr.name !== MARKER)
    .map((attr): [string, string] => [attr.name, attr.value]);
  return signature(element.tagName.toLowerCase(), attrs, element.textContent);
}

/**
 * Keeps the elements that still match, so scripts never run twice, drops stale ones, and appends
 * new ones. Browsers that run this ignore noscript.
 */
function patchDom(tags: Tag[]): void {
  const title = tags.find((tag) => tag.tag === 'title');
  if (title && document.title !== title.content) document.title = title.content;
  const existing = new Map<string, Element[]>();
  for (const element of document.head.querySelectorAll(`[${MARKER}]:not(noscript)`)) {
    const key = elementSignature(element);
    existing.set(key, [...(existing.get(key) ?? []), element]);
  }
  for (const { tag, attrs, content } of tags) {
    if (tag === 'title' || tag === 'noscript') continue;
    if (existing.get(signature(tag, Object.entries(attrs), content))?.shift()) continue;
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    element.setAttribute(MARKER, '');
    if (tag === 'script') element.textContent = content;
    document.head.appendChild(element);
  }
  for (const element of [...existing.values()].flat()) element.remove();
}
