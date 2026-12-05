'use strict';
/* ============================================================
   v7.9 — مكتبة القياس (Ping + سرعة الرفع + معدل تحديث الشاشة)
   صفحة «فحص الإنترنت والجهاز» حُذفت من الإعدادات: الفحص كله صار داخل «جودة البث» (streamq.js) الذي يستعمل هذه الدوال عبر window.NCP.
   - كل شي async مع مهلة زمنية وزر إلغاء، ولا فيه حلقات ثقيلة تجمّد الواجهة.
   - ما يشتغل أثناء البث (عشان ما يخرّب البث).
   ============================================================ */
(() => {
  const UP_URL = 'https://speed.cloudflare.com/__up';
  const PING_URL = 'https://speed.cloudflare.com/__down?bytes=0';
  const UP_MS = 6000;            // مدة قياس الرفع
  const CHUNK = 512 * 1024;      // حجم كل دفعة رفع

  Object.assign(I18N.ar, {
    fpsLbl: 'عدد الإطارات في الثانية (FPS)', encLbl: 'مستوى ضغط المعالج (الجودة مقابل الحمل على الجهاز)',
    encFast: 'خفيف جداً - للأجهزة الضعيفة', encSuper: 'خفيف - أداء سريع', encBal: 'متوازن - سريع', encQ: 'جودة عالية (موصى به)', encHi: 'جودة أعلى - جهاز قوي', encMax: 'أعلى جودة - جهاز قوي جداً',
    ncCancel: 'إلغاء الفحص',
    ncLive: 'البث شغال الآن — أوقف البث أولاً ثم شغّل الفحص (حتى ما ينقطع البث).'
  });
  Object.assign(I18N.en, {
    fpsLbl: 'Frames per second (FPS)', encLbl: 'CPU load level (quality vs. load on your PC)',
    encFast: 'Very light - for weak PCs', encSuper: 'Light - fast performance', encBal: 'Balanced - fast', encQ: 'High quality (recommended)', encHi: 'Higher quality - strong PC', encMax: 'Highest quality - very strong PC',
    ncCancel: 'Cancel check',
    ncLive: 'You are live - stop the stream first, then run the check (so the stream is not interrupted).'
  });

  const sleep = (ms, sig) => new Promise(res => { const h = setTimeout(res, ms); if(sig) sig.addEventListener('abort', () => { clearTimeout(h); res(); }, { once: true }); });
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  let barHook = null;
  const setBar = p => { if(barHook) barHook(p); };

  /* ---------- 1) Ping ---------- */
  async function measurePing(sig){
    const times = [];
    for(let i = 0; i < 6 && !sig.aborted; i++){
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 2500);
      sig.addEventListener('abort', () => c.abort(), { once: true });
      const t0 = performance.now();
      try{ await fetch(PING_URL + '&r=' + Math.random(), { cache: 'no-store', signal: c.signal }); if(i > 0) times.push(performance.now() - t0); }   // أول طلب (اتصال جديد) نتجاهله
      catch(e){ /* تجاهل */ }
      clearTimeout(tm);
      setBar(4 + i * 3);
      await sleep(60, sig);
    }
    return times.length ? { ms: Math.round(med(times)), jitter: Math.round(Math.max(...times) - Math.min(...times)) } : null;
  }

  /* ---------- 2) Upload ---------- */
  function makeChunk(){
    const buf = new Uint8Array(CHUNK), seed = new Uint8Array(65536);
    crypto.getRandomValues(seed);
    for(let o = 0; o < CHUNK; o += seed.length) buf.set(seed.subarray(0, Math.min(seed.length, CHUNK - o)), o);
    return new Blob([buf]);
  }
  async function measureUpload(sig, from, to){
    const blob = makeChunk(), samples = [], t0 = performance.now();
    let bytes = 0, fails = 0;
    async function worker(){
      while(!sig.aborted && performance.now() - t0 < UP_MS && fails < 3){
        const c = new AbortController(), tm = setTimeout(() => c.abort(), 4500);
        sig.addEventListener('abort', () => c.abort(), { once: true });
        const s0 = performance.now();
        try{
          const r = await fetch(UP_URL, { method: 'POST', body: blob, cache: 'no-store', signal: c.signal });
          await r.arrayBuffer().catch(() => {});
          const dt = (performance.now() - s0) / 1000;
          if(dt > 0){ bytes += CHUNK; samples.push((CHUNK * 8 / 1e6) / dt); }
        }catch(e){ if(!sig.aborted) fails++; }
        clearTimeout(tm);
      }
    }
    const tick = setInterval(() => setBar(from + (to - from) * Math.min(1, (performance.now() - t0) / UP_MS)), 200);
    try{ await Promise.all([worker(), worker(), worker()]); } finally { clearInterval(tick); }
    const secs = (performance.now() - t0) / 1000;
    if(!bytes || samples.length < 2) return null;
    const avg = (bytes * 8 / 1e6) / secs;                 // Mbps إجمالي فعلي
    const sorted = samples.slice().sort((a, b) => a - b);
    const low = sorted[Math.floor(sorted.length * 0.2)];    // الأبطأ 20% = مقياس الثبات
    return { mbps: avg, stable: low >= avg * 0.5 / 3 };     // العمال 3 متوازيين، فالسرعة الواحدة ≈ avg/3
  }

  /* ---------- 3) Device ---------- */
  function rafFps(sig, ms){
    return new Promise(res => {
      let n = 0, t0 = performance.now();
      const step = now => {
        n++;
        if(sig.aborted || now - t0 >= ms) return res(n / ((now - t0) / 1000));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  /* v7.8: يستخدمها فحص الجودة (streamq.js) لقياس الإنترنت بنفس الطريقة */
  window.NCP = { async net(sig, onBar){ barHook = onBar || null; try{ const ping = await measurePing(sig); const up = sig.aborted ? null : await measureUpload(sig, 22, 100); return { ping, up }; } finally { barHook = null; } }, rafFps };
})();
