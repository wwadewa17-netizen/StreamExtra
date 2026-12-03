'use strict';
/* =====================================================================
   تنبيه المتابعة (v5.7) — يظهر داخل البث نفسه (يُرسم على الكانفس) عندما يتابع شخص قناتك،
   ويعرض رسالة ترحيب + اسم حساب المتابع الحقيقي.
   - زر «التنبيهات» في لوحة التحكم يفتح بنل كامل: مربع تجربة + قالبان (باقتان) + كل خيارات الشكل.
   - الموضع: اسحب التنبيه داخل مربع التجربة (أو اختر من 9 مواضع جاهزة أو أدخل X/Y).
   - الخطوط: عربية مزخرفة وإنجليزية (تُحمَّل من Google Fonts عند وجود إنترنت، وإلا تُستخدم خطوط النظام).
   - الأحداث الحقيقية تأتي من kpanel.js عبر SEAlerts.fire(اسم). التجربة تظهر في المعاينة فقط ولا تصل للمشاهدين.
   لحذفه بالكامل: احذف هذا الملف وسطر <script src="alerts.js"> واستدعاء SEAlerts في app.js و kpanel.js.
   ===================================================================== */
(() => {
  const KEY = 'se_alerts_v1';
  const W = 1280, H = 720;
  const L = (ar, en) => (typeof lang !== 'undefined' && lang === 'en') ? en : ar;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ARB = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

  /* ---------------------------------------------------------------
     الخطوط
     --------------------------------------------------------------- */
  const FONTS = [
    // عربية (كثير منها مزخرف / خط يد / كوفي / رقعة / نسخ)
    { f: 'Cairo', ar: 1, w: '400;700;900', l: 'Cairo', g: 'ar' },
    { f: 'Tajawal', ar: 1, w: '400;700;900', l: 'Tajawal', g: 'ar' },
    { f: 'Almarai', ar: 1, w: '400;700;800', l: 'Almarai', g: 'ar' },
    { f: 'Lalezar', ar: 1, l: 'Lalezar · عريض', g: 'ar' },
    { f: 'Reem Kufi', ar: 1, w: '400;700', l: 'Reem Kufi · كوفي', g: 'ar' },
    { f: 'Aref Ruqaa', ar: 1, w: '400;700', l: 'Aref Ruqaa · رقعة', g: 'ar' },
    { f: 'Amiri', ar: 1, w: '400;700', l: 'Amiri · نسخ', g: 'ar' },
    { f: 'Katibeh', ar: 1, l: 'Katibeh · مزخرف', g: 'ar' },
    { f: 'Lateef', ar: 1, l: 'Lateef · نستعليق', g: 'ar' },
    { f: 'El Messiri', ar: 1, w: '400;700', l: 'El Messiri', g: 'ar' },
    { f: 'Changa', ar: 1, w: '400;700;800', l: 'Changa', g: 'ar' },
    { f: 'Rakkas', ar: 1, l: 'Rakkas · عريض', g: 'ar' },
    { f: 'Harmattan', ar: 1, w: '400;700', l: 'Harmattan', g: 'ar' },
    { f: 'Markazi Text', ar: 1, w: '400;700', l: 'Markazi Text', g: 'ar' },
    { f: 'Jomhuria', ar: 1, l: 'Jomhuria · ثقيل', g: 'ar' },
    { f: 'Marhey', ar: 1, w: '400;700', l: 'Marhey · مرح', g: 'ar' },
    { f: 'Mirza', ar: 1, w: '400;700', l: 'Mirza · تقليدي', g: 'ar' },
    { f: 'Vibes', ar: 1, l: 'Vibes · زخرفي', g: 'ar' },
    { f: 'Blaka', ar: 1, l: 'Blaka · ثقيل', g: 'ar' },
    { f: 'Lemonada', ar: 1, w: '400;700', l: 'Lemonada', g: 'ar' },
    { f: 'Noto Kufi Arabic', ar: 1, w: '400;700;900', l: 'Noto Kufi · كوفي', g: 'ar' },
    { f: 'Noto Naskh Arabic', ar: 1, w: '400;700', l: 'Noto Naskh · نسخ', g: 'ar' },
    { f: 'Scheherazade New', ar: 1, w: '400;700', l: 'Scheherazade · مصحف', g: 'ar' },
    // إنجليزية مزخرفة / عناوين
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
    // خطوط النظام (تعمل بدون إنترنت)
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
  const fontReq = {};                                    // family -> true بعد طلب التحميل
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
  const DEF = {
    on: true, tpl: 1,
    x: 640, y: 120, scale: 100,
    welcome: 'شكراً على المتابعة ❤',
    nameFmt: '{name}', nameTf: 'none',
    wFont: 'Cairo', nFont: 'Lalezar', wSize: 34, nSize: 64, wBold: true, nBold: false,
    wColor: '#ffffff', nColor: '#53fc18', accent: '#53fc18', accent2: '#00c2ff', bg: '#0b0d12', bgA: 82,
    glow: true, sparkle: true, shine: true,
    anim: 'drop', dur: 7, snd: true, sndT: 1, vol: 70
  };
  let cfg = Object.assign({}, DEF);
  try { const j = JSON.parse(LS.get(KEY, 'null')); if (j && typeof j === 'object') Object.assign(cfg, j); } catch (e) {}
  let _sv; const save = () => { clearTimeout(_sv); _sv = setTimeout(() => { try { LS.set(KEY, JSON.stringify(cfg)); } catch (e) {} }, 250); };
  const touch = () => { layoutCache = null; save(); };
  let layoutCache = null;
  loadFont(cfg.wFont); loadFont(cfg.nFont);

  /* ---------------------------------------------------------------
     تحويل شكل الاسم (زخرفة)
     --------------------------------------------------------------- */
  const mapRange = (s, up, lo, holes) => [...s].map(ch => {
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) { const h = holes && holes[ch]; return h || String.fromCodePoint(up + c - 65); }
    if (c >= 97 && c <= 122) return String.fromCodePoint(lo + c - 97);
    return ch;
  }).join('');
  const circled = s => [...s].map(ch => { const c = ch.codePointAt(0); if (c >= 65 && c <= 90) return String.fromCodePoint(0x24B6 + c - 65); if (c >= 97 && c <= 122) return String.fromCodePoint(0x24D0 + c - 97); return ch; }).join('');
  const NOJOIN = 'ادذرزوؤةىإأآءئ';
  const kashida = s => { const a = [...s]; let o = ''; for (let i = 0; i < a.length; i++) { o += a[i]; const n = a[i + 1]; if (n && ARB.test(a[i]) && ARB.test(n) && !NOJOIN.includes(a[i]) && !/[\u064B-\u065F]/.test(n)) o += '\u0640'; } return o; };
  const TFS = [
    ['none', 'كما هو', 'As is', s => s],
    ['kash', 'عربي: كشيدة مـمـدودة', 'Arabic: kashida', kashida],
    ['up', 'ENGLISH: كبير', 'ENGLISH: UPPER', s => s.toUpperCase()],
    ['script', '𝓢𝓬𝓻𝓲𝓹𝓽', 'Script', s => mapRange(s, 0x1D4D0, 0x1D4EA)],
    ['fraktur', '𝕱𝖗𝖆𝖐𝖙𝖚𝖗', 'Fraktur', s => mapRange(s, 0x1D56C, 0x1D586)],
    ['double', '𝔻𝕠𝕦𝕓𝕝𝕖', 'Double', s => mapRange(s, 0x1D538, 0x1D552, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })],
    ['bold', '𝐁𝐨𝐥𝐝', 'Bold', s => mapRange(s, 0x1D400, 0x1D41A)],
    ['circ', 'Ⓒⓘⓡⓒⓛⓔⓓ', 'Circled', circled]
  ];
  const ORN = ['{name}', '✦ {name} ✦', '★ {name} ★', '♛ {name} ♛', '❖ {name} ❖', '❤ {name} ❤', '༺ {name} ༻', '꧁ {name} ꧂', '『{name}』', '⚡ {name} ⚡'];
  const applyName = raw => {
    let nm = String(raw || '').trim() || L('متابع جديد', 'New follower');
    const tf = TFS.find(x => x[0] === cfg.nameTf); if (tf) nm = tf[3](nm);
    const f = String(cfg.nameFmt || '{name}'); return f.indexOf('{name}') < 0 ? f + ' ' + nm : f.replace('{name}', nm);
  };
  const applyWelcome = raw => String(cfg.welcome || '').replace(/\{name\}/g, String(raw || ''));

  /* ---------------------------------------------------------------
     الرسم
     --------------------------------------------------------------- */
  const rrect = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); };
  const hex2rgba = (hx, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(hx || ''); if (!m) return 'rgba(0,0,0,' + a + ')'; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const ease = { out: p => 1 - Math.pow(1 - p, 3), back: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }, inq: p => p * p * p };
  function bounce(p) { const n1 = 7.5625, d1 = 2.75; if (p < 1 / d1) return n1 * p * p; if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + .75; if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + .9375; return n1 * (p -= 2.625 / d1) * p + .984375; }

  function heart(c, cx, cy, s) { c.beginPath(); c.moveTo(cx, cy + s * 0.9); c.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.7, cy - s * 1.15, cx, cy - s * 0.35); c.bezierCurveTo(cx + s * 0.7, cy - s * 1.15, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9); c.closePath(); }
  function star4(c, cx, cy, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * 0.28 : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); }

  /* يقيس التنبيه (عرض/ارتفاع) ويخزّنه حسب الاسم والإعدادات */
  function measure(c, name) {
    const key = name + '|' + c.font;
    if (layoutCache && layoutCache.name === name && layoutCache.fonts === (cfg.wFont + cfg.nFont)) return layoutCache;
    const wt = applyWelcome(name), nt = applyName(name);
    const ws = clamp(+cfg.wSize || 30, 12, 90), ns = clamp(+cfg.nSize || 58, 16, 150);
    c.save();
    c.font = fontCss(cfg.wFont, ws, cfg.wBold); const ww = c.measureText(wt).width;
    c.font = fontCss(cfg.nFont, ns, cfg.nBold); const nw = c.measureText(nt).width;
    c.restore();
    const o = { name, wt, nt, ws, ns, ww, nw, fonts: cfg.wFont + cfg.nFont, rtlW: ARB.test(wt), rtlN: ARB.test(nt) };
    layoutCache = o; return o;
  }

  /* يرسم التنبيه كاملاً (st: { a: الشفافية, k: تكبير الحركة, dx, dy, t: ثواني منذ البداية }) ويعيد المستطيل */
  function paint(c, name, st) {
    const m = measure(c, name), sc = clamp(+cfg.scale || 100, 40, 250) / 100;
    const A = st.a == null ? 1 : st.a, K = (st.k == null ? 1 : st.k) * sc;
    const ac = cfg.accent, ac2 = cfg.accent2, bgA = clamp(+cfg.bgA, 0, 100) / 100;
    const tpl = +cfg.tpl === 2 ? 2 : 1;
    let bw, bh;
    const pad = Math.round(m.ws * 0.9);
    if (tpl === 1) {
      bh = Math.round(m.ws * 1.25 + m.ns * 1.2 + pad * 1.5);
      const badge = bh - pad * 1.2;
      bw = Math.max(380, Math.max(m.ww, m.nw) + badge + pad * 3.2);
      m.badge = badge;
    } else {
      bh = Math.round(m.ns * 1.55 + pad * 1.1);
      bw = Math.max(460, m.nw + pad * 5.2, m.ww + pad * 3.4);
    }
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
    if (tpl === 1) {
      // ---- القالب 1: بطاقة زجاجية مع شارة دائرية ----
      const R = Math.round(bh * 0.28);
      c.save();
      if (cfg.glow) { c.shadowColor = hex2rgba(ac, 0.55); c.shadowBlur = 36; }
      rrect(c, x0, y0, bw, bh, R); c.fillStyle = hex2rgba(cfg.bg, bgA); c.fill();
      c.restore();
      const g = c.createLinearGradient(x0, y0, x0 + bw, y0 + bh); g.addColorStop(0, ac); g.addColorStop(1, ac2);
      c.lineWidth = 3; c.strokeStyle = g; rrect(c, x0 + 1.5, y0 + 1.5, bw - 3, bh - 3, R); c.stroke();
      // لمعان يمر على البطاقة
      if (cfg.shine) { c.save(); rrect(c, x0, y0, bw, bh, R); c.clip(); const sp = ((t * 0.55) % 2.6) / 2.6, sx = x0 - bh + sp * (bw + bh * 2); const sg = c.createLinearGradient(sx, 0, sx + bh * 0.9, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.16)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.transform(1, 0, -0.35, 1, 0, 0); c.fillRect(sx, y0, bh * 0.9, bh); c.restore(); }
      // الشارة
      const bd = m.badge, rtl = m.rtlW || m.rtlN, bcx = rtl ? x0 + bw - pad * 0.7 - bd / 2 : x0 + pad * 0.7 + bd / 2, bcy = 0;
      const bg2 = c.createLinearGradient(bcx - bd / 2, bcy - bd / 2, bcx + bd / 2, bcy + bd / 2); bg2.addColorStop(0, ac); bg2.addColorStop(1, ac2);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .7); c.shadowBlur = 20; } c.beginPath(); c.arc(bcx, bcy, bd / 2, 0, 7); c.fillStyle = bg2; c.fill(); c.restore();
      const pul = 1 + Math.sin(t * 5) * 0.06; c.fillStyle = '#fff'; heart(c, bcx, bcy, bd * 0.2 * pul); c.fill();
      // النصوص
      const tx = rtl ? x0 + (bw - bd - pad * 1.2) / 2 + pad * 0.5 : x0 + bd + pad * 1.4 + (bw - bd - pad * 2.2) / 2;
      const tw = bw - bd - pad * 2.6;
      c.textAlign = 'center';
      const wy = -m.ns * 0.55, ny = m.ws * 0.62;
      c.direction = m.rtlW ? 'rtl' : 'ltr'; c.font = fontCss(cfg.wFont, m.ws, cfg.wBold); c.fillStyle = cfg.wColor; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 5;
      fitText(c, m.wt, tx, wy, tw);
      c.direction = m.rtlN ? 'rtl' : 'ltr'; c.font = fontCss(cfg.nFont, m.ns, cfg.nBold); c.fillStyle = cfg.nColor;
      if (cfg.glow) { c.shadowColor = hex2rgba(cfg.nColor, .55); c.shadowBlur = 18; }
      fitText(c, m.nt, tx, ny, tw);
      c.shadowBlur = 0;
    } else {
      // ---- القالب 2: شريط نيون مع وسم الترحيب ----
      const R = bh / 2;
      c.save();
      if (cfg.glow) { c.shadowColor = hex2rgba(ac, .85); c.shadowBlur = 44; }
      rrect(c, x0, y0, bw, bh, R); c.fillStyle = hex2rgba(cfg.bg, Math.max(bgA, 0.35)); c.fill();
      c.restore();
      const g = c.createLinearGradient(x0, 0, x0 + bw, 0); g.addColorStop(0, ac); g.addColorStop(0.5, ac2); g.addColorStop(1, ac);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .9); c.shadowBlur = 16; } c.lineWidth = 4; c.strokeStyle = g; rrect(c, x0 + 2, y0 + 2, bw - 4, bh - 4, R); c.stroke(); c.restore();
      if (cfg.shine) { c.save(); rrect(c, x0, y0, bw, bh, R); c.clip(); const sp = ((t * 0.5) % 2.4) / 2.4, sx = x0 - 200 + sp * (bw + 400); const sg = c.createLinearGradient(sx, 0, sx + 180, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.2)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(sx, y0, 180, bh); c.restore(); }
      // وسم الترحيب فوق الشريط
      c.font = fontCss(cfg.wFont, m.ws * 0.82, cfg.wBold); c.direction = m.rtlW ? 'rtl' : 'ltr';
      const cw = Math.min(bw - 30, c.measureText(m.wt).width + m.ws * 1.8), ch = Math.round(m.ws * 1.3), cyy = y0 - ch * 0.15;
      const cg = c.createLinearGradient(-cw / 2, 0, cw / 2, 0); cg.addColorStop(0, ac); cg.addColorStop(1, ac2);
      c.save(); if (cfg.glow) { c.shadowColor = hex2rgba(ac, .6); c.shadowBlur = 16; } rrect(c, -cw / 2, cyy - ch / 2, cw, ch, ch / 2); c.fillStyle = cg; c.fill(); c.restore();
      c.textAlign = 'center'; c.fillStyle = cfg.wColor; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 4;
      fitText(c, m.wt, 0, cyy + 1, cw - m.ws * 0.9); c.shadowBlur = 0;
      // الاسم
      c.direction = m.rtlN ? 'rtl' : 'ltr'; c.font = fontCss(cfg.nFont, m.ns, cfg.nBold); c.fillStyle = cfg.nColor;
      if (cfg.glow) { c.shadowColor = hex2rgba(cfg.nColor, .7); c.shadowBlur = 22; }
      fitText(c, m.nt, 0, y0 + bh / 2 + m.ws * 0.12, bw - pad * 2.6); c.shadowBlur = 0;
    }
    // شرارات
    if (cfg.sparkle) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const ph = ((t * 0.7 + i / n) % 1), sx = (Math.sin(i * 12.9898) * 0.5 + 0.5) * bw - bw / 2, sy = (Math.sin(i * 78.233 + 1.7) * 0.5 + 0.5) * bh - bh / 2 + (tpl === 2 ? m.ws * 0.45 : 0) - ph * bh * 0.35;
        const r = (6 + (i % 3) * 3) * Math.sin(ph * Math.PI);
        if (r > 0.5) { c.save(); c.globalAlpha *= 0.9; c.fillStyle = i % 2 ? ac : '#ffffff'; star4(c, sx, sy, r); c.fill(); c.restore(); }
      }
    }
    c.restore();
    return box;
  }
  function fitText(c, s, x, y, maxW) {
    const w = c.measureText(s).width;
    if (w > maxW && maxW > 10) { c.save(); c.translate(x, y); c.scale(maxW / w, 1); c.fillText(s, 0, 0); c.restore(); }
    else c.fillText(s, x, y);
  }

  /* حالة الحركة: p = 0..1 داخل مرحلة الدخول، ثم ثبات، ثم خروج */
  const IN = 0.7, OUT = 0.5;
  function animState(tt, dur) {
    const total = IN + dur + OUT; const o = { a: 1, k: 1, dx: 0, dy: 0, t: tt };
    const sdir = cfg.y < H / 2 ? -1 : 1, off = (sdir * 1) * 220;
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
  const queue = []; let active = null, lastBox = null, recent = {};
  function startNext(now) {
    const q = queue.shift(); if (!q) return;
    active = { name: q.name, test: !!q.test, t0: now, dur: clamp(+cfg.dur || 7, 2, 30) };
    if (cfg.snd) chime(!q.test);
  }
  function advance(now) {
    if (active && (now - active.t0) / 1000 > IN + active.dur + OUT) active = null;
    if (!active && queue.length) startNext(now);
  }
  function fire(name, o) {
    o = o || {};
    if (!cfg.on && !o.test) return;
    const nm = String(name || '').trim(); const k = nm.toLowerCase();
    if (!o.test) { const now = Date.now(); if (recent[k] && now - recent[k] < 180000) return; recent[k] = now; }
    if (queue.length > 12) queue.shift();
    queue.push({ name: nm || L('متابع جديد', 'New follower'), test: !!o.test });
  }
  /* مفتاح الرسم: preview=true في قماش المعاينة. تنبيه التجربة لا يُرسم في خرج البث أبداً */
  function draw(c, preview) {
    try {
      const now = performance.now(); advance(now);
      if (!active) return;
      if (active.test && !preview) return;
      const tt = (now - active.t0) / 1000;
      lastBox = paint(c, active.name, animState(tt, active.dur));
    } catch (e) {}
  }

  /* نغمة قصيرة: التنبيه الحقيقي يذهب لمسار البث، والتجربة تُسمَع عندك فقط */
  const MEL = [[659, 880, 1175], [523, 659, 784, 1047], [784, 988, 1319, 1568]];
  function chime(real) {
    try {
      if (typeof getMixer !== 'function') return;
      const mx = getMixer(), c = mx.ctx; if (c.state === 'suspended') c.resume();
      const out = real ? mx.live : mx.mon, vol = clamp((+cfg.vol || 70) / 100, 0, 1) * 0.5;
      const notes = MEL[clamp((+cfg.sndT || 1) - 1, 0, 2)], t0 = c.currentTime + 0.02;
      notes.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), t = t0 + i * 0.11;
        o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.6);
      });
    } catch (e) {}
  }

  /* ---------------------------------------------------------------
     بنل الإعدادات
     --------------------------------------------------------------- */
  let root = null, pv = null, pctx = null, pvLoop = 0, drag = null, guides = null, testName = '';
  const SAMPLES = ['Ahmad', 'سلطان', 'Reem_Gamer', 'أبو خالد', 'Luna', 'Nour'];
  const POS = [[0.2, 0.14], [0.5, 0.14], [0.8, 0.14], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.86], [0.5, 0.86], [0.8, 0.86]];
  const ANIMS = [['drop', 'سقوط مرتد', 'Bounce drop'], ['pop', 'ظهور مكبّر', 'Pop'], ['slide', 'انزلاق جانبي', 'Slide'], ['fade', 'تلاشي', 'Fade']];

  const ico = n => (typeof ic === 'function' ? ic(n, 16) : '');
  function fontGrid(id, cur, group) {
    const list = FONTS.filter(o => o.g === group);
    return `<div class="al-fgrid" data-fg="${id}">${list.map(o => `<button type="button" class="al-fb${o.f === cur ? ' on' : ''}" data-f="${E(o.f)}" style="font-family:'${E(o.f)}','Segoe UI',Tahoma,sans-serif">${E(o.ar ? 'أهلاً بك' : 'Hello')}<small>${E(o.l)}</small></button>`).join('')}</div>`;
  }
  function seg(id, items, cur) { return `<div class="al-seg" data-sg="${id}">${items.map(([v, a, e]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${E(L(a, e))}</button>`).join('')}</div>`; }
  function rng(id, label, min, max, step, val, unit) { return `<label class="al-r"><span>${E(label)}<b id="al_${id}_v">${val}${unit || ''}</b></span><input type="range" id="al_${id}" data-k="${id}" min="${min}" max="${max}" step="${step}" value="${val}" data-u="${unit || ''}"></label>`; }
  function clr(id, label) { return `<label class="al-c"><span>${E(label)}</span><input type="color" data-k="${id}" value="${E(cfg[id])}"></label>`; }
  function chk(id, label) { return `<label class="al-k"><input type="checkbox" data-k="${id}" ${cfg[id] ? 'checked' : ''}><i></i><span>${E(label)}</span></label>`; }

  function build() {
    const el = document.createElement('div'); el.className = 'overlay al-ov'; el.id = 'alPanel';
    el.innerHTML = `
    <div class="al-box" role="dialog" aria-modal="true">
      <div class="al-head">
        <span class="al-ttl"><i class="al-bell">${ico('bell')}</i><b>${E(L('التنبيهات', 'Alerts'))}</b><em>${E(L('تنبيه المتابعة الجديد', 'New follower alert'))}</em></span>
        <label class="al-k al-master"><input type="checkbox" data-k="on" ${cfg.on ? 'checked' : ''}><i></i><span>${E(L('تفعيل التنبيه في البث', 'Enable in stream'))}</span></label>
        <button type="button" class="icon-btn" id="alX" aria-label="close">${ico('x') || '✕'}</button>
      </div>
      <div class="al-body">
        <aside class="al-side">
          <div class="al-card">
            <div class="al-cap">${E(L('مربع التجربة', 'Test box'))}<small>${E(L('اسحب التنبيه لتحديد مكانه', 'Drag the alert to place it'))}</small></div>
            <div class="al-pvw"><canvas id="alPv" width="640" height="360"></canvas><span class="al-live" id="alLiveTag"></span></div>
            <div class="al-test">
              <input type="text" id="alName" maxlength="30" spellcheck="false" placeholder="${E(L('اسم تجريبي للمتابع', 'Test follower name'))}">
              <button type="button" class="dbtn primary" id="alTest">${ico('play')}<span>${E(L('تجربة', 'Test'))}</span></button>
            </div>
            <div class="al-hint">${E(L('التجربة تظهر هنا فقط (وفي المعاينة قبل بدء البث) ولا تصل للمشاهدين أبداً. عند متابعة أي شخص لقناتك يظهر التنبيه في البث باسم حسابه الحقيقي.', 'Tests appear only here (and in the preview before going live), never to viewers. When someone follows your channel the alert shows in the stream with their real account name.'))}</div>
          </div>
          <div class="al-card">
            <div class="al-cap">${E(L('الباقات (القوالب)', 'Packages (templates)'))}</div>
            <div class="al-tpls">
              <button type="button" class="al-tpl${+cfg.tpl === 1 ? ' on' : ''}" data-t="1"><canvas width="240" height="110" data-tp="1"></canvas><b>${E(L('الباقة 1 · بطاقة زجاجية', 'Package 1 · Glass card'))}</b><small>${E(L('شارة دائرية ولمعان', 'Round badge + shine'))}</small></button>
              <button type="button" class="al-tpl${+cfg.tpl === 2 ? ' on' : ''}" data-t="2"><canvas width="240" height="110" data-tp="2"></canvas><b>${E(L('الباقة 2 · شريط نيون', 'Package 2 · Neon banner'))}</b><small>${E(L('وسم ترحيب وإضاءة', 'Welcome tag + glow'))}</small></button>
            </div>
          </div>
        </aside>
        <div class="al-main" id="alMain">
          <section class="al-sec"><h3>${E(L('الكلام', 'Text'))}</h3>
            <label class="al-f"><span>${E(L('رسالة الترحيب', 'Welcome message'))}</span><input type="text" data-k="welcome" maxlength="80" value="${E(cfg.welcome)}" spellcheck="false"></label>
            <div class="al-note">${E(L('اسم المتابع يظهر تلقائياً من حسابه. يمكنك كتابة {name} داخل الترحيب لعرض الاسم فيه أيضاً.', 'The follower name is filled in automatically from their account. You can also write {name} in the welcome text.'))}</div>
            <label class="al-f"><span>${E(L('صيغة الاسم (زخرفة حوله)', 'Name format (ornaments)'))}</span><input type="text" data-k="nameFmt" maxlength="40" value="${E(cfg.nameFmt)}" spellcheck="false"></label>
            <div class="al-chips" id="alOrn">${ORN.map(o => `<button type="button" data-o="${E(o)}">${E(o.replace('{name}', L('الاسم', 'Name')))}</button>`).join('')}</div>
            <div class="al-lbl">${E(L('زخرفة حروف الاسم', 'Name letter style'))}</div>
            <div class="al-chips" id="alTf">${TFS.map(x => `<button type="button" data-v="${x[0]}" class="${cfg.nameTf === x[0] ? 'on' : ''}">${E(L(x[1], x[2]))}</button>`).join('')}</div>
          </section>
          <section class="al-sec"><h3>${E(L('خط الترحيب', 'Welcome font'))}</h3>
            <div class="al-sub">${E(L('عربية', 'Arabic'))}</div>${fontGrid('wFont', cfg.wFont, 'ar')}
            <div class="al-sub">${E(L('إنجليزية مزخرفة', 'English display'))}</div>${fontGrid('wFont', cfg.wFont, 'en')}
            <div class="al-sub">${E(L('خطوط النظام (بدون إنترنت)', 'System fonts (offline)'))}</div>${fontGrid('wFont', cfg.wFont, 'sys')}
            <div class="al-row">${rng('wSize', L('الحجم', 'Size'), 12, 90, 1, cfg.wSize, 'px')}${clr('wColor', L('لون الكلام', 'Text color'))}${chk('wBold', L('عريض', 'Bold'))}</div>
          </section>
          <section class="al-sec"><h3>${E(L('خط اسم المتابع', 'Follower name font'))}</h3>
            <div class="al-sub">${E(L('عربية', 'Arabic'))}</div>${fontGrid('nFont', cfg.nFont, 'ar')}
            <div class="al-sub">${E(L('إنجليزية مزخرفة', 'English display'))}</div>${fontGrid('nFont', cfg.nFont, 'en')}
            <div class="al-sub">${E(L('خطوط النظام (بدون إنترنت)', 'System fonts (offline)'))}</div>${fontGrid('nFont', cfg.nFont, 'sys')}
            <div class="al-row">${rng('nSize', L('الحجم', 'Size'), 16, 150, 1, cfg.nSize, 'px')}${clr('nColor', L('لون الاسم', 'Name color'))}${chk('nBold', L('عريض', 'Bold'))}</div>
          </section>
          <section class="al-sec"><h3>${E(L('الشكل والألوان', 'Look & colors'))}</h3>
            <div class="al-row">${clr('accent', L('اللون الرئيسي', 'Main accent'))}${clr('accent2', L('اللون الثاني', 'Second accent'))}${clr('bg', L('لون الخلفية', 'Background'))}</div>
            <div class="al-row">${rng('bgA', L('شفافية الخلفية', 'Background opacity'), 0, 100, 1, cfg.bgA, '%')}${rng('scale', L('حجم التنبيه', 'Alert size'), 40, 250, 5, cfg.scale, '%')}</div>
            <div class="al-row">${chk('glow', L('توهّج', 'Glow'))}${chk('shine', L('لمعان متحرك', 'Moving shine'))}${chk('sparkle', L('شرارات', 'Sparkles'))}</div>
          </section>
          <section class="al-sec"><h3>${E(L('الحركة والمدة', 'Animation & duration'))}</h3>
            <div class="al-lbl">${E(L('حركة الظهور', 'Entrance animation'))}</div>${seg('anim', ANIMS, cfg.anim)}
            <div class="al-row">${rng('dur', L('مدة بقاء التنبيه', 'Stay duration'), 2, 20, 1, cfg.dur, 's')}</div>
          </section>
          <section class="al-sec"><h3>${E(L('الصوت', 'Sound'))}</h3>
            <div class="al-row">${chk('snd', L('نغمة عند المتابعة (تصل للمشاهدين)', 'Chime on follow (heard by viewers)'))}</div>
            <div class="al-lbl">${E(L('النغمة', 'Chime'))}</div>${seg('sndT', [[1, 'نغمة 1', 'Chime 1'], [2, 'نغمة 2', 'Chime 2'], [3, 'نغمة 3', 'Chime 3']], cfg.sndT)}
            <div class="al-row">${rng('vol', L('مستوى الصوت', 'Volume'), 0, 100, 1, cfg.vol, '%')}</div>
          </section>
          <section class="al-sec"><h3>${E(L('الموضع', 'Position'))}</h3>
            <div class="al-posrow">
              <div class="al-pgrid" id="alPos">${POS.map((p, i) => `<button type="button" data-i="${i}" aria-label="pos ${i + 1}"></button>`).join('')}</div>
              <div class="al-xy">
                <label class="al-f"><span>X</span><input type="number" id="alX_" min="0" max="${W}" value="${Math.round(cfg.x)}"></label>
                <label class="al-f"><span>Y</span><input type="number" id="alY_" min="0" max="${H}" value="${Math.round(cfg.y)}"></label>
              </div>
              <div class="al-note">${E(L('يمكنك أيضاً سحب التنبيه مباشرة داخل مربع التجربة، وسيلتصق بالمنتصف والحواف.', 'You can also drag the alert inside the test box; it snaps to center and edges.'))}</div>
            </div>
          </section>
        </div>
      </div>
      <div class="al-foot"><button type="button" class="dbtn" id="alReset">${E(L('استعادة الافتراضي', 'Reset to default'))}</button><span class="sp"></span><button type="button" class="dbtn primary" id="alDone">${E(L('تم', 'Done'))}</button></div>
    </div>`;
    document.body.appendChild(el);
    return el;
  }

  const setVal = (k, v) => { cfg[k] = v; touch(); };
  function syncPanel() {
    if (!root) return;
    root.querySelectorAll('[data-fg]').forEach(g => g.querySelectorAll('.al-fb').forEach(b => b.classList.toggle('on', b.dataset.f === cfg[g.dataset.fg])));
    const xi = root.querySelector('#alX_'), yi = root.querySelector('#alY_'); if (xi && document.activeElement !== xi) xi.value = Math.round(cfg.x); if (yi && document.activeElement !== yi) yi.value = Math.round(cfg.y);
  }

  function bind() {
    root.addEventListener('input', e => {
      const t = e.target, k = t.dataset && t.dataset.k; if (!k) return;
      if (t.type === 'checkbox') setVal(k, t.checked);
      else if (t.type === 'range') { setVal(k, +t.value); const o = root.querySelector('#al_' + k + '_v'); if (o) o.textContent = t.value + (t.dataset.u || ''); }
      else if (t.type === 'color') setVal(k, t.value);
      else setVal(k, t.value);
    });
    root.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.k && t.type === 'checkbox') setVal(t.dataset.k, t.checked); });
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const fg = b.closest('[data-fg]'); if (fg && b.dataset.f) { setVal(fg.dataset.fg, b.dataset.f); loadFont(b.dataset.f); syncPanel(); return; }
      const sg = b.closest('[data-sg]'); if (sg) { setVal(sg.dataset.sg, sg.dataset.sg === 'anim' ? b.dataset.v : +b.dataset.v); sg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (sg.dataset.sg === 'sndT') chime(false); return; }
      if (b.closest('#alTf')) { setVal('nameTf', b.dataset.v); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
      if (b.closest('#alOrn')) { setVal('nameFmt', b.dataset.o); const i = root.querySelector('[data-k="nameFmt"]'); if (i) i.value = b.dataset.o; return; }
      if (b.closest('#alPos')) { const p = POS[+b.dataset.i]; setVal('x', Math.round(W * p[0])); setVal('y', Math.round(H * p[1])); syncPanel(); return; }
      if (b.classList.contains('al-tpl')) { setVal('tpl', +b.dataset.t); root.querySelectorAll('.al-tpl').forEach(x => x.classList.toggle('on', x === b)); return; }
    });
    const xi = root.querySelector('#alX_'), yi = root.querySelector('#alY_');
    xi.oninput = () => { setVal('x', clamp(+xi.value || 0, 0, W)); }; yi.oninput = () => { setVal('y', clamp(+yi.value || 0, 0, H)); };
    root.querySelector('#alTest').onclick = () => { fire(root.querySelector('#alName').value.trim() || SAMPLES[Math.floor(Math.random() * SAMPLES.length)], { test: true }); };
    root.querySelector('#alName').onkeydown = e => { if (e.key === 'Enter') root.querySelector('#alTest').click(); };
    root.querySelector('#alX').onclick = root.querySelector('#alDone').onclick = close;
    root.onmousedown = e => { if (e.target === root) close(); };
    root.querySelector('#alReset').onclick = () => { Object.assign(cfg, DEF); touch(); loadFont(cfg.wFont); loadFont(cfg.nFont); const keep = root; close(); keep.remove(); root = null; open(); };
    // سحب التنبيه داخل مربع التجربة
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

  let pvBox = null;
  function pvFrame() {
    pvLoop = 0; if (!root || !root.classList.contains('open')) return;
    try {
      const c = pctx, sc = 0.5; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 360);
      // خلفية تشبه المشهد الحالي
      let b0 = '#2a0b14', b1 = '#160a0d'; try { const s = cur(); if (s && s.bg) { b0 = s.bg[0]; b1 = s.bg[1]; } } catch (e) {}
      const g = c.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, b0); g.addColorStop(1, b1); c.fillStyle = g; c.fillRect(0, 0, 640, 360);
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * 80, 0); c.lineTo(i * 80, 360); c.stroke(); } for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(0, i * 72); c.lineTo(640, i * 72); c.stroke(); }
      c.setTransform(sc, 0, 0, sc, 0, 0);
      const nm = (root.querySelector('#alName').value.trim()) || testName || L('اسم المتابع', 'Follower name');
      const now = performance.now(); advance(now);
      let box;
      const tag = root.querySelector('#alLiveTag');
      if (active && active.test) { box = paint(c, active.name, animState((now - active.t0) / 1000, active.dur)); tag.textContent = L('تشغيل التجربة…', 'Playing test…'); }
      else { box = paint(c, nm, { a: 1, k: 1, t: now / 1000 }); tag.textContent = ''; }
      pvBox = box;
      if (guides) { c.strokeStyle = 'rgba(255,80,160,.9)'; c.lineWidth = 2; c.setLineDash([10, 8]); if (guides.x) { c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); } if (guides.y) { c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); } c.setLineDash([]); }
      // تحديث صور القوالب المصغّرة (ثابتة)
    } catch (e) {}
    pvLoop = requestAnimationFrame(pvFrame);
  }
  function paintThumbs() {
    if (!root) return;
    root.querySelectorAll('canvas[data-tp]').forEach(cv => {
      const c = cv.getContext('2d'), keep = { tpl: cfg.tpl, x: cfg.x, y: cfg.y, scale: cfg.scale }, kl = layoutCache; layoutCache = null;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 240, 110); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, 240, 110);
      cfg.tpl = +cv.dataset.tp; cfg.x = W / 2; cfg.y = H / 2; cfg.scale = 100;
      const k = Math.min(240 / 760, 110 / 300); c.setTransform(k, 0, 0, k, (240 - W * k) / 2 + 0, (110 - H * k) / 2);
      try { c.save(); c.beginPath(); c.rect(0, 0, W, H); paint(c, 'Ahmad', { a: 1, k: 1, t: 0.3 }); c.restore(); } catch (e) {}
      cfg.tpl = keep.tpl; cfg.x = keep.x; cfg.y = keep.y; cfg.scale = keep.scale; layoutCache = kl;
    });
  }

  function open() {
    if (!root) { root = build(); bind(); }
    FONTS.forEach(o => loadFont(o.f));                       // لمعاينة كل الخطوط في القوائم
    root.classList.add('open'); syncPanel();
    const nm = root.querySelector('#alName'); if (!nm.value) nm.value = '';
    paintThumbs(); setTimeout(paintThumbs, 1200); setTimeout(paintThumbs, 3500);
    if (!pvLoop) pvLoop = requestAnimationFrame(pvFrame);
    root._th = setInterval(paintThumbs, 2500);
  }
  function close() { if (!root) return; root.classList.remove('open'); clearInterval(root._th); if (pvLoop) { cancelAnimationFrame(pvLoop); pvLoop = 0; } try { LS.set(KEY, JSON.stringify(cfg)); } catch (e) {} }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root && root.classList.contains('open')) close(); });

  /* ربط زر «التنبيهات» */
  function wire() {
    const b = document.getElementById('cpAlerts'); if (!b) return;
    b.disabled = false; b.classList.remove('cbtn-soon'); const tag = b.querySelector('.soon-tag'); if (tag) tag.remove();
    b.onclick = open;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  setTimeout(wire, 600);

  window.SEAlerts = { fire, draw, open, close, cfg: () => cfg, test: n => fire(n || 'Ahmad', { test: true }), fonts: FONTS };
})();
