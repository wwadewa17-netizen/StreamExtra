'use strict';
/* ============================================================
   شاشة التحميل (v4.7)
   تظهر من أول لحظة فتح البرنامج (HTML + CSS داخل index.html) وتبقى حتى يجهز كل شيء:
   الخطوط، الشعار، ملفات الواجهة، واختيار المنصة وحالة تسجيل دخول Kick — ثم تختفي بتلاشي ناعم.
   لها سقف زمني (6 ثوانٍ) كي لا تعلق أبداً. لحذفها: احذف هذا الملف وسطر <script src="boot.js"> وعنصر #boot وكتلة #bootCss من index.html.
   ============================================================ */
(() => {
  const el = document.getElementById('boot'); if (!el) return;
  const fill = document.getElementById('btFill'), sub = document.getElementById('btSub');
  const en = (() => { try { return localStorage.getItem('se_lang') === 'en'; } catch (e) { return false; } })();
  const T0 = performance.now(), MIN = 1300, MAX = 6000;
  const MSG = en
    ? ['Loading the studio…', 'Preparing your tools…', 'Checking your platform…', 'Almost ready…']
    : ['جاري تحميل الاستوديو…', 'جاري تجهيز الأدوات…', 'جاري فحص المنصة…', 'اكتمل تقريباً…'];
  let pct = 6, done = false, msgI = -1;
  const setP = (p, m) => {
    if (done) return;
    pct = Math.max(pct, Math.min(100, p)); if (fill) fill.style.width = pct + '%';
    if (m != null && m !== msgI && sub) { msgI = m; sub.style.opacity = 0; setTimeout(() => { if (!done) { sub.textContent = MSG[m]; sub.style.opacity = ''; } }, 160); }
  };

  const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  const imgReady = () => new Promise(r => { const i = el.querySelector('.bt-logo img'); if (!i || (i.complete && i.naturalWidth)) return r(); i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); });

  function finish() {
    if (done) return; setP(100, 3);
    const wait2 = Math.max(0, MIN - (performance.now() - T0));
    setTimeout(() => {
      if (done) return; done = true;
      el.classList.add('out'); document.documentElement.classList.add('booted');
      setTimeout(() => { try { el.remove(); const c = document.getElementById('bootCss'); if (c) c.remove(); } catch (e) {} }, 700);
      try { window.dispatchEvent(new Event('booted')); window.dispatchEvent(new Event('resize')); } catch (e) {}
    }, wait2 + 120);
  }

  setP(18, 0);
  setTimeout(finish, MAX);                                          // سقف أمان
  (async () => {
    await wait(imgReady(), 1500); setP(38, 0);
    await wait(document.fonts && document.fonts.ready, 1500); setP(58, 1);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));   // أول رسم للواجهة
    setP(72, 2);
    try { if (window.Platform && Platform.ready) await wait(Platform.ready, 4200); } catch (e) {}
    setP(92, 3);
    finish();
  })();
})();
