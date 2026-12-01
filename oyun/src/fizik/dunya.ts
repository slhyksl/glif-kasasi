// Ajan 11 — Fizik Mühendisi. Rapier dünyası: makine gövdesi, itici raf, para cisimleri, düşme algılama.
import RAPIER from '@dimforge/rapier3d-compat';
import type { CekirdekAyar, GucTuru, MakineTanim } from '../veri';

export interface ParaCismi {
  id: number;
  govde: RAPIER.RigidBody;
  /** Glif ailesi (0..5). K1'de yalnızca 0. */
  aile: number;
  /** Kademe (1..10). Boyut ve değer kademeye bağlıdır. */
  kademe: number;
  olcek: number;
  deger: number;
  /** Dünyaya eklendiği an (sn, fizik zamanı). */
  dogum: number;
  /** Güç parasıysa türü. */
  guc: GucTuru | null;
  /** Başlangıç yığını paraları birleşmez (zemin halısı); oyuncunun paraları birleşir. */
  birlesebilir: boolean;
  /** Bir önceki karedeki yükseklik (kapı geçişi algılamak için). */
  oncekiY: number;
  /** Bu paranın içinden geçtiği kapılar (aynı kapı iki kez çoğaltmaz). */
  gecilenKapilar: string[];
  /** Güç parası etkisini gösterdi mi. */
  tetiklendi: boolean;
}

export interface DusenPara {
  para: ParaCismi;
  x: number;
  y: number;
  z: number;
}

export interface CarpmaOlayi {
  /** Temas başladığı andaki göreli hız (birim/sn). Ses ve kıvılcım gücü buna bağlıdır. */
  hiz: number;
  x: number;
  y: number;
  z: number;
  aile: number;
}

export interface ParaSecenek {
  aile?: number;
  kademe?: number;
  olcek?: number;
  deger?: number;
  donus?: { x: number; y: number; z: number; w: number };
  hiz?: { x: number; y: number; z: number };
  acisalHiz?: { x: number; y: number; z: number };
  guc?: GucTuru | null;
  birlesebilir?: boolean;
  gecilenKapilar?: string[];
}

let rapierSozu: Promise<void> | null = null;
/** Rapier WebAssembly modülünü bir kez başlatır. */
export function rapierHazirla(): Promise<void> {
  if (!rapierSozu) rapierSozu = RAPIER.init();
  return rapierSozu;
}

/** Bir paranın düştü sayılacağı yükseklik. */
export const DUSME_Y = -1.6;

export class FizikDunyasi {
  readonly dunya: RAPIER.World;
  readonly paralar = new Map<number, ParaCismi>();
  private readonly olaylar = new RAPIER.EventQueue(true);
  private readonly itici: RAPIER.RigidBody;
  private readonly carpiciPara = new Map<number, ParaCismi>();
  private sonrakiId = 1;
  private zaman = 0;
  private iticiFaz = 0;
  /** İticinin bir gidiş-geliş süresi (sn). Yükseltmeyle kısalır; faz korunur, sıçrama olmaz. */
  iticiPeriyot: number;
  /** İticinin şu anki merkez z konumu (çizim için). */
  iticiZ: number;
  /** Bu adımda biriken çarpışmalar; okuyan boşaltır. */
  readonly carpmalar: CarpmaOlayi[] = [];

  constructor(readonly ayar: CekirdekAyar, readonly makine: MakineTanim) {
    this.dunya = new RAPIER.World({ x: 0, y: ayar.yerCekimi, z: 0 });
    this.dunya.timestep = ayar.fizikAdimi;
    this.dunya.integrationParameters.numSolverIterations = ayar.cozucuYinelemesi;
    this.govdeyiKur();
    this.iticiPeriyot = ayar.itici.periyot;
    const it = makine.itici;
    this.iticiZ = it.merkezArkaZ;
    this.itici = this.dunya.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, it.yukseklik / 2, this.iticiZ),
    );
    this.dunya.createCollider(
      RAPIER.ColliderDesc.cuboid(makine.olcu.genislik / 2 - 0.02, it.yukseklik / 2, it.derinlik / 2)
        .setFriction(0.7)
        .setRestitution(0.05),
      this.itici,
    );
  }

  /** Sabit parçalar: zemin, yan duvarlar (üstte görünmez cam), arka duvar, dolap arkası. */
  private govdeyiKur(): void {
    const o = this.makine.olcu;
    const sabit = this.dunya.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const ekle = (hx: number, hy: number, hz: number, x: number, y: number, z: number, surtunme = 0.5) => {
      this.dunya.createCollider(
        RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(surtunme).setRestitution(0.1),
        sabit,
      );
    };
    const derinlik = o.zeminOnZ - o.zeminArkaZ;
    // Zemin: üst yüzeyi y=0
    ekle(o.genislik / 2, 0.5, derinlik / 2, 0, -0.5, o.zeminArkaZ + derinlik / 2, 0.45);
    // Yan duvarlar: zemin arkasından yanDuvarBitisZ'ye kadar; cam dahil tam yükseklik
    const yanDerinlik = o.yanDuvarBitisZ - o.zeminArkaZ;
    const camY = o.arkaDuvarUstY;
    for (const isaret of [-1, 1]) {
      ekle(0.1, camY / 2, yanDerinlik / 2, isaret * (o.genislik / 2 + 0.1), camY / 2, o.zeminArkaZ + yanDerinlik / 2, 0.3);
    }
    // Arka duvar: iticinin üstünde, paraları iticiden sıyırır
    const duvarY = o.arkaDuvarUstY - o.arkaDuvarAltY;
    ekle(o.genislik / 2 + 0.2, duvarY / 2, 0.1, 0, o.arkaDuvarAltY + duvarY / 2, o.arkaDuvarZ - 0.1, 0.2);
    // Dolap arkası (iticinin arkasında, güvenlik için)
    ekle(o.genislik / 2 + 0.2, 1.5, 0.1, 0, 1.5, o.zeminArkaZ - 0.1);
  }

  get paraSayisi(): number {
    return this.paralar.size;
  }

  get fizikZamani(): number {
    return this.zaman;
  }

  /** İticinin fazı (radyan, 0..2π). Kayıt tahtayı geri kurarken okur (Ajan 15). */
  get iticiFazi(): number {
    return this.iticiFaz;
  }

  paraEkle(x: number, y: number, z: number, s: ParaSecenek = {}): ParaCismi {
    const p = this.ayar.para;
    const olcek = s.olcek ?? 1;
    const r = p.yaricap * olcek;
    const yh = (p.kalinlik * olcek) / 2;
    const b = Math.min(p.kenarYuvarlama, yh * 0.6);
    const d = s.donus ?? { x: 0, y: 0, z: 0, w: 1 };
    const tanim = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation(d)
      .setLinearDamping(p.dogrusalSonumleme)
      .setAngularDamping(p.acisalSonumleme)
      .setCanSleep(true);
    if (this.ayar.yumusakCcd > 0) tanim.setSoftCcdPrediction(this.ayar.yumusakCcd);
    else tanim.setCcdEnabled(true);
    if (s.hiz) tanim.setLinvel(s.hiz.x, s.hiz.y, s.hiz.z);
    if (s.acisalHiz) tanim.setAngvel(s.acisalHiz);
    const govde = this.dunya.createRigidBody(tanim);
    const carpici = this.dunya.createCollider(
      RAPIER.ColliderDesc.roundCylinder(yh - b, r - b, b)
        .setDensity(p.yogunluk)
        .setFriction(p.surtunme)
        .setRestitution(p.sekme)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      govde,
    );
    const para: ParaCismi = {
      id: this.sonrakiId++,
      govde,
      aile: s.aile ?? 0,
      kademe: s.kademe ?? 1,
      olcek,
      deger: s.deger ?? 1,
      dogum: this.zaman,
      guc: s.guc ?? null,
      birlesebilir: s.birlesebilir ?? true,
      oncekiY: y,
      gecilenKapilar: s.gecilenKapilar ? [...s.gecilenKapilar] : [],
      tetiklendi: false,
    };
    this.paralar.set(para.id, para);
    this.carpiciPara.set(carpici.handle, para);
    return para;
  }

  paraKaldir(para: ParaCismi): void {
    const n = para.govde.numColliders();
    for (let i = 0; i < n; i++) this.carpiciPara.delete(para.govde.collider(i).handle);
    this.dunya.removeRigidBody(para.govde);
    this.paralar.delete(para.id);
  }

  /** Faz (radyan) için iticinin merkez z konumu: arka ile ön arasında yumuşak gidip gelme. */
  iticiKonumuFaz(faz: number): number {
    const it = this.makine.itici;
    const orta = (it.merkezArkaZ + it.merkezOnZ) / 2;
    const genlik = (it.merkezOnZ - it.merkezArkaZ) / 2;
    return orta - genlik * Math.cos(faz);
  }

  /** Temel periyotla t anındaki konum (testler ve önizleme için). */
  iticiKonumu(t: number): number {
    return this.iticiKonumuFaz((2 * Math.PI * t) / this.ayar.itici.periyot);
  }

  /** Paranın hızına anında ekleme (güç paraları). Kütleden bağımsızdır. */
  hizEkle(para: ParaCismi, dx: number, dy: number, dz: number): void {
    const v = para.govde.linvel();
    para.govde.setLinvel({ x: v.x + dx, y: v.y + dy, z: v.z + dz }, true);
  }

  /** Parayı aynı konum ve hızla başka bir kademe/boyutta yeniden kurar (yükseltici kapı). */
  paraYenidenKur(para: ParaCismi, s: ParaSecenek): ParaCismi {
    const t = para.govde.translation();
    const r = para.govde.rotation();
    const v = para.govde.linvel();
    const w = para.govde.angvel();
    const yeni = this.paraEkle(t.x, t.y, t.z, {
      aile: para.aile,
      kademe: para.kademe,
      olcek: para.olcek,
      deger: para.deger,
      guc: para.guc,
      birlesebilir: para.birlesebilir,
      gecilenKapilar: para.gecilenKapilar,
      ...s,
      donus: { x: r.x, y: r.y, z: r.z, w: r.w },
      hiz: { x: v.x, y: v.y, z: v.z },
      acisalHiz: { x: w.x, y: w.y, z: w.z },
    });
    yeni.oncekiY = para.oncekiY;
    this.paraKaldir(para);
    return yeni;
  }

  /** Sabit bir fizik adımı ilerletir. iticiHareket=false iken itici yerinde durur (ısınma için). */
  adim(iticiHareket = true): void {
    const dt = this.ayar.fizikAdimi;
    if (iticiHareket) {
      this.zaman += dt;
      this.iticiFaz = (this.iticiFaz + (2 * Math.PI * dt) / this.iticiPeriyot) % (2 * Math.PI);
    }
    this.iticiZ = this.iticiKonumuFaz(this.iticiFaz);
    this.itici.setNextKinematicTranslation({ x: 0, y: this.makine.itici.yukseklik / 2, z: this.iticiZ });
    this.dunya.step(this.olaylar);
    // Yalnızca yeni başlayan temaslar: sürekli itme sesi üretmez, yalnızca darbeler duyulur.
    this.olaylar.drainCollisionEvents((h1, h2, basladi) => {
      if (!basladi) return;
      const a = this.carpiciPara.get(h1);
      const b = this.carpiciPara.get(h2);
      const para = a ?? b;
      if (!para) return;
      const va = para.govde.linvel();
      let hiz: number;
      if (a && b) {
        const vb = b.govde.linvel();
        hiz = Math.hypot(va.x - vb.x, va.y - vb.y, va.z - vb.z);
      } else {
        hiz = Math.hypot(va.x, va.y, va.z);
      }
      if (hiz < this.ayar.his.sesHizEsigi) return;
      const t = para.govde.translation();
      this.carpmalar.push({ hiz, x: t.x, y: t.y, z: t.z, aile: para.aile });
    });
    if (this.carpmalar.length > 256) this.carpmalar.splice(0, this.carpmalar.length - 256);
  }

  /** Düşme çizgisinin altına inen paraları dünyadan çıkarır ve döndürür. */
  dusenleriTopla(hedef: DusenPara[] = []): DusenPara[] {
    for (const para of this.paralar.values()) {
      const t = para.govde.translation();
      if (t.y < DUSME_Y) hedef.push({ para, x: t.x, y: t.y, z: t.z });
    }
    for (const d of hedef) this.paraKaldir(d.para);
    return hedef;
  }

  /** Uyumayan para sayısı (performans ölçümü için). */
  uyanikParaSayisi(): number {
    let n = 0;
    for (const p of this.paralar.values()) if (!p.govde.isSleeping()) n++;
    return n;
  }
}
