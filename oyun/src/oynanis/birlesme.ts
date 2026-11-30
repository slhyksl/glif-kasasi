// Ajan 13 — Birleşme: aynı aile ve kademeden üç para birbirine değerse tek bir üst kademe paraya dönüşür.
// Saf fonksiyon: yalnızca konum listesi alır, hangi üçlülerin birleşeceğini söyler.

export interface BirlesmeAdayi {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Paranın yarıçapı (kademe ölçeği dahil). */
  r: number;
  /** Aynı anahtarlı paralar birleşebilir (ör. "aile:kademe"). */
  anahtar: string;
}

/**
 * Birbirine değen (merkez uzaklığı ≤ (r1+r2) × pay) aynı anahtarlı paralardan oluşan
 * kümelerden en fazla `sinir` tane üçlü seçer. Her para en fazla bir üçlüde yer alır.
 */
export function birlesmeUcluleri(adaylar: BirlesmeAdayi[], pay: number, sinir = 2): [number, number, number][] {
  const gruplar = new Map<string, BirlesmeAdayi[]>();
  for (const a of adaylar) {
    const g = gruplar.get(a.anahtar);
    if (g) g.push(a);
    else gruplar.set(a.anahtar, [a]);
  }
  const sonuc: [number, number, number][] = [];
  for (const grup of gruplar.values()) {
    if (grup.length < 3) continue;
    const n = grup.length;
    const komsu: number[][] = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = grup[i];
        const b = grup[j];
        const esik = (a.r + b.r) * pay;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        if (dx * dx + dy * dy + dz * dz <= esik * esik) {
          komsu[i].push(j);
          komsu[j].push(i);
        }
      }
    const kullanildi = new Array<boolean>(n).fill(false);
    for (let i = 0; i < n && sonuc.length < sinir; i++) {
      if (kullanildi[i]) continue;
      // i'den başlayıp genişlik öncelikli arama: ilk üç kullanılmamış düğüm
      const secilen: number[] = [i];
      const sira = [i];
      const gorulen = new Set([i]);
      while (sira.length && secilen.length < 3) {
        const u = sira.shift() as number;
        for (const v of komsu[u]) {
          if (gorulen.has(v) || kullanildi[v]) continue;
          gorulen.add(v);
          sira.push(v);
          secilen.push(v);
          if (secilen.length === 3) break;
        }
      }
      if (secilen.length === 3) {
        for (const k of secilen) kullanildi[k] = true;
        sonuc.push([grup[secilen[0]].id, grup[secilen[1]].id, grup[secilen[2]].id]);
      }
    }
    if (sonuc.length >= sinir) break;
  }
  return sonuc;
}
