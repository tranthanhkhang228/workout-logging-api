import eslint from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import decoratedPropertySpacing from './lint/decorated-property-spacing.mjs';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', '.yarn/**'] },
  {
    files: ['**/*.ts'],
    plugins: {
      local: {
        rules: { 'decorated-property-spacing': decoratedPropertySpacing }
      }
    },
    rules: { 'local/decorated-property-spacing': 'error' },
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    }
  },
  {
    files: ['**/*.spec.ts', '**/*.test.ts', '**/*.e2e-spec.ts'],
    languageOptions: {
      globals: globals.jest
    }
  }
);
