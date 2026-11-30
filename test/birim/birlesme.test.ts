import { describe, expect, it } from 'vitest';
import { birlesmeUcluleri, type BirlesmeAdayi } from '../../oyun/src/oynanis/birlesme';

const p = (id: number, x: number, z: number, anahtar = '0:1'): BirlesmeAdayi => ({ id, x, y: 0.1, z, r: 0.55, anahtar });

describe('birleşme', () => {
  it('birbirine değen üç aynı para birleşir', () => {
    expect(birlesmeUcluleri([p(1, 0, 0), p(2, 1.05, 0), p(3, 0.5, 0.9)], 1.1)).toEqual([[1, 2, 3]]);
  });
  it('zincir halinde değenler de birleşir (A-B-C)', () => {
    const u = birlesmeUcluleri([p(1, 0, 0), p(2, 1.1, 0), p(3, 2.2, 0)], 1.1);
    expect(u.length).toBe(1);
    expect([...u[0]].sort()).toEqual([1, 2, 3]);
  });
  it('uzaktaki ya da farklı kademedeki para birleşmeye katılmaz', () => {
    expect(birlesmeUcluleri([p(1, 0, 0), p(2, 1.05, 0), p(3, 5, 5)], 1.1)).toEqual([]);
    expect(birlesmeUcluleri([p(1, 0, 0), p(2, 1.05, 0), p(3, 0.5, 0.9, '0:2')], 1.1)).toEqual([]);
  });
  it('her para tek üçlüde yer alır; sınır uygulanır', () => {
    const altili = [p(1, 0, 0), p(2, 1, 0), p(3, 0.5, 0.9), p(4, 10, 0), p(5, 11, 0), p(6, 10.5, 0.9)];
    const u = birlesmeUcluleri(altili, 1.1, 5);
    expect(u.length).toBe(2);
    expect(new Set(u.flat()).size).toBe(6);
    expect(birlesmeUcluleri(altili, 1.1, 1).length).toBe(1);
  });
});
