// Ajan 37 — Sanal Ofis sunucusu. Dış bağımlılık yok. Yalnızca 127.0.0.1:4777'de dinler.
// Okur: ofis/durum.json, ofis/ajanlar/*.json, ofis/gunluk.jsonl, ofis/isler.json, ofis/hatalar.json,
//       ofis/KARARLAR.md, ofis/SORULAR.md, ofis/raporlar/denge/*.md, .claude/agents/*.md (Öğrendiklerim)
// Yazar: yalnızca ofis/kontrol.json (düğmeler) — atomik yazma ile.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const OFIS = path.dirname(fileURLToPath(import.meta.url));
const KOK = path.resolve(OFIS, '..');
const WEB = path.join(OFIS, 'web');
const KAPI = Number(process.env.OFIS_KAPI || 4777);
const ADRES = '127.0.0.1';
const IZINLI_HOST = new Set([`127.0.0.1:${KAPI}`, `localhost:${KAPI}`]);

const TURLER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

const KOMUTLAR = new Set(['duraklat', 'devam', 'dur', 'oda_onceligi', 'ajana_not', 'yeni_fikir', 'otomatik_gonderim', 'ajan_dinlendir', 'ajan_uyandir', 'es_zamanli_ajan', 'simdi_yayinla', 'soru_cevabi']);
const ODALAR = new Set(['yonetim', 'tasarim', 'muhendislik', 'sanat', 'kalite', 'buyume', 'hizmetler']);

function jsonOku(dosya, varsayilan) {
  try {
    return JSON.parse(fs.readFileSync(dosya, 'utf8').replace(/^﻿/, ''));
  } catch {
    return varsayilan;
  }
}
function metinOku(dosya, varsayilan = '') {
  try {
    return fs.readFileSync(dosya, 'utf8');
  } catch {
    return varsayilan;
  }
}
function atomikYaz(dosya, icerik) {
  const gecici = `${dosya}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(gecici, icerik);
  fs.renameSync(gecici, dosya);
}

/** gunluk.jsonl dosyasının son n satırı (büyük dosyada yalnızca sonu okunur). */
function gunlukSonu(n = 120) {
  const dosya = path.join(OFIS, 'gunluk.jsonl');
  let fd;
  try {
    fd = fs.openSync(dosya, 'r');
    const boyut = fs.fstatSync(fd).size;
    const okunacak = Math.min(boyut, 256 * 1024);
    const tampon = Buffer.alloc(okunacak);
    fs.readSync(fd, tampon, 0, okunacak, boyut - okunacak);
    const satirlar = tampon.toString('utf8').split('\n').filter((s) => s.trim());
    if (okunacak < boyut) satirlar.shift();
    return satirlar.slice(-n).map((s) => {
      try {
        return JSON.parse(s);
      } catch {
        return { mesaj: s, tur: 'bilgi' };
      }
    });
  } catch {
    return [];
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function ajanlar() {
  const klasor = path.join(OFIS, 'ajanlar');
  let dosyalar = [];
  try {
    dosyalar = fs.readdirSync(klasor).filter((f) => /^\d\d\.json$/.test(f)).sort();
  } catch {
    /* yok */
  }
  return dosyalar.map((f) => jsonOku(path.join(klasor, f), null)).filter(Boolean);
}

function ogrendiklerim(no) {
  // Tur notları ofis/ogrendiklerim/NN.md içinde tutulur (uzaktan .claude klasörüne yazılamıyor)
  const ek = metinOku(path.join(OFIS, 'ogrendiklerim', `${no}.md`)).trim();
  const ana = ogrendiklerimAjanDosyasi(no);
  return [ana, ek].filter(Boolean).join('\n');
}

function ogrendiklerimAjanDosyasi(no) {
  const klasor = path.join(KOK, '.claude', 'agents');
  try {
    const dosya = fs.readdirSync(klasor).find((f) => f.startsWith(`a${no}-`));
    if (!dosya) return '';
    const metin = fs.readFileSync(path.join(klasor, dosya), 'utf8');
    const i = metin.indexOf('## Öğrendiklerim');
    if (i < 0) return '';
    return metin.slice(i + '## Öğrendiklerim'.length).replace(/<!--[\s\S]*?-->/g, '').trim();
  } catch {
    return '';
  }
}

function dengeRaporlari() {
  const klasor = path.join(OFIS, 'raporlar', 'denge');
  try {
    return fs.readdirSync(klasor).filter((f) => f.endsWith('.md')).sort().reverse().slice(0, 10).map((f) => ({ ad: f, icerik: metinOku(path.join(klasor, f)).slice(0, 20000) }));
  } catch {
    return [];
  }
}

function ajanRaporlari(no) {
  const klasor = path.join(OFIS, 'raporlar', 'ajan', no);
  try {
    return fs.readdirSync(klasor).filter((f) => f.endsWith('.md')).sort().reverse().slice(0, 3).map((f) => ({ ad: f, icerik: metinOku(path.join(klasor, f)).slice(0, 20000) }));
  } catch {
    return [];
  }
}

function sorular() {
  const metin = metinOku(path.join(OFIS, 'SORULAR.md'));
  const parcalar = metin.split(/^## /m).slice(1);
  return parcalar.map((p) => {
    const [baslik, ...govde] = p.split('\n');
    const m = baslik.match(/^(S-\d+)\s*·\s*(\S+)/);
    return { id: m ? m[1] : baslik.trim(), durum: m ? m[2] : 'bilinmiyor', baslik: baslik.trim(), metin: govde.join('\n').trim() };
  });
}

function bekciDurumu() {
  const d = jsonOku(path.join(OFIS, 'bekci-durum.json'), null);
  if (!d) return { durum: 'bilinmiyor' };
  // 15 dakikadır haber yoksa bekçi kapanmış sayılır
  const yas = Date.now() - Date.parse(d.zaman || 0);
  if (Number.isFinite(yas) && yas > 15 * 60 * 1000 && d.durum !== 'durduruldu') return { ...d, durum: 'yanit_yok' };
  return d;
}

function kontrolVarsayilan() {
  return { surum: 1, durum: 'calis', otomatikGonderim: true, esZamanliAjan: 6, odaOnceligi: { yonetim: 3, tasarim: 3, muhendislik: 3, sanat: 3, kalite: 3, buyume: 3, hizmetler: 3 }, dinlenenAjanlar: [], komutlar: [] };
}

function tumDurum() {
  return {
    sunucuZamani: new Date().toISOString(),
    durum: jsonOku(path.join(OFIS, 'durum.json'), {}),
    ajanlar: ajanlar(),
    gunluk: gunlukSonu(),
    isler: jsonOku(path.join(OFIS, 'isler.json'), { isler: [] }),
    hatalar: jsonOku(path.join(OFIS, 'hatalar.json'), { hatalar: [] }),
    kontrol: jsonOku(path.join(OFIS, 'kontrol.json'), kontrolVarsayilan()),
    bekci: bekciDurumu(),
  };
}

function gonder(yanit, kod, govde, tur = 'application/json; charset=utf-8') {
  const veri = typeof govde === 'string' || Buffer.isBuffer(govde) ? govde : JSON.stringify(govde);
  yanit.writeHead(kod, { 'Content-Type': tur, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  yanit.end(veri);
}

function govdeOku(istek, sinir = 64 * 1024) {
  return new Promise((coz, reddet) => {
    let boyut = 0;
    const parcalar = [];
    istek.on('data', (p) => {
      boyut += p.length;
      if (boyut > sinir) {
        reddet(new Error('çok büyük'));
        istek.destroy();
      } else parcalar.push(p);
    });
    istek.on('end', () => coz(Buffer.concat(parcalar).toString('utf8')));
    istek.on('error', reddet);
  });
}

/** Komutu doğrular, kontrol.json'a ekler ve anında görünen alanları günceller. */
function komutUygula(girdi) {
  const komut = String(girdi.komut || '');
  if (!KOMUTLAR.has(komut)) throw new Error('bilinmeyen komut');
  const veri = girdi.veri && typeof girdi.veri === 'object' ? girdi.veri : {};
  const ajanNo = (v) => {
    const s = String(v ?? '').padStart(2, '0');
    if (!/^(0[1-9]|[12]\d|3[0-8])$/.test(s)) throw new Error('geçersiz ajan');
    return s;
  };
  const metin = (v, en = 2000) => {
    const s = String(v ?? '').trim();
    if (!s) throw new Error('boş metin');
    return s.slice(0, en);
  };
  const temiz = {};
  switch (komut) {
    case 'oda_onceligi': {
      if (!ODALAR.has(veri.oda)) throw new Error('geçersiz oda');
      const d = Math.round(Number(veri.deger));
      if (!(d >= 1 && d <= 5)) throw new Error('1-5 arası');
      Object.assign(temiz, { oda: veri.oda, deger: d });
      break;
    }
    case 'ajana_not':
      Object.assign(temiz, { ajan: ajanNo(veri.ajan), not: metin(veri.not) });
      break;
    case 'yeni_fikir':
      Object.assign(temiz, { metin: metin(veri.metin, 4000) });
      break;
    case 'otomatik_gonderim':
      temiz.acik = Boolean(veri.acik);
      break;
    case 'ajan_dinlendir':
    case 'ajan_uyandir':
      temiz.ajan = ajanNo(veri.ajan);
      break;
    case 'es_zamanli_ajan': {
      const d = Math.round(Number(veri.deger));
      if (!(d >= 1 && d <= 20)) throw new Error('1-20 arası');
      temiz.deger = d;
      break;
    }
    case 'soru_cevabi':
      Object.assign(temiz, { soru: metin(veri.soru, 20), cevap: metin(veri.cevap) });
      break;
    default:
      break;
  }
  const dosya = path.join(OFIS, 'kontrol.json');
  const k = { ...kontrolVarsayilan(), ...jsonOku(dosya, {}) };
  if (!Array.isArray(k.komutlar)) k.komutlar = [];
  const kayit = { id: `k-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`, komut, veri: temiz, zaman: new Date().toISOString(), durum: 'bekliyor' };
  k.komutlar.push(kayit);
  // Çok büyümesin: uygulanmış eski komutlardan yalnızca son 200'ü kalır
  const bekleyen = k.komutlar.filter((c) => c.durum !== 'uygulandi');
  const uygulanan = k.komutlar.filter((c) => c.durum === 'uygulandi').slice(-200);
  k.komutlar = [...uygulanan, ...bekleyen];
  if (komut === 'duraklat') k.durum = 'duraklat';
  if (komut === 'devam') k.durum = 'calis';
  if (komut === 'dur') k.durum = 'dur';
  if (komut === 'oda_onceligi') k.odaOnceligi = { ...k.odaOnceligi, [temiz.oda]: temiz.deger };
  if (komut === 'otomatik_gonderim') k.otomatikGonderim = temiz.acik;
  if (komut === 'es_zamanli_ajan') k.esZamanliAjan = temiz.deger;
  if (komut === 'ajan_dinlendir') k.dinlenenAjanlar = [...new Set([...(k.dinlenenAjanlar || []), temiz.ajan])].sort();
  if (komut === 'ajan_uyandir') k.dinlenenAjanlar = (k.dinlenenAjanlar || []).filter((a) => a !== temiz.ajan);
  atomikYaz(dosya, JSON.stringify(k, null, 2) + '\n');
  fs.appendFileSync(path.join(OFIS, 'gunluk.jsonl'), JSON.stringify({ zaman: kayit.zaman, ajan: 'kullanici', tur: 'komut', mesaj: `${komut} ${Object.keys(temiz).length ? JSON.stringify(temiz) : ''}`.trim() }) + '\n');
  return kayit;
}

function statikGonder(yanit, istenen) {
  const goreli = istenen === '/' ? 'index.html' : decodeURIComponent(istenen.replace(/^\/+/, ''));
  const dosya = path.resolve(WEB, goreli);
  if (!dosya.startsWith(WEB + path.sep)) return gonder(yanit, 403, { hata: 'yasak' });
  fs.readFile(dosya, (hata, veri) => {
    if (hata) return gonder(yanit, 404, { hata: 'bulunamadı' });
    gonder(yanit, 200, veri, TURLER[path.extname(dosya)] || 'application/octet-stream');
  });
}

const sunucu = http.createServer(async (istek, yanit) => {
  // DNS yeniden bağlama saldırılarına karşı yalnızca yerel Host başlığı kabul edilir
  if (!IZINLI_HOST.has(String(istek.headers.host || ''))) return gonder(yanit, 403, { hata: 'yalnızca yerel erişim' });
  const url = new URL(istek.url || '/', `http://${istek.headers.host}`);
  try {
    if (istek.method === 'GET' && url.pathname === '/api/saglik') return gonder(yanit, 200, { tamam: true, zaman: new Date().toISOString() });
    if (istek.method === 'GET' && url.pathname === '/api/durum') return gonder(yanit, 200, tumDurum());
    if (istek.method === 'GET' && url.pathname === '/api/belgeler')
      return gonder(yanit, 200, { kararlar: metinOku(path.join(OFIS, 'KARARLAR.md')), sorular: sorular(), devir: metinOku(path.join(OFIS, 'DEVIR.md')), denge: dengeRaporlari() });
    const ajanEslesme = url.pathname.match(/^\/api\/ajan\/(\d\d)$/);
    if (istek.method === 'GET' && ajanEslesme) {
      const no = ajanEslesme[1];
      return gonder(yanit, 200, { ajan: jsonOku(path.join(OFIS, 'ajanlar', `${no}.json`), null), ogrendiklerim: ogrendiklerim(no), raporlar: ajanRaporlari(no) });
    }
    if (istek.method === 'POST' && url.pathname === '/api/kontrol') {
      const koken = String(istek.headers.origin || '');
      if (koken && !IZINLI_HOST.has(koken.replace(/^https?:\/\//, ''))) return gonder(yanit, 403, { hata: 'köken reddedildi' });
      if (!String(istek.headers['content-type'] || '').includes('application/json')) return gonder(yanit, 415, { hata: 'JSON bekleniyor' });
      const girdi = JSON.parse(await govdeOku(istek));
      return gonder(yanit, 200, { tamam: true, komut: komutUygula(girdi) });
    }
    if (istek.method === 'GET') return statikGonder(yanit, url.pathname);
    return gonder(yanit, 405, { hata: 'yöntem desteklenmiyor' });
  } catch (hata) {
    return gonder(yanit, 400, { hata: String(hata && hata.message ? hata.message : hata) });
  }
});

sunucu.on('error', (hata) => {
  if (hata.code === 'EADDRINUSE') {
    console.log(`Sanal ofis zaten çalışıyor: http://localhost:${KAPI}`);
    process.exit(0);
  }
  throw hata;
});

sunucu.listen(KAPI, ADRES, () => {
  try {
    fs.writeFileSync(path.join(OFIS, '.sunucu.pid'), String(process.pid));
  } catch {
    /* önemsiz */
  }
  console.log(`Sanal ofis açık: http://localhost:${KAPI}`);
});
