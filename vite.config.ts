import { defineConfig } from 'vite';

// Ajan 22. Vite kökü oyun/, çıktı dist/. sanat/ ve tasarim/ klasörleri kök dışında olduğu için fs.allow genişletildi.
export default defineConfig({
  root: 'oyun',
  base: './',
  publicDir: 'public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
  },
  server: { fs: { allow: ['..'] } },
});
