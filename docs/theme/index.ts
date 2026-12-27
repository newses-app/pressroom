import type { Theme } from '@newses/pressroom/client';
import { Badge, Button, docsTheme } from '@newses/pressroom/theme-docs';
import { data as decisions } from './adr.data.ts';

const REPOSITORY = 'https://github.com/newses-app/pressroom';

export default {
  ...docsTheme({
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/getting-started', activeMatch: /^\/guide\// },
      { text: 'Decisions', link: decisions[0]?.link ?? '/', activeMatch: /^\/adr\// },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Writing',
          items: [
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Pages', link: '/guide/pages' },
            { text: 'Markdown', link: '/guide/markdown' },
            { text: 'Data loaders', link: '/guide/data-loaders' },
          ],
        },
        {
          text: 'Themes',
          items: [
            { text: 'The docs theme', link: '/guide/docs-theme' },
            { text: 'A theme of your own', link: '/guide/custom-theme' },
          ],
        },
        {
          text: 'Building',
          items: [
            { text: 'Configuration', link: '/guide/configuration' },
            { text: 'Deploying', link: '/guide/deploying' },
          ],
        },
      ],
      '/adr/': [{ text: 'Decision records', items: decisions }],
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
