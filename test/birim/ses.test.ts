import { describe, expect, it } from 'vitest';
import { Ses } from '../../oyun/src/ses/ses';

// Ses sınıfı AudioContext olmadan da olayları sayar (müzik yoğunluğu); ses çalmaya çalışmaz.
describe('Ses — müzik yoğunluğu sayımı', () => {
  it('sakin başlar, olaylarla artar', () => {
    const ses = new Ses();
    expect(ses.yogunluk.deger).toBe(0);
    ses.kasa(1);
    const bir = ses.yogunluk.deger;
    expect(bir).toBeGreaterThan(0);
    ses.kasa(4);
    expect(ses.yogunluk.deger).toBeGreaterThan(bir);
  });

  it('büyük dökülme tek kasa girişinden çok daha güçlü; birleşme kademeyle artar', () => {
    const a = new Ses();
    a.kasa(1);
    const b = new Ses();
    b.buyukDokulme();
    expect(b.yogunluk.deger).toBeGreaterThan(a.yogunluk.deger * 5);
    const c1 = new Ses();
    c1.birlesme(1);
    const c9 = new Ses();
    c9.birlesme(9);
    expect(c9.yogunluk.deger).toBeGreaterThan(c1.yogunluk.deger);
  });

  it('çok olay yoğunluğu 1 ile sınırlar; sessizdeyken de sayım ve çağrılar güvenli', () => {
    const ses = new Ses();
    ses.sessizYap(true);
    expect(ses.kapali).toBe(true);
    for (let i = 0; i < 50; i++) {
      ses.kasa(6);
      ses.birlesme(5);
      ses.guc('dalga');
      ses.kapi(2);
      ses.carpma(1);
    }
    ses.buyukDokulme();
    expect(ses.yogunluk.deger).toBe(1);
  });
});

// Tur 5: Glif Patlaması ve seri sesleri (bağlamsız: yalnızca sayım ve bastırma mantığı)
describe('Ses — patlama ve seri olayları', () => {
  it('patlama yoğunluğu yükseltir; hemen ardından gelen genel dökülme/yağmur ikinci kez saymaz', () => {
    const a = new Ses();
    a.patlamaBasladi(9);
    const yalniz = a.yogunluk.deger;
    expect(yalniz).toBeGreaterThan(0.3);
    a.buyukDokulme(); // oynanisEfekti'nin eski çağrısı: bastırılır
    a.guc('yagmur');
    expect(a.yogunluk.deger).toBe(yalniz);
    const b = new Ses();
    b.buyukDokulme(); // patlama yoksa normal sayılır
    expect(b.yogunluk.deger).toBeGreaterThan(0);
  });

  it('seri eşiği aynı anki birleşme sesini bastırır; kırılma güvenli ve yoğunluğu artırmaz', () => {
    const s = new Ses();
    s.seriBasamagi(5);
    const d = s.yogunluk.deger;
    expect(d).toBeGreaterThan(0);
    s.birlesme(5);
    expect(s.yogunluk.deger).toBe(d);
    s.seriKirildi(1);
    s.seriKirildi(7);
    expect(s.yogunluk.deger).toBe(d);
  });
});
