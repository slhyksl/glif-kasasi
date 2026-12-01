// Ajan 14 — Günlük görevler: her yerel gün havuzdan (gün numarasıyla tohumlanmış) N görev seçilir.
// Aynı gün aynı görevler çıkar; yeniden açıp kapatmak görev değiştirmez.
import type { GunlukGorevDurumu } from './durum';
import type { GunlukGorevTanim } from './veri';

/** Gün numarasından tohumlanmış küçük rastgele sayı üreteci (xorshift32). */
function tohumlu(tohum: number): () => number {
  let s = Math.imul(tohum ^ 0x9e3779b9, 0x85ebca6b) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Günün görevleri: ağırlıklı, tekrarsız; aynı gruptan ikisi birlikte çıkmaz. */
export function gunlukSec(gun: number, havuz: readonly GunlukGorevTanim[], adet: number): GunlukGorevTanim[] {
  const r = tohumlu(gun);
  for (let i = 0; i < 3; i++) r(); // ilk çıktılar tohuma çok yakın: ısındır
  const kalan = havuz.filter((g) => g.agirlik > 0);
  const secilen: GunlukGorevTanim[] = [];
  while (secilen.length < adet && kalan.length) {
    const toplam = kalan.reduce((t, g) => t + g.agirlik, 0);
    let x = r() * toplam;
    let i = 0;
    while (i < kalan.length - 1 && x >= kalan[i].agirlik) x -= kalan[i++].agirlik;
    const g = kalan[i];
    secilen.push(g);
    for (let j = kalan.length - 1; j >= 0; j--) if (kalan[j] === g || (g.grup && kalan[j].grup === g.grup)) kalan.splice(j, 1);
  }
  return secilen;
}

/** 2 anlamlı basamağa yuvarlar (ör. 375 → 380), 100'ün altında tam sayıya. */
export function guzelYuvarla(n: number): number {
  if (!(n > 0)) return 1;
  if (n < 100) return Math.max(1, Math.round(n));
  const p = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}

/** Günün görev durumlarını kurar. carpan: ölçekli görevlerin hedef çarpanı (Para Değeri). */
export function gunlukKur(gun: number, havuz: readonly GunlukGorevTanim[], adet: number, carpan: number): GunlukGorevDurumu[] {
  return gunlukSec(gun, havuz, adet).map((g) => ({
    id: g.id,
    hedef: g.olcekli ? guzelYuvarla(g.hedef * Math.max(1, carpan)) : g.hedef,
    ilerleme: 0,
    alindi: false,
  }));
}

export function gorevTamamMi(g: GunlukGorevDurumu): boolean {
  return g.ilerleme >= g.hedef;
}
