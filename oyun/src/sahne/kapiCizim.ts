// Ajan 12 + 25 — Kapıların görünümü: bırakma düzleminde salınan neon çerçeve ve etiket (×2, ×3, ▲).
import { AdditiveBlending, BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { KapiTanim } from '../veri';
import { kapiAcik, kapiX } from '../oynanis/kapilar';

const RENK: Record<KapiTanim['tur'], string> = { x2: '#3df5ff', x3: '#ffcf5a', yukseltici: '#c77dff' };
const ETIKET: Record<KapiTanim['tur'], string> = { x2: '×2', x3: '×3', yukseltici: '▲' };

interface KapiGorunumu {
  k: KapiTanim;
  grup: Group;
  govde: Group;
  dolgu: MeshBasicMaterial;
  cerceve: MeshStandardMaterial;
  parlama: number;
}

function etiketDokusu(metin: string, renk: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.font = 'bold 46px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = renk;
  g.shadowBlur = 6;
  g.fillStyle = '#ffffff';
  g.fillText(metin, 64, 34);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export class KapiCizim {
  readonly grup = new Group();
  private readonly kapilar: KapiGorunumu[] = [];

  constructor(kapilar: KapiTanim[], z: number) {
    const yukseklik = 0.5;
    for (const k of kapilar) {
      const renk = RENK[k.tur];
      const grup = new Group();
      grup.position.set(k.merkezX, k.y, z);
      const govde = new Group();
      const cerceve = new MeshStandardMaterial({ color: '#000000', emissive: renk, emissiveIntensity: 1.2 });
      const ust = new Mesh(new BoxGeometry(1, 0.05, 0.05), cerceve);
      ust.position.y = yukseklik / 2;
      const alt = new Mesh(new BoxGeometry(1, 0.05, 0.05), cerceve);
      alt.position.y = -yukseklik / 2;
      govde.add(ust, alt);
      for (const isaret of [-0.5, 0.5]) {
        const yan = new Mesh(new BoxGeometry(0.05, yukseklik + 0.05, 0.05), cerceve);
        yan.position.x = isaret;
        yan.userData.yan = isaret;
        govde.add(yan);
      }
      const dolgu = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.05, blending: AdditiveBlending, depthWrite: false });
      govde.add(new Mesh(new PlaneGeometry(1, yukseklik), dolgu));
      grup.add(govde);
      const etiket = new Mesh(new PlaneGeometry(0.8, 0.4), new MeshBasicMaterial({ map: etiketDokusu(ETIKET[k.tur], renk), transparent: true, depthWrite: false }));
      etiket.position.set(0, yukseklik / 2 + 0.28, 0.02);
      grup.add(etiket);
      this.grup.add(grup);
      this.kapilar.push({ k, grup, govde, dolgu, cerceve, parlama: 0 });
    }
  }

  /** Bir para kapıdan geçince kapı kısa süre parlar. */
  parlat(id: string): void {
    const g = this.kapilar.find((x) => x.k.id === id);
    if (g) g.parlama = 1;
  }

  guncelle(t: number, dt: number, kapiSeviyesi: number, genislikCarpani: number): void {
    for (const g of this.kapilar) {
      const acik = kapiAcik(g.k, kapiSeviyesi);
      g.grup.visible = acik;
      if (!acik) continue;
      const genislik = g.k.genislik * genislikCarpani;
      g.grup.position.x = kapiX(g.k, t);
      // Çerçeveyi genişliğe göre ölçekle; yan çubuklar kenarlara gider
      for (const c of g.govde.children) {
        if (c.userData.yan !== undefined) c.position.x = c.userData.yan * genislik;
        else c.scale.x = genislik;
      }
      g.parlama = Math.max(0, g.parlama - dt * 3.5);
      g.dolgu.opacity = 0.05 + g.parlama * 0.25;
      g.cerceve.emissiveIntensity = 1.2 + g.parlama * 2;
    }
  }
}
