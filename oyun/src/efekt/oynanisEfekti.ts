// Ajan 13 (+26 efekt) — Glif Patlaması ve nişan serisinin görüntü/ses tepkileri. Kural yok; MakineOyunu'nun
// ekOlaylar'ını dinler, her karede göstergeyi ve kılavuz nişanını günceller. Tatmin biçim/hareket/renkle verilir:
// gösterge halkası dışa açılır, halkadan dışa glif kıymıkları saçılır, para yağmuru yağar; ışık patlaması yok.
import type { MakineOyunu } from '../oynanis/makine';
import type { PatlamaOlaylari } from '../oynanis/patlama';
import { PATLAMA_VERI } from '../oynanis/patlama';
import type { MakineGorunumu } from '../../../sanat/makineler/makineGorunum';
import type { Parcaciklar } from './parcacik';
import type { Sarsinti } from './sarsinti';
import type { Ses } from '../ses/ses';
import type { BirakmaKilavuzu } from '../sahne/birakmaKilavuzu';
import { kapiRengi, type KapiCizim } from '../sahne/kapiCizim';
import { etkinDil, t } from '../dil/dil';

/**
 * Dil anahtarının metni; anahtar dil dosyasında yoksa (Ajan 07 ekleyene dek) tasarim/patlama.json'daki yedek.
 */
export function oynanisMetni(anahtar: string, degerler: Record<string, string | number> = {}): string {
  const m = t(anahtar, degerler);
  if (m !== anahtar) return m;
  const yedek = (PATLAMA_VERI.yedekYazi as unknown as Record<string, Record<string, string>>)[etkinDil()]?.[anahtar];
  return yedek ? yedek.replace(/\{(\w+)\}/g, (_, k: string) => String(degerler[k] ?? `{${k}}`)) : anahtar;
}

export interface OynanisEfektBaglam {
  oyun: MakineOyunu;
  gorunum: MakineGorunumu;
  parcacik: Parcaciklar;
  sarsinti: Sarsinti;
  ses: Ses;
  kilavuz: BirakmaKilavuzu;
  kapiCizim: KapiCizim;
  kasaRengi: string;
  birakmaZ: number;
  afis(metin: string, renk: string): void;
  titret(ms: number): void;
}

export class OynanisEfekti {
  readonly olaylar: PatlamaOlaylari;
  private readonly yaziEnAz = PATLAMA_VERI.seri.yaziEnAz;

  constructor(private readonly b: OynanisEfektBaglam) {
    this.olaylar = {
      glifPatlamasi: (_sure, carpan) => this.patla(carpan),
      seriArtti: (seri, kapi, kx, esik) => {
        if (seri < this.yaziEnAz) return;
        const renk = kapiRengi(kapi.tur);
        const alt = esik ? oynanisMetni('seri.bonus', { n: Math.round((esik.carpan - 1) * 100) }) : null;
        b.kapiCizim.seriGoster(kapi.id, oynanisMetni('seri.yazi', { n: seri }), alt, !!esik);
        if (!esik) return;
        // eşik: kapıdan yukarı ve yanlara kıvılcım yelpazesi + yükselen akor (seviye arttıkça tizleşir)
        b.parcacik.sac(kx, kapi.y + 0.3, b.birakmaZ, 10 + seri, renk, 2.6, 0, 1, 0, 0.45, 0.6);
        b.ses.birlesme(seri >= 10 ? 7 : seri >= 5 ? 5 : 3);
        b.sarsinti.ekle(0.1);
        b.titret(18);
      },
      seriKirildi: (onceki) => {
        if (onceki >= this.yaziEnAz) b.kilavuz.kirildi();
      },
    };
  }

  private patla(carpan: number): void {
    const b = this.b;
    b.gorunum.gostergePatla();
    // göstergenin halkasından dışa uçan glif kıymıkları (çember boyunca 16 nokta, sabit düzen)
    const m = b.gorunum.gostergeMerkez;
    const r = b.gorunum.gostergeYaricap * 0.83;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      b.parcacik.sac(m.x + c * r, m.y + s * r, m.z, 2, i % 2 ? b.kasaRengi : '#3df5ff', 2.2, c, s, 0.25, 0.5, 0.8);
    }
    b.gorunum.kasaIsigi(1);
    b.sarsinti.ekle(0.35);
    b.titret(40);
    b.ses.buyukDokulme();
    b.ses.guc('yagmur');
    b.afis(oynanisMetni('patlama.afis', { n: carpan }), b.kasaRengi);
  }

  /** Patlama sürerken durum satırı (yoksa null). */
  durumMetni(): string | null {
    const p = this.b.oyun.patlama;
    return p.etkin ? oynanisMetni('patlama.durum', { n: p.ayar.carpan, s: Math.ceil(p.kalan) }) : null;
  }

  /** Her kare: gösterge ve kılavuz nişanı. */
  guncelle(hedefX: number): void {
    const p = this.b.oyun.patlama;
    this.b.gorunum.gostergeAyarla(p.oran, p.etkin);
    const k = this.b.oyun.nisanKapisi(hedefX);
    this.b.kilavuz.nisan(k ? kapiRengi(k.tur) : null, k?.id ?? null);
  }
}
