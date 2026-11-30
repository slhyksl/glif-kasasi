// Ajan 13 + 14 — Oyun oturumu: makine, kasa, stok, yükseltmeler ve otomatik bırakıcı tek yerde.
// Görüntü/ses yoktur; dışarıya olaylarla haber verir. Testler bu sınıfı doğrudan kullanır.
import { GLIFLER, type CekirdekAyar, type EkonomiVerisi, type GucTuru, type MakineTanim, type YukseltmeId } from '../veri';
import { FizikDunyasi } from '../fizik/dunya';
import { Kasa } from '../ilerleme/kasa';
import { Stok } from '../ilerleme/stok';
import { Yukseltmeler, etkileriHesapla, type Etkiler } from '../ilerleme/yukseltme';
import { MakineOyunu, type MakineOlaylari } from './makine';
import { cevrimdisiHesapla, type CevrimdisiSonuc, type Kayit, KAYIT_SURUMU } from '../kayit/kayit';

export interface OturumOlaylari extends MakineOlaylari {
  stokBitti?(): void;
  zamanBasladi?(sure: number, olcek: number): void;
}

export class Oturum {
  readonly fizik: FizikDunyasi;
  readonly kasa = new Kasa();
  readonly stok: Stok;
  readonly yukseltmeler: Yukseltmeler;
  readonly oyun: MakineOyunu;
  etkiler: Etkiler;
  private otomatikSayac = 0;
  /** Zaman gücü sürerken bırakmalar stoktan düşmez. */
  bedavaKalan = 0;

  constructor(
    readonly ayar: CekirdekAyar,
    readonly makine: MakineTanim,
    readonly ekonomi: EkonomiVerisi,
    private readonly olaylar: OturumOlaylari,
    private readonly rastgele: () => number = Math.random,
  ) {
    this.fizik = new FizikDunyasi(ayar, makine);
    this.yukseltmeler = new Yukseltmeler(ekonomi);
    this.etkiler = etkileriHesapla(this.yukseltmeler.seviyeler, ekonomi, ayar);
    this.stok = new Stok(this.etkiler.kapasite, this.etkiler.kapasite, this.etkiler.dolumSaniye);
    const ic: MakineOlaylari = {
      kasayaGirdi: (d, x, z) => olaylar.kasayaGirdi(d, x, z),
      ogutucuyeDustu: (x, z, toz) => olaylar.ogutucuyeDustu(x, z, toz),
      birakildi: (x, g) => olaylar.birakildi(x, g),
      buyukDokulme: (n) => olaylar.buyukDokulme(n),
      kapidanGecti: (k, x, n) => olaylar.kapidanGecti?.(k, x, n),
      birlesti: (k, x, y, z) => olaylar.birlesti?.(k, x, y, z),
      gucTetiklendi: (tur: GucTuru, x, y, z) => {
        if (tur === 'zaman') {
          const ga = GLIFLER.gucAyar;
          this.bedavaKalan = ga.zamanSuresi;
          olaylar.zamanBasladi?.(ga.zamanSuresi, ga.zamanOlcegi);
        }
        olaylar.gucTetiklendi?.(tur, x, y, z);
      },
    };
    this.oyun = new MakineOyunu(this.fizik, this.kasa, ayar, makine, ic, rastgele);
    this.oyun.birlesmeHizSiniri = ekonomi.birlesme.hizSiniri;
    this.oyun.birlesmeTemasPayi = ekonomi.birlesme.temasPayi;
    this.oyun.birlesmeEnAzKademe = ekonomi.birlesme.enAzKademe;
    this.etkileriUygula();
  }

  /** Yükseltme seviyelerinden bütün etkileri yeniden hesaplar ve dağıtır. */
  etkileriUygula(): void {
    const e = etkileriHesapla(this.yukseltmeler.seviyeler, this.ekonomi, this.ayar);
    this.etkiler = e;
    this.oyun.degerCarpani = e.degerCarpani;
    this.oyun.tozCarpani = e.tozCarpani;
    this.oyun.gucSansi = e.gucSansi;
    this.oyun.kapiSeviyesi = e.kapiSeviyesi;
    this.oyun.kapiGenislikCarpani = e.kapiGenislikCarpani;
    this.fizik.iticiPeriyot = e.iticiPeriyot;
    this.stok.kapasite = e.kapasite;
    this.stok.dolumSaniye = e.dolumSaniye;
  }

  /** Oyuncunun bırakması: stoktan düşer (zaman gücü sürerken bedava). */
  birak(x: number): 'tamam' | 'stok' | 'dolu' {
    if (this.oyun.dolu) return 'dolu';
    const bedava = this.bedavaKalan > 0;
    if (!bedava && this.stok.mevcut < 1) {
      this.olaylar.stokBitti?.();
      return 'stok';
    }
    if (!this.oyun.birak(x)) return 'dolu';
    if (!bedava) this.stok.harca(1);
    return 'tamam';
  }

  satinAl(id: YukseltmeId): boolean {
    if (!this.yukseltmeler.al(id, this.kasa)) return false;
    this.etkileriUygula();
    if (id === 'kapasite') this.stok.mevcut = Math.min(this.stok.kapasite, this.stok.mevcut + this.ekonomi.yukseltmeler.find((y) => y.id === 'kapasite')!.etki);
    return true;
  }

  /** gercekDt: gerçek zaman (stok, otomatik bırakıcı). fizikDt: bu karede ilerleyen fizik süresi. */
  guncelle(gercekDt: number, fizikDt: number): void {
    this.stok.guncelle(gercekDt);
    if (this.bedavaKalan > 0) this.bedavaKalan = Math.max(0, this.bedavaKalan - gercekDt);
    const ar = this.etkiler.otomatikAralik;
    if (ar !== null) {
      this.otomatikSayac += gercekDt;
      if (this.otomatikSayac >= ar) {
        this.otomatikSayac = 0;
        const b = this.makine.birakma;
        this.oyun.birak(b.xMin + this.rastgele() * (b.xMax - b.xMin));
      }
    }
    this.oyun.guncelle(fizikDt);
  }

  kayitOlustur(sesKapali: boolean): Kayit {
    return {
      surum: KAYIT_SURUMU,
      bakiye: this.kasa.bakiye,
      toplam: this.kasa.deger,
      toz: this.kasa.toz,
      dokulen: this.kasa.dokulenParaSayisi,
      stok: this.stok.mevcut,
      seviyeler: { ...this.yukseltmeler.seviyeler },
      zaman: Date.now(),
      ayarlar: { sesKapali },
    };
  }

  /** Kayıttan yükler ve çevrimdışı geçen süreyi uygular. */
  kayittanYukle(k: Kayit, simdi = Date.now()): CevrimdisiSonuc {
    this.kasa.yukle({ bakiye: k.bakiye, toplam: k.toplam, toz: k.toz, dokulen: k.dokulen });
    for (const [id, sv] of Object.entries(k.seviyeler)) {
      const t = this.ekonomi.yukseltmeler.find((y) => y.id === id);
      if (t) this.yukseltmeler.seviyeler[t.id] = Math.min(sv ?? 0, t.enFazla);
    }
    this.etkileriUygula();
    this.stok.mevcut = Math.min(k.stok, this.stok.kapasite);
    const c = cevrimdisiHesapla(simdi, k.zaman, this.ekonomi.cevrimdisi, this.etkiler.otomatikAralik, this.etkiler.degerCarpani);
    this.stok.guncelle(c.saniye);
    this.kasa.kazancEkle(c.kazanc);
    return c;
  }
}

