// Ajan 14 — Kalıcı başarımlar: eşik aşılınca açılır, ödülü bir kez alınır.
import type { GorevKaydi } from './durum';
import type { BasarimOlcu, BasarimTanim } from './veri';

/** Başarımların okuduğu güncel değerler. toplamKapi: makinedeki kapı sayısı (hedefi null olan için). */
export type BasarimDegerleri = Record<BasarimOlcu, number> & { toplamKapi: number };

export function basarimHedefi(t: BasarimTanim, d: Pick<BasarimDegerleri, 'toplamKapi'>): number {
  return t.hedef ?? Math.max(1, d.toplamKapi);
}

export function basarimIlerleme(t: BasarimTanim, d: BasarimDegerleri): { deger: number; hedef: number } {
  const hedef = basarimHedefi(t, d);
  return { deger: Math.min(hedef, Math.max(0, d[t.olcu] ?? 0)), hedef };
}

/** Eşiği aşılan ama henüz açılmamış başarımları açar. Dönüş: yeni açılanların kimlikleri. */
export function basarimKontrol(k: GorevKaydi, tanimlar: readonly BasarimTanim[], d: BasarimDegerleri): string[] {
  const yeni: string[] = [];
  const acilan = k.basarimlar.acilan;
  for (const t of tanimlar) {
    if (acilan.includes(t.id)) continue;
    if ((d[t.olcu] ?? 0) >= basarimHedefi(t, d)) {
      acilan.push(t.id);
      yeni.push(t.id);
    }
  }
  return yeni;
}

export type BasarimHali = 'kilitli' | 'acik' | 'alindi';

export function basarimHali(k: GorevKaydi, id: string): BasarimHali {
  if (k.basarimlar.alinan.includes(id)) return 'alindi';
  return k.basarimlar.acilan.includes(id) ? 'acik' : 'kilitli';
}
