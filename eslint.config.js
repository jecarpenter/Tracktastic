import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// The dependency rule (see ARCHITECTURE.md): each layer may only import the layers inside it.
//   domain ← content ← application ← infrastructure / ui
// A layer reaching outward is an error, whether it's written as '@/ui/…' or '../../ui/…'.
const layer = name => `^(@/|(\\.\\./)+)${name}(/|$)`;
const forbid = (layers, extra = []) => ['error', {
  patterns: [
    ...layers.map(l => ({ regex: layer(l), message: `This layer must not depend on ${l} (see ARCHITECTURE.md).` })),
    ...extra,
  ],
}];
const noFrameworks = [
  { regex: '^(react|react-dom)(/|$)', message: 'Keep React out of this layer: it holds plain rules and data.' },
  { regex: '^@mui/', message: 'Keep MUI out of this layer: it holds plain rules and data.' },
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'worker/node_modules', 'worker/.wrangler', 'gw2-legendary-tracker.html'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  { files: ['src/domain/**'], rules: { 'no-restricted-imports': forbid(['content', 'application', 'infrastructure', 'ui'], noFrameworks) } },
  { files: ['src/content/**'], rules: { 'no-restricted-imports': forbid(['application', 'infrastructure', 'ui'], noFrameworks) } },
  { files: ['src/application/**'], rules: { 'no-restricted-imports': forbid(['infrastructure', 'ui'], noFrameworks) } },
  { files: ['src/infrastructure/**'], rules: { 'no-restricted-imports': forbid(['ui'], noFrameworks) } },
  // The UI talks to the outside world only through application services. main.tsx is the
  // composition root, the one place that wires the real adapters in.
  { files: ['src/ui/**'], ignores: ['src/ui/main.tsx'], rules: { 'no-restricted-imports': forbid(['infrastructure']) } },
  // The sync service runs on Cloudflare Workers, apart from the app
  {
    files: ['worker/src/**/*.ts'],
    languageOptions: { globals: globals.serviceworker },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
);
