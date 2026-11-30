import { describe, expect, it } from 'vitest';
import { Sayac } from '../../oyun/src/efekt/sayac';
import { AgirCekim } from '../../oyun/src/efekt/agirCekim';

describe('Sayac', () => {
  it('hedefe birkaç saniyede ulaşır ve aşmaz', () => {
    const s = new Sayac();
    s.ayarla(250);
    let son = 0;
    for (let i = 0; i < 120; i++) {
      const v = s.guncelle(1 / 60);
      expect(v).toBeGreaterThanOrEqual(son);
      expect(v).toBeLessThanOrEqual(250);
      son = v;
    }
    expect(son).toBe(250);
  });
});

describe('AgirCekim', () => {
  it('tetiklenince yavaşlar, süre bitince 1e döner', () => {
    const a = new AgirCekim();
    a.tetikle(1, 0.35);
    let enKucuk = 1;
    for (let i = 0; i < 70; i++) enKucuk = Math.min(enKucuk, a.olcek(1 / 60));
    expect(enKucuk).toBeCloseTo(0.35, 2);
    expect(a.olcek(1 / 60)).toBe(1);
  });
  it('hareket azaltma açıkken tetiklenmez', () => {
    const a = new AgirCekim();
    a.carpan = 0;
    a.tetikle(1, 0.35);
    expect(a.olcek(0.1)).toBe(1);
  });
});
