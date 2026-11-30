// Ajan 14 — Para stoğu: bırakılabilecek para sınırlıdır ve zamanla dolar.
export class Stok {
  private birikim = 0;

  constructor(
    public mevcut: number,
    public kapasite: number,
    public dolumSaniye: number,
  ) {}

  guncelle(dt: number): void {
    if (this.mevcut >= this.kapasite) {
      this.birikim = 0;
      return;
    }
    this.birikim += Math.max(0, dt);
    if (this.birikim >= this.dolumSaniye) {
      const eklenecek = Math.floor(this.birikim / this.dolumSaniye);
      this.mevcut = Math.min(this.kapasite, this.mevcut + eklenecek);
      this.birikim -= eklenecek * this.dolumSaniye;
      if (this.mevcut >= this.kapasite) this.birikim = 0;
    }
  }

  harca(n = 1): boolean {
    if (this.mevcut < n) return false;
    this.mevcut -= n;
    return true;
  }

  /** Bir sonraki paranın dolmasına ne kadar kaldı (0..1). */
  get dolumOrani(): number {
    return this.mevcut >= this.kapasite ? 1 : this.birikim / this.dolumSaniye;
  }
}
