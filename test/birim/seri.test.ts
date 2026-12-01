// Ajan 13 — Nişan serisi: artış/sıfırlanma, eşik bonusları, düşme süresi ve nişan tahmini, gerçek fizikte isabet/kaçırma.
import { beforeAll, describe, expect, it } from 'vitest';
import { Seri, SERI_ESIKLERI, dusmeSuresi, nisanKapisi } from '../../oyun/src/oynanis/seri';
import { kapiX } from '../../oyun/src/oynanis/kapilar';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { CEKIRDEK, EKONOMI, MAKINELER, type KapiTanim } from '../../oyun/src/veri';

describe('seri sayacı', () => {
  it('tasarım verisinde eşikler 3, 5, 10 ve bonuslar küçük ve artan', () => {
    expect(SERI_ESIKLERI.map((e) => e.seri)).toEqual([3, 5, 10]);
    for (let i = 1; i < SERI_ESIKLERI.length; i++) expect(SERI_ESIKLERI[i].carpan).toBeGreaterThan(SERI_ESIKLERI[i - 1].carpan);
    expect(SERI_ESIKLERI[SERI_ESIKLERI.length - 1].carpan).toBeLessThanOrEqual(1.5);
  });

  it('isabetle artar; eşikler tam sayıda bir kez bildirilir; çarpan seviyeye göre', () => {
    const s = new Seri();
    const beklenen: Record<number, number> = { 1: 1, 2: 1, 3: 1.1, 4: 1.1, 5: 1.2, 9: 1.2, 10: 1.35, 14: 1.35 };
    const esikler: number[] = [];
    for (let i = 1; i <= 14; i++) {
      const e = s.isabet();
      if (e) esikler.push(e.seri);
      expect(s.sayi).toBe(i);
      if (beklenen[i] !== undefined) expect(s.carpan).toBeCloseTo(beklenen[i]);
    }
    expect(esikler).toEqual([3, 5, 10]);
  });

  it('kaçırma seriyi sıfırlar, bonusu kaldırır, en iyi seri kalır', () => {
    const s = new Seri();
    for (let i = 0; i < 6; i++) s.isabet();
    expect(s.kacirdi()).toBe(6);
    expect(s.sayi).toBe(0);
    expect(s.carpan).toBe(1);
    expect(s.seviye).toBeNull();
    expect(s.enIyi).toBe(6);
    expect(s.kacirdi()).toBe(0);
  });
});

describe('nişan tahmini', () => {
  it('düşme süresi kinematikle tutarlı', () => {
    const t = dusmeSuresi(5.8, 4.3, -1, -28);
    expect(1 * t + 14 * t * t).toBeCloseTo(1.5, 6);
    expect(dusmeSuresi(1, 2, -1, -28)).toBe(0);
  });

  const kapi = (id: string, y: number, merkezX: number, salinim = 0): KapiTanim =>
    ({ id, tur: 'x2', y, genislik: 2, merkezX, salinim, periyot: 4, gerekenSeviye: 0 }) as KapiTanim;

  it('hizalı x kapıyı, dışarıdaki x null döndürür; üstteki kapı önce', () => {
    const ust = kapi('a', 4.5, 0);
    const alt = kapi('b', 3, 0);
    expect(nisanKapisi([alt, ust], 0.2, 0, 5.8, -1, -28, 1)?.id).toBe('a');
    expect(nisanKapisi([alt], 0.2, 0, 5.8, -1, -28, 1)?.id).toBe('b');
    expect(nisanKapisi([ust, alt], 2.5, 0, 5.8, -1, -28, 1)).toBeNull();
    // genişlik çarpanı nişan alanını büyütür
    expect(nisanKapisi([ust], 1.2, 0, 5.8, -1, -28, 1.5)?.id).toBe('a');
  });

  it('hareketli kapıda paranın varacağı andaki konuma bakar', () => {
    const k = kapi('m', 3, 0, 2);
    const tf = dusmeSuresi(5.8, 3, -1, -28);
    // kapının en hızlı geçtiği an (düşüş süresince en çok yer değiştirdiği an)
    let t = 0;
    for (let s = 0; s < 4; s += 0.05) if (Math.abs(kapiX(k, s + tf) - kapiX(k, s)) > Math.abs(kapiX(k, t + tf) - kapiX(k, t))) t = s;
    const varis = kapiX(k, t + dusmeSuresi(5.8, 3, -1, -28));
    const simdi = kapiX(k, t);
    expect(Math.abs(varis - simdi)).toBeGreaterThan(0.9);
    expect(nisanKapisi([k], varis, t, 5.8, -1, -28, 1)?.id).toBe('m');
    expect(nisanKapisi([k], simdi, t, 5.8, -1, -28, 1)).toBeNull();
  });
});

describe('seri gerçek fizikte', () => {
  beforeAll(async () => {
    await rapierHazirla();
  });

  function calistir(o: Oturum, saniye: number) {
    const adim = CEKIRDEK.fizikAdimi;
    for (let i = 0; i < Math.round(saniye / adim); i++) {
      o.fizik.adim();
      if (i % 2 === 1) o.guncelle(adim * 2, adim * 2);
      o.fizik.carpmalar.length = 0;
    }
  }

  it('nişanlı bırakma seriyi artırır, kapısız bırakma sıfırlar; otomatik bırakma sayılmaz', () => {
    const o = new Oturum(CEKIRDEK, MAKINELER[0], EKONOMI, { kasayaGirdi() {}, ogutucuyeDustu() {}, birakildi() {}, buyukDokulme() {} }, tohumluRastgele(7));
    const artis: number[] = [];
    let kirik = 0;
    o.oyun.ekOlaylar = { seriArtti: (n) => artis.push(n), seriKirildi: () => kirik++ };
    const b = MAKINELER[0].birakma;
    const xler = Array.from({ length: 81 }, (_, i) => b.xMin + ((b.xMax - b.xMin) * i) / 80);
    for (let tur = 0; tur < 3; tur++) {
      const x = xler.find((x) => o.oyun.nisanKapisi(x) !== null);
      expect(x).toBeDefined();
      expect(o.birak(x!)).toBe('tamam');
      o.oyun.oyuncuBirakti();
      calistir(o, 0.9);
    }
    expect(o.oyun.seri.sayi).toBe(3);
    expect(artis).toEqual([1, 2, 3]);
    expect(o.oyun.anlikCarpan).toBeCloseTo(1.1);
    // otomatik bırakıcı gibi: oyuncuBirakti çağrılmadan bırakılan para seriyi etkilemez
    o.oyun.birak(xler.find((x) => o.oyun.nisanKapisi(x) === null)!);
    calistir(o, 0.9);
    expect(o.oyun.seri.sayi).toBe(3);
    // kapılardan en uzak x: hiçbir açık kapı yakın değil → kaçırma
    const T = o.fizik.fizikZamani;
    const aciklik = (x: number) =>
      Math.min(...o.oyun.acikKapilar().map((k) => {
        let enYakin = Infinity;
        for (let dt = 0; dt < 0.6; dt += 0.02) enYakin = Math.min(enYakin, Math.abs(x - kapiX(k, T + dt)) - k.genislik / 2);
        return enYakin;
      }));
    const uzak = xler.reduce((a, x) => (aciklik(x) > aciklik(a) ? x : a));
    expect(aciklik(uzak)).toBeGreaterThan(0.2);
    o.oyun.birak(uzak);
    o.oyun.oyuncuBirakti();
    calistir(o, 0.9);
    expect(o.oyun.seri.sayi).toBe(0);
    expect(kirik).toBe(1);
    expect(o.oyun.seri.enIyi).toBe(3);
  });
});
