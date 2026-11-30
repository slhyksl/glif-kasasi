// Ajan 26 — Büyük dökülmelerde kısa ağır çekim. Yumuşak giriş ve çıkış.
export class AgirCekim {
  private kalan = 0;
  private sure = 1;
  private hedefOlcek = 1;
  carpan = 1;

  tetikle(sure: number, olcek: number): void {
    if (this.carpan <= 0) return;
    this.sure = sure;
    this.kalan = sure;
    this.hedefOlcek = olcek;
  }

  /** Gerçek zaman adımına göre o anki zaman ölçeğini döndürür (0..1]. */
  olcek(dt: number): number {
    if (this.kalan <= 0) return 1;
    this.kalan = Math.max(0, this.kalan - dt);
    const ilerleme = 1 - this.kalan / this.sure; // 0 → 1
    // ilk %15'te yavaşla, son %35'te hızlan
    let k: number;
    if (ilerleme < 0.15) k = ilerleme / 0.15;
    else if (ilerleme > 0.65) k = 1 - (ilerleme - 0.65) / 0.35;
    else k = 1;
    return 1 - (1 - this.hedefOlcek) * k;
  }

  get etkin(): boolean {
    return this.kalan > 0;
  }
}
