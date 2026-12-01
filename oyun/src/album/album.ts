// Ajan 07 (+14) — Glif Albümü: 6 aile × 10 kademe yuva, aile mühürleri, cila ve tek seferlik tamamlama ödülleri.
// Saf mantık (DOM yok). Veri: tasarim/album.json + tasarim/glifler.json → aileler[].acilma. Rastgelelik yok.
import albumJson from '../../../tasarim/album.json';
import gliflerJson from '../../../tasarim/glifler.json';

export interface AileAcilma {
  /** Mührün açılabilmesi için gereken ömür boyu toplam kazanç. */
  toplamKazanc: number;
  /** Mühür bedeli (glif tozu). */
  toz: number;
  /** Açıkken bırakılan paralardaki payı (ağırlık). */
  karisimAgirligi: number;
}

export interface AlbumVerisi {
  kesifTozu: number[];
  satir: { toz: number[]; paraKatsayisi: number };
  sutun: { toz: number; degerBonusu: number };
  cila: { tozTaban: number; tozCarpan: number; degerBonusu: number };
  aileler: AileAcilma[];
  /** Kademe değerleri (satır para ödülü için). */
  kademeDegeri: number[];
}

type GlifJson = { aileler: { acilma?: Partial<AileAcilma> }[]; kademeler: { deger: number }[] };

export const ALBUM: AlbumVerisi = {
  ...(albumJson as Omit<AlbumVerisi, 'aileler' | 'kademeDegeri'>),
  aileler: (gliflerJson as GlifJson).aileler.map((a, i) => ({
    toplamKazanc: a.acilma?.toplamKazanc ?? 0,
    toz: a.acilma?.toz ?? 0,
    karisimAgirligi: a.acilma?.karisimAgirligi ?? 1,
    ...(i === 0 ? { toplamKazanc: 0, toz: 0 } : {}),
  })),
  kademeDegeri: (gliflerJson as GlifJson).kademeler.map((k) => k.deger),
};

/** Tek seferlik bilgi bildirimleri (test raporu tur 3, madde 6). */
export type IpucuTuru = 'yukseltici' | 'toz';
const IPUCLARI: IpucuTuru[] = ['yukseltici', 'toz'];

/** Kayıt şekli (kayıt sürüm 4, `album` alanı). Maskeler: aile başına bit (kademe k → 1 << (k-1)). */
export interface AlbumKaydi {
  /** Açık aile sayısı (1..aile sayısı); aileler sırayla açılır. */
  acik: number;
  kesif: number[];
  cila: number[];
  ipucu: IpucuTuru[];
}

/** Bir yuvanın keşfi: verilen ödüller ve tamamlanan satır/sütun. */
export interface KesifSonucu {
  aile: number;
  kademe: number;
  /** Keşif tozu (+ satır/sütun tozu). */
  toz: number;
  /** Satır para ödülü (ham; Para Değeri çarpanı Oturum'da uygulanır). */
  para: number;
  /** Tamamlanan kademe satırı (yoksa null). */
  satir: number | null;
  /** Tamamlanan aile sütunu (yoksa null). */
  sutun: number | null;
}

const sayi = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const bitSay = (m: number): number => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
};

export function bosAlbumKaydi(veri: AlbumVerisi = ALBUM): AlbumKaydi {
  const n = veri.aileler.length;
  return { acik: 1, kesif: new Array<number>(n).fill(0), cila: new Array<number>(n).fill(0), ipucu: [] };
}

/** Ham veriyi doğrular; bozuk alanlar varsayılana döner (ilerleme silinmez, yalnızca geçersiz bitler atılır). */
export function albumKaydiTemizle(ham: unknown, veri: AlbumVerisi = ALBUM): AlbumKaydi {
  const k = bosAlbumKaydi(veri);
  if (!ham || typeof ham !== 'object') return k;
  const h = ham as Record<string, unknown>;
  const n = veri.aileler.length;
  const tum = (1 << veri.kademeDegeri.length) - 1;
  k.acik = Math.min(n, Math.max(1, sayi(h.acik)));
  const kesif = Array.isArray(h.kesif) ? h.kesif : [];
  const cila = Array.isArray(h.cila) ? h.cila : [];
  for (let a = 0; a < n; a++) {
    k.kesif[a] = sayi(kesif[a]) & tum;
    k.cila[a] = sayi(cila[a]) & k.kesif[a];
  }
  k.ipucu = Array.isArray(h.ipucu) ? IPUCLARI.filter((i) => (h.ipucu as unknown[]).includes(i)) : [];
  return k;
}

/**
 * Kayıt sürüm 3 → 4 göçü. Eski oyuncu yalnızca 0. aileyi oynadı. Kademe rekoru R ise 1..R kademelerinin hepsi
 * oluşmuştur (R'ye yalnızca üç R-1 birleşerek ulaşılır; 2. kademe yükseltici kapıdan, 1. kademe bırakmadan gelir),
 * bu yüzden 0. ailenin 1..R yuvaları keşfedilmiş sayılır. Tahtada duran paraların kademeleri de oluşmuş paralardır.
 * Geçmiş için ödül verilmez (aile tamamlandıysa kalıcı bonus durumdan hesaplandığı için yine işler).
 */
export function albumGoc(
  g: { enYuksekKademe: number; tahtaKademeleri: number[]; oynadi: boolean; tozVar: boolean },
  veri: AlbumVerisi = ALBUM,
): AlbumKaydi {
  const k = bosAlbumKaydi(veri);
  const kd = veri.kademeDegeri.length;
  let r = Math.min(kd, sayi(g.enYuksekKademe));
  if (g.oynadi) r = Math.max(r, 1);
  let maske = r > 0 ? (1 << r) - 1 : 0;
  for (const t of g.tahtaKademeleri) if (t >= 1 && t <= kd) maske |= 1 << (t - 1);
  k.kesif[0] = maske;
  // 2. kademe yalnızca yükseltici kapıdan doğar: rekor ≥ 2 ise oyuncu o kapıyı görmüştür
  if (r >= 2) k.ipucu.push('yukseltici');
  if (g.tozVar) k.ipucu.push('toz');
  return k;
}

export class Album {
  durum: AlbumKaydi;
  /** Ağırlıklı sıra (smooth weighted round-robin) sayaçları; kaydedilmez. */
  private sira: number[];

  constructor(readonly veri: AlbumVerisi = ALBUM) {
    this.durum = bosAlbumKaydi(veri);
    this.sira = new Array<number>(veri.aileler.length).fill(0);
  }

  get aileSayisi(): number {
    return this.veri.aileler.length;
  }

  get kademeSayisi(): number {
    return this.veri.kademeDegeri.length;
  }

  get toplamYuva(): number {
    return this.aileSayisi * this.kademeSayisi;
  }

  private get tumMaske(): number {
    return (1 << this.kademeSayisi) - 1;
  }

  yukle(k: AlbumKaydi): void {
    this.durum = albumKaydiTemizle(k, this.veri);
    this.sira.fill(0);
  }

  kayit(): AlbumKaydi {
    return { acik: this.durum.acik, kesif: [...this.durum.kesif], cila: [...this.durum.cila], ipucu: [...this.durum.ipucu] };
  }

  acikMi(aile: number): boolean {
    return aile >= 0 && aile < this.durum.acik;
  }

  kesfedildiMi(aile: number, kademe: number): boolean {
    return (this.durum.kesif[aile] & (1 << (kademe - 1))) !== 0;
  }

  ciliMi(aile: number, kademe: number): boolean {
    return (this.durum.cila[aile] & (1 << (kademe - 1))) !== 0;
  }

  kesifSayisi(): number {
    return this.durum.kesif.reduce((t, m) => t + bitSay(m), 0);
  }

  cilaSayisi(): number {
    return this.durum.cila.reduce((t, m) => t + bitSay(m), 0);
  }

  sutunTamamMi(aile: number): boolean {
    return this.durum.kesif[aile] === this.tumMaske;
  }

  satirTamamMi(kademe: number): boolean {
    const b = 1 << (kademe - 1);
    return this.durum.kesif.every((m) => (m & b) !== 0);
  }

  tamamAileSayisi(): number {
    let n = 0;
    for (let a = 0; a < this.aileSayisi; a++) if (this.sutunTamamMi(a)) n++;
    return n;
  }

  /** Kalıcı albüm bonusu (0.13 = +%13): tamamlanan aileler + cilalı yuvalar. Tüm paralara uygulanır. */
  degerBonusu(): number {
    return this.tamamAileSayisi() * this.veri.sutun.degerBonusu + this.cilaSayisi() * this.veri.cila.degerBonusu;
  }

  /** Bırakılan bir paranın ailesi: açık aileler arasında ağırlıklı sıra (rastgele değil, oran önceden belli). */
  aileSec(): number {
    const n = this.durum.acik;
    if (n <= 1) return 0;
    let toplam = 0;
    let en = 0;
    for (let a = 0; a < n; a++) {
      const w = Math.max(0, this.veri.aileler[a].karisimAgirligi);
      toplam += w;
      this.sira[a] += w;
      if (this.sira[a] > this.sira[en]) en = a;
    }
    this.sira[en] -= toplam;
    return en;
  }

  /** Açık bir ailenin bırakılan paralardaki payı (0..1). */
  karisimPayi(aile: number): number {
    if (!this.acikMi(aile)) return 0;
    let toplam = 0;
    for (let a = 0; a < this.durum.acik; a++) toplam += Math.max(0, this.veri.aileler[a].karisimAgirligi);
    return toplam > 0 ? Math.max(0, this.veri.aileler[aile].karisimAgirligi) / toplam : 0;
  }

  /**
   * Bir aile-kademe parası oluştu. İlk kezse yuva keşfedilir ve ödüller hesaplanır (satır/sütun ödülü bit ilk kez
   * dolduğu anda bir kez verilir — bit bir daha sıfırlanmadığı için ödül tekrar edemez). Değilse null.
   */
  kesfet(aile: number, kademe: number): KesifSonucu | null {
    if (!Number.isInteger(aile) || !Number.isInteger(kademe)) return null;
    if (!this.acikMi(aile) || kademe < 1 || kademe > this.kademeSayisi) return null;
    if (this.kesfedildiMi(aile, kademe)) return null;
    this.durum.kesif[aile] |= 1 << (kademe - 1);
    const s: KesifSonucu = { aile, kademe, toz: this.veri.kesifTozu[kademe - 1] ?? 0, para: 0, satir: null, sutun: null };
    if (this.satirTamamMi(kademe)) {
      s.satir = kademe;
      s.toz += this.veri.satir.toz[kademe - 1] ?? 0;
      s.para += (this.veri.kademeDegeri[kademe - 1] ?? 0) * this.veri.satir.paraKatsayisi;
    }
    if (this.sutunTamamMi(aile)) {
      s.sutun = aile;
      s.toz += this.veri.sutun.toz;
    }
    return s;
  }

  /** Sıradaki kapalı aile (yoksa null). */
  siradakiMuhur(): number | null {
    return this.durum.acik < this.aileSayisi ? this.durum.acik : null;
  }

  /** Mühür durumu: 'acik' | 'sira' (önce önceki aile) | 'esik' (kazanç yetmiyor) | 'toz' (toz yetmiyor) | 'hazir'. */
  muhurDurumu(aile: number, toplamKazanc: number, toz: number): 'acik' | 'sira' | 'esik' | 'toz' | 'hazir' {
    if (this.acikMi(aile)) return 'acik';
    if (aile !== this.siradakiMuhur()) return 'sira';
    const a = this.veri.aileler[aile];
    if (toplamKazanc < a.toplamKazanc) return 'esik';
    if (toz < a.toz) return 'toz';
    return 'hazir';
  }

  /** Mührü açar; tozu kasadan düşer. */
  muhurAc(aile: number, toplamKazanc: number, kasa: { toz: number; tozHarca(m: number): boolean }): boolean {
    if (this.muhurDurumu(aile, toplamKazanc, kasa.toz) !== 'hazir') return false;
    if (!kasa.tozHarca(this.veri.aileler[aile].toz)) return false;
    this.durum.acik = aile + 1;
    this.sira.fill(0);
    return true;
  }

  /** Bir yuvanın cila bedeli (◆). */
  cilaBedeli(kademe: number): number {
    const c = this.veri.cila;
    return Math.floor(c.tozTaban * Math.pow(c.tozCarpan, kademe - 1));
  }

  cilalanabilirMi(aile: number, kademe: number): boolean {
    return this.acikMi(aile) && this.kesfedildiMi(aile, kademe) && !this.ciliMi(aile, kademe);
  }

  /** Keşfedilmiş yuvayı cilalar (kalıcı küçük değer bonusu); tozu kasadan düşer. */
  cilala(aile: number, kademe: number, kasa: { toz: number; tozHarca(m: number): boolean }): boolean {
    if (!this.cilalanabilirMi(aile, kademe)) return false;
    if (!kasa.tozHarca(this.cilaBedeli(kademe))) return false;
    this.durum.cila[aile] |= 1 << (kademe - 1);
    return true;
  }

  ipucuGosterildiMi(tur: IpucuTuru): boolean {
    return this.durum.ipucu.includes(tur);
  }

  /** İpucu ilk kez gösterilecekse true döner ve işaretler. */
  ipucuIsaretle(tur: IpucuTuru): boolean {
    if (this.ipucuGosterildiMi(tur)) return false;
    this.durum.ipucu.push(tur);
    return true;
  }
}

/** Albüm sekmesinin göstereceği veri (DOM'suz; adlar/renkler görünümde çözülür). */
export interface AlbumPanelVerisi {
  aileler: {
    acik: boolean;
    kesif: number;
    cila: number;
    tamam: boolean;
    muhur: ReturnType<Album['muhurDurumu']>;
    esik: number;
    muhurTozu: number;
    /** Açılınca (ya da açıkken) bırakılan paralardaki payın tersi: "her n paradan biri". */
    birde: number;
  }[];
  kademeSayisi: number;
  satirTamam: boolean[];
  kesifSayisi: number;
  toplamYuva: number;
  /** Kalıcı değer bonusu, yüzde. */
  bonusYuzde: number;
  toplamKazanc: number;
  toz: number;
  cilaBedeli: number[];
  cilaYuzde: number;
  sutunYuzde: number;
  sutunTozu: number;
  /** Açılmaya hazır mühür sayısı (sekme rozeti). */
  hazir: number;
}

export function albumPanelVerisi(a: Album, toplamKazanc: number, toz: number): AlbumPanelVerisi {
  const v = a.veri;
  const kd = a.kademeSayisi;
  const agirlik = (n: number) => v.aileler.slice(0, n).reduce((t, x) => t + Math.max(0, x.karisimAgirligi), 0);
  const aileler = v.aileler.map((x, i) => {
    const acikSayi = Math.max(a.durum.acik, i + 1);
    const w = Math.max(0, x.karisimAgirligi);
    return {
      acik: a.acikMi(i),
      kesif: a.durum.kesif[i],
      cila: a.durum.cila[i],
      tamam: a.sutunTamamMi(i),
      muhur: a.muhurDurumu(i, toplamKazanc, toz),
      esik: x.toplamKazanc,
      muhurTozu: x.toz,
      birde: w > 0 ? Math.round(agirlik(acikSayi) / w) : 0,
    };
  });
  const yuzde = (x: number) => Math.round(x * 1000) / 10;
  return {
    aileler,
    kademeSayisi: kd,
    satirTamam: Array.from({ length: kd }, (_, k) => a.satirTamamMi(k + 1)),
    kesifSayisi: a.kesifSayisi(),
    toplamYuva: a.toplamYuva,
    bonusYuzde: yuzde(a.degerBonusu()),
    toplamKazanc,
    toz,
    cilaBedeli: Array.from({ length: kd }, (_, k) => a.cilaBedeli(k + 1)),
    cilaYuzde: yuzde(v.cila.degerBonusu),
    sutunYuzde: yuzde(v.sutun.degerBonusu),
    sutunTozu: v.sutun.toz,
    hazir: aileler.filter((x) => x.muhur === 'hazir').length,
  };
}
