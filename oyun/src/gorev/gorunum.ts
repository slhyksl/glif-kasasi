// Ajan 14 — Görev panelinin okuduğu veri (DOM'suz). Para tutarları oyuncunun alacağı hâliyle (ölçekli) verilir.
import type { GorevSistemi, AlinabilirSayisi } from './sistem';
import { odulOlcekle } from './sistem';
import { basarimIlerleme, type BasarimDegerleri } from './basarim';
import { gorevTamamMi } from './gunluk';
import type { GirisDurumu } from './giris';
import type { GorevOlcu } from './veri';

export type SatirHali = 'devam' | 'hazir' | 'alindi';

export interface GirisHucresi {
  gun: number;
  para: number;
  toz: number;
}

export interface GorevSatiri {
  id: string;
  olcu: GorevOlcu;
  ilerleme: number;
  hedef: number;
  para: number;
  toz: number;
  hal: SatirHali;
}

export interface BasarimSatiri {
  id: string;
  ilerleme: number;
  hedef: number;
  para: number;
  toz: number;
  hal: SatirHali;
}

export interface PanelVerisi {
  giris: { hucreler: GirisHucresi[]; durum: GirisDurumu };
  gorevler: GorevSatiri[];
  /** Sıra: alınabilir → sürüyor → alınmış (her grupta veri sırası). */
  basarimlar: BasarimSatiri[];
  acilanBasarim: number;
  sayilar: AlinabilirSayisi;
}

const SIRA: Record<SatirHali, number> = { hazir: 0, devam: 1, alindi: 2 };

export function panelVerisi(s: GorevSistemi, bugun: number, carpan: number, d: BasarimDegerleri): PanelVerisi {
  const hucreler = s.veri.giris.gunler.map((o, i) => ({ gun: i + 1, ...odulOlcekle(o, carpan) }));
  const gorevler: GorevSatiri[] = [];
  for (const g of s.durum.gunluk.gorevler) {
    const t = s.gorevTanim(g.id);
    if (!t) continue;
    const o = odulOlcekle(t, carpan);
    gorevler.push({
      id: g.id,
      olcu: t.olcu,
      ilerleme: g.ilerleme,
      hedef: g.hedef,
      para: o.para,
      toz: o.toz,
      hal: g.alindi ? 'alindi' : gorevTamamMi(g) ? 'hazir' : 'devam',
    });
  }
  let acilanBasarim = 0;
  const basarimlar: BasarimSatiri[] = s.veri.basarimlar.map((t) => {
    const hal = s.basarimHali(t.id);
    if (hal !== 'kilitli') acilanBasarim++;
    const i = basarimIlerleme(t, d);
    const o = odulOlcekle(t, carpan);
    return {
      id: t.id,
      ilerleme: hal === 'kilitli' ? i.deger : i.hedef,
      hedef: i.hedef,
      para: o.para,
      toz: o.toz,
      hal: hal === 'alindi' ? 'alindi' : hal === 'acik' ? 'hazir' : 'devam',
    };
  });
  basarimlar.sort((a, b) => SIRA[a.hal] - SIRA[b.hal]); // kararlı sıralama: grup içinde veri sırası korunur
  return { giris: { hucreler, durum: s.girisDurumu(bugun) }, gorevler, basarimlar, acilanBasarim, sayilar: s.alinabilirSayisi(bugun) };
}
