// Ajan 12 — Kamera çerçeveleme çözücüsü (Ajan 32'nin ekran boyutu ölçütleriyle).
// Saf hesap: three.js'e ve DOM'a bağlı değil, birim testiyle sınanır.
import type { MakineTanim } from '../veri';
//
// Kamera yalnızca aşağı eğik bakar (sapma ve yuvarlanma yok), x = 0'da durur. Eğim ve görüş açısı sabitken
// bir noktanın ekranın bir kenarı içinde kalması kamera konumunda DOĞRUSAL bir eşitsizliktir. Bu yüzden
// "önemli noktaların hepsi güvenli alanda kalsın, makine olabildiğince büyük görünsün" sorusu kapalı biçimde çözülür:
//   a = kamera·ileri (ne kadar öne gelinebileceği), b = kamera·yukarı (dikey kaydırma).
// Yanlar a için bir üst sınır, üst/alt kenar ise b için bir aralık verir; a en büyük seçilir, b aralığın ortasına konur.

export interface Nokta3 {
  x: number;
  y: number;
  z: number;
}

/** Güvenli alan, NDC biriminde (-1..1). Üst/alt HUD şeritleri ve kenar payları çıkarılmış hâli. */
export interface GuvenliAlan {
  sol: number;
  sag: number;
  alt: number;
  ust: number;
}

/** Ekran payları, CSS pikseli. ust: üst HUD'un alt kenarı; alt: alt şeridin üst kenarından ekran altına uzaklık. */
export interface EkranPayi {
  ust: number;
  alt: number;
  yan: number;
}

export interface KameraCozumu {
  konum: Nokta3;
  ileri: Nokta3;
  yukari: Nokta3;
  /** Dikey görüş açısı, derece. */
  fov: number;
  oran: number;
  egim: number;
  /** Zorunlu noktalara göre makine boyutu oranı (1 = arka pano hiç hesaba katılmadı ya da bedavaya sığdı). */
  panoPayi: number;
}

export interface CerceveGirdisi {
  oran: number;
  alan: GuvenliAlan;
  zorunlu: Nokta3[];
  /** İsteğe bağlı noktalar (arka pano üstü): yer varsa tam, yoksa makineyi en çok `enCokKuculme` kadar küçülterek kısmen sığdırılır. */
  istege?: { noktalar: Nokta3[]; tabanY: number; enCokKuculme: number };
  /** Varsayılanlar: egim ve fov orana göre seçilir. */
  egim?: number;
  fov?: number;
}

const DERECE = Math.PI / 180;

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

/**
 * Eğim: dikeyde 0,85 rad, genişte 0,82 rad. Dar ekranda genişlik bağlayıcı olduğu için daha dik bakış
 * (0,95) makineyi küçültüyordu; 0,85'te oyun alanı ve paralar en büyük (Tur 3 düzeltmesi, 390x844 ölçümü).
 */
export function egimSec(oran: number): number {
  return lerp(0.85, 0.82, (oran - 0.6) / 0.6);
}

/**
 * Dikey görüş açısı: yatayda ~42°'den türetilir, 38°–60° arasında tutulur. Dar ekranda 76°'lik geniş açı arka panoyu
 * yakınlaştırıp ön tarafı küçültüyordu; 60° üstü paraları küçültür (390x844'te 60°: ön sıra para ~54 px).
 */
export function fovSec(oran: number): number {
  const yatayYarim = Math.tan(21 * DERECE);
  const dikey = 2 * Math.atan(yatayYarim / Math.max(0.05, oran)) / DERECE;
  return Math.min(60, Math.max(38, dikey));
}

/**
 * Arka pano için makinenin en çok ne kadar küçülebileceği. Dikey ekranda (telefon, dikey tablet) hiç: pano yalnızca
 * oyun alanını küçültmeden sığıyorsa görünür, yoksa üstü kırpılır. Yatay ekranda en çok %10.
 */
export function panoKuculmeSec(oran: number): number {
  return oran < 1 ? 0 : 0.1;
}

/** Piksel paylarından NDC güvenli alanı. Çok küçük ekranda bile alanın en az yarısı makineye kalır. */
export function guvenliAlanHesapla(genislik: number, yukseklik: number, pay: EkranPayi): GuvenliAlan {
  const G = Math.max(1, genislik);
  const Y = Math.max(1, yukseklik);
  const ustPx = Math.min(pay.ust, Y * 0.25);
  const altPx = Math.min(pay.alt, Y * 0.25);
  const yanPx = Math.min(pay.yan, G * 0.1);
  return { sol: -1 + (2 * yanPx) / G, sag: 1 - (2 * yanPx) / G, alt: -1 + (2 * altPx) / Y, ust: 1 - (2 * ustPx) / Y };
}

interface IcCozum {
  a: number;
  b: number;
}

function eksenler(egim: number) {
  const s = Math.sin(egim);
  const c = Math.cos(egim);
  // ileri: aşağı ve -z yönüne; yukarı: ekranın yukarısı; sağ: +x
  return { ileri: { x: 0, y: -s, z: -c }, yukari: { x: 0, y: c, z: -s } };
}

const nokta = (p: Nokta3, e: Nokta3) => p.x * e.x + p.y * e.y + p.z * e.z;

function coz(noktalar: Nokta3[], egim: number, tx: number, ty: number, alan: GuvenliAlan): IcCozum {
  const { ileri: f, yukari: u } = eksenler(egim);
  const yanSinir = Math.max(1e-3, Math.min(alan.sag, -alan.sol));
  let aYatay = Infinity;
  let Lc = -Infinity;
  let Uc = Infinity;
  for (const p of noktalar) {
    const pf = nokta(p, f);
    const pu = nokta(p, u);
    aYatay = Math.min(aYatay, pf - Math.abs(p.x) / (yanSinir * tx));
    Lc = Math.max(Lc, pu - alan.ust * ty * pf);
    Uc = Math.min(Uc, pu - alan.alt * ty * pf);
  }
  const aDikey = (Uc - Lc) / ((alan.ust - alan.alt) * ty);
  const a = Math.min(aYatay, aDikey);
  const bAlt = Lc + alan.ust * ty * a;
  const bUst = Uc + alan.alt * ty * a;
  return { a, b: (bAlt + bUst) / 2 };
}

/** Noktaların merkezine uzaklık: makinenin ekrandaki boyu bununla ters orantılı. */
function merkezUzakligi(noktalar: Nokta3[], egim: number, a: number): number {
  const { ileri: f } = eksenler(egim);
  let t = 0;
  for (const p of noktalar) t += nokta(p, f);
  return t / noktalar.length - a;
}

export function cerceveCoz(g: CerceveGirdisi): KameraCozumu {
  const egim = g.egim ?? egimSec(g.oran);
  const fov = g.fov ?? fovSec(g.oran);
  const ty = Math.tan((fov * DERECE) / 2);
  const tx = ty * g.oran;
  let cozum = coz(g.zorunlu, egim, tx, ty, g.alan);
  let panoPayi = 1;
  if (g.istege && g.istege.noktalar.length) {
    const ist = g.istege;
    const tabanUzak = merkezUzakligi(g.zorunlu, egim, cozum.a);
    const dene = (k: number) => {
      const ekli = g.zorunlu.concat(ist.noktalar.map((p) => ({ x: p.x, y: lerp(ist.tabanY, p.y, k), z: p.z })));
      const c = coz(ekli, egim, tx, ty, g.alan);
      return { c, kucuk: tabanUzak / merkezUzakligi(g.zorunlu, egim, c.a) };
    };
    const tam = dene(1);
    if (tam.kucuk >= 1 - ist.enCokKuculme) {
      cozum = tam.c;
      panoPayi = 1;
    } else {
      // Pano yüksekliğini ikili aramayla küçült: makine en çok `enCokKuculme` kadar küçülsün
      let lo = 0;
      let hi = 1;
      let iyi = cozum;
      for (let i = 0; i < 18; i++) {
        const m = (lo + hi) / 2;
        const d = dene(m);
        if (d.kucuk >= 1 - ist.enCokKuculme) {
          lo = m;
          iyi = d.c;
        } else hi = m;
      }
      cozum = iyi;
      panoPayi = lo;
    }
  }
  const { ileri, yukari } = eksenler(egim);
  const konum = { x: 0, y: cozum.a * ileri.y + cozum.b * yukari.y, z: cozum.a * ileri.z + cozum.b * yukari.z };
  return { konum, ileri, yukari, fov, oran: g.oran, egim, panoPayi };
}

/** Dünya noktasının NDC izdüşümü (kamera ile aynı model; test ve doğrulama için). */
export function izdusum(k: KameraCozumu, p: Nokta3): { x: number; y: number; derinlik: number } {
  const ty = Math.tan((k.fov * DERECE) / 2);
  const tx = ty * k.oran;
  const q = { x: p.x - k.konum.x, y: p.y - k.konum.y, z: p.z - k.konum.z };
  const d = nokta(q, k.ileri);
  return { x: q.x / (d * tx), y: nokta(q, k.yukari) / (d * ty), derinlik: d };
}

/**
 * Dokunma (NDC) → bırakma x'i. Para z = `duzlemZ` düşey düzleminde, yAlt..yUst arasında düşer. Işın bu düzlemi
 * düşme yolunun üstünde/altında keserse y en yakın uca kısılır; böylece paranın ekrandaki düşme çizgisi her zaman
 * parmağın x'inden geçer (yolun dışına dokunulduğunda yolun o ucunda).
 */
export function dokunmaDunyaX(k: KameraCozumu, ndcX: number, ndcY: number, duzlemZ: number, yAlt: number, yUst: number): number {
  const ty = Math.tan((k.fov * DERECE) / 2);
  const tx = ty * k.oran;
  const f = k.ileri;
  const u = k.yukari;
  // ışın yönü (ileri bileşeni 1): ileri + ndcY·ty·yukarı + ndcX·tx·sağ
  const yonY = f.y + ndcY * ty * u.y;
  const yonZ = f.z + ndcY * ty * u.z;
  let y = yAlt;
  if (yonZ < -1e-6) {
    const t = (duzlemZ - k.konum.z) / yonZ;
    if (t > 0) y = k.konum.y + t * yonY;
  }
  y = Math.min(yUst, Math.max(yAlt, y));
  const d = nokta({ x: 0, y: y - k.konum.y, z: duzlemZ - k.konum.z }, f);
  return k.konum.x + ndcX * tx * d;
}

/** Kasa teknesinin ön dudağı (makineGorunum.ts ile aynı ölçü: tOn = zeminOnZ + 2.1, dudak üstü y = -1.15, kalınlık 0.15). */
const KASA_DUDAK_Y = -1.15;
const KASA_DUDAK_ONZ = 2.25;
/** En uçtaki bırakmada paranın merkezinden bu kadar ötesi görünür kalır (paranın dış kenarı biraz kırpılabilir). */
const BIRAKMA_YAN_PAY = 0.25;
/** Raf ön kenarının yanlarda kırpılabilecek payı (yan duvar dibi). */
const ON_KENAR_KIRPMA = 0.2;

export interface MakineOlculeri {
  genislik: number;
  zeminOnZ: number;
  yanDuvarYukseklik: number;
  arkaDuvarZ: number;
  arkaDuvarUstY: number;
  birakmaZ: number;
  birakmaXMin: number;
  birakmaXMax: number;
  birakmaY: number;
  paraYaricap: number;
  kapilar: { y: number; merkezX: number; salinim: number; genislik: number }[];
}

/** Makine tanımından (tasarim/makineler/*.json) ve çekirdek ayardan çerçeve ölçüleri. */
export function makineOlculeri(m: MakineTanim, birakmaY: number, paraYaricap: number): MakineOlculeri {
  return {
    genislik: m.olcu.genislik,
    zeminOnZ: m.olcu.zeminOnZ,
    yanDuvarYukseklik: m.olcu.yanDuvarYukseklik,
    arkaDuvarZ: m.olcu.arkaDuvarZ,
    arkaDuvarUstY: m.olcu.arkaDuvarUstY,
    birakmaZ: m.birakma.z,
    birakmaXMin: m.birakma.xMin,
    birakmaXMax: m.birakma.xMax,
    birakmaY,
    paraYaricap,
    kapilar: m.kapilar,
  };
}

/**
 * Makinenin oynanan bölümünün çerçeveye girmesi gereken noktaları.
 * Dikeyde: bırakma halkasının üstü (para yarıçapıyla), kapı etiketleri, kasa ağzının ön dudağı.
 * Yatayda (x ≠ 0 olanlar): bırakma çizgisi (uçtaki paranın merkezi + pay), kapıların salınım yolu, raf ön kenarı.
 * Dar ekranda genişlik bağlayıcı olduğundan yan duvarların üstü, kapı çerçevelerinin dış ucu ve kasa teknesinin
 * yan duvarları yatayda zorunlu değil (kırpılabilir); x = 0 noktaları yalnızca dikey sınır koyar.
 * İsteğe bağlı: arka pano üst kenarı.
 */
export function makineNoktalari(m: MakineOlculeri): { zorunlu: Nokta3[]; istege: Nokta3[]; tabanY: number } {
  const W2 = m.genislik / 2;
  const bx = Math.max(Math.abs(m.birakmaXMin), Math.abs(m.birakmaXMax)) + BIRAKMA_YAN_PAY;
  const ustY = m.birakmaY + m.paraYaricap;
  const zorunlu: Nokta3[] = [];
  const ikiYan = (x: number, y: number, z: number) => zorunlu.push({ x: -x, y, z }, { x, y, z });
  // bırakma halkasının üstü (rastgele derinlik payıyla biraz geriden ve önden) ve çizginin iki ucu
  zorunlu.push({ x: 0, y: ustY, z: m.birakmaZ - 0.3 }, { x: 0, y: ustY, z: m.birakmaZ + 0.3 });
  ikiYan(bx, m.birakmaY, m.birakmaZ);
  // kapılar: salınım yolu (merkez) yatayda, etiket dikeyde
  for (const k of m.kapilar) {
    ikiYan(Math.abs(k.merkezX) + k.salinim, k.y, m.birakmaZ);
    zorunlu.push({ x: 0, y: k.y + 0.95, z: m.birakmaZ });
  }
  // itici rafın ön kenarı (paraların döküldüğü yer)
  ikiYan(W2 - ON_KENAR_KIRPMA, 0, m.zeminOnZ);
  // kasa ağzı: ön dudak alt şeridin üstünde kalsın
  zorunlu.push({ x: 0, y: KASA_DUDAK_Y, z: m.zeminOnZ + KASA_DUDAK_ONZ });
  const istege = [-1, 1].map((s) => ({ x: s * W2, y: m.arkaDuvarUstY, z: m.arkaDuvarZ }));
  return { zorunlu, istege, tabanY: ustY };
}
