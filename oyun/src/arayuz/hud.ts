// Ajan 16 — Ana oyun ekranının üst katmanı: kasa, toz, stok, yükselt düğmesi, afişler, artı yazıları.
// Ajan 14 (tur 1): Görevler düğmesi + rozet, kısa bildirim şeridi, modal kapanınca geri çağrı.
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import { Sayac } from '../efekt/sayac';

const SES_ACIK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const GOREV_SIMGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8-4.2-4.1 5.8-.8z"/></svg>';
const SES_KAPALI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

interface ArtiYazi {
  el: HTMLDivElement;
  yas: number;
  x: number;
  y: number;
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
  private modalKapaninca: (() => void) | null = null;
  private readonly afisEl: HTMLDivElement;
  private readonly durumEl: HTMLDivElement;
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

  constructor(kok: HTMLElement, s: HudSecenek) {
    kok.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'kasa-panel';
    panel.innerHTML = `<div class="kasa-simge"></div><div class="kasa-yazi"><span class="kasa-etiket"></span><div class="kasa-deger">0</div></div>`;
    (panel.querySelector('.kasa-etiket') as HTMLElement).textContent = t('hud.kasa');
    this.degerEl = panel.querySelector('.kasa-deger') as HTMLDivElement;
    kok.appendChild(panel);

    const toz = document.createElement('div');
    toz.className = 'toz-pill';
    toz.title = t('hud.toz');
    toz.innerHTML = '<i></i><span>0</span>';
    this.tozEl = toz.querySelector('span') as HTMLSpanElement;
    kok.appendChild(toz);

    this.durumEl = document.createElement('div');
    this.durumEl.className = 'durum-yazi';
    kok.appendChild(this.durumEl);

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
    kok.appendChild(this.sesEl);

    for (let i = 0; i < 18; i++) {
      const el = document.createElement('div');
      el.className = 'arti';
      kok.appendChild(el);
      this.artilar.push({ el, yas: 99, x: 0, y: 0 });
    }

    this.afisEl = document.createElement('div');
    this.afisEl.className = 'afis';
    kok.appendChild(this.afisEl);

    this.ipucuEl = document.createElement('div');
    this.ipucuEl.className = 'ipucu';
    this.ipucuEl.textContent = t('hud.dokunIpucu');
    kok.appendChild(this.ipucuEl);

    this.uyariEl = document.createElement('div');
    this.uyariEl.className = 'uyari';
    kok.appendChild(this.uyariEl);

    this.bildirimEl = document.createElement('div');
    this.bildirimEl.className = 'bildirim';
    this.bildirimEl.setAttribute('role', 'status');
    kok.appendChild(this.bildirimEl);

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

    const surumEl = document.createElement('div');
    surumEl.className = 'surum';
    surumEl.textContent = t('hud.surum', { surum: s.surum });
    kok.appendChild(surumEl);

    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal';
    this.modalEl.hidden = true;
    kok.appendChild(this.modalEl);

    this.olcumEl = s.olcumGoster ? document.createElement('div') : null;
    if (this.olcumEl) {
      this.olcumEl.className = 'olcum';
      kok.appendChild(this.olcumEl);
    }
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
    this.stokDolgu.style.width = `${bedava ? 100 : (mevcut / Math.max(1, kapasite)) * 100}%`;
    this.stokSonraki.style.width = `${bedava || mevcut >= kapasite ? 0 : sonrakiOran * 100}%`;
    this.stokEl.classList.toggle('bedava', bedava);
    this.stokEl.classList.toggle('bos', !bedava && mevcut < 1);
  }

  /** Alınabilir yükseltme sayısı (düğmede rozet). */
  rozet(n: number): void {
    this.rozetEl.hidden = n <= 0;
    this.rozetEl.textContent = String(n);
    this.yukseltEl.classList.toggle('hazir', n > 0);
  }

  /** Alınmayı bekleyen görev/başarım/giriş ödülü sayısı (Görevler düğmesinde rozet). */
  gorevRozet(n: number): void {
    this.gorevRozetEl.hidden = n <= 0;
    this.gorevRozetEl.textContent = String(n);
    this.gorevEl.classList.toggle('hazir', n > 0);
  }

  /** Üstte kısa, sakin bilgi şeridi (görev tamamlandı, başarım açıldı). */
  bildirim(metin: string): void {
    this.bildirimEl.textContent = metin;
    this.bildirimEl.classList.add('gorunur');
    this.bildirimSure = 2.6;
  }

  get modalAcik(): boolean {
    return !this.modalEl.hidden;
  }

  /** Ekran koordinatında "+N" yazısı çıkarır. ust: açık panellerin üstünde (ödül geri bildirimi). */
  arti(miktar: number, x: number, y: number, toz = false, ust = false): void {
    const a = this.artilar[this.artiSira];
    this.artiSira = (this.artiSira + 1) % this.artilar.length;
    a.el.textContent = `+${sayiBicimle(miktar, sayiBicimi())}`;
    a.el.classList.toggle('toz-arti', toz);
    a.el.classList.toggle('ust', ust);
    a.yas = 0;
    a.x = x + (Math.random() - 0.5) * 40;
    a.y = y;
  }

  /** Ekranın ortasında büyük, kısa süreli yazı (güç, birleşme). ust: açık panellerin üstünde. */
  afis(metin: string, renk: string, ust = false): void {
    this.afisEl.classList.toggle('ust', ust);
    this.afisEl.textContent = metin;
    this.afisEl.style.color = renk;
    this.afisSure = 1.3;
  }

  durumYazisi(metin: string | null): void {
    if (metin) this.durumEl.textContent = metin;
    this.durumEl.classList.toggle('gorunur', !!metin);
  }

  ipucuGizle(): void {
    this.ipucuEl.classList.add('gizli');
  }

  uyari(metin: string): void {
    this.uyariEl.textContent = metin;
    this.uyariEl.classList.add('gorunur');
    this.uyariSure = 1.8;
  }

  modal(baslik: string, satirlar: string[], kapaninca?: () => void): void {
    this.modalKapaninca = kapaninca ?? null;
    this.modalEl.textContent = '';
    const kutu = document.createElement('div');
    kutu.className = 'modal-kutu';
    const h = document.createElement('h2');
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
    d.addEventListener('click', () => {
      this.modalEl.hidden = true;
      const f = this.modalKapaninca;
      this.modalKapaninca = null;
      f?.();
    });
    kutu.appendChild(d);
    this.modalEl.appendChild(kutu);
    this.modalEl.hidden = false;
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
    this.degerEl.style.transform = n > 0 ? `scale(${1 + n * 0.18})` : '';
    for (const a of this.artilar) {
      if (a.yas > 1.2) continue;
      a.yas += dt;
      const k = a.yas / 1.2;
      a.el.style.opacity = String(k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      a.el.style.transform = `translate(-50%, 0) translate(${a.x}px, ${a.y - k * 90}px) scale(${1 + (1 - k) * 0.3})`;
      if (a.yas > 1.2) a.el.style.opacity = '0';
    }
    if (this.afisSure > 0) {
      this.afisSure -= dt;
      const k = 1 - this.afisSure / 1.3;
      this.afisEl.style.opacity = String(k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.6) / 0.4));
      this.afisEl.style.transform = `translate(-50%, -50%) scale(${k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : 1.1 - k * 0.1})`;
      if (this.afisSure <= 0) this.afisEl.style.opacity = '0';
    }
    if (this.uyariSure > 0) {
      this.uyariSure -= dt;
      if (this.uyariSure <= 0) this.uyariEl.classList.remove('gorunur');
    }
    if (this.bildirimSure > 0) {
      this.bildirimSure -= dt;
      if (this.bildirimSure <= 0) this.bildirimEl.classList.remove('gorunur');
    }
  }
}
