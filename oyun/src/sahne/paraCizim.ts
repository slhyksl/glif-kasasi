// Ajan 12 — Paraları tek çizim çağrısıyla (InstancedMesh) çizer.
import {
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { ParaAyar } from '../veri';
import type { ParaCismi } from '../fizik/dunya';
import { paraDokulariUret, ONAYLI_TOHUMLAR } from '../../../sanat/glifler/glifDoku';

/** K1: tek aile. Aile renkleri K3'te tasarim/glifler.json'dan gelecek. Örnek rengi malzeme rengini çarpar. */
const PARA_METALI = '#d9982a';
const AILE_RENKLERI = ['#ffffff', '#7af0ff', '#c79bff', '#7dffb0', '#ff9b7a', '#e8e8f0'];
const AILE_ISIMA = ['#3df5ff', '#ffd27a', '#ff6bd6', '#3dff9a', '#ffb13d', '#9fb4ff'];

export class ParaCizim {
  readonly mesh: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private readonly renkler: Color[] = AILE_RENKLERI.map((c) => new Color(c));

  constructor(kapasite: number, ayar: ParaAyar) {
    const geo = new CylinderGeometry(ayar.yaricap, ayar.yaricap, ayar.kalinlik, 36, 1);
    const d = paraDokulariUret(ONAYLI_TOHUMLAR[0]);
    const yuz = new MeshStandardMaterial({
      color: PARA_METALI,
      map: d.yuz,
      emissive: AILE_ISIMA[0],
      emissiveMap: d.isima,
      emissiveIntensity: 1.8,
      metalness: 0.92,
      roughness: 0.42,
      envMapIntensity: 0.45,
    });
    const kenar = new MeshStandardMaterial({ color: PARA_METALI, map: d.kenar, metalness: 0.92, roughness: 0.4, envMapIntensity: 0.5 });
    // CylinderGeometry grupları: 0 yan, 1 üst, 2 alt
    this.mesh = new InstancedMesh(geo, [kenar, yuz, yuz], kapasite);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < kapasite; i++) this.mesh.setColorAt(i, this.renkler[0]);
  }

  guncelle(paralar: Iterable<ParaCismi>): void {
    let i = 0;
    const sinir = this.mesh.instanceMatrix.count;
    for (const para of paralar) {
      if (i >= sinir) break;
      const t = para.govde.translation();
      const r = para.govde.rotation();
      this.p.set(t.x, t.y, t.z);
      this.q.set(r.x, r.y, r.z, r.w);
      this.s.setScalar(para.olcek);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.renkler[para.aile % this.renkler.length]);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
