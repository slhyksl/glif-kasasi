// Ajan 17 — Ses Mühendisi. Bütün sesler Web Audio ile kodla üretilir; ses dosyası yoktur.
// Metal tını: uyumsuz kısmi frekanslar (küçük metal disk), hızlı sönüm, kısa gürültü tıkı.
// Yoğunluk sınırlayıcı: aynı anda en fazla N ses; kısa pencerede en fazla M yeni çarpma.
// Ortam müziği (muzik.ts) aynı ana kazanca bağlıdır: sessiz düğmesi ve sınırlayıcı müziği de kapsar.
// Olay yöntemleri çağrıldıkça müziğin yoğunluğu artar; sayfa gizlenince ses bağlamı askıya alınır.

import { KOK, Muzik, PENTATONIK, Yogunluk, dereceNotasi, midiFrekans } from './muzik';

/** Para gövdeleri: ince metal diskin uyumsuz kısmi oranları (çarpmada rastgele biri seçilir). */
const GOVDELER: readonly { oran: readonly number[]; guc: readonly number[]; sonum: readonly number[] }[] = [
  { oran: [1, 2.31, 3.96, 5.73], guc: [1, 0.55, 0.32, 0.18], sonum: [0.42, 0.26, 0.15, 0.09] },
  { oran: [1, 1.73, 2.98, 4.17], guc: [1, 0.6, 0.3, 0.16], sonum: [0.36, 0.24, 0.14, 0.08] },
  { oran: [1, 2.08, 3.35, 4.8], guc: [1, 0.5, 0.36, 0.2], sonum: [0.46, 0.3, 0.16, 0.1] },
];

/** Olayların müzik yoğunluğuna katkısı (0..1 ölçeğinde). */
const YOGUNLUK_PAYI = { kasa: 0.03, birlesme: 0.07, birlesmeKademe: 0.012, dokulme: 0.45, guc: 0.22, kapi: 0.008, patlama: 0.5, seri: 0.05 } as const;

/**
 * Özel olay sesi (patlama, seri eşiği) çaldıktan sonra bu kadar ms içinde gelen genel ses (büyük dökülme, yağmur,
 * birleşme) bastırılır: aynı olaya bağlı eski çağrılar (oynanisEfekti.ts) üst üste binmesin.
 */
const BASTIRMA_MS = 60;
const simdiMs = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Birleşme akorunun kök derecesi (re minör içinde majör akorlar: F, B♭, C), kademe arttıkça yükselir. */
const BIRLESME_DERECE = [9, 12, 13, 16, 19, 20, 20] as const;

export class Ses {
  private ctx: AudioContext | null = null;
  private ana: GainNode | null = null;
  private gurultu: AudioBuffer | null = null;
  private uzunGurultu: AudioBuffer | null = null;
  private muzik: Muzik | null = null;
  private etkinSes = 0;
  private pencereBasi = 0;
  private penceredeki = 0;
  private sessiz = false;
  private gorunurlukBagli = false;
  private kasaSerisi = 0;
  private sonKasa = -10;
  private sonBirlesme = -10;
  private bastirDokulme = -1e9;
  private bastirBirlesme = -1e9;
  /** Müzik yoğunluğu: olay yöntemleri çağrıldıkça artar (bağlam olmasa da sayılır). */
  readonly yogunluk = new Yogunluk(5.5);
  static readonly EN_FAZLA_SES = 16;
  static readonly PENCERE_SN = 0.045;
  static readonly PENCERE_SINIRI = 4;

  /** Tarayıcı kuralı: ilk dokunuşta çağrılmalı. Müzik de bununla başlar. */
  baslat(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !this.gizli()) void this.ctx.resume().catch(() => undefined);
      if (this.muzik && !this.muzik.calisiyor && !this.gizli()) this.muzik.baslat();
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
    const uzun = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.8), ctx.sampleRate);
    const uzunVeri = uzun.getChannelData(0);
    for (let i = 0; i < uzunVeri.length; i++) uzunVeri[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.ana = ana;
    this.gurultu = gurultu;
    this.uzunGurultu = uzun;
    try {
      this.muzik = new Muzik(ctx, ana, this.yogunluk);
      this.muzik.sustur(this.sessiz);
      if (!this.gizli()) this.muzik.baslat();
    } catch {
      this.muzik = null; // müzik kurulamazsa efektler yine çalışır
    }
    this.gorunurlukBagla();
  }

  get kapali(): boolean {
    return this.sessiz;
  }

  sessizYap(kapali: boolean): void {
    this.sessiz = kapali;
    this.muzik?.sustur(kapali);
    if (this.ana && this.ctx) this.ana.gain.setTargetAtTime(kapali ? 0 : 0.75, this.ctx.currentTime, 0.05);
  }

  private gizli(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
  }

  /** Sayfa gizlenince müzik durur ve bağlam askıya alınır; geri gelince devam eder. */
  private gorunurlukBagla(): void {
    if (this.gorunurlukBagli || typeof document === 'undefined') return;
    this.gorunurlukBagli = true;
    document.addEventListener('visibilitychange', () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (this.gizli()) {
        this.muzik?.durdur();
        if (ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      } else {
        if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
        this.muzik?.baslat();
      }
    });
  }

  /** Oyun etkinliğini müzik yoğunluğuna ekler. */
  private hareket(miktar: number): void {
    this.yogunluk.ekle(miktar, this.ctx?.currentTime ?? 0);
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

  /** Metal tın. guc 0..1, temelFrekans Hz, gecikme sn. ikiz: ilk iki kısmiye hafif akortsuz eş (metal titreşimi). */
  private tin(guc: number, temelFrekans: number, gecikme = 0, sonumCarpani = 1, cikis?: AudioNode, govde = 0, ikiz = false): void {
    const ctx = this.ctx;
    const ana = cikis ?? this.ana;
    if (!ctx || !ana) return;
    const g0 = GOVDELER[govde] ?? GOVDELER[0];
    const t0 = ctx.currentTime + gecikme;
    const toplam = ctx.createGain();
    toplam.gain.value = 0.22 * guc;
    toplam.connect(ana);
    this.etkinSes++;
    let enUzun = 0;
    const ust = ctx.sampleRate * 0.45;
    for (let k = 0; k < g0.oran.length; k++) {
      if (temelFrekans * g0.oran[k] > ust) break;
      const sonum = g0.sonum[k] * sonumCarpani * (0.6 + guc * 0.6);
      enUzun = Math.max(enUzun, sonum);
      const esler = ikiz && k < 2 ? 2 : 1;
      for (let e = 0; e < esler; e++) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        const sapma = e === 0 ? (Math.random() - 0.5) * 0.01 : 0.004 + Math.random() * 0.004;
        o.frequency.value = temelFrekans * g0.oran[k] * (1 + sapma);
        const g = ctx.createGain();
        const tepe = g0.guc[k] * (e === 0 ? 1 : 0.45);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(tepe, t0 + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + sonum * (e === 0 ? 1 : 1.3));
        o.connect(g).connect(toplam);
        o.start(t0);
        o.stop(t0 + sonum * 1.3 + 0.02);
      }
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
    window.setTimeout(temizle, (gecikme + enUzun * 1.3 + 0.05) * 1000);
  }

  /** Uyumlu zil (FM, oran 1:2): kasa ve birleşme notaları için; müziğin ölçeğinde. */
  private zil(frekans: number, guc: number, sure: number, gecikme = 0, parlaklik = 1.2): void {
    const ctx = this.ctx;
    if (!ctx || !this.ana) return;
    const t0 = ctx.currentTime + gecikme;
    const tas = ctx.createOscillator();
    tas.frequency.value = frekans;
    const mod = ctx.createOscillator();
    mod.frequency.value = frekans * 2;
    const modG = ctx.createGain();
    modG.gain.setValueAtTime(frekans * parlaklik, t0);
    modG.gain.exponentialRampToValueAtTime(frekans * 0.05 + 0.01, t0 + sure * 0.6);
    mod.connect(modG).connect(tas.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(guc, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
    tas.connect(g).connect(this.ana);
    tas.start(t0);
    mod.start(t0);
    tas.stop(t0 + sure + 0.02);
    mod.stop(t0 + sure + 0.02);
    this.etkinSes++;
    tas.onended = () => {
      this.etkinSes = Math.max(0, this.etkinSes - 1);
      g.disconnect();
      modG.disconnect();
    };
  }

  /** Paranın paraya ya da metale çarpması. guc 0..1. Gövde, perde ve parlaklık her seferinde değişir. */
  carpma(guc: number): void {
    if (guc < 0.04 || !this.izinVarMi()) return;
    const g = Math.min(1, guc);
    const govde = Math.floor(Math.random() * GOVDELER.length);
    const temel = 1700 + Math.random() * 1700 + g * 300;
    this.tin(g, temel, 0, 0.8 + g * 0.6, undefined, govde, g > 0.5);
    this.tik(0.12 + g * 0.22, 5200 + Math.random() * 2600);
    // Sert çarpmada para bir kez sekip ikinci, daha hafif bir tın verir.
    if (g > 0.7 && Math.random() < 0.3 && this.etkinSes < Ses.EN_FAZLA_SES - 2) {
      this.tin(g * 0.35, temel * (1 + (Math.random() - 0.5) * 0.04), 0.03 + Math.random() * 0.03, 0.6, undefined, govde);
    }
  }

  /** Çok kısa yüksek tık (çarpmanın ilk anı; sese "dokunuş" verir). */
  private tik(guc: number, frekans: number, gecikme = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.ana || !this.gurultu) return;
    const t0 = ctx.currentTime + gecikme;
    const n = ctx.createBufferSource();
    n.buffer = this.gurultu;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = frekans;
    f.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(guc, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    n.connect(f).connect(g).connect(this.ana);
    n.start(t0, 0, 0.02);
    n.onended = () => g.disconnect();
  }

  /** Para bırakılırken kısa, yumuşak "tık". */
  birakma(): void {
    if (!this.izinVarMi()) return;
    this.tin(0.18, 3600 + Math.random() * 400, 0, 0.35);
  }

  /**
   * Kasaya giriş: müziğin pentatoniğinde zil + metal tın + alçak gümbürtü.
   * Art arda girişlerde (seri) perde basamak basamak yükselir; adet arttıkça daha dolu.
   */
  kasa(adet: number): void {
    this.hareket(YOGUNLUK_PAYI.kasa * Math.min(adet, 6));
    const ctx = this.ctx;
    if (!ctx || !this.ana || this.sessiz) return;
    if (this.etkinSes >= Ses.EN_FAZLA_SES) return;
    const simdi = ctx.currentTime;
    this.kasaSerisi = simdi - this.sonKasa < 1.6 ? Math.min(this.kasaSerisi + 1, 7) : 0;
    this.sonKasa = simdi;
    // Pentatonik merdiven: A5 C6 D6 F6 G6 A6 C7 D7
    const p = PENTATONIK.length;
    const i = 3 + this.kasaSerisi;
    const f = midiFrekans(KOK + 24 + 12 * Math.floor(i / p) + PENTATONIK[i % p]);
    const dolu = Math.min(1, (adet - 1) / 4);
    this.zil(f, 0.13 + 0.05 * dolu, 0.55 + 0.35 * dolu, 0, 0.9 + 0.6 * dolu);
    this.tin(0.35, f, 0.008, 1.3, undefined, 1);
    if (adet > 1) this.zil(f * 1.5, 0.08, 0.5, 0.045, 0.8);
    if (adet > 3) this.zil(f * 2, 0.06, 0.6, 0.09, 0.6);
    // gümbürtü
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, simdi);
    o.frequency.exponentialRampToValueAtTime(70, simdi + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, simdi);
    g.gain.exponentialRampToValueAtTime(0.22 + 0.06 * dolu, simdi + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, simdi + 0.22);
    o.connect(g).connect(this.ana);
    o.start(simdi);
    o.stop(simdi + 0.25);
    o.onended = () => g.disconnect();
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

  /** Kısa saf ton (arayüz ve kapı sesleri için). */
  private ton(frekans: number, sure: number, guc: number, gecikme = 0, tur: OscillatorType = 'sine', bitis?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.ana || this.sessiz) return;
    const t0 = ctx.currentTime + gecikme;
    const o = ctx.createOscillator();
    o.type = tur;
    o.frequency.setValueAtTime(frekans, t0);
    if (bitis) o.frequency.exponentialRampToValueAtTime(bitis, t0 + sure);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(guc, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + sure);
    o.connect(g).connect(this.ana);
    o.start(t0);
    o.stop(t0 + sure + 0.02);
    o.onended = () => g.disconnect();
  }

  /** Kapıdan geçiş: yükselen kısa tınlar (kopya sayısı kadar), müziğin ölçeğinde (A–C–D–F). */
  kapi(kopya: number): void {
    this.hareket(YOGUNLUK_PAYI.kapi * (1 + kopya));
    if (!this.izinVarMi()) return;
    const adimlar = [0, 3, 5, 8];
    for (let i = 0; i <= Math.min(kopya, 3); i++) this.ton(880 * Math.pow(2, adimlar[i] / 12), 0.09, 0.12, i * 0.045, 'triangle');
  }

  /** Birleşme: tatlı, yükselen majör akor (arpej zilleri + yumuşak alt kabarma); kademe yükseldikçe tizleşir ve zenginleşir. */
  birlesme(kademe: number): void {
    if (simdiMs() - this.bastirBirlesme < BASTIRMA_MS) return;
    const k = Math.max(1, Math.min(kademe, 10));
    this.hareket(YOGUNLUK_PAYI.birlesme + YOGUNLUK_PAYI.birlesmeKademe * k);
    const ctx = this.ctx;
    if (!ctx || this.sessiz || this.etkinSes >= Ses.EN_FAZLA_SES) return;
    const simdi = ctx.currentTime;
    const sik = simdi - this.sonBirlesme < 0.08;
    this.sonBirlesme = simdi;
    const kok = BIRLESME_DERECE[Math.min(k, BIRLESME_DERECE.length) - 1];
    const dereceler = [0, 2, 4, 7];
    if (k >= 4) dereceler.push(8); // 9'lu renk
    if (k >= 7) dereceler.push(11); // üst oktav parıltısı
    if (sik) {
      // Aynı anda çok birleşme: yalnızca üst nota (yığılmasın).
      this.zil(midiFrekans(dereceNotasi(kok + 7)), 0.09, 0.6, 0, 1);
      return;
    }
    const sure = 0.8 + Math.min(k, 8) * 0.06;
    dereceler.forEach((d, i) => {
      const f = midiFrekans(dereceNotasi(kok + d));
      this.zil(f, 0.1 - i * 0.008, sure - i * 0.04, i * 0.05, 1.1);
    });
    // Alt kabarma: kökün bir oktav altında yumuşak yükselen sinüs
    const fk = midiFrekans(dereceNotasi(kok) - 12);
    this.ton(fk * 0.75, 0.38, 0.1, 0, 'sine', fk);
  }

  /** Güç parası etkisi. */
  guc(tur: string): void {
    if (tur === 'yagmur' && simdiMs() - this.bastirDokulme < BASTIRMA_MS) return;
    this.hareket(YOGUNLUK_PAYI.guc);
    const ctx = this.ctx;
    if (!ctx || !this.ana || this.sessiz) return;
    if (tur === 'dalga') this.ton(70, 0.6, 0.35, 0, 'sawtooth', 320);
    else if (tur === 'patlama') {
      this.ton(160, 0.4, 0.4, 0, 'sine', 40);
      if (this.gurultu) {
        const n = ctx.createBufferSource();
        n.buffer = this.gurultu;
        n.playbackRate.value = 0.35;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 1200;
        const g = ctx.createGain();
        g.gain.value = 0.9;
        n.connect(f).connect(g).connect(this.ana);
        n.start();
      }
    } else if (tur === 'miknatis') {
      for (let i = 0; i < 6; i++) this.ton(300 + (i % 2) * 60, 0.12, 0.12, i * 0.08, 'square');
    } else if (tur === 'yagmur') {
      for (let i = 0; i < 8; i++) this.tin(0.3, 1800 + Math.random() * 1600, i * 0.06, 1);
    } else this.ton(1400, 0.9, 0.25, 0, 'sine', 200);
  }

  /** Satın alma: parlak iki tın. */
  satinAlma(): void {
    if (!this.ctx || this.sessiz) return;
    this.tin(0.5, 1568, 0, 1.4);
    this.tin(0.5, 2093, 0.08, 1.8);
  }

  /** Yetersiz bakiye / stok: kısa alçak uyarı. */
  red(): void {
    this.ton(150, 0.15, 0.2, 0, 'square', 110);
  }

  /** Büyük dökülme: müziğin ölçeğinde yükselen parlak dizi (F majör 7'li) + metal parıltı. */
  buyukDokulme(): void {
    if (simdiMs() - this.bastirDokulme < BASTIRMA_MS) return;
    this.hareket(YOGUNLUK_PAYI.dokulme);
    if (!this.ctx || this.sessiz) return;
    [9, 11, 13, 15, 16].forEach((d, i) => this.zil(midiFrekans(dereceNotasi(d + 7)), 0.11, 1.6 - i * 0.1, i * 0.07, 1.3));
    this.tin(0.45, midiFrekans(dereceNotasi(23)), 0.3, 2.2);
  }

  /**
   * Glif Patlaması başladı: tok "kasa kapısı açılır" sesi — iki sürgü tıkı, alçak gümbürtü ve kalın metal gövde,
   * menteşe/hava hışırtısı, ardından parlak açılış akoru (F majör 9). Müziğe süre boyunca parıltı katmanı eklenir.
   */
  patlamaBasladi(sure: number): void {
    this.bastirDokulme = simdiMs();
    this.hareket(YOGUNLUK_PAYI.patlama);
    this.muzik?.patlama(sure);
    const ctx = this.ctx;
    const ana = this.ana;
    if (!ctx || !ana || this.sessiz) return;
    const t0 = ctx.currentTime;
    // 1) sürgü: iki kısa metal tık
    this.tik(0.32, 2700, 0);
    this.tik(0.28, 2200, 0.075);
    // 2) gümbürtü: kapı yuvadan çıkar
    const ta = t0 + 0.13;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(96, ta);
    o.frequency.exponentialRampToValueAtTime(40, ta + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ta);
    g.gain.exponentialRampToValueAtTime(0.42, ta + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, ta + 0.5);
    o.connect(g).connect(ana);
    o.start(ta);
    o.stop(ta + 0.52);
    o.onended = () => g.disconnect();
    // 3) kalın metal gövde (süzgeçli, alçak uyumsuz kısmiler)
    const govde = ctx.createBiquadFilter();
    govde.type = 'lowpass';
    govde.frequency.value = 1500;
    govde.connect(ana);
    this.tin(0.7, 155, 0.13, 2.4, govde, 2);
    window.setTimeout(() => govde.disconnect(), 2000);
    // 4) menteşe / içeri dolan hava: bant geçiren gürültü 300 → 1800 Hz
    if (this.uzunGurultu) {
      const n = ctx.createBufferSource();
      n.buffer = this.uzunGurultu;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.4;
      f.frequency.setValueAtTime(300, ta);
      f.frequency.exponentialRampToValueAtTime(1800, ta + 0.6);
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.0001, ta);
      gg.gain.exponentialRampToValueAtTime(0.12, ta + 0.2);
      gg.gain.exponentialRampToValueAtTime(0.0001, ta + 0.65);
      n.connect(f).connect(gg).connect(ana);
      n.start(ta, 0, 0.7);
      n.onended = () => gg.disconnect();
    }
    // 5) açılış akoru: F5 A5 C6 G6 (yükselen)
    [16, 18, 20, 24].forEach((d, i) => this.zil(midiFrekans(dereceNotasi(d)), 0.095 - i * 0.01, 1.3 - i * 0.12, 0.3 + i * 0.06, 1.2));
  }

  /** Seri eşiği (3/5/10): kısa, yükselen onay tonu (D6→A6…); eşik büyüdükçe bir nota daha. Aynı anki birleşme sesi bastırılır. */
  seriBasamagi(seri: number): void {
    this.bastirBirlesme = simdiMs();
    this.hareket(YOGUNLUK_PAYI.seri);
    if (!this.ctx || !this.ana || this.sessiz) return;
    const notalar = seri >= 10 ? [86, 89, 93, 98] : seri >= 5 ? [86, 89, 93] : [86, 93];
    const son = notalar.length - 1;
    notalar.forEach((m, i) => {
      const f = midiFrekans(m);
      this.ton(f, i === son ? 0.28 : 0.11, 0.07, i * 0.07, 'triangle');
      this.zil(f, i === son ? 0.08 : 0.05, i === son ? 0.6 : 0.25, i * 0.07, 0.6);
    });
  }

  /** Seri kırıldı: yumuşak, cezalandırmayan inen iki nota (F5 → D5, sinüs, kısa). Küçük seri (< 2) sessiz geçer. */
  seriKirildi(onceki: number): void {
    if (onceki < 2 || !this.ctx || !this.ana || this.sessiz) return;
    this.ton(midiFrekans(KOK + 27), 0.2, 0.06, 0, 'sine');
    this.ton(midiFrekans(KOK + 24), 0.34, 0.05, 0.13, 'sine', midiFrekans(KOK + 24) * 0.985);
  }
}
