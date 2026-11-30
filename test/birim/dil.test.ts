import { describe, expect, it } from 'vitest';
import { anahtarlar, dilSec, t } from '../../oyun/src/dil/dil';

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
