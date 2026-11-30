// Ajan 15 — Kayıt: sürümlü şema, geçişler, bozuk kayıt kurtarma. Cihazda IndexedDB (yoksa localStorage).
// Kural: hiçbir güncelleme ilerlemeyi silmez. Her şema değişikliği bir geçiş + test kaydı ile gelir.
import type { YukseltmeId } from '../veri';

export const KAYIT_SURUMU = 1;

export interface Kayit {
  surum: 1;
  bakiye: number;
  toplam: number;
  toz: number;
  dokulen: number;
  stok: number;
  seviyeler: Partial<Record<YukseltmeId, number>>;
  /** Kaydın yazıldığı an (ms, Date.now). Çevrimdışı süre buradan hesaplanır. */
  zaman: number;
  ayarlar: { sesKapali: boolean };
}

const YUKSELTME_IDLERI: YukseltmeId[] = ['deger', 'kapasite', 'dolum', 'kapi', 'itici', 'guc', 'otomatik', 'ogutucu'];

function sayi(v: unknown, varsayilan = 0, en = Number.MAX_SAFE_INTEGER): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, en) : varsayilan;
}

/** Ham veriyi (herhangi bir eski sürüm) güncel şemaya taşır. Kurtarılamıyorsa null. */
export function kayitGecir(ham: unknown): Kayit | null {
  if (!ham || typeof ham !== 'object') return null;
  let k = ham as Record<string, unknown>;
  // Sürüm 0 (0.1.0 öncesi taslak): { kasa: number }
  if (k.surum === undefined) {
    if (typeof k.kasa !== 'number') return null;
    k = { surum: 1, bakiye: k.kasa, toplam: k.kasa, toz: 0, dokulen: 0, stok: 0, seviyeler: {}, zaman: 0, ayarlar: {} };
  }
  if (k.surum !== 1) return null; // gelecekteki bir sürüm: dokunma
  const seviyeler: Partial<Record<YukseltmeId, number>> = {};
  const hs = (k.seviyeler && typeof k.seviyeler === 'object' ? k.seviyeler : {}) as Record<string, unknown>;
  for (const id of YUKSELTME_IDLERI) seviyeler[id] = Math.floor(sayi(hs[id], 0, 200));
  const ayar = (k.ayarlar && typeof k.ayarlar === 'object' ? k.ayarlar : {}) as Record<string, unknown>;
  return {
    surum: 1,
    bakiye: sayi(k.bakiye),
    toplam: Math.max(sayi(k.toplam), sayi(k.bakiye)),
    toz: sayi(k.toz),
    dokulen: Math.floor(sayi(k.dokulen)),
    stok: Math.floor(sayi(k.stok, 0, 10000)),
    seviyeler,
    zaman: sayi(k.zaman),
    ayarlar: { sesKapali: ayar.sesKapali === true },
  };
}

export interface CevrimdisiSonuc {
  saniye: number;
  kazanc: number;
}

/**
 * Oyun kapalıyken geçen süre ve (otomatik bırakıcı açıksa) sınırlı kazanç.
 * Cihaz saati geri alınmışsa süre 0 sayılır.
 */
export function cevrimdisiHesapla(
  simdi: number,
  kayitZamani: number,
  ayar: { enFazlaSaat: number; kazancOrani: number; enFazlaKazancSaat: number },
  otomatikAralik: number | null,
  degerCarpani: number,
): CevrimdisiSonuc {
  if (!kayitZamani || simdi <= kayitZamani) return { saniye: 0, kazanc: 0 };
  const saniye = Math.min((simdi - kayitZamani) / 1000, ayar.enFazlaSaat * 3600);
  if (!otomatikAralik) return { saniye, kazanc: 0 };
  const kazancSaniye = Math.min(saniye, ayar.enFazlaKazancSaat * 3600);
  const kazanc = Math.floor((kazancSaniye / otomatikAralik) * degerCarpani * ayar.kazancOrani);
  return { saniye, kazanc };
}

const DB_ADI = 'glif-kasasi';
const DEPO = 'kayit';
const ANAHTAR = 'ana';
const YEDEK_ANAHTAR = 'glif.kayit';

/** IndexedDB sarmalayıcı; açılamazsa localStorage'a düşer. Hata oyunu durdurmaz. */
export class KayitDeposu {
  private db: Promise<IDBDatabase | null> | null = null;

  private ac(): Promise<IDBDatabase | null> {
    if (this.db) return this.db;
    this.db = new Promise((coz) => {
      try {
        if (typeof indexedDB === 'undefined') return coz(null);
        const istek = indexedDB.open(DB_ADI, 1);
        istek.onupgradeneeded = () => istek.result.createObjectStore(DEPO);
        istek.onsuccess = () => coz(istek.result);
        istek.onerror = () => coz(null);
        istek.onblocked = () => coz(null);
      } catch {
        coz(null);
      }
    });
    return this.db;
  }

  async oku(): Promise<Kayit | null> {
    const db = await this.ac();
    let ham: unknown = null;
    if (db) {
      ham = await new Promise((coz) => {
        try {
          const is = db.transaction(DEPO, 'readonly').objectStore(DEPO).get(ANAHTAR);
          is.onsuccess = () => coz(is.result ?? null);
          is.onerror = () => coz(null);
        } catch {
          coz(null);
        }
      });
    }
    if (!ham) {
      try {
        const m = localStorage.getItem(YEDEK_ANAHTAR);
        ham = m ? JSON.parse(m) : null;
      } catch {
        ham = null;
      }
    }
    return kayitGecir(ham);
  }

  async yaz(k: Kayit): Promise<void> {
    const db = await this.ac();
    if (db) {
      await new Promise<void>((coz) => {
        try {
          const tx = db.transaction(DEPO, 'readwrite');
          tx.objectStore(DEPO).put(k, ANAHTAR);
          tx.oncomplete = () => coz();
          tx.onerror = () => coz();
          tx.onabort = () => coz();
        } catch {
          coz();
        }
      });
    }
    try {
      localStorage.setItem(YEDEK_ANAHTAR, JSON.stringify(k));
    } catch {
      /* gizli sekme: yalnızca IndexedDB */
    }
  }
}
