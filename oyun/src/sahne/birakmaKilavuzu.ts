// Ajan 12 — Parmağın üstünde, paranın düşeceği yeri gösteren ışık çizgisi ve hayalet para.
import { AdditiveBlending, CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

export class BirakmaKilavuzu {
  readonly grup = new Group();
  private readonly cizgiMalz: MeshBasicMaterial;
  private readonly hayaletMalz: MeshBasicMaterial;
  private hedefX = 0;
  private gorunurluk = 0;
  private hedefGorunurluk = 0.35;

  constructor(renk: string, ustY: number, altY: number, z: number, yaricap: number) {
    this.cizgiMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false });
    this.hayaletMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false });
    const boy = ustY - altY;
    const cizgi = new Mesh(new CylinderGeometry(0.025, 0.025, boy, 6, 1, true), this.cizgiMalz);
    cizgi.position.set(0, altY + boy / 2, z);
    const hayalet = new Mesh(new CylinderGeometry(yaricap, yaricap, 0.05, 28), this.hayaletMalz);
    hayalet.position.set(0, ustY, z);
    this.grup.add(cizgi, hayalet);
  }

  hedef(x: number, basili: boolean): void {
    this.hedefX = x;
    this.hedefGorunurluk = basili ? 1 : 0.35;
  }

  guncelle(dt: number): void {
    const k = 1 - Math.exp(-dt * 22);
    this.grup.position.x += (this.hedefX - this.grup.position.x) * k;
    this.gorunurluk += (this.hedefGorunurluk - this.gorunurluk) * (1 - Math.exp(-dt * 10));
    this.cizgiMalz.opacity = 0.08 + this.gorunurluk * 0.22;
    this.hayaletMalz.opacity = 0.06 + this.gorunurluk * 0.18;
  }
}
