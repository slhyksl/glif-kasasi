// Ajan 17 — Ses Mühendisi. Bütün sesler Web Audio ile kodla üretilir; ses dosyası yoktur.
// Metal tını: uyumsuz kısmi frekanslar (küçük metal disk), hızlı sönüm, kısa gürültü tıkı.
// Yoğunluk sınırlayıcı: aynı anda en fazla N ses; kısa pencerede en fazla M yeni çarpma.

const KISMI_ORAN = [1, 2.31, 3.96, 5.73];
const KISMI_GUC = [1, 0.55, 0.32, 0.18];
const KISMI_SONUM = [0.42, 0.26, 0.15, 0.09];

export class Ses {
  private ctx: AudioContext | null = null;
  private ana: GainNode | null = null;
  private gurultu: AudioBuffer | null = null;
  private etkinSes = 0;
  private pencereBasi = 0;
  private penceredeki = 0;
  private sessiz = false;
  static readonly EN_FAZLA_SES = 16;
  static readonly PENCERE_SN = 0.045;
  static readonly PENCERE_SINIRI = 4;

  /** Tarayıcı kuralı: ilk dokunuşta çağrılmalı. */
  baslat(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const sinirlayici = ctx.createDynamicsCompressor();
    sinirlayici.threshold.value = -16;
    sinirlayici.knee.value = 6;
    sinirlayici.ratio.value = 10;
    sinirlayici.attack.value = 0.002;
    sinirlayici.release.value = 0.12;
    const ana = ctx.createGain();
    ana.gain.value = this.sessiz ? 0 : 0.75;
    ana.connect(sinirlayici).connect(ctx.destination);
    const uzunluk = Math.floor(ctx.sampleRate * 0.05);
    const gurultu = ctx.createBuffer(1, uzunluk, ctx.sampleRate);
    const veri = gurultu.getChannelData(0);
    for (let i = 0; i < uzunluk; i++) veri[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / uzunluk, 3);
    this.ctx = ctx;
    this.ana = ana;
    this.gurultu = gurultu;
  }

  get kapali(): boolean {
    return this.sessiz;
  }

  sessizYap(kapali: boolean): void {
    this.sessiz = kapali;
    if (this.ana && this.ctx) this.ana.gain.setTargetAtTime(kapali ? 0 : 0.75, this.ctx.currentTime, 0.05);
  }

  private izinVarMi(): boolean {
    if (!this.ctx || this.sessiz) return false;
    if (this.etkinSes >= Ses.EN_FAZLA_SES) return false;
    const simdi = this.ctx.currentTime;
    if (simdi - this.pencereBasi > Ses.PENCERE_SN) {
      this.pencereBasi = simdi;
      this.penceredeki = 0;
    }
    if (this.penceredeki >= Ses.PENCERE_SINIRI) return false;
    this.penceredeki++;
    return true;
  }

  /** Metal tın. guc 0..1, temelFrekans Hz, gecikme sn. */
  private tin(guc: number, temelFrekans: number, gecikme = 0, sonumCarpani = 1, cikis?: AudioNode): void {
    const ctx = this.ctx;
    const ana = cikis ?? this.ana;
    if (!ctx || !ana) return;
    const t0 = ctx.currentTime + gecikme;
    const toplam = ctx.createGain();
    toplam.gain.value = 0.22 * guc;
    toplam.connect(ana);
    this.etkinSes++;
    let enUzun = 0;
    const ust = ctx.sampleRate * 0.45;
    for (let k = 0; k < KISMI_ORAN.length; k++) {
      if (temelFrekans * KISMI_ORAN[k] > ust) break;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = temelFrekans * KISMI_ORAN[k] * (1 + (Math.random() - 0.5) * 0.01);
      const g = ctx.createGain();
      const sonum = KISMI_SONUM[k] * sonumCarpani * (0.6 + guc * 0.6);
      enUzun = Math.max(enUzun, sonum);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(KISMI_GUC[k], t0 + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + sonum);
      o.connect(g).connect(toplam);
      o.start(t0);
      o.stop(t0 + sonum + 0.02);
    }
    if (this.gurultu) {
      const n = ctx.createBufferSource();
      n.buffer = this.gurultu;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = Math.min(9000, temelFrekans * 2.6);
      f.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.value = 0.35 * guc;
      n.connect(f).connect(g).connect(toplam);
      n.start(t0);
    }
    const temizle = () => {
      this.etkinSes = Math.max(0, this.etkinSes - 1);
      toplam.disconnect();
    };
    window.setTimeout(temizle, (gecikme + enUzun + 0.05) * 1000);
  }

  /** Paranın paraya ya da metale çarpması. guc 0..1 */
  carpma(guc: number): void {
    if (guc < 0.04 || !this.izinVarMi()) return;
    const temel = 1900 + Math.random() * 1500;
    this.tin(Math.min(1, guc), temel, 0, 0.8 + guc * 0.6);
  }

  /** Para bırakılırken kısa, yumuşak "tık". */
  birakma(): void {
    if (!this.izinVarMi()) return;
    this.tin(0.18, 3600 + Math.random() * 400, 0, 0.35);
  }

  /** Kasaya giriş: parlak çift tın + alçak gümbürtü. adet arttıkça daha dolu. */
  kasa(adet: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.ana || this.sessiz) return;
    if (this.etkinSes >= Ses.EN_FAZLA_SES) return;
    const temel = 1320 * Math.pow(2, Math.floor(Math.random() * 3) / 12);
    this.tin(0.55, temel, 0, 1.8);
    this.tin(0.4, temel * 1.5, 0.045, 1.6);
    if (adet > 2) this.tin(0.35, temel * 2, 0.09, 1.4);
    // gümbürtü
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t0);
    o.frequency.exponentialRampToValueAtTime(70, t0 + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    o.connect(g).connect(this.ana);
    o.start(t0);
    o.stop(t0 + 0.25);
  }

  /** Yan oluğa (öğütücüye) düşüş: boğuk metal. */
  ogutucu(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ana || !this.izinVarMi()) return;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.connect(this.ana);
    this.tin(0.45, 700 + Math.random() * 200, 0, 1.2, f);
    window.setTimeout(() => f.disconnect(), 800);
  }

  /** Büyük dökülme: yükselen parlak dizi. */
  buyukDokulme(): void {
    if (!this.ctx || this.sessiz) return;
    const temel = 990;
    [0, 4, 7, 12].forEach((yarim, i) => this.tin(0.5, temel * Math.pow(2, yarim / 12), i * 0.07, 2.2));
  }
}
