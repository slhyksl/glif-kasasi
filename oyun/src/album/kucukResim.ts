// Ajan 07 (tur 4) / Ajan 24 (tur 5) — Albüm küçük resimleri: oyundaki para yüzü dokusundan (sanat/glifler/glifDoku.ts)
// 72 px daire. Kademe yüzü 10 kez üretilir; aile kimliği (glif mine rengi + halka deseni, sanat/glifler/aileIzi.ts)
// oyundaki shader ile aynı kuralla üstüne çizilir. Albüm ilk açılınca bir kez üretilir (6 aile × 10 kademe × renkli +
// silik siluet), sonra önbellekten.
import { paraDokulariUret, ONAYLI_TOHUMLAR } from '../../../sanat/glifler/glifDoku';
import { gorunumCoz, type ParaGorunum } from '../../../sanat/glifler/paraStili';
import { aileIziCoz, aileYuzuCiz, glifMaskesi } from '../../../sanat/glifler/aileIzi';
import { kademeHatti } from '../sahne/paraCizim';
import { GLIFLER, type KademeTanim } from '../veri';

const BOY = 72;

export interface KucukResim {
  renk: string;
  siluet: string;
}

let onbellek: KucukResim[][] | null = null;

/** Aile ve kademe başına (resim[aile][kademe - 1]) para yüzü küçük resmi ve silik siluet (data URL). */
export function albumResimleri(): KucukResim[][] {
  if (onbellek) return onbellek;
  const izler = GLIFLER.aileler.map((a, i) => aileIziCoz(i, a));
  const sonuc: KucukResim[][] = izler.map(() => []);
  for (const k of GLIFLER.kademeler) {
    const g = gorunumCoz(k.kademe, (k as KademeTanim & { gorunum?: Partial<ParaGorunum> }).gorunum);
    const d = paraDokulariUret(ONAYLI_TOHUMLAR[k.tohumSirasi % ONAYLI_TOHUMLAR.length], g, kademeHatti(g), k.kademe);
    const yuz = d.yuz.image as HTMLCanvasElement;
    const maske = glifMaskesi(d.isima.image as HTMLCanvasElement);
    izler.forEach((iz, a) => {
      const c = document.createElement('canvas');
      c.width = c.height = BOY;
      const x = c.getContext('2d');
      if (!x) {
        sonuc[a].push({ renk: '', siluet: '' });
        return;
      }
      x.save();
      x.beginPath();
      x.arc(BOY / 2, BOY / 2, BOY / 2 - 1, 0, Math.PI * 2);
      x.clip();
      aileYuzuCiz(x, BOY, yuz, maske, g, iz);
      x.restore();
      const renk = c.toDataURL();
      // Silik siluet: aynı biçim, neredeyse tamamen koyu (glif çizgileri ve aile halkası belli belirsiz kalır)
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(9, 11, 24, 0.84)';
      x.fillRect(0, 0, BOY, BOY);
      sonuc[a].push({ renk, siluet: c.toDataURL() });
    });
    for (const t of Object.values(d)) t.dispose();
  }
  onbellek = sonuc;
  return onbellek;
}
