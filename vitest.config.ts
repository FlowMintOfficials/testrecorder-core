import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

/**
 * Vitest config for unit tests.
 * - jsdom environment so selector/deep-locator/accessibility tests can use a real DOM.
 * - '@' alias mirrors tsconfig paths.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, './src')
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    globals: true
  }
});
