'use strict';
/* ============================================================
   مؤثرات صوت الواجهة (v4.2)
   - أصوات مُركَّبة بالكامل بـ Web Audio (بدون ملفات): نقرة ناعمة، تبديل، تنقل بين الأقسام، تغيير المشهد،
     إضافة / حذف، بدء البث وإنهاؤه، تنبيه، وخطأ — مع صدى خفيف وضاغط يمنع التشويش.
   - تُسمع في سماعاتك فقط ولا تدخل البث أبداً (سياق صوت منفصل عن خلاط البث).
   - الإعدادات ← عام ← «مؤثرات الصوت»: تشغيل/كتم، مستوى الصوت، وخيار تشغيلها أثناء البث (مغلق افتراضياً).
   لحذف الميزة: احذف هذا الملف وسطر <script src="sfx.js"> من index.html.
   ============================================================ */
(() => {
  const K_ON = 'se_sfx_on', K_VOL = 'se_sfx_vol', K_LIVE = 'se_sfx_live';
  const $s = id => document.getElementById(id);

  Object.assign(I18N.ar, {
    sfxT: 'مؤثرات الصوت', sfxS: 'أصوات خفيفة عند الضغط والتنقل وبدء البث. تُسمع في سماعاتك فقط.',
    sfxOn: 'تشغيل مؤثرات الصوت', sfxVol: 'مستوى المؤثرات', sfxLive: 'تشغيلها أثناء البث',
    sfxLiveNote: 'مغلق افتراضياً حتى لا يلتقطها «صوت سطح المكتب» ويسمعها المشاهدون.',
    sfxTest: 'جرّب الصوت', sfxMuted: 'مؤثرات الصوت متوقفة'
  });
  Object.assign(I18N.en, {
    sfxT: 'Sound effects', sfxS: 'Soft sounds for clicks, navigation and going live. Heard in your headphones only.',
    sfxOn: 'Enable sound effects', sfxVol: 'Effects volume', sfxLive: 'Play while live',
    sfxLiveNote: 'Off by default so desktop audio does not pick them up and viewers do not hear them.',
    sfxTest: 'Test sound', sfxMuted: 'Sound effects are off'
  });

  /* ---------- الحالة (محفوظة) ---------- */
  const st = {
    on: LS.get(K_ON, '1') !== '0',
    vol: Math.min(100, Math.max(0, parseInt(LS.get(K_VOL, '60'), 10) || 0)),
    live: LS.get(K_LIVE, '0') === '1'
  };
  const isLive = () => document.body.classList.contains('live');

  /* ---------- محرك الصوت ---------- */
  let ctx = null, master = null, verb = null, verbSend = null, noiseBuf = null;
  function boot() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch (e) { return null; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    master = ctx.createGain(); master.gain.value = 1;
    master.connect(comp); comp.connect(ctx.destination);
    // صدى قصير ناعم (استجابة مولَّدة)
    const len = Math.floor(ctx.sampleRate * 0.9), imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = ctx.createConvolver(); verb.buffer = imp;
    verbSend = ctx.createGain(); verbSend.gain.value = 0.22;
    verb.connect(verbSend); verbSend.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return ctx;
  }
  const level = () => Math.pow(st.vol / 100, 1.6);   // منحنى طبيعي للمستوى

  /* نغمة واحدة: f→f2 (انزلاق)، مغلّف سريع الهجوم وانحلال أُسّي، جزء منها يذهب للصدى */
  function tone(o) {
    const c = ctx, t0 = c.currentTime + (o.at || 0), d = o.d || 0.12;
    const osc = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + d * 0.9);
    lp.type = 'lowpass'; lp.frequency.value = o.lp || 6500; lp.Q.value = 0.4;
    const peak = (o.g || 0.3) * level();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(lp); lp.connect(g); g.connect(master);
    if (o.verb) { const s = c.createGain(); s.gain.value = o.verb; g.connect(s); s.connect(verb); }
    osc.start(t0); osc.stop(t0 + d + 0.05);
  }
  /* جرس: أساس + جزء علوي (2.01×) أخف، يعطي رنيناً نظيفاً */
  function bell(f, at, g, d) {
    tone({ f, at, g: g * 0.9, d: d || 0.55, a: 0.004, verb: 0.9 });
    tone({ f: f * 2.01, at, g: g * 0.28, d: (d || 0.55) * 0.55, a: 0.003, verb: 0.9 });
  }
  /* ضجيج مفلتر يتحرك (شفطة) */
  function swish(at, d, f1, f2, g) {
    const c = ctx, t0 = c.currentTime + (at || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(f1, t0); bp.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    const gn = c.createGain(), peak = g * level();
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + d * 0.35);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(bp); bp.connect(gn); gn.connect(master);
    src.start(t0); src.stop(t0 + d + 0.05);
  }

  const SOUNDS = {
    click:  () => { tone({ f: 1500, f2: 900, d: 0.04, g: 0.2, type: 'triangle', lp: 4200 }); },
    tab:    () => { tone({ f: 660, d: 0.07, g: 0.16, lp: 3800 }); tone({ f: 990, at: 0.045, d: 0.1, g: 0.14, lp: 3800, verb: 0.4 }); },
    on:     () => { tone({ f: 620, f2: 1040, d: 0.11, g: 0.22, lp: 4800, verb: 0.3 }); },
    off:    () => { tone({ f: 980, f2: 560, d: 0.11, g: 0.2, lp: 3600 }); },
    scene:  () => { swish(0, 0.24, 500, 3200, 0.16); tone({ f: 520, f2: 780, d: 0.16, g: 0.14, lp: 3500, verb: 0.5 }); },
    add:    () => { tone({ f: 659, d: 0.11, g: 0.22, verb: 0.5 }); tone({ f: 988, at: 0.065, d: 0.2, g: 0.2, verb: 0.6 }); },
    remove: () => { tone({ f: 440, f2: 180, d: 0.17, g: 0.24, type: 'triangle', lp: 1800 }); },
    drop:   () => { tone({ f: 330, f2: 250, d: 0.09, g: 0.22, type: 'triangle', lp: 1500 }); },
    notify: () => { bell(1319, 0, 0.17, 0.5); bell(1976, 0.09, 0.12, 0.55); },
    error:  () => { tone({ f: 233, d: 0.14, g: 0.22, type: 'square', lp: 1100 }); tone({ f: 196, at: 0.15, d: 0.2, g: 0.22, type: 'square', lp: 1000 }); },
    live:   () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, i * 0.085, 0.2, 0.7)); swish(0, 0.34, 400, 4200, 0.1); bell(2093, 0.36, 0.1, 0.9); },
    end:    () => { [1046.5, 783.99, 659.25, 523.25].forEach((f, i) => bell(f, i * 0.1, 0.17, 0.6)); },
    test:   () => { SOUNDS.on(); setTimeout(() => SOUNDS.notify(), 160); }
  };
  const ALWAYS_LIVE = { live: 1, end: 1, test: 1 };   // تعمل حتى أثناء البث (لحظة البدء/الإنهاء)
  const last = {};
  function play(name, force) {
    if (!SOUNDS[name]) return;
    if (!force && !st.on) return;
    if (!force && isLive() && !st.live && !ALWAYS_LIVE[name]) return;
    if (st.vol <= 0 && !force) return;
    const now = performance.now();
    if (!force && last[name] && now - last[name] < 55) return;   // بدون تكرار متداخل
    last[name] = now;
    if (!boot()) return;
    try { SOUNDS[name](); } catch (e) {}
  }
  window.SFX = { play, get on() { return st.on; }, state: st };

  /* ---------- ربط الأحداث (بدون تعديل بقية الملفات) ---------- */
  // أول لمسة تفتح محرك الصوت (سياسة المتصفح)
  const warm = () => { boot(); document.removeEventListener('pointerdown', warm, true); };
  document.addEventListener('pointerdown', warm, true);

  const SEL_CLICK = 'button, [role=button], .tn, .scene, .src, .home-tile, .hm-tile, label.k-toggle, .tc-prev, .lang-cards > *, .theme-cards > *';
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest(SEL_CLICK);
    if (!el || el.disabled || el.closest('#toast')) return;
    if (el.id === 'go') return;                                   // البث له صوته الخاص
    if (el.matches('label.k-toggle')) return;                     // التبديل يعزف on/off
    if (el.matches('.scene')) return;                             // المشهد يعزف scene
    if (el.closest('#addScene, #addSrc')) return play('add');
    if (el.closest('#scDel, #srcDel')) return play('remove');
    if (el.closest('[data-mtab], #kTabs, .k-tabs, .gd-nav')) return play('tab');
    play('click');
  }, true);
  document.addEventListener('change', e => {
    const i = e.target;
    if (i && i.matches && i.matches('input[type=checkbox]') && !i.closest('#sfxCard')) play(i.checked ? 'on' : 'off');
  }, true);

  // تغيير المشهد
  const wrapScene = () => {
    if (typeof window.switchScene !== 'function' || window.switchScene._sfx) return;
    const orig = window.switchScene;
    const w = function () { play('scene'); return orig.apply(this, arguments); };
    w._sfx = true; window.switchScene = w;
  };
  wrapScene();

  // سحب وإفلات العناصر
  new MutationObserver(() => { if (!document.body.classList.contains('sx-dragging') && SFX._dragged) { SFX._dragged = false; play('drop'); } else if (document.body.classList.contains('sx-dragging')) SFX._dragged = true; })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // بدء/إنهاء البث
  let wasLive = isLive();
  new MutationObserver(() => {
    const now = isLive();
    if (now === wasLive) return; wasLive = now;
    play(now ? 'live' : 'end');
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // الرسائل المنبثقة (toast): تنبيه عادي أو خطأ حسب النص
  const toastEl = $s('toast');
  if (toastEl) {
    const ERR = /(خطأ|فشل|تعذ|لا يمكن|غير صالح|ممنوع|error|fail|could not|cannot|can't|invalid|denied|refused|unable)/i;
    let lastTxt = '';
    new MutationObserver(() => {
      if (toastEl.style.display === 'none' || !toastEl.textContent) { lastTxt = ''; return; }
      if (toastEl.textContent === lastTxt) return; lastTxt = toastEl.textContent;
      play(ERR.test(lastTxt) ? 'error' : 'notify');
    }).observe(toastEl, { attributes: true, attributeFilter: ['style'], childList: true, characterData: true, subtree: true });
  }

  /* ---------- بطاقة الإعدادات: الإعدادات ← عام ← مؤثرات الصوت ---------- */
  function buildCard() {
    const host = $s('mGeneral'); if (!host || $s('sfxCard')) return;
    const sec = document.createElement('section');
    sec.className = 'sp-card'; sec.id = 'sfxCard';
    sec.innerHTML =
      '<header><span class="sp-ic"><i data-ic="volume"></i></span><span class="sp-t"><b data-i="sfxT"></b><small data-i="sfxS"></small></span></header>' +
      '<div class="sfx-rows">' +
        '<label class="k-toggle pg-tg"><input type="checkbox" id="sfxOn"><span class="k-sw"></span><b data-i="sfxOn"></b></label>' +
        '<div class="sfx-vol"><span class="sfx-vl" data-i="sfxVol"></span><div class="rg"><input type="range" id="sfxVol" min="0" max="100" step="1"><output id="sfxVolO"></output></div>' +
        '<button type="button" class="sbtn" id="sfxTest"><i data-ic="play"></i><span data-i="sfxTest"></span></button></div>' +
        '<label class="k-toggle pg-tg"><input type="checkbox" id="sfxLive"><span class="k-sw"></span><b data-i="sfxLive"></b></label>' +
        '<small class="sfx-note" data-i="sfxLiveNote"></small>' +
      '</div>';
    host.appendChild(sec);
    const on = $s('sfxOn'), vol = $s('sfxVol'), vo = $s('sfxVolO'), lv = $s('sfxLive');
    const paint = () => {
      on.checked = st.on; vol.value = st.vol; vo.textContent = st.vol + '%'; lv.checked = st.live;
      vol.style.setProperty('--p', st.vol + '%');
      sec.classList.toggle('sfx-off', !st.on);
      vol.disabled = lv.disabled = !st.on;
    };
    on.addEventListener('change', () => { st.on = on.checked; LS.set(K_ON, st.on ? '1' : '0'); paint(); if (st.on) play('on', true); });
    vol.addEventListener('input', () => { st.vol = +vol.value; LS.set(K_VOL, String(st.vol)); paint(); });
    vol.addEventListener('change', () => play('click', true));
    lv.addEventListener('change', () => { st.live = lv.checked; LS.set(K_LIVE, st.live ? '1' : '0'); paint(); });
    $s('sfxTest').addEventListener('click', () => play('test', true));
    paint();
    try { paintIcons(); applyI18n(); } catch (e) {}
  }
  buildCard();
})();
