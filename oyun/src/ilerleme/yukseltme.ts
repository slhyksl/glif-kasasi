// Ajan 14 — Yükseltmeler: maliyet ve etkiler tek yerde hesaplanır. Sayılar tasarim/ekonomi/ekonomi.json'dan.
import type { CekirdekAyar, EkonomiVerisi, YukseltmeId, YukseltmeTanim } from '../veri';
import type { Kasa } from './kasa';

export const YUKSELTME_SIRASI: YukseltmeId[] = ['deger', 'kapi', 'kapasite', 'dolum', 'itici', 'ogutucu', 'guc', 'otomatik'];

export type Seviyeler = Record<YukseltmeId, number>;

export function bosSeviyeler(): Seviyeler {
  return { deger: 0, kapasite: 0, dolum: 0, kapi: 0, itici: 0, guc: 0, otomatik: 0, ogutucu: 0 };
}

export function maliyet(t: YukseltmeTanim, seviye: number): number {
  return Math.floor(t.taban * Math.pow(t.carpan, seviye));
}

export interface Etkiler {
  degerCarpani: number;
  kapasite: number;
  dolumSaniye: number;
  kapiSeviyesi: number;
  kapiGenislikCarpani: number;
  iticiPeriyot: number;
  gucSansi: number;
  /** null: otomatik bırakıcı henüz açılmadı. */
  otomatikAralik: number | null;
  tozCarpani: number;
}

export function etkileriHesapla(s: Seviyeler, e: EkonomiVerisi, ayar: CekirdekAyar): Etkiler {
  const t = (id: YukseltmeId) => e.yukseltmeler.find((y) => y.id === id) as YukseltmeTanim;
  return {
    degerCarpani: 1 + t('deger').etki * s.deger,
    kapasite: e.stok.baslangicKapasite + t('kapasite').etki * s.kapasite,
    dolumSaniye: e.stok.dolumSaniye * Math.pow(t('dolum').etki, s.dolum),
    kapiSeviyesi: s.kapi,
    kapiGenislikCarpani: 1 + t('kapi').etki * s.kapi,
    iticiPeriyot: ayar.itici.periyot * Math.pow(t('itici').etki, s.itici),
    gucSansi: e.gucSansi + t('guc').etki * s.guc,
    otomatikAralik: s.otomatik > 0 ? e.otomatikAralikSaniye * Math.pow(t('otomatik').etki, s.otomatik - 1) : null,
    tozCarpani: 1 + t('ogutucu').etki * s.ogutucu,
  };
}

export class Yukseltmeler {
  seviyeler: Seviyeler = bosSeviyeler();

  constructor(private readonly ekonomi: EkonomiVerisi) {}

  tanim(id: YukseltmeId): YukseltmeTanim {
    return this.ekonomi.yukseltmeler.find((y) => y.id === id) as YukseltmeTanim;
  }

  sonrakiMaliyet(id: YukseltmeId): number | null {
    const t = this.tanim(id);
    const sv = this.seviyeler[id];
    return sv >= t.enFazla ? null : maliyet(t, sv);
  }

  alinabilirMi(id: YukseltmeId, kasa: Kasa): boolean {
    const m = this.sonrakiMaliyet(id);
    if (m === null) return false;
    return this.tanim(id).birim === 'kasa' ? kasa.bakiye >= m : kasa.toz >= m;
  }

  al(id: YukseltmeId, kasa: Kasa): boolean {
    const m = this.sonrakiMaliyet(id);
    if (m === null) return false;
    const odendi = this.tanim(id).birim === 'kasa' ? kasa.harca(m) : kasa.tozHarca(m);
    if (!odendi) return false;
    this.seviyeler[id]++;
    return true;
  }
}
