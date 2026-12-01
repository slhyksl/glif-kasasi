// Ajan 06/29 — 30 dk botunu birkaç tohum ve politikayla ayrı süreçlerde paralel koşturur, sonuçları özetler.
// Kullanım (depo kökünden):
//   node test/bot/paralel.mjs --politika ucuz,deger --tohum 1,2 --is 2 --dakika 30 --cikti <klasör> --onek once
//   [--ayar '{"ekonomi":{"yukseltme":{"kapi":{"taban":50}}}}']   (GLIF_AYAR'a eklenir)
//   [--ozet-yalniz]  (koşmadan, klasördeki JSON'ları özetler)
// Her süreç `vitest run test/bot/otuz-dakika.test.ts` çalıştırır; fizik tek çekirdekte koştuğu için --is ≈ çekirdek sayısı.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const arg = (ad, v) => {
  const i = process.argv.indexOf(`--${ad}`);
  return i >= 0 ? process.argv[i + 1] : v;
};
const politikalar = arg('politika', 'ucuz,deger').split(',');
const tohumlar = arg('tohum', '1,2').split(',').map(Number);
const esZamanli = Number(arg('is', String(Math.max(1, cpus().length))));
const dakika = Number(arg('dakika', '30'));
const cikti = resolve(arg('cikti', join(tmpdir(), 'glif-bot')));
const onek = arg('onek', 'kosu');
const ekAyar = JSON.parse(arg('ayar', '{}'));
const kok = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

mkdirSync(cikti, { recursive: true });

function kos(politika, tohum) {
  const etiket = `${onek}-${politika}-t${tohum}`;
  const ayar = { ...ekAyar, politika, tohum, dakika, etiket };
  return new Promise((coz) => {
    const bas = Date.now();
    const s = spawn(process.execPath, [join(kok, 'node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.bot.config.ts', 'test/bot/otuz-dakika.test.ts'], {
      cwd: kok,
      env: { ...process.env, GLIF_AYAR: JSON.stringify(ayar), GLIF_CIKTI: cikti },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let gunluk = '';
    s.stdout.on('data', (d) => (gunluk += d));
    s.stderr.on('data', (d) => (gunluk += d));
    s.on('close', (kod) => {
      console.log(`${etiket}: ${kod === 0 ? 'geçti' : 'BAŞARISIZ (' + kod + ')'} · ${Math.round((Date.now() - bas) / 1000)} sn`);
      if (kod !== 0) writeFileSync(join(cikti, `${etiket}.log`), gunluk);
      coz(kod);
    });
  });
}

if (!process.argv.includes('--ozet-yalniz')) {
  const isler = [];
  for (const p of politikalar) for (const t of tohumlar) isler.push([p, t]);
  const bas = Date.now();
  let sira = 0;
  await Promise.all(
    Array.from({ length: Math.min(esZamanli, isler.length) }, async () => {
      while (sira < isler.length) {
        const [p, t] = isler[sira++];
        await kos(p, t);
      }
    }),
  );
  console.log(`toplam duvar saati: ${Math.round((Date.now() - bas) / 1000)} sn (${isler.length} koşu, ${esZamanli} eş zamanlı)`);
}

// ---------- özet ----------
const sonuclar = readdirSync(cikti)
  .filter((f) => f.startsWith(onek + '-') && f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(cikti, f), 'utf8')))
  .sort((a, b) => (a.politika + a.tohum).localeCompare(b.politika + b.tohum));
const yuzde = (x) => `${Math.round(x * 100)}%`;
const dkBicim = (s) => (s === null || s === undefined ? '—' : `${(s / 60).toFixed(1)}`);
const ort = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const satirlar = [`# Bot özeti — ${onek}`, ''];
satirlar.push('| koşu | ilk satın alma (sn) | satın alma | en uzun boşluk (sn) | >3 dk boşluk | stok boş | kapı açılışları (dk) | en yüksek kademe | birleşme | toplam kazanç | kayıp | gerçek süre |');
satirlar.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of sonuclar) {
  const z = r.ozet;
  const kapi = r.acilanKapilar.map((k) => `${k} ${dkBicim(r.kapilar[k])}`).join(', ');
  satirlar.push(`| ${r.etiket} | ${z.ilkSatinAlma ?? '—'} | ${z.satinAlmaSayisi} | ${z.enUzunBosluk} | ${z.bosluk3dkUstu} | ${yuzde(z.stokBosOrani)} | ${kapi} | ${z.enYuksekKademe} | ${z.birlesme} | ${z.toplamKazanc} | ${z.kayip} | ${z.gercekSureSn} sn |`);
}
satirlar.push('', '## Hedefler', '');
for (const r of sonuclar) satirlar.push(`- **${r.etiket}:** ${r.hedefler.map((h) => `${h.tamam ? '✔' : '✘'} ${h.ad} (${h.deger})`).join(' · ')}`);

// Politika başına tohum ortalaması, dakika dakika
for (const p of politikalar) {
  const rs = sonuclar.filter((r) => r.politika === p);
  if (!rs.length) continue;
  satirlar.push('', `## ${p} — ${rs.length} tohum ortalaması, dakika dakika`, '');
  satirlar.push('| dk | bakiye | kazanç/dk | toz | stok boş | bırakma | satın alma (adet) | kapı sv | en yüksek kademe | birleşme (toplam) | para |');
  satirlar.push('|---|---|---|---|---|---|---|---|---|---|---|');
  const n = Math.min(...rs.map((r) => r.dakikalar.length));
  for (let i = 0; i < n; i++) {
    const d = rs.map((r) => r.dakikalar[i]);
    const f = (k) => ort(d.map((x) => x[k]));
    satirlar.push(`| ${i + 1} | ${Math.round(f('bakiye'))} | ${Math.round(f('kazanc'))} | ${Math.round(f('toz'))} | ${yuzde(f('stokBos'))} | ${Math.round(f('birakilan'))} | ${ort(d.map((x) => x.satinAlma.length)).toFixed(1)} | ${f('kapiSeviyesi').toFixed(1)} | ${f('enYuksekKademe').toFixed(1)} | ${Math.round(f('birlesme'))} | ${Math.round(f('para'))} |`);
  }
}
satirlar.push('', '## Satın alma sırası', '');
for (const r of sonuclar) satirlar.push(`- **${r.etiket}:** ${r.satinAlmalar.map((x) => `${Math.floor(x.t / 60)}:${String(Math.round(x.t % 60)).padStart(2, '0')} ${x.id}→${x.seviye}`).join(', ')}`);
satirlar.push('', '## "Satın alınacak bir şey yok" beklemeleri (≥ 60 sn)', '');
for (const r of sonuclar) {
  const uzun = r.beklemeler.filter((b) => b.sure >= 60);
  satirlar.push(`- **${r.etiket}:** toplam ${r.ozet.toplamBekleme} sn, en uzun ${r.ozet.enUzunBekleme} sn; ≥60 sn: ${uzun.map((b) => `${dkBicim(b.bas)} dk'da ${b.sure} sn`).join(', ') || 'yok'}`);
}
satirlar.push('', '## Kademe ilk görülme (dk)', '');
for (const r of sonuclar) satirlar.push(`- **${r.etiket}:** ${Object.entries(r.kademeIlk).map(([k, s]) => `${k}: ${dkBicim(s)}`).join(' · ')}`);
const metin = satirlar.join('\n') + '\n';
writeFileSync(join(cikti, `${onek}-ozet.md`), metin);
console.log(metin);
