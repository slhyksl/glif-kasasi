import { describe, expect, it } from 'vitest';
import { dokulmeYonu } from '../../oyun/src/oynanis/dokulme';
import { MAKINELER } from '../../oyun/src/veri';

const o = MAKINELER[0].olcu;

describe('dokulmeYonu', () => {
  it('ön kenardan düşen para kasaya gider', () => {
    expect(dokulmeYonu(0, o.zeminOnZ + 0.3, o)).toBe('kasa');
    expect(dokulmeYonu(o.genislik / 2 - 0.2, o.zeminOnZ + 0.1, o)).toBe('kasa');
  });
  it('yan açıklıktan düşen para öğütücüye gider', () => {
    expect(dokulmeYonu(o.genislik / 2 + 0.3, (o.yanDuvarBitisZ + o.zeminOnZ) / 2, o)).toBe('ogutucu');
    expect(dokulmeYonu(-(o.genislik / 2 + 0.3), o.yanDuvarBitisZ + 0.2, o)).toBe('ogutucu');
  });
  it('zeminin ortasından düşen para kayıp sayılır', () => {
    expect(dokulmeYonu(0, 0, o)).toBe('kayip');
    expect(dokulmeYonu(0, -4, o)).toBe('kayip');
  });
});
