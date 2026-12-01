// Ajan 18 — Performans: uyarlamalı piksel oranı, para yüz gruplarının birleşmesi, neon şeritlerin tek çizimi,
// doku belleği hesabı ve Rapier wasm'ın pakette ayrı dosyaya çıkarılması.
import { describe, expect, it } from 'vitest';
import { CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Texture } from 'three';
import { UyarlamaliPiksel, PIKSEL_AYAR, dokuBaytlari, sahneDokulari, nesneDokumu } from '../../oyun/src/sahne/performans';
import { kademeGeometrisi, gucGeometrisi, yuzGruplariniBirlestir, yakinlikAnahtari } from '../../oyun/src/sahne/paraCizim';
import { gorunumCoz } from '../../sanat/glifler/paraStili';
import { IsikliSeritler } from '../../sanat/makineler/susler';
import { CEKIRDEK } from '../../oyun/src/veri';
import yapilandirma from '../../vite.config';

/** n saniye boyunca sabit kare süresi besler; son değişikliği döndürür. */
function besle(u: UyarlamaliPiksel, ms: number, saniye: number): number | null {
  let son: number | null = null;
  for (let t = 0; t < saniye * 1000; t += ms) {
    const r = u.ekle(ms);
    if (r !== null) son = r;
  }
  return son;
}

describe('uyarlamalı piksel oranı', () => {
  it('cihaz oranı en çok 2 ile sınırlanır', () => {
    expect(new UyarlamaliPiksel(3).oran).toBe(2);
    expect(new UyarlamaliPiksel(1).oran).toBe(1);
    expect(new UyarlamaliPiksel(0).oran).toBe(PIKSEL_AYAR.enAz);
  });

  it('rahat karede (60 fps) oran değişmez', () => {
    const u = new UyarlamaliPiksel(2);
    expect(besle(u, 16.7, 30)).toBeNull();
    expect(u.oran).toBe(2);
  });

  it('yavaş karede (30 fps) adım adım düşer, en az sınırın altına inmez', () => {
    const u = new UyarlamaliPiksel(2);
    besle(u, 33, 4.5);
    expect(u.oran).toBeLessThan(2);
    expect(u.oran).toBeGreaterThan(1.5);
    besle(u, 33, 60);
    expect(u.oran).toBe(PIKSEL_AYAR.enAz);
  });

  it('ısınma süresi ve uzun takılmalar (yükleme, sekme dönüşü) sayılmaz', () => {
    const u = new UyarlamaliPiksel(2);
    expect(besle(u, 33, 1.4)).toBeNull();
    for (let i = 0; i < 50; i++) u.ekle(500);
    expect(u.oran).toBe(2);
  });

  it('çok yavaş cihazda (5 fps) da uyarlanır', () => {
    const u = new UyarlamaliPiksel(2);
    besle(u, 200, 10);
    expect(u.oran).toBeLessThan(1.5);
  });

  it('hızlanınca geri çıkar ama yavaş bulunan orana dönmez (gidip gelme yok)', () => {
    const u = new UyarlamaliPiksel(2);
    besle(u, 33, 4.5);
    const dusuk = u.oran;
    besle(u, 33, 3);
    expect(u.oran).toBeLessThan(dusuk);
    besle(u, 12, 60);
    expect(u.oran).toBeGreaterThan(dusuk - 0.3);
    expect(u.oran).toBeLessThan(2);
  });
});

describe('para çizimi', () => {
  const ayar = CEKIRDEK.para;

  it('üst ve alt yüz tek grupta birleşir (yan + yüz = 2 çizim), üçgenler korunur', () => {
    for (const kademe of [1, 5, 10]) {
      const geo = kademeGeometrisi(ayar, gorunumCoz(kademe), kademe);
      const toplam = geo.groups.reduce((a, g) => a + g.count, 0);
      yuzGruplariniBirlestir(geo);
      expect(geo.groups.map((g) => g.materialIndex)).toEqual([0, 1]);
      expect(geo.groups.reduce((a, g) => a + g.count, 0)).toBe(toplam);
      yuzGruplariniBirlestir(geo);
      expect(geo.groups.length).toBe(2);
    }
    expect(yuzGruplariniBirlestir(gucGeometrisi(ayar)).groups.length).toBe(2);
  });

  it('önden arkaya anahtar: öndeki ve üstteki para önce çizilir', () => {
    expect(yakinlikAnahtari(0, 2)).toBeGreaterThan(yakinlikAnahtari(0, -2));
    expect(yakinlikAnahtari(1, 0)).toBeGreaterThan(yakinlikAnahtari(0, 0));
  });
});

describe('neon şeritler', () => {
  it('farklı renkteki kutular tek mesh, renk = renk × güç (ışıksız)', () => {
    const s = new IsikliSeritler();
    const kirmizi = new Color(1, 0, 0);
    s.kutu(1, 0.1, 0.1, 0, 0, 0, kirmizi, 1.2);
    s.kutu(1, 0.1, 0.1, 0, 1, 0, new Color(0, 0, 1), 0.5);
    const m = s.kur();
    expect(m).toBeInstanceOf(Mesh);
    expect((m.material as MeshBasicMaterial).vertexColors).toBe(true);
    const c = m.geometry.getAttribute('color');
    expect(c.count).toBe(72);
    expect(c.getX(0)).toBeCloseTo(1.2);
    expect(c.getZ(71)).toBeCloseTo(0.5);
  });
});

describe('ölçüm yardımcıları', () => {
  it('doku belleği: RGBA8, mipmap ile ×4/3', () => {
    const t = new Texture({ width: 256, height: 256 } as unknown as HTMLImageElement);
    expect(dokuBaytlari(t)).toBeCloseTo((256 * 256 * 4 * 4) / 3);
    t.generateMipmaps = false;
    expect(dokuBaytlari(t)).toBe(256 * 256 * 4);
    expect(dokuBaytlari(new Texture())).toBe(0);
  });

  it('sahne dokuları tekil sayılır; döküm çizilen nesneleri listeler', () => {
    const sahne = new Scene();
    const d = new CanvasTexture({ width: 64, height: 64 } as unknown as HTMLCanvasElement);
    const malz = new MeshBasicMaterial({ map: d });
    sahne.add(new Mesh(new PlaneGeometry(1, 1), malz), new Mesh(new PlaneGeometry(1, 1), malz));
    expect(sahneDokulari(sahne).size).toBe(1);
    const { liste } = nesneDokumu(sahne);
    expect(liste.length).toBe(2);
    expect(liste[0].ucgen).toBe(2);
  });
});

describe('paket: Rapier wasm ayrı dosya', () => {
  const eklenti = (yapilandirma as { plugins?: unknown[] }).plugins?.find((p) => (p as { name?: string })?.name === 'glif:rapier-wasm-ayir') as {
    apply: string;
    transform: (kod: string, id: string) => { code: string } | null;
  };

  it('yalnızca derlemede, gömülü base64 wasm adresle değişir', () => {
    expect(eklenti.apply).toBe('build');
    const kod = 'yield EI({module_or_path:oC.toByteArray("AGFzbQEAAAA=").buffer})';
    const r = eklenti.transform.call({ warn() {} }, kod, '/x/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs');
    expect(r?.code).toBe('yield EI({module_or_path:new URL("./rapier_wasm3d_bg.wasm", import.meta.url)})');
    expect(eklenti.transform.call({ warn() {} }, kod, '/x/oyun/src/main.ts')).toBeNull();
  });
});
