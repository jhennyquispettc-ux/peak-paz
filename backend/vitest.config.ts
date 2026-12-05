import { defineConfig } from 'vitest/config';
import { coverageOptions } from './coverage.shared.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    coverage: coverageOptions('unit'),
  },
});
