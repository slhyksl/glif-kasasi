// Ajan 28 — Oturum: kapılar çoğaltır, birleşme olur, güç paraları çalışır, stok ve kayıt doğru.
import { beforeAll, describe, expect, it } from 'vitest';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { kapiX } from '../../oyun/src/oynanis/kapilar';
import { CEKIRDEK, EKONOMI, MAKINELER } from '../../oyun/src/veri';

beforeAll(async () => {
  await rapierHazirla();
});

function kur(tohum: number) {
  const olaylar = { kapi: 0, birlesme: 0, guc: [] as string[], stokBitti: 0 };
  const o = new Oturum(CEKIRDEK, MAKINELER[0], EKONOMI, {
    kasayaGirdi() {},
    ogutucuyeDustu() {},
    birakildi() {},
    buyukDokulme() {},
    kapidanGecti: () => olaylar.kapi++,
    birlesti: () => olaylar.birlesme++,
    gucTetiklendi: (t) => olaylar.guc.push(t),
    stokBitti: () => olaylar.stokBitti++,
  }, tohumluRastgele(tohum));
  o.oyun.baslangicDiz();
  o.oyun.isit(1.5);
  return { o, olaylar };
}

function calistir(o: Oturum, saniye: number, her?: (t: number) => void) {
  const adim = CEKIRDEK.fizikAdimi;
  for (let i = 0; i < Math.round(saniye / adim); i++) {
    o.fizik.adim();
    if (i % 2 === 1) o.guncelle(adim * 2, adim * 2);
    o.fizik.carpmalar.length = 0;
    her?.(i * adim);
  }
}

describe('oturum', () => {
  it('kapıdan geçen para çoğalır', () => {
    const { o, olaylar } = kur(2);
    const k = MAKINELER[0].kapilar.find((x) => x.tur === 'x2' && x.gerekenSeviye === 0)!;
    const once = o.fizik.paraSayisi;
    let birakilan = 0;
    for (let i = 0; i < 12; i++) {
      // kapının bulunacağı yere bırak (düşüş ~0.4 sn sürer)
      if (o.birak(kapiX(k, o.fizik.fizikZamani + 0.35)) === 'tamam') birakilan++;
      calistir(o, 0.3);
    }
    expect(olaylar.kapi).toBeGreaterThan(0);
    expect(o.fizik.paraSayisi + o.kasa.dokulenParaSayisi + o.oyun.ogutucuSayisi + o.oyun.birlesmeSayisi * 2).toBeGreaterThan(once + birakilan);
  });

  it('rafta değen üç 2. kademe para birleşir; 1. kademe birleşmez; kayıp olmaz', () => {
    const { o, olaylar } = kur(4);
    o.stok.mevcut = 200;
    o.oyun.kapiSeviyesi = -1; // kapısız: yalnızca 1. kademe paralar düşsün
    for (let i = 0; i < 40; i++) {
      o.birak(2.9);
      calistir(o, 0.2);
    }
    expect(olaylar.birlesme).toBe(0);
    const k = o.oyun.kademe(2);
    for (let i = 0; i < 9; i++) {
      o.fizik.paraEkle(-2 + (i % 3) * 1.05, 1.2 + Math.floor(i / 3) * 0.3, -3.4, { kademe: 2, olcek: k.olcek, deger: k.deger });
      calistir(o, 0.25);
    }
    calistir(o, 3);
    expect(olaylar.birlesme).toBeGreaterThan(0);
    expect(o.oyun.kayipSayisi).toBe(0);
    for (const p of o.fizik.paralar.values()) expect(Number.isFinite(p.govde.translation().y)).toBe(true);
  });

  it('güç paraları tetiklenir ve fiziği bozmaz', () => {
    const { o, olaylar } = kur(6);
    for (const tur of ['patlama', 'dalga', 'yagmur', 'miknatis', 'zaman'] as const) {
      o.oyun.birak(0, { guc: tur });
      calistir(o, 1.5);
    }
    expect(olaylar.guc.sort()).toEqual(['dalga', 'miknatis', 'patlama', 'yagmur', 'zaman']);
    expect(o.bedavaKalan).toBeGreaterThanOrEqual(0);
    expect(o.oyun.kayipSayisi).toBe(0);
    for (const p of o.fizik.paralar.values()) {
      const v = p.govde.linvel();
      expect(Math.hypot(v.x, v.y, v.z)).toBeLessThan(40);
    }
  });

  it('stok biter, bırakma reddedilir; zamanla dolar', () => {
    const { o, olaylar } = kur(8);
    o.stok.mevcut = 2;
    expect(o.birak(0)).toBe('tamam');
    expect(o.birak(0)).toBe('tamam');
    expect(o.birak(0)).toBe('stok');
    expect(olaylar.stokBitti).toBe(1);
    o.guncelle(EKONOMI.stok.dolumSaniye * 2.1, 0);
    expect(o.stok.mevcut).toBe(2);
  });

  it('görevler oyun olaylarıyla sayılır; ödül kasaya çarpanla eklenir; kayıtla korunur', () => {
    const { o } = kur(11);
    const t0 = new Date(2026, 10, 30, 12).getTime();
    o.gunKontrol(t0);
    o.stok.mevcut = 200;
    let tamam = 0;
    for (let i = 0; i < 20; i++) {
      if (o.birak(-2 + (i % 5)) === 'tamam') tamam++;
      calistir(o, 0.2);
    }
    calistir(o, 2);
    const ist = o.gorev.durum.ist;
    expect(tamam).toBeGreaterThan(0);
    expect(ist.birakilan).toBe(tamam);
    expect(ist.kapi).toBeGreaterThan(0); // başlangıç kapıları açık: bırakılan paralar geçer
    // Giriş ödülü: kasaya eklenir, aynı gün ikinci kez verilmez
    const once = { bakiye: o.kasa.bakiye, toz: o.kasa.toz };
    const a = o.girisAl(t0)!;
    expect(a.gun).toBe(1);
    expect(o.kasa.bakiye).toBe(once.bakiye + a.odul.para);
    expect(o.kasa.toz).toBe(once.toz + a.odul.toz);
    expect(o.girisAl(t0)).toBeNull();
    // Para Değeri yükseltmesi ödülü büyütür
    o.kasa.kazancEkle(1000);
    expect(o.satinAl('deger')).toBe(true);
    expect(o.odulDegeri({ para: 100, toz: 1 })).toEqual({ para: Math.floor(100 * o.etkiler.degerCarpani), toz: 1 });
    expect(o.etkiler.degerCarpani).toBeGreaterThan(1);
    expect(o.gorev.durum.basarimlar.acilan).not.toContain('kazanc1');
    o.basarimKontrol();
    expect(o.gorev.basarimHali('kazanc1')).toBe('acik');
    expect(o.gorev.basarimHali('ilkYukseltme')).toBe('acik');
    const b = o.basarimAl('kazanc1')!;
    expect(b.para).toBeGreaterThan(0);
    expect(o.basarimAl('kazanc1')).toBeNull();
    // Kayıt ve geri yükleme
    const k = o.kayitOlustur(false);
    const { o: o2 } = kur(12);
    o2.kayittanYukle(k, k.zaman);
    expect(o2.gorev.kayitKopya()).toEqual(o.gorev.kayitKopya());
    expect(o2.girisAl(t0)).toBeNull();
    expect(o2.girisAl(t0 + 24 * 3600 * 1000)?.gun).toBe(2);
    expect(o2.gorev.basarimHali('kazanc1')).toBe('alindi');
  });

  it('kayıt oluşturulup geri yüklenince ilerleme korunur', () => {
    const { o } = kur(9);
    o.kasa.kazancEkle(5000);
    o.kasa.tozEkle(40);
    expect(o.satinAl('deger')).toBe(true);
    expect(o.satinAl('otomatik')).toBe(true);
    const k = o.kayitOlustur(true);
    const { o: o2 } = kur(10);
    const c = o2.kayittanYukle({ ...k, zaman: k.zaman - 3600 * 1000 }, k.zaman);
    expect(o2.kasa.bakiye).toBeGreaterThanOrEqual(o.kasa.bakiye);
    expect(o2.yukseltmeler.seviyeler.deger).toBe(1);
    expect(o2.etkiler.otomatikAralik).not.toBeNull();
    expect(c.saniye).toBeCloseTo(3600, 0);
    expect(c.kazanc).toBeGreaterThan(0);
  });
});
