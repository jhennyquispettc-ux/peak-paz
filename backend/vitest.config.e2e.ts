import { defineConfig } from 'vitest/config';
import { coverageOptions } from './coverage.shared.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    hookTimeout: 30_000,
    testTimeout: 20_000,
    coverage: coverageOptions('integration'),
  },
});
