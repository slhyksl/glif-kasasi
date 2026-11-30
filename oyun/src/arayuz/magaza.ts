// Ajan 16 — Yükseltme mağazası (alt çekmece). Satın alınan şey ve bedeli her zaman açıkça görünür.
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import type { YukseltmeId } from '../veri';

export interface KartBilgisi {
  id: YukseltmeId;
  seviye: number;
  maliyet: number | null;
  birim: 'kasa' | 'toz';
  alinabilir: boolean;
  simdi: string;
  sonra: string;
}

const SIMGE: Record<YukseltmeId, string> = {
  deger: '<circle cx="12" cy="13" r="7"/><path d="M12 9v8M9 12l3-3 3 3"/>',
  kapi: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M12 9v6M9 12h6"/>',
  kapasite: '<ellipse cx="12" cy="7" rx="7" ry="2.5"/><path d="M5 7v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V7M5 12v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5"/>',
  dolum: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  itici: '<path d="M3 17h18M6 13h9l3-4"/><path d="M15 6l3 3-3 3"/>',
  ogutucu: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  guc: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  otomatik: '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
};

export class Magaza {
  private readonly kok: HTMLDivElement;
  private readonly liste: HTMLDivElement;
  private readonly bakiyeEl: HTMLSpanElement;
  private readonly tozEl: HTMLSpanElement;

  constructor(
    ust: HTMLElement,
    private readonly bilgi: () => { kartlar: KartBilgisi[]; bakiye: number; toz: number },
    private readonly satinAl: (id: YukseltmeId) => boolean,
  ) {
    this.kok = document.createElement('div');
    this.kok.className = 'magaza';
    this.kok.hidden = true;
    const kutu = document.createElement('div');
    kutu.className = 'magaza-kutu';
    const bas = document.createElement('div');
    bas.className = 'magaza-ust';
    const h = document.createElement('h2');
    h.textContent = t('yuk.baslik');
    this.bakiyeEl = document.createElement('span');
    this.bakiyeEl.className = 'bakiye';
    this.tozEl = document.createElement('span');
    this.tozEl.className = 'bakiye-toz';
    const kapat = document.createElement('button');
    kapat.className = 'magaza-kapat';
    kapat.textContent = '×';
    kapat.setAttribute('aria-label', t('yuk.kapat'));
    kapat.addEventListener('click', () => this.kapat());
    bas.append(h, this.bakiyeEl, this.tozEl, kapat);
    this.liste = document.createElement('div');
    kutu.append(bas, this.liste);
    this.kok.appendChild(kutu);
    // Arka plana dokununca kapanır; olay oyuna geçmez
    this.kok.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === this.kok) this.kapat();
    });
    ust.appendChild(this.kok);
  }

  get acik(): boolean {
    return !this.kok.hidden;
  }

  ac(): void {
    this.kok.hidden = false;
    this.yenile();
  }

  kapat(): void {
    this.kok.hidden = true;
  }

  yenile(): void {
    if (!this.acik) return;
    const b = sayiBicimi();
    const v = this.bilgi();
    this.bakiyeEl.textContent = `● ${sayiBicimle(v.bakiye, b)}`;
    this.tozEl.textContent = `◆ ${sayiBicimle(v.toz, b)}`;
    this.liste.textContent = '';
    for (const k of v.kartlar) {
      const kart = document.createElement('div');
      kart.className = 'kart';
      const simge = document.createElement('div');
      simge.className = `simge${k.birim === 'toz' ? ' toz' : ''}`;
      simge.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SIMGE[k.id]}</svg>`;
      const yazi = document.createElement('div');
      const h = document.createElement('h3');
      h.textContent = t(`yuk.${k.id}.ad`);
      const sv = document.createElement('small');
      sv.textContent = t('yuk.seviye', { n: k.seviye });
      h.appendChild(sv);
      const p = document.createElement('p');
      p.textContent = t(`yuk.${k.id}.aciklama`, { simdi: k.simdi, sonra: k.sonra });
      yazi.append(h, p);
      const d = document.createElement('button');
      d.className = k.birim === 'toz' ? 'toz' : '';
      if (k.maliyet === null) {
        d.textContent = t('yuk.enUst');
        d.disabled = true;
      } else {
        d.textContent = `${k.birim === 'toz' ? '◆' : '●'} ${sayiBicimle(k.maliyet, b)}`;
        d.disabled = !k.alinabilir;
        d.addEventListener('click', () => {
          if (this.satinAl(k.id)) this.yenile();
        });
      }
      kart.append(simge, yazi, d);
      this.liste.appendChild(kart);
    }
  }
}
