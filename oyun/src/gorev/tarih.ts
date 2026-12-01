// Ajan 14 — Yerel takvim günü. Sunucu yok: gün değişimi cihazın yerel tarihine göre.

/** ms (Date.now) anının yerel tarihine karşılık gelen gün numarası (1970-01-01 = 0). Ardışık günler ardışık sayılardır. */
export function gunNumarasi(ms: number): number {
  const d = new Date(ms);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
