// Ajan 24 — Para ve Glif Sanatçısı. Para yüzü, kabartma (normal), malzeme (pürüz/metal), ışıma ve kenar dokularını
// çalışırken kodla üretir. Semboller tamamen uydurmadır: tohumdan üretilen düz çizgi + yay + nokta birleşimleri.
// Gerçek bir harfe, sayıya, dini ya da kültürel işarete benzememesi için yalnızca 3x3 ızgara üzerinde
// kırık çizgiler ve merkezde "göz" halkası kullanılır. Süslerde beş/altı köşeli yıldız kullanılmaz.
//
// Kademe dili (biçimle ayırma; ışık düşük):
//   1–3 tek parça metal (bakır → gümüş → altın), oyma glif; 2'de tırtıklı kenar, 3'te boncuk halkası.
//   4–10 halka metal (altın/platin sırayla) + ortada taş; glif halka metalinden kakma; kademe arttıkça
//   kenara kakma taşlar, glif parçaları, yan kenarda renkli bantlar; 8–10'da fistolu dış hat.
//   Güç paraları: altıgen gövde, çift halka, koyu mine zemin üstünde renkli simge.
import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { disHatCarpani, type DisHat } from './paraGeometri';
import { icMalzemesi, kenarMalzemesi, tavan, ton, type ParaGorunum } from './paraStili';

/**
 * Ajan 24'ün göz denetiminden geçmiş glif tohumları (önizleme ızgarasıyla bakıldı).
 * Çıkarılanlar: harfe/rakama benzeyenler (ör. 2, 11, 13, 17, 20), fazla seyrek olanlar (18, 32, 47)
 * ve bilinen bir simgeyi çağrıştıranlar (28: üçgen içinde göz).
 */
export const ONAYLI_TOHUMLAR = [8, 10, 12, 30, 40, 6, 24, 34, 44, 5, 14, 35, 3] as const;

export interface ParaDokulari {
  /** Renk (albedo), sRGB. */
  yuz: Texture;
  /** Kabartma normal haritası (yükseklikten türetilir). */
  normal: Texture;
  /** G = pürüz, B = metal (doğrusal). */
  malzeme: Texture;
  /** Işıma maskesi (yalnızca glif/simge çizgileri). */
  isima: Texture;
  /** Yan kenar (tam çevre). */
  kenar: Texture;
}

/** Doku boyutları: renk keskin kalsın diye 256; diğerleri 128 (telefonda para en çok ~100 cihaz pikseli). */
export const DOKU_BOYUTU = { yuz: 256, ayrinti: 128, kenarG: 256, kenarY: 32 } as const;

function tohumlu(tohum: number): () => number {
  let s = (tohum * 2654435761) >>> 0 || 7;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Glif çizgileri: 3x3 ızgara noktaları arasında 3–5 parçalık yol + süs. Normalleştirilmiş [-1,1]. */
export function glifYollari(tohum: number): { yollar: [number, number][][]; halka: boolean; noktalar: [number, number][] } {
  const r = tohumlu(tohum);
  const izgara: [number, number][] = [];
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) izgara.push([x * 0.5, y * 0.5]);
  const yollar: [number, number][][] = [];
  const yolSayisi = 1 + Math.floor(r() * 2);
  for (let k = 0; k < yolSayisi; k++) {
    let i = Math.floor(r() * 9);
    const yol: [number, number][] = [izgara[i]];
    const uzunluk = 3 + Math.floor(r() * 3);
    for (let n = 0; n < uzunluk; n++) {
      // komşu noktaya (çapraz dahil) ilerle
      const [cx, cy] = [i % 3, Math.floor(i / 3)];
      const adaylar: number[] = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if ((dx || dy) && nx >= 0 && nx < 3 && ny >= 0 && ny < 3) adaylar.push(ny * 3 + nx);
        }
      i = adaylar[Math.floor(r() * adaylar.length)];
      yol.push(izgara[i]);
    }
    yollar.push(yol);
  }
  const noktalar: [number, number][] = [];
  const noktaSayisi = Math.floor(r() * 3);
  for (let n = 0; n < noktaSayisi; n++) noktalar.push(izgara[Math.floor(r() * 9)]);
  return { yollar, halka: r() < 0.6, noktalar };
}

// ---------------------------------------------------------------------------------------------
// Tuval yardımcıları. Tüm yüz çizimleri "birim" koordinatta yapılır: (0,0) merkez, 1 = dokunun dış çemberi (Rmax).
// Açı a, tuvalde aşağıdan (+y) sağa (+x) doğru ölçülür: nokta = (r·sin a, r·cos a). Geometrinin UV'si ile aynıdır.

type Baglam = CanvasRenderingContext2D;

function tuval(gen: number, yuk = gen, okunur = false): [HTMLCanvasElement, Baglam] {
  const c = document.createElement('canvas');
  c.width = gen;
  c.height = yuk;
  const g = c.getContext('2d', okunur ? { willReadFrequently: true } : undefined);
  if (!g) throw new Error('2D tuval açılamadı');
  return [c, g];
}

function birimTuval(boyut: number, okunur = false): [HTMLCanvasElement, Baglam, number] {
  const [c, g] = tuval(boyut, boyut, okunur);
  const m = boyut / 2;
  g.setTransform(m, 0, 0, m, m, m);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  return [c, g, m];
}

function daire(g: Baglam, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

/** Dış hat yolunu çizer (olcek < 1: içe doğru küçültülmüş kopya). */
function hatYolu(g: Baglam, hat: DisHat, olcek: number): void {
  g.beginPath();
  const n = hat.kose > 0 ? hat.kose : hat.dilim > 0 ? hat.dilim * 8 : 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = disHatCarpani(hat, a) * olcek;
    const x = Math.sin(a) * r;
    const y = Math.cos(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function gri(v: number): string {
  const k = Math.round(Math.max(0, Math.min(255, v)));
  return `rgb(${k},${k},${k})`;
}

function orm(puruz: number, metal: number): string {
  const k = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(0,${k(puruz)},${k(metal)})`;
}

/** Glifi birim koordinatta çizer (stroke/fill stili çağırandan). */
function glifCiz(g: Baglam, tohum: number, olcek: number): void {
  const { yollar, halka, noktalar } = glifYollari(tohum);
  for (const yol of yollar) {
    g.beginPath();
    yol.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * olcek, y * olcek) : g.lineTo(x * olcek, y * olcek)));
    g.stroke();
  }
  if (halka) {
    daire(g, 0, 0, olcek * 0.22);
    g.stroke();
  }
  for (const [x, y] of noktalar) {
    daire(g, x * olcek, y * olcek, olcek * 0.07);
    g.fill();
  }
}

/** Yükseklik tuvalinden normal haritası üretir (3x3 bulanıklık + merkezi fark). */
function normalHaritasi(kaynak: HTMLCanvasElement, guc: number): HTMLCanvasElement {
  const n = kaynak.width;
  const kg = kaynak.getContext('2d', { willReadFrequently: true }) as Baglam;
  const veri = kg.getImageData(0, 0, n, n).data;
  const h0 = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) h0[i] = veri[i * 4] / 255;
  // ayrılabilir 3'lük kutu bulanıklığı: keskin basamaklar yumuşak pah olur
  const h1 = new Float32Array(n * n);
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const s = y * n;
      h1[s + x] = (h0[s + Math.max(x - 1, 0)] + h0[s + x] + h0[s + Math.min(x + 1, n - 1)]) / 3;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      h[y * n + x] = (h1[Math.max(y - 1, 0) * n + x] + h1[y * n + x] + h1[Math.min(y + 1, n - 1) * n + x]) / 3;
  const [c, g] = tuval(n);
  const cikti = g.createImageData(n, n);
  const d = cikti.data;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const sol = h[y * n + Math.max(x - 1, 0)];
      const sag = h[y * n + Math.min(x + 1, n - 1)];
      const ust = h[Math.max(y - 1, 0) * n + x];
      const alt = h[Math.min(y + 1, n - 1) * n + x];
      // u sağa, v yukarı (tuval y aşağı) → ny işareti ters
      const nx = -(sag - sol) * guc;
      const ny = (alt - ust) * guc;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * n + x) * 4;
      d[i] = ((nx / l) * 0.5 + 0.5) * 255;
      d[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      d[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  g.putImageData(cikti, 0, 0);
  return c;
}

function renkDokusu(c: HTMLCanvasElement): Texture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.minFilter = LinearMipmapLinearFilter;
  return t;
}

function veriDokusu(c: HTMLCanvasElement): Texture {
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  return t;
}

function kenarDokusu(c: HTMLCanvasElement): Texture {
  const t = renkDokusu(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------------------------------------
// Değer paraları

/** Yüz düzeni (birim yarıçap): dış halkanın iç kenarı, boncuk halkası, taş yuvası. */
export interface YuzDuzeni {
  halkaIc: number;
  boncukR: number;
  tasR: number;
  susR: number;
  glifOlcek: number;
  /** Kademe çentiklerinin halka üzerindeki yarıçapı (yüz kenarı pahtan önce ~0,945'te biter). */
  centikR: number;
}

export function yuzDuzeni(gor: ParaGorunum, hat: DisHat): YuzDuzeni {
  const halkaIc = hat.dilim > 0 ? 0.8 : 0.86;
  const tasli = gor.ic !== 'metal';
  return {
    halkaIc,
    boncukR: halkaIc - (tasli ? 0.055 : 0.07),
    tasR: 0.6,
    susR: tasli ? 0.695 : 0.66,
    glifOlcek: tasli ? 0.9 : 1.12,
    centikR: hat.dilim > 0 ? 0.85 : 0.903,
  };
}

/** Kakma taşları ve glif parçalarını aynı halkada eşit aralıkla dağıtır (Bresenham). */
export function halkaYerlesimi(kakma: number, susleme: number): ('kakma' | 'sus')[] {
  const t = kakma + susleme;
  const o: ('kakma' | 'sus')[] = [];
  for (let j = 0; j < t; j++) o.push(Math.floor(((j + 1) * kakma) / t) > Math.floor((j * kakma) / t) ? 'kakma' : 'sus');
  return o;
}

/**
 * Kademe işareti: dış halkada `adet` çentik, altta (tuvalde aşağı, kameraya yakın kenar) ortalanmış bir yay boyunca, beşerli gruplar
 * (7 = beş + iki). Para hangi açıyla dönerse dönsün sayılabilir; uzaktan yayın uzunluğu kademeyi söyler.
 */
export function centikAcilari(adet: number): number[] {
  const adim = 0.22;
  const grupArasi = 0.14;
  const o: number[] = [];
  for (let i = 0; i < adet; i++) o.push(i * adim + Math.floor(i / 5) * grupArasi);
  const orta = o.length ? (o[0] + o[o.length - 1]) / 2 : 0;
  return o.map((a) => a - orta);
}

function centikler(adet: number, r: number, ciz: (x: number, y: number) => void): void {
  for (const a of centikAcilari(adet)) ciz(Math.sin(a) * r, Math.cos(a) * r);
}

function prizmaRengi(t: number, isik = 58): string {
  return `hsl(${Math.round((t * 360) % 360)},85%,${isik}%)`;
}

/** Küçük glif parçası: dışa bakan kırık çizgi (tohuma göre iki biçimden biri). */
function susParcasi(g: Baglam, a: number, r: number, tur: number): void {
  const s = 0.045;
  const ox = Math.sin(a) * r;
  const oy = Math.cos(a) * r;
  // yerel eksenler: radyal (dışa) ve teğet
  const rx = Math.sin(a);
  const ry = Math.cos(a);
  const tx = Math.cos(a);
  const ty = -Math.sin(a);
  const p = (u: number, v: number): [number, number] => [ox + tx * u * s + rx * v * s, oy + ty * u * s + ry * v * s];
  g.beginPath();
  const yol: [number, number][] = tur % 2 === 0 ? [p(-1, -0.6), p(0, 0.7), p(1, -0.6)] : [p(-1, 0.6), p(-0.2, -0.6), p(0.4, 0.5), p(1, -0.3)];
  yol.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.stroke();
}

function halkaOgeleri(gor: ParaGorunum, d: YuzDuzeni, kakmaCiz: (x: number, y: number, i: number) => void, susCiz: (a: number, i: number) => void): void {
  const yer = halkaYerlesimi(gor.kakma, gor.susleme);
  const t = yer.length;
  let ki = 0;
  let si = 0;
  yer.forEach((tur, j) => {
    const a = (j / t) * Math.PI * 2 + Math.PI / Math.max(t, 1);
    if (tur === 'kakma') kakmaCiz(Math.sin(a) * d.susR, Math.cos(a) * d.susR, ki++);
    else susCiz(a, si++);
  });
}

function boncuklar(gor: ParaGorunum, d: YuzDuzeni, ciz: (x: number, y: number) => void): void {
  for (let i = 0; i < gor.boncuk; i++) {
    const a = (i / gor.boncuk) * Math.PI * 2;
    ciz(Math.sin(a) * d.boncukR, Math.cos(a) * d.boncukR);
  }
}

/** Taşın renk dolgusu (yuva içinde, kırpılmış). */
function tasRengi(g: Baglam, gor: ParaGorunum, r: number, tohum: number): void {
  const isikX = -0.22 * r;
  const isikY = -0.28 * r;
  if (gor.ic === 'prizma') {
    const n = 36;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, (i / n) * Math.PI * 2 - 0.01, ((i + 1) / n) * Math.PI * 2 + 0.01);
      g.closePath();
      g.fillStyle = prizmaRengi(i / n);
      g.fill();
    }
    const ort = g.createRadialGradient(isikX, isikY, 0, 0, 0, r);
    ort.addColorStop(0, 'rgba(255,255,255,0.55)');
    ort.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    ort.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = ort;
    daire(g, 0, 0, r);
    g.fill();
  } else {
    const gr = g.createRadialGradient(isikX, isikY, r * 0.05, 0, 0, r);
    if (gor.ic === 'obsidyen') {
      gr.addColorStop(0, gor.icRengi2);
      gr.addColorStop(0.35, gor.icRengi);
      gr.addColorStop(1, '#050408');
    } else if (gor.ic === 'yesim') {
      gr.addColorStop(0, ton(gor.icRengi, 0.25));
      gr.addColorStop(0.55, gor.icRengi);
      gr.addColorStop(1, ton(gor.icRengi, -0.4));
    } else {
      gr.addColorStop(0, gor.icRengi2);
      gr.addColorStop(0.42, gor.icRengi);
      gr.addColorStop(1, ton(gor.icRengi, -0.5));
    }
    g.fillStyle = gr;
    daire(g, 0, 0, r);
    g.fill();
  }
  if (gor.ic === 'yesim') {
    // taş damarları
    const rr = tohumlu(tohum + 101);
    for (let k = 0; k < 7; k++) {
      g.strokeStyle = k % 3 === 0 ? ton(gor.icRengi, -0.45) : gor.icRengi2;
      g.globalAlpha = 0.28;
      g.lineWidth = 0.015 + rr() * 0.03;
      g.beginPath();
      const a = rr() * Math.PI * 2;
      g.moveTo(Math.sin(a) * r, Math.cos(a) * r);
      g.bezierCurveTo((rr() - 0.5) * r * 1.6, (rr() - 0.5) * r * 1.6, (rr() - 0.5) * r * 1.6, (rr() - 0.5) * r * 1.6, Math.sin(a + 2.4) * r, Math.cos(a + 2.4) * r);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (gor.ic === 'tas' || gor.ic === 'kristal' || gor.ic === 'prizma') {
    // faset kesimi: iç sekizgen (tabla) + dış dilimler, açık/koyu sırayla
    const n = gor.ic === 'kristal' ? 12 : 8;
    const ic = r * (gor.ic === 'kristal' ? 0.42 : 0.48);
    const k = (i: number, rr: number): [number, number] => [Math.sin((i / n) * Math.PI * 2) * rr, Math.cos((i / n) * Math.PI * 2) * rr];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = k(i, ic);
      const [bx, by] = k(i + 1, ic);
      const [cx, cy] = k(i + 1, r);
      const [dx, dy] = k(i, r);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.lineTo(cx, cy);
      g.lineTo(dx, dy);
      g.closePath();
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.16)';
      g.fill();
    }
    g.strokeStyle = gor.ic === 'prizma' ? 'rgba(255,255,255,0.35)' : ton(gor.icRengi2, 0.2);
    g.globalAlpha = gor.ic === 'prizma' ? 1 : 0.4;
    g.lineWidth = 0.012;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = k(i, ic);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let i = 0; i < n; i++) {
      const [x1, y1] = k(i, ic);
      const [x2, y2] = k(i, r);
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  if (gor.ic === 'obsidyen') {
    // yan ışıltı şeridi (koyu taşta cam hissi)
    const s = g.createLinearGradient(-r, -r, r, r);
    s.addColorStop(0.25, 'rgba(160,130,255,0)');
    s.addColorStop(0.4, 'rgba(160,130,255,0.16)');
    s.addColorStop(0.55, 'rgba(160,130,255,0)');
    g.fillStyle = s;
    daire(g, 0, 0, r);
    g.fill();
  }
  // küçük parıltı (yansıma lekesi), taşın "camsı" olduğunu söyler
  if (gor.ic !== 'yesim') {
    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.beginPath();
    g.ellipse(isikX * 1.1, isikY * 1.1, r * 0.16, r * 0.07, -0.6, 0, Math.PI * 2);
    g.fill();
  }
}

/** Obsidyen kakma: merkezden dışa ince altın ışınlar. */
function obsidyenIsinlari(g: Baglam, r: number, n = 8): void {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    g.moveTo(Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62);
    g.lineTo(Math.sin(a) * r * 0.93, Math.cos(a) * r * 0.93);
  }
  g.stroke();
}

function kakmaRengi(gor: ParaGorunum, i: number): string {
  return gor.ic === 'prizma' ? prizmaRengi(i / Math.max(1, gor.kakma)) : gor.ic === 'obsidyen' ? '#2a2236' : gor.icRengi;
}

/** Renk (albedo) katmanı. */
function yuzRengiCiz(g: Baglam, gor: ParaGorunum, hat: DisHat, tohum: number, isaret: number): void {
  const d = yuzDuzeni(gor, hat);
  const k = gor.kenarRengi;
  const tasli = gor.ic !== 'metal';
  // metal tonları: açık uçlar tavanla sınırlı (gümüş/platin/altın beyaza patlamasın)
  const m = (w: number) => tavan(ton(k, w));
  g.fillStyle = ton(k, -0.3);
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  // dış halka: sol üstten ışık alan metal
  const hg = g.createLinearGradient(-0.9, -0.9, 0.9, 0.9);
  hg.addColorStop(0, m(0.28));
  hg.addColorStop(0.5, m(0));
  hg.addColorStop(1, ton(k, -0.28));
  g.fillStyle = hg;
  hatYolu(g, hat, 1);
  g.fill();
  if (hat.dilim > 0) {
    // fisto: ikinci ince iç hat (kademe 8–10'un imzası)
    g.strokeStyle = ton(k, -0.4);
    g.lineWidth = 0.02;
    hatYolu(g, hat, 0.93);
    g.stroke();
  }
  // iç alan
  const ag = g.createRadialGradient(-0.25, -0.3, 0.05, 0, 0, d.halkaIc);
  const alanRengi = tasli ? ton(k, -0.06) : gor.icRengi;
  ag.addColorStop(0, tavan(ton(alanRengi, 0.16)));
  ag.addColorStop(0.6, tavan(alanRengi));
  ag.addColorStop(1, ton(alanRengi, -0.18));
  g.fillStyle = ag;
  daire(g, 0, 0, d.halkaIc);
  g.fill();
  // halka iç kenarı: koyu oluk + ince parlak çizgi
  g.strokeStyle = ton(k, -0.5);
  g.lineWidth = 0.03;
  daire(g, 0, 0, d.halkaIc);
  g.stroke();
  g.strokeStyle = m(0.35);
  g.lineWidth = 0.01;
  daire(g, 0, 0, d.halkaIc - 0.025);
  g.stroke();
  // kademe çentikleri: koyu oyuk + alt kenarda ince parıltı
  centikler(isaret, d.centikR, (x, y) => {
    g.fillStyle = m(0.3);
    daire(g, x + 0.006, y + 0.008, 0.039);
    g.fill();
    g.fillStyle = ton(k, -0.7);
    daire(g, x, y, 0.035);
    g.fill();
  });
  if (!tasli) {
    // torna izleri: metal paralarda ince eş merkezli halkalar
    for (let i = 1; i <= 7; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      g.lineWidth = 0.02;
      daire(g, 0, 0, (d.halkaIc - 0.06) * (i / 7.5));
      g.stroke();
    }
  } else if (gor.bant > 0) {
    // taşlı kademelerde halka bandını ikiye bölen ince çizgi
    g.strokeStyle = ton(k, -0.35);
    g.lineWidth = 0.012;
    daire(g, 0, 0, d.boncukR - 0.04);
    g.stroke();
  }
  // boncuk halkası
  boncuklar(gor, d, (x, y) => {
    g.fillStyle = ton(k, -0.45);
    daire(g, x + 0.008, y + 0.01, 0.027);
    g.fill();
    g.fillStyle = m(0.3);
    daire(g, x, y, 0.024);
    g.fill();
  });
  // taş yuvası ve taş
  if (tasli) {
    g.save();
    daire(g, 0, 0, d.tasR - 0.015);
    g.clip();
    tasRengi(g, gor, d.tasR - 0.015, tohum);
    if (gor.ic === 'obsidyen') {
      g.strokeStyle = k;
      g.lineWidth = 0.018;
      obsidyenIsinlari(g, d.tasR);
    }
    g.restore();
    g.strokeStyle = ton(k, -0.45);
    g.lineWidth = 0.045;
    daire(g, 0, 0, d.tasR);
    g.stroke();
    g.strokeStyle = m(0.3);
    g.lineWidth = 0.016;
    daire(g, 0, 0, d.tasR + 0.008);
    g.stroke();
  }
  // kakma taşlar ve glif parçaları
  halkaOgeleri(
    gor,
    d,
    (x, y, i) => {
      const r = 0.05;
      g.fillStyle = ton(k, -0.5);
      daire(g, x, y, r + 0.014);
      g.fill();
      const tr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
      const kr = kakmaRengi(gor, i);
      tr.addColorStop(0, gor.ic === 'prizma' ? '#ffffff' : gor.icRengi2);
      tr.addColorStop(0.5, kr);
      tr.addColorStop(1, gor.ic === 'prizma' ? kr : ton(kr, -0.5));
      g.fillStyle = tr;
      daire(g, x, y, r);
      g.fill();
    },
    (a, i) => {
      g.strokeStyle = ton(k, -0.5);
      g.lineWidth = 0.02;
      susParcasi(g, a, d.susR, i + tohum);
    },
  );
  // glif
  if (tasli) {
    // kakma: koyu kontur + halka metali + ince parıltı
    g.strokeStyle = g.fillStyle = ton(gor.icRengi, -0.65);
    g.lineWidth = 0.1;
    glifCiz(g, tohum, d.glifOlcek);
    g.strokeStyle = g.fillStyle = m(0.05);
    g.lineWidth = 0.062;
    glifCiz(g, tohum, d.glifOlcek);
    g.save();
    g.translate(-0.008, -0.01);
    g.strokeStyle = g.fillStyle = m(0.45);
    g.lineWidth = 0.02;
    glifCiz(g, tohum, d.glifOlcek);
    g.restore();
  } else {
    // oyma: koyu gölge + iç ton
    g.save();
    g.translate(0.01, 0.012);
    g.strokeStyle = g.fillStyle = tavan(ton(gor.icRengi, 0.25));
    g.lineWidth = 0.1;
    glifCiz(g, tohum, d.glifOlcek);
    g.restore();
    g.strokeStyle = g.fillStyle = ton(gor.icRengi, -0.55);
    g.lineWidth = 0.095;
    glifCiz(g, tohum, d.glifOlcek);
    g.strokeStyle = g.fillStyle = ton(gor.icRengi, -0.3);
    g.lineWidth = 0.05;
    glifCiz(g, tohum, d.glifOlcek);
  }
}

/** Yükseklik katmanı (gri): halka yüksek, alan çukur, taş kubbe, glif oyma ya da kabartma. */
function yuzYuksekligiCiz(g: Baglam, gor: ParaGorunum, hat: DisHat, tohum: number, isaret: number): void {
  const d = yuzDuzeni(gor, hat);
  const tasli = gor.ic !== 'metal';
  g.fillStyle = gri(200);
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  if (hat.dilim > 0) {
    g.strokeStyle = gri(150);
    g.lineWidth = 0.02;
    hatYolu(g, hat, 0.93);
    g.stroke();
  }
  centikler(isaret, d.centikR, (x, y) => {
    g.fillStyle = gri(95);
    daire(g, x, y, 0.035);
    g.fill();
  });
  g.fillStyle = gri(tasli ? 150 : 128);
  daire(g, 0, 0, d.halkaIc);
  g.fill();
  boncuklar(gor, d, (x, y) => {
    g.fillStyle = gri(215);
    daire(g, x, y, 0.026);
    g.fill();
  });
  if (tasli) {
    g.strokeStyle = gri(205);
    g.lineWidth = 0.045;
    daire(g, 0, 0, d.tasR);
    g.stroke();
    const r = d.tasR - 0.02;
    const kubbe = g.createRadialGradient(0, 0, 0, 0, 0, r);
    const ust = gor.ic === 'yesim' ? 205 : 235;
    kubbe.addColorStop(0, gri(ust));
    kubbe.addColorStop(0.6, gri(ust - 25));
    kubbe.addColorStop(1, gri(150));
    g.fillStyle = kubbe;
    daire(g, 0, 0, r);
    g.fill();
    if (gor.ic === 'obsidyen') {
      g.strokeStyle = gri(240);
      g.lineWidth = 0.02;
      obsidyenIsinlari(g, d.tasR);
    }
  }
  halkaOgeleri(
    gor,
    d,
    (x, y) => {
      const r = 0.055;
      const t = g.createRadialGradient(x, y, 0, x, y, r);
      t.addColorStop(0, gri(245));
      t.addColorStop(1, gri(175));
      g.fillStyle = t;
      daire(g, x, y, r);
      g.fill();
    },
    (a, i) => {
      g.strokeStyle = gri(100);
      g.lineWidth = 0.022;
      susParcasi(g, a, d.susR, i + tohum);
    },
  );
  g.strokeStyle = g.fillStyle = gri(tasli ? 250 : 60);
  g.lineWidth = tasli ? 0.075 : 0.085;
  glifCiz(g, tohum, d.glifOlcek);
}

/** Malzeme katmanı: G = pürüz, B = metal. */
function yuzMalzemesiCiz(g: Baglam, gor: ParaGorunum, hat: DisHat, tohum: number, isaret: number): void {
  const d = yuzDuzeni(gor, hat);
  const km = kenarMalzemesi(gor);
  const im = icMalzemesi(gor);
  const tasli = gor.ic !== 'metal';
  g.fillStyle = orm(km.puruz, km.metal);
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  centikler(isaret, d.centikR, (x, y) => {
    g.fillStyle = orm(0.75, 0.35);
    daire(g, x, y, 0.035);
    g.fill();
  });
  if (tasli) {
    g.fillStyle = orm(im.puruz, im.metal);
    daire(g, 0, 0, d.tasR - 0.02);
    g.fill();
    if (gor.ic === 'obsidyen') {
      g.strokeStyle = orm(km.puruz, km.metal);
      g.lineWidth = 0.022;
      obsidyenIsinlari(g, d.tasR);
    }
    halkaOgeleri(
      gor,
      d,
      (x, y) => {
        g.fillStyle = orm(0.18, 0.15);
        daire(g, x, y, 0.05);
        g.fill();
      },
      () => {},
    );
    g.strokeStyle = g.fillStyle = orm(km.puruz, km.metal);
    g.lineWidth = 0.075;
    glifCiz(g, tohum, d.glifOlcek);
  } else {
    // oyma çizgilerin dibi mat
    g.strokeStyle = g.fillStyle = orm(Math.min(1, km.puruz + 0.22), km.metal - 0.15);
    g.lineWidth = 0.08;
    glifCiz(g, tohum, d.glifOlcek);
  }
}

/** Işıma katmanı: yalnızca ince glif çizgisi (geniş yüzey ışımaz). */
function yuzIsimasiCiz(g: Baglam, gor: ParaGorunum, hat: DisHat, tohum: number, m: number): void {
  const d = yuzDuzeni(gor, hat);
  g.fillStyle = '#000';
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  g.strokeStyle = g.fillStyle = '#fff';
  g.shadowColor = '#fff';
  g.shadowBlur = m * 0.03;
  g.lineWidth = gor.ic === 'metal' ? 0.05 : 0.03;
  glifCiz(g, tohum, d.glifOlcek);
  g.shadowBlur = 0;
}

/** Yan kenar: tırtık, oluk ve iç renkte bantlar. Tuval tam çevreyi kaplar (u: 0–1 çevre, v: alt → üst). */
function kenarCiz(g: Baglam, gen: number, yuk: number, gor: ParaGorunum): void {
  const k = tavan(gor.kenarRengi);
  g.fillStyle = k;
  g.fillRect(0, 0, gen, yuk);
  // pah bölgeleri biraz açık (ışık yakalar)
  g.fillStyle = tavan(ton(k, 0.15));
  g.fillRect(0, 0, gen, yuk * 0.2);
  g.fillStyle = ton(k, -0.2);
  g.fillRect(0, yuk * 0.8, gen, yuk * 0.2);
  if (gor.tirtik > 0) {
    const w = gen / gor.tirtik;
    for (let i = 0; i < gor.tirtik; i++) {
      g.fillStyle = tavan(ton(k, 0.3));
      g.fillRect(i * w, yuk * 0.2, w * 0.5, yuk * 0.6);
      g.fillStyle = ton(k, -0.4);
      g.fillRect(i * w + w * 0.5, yuk * 0.2, w * 0.5, yuk * 0.6);
    }
  } else {
    g.fillStyle = ton(k, -0.45);
    g.fillRect(0, yuk * 0.38, gen, Math.max(1, yuk * 0.05));
    g.fillRect(0, yuk * 0.6, gen, Math.max(1, yuk * 0.05));
  }
  const bantlar = gor.bant >= 2 ? [0.3, 0.6] : gor.bant === 1 ? [0.42] : [];
  for (const b of bantlar) {
    const y = yuk * b;
    const h = yuk * (gor.bant >= 2 ? 0.12 : 0.16);
    g.fillStyle = ton(k, -0.55);
    g.fillRect(0, y - 1, gen, h + 2);
    if (gor.ic === 'prizma') {
      for (let x = 0; x < gen; x += 4) {
        g.fillStyle = prizmaRengi(x / gen);
        g.fillRect(x, y, 4, h);
      }
    } else {
      g.fillStyle = gor.ic === 'obsidyen' ? '#1a1622' : gor.icRengi;
      g.fillRect(0, y, gen, h);
    }
  }
}

/**
 * Bir değer parasının dokuları.
 * @param tohum glif biçimini belirler (ONAYLI_TOHUMLAR'dan)
 * @param gor kademenin görünümü (paraStili.gorunumCoz)
 * @param hat dış hat (geometriyle aynı olmalı)
 * @param kademe dış halkadaki çentik sayısı (kademe işareti; 0 = yok)
 */
export function paraDokulariUret(tohum: number, gor: ParaGorunum, hat: DisHat, kademe = 0): ParaDokulari {
  const isaret = Math.max(0, Math.min(10, Math.round(kademe)));
  const [yc, y] = birimTuval(DOKU_BOYUTU.yuz);
  yuzRengiCiz(y, gor, hat, tohum, isaret);
  const [hc, h] = birimTuval(DOKU_BOYUTU.ayrinti, true);
  yuzYuksekligiCiz(h, gor, hat, tohum, isaret);
  const [mc, mg] = birimTuval(DOKU_BOYUTU.ayrinti);
  yuzMalzemesiCiz(mg, gor, hat, tohum, isaret);
  const [ic, i, im] = birimTuval(DOKU_BOYUTU.ayrinti);
  yuzIsimasiCiz(i, gor, hat, tohum, im);
  const [kc, k] = tuval(DOKU_BOYUTU.kenarG, DOKU_BOYUTU.kenarY);
  kenarCiz(k, DOKU_BOYUTU.kenarG, DOKU_BOYUTU.kenarY, gor);
  return {
    yuz: renkDokusu(yc),
    normal: veriDokusu(normalHaritasi(hc, 5)),
    malzeme: veriDokusu(mc),
    isima: renkDokusu(ic),
    kenar: kenarDokusu(kc),
  };
}

// ---------------------------------------------------------------------------------------------
// Güç paraları: altıgen gövde + çift halka + koyu mine zemin + renkli simge.

export type GucSimgesi = 'dalga' | 'patlama' | 'miknatis' | 'yagmur' | 'zaman';

/** Güç parası dış hattı: altıgen (köşeler Rmax'ta). */
export const GUC_HATTI: DisHat = { dilim: 0, dilimDerinlik: 0, kose: 6 };
const GUC_ZEMIN = '#0d1020';

/** Genel, dine/kültüre ait olmayan basit simgeler (birim koordinat, yarıçap ~0.5). */
function simgeCiz(g: Baglam, tur: GucSimgesi, dolgu: boolean): void {
  g.beginPath();
  if (tur === 'dalga') {
    for (let k = -1; k <= 1; k++) {
      const y0 = k * 0.26;
      for (let i = 0; i <= 24; i++) {
        const x = -0.48 + (i / 24) * 0.96;
        const py = y0 + Math.sin(x * 10) * 0.065;
        if (i === 0) g.moveTo(x, py);
        else g.lineTo(x, py);
      }
    }
    g.stroke();
  } else if (tur === 'patlama') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 0.22 : 0.5;
      const px = Math.sin(a) * r;
      const py = Math.cos(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    if (dolgu) g.fill();
    g.stroke();
  } else if (tur === 'miknatis') {
    g.moveTo(-0.3, -0.38);
    g.lineTo(-0.3, 0.02);
    g.arc(0, 0.02, 0.3, Math.PI, 0, true);
    g.lineTo(0.3, -0.38);
    g.stroke();
    if (dolgu) {
      // kutup uçları (açık renk kapak)
      const eski = g.strokeStyle;
      g.strokeStyle = '#e8ecff';
      g.beginPath();
      g.moveTo(-0.3, -0.38);
      g.lineTo(-0.3, -0.26);
      g.moveTo(0.3, -0.38);
      g.lineTo(0.3, -0.26);
      g.stroke();
      g.strokeStyle = eski;
    }
  } else if (tur === 'yagmur') {
    // yağan üç para: dolu daire + sol üste uzanan tek eğik iz (kayan para)
    const dx = -0.5;
    const dy = -0.866;
    for (const [cx, cy] of [
      [-0.26, 0.12],
      [0.06, 0.3],
      [0.3, -0.02],
    ]) {
      g.moveTo(cx + 0.105, cy);
      g.arc(cx, cy, 0.105, 0, Math.PI * 2);
      g.moveTo(cx + dx * 0.105, cy + dy * 0.105);
      g.lineTo(cx + dx * 0.36, cy + dy * 0.36);
    }
    if (dolgu) g.fill();
    g.stroke();
  } else {
    g.moveTo(-0.28, -0.42);
    g.lineTo(0.28, -0.42);
    g.lineTo(-0.28, 0.42);
    g.lineTo(0.28, 0.42);
    g.closePath();
    g.stroke();
    if (dolgu) {
      // alt haznede kum
      g.beginPath();
      g.moveTo(-0.17, 0.36);
      g.lineTo(0.17, 0.36);
      g.lineTo(0, 0.12);
      g.closePath();
      g.fill();
    }
  }
}

export function gucDokulariUret(tur: GucSimgesi, renk: string): ParaDokulari {
  const hat = GUC_HATTI;
  const zeminR = 0.68;
  const koseler = (r: number, f: (x: number, y: number) => void) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      f(Math.sin(a) * r, Math.cos(a) * r);
    }
  };
  // Renk
  const [yc, y] = birimTuval(DOKU_BOYUTU.yuz);
  y.fillStyle = ton(renk, -0.4);
  y.fillRect(-1.2, -1.2, 2.4, 2.4);
  const hg = y.createLinearGradient(-0.9, -0.9, 0.9, 0.9);
  hg.addColorStop(0, ton(renk, 0.2));
  hg.addColorStop(0.5, renk);
  hg.addColorStop(1, ton(renk, -0.35));
  y.fillStyle = hg;
  hatYolu(y, hat, 1);
  y.fill();
  y.fillStyle = ton(renk, -0.55);
  hatYolu(y, hat, 0.84);
  y.fill();
  koseler(0.92, (x, yy) => {
    y.fillStyle = ton(renk, -0.5);
    daire(y, x + 0.008, yy + 0.01, 0.042);
    y.fill();
    y.fillStyle = '#e8ecff';
    daire(y, x, yy, 0.036);
    y.fill();
  });
  const zg = y.createRadialGradient(-0.2, -0.25, 0.02, 0, 0, zeminR);
  zg.addColorStop(0, ton(GUC_ZEMIN, 0.12));
  zg.addColorStop(1, GUC_ZEMIN);
  y.fillStyle = zg;
  daire(y, 0, 0, zeminR);
  y.fill();
  // çift halka: renkli dış çember + ince iç çember
  y.strokeStyle = renk;
  y.lineWidth = 0.035;
  daire(y, 0, 0, zeminR);
  y.stroke();
  y.strokeStyle = ton(renk, -0.15);
  y.lineWidth = 0.014;
  daire(y, 0, 0, zeminR - 0.07);
  y.stroke();
  y.strokeStyle = y.fillStyle = ton(renk, 0.25);
  y.lineWidth = 0.085;
  simgeCiz(y, tur, true);
  // Yükseklik
  const [hc, h] = birimTuval(DOKU_BOYUTU.ayrinti, true);
  h.fillStyle = gri(205);
  h.fillRect(-1.2, -1.2, 2.4, 2.4);
  h.fillStyle = gri(150);
  hatYolu(h, hat, 0.84);
  h.fill();
  koseler(0.92, (x, yy) => {
    h.fillStyle = gri(245);
    daire(h, x, yy, 0.04);
    h.fill();
  });
  h.fillStyle = gri(120);
  daire(h, 0, 0, zeminR);
  h.fill();
  h.strokeStyle = gri(210);
  h.lineWidth = 0.035;
  daire(h, 0, 0, zeminR);
  h.stroke();
  h.strokeStyle = h.fillStyle = gri(220);
  h.lineWidth = 0.085;
  simgeCiz(h, tur, true);
  // Malzeme
  const [mc, mg] = birimTuval(DOKU_BOYUTU.ayrinti);
  mg.fillStyle = orm(0.34, 0.7);
  mg.fillRect(-1.2, -1.2, 2.4, 2.4);
  mg.fillStyle = orm(0.28, 0.05);
  daire(mg, 0, 0, zeminR);
  mg.fill();
  mg.strokeStyle = mg.fillStyle = orm(0.3, 0.3);
  mg.lineWidth = 0.085;
  simgeCiz(mg, tur, true);
  // Işıma: simge + iç çember (ince)
  const [ic, i, im] = birimTuval(DOKU_BOYUTU.ayrinti);
  i.fillStyle = '#000';
  i.fillRect(-1.2, -1.2, 2.4, 2.4);
  i.strokeStyle = i.fillStyle = '#fff';
  i.shadowColor = '#fff';
  i.shadowBlur = im * 0.04;
  i.lineWidth = 0.05;
  simgeCiz(i, tur, false);
  i.lineWidth = 0.014;
  daire(i, 0, 0, zeminR - 0.07);
  i.stroke();
  i.shadowBlur = 0;
  // Kenar: renkli / koyu dilimler (her altıgen kenarına iki dilim)
  const G = DOKU_BOYUTU.kenarG;
  const Y = DOKU_BOYUTU.kenarY;
  const [kc, k] = tuval(G, Y);
  for (let s = 0; s < 12; s++) {
    k.fillStyle = s % 2 ? renk : ton(renk, -0.55);
    k.fillRect((s / 12) * G, 0, G / 12 + 1, Y);
  }
  k.fillStyle = 'rgba(0,0,0,0.45)';
  k.fillRect(0, Y * 0.47, G, Math.max(1, Y * 0.06));
  return {
    yuz: renkDokusu(yc),
    normal: veriDokusu(normalHaritasi(hc, 5)),
    malzeme: veriDokusu(mc),
    isima: renkDokusu(ic),
    kenar: kenarDokusu(kc),
  };
}
