# Ajan 30 — Hata Avcısı · Tur 1

Ajan 32'nin (Cihaz ve Erişilebilirlik) işi de bu rapordadır. Sürüm 0.2.0, dal `tur1-test`. Oyun kodu değişmedi; oyun bir oyuncu gibi oynanıp ölçüldü.

## Ne yaptım
- `npx vite build` ile derledim. Playwright betiği yazdım: `/home/claude/araclar/test-tur1.py` (depo dışında). Betik `dist/`'i kendi portunda sunuyor, `index.html?test` açıyor, `#yukleniyor.bitti` bekliyor.
- Senaryolar: `ilk` (ilk dakika, 390x844), `ilkhiz` (aynı oynayış; 195x422 + `?dusuk`, yaklaşık 25 fps, fizik gerçek zamanlı), `magaza`, `kapi` (kapılar ve 5 güç parası), `guc2` (güç etkisi ile güçsüz ölçüm karşılaştırması), `kademe` (1-10 yan yana), `kayit` (yenileme, hızlı kapatma, çevrimdışı, yenileme sömürüsü), `boyut` (360x640, 390x844, 768x1024, 1280x720 × tr-TR/en-US; taşma, çakışma, 40 px altı hedef, 12 px altı yazı).
- Önemli not: yazılımsal çizimde (swiftshader) 390x844 pencere 4–7 fps veriyor. Karede en fazla 3 fizik adımı atıldığı için fizik gerçek zamanın yaklaşık %20–35'i hızında işliyor, stok dolumu ise gerçek zamanlı. Bu yüzden süre ölçümlerini `ilkhiz` senaryosundan aldım. Görsel değerlendirmeyi büyük pencerelerden yaptım.

## Bulgu tablosu

| No | Önc. | Bulgu | Tekrar adımı | Beklenen | Gerçek | Sahip |
|---|---|---|---|---|---|---|
| B01 | **P0** | Mağazadaki satın alma düğmesi basışların yaklaşık %42'sinde çalışmıyor | Kasaya para ver, Yükselt'e bas, bir karttaki fiyat düğmesine parmak gibi bas (40–350 ms basılı) | Her basışta satın alınır | 24 basışın 14'ü satın aldı, 10'u hiçbir şey yapmadı (sessiz). 40 ms'lik basış da kaçabiliyor. **Kök neden:** `main.ts` her 0,4 sn'de `magaza.yenile()` çağırıyor; `yenile()` listeyi silip düğmeleri yeniden kuruyor. pointerdown ile pointerup arasında düğme değişince click oluşmuyor. Aynı sebeple klavye odağı da kayboluyor. | 16 (`magaza.ts`: düğmeleri yerinde güncelle, yalnız değişeni yaz) + 04 (`main.ts` çağrısı) |
| B02 | P1 | Kamera çerçevesi 390x844 dışında kasayı göstermiyor | 360x640, 768x1024 ya da 1280x720 ile aç | Makinenin tamamı, özellikle kasa ağzı (altın tepsi) görünür ve HUD'un üstünde kalır | 360x640: ön kenar ve kasa stok çubuğunun ve ipucunun altında kalıyor (görsel 05). 768x1024: kasa ekranın dışında, arka pano ve büyük glif üstten kesik (06). 1280x720: kasa stok çubuğunun altında, ipucu yazısı paraların üstüne biniyor ve okunmuyor, stok çubuğu 1144 px genişliğinde (07). | 12 (`sahne.boyutla`: kasa ağzını alt HUD'un üstünde tutan çerçeve) + 16 (geniş ekranda alt şerit genişliği ve ipucu yeri) |
| B03 | P1 | Stok çok çabuk bitiyor, ardından uzun bekleme geliyor | `ilkhiz`: 2,5 sn basılı tut + 0,8 sn bırak döngüsüyle 60 sn oyna | Oyuncu ilk dakikada sürekli bir şey yapabilir | 60 stok yaklaşık 18 sn'de bitti. Dakikanın kalan ~40 sn'sinde "Stok doluyor" uyarısı 18 kez çıktı. 28.–50. sn arasında kasa yalnızca 67'den 71'e çıktı. Basılı tutunca 0,18 sn'de bir para düşüyor (5,5/sn), dolum 1,6 sn'de 1 (0,6/sn). | 06 (ekonomi) + 14 (stok) + 13 |
| B04 | P1 | Sayfa kapanınca ya da yenilenince son kazanç kayboluyor | `paraVer(12345)`, 100 ms sonra sayfayı yenile | Kazanç korunur | 12.345'in tamamı kayboldu. 5 sn'lik otomatik kayıtla alınan veriler (bakiye, toz, seviyeler, ses ayarı) korunuyor. **Kök neden:** `pagehide`'da `yaz()` önce IndexedDB işlemini bekliyor, localStorage yedeği await'ten sonra yazılıyor. Sayfa kapanırken ikisi de bitmiyor. | 15 (`kayit.ts`: pagehide/visibilitychange'de önce localStorage'a eşzamanlı yaz) + 04 |
| B05 | P1 | Yenileme sömürüsü: her yüklemede bedava para geliyor | Hiç para bırakmadan 15 sn bekle, yenile, 3 kez tekrarla | Stok harcamadan kazanç olmaz ya da çok azdır | Her yüklemede taze 72 paralık yığın kuruluyor ve ön kenar dolu olduğu için kendiliğinden dökülüyor: tur başına +16/+18/+17, üç yenilemede toplam 51 bedava. Aktif oynayan oyuncu ilk dakikada ~70 kazanıyor. Tahtadaki paralar kayda yazılmıyor. | 13 (`baslangicDiz` yalnızca yeni kayıtta ya da açılış dökülmesini kasaya sayma) + 15 (tahta durumunu kaydet) + 06 |
| B06 | P1 | Kapılar ve para kademeleri okunmuyor | 390x844'te aç; `paraEkle(1..10)` ile kademeleri yan yana koy | Oyuncu ×2/×3/▲ kapısını ve paranın kademesini bir bakışta anlar | Kapılar ince çizgili çerçeve, "×2" etiketi ekranda yaklaşık 12 px, yükseltici kapıda yalnızca küçük bir "▲" var. Para kapıdan geçince "×2!" gibi bir yazı çıkmıyor. Kademe 1 ile 10 ikisi de altın (yalnızca boyut ve glif rengi farklı), 2 ile 9 gümüş-beyaz, 5 ile 7 kırmızımsı (görsel 03). Paranın değeri hiçbir yerde görünmüyor. Kapı mekanizması çalışıyor: sv6'da 30 bırakmadan yaklaşık 47 kopya çıktı, "KADEME 4/5" geldi. | 25 + 12 (kapı görünümü, büyük etiket) + 26 (geçişte "×2!" yazısı/efekti) + 24 (kademe renkleri ayrışsın, kenara kademe işareti) |
| B07 | P1 | Parlama sınırı aşılıyor (kullanıcının şikâyet ettiği konu) | Oynarken birleşme afişi çıksın; ayrıca 768x1024 açılışına bak | `ort` ≤ 0,24, `beyaz%` ≤ 0,6 | Stok bittiği an (390x844): 0,272 / 1,07. 768x1024 açılış: 0,270 / 0,97. 360x640 ve 390x844 uyarı anı: beyaz %0,84–0,86. Beyaz piksellerin kaynağı: (a) "KADEME 3!" afişi (renk #b0ffd9 neredeyse beyaz + parlak gölge), ekranın %20–40 bandında; (b) kasa ışığına yakın ön sıradaki paralar beyaza patlıyor (768x1024'te piksellerin %90'ı alt bantta). | 16/27 (afiş: daha koyu, doygun renk; gölgeyi kıs) + 12/25 (kasa ışığı ve `kasaIsigi` darbesi ön paraları yakmasın) + 24 |
| B08 | P2 | "MIKNATIS AÇIK" ile stok uyarısı üst üste biniyor | Mıknatıs sürerken stok bitsin | Ayrı satırlarda görünür | Biri top 66 px'te, öteki 70 px'te (görsel 02) | 16 |
| B09 | P2 | "+1" yazıları ön kenarda yığılıyor | Açılış dökülmesini izle | Okunur, birleşik "+12" gibi | 10–12 adet "+1" yan yana okunmaz bir şerit oluşturuyor (görsel 01) | 16 + 26 |
| B10 | P2 | Afiş yorgunluğu | 1 dakika oyna | Büyük afiş nadir ve anlamlı olur | Birleşmelerde "KADEME 3!" sık çıkıyor (bir dakikada 6 kez), kapı bölgesini 1,3 sn kapatıyor | 16 + 13 |
| B11 | P2 | Mağaza metinleri | Bir yükseltmeyi en üst seviyeye kadar al | Anlaşılır metin; en üstte yalnızca şimdiki değer | En üstte "×13,5 → ×13,5", "0,5 sn → 0,5 sn" yazıyor. Dolum'da sv 22–25 hep "0,07 → 0,07" görünüyor. "Raf turu 2,6 → 2,42 sn" ve "2 kapı · %100 → 3 kapı · %112" 13 yaş için anlaşılmaz. İngilizcede "%100" (doğrusu "100%"). | 16 + 27 + 35 |
| B12 | P2 | Erişilebilirlik | Mağazayı klavyeyle kullan; dili en-US yap | Escape kapatır, odak korunur, lang doğru | Escape mağazayı kapatmıyor. `role="dialog"`/`aria-modal` yok. Tab'dan sonra odak BODY'ye düşüyor (B01 ile aynı kök). İngilizcede de `<html lang="tr">`. `.kasa-etiket` 11 px, `.surum` 10 px. Toz simgesinin anlamı yalnızca `title`'da, dokunmatikte görünmüyor. 40 px altı dokunma hedefi yok. Taşma yok. | 16 + 35 + 27 |
| B13 | P2 | Konsol hatası | Yeniledikten sonra dokunmadan bekle (otomatik bırakıcı açıkken) | Konsolda hata yok | `Blocked call to navigator.vibrate because user hasn't tapped…` (error). `titret()` kullanıcı dokunmadan çağrılıyor. Öneri: `navigator.userActivation?.hasBeenActive` denetimi. | 04 (`main.ts` titret) |
| B14 | P2 | Gereksiz DOM yazımı | Mıknatıs sırasında DOM'u izle | Değişmeyen metin yeniden yazılmaz | Durum yazısı her karede, rozet her 0,4 sn'de yeniden yazılıyor; açık mağaza her 0,4 sn'de baştan kuruluyor | 16 |
| B15 | P2 | Güç paralarının etkisi zayıf ve eşitsiz (doğrulanmalı) | `guc2`: güçsüz ölçümle karşılaştır, 12 sn pencere | Her güç belirgin bir ödül verir | Güçsüz: 0–6 kasa. Dalga +20, mıknatıs +20, patlama +1, yağmur +1, zaman +2. Bu ölçümde fizik yavaştı (~%20 hız), Ajan 29 botuyla doğrulanmalı. Patlama paraları rafta dağıtıyor ama kasaya pek itmiyor. | 13 + 06 |
| B16 | P2 | TR sayı eki "B" (bin) | Kasa 5.800 olsun | Yanlış anlaşılmaz | "5,8B" yazıyor. Oyunlara alışık 13+ oyuncu "B"yi milyar (billion) sanabilir. | 35 + 06 |
| B17 | P2 | Paket boyutu sınırda | `npx vite build` | < 5 MB | 4,97 MB (gzip 1,83 MB) | 18 |
| B18 | P2 | İpucu yerleşimi | 360x640 ya da 390x844'te aç | Çakışma yok | İpucu ile Yükselt düğmesi 2 px çakışıyor. 360 genişlikte ipucu 339 px, kenara çok yakın. | 16 |

P0 sayısı: 1 · P1: 6 · P2: 11. Çökme ya da `pageerror` yok. Fizik kaybı (`kayip`) hiçbir senaryoda oluşmadı (0).

## İlk dakika (yeni oyuncu gözüyle)
- **Ekranda olanlar:** üstte "KASA" paneli, solda mor elmas ve sayı (toz; ne olduğu yazmıyor), sağda ses düğmesi. Ortada arka panoda yüzen glifler ve büyük mor glif, iki ince kapı çerçevesi, bırakma çizgisi. Altta "Dokun ve basılı tut: para kapılardan geçerek çoğalır" ipucu, "Stok 60/60" çubuğu ve "Yükselt" düğmesi.
- **İyi olanlar:** Açılışta yığın kendiliğinden döküldüğü için kasa 0'dan 16–17'ye çıkıyor; bu iyi bir kanca. Tek dokunuş tam 1 para bırakıyor. İpucu ilk bırakmada kayboluyor. İlk yükseltme 7. sn'de alınabilir oluyor; rozet ve nabız animasyonu dikkat çekiyor. Paralar premium görünüyor (kabartma glif, metal).
- **Anlaşılmayanlar:** Hedef (paraları ön kenardan kasaya dökmek) hiç söylenmiyor. Kapıların hangisi olduğu ve "▲"nın ne yaptığı belli değil. Toz ve öğütücü açıklanmıyor. Mağazadaki "Raf turu", "kapı · %112" gibi terimler anlaşılmıyor.
- **Sıkıcı kısım:** Stok ~18 sn'de bitiyor (B03). Sonrası "Stok doluyor" uyarısıyla bekleme; kısa vadeli bir hedef ya da görev yok (`tasarim/gorevler/` boş).
- **Stok dolumu:** 10 sn'de +6 (1,6 sn/para), tasarıma uygun. Boş stokta çubuğun çerçevesi kırmızı oluyor, uyarı 2 sn'de bir çıkıyor.

## Mağaza
- Para yokken tüm düğmeler devre dışı ve fiyatlar görünüyor (doğru). × düğmesi ve arka plana dokunmak mağazayı kapatıyor.
- Sekiz yükseltme en üst seviyeye kadar alındı. Fiyatlar artıyor, seviye ve açıklama güncelleniyor, en üstte "En üst" yazıp kilitleniyor. Toz birimli iki yükseltme ◆ ile ayrı renkte gösteriliyor.
- Uç değerler: Değer sv50 ×13,5; Kapasite sv30 → 360; Dolum sv25 → 0,07 sn (14 para/sn, stok anlamsızlaşıyor, 06 baksın); İtici sv10 → 1,26 sn; Öğütücü sv20 → 21 toz; Güç şansı sv15 → %26,5; Otomatik sv12 → 0,5 sn.
- Kaydırma konumu korunuyor. Ana sorun B01.

## Kapılar, güç paraları, kademeler
- Kapı Gücü sv0'da 2 kapı (×2 ve ▲), sv1'de ×3 ekleniyor (3 kapı), sv3'te 4, sv5'te 5 kapı. Görsel 04'te sv6 durumu var. Kopyalama ve yükseltme çalışıyor.
- Beş gücün beşi de tetikleniyor ve afişi çıkıyor. Mıknatıs sırasında "MIKNATIS AÇIK" görünüyor. Zaman gücünde stok çubuğunda "ZAMAN BÜKÜLDÜ — bırakmalar bedava!" yazıyor ve bırakmalar stoktan düşmüyor (doğrulandı). Yazı 390 genişlikte 219/254 px, sığıyor.
- Kademeler: boyut 1,0'dan 1,55'e kadar artıyor ve her kademenin glifi farklı, ama renkler B06'daki gibi karışıyor.

## Kayıt
- 5 sn'lik otomatik kayıt sonrası yenileme: bakiye 4935, toz 190, seviyeler (Değer 2, Kapasite 1, Otomatik 1) ve ses kapalı ayarı korundu. Tahtadaki paralar korunmuyor; yenilemede taze yığın geliyor (B05).
- Çevrimdışı: kayıt zamanı 1 saat geri alındı. "Tekrar hoş geldin" penceresi çıktı ve "+844" doğru hesaplandı (3600/3,2 × 1,5 × 0,5).
- Hızlı kapatma kaybı: B04.

## Ekran boyutları ve dil (Ajan 32)
- Dört boyutta ve iki dilde HUD taşması ya da kesik yazı yok. 40 px altı dokunma hedefi yok (en küçüğü 44x44). 12 px altı yazılar: `.kasa-etiket` 11 px, `.surum` 10 px.
- Büyük sayılarda (123Mn / 98,7B) kasa paneli ile toz hapı çakışmıyor (360 genişlikte bile).
- İngilizce metinler sığıyor ("Stock refilling — wait a moment or upgrade" 360'ta 34–326 px).
- Mağaza: 360x640'ta 5 kart görünüyor ve liste kaydırılabiliyor; 768x1024'te 8 kartın hepsi görünüyor.
- Ana sorun kamera çerçevesi (B02).

## Konsol
- `pageerror` yok. 1 error var: B13 (vibrate).
- Uyarılar: `GPU stall due to ReadPixels` (swiftshader'da ekran görüntüsü alınırken). Ekran görüntüsüyle ilgili, oyunla ilgili değil.

## Parlaklık (ekran.py ölçütü: ort ≤ 0,24, beyaz% ≤ 0,6)
| Görüntü | ort | beyaz% | |
|---|---|---|---|
| ekran.py açılış (390x844) | 0,1814 | 0,039 | geçti |
| ekran.py oynanış (16 bırakma) | 0,2231 | 0,452 | geçti |
| ilk-acilis / ilk-60sn | 0,1953 / 0,1556 | 0,118 / 0,079 | geçti |
| güç anları (5 güç) | 0,186–0,218 | 0,139–0,276 | geçti |
| kademe 1-10 | 0,1911 | 0,064 | geçti |
| mağaza açık | ~0,10 | ~0,07 | geçti |
| **stok bitti + KADEME 3 afişi** | **0,272** | **1,071** | **aştı** |
| **768x1024 tr açılış** | **0,2696** | **0,972** | **aştı** |
| **360x640 / 390x844 tr uyarı anı** | 0,220 / 0,188 | **0,839 / 0,857** | **beyaz aştı** |
| 360x640 en açılış | 0,2321 | 0,441 | sınırda |

Sonuç: Sakin oynanış sınırın içinde; parlama tepeleri afişten ve kasa ışığına yakın paralardan geliyor (B07). Bloom ya da pozlama artırılmamalı; afiş rengi ve kasa ışığı kısılmalı.

## 13+ oyuncu gözüyle
- **Eğlenceli olan:** Paraların fiziği ve sesli, parçacıklı dökülme tatmin edici. Güç paraları ve "KADEME" afişleri sürpriz anı yaratıyor. Yükselt düğmesindeki rozet "harcayacak param var" hissini veriyor.
- **Neden bırakır gider:** (1) ~18 sn sonra stok bitiyor ve oyun bekleme ekranına dönüyor. (2) Oyuncunun tek kararı x konumu; kapılar okunmadığı için bu karar anlamsız görünüyor. (3) Kademe ve değer görünmediği için birleşme ödülü hissedilmiyor. (4) Kısa hedef, görev ya da koleksiyon yok. (5) Mağazada satın alma bazen çalışmıyor (B01) ve bu sinir bozucu.
- **Somut öneriler:**
  1. Kasaya giren her N parada stoğa +1 eklensin ya da ilk 3 dakikada dolum 3 kat hızlı olsun; stok bitince geri sayım gösterilsin ("Sonraki para 1,2 sn"). (06/14)
  2. Kapıdan geçişte kapının üstünde büyük "×2!/×3!/▲" yazısı çıksın, kapı etiketleri 2–3 kat büyüsün, kapının hareket yönü ok ile gösterilsin. (25/26/12)
  3. Para kenarına kademe işareti (nokta ya da çentik sayısı) eklensin, 1 ile 10 renkçe ayrılsın; birleşmede yeni paranın değeri "+27" diye gösterilsin. (24/26)
  4. İlk oturuma 3 küçük görev eklensin ("10 para kasaya dök", "ilk yükseltmeni al", "bir ×2 kapısından geçir"); ödülü toz olsun. (09/14)
  5. "+1" yığını birleşik "+N" sayacına dönsün; "KADEME 3!" küçük, "KADEME 5+" büyük afişle gösterilsin. (16/26)

## Değişen dosyalar
- `ofis/raporlar/test/tur-1.md`, `ofis/raporlar/ajan/30/2026-11-30-tur1.md` (bu rapor)
- `ofis/raporlar/test/tur-1/01…08-*.jpg` (8 ekran görüntüsü, JPEG kalite 70)
- `ofis/hatalar.json` (B01–B07 kayıtları)
- `.claude/agents/a30-hata-avcisi.md` (Öğrendiklerim)
- Depo dışı: `/home/claude/araclar/test-tur1.py`

## Doğrulama
- `npx tsc --noEmit -p .` → hata yok.
- `npx vitest run` → 10 dosya, 41 test geçti.
- `npx vite build` → başarılı, `dist/assets/index-*.js` 4.967 kB (gzip 1.834 kB).
- `python3 -W ignore /home/claude/araclar/test-tur1.py --dist /home/claude/is/test/dist --cikti /tmp/t30 --senaryo ilk,ilkhiz,magaza,kapi,guc2,kademe,kayit,boyut` → bütün senaryolar sonuna kadar çalıştı (ham sonuçlar `/tmp/t30/sonuc-*.json`).
- Doğrulayamadıklarım: gerçek telefonda kare hızı ve dokunmatik (çoklu dokunuş, titreşim). Güç etkisi ve ekonomi süreleri yazılımsal çizimde yavaş fizikle ölçüldü (B15 kesin değil). Ses dinlenmedi.

## Kalan sorunlar / riskler
- B01 düzelmeden mağaza ile ilgili her bot ya da oyuncu testi yanıltıcı sonuç verir.
- B02 Android'in yaygın 16:9 ekranlarında oyunun hedefi olan kasayı gizliyor.
- Sayıların ve sürelerin bir kısmı 22–27 fps ile alındı; Ajan 29 botunun sabit adımlı ölçümüyle karşılaştırılmalı.

## Sonraki tur önerim
- Düzeltmelerden sonra aynı betiği yeniden çalıştırmak: `--senaryo magaza,boyut,kayit` (B01, B02, B04, B05 doğrulaması).
- Betiğe "kapıdan geçiş sayacı" test kancası (`__glif.durum()` içine `kopya` sayısı) eklenmesini 04/13'ten isteyeceğim; şu an kopya sayısı para farkından tahmin ediliyor.
- Ajan 32 için `test/cihaz/` altına 4 boyutlu otomatik taşma ve çerçeve testi (kasa ağzı ekranda mı) yazılabilir.
