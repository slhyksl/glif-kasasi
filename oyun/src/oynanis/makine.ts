// Ajan 13 — Bir makinenin oynanış akışı: bırakma, başlangıç dizilimi, dökülme ve kasaya aktarma.
import type { CekirdekAyar, MakineTanim } from '../veri';
import type { FizikDunyasi, DusenPara } from '../fizik/dunya';
import type { Kasa } from '../ilerleme/kasa';
import { dokulmeYonu } from './dokulme';

export interface MakineOlaylari {
  kasayaGirdi(deger: number, x: number, z: number): void;
  ogutucuyeDustu(x: number, z: number): void;
  birakildi(x: number): void;
  buyukDokulme(adet: number): void;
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
  /** Zeminin içinden düşen para sayısı; 0 kalmalı (test eder). */
  kayipSayisi = 0;
  ogutucuSayisi = 0;

  constructor(
    private readonly fizik: FizikDunyasi,
    private readonly kasa: Kasa,
    private readonly ayar: CekirdekAyar,
    private readonly makine: MakineTanim,
    private readonly olaylar: MakineOlaylari,
    private readonly rastgele: () => number = Math.random,
  ) {}

  /** Bırakma sınırına gelindi mi? (etkin cisim bütçesi) */
  get dolu(): boolean {
    return this.fizik.paraSayisi >= this.ayar.enFazlaEtkinCisim;
  }

  /** x dünya koordinatında, makinenin üstünden bir para bırakır. Bırakılamazsa false. */
  birak(x: number): boolean {
    if (this.dolu) return false;
    const b = this.makine.birakma;
    const bx = Math.min(b.xMax, Math.max(b.xMin, x));
    const r = this.rastgele;
    const egim = this.ayar.birakma.rastgeleEgim;
    const ax = (r() - 0.5) * egim;
    const az = (r() - 0.5) * egim;
    // Küçük açılı dönüş (yaklaşık quaternion)
    const n = Math.hypot(ax, az, 1);
    const donus = { x: ax / (2 * n), y: 0, z: az / (2 * n), w: 1 };
    const dn = Math.hypot(donus.x, donus.z, donus.w);
    donus.x /= dn;
    donus.z /= dn;
    donus.w /= dn;
    const z = b.z + (r() - 0.5) * this.ayar.birakma.rastgeleDerinlik;
    this.fizik.paraEkle(bx, this.ayar.birakma.yukseklik, z, {
      donus,
      hiz: { x: 0, y: -1, z: 0 },
      acisalHiz: { x: (r() - 0.5) * 6, y: (r() - 0.5) * 4, z: (r() - 0.5) * 6 },
    });
    this.olaylar.birakildi(bx);
    return true;
  }

  /** Oyun başında makineyi doldurur: zeminde ve iticinin üstünde katman katman para. */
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
      this.fizik.paraEkle(x, y, z, { donus: { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) } });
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
  }

  /** Her karede bir kez: düşen paraları sınıflandırır ve kasaya aktarır. */
  guncelle(): void {
    const t = this.fizik.fizikZamani;
    this.dusenler.length = 0;
    this.fizik.dusenleriTopla(this.dusenler);
    for (const d of this.dusenler) {
      const yon = dokulmeYonu(d.x, d.z, this.makine.olcu);
      if (yon === 'kasa') {
        this.kasa.ekle(d.para.deger);
        this.sonDokulmeler.push(t);
        this.olaylar.kasayaGirdi(d.para.deger, d.x, d.z);
      } else if (yon === 'ogutucu') {
        this.ogutucuSayisi++;
        this.olaylar.ogutucuyeDustu(d.x, d.z);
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
}
