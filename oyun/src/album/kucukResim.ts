// Ajan 07 (tur 4) — Albüm küçük resimleri: oyundaki para yüzü dokusundan (sanat/glifler/glifDoku.ts) 72 px daire.
// Albüm ilk açılınca bir kez üretilir (10 kademe × renkli + silik siluet), sonra önbellekten.
import { paraDokulariUret, ONAYLI_TOHUMLAR } from '../../../sanat/glifler/glifDoku';
import { gorunumCoz, type ParaGorunum } from '../../../sanat/glifler/paraStili';
import { kademeHatti } from '../sahne/paraCizim';
import { GLIFLER, type KademeTanim } from '../veri';

const BOY = 72;

export interface KucukResim {
  renk: string;
  siluet: string;
}

let onbellek: KucukResim[] | null = null;

/** Kademe başına (indeks = kademe - 1) para yüzü küçük resmi ve silik siluet (data URL). */
export function albumResimleri(): KucukResim[] {
  if (onbellek) return onbellek;
  onbellek = GLIFLER.kademeler.map((k) => {
    const c = document.createElement('canvas');
    c.width = c.height = BOY;
    const x = c.getContext('2d');
    if (!x) return { renk: '', siluet: '' };
    const g = gorunumCoz(k.kademe, (k as KademeTanim & { gorunum?: Partial<ParaGorunum> }).gorunum);
    const d = paraDokulariUret(ONAYLI_TOHUMLAR[k.tohumSirasi % ONAYLI_TOHUMLAR.length], g, kademeHatti(g), k.kademe);
    x.save();
    x.beginPath();
    x.arc(BOY / 2, BOY / 2, BOY / 2 - 1, 0, Math.PI * 2);
    x.clip();
    x.drawImage(d.yuz.image as CanvasImageSource, 0, 0, BOY, BOY);
    x.restore();
    const renk = c.toDataURL();
    // Silik siluet: aynı biçim, neredeyse tamamen koyu (glif çizgileri belli belirsiz kalır)
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(9, 11, 24, 0.84)';
    x.fillRect(0, 0, BOY, BOY);
    const siluet = c.toDataURL();
    for (const t of Object.values(d)) t.dispose();
    return { renk, siluet };
  });
  return onbellek;
}
