// Ajan 13 — Glif Patlaması: kasaya giren paralarla dolan SABİT gösterge. Dolunca hep aynı, önceden açıklanmış
// ödül: belirli süre kasaya girişler ×carpan ve üstten soldan sağa sabit sıralı para yağmuru. Rastgelelik yok.
// Saf mantık (görüntü/ses yok), test edilir. Sayılar tasarim/patlama.json'da.
import patlamaJson from '../../../tasarim/patlama.json';
import type { KapiTanim } from '../veri';
import type { SeriEsigi } from './seri';

export interface PatlamaAyar {
  /** Göstergeyi dolduran para sayısı. */
  hedefPara: number;
  /** Göstergedeki çentik sayısı (yalnızca görünüm). */
  centik: number;
  /** Patlama süresi (sn, fizik zamanı). */
  sure: number;
  /** Patlama sürerken kasaya girişlerin çarpanı. */
  carpan: number;
  yagmurAdet: number;
  yagmurAralik: number;
}

export const PATLAMA_VERI = patlamaJson;
export const PATLAMA: PatlamaAyar = { ...patlamaJson.gosterge, ...patlamaJson.patlama };

export class GlifPatlamasi {
  /** Göstergedeki para (0..hedefPara-1). */
  dolum = 0;
  /** Patlamanın kalan süresi (sn); 0 ise patlama yok. */
  kalan = 0;
  /** Bu oturumdaki patlama sayısı. */
  sayac = 0;
  /** Yağmurda sırada bekleyen para sayısı ve bir sonrakine kalan süre. */
  private yagmurKalan = 0;
  private yagmurSayaci = 0;

  constructor(readonly ayar: PatlamaAyar = PATLAMA) {}

  get etkin(): boolean {
    return this.kalan > 0;
  }

  /** Göstergenin gösterdiği oran: normalde doluluk, patlama sürerken kalan süre. */
  get oran(): number {
    return this.etkin ? this.kalan / this.ayar.sure : this.dolum / this.ayar.hedefPara;
  }

  /** Kasaya girişlere uygulanan çarpan. */
  get carpan(): number {
    return this.etkin ? this.ayar.carpan : 1;
  }

  /** Kasaya bir para girdi. Gösterge dolduysa patlamayı başlatır ve true döner. Patlama sürerken dolmaz. */
  paraGirdi(): boolean {
    if (this.etkin) return false;
    this.dolum++;
    if (this.dolum < this.ayar.hedefPara) return false;
    this.baslat();
    return true;
  }

  /** Göstergeyi doldurup patlamayı hemen başlatır (test kancası ve paraGirdi için). */
  baslat(): void {
    this.dolum = 0;
    this.kalan = this.ayar.sure;
    this.sayac++;
    this.yagmurKalan = this.ayar.yagmurAdet;
    this.yagmurSayaci = 0;
  }

  /**
   * Süreyi ilerletir. Bu adımda bırakılacak yağmur paralarının sıra numaralarını (0..yagmurAdet-1) döndürür.
   * Sıra numarası x konumunu belirler (yagmurX): soldan sağa süpürme, rastgele değil.
   */
  guncelle(dt: number): number[] {
    if (this.kalan > 0) this.kalan = Math.max(0, this.kalan - dt);
    const cikan: number[] = [];
    if (this.yagmurKalan <= 0) return cikan;
    this.yagmurSayaci -= dt;
    while (this.yagmurKalan > 0 && this.yagmurSayaci <= 0) {
      cikan.push(this.ayar.yagmurAdet - this.yagmurKalan);
      this.yagmurKalan--;
      this.yagmurSayaci += this.ayar.yagmurAralik;
    }
    return cikan;
  }
}

/** Yağmurun i. parasının x'i: bırakma aralığını soldan sağa eşit adımlarla tarar. */
export function yagmurX(i: number, adet: number, xMin: number, xMax: number): number {
  return xMin + ((i + 0.5) / Math.max(1, adet)) * (xMax - xMin);
}

/** Patlama ve seri olayları (MakineOyunu.ekOlaylar). Görüntü/ses bunları dinler. */
export interface PatlamaOlaylari {
  glifPatlamasi?(sure: number, carpan: number): void;
  /** Bırakma kapıdan geçti; seri arttı. esik: tam bu sayıda yeni bonus seviyesine ulaşıldıysa. */
  seriArtti?(seri: number, kapi: KapiTanim, kx: number, esik: SeriEsigi | null): void;
  /** Kapıyı kaçıran bırakma seriyi sıfırladı (onceki > 0). */
  seriKirildi?(onceki: number): void;
}
