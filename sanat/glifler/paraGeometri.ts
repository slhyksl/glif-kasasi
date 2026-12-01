// Ajan 24 — Para geometrisi: pahlı (yuvarlatılmış) kenar, isteğe bağlı fisto (dilimli) dış hat ya da düz kenarlı çokgen.
// Gruplar CylinderGeometry ile aynıdır: 0 yan, 1 üst yüz, 2 alt yüz. Eksen Y; üst/alt yüz UV'leri düzlemseldir
// (u = x / 2Rmax + 0,5), böylece yüz dokusu dış hatla birebir örtüşür ve doku üretici aynı dış hat işlevini kullanır.
import { BufferGeometry, Float32BufferAttribute } from 'three';

export interface DisHat {
  /** 0 = daire. >0: fisto sayısı (yuvarlak dilimler, içe sivri girintiler). */
  dilim: number;
  /** Fisto derinliği (yarıçap oranı). */
  dilimDerinlik: number;
  /** >0: düz kenarlı çokgen köşe sayısı (ör. 6 = altıgen). Köşeler Rmax'tadır. */
  kose: number;
}

export const DAIRE: DisHat = { dilim: 0, dilimDerinlik: 0, kose: 0 };

/**
 * Dış hattın yarıçap çarpanı (Rmax = 1). `a` açısı +Z'den +X'e doğru ölçülür (x = sin a, z = cos a).
 * Doku tarafında aynı açı tuvalde yukarıdan saat yönünde ölçülür.
 */
export function disHatCarpani(h: DisHat, a: number): number {
  if (h.kose > 0) {
    const dilimAci = (Math.PI * 2) / h.kose;
    const yerel = ((a % dilimAci) + dilimAci) % dilimAci;
    return Math.cos(Math.PI / h.kose) / Math.cos(yerel - Math.PI / h.kose);
  }
  if (h.dilim > 0) return 1 - h.dilimDerinlik * (1 - Math.abs(Math.cos((h.dilim * a) / 2)));
  return 1;
}

export interface ParaGeoSecenek {
  /** Taban yarıçap (fizik çarpıcısıyla aynı). */
  yaricap: number;
  kalinlik: number;
  /** Dış hattın en uç noktasının yarıçapa oranı (altıgen köşeleri için > 1 olabilir). */
  disOran?: number;
  hat?: DisHat;
  /** Yuvarlak dış hatta örnek sayısı (çokgende yok sayılır). */
  segment?: number;
  /** Kenar pahı (yuvarlatma) boyu. */
  pah?: number;
  /** Pah yayındaki ara halka sayısı (0 = tek bant, normaller yine yumuşak). */
  pahAdim?: number;
}

interface Ornek {
  x: number;
  z: number;
  /** gölgelendirme normali (dışa, 2B) */
  nx: number;
  nz: number;
  /** pah için içe kayma yönü (çokgen köşelerinde gönye) */
  mx: number;
  mz: number;
  u: number;
}

function disHatOrnekleri(h: DisHat, rMax: number, segment: number): Ornek[] {
  const o: Ornek[] = [];
  if (h.kose > 0) {
    const n = h.kose;
    const kosePt = (i: number) => {
      const a = (i / n) * Math.PI * 2;
      return [Math.sin(a) * rMax, Math.cos(a) * rMax];
    };
    const kenarNormali = (i: number) => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return [Math.sin(a), Math.cos(a)];
    };
    for (let i = 0; i < n; i++) {
      const [ax, az] = kosePt(i);
      const [bx, bz] = kosePt(i + 1);
      const [nx, nz] = kenarNormali(i);
      // gönye: köşede iki kenar normalinin ortası, pah her iki kenardan da aynı uzaklıkta kalsın
      const gonye = (j: number) => {
        const [px, pz] = kenarNormali(j - 1);
        const [qx, qz] = kenarNormali(j);
        const d = 1 + px * qx + pz * qz;
        return [(px + qx) / d, (pz + qz) / d];
      };
      const [m1x, m1z] = gonye(i);
      const [m2x, m2z] = gonye(i + 1);
      o.push({ x: ax, z: az, nx, nz, mx: m1x, mz: m1z, u: i / n });
      o.push({ x: bx, z: bz, nx, nz, mx: m2x, mz: m2z, u: (i + 1) / n });
    }
    return o;
  }
  const p = (a: number) => {
    const r = disHatCarpani(h, a) * rMax;
    return [Math.sin(a) * r, Math.cos(a) * r];
  };
  for (let i = 0; i <= segment; i++) {
    const a = (i / segment) * Math.PI * 2;
    const [x, z] = p(a);
    // teğet (sayısal) → dışa normal
    const e = 1e-3;
    const [x1, z1] = p(a - e);
    const [x2, z2] = p(a + e);
    let tx = x2 - x1;
    let tz = z2 - z1;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    // a artarken nokta (sin, cos) yönünde döner; dış normal = (tz, -tx)
    let nx = tz;
    let nz = -tx;
    if (nx * x + nz * z < 0) {
      nx = -nx;
      nz = -nz;
    }
    // fisto girintisinde (sivri uç) normaller yumuşatılmasın diye radyal yönle karıştır
    const rl = Math.hypot(x, z) || 1;
    const mx = x / rl;
    const mz = z / rl;
    o.push({ x, z, nx, nz, mx, mz, u: i / segment });
  }
  return o;
}

/** Para geometrisi üretir. Gruplar: 0 yan (pah + duvar), 1 üst, 2 alt. */
export function paraGeometrisi(s: ParaGeoSecenek): BufferGeometry {
  const hat = s.hat ?? DAIRE;
  const rMax = s.yaricap * (s.disOran ?? 1);
  const h = s.kalinlik / 2;
  const b = Math.min(s.pah ?? 0.03, h * 0.8);
  const adim = Math.max(0, s.pahAdim ?? 0);
  const segment = Math.max(6, s.segment ?? 40);
  const ornek = disHatOrnekleri(hat, rMax, hat.dilim > 0 ? Math.max(segment, hat.dilim * 6) : segment);

  const konum: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const yanIndis: number[] = [];
  const ustIndis: number[] = [];
  const altIndis: number[] = [];
  const kd = (v: number) => v / (2 * rMax) + 0.5;

  // Yan profil: üst pah yayı (t: 0 → π/2), duvar, alt pah yayı (t: π/2 → 0)
  const profil: { iceKayma: number; y: number; nr: number; ny: number; v: number }[] = [];
  for (let k = 0; k <= adim + 1; k++) {
    const t = (k / (adim + 1)) * (Math.PI / 2);
    profil.push({ iceKayma: b - b * Math.sin(t), y: h - b + b * Math.cos(t), nr: Math.sin(t), ny: Math.cos(t), v: 1 - (k / (adim + 1)) * 0.2 });
  }
  for (let k = adim + 1; k >= 0; k--) {
    const t = (k / (adim + 1)) * (Math.PI / 2);
    profil.push({ iceKayma: b - b * Math.sin(t), y: -h + b - b * Math.cos(t), nr: Math.sin(t), ny: -Math.cos(t), v: (k / (adim + 1)) * 0.2 });
  }
  const yanBas = 0;
  for (const o of ornek) {
    for (const p of profil) {
      const x = o.x - o.mx * p.iceKayma;
      const z = o.z - o.mz * p.iceKayma;
      konum.push(x, p.y, z);
      const nl = Math.hypot(o.nx * p.nr, p.ny, o.nz * p.nr) || 1;
      normal.push((o.nx * p.nr) / nl, p.ny / nl, (o.nz * p.nr) / nl);
      uv.push(o.u, p.v);
    }
  }
  const P = profil.length;
  for (let i = 0; i < ornek.length - 1; i++) {
    // çokgende kenarlar arası (aynı köşe, farklı normal) bant sıfır alanlıdır; atla
    if (hat.kose > 0 && i % 2 === 1) continue;
    for (let j = 0; j < P - 1; j++) {
      const a = yanBas + i * P + j;
      const bb = yanBas + (i + 1) * P + j;
      const c = a + 1;
      const d = bb + 1;
      yanIndis.push(a, c, bb, bb, c, d);
    }
  }
  // Çokgen dış hat kapalı değil (son kenar ilk köşeye dönüyor) → örnekler zaten kapalı; daire örnekleri de 0..segment.

  // Üst ve alt yüz: merkez + iç (pahtan sonraki) halka
  const yuz = (y: number, ny: number, hedef: number[]) => {
    const merkez = konum.length / 3;
    konum.push(0, y, 0);
    normal.push(0, ny, 0);
    uv.push(0.5, 0.5);
    const bas = konum.length / 3;
    const halka = hat.kose > 0 ? ornek.filter((_, i) => i % 2 === 0) : ornek.slice(0, -1);
    for (const o of halka) {
      const x = o.x - o.mx * b;
      const z = o.z - o.mz * b;
      konum.push(x, y, z);
      normal.push(0, ny, 0);
      // üstten bakınca: u = x, v = -z (tuvalde yukarı = -z); alttan bakınca ayna olmasın diye x ters
      uv.push(ny > 0 ? kd(x) : 1 - kd(x), kd(-z) );
    }
    const n = halka.length;
    for (let i = 0; i < n; i++) {
      const p = bas + i;
      const q = bas + ((i + 1) % n);
      if (ny > 0) hedef.push(merkez, p, q);
      else hedef.push(merkez, q, p);
    }
  };
  yuz(h, 1, ustIndis);
  yuz(-h, -1, altIndis);

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(konum, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex([...yanIndis, ...ustIndis, ...altIndis]);
  geo.addGroup(0, yanIndis.length, 0);
  geo.addGroup(yanIndis.length, ustIndis.length, 1);
  geo.addGroup(yanIndis.length + ustIndis.length, altIndis.length, 2);
  geo.computeBoundingSphere();
  return geo;
}

/** Bir geometrinin üçgen sayısı (bütçe testi için). */
export function ucgenSayisi(geo: BufferGeometry): number {
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}
