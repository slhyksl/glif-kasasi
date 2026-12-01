// Ajan 16 — Arayüz için küçük DOM yardımcıları.
// 1) Yalnızca değişen değeri yazar: aynı metni/özelliği/stili yeniden yazmak gereksiz DOM işi doğurur (B14).
// 2) Çekmeceleri erişilebilir diyalog yapar: role="dialog" + aria-modal, Escape ile kapanma, odak içeride kalır (B12).

/** Metin farklıysa yazar. */
export function metinYaz(el: HTMLElement, metin: string): void {
  if (el.textContent !== metin) el.textContent = metin;
}

/** Özellik farklıysa yazar; null özelliği kaldırır. */
export function ozellikYaz(el: Element, ad: string, deger: string | null): void {
  if (deger === null) {
    if (el.hasAttribute(ad)) el.removeAttribute(ad);
  } else if (el.getAttribute(ad) !== deger) el.setAttribute(ad, deger);
}

const sonStil = new WeakMap<HTMLElement, Map<string, string>>();

/** Satır içi stil değeri son yazılandan farklıysa yazar (tarayıcının biçimlendirdiği değerle karşılaştırmaz). */
export function stilYaz(el: HTMLElement, ozellik: string, deger: string): void {
  let m = sonStil.get(el);
  if (!m) {
    m = new Map();
    sonStil.set(el, m);
  }
  if (m.get(ozellik) === deger) return;
  m.set(ozellik, deger);
  el.style.setProperty(ozellik, deger);
}

let kimlikSayaci = 0;

export interface Diyalog {
  /** Çekmece açıldıktan hemen sonra çağrılır: odağı panele alır. */
  acildi(): void;
  /** Çekmece kapandıktan hemen sonra çağrılır: odağı açan öğeye geri verir. */
  kapandi(): void;
}

const ODAKLANABILIR = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Paneli (kutu) modal diyalog yapar. kok: tam ekran arka plan (hidden ile gizlenir).
 * Escape kapatır; Tab/Shift+Tab panelin içinde döner; kapanınca odak açan düğmeye döner.
 */
export function diyalogYap(kok: HTMLElement, kutu: HTMLElement, baslik: HTMLElement, kapat: () => void): Diyalog {
  baslik.id ||= `diyalog-baslik-${++kimlikSayaci}`;
  kutu.setAttribute('role', 'dialog');
  kutu.setAttribute('aria-modal', 'true');
  kutu.setAttribute('aria-labelledby', baslik.id);
  kutu.tabIndex = -1;
  let onceki: HTMLElement | null = null;
  document.addEventListener('keydown', (e) => {
    if (kok.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      kapat();
      return;
    }
    if (e.key !== 'Tab') return;
    const liste = [...kutu.querySelectorAll<HTMLElement>(ODAKLANABILIR)];
    if (!liste.length) return;
    const ilk = liste[0];
    const son = liste[liste.length - 1];
    const etkin = document.activeElement;
    const icerde = etkin instanceof Node && kutu.contains(etkin);
    if (e.shiftKey && (!icerde || etkin === ilk || etkin === kutu)) {
      e.preventDefault();
      son.focus();
    } else if (!e.shiftKey && (!icerde || etkin === son)) {
      e.preventDefault();
      ilk.focus();
    }
  });
  return {
    acildi() {
      const etkin = document.activeElement;
      onceki = etkin instanceof HTMLElement && etkin !== document.body && !kutu.contains(etkin) ? etkin : null;
      kutu.focus({ preventScroll: true });
    },
    kapandi() {
      const etkin = document.activeElement;
      const odakIcerdeydi = !etkin || etkin === document.body || kutu.contains(etkin);
      if (odakIcerdeydi && onceki?.isConnected) onceki.focus({ preventScroll: true });
      else if (etkin instanceof HTMLElement && kutu.contains(etkin)) etkin.blur();
      onceki = null;
    },
  };
}
