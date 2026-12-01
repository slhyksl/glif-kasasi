import { describe, expect, it } from 'vitest';
import {
  ADIM_SURESI,
  ILERLEYISLER,
  KOK,
  OLCEK,
  OLCU_ADIM,
  SALINIM,
  Yogunluk,
  Zamanlayici,
  adimPlani,
  adimZamani,
  akorNotalari,
  arpNotasi,
  basNotasi,
  canNotasi,
  dereceNotasi,
  katmanSeviyesi,
  midiFrekans,
  olcekteMi,
  parlakNota,
  patlamaDuzeyi,
  rastgeleUret,
  sesYurut,
  sonrakiIlerleyis,
} from '../../oyun/src/ses/muzik';

const perdeSinifi = (m: number) => ((m % 12) + 12) % 12;

describe('muzik — notalar ve ölçek', () => {
  it('MIDI → frekans', () => {
    expect(midiFrekans(69)).toBeCloseTo(440, 6);
    expect(midiFrekans(57)).toBeCloseTo(220, 6);
    expect(midiFrekans(KOK)).toBeCloseTo(146.832, 2); // D3
  });

  it('ölçek denetimi ve derece notaları', () => {
    expect(olcekteMi(KOK)).toBe(true);
    expect(olcekteMi(KOK + 1)).toBe(false); // D#
    expect(olcekteMi(KOK + 11)).toBe(false); // C# (doğal minörde yok)
    expect(olcekteMi(KOK - 2)).toBe(true); // C (alt oktav)
    for (let d = -7; d < 28; d++) expect(olcekteMi(dereceNotasi(d))).toBe(true);
    expect(dereceNotasi(7)).toBe(KOK + 12);
    expect(dereceNotasi(-1)).toBe(KOK - 2);
  });

  it('i akoru re minör 7 (D F A C)', () => {
    expect(akorNotalari(0)).toEqual([50, 53, 57, 60]);
    expect(akorNotalari(5)).toEqual([58, 62, 65, 69]); // B♭maj7
  });

  it('tüm ilerleyişler 4–8 akorlu, azaltılmış derece yok, bütün notalar ölçekte', () => {
    expect(ILERLEYISLER.length).toBeGreaterThanOrEqual(4);
    for (const ilr of ILERLEYISLER) {
      expect(ilr.length).toBeGreaterThanOrEqual(4);
      expect(ilr.length).toBeLessThanOrEqual(8);
      for (const d of ilr) {
        expect(d).not.toBe(1);
        for (const m of akorNotalari(d)) expect(olcekteMi(m)).toBe(true);
      }
    }
  });
});

describe('muzik — ses yürütme', () => {
  it('perde sınıflarını korur, aralıkta kalır, sesler az hareket eder', () => {
    const rng = rastgeleUret(7);
    let onceki: number[] | null = null;
    let ilr = 0;
    for (let i = 0; i < 400; i++) {
      if (i % 4 === 0) ilr = sonrakiIlerleyis(ilr, rng);
      const ham = akorNotalari(ILERLEYISLER[ilr][i % ILERLEYISLER[ilr].length]);
      const v = sesYurut(onceki, ham);
      expect(v.map(perdeSinifi).sort((a, b) => a - b)).toEqual(ham.map(perdeSinifi).sort((a, b) => a - b));
      expect(Math.min(...v)).toBeGreaterThanOrEqual(55);
      expect(Math.max(...v)).toBeLessThanOrEqual(77);
      for (let k = 1; k < v.length; k++) expect(v[k]).toBeGreaterThan(v[k - 1]);
      if (onceki) for (let k = 0; k < v.length; k++) expect(Math.abs(v[k] - onceki[k])).toBeLessThanOrEqual(7);
      onceki = v;
    }
  });
});

describe('muzik — rastgele seçimler', () => {
  it('tohumlu üreteç belirlenimci ve [0,1) aralığında', () => {
    const a = rastgeleUret(42);
    const b = rastgeleUret(42);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('sonraki ilerleyiş hiçbir zaman aynısı değil ve hepsi seçilebilir', () => {
    const rng = rastgeleUret(3);
    const gorulen = new Set<number>();
    let i = 0;
    for (let k = 0; k < 2000; k++) {
      const s = sonrakiIlerleyis(i, rng);
      expect(s).not.toBe(i);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(ILERLEYISLER.length);
      gorulen.add(s);
      i = s;
    }
    expect(gorulen.size).toBe(ILERLEYISLER.length);
  });

  it('bas, arpej ve çan notaları ölçekte ve aralıkta', () => {
    const rng = rastgeleUret(11);
    for (let k = 0; k < 500; k++) {
      const akor = sesYurut(null, akorNotalari(ILERLEYISLER[k % ILERLEYISLER.length][k % 4]));
      const b = basNotasi(akor[0]);
      expect(b).toBeGreaterThanOrEqual(38);
      expect(b).toBeLessThanOrEqual(49);
      expect(olcekteMi(b)).toBe(true);
      const a = arpNotasi(akor, rng);
      expect(a).toBeGreaterThanOrEqual(62);
      expect(a).toBeLessThanOrEqual(86);
      expect(olcekteMi(a)).toBe(true);
      expect(akor.map(perdeSinifi)).toContain(perdeSinifi(a));
      const c = canNotasi(rng);
      expect(olcekteMi(c)).toBe(true);
      expect(c).toBeGreaterThanOrEqual(KOK + 24);
      expect(c).toBeLessThanOrEqual(KOK + 24 + 12 + 10);
    }
    expect(OLCEK.length).toBe(7);
  });
});

describe('muzik — zamanlama', () => {
  it('adım zamanı formülle hesaplanır (swing yalnızca tek adımlarda)', () => {
    expect(adimZamani(2, 0)).toBe(2);
    expect(adimZamani(2, 2)).toBeCloseTo(2 + 2 * ADIM_SURESI, 12);
    expect(adimZamani(2, 3)).toBeCloseTo(2 + 3 * ADIM_SURESI + SALINIM * ADIM_SURESI, 12);
    // 10 000 adım sonra bile kayma yok: tek çarpma, birikimli toplama değil
    expect(adimZamani(0, 10000)).toBeCloseTo(10000 * ADIM_SURESI, 9);
  });

  it('düzensiz uyanmalarla her adım bir kez, sırayla ve kaymadan planlanır', () => {
    const z = new Zamanlayici(0.3);
    const rng = rastgeleUret(5);
    let simdi = 0;
    let beklenen = 0;
    for (let i = 0; i < 6000; i++) {
      simdi += 0.08 + rng() * 0.07; // 80–150 ms aralıklı, titrek uyanma
      const adimlar = z.al(simdi, simdi + 0.6);
      for (const a of adimlar) {
        expect(a.n).toBe(beklenen);
        expect(a.t).toBeCloseTo(adimZamani(0.3, a.n), 9);
        expect(a.t).toBeGreaterThanOrEqual(simdi);
        expect(a.t).toBeLessThan(simdi + 0.6);
        beklenen++;
      }
    }
    // ~12 dakikalık çalma: zamanlar duvar saatine değil formüle bağlı
    expect(beklenen).toBeGreaterThan(1500);
    expect(z.zaman(beklenen)).toBeCloseTo(0.3 + beklenen * ADIM_SURESI + (beklenen % 2) * SALINIM * ADIM_SURESI, 9);
  });

  it('uzun donmadan sonra eski adımları yığmaz, sonraki vuruşa atlar', () => {
    const z = new Zamanlayici(0);
    z.al(0, 1);
    const simdi = 7.3;
    const adimlar = z.al(simdi, simdi + 1);
    expect(adimlar.length).toBeLessThanOrEqual(Math.ceil(1 / ADIM_SURESI) + 1);
    expect(adimlar.length).toBeGreaterThan(0);
    expect(adimlar[0].n % 2).toBe(0);
    expect(adimlar[0].n).toBeGreaterThan(Math.floor(1 / ADIM_SURESI));
    expect(adimlar[0].t).toBeGreaterThanOrEqual(simdi);
  });

  it('az gecikmiş adım atlanmaz, şimdiye çekilir', () => {
    const z = new Zamanlayici(1);
    const a = z.al(1.03, 1.2);
    expect(a[0].n).toBe(0);
    expect(a[0].t).toBe(1.03);
  });
});

describe('muzik — dinamik yoğunluk', () => {
  it('olaylarla artar, 1 ile sınırlıdır, yarı ömürde yarıya iner, sakinlikte sıfırlanır', () => {
    const y = new Yogunluk(5);
    y.ekle(0.4, 0);
    expect(y.deger).toBeCloseTo(0.4, 9);
    for (let i = 0; i < 20; i++) y.ekle(0.2, 0);
    expect(y.deger).toBe(1);
    expect(y.ilerlet(5)).toBeCloseTo(0.5, 6);
    expect(y.ilerlet(60)).toBe(0);
    // geriye giden zaman değeri artırmaz
    y.ekle(0.3, 60);
    expect(y.ilerlet(10)).toBeCloseTo(0.3, 9);
  });

  it('katman düzeyi: sakinken 0, yoğunken 1, monoton', () => {
    expect(katmanSeviyesi(0)).toBe(0);
    expect(katmanSeviyesi(0.15)).toBe(0);
    expect(katmanSeviyesi(1)).toBe(1);
    let son = 0;
    for (let i = 0; i <= 100; i++) {
      const k = katmanSeviyesi(i / 100);
      expect(k).toBeGreaterThanOrEqual(son);
      son = k;
    }
  });

  it('adım planı: ritim yerleri sabit, katman yalnızca yoğunken, yoğunlukla sıklaşır', () => {
    const rng = rastgeleUret(9);
    const say = (y: number) => {
      const s = { arp: 0, hat: 0, nabiz: 0, kick: 0 };
      for (let n = 0; n < 8000; n++) {
        const p = adimPlani(n, y, rng);
        const k = n % OLCU_ADIM;
        for (const v of Object.values(p)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        if (p.kick) expect([0, 4, 5]).toContain(k);
        if (p.kick && k === 5) expect(katmanSeviyesi(y)).toBeGreaterThan(0.5);
        if (p.trampet) expect([2, 6]).toContain(k);
        if (p.hat && k % 2 === 0) expect(katmanSeviyesi(y)).toBeGreaterThan(0.5);
        if (k === 0) expect(p.bas).toBe(1);
        if (p.arp) s.arp++;
        if (p.hat) s.hat++;
        if (p.nabiz) s.nabiz++;
        if (p.kick) s.kick++;
      }
      return s;
    };
    const sakin = say(0);
    const yogun = say(1);
    expect(sakin.nabiz).toBe(0);
    expect(yogun.nabiz).toBe(8000);
    expect(yogun.arp).toBeGreaterThan(sakin.arp * 1.4);
    expect(yogun.hat).toBeGreaterThan(sakin.hat * 1.8);
    expect(sakin.arp / 8000).toBeLessThan(0.4); // sakinken seyrek
  });
});

describe('muzik — Glif Patlaması parıltı katmanı', () => {
  it('düzey: aralık dışında 0, yumuşak girer, tepede 1, sonda söner', () => {
    expect(patlamaDuzeyi(4.9, 5, 14)).toBe(0);
    expect(patlamaDuzeyi(14, 5, 14)).toBe(0);
    expect(patlamaDuzeyi(20, 5, 14)).toBe(0);
    expect(patlamaDuzeyi(5, 5, 5)).toBe(0); // süre 0: katman yok
    expect(patlamaDuzeyi(5.25, 5, 14)).toBeCloseTo(0.5, 9);
    expect(patlamaDuzeyi(9, 5, 14)).toBe(1);
    expect(patlamaDuzeyi(13.25, 5, 14)).toBeCloseTo(0.5, 9);
    let son = 1;
    for (let t = 12.5; t < 14; t += 0.05) {
      const d = patlamaDuzeyi(t, 5, 14);
      expect(d).toBeLessThanOrEqual(son + 1e-12);
      son = d;
    }
  });

  it('parlak nota: ölçekte, akor sesi, ≤ 88, ölçünün ilk yarısında yükselir', () => {
    for (const ilr of ILERLEYISLER) {
      let onceki: number[] | null = null;
      for (const d of ilr) {
        const akor = sesYurut(onceki, akorNotalari(d));
        onceki = akor;
        let son = -1;
        for (let n = 0; n < OLCU_ADIM; n++) {
          const m = parlakNota(n, akor);
          expect(olcekteMi(m)).toBe(true);
          expect(akor.map(perdeSinifi)).toContain(perdeSinifi(m));
          expect(m).toBeLessThanOrEqual(88);
          expect(m).toBeGreaterThan(Math.max(...akor) - 12);
          if (n < 4) expect(m).toBeGreaterThan(son);
          son = m;
        }
      }
    }
  });
});
