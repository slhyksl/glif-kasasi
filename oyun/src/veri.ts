// Ajan 04 — tasarım verisinin tek giriş noktası. Sayılar koda gömülmez; buradan okunur.
import cekirdekJson from '../../tasarim/cekirdek.json';
import m01Json from '../../tasarim/makineler/m01.json';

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

export interface MakineTanim {
  id: string;
  adAnahtari: string;
  tema: { govde: string; zemin: string; neon: string; ikincil: string; kasa: string };
  olcu: MakineOlcu;
  itici: { derinlik: number; yukseklik: number; merkezArkaZ: number; merkezOnZ: number };
  birakma: { xMin: number; xMax: number; z: number };
  kapilar: unknown[];
  mekanik: string | null;
  acilma: unknown;
}

export const CEKIRDEK: CekirdekAyar = cekirdekJson;
export const MAKINELER: MakineTanim[] = [m01Json as MakineTanim];
