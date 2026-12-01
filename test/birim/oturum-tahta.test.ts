// Ajan 15 — Tahta kaydı (B05): paralar kayda yazılır ve aynen geri kurulur; yenilemek bedava para vermez.
import { beforeAll, describe, expect, it } from 'vitest';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { kayitGecir, type Kayit } from '../../oyun/src/kayit/kayit';
import { CEKIRDEK, EKONOMI, MAKINELER } from '../../oyun/src/veri';

beforeAll(async () => {
  await rapierHazirla();
});

const bos = { kasayaGirdi() {}, ogutucuyeDustu() {}, birakildi() {}, buyukDokulme() {} };
const yeni = (tohum: number) => new Oturum(CEKIRDEK, MAKINELER[0], EKONOMI, bos, tohumluRastgele(tohum));

/** main.ts döngüsü gibi: fizik adımı + oturum güncellemesi. */
function calistir(o: Oturum, saniye: number) {
  const adim = CEKIRDEK.fizikAdimi;
  for (let i = 0; i < Math.round(saniye / adim); i++) {
    o.fizik.adim();
    o.guncelle(adim, adim);
    o.fizik.carpmalar.length = 0;
  }
}

/** Kayıt diske gidip geri gelmiş gibi (JSON + geçiş). */
const diskten = (k: Kayit): Kayit => kayitGecir(JSON.parse(JSON.stringify(k)))!;

/** Para özelliklerinin sıralı listesi (konumdan bağımsız karşılaştırma). */
const ozellikler = (o: Oturum) =>
  [...o.fizik.paralar.values()].map((p) => `${p.kademe}|${p.aile}|${p.deger}|${p.guc}|${p.birlesebilir}|${p.olcek}`).sort();

/** Yeni oyun aç, n saniye bırakmadan bekle, kaydet; sonra yükle ve bekle — üç kez. */
function yenilemeTurlari(tohum: number, bekle: number) {
  let o = yeni(tohum);
  expect(o.tahtayiKur(null)).toBe(false);
  calistir(o, bekle);
  const ilk = o.kasa.deger;
  const turlar: number[] = [];
  for (let i = 0; i < 3; i++) {
    const k = diskten(o.kayitOlustur(false));
    o = yeni(tohum + i + 1);
    expect(o.tahtayiKur(k)).toBe(true);
    o.kayittanYukle(k, k.zaman);
    calistir(o, bekle);
    turlar.push(o.kasa.deger - k.toplam);
  }
  return { ilk, turlar };
}

describe('tahta kaydı', () => {
  it('kayıt tahtayı (konum, dönüş, kademe, aile, değer, güç, birleşebilir) ve itici fazını taşır; boyut makul', () => {
    const o = yeni(3);
    o.tahtayiKur(null);
    o.oyun.birak(0.3, { guc: 'dalga' });
    o.oyun.birak(-0.4);
    calistir(o, 3.3);
    // Elle özel paralar: yüksek kademe ve başka aile
    o.fizik.paraEkle(0.5, 1.6, -1, { kademe: 4, olcek: o.oyun.kademe(4).olcek, deger: o.oyun.kademe(4).deger, aile: 0, birlesebilir: true });
    const k = diskten(o.kayitOlustur(false));
    expect(k.tahta).not.toBeNull();
    expect(k.tahta!.paralar.length).toBe(o.fizik.paraSayisi);
    expect(JSON.stringify(k).length).toBeLessThan(CEKIRDEK.enFazlaEtkinCisim * 70 + 3000);

    const o2 = yeni(4);
    expect(o2.tahtayiKur(k)).toBe(true);
    expect(o2.fizik.paraSayisi).toBe(o.fizik.paraSayisi);
    expect(ozellikler(o2)).toEqual(ozellikler(o));
    const fazAdimi = (2 * Math.PI * CEKIRDEK.fizikAdimi) / o2.fizik.iticiPeriyot;
    expect(Math.abs(o2.fizik.iticiFazi - o.fizik.iticiFazi)).toBeLessThanOrEqual(fazAdimi);
    // Konumlar 1 mm içinde
    const a = [...o.fizik.paralar.values()].map((p) => p.govde.translation());
    const b = [...o2.fizik.paralar.values()].map((p) => p.govde.translation());
    for (let i = 0; i < a.length; i++) {
      expect(Math.abs(a[i].x - b[i].x) + Math.abs(a[i].y - b[i].y) + Math.abs(a[i].z - b[i].z)).toBeLessThan(0.002);
    }
  });

  it('yenileme sömürüsü yok: bırakmadan bekleyip üç kez yenilemek bedava kazanç vermez', () => {
    const { ilk, turlar } = yenilemeTurlari(21, 15);
    // Yeni oyunun açılış dökülmesi (kanca) durur; yenilemeler taze yığın kurmaz
    expect(ilk).toBeGreaterThan(5);
    expect(turlar.reduce((t, n) => t + n, 0)).toBeLessThanOrEqual(2);
  });

  it('tahtasız eski kayıt (sürüm 2) ve yeni oyunda başlangıç yığını kurulur; bir sonraki kayıtta tahta yazılır', () => {
    const v2 = kayitGecir({ surum: 2, bakiye: 40, toplam: 40, toz: 0, dokulen: 3, stok: 30, seviyeler: {}, zaman: 5, ayarlar: {} })!;
    expect(v2.tahta).toBeNull();
    const o = yeni(5);
    expect(o.tahtayiKur(v2)).toBe(false);
    expect(o.fizik.paraSayisi).toBeGreaterThan(CEKIRDEK.baslangicParaSayisi - 5);
    expect(o.kayitOlustur(false).tahta!.paralar.length).toBe(o.fizik.paraSayisi);
  });

  it('bozuk tahta verisi oyunu bozmaz: geçersiz paralar atılır, hepsi bozuksa yığın kurulur', () => {
    const k = kayitGecir({
      surum: 3, bakiye: 1, toplam: 1, toz: 0, dokulen: 0, stok: 0, seviyeler: {}, zaman: 1, ayarlar: {},
      tahta: { faz: 'x', paralar: [[0, 0.1, 1, 0, 0, 0, 1, 99, 99, -5, 'sahte', 7], 'çöp', [NaN, 0, 0, 0, 0, 0, 1, 1, 0, 1, '', 0], [0, 999, 0, 0, 0, 0, 1, 1, 0, 1, '', 0]] },
    })!;
    expect(k.tahta!.faz).toBe(0);
    expect(k.tahta!.paralar).toEqual([[0, 0.1, 1, 0, 0, 0, 1, 20, 15, 1, '', 0]]);
    const o = yeni(6);
    expect(o.tahtayiKur(k)).toBe(true);
    const p = [...o.fizik.paralar.values()][0];
    expect(p.kademe).toBeLessThanOrEqual(10);
    expect(p.guc).toBeNull();
    const bozuk = kayitGecir({ ...k, tahta: { faz: 1, paralar: ['çöp'] } })!;
    expect(yeni(7).tahtayiKur(bozuk)).toBe(false);
  });
});
