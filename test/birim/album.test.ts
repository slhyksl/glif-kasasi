// Ajan 07 (tur 4) — Glif Albümü: keşif, aile açılma eşikleri, ödüllerin tek seferliği, kayıt göçü, aileler karışıkken birleşme.
import { beforeAll, describe, expect, it } from 'vitest';
import { ALBUM, Album, albumGoc, albumKaydiTemizle } from '../../oyun/src/album/album';
import { baskinAile, birlesmeAnahtari, birlesmeUcluleri } from '../../oyun/src/oynanis/birlesme';
import { kayitGecir, KAYIT_SURUMU } from '../../oyun/src/kayit/kayit';
import { Kasa } from '../../oyun/src/ilerleme/kasa';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum, type OturumOlaylari } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { CEKIRDEK, EKONOMI, MAKINELER } from '../../oyun/src/veri';
import v3 from './kayitlar/v3-tahtali.json';

const kasa = (toz: number) => {
  const k = new Kasa();
  k.tozEkle(toz);
  return k;
};

/** Bütün mühürleri açar (eşik ve toz bol). */
function hepsiAcik(a: Album): void {
  for (let i = 1; i < a.aileSayisi; i++) expect(a.muhurAc(i, 1e12, kasa(1e9))).toBe(true);
}

describe('albüm verisi', () => {
  it('60 yuva; eşikler ve mühür bedelleri artan; 0. aile baştan açık', () => {
    const a = new Album();
    expect(a.toplamYuva).toBe(60);
    expect(ALBUM.aileler[0]).toMatchObject({ toplamKazanc: 0, toz: 0 });
    for (let i = 2; i < ALBUM.aileler.length; i++) {
      expect(ALBUM.aileler[i].toplamKazanc).toBeGreaterThan(ALBUM.aileler[i - 1].toplamKazanc);
      expect(ALBUM.aileler[i].toz).toBeGreaterThan(ALBUM.aileler[i - 1].toz);
    }
    // İlk saatte 1-2 aile: 2. aile eşiği bot hızıyla (~60-180 kazanç/dk) bir saatte erişilebilir, 3. aile değil
    expect(ALBUM.aileler[2].toplamKazanc).toBeLessThanOrEqual(60 * 180);
    expect(ALBUM.aileler[3].toplamKazanc).toBeGreaterThan(60 * 180);
  });
});

describe('keşif', () => {
  it('ilk oluşan aile-kademe parası yuvayı keşfeder; ikinci kez ödül yok', () => {
    const a = new Album();
    const s = a.kesfet(0, 3);
    expect(s).toMatchObject({ aile: 0, kademe: 3, toz: ALBUM.kesifTozu[2], satir: null, sutun: null });
    expect(a.kesfedildiMi(0, 3)).toBe(true);
    expect(a.kesfet(0, 3)).toBeNull();
    expect(a.kesifSayisi()).toBe(1);
  });
  it('kapalı aile, geçersiz kademe keşfedilmez', () => {
    const a = new Album();
    expect(a.kesfet(1, 1)).toBeNull();
    expect(a.kesfet(0, 0)).toBeNull();
    expect(a.kesfet(0, 11)).toBeNull();
    expect(a.kesfet(0, 2.5)).toBeNull();
    expect(a.kesifSayisi()).toBe(0);
  });
});

describe('aile açılma', () => {
  it('mühür sırayla, toplam kazanç eşiği ve toz bedeliyle açılır', () => {
    const a = new Album();
    const e1 = ALBUM.aileler[1];
    expect(a.muhurDurumu(2, 1e12, 1e9)).toBe('sira');
    expect(a.muhurDurumu(1, e1.toplamKazanc - 1, 1e9)).toBe('esik');
    expect(a.muhurDurumu(1, e1.toplamKazanc, e1.toz - 1)).toBe('toz');
    expect(a.muhurAc(1, e1.toplamKazanc, kasa(e1.toz - 1))).toBe(false);
    const k = kasa(e1.toz + 5);
    expect(a.muhurAc(1, e1.toplamKazanc, k)).toBe(true);
    expect(k.toz).toBe(5);
    expect(a.muhurDurumu(1, 0, 0)).toBe('acik');
    expect(a.muhurAc(1, 1e12, kasa(1e9))).toBe(false); // ikinci kez açılmaz, toz düşmez
    expect(a.siradakiMuhur()).toBe(2);
  });
  it('bırakılan paralar açık aileler arasında sırayla, eşit payla karışır (rastgele değil)', () => {
    const a = new Album();
    expect([a.aileSec(), a.aileSec(), a.aileSec()]).toEqual([0, 0, 0]);
    a.muhurAc(1, 1e12, kasa(1e9));
    a.muhurAc(2, 1e12, kasa(1e9));
    const dizi = Array.from({ length: 9 }, () => a.aileSec());
    expect(dizi).toEqual([0, 1, 2, 0, 1, 2, 0, 1, 2]);
    expect(a.karisimPayi(1)).toBeCloseTo(1 / 3);
    expect(a.karisimPayi(4)).toBe(0);
  });
});

describe('ödüller', () => {
  it('satır (aynı kademe, bütün aileler) ödülü bir kez verilir', () => {
    const a = new Album();
    hepsiAcik(a);
    const sonuclar = [0, 1, 2, 3, 4, 5].map((f) => a.kesfet(f, 4));
    expect(sonuclar.slice(0, 5).every((s) => s?.satir === null)).toBe(true);
    const son = sonuclar[5]!;
    expect(son.satir).toBe(4);
    expect(son.toz).toBe(ALBUM.kesifTozu[3] + ALBUM.satir.toz[3]);
    expect(son.para).toBe(ALBUM.kademeDegeri[3] * ALBUM.satir.paraKatsayisi);
    expect(a.kesfet(5, 4)).toBeNull();
    // Başka bir yuvanın keşfi satır ödülünü yinelemez
    expect(a.kesfet(0, 5)?.satir).toBeNull();
  });
  it('aile (10 kademe) tamamlanınca kalıcı bonus + toz bir kez; cila bonusu ve bedeli', () => {
    const a = new Album();
    let sutun = 0;
    for (let k = 1; k <= 10; k++) if (a.kesfet(0, k)?.sutun === 0) sutun++;
    expect(sutun).toBe(1);
    expect(a.degerBonusu()).toBeCloseTo(ALBUM.sutun.degerBonusu);
    expect(a.cilaBedeli(1)).toBe(ALBUM.cila.tozTaban);
    expect(a.cilaBedeli(10)).toBeGreaterThan(a.cilaBedeli(9));
    const k = kasa(a.cilaBedeli(2));
    expect(a.cilala(0, 2, k)).toBe(true);
    expect(k.toz).toBe(0);
    expect(a.cilala(0, 2, kasa(1e6))).toBe(false); // zaten cilalı
    expect(a.cilala(1, 1, kasa(1e6))).toBe(false); // kapalı aile / keşfedilmemiş
    expect(a.degerBonusu()).toBeCloseTo(ALBUM.sutun.degerBonusu + ALBUM.cila.degerBonusu);
  });
});

describe('kayıt', () => {
  it('bozuk albüm verisi temizlenir; cila yalnızca keşfedilmiş yuvada kalır', () => {
    const k = albumKaydiTemizle({ acik: 99, kesif: [5, -1, 'x', 2048 + 3], cila: [7, 1], ipucu: ['toz', 'sahte'] });
    expect(k.acik).toBe(6);
    expect(k.kesif).toEqual([5, 0, 0, 3, 0, 0]);
    expect(k.cila).toEqual([5, 0, 0, 0, 0, 0]);
    expect(k.ipucu).toEqual(['toz']);
    expect(albumKaydiTemizle(null).acik).toBe(1);
  });
  it('sürüm 3 → 4 göçü: rekor kademeye kadar 0. aile keşfedilmiş, tahtadaki kademeler de', () => {
    const g = albumGoc({ enYuksekKademe: 5, tahtaKademeleri: [7], oynadi: true, tozVar: false });
    expect(g.kesif[0]).toBe(0b1011111);
    expect(g.kesif.slice(1).every((m) => m === 0)).toBe(true);
    expect(g.ipucu).toEqual(['yukseltici']);
    expect(albumGoc({ enYuksekKademe: 0, tahtaKademeleri: [], oynadi: false, tozVar: false }).kesif[0]).toBe(0);
  });
  it('örnek sürüm 3 kaydı albümle (sürüm 4 göçü) açılır', () => {
    const ham = JSON.parse(JSON.stringify(v3));
    ham.gorev.ist.enYuksekKademe = 4;
    const k = kayitGecir(ham)!;
    expect(k.surum).toBe(KAYIT_SURUMU);
    expect(k.album.kesif[0] & 0b1111).toBe(0b1111);
    expect(k.album.acik).toBe(1);
    expect(k.album.ipucu).toEqual(['yukseltici', 'toz']);
    // Sürüm 4 kaydı aynen geri okunur
    const k2 = kayitGecir(JSON.parse(JSON.stringify({ ...k, album: { ...k.album, acik: 3, cila: [1, 0, 0, 0, 0, 0] } })))!;
    expect(k2.album.acik).toBe(3);
    expect(k2.album.cila[0]).toBe(1);
  });
});

describe('aileler karışıkken birleşme', () => {
  it('anahtar yalnızca kademe: farklı ailelerden aynı kademe üç para birleşir', () => {
    const p = (id: number, x: number, z: number, k = 2) => ({ id, x, y: 0.1, z, r: 0.55, anahtar: birlesmeAnahtari(k) });
    expect(birlesmeUcluleri([p(1, 0, 0), p(2, 1.05, 0), p(3, 0.5, 0.9)], 1.1)).toEqual([[1, 2, 3]]);
    expect(birlesmeUcluleri([p(1, 0, 0), p(2, 1.05, 0), p(3, 0.5, 0.9, 3)], 1.1)).toEqual([]);
  });
  it('sonuç ailesi: çoğunluk; üçü farklıysa en yeni para', () => {
    expect(baskinAile([{ id: 1, aile: 2 }, { id: 2, aile: 0 }, { id: 3, aile: 2 }])).toBe(2);
    expect(baskinAile([{ id: 9, aile: 1 }, { id: 4, aile: 3 }, { id: 5, aile: 0 }])).toBe(1);
    expect(baskinAile([{ id: 1, aile: 4 }, { id: 2, aile: 4 }, { id: 3, aile: 4 }])).toBe(4);
  });
});

describe('oturumda albüm', () => {
  beforeAll(async () => {
    await rapierHazirla();
  });

  function kur() {
    const ol = { kesif: [] as string[], ipucu: [] as string[] };
    const olaylar: OturumOlaylari = {
      kasayaGirdi() {},
      ogutucuyeDustu() {},
      birakildi() {},
      buyukDokulme() {},
      glifKesfedildi: (s) => ol.kesif.push(`${s.aile}:${s.kademe}`),
      ipucu: (t) => ol.ipucu.push(t),
    };
    const o = new Oturum(CEKIRDEK, MAKINELER[0], EKONOMI, olaylar, tohumluRastgele(7));
    return { o, ol };
  }
  const calistir = (o: Oturum, saniye: number) => {
    const adim = CEKIRDEK.fizikAdimi;
    for (let i = 0; i < Math.round(saniye / adim); i++) {
      o.fizik.adim();
      if (i % 2 === 1) o.guncelle(adim * 2, adim * 2);
      o.fizik.carpmalar.length = 0;
    }
  };

  it('bırakılan para ailesi mühürle karışır; keşif ödülü kasaya girer; ipuçları bir kez', () => {
    const { o, ol } = kur();
    o.stok.mevcut = 100;
    o.birak(0);
    expect(ol.kesif).toEqual(['0:1']);
    expect(o.muhurAc(1)).toBe(false); // eşik yok
    o.kasa.kazancEkle(ALBUM.aileler[1].toplamKazanc);
    o.kasa.tozEkle(ALBUM.aileler[1].toz);
    expect(o.albumHazirSayisi()).toBe(1);
    expect(o.muhurAc(1)).toBe(true);
    expect(o.kasa.toz).toBe(0);
    o.birak(0);
    o.birak(0);
    expect(ol.kesif).toEqual(['0:1', '1:1']);
    const aileler = [...o.fizik.paralar.values()].map((p) => p.aile);
    expect(aileler.filter((a) => a === 1).length).toBe(1);
    // toz ipucu yalnızca bir kez
    o.kasa.tozEkle(3);
    o.guncelle(0.1, 0);
    o.guncelle(0.1, 0);
    expect(ol.ipucu.filter((t) => t === 'toz').length).toBe(1);
    // Kayıtta albüm korunur
    const k = o.kayitOlustur(false);
    const { o: o2 } = kur();
    o2.kayittanYukle(kayitGecir(JSON.parse(JSON.stringify(k)))!);
    expect(o2.album.durum.acik).toBe(2);
    expect(o2.album.kesfedildiMi(1, 1)).toBe(true);
    expect(o2.album.ipucuGosterildiMi('toz')).toBe(true);
  });

  it('aile tamamlanınca ve cilada para değeri çarpanı artar', () => {
    const { o } = kur();
    const once = o.oyun.degerCarpani;
    for (let k = 1; k <= 10; k++) o.kesfet(0, k);
    expect(o.oyun.degerCarpani).toBeCloseTo(once * (1 + ALBUM.sutun.degerBonusu));
    o.kasa.tozEkle(1000);
    expect(o.cilala(0, 1)).toBe(true);
    expect(o.oyun.degerCarpani).toBeCloseTo(once * (1 + ALBUM.sutun.degerBonusu + ALBUM.cila.degerBonusu));
  });

  it('rafta farklı ailelerden 2. kademe paralar birleşir; yeni para baskın ailede, yuva keşfedilir', () => {
    const { o, ol } = kur();
    for (let i = 1; i < 6; i++) o.album.muhurAc(i, 1e12, kasa(1e9));
    o.oyun.baslangicDiz();
    o.oyun.isit(1.5);
    const k = o.oyun.kademe(2);
    // Üçlülerde iki para 3. aileden, biri 5. aileden: sonuç 3. aile
    for (let i = 0; i < 9; i++) {
      const aile = i % 3 === 2 ? 5 : 3;
      o.fizik.paraEkle(-2 + (i % 3) * 1.05, 1.2 + Math.floor(i / 3) * 0.3, -3.4, { aile, kademe: 2, olcek: k.olcek, deger: k.deger });
      calistir(o, 0.25);
    }
    calistir(o, 3);
    expect(o.oyun.birlesmeSayisi).toBeGreaterThan(0);
    expect(ol.kesif.some((s) => s.endsWith(':3'))).toBe(true);
    expect(o.oyun.kayipSayisi).toBe(0);
  });
});
