// Ajan 25 — Tekrarlanan küçük süsler tek çizim çağrısıyla: kovalayan ışık noktaları, perçinler, metal kenar profilleri.
import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

interface IsikNoktasi {
  yol: number;
  /** Yol boyunca konum (0..1). */
  t: number;
}

interface IsikYolu {
  renk: Color;
  /** Saniyede kaç dalga geçer. */
  hiz: number;
  /** Yol boyunca aynı anda kaç dalga başı var. */
  dalga: number;
}

/**
 * Kovalayan (chase) ışık noktaları. Parlaklık bilerek düşük: taban 0.08, dalga başı en çok ~0.5 (bloom eşiğinin altında).
 * Kutlama (büyük dökülme) sırasında tüm yollar kısa süre hızlı altın dalgaya döner.
 */
export class KovalayanIsiklar {
  mesh: InstancedMesh | null = null;
  private readonly noktalar: { p: Vector3; n: IsikNoktasi }[] = [];
  private readonly yollar: IsikYolu[] = [];
  private zaman = 0;
  private kutlama = 0;
  private nabiz = 0;
  private readonly altin = new Color();
  private readonly c = new Color();

  /** hareketAz: hareket azaltma açıksa dalgalar akmaz; noktalar sabit, loş yanar. */
  constructor(
    altinRenk: string,
    private readonly hareketAz = false,
  ) {
    this.altin.set(altinRenk);
  }

  /** a'dan b'ye eşit aralıklı adet nokta ekler. */
  yolEkle(a: Vector3, b: Vector3, adet: number, renk: string, hiz = 0.35, dalga = 1): void {
    const yol = this.yollar.length;
    this.yollar.push({ renk: new Color(renk), hiz, dalga });
    for (let i = 0; i < adet; i++) {
      const t = adet === 1 ? 0 : i / (adet - 1);
      this.noktalar.push({ p: new Vector3().lerpVectors(a, b, t), n: { yol, t } });
    }
  }

  kur(yaricap = 0.05): InstancedMesh {
    const m = new InstancedMesh(new IcosahedronGeometry(yaricap, 1), new MeshBasicMaterial({ color: '#ffffff' }), this.noktalar.length);
    const mat = new Matrix4();
    this.noktalar.forEach((n, i) => {
      mat.makeTranslation(n.p.x, n.p.y, n.p.z);
      m.setMatrixAt(i, mat);
      m.setColorAt(i, this.c.setRGB(0, 0, 0));
    });
    m.instanceColor?.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
    this.mesh = m;
    this.guncelle(0);
    return m;
  }

  /** guc ≥ 0.95: büyük dökülme kutlaması; daha küçükse kısa bir nabız. */
  tetikle(guc: number): void {
    if (guc >= 0.95) this.kutlama = 1;
    else this.nabiz = Math.min(1, this.nabiz + guc * 0.6);
  }

  guncelle(dt: number): void {
    const m = this.mesh;
    if (!m) return;
    if (!this.hareketAz) this.zaman += dt;
    this.kutlama = Math.max(0, this.kutlama - dt / 1.6);
    this.nabiz = Math.max(0, this.nabiz - dt * 2.5);
    const z = this.zaman;
    const k = this.kutlama;
    for (let i = 0; i < this.noktalar.length; i++) {
      const { yol, t } = this.noktalar[i].n;
      const y = this.yollar[yol];
      // dalga başı f≈0, kuyruk geride söner
      let f = (t * y.dalga - z * y.hiz) % 1;
      if (f < 0) f += 1;
      const bas = this.hareketAz ? 0.25 : Math.exp(-f * 7);
      let parlak = 0.08 + 0.3 * bas + 0.12 * this.nabiz;
      this.c.copy(y.renk);
      if (k > 0 && !this.hareketAz) {
        let f2 = (t * 3 - z * 2.2) % 1;
        if (f2 < 0) f2 += 1;
        const bas2 = Math.exp(-f2 * 5);
        this.c.lerp(this.altin, Math.min(1, k * 1.5));
        parlak = parlak * (1 - k) + (0.1 + 0.4 * bas2) * k;
      }
      m.setColorAt(i, this.c.multiplyScalar(parlak));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/** Perçinler: yüzey normaline göre yönlenmiş küçük basık silindirler. */
export class Percinler {
  private readonly liste: { p: Vector3; n: Vector3; r: number }[] = [];

  ekle(p: Vector3, normal: Vector3, r = 1): void {
    this.liste.push({ p, n: normal.clone().normalize(), r });
  }

  /** a'dan b'ye eşit aralıklı perçin sırası. */
  sira(a: Vector3, b: Vector3, adet: number, normal: Vector3, r = 1): void {
    for (let i = 0; i < adet; i++) this.ekle(new Vector3().lerpVectors(a, b, adet === 1 ? 0.5 : i / (adet - 1)), normal, r);
  }

  kur(malzeme: MeshStandardMaterial): InstancedMesh {
    const geo = new CylinderGeometry(0.05, 0.058, 0.035, 10, 1);
    const m = new InstancedMesh(geo, malzeme, this.liste.length);
    const o = new Object3D();
    const yukari = new Vector3(0, 1, 0);
    const q = new Quaternion();
    this.liste.forEach((p, i) => {
      o.position.copy(p.p);
      q.setFromUnitVectors(yukari, p.n);
      o.quaternion.copy(q);
      o.scale.setScalar(p.r);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.frustumCulled = false;
    return m;
  }
}

/** İnce metal kenar profilleri: birçok kutu tek geometriye birleştirilir (tek çizim çağrısı). */
export class Profiller {
  private readonly parcalar: BufferGeometry[] = [];

  /** Merkez + boyutla kutu profil ekler. */
  kutu(gx: number, gy: number, gz: number, x: number, y: number, z: number): void {
    const g = new BoxGeometry(gx, gy, gz);
    g.translate(x, y, z);
    this.parcalar.push(g);
  }

  /** x ekseni boyunca yuvarlak çubuk. */
  cubukX(uzunluk: number, r: number, x: number, y: number, z: number): void {
    const g = new CylinderGeometry(r, r, uzunluk, 10, 1);
    g.rotateZ(Math.PI / 2);
    g.translate(x, y, z);
    this.parcalar.push(g);
  }

  /** z ekseni boyunca yuvarlak çubuk. */
  cubukZ(uzunluk: number, r: number, x: number, y: number, z: number): void {
    const g = new CylinderGeometry(r, r, uzunluk, 10, 1);
    g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
    this.parcalar.push(g);
  }

  /** y ekseni boyunca (dikey) yuvarlak çubuk. */
  cubukY(uzunluk: number, r: number, x: number, y: number, z: number): void {
    const g = new CylinderGeometry(r, r, uzunluk, 10, 1);
    g.translate(x, y, z);
    this.parcalar.push(g);
  }

  /** Önceden konumlanmış hazır bir geometri ekler (ör. döndürülmüş düzlem). */
  geometri(g: BufferGeometry): void {
    this.parcalar.push(g);
  }

  get bos(): boolean {
    return this.parcalar.length === 0;
  }

  /** golgeAlir: para gölgesi düşmeyen parçalarda (gövde altı, ince profiller) gölge örneklemesi boşuna yapılmasın. */
  kur(malzeme: MeshStandardMaterial | MeshBasicMaterial, golgeAlir = true): Mesh {
    // Kutu ve silindir geometrilerinin öznitelikleri aynı (position, normal, uv); gruplar atılır.
    const parcalar = this.parcalar.map((g) => {
      const n = g.toNonIndexed();
      n.clearGroups();
      return n;
    });
    const birlesik = mergeGeometries(parcalar, false);
    for (const g of this.parcalar) g.dispose();
    for (const g of parcalar) g.dispose();
    const m = new Mesh(birlesik ?? new BufferGeometry(), malzeme);
    m.receiveShadow = golgeAlir;
    return m;
  }
}

/**
 * Ajan 18 — Kendi ışığıyla yanan (ışıksız) neon şeritler: farklı renk ve güçteki kutular köşe rengiyle tek geometride,
 * tek çizim çağrısında. Görünüm, siyah gövde + emissive (renk × güç) malzemesiyle aynıdır (ışık hesabı yapılmaz).
 */
export class IsikliSeritler {
  private readonly parcalar: BufferGeometry[] = [];

  kutu(gx: number, gy: number, gz: number, x: number, y: number, z: number, renk: Color, guc: number): void {
    const g = new BoxGeometry(gx, gy, gz).toNonIndexed();
    g.clearGroups();
    g.translate(x, y, z);
    const n = g.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      c[i * 3] = renk.r * guc;
      c[i * 3 + 1] = renk.g * guc;
      c[i * 3 + 2] = renk.b * guc;
    }
    g.setAttribute('color', new Float32BufferAttribute(c, 3));
    this.parcalar.push(g);
  }

  kur(): Mesh {
    const birlesik = mergeGeometries(this.parcalar, false);
    for (const g of this.parcalar) g.dispose();
    return new Mesh(birlesik ?? new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true }));
  }
}
