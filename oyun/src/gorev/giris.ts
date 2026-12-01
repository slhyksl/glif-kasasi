// Ajan 14 — 7 günlük giriş takvimi. Ceza yok: bir gün atlanırsa takvim yalnızca 1. güne döner,
// kazanılmış hiçbir şey geri alınmaz. Cihaz saati geri alınmışsa (tarih, görülen en ileri günden geride) ödül verilmez.
import type { GorevKaydi } from './durum';

export interface GirisDurumu {
  /** Bugünün ödülü şimdi alınabilir mi? */
  alinabilir: boolean;
  /** Cihaz saati geri alınmış görünüyor: saat düzelene kadar ödül yok. */
  saatGeri: boolean;
  bugunAlindi: boolean;
  /** Takvimde vurgulanan gün (1..gunSayisi): alınabilecek ya da bugün alınmış olan. */
  gun: number;
  /** Bu takvim turunda alınmış gün sayısı (0..gunSayisi). */
  alinmisGun: number;
}

export function girisDurumu(k: GorevKaydi, bugun: number, gunSayisi = 7): GirisDurumu {
  const g = k.giris;
  if (bugun < k.enIleriGun || bugun < g.sonGun) {
    return { alinabilir: false, saatGeri: true, bugunAlindi: false, gun: Math.max(1, g.seri), alinmisGun: g.seri };
  }
  if (g.sonGun > 0 && g.sonGun === bugun) {
    return { alinabilir: false, saatGeri: false, bugunAlindi: true, gun: g.seri, alinmisGun: g.seri };
  }
  // Dün alındıysa seri sürer; 7. günden sonra yeni hafta 1. günden başlar; ara verildiyse 1. gün.
  const surer = g.sonGun > 0 && bugun - g.sonGun === 1 && g.seri < gunSayisi;
  const gun = surer ? g.seri + 1 : 1;
  return { alinabilir: true, saatGeri: false, bugunAlindi: false, gun, alinmisGun: gun - 1 };
}

/** Bugünün ödülünü işaretler. Dönüş: alınan takvim günü (1..gunSayisi) ya da alınamıyorsa 0. */
export function girisAl(k: GorevKaydi, bugun: number, gunSayisi = 7): number {
  const d = girisDurumu(k, bugun, gunSayisi);
  if (!d.alinabilir) return 0;
  k.giris.sonGun = bugun;
  k.giris.seri = d.gun;
  k.giris.toplamGun++;
  if (bugun > k.enIleriGun) k.enIleriGun = bugun;
  return d.gun;
}
