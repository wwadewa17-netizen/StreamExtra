'use strict';
/* ============================================================
   v7.8 — محرّك قدرات البث (يُستخدم من streamq.js ومُختبَر في Node)
   يأخذ نتيجة فحص الجهاز والشاشة والإنترنت ويحكم على كل (دقة × إطارات):
     ok     = مدعوم: كل شيء مناسب له ومضبوط تلقائياً
     risky  = يعمل لكن قد تظهر مشاكل (حدّ ضيّق)
     bad    = غير مدعوم: يمكن استخدامه لكن قد يؤثر على البث (تأخير / تقطيع / رفض من المنصة)
   حدود Kick الرسمية (help.kick.com): أقصى 1920×1080 و60 إطار و8000 kbps، H.264 فقط، CBR، إطار مفتاحي ≤ 2 ثانية، صوت ستيريو 48kHz.
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QC = factory();
})(this, function () {
  const KICK = { res: 1080, fps: 60, kbps: 8000 };
  const DIM = { 480: [854, 480], 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };
  const RESL = [480, 720, 1080, 1440, 2160];
  const FPSL = [30, 60];
  const LADDER = [1000, 1500, 2000, 2500, 3500, 4500, 6000, 7000, 8000, 10000, 12000];
  /* الموصى به لكل دقة/إطارات (بتات أعلى = صورة أنظف، أقصى ما تقبله Kick = 8000) */
  const REC = { 480: { 30: 2500, 60: 3500 }, 720: { 30: 5000, 60: 7000 }, 1080: { 30: 8000, 60: 8000 }, 1440: { 30: 10000, 60: 12000 }, 2160: { 30: 12000, 60: 12000 } };
  /* الحد الأدنى المعقول لصورة مقبولة */
  const MINBR = { 480: { 30: 1000, 60: 1500 }, 720: { 30: 2500, 60: 3500 }, 1080: { 30: 4500, 60: 6000 }, 1440: { 30: 9000, 60: 12000 }, 2160: { 30: 12000, 60: 12000 } };
  const ENC_LIST = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium'];
  /* نفس منطق ffargs.js بالضبط: أبطأ preset مسموح */
  function encCap(res, fps) {
    if (res >= 2160) return 'ultrafast';
    if (res >= 1440) return fps === 60 ? 'ultrafast' : 'superfast';
    if (res >= 1080) return fps === 60 ? 'superfast' : 'veryfast';
    if (res >= 720) return fps === 60 ? 'veryfast' : 'faster';
    return fps === 60 ? 'faster' : 'fast';
  }
  /* سرعة كل preset نسبةً إلى veryfast (قياس تقريبي لـ x264 مع zerolatency) */
  const PF = { ultrafast: 2.3, superfast: 1.8, veryfast: 1, faster: 0.72, fast: 0.55, medium: 0.42 };
  const REF_PXFPS = 1920 * 1080 * 30;   // الفحص يقيس 1080p30 veryfast
  const APP_LOAD = 0.55;                // المتصفح والتقاط الشاشة واللعبة تأكل جزءاً من المعالج
  const TARGET = 1.6, MIN_OK = 1.15;    // سرعة الترميز المطلوبة (× الزمن الحقيقي): مريح / حدّ أدنى

  const estSpeed = (bench, res, fps, enc) => bench ? bench * APP_LOAD * REF_PXFPS / (DIM[res][0] * DIM[res][1] * fps) * PF[enc] : null;
  const snapDown = (kbps) => { let p = LADDER[0]; LADDER.forEach((n) => { if (n <= kbps) p = n; }); return p; };

  function usableKbps(net) {
    if (!net || !(net.mbps > 0)) return Infinity;
    return Math.floor(net.mbps * 1000 * 0.7 * (net.stable === false ? 0.85 : 1));
  }

  /* تقييم تركيبة واحدة */
  function evalCombo(res, fps, ctx) {
    ctx = ctx || {};
    const probe = ctx.probe || null, net = ctx.net || null;
    const bench = probe && probe.bench > 0 ? probe.bench : null;
    const hard = [], soft = [], info = [];
    const cap = encCap(res, fps), capI = ENC_LIST.indexOf(cap);

    // 1) حدود المنصة
    const overPlatform = res > KICK.res || fps > KICK.fps;
    if (overPlatform) hard.push({ c: 'platform' });

    // 2) المعالج: أفضل preset ضمن الحد يبقي الترميز أسرع من الزمن الحقيقي
    let enc, speed = null;
    if (bench) {
      enc = 'ultrafast';
      for (let i = capI; i >= 0; i--) { const e = ENC_LIST[i]; if (estSpeed(bench, res, fps, e) >= TARGET) { enc = e; break; } }
      speed = estSpeed(bench, res, fps, enc);
      if (speed < MIN_OK) hard.push({ c: 'cpu', x: +speed.toFixed(2), n: MIN_OK });
      else if (speed < TARGET) soft.push({ c: 'cpuTight', x: +speed.toFixed(2) });
    } else {
      enc = ENC_LIST[Math.min(capI, 2)];
      info.push({ c: 'noBench' });
    }

    // 3) الإنترنت
    const usable = usableKbps(net);
    const rec = REC[res][fps], minBr = MINBR[res][fps];
    const maxBr = overPlatform ? 12000 : KICK.kbps;
    let bitrate = snapDown(Math.min(rec, maxBr, usable));
    if (net) {
      if (usable < minBr) hard.push({ c: 'net', u: +(net.mbps).toFixed(1), n: +(minBr / 1000 / 0.7).toFixed(1) });
      else if (bitrate < minBr * 1.15 && bitrate < rec) soft.push({ c: 'netTight', b: bitrate });
      if (net.stable === false && res >= 1080) soft.push({ c: 'unstable' });
    } else info.push({ c: 'netUnknown' });

    // 4) الشاشة
    if (probe && probe.refreshHz > 0 && fps > probe.refreshHz * 1.06) hard.push({ c: 'hz', hz: Math.round(probe.refreshHz), fps });
    if (probe && probe.screenW > 0 && DIM[res][0] > probe.screenW * 1.02) info.push({ c: 'screenLow', w: probe.screenW, h: probe.screenH });

    // 5) الذاكرة
    if (probe && probe.memGB > 0 && probe.memGB < 6 && res >= 1080) soft.push({ c: 'ram', g: probe.memGB });

    const status = hard.length ? 'bad' : soft.length ? 'risky' : 'ok';
    return { res, fps, status, hard, soft, info, enc, speed, bitrate, rec, minBr, over: overPlatform, force: overPlatform };
  }

  function evaluate(ctx) {
    const m = {};
    RESL.forEach((r) => FPSL.forEach((f) => { m[r + '@' + f] = evalCombo(r, f, ctx); }));
    const order = [[1080, 60], [1080, 30], [720, 60], [720, 30], [480, 60], [480, 30]];
    let best = null;
    for (const [r, f] of order) { if (m[r + '@' + f].status === 'ok') { best = m[r + '@' + f]; break; } }
    if (!best) for (const [r, f] of order) { if (m[r + '@' + f].status === 'risky') { best = m[r + '@' + f]; break; } }
    if (!best) best = m['480@30'];
    return { matrix: m, best, usable: usableKbps(ctx && ctx.net) };
  }

  /* تقييم البت ريت اليدوي لتركيبة */
  function bitrateStatus(kbps, combo, ctx) {
    const net = ctx && ctx.net, usable = usableKbps(net);
    if (kbps > KICK.kbps) return { status: 'bad', c: 'brPlatform' };
    if (net && kbps > usable) return { status: 'bad', c: 'brNet', u: Math.round(usable) };
    if (combo && kbps < combo.minBr) return { status: 'risky', c: 'brLow', n: combo.minBr };
    return { status: 'ok' };
  }

  /* وصف قوة الترميز للجهاز */
  function cpuTier(probe) {
    if (!probe || !(probe.bench > 0)) return null;
    const s = probe.bench * APP_LOAD;
    return s >= 2.5 ? 'exc' : s >= 1.6 ? 'good' : s >= 1.0 ? 'mid' : 'weak';
  }

  return { KICK, DIM, RESL, FPSL, LADDER, REC, MINBR, ENC_LIST, PF, encCap, estSpeed, snapDown, usableKbps, evalCombo, evaluate, bitrateStatus, cpuTier, TARGET, MIN_OK };
});
