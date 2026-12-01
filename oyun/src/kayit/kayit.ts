// Ajan 15 — Kayıt: sürümlü şema, geçişler, bozuk kayıt kurtarma. Cihazda IndexedDB + localStorage (ikisi de yazılır).
// Kural: hiçbir güncelleme ilerlemeyi silmez. Her şema değişikliği bir geçiş + test kaydı ile gelir.
import type { GucTuru, YukseltmeId } from '../veri';
import { gorevKaydiTemizle, type GorevKaydi } from '../gorev/durum';
import { albumGoc, albumKaydiTemizle, type AlbumKaydi } from '../album/album';

/**
 * Sürüm 2 (Ajan 14, 2026-11-30): giriş takvimi, günlük görevler ve başarımlar (`gorev`).
 * Sürüm 3 (Ajan 15, 2026-12-01): tahtadaki paralar ve itici fazı (`tahta`) — yenileme sömürüsü (B05) kapandı.
 * Sürüm 4 (Ajan 07, 2026-12-01): Glif Albümü (`album`: keşifler, açık aileler, cilalar, tek seferlik ipuçları).
 * Sürüm 5 (Ajan 07, 2026-12-01): Glif Patlaması gösterge dolumu (`patlama.dolum`). En iyi nişan serisi ve patlama
 *   sayısı görev istatistiğinde (`gorev.ist.enIyiSeri`, `gorev.ist.patlama`; eski kayıtta 0).
 */
export const KAYIT_SURUMU = 5;

/** Tahtadaki bir para: [x, y, z, qx, qy, qz, qw, kademe, aile, deger, guc ('' = yok), birlesebilir (1/0)]. */
export type TahtaPara = [number, number, number, number, number, number, number, number, number, number, string, number];

export interface TahtaKaydi {
  /** İticinin fazı (radyan, 0..2π). */
  faz: number;
  paralar: TahtaPara[];
}

export interface Kayit {
  surum: typeof KAYIT_SURUMU;
  bakiye: number;
  toplam: number;
  toz: number;
  dokulen: number;
  stok: number;
  seviyeler: Partial<Record<YukseltmeId, number>>;
  /** Kaydın yazıldığı an (ms, Date.now). Çevrimdışı süre ve en yeni kopyanın seçimi buradan. */
  zaman: number;
  ayarlar: { sesKapali: boolean };
  /** Görev, giriş takvimi ve başarım durumu (sürüm 2). */
  gorev: GorevKaydi;
  /** Tahtadaki paralar (sürüm 3). null: eski kayıt — açılışta başlangıç yığını kurulur. */
  tahta: TahtaKaydi | null;
  /** Glif Albümü (sürüm 4). */
  album: AlbumKaydi;
  /** Glif Patlaması göstergesi (sürüm 5): kasaya giren para sayacı. */
  patlama: { dolum: number };
}

const YUKSELTME_IDLERI: YukseltmeId[] = ['deger', 'kapasite', 'dolum', 'kapi', 'itici', 'guc', 'otomatik', 'ogutucu'];
const GUC_TURLERI: GucTuru[] = ['dalga', 'patlama', 'miknatis', 'yagmur', 'zaman'];
/** Kayıtta tutulacak en çok para (fizik bütçesinin üstünde bir güvenlik sınırı). */
const TAHTA_EN_FAZLA = 400;

function sayi(v: unknown, varsayilan = 0, en = Number.MAX_SAFE_INTEGER): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, en) : varsayilan;
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Sayıyı 3 basamağa yuvarlar (kayıt boyutu; 1 mm hassasiyet yeter). */
export const yuvarla3 = (v: number): number => Math.round(v * 1000) / 1000;

/** Ham tahta verisini doğrular; bozuk paralar atılır. Kurtarılamıyorsa null. */
export function tahtaTemizle(ham: unknown): TahtaKaydi | null {
  if (!ham || typeof ham !== 'object' || !Array.isArray((ham as TahtaKaydi).paralar)) return null;
  const h = ham as { faz?: unknown; paralar: unknown[] };
  const paralar: TahtaPara[] = [];
  for (const p of h.paralar) {
    if (paralar.length >= TAHTA_EN_FAZLA) break;
    if (!Array.isArray(p) || p.length < 12) continue;
    const [x, y, z, qx, qy, qz, qw, kademe, aile, deger, guc, birles] = p as unknown[];
    if (![x, y, z, qx, qy, qz, qw].every(sonlu)) continue;
    const xs = x as number;
    const ys = y as number;
    const zs = z as number;
    if (Math.abs(xs) > 50 || Math.abs(zs) > 50 || ys < -1.5 || ys > 50) continue;
    let q = [qx, qy, qz, qw] as number[];
    const n = Math.hypot(...q);
    q = n > 0.5 ? q.map((v) => v / n) : [0, 0, 0, 1];
    paralar.push([
      xs, ys, zs, q[0], q[1], q[2], q[3],
      Math.min(20, Math.max(1, Math.floor(sayi(kademe, 1)))),
      Math.min(15, Math.floor(sayi(aile, 0))),
      sayi(deger, 1, 1e12),
      GUC_TURLERI.includes(guc as GucTuru) ? (guc as string) : '',
      birles === 1 || birles === true ? 1 : 0,
    ]);
  }
  const faz = sonlu(h.faz) ? ((h.faz % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) : 0;
  return { faz, paralar };
}

/** Ham kaydın sürüm numarası (yoksa 0 — en eski taslak). Nesne değilse null. */
export function hamSurum(ham: unknown): number | null {
  if (!ham || typeof ham !== 'object') return null;
  const s = (ham as { surum?: unknown }).surum;
  return typeof s === 'number' ? s : s === undefined ? 0 : null;
}

/** Bu kod sürümünün bilmediği, daha yeni bir kayıt mı? Öyleyse üzerine asla yazılmaz. */
export function gelecekSurumMu(ham: unknown): boolean {
  const s = hamSurum(ham);
  return s !== null && s > KAYIT_SURUMU;
}

/** Ham veriyi (herhangi bir eski sürüm) güncel şemaya taşır. Kurtarılamıyorsa ya da gelecekteki bir sürümse null. */
export function kayitGecir(ham: unknown): Kayit | null {
  if (!ham || typeof ham !== 'object') return null;
  let k = ham as Record<string, unknown>;
  // Sürüm 0 (0.1.0 öncesi taslak): { kasa: number }
  if (k.surum === undefined) {
    if (typeof k.kasa !== 'number') return null;
    k = { surum: 1, bakiye: k.kasa, toplam: k.kasa, toz: 0, dokulen: 0, stok: 0, seviyeler: {}, zaman: 0, ayarlar: {} };
  }
  // Sürüm 1 → 2: görev/başarım/giriş durumu varsayılanla başlar; başka hiçbir alan değişmez.
  if (k.surum === 1) k = { ...k, surum: 2, gorev: undefined };
  // Sürüm 2 → 3: tahta yok; açılışta bir kez başlangıç yığını kurulur, sonraki kayıtta tahta yazılır.
  if (k.surum === 2) k = { ...k, surum: 3, tahta: null };
  // Sürüm 3 → 4: albüm, eski ilerlemeden türetilir (albumGoc: 0. ailenin rekor kademeye kadarki yuvaları keşfedilmiş)
  if (k.surum === 3) k = { ...k, surum: 4, album: null };
  // Sürüm 4 → 5: gösterge boş başlar (eski oyunda gösterge yoktu); en iyi seri / patlama sayısı 0'dan sayılır
  if (k.surum === 4) k = { ...k, surum: 5, patlama: null };
  if (k.surum !== 5) return null; // gelecekteki bir sürüm: dokunma
  const seviyeler: Partial<Record<YukseltmeId, number>> = {};
  const hs = (k.seviyeler && typeof k.seviyeler === 'object' ? k.seviyeler : {}) as Record<string, unknown>;
  for (const id of YUKSELTME_IDLERI) seviyeler[id] = Math.floor(sayi(hs[id], 0, 200));
  const ayar = (k.ayarlar && typeof k.ayarlar === 'object' ? k.ayarlar : {}) as Record<string, unknown>;
  const gorev = gorevKaydiTemizle(k.gorev);
  const tahta = tahtaTemizle(k.tahta);
  const toz = sayi(k.toz);
  const album =
    k.album && typeof k.album === 'object'
      ? albumKaydiTemizle(k.album)
      : albumGoc({
          enYuksekKademe: gorev.ist.enYuksekKademe,
          tahtaKademeleri: [...new Set((tahta?.paralar ?? []).filter((p) => p[8] === 0 && p[10] === '').map((p) => p[7]))],
          oynadi: sayi(k.toplam) > 0 || sayi(k.dokulen) > 0 || gorev.ist.birakilan > 0,
          tozVar: toz > 0 || gorev.ist.tozToplam > 0,
        });
  const patlama = (k.patlama && typeof k.patlama === 'object' ? k.patlama : {}) as Record<string, unknown>;
  return {
    surum: 5,
    bakiye: sayi(k.bakiye),
    toplam: Math.max(sayi(k.toplam), sayi(k.bakiye)),
    toz,
    dokulen: Math.floor(sayi(k.dokulen)),
    stok: Math.floor(sayi(k.stok, 0, 10000)),
    seviyeler,
    zaman: sayi(k.zaman),
    ayarlar: { sesKapali: ayar.sesKapali === true },
    gorev,
    tahta,
    album,
    patlama: { dolum: Math.floor(sayi(patlama.dolum, 0, 10000)) },
  };
}

export interface KayitSecimi {
  /** Okunabilen kopyaların en yenisi (zaman alanına göre); yoksa null. */
  kayit: Kayit | null;
  /** Kopyalardan biri bu kodun bilmediği bir sürümse true: oyun açılır ama kaydetmez. */
  saltOkunur: boolean;
}

/** Aynı kaydın kopyaları (IndexedDB, localStorage) arasından en yenisini seçer. */
export function kayitSec(hamlar: unknown[]): KayitSecimi {
  let kayit: Kayit | null = null;
  let saltOkunur = false;
  for (const ham of hamlar) {
    if (gelecekSurumMu(ham)) saltOkunur = true;
    const k = kayitGecir(ham);
    if (k && (!kayit || k.zaman > kayit.zaman)) kayit = k;
  }
  return { kayit, saltOkunur };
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
/**
 * Sürüm 3'ten beri kayıt yeni anahtarlarda durur. 0.2.0 (kayıt sürümü 1) ve tur 1 yapısı (sürüm 2) gelecek sürüm
 * korumasından yoksundur: açık kalmış eski bir sekme yeni kaydı okuyamayınca yeni oyun başlatıp üzerine yazardı.
 * Yeni anahtarları göremedikleri için artık yalnızca eski anahtarlara yazabilirler.
 */
const ANAHTAR = 'oyun';
const YEDEK_ANAHTAR = 'glif.oyun';
/** Sürüm 1–2 anahtarları: yalnızca okunur (yeni anahtarlarda kayıt yoksa geçiş için). */
const ESKI_ANAHTAR = 'ana';
const ESKI_YEDEK_ANAHTAR = 'glif.kayit';

type Yerel = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * IndexedDB + localStorage. Yazarken önce localStorage'a EŞZAMANLI yazar (sayfa kapanırken de tamamlanır), sonra
 * IndexedDB'ye. Okurken iki kopyadan daha yeni olanı (zaman) alır. Hata oyunu durdurmaz.
 * Kayıt, bu kodun bilmediği daha yeni bir sürümse depo salt okunur olur ve bir daha yazmaz.
 */
export class KayitDeposu {
  private db: Promise<IDBDatabase | null> | null = null;
  /** true iken yaz() hiçbir şey yazmaz (daha yeni bir oyun sürümünün kaydı var). */
  saltOkunur = false;
  private readonly idb: IDBFactory | null;
  private readonly yerel: Yerel | null;

  constructor(arka: { idb?: IDBFactory | null; yerel?: Yerel | null } = {}) {
    this.idb = arka.idb !== undefined ? arka.idb : typeof indexedDB === 'undefined' ? null : indexedDB;
    let yerel: Yerel | null = null;
    try {
      yerel = arka.yerel !== undefined ? arka.yerel : typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      yerel = null; // bazı tarayıcılarda localStorage erişimi hata atar
    }
    this.yerel = yerel;
  }

  private ac(): Promise<IDBDatabase | null> {
    if (this.db) return this.db;
    this.db = new Promise((coz) => {
      try {
        if (!this.idb) return coz(null);
        const istek = this.idb.open(DB_ADI, 1);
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

  private idbOku(db: IDBDatabase | null, anahtar: string): Promise<unknown> {
    if (!db) return Promise.resolve(null);
    return new Promise((coz) => {
      try {
        const is = db.transaction(DEPO, 'readonly').objectStore(DEPO).get(anahtar);
        is.onsuccess = () => coz(is.result ?? null);
        is.onerror = () => coz(null);
      } catch {
        coz(null);
      }
    });
  }

  private yerelOku(anahtar: string): unknown {
    try {
      const m = this.yerel?.getItem(anahtar);
      return m ? JSON.parse(m) : null;
    } catch {
      return null;
    }
  }

  /** localStorage'daki kaydı başka bir sekmedeki daha yeni oyun sürümü yazmış mı? (JSON çözmeden, ucuz) */
  private gelecekKayitYazilmis(): boolean {
    try {
      const m = this.yerel?.getItem(YEDEK_ANAHTAR);
      const s = m ? /"surum":(\d+)/.exec(m) : null;
      return !!s && Number(s[1]) > KAYIT_SURUMU;
    } catch {
      return false;
    }
  }

  private saltOkunurYap(): void {
    if (!this.saltOkunur) console.warn('[kayit] Kayıt daha yeni bir oyun sürümüne ait; bu sekme kaydetmeyecek.');
    this.saltOkunur = true;
  }

  async oku(): Promise<Kayit | null> {
    const db = await this.ac();
    let secim = kayitSec([await this.idbOku(db, ANAHTAR), this.yerelOku(YEDEK_ANAHTAR)]);
    if (!secim.kayit && !secim.saltOkunur) secim = kayitSec([await this.idbOku(db, ESKI_ANAHTAR), this.yerelOku(ESKI_YEDEK_ANAHTAR)]);
    if (secim.saltOkunur) this.saltOkunurYap();
    return secim.kayit;
  }

  /**
   * Önce localStorage (eşzamanlı, bu çağrı dönmeden biter), sonra IndexedDB (eşzamansız).
   * pagehide/visibilitychange'de çağrılınca sayfa kapansa bile localStorage kopyası kalır.
   */
  yaz(k: Kayit): Promise<void> {
    if (this.saltOkunur) return Promise.resolve();
    if (this.gelecekKayitYazilmis()) {
      this.saltOkunurYap();
      return Promise.resolve();
    }
    try {
      this.yerel?.setItem(YEDEK_ANAHTAR, JSON.stringify(k));
    } catch {
      /* gizli sekme ya da kota: yalnızca IndexedDB */
    }
    return this.ac().then(
      (db) =>
        new Promise<void>((coz) => {
          if (!db) return coz();
          try {
            const tx = db.transaction(DEPO, 'readwrite');
            tx.objectStore(DEPO).put(k, ANAHTAR);
            tx.oncomplete = () => coz();
            tx.onerror = () => coz();
            tx.onabort = () => coz();
          } catch {
            coz();
          }
        }),
    );
  }
}
