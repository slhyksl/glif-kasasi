// Ajan 26 — Efekt Sanatçısı. Havuzlanmış kıvılcım parçacıkları (çöp üretmez).
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';

const GOLGELENDIRICI_KOSE = /* glsl */ `
attribute float boyut;
attribute vec3 renk;
attribute float omur;
varying vec3 vRenk;
varying float vOmur;
void main() {
  vRenk = renk;
  vOmur = omur;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = boyut * omur * (300.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const GOLGELENDIRICI_PARCA = /* glsl */ `
varying vec3 vRenk;
varying float vOmur;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  if (r > 0.5) discard;
  float a = smoothstep(0.5, 0.0, r) * vOmur;
  gl_FragColor = vec4(vRenk * (0.8 + 0.5 * vOmur), a * 0.85);
}`;

export class Parcaciklar {
  readonly nesne: Points;
  private readonly konum: Float32Array;
  private readonly hiz: Float32Array;
  private readonly renk: Float32Array;
  private readonly boyut: Float32Array;
  private readonly omur: Float32Array;
  private readonly sure: Float32Array;
  private sira = 0;
  private readonly c = new Color();
  carpan = 1;

  constructor(private readonly kapasite = 700) {
    this.konum = new Float32Array(kapasite * 3);
    this.hiz = new Float32Array(kapasite * 3);
    this.renk = new Float32Array(kapasite * 3);
    this.boyut = new Float32Array(kapasite);
    this.omur = new Float32Array(kapasite);
    this.sure = new Float32Array(kapasite).fill(1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.konum, 3));
    g.setAttribute('renk', new BufferAttribute(this.renk, 3));
    g.setAttribute('boyut', new BufferAttribute(this.boyut, 1));
    g.setAttribute('omur', new BufferAttribute(this.omur, 1));
    const m = new ShaderMaterial({
      vertexShader: GOLGELENDIRICI_KOSE,
      fragmentShader: GOLGELENDIRICI_PARCA,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.nesne = new Points(g, m);
    this.nesne.frustumCulled = false;
  }

  /** Bir noktadan kıvılcım saçar. yon: ortalama hız yönü. */
  sac(x: number, y: number, z: number, adet: number, renk: string, hizGucu: number, yonX = 0, yonY = 1, yonZ = 0, boyut = 0.5, sure = 0.7): void {
    this.c.set(renk);
    const n = Math.max(0, Math.round(adet * this.carpan));
    for (let k = 0; k < n; k++) {
      const i = this.sira;
      this.sira = (this.sira + 1) % this.kapasite;
      const j = i * 3;
      this.konum[j] = x;
      this.konum[j + 1] = y;
      this.konum[j + 2] = z;
      const rx = Math.random() * 2 - 1;
      const ry = Math.random() * 2 - 1;
      const rz = Math.random() * 2 - 1;
      const h = hizGucu * (0.4 + Math.random() * 0.8);
      this.hiz[j] = (yonX + rx * 0.8) * h;
      this.hiz[j + 1] = (yonY + ry * 0.6) * h;
      this.hiz[j + 2] = (yonZ + rz * 0.8) * h;
      this.renk[j] = this.c.r;
      this.renk[j + 1] = this.c.g;
      this.renk[j + 2] = this.c.b;
      this.boyut[i] = boyut * (0.6 + Math.random() * 0.8);
      this.sure[i] = sure * (0.6 + Math.random() * 0.8);
      this.omur[i] = 1;
    }
  }

  /** Yatay düzlemde halka biçiminde saçılan kıvılcımlar (birleşme, patlama). */
  halka(x: number, y: number, z: number, adet: number, renk: string, hizGucu: number, boyut = 0.5, sure = 0.6): void {
    this.c.set(renk);
    const n = Math.max(0, Math.round(adet * this.carpan));
    for (let k = 0; k < n; k++) {
      const i = this.sira;
      this.sira = (this.sira + 1) % this.kapasite;
      const j = i * 3;
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.2;
      this.konum[j] = x;
      this.konum[j + 1] = y;
      this.konum[j + 2] = z;
      const h = hizGucu * (0.85 + Math.random() * 0.3);
      this.hiz[j] = Math.cos(a) * h;
      this.hiz[j + 1] = 2 + Math.random() * 2;
      this.hiz[j + 2] = Math.sin(a) * h;
      this.renk[j] = this.c.r;
      this.renk[j + 1] = this.c.g;
      this.renk[j + 2] = this.c.b;
      this.boyut[i] = boyut;
      this.sure[i] = sure;
      this.omur[i] = 1;
    }
  }

  guncelle(dt: number): void {
    for (let i = 0; i < this.kapasite; i++) {
      if (this.omur[i] <= 0) continue;
      const j = i * 3;
      this.hiz[j + 1] -= 14 * dt;
      this.hiz[j] *= 1 - 1.5 * dt;
      this.hiz[j + 2] *= 1 - 1.5 * dt;
      this.konum[j] += this.hiz[j] * dt;
      this.konum[j + 1] += this.hiz[j + 1] * dt;
      this.konum[j + 2] += this.hiz[j + 2] * dt;
      this.omur[i] = Math.max(0, this.omur[i] - dt / this.sure[i]);
    }
    const g = this.nesne.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.renk.needsUpdate = true;
    g.attributes.boyut.needsUpdate = true;
    g.attributes.omur.needsUpdate = true;
  }
}
