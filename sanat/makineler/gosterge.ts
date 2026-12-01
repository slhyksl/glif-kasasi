// Ajan 13 (+26 efekt) — Glif Patlaması göstergesi: arka vitrindeki kasa kadranının çevresinde SABİT çentik halkası.
// Kasaya giren her para çentikleri saat yönünde, ALTTAN (saat 6) başlayarak doldurur: kadranın tepesi vitrin
// başlığının arkasında kalabildiği için başlangıç ve "dolmak üzere" anı görünür yerde (doluluk çubuğu gibi okunur; dönmez,
// ibre ya da renkli dilim yok — çark/rulet görünümü değil). Dolunca patlama sürerken aynı çentikler altın renge
// döner ve kalan süreyi boşalarak gösterir. Tek çizim: düzlem + gölgelendirici; toplamalı ama düşük opaklık.
import { AdditiveBlending, Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

/** Düzlem kadran yarıçapının bu katı: patlama dalgası halkanın dışına taşabilsin. */
const PAY = 1.35;

const KOSE = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const PARCA = /* glsl */ `
uniform float uOran;
uniform float uCentik;
uniform vec3 uBos;
uniform vec3 uDolu;
uniform vec3 uPatlama;
uniform float uEtkin;
uniform float uZaman;
uniform float uDalga;
uniform float uYakin;
uniform float uOpak;
varying vec2 vUv;
const float TAU = 6.2831853;
const float PAY = ${PAY.toFixed(2)};
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * PAY;
  float r = length(p);
  // 0 altta (saat 6), saat yönünde artar (6 → 9 → 12 → 3)
  float u = fract(atan(p.x, p.y) / TAU + 0.5);
  float n = uCentik;
  float sira = floor(u * n);
  float f = fract(u * n);
  // patlama anında çentik halkası dışa açılıp geri oturur (biçim hareketi)
  float kalk = sin(3.14159 * clamp(uDalga, 0.0, 1.0)) * 0.07;
  float ic = 0.76 + kalk;
  float dis = 0.9 + kalk * 1.4;
  float aa = 0.008;
  float bant = smoothstep(ic - aa, ic + aa, r) * (1.0 - smoothstep(dis - aa, dis + aa, r));
  // çentikler dışa doğru genişler (kama değil, kısa kalın çizgi)
  float bosluk = 0.2 + 0.08 * clamp((dis - r) / (dis - ic), 0.0, 1.0);
  float kenar = smoothstep(bosluk - 0.06, bosluk + 0.02, f) * (1.0 - smoothstep(1.0 - bosluk - 0.02, 1.0 - bosluk + 0.06, f));
  float doluSayi = uOran * n;
  float dolu = step(sira + 0.5, doluSayi);
  float siradaki = (1.0 - dolu) * step(sira, doluSayi) * (1.0 - uEtkin);
  vec3 doluRenk = mix(uDolu, uPatlama, uEtkin);
  // patlama sürerken dolu çentiklerde yavaş akan desen; dolmaya yakınken çentikler sırayla nabız atar
  float akis = 1.0 - uEtkin * 0.25 * (0.5 + 0.5 * sin(u * TAU * 5.0 - uZaman * 4.0));
  float nabiz = uYakin * 0.09 * (0.5 + 0.5 * sin(uZaman * 6.0 - u * TAU * 3.0));
  float alfa = mix(0.11, 0.40 * akis + nabiz, dolu) + siradaki * (0.14 + 0.1 * sin(uZaman * 7.0));
  vec3 renk = mix(uBos, doluRenk, max(dolu, siradaki * 0.7));
  float ana = bant * kenar * alfa;
  // patlama anı: halkadan dışa yayılan ince sönük bir halka (ışık patlaması değil, biçim)
  float dr = 0.92 + uDalga * 0.34;
  float dalga = (1.0 - smoothstep(0.0, 0.022, abs(r - dr))) * (1.0 - uDalga) * step(uDalga, 0.999) * 0.3;
  float toplam = ana + dalga;
  gl_FragColor = vec4(mix(renk, uPatlama, dalga / (toplam + 1e-4)), toplam * uOpak);
}`;

export class GlifGostergesi {
  readonly mesh: Mesh;
  private readonly malz: ShaderMaterial;
  private hedefOran = 0;
  private gorunenOran = 0;
  private etkin = false;
  private etkinGecis = 0;
  private zaman = 0;
  private dalga = 1;

  /** yaricap: kadranın yarıçapı (dünya birimi). */
  constructor(yaricap: number, centik: number, renkler: { bos: string; dolu: string; patlama: string }, private readonly hiz = 1) {
    this.malz = new ShaderMaterial({
      vertexShader: KOSE,
      fragmentShader: PARCA,
      uniforms: {
        uOran: { value: 0 },
        uCentik: { value: centik },
        uBos: { value: new Color(renkler.bos) },
        uDolu: { value: new Color(renkler.dolu) },
        uPatlama: { value: new Color(renkler.patlama) },
        uEtkin: { value: 0 },
        uZaman: { value: 0 },
        uDalga: { value: 1 },
        uYakin: { value: 0 },
        uOpak: { value: 1 },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new Mesh(new PlaneGeometry(yaricap * 2 * PAY, yaricap * 2 * PAY), this.malz);
  }

  /** oran: 0..1 (doluluk ya da patlamada kalan süre). etkin: patlama sürüyor. */
  ayarla(oran: number, etkin: boolean): void {
    this.hedefOran = Math.min(1, Math.max(0, oran));
    this.etkin = etkin;
  }

  /** Doldu: dışa açılma + halka dalgası. */
  patla(): void {
    this.dalga = 0;
    this.gorunenOran = 1;
  }

  /** Görünen değer (0..1); efektler ve testler için. */
  get oran(): number {
    return this.gorunenOran;
  }

  guncelle(dt: number): void {
    this.zaman += dt * this.hiz;
    this.gorunenOran += (this.hedefOran - this.gorunenOran) * (1 - Math.exp(-dt * 9));
    this.etkinGecis += ((this.etkin ? 1 : 0) - this.etkinGecis) * (1 - Math.exp(-dt * 6));
    if (this.dalga < 1) this.dalga = Math.min(1, this.dalga + dt / 1.1);
    const u = this.malz.uniforms;
    u.uOran.value = this.gorunenOran;
    u.uEtkin.value = this.etkinGecis;
    u.uZaman.value = this.zaman;
    u.uDalga.value = this.dalga;
    u.uYakin.value = this.etkin ? 0 : Math.min(1, Math.max(0, (this.gorunenOran - 0.85) / 0.15));
  }
}
