'use strict';
/* ============================================================
   v5.2 — بناء سطر أوامر ffmpeg (مسار البث إلى Kick)

   السبب الجذري لتأخير «الدقائق» في النسخ السابقة (تم إثباته باختبار ffmpeg حقيقي):
   كان الخرج يعمل بـ  -r N -fps_mode cfr.  عند أي تقطّع (المتصفح تجمّد، المعالج انشغل، النافذة خلف لعبة،
   أو تخفيف الإطارات) يظهر فراغ في توقيت الدخل، فيملؤه ffmpeg بإطارات مكرّرة ويرسلها إلى Kick دفعة واحدة وبأسرع من الزمن الحقيقي.
   مشغّل المشاهد لازم «يشاهد» هذه الثواني المكرّرة كلها، فيبقى متأخراً بنفس المقدار إلى الأبد، وكل تقطّع جديد يضيف تأخيراً جديداً (دقائق مع الوقت).
   والعدّاد القديم كان يخفي ذلك لأنه يقصّ القيمة السالبة (max(0, ...)) فيعرض 0.3 ثانية.

   الحل: -fps_mode vfr  (الفراغ يبقى فراغاً كما يفعل OBS: المشاهد يتوقف لحظة ثم يقفز للبث المباشر بدل أن يحمل التأخير)،
   + إطار مفتاحي كل kf ثانية بالزمن الحقيقي (force_key_frames) لأن عدّ الإطارات لا يصلح مع تخفيف الإطارات،
   + إزالة force-cfr من x264 (يتعارض مع vfr: كان سيعيد توليد التوقيت ويخلق انحرافاً بين الصوت والصورة).
   ============================================================ */

const SQ_DIM = { 720: [1280, 720], 1080: [1920, 1080] };
const ENC_LIST = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium'];

function buildFfmpegArgs(s, target) {
  s = s || {};
  const res = SQ_DIM[parseInt(s.res, 10)] ? parseInt(s.res, 10) : 720;
  const [vw, vh] = SQ_DIM[res];
  const br = Math.min(8000, Math.max(800, parseInt(s.bitrate, 10) || 3500));
  const fps = parseInt(s.fps, 10) === 60 ? 60 : 30;
  const enc = ENC_LIST.includes(s.enc) ? s.enc : 'faster';
  const abr = [96, 128, 160, 192, 256].includes(parseInt(s.abr, 10)) ? parseInt(s.abr, 10) : 160;
  const ach = parseInt(s.ach, 10) === 1 ? 1 : 2;
  const kf = Math.min(4, Math.max(1, parseInt(s.kf, 10) || 2));
  const cbr = s.rc !== 'vbr';
  const lowLat = parseInt(s.ll, 10) !== 0;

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
    '-level', ((fps === 60 && res >= 1080) ? '4.2' : '4.1'),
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
  return { args, res, vw, vh, br, fps, kf, enc };
}

module.exports = { buildFfmpegArgs, SQ_DIM, ENC_LIST };
