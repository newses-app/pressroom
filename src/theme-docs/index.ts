import { defineComponent, h, provide } from 'vue';
import type { Theme } from '../client/index.ts';
import Layout from './Layout.vue';
import { type DocsThemeOptions, SETTINGS_KEY, toSettings } from './options.ts';
import './styles/base.css';
import './styles/doc.css';

export { useAppearance, type Appearance } from './appearance.ts';
export { default as Badge } from './Badge.vue';
export { default as Button } from './Button.vue';
export type {
  DocsLabels,
  DocsLink,
  DocsThemeOptions,
  NavLink,
  NotFoundOptions,
  SidebarGroup,
  SocialLink,
} from './options.ts';

/** A theme for documentation, which a site can add its own `enhanceApp` and `head` to. */
export function docsTheme(options: DocsThemeOptions = {}): Theme {
  const settings = toSettings(options);
  return {
    Layout: defineComponent({
      name: 'DocsTheme',
      setup() {
        provide(SETTINGS_KEY, settings);
        return () => h(Layout);
      },
    }),
  };
}
