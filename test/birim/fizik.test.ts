// Ajan 28 + Ajan 11 — Fizik kararlılığı: içinden geçme, NaN, patlama yok; paralar öne dökülüyor.
import { beforeAll, describe, expect, it } from 'vitest';
import { FizikDunyasi, rapierHazirla } from '../../oyun/src/fizik/dunya';
import { MakineOyunu, tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { Kasa } from '../../oyun/src/ilerleme/kasa';
import { CEKIRDEK, MAKINELER } from '../../oyun/src/veri';

const sessiz = { kasayaGirdi() {}, ogutucuyeDustu() {}, birakildi() {}, buyukDokulme() {} };

beforeAll(async () => {
  await rapierHazirla();
});

function kur(tohum: number) {
  const fizik = new FizikDunyasi(CEKIRDEK, MAKINELER[0]);
  const kasa = new Kasa();
  const r = tohumluRastgele(tohum);
  const oyun = new MakineOyunu(fizik, kasa, CEKIRDEK, MAKINELER[0], sessiz, r);
  oyun.baslangicDiz();
  return { fizik, kasa, oyun, r };
}

describe('fizik dünyası', () => {
  it('başlangıç dizilimi oturur, hiçbir para zeminin içinden düşmez', () => {
    const { fizik, oyun } = kur(1);
    expect(fizik.paraSayisi).toBe(CEKIRDEK.baslangicParaSayisi);
    oyun.isit(2.5);
    for (const p of fizik.paralar.values()) {
      const t = p.govde.translation();
      expect(Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z)).toBe(true);
      expect(t.y).toBeGreaterThan(-0.2);
    }
  });

  it('60 saniyelik oynanışta paralar kasaya dökülür, kayıp ve patlama olmaz', () => {
    const { fizik, kasa, oyun, r } = kur(7);
    oyun.isit(2.5);
    const b = MAKINELER[0].birakma;
    const adim = CEKIRDEK.fizikAdimi;
    const adimSayisi = Math.round(60 / adim);
    const birakmaAraligi = Math.round(0.35 / adim);
    let enYuksekHiz = 0;
    let enFazlaPara = 0;
    for (let i = 0; i < adimSayisi; i++) {
      if (i % birakmaAraligi === 0) oyun.birak(b.xMin + r() * (b.xMax - b.xMin));
      fizik.adim();
      if (i % 4 === 0) oyun.guncelle();
      if (i % 60 === 0) {
        for (const p of fizik.paralar.values()) {
          const v = p.govde.linvel();
          enYuksekHiz = Math.max(enYuksekHiz, Math.hypot(v.x, v.y, v.z));
        }
      }
      enFazlaPara = Math.max(enFazlaPara, fizik.paraSayisi);
      fizik.carpmalar.length = 0;
    }
    oyun.guncelle();
    expect(oyun.kayipSayisi).toBe(0);
    expect(kasa.deger).toBeGreaterThan(30);
    expect(enFazlaPara).toBeLessThanOrEqual(CEKIRDEK.enFazlaEtkinCisim);
    // Bırakılan para düşerken ~20 birim/sn'ye ulaşır; bunun çok üstü patlama demektir
    expect(enYuksekHiz).toBeLessThan(40);
  });

  it('etkin cisim sınırına gelince bırakma reddedilir', () => {
    const { fizik, oyun } = kur(3);
    let reddedildi = false;
    for (let i = 0; i < CEKIRDEK.enFazlaEtkinCisim + 5; i++) {
      if (!oyun.birak(0)) {
        reddedildi = true;
        break;
      }
    }
    expect(reddedildi).toBe(true);
    expect(fizik.paraSayisi).toBe(CEKIRDEK.enFazlaEtkinCisim);
  });

  it('itici arka ve ön sınırlar arasında gider gelir', () => {
    const { fizik } = kur(5);
    const it = MAKINELER[0].itici;
    for (let t = 0; t < CEKIRDEK.itici.periyot; t += 0.05) {
      const z = fizik.iticiKonumu(t);
      expect(z).toBeGreaterThanOrEqual(it.merkezArkaZ - 1e-9);
      expect(z).toBeLessThanOrEqual(it.merkezOnZ + 1e-9);
    }
  });
});
