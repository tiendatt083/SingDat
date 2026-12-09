import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.state/**', '**/.wrangler/**', 'spikes/**', 'docs/evidence/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] }
  },
  {
    files: ['packages/**/*.{ts,tsx}', 'apps/web/src/**/*.{ts,tsx}', 'apps/tv/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { paths: ['electron', 'cloudflare:workers'], patterns: ['node:*', 'express', 'socket.io*', '*sqlite3*', 'better-sqlite3'] }] }
  },
  { files: ['apps/worker/**/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: ['node:*', 'express', 'socket.io*', '*sqlite3*', 'better-sqlite3'] }] } }
);
