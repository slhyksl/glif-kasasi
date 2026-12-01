import { describe, expect, it } from 'vitest';
import { cevrimdisiHesapla, gelecekSurumMu, kayitGecir, kayitSec, KAYIT_SURUMU } from '../../oyun/src/kayit/kayit';
import { bosGorevKaydi } from '../../oyun/src/gorev/durum';
import { EKONOMI } from '../../oyun/src/veri';

/** Eski sürümlerin örnek kayıtları: her sürümde açılmalı. */
const KAYITLAR = import.meta.glob<Record<string, any>>('./kayitlar/*.json', { eager: true, import: 'default' });

describe('kayıt geçişi', () => {
  it('sürüm 0 kaydı güncel sürüme taşınır ve kazanç korunur', () => {
    const k = kayitGecir({ kasa: 1234 });
    expect(k?.surum).toBe(KAYIT_SURUMU);
    expect(k?.gorev).toEqual(bosGorevKaydi());
    expect(k?.bakiye).toBe(1234);
    expect(k?.toplam).toBe(1234);
  });
  it('bozuk değerler temizlenir, bilinmeyen alanlar atılır', () => {
    const k = kayitGecir({ surum: 1, bakiye: -5, toplam: NaN, toz: 'x', stok: 99999, seviyeler: { deger: 3.7, sahte: 9, kapi: -1 }, zaman: 5 });
    expect(k).not.toBeNull();
    expect(k?.bakiye).toBe(0);
    expect(k?.toz).toBe(0);
    expect(k?.stok).toBe(10000);
    expect(k?.seviyeler.deger).toBe(3);
    expect(k?.seviyeler.kapi).toBe(0);
    expect((k?.seviyeler as Record<string, number>).sahte).toBeUndefined();
  });
  it('sürüm 1 kaydı güncel sürüme sorunsuz taşınır: her alan korunur, görev varsayılanla başlar, tahta yok', () => {
    const v1 = {
      surum: 1,
      bakiye: 8123,
      toplam: 25000,
      toz: 37,
      dokulen: 4200,
      stok: 41,
      seviyeler: { deger: 4, kapasite: 2, dolum: 1, kapi: 3, itici: 0, guc: 1, otomatik: 2, ogutucu: 0 },
      zaman: 1764500000000,
      ayarlar: { sesKapali: true },
    };
    const k = kayitGecir(JSON.parse(JSON.stringify(v1)));
    expect(KAYIT_SURUMU).toBe(5);
    expect(k).not.toBeNull();
    const { gorev, surum, tahta, album, patlama, ...geri } = k!;
    const { surum: eskiSurum, ...eski } = v1;
    expect(eskiSurum).toBe(1);
    expect(surum).toBe(5);
    expect(geri).toEqual(eski);
    expect(patlama).toEqual({ dolum: 0 });
    expect(gorev).toEqual(bosGorevKaydi());
    expect(tahta).toBeNull();
    // Oynamış (kazancı olan) eski oyuncu: 0. ailenin 1. kademesi keşfedilmiş, toz bildirimi görülmüş sayılır
    expect(album.kesif[0]).toBe(1);
    expect(album.acik).toBe(1);
    expect(album.ipucu).toEqual(['toz']);
  });
  it('sürüm 2 kaydı (görevlerle) aynen geri okunur; bozuk görev alanı ilerlemeyi bozmaz', () => {
    const v1 = kayitGecir({ surum: 1, bakiye: 50, toplam: 60, toz: 2, dokulen: 9, stok: 10, seviyeler: {}, zaman: 5, ayarlar: {} })!;
    const gorev = bosGorevKaydi();
    gorev.enIleriGun = 20422;
    gorev.giris = { sonGun: 20422, seri: 3, toplamGun: 5 };
    gorev.gunluk = { gun: 20422, gorevler: [{ id: 'birak', ilerleme: 40, hedef: 150, alindi: false }] };
    gorev.basarimlar = { acilan: ['ilkBirlesme', 'birak100'], alinan: ['ilkBirlesme'] };
    gorev.ist.birakilan = 180;
    const v2 = { ...v1, gorev };
    expect(kayitGecir(JSON.parse(JSON.stringify(v2)))).toEqual(v2);
    const bozuk = kayitGecir({ ...v2, gorev: 'çöp' });
    expect(bozuk?.bakiye).toBe(50);
    expect(bozuk?.gorev).toEqual(bosGorevKaydi());
  });
  it('okunamayan ya da gelecekteki kayda dokunmaz', () => {
    expect(kayitGecir(null)).toBeNull();
    expect(kayitGecir('metin')).toBeNull();
    expect(kayitGecir({ surum: 99, bakiye: 5 })).toBeNull();
    expect(gelecekSurumMu({ surum: KAYIT_SURUMU + 1 })).toBe(true);
    expect(gelecekSurumMu({ surum: KAYIT_SURUMU })).toBe(false);
    expect(gelecekSurumMu({ kasa: 3 })).toBe(false);
    expect(gelecekSurumMu(null)).toBe(false);
  });
  it('eski sürümlerin örnek kayıtları (test/birim/kayitlar) açılır ve ilerleme korunur', () => {
    expect(Object.keys(KAYITLAR).length).toBeGreaterThanOrEqual(4);
    for (const [ad, ham] of Object.entries(KAYITLAR)) {
      const k = kayitGecir(ham);
      expect(k, ad).not.toBeNull();
      expect(k!.surum).toBe(KAYIT_SURUMU);
      expect(k!.bakiye, ad).toBe(ham.bakiye ?? ham.kasa);
      if (ham.seviyeler) expect(k!.seviyeler.deger, ad).toBe(ham.seviyeler.deger);
      if (ham.gorev) expect(k!.gorev.giris.toplamGun, ad).toBe(ham.gorev.giris.toplamGun);
      if (ham.tahta) expect(k!.tahta!.paralar.length, ad).toBe(ham.tahta.paralar.length);
      else expect(k!.tahta, ad).toBeNull();
    }
  });
});

describe('kopya seçimi (IndexedDB / localStorage)', () => {
  const v3 = (zaman: number, bakiye: number) => ({ ...kayitGecir({ surum: 2, bakiye, toplam: bakiye, zaman })!, zaman });
  it('iki kopyadan daha yeni olan (zaman) seçilir; sıra önemsiz; bozuk kopya atlanır', () => {
    expect(kayitSec([v3(100, 1), v3(200, 2)]).kayit?.bakiye).toBe(2);
    expect(kayitSec([v3(300, 3), v3(200, 2)]).kayit?.bakiye).toBe(3);
    expect(kayitSec([null, v3(5, 7)]).kayit?.bakiye).toBe(7);
    expect(kayitSec(['çöp', v3(5, 7)]).kayit?.bakiye).toBe(7);
    expect(kayitSec([null, null])).toEqual({ kayit: null, saltOkunur: false });
  });
  it('kopyalardan biri gelecekteki bir sürümse salt okunur; okunabilen en yeni kopya yine açılır', () => {
    const s = kayitSec([{ surum: KAYIT_SURUMU + 1, bakiye: 999, zaman: 900 }, v3(100, 4)]);
    expect(s.saltOkunur).toBe(true);
    expect(s.kayit?.bakiye).toBe(4);
    expect(kayitSec([{ surum: KAYIT_SURUMU + 1, zaman: 1 }, null])).toEqual({ kayit: null, saltOkunur: true });
  });
});

describe('çevrimdışı', () => {
  const c = EKONOMI.cevrimdisi;
  it('saat geri alınmışsa süre sıfırdır', () => {
    expect(cevrimdisiHesapla(1000, 5000, c, 3, 1)).toEqual({ saniye: 0, kazanc: 0 });
  });
  it('süre ve kazanç sınırlıdır; otomatik bırakıcı yoksa kazanç yok', () => {
    const gun = 24 * 3600 * 1000;
    const a = cevrimdisiHesapla(gun, 1, c, null, 1);
    expect(a.saniye).toBe(c.enFazlaSaat * 3600);
    expect(a.kazanc).toBe(0);
    const b = cevrimdisiHesapla(gun, 1, c, 2, 1);
    expect(b.kazanc).toBe(Math.floor(((c.enFazlaKazancSaat * 3600) / 2) * c.kazancOrani));
  });
});
