import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/integration-postgres.test.ts'],
    testTimeout: 45_000,
    hookTimeout: 45_000,
  },
  resolve: {
    alias: {
      '@backend': resolve(__dirname, './src'),
    },
  },
});
