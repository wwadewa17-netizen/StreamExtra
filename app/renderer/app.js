'use strict';
const $ = id => document.getElementById(id);
const cv = $('cv'), ctxMain = cv.getContext('2d'); let ctx = ctxMain;
/* v3.8: وضع «الحساب الثاني» (خاص): ملف بيانات منفصل تماماً (مفاتيح + قاعدة ملفات). حساب Kick (se_k*) مشترك */
const PMODE = (() => { try{ return localStorage.getItem('se_pmode') === 'second' ? 'second' : ''; }catch(e){ return ''; } })();
const pk = k => (PMODE && !/^se_k/.test(k) && !/^se_p/.test(k)) ? 'p2:' + k : k;
const LS = { get(k, d){ try{ const v = localStorage.getItem(pk(k)); return v === null ? d : v; }catch(e){ return d; } }, set(k, v){ try{ localStorage.setItem(pk(k), v); }catch(e){} } };
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CW = 1280, CH = 720;

/* ================= Icons ================= */
const IC = {
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
  eye:'<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M17.9 17.9A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18 18 0 0 1 5.1-5.9M9.9 5.1A10.9 10.9 0 0 1 12 5c7 0 11 7 11 7a18 18 0 0 1-2.2 3.2M1 1l22 22"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  up:'<path d="M12 19V5M5 12l7-7 7 7"/>', down:'<path d="M12 5v14M19 12l-7 7-7-7"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  text:'<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  shape:'<rect x="3" y="5" width="18" height="14" rx="3"/>',
  camera:'<path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  video:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
  monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  window:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  play:'<path d="M6 4l14 8-14 8z" fill="currentColor"/>', pause:'<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  x:'<path d="M18 6L6 18M6 6l12 12"/>', check:'<path d="M20 6L9 17l-5-5"/>',
  volume:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volumeoff:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>',
  pause:'<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',
  film:'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5"/>',
  layers:'<path d="M12 2l10 6-10 6L2 8z"/><path d="M2 14l10 6 10-6"/>',
  sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  palette:'<circle cx="12" cy="12" r="10"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/>',
  radiooff:'<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 1.3 5.5M7.8 16.2a6 6 0 0 1-1.3-5.5M19 5a10 10 0 0 1 1.6 10.6M5 19A10 10 0 0 1 3.4 8.4M3 3l18 18"/>',
  radio:'<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
  login:'<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  unlink:'<path d="M18.8 13.2l1.7-1.7a5 5 0 0 0-7-7l-1.7 1.7M5.2 10.8l-1.7 1.7a5 5 0 0 0 7 7l1.7-1.7M2 2l20 20"/>',
  upload:'<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>',
  globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  maximize:'<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  center:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
  desk:'<rect x="2" y="3" width="20" height="13" rx="2"/><path d="M8 21h8M12 16v5"/><path d="M9.5 8.5a3.5 3.5 0 0 1 0 3M12 7a6 6 0 0 1 0 6"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  chevl:'<path d="M15 6l-6 6 6 6"/>',
  keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  headphones:'<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>',
  shuffle:'<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/>',
  micoff:'<path d="M1 1l22 22"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V5a3 3 0 0 0-5.9-.8"/><path d="M17 16.9A7 7 0 0 1 5 11M19 11a7 7 0 0 1-.1 1.2M12 18v4M8 22h8"/>'
};
const ICON_OF = { text:'text', image:'image', video:'video', audio:'music', screen:'monitor', window:'window', cam:'camera', rect:'shape', mic:'mic', deskaudio:'desk', siteaudio:'globe', chat:'chat' };
const LIVE = new Set(['mic', 'deskaudio', 'siteaudio']);
const noVisual = it => it.type === 'audio' || LIVE.has(it.type);
const ic = (n, s) => `<svg viewBox="0 0 24 24"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${IC[n] || ''}</svg>`;
function paintIcons(root){ (root || document).querySelectorAll('i[data-ic]').forEach(el => { el.innerHTML = ic(el.dataset.ic); }); }

/* ================= i18n ================= */
const I18N = {
  ar: {
    testTitle:'تجربة الصوت', testStr:'تجربة في البث',
    
    
    testStrNote:'تسمع ما سيسمعه المشاهدون بمستوى «البث» (بعد محدِّد الذروة الذي يمنع التشويش). هذه تجربة محلية: لا يُرسل شيء للبث الحقيقي. المؤشر يعرض مستوى «البث».',
    
    testStrNoteMic:'تسمع صوتك كما سيسمعه المشاهدون بمستوى «البث». لا يُرسل شيء للبث الحقيقي. الأفضل سماعات رأس لتفادي الصدى.',
    
    testDeskNoteStr:'مقطع تجريبي بمستوى «البث»: تسمع كم سيكون عالياً عند المشاهدين. لا يصل للبث الحقيقي، وغير متاح أثناء البث.',
    testingStr:'📡 تجربة البث · تسمع ما يسمعه المشاهدون · المؤشر = مستوى «البث»',
    testMutedStr:'المصدر مكتوم في البث', testHeard:'تم رصد صوت',
    testNoSite:'فعّل «تمرير صوت التطبيقات عبر الخلاط» (الإعدادات ← الصوت) لتسمع التجربة، والمؤشر يعمل الآن',
    testLiveDesk:'أثناء البث مع تشغيل صوت سطح المكتب سيلتقط البث ما تسمعه في التجربة، أوقف البث أو أخفِ صوت سطح المكتب أولاً.',
    mediaErr:'تعذر تشغيل الملف «{n}»: الصيغة غير مدعومة أو الملف تالف، أعد إضافته.',
    eBadMedia:'تم تحميل الملف لكن البرنامج لم يستطع قراءة الصوت منه. جرّب رابطاً آخر.',
    
    settings:'الإعدادات', soon:'قريباً', dkDragTip:'اسحب العنوان وأفلته على مربع آخر لتبديل المكانين', scenes:'المشاهد', sources:'العناصر', mixer:'خلاط الصوت', controls:'التحكم', preview:'المعاينة', props:'الخصائص', general:'عام', streaming:'البث', streamRecTab:'إعدادات البث', controlsTab:'التحكم',
    addScene:'إنشاء مشهد', delScene:'حذف المشهد', dupScene:'تكرار المشهد', renameScene:'إعادة تسمية المشهد', moveUp:'أعلى', moveDown:'أسفل',
    addSource:'إضافة عنصر', delSource:'حذف العنصر', forward:'للأمام', back:'للخلف',
    newSceneTitle:'مشهد جديد', sceneName:'اسم المشهد', create:'إنشاء', cancel:'إلغاء', save:'حفظ', ok:'موافق', newSceneName:'مشهد', copyOf:'نسخة', welcomeScene:'مشهد الترحيب', welcomeText:'مرحبا',
    confirmDelScene:'حذف المشهد "{n}" بكل عناصره؟', lastScene:'لازم يبقى مشهد واحد على الأقل', del:'حذف',
    text:'نص', image:'صورة', video:'فيديو', audio:'صوت مدمج', screen:'شاشة كاملة', window:'نافذة أو لعبة', cam:'كاميرا', rect:'شكل', chat:'شات Kick', chat_d:'يظهر شات كيك داخل البث للمشاهدين', chatUrl:'رابط القناة على Kick', chatSize:'حجم الخط', chatLife:'اختفاء الرسالة بعد (ثانية، 0 = تبقى)', chatBg:'شفافية الخلفية %', chatTextColor:'لون النص', chatBgColor:'لون الخلفية', chatShowName:'إظهار اسم المرسل', chatNote:'ألصق رابط قناتك (kick.com/اسمك). الرسائل تظهر في البث تلقائياً لحظة وصولها. اسحب المربع وكبّره كأي عنصر.', chatWrong:'⚠ هذا الرابط ({a}) غير القناة التي يتابعها البرنامج ({b})، لذلك لن تظهر رسائل.',
    mic:'صوت المايك', deskaudio:'صوت سطح المكتب', siteaudio:'التطبيقات المفتوحة',
    image_d:'من جهازك أو من رابط', video_d:'ملف أو رابط (يدعم يوتيوب)', audio_d:'ملف صوت أو رابط يوتيوب', screen_d:'التقاط الشاشة كاملة', window_d:'التقاط نافذة برنامج أو لعبة', text_d:'عنوان أو كلمات', cam_d:'كاميرا الويب', rect_d:'مستطيل ملوّن',
    mic_d:'تحكم بمستواه واختر نوع المايك', deskaudio_d:'كل صوت الجهاز يسمعه المشاهدون', siteaudio_d:'يوتيوب، فيسبوك، ديسكورد... تحكم بصوت كل تطبيق',
    grpVisual:'المرئيات', grpAudio:'مصادر الصوت',
    test:'تجربة', testStop:'إيقاف التجربة', testListening:'جاري الاستماع...', testOk:'✓ تم رصد صوت، المصدر يعمل', testNone:'لا يوجد صوت حتى الآن، شغّل شيئاً وراقب المؤشر',
    liveOpts:'إعدادات الصوت المباشر', liveFail:'تعذر التقاط الصوت', micDevice:'نوع المايك (الجهاز)', defaultMic:'الجهاز الافتراضي', micEcho:'إلغاء الصدى', micNoise:'تقليل الضوضاء', micAgc:'تحكم تلقائي بالمستوى',
    micNote:'التجربة تشغّل المايك على سماعاتك. استخدم سماعات الرأس لتفادي الصدى.',
    deskNote:'يلتقط كل صوت الجهاز ويوصله للمشاهدين. شريط «البث» يتحكم بمستواه عند المشاهدين، وشريط «أنا» يتحكم بمستوى ويندوز عندك (الالتقاط يكون قبل مستوى ويندوز، فتخفض ما تسمعه فقط ويبقى البث عالياً). ملاحظة: الصوت المدمج أو الفيديو الذي تسمعه من التطبيق قد يلتقطه صوت سطح المكتب أيضاً؛ لو سمعه المشاهدون مرتين اكتم شريط «أنا» لذلك الصوت أو أوقف صوت سطح المكتب.', deskTestLive:'التجربة غير متاحة أثناء البث، أوقف البث أولاً حتى لا يسمعها المشاهدون.', attachSound:'إضافة صوت لهذا العنصر', attachSoundNote:'اختر ملف صوت: يُربط بالعنصر ويظهر في الخلاط. اضغط ▶ بجانبه ليظهر العنصر ويشتغل الصوت، وتتحكم بمستواه عندك («أنا») وعند المشاهدين («البث»).',
    siteNote:'يفتح الموقع في نافذة خاصة وصوتها يصل للبث. سجّل الدخول وشغّل المحتوى من تلك النافذة.',
    siteUrl:'رابط الموقع', siteHint:'مثال: https://www.youtube.com أو أي موقع فيه صوت', openSite:'فتح النافذة / إعادة الاتصال', siteClosed:'تم إغلاق نافذة الموقع',
    addImage:'إضافة صورة', addVideo:'إضافة فيديو', addAudio:'إضافة صوت', fromDevice:'من الجهاز', fromLink:'من رابط', chooseFile:'اختر ملف', dropHere:'أو اسحب الملف وأفلته هنا', add:'إضافة',
    linkPh:'https://...', hintAudio:'الصق رابط يوتيوب أو رابط مباشر لملف صوت (mp3, m4a, wav ...)', hintVideo:'الصق رابط يوتيوب أو رابط مباشر لملف فيديو (mp4, webm ...)', hintImage:'الصق رابط مباشر للصورة (png, jpg, gif, webp ...)',
    downloading:'جاري التحميل...', loading:'جاري التحميل...',
    eBadUrl:'الرابط غير صالح', eNoYt:'ملف yt-dlp.exe غير موجود، لازم لتشغيل روابط يوتيوب. أعد تشغيل Build_StreamExtra.cmd', eHttp:'تعذر فتح الرابط (خطأ ', eType:'الرابط مش من النوع المطلوب', eBig:'الملف كبير جداً (الحد 400MB)', eFail:'فشل التحميل: ', eEmptyUrl:'اكتب الرابط أولاً',
    pickScreen:'اختر الشاشة', pickWindow:'اختر النافذة', noSources:'ما في مصادر متاحة', changeSource:'تغيير المصدر', camTitle:'إضافة كاميرا', camChecking:'جاري التحقق من الكاميرا...', camFound:'تم العثور على {n} كاميرا', camPick:'اختر الكاميرا:', camOk:'موافق',
    camNone:'ما فيه كاميرا متصلة بالكمبيوتر', camNoneHelp:'وصّل الكاميرا (USB) أو فعّلها، وتأكد أنها تظهر في إعدادات ويندوز، ثم اضغط "إعادة التحقق".',
    camDenied:'ويندوز يمنع البرنامج من استخدام الكاميرا. افتح: الإعدادات ← الخصوصية والأمان ← الكاميرا، وفعّل الوصول لتطبيقات سطح المكتب.',
    camBusy:'الكاميرا مستخدمة من برنامج آخر (مثل Zoom أو OBS). أغلقه ثم اضغط "إعادة التحقق".', camRecheck:'إعادة التحقق', camLost:'انفصلت الكاميرا',
    camDefault:'الكاميرا الافتراضية', camDevice:'الكاميرا', camShape:'الشكل', shapeRect:'مربع', shapeRound:'مربع بحواف دائرية', shapeCircle:'دائرة', keepRatio:'قفل النسبة عند التكبير والتصغير',
    camCheckBtn:'تحقق / تغيير الكاميرا', camNote:'اسحب أي زاوية في المعاينة لتكبير أو تصغير الكاميرا. اضغط Shift أثناء السحب لقفل النسبة مؤقتاً. ',
    capFail:'تعذر التقاط المصدر، اختره من جديد من الخصائص',
    itemOpts:'خيارات العنصر', sceneProps:'خصائص المشهد', name:'الاسم', background:'الخلفية', color1:'اللون الأول', color2:'اللون الثاني', presets:'ألوان جاهزة',
    content:'النص', font:'الخط', size:'حجم الخط', weight:'سماكة الخط', color:'اللون', align:'المحاذاة', left:'يسار', center:'وسط', right:'يمين', regular:'عادي', semibold:'متوسط', bold:'عريض',
    glow:'توهج', glowColor:'لون التوهج', stroke:'سماكة الحدود', strokeColor:'لون الحدود', fill:'لون التعبئة', radius:'استدارة الزوايا',
    fit:'ملاءمة', contain:'احتواء', cover:'تغطية', stretch:'تمديد', mirror:'عكس الكاميرا',
    layout:'المكان والحجم', posX:'X', posY:'Y', w:'العرض', h:'الارتفاع', opacity:'الشفافية', layer:'الترتيب', fitScreen:'ملء الشاشة', centerIt:'توسيط',
    timing:'التوقيت', autoHide:'إخفاء تلقائي بعد (ثواني، 0 = بدون)', hideEnd:'إخفاء عند انتهاء الفيديو',
    soundOpts:'إعدادات الصوت', volume:'الصوت', loop:'تكرار', auto:'تشغيل تلقائي عند دخول المشهد', linkTo:'ربط الصوت بعنصر', noLink:'— بدون ربط —', unlink:'فك الربط',
    linkNote:'الصوت مربوط: بيشتغل مع ظهور العنصر وبيتوقف لما تخفيه. اضغط ▶ بجانب العنصر ليظهر مع الصوت.',
    linkedToast:'تم الربط ✓ العنصر صار مخفي، اضغط ▶ بجانبه ليظهر مع الصوت', unlinkedToast:'تم فك الربط',
    hide:'إخفاء', show:'إظهار', lock:'قفل', unlock:'فتح القفل', showWithSound:'إظهار مع الصوت', hideAndStop:'إخفاء وإيقاف الصوت',
    noItems:'المشهد فاضي.\nاضغط + لإضافة صورة أو فيديو أو صوت أو شاشة.', noAudio:'ما في مصادر صوت بهالمشهد.\nأضف صوت أو فيديو من زر +', mute:'كتم', unmute:'إلغاء الكتم', play:'تشغيل', pause:'إيقاف',
    hotkeys:'مفاتيح 1-9 للتنقل بين المشاهد\nDelete حذف · الأسهم تحرك العنصر',
    rename:'إعادة تسمية', dupItem:'تكرار', transform:'التحويل', toFront:'إلى أعلى الكل', toBack:'إلى أسفل الكل', sourceName:'اسم العنصر', renameSource:'إعادة تسمية العنصر', confirmDelItem:'حذف العنصر "{n}"؟',
    appearance:'المظهر', themeLight:'نهاري', themeDark:'ليلي', guides:'خطوط الإرشاد',
    streamBar:'البث', streamBarFull:'صوت البث (ما يسمعه المشاهدون)', audioSettings:'إعدادات الصوت',
    streamNote:'هذا المستوى هو الذي يصل للمشاهدين.', 
    tryStop:'إيقاف التجربة', tryNote:'تسمعها أنت فقط ولا تصل للبث.', tryBusy:'المصدر شغال حالياً في البث، أوقفه أولاً لتجربته.',
    resetVol:'إعادة الضبط',
    
    transition:'الانتقال', tr_none:'بدون', tr_fade:'تلاشي', tr_slide:'انزلاق', tr_push:'دفع', tr_zoom:'تكبير', tr_wipe:'مسح', tr_dip:'عبر الأسود',
    trType:'نوع الانتقال بين المشاهد', trDur:'مدة الانتقال', trNote:'يظهر الانتقال في المعاينة وفي البث عند التبديل بين المشاهد (بالضغط أو بالاختصارات). والصوت أيضاً يتبدّل بنعومة إلى مستويات المشهد الجديد.',
    audioTab:'الصوت', 
    
    
    perScene:'مستويات الصوت محفوظة لهذا المشهد',
    
    
    
    hkPlainWarn:'تنبيه: مفتاح بدون Ctrl/Alt سيُحجز في كل النظام ما دام خيار «تعمل في الخلفية» مفعلاً.',
    hkTitle:'الاختصارات', hkHint:'أضف اختصاراً لتبديل مشهد، أو بدء/إيقاف البث، أو فتح/إغلاق المايك. اضغط على المربع ثم اضغط أي زر في الكيبورد (Esc إلغاء · Backspace حذف).',
    hkGlobal:'تعمل حتى والبرنامج في الخلفية (أثناء اللعب)', hkAdd:'إضافة اختصار', hkPress:'اضغط المفاتيح...', hkEmpty:'لا توجد اختصارات بعد.',
    hkDup:'هذا الاختصار مستخدم لإجراء آخر', hkNeedMod:'استخدم Ctrl أو Alt أو Shift مع المفتاح، أو مفاتيح F1-F24', hkFail:'تعذر تسجيل الاختصار (مستخدم في برنامج آخر): ',
    hkScene:'مشهد: ', hkStart:'بدء البث', hkStop:'إيقاف البث', hkToggle:'بدء / إيقاف البث', hkMicOn:'فتح المايك', hkMicOff:'إغلاق المايك', hkMicToggle:'فتح / إغلاق المايك', hkNext:'المشهد التالي', hkPrev:'المشهد السابق',
    hkDeleted:'(محذوف)', hkClear:'حذف الاختصار', hkNoKey:'اضغط لتحديد الاختصار', micOnToast:'🎤 المايك يعمل', micOffToast:'🔇 المايك مكتوم', noMic:'أضف مصدر مايك أولاً', alreadyLive:'البث شغال أصلاً', notLive:'لا يوجد بث شغال',
    language:'اللغة', platform:'منصة البث', soon:'قريباً', streamUrl:'رابط البث (Stream URL)', streamKey:'مفتاح البث (Stream Key)', keyHint:'بتلاقيهم في Kick ← Creator Dashboard ← Stream Settings. انسخ الرابط والمفتاح والصقهم هون.',
    bitrate:'جودة البث (Bitrate)', brL:'منخفض (إنترنت ضعيف)', brN:'عادي', brG:'جيد (موصى به)', brH:'عالي', brV:'عالي جداً', micOn:'تشغيل المايكروفون أثناء البث', saved:'✅ تم الحفظ على جهازك', saveFail:'❌ فشل الحفظ: ',
    startStream:'ابدأ البث', stopStream:'إيقاف البث', status:'الحالة', ready:'جاهز', connecting:'جاري الاتصال بـ Kick...', liveOn:'🔴 البث شغال على Kick', stoppedMsg:'تم إيقاف البث',
    setKickFirst:'اضبط رابط ومفتاح Kick من الإعدادات أولاً', micFail:'تعذر تشغيل المايكروفون، رح يكمل البث بدون صوت', errPrefix:'❌ خطأ: ',
    kickReady:'Kick · جاهز', kickNotSet:'Kick · غير مضبوط', kickLive:'Kick · مباشر',
    mAlready:'البث شغال أصلاً', mNeedKey:'لازم تدخل رابط البث ومفتاح البث من الإعدادات', mNoFf:'ملف ffmpeg.exe غير موجود. أعد تشغيل Build_StreamExtra.cmd', mFfFail:'تعذر تشغيل ffmpeg', mFfErr:'خطأ ffmpeg', mDisc:'انقطع الاتصال مع Kick. تأكد من الرابط والمفتاح.'
  },
  en: {
    testTitle:'Audio test', testStr:'Test on stream',
    
    
    testStrNote:'You hear what viewers will hear at the “Stream” level (after the peak limiter that prevents distortion). This is a local test: nothing is sent to the real stream. The meter shows the “Stream” level.',
    
    testStrNoteMic:'You hear your voice as viewers will hear it at the “Stream” level. Nothing is sent to the real stream. Headphones recommended to avoid echo.',
    
    testDeskNoteStr:'A sample clip at the “Stream” level: you hear how loud it will be for viewers. It never reaches the real stream and is unavailable while live.',
    testingStr:'📡 Stream test · you hear what viewers hear · meter = “Stream” level',
    testMutedStr:'Source is muted on stream', testHeard:'sound detected',
    testNoSite:'Turn on “Route app audio through the mixer” (Settings → Audio) to hear the test; the meter works now',
    testLiveDesk:'While live with desktop audio on, the stream would capture what you hear in the test. Stop the stream or hide desktop audio first.',
    mediaErr:'Could not play “{n}”: the format is unsupported or the file is damaged, add it again.',
    eBadMedia:'The file downloaded but the app could not read audio from it. Try another link.',
    
    settings:'Settings', soon:'Soon', dkDragTip:'Drag the title onto another panel to swap places', scenes:'Scenes', sources:'Sources', mixer:'Audio Mixer', controls:'Controls', preview:'Preview', props:'Properties', general:'General', streaming:'Streaming', streamRecTab:'Stream settings', controlsTab:'Controls',
    addScene:'Create scene', delScene:'Delete scene', dupScene:'Duplicate scene', renameScene:'Rename scene', moveUp:'Up', moveDown:'Down',
    addSource:'Add source', delSource:'Remove source', forward:'Bring forward', back:'Send backward',
    newSceneTitle:'New scene', sceneName:'Scene name', create:'Create', cancel:'Cancel', save:'Save', ok:'OK', newSceneName:'Scene', copyOf:'Copy', welcomeScene:'Welcome scene', welcomeText:'Welcome',
    confirmDelScene:'Delete scene "{n}" and all its sources?', lastScene:'At least one scene must remain', del:'Delete',
    text:'Text', image:'Image', video:'Video', audio:'Built-in audio', screen:'Full screen', window:'Window or game', cam:'Camera', rect:'Shape', chat:'Kick chat', chat_d:'Show Kick chat inside the stream for viewers', chatUrl:'Kick channel link', chatSize:'Font size', chatLife:'Hide message after (sec, 0 = keep)', chatBg:'Background opacity %', chatTextColor:'Text color', chatBgColor:'Background color', chatShowName:'Show sender name', chatNote:'Paste your channel link (kick.com/yourname). Messages appear in the stream the moment they arrive. Drag and resize the box like any item.', chatWrong:'⚠ This link ({a}) is not the channel the app follows ({b}), so no messages will show.',
    mic:'Microphone', deskaudio:'Desktop audio', siteaudio:'Open apps',
    image_d:'From your device or a link', video_d:'File or link (YouTube supported)', audio_d:'Audio file or YouTube link', screen_d:'Capture the whole screen', window_d:'Capture an app window or game', text_d:'Title or words', cam_d:'Webcam', rect_d:'Colored rectangle',
    mic_d:'Adjust its level and choose the mic', deskaudio_d:'Everything your PC plays, heard by viewers', siteaudio_d:'YouTube, Facebook, Discord... control each app\'s sound',
    grpVisual:'Visual', grpAudio:'Audio sources',
    test:'Test', testStop:'Stop test', testListening:'Listening...', testOk:'✓ Sound detected, the source works', testNone:'No sound yet, play something and watch the meter',
    liveOpts:'Live audio settings', liveFail:'Could not capture the audio', micDevice:'Microphone (device)', defaultMic:'Default device', micEcho:'Echo cancellation', micNoise:'Noise suppression', micAgc:'Automatic gain control',
    micNote:'Testing plays the mic on your speakers. Use headphones to avoid echo.',
    deskNote:'Captures all PC audio and sends it to viewers. The “Stream” bar sets its level for viewers; the “Me” bar sets your Windows volume (capture happens before Windows volume, so you lower only what you hear and the stream stays loud). Note: embedded sounds or videos you hear from the app can also be picked up by desktop audio; if viewers hear them twice, mute the “Me” bar of that sound or turn desktop audio off.', deskTestLive:'Test is unavailable while live, stop the stream first so viewers do not hear it.', attachSound:'Add sound to this item', attachSoundNote:'Pick an audio file: it is linked to this item and appears in the mixer. Press ▶ next to it to show the item with the sound, and set its level for you (“Me”) and for viewers (“Stream”).',
    siteNote:'Opens the site in its own window and sends that window\'s sound to the stream. Sign in and play from that window.',
    siteUrl:'Site link', siteHint:'Example: https://www.youtube.com or any site with sound', openSite:'Open window / reconnect', siteClosed:'The site window was closed',
    addImage:'Add image', addVideo:'Add video', addAudio:'Add audio', fromDevice:'From device', fromLink:'From link', chooseFile:'Choose a file', dropHere:'or drag & drop it here', add:'Add',
    linkPh:'https://...', hintAudio:'Paste a YouTube link or a direct audio file link (mp3, m4a, wav ...)', hintVideo:'Paste a YouTube link or a direct video file link (mp4, webm ...)', hintImage:'Paste a direct image link (png, jpg, gif, webp ...)',
    downloading:'Downloading...', loading:'Loading...',
    eBadUrl:'Invalid link', eNoYt:'yt-dlp.exe is missing (needed for YouTube links). Run Build_StreamExtra.cmd again', eHttp:'Could not open the link (error ', eType:'The link is not the expected type', eBig:'File is too large (400MB max)', eFail:'Download failed: ', eEmptyUrl:'Enter a link first',
    pickScreen:'Choose a screen', pickWindow:'Choose a window', noSources:'No sources available', changeSource:'Change source', camTitle:'Add camera', camChecking:'Checking for a camera...', camFound:'{n} camera(s) found', camPick:'Choose a camera:', camOk:'OK',
    camNone:'No camera is connected to this computer', camNoneHelp:'Plug in the camera (USB) or enable it, make sure it shows in Windows settings, then press "Check again".',
    camDenied:'Windows blocks the app from using the camera. Open: Settings > Privacy & security > Camera and allow desktop apps.',
    camBusy:'The camera is in use by another app (Zoom, OBS...). Close it, then press "Check again".', camRecheck:'Check again', camLost:'Camera disconnected',
    camDefault:'Default camera', camDevice:'Camera', camShape:'Shape', shapeRect:'Square', shapeRound:'Rounded square', shapeCircle:'Circle', keepRatio:'Lock the aspect ratio when resizing',
    camCheckBtn:'Check / change camera', camNote:'Drag any corner in the preview to make the camera bigger or smaller. Hold Shift while dragging to lock the ratio temporarily. ',
    capFail:'Could not capture the source, pick it again from Properties',
    itemOpts:'Source options', sceneProps:'Scene properties', name:'Name', background:'Background', color1:'Color 1', color2:'Color 2', presets:'Presets',
    content:'Text', font:'Font', size:'Font size', weight:'Font weight', color:'Color', align:'Align', left:'Left', center:'Center', right:'Right', regular:'Regular', semibold:'Semibold', bold:'Bold',
    glow:'Glow', glowColor:'Glow color', stroke:'Outline width', strokeColor:'Outline color', fill:'Fill color', radius:'Corner radius',
    fit:'Fit', contain:'Contain', cover:'Cover', stretch:'Stretch', mirror:'Mirror camera',
    layout:'Position & size', posX:'X', posY:'Y', w:'Width', h:'Height', opacity:'Opacity', layer:'Order', fitScreen:'Fit to screen', centerIt:'Center',
    timing:'Timing', autoHide:'Auto-hide after (seconds, 0 = never)', hideEnd:'Hide when the video ends',
    soundOpts:'Sound settings', volume:'Volume', loop:'Loop', auto:'Autoplay when the scene opens', linkTo:'Link sound to a source', noLink:'— No link —', unlink:'Unlink',
    linkNote:'Linked: the sound plays when the source is shown and stops when hidden. Press ▶ next to the source to show it with the sound.',
    linkedToast:'Linked ✓ the source is now hidden, press ▶ next to it to show it with the sound', unlinkedToast:'Unlinked',
    hide:'Hide', show:'Show', lock:'Lock', unlock:'Unlock', showWithSound:'Show with sound', hideAndStop:'Hide and stop sound',
    noItems:'This scene is empty.\nPress + to add an image, video, audio or screen.', noAudio:'No audio sources in this scene.\nAdd audio or video with the + button', mute:'Mute', unmute:'Unmute', play:'Play', pause:'Pause',
    hotkeys:'Keys 1-9 switch scenes\nDelete removes · Arrows nudge',
    rename:'Rename', dupItem:'Duplicate', transform:'Transform', toFront:'Bring to front', toBack:'Send to back', sourceName:'Source name', renameSource:'Rename source', confirmDelItem:'Remove "{n}"?',
    appearance:'Appearance', themeLight:'Light', themeDark:'Dark', guides:'Guides',
    streamBar:'Stream', streamBarFull:'Stream volume (what viewers hear)', audioSettings:'Audio settings',
    streamNote:'This level is what reaches your viewers.', 
    tryStop:'Stop trying', tryNote:'Only you hear it, it does not reach the stream.', tryBusy:'This source is playing on the stream right now, stop it first to try it.',
    resetVol:'Reset',
    
    transition:'Transition', tr_none:'None', tr_fade:'Fade', tr_slide:'Slide', tr_push:'Push', tr_zoom:'Zoom', tr_wipe:'Wipe', tr_dip:'Dip to black',
    trType:'Scene transition type', trDur:'Transition duration', trNote:'The transition plays in the preview and on the stream when you switch scenes (by click or hotkey). Audio also fades smoothly to the new scene\'s levels.',
    audioTab:'Audio', 
    
    
    perScene:'Volumes are saved for this scene',
    
    
    
    hkPlainWarn:'Heads up: a key without Ctrl/Alt is reserved system-wide while "Work even in the background" is on.',
    hkTitle:'Hotkeys', hkHint:'Add a hotkey to switch a scene, start/stop the stream, or turn the mic on/off. Click the box, then press any key on your keyboard (Esc cancels · Backspace clears).',
    hkGlobal:'Work even in the background (while gaming)', hkAdd:'Add hotkey', hkPress:'Press the keys...', hkEmpty:'No hotkeys yet.',
    hkDup:'This hotkey is already used by another action', hkNeedMod:'Use Ctrl, Alt or Shift with the key, or F1-F24', hkFail:'Could not register the hotkey (used by another app): ',
    hkScene:'Scene: ', hkStart:'Start stream', hkStop:'Stop stream', hkToggle:'Start / stop stream', hkMicOn:'Mic on', hkMicOff:'Mic off', hkMicToggle:'Mic on / off', hkNext:'Next scene', hkPrev:'Previous scene',
    hkDeleted:'(deleted)', hkClear:'Remove hotkey', hkNoKey:'Click to set hotkey', micOnToast:'🎤 Mic is on', micOffToast:'🔇 Mic is muted', noMic:'Add a microphone source first', alreadyLive:'Stream is already running', notLive:'No stream is running',
    language:'Language', platform:'Streaming platform', soon:'soon', streamUrl:'Stream URL', streamKey:'Stream Key', keyHint:'Find them in Kick → Creator Dashboard → Stream Settings. Copy the URL and key and paste them here.',
    bitrate:'Stream quality (Bitrate)', brL:'Low (weak internet)', brN:'Normal', brG:'Good (recommended)', brH:'High', brV:'Very high', micOn:'Enable microphone while streaming', saved:'✅ Saved on your device', saveFail:'❌ Save failed: ',
    startStream:'Start Stream', stopStream:'Stop Stream', status:'Status', ready:'Ready', connecting:'Connecting to Kick...', liveOn:'🔴 Live on Kick', stoppedMsg:'Stream stopped',
    setKickFirst:'Set your Kick URL and Stream Key in Settings first', micFail:'Could not start the microphone, streaming continues without it', errPrefix:'❌ Error: ',
    kickReady:'Kick · Ready', kickNotSet:'Kick · Not set', kickLive:'Kick · Live',
    mAlready:'Stream is already running', mNeedKey:'Enter the Stream URL and Stream Key in Settings', mNoFf:'ffmpeg.exe not found. Run Build_StreamExtra.cmd again', mFfFail:'Could not start ffmpeg', mFfErr:'ffmpeg error', mDisc:'Connection to Kick lost. Check the URL and key.'
  }
};
Object.assign(I18N.ar, { undoDone: 'تم التراجع', redoDone: 'تمت الإعادة', undoNone: 'لا يوجد شي للتراجع عنه', redoNone: 'لا يوجد شي لإعادته' });
Object.assign(I18N.en, { undoDone: 'Undone', redoDone: 'Redone', undoNone: 'Nothing to undo', redoNone: 'Nothing to redo' });
Object.assign(I18N.ar, { delayWarn: '⚠️ التأخير يزيد: الجهاز ما يلحق ترميز هالدقة. نزّل الدقة (مثلاً 1080p) أو الـ Bitrate أو اختر preset أسرع.', delayL: 'التأخير', delayTip: 'تقدير تأخير المشاهد = (المتصفح + الترميز + الإرسال إلى Kick) + عمر أحدث بيانات في قائمة Kick (يُقاس كل 3 ثوانٍ بساعة سيرفر Kick ويُمرَّر متوسطه). لا يشمل مخزن مشغّل Kick عند المشاهد (يحدده Kick نفسه، عادة 1–3 ثوانٍ في وضع التأخير المنخفض).', delayApp: 'البرنامج ← Kick: ', delayEdge: 'حافة قائمة Kick: ', delayAhead: '⚠ الإخراج سبق الزمن الحقيقي', delayFps: 'الإطارات المرسلة فعلاً إلى Kick: ' });
Object.assign(I18N.en, { delayWarn: '⚠️ Delay is growing: this PC cannot keep up with this resolution. Lower the resolution (e.g. 1080p) or bitrate, or use a faster preset.', delayL: 'Delay', delayTip: 'Estimated viewer delay = (browser + encoding + upload to Kick) + age of the newest data in Kick\'s playlist (sampled every 3 s using Kick\'s server clock and averaged). It does not include the viewer\'s own player buffer, which Kick controls (usually 1–3 s in low-latency mode).', delayApp: 'App → Kick: ', delayEdge: 'Kick playlist edge: ', delayAhead: '⚠ Output ahead of real time', delayFps: 'Frames actually sent to Kick: ' });
let lang = LS.get('se_lang', 'ar');
const t = (k, o) => { let s = (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k; if(o) for(const x in o) s = s.replace('{' + x + '}', o[x]); return s; };
const MAIN_MAP = [['البث شغال أصلاً','mAlready'],['لازم تدخل رابط','mNeedKey'],['ملف ffmpeg.exe غير موجود','mNoFf'],['تعذر تشغيل ffmpeg','mFfFail'],['خطأ ffmpeg','mFfErr'],['انقطع الاتصال مع Kick','mDisc']];
function tm(msg){ // يترجم رسائل main.js العربية للإنجليزي فقط
  if(!msg || lang === 'ar') return msg;
  for(const [a, k] of MAIN_MAP){ if(msg.startsWith(a)){ let tail = ''; if(k === 'mFfFail' || k === 'mFfErr'){ const i = msg.indexOf(':'); tail = i >= 0 ? msg.slice(i) : ''; } else { const n = msg.indexOf('\n'); tail = n >= 0 ? msg.slice(n) : ''; } return t(k) + tail; } }
  return msg;
}

/* ================= Persistence (assets in IndexedDB) ================= */
let dbp;
const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(PMODE ? 'streamextra-second' : 'streamextra', 1); r.onupgradeneeded = () => r.result.createObjectStore('assets'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
async function idb(mode, fn){ const d = await db(); return new Promise((res, rej) => { const tx = d.transaction('assets', mode); const rq = fn(tx.objectStore('assets')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error); }); }
const idbPut = (k, v) => idb('readwrite', s => s.put(v, k));
const idbGet = k => idb('readonly', s => s.get(k));
const idbDel = k => idb('readwrite', s => s.delete(k));
const idbKeys = () => idb('readonly', s => s.getAllKeys());

/* ================= Scene model ================= */
let S = { scenes: [], current: null };
let sel = null;
const cur = () => S.scenes.find(s => s.id === S.current) || S.scenes[0];
const selItem = () => { const sc = cur(); return sc && sel ? sc.items.find(i => i.id === sel) : null; };
let _pt; const persist = () => { clearTimeout(_pt); _pt = setTimeout(saveScenes, 300); };
function saveScenes(){ if(window.__pvNoSave) return; LS.set('se_scenes', JSON.stringify(S)); try{ histCommit(); }catch(e){} }
window.addEventListener('beforeunload', saveScenes);
/* ================= Undo / Redo (Ctrl+Z / Ctrl+Shift+Z) =================
   لقطات للمشاهد (بدون المشهد الحالي، فتبديل المشهد ما يُحسب خطوة). كل تغيير يمرّ على persist() يصير خطوة وحدة. */
const HIST = { undo:[], redo:[], cur:null, max:100, busy:false };
const histSnap = () => JSON.stringify(S.scenes);
function histCommit(){
  if(HIST.busy) return;
  const s = histSnap();
  if(HIST.cur === null){ HIST.cur = s; return; }
  if(s === HIST.cur) return;
  HIST.undo.push(HIST.cur); if(HIST.undo.length > HIST.max) HIST.undo.shift();
  HIST.cur = s; HIST.redo.length = 0;
}
function histFlush(){ clearTimeout(_pt); saveScenes(); }
function histUsedAssets(){   // الملفات المستخدمة في خطوات التراجع/الإعادة (حتى لا تنحذف من التخزين وتضيع عند التراجع)
  const used = new Set(), re = /"assetId":"([^"]+)"/g;
  [HIST.cur].concat(HIST.undo, HIST.redo).forEach(j => { if(!j) return; let m; re.lastIndex = 0; while((m = re.exec(j))) used.add(m[1]); });
  return used;
}
function histApply(snap){
  HIST.busy = true;
  try{
    const scenes = JSON.parse(snap), keepId = S.current;
    const oldItems = []; S.scenes.forEach(sc => sc.items.forEach(i => oldItems.push(i)));
    scenes.forEach(sc => { sc.bg = sc.bg || ['#0a0305', '#4a0814']; sc.items = (sc.items || []).filter(i => TYPE_DEF[i.type]).map(i => mkItem(i.type, i)); });
    const keep = new Set(); scenes.forEach(sc => sc.items.forEach(i => keep.add(i.id)));
    oldItems.forEach(it => { if(!keep.has(it.id)){ stopCap(it.id); clearHide(it.id); dropMedia(it); endTest(it.id); liveFail.delete(it.id); } });
    S.scenes = scenes;
    if(!S.scenes.some(s => s.id === keepId)) S.current = S.scenes[0].id; else S.current = keepId;
    if(sel && !cur().items.some(i => i.id === sel)) sel = null;
    S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'image') loadImg(i.assetId); }));
    HIST.cur = histSnap();   // اللقطة بعد التطبيع (نفس ترتيب الحقول) حتى لا تُحسب خطوة جديدة بالغلط
    enterScene(cur()); syncLive(); pruneSites(); renderAll();
    LS.set('se_scenes', JSON.stringify(S));
  } finally { HIST.busy = false; }
}
function undo(){
  histFlush();
  if(!HIST.undo.length){ toast(t('undoNone'), 1400); return; }
  HIST.redo.push(HIST.cur); histApply(HIST.undo.pop()); toast('↶ ' + t('undoDone'), 1200);
}
function redo(){
  histFlush();
  if(!HIST.redo.length){ toast(t('redoNone'), 1400); return; }
  HIST.undo.push(HIST.cur); histApply(HIST.redo.pop()); toast('↷ ' + t('redoDone'), 1200);
}


Object.assign(I18N.ar, {
  media:'صورة / فيديو', media_d:'ملف من جهازك أو رابط (صورة، فيديو، يوتيوب)', sound:'صوت', sound_d:'ملف صوت أو رابط (mp3، يوتيوب...)',
  mediaBtnTip:'إضافة صورة أو فيديو', soundBtnTip:'إضافة صوت',
  mpTitleV:'إضافة صورة أو فيديو', mpTitleA:'إضافة صوت', mpFiles:'من الملفات', mpLink:'من رابط', mpAdd:'إضافة',
  addImg:'إضافة صورة', addVid:'إضافة فيديو', addAud:'إضافة صوت',
  mpTitleI:'إضافة صورة', mpTitleVd:'إضافة فيديو', mpPickI:'اختر صورة', mpPickVd:'اختر فيديو', mpHintI:'png, jpg, gif, webp, svg', mpHintVd:'mp4, webm, mov, mkv',
  mpLinkHintI:'الصق رابط صورة مباشر', mpLinkHintVd:'الصق رابط فيديو مباشر، أو رابط يوتيوب',
  mpPickV:'اختر صورة أو فيديو', mpPickA:'اختر ملف صوت', mpDrop:'أو اسحب الملفات وأفلتها هنا',
  mpHintV:'صور: png, jpg, gif, webp — فيديو: mp4, webm, mov', mpHintA:'mp3, m4a, wav, ogg, flac (ويُقبل ملف فيديو فيُضاف صوته فقط)',
  mpLinkHintV:'الصق رابط صورة أو فيديو مباشر، أو رابط يوتيوب', mpLinkHintA:'الصق رابط يوتيوب أو رابط مباشر لملف صوت',
  mpBusy:'جاري التحميل…', mpReading:'جاري قراءة الملف…', mpBadFile:'ملف غير مدعوم أو تالف: {n}'
});
Object.assign(I18N.en, {
  media:'Image / Video', media_d:'A file from your PC or a link (image, video, YouTube)', sound:'Sound', sound_d:'An audio file or a link (mp3, YouTube...)',
  mediaBtnTip:'Add image or video', soundBtnTip:'Add sound',
  mpTitleV:'Add image or video', mpTitleA:'Add sound', mpFiles:'From files', mpLink:'From link', mpAdd:'Add',
  addImg:'Add image', addVid:'Add video', addAud:'Add sound',
  mpTitleI:'Add image', mpTitleVd:'Add video', mpPickI:'Choose an image', mpPickVd:'Choose a video', mpHintI:'png, jpg, gif, webp, svg', mpHintVd:'mp4, webm, mov, mkv',
  mpLinkHintI:'Paste a direct image link', mpLinkHintVd:'Paste a direct video link, or a YouTube link',
  mpPickV:'Choose an image or video', mpPickA:'Choose an audio file', mpDrop:'or drag & drop files here',
  mpHintV:'Images: png, jpg, gif, webp — Video: mp4, webm, mov', mpHintA:'mp3, m4a, wav, ogg, flac (a video file is accepted too: only its sound is added)',
  mpLinkHintV:'Paste a direct image or video link, or a YouTube link', mpLinkHintA:'Paste a YouTube link or a direct audio file link',
  mpBusy:'Downloading…', mpReading:'Reading the file…', mpBadFile:'Unsupported or damaged file: {n}'
});
const RATIO = new Set(['image', 'video', 'screen', 'window', 'cam']);
const CAPT = new Set(['screen', 'window', 'cam']);
const keepR = it => RATIO.has(it.type) && !(it.type === 'cam' && it.keep === false);   // الكاميرا: قفل النسبة اختياري
const TYPE_DEF = {
  text:{ w:700, h:160, text:'Text', size:72, weight:700, family:'Segoe UI', color:'#ffffff', align:'center', glow:false, glowColor:'#ff6b6b', stroke:0, strokeColor:'#000000', dur:0 },
  rect:{ w:360, h:220, fill:'#b3242f', radius:18, dur:0 },
  image:{ w:640, h:360, assetId:'', fit:'contain', dur:0 },
  video:{ w:640, h:360, assetId:'', fit:'contain', loop:false, hideEnd:false, vol:100, muted:false, dur:0 },
  audio:{ w:0, h:0, assetId:'', vol:100, loop:false, auto:false, muted:false, link:null },
  screen:{ w:1280, h:720, srcId:'', srcName:'', fit:'contain', dur:0 },
  window:{ w:960, h:540, srcId:'', srcName:'', fit:'contain', dur:0 },
  cam:{ w:640, h:360, mirror:false, fit:'cover', dur:0, deviceId:'', deviceName:'', shape:'rect', keep:true },
  mic:{ w:0, h:0, vol:100, muted:false, deviceId:'', deviceName:'', echo:true, noise:true, agc:false },
  deskaudio:{ w:0, h:0, vol:100, muted:false },
  chat:{ w:460, h:560, url:'', chan:'', size:26, color:'#ffffff', bg:'#000000', bgAlpha:45, life:0, showName:true, dur:0 }
};
function mkItem(type, o){
  const it = Object.assign({ id:uid(), type, name:'', x:0, y:0, w:300, h:200, opacity:100, visible:true, locked:false }, TYPE_DEF[type], o || {});
  if(type === 'mic' && !(o && o.deviceId) && typeof settings !== 'undefined' && settings && settings.micDev) it.deviceId = settings.micDev;   // v2.9: المايك المختار في الإعدادات
  return it;
}
function mkScene(name){ return { id:uid(), name, bg:['#0a0305', '#4a0814'], items:[] }; }
/* v7.6: المايك موجود دائماً في خلاط كل مشهد (لا يُضاف من العناصر ولا يظهر في قائمة العناصر). أول مايك في المشهد = المايك الأساسي */
function ensureMic(sc){
  const mics = sc.items.filter(i => i.type === 'mic');
  if(mics.length){ const m = mics.find(i => i.builtin) || mics[0]; m.builtin = true; m.visible = true; return m; }
  const m = mkItem('mic', { name:t('mic'), builtin:true }); sc.items.unshift(m); return m;
}
function defaultScenes(){
  const sc = mkScene(t('welcomeScene')); ensureMic(sc);
  return { scenes:[sc], current:sc.id };
}
function loadScenes(){
  try{
    const d = JSON.parse(LS.get('se_scenes', 'null'));
    if(d && Array.isArray(d.scenes) && d.scenes.length){
      d.scenes.forEach(sc => {
        sc.bg = sc.bg || ['#0a0305', '#4a0814'];
        sc.items = (sc.items || []).filter(i => TYPE_DEF[i.type]).map(i => mkItem(i.type, i));
        if(Array.isArray(sc.sounds)){ // ترحيل صوتيات النسخة القديمة إلى عناصر صوت
          sc.sounds.forEach(sn => sc.items.push(mkItem('audio', { name:sn.name, assetId:sn.assetId, vol:sn.vol == null ? 100 : sn.vol, loop:!!sn.loop, auto:!!sn.auto })));
        }
        delete sc.sounds; delete sc.vol;
        sc.items.forEach(i => { if(i.type === 'audio') i.link = null; });   // v7.6: نظام «ربط الصوت بعنصر» حُذف؛ الأصوات القديمة المربوطة صارت أصواتاً مستقلة
        ensureMic(sc);
      });
      if(!d.scenes.some(s => s.id === d.current)) d.current = d.scenes[0].id;
      return d;
    }
  }catch(e){}
  return defaultScenes();
}

/* ================= Runtime assets ================= */
const imgs = {}, streams = {}, media = {}, mediaR = {}, playing = {}, prevWant = {}, hideTimers = {}, capFailed = new Set();
const liveCaps = {}, liveR = {}, testing = {}, testHit = {}, liveFail = new Set();
let micDevices = [], camDevices = [];
async function loadImg(id){
  if(!id || id in imgs) return; imgs[id] = null;
  try{ const b = await idbGet(id); if(!b){ delete imgs[id]; return; } const im = new Image(); im.src = URL.createObjectURL(b); imgs[id] = im; }catch(e){ delete imgs[id]; }
}

/* ---- camera / screen / window capture ---- */
const camErr = e => { const n = e && e.name || ''; return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError' ? 'busy' : n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError' ? 'none' : 'fail'; };
const capDim = () => { const d = window.SQ ? SQ.dims(settings.res) : [CW, CH]; return [Math.max(1280, Math.min(d[0], 1920)), Math.max(720, Math.min(d[1], 1080))]; };   // الكاميرا والشاشة تُلتقط بدقة البث (حتى 1080p) ما دام الجهاز يدعمها
async function openCam(deviceId, hi){
  const cd = capDim(), base = hi ? { width:{ ideal:cd[0] }, height:{ ideal:cd[1] }, frameRate:{ ideal:settings.fps === 60 ? 60 : 30 } } : {};
  if(deviceId){ try{ return await navigator.mediaDevices.getUserMedia({ video:Object.assign({ deviceId:{ exact:deviceId } }, base), audio:false }); }catch(e){ if(camErr(e) === 'denied' || camErr(e) === 'busy') throw e; } }   // الجهاز المحدد غير موجود: نجرّب أي كاميرا
  return await navigator.mediaDevices.getUserMedia({ video:Object.assign({}, base), audio:false });
}
async function ensureStream(it){
  if(streams[it.id] || capFailed.has(it.id)) return;
  if(it.type !== 'cam' && !it.srcId) return;
  const entry = { video:document.createElement('video'), stream:null, key:capKeyNow() }; streams[it.id] = entry;
  try{
    let st;
    if(it.type === 'cam') st = await openCam(it.deviceId, true);
    else st = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ mandatory:{ chromeMediaSource:'desktop', chromeMediaSourceId:it.srcId, maxWidth:Math.max(1920, capDim()[0]), maxHeight:Math.max(1080, capDim()[1]), maxFrameRate:60 } } });
    if(streams[it.id] !== entry){ st.getTracks().forEach(x => x.stop()); return; }
    entry.stream = st; entry.video.srcObject = st; entry.video.muted = true; await entry.video.play();
    const vt = st.getVideoTracks()[0];
    if(vt){
      if(it.type === 'cam'){   // نثبّت الجهاز الفعلي + نظبط نسبة المربع على نسبة الكاميرا الحقيقية أول مرة
        const dv = (vt.getSettings && vt.getSettings().deviceId) || ''; if(dv && it.deviceId !== dv){ it.deviceId = dv; if(!it.deviceName || it.deviceName === t('cam')) it.deviceName = vt.label || it.deviceName; persist(); }
        if(!it.ratioSet && entry.video.videoWidth){ it.ratioSet = true; const r = entry.video.videoWidth / entry.video.videoHeight; if(isFinite(r) && r > 0.3 && r < 4){ const cx = it.x + it.w / 2, cy = it.y + it.h / 2; it.h = Math.round(it.w / r); it.x = Math.round(cx - it.w / 2); it.y = Math.round(cy - it.h / 2); updateSel(); syncGeom(); persist(); } }
      }
      vt.addEventListener('ended', () => { if(streams[it.id] === entry){ stopCap(it.id); if(it.type === 'cam'){ capFailed.add(it.id); toast(t('camLost') + ' — ' + (it.name || ''), 5000); } } });
    }
  }catch(e){
    if(streams[it.id] === entry) delete streams[it.id]; capFailed.add(it.id);
    if(it.type === 'cam'){ const k = camErr(e); toast(t(k === 'denied' ? 'camDenied' : k === 'busy' ? 'camBusy' : k === 'none' ? 'camNone' : 'capFail') + ' — ' + (it.name || ''), 6000); }
    else toast(t('capFail') + ' — ' + (it.name || ''));
  }
}
function stopCap(id){ const c = streams[id]; if(!c) return; delete streams[id]; if(c.stream) c.stream.getTracks().forEach(x => x.stop()); }
function syncCaps(){
  const want = new Set();
  cur().items.forEach(i => { if(CAPT.has(i.type) && i.visible){ want.add(i.id); ensureStream(i); } });
  Object.keys(streams).forEach(id => { if(!want.has(id)) stopCap(id); });
  syncLive();
}

/* ================= Canvas rendering (يتحدث كل 33ms عشان البث ما يوقف) ================= */
function rr(x, y, w, h, r){ ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h); }
let frames = 0;
/* يرسم المشهد على قماش المعاينة (1280×720) أو — عند تمرير target — مباشرةً بدقة البث الحقيقية (k = نسبة التكبير).
   الإحداثيات تبقى منطقية 1280×720 والتكبير يتم بالـ transform، فيصير النص والأشكال حادّة والصور/الفيديو/الكاميرا/الشاشة تُرسم بتفاصيلها الأصلية. */
let drawK = 1;
function drawScene(target, k){
  if(target){ const prev = ctx; ctx = target; drawK = k; try{ target.setTransform(k, 0, 0, k, 0, 0); drawSceneBody(false); } finally { ctx = prev; drawK = 1; target.setTransform(1, 0, 0, 1, 0, 0); } return; }
  drawSceneBody(true);
}
function drawSceneBody(count){
  const w = CW, h = CH, sc = cur(); if(!sc) return; if(count) frames++;
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, sc.bg[0]); g.addColorStop(1, sc.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for(const it of sc.items){
    if(!it.visible || noVisual(it)) continue;
    ctx.save(); ctx.globalAlpha = clamp(it.opacity / 100, 0, 1);
    try{
      if(it.type === 'text'){
        ctx.font = `${it.weight} ${it.size}px "${it.family}", "Segoe UI", Tahoma, Arial`; ctx.fillStyle = it.color; ctx.textBaseline = 'middle';
        ctx.direction = /[֐-ࣿ]/.test(it.text) ? 'rtl' : 'ltr'; ctx.textAlign = it.align;
        const lines = String(it.text).split('\n'), lh = it.size * 1.2, y0 = it.y + it.h / 2 - (lines.length * lh) / 2 + lh / 2;
        const x = it.align === 'center' ? it.x + it.w / 2 : it.align === 'left' ? it.x : it.x + it.w;
        if(it.stroke > 0){ ctx.lineWidth = it.stroke * 2; ctx.strokeStyle = it.strokeColor; ctx.lineJoin = 'round'; lines.forEach((ln, i) => ctx.strokeText(ln, x, y0 + i * lh)); }
        if(it.glow){ ctx.shadowColor = it.glowColor; ctx.shadowBlur = 40 * drawK; }
        lines.forEach((ln, i) => ctx.fillText(ln, x, y0 + i * lh));
      } else if(it.type === 'chat'){
        if(window.SEChatSrc) SEChatSrc.draw(ctx, it, count && !outStream);
      } else if(it.type === 'rect'){
        ctx.fillStyle = it.fill; rr(it.x, it.y, it.w, it.h, it.radius); ctx.fill();
      } else if(it.type === 'image'){
        const im = imgs[it.assetId]; if(im && im.complete && im.naturalWidth) blit(im, im.naturalWidth, im.naturalHeight, it, it.fit);
      } else if(it.type === 'video'){
        const m = mediaR[it.id]; if(m && m.el.readyState >= 2 && m.el.videoWidth) blit(m.el, m.el.videoWidth, m.el.videoHeight, it, it.fit);
      } else if(CAPT.has(it.type)){
        const c = streams[it.id]; if(c && c.stream && c.video.videoWidth){
          if(it.type === 'cam' && it.shape && it.shape !== 'rect'){ rr(it.x, it.y, it.w, it.h, it.shape === 'circle' ? 1e5 : Math.min(it.w, it.h) * 0.14); ctx.clip(); }
          if(it.mirror){ ctx.translate(it.x * 2 + it.w, 0); ctx.scale(-1, 1); }
          blit(c.video, c.video.videoWidth, c.video.videoHeight, it, it.fit || 'cover');
        }
      }
    }catch(e){}
    ctx.restore();
  }
}
function blit(src, sw, sh, it, fit){
  if(fit === 'stretch'){ ctx.drawImage(src, it.x, it.y, it.w, it.h); return; }
  const k = fit === 'cover' ? Math.max(it.w / sw, it.h / sh) : Math.min(it.w / sw, it.h / sh), dw = sw * k, dh = sh * k;
  ctx.beginPath(); ctx.rect(it.x, it.y, it.w, it.h); ctx.clip();
  ctx.drawImage(src, it.x + (it.w - dw) / 2, it.y + (it.h - dh) / 2, dw, dh);
}
/* ================= Scene transitions (تظهر في المعاينة وفي البث لأنها تُرسم على نفس الكانفس) ================= */
const TRS = ['none', 'fade', 'slide', 'push', 'zoom', 'wipe', 'dip'];
let trCfg = { type:LS.get('se_tr', 'fade'), dur:parseInt(LS.get('se_trdur', '500'), 10) };
if(!TRS.includes(trCfg.type)) trCfg.type = 'fade'; if(!(trCfg.dur >= 100 && trCfg.dur <= 3000)) trCfg.dur = 500;
const snapCv = document.createElement('canvas'), nxtCv = document.createElement('canvas');
snapCv.width = nxtCv.width = CW; snapCv.height = nxtCv.height = CH;
const snapCtx = snapCv.getContext('2d'), nxtCtx = nxtCv.getContext('2d');
let trans = null;
function startTransition(dir){
  if(trCfg.type === 'none' || !trCfg.dur) return;
  try{ snapCtx.drawImage(cv, 0, 0); }catch(e){ return; } // آخر إطار من المشهد القديم
  trans = { t0:performance.now(), dur:trCfg.dur, type:trCfg.type, dir:dir || 1 };
}
function renderFrame(){
  drawScene();
  if(!trans) return;
  const W = cv.width, H = cv.height, p = clamp((performance.now() - trans.t0) / trans.dur, 0, 1);
  const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, d = trans.dir;
  try{ nxtCtx.drawImage(cv, 0, 0); }catch(err){ trans = null; return; } // إطار المشهد الجديد
  ctx.save(); ctx.globalAlpha = 1;
  switch(trans.type){
    case 'fade': ctx.drawImage(snapCv, 0, 0); ctx.globalAlpha = e; ctx.drawImage(nxtCv, 0, 0); break;
    case 'slide': ctx.drawImage(snapCv, 0, 0); ctx.drawImage(nxtCv, (1 - e) * W * d, 0); break;
    case 'push': ctx.drawImage(snapCv, -e * W * d, 0); ctx.drawImage(nxtCv, (1 - e) * W * d, 0); break;
    case 'zoom': { ctx.drawImage(snapCv, 0, 0); ctx.globalAlpha = e; const k = 1.3 - .3 * e; ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.drawImage(nxtCv, -W / 2, -H / 2); break; }
    case 'wipe': ctx.drawImage(snapCv, 0, 0); ctx.beginPath(); if(d > 0) ctx.rect(0, 0, W * e, H); else ctx.rect(W * (1 - e), 0, W * e, H); ctx.clip(); ctx.drawImage(nxtCv, 0, 0); break;
    case 'dip': if(p < .5){ ctx.drawImage(snapCv, 0, 0); ctx.globalAlpha = p * 2; } else { ctx.drawImage(nxtCv, 0, 0); ctx.globalAlpha = (1 - p) * 2; } ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); break;
    default: break;
  }
  ctx.restore();
  if(p >= 1) trans = null;
}
/* حلقة الرسم: 33ms عادي (30fps) وتتسارع لـ ~16ms عند بث 60fps. outHook = رسم القماش الناتج بدقة البث (480p→1080p) بعد كل إطار */
let frameMs = 1000 / 30, outHook = null, recT0 = 0, loopNext = 0;   // v5.1: frameMs عشري (1000/fps بالضبط)
/* v4.5: التقاط الإطارات يدوياً (requestFrame) عشان نقدر نخفّف الحمل بأمان لما الجهاز أو الإنترنت ما يلحق (بدل ما يتراكم التأخير لدقائق) */
let capTrack = null, shedLvl = 0, shedTick = 0, pressLvl = 0;
function emitFrame(){
  if(!capTrack) return;
  const lvl = Math.max(shedLvl, pressLvl);
  shedTick = (shedTick + 1) % 4;
  if(lvl >= 2 && shedTick % 4) return;       // مستوى 2: ربع الإطارات
  if(lvl === 1 && shedTick % 2) return;      // مستوى 1: نصف الإطارات
  try{ capTrack.requestFrame(); }catch(e){}
}
/* v5.1: مؤقت بلا انجراف. قبل: frameMs مقرّب (33ms = 30.3 fps و17ms = 58.8 fps) + تأخير نسبي لكل إطار، فيدخل ffmpeg عدد إطارات أكثر من المطلوب
   (30.3 بدل 30) فيحذف إطاراً كل ~3 ثواني (وفي 60fps يكرر/يحذف كل <1 ثانية) = رعشة دورية ظاهرة. الآن الموعد التالي مطلق (loopNext += 1000/fps)
   فيبقى المتوسط 30.000 / 60.000 تماماً ويعوّض أي تأخير لحظي تلقائياً. */
loopNext = performance.now();
/* v5.5: كان المؤقت setTimeout وحده. في ويندوز دقته ~15.6ms فكان معدل 60fps يهبط إلى ~50 (Kick كانت تعرض 720p50). الآن حلقتان تتناوبان: requestAnimationFrame (مزامنة مع الشاشة، دقيق) + setInterval 4ms احتياطي لأن rAF يتوقف إذا كانت النافذة مخفية. الإطار يُرسم مرة واحدة فقط عند حلول موعده (loopNext مطلق بلا انجراف). */
let previewTick = 0;
function frameTick(tol){
  const now = performance.now();
  if(now < loopNext - tol) return;
  try{
    /* v6.8: الشاشة الرئيسية ظاهرة وما في بث = لا حاجة لرسم المشهد 30 مرة بالثانية (كان يثقل الجهاز بلا فائدة). داخل try لأن live يُعرَّف لاحقاً (let) */
    if(!live && document.body.classList.contains('hm-open')){ loopNext = now + 100; return; }
    /* v5.6: أثناء البث بدقة أعلى من المعاينة (1080p) كان المشهد يُرسم مرتين كل إطار (معاينة 720p + خرج 1080p) = حمل معالج مضاعف يهبط معه معدل الإطارات (Kick كانت تعرض 720p48). الآن المعاينة تُحدَّث كل إطار ثانٍ فقط، أما الخرج المبثوث فيُرسم كل إطار. */
    if(outHook && live && !trans && (previewTick++ & 1)){ frames++; outHook(); emitFrame(); }
    else { renderFrame(); if(outHook) outHook(); emitFrame(); }
  }catch(e){}
  loopNext += frameMs;
  if(loopNext < now - frameMs * 2) loopNext = now;   // تأخرنا كثيراً (انشغال/تجميد): نبدأ من جديد بدل إغراق بإطارات متلاحقة
}
(function rafLoop(){ frameTick(frameMs * 0.45); requestAnimationFrame(rafLoop); })();   // الاستدعاء الأول قد يسبق تعريف بعض المتغيرات؛ الجسم داخل try فلا يضرّ
setInterval(() => { if(live || document.hidden) frameTick(1); }, 4);   // v6.8: المؤقت الاحتياطي فقط أثناء البث أو لو النافذة مخفية (rAF كافٍ غير ذلك)
setInterval(() => { $('fps').textContent = frames + ' fps'; frames = 0; }, 1000);
/* مؤشر التأخير (من main.js كل ثانية أثناء البث) */
function setDelay(p){
  /* v5.2: الرقم = تقدير تأخير المشاهد (التطبيق→Kick + عمر أحدث بيانات في قائمة Kick) إذا توفر قياس Kick، وإلا التطبيق→Kick فقط */
  const hasT = p && p.total != null, val = p && (hasT ? p.total : p.sec);
  $('delayV').textContent = val != null ? (hasT ? '≈' : '') + val.toFixed(1) + ' s' : '—';
  const tip = [t('delayTip')];
  if(p && p.sec != null) tip.push(t('delayApp') + p.sec.toFixed(1) + 's' + (p.rtt != null ? ' (RTT ' + p.rtt + ' ms)' : '') + (p.lag != null ? ' · ' + p.lag.toFixed(1) + 's browser' : '') + (p.back != null ? ' · ' + p.back.toFixed(1) + 's ffmpeg' : ''));
  if(p && p.edge != null) tip.push(t('delayEdge') + p.edge.toFixed(1) + 's');
  if(p && p.outFps != null) tip.push(t('delayFps') + p.outFps.toFixed(0) + ' fps');
  if(p && p.ahead > 1) tip.push(t('delayAhead') + ' +' + p.ahead.toFixed(1) + 's');
  $('delay').title = tip.join('\n');
  const b = $('delayV'); if(b){ b.style.color = val != null && val > 10 ? '#ff5d5d' : val != null && val > 5 ? '#ffb020' : ''; }
  if(p && p.warn && !setDelay._w){ setDelay._w = 1; try{ notify({ id:'delay', tone:'warn', title:t('nDelayT'), body:t('nDelayB'), ms:12000, primary:{ label:t('noteOpenQ'), fn:() => openSettings('video') } }); }catch(_){} setTimeout(() => { setDelay._w = 0; }, 60000); }
}
api.onDelay(setDelay);
/* v4.5: تخفيف تلقائي + رسائل تشخيص + فحص جودة Kick الفعلية */
Object.assign(I18N.ar, {
  vOk:'✅ {top} ظاهرة في Kick للمشاهدين',
  vLow:'⚠️ {want} لم تظهر في Kick بعد (الأعلى حالياً {top}). افتح الإعدادات ← جودة الفيديو واضغط «لم تظهر؟».',
  vLowSlow:'',
  vLowKick:'',
  vNo:'ما قدرت أتحقق من قائمة الجودة عند Kick الآن. تأكد أنك مسجّل دخول موقع Kick من الإعدادات ← Kick.',
  hFps:'⚠️ Kick تستلم {rate} إطار/ث فقط بدل {fps}. افتح الإعدادات ← جودة الفيديو واضغط «لم تظهر؟».',
  hFpsCpu:'',
  hFpsOther:'',
  hCpu:'⚠️ الجهاز ما عم يلحق ترميز {res} (المعالج {cpu}%). نزّل الدقة أو الإطارات (مثلاً 1080p30 أو 720p60) أو اختر preset أسرع. البرنامج يخفّف الإطارات تلقائياً حتى ما يكبر التأخير.',
  hNet:'⚠️ الإنترنت ما عم يلحق يرسل {want} kbps (المرسل فعلياً حوالي {kbps} kbps). نزّل الـ Bitrate إلى {sug} kbps تقريباً أو شغّل 30 إطار، وتأكد أن سرعة الرفع أعلى من الـ Bitrate بـ 30% على الأقل.'
});
Object.assign(I18N.en, {
  vOk:'✅ {top} is showing on Kick for viewers',
  vLow:'⚠️ {want} is not showing on Kick yet (highest now {top}). Open Settings → Video quality and press “Not showing?”.',
  vLowSlow:'',
  vLowKick:'',
  vNo:'Could not check Kick\'s quality list right now. Make sure you are signed in to the Kick website in Settings > Kick.',
  hFps:'⚠️ Kick is receiving only {rate} fps instead of {fps}. Open Settings → Video quality and press “Not showing?”.',
  hFpsCpu:'',
  hFpsOther:'',
  hCpu:'⚠️ Your PC cannot keep up with {res} (CPU {cpu}%). Lower the resolution or frame rate (e.g. 1080p30 or 720p60) or use a faster preset. The app is dropping frames automatically so the delay does not keep growing.',
  hNet:'⚠️ Your internet cannot keep up with {want} kbps (actually sent about {kbps} kbps). Lower the bitrate to about {sug} kbps or use 30 fps, and make sure your upload speed is at least 30% above the bitrate.'
});
Object.assign(I18N.ar, { rtTry:'🔄 انقطع الاتصال. إعادة المحاولة {n}/3 بعد {s} ث… (اضغط «إيقاف» للإلغاء)', rtGiveUp:'❌ فشلت إعادة الاتصال 3 مرات. تأكد من الإنترنت ومن مفتاح البث ثم اضغط «ابدأ البث».' });
Object.assign(I18N.en, { rtTry:'🔄 Connection lost. Retry {n}/3 in {s}s… (press Stop to cancel)', rtGiveUp:'❌ Reconnecting failed 3 times. Check your internet and stream key, then press Go live.' });
api.onPressure(p => { pressLvl = (p && p.level) || 0; });

api.onHealth(p => {
  if(!live || !p) return;
  const res = (p.h || '') + 'p' + (p.fps || ''), goQ = { label:t('noteOpenQ'), fn:() => openSettings('video') };
  const encName = t(p.hw ? 'nEncHw' : 'nEncCpu');
  if(p.kind === 'fps'){
    const lowH = p.h >= 1080 ? 720 : 480, tips = [];
    if(!p.hw) tips.push(t('nTipHw'));
    tips.push(t('nTipTry', { a: p.h + 'p30', b: lowH + 'p' + p.fps }));
    tips.push(t('nTipClose') + (p.hw ? '' : ' · ' + t('nTipPreset')));
    notify({ id:'fps', tone:'warn', ms:22000,
      title:t('nFpsT', { rate:p.rate, fps:p.fps }),
      body:t('nFpsB', { q:res, fps:p.fps, why:t((p.cpu || 0) > 85 ? 'nFpsWhyCpu' : 'nFpsWhyOther', { cpu:p.cpu }) }),
      chips:[[t('nChipGot'), p.rate + ' / ' + p.fps + ' fps'], [t('nChipCpu'), (p.cpu || 0) + '%'], [t('nChipEnc'), encName]],
      tips, primary:goQ });
    return;
  }
  if(p.kind === 'cpu'){
    notify({ id:'cpu', tone:'warn', ms:18000, title:t('nCpuT', { res }), body:t('nCpuB', { cpu:p.cpu }),
      chips:[[t('nChipCpu'), (p.cpu || 0) + '%'], [t('nChipEnc'), encName]],
      tips:[!p.hw ? t('nTipHw') : '', t('nTipTry', { a: p.h + 'p30', b: (p.h >= 1080 ? 720 : 480) + 'p' + p.fps }), t('nTipClose')], primary:goQ });
    return;
  }
  const sug = p.suggest || Math.max(1500, Math.round((p.want || 6000) * 0.6 / 500) * 500);
  notify({ id:'net', tone:'warn', ms:18000, title:t('nNetT', { want:p.want }), body:t('nNetB', { kbps:p.kbps }),
    tips:[t('nNetTip1', { sug }), t('nNetTip2'), t('nNetTip3')], primary:goQ });
});
api.onVerify(p => {
  if(!live || !p) return;
  const w = p.want ? p.want.h + 'p' + p.want.fps : '', topN = p.top ? p.top.name : '';
  const list = (p.list || []).join(' · ');
  const fixGo = { label:t('noteFix'), fn:() => { openSettings('video'); setTimeout(() => { try{ window.SQK && SQK.fix(); }catch(e){} }, 400); } };
  if(p.ok === true) notify({ id:'vok', tone:'ok', ms:7000, title:t('nVokT', { q:w }), body:t('nVokB'), chips:[[t('nChipList'), list]] });
  else if(p.ok === false){
    const got = p.got, near = got && got.h === (p.want && p.want.h);
    notify({ id:'vbad', tone:'bad', ms:24000, title:t('nVbadT', { q:w }),
      body:near ? t('nVbadFps', { h:p.want.h, got:got.fps }) : t('nVbadTop', { top:topN }),
      chips:[[t('nChipList'), list], [t('nChipGot'), p.sent ? p.sent + ' fps' : ''], [t('nChipCpu'), p.cpu != null ? p.cpu + '%' : '']],
      tips:[t('nVbadTip1'), t('nVbadTip2')], primary:fixGo });
  }
  else notify({ id:'vno', tone:'info', ms:9000, title:t('nVnoT'), body:t('nVnoB') });
});

/* ================= Audio engine (mixer) =================
   كل صوت وفيديو في المشهد الحالي يمر على الخلاط ← يروح للبث + السماعات.
   الصوت المربوط بعنصر: يشتغل مع ظهور العنصر ويتوقف مع إخفائه. */
let mixer = null;
const routeApps = false;   // v2.7: نظام «التطبيقات المفتوحة» حُذف نهائياً
function rampG(p, v){ try{ p.cancelScheduledValues(0); p.setTargetAtTime(v, mixer ? mixer.ctx.currentTime : 0, 0.04); }catch(e){ try{ p.value = v; }catch(e2){} } }
/* v3.0: نظام «أنا / سماعاتي» حُذف نهائياً. لكل مصدر شريط صوت واحد (مستواه في البث) وزر كتم، ولكل مشهد مستوياته.
   مسار البث:   المصادر ← bus ← محدِّد ذروة (limiter) ← dest ← البث
   مسار التجربة: مصدر التجربة ← mon ← محدِّد ذروة ← مخرج الجهاز    (محلي فقط، لا يصل للبث) */
function mkLimiter(c){ const l = c.createDynamicsCompressor(); l.threshold.value = -2; l.knee.value = 0; l.ratio.value = 20; l.attack.value = 0.003; l.release.value = 0.15; return l; }
function getMixer(){
  if(mixer) return mixer;
  const c = new AudioContext({ sampleRate:48000, latencyHint:'interactive' });
  const master = c.createGain(), live = c.createGain(), dest = c.createMediaStreamDestination(), lim = mkLimiter(c), mon = c.createGain(), mlim = mkLimiter(c);
  master.connect(lim); live.connect(lim); lim.connect(dest);   // مسار البث فقط
  mon.connect(mlim); mlim.connect(c.destination);               // مسار التجربة فقط (عندك)
  mixer = { ctx:c, master, live, lim, dest, mon, mlim };
  try{ if(typeof settings !== 'undefined' && settings && settings.outDev && c.setSinkId) c.setSinkId(settings.outDev).catch(() => {}); }catch(e){}   // مخرج الصوت المختار (للتجربة)
  return mixer;
}
document.addEventListener('pointerdown', () => { if(mixer && mixer.ctx.state === 'suspended') mixer.ctx.resume(); }, true);

const parentOf = (it, sc) => it.type === 'audio' && it.link ? (sc || cur()).items.find(x => x.id === it.link && x.type !== 'audio') : null;
const childrenOf = (it, sc) => (sc || cur()).items.filter(x => x.type === 'audio' && x.link === it.id);
const trial = {}; // تجربة عندي فقط (لا تصل للبث)
function wantPlay(it, sc, real){
  if(sc !== cur()) return false;
  if(trial[it.id] && !real) return true;
  if(!it.visible) return false;
  if(it.type === 'video') return true;
  const p = parentOf(it, sc); return p ? p.visible : !!playing[it.id];
}
const isDesk = it => it.type === 'deskaudio';
const sVol = it => clamp((it.vol == null ? 100 : it.vol) / 100, 0, sMax / 100);
const streamGain = it => it.muted ? 0 : sVol(it);                                                    // كم يصل للمشاهدين من هذا المصدر
const sMax = 400;   // v7.7: أقصى مستوى 400% (+12 dB) بدل 200%
const testMode = id => testing[id] || trial[id] || '';                                                // '' | 'stream'
const testGainOf = it => streamGain(it);                                                              // مستوى مسار التجربة = مستواه في البث
const canRouteTest = it => it.type === 'mic' || (it.type === 'siteaudio' && routeApps);
function applyVol(it){
  const tm = trial[it.id] || '', tg = testing[it.id] || '';
  const m = mediaR[it.id]; if(m){
    rampG(m.g.gain, it.muted || tm ? 0 : sVol(it));                 // البث الحقيقي (صفر أثناء التجربة حتى لا يتسرب شيء للمشاهدين)
    rampG(m.tg.gain, tm ? streamGain(it) : 0);                      // التجربة: تسمع ما يسمعه المشاهدون فقط
  }
  const l = liveR[it.id]; if(l){
    rampG(l.g.gain, it.muted || (tg && !it.visible) ? 0 : sVol(it));
    if(l.mg && tg) rampG(l.mg.gain, canRouteTest(it) ? testGainOf(it) : 0);
  }
  const dc = deskClip; if(dc && dc.id === it.id){ rampG(dc.vis.gain, streamGain(it)); rampG(dc.cs.gain, 1); }
}
function ensureMedia(it){
  if(media[it.id]) return media[it.id];
  return (media[it.id] = (async () => {
    const b = await idbGet(it.assetId); if(!b){ delete media[it.id]; return null; }
    const m = getMixer(), el = it.type === 'video' ? document.createElement('video') : new Audio();
    el.preload = 'auto'; el.src = URL.createObjectURL(b); el.loop = !!it.loop; if(it.type === 'video') el.playsInline = true;
    const src = m.ctx.createMediaElementSource(el), g = m.ctx.createGain(), an = m.ctx.createAnalyser(), tg = m.ctx.createGain(), tan = m.ctx.createAnalyser(); an.fftSize = 512; tan.fftSize = 512;
    src.connect(g); g.connect(m.master); g.connect(an); // البث
    src.connect(tg); tg.connect(tan); tg.connect(m.mon); // التجربة (تسمعها عندك فقط بمستواه في البث)
    ['play', 'pause'].forEach(ev => el.addEventListener(ev, () => renderMixerSoon()));
    el.addEventListener('ended', () => onEnded(it));
    g.gain.value = 0; tg.gain.value = 0; // يبدأ من الصفر ثم يرتفع بنعومة إلى مستوى هذا المشهد
    const r = { el, g, an, tg, tan, src }; mediaR[it.id] = r;
    el.addEventListener('error', () => { if(r.errShown) return; r.errShown = true; toast('❌ ' + t('mediaErr', { n:it.name }), 6500); });
    applyVol(it); return r;
  })());
}
function onEnded(it){
  if(trial[it.id]){ endTest(it.id); refreshGear(); refreshTestUI(); }
  if(it.type === 'video' && it.hideEnd && !it.loop) setVisible(it, false);
  else if(it.type === 'audio' && !parentOf(it)) playing[it.id] = false;
  renderMixerSoon();
}
let _rc = false, _rcAgain = false;
async function reconcile(){
  if(_rc){ _rcAgain = true; return; } _rc = true;
  try{ do{ _rcAgain = false; await reconcileOnce(); }while(_rcAgain); } finally { _rc = false; }
}
async function reconcileOnce(){
  for(const sc of S.scenes){
    for(const it of sc.items){
      if(it.type !== 'audio' && it.type !== 'video') continue;
      const want = wantPlay(it, sc), was = !!prevWant[it.id]; prevWant[it.id] = want;
      if(!want){
        const m = mediaR[it.id];
        if(m){ if(!m.el.paused) m.el.pause(); if(sc !== cur()){ try{ m.el.currentTime = 0; }catch(e){} } }
        else if(sc === cur() && it.type === 'audio' && it.link && parentOf(it, sc)) ensureMedia(it).catch(() => {});   // تجهيز الصوت المربوط مسبقاً حتى يصدر مع ظهور الصورة فوراً
        continue;
      }
      const m = await ensureMedia(it); if(!m) continue;
      const mx = getMixer(); if(mx.ctx.state === 'suspended'){ try{ mx.ctx.resume(); }catch(e){} }
      applyVol(it); m.el.loop = !!it.loop;
      if(!was && (it.type === 'video' || parentOf(it, sc) || m.el.ended)){ try{ m.el.currentTime = 0; }catch(e){} }
      if(m.el.paused && !m.el.ended){
        try{ await m.el.play(); }
        catch(e){
          if(e && e.name === 'NotAllowedError'){ try{ await mx.ctx.resume(); await m.el.play(); }catch(e2){} }
          else if(e && e.name !== 'AbortError' && !m.errShown){ m.errShown = true; toast('❌ ' + t('mediaErr', { n:it.name }), 6500); }
        }
      }
    }
  }
  renderMixerSoon();
}
function dropMedia(it){
  delete playing[it.id]; delete prevWant[it.id]; delete trial[it.id];
  const p = media[it.id]; delete media[it.id]; delete mediaR[it.id];
  if(p) p.then(r => { if(!r) return; r.el.pause(); try{ r.src.disconnect(); r.g.disconnect(); r.an.disconnect(); r.tg.disconnect(); r.tan.disconnect(); }catch(e){} URL.revokeObjectURL(r.el.src); });
}
async function gcAssets(){
  try{
    const used = histUsedAssets(); S.scenes.forEach(s => s.items.forEach(i => i.assetId && used.add(i.assetId)));
    try{ const bk = JSON.parse(localStorage.getItem('se_pbackup') || 'null'); if(bk && Array.isArray(bk.assets)) bk.assets.forEach(a => used.add(a)); }catch(e){}
    for(const k of await idbKeys()){ if(!used.has(k)){ await idbDel(k); if(imgs[k]){ URL.revokeObjectURL(imgs[k].src); delete imgs[k]; } } }
  }catch(e){}
}

/* ================= Live audio sources: mic / desktop audio / site audio =================
   كل مصدر يلتقط الصوت ويمرره على الخلاط (live bus) فيصل للبث. التجربة تفتح الالتقاط مؤقتاً وتعرض المؤشر. */
const liveKey = it => it.type === 'mic' ? `mic:${it.deviceId || ''}:${+!!it.echo}${+!!it.noise}${+!!it.agc}` : it.type === 'deskaudio' ? 'desk' : `site:${it.url || ''}`;
function dropVideoTracks(st){ st.getVideoTracks().forEach(x => { x.stop(); st.removeTrack(x); }); return st; }

/* ================= v4.3: صوت سطح المكتب «لكل تطبيق» — إخفاء تطبيقات من البث وأنت تسمعها =================
   القائمة المحفوظة (se_apx) فيها مفاتيح التطبيقات المخفية عن البث (مثل ديسكورد أو المتصفح). إذا كانت غير فارغة يلتقط البرنامج صوت كل تطبيق
   على حدة (مساعد audiocap.ps1) ويستثني المخفية، بدل التقاط صوت الجهاز كله. صوت التطبيق المخفي يبقى في سماعاتك فقط. */
let apxList = []; try{ apxList = (JSON.parse(LS.get('se_apx', '[]')) || []).filter(k => typeof k === 'string' && k); }catch(e){ apxList = []; }
const apxSave = () => LS.set('se_apx', JSON.stringify(apxList));
let apxNames = {}; try{ apxNames = JSON.parse(LS.get('se_apxn', '{}')) || {}; }catch(e){ apxNames = {}; }
const apxRemember = (k, name, icon) => { if(!k) return; apxNames[k] = { name:String(name || '').slice(0, 80), icon:(icon && icon.length < 60000) ? icon : '' }; try{ LS.set('se_apxn', JSON.stringify(apxNames)); }catch(e){} };
const apxHas = k => apxList.includes(k);
/* v4.8: مستوى كل تطبيق في البث (0-100، الافتراضي 100 ولا يُحفظ). مع «الإخفاء» يشكّلان ما يسمعه المشاهدون من كل تطبيق */
let apg = {}; try{ const o = JSON.parse(LS.get('se_apg', '{}')) || {}; Object.keys(o).forEach(k => { const v = Math.round(+o[k]); if(k && Number.isFinite(v) && v >= 0 && v < 100) apg[k] = v; }); }catch(e){ apg = {}; }
const apgSave = () => LS.set('se_apg', JSON.stringify(apg));
const apgOf = k => apg[k] == null ? 100 : apg[k];
const apNeedNative = () => apxList.length > 0 || Object.keys(apg).length > 0;
const apCustomN = () => new Set(apxList.concat(Object.keys(apg))).size;
function apxPush(){ try{ api.capSet({ hidden:apxList.slice(), gains:Object.assign({}, apg) }); }catch(e){} }
/* بعد أي تغيير: لو الالتقاط «لكل تطبيق» شغّال نرسل الجديد فوراً، وإلا نبدّل بين «كل الصوت» و«لكل تطبيق» حسب الحاجة */
function apxApply(){
  if(deskIsNative()){ if(apNeedNative()) apxPush(); else restartDesk(); }
  else if(apNeedNative()) restartDesk();
}
let pcmNode = null; const pcmReady = new WeakSet();
if(window.api && api.onCapData) api.onCapData(b => {
  const n = pcmNode; if(!n) return;
  try{
    const u8 = b instanceof Uint8Array ? b : new Uint8Array(b.buffer || b), f = new Float32Array(u8.byteLength >> 2);
    new Uint8Array(f.buffer).set(u8.subarray(0, f.length * 4)); n.port.postMessage(f, [f.buffer]);
  }catch(e){}
});
if(window.api && api.onCapState) api.onCapState(m => {
  if(!m || m.state !== 'dead' || !pcmNode) return;
  const e = liveCaps.desk; if(!e || !e.stream || !e.stream.__native) return;
  dropLiveCap('desk'); Object.keys(liveR).forEach(id => { if(liveR[id].key === 'desk') teardownLive(id); });
  cur().items.forEach(i => { if(i.type === 'deskaudio') liveFail.add(i.id); });
  toast('❌ ' + t('apxDead') + (m.error ? ' (' + String(m.error).slice(0, 90) + ')' : ''), 8000); renderMixerSoon();
});
async function openDeskNative(){
  const m = getMixer();
  if(!pcmReady.has(m.ctx)){ await m.ctx.audioWorklet.addModule('pcmworklet.js'); pcmReady.add(m.ctx); }
  const node = new AudioWorkletNode(m.ctx, 'se-pcm', { numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[2] });
  const dst = m.ctx.createMediaStreamDestination(); node.connect(dst); pcmNode = node;
  let r = null; try{ r = await api.capStart({ hidden:apxList.slice(), gains:Object.assign({}, apg) }); }catch(e){ r = { ok:false, error:String(e && e.message || e) }; }
  if(!r || !r.ok){ try{ node.disconnect(); }catch(e){} if(pcmNode === node) pcmNode = null; throw new Error((r && /windows only/i.test(r.error || '')) ? t('dkAppsWin') : t('apxFail') + (r && r.error ? ' — ' + String(r.error).slice(0, 90) : '')); }
  const st = dst.stream; st.__native = { node, dst }; return st;
}
const deskIsNative = () => !!(liveCaps.desk && liveCaps.desk.stream && liveCaps.desk.stream.__native);
function restartDesk(){
  if(!liveCaps.desk && !Object.keys(liveR).some(id => liveR[id].key === 'desk')) return;
  dropLiveCap('desk'); Object.keys(liveR).forEach(id => { if(liveR[id].key === 'desk') teardownLive(id); });
  cur().items.forEach(i => { if(i.type === 'deskaudio') liveFail.delete(i.id); });
  syncLive();
}
function apxToggle(k){
  apxList = apxHas(k) ? apxList.filter(x => x !== k) : apxList.concat(k); apxSave();
  apxApply(); renderMixerSoon();
}
function apxClear(){ apxList = []; apg = {}; apxSave(); apgSave(); apxApply(); renderMixerSoon(); }
async function openLive(it){
  if(it.type === 'mic'){
    const a = { echoCancellation:!!it.echo, noiseSuppression:!!it.noise, autoGainControl:!!it.agc };
    if(it.deviceId) a.deviceId = { exact:it.deviceId };
    try{ return await navigator.mediaDevices.getUserMedia({ audio:a, video:false }); }
    catch(e){ if(!it.deviceId) throw e; delete a.deviceId; return await navigator.mediaDevices.getUserMedia({ audio:a, video:false }); } // الجهاز المحدد غير متوفر: الافتراضي
  }
  if(it.type === 'deskaudio'){
    if(apNeedNative()) return await openDeskNative();   // v4.3: لكل تطبيق (بدون التطبيقات المخفية). لا نرجع لالتقاط كل الصوت عند الفشل حتى لا يتسرب صوت مخفي للبث
    let st = null;
    try{ st = await navigator.mediaDevices.getDisplayMedia({ video:true, audio:{ suppressLocalAudioPlayback:true } }); }catch(e){ st = null; }
    if(!st || !st.getAudioTracks().length){
      if(st) st.getTracks().forEach(x => x.stop());
      st = await navigator.mediaDevices.getUserMedia({ audio:{ mandatory:{ chromeMediaSource:'desktop' } }, video:{ mandatory:{ chromeMediaSource:'desktop' } } });
    }
    dropVideoTracks(st); if(!st.getAudioTracks().length) throw new Error('no audio track'); return st;
  }
  const r = await api.siteOpen({ url:it.url }); if(!r || !r.ok) throw new Error((r && r.error) || 'site');
  const c = { chromeMediaSource:'tab', chromeMediaSourceId:r.mediaId };
  const st = await navigator.mediaDevices.getUserMedia({ audio:{ mandatory:c }, video:{ mandatory:c } });
  dropVideoTracks(st); if(!st.getAudioTracks().length) throw new Error('no audio track'); return st;
}
function dropLiveCap(key){
  const e = liveCaps[key]; if(!e) return; delete liveCaps[key];
  if(e.stream) e.stream.getTracks().forEach(x => x.stop());
  if(e.stream && e.stream.__native){ try{ e.stream.__native.node.disconnect(); }catch(err){} if(pcmNode === e.stream.__native.node) pcmNode = null; try{ api.capStop(); }catch(err){} }
  if(e.src) try{ e.src.disconnect(); }catch(err){}
  if(key.startsWith('site:')){ try{ api.siteMute({ url:key.slice(5), muted:false }); }catch(err){} } // بدون التقاط: النافذة تشتغل بصوتها الطبيعي
}
function ensureLiveCap(key, it){
  if(liveCaps[key]) return liveCaps[key].p;
  const e = { stream:null, src:null, p:null }; liveCaps[key] = e;
  e.p = (async () => {
    try{
      const st = await openLive(it);
      if(liveCaps[key] !== e){ st.getTracks().forEach(x => x.stop()); return null; }
      e.stream = st; e.src = getMixer().ctx.createMediaStreamSource(st);
      st.getAudioTracks().forEach(tr => tr.addEventListener('ended', () => { if(liveCaps[key] === e){ dropLiveCap(key); Object.keys(liveR).forEach(id => { if(liveR[id].key === key) teardownLive(id); }); renderMixerSoon(); } }));
      return e;
    }catch(err){ if(liveCaps[key] === e) delete liveCaps[key]; throw err; }
  })();
  return e.p;
}
function teardownLive(id){
  const r = liveR[id]; if(!r) return; delete liveR[id];
  try{ r.g.disconnect(); r.an.disconnect(); r.mg.disconnect(); r.tan.disconnect(); }catch(e){}
}
async function loadMics(){
  try{ const d = await navigator.mediaDevices.enumerateDevices(); micDevices = d.filter(x => x.kind === 'audioinput' && x.deviceId !== 'default' && x.deviceId !== 'communications'); }catch(e){}
  const it = selItem(); if(it && it.type === 'mic' && $('drawer').classList.contains('open') && !document.activeElement.matches('#tabProps input,#tabProps select')) renderProps();
}
if(navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', loadMics);
let _sl = false, _slAgain = false;
async function syncLive(){
  if(_sl){ _slAgain = true; return; } _sl = true;
  try{ do{ _slAgain = false; await syncLiveOnce(); }while(_slAgain); } finally { _sl = false; }
}
async function syncLiveOnce(){
  const sc = cur(), want = new Map();
  sc.items.forEach(it => { if(LIVE.has(it.type) && (it.visible || (testing[it.id] && it.type !== 'deskaudio'))) want.set(it.id, it); });
  Object.keys(testing).forEach(id => { if(!sc.items.some(x => x.id === id)){ delete testing[id]; delete testHit[id]; } });
  for(const id of Object.keys(liveR)){ const it = want.get(id); if(!it || liveR[id].key !== liveKey(it)) teardownLive(id); }
  for(const [id, it] of want){
    if(liveR[id] || liveFail.has(id)) continue;
    const key = liveKey(it);
    try{
      const m = getMixer(); if(m.ctx.state === 'suspended') m.ctx.resume();
      const cap = await ensureLiveCap(key, it); if(!cap) continue;
      const still = cur().items.find(x => x.id === id); if(!still || !(still.visible || testing[id]) || liveKey(still) !== key) continue;
      const g = m.ctx.createGain(), an = m.ctx.createAnalyser(), mg = m.ctx.createGain(), tan = m.ctx.createAnalyser(); an.fftSize = 512; tan.fftSize = 512; mg.gain.value = 0; g.gain.value = 0;
      cap.src.connect(g); g.connect(m.live); g.connect(an);
      cap.src.connect(mg); mg.connect(tan);   // مسار التجربة: ولا يوصَّل بالسماعات إلا أثناء التجربة (applyTestRoute)
      liveR[id] = { g, an, mg, tan, key, tMode:'' }; applyVol(it); applyTestRoute(id);
      if(it.type === 'siteaudio'){ try{ api.siteMute({ url:it.url, muted:routeApps }); }catch(e){} } // نكتم النافذة محلياً لأن صوتها يرجع من الخلاط
      if(it.type === 'mic') loadMics();
    }catch(err){
      liveFail.add(id); delete testing[id];
      toast('❌ ' + t('liveFail') + ' — ' + (it.name || t(it.type)) + (err && err.message ? ' (' + err.message + ')' : ''), 6000);
      renderProps();
    }
  }
  const used = new Set(Object.values(liveR).map(r => r.key));
  Object.keys(liveCaps).forEach(k => { if(!used.has(k)) dropLiveCap(k); });
  for(const id of Object.keys(liveR)){ const it = sc.items.find(x => x.id === id); applyTestRoute(id); if(it) applyVol(it); }
  renderMixerSoon();
}
/* ---- نظام التجربة (v3.0): زر واحد «تجربة الصوت» لكل مصدر ----
   تسمع المصدر عندك بنفس المستوى الذي سيصل به للمشاهدين (بعد محدِّد الذروة). التجربة محلية 100%: لا يصل منها شيء للبث الحقيقي
   (مسار منفصل، ومسار البث الحقيقي يُصفَّر للمصادر الملفية أثناء التجربة).
   تتوقف التجربة تلقائياً عند: إغلاق نافذة الصوت، تغيير المشهد، فتح الإعدادات، تجربة مصدر ثاني، أو بعد 60 ثانية. */
const testTimers = {};
function applyTestRoute(id){
  const r = liveR[id]; if(!r || !mixer) return;
  const it = cur().items.find(x => x.id === id), mode = it && canRouteTest(it) ? (testing[id] || '') : '';
  if(mode === (r.tMode || '')) return; r.tMode = mode;
  try{ r.mg.gain.cancelScheduledValues(0); r.mg.gain.value = mode && it ? testGainOf(it) : 0; }catch(e){}
  try{ if(mode) r.mg.connect(mixer.mon); else r.mg.disconnect(mixer.mon); }catch(e){}
}
function endTest(id){
  clearTimeout(testTimers[id]); delete testTimers[id]; delete testing[id]; delete testHit[id]; delete trial[id];
  if(deskClip && deskClip.id === id) stopDeskClip();
  applyTestRoute(id);
  const it = cur().items.find(x => x.id === id); if(it) applyVol(it);
}
function afterTestChange(){ syncLive(); reconcile(); renderMixer(); refreshTestUI(); refreshGear(); }
function stopAllTests(quiet){
  const ids = new Set(Object.keys(testing).concat(Object.keys(trial))); if(deskClip) ids.add(deskClip.id);
  if(!ids.size) return;
  ids.forEach(endTest);
  if(!quiet) afterTestChange();
}
function armTest(id){
  clearTimeout(testTimers[id]);
  testTimers[id] = setTimeout(() => { if(testMode(id) || (deskClip && deskClip.id === id)){ endTest(id); afterTestChange(); toast(t('testAutoStop'), 3500); } }, 60000);
}
/* ---- تجربة صوت سطح المكتب: مقطع تجريبي. لا يصل للبث الحقيقي أبداً، وممنوعة أثناء البث حتى لا يلتقطها صوت سطح المكتب ---- */
let deskClip = null, clipBuf = null;
function makeClipBuffer(ctx){
  const sr = ctx.sampleRate, n = Math.floor(sr * 3.2), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), TP = Math.PI * 2;
  [[0, 523.25], [0.4, 659.25], [0.8, 783.99], [1.2, 1046.5], [1.6, 783.99], [2.0, 659.25], [2.4, 523.25]].forEach(([t0, f]) => {
    const i0 = Math.floor(t0 * sr), len = Math.floor(0.55 * sr);
    for(let i = 0; i < len && i0 + i < n; i++){ const tt = i / sr, env = Math.exp(-tt * 5.5) * Math.min(1, tt * 200); d[i0 + i] += env * (Math.sin(TP * f * tt) * 0.6 + Math.sin(TP * f * 2 * tt) * 0.18); }
  });
  for(let k = 0; k < 4; k++){ const i0 = Math.floor(k * 0.8 * sr), len = Math.floor(0.25 * sr); for(let i = 0; i < len && i0 + i < n; i++){ const tt = i / sr; d[i0 + i] += Math.exp(-tt * 14) * Math.sin(TP * (110 - 60 * tt) * tt) * 0.5; } }
  let pk = 0; for(let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); if(pk > 0) for(let i = 0; i < n; i++) d[i] *= 0.8 / pk;
  return buf;
}
function startDeskClip(it, mode){
  const m = getMixer(); if(m.ctx.state === 'suspended') m.ctx.resume();
  if(!clipBuf || clipBuf.ctx !== m.ctx) clipBuf = { ctx:m.ctx, buf:makeClipBuffer(m.ctx) };
  const src = m.ctx.createBufferSource(), pre = m.ctx.createGain(), vis = m.ctx.createGain(), cs = m.ctx.createGain(), an = m.ctx.createAnalyser(); an.fftSize = 512;
  src.buffer = clipBuf.buf; src.loop = true; pre.gain.value = 0.7; vis.gain.value = 0; cs.gain.value = 0;
  src.connect(pre); pre.connect(vis); vis.connect(m.mon);   // تسمعه عندك بنفس مستواه في البث
  vis.connect(cs); cs.connect(an);                          // المؤشر (مسار قياس فقط)
  src.start(); deskClip = { id:it.id, mode, src, pre, vis, cs, an }; applyVol(it);
}
function stopDeskClip(){
  const c = deskClip; deskClip = null; if(!c) return;
  try{ c.src.stop(); }catch(e){} try{ c.src.disconnect(); c.pre.disconnect(); c.vis.disconnect(); c.cs.disconnect(); }catch(e){}
}
function toggleTest(it, mode){
  mode = 'stream';
  const same = testMode(it.id) === mode, media = it.type === 'audio' || it.type === 'video';
  if(!same){
    if(media && wantPlay(it, cur(), true)){ toast(t('tryBusy'), 3500); return; }
    if(isDesk(it) && (live || busy)){ toast(t('deskTestLive'), 4500); return; }
    if(!isDesk(it) && live && cur().items.some(x => isDesk(x) && x.visible)){ toast(t('testLiveDesk'), 5500); return; }
  }
  stopAllTests(true);      // تجربة واحدة بنفس الوقت (تجنّب الصدى بين المصادر)
  if(same){ afterTestChange(); return; }
  if(media){ trial[it.id] = mode; applyVol(it); }
  else if(isDesk(it)){ testing[it.id] = mode; startDeskClip(it, mode); }
  else { testing[it.id] = mode; delete testHit[it.id]; liveFail.delete(it.id); applyTestRoute(it.id); applyVol(it); }
  armTest(it.id); afterTestChange();
}
function testText(id){
  const mode = testMode(id); if(!mode) return '';
  const it = cur().items.find(x => x.id === id); let w = '';
  if(it){
    if(it.muted) w = t('testMutedStr');
    else if(it.type === 'siteaudio' && !routeApps) w = t('testNoSite');
  }
  return t('testingStr') + (w ? ' · ' + w : '') + (testHit[id] && !w ? ' · ✓ ' + t('testHeard') : '');
}
const noteKeyOf = it => isDesk(it) ? 'testDeskNoteStr' : it.type === 'mic' ? 'testStrNoteMic' : 'testStrNote';
/* لوحة التجربة: زر «تجربة الصوت» + حكم المستوى + مؤشر كبير بالديسيبل + حالة ونصيحة. تُستعمل في الخصائص ونافذة إعدادات الصوت */
function testCard(it){
  const mode = testMode(it.id), on = !!mode, media = it.type === 'audio' || it.type === 'video', busyNow = media && !mode && wantPlay(it, cur(), true);
  const note = busyNow ? t('tryBusy') : (on ? t(noteKeyOf(it)) : t('testHowStr'));
  return `<div class="tcard ${on ? 'on' : ''}" data-tp="${it.id}" data-mm="stream"><div class="tc-row"><button class="sbtn tb stream ${on ? 'on' : ''}" data-a="test" data-act="test" data-tm="stream" ${busyNow ? 'disabled' : ''}>${ic(on ? 'stop' : 'play', 15)}<span>${t(on ? 'testStop' : 'testStr')}</span></button><span class="mb-vd" data-vdt="${it.id}" data-mm="stream"></span><span class="sp"></span><output class="db" data-db="${it.id}stream">−∞ dB</output></div><div class="meter big ${on ? 'stream' : 'idle'}"><i data-mt="${it.id}" data-mm="stream"></i></div>${obsTicks()}<div class="tst" data-tst="${it.id}" data-mm="stream">${on ? esc(testText(it.id)) : ''}</div><div class="vd-adv" data-vda="${it.id}" data-mm="stream"></div><small class="testnote">${esc(note)}</small></div>`;
}
function testPanel(it){ return `<div class="tpanel"><div class="sub tp-h">${t('testTitle')}</div>${testCard(it)}</div>`; }
function refreshTestUI(){
  document.querySelectorAll('.tcard[data-tp]').forEach(p => { const it = cur().items.find(x => x.id === p.dataset.tp); if(it) p.outerHTML = testCard(it); });
}
function pruneSites(){
  const urls = []; S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'siteaudio' && i.url) urls.push(i.url); }));
  try{ api.siteClean(urls); }catch(e){}
}
function normUrl(v){ v = String(v || '').trim(); if(!v) return ''; if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v; try{ const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.toString() : ''; }catch(e){ return ''; } }
if(window.api && api.onSiteClosed) api.onSiteClosed(url => {
  S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'siteaudio' && i.url === url){ dropLiveCap('site:' + url); teardownLive(i.id); liveFail.add(i.id); } }));
  toast(t('siteClosed')); renderMixerSoon(); renderProps();
});

/* ================= Scene actions ================= */
function clearHide(id){ if(hideTimers[id]){ clearTimeout(hideTimers[id]); delete hideTimers[id]; } }
function enterScene(sc){
  sc.items.forEach(i => { if(i.type === 'audio' && !parentOf(i, sc)) playing[i.id] = !!i.auto; });
  syncCaps(); reconcile();
}
function switchScene(id){
  if(id === S.current || !S.scenes.some(s => s.id === id)) return;
  stopAllTests(); const old = cur(); old.items.forEach(i => { playing[i.id] = false; clearHide(i.id); delete testing[i.id]; delete testHit[i.id]; delete trial[i.id]; });
  startTransition(S.scenes.findIndex(x => x.id === id) > S.scenes.indexOf(old) ? 1 : -1);
  S.current = id; sel = null; enterScene(cur()); renderAll(); persist();
}
function createScene(name){
  const sc = mkScene(name), prev = cur();
  // v7.7: المشهد الجديد يبدأ بدون أي عنصر (لا صوت سطح المكتب ولا تطبيقات منسوخة). نحتفظ فقط بإعدادات المايك الأساسي لأنه موجود دائماً في خلاط كل مشهد
  if(prev){ const pm = prev.items.find(i => i.type === 'mic' && i.builtin) || prev.items.find(i => i.type === 'mic'); if(pm){ const c = mkItem('mic', JSON.parse(JSON.stringify(pm))); c.id = uid(); c.builtin = true; sc.items.push(c); } }
  ensureMic(sc); S.scenes.push(sc); switchScene(sc.id); persist();
}
function dupScene(){
  const src = cur(), sc = JSON.parse(JSON.stringify(src)), map = {}; sc.id = uid(); sc.name = `${src.name} (${t('copyOf')})`;
  sc.items.forEach(i => { const n = uid(); map[i.id] = n; i.id = n; });
  sc.items.forEach(i => { if(i.link) i.link = map[i.link] || null; });
  S.scenes.splice(S.scenes.indexOf(src) + 1, 0, sc); switchScene(sc.id); persist();
}
function delScene(){
  if(S.scenes.length < 2){ toast(t('lastScene')); return; }
  const sc = cur();
  dlg({ title:t('delScene'), body:`<p class="note" style="font-size:14px">${esc(t('confirmDelScene', { n:sc.name }))}</p>`,
    actions:[{ label:t('cancel') }, { label:t('del'), kind:'danger', cb:() => {
      const i = S.scenes.indexOf(sc); sc.items.forEach(it => { stopCap(it.id); dropMedia(it); clearHide(it.id); });
      S.scenes.splice(i, 1); S.current = S.scenes[Math.min(i, S.scenes.length - 1)].id; sel = null;
      enterScene(cur()); renderAll(); persist(); gcAssets(); pruneSites();
    } }] });
}
function moveScene(d){ const a = S.scenes, i = a.indexOf(cur()), j = i + d; if(j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; renderScenes(); persist(); }
function askName(title, val, okLabel, cb, label){
  dlg({ title, body:`<label class="lbl">${t(label || 'sceneName')}</label><input type="text" id="dlgIn" maxlength="40" value="${esc(val)}" spellcheck="false">`,
    actions:[{ label:t('cancel') }, { label:okLabel, kind:'primary', cb:() => { const v = $('dlgIn').value.trim(); if(!v){ $('dlgIn').focus(); return false; } cb(v); } }],
    onOpen:() => { const i = $('dlgIn'); i.focus(); i.select(); i.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('dlgA').querySelector('.primary').click(); } }; } });
}

/* ---- sources ---- */
function addItem(type, o){
  const it = mkItem(type, o); it.name = it.name || `${t(type)} ${cur().items.filter(x => x.type === type).length + 1}`;
  if(!noVisual(it) && !('x' in (o || {}))){ it.x = Math.round((CW - it.w) / 2); it.y = Math.round((CH - it.h) / 2); }
  cur().items.push(it); sel = it.id;
  if(type === 'audio') playing[it.id] = true;
  syncCaps(); reconcile(); renderSources(); renderProps(); renderMixer(); updateSel(); persist();
  return it;
}
function removeItem(id){
  const sc = cur(), i = sc.items.findIndex(x => x.id === id); if(i < 0) return;
  const it = sc.items[i]; if(it.builtin) return; stopCap(id); clearHide(id); dropMedia(it);
  sc.items.forEach(x => { if(x.link === id){ x.link = null; playing[x.id] = false; } });
  sc.items.splice(i, 1); if(sel === id) sel = null; endTest(id); liveFail.delete(id);
  syncLive(); pruneSites(); reconcile(); renderSources(); renderProps(); renderMixer(); updateSel(); persist(); gcAssets();
}
function moveLayer(id, d){
  const a = cur().items, i = a.findIndex(x => x.id === id); if(i < 0) return;
  let j = i + d; while(j >= 0 && j < a.length && noVisual(a[j])) j += d;
  if(j < 0 || j >= a.length) return;
  const [x] = a.splice(i, 1); a.splice(j, 0, x); renderSources(); persist();
}
function moveLayerEdge(id, front){
  const a = cur().items, i = a.findIndex(x => x.id === id); if(i < 0) return;
  const [x] = a.splice(i, 1); if(front) a.push(x); else a.unshift(x); renderSources(); persist();
}
function dupItem(id){
  const sc = cur(), src = sc.items.find(x => x.id === id); if(!src) return;
  const c = mkItem(src.type, JSON.parse(JSON.stringify(src))); c.id = uid(); c.name = `${src.name} (${t('copyOf')})`;
  if(!noVisual(c)){ c.x = clamp(c.x + 30, 0, CW - 40); c.y = clamp(c.y + 30, 0, CH - 40); }
  sc.items.splice(sc.items.indexOf(src) + 1, 0, c); sel = c.id; playing[c.id] = false;
  syncCaps(); reconcile(); renderSources(); renderProps(); renderMixer(); updateSel(); persist();
}
function renameItem(id){
  const it = cur().items.find(x => x.id === id); if(!it) return;
  askName(t('renameSource'), it.name, t('save'), v => { it.name = v; renderSources(); renderMixerSoon(); renderProps(); persist(); }, 'sourceName');
}
function confirmRemoveItem(id){
  const it = cur().items.find(x => x.id === id); if(!it) return;
  dlg({ title:t('delSource'), body:`<p class="note" style="font-size:14px">${esc(t('confirmDelItem', { n:it.name }))}</p>`,
    actions:[{ label:t('cancel') }, { label:t('del'), kind:'danger', cb:() => removeItem(id) }] });
}
function select(id){
  if(sel === id) return; sel = id;
  document.querySelectorAll('#srcList .src').forEach(r => r.classList.toggle('on', r.dataset.id === id)); // بدون إعادة رسم عشان الدبل-كليك يشتغل
  renderProps(); updateSel();
}
function setVisible(it, v){
  it.visible = !!v; clearHide(it.id); capFailed.delete(it.id);
  if(it.visible && it.dur > 0) hideTimers[it.id] = setTimeout(() => { delete hideTimers[it.id]; setVisible(it, false); }, it.dur * 1000);
  syncCaps(); reconcile(); renderSources(); renderMixer(); persist();
}
function linkTo(a, pid){
  const sc = cur(), p = pid ? sc.items.find(x => x.id === pid && x.type !== 'audio') : null;
  a.link = p ? p.id : null; playing[a.id] = false;
  if(p){ if(p.visible) setVisible(p, false); toast(t('linkedToast'), 4800); } else if(pid === null) toast(t('unlinkedToast'));
  if(p) ensureMedia(a).catch(() => {});   // تجهيز الصوت فوراً ليصدر مع الصورة بدون تأخير
  reconcile(); renderSources(); renderMixer(); renderProps(); persist();
}
function fitItem(it){
  if(RATIO.has(it.type)){ const k = Math.min(CW / it.w, CH / it.h); it.w = Math.round(it.w * k); it.h = Math.round(it.h * k); }
  else { it.w = CW; it.h = CH; }
  it.x = Math.round((CW - it.w) / 2); it.y = Math.round((CH - it.h) / 2);
}

/* ================= Rendering UI ================= */
function renderScenes(){
  if(cur()) $('pvScene').textContent = cur().name;
  $('sceneList').innerHTML = S.scenes.map((sc, i) => `<div class="scene ${sc.id === S.current ? 'on' : ''}" data-id="${sc.id}"><span class="thumb" style="background:linear-gradient(135deg,${esc(sc.bg[0])},${esc(sc.bg[1])})"></span><span class="nm">${esc(sc.name)}</span>${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}</div>`).join('');
}
function srcRow(it, nested){
  const sc = cur(), kids = !nested && childrenOf(it, sc).length > 0, audio = it.type === 'audio', nv = noVisual(it);
  return `<div class="src ${it.id === sel ? 'on' : ''} ${it.visible ? '' : 'off'} ${nested ? 'nested' : ''} ${audio ? 'is-audio' : ''}" data-id="${it.id}">
    ${nested ? `<span class="lnk">${ic('link', 13)}</span>` : ''}<span class="ico">${ic(ICON_OF[it.type], 16)}</span><span class="nm">${esc(it.name)}</span>
    ${kids ? `<button class="icon-btn trig ${it.visible ? 'on' : ''}" data-a="vis" title="${t(it.visible ? 'hideAndStop' : 'showWithSound')}">${ic(it.visible ? 'stop' : 'play', 13)}</button>` : ''}
    <button class="icon-btn" data-a="vis" title="${t(it.visible ? 'hide' : 'show')}">${ic(it.visible ? 'eye' : 'eyeoff')}</button>
    ${nv ? '' : `<button class="icon-btn ${it.locked ? 'on' : ''}" data-a="lock" title="${t(it.locked ? 'unlock' : 'lock')}">${ic(it.locked ? 'lock' : 'unlock')}</button>`}</div>`;
}
function renderSources(){
  const sc = cur(), rows = [];
  sc.items.slice().reverse().forEach(it => {
    if(it.builtin) return;   // المايك الأساسي يظهر في الخلاط فقط
    if(it.type === 'audio' && parentOf(it, sc)) return;
    rows.push(srcRow(it, false));
    if(it.type !== 'audio') childrenOf(it, sc).forEach(k => rows.push(srcRow(k, true)));
  });
  $('srcList').innerHTML = rows.length ? rows.join('') : `<div class="empty">${esc(t('noItems'))}</div>`;
}
const num = (k, l, v) => `<label class="f"><span>${t(l)}</span><input type="number" data-k="${k}" value="${Math.round(v)}"></label>`;
const rng = (k, l, v, a, b) => `<label class="f full"><span>${t(l)}</span><div class="rg"><input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}"><output>${Math.round(v)}</output></div></label>`;
const col = (k, l, v) => `<label class="f"><span>${t(l)}</span><input type="color" data-k="${k}" value="${esc(v)}"></label>`;
const selOpt = (k, l, v, o, raw) => `<label class="f"><span>${t(l)}</span><select data-k="${k}">${o.map(([a, b]) => `<option value="${esc(a)}" ${String(v) === String(a) ? 'selected' : ''}>${raw ? esc(b) : t(b)}</option>`).join('')}</select></label>`;
const chk = (k, l, v) => `<label class="chk"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}> <span>${t(l)}</span></label>`;
const PRESETS = [['#0a0305','#4a0814'],['#1a0a0c','#b03a48'],['#1d0a0d','#b3242f'],['#0b1020','#1b3a8a'],['#0d0a1f','#4b1d8f'],['#06140d','#0f5a30'],['#101114','#2a2d35'],['#ff512f','#dd2476']];
const FONTS = ['Segoe UI', 'Arial', 'Tahoma', 'Verdana', 'Impact', 'Georgia', 'Times New Roman', 'Courier New', 'Consolas'];
function renderProps(){
  const it = selItem(), sc = cur(), el = $('tabProps');
  $('drawerTitle').textContent = it ? (it.name || t(it.type)) : t('sceneProps');
  if(!it){
    el.innerHTML = `<div class="sub">${t('sceneProps')}</div>
      <label class="f"><span>${t('name')}</span><input type="text" data-s="name" value="${esc(sc.name)}"></label>
      <div class="sub">${t('background')}</div>
      <div class="grid2"><label class="f"><span>${t('color1')}</span><input type="color" data-s="bg0" value="${esc(sc.bg[0])}"></label><label class="f"><span>${t('color2')}</span><input type="color" data-s="bg1" value="${esc(sc.bg[1])}"></label></div>
      <div class="sub">${t('presets')}</div>
      <div class="presets">${PRESETS.map((p, i) => `<button data-preset="${i}" style="background:linear-gradient(135deg,${p[0]},${p[1]})"></button>`).join('')}</div>
      <div class="btn-row"><button class="sbtn" data-act="dupScene">${ic('copy')}${t('dupScene')}</button><button class="sbtn danger" data-act="delScene">${ic('trash')}${t('del')}</button></div>`;
    return;
  }
  let h = `<div class="sub">${t('itemOpts')}</div><label class="f"><span>${t('name')}</span><input type="text" data-k="name" value="${esc(it.name)}"></label>`;
  if(it.type === 'text') h += `<label class="f full" style="margin-top:8px"><span>${t('content')}</span><textarea data-k="text" rows="3">${esc(it.text)}</textarea></label>
    <div class="grid2" style="margin-top:8px">${selOpt('family', 'font', it.family, FONTS.map(f => [f, f]), true)}${num('size', 'size', it.size)}${selOpt('weight', 'weight', it.weight, [[400, 'regular'], [600, 'semibold'], [800, 'bold']])}${selOpt('align', 'align', it.align, [['left', 'left'], ['center', 'center'], ['right', 'right']])}${col('color', 'color', it.color)}${num('stroke', 'stroke', it.stroke)}${col('strokeColor', 'strokeColor', it.strokeColor)}</div>
    ${chk('glow', 'glow', it.glow)}<div class="grid2" style="margin-top:8px">${col('glowColor', 'glowColor', it.glowColor)}</div>`;
  if(it.type === 'chat'){
    const tr = window.SEChatSrc ? SEChatSrc.channel() : '';
    h += `<label class="f full" style="margin-top:8px"><span>${t('chatUrl')}</span><input type="text" data-k="url" dir="ltr" spellcheck="false" placeholder="https://kick.com/username" value="${esc(it.url || '')}"></label>
    <div class="grid2" style="margin-top:8px">${num('size', 'chatSize', it.size)}${num('life', 'chatLife', it.life)}${num('bgAlpha', 'chatBg', it.bgAlpha)}${col('color', 'chatTextColor', it.color)}${col('bg', 'chatBgColor', it.bg || '#000000')}</div>${chk('showName', 'chatShowName', it.showName !== false)}
    <div class="note">${t('chatNote')}</div>${it.chan && tr && it.chan !== tr ? `<div class="note" style="color:#ffd166">${t('chatWrong', { a:it.chan, b:tr })}</div>` : ''}`;
  }
  if(it.type === 'rect') h += `<div class="grid2" style="margin-top:8px">${col('fill', 'fill', it.fill)}${num('radius', 'radius', it.radius)}</div>`;
  if(['image', 'video', 'screen', 'window'].includes(it.type)) h += `<div class="grid2" style="margin-top:8px">${selOpt('fit', 'fit', it.fit, [['contain', 'contain'], ['cover', 'cover'], ['stretch', 'stretch']])}</div>`;
  if(it.type === 'cam'){
    const opts = [['', t('camDefault')]].concat(camDevices.map(d => [d.deviceId, d.label || t('cam')]));
    if(it.deviceId && !opts.some(o => o[0] === it.deviceId)) opts.push([it.deviceId, it.deviceName || it.deviceId]);
    h += `<div class="grid2" style="margin-top:8px">${selOpt('deviceId', 'camDevice', it.deviceId || '', opts, true).replace('<label class="f">', '<label class="f full">')}${selOpt('fit', 'fit', it.fit, [['cover', 'cover'], ['contain', 'contain'], ['stretch', 'stretch']])}${selOpt('shape', 'camShape', it.shape || 'rect', [['rect', 'shapeRect'], ['round', 'shapeRound'], ['circle', 'shapeCircle']])}</div>${chk('mirror', 'mirror', it.mirror)}${chk('keep', 'keepRatio', it.keep !== false)}<div class="btn-row" style="margin-top:10px"><button class="sbtn" data-act="changeSrc">${ic('camera')}${t('camCheckBtn')}</button></div><div class="note">${t('camNote')}</div>`;
  }
  if(it.type === 'screen' || it.type === 'window') h += `<div class="btn-row" style="margin-top:10px"><button class="sbtn" data-act="changeSrc">${ic(ICON_OF[it.type])}${t('changeSource')}</button></div>`;
  if(it.type === 'video' || it.type === 'audio'){
    h += `<div class="sub">${t('soundOpts')}</div><div class="grid2">${rng('vol', 'volume', it.vol, 0, sMax)}</div>${chk('loop', 'loop', it.loop)}${testPanel(it)}`;
    if(it.type === 'video') h += chk('hideEnd', 'hideEnd', it.hideEnd);
  }
  if(it.type === 'audio') h += chk('auto', 'auto', it.auto);
  if(LIVE.has(it.type)){
    h += `<div class="sub">${t('liveOpts')}</div>`;
    if(it.type === 'mic'){
      const opts = [['', t('defaultMic')]].concat(micDevices.map(d => [d.deviceId, d.label || 'Microphone']));
      if(it.deviceId && !opts.some(o => o[0] === it.deviceId)) opts.push([it.deviceId, it.deviceName || it.deviceId]);
      h += `<div class="grid2">${selOpt('deviceId', 'micDevice', it.deviceId || '', opts, true).replace('<label class="f">', '<label class="f full">')}</div>${chk('echo', 'micEcho', it.echo)}${chk('noise', 'micNoise', it.noise)}${chk('agc', 'micAgc', it.agc)}<div class="note">${t('micNote')}</div>`;
    } else if(it.type === 'deskaudio'){
      h += `<div class="note">${t('deskNote')}</div>`;
    } else {
      h += `<label class="f full"><span>${t('siteUrl')}</span><input type="url" class="ltr" data-k="url" value="${esc(it.url)}" placeholder="https://..." spellcheck="false"></label><div class="btn-row" style="margin-top:8px"><button class="sbtn" data-act="openSite">${ic('globe')}${t('openSite')}</button></div><div class="note">${t('siteNote')}</div>`;
    }
    h += `<div class="grid2" style="margin-top:10px">${rng('vol', 'volume', it.vol, 0, sMax)}</div>${testPanel(it)}`;
  }
  if(!noVisual(it)){
    h += `<div class="sub">${t('layout')}</div><div class="grid2">${num('x', 'posX', it.x)}${num('y', 'posY', it.y)}${num('w', 'w', it.w)}${num('h', 'h', it.h)}${rng('opacity', 'opacity', it.opacity, 0, 100)}</div>
      <div class="btn-row"><button class="sbtn" data-act="fitScr">${ic('maximize')}${t('fitScreen')}</button><button class="sbtn" data-act="centerIt">${ic('center')}${t('centerIt')}</button></div>
      <div class="sub">${t('timing')}</div><div class="grid2">${num('dur', 'autoHide', it.dur || 0).replace('<label class="f">', '<label class="f full">')}</div>
      <div class="sub">${t('layer')}</div><div class="btn-row" style="margin-top:0"><button class="sbtn" data-act="fwd">${ic('up')}${t('forward')}</button><button class="sbtn" data-act="bwd">${ic('down')}${t('back')}</button></div>`;
  }
  h += `<div class="btn-row"><button class="sbtn danger" data-act="delItem">${ic('trash')}${t('del')}</button></div>`;
  el.innerHTML = h;
}
function syncGeom(){ const it = selItem(); if(!it) return; ['x', 'y', 'w', 'h'].forEach(k => { const e = $('tabProps').querySelector(`[data-k="${k}"]`); if(e && document.activeElement !== e) e.value = Math.round(it[k]); }); }

/* ---- mixer (v3.0): لكل مصدر شريط صوت واحد + زر كتم عن البث + مؤشر + حكم المستوى + زر إعدادات ---- */
let _rm; const renderMixerSoon = () => { clearTimeout(_rm); _rm = setTimeout(renderMixer, 40); };
Object.assign(I18N.ar, { muteStr:'كتم الصوت عن البث', unmuteStr:'تشغيل الصوت في البث', stateLive:'البث شغال', stateOff:'البث مطفي',
  streamBar:'الصوت', streamBarFull:'مستوى الصوت في البث', testStr:'تجربة الصوت', testTitle:'تجربة الصوت',
  testHowStr:'اضغط «تجربة الصوت» لتسمع المصدر كما سيسمعه المشاهدون. التجربة عندك فقط ولا يصل شيء للبث الحقيقي.',
  testStrNote:'تسمع المصدر بنفس مستواه في البث (بعد محدِّد الذروة الذي يمنع التشويش). التجربة محلية: لا يُرسل شيء للبث الحقيقي.',
  testStrNoteMic:'تسمع صوتك كما سيسمعه المشاهدون. لا يُرسل شيء للبث الحقيقي. الأفضل سماعات رأس لتفادي الصدى.',
  testDeskNoteStr:'مقطع تجريبي بنفس مستوى البث: تسمع كم سيكون عالياً عند المشاهدين. لا يصل للبث الحقيقي، وغير متاح أثناء البث.',
  testingStr:'التجربة شغالة · المؤشر = مستوى الصوت في البث', streamNote:'هذا المستوى هو الذي يصل للمشاهدين.',
  deskNote:'يلتقط كل صوت الجهاز ويوصله للمشاهدين، ومستواه يتحكم به شريط «الصوت». لخفض أو كتم أي تطبيق عن البث (قوقل كروم بيوتيوب، ديسكورد...) اضغط السهم ثم استخدم المنزلق أو أيقونة البث بجانب التطبيق. ملاحظة: الصوت المدمج أو الفيديو الذي تسمعه من التطبيق قد يلتقطه صوت سطح المكتب أيضاً؛ لو سمعه المشاهدون مرتين اكتم صوت سطح المكتب أو أوقفه.',
  attachSoundNote:'اختر ملف صوت: يُربط بالعنصر ويظهر في الخلاط. اضغط ▶ بجانبه ليظهر العنصر ويشتغل الصوت، وتتحكم بمستواه من الخلاط.',
  vdMuted:'مكتوم', vdNone:'لا صوت', vdLow:'واطي', vdGood:'ممتاز', vdHigh:'عالي', vdClip:'تشويش',
  vdAdvLow:'الصوت واطي: ارفع شريط «{b}» حتى تصل الذروة للمنطقة الخضراء.', vdAdvGood:'مستوى ممتاز: الذروة داخل المنطقة الخضراء.', vdAdvHigh:'الصوت عالي: خفّض شريط «{b}» قليلاً.', vdAdvClip:'الصوت يتشوّش: خفّض شريط «{b}» حتى لا يصل المؤشر للأحمر.' });
Object.assign(I18N.en, { muteStr:'Mute on stream', unmuteStr:'Unmute on stream', stateLive:'Live', stateOff:'Offline',
  streamBar:'Volume', streamBarFull:'Stream volume', testStr:'Test sound', testTitle:'Sound test',
  testHowStr:'Press “Test sound” to hear the source as viewers will. It plays only for you and nothing reaches the real stream.',
  testStrNote:'You hear the source at the same level viewers get (after the peak limiter that prevents distortion). Local test: nothing is sent to the real stream.',
  testStrNoteMic:'You hear your voice as viewers will. Nothing is sent to the real stream. Headphones recommended to avoid echo.',
  testDeskNoteStr:'A sample clip at the stream level: hear how loud it will be for viewers. It never reaches the real stream and is unavailable while live.',
  testingStr:'Testing · meter = stream volume', streamNote:'This level is what reaches your viewers.',
  deskNote:'Captures all PC audio and sends it to viewers; the “Volume” bar sets its level. To lower or mute any app on the stream (Google Chrome with YouTube, Discord...), press the arrow and use the slider or the broadcast icon next to the app. Note: built-in audio or video you hear from the app may also be captured by desktop audio; if viewers hear it twice, mute or stop desktop audio.',
  attachSoundNote:'Pick a sound file: it is linked to the item and shows in the mixer. Press ▶ next to it to show the item and play the sound; control its level from the mixer.',
  vdMuted:'Muted', vdNone:'No sound', vdLow:'Low', vdGood:'Great', vdHigh:'High', vdClip:'Distorting',
  vdAdvLow:'Too quiet: raise the “{b}” bar until the peaks reach the green zone.', vdAdvGood:'Great level: peaks stay in the green zone.', vdAdvHigh:'A bit loud: lower the “{b}” bar slightly.', vdAdvClip:'Distorting: lower the “{b}” bar so the meter never hits red.' });
/* v3.1: خلاط على طريقة OBS: مؤشر بتدريج ديسيبل (−60…0) بألوان أخضر/أصفر/أحمر، شريط تحكم (Fader) عليه علامة 0 dB، قراءة ديسيبل، وزر كتم */
const volDb = v => { const g = clamp(+v, 0, sMax) / 100; if(g <= 0) return '−∞ dB'; const d = 20 * Math.log10(g), r = Math.round(d * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1) + ' dB'; };
const obsTicks = () => `<div class="obs-ticks" aria-hidden="true">${[-60, -50, -40, -30, -20, -10, 0].map(d => `<span style="--x:${((d + 60) / 60 * 100).toFixed(2)}%">${d}</span>`).join('')}</div>`;
function mxBar(id, v, muted, full){
  const tip = esc(t(muted ? 'unmuteStr' : 'muteStr'));
  return `<div class="mbar obs ${full ? 'full' : 'mini'} ${muted ? 'muted' : ''}"><div class="mb-c"><div class="meter"><i data-m="${id}"></i></div>${obsTicks()}</div><div class="obs-fader"><div class="fd"><input type="range" data-mv="${id}" min="0" max="${sMax}" value="${Math.round(v)}" style="--p:${(Math.round(v) / sMax * 100).toFixed(1)}%"><i class="fz" style="left:${(10000 / sMax).toFixed(2)}%" title="0 dB"></i></div><output>${volDb(v)}</output><button class="vbtn ${muted ? 'on' : ''}" data-a="mute" type="button" title="${tip}" aria-label="${tip}">${ic(muted ? 'volumeoff' : 'volume', 16)}</button></div></div>`;
}
function renderMixer(){
  const sc = cur(), list = sc.items.filter(i => i.type === 'audio' || i.type === 'video' || LIVE.has(i.type));
  let h = list.map(it => {
    const lv = LIVE.has(it.type), on = lv ? !!liveR[it.id] : wantPlay(it, sc), p = parentOf(it, sc), standalone = it.type === 'audio' && !p;
    const btn = lv ? '' : standalone ? `<button class="icon-btn" data-a="play" title="${t(on ? 'pause' : 'play')}">${ic(on ? 'pause' : 'play', 14)}</button>`
      : `<button class="icon-btn trig" data-a="trig" title="${t((p || it).visible ? 'hideAndStop' : 'showWithSound')}">${ic((p || it).visible ? 'stop' : 'play', 14)}</button>`;
    const isDk = it.type === 'deskaudio', dkOpen = isDk && appsOpenId === it.id;
    const arrow = isDk ? `<button class="icon-btn mx-arrow ${dkOpen ? 'open' : ''}" data-ax="toggle" type="button" aria-expanded="${dkOpen}" title="${esc(t('dkAppsBtn'))}" aria-label="${esc(t('dkAppsBtn'))}">${ic('chev', 15)}</button>` : '';
    const panel = dkOpen ? `<div class="mx-apps" data-apps>${appsInner()}</div>` : '';
    return `<div class="mx obs ${on ? 'playing' : ''} ${it.visible ? '' : 'off'}" data-id="${it.id}"><div class="mx-top"><span class="ico">${ic(ICON_OF[it.type], 15)}</span><span class="nm">${esc(it.name)}</span>${isDk && apxList.length ? `<span class="mx-hid" title="${esc(t('apxChip'))}">${ic('radiooff', 12)}<b>${apxList.length}</b></span>` : ''}${p ? `<span class="lnk" title="${esc(p.name)}">${ic('link', 13)}</span>` : ''}<span class="mb-vd" data-vd="${it.id}"></span><output class="db-live" data-dbs="${it.id}">−∞ dB</output>${btn}${arrow}<button class="icon-btn gear" data-a="gear" title="${t('audioSettings')}">${ic('sliders', 15)}</button></div>${mxBar(it.id, it.vol, it.muted)}${panel}</div>`;
  }).join('');
  if(!list.length) h = `<div class="empty">${esc(t('noAudio'))}</div>`;
  const sy = $('mixList').scrollTop; $('mixList').innerHTML = h; $('mixList').scrollTop = sy;
  const chip = $('mxScene'); if(chip) chip.innerHTML = ic('film', 12) + '<span>' + esc(sc.name) + '</span>';
}
/* ================= v4.2: تطبيقات الجهاز المفتوحة تحت «صوت سطح المكتب» (سهم القائمة) =================
   تظهر كل التطبيقات والمتصفحات اللي تشغّل أو فتحت جلسة صوت (قوقل، ديسكورد، ألعاب...) مع مؤشر مستوى، شريط صوت، وكتم.
   التحكم يتم على مستوى التطبيق في ويندوز، فيؤثر على ما تسمعه وعلى ما يلتقطه صوت سطح المكتب للبث. */
Object.assign(I18N.ar, { dkAppsBtn:'التطبيقات والمواقع المفتوحة', dkAppsHint:'تحكّم بكل برنامج أو متصفح مفتوح (قوقل كروم كله تطبيق واحد: أي تبويب مثل يوتيوب يظهر تحت «Google Chrome»). المنزلق = مستوى هذا التطبيق في البث، أي ما يسمعه المشاهدون فقط. أيقونة البث = كتمه عن البث (تسمعه أنت عادي). أيقونة السماعة = كتمه عندك في ويندوز.', dkStreamVol:'مستوى الصوت في البث', dkAppsLoad:'جاري قراءة التطبيقات المفتوحة…', dkAppsNone:'لا يوجد تطبيق له صوت الآن. شغّل مقطعاً أو موقعاً وسيظهر هنا تلقائياً.', dkAppsErr:'تعذّر قراءة تطبيقات الجهاز', dkAppsWin:'هذه الميزة تعمل على ويندوز فقط', dkAppPlaying:'يشغّل صوتاً', dkAppIdle:'مفتوح', dkMute:'كتم عندي فقط (ويندوز)', dkUnmute:'إلغاء الكتم عندي', dkHide:'كتم عن البث (تسمعه أنت فقط)', dkShow:'إرجاعه للبث', dkHiddenTag:'مكتوم عن البث · تسمعه أنت فقط', dkClearHid:'إرجاع الكل للبث', apxChip:'تطبيقات مخفية عن البث', apxFail:'تعذّر تشغيل الالتقاط لكل تطبيق (يحتاج ويندوز 10 إصدار 2004 أو أحدث)', apxDead:'توقف الالتقاط لكل تطبيق — أعد فتح صوت سطح المكتب', apxOn:'صار صوت {n} مخفياً عن البث وتسمعه أنت فقط', apxOff:'رجع صوت {n} للبث' });
Object.assign(I18N.en, { dkAppsBtn:'Open apps & sites', dkAppsHint:'Control every app or browser that is open (Google Chrome is one app: any tab such as YouTube shows under “Google Chrome”). The slider = this app\'s level on the stream, i.e. only what viewers hear. The broadcast icon = mute it on the stream (you still hear it). The speaker icon = mute it for you in Windows.', dkStreamVol:'Level on the stream', dkAppsLoad:'Reading open apps…', dkAppsNone:'No app has audio right now. Play a clip or a site and it will appear here automatically.', dkAppsErr:'Could not read the apps on this PC', dkAppsWin:'This feature works on Windows only', dkAppPlaying:'Playing audio', dkAppIdle:'Open', dkMute:'Mute for me only (Windows)', dkUnmute:'Unmute for me', dkHide:'Mute on stream (only you hear it)', dkShow:'Put back on stream', dkHiddenTag:'Muted on stream · only you hear it', dkClearHid:'Put everything back on stream', apxChip:'Apps hidden from stream', apxFail:'Per-app capture could not start (needs Windows 10 version 2004 or newer)', apxDead:'Per-app capture stopped — reopen desktop audio', apxOn:'{n} is now hidden from the stream (only you hear it)', apxOff:'{n} is back in the stream' });
Object.assign(I18N.ar, {
  dkTip:'ملاحظة: ويندوز يعتبر كل تبويبات المتصفح (قوقل كروم مثلاً) تطبيقاً واحداً، فإخفاؤه يخفي كل مواقعه معاً. لتبث موقعاً وتسمع آخر دون أن يدخل البث، افتح كل واحد في متصفح مختلف (مثل كروم وإيدج).',
  dkDet:'تنبيه عند ظهور صوت جديد على الجهاز', dkClosed:'غير مفتوح الآن · مكتوم عن البث',
  adTitle:'{n} يشغّل صوتاً الآن', adBody:'هذا الصوت يدخل البث حالياً. تريده أن يبقى عندك فقط؟ (تقدر تخفض مستواه بعد ذلك من قائمة السهم)', adHide:'كتمه عن البث', adKeep:'إبقاؤه في البث', 
});
Object.assign(I18N.en, {
  dkTip:'Note: Windows treats all tabs of a browser (e.g. Google Chrome) as one app, so hiding it hides all its sites together. To stream one site and hear another without it reaching the stream, open each in a different browser (e.g. Chrome and Edge).',
  dkDet:'Alert when a new sound starts on this PC', dkClosed:'Not open now · muted on stream',
  adTitle:'{n} is playing audio', adBody:'This sound is going into the stream right now. Keep it for yourself only? (You can lower its level later from the arrow menu.)', adHide:'Mute on stream', adKeep:'Keep in stream', 
});
let appsOpenId = null, appsList = [], appsErr = '', appsLoaded = false, appsSig = '', appsPoll = null, appsBusy = false, appsWarm = false;
const appsHold = {};   // key -> وقت (ms) نمنع فيه تحديث الشريط من القراءة الدورية بعد تحريك المستخدم له
const appsSend = {};   // key -> { timer, vol, muted }
const BROWSER_SUFFIX = /\s[-–—|]\s(Google Chrome|Microsoft Edge|Mozilla Firefox|Brave|Opera( GX)?|Vivaldi|Chromium|Yandex|Arc)(\s.*)?$/i;
function appSub(a){
  const seen = [], out = [];
  (a.titles || []).forEach(x => { const s = x.replace(BROWSER_SUFFIX, '').trim(); if(s && !seen.includes(s) && s !== a.name){ seen.push(s); out.push(s); } });
  return out.slice(0, 2).join('  •  ');
}
const appPkW = pk => pk > 0 ? Math.round(clamp((20 * Math.log10(pk) + 60) / 60, 0, 1) * 100) : 0;
/* المؤشر يعرض ما يصل للبث: صفر لو مكتوم عندك أو مخفي عن البث، ومضروب بمستوى التطبيق في البث */
const appStreamPk = a => (a.muted ? 0 : appPkW(a.peak * (apxHas(a.key) ? 0 : apgOf(a.key) / 100)));
function appRow(a){
  const sub = appSub(a), v = apgOf(a.key), tip = esc(t(a.muted ? 'dkUnmute' : 'dkMute')), hid = apxHas(a.key), htip = esc(t(hid ? 'dkShow' : 'dkHide')), vtip = esc(t('dkStreamVol'));
  return `<div class="ap ${a.active ? 'live' : ''} ${a.muted ? 'muted' : ''} ${hid ? 'hid' : ''}" data-ak="${esc(a.key)}"><span class="ap-ic">${a.icon ? `<img src="${a.icon}" alt="" draggable="false">` : ic('window', 16)}</span><div class="ap-bd"><div class="ap-nm"><b>${esc(a.name || a.exe)}</b><small>${esc(hid ? t('dkHiddenTag') : (sub || t(a.active ? 'dkAppPlaying' : 'dkAppIdle')))}</small></div><div class="ap-ctl"><input type="range" data-xv min="0" max="100" value="${v}" style="--p:${v}%" title="${vtip}" aria-label="${vtip}: ${esc(a.name || a.exe)}"><output>${v}</output><button class="vbtn xs ${hid ? 'on' : ''}" data-ax="ahide" type="button" title="${htip}" aria-label="${htip}" aria-pressed="${hid}">${ic(hid ? 'radiooff' : 'radio', 15)}</button><button class="vbtn ${a.muted ? 'on' : ''}" data-ax="amute" type="button" title="${tip}" aria-label="${tip}">${ic(a.muted ? 'volumeoff' : 'volume', 15)}</button></div><i class="ap-pk"><u style="width:${appStreamPk(a)}%"></u></i></div></div>`;
}
function appsInner(){
  let body;
  if(appsErr) body = `<div class="ap-msg err">${esc(appsErr)}</div>`;
  else if(!appsLoaded) body = `<div class="ap-msg"><span class="ap-spin"></span>${esc(t('dkAppsLoad'))}</div>`;
  else if(!appsList.length) body = `<div class="ap-msg">${esc(t('dkAppsNone'))}</div>`;
  else body = appsList.map(appRow).join('');
  const clr = apCustomN() ? `<button class="ap-clr" data-ax="aclear" type="button">${ic('radio', 13)}<span>${esc(t('dkClearHid'))} (${apCustomN()})</span></button>` : '';
  /* v4.7: التطبيقات المخفية وهي مغلقة الآن تبقى ظاهرة في القائمة (لتقدر تلغي إخفاءها) */
  let closed = '';
  if(appsLoaded && !appsErr){
    apxList.filter(k => !appsList.some(a => a.key === k)).forEach(k => {
      const n = apxNames[k] || {}, nm = n.name || k.split(/[\\/]/).pop() || k;
      closed += `<div class="ap hid closed" data-ak="${esc(k)}"><span class="ap-ic">${n.icon ? `<img src="${n.icon}" alt="" draggable="false">` : ic('window', 16)}</span><div class="ap-bd"><div class="ap-nm"><b>${esc(nm)}</b><small>${esc(t('dkClosed'))}</small></div><div class="ap-ctl"><span class="ap-sp"></span><button class="vbtn xs on" data-ax="ahide" type="button" title="${esc(t('dkShow'))}" aria-label="${esc(t('dkShow'))}" aria-pressed="true">${ic('radiooff', 15)}</button></div></div></div>`;
    });
  }
  const det = `<button class="ap-det ${apDetOn() ? 'on' : ''}" data-ax="adet" type="button" role="switch" aria-checked="${apDetOn()}"><i></i><span>${esc(t('dkDet'))}</span></button>`;
  return `<div class="ap-hint">${esc(t('dkAppsHint'))}</div>${det}${clr}<div class="ap-list">${body}${closed}</div><div class="ap-hint ap-tip">${esc(t('dkTip'))}</div>`;
}
function appsSigOf(){ return appsErr + '|' + appsLoaded + '|' + apxList.join('\u0003') + '|' + JSON.stringify(apg) + '|' + appsList.map(a => a.key + '\u0001' + a.name + '\u0001' + appSub(a) + '\u0001' + (a.icon ? 1 : 0)).join('\u0002'); }
function renderApps(force){
  const box = document.querySelector('[data-apps]'); if(!box) return;
  const sig = appsSigOf(), now = Date.now();
  if(force || sig !== appsSig){
    if(!force && box.querySelector('input:active')) return;       // المستخدم يسحب شريطاً: لا نعيد البناء
    appsSig = sig; const sy = box.scrollTop; box.innerHTML = appsInner(); box.scrollTop = sy; return;
  }
  appsList.forEach(a => {
    const row = Array.prototype.find.call(box.querySelectorAll('.ap'), r => r.dataset.ak === a.key); if(!row) return;
    row.classList.toggle('live', !!a.active); row.classList.toggle('muted', !!a.muted);
    const pk = row.querySelector('.ap-pk u'); if(pk) pk.style.width = appStreamPk(a) + '%';
    const mb = row.querySelector('[data-ax="amute"]'); if(mb){ mb.classList.toggle('on', !!a.muted); const ico = ic(a.muted ? 'volumeoff' : 'volume', 15); if(mb.dataset.i !== (a.muted ? '1' : '0')){ mb.dataset.i = a.muted ? '1' : '0'; mb.innerHTML = ico; } }
    const inp = row.querySelector('input[data-xv]'), v = apgOf(a.key);
    if(inp && +inp.value !== v && !inp.matches(':active')){ inp.value = v; inp.style.setProperty('--p', v + '%'); const o = row.querySelector('output'); if(o) o.textContent = v; }
  });
}
async function pollApps(){
  if(appsBusy || appsOpenId == null) return; appsBusy = true;
  try{
    const r = await api.mixList();
    if(appsOpenId == null) return;
    if(r && r.ok){ appsErr = ''; appsLoaded = true; const hold = Date.now(); appsList = r.list.map(a => { const old = appsList.find(o => o.key === a.key); if(old && (appsHold[a.key] || 0) > hold){ a.vol = old.vol; a.muted = old.muted; } return a; }); }
    else{ appsErr = (r && /windows only/i.test(r.error || '')) ? t('dkAppsWin') : t('dkAppsErr') + (r && r.error ? ' (' + String(r.error).slice(0, 80) + ')' : ''); }
  }catch(e){ appsErr = t('dkAppsErr'); }
  finally{ appsBusy = false; }
  renderApps();
}
function openApps(id){
  appsWarmCap();
  appsOpenId = id; appsList = []; appsLoaded = false; appsErr = ''; appsSig = '';
  renderMixer(); pollApps(); clearInterval(appsPoll); appsPoll = setInterval(pollApps, 650);
}
function closeApps(){
  appsOpenId = null; clearInterval(appsPoll); appsPoll = null; renderMixer();
}
function pushApp(key, vol, muted){
  const e = appsSend[key] || (appsSend[key] = {});
  if(vol != null) e.vol = vol; if(muted != null) e.muted = muted;
  if(e.timer) return;
  e.timer = setTimeout(() => { const req = { key, vol:e.vol, muted:e.muted }; delete e.vol; delete e.muted; e.timer = 0; api.mixSet(req).catch(() => {}); }, 45);
}
(function bindApps(){
  const dk = $('dkMixer');
  dk.addEventListener('click', e => {
    const b = e.target.closest('[data-ax]'); if(!b) return; const ax = b.dataset.ax;
    if(ax === 'toggle'){ const row = b.closest('[data-id]'); if(!row) return; if(appsOpenId === row.dataset.id) closeApps(); else openApps(row.dataset.id); return; }
    if(ax === 'ahide'){
      const row = b.closest('.ap'); if(!row) return;
      const a = appsList.find(x => x.key === row.dataset.ak) || { key:row.dataset.ak, name:(apxNames[row.dataset.ak] || {}).name || '', exe:'' };
      if(!a.key) return;
      const wasH = apxHas(a.key); if(!wasH) apxRemember(a.key, a.name || a.exe, a.icon);
      apxToggle(a.key); renderApps(true);
      toast((wasH ? '🔊 ' : '🎧 ') + t(wasH ? 'apxOff' : 'apxOn', { n:a.name || a.exe || t('dkAppIdle') }), 3200); return;
    }
    if(ax === 'adet'){ apDetSet(!apDetOn()); renderApps(true); return; }
    if(ax === 'aclear'){ apxClear(); renderApps(true); return; }
    if(ax === 'amute'){
      const row = b.closest('.ap'), a = row && appsList.find(x => x.key === row.dataset.ak); if(!a) return;
      a.muted = !a.muted; appsHold[a.key] = Date.now() + 1500; pushApp(a.key, null, a.muted); renderApps();
    }
  });
  dk.addEventListener('input', e => {
    const el = e.target; if(!el.matches || !el.matches('input[data-xv]')) return;
    const row = el.closest('.ap'), a = row && appsList.find(x => x.key === row.dataset.ak); if(!a) return;
    const v = clamp(Math.round(+el.value), 0, 100); el.style.setProperty('--p', v + '%'); const o = row.querySelector('output'); if(o) o.textContent = v;
    if(v >= 100) delete apg[a.key]; else apg[a.key] = v;
    apgSave();
    if(deskIsNative()) apxPush();                                  // الالتقاط لكل تطبيق شغّال: يتغير المستوى في البث لحظياً أثناء السحب
  });
  dk.addEventListener('change', e => {                             // عند ترك الشريط: لو الالتقاط لم يكن «لكل تطبيق» نبدّله مرة واحدة
    const el = e.target; if(!el.matches || !el.matches('input[data-xv]')) return;
    apxApply();
  });
  dk.addEventListener('mouseover', e => { if(appsWarm) return; if(e.target.closest && e.target.closest('.mx-arrow')){ appsWarm = true; try{ api.mixList(); }catch(err){} } });   // تسخين المساعد قبل الضغط
})();
/* ================= v4.7: كاشف أصوات الجهاز =================
   أثناء وجود «صوت سطح المكتب» في المشهد، يفحص البرنامج كل ~1.5 ثانية التطبيقات والمتصفحات التي تُصدر صوتاً على الجهاز.
   إذا بدأ تطبيق جديد بالصوت (مثلاً قوقل كروم بموقع يشغّل فيديو) تظهر بطاقة صغيرة: «إخفاء من البث» (تسمعه أنت فقط) أو «إبقاؤه في البث».
   يُسأل مرة واحدة لكل تطبيق في الجلسة. يمكن إيقاف التنبيه من قائمة السهم. لإزالة الميزة: احذف هذه الكتلة. */
const apDetOn = () => LS.get('se_apdet', '1') !== '0';
function apDetSet(v){ LS.set('se_apdet', v ? '1' : '0'); if(!v) apAlertClose(); }
let apWarmed = false;
function appsWarmCap(){ if(apWarmed || !(window.api && api.capWarm)) return; apWarmed = true; try{ api.capWarm().then(r => { if(!r || !r.ok) apWarmed = false; }).catch(() => { apWarmed = false; }); }catch(e){ apWarmed = false; } }
const apDet = { busy:false, since:{}, asked:new Set(), cur:null, timer:null };
function apAlertClose(){ const el = document.getElementById('apAlert'); if(el){ el.classList.remove('in'); const e2 = el; setTimeout(() => { if(e2.parentNode && !e2.classList.contains('in')) e2.remove(); }, 260); } apDet.cur = null; clearTimeout(apDet.timer); }
function apAlertShow(a){
  if(apDet.cur) return;                                         // بطاقة واحدة في كل مرة
  apDet.cur = a.key; apDet.asked.add(a.key);
  appsWarmCap();                                                // نجهّز الالتقاط لكل تطبيق مسبقاً حتى يكون الإخفاء فورياً
  let el = document.getElementById('apAlert'); if(el) el.remove();
  el = document.createElement('div'); el.id = 'apAlert'; el.setAttribute('role', 'alert');
  const nm = a.name || a.exe || '', sub = appSub(a);
  el.innerHTML = `<span class="aa-ic">${a.icon ? `<img src="${a.icon}" alt="" draggable="false">` : ic('volume', 20)}<i class="aa-wave"><u></u><u></u><u></u></i></span>
    <div class="aa-bd"><b>${esc(t('adTitle', { n:nm }))}</b>${sub ? `<small dir="auto">${esc(sub)}</small>` : ''}<p>${esc(t('adBody'))}</p>
    <div class="aa-act"><button type="button" class="aa-hide">${ic('radiooff', 15)}<span>${esc(t('adHide'))}</span></button><button type="button" class="aa-keep">${esc(t('adKeep'))}</button></div></div>
    <button type="button" class="aa-x" aria-label="×">${ic('x', 14)}</button>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  const hide = el.querySelector('.aa-hide');
  hide.onclick = () => {
    if(!apxHas(a.key)){ apxRemember(a.key, nm, a.icon); apxToggle(a.key); }
    toast('🎧 ' + t('apxOn', { n:nm }), 3200); apAlertClose(); if(appsOpenId != null) renderApps(true);
  };
  el.querySelector('.aa-keep').onclick = apAlertClose; el.querySelector('.aa-x').onclick = apAlertClose;
  apDet.timer = setTimeout(apAlertClose, 20000);
  try{ if(window.SFX && SFX.play) SFX.play('notify'); }catch(e){}
}
async function apDetTick(){
  if(apDet.busy || !(window.api && api.mixList) || !apDetOn() || document.hidden) return;
  if(!liveCaps.desk && !deskIsNative()) { apDet.since = {}; return; }      // لا يوجد صوت سطح مكتب في المشهد: لا شيء يتسرّب للبث
  apDet.busy = true;
  try{
    const r = await api.mixList(); if(!r || !r.ok) return;
    const now = Date.now(), seen = {};
    r.list.forEach(a => {
      const loud = a.peak > 0.004 && !a.muted; seen[a.key] = 1;
      if(!loud){ delete apDet.since[a.key]; return; }
      if(!apDet.since[a.key]) apDet.since[a.key] = now;
      if(now - apDet.since[a.key] >= 1200 && !apxHas(a.key) && !apDet.asked.has(a.key)) apAlertShow(a);
    });
    Object.keys(apDet.since).forEach(k => { if(!seen[k]) delete apDet.since[k]; });
  }catch(e){}
  finally{ apDet.busy = false; }
}
if(window.api && api.mixList) setInterval(apDetTick, 1500);
const _mbuf = new Float32Array(512), _dbPk = {}, _vdPk = {};
/* حكم مستوى الصوت (للبث): [صنف, نص, نصيحة] حسب أعلى ذروة حديثة */
function vdOf(pk, muted){
  if(muted) return ['mut', 'vdMuted'];
  if(!(pk > 0.0015)) return ['none', 'vdNone'];
  const d = 20 * Math.log10(pk);
  return d < -20 ? ['low', 'vdLow'] : d < -3 ? ['good', 'vdGood'] : d < -0.5 ? ['high', 'vdHigh'] : ['clip', 'vdClip'];
}
/* أي محلّل يغذّي أي مؤشر: s = شريط الصوت في الخلاط، t = مؤشر لوحة التجربة الكبير */
function meterAn(id, which){
  const mode = testMode(id), m = mediaR[id], l = liveR[id], dk = deskClip && deskClip.id === id;
  const tAn = dk ? deskClip.an : m ? m.tan : (l && mode ? l.tan : null);
  if(which === 't') return (mode || dk) ? tAn : null;
  if(mode || dk) return tAn;
  return m ? m.an : l ? l.an : null;
}
setInterval(() => {
  document.querySelectorAll('[data-m],[data-mt]').forEach(el => {
    const which = el.dataset.mt !== undefined ? 't' : 's', id = which === 't' ? el.dataset.mt : el.dataset.m;
    const mm = el.dataset.mm || '', an = meterAn(id, which); let v = 0, pk = 0;
    if(an){
      an.getFloatTimeDomainData(_mbuf); let q = 0;
      for(let i = 0; i < _mbuf.length; i++){ const x = _mbuf[i]; q += x * x; const a = x < 0 ? -x : x; if(a > pk) pk = a; }
      const rms = Math.sqrt(q / _mbuf.length); v = rms > 0 ? clamp((20 * Math.log10(rms) + 60) / 60, 0, 1) : 0;
    }
    el._v = Math.max(v, (el._v || 0) * 0.82); el.style.clipPath = `inset(0 ${((1 - el._v) * 100).toFixed(1)}% 0 0)`;
    el._ph = Math.max(pk > 0 ? clamp((20 * Math.log10(pk) + 60) / 60, 0, 1) : 0, (el._ph || 0) - 0.006); if(el.parentElement) el.parentElement.style.setProperty('--pk', (el._ph * 100).toFixed(1) + '%');
    el._pv = Math.max(pk, (el._pv || 0) * 0.98); _vdPk[which + id + mm] = el._pv;
    el._p = Math.max(pk, (el._p || 0) * 0.93); el.classList.toggle('hot', el._p > 0.72); el.classList.toggle('clip', el._p >= 0.97);
    if(which === 't'){
      _dbPk[id + mm] = el._p;
      if(testMode(id) && !testHit[id] && v > 0.25){ testHit[id] = true; document.querySelectorAll(`[data-tst="${id}"][data-mm="${testMode(id)}"]`).forEach(x => x.textContent = testText(id)); }
    }
  });
  document.querySelectorAll('[data-vd]').forEach(o => { const id = o.dataset.vd, itx = cur().items.find(x => x.id === id), v = vdOf(_vdPk['s' + id] || 0, !!(itx && itx.muted)); const tx = t(v[1]); if(o.textContent !== tx) o.textContent = tx; o.className = 'mb-vd vd-' + v[0]; });
  document.querySelectorAll('[data-dbs]').forEach(o => { const id = o.dataset.dbs, p = _vdPk['s' + id] || 0, d = p > 0.0005 ? 20 * Math.log10(p) : null, txt = d == null ? '−∞ dB' : (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d).toFixed(1) + ' dB', z = d == null ? '' : d >= -0.5 ? 'r' : d >= -9 ? 'r' : d >= -20 ? 'y' : 'g'; if(o.textContent !== txt) o.textContent = txt; if(o.dataset.z !== z) o.dataset.z = z; });
  document.querySelectorAll('[data-vdt]').forEach(o => {
    const id = o.dataset.vdt, mm = o.dataset.mm, it = cur().items.find(x => x.id === id), adv = document.querySelector(`[data-vda="${id}"][data-mm="${mm}"]`);
    if(!it || testMode(id) !== mm){ if(o.textContent) o.textContent = ''; o.className = 'mb-vd'; if(adv && adv.textContent) adv.textContent = ''; return; }
    const v = vdOf(_vdPk['t' + id + mm] || 0, it.muted), tx = t(v[1]); if(o.textContent !== tx) o.textContent = tx; o.className = 'mb-vd vd-' + v[0];
    if(adv){ const bar = t('streamBar'), a = v[0] === 'low' ? t('vdAdvLow', { b:bar }) : v[0] === 'good' ? t('vdAdvGood') : v[0] === 'high' ? t('vdAdvHigh', { b:bar }) : v[0] === 'clip' ? t('vdAdvClip', { b:bar }) : ''; if(adv.textContent !== a) adv.textContent = a; adv.className = 'vd-adv vd-' + v[0]; }
  });
  document.querySelectorAll('[data-db]').forEach(o => { const p = _dbPk[o.dataset.db] || 0, d = p > 0.0005 ? Math.round(20 * Math.log10(p)) : null, txt = d == null ? '−∞ dB' : (d > 0 ? '+' : d === 0 ? '' : '−') + Math.abs(d) + ' dB'; if(o.textContent !== txt) o.textContent = txt; o.classList.toggle('clip', p >= 0.97); });
}, 55);

/* ---- volume helpers + audio settings dialog (gear) ---- */
function setVol(it, v){
  v = Math.round(v); it.vol = v;
  applyVol(it);
  document.querySelectorAll(`[data-mv="${it.id}"]`).forEach(o => { if(+o.value !== v) o.value = v; o.style.setProperty('--p', (v / sMax * 100).toFixed(1) + '%'); const b = o.closest('.mbar'), out = b && b.querySelector('output'); if(out) out.textContent = volDb(v); });
  if(sel === it.id){ const o = $('tabProps').querySelector('[data-k="vol"]'); if(o && document.activeElement !== o){ o.value = v; if(o.nextElementSibling) o.nextElementSibling.textContent = v; } }
  persist();
}
function onVolInput(e){
  const el = e.target, k = el.dataset.mv; if(!k) return; const v = Math.round(+el.value); el.style.setProperty('--p', (v / sMax * 100).toFixed(1) + '%');
  const b = el.closest('.mbar'), out = b && b.querySelector('output'); if(out) out.textContent = volDb(v);
  const it = cur().items.find(i => i.id === k); if(it) setVol(it, v);
}
let gearId = null;
function micBlock(it){
  if(it.type !== 'mic') return '';
  const opts = [['', t('defaultMic')]].concat(micDevices.map(d => [d.deviceId, d.label || 'Microphone']));
  if(it.deviceId && !opts.some(o => o[0] === it.deviceId)) opts.push([it.deviceId, it.deviceName || it.deviceId]);
  return `<div class="g-sec g-mic"><b>${ic('mic', 15)}<span>${t('micDevice')}</span></b><select data-mk="deviceId">${opts.map(([a, b]) => `<option value="${esc(a)}" ${String(it.deviceId || '') === String(a) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
    <label class="chk"><input type="checkbox" data-mk="echo" ${it.echo ? 'checked' : ''}> <span>${t('micEcho')}</span></label><label class="chk"><input type="checkbox" data-mk="noise" ${it.noise ? 'checked' : ''}> <span>${t('micNoise')}</span></label><label class="chk"><input type="checkbox" data-mk="agc" ${it.agc ? 'checked' : ''}> <span>${t('micAgc')}</span></label><small>${t('micNote')}</small></div>`;
}
function gearBody(it){
  return `<div class="g-sec"><b>${ic('volume', 15)}<span>${t('streamBarFull')}</span></b><small>${t('streamNote')}</small>${mxBar(it.id, it.vol, it.muted, true)}</div>${micBlock(it)}${testCard(it)}<div class="btn-row"><button class="sbtn" data-a="reset">${ic('center')}${t('resetVol')}</button></div>`;
}
function fillGear(it){ $('dlgB').innerHTML = gearBody(it); }
function refreshGear(){ if(!gearId) return; const it = cur().items.find(x => x.id === gearId); if(it) fillGear(it); }
function gearDialog(id){
  const it = cur().items.find(x => x.id === id); if(!it) return;
  dlg({ title:`${it.name || t(it.type)} · ${t('audioSettings')}`, body:gearBody(it), actions:[{ label:t('ok'), kind:'primary' }],
    onOpen:() => { gearId = id; dlgClose = () => { gearId = null; stopAllTests(); reconcile(); renderMixerSoon(); }; } });
}
/* v7.6: إعدادات المايك (الجهاز + إلغاء الصدى/الضجيج/التحكم التلقائي) من نافذة إعدادات الصوت في الخلاط */
$('dlgB').addEventListener('change', e => {
  const el = e.target, k = el.dataset && el.dataset.mk; if(!k || !gearId) return;
  const it = cur().items.find(x => x.id === gearId); if(!it || it.type !== 'mic') return;
  if(k === 'deviceId'){
    const name = el.selectedOptions[0] ? el.selectedOptions[0].textContent : '';
    S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'mic'){ i.deviceId = el.value; i.deviceName = el.value ? name : ''; } }));
    try{ settings.micDev = el.value; const sel = $('micDevSel'); if(sel && [...sel.options].some(o => o.value === el.value)) sel.value = el.value; }catch(err){}
  } else it[k] = el.checked;
  liveFail.delete(it.id); syncLive(); persist();
});
$('dlgB').addEventListener('click', e => {
  if(!gearId) return; const b = e.target.closest('[data-a]'); if(!b || b.disabled) return;
  const it = cur().items.find(x => x.id === gearId); if(!it) return; const a = b.dataset.a;
  if(a === 'mute') it.muted = !it.muted;
  else if(a === 'test'){ toggleTest(it, b.dataset.tm); return; }
  else if(a === 'reset'){ it.vol = 100; it.muted = false; }
  else return;
  applyVol(it); renderMixer(); fillGear(it); persist();
});

function renderAll(){ renderScenes(); renderSources(); renderProps(); renderMixer(); updateSel(); }

/* ================= Dialogs & menus ================= */
let dlgActions = [];
let dlgClose = null;
function runDlgClose(){ const f = dlgClose; dlgClose = null; if(f) f(); }
function dlg({ title, body, actions, wide, onOpen }){
  runDlgClose();
  $('dlgT').textContent = title; $('dlgB').innerHTML = body; dlgActions = actions || [];
  $('dlgA').innerHTML = dlgActions.map((a, i) => `<button class="dbtn ${a.kind || ''}" data-di="${i}">${esc(a.label)}</button>`).join('');
  $('dlgBox').classList.toggle('wide', !!wide); $('dlg').classList.add('open');
  const dg = $('dlgA').querySelector('.danger'); if(dg) dg.focus();
  if(onOpen) onOpen();
}
function closeDlg(){ runDlgClose(); $('dlg').classList.remove('open'); }
$('dlgA').addEventListener('click', e => { const b = e.target.closest('[data-di]'); if(!b) return; const a = dlgActions[+b.dataset.di]; if(a && a.cb && a.cb() === false) return; closeDlg(); });
$('dlgX').onclick = closeDlg;
$('dlg').onmousedown = e => { if(e.target === $('dlg')) closeDlg(); };

/* ================= Context menu (OBS-style right-click) ================= */
let ctxEl = null, ctxActs = [], ctxSkip = false, lastDock = 'sources';
function cmHtml(items){
  return items.map(it => {
    if(it.sep) return '<div class="cm-sep"></div>';
    const idx = ctxActs.push(it) - 1;
    return `<div class="cm-i ${it.danger ? 'danger' : ''} ${it.disabled ? 'dis' : ''} ${it.sub ? 'has-sub' : ''}" data-ci="${idx}"><span class="cm-ic">${it.icon ? ic(it.icon, 15) : ''}</span><span class="cm-l">${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}${it.sub ? `<span class="cm-ar">${ic('chev', 12)}</span><div class="cm cm-sub">${cmHtml(it.sub)}</div>` : ''}</div>`;
  }).join('');
}
function closeCtx(){ if(ctxEl){ ctxEl.remove(); ctxEl = null; ctxActs = []; } }
function openSub(it){
  const sub = it.querySelector(':scope > .cm-sub'); if(!sub) return;
  it.parentElement.querySelectorAll(':scope > .cm-i.open').forEach(x => { if(x !== it) x.classList.remove('open'); });
  it.classList.add('open'); sub.classList.remove('flip', 'up');
  let r = sub.getBoundingClientRect();
  if(r.right > innerWidth - 4 || r.left < 4){ sub.classList.add('flip'); r = sub.getBoundingClientRect(); }
  if(r.bottom > innerHeight - 4) sub.classList.add('up');
}
function ctxMenu(x, y, items, anchor){
  closeCtx(); ctxActs = [];
  const m = document.createElement('div'); m.className = 'cm'; m._anchor = anchor || null;
  m.innerHTML = cmHtml(items); document.body.appendChild(m); ctxEl = m;
  const w = m.offsetWidth, h = m.offsetHeight; let left = x, top = y;
  if(anchor){ const r = anchor.getBoundingClientRect(); left = document.documentElement.dir === 'rtl' ? r.right - w : r.left; top = r.top - h - 4; if(top < 8) top = r.bottom + 4; }
  m.style.left = clamp(left, 6, innerWidth - w - 6) + 'px'; m.style.top = clamp(top, 6, innerHeight - h - 6) + 'px';
  m.addEventListener('contextmenu', e => e.preventDefault());
  m.addEventListener('mouseover', e => {
    const it = e.target.closest('.cm-i'); if(!it) return;
    m.querySelectorAll('.cm-i.hot').forEach(x => x.classList.remove('hot'));
    if(it.classList.contains('has-sub')) openSub(it);
    else it.parentElement.querySelectorAll(':scope > .cm-i.open').forEach(x => x.classList.remove('open'));
  });
  m.addEventListener('click', e => {
    const it = e.target.closest('.cm-i'); if(!it) return; const a = ctxActs[+it.dataset.ci];
    if(!a || a.disabled || a.sub) return; closeCtx(); if(a.run) a.run();
  });
}
function ctxKey(e){
  if(!ctxEl) return false; const k = e.key, rtl = document.documentElement.dir === 'rtl';
  if(k === 'Escape'){ closeCtx(); return true; }
  const hot = ctxEl.querySelector('.cm-i.hot'), level = hot ? hot.parentElement : ctxEl;
  const list = [...level.children].filter(c => c.classList.contains('cm-i') && !c.classList.contains('dis'));
  const setHot = x => { ctxEl.querySelectorAll('.cm-i.hot').forEach(h => h.classList.remove('hot')); if(x) x.classList.add('hot'); };
  if(k === 'ArrowDown' || k === 'ArrowUp'){
    if(!list.length) return true; let i = hot ? list.indexOf(hot) : -1;
    i = k === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length; setHot(list[i]);
    list[i].parentElement.querySelectorAll(':scope > .cm-i.open').forEach(x => x.classList.remove('open')); return true;
  }
  const into = rtl ? 'ArrowLeft' : 'ArrowRight', out = rtl ? 'ArrowRight' : 'ArrowLeft';
  if((k === into || k === 'Enter') && hot && hot.classList.contains('has-sub')){ openSub(hot); setHot(hot.querySelector(':scope > .cm-sub > .cm-i:not(.dis)')); return true; }
  if(k === out && hot && level !== ctxEl){ const p = level.parentElement; p.classList.remove('open'); setHot(p); return true; }
  if(k === 'Enter' && hot){ hot.click(); return true; }
  return false;
}
window.addEventListener('keydown', e => { if(ctxKey(e)){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('mousedown', e => {
  if(ctxEl && !ctxEl.contains(e.target)){ ctxSkip = !!(ctxEl._anchor && ctxEl._anchor.contains(e.target)); closeCtx(); }
  else if(!ctxEl) ctxSkip = false;
}, true);
window.addEventListener('blur', closeCtx); window.addEventListener('resize', closeCtx);
window.addEventListener('wheel', e => { if(ctxEl && !ctxEl.contains(e.target)) closeCtx(); }, { passive:true, capture:true });
document.addEventListener('contextmenu', e => e.preventDefault());

/* v7.6: «صورة / فيديو» و«صوت» زرّان فقط، كل واحد يفتح بنل (من الملفات أو من رابط). المايك موجود دائماً في الخلاط فلا يُضاف من هنا */
const ADD_VISUAL = ['text', 'image', 'video', 'cam', 'screen', 'window', 'chat'], ADD_AUDIO = ['deskaudio', 'sound'], ADD_TYPES = ADD_VISUAL.concat(ADD_AUDIO);
const ADD_ICON = Object.assign({ sound:'music' }, ICON_OF);
const ADD_LABEL = { image:'addImg', video:'addVid', sound:'addAud' };   // v7.7: ثلاثة أماكن منفصلة: إضافة صورة / فيديو / صوت
function addKind(k){
  if(k === 'image') openMediaPanel('image');
  else if(k === 'video') openMediaPanel('video');
  else if(k === 'sound') openMediaPanel('audio');
  else if(k === 'cam') cameraDialog();
  else if(k === 'screen' || k === 'window') captureDialog(k);
  else addItem(k);
}
const addItems = () => ADD_VISUAL.map(k => ({ label:t(ADD_LABEL[k] || k), icon:ADD_ICON[k], run:() => addKind(k) })).concat([{ sep:1 }], ADD_AUDIO.map(k => ({ label:t(ADD_LABEL[k] || k), icon:ADD_ICON[k], run:() => addKind(k) })));
function addDialog(){
  const card = k => `<button class="addc" data-k="${k}"><span class="ai">${ic(ADD_ICON[k])}</span><span><b>${esc(t(ADD_LABEL[k] || k))}</b><small>${esc(t(k + '_d'))}</small></span></button>`;
  dlg({ title:t('addSource'), wide:true, body:`<div class="agroup">${t('grpVisual')}</div><div class="addgrid">${ADD_VISUAL.map(card).join('')}</div><div class="agroup">${t('grpAudio')}</div><div class="addgrid">${ADD_AUDIO.map(card).join('')}</div>`, actions:[{ label:t('cancel') }],
    onOpen:() => { $('dlgB').onclick = e => { const b = e.target.closest('.addc'); if(!b) return; closeDlg(); addKind(b.dataset.k); }; } });
}
function itemMenu(it){
  const audio = noVisual(it);
  return [
    { label:t('props'), icon:'sliders', run:openDrawer },
    { sep:1 },
    { label:t('rename'), icon:'edit', key:'F2', run:() => renameItem(it.id) },
    { label:t('dupItem'), icon:'copy', key:'Ctrl+D', run:() => dupItem(it.id) },
    { sep:1 },
    { label:t(it.visible ? 'hide' : 'show'), icon:it.visible ? 'eyeoff' : 'eye', run:() => setVisible(it, !it.visible) },
    audio ? null : { label:t(it.locked ? 'unlock' : 'lock'), icon:it.locked ? 'unlock' : 'lock', run:() => { it.locked = !it.locked; renderSources(); persist(); } },
    audio && it.link ? { label:t('unlink'), icon:'unlink', run:() => linkTo(it, null) } : null,
    audio ? null : { label:t('layer'), icon:'layers', sub:[
      { label:t('forward'), icon:'up', run:() => moveLayer(it.id, 1) },
      { label:t('back'), icon:'down', run:() => moveLayer(it.id, -1) },
      { sep:1 },
      { label:t('toFront'), icon:'up', run:() => moveLayerEdge(it.id, true) },
      { label:t('toBack'), icon:'down', run:() => moveLayerEdge(it.id, false) } ] },
    audio ? null : { label:t('transform'), icon:'maximize', sub:[
      { label:t('fitScreen'), icon:'maximize', run:() => { fitItem(it); syncGeom(); updateSel(); persist(); } },
      { label:t('centerIt'), icon:'center', run:() => { it.x = Math.round((CW - it.w) / 2); it.y = Math.round((CH - it.h) / 2); syncGeom(); updateSel(); persist(); } } ] },
    { sep:1 },
    { label:t('del'), icon:'trash', key:'Del', danger:true, run:() => confirmRemoveItem(it.id) }
  ].filter(Boolean);
}
function sceneMenu(sc){
  const i = S.scenes.indexOf(sc);
  return [
    { label:t('sceneProps'), icon:'sliders', run:() => { select(null); openDrawer(); } },
    { sep:1 },
    { label:t('rename'), icon:'edit', key:'F2', run:renameDlg },
    { label:t('dupScene'), icon:'copy', key:'Ctrl+D', run:dupScene },
    { sep:1 },
    { label:t('moveUp'), icon:'up', disabled:i <= 0, run:() => moveScene(-1) },
    { label:t('moveDown'), icon:'down', disabled:i >= S.scenes.length - 1, run:() => moveScene(1) },
    { sep:1 },
    { label:t('delScene'), icon:'trash', key:'Del', danger:true, run:delScene }
  ];
}
$('addSrc').onclick = () => { if(ctxSkip){ ctxSkip = false; return; } addDialog(); };

/* ---- v7.6: إضافة الصور/الفيديو/الصوت من ملفات أو روابط: في media.js ---- */

/* ---- الكاميرا: تحقق من وجود كاميرا + معاينة حيّة + موافق ---- */
async function scanCams(){
  // نطلب الإذن مرة (بدونه Windows يخفي أسماء الكاميرات) ثم نقرأ القائمة
  let err = '';
  try{ const st = await navigator.mediaDevices.getUserMedia({ video:true, audio:false }); st.getTracks().forEach(x => x.stop()); }catch(e){ err = camErr(e); }
  let list = []; try{ list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId); }catch(e){}
  camDevices = list;
  if(list.length && err === 'none') err = '';
  return { list, err: list.length ? (err === 'denied' || err === 'busy' ? err : '') : (err && err !== 'fail' ? err : 'none') };
}
async function cameraDialog(replaceId){
  const prevs = [];
  const stopPrevs = () => { prevs.splice(0).forEach(p => { try{ p.st.getTracks().forEach(x => x.stop()); }catch(e){} }); };
  let chosen = null;
  const paint = async () => {
    stopPrevs(); chosen = null; setOk(false);
    $('dlgB').innerHTML = `<div class="cam-st wait">${esc(t('camChecking'))}</div>`;
    const r = await scanCams(); if(!$('dlg').classList.contains('open') || !$('dlgB').querySelector('.cam-st')) return;
    if(!r.list.length){
      const msg = r.err === 'denied' ? t('camDenied') : r.err === 'busy' ? t('camBusy') : t('camNone');
      $('dlgB').innerHTML = `<div class="cam-st bad">✖ ${esc(msg)}</div><div class="note">${esc(t('camNoneHelp'))}</div><div class="btn-row"><button class="sbtn" data-cam="re">${ic('camera')}${esc(t('camRecheck'))}</button></div>`;
      setOk(false); return;
    }
    const cur0 = replaceId && cur().items.find(i => i.id === replaceId);
    chosen = (cur0 && r.list.find(d => d.deviceId === cur0.deviceId)) || r.list[0];
    $('dlgB').innerHTML = `<div class="cam-st ok">✔ ${esc(t('camFound', { n:r.list.length }))}</div><div class="sub">${esc(t('camPick'))}</div><div class="cam-grid">${r.list.map((d, i) => `<button type="button" class="cam-card ${d.deviceId === chosen.deviceId ? 'on' : ''}" data-ci="${i}"><video muted playsinline></video><span>${esc(d.label || (t('cam') + ' ' + (i + 1)))}</span></button>`).join('')}</div>${r.err ? `<div class="note">${esc(t(r.err === 'busy' ? 'camBusy' : 'camDenied'))}</div>` : ''}<div class="btn-row"><button class="sbtn" data-cam="re">${ic('camera')}${esc(t('camRecheck'))}</button></div>`;
    setOk(true);
    $('dlgB').querySelectorAll('.cam-card').forEach(async (card, i) => {
      try{ const st = await navigator.mediaDevices.getUserMedia({ video:{ deviceId:{ exact:r.list[i].deviceId }, width:{ ideal:640 }, height:{ ideal:360 } }, audio:false }); const v = card.querySelector('video'); if(!card.isConnected){ st.getTracks().forEach(x => x.stop()); return; } prevs.push({ st }); v.srcObject = st; v.play().catch(() => {}); }
      catch(e){ card.classList.add('nopv'); }
    });
  };
  const setOk = on => { const b = $('dlgA').querySelector('.primary'); if(b) b.disabled = !on; };
  dlg({ title:t('camTitle'), wide:true, body:'', actions:[{ label:t('cancel') }, { label:t('camOk'), kind:'primary', cb:() => {
      if(!chosen) return false;
      const ex = replaceId && cur().items.find(i => i.id === replaceId);
      if(ex){ stopCap(ex.id); capFailed.delete(ex.id); ex.deviceId = chosen.deviceId; ex.deviceName = chosen.label || ''; ex.ratioSet = false; syncCaps(); persist(); renderProps(); renderSources(); }
      else addItem('cam', { deviceId:chosen.deviceId, deviceName:chosen.label || '', name:chosen.label || t('cam') });
    } }],
    onOpen:() => {
      dlgClose = stopPrevs;
      $('dlgB').onclick = e => {
        if(e.target.closest('[data-cam="re"]')){ paint(); return; }
        const c = e.target.closest('.cam-card'); if(!c) return;
        chosen = camDevices[+c.dataset.ci]; $('dlgB').querySelectorAll('.cam-card').forEach(x => x.classList.toggle('on', x === c));
      };
      paint();
    } });
}
if(navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => {   // كاميرا انوصلت/انفصلت
  navigator.mediaDevices.enumerateDevices().then(d => { camDevices = d.filter(x => x.kind === 'videoinput' && x.deviceId); }).catch(() => {});
  let any = false; S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'cam' && capFailed.has(i.id)){ capFailed.delete(i.id); any = true; } }));
  if(any) syncCaps();
});

/* ---- screen / window capture ---- */
async function captureDialog(type, replaceId){
  dlg({ title:t(type === 'screen' ? 'pickScreen' : 'pickWindow'), wide:true, body:`<div class="cap-grid" id="capG"><div class="empty">${t('loading')}</div></div>`, actions:[{ label:t('cancel') }] });
  let list = []; try{ list = await api.listCapture(type) || []; }catch(e){}
  const g = $('capG'); if(!g) return;
  g.innerHTML = list.length ? list.map((s, i) => `<button class="cap" data-ci="${i}"><img src="${esc(s.thumb)}" alt=""><span>${esc(s.name)}</span></button>`).join('') : `<div class="empty">${t('noSources')}</div>`;
  g.onclick = e => {
    const b = e.target.closest('.cap'); if(!b) return; const s = list[+b.dataset.ci]; closeDlg();
    const ex = replaceId && cur().items.find(i => i.id === replaceId);
    if(ex){ stopCap(ex.id); capFailed.delete(ex.id); ex.srcId = s.id; ex.srcName = s.name; syncCaps(); persist(); }
    else addItem(type, { srcId:s.id, srcName:s.name, name:s.name });
  };
}

/* منع Electron من فتح الملفات لو انفلتت بالغلط خارج منطقة الإفلات */
['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => { if(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); }));

/* ================= Events: lists & drawer ================= */
$('sceneList').addEventListener('click', e => { const r = e.target.closest('.scene'); if(r) switchScene(r.dataset.id); });
$('sceneList').addEventListener('dblclick', e => { const r = e.target.closest('.scene'); if(r){ switchScene(r.dataset.id); renameDlg(); } });
function renameDlg(){ const sc = cur(); askName(t('renameScene'), sc.name, t('save'), v => { sc.name = v; renderScenes(); renderProps(); persist(); }); }
const addSceneDlg = () => askName(t('newSceneTitle'), `${t('newSceneName')} ${S.scenes.length + 1}`, t('create'), createScene);
$('addScene').onclick = addSceneDlg;
$('scDel').onclick = delScene;
$('scUp').onclick = () => moveScene(-1); $('scDown').onclick = () => moveScene(1);
$('srcDel').onclick = () => { const it = selItem(); if(it) confirmRemoveItem(it.id); };
$('srcUp').onclick = () => { const it = selItem(); if(it) moveLayer(it.id, 1); };
$('srcDown').onclick = () => { const it = selItem(); if(it) moveLayer(it.id, -1); };
const openDrawer = () => { $('drawer').classList.add('open'); renderProps(); };
const closeDrawer = () => $('drawer').classList.remove('open');
$('openProps').onclick = () => $('drawer').classList.contains('open') ? closeDrawer() : openDrawer();
$('srcProps').onclick = openDrawer; $('closeDrawer').onclick = closeDrawer;

$('srcList').addEventListener('click', e => {
  const r = e.target.closest('.src'); if(!r) return; const it = cur().items.find(i => i.id === r.dataset.id); if(!it) return;
  const a = e.target.closest('button'), act = a && a.dataset.a;
  if(act === 'vis') setVisible(it, !it.visible);
  else if(act === 'lock'){ it.locked = !it.locked; renderSources(); persist(); }
  else select(it.id);
});
$('srcList').addEventListener('dblclick', e => { const r = e.target.closest('.src'); if(r && !e.target.closest('button')){ select(r.dataset.id); openDrawer(); } });
$('dkScenes').addEventListener('pointerdown', () => { lastDock = 'scenes'; }, true);
$('dkSources').addEventListener('pointerdown', () => { lastDock = 'sources'; }, true);
$('sceneList').addEventListener('contextmenu', e => {
  e.preventDefault(); lastDock = 'scenes'; const r = e.target.closest('.scene');
  if(r){ switchScene(r.dataset.id); ctxMenu(e.clientX, e.clientY, sceneMenu(cur())); }
  else ctxMenu(e.clientX, e.clientY, [{ label:t('addScene'), icon:'plus', run:addSceneDlg }]);
});
$('srcList').addEventListener('contextmenu', e => {
  e.preventDefault(); lastDock = 'sources'; const r = e.target.closest('.src'), it = r && cur().items.find(i => i.id === r.dataset.id);
  if(it){ select(it.id); ctxMenu(e.clientX, e.clientY, itemMenu(it)); }
  else ctxMenu(e.clientX, e.clientY, [{ label:t('addSource'), icon:'plus', sub:addItems() }]);
});
/* ===== v4.0: سحب وإفلات العناصر لإعادة ترتيب الطبقات (سلس + خط مؤشر + أنيميشن) ===== */
(function(){
  const list = $('srcList'); let st = null, justDragged = false;
  const topRows = () => [...list.querySelectorAll('.src:not(.nested)')];
  function flipRender(){
    const before = new Map(); list.querySelectorAll('.src').forEach(r => before.set(r.dataset.id, r.getBoundingClientRect().top));
    renderSources();
    list.querySelectorAll('.src').forEach(r => {
      const b = before.get(r.dataset.id); if(b == null) return;
      const d = b - r.getBoundingClientRect().top; if(!d) return;
      r.style.transition = 'none'; r.style.transform = `translateY(${d}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { r.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; r.style.transform = ''; setTimeout(() => { r.style.transition = ''; }, 260); }));
    });
  }
  function clearMarks(){ list.querySelectorAll('.drop-before,.drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after')); }
  function target(y){
    const rows = topRows().filter(r => r.dataset.id !== st.id); if(!rows.length) return null;
    for(const r of rows){ const b = r.getBoundingClientRect(); if(y < b.top + b.height / 2) return { row:r, after:false }; }
    return { row:rows[rows.length - 1], after:true };
  }
  function finish(commit){
    document.removeEventListener('pointermove', onMove, true); document.removeEventListener('pointerup', onUp, true); document.removeEventListener('keydown', onKey, true);
    cancelAnimationFrame(st.raf);
    if(st.ghost) st.ghost.remove(); document.body.classList.remove('sx-dragging');
    const src = list.querySelector(`.src[data-id="${st.id}"]`); if(src) src.classList.remove('sx-moving');
    clearMarks();
    if(st.active && commit && st.tg){
      const a = cur().items, i = a.findIndex(x => x.id === st.id), tIdx = a.findIndex(x => x.id === st.tg.row.dataset.id);
      if(i >= 0 && tIdx >= 0){
        const [x] = a.splice(i, 1); let j = a.findIndex(y => y.id === st.tg.row.dataset.id);
        // القائمة معروضة بالعكس: «فوق» الصف = بعده في المصفوفة
        a.splice(st.tg.after ? j : j + 1, 0, x); flipRender(); persist();
      }
    }
    if(st.active){ justDragged = true; setTimeout(() => { justDragged = false; }, 0); }
    st = null;
  }
  function onKey(e){ if(e.key === 'Escape'){ e.preventDefault(); finish(false); } }
  function tick(){
    if(!st) return;
    const lb = list.getBoundingClientRect(), y = st.y, edge = 34;
    if(y < lb.top + edge) list.scrollTop -= Math.ceil((lb.top + edge - y) / 3);
    else if(y > lb.bottom - edge) list.scrollTop += Math.ceil((y - (lb.bottom - edge)) / 3);
    st.raf = requestAnimationFrame(tick);
  }
  function onMove(e){
    if(!st) return; st.y = e.clientY;
    if(!st.active){
      if(Math.abs(e.clientY - st.y0) < 5 && Math.abs(e.clientX - st.x0) < 5) return;
      st.active = true; const r = list.querySelector(`.src[data-id="${st.id}"]`); if(!r){ finish(false); return; }
      const b = r.getBoundingClientRect(), g = r.cloneNode(true);
      g.classList.add('sx-ghost'); g.style.width = b.width + 'px'; g.style.left = b.left + 'px'; g.style.top = b.top + 'px'; st.dy = st.y0 - b.top; st.left = b.left;
      document.body.appendChild(g); st.ghost = g; r.classList.add('sx-moving'); document.body.classList.add('sx-dragging');
      select(st.id); st.raf = requestAnimationFrame(tick);
    }
    st.ghost.style.top = (e.clientY - st.dy) + 'px';
    const tg = target(e.clientY); clearMarks(); st.tg = tg;
    if(tg) tg.row.classList.add(tg.after ? 'drop-after' : 'drop-before');
  }
  function onUp(){ finish(true); }
  list.addEventListener('pointerdown', e => {
    if(e.button !== 0 || st) return; const r = e.target.closest('.src'); if(!r || r.classList.contains('is-audio') || r.classList.contains('nested') || e.target.closest('button')) return;
    st = { id:r.dataset.id, x0:e.clientX, y0:e.clientY, y:e.clientY, active:false, tg:null };
    document.addEventListener('pointermove', onMove, true); document.addEventListener('pointerup', onUp, true); document.addEventListener('keydown', onKey, true);
  });
  list.addEventListener('click', e => { if(justDragged){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
})();

$('tabProps').addEventListener('input', e => {
  const el = e.target, sc = cur();
  if(el.dataset.lv){ onVolInput(e); return; }
  if(el.dataset.s){ const k = el.dataset.s; if(k === 'name') sc.name = el.value; else sc.bg[k === 'bg0' ? 0 : 1] = el.value; renderScenes(); persist(); return; }
  const k = el.dataset.k, it = selItem(); if(!k || !it) return;
  let v = el.type === 'checkbox' ? el.checked : (el.type === 'number' || el.type === 'range') ? (parseFloat(el.value) || 0) : el.value;
  if(el.tagName === 'SELECT' && k === 'weight') v = parseInt(v, 10);
  if(it.type === 'chat' && k === 'url'){ it.url = v; it.chan = window.SEChatSrc ? SEChatSrc.parse(v) : ''; persist(); return; }
  if(it.type === 'chat' && k === 'size') v = Math.max(10, Math.min(120, v));
  if(k === 'w' || k === 'h') v = Math.max(10, v);
  if(k === 'dur') v = Math.max(0, v);
  it[k] = v; if(el.type === 'range' && el.nextElementSibling) el.nextElementSibling.textContent = Math.round(v);
  if(k === 'name'){ $('drawerTitle').textContent = v || t(it.type); renderSources(); renderMixerSoon(); }
  if(k === 'vol'){ setVol(it, v); }
  if(k === 'loop'){ const m = mediaR[it.id]; if(m) m.el.loop = !!v; }
  if(k === 'deviceId'){ it.deviceName = el.selectedOptions[0] ? el.selectedOptions[0].textContent : ''; }
  if(it.type === 'cam' && k === 'deviceId'){ stopCap(it.id); capFailed.delete(it.id); it.ratioSet = false; syncCaps(); }
  if(it.type === 'mic' && ['deviceId', 'echo', 'noise', 'agc'].includes(k)){ liveFail.delete(it.id); syncLive(); }
  updateSel(); persist();
});
$('tabProps').addEventListener('click', e => {
  const p = e.target.closest('[data-preset]'); if(p){ const sc = cur(); sc.bg = PRESETS[+p.dataset.preset].slice(); renderScenes(); renderProps(); persist(); return; }
  const a = e.target.closest('[data-act]'); if(!a) return; const act = a.dataset.act, it = selItem();
  if(act === 'dupScene') dupScene(); else if(act === 'delScene') delScene();
  else if(!it) return;
  else if(act === 'fwd') moveLayer(it.id, 1); else if(act === 'bwd') moveLayer(it.id, -1); else if(act === 'delItem') confirmRemoveItem(it.id);
  else if(act === 'fitScr'){ fitItem(it); syncGeom(); updateSel(); persist(); }
  else if(act === 'centerIt'){ it.x = Math.round((CW - it.w) / 2); it.y = Math.round((CH - it.h) / 2); syncGeom(); updateSel(); persist(); }
  else if(act === 'changeSrc'){ if(it.type === 'cam') cameraDialog(it.id); else captureDialog(it.type, it.id); }
  else if(act === 'test') toggleTest(it, a.dataset.tm);
  else if(act === 'openSite'){ const u = normUrl(it.url); if(!u){ toast(t('eBadUrl')); return; } it.url = u; liveFail.delete(it.id); if(!it.visible) it.visible = true; dropLiveCap('site:' + u); teardownLive(it.id); renderSources(); renderProps(); syncLive(); persist(); }
});
$('dkMixer').addEventListener('click', e => {
  const a = e.target.closest('[data-a]'); if(!a) return; const act = a.dataset.a;
  const row = a.closest('[data-id]'), it = row && cur().items.find(i => i.id === row.dataset.id); if(!it) return;
  if(act === 'mute'){ it.muted = !it.muted; applyVol(it); renderMixer(); persist(); }
  else if(act === 'gear') gearDialog(it.id);
  else if(act === 'play'){ playing[it.id] = !wantPlay(it, cur()); reconcile(); }
  else if(act === 'trig'){ const p = parentOf(it) || it; setVisible(p, !p.visible); }
  else if(act === 'test') toggleTest(it, a.dataset.tm);
});
$('dkMixer').addEventListener('input', onVolInput);
$('dlgB').addEventListener('input', onVolInput);

/* ================= Preview: select / move / resize ================= */
function fitPreview(){
  const r = $('stage').getBoundingClientRect(); let w = r.width - 24, h = w * 9 / 16; if(h > r.height - 24){ h = r.height - 24; w = h * 16 / 9; }
  $('pv').style.width = Math.max(100, w) + 'px'; $('pv').style.height = Math.max(56, h) + 'px';
}
new ResizeObserver(fitPreview).observe($('stage')); fitPreview();
function updateSel(){
  const it = selItem(), el = $('sel'); if(!it || noVisual(it)){ el.hidden = true; return; }
  el.hidden = false; el.classList.toggle('keep', keepR(it));
  el.style.left = it.x / 12.8 + '%'; el.style.top = it.y / 7.2 + '%'; el.style.width = it.w / 12.8 + '%'; el.style.height = it.h / 7.2 + '%';
}
const toCanvas = e => { const r = cv.getBoundingClientRect(); return { x:(e.clientX - r.left) * CW / r.width, y:(e.clientY - r.top) * CH / r.height, k:CW / r.width }; };
let drag = null;
$('pv').addEventListener('pointerdown', e => {
  if(e.button !== 0) return; lastDock = 'sources';
  const p = toCanvas(e), hd = e.target.dataset && e.target.dataset.h; let it;
  if(hd){ it = selItem(); if(!it) return; drag = { mode:'resize', hd, p, o:{ x:it.x, y:it.y, w:it.w, h:it.h }, it }; }
  else {
    it = hitItem(p, true);
    if(!it){ if(sel) select(null); return; }
    if(sel !== it.id) select(it.id);
    drag = { mode:'move', p, o:{ x:it.x, y:it.y }, it };
  }
  e.preventDefault();
});
function hitItem(p, skipLocked){
  const items = cur().items;
  for(let i = items.length - 1; i >= 0; i--){ const c = items[i]; if(!noVisual(c) && c.visible && !(skipLocked && c.locked) && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) return c; }
  return null;
}
$('pv').addEventListener('contextmenu', e => {
  e.preventDefault(); lastDock = 'sources'; const it = hitItem(toCanvas(e), false);
  if(it){ select(it.id); ctxMenu(e.clientX, e.clientY, itemMenu(it)); }
  else ctxMenu(e.clientX, e.clientY, [{ label:t('addSource'), icon:'plus', sub:addItems() }, { sep:1 }, { label:t('sceneProps'), icon:'sliders', run:() => { select(null); openDrawer(); } }]);
});
$('pv').addEventListener('dblclick', e => { if(selItem() && !(e.target.dataset && e.target.dataset.h)) openDrawer(); });
/* v7.6: سحب/تغيير حجم العنصر بدون تأخير. قبل: الإطار (مربع التحديد) يتحرك فوراً مع الماوس، أما محتوى العنصر على الكانفس فكان يُرسم بموعد المؤقت (30 مرة/ث، وأثناء البث 15 مرة/ث للمعاينة) فيتأخر خلف الإطار.
   الآن: الموضع يُحسب مرة لكل إطار شاشة (rAF) ويُرسم الكانفس مباشرة في نفس اللحظة مع مربع التحديد، فيتحركان معاً بنفس الإطار. */
let dragPt = null, dragRaf = 0;
function previewNow(){ try{ const f = frames; renderFrame(); frames = f; }catch(e){} }
function dragApply(){
  dragRaf = 0; if(!drag || !dragPt) return; const p = toCanvas(dragPt), dx = p.x - drag.p.x, dy = p.y - drag.p.y, it = drag.it, o = drag.o;
  if(drag.mode === 'move'){
    let nx = Math.round(o.x + dx), ny = Math.round(o.y + dy), th = 7 * p.k;
    for(const c of [0, (CW - it.w) / 2, CW - it.w]) if(Math.abs(nx - c) < th) nx = Math.round(c);
    for(const c of [0, (CH - it.h) / 2, CH - it.h]) if(Math.abs(ny - c) < th) ny = Math.round(c);
    it.x = nx; it.y = ny;
  } else {
    const hd = drag.hd, keep = keepR(it) || (RATIO.has(it.type) && dragPt.shift), ratio = o.w / o.h;
    let nw = o.w, nh = o.h;
    if(hd.includes('e')) nw = o.w + dx; if(hd.includes('w')) nw = o.w - dx;
    if(hd.includes('s')) nh = o.h + dy; if(hd.includes('n')) nh = o.h - dy;
    nw = Math.max(20, nw); nh = Math.max(20, nh); if(keep) nh = nw / ratio;
    it.w = Math.round(nw); it.h = Math.round(nh);
    it.x = hd.includes('w') ? Math.round(o.x + o.w - it.w) : o.x; it.y = hd.includes('n') ? Math.round(o.y + o.h - it.h) : o.y;
  }
  updateSel(); previewNow(); syncGeom();
}
window.addEventListener('pointermove', e => {
  if(!drag) return; dragPt = { clientX:e.clientX, clientY:e.clientY, shift:e.shiftKey };
  if(!dragRaf) dragRaf = requestAnimationFrame(dragApply);
}, { passive:true });
window.addEventListener('pointerup', () => { if(drag){ if(dragRaf){ cancelAnimationFrame(dragRaf); dragApply(); } drag = null; dragPt = null; persist(); } });
window.addEventListener('keydown', e => {
  if(e.key === 'Escape'){ closeCtx(); closeDlg(); $('ov').classList.remove('open'); return; }
  if(document.querySelector('.overlay.open')) return;
  if((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyZ' || e.code === 'KeyY')){   // e.code يشتغل مع أي لغة كيبورد (عربي/إنجليزي)
    const te = e.target, ty = te && te.tagName === 'INPUT' ? String(te.type || 'text').toLowerCase() : '';
    const typing = (te && (te.tagName === 'TEXTAREA' || te.isContentEditable)) || (ty && !['checkbox', 'radio', 'range', 'button', 'color', 'file'].includes(ty));
    if(!typing && !drag){ e.preventDefault(); if(e.code === 'KeyY' || e.shiftKey) redo(); else undo(); }
    return;
  }
  const tg = e.target.tagName; if(tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
  const it = selItem();
  if(e.key === 'Delete'){ if(lastDock === 'scenes') delScene(); else if(it) confirmRemoveItem(it.id); return; }
  if(e.key === 'F2'){ e.preventDefault(); if(lastDock === 'scenes') renameDlg(); else if(it) renameItem(it.id); return; }
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd'){ e.preventDefault(); if(lastDock === 'scenes') dupScene(); else if(it) dupItem(it.id); return; }
  if(it && !noVisual(it) && !it.locked && e.key.startsWith('Arrow')){ const s = e.shiftKey ? 10 : 1; if(e.key === 'ArrowLeft') it.x -= s; if(e.key === 'ArrowRight') it.x += s; if(e.key === 'ArrowUp') it.y -= s; if(e.key === 'ArrowDown') it.y += s; updateSel(); syncGeom(); persist(); e.preventDefault(); return; }
  if(/^[1-9]$/.test(e.key) && S.scenes[+e.key - 1]) switchScene(S.scenes[+e.key - 1].id);
});

/* ================= Settings & language ================= */
let settings = { outDev:'', micDev:'', autoQ:true, kickUrl:'', kickKey:'', mic:false, bitrate:8000, res:1080, fps:30, enc:'veryfast', rc:'cbr', kf:1, ll:1, abr:160, ach:2, hw:'auto' };
function toast(msg, ms = 3500){ const el = $('toast'); el.textContent = msg; el.style.display = 'block'; clearTimeout(el._t); el._t = setTimeout(() => el.style.display = 'none', ms); }

/* ================= v8.1: إشعارات احترافية (بطاقة + حل مقترح + «لا تُظهر هذه الرسالة مرة أخرى») ================= */
Object.assign(I18N.ar, {
  noteMute:'لا تُظهر هذه الرسالة مرة أخرى', noteClose:'إغلاق', noteOpenQ:'فتح جودة البث', noteFix:'إصلاح تلقائي', noteHow:'الحل المقترح',
  nChipGot:'المستلم', nChipCpu:'المعالج', nChipEnc:'الترميز', nChipList:'قائمة Kick', nEncHw:'كرت الشاشة', nEncCpu:'المعالج',
  nFpsT:'Kick تستلم {rate} إطار/ث فقط بدل {fps}',
  nFpsB:'لن يرى المشاهدون {q} إلا عندما تصل Kick إطارات {fps} بثبات. {why}',
  nFpsWhyCpu:'السبب: المعالج مشغول ({cpu}%).', nFpsWhyOther:'السبب: رسم المشهد أو النافذة لا يلحق الإطارات (المعالج {cpu}%).',
  nTipHw:'فعّل «تسريع بكرت الشاشة» من جودة البث (يريّح المعالج)', nTipTry:'جرّب {a} أو {b}', nTipClose:'أغلق البرامج والألعاب الثقيلة', nTipPreset:'أو اختر preset أسرع',
  nCpuT:'جهازك لا يلحق ترميز {res}', nCpuB:'المعالج {cpu}%. البرنامج يخفّف الإطارات تلقائياً حتى لا يكبر التأخير.',
  nNetT:'الإنترنت لا يلحق إرسال {want} kbps', nNetB:'المُرسَل فعلياً حوالي {kbps} kbps.',
  nNetTip1:'نزّل الـ Bitrate إلى نحو {sug} kbps', nNetTip2:'أو شغّل 30 إطار', nNetTip3:'سرعة الرفع لازم تزيد عن الـ Bitrate بـ 30% على الأقل',
  nVokT:'{q} ظاهرة في Kick', nVokB:'يراها المشاهدون في قائمة الجودة (الكمبيوتر والهاتف).',
  nVbadT:'{q} غير ظاهرة في Kick بعد', nVbadTop:'أعلى جودة ظاهرة الآن: {top}.', nVbadFps:'{h}p ظاهرة لكن بـ {got} إطار فقط.',
  nVbadTip1:'اضغط «إصلاح تلقائي» ليكتشف البرنامج السبب ويصلحه', nVbadTip2:'Kick تحتاج حتى دقيقتين بعد بدء البث لتجهيز الجودات',
  nVnoT:'تعذّر فحص قائمة الجودة في Kick', nVnoB:'تأكد من ربط حساب Kick من الإعدادات ثم أعد الفحص من جودة البث.',
  nDelayT:'التأخير يزيد', nDelayB:'الجهاز لا يلحق ترميز هذه الدقة. نزّل الدقة أو الـ Bitrate أو اختر preset أسرع.',
  nResetMuted:'إظهار الرسائل المخفية'
});
Object.assign(I18N.en, {
  noteMute:"Don't show this message again", noteClose:'Close', noteOpenQ:'Open stream quality', noteFix:'Auto-fix', noteHow:'Suggested fix',
  nChipGot:'Received', nChipCpu:'CPU', nChipEnc:'Encoder', nChipList:'Kick list', nEncHw:'Graphics card', nEncCpu:'CPU',
  nFpsT:'Kick is receiving only {rate} fps instead of {fps}',
  nFpsB:'Viewers will not see {q} until Kick receives a steady {fps} fps. {why}',
  nFpsWhyCpu:'Cause: the CPU is busy ({cpu}%).', nFpsWhyOther:'Cause: scene drawing or the window cannot keep up (CPU {cpu}%).',
  nTipHw:'Turn on "Graphics-card encoding" in Stream quality (frees the CPU)', nTipTry:'Try {a} or {b}', nTipClose:'Close heavy programs and games', nTipPreset:'or pick a faster preset',
  nCpuT:'Your PC cannot keep up with {res}', nCpuB:'CPU {cpu}%. The app drops frames automatically so the delay does not keep growing.',
  nNetT:'Your internet cannot keep up with {want} kbps', nNetB:'Actually sent: about {kbps} kbps.',
  nNetTip1:'Lower the bitrate to about {sug} kbps', nNetTip2:'or use 30 fps', nNetTip3:'Your upload speed must be at least 30% above the bitrate',
  nVokT:'{q} is showing on Kick', nVokB:'Viewers see it in the quality list (PC and phone).',
  nVbadT:'{q} is not showing on Kick yet', nVbadTop:'Highest quality showing now: {top}.', nVbadFps:'{h}p shows but at {got} fps only.',
  nVbadTip1:'Press "Auto-fix" and the app finds the cause and fixes it', nVbadTip2:'Kick can take up to two minutes after going live to prepare the qualities',
  nVnoT:'Could not check Kick\'s quality list', nVnoB:'Make sure your Kick account is linked in Settings, then check again from Stream quality.',
  nDelayT:'Delay is growing', nDelayB:'Your PC cannot keep up with this resolution. Lower the resolution or bitrate, or pick a faster preset.',
  nResetMuted:'Show hidden messages'
});
const NOTE_LS = 'sx_note_mute';
const noteMutes = () => { try { return JSON.parse(localStorage.getItem(NOTE_LS) || '{}') || {}; } catch(e){ return {}; } };
const noteMutedCount = () => Object.keys(noteMutes()).length;
function noteSetMute(k, on){ const m = noteMutes(); if(on) m[k] = 1; else if(k) delete m[k]; else Object.keys(m).forEach(x => delete m[x]); try{ localStorage.setItem(NOTE_LS, JSON.stringify(m)); }catch(e){} try{ window.SQK && SQK.paint(); }catch(e){} }
function noteDismiss(el){ if(!el || el._gone) return; el._gone = 1; clearTimeout(el._t); el.classList.add('out'); setTimeout(() => { try{ el.remove(); }catch(e){} }, 280); }
const NOTE_SVG = {
  warn:'<path d="M12 3.5 2.6 19.5h18.8L12 3.5z"/><path d="M12 10v4.5M12 17.4v.1"/>',
  bad:'<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
  ok:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.3 9.6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.2M12 7.9v.1"/>'
};
/* o: { id, tone: warn|bad|ok|info, title, body, chips:[[label,value]], tips:[text], ms, primary:{label, fn}, mutable (افتراضي true) } */
function notify(o){
  try{
    if(!o) return null;
    if(o.id && o.mutable !== false && noteMutes()[o.id]) return null;
    let host = $('notes'); if(!host){ host = document.createElement('div'); host.id = 'notes'; document.body.appendChild(host); }
    if(o.id) host.querySelectorAll('.note[data-id="' + o.id + '"]').forEach(x => x.remove());
    while(host.children.length >= 3) host.firstChild.remove();
    const tone = NOTE_SVG[o.tone] ? o.tone : 'warn', ms = o.ms || 16000;
    const el = document.createElement('div'); el.className = 'note n-' + tone; el.setAttribute('role', 'alert'); if(o.id) el.dataset.id = o.id;
    const chips = (o.chips || []).filter(c => c && c[1] != null && c[1] !== '').map(c => `<div class="n-chip"><small>${esc(c[0])}</small><b dir="auto">${esc(c[1])}</b></div>`).join('');
    const tips = (o.tips || []).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
    el.innerHTML = `<div class="n-main"><span class="n-ic"><svg viewBox="0 0 24 24">${NOTE_SVG[tone]}</svg></span>`
      + `<div class="n-txt"><b class="n-t">${esc(o.title || '')}</b>${o.body ? `<p class="n-b">${esc(o.body)}</p>` : ''}</div>`
      + `<button type="button" class="n-x" data-n="x" aria-label="${esc(t('noteClose'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`
      + (chips ? `<div class="n-chips">${chips}</div>` : '')
      + (tips ? `<div class="n-tips"><small>${esc(t('noteHow'))}</small><ul>${tips}</ul></div>` : '')
      + `<div class="n-acts">${o.primary ? `<button type="button" class="n-btn n-pri" data-n="go">${esc(o.primary.label)}</button>` : ''}`
      + (o.id && o.mutable !== false ? `<button type="button" class="n-btn n-mute" data-n="mute">${esc(t('noteMute'))}</button>` : '') + `</div>`
      + `<i class="n-bar" style="animation-duration:${ms}ms"></i>`;
    el.onclick = e => {
      const b = e.target.closest('[data-n]'); if(!b) return;
      if(b.dataset.n === 'mute'){ noteSetMute(o.id, true); noteDismiss(el); }
      else if(b.dataset.n === 'go'){ noteDismiss(el); try{ o.primary.fn(); }catch(err){} }
      else noteDismiss(el);
    };
    const arm = () => { clearTimeout(el._t); el._t = setTimeout(() => noteDismiss(el), ms); el.classList.remove('hold'); };
    el.onmouseenter = () => { clearTimeout(el._t); el.classList.add('hold'); }; el.onmouseleave = arm;
    host.appendChild(el); arm(); return el;
  }catch(e){ try{ toast(o && o.title || '', 6000); }catch(_){} return null; }
}
function fillForm(){ $('kUrl').value = settings.kickUrl; $('kKey').value = settings.kickKey; $('bitrate').value = String(settings.bitrate); try{ fixIngestFields(); settings.kickUrl = $('kUrl').value.trim(); settings.kickKey = $('kKey').value.trim(); }catch(e){} }
function buildBitrate(){ if(window.SQ) return SQ.buildBitrate(); const v = $('bitrate').value || String(settings.bitrate); $('bitrate').innerHTML = [[1500, 'brL'], [2500, 'brN'], [3500, 'brG'], [4500, 'brH'], [6000, 'brV']].map(([n, k]) => `<option value="${n}">${n} kbps - ${t(k)}</option>`).join(''); $('bitrate').value = v; }
function applyLook(){
  const d = document.documentElement; d.lang = lang; d.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
}
function applyI18n(){
  document.querySelectorAll('[data-i]').forEach(el => el.textContent = t(el.dataset.i));
  document.querySelectorAll('[data-tt]').forEach(el => el.title = t(el.dataset.tt));
  buildBitrate(); renderGo(); renderStatus(); renderChip(); renderHk(); renderTrUi(); $('stTitle').textContent = t(MT[curTab]);
  if(window.onSettingsPage) window.onSettingsPage(curTab);
}
$('langSeg').onclick = e => { const b = e.target.closest('[data-lang]'); if(!b) return; lang = b.dataset.lang; LS.set('se_lang', lang); applyLook(); applyI18n(); renderAll(); };
let theme = LS.get('se_theme', 'dark'); if(theme !== 'light') theme = 'dark';   // dark | light
function resolvedTheme(){ return theme; }
function applyTheme(animate){
  const root = document.documentElement;
  if(animate){ root.classList.add('theme-anim'); clearTimeout(applyTheme._t); applyTheme._t = setTimeout(() => root.classList.remove('theme-anim'), 350); }
  root.dataset.theme = resolvedTheme();
  document.querySelectorAll('#themeSeg [data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === theme));
}
$('themeSeg').onclick = e => { const b = e.target.closest('[data-th]'); if(!b) return; theme = b.dataset.th; LS.set('se_theme', theme); applyTheme(true); };

let guides = LS.get('se_guides', '0') === '1';
function applyGuides(){ document.body.classList.toggle('guides', guides); $('guidesBtn').classList.toggle('on', guides); }
$('guidesBtn').onclick = () => { guides = !guides; LS.set('se_guides', guides ? '1' : '0'); applyGuides(); };

const DOCK_DEF = clamp(Math.round(innerHeight * 0.4), 270, 440); let dockH = parseInt(LS.get('se_dockh3', String(DOCK_DEF)), 10); if(!(dockH >= 140 && dockH <= 700)) dockH = DOCK_DEF;
function applyDock(){ document.documentElement.style.setProperty('--dock-h', dockH + 'px'); }
(() => {
  const sp = $('split');
  sp.addEventListener('pointerdown', e => {
    e.preventDefault(); const y0 = e.clientY, h0 = dockH; sp.setPointerCapture(e.pointerId); sp.classList.add('drag');
    sp.onpointermove = ev => { dockH = clamp(h0 - (ev.clientY - y0), 140, Math.max(160, Math.round(innerHeight * 0.75))); applyDock(); };
    sp.onpointerup = () => { sp.onpointermove = null; sp.onpointerup = null; sp.classList.remove('drag'); LS.set('se_dockh3', String(Math.round(dockH))); };
  });
  sp.addEventListener('dblclick', () => { dockH = DOCK_DEF; applyDock(); LS.set('se_dockh3', String(DOCK_DEF)); });
})();

/* ===== v3.5: تبديل أماكن المربعات (المشاهد · الجلسة · العناصر · الخلاط) =====
   اسحب عنوان أي مربع وأفلته على مربع ثاني: يتبدّل مكانهما فقط (لا تغيير في الأحجام). الترتيب محفوظ. */
(() => {
  const DEF = ['dkScenes', 'dkSources', 'dkMixer'], box = document.querySelector('.docks'); if(!box) return;
  const el = id => document.getElementById(id);
  let order = DEF.slice();
  try { const s = JSON.parse(LS.get('se_dock_order4', 'null')); if(Array.isArray(s) && s.length === DEF.length && DEF.every(x => s.includes(x))) order = s; } catch(e) {}
  function apply(){
    DEF.forEach(id => { el(id).style.gridArea = ''; });
    const grid = getComputedStyle(box).display === 'grid';
    const areas = grid ? DEF.map(id => getComputedStyle(el(id)).gridArea) : null;
    order.forEach((id, i) => { box.appendChild(el(id)); if(grid && areas[i] && areas[i] !== 'auto / auto / auto / auto') el(id).style.gridArea = areas[i]; });
  }
  apply(); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(apply, 150); });
  DEF.forEach(id => {
    const d = el(id), h = d.querySelector('.dock-head'); if(!h) return; h.title = t('dkDragTip');
    h.addEventListener('pointerdown', e => {
      if(e.button !== 0 || e.target.closest('button,select,input,label,a')) return;
      const x0 = e.clientX, y0 = e.clientY; let on = false, tgt = null;
      const move = ev => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if(!on){ if(Math.hypot(dx, dy) < 6) return; on = true; d.classList.add('dragging'); document.body.classList.add('dock-moving'); d.style.pointerEvents = 'none'; }
        d.style.transform = `translate(${dx}px,${dy}px)`;
        const hit = document.elementsFromPoint(ev.clientX, ev.clientY).map(n => n.closest && n.closest('.docks > .dock')).find(n => n && n !== d && DEF.includes(n.id));
        if(tgt !== hit){ if(tgt) tgt.classList.remove('swap-target'); tgt = hit || null; if(tgt) tgt.classList.add('swap-target'); }
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if(!on) return;
        d.classList.remove('dragging'); d.style.transform = ''; d.style.pointerEvents = ''; document.body.classList.remove('dock-moving');
        if(tgt){ tgt.classList.remove('swap-target'); const i = order.indexOf(d.id), j = order.indexOf(tgt.id); [order[i], order[j]] = [order[j], order[i]]; LS.set('se_dock_order4', JSON.stringify(order)); apply(); }
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  });
})();

/* ===== v3.6: تكبير وتصغير كل شيء بالسحب =====
   - الفاصل بين شات Kick والمعاينة، والفاصل بين المعاينة ولوحة التحكم (عرض الأعمدة)
   - الفاصل الأفقي بين المعاينة والمربعات السفلية (ارتفاع)
   - حافة كل مربع من (المشاهد · العناصر · الخلاط · الجلسة) تغيّر عرضه على حساب جاره
   دبل-كليك على أي فاصل = الحجم الافتراضي. كل شيء محفوظ. */
(() => {
  const root = document.documentElement, st = document.querySelector('.studio');
  const num = (k, d, lo, hi) => { const v = parseFloat(LS.get(k, '')); return v >= lo && v <= hi ? v : d; };
  const RZ = [
    { el: 'kickResz', v: '--kick-w', key: 'se_w_kick', def: null, lo: 240, hi: 760, sign: 1 },
    { el: 'sideResz', v: '--side-w', key: 'se_w_side', def: null, lo: 220, hi: 620, sign: -1 }
  ];
  RZ.forEach(r => {
    const h = document.getElementById(r.el); if(!h) return;
    const cur = () => parseFloat(getComputedStyle(root).getPropertyValue(r.v)) || 320;
    const saved = num(r.key, 0, r.lo, r.hi); if(saved) root.style.setProperty(r.v, saved + 'px');
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('dock-sizing');
      const x0 = e.clientX, w0 = cur();
      h.onpointermove = ev => { root.style.setProperty(r.v, clamp(w0 + (ev.clientX - x0) * r.sign, r.lo, Math.min(r.hi, innerWidth * 0.45)) + 'px'); };
      h.onpointerup = () => { h.onpointermove = h.onpointerup = null; h.classList.remove('drag'); document.body.classList.remove('dock-sizing'); LS.set(r.key, String(Math.round(cur()))); };
    });
    h.addEventListener('dblclick', () => { root.style.removeProperty(r.v); LS.set(r.key, ''); });
  });

  /* v3.7: لوحة التحكم (فوق) + الجلسة (تحت): فاصل أفقي لتغيير نسبة الارتفاع */
  { const sp = document.getElementById('sideSplit'), cp = document.getElementById('ctrlPanel'), ss = document.getElementById('dkSession'), side = document.getElementById('workSide');
    if(sp && cp && ss && side){
      let r = parseFloat(LS.get('se_side_split', '0.5')); if(!(r >= .2 && r <= .8)) r = .5;
      const paint = () => { cp.style.flex = r + ' 1 0'; ss.style.flex = (1 - r) + ' 1 0'; };
      paint();
      sp.addEventListener('pointerdown', e => {
        e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('drag'); document.body.classList.add('dock-sizing-v');
        const y0 = e.clientY, r0 = r, tot = cp.getBoundingClientRect().height + ss.getBoundingClientRect().height;
        sp.onpointermove = ev => { r = clamp(r0 + (ev.clientY - y0) / tot, .2, .8); paint(); };
        sp.onpointerup = () => { sp.onpointermove = sp.onpointerup = null; sp.classList.remove('drag'); document.body.classList.remove('dock-sizing-v'); LS.set('se_side_split', String(r.toFixed(3))); };
      });
      sp.addEventListener('dblclick', () => { r = .5; paint(); LS.set('se_side_split', '0.5'); });
    } }
  const box = document.querySelector('.docks'); if(!box) return;
  const IDS = ['dkScenes', 'dkSources', 'dkMixer'], el = id => document.getElementById(id);
  let W = {}; try { W = JSON.parse(LS.get('se_dock_w4', '{}')) || {}; } catch(e) {}
  const wt = id => (W[id] >= .3 && W[id] <= 6) ? W[id] : 1;
  const paint = () => IDS.forEach(id => el(id).style.setProperty('--w', wt(id)));
  paint();
  IDS.forEach(id => {
    const d = el(id), g = document.createElement('i'); g.className = 'dresz'; d.appendChild(g);
    /* v3.8: المربع الأخير (الخلاط) له مقبض على حافته الأولى يغيّر عرضه مقابل المربع الذي قبله */
    const startEdge = () => { const nx = d.nextElementSibling; return !(nx && IDS.includes(nx.id)); };
    const syncEdge = () => g.classList.toggle('dresz-s', startEdge());
    syncEdge(); new MutationObserver(syncEdge).observe(box, { childList: true });
    g.addEventListener('dblclick', () => { W = {}; LS.set('se_dock_w4', '{}'); paint(); });
    g.addEventListener('pointerdown', e => {
      const first = startEdge(); const other = first ? d.previousElementSibling : d.nextElementSibling;
      if(!other || !IDS.includes(other.id)) return;
      const A = first ? other : d, B = first ? d : other;   // A قبل B دائماً: السحب باتجاه النص يكبّر A
      e.preventDefault(); e.stopPropagation(); g.setPointerCapture(e.pointerId); g.classList.add('drag'); document.body.classList.add('dock-sizing');
      const sign = getComputedStyle(box).direction === 'rtl' ? -1 : 1, x0 = e.clientX;
      const wa = A.getBoundingClientRect().width, wb = B.getBoundingClientRect().width, a0 = wt(A.id), b0 = wt(B.id), k = (a0 + b0) / (wa + wb), MIN = 110;
      g.onpointermove = ev => {
        const dx = clamp((ev.clientX - x0) * sign, MIN - wa, wb - MIN);
        W[A.id] = +((wa + dx) * k).toFixed(3); W[B.id] = +((wb - dx) * k).toFixed(3); paint();
      };
      g.onpointerup = () => { g.onpointermove = g.onpointerup = null; g.classList.remove('drag'); document.body.classList.remove('dock-sizing'); LS.set('se_dock_w4', JSON.stringify(W)); };
    });
  });
})();

/* صفحات الإعدادات: لكل قسم صفحة كاملة (الأزرار على اليمين). العناوين والأوصاف في settings.js */
const MT = { general:'general', video:'stVideo', encoder:'stEncoder', audio:'audioTab', review:'stReview', kick:'kickTab', hotkeys:'hkTitle', transitions:'transition', private:'privTab', updates:'updTab' };
const PANES = { general:'mGeneral', video:'mVideo', encoder:'mEncoder', audio:'mAudio', review:'mReview', kick:'mKick', hotkeys:'mHotkeys', transitions:'mTransitions', private:'mPrivate', updates:'mUpdates' };
const TAB_ALIAS = { streaming:'kick', dest:'kick', recording:'video', controls:'hotkeys', network:'video' };   // أسماء الصفحات القديمة
let curTab = 'general';
function openSettings(tab){ document.body.classList.remove('k-bigmode'); fillForm(); $('hkGlobal').checked = hkGlobal; mTab(tab || curTab || 'general'); $('ov').classList.add('open'); stopAllTests(); }
function closeSettingsModal(){ if(hkRec) stopRec(); $('ov').classList.remove('open'); }
function mTab(n){
  n = TAB_ALIAS[n] || n;
  if(!PANES[n]) n = 'general'; curTab = n;
  document.querySelectorAll('#mTabs button').forEach(b => b.classList.toggle('on', b.dataset.mtab === n));
  Object.keys(PANES).forEach(k => $(PANES[k]).classList.toggle('on', k === n));
  $('stTitle').textContent = t(MT[n]);
  if(hkRec && n !== 'hotkeys') stopRec(); if(n === 'hotkeys') renderHk();
  $('stScroll').scrollTop = 0;
  if(window.onSettingsPage) window.onSettingsPage(n);
}
document.querySelectorAll('#mTabs button').forEach(b => b.onclick = () => mTab(b.dataset.mtab));
/* ---- transitions UI ---- */
function renderTrUi(){
  $('trGrid').innerHTML = TRS.map(k => `<button class="tr-card ${trCfg.type === k ? 'on' : ''}" data-tr="${k}"><span class="tr-ic ${k}"></span>${esc(t('tr_' + k))}</button>`).join('');
  $('trDur').value = trCfg.dur; $('trDurO').textContent = (trCfg.dur / 1000).toFixed(2) + ' s';
  $('trQuick').innerHTML = TRS.map(k => `<option value="${k}" ${trCfg.type === k ? 'selected' : ''}>${esc(t('tr_' + k))}</option>`).join('');
}
function setTr(k){ if(!TRS.includes(k)) return; trCfg.type = k; LS.set('se_tr', k); renderTrUi(); }
$('trGrid').onclick = e => { const b = e.target.closest('[data-tr]'); if(b) setTr(b.dataset.tr); };
$('trQuick').onchange = e => setTr(e.target.value);
$('trDur').oninput = e => { trCfg.dur = +e.target.value; LS.set('se_trdur', String(trCfg.dur)); $('trDurO').textContent = (trCfg.dur / 1000).toFixed(2) + ' s'; };
$('openSettings').onclick = () => openSettings();
$('closeSettings').onclick = closeSettingsModal;
$('ov').onmousedown = e => { if(e.target === $('ov')) closeSettingsModal(); };
$('eye').onclick = () => { const k = $('kKey'); k.type = k.type === 'password' ? 'text' : 'password'; };

/* v1.4: تصحيح رابط/مفتاح Kick تلقائياً (نفس منطق main.js) */
function normIngest(rawUrl, rawKey){
  const clean = x => String(x || '').replace(/[\s\u200b-\u200f\u202a-\u202e\ufeff]+/g, '');
  let url = clean(rawUrl), key = clean(rawKey).replace(/^\/+/, '');
  if(!url) return { url:'', key };
  if(!/^rtmps?:\/\//i.test(url)) url = 'rtmps://' + url.replace(/^\/+/, '');
  const m = /^(rtmps?):\/\/([^\/:?#]+)(?::(\d+))?(\/[^?#]*)?/i.exec(url);
  if(!m) return { url:url.replace(/\/+$/, ''), key };
  const proto = m[1].toLowerCase(), host = m[2], isIvs = /live-video\.net$/i.test(host);
  let port = m[3] || '', segs = (m[4] || '').split('/').filter(Boolean);
  if(isIvs){
    if(!port && proto === 'rtmps') port = '443';
    if(segs[0] && segs[0].toLowerCase() !== 'app'){ if(!key) key = segs.join('/'); segs = ['app']; }
    else if(segs[0] && segs.length > 1){ if(!key) key = segs.slice(1).join('/'); segs = ['app']; }
    else segs = ['app'];
  }
  return { url: proto + '://' + host + (port ? ':' + port : '') + (segs.length ? '/' + segs.join('/') : ''), key };
}
function fixIngestFields(){
  const n = normIngest($('kUrl').value, $('kKey').value);
  if(n.url !== $('kUrl').value.trim()) $('kUrl').value = n.url;
  if(n.key && n.key !== $('kKey').value.trim()) $('kKey').value = n.key;
}
const collectSettings = () => (fixIngestFields(), { outDev:($('outDevSel') && $('outDevSel').value) || '', micDev:($('micDevSel') && $('micDevSel').value) || '', autoQ:$('autoQ') ? $('autoQ').checked : true, kickUrl:$('kUrl').value.trim(), kickKey:$('kKey').value.trim(), mic:false, bitrate:parseInt($('bitrate').value, 10), res:parseInt($('resSel').value, 10) || 720, fps:parseInt($('fpsSel').value, 10) === 60 ? 60 : 30, enc:$('encSel').value || 'veryfast', rc:$('rcSel').value === 'vbr' ? 'vbr' : 'cbr', kf:parseInt($('kfSel').value, 10) || 1, ll:1, abr:parseInt($('abrSel').value, 10) || 160, ach:$('achSel').value === '1' ? 1 : 2, hw:($('hwOn') && !$('hwOn').checked) ? 'off' : 'auto' });
$('kUrl').addEventListener('change', fixIngestFields);
$('saveBtn').onclick = async () => {
  settings = collectSettings();
  const r = await api.saveSettings(settings);
  if(r.ok){ toast(t('saved')); $('ov').classList.remove('open'); renderChip(); } else toast(t('saveFail') + r.error);
};

/* ================= Streaming (نظام البث والربط مع Kick: نفس المنطق الأصلي بدون تغيير) ================= */
let clipChunks = [], clipMode = false;
let chunkChain = Promise.resolve();
let rec = null, outStream = null, outCv = null, audioCtx = null, micStream = null, live = false, tInt = null, t0 = 0, busy = false;
let statusState = { k:'ready', raw:'' };
function setStatus(k){ statusState = { k, raw:'' }; renderStatus(); }
function setStatusRaw(txt){ statusState = { k:'', raw:txt }; renderStatus(); }
function renderStatus(){ const x = statusState.k ? t(statusState.k) : statusState.raw; $('status').textContent = x; $('cpStatus').textContent = x; }
const setTimer = x => { $('timer').textContent = x; $('cpTimer').textContent = x; const hd = $('hdTimer'); if(hd) hd.textContent = x; };
const isClip = () => !!(window.HomeMode && HomeMode.get() === 'clip');   // v4.1: وضع تصوير مقطع (تسجيل محلي بدون بث)
function renderGo(){ const c = isClip(); $('go').innerHTML = live ? ic('stop', 18) + `<span>${t(c ? 'clipStop' : 'stopStream')}</span>` : ic(c ? 'video' : 'play', 18) + `<span>${t(c ? 'clipStart' : 'startStream')}</span>`; }
function renderChip(){
  const c = $('kickChip'); c.classList.toggle('live', document.body.classList.contains('live')); c.classList.toggle('ready', false);
  $('kickChipT').textContent = document.body.classList.contains('live') ? t('stateLive') : t('stateOff');
}
function fmt(s){ return [s / 3600 | 0, (s / 60 | 0) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':'); }

async function buildAudio(){
  audioCtx = new AudioContext({ sampleRate:48000, latencyHint:'interactive' });   // v5.1: أقل تأخير صوتي
  const dest = audioCtx.createMediaStreamDestination();
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  gain.gain.value = 0; osc.connect(gain); gain.connect(dest); osc.start(); // مسار صوت صامت دايماً
  try{ const m = getMixer(); if(m.ctx.state === 'suspended') m.ctx.resume(); audioCtx.createMediaStreamSource(m.dest.stream).connect(dest); }catch(e){} // صوت الخلاط (الصوتيات والفيديوهات)
  return dest.stream.getAudioTracks()[0];
}

/* الكاميرا والشاشة تُعاد فتحها بدقة البث الجديدة إذا تغيّرت الدقة */
const capKeyNow = () => capDim().join('x') + '@' + (settings.fps === 60 ? 60 : 30);
function refreshCaps(){ let changed = false; Object.keys(streams).forEach(id => { if(streams[id].key !== capKeyNow()){ stopCap(id); changed = true; } }); if(changed){ capFailed.clear(); syncCaps(); } }
function cleanup(){
  try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){}
  rec = null; outHook = null; outCv = null; frameMs = 1000 / 30; capTrack = null; shedLvl = 0; pressLvl = 0;
  if(outStream){ outStream.getTracks().forEach(x => x.stop()); outStream = null; }
  if(micStream){ micStream.getTracks().forEach(x => x.stop()); micStream = null; }
  if(audioCtx){ audioCtx.close().catch(() => {}); audioCtx = null; }
  clearInterval(tInt); live = false; busy = false;
  document.body.classList.remove('live'); setDelay(null);
  renderGo(); $('go').disabled = false; setTimer('00:00:00'); renderChip();
}

/* v8.2: إعادة اتصال تلقائية عند انقطاع غير مقصود (3 محاولات كحد أقصى، بفاصل 3 ث ثم 6 ث ثم 9 ث). ضغط «إيقاف/ابدأ» يلغيها. */
let rtN = 0, rtTimer = null, rtOkTimer = null;
function scheduleRetry(){
  clearTimeout(rtTimer);
  if(rtN >= 3){ rtN = 0; toast(t('rtGiveUp'), 9000); return; }
  rtN++; const wait = 3000 * rtN;
  toast(t('rtTry', { n:rtN, s:wait / 1000 }), wait + 1500);
  rtTimer = setTimeout(() => { if(!live && !busy) startStream(); }, wait);
}
async function startStream(){
  clearTimeout(rtTimer);
  /* v3.4: لازم يكون حساب Kick مربوط + مفتاح البث موجود قبل أي بث — وإلا ينفتح معالج الربط */
  clipMode = isClip();
  if(!clipMode){
    if(window.LinkGate && !(await LinkGate.ready())){ LinkGate.open(); return; }
    if(!settings.kickUrl || !settings.kickKey){
      toast(t('setKickFirst')); openSettings('streaming'); return;
    }
  }
  stopAllTests(); busy = true; $('go').disabled = true;
  if(!clipMode){
    setStatus('connecting');
    const r = await api.startStream(settings);
    if(!r.ok){ setStatus('ready'); toast('❌ ' + tm(r.error)); busy = false; $('go').disabled = false; return; }
  }
  try{
    const audio = await buildAudio();
    const fps = settings.fps === 60 ? 60 : 30, dim = window.SQ ? SQ.dims(settings.res) : [CW, CH];
    frameMs = 1000 / fps;   // v5.1: بدون تقريب
    let srcCv = cv;
    if(dim[0] !== cv.width || dim[1] !== cv.height){     // دقة بث أعلى (1080p): نرسم المشهد من جديد بدقة البث نفسها (مش تكبير لصورة 720p)
      outCv = document.createElement('canvas'); outCv.width = dim[0]; outCv.height = dim[1];
      const oc = outCv.getContext('2d', { alpha:false }); oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
      const k = dim[0] / CW;
      outHook = () => { try{ if(trans) oc.drawImage(cv, 0, 0, dim[0], dim[1]); else drawScene(oc, k); }catch(e){} };   // أثناء الانتقال بين المشاهد فقط (نصف ثانية) نستخدم إطار الانتقال المكبّر
      outHook(); srcCv = outCv;
    }
    if(window.SQ) SQ.onStart({ res:settings.res, fps, bitrate:settings.bitrate, dim, native:srcCv !== cv });
    try{ refreshCaps(); }catch(e){}
    /* captureStream(0) + requestFrame: نتحكم بكل إطار. إذا المتصفح قديم ما يدعم requestFrame نرجع للوضع التلقائي */
    outStream = srcCv.captureStream(0);
    const vt = outStream.getVideoTracks()[0];
    if(vt && typeof vt.requestFrame === 'function'){ capTrack = vt; shedLvl = 0; pressLvl = 0; shedTick = 0; }
    else { outStream.getTracks().forEach(x => x.stop()); outStream = srcCv.captureStream(fps); capTrack = null; }
    if(audio) outStream.addTrack(audio);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') ? 'video/webm;codecs=vp8,opus' : 'video/webm';
    rec = new MediaRecorder(outStream, { mimeType:mime, videoBitsPerSecond:window.SQ ? SQ.vbps(settings.bitrate, dim) : 5000000, audioBitsPerSecond:256000 });   // v5.1: مرحلة Opus محلية (لا تكلّف إنترنت) بجودة أعلى قبل تحويل AAC النهائي
    chunkChain = Promise.resolve();
    rec.ondataavailable = e => {   // v5.1: غير async: ترتيب الإرسال مضمون عبر chunkChain
      if(!e.data || e.data.size <= 0) return;
      if(clipMode){ clipChunks.push(e.data); return; }
      /* v4.4: تأخير المتصفح الحقيقي (وقت الوصول - وقت التقاط المقطع) — كان غير محسوب فيظهر 0.8s والتأخير الفعلي دقيقة */
      try{ if(typeof e.timecode === 'number' && recT0){ const lg = Math.max(0, (performance.now() - recT0) - e.timecode) / 1000; api.sendLag(lg); shedLvl = lg > 1.8 ? 2 : lg > 0.9 ? 1 : (lg < 0.4 ? 0 : shedLvl);/* v4.6 */ } }catch(_){}
      /* v5.1: قبل، كل مقطع كان يُرسل بعد await مستقل: مقطع صغير يلي مقطعاً كبيراً (إطار مفتاحي) قد يسبقه فيتبعثر ترتيب بايتات WebM وتظهر تشوّهات/قفزات.
         الآن كل مقطع ينتظر السابق (سلسلة وعود) فيصل ffmpeg بنفس ترتيب المتصفح تماماً. */
      const blob = e.data;
      chunkChain = chunkChain.then(async () => { api.sendChunk(await blob.arrayBuffer()); }).catch(() => {});
    };
    clipChunks = [];
    recT0 = performance.now();
    rec.start(clipMode ? 1000 : 50);   // v5.0: مقاطع 50ms
    live = true; renderGo(); $('go').disabled = false;
    if(clipMode){   // تسجيل محلي: ما في ffmpeg ولا Kick، فنشغّل العدّاد والحالة من هنا
      document.body.classList.add('live'); setStatus('clipRec'); t0 = Date.now(); renderChip();
      clearInterval(tInt); tInt = setInterval(() => setTimer(fmt((Date.now() - t0) / 1000 | 0)), 500);
    }
  }catch(e){
    if(!clipMode) await api.stopStream(); cleanup(); setStatus('ready'); toast(t('errPrefix') + e.message);
  }
}
async function stopClip(){
  const r = rec; busy = true; $('go').disabled = true;
  if(r && r.state !== 'inactive') await new Promise(res => { r.addEventListener('stop', res, { once:true }); try{ r.stop(); }catch(e){ res(); } });
  const blob = new Blob(clipChunks, { type:'video/webm' }); clipChunks = [];
  cleanup();
  if(!blob.size){ setStatus('ready'); return; }
  const res = await api.saveClip(await blob.arrayBuffer());
  if(res && res.ok){ setStatus('clipSaved'); toast('✔ ' + t('clipSaved') + ' ' + res.file, 6000); }
  else if(res && res.canceled){ setStatus('ready'); toast(t('clipCanceled'), 4000); }
  else { setStatus('ready'); toast('❌ ' + ((res && res.error) || '')); }
}
async function stopStream(){ clearTimeout(rtTimer); rtN = 0; if(clipMode){ await stopClip(); return; } await api.stopStream(); cleanup(); setStatus('stoppedMsg'); try{ if(window.KChatEnd) KChatEnd(); }catch(e){} }

$('go').onclick = () => { if(busy && !live) return; live ? stopStream() : startStream(); };

api.onStatus(p => {
  if(p.state === 'live'){
    document.body.classList.add('live'); setStatus('liveOn'); t0 = Date.now(); renderChip();
    clearTimeout(rtOkTimer); rtOkTimer = setTimeout(() => { rtN = 0; }, 60000);   // v8.2: بث مستقر دقيقة = تصفير عدّاد المحاولات
    try{ if(window.KChatReset) KChatReset('app'); }catch(e){}
    clearInterval(tInt); tInt = setInterval(() => setTimer(fmt((Date.now() - t0) / 1000 | 0)), 500);
  } else if(p.state === 'stopped' || p.state === 'error'){
    const wasLive = live && !clipMode;
    if(live || busy){ cleanup(); }
    if(wasLive){ try{ if(window.KChatEnd) KChatEnd(); }catch(e){} }   // v4.4: الشات يبقى كامل بعد البث
    const m = tm(p.message);
    if(m) setStatusRaw('⚠ ' + m); else setStatus('stoppedMsg');
    if(m) toast(m, 6000);
    if(p.retry && wasLive) scheduleRetry();   // v8.2
  }
});

/* ================= Mic quick control ================= */
const micItems = () => S.scenes.flatMap(sc => sc.items.filter(i => i.type === 'mic'));
const micMuted = () => { const l = micItems(); return l.length > 0 && l.every(i => i.muted); };
function setMic(on){
  const l = micItems(); if(!l.length){ toast(t('noMic')); return; }
  l.forEach(i => { i.muted = !on; applyVol(i); }); renderMixer(); persist(); toast(t(on ? 'micOnToast' : 'micOffToast'), 1800);
}


/* ================= Hotkeys (اختصارات: تبديل مشهد / بدء وإيقاف البث / المايك) ================= */
let hotkeys = []; try{ hotkeys = JSON.parse(LS.get('se_hotkeys', '[]')) || []; }catch(e){ hotkeys = []; }
hotkeys = hotkeys.filter(h => h && typeof h.id === 'string' && typeof h.action === 'string' && !/^me(On|Off|Toggle|Up|Down)$/.test(h.action));   // v3.0: اختصارات «سماعتي» حُذفت
let hkGlobal = LS.get('se_hkglobal', '1') === '1', hkRec = null, lastFire = { id:'', ts:0 };
const saveHk = () => LS.set('se_hotkeys', JSON.stringify(hotkeys));
function keyName(c){
  if(/^Key[A-Z]$/.test(c)) return c.slice(3);
  if(/^Digit\d$/.test(c)) return c.slice(5);
  if(/^F([1-9]|1\d|2[0-4])$/.test(c)) return c;
  if(/^Numpad\d$/.test(c)) return 'num' + c.slice(6);
  const m = { ArrowUp:'Up', ArrowDown:'Down', ArrowLeft:'Left', ArrowRight:'Right', Space:'Space', Enter:'Enter', Tab:'Tab', Backspace:'Backspace', Delete:'Delete', Insert:'Insert', Home:'Home', End:'End', PageUp:'PageUp', PageDown:'PageDown', Minus:'-', Equal:'=', Comma:',', Period:'.', Slash:'/', Semicolon:';', Quote:"'", Backquote:'`', BracketLeft:'[', BracketRight:']', Backslash:'\\', NumpadAdd:'numadd', NumpadSubtract:'numsub', NumpadMultiply:'nummult', NumpadDivide:'numdiv', NumpadDecimal:'numdec' };
  return m[c] || '';
}
function comboOf(e){
  const k = keyName(e.code); if(!k) return '';
  const m = []; if(e.ctrlKey) m.push('Ctrl'); if(e.altKey) m.push('Alt'); if(e.shiftKey) m.push('Shift'); if(e.metaKey) m.push('Super');
  return m.concat(k).join('+');
}
const isPlain = c => { const p = c.split('+'), k = p[p.length - 1]; return p.length === 1 && !/^F\d+$/.test(k); }; // أي زر مسموح، ونحذّر فقط من المفاتيح العادية
const keysHtml = c => c.split('+').map(k => `<kbd>${esc(k)}</kbd>`).join('');
async function applyHotkeys(){
  if(!window.api || !api.setHotkeys) return;
  const list = hkGlobal && !hkRec ? hotkeys.filter(h => h.combo).map(h => ({ id:h.id, combo:h.combo })) : [];
  try{
    const r = await api.setHotkeys(list);
    if(r && r.failed && r.failed.length){ const n = r.failed.map(id => hotkeys.find(h => h.id === id)).filter(Boolean).map(h => h.combo).join(', '); if(n) toast('⚠ ' + t('hkFail') + n, 6500); }
  }catch(e){}
}
/* ---- v2.8: صفحة اختصارات احترافية: لكل إجراء اختصار خاص به (مجمّعة وقابلة للبحث) ---- */
hotkeys = hotkeys.filter(h => h && h.combo).filter((h, i, l) => l.findIndex(x => x.action === h.action) === i);   // اختصار واحد لكل إجراء
const HK_ACTS = [
  ['hgStream', 'radio', [
    ['start', 'play', 'بدء البث', 'يبدأ البث فوراً', 'Start streaming', 'Goes live right away'],
    ['stop', 'stop', 'إيقاف البث', 'ينهي البث', 'Stop streaming', 'Ends the stream'],
    ['toggle', 'radio', 'بدء / إيقاف البث', 'زر واحد للتشغيل والإيقاف', 'Start / stop stream', 'One key for both']]],
  ['hgMic', 'mic', [
    ['micOn', 'mic', 'فتح المايك للبث', 'المشاهدون يسمعونك', 'Unmute mic on stream', 'Viewers hear you'],
    ['micOff', 'micoff', 'كتم المايك عن البث', 'المشاهدون لا يسمعونك', 'Mute mic on stream', 'Viewers can’t hear you'],
    ['micToggle', 'mic', 'فتح / كتم المايك', 'زر واحد للاثنين', 'Mic on / off', 'One key for both'],
    ['micUp', 'up', 'رفع صوت المايك في البث', '+5 على مستوى الصوت', 'Mic louder on stream', '+5 on the volume'],
    ['micDown', 'down', 'خفض صوت المايك في البث', '−5 على مستوى الصوت', 'Mic quieter on stream', '−5 on the volume']]],
  ['hgDesk', 'desk', [
    ['deskOn', 'desk', 'فتح صوت سطح المكتب للبث', 'المشاهدون يسمعون صوت جهازك', 'Unmute desktop audio on stream', 'Viewers hear your PC'],
    ['deskOff', 'volumeoff', 'كتم صوت سطح المكتب عن البث', 'المشاهدون لا يسمعون جهازك', 'Mute desktop audio on stream', 'Viewers can’t hear your PC'],
    ['deskToggle', 'desk', 'فتح / كتم صوت الجهاز', 'زر واحد للاثنين', 'Desktop audio on / off', 'One key for both'],
    ['deskUp', 'up', 'رفع صوت سطح المكتب في البث', '+5 على مستوى الصوت', 'Desktop louder on stream', '+5 on the volume'],
    ['deskDown', 'down', 'خفض صوت سطح المكتب في البث', '−5 على مستوى الصوت', 'Desktop quieter on stream', '−5 on the volume']]],
  ['hgAll', 'volume', [
    ['allOff', 'volumeoff', 'كتم كل الأصوات عن البث', 'زر طوارئ: كل المصادر تنكتم', 'Mute everything on stream', 'Panic button'],
    ['allOn', 'volume', 'فتح كل الأصوات للبث', 'يرجع كل المصادر', 'Unmute everything on stream', 'Restores all sources'],
    ['allToggle', 'volume', 'كتم / فتح كل الأصوات', 'زر طوارئ بزر واحد', 'Mute / unmute all', 'Panic button, one key']]],
  ['hgScene', 'film', [
    ['next', 'down', 'المشهد التالي', 'ينتقل للمشهد بعده', 'Next scene', 'Goes to the following scene'],
    ['prev', 'up', 'المشهد السابق', 'يرجع للمشهد قبله', 'Previous scene', 'Goes to the previous scene']]],
  ['hgView', 'grid', [
    ['guides', 'grid', 'إظهار / إخفاء خطوط المساعدة', 'خطوط التنسيق في المعاينة', 'Show / hide guides', 'Alignment guides in the preview']]]
];
Object.assign(I18N.ar, { hkBasic:'الأساسية', hkBasicS:'الاختصارات اللي بتحتاجها أثناء البث', hkMore:'إجراءات إضافية', hkMoreS:'تشغيل وإيقاف منفصل، مستويات الصوت، المشاهد المباشرة، إظهار العناصر', hgStream:'البث', hgMic:'المايك — صوتك في البث', hgDesk:'صوت سطح المكتب', hgAll:'كل الأصوات', hgScene:'المشاهد', hgSrc:'إظهار وإخفاء العناصر', hgView:'العرض', hgSceneGo:'الانتقال إلى المشهد: ', hgSrcTog:'إظهار / إخفاء: ', hkClearAll:'مسح كل الاختصارات', hkSearch:'ابحث عن إجراء...', hkNone:'لا توجد نتائج', hkCleared:'تم مسح كل الاختصارات', hkAny:'مستخدم في: ',
  hkHint:'لكل إجراء اختصار خاص به. اضغط على الخانة ثم اضغط الأزرار التي تريدها (Esc إلغاء · Backspace مسح).', hkNoKey:'بدون اختصار', hkPress:'اضغط الأزرار...',
  toMicOn:'🎤 المايك مفتوح في البث', toMicOff:'🔇 المايك مكتوم عن البث', toDeskOn:'🖥 صوت سطح المكتب مفتوح في البث', toDeskOff:'🖥 صوت سطح المكتب مكتوم عن البث', toAllOn:'🔊 كل الأصوات مفتوحة في البث', toAllOff:'🔇 كل الأصوات مكتومة عن البث', toVol:'مستوى', noDesk:'أضف مصدر «صوت سطح المكتب» أولاً', toGuides:'خطوط المساعدة', toLock:'تخطيط الصناديق' });
Object.assign(I18N.en, { hkBasic:'Essentials', hkBasicS:'The keys you need while live', hkMore:'More actions', hkMoreS:'Separate on/off, volume steps, direct scenes, show / hide items', hgStream:'Stream', hgMic:'Microphone — your voice on stream', hgDesk:'Desktop audio', hgAll:'All audio', hgScene:'Scenes', hgSrc:'Show / hide items', hgView:'View', hgSceneGo:'Go to scene: ', hgSrcTog:'Show / hide: ', hkClearAll:'Clear all hotkeys', hkSearch:'Search an action...', hkNone:'No results', hkCleared:'All hotkeys cleared', hkAny:'Used by: ',
  hkHint:'Every action has its own key. Click the box, then press the keys you want (Esc cancels · Backspace clears).', hkNoKey:'No hotkey', hkPress:'Press the keys...',
  toMicOn:'🎤 Mic is live on stream', toMicOff:'🔇 Mic is muted on stream', toDeskOn:'🖥 Desktop audio is live on stream', toDeskOff:'🖥 Desktop audio is muted on stream', toAllOn:'🔊 All audio is live on stream', toAllOff:'🔇 All audio is muted on stream', toVol:'Level', noDesk:'Add a “Desktop audio” source first', toGuides:'Guides', toLock:'Box layout' });
const HK_BYID = {}; HK_ACTS.forEach(g => g[2].forEach(x => { HK_BYID[x[0]] = x; }));
const hkAllItems = () => S.scenes.flatMap(sc => sc.items.filter(i => i.type !== 'mic' && i.type !== 'deskaudio' && i.type !== 'audio').map(i => ({ it:i, sc })));
/* v3.1: صفحة اختصارات مبسّطة: «الأساسية» فوق (6 إجراءات فقط) والباقي مطوي تحت «إجراءات إضافية» */
const HK_BASIC = ['toggle', 'micToggle', 'deskToggle', 'allToggle', 'next', 'prev'];
function hkGroups(){
  const g = HK_ACTS.map(([k, icon, items]) => ({ k, icon, rows: items.map(x => ({ a:x[0], icon:x[1], n:lang === 'en' ? x[4] : x[2], d:lang === 'en' ? x[5] : x[3] })) }));
  const si = g.findIndex(x => x.k === 'hgScene');
  g[si].rows = S.scenes.map((sc, i) => ({ a:'scene:' + sc.id, icon:'film', n:t('hgSceneGo') + sc.name, d:lang === 'en' ? 'Direct jump' : 'انتقال مباشر' })).concat(g[si].rows);
  const srcs = hkAllItems();
  if(srcs.length) g.splice(si + 1, 0, { k:'hgSrc', icon:'layers', rows: srcs.map(({ it, sc }) => ({ a:'src:' + it.id, icon:ICON_OF[it.type] || 'layers', n:t('hgSrcTog') + (it.name || t(it.type)), d:(S.scenes.length > 1 ? sc.name : '') })) });
  const all = g.flatMap(x => x.rows), basic = HK_BASIC.map(a => all.find(r => r.a === a)).filter(Boolean);
  const rest = g.map(x => ({ k:x.k, icon:x.icon, rows:x.rows.filter(r => !HK_BASIC.includes(r.a)) })).filter(x => x.rows.length);
  return { basic, rest };
}
function actionLabel(a){
  if(a.startsWith('scene:')){ const sc = S.scenes.find(x => x.id === a.slice(6)); return t('hgSceneGo') + (sc ? sc.name : t('hkDeleted')); }
  if(a.startsWith('src:')){ const f = hkAllItems().find(x => x.it.id === a.slice(4)); return t('hgSrcTog') + (f ? (f.it.name || t(f.it.type)) : t('hkDeleted')); }
  const b = HK_BYID[a]; return b ? (lang === 'en' ? b[4] : b[2]) : a;
}
function hkRow(r, q){
  const h = hotkeys.find(x => x.action === r.a), rec = hkRec === r.a;
  return `<div class="hk-r ${h ? 'set' : ''} ${rec ? 'recing' : ''}" data-a="${esc(r.a)}"><span class="hk-ic">${ic(r.icon, 16)}</span><span class="hk-n"><b>${esc(r.n)}</b>${r.d ? `<small>${esc(r.d)}</small>` : ''}</span><button class="hk-key ${rec ? 'rec' : ''} ${h ? '' : 'empty'}" data-hk="rec" type="button">${rec ? esc(t('hkPress')) : (h ? keysHtml(h.combo) : esc(t('hkNoKey')))}</button><button class="icon-btn" data-hk="del" type="button" ${h ? '' : 'disabled'} title="${esc(t('hkClear'))}">${ic('x', 14)}</button></div>`;
}
let hkMoreOpen = false;
function renderHk(){
  const el = $('hkList'); if(!el) return;
  const q = (($('hkSearch') || {}).value || '').trim().toLowerCase(); if($('hkSearch')) $('hkSearch').placeholder = t('hkSearch');
  const { basic, rest } = hkGroups(), match = r => !q || (r.n + ' ' + r.d).toLowerCase().includes(q);
  const b = basic.filter(match);
  let out = b.length ? `<section class="sp-card hk-grp hk-basic"><header><span class="sp-ic">${ic('zap')}</span><span class="sp-t"><b>${esc(t('hkBasic'))}</b><small>${esc(t('hkBasicS'))}</small></span><span class="sp-pill">${basic.filter(r => hotkeys.some(x => x.action === r.a)).length}/${basic.length}</span></header><div class="hk-rows">${b.map(r => hkRow(r)).join('')}</div></section>` : '';
  const more = rest.map(g => { const rows = g.rows.filter(match); return rows.length ? `<div class="hk-sub"><span>${ic(g.icon, 14)}${esc(t(g.k))}</span></div>${rows.map(r => hkRow(r)).join('')}` : ''; }).join('');
  const cnt = rest.reduce((n, g) => n + g.rows.filter(r => hotkeys.some(x => x.action === r.a)).length, 0);
  if(more) out += `<details class="sp-card hk-more" id="hkMore" ${(hkMoreOpen || q || (hkRec && !HK_BASIC.includes(hkRec))) ? 'open' : ''}><summary><span class="sp-ic">${ic('sliders')}</span><span class="sp-t"><b>${esc(t('hkMore'))}</b><small>${esc(t('hkMoreS'))}</small></span>${cnt ? `<span class="sp-pill">${cnt}</span>` : ''}${ic('chev', 16)}</summary><div class="hk-rows">${more}</div></details>`;
  el.innerHTML = out || `<div class="empty">${esc(t('hkNone'))}</div>`;
  const d = $('hkMore'); if(d) d.addEventListener('toggle', () => { hkMoreOpen = d.open; });
}
function startRec(a){ hkRec = a; renderHk(); applyHotkeys(); }
function stopRec(){ hkRec = null; renderHk(); applyHotkeys(); }
$('hkSearch').oninput = renderHk;
$('hkClearAll').onclick = () => { hotkeys = []; saveHk(); hkRec = null; renderHk(); applyHotkeys(); toast(t('hkCleared')); };
$('hkList').addEventListener('click', e => {
  const b = e.target.closest('[data-hk]'), r = e.target.closest('.hk-r'); if(!b || !r || b.disabled) return; const a = r.dataset.a;
  if(b.dataset.hk === 'rec') startRec(a);
  else if(b.dataset.hk === 'del'){ hotkeys = hotkeys.filter(x => x.action !== a); saveHk(); if(hkRec === a) hkRec = null; renderHk(); applyHotkeys(); }
});
$('hkGlobal').onchange = () => { hkGlobal = $('hkGlobal').checked; LS.set('se_hkglobal', hkGlobal ? '1' : '0'); applyHotkeys(); };
window.addEventListener('keydown', e => { // تسجيل اختصار جديد
  if(!hkRec) return; e.preventDefault(); e.stopImmediatePropagation();
  if(['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
  if(e.key === 'Escape'){ stopRec(); return; }
  const a = hkRec;
  if((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.shiftKey){ hotkeys = hotkeys.filter(x => x.action !== a); saveHk(); stopRec(); return; }
  const c = comboOf(e); if(!c) return;
  const other = hotkeys.find(x => x.action !== a && x.combo === c); if(other){ toast(t('hkDup') + ' — ' + actionLabel(other.action), 4200); return; }
  const h = hotkeys.find(x => x.action === a); if(h) h.combo = c; else hotkeys.push({ id:uid(), action:a, combo:c });
  saveHk(); stopRec();
  if(hkGlobal && isPlain(c)) toast(t('hkPlainWarn'), 5200);
}, true);
window.addEventListener('keydown', e => { // تنفيذ الاختصار والبرنامج في المقدمة
  if(hkRec || e.repeat) return; const c = comboOf(e); if(!c) return;
  const h = hotkeys.find(x => x.combo === c); if(!h) return;
  const tg = e.target && e.target.tagName; // المفتاح العادي لا ينفذ أثناء الكتابة في خانة أو عند فتح نافذة
  if(isPlain(c) && (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || document.querySelector('.overlay.open'))) return;
  e.preventDefault(); e.stopImmediatePropagation(); fireHotkey(h.id);
}, true);
const avItems = () => S.scenes.flatMap(sc => sc.items.filter(i => i.type === 'audio' || i.type === 'video' || i.type === 'mic' || i.type === 'deskaudio'));
const itemsOf = ty => S.scenes.flatMap(sc => sc.items.filter(i => i.type === ty));
function hkSetMuted(list, muted){ list.forEach(i => { i.muted = muted; applyVol(i); }); renderMixer(); persist(); }
function hkStep(ty, d){
  const l = itemsOf(ty); if(!l.length){ toast(t(ty === 'mic' ? 'noMic' : 'noDesk')); return; }
  l.forEach(i => setVol(i, clamp(Math.round(i.vol + d), 0, sMax)));
  toast((ty === 'mic' ? '🎤 ' : '🖥 ') + t('toVol') + ': ' + Math.round(l[0].vol), 1300);
}
function runAction(a){
  if(a.startsWith('scene:')){ const id = a.slice(6); if(S.scenes.some(s => s.id === id)) switchScene(id); return; }
  if(a.startsWith('src:')){
    const id = a.slice(4), sc = S.scenes.find(x => x.items.some(i => i.id === id)); if(!sc) return;
    if(sc !== cur()) switchScene(sc.id); const it = sc.items.find(i => i.id === id); setVisible(it, !it.visible); toast((it.visible ? '👁 ' : '🙈 ') + (it.name || t(it.type)), 1400); return;
  }
  const mics = itemsOf('mic'), desks = itemsOf('deskaudio');
  if(a === 'start'){ if(live || busy) toast(t('alreadyLive')); else startStream(); }
  else if(a === 'stop'){ if(live) stopStream(); else toast(t('notLive')); }
  else if(a === 'toggle'){ if(busy && !live) return; live ? stopStream() : startStream(); }
  else if(a === 'micOn') setMic(true); else if(a === 'micOff') setMic(false); else if(a === 'micToggle') setMic(micMuted());
  else if(a === 'micUp') hkStep('mic', 5); else if(a === 'micDown') hkStep('mic', -5);
  else if(a === 'deskOn' || a === 'deskOff' || a === 'deskToggle'){
    if(!desks.length){ toast(t('noDesk')); return; }
    const on = a === 'deskToggle' ? desks.every(i => i.muted) : a === 'deskOn'; hkSetMuted(desks, !on); toast(t(on ? 'toDeskOn' : 'toDeskOff'), 1800);
  }
  else if(a === 'deskUp') hkStep('deskaudio', 5); else if(a === 'deskDown') hkStep('deskaudio', -5);
  else if(a === 'allOn' || a === 'allOff' || a === 'allToggle'){
    const l = avItems(); if(!l.length) return;
    const on = a === 'allToggle' ? l.every(i => i.muted) : a === 'allOn'; hkSetMuted(l, !on); toast(t(on ? 'toAllOn' : 'toAllOff'), 1800);
  }
  else if(a === 'next' || a === 'prev'){ const n = S.scenes.length, i = S.scenes.indexOf(cur()); switchScene(S.scenes[(i + (a === 'next' ? 1 : -1) + n) % n].id); }
  else if(a === 'guides'){ guides = !guides; LS.set('se_guides', guides ? '1' : '0'); applyGuides(); toast('📐 ' + t('toGuides') + ': ' + (guides ? 'ON' : 'OFF'), 1300); }
}
function fireHotkey(id){
  const now = Date.now(); if(lastFire.id === id && now - lastFire.ts < 250) return; lastFire = { id, ts:now };
  const h = hotkeys.find(x => x.id === id); if(!h) return; runAction(h.action);
  if(h.action.startsWith('scene:') || h.action === 'next' || h.action === 'prev') toast('🎬 ' + cur().name, 1500);
}
if(window.api && api.onHotkey) api.onHotkey(id => fireHotkey(id));

/* ================= Init ================= */
paintIcons();
S = loadScenes(); HIST.cur = histSnap();
try{ api.siteClean([]); }catch(e){}   // v2.7: إغلاق أي نوافذ تطبيقات قديمة
applyTheme(); applyGuides(); applyDock();
applyLook(); applyI18n(); renderAll();
S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'image') loadImg(i.assetId); }));
enterScene(cur()); setStatus('ready');
api.loadSettings().then(s => { settings = s; try{ if(s && s.micDev){ let ch = false; S.scenes.forEach(sc => sc.items.forEach(i => { if(i.type === 'mic' && !i.deviceId){ i.deviceId = s.micDev; ch = true; } })); if(ch){ liveFail.clear(); syncLive(); persist(); } } }catch(e){} renderChip(); try{ if(window.applyOutDevice) applyOutDevice(); }catch(e){} });
applyHotkeys();
