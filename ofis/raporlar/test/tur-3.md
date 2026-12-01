# Ajan 30 — Hata Avcısı · Tur 3

Ajan 32'nin (Cihaz ve Erişilebilirlik) işi de bu rapordadır. Sürüm **0.3.1** (`f52b9e7`), dal `tur1-test` (master ile güncel). Oyun kodu değişmedi.

## Ne yaptım
- 0.3.1'i derledim ve oyuncu gibi oynadım. Yeni betik: `/home/claude/araclar/test-tur3.py` (depo dışında; `test-tur1.py`'nin yardımcılarını kullanıyor). Yeni kayıt anahtarlarına (`glif.oyun`, IndexedDB `oyun`) göre güncellendi. Kendiliğinden açılan Görevler panelini Escape ile kapatıyor. Tüm düğmelere gerçek fareyle bas–bekle–bırak yapıyor. Ses çıkışını AudioContext'e takılan bir analizörle ölçüyor. `localStorage.__gunKaydir` ile tarihi bir gün ileri alıp "ertesi gün" senaryosunu deniyor.
- Senaryolar: `magaza3` (390 tr + 360 en), `kayit3`, `ust3`, `gorev3`, `ses3`, `kapi3`, `kademe3`, `boyut3` (360x640 en, 390x844, 768x1024, 1280x720), `ilkhiz3` (195x422 `?dusuk`, 90 sn).
- Ek olarak 0.2.0 (`7a372e5`) ile 0.3.1'i aynı koşulda karşılaştırdım: kare hızı, çizim çağrısı, kare başına ana iş parçacığı süresi ve CPU profili. 0.2.0, depo dışında `/tmp/v020` klasörüne derlendi.
- Kamera (B02) ve stok/ekonomi (B03) yeniden ölçülmedi, yalnızca not edildi.

## 1. Düzeltildi denen bulgular

| No | Sonuç | Kanıt |
|---|---|---|
| B01 mağaza basışı | **düzeldi** | Gerçek fareyle 40–350 ms basılı tutuldu, 24 basış (390 tr ve 360 en). Parası yeten 22 basışın 22'si satın aldı; kalan 2'sinde para bitmişti (Para Değeri sv22 = 384 bin). Mağaza açıkken 2 sn içinde **0 DOM değişikliği** oldu. Tab'dan 1 sn sonra odak hâlâ kart düğmesinde. |
| B04 hızlı kapatma | **düzeldi** | `paraVer(12345)` + 100 ms içinde yenileme: kayıp **0** (15.319,5 → 15.319,5). Tahtadaki para sayısı da korundu (57 → 57). Seviyeler korundu. `glif.oyun` sürüm 3, 3,6 KB. Eski anahtar yazılmıyor. |
| B05 yenileme sömürüsü | **düzeldi** | Yeni oyunda açılış dökülmesi +16 (bilinçli, bir kez). Ardından 3 yenileme ve 15 sn bekleme: **+0 / +1 / +0**. Para sayısı 55 → 55 → 54. |
| B06 kapılar/kademeler | **düzeldi** (küçük not var) | Kapı etiketleri büyük, kapalı kapılarda kilit + tür etiketi var, geçişte "×2!" yazısı çıkıyor (görsel 01). Kademeler malzemeyle ayrışıyor: bakır, gümüş, altın, yeşim, yakut, safir, ametist, obsidyen, akuamarin, prizma; kenar süsleri kademeyle artıyor (görsel 02). Kapı geçişi sv0'da 24 bırakmada 13, sv6'da 41. Not: yükseltici kapının "︽" işaretinin ne demek olduğu hâlâ hiçbir yerde söylenmiyor (Y4). |
| B07 parlama | **ölçümlerimde aşım yok** (kısmen → büyük olasılıkla düzeldi) | 40'tan fazla görüntüde en yüksek `ort` 0,206 (768x1024 açılış; eskiden 0,270), en yüksek `beyaz%` 0,188 (Görevler paneli 360 en). KADEME 5 afişi + mıknatıs + stok uyarısı anında 0,184 / 0,044 (eskiden 0,272 / 1,07). Ajan 16'nın gördüğü aralıklı 0,72 (kasa ışığına yakın iki para) bende tekrarlanmadı; izlenmeli. |
| B08 üst mesajlar | **düzeldi** | Stok 0 + MIKNATIS AÇIK + stok uyarısı + görev bildirimi tek sütunda alt alta, çakışma yok (ilk koşudaki görüntüyle doğrulandı). Dört boyutta çakışma listesi boş. Yan etki: Y2'ye bak. |
| B09 "+N" | **düzeldi** | "+1" şeridi yok. "+3", "+4" gibi birleşik yazılar çıkıyor (görsel 02'nin altında). |
| B10 afiş yorgunluğu | **düzeldi** | 90 sn'de kademe 3'ler küçük bildirim olarak çıktı (6 kez). "KADEME 5!" büyük afiş. |
| B11 mağaza metinleri | **düzeldi** | "Stoğa dakikada 38 → 43 para eklenir", "İtici dakikada 23 → 25 kez iter", "2 kapı → 3 kapı, %12 daha geniş". En üstte yalnızca şimdiki değer ("dakikada 916 para"). İngilizce "4% → 5.5%", "12% wider". |
| B12 erişilebilirlik | **düzeldi** | Mağaza ve Görevler `role=dialog`, `aria-modal=true`. Escape kapatıyor. en-US'de `lang=en`. 12 px altı yazı ve 40 px altı hedef yok (4 boyut). TOZ hapı etiketli. Küçük kusur: ödül alınınca odak BODY'ye düşüyor (Y6). |
| B13 konsol | **düzeldi** | 9 senaryonun hiçbirinde `error` ya da `pageerror` yok. Dokunmadan yenileme ve açılış dökülmesi de denendi. Yalnızca swiftshader'ın `GPU stall due to ReadPixels` uyarısı var (ekran görüntüsünden). |
| B14 DOM yazımı | **düzeldi** | Mağaza açıkken 2 sn'de 0 değişiklik. |
| B16 TR sayı eki | **düzeldi** | "991 bin", "123 Mn", "1,5 bin". |
| B18 ipucu yerleşimi | **düzeldi** | İpucu üst sütunda, alt şeritle çakışmıyor. |
| B02 kamera | açık (Ajan 12), ölçülmedi | 768x1024'te kasa hâlâ görünmüyor; en üstteki kilitli yükseltici kapı KASA panelinin yanına çıkıyor (görsel 06). 360x640'ta kasa ağzı alt şeridin hemen üstünde. |
| B03 stok | açık (Ajan 06), ölçülmedi | 90 sn'lik oyunda stok ~41. sn'de bitti, sonra uyarı 7 kez çıktı. Fizik yavaş işlediği için (aşağıdaki not) bu sayı kesin değil. |
| B15 güç etkisi, B17 paket | açık | B17 kötüleşti: Y3'e bak. |

## 2. Yeni özellikler (oyuncu gözüyle)

**Görevler paneli** (sol alttaki yıldız düğmesi, 48x48, rozetli)
- Yeni oyuncuda panel kendiliğinden açılmıyor; rozet "1" gösteriyor (doğru). Günlük sekmesinde 7 günlük takvim, "Bugünün ödülünü al" düğmesi ve açıklama var. Gün 1'in ödülü alındı: +50 para, +1 toz. "GÜN 1 ÖDÜLÜ!" afişi çıktı, hücreye ✓ geldi, düğme kapandı ve "Yarın yeni bir ödül var" yazdı.
- Görevler sekmesinde 3 görev var ("3 güç parası tetikle", "150 para bırak", "1 yükseltme satın al"). İlerleme çubuğu, sayaç ve ödül görünüyor. Görev tamamlanınca üstte "Görev tamam: …" bildirimi çıkıyor ve yıldız rozeti artıyor.
- Başarımlar sekmesinde "3/22 başarım açıldı" yazıyor. Kendiliğinden açılanlar: Çağlayan (açılış dökülmesinden, ~5 sn), İlk Birleşme, İlk Yükseltme. Bir başarımın ödülü alındı (+50).
- Ertesi gün (tarih +1 gün): önce "Tekrar hoş geldin" penceresi çıktı. Tamam'a basınca panel Günlük sekmesinde açıldı ve Gün 2 alınabiliyordu (görsel 04). Önceki günün tamamlanmış ama alınmamış görevinin ödülü kendiliğinden eklendi (toz 5 → 8). Yeni günün 3 görevi geldi.
- Arka plana dokunma ve Escape paneli kapatıyor. 360x640 en'de üç görev ve takvim kaydırmadan sığıyor, taşma yok.
- Değerlendirme: kısa vadeli hedef eksiği büyük ölçüde kapandı. Sakin bir panel; sayaç ya da "son şans" baskısı yok, etik açıdan temiz.

**Müzik ve sessiz düğmesi** (analizörle ölçüldü)
- İlk dokunuştan önce AudioContext oluşmuyor (otomatik oynatma kuralına uygun). Dokunduktan sonra çıkış RMS en çok 0,041, tepe 0,12; kırpılma yok.
- Sessize alınınca RMS 0 oluyor ve yeni ses kaynağı başlatılmıyor (gereksiz işlemci kullanımı yok). Ses yeniden açılınca geri geliyor (0,050).
- Sessiz ayarı kaydediliyor: yenilemeden sonra hâlâ sessiz (RMS 0), düğme doğru simgede.
- Müziği kulakla dinleyemedim; tarz ve tekrar hissi değerlendirilmedi.

**Yeni kademeler, kapı etiketleri, "×2!" yazısı** — B06 satırına bakın. Görünüşe göre en büyük kalite sıçraması burada; yüksek kademeler "değerli" görünüyor.

**Zenginleşen makine** — Dönen kasa kadranı, kilitli kapılar, perçinler, ışıklar ve kasa haznesindeki para yığını göze hoş görünüyor ve parlaklık sınırın içinde. Tek not: kasa haznesindeki kırmızımsı para yığını tahtadaki paraların yansıması gibi görünüyor; "buraya düşen benim" hissi zayıf (P2, 25).

## 3. Yeni bulgular

| No | Önc. | Bulgu | Tekrar adımı | Beklenen | Gerçek | Sahip |
|---|---|---|---|---|---|---|
| Y1 | P2 | Büyük sayılarda KASA paneli TOZ hapının üstüne biniyor | 360x640 ya da 390x844, tr; `paraVer(123456789)`, `tozVer(98765)` | Ayrık | 390'da 6 px, 360'ta ~20 px çakışma: kasa simgesi "98,7 bin" yazısının üstüne geliyor (görsel 05). Kök neden: TOZ hapı etiketlendiği için genişledi (10–114 px), kasa paneli ortalı (360'ta ~94'ten başlıyor). en-US'de "K/M" kısa olduğu için çakışmıyor. | 16 |
| Y2 | P2 | 360x640'ta üst mesaj sütunu kapı bölgesini örtüyor | 360x640 tr, açılış: ipucu 2 satıra kırılıyor, ardından bir başarım bildirimi | Kapılar görünür | İpucu (2 satır) + bildirim ×2 kapısının etiketinin üstüne iniyor (görsel 05). Ajan 16 bunu 4 mesajda görmüştü; 360 tr'de 2 mesaj yetiyor. | 16 (+12 kamera) |
| Y3 | P2 (risk) | Performans: yazılımsal çizimde kare hızı ~%40 düştü | Aynı makinede 0.2.0 ile 0.3.1'i karşılaştır, 195x422 `?dusuk` | Bütçe korunur (orta Android 60 fps) | fps 22–24 → 13–14. Çizim çağrısı 39 → 52. Kare başına ana iş parçacığı süresi ort. 4,5 → 13,5 ms (p90 6,8 → 23,8). Profilde JS yalnızca ~%6; geri kalanı yerel GL beklemesi, yani ağırlık GPU tarafında (yeni makine geometrisi, kasa haznesi). Swiftshader gerçek GPU değil; **gerçek telefonda ölçülmeli.** | 18 (+25, 12) |
| Y4 | P2 | Yükseltici kapı ne yapıyor, söylenmiyor | Yükseltici kapıdan para geçir | "Kademe atladı" anlaşılır | "︽" etiketi ve geçişte "︽!" çıkıyor. Ne olduğu hiçbir yerde açıklanmıyor (ipucu yalnızca çoğalmadan söz ediyor). | 25 + 27 |
| Y5 | P2 | Paket bütçesi aşıldı (B17 kötüleşti) | `npx vite build` | < 5 MB | 5.074 kB (gzip 1.869 kB) | 18 |
| Y6 | P2 | Ödül alınınca klavye odağı BODY'ye düşüyor | Görevler > Başarımlar > Al | Odak panelde kalır | BODY (Ajan 16 da not etmiş) | 16 |
| Y7 | P2 | İngilizce görev metni | en-US, Görevler | "Buy 1 upgrade" | "Buy upgrades: 1" | 35 + 14 |
| Y8 | P2 | Çevrimdışı penceresi stok zaten doluyken de "Sen yokken stoğun doldu" diyor | Stok doluyken çık, ertesi gün dön | Durum neyse o yazar | Her zaman aynı metin | 16 + 35 |

P0 yok, yeni P1 yok. Konsolda hata yok.

## 4. 13+ oyuncu gözüyle: hâlâ boş ya da sıkıcı olan ne?
Tur 1'e göre çok daha "oyun" gibi: paralar değerli görünüyor, görevler ve başarımlar kısa hedef veriyor, "×2!" ve "+4" anlık ödül hissi yaratıyor. Hâlâ boş kalanlar:
1. **Stok bitince bekleme** (B03, Ajan 06). Hâlâ en büyük bırakma nedeni. Üstelik "150 para bırak" görevi oyuncuyu stoğu daha hızlı bitirmeye itiyor.
2. **Tek karar, x konumu.** Hareketli kapıya nişan almanın ödülü belirsiz. Öneri: bırakma kılavuzu bir kapıyla hizalanınca kapının rengini alsın; art arda kapı isabeti "seri" sayacı ve küçük bir değer artışı versin. (13, 26)
3. **Orta vadeli hedef yok.** Tek makine var (`acilma: null`). Günün 3 görevi veri notuna göre 5–10 dakikada bitiyor; ondan sonra yalnızca uzak başarımlar kalıyor. Öneri: verideki 6 glif ailesi × 10 kademeyle bir **glif albümü** (60 yuva, ilk kez yapılan glif albüme girer) ve ilk birkaç saatte açılan ikinci bir makine ya da tema. (07, 14, 08)
4. **Toz zayıf.** Yalnızca iki yükseltmede kullanılıyor; birikince harcanacak yer kalmıyor. Öneri: albüm yuvası açma ya da makine süsü gibi görünür harcamalar. (06)
5. **Büyük an seyrek.** 90 sn'de en yüksek kademe 4 oldu. Öneri: dönen kasa kadranını **sabit** bir doluluk göstergesine çevirmek (ör. kasaya 100 para düşünce "Glif Patlaması" ve belirli bir bonus). Rastgele çark ya da rulet olmamalı; kumar kuralı yüzünden ödül önceden belli olmalı. (13, 25, 26)
6. **Yükseltici kapı ve toz anlatılmıyor.** İlk geçişte bir kez "Para bir kademe atladı!" bildirimi göstermek yeterli. (16, 27)

## Parlaklık (ölçüt: ort ≤ 0,24, beyaz% ≤ 0,6)
| Görüntü | ort | beyaz% |
|---|---|---|
| ekran.py 390x844 açılış / oynanış | 0,1576 / 0,1596 | 0,018 / 0,044 |
| 360x640 en / 390 tr / 768x1024 / 1280x720 açılış | 0,190 / 0,168 / **0,206** / 0,120 | 0,031 / 0,022 / 0,009 / 0,008 |
| Büyük sayılar (4 boyut) | 0,108–0,183 | 0,040–0,098 |
| KADEME 5 afişi + mıknatıs anı | 0,184 | 0,044 |
| Kapı sv6 geçişleri | 0,174–0,192 | 0,086–0,089 |
| Kademe 1–10 | 0,189 | 0,022 |
| Görevler paneli (6 görüntü) | 0,070–0,117 | 0,017–0,188 |
Hepsi sınırın içinde.

## Değişen dosyalar
- `ofis/raporlar/test/tur-3.md`, `ofis/raporlar/ajan/30/2026-12-01-tur3.md` (bu rapor)
- `ofis/raporlar/test/tur-3/01…06-*.jpg` (6 görüntü, JPEG kalite 70)
- `ofis/ogrendiklerim/30.md`
- Depo dışı: `/home/claude/araclar/test-tur3.py`

## Doğrulama
- `npx tsc --noEmit -p .` → hata yok.
- `npx vitest run` → 18 dosya, **128 test geçti**.
- `npx vite build` → başarılı, JS 5.074 kB (gzip 1.869 kB).
- `test-tur3.py` → 9 senaryonun hepsi sonuna kadar çalıştı (ham sonuçlar `/tmp/t30c/sonuc-*.json`).
- **Önemli not:** 0.3.1 yazılımsal çizimde daha ağır. 195x422 `?dusuk` penceresi bile 8–14 fps veriyor, yani fizik gerçek zamanın %40–70'i hızında işliyor. Süreye bağlı sayılar (stok, olay sıklığı) kesin değil.
- Doğrulayamadıklarım: gerçek telefonda kare hızı (Y3), dokunmatik ve titreşim, müziğin kulağa nasıl geldiği.

## Kalan sorunlar / riskler
- Y3 gerçek cihazda doğrulanmazsa K1 performans bütçesi bilinmez durumda kalır.
- B02 ve B03 açık (12 ve 06'da).

## Sonraki tur önerim
- 12 ve 06 teslim edince `test-tur3.py --senaryo boyut3,ilkhiz3` ile yeniden doğrulamak.
- Bot ve süre ölçümleri için `__glif` kancasına "fizik adımı ilerlet" (sabit adımlı, çizimsiz) seçeneği eklenmesini 04'ten istiyorum; yazılımsal çizimdeki yavaşlık ölçümleri bozuyor.
