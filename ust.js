// Üstten bakan sabit kamera (fabrika denemesi 21.12.2026, WIN_20261221_14_31_01 … 14_36_58 videoları).
// Kamera tezgâha yukarıdan bakar; aparat (alıştırma aparatı) görüntünün alt ortasında yuvarlak bir yuvadır.
// Aparat yuvasının merkezinden dışa doğru parlaklık profili beş durumu ayırır (5 videoda aynı sıra):
//   APARAT : aparat boş — ortası açık, kenarda parlak halka (yarıçapın ~0,7–0,9'u)
//   PISTON : piston aparatta — ortası koyu (delik), hemen dışında çok parlak geniş halka (piston yüzü)
//   EL     : eldiven (renkli; siyah eldivende dönüş için referans farkı) yuvanın üstünde
//   DUZ    : düz, karşıtlıksız — ek aparat üstte ya da boş taban plakası
// Adımlar: piston aparatta (0,4 sn kesintisiz PISTON) → ek aparat (piston görüldükten sonra 1,5 sn
// piston yüzü kapalı ve eller ya da düz yüzey) → sağa/sola dönüş (ek aparat takılıyken eldivenlerin
// yuva merkezine göre ekseni bir yöne ≥30°, sonra diğer yöne ≥30° döner; 4 videoda 39–99°, yerleştirmede ≤31°).
// Siyah iç ve kahverengi dış O-ring bu açıdan görülemiyor (piston matta düzken oluklar görünmüyor, siyah mat önünde siyah halka).
// Teflonlar teflon() ile, tam çözünürlüklü kesitte birden fazla kuralla aranır. Mavi tezgâh artık teflon sayılmaz (2. saniye uyarısı).
(() => {
  'use strict';
  const red = (r, g, b) => r > 80 && r > g * 1.45 && r > b * 1.35;
  class Ust {
    constructor(cv) {
      this.cv = cv;
      this.c = null; this.cands = []; this.lastCal = -9;
      this.state = '?'; this.since = 0; this.pistonFrom = null;
      this.loadedSeen = false; this.capFrom = null; this.capOn = false; this.capDone = false; this.emptyFrom = null;
      this.donK = this.refK = null; this.donIz = []; this.cwAt = -9; this.ccwAt = -9;
    }
    // Aparat yuvasını Hough çemberiyle bulur (alt orta bölge, yüksekliğin %58 altı: matta duran piston
    // y≈%50 civarında; 14_31 videosunda yuva sanılıyordu). Eller yuvadayken aranmaz.
    // Kamera yeri ve uzaklığı değişebilir (kullanıcı 22.12.2026: "kameranın yerini değiştirebilirler, her seferinde
    // video çekemeyiz"). Bu yüzden:
    //  - Yarıçap geniş aralıkta aranır (20–110 px, 640 px genişliğe göre). Yuvanın ölçülen boyu tüm ölçüleri ayarlar:
    //    k = r / 37 (21.12 kamerasında r ≈ 37). Kamera 1,4 kat yakın denemesinde r 36 → 52 bulundu.
    //  - Önce alt orta bölgede aranır. Orada doğrulanmış yuva yoksa (3 sn) görüntünün %25 altının tamamında da aranır.
    //    Alt ortada doğrulanmış yuva her zaman önceliklidir (14_31: aparat 59. sn'de tezgâha konuyor; geniş arama
    //    önce başka bir yuvarlağa kilitlendi, aparat gelince ona geçilmesi gerekiyordu).
    //  - Yeni bir yer ancak profili "APARAT" (boş yuva: ortası açık, kenarı parlak) okununca kilitlenir. Matta duran
    //    pistonlar "PISTON" okunur (ortası koyu), yuva sanılmaz.
    calibrate(src, t) {
      const W = src.cols, H = src.rows;
      const main = this.calOne(src, 'd', Math.round(W * .2), Math.round(H * .58), Math.round(W * .6));
      if (main) {
        if (this.c && this.cFrom === 'd' && !main.moved) { this.c = main.m; this.keepK(main.k); return; }
        // Kamera %12–30 uzak/yakınsa kOf 1 döner ve profil halkaları kayar, yuva hiç tanınmıyordu (0,8 kat uzak kamera denemesi 23.12.2026:
        // piston aparatta görülmedi). 3 sn tanınamazsa ölçülen gerçek ölçek de denenir.
        const kg = main.m.r / (37 * src.cols / 640), ara = !this.c && this.calFails >= 6 && Math.abs(kg - 1) > .12 && Math.abs(kg - 1) < .3;
        if (this.tryLock(src, main.m)) { this.cFrom = 'd'; this.calFails = 0; return; }
        if (ara) { this.kAra = kg; if (this.tryLock(src, main.m)) { this.cFrom = 'd'; this.calFails = 0; return; } this.kAra = 0; }
      }
      if (this.cFrom === 'd') return;
      this.calFails = (this.calFails || 0) + 1;
      if (this.calFails < 10) return;
      const wide = this.calOne(src, 'w', 0, Math.round(H * .25), W);
      if (!wide) return;
      if (!this.c || wide.moved) { if (this.tryLock(src, wide.m)) this.cFrom = 'w'; } else if (this.cFrom === 'w') { this.c = wide.m; this.keepK(wide.k); }
    }
    // Bir bölgede en güçlü çember; son 7 ölçümün medyanı en az 3 tutarlı ölçümle döner.
    calOne(src, key, x0, y0, w) {
      const cv = this.cv, W = src.cols, H = src.rows, s = W / 640, h = H - y0;
      let roi, g, c;
      try {
        roi = src.roi(new cv.Rect(x0, y0, w, h)); g = new cv.Mat(); c = new cv.Mat();
        cv.cvtColor(roi, g, cv.COLOR_RGBA2GRAY); cv.GaussianBlur(g, g, new cv.Size(5, 5), 1.5);
        cv.HoughCircles(g, c, cv.HOUGH_GRADIENT, 1, 200 * s, 80, 30, Math.round(20 * s), Math.round(110 * s));
        if (!c.cols) return null;
        const L = (this.candsBy ||= {})[key] ||= [];
        L.push({x: c.data32F[0] + x0, y: c.data32F[1] + y0, r: c.data32F[2]}); if (L.length > 7) L.shift();
        // Yuva henüz tanınmadıysa eski yerin ölçümleri yenisini geciktirmesin: son ölçümün çevresinde 3 tutarlı ölçüm yeter
        // (14_31'de aparat 59. sn'de konuyor, piston 66'da giriyor; bir oynatmada yetişmedi ve aparat adımı hiç onaylanmadı — 22.12.2026).
        const son = L[L.length - 1], yeni = this.cFrom === 'd' ? [] : L.filter(q => Math.hypot(q.x - son.x, q.y - son.y) < son.r * .2);
        const A = yeni.length >= 3 ? yeni : L, med = k => A.map(q => q[k]).sort((a, b) => a - b)[A.length >> 1];
        const m = {x: med('x'), y: med('y'), r: med('r')};
        if (L.filter(q => Math.hypot(q.x - m.x, q.y - m.y) < m.r * .2).length < 3) return null;
        const moved = !this.c || Math.hypot(m.x - this.c.x, m.y - this.c.y) >= this.c.r * .2;
        return {m, k: this.kOf(m.r, s), moved};
      } finally { roi?.delete(); g?.delete(); c?.delete(); }
    }
    // Ölçek: aynı kamerada da yuva ölçümü ±%12 oynuyor (21.12 videolarında k 0,92–1,12); bu oynama teflon ve profil
    // eşiklerini bozuyordu (14_34 3/8). Bu yüzden %20'den küçük farkta k = 1; yalnız kamera gerçekten yaklaşınca/uzaklaşınca ölçeklenir.
    // 14_35: yuvanın iç/dış kenarı karışıp r 34–43 oynuyor; bu yüzden bant ±%30 ve ölçek yapışkan: kilitlenince sabit,
    // yalnız 10 ardışık ölçüm (≈10 sn) farklı ölçek gösterirse değişir (kamera yerinde yaklaştırıldı/uzaklaştırıldı).
    kOf(r, s) { const k = r / (37 * s); if (this.kAra && Math.abs(k - this.kAra) < .2) return this.kAra; return Math.abs(k - 1) < .3 ? 1 : Math.min(2.5, Math.max(.5, k)); }
    keepK(k) { if (Math.abs(k - (this.k || 1)) < .05) { this.kDiff = 0; return; } if (++this.kDiff >= 10) { this.k = k; this.kDiff = 0; } }
    // Yeni yer: boş yuva (APARAT) olduğu doğrulanırsa kilitlenir.
    tryLock(src, m) {
      this.kDiff = 0;
      const keepC = this.c, keepK = this.k, s = src.cols / 640;
      this.c = m; this.k = this.kOf(m.r, s);
      const pr = this.profile(src);
      if (this.classify(pr.p, pr.rf) === 'APARAT') return true;
      this.c = keepC; this.k = keepK; return false;
    }
    profile(src) {
      const W = src.cols, H = src.rows, d = src.data, {x: cx, y: cy} = this.c, s = W / 640 * (this.k || 1);
      const step = 4 * s, n = 18, R = step * n, sum = new Float64Array(n), cnt = new Float64Array(n);
      let reds = 0, all = 0; const lim = R;
      const x0 = Math.max(0, Math.round(cx - lim)), y0 = Math.max(0, Math.round(cy - lim)), x1 = Math.min(W, Math.round(cx + lim)), y1 = Math.min(H, Math.round(cy + lim));
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), i = 4 * (y * W + x), a = d[i], g = d[i + 1], b = d[i + 2];
          // El: renkli eldiven (kırmızı/yeşil/mavi/sarı: doygunluk ≥ .4). Durum sınıflaması için; dönüş ölçümü elKutup() ile yapılır.
          const mx = Math.max(a, g, b), isRed = mx >= 70 && (mx - Math.min(a, g, b)) / mx >= .4;
          if (r >= R) continue;
          all++;
          if (isRed) { reds++; continue; }
          const k = Math.floor(r / step); sum[k] += (a + g + b) / 3; cnt[k]++;
        }
      const p = Array.from(sum, (v, k) => cnt[k] > 20 * s * s ? v / cnt[k] : NaN);
      return {p, rf: all ? reds / all : 0};
    }
    // Dönüş ölçümü (24.12.2026). Eskisi eldivenin uzun eksenini izliyordu; fabrika kamerasında soluk renkler yüzünden eldivenin yarısı seçiliyor, ekseni
    // titriyordu: 13 fabrika kaydındaki 33 gerçek dönüşün 13'ünü buldu, 13 kez de yanlış saydı (22.12 14_05: iki dönüş birden, gerçeğinden 1–2 sn önce
    // onaylandı; 23.12 13_27: sola çevirme "sağa" sayıldı). Şimdi yuvanın çevresi (yarıçap 18–51, 640 genişlikte) kutupsal açılır ve önceki kareyle kaydırılarak
    // en iyi oturan açı bulunur: yalnız gerçekten dönen el sayılır. RENGE BAKMAZ: el ve ek aparat, el yokken alınan referanstan farklı görünen yerdir.
    // (Aynı günün ilk hâli doygun renge bakıyordu: siyah eldivende 70 onayın 67'sini kaçırdı; bu hâli siyah, yeşil ve mavi eldivende hiç kaçırmadı.)
    elKutup(src, t, c = this.c) {
      const W = src.cols, H = src.rows, d = src.data, {x, y} = c, s = c.s ?? W / 640 * (this.k || 1), nR = 12, nA = 120, N = nR * nA, q = this.refK;
      const K = {t, x, y, s, r: new Uint8Array(3 * N), el: new Uint8Array(N), ham: 0, dolu: 0}, rf = q && Math.abs(q.x - x) < 1.5 && Math.abs(q.y - y) < 1.5 ? q.r : null;
      for (let i = 0, j = 0; i < nR; i++) for (let k = 0; k < nA; k++, j++) {
        const r = (18 + 3 * i) * s, u = k * Math.PI / 60, X = Math.min(W - 1, Math.max(0, Math.round(x + r * Math.cos(u)))), Y = Math.min(H - 1, Math.max(0, Math.round(y + r * Math.sin(u))));
        const e = 4 * (Y * W + X), a = d[e], g = d[e + 1], b = d[e + 2], mx = Math.max(a, g, b); K.r[3 * j] = a; K.r[3 * j + 1] = g; K.r[3 * j + 2] = b;
        if (mx >= 60 && mx - Math.min(a, g, b) >= .25 * mx) K.ham++;
        if (!rf || Math.max(Math.abs(a - rf[3 * j]), Math.abs(g - rf[3 * j + 1]), Math.abs(b - rf[3 * j + 2])) > 30) { K.el[j] = 1; K.dolu++; }
      }
      K.dolu /= N; return K;
    }
    donAci(P, Q) {
      this.donKz = 0; if (Q.dolu < .1 || P.x !== Q.x || P.y !== Q.y) return 0;
      const nR = 12, nA = 120;
      const F = k => {
        let f = 0, top = 0;
        for (let i = 0; i < nR; i++) {
          let u = 0, n = 0;
          for (let j = 0, o = i * nA; j < nA; j++) {
            const a = o + (j - k + nA) % nA, b = o + j; if (!P.el[a] && !Q.el[b]) continue;
            n++; u += Math.min(90, Math.abs(P.r[3 * a] - Q.r[3 * b]) + Math.abs(P.r[3 * a + 1] - Q.r[3 * b + 1]) + Math.abs(P.r[3 * a + 2] - Q.r[3 * b + 2]));
          }
          const w = Math.sqrt(18 + 3 * i); f += u * w; top += n * w;
        }
        return top ? f / top / 90 : 1;
      };
      const f0 = F(0); let en = f0, iyi = 0; for (let k = 1; k <= 20; k++) for (const e of [k, -k]) { const f = F(e); if (f < en) { en = f; iyi = e; } }
      this.donKz = f0 - en; return f0 - en >= .01 ? iyi * 3 : 0;
    }
    classify(p, rf) {
      const ok = p.filter(v => !isNaN(v)); if (ok.length < 10) return '?';
      const av = (a, b) => { let t = 0, m = 0; for (let k = a; k <= b; k++) if (!isNaN(p[k])) { t += p[k]; m++; } return m ? t / m : NaN; };
      const mx = (a, b) => Math.max(...p.slice(a, b + 1).filter(v => !isNaN(v)));
      const inner = av(0, 3), ring = mx(5, 8), gap = av(4, 6), rim = mx(7, 9);
      if (rf > .06) return 'EL';
      if (inner < 88 && ring - inner >= 40) return 'PISTON';
      if (inner >= 88 && rim - gap >= 15 && rim >= 100) return 'APARAT';
      if (Math.max(...ok) - Math.min(...ok) < 35) return 'DUZ';
      return '?';
    }
    // ---- O-ringleri YOLO ile görme (kullanıcı 22.12.2026: "kahverengi ve siyah oringi çok hızlı okey verdi"; "yoloyu programda kullanalım") ----
    // app.js saniyede ~3 kez yolo.js'e pistonun çevresini gösterir; buraya her bakışta [güven, O-ringin pistonla örtüşen payı] gelir.
    // Eğitimde görmediği 5 videoda ölçüldü: O-ring elde/tepside iken örtüşme çoğunlukla < 0,55, takılırken 0,75–1.
    //  - İç siyah : güven ≥ 0,5 ve örtüşme ≥ 0,6; en az 3 bakış ve ilkinden 1,5 sn sonra (O-ring deliğe tutulur tutulmaz değil).
    //  - Dış kahve: örtüşme ≥ 0,7; güven kuralı kahveSaw()'da.
    // İki görülme arası 2 sn'yi geçerse baştan başlar. YOLO çalışırken yalnız hareketle onay gecikir (yedek); YOLO yoksa eski kurallar geçerli.
    //  - Teflonlar (kullanıcı 22.12.2026: "iç turkuaz teflon ekrana gelmeden okey verdi"): renk kuralı delikten görünen mavi tepsiyi teflon
    //    sanıyordu. Sıra teflondayken ayrı YOLO modeli bakar; iç: güven ≥ 0,5 ve örtüşme ≥ 0,8; dış: ≥ 0,6 ve ≥ 0,6; kesintisizlik kuralı tefSaw()'da.
    //    Renk kuralı yalnız yedektir: ilk renk kanıtından 8 sn (iç) / 6 sn (dış) sonra hâlâ görünüyorsa onaylar.
    yolo(o) {
      if (o.off) { this.yoEver = false; this.yoT = undefined; this.yedek = null; this.ayVar = false; this.ay = []; return; }
      // Aparatın tam ortasındaki piston aparata konmuştur; orada halka takılmaz (700'den çok oynatmada bir kez bile görülmedi). Piston bastırılırken
      // gelen "siyah" ve "dış teflon" benzetmeleri atlanan parçayı onaylatıyordu (25.12.2026, deneme 203, 1 ve 3). Bu bakışlar halka kanıtı sayılmaz.
      const apar = !!(o.piston && o.yer && this.c && this.sW) && Math.hypot(o.yer[0] * this.sW - this.c.x, o.yer[1] * this.sH - this.c.y) < .028 * this.sW;
      if (o.ay) this.ayVar = true;
      if (!apar) this.ayBak(o);
      this.yerBak(o);
      this.yedek = {t: o.t, l: o.park || []}; this.yoEver = true; this.yoG = Math.min(2, (o.ms || 0) / 1000);
      // Tarama bakışında piston kadrajda değilse bu bakış "parça görülmedi" sayılmaz.
      if (apar || (o.ara && !o.piston)) { if ('siyah' in o) this.yoT = o.t; return; }
      const oring = 'siyah' in o;
      if (oring) this.yoT = o.t;
      if (!this.yo) this.yo = {siyah: [], kahve: [], ic: [], dis: []};
      for (const [k, g, u] of oring ? [['siyah', .5, .6], ['kahve', .55, .7]] : [['ic', .5, .8], ['dis', .6, .6]]) {
        const q = this.yo[k], v = o[k];
        // Teflonlar da sırayla sayılır: iç teflon siyah O-ringden, dış teflon kahverengi O-ringden sonra.
        if ((k === 'ic' && !this.ibDone) || (k === 'dis' && !this.obDone)) { q.length = 0; continue; }
        if (!oring) { const h = (this.tefBak ??= {ic: [], dis: []})[k]; h.push([o.t, o.piston && v && v[0] >= g && v[1] >= u ? v[0] : 0]); while (h.length > 40 || (h.length && (o.t - h[0][0] > Math.max(6.5, 9.5 * (this.yoG + .15)) || o.t < h[0][0]))) h.shift(); }
        // Kahverengi yalnız iç teflondan sonra sayılır (sıra).
        if (k === 'kahve' && this.inFirst === undefined) { q.length = 0; continue; }
        if (q.length && (o.t - q[q.length - 1] > Math.max(2, 2.5 * (this.yoG + .15)) || o.t < q[q.length - 1])) q.length = 0;
        if (o.piston && v && v[0] >= g && v[1] >= u) { q.push(o.t); if (k === 'kahve') { this.kahveNet = (this.kahveNet || []).filter(z => z[0] >= q[0] && z[0] < o.t); this.kahveNet.push([o.t, v[0]]); } }
      }
    }
    // Yeşil kare ile YOLO'nun elde gördüğü piston karşılaştırılır (kullanıcı: "odak hep eldeki pistonda, yandaki yedeğe kaymasın"). 23.12 13_12
    // kaydında kare 2 sn eldivende ve beyaz tutucuda, 13_13'te 2 sn yandaki yedekte kaldı. İkisi de tek başına yanılabilir (14_36'da YOLO
    // yedeğe takılmış, kare doğruydu); bu yüzden kare ancak YOLO'nun pistonu iki bakış üst üste karenin 1,2 yarıçap dışında, yeri
    // değişiyor, içinde metal hareket ediyor ve karenin kendi yerindeki hareket bunun yarısından azsa taşınır.
    yerBak(o) {
      const q = this.yerSon; this.yerSon = o.yer ? {t: o.t, x: o.yer[0], y: o.yer[1]} : null;
      if (!o.yer || !this.sW || this.loadedSeen || !this.pc) { this.kacti = 0; return; }
      const W = this.sW, H = this.sH, X = o.yer[0] * W, Y = o.yer[1] * H, R = this.c ? this.c.r : 36 * W / 640;
      let e = null; for (const z of this.pcGec || []) if (!e || Math.abs(z.t - o.t) < Math.abs(e.t - o.t)) e = z;
      const uzak = (!e || Math.abs(e.t - o.t) > .6 || Math.hypot(e.x - X, e.y - Y) > 1.2 * R) && Math.hypot(this.pc.x - X, this.pc.y - Y) > 1.2 * R;
      const mv = this.movIn(X, Y, R, this.sT) ?? 0, mk = this.sT - this.pc.t > .6 ? 0 : this.movIn(this.pc.x, this.pc.y, R, this.sT) ?? 0;
      if (!uzak || mv < .06 || mk > mv / 2) { this.kacti = 0; return; }
      const yol = q ? Math.hypot(q.x * W - X, q.y * H - Y) : 0; // çok uzağa sıçrama aynı piston değildir
      const oynadi = q && o.t - q.t < Math.max(1.2, 2.5 * (this.yoG || 0) + .4) && yol > .0035 * W && yol < (.05 + .16 * (o.t - q.t)) * W;
      this.kacti = oynadi || !this.kacti ? (this.kacti || 0) + 1 : 0;
      if (this.kacti < 2 || !oynadi) return;
      if (this.yedek?.l.some(z => Math.hypot(z[0] * W - X, z[1] * H - Y) < .6 * R)) return;
      if (this.c && Math.hypot(X - this.c.x, Y - this.c.y) < 1.2 * this.c.r) return;
      this.pc = {x: X, y: Y, r: this.pc.r, t: this.sT}; this.far = null; this.trkAt = null; this.tplT = -9; this.kacti = 0; this.pcGec = [];
    }
    // ---- Atlanan operasyon (kullanıcı 23.12.2026: "operasyon atladığımızda programımız uyarı vermiyor") ----
    // Fabrika kayıtları 13_23–13_26: siyah O-ring takılmadan iç teflon takıldı; program O-ringi "hareketle" ya da teflonu siyah sanarak onayladı.
    // Ayırıcı her bakışta eldeki pistona o an ne takıldığını söyler [hiçbiri, siyah, iç teflon, kahverengi, dış teflon]. O varken:
    //  - O-ring yalnız GÖRÜLÜNCE onaylanır; hareketle ya da "teflon göründü, demek ki O-ring de takıldı" diye onay verilmez.
    //  - Sırası gelmemiş bir parça hem ayırıcıda hem o parçanın YOLO modelinde görülürse kanıtı verilir; sequence.js sıra uyarısını çalar.
    ayBak(o) {
      if (!o.piston) return;
      const A = this.ay ??= [], H = this.ham ??= {siyah: [], kahve: [], ic: [], dis: []};
      if (A.length && o.t < A[A.length - 1][0]) { A.length = 0; for (const k in H) H[k].length = 0; }
      if (!('siyah' in o)) { const B = this.tBak ??= []; B.push([o.t, o.ic ? o.ic[0] : 0]); if (B.length > 20) B.shift(); }
      if (o.ay) {
        // Üçüncü değer: dış teflon hesaba katılmadan olasılıklar. 3-4-1-2 sırasında dış teflon pistonda takılıdır; siyah ve iç teflon takılırken ayırıcı
        // kararsız kalıyordu (24.12 11_45, 11,4–12,8. sn: YOLO siyahı 8 kez gördü, ayırıcı yarısında "dış teflon" dedi).
        const d4 = o.ay[4], pay = Math.min(this.ara * 1.5, (this.yoG || 0) + .15, A.length ? o.t - A[A.length - 1][0] : 9);
        // Dördüncü değer: bakışın temsil ettiği süre (bir önceki bakıştan beri geçen gerçek süre, sn).
        A.push([o.t, o.ay, d4 >= .9 ? [1, 0, 0, 0, 0] : [...o.ay.slice(0, 4).map(v => v / (1 - d4)), 0], pay]); while (A.length > 150) A.shift();
        // Gerçek bakış aralığı (sn): "kaç sn görüldü" sorusu bakış sayısı × bu aralıkla yanıtlanır; bakış sıklaşınca onay erkene kaymasın.
        const f = []; for (let k = A.length - 1; k > 0 && f.length < 9; k--) if (A[k][0] - A[k - 1][0] < 1.2) f.push(A[k][0] - A[k - 1][0]);
        this.adim = f.length > 2 ? Math.max(.05, f.sort((a, b) => a - b)[f.length >> 1]) : undefined;
      }
      for (const k in H) if (o[k]) { H[k].push([o.t, o[k][0], o[k][1]]); while (H[k].length > 150) H[k].shift(); }
    }
    vek(z, i) { return (i === 1 || i === 2) && this.distan && this.disAt !== undefined && z[0] > this.disAt && z[2] ? z[2] : z[1]; }
    // n bakışın karşılığı olan süre (sn).
    sn(n) { return n * Math.min(this.ara, (this.yoG || 0) + .15); }
    // Bakışların toplam süresi (sn). Bakış sayısı × ortanca aralık 24.12 11_46'da 1,5 sn görünen iç teflonu 1,2'nin altında sayıyordu.
    sureT(q) { return q.reduce((p, z) => p + z[3], 0); }
    get ara() { return this.adim ?? (this.yoG || 0) + .15; }
    // Kesintisiz son bakışlarda i parçası: en az en bakış, sure sn ve ortalama ort. 6 bakış ve üstünde bir farklı bakış hoş görülür.
    // Şart bakış sayısına değil geçen süreye bağlıdır; yavaş bilgisayarda (bakış arası 0,7 sn) da aynı çalışır.
    ayGor(t, i, en, sure, ort) {
      const A = this.ay || [], g = (this.yoG || 0) + .15; let n = 0, top = 0, fark = 0, son = null, ilk = null, iyi = false;
      if (!A.length || t - A[A.length - 1][0] > 1 + 2 * g) return false;
      for (let k = A.length - 1; k >= 0 && t - A[k][0] <= 8; k--) {
        const z = A[k], V = this.vek(z, i), ayni = V.indexOf(Math.max(...V)) === i; if (ilk !== null && ilk - z[0] > Math.max(1.6, 3 * g)) break;
        if (!ayni) { if (son === null || ++fark > Math.max(1, Math.round(.3 / this.ara)) || n < 5) break; }
        son ??= z[0]; ilk = z[0]; n++; top += V[i];
        if (ayni && n >= en && son - ilk >= sure && top / n >= ort) { iyi = true; break; }
      }
      return iyi;
    }
    // Siyah O-ringin ek kanıtı: ayırıcı siyah ile iç teflonu karıştırırken (14_31) O-ring modeli siyahı 3 kez net görmüş, aynı sürede bakan
    // teflon modeli hiçbir şey görmemişse takılan siyahtır. Atlama kayıtlarında (13_23–13_26) teflon modeli hep teflonu görüyor.
    siyahNet(t) {
      const sn = Math.max(4, 10 * ((this.yoG || 0) + .15)), S = (this.ham?.siyah || []).filter(z => t - z[0] <= sn && z[1] >= .7 && z[2] >= .6), T = (this.tBak || []).filter(z => t - z[0] <= sn);
      // Üç bakış yetince O-ring daha havadayken 1,3 sn erken onaylanıyordu (deneme 1, 6,1. sn): görülme süresi toplam ≥ 0,9 sn olmalı.
      return S.length >= 3 && this.sn(S.length) >= .9 && S[S.length - 1][0] - S[0][0] >= 1.2 && T.length >= 1 && T.every(z => z[1] < .3);
    }
    hamSay(t, k, g, u, sure) { return (this.ham?.[k] || []).filter(z => t - z[0] <= Math.max(sure, 8 * ((this.yoG || 0) + .15)) && z[1] >= g && z[2] >= u).length; }
    // from'dan bu yana i parçası j parçasından baskın mı? Kahverengide ortalama en az .7 istenir: 22.12 14_03 kaydında YOLO, O-ring takılmadan
    // 20 sn önce üç kez "kahverengi" dedi, ayırıcı ortalaması .57 idi; gerçek takmalarda .81-.99 (13 kayıt).
    ayBaskin(t, i, j, from, en = .4) {
      const q = (this.ay || []).filter(z => z[0] >= from - .05); if (q.length < 2) return false;
      const m = k => q.reduce((p, z) => p + this.vek(z, k)[k], 0) / q.length; return m(i) > m(j) && m(i) >= en;
    }
    // Teflon onayı: YOLO'nun gördüğü teflonu ayırıcı da takılan O-ringden baskın bulmalı (siyah O-ring takılırken teflon modeli sık sık
    // "iç teflon" diyor, kayıt 14_08 28–50. sn). Hızlı takmada YOLO az bakabildiyse 1,2 sn'lik ayırıcı kanıtı ve tek YOLO görmesi yeter.
    // Teflon kameraya yalnız 1–2 sn göründüyse (13_18 iç, 22.12 14_12 dış): iki model de çok emin iki bakış (ayırıcı ≥ .97, YOLO ≥ .5 ve parça
    // pistonun üstünde) yeter; onay yine de iç teflonda 1,2 sn, dış teflonda 2,5 sn bekletilir. 100'den çok oynatmada 0 erken onay.
    tefKesin(t, k) {
      const ic = k === 'ic', i = ic ? 2 : 4, bas = (ic ? this.ibAt : this.obAt) ?? 0, H = this.ham?.[k] || [], K = [];
      for (const z of this.ay || []) {
        if (z[0] < bas || t - z[0] > 12 || this.vek(z, i)[i] < .97) continue;
        const h = H.find(v => v[0] === z[0]), g = !!h && h[1] >= .5 && h[2] >= (ic ? .9 : .85);
        while (K.length && (!K[0][1] || z[0] - K[0][0] > Math.max(2, 4 * ((this.yoG || 0) + .15)))) K.shift();
        // Bakış sıklaşınca iki emin bakış 0,16 sn arayla gelebiliyor (24.12 11_46): süre, ayırıcının emin olduğu bütün bakışlarla ölçülür.
        if (K.length && z[0] - K[0][0] >= .25 && K.filter(q => q[1]).length + (g ? 1 : 0) >= 2) return t - z[0] >= (ic ? 1.2 : 2.5);
        if (g || K.length) K.push([z[0], g]);
      }
      return false;
    }
    tefAy(t, k, gordu) {
      if (!this.ayVar) return gordu;
      const i = k === 'ic' ? 2 : 4, q = (this.ay || []).filter(z => t - z[0] <= Math.max(2, 3 * ((this.yoG || 0) + .15))), o = j => q.reduce((p, z) => p + this.vek(z, j)[j], 0);
      // Erken onay (kayıt 14_08, 53. sn; kullanıcı 23.12.2026): ayırıcı kararsızken (ortalama .27) iç teflon ele alınmadan 5,5 sn önce onaylanmıştı.
      // İlk onay için ortalama ≥ .5 ve en az iki net bakış (≥ .8) istenir; gerçek takmalarda en düşük ölçüm .56 ve 4 bakış (22 deneme).
      // Bakış sıklaşınca iki net bakış 0,15 sn'de doluyordu: 22.12 14_11 kaydında (deneme 203) siyah O-ring düzeltilirken iç teflon 4,5 sn erken
      // onaylandı. Net bakışlar toplam ≥ 0,75 sn sürmeli; 47 gerçek takmada onayı en çok 0,6 sn geciktiriyor, o yanlış onayda ölçüm 0,3 sn'ydi.
      const net8 = q.filter(z => this.vek(z, i)[i] >= .8), net = q.length > 1 && o(i) >= .5 * q.length && net8.length >= 2 && this.sureT(net8) >= .75;
      const uzun = this.ayGor(t, i, 4, 1.2, .85) && this.hamSay(t, k, .6, k === 'ic' ? .8 : .6, 3) >= 1;
      if ((gordu && net && o(i) > o(i - 1)) || uzun) (this.tefNet ??= {})[k] = 1;
      return uzun || this.tefKesin(t, k) || !!(this.tefNet?.[k] && gordu && q.length > 1 && o(i) > o(i - 1) && o(i) >= .25 * q.length);
    }
    // Geriye bakış: i parçası toplam en az 1,2 sn (ve 3 bakış; kahverengide 4) net görüldü mü, YOLO da gördü mü?
    // Ölçüm: takılan parçada 255 oynatmanın 254'ünde iç teflon 3+, kahverengi 4+ net bakış; atlanan parçada çoğunlukla 0–2.
    // Yalnız bir önceki parça görüldükten sonraki bakışlar sayılır (24.12.2026): 14_33'te siyah O-ring takılırken gelen iki anlık "kahverengi"
    // benzetmesi sonradan kanıt sayılıyor, atlanan kahverengi uyarı vermeden onaylanıyordu. 254 normal montajda bu sınır hiçbir onayı kaybettirmedi.
    birikti(t, i, from = this.sonra(i)) {
      if (i === 3 && !this.kahveEmin(t, from)) return false;
      const n = (this.ay || []).filter(z => z[0] >= from && this.vek(z, i)[i] >= .6);
      const [k, u] = [null, ['siyah', .6], ['ic', .8], ['kahve', .3], ['dis', .6]][i];
      return n.length >= (i === 3 ? 4 : 3) && this.sureT(n) >= 1.2 && (this.ham?.[k] || []).filter(z => z[0] >= from && z[1] >= .5 && z[2] >= u).length >= (i === 2 ? 1 : 2);
    }
    // Kahverengi onayının ortak şartı (25.12.2026): ayırıcı en az 3 kez çok emin (≥ .85) olmalı; bakışlar seyrekse 2 kez, toplam ≥ 0,6 sn.
    // Çıplak piston 4 sn elde yan tutulunca boş oluk .65–.80 ile kahverengi sanılıyor (14_35, 19–23. sn); YOLO da 9 sn arayla iki kez yanılınca
    // atlanan O-ring uyarısız onaylanmıştı (deneme wK5). Ölçüm: 207 gerçek takmada onay anına kadar 3+ (206'sında 4+) emin bakış, o yanlışta 1.
    kahveEmin(t, from = 0) {
      const q = (this.ay || []).filter(z => t - z[0] <= 25 && z[0] >= from && z[1][3] >= .85);
      return q.length >= 3 || (q.length === 2 && this.sureT(q) >= .6);
    }
    // Hızlı operatör (24.12 11_45 kaydı): kahverengi 1–1,5 sn'de takılıyor, 1,2 sn görülme şartı onu "atlandı" sayıyordu. Dış teflona geçilince geriye
    // bakılır: teflonun ilk bakışından önceki 6 sn'de çok net (≥ .85) en az 3 bakış, toplam ≥ 0,4 sn. Ölçüm: kahverengi atlanan 56 denemede çok net
    // bakış hep 0 ya da 1; takılan kayıtlarda 3–11.
    kahveHizli(t, from = 0) {
      const A = this.ay || [], D = A.filter(z => t - z[0] <= 8 && z[0] >= from && z[1][4] >= .8), d = D.length ? D[0][0] : t;
      const K = A.filter(z => z[0] >= Math.max(from, d - 6) && z[0] < d && z[1][3] >= .6), net = K.filter(z => z[1][3] >= .85);
      return net.length >= 3 && net[net.length - 1][0] - net[0][0] >= .25 && K.length * this.ara >= .4
        && (this.ham?.kahve || []).some(z => z[0] >= K[0][0] - .5 && z[0] <= d + .3 && z[1] >= .5);
    }
    // Kahverengi pistona oturuyor mu: O-ring kutusu pistonla en az 0,25 sn örtüşmeli. Tek bakış yetince O-ring pistonun yanında tutulurken 1,1 sn erken
    // onaylanıyordu (deneme 205, 52,1. sn; örtüşme .62). Örtüşme ≥ .8 ise tek bakış yeter: ayırıcı kahverengiden eminken yalnız oturma anında (≤ 0,3 sn önce) görülüyor.
    oturdu(t) { return this.hamSay(t, 'kahve', .5, .8, 1.5) >= 1 || this.sn(Math.max(this.hamSay(t, 'kahve', .5, .55, 2.5), this.hamSay(t, 'kahve', .3, .85, 2.5))) >= .25; }
    // Bir önceki parçanın 3. net bakışı ya da onayı (hangisi önceyse); önceki parça hiç görülmediyse 0.
    sonra(i) {
      const bas = !this.distan ? 0 : i < 3 ? this.disAt ?? Infinity : this.disBas;
      if (i < 2) return bas;
      const z = (this.ay || []).filter(z => z[0] >= bas && this.vek(z, i - 1)[i - 1] >= .6)[2], q = Math.min(z ? z[0] : Infinity, [this.ibDone ? this.ibAt : undefined, this.inFirst, this.obDone ? this.obAt : undefined][i - 2] ?? Infinity);
      return q === Infinity ? bas : q;
    }
    // ---- Dıştan başlama (kullanıcı 24.12.2026): 3-4-1-2 sırası da kabul edilir ----
    // Yalnız çevrimde takılan İLK parça kahverengi O-ring ise açılır (distan). Siyah ya da iç teflon görülmüşse eski sıra ve uyarılar geçerlidir.
    // 251 tam montaj oynatmasında siyah takılırken kahverengi, kahverengi takılırken siyah sanılan hiç olmadı.
    //  - Kahverengi: normal sıradaki görme kuralı (kahveGor). Hızlı takılıp dış teflona geçildiyse geriye bakılır (birikti).
    //  - Dış teflon takılmadan (disAt) siyah ya da iç teflon görülürse uyarı; dış teflondan önceki siyah bakışları sayılmaz.
    //  - Siyah görülmeden iç teflon görülürse uyarı. Piston siyah ya da iç teflon eksikken aparata konursa sequence.js uyarır.
    kahveGor(t) {
      if (!this.kahveEmin(t)) return false;
      const oturdu = this.oturdu(t);
      return (this.ayGor(t, 3, 4, 1.2, .8) && this.hamSay(t, 'kahve', .55, .6, 3) >= 2) || (this.ayGor(t, 3, 6, 2.2, .85) && oturdu)
        || (this.ayGor(t, 3, 5, 2.3, .6) && oturdu && this.hamSay(t, 'kahve', .75, .35, 4) >= 3) || this.ayGor(t, 3, 9, 4.5, .85);
    }
    distanAc(t) {
      if (!this.ayVar || this.distan || this.ibDone || this.inDone || this.obDone || this.icIlk || this.birikti(t, 1) || this.birikti(t, 2)) return;
      const dis = this.ayGor(t, 4, 3, .7, .8) && this.hamSay(t, 'dis', .5, .6, 3) >= 1;
      if (this.kahveGor(t) || (dis && !this.uyardi?.s && (this.birikti(t, 3) || this.kahveHizli(t)))) { this.distan = this.obDone = this.obY = true; this.obAt = t; this.disBas = this.kahveGor(t) ? t : (this.ay || []).filter(z => z[1][3] >= .6)[2][0]; if (this.yo) this.yo.siyah.length = 0; }
    }
    // Dış teflonun takıldığı an: 3. net bakış ya da onay. Siyah O-ring ancak bundan sonraki bakışlarla sayılır.
    disBak(t) {
      if (this.disAt !== undefined) return;
      const q = this.birikti(t, 4, this.disBas) ? this.ay.filter(z => z[0] >= this.disBas && z[1][4] >= .6)[2][0] : this.outAt;
      if (q === undefined) return;
      this.disAt = q; if (this.yo) this.yo.siyah = this.yo.siyah.filter(z => z > q);
    }
    atlandiDis(t) {
      const o = {}, u = this.uyardi ??= {}, kondu = this.kondu;
      const ic = this.ayGor(t, 2, 4, 1.2, .8) && this.hamSay(t, 'ic', .6, .8, 3) >= 1;
      this.disBak(t);
      if (this.disAt === undefined) {
        if (this.ayGor(t, 1, 4, 1.2, .8) && this.hamSay(t, 'siyah', .6, .6, 3) >= 1) o.atla_inner_black = 1;
        if (ic) o.atla_inner_green = 1;
        // Uyarıdan sonra dış teflon yeniden, uyarıdan sonraki bakışlarla aranır.
        if (o.atla_inner_black || o.atla_inner_green) this.disBas = t;
        return o;
      }
      if (!this.ibDone && !u.s && (kondu || ic) && this.birikti(t, 1)) { this.ibDone = this.ibY = true; this.ibAt = t; }
      if (!this.ibDone && ic) { o.atla_inner_green = 1; u.s = 1; }
      if (this.ibDone && !this.inDone && kondu && this.birikti(t, 2)) { this.inDone = this.inY = true; this.inAt = t; this.inFirst = t; }
      if ((kondu || this.ibDone) && this.birikti(t, 4, this.disBas)) o.kesin_outer_green = o.bitti_outer_green = 1;
      return o;
    }
    atlandi(t) {
      if (this.distan) return this.atlandiDis(t);
      const o = this.sirasiz(t);
      // Sonraki parça takılıyor ya da piston aparata kondu ama bekleyen parça onaylanmadı: önce geriye bakılır. Parça gerçekten görülmüşse
      // uyarı değil onay verilir (14_34 canlı hızda kahverengi, 14_35 yavaş bilgisayarda siyah O-ring takıldığı hâlde kaçıyordu).
      const v = k => o['atla_' + k], kondu = this.kondu || (this.pistonFrom != null && t - this.pistonFrom >= .4);
      if (!this.ayVar || !(kondu || v('inner_green') || v('outer_black') || v('outer_green'))) return o;
      const u = this.uyardi ??= {};
      if (!this.ibDone && !u.s && this.birikti(t, 1)) { this.ibDone = this.ibY = true; this.ibAt = t; delete o.atla_inner_green; }
      if (this.ibDone && !this.inDone && !u.i && (kondu || v('outer_black') || v('outer_green')) && this.birikti(t, 2)) { this.inDone = this.inY = true; this.inAt = t; this.inFirst = t; delete o.atla_outer_black; }
      if (this.inDone && !this.obDone && !u.k && (kondu || v('outer_green')) && (this.birikti(t, 3) || this.kahveHizli(t, this.sonra(3)))) { this.obDone = this.obY = true; this.obAt = t; delete o.atla_outer_green; }
      // Dış teflon: piston aparata kondu, teflon onaylanmadı ama kahverengiden sonra net görülmüştü (22.12 14_12: piston 3 bakış sonra kadrajdan çıktı).
      // Ölçüm: atlandığında teflon modeli onu 0 kez, takıldığında 3-14 kez gördü.
      if (this.obDone && kondu && this.birikti(t, 4, this.obAt)) o.kesin_outer_green = o.bitti_outer_green = 1;
      // Siyah takılmadan iç teflon görüldüyse 3-4-1-2 sırası kapanır; ilk parça kahverengi görünüyorsa uyarı yerine distanAc() karar verir.
      if (v('inner_green')) this.icIlk = true; else if (!this.ibDone && !this.inDone && !this.icIlk && !this.birikti(t, 2)) delete o.atla_outer_black;
      // Uyarı bir kez çaldıysa o parça artık yalnız yeniden, kesintisiz görülünce onaylanır (yanlış takılan teflon sökülürken O-ring sanılabiliyor).
      if (v('inner_green') || v('outer_black') || v('outer_green')) u[!this.ibDone ? 's' : !this.inDone ? 'i' : 'k'] = 1;
      // Uyarı yazısı için: sırası gelmeden takıldığı görülen parçalar "atlanan" sayılmaz (13_24: kahverengi takılmıştı, yalnız siyah atlanmıştı).
      for (const [i, k] of [[2, 'inner_green'], [3, 'outer_black']]) if (this.birikti(t, i)) o['gor_' + k] = 1;
      return o;
    }
    sirasiz(t) {
      const o = {}; if (!this.ayVar) return o;
      if (!this.ibDone && this.ayGor(t, 2, 4, 1.2, .8) && this.hamSay(t, 'ic', .6, .8, 3) >= 1) o.atla_inner_green = 1;
      if (!this.obDone && this.ayGor(t, 4, 4, 1.2, .8) && this.hamSay(t, 'dis', .6, .6, 3) >= 1) o.atla_outer_green = 1;
      if (!this.inDone && this.ayGor(t, 3, 4, 1.2, .8) && this.hamSay(t, 'kahve', .6, .6, 3) >= 1) o.atla_outer_black = 1;
      return o;
    }
    // Şifreyle elle onaylanan adım burada da yapılmış sayılır; yoksa sonraki parça hiç aranmıyordu (23.12.2026).
    onay(k, t) {
      const n = ['inner_black', 'inner_green', 'outer_black', 'outer_green'].indexOf(k); if (n < 0) return;
      if (this.distan && n === 3) { this.disAt = t; this.ay = []; this.ham = null; return; }
      if (!this.ibDone) { this.ibDone = true; this.ibAt = t; }
      if (n >= 1 && !this.inDone) { this.inDone = true; this.inFirst ??= t; }
      if (n >= 2 && !this.obDone) { this.obDone = true; this.obAt = t; }
      this.ay = []; this.ham = null;
    }
    yoloSaw(k, span) { const q = this.yo?.[k]; return !!q && q.length >= 3 && q[q.length - 1] - q[0] >= span; }
    // Teflon: art arda 3 bakış ya da son 5 bakışın 4'ü (2,5 sn içinde) teflonu piston üzerinde görmeli, en az ikisi ≥ 0,75.
    // (4/4 ya da 5/6 istenince 14_36'da sınav modeliyle onay 27,9 sn'ye kaldı.) (Dağınık 3 bakış
    // yetiyordu; 14_35'te boş pistonun deliğinden görünen mavi tezgâh 10,8 sn'de onaylandı — kullanıcı 22.12.2026.)
    tefSaw(k) {
      // Bakış sıklığından bağımsız olsun diye her kural hem bakış sayısı hem süre ister: en az n bakış ve en az sn saniye süren son bölüm.
      const h = this.tefBak?.[k] || [], son = (n, sn) => { for (let i = h.length - n; i >= 0; i--) if (h[h.length - 1][0] - h[i][0] >= sn) return h.slice(i); return []; };
      const a = son(3, .4), b = son(5, .9), net = q => q.filter(z => z[1] >= .75).length >= 2;
      // İç teflon için ek yol: son 7 bakışın 5'i görmüş, ortalama ≥ 0,6 ve biri ≥ 0,7 (14_33'ü görmemiş modelle değerler 0,61–0,75'te kaldı, onay
      // 30,8 sn'ye gecikti). 5 videoda, 6 model sürümüyle hesaplandı: onayı öne çekmiyor.
      // Dağınık görülme: 6 sn içinde 5 net bakış (ortalama ≥ 0,6, ikisi ≥ 0,7). 14_35'i görmemiş modelle teflon arada bir görünüp kayboluyor,
      // hiç onaylanmıyor ve çevrim kilitleniyordu. Bütün deneme kayıtlarında sınandı: hiçbir onayı takma anının önüne çekmiyor.
      if (k === 'ic' && h.length && h[h.length - 1][1]) {
        const w = h.filter(z => z[1] && h[h.length - 1][0] - z[0] <= Math.max(6, 9 * ((this.yoG || 0) + .15))).map(z => z[1]);
        if (w.length >= 5 && w.length * this.ara >= 1.2 && w.reduce((p, q) => p + q, 0) / w.length >= .6 && w.filter(z => z >= .7).length >= 2) return true;
      }
      const c = k === 'ic' ? son(7, 1.4) : [], v = c.filter(z => z[1]).map(z => z[1]);
      if (v.length >= 5 && v.length >= .7 * c.length && c[c.length - 1][1] && c[c.length - 1][0] - c[0][0] <= Math.max(3.2, 7 * ((this.yoG || 0) + .15)) && v.reduce((p, q) => p + q, 0) / v.length >= .6 && Math.max(...v) >= .7) return true;
      return (a.length >= 3 && a.every(z => z[1]) && net(a)) || (b.length >= 5 && b[b.length - 1][1] > 0 && b[b.length - 1][0] - b[0][0] <= Math.max(2.5, 5 * ((this.yoG || 0) + .15)) && b.filter(z => z[1]).length >= .8 * b.length && net(b));
    }
    // Kahverengi O-ring: 3 bakış ≥ 0,55 ve en az biri ≥ 0,72; ya da 0,3 sn arayla 2 bakış ≥ 0,75. (Üçü de ≥ 0,7 isteniyordu; 14_36'da
    // O-ring yalnız 27–29. sn'de görünüyor, bir oynatmada onay 32,5 sn'ye kaldı — kullanıcı 22.12.2026: "geç onay verdi".)
    // Beş videoda takılmadan önceki en yüksek değer 0,69 (14_34 18,3 sn, çıplak piston).
    kahveSaw() {
      const n = this.yo?.kahve?.length ? (this.kahveNet || []).filter(z => z[0] >= this.yo.kahve[0]) : [], net = n.filter(z => z[1] >= .75);
      return (this.yoloSaw('kahve', .5) && n.some(z => z[1] >= .72)) || (net.length >= 2 && net[net.length - 1][0] - net[0][0] >= .3);
    }
    // ---- Teflonlar (21.12.2026, kullanıcı: "teflon kritik, eldiven yarın yeşil ya da siyah olabilir, gerekirse birden fazla kural") ----
    // Tam çözünürlüklü kesit (hi) üzerinde çalışır; 624 px karede ince teflon bandı kayboluyor. Kurallar (14_31 videosunda ölçüldü):
    //  1) Turkuaz piksel: B/R 1,28–1,8, G/R 1,1–1,45, doygunluk ≥ .15 (eldiven rengi kullanılmaz; yeşil eldivende B/R < 1,28).
    //  2) Sabit turkuaz sayılmaz: son 2 saniyenin ~1,5'inde aynı yerde olan (tepsi kenarı, tepside duran yedek teflonlar).
    //  3) Yay: bağlı turkuaz parçaya çember oturtulur; en az 50° yay, sapma ≤ %15 yarıçap, yarıçap piston ölçüsünde.
    //  4) Kalınlık: teflon kalın bant (≥ 7,5–8,5 px); çıplak pistonun delik pahı maviyi yansıtır ama ince çizgidir (6–6,6 px).
    //  5) İç teflon: alüminyum yayın dışında (delik kenarı). 14–15,6 sn'de bulundu, başka yerde yok.
    //  6) Aparat yuvası çevresi sayılmaz. 7) Süreklilik: 1,5 sn içinde en az 2 karede.
    // O-ring adımları (kullanıcı kararı 22.12.2026: "ilk takma hareketinde okey verilebilir"). Üstten kamerada O-ring
    // parça olarak ayırt edilemedi; operatörün eldeki pistonla çalıştığı süre ve sıra izlenir (hareketle doğrulama):
    //  - İç siyah O-ring: iç teflondan önce eldeki (hareket eden) piston toplam 3,5 sn işlenmeli (kullanıcı: 2 sn çok hızlı,
    //    operatör o sürede montaj yapamaz).
    //  - Dış kahverengi O-ring: iç teflon doğrulandıktan sonra piston bırakılıp (≥ 0,8 sn işlenmeden) yeniden
    //    alınmalı ve toplam 2,5 sn işlenmeli; bırakma görülmezse iç teflondan 8 sn sonra 5 sn işleme yeter.
    // Kanıt hands_* olarak verilir: yalnız hareket kanıtı sıra uyarısı doğurmaz.
    teflon(hi, t, srcW) {
      const r = this.teflonCore(hi, t, srcW), out = {inner_green: r.inner_green, outer_green: r.outer_green};
      if (this.inY) out.yolo_inner_green = 1; if (this.outY) out.yolo_outer_green = 1;
      const dt = Math.min(.3, Math.max(0, t - (this.orT ?? t))); this.orT = t;
      // İşleme yalnız çalışma yeri tanınınca (aparat yuvası bulundu) ve eldeki piston yeşil karede izlenirken sayılır (6. video:
      // kamera başka yerde, aparat yok, piston yalnız taşınıyordu; eski program 9 sn'de iç O-ring onayı veriyordu).
      const pm = this.pc && t - this.pc.t <= 1.5 ? this.movIn(this.pc.x, this.pc.y, this.pc.r, t) : null;
      // Montaj görüntünün orta bölgesinde yapılır (5 videoda piston x = %47–62); 6. videoda pistonlar sağ kenarda (x %86–92) taşınıp
      // istifleniyordu ve bazı turlarda yanlış iç O-ring onayı çıkıyordu. Kenardaki piston işleme süresine girmez.
      const handled = this.movAl !== null && this.movAl >= 4000, handledP = handled && t - (this.pcH ?? -9) <= 3 && !!this.pc && this.pc.x > .15 * srcW && this.pc.x < .8 * srcW;
      if (this.movAl === null) { this.orStart = null; return out; }
      // Öğrenme bittikten sonraki ilk 2 sn sayılmaz: çevrim başında piston ve yedek parçalar masaya bırakılıyor (14_33 1–4 sn).
      this.orStart ??= t; if (t - this.orStart < 2) return out;
      const yoloOn = this.yoT !== undefined && t - this.yoT <= 3 && t >= this.yoT - 1;
      // İç O-ring 4,5 sn işlemeyle: O-ring pistona biraz takılınca (3,5 sn erken bulundu: 14_31'de 7,8 sn, takma 7–10 sn; kullanıcı 22.12.2026).
      this.distanAc(t); if (this.distan) this.disBak(t);
      if (!this.ibDone && !this.inDone && !(this.distan && this.disAt === undefined)) { 
        if (handledP) this.hIn = (this.hIn || 0) + dt;
        const saw = this.ayVar ? (this.yoloSaw('siyah', 1.5) && this.sn(this.yo.siyah.length) >= .9 && this.ayBaskin(t, 1, 2, this.yo.siyah[0])) || (this.ayGor(t, 1, (this.yoG || 0) > .45 ? 4 : 5, 1.8, .8) && this.hamSay(t, 'siyah', .3, .5, 3) >= 2) || this.ayGor(t, 1, 6, 2.3, .88) || (!this.distan && this.siyahNet(t)) : this.yoloSaw('siyah', 1.5); // ayrıca hareket şartı yok: yavaş bilgisayarda görülen O-ringi engelliyordu
        // YOLO bakıyorsa yalnız hareketle onay 8 sn işlemeye gecikir; bakmıyorsa eski 4,5 sn.
        if (saw || (!this.ayVar && this.hIn >= (yoloOn ? 8 : 4.5))) { this.ibDone = true; this.ibAt = t; this.ibY = saw; }
      }
      // Dış kahverengi O-ring (22.12.2026, kullanıcı: "dış O-ringi çok hızlı onayladı" — 14_33'te 21,9 sn, takma 23–29 sn):
      // piston hep elde olduğu için süre saymak O-ringi görmüyordu. O-ring takılırken pistonun hareketi ~4 kat güçlenir
      // (hareketli alüminyum ≥ 25000; normal tutuşta 6000–15000). İç teflondan en az 3 sn sonra 1,5 sn güçlü takma hareketi → onay.
      // Ölçülen güçlü hareket: 14_31 23–25 sn, 14_33 22–24 sn, 14_34 18,5–20 sn, 14_36 24,5–26 sn.
      // Yedek: güçlü hareket hiç görülmezse iç teflondan 14 sn sonra ve 10 sn tutuşla.
      if (this.inFirst !== undefined && !this.obDone && t - this.inFirst >= 3) {
        if (this.movAl >= 25000) this.hOut = (this.hOut || 0) + dt;
        if (handled) this.hAll = (this.hAll || 0) + dt;
        // Onay takma bitince (kullanıcı 22.12.2026: "hep erken onay verdi"): güçlü hareket başladıktan 3 sn sonra (O-ring pistona biraz takılınca; elde alınca değil).
        if (this.hOut >= 1.5) this.obPend ??= t;
        // Sarkan O-ring onaylanmaz: halka pistonla örtüşmeli (asılıyken örtüşme .1-.5, oturunca .6-.98; 22 kayıt). 14_12 kaydında 0,6 sn erkendi.
        const oturdu = this.oturdu(t);
        const saw = this.ayVar ? this.kahveEmin(t) && ((this.kahveSaw() && this.ayBaskin(t, 3, 4, this.yo.kahve[0], .7)) || (this.ayGor(t, 3, 4, 1.2, .8) && this.hamSay(t, 'kahve', .55, .6, 3) >= 2) || (this.ayGor(t, 3, 6, 2.2, .85) && oturdu)
          || (this.ayGor(t, 3, 5, 2.3, .6) && oturdu && this.hamSay(t, 'kahve', .75, .35, 4) >= 3) || this.ayGor(t, 3, 9, 4.5, .85)) : this.kahveSaw();
        // YOLO bakıyorsa yalnız hareketle onay gecikir (3 → 8 sn; 14 → 20 sn); O-ring görülünce hemen onay.
        if (saw || (!this.ayVar && ((this.obPend !== undefined && t - this.obPend >= (yoloOn ? 8 : 3)) || (t - this.inFirst >= (yoloOn ? 20 : 14) && this.hAll >= 10)))) { this.obDone = true; this.obAt = t; this.obY = saw; }
      }
      // Dış teflon kanıtı geldiğinde dış O-ring henüz onaylanmadıysa ve iç teflondan sonra pistonla en az 4 sn çalışıldıysa
      // O-ring o sırada takılmış sayılır; teflon kanıtı bir kare sonraya kalır (14_35: takmada güçlü hareket yoktu, 29,7 sn'de
      // dış teflon sıra uyarısı veriyordu). Onay asla erken değil, en geç teflonla gelir.
      if (!this.ayVar && out.outer_green > 0 && this.inFirst !== undefined && !this.obDone && t - this.inFirst >= 6 && (this.hAll || 0) >= 4) { this.obDone = true; this.obAt = t; out.outer_green = 0; }
      // İç teflon görüldüğünde iç O-ring henüz onaylanmadıysa ve pistonla en az 2 sn çalışıldıysa O-ring o sırada takılmış sayılır
      // (gerçek program 14_31: O-ring kaçınca teflon sıra uyarısı veriyor, bütün çevrim düşüyordu).
      if (!this.ayVar && out.inner_green > 0 && !this.ibDone && (this.hIn || 0) >= 2) { this.ibDone = true; this.ibAt = t; out.inner_green = 0; }
      // Kanıt piston değişene kadar sürer (3 sn idi): bir oynatmada sıra kontrolü onu kaçırdı, iç siyah hiç onaylanmadı. hands_ kanıtı sıra
      // uyarısı doğurmaz, zaten onaylanmış adımı da etkilemez.
      Object.assign(out, this.atlandi(t));
      // Dış teflon kesin görüldü ve en az 1 sn'dir ona bakılmıyor: takma bitmiştir, 4 sn'lik "hâlâ görünüyor" beklemesi yapılmaz (24.12 11_46: onay 23. sn'ye
      // kalıyor, o sırada aparata konan piston ve dönüşler sayılmıyordu).
      if (this.obDone && (this.inDone || this.distan) && this.ayVar && this.tefKesin(t, 'dis') && !(this.ay || []).some(z => t - z[0] < 1 && z[1][4] >= .6)) out.kesin_outer_green = out.bitti_outer_green = 1;
      if (this.ibDone) { out.inner_black = .9; out.hands_inner_black = 1; if (this.ibY) out.yolo_inner_black = 1; }
      if (this.distan) out.distan = 1;
      if (this.obDone) { out.outer_black = .9; out.hands_outer_black = 1; if (this.obY) out.yolo_outer_black = 1; }
      return out;
    }
    teflonCore(hi, t, srcW) {
      // sc: piksel ölçeği kameranın kendi genişliğine göre (dijital yakınlaştırmada kesit yine 1:1 kamera pikseli); nat: koordinat dönüşümü.
      const cv = this.cv, nat = hi.nat, sc = (hi.cam || nat) / 1280 * (this.k || 1), w = hi.w, h = hi.h, d = hi.data;
      const cy = new cv.Mat(h, w, cv.CV_8UC1, new cv.Scalar(0)), al = new Uint8Array(w * h), cyRaw = new Uint8Array(w * h);
      // Hız (24.12.2026): bu bölüm her karede 150 ms sürüyor, saniyede 4 kareye düşürüp hızlı takılan parçaları kaçırtıyordu. OpenCV'nin .data
      // alanları her okunuşta yeniden kurulduğu için döngülerde bir kez alınır; genişletme satır ve sütun olarak ayrı yapılır. Sonuç aynıdır
      // (3 videoda 112 karede eskisiyle karşılaştırıldı), süre yaklaşık onda birdir.
      for (let j = 0, i = 0, n = w * h; j < n; j++, i += 4) {
        const R = d[i] + 1, G = d[i + 1] + 1, B = d[i + 2] + 1, top = R + G + B; if (top < 135) continue;
        const mx = R > G ? (R > B ? R : B) : G > B ? G : B, mn = R < G ? (R < B ? R : B) : G < B ? G : B, s = (mx - mn) / mx, v = top / 3;
        if (v >= 105 && s < .13 && B / R < 1.2) { al[j] = 1; continue; }
        if (s < .15 || v > 185) continue;
        const br = B / R, gr = G / R;
        if (br >= 1.28 && br <= 1.8 && gr >= 1.1 && gr <= 1.45 && v >= 45) cyRaw[j] = 1;
      }
      // Sabitlik haritası: saniyede bir anlık turkuaz (7x7 genişletilmiş) saklanır; son 4 anlığın 3'ünde aynı yerde
      // olan turkuaz sabittir (0,5 sn'lik öğrenme denendi: takılırken elde sabit tutulan iç teflonu da sabit saydı, 14_35/14_36'da
      // iç teflon kaçtı). Çevrim başında masaya yeni bırakılan teflonlara karşı aşağıdaki ön kanıt kuralı var.
      // Teflon adımı beklenmezken kesit gelmez; 2 sn'den eski anlıklarla (önceki çevrim) karar verilmez, öğrenme yeniden başlar.
      if (!this.snaps || this.snapW !== w || this.snapH !== h || t - this.snapAt > 2) { this.snaps = []; this.snapW = w; this.snapH = h; this.snapAt = -9; this.stat = null; this.aSnaps = []; this.aStat = null; }
      if (t - this.snapAt >= 1) {
        this.snapAt = t;
        // Dikdörtgen genişletme: ad adımla örneklenen dolu noktalar [-a, b] kadar büyütülür.
        const genis = (q, a, b, ad) => {
          const yat = new Uint8Array(w * h), o = new Uint8Array(w * h);
          for (let y = 0; y < h; y += ad) for (let x = 0, s0 = y * w, son = -1; x < w; x += ad) if (q[s0 + x]) { const e = Math.min(w - 1, x + b); for (let X = Math.max(son + 1, x - a, 0); X <= e; X++) yat[s0 + X] = 1; son = e; }
          for (let y = 0; y < h; y += ad) for (let Y = Math.max(0, y - a), e = Math.min(h - 1, y + b), s0 = y * w; Y <= e; Y++) { const s1 = Y * w; for (let x = 0; x < w; x++) if (yat[s0 + x]) o[s1 + x] = 1; }
          return o;
        };
        const r = Math.max(1, Math.round(3 * sc)), m = genis(cyRaw, r, r, 1);
        this.snaps.push(m); if (this.snaps.length > 4) this.snaps.shift();
        // Alüminyum anlıkları (O-ring hareket kuralı): masada duran pistonlar sabit, eldeki piston hareketli.
        const ra = Math.max(1, Math.round(4 * sc)), ma = genis(al, ra, ra + 1, 2);
        (this.aSnaps ||= []).push(ma); if (this.aSnaps.length > 4) this.aSnaps.shift();
        if (this.aSnaps.length >= 3) { const sa = new Uint8Array(w * h); for (let k = 0; k < sa.length; k++) { let c = 0; for (const q of this.aSnaps) c += q[k]; if (c >= 3) sa[k] = 1; } this.aStat = sa; }
        if (this.snaps.length >= 2) {
          const need = Math.min(3, this.snaps.length), st = new Uint8Array(w * h);
          for (let k = 0; k < st.length; k++) { let c = 0; for (const q of this.snaps) c += q[k]; if (c >= need) st[k] = 1; }
          this.stat = st;
        }
      }
      // Eldeki pistonun hareketli alüminyumu (1280 px ölçeğinde piksel). Isınma bitmeden null.
      // Aynı pikseller yeşil odak karesini de verir (kullanıcı 22.12.2026: "odak hep eldeki pistonda olsun"):
      // matta duran pistonlar ve tezgâhtaki parlak/kırmızı eşyalar sabit olduğu için sayılmaz; yalnız elde hareket eden piston.
      if (this.aStat) {
        // Eldeki pistonun hareketli alüminyum miktarı (O-ring hareket kuralı için).
        let A = 0; const sa = this.aStat;
        for (let j = 0; j < w * h; j++) if (al[j] && !sa[j]) A++;
        // Hareketli metal ızgarası (8 px hücre): yeşil karenin adayı dairenin içinde gerçekten hareket eden metal var mı diye bakılır.
        const cg = 8, mgw = Math.ceil(w / cg), mgh = Math.ceil(h / cg), mg = new Uint16Array(mgw * mgh);
        for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const j = y * w + x; if (al[j] && !sa[j]) mg[((y / cg) | 0) * mgw + ((x / cg) | 0)]++; }
        this.movGrid = {cg, gw: mgw, gh: mgh, g: mg, k: hi.nat / srcW, ox: hi.ox, oy: hi.oy, t};
        this.movAl = A / (sc * sc);
      } else this.movAl = null;
      const cyD = cy.data, stD = this.stat;
      for (let j = 0, n = w * h; j < n; j++) if (cyRaw[j] && !(stD && stD[j])) cyD[j] = 255;
      // Yeşil karedeki (eldeki) pistonun içi sabitlikten muaf: operatör pistonu birkaç sn sabit tutunca üstündeki teflon da
      // "sabit" sayılıp eleniyordu; hangi turda eleneceği kare zamanlamasına bağlıydı (gerçek program 14_36: aynı videoda bir
      // turda iç teflon 14,2 sn, ötekinde hiç). Masadaki/tepsideki yedek teflon bu pistonun içinde olmaz.
      // Yalnız montaj sürerken (iç O-ring onaylandıktan sonra): çevrim sonunda tepsiye konan bitmiş pistonun teflonları yeni çevrimde
      // sıra uyarısı veriyordu (14_31 90,4 sn).
      { const q = (this.ibDone || this.distan) && this.pc && t - this.pc.t <= 1 ? this.pc : null, k0 = nat / srcW;
        if (q && this.stat) { const X = q.x * k0 - hi.ox, Y = q.y * k0 - hi.oy, Rr = q.r * k0 * 1.35;
          for (let y = Math.max(0, Math.floor(Y - Rr)); y < Math.min(h, Math.ceil(Y + Rr)); y++) for (let x = Math.max(0, Math.floor(X - Rr)); x < Math.min(w, Math.ceil(X + Rr)); x++) {
            const j = y * w + x; if (cyRaw[j] && this.stat[j] && (x - X) ** 2 + (y - Y) ** 2 <= Rr * Rr) cyD[j] = 255; } } }
      const lab = new cv.Mat(), stt = new cv.Mat(), ce = new cv.Mat();
      let inner = false, outer = false, inP = false, outP = false, outE = false;
      // Yeşil karedeki (eldeki) pistonun bu kesitteki yeri: teflon tam bu pistonun üstündeyse hareket şartı aranmaz ve eşikler
      // biraz gevşer (gerçek program 14_35: iç teflon 18–20 sn her karede görülüyordu ama piston sabit tutulduğu için ve
      // eşik sınırında — n 437–564, doygunluk .31–.32 — onay hiç gelmedi). Masadaki/tepsideki yedek teflon bu pistonda olmaz.
      const pk = nat / srcW, pp = (this.ibDone || this.distan) && this.pc && t - this.pc.t <= 1 ? [this.pc.x * pk - hi.ox, this.pc.y * pk - hi.oy, this.pc.r * pk] : null;
      // Isınma: sabit turkuaz (tepsi kenarı) ancak 3 anlık görüntüden (3 sn) sonra bilinir; öncesinde karar verilmez
      // (14_31 ve 14_33: program açılınca 2–4 sn arasında tepsi kenarı dış teflon sayılıyordu).
      if (!this.stat || this.snaps.length < 3) { cy.delete(); lab.delete(); stt.delete(); ce.delete(); return {inner_green: 0, outer_green: 0}; }
      try {
        this.k3 ??= cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3)); cv.morphologyEx(cy, cy, cv.MORPH_CLOSE, this.k3);
        const n = cv.connectedComponentsWithStats(cy, lab, stt, ce, 8), pts = {};
        const amin = 30 * sc * sc, amax = 6000 * sc * sc;
        const labD = lab.data32S, alan = new Float64Array(n); for (let l = 0; l < n; l++) alan[l] = stt.intAt(l, cv.CC_STAT_AREA);
        for (let j = 0; j < w * h; j++) { const l = labD[j]; if (!l) continue; const a = alan[l]; if (a < Math.max(amin, 400 * sc * sc) || a > amax) continue; (pts[l] || (pts[l] = [])).push(j % w, (j / w) | 0); }
        const k = nat / srcW, fx = this.c ? [this.c.x * k - hi.ox, this.c.y * k - hi.oy, this.c.r * k] : null;
        for (const l in pts) {
          const p = pts[l], m = p.length / 2; let sx = 0, sy = 0;
          for (let q = 0; q < p.length; q += 2) { sx += p[q]; sy += p[q + 1]; }
          const mx = sx / m, my = sy / m; let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
          for (let q = 0; q < p.length; q += 2) { const u = p[q] - mx, v = p[q + 1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
          // Yan tutulan pistonda dış teflon (ajan incelemesi 14_34 28–33 sn: piston hep yan/eğik, teflon kenarda ince turkuaz
          // bant; daire uydurma tutmuyordu): dış O-ring onaylandıktan sonra, yeşil karedeki pistonun üstünde, piston çapı kadar
          // uzun ve ince (uzunluk/kalınlık ≥ 3,5) turkuaz bant. Takılı iç teflon dairedir (oran ~1), elde tutulan takılmamış
          // teflon pistonun dışındadır; ikisi de sayılmaz.
          if (false && pp && this.obDone && !outE) {
            const ea = (suu + svv) / 2 / m, eb = Math.sqrt(((suu - svv) / 2 / m) ** 2 + (suv / m) ** 2), L1 = Math.sqrt(12 * (ea + eb)), L2 = Math.sqrt(12 * Math.max(ea - eb, .01));
            if (m / (sc * sc) >= 500 && L1 >= pp[2] * 1.2 && L1 <= pp[2] * 2.6 && L1 / L2 >= 3.5 && Math.hypot(mx - pp[0], my - pp[1]) <= pp[2]) {
              let eb2 = 0, es = 0;
              for (let q = 0; q < p.length; q += 2) { const i = 4 * (p[q + 1] * w + p[q]), R0 = d[i] + 1, G0 = d[i + 1] + 1, B0 = d[i + 2] + 1, a0 = Math.max(R0, G0, B0); eb2 += B0 / R0; es += (a0 - Math.min(R0, G0, B0)) / a0; }
              // Renk sıkı: eğik tutulan pistonda takılı İÇ teflon da ince bant görünür ama soluktur (14_31 30,5–31,9 sn: 1,42–1,44 / .29–.30);
              // yan duran gerçek dış teflon belirgin (14_34 34,3 sn: 1,62 / .38).
              if (eb2 / m >= 1.5 && es / m >= .33) outE = {n: m / (sc * sc), x: mx, y: my};
              if (globalThis.__TDBG) (this.tdbg ||= []).push("E" + Math.round(m / (sc * sc)) + ":" + (eb2 / m).toFixed(2) + ":" + (es / m).toFixed(2) + ":" + (L1 / L2).toFixed(1));
            }
          }
          const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-6) continue;
          const b1 = .5 * (suuu + suvv), b2 = .5 * (svvv + svuu), uc = (b1 * svv - b2 * suv) / det, vc = (b2 * suu - b1 * suv) / det;
          const R = Math.sqrt(uc * uc + vc * vc + (suu + svv) / m), cx = uc + mx, cyy = vc + my;
          if (!(R >= 22 * sc && R <= 125 * sc)) continue;
          if (fx && Math.hypot(cx - fx[0], cyy - fx[1]) < fx[2] * 1.6) continue;
          let e2 = 0; const angs = new Uint8Array(36);
          for (let q = 0; q < p.length; q += 2) { const dx = p[q] - cx, dy = p[q + 1] - cyy; e2 += (Math.hypot(dx, dy) - R) ** 2; angs[Math.floor((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI) * 36) % 36] = 1; }
          const rms = Math.sqrt(e2 / m), span = angs.reduce((a, b) => a + b, 0) * 10;
          if (rms > Math.max(3 * sc, .15 * R) || span < 50) continue;
          const th = m / (span / 360 * 2 * Math.PI * R) / sc;
          // Alüminyum yayın iç/dış yanında: yakın (3–12 px) ve uzak (3–35 px, iki yandan biri).
          let inA = 0, outA = 0, farA = 0, tot = 0;
          for (let q = 0; q < p.length; q += 4) {
            const dx = p[q] - cx, dy = p[q + 1] - cyy, r = Math.hypot(dx, dy), ux = dx / r, uy = dy / r;
            let far = 0;
            for (const s of [1, -1]) {
              let hit = 0;
              for (let z = 3 * sc; z <= 35 * sc; z += 1) { const X = Math.round(cx + ux * (r + s * z)), Y = Math.round(cyy + uy * (r + s * z)); if (X >= 0 && Y >= 0 && X < w && Y < h && al[Y * w + X]) { if (z <= 12 * sc) hit = 1; far = 1; break; } }
              if (s > 0) outA += hit; else inA += hit;
            }
            farA += far; tot++;
          }
          // Renk gücü: gerçek iç teflon B/R 1,50–1,56, doygunluk .33–.35; çıplak delik pahının yansıması 1,35–1,39 / .26–.28
          // (14_31 6,5–10,5 sn). 14_33'te iç teflon eldivenle yarı kapalı (n 520–640), kalınlık ayırmıyordu.
          let sbr = 0, ss = 0;
          for (let q = 0; q < p.length; q += 2) { const i = 4 * (p[q + 1] * w + p[q]), R0 = d[i] + 1, G0 = d[i + 1] + 1, B0 = d[i + 2] + 1, a0 = Math.max(R0, G0, B0); sbr += B0 / R0; ss += (a0 - Math.min(R0, G0, B0)) / a0; }
          const o = outA / tot, ii = inA / tot, fa = farA / tot, n0 = m / (sc * sc), br = sbr / m, sat = ss / m;
          if (globalThis.__TDBG) (this.tdbg ||= []).push([Math.round(n0), br.toFixed(2), sat.toFixed(2), o.toFixed(2), ii.toFixed(2), fa.toFixed(2), Math.round(R / sc)].join(":"));
          if (n0 >= 450 && br >= 1.45 && sat >= .31 && o >= .5 && o >= ii + .2 && R < 60 * sc) { if (!inner || n0 > inner.n) inner = {n: n0, x: cx, y: cyy}; }
          // Dış teflon pistonun üstündedir: yayın 35 px yakınında alüminyum (gerçek .57–1,0; matta duran yedek teflon
          // ve elde tutulan takılmamış teflon .11–.47).
          // Yakın alüminyum kuralı: takılı teflonun 3–12 px yanında (iç ya da dış) piston kenarı vardır, o+ii ≥ .34 (gerçek .37–1,3);
          // pistonun yanına masaya bırakılan teflonda yalnız uzak temas olur (14_34 21,7–22,9 sn: .26–.31).
          // Dış O-ring onaylandıktan sonra (sıra bağlamı) daha küçük görünen teflon da yeter (gerçek program 14_34 30,0 sn: n 1013). 850 değil: eğik tutulan pistonda takılı iç teflon 914–934 görünüp dış teflon sayıldı (14_31 31,3 sn).
          else if (n0 >= (this.obDone ? 1000 : 1100) && fa >= .55 && o + ii >= .34 && rms <= 10 * sc) { if (!outer || n0 > outer.n) outer = {n: n0, x: cx, y: cyy}; }
          if (pp) {
            const dc = Math.hypot(cx - pp[0], cyy - pp[1]);
            if (n0 >= 400 && br >= 1.45 && sat >= .31 && o >= .6 && ii <= .2 && R < 60 * sc && R <= pp[2] * .75 && dc <= pp[2] * .45) { if (!inP || n0 > inP.n) inP = {n: n0, x: cx, y: cyy}; }
            else if (n0 >= 800 && br >= 1.43 && sat >= .29 && fa >= .5 && o + ii >= .3 && rms <= 10 * sc && R >= pp[2] * .6 && R <= pp[2] * 1.5 && dc <= pp[2] * .6) { if (!outP || n0 > outP.n) outP = {n: n0, x: cx, y: cyy}; }
          }
        }
      } finally { cy.delete(); lab.delete(); stt.delete(); ce.delete(); }
      // Hareket kuralı: masada/tepside duran teflonun yay merkezi 1 sn içinde ≤ 7 px oynar (14_31 2,3–3,0 sn yedek teflonlar),
      // eldeki pistondaki teflonunki 11–24 px. Son 1 sn içinde en az 2 aday olmalı ve merkezleri 8 px'ten fazla dağılmalı.
      const moving = (arr, c, min) => { if (c) arr.push([t, c.x, c.y]); while (arr.length && t - arr[0][0] > 1) arr.shift(); if (!c || arr.length < min) return false; const xs = arr.map(a => a[1]), ys = arr.map(a => a[2]); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) > 8 * sc; };
      this.inC ??= []; this.outC ??= [];
      // Teflonlar eldivenle yarı kapalı ve seyrek görünür (14_33 iç: 15,2 ve 15,4 sn; 14_34 dış: 29,6 ve 29,9 sn): 2 aday yeter.
      // İç O-ring onaylandıktan sonra (sıra bağlamı) iç teflon için hareket şartı aranmaz (gerçek program 14_36: 12,7–14,8 sn dört
      // net aday, piston sabit tutulduğu için kaçıyordu). Yan pistondaki bant kuralı (outE) kapalı: elde tutulan takılmamış dış teflonu
      // takılı sandı (14_31 31,8 sn, gerçek takma 37 sn).
      const inStrict = !!inner; inner = moving(this.inC, inner, 2) || !!inP || (this.ibDone && !this.inDone && inStrict); outer = moving(this.outC, outer, 2) || !!outP;
      const keep = (arr, hit) => { if (hit) arr.push(t); while (arr.length && t - arr[0] > 1.5) arr.shift(); return arr.length >= 2 && hit; };
      this.inHits ??= []; this.outHits ??= [];
      // Sıra bağlamı: iç teflon İLK doğrulandıktan sonraki 5 sn dış teflon sayılmaz (arada dış O-ring takılıyor; 14_31'de 15,8 sn'de
      // iç teflon takılırken eğik piston dış teflon gibi görünüyordu).
      // Kahverengi O-ring YOLO ile görülüp onaylandıktan sonraki 3,5 sn dış teflon sayılmaz (gerçek program 14_31: 31,4 sn'de eğik
      // tutulan pistondaki takılı İÇ teflon dış teflon sanıldı; teflon ele ancak 36. sn'de alınıyor). Videolarda bu ara 5–8 sn.
      // Çevrimin ilk saniyelerinde (öğrenme + 2 sn) teflon sayılmaz: parçalar masaya konuyor (6. video 3,6 sn: yanlış iç teflon uyarısı).
      if (!this.ibDone && !(this.orStart != null && t - this.orStart >= 2)) { inner = outer = false; }
      const erken = this.obY && t - this.obAt < 3.5;
      const I = keep(this.inHits, inner), O = keep(this.outHits, outer && !inner && !erken && t - (this.inFirst ?? -9) >= 5);
      // (Son iç isabet değil ilk doğrulama: takılı iç teflon dış O-ring takılırken de görünür, 14_34 21–24 sn; dış teflon 28–30 sn.)
      // YOLO çalışıyorsa sırası gelen teflonu renk değil YOLO onaylar; renk yalnız gecikmeli yedektir. Ayırıcı da varsa renk hiç onaylatmaz (25.12.2026):
      // yaklaşık 900 teflon onayının hiçbirinde gerekmedi, verdiği iki onay yanlıştı (piston elde konuşurken iç teflon dış teflon sayıldı, deneme 204).
      let yI = I, yO = O, yolI = false, yolO = false;
      if (this.yoEver) {
        const taze = k => { const q = this.yo?.[k]; return !!q && q.length && t - q[q.length - 1] <= 1 + (this.yoG || 0); };
        if (this.ibDone && !this.inDone) { if (I) this.renkI ??= t; yolI = this.tefAy(t, 'ic', this.tefSaw('ic') && taze('ic')); yI = yolI || (I && !this.ayVar && t - this.renkI >= 8); }
        // Sırası gelmeden renkle görülen teflon da hemen sayılmaz: uzak ve eğik kamerada 20. sn'de çıplak piston dış teflon sanılıp sıra uyarısı ve
        // erken kahverengi onayı veriyordu (14_35). 6 sn sürerse sayılır.
        if (!this.obDone) { if (O) this.renkOn ??= t; yO = O && t - this.renkOn >= 6; }
        if (!this.ibDone) { if (I) this.renkIn ??= t; yI = I && t - this.renkIn >= 4; }
        if (this.ayVar) { if (!this.ibDone) yI = false; if (!this.obDone) yO = false; } // sırasız parça kanıtını atlandi() verir, renk değil
        if (this.obDone && (this.inDone || this.distan)) { if (O) this.renkO ??= t; yolO = this.tefAy(t, 'dis', this.tefSaw('dis') && taze('dis')); yO = yolO || (O && !this.ayVar && t - this.renkO >= 6); }
      }
      if (inner) this.inLast = t;
      // Ön kanıt kuralı: çevrimde iç teflon henüz doğrulanmadıysa dış teflon için daha güçlü kanıt istenir (2,5 sn içinde
      // 1,2 sn'ye yayılmış ≥ 5 isabet). Çevrim başında masaya bırakılan teflonlar (14_33 4,2 sn) kısa sürer; gerçek sıra
      // hatası (iç teflonsuz dış teflon takma) bastırarak 2–3 sn sürdüğü için yine yakalanır.
      this.outLong ??= []; if (yO) this.outLong.push(t); while (this.outLong.length && t - this.outLong[0] > 2.5) this.outLong.shift();
      const strong = this.outLong.length >= 5 && t - this.outLong[0] >= 1.2;
      if (yI) { this.inAt = t; this.inDone = true; this.inFirst ??= t; if (yolI) this.inY = true; } if (yO && (this.inDone || this.distan || strong)) { this.outAt = t; if (yolO) this.outY = true; }
      // Dış teflon kanıtı 0,8 sn tutulur: sıra kontrolü dış teflon için 0,5 sn'ye yayılmış 3 kare ister (14_34'te dış teflon
      // yalnız 29,6–30,3 sn görünüyor, piston yan duruyor).
      return {inner_green: t - (this.inAt ?? -9) < (this.inY ? .8 : .35) ? .9 : 0, outer_green: t - (this.outAt ?? -9) < .8 ? .9 : 0};
    }
    // Yeni piston (çevrim kendiliğinden yeniden başladı): aparat bilgisi ve yuva konumu kalır, teflon kanıtı sıfırlanır.
    // Ek aparat göstergesi de kapanır (önceki pistonun takılı ek aparatı yeni çevrimde sıra uyarısı vermesin); capDone kalır,
    // aparat boşalınca (APARAT ≥ 1 sn) sıfırlanır.
    next() { this.distan = this.icIlk = this.kondu = false; this.adayFrom = null; this.disAt = this.disBas = undefined; this.tefNet = null; this.tBak = []; this.capCyc = this.dondu = false; this.ay = []; this.ham = null; this.uyardi = null; this.yeniT = null; this.yerSon = null; this.kacti = 0; this.pcGec = []; this.yo = null; this.tefBak = null; this.kahveNet = []; this.yoT = undefined; this.ibY = this.obY = this.inY = this.outY = false; this.renkI = this.renkO = this.renkOn = this.renkIn = undefined; this.orStart = null; this.ibDone = this.obDone = this.gapSeen = false; this.hIn = this.hOut = this.hAll = this.gap = 0; this.obPend = undefined; this.capOn = false; this.capFrom = null; this.inHits = []; this.outHits = []; this.inC = []; this.outC = []; this.inAt = this.outAt = this.inLast = this.inFirst = undefined; this.outLong = []; this.inDone = false; this.pc = null; this.far = null; this.cMem = []; }
    // ---- Yeşil odak karesi: eldeki piston ŞEKLİYLE bulunur (kullanıcı 22.12.2026: "renklerle değil şekillere odaklan;
    // masa düz zemin, piston yuvarlak") ----
    // 1) Daire: Hough çemberi, yarıçap aparat yuvasının 0,75–1,35 katı (kamera yaklaşsa/uzaklaşsa ölçek kendiliğinden).
    // 2) Piston mu: çemberin %78'indeki halka parlak metal (≥ %50 noktası açık gri) VE ortası koyu delik (halkadan ≥ 30 koyu).
    //    Düz masa, kol, eldiven bu iki koşulu birlikte sağlamaz.
    // 3) Hareketli mi: dairenin içinde hareket eden metal olmalı (yakın takipte ≥ %8, ilk bulma/uzak geçişte ≥ %15) VE son 10 sn'de
    //    aynı yerde (0,4 yarıçap) karelerin %20'sinden fazlasında görülen daire sabittir — matta duran
    //    öbür pistonlar, mavi tepsinin yuvarlağı, tutucular. Sabitler sayılmaz; aparat yuvasının kendisi de sayılmaz.
    // 4) Takip: kare mevcut yerine yakın (3 yarıçap) adaya gider; uzak bir adaya ancak 1 sn içinde iki kez görülünce geçer.
    //    Piston yan tutulup daire görünmezse kare son yerinde bekler. Piston aparata girince kare aparattaki pistona geçer.
    // Daire içindeki hareketli metal oranı (0–1); hareket haritası yoksa null.
    movIn(x, y, r, t) {
      const M = this.movGrid; if (!M || t - M.t > .5) return null;
      const X = x * M.k - M.ox, Y = y * M.k - M.oy, R = r * M.k * .95;
      let s = 0, n = 0;
      for (let gy = Math.max(0, ((Y - R) / M.cg) | 0); gy <= Math.min(M.gh - 1, ((Y + R) / M.cg) | 0); gy++)
        for (let gx = Math.max(0, ((X - R) / M.cg) | 0); gx <= Math.min(M.gw - 1, ((X + R) / M.cg) | 0); gx++)
          if (Math.hypot((gx + .5) * M.cg - X, (gy + .5) * M.cg - Y) <= R) { s += M.g[gy * M.gw + gx]; n++; }
      return n ? s / (n * M.cg * M.cg / 4) : 0;
    }
    // 5) Daire görünmediğinde (piston yan tutuluyor, eldiven kapatıyor) kare pistonun GÖRÜNÜŞÜYLE izlenir (ajan incelemesi
    //    22.12.2026, 14_31: piston eldeyken 21–22, 27–28, 34–38, 47–55 sn kare yoktu). Görünüş yalnız daire doğrulanınca alınır
    //    (eldivene kaymasın); arama yalnız son yerin çevresinde; tepsideki/matta duran pistonun yeri (sabitlik hafızası) kabul
    //    edilmez; benzerlik düşükse kare gizlenir. Son daire doğrulamasından 8 sn sonra izleme bırakılır.
    keepTpl(g) {
      const q = this.pc, h = Math.max(6, Math.round(q.r * .5)), x = Math.round(q.x / 2) - h, y = Math.round(q.y / 2) - h;
      if (x < 0 || y < 0 || x + 2 * h > g.cols || y + 2 * h > g.rows) return;
      this.trkAt = null; this.tpl?.delete(); this.tpl = g.roi(new this.cv.Rect(x, y, 2 * h, 2 * h)).clone(); this.tplT = this.pc.t;
    }
    track(g, t, R) { this.trackTpl(g, t, R); }
    // 6) Piston yan/eğik tutulunca (daire de görünüş de tutmaz) kare, son yerin çevresindeki HAREKETLİ METAL kümesinin
    //    merkezine gider (ajan denetimi tur 2: kare piston yan dururken toplam ~55 sn kayboluyordu, hızlı harekette eski yerde
    //    kalıyordu). Eldiven metal değildir; duran pistonlar/tepsi sabitlik haritasında olduğu için sayılmaz. Arama yalnız son
    //    yerin 2,5 yarıçap çevresinde; küme pistonun en az %30'u kadar değilse kare tazelenmez.
    blob(t, R) {
      const q = this.pc, M = this.movGrid; if (!q || !M || t - M.t > .5 || t - q.t > 4) return false;
      const X = q.x * M.k - M.ox, Y = q.y * M.k - M.oy, Rk = R * M.k, W2 = 2.5 * Rk;
      let s = 0, sx = 0, sy = 0, n = 0;
      for (let gy = Math.max(0, ((Y - W2) / M.cg) | 0); gy <= Math.min(M.gh - 1, ((Y + W2) / M.cg) | 0); gy++)
        for (let gx = Math.max(0, ((X - W2) / M.cg) | 0); gx <= Math.min(M.gw - 1, ((X + W2) / M.cg) | 0); gx++) {
          const v = M.g[gy * M.gw + gx]; if (v < 5) continue;
          const cx = (gx + .5) * M.cg, cy = (gy + .5) * M.cg; if (Math.hypot(cx - X, cy - Y) > W2) continue;
          s += v; sx += v * cx; sy += v * cy; n++;
        }
      // Hücre başına en çok 16 örnek; pistonun alanı π·Rk² piksel ≈ π·Rk²/4 örnek.
      if (s < .3 * Math.PI * Rk * Rk / 4 || n < 3) return false;
      const nx = (sx / s + M.ox) / M.k, ny = (sy / s + M.oy) / M.k;
      if (this.c && Math.hypot(nx - this.c.x, ny - this.c.y) < 1.2 * R) return false;
      this.pc = {x: q.x + (nx - q.x) * .7, y: q.y + (ny - q.y) * .7, r: q.r, t, mvb: true};
      return true;
    }
    trackTpl(g, t, R) {
      const q = this.pc, T = this.tpl; if (!q || !T || t - this.tplT > 5) return false;
      const cv = this.cv, s = Math.round(R * .9), x0 = Math.max(0, Math.round(q.x / 2) - T.cols / 2 - s), y0 = Math.max(0, Math.round(q.y / 2) - T.rows / 2 - s);
      const x1 = Math.min(g.cols, Math.round(q.x / 2) + T.cols / 2 + s), y1 = Math.min(g.rows, Math.round(q.y / 2) + T.rows / 2 + s);
      if (x1 - x0 <= T.cols || y1 - y0 <= T.rows) return false;
      const res = new cv.Mat();
      try {
        cv.matchTemplate(g.roi(new cv.Rect(x0, y0, x1 - x0, y1 - y0)), T, res, cv.TM_CCOEFF_NORMED);
        const m = cv.minMaxLoc(res); if (m.maxVal < .65) return false;
        const nx = (x0 + m.maxLoc.x + T.cols / 2) * 2, ny = (y0 + m.maxLoc.y + T.rows / 2) * 2;
        const mem = this.cMem || []; let k = 0; for (const e of mem) if (e.list.some(c => Math.hypot(c.x - nx, c.y - ny) < .4 * R)) k++;
        if (mem.length >= 10 && k / mem.length > .2) return false;
        if (this.c && Math.hypot(nx - this.c.x, ny - this.c.y) < 1.2 * R) return false;
        // Duran bir şekle (masaya bırakılmış piston) izleme takılı kalmaz: içinde 1,5 sn hareket yoksa kare tazelenmez (6. video).
        // (Konum ölçüsü: hareketli metal ölçüsü, el beyaz tutucunun/tezgâhın üstünden geçerken yanılıyordu — ajan denetimi tur 4.)
        if (this.trkAt && Math.hypot(nx - this.trkAt[0], ny - this.trkAt[1]) < .15 * R) { if (t - this.trkAt[2] > 1) return false; } else this.trkAt = [nx, ny, t];
        this.pc = {x: nx, y: ny, r: q.r, t, trk: true}; return true;
      } finally { res.delete(); }
    }
    pistonFind(src, t) {
      // Hız: saniyede en çok 5 kez, yarı boyutlu görüntüde aranır (tam boyutta 10 Hz program yavaşlıyordu).
      if (t - (this.pfAt ?? -9) < .19) return; this.pfAt = t;
      const cv = this.cv, W = src.cols, H = src.rows, d = src.data, R = this.c ? this.c.r : 36 * W / 640;
      let g, c;
      try {
        g = new cv.Mat(); c = new cv.Mat();
        cv.cvtColor(src, g, cv.COLOR_RGBA2GRAY); cv.GaussianBlur(g, g, new cv.Size(5, 5), 1.5);
        cv.pyrDown(g, g); cv.HoughCircles(g, c, cv.HOUGH_GRADIENT, 1, R / 2, 80, 20, Math.round(R * .375), Math.round(R * .675));
        const px = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return null; const i = 4 * (y * W + x), r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b); return {v: (r + gg + b) / 3, s: mx ? (mx - Math.min(r, gg, b)) / mx : 0}; };
        const found = [];
        for (let i = 0; i < Math.min(c.cols, 12); i++) {
          const x = c.data32F[3 * i] * 2, y = c.data32F[3 * i + 1] * 2, r = c.data32F[3 * i + 2] * 2;
          if (this.c && Math.hypot(x - this.c.x, y - this.c.y) < 1.2 * R) continue;
          // YOLO'nun masada kıpırdamadan durduğunu gördüğü piston yeşil kareye aday olmaz (14_36 16,7 sn: kare yedeğe atladı; kullanıcı:
          // "masada bulunan diğer pistonlara odaklanmasın, 1 operasyonda en az 3 piston yapıyoruz").
          if (this.yedek && t - this.yedek.t < 15 && this.yedek.l.some(q => Math.hypot(q[0] * W - x, q[1] * H - y) < .6 * R)) continue;
          let rv = 0, rn = 0, met = 0, hv = 0, hn = 0;
          for (let a = 0; a < 48; a++) { const q = px(x + Math.cos(a / 48 * 6.283) * r * .78, y + Math.sin(a / 48 * 6.283) * r * .78); if (q) { rv += q.v; rn++; if (q.v >= 105 && q.s < .18) met++; } }
          for (let a = 0; a <= 16; a++) { const q = a === 16 ? px(x, y) : px(x + Math.cos(a / 16 * 6.283) * r * .2, y + Math.sin(a / 16 * 6.283) * r * .2); if (q) { hv += q.v; hn++; } }
          if (rn < 36 || met / rn < .5 || rv / rn - hv / hn < 30) continue;
          found.push({x, y, r, mv: this.movIn(x, y, r, t)});
        }
        // Sabitlik hafızası.
        const mem = (this.cMem ||= []); mem.push({t, list: found}); while (mem.length && t - mem[0].t > 10) mem.shift();
        // Tepside/matta duran piston bazen her karede bulunamıyor, hafıza onu sabit sayamıyor (14_31 10. sn): bu yüzden dairenin
        // içinde gerçekten hareket eden metal de aranır (≥ %6).
        this.dbg = found.map(f => Math.round(f.x) + "," + Math.round(f.y) + ":" + (f.mv === null ? "-" : f.mv.toFixed(2))).join(" ");
        const moving = found.filter(f => f.mv !== null && f.mv >= .08).filter(f => { let k = 0; for (const e of mem) if (e.list.some(q => Math.hypot(q.x - f.x, q.y - f.y) < .4 * R)) k++; return mem.length >= 10 && k / mem.length <= .2; });
        const p = this.pc;
        if (!moving.length) { this.track(g, t, R); return; }
        let pick = null;
        if (p) { const nearL = moving.filter(f => Math.hypot(f.x - p.x, f.y - p.y) <= 3 * R).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); pick = nearL[0] || null; }
        if (pick) { this.pc = {x: p.x + (pick.x - p.x) * .6, y: p.y + (pick.y - p.y) * .6, r: pick.r, t}; this.far = null; this.pcH = t; this.keepTpl(g); return; }
        // Uzak bir yere (ya da ilk bulmada) yalnız güçlü hareketli daire (≥ %15) kabul edilir (14_31 3. ve 37. sn: el geçerken
        // tepsinin yuvarlağında %8–10 hareket görünüyordu).
        const strong = moving.filter(f => f.mv >= .15).sort((a, b) => b.mv - a.mv); if (!strong.length) { this.track(g, t, R); return; }
        const f = strong[0], j = this.far;
        if (!p) { this.pc = {x: f.x, y: f.y, r: f.r, t}; this.pcH = t; this.keepTpl(g); return; }
        if (j && t - j.t <= 1 && Math.hypot(f.x - j.x, f.y - j.y) < R) { this.pc = {x: f.x, y: f.y, r: f.r, t}; this.far = null; this.pcH = t; this.keepTpl(g); }
        else { this.far = {x: f.x, y: f.y, t}; this.track(g, t, R); }
      } finally { g?.delete(); c?.delete(); }
    }
    update(src, t, hi) {
      const out = {loaded: 0, cap: 0, cw: 0, ccw: 0};
      // Bitmiş piston aparattan çıkıp masaya konurken teflonları görünür; yeni çevrimde sırasız teflon sayılmasın diye
      // aparat boşaldıktan sonra 6 sn teflon kanıtı alınmaz (sabitlik haritası yine güncellenir).
      // Yeni çevrimin ilk 5 sn'sinde ve aparat boşaldıktan sonraki 6 sn'de onay verilmez (app.js de saymaz). Bu sürede toplanan görülmeler atılır,
      // yoksa hızlı operatörün taktığı O-ring o arada "onaylandı" sayılıp hiç bildirilmiyor, çevrim kilitleniyordu (hakem 23.12.2026).
      // Parça pistonda durduğu için süre bitince yeniden görülür. Süre başlamadan hemen önce verilen onay süre sonuna taşınır.
      if (this.yeniT === null) { this.yeniT = this.susT = t; this.quietUntil = Math.max(this.quietUntil ?? -9, t + 5); }
      if (t < (this.quietUntil ?? -9)) {
        // Hızlı operatör yeni pistona ilk O-ringi bu süre dolmadan takabiliyor (24.12: takma 1,5 sn). Biten pistonda O-ring takılıyor görünmez, teflon görünür:
        // yalnız net O-ring bakışları saklanır; süre bitince geriye bakışta (birikti, kahveHizli) kullanılır.
        // Yeni pistona O-ring takıldığı net görüldüyse (≥ .85 en az 3 bakış, ≥ 0,25 sn) eldeki artık yeni pistondur: sonraki teflon bakışları da saklanır ve
        // çevrim 5 sn'yi doldurunca bekleme biter. Yoksa art arda çalışan hızlı operatörün taktığı dış teflon hiç görülmüyordu (deneme u3, u4).
        // Ölçüm: biten pistonda 44 geçişte en çok 1 net O-ring bakışı var, yeni pistonda en az 5.
        const O = (this.ay || []).filter(z => z[0] >= this.susT - 2 && Math.max(z[1][1], z[1][3]) >= .85), son = O.length >= 3 && O[O.length - 1][0] - O[0][0] >= .25 ? O[2][0] : Infinity;
        this.ay = (this.ay || []).filter(z => z[1][1] >= .6 || z[1][3] >= .6 || z[0] > son); const H = this.ham, taze = q => (q || []).filter(z => z[0] > son); this.ham = H ? {siyah: H.siyah, kahve: H.kahve, ic: taze(H.ic), dis: taze(H.dis)} : null;
        if (son < Infinity && t >= this.yeniT + 5) this.quietUntil = t;
        this.yo = null; this.tefBak = null; this.kahveNet = []; this.inHits = []; this.outHits = []; this.outLong = []; this.renkI = this.renkO = this.renkOn = this.renkIn = undefined; this.obPend = undefined; this.hOut = 0;
        if (!this.ibDone) this.hIn = 0;
        for (const k of ['ibAt', 'obAt', 'inAt', 'outAt']) if (this[k] !== undefined && t - this[k] < .8) this[k] = t;
      }
      if (hi) { const tf = this.teflon(hi, t, src.cols); if (t >= (this.quietUntil ?? -9)) Object.assign(out, tf); }
      if (globalThis.__TDBG) { out.tdbg = (hi ? "H" + hi.w + (this.stat ? "S" + this.snaps.length : "-") : "noH") + " " + (this.tdbg || []).join(" "); this.tdbg = []; }
      if (!this.c || (t - this.lastCal > (this.cFrom === 'd' ? 1 : .5) && !(this.state === 'EL' && (this.cFrom === 'd' || this.loadedSeen)))) { if (t - this.lastCal > .3) { this.lastCal = t; this.calibrate(src, t); } }
      this.sW = src.cols; this.sH = src.rows; this.sT = t;
      if (!this.loadedSeen) this.pistonFind(src, t);
      if (this.pc && t - this.pc.t < .05) { (this.pcGec ??= []).push({t, x: this.pc.x, y: this.pc.y}); if (this.pcGec.length > 20) this.pcGec.shift(); }
      const pcBox = () => { const q = this.pc, r = q.r * 1.4; return [(q.x - r) / src.cols, (q.y - r) / src.rows, 2 * r / src.cols, 2 * r / src.rows]; };
      if (!this.c) { if (this.pc && t - this.pc.t <= 1.2) out.box = pcBox(); return out; }
      const {p, rf} = this.profile(src), st = this.classify(p, rf);
      if (st !== this.state) { this.state = st; this.since = t; }
      // Piston aparatta: 0,4 sn kesintisiz.
      if (st === 'PISTON') { this.pistonFrom ??= t; } else this.pistonFrom = null;
      // Ek aparat bu pistonda bir kez görüldüyse (capDone), ek aparat çıkarılınca yeniden görünen piston yeni yerleşme sayılmaz
      // (14_33 ve 14_35 videolarında çevrim sonunda ikinci "piston aparatta" çıkıyordu).
      // Dört halka da onaylandıysa 0,3 sn ve 4 kare yeter: hızlı operatör pistonu 0,4–0,5 sn açık bırakıyor (24.12 11_46). O durumda atlama uyarısı doğmaz.
      this.pistonN = st === 'PISTON' ? (this.pistonN || 0) + 1 : 0;
      const loadedNow = !this.capDone && this.pistonFrom !== null && (t - this.pistonFrom >= .4 || (this.ibDone && this.inDone && this.obDone && this.pistonN >= 4 && t - this.pistonFrom >= .28));
      // Dönüş ölçümü için referans: piston aparatta, el en az görünürken (masadaki renkli eşya elden sayılmasın, siyah eldiven koyulaşmadan bulunsun).
      if (loadedNow) { const K = this.elKutup(src, t), q = this.refK; if (!q || Math.abs(q.x - K.x) >= 1.5 || Math.abs(q.y - K.y) >= 1.5 || K.ham <= q.ham) this.refK = K; }
      if (loadedNow) { this.loadedSeen = true; this.capFrom = null; this.emptyFrom = null; }
      // Açık piston kuralı: ek aparat sayacı ancak piston 1 sn kesintisiz açık göründükten sonra başlar. Siyah eldivende
      // pistonu bastıran el pistonun koyu içi gibi okunuyor; yerleştirme sırasındaki bastırma ek aparat sanılıyordu (14_31 65,5 sn).
      if (loadedNow && t - this.pistonFrom >= 1) this.clearSeen = true;
      // Piston çıkarıldı (aparat 1 sn boş): yeni piston için baştan.
      if (st === 'APARAT') { this.emptyFrom ??= t; if (t - this.emptyFrom >= 1) { if (this.loadedSeen) this.cikT = t; if (this.capDone) { this.quietUntil = t + 6; this.susT = t; this.pc = null; } this.loadedSeen = false; this.clearSeen = false; this.capOn = false; this.capDone = this.capCyc = this.dondu = false; this.yon = 0; this.capFrom = null; this.refK = null; } }
      else this.emptyFrom = null;
      // Ek aparat: piston görüldükten sonra piston yüzü 1,5 sn kapalı (eller ya da düz yüzey). 0,3 sn'ye kadar araya giren
      // PISTON karesi sayacı bozmaz (siyah eldivende el, pistonun koyu içi gibi okunup tek tek PISTON karesi veriyordu).
      // Elle bastırma ek aparat sanıldıysa (22.12 14_12 kaydı 74–77. sn): el çekilip piston açık görününce ve bu pistonda hiç dönüş sayılmadıysa
      // ek aparat yeniden aranır; yoksa gerçek ek aparatla yapılan dönüşler hiç sayılmıyordu.
      // Yalnız bir yön sayıldıysa da aranır (24.12.2026): operatör uyarıyı duyup ek aparatı yeniden takınca eksik yön sayılabilsin. Pistonu çıkarmak
      // için uzanan el ek aparat sanılmasın diye önce piston 1 sn açık görülmelidir (clearSeen ek aparat çıkınca sıfırlanır).
      const yine = this.capCyc && !this.capOn && this.yon !== 3;
      if (yine && this.dondu && this.pistonFrom !== null && t - this.pistonFrom >= 1) this.clearSeen = true;
      if (this.loadedSeen && this.clearSeen && (!this.capDone || yine) && (st === "EL" || st === "DUZ" || st === "?")) {
        this.capFrom ??= t; this.coverAt = t;
        if (t - this.capFrom >= 1.5 && !this.capOn) { this.capOn = this.capDone = this.capCyc = true; this.donK = null; this.donIz = []; }
      } else if (!this.capOn && !(this.capFrom !== null && st === "PISTON" && t - this.coverAt <= .3)) this.capFrom = null;
      if (this.capOn && (st === 'PISTON' || st === 'APARAT')) { if (t - this.since >= .6) { this.capOn = false; if (this.dondu) this.clearSeen = false; } }
      // Dönüş: ek aparat takılıyken son 1,6 sn'de aynı yöne en az 2 adımda toplam 36° (ters yöne dönünce baştan). Kareler en az 0,09 sn arayla karşılaştırılır.
      // Hızlı operatör pistonu koyduktan 0,5 sn sonra ek aparatı takıyor; "piston 1 sn açık görülmeli" kuralı yüzünden ne ek aparat ne dönüşler sayılıyordu
      // (24.12 11_45 ve 11_46 kayıtları). Piston en az 0,4 sn açık görüldüyse ve üstü 1 sn'dir kapalıysa dönüşe bakılır; ek aparat ancak gerçek bir
      // dönüş ölçülünce onaylanır. Yalnız elle bastırmak onay vermez.
      if (this.loadedSeen && !this.capOn && !this.capDone && !this.clearSeen && this.refK && (st === 'EL' || st === 'DUZ' || st === '?')) { this.adayFrom ??= t; this.adayAt = t; }
      else if (this.capDone || this.clearSeen || !this.loadedSeen || t - (this.adayAt ?? -9) > .3) this.adayFrom = null;
      if (this.capOn || (this.adayFrom != null && t - this.adayFrom >= 1)) {
        const P = this.donK, q = this.refK, yer = q && Math.hypot(q.x - this.c.x, q.y - this.c.y) < 6 * q.s ? q : this.c;
        if (!P || t - P.t > .6 || t < P.t) { this.donK = this.elKutup(src, t, yer); this.donIz = []; }
        else if (t - P.t >= .09) {
          this.donK = this.elKutup(src, t, yer); this.donSon = this.donAci(P, this.donK);
          // El gelirken ya da çekilirken elin kapladığı yer birden değişir: dönüş sayılmaz, baştan başlanır.
          if (Math.abs(P.dolu - this.donK.dolu) > .15) { this.donSon = 0; this.donIz = []; }
          this.donIz.push([t, this.donSon, this.donKz]); while (t - this.donIz[0][0] > 1.6) this.donIz.shift();
          for (const y of [1, -1]) {
            let top = 0, n = 0, kz = 0; for (const z of this.donIz) { top += y * z[1]; if (top < 0) top = n = kz = 0; else if (y * z[1] > 0) { n++; kz += z[2]; } }
            if (top >= 36 && (n >= 2 || top >= 60) && kz >= .08) { if (!this.capOn) { this.capOn = this.capDone = this.capCyc = true; this.capFrom = this.adayFrom; } this[y > 0 ? 'cwAt' : 'ccwAt'] = t; this.dondu = true; this.yon |= y > 0 ? 1 : 2; this.donIz = []; break; }
          }
        }
      } else this.donK = null;
      // Hızlı operatör pistonu koyar koymaz ek aparatla örtüyor; son halka o sırada onaylanınca piston bir daha görünmüyor, çevrim yarım kalıyordu
      // (24.12 11_46 kaydı). Aparatta bir kez görülen piston, aparat boş görünene kadar aparatta sayılır.
      if (loadedNow) this.kondu = true; else if (this.emptyFrom != null && t - this.emptyFrom >= .4) this.kondu = false;
      out.loaded = loadedNow || this.kondu ? .9 : 0; out.removed = t - (this.cikT ?? -9) < 1 ? 1 : 0; // piston aparattan çıkarıldı
      out.bos = this.emptyFrom != null && t - this.emptyFrom >= .5 ? 1 : 0; // aparat boş görünüyor
      out.cap = this.capOn ? .9 : 0;
      out.cw = t - this.cwAt < .5 ? .9 : 0;
      out.ccw = t - this.ccwAt < .5 ? .9 : 0;
      const W = src.cols, H = src.rows, r = this.c.r * 1.6;
      // Yeşil kare: piston alıştırma aparatına girene kadar eldeki piston (son görüldüğü yerde kalır, başka şeye geçmez);
      // piston aparata girince (ve ek aparat, dönüşler boyunca) aparattaki piston.
      // Piston 2 sn görülmezse (yan tutuluyor, aparata götürülüyor) kare gizlenir: eski yerde bekleyen kare kaymış gibi
      // görünüyordu (kullanıcı 22.12.2026, 14_31 52. ve 63. sn). Piston yeniden görülünce kare hemen döner.
      // (2 sn → 1,2 sn: piston gidince kare boş yerde 2–3 sn kalıyordu — ajan denetimi tur 9, 6. video 5–9 sn.)
      const pb = this.pc && !this.loadedSeen && t - this.pc.t <= 1.2;
      // Eldeki piston henüz görülmediyse kare gösterilmez (yanlış yere odak göstermektense hiç göstermemek).
      // Aparat boşsa (piston çıkarıldı) kare boş aparatta kalmaz (ajan incelemesi 14_31 81–82 sn).
      // Piston aparata konurken (aparat PISTON okuyor, onay için 0,4 sn beklenirken) kare de aparattaki pistona geçer (14_31 63–66 sn).
      if (pb && st !== 'PISTON') out.box = pcBox(); else if ((this.loadedSeen || st === 'PISTON') && st !== 'APARAT') out.box = [(this.c.x - r) / W, (this.c.y - r) / H, 2 * r / W, 2 * r / H];
      if (globalThis.__TDBG) out.tdbg = (out.tdbg || '') + ' C' + Math.round(this.c.x) + ',' + Math.round(this.c.y) + ',' + Math.round(this.c.r) + st + (this.loadedSeen ? 'L' : '');
      out.ust = st;
      return out;
    }
  }
  globalThis.Ust = Ust;
})();
