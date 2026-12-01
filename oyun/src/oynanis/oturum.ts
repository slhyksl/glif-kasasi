// Ajan 13 + 14 — Oyun oturumu: makine, kasa, stok, yükseltmeler, otomatik bırakıcı, görevler ve Glif Albümü (07) tek yerde.
// Görüntü/ses yoktur; dışarıya olaylarla haber verir. Testler bu sınıfı doğrudan kullanır.
import { GLIFLER, type CekirdekAyar, type EkonomiVerisi, type GucTuru, type MakineTanim, type YukseltmeId } from '../veri';
import { FizikDunyasi } from '../fizik/dunya';
import { Kasa } from '../ilerleme/kasa';
import { Stok } from '../ilerleme/stok';
import { Yukseltmeler, etkileriHesapla, type Etkiler } from '../ilerleme/yukseltme';
import { MakineOyunu, type MakineOlaylari } from './makine';
import { cevrimdisiHesapla, type CevrimdisiSonuc, type Kayit, KAYIT_SURUMU, type TahtaKaydi, type TahtaPara, yuvarla3 } from '../kayit/kayit';
import { GorevSistemi, odulOlcekle } from '../gorev/sistem';
import { gunNumarasi } from '../gorev/tarih';
import type { BasarimDegerleri } from '../gorev/basarim';
import { panelVerisi, type PanelVerisi } from '../gorev/gorunum';
import type { GirisDurumu } from '../gorev/giris';
import type { Odul } from '../gorev/veri';
import type { PatlamaOlaylari } from './patlama';
import { Album, albumPanelVerisi, type AlbumPanelVerisi, type IpucuTuru, type KesifSonucu } from '../album/album';

/** Makine olayları + Glif Patlaması/nişan serisi olayları (Ajan 13; Oturum görevleri sayıp aktarır). */
export interface OturumOlaylari extends MakineOlaylari, PatlamaOlaylari {
  stokBitti?(): void;
  zamanBasladi?(sure: number, olcek: number): void;
  /** Günlük görev(ler) tamamlandı; ödül "Al" ile alınır. */
  gorevTamamlandi?(idler: string[]): void;
  /** Yeni başarım(lar) açıldı; ödül "Al" ile alınır. */
  basarimAcildi?(idler: string[]): void;
  /** Ajan 07: Glif Albümü'nde yeni yuva (ödüller kasaya eklendi; para alanı verilen değerdir). */
  glifKesfedildi?(s: KesifSonucu): void;
  /** Tek seferlik bilgi bildirimi (yükseltici kapı, toz). */
  ipucu?(tur: IpucuTuru): void;
}

/** Başarımlar bu sıklıkla (sn, gerçek zaman) denetlenir. */
const BASARIM_DENETIM_SN = 0.5;

export class Oturum {
  readonly fizik: FizikDunyasi;
  readonly kasa = new Kasa();
  readonly stok: Stok;
  readonly yukseltmeler: Yukseltmeler;
  readonly oyun: MakineOyunu;
  etkiler: Etkiler;
  private otomatikSayac = 0;
  private basarimSayac = 0;
  /** Zaman gücü sürerken bırakmalar stoktan düşmez. */
  bedavaKalan = 0;
  /** Giriş takvimi, günlük görevler, başarımlar. */
  readonly gorev = new GorevSistemi();
  /** Glif Albümü: keşif, aile mühürleri, cila. */
  readonly album = new Album();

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
      kasayaGirdi: (d, x, z) => {
        this.gorevOlayi('kazanc', d);
        olaylar.kasayaGirdi(d, x, z);
      },
      ogutucuyeDustu: (x, z, toz) => {
        this.gorevOlayi('toz', toz ?? 1);
        olaylar.ogutucuyeDustu(x, z, toz);
      },
      birakildi: (x, g) => olaylar.birakildi(x, g),
      buyukDokulme: (n) => {
        this.gorevOlayi('buyukDokulme', 1);
        olaylar.buyukDokulme(n);
      },
      kapidanGecti: (k, x, n) => {
        this.gorevOlayi('kapi', 1);
        if (k.tur === 'yukseltici' && n > 0) this.ipucuVer('yukseltici');
        olaylar.kapidanGecti?.(k, x, n);
      },
      birlesti: (k, x, y, z) => {
        this.gorevOlayi('birlesme', k);
        olaylar.birlesti?.(k, x, y, z);
      },
      gucTetiklendi: (tur: GucTuru, x, y, z) => {
        this.gorevOlayi('guc', 1);
        if (tur === 'zaman') {
          const ga = GLIFLER.gucAyar;
          this.bedavaKalan = ga.zamanSuresi;
          olaylar.zamanBasladi?.(ga.zamanSuresi, ga.zamanOlcegi);
        }
        olaylar.gucTetiklendi?.(tur, x, y, z);
      },
      paraOlustu: (aile, kademe) => this.kesfet(aile, kademe),
    };
    this.oyun = new MakineOyunu(this.fizik, this.kasa, ayar, makine, ic, rastgele);
    this.oyun.birlesmeHizSiniri = ekonomi.birlesme.hizSiniri;
    this.oyun.birlesmeTemasPayi = ekonomi.birlesme.temasPayi;
    this.oyun.birlesmeEnAzKademe = ekonomi.birlesme.enAzKademe;
    this.oyun.aileSec = () => this.album.aileSec();
    // Glif Patlaması ve nişan serisi: görev/başarım sayılır, olay görüntü/sese aktarılır
    this.oyun.ekOlaylar = {
      glifPatlamasi: (sure, carpan) => {
        this.gorevOlayi('patlama', 1);
        olaylar.glifPatlamasi?.(sure, carpan);
      },
      seriArtti: (n, kapi, kx, esik) => {
        this.gorevOlayi('seri', n);
        olaylar.seriArtti?.(n, kapi, kx, esik);
      },
      seriKirildi: (onceki) => olaylar.seriKirildi?.(onceki),
    };
    this.etkileriUygula();
  }

  /** Yükseltme seviyelerinden bütün etkileri yeniden hesaplar ve dağıtır. */
  etkileriUygula(): void {
    const e = etkileriHesapla(this.yukseltmeler.seviyeler, this.ekonomi, this.ayar);
    this.etkiler = e;
    // Albüm bonusu (tamamlanan aileler + cilalar) bütün paralara uygulanır; görev ödülleri yalnızca Para Değeri ile
    this.oyun.degerCarpani = e.degerCarpani * (1 + this.album.degerBonusu());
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
    this.oyun.oyuncuBirakti(); // nişan serisine sayılır (otomatik bırakıcı ve yağmur sayılmaz)
    if (!bedava) this.stok.harca(1);
    this.gorevOlayi('birak', 1);
    return 'tamam';
  }

  satinAl(id: YukseltmeId): boolean {
    if (!this.yukseltmeler.al(id, this.kasa)) return false;
    this.gorevOlayi('yukseltme', 1);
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
    if (this.kasa.toz > 0) this.ipucuVer('toz');
    this.basarimSayac += gercekDt;
    if (this.basarimSayac >= BASARIM_DENETIM_SN) {
      this.basarimSayac = 0;
      this.basarimKontrol();
    }
  }

  // ---------- görevler, giriş takvimi, başarımlar ----------
  private gorevOlayi(tur: Parameters<GorevSistemi['olay']>[0], miktar: number): void {
    const biten = this.gorev.olay(tur, miktar);
    if (biten.length) this.olaylar.gorevTamamlandi?.(biten);
  }

  /** Başarımların okuduğu güncel değerler. */
  basarimDegerleri(): BasarimDegerleri {
    const ist = this.gorev.durum.ist;
    const sv = this.yukseltmeler.seviyeler;
    return {
      ...ist,
      toplamKazanc: this.kasa.deger,
      yukseltme: Object.values(sv).reduce((t, n) => t + n, 0),
      acikKapi: this.oyun.acikKapilar().length,
      toplamKapi: this.makine.kapilar.length,
      girisGunu: this.gorev.durum.giris.toplamGun,
    };
  }

  /** Eşiği aşılan başarımları açar ve haber verir. */
  basarimKontrol(): string[] {
    const yeni = this.gorev.basarimKontrol(this.basarimDegerleri());
    if (yeni.length) this.olaylar.basarimAcildi?.(yeni);
    return yeni;
  }

  /** Ödülün oyuncuya verilecek hâli (para, Para Değeri çarpanıyla büyür). */
  odulDegeri(o: Odul): Odul {
    return odulOlcekle(o, this.etkiler.degerCarpani);
  }

  private odulVer(o: Odul): Odul {
    const v = this.odulDegeri(o);
    this.kasa.kazancEkle(v.para);
    this.kasa.tozEkle(v.toz);
    return v;
  }

  /**
   * Yerel gün değiştiyse yeni günlük görevleri kurar. Dün tamamlanıp alınmamış görevlerin ödülü
   * kaybolmaz: kasaya eklenir ve döndürülür.
   */
  gunKontrol(simdi = Date.now()): Odul | null {
    const devir = this.gorev.gunKontrol(gunNumarasi(simdi), this.etkiler.degerCarpani);
    return devir ? this.odulVer(devir) : null;
  }

  girisDurumu(simdi = Date.now()): GirisDurumu {
    return this.gorev.girisDurumu(gunNumarasi(simdi));
  }

  /** Bugünün giriş ödülünü verir. Dönüş: takvim günü ve verilen ödül; alınamıyorsa null. */
  girisAl(simdi = Date.now()): { gun: number; odul: Odul } | null {
    const a = this.gorev.girisAl(gunNumarasi(simdi));
    return a ? { gun: a.gun, odul: this.odulVer(a.odul) } : null;
  }

  gorevAl(id: string): Odul | null {
    const o = this.gorev.gorevAl(id);
    return o ? this.odulVer(o) : null;
  }

  basarimAl(id: string): Odul | null {
    const o = this.gorev.basarimAl(id);
    return o ? this.odulVer(o) : null;
  }

  /** Görev panelinin göstereceği veri. */
  panelVerisi(simdi = Date.now()): PanelVerisi {
    return panelVerisi(this.gorev, gunNumarasi(simdi), this.etkiler.degerCarpani, this.basarimDegerleri());
  }

  /** Alınmayı bekleyen ödül sayısı (HUD rozeti) + açılabilir aile mührü. */
  alinabilirSayisi(simdi = Date.now()): number {
    return this.gorev.alinabilirSayisi(gunNumarasi(simdi)).toplam + this.albumHazirSayisi();
  }

  // ---------- Glif Albümü (Ajan 07) ----------
  /** Açılmaya hazır mühür sayısı (0/1; aileler sırayla açılır). */
  albumHazirSayisi(): number {
    const m = this.album.siradakiMuhur();
    return m !== null && this.album.muhurDurumu(m, this.kasa.deger, this.kasa.toz) === 'hazir' ? 1 : 0;
  }

  /** Bir aile-kademe parası oluştu: ilk kezse yuva keşfedilir, ödüller kasaya girer, haber verilir. */
  kesfet(aile: number, kademe: number): KesifSonucu | null {
    const s = this.album.kesfet(aile, kademe);
    if (!s) return null;
    const v = this.odulVer({ para: s.para, toz: s.toz });
    s.para = v.para;
    if (s.sutun !== null) this.etkileriUygula();
    this.olaylar.glifKesfedildi?.(s);
    return s;
  }

  /** Sıradaki aile mührünü açar (toplam kazanç eşiği + toz bedeli); yeni aile ilk bırakmadan itibaren karışır. */
  muhurAc(aile: number): boolean {
    return this.album.muhurAc(aile, this.kasa.deger, this.kasa);
  }

  cilala(aile: number, kademe: number): boolean {
    if (!this.album.cilala(aile, kademe, this.kasa)) return false;
    this.etkileriUygula();
    return true;
  }

  /** Albüm sekmesinin verisi. */
  albumVerisi(): AlbumPanelVerisi {
    return albumPanelVerisi(this.album, this.kasa.deger, this.kasa.toz);
  }

  private ipucuVer(tur: IpucuTuru): void {
    if (this.album.ipucuIsaretle(tur)) this.olaylar.ipucu?.(tur);
  }

  // ---------- tahta (B05: yenileme sömürüsü) ----------
  /** Tahtadaki paraların yuvarlanmış anlık görüntüsü. Hız kaydedilmez: paralar yüklenince durgun başlar. */
  tahtaKaydi(): TahtaKaydi {
    const paralar: TahtaPara[] = [];
    for (const p of this.fizik.paralar.values()) {
      const t = p.govde.translation();
      const r = p.govde.rotation();
      paralar.push([
        yuvarla3(t.x), yuvarla3(t.y), yuvarla3(t.z),
        yuvarla3(r.x), yuvarla3(r.y), yuvarla3(r.z), yuvarla3(r.w),
        p.kademe, p.aile, p.deger, p.guc ?? '', p.birlesebilir ? 1 : 0,
      ]);
    }
    return { faz: yuvarla3(this.fizik.iticiFazi), paralar };
  }

  /**
   * Açılışta tahtayı kurar. Kayıtta tahta varsa itici fazı ve paralar aynen geri gelir (taze yığın kurulmaz, bedava
   * dökülme olmaz). Yalnızca kaydı olmayan yeni oyunda — ya da tahtasız eski (sürüm ≤2) kayıtta bir kez — başlangıç
   * yığını kurulur. Dönüş: tahta kayıttan geldiyse true.
   */
  tahtayiKur(k: Kayit | null): boolean {
    const t = k?.tahta;
    if (!t || !t.paralar.length || this.fizik.paraSayisi > 0) {
      this.oyun.baslangicDiz();
      this.oyun.isit(2.5);
      return false;
    }
    // İtici fazı: dünya henüz boşken itici hedef faza kadar ilerletilir (yalnızca okunabilir alan; boş dünyada ucuz).
    const fazAdimi = (2 * Math.PI * this.ayar.fizikAdimi) / this.fizik.iticiPeriyot;
    const fark = (t.faz - this.fizik.iticiFazi + 2 * Math.PI) % (2 * Math.PI);
    for (let i = Math.round(fark / fazAdimi); i > 0; i--) this.fizik.adim();
    this.fizik.carpmalar.length = 0;
    const gucler = new Set<string>(GLIFLER.guc.map((g) => g.id));
    const aileSayisi = Math.max(1, GLIFLER.aileler.length);
    const kademeSayisi = GLIFLER.kademeler.length;
    for (const [x, y, z, qx, qy, qz, qw, kademe, aile, deger, guc, birles] of t.paralar) {
      if (this.fizik.paraSayisi >= this.ayar.enFazlaEtkinCisim) break;
      const kd = Math.min(Math.max(kademe, 1), kademeSayisi);
      this.fizik.paraEkle(x, y, z, {
        donus: { x: qx, y: qy, z: qz, w: qw },
        aile: Math.min(aile, aileSayisi - 1),
        kademe: kd,
        olcek: this.oyun.kademe(kd).olcek,
        deger,
        guc: gucler.has(guc) ? (guc as GucTuru) : null,
        birlesebilir: birles === 1,
      });
    }
    return true;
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
      gorev: this.gorev.kayitKopya(),
      tahta: this.tahtaKaydi(),
      album: this.album.kayit(),
      patlama: { dolum: this.oyun.patlama.dolum },
    };
  }

  /** Kayıttan yükler ve çevrimdışı geçen süreyi uygular. */
  kayittanYukle(k: Kayit, simdi = Date.now()): CevrimdisiSonuc {
    this.kasa.yukle({ bakiye: k.bakiye, toplam: k.toplam, toz: k.toz, dokulen: k.dokulen });
    this.gorev.yukle(k.gorev);
    this.album.yukle(k.album);
    // Gösterge dolumu ve en iyi seri (en iyi seri görev istatistiğinde kalıcı: ist.enIyiSeri)
    this.oyun.patlama.dolum = Math.min(Math.max(0, Math.floor(k.patlama.dolum)), this.oyun.patlama.ayar.hedefPara - 1);
    this.oyun.seri.enIyi = Math.max(this.oyun.seri.enIyi, this.gorev.durum.ist.enIyiSeri);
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

