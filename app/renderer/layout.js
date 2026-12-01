'use strict';
/* ============================================================
   v3.3 — تخطيط حر بالكامل (للشاشات العريضة):
   - كل لوحة (شات Kick · المعاينة · التحكم · المشاهد · العناصر · الخلاط · الجلسة) تتحرك بسحب شريط عنوانها
     وتتغير بسحب أي حافة أو زاوية منها.
   - الأماكن والأحجام تُحفظ تلقائياً (كنسبة من حجم النافذة فتتكيف مع أي شاشة).
   - زر الإعادة في شريط المعاينة (أو دبل-كليك على شريط عنوان أي لوحة) يرجّع الترتيب الافتراضي.
   - زر القفل يثبّت كل شيء.
   في الشاشة العامودية / النافذة الضيقة يُستخدم الترتيب العامودي التلقائي.
   ============================================================ */
(() => {
  Object.assign(I18N.ar, { layoutResetT: 'إعادة ترتيب اللوحات وأحجامها للوضع الافتراضي', layoutLockT: 'قفل / فتح تخطيط اللوحات' });
  Object.assign(I18N.en, { layoutResetT: 'Reset panel layout and sizes', layoutLockT: 'Lock / unlock panel layout' });

  const studio = document.querySelector('.studio'); if (!studio) return;
  const byId = id => document.getElementById(id);
  const KEY = 'se_free_v33';
  const PANELS = [
    { id: 'colKick',   head: '.dock-head' },
    { id: 'stageWrap', head: '.stage-bar', el: document.querySelector('.stage-wrap') },
    { id: 'ctrlPanel', head: '.cp-head' },
    { id: 'dkMixer',   head: '.dock-head' },
    { id: 'dkSources', head: '.dock-head' },
    { id: 'dkSession', head: '.dock-head' },
    { id: 'dkScenes',  head: '.dock-head' }
  ];
  PANELS.forEach(p => { p.el = p.el || byId(p.id); });
  const list = PANELS.filter(p => p.el);
  list.forEach(p => { p.el.classList.add('fp'); p.el.dataset.fp = p.id; });

  const wide = () => matchMedia('(min-aspect-ratio:101/100) and (min-width:1101px)').matches;
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const size = () => ({ W: Math.max(1, studio.clientWidth), H: Math.max(1, studio.clientHeight) });

  /* ---------- الأماكن الافتراضية (نسب من حجم المساحة) ---------- */
  function defaults() {
    const { W } = size();
    const kw = clampN(340 / W, 0.16, 0.27), cw = clampN(300 / W, 0.15, 0.23), x0 = kw, wm = 1 - kw - cw, top = 0.62, bw = 1 - kw;
    const r = {};
    r.colKick = [0, 0, kw, 1];
    r.stageWrap = [x0, 0, wm, top];
    r.ctrlPanel = [1 - cw, 0, cw, top];
    const bot = [['dkMixer', .27], ['dkSources', .22], ['dkSession', .25], ['dkScenes', .26]];
    let x = x0; bot.forEach(([id, f]) => { r[id] = [x, top, bw * f, 1 - top]; x += bw * f; });
    return r;
  }
  let L = null;
  function load() {
    let s = null; try { s = JSON.parse(LS.get(KEY, 'null')); } catch (e) {}
    const d = defaults(); L = {};
    list.forEach(p => { const v = s && s[p.id]; L[p.id] = (Array.isArray(v) && v.length === 4 && v.every(n => typeof n === 'number' && isFinite(n))) ? v : d[p.id]; });
  }
  const save = () => LS.set(KEY, JSON.stringify(L));
  function apply(p) {
    const v = L[p.id]; if (!v) return;
    const st = p.el.style; st.setProperty('--fx', v[0].toFixed(5)); st.setProperty('--fy', v[1].toFixed(5)); st.setProperty('--fw', v[2].toFixed(5)); st.setProperty('--fh', v[3].toFixed(5));
  }
  const applyAll = () => { list.forEach(apply); try { window.dispatchEvent(new Event('resize')); } catch (e) {} };

  /* ---------- مقابض تغيير الحجم ---------- */
  const DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  list.forEach(p => DIRS.forEach(d => { const h = document.createElement('i'); h.className = 'fh'; h.dataset.d = d; p.el.appendChild(h); }));

  let zTop = 10;
  const front = p => { zTop++; p.el.style.setProperty('--fz', String(zTop)); };
  const locked = () => document.body.classList.contains('dock-locked');
  const MINW = 150, MINH = 90;

  function startOp(p, e, mode, dir) {
    e.preventDefault(); front(p);
    const { W, H } = size(), v0 = L[p.id].slice(), x0 = e.clientX, y0 = e.clientY;
    const target = e.currentTarget || e.target;
    try { target.setPointerCapture(e.pointerId); } catch (x) {}
    document.body.classList.add(mode === 'move' ? 'dock-moving' : 'dock-sizing'); p.el.classList.add('dragging');
    const mw = MINW / W, mh = MINH / H;
    const mv = ev => {
      const dx = (ev.clientX - x0) / W, dy = (ev.clientY - y0) / H;
      let [x, y, w, h] = v0;
      if (mode === 'move') { x = clampN(v0[0] + dx, 0, 1 - w); y = clampN(v0[1] + dy, 0, 1 - h); }
      else {
        if (dir.includes('e')) w = clampN(v0[2] + dx, mw, 1 - v0[0]);
        if (dir.includes('s')) h = clampN(v0[3] + dy, mh, 1 - v0[1]);
        if (dir.includes('w')) { const nx = clampN(v0[0] + dx, 0, v0[0] + v0[2] - mw); w = v0[2] + (v0[0] - nx); x = nx; }
        if (dir.includes('n')) { const ny = clampN(v0[1] + dy, 0, v0[1] + v0[3] - mh); h = v0[3] + (v0[1] - ny); y = ny; }
      }
      L[p.id] = [x, y, w, h]; apply(p);
    };
    const up = () => {
      target.removeEventListener('pointermove', mv); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up);
      document.body.classList.remove('dock-moving', 'dock-sizing'); p.el.classList.remove('dragging'); save();
      try { window.dispatchEvent(new Event('resize')); } catch (x) {}
    };
    target.addEventListener('pointermove', mv); target.addEventListener('pointerup', up); target.addEventListener('pointercancel', up);
  }

  list.forEach(p => {
    p.el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !wide()) return;
      const h = e.target.closest('.fh');
      if (h && h.parentElement === p.el) { if (!locked()) startOp(p, { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, currentTarget: h, preventDefault: () => e.preventDefault() }, 'size', h.dataset.d); return; }
      front(p);
      const head = e.target.closest(p.head); if (!head || !p.el.contains(head)) return;
      if (e.target.closest('button,select,input,textarea,label,a,.k-tabs,.k-stats,.scn-chip,.kh-tools,.tr-quick')) return;
      if (locked() || document.body.classList.contains('k-bigmode')) return;
      const tgt = head; e.preventDefault();
      let started = false; const x0 = e.clientX, y0 = e.clientY;
      const pre = ev => { if (started) return; if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 6) return; started = true; cleanup(); startOp(p, { clientX: x0, clientY: y0, pointerId: e.pointerId, currentTarget: tgt, preventDefault() {} }, 'move'); };
      const cleanup = () => { tgt.removeEventListener('pointermove', pre); tgt.removeEventListener('pointerup', cleanup); };
      try { tgt.setPointerCapture(e.pointerId); } catch (x) {}
      tgt.addEventListener('pointermove', pre); tgt.addEventListener('pointerup', cleanup);
    });
    const hd = p.el.querySelector(p.head);
    if (hd) hd.addEventListener('dblclick', e => { if (e.target.closest('button,select,input,label,a')) return; if (wide() && !locked()) reset(); });
  });

  function reset() { L = defaults(); save(); applyAll(); }

  const rb = byId('layoutReset'); if (rb) { rb.onclick = reset; try { paintIcons(rb); } catch (e) {} }
  const lb = byId('layoutLock');
  const setLock = on => { document.body.classList.toggle('dock-locked', on); if (lb) lb.classList.toggle('on', on); };
  if (lb) { try { paintIcons(lb); } catch (e) {} lb.onclick = () => { const on = !document.body.classList.contains('dock-locked'); setLock(on); LS.set('se_dock_lock', on ? '1' : '0'); }; }
  setLock(LS.get('se_dock_lock', '0') === '1');

  load(); applyAll();
  new ResizeObserver(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }).observe(studio);
  try { applyI18n(); } catch (e) {}
})();
