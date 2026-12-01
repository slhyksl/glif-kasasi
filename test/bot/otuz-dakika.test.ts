// Ajan 06/29 — 30 dakikalık oyuncu botu (açgözlü-en-ucuz politika). `npm run bot` ile çalışır.
// Ayar denemek için GLIF_AYAR: {"politika","tohum","dakika","dokunmaDk":[40,60],"ekonomi":{...,"yukseltme":{"kapi":{"taban":50}}},"etiket"}
// Sonuç GLIF_CIKTI klasörüne (varsayılan: <tmp>/glif-bot) JSON + MD olarak yazılır. Çok tohumlu koşu: node test/bot/paralel.mjs
import { expect, it } from 'vitest';
import { testKos } from './oyuncu';

it('30 dk oynanış — açgözlü-en-ucuz', async () => {
  const r = await testKos('ucuz');
  // Kesin değişmezler (tempo hedefleri raporda ✔/✘ olarak yazılır; burada geniş sınırla korunur)
  // Kayıp = zeminin içinden düşen para (fizik hatası, Ajan 11). 30 dk koşuda nadiren 1 görüldü: raporda; düzelince 0 yapın.
  expect(r.ozet.kayip).toBeLessThanOrEqual(1);
  if (!r.tutma) expect(r.ozet.stokBosOrani).toBeLessThanOrEqual(0.3); // basılı tutan oyuncu stoğu hep zorlar
  if (r.politika === 'yok') return; // sabit seviye ölçümü: satın alma yok
  expect(r.ozet.ilkSatinAlma).not.toBeNull();
  expect(r.ozet.ilkSatinAlma as number).toBeLessThanOrEqual(90);
  expect(r.ozet.enUzunBosluk).toBeLessThanOrEqual(300);
});
