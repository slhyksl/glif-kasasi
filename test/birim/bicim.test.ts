import { describe, expect, it } from 'vitest';
import { sayiBicimle } from '../../oyun/src/ilerleme/bicim';
import { dilSec, sayiBicimi } from '../../oyun/src/dil/dil';

const TR = { ekler: ['', 'B', 'Mn', 'Mr'], ondalik: ',', binlik: '.' };
const NNBSP = '\u202f';
const EN = { ekler: ['', 'K', 'M', 'B'], ondalik: '.', binlik: ',' };

describe('sayiBicimle', () => {
  it('küçük sayıları olduğu gibi yazar', () => {
    expect(sayiBicimle(0, TR)).toBe('0');
    expect(sayiBicimle(999, TR)).toBe('999');
    expect(sayiBicimle(12.9, TR)).toBe('12');
  });
  it('binleri ekle kısaltır ve ondalık ayıracını kullanır', () => {
    expect(sayiBicimle(1000, TR)).toBe('1B');
    expect(sayiBicimle(1234, TR)).toBe('1,23B');
    expect(sayiBicimle(1234, EN)).toBe('1.23K');
    expect(sayiBicimle(12345, TR)).toBe('12,3B');
    expect(sayiBicimle(999999, EN)).toBe('999K');
    expect(sayiBicimle(2_500_000, TR)).toBe('2,5Mn');
  });
  it('yukarı yuvarlayıp yanlış ek göstermez', () => {
    expect(sayiBicimle(999_950, EN)).toBe('999K');
  });
  it('son ekten büyük sayıları taşırmaz', () => {
    expect(sayiBicimle(5e12, TR)).toBe('5000Mr');
    expect(sayiBicimle(Infinity, TR)).toBe('∞');
  });
});

// Ajan 16 (B16): Türkçede "B" (bin) milyar (billion) sanılabiliyordu; sözlükteki ekler belirsiz olmamalı.
describe('dil sözlüğündeki sayı ekleri', () => {
  it('Türkçe: bin / Mn / Mr, sayıdan ince boşlukla ayrılır', () => {
    dilSec('tr');
    const b = sayiBicimi();
    expect(sayiBicimle(5800, b)).toBe(`5,8${NNBSP}bin`);
    expect(sayiBicimle(999, b)).toBe('999');
    expect(sayiBicimle(2_500_000, b)).toBe(`2,5${NNBSP}Mn`);
    expect(sayiBicimle(7_000_000_000, b)).toBe(`7${NNBSP}Mr`);
    expect(b.ekler).not.toContain('B');
    expect(b.ekler.map((e) => e.trim())).not.toContain('B');
  });
  it('İngilizce: K / M / B', () => {
    dilSec('en');
    const b = sayiBicimi();
    expect(sayiBicimle(5800, b)).toBe('5.8K');
    expect(sayiBicimle(2_500_000, b)).toBe('2.5M');
    expect(sayiBicimle(7_000_000_000, b)).toBe('7B');
    dilSec('tr');
  });
});
