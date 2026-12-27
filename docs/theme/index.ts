import type { Theme } from '@newses/pressroom/client';
import { Badge, Button, docsTheme } from '@newses/pressroom/theme-docs';

const REPOSITORY = 'https://github.com/newses-app/pressroom';

export default {
  ...docsTheme({
    logo: '/logo.svg',
    nav: [{ text: 'Guide', link: '/guide/docs-theme', activeMatch: /^\/guide\// }],
    sidebar: {
      '/guide/': [
        { text: 'Themes', items: [{ text: 'The docs theme', link: '/guide/docs-theme' }] },
      ],
    },
    socialLinks: [{ icon: 'github', link: REPOSITORY }],
    editLink: (page) => `${REPOSITORY}/edit/dev/docs/${page.filePath}`,
    lastUpdated: true,
    footer: 'Released under the MIT license.',
  }),
  // For the pages to show them.
  enhanceApp({ app }) {
    app.component('Badge', Badge).component('Button', Button);
  },
} satisfies Theme;
