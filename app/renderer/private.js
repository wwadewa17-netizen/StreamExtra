'use strict';
/* ============================================================
   وضع «خاص» (v3.8) — لحذفه بالكامل: احذف هذا الملف وسطر <script src="private.js">
   من index.html، وزر «خاص» وPane mPrivate من index.html، وأسطر private في main.js/preload.js.

   الفكرة:
   - «الحساب الثاني» = ملف بيانات منفصل تماماً (مشاهد، عناصر، ترتيب، اختصارات، صور وفيديوهات)
     لا يلمس بيانات الجهاز الأساسي. تعدّل فيه كل شيء ثم «أخذ نسخة» (ملف .sxsync).
   - «تسجيل خروج» يرجعك لبياناتك الأصلية كما كانت.
   - «إضافة نسخة» (على جهاز الصديق) تستبدل مشاهده وإعداداته بالنسخة وتعيد التحميل، وتبقى دائماً.
   حساب Kick ومفتاح البث وأجهزة الصوت لا تنتقل أبداً.
   ============================================================ */
(() => {
  const PASS_HASH = 'ac59ceef28544a346c9cdbc36fa43271390e729b354899f48b8a82e75dce6379';
  const SALT = 'se-private|';
  const SET_KEYS = ['autoQ', 'bitrate', 'res', 'fps', 'enc', 'rc', 'kf', 'll', 'abr', 'ach'];
  const MODE_KEY = 'se_pmode', BACKUP_KEY = 'se_pbackup', STASH_KEY = 'se_pstash';
  const MAGIC = [0x53, 0x58, 0x53, 0x32];   // "SXS2"
  const $p = id => document.getElementById(id);
  const IS2 = () => PMODE === 'second';
  const L = (ar, en) => (typeof lang !== 'undefined' && lang === 'en') ? en : ar;
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isShared = k => /^se_k/.test(k) || /^se_p/.test(k);   // حساب Kick + مفاتيح هذا النظام: لا تنتقل
  let unlocked = false;

  Object.assign(I18N.ar, { grpPrivate: 'خاص', privTab: 'خاص', pg_private: 'حساب ثاني للتجهيز، ونسخة تنتقل للجهاز الأساسي.' });
  Object.assign(I18N.en, { grpPrivate: 'Private', privTab: 'Private', pg_private: 'A secondary account for preparing, and a copy you move to the main PC.' });

  async function sha(s) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- قراءة بيانات «الحساب الحالي» (الأساسي أو الثاني) بدون البادئة ---------- */
  function readProfile() {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) {
      const raw = localStorage.key(i);
      let name = raw;
      if (IS2()) { if (!raw.startsWith('p2:')) continue; name = raw.slice(3); }
      else if (raw.startsWith('p2:')) continue;
      if (!/^se_/.test(name) || isShared(name)) continue;
      ls[name] = localStorage.getItem(raw);
    }
    return ls;
  }
  function clearProfile() {
    const del = [];
    for (let i = 0; i < localStorage.length; i++) {
      const raw = localStorage.key(i);
      if (raw.startsWith('p2:')) continue;
      if (/^se_/.test(raw) && !isShared(raw)) del.push(raw);
    }
    del.forEach(k => localStorage.removeItem(k));
  }
  function setObj() { const o = {}; try { SET_KEYS.forEach(k => { if (settings && settings[k] !== undefined) o[k] = settings[k]; }); } catch (e) {} return o; }
  function applySettings(o) { try { Object.keys(o || {}).forEach(k => { if (SET_KEYS.includes(k)) settings[k] = o[k]; }); } catch (e) {} return api.saveSettings(settings); }
  function sceneInfo(ls) {
    let scenes = 0, items = 0, ids = [];
    try {
      const d = JSON.parse(ls.se_scenes || 'null');
      if (d && Array.isArray(d.scenes)) d.scenes.forEach(sc => { scenes++; (sc.items || []).forEach(i => { items++; if (i.assetId) ids.push(i.assetId); }); });
    } catch (e) {}
    return { scenes, items, ids: Array.from(new Set(ids)) };
  }
  const mb = n => (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + ' MB';

  /* ---------- أخذ نسخة (الحساب الثاني) ---------- */
  async function buildCopy() {
    try { saveScenes(); } catch (e) {}
    const ls = readProfile(), info = sceneInfo(ls), assets = [], blobs = [];
    for (const id of info.ids) {
      try { const b = await idbGet(id); if (b) { assets.push({ id, type: b.type || '', size: b.size }); blobs.push(b); } } catch (e) {}
    }
    const head = { app: 'StreamExtra', kind: 'copy', v: 2, at: new Date().toISOString(), ls, settings: setObj(), assets };
    const hb = new TextEncoder().encode(JSON.stringify(head));
    const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, hb.length, true);
    const blob = new Blob([new Uint8Array(MAGIC), len, hb, ...blobs]);
    return { buf: await blob.arrayBuffer(), info, missing: info.ids.length - assets.length, count: assets.length };
  }
  async function takeCopy(msg) {
    msg(L('جاري تجهيز النسخة...', 'Preparing the copy...'));
    let c; try { c = await buildCopy(); } catch (e) { msg(L('تعذّر تجهيز النسخة: ', 'Could not build the copy: ') + e.message, true); return; }
    const r = await api.privateSave(c.buf);
    if (r && r.ok) {
      msg(L('✔ تم حفظ النسخة', '✔ Copy saved') + ' (' + mb(r.size) + ')\n' + r.file + (c.missing ? '\n' + L('تنبيه: ' + c.missing + ' ملف غير موجود ولم يُضَف', 'Note: ' + c.missing + ' file(s) were missing') : ''));
      toast(L('✔ تم حفظ النسخة — أرسلها للجهاز الأساسي', '✔ Copy saved — send it to the main PC'));
    } else if (!(r && r.canceled)) msg(L('تعذّر الحفظ', 'Save failed') + (r && r.error ? ': ' + r.error : ''), true);
    else msg('');
  }

  /* ---------- قراءة ملف نسخة ---------- */
  function parseCopy(u8) {
    if (!u8 || u8.length < 9 || MAGIC.some((m, i) => u8[i] !== m)) throw new Error('bad');
    const hl = new DataView(u8.buffer, u8.byteOffset + 4, 4).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl)));
    if (!head || head.app !== 'StreamExtra' || head.kind !== 'copy' || !head.ls) throw new Error('bad');
    const d = JSON.parse(head.ls.se_scenes || 'null'); if (!d || !Array.isArray(d.scenes) || !d.scenes.length) throw new Error('bad');
    let off = 8 + hl; head._blobs = [];
    (head.assets || []).forEach(a => { head._blobs.push(new Blob([u8.subarray(off, off + a.size)], { type: a.type || '' })); off += a.size; });
    return head;
  }

  /* ---------- إضافة نسخة (الأساسي) ---------- */
  async function addCopy(msg) {
    const r = await api.privateLoad('pick');
    if (!r || !r.ok) { if (!(r && r.canceled)) msg(L('تعذّرت قراءة الملف', 'Could not read the file'), true); return; }
    let head; try { head = parseCopy(new Uint8Array(r.data)); } catch (e) { msg(L('الملف ليس نسخة Stream Extra صالحة.', 'This is not a valid Stream Extra copy.'), true); return; }
    const info = sceneInfo(head.ls), when = head.at ? new Date(head.at).toLocaleString(lang === 'en' ? 'en-GB' : 'ar') : '–';
    dlg({
      title: L('إضافة النسخة', 'Add the copy'),
      body: `<div style="line-height:1.9">${L('تاريخ النسخة', 'Copy date')}: <b dir="ltr">${E(when)}</b><br>${L('مشاهد', 'Scenes')}: <b>${info.scenes}</b> · ${L('عناصر', 'Sources')}: <b>${info.items}</b> · ${L('ملفات', 'Files')}: <b>${head._blobs.length}</b><br><br>${L('سيستبدل البرنامج مشاهدك وترتيبك وإعداداتك بهذه النسخة (تأخذ نسخة احتياطية قبلها وتقدر ترجع بزر «تراجع») ثم يعمل تحديث تلقائي.', 'Your scenes, layout and settings will be replaced by this copy (a backup is taken first; you can undo) and the app refreshes.')}</div>`,
      actions: [{ label: L('إلغاء', 'Cancel') }, { label: L('إضافة', 'Add'), kind: 'danger', cb: () => { applyCopy(head, msg); } }]
    });
  }
  async function applyCopy(head, msg) {
    msg(L('جاري التطبيق...', 'Applying...'));
    try {
      const cur = readProfile();
      localStorage.setItem(BACKUP_KEY, JSON.stringify({ ls: cur, settings: setObj(), assets: sceneInfo(cur).ids }));   // نسخة احتياطية
      for (let i = 0; i < head.assets.length; i++) await idbPut(head.assets[i].id, head._blobs[i]);
      window.__pvNoSave = true; clearProfile();
      Object.keys(head.ls).forEach(k => { if (/^se_/.test(k) && !isShared(k)) localStorage.setItem(k, head.ls[k]); });
      await applySettings(head.settings);
      location.reload();
    } catch (e) { window.__pvNoSave = false; msg(L('فشل التطبيق: ', 'Apply failed: ') + e.message, true); }
  }
  function undoCopy(msg) {
    let b = null; try { b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null'); } catch (e) {}
    if (!b || !b.ls) { msg(L('لا توجد نسخة احتياطية', 'No backup'), true); return; }
    dlg({
      title: L('تراجع', 'Undo'), body: L('الرجوع لمشاهدك وإعداداتك قبل آخر «إضافة نسخة»؟', 'Go back to your scenes and settings from before the last “Add copy”?'),
      actions: [{ label: L('إلغاء', 'Cancel') }, { label: L('تراجع', 'Undo'), kind: 'danger', cb: () => {
        window.__pvNoSave = true; clearProfile();
        Object.keys(b.ls).forEach(k => localStorage.setItem(k, b.ls[k]));
        localStorage.removeItem(BACKUP_KEY);
        applySettings(b.settings).finally(() => location.reload());
      } }]
    });
  }

  /* ---------- دخول / خروج الحساب الثاني ---------- */
  function enterSecond() {
    dlg({
      title: L('الدخول للحساب الثاني', 'Enter the secondary account'),
      body: L('يبدأ البرنامج بملف بيانات منفصل (مشاهد وعناصر وترتيب وإعدادات وملفات) بدون ما يلمس بياناتك الحالية. اعمل كل شيء ثم من «خاص» اضغط «أخذ نسخة». وبـ«تسجيل خروج» ترجع لبياناتك كما هي.', 'The app starts with a separate data profile (scenes, sources, layout, settings, files) without touching your current data. Do everything, then press “Take copy” in Private. “Log out” brings your own data back.'),
      actions: [{ label: L('إلغاء', 'Cancel') }, { label: L('دخول', 'Enter'), kind: 'danger', cb: () => {
        try { if (!localStorage.getItem(STASH_KEY)) localStorage.setItem(STASH_KEY, JSON.stringify(setObj())); } catch (e) {}
        window.__pvNoSave = true; localStorage.setItem(MODE_KEY, 'second'); location.reload();
      } }]
    });
  }
  function exitSecond() {
    dlg({
      title: L('تسجيل الخروج من الحساب الثاني', 'Log out of the secondary account'),
      body: L('سترجع لمشاهدك وإعداداتك الأصلية. تأكد إنك أخذت النسخة قبل الخروج (بيانات الحساب الثاني تبقى محفوظة وتقدر ترجع لها).', 'You will return to your own scenes and settings. Make sure you took the copy first (the secondary data stays saved; you can go back to it).'),
      actions: [{ label: L('إلغاء', 'Cancel') }, { label: L('تسجيل خروج', 'Log out'), kind: 'danger', cb: () => {
        let st = null; try { st = JSON.parse(localStorage.getItem(STASH_KEY) || 'null'); } catch (e) {}
        try { saveScenes(); } catch (e) {}
        window.__pvNoSave = true; localStorage.removeItem(MODE_KEY); localStorage.removeItem(STASH_KEY);
        (st ? applySettings(st) : Promise.resolve()).finally(() => location.reload());
      } }]
    });
  }

  /* ---------- الواجهة ---------- */
  function paintLock(err) {
    $p('mPrivate').innerHTML = `<div class="pv-lock">
      <div class="pv-big">${ic('lock', 36)}</div>
      <h3 style="margin:0">${L('أدخل كلمة السر', 'Enter the password')}</h3>
      <input type="password" id="pvPass" inputmode="numeric" autocomplete="off" maxlength="24" spellcheck="false">
      <div class="pv-err" id="pvErr">${err ? E(err) : ''}</div>
      <button class="save" id="pvGo" type="button">${ic('check', 16)}<span>${L('فتح', 'Unlock')}</span></button>
    </div>`;
    const inp = $p('pvPass');
    const go = async () => {
      if (await sha(inp.value.trim()) === PASS_HASH) { unlocked = true; paint(); }
      else { inp.classList.remove('bad'); void inp.offsetWidth; inp.classList.add('bad'); $p('pvErr').textContent = L('كلمة السر غير صحيحة', 'Wrong password'); inp.select(); }
    };
    $p('pvGo').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
  }

  function paint() {
    if (!unlocked) return paintLock();
    const el = $p('mPrivate');
    const hasBk = (() => { try { return !!localStorage.getItem(BACKUP_KEY); } catch (e) { return false; } })();
    if (IS2()) {
      const info = sceneInfo(readProfile());
      el.innerHTML = `<div class="pv-panel"><h3>${ic('layers', 18)} ${L('أنت في الحساب الثاني', 'You are in the secondary account')}</h3>
        <p>${L('عدّل كل شيء: المشاهد، العناصر، ترتيب الواجهة، الاختصارات، إعدادات الصوت والفيديو. لما تخلص اضغط «أخذ نسخة» وأرسل الملف للجهاز الأساسي.', 'Edit everything: scenes, sources, layout, hotkeys, audio and video settings. When done press “Take copy” and send the file to the main PC.')}</p>
        <div class="pv-stats"><div class="pv-stat"><b>${info.scenes}</b><small>${L('مشاهد', 'Scenes')}</small></div><div class="pv-stat"><b>${info.items}</b><small>${L('عناصر', 'Sources')}</small></div><div class="pv-stat"><b>${info.ids.length}</b><small>${L('ملفات', 'Files')}</small></div></div>
        <div class="pv-acts"><button class="save" id="pvTake" type="button">${ic('check', 16)}<span>${L('أخذ نسخة', 'Take copy')}</span></button>
        <button class="sbtn danger" id="pvExit" type="button">${ic('unlink', 14)}<span>${L('تسجيل خروج', 'Log out')}</span></button></div>
        <div class="hint" id="pvMsg" style="white-space:pre-line"></div></div>`;
    } else {
      el.innerHTML = `<div class="pv-cards">
        <button class="pv-card" id="pvAdd" type="button"><span class="pv-ic">${ic('plus', 24)}</span><b>${L('إضافة نسخة', 'Add copy')}</b><small>${L('اختر ملف نسخة (.sxsync) فيستبدل مشاهدك وإعداداتك وتبقى دائماً.', 'Pick a copy file (.sxsync); it replaces your scenes and settings and stays.')}</small></button>
        <button class="pv-card" id="pvSec" type="button"><span class="pv-ic">${ic('layers', 24)}</span><b>${L('حساب ثاني', 'Secondary account')}</b><small>${L('بيانات منفصلة تجهّز فيها كل شيء ثم تأخذ نسخة.', 'Separate data where you prepare everything, then take a copy.')}</small></button></div>
        ${hasBk ? `<div class="pv-acts" style="margin-top:14px"><button class="sbtn danger" id="pvUndo" type="button">${ic('refresh', 14)}<span>${L('تراجع عن آخر إضافة', 'Undo last add')}</span></button></div>` : ''}
        <div class="hint" id="pvMsg" style="white-space:pre-line;margin-top:12px"></div>`;
    }
    const msg = (m, bad) => { const x = $p('pvMsg'); if (x) { x.textContent = m; x.style.color = bad ? '#e5484d' : ''; } };
    const on = (id, fn) => { const b = $p(id); if (b) b.onclick = fn; };
    on('pvTake', () => takeCopy(msg)); on('pvExit', exitSecond);
    on('pvAdd', () => addCopy(msg)); on('pvSec', enterSecond); on('pvUndo', () => undoCopy(msg));
  }

  /* ---------- شارة الحساب الثاني (أخذ نسخة / خروج من أي مكان) ---------- */
  function paintBadge() {
    if (!IS2()) return;
    const b = document.createElement('div'); b.id = 'pvBadge'; b.className = 'on';
    b.innerHTML = `<span>${L('الحساب الثاني', 'Secondary account')}</span><button type="button" id="pvBT">${L('أخذ نسخة', 'Take copy')}</button><button type="button" id="pvBX" style="background:transparent;border:1px solid var(--line2);color:inherit">${L('خروج', 'Log out')}</button>`;
    document.body.appendChild(b);
    $p('pvBT').onclick = () => takeCopy(m => { if (m && m.length < 60) toast(m); });
    $p('pvBX').onclick = exitSecond;
  }

  /* ---------- ربط بصفحات الإعدادات ---------- */
  const prev = window.onSettingsPage;
  window.onSettingsPage = function (n) {
    if (prev) prev(n);
    if (n === 'private') {
      const hic = $p('stHic'); if (hic) hic.innerHTML = ic('lock', 20);
      const sub = $p('stSub'); if (sub) sub.textContent = t('pg_private');
      const ft = $p('stFoot'); if (ft) ft.hidden = true;
      unlocked = false; paintLock();   // كلمة السر مطلوبة في كل مرة تفتح الصفحة
    }
  };
  paintBadge();
  const nav = document.querySelector('#mTabs [data-mtab="private"]');
  if (nav) { nav.querySelectorAll('[data-i]').forEach(e => { e.textContent = t(e.dataset.i); }); if (typeof paintIcons === 'function') paintIcons(nav); }
  const grp = document.querySelector('#mTabs .st-grp[data-i="grpPrivate"]'); if (grp) grp.textContent = t('grpPrivate');
})();
