import { pressroom } from '@newses/pressroom';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    vue(),
    pressroom({
      site: {
        title: 'Pressroom',
        description: 'Markdown and Vue to prerendered documentation sites and blogs, with Vite',
      },
      theme: './theme/index.ts',
      exclude: ['adr/**'],
      cleanUrls: true,
      search: true,
    }),
  ],
});
