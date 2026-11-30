// Ajan 18 — Kare süresi ölçümü. Adres çubuğuna ?olcum eklenince ekranda görünür.
export class KareOlcer {
  private sureler = new Float32Array(120);
  private i = 0;
  private dolu = 0;
  private sonRapor = 0;

  ekle(dtMs: number): void {
    this.sureler[this.i] = dtMs;
    this.i = (this.i + 1) % this.sureler.length;
    this.dolu = Math.min(this.dolu + 1, this.sureler.length);
  }

  /** Ortalama fps ve en kötü %5'lik dilimin fps'i. */
  ozet(): { fps: number; enKotuFps: number } {
    if (!this.dolu) return { fps: 0, enKotuFps: 0 };
    const dizi = Array.from(this.sureler.subarray(0, this.dolu)).sort((a, b) => a - b);
    const ort = dizi.reduce((a, b) => a + b, 0) / dizi.length;
    const kotu = dizi[Math.floor(dizi.length * 0.95)];
    return { fps: 1000 / ort, enKotuFps: 1000 / kotu };
  }

  raporZamaniMi(simdi: number): boolean {
    if (simdi - this.sonRapor < 500) return false;
    this.sonRapor = simdi;
    return true;
  }
}
