// Ajan 25 — Makine ve Ortam Sanatçısı. Makinenin görünen gövdesini fizik ölçüleriyle birebir kurar.
// Eklenen her şey yalnızca görseldir (fizik/dunya.ts'e dokunmaz) ve oyun alanını, kapıları, paraları örtmez.
// Zenginlik ışıkla değil biçim, desen, malzeme ve hareketle verilir; parlak (emissive) yüzeyler ince ve loştur.
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Vector3,
  BoxGeometry,
  type Texture,
} from 'three';
import type { MakineTanim } from '../../oyun/src/veri';
import {
  baslikDokusu,
  camYansimaDokusu,
  cerceveMetalDokusu,
  hazneCamDokusu,
  hazneDudakDokusu,
  hazneIcDokusu,
  iticiOnDokusu,
  kadranDokusu,
  lekeDokusu,
  nisArkaDokusu,
  onTezgahDokusu,
  tohumlu,
  yanDuvarDokusu,
  zeminDokusu,
} from './dokular';
import { KovalayanIsiklar, Percinler, Profiller } from './susler';
import { ParaYigini } from './yigin';
import { ortamKur } from './ortam';
import { GlifGostergesi } from './gosterge';
import { PATLAMA } from '../../oyun/src/oynanis/patlama';

export interface MakineGorunumu {
  grup: Group;
  itici: Group;
  /**
   * Kasa ağzındaki ışığın gücünü kısa süre artırmak için (0..1).
   * ≥0.3: yığından birkaç küçük para sıçrar; ≥0.95 (büyük dökülme): kovalayan ışıklar altına döner,
   * yığından para fıskiyesi ve yüzeyde halka dalgası.
   */
  kasaIsigi(guc: number): void;
  /** Ajan 13 — Glif Patlaması göstergesi: oran 0..1 (doluluk ya da patlamada kalan süre), etkin: patlama sürüyor. */
  gostergeAyarla(oran: number, etkin: boolean): void;
  /** Gösterge doldu: çentik halkası dışa açılır, ince halka dalgası yayılır. */
  gostergePatla(): void;
  /** Göstergenin merkezi ve yarıçapı (dünya), efektler için. */
  readonly gostergeMerkez: Vector3;
  readonly gostergeYaricap: number;
  guncelle(dt: number): void;
}

/** Döndürülüp taşınmış düzlem geometrisi (birleştirme için). */
function duzlem(g: number, y: number, mat: Matrix4): PlaneGeometry {
  const p = new PlaneGeometry(g, y);
  p.applyMatrix4(mat);
  return p;
}

export function makineGorunumuKur(m: MakineTanim): MakineGorunumu {
  const o = m.olcu;
  const t = m.tema;
  const W = o.genislik;
  const grup = new Group();
  const neon = new Color(t.neon);
  const ikincil = new Color(t.ikincil);
  const kasaRengi = new Color(t.kasa);
  const odaZeminY = -7;

  // ------------------------------------------------------------ malzemeler
  const metal = new MeshStandardMaterial({ color: t.govde, metalness: 0.7, roughness: 0.45 });
  const karanlik = new MeshStandardMaterial({ color: '#05060b', metalness: 0.3, roughness: 0.8 });
  const zeminMalz = new MeshStandardMaterial({ color: '#ffffff', map: zeminDokusu(t), metalness: 0.55, roughness: 0.38 });
  const cerceveMalz = new MeshStandardMaterial({ color: '#ffffff', map: cerceveMetalDokusu(), metalness: 0.6, roughness: 0.5 });
  const profilMalz = new MeshStandardMaterial({ color: '#262c46', metalness: 0.95, roughness: 0.3, envMapIntensity: 0.8 });
  const percinMalz = new MeshStandardMaterial({ color: '#2c3149', metalness: 0.9, roughness: 0.35, envMapIntensity: 0.7 });
  const neonMalz = (c: Color, guc = 1.1) => new MeshStandardMaterial({ color: '#000000', emissive: c, emissiveIntensity: guc });
  const desenMalz = (d: { renk: Texture; isima: Texture }, isimaGucu: number, metalik = 0.6, puruz = 0.5) =>
    new MeshStandardMaterial({ color: '#ffffff', map: d.renk, emissive: '#ffffff', emissiveMap: d.isima, emissiveIntensity: isimaGucu, metalness: metalik, roughness: puruz });

  const percinler = new Percinler();
  const profiller = new Profiller();
  const cerceveParcalari = new Profiller();
  const govdeParcalari = new Profiller();
  // Hareket azaltma: ışıklar akmaz, kadran ve toz çok yavaş, yığından para sıçramaz
  const hareketAz = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const hiz = hareketAz ? 0.15 : 1;
  const isiklar = new KovalayanIsiklar(t.kasa, hareketAz);
  const yigin = new ParaYigini(0.55, 0.15);
  const r = tohumlu(83);
  const yukari = new Vector3(0, 1, 0);
  const one = new Vector3(0, 0, 1);

  const derinlik = o.zeminOnZ - o.zeminArkaZ;

  // ------------------------------------------------------------ oyun alanı zemini
  const zemin = new Mesh(new BoxGeometry(W, 1, derinlik), zeminMalz);
  zemin.position.set(0, -0.5, o.zeminArkaZ + derinlik / 2);
  zemin.receiveShadow = true;
  grup.add(zemin);
  // Ön kenar altın şeridi (kasa ağzı)
  const onSerit = new Mesh(new BoxGeometry(W + 0.2, 0.06, 0.06), neonMalz(kasaRengi, 1.2));
  onSerit.position.set(0, -0.03, o.zeminOnZ + 0.03);
  grup.add(onSerit);
  // Zeminin ön yüzü: hazne ağzı plakası (glif dizili)
  const agizPlaka = new Mesh(new PlaneGeometry(W, 0.94), desenMalz(hazneDudakDokusu(t), 0.6, 0.6, 0.5));
  agizPlaka.position.set(0, -0.53, o.zeminOnZ + 0.002);
  grup.add(agizPlaka);

  // ------------------------------------------------------------ yan duvarlar
  const yanDerinlik = o.yanDuvarBitisZ - o.zeminArkaZ;
  const yanOrtaZ = o.zeminArkaZ + yanDerinlik / 2;
  const cam = new MeshBasicMaterial({ color: neon, transparent: true, opacity: 0.015, side: DoubleSide, depthWrite: false });
  const icYuzler = new Profiller();
  const metalParcalar = new Profiller();
  const yanSeritler = new Profiller();
  const oluklar = new Profiller();
  const camlar = new Profiller();
  for (const isaret of [-1, 1]) {
    metalParcalar.kutu(0.2, o.yanDuvarYukseklik, yanDerinlik, isaret * (W / 2 + 0.1), o.yanDuvarYukseklik / 2, yanOrtaZ);
    // iç yüz deseni (iki duvarınki tek geometride)
    const mat = new Matrix4().makeRotationY(-isaret * (Math.PI / 2));
    mat.setPosition(isaret * (W / 2 - 0.003), o.yanDuvarYukseklik / 2, yanOrtaZ);
    icYuzler.geometri(duzlem(yanDerinlik, o.yanDuvarYukseklik, mat));
    yanSeritler.kutu(0.06, 0.06, yanDerinlik, isaret * (W / 2 + 0.03), o.yanDuvarYukseklik, yanOrtaZ);
    // üst dış kenar profili + kovalayan ışıklar
    profiller.cubukZ(yanDerinlik, 0.045, isaret * (W / 2 + 0.2), o.yanDuvarYukseklik - 0.02, yanOrtaZ);
    isiklar.yolEkle(
      new Vector3(isaret * (W / 2 + 0.13), o.yanDuvarYukseklik + 0.03, o.zeminArkaZ + 0.4),
      new Vector3(isaret * (W / 2 + 0.13), o.yanDuvarYukseklik + 0.03, o.yanDuvarBitisZ - 0.15),
      12,
      t.neon,
      0.32,
      1.5,
    );
    // iç yüzde iki perçin sırası
    const nx = new Vector3(-isaret, 0, 0);
    const px = isaret * (W / 2 - 0.004);
    percinler.sira(new Vector3(px, o.yanDuvarYukseklik - 0.22, o.zeminArkaZ + 0.25), new Vector3(px, o.yanDuvarYukseklik - 0.22, o.yanDuvarBitisZ - 0.25), 12, nx, 0.9);
    // ön uçta dikey profil (duvarın bittiği köşe)
    profiller.cubukY(o.yanDuvarYukseklik, 0.06, isaret * (W / 2 + 0.1), o.yanDuvarYukseklik / 2, o.yanDuvarBitisZ);
    const camY = o.arkaDuvarUstY - o.yanDuvarYukseklik;
    camlar.geometri(duzlem(yanDerinlik, camY, new Matrix4().makeRotationY(Math.PI / 2).setPosition(isaret * (W / 2 + 0.05), o.yanDuvarYukseklik + camY / 2, yanOrtaZ)));
    // Öğütücü ağzı: yan açıklığın altında mor ışıklı oluk
    const olukUzunluk = o.zeminOnZ - o.yanDuvarBitisZ;
    oluklar.kutu(0.5, 0.08, olukUzunluk, isaret * (W / 2 + 0.45), -1.2, o.yanDuvarBitisZ + olukUzunluk / 2);
  }
  grup.add(icYuzler.kur(desenMalz(yanDuvarDokusu(t), 0.4, 0.6, 0.5)));
  grup.add(yanSeritler.kur(neonMalz(neon)));
  grup.add(oluklar.kur(neonMalz(ikincil, 0.8)));
  grup.add(camlar.kur(cam));

  // ------------------------------------------------------------ arka pano: çerçeve + derin vitrin (niş)
  const altY = o.arkaDuvarAltY;
  const ustY = o.arkaDuvarUstY;
  const arkaZ = o.arkaDuvarZ;
  const nisAlt = altY + 0.84;
  const nisUst = ustY - 2.0;
  const nisYarim = W / 2 - 0.6;
  const nisDerin = 2.8;
  const kutuDerin = nisDerin + 0.2;
  const kutuZ = arkaZ - kutuDerin / 2;
  const nisOrtaY = (nisAlt + nisUst) / 2;
  // tekme plakası (paraların dayandığı alt bölüm), iki dikme, başlık
  cerceveParcalari.kutu(2 * nisYarim, nisAlt - altY, kutuDerin, 0, (altY + nisAlt) / 2, kutuZ);
  const dikmeG = W / 2 + 0.2 - nisYarim;
  for (const isaret of [-1, 1]) cerceveParcalari.kutu(dikmeG, ustY - altY, kutuDerin, isaret * (nisYarim + dikmeG / 2), (altY + ustY) / 2, kutuZ);
  cerceveParcalari.kutu(2 * nisYarim, ustY - nisUst, kutuDerin, 0, (nisUst + ustY) / 2, kutuZ);
  grup.add(cerceveParcalari.kur(cerceveMalz));
  // başlık şeridi (yazı/marka yok, glif deseni)
  const baslik = new Mesh(new PlaneGeometry(2 * nisYarim, ustY - nisUst), desenMalz(baslikDokusu(t), 0.55, 0.6, 0.45));
  baslik.position.set(0, (nisUst + ustY) / 2, arkaZ + 0.003);
  grup.add(baslik);
  // vitrinin arka duvarı (ışıksız, koyu) ve önünde SABİT kasa kadranı + Glif Patlaması göstergesi (Ajan 13)
  const nisArka = new Mesh(new PlaneGeometry(2 * nisYarim, nisUst - nisAlt), new MeshBasicMaterial({ map: nisArkaDokusu(t) }));
  nisArka.position.set(0, nisOrtaY, arkaZ - nisDerin);
  grup.add(nisArka);
  const kadranY = nisAlt + (nisUst - nisAlt) * 0.45;
  const kadranR = Math.min(nisYarim * 0.68, (nisUst - nisAlt) * 0.42);
  const disKadranMalz = new MeshBasicMaterial({ map: kadranDokusu(t, 'dis'), transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false });
  const disKadran = new Mesh(new PlaneGeometry(kadranR * 2, kadranR * 2), disKadranMalz);
  disKadran.position.set(0, kadranY, arkaZ - nisDerin + 0.03);
  grup.add(disKadran);
  const icKadranMalz = new MeshBasicMaterial({ map: kadranDokusu(t, 'ic'), transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false });
  const icKadran = new Mesh(new PlaneGeometry(kadranR * 1.05, kadranR * 1.05), icKadranMalz);
  icKadran.position.set(0, kadranY, arkaZ - nisDerin + 0.05);
  grup.add(icKadran);
  const gosterge = new GlifGostergesi(kadranR, PATLAMA.centik, { bos: '#5a6890', dolu: t.neon, patlama: t.kasa }, hiz);
  gosterge.mesh.position.set(0, kadranY, arkaZ - nisDerin + 0.04);
  grup.add(gosterge.mesh);
  const gostergeMerkez = new Vector3(0, kadranY, arkaZ - nisDerin + 0.1);
  let gostergeOran = 0;
  let gostergeEtkin = false;
  let gostergeVurus = 0;
  // vitrin camı: çok hafif yansıma çizgileri
  const camOn = new Mesh(
    new PlaneGeometry(2 * nisYarim, nisUst - nisAlt),
    new MeshBasicMaterial({ map: camYansimaDokusu(), color: '#9ec8ff', transparent: true, opacity: 0.05, blending: AdditiveBlending, depthWrite: false }),
  );
  camOn.position.set(0, nisOrtaY, arkaZ + 0.01);
  grup.add(camOn);
  // pencere kenar profilleri
  profiller.cubukX(2 * nisYarim + 0.1, 0.06, 0, nisAlt, arkaZ + 0.02);
  profiller.cubukX(2 * nisYarim + 0.1, 0.05, 0, nisUst, arkaZ + 0.02);
  for (const isaret of [-1, 1]) profiller.cubukY(nisUst - nisAlt, 0.05, isaret * nisYarim, nisOrtaY, arkaZ + 0.02);
  // çerçeve perçinleri
  for (const isaret of [-1, 1]) {
    percinler.sira(new Vector3(isaret * (nisYarim + 0.16), altY + 0.25, arkaZ + 0.005), new Vector3(isaret * (nisYarim + 0.16), ustY - 0.2, arkaZ + 0.005), 10, one, 0.9);
    percinler.sira(new Vector3(isaret * (W / 2 + 0.02), altY + 0.25, arkaZ + 0.005), new Vector3(isaret * (W / 2 + 0.02), ustY - 0.2, arkaZ + 0.005), 10, one, 0.9);
  }
  percinler.sira(new Vector3(-nisYarim + 0.3, (altY + nisAlt) / 2, arkaZ + 0.005), new Vector3(nisYarim - 0.3, (altY + nisAlt) / 2, arkaZ + 0.005), 11, one, 0.9);
  // kovalayan ışıklar: başlığın altı ve iki dikme
  isiklar.yolEkle(new Vector3(-nisYarim + 0.15, nisUst - 0.13, arkaZ + 0.08), new Vector3(nisYarim - 0.15, nisUst - 0.13, arkaZ + 0.08), 15, t.ikincil, 0.28, 2);
  for (const isaret of [-1, 1])
    isiklar.yolEkle(
      new Vector3(isaret * (nisYarim + dikmeG * 0.55), nisAlt + 0.1, arkaZ + 0.06),
      new Vector3(isaret * (nisYarim + dikmeG * 0.55), nisUst + 1.4, arkaZ + 0.06),
      11,
      t.neon,
      0.3,
      1.5,
    );
  // Arka alt neon şerit (iticinin üstü)
  const arkaAltSerit = new Mesh(new BoxGeometry(W + 0.4, 0.05, 0.05), neonMalz(ikincil, 1.1));
  arkaAltSerit.position.set(0, altY + 0.02, arkaZ + 0.02);
  grup.add(arkaAltSerit);
  // vitrin tabanında, iki yanda para kuleleri (kasa dairesi izlenimi; yalnızca süs, loş, ortayı kapılar için boş bırakır)
  const kuleler: [number, number, number][] = [
    [-2.75, arkaZ - nisDerin + 0.75, 6],
    [-2.0, arkaZ - nisDerin + 1.1, 3],
    [-2.8, arkaZ - 1.5, 2],
    [2.7, arkaZ - nisDerin + 0.8, 7],
    [1.95, arkaZ - nisDerin + 1.15, 4],
    [2.75, arkaZ - 1.45, 2],
  ];
  for (const [x, z, n] of kuleler)
    for (let k = 0; k < n; k++) yigin.sabit(x + (r() - 0.5) * 0.05, nisAlt + 0.06 + k * 0.125, z + (r() - 0.5) * 0.05, 0, r() * 6.28, 0, 0.8, 0.5);
  for (const x of [-1.2, 1.1]) yigin.sabit(x, nisAlt + 0.06, arkaZ - nisDerin + 0.6, 0, r() * 6.28, 0, 0.8, 0.45);
  // vitrinin dibinde çok hafif mor sis
  const sis = new Mesh(
    new PlaneGeometry(2 * nisYarim, 2.2),
    new MeshBasicMaterial({ map: lekeDokusu('rgba(176,77,255,1)'), transparent: true, opacity: 0.07, blending: AdditiveBlending, depthWrite: false }),
  );
  sis.position.set(0, nisAlt + 0.5, arkaZ - nisDerin * 0.55);
  grup.add(sis);

  // ------------------------------------------------------------ itici raf
  const itici = new Group();
  const it = m.itici;
  const iticiGovde = new Mesh(new BoxGeometry(W - 0.04, it.yukseklik, it.derinlik), new MeshStandardMaterial({ color: '#1a2140', metalness: 0.75, roughness: 0.32 }));
  iticiGovde.castShadow = false;
  iticiGovde.receiveShadow = true;
  itici.add(iticiGovde);
  const iticiOn = new Mesh(new PlaneGeometry(W - 0.04, it.yukseklik), desenMalz(iticiOnDokusu(t), 0.5, 0.75, 0.32));
  iticiOn.position.set(0, 0, it.derinlik / 2 + 0.002);
  itici.add(iticiOn);
  const iticiSerit = new Mesh(new BoxGeometry(W - 0.1, 0.05, 0.05), neonMalz(neon, 1.2));
  iticiSerit.position.set(0, it.yukseklik / 2 - 0.03, it.derinlik / 2 + 0.01);
  itici.add(iticiSerit);
  const iticiAltSerit = new Mesh(new BoxGeometry(W - 0.1, 0.04, 0.04), neonMalz(neon, 0.5));
  iticiAltSerit.position.set(0, -it.yukseklik / 2 + 0.06, it.derinlik / 2 + 0.01);
  itici.add(iticiAltSerit);
  itici.position.set(0, it.yukseklik / 2, it.merkezArkaZ);
  grup.add(itici);

  // ------------------------------------------------------------ kasa haznesi (ön kenarın altında toplama teknesi)
  const tArka = o.zeminOnZ - 0.2;
  const tOn = o.zeminOnZ + 2.1;
  const tTaban = -1.95;
  const dudakUst = -1.15;
  const tezgahY = -1.25;
  const tezgahDerin = 2.75;
  const tOrtaZ = (tArka + tOn) / 2;
  // gövde blokları: alt dolap (oda zeminine kadar), tekne gövdesi, ön tezgâh gövdesi
  govdeParcalari.kutu(W + 0.6, -1.0 - odaZeminY, derinlik, 0, (odaZeminY - 1.0) / 2, o.zeminArkaZ + derinlik / 2 - 0.2);
  govdeParcalari.kutu(W + 0.6, tTaban - 0.02 - odaZeminY, tOn - tArka + 0.2, 0, (odaZeminY + tTaban - 0.02) / 2, tOrtaZ + 0.05);
  govdeParcalari.kutu(W + 1.2, tezgahY - odaZeminY, tezgahDerin, 0, (odaZeminY + tezgahY) / 2, tOn + 0.15 + tezgahDerin / 2);
  grup.add(govdeParcalari.kur(karanlik));
  // tekne tabanı
  const tabanMalz = new MeshStandardMaterial({ color: '#ffffff', map: hazneIcDokusu(t), metalness: 0.5, roughness: 0.7 });
  const tTabanMesh = new Mesh(new PlaneGeometry(W + 0.4, tOn - tArka), tabanMalz);
  tTabanMesh.rotation.x = -Math.PI / 2;
  tTabanMesh.position.set(0, tTaban, tOrtaZ);
  grup.add(tTabanMesh);
  // tekne yan duvarları + ön dudak (koyu metal)
  for (const isaret of [-1, 1]) metalParcalar.kutu(0.2, dudakUst - tTaban, tOn - tArka, isaret * (W / 2 + 0.2), (tTaban + dudakUst) / 2, tOrtaZ);
  metalParcalar.kutu(W + 0.6, dudakUst - tTaban, 0.15, 0, (tTaban + dudakUst) / 2, tOn + 0.075);
  grup.add(metalParcalar.kur(metal));
  // dudak üstü yuvarlak profil + iç kenarda loş altın şerit
  profiller.cubukX(W + 0.6, 0.075, 0, dudakUst, tOn + 0.075);
  const kasaSerit = new Mesh(new BoxGeometry(W + 0.3, 0.04, 0.04), neonMalz(kasaRengi, 0.9));
  kasaSerit.position.set(0, dudakUst - 0.06, tOn - 0.03);
  grup.add(kasaSerit);
  // tekne yan duvarı perçinleri
  for (const isaret of [-1, 1]) percinler.sira(new Vector3(isaret * (W / 2 + 0.2), dudakUst + 0.01, tArka + 0.25), new Vector3(isaret * (W / 2 + 0.2), dudakUst + 0.01, tOn - 0.2), 4, yukari, 0.9);
  // Hazne iki bölümdür: arkada paraların düştüğü açık, karanlık ağız; önünde koyu-soğuk cam altındaki loş süs yığını.
  // Böylece yığın oyun alanının devamı (taşan paralar) gibi değil, camın arkasındaki hazine gibi okunur.
  const camArka = o.zeminOnZ + 0.85;
  const camY = dudakUst - 0.07;
  const soguk = new Color(0.38, 0.5, 0.8);
  const y0 = tTaban + 0.045;
  // cam altındaki yığın: küçük (0.6), alçak, çoğu tek kat
  for (let k = 0; k < 30; k++) {
    const x = -W / 2 + 0.4 + ((k + r() * 0.8) / 30) * (W - 0.8);
    yigin.sabit(x, y0 + r() * 0.02, camArka + 0.2 + r() * (tOn - camArka - 0.4), (r() - 0.5) * 0.2, r() * 6.28, (r() - 0.5) * 0.2, 0.6, soguk.clone().multiplyScalar(0.85 + r() * 0.3));
  }
  for (let k = 0; k < 12; k++) {
    const x = -W / 2 + 0.7 + ((k + r()) / 12) * (W - 1.4);
    yigin.sabit(x, y0 + 0.09, camArka + 0.25 + r() * 0.6, (r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4, 0.6, soguk);
  }
  // açık ağzın dibinde birkaç para (karanlıkta)
  for (let k = 0; k < 12; k++) {
    const x = -W / 2 + 0.5 + ((k + r()) / 12) * (W - 1.0);
    yigin.sabit(x, y0 + r() * 0.03, tArka + 0.3 + r() * (camArka - tArka - 0.5), (r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4, 0.6, soguk.clone().multiplyScalar(0.7));
  }
  // ağız: üstte koyu gölge düzlemi (düşen para dibe yaklaşırken kararır)
  const golge = new Mesh(
    new PlaneGeometry(W + 0.4, camArka - tArka),
    new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.6, depthWrite: false }),
  );
  golge.rotation.x = -Math.PI / 2;
  golge.position.set(0, -1.42, (tArka + camArka) / 2);
  grup.add(golge);
  // cam: koyu-soğuk, yarı saydam; arka kenarında krom çerçeve (oyun alanından net ayrım)
  const hazneCam = new Mesh(
    new PlaneGeometry(W + 0.4, tOn - camArka),
    new MeshBasicMaterial({ map: hazneCamDokusu(t), transparent: true, depthWrite: false }),
  );
  hazneCam.rotation.x = -Math.PI / 2;
  hazneCam.position.set(0, camY, (camArka + tOn) / 2);
  hazneCam.renderOrder = 1;
  grup.add(hazneCam);
  profiller.cubukX(W + 0.4, 0.065, 0, camY + 0.01, camArka);
  for (const isaret of [-1, 1]) profiller.cubukZ(tOn - camArka, 0.04, isaret * (W / 2 + 0.12), camY + 0.01, (camArka + tOn) / 2);
  percinler.sira(new Vector3(-W / 2 + 0.3, camY + 0.07, camArka), new Vector3(W / 2 - 0.3, camY + 0.07, camArka), 9, yukari, 0.8);
  // ağız parıltısı (dökülmede kısa süre artar) ve büyük dökülmede cam üstünde genişleyen halka
  const agizMalz = new MeshBasicMaterial({ map: lekeDokusu('rgba(255,207,90,1)'), transparent: true, opacity: 0.03, blending: AdditiveBlending, depthWrite: false });
  const agiz = new Mesh(new PlaneGeometry(W + 0.4, camArka - tArka + 0.4), agizMalz);
  agiz.rotation.x = -Math.PI / 2;
  agiz.position.set(0, -1.38, (tArka + camArka) / 2);
  grup.add(agiz);
  const dalgaMalz = new MeshBasicMaterial({ color: kasaRengi, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const dalga = new Mesh(new RingGeometry(0.9, 1.0, 64), dalgaMalz);
  dalga.rotation.x = -Math.PI / 2;
  dalga.position.set(0, camY + 0.02, (camArka + tOn) / 2);
  dalga.visible = false;
  dalga.renderOrder = 2;
  grup.add(dalga);
  // ön tezgâh (el dayama yüzeyi) — HUD bunun üstünde okunur kalsın diye koyu
  const tezgah = new Mesh(new PlaneGeometry(W + 1.2, tezgahDerin), desenMalz(onTezgahDokusu(t), 0.45, 0.55, 0.55));
  tezgah.rotation.x = -Math.PI / 2;
  tezgah.position.set(0, tezgahY + 0.002, tOn + 0.15 + tezgahDerin / 2);
  grup.add(tezgah);
  profiller.cubukX(W + 1.2, 0.13, 0, tezgahY - 0.12, tOn + 0.15 + tezgahDerin);
  isiklar.yolEkle(new Vector3(-W / 2 + 0.1, tezgahY + 0.04, tOn + 0.32), new Vector3(W / 2 - 0.1, tezgahY + 0.04, tOn + 0.32), 17, t.kasa, 0.4, 2);
  for (const isaret of [-1, 1])
    percinler.sira(new Vector3(isaret * (W / 2 + 0.35), tezgahY + 0.005, tOn + 0.45), new Vector3(isaret * (W / 2 + 0.35), tezgahY + 0.005, tOn + tezgahDerin - 0.1), 4, yukari, 1);

  // ------------------------------------------------------------ çevre (salon)
  const ortam = ortamKur(m, [-nisYarim + 0.2, nisYarim - 0.2, nisAlt, nisUst, arkaZ - nisDerin + 0.2, arkaZ - 0.3, 36]);
  grup.add(ortam.grup);

  // ------------------------------------------------------------ tek çizimlik toplu süsler
  grup.add(profiller.kur(profilMalz));
  grup.add(percinler.kur(percinMalz));
  grup.add(isiklar.kur(0.045));
  grup.add(yigin.kur(16, '#8c6a2c'));

  let isik = 0;
  let zaman = 0;
  let dalgaT = -1;
  return {
    grup,
    itici,
    kasaIsigi(guc: number) {
      isik = Math.min(1, isik + guc);
      isiklar.tetikle(guc);
      if (hareketAz) return;
      if (guc >= 0.95) {
        yigin.sicrat(14, -W / 2 + 0.6, W / 2 - 0.6, -1.45, tArka + 0.35, camArka - 0.25, 1.2, 0.35);
        dalgaT = 0;
      } else if (guc >= 0.3) {
        yigin.sicrat(guc >= 0.5 ? 3 : 1, -W / 2 + 0.6, W / 2 - 0.6, -1.45, tArka + 0.35, camArka - 0.25, 0.95, 0.3);
      }
    },
    gostergeAyarla(oran: number, etkin: boolean) {
      gostergeOran = oran;
      gostergeEtkin = etkin;
      gosterge.ayarla(oran, etkin);
    },
    gostergePatla() {
      gosterge.patla();
      gostergeVurus = 1;
    },
    gostergeMerkez,
    gostergeYaricap: kadranR,
    guncelle(dt: number) {
      zaman += dt * hiz;
      isik = Math.max(0, isik - dt * 2.2);
      agizMalz.opacity = 0.03 + isik * 0.12;
      onSerit.material.emissiveIntensity = 1.2 + isik * 0.6;
      // Kadran dönmez (sabit gösterge). İç glif doldukça belirginleşir; patlamada bir kez yaylanır, sürerken nefes alır.
      gosterge.guncelle(dt);
      gostergeVurus = Math.max(0, gostergeVurus - dt / 0.7);
      const dolu = gostergeEtkin ? 1 : gostergeOran;
      icKadranMalz.opacity = 0.15 + 0.13 * dolu + 0.03 * Math.sin(zaman * (gostergeEtkin ? 4 : 0.8));
      const v = gostergeVurus;
      icKadran.scale.setScalar(1 + 0.22 * Math.sin(Math.PI * v) * v + (gostergeEtkin ? 0.03 * Math.sin(zaman * 4) : 0));
      if (dalgaT >= 0) {
        dalgaT += dt / 0.9;
        if (dalgaT >= 1) {
          dalgaT = -1;
          dalga.visible = false;
        } else {
          const e = 1 - (1 - dalgaT) * (1 - dalgaT);
          dalga.visible = true;
          dalga.scale.set(0.4 + e * (W / 2 - 0.2), 0.15 + e * (tOn - camArka) * 0.48, 1);
          dalgaMalz.opacity = 0.3 * (1 - dalgaT);
        }
      }
      isiklar.guncelle(dt);
      yigin.guncelle(dt);
      ortam.guncelle(dt * hiz);
    },
  };
}
