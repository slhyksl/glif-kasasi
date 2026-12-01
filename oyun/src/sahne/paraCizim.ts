// Ajan 12/24 — Paraları çizer: her kademe ve her güç parası için bir InstancedMesh (en fazla 15 örnekli çizim).
// Kademe başına ayrı geometri (pahlı kenar; 8–10'da fistolu dış hat; güç paralarında altıgen) ve ayrı dokular.
// Görünüm verisi: tasarim/glifler.json → kademeler[].gorunum (sanat/glifler/paraStili.ts ile çözülür).
import { type BufferGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { GlifVerisi, GucTuru, KademeTanim, ParaAyar } from '../veri';
import type { ParaCismi } from '../fizik/dunya';
import { paraDokulariUret, gucDokulariUret, ONAYLI_TOHUMLAR, GUC_HATTI, type ParaDokulari } from '../../../sanat/glifler/glifDoku';
import { paraGeometrisi, DAIRE, type DisHat } from '../../../sanat/glifler/paraGeometri';
import { gorunumCoz, isimaGucu, kenarMalzemesi, GUC_NABIZ, type ParaGorunum } from '../../../sanat/glifler/paraStili';
import { aileHalkasi, aileIziCoz, aileKatmaniHazirla, aileMalzemesiUygula, aileYaz } from '../../../sanat/glifler/aileIzi';

interface Katman {
  mesh: InstancedMesh;
  yuz: MeshStandardMaterial;
  sayi: number;
}

/** Kademenin dış hattı: fisto sayısı > 0 ise dilimli, değilse daire. */
export function kademeHatti(g: ParaGorunum): DisHat {
  return g.dilim > 0 ? { dilim: g.dilim, dilimDerinlik: 0.06, kose: 0 } : DAIRE;
}

/** Kademe geometrisi: sık görülen düşük kademeler az üçgenli, nadir üst kademeler daha ayrıntılı. */
export function kademeGeometrisi(ayar: ParaAyar, g: ParaGorunum, kademe: number): BufferGeometry {
  const hat = kademeHatti(g);
  return paraGeometrisi({
    yaricap: ayar.yaricap,
    kalinlik: ayar.kalinlik,
    hat,
    segment: kademe <= 3 ? 32 : 40,
    pah: ayar.kenarYuvarlama,
    pahAdim: 0,
  });
}

/** Güç parası geometrisi: altıgen; köşeler çarpıcı yarıçapını biraz aşar ki düz kenarlar küçük görünmesin. */
export function gucGeometrisi(ayar: ParaAyar): BufferGeometry {
  return paraGeometrisi({ yaricap: ayar.yaricap, kalinlik: ayar.kalinlik * 1.1, disOran: 1.06, hat: GUC_HATTI, pah: ayar.kenarYuvarlama });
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
    const katmanKur = (geo: BufferGeometry, d: ParaDokulari, isima: string, guc: number, kenarPuruz: number, kenarMetal: number): Katman => {
      const yuz = new MeshStandardMaterial({
        color: '#ffffff',
        map: d.yuz,
        normalMap: d.normal,
        roughnessMap: d.malzeme,
        metalnessMap: d.malzeme,
        roughness: 1,
        metalness: 1,
        emissive: isima,
        emissiveMap: d.isima,
        emissiveIntensity: guc,
      });
      const kenar = new MeshStandardMaterial({ color: '#ffffff', map: d.kenar, metalness: kenarMetal, roughness: kenarPuruz });
      // geometri grupları: 0 yan, 1 üst, 2 alt
      const mesh = new InstancedMesh(geo, [kenar, yuz, yuz], kapasite);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshler.push(mesh);
      return { mesh, yuz, sayi: 0 };
    };
    // Ajan 24: aile kimliği (glif mine rengi + halka deseni) dokuyu çoğaltmadan shader'da; aile = instanceColor.r
    const aileIzleri = glifler.aileler.map((a, i) => aileIziCoz(i, a));
    for (const k of glifler.kademeler) {
      const g = gorunumCoz(k.kademe, (k as KademeTanim & { gorunum?: Partial<ParaGorunum> }).gorunum);
      const d = paraDokulariUret(ONAYLI_TOHUMLAR[k.tohumSirasi % ONAYLI_TOHUMLAR.length], g, kademeHatti(g), k.kademe);
      const km = kenarMalzemesi(g);
      const katman = katmanKur(kademeGeometrisi(ayar, g, k.kademe), d, k.isima, isimaGucu(k.kademe), km.puruz, km.metal);
      aileMalzemesiUygula(katman.yuz, aileIzleri, aileHalkasi(g));
      aileKatmaniHazirla(katman.mesh);
      this.kademeKatmanlari.push(katman);
    }
    const gucGeo = gucGeometrisi(ayar);
    for (const g of glifler.guc) this.gucKatmanlari.set(g.id, katmanKur(gucGeo, gucDokulariUret(g.id, g.renk), g.renk, GUC_NABIZ.taban, 0.34, 0.7));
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
      if (!para.guc) aileYaz(katman.mesh, katman.sayi, para.aile);
      katman.mesh.setMatrixAt(katman.sayi++, this.m);
    }
    const nabiz = GUC_NABIZ.taban + Math.sin(this.zaman * GUC_NABIZ.hiz) * GUC_NABIZ.genlik;
    for (const k of this.gucKatmanlari.values()) k.yuz.emissiveIntensity = nabiz;
    for (const k of [...this.kademeKatmanlari, ...this.gucKatmanlari.values()]) {
      k.mesh.count = k.sayi;
      k.mesh.instanceMatrix.needsUpdate = true;
      if (k.mesh.instanceColor) k.mesh.instanceColor.needsUpdate = true;
    }
  }
}
