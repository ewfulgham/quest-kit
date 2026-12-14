/* =====================================================================
   CORE: storage, country tokens, template filling, dice, helpers.
   ===================================================================== */
(function () {
  "use strict";

  // WEB = running as a published Claude artifact (window.claude.use exists).
  // Offline (double-clicked file) everything below falls back to the browser.
  var WEB = !!(window.claude && typeof window.claude.use === "function");
  var notify = function () {};   // the app sets this to its toast()

  /* ---------- Safe storage (localStorage wrapped in try/catch) ---------- */
  var memory = {};
  var Store = {
    ok: (function () {
      try { var k = "__op_test__"; window.localStorage.setItem(k, "1"); window.localStorage.removeItem(k); return true; }
      catch (e) { return false; }
    })(),
    get: function (key, fallback) {
      try {
        var raw = Store.ok ? window.localStorage.getItem(key) : memory[key];
        if (raw === null || raw === undefined) return fallback;
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      var ok = Store.setLocal(key, value);
      Cloud.push(key, value);
      return ok || Cloud.state === "on";
    },
    setLocal: function (key, value) {
      var raw;
      try { raw = JSON.stringify(value); } catch (e) { return false; }
      memory[key] = raw;
      if (!Store.ok) return false;
      try { window.localStorage.setItem(key, raw); return true; }
      catch (e) { return false; }   // quota full, private mode, etc.
    },
    remove: function (key) {
      delete memory[key];
      try { if (Store.ok) window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
      Cloud.push(key, null);
    },
    // true when saved data will still be here next time (browser or account)
    lasting: function () { return Store.ok || Cloud.state === "on"; }
  };

  /* ---------- Account sync (web version only) ----------
     Each synced key is one private document under data/users/<id>/.
     The flag photo gets its own document (documents max out at 256 KiB). */
  var Cloud = {
    state: WEB ? "connecting" : "off",   // off | connecting | on | local
    saving: 0, error: "", db: null, base: "", dirty: {}, fns: [],
    onChange: function (fn) { this.fns.push(fn); },
    emit: function (what, arg) { this.fns.forEach(function (fn) { try { fn(what, arg); } catch (e) { /* ignore */ } }); },
    docName: function (key) {
      if (typeof COUNTRY !== "undefined" && key === COUNTRY.storageKey) return "country";   // Songbird's country data (not loaded in Quest Kit)
      return { "questkit.notes.v1": "notes", "questkit.combat.v1": "combat", "questkit.party.v1": "party", "questkit.backstory.v1": "backstory", "questkit.hub.v1": "hub" }[key] || null;
    }
  };
  var queue = {}, timers = {}, busy = {}, lastFlag = null;
  function ref(name) { return Cloud.db.doc(Cloud.base + name); }
  function bodiesFor(key, value) {
    var out = {}, name = Cloud.docName(key);
    if (name === "country") {
      if (value === null) { out.country = null; out.flag = null; lastFlag = null; return out; }
      out.country = { v: { answers: value.answers || {}, savedAt: value.savedAt || "" } };
      var f = value.flag || "";
      if (f !== lastFlag) { out.flag = f ? { v: f } : null; lastFlag = f; }
      return out;
    }
    out[name] = value === null ? null : { v: value };
    return out;
  }
  Cloud.push = function (key, value) {
    if (!Cloud.docName(key)) return;
    if (Cloud.state === "connecting") { Cloud.dirty[key] = true; return; }
    if (Cloud.state !== "on") return;
    var b = bodiesFor(key, value);
    Object.keys(b).forEach(function (name) {
      queue[name] = b[name];
      clearTimeout(timers[name]);
      timers[name] = setTimeout(function () { write(name); }, 700);
    });
    Cloud.emit("status");
  };
  function write(name, retried) {
    clearTimeout(timers[name]);
    if (busy[name] || !(name in queue)) return;    // one write at a time per document
    var body = queue[name]; delete queue[name];
    busy[name] = true; Cloud.saving++; Cloud.emit("status");
    (body === null ? ref(name).delete() : ref(name).set(body)).then(function () {
      Cloud.error = "";
    }, function (e) {
      var code = e && e.code;
      if (code === "unavailable" && !retried && !(name in queue)) {
        queue[name] = body; setTimeout(function () { write(name, true); }, 800 + Math.random() * 1200);
      } else if (name === "flag" && (code === "invalid_argument" || code === "quota_exceeded")) {
        Cloud.error = "The flag photo is too big to save to your account. Try a smaller photo.";
        notify(Cloud.error);
      } else if (code === "revoked" || code === "not_granted") {
        Cloud.state = "local"; Cloud.error = "";
      } else {
        Cloud.error = "Couldn't save to your account just now. Your changes are still in this browser.";
      }
    }).then(function () {
      busy[name] = false; Cloud.saving--;
      if (name in queue) write(name);
      Cloud.emit("status");
    });
  }
  Cloud.pending = function () { return Object.keys(queue).length + Cloud.saving; };
  Cloud.flushAll = function () { Object.keys(queue).forEach(function (n) { write(n); }); };
  window.addEventListener("pagehide", function () { Cloud.flushAll(); });

  function same(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }
  Cloud.start = function () {
    if (!WEB) return;
    function goLocal() { Cloud.state = "local"; Cloud.emit("status"); }
    Promise.all([window.claude.use("db"), window.claude.use("user")]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db || !user) return goLocal();
      return user.id().then(function (id) {
        if (!id) return goLocal();
        Cloud.db = db; Cloud.base = "data/users/" + id + "/";
        var slow = setTimeout(function () { if (Cloud.state === "connecting") { Cloud.error = "Your account's saved data can't be reached yet. Changes stay in this browser for now."; Cloud.emit("status"); } }, 10000);
        var names = ["country", "flag", "notes", "combat", "party", "backstory", "hub"];
        return Promise.all(names.map(function (n) { return ref(n).get(); })).then(function (snaps) {
          clearTimeout(slow);
          var remote = {};
          snaps.forEach(function (s, i) { remote[names[i]] = s.exists ? (s.data() || {}).v : undefined; });
          var changed = false, toPush = [];
          var keys = [COUNTRY.storageKey, "questkit.notes.v1", "questkit.combat.v1", "questkit.party.v1", "questkit.backstory.v1", "questkit.hub.v1"];
          keys.forEach(function (key) {
            var name = Cloud.docName(key), local = Store.get(key, null), rv;
            if (name === "country") {
              rv = remote.country === undefined ? undefined : { answers: (remote.country || {}).answers || {}, flag: typeof remote.flag === "string" ? remote.flag : "", savedAt: (remote.country || {}).savedAt || "" };
              if (rv) lastFlag = rv.flag;
            } else rv = remote[name];
            if (Cloud.dirty[key] || rv === undefined) { if (local !== null) toPush.push([key, local]); return; }
            if (!same(rv, local)) { Store.setLocal(key, rv); changed = true; }
          });
          Cloud.state = "on"; Cloud.error = "";
          toPush.forEach(function (p) { Cloud.push(p[0], p[1]); });
          if (changed) Country._cache = null;
          Cloud.emit("loaded", changed);
          Cloud.emit("status");
        });
      });
    }).catch(function () { Cloud.error = ""; goLocal(); });
  };

  /* ---------- Escaping ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* ---------- Country: the single source of truth ---------- */
  var Country = {
    _cache: null,
    load: function () {
      var saved = Store.get(COUNTRY.storageKey, null);
      var answers = {}, flag = COUNTRY.flagImage || "";
      Object.keys(COUNTRY.answers || {}).forEach(function (k) { answers[k] = COUNTRY.answers[k]; });
      if (saved && saved.answers) Object.keys(saved.answers).forEach(function (k) { answers[k] = saved.answers[k]; });
      if (saved && typeof saved.flag === "string") flag = saved.flag;
      return { answers: answers, flag: flag };
    },
    data: function () { if (!this._cache) this._cache = this.load(); return this._cache; },
    tokens: function () { return COUNTRY.derive(this.data().answers); },
    flag: function () { return this.data().flag || ""; },
    save: function (answers, flag) {
      var rec = { answers: answers, flag: flag || "", savedAt: new Date().toISOString() };
      this._cache = { answers: answers, flag: flag || "" };
      return Store.set(COUNTRY.storageKey, rec);
    },
    reset: function () { Store.remove(COUNTRY.storageKey); this._cache = null; },
    isCustom: function () {
      var a = this.data().answers;
      return Object.keys(a).some(function (k) { return a[k] && String(a[k]).trim() && !/^color[123]$/.test(k); });
    }
  };

  /* ---------- Template filling: {{token}} / {{token|filter}} ---------- */
  function applyFilter(v, f) {
    v = String(v);
    if (!f) return v;
    if (f === "upper") return v.toUpperCase();
    if (f === "lower") return v.toLowerCase();
    if (f === "cap") return v.charAt(0).toUpperCase() + v.slice(1);
    if (f === "a") return (/^[aeiou]/i.test(v) ? "an " : "a ") + v;
    return v;
  }
  var markTokens = false;     // highlight country-derived words in the app
  function fill(str, opt) {
    opt = opt || {};
    if (str == null) return "";
    var T = Country.tokens();
    return String(str).replace(/\{\{\s*(\w+)(?:\|(\w+))?\s*\}\}/g, function (m, key, f) {
      if (!(key in T)) return m;
      var v = applyFilter(T[key], f);
      if (opt.plain) return v;
      var e = esc(v);
      return (opt.mark !== false && markTokens && !opt.print) ? '<span class="cx" title="From the Country tab">' + e + "</span>" : e;
    });
  }
  // fill() for text that should be fully plain-escaped (no authored HTML)
  function fillText(str) { return esc(fill(str, { plain: true })); }

  /* ---------- Dice ---------- */
  function rand(n) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1); window.crypto.getRandomValues(a); return (a[0] % n) + 1;
    }
    return Math.floor(Math.random() * n) + 1;
  }
  // Parse "2d6+3", "1d8+3+1d8", "d20", "4d6-1"
  function roll(expr) {
    var clean = String(expr).replace(/\s+/g, "").toLowerCase();
    var parts = clean.match(/[+-]?[^+-]+/g) || [];
    var total = 0, detail = [];
    parts.forEach(function (p) {
      var sign = p.charAt(0) === "-" ? -1 : 1;
      p = p.replace(/^[+-]/, "");
      var m = p.match(/^(\d*)d(\d+)$/);
      if (m) {
        var n = parseInt(m[1] || "1", 10), sides = parseInt(m[2], 10), rs = [];
        for (var i = 0; i < Math.min(n, 100); i++) rs.push(rand(sides));
        var s = rs.reduce(function (a, b) { return a + b; }, 0) * sign;
        total += s; detail.push((sign < 0 ? "-" : "") + n + "d" + sides + "[" + rs.join(",") + "]");
      } else if (/^\d+$/.test(p)) {
        total += sign * parseInt(p, 10); detail.push((sign < 0 ? "-" : "+") + p);
      }
    });
    return { total: total, detail: detail.join(" "), expr: expr };
  }
  function d20(mode) {   // mode: "adv" | "dis" | undefined
    var a = rand(20), b = rand(20);
    if (mode === "adv") return { value: Math.max(a, b), rolls: [a, b] };
    if (mode === "dis") return { value: Math.min(a, b), rolls: [a, b] };
    return { value: a, rolls: [a] };
  }
  // Roll `count` dice with `sides` sides, plus a modifier. With mode "adv"/"dis",
  // every d20 is rolled twice and the higher/lower one is kept (other dice ignore the mode).
  function rollDice(count, sides, modifier, mode) {
    count = Math.max(1, Math.min(20, count | 0)); modifier = modifier | 0;
    var useMode = sides === 20 && (mode === "adv" || mode === "dis") ? mode : "";
    var dice = [], sum = 0;
    for (var i = 0; i < count; i++) {
      var a = rand(sides);
      if (useMode) {
        var b = rand(sides), keep = useMode === "adv" ? Math.max(a, b) : Math.min(a, b);
        dice.push({ rolls: [a, b], kept: keep }); sum += keep;
      } else { dice.push({ rolls: [a], kept: a }); sum += a; }
    }
    var single = count === 1 && sides === 20 ? dice[0].kept : null;
    return { count: count, sides: sides, mod: modifier, mode: useMode, dice: dice, total: sum + modifier,
             nat20: single === 20, nat1: single === 1,
             label: count + "d" + sides + (modifier ? sgn(modifier) : "") + (useMode ? (useMode === "adv" ? " with advantage" : " with disadvantage") : "") };
  }
  function mod(score) { return Math.floor((score - 10) / 2); }
  function sgn(n) { return (n >= 0 ? "+" : "") + n; }

  /* ---------- Download helper ---------- */
  // In the web version, files go through the viewer's own save prompt.
  var saver = null;
  if (WEB) window.claude.use("downloads").then(function (d) { saver = d; }, function () { saver = null; });
  var SAVE_MSG = {
    rate_limited: "Another save is still waiting for your answer. Try again in a moment.",
    host_unavailable: "This app can't save files. Open the artifact in a browser on a computer to save it.",
    too_large: "That file is too big to save here."
  };
  function download(filename, text, type, savedMsg) {
    if (WEB) {
      if (!saver) { notify("Saving files isn't available in this view. Open the artifact in a browser on a computer."); return false; }
      saver.save({ filename: filename, data: text }).then(function (r) {
        if (r && r.status === "saved") notify(savedMsg || "Saved " + esc(filename) + ".");
      }, function (e) {
        var code = e && e.code;
        if (code !== "declined") notify(SAVE_MSG[code] || "That file couldn't be saved here.");
      });
      return true;
    }
    try {
      var blob = new Blob([text], { type: type || "text/plain" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Shrink a photo to a small JPEG data URL (keeps storage small) ---------- */
  function shrinkImage(file, maxSide, cb) {
    var reader = new FileReader();
    reader.onerror = function () { cb(null); };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { cb(null); };
      img.onload = function () {
        var s = Math.min(1, maxSide / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        try { cb(c.toDataURL("image/jpeg", 0.85)); } catch (e) { cb(null); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  window.OP = {
    WEB: WEB, Cloud: Cloud, setNotify: function (fn) { notify = fn; },
    canSave: function () { return !WEB || !!saver; },
    Store: Store, Country: Country, esc: esc, fill: fill, fillText: fillText,
    setMark: function (b) { markTokens = !!b; }, getMark: function () { return markTokens; },
    roll: roll, d20: d20, rollDice: rollDice, rand: rand, mod: mod, sgn: sgn, download: download, shrinkImage: shrinkImage,
    keys: { notes: "questkit.notes.v1", combat: "questkit.combat.v1", party: "questkit.party.v1", ui: "questkit.ui.v1", dice: "questkit.dicelog.v1", backstory: "questkit.backstory.v1", hub: "questkit.hub.v1" }
  };
})();
