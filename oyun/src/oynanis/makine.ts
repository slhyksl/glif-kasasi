// Ajan 13 — Bir makinenin oynanış akışı: bırakma, kapılar, birleşme, güç paraları, dökülme.
// Kurallar tasarim/ verisinden okunur; görüntü ve sese yalnızca olaylarla haber verir.
import { GLIFLER, type CekirdekAyar, type GlifVerisi, type GucTuru, type KapiTanim, type MakineTanim } from '../veri';
import type { FizikDunyasi, DusenPara, ParaCismi } from '../fizik/dunya';
import type { Kasa } from '../ilerleme/kasa';
import { dokulmeYonu } from './dokulme';
import { kapiAcik, kapiGenisligi, kapidanGectiMi, kapiX, kopyaSayisi } from './kapilar';
import { baskinAile, birlesmeAnahtari, birlesmeUcluleri, type BirlesmeAdayi } from './birlesme';
import { gucSec } from './guc';
import { GlifPatlamasi, yagmurX, type PatlamaOlaylari } from './patlama';
import { Seri, nisanKapisi } from './seri';

export interface MakineOlaylari {
  kasayaGirdi(deger: number, x: number, z: number): void;
  ogutucuyeDustu(x: number, z: number, toz?: number): void;
  birakildi(x: number, guc?: GucTuru | null): void;
  buyukDokulme(adet: number): void;
  kapidanGecti?(kapi: KapiTanim, x: number, kopya: number): void;
  birlesti?(kademe: number, x: number, y: number, z: number): void;
  gucTetiklendi?(tur: GucTuru, x: number, y: number, z: number): void;
  /** Ajan 07: bir aile-kademe parası oluştu (bırakma, yükseltici kapı, birleşme) — Glif Albümü keşfi. */
  paraOlustu?(aile: number, kademe: number): void;
}

/** Tohumlu, hızlı rastgele sayı üreteci (testler aynı sonucu versin diye). */
export function tohumluRastgele(tohum: number): () => number {
  let s = tohum >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export class MakineOyunu {
  private sonDokulmeler: number[] = [];
  private readonly dusenler: DusenPara[] = [];
  private sonBuyukDokulme = -99;
  private kare = 0;
  private miknatisKalan = 0;
  private yagmurKuyrugu = 0;
  private yagmurSayaci = 0;
  /** Zeminin içinden düşen para sayısı; 0 kalmalı (test eder). */
  kayipSayisi = 0;
  ogutucuSayisi = 0;
  birlesmeSayisi = 0;
  // Yükseltmelerden gelen etkiler (Oturum ayarlar)
  degerCarpani = 1;
  tozCarpani = 1;
  gucSansi = 0;
  kapiSeviyesi = 0;
  kapiGenislikCarpani = 1;
  birlesmeHizSiniri = 2.6;
  birlesmeTemasPayi = 1.1;
  birlesmeEnAzKademe = 2;
  /** Ajan 07: bırakılan paranın ailesi (Glif Albümü açık aileleri sırayla karıştırır). */
  aileSec: () => number = () => 0;
  // Glif Patlaması ve nişan serisi (Ajan 13, tur 4). Oturum bu olayları aktarmadığı için main.ts doğrudan bağlar.
  readonly patlama = new GlifPatlamasi();
  readonly seri = new Seri();
  ekOlaylar: PatlamaOlaylari = {};
  /** Seriye sayılan oyuncu bırakmaları: para kimliği → bırakma anı (fizik zamanı). */
  private readonly seriTakip = new Map<number, number>();

  constructor(
    private readonly fizik: FizikDunyasi,
    private readonly kasa: Kasa,
    private readonly ayar: CekirdekAyar,
    private readonly makine: MakineTanim,
    private readonly olaylar: MakineOlaylari,
    private readonly rastgele: () => number = Math.random,
    private readonly glifler: GlifVerisi = GLIFLER,
  ) {}

  /** Bırakma sınırına gelindi mi? (etkin cisim bütçesi) */
  get dolu(): boolean {
    return this.fizik.paraSayisi >= this.ayar.enFazlaEtkinCisim;
  }

  /** Kademenin boyutu ve değeri. */
  kademe(k: number): { olcek: number; deger: number } {
    const t = this.glifler.kademeler[Math.min(Math.max(k, 1), this.glifler.kademeler.length) - 1];
    return { olcek: t.olcek, deger: t.deger };
  }

  /** Açık kapılar. */
  acikKapilar(): KapiTanim[] {
    return this.makine.kapilar.filter((k) => kapiAcik(k, this.kapiSeviyesi));
  }

  /** x dünya koordinatında, makinenin üstünden bir para bırakır. Bırakılamazsa false. */
  birak(x: number, secenek: { guc?: GucTuru | null; olayYok?: boolean } = {}): boolean {
    if (this.dolu) return false;
    const b = this.makine.birakma;
    const bx = Math.min(b.xMax, Math.max(b.xMin, x));
    const r = this.rastgele;
    const egim = this.ayar.birakma.rastgeleEgim;
    const ax = (r() - 0.5) * egim;
    const az = (r() - 0.5) * egim;
    const n = Math.hypot(ax, az, 2);
    const z = b.z + (r() - 0.5) * this.ayar.birakma.rastgeleDerinlik;
    let guc: GucTuru | null = secenek.guc ?? null;
    if (guc === null && secenek.guc === undefined && r() < this.gucSansi) guc = gucSec(this.glifler.guc, r());
    const k = this.kademe(1);
    const aile = guc ? 0 : this.aileSec();
    this.fizik.paraEkle(bx, this.ayar.birakma.yukseklik, z, {
      aile,
      donus: { x: ax / n, y: 0, z: az / n, w: 2 / n },
      hiz: { x: 0, y: -1, z: 0 },
      acisalHiz: { x: (r() - 0.5) * 6, y: (r() - 0.5) * 4, z: (r() - 0.5) * 6 },
      kademe: 1,
      olcek: k.olcek,
      deger: guc ? (this.glifler.guc.find((g) => g.id === guc)?.deger ?? 1) : k.deger,
      guc,
      birlesebilir: guc === null,
    });
    if (!secenek.olayYok) this.olaylar.birakildi(bx, guc);
    if (!guc) this.olaylar.paraOlustu?.(aile, 1);
    return true;
  }

  /** Oyun başında makineyi doldurur: zeminde ve iticinin üstünde katman katman para (birleşmez). */
  baslangicDiz(adet = this.ayar.baslangicParaSayisi): void {
    const o = this.makine.olcu;
    const it = this.makine.itici;
    const yaricap = this.ayar.para.yaricap;
    const xs = o.genislik / 2 - yaricap - 0.08;
    const iticiOnZ = it.merkezArkaZ + it.derinlik / 2;
    const zeminAdet = Math.round(adet * 0.85);
    // Zemin yığını ön kenara kadar uzanır: ilk itişlerden itibaren dökülme olsun
    this.katmanla(zeminAdet, -xs, xs, iticiOnZ + 0.75, o.zeminOnZ - yaricap * 0.45, 0);
    this.katmanla(adet - zeminAdet, -xs, xs, o.arkaDuvarZ + yaricap + 0.12, iticiOnZ - yaricap - 0.1, it.yukseklik);
  }

  private katmanla(adet: number, xMin: number, xMax: number, zMin: number, zMax: number, tabanY: number): void {
    const r = this.rastgele;
    const kal = this.ayar.para.kalinlik;
    const ara = this.ayar.para.yaricap * 2 + 0.06;
    const sutun = Math.max(1, Math.floor((xMax - xMin) / ara) + 1);
    const satir = Math.max(1, Math.floor((zMax - zMin) / ara) + 1);
    const katmanBasina = sutun * satir;
    for (let i = 0; i < adet; i++) {
      const katman = Math.floor(i / katmanBasina);
      const j = i % katmanBasina;
      const kaydir = katman % 2 ? ara / 2 : 0;
      const x = Math.min(xMax, xMin + (j % sutun) * ara + kaydir + (r() - 0.5) * 0.08);
      const z = Math.min(zMax, zMin + Math.floor(j / sutun) * ara + kaydir + (r() - 0.5) * 0.08);
      const y = tabanY + kal / 2 + 0.01 + katman * (kal + 0.03);
      const a = r() * Math.PI;
      this.fizik.paraEkle(x, y, z, { donus: { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }, birlesebilir: false });
    }
  }

  /** Oyuncu görmeden önce paraları oturtur (itici durur); bu sırada düşen paralar sayılmaz. */
  isit(saniye: number): void {
    const adimSayisi = Math.round(saniye / this.ayar.fizikAdimi);
    for (let i = 0; i < adimSayisi; i++) this.fizik.adim(false);
    this.dusenler.length = 0;
    this.fizik.dusenleriTopla(this.dusenler);
    this.dusenler.length = 0;
    this.fizik.carpmalar.length = 0;
    for (const p of this.fizik.paralar.values()) p.oncekiY = p.govde.translation().y;
  }

  /** Her karede bir kez. dt: bu karede ilerleyen fizik süresi (sn). */
  guncelle(dt = 1 / 60): void {
    this.kare++;
    const t = this.fizik.fizikZamani;
    this.kapilariIsle(t);
    this.seriTakibiIsle(t);
    this.patlamaIsle(dt);
    this.gucleriIsle(dt);
    if (this.kare % 3 === 0) this.birlesmeleriIsle();
    this.dusenleriIsle(t);
    for (const p of this.fizik.paralar.values()) p.oncekiY = p.govde.translation().y;
  }

  // ---------- kapılar ----------
  private kapilariIsle(t: number): void {
    const kapilar = this.acikKapilar();
    if (!kapilar.length) return;
    const islemler: { para: ParaCismi; kapi: KapiTanim; kx: number }[] = [];
    for (const p of this.fizik.paralar.values()) {
      const pos = p.govde.translation();
      if (pos.y >= p.oncekiY || pos.y < 1) continue; // yalnızca düşen paralar
      for (const k of kapilar) {
        if (p.gecilenKapilar.includes(k.id)) continue;
        const kx = kapiX(k, t);
        if (kapidanGectiMi(k.y, kx, kapiGenisligi(k, this.kapiGenislikCarpani), p.oncekiY, pos.y, pos.x)) islemler.push({ para: p, kapi: k, kx });
      }
    }
    for (const { para, kapi, kx } of islemler) {
      if (!this.fizik.paralar.has(para.id)) continue;
      para.gecilenKapilar.push(kapi.id);
      if (this.seriTakip.delete(para.id)) this.seriIsabet(kapi, kx);
      const pos = para.govde.translation();
      const v = para.govde.linvel();
      let uretilen = 0;
      if (kapi.tur === 'yukseltici') {
        if (para.guc === null && para.kademe < this.glifler.kademeler.length) {
          const k = this.kademe(para.kademe + 1);
          this.fizik.paraYenidenKur(para, { kademe: para.kademe + 1, olcek: k.olcek, deger: k.deger });
          this.olaylar.paraOlustu?.(para.aile, para.kademe + 1);
          uretilen = 1;
        }
      } else {
        const n = kopyaSayisi(kapi.tur);
        for (let i = 0; i < n && !this.dolu; i++) {
          const yon = i % 2 ? -1 : 1;
          const kx2 = pos.x + yon * (0.55 + 0.45 * Math.floor(i / 2));
          const kademe = para.guc ? 1 : para.kademe;
          const k = this.kademe(kademe);
          this.fizik.paraEkle(kx2, kapi.y - 0.2, pos.z, {
            aile: para.aile,
            kademe,
            olcek: k.olcek,
            deger: k.deger,
            hiz: { x: v.x + yon * 1.2, y: v.y, z: v.z },
            acisalHiz: { x: (this.rastgele() - 0.5) * 8, y: 0, z: (this.rastgele() - 0.5) * 8 },
            gecilenKapilar: para.gecilenKapilar,
            birlesebilir: true,
          }).oncekiY = kapi.y - 0.2;
          uretilen++;
        }
      }
      this.olaylar.kapidanGecti?.(kapi, kx, uretilen);
    }
  }

  // ---------- birleşme ----------
  private birlesmeleriIsle(): void {
    const enUst = this.glifler.kademeler.length;
    const adaylar: BirlesmeAdayi[] = [];
    const hizSiniri2 = this.birlesmeHizSiniri * this.birlesmeHizSiniri;
    // Birleşme yalnızca itici rafın üstünde olur ("rafta birleştir"): zemin halısı incelmez, dökülme akışı korunur
    const it = this.makine.itici;
    const rafOnZ = this.fizik.iticiZ + it.derinlik / 2;
    for (const p of this.fizik.paralar.values()) {
      if (!p.birlesebilir || p.guc !== null || p.kademe >= enUst || p.kademe < this.birlesmeEnAzKademe) continue;
      const pos = p.govde.translation();
      if (pos.y > 2.6 || pos.y < it.yukseklik - 0.05 || pos.z > rafOnZ + 0.1) continue;
      const v = p.govde.linvel();
      if (v.x * v.x + v.y * v.y + v.z * v.z > hizSiniri2) continue;
      adaylar.push({ id: p.id, x: pos.x, y: pos.y, z: pos.z, r: this.ayar.para.yaricap * p.olcek, anahtar: birlesmeAnahtari(p.kademe) });
    }
    if (adaylar.length < 3) return;
    for (const uclu of birlesmeUcluleri(adaylar, this.birlesmeTemasPayi, 2)) {
      const paralar = uclu.map((id) => this.fizik.paralar.get(id)).filter((p): p is ParaCismi => !!p);
      if (paralar.length !== 3) continue;
      let x = 0;
      let y = 0;
      let z = 0;
      for (const p of paralar) {
        const pos = p.govde.translation();
        x += pos.x / 3;
        y += pos.y / 3;
        z += pos.z / 3;
      }
      const yeniKademe = paralar[0].kademe + 1;
      const k = this.kademe(yeniKademe);
      const aile = baskinAile(paralar);
      for (const p of paralar) this.fizik.paraKaldir(p);
      const yeni = this.fizik.paraEkle(x, y + 0.35, z, {
        aile,
        kademe: yeniKademe,
        olcek: k.olcek,
        deger: k.deger,
        hiz: { x: 0, y: 2.8, z: 0.4 },
        acisalHiz: { x: (this.rastgele() - 0.5) * 3, y: 4, z: (this.rastgele() - 0.5) * 3 },
        birlesebilir: true,
      });
      yeni.oncekiY = y + 0.35;
      this.birlesmeSayisi++;
      this.olaylar.birlesti?.(yeniKademe, x, y + 0.35, z);
      this.olaylar.paraOlustu?.(aile, yeniKademe);
    }
  }

  // ---------- güç paraları ----------
  private gucleriIsle(dt: number): void {
    const ga = this.glifler.gucAyar;
    const t = this.fizik.fizikZamani;
    const tetiklenecek: ParaCismi[] = [];
    for (const p of this.fizik.paralar.values()) {
      if (p.guc === null || p.tetiklendi) continue;
      const pos = p.govde.translation();
      if (t - p.dogum > 0.45 && pos.y < 1.75) tetiklenecek.push(p);
    }
    for (const p of tetiklenecek) {
      p.tetiklendi = true;
      const c = p.govde.translation();
      const tur = p.guc as GucTuru;
      if (tur === 'dalga') {
        for (const q of this.fizik.paralar.values()) {
          if (q === p) continue;
          const pos = q.govde.translation();
          if (pos.y > 1.8) continue;
          this.fizik.hizEkle(q, (this.rastgele() - 0.5) * 0.6, 1.2, ga.dalgaHizi * (0.8 + this.rastgele() * 0.4));
        }
      } else if (tur === 'patlama') {
        for (const q of this.fizik.paralar.values()) {
          if (q === p) continue;
          const pos = q.govde.translation();
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const d = Math.hypot(dx, dz);
          if (d > ga.patlamaYaricapi || pos.y > 2.5) continue;
          const g = ga.patlamaHizi * (1 - d / ga.patlamaYaricapi);
          const nx = d > 1e-3 ? dx / d : 0;
          const nz = d > 1e-3 ? dz / d : 1;
          this.fizik.hizEkle(q, nx * g, g * 0.7, nz * g + g * 0.25);
        }
      } else if (tur === 'miknatis') {
        this.miknatisKalan = ga.miknatisSuresi;
      } else if (tur === 'yagmur') {
        this.yagmurKuyrugu += ga.yagmurAdet;
      }
      this.fizik.paraKaldir(p);
      this.olaylar.gucTetiklendi?.(tur, c.x, c.y, c.z);
    }
    if (this.miknatisKalan > 0) {
      this.miknatisKalan -= dt;
      const ivme = ga.miknatisIvmesi * dt;
      const iticiOn = this.fizik.iticiZ + this.makine.itici.derinlik / 2;
      for (const q of this.fizik.paralar.values()) {
        const pos = q.govde.translation();
        if (pos.y < 1.2 && pos.z > iticiOn - 0.2) this.fizik.hizEkle(q, 0, 0, ivme);
      }
    }
    if (this.yagmurKuyrugu > 0) {
      this.yagmurSayaci -= dt;
      if (this.yagmurSayaci <= 0) {
        this.yagmurSayaci = 0.09;
        this.yagmurKuyrugu--;
        const b = this.makine.birakma;
        this.birak(b.xMin + this.rastgele() * (b.xMax - b.xMin), { guc: null, olayYok: true });
      }
    }
  }

  // ---------- dökülme ----------
  private dusenleriIsle(t: number): void {
    this.dusenler.length = 0;
    this.fizik.dusenleriTopla(this.dusenler);
    for (const d of this.dusenler) {
      const yon = dokulmeYonu(d.x, d.z, this.makine.olcu);
      if (yon === 'kasa') {
        const deger = d.para.deger * this.degerCarpani * this.anlikCarpan;
        this.kasa.ekle(deger);
        this.sonDokulmeler.push(t);
        this.olaylar.kasayaGirdi(deger, d.x, d.z);
        if (this.patlama.paraGirdi()) this.ekOlaylar.glifPatlamasi?.(this.patlama.ayar.sure, this.patlama.ayar.carpan);
      } else if (yon === 'ogutucu') {
        this.ogutucuSayisi++;
        const toz = d.para.kademe * this.tozCarpani;
        this.kasa.tozEkle(toz);
        this.olaylar.ogutucuyeDustu(d.x, d.z, toz);
      } else {
        this.kayipSayisi++;
      }
    }
    const pencere = this.ayar.his.agirCekimPenceresi;
    while (this.sonDokulmeler.length && this.sonDokulmeler[0] < t - pencere) this.sonDokulmeler.shift();
    if (this.sonDokulmeler.length >= this.ayar.his.agirCekimEsigi && t - this.sonBuyukDokulme > 3) {
      this.sonBuyukDokulme = t;
      this.olaylar.buyukDokulme(this.sonDokulmeler.length);
    }
  }

  get miknatisEtkin(): boolean {
    return this.miknatisKalan > 0;
  }

  // ---------- Glif Patlaması ve nişan serisi ----------
  /** Kasaya girişlerin anlık ek çarpanı: patlama (×2) ve seri bonusu çarpılır. */
  get anlikCarpan(): number {
    return this.patlama.carpan * this.seri.carpan;
  }

  /**
   * Oyuncu az önce bir para bıraktı (birak() true döndükten hemen sonra çağrılır): o para seriye sayılır.
   * Otomatik bırakıcı ve yağmur paraları bunu çağırmaz, seriyi ne artırır ne bozar.
   */
  oyuncuBirakti(): void {
    let son: ParaCismi | null = null;
    for (const p of this.fizik.paralar.values()) son = p;
    if (son && this.acikKapilar().length) this.seriTakip.set(son.id, this.fizik.fizikZamani);
  }

  /** x'ten şimdi bırakılan para hangi açık kapıdan geçer (kılavuz rengi için). */
  nisanKapisi(x: number): KapiTanim | null {
    const b = this.makine.birakma;
    const bx = Math.min(b.xMax, Math.max(b.xMin, x));
    return nisanKapisi(this.acikKapilar(), bx, this.fizik.fizikZamani, this.ayar.birakma.yukseklik, -1, this.ayar.yerCekimi, this.kapiGenislikCarpani);
  }

  /** Göstergeyi hemen doldurur ve patlamayı başlatır (test kancası). */
  patlamaBaslat(): void {
    if (this.patlama.etkin) return;
    this.patlama.baslat();
    this.ekOlaylar.glifPatlamasi?.(this.patlama.ayar.sure, this.patlama.ayar.carpan);
  }

  private seriIsabet(kapi: KapiTanim, kx: number): void {
    const esik = this.seri.isabet();
    this.ekOlaylar.seriArtti?.(this.seri.sayi, kapi, kx, esik);
  }

  /** Takipteki bırakmalar: en alttaki açık kapının altına kapıdan geçmeden inen bırakma seriyi bozar. */
  private seriTakibiIsle(t: number): void {
    if (!this.seriTakip.size) return;
    let enAltY = Infinity;
    for (const k of this.acikKapilar()) enAltY = Math.min(enAltY, k.y);
    for (const [id, dogum] of this.seriTakip) {
      const p = this.fizik.paralar.get(id);
      // Kaybolan (birleşen/kaldırılan) ya da uzun süre havada kalan para sayılmaz
      if (!p || t - dogum > 4) {
        this.seriTakip.delete(id);
        continue;
      }
      if (p.govde.translation().y < enAltY - 0.3) {
        this.seriTakip.delete(id);
        const onceki = this.seri.kacirdi();
        if (onceki > 0) this.ekOlaylar.seriKirildi?.(onceki);
      }
    }
  }

  /** Patlama süresi ve yağmuru: paralar soldan sağa sabit sırayla, kapılardan geçebilir. */
  private patlamaIsle(dt: number): void {
    const cikan = this.patlama.guncelle(dt);
    if (!cikan.length) return;
    const b = this.makine.birakma;
    for (const i of cikan) this.birak(yagmurX(i, this.patlama.ayar.yagmurAdet, b.xMin + 0.3, b.xMax - 0.3), { guc: null, olayYok: true });
  }
}
