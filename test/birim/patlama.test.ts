// Ajan 13 — Glif Patlaması: gösterge dolumu/sıfırlanma, patlama süresince ×2, sabit yağmur, veri tutarlılığı.
import { describe, expect, it } from 'vitest';
import { GlifPatlamasi, PATLAMA, yagmurX, type PatlamaAyar } from '../../oyun/src/oynanis/patlama';
import { MakineOyunu, tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { Kasa } from '../../oyun/src/ilerleme/kasa';
import { CEKIRDEK, MAKINELER } from '../../oyun/src/veri';
import type { DusenPara, FizikDunyasi } from '../../oyun/src/fizik/dunya';

const AYAR: PatlamaAyar = { hedefPara: 100, centik: 50, sure: 9, carpan: 2, yagmurAdet: 12, yagmurAralik: 0.1 };

describe('Glif Patlaması göstergesi', () => {
  it('tasarım verisi açıklanan sabit ödülü taşır (100 para, 8–10 sn, ×2)', () => {
    expect(PATLAMA.hedefPara).toBe(100);
    expect(PATLAMA.sure).toBeGreaterThanOrEqual(8);
    expect(PATLAMA.sure).toBeLessThanOrEqual(10);
    expect(PATLAMA.carpan).toBe(2);
    expect(PATLAMA.hedefPara % PATLAMA.centik).toBe(0);
  });

  it('her para göstergeyi bir doldurur; hedefte patlar ve sıfırlanır', () => {
    const p = new GlifPatlamasi(AYAR);
    for (let i = 0; i < 99; i++) expect(p.paraGirdi()).toBe(false);
    expect(p.dolum).toBe(99);
    expect(p.oran).toBeCloseTo(0.99);
    expect(p.etkin).toBe(false);
    expect(p.paraGirdi()).toBe(true);
    expect(p.dolum).toBe(0);
    expect(p.etkin).toBe(true);
    expect(p.kalan).toBe(9);
    expect(p.oran).toBe(1);
    expect(p.sayac).toBe(1);
  });

  it('patlama sürerken gösterge dolmaz; süre bitince ×1 ve yeniden dolmaya başlar', () => {
    const p = new GlifPatlamasi(AYAR);
    p.baslat();
    for (let i = 0; i < 150; i++) expect(p.paraGirdi()).toBe(false);
    expect(p.dolum).toBe(0);
    expect(p.carpan).toBe(2);
    p.guncelle(4.5);
    expect(p.oran).toBeCloseTo(0.5);
    expect(p.carpan).toBe(2);
    p.guncelle(4.5);
    expect(p.etkin).toBe(false);
    expect(p.carpan).toBe(1);
    p.paraGirdi();
    expect(p.dolum).toBe(1);
  });

  it('yağmur tam yagmurAdet para, sabit aralıkla ve soldan sağa sırayla', () => {
    const p = new GlifPatlamasi(AYAR);
    p.baslat();
    const sira: number[] = [];
    for (let i = 0; i < 300; i++) sira.push(...p.guncelle(1 / 60));
    expect(sira).toEqual([...Array(12).keys()]);
    const xs = sira.map((i) => yagmurX(i, 12, -3, 3));
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    expect(xs[0]).toBeGreaterThan(-3);
    expect(xs[11]).toBeLessThan(3);
  });
});

/** Fiziksiz MakineOyunu: dökülen paraları elle veririz (kasaya giriş değerini kesin ölçmek için). */
function sahteOyun() {
  const makine = MAKINELER[0];
  const dusenler: DusenPara[] = [];
  let eklenen = 0;
  const fizik = {
    paralar: new Map(),
    fizikZamani: 0,
    paraSayisi: 0,
    iticiZ: -3,
    carpmalar: [],
    dusenleriTopla(h: DusenPara[]) {
      h.push(...dusenler.splice(0));
      return h;
    },
    paraEkle() {
      eklenen++;
      return { oncekiY: 0 };
    },
    paraKaldir() {},
    hizEkle() {},
  } as unknown as FizikDunyasi;
  const kasa = new Kasa();
  const girisler: number[] = [];
  let patlama = 0;
  const oyun = new MakineOyunu(fizik, kasa, CEKIRDEK, makine, {
    kasayaGirdi: (d) => girisler.push(d),
    ogutucuyeDustu() {},
    birakildi() {},
    buyukDokulme() {},
  }, tohumluRastgele(5));
  oyun.ekOlaylar = { glifPatlamasi: () => patlama++ };
  const dok = (n: number, deger = 1) => {
    for (let i = 0; i < n; i++) dusenler.push({ para: { deger, kademe: 1 } as never, x: 0, y: -5, z: makine.olcu.zeminOnZ + 0.5 });
    oyun.guncelle(1 / 60);
  };
  return { oyun, kasa, girisler, dok, patlamaSayisi: () => patlama, eklenen: () => eklenen };
}

describe('Glif Patlaması oyunda', () => {
  it('100. para patlatır; patlama süresince kasaya girişler ×2, sonra ×1', () => {
    const s = sahteOyun();
    s.dok(99);
    expect(s.patlamaSayisi()).toBe(0);
    expect(s.oyun.patlama.dolum).toBe(99);
    s.dok(1);
    expect(s.patlamaSayisi()).toBe(1);
    expect(s.oyun.patlama.etkin).toBe(true);
    expect(s.girisler.every((d) => d === 1)).toBe(true);
    s.dok(5, 3);
    expect(s.girisler.slice(-5)).toEqual([6, 6, 6, 6, 6]);
    // süre (9 sn) dolana dek ilerlet
    for (let i = 0; i < 9 * 60; i++) s.oyun.guncelle(1 / 60);
    expect(s.oyun.patlama.etkin).toBe(false);
    s.dok(1, 3);
    expect(s.girisler[s.girisler.length - 1]).toBe(3);
    expect(s.kasa.deger).toBe(99 + 1 + 30 + 3);
  });

  it('patlama üstten tam yagmurAdet para bırakır, yağmur paraları seriye sayılmaz', () => {
    const s = sahteOyun();
    s.oyun.patlamaBaslat();
    for (let i = 0; i < 120; i++) s.oyun.guncelle(1 / 60);
    expect(s.eklenen()).toBe(PATLAMA.yagmurAdet);
    expect(s.oyun.seri.sayi).toBe(0);
  });

  it('seri bonusu ve patlama çarpılır', () => {
    const s = sahteOyun();
    s.oyun.seri.isabet();
    s.oyun.seri.isabet();
    s.oyun.seri.isabet();
    expect(s.oyun.anlikCarpan).toBeCloseTo(1.1);
    s.oyun.patlamaBaslat();
    expect(s.oyun.anlikCarpan).toBeCloseTo(2.2);
    s.dok(1, 10);
    expect(s.girisler[0]).toBeCloseTo(22);
  });
});
