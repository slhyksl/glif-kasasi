# Stil Rehberi (Ajan 23)

## Ruh hâli
Gece yarısı atari salonu + antik kasa dairesi. Koyu zemin, keskin neon kenarlar, sıcak altın paralar. Gizemli ama davetkâr; korku öğesi yok.

## Renk paleti
| Ad | Renk | Kullanım |
|---|---|---|
| Gece | `#05060d` | arka plan |
| Gövde | `#0b0d18` | makine metali |
| Zemin | `#141a2e` | oyun alanı |
| Neon camgöbeği | `#3df5ff` | birincil ışık, glif ışıması, bırakma çizgisi |
| Neon mor | `#b04dff` | ikincil ışık, öğütücü, arka pano |
| Kasa altını | `#ffcf5a` | kasa ağzı, kazanç yazıları |
| Para metali | `#e0a640` | 1. aile para gövdesi |

## Işık dili
- Neon yalnızca kenarlarda ve sembollerde; geniş yüzeyler koyu kalır. Parlama (bloom) yalnızca neon ve glif ışımasında görünmeli; para gövdesi parlamamalı.
- Kasa ağzı altın ışıkla "ödül yönünü" gösterir; dökülmede kısa süre parlar.

## Malzeme
- Paralar: metal (metalness 1), orta pürüzlülük, yüzde oyma glif + glifte neon ışıma, kenarda diş izi.
- Makine: koyu metal, altıgen ızgara desenli zemin, cam yan paneller (çok saydam).

## Semboller
Özgün, uydurma glifler: 3×3 ızgara üzerinde kırık çizgiler + halka + nokta. Harfe, rakama, dini/mistik ya da kültürel bir işarete benzeyen glif kullanılmaz. Onaylı tohumlar: `sanat/glifler/glifDoku.ts → ONAYLI_TOHUMLAR`.

## Yazı
Sistem yazı tipi (indirilen yazı tipi yok). Sayılar `tabular-nums`. Kasa değeri kalın, altın, hafif ışımalı.

## Arayüz
Yarı saydam koyu paneller, 1 px neon çerçeve, yuvarlak köşeler. Dokunma alanları ≥ 44 px.
