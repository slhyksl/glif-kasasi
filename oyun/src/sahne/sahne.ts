// Ajan 12 — Sahne ve Çizim Mühendisi. Renderer, kamera, ışık, parlama (bloom), ekran ölçekleme.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  Raycaster,
  Plane,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { MakineTanim } from '../veri';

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
  private readonly isinci = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly kesisim = new Vector3();

  constructor(
    readonly tuval: HTMLCanvasElement,
    private readonly makine: MakineTanim,
    readonly secenek: SahneSecenek,
  ) {
    this.renderer = new WebGLRenderer({ canvas: tuval, antialias: !secenek.dusukGuc, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, secenek.dusukGuc ? 1 : 2));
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

  /** Makine her en-boy oranında ekrana tam sığacak şekilde kamerayı yerleştirir. */
  boyutla(genislik: number, yukseklik: number): void {
    this.renderer.setSize(genislik, yukseklik, false);
    this.composer?.setSize(genislik, yukseklik);
    this.bloom?.resolution.set(genislik / 2, yukseklik / 2);
    const oran = genislik / Math.max(1, yukseklik);
    this.kamera.aspect = oran;
    const o = this.makine.olcu;
    // Hedef yatay görüş: makine genişliği + pay
    const yatayYarim = o.genislik / 2 + 1.0;
    const uzaklik = 13.5;
    const yatayAci = 2 * Math.atan(yatayYarim / uzaklik);
    let dikeyAci = 2 * Math.atan(Math.tan(yatayAci / 2) / oran);
    dikeyAci = Math.min(Math.max(dikeyAci, (44 * Math.PI) / 180), (78 * Math.PI) / 180);
    this.kamera.fov = (dikeyAci * 180) / Math.PI;
    // Dar ekranda biraz daha yukarıdan bak ki kasa da görünsün
    const egim = oran < 0.62 ? 0.95 : 0.82;
    this.kameraTaban.set(0, 0.4 + uzaklik * Math.sin(egim), -1.0 + uzaklik * Math.cos(egim));
    this.bakis.set(0, 0.4, -1.0);
    this.kamera.position.copy(this.kameraTaban);
    this.kamera.lookAt(this.bakis);
    this.kamera.updateProjectionMatrix();
  }

  /** Ekran noktasını (piksel) bırakma düzlemindeki dünya x'ine çevirir. */
  ekranXdenDunyaX(px: number, py: number): number | null {
    const r = this.tuval.getBoundingClientRect();
    this.ndc.set(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    this.isinci.setFromCamera(this.ndc, this.kamera);
    // Bırakma noktasından geçen yatay düzlem (yükseklik ~ itici üstü)
    const duzlem = new Plane(new Vector3(0, 1, 0), -2.0);
    const nokta = this.isinci.ray.intersectPlane(duzlem, this.kesisim);
    return nokta ? nokta.x : null;
  }

  ciz(sarsintiX: number, sarsintiY: number): void {
    this.kamera.position.set(this.kameraTaban.x + sarsintiX, this.kameraTaban.y + sarsintiY, this.kameraTaban.z);
    this.kamera.lookAt(this.bakis.x + sarsintiX * 0.5, this.bakis.y + sarsintiY * 0.5, this.bakis.z);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.sahne, this.kamera);
  }

  cizimSayisi(): number {
    return this.renderer.info.render.calls;
  }
}
