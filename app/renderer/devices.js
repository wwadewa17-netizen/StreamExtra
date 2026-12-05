'use strict';
/* ============================================================
   v3.0 · صفحة الصوت في الإعدادات: اختيار مخرج الصوت والمايك (مدخل الصوت) + «تعيين تلقائي» لفحص الجهاز
   - مخرج الصوت: تُسمع منه تجربة الصوت عبر AudioContext.setSinkId. البث لا يتأثر.
   - المايك: يُطبَّق على كل مصادر المايك الحالية، ويُستعمل لأي مايك جديد.
   ============================================================ */
(() => {
  Object.assign(I18N.ar, {
    dvT: 'الأجهزة الصوتية', dvS: 'اختر مخرج الصوت والمايك. التغيير يُطبَّق فوراً ويُحفظ تلقائياً.',
    dvOut: 'مخرج الصوت (للتجربة)', dvOutH: 'تجربة الصوت تُسمع من هذا الجهاز. المشاهدون لا يتأثرون.',
    dvMic: 'المايك (مدخل الصوت)', dvMicH: 'يُطبَّق على كل مصادر المايك في المشاهد.',
    dvRefresh: 'تحديث قائمة الأجهزة', dvDefault: 'الجهاز الافتراضي لويندوز', dvDev: 'جهاز صوت',
    dvAuto: 'ضبط تلقائي بعد الفحص', dvAutoH: 'مفعّل: بعد فحص الجهاز والإنترنت يبدّل البرنامج الإعداد غير المناسب إلى الأنسب تلقائياً. مطفأ: يبقى اختيارك كما هو وتظهر لك حالة «مدعوم / غير مدعوم» فقط.',
    dvOutFail: 'تعذر استخدام هذه السماعة، رجعنا للجهاز الافتراضي'
  });
  Object.assign(I18N.en, {
    dvT: 'Audio devices', dvS: 'Pick your audio output and your microphone. Changes apply instantly and save automatically.',
    dvOut: 'Audio output (for tests)', dvOutH: 'Sound tests play through this device. Viewers are not affected.',
    dvMic: 'Microphone (audio input)', dvMicH: 'Applies to every microphone source in your scenes.',
    dvRefresh: 'Refresh device list', dvDefault: 'Windows default device', dvDev: 'Audio device',
    dvAuto: 'Auto-adjust after the check', dvAutoH: 'On: after the device & internet check the app switches an unsuitable setting to the best one automatically. Off: your choice stays as it is and you only see the “Supported / Unsupported” status.',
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
