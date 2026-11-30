import { defineConfig } from 'vitest/config';

// Ajan 29 — Oynanış botu. `npm run bot` ile çalışır; birim testlerinden ayrıdır (uzun sürer).
export default defineConfig({
  test: {
    include: ['test/bot/**/*.test.ts'],
    environment: 'node',
    testTimeout: 600000,
  },
});
