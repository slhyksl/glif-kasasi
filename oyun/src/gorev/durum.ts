// Ajan 14 — Görev/başarım/giriş durumunun kayıt şekli ve bozuk veriden kurtarma.
// Kayıt sürüm 2 bu nesneyi `gorev` alanında taşır (oyun/src/kayit/kayit.ts).

export interface GorevIstatistik {
  /** Oyuncunun kendi bıraktığı para sayısı (otomatik bırakıcı sayılmaz). */
  birakilan: number;
  birlesme: number;
  enYuksekKademe: number;
  kapi: number;
  guc: number;
  /** Öğütücüden gelen toz (ödül tozu sayılmaz). */
  tozToplam: number;
  buyukDokulme: number;
  /** Ödülü alınmış (ya da gün değişince eklenmiş) günlük görev sayısı. */
  gorevTamam: number;
  /** Glif Patlaması sayısı (Ajan 07, tur 5; eski kayıtta 0). */
  patlama: number;
  /** Ulaşılan en uzun nişan serisi (Ajan 07, tur 5; eski kayıtta 0). */
  enIyiSeri: number;
}

export interface GunlukGorevDurumu {
  id: string;
  ilerleme: number;
  hedef: number;
  alindi: boolean;
}

export interface GorevKaydi {
  /** Görülen en ileri yerel gün; bugün bundan küçükse cihaz saati geri alınmıştır. */
  enIleriGun: number;
  giris: {
    /** Son giriş ödülünün alındığı gün (0: hiç). */
    sonGun: number;
    /** Takvimde son alınan gün (1..7; 0: hiç). */
    seri: number;
    /** Ödül alınan toplam gün sayısı (ardışık olması gerekmez). */
    toplamGun: number;
  };
  gunluk: { gun: number; gorevler: GunlukGorevDurumu[] };
  basarimlar: { acilan: string[]; alinan: string[] };
  ist: GorevIstatistik;
}

export function bosIstatistik(): GorevIstatistik {
  return { birakilan: 0, birlesme: 0, enYuksekKademe: 0, kapi: 0, guc: 0, tozToplam: 0, buyukDokulme: 0, gorevTamam: 0, patlama: 0, enIyiSeri: 0 };
}

export function bosGorevKaydi(): GorevKaydi {
  return {
    enIleriGun: 0,
    giris: { sonGun: 0, seri: 0, toplamGun: 0 },
    gunluk: { gun: 0, gorevler: [] },
    basarimlar: { acilan: [], alinan: [] },
    ist: bosIstatistik(),
  };
}

const EN_BUYUK_GUN = 10_000_000;

function sayi(v: unknown, en = Number.MAX_SAFE_INTEGER): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, en) : 0;
}

function tam(v: unknown, en = Number.MAX_SAFE_INTEGER): number {
  return Math.floor(sayi(v, en));
}

function nesne(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function kimlikler(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const s = new Set<string>();
  for (const x of v) if (typeof x === 'string' && x.length > 0 && x.length < 64 && s.size < 500) s.add(x);
  return [...s];
}

/**
 * Ham veriyi geçerli bir görev kaydına çevirir; hiçbir zaman hata atmaz.
 * gecerliGorevler verilirse bilinmeyen (havuzdan kaldırılmış) günlük görevler atılır.
 */
export function gorevKaydiTemizle(ham: unknown, gecerliGorevler?: ReadonlySet<string>): GorevKaydi {
  const k = nesne(ham);
  const g = nesne(k.giris);
  const gl = nesne(k.gunluk);
  const b = nesne(k.basarimlar);
  const i = nesne(k.ist);
  const gorevler: GunlukGorevDurumu[] = [];
  if (Array.isArray(gl.gorevler)) {
    for (const ham of gl.gorevler.slice(0, 10)) {
      const x = nesne(ham);
      if (typeof x.id !== 'string' || (gecerliGorevler && !gecerliGorevler.has(x.id))) continue;
      if (gorevler.some((y) => y.id === x.id)) continue;
      const hedef = Math.max(1, tam(x.hedef));
      gorevler.push({ id: x.id, hedef, ilerleme: Math.min(hedef, sayi(x.ilerleme)), alindi: x.alindi === true });
    }
  }
  const alinan = kimlikler(b.alinan);
  const acilan = kimlikler(b.acilan);
  for (const id of alinan) if (!acilan.includes(id)) acilan.push(id);
  return {
    enIleriGun: tam(k.enIleriGun, EN_BUYUK_GUN),
    giris: { sonGun: tam(g.sonGun, EN_BUYUK_GUN), seri: tam(g.seri, 7), toplamGun: tam(g.toplamGun) },
    gunluk: { gun: tam(gl.gun, EN_BUYUK_GUN), gorevler },
    basarimlar: { acilan, alinan },
    ist: {
      birakilan: tam(i.birakilan),
      birlesme: tam(i.birlesme),
      enYuksekKademe: tam(i.enYuksekKademe, 100),
      kapi: tam(i.kapi),
      guc: tam(i.guc),
      tozToplam: sayi(i.tozToplam),
      buyukDokulme: tam(i.buyukDokulme),
      gorevTamam: tam(i.gorevTamam),
      patlama: tam(i.patlama),
      enIyiSeri: tam(i.enIyiSeri, 1_000_000),
    },
  };
}

/** Kayda yazmak için derin kopya (oyun sürerken nesne değişse de kayıt bozulmasın). */
export function gorevKaydiKopya(k: GorevKaydi): GorevKaydi {
  return {
    enIleriGun: k.enIleriGun,
    giris: { ...k.giris },
    gunluk: { gun: k.gunluk.gun, gorevler: k.gunluk.gorevler.map((g) => ({ ...g })) },
    basarimlar: { acilan: [...k.basarimlar.acilan], alinan: [...k.basarimlar.alinan] },
    ist: { ...k.ist },
  };
}
