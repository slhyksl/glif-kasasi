// Ajan 12: kamera çerçeveleme çözücüsü — her ekran oranında makinenin oynanan bölümü güvenli alanda, dokunma eşleşmesi.
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  cerceveCoz,
  dokunmaDunyaX,
  guvenliAlanHesapla,
  izdusum,
  makineNoktalari,
  makineOlculeri,
  panoKuculmeSec,
  type EkranPayi,
  type KameraCozumu,
} from '../../oyun/src/sahne/kamera';
import { CEKIRDEK, MAKINELER } from '../../oyun/src/veri';

const m = MAKINELER[0];
const n = makineNoktalari(makineOlculeri(m, CEKIRDEK.birakma.yukseklik, CEKIRDEK.para.yaricap));
// Ajan 32'nin ölçüt boyutları; paylar HUD'un gerçek ölçülerine yakın (kasa paneli ~58 px, alt şerit 66 px + boşluk)
const BOYUTLAR: [number, number][] = [
  [360, 640],
  [390, 844],
  [412, 915],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
];
const PAY: EkranPayi = { ust: 66, alt: 74, yan: 4 };

function coz(G: number, Y: number): KameraCozumu {
  return cerceveCoz({
    oran: G / Y,
    alan: guvenliAlanHesapla(G, Y, PAY),
    zorunlu: n.zorunlu,
    istege: { noktalar: n.istege, tabanY: n.tabanY, enCokKuculme: panoKuculmeSec(G / Y) },
  });
}

/** 0.3.1'deki kamera (sabit uzaklık 13,5, dar ekranda eğim 0,95 ve 77°'ye varan görüş); para boyu karşılaştırması için. */
function eskiKamera(G: number, Y: number): KameraCozumu {
  const oran = G / Y;
  const e = oran < 0.62 ? 0.95 : 0.82;
  const s = Math.sin(e);
  const c = Math.cos(e);
  const fov = Math.min(78, Math.max(44, (2 * Math.atan(5 / 13.5 / oran) * 180) / Math.PI));
  return { konum: { x: 0, y: 0.4 + 13.5 * s, z: -1 + 13.5 * c }, ileri: { x: 0, y: -s, z: -c }, yukari: { x: 0, y: c, z: -s }, fov, oran, egim: e, panoPayi: 0 };
}

/** Dünya noktasındaki paranın (çap 2·yarıçap) ekrandaki yatay çapı, piksel. */
function paraCapi(k: KameraCozumu, G: number, p: { x: number; y: number; z: number }): number {
  const tx = Math.tan((k.fov * Math.PI) / 360) * k.oran;
  return ((2 * CEKIRDEK.para.yaricap) / (izdusum(k, p).derinlik * tx)) * (G / 2);
}

/** NDC → piksel (y aşağı). */
const piksel = (G: number, Y: number, p: { x: number; y: number }) => ({ x: ((p.x + 1) / 2) * G, y: ((1 - p.y) / 2) * Y });

describe('kamera çerçevesi', () => {
  for (const [G, Y] of BOYUTLAR) {
    it(`${G}x${Y}: oynanan bölüm üst HUD'un altında, kasa ağzı alt şeridin üstünde, ekranda`, () => {
      const k = coz(G, Y);
      for (const p of n.zorunlu) {
        const s = izdusum(k, p);
        expect(s.derinlik).toBeGreaterThan(1);
        const px = piksel(G, Y, s);
        expect(px.x).toBeGreaterThanOrEqual(PAY.yan - 0.01);
        expect(px.x).toBeLessThanOrEqual(G - PAY.yan + 0.01);
        expect(px.y).toBeGreaterThanOrEqual(PAY.ust - 0.01);
        expect(px.y).toBeLessThanOrEqual(Y - PAY.alt + 0.01);
      }
      // makine olabildiğince büyük: yatayda ya da dikeyde güvenli alana dayanır
      const sx = n.zorunlu.map((p) => piksel(G, Y, izdusum(k, p)));
      const yatayDolu = Math.min(...sx.map((p) => p.x)) < PAY.yan + 1;
      const ust = Math.min(...sx.map((p) => p.y));
      const alt = Math.max(...sx.map((p) => p.y));
      const dikeyDolu = ust < PAY.ust + 1 && alt > Y - PAY.alt - 1;
      expect(yatayDolu || dikeyDolu || k.panoPayi > 0).toBe(true);
      // ortada: kamera x = 0, sol/sağ uçlar simetrik
      expect(k.konum.x).toBe(0);
      expect(Math.min(...sx.map((p) => p.x)) + Math.max(...sx.map((p) => p.x))).toBeCloseTo(G, 3);
    });
  }

  it('dikey ekranda arka pano oyun alanını küçültmez; geniş ekranda makine pano için en çok %10 küçülür', () => {
    const boy = (k: KameraCozumu) => {
      const s = n.zorunlu.map((p) => izdusum(k, p).y);
      return Math.max(...s) - Math.min(...s);
    };
    const yalniz = (G: number, Y: number) => cerceveCoz({ oran: G / Y, alan: guvenliAlanHesapla(G, Y, PAY), zorunlu: n.zorunlu });
    for (const [G, Y] of [[360, 640], [390, 844], [412, 915], [768, 1024]] as const)
      expect(boy(coz(G, Y)) / boy(yalniz(G, Y))).toBeCloseTo(1, 9);
    const oran = boy(coz(1920, 1080)) / boy(yalniz(1920, 1080));
    expect(oran).toBeGreaterThan(0.88);
    expect(oran).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("390x844 ve 412x915'te paralar 0.3.1'dekinden küçük değil (ön sıra, raf ortası, bırakma yeri)", () => {
    for (const [G, Y] of [[390, 844], [412, 915]] as const) {
      const yeni = coz(G, Y);
      const eski = eskiKamera(G, Y);
      for (const p of [{ x: 0, y: 0.1, z: 2.6 }, { x: 0, y: 0.1, z: 0 }, { x: 0, y: 2, z: m.birakma.z }])
        expect(paraCapi(yeni, G, p)).toBeGreaterThanOrEqual(paraCapi(eski, G, p));
    }
    // 390x844 ön sıra: 0.3.1'de ~49,7 px, şimdi ~54 px
    expect(paraCapi(coz(390, 844), 390, { x: 0, y: 0.1, z: 2.6 })).toBeGreaterThan(53);
  });

  it('three.js PerspectiveCamera ile aynı izdüşümü verir', () => {
    for (const [G, Y] of BOYUTLAR) {
      const k = coz(G, Y);
      const kam = new PerspectiveCamera(k.fov, G / Y, 0.1, 100);
      kam.position.set(k.konum.x, k.konum.y, k.konum.z);
      kam.lookAt(k.konum.x + k.ileri.x, k.konum.y + k.ileri.y, k.konum.z + k.ileri.z);
      kam.updateMatrixWorld();
      kam.updateProjectionMatrix();
      for (const p of n.zorunlu) {
        const v = new Vector3(p.x, p.y, p.z).project(kam);
        const s = izdusum(k, p);
        expect(v.x).toBeCloseTo(s.x, 6);
        expect(v.y).toBeCloseTo(s.y, 6);
      }
    }
  });

  it('dokunma: para düşme yolunda dokunulan noktadan geçer', () => {
    const yAlt = m.itici.yukseklik;
    const yUst = CEKIRDEK.birakma.yukseklik;
    for (const [G, Y] of BOYUTLAR) {
      const k = coz(G, Y);
      for (const x of [m.birakma.xMin, -1.7, 0, 0.9, m.birakma.xMax])
        for (const y of [yAlt, 2.5, 4, yUst]) {
          const s = izdusum(k, { x, y, z: m.birakma.z });
          expect(dokunmaDunyaX(k, s.x, s.y, m.birakma.z, yAlt, yUst)).toBeCloseTo(x, 6);
        }
      // yolun altına (kasa ağzına) ya da üstüne (panoya) dokunulunca: paranın yolun o ucundaki ekran x'i parmağın x'i
      for (const ndcX of [-0.7, -0.2, 0.4, 0.8])
        for (const [ndcY, uc] of [[-0.9, yAlt], [0.95, yUst]] as const) {
          const x = dokunmaDunyaX(k, ndcX, ndcY, m.birakma.z, yAlt, yUst);
          expect(izdusum(k, { x, y: uc, z: m.birakma.z }).x).toBeCloseTo(ndcX, 6);
        }
    }
  });
});
