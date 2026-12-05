/* =====================================================================
   عنصر «شات Kick» (v3.9) — يرسم رسائل الشات الحيّة داخل المشهد نفسه (على الكانفس)،
   فتظهر للمشاهدين في البث كما تظهر في المعاينة.
   المصدر: نفس رسائل الشات التي يستقبلها البرنامج لقناتك (kick.js يمرّر كل رسالة جديدة إلى SEChatSrc.push).
   لحذفه بالكامل: احذف هذا الملف وسطر <script src="chatsrc.js"> وكلمة 'chat' من ADD_VISUAL في app.js.
   ===================================================================== */
(function(){
  'use strict';
  const MAX = 80;
  const msgs = [];                       // { id, name, color, parts:[{s}|{emo,name}], at }
  const emo = new Map();                 // id -> { img, ok }
  let channel = '';                      // القناة التي يتابعها البرنامج حالياً

  const RTL_RE = /[֐-ࣿ]/;

  /* يستخرج اسم القناة من رابط kick.com/xxx أو من الاسم مباشرة */
  function parse(v){
    let s = String(v || '').trim(); if(!s) return '';
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    s = s.replace(/^kick\.com\//i, '');
    s = s.split(/[\/?#]/)[0].replace(/^@/, '').trim().toLowerCase();
    return /^[a-z0-9_\-]{1,40}$/.test(s) ? s : '';
  }

  function emoteImg(id){
    let e = emo.get(id);
    if(!e){
      e = { img: new Image(), ok: false };
      e.img.crossOrigin = 'anonymous';                 // بدون CORS لن نرسمها (حتى لا يتلوّث الكانفس ويتعطل البث) ونعرض اسمها نصاً
      e.img.onload = () => { e.ok = true; };
      e.img.onerror = () => { e.ok = false; e.failed = true; };
      e.img.src = 'https://files.kick.com/emotes/' + id + '/fullsize';
      emo.set(id, e);
    }
    return e;
  }

  function parts(text){
    const out = [], re = /\[emote:(\d+):([^\]]*)\]/g; let last = 0, m;
    const addText = s => { s.split(/(\s+)/).forEach(w => { if(w) out.push({ s: w }); }); };
    while((m = re.exec(text))){ addText(text.slice(last, m.index)); out.push({ emo: m[1], name: m[2] }); last = re.lastIndex; }
    addText(text.slice(last));
    return out;
  }

  function push(d, slug){
    try{
      if(!d || !d.sender) return;
      if(slug) channel = String(slug).toLowerCase();
      const text = String(d.content == null ? '' : d.content); if(!text.trim()) return;
      const idn = d.sender.identity || {};
      const name = String(d.sender.username || '?');
      const color = /^#[0-9a-f]{3,8}$/i.test(idn.color || '') ? idn.color : '#53fc18';
      msgs.push({ id: d.id ? String(d.id) : '', name, color, parts: parts(text), at: Date.now(), rtl: RTL_RE.test(text) });
      if(msgs.length > MAX) msgs.splice(0, msgs.length - MAX);
    }catch(e){}
  }

  const SAMPLE = [
    { name: 'Stream Extra', color: '#ff6b6b', parts: parts('أهلاً فيكم، هذا شكل الشات في البث'), rtl: true },
    { name: 'Viewer', color: '#53fc18', parts: parts('Hello! nice stream 🔥'), rtl: false },
    { name: 'Kick', color: '#6cb4ff', parts: parts('Chat messages will appear here'), rtl: false }
  ];

  const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h); };

  /* يقسّم رسالة إلى أسطر؛ كل سطر = { items:[{type,s,x,w,...}], w } */
  function layout(ctx, m, maxW, fs, showName){
    const fam = '"Segoe UI", Tahoma, Arial, sans-serif', nameFont = '700 ' + fs + 'px ' + fam, txtFont = '500 ' + fs + 'px ' + fam;
    const emoSz = Math.round(fs * 1.35);
    const toks = []; let pending = false;
    if(showName){ ctx.font = nameFont; const s = m.name + ': '; toks.push({ k: 'name', s, w: ctx.measureText(s).width }); }
    ctx.font = txtFont;
    m.parts.forEach(p => {
      if(p.emo){ const e = emoteImg(p.emo); if(!e.ok && !e.failed) pending = true; toks.push(e.ok ? { k: 'emo', e, w: emoSz } : { k: 'txt', s: p.name, w: ctx.measureText(p.name).width }); }
      else toks.push({ k: 'txt', s: p.s, w: ctx.measureText(p.s).width, sp: /^\s+$/.test(p.s) });
    });
    const lines = []; let cur = { items: [], w: 0 };
    for(const t of toks){
      if(t.sp && cur.w === 0) continue;                                  // لا مسافة في بداية السطر
      if(cur.w + t.w > maxW && cur.items.length && !t.sp){ while(cur.items.length && cur.items[cur.items.length - 1].sp){ cur.w -= cur.items.pop().w; } lines.push(cur); cur = { items: [], w: 0 }; }
      cur.items.push(Object.assign({ x: cur.w }, t)); cur.w += t.w;
    }
    if(cur.items.length) lines.push(cur);
    return { lines, nameFont, txtFont, emoSz, pending };
  }
  /* v7.6: التقسيم إلى أسطر (قياس النص) يُحفظ لكل رسالة، فلا يُعاد حسابه كل إطار — يخفّف الرسم أثناء سحب العنصر */
  function layoutCached(ctx, m, maxW, fs, showName){
    const key = fs + '|' + maxW + '|' + (showName ? 1 : 0), c = m._lc;
    if(c && c.key === key) return c.L;
    const L = layout(ctx, m, maxW, fs, showName);
    if(!L.pending) m._lc = { key, L };
    return L;
  }

  /* الرسم: preview=true في المعاينة فقط (يعرض أمثلة/تلميحات)، وفي البث الفعلي لا يظهر إلا الرسائل الحقيقية */
  function draw(ctx, it, preview){
    const fs = Math.max(10, +it.size || 26), pad = Math.round(fs * 0.6), lh = Math.round(fs * 1.4), gap = Math.round(fs * 0.35);
    const x = it.x, y = it.y, w = it.w, h = it.h, maxW = Math.max(20, w - pad * 2);
    const alpha = Math.max(0, Math.min(100, it.bgAlpha == null ? 45 : +it.bgAlpha)) / 100;
    if(alpha > 0){
      ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = it.bg || '#000000'; rrect(ctx, x, y, w, h, Math.max(8, fs * 0.6)); ctx.fill(); ctx.restore();
    }
    ctx.save(); rrect(ctx, x, y, w, h, Math.max(8, fs * 0.6)); ctx.clip();
    const life = Math.max(0, +it.life || 0) * 1000, now = Date.now();
    const wrong = !!(it.chan && channel && it.chan !== channel);        // رابط قناة غير القناة المتابَعة: لا نعرض شات قناة أخرى بالخطأ
    let list = wrong ? [] : msgs.filter(m => !life || now - m.at < life);
    let sample = false;
    if(!list.length && preview){ list = SAMPLE; sample = true; }
    ctx.textBaseline = 'middle';
    let yb = y + h - pad;                                              // نبني من الأسفل للأعلى
    for(let i = list.length - 1; i >= 0 && yb > y; i--){
      const m = list[i], L = layoutCached(ctx, m, maxW, fs, it.showName !== false), bh = L.lines.length * lh;
      let fade = 1; if(life && !sample){ const left = life - (now - m.at); if(left < 1000) fade = Math.max(0, left / 1000); }
      const top = yb - bh;
      ctx.save(); ctx.globalAlpha *= (sample ? 0.55 : 1) * fade;
      const rtl = !!m.rtl;
      L.lines.forEach((ln, li) => {
        const cy = top + li * lh + lh / 2, R = x + w - pad, Lx = x + pad;
        ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = rtl ? 'right' : 'left';
        for(const t of ln.items){
          const px = rtl ? R - t.x : Lx + t.x;
          if(t.k === 'emo'){ const sz = L.emoSz; try{ ctx.drawImage(t.e.img, rtl ? px - sz : px, cy - sz / 2, sz, sz); }catch(e){ t.e.ok = false; } }
          else if(t.k === 'name'){
            ctx.font = L.nameFont; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 4; ctx.fillStyle = m.color;
            ctx.fillText(rtl ? ':' + m.name : t.s, px, cy);
            ctx.shadowBlur = 0;
          } else {
            ctx.font = L.txtFont; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 4; ctx.fillStyle = it.color || '#ffffff';
            ctx.fillText(t.s, px, cy); ctx.shadowBlur = 0;
          }
        }
      });
      ctx.restore();
      yb = top - gap;
    }
    if(preview && wrong){
      ctx.fillStyle = '#ffd166'; ctx.font = '600 ' + Math.round(fs * 0.8) + 'px "Segoe UI", Tahoma, Arial'; ctx.textAlign = 'center'; ctx.direction = 'ltr';
      ctx.fillText('⚠ ' + it.chan + ' ≠ ' + channel, x + w / 2, y + h / 2);
    }
    ctx.restore();
  }

  window.SEChatSrc = { clear: () => { msgs.length = 0; }, push, draw, parse, channel: () => channel, setChannel: s => { if(s) channel = String(s).toLowerCase(); }, count: () => msgs.length };
})();
