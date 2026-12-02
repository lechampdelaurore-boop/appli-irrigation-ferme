import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/**', '.wrangler/**', 'test-results/**', 'playwright-report/**', '.lighthouseci/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    // L'interface, dans le navigateur : règles des crochets de Preact (hooks).
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    // Le serveur, chez Cloudflare : les mêmes objets qu'un « service worker ».
    files: ['serveur/**'],
    languageOptions: { globals: globals.serviceworker },
  },
  {
    // Tests, parcours, scripts et configurations : sous Node.
    files: ['tests/**', 'e2e/**', 'scripts/**', '*.config.*'],
    languageOptions: { globals: globals.node },
  },
  {
    // Taille des fichiers, comme dans le module : 600 lignes utiles au plus.
    files: ['**/*.{ts,tsx,mjs}'],
    rules: {
      'max-lines': ['error', { max: 600, skipBlankLines: true, skipComments: true }],
    },
  },
]);
