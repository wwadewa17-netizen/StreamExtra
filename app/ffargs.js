'use strict';
/* ============================================================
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

const SQ_DIM = { 480: [854, 480], 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };   // v7.8: 1440/2160 «غير مدعومة» من Kick لكن تُرسل لو اختارها المستخدم (force)
const ENC_LIST = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium'];
/* v5.3: أبطأ preset مسموح لكل دقة/إطارات (فوقه يصعب على أغلب الأجهزة أن يبقى الترميز أسرع من الزمن الحقيقي فيكبر التأخير) */
function encCap(res, fps) {   // v7.8: يشمل 480p و1440p و2160p (مطابق لـ qcaps.js)
  if (res >= 2160) return 'ultrafast';
  if (res >= 1440) return fps === 60 ? 'ultrafast' : 'superfast';
  if (res >= 1080) return fps === 60 ? 'superfast' : 'veryfast';
  if (res >= 720) return fps === 60 ? 'veryfast' : 'faster';
  return fps === 60 ? 'faster' : 'fast';
}

function buildFfmpegArgs(s, target) {
  s = s || {};
  const res = SQ_DIM[parseInt(s.res, 10)] ? parseInt(s.res, 10) : 720;
  const force = parseInt(s.force, 10) === 1;   // v7.8: المستخدم اختار إعداداً «غير مدعوم» عن علم
  const [vw, vh] = SQ_DIM[res];
  const br = Math.min(force ? 12000 : 8000, Math.max(800, parseInt(s.bitrate, 10) || 3500));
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
    '-c:v', 'libx264', '-preset', enc, ...(lowLat ? ['-tune', 'zerolatency'] : []), '-profile:v', 'high',
    '-level', (res >= 2160 ? (fps === 60 ? '5.2' : '5.1') : res >= 1440 ? (fps === 60 ? '5.1' : '5.0') : (fps === 60 && res >= 1080) ? '4.2' : '4.1'),
    '-pix_fmt', 'yuv420p',
    '-fps_mode', 'vfr', '-enc_time_base', '1/90000',                         // v5.2: لا حشو بإطارات مكرّرة (انظر أعلى الملف)
    '-force_key_frames', 'expr:if(isnan(prev_forced_t),gte(t,0),gte(t,prev_forced_t+' + kf + '))',            // v5.2: مفتاح كل kf ثانية حقيقية مهما كان عدد الإطارات
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-b:v', br + 'k', '-maxrate', br + 'k', '-bufsize', (lowLat ? Math.round(br * 0.6) : (cbr ? br : br * 2)) + 'k',
    ...(cbr ? ['-minrate', br + 'k'] : []),
    '-x264-params', x264Params,
    '-af', 'aresample=async=1000:first_pts=0',
    '-c:a', 'aac', '-profile:a', 'aac_low', '-aac_coder', 'twoloop', '-b:a', abr + 'k', '-ar', '48000', '-ac', String(ach),
    '-max_muxing_queue_size', '1024',
    '-muxdelay', '0', '-muxpreload', '0',
    // v5.2: سقف 0.5 ث لانتظار تزامن الصوت/الصورة في المخرج — فقط في وضع التأخير المنخفض. مع B-frames (وضع الجودة) كان يسبب «Error muxing a packet» ويقطع البث (اكتُشف باختبار حقيقي؛ كان الخطأ موجوداً في 5.1).
    ...(lowLat ? ['-max_interleave_delta', '500000'] : []),
    '-flush_packets', '1',
    '-flvflags', 'no_duration_filesize',
    '-rtmp_live', 'live', '-tcp_nodelay', '1', '-f', 'flv', target
  ];
  return { args, res, vw, vh, br, fps, kf, enc, encWant };
}

module.exports = { buildFfmpegArgs, SQ_DIM, ENC_LIST, encCap };
