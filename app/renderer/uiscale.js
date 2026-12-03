'use strict';
/* ============================================================
   تحجيم الواجهة حسب الشاشة (v4.3)
   - يحسب معامل تكبير/تصغير من حجم نافذة البرنامج الفعلي (بوحدات ويندوز بعد نسبة DPI) ويطبّقه على كل الواجهة:
     شاشة 1080p = 100%، لابتوب صغير يصغّر قليلاً، 2K و 4K يكبّر بنفس النسبة، والشاشة العامودية تُحسب على عرضها.
   - الإعدادات ← عام ← «حجم الواجهة»: تلقائي (افتراضي) أو نسبة ثابتة من 70% إلى 200%.
   - الشات المضمّن (webview) يتبع نفس النسبة. لحذف الميزة: احذف هذا الملف وسطر <script src="uiscale.js">.
   ============================================================ */
(() => {
  const K = 'se_uiscale';                       // 'auto' أو رقم (مثلاً 110)
  const $s = id => document.getElementById(id);
  const OPTS = [70, 80, 90, 100, 110, 125, 150, 175, 200];
  Object.assign(I18N.ar, { usT: 'حجم الواجهة', usS: 'يتناسب كل شيء مع حجم الشاشة تلقائياً. غيّره إذا أردت الأحرف والأزرار أكبر أو أصغر.', usAuto: 'تلقائي (حسب الشاشة)', usNow: 'الحجم الحالي' });
  Object.assign(I18N.en, { usT: 'Interface size', usS: 'Everything fits the screen size automatically. Change it if you want text and buttons larger or smaller.', usAuto: 'Auto (fit the screen)', usNow: 'Current size' });

  let cur = 1, raf = 0, pref = LS.get(K, 'auto');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* الحجم الفعلي للنافذة بدون أثر التكبير الحالي */
  function physical() { return [Math.round(window.innerWidth * cur), Math.round(window.innerHeight * cur)]; }

  function autoFactor() {
    const [w, h] = physical();
    if (h > w * 1.05) return clamp(w / 900, 0.8, 2.2);                       // شاشة عامودية (مثل 1080×1920): حسب العرض
    return clamp(Math.min(w / 1920, h / 1080), 0.75, 2.4);                    // أفقية: 1920×1080 = 100%
  }
  const wanted = () => pref === 'auto' ? autoFactor() : clamp((parseInt(pref, 10) || 100) / 100, 0.5, 2.5);

  function webviews(z) {
    document.querySelectorAll('webview').forEach(wv => {
      const go = () => { try { wv.setZoomFactor(z); } catch (e) {} };
      try { go(); } catch (e) {}
      if (!wv.__zs) { wv.__zs = 1; wv.addEventListener('dom-ready', () => { try { wv.setZoomFactor(cur); } catch (e) {} }); }
    });
  }

  function apply() {
    raf = 0;
    if (!window.api || !api.setZoom) return;
    const z = Math.round(wanted() * 100) / 100;
    if (Math.abs(z - cur) < 0.015) { paint(); return; }
    cur = api.setZoom(z) || z;
    document.documentElement.style.setProperty('--ui-scale', String(cur));
    webviews(cur); paint();
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}           // يعيد رسم المعاينة والمقاسات
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(() => setTimeout(apply, 60)); };

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(soon, 120); });
  new MutationObserver(() => webviews(cur)).observe(document.body, { childList: true, subtree: true });

  /* ---------- بطاقة الإعدادات ---------- */
  let sel = null, out = null;
  function paint() { if (!sel) return; sel.value = pref === 'auto' ? 'auto' : String(parseInt(pref, 10) || 100); if (out) out.textContent = Math.round(cur * 100) + '%'; }
  function buildCard() {
    const host = $s('mGeneral'); if (!host || $s('usCard')) return;
    const sec = document.createElement('section'); sec.className = 'sp-card'; sec.id = 'usCard';
    sec.innerHTML = '<header><span class="sp-ic"><i data-ic="window"></i></span><span class="sp-t"><b data-i="usT"></b><small data-i="usS"></small></span></header>' +
      '<div class="us-row"><select id="usSel" class="us-sel"></select><span class="us-now"><small data-i="usNow"></small> <b id="usOut" dir="ltr"></b></span></div>';
    host.insertBefore(sec, host.firstChild);
    sel = $s('usSel'); out = $s('usOut');
    const fill = () => { sel.innerHTML = '<option value="auto">' + t('usAuto') + '</option>' + OPTS.map(n => '<option value="' + n + '">' + n + '%</option>').join(''); paint(); };
    fill();
    sel.addEventListener('change', () => { pref = sel.value; LS.set(K, pref); soon(); });
    try { paintIcons(); applyI18n(); } catch (e) {}
    new MutationObserver(() => { if (sel && sel.options[0] && sel.options[0].textContent !== t('usAuto')) fill(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
  }
  buildCard();
  apply();
  setTimeout(apply, 400);                            // بعد أن يتكبّر الإطار (maximize) عند الفتح
  /* يضبط الحجم فوراً (بدون انتظار) ثم يعيد الحساب مرة بعد استقرار حجم النافذة — يستدعيه main.js قبل إظهار النافذة */
  function settle() { return new Promise(res => { try { apply(); } catch (e) {} setTimeout(() => { try { apply(); } catch (e) {} res(cur); }, 90); }); }
  window.UIScale = { get: () => cur, apply: soon, settle };
})();
