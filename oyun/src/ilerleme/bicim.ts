// Ajan 14 — Büyük sayıları okunur biçimde yazar (ör. 12.345 → "12,3B" / "12.3K").
export interface SayiBicimi {
  ekler: string[];
  ondalik: string;
  binlik: string;
}

export function sayiBicimle(n: number, b: SayiBicimi): string {
  if (!Number.isFinite(n)) return '∞';
  const isaret = n < 0 ? '-' : '';
  let v = Math.abs(n);
  if (v < 1000) return isaret + Math.floor(v).toString();
  let i = 0;
  while (v >= 1000 && i < b.ekler.length - 1) {
    v /= 1000;
    i++;
  }
  const basamak = v < 10 ? 2 : v < 100 ? 1 : 0;
  // Yuvarlamada üst basamağa taşmayı engelle (999.95 → 999,9 gibi kalır)
  const carpan = 10 ** basamak;
  const kesik = Math.floor(v * carpan) / carpan;
  let metin = kesik.toFixed(basamak);
  if (basamak > 0) metin = metin.replace(/0+$/, '').replace(/\.$/, '');
  metin = metin.replace('.', b.ondalik);
  return isaret + metin + b.ekler[i];
}
