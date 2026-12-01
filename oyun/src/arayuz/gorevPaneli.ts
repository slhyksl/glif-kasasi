// Ajan 14 (Ajan 16 mağaza stilini izler) — Görevler paneli: Günlük (giriş takvimi) / Görevler / Başarımlar / Albüm (07) sekmeleri.
// Alt çekmece; arka plana ya da × düğmesine dokununca kapanır. Sayaç ya da "son şans" baskısı yoktur.
// DOM yalnızca yapı değişince yeniden kurulur; ilerleme her yenilemede yerinde güncellenir (dokunuşlar kaybolmaz).
import { t, sayiBicimi } from '../dil/dil';
import { sayiBicimle } from '../ilerleme/bicim';
import type { Odul } from '../gorev/veri';
import type { BasarimSatiri, GorevSatiri, PanelVerisi } from '../gorev/gorunum';
import { diyalogYap, metinYaz, ozellikYaz, stilYaz, type Diyalog } from './dom';
import type { AlbumPanelVerisi } from '../album/album';
import { AlbumGorunumu } from '../album/albumGorunum';

export type GorevSekmesi = 'giris' | 'gorev' | 'basarim' | 'album';
const SEKMELER: GorevSekmesi[] = ['giris', 'gorev', 'basarim', 'album'];

export interface GorevPaneliEylemleri {
  bilgi(): PanelVerisi & { bakiye: number; toz: number };
  girisAl(): { gun: number; odul: Odul } | null;
  gorevAl(id: string): Odul | null;
  basarimAl(id: string): Odul | null;
  /** Ödül alındı: (x, y) düğmenin ekran konumu (geri bildirim için). */
  odulAlindi(o: Odul, x: number, y: number, tur: GorevSekmesi, gun?: number): void;
  /** Alınamadı (ör. saat geri alınmış). */
  alinamadi(): void;
  /** Glif Albümü (Ajan 07). */
  album(): AlbumPanelVerisi;
  muhurAc(aile: number): boolean;
  cilala(aile: number, kademe: number): boolean;
  /** Mühür açıldı / yuva cilalandı: (x, y) düğmenin ekran konumu. */
  albumIslemi(tur: 'muhur' | 'cila', aile: number, kademe: number, x: number, y: number): void;
}

/** Hedef sayılarını tam yazar (1.000.000); çok büyükse kısaltır. */
function tamSayi(n: number): string {
  const b = sayiBicimi();
  if (n >= 1e9) return sayiBicimle(n, b);
  return Math.floor(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, b.binlik);
}

function odulMetni(para: number, toz: number): string {
  const b = sayiBicimi();
  const p: string[] = [];
  if (para > 0) p.push(`● ${sayiBicimle(para, b)}`);
  if (toz > 0) p.push(`◆ ${sayiBicimle(toz, b)}`);
  return p.join('  ');
}

function el<K extends keyof HTMLElementTagNameMap>(etiket: K, sinif?: string, metin?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin !== undefined) e.textContent = metin;
  return e;
}

export class GorevPaneli {
  private readonly kok: HTMLDivElement;
  private readonly kutu: HTMLDivElement;
  private readonly icerik: HTMLDivElement;
  private readonly bakiyeEl: HTMLSpanElement;
  private readonly tozEl: HTMLSpanElement;
  private readonly sekmeEl = new Map<GorevSekmesi, { dugme: HTMLButtonElement; rozet: HTMLSpanElement }>();
  private sekme: GorevSekmesi = 'giris';
  private yapi = '';
  private guncelleyiciler: ((v: PanelVerisi) => void)[] = [];
  private readonly diyalog: Diyalog;
  private readonly albumGorunum: AlbumGorunumu;
  private albumGuncelle: ((v: AlbumPanelVerisi) => void) | null = null;

  constructor(
    ust: HTMLElement,
    private readonly e: GorevPaneliEylemleri,
  ) {
    this.kok = el('div', 'magaza gorev-panel');
    this.kok.hidden = true;
    const kutu = el('div', 'magaza-kutu gorev-kutu');
    this.kutu = kutu;
    const bas = el('div', 'magaza-ust');
    this.bakiyeEl = el('span', 'bakiye');
    this.tozEl = el('span', 'bakiye-toz');
    const kapat = el('button', 'magaza-kapat', '×');
    kapat.setAttribute('aria-label', t('gorev.kapat'));
    kapat.addEventListener('click', () => this.kapat());
    const baslik = el('h2', undefined, t('gorev.baslik'));
    bas.append(baslik, this.bakiyeEl, this.tozEl, kapat);

    const sekmeler = el('div', 'gorev-sekmeler');
    sekmeler.setAttribute('role', 'tablist');
    for (const s of SEKMELER) {
      const d = el('button', 'gorev-sekme');
      d.setAttribute('role', 'tab');
      d.dataset.sekme = s;
      d.append(el('span', undefined, t(`gorev.sekme.${s}`)));
      const rozet = el('span', 'sekme-rozet');
      rozet.hidden = true;
      d.appendChild(rozet);
      d.addEventListener('click', () => {
        this.sekme = s;
        this.yenile(true);
        this.icerik.scrollTop = 0;
      });
      sekmeler.appendChild(d);
      this.sekmeEl.set(s, { dugme: d, rozet });
    }
    this.albumGorunum = new AlbumGorunumu({
      muhurAc: (a) => this.e.muhurAc(a),
      cilala: (a, k) => this.e.cilala(a, k),
      basarili: (tur, a, k, x, y) => {
        this.e.albumIslemi(tur, a, k, x, y);
        this.yenile();
      },
      basarisiz: () => this.e.alinamadi(),
    });
    this.icerik = el('div', 'gorev-icerik');
    this.icerik.setAttribute('role', 'tabpanel');
    kutu.append(bas, sekmeler, this.icerik);
    this.kok.appendChild(kutu);
    // Ajan 16: role="dialog" + aria-modal, Escape ile kapanma, odak panelde kalır ve kapanınca geri döner
    this.diyalog = diyalogYap(this.kok, kutu, baslik, () => this.kapat());
    // Arka plana dokununca kapanır; olay oyuna geçmez
    this.kok.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      if (ev.target === this.kok) this.kapat();
    });
    ust.appendChild(this.kok);
  }

  get acik(): boolean {
    return !this.kok.hidden;
  }

  get etkinSekme(): GorevSekmesi {
    return this.sekme;
  }

  ac(sekme?: GorevSekmesi): void {
    if (sekme) this.sekme = sekme;
    const yeniAcildi = !this.acik;
    this.kok.hidden = false;
    this.yenile(true);
    if (yeniAcildi) this.diyalog.acildi();
  }

  kapat(): void {
    if (!this.acik) return;
    this.kok.hidden = true;
    this.diyalog.kapandi();
  }

  yenile(zorla = false): void {
    if (!this.acik) return;
    const v = this.e.bilgi();
    const b = sayiBicimi();
    metinYaz(this.bakiyeEl, `● ${sayiBicimle(v.bakiye, b)}`);
    metinYaz(this.tozEl, `◆ ${sayiBicimle(v.toz, b)}`);
    const av = this.e.album();
    const sayi: Record<GorevSekmesi, number> = { giris: v.sayilar.giris, gorev: v.sayilar.gorev, basarim: v.sayilar.basarim, album: av.hazir };
    for (const [s, { dugme, rozet }] of this.sekmeEl) {
      const secili = s === this.sekme;
      dugme.classList.toggle('secili', secili);
      ozellikYaz(dugme, 'aria-selected', secili ? 'true' : 'false');
      if (rozet.hidden !== sayi[s] <= 0) rozet.hidden = sayi[s] <= 0;
      metinYaz(rozet, String(sayi[s]));
    }
    const yapi = this.yapiAnahtari(v);
    if (zorla || yapi !== this.yapi) {
      // Ajan 16 (Y6): içerik yeniden kurulurken odak ve kaydırma kaybolmasın (ör. "Al"a basınca odak BODY'ye düşüyordu)
      const odak = document.activeElement;
      const odakIcerde = odak instanceof HTMLElement && this.icerik.contains(odak);
      const odakAnahtari = odakIcerde ? odak.dataset.odak : undefined;
      const kaydirma = this.icerik.scrollTop;
      this.yapi = yapi;
      this.guncelleyiciler = [];
      this.albumGuncelle = null;
      this.icerik.textContent = '';
      if (this.sekme === 'giris') this.girisKur(v);
      else if (this.sekme === 'gorev') this.gorevlerKur(v);
      else if (this.sekme === 'album') this.albumGuncelle = this.albumGorunum.kur(this.icerik, av);
      else this.basarimlarKur(v);
      this.icerik.scrollTop = kaydirma;
      if (odakIcerde) this.odagiGeriVer(odakAnahtari);
    }
    for (const f of this.guncelleyiciler) f(v);
    this.albumGuncelle?.(av);
  }

  /** Yeniden kurulan içerikte odağı aynı düğmeye; o artık kapalıysa sıradaki "Al" düğmesine, yoksa panele verir. */
  private odagiGeriVer(anahtar: string | undefined): void {
    const ayni = anahtar ? [...this.icerik.querySelectorAll<HTMLButtonElement>('button[data-odak]')].find((d) => d.dataset.odak === anahtar) : undefined;
    const hedef = ayni && !ayni.disabled ? ayni : this.icerik.querySelector<HTMLButtonElement>('button[data-odak]:not([disabled])');
    (hedef ?? this.kutu).focus({ preventScroll: true });
  }

  /** Yalnızca DOM yapısını değiştiren durumlar (sayılar yerinde güncellenir). */
  private yapiAnahtari(v: PanelVerisi): string {
    if (this.sekme === 'album') return 'album'; // albüm yerinde güncellenir
    if (this.sekme === 'giris') {
      const d = v.giris.durum;
      return `g|${d.alinabilir}|${d.saatGeri}|${d.bugunAlindi}|${d.gun}|${d.alinmisGun}|${v.giris.hucreler.length}`;
    }
    const liste: (GorevSatiri | BasarimSatiri)[] = this.sekme === 'gorev' ? v.gorevler : v.basarimlar;
    return `${this.sekme}|${liste.map((s) => `${s.id}:${s.hal}`).join(',')}`;
  }

  private geriBildirim(d: HTMLElement, o: Odul, tur: GorevSekmesi, gun?: number): void {
    const r = d.getBoundingClientRect();
    this.e.odulAlindi(o, r.left + r.width / 2, r.top, tur, gun);
    this.yenile(true);
  }

  // ---------- Günlük: giriş takvimi ----------
  private girisKur(v: PanelVerisi): void {
    const d = v.giris.durum;
    const takvim = el('div', 'takvim');
    v.giris.hucreler.forEach((h, i) => {
      const alindi = h.gun <= d.alinmisGun;
      const bugun = h.gun === d.gun && (d.alinabilir || d.bugunAlindi);
      const son = i === v.giris.hucreler.length - 1;
      const hucre = el('div', `gun-hucre${alindi ? ' alindi' : ''}${bugun ? ' bugun' : ''}${son ? ' son' : ''}`);
      const ad = el('span', 'gun-ad', t('gorev.gun', { n: h.gun }));
      const para = el('span', 'gun-para');
      const toz = el('span', 'gun-toz');
      hucre.append(ad, para, toz);
      if (alindi) {
        const tik = el('span', 'gun-tik', '✓');
        tik.setAttribute('aria-label', t('gorev.alindi'));
        hucre.appendChild(tik);
      }
      takvim.appendChild(hucre);
      this.guncelleyiciler.push((y) => {
        const g = y.giris.hucreler[i];
        if (!g) return;
        metinYaz(para, `● ${sayiBicimle(g.para, sayiBicimi())}`);
        metinYaz(toz, g.toz > 0 ? `◆ ${sayiBicimle(g.toz, sayiBicimi())}` : '');
      });
    });
    const durum = el('p', `gorev-durum${d.saatGeri ? ' uyar' : ''}`);
    durum.textContent = d.saatGeri ? t('gorev.saatGeri') : d.bugunAlindi ? t('gorev.girisAlindi') : '';
    durum.hidden = !durum.textContent;
    const al = el('button', 'gorev-al-buyuk', t('gorev.girisAl'));
    al.dataset.odak = 'giris';
    al.disabled = !d.alinabilir;
    al.addEventListener('click', () => {
      const a = this.e.girisAl();
      if (a) this.geriBildirim(al, a.odul, 'giris', a.gun);
      else this.e.alinamadi();
    });
    this.icerik.append(takvim, durum, al, el('p', 'gorev-not', t('gorev.girisBilgi')));
  }

  // ---------- Günlük görevler ----------
  private gorevlerKur(v: PanelVerisi): void {
    for (const g of v.gorevler) {
      const satir = this.satirKur(g, null, t(`gorev.g.${g.olcu}`, { n: tamSayi(g.hedef) }), () => this.e.gorevAl(g.id), 'gorev');
      this.icerik.appendChild(satir.kart);
      this.guncelleyiciler.push((y) => {
        const x = y.gorevler.find((s) => s.id === g.id);
        if (x) satir.guncelle(x);
      });
    }
    this.icerik.appendChild(el('p', 'gorev-not', t('gorev.gunlukBilgi')));
  }

  // ---------- Başarımlar ----------
  private basarimlarKur(v: PanelVerisi): void {
    const ozet = el('p', 'gorev-ozet');
    this.icerik.appendChild(ozet);
    this.guncelleyiciler.push((y) => {
      metinYaz(ozet, t('gorev.basarimSayi', { a: y.acilanBasarim, b: y.basarimlar.length }));
    });
    for (const b of v.basarimlar) {
      const satir = this.satirKur(b, t(`basarim.${b.id}.ad`), t(`basarim.${b.id}.aciklama`, { n: tamSayi(b.hedef) }), () => this.e.basarimAl(b.id), 'basarim');
      this.icerik.appendChild(satir.kart);
      this.guncelleyiciler.push((y) => {
        const x = y.basarimlar.find((s) => s.id === b.id);
        if (x) satir.guncelle(x);
      });
    }
  }

  /** Görev ve başarım satırı: ad/açıklama, ilerleme çubuğu, ödül, "Al" düğmesi. */
  private satirKur(
    s: GorevSatiri | BasarimSatiri,
    ad: string | null,
    aciklama: string,
    al: () => Odul | null,
    tur: GorevSekmesi,
  ): { kart: HTMLDivElement; guncelle(x: GorevSatiri | BasarimSatiri): void } {
    const kart = el('div', `gorev-kart ${s.hal}`);
    const yazi = el('div', 'gorev-yazi');
    if (ad) yazi.appendChild(el('h3', undefined, ad));
    yazi.appendChild(el('p', 'gorev-aciklama', aciklama));
    const cubuk = el('div', 'cubuk');
    const dolgu = el('div', 'cubuk-dolgu');
    cubuk.appendChild(dolgu);
    const alt = el('div', 'gorev-alt');
    const sayac = el('span', 'gorev-sayac');
    const odul = el('span', 'gorev-odul');
    alt.append(sayac, odul);
    yazi.append(cubuk, alt);
    const d = el('button', 'gorev-al');
    d.dataset.odak = `${tur}:${s.id}`;
    if (s.hal === 'alindi') {
      d.textContent = '✓';
      d.setAttribute('aria-label', t('gorev.alindi'));
      d.disabled = true;
    } else {
      d.textContent = t('gorev.al');
      d.disabled = s.hal !== 'hazir';
      d.addEventListener('click', () => {
        const o = al();
        if (o) this.geriBildirim(d, o, tur);
      });
    }
    kart.append(yazi, d);
    const b = sayiBicimi();
    return {
      kart,
      guncelle: (x) => {
        const oran = x.hedef > 0 ? Math.min(1, x.ilerleme / x.hedef) : 1;
        stilYaz(dolgu, 'width', `${(oran * 100).toFixed(1)}%`);
        metinYaz(sayac, `${sayiBicimle(Math.floor(x.ilerleme), b)}/${sayiBicimle(x.hedef, b)}`);
        metinYaz(odul, odulMetni(x.para, x.toz));
      },
    };
  }
}
