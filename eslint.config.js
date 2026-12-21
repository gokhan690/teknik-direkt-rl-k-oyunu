import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Motor içinde yasak: JS motorları arasında son bit farkı verebilen veya deterministik olmayan Math üyeleri. */
const bannedMath = [
  'random', 'exp', 'expm1', 'pow', 'log', 'log2', 'log10', 'log1p', 'sin', 'cos', 'tan', 'asin', 'acos',
  'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'cbrt', 'hypot',
];

const engineMathRule = [
  'error',
  ...bannedMath.map((property) => ({
    object: 'Math',
    property,
    message:
      property === 'random'
        ? 'Motor deterministiktir: core/rng.ts kullan.'
        : 'Platforma göre son biti değişebilir: core/detMath.ts kullan.',
  })),
];

export default tseslint.config(
  { ignores: ['android', 'dist', 'dist-beta', 'dev-dist', 'node_modules', 'playwright-report', 'test-results', 'scratch'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },

  // ---- Motor: saf TypeScript. Tarayıcı, React, kalıcılık ve üst katmanlar yasak.
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'Motor arayüzden bağımsızdır.' },
            { name: 'react-dom', message: 'Motor arayüzden bağımsızdır.' },
            { name: 'dexie', message: 'Kalıcılık src/worker katmanındadır.' },
            { name: 'zustand', message: 'Motor arayüzden bağımsızdır.' },
            { name: 'i18next', message: 'Motor metin üretmez; anahtar + parametre döndür.' },
          ],
          patterns: [
            { group: ['**/app/**', '**/worker/**'], message: 'Bağımlılık yönü: app → worker → engine.' },
            { group: ['node:*'], message: 'Motor Node API kullanamaz.' },
          ],
        },
      ],
      'no-restricted-properties': engineMathRule,
      'no-restricted-syntax': [
        'error',
        {
          selector: "BinaryExpression[operator='**'], AssignmentExpression[operator='**=']",
          message: 'Üs işleci platforma göre değişebilir: detMath.powInt kullan.',
        },
      ],
    },
  },
  {
    files: ['src/engine/**/*.ts'],
    ignores: ['src/engine/**/*.test.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['Date', 'performance', 'crypto', 'window', 'document', 'navigator', 'self', 'globalThis',
          'localStorage', 'indexedDB', 'fetch', 'setTimeout', 'setInterval', 'console'].map((name) => ({
          name,
          message: 'Motor saf ve deterministiktir; ortam API\'si kullanamaz.',
        })),
      ],
    },
  },

  // ---- Worker kabuğu: motoru kullanır, arayüzü görmez.
  {
    files: ['src/worker/**/*.ts'],
    languageOptions: { globals: globals.worker },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'react', message: 'Worker arayüzden bağımsızdır.' }],
          patterns: [
            { group: ['**/app/**'], message: 'Bağımlılık yönü: app → worker → engine.' },
            { regex: '/engine/(?!index$).+', message: 'Motoru yalnızca engine/index üzerinden kullan.' },
          ],
        },
      ],
    },
  },

  // ---- Arayüz: motora ve Worker'a yalnızca tip olarak bağlanır; çağrılar bridge üzerinden gider.
  {
    files: ['src/app/**/*.{ts,tsx}', 'src/main.tsx'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/(engine(/index)?|worker/protocol)$',
              allowTypeImports: true,
              message: 'Arayüz motoru doğrudan çağıramaz; yalnızca tip import et, çağrı için bridge kullan.',
            },
            { regex: '/engine/(?!index$).+', message: 'Motorun tek dış yüzeyi engine/index.' },
            { regex: '/worker/(?!protocol$).+', message: "Worker'a yalnızca protocol tipleri üzerinden bağlan." },
          ],
        },
      ],
    },
  },

  // Testler katmanları uçtan uca bağlayabilir (gerçek motor sunucusuyla deneme).
  {
    files: ['src/app/**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-restricted-imports': 'off' },
  },

  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
);
