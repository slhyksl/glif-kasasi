// Ajan 26 — Sayaç animasyonu: gösterilen değer hedefe hızla ama görünür biçimde yaklaşır.
export class Sayac {
  hedef = 0;
  gosterilen = 0;
  /** Son artıştan bu yana geçen süre; nabız efekti için. */
  nabiz = 0;

  ayarla(deger: number): void {
    if (deger > this.hedef) this.nabiz = 1;
    this.hedef = deger;
  }

  guncelle(dt: number): number {
    const fark = this.hedef - this.gosterilen;
    if (Math.abs(fark) < 0.5) this.gosterilen = this.hedef;
    else this.gosterilen += fark * (1 - Math.exp(-dt * 9)) + Math.sign(fark) * Math.min(Math.abs(fark), 20 * dt);
    this.nabiz = Math.max(0, this.nabiz - dt * 4);
    return Math.round(this.gosterilen);
  }
}
