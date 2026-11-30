# Glif Kasası — Oyun Tasarım Belgesi (Ajan 03)

Kaynak: `GLIF_KASASI_MEGA_PROMPT.md` bölüm 2. Bu belge o tarifin yaşayan, ayrıntılanan hâlidir; çelişki görülürse mega prompt geçerlidir ve bu belge düzeltilir.

## Tek cümle
Üzerinde parlayan özgün semboller olan paraları makineye bırak, düşerken çoğalt, rafta birleştir, zincirleme devir ve kasanı doldur.

## Kitle ve ton
13+. Koyu, neon, gizemli, havalı. Çocuksu değil, korkutucu değil. Atari salonu makinesi — kumar değil (bölüm 2.6).

## Çekirdek döngü (30 sn)
1. Dokun → glif parası bırak (yatay konum = parmak). **[K1 ✔]**
2. Düşerken kapılar: x2, bölücü, dönüştürücü, yükseltici. **[K2]**
3. İtici raf paraları öne iter. **[K1 ✔]**
4. Rafta aynı glif + aynı kademeden 3 para değerse birleşir. **[K2]**
5. Özel glifler: zincirleme itme dalgası, patlama, mıknatıs, zaman yavaşlatma, altın yağmuru. **[K2: ilk 3, K3: hepsi]**
6. Ön kenar → kasa (kazanç). Yan kenar → öğütücü → glif tozu. **[K1: kasa ✔, öğütücü sayımı ✔; toz K2]**
7. Kazançla yükseltme, yeni glif, yeni makine. **[K2–K3]**

## Paralar
6 aile × 10 kademe + 12 güç parası. Tanımlar `tasarim/glifler.json` (Ajan 07). Görünüm: `sanat/glifler/` (Ajan 24). K1'de tek aile, tek kademe, değer 1.

## İlerleme
Yükseltmeler, para stoğu (sınırlı, zamanla dolar), çevrimdışı kazanç (otomatik bırakıcı sonrası), 8+ makine, mühürlü sandıklar, Yeniden Darp (prestij), günlük görevler, başarımlar, giriş takvimi, haftalık etkinlik makinesi.

## His ölçütü (bölüm 2.4)
Düşüş, çarpışma ve dökülme tatmin edici olmalı; hiçbir şey kazanmasan da izlemek keyifli olmalı. Ayrıntılı hedefler: `tasarim/cekirdek.md`.

## Para kazanma
Yalnızca isteğe bağlı ödüllü reklam ve içeriği açıkça görünen satın almalar. Zorla tam ekran reklam yok, rastgele ücretli kutu yok.

## Açık tasarım soruları (Ajan 03 karara bağlayacak)
- Para stoğu kapasitesi ve dolum süresi (Ajan 06 ilk değerleri önerecek; Ajan 29 ölçecek).
- Birleşmede üç paranın "değmesi" süresi: anlık mı, 0.3 sn temas mı?
