// Ajan 25 — Süs paraları tek InstancedMesh'te: kasa haznesindeki yığın, arka vitrindeki para kuleleri ve
// dökülmede yığından sıçrayan küçük paralar (kıymıklar). Hepsi yalnızca görseldir; fizik dünyasında yoktur.
import { Color, CylinderGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { paraDokulariUret, ONAYLI_TOHUMLAR } from '../glifler/glifDoku';
import { gorunumCoz } from '../glifler/paraStili';
import { DAIRE } from '../glifler/paraGeometri';

interface Kiymik {
  etkin: boolean;
  p: Vector3;
  v: Vector3;
  aci: Vector3;
  donus: Vector3;
  tabanY: number;
}

export class ParaYigini {
  mesh: InstancedMesh | null = null;
  private readonly sabitler: Matrix4[] = [];
  private readonly tonlar: Color[] = [];
  private readonly kiymiklar: Kiymik[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly s = new Vector3();
  private readonly sifir = new Matrix4().makeScale(0, 0, 0);
  private kirli = false;

  constructor(
    private readonly yaricap: number,
    private readonly kalinlik: number,
  ) {}

  /** Sabit (hareketsiz) bir süs parası ekler. ton: renk çarpanı (sayı: gri; Color: renkli, ör. soğuk ve loş). */
  sabit(x: number, y: number, z: number, rx: number, ry: number, rz: number, olcek: number, ton: number | Color = 1): void {
    this.tonlar.push(typeof ton === 'number' ? new Color(ton, ton, ton) : ton.clone());
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.sabitler.push(new Matrix4().compose(new Vector3(x, y, z), this.q.clone(), this.s.set(olcek, olcek, olcek).clone()));
  }

  /** Sabit paraları yazar, kıymıklar için yer ayırır. Tek malzeme: tek çizim çağrısı. */
  kur(kiymikAdedi: number, renk: string): InstancedMesh {
    const d = paraDokulariUret(ONAYLI_TOHUMLAR[0], gorunumCoz(1), DAIRE, 1);
    const malz = new MeshStandardMaterial({
      color: renk,
      map: d.yuz,
      emissive: '#3df5ff',
      emissiveMap: d.isima,
      emissiveIntensity: 0.07,
      metalness: 0.85,
      roughness: 0.5,
      envMapIntensity: 0.35,
    });
    const geo = new CylinderGeometry(this.yaricap, this.yaricap, this.kalinlik, 18, 1);
    const n = this.sabitler.length + kiymikAdedi;
    const mesh = new InstancedMesh(geo, malz, n);
    const c = new Color();
    this.sabitler.forEach((mat, i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, this.tonlar[i]);
    });
    for (let i = 0; i < kiymikAdedi; i++) {
      mesh.setMatrixAt(this.sabitler.length + i, this.sifir);
      mesh.setColorAt(this.sabitler.length + i, c.setScalar(1));
      this.kiymiklar.push({ etkin: false, p: new Vector3(), v: new Vector3(), aci: new Vector3(), donus: new Vector3(), tabanY: 0 });
    }
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    // Süs paralarına para gölgesi düşmez (vitrin ve hazne camın altında): gölge örneklemesi yapılmasın (Ajan 18).
    mesh.receiveShadow = false;
    this.mesh = mesh;
    return mesh;
  }

  /** Yığından adet kadar küçük para sıçratır (x aralığında rastgele). ileri: en büyük öne hız. */
  sicrat(adet: number, xMin: number, xMax: number, y: number, zMin: number, zMax: number, hiz = 1, ileri = 1): void {
    let kalan = adet;
    for (const k of this.kiymiklar) {
      if (kalan <= 0) break;
      if (k.etkin) continue;
      k.etkin = true;
      k.p.set(xMin + Math.random() * (xMax - xMin), y, zMin + Math.random() * (zMax - zMin));
      k.tabanY = y - 0.05;
      k.v.set((Math.random() - 0.5) * 1.4, (2.0 + Math.random() * 1.4) * hiz, (0.2 + Math.random() * 0.8) * ileri);
      k.aci.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      k.donus.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 18);
      kalan--;
    }
    this.kirli = true;
  }

  guncelle(dt: number): void {
    const mesh = this.mesh;
    if (!mesh || !this.kirli) return;
    let etkin = 0;
    const taban = this.sabitler.length;
    this.kiymiklar.forEach((k, i) => {
      if (!k.etkin) return;
      k.v.y -= 14 * dt;
      k.p.addScaledVector(k.v, dt);
      k.aci.addScaledVector(k.donus, dt);
      if (k.v.y < 0 && k.p.y < k.tabanY) {
        k.etkin = false;
        mesh.setMatrixAt(taban + i, this.sifir);
        return;
      }
      etkin++;
      this.q.setFromEuler(this.e.set(k.aci.x, k.aci.y, k.aci.z));
      this.m.compose(k.p, this.q, this.s.set(0.55, 0.55, 0.55));
      mesh.setMatrixAt(taban + i, this.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.kirli = etkin > 0;
  }
}
