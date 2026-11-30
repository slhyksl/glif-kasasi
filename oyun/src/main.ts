// Ajan 04 — Giriş noktası. Modülleri birbirine bağlar; oyun kuralı ya da sayı içermez.
import './arayuz/hud.css';
import { Vector3 } from 'three';
import paket from '../../package.json';
import { CEKIRDEK, MAKINELER } from './veri';
import { FizikDunyasi, rapierHazirla } from './fizik/dunya';
import { MakineOyunu } from './oynanis/makine';
import { Kasa } from './ilerleme/kasa';
import { Sahne } from './sahne/sahne';
import { ParaCizim } from './sahne/paraCizim';
import { BirakmaKilavuzu } from './sahne/birakmaKilavuzu';
import { makineGorunumuKur } from '../../sanat/makineler/makineGorunum';
import { Parcaciklar } from './efekt/parcacik';
import { Sarsinti } from './efekt/sarsinti';
import { AgirCekim } from './efekt/agirCekim';
import { Ses } from './ses/ses';
import { Hud } from './arayuz/hud';
import { KareOlcer } from './performans/olcum';
import { t } from './dil/dil';

const SURUM = paket.version;
const parametreler = new URLSearchParams(location.search);

function yereldenOku(anahtar: string): string | null {
  try {
    return localStorage.getItem(anahtar);
  } catch {
    return null;
  }
}
function yereleYaz(anahtar: string, deger: string): void {
  try {
    localStorage.setItem(anahtar, deger);
  } catch {
    /* gizli sekme vb.: ayar yalnızca bu oturumda kalır */
  }
}

async function basla(): Promise<void> {
  const yukleme = document.getElementById('yukleniyor') as HTMLDivElement;
  const mesaj = document.createElement('div');
  mesaj.className = 'mesaj';
  mesaj.textContent = t('hud.yukleniyor');
  yukleme.appendChild(mesaj);

  await rapierHazirla();
  const ayar = CEKIRDEK;
  const makine = MAKINELER[0];
  const hareketAzalt = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const bellek = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const dusukGuc = parametreler.has('dusuk') || (bellek !== undefined && bellek <= 2);

  const tuval = document.getElementById('tuval') as HTMLCanvasElement;
  const sahne = new Sahne(tuval, makine, { dusukGuc });
  const gorunum = makineGorunumuKur(makine);
  sahne.sahne.add(gorunum.grup);
  const paraCizim = new ParaCizim(ayar.enFazlaEtkinCisim + 20, ayar.para);
  sahne.sahne.add(paraCizim.mesh);
  const kilavuz = new BirakmaKilavuzu(makine.tema.neon, ayar.birakma.yukseklik, makine.itici.yukseklik + 0.1, makine.birakma.z, ayar.para.yaricap);
  sahne.sahne.add(kilavuz.grup);
  const parcacik = new Parcaciklar();
  sahne.sahne.add(parcacik.nesne);
  const sarsinti = new Sarsinti(ayar.his.sarsintiGucu * 4);
  const agirCekim = new AgirCekim();
  if (hareketAzalt) {
    sarsinti.carpan = 0;
    agirCekim.carpan = 0;
    parcacik.carpan = 0.5;
  }
  const ses = new Ses();
  ses.sessizYap(yereldenOku('glif.sesKapali') === '1');

  const hud = new Hud(document.getElementById('hud') as HTMLElement, SURUM, ses.kapali, parametreler.has('olcum'), (kapali) => {
    ses.sessizYap(kapali);
    yereleYaz('glif.sesKapali', kapali ? '1' : '0');
  });

  const fizik = new FizikDunyasi(ayar, makine);
  const kasa = new Kasa();
  const ekranNoktasi = new Vector3();
  const ekranaCevir = (x: number, y: number, z: number): { x: number; y: number } => {
    ekranNoktasi.set(x, y, z).project(sahne.kamera);
    return { x: ((ekranNoktasi.x + 1) / 2) * window.innerWidth, y: ((1 - ekranNoktasi.y) / 2) * window.innerHeight };
  };

  let buKaredeKasa = 0;
  let sonTitresim = 0;
  const oyun = new MakineOyunu(fizik, kasa, ayar, makine, {
    kasayaGirdi(deger, x) {
      buKaredeKasa++;
      parcacik.sac(x, -1.3, makine.olcu.zeminOnZ + 0.4, 10, makine.tema.kasa, 4.5, 0, 1, 0.3, 0.55, 0.6);
      gorunum.kasaIsigi(0.35);
      const e = ekranaCevir(x, -0.4, makine.olcu.zeminOnZ + 0.6);
      hud.arti(deger, e.x, e.y);
      sarsinti.ekle(0.05);
    },
    ogutucuyeDustu(x, z) {
      parcacik.sac(Math.sign(x) * (makine.olcu.genislik / 2 + 0.4), -1.2, z, 8, makine.tema.ikincil, 2.5, 0, 1, 0, 0.45, 0.5);
      ses.ogutucu();
    },
    birakildi(x) {
      ses.birakma();
      parcacik.sac(x, ayar.birakma.yukseklik, makine.birakma.z, 5, makine.tema.neon, 1.5, 0, -0.5, 0, 0.35, 0.35);
    },
    buyukDokulme() {
      agirCekim.tetikle(ayar.his.agirCekimSuresi, ayar.his.agirCekimOlcegi);
      sarsinti.ekle(0.55);
      ses.buyukDokulme();
      gorunum.kasaIsigi(1);
    },
  });
  oyun.baslangicDiz();
  oyun.isit(2.5);

  // Ekran boyutu
  const boyutla = () => sahne.boyutla(window.innerWidth, window.innerHeight);
  boyutla();
  window.addEventListener('resize', boyutla);

  // Dokunma / fare
  let basili = false;
  let hedefX = 0;
  let birakmaSayaci = 0;
  let ilkBirakma = true;
  let sonUyari = -10;
  const birakDene = () => {
    if (oyun.birak(hedefX)) {
      if (ilkBirakma) {
        ilkBirakma = false;
        hud.ipucuGizle();
      }
    } else if (performance.now() / 1000 - sonUyari > 2) {
      sonUyari = performance.now() / 1000;
      hud.uyari(t('hud.makineDolu'));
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
      birak: (x: number) => oyun.birak(x),
      durum: () => ({ kasa: kasa.deger, para: fizik.paraSayisi, kayip: oyun.kayipSayisi, ogutucu: oyun.ogutucuSayisi }),
    };
  }

  const olcer = new KareOlcer();
  let son = performance.now();
  let birikim = 0;
  const adim = ayar.fizikAdimi;
  const kare = (simdi: number) => {
    const gercekDt = Math.min(0.1, (simdi - son) / 1000);
    son = simdi;
    olcer.ekle(gercekDt * 1000);
    const olcek = agirCekim.olcek(gercekDt);
    birikim += gercekDt * olcek;
    let n = 0;
    while (birikim >= adim && n < ayar.enFazlaAltAdim) {
      fizik.adim();
      birikim -= adim;
      n++;
    }
    if (n >= ayar.enFazlaAltAdim) birikim = 0;

    if (basili) {
      birakmaSayaci -= gercekDt;
      if (birakmaSayaci <= 0) {
        birakDene();
        birakmaSayaci = ayar.birakma.beklemeSaniye;
      }
    }

    buKaredeKasa = 0;
    oyun.guncelle();
    if (buKaredeKasa > 0) {
      ses.kasa(buKaredeKasa);
      if (simdi - sonTitresim > 90 && !hareketAzalt) {
        sonTitresim = simdi;
        navigator.vibrate?.(ayar.his.titresimMs);
      }
    }

    // Çarpışma sesleri ve kıvılcımlar: karede en güçlü birkaç tanesi
    const c = fizik.carpmalar;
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

    paraCizim.guncelle(fizik.paralar.values());
    gorunum.itici.position.z = fizik.iticiZ;
    gorunum.guncelle(gercekDt);
    kilavuz.guncelle(gercekDt);
    parcacik.guncelle(gercekDt * olcek);
    hud.kasaAyarla(kasa.deger);
    hud.guncelle(gercekDt);
    if (olcer.raporZamaniMi(simdi)) {
      const o = olcer.ozet();
      hud.olcum(`fps ${o.fps.toFixed(0)}  en kötü ${o.enKotuFps.toFixed(0)}\npara ${fizik.paraSayisi}  uyanık ${fizik.uyanikParaSayisi()}\nçizim ${sahne.cizimSayisi()}`);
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
