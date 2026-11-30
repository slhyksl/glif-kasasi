// Ajan 16 — Ana oyun ekranının üst katmanı: kasa sayacı, artı yazıları, ses düğmesi, ipucu.
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import { Sayac } from '../efekt/sayac';

const SES_ACIK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SES_KAPALI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

interface ArtiYazi {
  el: HTMLDivElement;
  yas: number;
  x: number;
  y: number;
}

export class Hud {
  private readonly degerEl: HTMLDivElement;
  private readonly ipucuEl: HTMLDivElement;
  private readonly uyariEl: HTMLDivElement;
  private readonly sesEl: HTMLButtonElement;
  private readonly olcumEl: HTMLDivElement | null;
  private readonly sayac = new Sayac();
  private readonly artilar: ArtiYazi[] = [];
  private artiSira = 0;
  private uyariSure = 0;
  private sonMetin = '';

  constructor(kok: HTMLElement, surum: string, sesKapali: boolean, olcumGoster: boolean, sesDegisti: (kapali: boolean) => void) {
    kok.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'kasa-panel';
    panel.innerHTML = `<div class="kasa-simge"></div><div class="kasa-yazi"><span class="kasa-etiket"></span><div class="kasa-deger">0</div></div>`;
    (panel.querySelector('.kasa-etiket') as HTMLElement).textContent = t('hud.kasa');
    this.degerEl = panel.querySelector('.kasa-deger') as HTMLDivElement;
    kok.appendChild(panel);

    this.sesEl = document.createElement('button');
    this.sesEl.className = 'ses-dugme';
    const sesGuncelle = (kapali: boolean) => {
      this.sesEl.innerHTML = kapali ? SES_KAPALI : SES_ACIK;
      this.sesEl.setAttribute('aria-label', kapali ? t('hud.sesAc') : t('hud.sesKapat'));
      this.sesEl.dataset.kapali = kapali ? '1' : '0';
    };
    sesGuncelle(sesKapali);
    this.sesEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.sesEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const yeni = this.sesEl.dataset.kapali !== '1';
      sesGuncelle(yeni);
      sesDegisti(yeni);
    });
    kok.appendChild(this.sesEl);

    for (let i = 0; i < 14; i++) {
      const el = document.createElement('div');
      el.className = 'arti';
      kok.appendChild(el);
      this.artilar.push({ el, yas: 99, x: 0, y: 0 });
    }

    this.ipucuEl = document.createElement('div');
    this.ipucuEl.className = 'ipucu';
    this.ipucuEl.textContent = t('hud.dokunIpucu');
    kok.appendChild(this.ipucuEl);

    this.uyariEl = document.createElement('div');
    this.uyariEl.className = 'uyari';
    kok.appendChild(this.uyariEl);

    const surumEl = document.createElement('div');
    surumEl.className = 'surum';
    surumEl.textContent = t('hud.surum', { surum });
    kok.appendChild(surumEl);

    this.olcumEl = olcumGoster ? document.createElement('div') : null;
    if (this.olcumEl) {
      this.olcumEl.className = 'olcum';
      kok.appendChild(this.olcumEl);
    }
  }

  kasaAyarla(deger: number): void {
    this.sayac.ayarla(deger);
  }

  /** Ekran koordinatında "+N" yazısı çıkarır. */
  arti(miktar: number, x: number, y: number): void {
    const a = this.artilar[this.artiSira];
    this.artiSira = (this.artiSira + 1) % this.artilar.length;
    a.el.textContent = `+${sayiBicimle(miktar, sayiBicimi())}`;
    a.yas = 0;
    a.x = x + (Math.random() - 0.5) * 40;
    a.y = y;
  }

  ipucuGizle(): void {
    this.ipucuEl.classList.add('gizli');
  }

  uyari(metin: string): void {
    this.uyariEl.textContent = metin;
    this.uyariEl.classList.add('gorunur');
    this.uyariSure = 1.6;
  }

  olcum(metin: string): void {
    if (this.olcumEl) this.olcumEl.textContent = metin;
  }

  guncelle(dt: number): void {
    const gosterilen = this.sayac.guncelle(dt);
    const metin = sayiBicimle(gosterilen, sayiBicimi());
    if (metin !== this.sonMetin) {
      this.degerEl.textContent = metin;
      this.sonMetin = metin;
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
    if (this.uyariSure > 0) {
      this.uyariSure -= dt;
      if (this.uyariSure <= 0) this.uyariEl.classList.remove('gorunur');
    }
  }
}
