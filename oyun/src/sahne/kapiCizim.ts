// Ajan 12 + 25 — Kapıların görünümü: bırakma düzleminde salınan neon çerçeve ve etiket (×2, ×3, ▲).
// Kapalı kapı da görünür: sönük gri çerçeve + kilit simgesi + tür etiketi (oyuncu neyin açılacağını görür).
// Açılınca kısa bir "kilit düşer, çerçeve yaylanarak yanar" animasyonu; para geçince dışa yayılan çerçeve dalgası.
// Parlaklık ışık patlamasıyla değil biçim ve hareketle verilir (emissive üst sınırı düşük).
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { KapiTanim } from '../veri';
import { kapiAcik, kapiX } from '../oynanis/kapilar';

const RENK: Record<KapiTanim['tur'], string> = { x2: '#3df5ff', x3: '#ffcf5a', yukseltici: '#c77dff' };
/** Kapı türünün rengi (kılavuz nişan rengi ve efektler de bunu kullanır). */
export function kapiRengi(tur: KapiTanim['tur']): string {
  return RENK[tur];
}
const KILITLI = new Color('#4a5272');
const YUKSEKLIK = 0.5;
const ACILMA_SURESI = 0.9;
/** Etiket düzlemi (dünya birimi). Kamera yukarıdan baktığı için etiketler kameraya doğru yatırılır. */
const ETIKET_G = 1.2;
const ETIKET_Y = 0.6;
const ETIKET_EGIM = -0.5;
const ETIKET_KONUM_Y = YUKSEKLIK / 2 + 0.36;
const UNLEM_SURE = 0.75;

interface Unlem {
  mesh: Mesh;
  malz: MeshBasicMaterial;
  t: number;
  y0: number;
}

/** Ajan 13 — Seri yazısı ("SERİ 3" + eşikte "+%10 değer"): kapının üstünde yaylanarak çıkar, yükselip söner. */
interface SeriYazisi {
  mesh: Mesh;
  malz: MeshBasicMaterial;
  tuval: HTMLCanvasElement;
  doku: CanvasTexture;
  t: number;
  sure: number;
  y0: number;
  esik: boolean;
}
const SERI_G = 1.9;
const SERI_Y = 0.95;

function seriCiz(y: SeriYazisi, renk: string, ust: string, alt: string | null): void {
  const g = y.tuval.getContext('2d') as CanvasRenderingContext2D;
  g.clearRect(0, 0, 256, 128);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const acik = new Color(renk).lerp(new Color('#ffffff'), 0.5).getStyle();
  const satir = (metin: string, boy: number, cy: number, dolgu: string) => {
    g.font = `900 ${boy}px system-ui, sans-serif`;
    // dar tuvale sığdır
    const w = g.measureText(metin).width;
    if (w > 236) g.font = `900 ${Math.floor((boy * 236) / w)}px system-ui, sans-serif`;
    g.lineWidth = Math.max(8, boy * 0.2);
    g.strokeStyle = 'rgba(5,6,13,0.92)';
    g.strokeText(metin, 128, cy);
    g.fillStyle = dolgu;
    g.fillText(metin, 128, cy);
  };
  if (alt) {
    satir(ust, 60, 46, acik);
    satir(alt, 34, 100, renk);
  } else satir(ust, 52, 64, acik);
  y.doku.needsUpdate = true;
}

interface KapiGorunumu {
  k: KapiTanim;
  grup: Group;
  govde: Group;
  cerceveMesh: Mesh;
  sonGenislik: number;
  dolguMesh: Mesh;
  /** Dolgu + aşağı akan oklar tek düzlemde (tek çizim çağrısı). */
  dolgu: MeshBasicMaterial;
  cerceve: MeshStandardMaterial;
  renk: Color;
  etiket: Mesh;
  etiketMalz: MeshBasicMaterial;
  kilit: Mesh;
  kilitMalz: MeshBasicMaterial;
  dalga: Mesh;
  dalgaMalz: MeshBasicMaterial;
  parlama: number;
  /** Para geçiş dalgasının ilerlemesi (0..1), etkin değilse -1. */
  dalgaT: number;
  /** Açılma animasyonu ilerlemesi (0..1), etkin değilse -1. */
  acilma: number;
  oncekiAcik: boolean | null;
  /** Geçişte kapının üstünde yükselip sönen "×2!" yazıları (küçük havuz). */
  unlemler: Unlem[];
  unlemSira: number;
}

/**
 * Kapı etiketi (256x128): koyu kontur + açık dolgu, her zeminde okunur.
 * kilitli: solda asma kilit simgesi, sönük. unlem: geçişte çıkan "×2!" için.
 */
function etiketDokusu(tur: KapiTanim['tur'], renk: string, kip: 'acik' | 'kilitli' | 'unlem'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.clearRect(0, 0, 256, 128);
  const acikRenk = new Color(renk).lerp(new Color('#ffffff'), 0.55).getStyle();
  const merkez = kip === 'kilitli' ? 158 : 128;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (tur === 'yukseltici') {
    // iki ok başı: önce koyu kontur, sonra renkli çizgi
    for (const [kalinlik, stil] of [
      [26, 'rgba(5,6,13,0.9)'],
      [13, kip === 'kilitli' ? renk : acikRenk],
    ] as const) {
      g.strokeStyle = stil;
      g.lineWidth = kalinlik;
      for (const dy of [-0.32, 0.18]) {
        const b = 96;
        g.beginPath();
        g.moveTo(merkez - b * 0.55, 64 + (dy + 0.28) * b);
        g.lineTo(merkez, 64 + (dy - 0.22) * b);
        g.lineTo(merkez + b * 0.55, 64 + (dy + 0.28) * b);
        g.stroke();
      }
    }
    if (kip === 'unlem') {
      g.font = '900 96px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 14;
      g.strokeStyle = 'rgba(5,6,13,0.9)';
      g.strokeText('!', 210, 68);
      g.fillStyle = acikRenk;
      g.fillText('!', 210, 68);
    }
  } else {
    const metin = (tur === 'x2' ? '×2' : '×3') + (kip === 'unlem' ? '!' : '');
    g.font = `900 ${kip === 'kilitli' ? 84 : 100}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 16;
    g.strokeStyle = 'rgba(5,6,13,0.9)';
    g.strokeText(metin, merkez, 70);
    g.fillStyle = kip === 'kilitli' ? renk : acikRenk;
    g.fillText(metin, merkez, 70);
  }
  if (kip === 'kilitli') {
    // asma kilit
    g.lineWidth = 16;
    g.strokeStyle = 'rgba(5,6,13,0.9)';
    g.beginPath();
    g.arc(52, 52, 18, Math.PI, 0);
    g.stroke();
    g.lineWidth = 8;
    g.strokeStyle = '#c8d0e8';
    g.beginPath();
    g.arc(52, 52, 18, Math.PI, 0);
    g.stroke();
    g.fillStyle = 'rgba(5,6,13,0.9)';
    g.beginPath();
    g.roundRect(22, 48, 60, 50, 9);
    g.fill();
    g.fillStyle = '#c8d0e8';
    g.beginPath();
    g.roundRect(27, 53, 50, 40, 7);
    g.fill();
    g.fillStyle = '#05060d';
    g.beginPath();
    g.arc(52, 69, 6, 0, Math.PI * 2);
    g.fill();
    g.fillRect(49, 70, 6, 14);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Hafif dolgu + aşağı bakan ince ok başları (paranın geçiş yönü); düzlemde yavaşça aşağı akar. */
function okDokusu(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = 'rgba(255,255,255,0.33)';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const y of [14, 46]) {
    g.globalAlpha = y < 30 ? 0.45 : 0.9;
    g.beginPath();
    g.moveTo(20, y - 7);
    g.lineTo(32, y + 5);
    g.lineTo(44, y - 7);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Birim genişlikte ince dikdörtgen çerçeve (dalga için). */
function cerceveGeometrisi(kalinlik: number): BufferGeometry {
  const parcalar: BufferGeometry[] = [];
  for (const y of [-YUKSEKLIK / 2, YUKSEKLIK / 2]) {
    const p = new PlaneGeometry(1 + kalinlik, kalinlik);
    p.translate(0, y, 0);
    parcalar.push(p);
  }
  for (const x of [-0.5, 0.5]) {
    const p = new PlaneGeometry(kalinlik, YUKSEKLIK);
    p.translate(x, 0, 0);
    parcalar.push(p);
  }
  return mergeGeometries(parcalar, false) ?? parcalar[0];
}

/** Kapı çerçevesi: dört çubuk tek geometride; genişlik değişince yeniden kurulur (yalnızca yükseltmede). */
function cubukCerceve(genislik: number): BufferGeometry {
  const parcalar: BufferGeometry[] = [];
  for (const y of [-YUKSEKLIK / 2, YUKSEKLIK / 2]) {
    const b = new BoxGeometry(genislik, 0.05, 0.05);
    b.translate(0, y, 0);
    parcalar.push(b);
  }
  for (const x of [-genislik / 2, genislik / 2]) {
    const b = new BoxGeometry(0.05, YUKSEKLIK + 0.05, 0.05);
    b.translate(x, 0, 0);
    parcalar.push(b);
  }
  const g = mergeGeometries(parcalar, false) ?? parcalar[0];
  for (const p of parcalar) if (p !== g) p.dispose();
  return g;
}

function yay(x: number): number {
  // 0→1, sonda hafif aşma ile oturan yay eğrisi
  const c = 1.70158 * 1.4;
  const u = x - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

export class KapiCizim {
  readonly grup = new Group();
  private readonly kapilar: KapiGorunumu[] = [];
  private zaman = 0;
  private readonly seriYazilari: SeriYazisi[] = [];
  private seriSira = 0;
  /** Bu karede seri yazısı çıkan kapı: aynı geçişin "×2!" yazısı bastırılır (üst üste binmesin). */
  private seriBastir: string | null = null;

  constructor(kapilar: KapiTanim[], z: number) {
    const okTemel = okDokusu();
    const dalgaGeo = cerceveGeometrisi(0.035);
    const etiketGeo = new PlaneGeometry(ETIKET_G, ETIKET_Y);
    for (const k of kapilar) {
      const renkMetin = RENK[k.tur];
      const renk = new Color(renkMetin);
      const grup = new Group();
      grup.position.set(k.merkezX, k.y, z);
      const govde = new Group();
      const cerceve = new MeshStandardMaterial({ color: '#000000', emissive: renk.clone(), emissiveIntensity: 1.0 });
      const cerceveMesh = new Mesh(cubukCerceve(k.genislik), cerceve);
      govde.add(cerceveMesh);
      const okDoku = okTemel.clone();
      okDoku.needsUpdate = true;
      const dolgu = new MeshBasicMaterial({ map: okDoku, color: renk, transparent: true, opacity: 0.1, blending: AdditiveBlending, depthWrite: false });
      const dolguMesh = new Mesh(new PlaneGeometry(1, YUKSEKLIK), dolgu);
      govde.add(dolguMesh);
      grup.add(govde);
      const etiketMalz = new MeshBasicMaterial({ map: etiketDokusu(k.tur, renkMetin, 'acik'), transparent: true, depthWrite: false });
      const etiket = new Mesh(etiketGeo, etiketMalz);
      etiket.position.set(0, ETIKET_KONUM_Y, 0.02);
      etiket.rotation.x = ETIKET_EGIM;
      grup.add(etiket);
      const kilitMalz = new MeshBasicMaterial({ map: etiketDokusu(k.tur, renkMetin, 'kilitli'), transparent: true, opacity: 0.6, depthWrite: false });
      const kilit = new Mesh(etiketGeo, kilitMalz);
      kilit.position.set(0, ETIKET_KONUM_Y, 0.02);
      kilit.rotation.x = ETIKET_EGIM;
      kilit.scale.setScalar(0.85);
      grup.add(kilit);
      const unlemDoku = etiketDokusu(k.tur, renkMetin, 'unlem');
      const unlemler: Unlem[] = [];
      for (let i = 0; i < 3; i++) {
        const malz = new MeshBasicMaterial({ map: unlemDoku, transparent: true, opacity: 0, depthWrite: false });
        const mesh = new Mesh(etiketGeo, malz);
        mesh.rotation.x = ETIKET_EGIM;
        mesh.visible = false;
        mesh.renderOrder = 2;
        this.grup.add(mesh);
        unlemler.push({ mesh, malz, t: 1, y0: 0 });
      }
      const dalgaMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
      const dalga = new Mesh(dalgaGeo, dalgaMalz);
      dalga.visible = false;
      grup.add(dalga);
      this.grup.add(grup);
      this.kapilar.push({
        k,
        grup,
        govde,
        cerceveMesh,
        sonGenislik: k.genislik,
        dolguMesh,
        dolgu,
        cerceve,
        renk,
        etiket,
        etiketMalz,
        kilit,
        kilitMalz,
        dalga,
        dalgaMalz,
        parlama: 0,
        dalgaT: -1,
        acilma: -1,
        oncekiAcik: null,
        unlemler,
        unlemSira: 0,
      });
    }
  }

  /** Ajan 13 — Seri yazısı kapının üstünde. esik: bonus seviyesine ulaşıldı (daha büyük, alt satırda bonus). */
  seriGoster(id: string, ust: string, alt: string | null, esik: boolean): void {
    const g = this.kapilar.find((x) => x.k.id === id);
    if (!g) return;
    if (!this.seriYazilari.length) {
      const geo = new PlaneGeometry(SERI_G, SERI_Y);
      for (let i = 0; i < 3; i++) {
        const tuval = document.createElement('canvas');
        tuval.width = 256;
        tuval.height = 128;
        const doku = new CanvasTexture(tuval);
        doku.colorSpace = SRGBColorSpace;
        const malz = new MeshBasicMaterial({ map: doku, transparent: true, opacity: 0, depthWrite: false });
        const mesh = new Mesh(geo, malz);
        mesh.rotation.x = ETIKET_EGIM;
        mesh.visible = false;
        mesh.renderOrder = 3;
        this.grup.add(mesh);
        this.seriYazilari.push({ mesh, malz, tuval, doku, t: 1, sure: 1, y0: 0, esik: false });
      }
    }
    // önceki yazılar hızla söner (aynı kapıda art arda çıkınca üst üste binmesin)
    for (const o of this.seriYazilari) if (o.t < 1) o.t = Math.max(o.t, 0.8);
    const y = this.seriYazilari[this.seriSira];
    this.seriSira = (this.seriSira + 1) % this.seriYazilari.length;
    seriCiz(y, RENK[g.k.tur], ust, alt);
    y.t = 0;
    y.esik = esik;
    y.sure = esik ? 1.5 : 0.9;
    y.y0 = g.grup.position.y + ETIKET_KONUM_Y + 0.55;
    y.mesh.position.set(g.grup.position.x, y.y0, g.grup.position.z + 0.15);
    y.mesh.visible = true;
    this.seriBastir = id;
  }

  /** Bir para kapıdan geçince kapı kısa süre parlar ve çerçevesinden dışa bir dalga yayılır. */
  parlat(id: string): void {
    const g = this.kapilar.find((x) => x.k.id === id);
    if (!g) return;
    g.parlama = 1;
    g.dalgaT = 0;
    if (this.seriBastir === id) {
      this.seriBastir = null;
      return;
    }
    // kapının üstünde kısa "×2!" yazısı (kapının o anki yerinde kalır, yükselip söner)
    const u = g.unlemler[g.unlemSira];
    g.unlemSira = (g.unlemSira + 1) % g.unlemler.length;
    u.t = 0;
    u.y0 = g.grup.position.y + ETIKET_KONUM_Y + 0.5;
    u.mesh.position.set(g.grup.position.x, u.y0, g.grup.position.z + 0.1);
    u.mesh.visible = true;
  }

  guncelle(t: number, dt: number, kapiSeviyesi: number, genislikCarpani: number): void {
    this.zaman += dt;
    this.seriBastir = null;
    for (const y of this.seriYazilari) {
      if (y.t >= 1) continue;
      y.t = Math.min(1, y.t + dt / y.sure);
      // yaylanarak büyür (eşikte daha çok), yükselir; eşikte hafifçe sallanır; son üçte birde söner
      const a = Math.min(1, y.t / 0.22);
      const tepe = y.esik ? 1.25 : 1.0;
      y.mesh.scale.setScalar((0.5 + (tepe - 0.5) * yay(a)) * (y.esik ? 1.15 : 0.85));
      y.mesh.rotation.z = y.esik ? 0.08 * Math.sin(y.t * 22) * (1 - y.t) : 0;
      y.mesh.position.y = y.y0 + (y.esik ? 0.45 : 0.55) * (1 - (1 - y.t) * (1 - y.t));
      y.malz.opacity = y.t < 0.66 ? 1 : 1 - (y.t - 0.66) / 0.34;
      y.mesh.visible = y.t < 1;
    }
    for (const g of this.kapilar) {
      for (const u of g.unlemler) {
        if (u.t >= 1) continue;
        u.t = Math.min(1, u.t + dt / UNLEM_SURE);
        // hızlı büyüyüp oturur, yükselir, ikinci yarıda söner
        const s = u.t < 0.2 ? 0.55 + 0.8 * (u.t / 0.2) : 1.35 - 0.25 * Math.min(1, (u.t - 0.2) / 0.3);
        u.mesh.scale.setScalar(s);
        u.mesh.position.y = u.y0 + 0.6 * (1 - (1 - u.t) * (1 - u.t));
        u.malz.opacity = u.t < 0.5 ? 1 : 1 - (u.t - 0.5) / 0.5;
        u.mesh.visible = u.t < 1;
      }
      const acik = kapiAcik(g.k, kapiSeviyesi);
      // İlk karede durum yalnızca okunur; yükseltmeyle açılan kapı animasyonla açılır
      if (g.oncekiAcik === false && acik) g.acilma = 0;
      g.oncekiAcik = acik;
      const genislik = g.k.genislik * genislikCarpani;
      g.grup.position.x = kapiX(g.k, t);
      if (Math.abs(genislik - g.sonGenislik) > 1e-4) {
        g.cerceveMesh.geometry.dispose();
        g.cerceveMesh.geometry = cubukCerceve(genislik);
        g.sonGenislik = genislik;
      }
      g.dolguMesh.scale.x = genislik;
      g.parlama = Math.max(0, g.parlama - dt * 3.5);

      if (!acik) {
        // Kapalı: sönük gri çerçeve, kilit + etiket; dolgu ve oklar yok
        g.cerceve.emissive.copy(KILITLI);
        g.cerceve.emissiveIntensity = 0.45;
        g.dolguMesh.visible = false;
        g.etiket.visible = false;
        g.kilit.visible = true;
        g.kilitMalz.opacity = 0.55;
        g.kilit.scale.setScalar(0.85);
        g.govde.scale.y = 1;
        g.dalga.visible = false;
        continue;
      }

      // Açık: okların akışı + geçiş parıltısı
      g.dolguMesh.visible = true;
      const okDoku = g.dolgu.map;
      if (okDoku) {
        okDoku.repeat.set(Math.max(1, Math.round(genislik * 2.2)), 1);
        okDoku.offset.y = (okDoku.offset.y + dt * 0.7) % 1;
      }
      let cerceveGucu = 1.0 + g.parlama * 0.7;
      let renkKarisim = 1;
      let etiketOlcek = 1 + 0.18 * g.parlama * g.parlama;
      let etiketAlfa = 1;
      g.kilit.visible = false;
      g.govde.scale.y = 1;
      if (g.acilma >= 0) {
        g.acilma += dt / ACILMA_SURESI;
        const a = Math.min(1, g.acilma);
        // kilit yukarı kalkıp büyüyerek söner
        const k = Math.min(1, a / 0.35);
        g.kilit.visible = k < 1;
        g.kilit.scale.setScalar(0.85 + k * 0.5);
        g.kilit.position.y = ETIKET_KONUM_Y + k * 0.25;
        g.kilitMalz.opacity = 0.6 * (1 - k);
        // çerçeve griden kendi rengine geçer, dikeyde yaylanarak açılır
        renkKarisim = Math.min(1, a / 0.5);
        g.govde.scale.y = 0.35 + 0.65 * yay(a);
        cerceveGucu = 0.45 + 0.55 * renkKarisim + 0.4 * Math.sin(Math.PI * a);
        etiketAlfa = Math.max(0, (a - 0.25) / 0.45);
        etiketOlcek = 0.6 + 0.4 * yay(Math.min(1, Math.max(0, (a - 0.25) / 0.75)));
        if (a > 0.3 && g.dalgaT < 0 && g.acilma - dt / ACILMA_SURESI <= 0.3) g.dalgaT = 0;
        if (g.acilma >= 1) {
          g.acilma = -1;
          g.kilit.position.y = ETIKET_KONUM_Y;
        }
      }
      g.cerceve.emissive.copy(KILITLI).lerp(g.renk, renkKarisim);
      g.cerceve.emissiveIntensity = cerceveGucu;
      g.dolgu.opacity = (0.1 + 0.025 * Math.sin(this.zaman * 3 + g.k.merkezX) + g.parlama * 0.32) * renkKarisim;
      g.etiket.visible = etiketAlfa > 0;
      g.etiketMalz.opacity = etiketAlfa;
      g.etiket.scale.setScalar(etiketOlcek);

      // dışa yayılan çerçeve dalgası
      if (g.dalgaT >= 0) {
        g.dalgaT += dt / 0.45;
        if (g.dalgaT >= 1) {
          g.dalgaT = -1;
          g.dalga.visible = false;
        } else {
          const e = 1 - (1 - g.dalgaT) * (1 - g.dalgaT);
          const s = 1 + e * 0.45;
          g.dalga.visible = true;
          g.dalga.scale.set(genislik * (1 + e * 0.25), s, 1);
          g.dalgaMalz.opacity = 0.55 * (1 - g.dalgaT);
        }
      }
    }
  }
}
