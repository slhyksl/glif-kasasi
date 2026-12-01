// Ajan 26 (Ajan 25 üstlendi) — Efekt Sanatçısı. Havuzlanmış kıvılcım parçacıkları (çöp üretmez).
// Tatmin hissi ışık patlamasıyla değil biçim ve hareketle verilir:
//  - hızlı parçacıklar hız yönünde uzayan çizgiye döner (kuyruk), yavaşlar noktaya döner,
//  - biçimler: yumuşak nokta, dört kollu pırıltı, dönen baklava kıymığı (glif parçası), genişleyen halka,
//  - halka() çağrısı yatay düzlemde dönerek genişleyen ince bir "mühür" dalgası da bırakır (havuzlu, en çok 10).
// Renkler toplamalı karışımla ama düşük opaklıkla çizilir; parlaklık eşiği (bloom) aşılmaz.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  SRGBColorSpace,
  ShaderMaterial,
} from 'three';

const GOLGELENDIRICI_KOSE = /* glsl */ `
attribute float boyut;
attribute vec3 renk;
attribute float omur;
attribute float sekil;
attribute float aci;
attribute vec3 hiz;
uniform float uOlcek;
varying vec3 vRenk;
varying float vOmur;
varying float vSekil;
varying float vAci;
varying float vUzama;
void main() {
  if (omur <= 0.0) {
    // ölü parçacık: hiç piksel üretmesin
    gl_PointSize = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vRenk = vec3(0.0); vOmur = 0.0; vSekil = 0.0; vAci = 0.0; vUzama = 0.0;
    return;
  }
  vRenk = renk;
  vOmur = omur;
  vSekil = sekil;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 p0 = projectionMatrix * mv;
  float b = boyut * (300.0 / -mv.z) * uOlcek;
  if (sekil < 0.5) {
    // nokta: ekrandaki hız yönünde uzar
    vec4 p1 = projectionMatrix * (modelViewMatrix * vec4(position + hiz * 0.035, 1.0));
    // NDC farkını en-boy oranıyla piksel orantılı yap (oran = P[1][1] / P[0][0])
    vec2 d = (p1.xy / p1.w - p0.xy / p0.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
    float u = length(d) * 420.0 / max(b, 1.0);
    vUzama = clamp(u, 0.0, 3.0);
    vAci = atan(d.y, d.x);
    b *= omur;
    gl_PointSize = b * (1.0 + vUzama);
  } else if (sekil < 1.5) {
    // pırıltı: ömür boyunca hafif nabız
    vUzama = 0.0;
    vAci = aci;
    gl_PointSize = b * (0.7 + 0.5 * omur) * 1.6;
  } else if (sekil < 2.5) {
    vUzama = 0.0;
    vAci = aci;
    gl_PointSize = b * (0.5 + 0.5 * omur) * 1.3;
  } else {
    // halka: yaşlandıkça genişler
    vUzama = 0.0;
    vAci = 0.0;
    gl_PointSize = b * (2.4 - 1.6 * omur);
  }
  gl_Position = p0;
}`;

const GOLGELENDIRICI_PARCA = /* glsl */ `
varying vec3 vRenk;
varying float vOmur;
varying float vSekil;
varying float vAci;
varying float vUzama;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  p.y = -p.y;
  float c = cos(vAci);
  float s = sin(vAci);
  p = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
  float a;
  float r = length(p);
  if (vSekil < 0.5) {
    vec2 q = vec2(p.x, p.y * (1.0 + vUzama));
    a = smoothstep(0.5, 0.0, length(q));
  } else if (vSekil < 1.5) {
    float kol = exp(-abs(p.x) * 26.0) + exp(-abs(p.y) * 26.0);
    a = kol * smoothstep(0.5, 0.05, r) * 0.6 + smoothstep(0.12, 0.0, r) * 0.85;
  } else if (vSekil < 2.5) {
    float d = abs(p.x) * 1.35 + abs(p.y);
    a = smoothstep(0.07, 0.0, abs(d - 0.33)) + 0.3 * step(d, 0.33);
  } else {
    a = smoothstep(0.06, 0.0, abs(r - 0.38)) * 0.9;
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(vRenk * (0.55 + 0.5 * vOmur), min(1.0, a) * vOmur * 0.8);
}`;

const NOKTA = 0;
const PIRILTI = 1;
const KIYMIK = 2;
const HALKA = 3;

interface Muhur {
  mesh: Mesh;
  malz: MeshBasicMaterial;
  t: number;
  sure: number;
  yaricap: number;
  gecikme: number;
  donus: number;
}

/** Yatay "mühür" dalgası dokusu: ince iki halka + çentikler + küçük baklavalar. */
function muhurDokusu(): CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const m = S / 2;
  g.clearRect(0, 0, S, S);
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(m, m, m * 0.94, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.globalAlpha = 0.6;
  g.beginPath();
  g.arc(m, m, m * 0.8, 0, Math.PI * 2);
  g.stroke();
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    g.globalAlpha = k % 3 === 0 ? 0.9 : 0.45;
    g.lineWidth = k % 3 === 0 ? 3 : 2;
    g.beginPath();
    g.moveTo(m + Math.cos(a) * m * 0.82, m + Math.sin(a) * m * 0.82);
    g.lineTo(m + Math.cos(a) * m * (k % 3 === 0 ? 0.92 : 0.88), m + Math.sin(a) * m * (k % 3 === 0 ? 0.92 : 0.88));
    g.stroke();
  }
  g.globalAlpha = 0.8;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const x = m + Math.cos(a) * m * 0.68;
    const y = m + Math.sin(a) * m * 0.68;
    g.beginPath();
    g.moveTo(x, y - 7);
    g.lineTo(x + 5, y);
    g.lineTo(x, y + 7);
    g.lineTo(x - 5, y);
    g.closePath();
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export class Parcaciklar {
  readonly nesne: Points;
  private readonly konum: Float32Array;
  private readonly hiz: Float32Array;
  private readonly renk: Float32Array;
  private readonly boyut: Float32Array;
  private readonly omur: Float32Array;
  private readonly sure: Float32Array;
  private readonly sekil: Float32Array;
  private readonly aci: Float32Array;
  private readonly donus: Float32Array;
  private readonly agirlik: Float32Array;
  private sira = 0;
  private canli = 0;
  private yeniDogan = false;
  private readonly c = new Color();
  private readonly muhurler: Muhur[] = [];
  private muhurSira = 0;
  carpan = 1;

  constructor(private readonly kapasite = 700) {
    this.konum = new Float32Array(kapasite * 3);
    this.hiz = new Float32Array(kapasite * 3);
    this.renk = new Float32Array(kapasite * 3);
    this.boyut = new Float32Array(kapasite);
    this.omur = new Float32Array(kapasite);
    this.sure = new Float32Array(kapasite).fill(1);
    this.sekil = new Float32Array(kapasite);
    this.aci = new Float32Array(kapasite);
    this.donus = new Float32Array(kapasite);
    this.agirlik = new Float32Array(kapasite).fill(1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.konum, 3));
    g.setAttribute('renk', new BufferAttribute(this.renk, 3));
    g.setAttribute('boyut', new BufferAttribute(this.boyut, 1));
    g.setAttribute('omur', new BufferAttribute(this.omur, 1));
    g.setAttribute('sekil', new BufferAttribute(this.sekil, 1));
    g.setAttribute('aci', new BufferAttribute(this.aci, 1));
    g.setAttribute('hiz', new BufferAttribute(this.hiz, 3));
    const m = new ShaderMaterial({
      vertexShader: GOLGELENDIRICI_KOSE,
      fragmentShader: GOLGELENDIRICI_PARCA,
      uniforms: { uOlcek: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.nesne = new Points(g, m);
    this.nesne.frustumCulled = false;

    // Mühür dalgaları: nesnenin çocukları (nesne başlangıç noktasında, dönüşsüz durur)
    const doku = muhurDokusu();
    const geo = new PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const malz = new MeshBasicMaterial({ map: doku, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
      const mesh = new Mesh(geo, malz);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.nesne.add(mesh);
      this.muhurler.push({ mesh, malz, t: 1, sure: 1, yaricap: 1, gecikme: 0, donus: 0 });
    }
  }

  private dogur(x: number, y: number, z: number, vx: number, vy: number, vz: number, boyut: number, sure: number, sekil: number): void {
    const i = this.sira;
    this.sira = (this.sira + 1) % this.kapasite;
    const j = i * 3;
    this.konum[j] = x;
    this.konum[j + 1] = y;
    this.konum[j + 2] = z;
    this.hiz[j] = vx;
    this.hiz[j + 1] = vy;
    this.hiz[j + 2] = vz;
    this.renk[j] = this.c.r;
    this.renk[j + 1] = this.c.g;
    this.renk[j + 2] = this.c.b;
    this.boyut[i] = boyut;
    this.sure[i] = sure;
    this.omur[i] = 1;
    this.sekil[i] = sekil;
    this.aci[i] = Math.random() * Math.PI * 2;
    this.donus[i] = sekil === KIYMIK ? (Math.random() - 0.5) * 14 : sekil === PIRILTI ? (Math.random() - 0.5) * 3 : 0;
    // pırıltı süzülür, halka yükselir, kıymık ve nokta düşer
    this.agirlik[i] = sekil === PIRILTI ? 0.3 : sekil === HALKA ? -0.08 : 1;
    this.yeniDogan = true;
  }

  /** Ortak biçim karışımı: küçük kıvılcımlar yalnızca nokta; diğerlerinde pırıltı ve kıymık da var. */
  private sekilSec(boyut: number): number {
    if (boyut <= 0.3) return NOKTA;
    const r = Math.random();
    return r < 0.58 ? NOKTA : r < 0.86 ? PIRILTI : KIYMIK;
  }

  /** Bir noktadan kıvılcım saçar. yon: ortalama hız yönü. */
  sac(x: number, y: number, z: number, adet: number, renk: string, hizGucu: number, yonX = 0, yonY = 1, yonZ = 0, boyut = 0.5, sure = 0.7): void {
    this.c.set(renk);
    const n = Math.max(0, Math.round(adet * this.carpan));
    for (let k = 0; k < n; k++) {
      const rx = Math.random() * 2 - 1;
      const ry = Math.random() * 2 - 1;
      const rz = Math.random() * 2 - 1;
      const h = hizGucu * (0.4 + Math.random() * 0.8);
      const sekil = this.sekilSec(boyut);
      const b = boyut * (0.6 + Math.random() * 0.8) * (sekil === NOKTA ? 1 : 0.8);
      this.dogur(x, y, z, (yonX + rx * 0.8) * h, (yonY + ry * 0.6) * h, (yonZ + rz * 0.8) * h, b, sure * (0.6 + Math.random() * 0.8), sekil);
    }
  }

  /** Yatay düzlemde halka biçiminde saçılan kıvılcımlar (birleşme, patlama) + genişleyen mühür dalgası. */
  halka(x: number, y: number, z: number, adet: number, renk: string, hizGucu: number, boyut = 0.5, sure = 0.6): void {
    this.c.set(renk);
    const n = Math.max(0, Math.round(adet * this.carpan));
    const buyuk = adet >= 50;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.2;
      const h = hizGucu * (0.85 + Math.random() * 0.3);
      // dış halkada noktalar (uzayan çizgiler), aralarda pırıltı ve dönen kıymıklar
      const sekil = k % 4 === 1 ? PIRILTI : k % 4 === 3 && buyuk ? KIYMIK : k % 7 === 5 ? KIYMIK : NOKTA;
      const hk = sekil === NOKTA ? h : h * 0.6;
      this.dogur(x, y, z, Math.cos(a) * hk, 2 + Math.random() * 2, Math.sin(a) * hk, sekil === NOKTA ? boyut : boyut * 0.85, sure * (sekil === NOKTA ? 1 : 1.25), sekil);
    }
    if (this.carpan <= 0) return;
    // ortadan yükselen iki küçük halka
    for (let k = 0; k < (buyuk ? 3 : 2); k++) this.dogur(x, y + 0.1, z, 0, 0.6 + k * 0.5, 0, boyut * (1.1 + k * 0.4), sure * 1.4, HALKA);
    const r = Math.max(0.6, hizGucu * 0.28);
    this.muhur(x, y, z, r, sure * 1.1, 0);
    if (buyuk) this.muhur(x, y + 0.05, z, r * 0.65, sure * 1.2, 0.12);
  }

  private muhur(x: number, y: number, z: number, yaricap: number, sure: number, gecikme: number): void {
    const m = this.muhurler[this.muhurSira];
    this.muhurSira = (this.muhurSira + 1) % this.muhurler.length;
    m.mesh.position.set(x, y, z);
    m.malz.color.copy(this.c);
    m.t = 0;
    m.sure = Math.max(0.25, sure);
    m.yaricap = yaricap;
    m.gecikme = gecikme;
    m.donus = (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.6);
    m.mesh.visible = false;
  }

  guncelle(dt: number): void {
    // mühür dalgaları
    for (const m of this.muhurler) {
      if (m.t >= 1) continue;
      if (m.gecikme > 0) {
        m.gecikme -= dt;
        continue;
      }
      m.t = Math.min(1, m.t + dt / m.sure);
      const e = 1 - Math.pow(1 - m.t, 3);
      m.mesh.visible = m.t < 1;
      m.mesh.scale.setScalar(m.yaricap * (0.25 + 0.75 * e));
      m.mesh.rotation.y += m.donus * dt;
      m.malz.opacity = 0.5 * (1 - m.t) * Math.min(1, m.t * 8);
    }

    if (this.canli === 0 && !this.yeniDogan) return;
    let canli = 0;
    for (let i = 0; i < this.kapasite; i++) {
      if (this.omur[i] <= 0) continue;
      const j = i * 3;
      this.hiz[j + 1] -= 14 * this.agirlik[i] * dt;
      const surtunme = this.sekil[i] === PIRILTI ? 3 : 1.5;
      this.hiz[j] *= 1 - surtunme * dt;
      this.hiz[j + 2] *= 1 - surtunme * dt;
      if (this.sekil[i] === HALKA) this.hiz[j + 1] *= 1 - 2 * dt;
      this.konum[j] += this.hiz[j] * dt;
      this.konum[j + 1] += this.hiz[j + 1] * dt;
      this.konum[j + 2] += this.hiz[j + 2] * dt;
      this.aci[i] += this.donus[i] * dt;
      this.omur[i] = Math.max(0, this.omur[i] - dt / this.sure[i]);
      if (this.omur[i] > 0) canli++;
    }
    this.canli = canli;
    const g = this.nesne.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.omur.needsUpdate = true;
    g.attributes.hiz.needsUpdate = true;
    g.attributes.aci.needsUpdate = true;
    if (this.yeniDogan) {
      g.attributes.renk.needsUpdate = true;
      g.attributes.boyut.needsUpdate = true;
      g.attributes.sekil.needsUpdate = true;
      this.yeniDogan = false;
    }
  }
}
