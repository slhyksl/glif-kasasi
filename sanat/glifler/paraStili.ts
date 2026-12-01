// Ajan 24 — Para ve Glif Sanatçısı. Para görünüm stili: kademe başına malzeme, renk ve süs düzeni.
// Renkler ve süs sayıları tasarim/glifler.json → kademeler[].gorunum alanından gelir; burada yalnızca
// malzeme ön ayarları (pürüz/metalik), varsayılanlar ve test edilebilir yardımcılar vardır.
// İlke: kademeler ışıkla değil biçimle ayrılır. Işıma (emissive) düşük tutulur.

/** İç alanın malzemesi. `metal`: tek parça metal (1–3). Diğerleri: halka metal + ortada taş/kristal. */
export type IcMalzeme = 'metal' | 'yesim' | 'tas' | 'obsidyen' | 'kristal' | 'prizma';

export interface ParaGorunum {
  /** Malzeme adı (önizleme ve testler için). */
  ad: string;
  /** Dış halka (kenar) metali. */
  kenarRengi: string;
  /** İç alanın ana rengi. */
  icRengi: string;
  /** İç alanın açık tonu (taş parıltısı, damar, faset). */
  icRengi2: string;
  ic: IcMalzeme;
  /** Yan kenardaki tırtık (diş) sayısı; 0 = düz kenar, iki ince oluk. */
  tirtik: number;
  /** Yan kenarda iç renkte bant sayısı (0–2). */
  bant: number;
  /** Yüzdeki boncuk halkasının tane sayısı (0 = yok). */
  boncuk: number;
  /** Halkaya kakılmış küçük taş sayısı. */
  kakma: number;
  /** Merkez glifin çevresindeki küçük glif parçası sayısı. */
  susleme: number;
  /** Dış hattaki fisto (dilim) sayısı; 0 = düz daire. */
  dilim: number;
}

export interface MalzemeAyari {
  puruz: number;
  metal: number;
}

/**
 * Kenar metali ön ayarları. Açık renkli metaller (gümüş, platin) biraz daha pürüzlü: parlak nokta yayılır,
 * kasa ışığına yakın ön sırada beyaza patlamaz.
 */
export function kenarMalzemesi(g: ParaGorunum): MalzemeAyari {
  if (g.ad === 'bakir') return { puruz: 0.44, metal: 0.9 };
  if (parlaklik(g.kenarRengi) > 0.6) return { puruz: 0.44, metal: 0.92 };
  return { puruz: 0.34, metal: 0.95 };
}

/** İç alan malzeme ön ayarları. Taşlar metal değildir: rengi ışık yansımasından değil kendi renginden gelir. */
export function icMalzemesi(g: ParaGorunum): MalzemeAyari {
  switch (g.ic) {
    case 'metal':
      return kenarMalzemesi(g);
    case 'yesim':
      return { puruz: 0.42, metal: 0.04 };
    case 'tas':
      return { puruz: 0.2, metal: 0.12 };
    case 'obsidyen':
      return { puruz: 0.14, metal: 0.25 };
    case 'kristal':
      return { puruz: 0.16, metal: 0.15 };
    case 'prizma':
      return { puruz: 0.22, metal: 0.45 };
  }
}

/** Kademe glifinin ışıma gücü. Eski düzeyin (0,58–1,30) altında kalır: en çok 0,55. */
export function isimaGucu(kademe: number): number {
  return Math.min(0.55, 0.3 + 0.025 * Math.max(1, kademe));
}

/** Güç paralarının ışıma nabzı (eskisi 0,75–1,65 idi). */
export const GUC_NABIZ = { taban: 0.62, genlik: 0.2, hiz: 5 } as const;

const ALTIN = '#e6b03a';
const PLATIN = '#bcc4d0';

/**
 * Varsayılan görünümler (glifler.json'da `gorunum` yoksa ya da eksikse). Sıra: kademe 1 → 10.
 * Halka metali taş kademelerinde altın/platin sırayla değişir, böylece komşular hem iç hem dış renkte ayrılır.
 */
export const VARSAYILAN_GORUNUMLER: readonly ParaGorunum[] = [
  { ad: 'bakir', kenarRengi: '#c96a3a', icRengi: '#b85d32', icRengi2: '#f0a070', ic: 'metal', tirtik: 0, bant: 0, boncuk: 0, kakma: 0, susleme: 0, dilim: 0 },
  { ad: 'gumus', kenarRengi: '#b4bcc8', icRengi: '#9ca6b4', icRengi2: '#dde4ee', ic: 'metal', tirtik: 36, bant: 0, boncuk: 0, kakma: 0, susleme: 0, dilim: 0 },
  { ad: 'altin', kenarRengi: '#f4b72e', icRengi: '#e3a420', icRengi2: '#ffe08a', ic: 'metal', tirtik: 48, bant: 0, boncuk: 24, kakma: 0, susleme: 0, dilim: 0 },
  { ad: 'yesim', kenarRengi: ALTIN, icRengi: '#1f9e62', icRengi2: '#7fe3b0', ic: 'yesim', tirtik: 48, bant: 1, boncuk: 24, kakma: 0, susleme: 4, dilim: 0 },
  { ad: 'yakut', kenarRengi: PLATIN, icRengi: '#c4102f', icRengi2: '#ff6a82', ic: 'tas', tirtik: 48, bant: 1, boncuk: 28, kakma: 0, susleme: 6, dilim: 0 },
  { ad: 'safir', kenarRengi: ALTIN, icRengi: '#1b4fd4', icRengi2: '#7aa8ff', ic: 'tas', tirtik: 56, bant: 1, boncuk: 28, kakma: 4, susleme: 4, dilim: 0 },
  { ad: 'ametist', kenarRengi: PLATIN, icRengi: '#7a2ee0', icRengi2: '#c79bff', ic: 'tas', tirtik: 56, bant: 2, boncuk: 32, kakma: 6, susleme: 6, dilim: 0 },
  { ad: 'obsidyen', kenarRengi: ALTIN, icRengi: '#15121c', icRengi2: '#5a4680', ic: 'obsidyen', tirtik: 64, bant: 2, boncuk: 32, kakma: 8, susleme: 8, dilim: 12 },
  { ad: 'akuamarin', kenarRengi: PLATIN, icRengi: '#13b5ad', icRengi2: '#9ef9ee', ic: 'kristal', tirtik: 64, bant: 2, boncuk: 36, kakma: 8, susleme: 8, dilim: 14 },
  { ad: 'prizma', kenarRengi: ALTIN, icRengi: '#c060e0', icRengi2: '#ffffff', ic: 'prizma', tirtik: 72, bant: 2, boncuk: 40, kakma: 10, susleme: 10, dilim: 16 },
];

const IC_TURLERI: readonly IcMalzeme[] = ['metal', 'yesim', 'tas', 'obsidyen', 'kristal', 'prizma'];
const HEX = /^#[0-9a-f]{6}$/i;

/** JSON'daki (kısmi) görünümü varsayılanla birleştirir; geçersiz alanlar varsayılana döner. */
export function gorunumCoz(kademe: number, ham?: Partial<ParaGorunum> | null): ParaGorunum {
  const v = VARSAYILAN_GORUNUMLER[Math.min(Math.max(kademe, 1), VARSAYILAN_GORUNUMLER.length) - 1];
  if (!ham) return { ...v };
  const renk = (x: unknown, d: string) => (typeof x === 'string' && HEX.test(x) ? x : d);
  const sayi = (x: unknown, d: number, en: number) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(Math.round(x), en) : d);
  return {
    ad: typeof ham.ad === 'string' && ham.ad ? ham.ad : v.ad,
    kenarRengi: renk(ham.kenarRengi, v.kenarRengi),
    icRengi: renk(ham.icRengi, v.icRengi),
    icRengi2: renk(ham.icRengi2, v.icRengi2),
    ic: ham.ic && IC_TURLERI.includes(ham.ic) ? ham.ic : v.ic,
    tirtik: sayi(ham.tirtik, v.tirtik, 128),
    bant: sayi(ham.bant, v.bant, 2),
    boncuk: sayi(ham.boncuk, v.boncuk, 64),
    kakma: sayi(ham.kakma, v.kakma, 16),
    susleme: sayi(ham.susleme, v.susleme, 16),
    dilim: sayi(ham.dilim, v.dilim, 32),
  };
}

/** Süs karmaşıklığı puanı: kademe yükseldikçe kesin artmalı (testte denetlenir). */
export function karmasiklik(g: ParaGorunum): number {
  const icPuan = { metal: 0, yesim: 10, tas: 12, obsidyen: 16, kristal: 18, prizma: 20 }[g.ic];
  return icPuan + g.tirtik / 12 + g.bant * 2 + g.boncuk / 8 + g.kakma * 1.5 + g.susleme + (g.dilim > 0 ? 6 + g.dilim / 4 : 0);
}

// ---- Renk yardımcıları (saf işlevler; testlerde de kullanılır) ----

export function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbHex(r: number, g: number, b: number): string {
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${k(r)}${k(g)}${k(b)}`;
}

/** İki rengi karıştırır (w = 0 → a, 1 → b). */
export function karistir(a: string, b: string, w: number): string {
  const x = hexRgb(a);
  const y = hexRgb(b);
  return rgbHex(x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w);
}

/** Rengi açar (w > 0, beyaza doğru) ya da koyulaştırır (w < 0, siyaha doğru). */
export function ton(h: string, w: number): string {
  return w >= 0 ? karistir(h, '#ffffff', w) : karistir(h, '#000000', -w);
}

/** Algısal parlaklık (sRGB luma, 0–1). */
export function parlaklik(h: string): number {
  const [r, g, b] = hexRgb(h);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Albedo tavanı: metal yüzlerde renk beyaza yaklaşmasın (parlaklık en çok `enFazla`, ton korunur). */
export const ALBEDO_TAVANI = 0.7;
export function tavan(h: string, enFazla = ALBEDO_TAVANI): string {
  const l = parlaklik(h);
  if (l <= enFazla) return h;
  const [r, g, b] = hexRgb(h);
  const k = enFazla / l;
  return rgbHex(r * k, g * k, b * k);
}

/** sRGB → CIELAB (D65). */
export function lab(h: string): [number, number, number] {
  const [r8, g8, b8] = hexRgb(h);
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const r = f(r8);
  const g = f(g8);
  const b = f(b8);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
}

/** CIE76 renk farkı. */
export function renkFarki(a: string, b: string): number {
  const p = lab(a);
  const q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Uzaktan bakınca göze gelen ortalama renk: iç alan yüzün yaklaşık %45'i (taş kademelerinde). */
export function gorunurRenk(g: ParaGorunum): string {
  return g.ic === 'metal' ? karistir(g.kenarRengi, g.icRengi, 0.5) : karistir(g.kenarRengi, g.icRengi, 0.45);
}
