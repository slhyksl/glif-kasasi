// Ajan 04 — Giriş noktası. Modülleri birbirine bağlar; oyun kuralı ya da sayı içermez.
import './arayuz/hud.css';
import { Vector3 } from 'three';
import paket from '../../package.json';
import { CEKIRDEK, EKONOMI, GLIFLER, MAKINELER, type GucTuru, type YukseltmeId } from './veri';
import { rapierHazirla } from './fizik/dunya';
import { Oturum } from './oynanis/oturum';
import { Sahne } from './sahne/sahne';
import { ParaCizim } from './sahne/paraCizim';
import { KapiCizim } from './sahne/kapiCizim';
import { BirakmaKilavuzu } from './sahne/birakmaKilavuzu';
import { makineGorunumuKur } from '../../sanat/makineler/makineGorunum';
import { Parcaciklar } from './efekt/parcacik';
import { Sarsinti } from './efekt/sarsinti';
import { AgirCekim } from './efekt/agirCekim';
import { Ses } from './ses/ses';
import { OynanisEfekti } from './efekt/oynanisEfekti';
import { Hud } from './arayuz/hud';
import { Magaza, type KartBilgisi } from './arayuz/magaza';
import { GorevPaneli, type GorevSekmesi } from './arayuz/gorevPaneli';
import { ALBUM } from './album/album';
import { KareOlcer } from './performans/olcum';
import { KayitDeposu } from './kayit/kayit';
import { YUKSELTME_SIRASI, etkileriHesapla, type Etkiler } from './ilerleme/yukseltme';
import { sayiBicimle } from './ilerleme/bicim';
import { t, sayiBicimi } from './dil/dil';

const SURUM = paket.version;
const parametreler = new URLSearchParams(location.search);
const GUC_RENGI = new Map(GLIFLER.guc.map((g) => [g.id, g.renk]));

/** Ondalıklı sayıyı gereksiz sıfırlar olmadan, dilin ondalık ayırıcısıyla yazar (1.50 → "1,5"). */
function ondalik(v: number, basamak: number): string {
  let m = v.toFixed(basamak);
  if (m.includes('.')) m = m.replace(/0+$/, '').replace(/\.$/, '');
  return m.replace('.', sayiBicimi().ondalik);
}

/** Bir yükseltmenin etkisini oyuncunun okuyacağı biçimde yazar (Ajan 16: hızlar "dakikada N" olarak). */
function etkiMetni(id: YukseltmeId, e: Etkiler, kapiSayisi: (sv: number) => number): string {
  switch (id) {
    case 'deger':
      return t('yuk.carpan', { n: ondalik(e.degerCarpani, 2) });
    case 'kapi': {
      const genis = Math.round((e.kapiGenislikCarpani - 1) * 100);
      return t(genis > 0 ? 'yuk.kapiGenis' : 'yuk.kapiSayi', { n: kapiSayisi(e.kapiSeviyesi), w: genis });
    }
    case 'kapasite':
      return String(e.kapasite);
    case 'dolum':
      return String(Math.round(60 / e.dolumSaniye));
    case 'itici':
      return String(Math.round(60 / e.iticiPeriyot));
    case 'ogutucu':
      return String(e.tozCarpani);
    case 'guc':
      return t('yuk.yuzde', { n: ondalik(e.gucSansi * 100, 1) });
    case 'otomatik':
      return e.otomatikAralik === null ? t('yuk.kapali') : t('yuk.dakikada', { n: Math.round(60 / e.otomatikAralik) });
  }
}

async function basla(): Promise<void> {
  const yukleme = document.getElementById('yukleniyor') as HTMLDivElement;
  const mesaj = document.createElement('div');
  mesaj.className = 'mesaj';
  mesaj.textContent = t('hud.yukleniyor');
  yukleme.appendChild(mesaj);

  const depo = new KayitDeposu();
  const [, kayit] = await Promise.all([rapierHazirla(), depo.oku()]);
  const ayar = CEKIRDEK;
  const makine = MAKINELER[0];
  const hareketAzalt = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const bellek = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const dusukGuc = parametreler.has('dusuk') || (bellek !== undefined && bellek <= 2);

  const tuval = document.getElementById('tuval') as HTMLCanvasElement;
  const sahne = new Sahne(tuval, makine, { dusukGuc });
  const gorunum = makineGorunumuKur(makine);
  sahne.sahne.add(gorunum.grup);
  const paraCizim = new ParaCizim(ayar.enFazlaEtkinCisim + 30, ayar.para, GLIFLER);
  for (const m of paraCizim.meshler) sahne.sahne.add(m);
  const kapiCizim = new KapiCizim(makine.kapilar, makine.birakma.z);
  sahne.sahne.add(kapiCizim.grup);
  const kilavuz = new BirakmaKilavuzu(makine.tema.neon, ayar.birakma.yukseklik, makine.itici.yukseklik + 0.1, makine.birakma.z, ayar.para.yaricap);
  sahne.sahne.add(kilavuz.grup);
  const parcacik = new Parcaciklar(900);
  sahne.sahne.add(parcacik.nesne);
  const sarsinti = new Sarsinti(ayar.his.sarsintiGucu * 4);
  const agirCekim = new AgirCekim();
  if (hareketAzalt) {
    sarsinti.carpan = 0;
    agirCekim.carpan = 0;
    parcacik.carpan = 0.5;
  }
  const ses = new Ses();
  let sesKapali = kayit ? kayit.ayarlar.sesKapali : false;
  ses.sessizYap(sesKapali);

  const ekranNoktasi = new Vector3();
  const ekranaCevir = (x: number, y: number, z: number): { x: number; y: number } => {
    ekranNoktasi.set(x, y, z).project(sahne.kamera);
    return { x: ((ekranNoktasi.x + 1) / 2) * window.innerWidth, y: ((1 - ekranNoktasi.y) / 2) * window.innerHeight };
  };

  let buKaredeKasa = 0;
  let sonTitresim = 0;
  const titret = (ms: number) => {
    const simdi = performance.now();
    if (hareketAzalt || simdi - sonTitresim < 90) return;
    // Kullanıcı sayfaya hiç dokunmadıysa tarayıcı titreşimi engeller ve konsola hata yazar (B13)
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    sonTitresim = simdi;
    navigator.vibrate?.(ms);
  };

  let hud!: Hud;
  /** Günlük görevin oyuncuya görünen metni (kısa bildirim için). */
  const gorevAdi = (id: string): string => {
    const g = oturum.gorev.gorevTanim(id);
    const hedef = oturum.gorev.durum.gunluk.gorevler.find((x) => x.id === id)?.hedef ?? g?.hedef ?? 0;
    return g ? t(`gorev.g.${g.olcu}`, { n: sayiBicimle(hedef, sayiBicimi()) }) : id;
  };
  const oturum = new Oturum(ayar, makine, EKONOMI, {
    kasayaGirdi(deger, x) {
      buKaredeKasa++;
      parcacik.sac(x, -1.3, makine.olcu.zeminOnZ + 0.4, 10, makine.tema.kasa, 4.5, 0, 1, 0.3, 0.55, 0.6);
      gorunum.kasaIsigi(0.35);
      const e = ekranaCevir(x, -0.4, makine.olcu.zeminOnZ + 0.6);
      hud.arti(deger, e.x, e.y);
      sarsinti.ekle(0.05);
    },
    ogutucuyeDustu(x, z, toz) {
      const yanX = Math.sign(x) * (makine.olcu.genislik / 2 + 0.4);
      parcacik.sac(yanX, -1.2, z, 10, makine.tema.ikincil, 2.5, 0, 1, 0, 0.45, 0.5);
      ses.ogutucu();
      const e = ekranaCevir(yanX, -0.6, z);
      hud.arti(toz ?? 1, e.x, e.y, true);
    },
    birakildi(x, guc) {
      ses.birakma();
      parcacik.sac(x, ayar.birakma.yukseklik, makine.birakma.z, guc ? 14 : 5, guc ? (GUC_RENGI.get(guc) ?? makine.tema.neon) : makine.tema.neon, 1.5, 0, -0.5, 0, guc ? 0.6 : 0.35, 0.4);
    },
    buyukDokulme() {
      agirCekim.tetikle(ayar.his.agirCekimSuresi, ayar.his.agirCekimOlcegi);
      sarsinti.ekle(0.55);
      ses.buyukDokulme();
      gorunum.kasaIsigi(1);
    },
    kapidanGecti(k, kx, kopya) {
      kapiCizim.parlat(k.id);
      const renk = k.tur === 'x2' ? '#3df5ff' : k.tur === 'x3' ? '#ffcf5a' : '#c77dff';
      parcacik.sac(kx, k.y, makine.birakma.z, 6 + kopya * 4, renk, 2.2, 0, 0.2, 0, 0.4, 0.35);
      ses.kapi(kopya);
    },
    birlesti(kademe, x, y, z) {
      const renk = GLIFLER.kademeler[kademe - 1]?.isima ?? '#ffffff';
      parcacik.halka(x, y, z, 18 + kademe * 4, renk, 3 + kademe * 0.4, 0.55, 0.6);
      ses.birlesme(kademe);
      if (kademe >= 3) {
        hud.kademe(kademe, renk, ekranaCevir(x, y, z));
        sarsinti.ekle(0.12 + kademe * 0.03);
        titret(20);
      }
    },
    gucTetiklendi(tur: GucTuru, x, y, z) {
      const renk = GUC_RENGI.get(tur) ?? '#ffffff';
      hud.afis(t(`guc.${tur}`), renk);
      ses.guc(tur);
      sarsinti.ekle(tur === 'patlama' ? 0.7 : 0.35);
      titret(30);
      if (tur === 'patlama') parcacik.halka(x, y, z, 60, renk, 8, 0.8, 0.8);
      else if (tur === 'dalga') for (let i = -3; i <= 3; i++) parcacik.sac(i, 0.4, z, 8, renk, 5, 0, 0.3, 1, 0.5, 0.6);
      else parcacik.halka(x, y, z, 30, renk, 4, 0.6, 0.7);
      gorunum.kasaIsigi(0.6);
    },
    zamanBasladi(sure, olcek) {
      agirCekim.tetikle(sure, olcek);
    },
    gorevTamamlandi(idler) {
      hud.bildirim(t('gorev.tamamlandi', { ad: gorevAdi(idler[idler.length - 1]) }));
      ses.kapi(2);
    },
    basarimAcildi(idler) {
      hud.bildirim(idler.length === 1 ? t('gorev.basarimAcildi', { ad: t(`basarim.${idler[0]}.ad`) }) : t('gorev.basarimCok', { n: idler.length }));
      ses.kapi(3);
    },
    // Ajan 07 — Glif Albümü: yeni yuva, satır/aile tamamlama; tek seferlik ipuçları (yükseltici kapı, toz)
    glifKesfedildi(s) {
      const ad = t(`aile.${s.aile}`);
      const kt = ALBUM.kesifTozu[s.kademe - 1] ?? 0;
      hud.bildirim(t(kt > 0 ? 'album.yeniGlifToz' : 'album.yeniGlif', { ad, k: s.kademe, t: kt }));
      if (s.satir !== null) hud.bildirim(t('album.satirTamam', { k: s.satir, t: ALBUM.satir.toz[s.satir - 1] ?? 0, p: sayiBicimle(s.para, sayiBicimi()) }));
      if (s.sutun !== null) {
        hud.bildirim(t('album.sutunTamam', { ad, y: Math.round(ALBUM.sutun.degerBonusu * 100) }));
        hud.afis(t('album.tamamAile'), GLIFLER.aileler[s.aile]?.metal ?? makine.tema.neon);
      }
      if (s.kademe >= 2 || s.satir !== null || s.sutun !== null) ses.kapi(2);
    },
    ipucu(tur) {
      hud.bildirim(t(`ipucu.${tur}`));
    },
    // Glif Patlaması ve nişan serisi (Ajan 13): Oturum görevleri sayar, görüntü/ses OynanisEfekti'nde
    // Ajan 17: patlama ve seri sesleri önce çalar; aynı anki genel sesler Ses içinde bastırılır
    glifPatlamasi: (sure, carpan) => {
      ses.patlamaBasladi(sure);
      oynanisEfekti.olaylar.glifPatlamasi?.(sure, carpan);
    },
    seriArtti: (n, kapi, kx, esik) => {
      if (esik) ses.seriBasamagi(n);
      oynanisEfekti.olaylar.seriArtti?.(n, kapi, kx, esik);
    },
    seriKirildi: (onceki) => {
      ses.seriKirildi(onceki);
      oynanisEfekti.olaylar.seriKirildi?.(onceki);
    },
  });

  // Glif Patlaması ve nişan serisi (Ajan 13): olaylar Oturum üzerinden gelir (yukarıda aktarılıyor)
  const oynanisEfekti = new OynanisEfekti({
    oyun: oturum.oyun, gorunum, parcacik, sarsinti, ses, kilavuz, kapiCizim,
    kasaRengi: makine.tema.kasa, birakmaZ: makine.birakma.z, afis: (m, r) => hud.afis(m, r), titret,
  });

  const kapiSayisi = (sv: number) => makine.kapilar.filter((k) => k.gerekenSeviye <= sv).length;
  const kartBilgisi = (): KartBilgisi[] => {
    const sv = oturum.yukseltmeler.seviyeler;
    const simdi = oturum.etkiler;
    return YUKSELTME_SIRASI.map((id) => {
      const tanim = oturum.yukseltmeler.tanim(id);
      const sonraki = etkileriHesapla({ ...sv, [id]: Math.min(sv[id] + 1, tanim.enFazla) }, EKONOMI, ayar);
      return {
        id,
        seviye: sv[id],
        maliyet: oturum.yukseltmeler.sonrakiMaliyet(id),
        birim: tanim.birim,
        alinabilir: oturum.yukseltmeler.alinabilirMi(id, oturum.kasa),
        simdi: etkiMetni(id, simdi, kapiSayisi),
        sonra: etkiMetni(id, sonraki, kapiSayisi),
      };
    });
  };

  const kaydet = () => void depo.yaz(oturum.kayitOlustur(sesKapali));
  let magaza: Magaza | null = null;
  let gorevPaneli: GorevPaneli | null = null;
  hud = new Hud(document.getElementById('hud') as HTMLElement, {
    surum: SURUM,
    sesKapali,
    olcumGoster: parametreler.has('olcum'),
    sesDegisti(kapali) {
      sesKapali = kapali;
      ses.sessizYap(kapali);
      kaydet();
    },
    yukseltAc() {
      ses.baslat();
      gorevPaneli?.kapat();
      magaza?.ac();
    },
    gorevAc() {
      ses.baslat();
      magaza?.kapat();
      if (oturum.gunKontrol()) hud.bildirim(t('gorev.devir'));
      gorevPaneli?.ac();
    },
  });
  magaza = new Magaza(
    document.getElementById('hud') as HTMLElement,
    () => ({ kartlar: kartBilgisi(), bakiye: oturum.kasa.bakiye, toz: oturum.kasa.toz }),
    (id) => {
      if (oturum.satinAl(id)) {
        ses.satinAlma();
        titret(15);
        kaydet();
        return true;
      }
      ses.red();
      return false;
    },
  );

  gorevPaneli = new GorevPaneli(document.getElementById('hud') as HTMLElement, {
    bilgi: () => ({ ...oturum.panelVerisi(), bakiye: oturum.kasa.bakiye, toz: oturum.kasa.toz }),
    girisAl: () => oturum.girisAl(),
    gorevAl: (id) => oturum.gorevAl(id),
    basarimAl: (id) => oturum.basarimAl(id),
    odulAlindi(o, x, y, tur, gun) {
      ses.satinAlma();
      titret(15);
      if (o.para > 0) hud.arti(o.para, x, y - 10, false, true);
      if (o.toz > 0) hud.arti(o.toz, x, y + 14, true, true);
      if (tur === 'giris' && gun) hud.afis(t('gorev.girisAfis', { n: gun }), makine.tema.neon, true);
      kaydet();
    },
    alinamadi() {
      ses.red();
    },
    album: () => oturum.albumVerisi(),
    muhurAc: (aile) => oturum.muhurAc(aile),
    cilala: (aile, kademe) => oturum.cilala(aile, kademe),
    albumIslemi(tur, aile) {
      ses.satinAlma();
      titret(15);
      if (tur === 'muhur') {
        const ad = t(`aile.${aile}`);
        hud.afis(t('album.muhurAfis', { ad }), GLIFLER.aileler[aile]?.metal ?? makine.tema.neon, true);
        hud.bildirim(t('album.muhurAcildi', { ad, n: oturum.albumVerisi().aileler[aile]?.birde ?? 2 }));
      }
      kaydet();
    },
  });

  // Tahta: kayıttaki paralar geri kurulur; başlangıç yığını yalnızca yeni oyunda (B05)
  oturum.tahtayiKur(kayit);
  // Açılışta alınmamış giriş ödülü varsa Görevler paneli bir kez, sessizce açılır (yalnızca geri dönen oyuncuya;
  // ilk açılışta oyuncu önce makineyi görsün — rozet yeterli). Çevrimdışı penceresi açıksa o kapanınca.
  let gorevKendiliginden = false;
  const gorevPaneliniGoster = () => {
    if (gorevKendiliginden) return;
    gorevKendiliginden = true;
    if (!magaza?.acik && oturum.girisDurumu().alinabilir) gorevPaneli?.ac('giris');
  };
  if (kayit) {
    const c = oturum.kayittanYukle(kayit);
    const gunlukVar = oturum.girisDurumu().alinabilir;
    // Ajan 16 (Y8): pencere yalnızca gerçekten olanı söyler; stok zaten doluysa stoktan söz etmez, söyleyecek bir şey yoksa açılmaz
    const satirlar: string[] = [];
    if (c.saniye > 120) {
      const eklenen = Math.floor(oturum.stok.mevcut - Math.min(kayit.stok, oturum.stok.kapasite));
      if (eklenen > 0) satirlar.push(oturum.stok.mevcut >= oturum.stok.kapasite ? t('hud.cevrimdisiStok') : t('hud.cevrimdisiStokKismi', { n: eklenen }));
      if (c.kazanc > 0) satirlar.push(t('hud.cevrimdisiKazanc', { m: sayiBicimle(c.kazanc, sayiBicimi()) }));
    }
    if (satirlar.length) {
      hud.modal(t('hud.cevrimdisiBaslik'), satirlar, gunlukVar ? () => window.setTimeout(gorevPaneliniGoster, 350) : undefined);
    } else if (gunlukVar) {
      window.setTimeout(gorevPaneliniGoster, 900);
    }
    if (oturum.kasa.dokulenParaSayisi > 0) hud.ipucuGizle();
  }
  if (oturum.gunKontrol()) hud.bildirim(t('gorev.devir'));
  oturum.basarimKontrol();

  // Ekran boyutu
  const boyutla = () => sahne.boyutla(window.innerWidth, window.innerHeight);
  boyutla();
  window.addEventListener('resize', boyutla);

  // Kayıt: düzenli aralıkla ve sayfa gizlenince
  setInterval(kaydet, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') kaydet();
  });
  window.addEventListener('pagehide', kaydet);

  // Dokunma / fare
  let basili = false;
  let hedefX = 0;
  let birakmaSayaci = 0;
  let ilkBirakma = true;
  let sonUyari = -10;
  const birakDene = () => {
    const sonuc = oturum.birak(hedefX);
    if (sonuc === 'tamam') {
      if (ilkBirakma) {
        ilkBirakma = false;
        hud.ipucuGizle();
      }
      return;
    }
    const simdi = performance.now() / 1000;
    if (simdi - sonUyari > 2) {
      sonUyari = simdi;
      hud.uyari(t(sonuc === 'stok' ? 'hud.stokBitti' : 'hud.makineDolu'));
      ses.red();
    }
  };
  const hedefGuncelle = (e: PointerEvent) => {
    const x = sahne.ekranXdenDunyaX(e.clientX, e.clientY);
    if (x !== null) hedefX = Math.min(makine.birakma.xMax, Math.max(makine.birakma.xMin, x));
    kilavuz.hedef(hedefX, basili);
  };
  tuval.addEventListener('pointerdown', (e) => {
    ses.baslat();
    basili = true;
    tuval.setPointerCapture(e.pointerId);
    hedefGuncelle(e);
    birakDene();
    birakmaSayaci = ayar.birakma.beklemeSaniye;
  });
  tuval.addEventListener('pointermove', hedefGuncelle);
  const birak = (e: PointerEvent) => {
    basili = false;
    if (tuval.hasPointerCapture(e.pointerId)) tuval.releasePointerCapture(e.pointerId);
    kilavuz.hedef(hedefX, false);
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);

  // Otomatik testler ve oynanış botu için (yalnızca ?test ile)
  if (parametreler.has('test')) {
    (window as unknown as Record<string, unknown>).__glif = {
      birak: (x: number) => oturum.birak(x),
      durum: () => ({
        kasa: oturum.kasa.deger,
        bakiye: oturum.kasa.bakiye,
        toz: oturum.kasa.toz,
        para: oturum.fizik.paraSayisi,
        kayip: oturum.oyun.kayipSayisi,
        birlesme: oturum.oyun.birlesmeSayisi,
        stok: oturum.stok.mevcut,
        seri: oturum.oyun.seri.sayi,
        enIyiSeri: oturum.oyun.seri.enIyi,
        patlamaDolum: oturum.oyun.patlama.dolum,
        patlamaKalan: oturum.oyun.patlama.kalan,
      }),
      /** Test: Glif Patlaması göstergesini doldurur (patlama hemen başlar). */
      patlamaDoldur: () => oturum.oyun.patlamaBaslat(),
      /** Test: göstergeye n para ekler (patlamaya yakın görüntü için). */
      gostergeEkle: (n: number) => {
        for (let i = 0; i < n; i++) if (oturum.oyun.patlama.paraGirdi()) oynanisEfekti.olaylar.glifPatlamasi?.(0, oturum.oyun.patlama.ayar.carpan);
      },
      /** Test: şu an bir açık kapıyla hizalı x'i bulup oyuncu gibi bırakır (seriye sayılır; birak=false: yalnız nişan alır). */
      nisanliBirak: (birakilsin = true, tercihX = -99) => {
        const b = makine.birakma;
        let en: number | null = null;
        for (let i = 0; i <= 40; i++) {
          const x = b.xMin + ((b.xMax - b.xMin) * i) / 40;
          if (oturum.oyun.nisanKapisi(x) && (en === null || Math.abs(x - tercihX) < Math.abs(en - tercihX))) en = x;
        }
        if (en === null) return null;
        hedefX = en;
        kilavuz.hedef(en, true);
        if (birakilsin) birakDene();
        return en;
      },
      paraVer: (n: number) => oturum.kasa.kazancEkle(n),
      tozVer: (n: number) => oturum.kasa.tozEkle(n),
      magazaAc: () => magaza?.ac(),
      kademe: (k: number) => hud.kademe(k, GLIFLER.kademeler[k - 1]?.isima ?? '#ffffff', ekranaCevir(0, 0.3, -1)),
      gorevAc: (sekme?: GorevSekmesi) => gorevPaneli?.ac(sekme),
      gorev: () => oturum.gorev.kayitKopya(),
      guc: (tur: GucTuru) => oturum.oyun.birak(0, { guc: tur }),
      /** Test: belirli kademe (ve aileden) bir parayı (x, z) noktasına yukarıdan bırakır; albümde keşfedilir. */
      paraEkle: (kademe: number, x = 0, z = -1, aile = 0) => {
        const k = oturum.oyun.kademe(kademe);
        oturum.fizik.paraEkle(x, 2.2, z, { aile, kademe, olcek: k.olcek, deger: k.deger, birlesebilir: false });
        oturum.kesfet(aile, kademe);
      },
      muhurAc: (aile: number) => oturum.muhurAc(aile),
      cilala: (aile: number, kademe: number) => oturum.cilala(aile, kademe),
      album: () => oturum.album.kayit(),
    };
  }

  const olcer = new KareOlcer();
  let son = performance.now();
  let birikim = 0;
  let rozetSayaci = 0;
  const muhurBildirildi = new Set<number>();
  const adim = ayar.fizikAdimi;
  const kare = (simdi: number) => {
    const gercekDt = Math.min(0.1, (simdi - son) / 1000);
    son = simdi;
    olcer.ekle(gercekDt * 1000);
    const olcek = agirCekim.olcek(gercekDt);
    birikim += gercekDt * olcek;
    let n = 0;
    while (birikim >= adim && n < ayar.enFazlaAltAdim) {
      oturum.fizik.adim();
      birikim -= adim;
      n++;
    }
    if (n >= ayar.enFazlaAltAdim) birikim = 0;

    if (basili && !magaza?.acik && !gorevPaneli?.acik) {
      birakmaSayaci -= gercekDt;
      if (birakmaSayaci <= 0) {
        birakDene();
        birakmaSayaci = ayar.birakma.beklemeSaniye;
      }
    }

    buKaredeKasa = 0;
    oturum.guncelle(gercekDt, n * adim);
    if (buKaredeKasa > 0) {
      ses.kasa(buKaredeKasa);
      titret(ayar.his.titresimMs);
    }

    // Çarpışma sesleri ve kıvılcımlar: karede en güçlü birkaç tanesi
    const c = oturum.fizik.carpmalar;
    if (c.length) {
      c.sort((a, b) => b.hiz - a.hiz);
      const h = ayar.his;
      for (let i = 0; i < Math.min(5, c.length); i++) {
        const guc = Math.min(1, (c[i].hiz - h.sesHizEsigi) / (h.sesHizTavani - h.sesHizEsigi));
        ses.carpma(Math.sqrt(Math.max(0, guc)));
        if (guc > 0.45) parcacik.sac(c[i].x, c[i].y, c[i].z, 3, makine.tema.neon, 2, 0, 1, 0, 0.25, 0.25);
      }
      c.length = 0;
    }

    paraCizim.guncelle(oturum.fizik.paralar.values(), gercekDt);
    kapiCizim.guncelle(oturum.fizik.fizikZamani, gercekDt, oturum.etkiler.kapiSeviyesi, oturum.etkiler.kapiGenislikCarpani);
    gorunum.itici.position.z = oturum.fizik.iticiZ;
    if (oturum.oyun.miknatisEtkin) gorunum.kasaIsigi(gercekDt * 3);
    gorunum.guncelle(gercekDt);
    oynanisEfekti.guncelle(hedefX);
    kilavuz.guncelle(gercekDt);
    parcacik.guncelle(gercekDt * olcek);
    hud.kasaAyarla(oturum.kasa.bakiye);
    hud.tozAyarla(oturum.kasa.toz);
    hud.stokAyarla(oturum.stok.mevcut, oturum.stok.kapasite, oturum.stok.dolumOrani, oturum.bedavaKalan > 0);
    hud.durumYazisi(oturum.oyun.miknatisEtkin ? t('hud.miknatis') : oynanisEfekti.durumMetni());
    hud.seriRozeti(oturum.oyun.seri.sayi, oturum.oyun.seri.carpan);
    rozetSayaci -= gercekDt;
    if (rozetSayaci <= 0) {
      rozetSayaci = 0.4;
      hud.kayitKapali(depo.saltOkunur);
      hud.rozet(YUKSELTME_SIRASI.filter((id) => oturum.yukseltmeler.alinabilirMi(id, oturum.kasa)).length);
      magaza?.yenile();
      const saat = Date.now();
      if (oturum.gunKontrol(saat)) hud.bildirim(t('gorev.devir'));
      hud.gorevRozet(oturum.alinabilirSayisi(saat));
      // Albüm: sıradaki aile mührü açılabilir olunca oturum başına bir kez haber ver
      const muhur = oturum.album.siradakiMuhur();
      if (muhur !== null && !muhurBildirildi.has(muhur) && oturum.albumHazirSayisi() > 0) {
        muhurBildirildi.add(muhur);
        hud.bildirim(t('album.muhurHazir', { ad: t(`aile.${muhur}`) }));
      }
      gorevPaneli?.yenile();
    }
    hud.guncelle(gercekDt);
    if (olcer.raporZamaniMi(simdi)) {
      const o = olcer.ozet();
      hud.olcum(`fps ${o.fps.toFixed(0)}  en kötü ${o.enKotuFps.toFixed(0)}\npara ${oturum.fizik.paraSayisi}  uyanık ${oturum.fizik.uyanikParaSayisi()}\nçizim ${sahne.cizimSayisi()}`);
    }
    const s = sarsinti.guncelle(gercekDt);
    sahne.ciz(s.x, s.y);
    requestAnimationFrame(kare);
  };
  requestAnimationFrame((ilk) => {
    son = ilk;
    yukleme.classList.add('bitti');
    requestAnimationFrame(kare);
  });
}

basla().catch((hata: unknown) => {
  console.error(hata);
  const yukleme = document.getElementById('yukleniyor');
  if (yukleme) yukleme.innerHTML = `<div class="mesaj">${t('hud.hata')}</div>`;
});
