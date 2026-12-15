/* Sıralı çevrim kontrolü. Bir örnek aynı anda yalnızca bir adımı doğrular. */
(() => {
  "use strict";
  const rings = Object.freeze(["inner_black", "inner_green", "outer_black", "outer_green"]);
  const directions = ["cw", "ccw"];
  // Aparat tabanının tezgâha konması adımı kaldırıldı (kullanıcı kararı): aparat bölümü piston yerleşmesiyle başlar.
  // "Ek aparat piston üzerinde" adımı da kaldırıldı: piston yerleşir, ardından sağa ve sola dönüş.
  const tools = Object.freeze(["loaded", ...directions]);
  const context = ["kit", "supply", "holder"];
  // Dış kahverengi conta 1 saniye içinde en az 3 karede görülmeli. İç siyah O-ring pistona geldiği ilk karede onaylanır.
  const steady = new Set(["outer_black"]);
  const modes = Object.freeze({full: Object.freeze([...rings, ...tools]), rings, fixture: tools});
  const label = Object.freeze({
    inner_black: "İç siyah O-ring", inner_green: "İç turkuaz teflon",
    outer_black: "Dış kahverengi O-ring", outer_green: "Dış turkuaz teflon",
    base: "Aparat tabanı tezgahta", loaded: "Piston aparat içinde",
    cap: "Ek aparat piston üzerinde", cw: "Sağa dönüş", ccw: "Sola dönüş",
    kit: "Kit arabası", supply: "Avadanlık", holder: "Ek aparat askısı"
  });
  const round = x => Math.round(x * 100) / 100;

  class Sequence {
    constructor(mode = "full") {
      if (!Array.isArray(modes[mode])) throw new RangeError("Geçersiz kontrol modu.");
      this.mode = mode;
      this.steps = modes[mode];
      this.found = {};
      this.events = [];
      this.flags = new Set();
      this.skipped = new Set();
      this.last_context = {};
      this.samples = Object.fromEntries([...this.steps, ...context].map(k => [k, []]));
      this.start = this.changed = 0;
      this.last = this.occluded = this.last_turn = this.finished_at = null;
      this.done = this.frozen = false;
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
      return this.steps.filter(k => !(k in this.found));
    }

    remaining() {
      return this.missing().filter(k => !this.skipped.has(k));
    }

    confirm(key, t, scores) {
      this.found[key] = round(t);
      this.changed = t;
      this.event(t, "step", key, label[key], {score: round(scores[key])});
      for (const k of this.steps) this.samples[k].length = 0;
      if (!this.remaining().length) this.finished_at = t;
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

      const hot = new Set();
      for (const [key, q] of Object.entries(this.samples)) {
        const turn = directions.includes(key);
        while (q.length && t - q[0] > (turn ? .82 : steady.has(key) ? 1 : .61)) q.shift();
        if (obscured || !(scores[key] >= .65)) continue;
        // Yalnızca iki elden gelen kanıt, önceki adımdan en az 3 saniye sonra sayılır:
        // önceki parça takılırken eller hâlâ pistondadır, yeni parçayı almak zaman ister.
        if (scores["hands_" + key] && t - this.changed < 3) continue;
        if (!q.length || t - q[q.length - 1] > .038) q.push(t);
        // Sıradaki adım tek net karede onaylanır; düşük kare hızında da adım kaçmaz.
        // Kahverengi O-ring renk çizgisiyle görüldüyse (hands_outer_black) 1 sn içinde 2 kare yeter.
        if (q.length >= (steady.has(key) ? (scores["hands_" + key] ? 2 : 3) : 1)) hot.add(key);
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

      const pending = this.remaining();
      if (!pending.length) return;
      const next = pending[0];
      if (directions.includes(next)) {
        // İki yönün sırası serbesttir. "Ek aparat piston üzerinde" ayrı adım değil (kullanıcı kararı):
        // dönüşler ek aparat ayrıca görülmeden de sayılır. İlk dönüşten sonra diğer yön 6 sn içinde gelmeli;
        // iz kaybolduktan sonra dönüşler birleştirilmez.
        if (directions.some(k => k in this.found)) {
          if (t - this.last_turn > 6) {
            this.alert(t, "turn_gap", "Alıştırma takipten çıktı. İki yöndeki dönüş doğrulanamadı.");
            this.frozen = true;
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
      if (hot.has(next)) {
        this.confirm(next, t, scores);
        return;
      }
      for (let i = 1; i < pending.length; i++) {
        const later = pending[i];
        if (directions.includes(later) || !hot.has(later) || this.samples[later].length < 2) continue;
        // Yalnızca iki elden gelen kanıt sıra atlatmaz (teflon takılırken de iki el pistondadır).
        if (scores["hands_" + later]) continue;
        if (later === "loaded" && rings.includes(next)) continue;
        for (const k of pending.slice(0, i)) this.skipped.add(k);
        this.alert(t, "order_" + next, "Sıra kontrolü · " + label[later] +
          " görüldü. Öncesinde " + label[next] + " doğrulanamadı.");
        this.confirm(later, t, scores);
        break;
      }
    }

    close(t, cause = "Çevrim sonu") {
      if (this.done) return;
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
