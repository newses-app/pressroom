import { onMounted, onUnmounted, type Ref, ref } from 'vue';

// `<html class="dark">` is what says that the page is dark, to styles and scripts alike.

// VitePress's key and values (auto, dark, light), so a site that moves from it keeps its readers'
// choices.
const KEY = 'vitepress-theme-appearance';
const PREFERS_DARK = '(prefers-color-scheme: dark)';

/**
 * Applies the reader's choice, or else their system's. For the head of every page, to run before
 * the first paint: the same text on each, so that a content security policy can name its hash.
 */
export const APPEARANCE_SCRIPT = `(() => {
  const system = matchMedia('${PREFERS_DARK}');
  const apply = () => {
    let choice;
    try { choice = localStorage.getItem('${KEY}'); } catch {}
    const dark = choice === 'dark' || (choice !== 'light' && system.matches);
    document.documentElement.classList.toggle('dark', dark);
  };
  apply();
  system.addEventListener('change', apply);
  addEventListener('storage', apply);
})()`;

export interface Appearance {
  /** Whether the page is dark; `false` until the calling component has mounted. */
  isDark: Readonly<Ref<boolean>>;
  /** Changes between light and dark, and remembers it. */
  toggle: () => void;
}

/** Whether the page is light or dark, in a component's setup. */
export function useAppearance(): Appearance {
  const isDark = ref(false);
  let observer: MutationObserver | undefined;
  onMounted(() => {
    const { classList } = document.documentElement;
    const read = () => {
      isDark.value = classList.contains('dark');
    };
    read();
    observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributeFilter: ['class'] });
  });
  onUnmounted(() => observer?.disconnect());
  return { isDark, toggle: toggleAppearance };
}

export function toggleAppearance(): void {
  const dark = document.documentElement.classList.toggle('dark');
  // A choice that agrees with the system goes on following it.
  const choice = dark === matchMedia(PREFERS_DARK).matches ? 'auto' : dark ? 'dark' : 'light';
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    // A browser that stores nothing for the site: the choice lasts until the page is left.
  }
}
