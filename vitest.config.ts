import { defineConfig } from 'vitest/config';

// Ajan 22/28. Birim testleri Node ortamında çalışır; fizik testi Rapier'i Node'da başlatır.
export default defineConfig({
  test: {
    include: ['test/birim/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120000,
  },
});
