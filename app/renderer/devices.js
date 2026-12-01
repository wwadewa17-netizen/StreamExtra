'use strict';
/* ============================================================
   v2.9 · صفحة الصوت في الإعدادات: اختيار سماعتي (مخرج الصوت) والمايك (مدخل الصوت) + «تعيين تلقائي» لفحص الإنترنت
   - سماعتي: تُطبَّق على كل ما تسمعه أنت (الخلاط، التجارب، الأصوات) عبر AudioContext.setSinkId. البث لا يتأثر.
   - المايك: يُطبَّق على كل مصادر المايك الحالية، ويُستعمل لأي مايك جديد.
   ============================================================ */
(() => {
  Object.assign(I18N.ar, {
    dvT: 'الأجهزة الصوتية', dvS: 'اختر سماعتك والمايك. التغيير يُطبَّق فوراً ويُحفظ تلقائياً.',
    dvOut: 'سماعتي (مخرج الصوت)', dvOutH: 'كل ما تسمعه أنت (الخلاط والتجارب) يخرج من هذا الجهاز. المشاهدون لا يتأثرون.',
    dvMic: 'المايك (مدخل الصوت)', dvMicH: 'يُطبَّق على كل مصادر المايك في المشاهد.',
    dvRefresh: 'تحديث قائمة الأجهزة', dvDefault: 'الجهاز الافتراضي لويندوز', dvDev: 'جهاز صوت',
    dvAuto: 'تعيين تلقائي بعد الفحص', dvAutoH: 'مفعّل: بعد فحص الإنترنت والجهاز يضبط البرنامج أفضل جودة وإطارات (FPS) مباشرة. مطفأ: تظهر التوصية فقط وتطبّقها أنت بزر «تطبيق التوصية».',
    dvOutFail: 'تعذر استخدام هذه السماعة، رجعنا للجهاز الافتراضي'
  });
  Object.assign(I18N.en, {
    dvT: 'Audio devices', dvS: 'Pick your headphones and your microphone. Changes apply instantly and save automatically.',
    dvOut: 'My headphones (audio output)', dvOutH: 'Everything you hear (mixer and tests) plays through this device. Viewers are not affected.',
    dvMic: 'Microphone (audio input)', dvMicH: 'Applies to every microphone source in your scenes.',
    dvRefresh: 'Refresh device list', dvDefault: 'Windows default device', dvDev: 'Audio device',
    dvAuto: 'Auto-set after the check', dvAutoH: 'On: after the internet & device check the app sets the best quality and frame rate (FPS) right away. Off: only the recommendation is shown and you apply it with “Apply recommendation”.',
    dvOutFail: 'Could not use this output device, fell back to the default'
  });
  const BAD = new Set(['default', 'communications']);
  let lastOut = null;
  async function list(kind) {
    try { const d = await navigator.mediaDevices.enumerateDevices(); return d.filter(x => x.kind === kind && !BAD.has(x.deviceId)); } catch (e) { return []; }
  }
  async function ensureLabels() {
    try {
      const d = await navigator.mediaDevices.enumerateDevices();
      if (d.some(x => x.kind === 'audioinput' && x.label)) return;
      const st = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      st.getTracks().forEach(x => x.stop());
    } catch (e) {}
  }
  function fill(sel, devs, cur) {
    const o = [`<option value="">${esc(t('dvDefault'))}</option>`].concat(devs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || (t('dvDev') + ' ' + (i + 1)))}</option>`));
    sel.innerHTML = o.join('');
    sel.value = devs.some(d => d.deviceId === cur) ? cur : '';
  }
  async function refresh(withLabels) {
    if (withLabels) await ensureLabels();
    const [o, m] = await Promise.all([list('audiooutput'), list('audioinput')]);
    fill($('outDevSel'), o, (settings && settings.outDev) || '');
    fill($('micDevSel'), m, (settings && settings.micDev) || '');
    const a = $('autoQ'); if (a) a.checked = !settings || settings.autoQ !== false;
  }
  window.applyOutDevice = async function (id) {
    if (id === undefined) id = (settings && settings.outDev) || '';
    if (id === lastOut && mixer) return; lastOut = id;
    if (!id && !mixer) return;
    try { const c = getMixer().ctx; if (c.setSinkId) await c.setSinkId(id || ''); }
    catch (e) { lastOut = null; if (id) { try { const c = getMixer().ctx; await c.setSinkId(''); } catch (e2) {} try { toast('⚠ ' + t('dvOutFail'), 4500); } catch (e3) {} } }
  };
  function applyMic(id) {
    const name = id ? ($('micDevSel').selectedOptions[0] || {}).text || '' : '';
    S.scenes.forEach(sc => sc.items.forEach(it => { if (it.type === 'mic') { it.deviceId = id; it.deviceName = name; } }));
    try { syncLive(); renderProps(); persist(); } catch (e) {}
  }
  $('outDevSel').addEventListener('change', e => { settings.outDev = e.target.value; applyOutDevice(e.target.value); });
  $('micDevSel').addEventListener('change', e => { settings.micDev = e.target.value; applyMic(e.target.value); });
  $('autoQ').addEventListener('change', e => { settings.autoQ = e.target.checked; });
  $('dvRefresh').onclick = () => refresh(true);
  if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', () => { if ($('ov').classList.contains('open')) refresh(false); });
  const _openSettings = openSettings;
  openSettings = function (tab) { _openSettings(tab); refresh(false).then(() => { try { $('micDevSel').options.length <= 1 && refresh(true); } catch (e) {} }); };
  const _apply = applyI18n;
  applyI18n = function () { _apply(); try { refresh(false); } catch (e) {} };
  refresh(false);
})();
