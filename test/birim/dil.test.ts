import { describe, expect, it } from 'vitest';
import { anahtarlar, cesitAnahtarlari, dilSec, t } from '../../oyun/src/dil/dil';

describe('dil dosyaları', () => {
  it('Türkçe ve İngilizce aynı anahtarlara sahip', () => {
    expect(anahtarlar('en')).toEqual(anahtarlar('tr'));
  });
  it('yer tutucuları doldurur', () => {
    dilSec('tr');
    expect(t('hud.surum', { surum: '0.1.0' })).toBe('sürüm 0.1.0');
    dilSec('en');
    expect(t('hud.surum', { surum: '0.1.0' })).toBe('version 0.1.0');
  });
  it('boş metin yok', () => {
    for (const k of anahtarlar('tr')) {
      dilSec('tr');
      expect(t(k).length).toBeGreaterThan(0);
      dilSec('en');
      expect(t(k).length).toBeGreaterThan(0);
    }
  });
});

// Ajan 16 (Y7): İngilizcede tekil/çoğul ("Buy 1 upgrade" / "Buy 3 upgrades")
describe('sayıya göre biçim', () => {
  it('her "#" biçiminin temel anahtarı var', () => {
    for (const kod of ['tr', 'en'] as const) {
      const temel = new Set(anahtarlar(kod));
      for (const k of cesitAnahtarlari(kod)) expect(temel.has(k.split('#')[0])).toBe(true);
    }
  });
  it('İngilizcede 1 için tekil, diğerleri için çoğul', () => {
    dilSec('en');
    expect(t('gorev.g.yukseltme', { n: '1' })).toBe('Buy 1 upgrade');
    expect(t('gorev.g.yukseltme', { n: '3' })).toBe('Buy 3 upgrades');
    expect(t('gorev.g.birak', { n: 1 })).toBe('Drop 1 coin');
    expect(t('gorev.g.birak', { n: '1,000' })).toBe('Drop 1,000 coins');
    expect(t('gorev.g.birlesme', { n: 1 })).toBe('Merge once');
  });
  it('Türkçe tek biçim kullanır', () => {
    dilSec('tr');
    expect(t('gorev.g.yukseltme', { n: '1' })).toBe('1 yükseltme satın al');
    expect(t('gorev.g.yukseltme', { n: '3' })).toBe('3 yükseltme satın al');
  });
});
