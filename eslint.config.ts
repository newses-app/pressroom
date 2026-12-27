import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import pluginVue from 'eslint-plugin-vue';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // The sites' types come from the package's build, which linting doesn't wait for.
  globalIgnores(['**/dist/', 'out/', 'coverage/', 'test-results/', 'plans/', 'docs/', 'examples/']),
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
  // vue-tsc checks the types in components.
  {
    files: ['**/*.vue'],
    extends: [pluginVue.configs['flat/recommended'], tseslint.configs.disableTypeChecked],
    languageOptions: { parserOptions: { parser: tseslint.parser, projectService: false } },
    rules: { 'no-undef': 'off', 'vue/multi-word-component-names': 'off' },
  },
  { files: ['bin/*.js'], extends: [tseslint.configs.disableTypeChecked] },
  prettier,
);
