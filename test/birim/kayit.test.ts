import { describe, expect, it } from 'vitest';
import { cevrimdisiHesapla, kayitGecir } from '../../oyun/src/kayit/kayit';
import { EKONOMI } from '../../oyun/src/veri';

describe('kayıt geçişi', () => {
  it('sürüm 0 kaydı sürüm 1e taşınır ve kazanç korunur', () => {
    const k = kayitGecir({ kasa: 1234 });
    expect(k?.surum).toBe(1);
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
  it('okunamayan ya da gelecekteki kayda dokunmaz', () => {
    expect(kayitGecir(null)).toBeNull();
    expect(kayitGecir('metin')).toBeNull();
    expect(kayitGecir({ surum: 99, bakiye: 5 })).toBeNull();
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
