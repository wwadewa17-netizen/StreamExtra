'use strict';
/* ============================================================
   v8.2: حجب مفتاح البث من أي نص يأتي من ffmpeg (ffmpeg يطبع الرابط كاملاً مع المفتاح في أسطر الخطأ مثل «Error opening output rtmps://…/app/<المفتاح>»).
   v8.1: إعلان معدل الإطارات الصحيح (30/60) في ترميز الكرت حتى يظهر رقم الجودة (مثل 1080p60) في Kick.
   v8.0: ترميز بكرت الشاشة (NVENC / AMF / QuickSync) بدل المعالج عند توفره — يخفف المعالج الذي كان يصل 100% فتهبط الإطارات إلى 28 ولا تظهر 1080p60 في Kick.
   نفس الإعدادات (CBR، إطار مفتاحي كل ثانية، بدون B-frames) فلا يتأثر التأخير. إن لم يتوفر كرت يدعم الترميز يبقى x264 كما هو.

   v5.3 — بناء سطر أوامر ffmpeg (مسار البث إلى Kick)

   v5.3: التأخير المنخفض صار إلزامياً في كل الجودات (قياس فعلي: وضع «جودة أعلى» كان يضيف ~0.8 ث لوجود B-frames و lookahead).
   + إطار مفتاحي كل ثانية افتراضياً (توصية Amazon IVS لأقل تأخير عند المشاهد)،
   + حد أعلى تلقائي لسرعة الترميز (preset) حسب الدقة والإطارات حتى يبقى ffmpeg أسرع من الزمن الحقيقي (إذا تأخر الترميز يتراكم التأخير)،
   (جُرّب nobuffer وprobesize أصغر: لم يحسّنا التأخير، وnobuffer أضاع أول ~2.6 ث من الدخل، فلم يُعتمدا.)

   السبب الجذري لتأخير «الدقائق» في النسخ السابقة (تم إثباته باختبار ffmpeg حقيقي):
   كان الخرج يعمل بـ  -r N -fps_mode cfr.  عند أي تقطّع (المتصفح تجمّد، المعالج انشغل، النافذة خلف لعبة،
   أو تخفيف الإطارات) يظهر فراغ في توقيت الدخل، فيملؤه ffmpeg بإطارات مكرّرة ويرسلها إلى Kick دفعة واحدة وبأسرع من الزمن الحقيقي.
   مشغّل المشاهد لازم «يشاهد» هذه الثواني المكرّرة كلها، فيبقى متأخراً بنفس المقدار إلى الأبد، وكل تقطّع جديد يضيف تأخيراً جديداً (دقائق مع الوقت).
   والعدّاد القديم كان يخفي ذلك لأنه يقصّ القيمة السالبة (max(0, ...)) فيعرض 0.3 ثانية.

   الحل: -fps_mode vfr  (الفراغ يبقى فراغاً كما يفعل OBS: المشاهد يتوقف لحظة ثم يقفز للبث المباشر بدل أن يحمل التأخير)،
   + إطار مفتاحي كل kf ثانية بالزمن الحقيقي (force_key_frames) لأن عدّ الإطارات لا يصلح مع تخفيف الإطارات،
   + إزالة force-cfr من x264 (يتعارض مع vfr: كان سيعيد توليد التوقيت ويخلق انحرافاً بين الصوت والصورة).
   ============================================================ */

const SQ_DIM = { 480: [854, 480], 720: [1280, 720], 1080: [1920, 1080] };   // v7.9: الدقات المسموحة في Kick فقط (2K و4K حُذفتا)
const ENC_LIST = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium'];
/* v5.3: أبطأ preset مسموح لكل دقة/إطارات (فوقه يصعب على أغلب الأجهزة أن يبقى الترميز أسرع من الزمن الحقيقي فيكبر التأخير) */
function encCap(res, fps) {   // v7.9: 480p / 720p / 1080p فقط (مطابق لـ qcaps.js)
  if (res >= 1080) return fps === 60 ? 'superfast' : 'veryfast';
  if (res >= 720) return fps === 60 ? 'veryfast' : 'faster';
  return fps === 60 ? 'faster' : 'fast';
}

const HW_NAMES = { nvenc: 'NVIDIA', amf: 'AMD', qsv: 'Intel' };
/* v8.0: وسائط الفيديو لمرمّز الكرت. تُستخدم في البث وفي اختبار التوفر (نفس الأوامر بالضبط، فإن نجح الاختبار ينجح البث) */
function hwVideoArgs(hw, o) {
  const br = o.br + 'k', buf = Math.round(o.br * 0.6) + 'k', gop = String(o.gop);
  const lvl = (o.fps === 60 && o.res >= 1080) ? '4.2' : '4.1';
  if (hw === 'nvenc') return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-tune', 'll', '-profile:v', 'high', '-level', lvl, '-rc', 'cbr', '-b:v', br, '-maxrate', br, '-bufsize', buf,
    '-bf', '0', '-rc-lookahead', '0', '-spatial-aq', '1', '-forced-idr', '1', '-no-scenecut', '1', '-zerolatency', '1', '-g', gop];
  if (hw === 'amf') return ['-c:v', 'h264_amf', '-usage', 'ultralowlatency', '-quality', 'balanced', '-profile:v', 'high', '-level', lvl, '-rc', 'cbr', '-b:v', br, '-maxrate', br, '-bufsize', buf,
    '-bf', '0', '-g', gop];
  if (hw === 'qsv') return ['-c:v', 'h264_qsv', '-preset', 'veryfast', '-profile:v', 'high', '-b:v', br, '-maxrate', br, '-bufsize', buf,
    '-bf', '0', '-look_ahead', '0', '-async_depth', '1', '-forced_idr', '1', '-g', gop];
  return null;
}

function buildFfmpegArgs(s, target, hw) {
  hw = HW_NAMES[hw] ? hw : null;   // v8.0: 'nvenc' | 'amf' | 'qsv' | null (= x264 على المعالج)
  s = s || {};
  const rr = parseInt(s.res, 10), res = SQ_DIM[rr] ? rr : (rr > 1080 ? 1080 : 720);   // v7.9: أي دقة أعلى من 1080 (إعداد قديم) تصير 1080
  const [vw, vh] = SQ_DIM[res];
  const brReq = Math.min(8000, Math.max(800, parseInt(s.bitrate, 10) || 3500));
  /* v8.2: قياس حقيقي (tools/verify-encode.js): x264 بوضع CBR منخفض التأخير يتجاوز المطلوب قليلاً، وعند 8000k بلغ المتوسط 8105k وذروة الثانية 9111k فوق حد Kick (8000).
     نترك للفيديو هامش أمان: سقف فعلي 7400k لمسار المعالج (x264) فيبقى المستمر ≤ 8000k. ترميز الكرت لا يُقيَّد (لم يُقَس هنا). القيمة الفعلية تُعاد في br ويعرضها القياس. */
  const br = hw ? brReq : Math.min(brReq, 7400);
  const fps = parseInt(s.fps, 10) === 60 ? 60 : 30;
  const encWant = ENC_LIST.includes(s.enc) ? s.enc : 'faster';
  const enc = ENC_LIST.indexOf(encWant) > ENC_LIST.indexOf(encCap(res, fps)) ? encCap(res, fps) : encWant;   // v5.3
  const abr = [96, 128, 160, 192, 256].includes(parseInt(s.abr, 10)) ? parseInt(s.abr, 10) : 160;
  const ach = parseInt(s.ach, 10) === 1 ? 1 : 2;
  const kf = Math.min(2, Math.max(1, parseInt(s.kf, 10) || 1));   // v5.3: الافتراضي ثانية واحدة، والأقصى 2 (حد IVS)
  const cbr = s.rc !== 'vbr';
  const lowLat = true;   // v5.3: إلزامي دائماً (s.ll يُتجاهل)

  const gop = fps * kf;
  const x264Params = [
    'keyint=' + gop * 2,            // سقف أمان فقط (الإطارات المفتاحية الحقيقية تأتي من force_key_frames كل kf ثانية)
    'min-keyint=' + Math.min(fps, gop * 2),
    'scenecut=0', 'open-gop=0',
    'fps=' + fps + '/1',            // معدل الإطارات المعلن لـ Kick (VUI + بيانات FLV) — مع vfr يبقى 30/60 وليس المقاس
    'ref=' + (lowLat ? 2 : 3), 'weightp=' + (lowLat ? 1 : 2), 'deblock=-1,-1', 'sliced-threads=' + (lowLat ? 1 : 0),
    ...(cbr ? ['nal-hrd=cbr'] : []),
    ...(lowLat ? ['bframes=0', 'rc-lookahead=0', 'sync-lookahead=0', 'aq-mode=2'] : ['bframes=2', 'b-adapt=1', 'rc-lookahead=20', 'aq-mode=2'])
  ].join(':');

  const args = [
    '-hide_banner', '-loglevel', 'info',
    '-fflags', '+genpts', '-flags', 'low_delay', '-thread_type', 'slice',
    '-probesize', '500000', '-analyzeduration', '500000',
    '-thread_queue_size', '64',
    '-i', 'pipe:0',
    '-vf', 'scale=' + vw + ':' + vh + ':flags=bicubic,setsar=1,format=yuv420p',
    ...(hw ? hwVideoArgs(hw, { br, fps, gop, res }) : ['-c:v', 'libx264', '-preset', enc, ...(lowLat ? ['-tune', 'zerolatency'] : []), '-profile:v', 'high', '-level', (fps === 60 && res >= 1080) ? '4.2' : '4.1']),
    '-pix_fmt', 'yuv420p',
    '-fps_mode', 'vfr', '-enc_time_base', '1/90000',                         // v5.2: لا حشو بإطارات مكرّرة (انظر أعلى الملف)
    '-force_key_frames', 'expr:if(isnan(prev_forced_t),gte(t,0),gte(t,prev_forced_t+' + kf + '))',            // v5.2: مفتاح كل kf ثانية حقيقية مهما كان عدد الإطارات
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    ...(hw ? [] : ['-b:v', br + 'k', '-maxrate', br + 'k', '-bufsize', (lowLat ? Math.round(br * 0.6) : (cbr ? br : br * 2)) + 'k']),
    ...(!hw && cbr ? ['-minrate', br + 'k'] : []),
    ...(hw ? [] : ['-x264-params', x264Params]),
    '-af', 'aresample=async=1000:first_pts=0',
    '-c:a', 'aac', '-profile:a', 'aac_low', '-aac_coder', 'twoloop', '-b:a', abr + 'k', '-ar', '48000', '-ac', String(ach),
    '-max_muxing_queue_size', '1024',
    '-muxdelay', '0', '-muxpreload', '0',
    // v5.2: سقف 0.5 ث لانتظار تزامن الصوت/الصورة في المخرج — فقط في وضع التأخير المنخفض. مع B-frames (وضع الجودة) كان يسبب «Error muxing a packet» ويقطع البث (اكتُشف باختبار حقيقي؛ كان الخطأ موجوداً في 5.1).
    ...(lowLat ? ['-max_interleave_delta', '500000'] : []),
    /* v8.1: مرمّزات الكرت (NVENC/AMF/QSV) لا تعرف معدل الإطارات مع -fps_mode vfr + enc_time_base 1/90000، فتكتب في SPS (VUI) رقماً خاطئاً (≈90000 إطار/ث)
       فلا تستطيع Kick قراءة 60 وتعرض 1080p بلا رقم. نصحّح التوقيت المعلن (tick_rate = 2×fps في H.264) بدون إعادة ترميز. x264 يكتبه صحيحاً عبر x264-params. */
    ...(hw ? ['-bsf:v', 'h264_metadata=tick_rate=' + (fps * 2) + '/1:fixed_frame_rate_flag=0'] : []),
    '-flush_packets', '1',
    '-flvflags', 'no_duration_filesize',
    '-rtmp_live', 'live', '-tcp_nodelay', '1', '-f', 'flv', target
  ];
  return { args, res, vw, vh, br, brReq, fps, kf, enc, encWant, hw };
}

/* v8.2: يخفي مفتاح البث من النص قبل عرضه أو تسجيله. (1) أي ظهور للمفتاح نفسه، (2) أي رابط rtmp/rtmps: ما بعد «/app/» يُحجب حتى لو كان المفتاح مختلفاً. */
function redactSecrets(txt, key) {
  let s = String(txt == null ? '' : txt);
  if (key && String(key).length >= 4) s = s.split(String(key)).join('****');
  return s.replace(/(rtmps?:\/\/[^\s'"\/]+\/[^\s'"\/]*\/)[^\s'":]+/gi, '$1****');
}

module.exports = { redactSecrets, buildFfmpegArgs, hwVideoArgs, HW_NAMES, SQ_DIM, ENC_LIST, encCap };
