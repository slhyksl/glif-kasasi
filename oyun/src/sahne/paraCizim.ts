// Ajan 12 — Paraları çizer: her kademe ve her güç parası için bir InstancedMesh (en fazla 15 çizim çağrısı).
import { CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { GlifVerisi, GucTuru, ParaAyar } from '../veri';
import type { ParaCismi } from '../fizik/dunya';
import { paraDokulariUret, gucDokulariUret, ONAYLI_TOHUMLAR } from '../../../sanat/glifler/glifDoku';

interface Katman {
  mesh: InstancedMesh;
  yuz: MeshStandardMaterial;
  sayi: number;
}

export class ParaCizim {
  readonly meshler: InstancedMesh[] = [];
  private readonly kademeKatmanlari: Katman[] = [];
  private readonly gucKatmanlari = new Map<GucTuru, Katman>();
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private zaman = 0;

  constructor(kapasite: number, ayar: ParaAyar, glifler: GlifVerisi) {
    const geo = new CylinderGeometry(ayar.yaricap, ayar.yaricap, ayar.kalinlik, 36, 1);
    const katmanKur = (d: ReturnType<typeof paraDokulariUret>, metal: string, isima: string, guc: number, metalik: number): Katman => {
      const yuz = new MeshStandardMaterial({ color: metal, map: d.yuz, emissive: isima, emissiveMap: d.isima, emissiveIntensity: guc, metalness: metalik, roughness: 0.4, envMapIntensity: 0.5 });
      const kenar = new MeshStandardMaterial({ color: metal, map: d.kenar, metalness: metalik, roughness: 0.4, envMapIntensity: 0.55 });
      // CylinderGeometry grupları: 0 yan, 1 üst, 2 alt
      const mesh = new InstancedMesh(geo, [kenar, yuz, yuz], kapasite);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshler.push(mesh);
      return { mesh, yuz, sayi: 0 };
    };
    for (const k of glifler.kademeler) {
      const d = paraDokulariUret(ONAYLI_TOHUMLAR[k.tohumSirasi % ONAYLI_TOHUMLAR.length]);
      this.kademeKatmanlari.push(katmanKur(d, k.metal, k.isima, 0.5 + k.kademe * 0.08, k.kademe === 8 ? 0.6 : 0.92));
    }
    for (const g of glifler.guc) this.gucKatmanlari.set(g.id, katmanKur(gucDokulariUret(g.id), '#f4f4ff', g.renk, 1.2, 0.8));
  }

  guncelle(paralar: Iterable<ParaCismi>, dt: number): void {
    this.zaman += dt;
    for (const k of this.kademeKatmanlari) k.sayi = 0;
    for (const k of this.gucKatmanlari.values()) k.sayi = 0;
    for (const para of paralar) {
      const katman = para.guc ? this.gucKatmanlari.get(para.guc) : this.kademeKatmanlari[Math.min(para.kademe, this.kademeKatmanlari.length) - 1];
      if (!katman || katman.sayi >= katman.mesh.instanceMatrix.count) continue;
      const t = para.govde.translation();
      const r = para.govde.rotation();
      this.p.set(t.x, t.y, t.z);
      this.q.set(r.x, r.y, r.z, r.w);
      this.s.setScalar(para.olcek);
      this.m.compose(this.p, this.q, this.s);
      katman.mesh.setMatrixAt(katman.sayi++, this.m);
    }
    const nabiz = 1.2 + Math.sin(this.zaman * 6) * 0.45;
    for (const k of this.gucKatmanlari.values()) k.yuz.emissiveIntensity = nabiz;
    for (const k of [...this.kademeKatmanlari, ...this.gucKatmanlari.values()]) {
      k.mesh.count = k.sayi;
      k.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
