import fs from 'node:fs';
import path from 'node:path';
import { defineLoader } from '@newses/pressroom';
import type { DocsLink } from '@newses/pressroom/theme-docs';

declare const data: DocsLink[];
export { data };

/** The decision records, for the sidebar. */
export default defineLoader({
  watch: '../adr/*.md',
  load: (files): DocsLink[] =>
    files.map((file) => {
      const [, text] = /^# (.+)$/m.exec(fs.readFileSync(file, 'utf8')) ?? [];
      if (!text) throw new Error(`${file} has no title`);
      return { text, link: `/adr/${path.basename(file, '.md')}` };
    }),
});
