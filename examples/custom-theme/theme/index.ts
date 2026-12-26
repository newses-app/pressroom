import type { Theme } from '@newses/pressroom/client';
import Layout from './Layout.vue';
import SightingCount from './SightingCount.vue';

export default {
  Layout,
  // Pages can use these components.
  enhanceApp({ app }) {
    app.component('SightingCount', SightingCount);
  },
  head: (page, { site }) => ({
    link: page.isNotFound ? [] : [{ rel: 'canonical', href: `${site.url ?? ''}${page.url}` }],
    meta: [{ property: 'og:title', content: page.title || site.title }],
  }),
} satisfies Theme;
