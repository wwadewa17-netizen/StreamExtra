const { app, BrowserWindow, ipcMain, Menu, session, desktopCapturer, net, globalShortcut, shell, dialog, screen, powerSaveBlocker, safeStorage } = require('electron');
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const tcp = require('net');
const { buildFfmpegArgs, ENC_LIST, encCap } = require('./ffargs');

// البيانات تتحفظ في AppData ثابت - ما بتتأثر بتغيير نسخة البرنامج
app.setName('StreamExtra');
const dataDir = path.join(app.getPath('appData'), 'StreamExtra');
try { fs.mkdirSync(dataDir, { recursive: true }); } catch (e) {}
app.setPath('userData', dataDir);
const settingsFile = path.join(dataDir, 'settings.json');

/* v5.1: ثبات البث عندما تكون نافذة البرنامج خلف لعبة أو نافذة أخرى.
   backgroundThrottling:false وحده لا يكفي: ويندوز يخبر Chromium أن النافذة «مغطّاة» فيخفّف رسم القماش والمؤقتات،
   فتتقطّع الإطارات الخارجة للبث. هذه المفاتيح تمنع التخفيف وتمنع تحليل التغطية، وهي تُضبط قبل جاهزية التطبيق. */
try {
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('disable-background-timer-throttling');
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
  /* v7.3: كل المفاتيح هنا لتخفيف الرام والمعالج على الأجهزة الضعيفة (بدون حذف أي ميزة).
     disable-features يُكتب مرة وحدة (تكراره يلغي ما قبله): إيقاف عزل المواقع (عملية لكل موقع = رام أكثر)، والترجمة، وتحديثات/خدمات خلفية لا يحتاجها البرنامج */
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion,IsolateOrigins,site-per-process,Translate,MediaRouter,OptimizationHints,AutofillServerCommunication,InterestFeedContentSuggestions');
  app.commandLine.appendSwitch('js-flags', '--expose-gc --max-old-space-size=256 --max-semi-space-size=8 --optimize-for-size');   // v7.3: --optimize-for-size = كود أخف في الذاكرة
  app.commandLine.appendSwitch('num-raster-threads', '2');
  app.commandLine.appendSwitch('disable-site-isolation-trials');
  app.commandLine.appendSwitch('disable-component-update');
  app.commandLine.appendSwitch('disable-background-networking');
  app.commandLine.appendSwitch('force-gpu-mem-available-mb', '256');   // v7.4: سقف ذاكرة كرت الشاشة للواجهة
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
  app.commandLine.appendSwitch('disable-sync');
  app.commandLine.appendSwitch('disable-breakpad');
  app.commandLine.appendSwitch('no-pings');
  app.commandLine.appendSwitch('disable-renderer-accessibility');
  app.commandLine.appendSwitch('disk-cache-size', String(20 * 1024 * 1024));
  app.commandLine.appendSwitch('media-cache-size', String(1 * 1024 * 1024));
} catch (e) {}
let psbId = null;   // v5.1: يمنع تعليق النظام/النوم أثناء البث (النوم أو التعليق يقطع البث)
function psbStart() { try { if (psbId === null) psbId = powerSaveBlocker.start('prevent-app-suspension'); } catch (e) {} }
function psbStop() { try { if (psbId !== null) { powerSaveBlocker.stop(psbId); psbId = null; } } catch (e) {} }

/* ---------- حفظ دائم: AppData + نسخة .bak + نسخة احتياطية خارج AppData + استرجاع من المجلدات القديمة ---------- */
const mirrorDir = path.join(process.env.LOCALAPPDATA || os.homedir(), 'StreamExtra-Backup');
const legacyDirs = ['stream-extra', 'Stream Extra', 'streamextra', 'StreamExtra-Studio']
  .map(n => path.join(app.getPath('appData'), n)).filter(d => d !== dataDir);
function readJsonFile(f) {
  try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return j && typeof j === 'object' ? j : null; } catch (e) { return null; }
}
function loadPersist(name) {
  const main = path.join(dataDir, name);
  const cands = [main, main + '.bak', path.join(mirrorDir, name), ...legacyDirs.map(d => path.join(d, name))];
  for (const f of cands) {
    const j = readJsonFile(f);
    if (j) return { data: j, restored: f !== main };
  }
  return { data: null, restored: false };
}
function savePersist(name, obj) {
  const json = JSON.stringify(obj, null, 2);
  const main = path.join(dataDir, name);
  try {
    if (readJsonFile(main)) { try { fs.copyFileSync(main, main + '.bak'); } catch (e) {} }
    const tmp = main + '.tmp';
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, main);
  } catch (e) {}
  try { fs.mkdirSync(mirrorDir, { recursive: true }); fs.writeFileSync(path.join(mirrorDir, name), json); } catch (e) {}
}

const defaults = { outDev: '', micDev: '', autoQ: true, kickUrl: '', kickKey: '', mic: false, bitrate: 8000, res: 1080, fps: 30, enc: 'veryfast', rc: 'cbr', kf: 1, ll: 1, abr: 160, ach: 2 };   // v4.5: الافتراضي 1080p30 (حدود Kick)

/* v4.5: حدود Kick الفعلية (AWS IVS): أقصى 1080p و60 إطار و8000 kbps. أي شي فوق هذا يخلّي Kick يرفض/يخنق البث فيتراكم التأخير ولا تزيد الجودة */
const KICK_LIMITS = { res: 1080, fps: 60, kbps: 8000 };
function clampKick(s) {
  const o = { ...s };
  const r = parseInt(o.res, 10); o.res = r === 720 ? 720 : 1080;
  o.fps = parseInt(o.fps, 10) === 60 ? 60 : 30;
  o.bitrate = Math.min(KICK_LIMITS.kbps, Math.max(800, parseInt(o.bitrate, 10) || 6000));
  /* v5.3: التأخير المنخفض إلزامي، والإطار المفتاحي 1–2 ثانية، وحد أعلى لـ preset حسب الدقة/الإطارات (يبقى الترميز أسرع من الزمن الحقيقي) */
  o.ll = 1; o.kf = Math.min(2, Math.max(1, parseInt(o.kf, 10) || 1));
  const cap = ENC_LIST.indexOf(encCap(o.res, o.fps)), cur = ENC_LIST.indexOf(o.enc);
  if (cur < 0) o.enc = ENC_LIST[Math.min(cap, 3)]; else if (cur > cap) o.enc = ENC_LIST[cap];
  return o;
}

function loadSettings() {
  const r = loadPersist('settings.json');
  let s = { ...defaults, ...(r.data || {}) };
  /* v4.5: ترحيل مرة واحدة: إعدادات 4K القديمة (v4.3/v4.4) تتحول لـ 1080p30 / 6000 kbps لأن Kick ما تقبل أكثر من 1080p60 و8000 kbps */
  const flag = path.join(dataDir, 'q45.flag');
  const over = (parseInt(s.res, 10) || 0) > KICK_LIMITS.res || (parseInt(s.bitrate, 10) || 0) > KICK_LIMITS.kbps;
  if (!fs.existsSync(flag)) {
    if (over) { s.res = 1080; s.fps = 30; s.bitrate = 6000; s.enc = 'veryfast'; }
    try { fs.writeFileSync(flag, '1'); } catch (e) {}
  }
  /* v5.0: ترحيل مرة واحدة إلى إعدادات الجودة الجديدة (ترميز أفضل + 8000 kbps لـ 1080p) */
  const flag50 = path.join(dataDir, 'q50.flag');
  if (!fs.existsSync(flag50)) {
    if (s.enc === 'veryfast' || s.enc === 'superfast' || s.enc === 'ultrafast') s.enc = 'faster';
    if ((parseInt(s.res, 10) || 1080) >= 1080 && (parseInt(s.bitrate, 10) || 0) < 8000) s.bitrate = 8000;
    else if ((parseInt(s.bitrate, 10) || 0) < 6000) s.bitrate = 6000;
    try { fs.writeFileSync(flag50, '1'); } catch (e) {}
    r.restored = true;
  }
  /* v5.3: ترحيل مرة واحدة: إطار مفتاحي ثانية واحدة + تأخير منخفض (الإعدادات القديمة كانت 2 ثانية وقد تكون «جودة أعلى») */
  const flag53 = path.join(dataDir, 'q53.flag');
  if (!fs.existsSync(flag53)) {
    s.kf = 1; s.ll = 1;
    try { fs.writeFileSync(flag53, '1'); } catch (e) {}
    r.restored = true;
  }
  const c = clampKick(s);
  const changed = c.res !== s.res || c.fps !== s.fps || c.bitrate !== s.bitrate || c.enc !== s.enc || c.kf !== s.kf || c.ll !== s.ll;
  s = c;
  if (changed || r.restored) savePersist('settings.json', s);
  return s;
}
function saveSettings(s) {
  savePersist('settings.json', { ...defaults, ...s });
}

let win = null;
let ff = null;
let isLive = false;

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function ffmpegPath() {
  return path.join(process.resourcesPath, 'ffmpeg.exe');
}

/* ---------- v5.2: قياس تأخير البث (مُعاد بناؤه) ----------
   قبل: كان العدّاد = max(0, الوقت الحقيقي - وقت الفيديو الخارج) فيقصّ القيمة السالبة، وهي بالضبط الحالة التي يسبق فيها الخرج الزمن الحقيقي
   (إطارات مكرّرة مرسلة دفعة واحدة) ويكبر معها تأخير المشاهد. لذلك كان يعرض 0.3 ثانية بينما المشاهد متأخر دقائق.
   الآن:
   (1) من التطبيق حتى سيرفر Kick = تجميع المقاطع + تأخير المتصفح + تراكم ffmpeg (بإشارة: موجب = متأخر، سالب = «سبق» الزمن) + RTT.
   (2) من سيرفر Kick حتى حافة قائمة التشغيل التي يقرأها المشاهد (EXT-X-PROGRAM-DATE-TIME) كل 10 ثوانٍ: قياس مستقل من جهة Kick نفسها.
   المجموع = تقدير تأخير المشاهد (من دون مخزن المشغّل نفسه الذي تحدده Kick). */
const SLICE_SEC = 0.05;
const newDelay = () => ({ edge: null, edgeTimer: null, aheadN: 0, ahead: 0, liveAt: 0, first: 0, outSec: 0, rtt: null, outRate: 0, fpsLowN: 0, lastFpsWarn: 0, mediaUri: null, mediaAt: 0, edgeBusy: false, skew: null, edgeEma: null, ema: null, timer: null, rttTimer: null, host: '', port: 0, lag: 0, over: 0, speed: 0, kbps: 0, want: null, cpu: 0, slowN: 0, lastHealth: 0, vt: [], rate: 0, inBytes: 0, dropped: 0, level: 0 });
let delay = newDelay();
let cpuPrev = null;
function sampleCpu() {   // نسبة استخدام المعالج الكلية (0..1) — نفرّق فيها بين «الجهاز ما لحق» و«الإنترنت ما لحق»
  try {
    let idle = 0, tot = 0;
    os.cpus().forEach((c) => { for (const k in c.times) tot += c.times[k]; idle += c.times.idle; });
    let r = 0; if (cpuPrev) { const di = idle - cpuPrev.idle, dt = tot - cpuPrev.tot; r = dt > 0 ? 1 - di / dt : 0; }
    cpuPrev = { idle, tot }; return Math.max(0, Math.min(1, r));
  } catch (e) { return 0; }
}
function stopDelay() {
  clearInterval(delay.timer); clearInterval(delay.rttTimer); clearInterval(delay.flowTimer); clearInterval(delay.edgeTimer); (delay.vt || []).forEach(clearTimeout);
  delay = newDelay(); cpuPrev = null;
  send('stream:delay', { sec: null });
  send('stream:pressure', { level: 0 });
}

/* ---------- v4.5: فحص الجودة الفعلية عند Kick ----------
   نقرأ قائمة التشغيل (m3u8) اللي يشوفها المشاهد، ونطلع منها أعلى جودة تعرضها Kick فعلاً (نفس قائمة الجودة في مشغّل Kick)
   ونقارنها بما تبثه. لو أقل، نبعث رسالة للمستخدم. */
function parseMaster(txt) {
  const out = [];
  String(txt || '').split(/\r?\n/).forEach((ln) => {
    if (!/^#EXT-X-STREAM-INF:/i.test(ln)) return;
    const rs = /RESOLUTION=(\d+)x(\d+)/i.exec(ln); if (!rs) return;   // سطر الصوت فقط بدون دقة
    const fp = /FRAME-RATE=([\d.]+)/i.exec(ln), nm = /VIDEO="([^"]+)"/i.exec(ln), bw = /(?:^|,)BANDWIDTH=(\d+)/i.exec(ln);
    const w = +rs[1], h = +rs[2], fps = fp ? Math.round(parseFloat(fp[1])) : 30;
    out.push({ w, h, fps, kbps: bw ? Math.round(+bw[1] / 1000) : 0, name: nm ? nm[1] : (h + 'p' + (fps > 30 ? fps : '')) });
  });
  out.sort((a, b) => (b.h - a.h) || (b.fps - a.fps));
  return out;
}
async function kickQualityNow() {
  const slug = (ownSlugNow() || parseSlug(kick.channel) || '').toLowerCase();
  if (!slug) return { code: 'noChannel' };
  const ch = await webChannel(slug);
  const pu = ch && (ch.playback_url || (ch.livestream && ch.livestream.playback_url));
  if (!pu) return { code: 'noPlayback' };
  let txt = '';
  try {
    const res = await net.fetch(pu, { headers: { 'user-agent': WEB_UA, referer: 'https://kick.com/', origin: 'https://kick.com' } });
    if (res.ok) txt = await res.text();
  } catch (e) {}
  const list = parseMaster(txt);
  if (!list.length) return { code: 'noList' };
  return { code: 'ok', list, top: list[0] };
}
/* v5.2: عمر أحدث بيانات عند Kick = الآن - (وقت آخر مقطع + مدته). نقرأ قائمة التشغيل الرئيسية ثم قائمة أعلى جودة.
   إذا لم تتوفر EXT-X-PROGRAM-DATE-TIME أو كانت القيمة غير منطقية نرجع ok:false ولا نعرض رقماً مضلّلاً. */
function parseMasterUris(txt, base) {
  const out = []; const L = String(txt || '').split(/\r?\n/);
  for (let i = 0; i < L.length; i++) {
    if (!/^#EXT-X-STREAM-INF:/i.test(L[i])) continue;
    const rs = /RESOLUTION=(\d+)x(\d+)/i.exec(L[i]); if (!rs) continue;
    let j = i + 1; while (j < L.length && (!L[j] || L[j].startsWith('#'))) j++;
    if (j >= L.length) continue;
    try { out.push({ h: +rs[2], uri: new URL(L[j].trim(), base).toString() }); } catch (e) {}
  }
  out.sort((a, b) => b.h - a.h);
  return out;
}
/* v5.3: ساعة جهاز المستخدم قد تكون غير مضبوطة (تحرّف الرقم بثوانٍ). نقدّر فرقها عن ساعة سيرفر Kick من ترويسة Date (دقتها ثانية، فنأخذ منتصفها ونمرّر المتوسط) ونستخدمه في حساب العمر. */
function noteSkew(res, tRecv) {
  try {
    const d = Date.parse(res.headers.get('date') || '');
    if (!isFinite(d)) return;
    const sample = (d + 500) - tRecv;                 // الثانية المقطوعة: المتوسط الحقيقي في منتصفها
    delay.skew = delay.skew == null ? sample : delay.skew * 0.8 + sample * 0.2;
  } catch (e) {}
}
function parseEdge(txt, now) {
  let cur = null, segs = [], m;
  String(txt || '').split(/\r?\n/).forEach((ln) => {
    if ((m = /^#EXT-X-PROGRAM-DATE-TIME:(.+)$/i.exec(ln))) { const t = Date.parse(m[1].trim()); cur = isFinite(t) ? t : null; }
    else if ((m = /^#EXTINF:([\d.]+)/i.exec(ln))) { const d = parseFloat(m[1]); segs.push({ start: cur, dur: d }); if (cur != null) cur += d * 1000; }
  });
  const last = segs.length ? segs[segs.length - 1] : null;
  if (!last || last.start == null) return { ok: false };
  const edge = (now - (last.start + last.dur * 1000)) / 1000;
  if (!isFinite(edge) || edge < -5 || edge > 600) return { ok: false };
  return { ok: true, edge: Math.max(0, edge) };
}
async function kickEdgeNow() {
  /* v5.3: نخزّن رابط قائمة التشغيل (يتغير نادراً) لتخفيف الطلبات لأننا نقيس كل 3 ثوانٍ؛ عند أي فشل نعيد الاكتشاف */
  const hd = { headers: { 'user-agent': WEB_UA, referer: 'https://kick.com/', origin: 'https://kick.com' } };
  const fresh = async () => {
    const slug = (ownSlugNow() || parseSlug(kick.channel) || '').toLowerCase();
    if (!slug) return null;
    const ch = await webChannel(slug);
    const pu = ch && (ch.playback_url || (ch.livestream && ch.livestream.playback_url));
    if (!pu) return null;
    const m1 = await net.fetch(pu, hd); if (!m1.ok) return null;
    const vars = parseMasterUris(await m1.text(), pu); if (!vars.length) return null;
    return vars[0].uri;
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!delay.mediaUri || attempt === 1) { delay.mediaUri = await fresh(); delay.mediaAt = Date.now(); }
    if (!delay.mediaUri) return { ok: false };
    const m2 = await net.fetch(delay.mediaUri, hd);
    if (m2.ok) {
      const txt2 = await m2.text(), tRecv = Date.now();
      noteSkew(m2, tRecv);
      return parseEdge(txt2, tRecv + (delay.skew || 0));
    }
    delay.mediaUri = null;
  }
  return { ok: false };
}
function scheduleVerify(want) {
  const steps = [30000, 80000, 150000];   // ترجمة الجودات (transcode) عند Kick تتأخر شوي بعد بدء البث، فنعيد المحاولة
  steps.forEach((ms, i) => {
    const tm = setTimeout(async () => {
      if (!isLive) return;
      let r = null; try { r = await kickQualityNow(); } catch (e) { r = { code: 'err' }; }
      if (!isLive) return;
      const last = i === steps.length - 1;
      if (r && r.code === 'ok') {
        const good = r.top.h >= want.h && r.top.fps >= Math.min(want.fps, 60) - 5;
        if (good) { send('stream:verify', { ok: true, final: true, top: r.top, list: r.list.map((x) => x.name), want }); (delay.vt || []).forEach(clearTimeout); }
        else if (last) send('stream:verify', { ok: false, final: true, top: r.top, list: r.list.map((x) => x.name), want, speed: delay.speed, cpu: Math.round(delay.cpu * 100), kbps: delay.kbps });
      } else if (last) send('stream:verify', { ok: null, final: true, code: r && r.code, want });
    }, ms);
    delay.vt.push(tm);
  });
}
function measureRtt() {
  if (!delay.host) return;
  const t0 = Date.now();
  const sock = tcp.connect({ host: delay.host, port: delay.port, timeout: 4000 });
  const fin = (ok) => { try { sock.destroy(); } catch (e) {} if (ok) delay.rtt = Date.now() - t0; };
  sock.once('connect', () => fin(true));
  sock.once('timeout', () => fin(false));
  sock.once('error', () => fin(false));
}
function startDelay(url) {
  clearInterval(delay.timer); clearInterval(delay.rttTimer); clearInterval(delay.flowTimer);   // لا نصفّر delay.first: أول مقطع وصل قبل ما يبدأ ffmpeg يطلع الفريمات
  try {
    const u = new URL(url.replace(/^rtmps?:/i, (m) => m.toLowerCase() === 'rtmps:' ? 'https:' : 'http:'));
    delay.host = u.hostname; delay.port = parseInt(u.port, 10) || (/^rtmps/i.test(url) ? 443 : 1935);
  } catch (e) {}
  measureRtt();
  delay.rttTimer = setInterval(measureRtt, 8000);
  delay.timer = setInterval(() => {
    if (!delay.first || !delay.outSec) return;
    const elapsed = (Date.now() - delay.first) / 1000;
    const drift = elapsed - delay.outSec;                 // v5.2: بإشارة. موجب = ffmpeg متأخر عن الزمن الحقيقي. سالب = الخرج سبق الزمن الحقيقي (يضيف تأخيراً عند المشاهد)
    const backlog = Math.max(0, drift), ahead = Math.max(0, -drift);
    delay.ahead = ahead;
    delay.aheadN = ahead > 1.0 ? delay.aheadN + 1 : 0;
    const raw = SLICE_SEC + delay.lag + backlog + (delay.rtt != null ? delay.rtt / 2000 : 0);   // v5.3: الاتجاه الواحد = نصف زمن الذهاب والإياب (RTT)
    delay.ema = delay.ema == null ? raw : delay.ema * 0.5 + raw * 0.5;
    delay.over = delay.ema > 8 ? delay.over + 1 : 0;
    const edge = delay.edge != null ? delay.edge : null;
    const total = edge != null ? delay.ema + Math.max(0, edge) : null;
    send('stream:delay', { sec: Math.round(delay.ema * 10) / 10, total: total != null ? Math.round(total * 10) / 10 : null, edge: edge != null ? Math.round(edge * 10) / 10 : null, rtt: delay.rtt, lag: delay.lag, back: backlog, ahead, outFps: delay.outRate > 0 ? Math.round(delay.outRate * 10) / 10 : null, warn: delay.over >= 6 });
  }, 1000);
  /* v5.2: قياس مستقل من جهة Kick: عمر أحدث بيانات في قائمة التشغيل التي يقرأها المشاهد */
  const pollEdge = async () => {
    if (!isLive || !delay.liveAt || Date.now() - delay.liveAt < 20000 || delay.edgeBusy) return;   // قبل 20 ثانية قائمة Kick غالباً غير جاهزة بعد
    delay.edgeBusy = true;
    let r = null; try { r = await kickEdgeNow(); } catch (e) {}
    delay.edgeBusy = false;
    if (!isLive) return;
    /* v5.3: عمر الحافة يتذبذب بين 0 ومدة المقطع (قائمة HLS تتحدّث كل مقطع). نقيس كل 3 ثوانٍ ونمرّر المتوسط ليعطي قيمة ثابتة تمثل المتوسط الحقيقي. */
    if (r && r.ok) { delay.edgeEma = delay.edgeEma == null ? r.edge : delay.edgeEma * 0.7 + r.edge * 0.3; delay.edge = delay.edgeEma; }
    else { delay.edgeFail = (delay.edgeFail || 0) + 1; if (delay.edgeFail >= 3) { delay.edge = null; delay.edgeEma = null; delay.edgeFail = 0; } }
  };
  delay.edgeTimer = setInterval(pollEdge, 3000);
  /* v4.5: ضغط الطابور (يخفّف المتصفح عدد الإطارات تلقائياً بدل ما يتراكم التأخير) + تشخيص السبب (معالج أو إنترنت) */
  delay.rate = 0; delay.inBytes = 0;
  delay.flowTimer = setInterval(() => {
    if (!isLive) return;
    delay.rate = delay.rate ? delay.rate * 0.6 + delay.inBytes * 0.4 : delay.inBytes; delay.inBytes = 0;
    const pend = (ff && ff.stdin && ff.stdin.writableLength) || 0, pendSec = delay.rate > 0 ? pend / delay.rate : 0;
    /* v5.1: الضغط = الأكبر بين طابور نود وتراكم ffmpeg المقيس (الوقت الحقيقي - وقت الفيديو الخارج) بعد 12 ثانية من بدء البث (قبلها التراكم طبيعي بسبب فتح الاتصال) */
    const warm = delay.liveAt && Date.now() - delay.liveAt > 12000;
    const bl = warm && delay.first && delay.outSec ? Math.max(0, (Date.now() - delay.first) / 1000 - delay.outSec) : 0;
    const pressSec = Math.max(pendSec, bl * 0.9);
    const level = pressSec > 1.0 ? 2 : pressSec > 0.4 ? 1 : 0;   // v5.3: يخفّف أبكر (قبل 1.8 / 0.7) كي لا يتراكم تأخير
    if (level !== delay.level) { delay.level = level; send('stream:pressure', { level }); }
    const cpu = sampleCpu(); delay.cpu = delay.cpu ? delay.cpu * 0.6 + cpu * 0.4 : cpu;
    /* v5.6: إن كانت الإطارات المرسلة أقل من المطلوب بوضوح لمدة 20 ثانية نخبر المستخدم بالسبب (يرى المشاهد 720p48 مثلاً) */
    { const wf = (delay.want || {}).fps; delay.fpsLowN = (warm && wf && delay.outRate > 0 && delay.outRate < wf * 0.92) ? delay.fpsLowN + 1 : 0;
      if (delay.fpsLowN >= 20 && Date.now() - delay.lastFpsWarn > 120000) { delay.lastFpsWarn = Date.now(); const w = delay.want || {}; send('stream:health', { kind: 'fps', rate: Math.round(delay.outRate), fps: w.fps, h: w.h, cpu: Math.round(delay.cpu * 100) }); } }
    const slow = (delay.speed > 0 && delay.speed < 0.93) || pendSec > 2.5 || delay.over > 0;
    delay.slowN = slow ? delay.slowN + 1 : Math.max(0, delay.slowN - 2);
    if (delay.slowN >= 10 && Date.now() - delay.lastHealth > 60000) {
      delay.lastHealth = Date.now();
      const w = delay.want || {};
      const cpuBound = delay.cpu > 0.85;
      const sug = delay.kbps > 500 ? Math.max(1500, Math.floor(delay.kbps * 0.75 / 500) * 500) : 0;
      send('stream:health', { kind: cpuBound ? 'cpu' : 'net', cpu: Math.round(delay.cpu * 100), speed: delay.speed, kbps: Math.round(delay.kbps), want: w.br, h: w.h, fps: w.fps, suggest: sug, dropped: delay.dropped });
    }
  }, 1000);
}


/* ---------- إصلاح رابط البث تلقائياً (v1.4) ----------
   سبب مشكلة "IO error: End of file": رابط Kick لازم يكون rtmps://xxxx.global-contribute.live-video.net:443/app
   ولما ينحط الرابط بدون /app (أو المفتاح لازق فيه) السيرفر يسكّر الاتصال فوراً.
   هون نصلح الرابط والمفتاح لحالهم بدون ما المستخدم يعمل شي. */
function normalizeIngest(rawUrl, rawKey) {
  const clean = (x) => String(x || '').replace(/[\s\u200b-\u200f\u202a-\u202e\ufeff]+/g, '');
  let url = clean(rawUrl), key = clean(rawKey).replace(/^\/+/, '');
  if (!url) return { url: '', key };
  if (!/^rtmps?:\/\//i.test(url)) url = 'rtmps://' + url.replace(/^\/+/, '');
  const m = /^(rtmps?):\/\/([^\/:?#]+)(?::(\d+))?(\/[^?#]*)?/i.exec(url);
  if (!m) return { url: url.replace(/\/+$/, ''), key };
  const proto = m[1].toLowerCase(), host = m[2], isIvs = /live-video\.net$/i.test(host);
  let port = m[3] || '';
  let segs = (m[4] || '').split('/').filter(Boolean);
  if (isIvs) {
    if (!port && proto === 'rtmps') port = '443';
    if (segs[0] && segs[0].toLowerCase() !== 'app') { if (!key) key = segs.join('/'); segs = ['app']; }          // المفتاح لازق مكان /app
    else if (segs[0] && segs.length > 1) { if (!key) key = segs.slice(1).join('/'); segs = ['app']; }         // المفتاح لازق بعد /app
    else segs = ['app'];
  }
  return { url: proto + '://' + host + (port ? ':' + port : '') + (segs.length ? '/' + segs.join('/') : ''), key };
}

/* v4.7: حُذف نظام «حفظ البث كمقطع». ننظّف فقط ملفات النسخ المؤقتة القديمة (StreamExtra-rec-*.mkv) التي خلّفتها نسخة 4.6 */
function cleanupOldRecs() {
  try { const d = app.getPath('temp'); fs.readdirSync(d).filter((f) => /^StreamExtra-rec-\d+\.mkv$/.test(f)).forEach((f) => { try { fs.unlinkSync(path.join(d, f)); } catch (e) {} }); } catch (e) {}
}

function startFfmpeg(s) {
  if (ff) return { ok: false, error: 'البث شغال أصلاً' };
  s = clampKick(s || {});   // v4.5: لا نرسل لـ Kick أكثر من حدودها
  const norm = normalizeIngest(s.kickUrl, s.kickKey);
  const url = norm.url, key = norm.key;
  if (!url || !key) return { ok: false, error: 'لازم تدخل رابط البث ومفتاح البث من الإعدادات' };
  const target = url + '/' + key;
  /* v5.2: بناء الأوامر انتقل إلى ffargs.js (قابل للاختبار): vfr بدل cfr، مفتاح كل kf ثانية حقيقية، بدون حشو إطارات مكرّرة */
  const built = buildFfmpegArgs(s, target);
  const { args, res, vw, vh, br, fps } = built;

  let started = false;
  let lastLines = [];
  if (!fs.existsSync(ffmpegPath())) {
    return { ok: false, error: 'ملف ffmpeg.exe غير موجود. أعد تشغيل Build_StreamExtra.cmd' };
  }
  try {
    ff = spawn(ffmpegPath(), args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
  } catch (e) {
    ff = null;
    return { ok: false, error: 'تعذر تشغيل ffmpeg: ' + e.message };
  }
  isLive = true; stopDelay(); psbStart();
  delay.want = { br, fps, w: vw, h: vh };
  ff.stdin.on('error', () => {});
  const meas = { inW: 0, inH: 0, outW: 0, outH: 0, codec: '', outFps: 0, fps: 0, kbps: 0, drop: 0, dup: 0, speed: 0, frames: 0, want: { w: vw, h: vh, fps, br } };
  let hdr = '', lastStat = 0, rateAt = 0; const rs = [];
  const sendStats = (force) => {
    const now = Date.now(); if (!force && now - lastStat < 900) return; lastStat = now;
    send('stream:stats', { ...meas });
  };
  ff.stderr.on('data', (d) => {
    const txt = d.toString();
    /* قياسات حقيقية من ffmpeg: دقة الدخل والخرج الفعلية، الإطارات المشفّرة فعلياً، البت ريت الفعلي والإطارات المتساقطة */
    if (hdr.length < 8000 && !meas.outW) {
      hdr += txt;
      const inM = /Input #0[\s\S]*?Stream #0:0[^\n]*?Video:[^\n]*?(\d{3,5})x(\d{3,5})/.exec(hdr);
      if (inM) { meas.inW = +inM[1]; meas.inH = +inM[2]; meas.inMis = (meas.inW !== vw || meas.inH !== vh); }   // الصورة الداخلة أقل/مختلفة عن المطلوب → الخرج مكبّر وليس بدقة حقيقية
      const outL = /Output #0[\s\S]*?Stream #0:0[^\n]*?Video:([^\n]*)/.exec(hdr);
      if (outL) {
        const ln = outL[1], sz = /(\d{3,5})x(\d{3,5})/.exec(ln), cd = /^\s*(\w+)/.exec(ln), fp = /([\d.]+)\s*fps/.exec(ln);
        if (sz) { meas.outW = +sz[1]; meas.outH = +sz[2]; meas.codec = cd ? cd[1] : ''; if (fp) meas.outFps = parseFloat(fp[1]); sendStats(true); }
      }
    }
    const pm = /frame=\s*(\d+)\s+fps=\s*([\d.]+)[^\r\n]*?bitrate=\s*([\d.]+)kbits\/s(?:[^\r\n]*?dup=(\d+))?(?:[^\r\n]*?drop=(\d+))?(?:[^\r\n]*?speed=\s*([\d.]+)x)?/g;
    let pmm, pl = null; while ((pmm = pm.exec(txt))) pl = pmm;
    if (pl) { meas.frames = +pl[1]; meas.fps = parseFloat(pl[2]); meas.kbps = parseFloat(pl[3]); meas.dup = +(pl[4] || 0); meas.drop = +(pl[5] || 0); meas.speed = parseFloat(pl[6] || 0); delay.speed = meas.speed; delay.kbps = meas.kbps; sendStats(false); }
    const tm = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/g; let mt, last = null;
    while ((mt = tm.exec(txt))) last = mt;
    if (last) delay.outSec = (+last[1]) * 3600 + (+last[2]) * 60 + parseFloat(last[3]);
    /* v5.6: الإطارات المرسلة فعلاً لكل ثانية من وقت الفيديو = الرقم الذي تقيسه Kick وتعرضه بجانب الدقة (مثل 720p48). نقيسه من frame= وtime= */
    { const nm = Date.now(); if (nm - rateAt >= 1000 && delay.outSec > 0 && meas.frames > 0) { rateAt = nm; rs.push([delay.outSec, meas.frames]); if (rs.length > 8) rs.shift(); if (rs.length >= 4) { const a = rs[0], b = rs[rs.length - 1], dt = b[0] - a[0]; if (dt > 2) { delay.outRate = (b[1] - a[1]) / dt; meas.outRate = delay.outRate; } } } }
    txt.split(/\r|\n/).filter(l => l && !/^\s*frame=/.test(l) && !/Last message repeated/i.test(l)).forEach(l => { lastLines.push(l.trim()); if (lastLines.length > 12) lastLines.shift(); });
    if (!started && /frame=\s*\d+/.test(txt)) {
      started = true; delay.liveAt = Date.now();
      send('stream:status', { state: 'live' });
      startDelay(url);
      scheduleVerify({ w: vw, h: vh, fps });
    }
  });
  ff.on('error', (e) => {
    send('stream:status', { state: 'error', message: 'خطأ ffmpeg: ' + e.message });
  });
  ff.on('close', (code) => {
    const wasLive = isLive;
    ff = null; isLive = false; stopDelay(); psbStop();
    if (wasLive) {
      send('stream:status', {
        state: 'stopped',
        message: code === 0 || code === null ? '' : (() => {
          const errs = lastLines.filter(l => /error|fail|refused|reset|timed? ?out|denied|invalid|unable|could not|end of file|forbidden|unauthori/i.test(l) && !/^Conversion failed/i.test(l));
          const shown = (errs.length ? errs : lastLines.filter(l => !/^Conversion failed/i.test(l))).slice(-2).join('\n');
          const eof = /end of file|input\/output|connection reset|broken pipe/i.test(shown);
          return 'انقطع الاتصال مع Kick.' + (eof ? '\nKick سكّر الاتصال: غالباً مفتاح البث غلط/قديم أو في بث ثاني شغال بنفس المفتاح. جدّد المفتاح من Kick (Creator Dashboard ← Stream) والصقه من جديد.' : '\nتأكد من الرابط والمفتاح.') + '\n' + shown;
        })()
      });
    }
  });
  return { ok: true };
}

function stopFfmpeg() {
  if (!ff) return;
  const p = ff;
  isLive = false; stopDelay(); psbStop();
  try { p.stdin.end(); } catch (e) {}
  setTimeout(() => { try { p.kill(); } catch (e) {} }, 1500);
  send('stream:status', { state: 'stopped', message: '' });
}

/* ===== v3.8: وضع «خاص» — ملف نسخة (.sxsync) يحوي الإعدادات والمشاهد وكل الملفات ===== */
ipcMain.handle('private:save', async (_e, data) => {
  try {
    const buf = Buffer.from(data);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const r = await dialog.showSaveDialog(win && !win.isDestroyed() ? win : undefined, {
      title: 'Stream Extra — حفظ النسخة',
      defaultPath: path.join(app.getPath('desktop'), 'StreamExtra-' + stamp + '.sxsync'),
      filters: [{ name: 'Stream Extra Copy', extensions: ['sxsync'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, buf);
    return { ok: true, file: r.filePath, size: buf.length };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('private:load', async () => {
  try {
    const r = await dialog.showOpenDialog(win && !win.isDestroyed() ? win : undefined, {
      title: 'Stream Extra — اختر ملف النسخة', properties: ['openFile'],
      filters: [{ name: 'Stream Extra Copy', extensions: ['sxsync'] }]
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    const buf = fs.readFileSync(r.filePaths[0]);
    return { ok: true, data: buf, file: r.filePaths[0] };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('settings:load', () => loadSettings());
ipcMain.handle('settings:save', (_e, s) => { try { saveSettings({ ...s }); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
ipcMain.handle('stream:start', (_e, s) => startFfmpeg(s));
ipcMain.on('stream:chunk', (_e, buf) => {
  if (!(ff && ff.stdin.writable)) return;
  if (!delay.first) delay.first = Date.now();
  const b = Buffer.from(buf);
  delay.inBytes += b.length;
  /* v4.5: سقف صارم للطابور (v4.6: ≈3 ثواني). قبل كان الطابور بلا حد فيكبر التأخير لدقائق. الآن نتخطّى المقاطع الزائدة (لقطة تتشوّش لثواني بدل تأخير يكبر بدون توقف) */
  const pend = ff.stdin.writableLength || 0;
  if (delay.rate > 0 && pend > Math.max(1.5e6, delay.rate * 2.5)) { delay.dropped++; return; }   // v5.1: سقف ≈4 ثواني (آخر حل فقط: التخفيف التدريجي للإطارات يعمل قبله، والحذف يترك تشويشاً حتى المفتاح التالي)
  try { ff.stdin.write(b); } catch (e) {}
});
ipcMain.on('stream:lag', (_e, sec) => { const v = +sec; if (isFinite(v) && v >= 0 && v < 600) delay.lag = delay.lag ? delay.lag * 0.5 + v * 0.5 : v; });
ipcMain.handle('stream:stop', () => { stopFfmpeg(); return { ok: true }; });

/* v4.1: وضع «تصوير مقطع» — حفظ التسجيل كملف على الجهاز (بدون بث) */
ipcMain.handle('clip:save', async (_e, buf) => {
  try {
    const d = new Date(), z = n => String(n).padStart(2, '0');
    const stamp = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '_' + z(d.getHours()) + '-' + z(d.getMinutes()) + '-' + z(d.getSeconds());
    const r = await dialog.showSaveDialog(win && !win.isDestroyed() ? win : undefined, {
      title: 'Stream Extra — حفظ المقطع',
      defaultPath: path.join(app.getPath('videos') || app.getPath('desktop'), 'StreamExtra-Clip-' + stamp + '.webm'),
      filters: [{ name: 'WebM video', extensions: ['webm'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, Buffer.from(buf));
    return { ok: true, file: r.filePath };
  } catch (e) { return { ok: false, error: e.message }; }
});

/* ============ التقاط الشاشة / النافذة ============ */
ipcMain.handle('capture:list', async (_e, type) => {
  try {
    const types = type === 'window' ? ['window'] : ['screen'];
    const list = await desktopCapturer.getSources({ types, thumbnailSize: { width: 360, height: 202 }, fetchWindowIcons: false });
    return list.map(s => ({ id: s.id, name: s.name, thumb: s.thumbnail.toDataURL() }));
  } catch (e) { return []; }
});

/* ============ تحميل صوت/فيديو/صورة من رابط (يوتيوب عبر yt-dlp) ============ */
const MIME = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml'
};
const MAX_BYTES = 200 * 1024 * 1024;   // v7.0: 200MB (كان 400) لتقليل ذروة الرام عند التحميل من رابط
const isYouTube = (u) => /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(u.hostname);
const ytdlpBundled = () => path.join(process.resourcesPath, 'yt-dlp.exe');
const ytdlpPath = () => path.join(dataDir, 'yt-dlp.exe');   // v6.9: نسخة في AppData تُحدَّث وتُحمَّل تلقائياً (المجلد الأساسي قد يكون للقراءة فقط)
const YTDLP_URL = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe';
let ytdlpBusy = null;
/* v6.9: لو yt-dlp غير موجود (فشل تحميله وقت التثبيت) يُنسخ من مجلد البرنامج أو يُحمَّل من GitHub تلقائياً أول ما تلصق رابط يوتيوب */
function ensureYtdlp() {
  if (ytdlpBusy) return ytdlpBusy;
  ytdlpBusy = (async () => {
    const exe = ytdlpPath();
    try { if (fs.existsSync(exe) && fs.statSync(exe).size > 5 * 1024 * 1024) return true; } catch (e) {}
    try { const b = ytdlpBundled(); if (fs.existsSync(b) && fs.statSync(b).size > 5 * 1024 * 1024) { fs.copyFileSync(b, exe); return true; } } catch (e) {}
    try {
      const res = await net.fetch(YTDLP_URL, { redirect: 'follow' });
      if (!res.ok) return false;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 5 * 1024 * 1024) return false;
      const tmpf = exe + '.dl'; fs.writeFileSync(tmpf, buf); fs.renameSync(tmpf, exe);
      return true;
    } catch (e) { return false; }
  })();
  ytdlpBusy.then(() => { ytdlpBusy = null; }, () => { ytdlpBusy = null; });
  return ytdlpBusy;
}
function updateYtdlp() {   // يوتيوب يغيّر نظامه كثيراً: عند فشل التحميل نحدّث yt-dlp مرة ثم نعيد المحاولة
  return new Promise((resolve) => {
    let p, tm;
    try { p = spawn(ytdlpPath(), ['-U'], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] }); } catch (e) { return resolve(false); }
    tm = setTimeout(() => { try { p.kill(); } catch (e) {} resolve(false); }, 60000);
    p.on('error', () => { clearTimeout(tm); resolve(false); });
    p.on('close', (c) => { clearTimeout(tm); resolve(c === 0); });
  });
}
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
/* v6.9: التعرّف على نوع الملف من محتواه (بعض المواقع ترسل Content-Type خاطئ مثل application/octet-stream) */
function sniffKind(b) {
  if (!b || b.length < 12) return '';
  const h = (n, m) => b.slice(n, n + m.length).toString('latin1') === m;
  if (b[0] === 0x89 && h(1, 'PNG')) return 'image/png';
  if (b[0] === 0xFF && b[1] === 0xD8) return 'image/jpeg';
  if (h(0, 'GIF8')) return 'image/gif';
  if (h(0, 'RIFF') && h(8, 'WEBP')) return 'image/webp';
  if (h(0, 'BM')) return 'image/bmp';
  if (h(0, 'RIFF') && h(8, 'WAVE')) return 'audio/wav';
  if (h(0, 'OggS')) return 'audio/ogg';
  if (h(0, 'fLaC')) return 'audio/flac';
  if (h(0, 'ID3') || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)) return 'audio/mpeg';
  if (h(4, 'ftyp')) return 'video/mp4';
  if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) return 'video/webm';
  return '';
}
const htmlDecode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#x2F;/gi, '/').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/* v6.9: رابط صفحة (Tenor, Imgur, Giphy, Telegram, Discord embed...) بدل رابط الملف مباشرة: نقرأ وسم og:image / og:video من الصفحة */
function mediaFromHtml(html, base, kind) {
  const metas = []; const re = /<meta\b[^>]*>/gi; let m;
  while ((m = re.exec(html))) {
    const tag = m[0], k = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag), v = /content\s*=\s*["']([^"']*)["']/i.exec(tag);
    if (k && v) metas.push([k[1].toLowerCase(), htmlDecode(v[1])]);
  }
  const keys = kind === 'image' ? ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'] : kind === 'video' ? ['og:video:secure_url', 'og:video:url', 'og:video', 'twitter:player:stream'] : ['og:audio:secure_url', 'og:audio', 'og:video:secure_url', 'og:video'];
  const out = [];
  for (const key of keys) for (const [k, v] of metas) if (k === key && v) { try { out.push(new URL(v, base).toString()); } catch (e) {} }
  if (kind !== 'image') {
    const tag = kind === 'video' ? 'video' : 'audio';
    const r2 = new RegExp('<' + tag + '[^>]*\\ssrc\\s*=\\s*["\']([^"\']+)["\']|<source[^>]*\\ssrc\\s*=\\s*["\']([^"\']+)["\']', 'i'), m2 = r2.exec(html);
    if (m2) { try { out.push(new URL(htmlDecode(m2[1] || m2[2]), base).toString()); } catch (e) {} }
  }
  return out;
}
async function fetchDirect(urlStr, kind, depth) {
  const u = new URL(urlStr);
  const hdrs = { 'User-Agent': BROWSER_UA, 'Accept': '*/*', 'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8' };
  const res = await net.fetch(u.toString(), { redirect: 'follow', headers: hdrs });
  if (!res.ok) return { ok: false, code: 'http', detail: String(res.status) };
  const len = parseInt(res.headers.get('content-length') || '0', 10);
  if (len > MAX_BYTES) return { ok: false, code: 'big' };
  const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const finalUrl = res.url || u.toString();
  if (ct === 'text/html' || ct === 'application/xhtml+xml') {
    const html = (await res.text()).slice(0, 2000000);
    if (depth >= 2) return { ok: false, code: 'type' };
    for (const c of mediaFromHtml(html, finalUrl, kind)) {
      const r = await fetchDirect(c, kind, depth + 1).catch(() => null);
      if (r && r.ok) return r;
    }
    return { ok: false, code: 'page' };   // صفحة ويب ما فيها ملف مناسب
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) return { ok: false, code: 'big' };
  const ext = path.extname(new URL(finalUrl).pathname).toLowerCase();
  const sniff = sniffKind(buf);
  let mime = '';
  if (sniff && sniff.startsWith(kind + '/')) mime = ct.startsWith(kind + '/') ? ct : sniff;
  else if (!sniff && ct.startsWith(kind + '/')) mime = ct;
  else if (!sniff && MIME[ext] && MIME[ext].startsWith(kind + '/')) mime = MIME[ext];
  else if (kind === 'audio' && (sniff === 'video/mp4' || sniff === 'video/webm' || ct.startsWith('video/'))) mime = sniff || ct;   // صوت من ملف فيديو
  if (!mime) return { ok: false, code: 'type' };
  let name = '';
  try { name = decodeURIComponent(path.basename(new URL(finalUrl).pathname) || '').replace(/\.[^.]+$/, ''); } catch (e) {}
  return { ok: true, name: name || u.hostname, mime, data: buf };
}
function ytThumb(u) {
  let id = '';
  if (/youtu\.be$/i.test(u.hostname)) id = u.pathname.slice(1).split('/')[0];
  else id = u.searchParams.get('v') || (/\/(?:shorts|embed|live)\/([\w-]{6,})/.exec(u.pathname) || [])[1] || '';
  return /^[\w-]{6,20}$/.test(id) ? id : '';
}

/* v2.6: اختيار أفضل ملف ناتج + تنظيف الصوت بـ ffmpeg حتى يكون m4a (AAC) قياسياً يشتغل 100% في المشغّل
   (ملفات يوتيوب الخام تكون أحياناً DASH مجزّأة أو webm ولا تعطي صوتاً مع الصورة). */
const MEDIA_EXT = new Set(['.m4a', '.mp3', '.aac', '.wav', '.ogg', '.opus', '.flac', '.mp4', '.m4v', '.mov', '.webm', '.mkv']);
function pickMediaFile(dir) {
  let best = null;
  for (const f of fs.readdirSync(dir)) {
    const ext = path.extname(f).toLowerCase();
    if (!MEDIA_EXT.has(ext) || /\.(part|ytdl|temp)\b/i.test(f) || f.startsWith('_clean')) continue;
    let sz = 0; try { sz = fs.statSync(path.join(dir, f)).size; } catch (e) { continue; }
    if (!best || sz > best.sz) best = { f, sz };
  }
  return best && best.f;
}
function runFfmpegQuick(args, ms) {
  return new Promise((resolve) => {
    let p, tm;
    try { p = spawn(ffmpegPath(), args, { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] }); } catch (e) { return resolve(false); }
    tm = setTimeout(() => { try { p.kill(); } catch (e) {} resolve(false); }, ms);
    p.on('error', () => { clearTimeout(tm); resolve(false); });
    p.on('close', (c) => { clearTimeout(tm); resolve(c === 0); });
  });
}
async function cleanAudioFile(dir, f) {
  try {
    if (!fs.existsSync(ffmpegPath())) return f;
    const inp = path.join(dir, f), out = path.join(dir, '_clean.m4a'), ext = path.extname(f).toLowerCase();
    const base = ['-y', '-v', 'error', '-i', inp, '-vn', '-map', '0:a:0'];
    let ok = false;
    if (ext === '.m4a' || ext === '.mp4' || ext === '.aac') ok = await runFfmpegQuick(base.concat(['-c:a', 'copy', '-movflags', '+faststart', '-f', 'mp4', out]), 90000);
    if (!ok) { try { fs.rmSync(out, { force: true }); } catch (e) {} ok = await runFfmpegQuick(base.concat(['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-f', 'mp4', out]), 180000); }
    if (ok && fs.existsSync(out) && fs.statSync(out).size > 2048) return '_clean.m4a';
  } catch (e) {}
  return f;
}

function runYtdlpOnce(url, kind) {
  return new Promise((resolve) => {
    const exe = ytdlpPath();
    if (!fs.existsSync(exe)) return resolve({ ok: false, code: 'noYtdlp' });
    let tmp;
    try { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'streamextra-')); }
    catch (e) { return resolve({ ok: false, code: 'fail', detail: e.message }); }
    const done = (r) => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} resolve(r); };
    const hasFf = fs.existsSync(ffmpegPath());
    /* v6.9: مع ffmpeg ندمج أفضل صورة H.264 حتى 720p مع الصوت (صيغ يوتيوب الجاهزة المدمجة صارت 360p فقط)، وبدونه الصيغة المدمجة */
    const fmt = kind === 'audio' ? 'bestaudio[ext=m4a]/bestaudio/best'
      : hasFf ? 'bv*[vcodec^=avc1][height<=720]+ba[ext=m4a]/bv*[height<=720]+ba/b[ext=mp4][height<=720]/b[height<=720]/b'
              : 'best[ext=mp4][height<=720]/best[height<=720]/best';
    const args = ['--no-playlist', '--no-progress', '--no-warnings', '--no-mtime', '--windows-filenames', '--retries', '3', '--fragment-retries', '3', '--socket-timeout', '20', '--max-filesize', '200M', '-f', fmt];
    if (hasFf) args.push('--ffmpeg-location', ffmpegPath());
    if (kind === 'video' && hasFf) args.push('--merge-output-format', 'mp4');
    args.push('-o', path.join(tmp, '%(title).80s.%(ext)s'), '--', url);
    let err = '', finished = false, p;
    try { p = spawn(exe, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); }
    catch (e) { return done({ ok: false, code: 'fail', detail: e.message }); }
    const timer = setTimeout(() => { try { p.kill(); } catch (e) {} }, 240000);
    p.stderr.on('data', (d) => { err = (err + d.toString()).slice(-600); });
    p.on('error', (e) => { if (finished) return; finished = true; clearTimeout(timer); done({ ok: false, code: 'fail', detail: e.message }); });
    p.on('close', async () => {
      if (finished) return; finished = true; clearTimeout(timer);
      try {
        const orig = pickMediaFile(tmp);
        if (!orig) return done({ ok: false, code: 'fail', detail: err.trim().split(/\r?\n/).pop() });
        const use = kind === 'audio' ? await cleanAudioFile(tmp, orig) : orig, ext = path.extname(use).toLowerCase();
        const data = fs.readFileSync(path.join(tmp, use));
        done({ ok: true, name: path.basename(orig, path.extname(orig)), mime: MIME[ext] || (kind === 'audio' ? 'audio/mp4' : 'video/mp4'), data });
      } catch (e) { done({ ok: false, code: 'fail', detail: e.message }); }
    });
  });
}
async function runYtdlp(url, kind) {
  if (!(await ensureYtdlp())) return { ok: false, code: 'noYtdlp' };
  let r = await runYtdlpOnce(url, kind);
  if (!r.ok && r.code === 'fail') { if (await updateYtdlp()) r = await runYtdlpOnce(url, kind); }   // مرة وحدة بعد تحديث yt-dlp
  return r;
}

ipcMain.handle('media:fetch', async (_e, req) => {
  try {
    const kind = req && ['audio', 'video', 'image'].includes(req.kind) ? req.kind : null;
    let u;
    try { u = new URL(String(req && req.url || '').trim()); } catch (e) { return { ok: false, code: 'badUrl' }; }
    if (!kind || !/^https?:$/.test(u.protocol)) return { ok: false, code: 'badUrl' };
    if (isYouTube(u)) {
      if (kind === 'image') {   // صورة من يوتيوب = الصورة المصغّرة للفيديو
        const id = ytThumb(u); if (!id) return { ok: false, code: 'type' };
        for (const q of ['maxresdefault', 'sddefault', 'hqdefault']) {
          const r = await fetchDirect('https://i.ytimg.com/vi/' + id + '/' + q + '.jpg', 'image', 0).catch(() => null);
          if (r && r.ok) { r.name = 'YouTube ' + id; return r; }
        }
        return { ok: false, code: 'type' };
      }
      return await runYtdlp(u.toString(), kind);
    }
    let r = await fetchDirect(u.toString(), kind, 0).catch((e) => ({ ok: false, code: 'fail', detail: e.message }));
    // رابط صفحة (تيك توك، تويتر، فيسبوك، فيميو...) وليس ملفاً: نجرّب yt-dlp لروابط الصوت والفيديو
    if (!r.ok && (r.code === 'page' || r.code === 'type') && kind !== 'image') {
      const y = await runYtdlp(u.toString(), kind);
      if (y.ok) return y;
      if (y.code === 'noYtdlp') return y;
    }
    return r;
  } catch (e) { return { ok: false, code: 'fail', detail: e.message }; }
});

/* v7.0: تنظيف دوري لذاكرة التخزين المؤقت (الصور والصفحات المخبأة في الرام) كل 6 دقائق */
setInterval(() => {
  try { session.defaultSession.clearCache().catch(() => {}); } catch (e) {}
  try { if (typeof KICK_PART !== 'undefined') session.fromPartition(KICK_PART).clearCache().catch(() => {}); } catch (e) {}
  try { session.fromPartition('persist:streamextra-kickweb').clearCache().catch(() => {}); } catch (e) {}
}, 6 * 60 * 1000).unref();

/* ============ v6.9: قياس ما يأخذه البرنامج من الجهاز (معالج + رام) ============
   نقرأ app.getAppMetrics() مرتين بفاصل ثانيتين ونصف (percentCPU = منذ آخر استدعاء)، ونضيف عملية ffmpeg أثناء البث (هي أثقل جزء غالباً)
   عبر PowerShell (Get-Process) لأنها عملية فرعية لا تظهر في مقاييس Electron. نسبة المعالج تُقسم على عدد الأنوية = نسبة من الجهاز كله. */
function psProc(pid) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !pid) return resolve(null);
    let out = '', p, tm;
    try { p = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', "$p=Get-Process -Id " + (pid | 0) + " -ErrorAction SilentlyContinue; if($p){ [string]::Format('{0} {1}', $p.TotalProcessorTime.TotalSeconds.ToString([cultureinfo]::InvariantCulture), $p.WorkingSet64) }"], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
    catch (e) { return resolve(null); }
    tm = setTimeout(() => { try { p.kill(); } catch (e) {} resolve(null); }, 8000);
    p.stdout.on('data', (d) => { out += d.toString(); });
    p.on('error', () => { clearTimeout(tm); resolve(null); });
    p.on('close', () => { clearTimeout(tm); const m = /([\d.]+)\s+(\d+)/.exec(out); resolve(m ? { cpuSec: parseFloat(m[1]), mem: parseInt(m[2], 10) } : null); });
  });
}
const cpuTimes = () => { let idle = 0, tot = 0; for (const c of os.cpus()) { for (const k in c.times) tot += c.times[k]; idle += c.times.idle; } return { idle, tot }; };
let perfBusy = false;
ipcMain.handle('perf:get', async () => {
  if (perfBusy) return { ok: false, busy: true };
  perfBusy = true;
  try {
    const cores = os.cpus().length || 1;
    const ffPid = ff && !ff.killed && ff.pid ? ff.pid : 0;
    app.getAppMetrics();   // تهيئة العدّاد
    const c0 = cpuTimes(), t0 = Date.now(), f0 = ffPid ? await psProc(ffPid) : null;
    await new Promise((r) => setTimeout(r, 2500));
    const metrics = app.getAppMetrics(), c1 = cpuTimes(), t1 = Date.now(), f1 = ffPid ? await psProc(ffPid) : null;
    const parts = { ui: { cpu: 0, mem: 0 }, gpu: { cpu: 0, mem: 0 }, main: { cpu: 0, mem: 0 }, other: { cpu: 0, mem: 0 }, enc: { cpu: 0, mem: 0 } };
    for (const m of metrics) {
      const k = m.type === 'Tab' ? 'ui' : m.type === 'GPU' ? 'gpu' : m.type === 'Browser' ? 'main' : 'other';
      parts[k].cpu += (m.cpu && m.cpu.percentCPU) || 0;
      parts[k].mem += ((m.memory && (m.memory.privateBytes || m.memory.workingSetSize)) || 0) / 1024;   // MB
    }
    if (f0 && f1 && t1 > t0) { parts.enc.cpu = Math.max(0, (f1.cpuSec - f0.cpuSec) / ((t1 - t0) / 1000) * 100); parts.enc.mem = f1.mem / 1048576; }
    const out = { ok: true, cores, live: !!(ffPid && f1), totalMemMB: os.totalmem() / 1048576, freeMemMB: os.freemem() / 1048576, parts: {} };
    let cpuAll = 0, memAll = 0;
    for (const k in parts) { out.parts[k] = { cpu: parts[k].cpu / cores, mem: parts[k].mem }; cpuAll += parts[k].cpu / cores; memAll += parts[k].mem; }
    out.cpu = cpuAll; out.mem = memAll;
    const dTot = c1.tot - c0.tot, dIdle = c1.idle - c0.idle;
    out.sysCpu = dTot > 0 ? Math.max(0, Math.min(100, (1 - dIdle / dTot) * 100)) : 0;
    return out;
  } catch (e) { return { ok: false, error: e.message }; }
  finally { perfBusy = false; }
});

/* ============ صوت موقع: نافذة خاصة بالموقع، صوتها يُلتقط ويروح للبث ============ */
const sites = new Map(); // url -> BrowserWindow
function normSite(u) { try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.toString() : null; } catch (e) { return null; } }
ipcMain.handle('site:open', async (_e, req) => {
  try {
    const url = normSite(req && req.url);
    if (!url) return { ok: false, error: 'bad url' };
    let sw = sites.get(url);
    if (!sw || sw.isDestroyed()) {
      sw = new BrowserWindow({
        width: 1100, height: 720, title: 'Stream Extra · ' + url, backgroundColor: '#0a0a0b',
        icon: path.join(__dirname, 'assets', 'icon.ico'),
        webPreferences: { partition: 'persist:streamextra-sites', contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
      });
      sw.setMenuBarVisibility(false);
      sites.set(url, sw);
      sw.on('closed', () => { if (sites.get(url) === sw) sites.delete(url); if (!sw._pruned) send('site:closed', url); });
      try { await sw.loadURL(url); } catch (e) { /* التحويلات قد ترمي ERR_ABORTED، نكمل */ }
    } else {
      sw.show();
    }
    if (sw.isDestroyed()) return { ok: false, error: 'closed' };
    const mediaId = sw.webContents.getMediaSourceId(win.webContents);
    return { ok: true, mediaId };
  } catch (e) { return { ok: false, error: e.message }; }
});
/* ---- كتم صوت نافذة موقع محلياً (الصوت يرجع عبر الخلاط) ---- */
ipcMain.handle('site:mute', (_e, req) => {
  const w = sites.get(normSite(req && req.url));
  if (!w || w.isDestroyed()) return { ok: false };
  try { w.webContents.setAudioMuted(!!(req && req.muted)); } catch (e) { return { ok: false }; }
  return { ok: true };
});

ipcMain.on('site:clean', (_e, urls) => {
  const keep = new Set((Array.isArray(urls) ? urls : []).map(normSite).filter(Boolean));
  for (const [u, w] of sites) { if (!keep.has(u)) { sites.delete(u); w._pruned = true; try { if (!w.isDestroyed()) w.destroy(); } catch (e) {} } }
});

/* ============ v4.2: مزج صوت التطبيقات المفتوحة (مثل خلاط ويندوز) ============
   مساعد PowerShell دائم يقرأ جلسات الصوت (Core Audio) لكل برنامج/متصفح مفتوح، ويغيّر مستواه أو يكتمه.
   التغيير على مستوى التطبيق في ويندوز فيصل لصوت سطح المكتب الملتقَط في البث أيضاً. */
const MIX_PS = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

namespace SE {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCom {}

  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint);
  }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
  }
  [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionManager2 {
    [PreserveSig] int GetAudioSessionControl(IntPtr a, uint b, out IntPtr c);
    [PreserveSig] int GetSimpleAudioVolume(IntPtr a, uint b, out IntPtr c);
    [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator e);
  }
  [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionEnumerator {
    [PreserveSig] int GetCount(out int count);
    [PreserveSig] int GetSession(int index, out IAudioSessionControl2 session);
  }
  [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl2 {
    [PreserveSig] int GetState(out int state);
    [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
    [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string name, ref Guid ctx);
    [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
    [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid ctx);
    [PreserveSig] int GetGroupingParam(out Guid g);
    [PreserveSig] int SetGroupingParam(ref Guid g, ref Guid ctx);
    [PreserveSig] int RegisterAudioSessionNotification(IntPtr n);
    [PreserveSig] int UnregisterAudioSessionNotification(IntPtr n);
    [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
    [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
    [PreserveSig] int SetDuckingPreference([MarshalAs(UnmanagedType.Bool)] bool opt);
  }
  [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface ISimpleAudioVolume {
    [PreserveSig] int SetMasterVolume(float level, ref Guid ctx);
    [PreserveSig] int GetMasterVolume(out float level);
    [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
    [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
  }
  [ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioMeterInformation {
    [PreserveSig] int GetPeakValue(out float peak);
  }

  public static class Mix {
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acc, bool inh, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder sb, ref int size);

    static Dictionary<string, string> descCache = new Dictionary<string, string>();

    static string PathOf(uint pid) {
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h == IntPtr.Zero) return "";
      try {
        StringBuilder sb = new StringBuilder(1024); int n = 1024;
        if (QueryFullProcessImageName(h, 0, sb, ref n)) return sb.ToString();
      } catch (Exception) {} finally { CloseHandle(h); }
      return "";
    }
    static string NameOf(uint pid) {
      try { return Process.GetProcessById((int)pid).ProcessName; } catch (Exception) { return ""; }
    }
    static string DescOf(string path, string fallback) {
      if (string.IsNullOrEmpty(path)) return fallback;
      string d;
      if (descCache.TryGetValue(path, out d)) return d;
      d = "";
      try { d = FileVersionInfo.GetVersionInfo(path).FileDescription; } catch (Exception) {}
      if (string.IsNullOrEmpty(d)) d = fallback;
      descCache[path] = d;
      return d;
    }
    static string KeyOf(uint pid, out string path, out string name) {
      path = PathOf(pid); name = NameOf(pid);
      if (!string.IsNullOrEmpty(path)) return path.ToLowerInvariant();
      return string.IsNullOrEmpty(name) ? "" : "proc:" + name.ToLowerInvariant();
    }

    static List<IAudioSessionControl2> Sessions() {
      List<IAudioSessionControl2> list = new List<IAudioSessionControl2>();
      IMMDeviceEnumerator en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
      IMMDevice dev; if (en.GetDefaultAudioEndpoint(0, 1, out dev) != 0 || dev == null) return list;
      Guid iid = typeof(IAudioSessionManager2).GUID; object o;
      if (dev.Activate(ref iid, 23, IntPtr.Zero, out o) != 0 || o == null) return list;
      IAudioSessionManager2 mgr = (IAudioSessionManager2)o;
      IAudioSessionEnumerator se; if (mgr.GetSessionEnumerator(out se) != 0 || se == null) return list;
      int cnt; se.GetCount(out cnt);
      for (int i = 0; i < cnt; i++) { IAudioSessionControl2 c; if (se.GetSession(i, out c) == 0 && c != null) list.Add(c); }
      return list;
    }

    class Grp {
      public string key, path, name, desc; public float vol; public bool muted = true; public float peak; public bool active; public List<string> titles = new List<string>();
    }

    static string J(string s) {
      StringBuilder sb = new StringBuilder("\"");
      foreach (char ch in (s ?? "")) {
        if (ch == '"') sb.Append("\\\"");
        else if (ch == '\\') sb.Append("\\\\");
        else if (ch < 32 || ch > 126) sb.Append("\\u").Append(((int)ch).ToString("x4"));
        else sb.Append(ch);
      }
      return sb.Append("\"").ToString();
    }

    public static string Snapshot() {
      Dictionary<string, Grp> groups = new Dictionary<string, Grp>();
      List<string> order = new List<string>();
      foreach (IAudioSessionControl2 c in Sessions()) {
        try {
          if (c.IsSystemSoundsSession() == 0) continue;
          int st; c.GetState(out st); if (st == 2) continue;
          uint pid; c.GetProcessId(out pid); if (pid == 0) continue;
          string path, name; string key = KeyOf(pid, out path, out name); if (key == "") continue;
          Grp g; if (!groups.TryGetValue(key, out g)) { g = new Grp(); g.key = key; g.path = path; g.name = name; g.desc = DescOf(path, name); g.vol = 0; groups[key] = g; order.Add(key); }
          float v = 1; ((ISimpleAudioVolume)c).GetMasterVolume(out v); if (v > g.vol) g.vol = v;
          bool m = false; ((ISimpleAudioVolume)c).GetMute(out m); if (!m) g.muted = false;
          float pk = 0; try { ((IAudioMeterInformation)c).GetPeakValue(out pk); } catch (Exception) {} if (pk > g.peak) g.peak = pk;
          if (st == 1) g.active = true;
        } catch (Exception) {}
      }
      if (order.Count > 0) {
        EnumWindows(delegate (IntPtr h, IntPtr l) {
          try {
            if (!IsWindowVisible(h)) return true;
            StringBuilder sb = new StringBuilder(256); GetWindowText(h, sb, 256);
            string t = sb.ToString().Trim(); if (t.Length == 0) return true;
            uint pid; GetWindowThreadProcessId(h, out pid);
            string path, name; string key = KeyOf(pid, out path, out name);
            Grp g; if (groups.TryGetValue(key, out g) && g.titles.Count < 4 && !g.titles.Contains(t)) g.titles.Add(t);
          } catch (Exception) {}
          return true;
        }, IntPtr.Zero);
      }
      StringBuilder o = new StringBuilder("[");
      bool first = true;
      foreach (string k in order) {
        Grp g = groups[k];
        if (!first) o.Append(","); first = false;
        o.Append("{\"key\":").Append(J(g.key)).Append(",\"path\":").Append(J(g.path)).Append(",\"name\":").Append(J(g.desc))
         .Append(",\"exe\":").Append(J(g.name)).Append(",\"vol\":").Append(((int)Math.Round(g.vol * 100)).ToString())
         .Append(",\"muted\":").Append(g.muted ? "true" : "false").Append(",\"peak\":").Append(g.peak.ToString("0.000", System.Globalization.CultureInfo.InvariantCulture))
         .Append(",\"active\":").Append(g.active ? "true" : "false").Append(",\"titles\":[");
        for (int i = 0; i < g.titles.Count; i++) { if (i > 0) o.Append(","); o.Append(J(g.titles[i])); }
        o.Append("]}");
      }
      return o.Append("]").ToString();
    }

    public static string Set(string key, int vol, int mute) {
      int n = 0; Guid ctx = Guid.Empty;
      foreach (IAudioSessionControl2 c in Sessions()) {
        try {
          uint pid; c.GetProcessId(out pid); if (pid == 0) continue;
          string path, name; if (KeyOf(pid, out path, out name) != key) continue;
          ISimpleAudioVolume sv = (ISimpleAudioVolume)c;
          if (vol >= 0) sv.SetMasterVolume(Math.Max(0f, Math.Min(1f, vol / 100f)), ref ctx);
          if (mute >= 0) sv.SetMute(mute == 1, ref ctx);
          n++;
        } catch (Exception) {}
      }
      return n.ToString();
    }
  }
}
"@
[Console]::OutputEncoding = [System.Text.Encoding]::ASCII
[Console]::Out.WriteLine('READY')
[Console]::Out.Flush()
while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Split('|')
  $id = $p[0]
  try {
    if ($p[1] -eq 'L') { $r = [SE.Mix]::Snapshot() }
    elseif ($p[1] -eq 'S') {
      $key = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[2]))
      $r = [SE.Mix]::Set($key, [int]$p[3], [int]$p[4])
    } else { $r = '0' }
    [Console]::Out.WriteLine('R' + $id + '|' + $r)
  } catch {
    [Console]::Out.WriteLine('E' + $id + '|' + (($_.Exception.Message) -replace '[^\x20-\x7e]', '?'))
  }
  [Console]::Out.Flush()
}
`;
let mixProc = null, mixReady = null, mixBuf = '', mixSeq = 0, mixIdle = null;
const mixPending = new Map(), mixIcons = new Map();
function mixStop() {
  clearTimeout(mixIdle); mixIdle = null;
  const p = mixProc; mixProc = null; mixReady = null; mixBuf = '';
  for (const [, w] of mixPending) { try { w.reject(new Error('stopped')); } catch (e) {} }
  mixPending.clear();
  if (p) { try { p.stdin.end(); } catch (e) {} try { p.kill(); } catch (e) {} }
}
function mixStart() {
  if (mixReady) return mixReady;
  if (process.platform !== 'win32') return Promise.reject(new Error('windows only'));
  mixReady = new Promise((resolve, reject) => {
    let script;
    try { script = path.join(dataDir, 'audiomix.ps1'); fs.writeFileSync(script, '\ufeff' + MIX_PS, 'utf8'); } catch (e) { return reject(e); }
    const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    let p;
    try { p = spawn(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch (e) { return reject(e); }
    mixProc = p; let ready = false, err = '';
    const timer = setTimeout(() => { if (!ready) { reject(new Error('timeout')); mixStop(); } }, 25000);
    p.stdout.setEncoding('utf8');
    p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { err += d; });
    p.stdout.on('data', d => {
      mixBuf += d; let i;
      while ((i = mixBuf.indexOf('\n')) >= 0) {
        const line = mixBuf.slice(0, i).replace(/\r$/, ''); mixBuf = mixBuf.slice(i + 1);
        if (!ready) { if (line === 'READY') { ready = true; clearTimeout(timer); resolve(); } continue; }
        const m = /^([RE])(\d+)\|([\s\S]*)$/.exec(line); if (!m) continue;
        const w = mixPending.get(+m[2]); if (!w) continue; mixPending.delete(+m[2]);
        if (m[1] === 'R') w.resolve(m[3]); else w.reject(new Error(m[3]));
      }
    });
    p.on('error', e => { clearTimeout(timer); if (!ready) reject(e); mixStop(); });
    p.on('exit', () => { clearTimeout(timer); if (!ready) reject(new Error(err.trim().slice(0, 200) || 'exit')); if (mixProc === p) mixStop(); });
  });
  mixReady.catch(() => { mixReady = null; });
  return mixReady;
}
async function mixCall(cmd) {
  await mixStart();
  clearTimeout(mixIdle); mixIdle = setTimeout(mixStop, 45000);   // يتوقف المساعد تلقائياً بعد 45 ثانية بلا استخدام
  return new Promise((resolve, reject) => {
    const id = ++mixSeq; const t = setTimeout(() => { if (mixPending.delete(id)) reject(new Error('timeout')); }, 8000);
    mixPending.set(id, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
    try { mixProc.stdin.write(id + '|' + cmd + '\n'); } catch (e) { mixPending.delete(id); clearTimeout(t); reject(e); }
  });
}
async function mixIcon(p) {
  if (!p) return '';
  if (mixIcons.has(p)) return mixIcons.get(p);
  let u = '';
  try { const img = await app.getFileIcon(p, { size: 'normal' }); u = img && !img.isEmpty() ? img.toDataURL() : ''; } catch (e) {}
  mixIcons.set(p, u); return u;
}
ipcMain.handle('mix:list', async () => {
  try {
    const raw = await mixCall('L');
    let list = JSON.parse(raw || '[]');
    const self = (process.execPath || '').toLowerCase();
    list = list.filter(x => x.path.toLowerCase() !== self);       // لا نعرض البرنامج نفسه
    for (const x of list) x.icon = await mixIcon(x.path);
    list.sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
    return { ok: true, list };
  } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
});
ipcMain.handle('mix:set', async (_e, req) => {
  try {
    if (!req || typeof req.key !== 'string' || !req.key) return { ok: false };
    const vol = Number.isFinite(req.vol) ? Math.max(0, Math.min(100, Math.round(req.vol))) : -1;
    const mute = req.muted === true ? 1 : req.muted === false ? 0 : -1;
    await mixCall('S|' + Buffer.from(req.key, 'utf8').toString('base64') + '|' + vol + '|' + mute);
    return { ok: true };
  } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
});
app.on('will-quit', () => { mixStop(); capKill(); });

/* ============ v4.3: التقاط صوت سطح المكتب «لكل تطبيق» (إخفاء دسكورد/متصفح من البث وأنت تسمعه) ============
   مساعد PowerShell (audiocap.ps1) يلتقط صوت كل تطبيق على حدة بواجهة ويندوز Process Loopback ويستثني التطبيقات المخفية عن البث،
   ثم يمزج الباقي ويرسله PCM (float32 ستيريو 48kHz) إلى الواجهة. صوت التطبيق المخفي يبقى في سماعاتك فقط. */
let capProc = null, capErr = '', capPaused = false, capGot = false, capIdle = null;
function capKill() {
  clearTimeout(capIdle); capIdle = null; capPaused = false;
  const p = capProc; capProc = null;
  if (p) { try { p.stdin.write('Q\n'); } catch (e) {} setTimeout(() => { try { p.kill(); } catch (e) {} }, 400); }
}
const b64 = (s) => Buffer.from(String(s || ''), 'utf8').toString('base64');
function capHiddenLine(list) {
  const keys = (Array.isArray(list) ? list : []).filter(k => typeof k === 'string' && k && !/[\r\n]/.test(k));
  return 'X|' + b64(keys.join('\n')) + '\n';
}
/* v4.8: مستوى كل تطبيق في البث (0-100) — يُرسل للمساعد كأسطر «مفتاح<TAB>نسبة» */
function capGainLine(map) {
  const out = [];
  if (map && typeof map === 'object') for (const k of Object.keys(map)) {
    const v = Math.round(Number(map[k]));
    if (!k || /[\r\n\t]/.test(k) || !Number.isFinite(v) || v >= 100) continue;
    out.push(k + '\t' + Math.max(0, v));
  }
  return 'G|' + b64(out.join('\n')) + '\n';
}
/* v4.7: تشغيل المساعد (مع الاختيار أن يبدأ «متوقفاً»: يجهّز كل شيء مسبقاً دون التقاط أي صوت، فيصير الإخفاء لحظياً بدل 3-6 ثوانٍ) */
function capSpawn(paused) {
  let script = path.join(__dirname, 'audiocap.ps1');
  try {
    if (!fs.existsSync(script)) return { error: 'audiocap.ps1 missing' };
    const copy = path.join(dataDir, 'audiocap.ps1');            // نسخة في AppData (مسار بلا مسافات/أحرف خاصة) لتفادي مشاكل التشغيل
    fs.writeFileSync(copy, '\ufeff' + fs.readFileSync(script, 'utf8'), 'utf8'); script = copy;
  } catch (e) {}
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  let p;
  try { p = spawn(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, SE_CAP_PAUSED: paused ? '1' : '0' } }); }
  catch (e) { return { error: String((e && e.message) || e) }; }
  capProc = p; capErr = ''; capGot = false; capPaused = !!paused;
  p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { capErr = (capErr + d).slice(-600); });
  p.stdin.on('error', () => {});
  let carry = Buffer.alloc(0);
  p.stdout.on('data', (d) => {
    if (capProc !== p) return;
    capGot = true;
    let b = carry.length ? Buffer.concat([carry, d]) : d;
    const usable = b.length - (b.length % 8);                   // إطار = 2 قناة × 4 بايت
    carry = usable < b.length ? Buffer.from(b.subarray(usable)) : Buffer.alloc(0);
    if (usable > 0 && !capPaused) send('cap:data', Buffer.from(b.subarray(0, usable)));
  });
  p.on('error', (e) => { if (capProc === p) { capProc = null; capPaused = false; send('cap:state', { state: 'dead', error: String((e && e.message) || e) }); } });
  p.on('exit', () => { if (capProc === p) { capProc = null; capPaused = false; send('cap:state', { state: 'dead', error: capErr.trim().slice(0, 240) }); } });
  try { p.stdin.write('S|' + b64((process.execPath || '').toLowerCase()) + '\n'); } catch (e) { return { error: String((e && e.message) || e) }; }
  return { p };
}
ipcMain.handle('cap:warm', () => {
  if (process.platform !== 'win32') return { ok: false, error: 'windows only' };
  if (capProc) return { ok: true, warm: true };
  const r = capSpawn(true); if (r.error) return { ok: false, error: r.error };
  clearTimeout(capIdle); capIdle = setTimeout(() => { if (capPaused) capKill(); }, 300000);   // لا يبقى جاهزاً للأبد: 5 دقائق بلا استخدام ثم يُغلق
  return { ok: true };
});
ipcMain.handle('cap:start', async (_e, req) => {
  if (process.platform !== 'win32') return { ok: false, error: 'windows only' };
  clearTimeout(capIdle); capIdle = null;
  let p = capProc;
  if (p && capPaused) {                                         // مساعد جاهز مسبقاً: نفعّله فوراً
    try { capGot = false; capPaused = false; p.stdin.write(capHiddenLine(req && req.hidden)); p.stdin.write(capGainLine(req && req.gains)); p.stdin.write('P|0\n'); }
    catch (e) { capKill(); return { ok: false, error: String((e && e.message) || e) }; }
  } else {
    capKill();
    const r = capSpawn(false); if (r.error) return { ok: false, error: r.error };
    p = r.p;
    try { p.stdin.write(capHiddenLine(req && req.hidden)); p.stdin.write(capGainLine(req && req.gains)); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }
  // ننتظر أول بيانات (تجميع الكود + تشغيل الالتقاط ~ 2-6 ثواني) — لو مات المساعد قبلها نرجع خطأ
  const ok = await new Promise((resolve) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (capGot) { clearInterval(iv); resolve(true); }
      else if (capProc !== p) { clearInterval(iv); resolve(false); }
      else if (Date.now() - t0 > 20000) { clearInterval(iv); resolve(false); }
    }, 60);
  });
  if (!ok) { const er = capErr.trim().slice(0, 240) || 'no audio helper'; if (capProc === p) capKill(); return { ok: false, error: er }; }
  return { ok: true };
});
ipcMain.handle('cap:set', (_e, req) => {
  if (!capProc) return { ok: false };
  try { capProc.stdin.write(capHiddenLine(req && req.hidden)); capProc.stdin.write(capGainLine(req && req.gains)); return { ok: true }; } catch (e) { return { ok: false }; }
});
ipcMain.on('cap:stop', () => {
  // v4.7: نوقف الالتقاط فقط ونُبقي المساعد جاهزاً (متوقفاً) ليبدأ الإخفاء التالي فوراً؛ يُغلق تلقائياً بعد 5 دقائق بلا استخدام
  const p = capProc; if (!p) return;
  try { capPaused = true; p.stdin.write('P|1\n'); clearTimeout(capIdle); capIdle = setTimeout(() => { if (capPaused) capKill(); }, 300000); }
  catch (e) { capKill(); }
});

/* ============ اختصارات عامة (تشتغل حتى والبرنامج في الخلفية أثناء اللعب) ============ */
ipcMain.handle('hotkeys:set', (_e, list) => {
  const failed = [];
  try { globalShortcut.unregisterAll(); } catch (e) {}
  for (const h of (Array.isArray(list) ? list : [])) {
    if (!h || typeof h.id !== 'string' || typeof h.combo !== 'string' || !h.combo) continue;
    try {
      const ok = globalShortcut.register(h.combo, () => send('hotkey:fire', h.id));
      if (!ok) failed.push(h.id);
    } catch (e) { failed.push(h.id); }
  }
  return { failed };
});


/* ============ ربط Kick عبر نظام المطور (OAuth 2.1 + PKCE) ============
   - تسجيل الدخول: https://id.kick.com/oauth  (يفتح المتصفح، والكود يرجع لسيرفر محلي مؤقت)
   - المشاهدين: API الرسمي  GET /public/v1/channels
   - إرسال رسائل الشات: API الرسمي  POST /public/v1/chat  (صلاحية chat:write)
   - المتابعين + رقم غرفة الشات: كيك ما بتعطيهم بالـ API الرسمي، فبنجيبهم من واجهة الموقع kick.com/api/v2
   - قراءة الشات لحظياً: Pusher (من الواجهة، ملف renderer/kick.js)
*/
const kickFile = path.join(dataDir, 'kick.json');
const KICK_ID = 'https://id.kick.com';
const KICK_API = 'https://api.kick.com/public/v1';
const KICK_SCOPES_BASE = 'user:read channel:read chat:write';
const KICK_SCOPES_WRITE = KICK_SCOPES_BASE + ' channel:write';
const KICK_SCOPES_MOD = KICK_SCOPES_WRITE + ' moderation:ban moderation:chat_message:manage';
/* v6.4: صلاحيات كاملة (مثل Streamlabs): الأحداث الرسمية (events:subscribe) لأسماء المتابعين والاشتراكات + المكافآت + الكيكس */
const KICK_SCOPES_FULL = KICK_SCOPES_MOD + ' events:subscribe channel:rewards:read kicks:read';
const KICK_DEFAULT_REDIRECT = 'http://localhost:8787/callback';
const KICK_DEFAULT_CLIENT_ID = '01M8RG15V6WZBT6MMD0HJTYHN0'; /* Client ID مدمج (نفس kick-app.json) */

/* تطبيق Kick المدمج: ضع Client ID و Client Secret مرة وحدة في app/kick-app.json (تطبيقك من kick.com/settings/developer)
   فيصير زر «تسجيل الدخول بـ Kick» يشتغل لأي مستخدم بدون أي إعدادات. */
const KD_EMBED = 'U0VLMctRmwiVCu3tdbKTPJOSTnNTCxH9baBRGBwCUek7s5Sevar49KNK9tXk3MMxGrOO+33psa3fX1+/kFDDwoDNh/ZBN9SRnvVtLX81e/onJl5Y6eIJebE6Q91n95nB'; /* نفس محتوى assets/kd.bin (مشفّر) — نسخة احتياطية داخل الكود كي يشتغل الرابط للجميع حتى لو لم يصل الملف */
function decodeKickSecret(b) {
  try {
    if (!b || b.length < 36 || b.slice(0, 4).toString() !== 'SEK1') return '';
    const k = crypto.scryptSync(['Str3am', 'Extra', '::kick', '#v3.5'].join(''), 'se-kd-salt-2026', 32);
    const d = crypto.createDecipheriv('aes-256-gcm', k, b.slice(4, 16));
    d.setAAD(Buffer.from('se')); d.setAuthTag(b.slice(b.length - 16));
    return Buffer.concat([d.update(b.slice(16, b.length - 16)), d.final()]).toString('utf8').trim();
  } catch (e) { return ''; }
}
function loadKickSecret() {
  try { const s = decodeKickSecret(fs.readFileSync(path.join(__dirname, 'assets', 'kd.bin'))); if (s) return s; } catch (e) {}
  return decodeKickSecret(Buffer.from(KD_EMBED, 'base64'));
}
function loadBuiltinApp() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'kick-app.json'), 'utf8'));
    return { clientId: String(j.clientId || '').trim() || KICK_DEFAULT_CLIENT_ID, clientSecret: String(j.clientSecret || '').trim() || loadKickSecret(), redirectUri: String(j.redirectUri || '').trim() || KICK_DEFAULT_REDIRECT };
  } catch (e) { return { clientId: KICK_DEFAULT_CLIENT_ID, clientSecret: loadKickSecret(), redirectUri: KICK_DEFAULT_REDIRECT }; }
}
const KICK_BUILTIN = loadBuiltinApp();

/* فتح رابط الدخول في Google Chrome (حيث حسابك مسجّل دخول أصلاً)، وإذا Chrome غير موجود يفتح متصفح النظام */
function findChrome() {
  const c = [];
  if (process.platform === 'win32') {
    for (const b of [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
      if (b) c.push(path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else if (process.platform === 'darwin') {
    c.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    c.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium');
  }
  return c.find(f => { try { return fs.existsSync(f); } catch (e) { return false; } }) || '';
}
async function openInChrome(url) {
  const chrome = findChrome();
  if (chrome) {
    try {
      const ch = spawn(chrome, [url], { detached: true, stdio: 'ignore' });
      ch.on('error', () => { shell.openExternal(url).catch(() => {}); });
      ch.unref();
      return true;
    } catch (e) {}
  }
  await shell.openExternal(url);
  return false;
}

/* ---------- Kick: استخراج اسم القناة من أي رابط/اسم (kick.com/popout/اسم/chat أو kick.com/اسم أو اسم) ---------- */
function parseSlug(v) {
  let x = String(v || '').trim();
  if (!x) return '';
  x = x.replace(/^https?:\/\//i, '').replace(/^(www\.)?kick\.com\/?/i, '').replace(/[?#].*$/, '');
  const parts = x.split('/').filter(Boolean);
  if (parts[0] && /^(popout|video|videos|dashboard|categories)$/i.test(parts[0])) parts.shift();
  const s = (parts[0] || '').toLowerCase();
  return /^[a-z0-9_\-]+$/i.test(s) ? s : '';
}

const WEB_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

let kick = { clientId: '', clientSecret: '', redirectUri: KICK_DEFAULT_REDIRECT, channel: '', tokens: null, user: null, web: {} };
{
  const r = loadPersist('kick.json');
  if (r.data) { kick = { ...kick, ...r.data }; if (r.restored) savePersist('kick.json', kick); }
}
if (KICK_BUILTIN.clientId && KICK_BUILTIN.clientSecret && (!kick.clientId || !kick.clientSecret || kick.clientId !== KICK_BUILTIN.clientId || kick.clientSecret !== KICK_BUILTIN.clientSecret)) {
  kick.clientId = KICK_BUILTIN.clientId; kick.clientSecret = KICK_BUILTIN.clientSecret; kick.redirectUri = KICK_BUILTIN.redirectUri;
  kick.tokens = null; kick.user = null;
}
function saveKick() { savePersist('kick.json', kick); }
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const kickPublic = () => {
  const sc = (kick.tokens && kick.tokens.scope) || '';
  return {
    clientId: kick.clientId, hasSecret: !!kick.clientSecret, hasApp: !!(kick.clientId && kick.clientSecret), builtIn: !!(KICK_BUILTIN.clientId && kick.clientId === KICK_BUILTIN.clientId), redirectUri: kick.redirectUri || KICK_DEFAULT_REDIRECT, channel: kick.channel || '',
    connected: !!(kick.tokens && kick.tokens.refresh_token), user: kick.user || null,
    canBan: /(^|\s)moderation:ban(\s|$)/.test(sc), canDelete: /(^|\s)moderation:chat_message:manage(\s|$)/.test(sc),
    canWrite: /(^|\s)channel:write(\s|$)/.test(sc), chatroomId: kick.chatroomManual ? String(kick.chatroomManual) : ''
  };
};

async function kickToken(params) {
  const body = new URLSearchParams(params).toString();
  const res = await net.fetch(KICK_ID + '/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body });
  let j = null; try { j = await res.json(); } catch (e) {}
  if (!res.ok || !j || !j.access_token) throw Object.assign(new Error((j && (j.error_description || j.error || j.message)) || ('HTTP ' + res.status)), { status: res.status });
  return j;
}
function storeTokens(j, requestedScope) {
  kick.tokens = {
    access_token: j.access_token,
    refresh_token: j.refresh_token || (kick.tokens && kick.tokens.refresh_token) || '',
    expires_at: Date.now() + (parseInt(j.expires_in, 10) || 3600) * 1000,
    scope: j.scope ? String(j.scope).replace(/,/g, ' ') : (requestedScope || (kick.tokens && kick.tokens.scope) || '')
  };
  saveKick();
}
let refreshing = null;
async function kickRefresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      if (!kick.tokens || !kick.tokens.refresh_token) throw new Error('no refresh token');
      let j;
      try {
        j = await kickToken({ grant_type: 'refresh_token', refresh_token: kick.tokens.refresh_token, client_id: kick.clientId, client_secret: kick.clientSecret });
      } catch (e) {
        if (e && (e.status === 400 || e.status === 401 || e.status === 403)) throw Object.assign(new Error('login expired'), { code: 'auth' });
        throw Object.assign(new Error('network'), { code: 'net' });   // انقطاع نت مؤقت: لا نفصل الحساب
      }
      storeTokens(j);
    } finally { refreshing = null; }
  })();
  return refreshing;
}
async function kickApi(method, pathAndQuery, body, retried) {
  if (!kick.tokens) throw Object.assign(new Error('not connected'), { code: 'auth' });
  if (Date.now() > kick.tokens.expires_at - 60000) {
    try { await kickRefresh(); } catch (e) { throw e && e.code ? e : Object.assign(new Error('login expired'), { code: 'auth' }); }
  }
  const res = await net.fetch(KICK_API + pathAndQuery, {
    method,
    headers: { authorization: 'Bearer ' + kick.tokens.access_token, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 401 && !retried) {
    try { await kickRefresh(); } catch (e) { throw e && e.code ? e : Object.assign(new Error('login expired'), { code: 'auth' }); }
    return kickApi(method, pathAndQuery, body, true);
  }
  let j = null; try { j = await res.json(); } catch (e) {}
  if (!res.ok) throw Object.assign(new Error((j && (j.message || j.error)) || ('HTTP ' + res.status)), { code: res.status === 401 ? 'auth' : 'http', status: res.status });
  return j;
}

/* ---- تسجيل الدخول: متصفح النظام + سيرفر محلي يستقبل الكود ---- */
let authBusy = false, linkCancel = null;
function waitForCode(redirect, state) {
  let cancelFn = null;
  const pr = new Promise((resolve, reject) => {
    const servers = [];
    let done = false, timer = null;
    const finish = (err, code) => {
      if (done) return; done = true; clearTimeout(timer);
      servers.forEach(sv => { try { sv.close(); } catch (e) {} });
      err ? reject(err) : resolve(code);
    };
    cancelFn = () => finish(new Error('CANCELLED'));
    const handler = (req, res) => {
      try {
        const u = new URL(req.url, 'http://localhost');
        if (u.pathname !== redirect.pathname) { res.writeHead(404); res.end(); return; }
        const err = u.searchParams.get('error');
        const ok = !err && u.searchParams.get('state') === state && u.searchParams.get('code');
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><meta charset="utf-8"><title>Stream Extra</title><body style="font-family:Segoe UI,Tahoma,sans-serif;background:#0a0a0b;color:#fff;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h1 style="color:' + (ok ? '#53fc18' : '#ff6b6b') + '">' + (ok ? '✔ تم تسجيل الدخول' : '✖ فشل الربط') + '</h1><p>' + (ok ? 'تم تسجيل دخولك تلقائياً. ارجع لبرنامج Stream Extra وتقدر تسكّر هذه الصفحة.' : 'ارجع للبرنامج وجرّب مرة ثانية.') + '</p></div></body>');
        if (ok) finish(null, u.searchParams.get('code'));
        else if (err) finish(new Error(u.searchParams.get('error_description') || err));
      } catch (e) { try { res.writeHead(400); res.end(); } catch (x) {} }
    };
    const port = parseInt(redirect.port, 10) || 80;
    let listening = 0, failed = 0;
    for (const host of ['127.0.0.1', '::1']) {
      const sv = http.createServer(handler);
      sv.on('error', () => { failed++; if (failed >= 2 && !listening) finish(new Error('PORT_BUSY')); });
      sv.listen(port, host, () => { listening++; });
      servers.push(sv);
    }
    timer = setTimeout(() => finish(new Error('TIMEOUT')), 3 * 60 * 1000);
  });
  pr.cancel = () => { try { cancelFn && cancelFn(); } catch (e) {} };
  return pr;
}
async function kickAuthFlow(redirect, scope) {
  const verifier = b64u(crypto.randomBytes(64));
  const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
  const state = b64u(crypto.randomBytes(16));
  const authUrl = KICK_ID + '/oauth/authorize?' + new URLSearchParams({
    response_type: 'code', client_id: kick.clientId, redirect_uri: redirect.toString(), scope,
    code_challenge: challenge, code_challenge_method: 'S256', state
  }).toString();
  const codeP = waitForCode(redirect, state);
  codeP.catch(() => {});
  linkCancel = codeP.cancel;
  try { send('kick:linkUrl', authUrl); } catch (e) {}
  /* v1.3.0: الربط يفتح في متصفح النظام (حيث دخولك العادي بـ Google أو Kick يشتغل صح)، والكود يرجع لسيرفر محلي مؤقت.
     ما عاد في أي نافذة تسجيل دخول داخل البرنامج. */
  await openInChrome(authUrl);
  const code = await codeP;
  return kickToken({
    grant_type: 'authorization_code', client_id: kick.clientId, client_secret: kick.clientSecret,
    redirect_uri: redirect.toString(), code_verifier: verifier, code
  });
}
async function kickConnect() {
  if (authBusy) return { ok: false, error: 'busy' };
  if (!kick.clientId || !kick.clientSecret) return { ok: false, error: 'NO_APP' };
  let redirect;
  try { redirect = new URL(kick.redirectUri || KICK_DEFAULT_REDIRECT); } catch (e) { return { ok: false, error: 'BAD_REDIRECT' }; }
  if (redirect.protocol !== 'http:' || !/^(localhost|127\.0\.0\.1)$/.test(redirect.hostname)) return { ok: false, error: 'BAD_REDIRECT' };
  authBusy = true;
  try {
    let j, used = KICK_SCOPES_FULL;
    try { j = await kickAuthFlow(redirect, KICK_SCOPES_FULL); }
    catch (e) {
      // لو كيك رفضت بعض الصلاحيات لسبب ما، نرجع تدريجياً: (الكاملة) ← (إشراف بدون أحداث) ← (كتابة) ← (الأساسية فقط)
      if (/scope/i.test(String(e && e.message))) {
        const chain = [KICK_SCOPES_MOD, KICK_SCOPES_WRITE, KICK_SCOPES_BASE];
        let lastErr = e, got = false;
        for (const sc of chain) {
          try { used = sc; j = await kickAuthFlow(redirect, sc); got = true; break; }
          catch (e2) { lastErr = e2; if (!/scope/i.test(String(e2 && e2.message))) throw e2; }
        }
        if (!got) throw lastErr;
      }
      else throw e;
    }
    storeTokens(j, used);
    // بيانات الحساب + القناة
    const me = await kickApi('GET', '/users');
    const u = me && me.data && me.data[0];
    const ch = await kickApi('GET', '/channels');
    const c = ch && ch.data && ch.data[0];
    kick.user = { id: (u && u.user_id) || (c && c.broadcaster_user_id) || null, name: (u && u.name) || '', slug: (c && c.slug) || '' };
    kick.web = {};
    /* v3.7: عند تغيير الحساب تصير القناة = قناة الحساب الجديد، ويُمسح كل ما يخص الحساب القديم */
    if (kick.user.slug) kick.channel = kick.user.slug;
    kick.chatroomManual = '';
    offCache = { slug: '', data: null }; offBackoff = 0; statsFlight = null;
    try { avatarCache.clear(); } catch (e) {}
    try { bridgeStop(); } catch (e) {}
    try { dashCloseAll(); dash.slug = ''; dash.tab = ''; } catch (e) {}
    saveKick();
    webMe = null; webMeAt = 0;
    return { ok: true, config: kickPublic() };
  } catch (e) {
    return { ok: false, error: e.message || 'FAIL' };
  } finally { authBusy = false; linkCancel = null; }
}

/* ---- بيانات الموقع (المتابعين + رقم غرفة الشات): net.fetch أولاً، ولو كلاودفلير منعتنا ننتقل لنافذة مخفية ---- */
let webLock = Promise.resolve();
function webJsonViaWindow(url) {
  return new Promise((resolve) => {
    let w;
    try {
      w = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { images: false, webgl: false, spellcheck: false, partition: 'persist:streamextra-kickweb', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    } catch (e) { return resolve(null); }
    let finished = false;
    const end = (v) => { if (finished) return; finished = true; try { if (!w.isDestroyed()) w.destroy(); } catch (e) {} resolve(v); };
    w.webContents.setUserAgent(WEB_UA);
    w.loadURL(url).catch(() => {});
    let tries = 0;
    const tick = async () => {
      if (finished) return;
      if (++tries > 14 || w.isDestroyed()) return end(null);
      try {
        const txt = await w.webContents.executeJavaScript('document.body ? document.body.innerText : ""');
        const m = String(txt || '').trim();
        if (m.startsWith('{') || m.startsWith('[')) { try { return end(JSON.parse(m)); } catch (e) {} }
      } catch (e) {}
      setTimeout(tick, 1000);
    };
    setTimeout(tick, 1500);
  });
}
function webJsonViaPage(slug) {
  return new Promise((resolve) => {
    if (!/^[a-z0-9_\-]+$/i.test(slug)) return resolve(null);
    let w;
    try {
      w = new BrowserWindow({ show: false, width: 1000, height: 700, webPreferences: { images: false, webgl: false, spellcheck: false, partition: 'persist:streamextra-kickweb', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    } catch (e) { return resolve(null); }
    let finished = false;
    const end = (v) => { if (finished) return; finished = true; try { if (!w.isDestroyed()) w.destroy(); } catch (e) {} resolve(v); };
    w.webContents.setUserAgent(WEB_UA);
    w.loadURL('https://kick.com/' + slug).catch(() => {});
    const code = `(async()=>{for(const p of ['/api/v2/channels/','/api/v1/channels/']){try{const r=await fetch(p+${JSON.stringify(slug)},{headers:{accept:'application/json'},credentials:'include'});const j=JSON.parse(await r.text());if(j&&j.chatroom)return j;}catch(e){}}return null;})()`;
    let tries = 0;
    const tick = async () => {
      if (finished) return;
      if (++tries > 12 || w.isDestroyed()) return end(null);
      try {
        if (!w.webContents.isLoading()) {
          const j = await w.webContents.executeJavaScript(code);
          if (j && j.chatroom) return end(j);
        }
      } catch (e) {}
      setTimeout(tick, 2000);
    };
    setTimeout(tick, 2500);
  });
}

/* ---- طريقة احتياطية لإيجاد رقم غرفة الشات: نفتح صفحة القناة في نافذة مخفية ونلتقط اشتراك Pusher الذي يفتحه موقع Kick نفسه ---- */
function webIdsViaSocket(slug) {
  return new Promise((resolve) => {
    if (!/^[a-z0-9_\-]+$/i.test(slug)) return resolve(null);
    let w;
    try {
      w = new BrowserWindow({ show: false, width: 1000, height: 700, webPreferences: { images: false, webgl: false, spellcheck: false, partition: 'persist:streamextra-kickweb', sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    } catch (e) { return resolve(null); }
    let finished = false, dbg = null, room = 0, chan = 0, timer = null;
    const end = (v) => {
      if (finished) return; finished = true; clearTimeout(timer);
      try { if (dbg && dbg.isAttached()) dbg.detach(); } catch (e) {}
      try { if (!w.isDestroyed()) w.destroy(); } catch (e) {}
      resolve(v);
    };
    try {
      dbg = w.webContents.debugger;
      dbg.attach('1.3');
      dbg.on('message', (_ev, method, params) => {
        if (method !== 'Network.webSocketFrameSent' && method !== 'Network.webSocketFrameReceived') return;
        const txt = params && params.response && params.response.payloadData;
        if (!txt || typeof txt !== 'string') return;
        const mr = /chatrooms[._](\d+)/.exec(txt); if (mr) room = parseInt(mr[1], 10) || room;
        const mc = /channel[._](\d+)/.exec(txt); if (mc) chan = parseInt(mc[1], 10) || chan;
        if (room) setTimeout(() => end({ id: chan || undefined, chatroom: { id: room } }), 600);
      });
      dbg.sendCommand('Network.enable', { maxTotalBufferSize: 100000, maxResourceBufferSize: 50000 }).catch(() => {});   // v7.1: لا تخزّن أجسام الردود في الرام (نحتاج إطارات WebSocket فقط)
    } catch (e) { return end(null); }
    w.webContents.setUserAgent(WEB_UA);
    w.loadURL('https://kick.com/' + slug).catch(() => {});
    timer = setTimeout(() => end(room ? { id: chan || undefined, chatroom: { id: room } } : null), 22000);
  });
}

/* ---- طريقة جديدة (v1.2): curl.exe الموجود في ويندوز 10/11. بصمة TLS تبعه تمر من Cloudflare بدون نافذة مخفية ---- */
function webJsonViaCurl(slug) {
  return new Promise((resolve) => {
    if (!/^[a-z0-9_\-]+$/i.test(slug)) return resolve(null);
    const exe = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'curl.exe') : 'curl';
    const urls = ['https://kick.com/api/v2/channels/' + slug, 'https://kick.com/api/v1/channels/' + slug];
    let i = 0;
    const next = () => {
      if (i >= urls.length) return resolve(null);
      const u = urls[i++];
      let out = '', done = false, p;
      const fin = (v) => { if (done) return; done = true; if (v) resolve(v); else next(); };
      try {
        p = spawn(exe, ['-s', '-L', '--max-time', '15', '-A', WEB_UA, '-H', 'accept: application/json', '-H', 'referer: https://kick.com/', u], { windowsHide: true });
      } catch (e) { return fin(null); }
      p.stdout.on('data', d => { out += d; if (out.length > 3e6) { try { p.kill(); } catch (e) {} } });
      p.on('error', () => fin(null));
      p.on('close', () => { try { const j = JSON.parse(out); fin(j && j.chatroom ? j : null); } catch (e) { fin(null); } });
      setTimeout(() => { try { p.kill(); } catch (e) {} fin(null); }, 18000);
    };
    next();
  });
}
async function webChannel(slug) {
  const url = 'https://kick.com/api/v2/channels/' + encodeURIComponent(slug);
  try {
    const res = await net.fetch(url, { headers: { accept: 'application/json', 'user-agent': WEB_UA, referer: 'https://kick.com/', 'accept-language': 'en-US,en;q=0.9' } });
    if (res.ok) { const j = await res.json(); if (j && j.chatroom) return j; }
  } catch (e) {}
  const run = webLock.then(async () => (await webJsonViaCurl(slug)) || (await webJsonViaPage(slug)) || (await webIdsViaSocket(slug)) || (await webJsonViaWindow(url)));
  webLock = run.catch(() => {});
  const j = await run;
  return j && j.chatroom ? j : null;
}
function toIso(s) {
  if (!s) return null;
  let x = String(s).trim();
  if (/^\d{4}-\d\d-\d\d \d/.test(x)) x = x.replace(' ', 'T');
  if (!/[zZ]|[+-]\d\d:?\d\d$/.test(x)) x += 'Z';
  const d = new Date(x);
  return isNaN(d.getTime()) ? null : d.toISOString();
}
let lastWeb = { slug: '', at: 0 };

/* ---- v1.3.0: قراءة حيّة خفيفة (كل ~2 ثانية) ---- */
const KW_LOG = [];            // آخر نتائج طلبات الموقع (للتشخيص)
function kwLog(tag, status, note) { KW_LOG.push({ t: Date.now(), tag, status, note: String(note || '').slice(0, 120) }); if (KW_LOG.length > 40) KW_LOG.shift(); }
function normChat(cr) {
  if (!cr || typeof cr !== 'object') return null;
  const en = (v) => (v && typeof v === 'object') ? !!(v.enabled != null ? v.enabled : v.enable) : !!v;
  const num = (...a) => { for (const x of a) { const n = parseInt(x, 10); if (!isNaN(n)) return n; } return 0; };
  const sm = cr.slow_mode, fm = cr.followers_mode, ac = cr.account_age, bp = cr.advanced_bot_protection;
  if (sm == null && fm == null && cr.subscribers_mode == null && cr.emotes_mode == null) return null;
  return {
    slow: en(sm), interval: num(sm && sm.message_interval, cr.message_interval),
    followers: en(fm), followMin: num(fm && fm.min_duration, cr.following_min_duration),
    subs: en(cr.subscribers_mode), emotes: en(cr.emotes_mode),
    account: en(ac), accountMin: num(ac && ac.min_duration),
    bot: en(bp), mode: cr.chat_mode || ''
  };
}
let fastCurlAt = 0;
async function kickFastRead(slug) {
  if (!/^[a-z0-9_\-]+$/i.test(slug)) return null;
  // 1) من صفحة الجسر (الصفحة اللي عدّت من Cloudflare أصلاً)
  try {
    if (bridge.w && !bridge.w.isDestroyed() && bridge.slug === slug && !bridge.w.webContents.isLoading()) {
      const code = `(async()=>{try{const r=await fetch('/api/v2/channels/${slug}',{headers:{accept:'application/json'},credentials:'include'});if(!r.ok)return {__s:r.status};return await r.json();}catch(e){return null;}})()`;
      const j = await Promise.race([bridge.w.webContents.executeJavaScript(code), new Promise(r => setTimeout(() => r(null), 6000))]);
      if (j && j.chatroom) return j;
    }
  } catch (e) {}
  // 2) طلب مباشر
  try {
    const res = await net.fetch('https://kick.com/api/v2/channels/' + encodeURIComponent(slug), { headers: { accept: 'application/json', 'user-agent': WEB_UA, referer: 'https://kick.com/' } });
    if (res.ok) { const j = await res.json(); if (j && j.chatroom) return j; }
  } catch (e) {}
  // 3) curl (كل 8 ثواني بالكثير)
  if (Date.now() - fastCurlAt > 8000) { fastCurlAt = Date.now(); try { const j = await webJsonViaCurl(slug); if (j && j.chatroom) return j; } catch (e) {} }
  return null;
}
let offCache = { slug: '', data: null }, offBackoff = 0;
async function officialChannel(own, slug) {
  if (Date.now() < offBackoff && offCache.slug === slug) return offCache.data;
  try {
    const r = await kickApi('GET', own ? '/channels' : '/channels?slug=' + encodeURIComponent(slug));
    const c = (r && r.data && r.data[0]) || null;
    offCache = { slug, data: c };
    return c;
  } catch (e) {
    if (e && e.status === 429) { offBackoff = Date.now() + 20000; if (offCache.slug === slug) return offCache.data; }
    throw e;
  }
}
let statsFlight = null;
function kickStatsShared(force) {
  if (statsFlight && !force) return statsFlight;
  const p = kickStats(force).finally(() => { if (statsFlight === p) statsFlight = null; });
  statsFlight = p; return p;
}
async function kickStats(force) {
  const ownSlug = (kick.user && kick.user.slug) || '';
  const slug = (parseSlug(kick.channel) || ownSlug).toLowerCase();
  if (!slug) return { ok: false, code: 'noChannel' };
  const own = !!ownSlug && slug === ownSlug.toLowerCase();
  const noLogin = !kick.tokens;      // وضع الشات فقط: بدون ربط المطوّر
  const out = { ok: true, slug, own, live: false, viewers: null, followers: null, subs: null, subsCanceled: null, title: '', category: '', categoryId: null, language: '', mature: null, tags: [], chat: null, startedAt: null, chatroomId: null, channelId: null, userId: own && kick.user ? kick.user.id : null, official: false, web: false, at: Date.now() };
  try {
    if (noLogin) throw Object.assign(new Error('chat-only'), { code: 'skip' });
    const c = await officialChannel(own, slug);
    if (c) {
      out.official = true; out.title = c.stream_title || '';
      out.category = (c.category && c.category.name) || ''; out.categoryId = (c.category && c.category.id) || null;
      if (Array.isArray(c.custom_tags)) out.tags = c.custom_tags.map(String);
      out.userId = c.broadcaster_user_id || out.userId;
      if (c.active_subscribers_count != null) { const n = parseInt(c.active_subscribers_count, 10); if (!isNaN(n)) out.subs = n; }
      if (c.canceled_subscribers_count != null) { const n = parseInt(c.canceled_subscribers_count, 10); if (!isNaN(n)) out.subsCanceled = n; }
      if (c.stream) { out.language = c.stream.language || ''; out.mature = c.stream.is_mature != null ? !!c.stream.is_mature : (c.stream.has_mature_content != null ? !!c.stream.has_mature_content : null); if (Array.isArray(c.stream.custom_tags) && c.stream.custom_tags.length) out.tags = c.stream.custom_tags.map(String); out.live = !!c.stream.is_live; out.viewers = out.live ? (parseInt(c.stream.viewer_count, 10) || 0) : 0; if (out.live) out.startedAt = toIso(c.stream.start_time); }
    }
  } catch (e) {
    if (e.code === 'auth') return { ok: false, code: 'auth' };
    if (e.code === 'net') return { ok: false, code: 'net' };
    if (e.code !== 'skip') out.apiError = e.message;
  }
  // الموقع: المتابعين + إعدادات الشات + رقم الغرفة. ثقيلة كل ~45 ثانية، وخفيفة كل ~2 ثانية
  const cached = kick.web && kick.web[slug];
  if (cached) { out.chatroomId = cached.chatroomId; out.channelId = cached.channelId; out.followers = cached.followers; out.userId = out.userId || cached.userId; out.chat = applyChatOverride(slug, cached.chat || null); if (!out.language) out.language = cached.language || ''; }
  const heavy = force || !cached || lastWeb.slug !== slug || Date.now() - lastWeb.at > 45000;
  let w = null;
  if (heavy) {
    lastWeb = { slug, at: Date.now() };
    w = await webChannel(slug);
    if (!w || !(w.chatroom && w.chatroom.id)) lastWeb.at = Date.now() - 35000;   // فشل؟ نعيد المحاولة بعد ~10 ثواني بدل 45
  } else {
    w = await kickFastRead(slug);
  }
  if (w) {
    out.web = true;
    const cr = w.chatroom || {};
    const nc = normChat(cr); if (nc) out.chat = nc;
    out.chat = applyChatOverride(slug, out.chat);
    if (w.livestream && typeof w.livestream === 'object' && !out.language) out.language = w.livestream.language || '';
    const fc = parseInt(w.followers_count != null ? w.followers_count : (w.followersCount != null ? w.followersCount : ''), 10);
    out.chatroomId = (w.chatroom && w.chatroom.id) || out.chatroomId;
    out.channelId = w.id || out.channelId;
    out.userId = out.userId || w.user_id || null;
    if (!isNaN(fc)) out.followers = fc;
    if (w.livestream && typeof w.livestream === 'object') {
      out.live = true;
      if (out.viewers == null) out.viewers = parseInt(w.livestream.viewer_count, 10) || 0;
      if (!out.title) out.title = w.livestream.session_title || '';
      if (!out.startedAt) out.startedAt = toIso(w.livestream.created_at);
      if (!out.category) out.category = (Array.isArray(w.livestream.categories) && w.livestream.categories[0] && w.livestream.categories[0].name) || '';
    }
    const prev = kick.web && kick.web[slug];
    kick.web = kick.web || {};
    kick.web[slug] = { chatroomId: out.chatroomId, channelId: out.channelId, followers: out.followers, userId: out.userId, chat: out.chat, language: out.language };
    if (heavy || !prev || prev.chatroomId !== out.chatroomId) saveKick();
  }
  if (!out.chatroomId && kick.chatroomManual) out.chatroomId = kick.chatroomManual;     // رقم يدوي من الإعدادات
  return out;
}

ipcMain.handle('kick:config', () => kickPublic());
ipcMain.handle('kick:save', (_e, c) => {
  c = c || {};
  const idChanged = typeof c.clientId === 'string' && c.clientId.trim() !== kick.clientId;
  if (typeof c.clientId === 'string') kick.clientId = c.clientId.trim();
  if (typeof c.clientSecret === 'string' && c.clientSecret.trim()) kick.clientSecret = c.clientSecret.trim();
  if (typeof c.redirectUri === 'string') kick.redirectUri = c.redirectUri.trim() || KICK_DEFAULT_REDIRECT;
  if (typeof c.channel === 'string') kick.channel = c.channel.trim();
  if (typeof c.chatroomId === 'string') kick.chatroomManual = parseInt(c.chatroomId.replace(/\D/g, ''), 10) || 0;
  if (idChanged) { kick.tokens = null; kick.user = null; }
  saveKick();
  return kickPublic();
});
ipcMain.handle('kick:connect', () => kickConnect());
/* v3.4: معالج الربط — إلغاء الانتظار + حالة الربط (الرابط نفسه يُرسل للواجهة عبر kick:linkUrl عشان زر «نسخ الرابط») */
ipcMain.handle('kick:linkCancel', () => { try { if (linkCancel) linkCancel(); } catch (e) {} return { ok: true }; });
ipcMain.handle('kick:linkState', () => { const c = kickPublic(); return { hasApp: c.hasApp, connected: c.connected, user: c.user, busy: authBusy }; });
ipcMain.handle('kick:disconnect', async () => {
  try {
    if (kick.tokens && kick.tokens.access_token) {
      await net.fetch(KICK_ID + '/oauth/revoke?' + new URLSearchParams({ token: kick.tokens.access_token, token_hint_type: 'access_token' }).toString(), { method: 'POST' }).catch(() => {});
    }
  } catch (e) {}
  kick.tokens = null; kick.user = null; kick.web = {}; saveKick();
  return kickPublic();
});
ipcMain.handle('kick:stats', async (_e, force) => { try { return await kickStatsShared(!!force); } catch (e) { return { ok: false, code: 'fail', error: e.message }; } });
ipcMain.handle('kick:send', async (_e, req) => {
  try {
    const text = String(req && req.text || '').trim().slice(0, 500);
    if (!text) return { ok: false, code: 'empty' };
    if (!kick.tokens) {   // v1.3.0: بدون ربط مطوّر → نرسل بجلسة حسابك على موقع Kick
      if (!(await webToken())) return { ok: false, code: 'webLogin' };
      const sl = chatSlug(); const cw = kick.web && kick.web[sl];
      const room = parseInt((req && req.chatroomId) || (cw && cw.chatroomId) || kick.chatroomManual, 10) || 0;
      if (!sl || !room) return { ok: false, code: 'noChannel' };
      const b = { content: text, type: 'message' };
      if (req && req.replyTo) b.metadata = { original_message: { id: String(req.replyTo) } };
      const r = await webCalls('send', sl, [{ m: 'POST', u: 'https://kick.com/api/v2/messages/send/' + room, b }]);
      return r.ok ? { ok: true, sent: true, id: '' } : Object.assign({}, r, { error: r.detail || '' });
    }
    let uid = req && req.broadcasterId ? parseInt(req.broadcasterId, 10) : 0;
    if (!uid && kick.user) uid = parseInt(kick.user.id, 10) || 0;
    if (!uid) return { ok: false, code: 'noChannel' };
    const body = { broadcaster_user_id: uid, content: text, type: 'user' };
    if (req && req.replyTo) body.reply_to_message_id = String(req.replyTo);
    const r = await kickApi('POST', '/chat', body);
    const d = (r && r.data) || {};
    return { ok: true, sent: d.is_sent !== false, id: d.message_id ? String(d.message_id) : '' };
  } catch (e) {
    return { ok: false, code: e.code || 'fail', status: e.status || 0, error: e.message };
  }
});
/* صور حسابات المشاهدين: API الرسمي GET /users?id=... (يحتاج الربط الرسمي، صلاحية user:read). تُخزَّن مؤقتاً. */
const avatarCache = new Map();
ipcMain.handle('kick:avatars', async (_e, ids) => {
  try {
    const list = (Array.isArray(ids) ? ids : []).map(x => parseInt(x, 10)).filter(n => n > 0).slice(0, 50);
    const need = list.filter(id => !avatarCache.has(id));
    if (need.length && kick.tokens) {
      const r = await kickApi('GET', '/users?' + need.map(i => 'id=' + i).join('&'));
      ((r && r.data) || []).forEach(u => { if (u && u.user_id != null) avatarCache.set(Number(u.user_id), String(u.profile_picture || '')); });
      need.forEach(id => { if (!avatarCache.has(id)) avatarCache.set(id, ''); });
      while (avatarCache.size > 3000) avatarCache.delete(avatarCache.keys().next().value);
    }
    const out = {}; list.forEach(id => { const v = avatarCache.get(id); if (v && /^https:\/\//i.test(v)) out[id] = v; });
    return { ok: true, avatars: out };
  } catch (e) { return { ok: false }; }
});
ipcMain.handle('kick:categories', async (_e, q) => {
  try {
    q = String(q || '').trim().slice(0, 60);
    if (!q) return { ok: true, list: [] };
    const r = await kickApi('GET', '/categories?q=' + encodeURIComponent(q));
    const list = ((r && r.data) || []).slice(0, 14).map(c => ({ id: c.id, name: c.name, thumb: c.thumbnail || '' }));
    return { ok: true, list };
  } catch (e) { return { ok: false, code: e.code || 'fail', status: e.status || 0, error: e.message }; }
});

/* ---- حفظ معلومات البث على Kick ----
   العنوان + التصنيف + الوسوم: API الرسمي (PATCH /channels).
   اللغة + محتوى +18: Kick ما بتعرضهم بالـ API الرسمي، فنحاول عبر جلسة موقع Kick (لازم تسجل دخولك مرة وحدة من زر "تسجيل دخول الموقع").
   لو الموقع رفض، تنرجع النتيجة web:false والواجهة تعرض تنبيه بدل ما تخبي المشكلة. */
const KICK_WEB_EP = [
  ['PATCH', (slug) => 'https://kick.com/api/internal/v1/channels/' + slug + '/stream-info'],
  ['PUT',   (slug) => 'https://kick.com/api/internal/v1/channels/' + slug + '/stream-info'],
  ['PUT',   (slug) => 'https://kick.com/api/v1/channels/' + slug + '/stream-info']
];
async function webUpdateInfo(slug, fields) {
  if (!/^[a-z0-9_\-]+$/i.test(slug)) return { ok: false, code: 'bad' };
  const ses = session.fromPartition(KICK_PART);
  let token = '';
  try { const ck = await ses.cookies.get({ url: 'https://kick.com', name: 'session_token' }); if (ck[0]) token = decodeURIComponent(ck[0].value); } catch (e) {}
  if (!token) return { ok: false, code: 'webLogin' };
  return new Promise((resolve) => {
    let w;
    try { w = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { images: false, webgl: false, spellcheck: false, partition: KICK_PART, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); }
    catch (e) { return resolve({ ok: false, code: 'web' }); }
    let done = false;
    const end = (v) => { if (done) return; done = true; try { if (!w.isDestroyed()) w.destroy(); } catch (e) {} resolve(v); };
    setTimeout(() => end({ ok: false, code: 'web' }), 30000);
    w.webContents.setUserAgent(WEB_UA);
    w.webContents.once('did-finish-load', async () => {
      try {
        const body = {};
        if (fields.language) body.language = fields.language;
        if (typeof fields.mature === 'boolean') { body.is_mature = fields.mature; body.mature = fields.mature; }
        const eps = KICK_WEB_EP.map(([m, f]) => [m, f(slug)]);
        const code = '(async()=>{const tk=' + JSON.stringify(token) + ',b=' + JSON.stringify(JSON.stringify(body)) + ',eps=' + JSON.stringify(eps) + ';for(const [m,u] of eps){try{const r=await fetch(u,{method:m,credentials:"include",headers:{accept:"application/json","content-type":"application/json",authorization:"Bearer "+tk},body:b});if(r.ok)return {ok:true,status:r.status};}catch(e){}}return {ok:false};})()';
        const r = await w.webContents.executeJavaScript(code);
        end(r && r.ok ? { ok: true } : { ok: false, code: 'webRejected' });
      } catch (e) { end({ ok: false, code: 'web' }); }
    });
    w.loadURL('https://kick.com/' + slug).catch(() => end({ ok: false, code: 'web' }));
  });
}
ipcMain.handle('kick:setInfo', async (_e, req) => {
  try {
    req = req || {};
    const out = { ok: true, official: false, web: null };
    const body = {};
    const title = String(req.title == null ? '' : req.title).trim();
    if (title) body.stream_title = title.slice(0, 140);
    const cid = parseInt(req.categoryId, 10);
    if (cid > 0) body.category_id = cid;
    if (Array.isArray(req.tags)) body.custom_tags = req.tags.map(x => String(x).trim()).filter(Boolean).slice(0, 10);
    if (Object.keys(body).length) { await kickApi('PATCH', '/channels', body); out.official = true; }
    const wantWeb = !!req.language || typeof req.mature === 'boolean';
    if (wantWeb) {
      const slug = ((kick.user && kick.user.slug) || '').toLowerCase();
      const r = await webUpdateInfo(slug, { language: req.language ? String(req.language) : '', mature: typeof req.mature === 'boolean' ? req.mature : undefined });
      out.web = r.ok ? true : (r.code || false);
    }
    return out;
  } catch (e) { return { ok: false, code: e.code || 'fail', status: e.status || 0, error: e.message }; }
});
ipcMain.handle('kick:openWeb', async (_e, kind) => {
  if (kind === 'dashboard') { openKickWindow('https://dashboard.kick.com/'); return { ok: true }; }
  if (kind === 'popout') { const sl = (ownSlugNow() || parseSlug(kick.channel)); if (sl) { openKickWindow('https://kick.com/popout/' + sl + '/chat', 520, 820); return { ok: true }; } return { ok: false }; }
  return { ok: false };
});


/* ============ v1.3.0: إجراءات القناة (إعدادات الشات) + الكلمات المحظورة عبر جلسة موقع Kick ============
   Kick ما توفّر API رسمي لإعدادات الشات (المتابعين فقط / المشتركين فقط / الوضع البطيء ...)،
   فنرسلها بنفس جلسة موقع Kick اللي سجّلت دخولك فيها (زر "تسجيل دخول موقع Kick" مرة وحدة).
   كل محاولة وردّها (رقم HTTP) تنسجل وتظهر في ⓘ تشخيص الشات عشان لو Kick غيّرت المسار نعرف بالضبط وين المشكلة. */
let kwWin = null, kwSlug = '', kwIdle = null;
const kwHit = {};
function kwClose() { clearTimeout(kwIdle); try { if (kwWin && !kwWin.isDestroyed()) kwWin.destroy(); } catch (e) {} kwWin = null; kwSlug = ''; }
function kwOpen(slug) {
  clearTimeout(kwIdle); kwIdle = setTimeout(kwClose, 120000);
  if (kwWin && !kwWin.isDestroyed() && kwSlug === slug && !kwWin.webContents.isLoading()) return Promise.resolve(kwWin);
  kwClose(); kwSlug = slug;
  return new Promise((resolve) => {
    let w;
    try { w = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { images: false, webgl: false, spellcheck: false, partition: KICK_PART, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); }
    catch (e) { return resolve(null); }
    kwWin = w; w.webContents.setUserAgent(WEB_UA);
    let done = false; const fin = (v) => { if (done) return; done = true; resolve(v); };
    setTimeout(() => fin(null), 25000);
    w.webContents.once('did-finish-load', () => fin(w));
    w.loadURL('https://kick.com/' + slug).catch(() => fin(null));
  });
}
const KW_PAGE_JS = `(async (tk, calls) => {
  const xs = decodeURIComponent((document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/) || [])[1] || '');
  const res = [];
  for (const c of calls) {
    try {
      const h = { accept: 'application/json' };
      if (c.b !== undefined) h['content-type'] = 'application/json';
      if (tk) h.authorization = 'Bearer ' + tk;
      if (xs) h['x-xsrf-token'] = xs;
      const r = await fetch(c.u, { method: c.m, credentials: 'include', headers: h, body: c.b === undefined ? undefined : JSON.stringify(c.b) });
      const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) {}
      res.push({ u: c.u, m: c.m, s: r.status, j: r.ok ? j : null, t: txt.slice(0, 140) });
      if (r.ok) return { ok: true, hit: res.length - 1, res };
    } catch (e) { res.push({ u: c.u, m: c.m, s: 0, t: String(e).slice(0, 100) }); }
  }
  return { ok: false, res };
})`;
async function webCalls(tag, slug, calls) {
  if (!/^[a-z0-9_\-]+$/i.test(slug)) return { ok: false, code: 'bad' };
  let token = '';
  try { const ck = await session.fromPartition(KICK_PART).cookies.get({ url: 'https://kick.com', name: 'session_token' }); if (ck[0]) token = decodeURIComponent(ck[0].value); } catch (e) {}
  if (!token) return { ok: false, code: 'webLogin' };
  // الطريقة اللي نجحت قبل كذا تنجرّب أول
  const first = kwHit[tag];
  const list = calls.map((c, i) => ({ ...c, _i: i }));
  if (first != null) list.sort((a, b) => (a._i === first ? -1 : b._i === first ? 1 : 0));
  const w = await kwOpen(slug);
  if (!w) return { ok: false, code: 'web' };
  let r;
  try {
    r = await Promise.race([w.webContents.executeJavaScript(KW_PAGE_JS + '(' + JSON.stringify(token) + ',' + JSON.stringify(list.map(({ _i, ...c }) => c)) + ')'), new Promise((res) => setTimeout(() => res(null), 25000))]);
  } catch (e) { kwLog(tag, 0, e && e.message); return { ok: false, code: 'web' }; }
  if (!r) return { ok: false, code: 'web' };
  (r.res || []).forEach((x) => kwLog(tag, x.s, x.m + ' ' + String(x.u).replace('https://kick.com', '') + ' ' + (x.t || '')));
  if (r.ok) { kwHit[tag] = list[r.hit]._i; return { ok: true, data: (r.res[r.hit] || {}).j }; }
  const sts = (r.res || []).map((x) => x.s);
  const code = sts.some((s) => s === 401 || s === 419) ? 'webLogin' : (sts.some((s) => s === 403) ? 'webForbidden' : 'webRejected');
  /* سبب الرفض كما كتبته Kick نفسها (مثلاً: المدة غير مسموحة) عشان يظهر للمستخدم بدل رقم مبهم */
  let detail = '';
  for (const x of (r.res || [])) {
    if (!(x.s >= 400 && x.s < 500) || x.s === 404 || x.s === 405 || !x.t) continue;
    try { const j = JSON.parse(x.t); detail = String((j && (j.message || j.error || (j.errors && JSON.stringify(j.errors)))) || '').slice(0, 140); } catch (e) { detail = /^\s*</.test(x.t) ? '' : String(x.t).slice(0, 100); }
    if (detail) break;
  }
  return { ok: false, code, status: sts[sts.length - 1] || 0, detail };
}
const ownSlugNow = () => ((kick.user && kick.user.slug) || '').toLowerCase();
/* قناتك أنت (التوقعات لقناتك فقط): الربط الرسمي ← حساب موقع Kick المسجّل ← اسم القناة */
/* v3.4: قراءة طازجة لإعدادات الشات (بدون كاش) + تثبيت مؤقت للقيم المطلوبة حتى لا ترجع القراءات القديمة الخيار لوضعه السابق */
const chatOv = {};
const CHAT_KEYS = ['slow', 'followers', 'subs', 'emotes', 'account', 'bot'];
async function freshChat(slug) {
  try {
    const v2 = 'https://kick.com/api/v2/channels/' + slug, ts = Date.now();
    const r = await webCalls('chatread', slug, [
      { m: 'GET', u: v2 + '/chatroom?_=' + ts },
      { m: 'GET', u: v2 + '?_=' + ts }
    ]);
    if (!r.ok || !r.data) return null;
    const d = r.data; return normChat(d.chatroom || d.data || d);
  } catch (e) { return null; }
}
function chatDiff(s, cur) {
  if (!cur) return CHAT_KEYS.filter((k) => s[k]).concat([]);
  const ks = [];
  CHAT_KEYS.forEach((k) => { if (!!s[k] !== !!cur[k]) ks.push(k); });
  if (s.slow && s.interval !== cur.interval) ks.push('interval');
  if (s.followers && s.followMin !== cur.followMin) ks.push('followMin');
  if (s.account && s.accountMin !== cur.accountMin) ks.push('accountMin');
  return ks;
}
function applyChatOverride(slug, chat) {
  const o = chatOv[slug]; if (!o || !chat) return chat;
  if (Date.now() > o.until) { delete chatOv[slug]; return chat; }
  if (o.keys.every((k) => chat[k] === o.s[k])) { delete chatOv[slug]; return chat; }
  const out = Object.assign({}, chat); o.keys.forEach((k) => { out[k] = o.s[k]; }); return out;
}
ipcMain.handle('kick:setChat', async (_e, req) => {
  try {
    const slug = ownSlugNow() || parseSlug(kick.channel); if (!slug) return { ok: false, code: 'noOwn' };
    const fresh = await freshChat(slug);
    const cur = fresh || (kick.web && kick.web[slug] && kick.web[slug].chat) || {};
    const s = Object.assign({ slow: false, interval: 5, followers: false, followMin: 0, subs: false, emotes: false, account: false, accountMin: 0, bot: false }, cur, (req && req.patch) || {});
    const I = (v, a, b, d) => { const n = parseInt(v, 10); return isNaN(n) ? d : Math.max(a, Math.min(b, n)); };
    s.interval = I(s.interval, 1, 300, 5); s.followMin = I(s.followMin, 0, 43200, 0); s.accountMin = I(s.accountMin, 0, 43200, 0);
    ['slow', 'followers', 'subs', 'emotes', 'account', 'bot'].forEach((k) => { s[k] = !!s[k]; });
    const flat = { slow_mode: s.slow, message_interval: s.interval, followers_mode: s.followers, following_min_duration: s.followMin, subscribers_mode: s.subs, emotes_mode: s.emotes };
    const nested = { slow_mode: { enabled: s.slow, message_interval: s.interval }, followers_mode: { enabled: s.followers, min_duration: s.followMin }, subscribers_mode: { enabled: s.subs }, emotes_mode: { enabled: s.emotes }, account_age: { enabled: s.account, min_duration: s.accountMin }, advanced_bot_protection: { enabled: s.bot } };
    const v2 = 'https://kick.com/api/v2/channels/' + slug, v1i = 'https://kick.com/api/internal/v1/channels/' + slug;
    const calls = [
      { m: 'PUT', u: v2 + '/chatroom/settings', b: flat },
      { m: 'PATCH', u: v2 + '/chatroom/settings', b: flat },
      { m: 'PUT', u: v1i + '/chatroom/settings', b: flat },
      { m: 'PUT', u: v2 + '/chatroom', b: nested },
      { m: 'PATCH', u: v1i + '/chatroom', b: nested },
      { m: 'PUT', u: v1i + '/chatroom/settings', b: nested },
      { m: 'PATCH', u: v2 + '/chatroom', b: Object.assign({}, flat, nested) },
      { m: 'PUT', u: 'https://kick.com/api/v1/channels/' + slug + '/chatroom/settings', b: Object.assign({}, flat, nested) },
      { m: 'PATCH', u: v1i + '/chatroom/settings', b: Object.assign({}, flat, nested) }
    ];
    /* v3.3: أوامر الشات الرسمية (/slow /followonly /subonly /emoteonly) عبر chat-commands أولاً (نفس طريقة واجهة Kick)، ثم مسارات الإعدادات كاحتياط */
    const cmds = [];
    const chg = (k) => s[k] !== !!cur[k] || (cur[k] === undefined && s[k]);
    if (chg('slow') || (s.slow && s.interval !== cur.interval)) cmds.push(['slow', s.slow ? 'on ' + s.interval : 'off']);
    if (chg('followers') || (s.followers && s.followMin !== cur.followMin)) cmds.push(['followonly', s.followers ? 'on' + (s.followMin ? ' ' + s.followMin : '') : 'off']);
    if (chg('subs')) cmds.push(['subonly', s.subs ? 'on' : 'off']);
    if (chg('emotes')) cmds.push(['emoteonly', s.emotes ? 'on' : 'off']);
    const changed = chatDiff(s, cur);
    if (!changed.length) return { ok: true, state: s, same: true };
    const onlyCmdKeys = !(chg('account') || chg('bot') || (s.account && s.accountMin !== cur.accountMin));
    const verify = async () => {
      await new Promise((res) => setTimeout(res, 700));
      const f = await freshChat(slug);
      if (!f) return null;                       // ما قدرنا نتحقق: نثق بردّ Kick
      return changed.every((k) => f[k] === s[k]);
    };
    let r = null;
    if (cmds.length && onlyCmdKeys) {
      let allOk = true;
      for (const [command, parameter] of cmds) {
        const rc = await webCalls('chatcmd', slug, [
          { m: 'POST', u: v2 + '/chat-commands', b: { command, parameter } },
          { m: 'POST', u: v2 + '/chat-commands', b: { command: '/' + command, parameter } },
          { m: 'POST', u: v1i + '/chat-commands', b: { command, parameter } }
        ]);
        if (!rc.ok) { allOk = false; break; }
      }
      if (allOk) { const v = await verify(); if (v !== false) r = { ok: true }; }
    }
    if (!r) {
      r = await webCalls('chat', slug, calls);
      if (r.ok) { const v = await verify(); if (v === false) r = { ok: false, code: 'notApplied' }; }
    }
    if (r.ok) {
      kick.web = kick.web || {}; kick.web[slug] = Object.assign({}, kick.web[slug] || {}, { chat: s });
      chatOv[slug] = { s, keys: changed, until: Date.now() + 25000 };
    }
    return Object.assign({ state: s }, r);
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});
ipcMain.handle('kick:words', async (_e, req) => {
  try {
    const slug = ownSlugNow() || parseSlug(kick.channel); if (!slug) return { ok: false, code: 'noOwn' };
    req = req || {}; const op = String(req.op || 'list'); const word = String(req.word || '').trim().slice(0, 60);
    const bases = ['https://kick.com/api/internal/v1/channels/' + slug + '/banned-words', 'https://kick.com/api/v2/channels/' + slug + '/banned-words', 'https://kick.com/api/v2/channels/' + slug + '/chatroom/banned-words'];
    let calls;
    if (op === 'add') { if (!word) return { ok: false, code: 'empty' }; calls = bases.flatMap((u) => [{ m: 'POST', u, b: { word } }, { m: 'POST', u, b: { words: [word] } }]); }
    else if (op === 'remove') { if (!word) return { ok: false, code: 'empty' }; calls = bases.map((u) => ({ m: 'DELETE', u: u + '/' + encodeURIComponent(req.id || word) })); }
    else calls = bases.map((u) => ({ m: 'GET', u }));
    const r = await webCalls('words-' + op, slug, calls);
    if (!r.ok) return r;
    if (op !== 'list') return { ok: true };
    let d = r.data; if (d && !Array.isArray(d)) d = d.data || d.banned_words || d.words || d.items || [];
    const list = (Array.isArray(d) ? d : []).map((x) => typeof x === 'string' ? { word: x } : { word: String(x.word || x.name || x.text || ''), id: x.id }).filter((x) => x.word);
    return { ok: true, list };
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});

/* ---- إجراءات المشرف عبر API الرسمي (حذف رسالة / تايم أوت / حظر / فك حظر) ---- */
ipcMain.handle('kick:mod', async (_e, req) => {
  try {
    req = req || {};
    const bid = parseInt((kick.user && kick.user.id) || req.broadcasterId, 10) || 0;
    if (!bid) return { ok: false, code: 'noChannel' };
    const act = String(req.action || '');
    if (act === 'delete') {
      if (!req.messageId) return { ok: false, code: 'empty' };
      await kickApi('DELETE', '/chat/' + encodeURIComponent(String(req.messageId)));
      return { ok: true };
    }
    const uid = parseInt(req.userId, 10) || 0;
    if (!uid) return { ok: false, code: 'noUser' };
    if (act === 'timeout' || act === 'ban') {
      const body = { broadcaster_user_id: bid, user_id: uid };
      if (act === 'timeout') body.duration = Math.max(1, Math.min(10080, parseInt(req.minutes, 10) || 10));
      if (req.reason) body.reason = String(req.reason).slice(0, 100);
      await kickApi('POST', '/moderation/bans', body);
      return { ok: true };
    }
    if (act === 'unban') { await kickApi('DELETE', '/moderation/bans', { broadcaster_user_id: bid, user_id: uid }); return { ok: true }; }
    return { ok: false, code: 'bad' };
  } catch (e) { return { ok: false, code: e.code || 'fail', status: e.status || 0, error: e.message }; }
});


/* ============ v1.3.0: الشات الثنائي بدون تطبيق مطوّر + أوامر الشات ============
   كل هذا يعمل بجلسة تسجيل دخول موقع Kick (زر "تسجيل دخول موقع Kick" مرة وحدة) أو بالربط الرسمي لو موجود.
   مسارات الويب غير موثّقة رسمياً، فكل محاولة وردّها (رقم HTTP) تنسجل وتظهر في ⓘ تشخيص الشات. */
let webMe = null, webMeAt = 0;
const chatSlug = () => (parseSlug(kick.channel) || ownSlugNow());
/* v1.3.0: تسجيل دخول حسابك على موقع Kick (بدون تطبيق مطوّر). الجلسة تنحفظ في نفس جلسة Kick الدائمة،
   والأوامر/الإرسال تستخدم كوكي session_token منها. */
async function webToken() {
  try {
    const ck = await session.fromPartition(KICK_PART).cookies.get({ url: 'https://kick.com', name: 'session_token' });
    return ck[0] && ck[0].value ? decodeURIComponent(ck[0].value) : '';
  } catch (e) { return ''; }
}
let kloginWin = null;
ipcMain.handle('kick:webLogin', async () => {
  try {
    if (await webToken()) return { ok: true, already: true };
    if (kloginWin && !kloginWin.isDestroyed()) { kloginWin.focus(); return { ok: false, code: 'busy' }; }
    return await new Promise((resolve) => {
      let w;
      try {
        w = new BrowserWindow({ width: 520, height: 780, title: 'Kick', backgroundColor: '#0a0a0b', autoHideMenuBar: true, parent: win || undefined,
          icon: path.join(__dirname, 'assets', 'icon.ico'),
          webPreferences: { partition: KICK_PART, contextIsolation: true, nodeIntegration: false, sandbox: true } });
      } catch (e) { return resolve({ ok: false, code: 'fail' }); }
      kloginWin = w; w.webContents.setUserAgent(WEB_UA); attachPopupRules(w.webContents);
      let done = false, iv = null;
      const fin = (v) => { if (done) return; done = true; clearInterval(iv); resolve(v); };
      iv = setInterval(async () => {
        if (done) return;
        if (await webToken()) {
          await persistKickCookies();
          try { dashRestart(); } catch (e) {}
          fin({ ok: true });
          setTimeout(() => { try { if (!w.isDestroyed()) w.close(); } catch (e) {} }, 700);
        }
      }, 1200);
      w.on('closed', async () => { kloginWin = null; fin({ ok: !!(await webToken()), closed: true, external: Date.now() - extLogin.last < 4000 }); });
      w.loadURL('https://kick.com/').catch(() => {});
    });
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});
/* طريقة بديلة: لصق session_token من متصفحك (لو Google منع الدخول داخل البرنامج) */
async function applyWebToken(raw) {
  try {
    let v = String(raw || '').trim().replace(/^session_token\s*=\s*/i, '').replace(/^["']|["']$/g, '');
    if (!v || v.length < 10 || v.length > 4000 || /\s/.test(v)) return { ok: false, code: 'bad' };
    try { v = decodeURIComponent(v); } catch (e) {}
    await session.fromPartition(KICK_PART).cookies.set({ url: 'https://kick.com', name: 'session_token', value: encodeURIComponent(v), domain: '.kick.com', path: '/', secure: true, httpOnly: false, sameSite: 'no_restriction', expirationDate: Math.floor(Date.now() / 1000) + KEEP_DAYS * 86400 });
    webMe = null; webMeAt = 0; kwClose(); try { dashRestart(); } catch (e) {}
    try { await persistKickCookies(); } catch (e) {}
    return { ok: true };
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
}
ipcMain.handle('kick:webToken', async (_e, raw) => applyWebToken(raw));
/* v6.6: الدخول بحساب Google / Apple من متصفحك العادي (حسابك المفتوح فيه) بدل إدخال الإيميل داخل البرنامج.
   Google تمنع الدخول داخل أي برنامج، والدخول بالمتصفح ما ينقل الجلسة للبرنامج لحاله، فنفتح صفحة مساعدة محلية (127.0.0.1 فقط):
   سجّل دخولك في kick.com بالمتصفح، اضغط الإشارة المرجعية مرة وحدة، فتنتقل الجلسة للبرنامج. كل طلب محمي برمز عشوائي لمنع أي موقع من حقن جلسة. */
const extLogin = { srv: null, port: 0, nonce: '', timer: null, last: 0 };
function extEsc(x) { return String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function extPage(port, nonce, msg) {
  const bm = "javascript:(function(){var m=document.cookie.match(/(?:^|;\\s*)session_token=([^;]+)/);if(!m){alert('session_token not found - sign in to kick.com first / سجّل دخولك في kick.com أولاً');return;}location.href='http://127.0.0.1:" + port + "/t?n=" + nonce + "&v='+encodeURIComponent(m[1]);})();";
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stream Extra · Kick</title>' +
    '<style>body{margin:0;background:#0a0a0b;color:#eee;font:15px/1.7 Segoe UI,Tahoma,sans-serif;display:grid;place-items:center;min-height:100vh}main{width:min(640px,92vw);padding:28px 0}h1{font-size:22px;margin:0 0 4px}small{color:#9a9aa3}.st{background:#141416;border:1px solid #26262b;border-radius:14px;padding:14px 16px;margin:12px 0}.st b{display:block;margin-bottom:4px}.n{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#53fc18;color:#06210f;font-weight:800;font-size:13px;margin-inline-end:8px}a.btn{display:inline-block;margin-top:6px;padding:9px 18px;border-radius:10px;background:#53fc18;color:#06210f;font-weight:800;text-decoration:none}a.bm{cursor:grab;background:#2a2a30;color:#fff;border:1px dashed #53fc18}details{margin-top:14px;color:#bbb}input{width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid #333;background:#0a0a0b;color:#eee;direction:ltr;margin:8px 0}button{padding:8px 16px;border:0;border-radius:8px;background:#53fc18;color:#06210f;font-weight:800;cursor:pointer}.ok{color:#53fc18;font-size:20px;font-weight:800}.er{color:#ff6b6b}</style></head><body><main>' +
    (msg ? msg : (
    '<h1>الدخول إلى Kick بحساب Google / Apple</h1><small>Sign in to Kick with Google / Apple · مرة وحدة وتبقى محفوظة / once, then saved</small>' +
    '<div class="st"><b><span class="n">1</span>افتح Kick وسجّل دخولك بحساب Google</b><small>Open Kick and sign in with Google (your already-open account, nothing typed into the app)</small><br><a class="btn" href="https://kick.com/" target="_blank" rel="noopener">kick.com</a></div>' +
    '<div class="st"><b><span class="n">2</span>اسحب هذا الزر إلى شريط الإشارات (مرة وحدة)</b><small>Drag this button to your bookmarks bar, one time (Ctrl+Shift+B shows the bar)</small><br><a class="btn bm" href="' + extEsc(bm) + '" onclick="return false">⇪ Stream Extra</a></div>' +
    '<div class="st"><b><span class="n">3</span>وأنت داخل kick.com اضغط على الإشارة</b><small>While on kick.com, click the bookmark — the session moves to the app and this page says Done</small></div>' +
    '<details><summary>الإشارة ما اشتغلت؟ الصق session_token يدوياً / Bookmark did not work? Paste session_token</summary><form action="/t" method="get"><input type="hidden" name="n" value="' + nonce + '"><input name="v" type="password" placeholder="session_token" autocomplete="off"><button>حفظ / Save</button></form><small>F12 → Application → Cookies → kick.com → session_token</small></details>')) +
    '</main></body></html>';
}
function extStop() { try { clearTimeout(extLogin.timer); } catch (e) {} const sv = extLogin.srv; extLogin.srv = null; if (sv) { try { sv.close(); } catch (e) {} } }
async function extStart() {
  if (extLogin.srv && extLogin.port) { clearTimeout(extLogin.timer); extLogin.timer = setTimeout(extStop, 15 * 60 * 1000); return true; }
  extLogin.nonce = crypto.randomBytes(18).toString('hex');
  for (let port = 8788; port < 8798; port++) {
    const ok = await new Promise((resolve) => {
      const sv = http.createServer(async (req, res) => {
        const send2 = (code, html) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }); res.end(html); };
        try {
          const u = new URL(req.url, 'http://127.0.0.1');
          if (u.pathname === '/') return send2(200, extPage(extLogin.port, extLogin.nonce));
          if (u.pathname === '/t') {
            if (u.searchParams.get('n') !== extLogin.nonce) return send2(403, extPage(extLogin.port, extLogin.nonce, '<h1 class="er">رمز غير صالح / Invalid code</h1>'));
            const r = await applyWebToken(u.searchParams.get('v'));
            if (!r.ok) return send2(200, extPage(extLogin.port, extLogin.nonce, '<h1 class="er">القيمة غير صالحة / Invalid value</h1><p><a class="btn" href="/">←</a></p>'));
            send('kick:webSession', { ok: true });
            try { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } } catch (e) {}
            send2(200, extPage(extLogin.port, extLogin.nonce, '<p class="ok">✔ تم تسجيل الدخول — ارجع إلى البرنامج<br><small>Done — return to the app. You can close this tab.</small></p><script>history.replaceState(null,"","/done")</script>'));
            setTimeout(extStop, 4000);
            return;
          }
          send2(404, '<!doctype html>404');
        } catch (e) { send2(500, 'error'); }
      });
      sv.once('error', () => resolve(false));
      sv.listen(port, '127.0.0.1', () => { extLogin.srv = sv; extLogin.port = port; resolve(true); });
    });
    if (ok) { extLogin.timer = setTimeout(extStop, 15 * 60 * 1000); return true; }
  }
  return false;
}
async function startExternalLogin() {
  const now = Date.now(); if (now - extLogin.last < 3000) return; extLogin.last = now;
  try { if (kloginWin && !kloginWin.isDestroyed()) kloginWin.close(); } catch (e) {}
  if (await extStart()) shell.openExternal('http://127.0.0.1:' + extLogin.port + '/');
}
ipcMain.handle('kick:extLogin', async () => { try { await startExternalLogin(); return { ok: true }; } catch (e) { return { ok: false }; } });
ipcMain.handle('kick:webLogout', async () => {
  try {
    const ses = session.fromPartition(KICK_PART);
    const list = await ses.cookies.get({});
    for (const c of list) {
      if (!/(^|\.)kick\.com$/i.test(String(c.domain || '').replace(/^\./, ''))) continue;
      try { await ses.cookies.remove('https://' + String(c.domain || 'kick.com').replace(/^\./, '') + (c.path || '/'), c.name); } catch (e) {}
    }
    try { await ses.clearStorageData({ storages: ['localstorage', 'indexdb', 'serviceworkers', 'cachestorage'] }); } catch (e) {}
    webMe = null; webMeAt = 0; kwClose();
    try { fs.unlinkSync(KSESS_FILE()); } catch (e) {}   // v6.5: تسجيل الخروج يحذف النسخة الاحتياطية أيضاً
    return { ok: true };
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});
ipcMain.handle('kick:webState', async (_e, force) => {
  try {
    const tk = await webToken();
    if (!tk) { webMe = null; return { ok: true, login: false }; }
    if (force || !webMe || Date.now() - webMeAt > 600000) {
      webMeAt = Date.now();
      const r = await webCalls('me', chatSlug() || 'kick', [{ m: 'GET', u: 'https://kick.com/api/v1/user' }]);
      if (r.ok && r.data) {
        const d = r.data.data || r.data;
        webMe = { id: d.id || null, name: d.username || d.name || (d.streamer_channel && d.streamer_channel.slug) || '', slug: String((d.streamer_channel && d.streamer_channel.slug) || d.username || '').toLowerCase().replace(/_/g, '-') };
        if (!parseSlug(kick.channel) && webMe.slug) { kick.channel = webMe.slug; saveKick(); }
      } else if (r.code === 'webLogin') { webMe = null; return { ok: true, login: false, expired: true }; }
    }
    return { ok: true, login: true, user: webMe };
  } catch (e) { return { ok: false, login: false }; }
});
/* أوامر الشات: حظر / تايم أوت / فك حظر / مسح الشات بالاسم عبر جلسة الموقع */
ipcMain.handle('kick:cmdWeb', async (_e, req) => {
  try {
    req = req || {}; const slug = chatSlug(); if (!slug) return { ok: false, code: 'noChannel' };
    const v2 = 'https://kick.com/api/v2/channels/' + slug, v1i = 'https://kick.com/api/internal/v1/channels/' + slug;
    const user = String(req.user || '').replace(/^@/, '').trim().slice(0, 60); const act = String(req.action || '');
    let calls;
    if (act === 'ban') calls = [{ m: 'POST', u: v2 + '/bans', b: { banned_username: user, permanent: true, reason: String(req.reason || '').slice(0, 100) } }, { m: 'POST', u: v1i + '/bans', b: { banned_username: user, permanent: true } }];
    else if (act === 'timeout') calls = [{ m: 'POST', u: v2 + '/bans', b: { banned_username: user, duration: Math.max(1, Math.min(10080, parseInt(req.minutes, 10) || 10)), permanent: false } }, { m: 'POST', u: v1i + '/bans', b: { banned_username: user, duration: Math.max(1, Math.min(10080, parseInt(req.minutes, 10) || 10)), permanent: false } }];
    else if (act === 'unban') calls = [{ m: 'DELETE', u: v2 + '/bans/' + encodeURIComponent(user) }, { m: 'DELETE', u: v1i + '/bans/' + encodeURIComponent(user) }];
    else if (act === 'delete') { const room = parseInt(req.chatroomId, 10) || 0, mid = encodeURIComponent(String(req.messageId || '')); if (!mid || !room) return { ok: false, code: 'empty' }; calls = [{ m: 'DELETE', u: 'https://kick.com/api/v2/chatrooms/' + room + '/messages/' + mid }, { m: 'DELETE', u: 'https://kick.com/api/v2/messages/' + mid }]; }
    else if (act === 'clear') { const room = parseInt(req.chatroomId, 10) || 0; calls = [{ m: 'POST', u: v2 + '/chat-commands', b: { command: 'clear', parameter: '' } }, { m: 'POST', u: v2 + '/chat/clear', b: {} }].concat(room ? [{ m: 'POST', u: 'https://kick.com/api/v2/chatrooms/' + room + '/clear', b: {} }] : []); }
    else return { ok: false, code: 'bad' };
    if ((act === 'ban' || act === 'timeout' || act === 'unban') && !user) return { ok: false, code: 'empty' };
    return await webCalls('cmd-' + act, slug, calls);
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});
/* ---- إظهار / إخفاء عدد المشاهدات عبر جلسة موقع Kick (مسارات غير موثّقة: كل محاولة تنسجل في ⓘ التشخيص) ---- */
ipcMain.handle('kick:viewerCount', async (_e, req) => {
  try {
    const slug = ownSlugNow() || chatSlug(); if (!slug) return { ok: false, code: 'noChannel' };
    const show = !!(req && req.show);
    const v2 = 'https://kick.com/api/v2/channels/' + slug, v1i = 'https://kick.com/api/internal/v1/channels/' + slug;
    const b = { show_viewer_count: show, viewer_count_enabled: show };
    const b2 = { show_viewer_count: show, viewer_count_enabled: show, hide_viewer_count: !show, is_viewer_count_hidden: !show };
    return await webCalls('viewercount', slug, [{ m: 'PATCH', u: v2 + '/settings', b }, { m: 'PUT', u: v2 + '/settings', b }, { m: 'PATCH', u: v1i + '/settings', b }, { m: 'PUT', u: v1i + '/settings', b }, { m: 'PATCH', u: v2 + '/settings', b: b2 }, { m: 'PUT', u: v1i + '/channel/settings', b: b2 }]);
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});

/* ---- إيموجيات القناة (للاختيار السريع في الشات) ---- */
ipcMain.handle('kick:emotes', async (_e, slug) => {
  try {
    slug = parseSlug(slug) || ((kick.user && kick.user.slug) || '').toLowerCase();
    if (!slug) return { ok: false, code: 'noChannel' };
    const url = 'https://kick.com/emotes/' + encodeURIComponent(slug);
    let j = null;
    try {
      const res = await net.fetch(url, { headers: { accept: 'application/json', 'user-agent': WEB_UA, referer: 'https://kick.com/' } });
      if (res.ok) j = await res.json();
    } catch (e) {}
    if (!Array.isArray(j)) { const run = webLock.then(() => webJsonViaWindow(url)); webLock = run.catch(() => {}); j = await run; }
    if (!Array.isArray(j)) return { ok: false, code: 'fail' };
    const groups = [];
    j.forEach(set => {
      const list = Array.isArray(set && set.emotes) ? set.emotes : [];
      if (!list.length) return;
      const nm = (set.user && set.user.username) || set.name || set.slug || 'Kick';
      groups.push({ name: String(nm), emotes: list.slice(0, 250).map(x => ({ id: x.id, name: String(x.name || ''), sub: !!x.subscribers_only })).filter(x => x.id && x.name) });
    });
    return { ok: true, groups };
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});
/* ---------- جسر الشات (احتياطي قوي) ----------
   نفتح صفحة شات Kick الرسمية (popout) في نافذة مخفية، ونلتقط إطارات الـ WebSocket التي تستقبلها الصفحة نفسها
   عبر debugger، ثم نرسل رسائل الشات للواجهة. بهذا الشات يشتغل حتى لو تغيّر رقم الغرفة / اسم القناة / مفتاح Pusher،
   لأننا نقرأ نفس البيانات التي يقرأها موقع Kick. الرسائل المكررة تُتجاهل في الواجهة حسب الـ id (مصدر واحد للرسائل = إطارات Pusher فقط). */
const KICK_EV_RE = /ChatMessage|MessageDeleted|UserBanned|UserUnbanned|FollowersUpdated|ChatroomUpdated|SubscriptionEvent|GiftedSubscriptions|RewardRedeemed|KicksGifted|StreamerIsLive|StopStreamBroadcast|"sender"/;
let quitting = false;
let bridge = { w: null, slug: '', dbg: null, timer: null, stopped: true };
const frameLog = [];                                  // آخر الإطارات الواصلة من صفحة Kick (للتشخيص)
function flog(src, txt) { try { if (/"event":"pusher:(ping|pong)"/.test(txt.slice(0, 60))) return; frameLog.push({ s: src, x: String(txt).replace(/\s+/g, ' ').slice(0, 130) }); if (frameLog.length > 10) frameLog.shift(); } catch (e) {} }
let learnedWs = '';                                   // رابط Pusher الحقيقي الذي تستخدمه صفحة Kick نفسها (يتغير حسب الـ cluster)
const pollState = { slug: '', seen: new Set(), base: false, busy: false, skip: 0, fails: 0, ok: 0 };
function bridgeStop() {
  bridge.stopped = true; clearTimeout(bridge.timer); try { clearInterval(bridge.pollT); } catch (e) {}
  try { if (bridge.dbg && bridge.dbg.isAttached()) bridge.dbg.detach(); } catch (e) {}
  try { if (bridge.w && !bridge.w.isDestroyed()) bridge.w.destroy(); } catch (e) {}
  bridge = { w: null, slug: '', dbg: null, timer: null, stopped: true };
}
/* v1.3.0 (إصلاح الاستقبال): نتعلّم رقم غرفة الشات من اشتراك صفحة Kick الرسمية نفسها (pusher:subscribe → chatrooms.<id>)،
   فلا نعتمد على واجهة kick.com/api (المحجوبة غالباً بـ Cloudflare). نقرأ اسم القناة من حقل channel في الإطار فقط (وليس من نص رسائل المشاهدين). */
function bridgeLearnRoom(txt, sent) {
  try {
    const o = JSON.parse(txt); if (!o || typeof o !== 'object') return;
    let ch = '';
    if (o.subscribe && typeof o.subscribe === 'object') { if (!sent) return; ch = o.subscribe.channel; }      // Centrifugo (Kick الجديد): {"subscribe":{"channel":"chatrooms.<id>.v2"}}
    else if (sent) { if (o.event !== 'pusher:subscribe') return; let d = o.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } } ch = d && d.channel; }
    else { if (o.event !== 'pusher_internal:subscription_succeeded') return; ch = o.channel; }
    const m = /^chatrooms[._](\d+)(?:[._]v2)?$/.exec(String(ch || '')); if (!m) return;
    const room = parseInt(m[1], 10), slug = bridge.slug; if (!room || !slug) return;
    kick.web = kick.web || {};
    const cur = kick.web[slug] || {};
    if (cur.chatroomId === room) return;
    kick.web[slug] = Object.assign({}, cur, { chatroomId: room });
    saveKick();
    kwLog('room', 200, 'chatroom ' + room + ' learned from kick.com page');
    send('kick:room', { slug, room });
  } catch (e) {}
}
/* v1.3.0: نلتقط رابط الـ WebSocket الحقيقي من صفحة Kick (cluster + مفتاح Pusher) ونرسله للواجهة، فلا نعتمد على cluster ثابت */
function bridgeLearnWs(u) {
  try {
    const x = new URL(String(u));
    if (x.protocol !== 'wss:' || !/(^|\.)(pusher(app)?|kick)\.com$/i.test(x.hostname) || !/^\/app\/[a-z0-9]+$/i.test(x.pathname)) return;
    const url = x.origin + x.pathname + '?protocol=7&client=js&version=8.4.0&flash=false';
    if (learnedWs === url) return;
    learnedWs = url; kwLog('ws', 200, x.hostname + x.pathname);
    send('kick:wsurl', url);
  } catch (e) {}
}
/* v1.3.0: مصدر ثالث مضمون للرسائل الواردة: نسحب آخر رسائل الشات من واجهة Kick عبر صفحة الجسر نفسها (نفس جلسة Cloudflare)،
   فتصل الرسائل حتى لو تعطل Pusher المباشر أو تغيّر شكل صفحة الشات. المكرر يُتجاهل في الواجهة حسب رقم الرسالة. */
async function bridgePoll(w) {
  const slug = bridge.slug; if (!slug) return;
  const P = pollState;
  if (P.slug !== slug) { P.slug = slug; P.seen = new Set(); P.base = false; P.skip = 0; P.fails = 0; P.ok = 0; }
  if (P.busy) return;
  if (P.skip > 0) { P.skip--; return; }
  try { if (w.isDestroyed() || w.webContents.isLoading()) return; } catch (e) { return; }
  const cached = (kick.web && kick.web[slug]) || {};
  const room = cached.chatroomId || kick.chatroomManual || 0;
  const urls = ['/api/v2/channels/' + slug + '/messages'];
  if (cached.channelId) urls.push('/api/v2/channels/' + cached.channelId + '/messages');
  if (room) urls.push('/api/v2/chatrooms/' + room + '/messages');
  const code = `(async()=>{const out={s:0,m:null,u:'',e:''};for(const u of ${JSON.stringify(urls)}){try{const r=await fetch(u,{headers:{accept:'application/json'},credentials:'include'});out.s=r.status;out.u=u;if(!r.ok)continue;const j=await r.json();const a=j&&j.data&&(Array.isArray(j.data.messages)?j.data.messages:(Array.isArray(j.data)?j.data:null));if(a){out.m=a.slice(-80);return out;}}catch(e){out.e=String(e&&e.message||e).slice(0,60);}}return out;})()`;
  P.busy = true;
  try {
    if (!learnedWs) { try { const us = await w.webContents.executeJavaScript('(window.__seWSurl||[]).slice()'); (us || []).forEach(bridgeLearnWs); } catch (e) {} }
    const r = await Promise.race([w.webContents.executeJavaScript(code), new Promise(res => setTimeout(() => res(null), 9000))]);
    if (!r || !Array.isArray(r.m)) {
      P.fails++; if (P.fails === 1 || P.fails % 10 === 0) kwLog('poll', (r && r.s) || 0, (r && (r.e || r.u)) || 'timeout');
      if (P.fails > 3) P.skip = Math.min(60, P.fails * 3);        // تهدئة لو Kick ترفض (429/403) بدل ما نضغط عليها
      return;
    }
    if (P.fails || !P.ok) kwLog('poll', r.s || 200, 'ok ' + r.m.length + ' ' + r.u);
    P.fails = 0; P.ok++;
    const list = r.m.filter(x => x && x.id != null && x.sender).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    for (const m of list) {
      const id = String(m.id); if (P.seen.has(id)) continue;
      P.seen.add(id); if (P.seen.size > 1500) P.seen.delete(P.seen.values().next().value);
      if (!P.base) continue;                                 // أول دفعة: تُعرض أدناه كسجل حديث فقط
      bridge.api = (bridge.api || 0) + 1;
      send('kick:frame', JSON.stringify({ event: 'App\\Events\\ChatMessageEvent', channel: 'poll', data: JSON.stringify(m) }));
    }
    if (!P.base) {
      /* v6.4: أول دفعة = آخر رسائل الشات (آخر 30 دقيقة، حتى 25 رسالة) نعرضها كسجل في لوحة الشات فقط (لا تذهب للبث ولا تُحفظ)، ليظهر الشات شغّالاً حتى لو ما أحد كتب الآن */
      const cut = Date.now() - 30 * 60 * 1000;
      list.filter((x) => { const t = Date.parse(x.created_at || ''); return !isNaN(t) && t >= cut; }).slice(-25).forEach((x) => {
        send('kick:frame', JSON.stringify({ event: 'App\\Events\\ChatMessageEvent', channel: 'poll', data: JSON.stringify(Object.assign({ __restore: 1 }, x)) }));
      });
      try { send('kick:bstate', { s: 'ok' }); } catch (e) {}
    }
    P.base = true;
  } catch (e) { P.fails++; } finally { P.busy = false; }
}
function bridgeStart(slug) {
  slug = String(slug || '').toLowerCase();
  if (!/^[a-z0-9_\-]+$/.test(slug)) return false;
  if (!bridge.stopped && bridge.slug === slug && bridge.w && !bridge.w.isDestroyed()) return true;
  bridgeStop();
  bridge.stopped = false; bridge.slug = slug;
  let w;
  try {
    w = new BrowserWindow({ show: false, width: 520, height: 700, webPreferences: { images: false, webgl: false, spellcheck: false, enableWebSQL: false, v8CacheOptions: 'none', partition: 'persist:streamextra-kickembed', preload: path.join(__dirname, 'bridge-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  } catch (e) { bridge.stopped = true; return false; }
  bridge.w = w;
  try { w.webContents.setAudioMuted(true); } catch (e) {}
  /* v7.1: صفحة الشات المخفية لا تحتاج صوراً ولا فيديو ولا خطوطاً (نقرأ النص وإطارات WebSocket فقط): نمنعها لهذه الصفحة وحدها، بدون التأثير على نوافذ Kick الأخرى */
  try {
    const wid = w.webContents.id;
    const TRACK = /(googletagmanager|google-analytics|doubleclick|googlesyndication|sentry|datadoghq|segment\.(io|com)|cloudflareinsights|hotjar|clarity\.ms|amplitude|facebook\.net|connect\.facebook|twitter\.com\/i\/|analytics)/i;
    w.webContents.session.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => {
      if (d.webContentsId !== wid) return cb({});
      const ty = d.resourceType;
      cb(ty === 'image' || ty === 'media' || ty === 'font' || ty === 'ping' || (ty !== 'mainFrame' && TRACK.test(d.url)) ? { cancel: true } : {});   // v7.2: + تتبّع وإعلانات
    });
    w.setSize(360, 480);   // نافذة مخفية أصغر = ذاكرة رسم أقل
  } catch (e) {}
  const gcT = setInterval(() => { if (bridge.stopped || bridge.w !== w || w.isDestroyed()) return clearInterval(gcT); try { w.webContents.executeJavaScript('typeof gc==="function"&&gc()').catch(() => {}); } catch (e) {} }, 3 * 60 * 1000);
  w.webContents.setUserAgent(WEB_UA);
  const restart = (ms) => {
    if (bridge.stopped || bridge.w !== w) return;
    clearTimeout(bridge.timer);
    const sl = bridge.slug;
    bridge.timer = setTimeout(() => { if (!bridge.stopped && bridge.slug === sl) { bridgeStop(); bridgeStart(sl); } }, ms);
  };
  try {
    const dbg = w.webContents.debugger; bridge.dbg = dbg;
    dbg.attach('1.3');
    dbg.on('message', (_ev, method, params) => {
      if (method === 'Network.webSocketCreated') { bridgeLearnWs(params && params.url); return; }
      if (method !== 'Network.webSocketFrameReceived' && method !== 'Network.webSocketFrameSent') return;
      const txt = params && params.response && params.response.payloadData;
      if (!txt || typeof txt !== 'string' || txt.length > 200000) return;
      if (method === 'Network.webSocketFrameSent') { bridgeLearnRoom(txt, true); return; }   // اشتراك الصفحة نفسها في غرفة الشات
      if (txt.length < 600) bridgeLearnRoom(txt, false);
      bridge.frames = (bridge.frames || 0) + 1; flog('dbg', txt);
      if (bridge.frames === 1) send('kick:bstate', { s: 'socket' });
      if (!KICK_EV_RE.test(txt)) return;
      bridge.chat = (bridge.chat || 0) + 1;
      send('kick:frame', txt);
    });
    dbg.on('detach', () => restart(5000));
    dbg.sendCommand('Network.enable').catch(() => {});
  } catch (e) { bridgeStop(); return false; }
  w.webContents.on('render-process-gone', () => restart(4000));
  w.webContents.on('did-fail-load', (_e, code) => { send('kick:bstate', { s: 'fail', code }); restart(15000); });
  // قراءة رسائل الشات مباشرة من صفحة الشات (طريقة ثالثة، لا تعتمد على أسماء القنوات)
  const DOM_JS = `(function(){
    if(window.__seInst) return 'ok'; window.__seInst = 1; window.__seQ = [];
    const seen = new Set();
    function take(n){
      try{
        if(!n || n.nodeType !== 1) return;
        const list = n.matches && n.matches('[data-chat-entry]') ? [n] : Array.from(n.querySelectorAll ? n.querySelectorAll('[data-chat-entry]') : []);
        list.forEach(el => {
          const id = el.getAttribute('data-chat-entry'); if(!id || seen.has(id)) return;
          const u = el.querySelector('.chat-entry-username, [class*="chat-entry-username"], [class*="username"]');
          const c = el.querySelector('.chat-entry-content, [class*="chat-entry-content"]');
          if(!u || !c) return;
          let txt = ''; (function walk(n){ n.childNodes.forEach(x => { if(x.nodeType === 3){ txt += x.textContent; } else if(x.nodeType === 1){ const im = x.tagName === 'IMG' ? x : (x.querySelector && x.querySelector('img')); const m = im && /emotes\\/(\\d+)/.exec(im.getAttribute('src') || im.getAttribute('data-src') || ''); if(m && (x === im || !(x.textContent || '').trim())) txt += '[emote:' + m[1] + ':' + (im.getAttribute('alt') || im.getAttribute('title') || 'emote') + ']'; else if(x !== im && x.childNodes.length && x.querySelector('img')) walk(x); else txt += (x.getAttribute('alt') || x.getAttribute('title') || x.textContent || ''); } }); })(c);
          txt = txt.replace(/\\s+/g,' ').trim(); if(!txt) return;
          seen.add(id); if(seen.size > 800) seen.delete(seen.values().next().value);
          window.__seQ.push({ id: id, user: (u.textContent || '').trim(), text: txt, color: u.style && u.style.color || '' });
        });
      }catch(e){}
    }
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(take))).observe(document.documentElement, { childList: true, subtree: true });
    take(document.body);
    // الرسائل الموجودة قبل التركيب لا نرسلها (تاريخ قديم)
    window.__seQ.length = 0;
    return 'ok';
  })()`;
  const domTimer = setInterval(async () => {
    if (bridge.stopped || bridge.w !== w || w.isDestroyed()) return clearInterval(domTimer);
    try {   // الطريقة الأضمن: رسائل WebSocket التي وصلت للصفحة نفسها (منسوخة بواسطة bridge-preload.js)
      const fr = await w.webContents.executeJavaScript('(window.__seWS||[]).splice(0)');
      if (Array.isArray(fr) && fr.length) fr.forEach(txt => { flog('hook', txt); bridge.hook = (bridge.hook || 0) + 1; bridge.chat = (bridge.chat || 0) + 1; send('kick:frame', txt); });
    } catch (e) {}
    try {
      if (w.webContents.isLoading()) return;
      await w.webContents.executeJavaScript(DOM_JS);
      const q = await w.webContents.executeJavaScript('(window.__seQ||[]).splice(0)');
      if (Array.isArray(q) && q.length) { bridge.dom = (bridge.dom || 0) + q.length; q.forEach(m => send('kick:dom', m)); }
    } catch (e) {}
  }, 700);
  const pollTimer = setInterval(() => { if (bridge.stopped || bridge.w !== w || w.isDestroyed()) return clearInterval(pollTimer); bridgePoll(w); }, 2500);
  bridge.pollT = pollTimer;
  w.webContents.on('did-finish-load', () => {
    send('kick:bstate', { s: 'loaded' });
    setTimeout(async () => {
      try { const ttl = await w.webContents.executeJavaScript('document.title + "|" + (document.body ? document.body.innerText.slice(0,200) : "")'); if (/just a moment|attention required|verify you are human/i.test(ttl)) send('kick:bstate', { s: 'cf' }); } catch (e) {}
    }, 4000);
  });
  w.on('close', (ev) => { if (!bridge.stopped && bridge.w === w && !w.isDestroyed() && !quitting) { ev.preventDefault(); w.hide(); } });
  w.on('closed', () => restart(5000));
  w.loadURL('https://kick.com/popout/' + slug + '/chat').catch(() => restart(15000));
  // تحديث دوري كل 30 دقيقة لتجنب انتهاء الجلسة
  bridge.timer = setTimeout(() => { if (!bridge.stopped && bridge.slug === slug) { bridgeStop(); bridgeStart(slug); } }, 20 * 60 * 1000);   // v7.1: تجديد كل 20 دقيقة (كان 30) يفرّغ ما تراكم في صفحة الشات
  return true;
}
/* ============ v1.3.0: مركز بيانات لوحة Kick (الجلسة / النشاط / المشرف / معلومات البث) ============
   بدل عرض صفحات dashboard.kick.com للمستخدم، نفتحها في نوافذ مخفية بنفس جلسة تسجيل دخولك، ونلتقط:
     1) كل ردود JSON اللي تطلبها الصفحة نفسها من Kick (CDP: Network.responseReceived → getResponseBody) ونرسلها للواجهة لتُعرض بتصميم البرنامج.
     2) إطارات الـ WebSocket (متابعين جدد، اشتراكات، هدايا ...) وتمر على نفس مسار الشات (kick:frame).
   + مسارات الموقع المعروفة (events / bans ...) نجرّبها عبر جسر الموقع، وكل محاولة ورقم HTTP تظهر في ⓘ تشخيص الشات. */
const DASH_PAGES = { session: 'session-info', activity: 'activity-feed', mod: 'mod-actions', info: 'stream-info', channel: 'channel-actions' };
const dash = { wins: {}, log: [], slug: '', tab: '', idle: {}, domSeen: {} };
/* v6.8: نوافذ لوحة تحكم Kick المخفية (كانت تفتح dashboard.kick.com وتربط debugger وتفحص الصفحة كل 100ms لقراءة أسماء المتابعين) أُوقفت: كانت السبب الأكبر لثقل الموقع، وكانت تخدم نظام التنبيهات وتسجيل الدخول لموقع Kick اللذين أُزيلا */
const DASH_ENABLED = false;
/* v6.1: مراقب المتابعين في لوحة تحكم Kick (احترافي ولحظي).
   نفتح صفحة «النشاط» في نافذة مخفية بنفس جلسة تسجيل دخولك، ونحقن داخلها مراقباً (MutationObserver):
   لحظة ما تظهر في الصفحة سطر «فلان تابعك» يلتقط المراقب اسم الحساب ويرسله فوراً للبرنامج ← يُكتب في التنبيه.
   - أول قراءة للصفحة تُعتبر «خط أساس» (المتابعون القدامى لا يطلع لهم تنبيه)
   - الأسماء تُقرأ من رابط الحساب أو الخط العريض أو النص (عربي / إنجليزي / أي لغة، مع _ - .)
   - إعادة تثبيت تلقائية لو أعادت Kick تحميل الصفحة، ونتيجة القراءة تظهر في ⓘ التشخيص */
function domWatchPage(seedJson, slug) {
  try {
    var W = window.__seW;
    if (W) return W.status();
    var seed = []; try { seed = JSON.parse(seedJson || '[]'); } catch (e) {}
    var S = { seen: {}, base: seed.length > 0, t0: Date.now(), stable: 0, sig: '', dirty: true, last: 0, rows: 0, sample: [], emitted: 0, err: '' };
    seed.forEach(function (n) { S.seen[String(n).toLowerCase()] = 1; });
    var me = String(slug || '').toLowerCase();
    var STOP = /^(followed|follows|following|follow|you|your|new|follower|followers|just|now|started|is|has|a|an|the|to|ago|sec|secs|second|seconds|min|mins|minute|minutes|hour|hours|hr|hrs|day|days|am|pm|and|channel|activity|feed|today|yesterday|live|stream|chat|kick|view|open|profile|more|less|show|hide|all|of|on|in|at|by|قناتك|قناتي|لقناتك|لك|الآن|الان|منذ|ثانية|ثواني|دقيقة|دقائق|ساعة|ساعات|جديد|تابع|متابع|يتابع|بمتابعتك)$/i;
    var KW_EN = /\bfollow(?:ed|s|ing)?\b|\bfollower\b/i, KW_AR = /تابع|متابع|يتابع|بمتابعتك/;
    var NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N}_\-.]{1,24}$/u;
    var BAD_PATH = /^(dashboard|popout|activity-feed|stream-info|session-info|mod-actions|channel-actions|login|signin|categories|browse|following|community|settings|moderation|creator-dashboard|search|help|terms|privacy)$/i;
    var okName = function (t) {
      t = String(t || '').trim().replace(/^@/, '');
      return NAME_RE.test(t) && !/^\d+$/.test(t) && !/^\d+[smhd]$/i.test(t) && !STOP.test(t) && t.toLowerCase() !== me;
    };
    var hasKw = function (s) { return KW_EN.test(s) || KW_AR.test(s); };
    var tooOld = function (t) {
      var m = t.match(/(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|s|m|h|d)\b/i);
      if (m) { var n = +m[1], u = m[2].toLowerCase().charAt(0); if (u === 'h' || u === 'd') return true; if (u === 'm' && n >= 2) return true; }
      var a = t.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i);
      if (a) { var hh = +a[1], mm = +a[2]; if (a[3]) { var pm = /pm/i.test(a[3]); if (pm && hh < 12) hh += 12; if (!pm && hh === 12) hh = 0; } var d = new Date(); var diff = Math.abs((d.getHours() * 60 + d.getMinutes()) - (hh * 60 + mm)); if (diff > 3 && diff < 1437) return true; }
      return false;
    };
    var txtOf = function (el) {
      var tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n, out = [];
      while ((n = tw.nextNode())) { var x = (n.nodeValue || '').trim(); if (x) out.push(x); if (out.length > 40) break; }
      return out.join(' ').replace(/\s+/g, ' ').trim();
    };
    var slugOfHref = function (h) {
      var m = String(h || '').match(/^(?:https?:\/\/(?:www\.|dashboard\.)?kick\.com)?\/([A-Za-z0-9_\-]{2,25})\/?(?:[?#].*)?$/);
      return m && !BAD_PATH.test(m[1]) ? m[1] : '';
    };
    var pick = function (el, t, strong) {
      var c = [], i, k;
      var as = el.querySelectorAll ? el.querySelectorAll('a[href]') : [];
      for (i = 0; i < as.length && i < 6; i++) { k = txtOf(as[i]); if (okName(k)) c.push(k); else { k = slugOfHref(as[i].getAttribute('href')); if (k && okName(k)) c.push(k); } }
      if (c.length) return c[0];
      var bs = el.querySelectorAll ? el.querySelectorAll('b,strong,[class*="name" i],[class*="user" i],[class*="display" i],[class*="font-bold"],[class*="font-semibold"]') : [];
      for (i = 0; i < bs.length && i < 8; i++) { k = txtOf(bs[i]); if (okName(k)) return k.replace(/^@/, ''); }
      if (strong) return '';
      var toks = t.split(/[\s,:;·•|()\[\]!؟?،]+/);
      for (i = 0; i < toks.length; i++) { k = toks[i].replace(/^@/, ''); if (okName(k) && !hasKw(k)) return k; }
      return '';
    };
    var collect = function () {
      var names = [], dup = {}, rows = 0, sample = [];
      var w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT, null), nd, hits = 0;
      while ((nd = w.nextNode()) && hits < 120) {
        var v = nd.nodeValue; if (!v || v.length > 200 || !hasKw(v)) continue; hits++;
        var found = false;
        for (var pass = 0; pass < 2 && !found; pass++) {   // المرحلة 0: رابط/خط عريض فقط (الأدق)، المرحلة 1: النص العادي
          var el = nd.parentElement;
          for (var up = 0; el && up < 5; up++, el = el.parentElement) {
            var t = txtOf(el); if (!t || t.length > 240) break;
            var nm = pick(el, t, pass === 0);
            if (nm) {
              found = true; rows++; if (sample.length < 3) sample.push(t.slice(0, 90));
              var key = nm.toLowerCase();
              if (tooOld(t)) S.seen[key] = 1;
              else if (!dup[key]) { dup[key] = 1; names.push({ n: nm, t: t }); }
              break;
            }
          }
        }
      }
      S.rows = rows; if (sample.length) S.sample = sample;
      return names;
    };
    var emit = function (o) { S.emitted++; try { console.log('__SE_FOLLOW__' + JSON.stringify({ n: o.n, t: o.t.slice(0, 120) })); } catch (e) {} };
    var scan = function () {
      S.last = Date.now(); S.dirty = false;
      try {
        var names = collect(), now = Date.now(), sig = names.map(function (o) { return o.n; }).join(',');
        if (!S.base) {
          if (sig === S.sig) S.stable++; else { S.stable = 0; S.sig = sig; }
          names.forEach(function (o) { S.seen[o.n.toLowerCase()] = 1; });
          if (document.readyState === 'complete' && ((S.stable >= 6 && now - S.t0 > 3000) || now - S.t0 > 8000)) S.base = true;
        } else {
          var fresh = [];
          names.forEach(function (o) { var k = o.n.toLowerCase(); if (!S.seen[k]) { S.seen[k] = 1; fresh.push(o); } });
          if (fresh.length <= 3) fresh.forEach(emit);   // دفعة كبيرة = تحميل قديم وليست متابعين لحظيين
        }
      } catch (e) { S.err = String(e && e.message || e).slice(0, 80); }
    };
    try { new MutationObserver(function () { S.dirty = true; }).observe(document.documentElement, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    setInterval(function () { var now = Date.now(); if (now - S.last >= 150 && (S.dirty || !S.base || now - S.last > 2500)) scan(); }, 100);
    W = window.__seW = { status: function () { var tx = ''; try { tx = String((document.body && document.body.innerText) || '').replace(/\s+/g, ' ').trim().slice(0, 140); } catch (e) {} return { b: S.base ? 1 : 0, rows: S.rows, sample: S.sample, em: S.emitted, err: S.err, tx: tx, u: String(location.pathname || '').slice(0, 60), a: Object.keys(S.seen).slice(-300) }; } };
    return W.status();
  } catch (e) { return { err: String(e && e.message || e).slice(0, 80) }; }
}
function domFollowFound(D, nm, ctx) {
  nm = String(nm || '').trim().replace(/^@/, ''); if (!nm || nm.length > 40) return;
  const k = nm.toLowerCase(), now = Date.now();
  D.recent = D.recent || {}; if (D.recent[k] && now - D.recent[k] < 20000) return; D.recent[k] = now;
  D.lastName = nm; D.lastAt = now;
  dlog('activity', 200, 'dom NEW follower ' + nm + (ctx ? ' ← ' + String(ctx).slice(0, 50) : ''));
  send('kick:dash', { page: 'activity', url: '/dom', status: 200, dom: true, j: { data: [{ type: 'follow', username: nm, created_at: new Date().toISOString() }] } });
}
function domScanStart(D) {
  if (D.page !== 'activity' || D.scanT) return;
  if (!D.consoleHook) {
    D.consoleHook = true;
    D.w.webContents.on('console-message', (a, b, c) => {   // الاسم يصل لحظياً من داخل الصفحة (يدعم صيغتي Electron القديمة والجديدة)
      try {
        const msg = (a && typeof a === 'object' && typeof a.message === 'string') ? a.message : c;
        if (typeof msg !== 'string' || msg.indexOf('__SE_FOLLOW__') !== 0) return;
        const o = JSON.parse(msg.slice(13)); domFollowFound(D, o && o.n, o && o.t);
      } catch (e) {}
    });
  }
  const beat = async () => {
    if (D.busy) return;
    if (!D.w || D.w.isDestroyed() || dash.wins[D.page] !== D) { clearInterval(D.scanT); D.scanT = null; return; }
    D.busy = true;
    try {
      const seed = JSON.stringify((dash.domSeen[D.slug] || []).slice(-300));
      const r = await D.w.webContents.executeJavaScript('(' + domWatchPage.toString() + ')(' + JSON.stringify(seed) + ',' + JSON.stringify(D.slug) + ')');   // يثبّت المراقب مرة واحدة ويرجع حالته
      if (!r) return;
      if (r.err) { if (D.lastErr !== r.err) { D.lastErr = r.err; dlog('activity', 0, 'dom err ' + r.err); } return; }
      if (r.a) dash.domSeen[D.slug] = r.a;
      D.info = { base: !!r.b, rows: r.rows || 0, sample: r.sample || [], tx: r.tx || '', u: r.u || '', at: Date.now() };
      if (r.rows !== D.lastN) { D.lastN = r.rows; dlog('activity', 200, 'dom follow rows ' + r.rows + (r.b ? '' : ' (baseline)')); }
    } catch (e) {} finally { D.busy = false; }
  };
  beat(); D.scanT = setInterval(beat, 2000);   // نبض كل ثانيتين: يعيد التثبيت لو تغيّرت الصفحة ويحدّث التشخيص
}
function dlog(page, status, note) {
  note = String(note || '').slice(0, 140);
  const p = dash.log[dash.log.length - 1];   // v6.4: نفس السطر المكرر يُدمج (×N) بدل ما يملأ التشخيص
  if (p && p.page === page && p.status === status && p.note === note) { p.n = (p.n || 1) + 1; p.t = Date.now(); return; }
  dash.log.push({ t: Date.now(), page, status, note, n: 1 }); if (dash.log.length > 40) dash.log.shift();
}
function dashClose(page) {
  const D = dash.wins[page]; if (!D) return;
  delete dash.wins[page]; clearTimeout(D.idleT); try { clearInterval(D.scanT); } catch (e) {}
  try { if (D.dbg && D.dbg.isAttached()) D.dbg.detach(); } catch (e) {}
  try { if (D.w && !D.w.isDestroyed()) D.w.destroy(); } catch (e) {}
}
function dashCloseAll() { Object.keys(dash.wins).forEach(dashClose); }
/* v6.4: حارس قارئ النشاط — لو نافذة صفحة النشاط انغلقت أو انفصل الـ debugger (مثلاً بعد صفحة دخول) تُعاد تلقائياً طالما في جلسة موقع Kick.
   قبل هذا كانت تبقى مغلقة حتى إعادة تشغيل البرنامج (Dash windows فاضية) فلا يُقرأ اسم أي متابع. */
setInterval(async () => {
  try {
    if (quitting || !dash.slug) return;
    const cur = dash.wins.activity;
    if (cur && cur.w && !cur.w.isDestroyed()) return;
    if (!(await webToken())) return;
    dashOpen(dash.slug, 'activity');
  } catch (e) {}
}, 15000);
/* v6.2: بعد تسجيل دخول Kick نعيد فتح نوافذ اللوحة فوراً لتقرأ بالجلسة الجديدة */
function dashRestart() {
  try { const sl = dash.slug, tb = dash.tab; if (!sl) return; dashCloseAll(); dash.domSeen = {}; dashOpen(sl, 'activity'); if (tb && tb !== 'activity' && DASH_PAGES[tb]) dashOpen(sl, tb); } catch (e) {}
}
function dashOpen(slug, page) {
  if (!DASH_ENABLED) return false;
  slug = String(slug || '').toLowerCase(); const pg = DASH_PAGES[page] ? page : null;
  if (!pg || !/^[a-z0-9_\-]+$/.test(slug)) return false;
  const cur = dash.wins[pg];
  if (cur && cur.slug === slug && cur.w && !cur.w.isDestroyed()) return true;
  dashClose(pg);
  let w;
  try { w = new BrowserWindow({ show: false, width: 900, height: 800, webPreferences: { images: false, webgl: false, spellcheck: false, partition: KICK_PART, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); }
  catch (e) { return false; }
  try { w.webContents.setAudioMuted(true); } catch (e) {}
  w.webContents.setUserAgent(WEB_UA);
  const D = { w, slug, page: pg, dbg: null, idleT: null, reqs: new Map(), n: 0 };
  dash.wins[pg] = D;
  try {
    const dbg = w.webContents.debugger; D.dbg = dbg; dbg.attach('1.3');
    dbg.on('message', (_ev, method, p) => {
      try {
        if (method === 'Network.responseReceived') {
          const r = p && p.response; if (!r || !/^https:\/\/([a-z0-9-]+\.)?kick\.com\//i.test(r.url || '')) return;
          if (!/json/i.test(r.mimeType || '')) return;
          D.reqs.set(p.requestId, { url: r.url, status: r.status });
        } else if (method === 'Network.loadingFinished') {
          const q = D.reqs.get(p.requestId); if (!q) return; D.reqs.delete(p.requestId);
          dbg.sendCommand('Network.getResponseBody', { requestId: p.requestId }).then((b) => {
            let txt = b && b.body; if (!txt) return; if (b.base64Encoded) txt = Buffer.from(txt, 'base64').toString('utf8');
            if (txt.length > 700000) { dlog(pg, q.status, 'big ' + q.url.replace(/^https:\/\/[^/]+/, '').slice(0, 80)); return; }
            let j; try { j = JSON.parse(txt); } catch (e) { return; }
            D.n++; dlog(pg, q.status, q.url.replace(/^https:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(0, 90));
            send('kick:dash', { page: pg, url: q.url.replace(/^https:\/\/[^/]+/, '').replace(/\?.*$/, ''), status: q.status, j });
          }).catch(() => {});
        } else if (method === 'Network.webSocketFrameReceived') {
          const txt = p && p.response && p.response.payloadData;
          if (!txt || typeof txt !== 'string' || txt.length > 200000 || !KICK_EV_RE.test(txt)) return;
          send('kick:frame', txt);
        } else if (method === 'Network.webSocketCreated') { dlog(pg, 101, 'ws ' + String(p && p.url || '').replace(/^wss:\/\//, '').replace(/\?.*$/, '').slice(0, 80)); }
      } catch (e) {}
    });
    dbg.on('detach', () => { if (dash.wins[pg] === D) delete dash.wins[pg]; });
    dbg.sendCommand('Network.enable').catch(() => {});
  } catch (e) { dashClose(pg); return false; }
  w.webContents.on('did-finish-load', () => {
    domScanStart(D);
    setTimeout(async () => {
      try {
        const u = String(w.webContents.getURL() || ''), ttl = String(w.webContents.getTitle() || '');
        const noTok = !(await webToken()); const login = noTok || /\/(login|signin|sign-in|auth)\b/i.test(u) || /log ?in|sign ?in/i.test(ttl);   // v6.2: بدون جلسة موقع Kick صفحة النشاط تبقى صفحة دخول ولا تُظهر أسماء
        const cf = /just a moment|attention required|verify you are human/i.test(ttl);
        dlog(pg, login ? 401 : (cf ? 403 : 200), (login ? 'login needed ' : (cf ? 'cloudflare ' : 'loaded ')) + u.replace(/^https:\/\//, '').slice(0, 70));
        send('kick:dashState', { page: pg, login, cf, url: u.slice(0, 120) });
      } catch (e) {}
    }, 3500);
  });
  w.webContents.on('did-fail-load', (_e, code) => { dlog(pg, 0, 'load failed ' + code); });
  w.webContents.on('render-process-gone', () => { dashClose(pg); });
  w.on('close', (ev) => { if (!quitting && !w.isDestroyed() && dash.wins[pg] === D) { ev.preventDefault(); w.hide(); } });
  w.loadURL('https://dashboard.kick.com/popout/' + slug + '/' + DASH_PAGES[pg]).catch(() => {});
  // تحديث دوري للصفحة (الجلسة تنتهي، والـ WebSocket ممكن ينقطع)
  D.idleT = setTimeout(() => { if (dash.wins[pg] === D) { dashClose(pg); if (pg === 'activity' || dash.tab === pg) dashOpen(slug, pg); } }, 25 * 60 * 1000);
  return true;
}
ipcMain.handle('kick:dashTab', (_e, req) => {
  if (!DASH_ENABLED) return { ok: true };
  try {
    req = req || {}; const slug = String(req.slug || '').toLowerCase(); const tab = String(req.tab || '');
    if (!slug || !/^[a-z0-9_\-]+$/.test(slug)) return { ok: false };
    if (dash.slug && dash.slug !== slug) { dashCloseAll(); dash.domSeen = {}; }
    dash.slug = slug; dash.tab = tab;
    dashOpen(slug, 'activity');                           // موجز النشاط يبقى شغّال دائماً (متابعين جدد / اشتراكات لحظياً)
    if (DASH_PAGES[tab] && tab !== 'activity') {
      dashOpen(slug, tab);
      clearTimeout(dash.idle[tab]);
    }
    Object.keys(dash.wins).forEach((pg) => {            // الصفحات اللي ما عاد نعرضها تُغلق بعد دقيقة
      if (pg === 'activity' || pg === tab) return;
      clearTimeout(dash.idle[pg]); dash.idle[pg] = setTimeout(() => { if (dash.tab !== pg) dashClose(pg); }, 60000);
    });
    return { ok: true };
  } catch (e) { return { ok: false }; }
});
ipcMain.handle('kick:dashStop', () => { dashCloseAll(); dash.slug = ''; dash.tab = ''; return { ok: true }; });
/* قراءة مباشرة لمسارات الموقع المعروفة (احتياط لو الصفحة ما رجعت بيانات): الأول اللي ينجح يُحفظ ويُجرَّب أول مرة جاية */
ipcMain.handle('kick:dashProbe', async (_e, req) => {
  try {
    req = req || {}; const slug = String(req.slug || '').toLowerCase(); const kind = String(req.kind || '');
    if (!/^[a-z0-9_\-]+$/.test(slug)) return { ok: false, code: 'noChannel' };
    const cached = (kick.web && kick.web[slug]) || {}; const room = cached.chatroomId || kick.chatroomManual || 0, cid = cached.channelId || 0;
    const K = 'https://kick.com'; const v2 = K + '/api/v2/channels/' + slug, v1i = K + '/api/internal/v1/channels/' + slug;
    let calls = [];
    if (kind === 'activity' || kind === 'follow') {   // v5.9: 'follow' = نفس مسارات النشاط لكن بذاكرة مستقلة (يُفحص كل ثانية)
      calls = [{ m: 'GET', u: v1i + '/events' }, { m: 'GET', u: K + '/api/v2/channels/feed-activities' }, { m: 'GET', u: v2 + '/feed-activities' }, { m: 'GET', u: v2 + '/subscribers/last' }]
        .concat(room ? [{ m: 'GET', u: K + '/api/internal/v1/chatrooms/' + room + '/events' }] : []);
    } else if (kind === 'mod') {
      calls = [{ m: 'GET', u: v1i + '/mod-actions' }, { m: 'GET', u: v1i + '/moderation/actions' }, { m: 'GET', u: v2 + '/bans' }, { m: 'GET', u: K + '/api/v1/channels/' + slug + '/banned-users' }]
        .concat(room ? [{ m: 'GET', u: K + '/api/internal/v1/chatrooms/' + room + '/events' }] : []);
    } else if (kind === 'live') {
      calls = [{ m: 'GET', u: v2 + '/livestream' }, { m: 'GET', u: K + '/api/v1/channels/' + slug + '/livestream' }].concat(cid ? [{ m: 'GET', u: K + '/api/internal/v1/livestreams/' + cid + '/events' }] : []);
    } else if (kind === 'team') {
      calls = [{ m: 'GET', u: v1i + '/community/moderators' }, { m: 'GET', u: v1i + '/community/vips' }];
    } else return { ok: false, code: 'bad' };
    const r = await webCalls('dash-' + kind, slug, calls);
    if (r && r.ok) { dlog(kind, 200, 'probe ok'); return { ok: true, data: r.data }; }
    dlog(kind, (r && r.status) || 0, 'probe ' + ((r && r.code) || 'fail'));
    return r || { ok: false, code: 'fail' };
  } catch (e) { return { ok: false, code: 'fail', error: e.message }; }
});

ipcMain.handle('kick:bridge', (_e, slug) => { if (!slug) { bridgeStop(); return { ok: true, on: false }; } return { ok: bridgeStart(slug), on: true }; });

ipcMain.handle('kick:diag', async () => {
  const slug = (parseSlug(kick.channel) || (kick.user && kick.user.slug) || '').toLowerCase();
  const cached = (kick.web && kick.web[slug]) || {};
  const d = { slug, room: cached.chatroomId || kick.chatroomManual || 0, bridgeOn: !bridge.stopped, frames: bridge.frames || 0, chat: bridge.chat || 0, dom: bridge.dom || 0, api: bridge.api || 0, apiOk: pollState.ok || 0, wsUrl: learnedWs.replace(/\?.*$/, ''), title: '', url: '', loading: false };
  try { if (bridge.w && !bridge.w.isDestroyed()) { d.title = String(bridge.w.webContents.getTitle() || '').slice(0, 80); d.url = String(bridge.w.webContents.getURL() || '').slice(0, 120); d.loading = bridge.w.webContents.isLoading(); } } catch (e) {}
  try {
    if (bridge.w && !bridge.w.isDestroyed()) {
      d.hook = bridge.hook || 0;
      d.probe = await bridge.w.webContents.executeJavaScript('(function(){var e=document.querySelectorAll("[data-chat-entry]");return {entries:e.length,wsAll:window.__seWSn||0,wsUrls:window.__seWSurl||[],hooked:!!window.__seHook,sample:e.length?e[e.length-1].outerHTML.slice(0,700):""};})()');
    }
  } catch (e) { d.probeErr = String(e && e.message || e).slice(0, 120); }
  d.fl = frameLog.slice(-8); d.pageWs = (d.probe && d.probe.wsUrls) || [];
  d.cf = /just a moment|attention required|verify you are human|cloudflare/i.test(d.title);
  d.kw = KW_LOG.slice(-14);
  d.dash = dash.log.slice(-12); d.dashWins = Object.keys(dash.wins); try { d.webLogin = !!(await webToken()); } catch (e) { d.webLogin = false; } try { const A = dash.wins.activity; d.followWatch = A ? Object.assign({ on: true, last: A.lastName || '', lastAt: A.lastAt || 0 }, A.info || {}) : { on: false }; } catch (e) {}
  return d;
});
ipcMain.handle('kick:bridgeShow', (_e, slug) => {
  slug = String(slug || bridge.slug || '').toLowerCase();
  if (!bridge.w || bridge.w.isDestroyed()) { if (!bridgeStart(slug)) return { ok: false }; }
  try { const w = bridge.w; w.setTitle('Kick - ' + slug); w.show(); w.focus(); return { ok: true }; } catch (e) { return { ok: false }; }
});
ipcMain.handle('kick:chatRestart', () => {
  const sl = bridge.slug; bridgeStop(); kick.web = {}; lastWeb = { slug: '', at: 0 };
  return { ok: true, slug: sl };
});
ipcMain.handle('kick:openUser', (_e, name) => { const s = String(name || '').trim().toLowerCase().replace(/_/g, '-'); if (!/^[a-z0-9][a-z0-9\-]{0,40}$/.test(s)) return { ok: false }; shell.openExternal('https://kick.com/' + s); return { ok: true }; });
ipcMain.handle('app:openKick', (_e, path) => { const p = String(path || '').replace(/[^a-zA-Z0-9\/_\-.]/g, ''); shell.openExternal('https://kick.com/' + p.replace(/^\/+/, '')); return { ok: true }; });
ipcMain.handle('kick:openDev', () => { shell.openExternal('https://kick.com/settings/developer'); return { ok: true }; });


/* ---------- Kick داخل البرنامج: شات popout + لوحة التحكم (webview بجلسة دائمة، تسجل دخولك مرة وحدة) ---------- */
const KICK_PART = 'persist:streamextra-kickembed';
const KICK_HOST = /(^|\.)kick\.com$/i;
const LOGIN_HOST = /(^|\.)(kick\.com|challenges\.cloudflare\.com|cloudflare\.com)$/i;   // v1.3.0: لا نوافذ Google/Apple/Discord، الدخول يتم عبر حساب المطوّر فقط
function hostOk(u, re) { try { const x = new URL(u); return x.protocol === 'https:' && re.test(x.hostname); } catch (e) { return false; } }
let kickWins = [];
function openKickWindow(url, w, h) {
  if (!hostOk(url, KICK_HOST)) return;
  const win2 = new BrowserWindow({
    width: w || 1280, height: h || 860, title: 'Kick', backgroundColor: '#0a0a0b', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: { partition: KICK_PART, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  kickWins.push(win2); win2.on('closed', () => { kickWins = kickWins.filter(x => x !== win2); });
  attachPopupRules(win2.webContents);
  win2.loadURL(url);
  return win2;
}
const SOCIAL_HOST = /^(accounts\.google\.com|accounts\.youtube\.com|appleid\.apple\.com)$/i;
function isSocial(u) { try { const x = new URL(u); return x.protocol === 'https:' && SOCIAL_HOST.test(x.hostname); } catch (e) { return false; } }
function attachPopupRules(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (isSocial(url)) { startExternalLogin(); return { action: 'deny' }; }   // v6.6: Google / Apple ← صفحة مساعدة في متصفحك العادي
    if (hostOk(url, LOGIN_HOST)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, webPreferences: { partition: KICK_PART, contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    }
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  const guard = (e, url) => { if (isSocial(url)) { e.preventDefault(); startExternalLogin(); } };
  try { wc.on('will-navigate', guard); wc.on('will-redirect', guard); } catch (e) {}
}
/* v1.3.0: كوكيز الدخول في Kick بدون تاريخ انتهاء (كوكي جلسة) كانت تنمسح كل ما تسكّر البرنامج، فكل مرة تحتاج تسجيل دخول من جديد.
   نعيد حفظها بتاريخ انتهاء (60 يوم) أول ما تظهر، ونجدّدها دورياً، فيبقى دخولك محفوظ. */
const KEEP_DAYS = 180;   // v6.5: الدخول يبقى محفوظاً 180 يوم ويُجدَّد تلقائياً
async function persistKickCookies() {
  try {
    const ses = session.fromPartition(KICK_PART);
    const list = await ses.cookies.get({});
    for (const c of list) {
      if (!c.session || !/(^|\.)kick\.com$/i.test(String(c.domain || '').replace(/^\./, ''))) continue;
      if (/^(__cf|cf_)/i.test(c.name)) continue;
      const host = String(c.domain || 'kick.com').replace(/^\./, '');
      try {
        await ses.cookies.set({ url: 'https://' + host + (c.path || '/'), name: c.name, value: c.value, domain: c.domain, path: c.path || '/', secure: true, httpOnly: !!c.httpOnly, sameSite: c.sameSite || 'unspecified', expirationDate: Math.floor(Date.now() / 1000) + KEEP_DAYS * 86400 });
      } catch (e) {}
    }
    await ses.cookies.flushStore();
    await backupKickSession();
  } catch (e) {}
}
/* v6.5: نسخة احتياطية مشفّرة (Windows DPAPI عبر safeStorage) لكوكيز دخول Kick، تُستعاد تلقائياً عند التشغيل لو ضاعت من الجلسة.
   هذا يضمن أنك تسجّل الدخول مرة وحدة فقط ولا تحتاج تكرر. */
const KSESS_FILE = () => path.join(app.getPath('userData'), 'kick-session.bin');
async function backupKickSession() {
  try {
    if (!safeStorage || !safeStorage.isEncryptionAvailable()) return;
    const ses = session.fromPartition(KICK_PART);
    const list = (await ses.cookies.get({})).filter((c) => /(^|\.)kick\.com$/i.test(String(c.domain || '').replace(/^\./, '')) && !/^(__cf|cf_)/i.test(c.name));
    if (!list.some((c) => c.name === 'session_token' && c.value)) return;   // لا نكتب نسخة فاضية فوق نسخة سليمة
    const data = list.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path || '/', httpOnly: !!c.httpOnly, sameSite: c.sameSite || 'unspecified' }));
    fs.writeFileSync(KSESS_FILE(), safeStorage.encryptString(JSON.stringify({ v: 1, at: Date.now(), cookies: data })));
  } catch (e) {}
}
async function restoreKickSession() {
  try {
    if (!safeStorage || !safeStorage.isEncryptionAvailable() || !fs.existsSync(KSESS_FILE())) return false;
    if (await webToken()) return false;                       // الجلسة موجودة أصلاً
    const j = JSON.parse(safeStorage.decryptString(fs.readFileSync(KSESS_FILE())));
    if (!j || !Array.isArray(j.cookies) || !j.cookies.some((c) => c.name === 'session_token')) return false;
    const ses = session.fromPartition(KICK_PART);
    for (const c of j.cookies) {
      const host = String(c.domain || 'kick.com').replace(/^\./, '');
      try { await ses.cookies.set({ url: 'https://' + host + (c.path || '/'), name: c.name, value: c.value, domain: c.domain, path: c.path || '/', secure: true, httpOnly: !!c.httpOnly, sameSite: c.sameSite || 'unspecified', expirationDate: Math.floor(Date.now() / 1000) + KEEP_DAYS * 86400 }); } catch (e) {}
    }
    await ses.cookies.flushStore();
    return !!(await webToken());
  } catch (e) { return false; }
}
function setupKickSession() {
  const ses = session.fromPartition(KICK_PART);
  ses.setUserAgent(WEB_UA);                    // بدون كلمة Electron عشان Cloudflare ما يعترض
  ses.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  let pt = null;
  ses.cookies.on('changed', (_e, ck, _cause, removed) => {
    if (removed || !ck || !ck.session || !/kick\.com$/i.test(String(ck.domain || ''))) return;
    clearTimeout(pt); pt = setTimeout(persistKickCookies, 800);
  });
  setInterval(persistKickCookies, 10 * 60 * 1000);
}


/* ================= نظام التحديث (GitHub) =================
   - يقرأ app/package.json من GitHub (الفرع main) ويقارن الإصدار.
   - عند الضغط على "تحديث": يشغّل StreamExtra.exe (المشغّل/السيتب) بوضع --update ثم يقفل البرنامج؛
     المشغّل يحمّل الملفات الجديدة إلى مجلد التثبيت الذي اخترته ويفتح البرنامج من جديد. */
const GH_REPO = 'wwadewa17-netizen/StreamExtra';
const GH_BRANCH = 'main';
const APP_PKG = (() => { try { return require('./package.json'); } catch (e) { return {}; } })();
const APP_VERSION = String(APP_PKG.version || '0');
const APP_DATE = String(APP_PKG.releaseDate || '');
const installDirPath = path.dirname(process.execPath);
const launcherPath = path.join(installDirPath, 'StreamExtra.exe');
const isSetupInstall = () => path.basename(process.execPath).toLowerCase() === 'streamextraapp.exe' && fs.existsSync(launcherPath);
function cmpVer(a, b) {
  const pa = String(a).split('.').map(x => parseInt(x, 10) || 0), pb = String(b).split('.').map(x => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
// يفحص كل المصادر بالتوازي ويأخذ "أعلى" إصدار موجود: هيك لو مصدر (مثل jsDelivr أو كاش GitHub) رجّع نسخة قديمة، ما بنخدع فيها.
// أول مصدر "commit": بنسأل GitHub API عن آخر commit بالفرع ثم بنقرأ package.json بالـ SHA مباشرة، وهذا بتجاوز أي كاش للفرع.
const UPD_SOURCES = () => [
  { name: 'GitHub', url: `https://raw.githubusercontent.com/${GH_REPO}/${GH_BRANCH}/app/package.json?t=${Date.now()}` },
  { name: 'GitHub API', url: `https://api.github.com/repos/${GH_REPO}/contents/app/package.json?ref=${GH_BRANCH}&t=${Date.now()}`, headers: { Accept: 'application/vnd.github.raw' } },
  { name: 'GitHub commit', sha: true },
  { name: 'jsDelivr', url: `https://cdn.jsdelivr.net/gh/${GH_REPO}@${GH_BRANCH}/app/package.json?t=${Date.now()}` },
  { name: 'jsDelivr-2', url: `https://fastly.jsdelivr.net/gh/${GH_REPO}@${GH_BRANCH}/app/package.json?t=${Date.now()}` }
];
async function fetchText(url, headers) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await net.fetch(url, { signal: ctl.signal, headers: Object.assign({ 'Cache-Control': 'no-cache', Pragma: 'no-cache', 'User-Agent': 'StreamExtra-Updater' }, headers || {}) });
    clearTimeout(to);
    if (!r.ok) return { err: r.status === 404 ? 'notfound' : 'http' + r.status };
    return { text: await r.text() };
  } catch (e) { clearTimeout(to); return { err: (e && e.name === 'AbortError') ? 'timeout' : 'offline' }; }
}
async function fetchFromSource(src) {
  let lastErr = 'offline';
  for (let attempt = 0; attempt < 2; attempt++) {
    let url = src.url;
    if (src.sha) {
      const c = await fetchText(`https://api.github.com/repos/${GH_REPO}/commits/${GH_BRANCH}?t=${Date.now()}`, { Accept: 'application/vnd.github.sha' });
      if (c.err) { lastErr = c.err; if (c.err === 'notfound') break; continue; }
      const sha = String(c.text || '').trim();
      if (!/^[0-9a-f]{40}$/i.test(sha)) { lastErr = 'badjson'; break; }
      url = `https://raw.githubusercontent.com/${GH_REPO}/${sha}/app/package.json`;
    }
    const r = await fetchText(url, src.headers);
    if (r.err) { lastErr = r.err; if (r.err === 'notfound') break; continue; }
    try {
      const j = JSON.parse(String(r.text).replace(/^\uFEFF/, ''));
      if (j && j.version) return { pkg: j, source: src.name };
      lastErr = 'badjson'; break;
    } catch (e) { lastErr = 'badjson'; break; }
  }
  return { error: lastErr, source: src.name };
}
async function fetchRemotePkg() {
  const results = await Promise.all(UPD_SOURCES().map(fetchFromSource));
  let best = null, lastErr = 'offline';
  for (const r of results) {
    if (r.pkg) { if (!best || cmpVer(r.pkg.version, best.pkg.version) > 0) best = r; }
    else if (r.error && r.error !== 'offline') lastErr = r.error;
  }
  const tried = results.map(r => ({ name: r.source, v: r.pkg ? String(r.pkg.version) : '', err: r.pkg ? '' : (r.error || '') }));
  try { console.log('[update] ' + tried.map(t => t.name + ':' + (t.v || t.err)).join(' | ')); } catch (e) {}
  return best ? Object.assign(best, { tried }) : { error: lastErr, tried };
}
async function checkUpdate() {
  const out = { current: APP_VERSION, currentDate: APP_DATE, latest: APP_VERSION, latestDate: APP_DATE, available: false, canUpdate: isSetupInstall(), checkedAt: Date.now(), notes: null, source: '', repo: GH_REPO, tried: [] };
  const r = await fetchRemotePkg();
  out.tried = r.tried || [];
  if (r.error) { out.error = r.error; return out; }
  const j = r.pkg;
  out.source = r.source;
  out.latest = String(j.version); out.latestDate = String(j.releaseDate || '');
  out.notes = (j.notes && typeof j.notes === 'object') ? j.notes : null;
  out.available = cmpVer(out.latest, out.current) > 0;
  return out;
}
ipcMain.handle('update:check', () => checkUpdate());
// التحديث الصامت: المشغّل (StreamExtra.exe --update) بلا نافذة؛ يحمّل الملفات الجديدة إلى مجلد التثبيت الذي اخترته ويكتب التقدّم في ملف،
// وبرنامجنا يعرض التقدّم، وعند "ready" يقفل نفسه، فيبدّل المشغّل الملفات ويفتح البرنامج من جديد.
const UPD_PROG = path.join(dataDir, 'update-progress.json');
let updPoll = null;
function sendUpd(p) { try { if (win && !win.isDestroyed()) win.webContents.send('update:progress', p); } catch (e) {} }
ipcMain.handle('update:run', () => {
  if (!isSetupInstall()) return { ok: false, error: 'not-installed-by-setup' };
  if (updPoll) return { ok: true, already: true };
  try {
    try { fs.unlinkSync(UPD_PROG); } catch (e) {}
    const child = spawn(launcherPath, ['--update', '--pid', String(process.pid)], { detached: true, stdio: 'ignore', cwd: installDirPath, windowsHide: true });
    child.on('error', () => { sendUpd({ state: 'error', msg: 'launcher' }); clearInterval(updPoll); updPoll = null; });
    child.unref();
    const t0 = Date.now(); let lastPct = 0;
    updPoll = setInterval(() => {
      let j = null;
      try { j = JSON.parse(fs.readFileSync(UPD_PROG, 'utf8').replace(/^\uFEFF/, '')); } catch (e) {}
      if (!j) {
        if (Date.now() - t0 > 45000) { clearInterval(updPoll); updPoll = null; sendUpd({ state: 'error', msg: 'launcher' }); }
        return;
      }
      lastPct = Math.max(lastPct, Number(j.pct) || 0);
      sendUpd({ state: j.state, pct: lastPct, msg: j.msg || '' });
      if (j.state === 'ready') { clearInterval(updPoll); updPoll = null; setTimeout(() => app.quit(), 900); }
      else if (j.state === 'error') { clearInterval(updPoll); updPoll = null; }
    }, 350);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

// تفضيلات السيتب (الثيم واللغة) تُطبَّق مرة واحدة عند أول تشغيل
function firstRunQuery() {
  try {
    const f = path.join(dataDir, 'install.json');
    const j = readJsonFile(f);
    if (j && (j.lang || j.theme)) return { initLang: j.lang === 'en' ? 'en' : 'ar', initTheme: j.theme === 'light' ? 'light' : 'dark' };
  } catch (e) {}
  return {};
}

function createWindow() {
  Menu.setApplicationMenu(null);
  /* v2.7: يدعم الشاشة العامودية — حجم النافذة يتبع الشاشة، والحد الأدنى صغير ليتّسع للعرض الضيّق */
  let ww = 1500, wh = 900;
  try { const wa = screen.getPrimaryDisplay().workAreaSize; if (wa.height > wa.width) { ww = wa.width; wh = wa.height; } else { ww = Math.min(1500, wa.width); wh = Math.min(900, wa.height); } } catch (e) {}
  win = new BrowserWindow({
    width: ww, height: wh, minWidth: 520, minHeight: 640,
    title: 'Stream Extra',
    show: false,
    backgroundColor: '#0a0a0b',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });
  // الشات المضمّن (kick.com/popout/<اسم>/chat): نسمح فقط بصفحات kick.com وبنفس جلسة Kick، بدون أي صلاحيات Node
  win.webContents.on('will-attach-webview', (ev, wp, params) => {
    if (!hostOk(String(params.src || ''), KICK_HOST)) { ev.preventDefault(); return; }
    delete wp.preload; delete wp.preloadURL;
    wp.nodeIntegration = false; wp.contextIsolation = true; wp.sandbox = true; params.partition = KICK_PART;
  });
  win.webContents.on('did-attach-webview', (_e, wc) => {
    attachPopupRules(wc);
    wc.on('will-navigate', (e, url) => { if (!hostOk(url, LOGIN_HOST)) e.preventDefault(); });
  });
  /* v4.9: تكبير النافذة قبل تحميل الواجهة، وعدم إظهارها إلا بعد ضبط حجم الواجهة وظهور الشاشة الرئيسية — فلا قفزة بالحجم ولا وميض */
  try { win.maximize(); } catch (e) {}
  let shown = false;
  const showWin = () => { if (shown || !win || win.isDestroyed()) return; shown = true; try { win.maximize(); } catch (e) {} win.show(); };
  win.webContents.once('did-finish-load', () => {
    win.webContents.executeJavaScript('(async()=>{try{if(window.UIScale&&UIScale.settle)await UIScale.settle()}catch(e){}return 1})()', true).catch(() => {}).then(showWin);
  });
  setTimeout(showWin, 2500);                                   // سقف أمان
  win.on('closed', () => app.quit());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query: firstRunQuery() });
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) { app.exit(0); }
else app.on('second-instance', () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(async () => {
  if (!gotSingleLock) return;
  cleanupOldRecs();
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media'); // يعرض أسماء المايكات
  // صوت سطح المكتب: التقاط صوت النظام (loopback) عبر getDisplayMedia
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((src) => {
      if (src && src.length) cb({ video: src[0], audio: 'loopback' }); else cb({});
    }).catch(() => cb({}));
  });
  setupKickSession();
  createWindow();                                       // v7.3: النافذة تُفتح فوراً (كانت تنتظر استعادة جلسة Kick وفحص الكوكيز قبل ما تظهر)
  restoreKickSession().catch(() => {});                 // v6.5: استعادة جلسة موقع Kick تلقائياً — صارت بالتوازي بدل ما تؤخّر الفتح
});
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });
app.on('before-quit', () => { quitting = true; isLive = false; try { bridgeStop(); } catch (e) {} try { dashCloseAll(); } catch (e) {} try { kwClose(); } catch (e) {} for (const w of sites.values()) { try { w.destroy(); } catch (e) {} } if (ff) { try { ff.kill(); } catch (e) {} } });
app.on('window-all-closed', () => app.quit());
