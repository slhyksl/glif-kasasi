// Ajan 14 — Kasa: oyuncunun kazancı (harcanabilir bakiye + ömür boyu toplam) ve glif tozu.
export class Kasa {
  private toplamKazanc = 0;
  private dokulenPara = 0;
  bakiye = 0;
  toz = 0;

  /** Ömür boyu kazanç (harcamalar düşmez). */
  get deger(): number {
    return this.toplamKazanc;
  }

  get dokulenParaSayisi(): number {
    return this.dokulenPara;
  }

  ekle(miktar: number): void {
    if (!Number.isFinite(miktar) || miktar <= 0) return;
    this.toplamKazanc += miktar;
    this.bakiye += miktar;
    this.dokulenPara += 1;
  }

  /** Para sayısını artırmadan kazanç ekler (çevrimdışı kazanç gibi). */
  kazancEkle(miktar: number): void {
    if (!Number.isFinite(miktar) || miktar <= 0) return;
    this.toplamKazanc += miktar;
    this.bakiye += miktar;
  }

  harca(miktar: number): boolean {
    if (!(miktar >= 0) || this.bakiye < miktar) return false;
    this.bakiye -= miktar;
    return true;
  }

  tozEkle(miktar: number): void {
    if (Number.isFinite(miktar) && miktar > 0) this.toz += miktar;
  }

  tozHarca(miktar: number): boolean {
    if (!(miktar >= 0) || this.toz < miktar) return false;
    this.toz -= miktar;
    return true;
  }

  /** Kayıttan geri yükleme. */
  yukle(d: { bakiye: number; toplam: number; toz: number; dokulen: number }): void {
    this.bakiye = d.bakiye;
    this.toplamKazanc = d.toplam;
    this.toz = d.toz;
    this.dokulenPara = d.dokulen;
  }
}
