// Ajan 24 (tur 5) — glif ailesi kimliği: altı aile renk ve desenle ayrılır, doku çoğalmaz, ışıma tonu sınırda kalır.
import { describe, expect, it } from 'vitest';
import { InstancedMesh, MeshStandardMaterial, ShaderLib, BufferGeometry, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import gliflerJson from '../../tasarim/glifler.json';
import {
  aileHalkasi,
  aileIziCoz,
  aileKatmaniHazirla,
  aileMalzemesiUygula,
  aileYaz,
  mineRengi,
  DESENLER,
  ISIMA_TONU_TAVANI,
  MINE_TAVANI,
  VARSAYILAN_AILE_IZLERI,
} from '../../sanat/glifler/aileIzi';
import { gorunumCoz, parlaklik, renkFarki } from '../../sanat/glifler/paraStili';

const aileler = gliflerJson.aileler;
const izler = aileler.map((a, i) => aileIziCoz(i, a));

describe('glif aileleri — veri', () => {
  it("altı ailenin JSON'da geçerli rengi, ışıma tonu ve birbirinden farklı deseni var", () => {
    expect(aileler).toHaveLength(6);
    izler.forEach((iz, i) => {
      const a = aileler[i] as (typeof aileler)[number] & { gorunum: { desen: string } };
      expect(iz).toEqual({ renk: a.metal, isima: a.isima, desen: a.gorunum.desen });
    });
    expect(new Set(izler.map((i) => i.desen)).size).toBe(6);
    expect(izler).toEqual(VARSAYILAN_AILE_IZLERI);
  });

  it('ailelerin açılma ve ses sayılarına dokunulmadı (Ajan 07)', () => {
    expect(aileler.map((a) => [a.id, a.sesCarpani, a.acilma.toplamKazanc, a.acilma.toz, a.acilma.karisimAgirligi])).toEqual([
      [0, 1.0, 0, 0, 1],
      [1, 1.12, 1500, 25, 1],
      [2, 0.9, 6000, 80, 1],
      [3, 1.25, 30000, 250, 1],
      [4, 0.8, 150000, 700, 1],
      [5, 1.4, 750000, 2000, 1],
    ]);
  });

  it('bozuk aile verisi varsayılana döner', () => {
    expect(aileIziCoz(3, { metal: 'mor', isima: 12, gorunum: { desen: 'yildiz' } })).toEqual(VARSAYILAN_AILE_IZLERI[3]);
    expect(aileIziCoz(9, null)).toEqual(VARSAYILAN_AILE_IZLERI[3]);
  });
});

describe('glif aileleri — ayırt edilebilirlik ve parlama', () => {
  it('aile mine renkleri her çiftte belirgin farklı (CIE76 ΔE ≥ 35)', () => {
    for (let i = 0; i < 6; i++)
      for (let j = i + 1; j < 6; j++) expect(renkFarki(izler[i].renk, izler[j].renk), `${i}-${j}`).toBeGreaterThanOrEqual(35);
  });

  it('ışıma tonları Sirel camgöbeğinden parlak değil; mine rengi tavanı aşmaz', () => {
    for (const iz of izler) {
      expect(parlaklik(iz.isima)).toBeLessThanOrEqual(ISIMA_TONU_TAVANI);
      expect(parlaklik(mineRengi(iz.renk))).toBeLessThanOrEqual(MINE_TAVANI + 0.005);
    }
  });

  it('aile halkası glif alanı ile dış halka arasında; kademe çentiklerine ve boncuklara değmez', () => {
    for (let k = 1; k <= 10; k++) {
      const g = gorunumCoz(k, null);
      const h = aileHalkasi(g);
      expect(h.r + h.w).toBeLessThan(g.ic === 'metal' ? 0.763 : 0.645); // metal: boncuk iç kenarı; taşlı: kakma iç kenarı
      expect(h.r - h.w).toBeGreaterThan(0.5);
    }
  });
});

describe('glif aileleri — çizim', () => {
  it('shader parçası three 0.187 standart malzemesine uyar (yer tutucular var, renk çarpımı kapanır)', () => {
    const mat = new MeshStandardMaterial({ emissiveIntensity: 0.4 });
    aileMalzemesiUygula(mat, izler, { r: 0.715, w: 0.045 });
    expect(mat.emissive.getHexString()).toBe('ffffff');
    expect(mat.emissiveIntensity).toBe(0.4);
    const kaynak = ShaderLib.physical.fragmentShader;
    for (const parca of ['#include <common>', '#include <color_fragment>', '#include <emissivemap_fragment>']) expect(kaynak).toContain(parca);
    const s = { fragmentShader: kaynak, vertexShader: ShaderLib.physical.vertexShader, uniforms: {} } as unknown as WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(s, {} as WebGLRenderer);
    expect(s.fragmentShader).not.toContain('#include <color_fragment>');
    expect(s.fragmentShader).toContain('aileDesen(');
    expect(s.fragmentShader).toContain('emissive.r');
    expect(Object.keys(s.uniforms)).toEqual(expect.arrayContaining(['uAileRenk', 'uAileIsima', 'uAileDesen', 'uAileHalka']));
    const desen = s.uniforms.uAileDesen.value as Float32Array;
    expect(Array.from(desen)).toEqual(izler.map((i) => DESENLER.indexOf(i.desen)));
    expect(mat.customProgramCacheKey()).toBe('aileIzi1');
  });

  it('örnek rengi aile numarasını taşır; yan kenar malzemesinde renk çarpımı kapatılır', () => {
    const yuz = new MeshStandardMaterial();
    aileMalzemesiUygula(yuz, izler, { r: 0.6, w: 0.04 });
    const kenar = new MeshStandardMaterial();
    const mesh = new InstancedMesh(new BufferGeometry(), [kenar, yuz, yuz], 8);
    aileKatmaniHazirla(mesh);
    expect(mesh.instanceColor).not.toBeNull();
    expect(Array.from(mesh.instanceColor!.array).every((v) => v === 0)).toBe(true);
    aileYaz(mesh, 3, 5);
    aileYaz(mesh, 4, 99);
    expect(mesh.instanceColor!.getX(3)).toBe(5);
    expect(mesh.instanceColor!.getX(4)).toBe(5);
    expect(kenar.customProgramCacheKey()).toContain('aileRenkKapali');
    const s = { fragmentShader: ShaderLib.physical.fragmentShader, uniforms: {} } as unknown as WebGLProgramParametersWithUniforms;
    kenar.onBeforeCompile(s, {} as WebGLRenderer);
    expect(s.fragmentShader).not.toContain('#include <color_fragment>');
    // ikinci kez hazırlamak yamayı katlamaz
    aileKatmaniHazirla(mesh);
    expect(kenar.customProgramCacheKey().split('aileRenkKapali')).toHaveLength(2);
  });
});
