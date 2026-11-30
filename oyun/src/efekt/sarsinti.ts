// Ajan 26 — Ekran sarsıntısı ("travma" modeli: güç karesiyle sarsar, yumuşakça söner).
export class Sarsinti {
  private travma = 0;
  private t = 0;
  /** Hareket azaltma açıksa 0. */
  carpan = 1;

  constructor(private readonly enFazla: number) {}

  ekle(miktar: number): void {
    this.travma = Math.min(1, this.travma + miktar);
  }

  /** Kamera kaydırması döndürür (dünya birimi). */
  guncelle(dt: number): { x: number; y: number } {
    this.t += dt;
    this.travma = Math.max(0, this.travma - dt * 1.8);
    const g = this.travma * this.travma * this.enFazla * this.carpan;
    return {
      x: g * (Math.sin(this.t * 47.3) + Math.sin(this.t * 83.1) * 0.5),
      y: g * (Math.sin(this.t * 59.7 + 1.3) + Math.sin(this.t * 91.9) * 0.5),
    };
  }
}
