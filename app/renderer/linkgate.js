'use strict';
/* =====================================================================
   v3.4 · معالج ربط Kick (Link Gate)
   لا يبدأ أي بث إلا بعد خطوتين:
     1) فتح رابط الربط وتسجيل الموافقة على حساب Kick (OAuth رسمي مع PKCE) — يمكن نسخ الرابط وفتحه في أي متصفح
     2) إدخال رابط ومفتاح البث — المفتاح يُستخدم لفتح البث فقط ويُحفظ على هذا الجهاز
   ===================================================================== */
(() => {
  const en = () => (typeof lang !== 'undefined' && lang === 'en');
  const L = (ar, e) => en() ? e : ar;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ov = () => document.getElementById('lkOv'), box = () => document.getElementById('lkBox');

  const S = { linked: false, user: null, hasApp: true, waiting: false, url: '', err: '', keyOk: false, shown: false };

  async function refresh() {
    try { const st = await api.kickLinkState(); S.linked = !!st.connected; S.user = st.user || null; S.hasApp = !!st.hasApp; S.waiting = !!st.busy || S.waiting; } catch (e) {}
  }
  const hasKey = () => !!(typeof settings !== 'undefined' && settings.kickUrl && settings.kickKey);
  async function ready() { await refresh(); return S.linked && hasKey(); }

  function errText(code) {
    const m = String(code || '');
    if (m === 'NO_APP') return L('لم يتم إعداد تطبيق Kick داخل البرنامج بعد. ضع Client ID و Client Secret في الملف app/kick-app.json (من kick.com/settings/developer) ثم أعد تشغيل البرنامج.', 'The Kick app is not configured yet. Put the Client ID and Client Secret in app/kick-app.json (from kick.com/settings/developer) and restart.');
    if (m === 'BAD_REDIRECT') return L('عنوان إعادة التوجيه غير صالح. يجب أن يكون http://localhost:8787/callback', 'Invalid redirect address. It must be http://localhost:8787/callback');
    if (m === 'PORT_BUSY') return L('المنفذ 8787 مشغول بتطبيق آخر. أغلقه وحاول مجدداً.', 'Port 8787 is busy. Close the other app and retry.');
    if (m === 'TIMEOUT') return L('انتهت مهلة الانتظار (3 دقائق). اضغط «فتح رابط الربط» مرة ثانية.', 'Timed out (3 minutes). Press “Open link” again.');
    if (m === 'CANCELLED') return '';
    if (m === 'busy') return L('عملية ربط جارية بالفعل.', 'A link attempt is already running.');
    return L('تعذر الربط: ', 'Link failed: ') + m;
  }

  function validIngest(url, key) {
    const n = (typeof normIngest === 'function') ? normIngest(url, key) : { url: String(url || '').trim(), key: String(key || '').trim() };
    const okUrl = /^rtmps?:\/\/[^\/\s]+\.[^\/\s]+/i.test(n.url);
    const okKey = n.key.length >= 8;
    return { n, okUrl, okKey };
  }

  function render() {
    const b = box(); if (!b) return;
    const keyKeep = (document.getElementById('lkKey') || {}).value, urlKeep = (document.getElementById('lkUrl') || {}).value;
    const curUrl = urlKeep != null ? urlKeep : ((typeof settings !== 'undefined' && settings.kickUrl) || '');
    const curKey = keyKeep != null ? keyKeep : ((typeof settings !== 'undefined' && settings.kickKey) || '');
    const name = S.user && (S.user.name || S.user.slug) || '';
    const step1State = S.linked ? 'done' : 'now';
    const step2State = !S.linked ? 'lock' : (hasKey() ? 'done' : 'now');
    b.innerHTML = `
      <div class="lk-head">
        <span class="lk-logo">${ic('link', 20)}</span>
        <div><b>${L('ربط حساب Kick', 'Link your Kick account')}</b><small>${L('خطوتان فقط قبل أول بث', 'Two quick steps before your first stream')}</small></div>
        <button class="icon-btn" id="lkClose" type="button" title="${L('إغلاق', 'Close')}">${ic('x', 16)}</button>
      </div>
      <div class="lk-body">
        <section class="lk-step ${step1State}">
          <div class="lk-sh"><span class="lk-n">${S.linked ? ic('check', 14) : '1'}</span><div><b>${L('افتح رابط الربط', 'Open the link')}</b><small>${L('سجّل الدخول في Kick ووافق على الصلاحيات ليرتبط البرنامج بحسابك', 'Sign in to Kick and approve access so the app links to your account')}</small></div></div>
          ${S.linked ? `<div class="lk-ok">${ic('check', 15)}<span>${L('تم الربط بحساب', 'Linked to')} <b dir="ltr">${E(name)}</b></span><button class="sbtn" id="lkRelink" type="button">${L('تغيير الحساب', 'Change account')}</button></div>` : `
          <div class="lk-acts">
            <button class="save lk-main" id="lkOpen" type="button" ${S.waiting ? 'disabled' : ''}>${ic('globe', 16)}<span>${S.waiting ? L('بانتظار موافقتك في المتصفح...', 'Waiting for your approval in the browser...') : L('فتح رابط الربط', 'Open link')}</span></button>
            ${S.waiting ? `<button class="sbtn" id="lkCancel" type="button">${ic('x', 14)}<span>${L('إلغاء', 'Cancel')}</span></button>` : ''}
          </div>
          ${S.url ? `<div class="lk-url"><input type="text" id="lkUrlBox" readonly dir="ltr" value="${E(S.url)}"><button class="sbtn" id="lkCopy" type="button">${ic('copy', 14)}<span>${L('نسخ الرابط', 'Copy link')}</span></button></div><small class="lk-h">${L('يمكنك نسخ الرابط وفتحه في أي متصفح مسجّل فيه حساب Kick. يجب أن يبقى البرنامج مفتوحاً حتى تكتمل الموافقة.', 'You can copy the link and open it in any browser where you are signed in to Kick. Keep the app open until you approve.')}</small>` : ''}
          ${S.err ? `<div class="lk-err">${E(S.err)}</div>` : ''}`}
        </section>
        <section class="lk-step ${step2State}">
          <div class="lk-sh"><span class="lk-n">${step2State === 'done' ? ic('check', 14) : (step2State === 'lock' ? ic('lock', 13) : '2')}</span><div><b>${L('مفتاح البث', 'Stream key')}</b><small>${L('يُستخدم لفتح البث فقط — يبقى محفوظاً على جهازك ولا يُرسل إلا إلى Kick', 'Used only to start the stream — stored on this device and only ever sent to Kick')}</small></div></div>
          <div class="lk-f"><label for="lkUrl">${L('رابط البث (Stream URL)', 'Stream URL')}</label>
            <input type="text" id="lkUrl" dir="ltr" spellcheck="false" placeholder="rtmps://xxxx.global-contribute.live-video.net:443/app" value="${E(curUrl)}" ${S.linked ? '' : 'disabled'}></div>
          <div class="lk-f"><label for="lkKey">${L('مفتاح البث (Stream Key)', 'Stream Key')}</label>
            <div class="row"><input type="password" id="lkKey" dir="ltr" spellcheck="false" placeholder="sk_us-west-2_xxxxxxxx" value="${E(curKey)}" ${S.linked ? '' : 'disabled'}><button class="btn" id="lkEye" type="button" ${S.linked ? '' : 'disabled'}>${ic('eye', 16)}</button></div></div>
          <small class="lk-h">${L('تجده في Kick ← لوحة المنشئ ← Stream Settings. لا تشاركه مع أحد.', 'Find it in Kick → Creator Dashboard → Stream Settings. Never share it.')}</small>
          <div class="lk-err" id="lkErr2" hidden></div>
        </section>
      </div>
      <div class="lk-foot">
        <button class="save" id="lkDone" type="button" ${S.linked ? '' : 'disabled'}>${ic('check', 16)}<span>${L('حفظ وجاهز للبث', 'Save & ready to go live')}</span></button>
      </div>`;
    wire();
  }

  function wire() {
    const g = id => document.getElementById(id);
    g('lkClose').onclick = close;
    if (g('lkOpen')) g('lkOpen').onclick = start;
    if (g('lkCancel')) g('lkCancel').onclick = async () => { try { await api.kickLinkCancel(); } catch (e) {} };
    if (g('lkRelink')) g('lkRelink').onclick = async () => { S.linked = false; S.err = ''; S.url = ''; render(); start(); };
    if (g('lkCopy')) g('lkCopy').onclick = async () => { try { await navigator.clipboard.writeText(S.url); toast(L('✔ تم نسخ الرابط', '✔ Link copied')); } catch (e) { const i = g('lkUrlBox'); if (i) { i.select(); document.execCommand('copy'); toast(L('✔ تم نسخ الرابط', '✔ Link copied')); } } };
    if (g('lkEye')) g('lkEye').onclick = () => { const k = g('lkKey'); k.type = k.type === 'password' ? 'text' : 'password'; };
    if (g('lkDone')) g('lkDone').onclick = save;
    const onEnter = e => { if (e.key === 'Enter') save(); };
    if (g('lkUrl')) g('lkUrl').addEventListener('keydown', onEnter);
    if (g('lkKey')) g('lkKey').addEventListener('keydown', onEnter);
  }

  async function start() {
    if (S.waiting) return;
    S.waiting = true; S.err = ''; S.url = ''; render();
    let r;
    try { r = await api.kickConnect(); } catch (e) { r = { ok: false, error: e && e.message }; }
    S.waiting = false;
    if (r && r.ok) {
      S.linked = true; S.user = (r.config && r.config.user) || S.user; S.err = ''; S.url = '';
      try { if (window.KLinked) await window.KLinked(); } catch (e) {}
      toast(L('✅ تم ربط Kick', '✅ Kick linked')); try { window.LinkGate && window.LinkGate.paint(); } catch (e) {}
    } else { S.err = errText(r && r.error); }
    if (shown()) render();
  }

  async function save() {
    const g = id => document.getElementById(id), er = g('lkErr2');
    const showErr = m => { if (er) { er.hidden = !m; er.textContent = m || ''; } };
    if (!S.linked) return;
    const v = validIngest(g('lkUrl').value, g('lkKey').value);
    if (!v.okUrl) return showErr(L('رابط البث غير صحيح. يجب أن يبدأ بـ rtmps:// (انسخه من Kick كما هو).', 'Invalid stream URL. It should start with rtmps:// (copy it from Kick as is).'));
    if (!v.okKey) return showErr(L('مفتاح البث ناقص أو قصير جداً.', 'The stream key is missing or too short.'));
    showErr('');
    try {
      document.getElementById('kUrl').value = v.n.url; document.getElementById('kKey').value = v.n.key;
      settings = collectSettings();
      const r = await api.saveSettings(settings);
      if (!r || !r.ok) return showErr(L('تعذر الحفظ: ', 'Could not save: ') + ((r && r.error) || ''));
    } catch (e) { return showErr(String(e && e.message || e)); }
    try { renderChip(); } catch (e) {}
    try { window.LinkGate && window.LinkGate.paint(); } catch (e) {}
    close(); toast(L('✅ كل شيء جاهز — اضغط «ابدأ البث»', '✅ All set — press “Start Stream”'), 4000);
  }

  const shown = () => ov() && ov().classList.contains('open');
  async function open() { await refresh(); S.err = ''; ov().classList.add('open'); render(); }
  function close() { ov().classList.remove('open'); }

  api.onKickLinkUrl(u => { S.url = String(u || ''); if (shown() && S.waiting) render(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && shown()) close(); });
  ov().addEventListener('mousedown', e => { if (e.target === ov()) close(); });

  /* ===== v6.6: بطاقة «حساب Kick» داخل الإعدادات — ثلاثة أماكن: 1) الربط الرسمي OAuth  2) كود البث (الرابط + المفتاح)  3) تسجيل الدخول لموقع Kick ===== */
  let lastCard = '';
  async function commitIngest(url, key) {
    const v = validIngest(url, key);
    if (!v.okUrl) return L('رابط البث غير صحيح. يجب أن يبدأ بـ rtmps:// (انسخه من Kick كما هو).', 'Invalid stream URL. It should start with rtmps:// (copy it from Kick as is).');
    if (!v.okKey) return L('مفتاح البث ناقص أو قصير جداً.', 'The stream key is missing or too short.');
    try {
      document.getElementById('kUrl').value = v.n.url; document.getElementById('kKey').value = v.n.key;
      settings = collectSettings();
      const r = await api.saveSettings(settings);
      if (!r || !r.ok) return L('تعذر الحفظ: ', 'Could not save: ') + ((r && r.error) || '');
    } catch (e) { return String(e && e.message || e); }
    try { renderChip(); } catch (e) {}
    return '';
  }
  async function paintCard() {
    await refresh();
    const name = S.user && (S.user.name || S.user.slug) || '';
    const c = document.getElementById('kkLinkCard'); if (!c) return;
    if (c.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    const wl = !!(window.KWeb && KWeb.ok());
    const key = [S.linked, name, hasKey(), S.waiting, S.url, S.err, en(), wl, S.webBusy].join('|');
    if (key === lastCard) return; lastCard = key;
    const g = id => document.getElementById(id);
    const urlKeep = g('cpkIngUrl') ? g('cpkIngUrl').value : null, keyKeep = g('cpkIngKey') ? g('cpkIngKey').value : null;
    const curUrl = urlKeep != null ? urlKeep : ((typeof settings !== 'undefined' && settings.kickUrl) || '');
    const curKey = keyKeep != null ? keyKeep : ((typeof settings !== 'undefined' && settings.kickKey) || '');
    const k = hasKey(), done = (S.linked ? 1 : 0) + (k ? 1 : 0) + (wl ? 1 : 0);
    const wn = (window.KWeb && KWeb.name()) || '';
    const st1 = S.linked ? 'done' : 'now', st2 = !S.linked ? 'lock' : (k ? 'done' : 'now'), st3 = wl ? 'done' : (S.linked && k ? 'now' : '');
    const num = (st, n) => st === 'done' ? ic('check', 14) : (st === 'lock' ? ic('lock', 13) : n);
    c.innerHTML = `<div class="kk-h"><span class="kk-ic">${ic(done === 3 ? 'check' : 'link', 18)}</span><div class="kk-ht"><b>${L('حساب Kick', 'Kick account')}</b><small>${L('ثلاثة أماكن، مرة وحدة وتبقى محفوظة', 'Three places, once, and they stay saved')}</small></div><span class="kk-pill ${done === 3 ? 'ok' : ''}">${done} ${L('من', 'of')} 3</span></div>
      <div class="kk-steps">
        <section class="lk-step ${st1}">
          <div class="lk-sh"><span class="lk-n">${num(st1, '1')}</span><div><b>${L('1 · الربط الرسمي (OAuth)', '1 · Official link (OAuth)')}</b><small>${L('يربط البرنامج بحسابك على Kick بموافقتك', 'Links the app to your Kick account with your approval')}</small></div></div>
          ${S.linked ? `<div class="lk-ok">${ic('check', 15)}<span>${L('مربوط بحساب', 'Linked to')} <b dir="ltr">${E(name)}</b></span><button class="sbtn" id="cpkSwitch" type="button">${L('تغيير الحساب', 'Switch account')}</button></div>` : `
          <button class="save kk-login" id="cpkLink" type="button" ${S.waiting ? 'disabled' : ''}>${ic('login', 18)}<span>${S.waiting ? L('بانتظار موافقتك في المتصفح...', 'Waiting for your approval...') : L('فتح رابط الربط', 'Open link')}</span></button>
          ${S.url ? `<div class="lk-url"><input type="text" id="cpkUrl" readonly dir="ltr" value="${E(S.url)}"><button class="sbtn" id="cpkCopy" type="button">${ic('copy', 14)}<span>${L('نسخ الرابط', 'Copy link')}</span></button></div>` : ''}
          ${S.err ? `<div class="lk-err">${E(S.err)}</div>` : ''}`}
        </section>
        <section class="lk-step ${st2}">
          <div class="lk-sh"><span class="lk-n">${num(st2, '2')}</span><div><b>${L('2 · كود البث (رابط ومفتاح البث)', '2 · Stream code (URL & key)')}</b><small>${L('من Kick ← لوحة المنشئ ← Stream Settings. يُحفظ على جهازك ولا يُرسل إلا إلى Kick.', 'From Kick → Creator Dashboard → Stream Settings. Stored on this device and only sent to Kick.')}</small></div></div>
          <div class="lk-f"><input type="text" id="cpkIngUrl" dir="ltr" spellcheck="false" placeholder="rtmps://xxxx.global-contribute.live-video.net:443/app" value="${E(curUrl)}" ${S.linked ? '' : 'disabled'}></div>
          <div class="lk-f"><div class="row"><input type="password" id="cpkIngKey" dir="ltr" spellcheck="false" placeholder="sk_us-west-2_xxxxxxxx" value="${E(curKey)}" ${S.linked ? '' : 'disabled'}><button class="btn" id="cpkIngEye" type="button" ${S.linked ? '' : 'disabled'}>${ic('eye', 16)}</button></div></div>
          <div class="lk-err" id="cpkIngErr" hidden></div>
          <button class="save" id="cpkIngSave" type="button" ${S.linked ? '' : 'disabled'}>${ic('check', 16)}<span>${L('حفظ كود البث', 'Save stream code')}</span></button>
        </section>
        <section class="lk-step ${st3}">
          <div class="lk-sh"><span class="lk-n">${num(st3, '3')}</span><div><b>${L('3 · تسجيل الدخول لموقع Kick', '3 · Sign in to the Kick website')}</b><small>${wl ? L('تم — يظهر اسم كل متابع في التنبيه', 'Done — every follower name shows in the alert') + (wn ? ' · <span dir="ltr">' + E(wn) + '</span>' : '') : L('لازم لظهور اسم المتابع في التنبيه بدل «متابع جديد».', 'Needed so the follower name shows in the alert instead of “New follower”.')}</small></div></div>
          ${wl ? `<div class="lk-ok">${ic('check', 15)}<span>${L('مسجّل الدخول', 'Signed in')}</span><button class="sbtn" id="cpkWebOut" type="button">${L('تسجيل الخروج', 'Sign out')}</button></div>` : `
          <button class="save kk-login" id="cpkWeb" type="button" ${S.webBusy ? 'disabled' : ''}>${ic('login', 18)}<span>${S.webBusy ? L('بانتظار تسجيل الدخول...', 'Waiting for sign-in...') : L('تسجيل الدخول لموقع Kick', 'Sign in to Kick')}</span></button>
          <button class="sbtn kk-g" id="cpkWebG" type="button">${ic('globe', 15)}<span>${L('الدخول بحساب Google / Apple (يفتح متصفحك)', 'Sign in with Google / Apple (opens your browser)')}</span></button>
          <small class="lk-h">${L('بحساب Google: يفتح متصفحك المسجّل فيه حسابك، فما تكتب إيميلك أو كلمة السر داخل البرنامج. تنفّذ ذلك مرة وحدة وتبقى محفوظة.', 'With Google: opens your normal browser where your account is already signed in, so you never type your email or password into the app. Done once, then saved.')}</small>`}
        </section>
      </div>`;
    if (g('cpkLink')) g('cpkLink').onclick = async () => { S.err = ''; lastCard = ''; start(); };
    if (g('cpkCopy')) g('cpkCopy').onclick = async () => { try { await navigator.clipboard.writeText(S.url); toast(L('✔ تم نسخ الرابط', '✔ Link copied')); } catch (e) { const i = g('cpkUrl'); i.select(); document.execCommand('copy'); } };
    if (g('cpkSwitch')) g('cpkSwitch').onclick = async () => { S.linked = false; lastCard = ''; start(); };
    if (g('cpkIngEye')) g('cpkIngEye').onclick = () => { const kk = g('cpkIngKey'); kk.type = kk.type === 'password' ? 'text' : 'password'; };
    const saveIng = async () => {
      const er = g('cpkIngErr'), showErr = m => { er.hidden = !m; er.textContent = m || ''; };
      showErr('');
      const m = await commitIngest(g('cpkIngUrl').value, g('cpkIngKey').value);
      if (m) return showErr(m);
      try { window.LinkGate && window.LinkGate.paint(); } catch (e) {}
      toast(L('✅ تم حفظ كود البث', '✅ Stream code saved'), 3500);
    };
    if (g('cpkIngSave')) g('cpkIngSave').onclick = saveIng;
    ['cpkIngUrl', 'cpkIngKey'].forEach(id => { if (g(id)) g(id).addEventListener('keydown', e => { if (e.key === 'Enter') saveIng(); }); });
    if (g('cpkWeb')) g('cpkWeb').onclick = async () => {
      if (S.webBusy || !window.KWeb) return;
      S.webBusy = true; lastCard = ''; paintCard();
      try { await KWeb.login(); } catch (e) {}
      S.webBusy = false; lastCard = ''; paintCard();
    };
    if (g('cpkWebG')) g('cpkWebG').onclick = async () => { if (window.KWeb) await KWeb.google(); };
    if (g('cpkWebOut')) g('cpkWebOut').onclick = async () => { if (window.KWeb) { await KWeb.logout(); lastCard = ''; paintCard(); } };
  }
  setTimeout(paintCard, 300); setInterval(paintCard, 2000);

  window.LinkGate = { open, ready, close, paint: () => { lastCard = ''; return paintCard(); } };
})();
