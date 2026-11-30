// Ajan 13 — Kapılar: düşen paranın içinden geçtiği salınan çerçeveler. Saf fonksiyonlar, test edilir.
import type { KapiTanim } from '../veri';

/** Kapının t anındaki merkez x'i. Her kapı kendi fazıyla salınır (hepsi aynı anda aynı yöne gitmesin). */
export function kapiX(k: KapiTanim, t: number): number {
  let faz = 0;
  for (let i = 0; i < k.id.length; i++) faz += k.id.charCodeAt(i) * 0.7;
  return k.merkezX + k.salinim * Math.sin((2 * Math.PI * t) / k.periyot + faz);
}

/** Kapının o anki genişliği (yükseltme seviyesiyle büyür). */
export function kapiGenisligi(k: KapiTanim, genislikCarpani: number): number {
  return k.genislik * genislikCarpani;
}

/** Bu kapı yükseltme seviyesinde açık mı. */
export function kapiAcik(k: KapiTanim, kapiSeviyesi: number): boolean {
  return k.gerekenSeviye <= kapiSeviyesi;
}

/** Para bu karede kapı düzlemini yukarıdan aşağı ve kapının genişliği içinde geçti mi. */
export function kapidanGectiMi(kapiY: number, merkezX: number, genislik: number, oncekiY: number, y: number, x: number): boolean {
  return oncekiY > kapiY && y <= kapiY && Math.abs(x - merkezX) <= genislik / 2;
}

/** Kapı türüne göre kaç ek kopya üretilir. */
export function kopyaSayisi(tur: KapiTanim['tur']): number {
  return tur === 'x2' ? 1 : tur === 'x3' ? 2 : 0;
}
