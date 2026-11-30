# Çekirdek Döngü — His Hedefleri (Ajan 05)

Sayısal değerler `tasarim/cekirdek.json` ve `tasarim/makineler/*.json` dosyalarındadır. Bu belge **neden** ve **kabul aralığı** yazar.

## Bırakma
- Oyuncu dokunduğu yatay konumdan para bırakır; ekranın üstünde bırakma çizgisi parmağı izler.
- Basılı tutunca `beklemeSaniye` aralıkla sürekli bırakır. Kabul: 0.10–0.25 sn.
- Para hafif eğik ve hafif dönerek düşer; aynı noktaya bırakılan paralar üst üste dizilmez, dağılır.

## İtici raf
- İleri geri hareket periyodu 3.2 sn (kabul 2.6–4.0). Üstüne düşen paralar arka duvara takılıp öne dökülür.
- İtici asla durmaz; oyuncu bir şey yapmasa da makine "canlı" görünür.

## Dökülme
- Ön kenardan düşen para kasaya girer: kıvılcım, parlak tın, sayaç artışı, kısa titreşim.
- Yan kenardan düşen para öğütücüye gider (K2: glif tozu). K1'de yalnızca sönük bir kıvılcım ve boğuk ses.
- 1 saniyede 6+ para dökülürse kısa ağır çekim ve ekran sarsıntısı. Kabul: ağır çekim dakikada en fazla birkaç kez, rahatsız etmeden.

## Ses
- Her çarpışma sesi kuvvetle orantılı; hafif temaslar sessiz. Aynı anda çok ses çalarsa sınırlayıcı keser.

## Başarı ölçütü (bölüm 2.4)
Oyuncu hiçbir şey kazanmasa bile izlemek keyifli olmalı. Onay ekran kaydı ya da ekran görüntüsü üzerinden verilir.
