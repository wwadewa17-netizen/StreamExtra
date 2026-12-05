'use strict';
/* ============================================================
   v8.0: تسريع بكرت الشاشة (يريّح المعالج فتصل 60 إطار وتظهر 1080p60) + فحص Kick مبسّط + زر «لم تظهر؟» يصلح السبب تلقائياً.
   إعدادات جودة البث (v7.9: جودات Kick فقط + فحص الجهاز والإنترنت + فحص ظهور الجودة في Kick)
   - دقة البث: 480p / 720p / 1080p فقط (حدود Kick). 2K و4K حُذفتا لأن Kick لا تدعمهما.
   - فحص الجهاز والشاشة والإنترنت أولاً، ثم «مدعوم / قد تظهر مشاكل / غير مدعوم» لكل دقة وإطارات.
   - زر «افحص الجودة في Kick»: يقرأ قائمة الجودة التي تعرضها Kick للمشاهدين ويتأكد أن (1080p60 مثلاً) موجودة.
   - الإطارات: 30 أو 60 fps
   - بطاقات جاهزة (خفيف / متوازن / احترافي / فائق) + ضبط يدوي للجودة (Bitrate) وضغط المعالج.
   - يقرأ app.js القيم من الحقول المخفية resSel / fpsSel ومن bitrate / encSel.
   ============================================================ */
(() => {
  const RES = { 480: [854, 480, '480p', 'SD'], 720: [1280, 720, '720p', 'HD'], 1080: [1920, 1080, '1080p', 'Full HD'] };
  const FPSL = [30, 60];
  /* v7.9: الجودات المسموحة في Kick فقط (480p / 720p / 1080p). 2K و4K محذوفتان لأن Kick لا تدعمهما */
  const UI_RES = QC.RESL;
  const LADDER = QC.LADDER;
  const REC = QC.REC;
  const ENC = QC.ENC_LIST;
  const capIdx = (res, fps) => ENC.indexOf(QC.encCap(res, fps));   // v7.8: نفس منطق ffargs.js
  const PRESETS = [
    { k: 'light',    res: 720,  fps: 30, enc: 'faster',    ic: 'zap' },
    { k: 'balanced', res: 1080, fps: 30, enc: 'veryfast',  ic: 'check' },
    { k: 'pro',      res: 1080, fps: 60, enc: 'superfast', ic: 'star' },
    { k: 'smooth',   res: 720,  fps: 60, enc: 'veryfast',  ic: 'spark' }
  ];

  Object.assign(I18N.ar, {
    spIntroT: 'إعدادات البث', spIntroS: 'كل قسم مشروح تحته. إذا ما كنت متأكد اختر بطاقة جاهزة من «جودة البث» وسيضبط البرنامج الباقي، ثم اضغط حفظ.',
    spConnT: 'الاتصال بالمنصة', spConnS: 'رابط ومفتاح البث من لوحة تحكم Kick (Creator Dashboard ← Stream)', spUrlH: 'انسخه من Kick. لو نسيت منه /app أو :443 البرنامج يصلحها لحاله.', spKeyH: 'سري: لا تعطيه لأحد ولا تعرضه في البث. إذا تسرّب جدّده من Kick.',
    spConnOk: 'جاهز للبث', spConnNo: 'غير مكتمل',
    spResH: 'الدقة الأعلى = وضوح أكبر لكن تحتاج معالج قوي وإنترنت أسرع.', spFpsH: '30 مناسب لأغلب البثوث. 60 أنعم للألعاب السريعة لكنه يضاعف الحمل.', spBrH: 'كمية البيانات المرسلة في الثانية. لازم تبقى أقل من سرعة رفع إنترنتك بحوالي 30%.',
    spEncT: 'التشفير (Encoder)', spEncS: 'كيف يضغط البرنامج الفيديو قبل إرساله. التفاصيل التقنية بشرح مبسّط.',
    spEncH: 'الأخف يقلل حمل المعالج لكنه يعطي جودة أقل بنفس الـ Bitrate. «جودة عالية» هو الافتراضي. الخيارات الأعلى (fast / medium) تعطي صورة أنظف بنفس الـ Bitrate لكنها تحتاج معالجاً قوياً وإلا يتأخر البث.',
    spRc: 'نمط التحكم بالجودة', spRcH: 'CBR = سرعة إرسال ثابتة (الأفضل للبث المباشر وموصى به من المنصات). VBR = متغيّرة وتوفّر بيانات لكن قد تسبب تقطيعاً.',
    spKf: 'المسافة بين الإطارات المفتاحية', spKfH: 'ثانية واحدة (الافتراضي) = أقل تأخير عند المشاهد حسب توصية Amazon IVS. 2 ثانية (حد Kick الأقصى) تعطي صورة أنظف قليلاً لكن بتأخير أكبر قليلاً.',
    spLl: 'التأخير مقابل الجودة', spLlH: 'تأخير منخفض = ردود فعل أسرع مع الشات. جودة أعلى = صورة أحسن بنفس الـ Bitrate لكن التأخير يزيد.',
    spLlLow: 'تأخير منخفض (موصى به)', spLlQ: 'جودة أعلى (تأخير أكبر)',
    spRcCbr: 'CBR - ثابت (موصى به)', spRcVbr: 'VBR - متغيّر',
    spKfS: '{n} ثانية',
    spAudT: 'الصوت', spAudS: 'جودة صوت البث (الميكروفون وصوت الخلاط). التردد ثابت 48 kHz.',
    spAbr: 'جودة الصوت (Bitrate)', spAbrH: '128 كافية للكلام، و160-192 للموسيقى.', spAch: 'القنوات', spAchH: 'ستيريو لصوت أوضح للموسيقى والألعاب. مونو يوفر بيانات للكلام فقط.',
    spAchSt: 'ستيريو (موصى به)', spAchMo: 'مونو',
    spFinT: 'ملخص الإعدادات', spFinS: 'هذا ما سيُستخدم عند الضغط على «ابدأ البث».', spReset: 'استعادة الإعدادات الافتراضية', spResetDone: 'تمت استعادة الافتراضي — اضغط «حفظ» لتثبيته',
    spFRes: 'الدقة والإطارات', spFBr: 'جودة الفيديو', spFEnc: 'التشفير', spFAud: 'الصوت', spFKf: 'الإطار المفتاحي', spFLat: 'نمط التأخير',
    sqT: 'جودة البث', sqS: 'اختر الدقة والإطارات، أو ابدأ ببطاقة جاهزة. كل شي يتضبط لك تلقائياً.',
    sqRes: 'دقة البث', sqPreset_light: 'خفيف', sqPreset_balanced: 'متوازن', sqPreset_pro: 'احترافي', sqPreset_smooth: 'سلس',
    sqNoteLim: 'حدود Kick الرسمية: أقصى 1080p و60 إطار و8000 kbps (H.264 و CBR). لذلك تظهر هنا الجودات المسموحة في Kick فقط (480p / 720p / 1080p).',
    sqRecTag: '★ موصى به', sqPerHour: 'تقريباً \u200E{g} GB\u200E لكل ساعة بث',
    sqSumRes: 'الدقة', sqSumFps: 'الإطارات', sqSumBr: 'الجودة',
    sqNoteOk: 'الإعداد مناسب. لو انقطع البث أو سخن الجهاز، خفّف الدقة أو الإطارات.',
    sqNoteLowBr: '⚠ الجودة (Bitrate) منخفضة لهذه الدقة؛ ستظهر الصورة ضعيفة. اختر الموصى به ({r} kbps).',
    sqNoteHeavy: '⚠ هذه الدقة تحتاج معالج قوي ورفع إنترنت عالٍ. لو تقطّع البث، اختر دقة أقل أو 30 إطار.',
    sqNoteFps30: 'لعرض خيار 1080p60 عند المشاهدين اختر 60 إطار. مع 30 إطار يظهر 1080p30 فقط.',
    sqNoteLat: 'التأخير المنخفض مفعّل دائماً في كل الجودات (إطار مفتاحي كل ثانية، بدون B-frames). سرعة الترميز القصوى محدودة تلقائياً حسب الدقة والإطارات حتى لا يتأخر الجهاز فيكبر التأخير.',
    sqNoteUp: 'المشهد يُرسم فعلياً بدقة البث ({w}×{h}) — النص والأشكال حادّة، والكاميرا والشاشة تُلتقط بنفس الدقة إذا جهازك يدعمها. الصور والفيديوهات منخفضة الدقة تبقى بتفاصيلها الأصلية. بعد بدء البث ستجد القياس الحقيقي في صفحة «مراجعة وقياس».'
  });
  Object.assign(I18N.en, {
    spIntroT: 'Stream settings', spIntroS: 'Every section is explained below it. If unsure, pick a ready preset in "Stream quality" and the app adjusts the rest, then press Save.',
    spConnT: 'Platform connection', spConnS: 'Stream URL and key from Kick (Creator Dashboard → Stream)', spUrlH: 'Copy it from Kick. If /app or :443 is missing, the app fixes it automatically.', spKeyH: 'Secret: never share it or show it on stream. If leaked, regenerate it on Kick.',
    spConnOk: 'Ready to stream', spConnNo: 'Incomplete',
    spResH: 'Higher resolution = sharper picture but needs a stronger CPU and faster internet.', spFpsH: '30 suits most streams. 60 is smoother for fast games but doubles the load.', spBrH: 'Data sent per second. Keep it about 30% below your upload speed.',
    spEncT: 'Encoder', spEncS: 'How the app compresses the video before sending it, in plain words.',
    spEncH: 'Lighter presets reduce CPU load but give lower quality at the same bitrate. "High quality" is the default. The higher options (fast / medium) give a cleaner picture at the same bitrate but need a strong CPU, otherwise the stream falls behind.',
    spRc: 'Rate control', spRcH: 'CBR = constant send rate (best for live, recommended by platforms). VBR = variable, saves data but may cause stutter.',
    spKf: 'Keyframe interval', spKfH: '1 second (default) = lowest viewer-side delay per Amazon IVS guidance. 2 seconds (Kick\'s maximum) gives a slightly cleaner picture but a slightly larger delay.',
    spLl: 'Latency vs quality', spLlH: 'Low latency = faster reactions with chat. Higher quality = better picture at the same bitrate but more delay.',
    spLlLow: 'Low latency (recommended)', spLlQ: 'Higher quality (more delay)',
    spRcCbr: 'CBR - constant (recommended)', spRcVbr: 'VBR - variable',
    spKfS: '{n} seconds',
    spAudT: 'Audio', spAudS: 'Stream audio quality (mic and mixer sound). Sample rate is fixed at 48 kHz.',
    spAbr: 'Audio quality (Bitrate)', spAbrH: '128 is enough for speech; 160-192 for music.', spAch: 'Channels', spAchH: 'Stereo for clearer music/games. Mono saves data for speech only.',
    spAchSt: 'Stereo (recommended)', spAchMo: 'Mono',
    spFinT: 'Settings summary', spFinS: 'This is what will be used when you press "Start stream".', spReset: 'Restore defaults', spResetDone: 'Defaults restored — press Save to keep them',
    spFRes: 'Resolution & frame rate', spFBr: 'Video quality', spFEnc: 'Encoder', spFAud: 'Audio', spFKf: 'Keyframe', spFLat: 'Latency mode',
    sqT: 'Stream quality', sqS: 'Pick resolution and frame rate, or start with a ready preset. Everything adjusts automatically.',
    sqRes: 'Stream resolution', sqPreset_light: 'Light', sqPreset_balanced: 'Balanced', sqPreset_pro: 'Pro', sqPreset_smooth: 'Smooth',
    sqNoteLim: 'Kick official limits: max 1080p, 60 fps and 8,000 kbps (H.264, CBR). So only Kick-supported qualities are listed here (480p / 720p / 1080p).',
    sqRecTag: '★ Recommended', sqPerHour: 'About {g} GB per hour of streaming',
    sqSumRes: 'Resolution', sqSumFps: 'Frame rate', sqSumBr: 'Bitrate',
    sqNoteOk: 'Settings look good. If the stream drops or your PC gets hot, lower the resolution or frame rate.',
    sqNoteLowBr: '⚠ Bitrate is low for this resolution; the picture will look soft. Pick the recommended value ({r} kbps).',
    sqNoteHeavy: '⚠ This resolution needs a strong CPU and fast upload. If the stream stutters, choose a lower resolution or 30 fps.',
    sqNoteFps30: 'To offer 1080p60 to viewers choose 60 fps. With 30 fps only 1080p30 is possible.',
    sqNoteLat: 'Low latency is always on in every quality (keyframe every second, no B-frames). The slowest encoder preset is capped automatically by resolution and frame rate so your PC does not fall behind and grow the delay.',
    sqNoteUp: 'The scene is truly rendered at the stream resolution ({w}×{h}) — text and shapes are sharp, and the camera/screen are captured at that resolution when your device supports it. Low-resolution images/videos keep their own detail. After you go live, see the real measurements in "Review & measure".'
  });


  /* ============ v7.8: نصوص فحص الجهاز و«مدعوم / غير مدعوم» ============ */
  Object.assign(I18N.ar, {
    scT: 'فحص جهازك قبل اختيار الجودة', scS: 'يفحص الشاشة والمعالج (ترميز حقيقي) والذاكرة وسرعة رفع الإنترنت، ثم يبيّن لك ما هو مدعوم وما قد يسبب مشاكل.',
    scRun: 'افحص جهازي', scAgain: 'أعد الفحص', scNeeded: 'مطلوب الفحص', scDone: 'تم الفحص', scBusy: 'جارٍ الفحص…',
    scScreen: 'الشاشة', scCpu: 'المعالج', scMem: 'الذاكرة', scNet: 'رفع الإنترنت', scCores: 'أنوية', scNetNA: 'تعذّر القياس',
    scTier_exc: 'ترميز ممتاز', scTier_good: 'ترميز جيد', scTier_mid: 'ترميز متوسط', scTier_weak: 'ترميز ضعيف',
    scStepDev: 'فحص المعالج بترميز حقيقي (3 ثوانٍ)…', scStepHz: 'قياس معدل تحديث الشاشة…', scStepNet: 'قياس سرعة الرفع…',
    scBest: 'الأنسب لجهازك: <b>{q}</b> · {br} Mbps', scBestWarn: 'جهازك أو إنترنتك لا يدعمان جودة عالية: أفضل متاح هو الأقل. أغلق البرامج الأخرى وجرّب كابل شبكة.',
    scNoLive: 'البث شغال الآن — أوقف البث ثم أعد الفحص. نستخدم آخر فحص محفوظ.',
    sqLocked: 'افحص جهازك أولاً: بعد الفحص تظهر لك الجودات المدعومة لجهازك وشاشتك وإنترنتك، ويُضبط كل شيء تلقائياً.',
    sqBest: 'اختر الأنسب لجهازي', sqSup: 'مدعوم', sqRisk: 'قد تظهر مشاكل', sqUnsup: 'غير مدعوم',
    sqOkT: '✓ مدعوم', sqOkS: 'كل شيء مناسب لهذه الجودة تم ضبطه تلقائياً على جهازك.',
    sqRiskT: '⚠ مدعوم لكن قد تظهر مشاكل', sqRiskS: 'يعمل، لكن على الحد الأقصى لجهازك أو إنترنتك.',
    sqBadT: '✕ غير مدعوم', sqBadS: 'تقدر تستخدمه، لكن ممكن تظهر مشاكل في البث (تقطيع أو تأخير).',
    sqAuto: 'ضُبط تلقائياً', sqAutoBr: 'جودة الفيديو', sqAutoEnc: 'ضغط المعالج', sqAutoKf: 'إطار مفتاحي كل ثانية', sqAutoCbr: 'CBR ثابت', sqAutoLat: 'تأخير منخفض',
    sqLat_ok: 'التأخير المتوقع: منخفض', sqLat_risky: 'التأخير: قد يرتفع أحياناً', sqLat_bad: 'التأخير: قد يرتفع كثيراً',
    sqAutoSwitched: 'الإعداد السابق غير مدعوم لجهازك، فاخترنا الأنسب: {q}',
    sqBadToast: 'هذا الخيار غير مدعوم لجهازك أو إنترنتك الحاليين — يمكنك استخدامه لكن ممكن تظهر مشاكل',
    sqR_cpu: 'معالج جهازك لا يلحق ترميز هذه الجودة بالوقت الحقيقي (≈{x}× والحد الأدنى {n}×)، فسيتأخر البث ويتقطع.',
    sqR_cpuTight: 'المعالج على الحد (≈{x}×): قد يتقطع البث لو شغّلت لعبة ثقيلة بنفس الوقت.',
    sqR_net: 'رفع إنترنتك ({u} Mbps) أقل من المطلوب لهذه الجودة (يلزم حوالي {n} Mbps).',
    sqR_netTight: 'رفع الإنترنت يكفي بالكاد، لذلك خُفّضت جودة الفيديو إلى {b} kbps.',
    sqR_unstable: 'اتصالك غير مستقر (تذبذب بالسرعة) وقد يسبب تقطيعاً بهذه الدقة.',
    sqR_hz: 'شاشتك {hz} Hz فقط، وهذا لا يكفي لـ {fps} إطار.',
    sqR_ram: 'ذاكرة جهازك ({g} GB) قليلة لهذه الدقة.',
    sqR_brPlatform: 'Kick تقبل حتى 8000 kbps فقط؛ ما فوقه قد يُرفض أو يُخنق.',
    sqR_brNet: 'جودة الفيديو أعلى من رفع إنترنتك المتاح (≈{u} kbps): سيتقطع البث ويزيد التأخير.',
    sqR_brLow: 'جودة الفيديو منخفضة لهذه الدقة (الحد الأدنى {n} kbps): ستظهر الصورة ضعيفة.',
    sqI_screenLow: 'شاشتك {w}×{h} أصغر من دقة البث؛ التقاط الشاشة سيُكبَّر (لا وضوح إضافي حقيقي من الشاشة).',
    sqI_noBench: 'تعذّر اختبار الترميز على جهازك، فالحكم على المعالج تقديري.',
    sqI_netUnknown: 'تعذّر قياس الإنترنت، فالحكم على سرعة الرفع غير متاح. اختر جودة تناسب سرعة رفعك.',
    sqNoteOk2: 'ملاحظة: «مدعوم» تعني أن الجهاز والشاشة والإنترنت يتحمّلون الجودة. لو تغيّر وضعك (لعبة ثقيلة، واي فاي) أعد الفحص.'
  });
  Object.assign(I18N.en, {
    scT: 'Check your device before picking quality', scS: 'Checks your screen, CPU (real encode test), memory and upload speed, then shows what is supported and what may cause problems.',
    scRun: 'Check my device', scAgain: 'Check again', scNeeded: 'Check needed', scDone: 'Checked', scBusy: 'Checking…',
    scScreen: 'Screen', scCpu: 'CPU', scMem: 'Memory', scNet: 'Upload speed', scCores: 'cores', scNetNA: 'Could not measure',
    scTier_exc: 'Excellent encoding', scTier_good: 'Good encoding', scTier_mid: 'Fair encoding', scTier_weak: 'Weak encoding',
    scStepDev: 'Testing the CPU with a real encode (3 s)…', scStepHz: 'Measuring screen refresh rate…', scStepNet: 'Measuring upload speed…',
    scBest: 'Best for your device: <b>{q}</b> · {br} Mbps', scBestWarn: 'Your device or internet cannot support high quality: the lowest option is the best available. Close other programs and try a network cable.',
    scNoLive: 'You are live — stop the stream, then check again. Using the last saved check.',
    sqLocked: 'Check your device first: afterwards you see which qualities your device, screen and internet support, and everything is set automatically.',
    sqBest: 'Pick the best for my device', sqSup: 'Supported', sqRisk: 'May have issues', sqUnsup: 'Unsupported',
    sqOkT: '✓ Supported', sqOkS: 'Everything suitable for this quality was set automatically on your device.',
    sqRiskT: '⚠ Supported, but problems may appear', sqRiskS: 'It works, but at the limit of your device or internet.',
    sqBadT: '✕ Unsupported', sqBadS: 'You can still use it, but problems may appear on stream (stutter or delay).',
    sqAuto: 'Set automatically', sqAutoBr: 'Video bitrate', sqAutoEnc: 'CPU compression', sqAutoKf: 'Keyframe every 1 s', sqAutoCbr: 'Constant CBR', sqAutoLat: 'Low latency',
    sqLat_ok: 'Expected delay: low', sqLat_risky: 'Delay: may rise at times', sqLat_bad: 'Delay: may rise a lot',
    sqAutoSwitched: 'Your previous setting is not supported by your device, so we picked the best: {q}',
    sqBadToast: 'This option is not supported by your current device or internet — you can use it but problems may appear',
    sqR_cpu: 'Your CPU cannot encode this quality in real time (≈{x}×, minimum {n}×), so the stream will lag and stutter.',
    sqR_cpuTight: 'The CPU is at its limit (≈{x}×): the stream may stutter if you run a heavy game at the same time.',
    sqR_net: 'Your upload ({u} Mbps) is below what this quality needs (about {n} Mbps).',
    sqR_netTight: 'Upload is just enough, so video bitrate was lowered to {b} kbps.',
    sqR_unstable: 'Your connection is unstable (speed fluctuates) and may stutter at this resolution.',
    sqR_hz: 'Your screen is only {hz} Hz, not enough for {fps} fps.',
    sqR_ram: 'Your memory ({g} GB) is low for this resolution.',
    sqR_brPlatform: 'Kick accepts up to 8,000 kbps only; more may be rejected or throttled.',
    sqR_brNet: 'Video bitrate is above your available upload (≈{u} kbps): the stream will stutter and the delay grows.',
    sqR_brLow: 'Video bitrate is low for this resolution (minimum {n} kbps): the picture will look soft.',
    sqI_screenLow: 'Your screen {w}×{h} is smaller than the stream resolution; screen capture will be upscaled (no real extra sharpness from the screen).',
    sqI_noBench: 'The encode test could not run on your device, so the CPU verdict is an estimate.',
    sqI_netUnknown: 'Internet could not be measured, so the upload verdict is unavailable. Pick a quality that fits your upload speed.',
    sqNoteOk2: 'Note: "Supported" means your device, screen and internet can carry the quality. If your situation changes (heavy game, Wi-Fi) check again.'
  });

  /* ============ v8.0: فحص ظهور الجودة في Kick (مبسّط) + زر «لم تظهر؟» ============
     سطر حالة واحد قصير بدل الرسالة الحمراء الطويلة، ونسخة من قائمة الجودة في مشغّل Kick.
     زر «لم تظهر؟» يعيد القراءة ثم يصلح السبب بنفسه: يفعّل الترميز بكرت الشاشة، أو يختار الجودة الأنسب لجهازك، أو ينتظر Kick إن كانت الإطارات سليمة. */
  Object.assign(I18N.ar, {
    kqT: 'ظهور الجودة في Kick', kqS: 'هل تظهر جودتك للمشاهدين في ⚙ إعدادات مشغّل Kick؟',
    kqRun: 'افحص', kqAgain: 'أعد الفحص', kqBusy: 'جارٍ الفحص…',
    kqChose: 'اخترت', kqShows: 'تظهر في Kick',
    kqPillNo: 'لم تُفحص', kqPillWait: 'ابدأ البث أولاً', kqPillOk: 'ظاهرة', kqPillBad: 'غير ظاهرة', kqPillNear: 'إطارات مختلفة', kqPillErr: 'تعذّر الفحص',
    kqFix: 'لم تظهر؟', kqFixBusy: 'جارٍ الإصلاح…',
    kqV_exact: '✓ {q} ظاهرة في Kick (الكمبيوتر والهاتف)',
    kqV_fps: '⚠ {h}p ظاهرة لكن بـ {got} إطار فقط — اضغط «لم تظهر؟»',
    kqV_fpsHi: '⚠ {h}p ظاهرة بـ {got} إطار — أعد الفحص بعد دقيقة',
    kqV_none: '✕ {q} غير ظاهرة بعد — اضغط «لم تظهر؟»',
    kqE_noChannel: 'اربط حسابك Kick أولاً من الإعدادات.',
    kqE_offline: 'ابدأ البث أولاً.',
    kqE_fail: 'تعذّرت القراءة الآن — أعد المحاولة بعد قليل.',
    kqF_live: 'ابدأ البث أولاً ثم اضغط «لم تظهر؟».',
    kqF_ok: '✓ ظاهرة الآن.',
    kqF_hw: 'فعّلنا الترميز بكرت الشاشة (يريّح المعالج). أوقف البث وابدأ من جديد.',
    kqF_down: 'جهازك لا يلحق {from}. اخترنا الأنسب له: {to}. أوقف البث وابدأ من جديد.',
    kqF_same: 'المعالج مشغول ({cpu}%). أغلق البرامج الثقيلة ثم أوقف البث وابدأ من جديد.',
    kqF_wait: 'الإطارات سليمة ({sent}/ث). Kick تجهّز الجودات، سنعيد الفحص تلقائياً.',
    kqAllT: 'كل الجودات في Kick', kqAllMine: 'تبثّ الآن', kqAllSeen: 'ظاهرة', kqAllMiss: 'غير ظاهرة', kqAllOff: 'غير متوفرة', kqAllAbove: 'أعلى من بثك', kqAllNear: 'إطارات مختلفة', kqAllIdle: '—',
    kqAllH: 'تُفحص الجودة التي تبثها، وتظهر أيضاً الجودات الأدنى التي تجهّزها Kick للمشاهدين. الجودات الأعلى من بثك لا تظهر لأن Kick لا ترفع الجودة.',
    sqNotesT: 'ملاحظات مهمة عن الجودة',
    optT: 'خيارات الجودة', optS: 'الضبط التلقائي وتسريع كرت الشاشة والرسائل',
    optMuted: 'لديك {n} رسالة تنبيه مخفية', optMutedBtn: 'إظهارها من جديد',
    hwT: 'تسريع بكرت الشاشة', hwH: 'يرمّز البث بكرت الشاشة بدل المعالج: يبقى المعالج مرتاحاً فتصل Kick 60 إطاراً كاملة وتظهر 1080p60، وبنفس التأخير المنخفض. إن لم يدعمه جهازك يبقى الترميز على المعالج تلقائياً.',
    hwChip: 'كرت الشاشة', hwNone: 'غير مدعوم', hwNoBuild: 'ffmpeg بدون دعمه', hwOn: 'مفعّل', hwOffS: 'مطفأ'
  });
  Object.assign(I18N.en, {
    kqT: 'Quality showing on Kick', kqS: 'Does your quality show to viewers in the Kick player ⚙ settings?',
    kqRun: 'Check', kqAgain: 'Check again', kqBusy: 'Checking…',
    kqChose: 'You picked', kqShows: 'Shows on Kick',
    kqPillNo: 'Not checked', kqPillWait: 'Go live first', kqPillOk: 'Showing', kqPillBad: 'Not showing', kqPillNear: 'Different fps', kqPillErr: 'Check failed',
    kqFix: 'Not showing?', kqFixBusy: 'Fixing…',
    kqV_exact: '✓ {q} is showing on Kick (PC and phone)',
    kqV_fps: '⚠ {h}p shows but at {got} fps only — press “Not showing?”',
    kqV_fpsHi: '⚠ {h}p shows at {got} fps — check again in a minute',
    kqV_none: '✕ {q} is not showing yet — press “Not showing?”',
    kqE_noChannel: 'Link your Kick account first in Settings.',
    kqE_offline: 'Go live first.',
    kqE_fail: 'Could not read it right now — try again shortly.',
    kqF_live: 'Go live first, then press “Not showing?”.',
    kqF_ok: '✓ It is showing now.',
    kqF_hw: 'Graphics-card encoding is now on (frees the CPU). Stop the stream and start again.',
    kqF_down: 'Your PC cannot keep up with {from}. We picked the best for it: {to}. Stop the stream and start again.',
    kqF_same: 'The CPU is busy ({cpu}%). Close heavy programs, then stop the stream and start again.',
    kqF_wait: 'Frames are fine ({sent}/s). Kick is preparing the qualities; we will check again automatically.',
    kqAllT: 'All qualities on Kick', kqAllMine: 'Streaming now', kqAllSeen: 'Showing', kqAllMiss: 'Not showing', kqAllOff: 'Not offered', kqAllAbove: 'Above your stream', kqAllNear: 'Different fps', kqAllIdle: '—',
    kqAllH: 'The quality you stream is checked, and the lower qualities Kick prepares for viewers are shown too. Qualities above your stream do not appear because Kick never upscales.',
    sqNotesT: 'Important quality notes',
    optT: 'Quality options', optS: 'Auto-adjust, graphics-card encoding and messages',
    optMuted: 'You have {n} hidden alert message(s)', optMutedBtn: 'Show them again',
    hwT: 'Graphics-card encoding', hwH: 'Encodes the stream on the graphics card instead of the CPU: the CPU stays relaxed so Kick gets a full 60 frames and shows 1080p60, with the same low delay. If your PC does not support it, the CPU is used automatically.',
    hwChip: 'Graphics card', hwNone: 'Not supported', hwNoBuild: 'ffmpeg build lacks it', hwOn: 'On', hwOffS: 'Off'
  });

  let SQ_NOTE_OPEN = false;
  const KQ = { r: null, err: '', busy: false, at: 0, fixing: false, msg: null, retry: null };
  const kqName = (res, fps) => res + 'p' + fps;                              // مثل 1080p60
  function kqMatch(list, res, fps) {
    const exact = list.find(x => x.h === res && Math.abs(x.fps - fps) <= 5);   // Kick قد تعرض 59.94 على أنها 60
    if (exact) return { k: 'exact', row: exact };
    const same = list.find(x => x.h === res);
    if (same) return { k: 'fps', row: same };
    return { k: 'none', row: null };
  }
  /* v8.1: حالة كل جودة من الجودات الست مقابل قائمة Kick (وليس الأعلى فقط) */
  function kqCells(L, res, fps) {
    const out = [];
    [1080, 720, 480].forEach(h => [60, 30].forEach(f => {
      let st = 'idle';
      if (L) {
        const mine = h === res && f === fps, hit = L.find(x => x.h === h && Math.abs(x.fps - f) <= 5);
        const above = h > res || (h === res && f > fps);
        if (mine) st = hit ? 'ok' : (L.find(x => x.h === h) ? 'near' : 'bad');
        else if (above) st = 'above';
        else st = hit ? 'ok' : 'off';
      }
      out.push({ h, f, st, mine: h === res && f === fps });
    }));
    return out;
  }
  function kqPaint() {
    if (!$('kqCard')) return;
    const res = $r(), fps = $f(), want = kqName(res, fps), lv = isLive();
    const L = KQ.r && KQ.r.ok ? KQ.r.list : null;
    const m = L ? kqMatch(L, res, fps) : null;
    const busy = KQ.busy || KQ.fixing;
    // الشارة
    const pill = $('kqPill');
    const ps = busy ? ['kqBusy', ''] : m ? (m.k === 'exact' ? ['kqPillOk', 'ok'] : m.k === 'fps' ? ['kqPillNear', 'warn'] : ['kqPillBad', 'bad']) : KQ.err ? (KQ.err === 'offline' ? ['kqPillWait', 'warn'] : ['kqPillErr', 'bad']) : lv ? ['kqPillNo', ''] : ['kqPillWait', 'warn'];
    pill.textContent = t(ps[0]); pill.className = 'sp-pill ' + ps[1];
    // «اخترت Full HD ← تظهر في Kick 1080p60» (سطر واحد)
    setHtml($('kqWant'), `<div class="kq-w-n"><small>${esc(t('kqChose'))}</small><b>${esc(RES[res][3])}</b></div><div class="kq-w-n"><small>${esc(t('kqShows'))}</small><b>${esc(want)}</b></div>`);
    // نسخة من قائمة الجودة في مشغّل Kick
    const menu = $('kqMenu');
    if (L) {
      const rows = L.map(x => {
        const hit = m && m.row === x, near = m && m.k === 'fps' && m.row === x;
        const cls = m && m.k === 'exact' && hit ? 'hit' : near ? 'near' : '';
        return `<div class="kq-r ${cls}"><span class="kq-chk"></span><span class="kq-q">${esc(x.label || kqName(x.h, x.fps))}</span></div>`;
      }).join('');
      const miss = m && m.k !== 'exact' ? `<div class="kq-miss"><span class="kq-chk"></span><span>${esc(want)}</span></div>` : '';
      setHtml(menu, rows + miss);
      menu.hidden = false;
    } else { menu.hidden = true; }
    // v8.1: كل الجودات
    { const all = $('kqAll'); if (all) {
      const lbl = { ok: 'kqAllSeen', bad: 'kqAllMiss', near: 'kqAllNear', off: 'kqAllOff', above: 'kqAllAbove', idle: 'kqAllIdle' };
      const cells = kqCells(L, res, fps);
      setHtml(all, `<div class="kq-all-h"><b>${esc(t('kqAllT'))}</b></div><div class="kq-grid">` + cells.map(c => `<div class="kq-cell st-${c.st}${c.mine ? ' mine' : ''}"><b dir="ltr">${c.h}p${c.f}</b><small>${esc(c.mine ? t('kqAllMine') : t(lbl[c.st]))}</small><em>${esc(c.mine ? t(lbl[c.st]) : '')}</em></div>`).join('') + `</div><small class="sp-h">${esc(t('kqAllH'))}</small>`);
    } }
    // سطر الحالة (قصير) + نتيجة الإصلاح
    const v = $('kqVerdict');
    let h = '', cls = '';
    if (m) {
      if (m.k === 'exact') { h = t('kqV_exact', { q: want }); cls = 'kq-verdict-ok'; }
      else if (m.k === 'fps') { h = t(m.row.fps < fps ? 'kqV_fps' : 'kqV_fpsHi', { h: res, got: m.row.fps }); cls = 'kq-verdict-wait'; }
      else { h = t('kqV_none', { q: want }); cls = 'kq-verdict-bad'; }
    } else if (KQ.err) { h = t('kqE_' + KQ.err); cls = KQ.err === 'offline' ? 'kq-verdict-wait' : 'kq-verdict-bad'; }
    let html = h ? `<div>${esc(h)}</div>` : '';
    if (KQ.msg && !(m && m.k === 'exact')) { html += `<div class="kq-fixmsg">${esc(KQ.msg)}</div>`; if (!cls) cls = 'kq-verdict-wait'; }
    v.hidden = !html; v.className = 'sq-note ' + cls; setHtml(v, html);
    $('kqRunT').textContent = t(KQ.busy ? 'kqBusy' : (KQ.r || KQ.err) ? 'kqAgain' : 'kqRun');
    $('kqRun').disabled = busy;
    { const mc = typeof noteMutedCount === 'function' ? noteMutedCount() : 0, row = $('optMuted');
      if (row) { row.hidden = !mc; if (mc) { $('optMutedT').textContent = t('optMuted', { n: mc }); $('optMutedBtnT').textContent = t('optMutedBtn'); } } }
    const fb = $('kqFix'); if (fb) { $('kqFixT').textContent = t(KQ.fixing ? 'kqFixBusy' : 'kqFix'); fb.disabled = busy; fb.hidden = !!(m && m.k === 'exact'); }
  }
  async function kqRun(silent) {
    if (KQ.busy) return;
    if (!isLive()) { KQ.r = null; KQ.err = 'offline'; kqPaint(); if (!silent) toast(t('kqE_offline'), 4000); return; }
    KQ.busy = true; kqPaint();
    let r = null; try { r = await api.kickQualityCheck(); } catch (e) { r = { ok: false, code: 'err' }; }
    KQ.busy = false; KQ.at = Date.now();
    if (r && r.ok && r.list && r.list.length) { KQ.r = r; KQ.err = ''; }
    else { KQ.r = null; KQ.err = (r && r.code === 'noChannel') ? 'noChannel' : (r && r.code === 'offline') ? 'offline' : 'fail'; }
    kqPaint();
  }
  const persistSettings = async () => { try { settings = collectSettings(); await api.saveSettings(settings); } catch (e) {} };
  /* «لم تظهر؟»: يعيد القراءة ثم يعالج السبب الحقيقي (المعالج/الكرت أو انتظار Kick) */
  async function kqFix() {
    if (KQ.fixing || KQ.busy) return;
    clearTimeout(KQ.retry);
    if (!isLive()) { KQ.msg = t('kqF_live'); kqPaint(); return; }
    KQ.fixing = true; KQ.msg = ''; kqPaint();
    try {
      await kqRun(true);
      const r = KQ.r, res = $r(), fps = $f();
      if (!r) { KQ.msg = t('kqE_fail'); return; }
      if (kqMatch(r.list, res, fps).k === 'exact') { KQ.msg = t('kqF_ok'); return; }
      const sent = r.sent || 0, cpu = r.cpu || 0;
      const heavy = (sent > 0 && sent < fps * 0.92) || cpu >= 85;
      if (!heavy) {   // الإطارات سليمة: Kick تحتاج وقتاً لتجهيز الجودات
        KQ.msg = t('kqF_wait', { sent: sent ? Math.round(sent) : fps });
        KQ.retry = setTimeout(() => { if (isLive()) kqRun(true); }, 45000);
        return;
      }
      let hw = SC.probe && SC.probe.hw; if (!hw && window.api && api.qualityHw) { try { const q = await api.qualityHw(); hw = q && q.hw; if (hw && SC.probe) SC.probe.hw = hw; } catch (e) {} }
      if (hw && (!hwOn() || !r.hw)) {   // كرت الشاشة متاح وغير مستعمل: نفعّله
        if ($('hwOn')) $('hwOn').checked = true;
        evalAll(); paint(); await persistSettings(); KQ.msg = t('kqF_hw'); return;
      }
      evalAll(); const b = EV.best;
      if (b.res !== res || b.fps !== fps) { const from = qName(res, fps); pick(b.res, b.fps); await persistSettings(); KQ.msg = t('kqF_down', { from, to: qName(b.res, b.fps) }); }
      else KQ.msg = t('kqF_same', { cpu });
    } finally { KQ.fixing = false; kqPaint(); }
  }
  window.SQK = { run: kqRun, fix: kqFix, paint: kqPaint };

  const DEFS = { bitrate: 8000, res: 1080, fps: 30, enc: 'veryfast', rc: 'cbr', kf: 1, ll: 1, abr: 160, ach: 2 };
  const ABR = [96, 128, 160, 192, 256], KF = [1, 2];
  const $r = () => { const v = parseInt($('resSel').value, 10); return RES[v] ? v : 1080; };
  const $f = () => parseInt($('fpsSel').value, 10) === 60 ? 60 : 30;
  const $b = () => parseInt($('bitrate').value, 10) || REC[$r()][$f()];
  const encKey = { ultrafast: 'encFast', superfast: 'encSuper', veryfast: 'encBal', faster: 'encQ', fast: 'encHi', medium: 'encMax' };
  const isLive = () => typeof live !== 'undefined' && !!live;
  const mb = (k) => (k / 1000).toFixed(k % 1000 ? 1 : 0);
  const qName = (r, f) => RES[r][2] + ' ' + f + ' fps';

  /* ---------- حالة الفحص ---------- */
  const SC = { probe: null, net: null, scanned: false, running: false, ctl: null, tried: false, at: 0 };
  const LS = 'sx_qprobe', LSBAD = 'sx_qbad';
  try { const c = JSON.parse(localStorage.getItem(LS) || 'null'); if (c && c.probe) { SC.probe = c.probe; SC.net = c.net || null; SC.at = c.at || 0; } } catch (e) {}
  const saveProbe = () => { try { localStorage.setItem(LS, JSON.stringify({ probe: SC.probe, net: SC.net, at: SC.at })); } catch (e) {} };
  const hwOn = () => !$('hwOn') || $('hwOn').checked;   // v8.0: تسريع بكرت الشاشة (افتراضي مفعّل)
  const ctx = () => ({ probe: SC.probe ? { ...SC.probe, hw: hwOn() ? SC.probe.hw : null } : null, net: SC.net });
  let EV = null;
  const evalAll = () => (EV = QC.evaluate(ctx()));
  const ready = () => SC.scanned || isLive();

  /* إعدادات للاستخدام من app.js */
  const SQ = window.SQ = {
    dims: r => { const d = RES[parseInt(r, 10)] || RES[720]; return [d[0], d[1]]; },
    /* الفيديو يمر بمرحلتين: المتصفح (VP8) ← ffmpeg (x264 → Kick). نعطي المرحلة الأولى ضعف الـ Bitrate (وحد أدنى حسب الدقة) حتى لا تخسر الصورة جودتها قبل الترميز النهائي */
    vbps: (br, dim) => { const px = dim ? dim[0] * dim[1] : 921600, f60 = (typeof settings !== 'undefined' && +settings.fps === 60), floor = px >= 2e6 ? (f60 ? 12e6 : 18e6) : (f60 ? 8e6 : 10e6); return Math.max(floor, Math.min(32e6, Math.round((parseInt(br, 10) || 3500) * 1000 * (f60 ? 2 : 3)))); },   /* v5.6: عند 60 إطار نخفّض مرحلة VP8 المحلية (2× بدل 3×) لتخفيف المعالج حتى لا يهبط معدل الإطارات */   /* v5.0: مرحلة المتصفح (VP8) بثلاثة أضعاف الـ Bitrate وحد أدنى 10/18 Mbps: المسار محلي فلا يكلّف إنترنت، ويمنع خسارة الجودة قبل الترميز النهائي */
    last: null, onStart(i){ SQ.last = i; },
    rec: (r, f) => REC[r] && REC[r][f] || 4500,
    buildBitrate, paint, set, DEFS
  };
  /* واجهة نظام الفحص (تستخدمها netcheck.js) */
  window.SQS = {
    ready, run: () => run(), applyBest: () => { evalAll(); pick(EV.best.res, EV.best.fps); },
    feedNet(up, ping) { if (up) { SC.net = { mbps: up.mbps, stable: up.stable, pingMs: ping && ping.ms || 0, jitter: ping && ping.jitter || 0 }; SC.at = Date.now(); saveProbe(); paint(); } }
  };

  function fillBitrateOpts() {
    const sel = $('bitrate'); if (!sel) return;
    const cur = sel.value || String(settings.bitrate || 3500), rec = SQ.rec($r(), $f()), combo = EV && EV.matrix[$r() + '@' + $f()];
    sel.innerHTML = LADDER.map(n => {
      const bs = QC.bitrateStatus(n, combo, ctx());
      const tag = (n === rec ? '  ' + t('sqRecTag') : '') + (bs.status === 'bad' ? '  · ' + t('sqUnsup') : bs.status === 'risky' ? '  · ⚠' : '');
      return `<option value="${n}">${n.toLocaleString('en-US')} kbps · ${mb(n)} Mbps${tag}</option>`;
    }).join('');
    sel.value = LADDER.includes(+cur) ? cur : String(LADDER.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a));
  }
  function buildBitrate() {
    if (!$('bitrate')) return;
    evalAll(); fillBitrateOpts();
    const e = $('encSel'); if (e) {
      const ev = e.value || settings.enc || 'faster';
      const cap = capIdx($r(), $f());
      e.innerHTML = [['ultrafast', 'encFast'], ['superfast', 'encSuper'], ['veryfast', 'encBal'], ['faster', 'encQ'], ['fast', 'encHi'], ['medium', 'encMax']].map(([n, k]) => `<option value="${n}"${ENC.indexOf(n) > cap ? ' disabled' : ''}>${t(k)}</option>`).join('');
      e.value = ENC.includes(ev) ? ev : 'veryfast';
      if (ENC.indexOf(e.value) > cap) e.value = ENC[cap];
    }
    buildExtra();
  }
  function fillSel(id, opts, def) {
    const el = $(id); if (!el) return; const v = el.value || String(def);
    el.innerHTML = opts.map(([val, txt]) => `<option value="${val}">${txt}</option>`).join('');
    el.value = opts.some(o => String(o[0]) === v) ? v : String(def);
  }
  function buildExtra() {
    fillSel('rcSel', [['cbr', t('spRcCbr')], ['vbr', t('spRcVbr')]], settings.rc || DEFS.rc);
    fillSel('kfSel', KF.map(n => [n, t('spKfS', { n })]), settings.kf || DEFS.kf);
    fillSel('llSel', [[1, t('spLlLow')], [0, t('spLlQ')]], settings.ll === 0 ? 0 : DEFS.ll);
    fillSel('abrSel', ABR.map(n => [n, '‎' + n + ' kbps']), settings.abr || DEFS.abr);
    fillSel('achSel', [[2, t('spAchSt')], [1, t('spAchMo')]], settings.ach || DEFS.ach);
  }
  function finalSum() {
    const res = $r(), fps = $f(), br = $b(), e = $('encSel');
    const rows = [
      [t('spFRes'), RES[res][3] + ' (' + RES[res][0] + '×' + RES[res][1] + ') · ' + fps + ' fps'],
      [t('spFBr'), (br / 1000).toFixed(br % 1000 ? 1 : 0) + ' Mbps · ' + $('rcSel').selectedOptions[0].text],
      [t('spFEnc'), e.selectedOptions[0] ? e.selectedOptions[0].text : ''],
      [t('spFKf'), t('spKfS', { n: $('kfSel').value })],
      [t('spFLat'), $('llSel').selectedOptions[0].text],
      [t('spFAud'), $('abrSel').value + ' kbps · ' + $('achSel').selectedOptions[0].text + ' · 48 kHz']
    ];
    setHtml($('spFinal'), rows.map(([k, v]) => `<div class="sp-r"><span>${esc(k)}</span><b dir="auto">${esc(v)}</b></div>`).join(''));
    const ok = !!($('kUrl').value.trim() && $('kKey').value.trim()), pill = $('spConnPill');
    if (pill) { pill.textContent = t(ok ? 'spConnOk' : 'spConnNo'); pill.classList.toggle('ok', ok); }
  }
  const setHtml = (el, h) => { if (el && el.__h !== h) { el.__h = h; el.innerHTML = h; } };

  function ensureHidden() {
    const rs = $('resSel'), fs = $('fpsSel');
    if (!rs.options.length) rs.innerHTML = Object.keys(RES).map(k => `<option value="${k}">${k}</option>`).join('');
    if (!fs.options.length) fs.innerHTML = FPSL.map(k => `<option value="${k}">${k}</option>`).join('');
  }

  /* ---------- اختيار تركيبة: يضبط كل شيء مناسب لها تلقائياً ---------- */
  function pick(res, fps) {
    ensureHidden();
    $('resSel').value = String(res); $('fpsSel').value = String(fps);
    evalAll(); const c = EV.matrix[res + '@' + fps];
    buildBitrate();
    $('bitrate').value = String(c.bitrate);
    $('encSel').value = c.enc;
    $('rcSel').value = 'cbr'; $('kfSel').value = '1';
    try { if (c.status === 'bad') localStorage.setItem(LSBAD, res + '@' + fps); else localStorage.removeItem(LSBAD); } catch (e) {}
    paint();
    if (c.status === 'bad') toast('⚠ ' + t('sqBadToast'), 6000);
  }

  const badge = (st) => t(st === 'ok' ? 'sqSup' : st === 'risky' ? 'sqRisk' : 'sqUnsup');
  const reasonLine = (r) => '<li>' + esc(t('sqR_' + r.c, r)) + '</li>';

  function statPanel(c, br) {
    const bs = QC.bitrateStatus(br, c, ctx());
    const hard = c.hard.slice(), soft = c.soft.slice();
    if (bs.status === 'bad') hard.push(bs); else if (bs.status === 'risky') soft.push(bs);
    const st = hard.length ? 'bad' : soft.length ? 'risky' : 'ok';
    const T = { ok: ['sqOkT', 'sqOkS'], risky: ['sqRiskT', 'sqRiskS'], bad: ['sqBadT', 'sqBadS'] }[st];
    const isBest = EV.best.res === c.res && EV.best.fps === c.fps;
    let h = `<div class="sq-st st-${st}"><div class="sq-st-h"><b>${esc(t(T[0]))}</b><span class="sq-lat">${esc(t('sqLat_' + st))}</span></div><p>${esc(t(T[1]))}</p>`;
    if (hard.length || soft.length) h += '<ul>' + hard.concat(soft).map(reasonLine).join('') + '</ul>';
    h += `<div class="sq-auto"><span>${esc(t('sqAuto'))}:</span><i>${esc(t('sqAutoBr'))} ${mb(br)} Mbps</i><i>${esc(t('sqAutoEnc'))}: ${esc(t(encKey[$('encSel').value] || 'encBal'))}</i><i>${esc(t('sqAutoKf'))}</i><i>${esc(t('sqAutoCbr'))}</i><i>${esc(t('sqAutoLat'))}</i></div>`;
    if (st !== 'ok' && !isBest) h += `<button type="button" class="sbtn" data-act="best"><i data-ic="star"></i><span>${esc(t('sqBest'))}</span></button>`;
    return h + '</div>';
  }

  function paint() {
    ensureHidden(); evalAll(); fillBitrateOpts();
    { const ce = $('encSel'), cap = capIdx($r(), $f()); if (ENC.indexOf(ce.value) > cap) ce.value = ENC[cap]; Array.from(ce.options).forEach(o => { o.disabled = ENC.indexOf(o.value) > cap; }); }   // v5.3
    const res = $r(), fps = $f(), br = $b(), M = EV.matrix, cur = M[res + '@' + fps];
    const seg = (cls, attr, k, big, small, c, on) => `<button type="button" ${attr}="${k}" class="st-${c.status}${on ? ' on' : ''}"><b>${big}</b><small>${small}</small><em class="bd">${esc(badge(c.status))}</em></button>`;
    $('sqResSeg').innerHTML = UI_RES.map(k => seg('', 'data-res', k, RES[k][3], RES[k][2], M[k + '@' + fps], +k === res)).join('');
    $('sqFpsSeg').innerHTML = FPSL.map(f => seg('', 'data-fps', f, f, 'fps', M[res + '@' + f], f === fps)).join('');
    $('sqPresets').innerHTML = PRESETS.map(p => {
      const c = M[p.res + '@' + p.fps], on = p.res === res && p.fps === fps;
      return `<button type="button" class="sq-pc st-${c.status}${on ? ' on' : ''}" data-p="${p.k}"><span class="sq-pi">${ic(p.ic, 16)}</span><b>${esc(t('sqPreset_' + p.k))}</b><small dir="ltr">${RES[p.res][3]} · ${p.fps}</small><em class="bd">${esc(badge(c.status))}</em></button>`;
    }).join('');
    $('sqBestT').textContent = t('sqBest') + ' — ' + qName(EV.best.res, EV.best.fps);
    setHtml($('sqStat'), statPanel(cur, br));
    const gb = (br * 3600 / 8 / 1e6).toFixed(1);
    $('sqSum').innerHTML = `<div class="sq-chip"><small>${esc(t('sqSumRes'))}</small><b dir="ltr">${RES[res][0]}×${RES[res][1]}</b></div>`
      + `<div class="sq-chip"><small>${esc(t('sqSumFps'))}</small><b dir="ltr">${fps} fps</b></div>`
      + `<div class="sq-chip"><small>${esc(t('sqSumBr'))}</small><b dir="ltr">${mb(br)} Mbps</b></div>`
      + `<div class="sq-gb">${esc(t('sqPerHour', { g: gb }))}</div>`;
    // ملاحظات
    const notes = [t('sqNoteLim'), t('sqNoteLat')];
    cur.info.forEach(i => notes.push(t('sqI_' + i.c, i)));
    if (res > 720) notes.push(t('sqNoteUp', { w: RES[res][0], h: RES[res][1] }));
    if (res === 1080 && fps === 30) notes.push(t('sqNoteFps30'));
    notes.push(t('sqNoteOk2'));
    const n = $('sqNote'); n.hidden = false; n.classList.remove('warn');
    n.innerHTML = `<details${SQ_NOTE_OPEN ? ' open' : ''}><summary>${esc(t('sqNotesT'))}</summary>` + notes.map(x => `<div>${esc(x)}</div>`).join('') + '</details>';
    // قفل الاختيار حتى يتم الفحص
    const rd = ready();
    $('sqBody').classList.toggle('locked', !rd); $('sqLock').hidden = rd;
    paintScan();
    kqPaint();
    finalSum();
    try { paintIcons(); } catch (e) {}
  }

  /* ---------- بطاقة الفحص ---------- */
  function paintScan() {
    if (!$('scChips')) return;
    const P = SC.probe, N = SC.net, tier = QC.cpuTier(P);
    const chip = (k, v, sub, cls) => `<div class="sc-c ${cls || ''}"><small>${esc(k)}</small><b dir="ltr">${esc(v)}</b>${sub ? `<em dir="ltr">${esc(sub)}</em>` : ''}</div>`;
    const tierCls = { exc: 'q-good', good: 'q-good', mid: 'q-mid', weak: 'q-bad' }[tier] || '';
    const short = P && P.model ? P.model.replace(/\(R\)|\(TM\)|CPU|Processor/g, '').replace(/\s+/g, ' ').trim().slice(0, 30) : '';
    const netCls = N ? (N.mbps * 700 >= 6000 ? 'q-good' : N.mbps * 700 >= 3000 ? 'q-mid' : 'q-bad') : '';
    $('scChips').innerHTML =
      chip(t('scScreen'), P && P.screenW ? P.screenW + '×' + P.screenH + (P.refreshHz ? ' · ' + P.refreshHz + ' Hz' : '') : '—', '', '')
      + chip(t('scCpu'), P ? (P.cores || '–') + ' ' + t('scCores') : '—', P ? (tier ? t('scTier_' + tier) : '') + (short ? ' · ' + short : '') : '', tierCls)
      + chip(t('hwChip'), P && P.hw ? P.hw.name + ' · ' + t(hwOn() ? 'hwOn' : 'hwOffS') : (SC.scanned ? t(P && P.hwWhy === 'build' ? 'hwNoBuild' : 'hwNone') : '—'), '', P && P.hw && hwOn() ? 'q-good' : '')
      + chip(t('scMem'), P && P.memGB ? P.memGB + ' GB' : '—', '', P && P.memGB ? (P.memGB >= 8 ? 'q-good' : P.memGB >= 6 ? 'q-mid' : 'q-bad') : '')
      + chip(t('scNet'), N ? N.mbps.toFixed(1) + ' Mbps' : (SC.scanned ? t('scNetNA') : '—'), N && N.pingMs ? 'Ping ' + N.pingMs + ' ms' : '', netCls);
    const pill = $('scPill'); pill.textContent = SC.running ? t('scBusy') : SC.scanned ? t('scDone') : t('scNeeded'); pill.classList.toggle('ok', SC.scanned && !SC.running);
    $('scRunT').textContent = t(SC.scanned ? 'scAgain' : 'scRun');
    $('scRun').hidden = SC.running; $('scStop').hidden = !SC.running;
    const v = $('scVerdict');
    if (SC.scanned && EV) {
      const b = EV.best, weak = b.status !== 'ok' || b.res < 720;
      v.hidden = false; v.classList.toggle('warn', weak);
      v.innerHTML = `<div>${t('scBest', { q: esc(qName(b.res, b.fps)), br: mb(b.bitrate) })}</div>` + (weak ? `<div>${esc(t('scBestWarn'))}</div>` : '');
    } else if (isLive() && !SC.scanned) { v.hidden = false; v.classList.add('warn'); v.innerHTML = `<div>${esc(t('scNoLive'))}</div>`; }
    else v.hidden = true;
  }
  const bar = (p) => { const b = $('scBar'); if (!b) return; b.hidden = p == null; if (p != null) $('scBarI').style.width = Math.max(0, Math.min(100, p)) + '%'; };
  const step = (txt) => { const el = $('scStep'); el.hidden = !txt; el.textContent = txt || ''; };
  const snapHz = (f) => [30, 50, 60, 75, 90, 100, 120, 144, 165, 240].reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a);

  async function run() {
    if (SC.running) return;
    if (isLive()) { toast(t('ncLive'), 6000); return; }
    if (typeof NC !== 'undefined' && NC && NC.running) return;
    const ctl = new AbortController(), sig = ctl.signal; SC.ctl = ctl; SC.running = true; SC.tried = true;
    const hardStop = setTimeout(() => ctl.abort(), 45000);
    let tick = null, pv = 2;
    paintScan(); bar(2); step(t('scStepDev'));
    try {
      tick = setInterval(() => { pv = Math.min(38, pv + 2.3); bar(pv); }, 200);
      let dev = null; try { dev = window.api && api.qualityProbe ? await api.qualityProbe() : null; } catch (e) {}
      clearInterval(tick); tick = null; if (sig.aborted) throw 0;
      const d = (dev && dev.displays && (dev.displays.find(x => x.primary) || dev.displays[0])) || null;
      let hz = d && d.hz || 0;
      if (!hz && window.NCP) { bar(40); step(t('scStepHz')); const f = await NCP.rafFps(sig, 900); if (f > 20 && !sig.aborted) hz = snapHz(f); }
      if (sig.aborted) throw 0;
      const dpr = window.devicePixelRatio || 1;
      const probe = {
        bench: dev && dev.bench > 0 ? dev.bench : 0,
        cores: (dev && dev.cores) || navigator.hardwareConcurrency || 0,
        model: (dev && dev.model) || '',
        memGB: (dev && dev.memGB) || navigator.deviceMemory || 0,
        refreshHz: hz,
        hw: dev && dev.hw ? dev.hw : null, hwWhy: (dev && dev.hwWhy) || '',   // v8.0: كرت الشاشة الذي اجتاز اختبار الترميز
        screenW: d ? d.w : Math.round(screen.width * dpr), screenH: d ? d.h : Math.round(screen.height * dpr)
      };
      let net = null;
      if (window.NCP) {
        step(t('scStepNet')); bar(44);
        const r = await NCP.net(sig, p => bar(44 + (p || 0) * 0.56));
        if (r && r.up) net = { mbps: r.up.mbps, stable: r.up.stable, pingMs: r.ping ? r.ping.ms : 0, jitter: r.ping ? r.ping.jitter : 0 };
      }
      if (sig.aborted) throw 0;
      SC.probe = probe; SC.net = net; SC.scanned = true; SC.at = Date.now(); saveProbe();
      evalAll(); autoFix();
    } catch (e) { if (e) toast('❌ ' + (e.message || e), 5000); }
    finally { clearTimeout(hardStop); if (tick) clearInterval(tick); SC.running = false; SC.ctl = null; bar(null); step(''); buildBitrate(); paint(); }
  }
  /* بعد الفحص: إن كان الإعداد المحفوظ غير مدعوم نبدّله بالأنسب (إلا لو المستخدم اختاره عن علم سابقاً)، وإلا نصلح فقط ما يضر التأخير */
  function autoFix() {
    const key = $r() + '@' + $f(), c = EV.matrix[key], bs = QC.bitrateStatus($b(), c, ctx());
    let bad = ''; try { bad = localStorage.getItem(LSBAD) || ''; } catch (e) {}
    if (c.status === 'bad' && bad !== key && (!$('autoQ') || $('autoQ').checked)) {
      const b = EV.best; pick(b.res, b.fps); toast('✔ ' + t('sqAutoSwitched', { q: qName(b.res, b.fps) }), 7000); return;
    }
    if (c.status !== 'bad') {
      if (bs.status === 'bad') $('bitrate').value = String(c.bitrate);
      if (ENC.indexOf($('encSel').value) > ENC.indexOf(c.enc)) $('encSel').value = c.enc;   // preset أبطأ مما يتحمله المعالج: يسبب تأخيراً
    }
  }

  /* values: { res, fps, br, enc } — أي حقل ناقص يبقى كما هو */
  function set(v) {
    ensureHidden();
    if (v.res && RES[v.res]) $('resSel').value = String(v.res);
    if (v.fps) $('fpsSel').value = String(v.fps === 60 ? 60 : 30);
    buildBitrate();
    if (v.br) { const b = LADDER.reduce((a, c) => Math.abs(c - v.br) < Math.abs(a - v.br) ? c : a); $('bitrate').value = String(b); }
    if (v.enc && ENC.includes(v.enc)) $('encSel').value = v.enc;
    paint();
  }

  /* ---------- تفاعل ---------- */
  $('sqResSeg').onclick = e => { const b = e.target.closest('[data-res]'); if (b) pick(+b.dataset.res, $f()); };
  $('sqFpsSeg').onclick = e => { const b = e.target.closest('[data-fps]'); if (b) pick($r(), +b.dataset.fps); };
  $('sqPresets').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const p = PRESETS.find(x => x.k === b.dataset.p); if (p) pick(p.res, p.fps); };
  $('sqBest').onclick = () => window.SQS.applyBest();
  $('sqStat').onclick = e => { if (e.target.closest('[data-act="best"]')) window.SQS.applyBest(); };
  $('sqNote').addEventListener('toggle', e => { SQ_NOTE_OPEN = !!(e.target && e.target.open); }, true);
  $('scRun').onclick = run;
  $('scStop').onclick = () => { if (SC.ctl) SC.ctl.abort(); };
  $('kqRun').onclick = () => kqRun(false);
  $('kqFix').onclick = () => kqFix();
  if ($('optMutedBtn')) $('optMutedBtn').onclick = () => { noteSetMute('', false); kqPaint(); };
  if ($('hwOn')) $('hwOn').addEventListener('change', () => { evalAll(); buildBitrate(); paint(); });
  /* حالة البث تغيّر نتيجة فحص Kick: عند بدء البث أو إيقافه نصفّر النتيجة القديمة */
  try {
    if (window.api && api.onStatus) api.onStatus(p => {
      if (!p) return;
      if (p.state === 'live' || p.state === 'stopped' || p.state === 'error') { KQ.r = null; KQ.err = ''; KQ.busy = false; KQ.msg = ''; clearTimeout(KQ.retry); kqPaint(); paintScan(); }
    });
    /* بعد 30 / 80 / 150 ثانية من بدء البث يفحص البرنامج Kick تلقائياً (main.js)؛ نحدّث البطاقة بنفس النتيجة بدون ما تضغط الزر */
    if (window.api && api.onVerify) api.onVerify(p => { if (p && p.final && isLive()) kqRun(true); });
  } catch (e) {}
  ['bitrate', 'encSel', 'rcSel', 'kfSel', 'llSel', 'abrSel', 'achSel', 'kUrl', 'kKey'].forEach(id => { const el = $(id); el.addEventListener('change', paint); el.addEventListener('input', finalSum); });
  $('spReset').onclick = () => {
    $('rcSel').value = DEFS.rc; $('kfSel').value = String(DEFS.kf); $('llSel').value = String(DEFS.ll); $('abrSel').value = String(DEFS.abr); $('achSel').value = String(DEFS.ach);
    set({ res: DEFS.res, fps: DEFS.fps, br: SQ.rec(DEFS.res, DEFS.fps), enc: DEFS.enc });
    toast('✔ ' + t('spResetDone'), 4000);
  };
  /* يبدأ الفحص تلقائياً أول ما تُفتح صفحة «جودة الفيديو» في كل جلسة */
  try {
    new MutationObserver(() => {
      const m = $('mVideo');
      if (m && m.classList.contains('on') && !SC.scanned && !SC.running && !SC.tried && !isLive()) setTimeout(run, 250);
    }).observe($('mVideo'), { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}

  /* ---------- hooks ---------- */
  const _fillForm = fillForm;
  fillForm = function () {
    _fillForm();
    ensureHidden();
    $('resSel').value = RES[settings.res] ? String(settings.res) : '1080';
    $('fpsSel').value = +settings.fps === 60 ? '60' : '30';
    buildBitrate();
    $('bitrate').value = String(LADDER.reduce((a, c) => Math.abs(c - settings.bitrate) < Math.abs(a - settings.bitrate) ? c : a));
    $('encSel').value = ENC.includes(settings.enc) ? settings.enc : 'veryfast';
    if ($('hwOn')) $('hwOn').checked = settings.hw !== 'off';   // v8.0
    buildExtra(); paint();
  };
  const _applyI18n = applyI18n;
  applyI18n = function () { _applyI18n(); try { ensureHidden(); buildBitrate(); paint(); } catch (e) {} };
  ensureHidden(); buildBitrate(); paint();
})();
