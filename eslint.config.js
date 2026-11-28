import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'test-results/**',
      'playwright-report/**',
      'public/**/*.js',
      'to-be-integrated/**',
    ],
  },
  ...tseslint.configs.recommended,
);
