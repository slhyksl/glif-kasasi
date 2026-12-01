// Ajan 35 — Yerelleştirme. Oyuncunun gördüğü her metin buradan gelir.
import tr from './tr.json';
import en from './en.json';
import type { SayiBicimi } from '../ilerleme/bicim';

export type DilKodu = 'tr' | 'en';
type Sozluk = Record<string, string>;
const SOZLUKLER: Record<DilKodu, Sozluk> = { tr, en };

function varsayilanDil(): DilKodu {
  const dil = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  return dil.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

let etkin: DilKodu = varsayilanDil();

/** Ajan 16 (B12): ekran okuyucu ve tarayıcı (büyük harf, tireleme) doğru dili bilsin: <html lang> etkin dile uyar. */
function sayfaDiliniYaz(): void {
  if (typeof document !== 'undefined') document.documentElement.lang = etkin;
}
sayfaDiliniYaz();

export function dilSec(kod: DilKodu): void {
  etkin = kod;
  sayfaDiliniYaz();
}

export function etkinDil(): DilKodu {
  return etkin;
}

/** Anahtarın metni; {ad} biçimindeki yer tutucular değerlerle doldurulur. */
export function t(anahtar: string, degerler?: Record<string, string | number>): string {
  const metin = SOZLUKLER[etkin][anahtar] ?? SOZLUKLER.tr[anahtar] ?? anahtar;
  if (!degerler) return metin;
  return metin.replace(/\{(\w+)\}/g, (_, k: string) => String(degerler[k] ?? `{${k}}`));
}

export function sayiBicimi(): SayiBicimi {
  return { ekler: t('sayi.ekler').split('|'), ondalik: t('sayi.ondalik'), binlik: t('sayi.binlik') };
}

export function anahtarlar(kod: DilKodu): string[] {
  return Object.keys(SOZLUKLER[kod]).sort();
}
