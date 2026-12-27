// @vitest-environment happy-dom
import vm from 'node:vm';
import { createApp, h, nextTick } from 'vue';
import { beforeEach, expect, it, vi } from 'vitest';
import { APPEARANCE_SCRIPT, toggleAppearance, useAppearance } from './appearance.ts';

const { classList } = document.documentElement;
const KEY = 'vitepress-theme-appearance';
let system: { matches: boolean; addEventListener: (type: string, listener: () => void) => void };
let changeSystem: (isDark: boolean) => void;

beforeEach(() => {
  localStorage.clear();
  classList.remove('dark');
  const listeners: (() => void)[] = [];
  system = { matches: false, addEventListener: (_, listener) => listeners.push(listener) };
  changeSystem = (isDark) => {
    system.matches = isDark;
    for (const listener of listeners) listener();
  };
  vi.stubGlobal('matchMedia', () => system);
});

// As the browser runs it, from the page's head.
const runScript = () => {
  vm.runInThisContext(APPEARANCE_SCRIPT);
};

it('follows the system until the reader chooses', () => {
  system.matches = true;
  runScript();
  expect(classList.contains('dark')).toBe(true);
  changeSystem(false);
  expect(classList.contains('dark')).toBe(false);
  localStorage.setItem(KEY, 'dark');
  changeSystem(false);
  expect(classList.contains('dark')).toBe(true);
});

it('remembers a choice, unless it is what the system has', () => {
  runScript();
  toggleAppearance();
  expect([classList.contains('dark'), localStorage.getItem(KEY)]).toEqual([true, 'dark']);
  toggleAppearance();
  expect([classList.contains('dark'), localStorage.getItem(KEY)]).toEqual([false, 'auto']);
});

it('works in browsers that store nothing', () => {
  vi.stubGlobal('localStorage', undefined);
  system.matches = true;
  runScript();
  toggleAppearance();
  expect(classList.contains('dark')).toBe(false);
  vi.unstubAllGlobals();
});

it('tells components, once they have mounted', async () => {
  classList.add('dark');
  const shown: boolean[] = [];
  const app = createApp({
    setup() {
      const { isDark } = useAppearance();
      return () => {
        shown.push(isDark.value);
        return h('p');
      };
    },
  });
  app.mount(document.createElement('div'));
  await nextTick();
  classList.remove('dark');
  await vi.waitFor(() => {
    expect(shown).toEqual([false, true, false]);
  });
  app.unmount();
});
