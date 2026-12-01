import { defineConfig, type Plugin } from 'vite';

/**
 * Ajan 18 — Rapier'in "compat" paketi WebAssembly'yi JS içine base64 olarak gömer (~4,1 MB metin). Derlemede bu metin
 * paketin yanındaki aynı .wasm dosyasının adresiyle değiştirilir: Vite onu ayrı (karma adlı) bir varlık olarak çıkarır,
 * tarayıcı akışla derler. Sonuç: JS ~1 MB, toplam paket ~1 MB küçülür, base64 çözme işi kalkar.
 * Yalnızca derlemede çalışır (geliştirme sunucusu ve Node'daki testler gömülü sürümü kullanmaya devam eder).
 * Adres göreli kalır (`new URL(..., import.meta.url)`, base './'): alt klasörde ve uygulama kabuğunda da çalışır.
 */
function rapierWasmAyir(): Plugin {
  const GOMULU = /([A-Za-z_$][\w$]*)\.toByteArray\("AGFzbQ[A-Za-z0-9+/=]+"\)(\.buffer)?/;
  return {
    name: 'glif:rapier-wasm-ayir',
    apply: 'build',
    enforce: 'pre',
    transform(kod, id) {
      if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs$/.test(id)) return null;
      if (!GOMULU.test(kod)) {
        this.warn('Rapier gömülü wasm bulunamadı; paket küçültülmedi.');
        return null;
      }
      return { code: kod.replace(GOMULU, 'new URL("./rapier_wasm3d_bg.wasm", import.meta.url)'), map: null };
    },
    // wasm, JS çözümlenirken paralel insin diye önceden yükle (fetch() ile aynı istek: as=fetch + crossorigin).
    transformIndexHtml: {
      order: 'post',
      handler(_html, bag) {
        const wasm = Object.keys(bag.bundle ?? {}).find((ad) => /rapier_wasm3d_bg-.*\.wasm$/.test(ad));
        if (!wasm) return [];
        return [{ tag: 'link', attrs: { rel: 'preload', href: `./${wasm}`, as: 'fetch', type: 'application/wasm', crossorigin: '' }, injectTo: 'head' }];
      },
    },
  };
}

// Ajan 22. Vite kökü oyun/, çıktı dist/. sanat/ ve tasarim/ klasörleri kök dışında olduğu için fs.allow genişletildi.
export default defineConfig({
  root: 'oyun',
  base: './',
  publicDir: 'public',
  plugins: [rapierWasmAyir()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    // Rapier wasm'ı ayrı dosya (~3 MB, akışla derlenir); JS parçaları bu sınırın çok altında kalmalı.
    chunkSizeWarningLimit: 1200,
    assetsInlineLimit: (dosya) => (dosya.endsWith('.wasm') ? false : undefined),
  },
  server: { fs: { allow: ['..'] } },
});
