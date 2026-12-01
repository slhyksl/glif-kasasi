// Ajan 16 — Arayüzün DOM'suz kuralları: mağaza açıklama metni (B11) ve afiş rengi (B07).
import { describe, expect, it } from 'vitest';
import { dilSec, t } from '../../oyun/src/dil/dil';
import { kartAciklamasi } from '../../oyun/src/arayuz/magaza';
import { doygunRenk } from '../../oyun/src/arayuz/hud';
import glifler from '../../tasarim/glifler.json';

/** ekran.py ile aynı parlaklık ölçüsü (0-1). */
function parlaklik(rgb: string): number {
  const [r, g, b] = (rgb.match(/\d+/g) ?? []).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

describe('mağaza kart metni', () => {
  it('alınabilir seviyede şimdiki → sonraki değeri yazar', () => {
    dilSec('tr');
    expect(kartAciklamasi({ id: 'deger', maliyet: 25, simdi: '×1', sonra: '×1,25' })).toBe('Kasaya giren her paranın değeri: ×1 → ×1,25');
  });
  it('en üst seviyede yalnızca şimdiki değeri yazar', () => {
    dilSec('tr');
    const m = kartAciklamasi({ id: 'deger', maliyet: null, simdi: '×13,5', sonra: '×13,5' });
    expect(m).toBe('Kasaya giren her paranın değeri: ×13,5');
    expect(m).not.toContain('→');
  });
  it('değer değişmiyorsa ok göstermez', () => {
    dilSec('tr');
    expect(kartAciklamasi({ id: 'dolum', maliyet: 99, simdi: '914', sonra: '914' })).not.toContain('→');
  });
  it('İngilizcede yüzde işareti sayıdan sonra gelir', () => {
    dilSec('en');
    expect(t('yuk.yuzde', { n: '6.5' })).toBe('6.5%');
    expect(t('yuk.kapiGenis', { n: 3, w: 12 })).toBe('3 gates, 12% wider');
    dilSec('tr');
    expect(t('yuk.yuzde', { n: '6,5' })).toBe('%6,5');
  });
  it('açıklamalarda eski {simdi}/{sonra} yer tutucusu kalmadı', () => {
    for (const dil of ['tr', 'en'] as const) {
      dilSec(dil);
      for (const id of ['deger', 'kapi', 'kapasite', 'dolum', 'itici', 'ogutucu', 'guc', 'otomatik']) {
        const m = kartAciklamasi({ id: id as never, maliyet: 1, simdi: 'A', sonra: 'B' });
        expect(m).toContain('A → B');
        expect(m).not.toMatch(/\{\w+\}/);
      }
    }
    dilSec('tr');
  });
});

describe('afiş rengi', () => {
  const renkler = [...glifler.kademeler.map((k: { isima: string }) => k.isima), ...glifler.guc.map((g: { renk: string }) => g.renk), '#ffffff', '#3df5ff'];
  it('her kademe ve güç renginde parlaklık 0,6 ve altında (beyaza yakın değil)', () => {
    for (const r of renkler) expect(parlaklik(doygunRenk(r))).toBeLessThanOrEqual(0.6);
  });
  it('tonu korur: yeşilimsi açık renk yeşil kalır', () => {
    const [r, g, b] = (doygunRenk('#b0ffd9').match(/\d+/g) ?? []).map(Number);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });
  it('geçersiz rengi olduğu gibi bırakır', () => {
    expect(doygunRenk('red')).toBe('red');
  });
});
