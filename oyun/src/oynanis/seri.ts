// Ajan 13 — Nişan serisi: oyuncunun art arda kapıdan geçirdiği bırakmalar. Eşiklerde (3, 5, 10) küçük, sabit
// değer bonusu; kapıyı kaçıran bırakma seriyi sıfırlar. Bir de "şimdi bırakırsam hangi kapıdan geçer" tahmini
// (bırakma kılavuzu o kapının rengini alır). Saf fonksiyonlar, test edilir. Sayılar tasarim/patlama.json'da.
import patlamaJson from '../../../tasarim/patlama.json';
import type { KapiTanim } from '../veri';
import { kapiGenisligi, kapiX } from './kapilar';

export interface SeriEsigi {
  seri: number;
  carpan: number;
}

export const SERI_ESIKLERI: SeriEsigi[] = patlamaJson.seri.esikler;

export class Seri {
  sayi = 0;
  enIyi = 0;
  private readonly esikler: SeriEsigi[];

  constructor(esikler: SeriEsigi[] = SERI_ESIKLERI) {
    this.esikler = [...esikler].sort((a, b) => a.seri - b.seri);
  }

  /** Bırakma bir kapıdan geçti. Tam bir eşiğe ulaşıldıysa o eşiği döndürür. */
  isabet(): SeriEsigi | null {
    this.sayi++;
    this.enIyi = Math.max(this.enIyi, this.sayi);
    return this.esikler.find((e) => e.seri === this.sayi) ?? null;
  }

  /** Bırakma kapıyı kaçırdı: seri sıfırlanır, önceki değer döner. */
  kacirdi(): number {
    const onceki = this.sayi;
    this.sayi = 0;
    return onceki;
  }

  /** Şu anki seviye: sayıya ulaşılmış en yüksek eşik (yoksa null). */
  get seviye(): SeriEsigi | null {
    let s: SeriEsigi | null = null;
    for (const e of this.esikler) if (this.sayi >= e.seri) s = e;
    return s;
  }

  /** Kasaya girişlere uygulanan çarpan (seri sürdükçe). */
  get carpan(): number {
    return this.seviye?.carpan ?? 1;
  }
}

/** y0 yüksekliğinden vy0 (aşağı negatif) hızla bırakılan cismin hedefY'ye düşme süresi (yerçekimi g < 0). */
export function dusmeSuresi(y0: number, hedefY: number, vy0: number, g: number): number {
  const d = y0 - hedefY;
  if (d <= 0) return 0;
  const a = -g / 2;
  const b = -vy0;
  return (-b + Math.sqrt(b * b + 4 * a * d)) / (2 * a);
}

/**
 * x'ten şimdi (t anında) bırakılan para hangi açık kapıdan geçer? Para önce en üstteki kapıya varır; her kapı için
 * paranın oraya vardığı andaki kapı konumu kullanılır. pay (<1): kenarda "geçer mi geçmez mi" belirsizliğini daraltır.
 */
export function nisanKapisi(
  kapilar: KapiTanim[],
  x: number,
  t: number,
  birakmaY: number,
  vy0: number,
  g: number,
  genislikCarpani: number,
  pay = 0.85,
): KapiTanim | null {
  let secilen: KapiTanim | null = null;
  for (const k of kapilar) {
    if (secilen && k.y <= secilen.y) continue;
    const kx = kapiX(k, t + dusmeSuresi(birakmaY, k.y, vy0, g));
    if (Math.abs(x - kx) <= (kapiGenisligi(k, genislikCarpani) / 2) * pay) secilen = k;
  }
  return secilen;
}
