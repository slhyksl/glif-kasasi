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

const cogulKurallari = new Map<DilKodu, Intl.PluralRules>();

/** Dilin sayı kuralına göre biçim adı ("one" / "other"). */
function cogulTuru(n: number): string {
  let k = cogulKurallari.get(etkin);
  if (!k) {
    k = new Intl.PluralRules(etkin);
    cogulKurallari.set(etkin, k);
  }
  return k.select(n);
}

/**
 * Anahtarın metni; {ad} biçimindeki yer tutucular değerlerle doldurulur.
 * Ajan 16: değerlerde `n` varsa ve sözlükte "<anahtar>#one" gibi sayıya göre bir biçim bulunursa o kullanılır
 * (İngilizce "Drop 1 coin" / "Drop 3 coins"; Türkçede sayıdan sonra ad tekil kaldığından gerekmez).
 */
export function t(anahtar: string, degerler?: Record<string, string | number>): string {
  const sozluk = SOZLUKLER[etkin];
  let cesit: string | undefined;
  if (degerler && degerler.n !== undefined) {
    const n = typeof degerler.n === 'number' ? degerler.n : Number(degerler.n);
    if (Number.isFinite(n)) cesit = sozluk[`${anahtar}#${cogulTuru(n)}`];
  }
  const metin = cesit ?? sozluk[anahtar] ?? SOZLUKLER.tr[anahtar] ?? anahtar;
  if (!degerler) return metin;
  return metin.replace(/\{(\w+)\}/g, (_, k: string) => String(degerler[k] ?? `{${k}}`));
}

export function sayiBicimi(): SayiBicimi {
  return { ekler: t('sayi.ekler').split('|'), ondalik: t('sayi.ondalik'), binlik: t('sayi.binlik') };
}

/** Sözlüğün temel anahtarları (sayıya göre "#one" gibi biçimler hariç; onlar dile özgüdür). */
export function anahtarlar(kod: DilKodu): string[] {
  return Object.keys(SOZLUKLER[kod])
    .filter((k) => !k.includes('#'))
    .sort();
}

/** Sayıya göre biçim anahtarları ("gorev.g.birak#one" gibi). */
export function cesitAnahtarlari(kod: DilKodu): string[] {
  return Object.keys(SOZLUKLER[kod])
    .filter((k) => k.includes('#'))
    .sort();
}
