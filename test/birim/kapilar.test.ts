import { describe, expect, it } from 'vitest';
import { kapiAcik, kapidanGectiMi, kapiX, kopyaSayisi } from '../../oyun/src/oynanis/kapilar';
import { MAKINELER } from '../../oyun/src/veri';

const m = MAKINELER[0];

describe('kapılar', () => {
  it('her kapı salınırken makinenin içinde kalır', () => {
    for (const k of m.kapilar)
      for (let t = 0; t < 20; t += 0.1) {
        const x = kapiX(k, t);
        expect(Math.abs(x) + k.genislik / 2).toBeLessThanOrEqual(m.olcu.genislik / 2 + 0.05);
      }
  });
  it('yukarıdan aşağı geçişi algılar, yanından ya da aşağıdan yukarı geçişi algılamaz', () => {
    expect(kapidanGectiMi(3, 0, 2, 3.2, 2.9, 0.5)).toBe(true);
    expect(kapidanGectiMi(3, 0, 2, 3.2, 2.9, 1.2)).toBe(false);
    expect(kapidanGectiMi(3, 0, 2, 2.9, 3.2, 0)).toBe(false);
    expect(kapidanGectiMi(3, 0, 2, 3.5, 3.2, 0)).toBe(false);
  });
  it('kopya sayıları ve açılma seviyeleri', () => {
    expect(kopyaSayisi('x2')).toBe(1);
    expect(kopyaSayisi('x3')).toBe(2);
    expect(kopyaSayisi('yukseltici')).toBe(0);
    expect(m.kapilar.filter((k) => kapiAcik(k, 0)).length).toBeGreaterThanOrEqual(2);
    expect(m.kapilar.filter((k) => kapiAcik(k, 6)).length).toBe(m.kapilar.length);
  });
});
