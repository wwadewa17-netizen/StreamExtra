/* =====================================================================
   v7.6 — نظام الصورة / الفيديو / الصوت (مُعاد بناؤه بالكامل)
   • زرّان فقط: «صورة / فيديو» و«صوت». كل زر يفتح بنل فيه تبويبان: من الملفات · من رابط.
   • المايك لم يعد يُضاف من العناصر: موجود دائماً في خلاط كل مشهد (ensureMic في app.js).
   • الملفات تُفحص قبل الإضافة (حتى لا يُضاف عنصر صامت/فارغ) وتُعرض الأخطاء داخل البنل نفسه.
   • سحب ملفات وإفلاتها على المعاينة يضيفها مباشرة.
   يعتمد على دوال app.js العامة: dlg, closeDlg, addItem, idbPut, loadImg, t, esc, ic, toast, normUrl, api
   ===================================================================== */
(function(){
  'use strict';
  const EXT = {
    image:['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'],
    video:['mp4', 'm4v', 'mov', 'webm', 'mkv', 'ogv'],
    audio:['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'opus', 'flac', 'weba']
  };
  const ACCEPT = { visual:'image/*,video/*', image:'image/*', video:'video/*', audio:'audio/*,video/*' };   /* v7.7: image / video / audio = ثلاثة بنلات منفصلة */

  /* نوع الملف من الـ MIME أو الامتداد (بعض الملفات مثل mkv/mov تصل بدون MIME) */
  function kindOf(f){
    const ty = String(f.type || '').toLowerCase(), ext = String(f.name || '').toLowerCase().split('.').pop();
    if(ty.startsWith('image/')) return 'image';
    if(ty.startsWith('video/')) return 'video';
    if(ty.startsWith('audio/')) return 'audio';
    for(const k of ['image', 'video', 'audio']) if(EXT[k].includes(ext)) return k;
    return '';
  }

  /* فحص أن المتصفح يقدر يقرأ الملف فعلاً. يرجع { ok, w, h } */
  function probe(blob, kind){
    return new Promise(res => {
      if(kind === 'image'){
        const im = new Image(), u = URL.createObjectURL(blob); let done = false;
        const fin = ok => { if(done) return; done = true; clearTimeout(tm); const r = { ok, w:im.naturalWidth || 0, h:im.naturalHeight || 0 }; im.onload = im.onerror = null; URL.revokeObjectURL(u); res(r); };
        const tm = setTimeout(() => fin(false), 10000);
        im.onload = () => fin(!!im.naturalWidth); im.onerror = () => fin(false); im.src = u; return;
      }
      const el = kind === 'video' ? document.createElement('video') : new Audio(), u = URL.createObjectURL(blob); let done = false;
      const fin = ok => {
        if(done) return; done = true; clearTimeout(tm);
        const r = { ok, w:el.videoWidth || 0, h:el.videoHeight || 0 };
        el.onloadedmetadata = el.onerror = null; try{ el.removeAttribute('src'); el.load(); }catch(e){} URL.revokeObjectURL(u); res(r);
      };
      const tm = setTimeout(() => fin(false), 10000);
      el.preload = 'metadata'; el.onloadedmetadata = () => fin(kind === 'video' ? el.videoWidth > 0 : true); el.onerror = () => fin(false); el.src = u;
    });
  }

  /* ملف محمَّل من رابط: نجرّب صيغ MIME بديلة (ملفات يوتيوب أحياناً تصل بنوع غير دقيق) */
  async function playable(data, mime, kind){
    if(kind === 'image'){ const b = new Blob([data], { type:mime }), p = await probe(b, 'image'); return p.ok ? { blob:b, w:p.w, h:p.h } : null; }
    const list = [mime]; (kind === 'audio' ? ['audio/mp4', 'audio/webm', 'audio/mpeg', 'audio/ogg', 'video/mp4', 'video/webm'] : ['video/mp4', 'video/webm']).forEach(x => { if(!list.includes(x)) list.push(x); });
    for(const ty of list){ const b = new Blob([data], { type:ty }), p = await probe(b, kind); if(p.ok) return { blob:b, w:p.w, h:p.h }; }
    return null;
  }

  /* يحفظ الملف ويضيف العنصر المناسب إلى المشهد */
  async function commit(kind, blob, name, dim){
    const id = uid(); name = String(name || t(kind)).replace(/\.[^.]+$/, '') || t(kind);
    try{ await idbPut(id, blob); }catch(e){ return null; }
    if(kind === 'image'){
      await loadImg(id); const k = Math.min(1, 900 / dim.w, 560 / dim.h);
      return addItem('image', { assetId:id, name, w:Math.max(20, Math.round(dim.w * k)), h:Math.max(20, Math.round(dim.h * k)) });
    }
    if(kind === 'video'){
      const k = Math.min(1, 960 / dim.w, 540 / dim.h);
      return addItem('video', { assetId:id, name, w:Math.max(20, Math.round(dim.w * k)), h:Math.max(20, Math.round(dim.h * k)) });
    }
    return addItem('audio', { assetId:id, name });
  }

  /* ملفات من الجهاز. mode = 'visual' (صور وفيديو) أو 'audio' (صوت؛ ويُقبل ملف فيديو فيُستخدم صوته فقط) */
  async function ingestFiles(files, mode, onStatus){
    const list = Array.from(files || []), out = { ok:0, bad:[] };
    for(let i = 0; i < list.length; i++){
      const f = list[i]; let kind = kindOf(f);
      if(mode === 'audio') kind = kind === 'audio' || kind === 'video' ? 'audio' : '';
      else if(mode === 'image') kind = kind === 'image' ? 'image' : '';
      else if(mode === 'video') kind = kind === 'video' ? 'video' : '';
      else if(kind === 'audio') kind = '';
      if(!kind){ out.bad.push(f.name); continue; }
      if(onStatus) onStatus(t('mpReading') + (list.length > 1 ? ` (${i + 1}/${list.length})` : ''));
      const p = await probe(f, kind);
      if(!p.ok){ out.bad.push(f.name); continue; }
      if(await commit(kind, f, f.name, p)) out.ok++; else out.bad.push(f.name);
    }
    return out;
  }

  const fetchErr = r => {
    const m = { badUrl:t('eBadUrl'), noYtdlp:t('eNoYt'), type:t('eType'), big:t('eBig') };
    if(r.code === 'http') return t('eHttp') + r.detail + ')';
    return m[r.code] || (t('eFail') + (r.detail || ''));
  };

  /* ================= البنل ================= */
  function openMediaPanel(mode){
    const A = mode === 'audio'; let alive = true, busy = false;
    const SX = A ? 'A' : mode === 'image' ? 'I' : mode === 'video' ? 'Vd' : 'V';   // لاحقة مفاتيح النصوص لكل بنل
    const body = `<div class="mp">
      <div class="mtabs"><button type="button" class="on" data-pn="dev">${ic('upload')}${esc(t('mpFiles'))}</button><button type="button" data-pn="lnk">${ic('globe')}${esc(t('mpLink'))}</button></div>
      <div id="mpDev"><div class="dropz" id="mpDrop" tabindex="0">${ic(A ? 'music' : mode === 'video' ? 'video' : 'image')}<b>${esc(t('mpPick' + SX))}</b><small>${esc(t('mpDrop'))}</small><small class="mp-ext">${esc(t('mpHint' + SX))}</small></div></div>
      <div id="mpLnk" hidden><label class="lbl" for="mpUrl">${esc(t('fromLink'))}</label><input type="url" class="ltr" id="mpUrl" placeholder="${esc(t('linkPh'))}" spellcheck="false" autocomplete="off"><div class="hint">${esc(t('mpLinkHint' + SX))}</div><div class="mp-row"><button type="button" class="dbtn primary" id="mpGo">${esc(t('mpAdd'))}</button></div></div>
      <div class="mp-st" id="mpSt" hidden></div></div>`;
    dlg({ title:t('mpTitle' + SX), body, actions:[{ label:t('cancel') }],
      onOpen:() => {
        dlgClose = () => { alive = false; };
        const st = (msg, cls) => { const e = $('mpSt'); if(!e) return; e.hidden = !msg; e.className = 'mp-st ' + (cls || ''); e.textContent = msg || ''; };
        const setBusy = b => { busy = b; const g = $('mpGo'); if(g) g.disabled = b; const u = $('mpUrl'); if(u) u.disabled = b; $('mpDrop').classList.toggle('busy', b); };
        const tab = n => { document.querySelectorAll('.mp .mtabs button').forEach(b => b.classList.toggle('on', b.dataset.pn === n)); $('mpDev').hidden = n !== 'dev'; $('mpLnk').hidden = n !== 'lnk'; st(''); if(n === 'lnk') $('mpUrl').focus(); };
        document.querySelectorAll('.mp .mtabs button').forEach(b => b.onclick = () => { if(!busy) tab(b.dataset.pn); });
        const run = async files => {
          if(busy || !files || !files.length) return; setBusy(true); st(t('mpReading'), 'busy');
          const r = await ingestFiles(files, mode, m => alive && st(m, 'busy'));
          if(!alive) return; setBusy(false);
          if(r.ok){ if(r.bad.length) toast('⚠ ' + t('mpBadFile', { n:r.bad.join('، ') }), 6000); closeDlg(); }
          else st('❌ ' + t('mpBadFile', { n:r.bad.join('، ') }), 'err');
        };
        const dz = $('mpDrop');
        const pick = () => { if(busy) return; const fi = document.createElement('input'); fi.type = 'file'; fi.accept = ACCEPT[mode]; fi.multiple = true; fi.onchange = () => run(Array.from(fi.files || [])); fi.click(); };
        dz.onclick = pick; dz.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick(); } };
        dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over');
        dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); run(Array.from(e.dataTransfer.files || [])); };
        const go = async () => {
          if(busy) return; const raw = $('mpUrl').value.trim(); if(!raw){ st('❌ ' + t('eEmptyUrl'), 'err'); return; }
          const url = normUrl(raw); if(!url){ st('❌ ' + t('eBadUrl'), 'err'); return; }
          setBusy(true); st(t('mpBusy'), 'busy');
          let r; try{ r = await api.fetchMedia({ url, kind:A ? 'audio' : mode === 'image' ? 'image' : mode === 'video' ? 'video' : 'media' }); }catch(e){ r = { ok:false, code:'fail', detail:e && e.message }; }
          if(!alive) return;
          if(!r || !r.ok){ setBusy(false); st('❌ ' + fetchErr(r || {}), 'err'); return; }
          const kind = A ? 'audio' : mode === 'image' ? 'image' : mode === 'video' ? 'video' : (String(r.mime || '').startsWith('image/') ? 'image' : 'video');
          const pb = await playable(r.data, r.mime, kind);
          if(!alive) return; if(!pb){ setBusy(false); st('❌ ' + t('eBadMedia'), 'err'); return; }
          const it = await commit(kind, pb.blob, r.name, pb);
          if(!alive) return; setBusy(false);
          if(it) closeDlg(); else st('❌ ' + t('eFail'), 'err');
        };
        $('mpGo').onclick = go; $('mpUrl').onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); go(); } };
      } });
  }

  /* ================= إفلات ملفات على المعاينة ================= */
  function bindDrop(){
    const pv = $('pv'); if(!pv) return;
    pv.addEventListener('dragover', e => { if(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')){ e.preventDefault(); pv.classList.add('drop-files'); } });
    pv.addEventListener('dragleave', () => pv.classList.remove('drop-files'));
    pv.addEventListener('drop', async e => {
      pv.classList.remove('drop-files'); if(!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault();
      const files = Array.from(e.dataTransfer.files), vis = files.filter(f => ['image', 'video'].includes(kindOf(f))), aud = files.filter(f => kindOf(f) === 'audio');
      const bad = files.length - vis.length - aud.length, r1 = vis.length ? await ingestFiles(vis, 'visual') : { ok:0, bad:[] }, r2 = aud.length ? await ingestFiles(aud, 'audio') : { ok:0, bad:[] };
      const fails = r1.bad.concat(r2.bad); if(bad > 0 || fails.length) toast('⚠ ' + t('mpBadFile', { n:files.filter(f => !kindOf(f)).map(f => f.name).concat(fails).join('، ') }), 6000);
    });
  }

  window.openMediaPanel = openMediaPanel;
  window.SEMedia = { kindOf, ingestFiles, probe };
  bindDrop();
})();
