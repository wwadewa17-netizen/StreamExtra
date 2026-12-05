/* =====================================================================
   v3.1 · لوحة الدليل (Guide panel)
   أزرار في البار العلوي تفتح لوحة كاملة: شرح خطوة بخطوة (بث، ربط Kick، المصادر، الصوت، الاختصارات، حل المشاكل) مع صور توضيحية.
   كل النصوص بالعربي والإنجليزي، والصور SVG ملوّنة من متغيرات الثيم فتصلح للنهار والليل.
   ===================================================================== */
(function(){
  'use strict';
  Object.assign(IC, {
    book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M9 7h7M9 11h5"/>',
    rocket:'<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9A2.2 2.2 0 0 0 5 15z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>',
    lifebuoy:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M4.9 4.9l4.3 4.3M14.8 14.8l4.3 4.3M14.8 9.2l4.3-4.3M4.9 19.1l4.3-4.3"/>',
    bulb:'<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>',
    warn:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    arrowr:'<path d="M5 12h14M13 6l6 6-6 6"/>', arrowl:'<path d="M19 12H5M11 6l-6 6 6 6"/>'
  });
  const en = () => (typeof lang !== 'undefined' && lang === 'en');
  const L = (ar, e) => en() ? e : ar;
  const E = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  Object.assign(I18N.ar, { gdBtnApp:'تعرّف على البرنامج', gdBtnLive:'كيف أبدأ البث؟', gdBtnKick:'ربط Kick', gdBtnHelp:'مساعدة' });
  Object.assign(I18N.en, { gdBtnApp:'Get to know the app', gdBtnLive:'How to go live', gdBtnKick:'Link Kick', gdBtnHelp:'Help' });

  /* ---------------- أدوات رسم الصور ---------------- */
  const R = (x, y, w, h, r, c, extra) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r || 0}" class="${c || ''}" ${extra || ''}/>`;
  const T = (x, y, s, c, size, anchor) => `<text x="${x}" y="${y}" class="${c || 'tx'}" font-size="${size || 11}" text-anchor="${anchor || 'middle'}">${E(s)}</text>`;
  const N = (x, y, n) => `<g class="nb"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="12">${n}</text></g>`;
  const frame = inner => `<svg class="gimg" viewBox="0 0 520 300" xmlns="http://www.w3.org/2000/svg" direction="ltr">${R(0, 0, 520, 300, 16, 'bgf')}${inner}</svg>`;
  const win = (x, y, w, h, title) => R(x, y, w, h, 10, 'p ln') + R(x, y, w, 24, 10, 'hd') + R(x, y + 14, w, 10, 0, 'hd') + `<circle cx="${x + 14}" cy="${y + 12}" r="3.4" class="a"/><circle cx="${x + 26}" cy="${y + 12}" r="3.4" class="mu"/><circle cx="${x + 38}" cy="${y + 12}" r="3.4" class="mu"/>` + (title ? T(x + w / 2, y + 16, title, 'tm', 10) : '');
  let mcN = 0;
  const meter = (x, y, w, lvl) => { const id = 'mc' + (++mcN); return R(x, y, w, 8, 4, 'well ln') + `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${Math.max(0, w * lvl)}" height="8" rx="4"/></clipPath><g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="${w * .667}" height="8" class="gr"/><rect x="${x + w * .667}" y="${y}" width="${w * .183}" height="8" class="yl"/><rect x="${x + w * .85}" y="${y}" width="${w * .15}" height="8" class="rd"/></g>`; };

  /* 1) خريطة البرنامج */
  const imgApp = () => frame(
    R(14, 12, 492, 276, 12, 'p ln') +
    R(14, 12, 492, 26, 12, 'hd') + R(14, 26, 492, 12, 0, 'hd') + R(24, 18, 14, 14, 4, 'a') + T(70, 30, 'Stream Extra', 'tx b', 11) + R(180, 18, 58, 14, 7, 'well ln') + R(244, 18, 58, 14, 7, 'well ln') +
    R(400, 18, 96, 14, 7, 'well ln') +
    /* chat */ R(22, 46, 108, 190, 8, 'p2 ln') + T(76, 62, 'Kick', 'tm b', 10) + [0, 1, 2, 3, 4, 5].map(i => R(30, 72 + i * 22, 20, 5, 2, 'mu') + R(54, 72 + i * 22, 30 + (i * 17) % 40, 5, 2, 'ln2')).join('') + R(30, 212, 92, 16, 8, 'well ln') +
    /* preview */ R(140, 46, 232, 130, 8, 'stage ln') + R(172, 62, 168, 94, 4, 'prv') + R(184, 72, 54, 38, 3, 'a2') + R(250, 76, 70, 6, 3, 'mu') + R(250, 88, 52, 6, 3, 'mu') + R(250, 100, 60, 6, 3, 'mu') +
    /* docks */ R(140, 184, 70, 52, 7, 'p2 ln') + R(214, 184, 70, 52, 7, 'p2 ln') + R(288, 184, 84, 52, 7, 'p2 ln') + T(175, 197, L('المشاهد', 'Scenes'), 'tm', 8.5) + T(249, 197, L('العناصر', 'Sources'), 'tm', 8.5) + T(330, 197, L('خلاط الصوت', 'Mixer'), 'tm', 8.5) +
    meter(296, 208, 68, .7) + meter(296, 224, 68, .45) + R(148, 204, 54, 8, 3, 'sel') + R(148, 218, 54, 8, 3, 'ln2') + R(222, 204, 54, 8, 3, 'sel') + R(222, 218, 54, 8, 3, 'ln2') +
    /* controls */ R(382, 46, 112, 90, 8, 'p2 ln') + T(438, 62, L('التحكم', 'Controls'), 'tm b', 10) + R(392, 72, 92, 26, 8, 'btn') + T(438, 89, L('ابدأ البث', 'Start Stream'), 'wt b', 10) + R(392, 106, 92, 20, 6, 'well ln') + T(438, 120, '00:00:00', 'tm', 9) +
    R(382, 144, 112, 92, 8, 'p2 ln') + T(438, 160, L('الجلسة', 'Session'), 'tm b', 10) + R(392, 170, 44, 22, 5, 'well ln') + R(440, 170, 44, 22, 5, 'well ln') + R(392, 198, 92, 28, 5, 'well ln') + '<polyline points="396,220 414,210 430,216 450,204 470,212 480,206" class="chart"/>' +
    N(76, 250, 1) + N(256, 160, 2) + N(256, 252, 3) + N(438, 252, 4)
  );

  /* 2) ربط Kick */
  const imgKick = () => frame(
    win(16, 22, 236, 256, L('Kick · Creator Dashboard', 'Kick · Creator Dashboard')) +
    T(134, 58, 'Stream Settings', 'tx b', 12) + R(30, 70, 208, 8, 4, 'ln2') +
    T(36, 98, 'Stream URL', 'tm', 9.5, 'start') + R(30, 104, 208, 24, 7, 'well ln') + T(40, 120, 'rtmps://…/app', 'tm', 9.5, 'start') + R(204, 108, 28, 16, 5, 'a') + T(218, 119, 'copy', 'wt', 7.5) +
    T(36, 150, 'Stream Key', 'tm', 9.5, 'start') + R(30, 156, 208, 24, 7, 'well ln') + T(40, 172, 'sk_us-west-2_••••••••', 'tm', 9.5, 'start') + R(204, 160, 28, 16, 5, 'a') + T(218, 171, 'copy', 'wt', 7.5) +
    R(30, 200, 208, 56, 8, 'warnbox') + T(134, 224, L('لا تشارك مفتاح البث مع أحد', 'Never share your stream key'), 'wr b', 10.5) + T(134, 240, L('أي شخص يملكه يقدر يبث على قناتك', 'Anyone with it can stream on your channel'), 'tm', 9) +
    '<path d="M254 150 C 276 150, 276 150, 296 150" class="arr"/><path d="M290 144 L298 150 L290 156" class="arr"/>' +
    win(268, 22, 238, 256, L('الإعدادات ← ربط Kick', 'Settings → Kick link')) +
    R(280, 56, 214, 36, 9, 'btn') + R(292, 66, 16, 16, 8, 'kick') + T(402, 78, L('تسجيل الدخول بحساب Kick', 'Sign in with Kick account'), 'wt b', 10.5) +
    T(284, 112, L('رابط البث (Stream URL)', 'Stream URL'), 'tm', 9.5, 'start') + R(280, 118, 214, 24, 7, 'well ln') + T(290, 134, 'rtmps://…/app', 'tm', 9.5, 'start') +
    T(284, 160, L('مفتاح البث (Stream Key)', 'Stream Key'), 'tm', 9.5, 'start') + R(280, 166, 214, 24, 7, 'well ln') + T(290, 182, '••••••••••••••', 'tm', 11, 'start') +
    R(280, 204, 214, 30, 9, 'btn') + T(387, 223, L('حفظ وربط مع Kick', 'Save & connect'), 'wt b', 10.5) + R(280, 244, 80, 18, 9, 'okp') + T(320, 257, L('● متصل', '● Connected'), 'ok b', 9.5) +
    N(288, 56, 1) + N(30, 102, 2) + N(282, 118, 3) + N(486, 206, 4)
  );

  /* 3) المشاهد والعناصر */
  const imgSrc = () => frame(
    R(14, 14, 300, 272, 12, 'stage ln') + R(40, 36, 248, 140, 6, 'prv') + R(52, 48, 110, 76, 4, 'a2') + R(52, 48, 110, 76, 4, 'selb') +
    ['nw', 'ne', 'sw', 'se'].map((p, i) => `<rect x="${(i % 2 ? 158 : 48)}" y="${(i < 2 ? 44 : 120)}" width="8" height="8" rx="2" class="hnd"/>`).join('') +
    R(176, 56, 96, 8, 4, 'mu') + R(176, 74, 74, 8, 4, 'mu') + R(176, 92, 84, 8, 4, 'mu') + R(176, 128, 96, 34, 6, 'p2 ln') + T(224, 150, 'LIVE', 'tx b', 12) +
    R(30, 194, 270, 80, 10, 'p ln') + T(165, 210, L('المشاهد', 'Scenes'), 'tm b', 10) + R(40, 220, 76, 40, 6, 'sel') + R(122, 220, 76, 40, 6, 'p2 ln') + R(204, 220, 86, 40, 6, 'p2 ln') + T(78, 244, L('اللعب', 'Gameplay'), 'tx b', 9.5) + T(160, 244, L('دردشة', 'Just chat'), 'tm', 9.5) + T(247, 244, L('قريباً', 'Be right back'), 'tm', 9.5) +
    R(326, 14, 180, 272, 12, 'p ln') + R(326, 14, 180, 26, 12, 'hd') + R(326, 28, 180, 12, 0, 'hd') + T(416, 31, L('إضافة عنصر', 'Add source'), 'tx b', 11) +
    [['camera', L('كاميرا', 'Camera')], ['monitor', L('الشاشة', 'Screen')], ['window', L('نافذة', 'Window')], ['image', L('صورة', 'Image')], ['text', L('نص', 'Text')], ['mic', L('مايك', 'Microphone')], ['desk', L('صوت الجهاز', 'Desktop audio')]].map((a, i) => R(336, 48 + i * 33, 160, 28, 8, i === 1 ? 'sel' : 'p2 ln') + R(344, 54 + i * 33, 16, 16, 5, i > 4 ? 'a' : 'mu') + T(430, 66 + i * 33, a[1], i === 1 ? 'tx b' : 'tm', 10.5)).join('') +
    N(60, 40, 1) + N(24, 208, 2) + N(496, 62, 3)
  );

  /* 4) الصوت بنمط OBS */
  const imgAudio = () => {
    const X0 = 64, W = 388, FW = 316;
    const ticks = [-60, -50, -40, -30, -20, -10, 0].map(d => { const x = X0 + (d + 60) / 60 * W; return `<line x1="${x}" y1="-2" x2="${x}" y2="3" class="tk"/>` + T(x, 12, d, 'tm', 8); }).join('');
    const card = (y, name, db, lvl, vol, muted) =>
      R(26, y, 468, 112, 14, 'p ln') + R(40, y + 12, 26, 26, 8, muted ? 'rdsoft' : 'a2') + T(76, y + 30, name, 'tx b', 12.5, 'start') + T(480, y + 30, db, muted ? 'rd b' : 'tx b', 11.5, 'end') +
      `<g transform="translate(0 ${y + 46})">${meter(X0, 0, W, lvl)}<g transform="translate(0 15)">${ticks}</g></g>` +
      R(X0, y + 87, FW, 6, 3, 'well ln') + R(X0, y + 87, FW * vol, 6, 3, muted ? 'mu' : 'a') + R(X0 + FW / 2 - 1, y + 81, 2, 18, 1, 'tk2') + R(X0 + FW * vol - 6, y + 79, 12, 22, 4, 'knob') +
      R(392, y + 79, 60, 22, 7, 'well ln') + T(422, y + 94, muted ? '−∞ dB' : (vol === .5 ? '0.0 dB' : '−2.5 dB'), muted ? 'tm b' : 'tx b', 10.5) +
      R(462, y + 76, 26, 26, 8, muted ? 'rdsoft' : 'gsoft');
    return frame(card(18, L('المايك', 'Microphone'), '−12.4 dB', .74, .5, false) + card(142, L('صوت الجهاز', 'Desktop audio'), '−∞ dB', 0, .42, true) +
      N(36, 32, 1) + N(486, 38, 2) + N(46, 96, 3) + N(46, 140, 4) + N(475, 94, 5));
  };

  /* 5) بدء البث */
  const imgLive = () => frame(
    R(14, 14, 492, 38, 12, 'p ln') + R(26, 24, 18, 18, 5, 'a') + T(86, 38, 'Stream Extra', 'tx b', 12) + R(190, 24, 70, 18, 9, 'redp') + T(225, 37, 'LIVE  00:12:45', 'wt b', 9) + R(270, 24, 60, 18, 9, 'well ln') + T(300, 37, '👁 128', 'tm', 9.5) + R(338, 24, 70, 18, 9, 'well ln') + T(373, 37, '♥ 3.2K', 'tm', 9.5) +
    R(14, 62, 300, 224, 12, 'stage ln') + R(36, 80, 256, 144, 6, 'prv livebd') + R(52, 94, 112, 78, 4, 'a2') + R(180, 100, 96, 8, 4, 'mu') + R(180, 118, 70, 8, 4, 'mu') + R(180, 136, 82, 8, 4, 'mu') + R(24, 240, 280, 36, 8, 'p ln') + T(164, 262, L('المعاينة = نفس اللي بيشوفه المشاهدون', 'The preview shows exactly what viewers see'), 'tm', 10) +
    R(326, 62, 180, 130, 12, 'p ln') + T(416, 82, L('التحكم', 'Controls'), 'tm b', 10.5) + R(340, 94, 152, 44, 12, 'btn live') + T(416, 122, L('إيقاف البث', 'Stop Stream'), 'wt b', 13) + R(340, 148, 152, 32, 8, 'well ln') + T(416, 169, '00:12:45', 'tx b', 14) +
    R(326, 202, 180, 84, 12, 'p ln') + T(416, 222, L('جودة البث', 'Stream quality'), 'tm b', 10.5) + R(340, 232, 48, 22, 6, 'sel') + R(394, 232, 48, 22, 6, 'p2 ln') + R(448, 232, 44, 22, 6, 'p2 ln') + T(364, 247, '720p', 'tx b', 9.5) + T(418, 247, '1080p', 'tm', 9.5) + T(470, 247, '60fps', 'tm', 9.5) + T(416, 274, L('شبكتك مفحوصة تلقائياً', 'Network is checked automatically'), 'tm', 9) +
    N(190, 20, 1) + N(500, 120, 2) + N(498, 214, 3) + N(26, 74, 4)
  );

  /* 6) الاختصارات */
  const imgKeys = () => frame(
    R(24, 22, 472, 256, 14, 'p ln') +
    [[L('بدء / إيقاف البث', 'Start / stop stream'), ['Ctrl', 'Shift', 'S']], [L('فتح / كتم المايك', 'Mic on / off'), ['Ctrl', 'M']], [L('فتح / كتم صوت الجهاز', 'Desktop audio on / off'), ['Ctrl', 'D']], [L('كتم كل الأصوات', 'Mute everything'), ['Ctrl', 'Shift', 'M']], [L('المشهد التالي', 'Next scene'), ['Ctrl', '→']]].map((r, i) => {
      const y = 38 + i * 46, ks = r[1].map((k, j) => { const w = k.length > 2 ? 40 : 28; return { k, w }; });
      let x = 478 - ks.reduce((a, b) => a + b.w + 6, 0) + 6; const caps = ks.map(o => { const s = R(x, y + 8, o.w, 26, 7, 'key') + T(x + o.w / 2, y + 25, o.k, 'tx b', 10.5); x += o.w + 6; return s; }).join('');
      return R(36, y, 448, 42, 10, i === 0 ? 'sel' : 'p2 ln') + R(46, y + 9, 24, 24, 7, i === 0 ? 'a' : 'mu') + T(86, y + 26, r[0], i === 0 ? 'tx b' : 'tm', 11.5, 'start') + caps;
    }).join('') + N(40, 36, 1) + N(472, 36, 2)
  );

  /* 7) حل المشاكل */
  const imgFix = () => frame(
    R(24, 22, 224, 256, 14, 'p ln') + T(136, 46, L('قائمة الفحص السريع', 'Quick checklist'), 'tx b', 12) +
    [L('تسجيل الدخول بـ Kick', 'Signed in to Kick'), L('رابط ومفتاح البث', 'Stream URL + key'), L('عنصر ظاهر بالمعاينة', 'Item visible in preview'), L('مؤشر الصوت يتحرك', 'Audio meter moves'), L('الجهاز والإنترنت مفحوصان', 'Device & internet checked')].map((s, i) =>
      R(38, 62 + i * 40, 196, 32, 9, 'p2 ln') + `<circle cx="${220}" cy="${78 + i * 40}" r="9" class="${i < 4 ? 'gdot' : 'ydot'}"/>` + `<path d="${i < 4 ? `M${215.5} ${78 + i * 40} l3 3 l5.5 -6` : `M220 ${73 + i * 40} v6 M220 ${83 + i * 40} h.01`}" class="chk"/>` + T(124, 82 + i * 40, s, 'tx', 10.5)).join('') +
    R(268, 22, 228, 256, 14, 'p ln') + T(382, 46, L('مؤشر الصوت', 'Audio meter'), 'tx b', 12) +
    [[L('منخفض جداً', 'Too quiet'), .18, 'low'], [L('ممتاز', 'Great'), .62, 'good'], [L('عالي', 'Loud'), .84, 'high'], [L('تشويش!', 'Distorting!'), .98, 'clip']].map((m, i) =>
      T(282, 78 + i * 52, m[0], 'tm b', 10, 'start') + meter(282, 86 + i * 52, 200, m[1]) + `<circle cx="${486}" cy="${68 + i * 52}" r="4" class="${m[2] === 'good' ? 'gdot' : m[2] === 'low' ? 'bdot' : m[2] === 'high' ? 'ydot' : 'rdot'}"/>`).join('') +
    T(382, 268, L('خلّي الذروة بالأخضر والأصفر', 'Keep peaks in green / yellow'), 'tm', 9.5)
  );

  /* ---------------- المحتوى ---------------- */
  const SECTIONS = () => [
    { id:'start', icon:'book', img:imgApp,
      title:L('تعرّف على البرنامج', 'Get to know the app'),
      sub:L('جولة سريعة: وين كل شي وكيف تبدأ بخمس خطوات', 'A quick tour: where everything is, and how to start in five steps'),
      legend:[L('شات Kick على اليسار: تقرأ وتكتب وتشرف على القناة', 'Kick chat on the left: read, write and moderate'), L('المعاينة بالوسط: تحرّك وتكبّر العناصر بالفأرة', 'Preview in the middle: move and resize items with the mouse'), L('المشاهد والعناصر وخلاط الصوت تحت المعاينة (نفس فكرة OBS)', 'Scenes, sources and the audio mixer under the preview (OBS-style)'), L('التحكم والجلسة على اليمين: زر البث، المؤقت والإحصائيات', 'Controls and session on the right: stream button, timer and stats')],
      steps:[
        { t:L('سجّل دخولك بحساب Kick', 'Sign in with your Kick account'), d:L('من «الإعدادات ← ربط Kick» اضغط «تسجيل الدخول بحساب Kick». تنفتح نافذة، سجّل دخولك مرة وحدة وتنغلق لحالها ويبقى الدخول محفوظاً.', 'Open “Settings → Kick link” and press “Sign in with Kick account”. A window opens: sign in once and it closes by itself, the login stays saved.'), go:['settings:kick', L('افتح إعدادات Kick', 'Open Kick settings')] },
        { t:L('الصق رابط ومفتاح البث', 'Paste the stream URL and key'), d:L('من Kick ← Creator Dashboard ← Stream Settings انسخ «Stream URL» و«Stream Key» والصقهم في نفس صفحة الإعدادات، ثم اضغط «حفظ وربط».', 'From Kick → Creator Dashboard → Stream Settings copy “Stream URL” and “Stream Key”, paste them on the same settings page, then press “Save & connect”.') },
        { t:L('جهّز مشهدك', 'Build your scene'), d:L('اضغط «+» في صندوق العناصر وأضف كاميرا أو شاشة أو صورة أو نص. حرّكها بالسحب وكبّرها من الزوايا.', 'Press “+” in the Sources box and add a camera, screen, image or text. Drag to move, pull the corners to resize.') },
        { t:L('اضبط الصوت', 'Set your audio'), d:L('حرّك شريط كل مصدر في خلاط الصوت لين يوصل المؤشر للأخضر والأصفر، وجرّب بزر «تجربة في البث» قبل ما تبدأ.', 'Move each source’s bar in the audio mixer until the meter reaches green/yellow, and use “Test on stream” before you start.') },
        { t:L('ابدأ البث', 'Go live'), d:L('اضغط «ابدأ البث» في لوحة التحكم. لما تشوف LIVE والمؤقت فأنت على الهوا.', 'Press “Start Stream” in Controls. When you see LIVE and the timer, you are on air.') }
      ] },
    { id:'live', icon:'rocket', img:imgLive,
      title:L('كيف أبدأ البث؟', 'How to go live'),
      sub:L('من الصفر لين تصير على الهوا، وكيف تتابع بثك', 'From zero to on-air, and how to watch your stream'),
      legend:[L('البار العلوي يعرض حالة البث (LIVE) والمؤقت والمشاهدين والمتابعين', 'The top bar shows LIVE, the timer, viewers and followers'), L('زر البث يتحول لأحمر «إيقاف البث» أثناء البث', 'The stream button turns into a red “Stop Stream” while live'), L('جودة البث تنضبط من الإعدادات ← جودة الفيديو', 'Stream quality is set in Settings → Video quality'), L('المعاينة هي نفس الصورة اللي توصل للمشاهدين', 'The preview is the same picture viewers get')],
      steps:[
        { t:L('تأكد من الربط', 'Check the link'), d:L('لازم تكون مسجّل دخولك ومحفوظ رابط ومفتاح البث. الحالة تظهر «متصل» بصفحة ربط Kick.', 'You must be signed in with the URL and key saved. The status shows “Connected” on the Kick link page.'), go:['settings:kick', L('افتح ربط Kick', 'Open Kick link')] },
        { t:L('اختر الجودة', 'Pick the quality'), d:L('من «الإعدادات ← جودة البث» يفحص البرنامج جهازك وإنترنتك، ثم اختر دقة (480p / 720p / 1080p) ومعدل إطارات يناسبوا جهازك. إذا ما كنت متأكد اضغط «اختر الأنسب لجهازي». بعد بدء البث اضغط «افحص الجودة في Kick» لتتأكد أن الجودة (مثل 1080p60) ظاهرة للمشاهدين.', 'In “Settings → Stream quality” the app checks your device and internet, then pick a resolution (480p / 720p / 1080p) and frame rate that suit your PC. If unsure, press “Pick the best for my device”. After going live press “Check quality on Kick” to confirm the quality (e.g. 1080p60) shows for viewers.'), go:['settings:video', L('افتح جودة الفيديو', 'Open video quality')] },
        { t:L('افحص الصوت', 'Check the audio'), d:L('اضغط «تجربة في البث» على المايك: اتكلم وتأكد إن المؤشر يوصل الأخضر والأصفر وما يلمس الأحمر.', 'Press “Test on stream” on your mic: speak and make sure the meter reaches green/yellow without touching red.') },
        { t:L('اضغط ابدأ البث', 'Press Start Stream'), d:L('بعد ثواني يتحول الزر لـ «إيقاف البث» ويظهر LIVE والمؤقت. افتح قناتك على Kick وتأكد.', 'After a few seconds the button becomes “Stop Stream” and LIVE plus the timer appear. Open your Kick channel to confirm.') },
        { t:L('تابع بثك', 'Watch your stream'), d:L('اقرأ الشات من العمود الأيسر، وتابع المشاهدين والمتابعين وأعلى عدد من لوحة «الجلسة». التبويبات: النشاط، الإشراف، القناة، معلومات البث.', 'Read chat on the left and follow viewers, followers and peak in “Session”. Tabs: Activity, Moderation, Channel, Stream info.') },
        { t:L('أنهِ البث', 'End the stream'), d:L('اضغط «إيقاف البث». ننصحك تتأكد إن المؤقت وقف قبل ما تسكّر البرنامج.', 'Press “Stop Stream”. Make sure the timer has stopped before you close the app.') }
      ] },
    { id:'kick', icon:'link', img:imgKick,
      title:L('ربط Kick', 'Link Kick'),
      sub:L('خطوتين بس: تسجيل دخول + رابط ومفتاح البث', 'Just two things: sign in + stream URL and key'),
      legend:[L('اضغط «تسجيل الدخول بحساب Kick» وسجّل دخولك', 'Press “Sign in with Kick account” and log in'), L('من لوحة Kick انسخ Stream URL و Stream Key', 'From the Kick dashboard copy Stream URL and Stream Key'), L('الصقهم بخانات الرابط والمفتاح', 'Paste them into the URL and key boxes'), L('اضغط «حفظ وربط مع Kick» وانتظر «متصل»', 'Press “Save & connect” and wait for “Connected”')],
      steps:[
        { t:L('افتح إعدادات Kick', 'Open the Kick settings'), d:L('اضغط «الإعدادات» في لوحة التحكم ثم «ربط Kick» من القائمة.', 'Press “Settings” in Controls, then “Kick link” in the menu.'), go:['settings:kick', L('افتح إعدادات Kick', 'Open Kick settings')] },
        { t:L('سجّل دخولك', 'Sign in'), d:L('اضغط «تسجيل الدخول بحساب Kick». القناة تُؤخذ تلقائياً من الحساب اللي تدخل فيه، ما في داعي تكتب اسمها.', 'Press “Sign in with Kick account”. The channel is taken automatically from the account you sign in with, no need to type it.') },
        { t:L('انسخ الرابط والمفتاح من Kick', 'Copy the URL and key from Kick'), d:L('افتح Kick ← Creator Dashboard ← Stream Settings. انسخ «Stream URL» ثم «Stream Key».', 'Open Kick → Creator Dashboard → Stream Settings. Copy “Stream URL”, then “Stream Key”.'), go:['kick:dashboard/stream', L('افتح لوحة Kick', 'Open Kick dashboard')], tip:L('مفتاح البث سري: لا تعرضه على الشاشة ولا ترسله لأحد. إذا انكشف أعد توليده من Kick.', 'Your stream key is secret: never show it on screen or send it to anyone. If it leaks, regenerate it on Kick.') },
        { t:L('الصقهم واحفظ', 'Paste and save'), d:L('الصق الرابط والمفتاح في الخانتين ثم «حفظ وربط مع Kick». البرنامج يصلّح الرابط لحاله (يضيف :443/app) ويفصل المفتاح لو لصقتهم معاً.', 'Paste both into the boxes, then “Save & connect”. The app fixes the URL by itself (adds :443/app) and splits the key if you pasted them together.') },
        { t:L('تأكد إنك متصل', 'Make sure you are connected'), d:L('لما تشوف «متصل» بجانب بطاقة الاتصال والشات يشتغل على اليسار فأنت جاهز.', 'When you see “Connected” on the connection card and chat works on the left, you are ready.') }
      ] },
    { id:'scenes', icon:'layers', img:imgSrc,
      title:L('المشاهد والعناصر', 'Scenes & sources'),
      sub:L('رتّب شاشة البث: كاميرا، شاشة، صور، نصوص وأصوات', 'Arrange your stream: camera, screen, images, text and audio'),
      legend:[L('اسحب العنصر لتحريكه وكبّره من الزوايا. عجلة الفأرة تكبّر وتصغّر', 'Drag an item to move it, pull the corners to resize. Mouse wheel scales it'), L('كل مشهد له عناصره ومستويات صوته، وتنقل بينها بنقرة أو باختصار', 'Each scene has its own items and audio levels; switch with a click or a hotkey'), L('«+» لإضافة كاميرا، شاشة، نافذة، صورة، نص، مايك أو صوت الجهاز', '“+” adds a camera, screen, window, image, text, mic or desktop audio')],
      steps:[
        { t:L('أنشئ مشاهد', 'Create scenes'), d:L('اضغط «+» تحت «المشاهد». مثال: «لعب»، «دردشة»، «سأعود قريباً».', 'Press “+” under “Scenes”. Example: “Gameplay”, “Just chat”, “Be right back”.') },
        { t:L('أضف العناصر', 'Add sources'), d:L('«+» تحت «العناصر» ثم اختر النوع. المايك وصوت الجهاز ينتقلوا تلقائياً للمشاهد الجديدة.', '“+” under “Sources”, then pick the type. Your mic and desktop audio carry over to new scenes automatically.') },
        { t:L('رتّب الطبقات', 'Order the layers'), d:L('الأسهم تحت قائمة العناصر ترفع العنصر لقدّام أو ترجعه لورا. العين تخفي وتظهر العنصر.', 'The arrows under the Sources list move an item forward or back. The eye shows or hides it.') },
        { t:L('اضبط الخصائص', 'Tune properties'), d:L('زر «الخصائص» يفتح لوحة جانبية للحجم والموضع والفلاتر وربط صوت بالعنصر.', 'The “Properties” button opens a side panel for size, position, filters and linking a sound to the item.') }
      ] },
    { id:'audio', icon:'volume', img:imgAudio,
      title:L('نظام الصوت', 'Audio system'),
      sub:L('خلاط على طريقة OBS: مؤشر بالديسيبل، شريط تحكم، كتم وتجربة', 'An OBS-style mixer: dB meter, fader, mute and test'),
      legend:[L('اسم المصدر وأيقونته. البطاقة تتلوّن لما يكون الصوت شغال', 'Source name and icon. The card lights up while it carries sound'), L('قراءة الديسيبل الحالية (الذروة). 0 dB هو الحد الأعلى', 'Current peak in dB. 0 dB is the ceiling'), L('مؤشر المستوى: أخضر آمن، أصفر قوي، أحمر خطر تشويش', 'Level meter: green safe, yellow strong, red risks distortion'), L('شريط التحكم (Fader) يرفع ويخفض المصدر في البث', 'The fader raises or lowers the source on stream'), L('زر الكتم وزر الإعدادات/التجربة لكل مصدر', 'Mute and settings/test buttons for each source')],
      steps:[
        { t:L('اقرأ المؤشر', 'Read the meter'), d:L('المؤشر يتحرك بحسب صوتك. الهدف: الذروة بين الأخضر والأصفر (تقريباً من −20 إلى −6 dB) وما تلمس الأحمر.', 'The meter moves with your sound. Aim for peaks between green and yellow (about −20 to −6 dB) and never touch red.') },
        { t:L('حرّك الشريط', 'Move the fader'), d:L('اسحب الشريط لتعديل مستوى المصدر في البث. 0 dB هو المستوى الأصلي، وتقدر ترفع للأعلى لو الصوت واطي.', 'Drag the fader to set the source level on stream. 0 dB is the original level; go higher if the sound is quiet.') },
        { t:L('اكتم بنقرة', 'Mute in one click'), d:L('زر السماعة يكتم المصدر عن البث فقط. لكتم كل شي دفعة وحدة استعمل اختصار «كتم كل الأصوات».', 'The speaker button mutes the source on stream only. To mute everything at once use the “Mute everything” hotkey.') },
        { t:L('جرّب قبل البث', 'Test before going live'), d:L('الترس ← «تجربة في البث»: تسمع المصدر بنفس المستوى اللي بيوصل للمشاهدين، مع مؤشر كبير ونصيحة. التجربة محلية ولا توصل للبث.', 'Gear → “Test on stream”: you hear the source at the level viewers get, with a big meter and advice. It is local and never reaches the stream.'), tip:L('إذا المشاهدين سمعوا الصوت مرتين، ممكن «صوت الجهاز» يلتقط سماعاتك: اكتمه أو استعمل سماعات.', 'If viewers hear a sound twice, “Desktop audio” may be re-capturing your speakers: mute it or use headphones.') },
        { t:L('اختر الأجهزة', 'Choose devices'), d:L('من «الإعدادات ← الصوت» اختر المايك ومخرج الصوت.', 'In “Settings → Audio” pick your microphone and sound output.'), go:['settings:audio', L('افتح إعدادات الصوت', 'Open audio settings')] }
      ] },
    { id:'keys', icon:'keyboard', img:imgKeys,
      title:L('الاختصارات', 'Hotkeys'),
      sub:L('تحكم بالبث من لوحة المفاتيح حتى وأنت داخل اللعبة', 'Control the stream from your keyboard, even in-game'),
      legend:[L('اختصار لكل إجراء: اضغط على الخانة ثم اضغط الأزرار', 'One key per action: click the box, then press the keys'), L('استعمل Ctrl أو Alt مع زر حتى ما تضغط الأزرار العادية بالغلط', 'Use Ctrl or Alt with a key so normal typing never triggers it')],
      steps:[
        { t:L('افتح صفحة الاختصارات', 'Open the hotkeys page'), d:L('«الإعدادات ← الاختصارات». الإجراءات الأساسية فوق، والباقي تحت «إجراءات إضافية».', '“Settings → Hotkeys”. Essential actions are on top, the rest under “More actions”.'), go:['settings:hotkeys', L('افتح الاختصارات', 'Open hotkeys')] },
        { t:L('سجّل اختصار', 'Record a key'), d:L('اضغط على الخانة ثم اضغط الأزرار اللي بدك. Esc للإلغاء و Backspace للمسح.', 'Click the box, then press the keys you want. Esc cancels and Backspace clears.') },
        { t:L('اشتغل بالخلفية', 'Works in the background'), d:L('فعّل «تعمل حتى والبرنامج في الخلفية» لتتحكم بالبث وأنت داخل اللعبة.', 'Turn on “Work even in the background” to control the stream while gaming.') }
      ] },
    { id:'fix', icon:'lifebuoy', img:imgFix,
      title:L('حل المشاكل', 'Troubleshooting'),
      sub:L('أشهر المشاكل وحلولها السريعة', 'The most common problems and quick fixes'),
      legend:[L('قائمة فحص سريعة قبل ما تسأل: غالباً المشكلة بوحدة منها', 'A quick checklist: the problem is usually one of these'), L('المؤشر يعطيك حكم فوري على مستوى الصوت', 'The meter gives you an instant verdict on your level')],
      faq:[
        [L('البث ما يبدأ', 'The stream won’t start'), L('تأكد من تسجيل الدخول ومن رابط ومفتاح البث (بدون مسافات). افحص جهازك وإنترنتك من «الإعدادات ← جودة البث». إذا انتهت صلاحية المفتاح ولّد واحد جديد من Kick.', 'Check you are signed in and that the URL and key are pasted without spaces. Run the device & internet check in “Settings → Stream quality”. If the key expired, generate a new one on Kick.')],
        [L('المشاهدين ما يسمعوني', 'Viewers can’t hear me'), L('تأكد إن المايك مضاف وغير مكتوم وإن المؤشر يتحرك. جرّب «تجربة في البث». اختر المايك الصحيح من «الإعدادات ← الصوت».', 'Make sure the mic is added, not muted, and the meter moves. Try “Test on stream”. Pick the right mic in “Settings → Audio”.')],
        [L('الصوت مشوّش أو عالي', 'Audio is distorted or loud'), L('نزّل شريط المصدر لين يصير المؤشر أخضر وأصفر وما يلمس الأحمر. إذا كان صوت الجهاز عالي نزّله أكثر من المايك.', 'Lower the source fader until the meter is green/yellow and never touches red. If desktop audio is loud, lower it more than the mic.')],
        [L('الشات ما يظهر', 'Chat doesn’t show'), L('اضغط أيقونة التشخيص (i) فوق الشات وأعد تسجيل الدخول بحساب Kick. تأكد من اتصال الإنترنت.', 'Press the diagnostics (i) icon above chat and sign in with Kick again. Check your internet connection.')],
        [L('الصورة تقطّع', 'The picture stutters'), L('نزّل الدقة أو معدل الإطارات من «جودة البث»، أو اضغط «اختر الأنسب لجهازي» بعد الفحص.', 'Lower the resolution or frame rate in “Stream quality”, or press “Pick the best for my device” after the check.')],
        [L('كيف أحدّث البرنامج؟', 'How do I update the app?'), L('«الإعدادات ← التحديثات» ثم «تحقق من التحديثات». عند وجود إصدار جديد اضغط «حدّث الآن» وبيعيد فتح نفسه.', '“Settings → Updates” then “Check for updates”. When a new version exists press “Update now” and the app reopens itself.')]
      ] }
  ];

  /* ---------------- العرض ---------------- */
  let cur = 'start';
  const ov = () => document.getElementById('gdOv'), box = () => document.getElementById('gdBox');
  const SEEN = 'se_guide_seen';
  function goAct(a){
    const [k, v] = a.split(':');
    close();
    if(k === 'settings' && typeof openSettings === 'function') openSettings(v);
    else if(k === 'kick' && window.api && api.openKick) api.openKick(v);
  }
  function render(){
    const S = SECTIONS(), i = Math.max(0, S.findIndex(x => x.id === cur)), s = S[i], rtl = !en();
    const nav = S.map((x, j) => `<button type="button" class="gd-nav ${x.id === cur ? 'on' : ''}" data-gs="${x.id}"><span class="gd-ni">${ic(x.icon, 17)}</span><span class="gd-nt">${E(x.title)}</span><em>${j + 1}</em></button>`).join('');
    const legend = s.legend ? `<ol class="gd-leg">${s.legend.map((l, j) => `<li><b>${j + 1}</b><span>${E(l)}</span></li>`).join('')}</ol>` : '';
    const steps = s.steps ? `<div class="gd-steps">${s.steps.map((st, j) => `<article class="gd-step"><span class="gd-sn">${j + 1}</span><div class="gd-sb"><h4>${E(st.t)}</h4><p>${E(st.d)}</p>${st.tip ? `<div class="gd-tip">${ic('bulb', 15)}<span>${E(st.tip)}</span></div>` : ''}${st.go ? `<button type="button" class="gd-go" data-go="${st.go[0]}">${E(st.go[1])}${ic(rtl ? 'arrowl' : 'arrowr', 15)}</button>` : ''}</div></article>`).join('')}</div>` : '';
    const faq = s.faq ? `<div class="gd-faq">${s.faq.map((f, j) => `<details ${j === 0 ? 'open' : ''}><summary>${ic('warn', 16)}<span>${E(f[0])}</span>${ic('chev', 15)}</summary><p>${E(f[1])}</p></details>`).join('')}</div>` : '';
    const prev = S[i - 1], next = S[i + 1];
    box().dir = rtl ? 'rtl' : 'ltr';
    box().innerHTML = `
      <aside class="gd-side"><div class="gd-brand"><img src="../assets/logo.png" alt=""><div><b>Stream <em>Extra</em></b><small>${E(L('الدليل الكامل', 'Complete guide'))}</small></div></div><nav>${nav}</nav>
        <div class="gd-side-foot">${ic('bulb', 15)}<span>${E(L('تقدر تفتح الدليل بأي وقت من البار العلوي', 'Open this guide anytime from the top bar'))}</span></div></aside>
      <section class="gd-main"><header class="gd-head"><span class="gd-hic">${ic(s.icon, 22)}</span><div class="gd-ht"><h2>${E(s.title)}</h2><small>${E(s.sub)}</small></div><button type="button" class="icon-btn" id="gdX" aria-label="close">${ic('x')}</button></header>
        <div class="gd-scroll" id="gdScroll"><div class="gd-hero"><div class="gd-img">${s.img()}</div>${legend}</div>${steps}${faq}</div>
        <footer class="gd-foot"><button type="button" class="gd-pn" data-gs="${prev ? prev.id : ''}" ${prev ? '' : 'disabled'}>${ic(rtl ? 'arrowr' : 'arrowl', 16)}<span>${E(prev ? prev.title : '')}</span></button><span class="gd-dots">${S.map(x => `<i class="${x.id === cur ? 'on' : ''}"></i>`).join('')}</span><button type="button" class="gd-pn next" data-gs="${next ? next.id : ''}" ${next ? '' : 'disabled'}><span>${E(next ? next.title : '')}</span>${ic(rtl ? 'arrowl' : 'arrowr', 16)}</button></footer></section>`;
  }
  function open(id){
    if(id) cur = id; render(); ov().classList.add('open');
    try{ localStorage.setItem(SEEN, '1'); }catch(e){} document.querySelectorAll('.tn.new').forEach(b => b.classList.remove('new'));
    const sc = document.getElementById('gdScroll'); if(sc) sc.scrollTop = 0;
  }
  function close(){ ov().classList.remove('open'); }
  document.getElementById('topNav').addEventListener('click', e => { const b = e.target.closest('[data-guide]'); if(b) open(b.dataset.guide); });
  ov().addEventListener('mousedown', e => { if(e.target === ov()) close(); });
  box().addEventListener('click', e => {
    if(e.target.closest('#gdX')){ close(); return; }
    const g = e.target.closest('[data-go]'); if(g){ goAct(g.dataset.go); return; }
    const n = e.target.closest('[data-gs]'); if(n && n.dataset.gs && !n.disabled){ cur = n.dataset.gs; render(); const sc = document.getElementById('gdScroll'); if(sc) sc.scrollTop = 0; }
  });
  window.addEventListener('keydown', e => { if(e.key === 'Escape' && ov().classList.contains('open')){ e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  window.openGuide = open;
  /* الأيقونات والنصوص رُسمت قبل تحميل هذا الملف: نكملها الآن */
  (function(){ const nav = document.getElementById('topNav'); paintIcons(nav); nav.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); }); nav.querySelectorAll('[data-tt]').forEach(el => { el.title = t(el.dataset.tt); }); })();
  try{ if(!localStorage.getItem(SEEN)){ const b = document.querySelector('.tn[data-guide="start"]'); if(b) b.classList.add('new'); } }catch(e){}
})();
