// Ajan 25 — Makine ve Ortam Sanatçısı. Makinenin görünen gövdesini fizik ölçüleriyle birebir kurar.
import {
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
  AdditiveBlending,
  DoubleSide,
} from 'three';
import type { MakineTanim } from '../../oyun/src/veri';
import { glifYollari, ONAYLI_TOHUMLAR } from '../glifler/glifDoku';

export interface MakineGorunumu {
  grup: Group;
  itici: Group;
  /** Kasa ağzındaki ışığın gücünü kısa süre artırmak için (0..1). */
  kasaIsigi(guc: number): void;
  guncelle(dt: number): void;
}

function tuval(g: number, y: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = g;
  c.height = y;
  const x = c.getContext('2d');
  if (!x) throw new Error('2D tuval açılamadı');
  return [c, x];
}

function zeminDokusu(tema: MakineTanim['tema']): CanvasTexture {
  const [c, g] = tuval(256, 256);
  g.fillStyle = tema.zemin;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(61,245,255,0.10)';
  g.lineWidth = 2;
  // altıgen ızgara
  const r = 32;
  const h = Math.sqrt(3) * r;
  for (let sy = -1; sy < 6; sy++)
    for (let sx = -1; sx < 6; sx++) {
      const cx = sx * r * 1.5;
      const cy = sy * h + (sx % 2 ? h / 2 : 0);
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
    }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(3, 4);
  t.anisotropy = 4;
  return t;
}

function arkaPanoDokusu(tema: MakineTanim['tema']): { renk: CanvasTexture; isima: CanvasTexture } {
  const G = 512;
  const Y = 768;
  const [rc, r] = tuval(G, Y);
  const [ic, i] = tuval(G, Y);
  r.fillStyle = tema.govde;
  r.fillRect(0, 0, G, Y);
  i.fillStyle = '#000';
  i.fillRect(0, 0, G, Y);
  // ince çerçeve çizgileri
  for (const g of [r, i]) {
    g.strokeStyle = g === r ? '#1d2440' : tema.ikincil;
    g.lineWidth = 3;
    g.strokeRect(24, 24, G - 48, Y - 48);
  }
  // büyük merkez glif ve çevresinde küçük glifler
  const ciz = (g: CanvasRenderingContext2D, tohum: number, mx: number, my: number, olcek: number, renk: string, kalinlik: number) => {
    const { yollar, halka } = glifYollari(tohum);
    g.strokeStyle = renk;
    g.lineWidth = kalinlik;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const yol of yollar) {
      g.beginPath();
      yol.forEach(([x, y], k) => (k ? g.lineTo(mx + x * olcek, my + y * olcek) : g.moveTo(mx + x * olcek, my + y * olcek)));
      g.stroke();
    }
    if (halka) {
      g.beginPath();
      g.arc(mx, my, olcek * 0.22, 0, Math.PI * 2);
      g.stroke();
    }
  };
  i.shadowColor = tema.ikincil;
  i.shadowBlur = 18;
  ciz(i, ONAYLI_TOHUMLAR[4], G / 2, Y * 0.42, 150, tema.ikincil, 12);
  ciz(r, ONAYLI_TOHUMLAR[4], G / 2, Y * 0.42, 150, '#2a1f45', 14);
  const kucukler = 10;
  for (let k = 0; k < kucukler; k++) {
    const a = (k / kucukler) * Math.PI * 2;
    const mx = G / 2 + Math.cos(a) * 200;
    const my = Y * 0.42 + Math.sin(a) * 230;
    i.shadowColor = tema.neon;
    ciz(i, ONAYLI_TOHUMLAR[k % ONAYLI_TOHUMLAR.length], mx, my, 26, k % 2 ? tema.neon : tema.ikincil, 4);
  }
  const renk = new CanvasTexture(rc);
  renk.colorSpace = SRGBColorSpace;
  const isima = new CanvasTexture(ic);
  isima.colorSpace = SRGBColorSpace;
  return { renk, isima };
}

export function makineGorunumuKur(m: MakineTanim): MakineGorunumu {
  const o = m.olcu;
  const t = m.tema;
  const grup = new Group();
  const neon = new Color(t.neon);
  const ikincil = new Color(t.ikincil);
  const kasaRengi = new Color(t.kasa);

  const metal = new MeshStandardMaterial({ color: t.govde, metalness: 0.7, roughness: 0.45 });
  const karanlik = new MeshStandardMaterial({ color: '#05060b', metalness: 0.3, roughness: 0.8 });
  const zeminMalz = new MeshStandardMaterial({ color: '#ffffff', map: zeminDokusu(t), metalness: 0.55, roughness: 0.38 });
  const neonMalz = (c: Color, guc = 1.1) => new MeshStandardMaterial({ color: '#000000', emissive: c, emissiveIntensity: guc });

  const derinlik = o.zeminOnZ - o.zeminArkaZ;
  // Zemin
  const zemin = new Mesh(new BoxGeometry(o.genislik, 1, derinlik), zeminMalz);
  zemin.position.set(0, -0.5, o.zeminArkaZ + derinlik / 2);
  zemin.receiveShadow = true;
  grup.add(zemin);
  // Ön kenar altın neon şeridi (kasa ağzı)
  const onSerit = new Mesh(new BoxGeometry(o.genislik + 0.2, 0.06, 0.06), neonMalz(kasaRengi, 1.4));
  onSerit.position.set(0, -0.03, o.zeminOnZ + 0.03);
  grup.add(onSerit);

  // Yan duvarlar (görünen metal kısım) + üstlerinde camgöbeği şerit + cam
  const yanDerinlik = o.yanDuvarBitisZ - o.zeminArkaZ;
  const cam = new MeshBasicMaterial({ color: neon, transparent: true, opacity: 0.015, side: DoubleSide, depthWrite: false });
  for (const isaret of [-1, 1]) {
    const duvar = new Mesh(new BoxGeometry(0.2, o.yanDuvarYukseklik, yanDerinlik), metal);
    duvar.position.set(isaret * (o.genislik / 2 + 0.1), o.yanDuvarYukseklik / 2, o.zeminArkaZ + yanDerinlik / 2);
    duvar.receiveShadow = true;
    grup.add(duvar);
    const serit = new Mesh(new BoxGeometry(0.06, 0.06, yanDerinlik), neonMalz(neon));
    serit.position.set(isaret * (o.genislik / 2 + 0.03), o.yanDuvarYukseklik, o.zeminArkaZ + yanDerinlik / 2);
    grup.add(serit);
    const camY = o.arkaDuvarUstY - o.yanDuvarYukseklik;
    const camPano = new Mesh(new PlaneGeometry(yanDerinlik, camY), cam);
    camPano.rotation.y = Math.PI / 2;
    camPano.position.set(isaret * (o.genislik / 2 + 0.05), o.yanDuvarYukseklik + camY / 2, o.zeminArkaZ + yanDerinlik / 2);
    grup.add(camPano);
    // Öğütücü ağzı: yan açıklığın altında mor ışıklı oluk
    const olukUzunluk = o.zeminOnZ - o.yanDuvarBitisZ;
    const oluk = new Mesh(new BoxGeometry(0.5, 0.08, olukUzunluk), neonMalz(ikincil, 0.8));
    oluk.position.set(isaret * (o.genislik / 2 + 0.45), -1.2, o.yanDuvarBitisZ + olukUzunluk / 2);
    grup.add(oluk);
  }

  // Arka pano (glif desenli)
  const pano = arkaPanoDokusu(t);
  const panoY = o.arkaDuvarUstY - o.arkaDuvarAltY;
  const arka = new Mesh(
    new BoxGeometry(o.genislik + 0.4, panoY, 0.2),
    new MeshStandardMaterial({ color: '#ffffff', map: pano.renk, emissive: '#ffffff', emissiveMap: pano.isima, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.6 }),
  );
  arka.position.set(0, o.arkaDuvarAltY + panoY / 2, o.arkaDuvarZ - 0.1);
  grup.add(arka);
  const arkaAltSerit = new Mesh(new BoxGeometry(o.genislik + 0.4, 0.05, 0.05), neonMalz(ikincil, 1.2));
  arkaAltSerit.position.set(0, o.arkaDuvarAltY + 0.02, o.arkaDuvarZ + 0.02);
  grup.add(arkaAltSerit);

  // İtici raf
  const itici = new Group();
  const it = m.itici;
  const iticiGovde = new Mesh(
    new BoxGeometry(o.genislik - 0.04, it.yukseklik, it.derinlik),
    new MeshStandardMaterial({ color: '#1a2140', metalness: 0.75, roughness: 0.32 }),
  );
  iticiGovde.castShadow = false;
  iticiGovde.receiveShadow = true;
  itici.add(iticiGovde);
  const iticiSerit = new Mesh(new BoxGeometry(o.genislik - 0.1, 0.05, 0.05), neonMalz(neon, 1.3));
  iticiSerit.position.set(0, it.yukseklik / 2 - 0.03, it.derinlik / 2 + 0.01);
  itici.add(iticiSerit);
  const iticiAltSerit = new Mesh(new BoxGeometry(o.genislik - 0.1, 0.04, 0.04), neonMalz(neon, 0.6));
  iticiAltSerit.position.set(0, -it.yukseklik / 2 + 0.06, it.derinlik / 2 + 0.01);
  itici.add(iticiAltSerit);
  itici.position.set(0, it.yukseklik / 2, it.merkezArkaZ);
  grup.add(itici);

  // Kasa: ön kenarın altında altın ışıklı hazne
  const kasaGrup = new Group();
  const hazne = new Mesh(new BoxGeometry(o.genislik + 0.6, 1.6, 2.2), karanlik);
  hazne.position.set(0, -2.3, o.zeminOnZ + 1.0);
  kasaGrup.add(hazne);
  const kasaParilti = new MeshBasicMaterial({ color: kasaRengi, transparent: true, opacity: 0.06, blending: AdditiveBlending, depthWrite: false });
  const parilti = new Mesh(new PlaneGeometry(o.genislik + 0.4, 1.2), kasaParilti);
  parilti.rotation.x = -Math.PI / 2;
  parilti.position.set(0, -1.48, o.zeminOnZ + 0.7);
  kasaGrup.add(parilti);
  const kasaSerit = new Mesh(new BoxGeometry(o.genislik + 0.6, 0.08, 0.08), neonMalz(kasaRengi, 1.2));
  kasaSerit.position.set(0, -1.5, o.zeminOnZ + 2.1);
  kasaGrup.add(kasaSerit);
  grup.add(kasaGrup);

  // Dolap gövdesi: zeminin altı ve yanlar
  const alt = new Mesh(new BoxGeometry(o.genislik + 0.6, 2.4, derinlik), karanlik);
  alt.position.set(0, -2.2, o.zeminArkaZ + derinlik / 2 - 0.2);
  grup.add(alt);

  let isik = 0;
  return {
    grup,
    itici,
    kasaIsigi(guc: number) {
      isik = Math.min(1, isik + guc);
    },
    guncelle(dt: number) {
      isik = Math.max(0, isik - dt * 2.2);
      kasaParilti.opacity = 0.05 + isik * 0.25;
      onSerit.material.emissiveIntensity = 1.4 + isik * 2.5;
    },
  };
}
