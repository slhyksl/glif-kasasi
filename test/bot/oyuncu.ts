// Ajan 06/29 — Uzun oynanış botu: gerçek Oturum sınıfıyla, görüntüsüz, fizik adımlarıyla oynar ve ölçer.
// Ana döngü main.ts'teki gibidir: her kare bir fizik adımı kadar gerçek zaman; ağır çekim (büyük dökülme,
// zaman gücü) fizik zamanını yavaşlatır, stok ve otomatik bırakıcı gerçek zamanla işler.
// Oyuncu: stok varken düzenli aralıkla rastgele x'e bırakır, stok bitince bekler; mağazayı saniyede bir yoklar.
import { rapierHazirla } from '../../oyun/src/fizik/dunya';
import { Oturum } from '../../oyun/src/oynanis/oturum';
import { tohumluRastgele } from '../../oyun/src/oynanis/makine';
import { AgirCekim } from '../../oyun/src/efekt/agirCekim';
import { YUKSELTME_SIRASI } from '../../oyun/src/ilerleme/yukseltme';
import { CEKIRDEK, EKONOMI, MAKINELER, type CekirdekAyar, type EkonomiVerisi, type MakineTanim, type YukseltmeId } from '../../oyun/src/veri';

export type Politika = 'ucuz' | 'deger' | 'sira' | 'yok';

export const POLITIKA_ADI: Record<Politika, string> = {
  ucuz: 'açgözlü-en-ucuz',
  deger: 'değer-öncelikli',
  sira: 'mağaza-sırası',
  yok: 'satın almaz (sabit seviye ölçümü)',
};

export interface BotSecenek {
  politika: Politika;
  tohum: number;
  /** Oynanacak gerçek dakika. */
  dakika: number;
  /** Oyuncunun dakikadaki dokunma sayısı aralığı (her aralık bu sınırlar arasında rastgele). */
  dokunmaDk: [number, number];
  /** Mağazayı kaç saniyede bir yoklar. */
  magazaAraligi: number;
  /**
   * Basılı tutan oyuncu: [tutma en az, en çok, bırakma en az, en çok] sn. Tutarken oyun gibi beklemeSaniye'de bir
   * bırakmayı dener (main.ts). Verilmezse oyuncu dokunmaDk hızıyla tek tek dokunur.
   */
  tutma?: [number, number, number, number];
  ayar: CekirdekAyar;
  makine: MakineTanim;
  ekonomi: EkonomiVerisi;
  etiket: string;
  /** Başlangıç yükseltme seviyeleri (fayda ölçümü için). */
  seviyeler?: Partial<Record<YukseltmeId, number>>;
}

export interface DakikaSatiri {
  dk: number;
  bakiye: number;
  toplam: number;
  kazanc: number;
  toz: number;
  tozKazanc: number;
  /** Bu dakikada stoğun boş (< 1) olduğu gerçek zaman oranı (zaman gücü süresi hariç). */
  stokBos: number;
  dokunma: number;
  birakilan: number;
  stokRed: number;
  doluRed: number;
  otomatik: number;
  /** Bu dakikada tetiklenen güç parası sayısı. */
  guc: number;
  satinAlma: string[];
  enYuksekKademe: number;
  birlesme: number;
  para: number;
  kapiSeviyesi: number;
}

export interface SatinAlma {
  t: number;
  id: YukseltmeId;
  seviye: number;
  maliyet: number;
}

export interface BotSonuc {
  etiket: string;
  politika: Politika;
  tohum: number;
  dakika: number;
  /** Basılı tutan oyuncu modeli kullanıldıysa ayarı. */
  tutma: [number, number, number, number] | null;
  dakikalar: DakikaSatiri[];
  satinAlmalar: SatinAlma[];
  /** Kapı kimliği → açıldığı saniye (null: açılmadı). */
  kapilar: Record<string, number | null>;
  /** Yükseltmeyle açılan kapılar, açılma seviyesine göre sıralı. */
  acilanKapilar: string[];
  /** "Satın alınabilir hiçbir şey yok" aralıkları (sn). */
  beklemeler: { bas: number; sure: number }[];
  /** Kademe → ilk görüldüğü saniye. */
  kademeIlk: Record<number, number>;
  /** Zeminin içinden düşen paralar (fizik hatası; Ajan 11'e): zaman ve zeminin altında ilk görüldüğü konum. */
  kayiplar: { t: number; x: number; y: number; z: number; kademe: number }[];
  ozet: {
    ilkSatinAlma: number | null;
    satinAlmaSayisi: number;
    enUzunBosluk: number;
    bosluk3dkUstu: number;
    stokBosOrani: number;
    enUzunBekleme: number;
    toplamBekleme: number;
    enYuksekKademe: number;
    birlesme: number;
    kayip: number;
    /** Basılı tutan oyuncu: art arda bırakılamayan en uzun süre (sn). */
    enUzunBosTutma: number;
    toplamKazanc: number;
    toz: number;
    seviyeler: Record<YukseltmeId, number>;
    gercekSureSn: number;
  };
}

type Nesne = Record<string, unknown>;
/** Derin birleştirme (diziler bütün olarak değişir). */
export function birlestir<T>(a: T, b: unknown): T {
  if (!b || typeof b !== 'object') return a;
  const sonuc: Nesne = { ...(a as Nesne) };
  for (const [k, v] of Object.entries(b as Nesne)) {
    sonuc[k] = v && typeof v === 'object' && !Array.isArray(v) ? birlestir((a as Nesne)[k], v) : v;
  }
  return sonuc as T;
}

/** GLIF_AYAR → bot seçenekleri. `ekonomi.yukseltme: {kapi: {taban: 50}}` biçimiyle tek yükseltme de değiştirilebilir. */
export function secenekOku(istek: Nesne, varsayilan: Partial<BotSecenek> = {}): BotSecenek {
  const ekIstek = (istek.ekonomi ?? {}) as Nesne;
  const { yukseltme, ...ekDiger } = ekIstek as { yukseltme?: Record<string, Nesne> } & Nesne;
  const ekonomi = birlestir<EkonomiVerisi>(EKONOMI, ekDiger);
  if (yukseltme) {
    ekonomi.yukseltmeler = ekonomi.yukseltmeler.map((y) => (yukseltme[y.id] ? { ...y, ...yukseltme[y.id] } : y));
  }
  const politika = (istek.politika as Politika) ?? varsayilan.politika ?? 'ucuz';
  const tohum = (istek.tohum as number) ?? varsayilan.tohum ?? 1;
  return {
    politika,
    tohum,
    dakika: (istek.dakika as number) ?? varsayilan.dakika ?? 30,
    dokunmaDk: (istek.dokunmaDk as [number, number]) ?? varsayilan.dokunmaDk ?? [40, 60],
    magazaAraligi: (istek.magazaAraligi as number) ?? varsayilan.magazaAraligi ?? 1,
    tutma: (istek.tutma as [number, number, number, number]) ?? varsayilan.tutma,
    ayar: birlestir<CekirdekAyar>(CEKIRDEK, istek.cekirdek),
    makine: birlestir<MakineTanim>(MAKINELER[0], istek.makine),
    ekonomi,
    etiket: (istek.etiket as string) ?? `${politika}-t${tohum}`,
    seviyeler: istek.seviyeler as Partial<Record<YukseltmeId, number>> | undefined,
  };
}

const KADEME_SAYISI = 10;
/**
 * m01'de kapı seviyesine göre kazanç çarpanı (sabit seviyeli bot ölçümü, 50 bırakma/dk, dk 2–5 ortalaması;
 * 2. ve 4. seviye ara değer). Değer-öncelikli oyuncu kapı faydasını buradan okur. Bkz. ofis/raporlar/denge tur 1.
 */
export const KAPI_KAZANC_CARPANI = [1, 1.67, 2.1, 2.65, 3.4, 4.48, 6.0];

/** Değer-öncelikli oyuncunun kaba fayda tahmini: kazançta beklenen göreli artış. */
function fayda(o: Oturum, id: YukseltmeId, stokBaskisi: number): number {
  const t = o.yukseltmeler.tanim(id);
  const sv = o.yukseltmeler.seviyeler[id];
  switch (id) {
    case 'deger':
      return t.etki / (1 + t.etki * sv);
    case 'kapi': {
      const c = KAPI_KAZANC_CARPANI;
      return sv + 1 < c.length ? c[sv + 1] / c[sv] - 1 : (0.3 * t.etki) / (1 + t.etki * sv);
    }
    case 'itici':
      return 0.6 * (1 / t.etki - 1);
    case 'dolum':
      return 0.01 + (1 / t.etki - 1) * Math.min(1, stokBaskisi * 3);
    case 'kapasite':
      return 0.005 + 0.12 * Math.min(1, stokBaskisi * 3);
    case 'ogutucu':
      return 0.03;
    default:
      return 0.05;
  }
}

/** Oyuncunun satın alma kararı. Alınabilir bir şey alırsa kimliğini, yoksa null döndürür. */
function sec(o: Oturum, politika: Politika, stokBaskisi: number): YukseltmeId | null {
  if (politika === 'yok') return null;
  const y = o.yukseltmeler;
  // Toz ayrı bir para birimi: her politikada toz yükseltmeleri alınabildiği anda alınır (en ucuzu).
  const tozlu = YUKSELTME_SIRASI.filter((id) => y.tanim(id).birim === 'toz' && y.alinabilirMi(id, o.kasa));
  if (tozlu.length) return tozlu.sort((a, b) => (y.sonrakiMaliyet(a) ?? 0) - (y.sonrakiMaliyet(b) ?? 0))[0];
  const kasali = YUKSELTME_SIRASI.filter((id) => y.tanim(id).birim === 'kasa' && y.sonrakiMaliyet(id) !== null);
  if (politika === 'ucuz') {
    const al = kasali.filter((id) => y.alinabilirMi(id, o.kasa));
    if (!al.length) return null;
    return al.sort((a, b) => (y.sonrakiMaliyet(a) ?? 0) - (y.sonrakiMaliyet(b) ?? 0))[0];
  }
  if (politika === 'sira') return kasali.find((id) => y.alinabilirMi(id, o.kasa)) ?? null;
  // değer: fayda/maliyet oranı en yüksek olanı hedefler; ona para biriktirir.
  let enIyi: YukseltmeId | null = null;
  let enIyiPuan = -1;
  for (const id of kasali) {
    const f = fayda(o, id, stokBaskisi);
    const m = y.sonrakiMaliyet(id) as number;
    const puan = f / m;
    if (puan > enIyiPuan) {
      enIyiPuan = puan;
      enIyi = id;
    }
  }
  return enIyi && y.alinabilirMi(enIyi, o.kasa) ? enIyi : null;
}

function herhangiAlinabilir(o: Oturum): boolean {
  return YUKSELTME_SIRASI.some((id) => o.yukseltmeler.alinabilirMi(id, o.kasa));
}

export async function oyna(s: BotSecenek): Promise<BotSonuc> {
  await rapierHazirla();
  const basla = performance.now();
  const ayar = s.ayar;
  const r = tohumluRastgele(s.tohum * 7919 + 13);
  const oyuncuR = tohumluRastgele(s.tohum * 104729 + 7);
  const agir = new AgirCekim();
  let birakildiOlay = 0;
  let gucOlay = 0;
  let enYuksekKademe = 1;
  const kademeIlk: Record<number, number> = { 1: 0 };
  let saat = 0; // gerçek zaman (sn)
  const kademeGor = (k: number) => {
    if (k > enYuksekKademe) enYuksekKademe = k;
    if (kademeIlk[k] === undefined) kademeIlk[k] = Math.round(saat);
  };
  const o = new Oturum(ayar, s.makine, s.ekonomi, {
    kasayaGirdi() {},
    ogutucuyeDustu() {},
    birakildi() {
      birakildiOlay++;
    },
    buyukDokulme() {
      agir.tetikle(ayar.his.agirCekimSuresi, ayar.his.agirCekimOlcegi);
    },
    birlesti(k) {
      kademeGor(k);
    },
    zamanBasladi(sure, olcek) {
      agir.tetikle(sure, olcek);
    },
    gucTetiklendi() {
      gucOlay++;
    },
  }, r);
  if (s.seviyeler) {
    for (const [id, sv] of Object.entries(s.seviyeler)) o.yukseltmeler.seviyeler[id as YukseltmeId] = sv as number;
    o.etkileriUygula();
    o.stok.mevcut = o.stok.kapasite;
  }
  o.oyun.baslangicDiz();
  o.oyun.isit(2.5);

  const adim = ayar.fizikAdimi;
  const kareDt = adim; // 60 fps: her kare bir fizik adımı kadar gerçek zaman
  const toplamKare = Math.round((s.dakika * 60) / kareDt);
  const b = s.makine.birakma;
  const sonrakiAralik = () => 60 / (s.dokunmaDk[0] + oyuncuR() * (s.dokunmaDk[1] - s.dokunmaDk[0]));

  const dakikalar: DakikaSatiri[] = [];
  const satinAlmalar: SatinAlma[] = [];
  const beklemeler: { bas: number; sure: number }[] = [];
  const kapilar: Record<string, number | null> = {};
  for (const k of s.makine.kapilar) kapilar[k.id] = k.gerekenSeviye <= o.yukseltmeler.seviyeler.kapi ? 0 : null;

  const kayiplar: BotSonuc['kayiplar'] = [];
  const kayipAdaylari = new Map<number, BotSonuc['kayiplar'][number]>();
  let birikim = 0;
  let dokunmaSayaci = sonrakiAralik() * oyuncuR();
  let basili = false;
  let tutmaKalan = 0;
  let bosTutma = 0; // basılıyken art arda başarısız geçen süre
  let enUzunBosTutma = 0;
  let magazaSayaci = 0;
  let beklemeBas: number | null = null;
  // dakikalık sayaçlar
  let dk = { dokunma: 0, birakilan: 0, stokRed: 0, doluRed: 0, bosKare: 0, sayilanKare: 0, olay: 0, guc: 0, satin: [] as string[] };
  let oncekiToplam = 0;
  let oncekiTozToplam = 0;
  let tozToplam = 0; // kazanılan toz (harcama düşmez)
  const dakikaKare = Math.round(60 / kareDt);
  let toplamBosKare = 0;
  let toplamSayilanKare = 0;
  // stok baskısı: son 60 sn'de stok boş oranı (değer politikası kullanır)
  const bosPencere: number[] = [];
  let bosPencereToplam = 0;

  for (let i = 0; i < toplamKare; i++) {
    saat = (i + 1) * kareDt;
    // fizik (ağır çekimle)
    const olcek = agir.olcek(kareDt);
    birikim += kareDt * olcek;
    let n = 0;
    while (birikim >= adim - 1e-9 && n < ayar.enFazlaAltAdim) {
      o.fizik.adim();
      birikim -= adim;
      n++;
    }
    if (n >= ayar.enFazlaAltAdim) birikim = 0;
    o.fizik.carpmalar.length = 0;

    // oyuncu dokunuşu (ya da basılı tutma)
    let dene = false;
    if (s.tutma) {
      tutmaKalan -= kareDt;
      if (tutmaKalan <= 0) {
        basili = !basili;
        const [a, b2, c, d] = s.tutma;
        tutmaKalan = basili ? a + oyuncuR() * (b2 - a) : c + oyuncuR() * (d - c);
        if (basili) dokunmaSayaci = 0;
      }
      if (basili) {
        dokunmaSayaci -= kareDt;
        if (dokunmaSayaci <= 0) {
          dokunmaSayaci = ayar.birakma.beklemeSaniye;
          dene = true;
        }
      }
    } else {
      dokunmaSayaci -= kareDt;
      if (dokunmaSayaci <= 0) {
        dokunmaSayaci += sonrakiAralik();
        dene = true;
      }
    }
    if (dene) {
      dk.dokunma++;
      const sonuc = o.birak(b.xMin + oyuncuR() * (b.xMax - b.xMin));
      if (sonuc === 'tamam') {
        dk.birakilan++;
        bosTutma = 0;
      } else if (sonuc === 'stok') dk.stokRed++;
      else dk.doluRed++;
    }
    if (s.tutma && basili) {
      bosTutma += kareDt;
      enUzunBosTutma = Math.max(enUzunBosTutma, bosTutma);
    }
    if (s.tutma && !basili) bosTutma = 0;

    // zeminin altına inen para (kasa/öğütücü dışında): kayıp adayı
    const ol = s.makine.olcu;
    for (const p of o.fizik.paralar.values()) {
      const c = p.govde.translation();
      if (c.y < -0.4 && Math.abs(c.x) < ol.genislik / 2 - 0.1 && c.z < ol.zeminOnZ - 0.3 && !kayipAdaylari.has(p.id)) {
        kayipAdaylari.set(p.id, { t: Math.round(saat), x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), kademe: p.kademe });
      }
    }
    const kayipOnce = o.oyun.kayipSayisi;
    const tozOnce = o.kasa.toz;
    o.guncelle(kareDt, n * adim);
    if (o.oyun.kayipSayisi > kayipOnce) {
      for (const [id, k] of kayipAdaylari) if (!o.fizik.paralar.has(id)) kayiplar.push(k);
      kayipAdaylari.clear();
      if (kayiplar.length < o.oyun.kayipSayisi) kayiplar.push({ t: Math.round(saat), x: NaN, y: NaN, z: NaN, kademe: 0 });
    }
    if (o.kasa.toz > tozOnce) tozToplam += o.kasa.toz - tozOnce;

    // stok boş ölçümü (zaman gücü sürerken bırakma bedava: sayılmaz)
    if (o.bedavaKalan <= 0) {
      const bos = o.stok.mevcut < 1 ? 1 : 0;
      dk.bosKare += bos;
      dk.sayilanKare++;
      toplamBosKare += bos;
      toplamSayilanKare++;
      bosPencere.push(bos);
      bosPencereToplam += bos;
      if (bosPencere.length > 3600) bosPencereToplam -= bosPencere.shift() as number;
    }

    // en yüksek kademe (yükseltici kapılar dahil) — 0,5 sn'de bir tara
    if (i % 30 === 0) {
      for (const p of o.fizik.paralar.values()) if (p.guc === null && p.kademe > enYuksekKademe && p.kademe <= KADEME_SAYISI) kademeGor(p.kademe);
    }

    // mağaza
    magazaSayaci -= kareDt;
    if (magazaSayaci <= 0) {
      magazaSayaci += s.magazaAraligi;
      const baski = bosPencere.length ? bosPencereToplam / bosPencere.length : 0;
      if (beklemeBas !== null && herhangiAlinabilir(o)) {
        beklemeler.push({ bas: Math.round(beklemeBas), sure: Math.round(saat - beklemeBas) });
        beklemeBas = null;
      }
      for (let g = 0; g < 20; g++) {
        const id = sec(o, s.politika, baski);
        if (!id) break;
        const maliyet = o.yukseltmeler.sonrakiMaliyet(id) as number;
        if (!o.satinAl(id)) break;
        const sv = o.yukseltmeler.seviyeler[id];
        satinAlmalar.push({ t: Math.round(saat * 10) / 10, id, seviye: sv, maliyet });
        dk.satin.push(`${id}${sv}`);
        if (id === 'kapi') for (const k of s.makine.kapilar) if (kapilar[k.id] === null && k.gerekenSeviye <= sv) kapilar[k.id] = Math.round(saat);
      }
      if (beklemeBas === null && !herhangiAlinabilir(o)) beklemeBas = saat;
    }

    // dakika sonu
    if ((i + 1) % dakikaKare === 0) {
      const toplam = o.kasa.deger;
      const otomatik = birakildiOlay - dk.olay - dk.birakilan;
      dakikalar.push({
        dk: dakikalar.length + 1,
        bakiye: Math.floor(o.kasa.bakiye),
        toplam: Math.floor(toplam),
        kazanc: Math.floor(toplam - oncekiToplam),
        toz: Math.floor(o.kasa.toz),
        tozKazanc: Math.round(tozToplam - oncekiTozToplam),
        stokBos: dk.sayilanKare ? dk.bosKare / dk.sayilanKare : 0,
        dokunma: dk.dokunma,
        birakilan: dk.birakilan,
        stokRed: dk.stokRed,
        doluRed: dk.doluRed,
        otomatik: Math.max(0, otomatik),
        guc: gucOlay - dk.guc,
        satinAlma: dk.satin,
        enYuksekKademe,
        birlesme: o.oyun.birlesmeSayisi,
        para: o.fizik.paraSayisi,
        kapiSeviyesi: o.yukseltmeler.seviyeler.kapi,
      });
      oncekiToplam = toplam;
      oncekiTozToplam = tozToplam;
      dk = { dokunma: 0, birakilan: 0, stokRed: 0, doluRed: 0, bosKare: 0, sayilanKare: 0, olay: birakildiOlay, guc: gucOlay, satin: [] };
    }
  }
  if (beklemeBas !== null) beklemeler.push({ bas: Math.round(beklemeBas), sure: Math.round(saat - beklemeBas) });

  const zamanlar = [0, ...satinAlmalar.map((x) => x.t), s.dakika * 60];
  let enUzunBosluk = 0;
  let bosluk3dkUstu = 0;
  for (let i = 1; i < zamanlar.length; i++) {
    const d = zamanlar[i] - zamanlar[i - 1];
    enUzunBosluk = Math.max(enUzunBosluk, d);
    if (d > 180) bosluk3dkUstu++;
  }
  return {
    etiket: s.etiket,
    politika: s.politika,
    tohum: s.tohum,
    dakika: s.dakika,
    tutma: s.tutma ?? null,
    dakikalar,
    satinAlmalar,
    kapilar,
    acilanKapilar: s.makine.kapilar.filter((k) => k.gerekenSeviye > 0).sort((a, c) => a.gerekenSeviye - c.gerekenSeviye).map((k) => k.id),
    beklemeler,
    kademeIlk,
    kayiplar,
    ozet: {
      ilkSatinAlma: satinAlmalar.length ? satinAlmalar[0].t : null,
      satinAlmaSayisi: satinAlmalar.length,
      enUzunBosluk: Math.round(enUzunBosluk),
      bosluk3dkUstu,
      stokBosOrani: toplamSayilanKare ? toplamBosKare / toplamSayilanKare : 0,
      enUzunBekleme: beklemeler.reduce((m, x) => Math.max(m, x.sure), 0),
      toplamBekleme: beklemeler.reduce((m, x) => m + x.sure, 0),
      enYuksekKademe,
      birlesme: o.oyun.birlesmeSayisi,
      kayip: o.oyun.kayipSayisi,
      enUzunBosTutma: Math.round(enUzunBosTutma * 10) / 10,
      toplamKazanc: Math.floor(o.kasa.deger),
      toz: Math.floor(o.kasa.toz),
      seviyeler: { ...o.yukseltmeler.seviyeler },
      gercekSureSn: Math.round((performance.now() - basla) / 1000),
    },
  };
}

// ---------------- rapor biçimleme ----------------
const yuzde = (x: number) => `${Math.round(x * 100)}%`;
const sn = (x: number | null) => (x === null ? '—' : x >= 60 ? `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}` : `${Math.round(x)} sn`);

export function dakikaTablosu(r: BotSonuc): string {
  const satir = ['| dk | bakiye | kazanç/dk | toz (+dk) | stok boş | bırakma (+oto) | güç | red stok/dolu | satın alınan | kapı sv | en yüksek kademe | birleşme | para |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const d of r.dakikalar) {
    satir.push(`| ${d.dk} | ${d.bakiye} | ${d.kazanc} | ${d.toz} (+${d.tozKazanc}) | ${yuzde(d.stokBos)} | ${d.birakilan} (+${d.otomatik}) | ${d.guc} | ${d.stokRed}/${d.doluRed} | ${d.satinAlma.join(' ') || '—'} | ${d.kapiSeviyesi} | ${d.enYuksekKademe} | ${d.birlesme} | ${d.para} |`);
  }
  return satir.join('\n');
}

export function ozetSatiri(r: BotSonuc): string {
  const z = r.ozet;
  const kapi = Object.entries(r.kapilar).map(([k, v]) => `${k}:${v === null ? '—' : sn(v)}`).join(' ');
  return `| ${r.etiket} | ${sn(z.ilkSatinAlma)} | ${z.satinAlmaSayisi} | ${sn(z.enUzunBosluk)} | ${z.bosluk3dkUstu} | ${yuzde(z.stokBosOrani)} | ${kapi} | ${z.enYuksekKademe} | ${z.birlesme} | ${z.toplamKazanc} | ${z.kayip} | ${z.gercekSureSn} sn |`;
}

export const OZET_BASLIGI = '| koşu | ilk satın alma | satın alma | en uzun boşluk | >3 dk boşluk | stok boş | kapılar | en yüksek kademe | birleşme | toplam kazanç | kayıp | gerçek süre |\n|---|---|---|---|---|---|---|---|---|---|---|---|';

export function satinAlmaListesi(r: BotSonuc): string {
  return r.satinAlmalar.map((x) => `${sn(x.t)} ${x.id}→${x.seviye} (${x.maliyet})`).join(', ');
}

// ---------------- test girişi ----------------
const ortam = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

/** Tempo hedefleri (görev tanımı, Ajan 06 · tur 1). Raporda tek tek işaretlenir. */
export function hedefler(r: BotSonuc): { ad: string; tamam: boolean; deger: string }[] {
  const z = r.ozet;
  const kapiDk = (id: string) => (r.kapilar[id] === null ? null : (r.kapilar[id] as number) / 60);
  const yakin = (v: number | null, hedef: number, pay: number) => v !== null && Math.abs(v - hedef) <= pay;
  const [a, b, c] = r.acilanKapilar;
  return [
    { ad: 'ilk satın alma 30–60 sn', tamam: z.ilkSatinAlma !== null && z.ilkSatinAlma >= 20 && z.ilkSatinAlma <= 60, deger: `${z.ilkSatinAlma ?? '—'} sn` },
    { ad: 'her 1–3 dk yeni bir şey (en uzun boşluk ≤ 3 dk)', tamam: z.enUzunBosluk <= 180, deger: `en uzun ${z.enUzunBosluk} sn, >3 dk: ${z.bosluk3dkUstu}` },
    { ad: 'stok boş ≤ %20', tamam: z.stokBosOrani <= 0.2, deger: `${Math.round(z.stokBosOrani * 100)}%` },
    { ad: `${a} ≈ 3. dk`, tamam: yakin(kapiDk(a), 3, 1.5), deger: `${kapiDk(a)?.toFixed(1) ?? '—'} dk` },
    { ad: `${b} ≈ 8. dk`, tamam: yakin(kapiDk(b), 8, 2.5), deger: `${kapiDk(b)?.toFixed(1) ?? '—'} dk` },
    { ad: `${c} ≈ 15. dk`, tamam: yakin(kapiDk(c), 15, 3.5), deger: `${kapiDk(c)?.toFixed(1) ?? '—'} dk` },
    { ad: '30. dk en yüksek kademe 6–7', tamam: z.enYuksekKademe >= 6 && z.enYuksekKademe <= 7, deger: `${z.enYuksekKademe}` },
  ];
}

/** Bir test dosyasının gövdesi: GLIF_AYAR'ı okur, oynar, sonucu GLIF_CIKTI klasörüne (JSON + MD) yazar. */
export async function testKos(varsayilanPolitika: Politika): Promise<BotSonuc> {
  const istek = JSON.parse(ortam.GLIF_AYAR ?? '{}') as Nesne;
  const s = secenekOku(istek, { politika: varsayilanPolitika });
  const r = await oyna(s);
  const h = hedefler(r);
  const md = [
    `### 30 dk bot — ${r.etiket} (${POLITIKA_ADI[r.politika]}, tohum ${r.tohum})`,
    OZET_BASLIGI,
    ozetSatiri(r),
    '',
    dakikaTablosu(r),
    '',
    `Satın almalar: ${satinAlmaListesi(r)}`,
    `Kademe ilk görülme (sn): ${JSON.stringify(r.kademeIlk)}`,
    `Seviyeler: ${JSON.stringify(r.ozet.seviyeler)}`,
    `Kayıplar: ${r.kayiplar.length ? JSON.stringify(r.kayiplar) : 'yok'}`,
    r.tutma ? `Basılı tutma ${JSON.stringify(r.tutma)}: basılıyken art arda bırakılamayan en uzun süre ${r.ozet.enUzunBosTutma} sn` : '',
    `Hedefler: ${h.map((x) => `${x.tamam ? '✔' : '✘'} ${x.ad} (${x.deger})`).join(' · ')}`,
  ].join('\n');
  console.log(md);
  const yol = (ad: string) => ad as string;
  const fs = (await import(yol('node:fs'))) as { mkdirSync(p: string, o: unknown): void; writeFileSync(p: string, d: string): void };
  const os = (await import(yol('node:os'))) as { tmpdir(): string };
  const klasor = ortam.GLIF_CIKTI ?? `${os.tmpdir()}/glif-bot`;
  fs.mkdirSync(klasor, { recursive: true });
  fs.writeFileSync(`${klasor}/${r.etiket}.json`, JSON.stringify({ ...r, hedefler: h, ekonomi: s.ekonomi }, null, 1));
  fs.writeFileSync(`${klasor}/${r.etiket}.md`, md + '\n');
  return r;
}
