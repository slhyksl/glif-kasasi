// Ajan 25 — Makine ve ortam dokuları. Hepsi çalışırken tuvalde (canvas) kodla üretilir; dosya yok.
// Kural: geniş yüzeyler koyu kalır. Işıma (isima) dokularında yalnızca ince çizgiler vardır ve düşük güçle kullanılır.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { MakineTanim } from '../../oyun/src/veri';
import { glifYollari, ONAYLI_TOHUMLAR } from '../glifler/glifDoku';

type Tema = MakineTanim['tema'];
type Baglam = CanvasRenderingContext2D;

export function tuval(g: number, y: number): [HTMLCanvasElement, Baglam] {
  const c = document.createElement('canvas');
  c.width = g;
  c.height = y;
  const x = c.getContext('2d');
  if (!x) throw new Error('2D tuval açılamadı');
  return [c, x];
}

export function doku(c: HTMLCanvasElement, tekrarX = 1, tekrarY = 1): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (tekrarX !== 1 || tekrarY !== 1) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(tekrarX, tekrarY);
  }
  t.anisotropy = 4;
  return t;
}

/** Tohumlu, tekrarlanabilir küçük rastgele sayı üreteci (her açılışta aynı desen). */
export function tohumlu(tohum: number): () => number {
  let s = (tohum * 2654435761) >>> 0 || 9;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Uydurma glifi (3x3 ızgara yolları) verilen merkeze çizer. Renk/kalınlık çağıranın ayarıdır. */
export function glifCiz(g: Baglam, tohum: number, mx: number, my: number, olcek: number, aci = 0): void {
  const { yollar, halka, noktalar } = glifYollari(tohum);
  g.save();
  g.translate(mx, my);
  if (aci) g.rotate(aci);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const yol of yollar) {
    g.beginPath();
    yol.forEach(([x, y], k) => (k ? g.lineTo(x * olcek, y * olcek) : g.moveTo(x * olcek, y * olcek)));
    g.stroke();
  }
  if (halka) {
    g.beginPath();
    g.arc(0, 0, olcek * 0.22, 0, Math.PI * 2);
    g.stroke();
  }
  for (const [x, y] of noktalar) {
    g.beginPath();
    g.arc(x * olcek, y * olcek, Math.max(1, olcek * 0.06), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Fırçalanmış metal hissi veren ince yatay çizik ve benek. */
function metalGurultu(g: Baglam, w: number, h: number, r: () => number, adet: number, guc = 0.05): void {
  for (let i = 0; i < adet; i++) {
    const y = r() * h;
    const x = r() * w;
    const u = 8 + r() * 60;
    g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${guc * r()})` : `rgba(0,0,0,${guc * 2 * r()})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + u, y);
    g.stroke();
  }
}

/** Oyulmuş panel çizgisi: koyu yarık + altında ince açık kenar. */
function yarik(g: Baglam, x1: number, y1: number, x2: number, y2: number, kalinlik = 2): void {
  g.lineCap = 'butt';
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.lineWidth = kalinlik;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.strokeStyle = 'rgba(150,170,230,0.10)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x1 + 1, y1 + kalinlik);
  g.lineTo(x2 + 1, y2 + kalinlik);
  g.stroke();
}

/** Boyalı perçin: küçük kubbe (ışık sol üstten). */
function percin(g: Baglam, x: number, y: number, r: number): void {
  const d = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  d.addColorStop(0, '#5a6382');
  d.addColorStop(0.6, '#262b40');
  d.addColorStop(1, '#0a0c14');
  g.fillStyle = d;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function golgeKenar(g: Baglam, w: number, h: number, guc: number): void {
  const k = Math.min(w, h) * 0.18;
  for (const [x0, y0, x1, y1] of [
    [0, 0, 0, k],
    [0, h, 0, h - k],
    [0, 0, k, 0],
    [w, 0, w - k, 0],
  ] as const) {
    const d = g.createLinearGradient(x0, y0, x1, y1);
    d.addColorStop(0, `rgba(0,0,0,${guc})`);
    d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
  }
}

// ---------------------------------------------------------------- oyun alanı zemini
export function zeminDokusu(tema: Tema): CanvasTexture {
  const S = 256;
  const [c, g] = tuval(S, S);
  const r = tohumlu(71);
  g.fillStyle = tema.zemin;
  g.fillRect(0, 0, S, S);
  const R = 32;
  const H = Math.sqrt(3) * R;
  const altigen = (cx: number, cy: number, rr: number) => {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
  };
  // Hücre başına çok hafif ton farkı + seyrek oyma glif (dokunun döşenmesi bozulmasın diye kenarda taşanlar da çizilir)
  for (let sy = -1; sy < 6; sy++)
    for (let sx = -1; sx < 7; sx++) {
      const cx = sx * R * 1.5;
      const cy = sy * H + (sx % 2 ? H / 2 : 0);
      const ton = r();
      altigen(cx, cy, R - 2);
      g.fillStyle = ton < 0.5 ? `rgba(0,0,0,${0.18 * ton})` : `rgba(120,140,220,${0.035 * (ton - 0.5)})`;
      g.fill();
      if (r() < 0.22) {
        g.strokeStyle = 'rgba(176,77,255,0.13)';
        g.fillStyle = 'rgba(176,77,255,0.13)';
        g.lineWidth = 1.6;
        glifCiz(g, ONAYLI_TOHUMLAR[Math.floor(r() * ONAYLI_TOHUMLAR.length)], cx, cy, 13, r() * Math.PI);
      }
    }
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 3;
  for (let sy = -1; sy < 6; sy++)
    for (let sx = -1; sx < 7; sx++) {
      altigen(sx * R * 1.5, sy * H + (sx % 2 ? H / 2 : 0), R);
      g.stroke();
    }
  g.strokeStyle = 'rgba(61,245,255,0.10)';
  g.lineWidth = 1.5;
  for (let sy = -1; sy < 6; sy++)
    for (let sx = -1; sx < 7; sx++) {
      altigen(sx * R * 1.5, sy * H + (sx % 2 ? H / 2 : 0), R);
      g.stroke();
    }
  return doku(c, 3, 4);
}

// ---------------------------------------------------------------- yan duvar iç yüzü
/** Yan duvarın iç yüzü: üç panel, oyulmuş glif kuşağı, perçinler, alt havalandırma yarıkları. */
export function yanDuvarDokusu(tema: Tema): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 512;
  const Y = 256;
  const [rc, g] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  const r = tohumlu(13);
  const d = g.createLinearGradient(0, 0, 0, Y);
  d.addColorStop(0, '#161a2c');
  d.addColorStop(1, '#0b0d18');
  g.fillStyle = d;
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 500, 0.05);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  // panel yarıkları
  for (const x of [G / 3, (2 * G) / 3]) yarik(g, x, 0, x, Y, 3);
  yarik(g, 0, 22, G, 22, 2);
  yarik(g, 0, Y - 40, G, Y - 40, 2);
  // glif kuşağı (oyma): koyu oluk + içinde ince ışıyan glifler
  const kY = Y * 0.42;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, kY - 30, G, 60);
  g.strokeStyle = 'rgba(140,160,230,0.12)';
  g.lineWidth = 1;
  g.strokeRect(-2, kY - 30, G + 4, 60);
  const adet = 9;
  for (let k = 0; k < adet; k++) {
    const mx = ((k + 0.5) / adet) * G;
    const tohum = ONAYLI_TOHUMLAR[(k * 5 + 2) % ONAYLI_TOHUMLAR.length];
    g.strokeStyle = '#05060b';
    g.fillStyle = '#05060b';
    g.lineWidth = 5;
    glifCiz(g, tohum, mx, kY, 20);
    const renk = k % 3 === 1 ? tema.ikincil : tema.neon;
    i.strokeStyle = renk;
    i.fillStyle = renk;
    i.globalAlpha = 0.55;
    i.lineWidth = 2;
    glifCiz(i, tohum, mx, kY, 20);
    i.globalAlpha = 1;
    // glifler arası küçük baklava
    if (k < adet - 1) {
      const bx = ((k + 1) / adet) * G;
      g.fillStyle = 'rgba(120,140,220,0.10)';
      g.beginPath();
      g.moveTo(bx, kY - 6);
      g.lineTo(bx + 6, kY);
      g.lineTo(bx, kY + 6);
      g.lineTo(bx - 6, kY);
      g.closePath();
      g.fill();
    }
  }
  // havalandırma yarıkları
  for (let k = 0; k < 3; k++) {
    const x0 = (k / 3) * G + 30;
    for (let s = 0; s < 7; s++) {
      g.fillStyle = 'rgba(0,0,0,0.7)';
      g.fillRect(x0 + s * 16, Y - 30, 9, 20);
      g.fillStyle = 'rgba(140,160,230,0.08)';
      g.fillRect(x0 + s * 16, Y - 11, 9, 1);
    }
  }
  // perçinler
  for (let x = 14; x < G; x += G / 12) {
    percin(g, x, 11, 4);
    percin(g, x, Y - 52, 4);
  }
  golgeKenar(g, G, Y, 0.45);
  return { renk: doku(rc), isima: doku(ic) };
}

// ---------------------------------------------------------------- arka çerçeve
/** Arka çerçevenin dikmeleri, başlığı ve tekme plakası için ortak metal doku (yatay çizikli). */
export function cerceveMetalDokusu(): CanvasTexture {
  const [c, g] = tuval(256, 256);
  const r = tohumlu(29);
  const d = g.createLinearGradient(0, 0, 256, 256);
  d.addColorStop(0, '#171b2e');
  d.addColorStop(1, '#0c0e1a');
  g.fillStyle = d;
  g.fillRect(0, 0, 256, 256);
  metalGurultu(g, 256, 256, r, 260, 0.06);
  yarik(g, 0, 128, 256, 128, 2);
  for (const [x, y] of [
    [16, 16],
    [240, 16],
    [16, 112],
    [240, 112],
    [16, 144],
    [240, 144],
    [16, 240],
    [240, 240],
  ])
    percin(g, x, y, 5);
  golgeKenar(g, 256, 256, 0.35);
  return doku(c);
}

/** Başlık şeridi: yazı/marka yok; yalnızca tekrar eden glif deseni ve kenar profilleri. */
export function baslikDokusu(tema: Tema): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 1024;
  const Y = 160;
  const [rc, g] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  const r = tohumlu(5);
  const d = g.createLinearGradient(0, 0, 0, Y);
  d.addColorStop(0, '#0d1020');
  d.addColorStop(0.5, '#181c32');
  d.addColorStop(1, '#0a0c18');
  g.fillStyle = d;
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 400, 0.05);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  yarik(g, 0, 18, G, 18, 3);
  yarik(g, 0, Y - 22, G, Y - 22, 3);
  // ortada kademeli baklava zinciri + iki yanda glif dizileri
  const mY = Y / 2;
  const adet = 15;
  for (let k = 0; k < adet; k++) {
    const mx = ((k + 0.5) / adet) * G;
    const orta = k === (adet - 1) / 2;
    const olcek = orta ? 34 : 22;
    const tohum = ONAYLI_TOHUMLAR[(k * 7 + 4) % ONAYLI_TOHUMLAR.length];
    g.strokeStyle = '#04050a';
    g.fillStyle = '#04050a';
    g.lineWidth = orta ? 7 : 5;
    glifCiz(g, tohum, mx, mY, olcek);
    i.strokeStyle = orta ? tema.kasa : k % 2 ? tema.ikincil : tema.neon;
    i.fillStyle = i.strokeStyle;
    i.globalAlpha = orta ? 0.6 : 0.42;
    i.lineWidth = orta ? 3 : 2;
    glifCiz(i, tohum, mx, mY, olcek);
    i.globalAlpha = 1;
    // aralarda çift çentik
    const bx = ((k + 1) / adet) * G;
    if (k < adet - 1) {
      g.strokeStyle = 'rgba(140,160,230,0.14)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(bx - 4, mY - 14);
      g.lineTo(bx - 4, mY + 14);
      g.moveTo(bx + 4, mY - 14);
      g.lineTo(bx + 4, mY + 14);
      g.stroke();
    }
  }
  for (let x = 20; x < G; x += 64) {
    percin(g, x, 9, 4);
    percin(g, x, Y - 10, 4);
  }
  return { renk: doku(rc), isima: doku(ic) };
}

// ---------------------------------------------------------------- niş (arka pencere) ve kadran
/** Nişin arka duvarı: koyu, ortası çok az aydınlık, eş merkezli oyma halkalar (kasa kapısı izlenimi). */
export function nisArkaDokusu(tema: Tema): CanvasTexture {
  const S = 512;
  const [c, g] = tuval(S, S);
  const r = tohumlu(37);
  g.fillStyle = '#06070e';
  g.fillRect(0, 0, S, S);
  const d = g.createRadialGradient(S / 2, S * 0.48, 10, S / 2, S * 0.48, S * 0.62);
  d.addColorStop(0, '#171230');
  d.addColorStop(0.55, '#0b0c1a');
  d.addColorStop(1, '#040509');
  g.fillStyle = d;
  g.fillRect(0, 0, S, S);
  metalGurultu(g, S, S, r, 300, 0.035);
  // kasa kapısı: büyük oyma halkalar ve sürgü yuvaları
  g.lineWidth = 3;
  for (const rr of [232, 214, 150]) {
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.beginPath();
    g.arc(S / 2, S * 0.48, rr, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(130,120,220,0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(S / 2, S * 0.48 + 2, rr, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 3;
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const x = S / 2 + Math.cos(a) * 224;
    const y = S * 0.48 + Math.sin(a) * 224;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = '#030408';
    g.fillRect(-14, -7, 28, 14);
    g.fillStyle = 'rgba(130,140,220,0.10)';
    g.fillRect(-14, 6, 28, 1);
    g.restore();
  }
  // köşelerde ince ızgara ve sönük glifler (uzak duvar)
  g.strokeStyle = `rgba(176,77,255,0.07)`;
  g.fillStyle = g.strokeStyle;
  g.lineWidth = 2;
  for (const [x, y] of [
    [50, 52],
    [S - 50, 52],
    [50, S - 50],
    [S - 50, S - 50],
  ])
    glifCiz(g, ONAYLI_TOHUMLAR[Math.floor(r() * ONAYLI_TOHUMLAR.length)], x, y, 26);
  golgeKenar(g, S, S, 0.6);
  void tema;
  return doku(c);
}

/**
 * Döner kadran halkası (toplamalı karışım, düşük opaklıkla kullanılır).
 * Kasa kapısı kadranı: çentikler + rakam yerine uydurma glifler. Mistik/dini bir düzen yok.
 * 'dis' (Ajan 13, tur 4): çentikler dokuda değil, Glif Patlaması göstergesinde (gosterge.ts) dolar; doku yalnızca
 * göstergeyi çevreleyen iki halkayı ve içerideki glif sırasını taşır.
 */
export function kadranDokusu(tema: Tema, tur: 'dis' | 'ic' | 'zemin'): CanvasTexture {
  const S = tur === 'ic' ? 256 : 512;
  const [c, g] = tuval(S, S);
  const m = S / 2;
  g.clearRect(0, 0, S, S);
  g.lineCap = 'round';
  const renk = tur === 'ic' ? tema.ikincil : tema.neon;
  if (tur === 'dis' || tur === 'zemin') {
    g.strokeStyle = renk;
    g.globalAlpha = 0.55;
    g.lineWidth = S * 0.006;
    for (const rr of tur === 'dis' ? [0.95, 0.72] : [0.97, 0.9, 0.7]) {
      g.beginPath();
      g.arc(m, m, m * rr, 0, Math.PI * 2);
      g.stroke();
    }
    // çentikler: her 4.'sü uzun (yalnızca zemin kadranında; arka kadranda göstergenin çentikleri var)
    const n = tur === 'zemin' ? 96 : 0;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const uzun = k % 4 === 0;
      const r0 = m * 0.9;
      const r1 = m * (uzun ? 0.82 : 0.86);
      g.globalAlpha = uzun ? 0.6 : 0.35;
      g.lineWidth = S * (uzun ? 0.006 : 0.004);
      g.beginPath();
      g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
      g.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1);
      g.stroke();
    }
    // glif sırası (rakam yerine)
    const gn = 12;
    for (let k = 0; k < gn; k++) {
      const a = (k / gn) * Math.PI * 2;
      g.strokeStyle = k % 3 === 0 ? tema.kasa : renk;
      g.fillStyle = g.strokeStyle;
      g.globalAlpha = 0.7;
      g.lineWidth = S * 0.006;
      const gr = tur === 'dis' ? 0.63 : 0.76;
      glifCiz(g, ONAYLI_TOHUMLAR[k % ONAYLI_TOHUMLAR.length], m + Math.cos(a) * m * gr, m + Math.sin(a) * m * gr, S * 0.035, a + Math.PI / 2);
    }
  } else {
    // iç halka: yarım ay biçimli sürgü dişleri + ortada büyük glif
    g.strokeStyle = renk;
    g.fillStyle = renk;
    g.globalAlpha = 0.6;
    g.lineWidth = S * 0.012;
    g.beginPath();
    g.arc(m, m, m * 0.92, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      g.lineWidth = S * 0.03;
      g.globalAlpha = 0.45;
      g.beginPath();
      g.arc(m, m, m * 0.8, a0 + 0.12, a0 + Math.PI / 3 - 0.12);
      g.stroke();
    }
    g.globalAlpha = 0.9;
    g.lineWidth = S * 0.028;
    glifCiz(g, ONAYLI_TOHUMLAR[4], m, m, S * 0.3);
  }
  g.globalAlpha = 1;
  return doku(c);
}

// ---------------------------------------------------------------- itici ön yüzü
export function iticiOnDokusu(tema: Tema): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 512;
  const Y = 64;
  const [rc, g] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  const r = tohumlu(17);
  g.fillStyle = '#1a2140';
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 200, 0.07);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  // dikey kanallar (ızgara) + aralarında küçük glif plakaları
  for (let k = 0; k < 16; k++) {
    const x = 16 + k * 31;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x, 14, 10, Y - 28);
    g.fillStyle = 'rgba(160,180,240,0.10)';
    g.fillRect(x, Y - 15, 10, 1);
  }
  for (let k = 0; k < 4; k++) {
    const x = (k + 0.5) * (G / 4);
    i.strokeStyle = tema.neon;
    i.fillStyle = tema.neon;
    i.globalAlpha = 0.35;
    i.lineWidth = 1.5;
    glifCiz(i, ONAYLI_TOHUMLAR[(k * 3 + 1) % ONAYLI_TOHUMLAR.length], x, Y / 2, 12);
  }
  i.globalAlpha = 1;
  return { renk: doku(rc), isima: doku(ic) };
}

// ---------------------------------------------------------------- kasa haznesi
/** Hazne iç tabanı ve duvarları: sıcak, loş metal; aşağı bakan oyma oklar. */
export function hazneIcDokusu(tema: Tema): CanvasTexture {
  const G = 512;
  const Y = 128;
  const [c, g] = tuval(G, Y);
  const r = tohumlu(41);
  const d = g.createLinearGradient(0, 0, 0, Y);
  d.addColorStop(0, '#120d08');
  d.addColorStop(1, '#070508');
  g.fillStyle = d;
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 220, 0.05);
  // ince çapraz oluklar (kayma yüzeyi)
  g.strokeStyle = 'rgba(255,207,90,0.05)';
  g.lineWidth = 2;
  for (let x = -Y; x < G; x += 18) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + Y, Y);
    g.stroke();
  }
  golgeKenar(g, G, Y, 0.55);
  void tema;
  return doku(c);
}

/** Hazne ön dudağı (altın şeritli kenar plakası): glif dizisi + perçin. */
export function hazneDudakDokusu(tema: Tema): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 1024;
  const Y = 64;
  const [rc, g] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  const r = tohumlu(43);
  g.fillStyle = '#14110c';
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 300, 0.06);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  yarik(g, 0, 8, G, 8, 2);
  yarik(g, 0, Y - 10, G, Y - 10, 2);
  const adet = 18;
  for (let k = 0; k < adet; k++) {
    const x = ((k + 0.5) / adet) * G;
    const tohum = ONAYLI_TOHUMLAR[(k * 4 + 3) % ONAYLI_TOHUMLAR.length];
    g.strokeStyle = '#040302';
    g.fillStyle = '#040302';
    g.lineWidth = 4;
    glifCiz(g, tohum, x, Y / 2, 13);
    i.strokeStyle = tema.kasa;
    i.fillStyle = tema.kasa;
    i.globalAlpha = 0.4;
    i.lineWidth = 1.5;
    glifCiz(i, tohum, x, Y / 2, 13);
    i.globalAlpha = 1;
    percin(g, ((k + 1) / adet) * G, Y / 2, 3.5);
  }
  return { renk: doku(rc), isima: doku(ic) };
}

/** Ön tezgâh (hazne önündeki el dayama yüzeyi): koyu; HUD bunun üstünde okunur kalmalı. */
export function onTezgahDokusu(tema: Tema): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 512;
  const Y = 160;
  const [rc, g] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  const r = tohumlu(53);
  const d = g.createLinearGradient(0, 0, 0, Y);
  d.addColorStop(0, '#11141f');
  d.addColorStop(1, '#07080e');
  g.fillStyle = d;
  g.fillRect(0, 0, G, Y);
  metalGurultu(g, G, Y, r, 360, 0.05);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  // iki el dayama pedi (kauçuk: daha mat, ince kabartma çizgili)
  for (const x0 of [26, G - 26 - 150]) {
    g.fillStyle = '#07080c';
    g.beginPath();
    g.roundRect(x0, 36, 150, 84, 16);
    g.fill();
    g.strokeStyle = 'rgba(140,160,230,0.10)';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let y = 48; y < 112; y += 8) {
      g.beginPath();
      g.moveTo(x0 + 12, y);
      g.lineTo(x0 + 138, y);
      g.stroke();
    }
  }
  // orta jeton plakası: yarık + çevresinde glif halkası
  const mx = G / 2;
  const my = 78;
  g.fillStyle = '#0d0f19';
  g.beginPath();
  g.roundRect(mx - 62, my - 46, 124, 92, 12);
  g.fill();
  g.strokeStyle = 'rgba(160,180,240,0.09)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#020204';
  g.fillRect(mx - 5, my - 28, 10, 56);
  i.strokeStyle = tema.kasa;
  i.globalAlpha = 0.35;
  i.lineWidth = 2;
  i.beginPath();
  i.roundRect(mx - 9, my - 32, 18, 64, 5);
  i.stroke();
  i.globalAlpha = 1;
  for (const [sx, tohum] of [
    [-38, ONAYLI_TOHUMLAR[1]],
    [38, ONAYLI_TOHUMLAR[6]],
  ] as const) {
    g.strokeStyle = '#030305';
    g.fillStyle = '#030305';
    g.lineWidth = 4;
    glifCiz(g, tohum, mx + sx, my, 14);
    i.strokeStyle = tema.neon;
    i.fillStyle = tema.neon;
    i.globalAlpha = 0.3;
    i.lineWidth = 1.5;
    glifCiz(i, tohum, mx + sx, my, 14);
    i.globalAlpha = 1;
  }
  // ön kenara yakın ince kakma çizgi
  i.strokeStyle = tema.ikincil;
  i.globalAlpha = 0.3;
  i.lineWidth = 2;
  i.beginPath();
  i.moveTo(10, Y - 14);
  i.lineTo(G - 10, Y - 14);
  i.stroke();
  i.globalAlpha = 1;
  yarik(g, 0, 14, G, 14, 2);
  for (let x = 12; x < G; x += 50) percin(g, x, 7, 3.5);
  return { renk: doku(rc), isima: doku(ic) };
}

// ---------------------------------------------------------------- oda
/** Salonun zemini: koyu karo, aralarında çok sönük derz çizgisi. */
export function odaZeminDokusu(): CanvasTexture {
  const S = 128;
  const [c, g] = tuval(S, S);
  const r = tohumlu(61);
  g.fillStyle = '#06070d';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      g.fillStyle = `rgba(${20 + r() * 10},${22 + r() * 10},${40 + r() * 16},0.35)`;
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
    }
  g.strokeStyle = 'rgba(100,110,180,0.10)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 62, 62);
  g.strokeRect(65, 65, 62, 62);
  g.strokeRect(65, 1, 62, 62);
  g.strokeRect(1, 65, 62, 62);
  return doku(c, 18, 18);
}

/** Sahne arka planı: yukarıda çok hafif mor sis, altta koyu. */
export function arkaPlanDokusu(): CanvasTexture {
  const [c, g] = tuval(16, 256);
  const d = g.createLinearGradient(0, 0, 0, 256);
  d.addColorStop(0, '#0a0a1a');
  d.addColorStop(0.45, '#07081a');
  d.addColorStop(1, '#04050a');
  g.fillStyle = d;
  g.fillRect(0, 0, 16, 256);
  return doku(c);
}

/** Yumuşak yuvarlak leke (ışık havuzu ya da sis için; toplamalı karışımla). */
export function lekeDokusu(renk: string): CanvasTexture {
  const S = 128;
  const [c, g] = tuval(S, S);
  const d = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  d.addColorStop(0, renk);
  d.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = d;
  g.fillRect(0, 0, S, S);
  return doku(c);
}

/** Cam üstünde çok ince çapraz yansıma çizgileri. */
export function camYansimaDokusu(): CanvasTexture {
  const S = 256;
  const [c, g] = tuval(S, S);
  g.clearRect(0, 0, S, S);
  for (const [x, w, a] of [
    [40, 26, 0.5],
    [86, 8, 0.35],
    [170, 14, 0.25],
  ] as const) {
    g.fillStyle = `rgba(200,230,255,${a})`;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + w, 0);
    g.lineTo(x + w - 120, S);
    g.lineTo(x - 120, S);
    g.closePath();
    g.fill();
  }
  return doku(c);
}

/**
 * Kasa haznesinin camı: koyu-soğuk yarı saydam cam, çok ince çapraz yansımalar, arka kenarda ince açık hat
 * ve ön kenara yakın sönük glif dizisi. Altındaki süs yığını "camın arkasındaki loş hazine" gibi okunur.
 */
export function hazneCamDokusu(tema: Tema): CanvasTexture {
  const G = 512;
  const Y = 128;
  const [c, g] = tuval(G, Y);
  g.clearRect(0, 0, G, Y);
  const d = g.createLinearGradient(0, 0, 0, Y);
  d.addColorStop(0, 'rgba(5,11,30,0.6)');
  d.addColorStop(1, 'rgba(12,22,50,0.45)');
  g.fillStyle = d;
  g.fillRect(0, 0, G, Y);
  // çapraz yansıma şeritleri
  for (const [x, w, a] of [
    [60, 30, 0.07],
    [110, 8, 0.05],
    [300, 46, 0.05],
    [370, 10, 0.06],
  ] as const) {
    g.fillStyle = `rgba(170,205,255,${a})`;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + w, 0);
    g.lineTo(x + w - 60, Y);
    g.lineTo(x - 60, Y);
    g.closePath();
    g.fill();
  }
  // arka kenar (oyun alanı tarafı): ince açık cam kenarı
  g.fillStyle = 'rgba(170,215,255,0.35)';
  g.fillRect(0, 0, G, 2);
  g.fillStyle = 'rgba(170,215,255,0.12)';
  g.fillRect(0, 3, G, 3);
  // ön kenara yakın sönük glif dizisi (camın üstüne kazınmış)
  g.strokeStyle = tema.neon;
  g.fillStyle = tema.neon;
  g.globalAlpha = 0.12;
  g.lineWidth = 1.5;
  for (let k = 0; k < 12; k++) glifCiz(g, ONAYLI_TOHUMLAR[(k * 5 + 1) % ONAYLI_TOHUMLAR.length], ((k + 0.5) / 12) * G, Y - 18, 9);
  g.globalAlpha = 1;
  return doku(c);
}
