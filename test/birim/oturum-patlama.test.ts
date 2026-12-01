// Ajan 07 (tur 5) — Oturum, Glif Patlaması ve nişan serisini bağlar: oyuncu bırakması seriye işaretlenir, olaylar
// aktarılır, görev/başarım sayılır; gösterge dolumu ve en iyi seri kayıtta kalır (sürüm 5 göçüyle).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum, type OturumOlaylari } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { kayitGecir } from '../../oyun/src/kayit/kayit';
import { CEKIRDEK, EKONOMI, MAKINELER } from '../../oyun/src/veri';
import v4 from './kayitlar/v4-albumlu.json';

beforeAll(async () => {
  await rapierHazirla();
});

function kur() {
  const ol = { patlama: 0, seri: [] as number[], kirildi: [] as number[] };
  const olaylar: OturumOlaylari = {
    kasayaGirdi() {},
    ogutucuyeDustu() {},
    birakildi() {},
    buyukDokulme() {},
    glifPatlamasi: () => ol.patlama++,
    seriArtti: (n) => ol.seri.push(n),
    seriKirildi: (n) => ol.kirildi.push(n),
  };
  return { o: new Oturum(CEKIRDEK, MAKINELER[0], EKONOMI, olaylar, tohumluRastgele(3)), ol };
}

describe('oturum: Glif Patlaması ve nişan serisi', () => {
  it('başarılı oyuncu bırakması seriye işaretlenir; stok yoksa işaretlenmez', () => {
    const { o } = kur();
    const isaret = vi.spyOn(o.oyun, 'oyuncuBirakti');
    o.stok.mevcut = 1;
    expect(o.birak(0)).toBe('tamam');
    expect(isaret).toHaveBeenCalledTimes(1);
    expect(o.birak(0)).toBe('stok');
    expect(isaret).toHaveBeenCalledTimes(1);
  });

  it('patlama ve seri olayları aktarılır; görev ve başarım sayılır', () => {
    const { o, ol } = kur();
    o.oyun.patlamaBaslat();
    expect(ol.patlama).toBe(1);
    expect(o.gorev.durum.ist.patlama).toBe(1);
    const kapi = MAKINELER[0].kapilar[0];
    for (let n = 1; n <= 10; n++) o.oyun.ekOlaylar.seriArtti?.(n, kapi, 0, null);
    o.oyun.ekOlaylar.seriKirildi?.(10);
    o.oyun.ekOlaylar.seriArtti?.(1, kapi, 0, null);
    expect(ol.seri.at(-1)).toBe(1);
    expect(ol.kirildi).toEqual([10]);
    expect(o.gorev.durum.ist.enIyiSeri).toBe(10);
    const acilan = o.basarimKontrol();
    expect(acilan).toContain('ilkPatlama');
    expect(acilan).toContain('seri10');
    expect(acilan).not.toContain('seri25');
  });

  it('gösterge dolumu ve en iyi seri kayıtla korunur; dolum sınırda kalır', () => {
    const { o } = kur();
    o.oyun.patlama.dolum = 42;
    o.oyun.ekOlaylar.seriArtti?.(7, MAKINELER[0].kapilar[0], 0, null);
    const k = kayitGecir(JSON.parse(JSON.stringify(o.kayitOlustur(false))))!;
    expect(k.patlama).toEqual({ dolum: 42 });
    const { o: o2 } = kur();
    o2.kayittanYukle(k);
    expect(o2.oyun.patlama.dolum).toBe(42);
    expect(o2.oyun.seri.enIyi).toBe(7);
    const { o: o3 } = kur();
    o3.kayittanYukle({ ...k, patlama: { dolum: 99999 } });
    expect(o3.oyun.patlama.dolum).toBe(o3.oyun.patlama.ayar.hedefPara - 1);
  });

  it('sürüm 4 kaydı sürüm 5e geçer: gösterge boş, seri/patlama 0, albüm aynen', () => {
    const k = kayitGecir(JSON.parse(JSON.stringify(v4)))!;
    expect(k.surum).toBe(5);
    expect(k.patlama).toEqual({ dolum: 0 });
    expect(k.gorev.ist.enIyiSeri).toBe(0);
    expect(k.gorev.ist.patlama).toBe(0);
    expect(k.album.acik).toBe(2);
    expect(k.album.cila[0]).toBe(1);
  });
});
