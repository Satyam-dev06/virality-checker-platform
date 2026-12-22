import { resolve } from 'path';

export default {
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: [],
  },
  resolve: {
    alias: {
      '@virality/shared': resolve(__dirname, './src/index.ts'),
    },
  },
};
