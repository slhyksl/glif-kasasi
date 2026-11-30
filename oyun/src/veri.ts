// Ajan 04 — tasarım verisinin tek giriş noktası. Sayılar koda gömülmez; buradan okunur.
import cekirdekJson from '../../tasarim/cekirdek.json';
import m01Json from '../../tasarim/makineler/m01.json';
import gliflerJson from '../../tasarim/glifler.json';
import ekonomiJson from '../../tasarim/ekonomi/ekonomi.json';

export interface ParaAyar {
  yaricap: number;
  kalinlik: number;
  kenarYuvarlama: number;
  yogunluk: number;
  surtunme: number;
  sekme: number;
  dogrusalSonumleme: number;
  acisalSonumleme: number;
}

export interface HisAyar {
  agirCekimEsigi: number;
  agirCekimPenceresi: number;
  agirCekimOlcegi: number;
  agirCekimSuresi: number;
  sarsintiGucu: number;
  sesHizEsigi: number;
  sesHizTavani: number;
  titresimMs: number;
}

export interface CekirdekAyar {
  yerCekimi: number;
  fizikAdimi: number;
  enFazlaAltAdim: number;
  enFazlaEtkinCisim: number;
  /** Rapier çözücü yineleme sayısı (az = hızlı, çok = kararlı yığın). */
  cozucuYinelemesi: number;
  /** >0 ise yumuşak CCD öngörü mesafesi; 0 ise tam CCD. */
  yumusakCcd: number;
  para: ParaAyar;
  itici: { periyot: number };
  birakma: { yukseklik: number; beklemeSaniye: number; rastgeleEgim: number; rastgeleDerinlik: number };
  baslangicParaSayisi: number;
  his: HisAyar;
}

export interface MakineOlcu {
  genislik: number;
  zeminOnZ: number;
  zeminArkaZ: number;
  yanDuvarBitisZ: number;
  yanDuvarYukseklik: number;
  arkaDuvarZ: number;
  arkaDuvarAltY: number;
  arkaDuvarUstY: number;
}

export type KapiTuru = 'x2' | 'x3' | 'yukseltici';

export interface KapiTanim {
  id: string;
  tur: KapiTuru;
  y: number;
  genislik: number;
  merkezX: number;
  salinim: number;
  periyot: number;
  gerekenSeviye: number;
}

export interface MakineTanim {
  id: string;
  adAnahtari: string;
  tema: { govde: string; zemin: string; neon: string; ikincil: string; kasa: string };
  olcu: MakineOlcu;
  itici: { derinlik: number; yukseklik: number; merkezArkaZ: number; merkezOnZ: number };
  birakma: { xMin: number; xMax: number; z: number };
  kapilar: KapiTanim[];
  mekanik: string | null;
  acilma: unknown;
}

export interface KademeTanim {
  kademe: number;
  deger: number;
  olcek: number;
  metal: string;
  isima: string;
  tohumSirasi: number;
}

export type GucTuru = 'dalga' | 'patlama' | 'miknatis' | 'yagmur' | 'zaman';

export interface GlifVerisi {
  aileler: { id: number; adAnahtari: string; metal: string; isima: string; sesCarpani: number }[];
  kademeler: KademeTanim[];
  guc: { id: GucTuru; renk: string; deger: number; agirlik: number }[];
  gucAyar: {
    dalgaHizi: number;
    patlamaYaricapi: number;
    patlamaHizi: number;
    miknatisSuresi: number;
    miknatisIvmesi: number;
    yagmurAdet: number;
    zamanSuresi: number;
    zamanOlcegi: number;
  };
}

export type YukseltmeId = 'deger' | 'kapasite' | 'dolum' | 'kapi' | 'itici' | 'guc' | 'otomatik' | 'ogutucu';

export interface YukseltmeTanim {
  id: YukseltmeId;
  birim: 'kasa' | 'toz';
  taban: number;
  carpan: number;
  enFazla: number;
  etki: number;
}

export interface EkonomiVerisi {
  stok: { baslangicKapasite: number; dolumSaniye: number };
  gucSansi: number;
  otomatikAralikSaniye: number;
  cevrimdisi: { enFazlaSaat: number; kazancOrani: number; enFazlaKazancSaat: number };
  birlesme: { hizSiniri: number; temasPayi: number; enAzKademe: number };
  yukseltmeler: YukseltmeTanim[];
}

export const CEKIRDEK: CekirdekAyar = cekirdekJson;
export const GLIFLER: GlifVerisi = gliflerJson as GlifVerisi;
export const EKONOMI: EkonomiVerisi = ekonomiJson as EkonomiVerisi;
export const MAKINELER: MakineTanim[] = [m01Json as unknown as MakineTanim];
