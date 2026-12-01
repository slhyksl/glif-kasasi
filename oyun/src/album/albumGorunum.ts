// Ajan 07 (tur 4) — Albüm sekmesi (Görevler panelinin dördüncü sekmesi): 6 aile sütunu × 10 kademe satırı.
// Dar ekran (360 px) için sütunlar aile: 30 px + 6 × ≥44 px. Yuvaya dokununca alttaki yapışkan şeritte bilgi ve eylem
// (mühür aç / cilala) çıkar. DOM bir kez kurulur; durum her yenilemede yerinde güncellenir.
import './album.css';
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import { GLIFLER } from '../veri';
import { metinYaz, ozellikYaz } from '../arayuz/dom';
import type { AlbumPanelVerisi } from './album';
import { albumResimleri } from './kucukResim';

export interface AlbumEylemleri {
  muhurAc(aile: number): boolean;
  cilala(aile: number, kademe: number): boolean;
  /** Başarılı işlem: (x, y) düğmenin ekran konumu. */
  basarili(tur: 'muhur' | 'cila', aile: number, kademe: number, x: number, y: number): void;
  basarisiz(): void;
}

type YuvaHali = 'kilitli' | 'yok' | 'var' | 'cilali';

function el<K extends keyof HTMLElementTagNameMap>(etiket: K, sinif?: string, metin?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin !== undefined) e.textContent = metin;
  return e;
}

const aileAdi = (a: number): string => t(GLIFLER.aileler[a]?.adAnahtari ?? `aile.${a}`);
const sayi = (n: number): string => sayiBicimle(n, sayiBicimi());

function yuvaHali(v: AlbumPanelVerisi, aile: number, kademe: number): YuvaHali {
  const a = v.aileler[aile];
  const b = 1 << (kademe - 1);
  if (!a.acik) return 'kilitli';
  if (a.cila & b) return 'cilali';
  return a.kesif & b ? 'var' : 'yok';
}

export class AlbumGorunumu {
  /** Seçili yuva (sekme değişse de korunur). */
  private secim: { aile: number; kademe: number } | null = null;
  /** Alttaki düğmenin şu anki işi. */
  private eylemTuru: 'muhur' | 'cila' | null = null;

  constructor(private readonly e: AlbumEylemleri) {}

  /** Sekme içeriğini kurar; yerinde güncelleyen işlevi döndürür. */
  kur(kap: HTMLElement, ilk: AlbumPanelVerisi): (v: AlbumPanelVerisi) => void {
    const resim = albumResimleri();
    const kok = el('div', 'album');
    const ozet = el('p', 'gorev-ozet album-ozet');
    const izgara = el('div', 'album-izgara');
    izgara.appendChild(el('div', 'album-kose'));
    const basliklar: HTMLButtonElement[] = [];
    ilk.aileler.forEach((_, a) => {
      const d = el('button', 'album-aile');
      d.type = 'button';
      d.style.setProperty('--aile', GLIFLER.aileler[a]?.metal ?? '#888');
      d.append(el('span', 'album-nokta'), el('span', 'album-ad', aileAdi(a)));
      d.addEventListener('click', () => this.sec(a, 1, guncelle));
      izgara.appendChild(d);
      basliklar.push(d);
    });
    const satirAdlari: HTMLDivElement[] = [];
    const yuvalar: { d: HTMLButtonElement; img: HTMLImageElement; aile: number; kademe: number }[] = [];
    for (let k = 1; k <= ilk.kademeSayisi; k++) {
      const ad = el('div', 'album-satir-ad', t('album.kademeKisa', { k }));
      izgara.appendChild(ad);
      satirAdlari.push(ad);
      ilk.aileler.forEach((_, a) => {
        const d = el('button', 'album-yuva');
        d.type = 'button';
        d.style.setProperty('--aile', GLIFLER.aileler[a]?.metal ?? '#888');
        const img = el('img');
        img.alt = '';
        img.width = img.height = 34;
        img.decoding = 'async';
        img.draggable = false;
        d.appendChild(img);
        d.addEventListener('click', () => this.sec(a, k, guncelle));
        izgara.appendChild(d);
        yuvalar.push({ d, img, aile: a, kademe: k });
      });
    }
    const ayrinti = el('div', 'album-ayrinti');
    ayrinti.setAttribute('aria-live', 'polite');
    const yazi = el('div', 'album-ayrinti-yazi');
    const baslik = el('strong');
    const metin = el('span');
    yazi.append(baslik, metin);
    const eylem = el('button', 'gorev-al album-eylem');
    eylem.type = 'button';
    eylem.addEventListener('click', () => this.eylem(eylem));
    ayrinti.append(yazi, eylem);
    const not = el('p', 'gorev-not', t('album.not', { t: sayi(ilk.sutunTozu), y: ilk.sutunYuzde }));
    kok.append(ozet, izgara, ayrinti, not);
    kap.appendChild(kok);

    let son = ilk;
    const guncelle = (v: AlbumPanelVerisi = son) => {
      son = v;
      if (this.secim === null) {
        const m = v.aileler.findIndex((a) => !a.acik);
        if (m >= 0) this.secim = { aile: m, kademe: 1 };
      }
      metinYaz(ozet, t('album.ozet', { a: v.kesifSayisi, b: v.toplamYuva, y: v.bonusYuzde }));
      v.aileler.forEach((a, i) => {
        const d = basliklar[i];
        ozellikYaz(d, 'class', `album-aile${a.acik ? '' : ' kilitli'}${a.tamam ? ' tamam' : ''}${a.muhur === 'hazir' ? ' hazir' : ''}${this.secim?.aile === i ? ' secili' : ''}`);
        ozellikYaz(d, 'aria-label', a.tamam ? `${aileAdi(i)} — ${t('album.tamamAile')}` : a.acik ? aileAdi(i) : `${aileAdi(i)} — ${t('album.durum.kilitli')}`);
      });
      v.satirTamam.forEach((tamam, k) => ozellikYaz(satirAdlari[k], 'class', `album-satir-ad${tamam ? ' tamam' : ''}`));
      for (const y of yuvalar) {
        const hal = yuvaHali(v, y.aile, y.kademe);
        const secili = this.secim?.aile === y.aile && this.secim.kademe === y.kademe;
        ozellikYaz(y.d, 'class', `album-yuva ${hal}${secili ? ' secili' : ''}`);
        ozellikYaz(y.d, 'aria-pressed', secili ? 'true' : 'false');
        ozellikYaz(y.d, 'aria-label', t('album.yuva', { ad: aileAdi(y.aile), k: y.kademe, durum: t(`album.durum.${hal}`) }));
        const r = resim[y.aile]?.[y.kademe - 1];
        ozellikYaz(y.img, 'src', (hal === 'var' || hal === 'cilali' ? r?.renk : r?.siluet) || null);
      }
      this.ayrintiYaz(v, baslik, metin, eylem);
    };
    guncelle(ilk);
    return guncelle;
  }

  private sec(aile: number, kademe: number, guncelle: () => void): void {
    this.secim = { aile, kademe };
    guncelle();
  }

  private ayrintiYaz(v: AlbumPanelVerisi, baslik: HTMLElement, metin: HTMLElement, eylem: HTMLButtonElement): void {
    const s = this.secim;
    let b = '';
    let m = t('album.secMetin');
    let dugme: string | null = null;
    let etkin = false;
    if (s) {
      const a = v.aileler[s.aile];
      const ad = aileAdi(s.aile);
      if (!a.acik) {
        b = t('album.muhurBaslik', { ad });
        if (a.muhur === 'sira') {
          const once = v.aileler.findIndex((x) => !x.acik);
          m = t('album.muhurSira', { ad: aileAdi(once) });
        } else {
          m = `${t('album.muhurKosul', { m: sayi(Math.min(v.toplamKazanc, a.esik)), e: sayi(a.esik), t: sayi(a.muhurTozu) })}\n${t('album.muhurEtki', { n: a.birde, ad })}`;
          dugme = t('album.muhurAc');
          etkin = a.muhur === 'hazir';
        }
      } else {
        const hal = yuvaHali(v, s.aile, s.kademe);
        b = `${ad} · ${t('album.kademe', { k: s.kademe })}`;
        if (hal === 'yok') m = s.kademe === 1 ? t('album.yokMetin1') : t('album.yokMetin', { k: s.kademe });
        else if (hal === 'cilali') m = t('album.cilaliMetin', { y: v.cilaYuzde });
        else {
          const bedel = v.cilaBedeli[s.kademe - 1];
          m = t('album.cilaMetin', { t: sayi(bedel), y: v.cilaYuzde });
          dugme = t('album.cilala');
          etkin = v.toz >= bedel;
        }
      }
    }
    metinYaz(baslik, b);
    baslik.hidden = !b;
    metinYaz(metin, m);
    this.eylemTuru = dugme === null ? null : s && !v.aileler[s.aile].acik ? 'muhur' : 'cila';
    eylem.hidden = dugme === null;
    if (dugme !== null) metinYaz(eylem, dugme);
    eylem.disabled = !etkin;
  }

  private eylem(d: HTMLButtonElement): void {
    const s = this.secim;
    if (!s) return;
    const r = d.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const tur = this.eylemTuru;
    if (!tur) return;
    const oldu = tur === 'muhur' ? this.e.muhurAc(s.aile) : this.e.cilala(s.aile, s.kademe);
    if (oldu) this.e.basarili(tur, s.aile, s.kademe, x, r.top);
    else this.e.basarisiz();
  }
}
