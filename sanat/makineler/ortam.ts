// Ajan 25 — Makinenin çevresi: loş salon zemini, zeminde çok sönük dönen kasa kadranı ve yavaş süzülen toz.
// Hepsi oyun alanından daha karanlıktır; geniş ekranda (yatay) makinenin iki yanını doldurur.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Color,
} from 'three';
import type { MakineTanim } from '../../oyun/src/veri';
import { kadranDokusu, odaZeminDokusu, tohumlu } from './dokular';

const TOZ_KOSE = /* glsl */ `
uniform float uZaman;
uniform float uOlcek;
attribute vec2 aralik;   // (alt y, yükseklik)
attribute float tohum;
varying float vAlfa;
void main() {
  vec3 p = position;
  float hiz = 0.08 + 0.12 * fract(tohum * 7.31);
  float y = mod(p.y - aralik.x + uZaman * hiz, aralik.y);
  p.y = aralik.x + y;
  p.x += sin(uZaman * 0.31 + tohum * 6.283) * 0.25;
  p.z += cos(uZaman * 0.23 + tohum * 4.1) * 0.2;
  float uc = smoothstep(0.0, 0.15, y / aralik.y) * smoothstep(1.0, 0.8, y / aralik.y);
  vAlfa = uc * (0.55 + 0.45 * sin(uZaman * 0.9 + tohum * 19.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (1.0 + 1.6 * fract(tohum * 3.7)) * uOlcek * (38.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const TOZ_PARCA = /* glsl */ `
uniform vec3 uRenk;
varying float vAlfa;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  gl_FragColor = vec4(uRenk, smoothstep(0.5, 0.05, r) * vAlfa * 0.4);
}`;

export interface Ortam {
  grup: Group;
  guncelle(dt: number): void;
}

/** Toz kutusu: [xMin, xMax, yMin, yMax, zMin, zMax, adet]. */
type TozKutusu = [number, number, number, number, number, number, number];

export function ortamKur(m: MakineTanim, nisKutusu: TozKutusu): Ortam {
  const o = m.olcu;
  const t = m.tema;
  const grup = new Group();
  const zeminY = -7;

  // Salon zemini (ışıksız; sis uzakta karartır)
  const zemin = new Mesh(new PlaneGeometry(90, 90), new MeshBasicMaterial({ map: odaZeminDokusu(), color: '#9aa0c0' }));
  zemin.rotation.x = -Math.PI / 2;
  zemin.position.set(0, zeminY, -4);
  grup.add(zemin);

  // Zemindeki dev kasa kadranı: makinenin çevresinde çok yavaş döner (yatay ekranda iki yanda görünür)
  const kadranMalz = new MeshBasicMaterial({
    map: kadranDokusu(t, 'zemin'),
    transparent: true,
    opacity: 0.075,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const kadran = new Mesh(new PlaneGeometry(30, 30), kadranMalz);
  kadran.rotation.x = -Math.PI / 2;
  kadran.position.set(0, zeminY + 0.02, o.zeminArkaZ + (o.zeminOnZ - o.zeminArkaZ) / 2);
  grup.add(kadran);

  // Toz: niş içinde az, salonda daha seyrek ama geniş
  const kutular: TozKutusu[] = [nisKutusu, [-22, 22, zeminY, 10, -24, 8, 110]];
  const toplam = kutular.reduce((a, k) => a + k[6], 0);
  const konum = new Float32Array(toplam * 3);
  const aralik = new Float32Array(toplam * 2);
  const tohum = new Float32Array(toplam);
  const r = tohumlu(97);
  let i = 0;
  const yarimG = o.genislik / 2 + 0.8;
  kutular.forEach(([x0, x1, y0, y1, z0, z1, adet], kutuNo) => {
    const salon = kutuNo === 1;
    for (let k = 0; k < adet; k++) {
      let x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      // salon tozları makine gövdesinin içine düşmesin
      if (salon && Math.abs(x) < yarimG && z > o.zeminArkaZ - 1 && z < o.zeminOnZ + 5) x = Math.sign(x || 1) * (yarimG + r() * 10);
      konum[i * 3] = x;
      konum[i * 3 + 1] = y0 + r() * (y1 - y0);
      konum[i * 3 + 2] = z;
      aralik[i * 2] = y0;
      aralik[i * 2 + 1] = y1 - y0;
      tohum[i] = r();
      i++;
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(konum, 3));
  g.setAttribute('aralik', new BufferAttribute(aralik, 2));
  g.setAttribute('tohum', new BufferAttribute(tohum, 1));
  const tozMalz = new ShaderMaterial({
    vertexShader: TOZ_KOSE,
    fragmentShader: TOZ_PARCA,
    uniforms: { uZaman: { value: 0 }, uOlcek: { value: Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1)) }, uRenk: { value: new Color('#9fb6ff') } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const toz = new Points(g, tozMalz);
  toz.frustumCulled = false;
  grup.add(toz);

  let zaman = 0;
  return {
    grup,
    guncelle(dt: number) {
      zaman += dt;
      tozMalz.uniforms.uZaman.value = zaman;
      kadran.rotation.z = zaman * 0.012;
    },
  };
}
