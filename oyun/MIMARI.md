# Mimari (Ajan 04)

## Katmanlar
```
tasarim/*.json  ──►  oyun/src/veri.ts  (tek giriş; tipli)
                          │
      ┌───────────────────┼─────────────────────────────┐
      ▼                   ▼                             ▼
 fizik/ (11)        oynanis/ (13)                 ilerleme/ (14)
 Rapier dünyası  ◄─ bırakma, dökülme kuralları ─► kasa, biçim
      │                   │ olaylar (kasayaGirdi, birakildi, ...)
      ▼                   ▼
 sahne/ (12)  efekt/ (26)  ses/ (17)  arayuz/ (16)  dil/ (35)
      ▲
 sanat/glifler (24), sanat/makineler (25): dokular ve gövde, kodla üretilir
```
`oyun/src/main.ts` (Ajan 04) yalnızca bağlar: oyun kuralı ya da sayı içermez.

## Kurallar
- **Sabit adımlı fizik.** `fizik.adim()` her zaman `fizikAdimi` kadar ilerler; ana döngü biriktirir, karede en fazla `enFazlaAltAdim` adım atar.
- **Olaylarla bağlan.** Oynanış, görsel ve sesi doğrudan çağırmaz; `MakineOlaylari` arayüzü üzerinden haber verir.
- **Veri koda gömülmez.** Sayılar `tasarim/`, metinler `oyun/src/dil/`.
- **Saf mantık test edilir.** `dokulme.ts`, `bicim.ts`, `sayac.ts`, `agirCekim.ts` DOM'suz çalışır; fizik testi Rapier'i Node'da başlatır.
- **Çizim tek çağrı.** Paralar tek `InstancedMesh`; havuzlanmış parçacıklar tek `Points`.
- **Bağımlılık.** Yeni paket yalnızca Ajan 04 onayıyla ve `LISANSLAR.md` kaydıyla.

## Bilinen teknik borç
- Paket boyutu ~4,9 MB (sıkıştırılmış ~1,8 MB). En büyük pay Rapier'in JS içine gömülü WebAssembly'si. K4'te ayrı `.wasm` dosyalı sürüme geçiş ve kod bölme değerlendirilecek (Ajan 18).
- Etkin cisimlerin çoğu itici temas zinciri yüzünden uyumuyor; gerçek telefonda kare süresi ölçülmedi (Ajan 18, K1 kapanışında).
