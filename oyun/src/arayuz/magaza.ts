// Ajan 16 — Yükseltme mağazası (alt çekmece). Satın alınan şey ve bedeli her zaman açıkça görünür.
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import type { YukseltmeId } from '../veri';
import { diyalogYap, metinYaz, ozellikYaz, type Diyalog } from './dom';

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

/** Kartın açıklama satırı. En üst seviyede (ya da değer değişmiyorsa) yalnızca şimdiki değer yazılır. */
export function kartAciklamasi(k: Pick<KartBilgisi, 'id' | 'maliyet' | 'simdi' | 'sonra'>): string {
  const d = k.maliyet === null || k.simdi === k.sonra ? k.simdi : `${k.simdi} → ${k.sonra}`;
  return t(`yuk.${k.id}.aciklama`, { d });
}

interface KartOgeleri {
  kart: HTMLDivElement;
  sv: HTMLElement;
  aciklama: HTMLParagraphElement;
  dugme: HTMLButtonElement;
}

/**
 * Mağaza çekmecesi. Kartlar ve düğmeler bir kez kurulur, sonra yerinde güncellenir (yalnızca değişen metin/özellik
 * yazılır). Böylece basılı tutulan düğme yenilemede yok olmaz (B01), odak ve kaydırma korunur.
 */
export class Magaza {
  private readonly kok: HTMLDivElement;
  private readonly liste: HTMLDivElement;
  private readonly bakiyeEl: HTMLSpanElement;
  private readonly tozEl: HTMLSpanElement;
  private readonly kartlar = new Map<YukseltmeId, KartOgeleri>();
  private readonly diyalog: Diyalog;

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
    this.liste.className = 'magaza-liste';
    kutu.append(bas, this.liste);
    this.kok.appendChild(kutu);
    this.diyalog = diyalogYap(this.kok, kutu, h, () => this.kapat());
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
    if (this.acik) return;
    this.kok.hidden = false;
    this.yenile();
    this.diyalog.acildi();
  }

  kapat(): void {
    if (!this.acik) return;
    this.kok.hidden = true;
    this.diyalog.kapandi();
  }

  private kartKur(id: YukseltmeId, birim: KartBilgisi['birim']): KartOgeleri {
    const kart = document.createElement('div');
    kart.className = 'kart';
    kart.dataset.id = id;
    const simge = document.createElement('div');
    simge.className = `simge${birim === 'toz' ? ' toz' : ''}`;
    simge.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIMGE[id]}</svg>`;
    const yazi = document.createElement('div');
    const h = document.createElement('h3');
    const ad = document.createElement('span');
    ad.textContent = t(`yuk.${id}.ad`);
    const sv = document.createElement('small');
    h.append(ad, sv);
    const aciklama = document.createElement('p');
    yazi.append(h, aciklama);
    const dugme = document.createElement('button');
    if (birim === 'toz') dugme.className = 'toz';
    // Tek dinleyici, düğme kalıcı: yenileme basışı bölmez
    dugme.addEventListener('click', () => {
      if (this.satinAl(id)) this.yenile();
    });
    kart.append(simge, yazi, dugme);
    this.liste.appendChild(kart);
    const o = { kart, sv, aciklama, dugme };
    this.kartlar.set(id, o);
    return o;
  }

  yenile(): void {
    if (!this.acik) return;
    const b = sayiBicimi();
    const v = this.bilgi();
    metinYaz(this.bakiyeEl, `● ${sayiBicimle(v.bakiye, b)}`);
    metinYaz(this.tozEl, `◆ ${sayiBicimle(v.toz, b)}`);
    for (const k of v.kartlar) {
      const o = this.kartlar.get(k.id) ?? this.kartKur(k.id, k.birim);
      const enUst = k.maliyet === null;
      metinYaz(o.sv, t('yuk.seviye', { n: k.seviye }));
      metinYaz(o.aciklama, kartAciklamasi(k));
      const fiyat = k.maliyet === null ? t('yuk.enUst') : `${k.birim === 'toz' ? '◆' : '●'} ${sayiBicimle(k.maliyet, b)}`;
      metinYaz(o.dugme, fiyat);
      ozellikYaz(o.dugme, 'aria-label', `${t(`yuk.${k.id}.ad`)}: ${fiyat}`);
      const kapali = enUst || !k.alinabilir;
      if (o.dugme.disabled !== kapali) o.dugme.disabled = kapali;
      if (o.kart.classList.contains('en-ust') !== enUst) o.kart.classList.toggle('en-ust', enUst);
    }
  }
}
