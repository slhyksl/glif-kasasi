// Ajan 12 + 25 — Parmağın üstünde, paranın düşeceği yeri gösteren kesik ışık çizgisi ve hayalet para.
// Hayalet para dolu bir disk değil, ince bir halka (arka plandaki kadranla karışmasın); çizgideki kesikler
// aşağı doğru akar (bırakma yönü). Basılıyken biraz belirginleşir; parlaklık düşük kalır.
import { AdditiveBlending, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RepeatWrapping, RingGeometry, CircleGeometry } from 'three';

function kesikDokusu(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 32;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.clearRect(0, 0, 4, 32);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 4, 4, 18);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

export class BirakmaKilavuzu {
  readonly grup = new Group();
  private readonly cizgiMalz: MeshBasicMaterial;
  private readonly hayaletMalz: MeshBasicMaterial;
  private readonly icMalz: MeshBasicMaterial;
  private readonly hayalet: Mesh;
  private readonly kesik: CanvasTexture;
  private hedefX = 0;
  private gorunurluk = 0;
  private hedefGorunurluk = 0.35;
  private zaman = 0;

  constructor(renk: string, ustY: number, altY: number, z: number, yaricap: number) {
    this.kesik = kesikDokusu();
    const boy = ustY - altY;
    this.kesik.repeat.set(1, Math.max(1, Math.round(boy * 2.2)));
    this.cizgiMalz = new MeshBasicMaterial({ color: renk, map: this.kesik, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false });
    this.hayaletMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false });
    this.icMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.04, blending: AdditiveBlending, depthWrite: false });
    const cizgi = new Mesh(new CylinderGeometry(0.025, 0.025, boy, 6, 1, true), this.cizgiMalz);
    cizgi.position.set(0, altY + boy / 2, z);
    this.hayalet = new Mesh(new RingGeometry(yaricap * 0.84, yaricap, 40), this.hayaletMalz);
    this.hayalet.rotation.x = -Math.PI / 2;
    this.hayalet.position.set(0, ustY, z);
    const ic = new Mesh(new CircleGeometry(yaricap * 0.84, 32), this.icMalz);
    ic.rotation.x = -Math.PI / 2;
    ic.position.set(0, ustY - 0.005, z);
    this.grup.add(cizgi, this.hayalet, ic);
  }

  hedef(x: number, basili: boolean): void {
    this.hedefX = x;
    this.hedefGorunurluk = basili ? 1 : 0.35;
  }

  guncelle(dt: number): void {
    this.zaman += dt;
    const k = 1 - Math.exp(-dt * 22);
    this.grup.position.x += (this.hedefX - this.grup.position.x) * k;
    this.gorunurluk += (this.hedefGorunurluk - this.gorunurluk) * (1 - Math.exp(-dt * 10));
    // kesikler aşağı akar; basılıyken biraz daha hızlı
    this.kesik.offset.y = (this.kesik.offset.y + dt * (0.6 + this.gorunurluk * 0.9)) % 1;
    this.cizgiMalz.opacity = 0.1 + this.gorunurluk * 0.25;
    this.hayaletMalz.opacity = 0.12 + this.gorunurluk * 0.28;
    this.icMalz.opacity = 0.02 + this.gorunurluk * 0.05;
    // hayalet halka çok hafif nefes alır
    const s = 1 + 0.04 * Math.sin(this.zaman * 3.2) * (0.4 + this.gorunurluk);
    this.hayalet.scale.set(s, s, 1);
  }
}
