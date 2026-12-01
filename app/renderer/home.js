'use strict';
/* ============================================================
   شاشة البداية (v4.1)
   عند فتح البرنامج تظهر 3 مربعات:
     1) البث المباشر  → يفتح الاستوديو الحالي (كل شيء كما هو: Kick، الشات، البث ...)
     2) تصوير مقطع    → نفس الاستوديو لكن الزر يسجّل ويحفظ ملف فيديو على الجهاز (بدون بث وبدون Kick)
     3) المنتجات      → قريباً
   زر «الرئيسية» في الأعلى يرجّعك لهذه الشاشة (غير متاح أثناء البث أو التسجيل).
   لحذف الميزة: احذف هذا الملف وسطر <script src="home.js"> وكتلة "HOME SCREEN" من style.css
   ومقاطع isClip/clipMode/stopClip من app.js.
   ============================================================ */
(() => {
  const $h = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  Object.assign(I18N.ar, {
    hmTitle: 'ماذا تريد أن تفعل اليوم؟', hmSub: 'اختر من الخيارات التالية للبدء',
    hmLive: 'البث المباشر', hmLiveD: 'ابدأ بثاً مباشراً على منصتك مع الشات والتنبيهات وكل أدوات الاستوديو.',
    hmClip: 'تصوير مقطع', hmClipD: 'سجّل مقطع فيديو من مشهدك واحفظه كملف على جهازك، بدون بث.',
    hmProd: 'المنتجات', hmProdD: 'أدوات ومنتجات Stream Extra الإضافية.',
    hmSoon: 'قريباً', hmHome: 'الرئيسية', hmBusy: 'أوقف البث أو التسجيل أولاً',
    clipStart: 'ابدأ التصوير', clipStop: 'إيقاف وحفظ', clipRec: '🔴 جاري تصوير المقطع',
    clipSaved: 'تم حفظ المقطع:', clipCanceled: 'تم إلغاء الحفظ',
    hmSet: 'الإعدادات', hmSetT: 'الإعدادات والتحديثات', hmBack: 'رجوع للصفحة الرئيسية', hmVer: 'الإصدار'
  });
  Object.assign(I18N.en, {
    hmTitle: 'What would you like to do today?', hmSub: 'Choose an option to get started',
    hmLive: 'Live stream', hmLiveD: 'Go live on your platform with chat, alerts and all the studio tools.',
    hmClip: 'Record a clip', hmClipD: 'Record a video clip of your scene and save it as a file on your PC, no streaming.',
    hmProd: 'Products', hmProdD: 'More Stream Extra tools and products.',
    hmSoon: 'Coming soon', hmHome: 'Home', hmBusy: 'Stop the stream or recording first',
    clipStart: 'Start recording', clipStop: 'Stop & save', clipRec: '🔴 Recording clip',
    clipSaved: 'Clip saved:', clipCanceled: 'Save canceled',
    hmSet: 'Settings', hmSetT: 'Settings & updates', hmBack: 'Back to home', hmVer: 'Version'
  });
  try { IC.bag = '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>'; } catch (e) {}

  let mode = '';          // '' = شاشة البداية · 'live' · 'clip'
  const get = () => mode;

  function build() {
    let ov = $h('homeOv');
    if (!ov) { ov = document.createElement('div'); ov.id = 'homeOv'; document.body.appendChild(ov); }
    const card = (id, icn, title, desc, soon) => `<button type="button" class="hm-card hm-${id}${soon ? ' soon' : ''}" data-hm="${id}" ${soon ? 'disabled aria-disabled="true"' : ''}>
      <span class="hm-ic">${ic(icn, 34)}</span><b>${E(t(title))}</b><small>${E(t(desc))}</small>${soon ? `<em class="hm-pill">${E(t('hmSoon'))}</em>` : ''}</button>`;
    ov.innerHTML = `<button type="button" class="hm-set" id="hmSet" title="${E(t('hmSet'))}"><i>${ic('settings', 18)}</i><span>${E(t('hmSet'))}</span><em class="upd-dot" id="updDot" hidden></em></button>
      <div class="hm-wrap">
      <div class="hm-brand"><img src="../assets/logo.png" alt=""><span>Stream <b>Extra</b></span></div>
      <h1>${E(t('hmTitle'))}</h1><p>${E(t('hmSub'))}</p>
      <div class="hm-grid">
        ${card('live', 'radio', 'hmLive', 'hmLiveD', false)}
        ${card('clip', 'video', 'hmClip', 'hmClipD', true)}
        ${card('prod', 'bag', 'hmProd', 'hmProdD', true)}
      </div></div>`;
    ov.querySelectorAll('.hm-card:not([disabled])').forEach(b => b.onclick = () => set(b.dataset.hm));
    $h('hmSet').onclick = openUpd;
    try { if (window.UpdPage) UpdPage.dot(); } catch (e) {}
  }

  /* نافذة الإعدادات/التحديثات في الشاشة الرئيسية: تحمل صفحة التحديثات التي كانت في إعدادات البث */
  function ensureUpd() {
    let o = $h('hmUpdOv');
    if (!o) {
      o = document.createElement('div'); o.id = 'hmUpdOv';
      o.innerHTML = `<div class="hm-modal" role="dialog" aria-modal="true">
        <header><span class="hm-mic">${ic('refresh', 20)}</span><div class="hm-mt"><h2 id="hmUpdT"></h2><small id="hmUpdV" dir="ltr"></small></div>
        <button type="button" class="icon-btn" id="hmUpdX">${ic('x', 18)}</button></header>
        <div class="hm-mb" id="hmUpdBody"></div></div>`;
      document.body.appendChild(o);
      const pane = $h('mUpdates'); if (pane) { pane.hidden = false; pane.classList.add('on'); $h('hmUpdBody').appendChild(pane); }
      o.onmousedown = e => { if (e.target === o) closeUpd(); };
      $h('hmUpdX').onclick = closeUpd;
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && o.classList.contains('open')) closeUpd(); });
    }
    $h('hmUpdT').textContent = t('hmSetT');
    return o;
  }
  function openUpd() {
    const o = ensureUpd(); o.classList.add('open');
    try { if (window.UpdPage) UpdPage.open(); } catch (e) {}
  }
  function closeUpd() { const o = $h('hmUpdOv'); if (o) o.classList.remove('open'); }

  function set(m) {
    mode = (m === 'live' || m === 'clip') ? m : '';
    const b = document.body;
    b.classList.toggle('mode-live', mode === 'live');
    b.classList.toggle('mode-clip', mode === 'clip');
    b.classList.toggle('hm-open', mode === '');
    try { renderGo(); } catch (e) {}
    try { setStatus('ready'); } catch (e) {}
    try { window.dispatchEvent(new Event('homemode')); window.dispatchEvent(new Event('resize')); } catch (e) {}
  }

  // زر «الرئيسية» في الشريط العلوي
  function addHomeBtn() {
    const nav = $h('topNav'); if (!nav || $h('homeBtn')) return;
    const bt = document.createElement('button');
    bt.type = 'button'; bt.className = 'tn'; bt.id = 'homeBtn';
    bt.setAttribute('aria-label', t('hmBack'));
    bt.innerHTML = `<i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/></svg></i><span id="homeBtnT"></span>`;
    bt.onclick = () => {
      let bz = false; try { bz = !!(live || busy); } catch (e) {}
      if (bz) { try { toast(t('hmBusy'), 3000); } catch (e) {} return; }
      set('');
    };
    nav.appendChild(bt);
    $h('homeBtnT').textContent = t('hmBack');
  }

  const _apply = applyI18n;
  applyI18n = function () { _apply(); try { build(); const x = $h('homeBtnT'); if (x) x.textContent = t('hmBack'); const hb = $h('homeBtn'); if (hb) hb.title = t('hmBack'); try { ensureUpd(); } catch (e) {} renderGo(); } catch (e) {} };

  // صفحة التحديثات انتقلت من إعدادات البث إلى هنا
  try { delete PANES.updates; delete MT.updates; } catch (e) {}
  addHomeBtn(); build(); set('');
  window.HomeMode = { get, set };
})();
