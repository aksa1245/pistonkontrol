/* Sıralı çevrim kontrolü. Bir örnek aynı anda yalnızca bir adımı doğrular. */
(() => {
  "use strict";
  const rings = Object.freeze(["inner_black", "inner_green", "outer_black", "outer_green"]);
  const directions = ["cw", "ccw"];
  // Aparat tabanının tezgâha konması adımı kaldırıldı (kullanıcı kararı): aparat bölümü piston yerleşmesiyle başlar.
  // "Ek aparat piston üzerinde" adımı da kaldırıldı: piston yerleşir, ardından sağa ve sola dönüş.
  // 16.12.2026 (kullanıcı): "Ek aparat piston üzerinde" adımı geri eklendi; dönüşler ondan sonra sayılır.
  const tools = Object.freeze(["loaded", "cap", ...directions]);
  const context = ["kit", "supply", "holder"];
  // Dış kahverengi conta 1 saniye içinde en az 3 karede görülmeli. İç siyah O-ring pistona geldiği ilk karede onaylanır.
  const steady = new Set(["outer_black"]);
  // Dış teflon (kullanıcı kararı "en az yarım saniye görünsün", 20.12.2026; inceleme: tek karelik turkuaz parıltı
  // teflon onayı veriyordu): son 1 sn içinde en az 3 karede ve ilk ile son görülme arasında en az 0,5 sn görülmeli.
  // İç teflona uygulanmadı: telefon videolarında iç teflon yalnız 0,2 sn (video2 12,3–12,5) ya da tek karede
  // (video3 11,7 ve 14,1) görünüyor; kural iç teflonu hiç onaylatmadı. Web kamerası kayıtlarıyla yeniden bakılacak.
  // Dört videoda dış teflon sonuçları eskisiyle aynı kaldı; sıra uyarıları en çok 0,4 sn gecikti.
  const teflon = new Set(["outer_green"]);
  const TEFLON_SPAN = .5;
  // Üstten sabit kamera (21.12.2026): teflonlar ve aparat adımları parçayı görerek izlenir. 22.12.2026 (kullanıcı):
  // O-ringler de sayılır, ilk takma hareketinde "hareketle doğrulandı" olarak onaylanır (ust.js).
  const modes = Object.freeze({full: Object.freeze([...rings, ...tools]), rings, fixture: tools, top: Object.freeze([...rings, ...tools])});
  const label = Object.freeze({
    inner_black: "İç siyah O-ring", inner_green: "İç turkuaz teflon",
    outer_black: "Dış kahverengi O-ring", outer_green: "Dış turkuaz teflon",
    base: "Aparat tabanı tezgahta", loaded: "Piston aparat içinde",
    cap: "Ek aparat piston üzerinde", cw: "Sağa dönüş", ccw: "Sola dönüş",
    kit: "Kit arabası", supply: "Avadanlık", holder: "Ek aparat askısı"
  });
  // Dıştan başlama (kullanıcı 24.12.2026): "operatör 3'ten başladı, 4'ü yaptı, sonra 1 ve 2'yi yaptı; bu şekilde de okey verelim, yalnız bu sırada."
  // İzin verilen iki sıra: 1-2-3-4 ve 3-4-1-2. 3 yapılmadan 4, 1 yapılmadan 2 ya da araya başka parça girerse uyarı verilir.
  const distan = ["outer_black", "outer_green", "inner_black", "inner_green"];
  const round = x => Math.round(x * 100) / 100;

  class Sequence {
    constructor(mode = "full") {
      if (!Array.isArray(modes[mode])) throw new RangeError("Geçersiz kontrol modu.");
      this.mode = mode;
      this.steps = modes[mode];
      this.sira = this.steps; // beklenen sıra; ekrandaki adım listesi (steps) değişmez
      this.found = {};
      this.events = [];
      this.flags = new Set();
      this.skipped = new Set();
      this.last_context = {};
      this.samples = Object.fromEntries([...this.steps, ...context].map(k => [k, []]));
      this.takilan = {};
      this.start = this.changed = 0;
      this.last = this.occluded = this.last_turn = this.finished_at = null;
      this.done = this.frozen = false;
      this.teflon_last = null; this.teflon_first = null; this.teflon_yolo = 0;
      this.hands_times = [];
    }

    event(t, kind, key, message, data = {}) {
      this.events.push({t: round(t), kind, key, message, ...data});
    }

    alert(t, key, message) {
      if (this.flags.has(key)) return;
      this.flags.add(key);
      this.event(t, "alarm", key, message);
    }

    missing() {
      return this.sira.filter(k => !(k in this.found));
    }

    remaining() {
      return this.missing().filter(k => !this.skipped.has(k));
    }

    confirm(key, t, scores) {
      this.found[key] = round(t);
      this.changed = t;
      // Üstten kamerada O-ringler hareketle doğrulanır (parça görülmez); kayıtta ayrıca belirtilir.
      const motion = this.mode === "top" && (key === "inner_black" || key === "outer_black");
      const seen = !!scores["yolo_" + key];
      this.event(t, "step", key, label[key] + (seen ? " (YOLO ile görüldü)" : motion ? " (hareketle doğrulandı)" : ""), {score: round(scores[key]), ...(motion || seen ? {kanit: seen ? "yolo" : "hareket"} : {})});
      for (const k of this.steps) this.samples[k].length = 0;
      if (!this.remaining().length) this.finished_at = t;
    }

    // Şifreli elle onay (kullanıcı, 16.12.2026): kamera bir adımı göremezse yetkili kişi şifreyle onaylar,
    // çevrim sonraki adımdan sürer. Kayıtta "Elle onaylandı" olarak kalır. Yalnız sıradaki adım (dönüşlerde iki yön).
    manual(key, t) {
      const pending = this.remaining();
      const allowed = key === pending[0] || (directions.includes(pending[0]) && directions.includes(key) && pending.includes(key));
      if (this.done || !allowed) return false;
      this.found[key] = round(t);
      this.changed = t;
      if (key === "outer_green") { this.teflon_last = null; this.teflon_first = null; this.teflon_yolo = 0; }
      // Elle onaylanan dönüş de son dönüş sayılır; yoksa hemen "takipten çıktı" alarmı geliyordu (inceleme 20.12.2026).
      if (directions.includes(key)) this.last_turn = t;
      this.event(t, "manual", key, "Elle onaylandı (şifreli) · " + label[key]);
      for (const k of this.steps) this.samples[k].length = 0;
      if (!this.remaining().length) this.finished_at = t;
      return true;
    }

    observe(t, scores = {}, obscured = false) {
      if (this.done) return;
      if (!Number.isFinite(t) || t < 0 || (this.last !== null && t < this.last)) {
        throw new RangeError("Kare zamanları artan sırada olmalı.");
      }
      if (this.last !== null && t - this.last > 1.1) {
        for (const q of Object.values(this.samples)) q.length = 0;
      }
      this.last = t;
      if (!obscured) {
        this.occluded = null;
      } else if (this.occluded === null) {
        this.occluded = t;
      } else if (t - this.occluded >= 2) {
        this.alert(t, "vision", "Görüntü kapalı veya ayrıntı yetersiz. Kamerayı kontrol edin.");
      }

      // İki el kuralı (zayıf iç O-ring kanıtı): 1 sn içinde en az 3 karede görülmeli. Kare zamanlaması her
      // oynatmada değiştiği için kesintisiz süre şartı yerine kare sayısı kullanılır (16.17.24: 8,5/8,7/8,8/9,0 sn;
      // kullanıcı takış 8 sn dedi). Pistonu iki elle tek an kaldırmak takış sayılmaz.
      if (scores.hands_inner_black && scores.inner_black >= .65 && !obscured) this.hands_times.push(t);
      while (this.hands_times.length && t - this.hands_times[0] > 1) this.hands_times.shift();
      const hot = new Set();
      for (const [key, q] of Object.entries(this.samples)) {
        const turn = directions.includes(key);
        while (q.length && t - q[0] > (turn ? .82 : steady.has(key) || teflon.has(key) ? 1 : .61)) q.shift();
        if (obscured || !(scores[key] >= .65)) continue;
        // Yalnızca iki elden gelen kanıt, önceki adımdan en az 3 saniye sonra sayılır:
        // önceki parça takılırken eller hâlâ pistondadır, yeni parçayı almak zaman ister.
        // Üstten kamerada YOLO ile görülen O-ring zaten birçok bakışın ortak kararıdır (ust.js): kare sayma ve bekleme şartı aranmaz,
        // yoksa düşük kare hızında onay saniyelerce gecikiyor, sonraki parça da kaçıyordu (23.12.2026, kayıt 13_18).
        if (this.mode === "top" && !turn && (key === "inner_black" || key === "outer_black") && scores["yolo_" + key]) { hot.add(key); continue; }
        if (scores["hands_" + key] && t - this.changed < 3) continue;
        if (key === "inner_black" && scores.hands_inner_black && this.hands_times.length < 3) continue;
        if (!q.length || t - q[q.length - 1] > .038) q.push(t);
        // Sıradaki adım tek net karede onaylanır; düşük kare hızında da adım kaçmaz.
        // Kahverengi O-ring renk çizgisiyle görüldüyse (hands_outer_black) 1 sn içinde 2 kare yeter.
        if (teflon.has(key)) { if (q.length >= 3 && q[q.length - 1] - q[0] >= TEFLON_SPAN) hot.add(key); }
        else if (q.length >= (steady.has(key) ? (scores["hands_" + key] ? 2 : 3) : 1)) hot.add(key);
      }

      // Kit, avadanlık ve askı yalnızca yardımcı bilgi sağlar.
      for (const key of context) {
        if (!hot.has(key)) continue;
        const prev = this.last_context[key];
        this.last_context[key] = t;
        if ((prev === undefined || (key === "supply" && t - prev > 4)) &&
            (key !== "holder" || !directions.some(k => k in this.found))) {
          this.event(t, "context", key, label[key] + " görüntüsü");
        }
      }

      // İlk takılan parça kahverengi O-ring ise (ust.js, siyah ve iç teflon hiç görülmedi) sıra 3-4-1-2 olur. Halka onaylandıktan sonra değişmez.
      if (this.mode === "top" && scores.distan && this.sira === this.steps && !obscured && !rings.some(k => k in this.found)) {
        this.sira = [...distan, ...tools];
        this.event(t, "note", "distan", "Dıştan başlandı · sıra 3-4-1-2");
      }
      const pending = this.remaining();
      if (!pending.length) return;
      if (this.mode === "top") this.fixtureCheck(t, scores, pending, obscured);
      const next = pending[0];
      if (directions.includes(next)) {
        // İki yönün sırası serbesttir. "Ek aparat piston üzerinde" ayrı adım değil (kullanıcı kararı):
        // dönüşler ek aparat ayrıca görülmeden de sayılır. İlk dönüşten sonra diğer yön 6 sn içinde gelmeli;
        // iz kaybolduktan sonra dönüşler birleştirilmez.
        if (directions.some(k => k in this.found)) {
          if (t - this.last_turn > 6) {
            this.alert(t, "turn_gap", "Alıştırma takipten çıktı. İki yöndeki dönüş doğrulanamadı.");
            // Üstten kamerada kilitlenmez (24.12.2026): kural "uyarı ver, atlanan adım görülene kadar bekle". Kilitlenince eksik yöne sonradan
            // çevrilse de sayılmıyor, şifre girilene kadar sonraki pistonlar da izlenmiyordu. Ek aparat takılı değilken dönüş zaten sayılmaz (ust.js).
            if (this.mode !== "top") this.frozen = true;
          }
        }
        if (this.frozen) return;
        if (!obscured && scores.cap >= .55) this.last_turn = t;
        const direction = pending.find(k => hot.has(k));
        if (direction) {
          this.confirm(direction, t, scores);
          this.last_turn = t;
        }
        return;
      }
      // Karar (kullanıcı): dış teflon ilk görüldüğü anda değil, takma bitince onaylanır. Süre operatöre göre
      // değiştiği için sabit süre yok: teflon görüldükçe takma sürüyor sayılır; teflon 1 sn görünmeyince
      // (operatör pistonu bıraktı / aparata götürdü) iş bitmiş sayılır ve son görüldüğü anla onaylanır.
      if (next === "outer_green") {
        if (scores.kesin_outer_green && (this.teflon_last === null || scores.bitti_outer_green)) { this.confirm(next, t, {outer_green: .9, yolo_outer_green: 1}); return; }
        if (hot.has(next)) {
          this.teflon_last = t; this.teflon_first ??= t;
          // YOLO teflonu piston üzerinde 4 sn boyunca gördüyse takılmıştır: takılı teflon aparata kadar görünür, onay o kadar geç kalmasın.
          if (scores.yolo_outer_green) { this.teflon_yolo = 1; if (t - this.teflon_first >= 4) this.confirm(next, t, scores); }
          return;
        }
        if (this.teflon_last !== null && t - this.teflon_last >= 1) {
          this.confirm(next, this.teflon_last, {outer_green: .65, yolo_outer_green: this.teflon_yolo});
          return;
        }
      }
      if (hot.has(next)) {
        this.confirm(next, t, scores);
        return;
      }
      // Atlanan parça ust.js'te 1,2 sn boyunca görülerek saptanır (atla_*); kare sayısı şartı aranmaz, düşük kare hızında da uyarı gelir.
      // Uyarı takılan her yeni parçada yeniden çalar ve gerçekten atlananları yazar: 13_23 ve 13_26 kayıtlarında siyahtan sonra kahverengi de
      // atlanmıştı, ikinci atlamada ses çıkmıyordu (kullanıcı 23.12.2026). Takıldığı görülen parça (takilan) eksik diye yazılmaz.
      const sirasiz = pending.slice(1).filter(k => scores["atla_" + k]).pop();
      if (sirasiz) {
        // Sonraki parça takıldıktan sonraki bakışlar öncekini takılmış saydırmaz (dış teflon bazen kahverengiye benzetiliyor).
        const halka = this.sira.filter(k => rings.includes(k));
        for (const k of halka) if (scores["gor_" + k] && !halka.slice(halka.indexOf(k) + 1).some(z => this.takilan[z])) this.takilan[k] = 1;
        this.takilan[sirasiz] = 1;
        this.alert(t, "order_" + next + "_" + sirasiz, "Atlanan operasyon · " + label[sirasiz] + " takılıyor ama atlanan var: " +
          this.atlanan(pending.slice(0, pending.indexOf(sirasiz))) + ". Önce bu adımı tamamlayın.");
        return;
      }
      for (let i = 1; i < pending.length; i++) {
        const later = pending[i];
        // Sıra uyarısı için sonraki adım en az 3 karede görülmeli (01.01.15: masadaki pistonun turkuaz kenarı 2 karede teflon göründü).
        if (directions.includes(later) || !hot.has(later) || this.samples[later].length < 3) continue;
        // Yalnızca iki elden gelen kanıt sıra atlatmaz (teflon takılırken de iki el pistondadır).
        if (scores["hands_" + later]) continue;
        if (later === "loaded" && rings.includes(next)) continue;
        // Karar (kullanıcı): atlanan adım varsa sonraki adıma geçilmez. Alarm verilir, sonraki
        // adım onaylanmaz; atlanan adım görülene kadar beklenir.
        this.alert(t, "order_" + next + "_" + later, "Sıra kontrolü · " + label[later] +
          " görüldü ama " + label[next] + " doğrulanmadı. Önce bu adımı tamamlayın.");
        break;
      }
    }

    // Uyarıda yazılacak eksikler: sırasız da olsa takıldığı görülen parça sayılmaz.
    atlanan(liste) {
      const a = liste.filter(k => !this.takilan[k]);
      return (a.length ? a : liste).map(k => label[k]).join(", ");
    }

    // Atlanan operasyon (kullanıcı 23.12.2026): eksik parçayla aparata konan piston ve ek aparat/dönüş yapılmadan aparattan
    // çıkarılan piston hemen uyarı verir. Önceki sıra uyarısından ayrı bir uyarıdır, ses yeniden çalar.
    fixtureCheck(t, scores, pending, obscured) {
      if (obscured || !(scores.loaded >= .65)) { if (this.loadLast === undefined || t - this.loadLast > .6) this.loadFrom = undefined; }
      else { this.loadFrom ??= t; this.loadLast = t; }
      // Aparat bu çevrimde önce boş görülmüş olmalı: 8/8'den sonra yeni çevrim başlarken önceki piston hâlâ aparattadır.
      if (scores.bos && !obscured) this.bosGoruldu = true;
      // Dış teflon görülmüş, onayı bekliyorsa (1 sn görünmeyince onaylanır) uyarı verilmez.
      if (this.bosGoruldu && rings.includes(pending[0]) && this.loadFrom !== undefined && t - this.loadFrom >= 1.2 && !(pending[0] === "outer_green" && this.teflon_last !== null))
        this.alert(t, "eksik_aparat", "Atlanan operasyon · Piston aparata kondu ama eksik: " + this.atlanan(pending.filter(k => rings.includes(k))) + ".");
      // Eksik dönüşle bırakılan pistondan sonra aparata yenisi konursa uyarı yeniden çalar; aynı pistonu hemen geri koyan operatöre çalmaz.
      if (this.ciktiAt !== undefined && this.loadFrom !== undefined && t - this.loadFrom >= 1.2) {
        if (this.loadFrom - this.ciktiAt >= 15)
          this.alert(t, "onceki_eksik_" + round(t), "Atlanan operasyon · Önceki pistonda yapılmadı: " + pending.map(k => label[k]).join(", ") + ".");
        this.ciktiAt = undefined;
      }
      if (scores.removed && "loaded" in this.found) {
        this.ciktiAt = t;
        this.alert(t, "erken_cikti", "Atlanan operasyon · Piston aparattan çıkarıldı ama yapılmadı: " + pending.map(k => label[k]).join(", ") + ".");
      }
    }

    close(t, cause = "Çevrim sonu") {
      if (this.done) return;
      // Video ya da çevrim teflon takılırken biterse görülen teflon onaylanır.
      if (this.teflon_last !== null && this.remaining()[0] === "outer_green") this.confirm("outer_green", this.teflon_last, {outer_green: .65, yolo_outer_green: this.teflon_yolo});
      this.done = true;
      const missing = this.missing();
      if (!missing.length) {
        this.event(t, "note", "end", "Adımlar gözlendi. Parça adedi ve tam oturma için fiziksel kontrol gerekir.");
        return;
      }
      if (missing.includes("loaded") && !tools.some(k => k in this.found)) {
        this.alert(t, "no_tool", "Alıştırma aparatı kullanımı doğrulanamadı.");
      }
      this.alert(t, "incomplete", cause + " · Eksik kanıt: " + missing.map(k => label[k]).join(", ") + ".");
    }

    status() {
      if (this.flags.size) return "alarm";
      return this.missing().length ? "running" : "review";
    }
  }

  globalThis.LABEL = label;
  globalThis.MODES = modes;
  globalThis.Sequence = Sequence;
})();
