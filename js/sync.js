/* =====================================================================
   SYNC: the shared game room the DM tool, the player app and the hero
   builder talk through. Everything lives under games/{ROOM CODE}/.
   Who may read and write each part is enforced by database.rules.json
   (players: only their own things, and only while the room is open).
     meta           { open, created, level }                  (DM; level = party level 1-3)
     heroes/{uid}   { cls, race, level, skills[], raceSkills[], picks{}, name, look, why, at }
                                                              (each player: their own; only the
                                                               choices, js/rules.js works out the rest)
     hp/{uid}       { hp }          missing = full HP          (that player or the DM)
     sheets/{uid}   { slots{1:n,2:n}, uses{name:n} }           (that player; the DM clears it on a rest)
     players/{uid}  { seen, claim? }                           (each player: their own heartbeat; claim = a hero uid
                                                                a new device says is theirs, for the DM to allow)
     kick/{uid}     time the DM sent this player out of the room (DM writes; that player reads)
     rolls/{key}    { uid, hero, label, detail, total, at }    (players add; only the DM reads)
     clues/{key}    { text, at }                               (DM)
     handouts/{id}  { t, html, at }                            (DM; shown while it's here)
     notes/{uid}/{key}  { from:"dm"|"p", text, at }            (secret notes: that player and the DM)
     combat         { on, started, round, cur, order{id:{name, hero?, init?, out?}} }   (DM)
     dm/fight/{id}  { ac, hp, max, atk }                       (DM only: monsters' numbers)
     dm/notes       { text, at }                               (DM only)
   Outside rooms (Firebase only): dms/{uid} (who is a DM, set by hand in
   the console), index/{code} (last used, for the 30-day cleanup) and
   vault/ (the DM's private story), all DM only.

   Two backends with the same calls:
     - "local": test mode. Tabs in the SAME browser share the room
       through localStorage (try the DM tool in one tab, player.html in
       another).
     - "firebase": real devices (js/firebase.js; settings in js/firebase-config.js,
       security rules in database.rules.json).
   Room API: on(path, cb) -> off(), once(path), set(path, v), update(path, obj),
             push(path, v) -> key, remove(path), destroy(), close(), now(),
             online(), uid, code, backend
   ===================================================================== */
(function () {
  "use strict";
  var LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ", LEN = 6;     // letters only, no I or O (they look like 1 and 0)
  function newCode() { var s = ""; for (var i = 0; i < LEN; i++) s += LETTERS.charAt(Math.floor(Math.random() * LETTERS.length)); return s; }
  // Forgiving: lower case is fine; anything that isn't a code letter is dropped.
  function cleanCode(c) { return String(c || "").toUpperCase().replace(/[^A-HJ-NP-Z]/g, "").slice(0, LEN); }
  function newKey() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clone(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }
  function parts(path) { return String(path || "").split("/").filter(Boolean); }

  /* ---------------- local backend (test mode) ---------------- */
  function tabUid() {
    // Each TAB is its own "device" in test mode, so the DM tab and player tabs don't collide.
    try {
      var u = sessionStorage.getItem("questkit.tabuid");
      if (!u) { u = "t" + newKey(); sessionStorage.setItem("questkit.tabuid", u); }
      return u;
    } catch (e) { return "t" + newKey(); }
  }
  function LocalRoom(code) {
    var KEY = "questkit.room." + code, subs = [], room = this, timer = null, touched = [];
    function read() { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; } }
    function getAt(tree, path) { var v = tree; parts(path).forEach(function (k) { v = v == null ? undefined : v[k]; }); return v; }
    function setAt(tree, path, val) {
      var ks = parts(path); if (!ks.length) return val == null ? {} : val;
      var o = tree, stack = [];
      for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== "object") o[ks[i]] = {}; stack.push([o, ks[i]]); o = o[ks[i]]; }
      if (val == null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = val;
      for (var j = stack.length - 1; j >= 0; j--) { var p = stack[j][0], k = stack[j][1]; if (p[k] && typeof p[k] === "object" && !Object.keys(p[k]).length) delete p[k]; }
      return tree;
    }
    function write(fn, path) {
      touched.push(parts(path).join("/"));
      var t = fn(read());
      try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) { return Promise.reject(e); }
      soon();
      return Promise.resolve();
    }
    function fire() {
      timer = null; var tree = read(), mine = touched; touched = [];
      // Like Firebase, this tab's own writes always reach listeners on that
      // path, even when the value ends up where it started before they ran
      // (an app that showed its change straight away gets put right).
      function hit(p) { var a = parts(p).join("/"); return mine.some(function (b) { return !a || !b || a === b || a.indexOf(b + "/") === 0 || b.indexOf(a + "/") === 0; }); }
      subs.slice().forEach(function (s) {
        var v = getAt(tree, s.path), j = JSON.stringify(v === undefined ? null : v);
        if (j !== s.last || (s.last !== undefined && hit(s.path))) { s.last = j; try { s.cb(clone(v)); } catch (e) { if (window.console) console.error(e); } }
      });
    }
    function soon() { if (!timer) timer = setTimeout(fire, 0); }
    function onStorage(e) { if (e.key === KEY) soon(); }
    window.addEventListener("storage", onStorage);
    this.backend = "local"; this.code = code; this.uid = tabUid();
    this.on = function (path, cb) { var s = { path: path, cb: cb, last: undefined }; subs.push(s); soon(); return function () { subs = subs.filter(function (x) { return x !== s; }); }; };
    this.once = function (path) { return Promise.resolve(clone(getAt(read(), path))); };
    this.set = function (path, v) { v = clone(v); return write(function (t) { return setAt(t, path, v); }, path); };
    this.update = function (path, obj) { obj = clone(obj); return write(function (t) { Object.keys(obj).forEach(function (k) { t = setAt(t, path + "/" + k, obj[k]); }); return t; }, path); };
    this.push = function (path, v) { var k = newKey(); room.set(path + "/" + k, v); return k; };
    this.remove = function (path) { return room.set(path, null); };
    this.destroy = function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } soon(); };
    this.close = function () { subs = []; window.removeEventListener("storage", onStorage); };
    this.online = function () { return true; };
    this.now = function () { return Date.now(); };
  }

  /* ---------------- choosing a backend ---------------- */
  // Firebase as soon as js/firebase-config.js is filled in (even while it is still
  // connecting: open() waits for it); test mode otherwise, or when the address
  // says ?test. ?test sticks for the tab (builder -> player keeps it); ?test=0 ends it.
  function testMode() {
    try {
      var m = /[?&]test(=([^&]*))?/.exec(location.search);
      if (m) { if (m[2] === "0") sessionStorage.removeItem("questkit.test"); else sessionStorage.setItem("questkit.test", "1"); }
      return sessionStorage.getItem("questkit.test") === "1";
    } catch (e) { return false; }
  }
  testMode();          // note ?test now, so it sticks even while Firebase isn't set up
  function backend() {
    if (OP.Sync.firebase && OP.Sync.firebase.configured) return "firebase";
    return "local";
  }
  function open(code) {
    code = cleanCode(code);
    if (code.length !== LEN) return Promise.reject(new Error("code"));
    if (backend() === "firebase") return OP.Sync.firebase.open(code);
    return Promise.resolve(new LocalRoom(code));
  }
  // Room index for the 30-day cleanup (Firebase only; test-mode rooms live in this browser).
  function fbCall(name, args) { var F = OP.Sync.firebase; return backend() === "firebase" ? F[name].apply(F, args) : Promise.resolve([]); }
  function touch(code) { return fbCall("touch", [code]); }
  function untouch(code) { return fbCall("untouch", [code]); }
  function sweep(days, keep) { return fbCall("sweep", [days, keep]); }
  OP.Sync = {
    open: open, backend: backend, testMode: testMode, touch: touch, untouch: untouch, sweep: sweep, KEEP_DAYS: 30, newCode: newCode, cleanCode: cleanCode, newKey: newKey, CODE_LEN: LEN,
    ONLINE_MS: 45000,          // a player counts as connected if seen in the last 45 s
    HEARTBEAT_MS: 15000,
    firebase: null             // set by js/firebase.js when js/firebase-config.js is filled in
  };
})();
