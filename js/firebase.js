/* =====================================================================
   FIREBASE BACKEND for OP.Sync (live sync between real devices).
   ---------------------------------------------------------------------
   Only switches on when js/firebase-config.js has a databaseURL and the
   Firebase SDK (js/vendor/) is loaded.

   Two kinds of sign-in:
     - Player pages sign in ANONYMOUSLY (no accounts, no names, no
       emails). Each iPad gets its own random id, which the security rules
       use to decide who may change what.
     - The DM page (dm.html sets window.QUESTKIT_DM = true) waits for the
       DM to sign in with Google. The security rules only let accounts
       listed under dms/ (added by hand in the Firebase console) open
       rooms, change the game, and read the DM vault (the private story),
       so being the DM follows the Google account to any computer.
   Same Room API as the test-mode room in js/sync.js.
   ===================================================================== */
(function () {
  "use strict";
  var cfg = window.QUESTKIT_FIREBASE || {}, fb = window.firebase;
  if (!cfg.databaseURL || !fb || !fb.initializeApp || !OP.Sync) return;     // not set up: test mode
  if (OP.Sync.testMode()) return;                                           // ?test in the address: test mode
  var DM = !!window.QUESTKIT_DM;

  var app, db, auth, offset = 0, connected = false, conWatch = [], userWatch = [];
  try {
    app = fb.initializeApp(cfg);
    db = fb.database(app); auth = fb.auth(app);
  } catch (e) { if (window.console) console.error("Quest Kit: Firebase didn't start", e); return; }
  db.ref(".info/serverTimeOffset").on("value", function (s) { offset = s.val() || 0; });
  db.ref(".info/connected").on("value", function (s) { connected = !!s.val(); conWatch.forEach(function (f) { try { f(connected); } catch (e) { /* ignore */ } }); });

  function good(u) { return !!u && (DM ? !u.isAnonymous : true); }
  // Resolves with the signed-in user. Sign-ins are remembered on the device, so a
  // reload keeps the same id. Players get an anonymous id straight away; the DM page
  // waits for the Google sign-in button (see signIn below).
  var init = new Promise(function (resolve, reject) {
    var done = false, first = true;
    auth.onAuthStateChanged(function (u) {
      userWatch.forEach(function (f) { try { f(good(u) ? u : null); } catch (e) { /* ignore */ } });
      if (good(u) && !done) { done = true; resolve(u); }
      if (!DM && !u && first) {
        auth.signInAnonymously().catch(function (e) { if (!done) { done = true; reject(e); } });
      }
      first = false;
    });
  });

  function clean(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }
  function FirebaseRoom(code, user) {
    var base = db.ref("games/" + code), offs = [];
    function ref(path) { return path ? base.child(path) : base; }
    this.backend = "firebase"; this.code = code; this.uid = user.uid;
    this.on = function (path, cb) {
      var r = ref(path), h = r.on("value", function (s) { try { cb(s.val()); } catch (e) { if (window.console) console.error(e); } },
        function (err) { if (window.console) console.warn("Quest Kit sync: no access to " + path, err && err.code); });
      var off = function () { r.off("value", h); offs = offs.filter(function (f) { return f !== off; }); };
      offs.push(off); return off;
    };
    this.once = function (path) { return ref(path).once("value").then(function (s) { return s.val(); }); };
    this.set = function (path, v) { return ref(path).set(clean(v)); };
    this.update = function (path, obj) { return ref(path).update(clean(obj)); };
    this.push = function (path, v) { var r = ref(path).push(); r.set(clean(v)); return r.key; };
    this.remove = function (path) { return ref(path).remove(); };
    this.destroy = function () { return base.remove(); };
    this.close = function () { offs.slice().forEach(function (f) { f(); }); offs = []; };
    this.online = function () { return connected; };
    this.now = function () { return Date.now() + offset; };
  }

  var DAY = 24 * 3600 * 1000;
  OP.Sync.firebase = {
    configured: true,
    dm: DM,
    init: init,
    ready: function () { return good(auth.currentUser); },
    user: function () { return good(auth.currentUser) ? auth.currentUser : null; },
    onUser: function (f) { userWatch.push(f); },
    online: function () { return connected; },
    onConnection: function (f) { conWatch.push(f); },
    now: function () { return Date.now() + offset; },
    db: function () { return db; },
    // DM page only: Google sign-in in a pop-up window (works in Safari and Chrome).
    signIn: function () {
      var p = new fb.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
      return auth.signInWithPopup(p);
    },
    signOut: function () { return auth.signOut(); },
    // Room index: games that exist, with when the DM last used them. Lets the DM tool
    // delete rooms nobody has used for 30 days (the free plan has no server timers).
    touch: function (code) { return db.ref("index/" + code).set(Date.now() + offset); },
    untouch: function (code) { return db.ref("index/" + code).remove(); },
    sweep: function (days, keep) {
      var cut = Date.now() + offset - (days || 30) * DAY;
      return db.ref("index").once("value").then(function (s) {
        var all = s.val() || {}, gone = [];
        Object.keys(all).forEach(function (code) {
          if (code === keep || !(typeof all[code] === "number" && all[code] < cut)) return;
          gone.push(code);
        });
        return Promise.all(gone.map(function (code) {
          return db.ref("games/" + code).remove().then(function () { return db.ref("index/" + code).remove(); });
        })).then(function () { return gone; });
      });
    },
    rooms: function () { return init.then(function () { return db.ref("index").once("value"); }).then(function (s) { return s.val() || {}; }); },
    drop: function (code) { return db.ref("games/" + code).remove().then(function () { return db.ref("index/" + code).remove(); }); },
    open: function (code) {
      return init.then(function (u) { return new FirebaseRoom(code, u); }, function (e) {
        throw new Error("Couldn't sign in to the game server (" + (e && e.code || "offline") + "). Check the internet and try again.");
      });
    }
  };
})();
