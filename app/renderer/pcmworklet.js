/* v4.3: يشغّل صوت PCM (float32 ستيريو متشابك) القادم من مساعد الالتقاط ويحقنه في خلاط البث. */
class SePcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.q = []; this.off = 0; this.buffered = 0; this.primed = false;
    this.port.onmessage = (e) => {
      const f = e.data; if (!(f instanceof Float32Array) || !f.length) return;
      this.q.push(f); this.buffered += f.length / 2;
      while (this.buffered > 48000 * 0.35 && this.q.length > 1) {      // تأخير زائد: نتخطى الأقدم (يمنع تراكم التأخير)
        const d = this.q.shift(); this.buffered -= (d.length - this.off) / 2; this.off = 0;
      }
    };
  }
  process(_in, out) {
    const o = out[0], L = o[0], R = o[1] || o[0], n = L.length;
    if (!this.primed) { if (this.buffered >= 1920) this.primed = true; }
    if (!this.primed || this.buffered < n) { if (this.buffered < n) this.primed = false; L.fill(0); if (R !== L) R.fill(0); return true; }
    let i = 0;
    while (i < n && this.q.length) {
      const f = this.q[0];
      while (i < n && this.off < f.length) { L[i] = f[this.off]; R[i] = f[this.off + 1]; i++; this.off += 2; this.buffered--; }
      if (this.off >= f.length) { this.q.shift(); this.off = 0; }
    }
    for (; i < n; i++) { L[i] = 0; R[i] = 0; }
    return true;
  }
}
registerProcessor('se-pcm', SePcm);
