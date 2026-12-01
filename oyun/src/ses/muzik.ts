// Ajan 17 — Ses Mühendisi. Ortam müziği: tamamen Web Audio ile kodla üretilir, ses dosyası yoktur.
// Tarz: koyu synth / lo-fi. Yavaş 7'li akorlar (yumuşak pad), hafif bas, seyrek arpej ve çan, çok hafif ritim.
// Döngü hissi vermemek için: birkaç ilerleyiş arasında rastgele geçiş, ses yürütmeli akor çevrimleri,
// adım adım olasılıklı arpej/çan, ara sıra "nefes" ölçüleri, yavaş dolaşan süzgeç.
// Zamanlama: AudioContext saatine göre ileriye dönük planlama (lookahead). Zamanlayıcı yalnızca uyandırır;
// her adımın zamanı baslangic + n × adimSuresi formülüyle hesaplanır, toplanarak kaymaz.
// Dinamik yoğunluk: oyun olayları Yogunluk'u artırır, zamanla söner; yüksekken nabız katmanı ve sık hi-hat eklenir.

// ---------------------------------------------------------------------------------------------
// Saf yardımcılar (AudioContext gerektirmez; test/birim/muzik.test.ts)
// ---------------------------------------------------------------------------------------------

/** Ton merkezi: D3 (MIDI 50). */
export const KOK = 50;
/** Doğal minör (aeolian) — re minör. */
export const OLCEK: readonly number[] = [0, 2, 3, 5, 7, 8, 10];
/** Minör pentatonik (çan ve kasa sesleri için; her zaman ölçek içinde). */
export const PENTATONIK: readonly number[] = [0, 3, 5, 7, 10];
export const TEMPO = 68;
/** Ölçü başına sekizlik adım sayısı (4/4). */
export const OLCU_ADIM = 8;
/** Sekizlik adımın süresi (sn). */
export const ADIM_SURESI = 60 / TEMPO / 2;
/** Swing: tek numaralı adımlar adım süresinin bu kesri kadar geç çalar (lo-fi oturuşu). */
export const SALINIM = 0.16;

/**
 * Akor ilerleyişleri: ölçek dereceleri (0 = i). 1. derece (azaltılmış) kullanılmaz.
 * Her akor bir ölçü sürer; 4'lük ilerleyiş ≈ 14 sn, 8'lik ≈ 28 sn.
 */
export const ILERLEYISLER: readonly (readonly number[])[] = [
  [0, 5, 2, 6], // Dm7 B♭maj7 Fmaj7 C7
  [0, 3, 5, 4], // Dm7 Gm7 B♭maj7 Am7
  [5, 6, 0, 0], // B♭maj7 C7 Dm7 Dm7
  [0, 6, 5, 4], // Dm7 C7 B♭maj7 Am7
  [3, 4, 0, 5], // Gm7 Am7 Dm7 B♭maj7
  [0, 5, 2, 6, 3, 5, 4, 4],
  [5, 3, 0, 4, 5, 6, 0, 0],
  [0, 2, 3, 0, 5, 6, 4, 4],
];

export function midiFrekans(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** Notanın (MIDI) ölçek içinde olup olmadığı. */
export function olcekteMi(m: number, kok = KOK, olcek: readonly number[] = OLCEK): boolean {
  const s = (((m - kok) % 12) + 12) % 12;
  return olcek.includes(s);
}

/** Ölçek derecesinden MIDI notası (derece 7 ve üstü üst oktavlara taşar). */
export function dereceNotasi(derece: number, kok = KOK, olcek: readonly number[] = OLCEK): number {
  const n = olcek.length;
  const oktav = Math.floor(derece / n);
  const d = ((derece % n) + n) % n;
  return kok + 12 * oktav + olcek[d];
}

/** Dereceye göre üst üste üçlülerden akor (4 ses = 7'li akor), kök durumda, artan sırada. */
export function akorNotalari(derece: number, sesSayisi = 4, kok = KOK, olcek: readonly number[] = OLCEK): number[] {
  const cikti: number[] = [];
  for (let i = 0; i < sesSayisi; i++) cikti.push(dereceNotasi(derece + 2 * i, kok, olcek));
  return cikti;
}

/**
 * Ses yürütme: yeni akorun çevrimini ve oktavını, önceki akora en az hareketle geçecek
 * şekilde seçer; sonuç [alt, ust] aralığında kalır. Perde sınıfları korunur.
 */
export function sesYurut(onceki: readonly number[] | null, akor: readonly number[], alt = 55, ust = 77): number[] {
  const k = akor.length;
  const merkez = (alt + ust) / 2;
  let enIyi: number[] = [];
  let enIyiMaliyet = Infinity;
  const sirali = [...akor].sort((a, b) => a - b);
  for (let r = 0; r < k; r++) {
    const cevrim = sirali.map((m, i) => (i < r ? m + 12 : m)).sort((a, b) => a - b);
    for (let o = -4; o <= 4; o++) {
      const aday = cevrim.map((m) => m + 12 * o);
      if (aday[0] < alt || aday[k - 1] > ust) continue;
      let maliyet = 0;
      if (onceki && onceki.length === k) for (let i = 0; i < k; i++) maliyet += Math.abs(aday[i] - onceki[i]);
      else maliyet = Math.abs((aday[0] + aday[k - 1]) / 2 - merkez);
      if (maliyet < enIyiMaliyet) {
        enIyiMaliyet = maliyet;
        enIyi = aday;
      }
    }
  }
  return enIyi.length ? enIyi : sirali;
}

/** Tohumlu, hızlı rastgele sayı üreteci (mulberry32). [0, 1) döndürür. */
export function rastgeleUret(tohum: number): () => number {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bir sonraki ilerleyiş: şimdikinden farklı rastgele biri. */
export function sonrakiIlerleyis(simdiki: number, rng: () => number, adet = ILERLEYISLER.length): number {
  if (adet <= 1) return 0;
  let i = Math.floor(rng() * (adet - 1));
  if (i >= simdiki) i++;
  return Math.min(adet - 1, i);
}

/** Bas notası: akorun kökü, MIDI 38–49 aralığına indirilmiş. */
export function basNotasi(kokNota: number): number {
  let m = kokNota;
  while (m > 49) m -= 12;
  while (m < 38) m += 12;
  return m;
}

/** Arpej notası: akor seslerinden biri, bir ya da iki oktav yukarıda; MIDI 62–86. */
export function arpNotasi(akor: readonly number[], rng: () => number): number {
  let m = akor[Math.floor(rng() * akor.length) % akor.length] + (rng() < 0.6 ? 12 : 24);
  while (m > 86) m -= 12;
  while (m < 62) m += 12;
  return m;
}

/** Çan notası: pentatonikten, D5–C7 arası. */
export function canNotasi(rng: () => number): number {
  const s = PENTATONIK[Math.floor(rng() * PENTATONIK.length) % PENTATONIK.length];
  return KOK + 24 + s + (rng() < 0.3 ? 12 : 0);
}

/** n. adımın zamanı (swing dahil). Toplama değil çarpma: kayma birikmez. */
export function adimZamani(baslangic: number, n: number, adimSuresi = ADIM_SURESI, salinim = SALINIM): number {
  return baslangic + n * adimSuresi + (n % 2 === 1 ? salinim * adimSuresi : 0);
}

/**
 * İleriye dönük planlayıcı. al(simdi, bitis) çağrıldıkça [simdi, bitis) penceresine düşen adımları
 * bir kez ve sırayla verir. Çok geç kalındıysa (sekme donması) eski adımları yığmaz, sonraki vuruşa atlar.
 */
export class Zamanlayici {
  private sonraki = 0;
  constructor(
    readonly baslangic: number,
    readonly adimSuresi = ADIM_SURESI,
    readonly salinim = SALINIM,
    readonly hizalama = 2,
  ) {}

  zaman(n: number): number {
    return adimZamani(this.baslangic, n, this.adimSuresi, this.salinim);
  }

  get siradaki(): number {
    return this.sonraki;
  }

  al(simdi: number, bitis: number, tolerans = 0.06): { n: number; t: number }[] {
    const cikti: { n: number; t: number }[] = [];
    if (this.zaman(this.sonraki) < simdi - tolerans) {
      const n = Math.ceil((simdi - this.baslangic) / this.adimSuresi);
      this.sonraki = Math.max(this.sonraki, Math.ceil(n / this.hizalama) * this.hizalama);
    }
    while (this.zaman(this.sonraki) < bitis) {
      cikti.push({ n: this.sonraki, t: Math.max(this.zaman(this.sonraki), simdi) });
      this.sonraki++;
    }
    return cikti;
  }
}

/** Oyun etkinliği birikimi (0..1); yarı ömürle üstel söner. Zaman: AudioContext saniyesi. */
export class Yogunluk {
  private d = 0;
  private son = 0;
  constructor(readonly yariOmur = 5.5) {}

  get deger(): number {
    return this.d;
  }

  /** t anına kadar söndürür ve değeri döndürür. Geriye giden zaman yok sayılır. */
  ilerlet(t: number): number {
    if (t > this.son) {
      this.d *= Math.pow(0.5, (t - this.son) / this.yariOmur);
      if (this.d < 1e-3) this.d = 0;
      this.son = t;
    }
    return this.d;
  }

  ekle(miktar: number, t: number): void {
    this.ilerlet(t);
    this.d = Math.min(1, Math.max(0, this.d + miktar));
  }
}

/** Glif Patlaması parıltı katmanının düzeyi (0..1): 0,5 sn'de girer, son 1,5 sn'de söner; aralık dışında 0. */
export function patlamaDuzeyi(t: number, bas: number, son: number): number {
  if (!(son > bas) || t < bas || t >= son) return 0;
  return Math.min(1, (t - bas) / 0.5, (son - t) / 1.5);
}

/** Parıltı notası: yarım ölçüde akor sesleri üzerinden yükselen, sonra bir oktav yukarıda süren arpej; ≤ MIDI 88. */
export function parlakNota(n: number, akor: readonly number[]): number {
  const k = ((n % OLCU_ADIM) + OLCU_ADIM) % OLCU_ADIM;
  const sirali = [...akor].sort((a, b) => a - b);
  let m = sirali[k % sirali.length] + 12 * (1 + Math.floor(k / sirali.length));
  while (m > 88) m -= 12;
  return m;
}

/** Yoğunluktan ek katman düzeyine (0..1), yumuşak eşik. */
export function katmanSeviyesi(y: number): number {
  const a = 0.2;
  const b = 0.62;
  const x = Math.min(1, Math.max(0, (y - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

export interface AdimPlani {
  kick: number;
  trampet: number;
  hat: number;
  bas: number;
  arp: number;
  can: number;
  nabiz: number;
}

/** Bir adımda hangi çalgının hangi güçte (0 = çalmaz, 0..1) çalacağı. */
export function adimPlani(n: number, y: number, rng: () => number): AdimPlani {
  const k = ((n % OLCU_ADIM) + OLCU_ADIM) % OLCU_ADIM;
  const kat = katmanSeviyesi(y);
  const p: AdimPlani = { kick: 0, trampet: 0, hat: 0, bas: 0, arp: 0, can: 0, nabiz: 0 };
  // Ritim: kick 1 ve 3. vuruşta, yoğunken senkoplu ek vuruş; yumuşak trampet 2 ve 4'te.
  if (k === 0) p.kick = 1;
  else if (k === 4) p.kick = rng() < 0.75 ? 0.8 : 0;
  else if (k === 5 && kat > 0.5 && rng() < 0.5) p.kick = 0.55;
  if (k === 2 || k === 6) p.trampet = rng() < 0.85 + 0.15 * kat ? 0.7 + 0.3 * rng() : 0;
  if (k % 2 === 1) p.hat = rng() < 0.4 + 0.6 * kat ? 0.5 + 0.5 * rng() : 0;
  else if (k !== 0 && kat > 0.5 && rng() < 0.5) p.hat = 0.35;
  // Bas: ölçü başında uzun kök, ara sıra kısa geçiş notası.
  if (k === 0) p.bas = 1;
  else if (k === 6) p.bas = rng() < 0.3 + 0.4 * kat ? 0.6 : 0;
  else if (k === 3 && kat > 0.3 && rng() < 0.5) p.bas = 0.5;
  // Arpej seyrek; yoğunlukla sıklaşır. Çan çok seyrek, arpejin olmadığı adımda.
  const arpOlasilik = (k % 2 === 0 ? 0.34 : 0.22) + 0.25 * kat;
  if (rng() < arpOlasilik) p.arp = 0.55 + 0.45 * rng();
  else if (rng() < 0.05 + 0.04 * kat) p.can = 0.6 + 0.4 * rng();
  if (kat > 0.02) p.nabiz = kat;
  return p;
}

// ---------------------------------------------------------------------------------------------
// Web Audio çalgıları
// ---------------------------------------------------------------------------------------------

/** Ana planlama: bu kadar sn ileriyi planla; zamanlayıcı bu sıklıkla uyanır. */
export const ILERI_BAKIS = 0.6;
export const UYANMA_MS = 120;

/**
 * Karışım düzeyleri. Müzik oyun zincirinde (ana kazanç 0,75 + sınırlayıcının otomatik telafi kazancı)
 * efektlerden belirgin biçimde alçak kalacak şekilde ölçülerek ayarlandı (rapor: tur 1).
 */
export const KARISIM = {
  cikis: 0.32,
  pad: 0.028,
  bas: 0.09,
  arp: 0.05,
  can: 0.035,
  nabiz: 0.045,
  kick: 0.085,
  trampet: 0.022,
  hat: 0.011,
  yankiGeri: 0.34,
  parilti: 0.08,
} as const;

export class Muzik {
  readonly yogunluk: Yogunluk;
  private readonly ctx: BaseAudioContext;
  private readonly cikis: GainNode;
  private readonly padGiris: GainNode;
  private readonly padSuzgec: BiquadFilterNode;
  private readonly yankiGiris: GainNode;
  private readonly katman: GainNode;
  private readonly davul: GainNode;
  private readonly dalga: PeriodicWave;
  private readonly gurultu: AudioBuffer;
  private readonly rng: () => number;
  private zamanlayici: Zamanlayici | null = null;
  private zamanlayiciNo: ReturnType<typeof setInterval> | null = null;
  private susuk = false;
  private ilerleyis = 0;
  private akorSira = 0;
  private akor: number[] = [];
  private kok = KOK;
  private nefes = false;
  private sonKat = -1;
  private acildi = false;
  private patlamaBas = 0;
  private patlamaSon = 0;

  constructor(ctx: BaseAudioContext, hedef: AudioNode, yogunluk = new Yogunluk(), tohum = (Math.random() * 2 ** 32) >>> 0) {
    this.ctx = ctx;
    this.yogunluk = yogunluk;
    this.rng = rastgeleUret(tohum);
    this.ilerleyis = Math.floor(this.rng() * ILERLEYISLER.length);

    this.cikis = ctx.createGain();
    this.cikis.gain.value = 0;
    this.cikis.connect(hedef);

    // Pad: yumuşak dalga → ortak alçak geçiren süzgeç (yavaş LFO) → kuru + koro (hafif gecikmeli, yana açık).
    this.padGiris = ctx.createGain();
    this.padSuzgec = ctx.createBiquadFilter();
    this.padSuzgec.type = 'lowpass';
    this.padSuzgec.frequency.value = 950;
    this.padSuzgec.Q.value = 0.6;
    this.padGiris.connect(this.padSuzgec);
    this.padSuzgec.connect(this.cikis);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.043;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 300;
    lfo.connect(lfoG).connect(this.padSuzgec.frequency);
    lfo.start();
    const koro = ctx.createDelay(0.05);
    koro.delayTime.value = 0.014;
    const koroLfo = ctx.createOscillator();
    koroLfo.frequency.value = 0.21;
    const koroLfoG = ctx.createGain();
    koroLfoG.gain.value = 0.0025;
    koroLfo.connect(koroLfoG).connect(koro.delayTime);
    koroLfo.start();
    const koroG = ctx.createGain();
    koroG.gain.value = 0.55;
    this.padSuzgec.connect(koro).connect(koroG);
    this.yanaAc(koroG, 0.7).connect(this.cikis);

    // Yankı: noktalı sekizlik gecikme, geri beslemede alçak geçiren süzgeç (lo-fi kararması).
    this.yankiGiris = ctx.createGain();
    const gecikme = ctx.createDelay(2);
    gecikme.delayTime.value = ADIM_SURESI * 1.5;
    const geri = ctx.createGain();
    geri.gain.value = KARISIM.yankiGeri;
    const kararma = ctx.createBiquadFilter();
    kararma.type = 'lowpass';
    kararma.frequency.value = 2200;
    this.yankiGiris.connect(gecikme);
    gecikme.connect(kararma).connect(geri).connect(gecikme);
    const yankiCikis = ctx.createGain();
    yankiCikis.gain.value = 0.6;
    kararma.connect(yankiCikis);
    this.yanaAc(yankiCikis, -0.45).connect(this.cikis);

    this.katman = ctx.createGain();
    this.katman.gain.value = 0;
    this.katman.connect(this.cikis);
    this.davul = ctx.createGain();
    this.davul.connect(this.cikis);

    // Yumuşak testere: harmonikler 1/n^1.4 ile düşer (pad ve nabız için sıcak tını).
    const N = 18;
    const gercel = new Float32Array(N);
    const sanal = new Float32Array(N);
    for (let i = 1; i < N; i++) sanal[i] = 1 / Math.pow(i, 1.4);
    this.dalga = ctx.createPeriodicWave(gercel, sanal);

    const uzunluk = Math.floor(ctx.sampleRate * 1);
    this.gurultu = ctx.createBuffer(1, uzunluk, ctx.sampleRate);
    const veri = this.gurultu.getChannelData(0);
    for (let i = 0; i < uzunluk; i++) veri[i] = this.rng() * 2 - 1;
  }

  /** Zamanlayıcıyı başlatır (ilk çağrıda yavaşça açılır). Tekrar çağrılabilir. */
  baslat(): void {
    if (!this.acildi) {
      this.acildi = true;
      const t = this.ctx.currentTime;
      this.cikis.gain.setValueAtTime(0, t);
      this.cikis.gain.linearRampToValueAtTime(KARISIM.cikis, t + 5);
    }
    this.planla(this.ctx.currentTime + ILERI_BAKIS);
    if (this.zamanlayiciNo === null && typeof setInterval === 'function') {
      this.zamanlayiciNo = setInterval(() => this.planla(this.ctx.currentTime + ILERI_BAKIS), UYANMA_MS);
    }
  }

  /** Zamanlayıcıyı durdurur (planlanmış en fazla ILERI_BAKIS sn'lik notalar çalar). */
  durdur(): void {
    if (this.zamanlayiciNo !== null) clearInterval(this.zamanlayiciNo);
    this.zamanlayiciNo = null;
  }

  /** Susturulunca yeni nota planlanmaz (zaman ilerlemeye devam eder). */
  sustur(kapali: boolean): void {
    this.susuk = kapali;
  }

  /** Glif Patlaması: sure sn boyunca hafif parıltı katmanı (yükselen zil arpeji); bitince kendiliğinden söner. */
  patlama(sure: number): void {
    const t = this.ctx.currentTime;
    this.patlamaBas = t;
    this.patlamaSon = t + Math.max(0, sure);
  }

  get calisiyor(): boolean {
    return this.zamanlayiciNo !== null;
  }

  /** bitis zamanına kadar olan adımları planlar. Çevrimdışı ölçüm için doğrudan da çağrılabilir. */
  planla(bitis: number): void {
    const simdi = this.ctx.currentTime;
    if (!this.zamanlayici) this.zamanlayici = new Zamanlayici(simdi + 0.08);
    for (const { n, t } of this.zamanlayici.al(simdi, bitis)) this.adim(n, t);
  }

  private adim(n: number, t: number): void {
    const y = this.yogunluk.ilerlet(t);
    const kat = katmanSeviyesi(y);
    if (Math.abs(kat - this.sonKat) > 0.01) {
      this.sonKat = kat;
      this.katman.gain.setTargetAtTime(kat * 0.9, t, 0.7);
      this.padSuzgec.frequency.setTargetAtTime(950 + 750 * kat, t, 1.6);
    }
    if (this.susuk) return;
    const k = n % OLCU_ADIM;
    if (k === 0) this.yeniAkor(t);
    if (!this.akor.length) return;
    const p = adimPlani(n, y, this.rng);
    const olcu = OLCU_ADIM * ADIM_SURESI;
    if (p.kick) this.kick(t, p.kick);
    if (p.trampet) this.trampet(t, p.trampet);
    if (p.hat) this.hat(t, p.hat, kat > 0.6 && k === 7);
    if (p.bas) this.bas(basNotasi(this.kok) + (k === 0 ? 0 : this.rng() < 0.5 ? 12 : 7), t, k === 0 ? olcu * 0.85 : ADIM_SURESI * 0.9, p.bas);
    if (p.arp && !this.nefes) this.zil(arpNotasi(this.akor, this.rng), t, p.arp * KARISIM.arp, 2, 1.6, 1.1, (this.rng() - 0.5) * 0.7, 0.35);
    if (p.can) this.zil(canNotasi(this.rng), t, p.can * KARISIM.can, 3.5, 2.2, 2.8, (this.rng() - 0.5) * 0.9, 0.55);
    if (p.nabiz) this.nabiz(this.akor[n % this.akor.length] + 12, t, p.nabiz);
    const pd = patlamaDuzeyi(t, this.patlamaBas, this.patlamaSon);
    if (pd > 0) this.zil(parlakNota(n, this.akor), t, KARISIM.parilti * pd, 2, 0.8, 0.9, k % 2 ? 0.45 : -0.45, 0.45);
  }

  private yeniAkor(t: number): void {
    if (this.akorSira >= ILERLEYISLER[this.ilerleyis].length) {
      this.ilerleyis = sonrakiIlerleyis(this.ilerleyis, this.rng);
      this.akorSira = 0;
    }
    const derece = ILERLEYISLER[this.ilerleyis][this.akorSira++];
    const ham = akorNotalari(derece);
    this.kok = ham[0];
    this.akor = sesYurut(this.akor.length ? this.akor : null, ham);
    this.nefes = this.rng() < 0.18;
    this.pad(this.akor, t, OLCU_ADIM * ADIM_SURESI);
  }

  private yanaAc(dugum: AudioNode, pan: number): AudioNode {
    const c = this.ctx;
    if (typeof c.createStereoPanner !== 'function') return dugum;
    const p = c.createStereoPanner();
    p.pan.value = pan;
    dugum.connect(p);
    return p;
  }

  private pad(notalar: readonly number[], t: number, sure: number): void {
    const c = this.ctx;
    for (const m of notalar) {
      const f = midiFrekans(m);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(KARISIM.pad, t + 1.3);
      g.gain.setValueAtTime(KARISIM.pad, t + sure);
      g.gain.setTargetAtTime(0, t + sure, 0.55);
      g.connect(this.padGiris);
      const bitis = t + sure + 3.2;
      for (const sapma of [-7, 7]) {
        const o = c.createOscillator();
        o.setPeriodicWave(this.dalga);
        o.frequency.value = f;
        o.detune.value = sapma + (this.rng() - 0.5) * 4;
        o.connect(g);
        o.start(t);
        o.stop(bitis);
        if (sapma > 0) o.onended = () => g.disconnect();
      }
    }
  }

  private bas(m: number, t: number, sure: number, guc: number): void {
    const c = this.ctx;
    const f = midiFrekans(m);
    const g = c.createGain();
    const tepe = KARISIM.bas * guc;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(tepe, t + 0.02);
    g.gain.setTargetAtTime(tepe * 0.55, t + 0.02, 0.35);
    g.gain.setTargetAtTime(0, t + sure, 0.09);
    g.connect(this.cikis);
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    // Küçük hoparlörde duyulsun diye üst oktavda hafif üçgen
    const o2 = c.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f * 2;
    const g2 = c.createGain();
    g2.gain.value = 0.22;
    o.connect(g);
    o2.connect(g2).connect(g);
    const bitis = t + sure + 0.6;
    o.start(t);
    o2.start(t);
    o.stop(bitis);
    o2.stop(bitis);
    o.onended = () => g.disconnect();
  }

  /** FM zil: arpej (oran 2, uyumlu) ve çan (oran 3.5, metalik) için. */
  private zil(m: number, t: number, tepe: number, oran: number, indeks: number, sure: number, pan: number, yanki: number): void {
    const c = this.ctx;
    const f = midiFrekans(m);
    const tas = c.createOscillator();
    tas.frequency.value = f;
    const mod = c.createOscillator();
    mod.frequency.value = f * oran;
    const modG = c.createGain();
    modG.gain.setValueAtTime(f * indeks, t);
    modG.gain.exponentialRampToValueAtTime(f * indeks * 0.04 + 0.01, t + sure * 0.5);
    mod.connect(modG).connect(tas.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(tepe, t + 0.006);
    g.gain.setTargetAtTime(0, t + 0.006, sure / 4.5);
    tas.connect(g);
    const cikis = this.yanaAc(g, pan);
    cikis.connect(this.cikis);
    const gonder = c.createGain();
    gonder.gain.value = yanki;
    g.connect(gonder).connect(this.yankiGiris);
    const bitis = t + sure + 0.1;
    tas.start(t);
    mod.start(t);
    tas.stop(bitis);
    mod.stop(bitis);
    tas.onended = () => {
      g.disconnect();
      modG.disconnect();
      gonder.disconnect();
      if (cikis !== g) cikis.disconnect();
    };
  }

  /** Yoğunluk katmanı: kısa, süzgeci kapanan nabız notası. */
  private nabiz(m: number, t: number, guc: number): void {
    const c = this.ctx;
    const o = c.createOscillator();
    o.setPeriodicWave(this.dalga);
    o.frequency.value = midiFrekans(m);
    const s = c.createBiquadFilter();
    s.type = 'lowpass';
    s.Q.value = 2;
    s.frequency.setValueAtTime(2400, t);
    s.frequency.exponentialRampToValueAtTime(380, t + 0.16);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(KARISIM.nabiz * (0.6 + 0.4 * guc), t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.004, 0.07);
    o.connect(s).connect(g).connect(this.katman);
    const gonder = c.createGain();
    gonder.gain.value = 0.25;
    g.connect(gonder).connect(this.yankiGiris);
    o.start(t);
    o.stop(t + 0.45);
    o.onended = () => {
      g.disconnect();
      gonder.disconnect();
    };
  }

  private kick(t: number, guc: number): void {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(115, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(KARISIM.kick * guc, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g).connect(this.davul);
    o.start(t);
    o.stop(t + 0.36);
    o.onended = () => g.disconnect();
  }

  private gurultuKaynagi(t: number, sure: number): AudioBufferSourceNode {
    const n = this.ctx.createBufferSource();
    n.buffer = this.gurultu;
    n.start(t, this.rng() * 0.7, sure);
    return n;
  }

  private trampet(t: number, guc: number): void {
    const c = this.ctx;
    const n = this.gurultuKaynagi(t, 0.16);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1700;
    f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(KARISIM.trampet * guc, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    n.connect(f).connect(g).connect(this.davul);
    n.onended = () => g.disconnect();
  }

  private hat(t: number, guc: number, acik: boolean): void {
    const c = this.ctx;
    const sure = acik ? 0.14 : 0.045;
    const n = this.gurultuKaynagi(t, sure + 0.01);
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7200;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(KARISIM.hat * guc, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    n.connect(f).connect(g).connect(this.davul);
    n.onended = () => g.disconnect();
  }
}
