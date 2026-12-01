// Ajan 24 — para görünümü: kademeler birbirinden ayrılır, süs kademeyle artar, ışıma düşük kalır, geometri bütçede.
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import gliflerJson from '../../tasarim/glifler.json';
import {
  gorunumCoz,
  gorunurRenk,
  isimaGucu,
  karmasiklik,
  parlaklik,
  renkFarki,
  tavan,
  GUC_NABIZ,
  VARSAYILAN_GORUNUMLER,
  type ParaGorunum,
} from '../../sanat/glifler/paraStili';
import { disHatCarpani, paraGeometrisi, ucgenSayisi, DAIRE } from '../../sanat/glifler/paraGeometri';
import { centikAcilari, glifYollari, halkaYerlesimi, ONAYLI_TOHUMLAR, GUC_HATTI } from '../../sanat/glifler/glifDoku';
import { gucGeometrisi, kademeGeometrisi, kademeHatti } from '../../oyun/src/sahne/paraCizim';
import { CEKIRDEK } from '../../oyun/src/veri';

type Kademe = (typeof gliflerJson.kademeler)[number];
const kademeler = gliflerJson.kademeler as (Kademe & { gorunum: Partial<ParaGorunum> })[];
const gorunumler = kademeler.map((k) => gorunumCoz(k.kademe, k.gorunum));
const YAPI: (keyof ParaGorunum)[] = ['ic', 'kenarRengi', 'tirtik', 'bant', 'boncuk', 'kakma', 'susleme', 'dilim'];

describe('glif görünümü — veri', () => {
  it('ekonomi sayılarına dokunulmadı (değer 3^(k-1), ölçek, güç ağırlıkları, gucAyar)', () => {
    expect(kademeler.map((k) => k.deger)).toEqual(kademeler.map((k) => 3 ** (k.kademe - 1)));
    expect(kademeler.map((k) => k.olcek)).toEqual([1.0, 1.06, 1.12, 1.18, 1.24, 1.3, 1.36, 1.42, 1.48, 1.55]);
    expect(gliflerJson.guc.map((g) => [g.id, g.deger, g.agirlik])).toEqual([
      ['dalga', 5, 3],
      ['patlama', 5, 3],
      ['miknatis', 5, 2],
      ['yagmur', 5, 2],
      ['zaman', 5, 1],
    ]);
    expect(gliflerJson.gucAyar).toEqual({ dalgaHizi: 4.2, patlamaYaricapi: 3.2, patlamaHizi: 7.5, miknatisSuresi: 3.5, miknatisIvmesi: 9, yagmurAdet: 10, zamanSuresi: 5, zamanOlcegi: 0.45 });
  });

  it("her kademenin JSON'da eksiksiz ve geçerli bir görünümü var", () => {
    expect(kademeler).toHaveLength(10);
    kademeler.forEach((k, i) => {
      expect(gorunumler[i]).toEqual(k.gorunum);
      expect(k.metal).toMatch(/^#[0-9a-f]{6}$/i);
      expect(k.isima).toMatch(/^#[0-9a-f]{6}$/i);
    });
    // JSON ile koddaki varsayılanlar aynı kalsın (biri değişirse diğeri de güncellenmeli)
    gorunumler.forEach((g, i) => {
      const { kenarRengi, icRengi, icRengi2, ...yapi } = g;
      const { kenarRengi: k2, icRengi: i2, icRengi2: i22, ...yapi2 } = VARSAYILAN_GORUNUMLER[i];
      expect([kenarRengi, icRengi, icRengi2].every((r) => /^#[0-9a-f]{6}$/i.test(r))).toBe(true);
      expect([k2, i2, i22].every((r) => /^#[0-9a-f]{6}$/i.test(r))).toBe(true);
      expect(yapi).toEqual(yapi2);
    });
  });

  it('bozuk görünüm verisi varsayılana döner', () => {
    const g = gorunumCoz(3, { kenarRengi: 'kırmızı', ic: 'tahta' as never, tirtik: -4, boncuk: 1e9 });
    expect(g.kenarRengi).toBe(VARSAYILAN_GORUNUMLER[2].kenarRengi);
    expect(g.ic).toBe('metal');
    expect(g.tirtik).toBe(VARSAYILAN_GORUNUMLER[2].tirtik);
    expect(g.boncuk).toBe(64);
    expect(gorunumCoz(99, null).ad).toBe('prizma');
  });
});

describe('glif görünümü — ayırt edilebilirlik', () => {
  it('komşu kademelerin uzaktan görünen rengi belirgin farklı (CIE76 ΔE ≥ 30)', () => {
    for (let i = 0; i < 9; i++) expect(renkFarki(gorunurRenk(gorunumler[i]), gorunurRenk(gorunumler[i + 1]))).toBeGreaterThanOrEqual(30);
  });

  it('iç renkler (taş/metal) birbirine karışmaz: her çift ΔE ≥ 25', () => {
    for (let i = 0; i < 10; i++)
      for (let j = i + 1; j < 10; j++) expect(renkFarki(gorunumler[i].icRengi, gorunumler[j].icRengi), `${i + 1}-${j + 1}`).toBeGreaterThanOrEqual(25);
  });

  it('komşu kademeler en az iki biçim özelliğinde ayrılır (ışığa güvenilmez)', () => {
    for (let i = 0; i < 9; i++) {
      const fark = YAPI.filter((a) => gorunumler[i][a] !== gorunumler[i + 1][a]);
      expect(fark.length, `${i + 1}-${i + 2}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('taşlı kademelerde halka metali altın/platin sırayla değişir', () => {
    for (let i = 3; i < 9; i++) expect(gorunumler[i].kenarRengi).not.toBe(gorunumler[i + 1].kenarRengi);
  });

  it('süs karmaşıklığı kademeyle kesin artar', () => {
    for (let i = 0; i < 9; i++) expect(karmasiklik(gorunumler[i + 1])).toBeGreaterThan(karmasiklik(gorunumler[i]));
  });

  it('glif karmaşıklığı kademeyle azalmaz ve tohumlar onaylı listeden, tekrarsız', () => {
    const puan = (t: number) => {
      const { yollar, halka, noktalar } = glifYollari(t);
      const kenar = new Set<string>();
      for (const y of yollar)
        for (let i = 1; i < y.length; i++) kenar.add([y[i - 1].join(','), y[i].join(',')].sort().join('|'));
      return kenar.size + (halka ? 2 : 0) + noktalar.length;
    };
    const siralar = kademeler.map((k) => k.tohumSirasi);
    expect(new Set(siralar).size).toBe(10);
    expect(siralar.every((s) => s >= 0 && s < ONAYLI_TOHUMLAR.length)).toBe(true);
    const puanlar = siralar.map((s) => puan(ONAYLI_TOHUMLAR[s]));
    for (let i = 0; i < 9; i++) expect(puanlar[i + 1]).toBeGreaterThanOrEqual(puanlar[i]);
    expect(puanlar[9]).toBeGreaterThan(puanlar[0]);
  });

  it('kakma taşları ve glif parçaları istenen sayıda yerleşir', () => {
    for (const g of gorunumler) {
      const y = halkaYerlesimi(g.kakma, g.susleme);
      expect(y.filter((t) => t === 'kakma')).toHaveLength(g.kakma);
      expect(y.filter((t) => t === 'sus')).toHaveLength(g.susleme);
    }
  });
});

describe('glif görünümü — kademe işareti', () => {
  it('kademe k için dış halkada k çentik; beşerli gruplar, tek yayda, alt kenarda ortalı', () => {
    for (let k = 1; k <= 10; k++) {
      const a = centikAcilari(k);
      expect(a).toHaveLength(k);
      expect((a[0] + a[k - 1]) / 2).toBeCloseTo(0, 9);
      expect(a[k - 1] - a[0]).toBeLessThan(Math.PI * 0.75);
      for (let i = 1; i < k; i++) expect(a[i] - a[i - 1]).toBeGreaterThanOrEqual(i % 5 === 0 ? 0.33 : 0.19);
    }
    expect(centikAcilari(0)).toEqual([]);
  });
});

describe('glif görünümü — parlama sınırı', () => {
  it('metal albedo tavanı: açık metaller beyaza yaklaşmaz, koyu renkler değişmez', () => {
    for (const g of gorunumler) {
      expect(parlaklik(tavan(g.kenarRengi))).toBeLessThanOrEqual(0.7 + 0.005);
      expect(parlaklik(tavan('#ffffff'))).toBeLessThanOrEqual(0.705);
    }
    expect(tavan('#15121c')).toBe('#15121c');
    expect(parlaklik(gorunumler[1].kenarRengi)).toBeLessThan(0.75);
  });

  it('kademe ışıması eski en düşük düzeyin (0,58) altında, en çok 0,55', () => {
    for (let k = 1; k <= 12; k++) {
      expect(isimaGucu(k)).toBeLessThanOrEqual(0.55);
      expect(isimaGucu(k)).toBeGreaterThan(0);
    }
    for (let k = 1; k < 10; k++) expect(isimaGucu(k + 1)).toBeGreaterThanOrEqual(isimaGucu(k));
  });
  it('güç parası nabzı eski tabanın (1,2) altında', () => {
    expect(GUC_NABIZ.taban + GUC_NABIZ.genlik).toBeLessThan(1.0);
    expect(GUC_NABIZ.taban - GUC_NABIZ.genlik).toBeGreaterThan(0.2);
  });
});

describe('glif görünümü — geometri', () => {
  const ayar = CEKIRDEK.para;
  const yaricap = (v: Vector3) => Math.hypot(v.x, v.z);

  it('değer paraları çarpıcı yarıçapını aşmaz, gruplar yan/üst/alt', () => {
    gorunumler.forEach((g, i) => {
      const geo = kademeGeometrisi(ayar, g, i + 1);
      const p = geo.getAttribute('position');
      const v = new Vector3();
      let enBuyuk = 0;
      let enYuksek = 0;
      for (let j = 0; j < p.count; j++) {
        v.fromBufferAttribute(p, j);
        enBuyuk = Math.max(enBuyuk, yaricap(v));
        enYuksek = Math.max(enYuksek, Math.abs(v.y));
      }
      expect(enBuyuk).toBeLessThanOrEqual(ayar.yaricap + 1e-6);
      expect(enBuyuk).toBeGreaterThan(ayar.yaricap * 0.97);
      expect(enYuksek).toBeCloseTo(ayar.kalinlik / 2, 6);
      expect(geo.groups.map((gr) => gr.materialIndex)).toEqual([0, 1, 2]);
    });
  });

  it('üçgen bütçesi: sık görülen 1–3. kademe ≤ 260, en süslüsü ≤ 800', () => {
    gorunumler.forEach((g, i) => {
      const n = ucgenSayisi(kademeGeometrisi(ayar, g, i + 1));
      expect(n).toBeLessThanOrEqual(i < 3 ? 260 : 800);
    });
  });

  it('üst yüz yukarı, alt yüz aşağı bakar; yüz UV’leri 0–1 içinde', () => {
    const geo = kademeGeometrisi(ayar, gorunumler[9], 10);
    const p = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.index!;
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    for (const [grup, isaret] of [
      [1, 1],
      [2, -1],
    ] as const) {
      const gr = geo.groups[grup];
      for (let t = gr.start; t < gr.start + gr.count; t += 3) {
        a.fromBufferAttribute(p, idx.getX(t));
        b.fromBufferAttribute(p, idx.getX(t + 1));
        c.fromBufferAttribute(p, idx.getX(t + 2));
        const n = b.clone().sub(a).cross(c.clone().sub(a));
        expect(Math.sign(n.y)).toBe(isaret);
        for (const k of [t, t + 1, t + 2]) {
          expect(uv.getX(idx.getX(k))).toBeGreaterThanOrEqual(0);
          expect(uv.getX(idx.getX(k))).toBeLessThanOrEqual(1);
          expect(uv.getY(idx.getX(k))).toBeGreaterThanOrEqual(0);
          expect(uv.getY(idx.getX(k))).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('8–10. kademe fistolu, diğerleri daire; güç parası altıgen', () => {
    gorunumler.forEach((g, i) => expect(kademeHatti(g).dilim > 0).toBe(i >= 7));
    expect(disHatCarpani(DAIRE, 1.234)).toBe(1);
    expect(disHatCarpani(GUC_HATTI, 0)).toBeCloseTo(1, 6);
    expect(disHatCarpani(GUC_HATTI, Math.PI / 6)).toBeCloseTo(Math.cos(Math.PI / 6), 6);
    const geo = gucGeometrisi(ayar);
    const p = geo.getAttribute('position');
    const v = new Vector3();
    let enBuyuk = 0;
    for (let j = 0; j < p.count; j++) enBuyuk = Math.max(enBuyuk, yaricap(v.fromBufferAttribute(p, j)));
    expect(enBuyuk).toBeCloseTo(ayar.yaricap * 1.06, 4);
    expect(ucgenSayisi(geo)).toBeLessThan(120);
  });

  it('pahlı geometri kapalı: her yan bant kenarı iki üçgende paylaşılır', () => {
    const geo = paraGeometrisi({ yaricap: 1, kalinlik: 0.3, segment: 12, pah: 0.05 });
    expect(ucgenSayisi(geo)).toBe(12 * 3 * 2 + 12 * 2);
  });
});
