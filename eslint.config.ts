import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // The examples' types come from the package's build, which linting doesn't wait for.
  globalIgnores(['**/dist/', 'out/', 'coverage/', 'test-results/', 'plans/', 'examples/']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  { files: ['bin/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  prettier,
);
