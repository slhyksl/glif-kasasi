// Ajan 12 + 25 — Parmağın üstünde, paranın düşeceği yeri gösteren kesik ışık çizgisi ve hayalet para.
// Hayalet para dolu bir disk değil, ince bir halka (arka plandaki kadranla karışmasın); çizgideki kesikler
// aşağı doğru akar (bırakma yönü). Basılıyken biraz belirginleşir; parlaklık düşük kalır.
// Ajan 13 (tur 4) — Nişan: şimdi bırakılan para bir açık kapıdan geçecekse kılavuz o kapının rengini alır ve halka
// bir kez "kilitlenir" (yaylanır). Nişan yokken renk soluk gri-mavidir (×2 kapısının camgöbeğiyle karışmasın).
// Seri bozulunca halka kısa süre sağa sola sallanır. Işık değil renk ve hareket.
import { AdditiveBlending, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RepeatWrapping, RingGeometry, CircleGeometry } from 'three';

const NOTR = '#8a94b0';
const KIRIK = '#ff6a7a';

function kesikDokusu(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 32;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.clearRect(0, 0, 4, 32);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 4, 4, 18);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

export class BirakmaKilavuzu {
  readonly grup = new Group();
  private readonly cizgiMalz: MeshBasicMaterial;
  private readonly hayaletMalz: MeshBasicMaterial;
  private readonly icMalz: MeshBasicMaterial;
  private readonly hayalet: Mesh;
  private readonly kesik: CanvasTexture;
  private hedefX = 0;
  private gorunurluk = 0;
  private hedefGorunurluk = 0.35;
  private zaman = 0;
  private readonly notrRenk: Color;
  private readonly nisanRengi = new Color();
  private readonly gecerliRenk = new Color();
  private readonly kirikRenk = new Color(KIRIK);
  private nisanVar = false;
  private nisanGecis = 0;
  private kilit = 0;
  private sarsinti = 0;
  private sonNisan: string | null = null;

  constructor(renk: string, ustY: number, altY: number, z: number, yaricap: number) {
    this.notrRenk = new Color(renk).lerp(new Color(NOTR), 0.8);
    this.kesik = kesikDokusu();
    const boy = ustY - altY;
    this.kesik.repeat.set(1, Math.max(1, Math.round(boy * 2.2)));
    this.cizgiMalz = new MeshBasicMaterial({ color: renk, map: this.kesik, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false });
    this.hayaletMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false });
    this.icMalz = new MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.04, blending: AdditiveBlending, depthWrite: false });
    const cizgi = new Mesh(new CylinderGeometry(0.025, 0.025, boy, 6, 1, true), this.cizgiMalz);
    cizgi.position.set(0, altY + boy / 2, z);
    this.hayalet = new Mesh(new RingGeometry(yaricap * 0.84, yaricap, 40), this.hayaletMalz);
    this.hayalet.rotation.x = -Math.PI / 2;
    this.hayalet.position.set(0, ustY, z);
    const ic = new Mesh(new CircleGeometry(yaricap * 0.84, 32), this.icMalz);
    ic.rotation.x = -Math.PI / 2;
    ic.position.set(0, ustY - 0.005, z);
    this.grup.add(cizgi, this.hayalet, ic);
  }

  /** Şimdi bırakılırsa geçeceği kapının rengi (yoksa null). id: kapı değişince halka yeniden kilitlenir. */
  nisan(renk: string | null, id: string | null = renk): void {
    if (renk) this.nisanRengi.set(renk);
    this.nisanVar = renk !== null;
    if (id !== this.sonNisan && id !== null) this.kilit = 1;
    this.sonNisan = id;
  }

  /** Seri bozuldu: halka kısa süre sallanır ve kırmızımsı söner. */
  kirildi(): void {
    this.sarsinti = 1;
  }

  hedef(x: number, basili: boolean): void {
    this.hedefX = x;
    this.hedefGorunurluk = basili ? 1 : 0.35;
  }

  guncelle(dt: number): void {
    this.zaman += dt;
    const k = 1 - Math.exp(-dt * 22);
    this.grup.position.x += (this.hedefX - this.grup.position.x) * k;
    this.nisanGecis += ((this.nisanVar ? 1 : 0) - this.nisanGecis) * (1 - Math.exp(-dt * 16));
    this.kilit = Math.max(0, this.kilit - dt / 0.3);
    this.sarsinti = Math.max(0, this.sarsinti - dt / 0.45);
    this.gecerliRenk.copy(this.notrRenk).lerp(this.nisanRengi, this.nisanGecis).lerp(this.kirikRenk, this.sarsinti * 0.8);
    for (const m of [this.cizgiMalz, this.hayaletMalz, this.icMalz]) m.color.copy(this.gecerliRenk);
    const salla = this.sarsinti > 0 ? Math.sin(this.zaman * 46) * 0.14 * this.sarsinti : 0;
    this.gorunurluk += (this.hedefGorunurluk - this.gorunurluk) * (1 - Math.exp(-dt * 10));
    // kesikler aşağı akar; basılıyken biraz daha hızlı
    this.kesik.offset.y = (this.kesik.offset.y + dt * (0.6 + this.gorunurluk * 0.9)) % 1;
    const n = this.nisanGecis;
    this.cizgiMalz.opacity = 0.1 + this.gorunurluk * 0.25 + n * 0.08;
    this.hayaletMalz.opacity = 0.12 + this.gorunurluk * 0.28 + n * 0.12;
    this.icMalz.opacity = 0.02 + this.gorunurluk * 0.05 + n * 0.07;
    // hayalet halka çok hafif nefes alır; nişana kilitlenince bir kez daralıp yaylanır
    const kl = this.kilit;
    const s = 1 + 0.04 * Math.sin(this.zaman * 3.2) * (0.4 + this.gorunurluk) + 0.3 * kl * kl - 0.08 * Math.sin(Math.PI * kl);
    this.hayalet.scale.set(s, s, 1);
    this.hayalet.position.x = salla;
  }
}
