import { describe, expect, it } from 'vitest';
import { Stok } from '../../oyun/src/ilerleme/stok';
import { Kasa } from '../../oyun/src/ilerleme/kasa';
import { Yukseltmeler, etkileriHesapla, maliyet, bosSeviyeler, YUKSELTME_SIRASI } from '../../oyun/src/ilerleme/yukseltme';
import { CEKIRDEK, EKONOMI, GLIFLER, MAKINELER } from '../../oyun/src/veri';
import { gucSec } from '../../oyun/src/oynanis/guc';
import { anahtarlar } from '../../oyun/src/dil/dil';

describe('stok', () => {
  it('zamanla dolar, kapasiteyi aşmaz, harcanır', () => {
    const s = new Stok(0, 5, 2);
    s.guncelle(3);
    expect(s.mevcut).toBe(1);
    expect(s.dolumOrani).toBeCloseTo(0.5);
    s.guncelle(100);
    expect(s.mevcut).toBe(5);
    expect(s.harca(3)).toBe(true);
    expect(s.harca(3)).toBe(false);
    expect(s.mevcut).toBe(2);
  });
});

describe('yükseltmeler', () => {
  it('maliyet seviyeyle artar', () => {
    for (const t of EKONOMI.yukseltmeler) expect(maliyet(t, 3)).toBeGreaterThan(maliyet(t, 2));
  });
  it('satın alma bakiyeden ya da tozdan düşer; yetersizse almaz', () => {
    const k = new Kasa();
    const y = new Yukseltmeler(EKONOMI);
    expect(y.al('deger', k)).toBe(false);
    k.kazancEkle(1000);
    const m = y.sonrakiMaliyet('deger') as number;
    expect(y.al('deger', k)).toBe(true);
    expect(k.bakiye).toBe(1000 - m);
    expect(y.seviyeler.deger).toBe(1);
    expect(y.al('guc', k)).toBe(false);
    k.tozEkle(100);
    expect(y.al('guc', k)).toBe(true);
    expect(k.deger).toBe(1000);
  });
  it('etkiler yükseltmeyle oyuncu lehine değişir', () => {
    const a = etkileriHesapla(bosSeviyeler(), EKONOMI, CEKIRDEK);
    const b = etkileriHesapla({ deger: 2, kapasite: 2, dolum: 2, kapi: 2, itici: 2, guc: 2, otomatik: 2, ogutucu: 2 }, EKONOMI, CEKIRDEK);
    expect(b.degerCarpani).toBeGreaterThan(a.degerCarpani);
    expect(b.kapasite).toBeGreaterThan(a.kapasite);
    expect(b.dolumSaniye).toBeLessThan(a.dolumSaniye);
    expect(b.iticiPeriyot).toBeLessThan(a.iticiPeriyot);
    expect(b.gucSansi).toBeGreaterThan(a.gucSansi);
    expect(a.otomatikAralik).toBeNull();
    expect(b.otomatikAralik).toBeGreaterThan(0);
    expect(b.tozCarpani).toBeGreaterThan(a.tozCarpani);
  });
});

describe('ekonomi tasarım sınırları (Ajan 06, tur 1)', () => {
  const tanim = (id: string) => EKONOMI.yukseltmeler.find((y) => y.id === id)!;
  const enFazlaEtki = () => {
    const s = bosSeviyeler();
    for (const y of EKONOMI.yukseltmeler) s[y.id] = y.enFazla;
    return etkileriHesapla(s, EKONOMI, CEKIRDEK);
  };
  it('en ucuz ilk yükseltme ilk dakikada alınabilir (≤ 25)', () => {
    const ilk = Math.min(...EKONOMI.yukseltmeler.filter((y) => y.birim === 'kasa').map((y) => maliyet(y, 0)));
    expect(ilk).toBeLessThanOrEqual(25);
  });
  it('stok dolumu üst seviyede bile anlamlı kalır (B03: ≥ 0,4 sn) ve başlangıçta basılı tutana akış verir (≤ 1 sn)', () => {
    expect(EKONOMI.stok.dolumSaniye).toBeLessThanOrEqual(1);
    expect(enFazlaEtki().dolumSaniye).toBeGreaterThanOrEqual(0.4);
  });
  it('basılı tutan oyuncu başlangıç stoğuyla en az 10 sn bırakabilir', () => {
    expect(EKONOMI.stok.baslangicKapasite * CEKIRDEK.birakma.beklemeSaniye).toBeGreaterThanOrEqual(10);
  });
  it('makinedeki her kapı kapı yükseltmesiyle açılabilir', () => {
    for (const m of MAKINELER) for (const k of m.kapilar) expect(k.gerekenSeviye).toBeLessThanOrEqual(tanim('kapi').enFazla);
  });
  it('üst sınırlarda değerler makul: güç şansı < %30, otomatik ≥ 0,4 sn, itici periyodu ≥ 1 sn', () => {
    const e = enFazlaEtki();
    expect(e.gucSansi).toBeLessThan(0.3);
    expect(e.otomatikAralik as number).toBeGreaterThanOrEqual(0.4);
    expect(e.iticiPeriyot).toBeGreaterThanOrEqual(1);
  });
  it('maliyet çarpanları savunulabilir aralıkta (1,3–2,6): enflasyon patlaması yok', () => {
    for (const y of EKONOMI.yukseltmeler) {
      expect(y.carpan).toBeGreaterThanOrEqual(1.3);
      expect(y.carpan).toBeLessThanOrEqual(2.6);
    }
  });
});

describe('veri tutarlılığı', () => {
  it('10 kademe, değerler artıyor', () => {
    expect(GLIFLER.kademeler.length).toBe(10);
    for (let i = 1; i < 10; i++) {
      expect(GLIFLER.kademeler[i].deger).toBeGreaterThan(GLIFLER.kademeler[i - 1].deger);
      expect(GLIFLER.kademeler[i].olcek).toBeGreaterThan(GLIFLER.kademeler[i - 1].olcek);
    }
  });
  it('her yükseltme, güç ve aile için metin var', () => {
    const k = new Set(anahtarlar('tr'));
    for (const id of YUKSELTME_SIRASI) {
      expect(k.has(`yuk.${id}.ad`)).toBe(true);
      expect(k.has(`yuk.${id}.aciklama`)).toBe(true);
    }
    for (const g of GLIFLER.guc) expect(k.has(`guc.${g.id}`)).toBe(true);
    for (const a of GLIFLER.aileler) expect(k.has(a.adAnahtari)).toBe(true);
    expect(YUKSELTME_SIRASI.length).toBe(EKONOMI.yukseltmeler.length);
  });
  it('güç seçimi ağırlıklara uyar', () => {
    const sayim: Record<string, number> = {};
    for (let i = 0; i < 1100; i++) {
      const g = gucSec(GLIFLER.guc, i / 1100);
      sayim[g] = (sayim[g] ?? 0) + 1;
    }
    expect(sayim.dalga).toBeGreaterThan(sayim.zaman);
    expect(Object.keys(sayim).length).toBe(GLIFLER.guc.length);
  });
});
