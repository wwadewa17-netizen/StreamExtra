'use strict';
/* =====================================================================
   تنبيه المتابعة (v5.8) — يظهر داخل البث نفسه (يُرسم على الكانفس) عندما يتابع شخص قناتك.
   - 3 باقات: بطاقة زجاجية، شريط نيون، و«من الصفر» (تصمّم التنبيه بالكامل: خلفية، إطار، أيقونة، نصوص، صوت).
   - الأسماء: خط للأسماء العربية وخط للأسماء الإنجليزية (يُختار تلقائياً حسب لغة اسم المتابع). بلا أي زخرفة للاسم.
   - الصوت: 7 نغمات جاهزة + رفع صوتك الخاص (mp3/wav/ogg). الصوت الحقيقي يصل للبث.
   - التجربة: «تجربة» تظهر عندك فقط، و«تجربة على البث» يراها المشاهدون (لاختبار الظهور الفعلي).
   - الأحداث الحقيقية تأتي من kpanel.js عبر SEAlerts.fire(اسم).
   - قريباً: استوديو التعديل والمونتاج على التنبيه (قسم معاينة غير مفعّل).
   لحذفه بالكامل: احذف هذا الملف وسطر <script src="alerts.js"> واستدعاء SEAlerts في app.js و kpanel.js.
   ===================================================================== */
(() => {
  const KEY = 'se_alerts_v1';
  const W = 1280, H = 720;
  const L = (ar, en) => (typeof lang !== 'undefined' && lang === 'en') ? en : ar;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ARB = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const clone = o => JSON.parse(JSON.stringify(o));
  const isLive = () => { try { return typeof live !== 'undefined' && !!live; } catch (e) { return false; } };
  const say = m => { try { if (typeof toast === 'function') toast(m, 4500); } catch (e) {} };

  /* ---------------------------------------------------------------
     الخطوط  (ar:1 = عربي)
     --------------------------------------------------------------- */
  const FONTS = [
    { f: 'Cairo', ar: 1, w: '400;700;900', l: 'Cairo', g: 'ar' },
    { f: 'Tajawal', ar: 1, w: '400;700;900', l: 'Tajawal', g: 'ar' },
    { f: 'Almarai', ar: 1, w: '400;700;800', l: 'Almarai', g: 'ar' },
    { f: 'Lalezar', ar: 1, l: 'Lalezar', g: 'ar' },
    { f: 'Reem Kufi', ar: 1, w: '400;700', l: 'Reem Kufi', g: 'ar' },
    { f: 'Aref Ruqaa', ar: 1, w: '400;700', l: 'Aref Ruqaa', g: 'ar' },
    { f: 'Amiri', ar: 1, w: '400;700', l: 'Amiri', g: 'ar' },
    { f: 'Katibeh', ar: 1, l: 'Katibeh', g: 'ar' },
    { f: 'Lateef', ar: 1, l: 'Lateef', g: 'ar' },
    { f: 'El Messiri', ar: 1, w: '400;700', l: 'El Messiri', g: 'ar' },
    { f: 'Changa', ar: 1, w: '400;700;800', l: 'Changa', g: 'ar' },
    { f: 'Rakkas', ar: 1, l: 'Rakkas', g: 'ar' },
    { f: 'Harmattan', ar: 1, w: '400;700', l: 'Harmattan', g: 'ar' },
    { f: 'Markazi Text', ar: 1, w: '400;700', l: 'Markazi Text', g: 'ar' },
    { f: 'Jomhuria', ar: 1, l: 'Jomhuria', g: 'ar' },
    { f: 'Marhey', ar: 1, w: '400;700', l: 'Marhey', g: 'ar' },
    { f: 'Mirza', ar: 1, w: '400;700', l: 'Mirza', g: 'ar' },
    { f: 'Vibes', ar: 1, l: 'Vibes', g: 'ar' },
    { f: 'Blaka', ar: 1, l: 'Blaka', g: 'ar' },
    { f: 'Lemonada', ar: 1, w: '400;700', l: 'Lemonada', g: 'ar' },
    { f: 'Noto Kufi Arabic', ar: 1, w: '400;700;900', l: 'Noto Kufi', g: 'ar' },
    { f: 'Noto Naskh Arabic', ar: 1, w: '400;700', l: 'Noto Naskh', g: 'ar' },
    { f: 'Scheherazade New', ar: 1, w: '400;700', l: 'Scheherazade', g: 'ar' },
    { f: 'Bebas Neue', l: 'Bebas Neue', g: 'en' },
    { f: 'Lobster', l: 'Lobster', g: 'en' },
    { f: 'Pacifico', l: 'Pacifico', g: 'en' },
    { f: 'Dancing Script', w: '400;700', l: 'Dancing Script', g: 'en' },
    { f: 'Great Vibes', l: 'Great Vibes', g: 'en' },
    { f: 'Satisfy', l: 'Satisfy', g: 'en' },
    { f: 'Permanent Marker', l: 'Permanent Marker', g: 'en' },
    { f: 'Bangers', l: 'Bangers', g: 'en' },
    { f: 'Orbitron', w: '400;700;900', l: 'Orbitron', g: 'en' },
    { f: 'Audiowide', l: 'Audiowide', g: 'en' },
    { f: 'Righteous', l: 'Righteous', g: 'en' },
    { f: 'Russo One', l: 'Russo One', g: 'en' },
    { f: 'Bungee', l: 'Bungee', g: 'en' },
    { f: 'Monoton', l: 'Monoton', g: 'en' },
    { f: 'Cinzel', w: '400;700;900', l: 'Cinzel', g: 'en' },
    { f: 'Creepster', l: 'Creepster', g: 'en' },
    { f: 'Press Start 2P', l: 'Press Start 2P', g: 'en' },
    { f: 'Fredoka', w: '400;600;700', l: 'Fredoka', g: 'en' },
    { f: 'Poppins', w: '400;600;700;800', l: 'Poppins', g: 'en' },
    { f: 'Montserrat', w: '400;600;700;800', l: 'Montserrat', g: 'en' },
    { f: 'Oswald', w: '400;600;700', l: 'Oswald', g: 'en' },
    { f: 'Segoe UI', l: 'Segoe UI', g: 'sys', sys: 1 },
    { f: 'Tahoma', l: 'Tahoma', g: 'sys', sys: 1 },
    { f: 'Arial', l: 'Arial', g: 'sys', sys: 1 },
    { f: 'Impact', l: 'Impact', g: 'sys', sys: 1 },
    { f: 'Traditional Arabic', ar: 1, l: 'Traditional Arabic', g: 'sys', sys: 1 },
    { f: 'Sakkal Majalla', ar: 1, l: 'Sakkal Majalla', g: 'sys', sys: 1 },
    { f: 'Arabic Typesetting', ar: 1, l: 'Arabic Typesetting', g: 'sys', sys: 1 },
    { f: 'Andalus', ar: 1, l: 'Andalus', g: 'sys', sys: 1 }
  ];
  const FMAP = {}; FONTS.forEach(o => { FMAP[o.f] = o; });
  const fontReq = {};
  function loadFont(fam) {
    const o = FMAP[fam]; if (!o || o.sys || fontReq[fam]) return;
    fontReq[fam] = true;
    const mk = withW => {
      const lk = document.createElement('link'); lk.rel = 'stylesheet';
      lk.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(o.f).replace(/%20/g, '+') + (withW && o.w ? ':wght@' + o.w : '') + '&display=swap';
      lk.onerror = () => { if (withW && o.w) { lk.remove(); mk(false); } };
      lk.onload = () => { try { document.fonts.load('700 40px "' + o.f + '"').catch(() => {}); document.fonts.load('400 40px "' + o.f + '"').catch(() => {}); } catch (e) {} };
      document.head.appendChild(lk);
    };
    try { mk(true); } catch (e) {}
  }
  const fontCss = (fam, sz, bold) => (bold ? '800 ' : '600 ') + Math.round(sz) + 'px "' + fam + '", "Segoe UI", Tahoma, Arial, sans-serif';

  /* ---------------------------------------------------------------
     الإعدادات
     --------------------------------------------------------------- */
  const CDEF = {
    w: 600, h: 170, r: 30, fillType: 'grad', fill1: '#0b0d12', fill2: '#1b2a3d', ang: 135, op: 92,
    fit: 'cover', dim: 35,
    bw: 3, bc1: '#53fc18', bc2: '#00c2ff', bGrad: true,
    glow: true, glowC: '#53fc18', glowB: 32, shine: true, sparkle: false,
    icon: 'emoji', emoji: '❤', iconSize: 78, iconX: -235, iconY: 0, iconBg: true, iconPulse: true,
    t1: { on: true, x: 40, y: -40, size: 30, color: '#ffffff', bold: true, stroke: 0, strokeC: '#000000' },
    t2: { on: true, x: 40, y: 18, size: 62, color: '#53fc18', bold: false, stroke: 0, strokeC: '#000000' },
    t3: { on: false, txt: '', font: 'Cairo', x: 40, y: 62, size: 22, color: '#cbd5e1', bold: false, stroke: 0, strokeC: '#000000' }
  };
  /* بدايات جاهزة للباقة 3 (تعديل فوقها كما تشاء، أو ابدأ «فارغ») */
  const PRESETS = {
    blank: { fillType: 'none', bw: 0, glow: false, shine: false, sparkle: false, icon: 'none', t1: { x: 0, y: -40 }, t2: { x: 0, y: 18 }, t3: { x: 0, y: 62 }, w: 600, h: 170 },
    glass: {},
    neon: { w: 620, h: 130, r: 100, fillType: 'solid', fill1: '#06070d', op: 85, bw: 4, bc1: '#ff2bd6', bc2: '#00e5ff', glowC: '#ff2bd6', glowB: 46, icon: 'none', shine: true, sparkle: true, t1: { x: 0, y: -34, size: 24, color: '#ffffff' }, t2: { x: 0, y: 12, size: 54, color: '#00e5ff' } },
    clean: { w: 560, h: 150, r: 22, fillType: 'solid', fill1: '#ffffff', op: 100, bw: 0, glow: true, glowC: '#000000', glowB: 30, shine: false, icon: 'emoji', emoji: '👋', iconBg: true, iconX: -215, iconSize: 72, t1: { x: 40, y: -36, size: 26, color: '#334155' }, t2: { x: 40, y: 16, size: 54, color: '#0f172a' } }
  };
  const DEF = {
    on: true, tpl: 1,
    x: 640, y: 120, scale: 100,
    welcome: 'شكراً على المتابعة ❤',
    wFont: 'Cairo', nFontAr: 'Lalezar', nFontEn: 'Bebas Neue',
    wSize: 34, nSize: 64, wBold: true, nBold: false,
    wColor: '#ffffff', nColor: '#53fc18', accent: '#53fc18', accent2: '#00c2ff', bg: '#0b0d12', bgA: 82,
    glow: true, sparkle: true, shine: true,
    anim: 'drop', dur: 7,
    snd: true, sndT: 'chime1', sndName: '', vol: 70, hear: true,
    c: clone(CDEF)
  };
  const deep = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) { if (!a[k] || typeof a[k] !== 'object') a[k] = {}; deep(a[k], b[k]); } else a[k] = b[k]; } return a; };
  let cfg = clone(DEF);
  try {
    const j = JSON.parse(LS.get(KEY, 'null'));
    if (j && typeof j === 'object') {
      /* ترحيل إعدادات الإصدار 5.7: حذف الزخرفة وفصل خط الاسم لعربي/إنجليزي */
      if (j.nFont) { if (FMAP[j.nFont] && FMAP[j.nFont].ar) j.nFontAr = j.nFontAr || j.nFont; else if (FMAP[j.nFont]) j.nFontEn = j.nFontEn || j.nFont; }
      delete j.nFont; delete j.nameFmt; delete j.nameTf;
      if (typeof j.sndT === 'number' || /^[123]$/.test(String(j.sndT))) j.sndT = 'chime' + j.sndT;
      deep(cfg, j);
    }
  } catch (e) {}
  if (!FMAP[cfg.nFontAr]) cfg.nFontAr = DEF.nFontAr;
  if (!FMAP[cfg.nFontEn]) cfg.nFontEn = DEF.nFontEn;
  let _sv; const save = () => { clearTimeout(_sv); _sv = setTimeout(() => { try { LS.set(KEY, JSON.stringify(cfg)); } catch (e) {} }, 250); };
  let layoutCache = null;
  const touch = () => { layoutCache = null; save(); };
  [cfg.wFont, cfg.nFontAr, cfg.nFontEn, cfg.c.t3.font].forEach(loadFont);

  const getP = k => k.split('.').reduce((o, p) => (o == null ? o : o[p]), cfg);
  const setP = (k, v) => { const ps = k.split('.'), last = ps.pop(); const o = ps.reduce((a, p) => a[p], cfg); o[last] = v; touch(); };
  const nameFont = nm => ARB.test(nm) ? cfg.nFontAr : cfg.nFontEn;

  /* ---------------------------------------------------------------
     صور وصوت المستخدم (IndexedDB من app.js)
     --------------------------------------------------------------- */
  const hasDb = () => typeof idbPut === 'function' && typeof idbGet === 'function';
  const imgs = {};            // bg / icon -> HTMLImageElement
  function loadImg(slot) {
    if (!hasDb()) return Promise.resolve();
    return idbGet('alimg_' + slot).then(b => {
      if (!b) { imgs[slot] = null; return; }
      const im = new Image(); im.onload = () => { imgs[slot] = im; }; im.src = URL.createObjectURL(b);
    }).catch(() => {});
  }
  const getImg = slot => { const im = imgs[slot]; return im && im.complete && im.naturalWidth ? im : null; };
  loadImg('bg'); loadImg('icon');

  let sndBuf = null, sndCtx = null;
  async function getSndBuf(ctx) {
    if (sndBuf && sndCtx === ctx) return sndBuf;
    if (!hasDb()) return null;
    const b = await idbGet('alsnd_main'); if (!b) return null;
    const ab = await b.arrayBuffer();
    sndBuf = await ctx.decodeAudioData(ab.slice(0)); sndCtx = ctx; return sndBuf;
  }

  /* ---------------------------------------------------------------
     الرسم
     --------------------------------------------------------------- */
  const rrect = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); };
  const hex2rgba = (hx, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(hx || ''); if (!m) return 'rgba(0,0,0,' + a + ')'; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const ease = { out: p => 1 - Math.pow(1 - p, 3), back: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }, inq: p => p * p * p };
  function bounce(p) { const n1 = 7.5625, d1 = 2.75; if (p < 1 / d1) return n1 * p * p; if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + .75; if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + .9375; return n1 * (p -= 2.625 / d1) * p + .984375; }
  function heart(c, cx, cy, s) { c.beginPath(); c.moveTo(cx, cy + s * 0.9); c.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.7, cy - s * 1.15, cx, cy - s * 0.35); c.bezierCurveTo(cx + s * 0.7, cy - s * 1.15, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); c.closePath(); }
  function star4(c, cx, cy, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); }
  function fitText(c, s, x, y, maxW) {
    const w = c.measureText(s).width;
    if (w > maxW && maxW > 10) { c.save(); c.translate(x, y); c.scale(maxW / w, 1); if (c.lineWidth > 0 && c._st) c.strokeText(s, 0, 0); c.fillText(s, 0, 0); c.restore(); }
    else { if (c._st) c.strokeText(s, x, y); c.fillText(s, x, y); }
  }
  function drawImgFit(c, im, x, y, w, h, fit) {
    const k = fit === 'contain' ? Math.min(w / im.naturalWidth, h / im.naturalHeight) : Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
    c.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  const applyWelcome = raw => String(cfg.welcome || '').replace(/\{name\}/g, String(raw || ''));
  const cleanName = raw => String(raw || '').trim() || L('متابع جديد', 'New follower');

  function measure(c, name) {
    const sig = cfg.wFont + '|' + cfg.nFontAr + '|' + cfg.nFontEn + '|' + cfg.welcome + '|' + cfg.wSize + '|' + cfg.nSize + '|' + cfg.wBold + '|' + cfg.nBold + '|' + cfg.c.t3.txt;
    if (layoutCache && layoutCache.name === name && layoutCache.sig === sig) return layoutCache;
    const wt = applyWelcome(name), nt = cleanName(name), nf = nameFont(nt);
    const ws = clamp(+cfg.wSize || 30, 12, 90), ns = clamp(+cfg.nSize || 58, 16, 150);
    c.save();
    c.font = fontCss(cfg.wFont, ws, cfg.wBold); const ww = c.measureText(wt).width;
    c.font = fontCss(nf, ns, cfg.nBold); const nw = c.measureText(nt).width;
    c.restore();
    const o = { name, generic: name === 'متابع جديد' || name === 'New follower', sig, wt, nt, nf, ws, ns, ww, nw, rtlW: ARB.test(wt), rtlN: ARB.test(nt) };
    layoutCache = o; return o;
  }

  /* الباقة 3: التنبيه المصمَّم من الصفر */
  function paintCustom(c, m, t, w, h) {
    const k = cfg.c, x0 = -w / 2, y0 = -h / 2, R = clamp(+k.r, 0, 100) / 100 * Math.min(w, h) / 2, op = clamp(+k.op, 0, 100) / 100;
    if (k.fillType !== 'none') {
      c.save();
      if (k.glow) { c.shadowColor = hex2rgba(k.glowC, 0.6); c.shadowBlur = clamp(+k.glowB, 0, 90); }
      rrect(c, x0, y0, w, h, R);
      if (k.fillType === 'grad') {
        const a = (+k.ang || 0) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), Ln = Math.abs(w * dx) + Math.abs(h * dy);
        const g = c.createLinearGradient(-dx * Ln / 2, -dy * Ln / 2, dx * Ln / 2, dy * Ln / 2); g.addColorStop(0, hex2rgba(k.fill1, op)); g.addColorStop(1, hex2rgba(k.fill2, op)); c.fillStyle = g;
      } else c.fillStyle = hex2rgba(k.fill1, op);
      c.fill(); c.restore();
      if (k.fillType === 'image') {
        const im = getImg('bg');
        if (im) { c.save(); rrect(c, x0, y0, w, h, R); c.clip(); c.globalAlpha *= op; drawImgFit(c, im, x0, y0, w, h, k.fit); c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,' + clamp(+k.dim, 0, 90) / 100 + ')'; c.fillRect(x0, y0, w, h); c.restore(); }
      }
    }
    if (+k.bw > 0) {
      const b = clamp(+k.bw, 0, 20), g = c.createLinearGradient(x0, y0, x0 + w, y0 + h); g.addColorStop(0, k.bc1); g.addColorStop(1, k.bGrad ? k.bc2 : k.bc1);
      c.save(); if (k.glow) { c.shadowColor = hex2rgba(k.bc1, 0.7); c.shadowBlur = 14; }
      c.lineWidth = b; c.strokeStyle = g; rrect(c, x0 + b / 2, y0 + b / 2, w - b, h - b, Math.max(R - b / 2, 0)); c.stroke(); c.restore();
    }
    if (k.shine) { c.save(); rrect(c, x0, y0, w, h, R); c.clip(); const sp = ((t * 0.5) % 2.6) / 2.6, sx = x0 - h + sp * (w + h * 2), sg = c.createLinearGradient(sx, 0, sx + h * 0.9, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.transform(1, 0, -0.35, 1, 0, 0); c.fillRect(sx, y0, h * 0.9, h); c.restore(); }
    // الأيقونة / الصورة
    if (k.icon !== 'none') {
      const s = clamp(+k.iconSize, 20, 300), ix = +k.iconX, iy = +k.iconY, pul = k.iconPulse ? 1 + Math.sin(t * 5) * 0.06 : 1;
      c.save(); c.translate(ix, iy); c.scale(pul, pul);
      if (k.iconBg) { const g = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); g.addColorStop(0, cfg.accent); g.addColorStop(1, cfg.accent2); c.save(); if (k.glow) { c.shadowColor = hex2rgba(cfg.accent, 0.6); c.shadowBlur = 18; } c.beginPath(); c.arc(0, 0, s / 2, 0, 7); c.fillStyle = g; c.fill(); c.restore(); }
      if (k.icon === 'image') {
        const im = getImg('icon');
        if (im) { c.save(); if (k.iconBg) { c.beginPath(); c.arc(0, 0, s / 2 - 3, 0, 7); c.clip(); } drawImgFit(c, im, -s / 2, -s / 2, s, s, k.iconBg ? 'cover' : 'contain'); c.restore(); }
      } else {
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = Math.round(s * 0.55) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillStyle = '#fff'; c.shadowBlur = 0;
        c.fillText(String(k.emoji || '❤'), 0, s * 0.03);
      }
      c.restore();
    }
    // النصوص
    const maxW = Math.max(80, w - 50 - (k.icon !== 'none' ? clamp(+k.iconSize, 20, 300) + 30 : 0));
    const lay = (o, txt, fam, rtl) => {
      if (!o.on || !txt) return;
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = rtl ? 'rtl' : 'ltr';
      c.font = fontCss(fam, clamp(+o.size, 10, 160), o.bold); c.fillStyle = o.color; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 5;
      c._st = +o.stroke > 0; if (c._st) { c.lineWidth = +o.stroke * 2; c.strokeStyle = o.strokeC; c.lineJoin = 'round'; }
      fitText(c, txt, +o.x, +o.y, maxW); c._st = false; c.restore();
    };
    lay(k.t1, m.wt, cfg.wFont, m.rtlW);
    const nm = cfg.glow ? 1 : 0; // التوهج العام يطبَّق على الاسم
    c.save(); if (nm) { c.shadowColor = hex2rgba(k.t2.color, 0.5); c.shadowBlur = 16; } lay(k.t2, m.nt, m.nf, m.rtlN); c.restore();
    const t3 = String(k.t3.txt || '').replace(/\{name\}/g, m.name);
    lay(k.t3, t3, k.t3.font || cfg.wFont, ARB.test(t3));
  }

  /* يرسم التنبيه كاملاً (st: { a, k, dx, dy, t }) ويعيد المستطيل */
  function paint(c, name, st) {
    const m = measure(c, name), sc = clamp(+cfg.scale || 100, 40, 250) / 100;
    const A = st.a == null ? 1 : st.a, K = (st.k == null ? 1 : st.k) * sc;
    const ac = cfg.accent, ac2 = cfg.accent2, bgA = clamp(+cfg.bgA, 0, 100) / 100;
    const tpl = [1, 2, 3].includes(+cfg.tpl) ? +cfg.tpl : 1;
    let bw, bh;
    const pad = Math.round(m.ws * 0.9);
    if (tpl === 1) {
      bh = Math.round(m.ws * 1.25 + m.ns * 1.2 + pad * 1.5);
      const badge = bh - pad * 1.2;
      bw = Math.max(380, Math.max(m.ww, m.nw) + badge + pad * 3.2);
      m.badge = badge;
    } else if (tpl === 2) {
      bh = Math.round(m.ns * 1.55 + pad * 1.1);
      bw = Math.max(460, m.nw + pad * 5.2, m.ww + pad * 3.4);
    } else { bw = clamp(+cfg.c.w, 200, 1200); bh = clamp(+cfg.c.h, 60, 500); }
    bw = Math.min(bw, W * 0.96 / sc);
    let cx = clamp(+cfg.x, 0, W), cy = clamp(+cfg.y, 0, H);
    const hw = bw * sc / 2, hh = (bh + (tpl === 2 ? m.ws * 1.0 : 0)) * sc / 2;
    cx = clamp(cx, hw + 6, W - hw - 6); cy = clamp(cy, hh + 6, H - hh - 6);
    const box = { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2, cx, cy };
    c.save();
    c.globalAlpha *= A;
    c.translate(cx + (st.dx || 0), cy + (st.dy || 0)); c.scale(K, K);
    c.textBaseline = 'middle';
    const x0 = -bw / 2, y0 = -bh / 2 + (tpl === 2 ? m.ws * 0.45 : 0);
    const t = st.t || 0;
    if (tpl === 3) {
      paintCustom(c, m, t, bw, bh);
    } else if (tpl === 1) {
      const R = Math.round(bh * 0.28);
      c.save();
      if (cfg.glow) { c.shadowColor = hex2rgba(ac, 0.55); c.shadowBlur = 36; }
      rrect(c, x0, y0, bw, bh, R); c.fillStyle = hex2rgba(cfg.bg, bgA); c.fill();
      c.restore();
      const g = c.createLinearGradient(x0, y0, x0 + bw, y0 + bh); g.addColorStop(0, ac); g.addColorStop(1, ac2);
      c.lineWidth = 3; c.strokeStyle = g; rrect(c, x0 + 1.5, y0 + 1.5, bw - 3, bh - 3, R); c.stroke();
      if (cfg.shine) { c.save(); rrect(c, x0, y0, bw, bh, R); c.clip(); const sp = ((t * 0.55) % 2.6) / 2.6, sx = x0 - bh + sp * (bw + bh * 2); const sg = c.createLinearGradient(sx, 0, sx + bh * 0.9, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.transform(1, 0, -0.35, 1, 0, 0); c.fillRect(sx, y0, bh * 0.9, bh); c.restore(); }
      const bd = m.badge, rtl = m.rtlW || m.rtlN, bcx = rtl ? x0 + bw - pad * 0.7 - bd / 2 : x0 + pad * 0.7 + bd / 2, bcy = 0;
      const bg2 = c.createLinearGradient(bcx - bd / 2, bcy - bd / 2, bcx + bd / 2, bcy + bd / 2); bg2.addColorStop(0, ac); bg2.addColorStop(1, ac2);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .7); c.shadowBlur = 20; } c.beginPath(); c.arc(bcx, bcy, bd / 2, 0, 7); c.fillStyle = bg2; c.fill(); c.restore();
      const pul = 1 + Math.sin(t * 5) * 0.06;
      const ini = (!m.generic && m.name) ? Array.from(String(m.name).replace(/^@/, '').trim())[0] : '';
      c.save();
      c.beginPath(); c.arc(bcx, bcy, bd / 2 - 2, 0, 7); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
      if (ini) {   /* v6.7: حرف اسم الحساب داخل الدائرة (مثل صورة الحساب) + قلب صغير */
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6;
        c.font = '800 ' + Math.round(bd * 0.46) + 'px "' + m.nf + '", "Segoe UI", Tahoma, Arial, sans-serif'; c.fillStyle = '#fff';
        c.fillText(ini.toUpperCase(), bcx, bcy + bd * 0.03);
        c.shadowBlur = 0; const hs = bd * 0.11 * pul, hx = bcx + (rtl ? -1 : 1) * bd * 0.36, hy = bcy + bd * 0.36;
        c.beginPath(); c.arc(hx, hy, hs * 1.9, 0, 7); c.fillStyle = ac2; c.fill(); c.lineWidth = 2; c.strokeStyle = cfg.bg; c.stroke();
        c.fillStyle = '#fff'; heart(c, hx, hy - hs * 0.1, hs); c.fill();
      } else { c.fillStyle = '#fff'; heart(c, bcx, bcy, bd * 0.2 * pul); c.fill(); }
      c.restore();
      /* شريط الوقت السفلي */
      { const pr = clamp(st.p == null ? 0 : st.p, 0, 1), bx = x0 + bh * 0.28, bwid = bw - bh * 0.56, by = y0 + bh - 7;
        c.save(); rrect(c, x0, y0, bw, bh, R); c.clip();
        c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(bx, by, bwid, 3);
        const pg = c.createLinearGradient(bx, 0, bx + bwid, 0); pg.addColorStop(0, ac); pg.addColorStop(1, ac2);
        c.fillStyle = pg; c.fillRect(rtl ? bx + bwid * pr : bx, by, bwid * (1 - pr), 3); c.restore(); }
      const tx = rtl ? x0 + (bw - bd - pad * 1.2) / 2 + pad * 0.5 : x0 + bd + pad * 1.4 + (bw - bd - pad * 2.2) / 2;
      const tw = bw - bd - pad * 2.6;
      c.textAlign = 'center';
      const wy = -m.ns * 0.55, ny = m.ws * 0.62;
      c.direction = m.rtlW ? 'rtl' : 'ltr'; c.font = fontCss(cfg.wFont, m.ws, cfg.wBold); c.fillStyle = cfg.wColor; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 5;
      fitText(c, m.wt, tx, wy, tw);
      c.direction = m.rtlN ? 'rtl' : 'ltr'; c.font = fontCss(m.nf, m.ns, cfg.nBold); c.fillStyle = cfg.nColor;
      if (cfg.glow) { c.shadowColor = hex2rgba(cfg.nColor, .55); c.shadowBlur = 18; }
      fitText(c, m.nt, tx, ny, tw);
      c.shadowBlur = 0;
    } else {
      const R = bh / 2;
      c.save();
      if (cfg.glow) { c.shadowColor = hex2rgba(ac, .85); c.shadowBlur = 44; }
      rrect(c, x0, y0, bw, bh, R); c.fillStyle = hex2rgba(cfg.bg, Math.max(bgA, 0.35)); c.fill();
      c.restore();
      const g = c.createLinearGradient(x0, 0, x0 + bw, 0); g.addColorStop(0, ac); g.addColorStop(0.5, ac2); g.addColorStop(1, ac);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .9); c.shadowBlur = 16; } c.lineWidth = 4; c.strokeStyle = g; rrect(c, x0 + 2, y0 + 2, bw - 4, bh - 4, R); c.stroke(); c.restore();
      if (cfg.shine) { c.save(); rrect(c, x0, y0, bw, bh, R); c.clip(); const sp = ((t * 0.5) % 2.4) / 2.4, sx = x0 - 200 + sp * (bw + 400); const sg = c.createLinearGradient(sx, 0, sx + 180, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.2)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(sx, y0, 180, bh); c.restore(); }
      c.font = fontCss(cfg.wFont, m.ws * 0.82, cfg.wBold); c.direction = m.rtlW ? 'rtl' : 'ltr';
      const cw = Math.min(bw - 30, c.measureText(m.wt).width + m.ws * 1.8), ch = Math.round(m.ws * 1.3), cyy = y0 - ch * 0.15;
      const cg = c.createLinearGradient(-cw / 2, 0, cw / 2, 0); cg.addColorStop(0, ac); cg.addColorStop(1, ac2);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .6); c.shadowBlur = 16; } rrect(c, -cw / 2, cyy - ch / 2, cw, ch, ch / 2); c.fillStyle = cg; c.fill(); c.restore();
      c.textAlign = 'center'; c.fillStyle = cfg.wColor; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 4;
      fitText(c, m.wt, 0, cyy + 1, cw - m.ws * 0.9); c.shadowBlur = 0;
      c.direction = m.rtlN ? 'rtl' : 'ltr'; c.font = fontCss(m.nf, m.ns, cfg.nBold); c.fillStyle = cfg.nColor;
      if (cfg.glow) { c.shadowColor = hex2rgba(cfg.nColor, .7); c.shadowBlur = 22; }
      fitText(c, m.nt, 0, y0 + bh / 2 + m.ws * 0.12, bw - pad * 2.6); c.shadowBlur = 0;
    }
    if (tpl === 3 ? cfg.c.sparkle : cfg.sparkle) {
      const n = 9, acc = tpl === 3 ? cfg.c.bc1 : ac;
      for (let i = 0; i < n; i++) {
        const ph = ((t * 0.7 + i / n) % 1), sx = (Math.sin(i * 12.9898) * 0.5 + 0.5) * bw - bw / 2, sy = (Math.sin(i * 78.233 + 1.7) * 0.5 + 0.5) * bh - bh / 2 + (tpl === 2 ? m.ws * 0.45 : 0) - ph * bh * 0.35;
        const r = (6 + (i % 3) * 3) * Math.sin(ph * Math.PI);
        if (r > 0.5) { c.save(); c.globalAlpha *= 0.9; c.fillStyle = i % 2 ? acc : '#ffffff'; star4(c, sx, sy, r); c.fill(); c.restore(); }
      }
    }
    c.restore();
    return box;
  }

  /* حالة الحركة */
  const IN = 0.7, OUT = 0.5;
  function animState(tt, dur) {
    const o = { a: 1, k: 1, dx: 0, dy: 0, t: tt, p: clamp((tt - IN) / Math.max(dur, 0.1), 0, 1) };
    const sdir = cfg.y < H / 2 ? -1 : 1;
    if (tt < IN) {
      const p = tt / IN;
      switch (cfg.anim) {
        case 'pop': o.k = ease.back(p); o.a = clamp(p * 2.2, 0, 1); break;
        case 'fade': o.a = ease.out(p); break;
        case 'slide': o.dx = -(1 - ease.out(p)) * (W * 0.5) * (cfg.x < W / 2 ? 1 : -1); o.a = clamp(p * 3, 0, 1); break;
        default: o.dy = -(1 - bounce(p)) * 420 * (sdir < 0 ? 1 : -1); o.a = clamp(p * 4, 0, 1); break;
      }
    } else if (tt > IN + dur) {
      const p = clamp((tt - IN - dur) / OUT, 0, 1);
      switch (cfg.anim) {
        case 'pop': o.k = 1 - ease.inq(p) * 0.5; o.a = 1 - p; break;
        case 'fade': o.a = 1 - p; break;
        case 'slide': o.dx = ease.inq(p) * (W * 0.5) * (cfg.x < W / 2 ? -1 : 1); o.a = 1 - p; break;
        default: o.dy = ease.inq(p) * 300 * (sdir < 0 ? -1 : 1); o.a = 1 - p; break;
      }
    }
    return o;
  }

  /* ---------------------------------------------------------------
     الطابور والتشغيل
     --------------------------------------------------------------- */
  const queue = []; let active = null, recent = {};
  function startNext(now) {
    const q = queue.shift(); if (!q) return;
    active = { name: q.name, test: !!q.test, toStream: !!q.toStream, generic: !!q.generic, t0: now, dur: clamp(+cfg.dur || 7, 2, 30) };
    if (cfg.snd) playSnd(!q.test || !!q.toStream);
  }
  function advance(now) {
    if (active && (now - active.t0) / 1000 > IN + active.dur + OUT) active = null;
    if (!active && queue.length) startNext(now);
  }
  function fire(name, o) {
    o = o || {};
    if (!cfg.on && !o.test) return;
    const nm = String(name || '').trim(), k = nm.toLowerCase();
    if (!o.test && nm) { const now = Date.now(); if (recent[k] && now - recent[k] < 120000) return; recent[k] = now; }   // نفس الاسم خلال دقيقتين فقط؛ المتابعون بلا اسم لا يُحجبون
    if (queue.length > 12) queue.shift();
    queue.push({ name: nm || L('متابع جديد', 'New follower'), test: !!o.test, toStream: !!o.toStream, generic: !nm });
  }
  /* v6.7: لو ظهر تنبيه عام «متابع جديد» ثم وصل اسم الحساب بعده بقليل، نستبدل النص باسم الحساب الحقيقي (في الطابور أو أثناء العرض) بدون صوت مكرر */
  function upgrade(name) {
    const nm = String(name || '').trim(); if (!nm) return false;
    const k = nm.toLowerCase();
    if (active && active.generic && !active.test) { active.name = nm; active.generic = false; recent[k] = Date.now(); layoutCache = null; return true; }
    const q = queue.find(x => x.generic && !x.test);
    if (q) { q.name = nm; q.generic = false; recent[k] = Date.now(); return true; }
    return false;
  }
  /* preview=true في قماش المعاينة. التجربة العادية لا تُرسم في خرج البث؛ «تجربة على البث» تُرسم في كل مكان */
  function draw(c, preview) {
    try {
      const now = performance.now(); advance(now);
      if (!active) return;
      if (active.test && !active.toStream && !preview) return;
      paint(c, active.name, animState((now - active.t0) / 1000, active.dur));
    } catch (e) {}
  }

  /* ---------------------------------------------------------------
     الأصوات
     --------------------------------------------------------------- */
  const tn = (c, out, t, f, d, type, v, o) => {
    o = o || {};
    const os = c.createOscillator(), g = c.createGain(); os.type = type || 'sine'; os.frequency.setValueAtTime(f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + d * (o.fr || 0.8));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + (o.atk || 0.015)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let n = os; if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; os.connect(fl); n = fl; }
    n.connect(g); g.connect(out); os.start(t); os.stop(t + d + 0.05);
  };
  const arp = (fr, step, d, type) => (c, o, v, t) => fr.forEach((f, i) => tn(c, o, t + i * step, f, d, type || 'triangle', v));
  const SYN = {
    chime1: arp([659, 880, 1175], 0.11, 0.55),
    chime2: arp([523, 659, 784, 1047], 0.11, 0.55),
    chime3: arp([784, 988, 1319, 1568], 0.11, 0.55),
    coin: (c, o, v, t) => { tn(c, o, t, 988, 0.09, 'square', v * 0.45, { lp: 3500 }); tn(c, o, t + 0.09, 1319, 0.45, 'square', v * 0.45, { lp: 3500 }); },
    fanfare: (c, o, v, t) => { [[523, 0], [659, 0.13], [784, 0.26]].forEach(([f, d]) => tn(c, o, t + d, f, 0.35, 'sawtooth', v * 0.32, { lp: 2400 })); [523, 659, 784, 1047].forEach(f => tn(c, o, t + 0.42, f, 0.95, 'sawtooth', v * 0.2, { lp: 2200, atk: 0.03 })); },
    sparkle: (c, o, v, t) => { for (let i = 0; i < 9; i++) tn(c, o, t + i * 0.055, 1400 + i * 180 + (i % 2) * 90, 0.3, 'sine', v * 0.55); },
    pop: (c, o, v, t) => { tn(c, o, t, 300, 0.14, 'sine', v, { f2: 900, fr: 0.7 }); tn(c, o, t + 0.12, 1175, 0.35, 'triangle', v * 0.6); },
    bell: (c, o, v, t) => { [[1, 1], [2.76, 0.5], [5.4, 0.28], [8.9, 0.14]].forEach(([m, a]) => tn(c, o, t, 660 * m, m > 2 ? 0.9 : 1.6, 'sine', v * 0.55 * a)); }
  };
  const SNDS = [['chime1', 'نغمة 1', 'Chime 1'], ['chime2', 'نغمة 2', 'Chime 2'], ['chime3', 'نغمة 3', 'Chime 3'], ['coin', 'عملة', 'Coin'], ['fanfare', 'فخامة', 'Fanfare'], ['sparkle', 'لمعان', 'Sparkle'], ['pop', 'فقاعة', 'Pop'], ['bell', 'جرس', 'Bell']];

  /* real=true → يصل للبث (ونسمعه عندك أيضاً إن فعّلت ذلك). غير ذلك → يُسمع عندك فقط */
  async function playSnd(real, id) {
    try {
      if (typeof getMixer !== 'function') return;
      const mx = getMixer(), c = mx.ctx; if (c.state === 'suspended') c.resume();
      const outs = real ? (cfg.hear ? [mx.live, mx.mon] : [mx.live]) : [mx.mon];
      const vol = clamp((+cfg.vol || 70) / 100, 0, 1), snd = id || cfg.sndT, t0 = c.currentTime + 0.02;
      if (snd === 'custom') {
        const buf = await getSndBuf(c).catch(() => null);
        if (buf) { outs.forEach(out => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g); g.connect(out); s.start(c.currentTime + 0.02); }); return; }
      }
      const fn = SYN[SYN[snd] ? snd : 'chime1'];
      outs.forEach(out => fn(c, out, vol * 0.5, t0));
    } catch (e) {}
  }

  /* ---------------------------------------------------------------
     بنل الإعدادات
     --------------------------------------------------------------- */
  let root = null, pv = null, pctx = null, pvLoop = 0, drag = null, guides = null, pvBox = null;
  const SAMPLES = ['Ahmad', 'سلطان', 'Reem_Gamer', 'أبو خالد', 'Luna', 'نور'];
  const POS = [[0.2, 0.14], [0.5, 0.14], [0.8, 0.14], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.86], [0.5, 0.86], [0.8, 0.86]];
  const ANIMS = [['drop', 'سقوط مرتد', 'Bounce drop'], ['pop', 'ظهور مكبّر', 'Pop'], ['slide', 'انزلاق جانبي', 'Slide'], ['fade', 'تلاشي', 'Fade']];
  const ico = n => (typeof ic === 'function' ? ic(n, 16) : '');
  const idk = k => k.replace(/\./g, '_');

  /* v6.0: اختيار خط الاسم من قائمة منسدلة بسيطة، مع معاينة فورية للاسم بالخط المختار */
  function fontMenu(id, cur) {
    const list = FONTS.filter(o => id === 'nFontAr' ? o.ar : !o.ar), smp = id === 'nFontAr' ? 'أحمد' : 'Ahmad';
    const fam = f => `font-family:'${E(f)}','Segoe UI',Tahoma,sans-serif`;
    return `<select class="al-sel al-fsel" data-k="${id}" data-prev="al_pv_${id}">${list.map(o => `<option value="${E(o.f)}"${o.f === cur ? ' selected' : ''} style="${fam(o.f)}">${E(o.l)}</option>`).join('')}</select>
      <div class="al-fprev" id="al_pv_${id}" style="${fam(cur)}">${E(smp)}</div>`;
  }
  function fontSel(k, cur) {
    const grp = (lbl, fn) => `<optgroup label="${E(lbl)}">${FONTS.filter(fn).map(o => `<option value="${E(o.f)}"${o.f === cur ? ' selected' : ''}>${E(o.l)}</option>`).join('')}</optgroup>`;
    return `<select class="al-sel" data-k="${k}">${grp(L('عربية', 'Arabic'), o => o.ar)}${grp(L('إنجليزية', 'English'), o => !o.ar)}</select>`;
  }
  const seg = (id, items, cur) => `<div class="al-seg" data-sg="${id}">${items.map(([v, a, e]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${E(L(a, e))}</button>`).join('')}</div>`;
  const rng = (k, label, min, max, step, unit) => { const val = getP(k); return `<label class="al-r"><span>${E(label)}<b id="al_${idk(k)}_v">${val}${unit || ''}</b></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}" data-u="${unit || ''}"></label>`; };
  const clr = (k, label) => `<label class="al-c"><span>${E(label)}</span><input type="color" data-k="${k}" value="${E(getP(k))}"></label>`;
  const chk = (k, label) => `<label class="al-k"><input type="checkbox" data-k="${k}" ${getP(k) ? 'checked' : ''}><i></i><span>${E(label)}</span></label>`;
  const txt = (k, label, max, ph) => `<label class="al-f"><span>${E(label)}</span><input type="text" data-k="${k}" maxlength="${max || 80}" value="${E(getP(k))}" placeholder="${E(ph || '')}" spellcheck="false"></label>`;
  const csec = (title, body) => `<section class="al-sec"><h3>${E(title)}</h3>${body}</section>`;

  function textLayer(p, title, extra) {
    return `<div class="al-layer"><div class="al-lh"><b>${E(title)}</b>${chk(p + '.on', L('إظهار', 'Show'))}</div>${extra || ''}
      <div class="al-row">${rng(p + '.size', L('الحجم', 'Size'), 10, 160, 1, 'px')}${clr(p + '.color', L('اللون', 'Color'))}${chk(p + '.bold', L('عريض', 'Bold'))}</div>
      <div class="al-row">${rng(p + '.x', 'X', -500, 500, 1, '')}${rng(p + '.y', 'Y', -250, 250, 1, '')}</div>
      <div class="al-row">${rng(p + '.stroke', L('سماكة الحدّ', 'Outline'), 0, 12, 1, 'px')}${clr(p + '.strokeC', L('لون الحدّ', 'Outline color'))}</div></div>`;
  }

  function secText() {
    return csec(L('الكلام والأسماء', 'Text & names'), `
      ${txt('welcome', L('رسالة الترحيب', 'Welcome message'), 80)}
      <div class="al-note">${E(L('اسم المتابع يظهر تلقائياً من حسابه كما هو (بدون زخرفة). يمكنك كتابة {name} داخل الترحيب لعرض الاسم فيه أيضاً.', 'The follower name is filled in automatically from their account exactly as is (no decoration). You can also write {name} in the welcome text.'))}</div>
      <div class="al-row"><label class="al-f" style="flex:1;min-width:200px"><span>${E(L('خط الترحيب', 'Welcome font'))}</span>${fontSel('wFont', cfg.wFont)}</label>${rng('wSize', L('حجم الترحيب', 'Welcome size'), 12, 90, 1, 'px')}${clr('wColor', L('لون الترحيب', 'Welcome color'))}${chk('wBold', L('عريض', 'Bold'))}</div>
      <div class="al-two">
        <div class="al-fcol"><div class="al-sub">${E(L('خط الأسماء العربية', 'Arabic names font'))}</div>${fontMenu('nFontAr', cfg.nFontAr)}</div>
        <div class="al-fcol"><div class="al-sub">${E(L('خط الأسماء الإنجليزية', 'English names font'))}</div>${fontMenu('nFontEn', cfg.nFontEn)}</div>
      </div>
      <div class="al-note">${E(L('اختر الخط من القائمة. يُستعمل تلقائياً حسب لغة اسم المتابع: الأول للأسماء العربية والثاني للإنجليزية.', 'Pick a font from the menu. It is used automatically by the follower name language: the first for Arabic names, the second for English names.'))}</div>
      <div class="al-row">${rng('nSize', L('حجم الاسم', 'Name size'), 16, 150, 1, 'px')}${clr('nColor', L('لون الاسم', 'Name color'))}${chk('nBold', L('عريض', 'Bold'))}</div>`);
  }
  function secLook() {
    return csec(L('الشكل والألوان', 'Look & colors'), `
      <div class="al-row">${clr('accent', L('اللون الرئيسي', 'Main accent'))}${clr('accent2', L('اللون الثاني', 'Second accent'))}${clr('bg', L('لون الخلفية', 'Background'))}</div>
      <div class="al-row">${rng('bgA', L('شفافية الخلفية', 'Background opacity'), 0, 100, 1, '%')}${rng('scale', L('حجم التنبيه', 'Alert size'), 40, 250, 5, '%')}</div>
      <div class="al-row">${chk('glow', L('توهّج', 'Glow'))}${chk('shine', L('لمعان متحرك', 'Moving shine'))}${chk('sparkle', L('شرارات', 'Sparkles'))}</div>`);
  }
  function secBuilder() {
    const k = cfg.c, up = (id, hasIt, lbl) => `<div class="al-up"><label class="dbtn al-file"><input type="file" id="${id}" accept="image/*" hidden>${E(lbl)}</label>${hasIt ? `<button type="button" class="dbtn" data-del="${id}">${E(L('حذف', 'Remove'))}</button>` : ''}</div>`;
    const presets = `<div class="al-lbl">${E(L('ابدأ من', 'Start from'))}</div><div class="al-chips" id="alPre">${[['blank', 'فارغ تماماً', 'Blank'], ['glass', 'بطاقة', 'Card'], ['neon', 'نيون', 'Neon'], ['clean', 'أبيض نظيف', 'Clean white']].map(([v, a, e]) => `<button type="button" data-p="${v}">${E(L(a, e))}</button>`).join('')}</div>`;
    return csec(L('صمّم باقتك من الصفر', 'Design your package from scratch'), `
      <div class="al-note">${E(L('أنت تتحكم بكل شيء: الحجم، الخلفية، الإطار، الأيقونة، كل نص بمكانه ولونه، والصوت. الاسم والترحيب يتغيران تلقائياً مع كل متابع.', 'You control everything: size, background, border, icon, every text layer, and the sound. Name and welcome update automatically for each follower.'))}</div>
      ${presets}
      <div class="al-sub">${E(L('الحجم والشكل', 'Size & shape'))}</div>
      <div class="al-row">${rng('c.w', L('العرض', 'Width'), 200, 1200, 5, 'px')}${rng('c.h', L('الارتفاع', 'Height'), 60, 500, 5, 'px')}${rng('c.r', L('استدارة الزوايا', 'Corner radius'), 0, 100, 1, '%')}</div>
      <div class="al-sub">${E(L('الخلفية', 'Background'))}</div>
      ${seg('c.fillType', [['none', 'بدون', 'None'], ['solid', 'لون', 'Solid'], ['grad', 'تدرّج', 'Gradient'], ['image', 'صورة', 'Image']], k.fillType)}
      <div class="al-row">${clr('c.fill1', L('اللون 1', 'Color 1'))}${clr('c.fill2', L('اللون 2 (التدرّج)', 'Color 2 (gradient)'))}${rng('c.ang', L('زاوية التدرّج', 'Gradient angle'), 0, 360, 5, '°')}${rng('c.op', L('الشفافية', 'Opacity'), 0, 100, 1, '%')}</div>
      <div class="al-row">${up('alBgFile', !!getImg('bg'), L('رفع صورة الخلفية', 'Upload background image'))}${rng('c.dim', L('تعتيم الصورة', 'Image dimming'), 0, 90, 1, '%')}${seg('c.fit', [['cover', 'ملء', 'Fill'], ['contain', 'احتواء', 'Fit']], k.fit)}</div>
      <div class="al-sub">${E(L('الإطار والتوهج', 'Border & glow'))}</div>
      <div class="al-row">${rng('c.bw', L('سماكة الإطار', 'Border width'), 0, 20, 1, 'px')}${clr('c.bc1', L('لون الإطار', 'Border color'))}${clr('c.bc2', L('لون ثانٍ', 'Second color'))}${chk('c.bGrad', L('تدرّج الإطار', 'Gradient border'))}</div>
      <div class="al-row">${chk('c.glow', L('توهّج', 'Glow'))}${clr('c.glowC', L('لون التوهج', 'Glow color'))}${rng('c.glowB', L('قوة التوهج', 'Glow strength'), 0, 90, 1, '')}${chk('c.shine', L('لمعان متحرك', 'Moving shine'))}${chk('c.sparkle', L('شرارات', 'Sparkles'))}</div>
      <div class="al-sub">${E(L('الأيقونة / الصورة الجانبية', 'Icon / side image'))}</div>
      ${seg('c.icon', [['none', 'بدون', 'None'], ['emoji', 'إيموجي', 'Emoji'], ['image', 'صورة', 'Image']], k.icon)}
      <div class="al-row">${txt('c.emoji', L('الإيموجي', 'Emoji'), 4)}${up('alIconFile', !!getImg('icon'), L('رفع صورة الأيقونة', 'Upload icon image'))}${chk('c.iconBg', L('دائرة ملوّنة خلفها', 'Colored circle behind'))}${chk('c.iconPulse', L('نبض', 'Pulse'))}</div>
      <div class="al-row">${rng('c.iconSize', L('الحجم', 'Size'), 20, 300, 1, 'px')}${rng('c.iconX', 'X', -600, 600, 1, '')}${rng('c.iconY', 'Y', -250, 250, 1, '')}</div>
      <div class="al-sub">${E(L('طبقات النص', 'Text layers'))}</div>
      ${textLayer('c.t1', L('الترحيب', 'Welcome'))}
      ${textLayer('c.t2', L('اسم المتابع', 'Follower name'))}
      ${textLayer('c.t3', L('سطر إضافي (اختياري)', 'Extra line (optional)'), `<div class="al-row">${txt('c.t3.txt', L('النص', 'Text'), 80, L('مثال: أهلاً بك في العائلة', 'e.g. Welcome to the family'))}<label class="al-f"><span>${E(L('الخط', 'Font'))}</span>${fontSel('c.t3.font', k.t3.font)}</label></div>`)}`);
  }
  function secAnim() {
    return csec(L('الحركة والمدة', 'Animation & duration'), `<div class="al-lbl">${E(L('حركة الظهور', 'Entrance animation'))}</div>${seg('anim', ANIMS, cfg.anim)}<div class="al-row">${rng('dur', L('مدة بقاء التنبيه', 'Stay duration'), 2, 20, 1, 's')}</div>`);
  }
  function secSound() {
    const has = cfg.sndT === 'custom';
    return csec(L('الصوت', 'Sound'), `
      <div class="al-row">${chk('snd', L('تشغيل صوت عند المتابعة (يصل للمشاهدين)', 'Play a sound on follow (heard by viewers)'))}${chk('hear', L('اسمعه أنا أيضاً', 'Let me hear it too'))}</div>
      <div class="al-lbl">${E(L('اختر النغمة (اضغط للسماع)', 'Pick a sound (click to hear)'))}</div>
      <div class="al-chips" id="alSnd">${SNDS.map(([v, a, e]) => `<button type="button" data-s="${v}" class="${cfg.sndT === v ? 'on' : ''}">▶ ${E(L(a, e))}</button>`).join('')}<button type="button" data-s="custom" class="${has ? 'on' : ''}"${has ? '' : ' disabled'}>▶ ${E(has ? (cfg.sndName || L('صوتي', 'My sound')) : L('صوتي (ارفع ملفاً)', 'My sound (upload)'))}</button></div>
      <div class="al-row"><div class="al-up"><label class="dbtn al-file"><input type="file" id="alSndFile" accept="audio/*" hidden>${E(L('رفع صوتك (mp3 / wav / ogg)', 'Upload your sound (mp3 / wav / ogg)'))}</label>${has ? `<button type="button" class="dbtn" data-del="alSndFile">${E(L('حذف صوتي', 'Remove my sound'))}</button>` : ''}</div>${rng('vol', L('مستوى الصوت', 'Volume'), 0, 100, 1, '%')}</div>
      <div class="al-note">${E(L('الصوت الحقيقي (عند متابعة شخص) يصل للبث. زر «تجربة» يُسمَع عندك فقط، و«تجربة على البث» يصل للمشاهدين أيضاً. أقصى طول مناسب للصوت المرفوع 15 ثانية.', 'The real sound (on a follow) goes to the stream. "Test" plays only for you; "Test on stream" reaches viewers too. Recommended max length for an uploaded sound is 15 seconds.'))}</div>`);
  }
  function secPos() {
    return csec(L('الموضع', 'Position'), `<div class="al-posrow">
      <div class="al-pgrid" id="alPos">${POS.map((p, i) => `<button type="button" data-i="${i}" aria-label="pos ${i + 1}"></button>`).join('')}</div>
      <div class="al-xy"><label class="al-f"><span>X</span><input type="number" id="alX_" min="0" max="${W}" value="${Math.round(cfg.x)}"></label><label class="al-f"><span>Y</span><input type="number" id="alY_" min="0" max="${H}" value="${Math.round(cfg.y)}"></label></div>
      <div class="al-note">${E(L('يمكنك أيضاً سحب التنبيه مباشرة داخل مربع التجربة، وسيلتصق بالمنتصف.', 'You can also drag the alert inside the test box; it snaps to center.'))}</div></div>`);
  }
  function secSoon() {
    const rows = [['الخلفية', 'Background', 0, 100, 'a'], ['الأيقونة', 'Icon', 4, 70, 'b'], ['الترحيب', 'Welcome', 10, 80, 'c'], ['اسم المتابع', 'Name', 18, 90, 'a'], ['الصوت', 'Sound', 0, 55, 'w']];
    const wave = Array.from({ length: 46 }, (_, i) => `<i style="height:${18 + Math.round(Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31)) * 70)}%"></i>`).join('');
    return `<section class="al-sec al-soon"><div class="al-soonh"><h3>${E(L('استوديو التعديل والمونتاج', 'Edit & montage studio'))}</h3><span class="al-soontag">${E(L('قريباً', 'Soon'))}</span></div>
      <p class="al-note" style="margin-top:0">${E(L('نعمل على محرّر احترافي للتنبيه: خط زمني بطبقات، مفاتيح حركة لكل عنصر، قصّ الصوت ودمجه مع الحركة، ومؤثرات انتقال. سيصلك في تحديث قادم.', 'We are building a pro editor for the alert: a layered timeline, keyframes per element, sound trimming synced with motion, and transitions. Coming in a future update.'))}</p>
      <div class="al-tl" aria-hidden="true">
        <div class="al-tlruler">${Array.from({ length: 9 }, (_, i) => `<span>${i}s</span>`).join('')}</div>
        ${rows.map(([a, e, s, w, ty]) => `<div class="al-tlr"><em>${E(L(a, e))}</em><div class="al-tlt"><div class="al-tlb ${ty}" style="inset-inline-start:${s}%;width:${w - s}%">${ty === 'w' ? wave : ''}</div></div></div>`).join('')}
        <div class="al-tlhead"></div>
      </div>
      <div class="al-chips al-soonchips"><button type="button" disabled>✂ ${E(L('قصّ الصوت', 'Trim sound'))}</button><button type="button" disabled>◆ ${E(L('مفاتيح حركة', 'Keyframes'))}</button><button type="button" disabled>☰ ${E(L('طبقات', 'Layers'))}</button><button type="button" disabled>✦ ${E(L('مؤثرات', 'Effects'))}</button><button type="button" disabled>⇪ ${E(L('حفظ قوالب', 'Save templates'))}</button></div></section>`;
  }
  function mainHtml() {
    return secText() + (+cfg.tpl === 3 ? secBuilder() : secLook()) + secAnim() + secSound() + secPos() + secSoon();
  }
  function renderMain() {
    const m = root.querySelector('#alMain'), st = m.scrollTop; m.innerHTML = mainHtml(); m.scrollTop = st; syncPanel();
  }

  function build() {
    const el = document.createElement('div'); el.className = 'overlay al-ov'; el.id = 'alPanel';
    el.innerHTML = `
    <div class="al-box" role="dialog" aria-modal="true">
      <div class="al-head">
        <span class="al-ttl"><i class="al-bell">${ico('bell')}</i><b>${E(L('التنبيهات', 'Alerts'))}</b><em>${E(L('تنبيه المتابعة الجديد', 'New follower alert'))}</em></span>
        <button type="button" class="dbtn al-soonbtn" disabled>${E(L('المونتاج', 'Montage'))}<span class="al-soontag">${E(L('قريباً', 'Soon'))}</span></button>
        <label class="al-k al-master"><input type="checkbox" data-k="on" ${cfg.on ? 'checked' : ''}><i></i><span>${E(L('تفعيل التنبيه في البث', 'Enable in stream'))}</span></label>
        <button type="button" class="icon-btn" id="alXc" aria-label="close">${ico('x') || '✕'}</button>
      </div>
      <div class="al-body">
        <aside class="al-side">
          <div class="al-card">
            <div class="al-cap">${E(L('مربع التجربة', 'Test box'))}<small>${E(L('اسحب التنبيه لتحديد مكانه', 'Drag the alert to place it'))}</small></div>
            <div class="al-pvw"><canvas id="alPv" width="640" height="360"></canvas><span class="al-live" id="alLiveTag"></span></div>
            <div class="al-test">
              <input type="text" id="alName" maxlength="30" spellcheck="false" placeholder="${E(L('اسم تجريبي للمتابع', 'Test follower name'))}">
            </div>
            <div class="al-chips al-samples"><button type="button" data-n="سلطان">${E(L('اسم عربي', 'Arabic name'))}</button><button type="button" data-n="Ahmad">${E(L('اسم إنجليزي', 'English name'))}</button></div>
            <div class="al-test2">
              <button type="button" class="dbtn primary" id="alTest">${ico('play')}<span>${E(L('تجربة (عندي فقط)', 'Test (me only)'))}</span></button>
              <button type="button" class="dbtn" id="alTestLive">${ico('radio')}<span>${E(L('تجربة على البث', 'Test on stream'))}</span></button>
            </div>
            <div class="al-hint" id="alHint"></div>
          </div>
          <div class="al-card">
            <div class="al-cap">${E(L('الباقات', 'Packages'))}</div>
            <div class="al-tpls">
              <button type="button" class="al-tpl${+cfg.tpl === 1 ? ' on' : ''}" data-t="1"><canvas width="240" height="110" data-tp="1"></canvas><b>${E(L('1 · بطاقة زجاجية', '1 · Glass card'))}</b><small>${E(L('شارة دائرية ولمعان', 'Round badge + shine'))}</small></button>
              <button type="button" class="al-tpl${+cfg.tpl === 2 ? ' on' : ''}" data-t="2"><canvas width="240" height="110" data-tp="2"></canvas><b>${E(L('2 · شريط نيون', '2 · Neon banner'))}</b><small>${E(L('وسم ترحيب وإضاءة', 'Welcome tag + glow'))}</small></button>
              <button type="button" class="al-tpl al-tpl3${+cfg.tpl === 3 ? ' on' : ''}" data-t="3"><canvas width="240" height="110" data-tp="3"></canvas><b>${E(L('3 · من الصفر ✦', '3 · From scratch ✦'))}</b><small>${E(L('صمّمه بالكامل: خلفية، إطار، أيقونة، نصوص، صوت', 'Fully yours: background, border, icon, text, sound'))}</small></button>
            </div>
          </div>
        </aside>
        <div class="al-main" id="alMain">${mainHtml()}</div>
      </div>
      <div class="al-foot"><button type="button" class="dbtn" id="alReset">${E(L('استعادة الافتراضي', 'Reset to default'))}</button><span class="sp"></span><button type="button" class="dbtn primary" id="alDone">${E(L('تم', 'Done'))}</button></div>
    </div>`;
    document.body.appendChild(el);
    return el;
  }

  function syncPanel() {
    if (!root) return;
    root.querySelectorAll('[data-fg]').forEach(g => g.querySelectorAll('.al-fb').forEach(b => b.classList.toggle('on', b.dataset.f === cfg[g.dataset.fg])));
    const xi = root.querySelector('#alX_'), yi = root.querySelector('#alY_');
    if (xi && document.activeElement !== xi) xi.value = Math.round(cfg.x); if (yi && document.activeElement !== yi) yi.value = Math.round(cfg.y);
    const h = root.querySelector('#alHint');
    if (h) h.textContent = isLive()
      ? L('أنت على البث الآن: «تجربة» تظهر عندك فقط، و«تجربة على البث» يراها المشاهدون. عند متابعة أي شخص يظهر التنبيه تلقائياً في البث باسم حسابه.', 'You are live: "Test" shows for you only, "Test on stream" is seen by viewers. When someone follows, the alert shows automatically in the stream with their account name.')
      : L('التجربة تظهر هنا فقط قبل بدء البث. عند متابعة أي شخص وأنت مباشر يظهر التنبيه تلقائياً للمشاهدين باسم حسابه.', 'Tests show here only before going live. When someone follows while you are live, the alert shows automatically to viewers with their account name.');
  }

  function bind() {
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'alX_') { setP('x', clamp(+t.value || 0, 0, W)); return; }
      if (t.id === 'alY_') { setP('y', clamp(+t.value || 0, 0, H)); return; }
      const k = t.dataset && t.dataset.k; if (!k) return;
      if (t.type === 'checkbox') setP(k, t.checked);
      else if (t.type === 'range') { setP(k, +t.value); const o = root.querySelector('#al_' + idk(k) + '_v'); if (o) o.textContent = t.value + (t.dataset.u || ''); }
      else setP(k, t.value);
      if (k === 'wFont' || k === 'c.t3.font' || k === 'nFontAr' || k === 'nFontEn') loadFont(t.value);
      if (t.dataset.prev) { const pv = root.querySelector('#' + t.dataset.prev); if (pv) pv.style.fontFamily = "'" + t.value + "', 'Segoe UI', Tahoma, sans-serif"; }
    });
    root.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset && t.dataset.k && t.type === 'checkbox') { setP(t.dataset.k, t.checked); return; }
      if (t.id === 'alBgFile' || t.id === 'alIconFile') {
        const f = t.files && t.files[0]; if (!f || !hasDb()) return;
        if (f.size > 6 * 1024 * 1024) { say(L('الصورة كبيرة (الحد 6MB)', 'Image too large (6MB max)')); return; }
        const slot = t.id === 'alBgFile' ? 'bg' : 'icon';
        await idbPut('alimg_' + slot, f); await loadImg(slot);
        setP(slot === 'bg' ? 'c.fillType' : 'c.icon', 'image'); setTimeout(renderMain, 150); return;
      }
      if (t.id === 'alSndFile') {
        const f = t.files && t.files[0]; if (!f || !hasDb()) return;
        if (f.size > 8 * 1024 * 1024) { say(L('الملف كبير (الحد 8MB)', 'File too large (8MB max)')); return; }
        try {
          const mx = getMixer(); const buf = await mx.ctx.decodeAudioData((await f.arrayBuffer()).slice(0));
          if (buf.duration > 30) { say(L('الصوت طويل (الحد 30 ثانية)', 'Sound too long (30s max)')); return; }
        } catch (er) { say(L('تعذّر قراءة هذا الملف الصوتي', 'Could not read this audio file')); return; }
        await idbPut('alsnd_main', f); sndBuf = null; setP('sndT', 'custom'); setP('sndName', f.name.replace(/\.[^.]+$/, '').slice(0, 22)); renderMain(); playSnd(false, 'custom');
      }
    });
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'alTest') { fire(curName(), { test: true }); return; }
      if (b.id === 'alTestLive') {
        if (!isLive()) { say(L('لست على البث الآن — بدأت التجربة هنا عندك فقط. ابدأ البث لتجربتها للمشاهدين.', 'You are not live — the test ran here for you only. Go live to test it for viewers.')); fire(curName(), { test: true }); }
        else fire(curName(), { test: true, toStream: true });
        return;
      }
      if (b.dataset.del) {
        const id = b.dataset.del;
        if (id === 'alSndFile') { try { await idbDel('alsnd_main'); } catch (er) {} sndBuf = null; setP('sndT', 'chime1'); setP('sndName', ''); }
        else { const slot = id === 'alBgFile' ? 'bg' : 'icon'; try { await idbDel('alimg_' + slot); } catch (er) {} imgs[slot] = null; if (slot === 'bg') setP('c.fillType', 'grad'); else setP('c.icon', 'emoji'); }
        renderMain(); return;
      }
      if (b.dataset.n) { const i = root.querySelector('#alName'); i.value = b.dataset.n; return; }
      const fg = b.closest('[data-fg]'); if (fg && b.dataset.f) { setP(fg.dataset.fg, b.dataset.f); loadFont(b.dataset.f); syncPanel(); return; }
      const sg = b.closest('[data-sg]'); if (sg) { const v = b.dataset.v; setP(sg.dataset.sg, /^-?\d+$/.test(v) && sg.dataset.sg !== 'c.fillType' ? +v : v); sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
      if (b.closest('#alSnd')) { setP('sndT', b.dataset.s); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); playSnd(false, b.dataset.s); return; }
      if (b.closest('#alPre')) { const p = b.dataset.p, nc = clone(CDEF); deep(nc, PRESETS[p] || {}); const keepT3 = cfg.c.t3.txt; cfg.c = nc; cfg.c.t3.txt = keepT3; if (p === 'blank') cfg.c.t3.on = false; touch(); renderMain(); return; }
      if (b.closest('#alPos')) { const p = POS[+b.dataset.i]; setP('x', Math.round(W * p[0])); setP('y', Math.round(H * p[1])); syncPanel(); return; }
      if (b.classList.contains('al-tpl')) { setP('tpl', +b.dataset.t); root.querySelectorAll('.al-tpl').forEach(x => x.classList.toggle('on', x === b)); renderMain(); return; }
    });
    root.querySelector('#alName').onkeydown = e => { if (e.key === 'Enter') root.querySelector('#alTest').click(); };
    root.querySelector('#alXc').onclick = root.querySelector('#alDone').onclick = close;
    root.onmousedown = e => { if (e.target === root) close(); };
    root.querySelector('#alReset').onclick = async () => {
      cfg = clone(DEF); touch(); [cfg.wFont, cfg.nFontAr, cfg.nFontEn, cfg.c.t3.font].forEach(loadFont);
      try { await idbDel('alimg_bg'); await idbDel('alimg_icon'); await idbDel('alsnd_main'); } catch (er) {} imgs.bg = imgs.icon = null; sndBuf = null;
      const keep = root; close(); keep.remove(); root = null; open();
    };
    pv = root.querySelector('#alPv'); pctx = pv.getContext('2d');
    const toLogic = ev => { const r = pv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; };
    pv.onpointerdown = ev => {
      const p = toLogic(ev), b = pvBox, inside = b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
      drag = { ox: inside ? cfg.x - p.x : 0, oy: inside ? cfg.y - p.y : 0 }; if (!inside) { cfg.x = p.x; cfg.y = p.y; touch(); }
      try { pv.setPointerCapture(ev.pointerId); } catch (e) {} pv.classList.add('drag'); ev.preventDefault();
    };
    pv.onpointermove = ev => {
      if (!drag) return; const p = toLogic(ev); let nx = p.x + drag.ox, ny = p.y + drag.oy; guides = { x: false, y: false };
      if (Math.abs(nx - W / 2) < 14) { nx = W / 2; guides.x = true; } if (Math.abs(ny - H / 2) < 14) { ny = H / 2; guides.y = true; }
      cfg.x = clamp(nx, 0, W); cfg.y = clamp(ny, 0, H); touch(); syncPanel();
    };
    const end = () => { drag = null; guides = null; pv.classList.remove('drag'); };
    pv.onpointerup = pv.onpointercancel = end;
  }
  const curName = () => (root && root.querySelector('#alName').value.trim()) || SAMPLES[Math.floor(Math.random() * SAMPLES.length)];

  function pvFrame() {
    pvLoop = 0; if (!root || !root.classList.contains('open')) return;
    try {
      const c = pctx, sc = 0.5; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 360);
      let b0 = '#2a0b14', b1 = '#160a0d'; try { const s = cur(); if (s && s.bg) { b0 = s.bg[0]; b1 = s.bg[1]; } } catch (e) {}
      const g = c.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, b0); g.addColorStop(1, b1); c.fillStyle = g; c.fillRect(0, 0, 640, 360);
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * 80, 0); c.lineTo(i * 80, 360); c.stroke(); } for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(0, i * 72); c.lineTo(640, i * 72); c.stroke(); }
      c.setTransform(sc, 0, 0, sc, 0, 0);
      const nm = (root.querySelector('#alName').value.trim()) || L('اسم المتابع', 'Follower name');
      const now = performance.now(); advance(now);
      const tag = root.querySelector('#alLiveTag');
      if (active && active.test) { pvBox = paint(c, active.name, animState((now - active.t0) / 1000, active.dur)); tag.textContent = active.toStream ? L('تجربة على البث…', 'Streaming test…') : L('تشغيل التجربة…', 'Playing test…'); }
      else { pvBox = paint(c, nm, { a: 1, k: 1, t: now / 1000 }); tag.textContent = ''; }
      if (guides) { c.strokeStyle = 'rgba(255,80,160,.9)'; c.lineWidth = 2; c.setLineDash([10, 8]); if (guides.x) { c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); } if (guides.y) { c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); } c.setLineDash([]); }
    } catch (e) {}
    pvLoop = requestAnimationFrame(pvFrame);
  }
  function paintThumbs() {
    if (!root) return;
    root.querySelectorAll('canvas[data-tp]').forEach(cv => {
      const c = cv.getContext('2d'), keep = { tpl: cfg.tpl, x: cfg.x, y: cfg.y, scale: cfg.scale }, kl = layoutCache; layoutCache = null;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 240, 110); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, 240, 110);
      cfg.tpl = +cv.dataset.tp; cfg.x = W / 2; cfg.y = H / 2; cfg.scale = 100;
      const k = Math.min(240 / 760, 110 / 300); c.setTransform(k, 0, 0, k, (240 - W * k) / 2, (110 - H * k) / 2);
      try { c.save(); paint(c, 'Ahmad', { a: 1, k: 1, t: 0.3 }); c.restore(); } catch (e) {}
      cfg.tpl = keep.tpl; cfg.x = keep.x; cfg.y = keep.y; cfg.scale = keep.scale; layoutCache = kl;
    });
  }

  function open() {
    if (!root) { root = build(); bind(); }
    FONTS.forEach(o => loadFont(o.f));
    root.classList.add('open'); syncPanel();
    paintThumbs(); setTimeout(paintThumbs, 1200); setTimeout(paintThumbs, 3500);
    if (!pvLoop) pvLoop = requestAnimationFrame(pvFrame);
    root._th = setInterval(paintThumbs, 2500);
  }
  function close() { if (!root) return; root.classList.remove('open'); clearInterval(root._th); if (pvLoop) { cancelAnimationFrame(pvLoop); pvLoop = 0; } try { LS.set(KEY, JSON.stringify(cfg)); } catch (e) {} }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root && root.classList.contains('open')) close(); });

  function wire() {
    const b = document.getElementById('cpAlerts'); if (!b) return;
    b.disabled = false; b.classList.remove('cbtn-soon'); const tag = b.querySelector('.soon-tag'); if (tag) tag.remove();
    b.onclick = open;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  setTimeout(wire, 600);

  window.SEAlerts = { fire, upgrade, draw, open, close, cfg: () => cfg, test: (n, toStream) => fire(n || 'Ahmad', { test: true, toStream: !!toStream }), fonts: FONTS };
})();
