// Ajan 25 — Makine süsleri: kovalayan ışıklar parlama kuralını aşmaz, toplu süsler tek çizim çağrısıdır.
import { describe, expect, it } from 'vitest';
import { Color, InstancedMesh, MeshStandardMaterial, Vector3 } from 'three';
import { KovalayanIsiklar, Percinler, Profiller } from '../../sanat/makineler/susler';

function enParlak(m: InstancedMesh): number {
  const c = new Color();
  let enCok = 0;
  for (let i = 0; i < m.count; i++) {
    m.getColorAt(i, c);
    enCok = Math.max(enCok, c.r, c.g, c.b);
  }
  return enCok;
}

describe('kovalayan ışıklar', () => {
  const kur = (hareketAz = false) => {
    const k = new KovalayanIsiklar('#ffcf5a', hareketAz);
    k.yolEkle(new Vector3(-3, 0, 0), new Vector3(3, 0, 0), 15, '#3df5ff', 0.3, 2);
    k.yolEkle(new Vector3(-3, 1, 0), new Vector3(3, 1, 0), 9, '#b04dff', 0.3, 1);
    return { k, m: k.kur() };
  };

  it('tek InstancedMesh, nokta sayısı kadar örnek', () => {
    const { m } = kur();
    expect(m).toBeInstanceOf(InstancedMesh);
    expect(m.count).toBe(24);
  });

  it('parlaklık her an bloom eşiğinin altında (kutlama ve nabız dahil)', () => {
    const { k, m } = kur();
    let enCok = 0;
    for (let i = 0; i < 240; i++) {
      if (i === 30) k.tetikle(1);
      if (i % 20 === 0) k.tetikle(0.6);
      k.guncelle(1 / 60);
      enCok = Math.max(enCok, enParlak(m));
    }
    expect(enCok).toBeGreaterThan(0.05);
    expect(enCok).toBeLessThanOrEqual(0.6);
  });

  it('dalga başı yol boyunca ilerler (noktalar zamanla değişir)', () => {
    const { k, m } = kur();
    const c = new Color();
    m.getColorAt(0, c);
    const once = c.g;
    for (let i = 0; i < 30; i++) k.guncelle(1 / 60);
    m.getColorAt(0, c);
    expect(c.g).not.toBeCloseTo(once, 4);
  });

  it('hareket azaltmada ışıklar akmaz', () => {
    const { k, m } = kur(true);
    const c = new Color();
    k.guncelle(1 / 60);
    m.getColorAt(3, c);
    const once = c.g;
    for (let i = 0; i < 60; i++) k.guncelle(1 / 60);
    m.getColorAt(3, c);
    expect(c.g).toBeCloseTo(once, 5);
  });
});

describe('toplu süsler', () => {
  it('perçinler tek InstancedMesh', () => {
    const p = new Percinler();
    p.sira(new Vector3(0, 0, 0), new Vector3(1, 0, 0), 7, new Vector3(0, 0, 1));
    p.ekle(new Vector3(0, 1, 0), new Vector3(1, 0, 0));
    const m = p.kur(new MeshStandardMaterial());
    expect(m.count).toBe(8);
  });

  it('profiller tek geometriye birleşir', () => {
    const p = new Profiller();
    p.kutu(1, 1, 1, 0, 0, 0);
    p.cubukX(2, 0.05, 0, 1, 0);
    p.cubukY(2, 0.05, 1, 0, 0);
    p.cubukZ(2, 0.05, 0, 0, 1);
    const m = p.kur(new MeshStandardMaterial());
    expect(Array.isArray(m.material)).toBe(false);
    expect(m.geometry.getAttribute('position').count).toBeGreaterThan(36);
    expect(m.geometry.groups.length).toBe(0);
  });
});
