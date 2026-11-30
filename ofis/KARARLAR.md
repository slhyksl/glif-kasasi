# Kararlar

- 2026-11-30 [Ajan 01] Başlangıç soruları cevaplanmadı; varsayılanlar alındı: depo adı `glif-kasasi`, her döngü sonunda otomatik gönderim açık, ek fikir yok.
- 2026-11-30 [Ajan 01] K0'ın tek eksiği (GitHub Pages) kullanıcının GitHub girişine bağlı (S-001); stüdyo beklemeden K1'e geçti (mega prompt 5.7: takılma durdurmaz).
- 2026-11-30 [Ajan 01] Aynı anda en fazla 6 alt ajan (`esZamanliAjan`) — kullanım hakkı hızlı tükenmesin; kullanıcı ofisten 1–20 arası değiştirebilir.
- 2026-11-30 [Ajan 04] Kökte tek `package.json`; Vite kökü `oyun/`, çıktı `dist/`, `base: './'` (GitHub Pages göreli yol).
- 2026-11-30 [Ajan 04] Sürümler (o günün en günceli): three 0.187, @dimforge/rapier3d-compat 0.21, Vite 8.4, TypeScript 7.0, Vitest 5.1.
- 2026-11-30 [Ajan 04] Rapier'in `compat` paketi: WebAssembly JS içinde, ayrı dosya ve sunucu ayarı gerekmez. Bedeli paket boyutu (I-022).
- 2026-11-30 [Ajan 04] Kodla üretilen sanat `sanat/` altında TypeScript; Vite `server.fs.allow: ['..']` ile oyuna katılır.
- 2026-11-30 [Ajan 11] Fizik adımı 1/60 sn, çözücü 2 yineleme, yumuşak CCD 0,4 — bot ölçümünde 1/120 + tam CCD'ye göre kare başına fizik süresi ~%50 az, kayıp para 0 (raporlar/denge/2026-11-30-dongu-1.md).
- 2026-11-30 [Ajan 08] İlk Kasa ölçüleri küçültüldü: itici raf derinliği 6,2→5,0, arka duvar öne, strok 1,3→1,8, periyot 3,2→2,6 sn. Neden: ilk ölçümde dökülme 18/dk, raf dolmadan hiç para düşmüyordu; sonra ~100/dk.
- 2026-11-30 [Ajan 13] Başlangıçta zemin yığını ön kenara kadar dolu; ısınma sırasında itici durur. Neden: ilk 10 sn'de hiç dökülme olmuyordu.
- 2026-11-30 [Ajan 17] Çarpışma sesi temas başlangıcı olayından ve göreli hızdan; sürekli itme kuvveti ses üretmez.
- 2026-11-30 [Ajan 24] Glif tohumları göz denetimiyle seçildi; harf/rakam benzeri ve bilinen simgeyi çağrıştıran (üçgen içinde göz) şekiller çıkarıldı.
- 2026-11-30 [Ajan 22] GitHub Actions sürümleri Vite'ın resmi örneğinden: checkout v7, setup-node v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5.
- 2026-11-30 [Ajan 37] Bekçi izin ayarlarını değiştirmez; izin seçenekleri kullanıcının `ofis/bekci-ayar.json` dosyasına yazacağı alandadır (ofis/IZINLER.md).
- 2026-11-30 [Ajan 22] Depo `slhyksl/glif-kasasi` herkese açık açıldı (ücretsiz hesapta GitHub Pages için gerekli; kullanıcı onayladı). Pages kaynağı: GitHub Actions.
- 2026-11-30 [Ajan 01] K0 tamamlandı; ilk yayın 0.1.0 canlı adreste açılıyor (https://slhyksl.github.io/glif-kasasi/).
