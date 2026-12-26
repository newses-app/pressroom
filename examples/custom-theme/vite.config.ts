import { pressroom } from '@newses/pressroom';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    vue(),
    pressroom({
      site: {
        title: 'Field notes',
        description: 'A small blog with a theme of its own',
        url: 'https://example.com',
      },
      srcDir: 'pages',
      theme: './theme/index.ts',
      sitemap: true,
      feed: true,
    }),
  ],
});
