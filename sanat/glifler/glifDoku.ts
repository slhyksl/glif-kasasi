// Ajan 24 — Para ve Glif Sanatçısı. Para yüzü, kenar ve ışıma dokularını çalışırken kodla üretir.
// Semboller tamamen uydurmadır: tohumdan üretilen düz çizgi + yay + nokta birleşimleri.
// Gerçek bir harfe, sayıya, dini ya da kültürel işarete benzememesi için yalnızca 3x3 ızgara üzerinde
// kırık çizgiler ve merkezde "göz" halkası kullanılır.
import { CanvasTexture, SRGBColorSpace, RepeatWrapping, LinearMipmapLinearFilter, type Texture } from 'three';

/**
 * Ajan 24'ün göz denetiminden geçmiş glif tohumları (önizleme ızgarasıyla bakıldı).
 * Çıkarılanlar: harfe/rakama benzeyenler (ör. 2, 11, 13, 17, 20), fazla seyrek olanlar (18, 32, 47)
 * ve bilinen bir simgeyi çağrıştıranlar (28: üçgen içinde göz).
 */
export const ONAYLI_TOHUMLAR = [8, 10, 12, 30, 40, 6, 24, 34, 44, 5, 14, 35, 3] as const;

export interface ParaDokulari {
  yuz: Texture;
  isima: Texture;
  kenar: Texture;
}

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

function tuval(boyut: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = boyut;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D tuval açılamadı');
  return [c, g];
}

function glifCiz(g: CanvasRenderingContext2D, tohum: number, merkez: number, olcek: number): void {
  const { yollar, halka, noktalar } = glifYollari(tohum);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const yol of yollar) {
    g.beginPath();
    yol.forEach(([x, y], i) => {
      const px = merkez + x * olcek;
      const py = merkez + y * olcek;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.stroke();
  }
  if (halka) {
    g.beginPath();
    g.arc(merkez, merkez, olcek * 0.22, 0, Math.PI * 2);
    g.stroke();
  }
  for (const [x, y] of noktalar) {
    g.beginPath();
    g.arc(merkez + x * olcek, merkez + y * olcek, olcek * 0.07, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * Bir para türünün dokuları. Renk beyaz-gri üretilir; aile rengi örnek rengiyle (instanceColor) çarpılır.
 * @param tohum glif biçimini belirler (aile*100 + kademe gibi)
 */
export function paraDokulariUret(tohum: number, boyut = 256): ParaDokulari {
  const m = boyut / 2;
  // Yüz
  const [yc, y] = tuval(boyut);
  const temel = y.createRadialGradient(m * 0.7, m * 0.6, m * 0.05, m, m, m);
  temel.addColorStop(0, '#ffffff');
  temel.addColorStop(0.55, '#d9d4c8');
  temel.addColorStop(1, '#8f877a');
  y.fillStyle = temel;
  y.fillRect(0, 0, boyut, boyut);
  // Kenar halkası ve diş izleri
  y.lineWidth = boyut * 0.035;
  y.strokeStyle = '#6f685d';
  y.beginPath();
  y.arc(m, m, m * 0.86, 0, Math.PI * 2);
  y.stroke();
  y.strokeStyle = '#fffaf0';
  y.lineWidth = boyut * 0.012;
  y.beginPath();
  y.arc(m, m, m * 0.8, 0, Math.PI * 2);
  y.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    y.strokeStyle = i % 2 ? '#a39b8d' : '#ece6da';
    y.lineWidth = boyut * 0.008;
    y.beginPath();
    y.moveTo(m + Math.cos(a) * m * 0.9, m + Math.sin(a) * m * 0.9);
    y.lineTo(m + Math.cos(a) * m * 0.98, m + Math.sin(a) * m * 0.98);
    y.stroke();
  }
  // Oyma glif: koyu gölge + açık kenar
  y.strokeStyle = '#4a443b';
  y.fillStyle = '#4a443b';
  y.lineWidth = boyut * 0.06;
  y.save();
  y.translate(boyut * 0.008, boyut * 0.01);
  glifCiz(y, tohum, m, m * 0.95);
  y.restore();
  y.strokeStyle = '#bdb5a6';
  y.fillStyle = '#bdb5a6';
  y.lineWidth = boyut * 0.045;
  glifCiz(y, tohum, m, m * 0.95);

  // Işıma: siyah üstüne bulanık beyaz glif
  const [ic, i] = tuval(boyut);
  i.fillStyle = '#000';
  i.fillRect(0, 0, boyut, boyut);
  i.strokeStyle = '#fff';
  i.fillStyle = '#fff';
  i.shadowColor = '#fff';
  i.shadowBlur = boyut * 0.05;
  i.lineWidth = boyut * 0.035;
  glifCiz(i, tohum, m, m * 0.95);
  i.shadowBlur = 0;
  i.lineWidth = boyut * 0.018;
  glifCiz(i, tohum, m, m * 0.95);

  // Kenar: dikey diş çizgileri
  const [kc, k] = tuval(64);
  for (let x = 0; x < 64; x += 4) {
    k.fillStyle = '#e9e3d6';
    k.fillRect(x, 0, 2, 64);
    k.fillStyle = '#8d8578';
    k.fillRect(x + 2, 0, 2, 64);
  }

  const yuz = new CanvasTexture(yc);
  yuz.colorSpace = SRGBColorSpace;
  yuz.anisotropy = 4;
  yuz.minFilter = LinearMipmapLinearFilter;
  const isima = new CanvasTexture(ic);
  isima.colorSpace = SRGBColorSpace;
  const kenar = new CanvasTexture(kc);
  kenar.colorSpace = SRGBColorSpace;
  kenar.wrapS = kenar.wrapT = RepeatWrapping;
  kenar.repeat.set(8, 1);
  return { yuz, isima, kenar };
}

/** Güç parası yüzü: genel, dine/kültüre ait olmayan basit simgeler (dalga, patlama, mıknatıs, yağmur, kum saati). */
export function gucDokulariUret(tur: 'dalga' | 'patlama' | 'miknatis' | 'yagmur' | 'zaman', boyut = 256): ParaDokulari {
  const m = boyut / 2;
  const simge = (g: CanvasRenderingContext2D, kalinlik: number) => {
    g.lineWidth = kalinlik;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    if (tur === 'dalga') {
      for (let k = -1; k <= 1; k++) {
        const y0 = m + k * m * 0.32;
        for (let x = -0.6; x <= 0.601; x += 0.05) {
          const px = m + x * m;
          const py = y0 + Math.sin(x * 9) * m * 0.08;
          if (x === -0.6) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
      }
    } else if (tur === 'patlama') {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 ? m * 0.28 : m * 0.62;
        const px = m + Math.cos(a) * r;
        const py = m + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    } else if (tur === 'miknatis') {
      g.moveTo(m - m * 0.38, m - m * 0.45);
      g.lineTo(m - m * 0.38, m + m * 0.05);
      g.arc(m, m + m * 0.05, m * 0.38, Math.PI, 0, true);
      g.lineTo(m + m * 0.38, m - m * 0.45);
    } else if (tur === 'yagmur') {
      for (const [dx, dy] of [[-0.32, -0.2], [0.05, 0.05], [0.36, -0.28]]) {
        g.moveTo(m + dx * m + m * 0.12, m + dy * m);
        g.arc(m + dx * m, m + dy * m, m * 0.12, 0, Math.PI * 2);
        g.moveTo(m + dx * m, m + dy * m - m * 0.2);
        g.lineTo(m + dx * m, m + dy * m - m * 0.42);
      }
    } else {
      g.moveTo(m - m * 0.35, m - m * 0.5);
      g.lineTo(m + m * 0.35, m - m * 0.5);
      g.lineTo(m - m * 0.35, m + m * 0.5);
      g.lineTo(m + m * 0.35, m + m * 0.5);
      g.closePath();
    }
    g.stroke();
  };
  const [yc, y] = tuval(boyut);
  const temel = y.createRadialGradient(m * 0.7, m * 0.6, m * 0.05, m, m, m);
  temel.addColorStop(0, '#ffffff');
  temel.addColorStop(1, '#9a9aa8');
  y.fillStyle = temel;
  y.fillRect(0, 0, boyut, boyut);
  y.strokeStyle = '#5a5a68';
  y.lineWidth = boyut * 0.05;
  y.beginPath();
  y.arc(m, m, m * 0.86, 0, Math.PI * 2);
  y.stroke();
  y.strokeStyle = '#3a3a48';
  simge(y, boyut * 0.075);
  const [ic, i] = tuval(boyut);
  i.fillStyle = '#000';
  i.fillRect(0, 0, boyut, boyut);
  i.strokeStyle = '#fff';
  i.shadowColor = '#fff';
  i.shadowBlur = boyut * 0.06;
  simge(i, boyut * 0.06);
  i.lineWidth = boyut * 0.03;
  i.beginPath();
  i.arc(m, m, m * 0.86, 0, Math.PI * 2);
  i.stroke();
  const [kc, k] = tuval(64);
  for (let x = 0; x < 64; x += 4) {
    k.fillStyle = '#ffffff';
    k.fillRect(x, 0, 2, 64);
    k.fillStyle = '#8a8a98';
    k.fillRect(x + 2, 0, 2, 64);
  }
  const yuz = new CanvasTexture(yc);
  yuz.colorSpace = SRGBColorSpace;
  yuz.anisotropy = 4;
  const isima = new CanvasTexture(ic);
  isima.colorSpace = SRGBColorSpace;
  const kenar = new CanvasTexture(kc);
  kenar.colorSpace = SRGBColorSpace;
  kenar.wrapS = kenar.wrapT = RepeatWrapping;
  kenar.repeat.set(8, 1);
  return { yuz, isima, kenar };
}
