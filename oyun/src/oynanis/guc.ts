// Ajan 13 — Güç paraları: hangi gücün çıkacağı (ağırlıklı seçim). Saf fonksiyon.
import type { GucTuru } from '../veri';

export function gucSec(tablo: { id: GucTuru; agirlik: number }[], r: number): GucTuru {
  const toplam = tablo.reduce((t, g) => t + g.agirlik, 0);
  let k = r * toplam;
  for (const g of tablo) {
    k -= g.agirlik;
    if (k < 0) return g.id;
  }
  return tablo[tablo.length - 1].id;
}
