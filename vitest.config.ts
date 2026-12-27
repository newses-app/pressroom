import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: { name: 'package', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
      },
      // Reads what `pnpm test:sites` built.
      { test: { name: 'sites', include: ['docs/*.test.ts', 'examples/*/*.test.ts'] } },
    ],
  },
});
