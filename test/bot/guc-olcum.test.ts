// Ajan 06/29 — Güç paralarının etkisini eşli deneyle ölçer (B15).
// Her tohum için aynı tohumlu 6 oturum aynı girdilerle ısınır (fizik ve rastgele sayı belirlenimci: ayrışma yok);
// T anında birine normal para, öbür beşine birer güç parası aynı x'e bırakılır. Sonra bırakma yapılmadan
// W sn izlenir; güç oturumunun kasa kazancından normal paralı oturumunkini çıkarınca gücün katkısı kalır.
// GLIF_GUC: {"tohumlar":[1,2,3,4],"isinma":45,"pencere":30,"seviyeler":{"kapi":3},"etiket":"k0"}
import { expect, it } from 'vitest';
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { AgirCekim } from '../../oyun/src/efekt/agirCekim';
import { CEKIRDEK, EKONOMI, GLIFLER, MAKINELER, type GucTuru, type YukseltmeId } from '../../oyun/src/veri';

const ortam = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const istek = JSON.parse(ortam.GLIF_GUC ?? '{}') as { tohumlar?: number[]; isinma?: number; pencere?: number; seviyeler?: Partial<Record<YukseltmeId, number>>; etiket?: string };
const TURLER: (GucTuru | 'normal')[] = ['normal', 'dalga', 'patlama', 'miknatis', 'yagmur', 'zaman'];
const ANLAR = [5, 10, 20, 30];

class Kosu {
  readonly o: Oturum;
  readonly agir = new AgirCekim();
  private birikim = 0;
  saat = 0;
  constructor(tohum: number, seviyeler: Partial<Record<YukseltmeId, number>>) {
    const ayar = CEKIRDEK;
    this.o = new Oturum(ayar, MAKINELER[0], EKONOMI, {
      kasayaGirdi() {},
      ogutucuyeDustu() {},
      birakildi() {},
      buyukDokulme: () => this.agir.tetikle(ayar.his.agirCekimSuresi, ayar.his.agirCekimOlcegi),
      zamanBasladi: (sure, olcek) => this.agir.tetikle(sure, olcek),
    }, tohumluRastgele(tohum * 7919 + 13));
    for (const [id, sv] of Object.entries(seviyeler)) this.o.yukseltmeler.seviyeler[id as YukseltmeId] = sv as number;
    this.o.etkileriUygula();
    this.o.stok.mevcut = this.o.stok.kapasite;
    this.o.oyun.baslangicDiz();
    this.o.oyun.isit(2.5);
  }
  kare(): void {
    const adim = CEKIRDEK.fizikAdimi;
    this.saat += adim;
    this.birikim += adim * this.agir.olcek(adim);
    let n = 0;
    while (this.birikim >= adim - 1e-9 && n < CEKIRDEK.enFazlaAltAdim) {
      this.o.fizik.adim();
      this.birikim -= adim;
      n++;
    }
    this.o.fizik.carpmalar.length = 0;
    this.o.guncelle(adim, n * adim);
  }
}

it('güç paralarının etkisi (eşli ölçüm)', async () => {
  await rapierHazirla();
  const tohumlar = istek.tohumlar ?? [1, 2, 3, 4];
  const isinma = istek.isinma ?? 45;
  const pencere = istek.pencere ?? 30;
  const seviyeler = istek.seviyeler ?? {};
  const adim = CEKIRDEK.fizikAdimi;
  const b = MAKINELER[0].birakma;
  // fark[tur][an] = tohum başına (güç − normal) kasa kazancı
  const fark: Record<string, Record<number, number[]>> = {};
  const tozFark: Record<string, number[]> = {};
  const normalKazanc: Record<number, number[]> = {};
  for (const t of TURLER) {
    fark[t] = {};
    for (const a of ANLAR) fark[t][a] = [];
    tozFark[t] = [];
  }
  for (const a of ANLAR) normalKazanc[a] = [];
  for (const tohum of tohumlar) {
    const kosular = TURLER.map(() => new Kosu(tohum, seviyeler));
    const oyuncu = tohumluRastgele(tohum * 31 + 5);
    let sayac = 0;
    for (let i = 0; i < Math.round(isinma / adim); i++) {
      sayac -= adim;
      if (sayac <= 0) {
        sayac = 1.2; // 50/dk
        const x = b.xMin + oyuncu() * (b.xMax - b.xMin);
        for (const k of kosular) k.o.birak(x);
      }
      for (const k of kosular) k.kare();
    }
    // ayrışma yok: hepsi aynı durumda olmalı
    for (const k of kosular) {
      expect(k.o.kasa.deger).toBe(kosular[0].o.kasa.deger);
      expect(k.o.fizik.paraSayisi).toBe(kosular[0].o.fizik.paraSayisi);
    }
    const x = b.xMin + oyuncu() * (b.xMax - b.xMin);
    const bas = kosular.map((k) => ({ kasa: k.o.kasa.deger, toz: k.o.kasa.toz }));
    kosular.forEach((k, i) => k.o.oyun.birak(x, { guc: TURLER[i] === 'normal' ? null : (TURLER[i] as GucTuru) }));
    const anlik: number[][] = kosular.map(() => []);
    for (let i = 1; i <= Math.round(pencere / adim); i++) {
      for (const k of kosular) k.kare();
      const sn = i * adim;
      for (const a of ANLAR) if (Math.abs(sn - a) < adim / 2) kosular.forEach((k, j) => (anlik[j][ANLAR.indexOf(a)] = k.o.kasa.deger - bas[j].kasa));
    }
    kosular.forEach((k, j) => {
      ANLAR.forEach((a, ai) => fark[TURLER[j]][a].push(anlik[j][ai] - anlik[0][ai]));
      tozFark[TURLER[j]].push(k.o.kasa.toz - bas[j].toz - (kosular[0].o.kasa.toz - bas[0].toz));
    });
    ANLAR.forEach((a, ai) => normalKazanc[a].push(anlik[0][ai]));
    for (const k of kosular) k.o.fizik.dunya.free();
  }
  const ort = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const sapma = (xs: number[]) => Math.sqrt(ort(xs.map((v) => (v - ort(xs)) ** 2)));
  const satir = [
    `### Güç paraları — eşli ölçüm (${istek.etiket ?? ''}; seviyeler ${JSON.stringify(seviyeler)}; ${tohumlar.length} tohum, ısınma ${isinma} sn, sonra bırakma yok)`,
    `Normal para bırakılan oturumun kasa kazancı: ${ANLAR.map((a) => `${a} sn: ${ort(normalKazanc[a]).toFixed(1)}`).join(' · ')}`,
    '',
    `| güç | ağırlık | ${ANLAR.map((a) => `+${a} sn kasa farkı (ort ± sapma)`).join(' | ')} | toz farkı (${pencere} sn) |`,
    `|---|---|${ANLAR.map(() => '---|').join('')}---|`,
  ];
  for (const t of TURLER.slice(1)) {
    const ag = GLIFLER.guc.find((g) => g.id === t)?.agirlik ?? 0;
    satir.push(`| ${t} | ${ag} | ${ANLAR.map((a) => `${ort(fark[t][a]).toFixed(1)} ± ${sapma(fark[t][a]).toFixed(1)}`).join(' | ')} | ${ort(tozFark[t]).toFixed(1)} |`);
  }
  const md = satir.join('\n');
  console.log(md);
  const yol = (ad: string) => ad as string;
  const fs = (await import(yol('node:fs'))) as { mkdirSync(p: string, o: unknown): void; writeFileSync(p: string, d: string): void };
  const os = (await import(yol('node:os'))) as { tmpdir(): string };
  const klasor = ortam.GLIF_CIKTI ?? `${os.tmpdir()}/glif-bot`;
  fs.mkdirSync(klasor, { recursive: true });
  const ad = `guc-${istek.etiket ?? 'olcum'}`;
  fs.writeFileSync(`${klasor}/${ad}.md`, md + '\n');
  fs.writeFileSync(`${klasor}/${ad}.json`, JSON.stringify({ seviyeler, tohumlar, isinma, pencere, fark, tozFark, normalKazanc }, null, 1));
});
