// Ajan 14 — Giriş takvimi, günlük görevler, başarımlar: seri mantığı, gün değişimi, saat geri alma, tek seferlik ödül.
import { describe, expect, it } from 'vitest';
import { gunNumarasi } from '../../oyun/src/gorev/tarih';
import { GorevSistemi, odulOlcekle } from '../../oyun/src/gorev/sistem';
import { gunlukSec, guzelYuvarla } from '../../oyun/src/gorev/gunluk';
import { GOREV_VERISI, type GorevOlcu, type GorevVerisi } from '../../oyun/src/gorev/veri';
import { bosGorevKaydi, gorevKaydiTemizle } from '../../oyun/src/gorev/durum';
import { panelVerisi } from '../../oyun/src/gorev/gorunum';
import type { BasarimDegerleri } from '../../oyun/src/gorev/basarim';
import { anahtarlar } from '../../oyun/src/dil/dil';

const GUN = gunNumarasi(new Date(2026, 10, 30, 12).getTime());

/** Bir görevin ölçüsüne karşılık gelen oyun olayını n kez/miktar gönderir. */
function olayGonder(s: GorevSistemi, olcu: GorevOlcu, n: number): void {
  switch (olcu) {
    case 'birlesme':
      for (let i = 0; i < n; i++) s.olay('birlesme', 2);
      break;
    case 'dokulme':
      for (let i = 0; i < n; i++) s.olay('kazanc', 1);
      break;
    case 'kademe':
      s.olay('birlesme', n);
      break;
    default:
      s.olay(olcu, n);
  }
}

/** Bütün havuz görevleri aynı gün etkin (olay eşlemesini tek tek denemek için). */
function hepsiEtkinVeri(): GorevVerisi {
  return {
    ...GOREV_VERISI,
    gunluk: { adet: 99, havuz: GOREV_VERISI.gunluk.havuz.map((g) => ({ ...g, grup: undefined })) },
  };
}

function degerler(d: Partial<BasarimDegerleri> = {}): BasarimDegerleri {
  return {
    birakilan: 0,
    birlesme: 0,
    enYuksekKademe: 0,
    kapi: 0,
    guc: 0,
    tozToplam: 0,
    buyukDokulme: 0,
    gorevTamam: 0,
    patlama: 0,
    enIyiSeri: 0,
    toplamKazanc: 0,
    yukseltme: 0,
    acikKapi: 2,
    girisGunu: 0,
    toplamKapi: 5,
    ...d,
  };
}

describe('yerel gün', () => {
  it('aynı gün aynı sayı; gece yarısı, ay ve yıl geçişinde bir artar', () => {
    const a = gunNumarasi(new Date(2026, 10, 30, 0, 5).getTime());
    expect(gunNumarasi(new Date(2026, 10, 30, 23, 55).getTime())).toBe(a);
    expect(gunNumarasi(new Date(2026, 11, 1, 0, 1).getTime())).toBe(a + 1);
    expect(gunNumarasi(new Date(2027, 0, 1, 9).getTime()) - gunNumarasi(new Date(2026, 11, 31, 21).getTime())).toBe(1);
  });
});

describe('giriş takvimi', () => {
  it('ardışık günlerde 1→7 ilerler, 7. günden sonra yeni hafta 1. günden başlar', () => {
    const s = new GorevSistemi();
    const alinan: (number | undefined)[] = [];
    for (let i = 0; i < 9; i++) {
      s.gunKontrol(GUN + i, 1);
      alinan.push(s.girisAl(GUN + i)?.gun);
    }
    expect(alinan).toEqual([1, 2, 3, 4, 5, 6, 7, 1, 2]);
    expect(s.durum.giris.toplamGun).toBe(9);
  });

  it('aynı gün ikinci kez alınmaz', () => {
    const s = new GorevSistemi();
    expect(s.girisAl(GUN)?.gun).toBe(1);
    expect(s.girisDurumu(GUN)).toMatchObject({ alinabilir: false, bugunAlindi: true, gun: 1 });
    expect(s.girisAl(GUN)).toBeNull();
  });

  it('bir gün atlanırsa seri yalnızca 1. güne döner; toplam gün ve verilenler korunur', () => {
    const s = new GorevSistemi();
    let toplamPara = 0;
    for (let i = 0; i < 3; i++) toplamPara += s.girisAl(GUN + i)!.odul.para;
    expect(s.durum.giris.seri).toBe(3);
    // GUN+3 atlandı
    expect(s.girisDurumu(GUN + 4)).toMatchObject({ alinabilir: true, saatGeri: false, gun: 1, alinmisGun: 0 });
    const a = s.girisAl(GUN + 4)!;
    expect(a.gun).toBe(1);
    expect(a.odul).toEqual(GOREV_VERISI.giris.gunler[0]);
    expect(s.durum.giris.toplamGun).toBe(4);
    expect(toplamPara).toBe(GOREV_VERISI.giris.gunler.slice(0, 3).reduce((t, g) => t + g.para, 0));
  });

  it('saat geri alınırsa ödül verilmez; gerçek tarih yetişince yeniden alınır', () => {
    const s = new GorevSistemi();
    s.gunKontrol(GUN + 5, 1); // saat ileri alınıp oyun açılmış
    expect(s.girisAl(GUN + 5)?.gun).toBe(1);
    // saat bugüne geri alındı
    s.gunKontrol(GUN + 1, 1);
    expect(s.girisDurumu(GUN + 1)).toMatchObject({ alinabilir: false, saatGeri: true });
    expect(s.girisAl(GUN + 1)).toBeNull();
    expect(s.durum.giris.toplamGun).toBe(1);
    // görülen en ileri günden sonra yeniden alınabilir
    expect(s.girisDurumu(GUN + 6)).toMatchObject({ alinabilir: true, saatGeri: false, gun: 2 });
    expect(s.girisAl(GUN + 6)?.gun).toBe(2);
  });

  it('ödüller gün gün artar; para Para Değeri çarpanıyla büyür, hiç küçülmez', () => {
    const g = GOREV_VERISI.giris.gunler;
    expect(g.length).toBe(7);
    for (let i = 1; i < g.length; i++) {
      expect(g[i].para).toBeGreaterThan(g[i - 1].para);
      expect(g[i].toz).toBeGreaterThanOrEqual(g[i - 1].toz);
    }
    expect(odulOlcekle({ para: 100, toz: 2 }, 2.5)).toEqual({ para: 250, toz: 2 });
    expect(odulOlcekle({ para: 100, toz: 2 }, 0.5)).toEqual({ para: 100, toz: 2 });
  });
});

describe('günlük görevler', () => {
  it('her gün havuzdan 3 farklı görev; aynı gün hep aynı; aynı gruptan ikisi yok; günler arasında çeşitlilik var', () => {
    const { havuz, adet } = GOREV_VERISI.gunluk;
    expect(adet).toBe(3);
    const gorulen = new Set<string>();
    for (let d = 0; d < 60; d++) {
      const sec = gunlukSec(GUN + d, havuz, adet);
      expect(sec.length).toBe(3);
      expect(new Set(sec.map((g) => g.id)).size).toBe(3);
      const gruplar = sec.map((g) => g.grup).filter(Boolean);
      expect(new Set(gruplar).size).toBe(gruplar.length);
      expect(gunlukSec(GUN + d, havuz, adet)).toEqual(sec);
      for (const g of sec) gorulen.add(g.id);
    }
    expect(gorulen.size).toBe(havuz.length);
  });

  it('her ölçü kendi olayıyla ilerler; ilerleme hedefte durur', () => {
    const s = new GorevSistemi(hepsiEtkinVeri());
    s.gunKontrol(GUN, 1);
    const gl = () => s.durum.gunluk.gorevler;
    expect(gl().length).toBe(GOREV_VERISI.gunluk.havuz.length);
    const ilerleme = (id: string) => gl().find((g) => g.id === id)!.ilerleme;
    s.olay('birlesme', 4);
    expect(ilerleme('birlesme')).toBe(1);
    expect(ilerleme('kademe')).toBe(4);
    s.olay('birlesme', 2);
    expect(ilerleme('kademe')).toBe(4); // en yüksek kademe, toplam değil
    s.olay('kazanc', 50);
    expect(ilerleme('kazanc')).toBe(50);
    expect(ilerleme('dokulme')).toBe(1);
    for (const g of gl()) {
      const t = s.gorevTanim(g.id)!;
      olayGonder(s, t.olcu, t.hedef * 3);
      expect(g.ilerleme).toBe(g.hedef);
    }
    expect(s.alinabilirSayisi(GUN).gorev).toBe(gl().length);
  });

  it('tamamlanmadan alınmaz; tamamlanınca ödül bir kez alınır', () => {
    const s = new GorevSistemi();
    s.gunKontrol(GUN, 1);
    const g = s.durum.gunluk.gorevler[0];
    const t = s.gorevTanim(g.id)!;
    expect(s.gorevAl(g.id)).toBeNull();
    olayGonder(s, t.olcu, g.hedef);
    expect(s.gorevAl(g.id)).toEqual({ para: t.para, toz: t.toz });
    expect(s.gorevAl(g.id)).toBeNull();
    expect(s.durum.ist.gorevTamam).toBe(1);
    expect(s.gorevAl('olmayan')).toBeNull();
  });

  it('gün değişince yeni görevler gelir; tamamlanıp alınmamış ödül kaybolmaz', () => {
    const s = new GorevSistemi();
    expect(s.gunKontrol(GUN, 1)).toBeNull(); // ilk gün: devir yok
    const [a, b] = s.durum.gunluk.gorevler;
    olayGonder(s, s.gorevTanim(a.id)!.olcu, a.hedef);
    olayGonder(s, s.gorevTanim(b.id)!.olcu, b.hedef);
    s.gorevAl(b.id); // b alındı, a bekliyor
    const ta = s.gorevTanim(a.id)!;
    expect(s.gunKontrol(GUN, 1)).toBeNull(); // aynı gün: değişiklik yok
    expect(s.gunKontrol(GUN + 1, 1)).toEqual({ para: ta.para, toz: ta.toz });
    expect(s.durum.gunluk.gun).toBe(GUN + 1);
    expect(s.durum.gunluk.gorevler.every((g) => g.ilerleme === 0 && !g.alindi)).toBe(true);
    expect(s.durum.ist.gorevTamam).toBe(2);
    expect(s.gunKontrol(GUN + 2, 1)).toBeNull(); // hiçbir şey iki kez verilmez
  });

  it('saat geri alınırsa görevler değişmez, ilerleme sürer', () => {
    const s = new GorevSistemi(hepsiEtkinVeri());
    s.gunKontrol(GUN + 2, 1);
    s.olay('birak', 10);
    expect(s.gunKontrol(GUN + 1, 1)).toBeNull();
    expect(s.durum.gunluk.gun).toBe(GUN + 2);
    s.olay('birak', 5);
    expect(s.durum.gunluk.gorevler.find((g) => g.id === 'birak')!.ilerleme).toBe(15);
  });

  it('ölçekli hedef Para Değeri çarpanıyla büyür ve okunur sayıya yuvarlanır', () => {
    expect(guzelYuvarla(375)).toBe(380);
    expect(guzelYuvarla(1234)).toBe(1200);
    expect(guzelYuvarla(42.4)).toBe(42);
    const s = new GorevSistemi(hepsiEtkinVeri());
    s.gunKontrol(GUN, 2.5);
    const t = GOREV_VERISI.gunluk.havuz.find((g) => g.olcekli)!;
    const sabit = GOREV_VERISI.gunluk.havuz.find((g) => !g.olcekli)!;
    expect(s.durum.gunluk.gorevler.find((g) => g.id === t.id)!.hedef).toBe(guzelYuvarla(t.hedef * 2.5));
    expect(s.durum.gunluk.gorevler.find((g) => g.id === sabit.id)!.hedef).toBe(sabit.hedef);
  });
});

describe('başarımlar', () => {
  it('eşik aşılınca bir kez açılır, ödülü bir kez alınır', () => {
    const s = new GorevSistemi();
    expect(s.basarimKontrol(degerler())).toEqual([]);
    expect(s.basarimKontrol(degerler({ birlesme: 1 }))).toEqual(['ilkBirlesme']);
    expect(s.basarimKontrol(degerler({ birlesme: 1 }))).toEqual([]);
    expect(s.basarimHali('ilkBirlesme')).toBe('acik');
    const t = GOREV_VERISI.basarimlar.find((b) => b.id === 'ilkBirlesme')!;
    expect(s.basarimAl('ilkBirlesme')).toEqual({ para: t.para, toz: t.toz });
    expect(s.basarimAl('ilkBirlesme')).toBeNull();
    expect(s.basarimHali('ilkBirlesme')).toBe('alindi');
    expect(s.basarimAl('kademe10')).toBeNull(); // kilitli
    // değer sonradan düşse de açılmış başarım geri alınmaz
    s.basarimKontrol(degerler());
    expect(s.basarimHali('ilkBirlesme')).toBe('alindi');
  });

  it('kademe, kazanç ve "bütün kapılar" eşikleri', () => {
    const s = new GorevSistemi();
    expect(s.basarimKontrol(degerler({ enYuksekKademe: 7, toplamKazanc: 1000, acikKapi: 4 })).sort()).toEqual(['kademe5', 'kademe7', 'kazanc1']);
    expect(s.basarimKontrol(degerler({ acikKapi: 5 }))).toEqual(['tumKapilar']);
  });

  it('rozet sayısı: giriş + bitmiş görev + açılmış başarım; panelde alınabilirler üstte', () => {
    const s = new GorevSistemi();
    s.gunKontrol(GUN, 1);
    expect(s.alinabilirSayisi(GUN)).toEqual({ giris: 1, gorev: 0, basarim: 0, toplam: 1 });
    s.basarimKontrol(degerler({ birakilan: 150, guc: 10 }));
    const g = s.durum.gunluk.gorevler[0];
    olayGonder(s, s.gorevTanim(g.id)!.olcu, g.hedef);
    expect(s.alinabilirSayisi(GUN).toplam).toBe(4);
    s.girisAl(GUN);
    s.basarimAl('guc10');
    expect(s.alinabilirSayisi(GUN)).toEqual({ giris: 0, gorev: 1, basarim: 1, toplam: 2 });
    const p = panelVerisi(s, GUN, 2, degerler({ birakilan: 150, guc: 10 }));
    expect(p.basarimlar[0]).toMatchObject({ id: 'birak100', hal: 'hazir' });
    expect(p.basarimlar[p.basarimlar.length - 1]).toMatchObject({ id: 'guc10', hal: 'alindi' });
    expect(p.acilanBasarim).toBe(2);
    expect(p.giris.hucreler[0].para).toBe(GOREV_VERISI.giris.gunler[0].para * 2);
    expect(p.giris.durum.bugunAlindi).toBe(true);
    expect(p.gorevler.find((x) => x.id === g.id)!.hal).toBe('hazir');
  });
});

describe('görev verisi ve metinler', () => {
  it('kimlikler tekil, her görev ve başarımın iki dilde metni var', () => {
    const k = new Set(anahtarlar('tr'));
    const ke = new Set(anahtarlar('en'));
    const havuz = GOREV_VERISI.gunluk.havuz;
    expect(new Set(havuz.map((g) => g.id)).size).toBe(havuz.length);
    expect(new Set(havuz.map((g) => g.grup ?? g.id)).size).toBeGreaterThanOrEqual(GOREV_VERISI.gunluk.adet);
    for (const g of havuz) {
      expect(k.has(`gorev.g.${g.olcu}`)).toBe(true);
      expect(g.hedef).toBeGreaterThan(0);
      expect(g.para + g.toz).toBeGreaterThan(0);
    }
    const b = GOREV_VERISI.basarimlar;
    expect(b.length).toBeGreaterThanOrEqual(20);
    expect(new Set(b.map((x) => x.id)).size).toBe(b.length);
    for (const x of b) {
      for (const a of [`basarim.${x.id}.ad`, `basarim.${x.id}.aciklama`]) {
        expect(k.has(a)).toBe(true);
        expect(ke.has(a)).toBe(true);
      }
      expect(x.para + x.toz).toBeGreaterThan(0);
    }
  });
});

describe('görev kaydı', () => {
  it('boş ya da bozuk veri güvenle temizlenir', () => {
    expect(gorevKaydiTemizle(null)).toEqual(bosGorevKaydi());
    expect(gorevKaydiTemizle('metin')).toEqual(bosGorevKaydi());
    const k = gorevKaydiTemizle(
      {
        enIleriGun: -5,
        giris: { seri: 99, sonGun: 'x', toplamGun: 3.7 },
        gunluk: {
          gun: 20000,
          gorevler: [{ id: 'birak', ilerleme: 999, hedef: 150, alindi: 'evet' }, { id: 'sahte', ilerleme: 1, hedef: 2 }, 5, { id: 'birak', hedef: 1 }],
        },
        basarimlar: { acilan: ['ilkBirlesme', 5], alinan: ['kademe5'] },
        ist: { birakilan: NaN, birlesme: 12, enYuksekKademe: 4 },
      },
      new Set(['birak']),
    );
    expect(k.enIleriGun).toBe(0);
    expect(k.giris).toEqual({ seri: 7, sonGun: 0, toplamGun: 3 });
    expect(k.gunluk.gorevler).toEqual([{ id: 'birak', ilerleme: 150, hedef: 150, alindi: false }]);
    expect(k.basarimlar.acilan.sort()).toEqual(['ilkBirlesme', 'kademe5']);
    expect(k.ist).toMatchObject({ birakilan: 0, birlesme: 12, enYuksekKademe: 4, kapi: 0 });
  });

  it('durum kopyalanıp geri yüklenince aynı kalır', () => {
    const s = new GorevSistemi();
    s.gunKontrol(GUN, 1);
    s.girisAl(GUN);
    s.olay('birak', 7);
    s.basarimKontrol(degerler({ birlesme: 1 }));
    const kopya = JSON.parse(JSON.stringify(s.kayitKopya()));
    const s2 = new GorevSistemi();
    s2.yukle(kopya);
    expect(s2.kayitKopya()).toEqual(s.kayitKopya());
    expect(s2.girisAl(GUN)).toBeNull();
    expect(s2.girisAl(GUN + 1)?.gun).toBe(2);
  });
});
