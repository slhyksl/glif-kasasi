// Ajan 16 — Ana oyun ekranının üst katmanı: kasa, toz, stok, yükselt düğmesi, afişler, artı yazıları.
// Ajan 14 (tur 1): Görevler düğmesi + rozet, kısa bildirim şeridi, modal kapanınca geri çağrı.
// Ajan 16 (tur 2): üst mesajlar tek sütunda (çakışmaz), "+N" birleşir, kademe 3-4 küçük / 5+ büyük afiş,
// afiş rengi doygun ve koyu (parlama sınırı), değişmeyen değer DOM'a yeniden yazılmaz.
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import { Sayac } from '../efekt/sayac';
import { metinYaz, stilYaz } from './dom';

const SES_ACIK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const GOREV_SIMGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8-4.2-4.1 5.8-.8z"/></svg>';
const SES_KAPALI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

type ArtiTuru = 'kasa' | 'toz' | 'kasa-ust' | 'toz-ust' | 'kademe';

interface ArtiYazi {
  el: HTMLDivElement;
  yas: number;
  /** Ömür (sn) ve yükselme mesafesi (px). */
  omur: number;
  yukselme: number;
  /** Yazının çıktığı nokta (birleştirme için) ve titreşimli çizim noktası. */
  x0: number;
  y0: number;
  x: number;
  y: number;
  tur: ArtiTuru;
  miktar: number;
  vurgu: number;
}

/** Kısa sürede, yakın yerde çıkan aynı tür "+N" yazıları birleşir (B09). */
const BIRLESME_SURESI = 0.45;
const BIRLESME_X = 90;
const BIRLESME_Y = 60;
/** Bu kademeden itibaren büyük afiş; altı küçük, kısa bildirim (B10). */
const BUYUK_AFIS_KADEMESI = 5;
const AFIS_SURESI = 1.3;

function hslRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/**
 * Afiş rengi: beyaza yakın renkleri doygun ve orta parlaklıkta bir renge çeker (B07, parlama sınırı).
 * Tonu korur; tonsuz (beyaz/gri) renk buz mavisine döner. Parlaklık (ekran ölçütündeki gibi) en çok `enFazla`.
 */
export function doygunRenk(renk: string, enFazla = 0.6): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(renk.trim());
  if (!m) return renk;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const ust = Math.max(r, g, b);
  const alt = Math.min(r, g, b);
  const fark = ust - alt;
  let l = (ust + alt) / 2;
  let s = fark === 0 ? 0 : fark / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (fark > 0) {
    h = ust === r ? ((g - b) / fark) % 6 : ust === g ? (b - r) / fark + 2 : (r - g) / fark + 4;
    h = (h * 60 + 360) % 360;
  }
  if (s < 0.12) {
    h = 215;
    s = 0.7;
  }
  s = Math.max(s, 0.85);
  l = Math.min(l, 0.6);
  let rgb = hslRgb(h, s, l);
  while (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > enFazla && l > 0.3) {
    l -= 0.02;
    rgb = hslRgb(h, s, l);
  }
  return `rgb(${rgb.map((v) => Math.round(v * 255)).join(', ')})`;
}

export interface HudSecenek {
  surum: string;
  sesKapali: boolean;
  olcumGoster: boolean;
  sesDegisti(kapali: boolean): void;
  yukseltAc(): void;
  gorevAc(): void;
}

export class Hud {
  private readonly degerEl: HTMLDivElement;
  private readonly tozEl: HTMLSpanElement;
  private readonly ipucuEl: HTMLDivElement;
  private readonly uyariEl: HTMLDivElement;
  private readonly sesEl: HTMLButtonElement;
  private readonly olcumEl: HTMLDivElement | null;
  private readonly stokEl: HTMLDivElement;
  private readonly stokDolgu: HTMLDivElement;
  private readonly stokSonraki: HTMLDivElement;
  private readonly stokYazi: HTMLDivElement;
  private readonly yukseltEl: HTMLButtonElement;
  private readonly rozetEl: HTMLSpanElement;
  private readonly gorevEl: HTMLButtonElement;
  private readonly gorevRozetEl: HTMLSpanElement;
  private readonly bildirimEl: HTMLDivElement;
  private bildirimSure = 0;
  /** Ajan 07: üst üste gelen bildirimler sıraya girer (ör. "Yeni glif!" + ipucu); en çok 4, aynısı eklenmez. */
  private readonly bildirimKuyrugu: string[] = [];
  private bildirimGecen = 0;
  private bildirimEnAz = 1.6;
  private modalKapaninca: (() => void) | null = null;
  private readonly afisEl: HTMLDivElement;
  private readonly ustYigin: HTMLDivElement;
  private readonly durumEl: HTMLDivElement;
  /** Durum satırının iki parçası: durum metni (mıknatıs, patlama) ve nişan serisi rozeti. */
  private readonly durumMetinEl: HTMLSpanElement;
  private readonly seriEl: HTMLSpanElement;
  private sonSeri = '';
  private readonly modalEl: HTMLDivElement;
  private readonly sayac = new Sayac();
  private readonly tozSayac = new Sayac();
  private readonly artilar: ArtiYazi[] = [];
  private artiSira = 0;
  private uyariSure = 0;
  private afisSure = 0;
  private sonMetin = '';
  private sonToz = '';
  private sonStok = '';
  private sonDurum: string | null = null;
  private sonRozet = -1;
  private sonGorevRozet = -1;
  private readonly gizleZamanlayici = new Map<HTMLElement, number>();
  /** Üst sütun: ipucu kalıcı olarak kalktı mı; bildirim şu an görünüyor mu (görünmezken süresi işlemez). */
  private ipucuKalkti = false;
  private bildirimGorunur = false;
  private readonly surumEl: HTMLDivElement;
  private readonly surumMetni: string;
  private kayitUyarildi = false;

  constructor(kok: HTMLElement, s: HudSecenek) {
    kok.innerHTML = '';
    // Üst şerit (Y1): toz | kasa | ses ızgarada. Kasa ortada durur, toz hapı büyüyünce kasa yana kayar; üst üste binmez.
    const ustSerit = document.createElement('div');
    ustSerit.className = 'ust-serit';
    kok.appendChild(ustSerit);
    const panel = document.createElement('div');
    panel.className = 'kasa-panel';
    panel.innerHTML = `<div class="kasa-simge"></div><div class="kasa-yazi"><span class="kasa-etiket"></span><div class="kasa-deger">0</div></div>`;
    (panel.querySelector('.kasa-etiket') as HTMLElement).textContent = t('hud.kasa');
    this.degerEl = panel.querySelector('.kasa-deger') as HTMLDivElement;

    // Toz hapı: anlamı dokunmatikte de görünsün diye etiketli; dokununca kısa açıklama çıkar (B12)
    const toz = document.createElement('button');
    toz.type = 'button';
    toz.className = 'toz-pill';
    toz.title = t('hud.toz');
    toz.innerHTML = '<i aria-hidden="true"></i><span class="toz-yazi"><span class="toz-etiket"></span><span class="toz-deger">0</span></span>';
    (toz.querySelector('.toz-etiket') as HTMLElement).textContent = t('hud.tozKisa');
    this.tozEl = toz.querySelector('.toz-deger') as HTMLSpanElement;
    toz.addEventListener('pointerdown', (e) => e.stopPropagation());
    toz.addEventListener('click', (e) => {
      e.stopPropagation();
      this.bildirim(t('hud.tozBilgi'));
    });

    // Üst mesajlar tek sütunda: durum (mıknatıs), uyarı, ipucu, bildirim. Görünmeyen yer kaplamaz, hiçbiri çakışmaz (B08).
    this.ustYigin = document.createElement('div');
    this.ustYigin.className = 'ust-yigin';
    kok.appendChild(this.ustYigin);
    this.durumEl = document.createElement('div');
    this.durumEl.className = 'durum-yazi';
    this.durumEl.hidden = true;
    this.durumMetinEl = document.createElement('span');
    this.durumMetinEl.className = 'durum-metin';
    this.durumMetinEl.hidden = true;
    this.seriEl = document.createElement('span');
    this.seriEl.className = 'seri-rozet';
    this.seriEl.hidden = true;
    this.durumEl.append(this.durumMetinEl, this.seriEl);

    this.sesEl = document.createElement('button');
    this.sesEl.className = 'ses-dugme';
    const sesGuncelle = (kapali: boolean) => {
      this.sesEl.innerHTML = kapali ? SES_KAPALI : SES_ACIK;
      this.sesEl.setAttribute('aria-label', kapali ? t('hud.sesAc') : t('hud.sesKapat'));
      this.sesEl.dataset.kapali = kapali ? '1' : '0';
    };
    sesGuncelle(s.sesKapali);
    this.sesEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.sesEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const yeni = this.sesEl.dataset.kapali !== '1';
      sesGuncelle(yeni);
      s.sesDegisti(yeni);
    });
    ustSerit.append(toz, panel, this.sesEl);

    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'arti';
      el.setAttribute('aria-hidden', 'true');
      kok.appendChild(el);
      this.artilar.push({ el, yas: 99, omur: 1.2, yukselme: 90, x0: 0, y0: 0, x: 0, y: 0, tur: 'kasa', miktar: 0, vurgu: 0 });
    }

    this.afisEl = document.createElement('div');
    this.afisEl.className = 'afis';
    kok.appendChild(this.afisEl);

    this.ipucuEl = document.createElement('div');
    this.ipucuEl.className = 'ipucu';
    this.ipucuEl.textContent = t('hud.dokunIpucu');
    this.ipucuEl.hidden = true;

    this.uyariEl = document.createElement('div');
    this.uyariEl.className = 'uyari';
    this.uyariEl.setAttribute('role', 'status');
    this.uyariEl.hidden = true;

    this.bildirimEl = document.createElement('div');
    this.bildirimEl.className = 'bildirim';
    this.bildirimEl.setAttribute('role', 'status');
    this.bildirimEl.hidden = true;
    this.ustYigin.append(this.durumEl, this.uyariEl, this.ipucuEl, this.bildirimEl);
    window.addEventListener('resize', () => this.yiginDuzenle());

    const alt = document.createElement('div');
    alt.className = 'alt-serit';
    this.stokEl = document.createElement('div');
    this.stokEl.className = 'stok';
    this.stokEl.innerHTML = '<div class="stok-dolgu"></div><div class="stok-sonraki"></div><div class="stok-yazi"></div>';
    this.stokDolgu = this.stokEl.querySelector('.stok-dolgu') as HTMLDivElement;
    this.stokSonraki = this.stokEl.querySelector('.stok-sonraki') as HTMLDivElement;
    this.stokYazi = this.stokEl.querySelector('.stok-yazi') as HTMLDivElement;
    this.yukseltEl = document.createElement('button');
    this.yukseltEl.className = 'yukselt-dugme';
    this.yukseltEl.textContent = t('yuk.ac');
    this.rozetEl = document.createElement('span');
    this.rozetEl.className = 'rozet';
    this.rozetEl.hidden = true;
    this.yukseltEl.appendChild(this.rozetEl);
    this.yukseltEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.yukseltEl.addEventListener('click', (e) => {
      e.stopPropagation();
      s.yukseltAc();
    });
    this.gorevEl = document.createElement('button');
    this.gorevEl.className = 'gorev-dugme';
    this.gorevEl.innerHTML = GOREV_SIMGE;
    this.gorevEl.setAttribute('aria-label', t('gorev.ac'));
    this.gorevEl.title = t('gorev.ac');
    this.gorevRozetEl = document.createElement('span');
    this.gorevRozetEl.className = 'rozet';
    this.gorevRozetEl.hidden = true;
    this.gorevEl.appendChild(this.gorevRozetEl);
    this.gorevEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.gorevEl.addEventListener('click', (e) => {
      e.stopPropagation();
      s.gorevAc();
    });
    alt.append(this.gorevEl, this.stokEl, this.yukseltEl);
    kok.appendChild(alt);

    this.surumEl = document.createElement('div');
    this.surumEl.className = 'surum';
    this.surumMetni = t('hud.surum', { surum: s.surum });
    this.surumEl.textContent = this.surumMetni;
    kok.appendChild(this.surumEl);

    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal';
    this.modalEl.hidden = true;
    kok.appendChild(this.modalEl);
    document.addEventListener('keydown', (e) => {
      if (!this.modalEl.hidden && e.key === 'Escape') {
        e.preventDefault();
        this.modalKapat();
      }
    });

    this.olcumEl = s.olcumGoster ? document.createElement('div') : null;
    if (this.olcumEl) {
      this.olcumEl.className = 'olcum';
      kok.appendChild(this.olcumEl);
    }
    this.yiginDuzenle();
  }

  kasaAyarla(deger: number): void {
    this.sayac.ayarla(deger);
  }

  tozAyarla(toz: number): void {
    this.tozSayac.ayarla(toz);
  }

  stokAyarla(mevcut: number, kapasite: number, sonrakiOran: number, bedava: boolean): void {
    const metin = bedava ? t('hud.zaman') : `${t('hud.stok')} ${mevcut}/${kapasite}`;
    if (metin !== this.sonStok) {
      this.stokYazi.textContent = metin;
      this.sonStok = metin;
    }
    stilYaz(this.stokDolgu, 'width', `${bedava ? 100 : ((mevcut / Math.max(1, kapasite)) * 100).toFixed(1)}%`);
    stilYaz(this.stokSonraki, 'width', `${bedava || mevcut >= kapasite ? 0 : (sonrakiOran * 100).toFixed(1)}%`);
    this.stokEl.classList.toggle('bedava', bedava);
    this.stokEl.classList.toggle('bos', !bedava && mevcut < 1);
  }

  /** Alınabilir yükseltme sayısı (düğmede rozet). */
  rozet(n: number): void {
    if (n === this.sonRozet) return;
    this.sonRozet = n;
    this.rozetEl.hidden = n <= 0;
    this.rozetEl.textContent = String(n);
    this.yukseltEl.classList.toggle('hazir', n > 0);
  }

  /** Alınmayı bekleyen görev/başarım/giriş ödülü sayısı (Görevler düğmesinde rozet). */
  gorevRozet(n: number): void {
    if (n === this.sonGorevRozet) return;
    this.sonGorevRozet = n;
    this.gorevRozetEl.hidden = n <= 0;
    this.gorevRozetEl.textContent = String(n);
    this.gorevEl.classList.toggle('hazir', n > 0);
  }

  /** Üst sütundaki bir mesajı gösterir/gizler; gizlenen solup sonra yer kaplamaz. */
  private goster(el: HTMLElement, acik: boolean, sinif = 'gorunur'): void {
    const z = this.gizleZamanlayici.get(el);
    if (acik) {
      if (z !== undefined) {
        clearTimeout(z);
        this.gizleZamanlayici.delete(el);
      }
      el.hidden = false;
      el.classList.add(sinif);
      return;
    }
    // Zaten gizli ya da gizlenmekte: bekleyen gizlemeyi bozma (yoksa saydam öğe yer kaplamaya devam eder)
    if (el.hidden || z !== undefined) return;
    if (!el.classList.contains(sinif)) {
      el.hidden = true;
      return;
    }
    el.classList.remove(sinif);
    this.gizleZamanlayici.set(
      el,
      window.setTimeout(() => {
        this.gizleZamanlayici.delete(el);
        el.hidden = true;
      }, 350),
    );
  }

  /**
   * Üst sütunda aynı anda en çok 2 mesaj (kısa ekranda 1) görünür; öncelik: uyarı > bildirim > durum > ipucu (Y2).
   * Böylece 360x640 gibi ekranlarda sütun kapı bölgesine inmez. Görünmeyen bildirimin süresi işlemez.
   */
  private yiginDuzenle(): void {
    const sinir = window.innerHeight < 760 ? 1 : 2;
    const sira: [HTMLElement, boolean][] = [
      [this.uyariEl, this.uyariSure > 0],
      [this.bildirimEl, this.bildirimSure > 0],
      [this.durumEl, this.sonDurum !== null || this.sonSeri !== ''],
      [this.ipucuEl, !this.ipucuKalkti],
    ];
    let kalan = sinir;
    for (const [el, istenen] of sira) {
      const acik = istenen && kalan > 0;
      if (acik) kalan--;
      if (el === this.bildirimEl) this.bildirimGorunur = acik;
      this.goster(el, acik);
    }
  }

  /** Kayıt salt okunursa (daha yeni sürümün kaydı var) bir kez sakin bir bildirim; sürüm satırında kalıcı küçük not. */
  kayitKapali(kapali: boolean): void {
    if (!kapali || this.kayitUyarildi) return;
    this.kayitUyarildi = true;
    this.bildirim(t('hud.kayitKapali'));
    this.surumEl.textContent = `${this.surumMetni} · ${t('hud.kayitKapaliKisa')}`;
    this.surumEl.classList.add('uyar');
  }

  /** Üstte kısa, sakin bilgi şeridi (görev tamamlandı, başarım açıldı). */
  bildirim(metin: string): void {
    // Kısa ekranda (360x640 gibi) uzun bildirim 3 satıra inip kapıları örtmesin (Y2): cümlelere bölünüp sırayla gösterilir
    if (window.innerHeight < 760 && metin.length > 60) {
      const parcalar = metin.split(/(?<=[.!?…])\s+/).filter((p) => p.trim());
      if (parcalar.length > 1) {
        for (const p of parcalar) this.bildirim(p);
        return;
      }
    }
    if (this.bildirimSure > 0) {
      if (this.bildirimEl.textContent === metin || this.bildirimKuyrugu.includes(metin)) return;
      if (this.bildirimKuyrugu.length >= 4) this.bildirimKuyrugu.shift();
      this.bildirimKuyrugu.push(metin);
      // Sırada bekleyen varsa görünen okunacak kadar (1,6 sn; uzun metinde daha çok) kalır, sonra yerini verir
      this.bildirimSure = Math.min(this.bildirimSure, Math.max(0.3, this.bildirimEnAz - this.bildirimGecen));
      return;
    }
    metinYaz(this.bildirimEl, metin);
    this.bildirimGecen = 0;
    this.bildirimEnAz = Math.max(1.6, metin.length * 0.04);
    this.bildirimSure = Math.max(2.6, metin.length * 0.06);
    if (this.bildirimKuyrugu.length) this.bildirimSure = Math.min(this.bildirimSure, this.bildirimEnAz);
    this.yiginDuzenle();
  }

  get modalAcik(): boolean {
    return !this.modalEl.hidden;
  }

  /** Ekran koordinatında "+N" yazısı çıkarır. ust: açık panellerin üstünde (ödül geri bildirimi). */
  arti(miktar: number, x: number, y: number, toz = false, ust = false): void {
    const tur: ArtiTuru = toz ? (ust ? 'toz-ust' : 'toz') : ust ? 'kasa-ust' : 'kasa';
    x = Number.isFinite(x) ? Math.min(window.innerWidth, Math.max(0, x)) : window.innerWidth / 2;
    y = Number.isFinite(y) ? Math.min(window.innerHeight, Math.max(0, y)) : window.innerHeight / 2;
    if (!ust) {
      // Kısa sürede yakında çıkan aynı tür yazı varsa ona eklenir: on tane "+1" yerine tek "+10"
      for (const a of this.artilar) {
        if (a.tur === tur && a.yas < BIRLESME_SURESI && Math.abs(a.x0 - x) < BIRLESME_X && Math.abs(a.y0 - y) < BIRLESME_Y) {
          a.miktar += miktar;
          a.el.textContent = `+${sayiBicimle(a.miktar, sayiBicimi())}`;
          a.yas = Math.min(a.yas, 0.12);
          a.vurgu = 1;
          return;
        }
      }
    }
    this.yaziBaslat(tur, `+${sayiBicimle(miktar, sayiBicimi())}`, x, y, miktar, 1.2, 90, '');
  }

  private yaziBaslat(tur: ArtiTuru, metin: string, x: number, y: number, miktar: number, omur: number, yukselme: number, renk: string): void {
    const a = this.artilar[this.artiSira];
    this.artiSira = (this.artiSira + 1) % this.artilar.length;
    const toz = tur === 'toz' || tur === 'toz-ust';
    const ust = tur === 'kasa-ust' || tur === 'toz-ust';
    a.el.className = `arti${toz ? ' toz-arti' : ''}${ust ? ' ust' : ''}${tur === 'kademe' ? ' kademe-cip' : ''}`;
    a.el.textContent = metin;
    a.el.style.color = renk;
    a.tur = tur;
    a.miktar = miktar;
    a.yas = 0;
    a.omur = omur;
    a.yukselme = yukselme;
    a.vurgu = 0;
    // Ekran sınırına kısılır: kenardaki öğütücü ya da kamera dışı bir nokta (bir kez y=2095) yazıyı ekrandan atmasın
    const W = window.innerWidth;
    const H = window.innerHeight;
    const kenar = Math.min(48, W / 4);
    const kx = Number.isFinite(x) ? Math.min(W - kenar, Math.max(kenar, x)) : W / 2;
    const ky = Number.isFinite(y) ? Math.min(H - 36, Math.max(yukselme + 40, y)) : H / 2;
    a.x0 = kx;
    a.y0 = ky;
    a.x = tur === 'kademe' ? kx : Math.min(W - kenar, Math.max(kenar, kx + (Math.random() - 0.5) * 40));
    a.y = ky;
  }

  /** Ekranın ortasında büyük, kısa süreli yazı (güç, büyük birleşme). ust: açık panellerin üstünde. */
  afis(metin: string, renk: string, ust = false): void {
    this.afisEl.classList.toggle('ust', ust);
    this.afisEl.textContent = metin;
    this.afisEl.style.color = doygunRenk(renk);
    this.afisSure = AFIS_SURESI;
    // Dar ekranda uzun afiş ("GLİF PATLAMASI!") kenara değmesin: en büyük ölçekte (×1,1) bile genişliğe sığacak boyut
    this.afisEl.style.fontSize = '';
    const genislik = this.afisEl.offsetWidth;
    const sigan = (window.innerWidth - 24) / 1.1;
    if (genislik > sigan) this.afisEl.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(this.afisEl).fontSize) * (sigan / genislik))}px`;
  }

  /** Nişan serisi rozeti: yalnızca seri ≥ 3 (bonus varken) küçük, sakin "SERİ n · +%x" (durum satırında). */
  seriRozeti(seri: number, carpan: number): void {
    const yuzde = Math.round((carpan - 1) * 100);
    const metin = seri >= 3 && yuzde > 0 ? `${t('seri.yazi', { n: seri })} · +${t('yuk.yuzde', { n: yuzde })}` : '';
    if (metin === this.sonSeri) return;
    this.sonSeri = metin;
    if (metin) metinYaz(this.seriEl, metin);
    this.seriEl.hidden = !metin;
    this.yiginDuzenle();
  }

  /**
   * Birleşme kademesi bildirimi (B10): 5 ve üstü büyük afiş; daha küçükler birleşmenin yanında küçük, kısa yazı.
   * konum: birleşmenin ekran koordinatı.
   */
  kademe(k: number, renk: string, konum: { x: number; y: number }): void {
    const metin = t('hud.kademe', { k });
    if (k >= BUYUK_AFIS_KADEMESI) {
      this.afis(metin, renk);
      return;
    }
    const x = Math.min(window.innerWidth - 64, Math.max(64, konum.x));
    const y = Math.min(window.innerHeight - 120, Math.max(130, konum.y - 18));
    this.yaziBaslat('kademe', metin, x, y, 0, 0.9, 36, doygunRenk(renk, 0.62));
  }

  durumYazisi(metin: string | null): void {
    if (metin === this.sonDurum) return;
    this.sonDurum = metin;
    if (metin) metinYaz(this.durumMetinEl, metin);
    this.durumMetinEl.hidden = !metin;
    this.yiginDuzenle();
  }

  ipucuGizle(): void {
    if (this.ipucuKalkti) return;
    this.ipucuKalkti = true;
    this.ipucuEl.classList.add('gizli');
    this.yiginDuzenle();
  }

  uyari(metin: string): void {
    // Uyarı ancak oyuncu dokununca çıkar: ipucu artık gereksiz, üst sütunu kalabalıklaştırmasın
    this.ipucuGizle();
    metinYaz(this.uyariEl, metin);
    this.uyariSure = 1.8;
    this.yiginDuzenle();
  }

  private modalKapat(): void {
    if (this.modalEl.hidden) return;
    this.modalEl.hidden = true;
    const f = this.modalKapaninca;
    this.modalKapaninca = null;
    f?.();
  }

  modal(baslik: string, satirlar: string[], kapaninca?: () => void): void {
    this.modalKapaninca = kapaninca ?? null;
    this.modalEl.textContent = '';
    const kutu = document.createElement('div');
    kutu.className = 'modal-kutu';
    kutu.setAttribute('role', 'dialog');
    kutu.setAttribute('aria-modal', 'true');
    kutu.setAttribute('aria-labelledby', 'modal-baslik');
    const h = document.createElement('h2');
    h.id = 'modal-baslik';
    h.textContent = baslik;
    kutu.appendChild(h);
    for (const s of satirlar) {
      const p = document.createElement('p');
      p.textContent = s;
      kutu.appendChild(p);
    }
    const d = document.createElement('button');
    d.textContent = t('hud.tamam');
    d.addEventListener('pointerdown', (e) => e.stopPropagation());
    d.addEventListener('click', () => this.modalKapat());
    kutu.appendChild(d);
    this.modalEl.appendChild(kutu);
    this.modalEl.hidden = false;
    d.focus({ preventScroll: true });
  }

  olcum(metin: string): void {
    if (this.olcumEl) this.olcumEl.textContent = metin;
  }

  guncelle(dt: number): void {
    const b = sayiBicimi();
    const metin = sayiBicimle(this.sayac.guncelle(dt), b);
    if (metin !== this.sonMetin) {
      this.degerEl.textContent = metin;
      this.sonMetin = metin;
    }
    const tm = sayiBicimle(this.tozSayac.guncelle(dt), b);
    if (tm !== this.sonToz) {
      this.tozEl.textContent = tm;
      this.sonToz = tm;
    }
    const n = this.sayac.nabiz;
    stilYaz(this.degerEl, 'transform', n > 0 ? `scale(${(1 + n * 0.18).toFixed(3)})` : '');
    for (const a of this.artilar) {
      if (a.yas > a.omur) continue;
      a.yas += dt;
      a.vurgu = Math.max(0, a.vurgu - dt * 5);
      const k = Math.min(1, a.yas / a.omur);
      a.el.style.opacity = String(k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      a.el.style.transform = `translate(-50%, 0) translate(${a.x}px, ${a.y - k * a.yukselme}px) scale(${1 + (1 - k) * 0.3 + a.vurgu * 0.25})`;
      if (a.yas > a.omur) a.el.style.opacity = '0';
    }
    if (this.afisSure > 0) {
      this.afisSure -= dt;
      const k = 1 - this.afisSure / AFIS_SURESI;
      this.afisEl.style.opacity = String(k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.6) / 0.4));
      this.afisEl.style.transform = `translate(-50%, -50%) scale(${k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : 1.1 - k * 0.1})`;
      if (this.afisSure <= 0) this.afisEl.style.opacity = '0';
    }
    if (this.uyariSure > 0) {
      this.uyariSure -= dt;
      if (this.uyariSure <= 0) this.yiginDuzenle();
    }
    if (this.bildirimSure > 0 && this.bildirimGorunur) {
      this.bildirimSure -= dt;
      this.bildirimGecen += dt;
      if (this.bildirimSure <= 0) {
        const sonraki = this.bildirimKuyrugu.shift();
        if (sonraki !== undefined) this.bildirim(sonraki);
        else this.yiginDuzenle();
      }
    }
  }
}
