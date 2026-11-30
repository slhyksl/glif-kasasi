// Ajan 14 — Kasa: oyuncunun kazancı. K2'de kayıt ve glif tozu eklenecek.
export class Kasa {
  private toplam = 0;
  private dokulenPara = 0;

  get deger(): number {
    return this.toplam;
  }

  get dokulenParaSayisi(): number {
    return this.dokulenPara;
  }

  ekle(miktar: number): void {
    if (!Number.isFinite(miktar) || miktar <= 0) return;
    this.toplam += miktar;
    this.dokulenPara += 1;
  }
}
