// Ajan 24 — Glif ailesi kimliği (Sirel, Tavren, Omlu, Kezra, Varnis, Ilyon).
// Kademe kimliği (bakır → prizma gövde, kenar çentikleri) dokuya işlenmiştir; aile kimliği dokuyu ÇOĞALTMADAN verilir:
//   1) glif çizgisi aile renginde mine olur (renk + mevcut düzeyde, aile tonunda ışıma),
//   2) glif alanının çevresinde aileye özgü bir halka deseni (düz, kesik, nokta, zikzak, çift, baklava) çizilir.
// Oyunda bu, malzemeye eklenen küçük bir shader parçasıyla yapılır; aile numarası örnek rengiyle (instanceColor.r)
// taşınır. Albüm küçük resimleri aynı deseni 2B tuvalde çizer (aileDesenCiz) — ikisi aynı açı/yarıçap kuralını kullanır.
// Işıma gücü değişmez: yalnızca ışımanın tonu aileye göre değişir ve tonların parlaklığı Sirel camgöbeğini geçmez.
import { Color, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { tavan, ton, type ParaGorunum } from './paraStili';

export type AileDeseni = 'duz' | 'kesik' | 'nokta' | 'zikzak' | 'cift' | 'baklava';
export const DESENLER: readonly AileDeseni[] = ['duz', 'kesik', 'nokta', 'zikzak', 'cift', 'baklava'];

export interface AileIzi {
  /** Mine (glif çizgisi ve halka deseni) rengi; arayüzde de ailenin rengi. */
  renk: string;
  /** Glif ışımasının tonu (güç kademeden gelir, burada yalnız renk). */
  isima: string;
  desen: AileDeseni;
}

/** Varsayılan aile izleri (glifler.json'da yoksa). Sıra aile numarasıdır. */
export const VARSAYILAN_AILE_IZLERI: readonly AileIzi[] = [
  { renk: '#2fd6e4', isima: '#3df5ff', desen: 'duz' },
  { renk: '#ff9a35', isima: '#ffb34d', desen: 'kesik' },
  { renk: '#78d850', isima: '#8ae655', desen: 'nokta' },
  { renk: '#ff4fbf', isima: '#ff6fd0', desen: 'zikzak' },
  { renk: '#8a7cff', isima: '#a59cff', desen: 'cift' },
  { renk: '#d4dcee', isima: '#c4cce6', desen: 'baklava' },
];

/** Aile ışıma tonu bu parlaklığı geçmez (Sirel camgöbeği #3df5ff ≈ 0,81). */
export const ISIMA_TONU_TAVANI = 0.82;
/** Mine rengi bu parlaklığı geçmez (ince çizgi; yine de beyaza patlamasın). */
export const MINE_TAVANI = 0.8;

const HEX = /^#[0-9a-f]{6}$/i;

interface HamAile {
  metal?: unknown;
  isima?: unknown;
  gorunum?: { desen?: unknown } | null;
}

/** glifler.json → aileler[i] kaydından aile izini çözer; eksik/bozuk alanlar varsayılana döner. */
export function aileIziCoz(aile: number, ham?: HamAile | null): AileIzi {
  const v = VARSAYILAN_AILE_IZLERI[((Math.round(aile) % 6) + 6) % 6];
  if (!ham) return { ...v };
  const renk = (x: unknown, d: string) => (typeof x === 'string' && HEX.test(x) ? x : d);
  const desen = ham.gorunum?.desen;
  return {
    renk: renk(ham.metal, v.renk),
    isima: renk(ham.isima, v.isima),
    desen: typeof desen === 'string' && (DESENLER as readonly string[]).includes(desen) ? (desen as AileDeseni) : v.desen,
  };
}

/** Kademeye göre halka yeri (birim yarıçap): metal kademelerde glif ile dış halka arası, taşlılarda taş yuvası. */
export function aileHalkasi(g: ParaGorunum): { r: number; w: number } {
  return g.ic === 'metal' ? { r: 0.715, w: 0.045 } : { r: 0.6, w: 0.04 };
}

// ---------------------------------------------------------------------------------------------
// Oyun: shader parçası

const GLSL_ORTAK = /* glsl */ `
uniform vec3 uAileRenk[ 6 ];
uniform vec3 uAileIsima[ 6 ];
uniform float uAileDesen[ 6 ];
uniform vec2 uAileHalka;
float aileDesen( int d, float r, float a, float R, float w, float px ) {
	const float TAU = 6.28318531;
	float y = r - R;
	if ( d == 0 ) return 1.0 - smoothstep( w * 0.45 - px, w * 0.45 + px, abs( y ) );
	if ( d == 1 ) {
		float n = 12.0;
		float x = ( fract( a / TAU * n + 0.5 ) - 0.5 ) * TAU / n * R;
		float L = 0.3 * TAU / n * R;
		vec2 q = vec2( abs( x ) - L, abs( y ) - w * 0.6 );
		float dist = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 );
		return 1.0 - smoothstep( -px, px, dist );
	}
	if ( d == 2 ) {
		float n = 18.0;
		float x = ( fract( a / TAU * n + 0.5 ) - 0.5 ) * TAU / n * R;
		return 1.0 - smoothstep( -px, px, length( vec2( x, y ) ) - w * 0.85 );
	}
	if ( d == 3 ) {
		float n = 16.0;
		float tri = abs( fract( a / TAU * n ) * 2.0 - 1.0 ) * 2.0 - 1.0;
		return 1.0 - smoothstep( w * 0.3 - px, w * 0.3 + px, abs( y - tri * w * 0.62 ) * 0.93 );
	}
	if ( d == 4 ) {
		float t = min( abs( y - w * 0.62 ), abs( y + w * 0.62 ) );
		return 1.0 - smoothstep( w * 0.26 - px, w * 0.26 + px, t );
	}
	float n = 14.0;
	float x = ( fract( a / TAU * n + 0.5 ) - 0.5 ) * TAU / n * R;
	float hx = 0.42 * TAU / n * R;
	float hy = w * 0.95;
	float dist = ( abs( x ) / hx + abs( y ) / hy - 1.0 ) * min( hx, hy );
	return 1.0 - smoothstep( -px, px, dist );
}
`;

const GLSL_UYGULA = /* glsl */ `
#include <emissivemap_fragment>
#if defined( USE_COLOR ) && defined( USE_MAP ) && defined( USE_EMISSIVEMAP )
{
	int aileNo = int( clamp( vColor.r, 0.0, 5.0 ) + 0.5 );
	// glif çekirdeği: ışıma haritasının parlak kısmı
	float glifM = smoothstep( 0.18, 0.62, emissiveColor.r );
	vec2 ap = ( vMapUv - 0.5 ) * 2.0;
	float ar = length( ap );
	float aa = atan( ap.x, -ap.y );
	float apx = max( fwidth( ar ), 1e-4 );
	float halkaM = aileDesen( int( uAileDesen[ aileNo ] + 0.5 ), ar, aa, uAileHalka.x, uAileHalka.y, apx ) * ( 1.0 - glifM );
	float mineM = max( glifM * 0.9, halkaM * 0.92 );
	diffuseColor.rgb = mix( diffuseColor.rgb, uAileRenk[ aileNo ], mineM );
	metalnessFactor = mix( metalnessFactor, 0.06, mineM );
	roughnessFactor = mix( roughnessFactor, 0.4, mineM );
	// ışıma: güç aynı (malzemenin emissive'i beyaz × kademe gücü), ton aileden
	totalEmissiveRadiance = uAileIsima[ aileNo ] * emissive.r * emissiveColor.rgb;
}
#endif
`;

function renkDizisi(renkler: string[]): Float32Array {
  const o = new Float32Array(renkler.length * 3);
  const c = new Color();
  renkler.forEach((h, i) => c.set(h).toArray(o, i * 3));
  return o;
}

/**
 * Bir para yüzü malzemesine aile kimliğini ekler. Malzemenin `map` ve `emissiveMap`'i olmalı; örnekli çizimde
 * `aileKatmaniHazirla` ile instanceColor açılmalı. Bunlar yoksa parça devre dışı kalır (malzeme eskisi gibi çizilir).
 */
export function aileMalzemesiUygula(mat: MeshStandardMaterial, izler: readonly AileIzi[], halka: { r: number; w: number }): void {
  const iz = Array.from({ length: 6 }, (_, i) => izler[i] ?? VARSAYILAN_AILE_IZLERI[i]);
  const uniforms = {
    uAileRenk: { value: renkDizisi(iz.map((a) => mineRengi(a.renk))) },
    uAileIsima: { value: renkDizisi(iz.map((a) => a.isima)) },
    uAileDesen: { value: new Float32Array(iz.map((a) => Math.max(0, DESENLER.indexOf(a.desen)))) },
    uAileHalka: { value: [halka.r, halka.w] },
  };
  // Işımanın tonu aileden gelir: malzemenin emissive'i beyaz yapılır, gücü (emissiveIntensity) aynen kalır.
  mat.emissive.set('#ffffff');
  mat.userData.aileIzi = uniforms;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_ORTAK}`)
      // örnek rengi aile numarasını taşır; albedoya çarpılmasın
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', GLSL_UYGULA);
  };
  mat.customProgramCacheKey = () => 'aileIzi1';
  mat.needsUpdate = true;
}

/**
 * Örnekli çizim için aile kanalını (instanceColor) açar; hepsi 0. aile ile başlar. Aile parçası uygulanmamış
 * malzemelerde (yan kenar) örnek renginin albedoya çarpılması kapatılır — yoksa kenarlar aile numarasıyla boyanır.
 */
export function aileKatmaniHazirla(mesh: InstancedMesh): void {
  const malzemeler = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of malzemeler) {
    if (m.userData.aileIzi || m.userData.aileRenkKapali) continue;
    m.userData.aileRenkKapali = true;
    const onceki = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      onceki.call(m, s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '');
    };
    const anahtar = m.customProgramCacheKey.bind(m);
    m.customProgramCacheKey = () => `${anahtar()}|aileRenkKapali`;
    m.needsUpdate = true;
  }
  const c = new Color(0, 0, 0);
  for (let i = 0; i < mesh.instanceMatrix.count; i++) mesh.setColorAt(i, c);
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

const yaziRengi = new Color();
/** i. örneğin ailesini yazar (instanceColor.r = aile numarası; renk çarpımı shader'da kapatılır). */
export function aileYaz(mesh: InstancedMesh, i: number, aile: number): void {
  if (!mesh.instanceColor) return;
  yaziRengi.setRGB(Math.min(5, Math.max(0, aile | 0)), 0, 0);
  mesh.setColorAt(i, yaziRengi);
}

// ---------------------------------------------------------------------------------------------
// Albüm / 2B: aynı desenin tuval karşılığı (birim koordinat: merkez 0, yarıçap 1; açı a için nokta = (r·sin a, r·cos a)).

/** Deseni birim koordinatlı bir 2B bağlama çizer (çağıran setTransform ile birim ölçeği kurar). */
export function aileDesenCiz(g: CanvasRenderingContext2D, desen: AileDeseni, R: number, w: number, renk: string): void {
  const TAU = Math.PI * 2;
  const nokta = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
  g.save();
  g.fillStyle = g.strokeStyle = renk;
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  if (desen === 'duz') {
    g.lineWidth = w * 0.9;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.stroke();
  } else if (desen === 'kesik') {
    const n = 12;
    g.lineWidth = w * 1.2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const yarim = (0.3 * TAU) / n;
      g.beginPath();
      // tuvalde açı a, arc() açısıyla: arc açısı = π/2 − a
      g.arc(0, 0, R, Math.PI / 2 - a - yarim, Math.PI / 2 - a + yarim);
      g.stroke();
    }
  } else if (desen === 'nokta') {
    const n = 18;
    for (let k = 0; k < n; k++) {
      const [x, y] = nokta((k / n) * TAU, R);
      g.beginPath();
      g.arc(x, y, w * 0.85, 0, TAU);
      g.fill();
    }
  } else if (desen === 'zikzak') {
    const n = 16;
    g.lineWidth = w * 0.6;
    g.lineJoin = 'round';
    g.beginPath();
    for (let j = 0; j <= n * 2; j++) {
      const [x, y] = nokta((j / (n * 2)) * TAU, R + (j % 2 === 0 ? 1 : -1) * w * 0.62);
      if (j === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.stroke();
  } else if (desen === 'cift') {
    g.lineWidth = w * 0.52;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(0, 0, R + s * w * 0.62, 0, TAU);
      g.stroke();
    }
  } else {
    const n = 14;
    const hx = (0.42 * TAU) / n;
    const hy = w * 0.95;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const p = [nokta(a - hx, R), nokta(a, R + hy), nokta(a + hx, R), nokta(a, R - hy)];
      g.beginPath();
      p.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.closePath();
      g.fill();
    }
  }
  g.restore();
}

/** Işıma haritasından (siyah zemin, beyaz glif) glif çekirdeği alfa maskesi üretir (beyaz, alfa = çekirdek). */
export function glifMaskesi(isima: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement {
  const n = isima.width;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return c;
  g.drawImage(isima, 0, 0);
  const v = g.getImageData(0, 0, n, n);
  const d = v.data;
  for (let i = 0; i < d.length; i += 4) {
    // shader ile aynı eşik (doğrusal ışıkta 0,18–0,62 ≈ sRGB 0,46–0,82)
    const s = d[i] / 255;
    const t = Math.min(1, Math.max(0, (s - 0.46) / 0.36));
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = Math.round(t * t * (3 - 2 * t) * 0.9 * 255);
  }
  g.putImageData(v, 0, 0);
  return c;
}

/**
 * Albüm küçük resmi için: kademe yüzünün üstüne aile halkasını ve aile renginde glifi çizer.
 * @param g hedef bağlam (boyut × boyut, kırpma çağıranda)
 * @param yuz kademe yüz dokusunun tuvali
 * @param maske glifMaskesi() çıktısı
 */
export function aileYuzuCiz(
  g: CanvasRenderingContext2D,
  boyut: number,
  yuz: CanvasImageSource,
  maske: CanvasImageSource,
  gor: ParaGorunum,
  iz: AileIzi,
): void {
  g.drawImage(yuz, 0, 0, boyut, boyut);
  const m = boyut / 2;
  const h = aileHalkasi(gor);
  g.save();
  g.setTransform(m, 0, 0, m, m, m);
  aileDesenCiz(g, iz.desen, h.r, h.w, mineRengi(iz.renk));
  g.restore();
  const c = document.createElement('canvas');
  c.width = c.height = boyut;
  const k = c.getContext('2d');
  if (!k) return;
  k.fillStyle = mineRengi(iz.renk);
  k.fillRect(0, 0, boyut, boyut);
  k.globalCompositeOperation = 'destination-in';
  k.drawImage(maske, 0, 0, boyut, boyut);
  g.drawImage(c, 0, 0);
}

/**
 * Minenin albedo rengi: parlaklık tavanı + bir ton koyu (gömme mine; ekranın genel parlaklığını artırmasın).
 * Aile tonu asıl olarak renkten okunur; ışıma ayrıca aynı tonda ve kademe gücünde.
 */
export function mineRengi(h: string): string {
  return ton(tavan(h, MINE_TAVANI), -0.2);
}
