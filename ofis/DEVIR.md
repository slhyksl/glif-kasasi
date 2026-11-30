# Devir notu — döngü 1 sonu (2026-11-30)

## Durum
- **Geçerli kilometre taşı:** K1 (%75). K0 tamamlandı.
- **Canlı oyun:** https://slhyksl.github.io/glif-kasasi/ (her `main` gönderiminde GitHub Actions test eder, derler, yayınlar).
- **Oyun:** 0.2.0 (K2 oynanışı: kapılar, birleşme, 10 kademe, güç paraları, stok, yükseltmeler, toz, otomatik bırakıcı, kayıt).
- **Önceki:** 0.1.0. Bilgisayarda derleniyor (`npm run build`), 17/17 birim testi geçiyor, bot kayıp para 0, dökülme ~95/dk.
- **Sanal ofis:** `node ofis/sunucu.mjs` → http://localhost:4777 (kurulumda başlatıldı).
- **Bekçi:** henüz çalışmadı. Claude Code kurulu ve giriş yapılmış; izinler ayarlanmadı (S-003).

## Süren işler
Yok. Bütün işler güvenli noktada.

## Sıradaki 5 iş
0. **I-041, I-042** (kullanıcı: "oyun çok boş" — görünür farklılık ve ekonomi akışı en üst öncelik).
1. **I-020** (Ajan 18) Gerçek bir Android telefonda `?olcum` ile kare hızı ve yükleme süresi ölçümü. Telefonda canlı adresten aç: https://slhyksl.github.io/glif-kasasi/
2. **I-019** (Ajan 05 + 23) His incelemesi: açılış şelalesinden sonraki 6–20 sn durgunluğu kısalt (denge raporu bulgu 1).
3. **I-021** (Ajan 11) Uyumayan paralar: itici temas zincirini kesmenin yolunu araştır, botla ölç.
4. **I-034** (Ajan 07) `tasarim/glifler.json`: 6 aile, 60 para, 12 güç parası (K2'nin temeli).
5. **I-030** (Ajan 06) Ekonomi tabloları v1 ve para stoğu (bırakma hızı dökülme hızını aşıyor).

## Bilinen sorunlar
- Paket ~4,9 MB (sıkıştırılmış ~1,8 MB); bütçe sınırında (I-022).
- Etkin paraların hiçbiri uyumuyor; telefonda kare süresi bilinmiyor.
- Ekran görüntüsü yalnızca yazılımsal WebGL ile alındı; gerçek ekran kartı ve telefon görüntüsü yok.
- Paralar yukarıdan bakınca hâlâ biraz soluk (camgöbeği glif ışıması yüzü bastırıyor); altın tonu yalnızca düşen ve yan duran paralarda belirgin (I-019, Ajan 23).
- Bekçi gerçek bir `claude -p` oturumuyla henüz denenmedi (izinler bekleniyor).

## Son kararlar
`ofis/KARARLAR.md` — en önemlileri: fizik adımı 1/60 + yumuşak CCD; İlk Kasa ölçüleri bot ölçümüyle küçültüldü; aynı anda en fazla 6 alt ajan.
