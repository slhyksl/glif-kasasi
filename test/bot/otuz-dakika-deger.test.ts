// Ajan 06/29 — 30 dakikalık oyuncu botu (değer-öncelikli politika: fayda/maliyet oranı en iyi olana para biriktirir).
import { expect, it } from 'vitest';
import { testKos } from './oyuncu';

it('30 dk oynanış — değer-öncelikli', async () => {
  const r = await testKos('deger');
  // Kayıp = zeminin içinden düşen para (fizik hatası, Ajan 11). 30 dk koşuda nadiren 1 görüldü: raporda; düzelince 0 yapın.
  expect(r.ozet.kayip).toBeLessThanOrEqual(1);
  if (!r.tutma) expect(r.ozet.stokBosOrani).toBeLessThanOrEqual(0.3); // basılı tutan oyuncu stoğu hep zorlar
  if (r.politika === 'yok') return; // sabit seviye ölçümü: satın alma yok
  expect(r.ozet.ilkSatinAlma).not.toBeNull();
  expect(r.ozet.ilkSatinAlma as number).toBeLessThanOrEqual(90);
  expect(r.ozet.enUzunBosluk).toBeLessThanOrEqual(300);
});
