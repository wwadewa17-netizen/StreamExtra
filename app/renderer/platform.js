'use strict';
/* ============================================================
   اختيار منصة البث (v4.0)
   - عند فتح البرنامج: كل ما يخص Kick مخفي (شات Kick، النشاط، الإشراف، الجلسة، التنبيهات، صفحة «ربط Kick»).
   - من الإعدادات ← «منصة البث» تختار: Kick (متاح) · YouTube (قريباً) · Twitch (قريباً).
   - بعد اختيار Kick تظهر صفحة «ربط Kick» في الإعدادات لتسجيل الدخول.
   - بعد تسجيل الدخول بـ Kick تظهر لوحة Kick كاملة: الشات، النشاط، الإشراف، الجلسة، زر التنبيهات وعنصر «شات Kick».
   لحذف الميزة: احذف هذا الملف وسطر <script src="platform.js"> وكتلة "PLATFORM GATING" من style.css.
   ============================================================ */
(() => {
  const KEY = 'se_platform';
  const $p = id => document.getElementById(id);
  const L = (ar, en) => (typeof lang !== 'undefined' && lang === 'en') ? en : ar;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  Object.assign(I18N.ar, {
    grpPlatform: 'المنصة', platTab: 'منصة البث', pg_platform: 'اختر المنصة التي تبث عليها.',
    platPick: 'اختر منصة البث',
    platHeadT: 'على أي منصة تريد البث؟', platHeadS: 'الأدوات الخاصة بالمنصة (الشات، النشاط، الإشراف، الجلسة، التنبيهات) تظهر بعد اختيارها وتسجيل الدخول.',
    platSoon: 'قريباً', platChosen: 'مختارة', platLogged: 'مسجَّل الدخول', platNotLogged: 'لم تسجّل الدخول بعد',
    platKickD: 'شات، نشاط، إشراف، جلسة وتنبيهات لقناتك على Kick.',
    platYtD: 'سيتم دعم البث على YouTube في تحديث قادم.', platTwD: 'سيتم دعم البث على Twitch في تحديث قادم.',
    platNext: 'الخطوة التالية: سجّل الدخول بحساب Kick لتظهر لوحة Kick كاملة.', platNextBtn: 'فتح صفحة ربط Kick',
    platDone: 'تم تسجيل الدخول — لوحة Kick ظاهرة الآن.', platClear: 'إلغاء اختيار المنصة',
    platNone: 'لم تختر منصة بعد. اختر Kick لتبدأ.', platToast: 'اختر منصة البث أولاً من الإعدادات',
    platSel: 'تم اختيار Kick'
  });
  Object.assign(I18N.en, {
    grpPlatform: 'Platform', platTab: 'Streaming platform', pg_platform: 'Choose the platform you stream to.',
    platPick: 'Choose streaming platform',
    platHeadT: 'Which platform do you want to stream to?', platHeadS: 'Platform tools (chat, activity, moderation, session, alerts) appear after you choose it and sign in.',
    platSoon: 'Coming soon', platChosen: 'Selected', platLogged: 'Signed in', platNotLogged: 'Not signed in yet',
    platKickD: 'Chat, activity, moderation, session and alerts for your Kick channel.',
    platYtD: 'YouTube streaming will be supported in a future update.', platTwD: 'Twitch streaming will be supported in a future update.',
    platNext: 'Next step: sign in with your Kick account to show the full Kick panel.', platNextBtn: 'Open Kick link page',
    platDone: 'Signed in — the Kick panel is now visible.', platClear: 'Clear platform choice',
    platNone: 'No platform chosen yet. Pick Kick to begin.', platToast: 'Choose your streaming platform in Settings first',
    platSel: 'Kick selected'
  });

  /* ---------- الحالة ---------- */
  /* v4.7: اختيار المنصة محفوظ دائماً (se_platform). وحالة «مسجَّل الدخول» تُحفظ أيضاً (se_kin) فتظهر لوحة Kick فوراً
     عند إعادة فتح البرنامج بدل انتظار فحص الحساب (كان يبقى كل ما يخص Kick مخفياً عدة ثوانٍ). بعد انتهاء الفحص الحقيقي تُصحَّح الحالة إن تغيّرت. */
  const KEY_IN = 'se_kin';
  let plat = '';
  try { plat = (LS.get(KEY, '') === 'kick') ? 'kick' : ''; } catch (e) {}
  let cachedIn = false; try { cachedIn = LS.get(KEY_IN, '') === '1'; } catch (e) {}
  let linked = false;       // حساب Kick الرسمي (OAuth)
  let settled = false;      // انتهى الفحص الحقيقي لحالة الدخول؟
  const T_START = Date.now();
  const realIn = () => {
    let wl = false, cfg = false;
    try { wl = !!(window.KX && KX.ctx && KX.ctx.wl && KX.ctx.wl()); } catch (e) {}
    try { cfg = !!(window.KX && KX.ctx && KX.ctx.cfg && KX.ctx.cfg() && KX.ctx.cfg().connected); } catch (e) {}
    return linked || wl || cfg;
  };
  const loggedIn = () => realIn() || (!settled && cachedIn);
  const inClip = () => !!(window.HomeMode && HomeMode.get() === 'clip');   // v4.1: وضع تصوير مقطع: لا Kick
  const showKick = () => plat === 'kick' && loggedIn() && !inClip();

  let readyRes; const ready = new Promise(r => { readyRes = r; });
  function settleCheck() {
    // مستقرة: عندما نتأكد أنه مسجَّل، أو لا توجد حالة محفوظة تحتاج تأكيداً، أو بعد 4 ثوانٍ من فحص بلا نتيجة إيجابية (kick.js يحمّل حالته بعد قليل)
    if (!settled && (realIn() || (polled && (plat !== 'kick' || !cachedIn)) || (polled && Date.now() - T_START > 4000))) {
      settled = true;
      const r = realIn();
      if (r !== cachedIn) { cachedIn = r; try { LS.set(KEY_IN, r ? '1' : ''); } catch (e) {} }
    } else if (settled) {
      const r = realIn();
      if (r !== cachedIn) { cachedIn = r; try { LS.set(KEY_IN, r ? '1' : ''); } catch (e) {} }
    }
    if (settled && readyRes) { readyRes(true); readyRes = null; }
  }

  let polled = false;
  async function pollLinked() {
    try { const st = await api.kickLinkState(); linked = !!(st && st.connected); polled = true; } catch (e) { polled = true; }
    settleCheck(); apply();
  }

  /* ---------- تطبيق الحالة على الواجهة ---------- */
  let lastSig = '';
  function apply() {
    const b = document.body, on = showKick();
    b.classList.toggle('plat-kick', plat === 'kick');
    b.classList.toggle('plat-none', plat !== 'kick');
    b.classList.toggle('kk-in', on);
    // عنصر «شات Kick» في قائمة إضافة العناصر
    try {
      const i = ADD_VISUAL.indexOf('chat');
      if (on && i < 0) ADD_VISUAL.push('chat'); else if (!on && i >= 0) ADD_VISUAL.splice(i, 1);
    } catch (e) {}
    const dot = $p('platDot'); if (dot) dot.hidden = plat === 'kick';
    paintChip();
    const sig = [plat, on, loggedIn()].join('|');
    if (sig !== lastSig) {
      lastSig = sig;
      try { window.dispatchEvent(new Event('resize')); } catch (e) {}
      if (curTab === 'platform') render();
    }
  }

  /* شارة المنصة المختارة على مربع «البث المباشر» في الشاشة الرئيسية */
  function paintChip() {
    const card = document.querySelector('#homeOv .hm-live'); if (!card) return;
    let chip = card.querySelector('.hm-plat');
    if (plat !== 'kick') { if (chip) chip.remove(); return; }
    const txt = 'Kick' + (loggedIn() ? ' · ' + t('platLogged') : '');
    if (!chip) { chip = document.createElement('em'); chip.className = 'hm-plat'; card.appendChild(chip); }
    if (chip.dataset.t !== txt) { chip.dataset.t = txt; chip.innerHTML = '<i></i><span></span>'; chip.querySelector('span').textContent = txt; }
  }

  function choose(p) {
    plat = p === 'kick' ? 'kick' : '';
    try { LS.set(KEY, plat); } catch (e) {}
    apply(); render();
    if (plat === 'kick') { try { toast('✔ ' + t('platSel')); } catch (e) {} }
  }

  /* ---------- صفحة «منصة البث» ---------- */
  function card(id, name, badge, desc, state) {
    // state: 'soon' | 'idle' | 'on'
    const pill = state === 'soon' ? `<span class="pf-pill soon">${E(t('platSoon'))}</span>`
      : state === 'on' ? `<span class="pf-pill ok">${E(t('platChosen'))}</span>` : '';
    return `<button type="button" class="pf-card ${state}" data-pf="${id}" ${state === 'soon' ? 'disabled aria-disabled="true"' : ''}>
      <span class="pf-logo pf-${id}">${badge}</span>
      <span class="pf-tx"><b>${E(name)}</b><small>${E(desc)}</small></span>${pill}</button>`;
  }
  function render() {
    const c = $p('mPlatform'); if (!c) return;
    const li = loggedIn();
    let next = '';
    if (plat === 'kick') {
      next = li
        ? `<div class="pf-next ok"><span>${E(t('platDone'))}</span></div>`
        : `<div class="pf-next"><span>${E(t('platNext'))}</span><button class="sbtn" id="pfGoKick" type="button">${ic('link', 15)}<span>${E(t('platNextBtn'))}</span></button></div>`;
    } else next = `<div class="pf-next idle"><span>${E(t('platNone'))}</span></div>`;
    c.innerHTML = `<section class="sp-card">
      <header><span class="sp-ic">${ic('radio', 18)}</span><span class="sp-t"><b>${E(t('platHeadT'))}</b><small>${E(t('platHeadS'))}</small></span></header>
      <div class="pf-grid">
        ${card('kick', 'Kick', 'K', t('platKickD'), plat === 'kick' ? 'on' : 'idle')}
        ${card('youtube', 'YouTube', '▶', t('platYtD'), 'soon')}
        ${card('twitch', 'Twitch', 'T', t('platTwD'), 'soon')}
      </div>
      ${next}
      ${plat === 'kick' ? `<div class="nc-acts"><button class="sbtn danger" id="pfClear" type="button">${ic('x', 14)}<span>${E(t('platClear'))}</span></button></div>` : ''}
    </section>`;
    c.querySelectorAll('.pf-card:not([disabled])').forEach(b => b.onclick = () => choose(b.dataset.pf));
    const g = $p('pfGoKick'); if (g) g.onclick = () => { try { mTab('kick'); } catch (e) {} };
    const x = $p('pfClear'); if (x) x.onclick = () => choose('');
  }

  /* ---------- ربط الصفحات الموجودة ---------- */
  MT.platform = 'platTab';
  PANES.platform = 'mPlatform';

  // طلب صفحة Kick بدون اختيار المنصة → يحوّل لصفحة «منصة البث»
  const _mTab = mTab;
  mTab = function (n) {
    const k = (typeof TAB_ALIAS !== 'undefined' && TAB_ALIAS[n]) || n;
    if (k === 'kick' && plat !== 'kick') n = 'platform';
    _mTab(n);
  };

  const _page = window.onSettingsPage;
  window.onSettingsPage = function (n) {
    if (_page) _page(n);
    if (n === 'platform') {
      const hic = $p('stHic'); if (hic) hic.innerHTML = ic('radio', 20);
      render();
    }
  };

  // لا يبدأ البث بدون منصة: بدل معالج ربط Kick نفتح اختيار المنصة
  if (window.LinkGate && typeof LinkGate.open === 'function') {
    const _open = LinkGate.open;
    LinkGate.open = function () {
      if (plat !== 'kick') { try { toast(t('platToast'), 4000); openSettings('platform'); } catch (e) {} return; }
      return _open.apply(this, arguments);
    };
  }

  const pb = $p('cpPlat'); if (pb) pb.onclick = () => { try { openSettings('platform'); } catch (e) {} };

  // ترجمة وأيقونات العناصر الجديدة + تحديث الصفحة عند تغيير اللغة
  const _apply = applyI18n;
  applyI18n = function () { _apply(); try { if (curTab === 'platform') render(); paintChip(); } catch (e) {} };
  try { paintIcons(); applyI18n(); } catch (e) {}

  apply(); render();
  pollLinked();
  window.addEventListener('homemode', apply);
  setInterval(() => { settleCheck(); apply(); }, 700);
  setInterval(pollLinked, 4000);
  window.Platform = { get: () => plat, set: choose, kickVisible: showKick, ready };
})();
