// Ajan 29 — Oynanış botu: makineyi hızlandırılmış oynar ve ölçer.
// Ayar denemek için GLIF_AYAR ortam değişkenine JSON verilebilir:
//   {"cekirdek": {...kısmi...}, "makine": {...kısmi...}, "sure": 40, "aralik": 0.2}
import { expect, it } from 'vitest';
import { FizikDunyasi, rapierHazirla } from '../../oyun/src/fizik/dunya';
import { MakineOyunu, tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { Kasa } from '../../oyun/src/ilerleme/kasa';
import { CEKIRDEK, MAKINELER, type CekirdekAyar, type MakineTanim } from '../../oyun/src/veri';

type Nesne = Record<string, unknown>;
function birlestir<T>(a: T, b: unknown): T {
  if (!b || typeof b !== 'object') return a;
  const sonuc: Nesne = { ...(a as Nesne) };
  for (const [k, v] of Object.entries(b as Nesne)) {
    sonuc[k] = v && typeof v === 'object' && !Array.isArray(v) ? birlestir((a as Nesne)[k], v) : v;
  }
  return sonuc as T;
}

const ortam = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const istek = JSON.parse(ortam.GLIF_AYAR ?? '{}') as { cekirdek?: unknown; makine?: unknown; sure?: number; aralik?: number; etiket?: string; kapiSeviyesi?: number; birlesmeKapali?: boolean };

it('ilk dakika oynanışı', async () => {
  await rapierHazirla();
  const ayar = birlestir<CekirdekAyar>(CEKIRDEK, istek.cekirdek);
  const makine = birlestir<MakineTanim>(MAKINELER[0], istek.makine);
  const fizik = new FizikDunyasi(ayar, makine);
  const kasa = new Kasa();
  const r = tohumluRastgele(11);
  let reddedilen = 0;
  const oyun = new MakineOyunu(fizik, kasa, ayar, makine, { kasayaGirdi() {}, ogutucuyeDustu() {}, birakildi() {}, buyukDokulme() {} }, r);
  if (istek.kapiSeviyesi !== undefined) oyun.kapiSeviyesi = istek.kapiSeviyesi;
  if (istek.birlesmeKapali) oyun.birlesmeHizSiniri = 0;
  oyun.baslangicDiz();
  oyun.isit(2.5);
  const sure = istek.sure ?? 40;
  const aralik = istek.aralik ?? 0.25;
  const adim = ayar.fizikAdimi;
  const adimSayisi = Math.round(sure / adim);
  const birakmaAdim = Math.max(1, Math.round(aralik / adim));
  const kareAdim = Math.max(1, Math.round(1 / 60 / adim));
  const b = makine.birakma;
  const satirlar: string[] = [];
  let birakilan = 0;
  let enYavasKare = 0;
  let kareToplam = 0;
  let kareSayisi = 0;
  let kareBasi = performance.now();
  for (let i = 0; i < adimSayisi; i++) {
    if (i % birakmaAdim === 0) {
      if (oyun.birak(b.xMin + r() * (b.xMax - b.xMin))) birakilan++;
      else reddedilen++;
    }
    fizik.adim();
    fizik.carpmalar.length = 0;
    if (i % kareAdim === kareAdim - 1) {
      oyun.guncelle();
      const s = performance.now();
      const kare = s - kareBasi;
      kareBasi = s;
      kareToplam += kare;
      kareSayisi++;
      enYavasKare = Math.max(enYavasKare, kare);
    }
    const saniye = (i + 1) * adim;
    const tam = Math.round(saniye);
    if (Math.abs(saniye - tam) < adim / 2 && (tam % 10 === 0 || tam === 3 || tam === 6)) {
      satirlar.push(`t=${Math.round(saniye)}s kasa=${kasa.deger} adet=${kasa.dokulenParaSayisi} birlesme=${oyun.birlesmeSayisi} ogutucu=${oyun.ogutucuSayisi} para=${fizik.paraSayisi} uyanik=${fizik.uyanikParaSayisi()} birakilan=${birakilan} reddedilen=${reddedilen}`);
    }
  }
  // Zemindeki paraların z dağılımı
  const kutular = new Map<number, number>();
  for (const p of fizik.paralar.values()) {
    const t = p.govde.translation();
    const k = Math.floor(t.z);
    kutular.set(k, (kutular.get(k) ?? 0) + 1);
  }
  const dagilim = [...kutular.entries()].sort((a, c) => a[0] - c[0]).map(([k, n]) => `${k}:${n}`).join(' ');
  console.log(
    [`### bot ${istek.etiket ?? ''}`, ...satirlar, `z dağılımı ${dagilim}`,
      `kare başına fizik ms: ort ${(kareToplam / kareSayisi).toFixed(2)} en kötü ${enYavasKare.toFixed(1)}`,
      `kasa/dk ${((kasa.deger / sure) * 60).toFixed(0)}  kayip ${oyun.kayipSayisi}`].join('\n'),
  );
  expect(oyun.kayipSayisi).toBe(0);
});
