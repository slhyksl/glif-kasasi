// Ajan 15 — Kayıt deposu: localStorage eşzamanlı yazılır (B04), en yeni kopya okunur, eski anahtarlardan geçiş,
// gelecek sürüm koruması (daha yeni bir oyun sürümünün kaydının üzerine asla yazılmaz).
import { describe, expect, it, vi } from 'vitest';
import { KayitDeposu, kayitGecir, KAYIT_SURUMU, type Kayit } from '../../oyun/src/kayit/kayit';

/** Bellekte localStorage. */
function sahteYerel(baslangic: Record<string, string> = {}) {
  const m = new Map(Object.entries(baslangic));
  return { m, getItem: (a: string) => m.get(a) ?? null, setItem: (a: string, v: string) => void m.set(a, v) };
}

/** Bellekte, eşzamansız (mikro görev) yanıt veren küçük bir IndexedDB taklidi: yalnızca depo kullandığı kadarı. */
function sahteIdb(veri = new Map<string, unknown>()) {
  const db = {
    createObjectStore() {},
    transaction() {
      const tx: Record<string, unknown> & { oncomplete?: () => void } = {};
      tx.objectStore = () => ({
        get(a: string) {
          const is: { result?: unknown; onsuccess?: () => void } = {};
          queueMicrotask(() => {
            is.result = structuredClone(veri.get(a));
            is.onsuccess?.();
          });
          return is;
        },
        put(v: unknown, a: string) {
          queueMicrotask(() => {
            veri.set(a, structuredClone(v));
            tx.oncomplete?.();
          });
        },
      });
      return tx;
    },
  };
  const idb = {
    open() {
      const is: { result?: unknown; onsuccess?: () => void; onupgradeneeded?: () => void } = {};
      queueMicrotask(() => {
        is.result = db;
        is.onupgradeneeded?.();
        is.onsuccess?.();
      });
      return is;
    },
  };
  return { veri, idb: idb as unknown as IDBFactory };
}

const kayit = (bakiye: number, zaman: number): Kayit => ({ ...kayitGecir({ surum: 2, bakiye, toplam: bakiye })!, zaman });

describe('kayıt deposu', () => {
  it('yaz(): localStorage kopyası çağrı döner dönmez (await beklemeden) yazılmıştır — sayfa kapanışı (B04)', async () => {
    const yerel = sahteYerel();
    const { veri, idb } = sahteIdb();
    const depo = new KayitDeposu({ idb, yerel });
    const soz = depo.yaz(kayit(12345, 10));
    // Sayfa burada kapanmış olsun: IndexedDB henüz yazılmadı, localStorage yazıldı
    expect(veri.size).toBe(0);
    expect(JSON.parse(yerel.m.get('glif.oyun')!).bakiye).toBe(12345);
    await soz;
    expect((veri.get('oyun') as Kayit).bakiye).toBe(12345);
  });

  it('oku(): IndexedDB ile localStorage arasından daha yeni olan seçilir', async () => {
    const { veri, idb } = sahteIdb(new Map([['oyun', kayit(100, 1000)]]));
    // Kapanışta yalnızca localStorage yetişti: daha yeni
    const yerel = sahteYerel({ 'glif.oyun': JSON.stringify(kayit(12445, 2000)) });
    expect((await new KayitDeposu({ idb, yerel }).oku())?.bakiye).toBe(12445);
    // Tersi: localStorage eski (ör. kota doldu), IndexedDB yeni
    veri.set('oyun', kayit(500, 3000));
    expect((await new KayitDeposu({ idb, yerel }).oku())?.bakiye).toBe(500);
    // IndexedDB yok (gizli sekme): yalnızca localStorage
    expect((await new KayitDeposu({ idb: null, yerel }).oku())?.bakiye).toBe(12445);
  });

  it('eski anahtarlardaki (sürüm 1–2) kayıt, yeni anahtarlarda kayıt yoksa okunur; varsa eski anahtar yok sayılır', async () => {
    const eski = { surum: 1, bakiye: 77, toplam: 77, toz: 0, dokulen: 0, stok: 3, seviyeler: { deger: 2 }, zaman: 50, ayarlar: {} };
    const { veri, idb } = sahteIdb(new Map([['ana', eski]]));
    const yerel = sahteYerel();
    const depo = new KayitDeposu({ idb, yerel });
    const k = await depo.oku();
    expect(k?.bakiye).toBe(77);
    expect(k?.surum).toBe(KAYIT_SURUMU);
    expect(k?.tahta).toBeNull();
    await depo.yaz(k!);
    expect((veri.get('oyun') as Kayit).bakiye).toBe(77);
    // Açık kalmış 0.2.0 sekmesi eski anahtara sıfır kayıt yazsa bile yeni kayıt etkilenmez
    veri.set('ana', { surum: 1, bakiye: 0, zaman: 9e12 });
    yerel.setItem('glif.kayit', JSON.stringify({ surum: 1, bakiye: 0, zaman: 9e12 }));
    expect((await new KayitDeposu({ idb, yerel }).oku())?.bakiye).toBe(77);
  });

  it('gelecek sürüm koruması: daha yeni sürümün kaydı varsa oyun açılır ama hiçbir şey yazmaz', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gelecek = { surum: KAYIT_SURUMU + 1, bakiye: 999999, zaman: 5000, yeniAlan: [1, 2, 3] };
    const { veri, idb } = sahteIdb(new Map([['oyun', gelecek]]));
    const yerel = sahteYerel({ 'glif.oyun': JSON.stringify(gelecek) });
    const depo = new KayitDeposu({ idb, yerel });
    expect(await depo.oku()).toBeNull(); // okunamıyor: oyun boş açılır
    expect(depo.saltOkunur).toBe(true);
    await depo.yaz(kayit(1, 9000)); // yeni oyunun kaydı
    expect(veri.get('oyun')).toEqual(gelecek);
    expect(JSON.parse(yerel.m.get('glif.oyun')!)).toEqual(gelecek);
    expect(uyari).toHaveBeenCalledTimes(1);
    uyari.mockRestore();
  });

  it('gelecek sürüm koruması: oyun açıkken başka sekmede daha yeni sürüm kaydederse bu sekme artık yazmaz', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { veri, idb } = sahteIdb();
    const yerel = sahteYerel();
    const depo = new KayitDeposu({ idb, yerel });
    expect(await depo.oku()).toBeNull();
    await depo.yaz(kayit(10, 100));
    expect(depo.saltOkunur).toBe(false);
    const gelecek = JSON.stringify({ surum: KAYIT_SURUMU + 1, bakiye: 5, zaman: 200 });
    yerel.setItem('glif.oyun', gelecek);
    await depo.yaz(kayit(20, 300));
    expect(depo.saltOkunur).toBe(true);
    expect(yerel.m.get('glif.oyun')).toBe(gelecek);
    expect((veri.get('oyun') as Kayit).bakiye).toBe(10);
    uyari.mockRestore();
  });

  it('localStorage ve IndexedDB yoksa da hata atmaz', async () => {
    const depo = new KayitDeposu({ idb: null, yerel: null });
    expect(await depo.oku()).toBeNull();
    await expect(depo.yaz(kayit(1, 1))).resolves.toBeUndefined();
    const bozuk = { getItem: () => '{bozuk', setItem: () => { throw new Error('kota'); } };
    const d2 = new KayitDeposu({ idb: null, yerel: bozuk });
    expect(await d2.oku()).toBeNull();
    await expect(d2.yaz(kayit(1, 1))).resolves.toBeUndefined();
  });
});
