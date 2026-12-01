// Ajan 06 — Fiziksiz vekil ekonomi modeli: fiyat denemelerini milisaniyede ön-eler (gerçek botun yerine geçmez).
// Çarpanlar 30 dk ve sabit seviyeli bot ölçümlerinden (tur 1, m01, 50 bırakma/dk). Tur 1'de taban ekonomide
// gerçek botun kapı açılışlarını ~1 dk içinde tuttu. Aday değerleri her zaman `node test/bot/paralel.mjs` ile doğrula.
// Kullanım: node test/bot/vekil.mjs [ekonomi.json yolu]
import { readFileSync } from 'node:fs';

const KAPI_GELIR = [1, 1.67, 2.1, 2.65, 3.4, 4.48, 6.0]; // kapı seviyesine göre kazanç çarpanı (2. ve 4. ara değer)
const KAPI_TOZ = [1, 1.76, 2.6, 4.1, 4.1, 4.1, 3.9];
const GELIR_BIRAKMA = 69 / 50; // taban: 50 bırakma/dk → 69/dk
const TOZ_BIRAKMA = 4.1 / 50;
const YENI_KAPI = [1, 3, 5]; // m01 gerekenSeviye
const SIRA = ['deger', 'kapi', 'kapasite', 'dolum', 'itici', 'ogutucu', 'guc', 'otomatik'];

const maliyet = (t, sv) => Math.floor(t.taban * Math.pow(t.carpan, sv));

export function kos(E, politika, dakika = 30, dokunmaDk = 50) {
  const Y = Object.fromEntries(E.yukseltmeler.map((y) => [y.id, y]));
  const sv = Object.fromEntries(SIRA.map((id) => [id, 0]));
  let bakiye = 0;
  let toz = 0;
  let stok = E.stok.baslangicKapasite;
  let dolumBirikim = 0;
  let dokunma = 0;
  let bosSn = 0;
  const son60 = [];
  const alimlar = [];
  const kapi = {};
  const alinabilir = (id) => sv[id] < Y[id].enFazla && (Y[id].birim === 'kasa' ? bakiye : toz) >= maliyet(Y[id], sv[id]);
  const fayda = (id, baski) => {
    const t = Y[id];
    const s = sv[id];
    if (id === 'deger') return t.etki / (1 + t.etki * s);
    if (id === 'kapi') return s + 1 < KAPI_GELIR.length ? KAPI_GELIR[s + 1] / KAPI_GELIR[s] - 1 : 0.03;
    if (id === 'itici') return 0.6 * (1 / t.etki - 1);
    if (id === 'dolum') return 0.01 + (1 / t.etki - 1) * Math.min(1, baski * 3);
    if (id === 'kapasite') return 0.005 + 0.12 * Math.min(1, baski * 3);
    if (id === 'ogutucu') return 0.03;
    return 0.05;
  };
  const sec = (baski) => {
    const enUcuz = (ids) => ids.sort((a, b) => maliyet(Y[a], sv[a]) - maliyet(Y[b], sv[b]))[0] ?? null;
    const tozlu = SIRA.filter((id) => Y[id].birim === 'toz' && alinabilir(id));
    if (tozlu.length) return enUcuz(tozlu);
    const kasali = SIRA.filter((id) => Y[id].birim === 'kasa' && sv[id] < Y[id].enFazla);
    if (politika === 'ucuz') return enUcuz(kasali.filter(alinabilir));
    let en = null;
    let puan = -1;
    for (const id of kasali) {
      const p = fayda(id, baski) / maliyet(Y[id], sv[id]);
      if (p > puan) [en, puan] = [id, p];
    }
    return en && alinabilir(en) ? en : null;
  };
  for (let s = 0; s < dakika * 60; s++) {
    const kap = E.stok.baslangicKapasite + Y.kapasite.etki * sv.kapasite;
    const dol = E.stok.dolumSaniye * Math.pow(Y.dolum.etki, sv.dolum);
    const oto = sv.otomatik ? E.otomatikAralikSaniye * Math.pow(Y.otomatik.etki, sv.otomatik - 1) : null;
    if (stok < kap) {
      dolumBirikim += 1;
      while (dolumBirikim >= dol && stok < kap) {
        stok++;
        dolumBirikim -= dol;
      }
    } else dolumBirikim = 0;
    dokunma += dokunmaDk / 60;
    let bir = 0;
    while (dokunma >= 1) {
      dokunma--;
      if (stok >= 1) {
        stok--;
        bir++;
      }
    }
    const bos = stok < 1 ? 1 : 0;
    bosSn += bos;
    son60.push(bos);
    if (son60.length > 60) son60.shift();
    const akis = bir + (oto ? 1 / oto : 0);
    const rampa = Math.min(1, 0.3 + s / 90);
    bakiye += akis * GELIR_BIRAKMA * KAPI_GELIR[sv.kapi] * (1 + Y.deger.etki * sv.deger) * (1 + 0.03 * sv.itici) * rampa;
    toz += akis * TOZ_BIRAKMA * KAPI_TOZ[sv.kapi] * (1 + Y.ogutucu.etki * sv.ogutucu) * rampa;
    const baski = son60.reduce((a, b) => a + b, 0) / son60.length;
    for (let g = 0; g < 20; g++) {
      const id = sec(baski);
      if (!id) break;
      const m = maliyet(Y[id], sv[id]);
      if (Y[id].birim === 'kasa') bakiye -= m;
      else toz -= m;
      sv[id]++;
      alimlar.push(s);
      if (id === 'kapasite') stok += Y.kapasite.etki;
      if (id === 'kapi' && YENI_KAPI.includes(sv.kapi)) kapi[sv.kapi] = s;
    }
  }
  const z = [0, ...alimlar, dakika * 60];
  let bosluk = 0;
  for (let i = 1; i < z.length; i++) bosluk = Math.max(bosluk, z[i] - z[i - 1]);
  return { ilk: alimlar[0] ?? null, alim: alimlar.length, bosluk, stokBos: bosSn / (dakika * 60), kapi, sv };
}

if (process.argv[1] && process.argv[1].endsWith('vekil.mjs')) {
  const yol = process.argv[2] ?? new URL('../../tasarim/ekonomi/ekonomi.json', import.meta.url);
  const E = JSON.parse(readFileSync(yol, 'utf8'));
  for (const p of ['ucuz', 'deger']) {
    const r = kos(E, p);
    const k = YENI_KAPI.map((g) => (r.kapi[g] === undefined ? '—' : (r.kapi[g] / 60).toFixed(1))).join(' / ');
    console.log(`${p.padEnd(5)} ilk ${r.ilk} sn · ${r.alim} alım · en uzun boşluk ${r.bosluk} sn · stok boş %${Math.round(r.stokBos * 100)} · kapı 1/3/5: ${k} dk · ${JSON.stringify(r.sv)}`);
  }
}
