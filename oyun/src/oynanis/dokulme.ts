// Ajan 13 — Düşen bir paranın nereye gittiğini belirler. Saf fonksiyon, test edilir.
import type { MakineOlcu } from '../veri';

export type DokulmeYonu = 'kasa' | 'ogutucu' | 'kayip';

/**
 * kasa: ön kenardan döküldü (kazanç).
 * ogutucu: yan açıklıktan düştü (K2'de glif tozu).
 * kayip: zeminin içinden düştü; olmamalı, fizik hatası sayılır.
 */
export function dokulmeYonu(x: number, z: number, o: MakineOlcu): DokulmeYonu {
  const yarim = o.genislik / 2;
  if (z > o.zeminOnZ - 0.25 && Math.abs(x) <= yarim + 0.6) return 'kasa';
  if (Math.abs(x) > yarim - 0.05 && z > o.yanDuvarBitisZ - 0.3) return 'ogutucu';
  return 'kayip';
}
