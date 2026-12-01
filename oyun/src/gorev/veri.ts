// Ajan 14 (+09 tasarımı) — Görev, giriş takvimi ve başarım verisinin tipli girişi. Sayılar tasarim/gorevler.json'dan.
import gorevJson from '../../../tasarim/gorevler.json';

/** Oyun içinde sayılan olaylar (Oturum bunları GorevSistemi.olay ile bildirir). */
export type GorevOlayi = 'birak' | 'birlesme' | 'kapi' | 'kazanc' | 'toz' | 'guc' | 'yukseltme' | 'buyukDokulme' | 'patlama' | 'seri';

/**
 * Günlük görevlerin ölçtüğü şey. 'dokulme' kasaya giren para sayısı, 'kademe' birleşmede ulaşılan en yüksek kademe,
 * 'patlama' Glif Patlaması sayısı, 'seri' gün içinde ulaşılan en uzun nişan serisi (Ajan 07, tur 5).
 */
export type GorevOlcu = GorevOlayi | 'dokulme' | 'kademe';

/** Başarımların ölçtüğü kalıcı değer. */
export type BasarimOlcu =
  | 'birakilan'
  | 'birlesme'
  | 'enYuksekKademe'
  | 'kapi'
  | 'guc'
  | 'tozToplam'
  | 'buyukDokulme'
  | 'gorevTamam'
  | 'toplamKazanc'
  | 'yukseltme'
  | 'acikKapi'
  | 'girisGunu'
  | 'patlama'
  | 'enIyiSeri';

export interface Odul {
  para: number;
  toz: number;
}

export interface GunlukGorevTanim extends Odul {
  id: string;
  olcu: GorevOlcu;
  hedef: number;
  /** true: hedef gün başında "Para Değeri" çarpanıyla büyür. */
  olcekli?: boolean;
  agirlik: number;
  /** Aynı gruptan iki görev aynı gün çıkmaz. */
  grup?: string;
}

export interface BasarimTanim extends Odul {
  id: string;
  olcu: BasarimOlcu;
  /** null: makinedeki bütün kapılar (acikKapi için). */
  hedef: number | null;
}

export interface GorevVerisi {
  giris: { gunler: Odul[] };
  gunluk: { adet: number; havuz: GunlukGorevTanim[] };
  basarimlar: BasarimTanim[];
}

export const GOREV_VERISI: GorevVerisi = gorevJson as unknown as GorevVerisi;
