// Ajan 37 — Sanal ofis istemcisi. Piksel sanat ofis katı + sekmeler + kontrol düğmeleri.
// Dosya içerikleri her zaman textContent ile yazılır (HTML olarak yorumlanmaz).
(() => {
  'use strict';

  const ODALAR = {
    yonetim: { ad: 'Yönetim Katı', renk: '#b04dff', x: 8, y: 10, w: 120, h: 90, sutun: 2 },
    tasarim: { ad: 'Tasarım Odası', renk: '#3df5ff', x: 136, y: 10, w: 140, h: 90, sutun: 3 },
    buyume: { ad: 'Büyüme Ofisi', renk: '#ffa53d', x: 284, y: 10, w: 108, h: 90, sutun: 2 },
    muhendislik: { ad: 'Mühendislik Odası', renk: '#3dff9a', x: 8, y: 108, w: 248, h: 90, sutun: 6 },
    sanat: { ad: 'Sanat Atölyesi', renk: '#ff6bd6', x: 264, y: 108, w: 128, h: 90, sutun: 3 },
    kalite: { ad: 'Kalite Laboratuvarı', renk: '#ffcf5a', x: 8, y: 206, w: 200, h: 86, sutun: 3 },
    hizmetler: { ad: 'Ofis Hizmetleri', renk: '#5b8cff', x: 216, y: 206, w: 92, h: 86, sutun: 2 },
  };
  const KAFE = { x: 316, y: 206, w: 76, h: 86 };
  const DURUM_ADI = { calisiyor: 'çalışıyor', inceleniyor: 'inceleniyor', bekliyor: 'bekliyor', takildi: 'takıldı', dinleniyor: 'dinleniyor' };
  const TEN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
  const SAC = ['#2b1b10', '#5a3825', '#d6b370', '#1d1d2b', '#8a3b2b', '#c9c9d6', '#3b2a5a'];
  const RAKAM = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

  const $ = (id) => document.getElementById(id);
  const tuval = $('kat');
  const g = tuval.getContext('2d');
  g.imageSmoothingEnabled = false;

  const durum = { ajanlar: new Map(), masalar: new Map(), gorevler: new Map(), kontrol: null, sonGunlukAnahtar: null, ilkYukleme: true, zarflar: [], secili: null, baglanti: true };

  // ---------- yardımcılar ----------
  function el(etiket, sinif, metin) {
    const e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin !== undefined && metin !== null) e.textContent = String(metin);
    return e;
  }
  function saat(z) {
    const d = new Date(z);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  function bildir(metin) {
    const b = $('bildirim');
    b.textContent = metin;
    b.hidden = false;
    clearTimeout(bildir.t);
    bildir.t = setTimeout(() => (b.hidden = true), 2600);
  }
  async function komutGonder(komut, veri) {
    try {
      const y = await fetch('/api/kontrol', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ komut, veri }) });
      const j = await y.json();
      if (!y.ok) throw new Error(j.hata || 'hata');
      bildir('İletildi. Stüdyo bir sonraki adımda uygular.');
      yenile();
      return true;
    } catch (h) {
      bildir('Gönderilemedi: ' + h.message);
      return false;
    }
  }
  function tohum(no) {
    let s = Number(no) * 9301 + 49297;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  }

  // ---------- yerleşim ----------
  function yerlesimKur(ajanlar) {
    durum.masalar.clear();
    const odaya = {};
    for (const a of ajanlar) (odaya[a.oda] ||= []).push(a);
    for (const [anahtar, oda] of Object.entries(ODALAR)) {
      const liste = (odaya[anahtar] || []).sort((x, y) => x.no.localeCompare(y.no));
      const satir = Math.max(1, Math.ceil(liste.length / oda.sutun));
      const gw = oda.w / oda.sutun;
      const gh = (oda.h - 14) / satir;
      liste.forEach((a, i) => {
        const s = i % oda.sutun;
        const r = Math.floor(i / oda.sutun);
        // son satır eksikse ortala
        const buSatirdaki = Math.min(oda.sutun, liste.length - r * oda.sutun);
        const kaydir = ((oda.sutun - buSatirdaki) * gw) / 2;
        const cx = Math.round(oda.x + kaydir + gw * s + gw / 2);
        const cy = Math.round(oda.y + 14 + gh * r + gh / 2 + 4);
        const rnd = tohum(a.no);
        durum.masalar.set(a.no, { cx, cy, oda: anahtar, ten: TEN[Math.floor(rnd() * TEN.length)], sac: SAC[Math.floor(rnd() * SAC.length)], faz: rnd() * 10 });
      });
    }
    const kat = $('oda-etiketleri');
    kat.textContent = '';
    for (const oda of Object.values(ODALAR)) {
      const e = el('div', 'oda-etiket', oda.ad);
      e.style.left = `${((oda.x + 3) / 400) * 100}%`;
      e.style.top = `${((oda.y + 1) / 300) * 100}%`;
      e.style.color = oda.renk;
      kat.appendChild(e);
    }
    const k = el('div', 'oda-etiket', 'Mola köşesi');
    k.style.left = `${((KAFE.x + 3) / 400) * 100}%`;
    k.style.top = `${((KAFE.y + 1) / 300) * 100}%`;
    k.style.color = '#8b93c0';
    kat.appendChild(k);
  }

  // ---------- piksel çizim ----------
  const px = (x, y, w, h, renk) => {
    g.fillStyle = renk;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function rakamCiz(metin, x, y, renk) {
    for (const ch of metin) {
      const d = RAKAM[Number(ch)];
      if (d) for (let i = 0; i < 15; i++) if (d[i] === '1') px(x + (i % 3), y + Math.floor(i / 3), 1, 1, renk);
      x += 4;
    }
  }
  function odaCiz(oda) {
    for (let y = oda.y; y < oda.y + oda.h; y += 6)
      for (let x = oda.x; x < oda.x + oda.w; x += 6) px(x, y, Math.min(6, oda.x + oda.w - x), Math.min(6, oda.y + oda.h - y), ((x - oda.x) / 6 + (y - oda.y) / 6) % 2 ? '#0e1122' : '#0b0d1b');
    px(oda.x, oda.y, oda.w, 12, '#121630');
    px(oda.x, oda.y + 12, oda.w, 1, oda.renk);
    g.strokeStyle = oda.renk;
    g.globalAlpha = 0.55;
    g.strokeRect(oda.x + 0.5, oda.y + 0.5, oda.w - 1, oda.h - 1);
    g.globalAlpha = 1;
  }
  function kafeCiz(t) {
    const k = KAFE;
    for (let y = k.y; y < k.y + k.h; y += 6) for (let x = k.x; x < k.x + k.w; x += 6) px(x, y, Math.min(6, k.x + k.w - x), Math.min(6, k.y + k.h - y), ((x - k.x) / 6 + (y - k.y) / 6) % 2 ? '#10101a' : '#0c0c15');
    px(k.x, k.y, k.w, 12, '#141420');
    px(k.x, k.y + 12, k.w, 1, '#8b93c0');
    // kahve makinesi
    px(k.x + 6, k.y + 18, 12, 16, '#2a2f45');
    px(k.x + 8, k.y + 20, 8, 4, '#0a0a10');
    px(k.x + 9, k.y + 21, 2, 2, Math.floor(t * 2) % 2 ? '#ff4d6d' : '#5a1020');
    px(k.x + 10, k.y + 28, 4, 3, '#e9e3d6');
    // bitki
    px(k.x + k.w - 14, k.y + 30, 8, 7, '#6b3d1e');
    px(k.x + k.w - 16, k.y + 20, 4, 10, '#2f9e5b');
    px(k.x + k.w - 12, k.y + 17, 4, 13, '#3dff9a');
    px(k.x + k.w - 8, k.y + 22, 4, 8, '#2f9e5b');
    // küçük para itme makinesi (atari)
    const mx = k.x + 22;
    const my = k.y + 44;
    px(mx, my, 32, 34, '#1a1d33');
    px(mx + 2, my + 2, 28, 18, '#05060b');
    px(mx + 3, my + 3, 26, 1, '#3df5ff');
    const it = Math.round(Math.sin(t * 2.2) * 3);
    px(mx + 4, my + 8 + it, 24, 3, '#2a3360');
    for (let i = 0; i < 7; i++) px(mx + 4 + i * 3.5, my + 14 + ((i * 7) % 3), 2, 2, '#ffcf5a');
    px(mx + 2, my + 22, 28, 2, '#ffcf5a');
    px(mx + 12, my + 27, 8, 4, '#b04dff');
  }
  function masaCiz(no, m, a, t) {
    const oda = ODALAR[m.oda];
    const d = a.durum || 'bekliyor';
    const { cx, cy } = m;
    // sandalye
    px(cx - 5, cy + 5, 10, 5, '#1b1f38');
    // masa
    px(cx - 12, cy - 9, 24, 7, '#2a2f4d');
    px(cx - 12, cy - 2, 24, 2, '#1a1e36');
    // ekran
    px(cx - 6, cy - 17, 12, 8, '#0a0b14');
    let ekran = '#111427';
    if (d === 'calisiyor') ekran = Math.floor(t * 6 + m.faz) % 3 ? oda.renk : '#ffffff';
    else if (d === 'inceleniyor') ekran = '#ffcf5a';
    else if (d === 'takildi') ekran = Math.floor(t * 3) % 2 ? '#ff4d6d' : '#5a1020';
    px(cx - 5, cy - 16, 10, 6, ekran);
    if (d === 'calisiyor') {
      g.globalAlpha = 0.5;
      for (let i = 0; i < 3; i++) px(cx - 4, cy - 15 + i * 2, 2 + ((Math.floor(t * 8 + i + m.faz) * 3) % 7), 1, '#05060b');
      g.globalAlpha = 1;
    }
    px(cx - 1, cy - 10, 2, 1, '#0a0b14');
    // masa numarası
    rakamCiz(no, cx - 4, cy - 8, oda.renk);
    // karakter (arkadan)
    const egik = d === 'dinleniyor' ? 1 : 0;
    const zipla = d === 'calisiyor' ? 0 : Math.round(Math.sin(t * 1.5 + m.faz) * 0.4);
    px(cx - 4, cy + 1 + zipla, 8, 6, oda.renk); // gövde
    px(cx - 3 + egik, cy - 4 + zipla + egik, 6, 5, m.sac); // baş (arkadan saç)
    px(cx - 4 + egik, cy - 2 + zipla + egik, 1, 2, m.ten); // kulak
    px(cx + 3 + egik, cy - 2 + zipla + egik, 1, 2, m.ten);
    if (d === 'calisiyor') {
      const k = Math.floor(t * 10 + m.faz) % 2;
      px(cx - 6, cy + 1 - k, 2, 3, m.ten);
      px(cx + 4, cy + k, 2, 3, m.ten);
    } else if (d === 'bekliyor') {
      px(cx + 4, cy + 1, 3, 3, '#e9e3d6');
      px(cx + 7, cy + 2, 1, 1, '#e9e3d6');
    }
    // durum balonu
    const bx = cx + 6;
    const by = cy - 27 + Math.round(Math.sin(t * 2 + m.faz));
    const balon = (renk) => {
      px(bx, by, 11, 8, '#e6e9ff');
      px(bx + 1, by + 8, 2, 2, '#e6e9ff');
      px(bx + 1, by + 1, 9, 6, renk);
    };
    if (d === 'calisiyor') {
      balon('#e6e9ff');
      const n = Math.floor(t * 3 + m.faz) % 4;
      for (let i = 0; i < n; i++) px(bx + 2 + i * 3, by + 4, 2, 2, '#07080f');
    } else if (d === 'inceleniyor') {
      balon('#e6e9ff');
      px(bx + 3, by + 2, 3, 3, '#c79600');
      px(bx + 4, by + 3, 1, 1, '#e6e9ff');
      px(bx + 6, by + 5, 2, 1, '#07080f');
    } else if (d === 'bekliyor') {
      balon('#e6e9ff');
      px(bx + 3, by + 3, 4, 3, '#6b3d1e');
      px(bx + 7, by + 4, 1, 1, '#6b3d1e');
      if (Math.floor(t * 2 + m.faz) % 2) px(bx + 4, by + 1, 1, 1, '#8b93c0');
      else px(bx + 5, by + 1, 1, 1, '#8b93c0');
    } else if (d === 'takildi') {
      if (Math.floor(t * 3) % 2) {
        balon('#ff4d6d');
        px(bx + 5, by + 2, 1, 3, '#ffffff');
        px(bx + 5, by + 6, 1, 1, '#ffffff');
      }
    } else if (d === 'dinleniyor') {
      const z = Math.floor(t * 1.5 + m.faz) % 3;
      g.fillStyle = '#5b8cff';
      for (let i = 0; i <= z; i++) {
        const zx = bx + i * 4;
        const zy = by + 4 - i * 3;
        px(zx, zy, 3, 1, '#5b8cff');
        px(zx + 1, zy + 1, 1, 1, '#5b8cff');
        px(zx, zy + 2, 3, 1, '#5b8cff');
      }
    }
    if (durum.secili === no) {
      g.strokeStyle = '#ffffff';
      g.globalAlpha = 0.8;
      g.strokeRect(cx - 14.5, cy - 30.5, 29, 42);
      g.globalAlpha = 1;
    }
  }
  function zarfCiz(z, simdi) {
    const k = Math.min(1, (simdi - z.bas) / 1300);
    const a = durum.masalar.get(z.kimden);
    const b = durum.masalar.get(z.kime);
    if (!a || !b) return k >= 1;
    const x = a.cx + (b.cx - a.cx) * k;
    const y = a.cy - 14 + (b.cy - a.cy) * k - Math.sin(k * Math.PI) * 26;
    px(x - 4, y - 3, 8, 6, '#ffffff');
    px(x - 3, y - 2, 1, 1, '#c7cbea');
    px(x - 2, y - 1, 1, 1, '#c7cbea');
    px(x - 1, y, 2, 1, '#c7cbea');
    px(x + 1, y - 1, 1, 1, '#c7cbea');
    px(x + 2, y - 2, 1, 1, '#c7cbea');
    return k >= 1;
  }
  function ciz(simdiMs) {
    const t = simdiMs / 1000;
    px(0, 0, 400, 300, '#05060b');
    for (const oda of Object.values(ODALAR)) odaCiz(oda);
    kafeCiz(t);
    for (const [no, m] of durum.masalar) masaCiz(no, m, durum.ajanlar.get(no) || {}, t);
    durum.zarflar = durum.zarflar.filter((z) => !zarfCiz(z, simdiMs));
    requestAnimationFrame(ciz);
  }

  // ---------- tıklama ----------
  tuval.addEventListener('click', (e) => {
    const r = tuval.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 400;
    const y = ((e.clientY - r.top) / r.height) * 300;
    let enYakin = null;
    let enAz = 1e9;
    for (const [no, m] of durum.masalar) {
      const d = Math.hypot(x - m.cx, (y - (m.cy - 8)) * 0.8);
      if (d < enAz) {
        enAz = d;
        enYakin = no;
      }
    }
    if (enYakin && enAz < 22) panelAc(enYakin);
  });

  // ---------- panel ----------
  async function panelAc(no) {
    durum.secili = no;
    const a = durum.ajanlar.get(no) || {};
    $('ajan-panel').hidden = false;
    $('pa-ad').textContent = `Ajan ${no} — ${a.ad || ''}`;
    $('pa-oda').textContent = ODALAR[a.oda]?.ad || '';
    $('pa-durum').textContent = DURUM_ADI[a.durum] || a.durum || 'bekliyor';
    $('pa-gorev').textContent = durum.gorevler.get(no) || '';
    $('pa-is').textContent = a.is ? (typeof a.is === 'string' ? a.is : `${a.is.id || ''} ${a.is.baslik || ''}`) : 'Şu an işi yok.';
    const liste = $('pa-teslimler');
    liste.textContent = '';
    const teslimler = Array.isArray(a.sonTeslimler) ? a.sonTeslimler.slice(0, 5) : [];
    if (!teslimler.length) liste.appendChild(el('li', null, 'Henüz teslim yok.'));
    for (const s of teslimler) liste.appendChild(el('li', null, `${saat(s.zaman)} · ${s.durum || ''} · ${s.is && s.is.baslik ? s.is.baslik : s.is || ''} — ${s.ozet || ''}`));
    const dinleniyor = (durum.kontrol?.dinlenenAjanlar || []).includes(no);
    $('pa-dinlen').textContent = dinleniyor ? 'Uyandır' : 'Dinlendir';
    $('pa-ogrendikleri').textContent = '…';
    try {
      const y = await fetch(`/api/ajan/${no}`);
      const j = await y.json();
      if (durum.secili === no) {
        $('pa-ogrendikleri').textContent = j.ogrendiklerim || 'Henüz bir şey öğrenmedi.';
        const r = Array.isArray(j.raporlar) && j.raporlar[0];
        $('pa-rapor').textContent = r ? `${r.ad}\n\n${r.icerik}` : 'Henüz raporu yok.';
      }
    } catch {
      $('pa-ogrendikleri').textContent = 'Okunamadı.';
      $('pa-rapor').textContent = 'Okunamadı.';
    }
  }
  $('panel-kapat').addEventListener('click', () => {
    $('ajan-panel').hidden = true;
    durum.secili = null;
  });
  $('pa-not-gonder').addEventListener('click', async () => {
    const not = $('pa-not').value.trim();
    if (!not || !durum.secili) return;
    if (await komutGonder('ajana_not', { ajan: durum.secili, not })) $('pa-not').value = '';
  });
  $('pa-dinlen').addEventListener('click', () => {
    if (!durum.secili) return;
    const dinleniyor = (durum.kontrol?.dinlenenAjanlar || []).includes(durum.secili);
    komutGonder(dinleniyor ? 'ajan_uyandir' : 'ajan_dinlendir', { ajan: durum.secili });
  });

  // ---------- sekmeler ----------
  document.querySelectorAll('.sekme').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('.sekme').forEach((x) => x.classList.toggle('etkin', x === b));
      document.querySelectorAll('.pano').forEach((p) => p.classList.toggle('etkin', p.id === `p-${b.dataset.sekme}`));
      if (['sorular', 'denge', 'kararlar'].includes(b.dataset.sekme)) belgeleriYenile();
    }),
  );

  // ---------- kontrol sekmesi ----------
  document.querySelectorAll('[data-komut]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.komut;
      if (k === 'dur' && !confirm('Stüdyo tamamen durdurulsun mu? Süren işler güvenli noktada bırakılır. Yeniden başlatmak için bekçiyi açman gerekir.')) return;
      komutGonder(k, {});
    }),
  );
  $('k-gonderim').addEventListener('change', (e) => komutGonder('otomatik_gonderim', { acik: e.target.checked }));
  $('k-esz').addEventListener('input', (e) => ($('k-esz-deger').textContent = e.target.value));
  $('k-esz').addEventListener('change', (e) => komutGonder('es_zamanli_ajan', { deger: Number(e.target.value) }));
  $('k-fikir-gonder').addEventListener('click', async () => {
    const metin = $('k-fikir').value.trim();
    if (metin && (await komutGonder('yeni_fikir', { metin }))) $('k-fikir').value = '';
  });
  const kaydiricilar = $('oda-kaydiricilar');
  for (const [anahtar, oda] of Object.entries(ODALAR)) {
    const satir = el('label', 'oda-satir');
    const ad = el('span', null, oda.ad);
    ad.style.color = oda.renk;
    const giris = document.createElement('input');
    giris.type = 'range';
    giris.min = '1';
    giris.max = '5';
    giris.step = '1';
    giris.value = '3';
    giris.dataset.oda = anahtar;
    const deger = el('b', null, '3');
    giris.addEventListener('input', () => (deger.textContent = giris.value));
    giris.addEventListener('change', () => komutGonder('oda_onceligi', { oda: anahtar, deger: Number(giris.value) }));
    satir.append(ad, giris, deger);
    kaydiricilar.appendChild(satir);
  }

  // ---------- veri ----------
  function ustSeritGuncelle(v) {
    const d = v.durum || {};
    $('o-dongu').textContent = d.dongu ?? '–';
    $('o-surum').textContent = d.oyunSurumu ?? '–';
    const kt = d.kilometreTasi || '–';
    const yuzde = d.ilerleme && kt in d.ilerleme ? d.ilerleme[kt] : 0;
    $('o-kt').textContent = `${kt} · %${yuzde}`;
    $('o-kt-cubuk').style.width = `${Math.max(0, Math.min(100, yuzde))}%`;
    const st = d.sonTest;
    const test = $('o-test');
    test.textContent = st ? `${st.gecen} geçti / ${st.kalan} kaldı` : '–';
    test.className = st ? (st.kalan ? 'kotu' : 'iyi') : '';
    const sd = d.sonDerleme;
    const der = $('o-derleme');
    der.textContent = sd ? (sd.durum === 'basarili' ? 'başarılı' : sd.durum) : '–';
    der.className = sd ? (sd.durum === 'basarili' ? 'iyi' : 'kotu') : '';
    const k = v.kontrol || {};
    const st2 = $('o-studyo');
    const adlar = { calis: 'çalışıyor', duraklat: 'duraklatıldı', dur: 'durduruldu' };
    const studyoAdlari = { calisiyor: 'çalışıyor', beklemede: 'bekçi bekleniyor', durdu: 'durdu' };
    let studyo = adlar[k.durum] || k.durum || '–';
    if (k.durum !== 'duraklat' && k.durum !== 'dur' && d.studyo) studyo = studyoAdlari[d.studyo] || d.studyo;
    st2.textContent = durum.baglanti ? studyo : 'bağlantı yok';
    st2.className = !durum.baglanti || k.durum === 'dur' ? 'kotu' : k.durum === 'duraklat' || d.studyo === 'beklemede' ? 'uyari' : 'iyi';
    const b = v.bekci || {};
    const bAd = { calisiyor: 'çalışıyor', ara: 'ara veriyor', sinir_bekleniyor: 'sınır bekleniyor', durduruldu: 'durduruldu', duraklatildi: 'duraklatıldı', yanit_yok: 'yanıt yok', bilinmiyor: 'başlatılmadı' };
    let bMetin = bAd[b.durum] || b.durum || '–';
    if (b.durum === 'sinir_bekleniyor' && b.sonrakiDeneme) bMetin += ` (${saat(b.sonrakiDeneme)})`;
    const bk = $('o-bekci');
    bk.textContent = bMetin;
    bk.className = b.durum === 'calisiyor' ? 'iyi' : ['sinir_bekleniyor', 'ara', 'duraklatildi'].includes(b.durum) ? 'uyari' : 'kotu';
    if (b.durum === 'ara' && b.sonrakiDeneme) bk.textContent += ` (${saat(b.sonrakiDeneme)})`;
    const canli = $('o-canli');
    canli.textContent = '';
    if (d.canliAdres) {
      const a = el('a', null, 'aç');
      a.href = d.canliAdres;
      a.target = '_blank';
      a.rel = 'noopener';
      canli.appendChild(a);
    } else canli.textContent = 'henüz yok';
    // kontrol sekmesi girişleri (odakta değilse)
    if (document.activeElement !== $('k-gonderim')) $('k-gonderim').checked = k.otomatikGonderim !== false;
    if (document.activeElement !== $('k-esz') && k.esZamanliAjan) {
      $('k-esz').value = k.esZamanliAjan;
      $('k-esz-deger').textContent = k.esZamanliAjan;
    }
    if (k.odaOnceligi)
      document.querySelectorAll('#oda-kaydiricilar input').forEach((i) => {
        if (document.activeElement !== i && k.odaOnceligi[i.dataset.oda]) {
          i.value = k.odaOnceligi[i.dataset.oda];
          i.nextSibling.textContent = i.value;
        }
      });
  }

  function gunlukGuncelle(satirlar) {
    const kutu = $('gunluk');
    const enAltta = kutu.scrollTop + kutu.clientHeight >= kutu.scrollHeight - 8;
    const anahtar = (s) => `${s.zaman}|${s.ajan}|${s.mesaj}`;
    let yeniBasi = 0;
    if (durum.sonGunlukAnahtar) {
      const i = satirlar.findIndex((s) => anahtar(s) === durum.sonGunlukAnahtar);
      yeniBasi = i >= 0 ? i + 1 : 0;
    }
    const yeniler = satirlar.slice(yeniBasi);
    if (satirlar.length) durum.sonGunlukAnahtar = anahtar(satirlar[satirlar.length - 1]);
    if (!durum.ilkYukleme)
      for (const s of yeniler)
        if (s.tur === 'devir' && s.ajan && s.kime) durum.zarflar.push({ kimden: String(s.ajan).padStart(2, '0'), kime: String(s.kime).padStart(2, '0'), bas: performance.now() });
    if (durum.ilkYukleme || yeniler.length) {
      kutu.textContent = '';
      for (const s of satirlar.slice(-80)) {
        const d = el('div', s.tur || '');
        d.append(el('span', 'z', saat(s.zaman) + ' '), el('span', 'a', s.ajan ? `[${s.ajan}] ` : ''), document.createTextNode(s.mesaj || ''));
        kutu.appendChild(d);
      }
      if (enAltta || durum.ilkYukleme) kutu.scrollTop = kutu.scrollHeight;
    }
  }

  function islerGuncelle(isler) {
    const kovalar = { bekliyor: $('is-bekliyor'), suruyor: $('is-suruyor'), bitti: $('is-bitti') };
    for (const k of Object.values(kovalar)) k.textContent = '';
    const liste = Array.isArray(isler?.isler) ? isler.isler : [];
    for (const is of liste) {
      const kova = is.durum === 'bitti' ? 'bitti' : ['suruyor', 'inceleniyor', 'takildi'].includes(is.durum) ? 'suruyor' : 'bekliyor';
      const kart = el('div', `is ${is.durum || ''}`);
      const ust = el('div', 'ust-satir');
      ust.append(el('span', null, `${is.id || ''} · ${is.kilometreTasi || ''}`), el('span', null, `Ajan ${is.ajan || '?'} · ${is.durum || ''}`));
      kart.append(ust, el('div', 'baslik', is.baslik || ''));
      if (is.bittiOlcutu) kart.appendChild(el('div', 'olcut', is.bittiOlcutu));
      kovalar[kova].appendChild(kart);
    }
    for (const k of Object.values(kovalar)) if (!k.children.length) k.appendChild(el('div', 'bos', 'Boş'));
  }

  function hatalarGuncelle(h) {
    const kutu = $('hata-listesi');
    kutu.textContent = '';
    const liste = Array.isArray(h?.hatalar) ? h.hatalar : [];
    if (!liste.length) kutu.appendChild(el('div', 'bos', 'Kayıtlı hata yok.'));
    for (const x of liste) {
      const o = el('div', 'liste-ogesi');
      o.append(el('h4', null, `${x.id || ''} ${x.baslik || ''}`), el('div', 'durum', `${x.durum || ''} · Ajan ${x.sahibi || x.ajan || '?'}`));
      if (x.adimlar) o.appendChild(el('pre', 'belge', Array.isArray(x.adimlar) ? x.adimlar.join('\n') : x.adimlar));
      kutu.appendChild(o);
    }
  }

  async function belgeleriYenile() {
    try {
      const y = await fetch('/api/belgeler');
      const b = await y.json();
      $('kararlar').textContent = b.kararlar || 'Henüz karar yok.';
      const sl = $('soru-listesi');
      sl.textContent = '';
      const sorular = Array.isArray(b.sorular) ? b.sorular : [];
      if (!sorular.length) sl.appendChild(el('div', 'bos', 'Sana sorulmuş bir soru yok.'));
      for (const s of sorular) {
        const o = el('div', 'liste-ogesi');
        o.append(el('h4', null, s.baslik), el('pre', 'belge', s.metin));
        if (s.durum === 'bekliyor') {
          const t = document.createElement('textarea');
          t.rows = 2;
          t.placeholder = 'Cevabını yaz';
          const d = el('button', null, 'Cevapla');
          d.addEventListener('click', async () => {
            const cevap = t.value.trim();
            if (cevap && (await komutGonder('soru_cevabi', { soru: s.id, cevap }))) t.value = '';
          });
          o.append(t, d);
        }
        sl.appendChild(o);
      }
      const bekleyen = sorular.filter((s) => s.durum === 'bekliyor').length;
      const rozet = $('soru-rozet');
      rozet.hidden = !bekleyen;
      rozet.textContent = bekleyen;
      const dl = $('denge-listesi');
      dl.textContent = '';
      const raporlar = Array.isArray(b.denge) ? b.denge : [];
      if (!raporlar.length) dl.appendChild(el('div', 'bos', 'Henüz denge raporu yok.'));
      for (const r of raporlar) {
        const o = el('div', 'liste-ogesi');
        o.append(el('h4', null, r.ad), el('pre', 'belge', r.icerik));
        dl.appendChild(o);
      }
    } catch {
      /* sunucu kapalı olabilir */
    }
  }

  async function yenile() {
    try {
      const y = await fetch('/api/durum', { cache: 'no-store' });
      const v = await y.json();
      durum.baglanti = true;
      durum.kontrol = v.kontrol;
      const ajanlar = Array.isArray(v.ajanlar) ? v.ajanlar : [];
      const dinlenen = new Set(v.kontrol?.dinlenenAjanlar || []);
      const yerlesimGerekli = ajanlar.length !== durum.ajanlar.size;
      for (const a of ajanlar) durum.ajanlar.set(a.no, { ...a, durum: dinlenen.has(a.no) && a.durum !== 'calisiyor' ? 'dinleniyor' : a.durum });
      if (yerlesimGerekli) yerlesimKur(ajanlar);
      ustSeritGuncelle(v);
      gunlukGuncelle(Array.isArray(v.gunluk) ? v.gunluk : []);
      islerGuncelle(v.isler);
      hatalarGuncelle(v.hatalar);
      if (durum.secili && !$('ajan-panel').hidden) {
        const a = durum.ajanlar.get(durum.secili);
        if (a) $('pa-durum').textContent = DURUM_ADI[a.durum] || a.durum;
      }
      durum.ilkYukleme = false;
    } catch {
      durum.baglanti = false;
      $('o-studyo').textContent = 'bağlantı yok';
      $('o-studyo').className = 'kotu';
    }
  }

  fetch('ajan-listesi.json')
    .then((y) => y.json())
    .then((l) => l.forEach((a) => durum.gorevler.set(a.no, a.gorev)))
    .catch(() => {});
  yenile();
  belgeleriYenile();
  setInterval(yenile, 2000);
  setInterval(belgeleriYenile, 15000);
  requestAnimationFrame(ciz);
})();
