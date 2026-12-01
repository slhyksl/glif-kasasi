// Ajan 12 — Sahne ve Çizim Mühendisi. Renderer, kamera, ışık, parlama (bloom), ekran ölçekleme.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CEKIRDEK, type MakineTanim } from '../veri';
import { cizimOlcumu, dokuDokumu, nesneDokumu, UyarlamaliPiksel } from './performans';
import { cerceveCoz, dokunmaDunyaX, guvenliAlanHesapla, makineNoktalari, makineOlculeri, panoKuculmeSec, type EkranPayi, type KameraCozumu, type Nokta3 } from './kamera';

/** HUD ölçülemezse kullanılacak sabit paylar (CSS pikseli): üstte kasa paneli, altta stok/Yükselt şeridi. */
const VARSAYILAN_PAY: EkranPayi = { ust: 64, alt: 72, yan: 4 };
/** HUD ile makine arasında bırakılan boşluk (piksel). */
const HUD_BOSLUK = 8;

/** Üst HUD'un (kasa paneli, toz, ses) alt kenarını ve alt şeridin üst kenarını DOM'dan ölçer; yoksa sabit pay. */
function hudPayiOlc(yukseklik: number): EkranPayi {
  const pay = { ...VARSAYILAN_PAY };
  if (typeof document === 'undefined') return pay;
  let ustAlt = 0;
  for (const secici of ['.kasa-panel', '.toz-pill', '.ses-dugme']) {
    const r = document.querySelector(secici)?.getBoundingClientRect();
    if (r && r.height > 0) ustAlt = Math.max(ustAlt, r.bottom);
  }
  if (ustAlt > 0) pay.ust = ustAlt + HUD_BOSLUK;
  const alt = document.querySelector('.alt-serit')?.getBoundingClientRect();
  if (alt && alt.height > 0) pay.alt = yukseklik - alt.top + HUD_BOSLUK;
  return pay;
}

export interface SahneSecenek {
  dusukGuc: boolean;
}

export class Sahne {
  readonly renderer: WebGLRenderer;
  readonly sahne = new Scene();
  readonly kamera = new PerspectiveCamera(50, 1, 0.1, 100);
  private readonly composer: EffectComposer | null;
  private readonly bloom: UnrealBloomPass | null;
  private readonly bakis = new Vector3();
  private readonly kameraTaban = new Vector3();
  private readonly zorunlu: Nokta3[];
  private readonly istege: Nokta3[];
  private readonly istegeTabanY: number;
  private cozum: KameraCozumu | null = null;
  private olcu = { genislik: 1, yukseklik: 1, pay: VARSAYILAN_PAY, sabitPay: false };
  /** Ajan 18: kare süresine göre piksel oranını ayarlar (?sabitPiksel ile kapalı; düşük güçte oran zaten 1). */
  private readonly uyarlama: UyarlamaliPiksel | null;
  private sonCizim = 0;

  constructor(
    readonly tuval: HTMLCanvasElement,
    private readonly makine: MakineTanim,
    readonly secenek: SahneSecenek,
  ) {
    // Ajan 18: kenar yumuşatma (MSAA) kapalı. Normal modda sahne parlama zincirinin kendi (MSAA'sız) hedefine çizilir;
    // tuvale yalnızca tam ekran bir dörtgen düşer, yani tuvalin MSAA'sı görüntüyü değiştirmeden bellek ve bant yiyordu.
    this.renderer = new WebGLRenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance' });
    const arama = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    const cihazOrani = Math.min(window.devicePixelRatio || 1, secenek.dusukGuc ? 1 : 2);
    this.uyarlama = secenek.dusukGuc || arama.has('sabitPiksel') ? null : new UyarlamaliPiksel(cihazOrani);
    this.renderer.setPixelRatio(cihazOrani);
    // Çağrı sayısı karenin tamamını (gölge + ana + parlama geçişleri) göstersin: sıfırlama ciz() başında.
    this.renderer.info.autoReset = false;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.renderer.shadowMap.enabled = !secenek.dusukGuc;
    this.renderer.shadowMap.type = PCFShadowMap;

    this.sahne.background = new Color('#05060d');
    this.sahne.fog = new Fog('#05060d', 18, 36);
    const pmrem = new PMREMGenerator(this.renderer);
    this.sahne.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.sahne.environmentIntensity = 0.45;
    pmrem.dispose();

    const n = makineNoktalari(makineOlculeri(makine, CEKIRDEK.birakma.yukseklik, CEKIRDEK.para.yaricap));
    this.zorunlu = n.zorunlu;
    this.istege = n.istege;
    this.istegeTabanY = n.tabanY;

    this.isiklariKur();

    if (secenek.dusukGuc) {
      this.composer = null;
      this.bloom = null;
    } else {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.sahne, this.kamera));
      this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.32, 0.35, 0.95);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    if (arama.has('test')) this.perfKancasiKur();
  }

  /** Ölçüm kancası (yalnızca ?test): çizim sayıları, nesne dökümü, nesne gizleme, piksel oranı. */
  private perfKancasiKur(): void {
    let dokum: ReturnType<typeof nesneDokumu> | null = null;
    (window as unknown as Record<string, unknown>).__glifPerf = {
      olc: () => cizimOlcumu(this.renderer, this.sahne),
      liste: () => (dokum = nesneDokumu(this.sahne)).liste,
      dokular: () => dokuDokumu(this.sahne),
      gizle: (no: number, gizli = true) => {
        const o = (dokum ?? (dokum = nesneDokumu(this.sahne))).nesneler[no];
        if (o) o.visible = !gizli;
      },
      nesne: (no: number) => (dokum ?? (dokum = nesneDokumu(this.sahne))).nesneler[no],
      sahne: () => this.sahne,
      gorunur: (no: number) => {
        let o = (dokum ?? (dokum = nesneDokumu(this.sahne))).nesneler[no] as Object3D | null;
        while (o) {
          if (!o.visible) return false;
          o = o.parent;
        }
        return true;
      },
      /** Karşılaştırma için: parlama zincirini eski gibi tam çözünürlükte boyutla (true) ya da CSS pikseline göre (false). */
      parlamaTam: (tam: boolean) => {
        const pr = this.renderer.getPixelRatio();
        if (tam) this.bloom?.setSize(this.olcu.genislik * pr, this.olcu.yukseklik * pr);
        else this.parlamaBoyutla();
      },
      pikselOrani: (oran?: number) => {
        if (oran) this.pikselOraniAyarla(oran);
        return this.renderer.getPixelRatio();
      },
    };
  }

  /** Piksel oranını değiştirir; çizim hedefleri yeni orana göre yeniden boyutlanır. */
  pikselOraniAyarla(oran: number): void {
    this.renderer.setPixelRatio(oran);
    this.renderer.setSize(this.olcu.genislik, this.olcu.yukseklik, false);
    this.composer?.setPixelRatio(oran);
    this.parlamaBoyutla();
  }

  /**
   * Parlama (bloom) zinciri piksel oranından bağımsız, CSS pikseline göre boyutlanır: telefonda (oran 2) 4 kat az piksel
   * işler. Parlamanın yayılımı ve gücü, parlaklık ölçümünün yapıldığı 1x ekrandakiyle aynı olur (önceden yüksek
   * çözünürlüklü ekranda hale daha dar çıkıyordu). Bulanık bir katman olduğu için çözünürlük farkı görünmez.
   */
  private parlamaBoyutla(): void {
    this.bloom?.setSize(this.olcu.genislik, this.olcu.yukseklik);
  }

  private isiklariKur(): void {
    const t = this.makine.tema;
    const o = this.makine.olcu;
    this.sahne.add(new HemisphereLight('#3a4a7a', '#05060a', 0.55));
    const ana = new DirectionalLight('#fff3e0', 1.7);
    ana.position.set(-3, 14, 8);
    ana.target.position.set(0, 0, -1.5);
    ana.castShadow = true;
    ana.shadow.mapSize.set(1024, 1024);
    const c = ana.shadow.camera;
    c.left = -6;
    c.right = 6;
    c.top = 8;
    c.bottom = -8;
    c.near = 1;
    c.far = 40;
    ana.shadow.bias = -0.0008;
    ana.shadow.normalBias = 0.02;
    this.sahne.add(ana, ana.target);
    const sol = new PointLight(t.neon, 5, 12, 1.8);
    sol.position.set(-o.genislik / 2 - 0.5, 3.5, -1);
    const sag = new PointLight(t.ikincil, 5, 12, 1.8);
    sag.position.set(o.genislik / 2 + 0.5, 3.5, -2.5);
    // Kasa ışığı: ödül yönünü gösterir ama ön sıradaki ve düşen paraları beyaza yakmasın
    // (1.8 → 0.9, zeminin altında ve önde: düşen paraya yandan, yığına üstten vurur; parlama kuralı, test bulgusu B07)
    const kasa = new PointLight(t.kasa, 0.9, 6, 1.6);
    kasa.position.set(0, -0.2, o.zeminOnZ + 2.4);
    this.sahne.add(sol, sag, kasa);
  }

  /**
   * Makine her en-boy oranında ekrana sığar: bırakma çizgisi/kapılar üst HUD'un altında, kasa ağzı alt şeridin üstünde.
   * `pay` verilmezse HUD DOM'dan ölçülür (bir kare sonra yeniden ölçülür; yazı tipi/yerleşim gecikmesine karşı).
   */
  boyutla(genislik: number, yukseklik: number, pay?: EkranPayi): void {
    this.renderer.setSize(genislik, yukseklik, false);
    this.composer?.setSize(genislik, yukseklik);
    this.olcu = { genislik, yukseklik, pay: pay ?? hudPayiOlc(yukseklik), sabitPay: !!pay };
    this.parlamaBoyutla();
    this.kameraKur();
    if (!pay && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (this.olcu.sabitPay || this.olcu.genislik !== genislik || this.olcu.yukseklik !== yukseklik) return;
        const yeni = hudPayiOlc(yukseklik);
        const eski = this.olcu.pay;
        if (Math.abs(yeni.ust - eski.ust) > 1 || Math.abs(yeni.alt - eski.alt) > 1) {
          this.olcu.pay = yeni;
          this.kameraKur();
        }
      });
    }
  }

  private kameraKur(): void {
    const { genislik, yukseklik, pay } = this.olcu;
    const oran = genislik / Math.max(1, yukseklik);
    const c = cerceveCoz({
      oran,
      alan: guvenliAlanHesapla(genislik, yukseklik, pay),
      zorunlu: this.zorunlu,
      // arka pano üstü: dikey ekranda yalnızca oyun alanını küçültmeden sığıyorsa; yatayda makineyi en çok %10 küçülterek
      istege: { noktalar: this.istege, tabanY: this.istegeTabanY, enCokKuculme: panoKuculmeSec(oran) },
    });
    this.cozum = c;
    this.kamera.aspect = oran;
    this.kamera.fov = c.fov;
    this.kameraTaban.set(c.konum.x, c.konum.y, c.konum.z);
    this.bakis.set(c.konum.x + c.ileri.x * 10, c.konum.y + c.ileri.y * 10, c.konum.z + c.ileri.z * 10);
    this.kamera.position.copy(this.kameraTaban);
    this.kamera.lookAt(this.bakis);
    this.kamera.updateProjectionMatrix();
  }

  /**
   * Ekran noktasını (piksel) bırakma x'ine çevirir: paranın düştüğü düşey düzlemde (z = bırakma z) dokunulan noktayı
   * bulur; böylece düşen para ekranda parmağın x'inden geçer.
   */
  ekranXdenDunyaX(px: number, py: number): number | null {
    if (!this.cozum) return null;
    const r = this.tuval.getBoundingClientRect();
    const ndcX = ((px - r.left) / Math.max(1, r.width)) * 2 - 1;
    const ndcY = -((py - r.top) / Math.max(1, r.height)) * 2 + 1;
    return dokunmaDunyaX(this.cozum, ndcX, ndcY, this.makine.birakma.z, this.makine.itici.yukseklik, CEKIRDEK.birakma.yukseklik);
  }

  /** Son kamera çözümü (test kancası ve ölçüm için). */
  kameraCozumu(): KameraCozumu | null {
    return this.cozum;
  }

  ciz(sarsintiX: number, sarsintiY: number): void {
    const simdi = performance.now();
    if (this.uyarlama && this.sonCizim > 0) {
      const yeni = this.uyarlama.ekle(simdi - this.sonCizim);
      if (yeni !== null) this.pikselOraniAyarla(yeni);
    }
    this.sonCizim = simdi;
    this.renderer.info.reset();
    this.kamera.position.set(this.kameraTaban.x + sarsintiX, this.kameraTaban.y + sarsintiY, this.kameraTaban.z);
    this.kamera.lookAt(this.bakis.x + sarsintiX * 0.5, this.bakis.y + sarsintiY * 0.5, this.bakis.z);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.sahne, this.kamera);
  }

  cizimSayisi(): number {
    return this.renderer.info.render.calls;
  }
}
