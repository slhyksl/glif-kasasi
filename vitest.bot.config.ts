import { defineConfig } from 'vitest/config';

// Ajan 29 — Oynanış botu. `npm run bot` ile çalışır; birim testlerinden ayrıdır (uzun sürer).
export default defineConfig({
  test: {
    include: ['test/bot/**/*.test.ts'],
    environment: 'node',
    testTimeout: 3600000, // 30 dk bot: makine meşgulken 10+ dk sürebilir
  },
});
