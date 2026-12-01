// Ajan 18 — Performans Mühendisi. Çizim ölçümü (çağrı, üçgen, doku belleği), sahne dökümü ve uyarlamalı piksel oranı.
// Ölçüm kancası yalnızca ?test ile açılır: window.__glifPerf (Playwright ölçüm betiği /home/claude/araclar/perf18.py).
import type { Material, Mesh, Object3D, Scene, Texture, WebGLRenderer } from 'three';

/** Bir dokunun GPU'daki yaklaşık boyutu (bayt): RGBA8 varsayımı, mipmap varsa ×4/3. */
export function dokuBaytlari(t: Texture): number {
  const img = (t as Texture & { image?: { width?: number; height?: number } | null }).image;
  const g = img?.width ?? 0;
  const y = img?.height ?? 0;
  if (!g || !y) return 0;
  const mip = t.generateMipmaps && t.minFilter !== 1006 && t.minFilter !== 1003; // LinearFilter, NearestFilter
  return g * y * 4 * (mip ? 4 / 3 : 1);
}

const DOKU_ALANLARI = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap'] as const;

function malzemeler(m: Material | Material[]): Material[] {
  return Array.isArray(m) ? m : [m];
}

/** Sahnedeki (görünür) malzemelerin kullandığı tekil dokular. */
export function sahneDokulari(sahne: Scene): Set<Texture> {
  const dokular = new Set<Texture>();
  sahne.traverseVisible((o) => {
    const mat = (o as Mesh).material;
    if (!mat) return;
    for (const m of malzemeler(mat)) {
      const kayit = m as unknown as Record<string, unknown>;
      for (const alan of DOKU_ALANLARI) {
        const d = kayit[alan] as Texture | null | undefined;
        if (d && (d as Texture).isTexture) dokular.add(d);
      }
      const u = (m as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
      if (u) for (const k in u) if ((u[k].value as Texture | null)?.isTexture) dokular.add(u[k].value as Texture);
    }
  });
  return dokular;
}

/** Dokular boyuta göre (en büyükler önce): hangi malzeme alanında, kaç piksel, kaç KB. */
export function dokuDokumu(sahne: Scene): { boyut: string; kb: number; alan: string; mip: boolean }[] {
  const kayit = new Map<Texture, string>();
  sahne.traverseVisible((o) => {
    const mat = (o as Mesh).material;
    if (!mat) return;
    for (const m of malzemeler(mat)) {
      const r = m as unknown as Record<string, unknown>;
      for (const alan of DOKU_ALANLARI) {
        const d = r[alan] as Texture | null | undefined;
        if (d?.isTexture && !kayit.has(d)) kayit.set(d, `${o.parent?.type ?? ''}>${o.type}.${alan}`);
      }
    }
  });
  return [...kayit.entries()]
    .map(([d, alan]) => {
      const img = d.image as { width?: number; height?: number } | null;
      return { boyut: `${img?.width ?? 0}x${img?.height ?? 0}`, kb: Math.round(dokuBaytlari(d) / 1024), alan, mip: d.generateMipmaps };
    })
    .sort((a, b) => b.kb - a.kb);
}

export interface CizimOlcumu {
  /** Son karedeki toplam çizim çağrısı (gölge + ana + parlama geçişleri). */
  cagri: number;
  ucgen: number;
  nokta: number;
  /** GPU'daki doku/geometri/program sayısı (renderer.info.memory). */
  doku: number;
  geometri: number;
  program: number;
  /** Sahne malzemelerindeki dokuların yaklaşık boyutu (MB, mipmap dahil). */
  dokuMB: number;
  pikselOrani: number;
  tuvalPiksel: [number, number];
}

export function cizimOlcumu(renderer: WebGLRenderer, sahne: Scene): CizimOlcumu {
  let bayt = 0;
  for (const d of sahneDokulari(sahne)) bayt += dokuBaytlari(d);
  const env = sahne.environment;
  if (env) bayt += dokuBaytlari(env);
  const i = renderer.info;
  const c = renderer.domElement;
  return {
    cagri: i.render.calls,
    ucgen: i.render.triangles,
    nokta: i.render.points,
    doku: i.memory.textures,
    geometri: i.memory.geometries,
    program: i.programs?.length ?? 0,
    dokuMB: Math.round((bayt / 1048576) * 100) / 100,
    pikselOrani: renderer.getPixelRatio(),
    tuvalPiksel: [c.width, c.height],
  };
}

export interface NesneKaydi {
  no: number;
  yol: string;
  tur: string;
  ucgen: number;
  ornek: number;
  grup: number;
  saydam: boolean;
  golge: boolean;
  malzeme: string;
}

/** Çizilen her nesnenin dökümü (pahalı nesneleri tek tek kapatarak bulmak için). */
export function nesneDokumu(sahne: Scene): { liste: NesneKaydi[]; nesneler: Object3D[] } {
  const liste: NesneKaydi[] = [];
  const nesneler: Object3D[] = [];
  const yolu = (o: Object3D): string => {
    const parca: string[] = [];
    let x: Object3D | null = o;
    while (x && x.parent) {
      parca.unshift(`${x.name || x.type}#${x.parent.children.indexOf(x)}`);
      x = x.parent;
    }
    return parca.join('/');
  };
  sahne.traverse((o) => {
    const m = o as Mesh & { count?: number; isInstancedMesh?: boolean; isPoints?: boolean };
    if (!m.isMesh && !m.isPoints) return;
    const g = m.geometry;
    const idx = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
    const mats = malzemeler(m.material);
    liste.push({
      no: nesneler.length,
      yol: yolu(o),
      tur: m.isInstancedMesh ? 'InstancedMesh' : o.type,
      ucgen: m.isPoints ? 0 : Math.round(idx / 3),
      ornek: m.isInstancedMesh ? (m.count ?? 0) : 1,
      grup: Math.max(1, g.groups.length),
      saydam: mats.some((x) => x.transparent),
      golge: o.castShadow,
      malzeme: mats.map((x) => x.type.replace('Material', '')).join('+'),
    });
    nesneler.push(o);
  });
  return { liste, nesneler };
}

export interface PikselAyar {
  /** En yüksek piksel oranı (cihazınki bunu aşarsa kırpılır). */
  enCok: number;
  /** Uyarlama en çok buraya kadar iner. */
  enAz: number;
  /** Bu kare süresinin (ms) üstü "yavaş" sayılır (≈ 48 fps). */
  yavasMs: number;
  /** Bu kare süresinin altı "rahat" sayılır (≈ 57 fps). */
  rahatMs: number;
}

export const PIKSEL_AYAR: PikselAyar = { enCok: 2, enAz: 1, yavasMs: 21, rahatMs: 17.5 };

/**
 * Uyarlamalı piksel oranı: 2 sn'lik pencerelerde ortalama kare süresine bakar. Yavaşsa oranı %15 düşürür (en az `enAz`),
 * uzun süre rahatsa bir basamak geri çıkar. Yavaş bulunan oranın üstüne bir daha çıkmaz (gidip gelme olmasın).
 * Sekme gizliyken ya da 400 ms'den uzun kareler (yükleme, sekme dönüşü, derleme takılması) hesaba katılmaz.
 */
export class UyarlamaliPiksel {
  oran: number;
  private readonly tavan: number;
  /** Yavaş bulunmuş en düşük oran: bir daha buna (ve üstüne) çıkılmaz. */
  private yasak = Infinity;
  private toplam = 0;
  private adet = 0;
  private sure = 0;
  private rahatSure = 0;
  private isinma = 1.5;

  constructor(
    cihazOrani: number,
    private readonly ayar: PikselAyar = PIKSEL_AYAR,
  ) {
    this.tavan = Math.max(ayar.enAz, Math.min(ayar.enCok, cihazOrani || 1));
    this.oran = this.tavan;
  }

  /** Kare süresini ekler; oran değiştiyse yeni oranı, değişmediyse null döndürür. */
  ekle(dtMs: number): number | null {
    // Sekme dönüşü, yükleme ya da gölgelendirici derleme takılması: ölçüme katma (çok yavaş cihaz yine 2-3 fps'te uyarlanır)
    if (dtMs > 400 || (typeof document !== 'undefined' && document.hidden)) return null;
    if (this.isinma > 0) {
      this.isinma -= dtMs / 1000;
      return null;
    }
    this.toplam += dtMs;
    this.adet++;
    this.sure += dtMs / 1000;
    if (this.sure < 2) return null;
    const ort = this.toplam / this.adet;
    this.toplam = 0;
    this.adet = 0;
    this.sure = 0;
    if (ort > this.ayar.yavasMs) {
      this.rahatSure = 0;
      if (this.oran <= this.ayar.enAz) return null;
      this.yasak = Math.min(this.yasak, this.oran);
      return this.ayarla(Math.max(this.ayar.enAz, this.oran * 0.85));
    }
    if (ort < this.ayar.rahatMs) {
      this.rahatSure += 2;
      const ust = Math.min(this.tavan, this.oran / 0.85);
      if (this.rahatSure >= 8 && ust > this.oran + 0.01 && ust < this.yasak - 0.01) {
        this.rahatSure = 0;
        return this.ayarla(ust);
      }
    } else this.rahatSure = 0;
    return null;
  }

  private ayarla(yeni: number): number {
    this.oran = Math.round(yeni * 100) / 100;
    this.isinma = 0.5;
    return this.oran;
  }
}
