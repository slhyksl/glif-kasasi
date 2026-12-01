// Ajan 14 — Görev sistemi: giriş takvimi + günlük görevler + başarımlar tek durum nesnesinde.
// DOM ve saat okumaz: gün numarası ve "Para Değeri" çarpanı dışarıdan verilir (testler doğrudan kullanır).
// Ödülleri kendisi vermez; alınan ödülü döndürür, Oturum kasaya ekler.
import { GOREV_VERISI, type GorevOlayi, type GorevOlcu, type GorevVerisi, type GunlukGorevTanim, type Odul } from './veri';
import { bosGorevKaydi, gorevKaydiKopya, gorevKaydiTemizle, type GorevKaydi } from './durum';
import { girisAl, girisDurumu, type GirisDurumu } from './giris';
import { gorevTamamMi, gunlukKur } from './gunluk';
import { basarimHali, basarimKontrol, type BasarimDegerleri, type BasarimHali } from './basarim';

/** Para ödülü o anki Para Değeri çarpanıyla büyür; toz sabittir. */
export function odulOlcekle(o: Odul, carpan: number): Odul {
  return { para: Math.floor(o.para * Math.max(1, carpan)), toz: o.toz };
}

export interface AlinabilirSayisi {
  giris: number;
  gorev: number;
  basarim: number;
  toplam: number;
}

export class GorevSistemi {
  private k: GorevKaydi = bosGorevKaydi();
  private readonly havuz: Map<string, GunlukGorevTanim>;
  private readonly basarimIdleri: Set<string>;

  constructor(readonly veri: GorevVerisi = GOREV_VERISI) {
    this.havuz = new Map(veri.gunluk.havuz.map((g) => [g.id, g]));
    this.basarimIdleri = new Set(veri.basarimlar.map((b) => b.id));
  }

  /** Canlı durum (salt okunur kullan; kayda yazmak için kayitKopya). */
  get durum(): Readonly<GorevKaydi> {
    return this.k;
  }

  kayitKopya(): GorevKaydi {
    return gorevKaydiKopya(this.k);
  }

  yukle(ham: unknown): void {
    this.k = gorevKaydiTemizle(ham, new Set(this.havuz.keys()));
  }

  get gunSayisi(): number {
    return this.veri.giris.gunler.length;
  }

  gorevTanim(id: string): GunlukGorevTanim | undefined {
    return this.havuz.get(id);
  }

  /**
   * Gün değişimini uygular (yerel gün numarasıyla). Yeni gün başladıysa yeni görevler kurulur;
   * dünden kalan, tamamlanmış ama alınmamış görevlerin ödülü kaybolmaz: (ölçeksiz) toplamı döndürülür.
   * Saat geri alınmışsa hiçbir şey değişmez.
   */
  gunKontrol(bugun: number, carpan: number): Odul | null {
    if (bugun > this.k.enIleriGun) this.k.enIleriGun = bugun;
    const gl = this.k.gunluk;
    if (bugun <= gl.gun) return null;
    const devir: Odul = { para: 0, toz: 0 };
    let devirAdet = 0;
    for (const g of gl.gorevler) {
      if (g.alindi || !gorevTamamMi(g)) continue;
      const t = this.havuz.get(g.id);
      if (!t) continue;
      devir.para += t.para;
      devir.toz += t.toz;
      devirAdet++;
      this.k.ist.gorevTamam++;
    }
    this.k.gunluk = { gun: bugun, gorevler: gunlukKur(bugun, this.veri.gunluk.havuz, this.veri.gunluk.adet, carpan) };
    return devirAdet ? devir : null;
  }

  /**
   * Oyun olayını sayar. birlesme için miktar = yeni kademe, kazanc için miktar = kasaya giren değer, seri için miktar =
   * o anki seri uzunluğu. Dönüş: yeni tamamlanan görevler.
   */
  olay(tur: GorevOlayi, miktar = 1): string[] {
    if (!(miktar > 0)) return [];
    const ist = this.k.ist;
    const tamamlanan: string[] = [];
    const ilerle = (olcu: GorevOlcu, m: number, enYuksek = false) => {
      for (const g of this.k.gunluk.gorevler) {
        if (g.alindi || gorevTamamMi(g) || this.havuz.get(g.id)?.olcu !== olcu) continue;
        g.ilerleme = Math.min(g.hedef, enYuksek ? Math.max(g.ilerleme, m) : g.ilerleme + m);
        if (gorevTamamMi(g)) tamamlanan.push(g.id);
      }
    };
    switch (tur) {
      case 'birak':
        ist.birakilan += miktar;
        ilerle('birak', miktar);
        break;
      case 'birlesme':
        ist.birlesme++;
        ist.enYuksekKademe = Math.max(ist.enYuksekKademe, Math.floor(miktar));
        ilerle('birlesme', 1);
        ilerle('kademe', Math.floor(miktar), true);
        break;
      case 'kapi':
        ist.kapi += miktar;
        ilerle('kapi', miktar);
        break;
      case 'kazanc':
        ilerle('kazanc', miktar);
        ilerle('dokulme', 1);
        break;
      case 'toz':
        ist.tozToplam += miktar;
        ilerle('toz', miktar);
        break;
      case 'guc':
        ist.guc += miktar;
        ilerle('guc', miktar);
        break;
      case 'yukseltme':
        ilerle('yukseltme', miktar);
        break;
      case 'buyukDokulme':
        ist.buyukDokulme += miktar;
        ilerle('buyukDokulme', miktar);
        break;
      case 'patlama':
        ist.patlama += miktar;
        ilerle('patlama', miktar);
        break;
      case 'seri':
        // miktar = o anki seri uzunluğu
        ist.enIyiSeri = Math.max(ist.enIyiSeri, Math.floor(miktar));
        ilerle('seri', Math.floor(miktar), true);
        break;
    }
    return tamamlanan;
  }

  // ---------- giriş takvimi ----------
  girisDurumu(bugun: number): GirisDurumu {
    return girisDurumu(this.k, bugun, this.gunSayisi);
  }

  /** 1..gunSayisi. günün (ölçeksiz) ödülü. */
  girisOdulu(gun: number): Odul {
    const g = this.veri.giris.gunler;
    return g[Math.min(Math.max(gun, 1), g.length) - 1];
  }

  /** Bugünün giriş ödülünü alır. Dönüş: alınan gün ve (ölçeksiz) ödül; alınamıyorsa null. */
  girisAl(bugun: number): { gun: number; odul: Odul } | null {
    const gun = girisAl(this.k, bugun, this.gunSayisi);
    return gun ? { gun, odul: this.girisOdulu(gun) } : null;
  }

  // ---------- günlük görevler ----------
  gorevAl(id: string): Odul | null {
    const g = this.k.gunluk.gorevler.find((x) => x.id === id);
    const t = this.havuz.get(id);
    if (!g || !t || g.alindi || !gorevTamamMi(g)) return null;
    g.alindi = true;
    this.k.ist.gorevTamam++;
    return { para: t.para, toz: t.toz };
  }

  // ---------- başarımlar ----------
  basarimKontrol(d: BasarimDegerleri): string[] {
    return basarimKontrol(this.k, this.veri.basarimlar, d);
  }

  basarimHali(id: string): BasarimHali {
    return basarimHali(this.k, id);
  }

  basarimAl(id: string): Odul | null {
    const t = this.veri.basarimlar.find((b) => b.id === id);
    if (!t || this.basarimHali(id) !== 'acik') return null;
    this.k.basarimlar.alinan.push(id);
    return { para: t.para, toz: t.toz };
  }

  alinabilirSayisi(bugun: number): AlinabilirSayisi {
    const giris = this.girisDurumu(bugun).alinabilir ? 1 : 0;
    const gorev = this.k.gunluk.gorevler.filter((g) => !g.alindi && gorevTamamMi(g)).length;
    const alinan = this.k.basarimlar.alinan;
    const basarim = this.k.basarimlar.acilan.filter((id) => this.basarimIdleri.has(id) && !alinan.includes(id)).length;
    return { giris, gorev, basarim, toplam: giris + gorev + basarim };
  }
}
