// Aparat sahnesi (16.12.2026, 01.01.15 ve 16.17.24 videoları, aparat fotoğrafları 1–28).
// Piston aparat içinde: parlak piston yüzü (gri-gümüş elips) ve hemen altında aparatın siyah duvarı.
// Masadaki pistonda alt taraf parlak (pistonun yan yüzü) ya da eldiven pistona değiyor; bunlar sayılmaz.
// 1,5 sn içinde aynı yerde 3 eldivensiz görüş gerekir. Sağ-sol çevirme: aparat yerleştikten sonra
// ek aparat bastırıldıktan sonra eldivenin aparat çevresindeki açısal hareketi; 3 sn içinde bir yönde toplam 40° hareket o yönü onaylar.
// Sıra serbesttir. Bu, eldiven hareketidir; pistonun gerçek dönüş açısı ölçülmez.
(() => {
  'use strict';
  const glovePx = (r, g, b) => r > 90 && r > 2.2 * g && r > 1.6 * b;
  function candidates(cv, src) {
    const W = src.cols, H = src.rows, px = src.data;
    const m = new cv.Mat(H, W, cv.CV_8UC1), k = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5));
    const cs = new cv.MatVector(), hi = new cv.Mat(), out = [];
    try {
      for (let j = 0, i = 0; j < W * H; j++, i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        m.data[j] = mx > 130 && mx - mn < 45 ? 255 : 0;
      }
      cv.morphologyEx(m, m, cv.MORPH_CLOSE, k);
      cv.findContours(m, cs, hi, cv.RETR_CCOMP, cv.CHAIN_APPROX_NONE);
      const V = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return -1; const i = 4 * (y * W + x); return Math.max(px[i], px[i + 1], px[i + 2]); };
      for (let i = 0; i < cs.size(); i++) {
        if (hi.intAt(0, 4 * i + 3) >= 0) continue;
        // cs.get yeni bir Mat döndürür; silinmezse her karede bellek sızar (inceleme 20.12.2026).
        const ct = cs.get(i);
        try {
        if (ct.rows < 20) continue;
        const a = cv.contourArea(ct);
        if (a < W * H * .008) continue;
        const e = cv.fitEllipse(ct), ax = e.size.width / 2, ay = e.size.height / 2;
        if (Math.min(ax, ay) < 12) continue;
        const fill = a / (Math.PI * ax * ay), ri = Math.max(ax, ay), d = 2 * ri / W;
        if (fill < .75 || fill > 1.3 || d < .25 || d > .6) continue;
        const an = e.angle * Math.PI / 180, cx = e.center.x, cy = e.center.y;
        const med = (f, lo, hi2) => {
          const v = [];
          for (let t = 0; t < 64; t++) {
            const th = t * Math.PI / 32, ux = f * ax * Math.cos(th), uy = f * ay * Math.sin(th);
            const yy = ux * Math.sin(an) + uy * Math.cos(an), s = yy / (f * ri);
            if (s < lo || s > hi2) continue;
            const q = V(cx + ux * Math.cos(an) - uy * Math.sin(an), cy + yy);
            if (q >= 0) v.push(q);
          }
          v.sort((p, q) => p - q);
          return v.length ? v[v.length >> 1] : -1;
        };
        const bot = [1.15, 1.35, 1.6].map(f => med(f, .3, 1));
        if (!bot.every(v => v >= 0 && v <= 80) || !(med(1.15, -1, -.3) >= 90)) continue;
        out.push({x: cx, y: cy, r: ri, d});
        } finally { ct.delete(); }
      }
    } finally { m.delete(); k.delete(); cs.delete(); hi.delete(); }
    return out.sort((p, q) => q.d - p.d);
  }
  function glove(src, o, R1, R2) {
    const W = src.cols, H = src.rows, px = src.data;
    let n = 0, all = 0, sx = 0, sy = 0;
    for (let y = Math.max(0, Math.round(o.y - R2 * o.r)); y < Math.min(H, o.y + R2 * o.r); y += 2)
      for (let x = Math.max(0, Math.round(o.x - R2 * o.r)); x < Math.min(W, o.x + R2 * o.r); x += 2) {
        const dx = x - o.x, dy = y - o.y, q = Math.hypot(dx, dy) / o.r;
        if (q < R1 || q > R2) continue;
        all++;
        const i = 4 * (y * W + x);
        if (glovePx(px[i], px[i + 1], px[i + 2])) { n++; sx += dx; sy += dy; }
      }
    return {f: n / Math.max(1, all), a: n ? Math.atan2(sy / n, sx / n) * 180 / Math.PI : null, mx: n ? sx / n / o.r : 0, my: n ? sy / n / o.r : 0};
  }
  globalThis.Seat = class Seat {
    constructor(cv) { this.cv = cv; this.reset(); }
    reset() { this.hits = []; this.centre = null; this.ct = -99; this.prev = null; this.moves = []; this.press = []; this.pq = null; this.capAt = null; this.released = false; this.off = 0; this.loadedUntil = -1; this.until = [-1, -1]; }
    update(src, t) {
      const L = candidates(this.cv, src).filter(o => glove(src, o, 0, 1.4).f < .005);
      if (L.length) {
        const o = L[0];
        this.hits = this.hits.filter(h => t - h.t <= 1.5 && Math.hypot(h.o.x - o.x, h.o.y - o.y) < .3 * 2 * o.r);
        this.hits.push({t, o});
        if (this.hits.length >= 3) {
          if (!this.centre || t - this.ct > 15) { this.moves = []; this.press = []; this.pq = null; this.capAt = null; this.released = false; this.off = 0; }
          this.centre = o; this.ct = t; this.loadedUntil = t + 1;
        }
      }
      if (this.centre && t - this.ct < 15) {
        // Ek aparat (kullanıcı, 16.12.2026): süre operatöre göre değiştiği için süreye değil bastırmaya bakılır.
        // Bastırma = eldiven pistonun ortasında (merkez uzaklığı < 0,25 yarıçap) ve sakin (kare başına < 0,2 yarıçap);
        // 0,6 sn içinde 4 kare (01.01.15: yerleştirme uğraşında el ortada 2–3 kare durup geçiyordu, gerçek
        // bastırma 83,5–84,5 sn). Çevirmede el aparatın çevresinde hareket eder.
        // Ölçüm: 01.01.15 bastırma 83,6–84,5 ve 86,0–86,4 sn; 16.17.24 bastırma 57,2–57,4 sn.
        if (this.capAt === null && t - this.ct >= .3) {
          const q = glove(src, this.centre, 0, 1.2);
          const still = this.pq && t - this.pq.t <= .35 && Math.hypot(q.mx - this.pq.mx, q.my - this.pq.my) < .2;
          if (q.f >= .05 && Math.hypot(q.mx, q.my) < .25 && still) this.press.push(t);
          this.press = this.press.filter(p => t - p <= .6);
          if (this.press.length >= 4) this.capAt = t;
          this.pq = {t, mx: q.mx, my: q.my};
        }
        const g = glove(src, this.centre, .3, 1.6);
        // Dönüş, bastırmadan sonra el bir kez ortadan ayrılınca sayılmaya başlar. El ortadayken
        // (yerleştirme/bastırma) açı anlamsız oynar: 01.01.15 84–86,5 sn yerleştirme dönüş sanılıyordu.
        // Kenar şartı (0,3/0,45) 16.17.24 dönüşlerini kaçırdı: orada el ortaya yakın kavrıyor.
        if (this.capAt !== null && !this.released && t > this.capAt) {
          const r = glove(src, this.centre, 0, 1.2);
          // Art arda 3 kare: yerleştirirken el bir an kayınca (01.01.15 85,6 sn) ayrıldı sayılmasın.
          this.off = (r.f < .05 || Math.hypot(r.mx, r.my) >= .3) ? (this.off || 0) + 1 : 0;
          if (this.off >= 3) this.released = true;
        }
        if (this.capAt !== null && t > this.capAt && g.f >= .01 && g.a !== null && this.released) {
          if (this.prev && t - this.prev.t <= .35) {
            const d = ((g.a - this.prev.a + 540) % 360) - 180;
            if (Math.abs(d) >= 3 && Math.abs(d) <= 90) this.moves.push([t, d]);
          }
          this.prev = {t, a: g.a};
        } else this.prev = null;
        this.moves = this.moves.filter(m => t - m[0] <= 3);
        let P = 0, N = 0;
        for (const [, d] of this.moves) d > 0 ? P += d : N -= d;
        if (P >= 40) this.until[0] = t + .5;
        if (N >= 40) this.until[1] = t + .5;
      }
      const c = this.centre, box = c && t <= this.loadedUntil ? [(c.x - c.r) / src.cols, (c.y - c.r) / src.rows, 2 * c.r / src.cols, 2 * c.r / src.rows] : null;
      const cap = this.capAt !== null && this.centre && t - this.ct < 15 ? .9 : 0;
      return {loaded: t <= this.loadedUntil ? .9 : 0, cap, cw: +(t <= this.until[0]), ccw: +(t <= this.until[1]), box};
    }
  };
})();
