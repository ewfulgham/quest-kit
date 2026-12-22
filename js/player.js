/* =====================================================================
   PLAYER APP (player.html), adapted from Songbird's player view.
   Join the DM's room with a code. No hero yet? The hero builder
   (builder.html) runs first and sends you back here. Then:
     Sheet: HP (you change your own, the DM can too), tap anything to
     roll, tap off spell slots and power uses.
     Dice:  any dice, with advantage or disadvantage, and your last rolls.
     Clues: what the party has found, and handouts the DM is showing.
     Notes: secret notes between you and the DM.
     In a fight: a banner with whose turn it is (js/fight.js), and a
     button to roll initiative. Long rests are the DM's button.
   Players show by hero name only: no real names anywhere.

   Room paths used here (see js/sync.js):
     meta           read: is the room open?
     heroes/{uid}   read: everyone's choices (js/rules.js works out sheets)
     hp/{uid}       { hp }  your own; max HP comes from the sheet
     sheets/{uid}   { slots{1:n}, uses{key:n} }  used slots and powers
     players/{uid}  { seen, claim? }  "still here" heartbeat for the DM; claim = "this hero is me" (new device)
     kick/{uid}     read: the time the DM sent this device out (back to the code screen)
     rolls/{key}    { uid, hero, label, detail, total, at }  to the DM
     clues/{key}    { text, at }  read: written by the DM
     handouts/{id}  { t, html, at }  read: only while the DM shows it
     notes/{uid}/{key}  { from: "dm" | "p", text, at }  you and the DM
   ===================================================================== */
(function () {
  "use strict";
  var E = OP.esc, $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $("#papp");
  var ABIL = { str: ["STR", "Strength"], dex: ["DEX", "Dexterity"], con: ["CON", "Constitution"], int: ["INT", "Intelligence"], wis: ["WIS", "Wisdom"], cha: ["CHA", "Charisma"] };

  /* ---------- this device's own little memory ---------- */
  // Test mode: every tab is its own "device", so keep it per tab.
  function bag() { try { return OP.Sync.backend() === "local" ? window.sessionStorage : window.localStorage; } catch (e) { return null; } }
  var PKEY = "questkit.player.v1";
  function loadMe() { try { return JSON.parse((bag() && bag().getItem(PKEY)) || "null") || {}; } catch (e) { return {}; } }
  var me = loadMe();
  me.rolls = me.rolls || []; me.tab = me.tab || "sheet"; me.mode = me.mode || ""; me.step = me.step || 1;
  me.dice = me.dice || { n: 1, d: 20, mod: 0 }; me.seenHo = me.seenHo || {};
  function saveMe() { try { if (bag()) bag().setItem(PKEY, JSON.stringify(me)); } catch (e) { /* private mode: fine */ } }

  var room = null, offs = [], beat = null, D = { meta: null, heroes: {}, hp: {}, sheet: {}, clues: {}, handouts: {}, notes: {}, combat: {}, approved: undefined };
  var screen = "join", err = "", cacheT = null;
  // A copy of the last game data, so a reload with patchy Wi-Fi still shows the sheet.
  function keepCache() {
    clearTimeout(cacheT);
    cacheT = setTimeout(function () { me.cache = { code: me.code, uid: room && room.uid, meta: D.meta, heroes: D.heroes, hp: D.hp, sheet: D.sheet, clues: D.clues, approved: D.approved || {} }; saveMe(); }, 400);
  }
  function useCache(code) {
    var c = me.cache;
    if (!c || c.code !== code || !c.meta || !c.heroes || !c.heroes[c.uid]) return false;
    D.meta = c.meta; D.heroes = c.heroes; D.hp = c.hp || {}; D.sheet = c.sheet || {}; D.clues = c.clues || {}; D.approved = c.approved || {}; me.uidCached = c.uid;
    screen = "main"; render(); return true;
  }

  function show(html) { app.innerHTML = html; }
  function uid() { return room ? room.uid : me.uidCached; }
  // The party's level (set by the DM). Everyone levels up together.
  function partyLevel() { var l = D.meta && D.meta.level; return l === 2 || l === 3 ? l : 1; }
  function sheetOf(u) { return D.heroes[u] ? OP.Rules.build(D.heroes[u], partyLevel()) : null; }
  function sheet() { return sheetOf(uid()); }
  // A hero made from scratch plays once the DM approves it (see OP.Rules.ready).
  function ready(u) { return OP.Rules.ready(D.heroes[u], (D.approved || {})[u]); }
  function heroName(u) { var h = D.heroes[u]; return h && typeof h.name === "string" && h.name ? h.name : "?"; }
  // Stored HP is only the current number; max comes from the sheet, so a level-up raises it.
  function hpOf(u) {
    var s = sheetOf(u), max = s ? s.hp : 1, v = D.hp[u] && D.hp[u].hp;
    var hp = typeof v === "number" && v >= 0 ? Math.min(v, max) : max;
    return { hp: hp, max: max };
  }

  /* ================= JOIN ================= */
  function joinScreen() {
    screen = "join";
    show('<div class="pjoin"><div class="pbrand">QUEST KIT</div><div class="psub">Player</div>' +
      '<label for="codeIn">Room code from the DM\'s screen</label>' +
      '<input id="codeIn" class="codein" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" value="' + E(me.code || "") + '" placeholder="ABCDEF">' +
      '<button class="btn primary big" data-a="join">Join the game</button>' + (err ? '<p class="perr">' + err + "</p>" : "") +
      '<p class="pnote">New to this? <a href="player-tutorial.html">Learn how to play</a> first (about 10 minutes).</p>' +
      (OP.Sync.backend() === "local" ? '<p class="pnote">Test mode: open dm.html in another tab of this browser to start a game.</p>' : "") + "</div>");
    var inp = $("#codeIn");
    inp.addEventListener("input", function () { inp.value = OP.Sync.cleanCode(inp.value); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") join(inp.value, true); });
  }
  // pick: typed in by hand, so show the hero list. Opening the app again goes straight back in.
  function join(code, pick) {
    code = OP.Sync.cleanCode(code); err = "";
    if (code.length !== OP.Sync.CODE_LEN) { err = "The code has " + OP.Sync.CODE_LEN + " letters."; return joinScreen(); }
    OP.Sync.open(code).then(function (r) {
      return r.once("meta").then(function (meta) {
        if (!meta || !meta.open) { r.close(); err = "No open game with the code " + E(code) + ". Check the DM's screen."; return joinScreen(); }
        if (room && room !== r) leave(true);
        room = r; me.code = code; saveMe();
        return r.once("heroes/" + r.uid).then(function (h) {
          if (!h || pick) { pickScreen(); return; }                   // first time here (or a new device): pick or make a hero
          listen(); screen = "main"; heartbeat(); render();
        });
      });
    }, function () {
      // Offline but we know this game: keep showing the saved sheet and keep trying.
      if (useCache(code)) { setTimeout(function () { if (!room) join(code); }, 8000); return; }
      err = "Couldn't reach the game. Check the internet and try again."; joinScreen();
    });
  }
  /* ---- a new device: "I already have a hero here" (the DM says yes) ---- */
  var claimOffs = [];
  function claimStop() { claimOffs.forEach(function (f) { f(); }); claimOffs = []; }
  function pickScreen(msg) {
    claimStop();
    room.once("heroes").then(function (hs) {
      D.heroes = hs && typeof hs === "object" ? hs : {};
      var mine = sheetOf(room.uid) ? room.uid : null;
      var ids = Object.keys(D.heroes).filter(function (k) { return k !== room.uid && sheetOf(k); });
      if (!ids.length && !mine) { toBuilder(); return; }
      screen = "pick";
      show('<div class="pjoin"><div class="pbrand">PICK YOUR HERO</div>' + (msg ? '<p class="perr">' + msg + "</p>" : "") +
        (mine ? '<div class="ppickhero"><button class="btn primary big" data-a="mine"><b>' + E(heroName(mine)) + "</b><small>" + E(sheetOf(mine).race + " " + sheetOf(mine).cls) + " · your hero on this device</small></button></div>" : "") +
        (ids.length ? "<p>" + (mine ? "Playing a different hero" : "Already have a hero in this game") + ", one made on another phone or tablet? Tap it. The DM says yes on their screen.</p>" : "") +
        '<div class="ppickhero">' + ids.map(function (k) {
          var sh = sheetOf(k);
          return '<button class="btn big" data-a="claim" data-u="' + E(k) + '"><b>' + E(heroName(k)) + "</b><small>" + E(sh.race + " " + sh.cls) + "</small></button>";
        }).join("") + "</div>" +
        '<p class="pnote">' + (mine ? "Start over?" : "New here?") + '</p><button class="btn ' + (mine ? "" : "primary ") + 'big" data-a="build">' + (mine ? "Change my hero" : "Make a new hero") + "</button>" +
        '<button class="btn small" data-a="away">Use a different code</button></div>');
    }, function () { err = "Couldn't reach the game. Check the internet and try again."; leave(); joinScreen(); });
  }
  function claim(hid) {
    var u = room.uid, asked = false, had = !!D.heroes[u], want = D.heroes[hid] || {};
    room.set("players/" + u, { seen: room.now(), claim: hid }).then(function () {
      asked = true; screen = "claim";
      show('<div class="pjoin"><div class="pbrand">ASKING THE DM...</div><p>Waiting for the DM to say yes to <b>' + E(heroName(hid)) + "</b> on this device.</p>" +
        '<button class="btn small" data-a="claimcancel">Cancel</button></div>');
    }, function () { pickScreen("That hero isn't in the game any more."); });
    // The DM moved the hero here: play. The DM said no: the request is gone.
    // A device that already has a hero waits for the one it asked for to arrive
    // (its own hero is there from the start, so that alone means nothing).
    claimOffs.push(room.on("heroes/" + u, function (h) {
      if (h && screen === "claim" && (!had || (h.at === want.at && h.name === want.name))) {
        claimStop(); offs.forEach(function (f) { f(); }); offs = []; D.heroes[u] = h; listen(); screen = "main"; heartbeat(); render(); }
    }));
    claimOffs.push(room.on("players/" + u, function (v) {
      if (asked && screen === "claim" && !v) pickScreen("The DM said no. Ask them, or make a new hero.");
    }));
  }
  function toBuilder() { location.href = "builder.html?code=" + encodeURIComponent(me.code); }
  function leave(quiet) {
    claimStop();
    offs.forEach(function (f) { f(); }); offs = []; clearInterval(beat);
    if (room) room.close(); room = null;
    if (!quiet) { delete me.cache; saveMe(); }
  }
  function heartbeat() {
    clearInterval(beat);
    var ping = function () { if (room && screen === "main") room.set("players/" + room.uid, { seen: room.now() }); };
    ping(); beat = setInterval(ping, OP.Sync.HEARTBEAT_MS);
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && room && screen === "main") heartbeat(); });

  /* ================= LISTEN ================= */
  function listen() {
    var u = room.uid, since = room.now();
    // The DM sent this device out of the room (after it joined): back to the code screen, hero kept.
    offs.push(room.on("kick/" + u, function (t) {
      if (typeof t !== "number" || t < since) return;
      leave(); me.code = ""; saveMe(); screen = "join";                // an empty box: they type the code when the DM says
      err = "The DM sent you out of the room. Your hero is saved: type the code again when the DM says.";
      joinScreen();
    }));
    offs.push(room.on("meta", function (v) {
      D.meta = v;
      if (!v || v.open === false) { screen = "closed"; render(); return; }
      if (screen === "closed") screen = "main";               // a false alarm: the room is still there
      keepCache(); render();
      // The DM levelled the party up: a big moment, once per level in each room. (First time
      // in a room: just note the level. Going down and back up doesn't show it again.)
      var lv = partyLevel(), seen = me.seenLv && typeof me.seenLv === "object" ? me.seenLv : {}, was = seen[me.code];
      if (typeof was !== "number" || lv > was) { seen[me.code] = lv; me.seenLv = seen; saveMe(); }
      if (typeof was === "number" && lv > was && screen === "main" && sheet() && ready(uid())) openLevel(lv);
    }));
    offs.push(room.on("heroes", function (v) {
      D.heroes = v || {};
      if (screen === "main" && !D.heroes[u]) { screen = "nohero"; }   // removed (by you in the builder, or the DM)
      keepCache(); render();
    }));
    offs.push(room.on("approved", function (v) { D.approved = v && typeof v === "object" ? v : {}; keepCache(); render(); }));
    offs.push(room.on("hp", function (v) { D.hp = v || {}; keepCache(); if (screen === "main") render(); }));
    offs.push(room.on("sheets/" + u, function (v) { D.sheet = v || {}; keepCache(); if (screen === "main" && me.tab === "sheet") render(); }));
    offs.push(room.on("clues", function (v) { D.clues = v || {}; keepCache(); if (screen === "main") { if (me.tab === "clues") cluesRead(); render(); } }));
    offs.push(room.on("combat", function (v) { D.combat = v && typeof v === "object" ? v : {}; if (screen === "main") render(); }));
    offs.push(room.on("notes/" + u, function (v) {
      D.notes = v || {};
      if (screen === "main") { if (me.tab === "notes") markRead(); render(); }
    }));
    offs.push(room.on("handouts", function (v) {
      D.handouts = v || {};
      // A handout the DM just showed pops up full screen, once.
      var fresh = Object.keys(D.handouts).filter(function (id) { return hoAt(id) && hoAt(id) !== me.seenHo[id]; })
        .sort(function (a, b) { return hoAt(b) - hoAt(a); });
      Object.keys(me.seenHo).forEach(function (id) { if (!D.handouts[id]) delete me.seenHo[id]; });
      if (fresh.length && screen === "main") { fresh.forEach(function (id) { me.seenHo[id] = hoAt(id); }); saveMe(); openHandout(fresh[0]); }
      if (openHo && openHo !== "_level" && !D.handouts[openHo]) closeHandout();
      if (screen === "main") render();
    }));
  }

  /* ================= MAIN ================= */
  var TABS = [["sheet", "Sheet"], ["dice", "Dice"], ["clues", "Clues"], ["notes", "Notes"]];
  // "Read up to" is the newest DM note's own time, not this device's clock:
  // the DM's device stamps notes, and the two clocks can disagree.
  function markRead() {
    Object.keys(D.notes).forEach(function (k) { var n = D.notes[k]; if (n && n.from === "dm" && +n.at > (me.readDm || 0)) me.readDm = +n.at; });
    saveMe();
  }
  // New clues work the same way: "seen up to" the newest clue's own time.
  function cluesRead() {
    Object.keys(D.clues || {}).forEach(function (k) { var c = D.clues[k]; if (c && +c.at > (me.readClues || 0)) me.readClues = +c.at; });
    saveMe();
  }
  function newClues() { var t = me.readClues || 0; return Object.keys(D.clues || {}).filter(function (k) { var c = D.clues[k]; return c && typeof c.text === "string" && (+c.at || 0) > t; }).length; }
  function unreadDm() { var t = me.readDm || 0; return Object.keys(D.notes).filter(function (k) { var n = D.notes[k]; return n && n.from === "dm" && (n.at || 0) > t; }).length; }
  function partyStrip() {
    var ids = Object.keys(D.heroes).filter(function (u) { return sheetOf(u) && ready(u); })
      .sort(function (a, b) { return (D.heroes[a].at || 0) - (D.heroes[b].at || 0); });
    if (ids.length < 2) return "";
    return '<div class="pparty">' + ids.map(function (u) {
      var h = hpOf(u), pct = Math.max(0, Math.min(100, Math.round(100 * h.hp / (h.max || 1))));
      return '<div class="pp' + (u === uid() ? " me" : "") + (h.hp <= 0 ? " down ko" : "") + '"><div class="pp-n">' + E(heroName(u)) + '</div><div class="hpbar"><i style="width:' + pct + '%"></i></div><div class="pp-hp">' + h.hp + "/" + h.max + "</div></div>";
    }).join("") + "</div>";
  }
  // In a fight: roll initiative first, then whose turn it is (and who's next).
  function fightHTML() {
    var c = D.combat; if (!c || !c.on) return "";
    var list = OP.Fight.order(c), mine = list.filter(function (e) { return e.hero === uid(); })[0];
    if (mine && mine.init === null) {
      return '<div class="pfight roll"><b>Fight!</b> Roll for initiative: it decides who goes first.' +
        '<button class="btn primary" data-a="roll" data-l="Initiative" data-m="' + sheet().init + '">Roll initiative</button></div>';
    }
    var now = list.filter(function (e) { return e.id === c.cur; })[0];
    if (!now) return '<div class="pfight"><b>Fight!</b> ' + (list.some(function (e) { return e.hero && e.init === null; }) ?
      "Waiting for everyone to roll initiative." : "Everyone has rolled. The DM will start the first turn.") + "</div>";
    var nx = OP.Fight.next(list, c.cur, function (e) { return e.hero ? hpOf(e.hero).hp > 0 : true; });
    var nxName = nx && nx.id !== now.id ? list.filter(function (e) { return e.id === nx.id; })[0].name : "";
    if (now.hero === uid()) return '<div class="pfight mine"><b>YOUR TURN!</b> Move, then do one thing: attack, cast, help, hide... Ask the DM if you\'re not sure.</div>';
    return '<div class="pfight">Round ' + (c.round || 1) + " · Now: <b>" + E(now.name) + "</b>" + (nxName ? " · Next: " + E(nxName) + (nx.id === "h_" + uid() ? " (get ready!)" : "") : "") + "</div>";
  }
  function headHTML() {
    return '<header class="phead"><div class="ph-top"><div><div class="ph-hero">' + E(heroName(uid())) + '</div><div class="ph-sub">Room ' + E(me.code || "") +
      (room ? "" : '<span class="poff">offline</span>') + '</div></div><button class="btn" data-a="menu" aria-label="Menu">☰</button></div>' +
      partyStrip() + fightHTML() + "</header>";
  }
  // A custom hero the DM hasn't approved yet (or sent back with a note).
  function waitHTML() {
    var h = D.heroes[uid()], a = (D.approved || {})[uid()], s = sheet();
    var back = a && a.ok === false && a.at === h.at;
    return '<div class="pjoin pwait"><div class="pbrand">' + (back ? "THE DM SENT YOUR HERO BACK" : "WAITING FOR THE DM") + "</div>" +
      "<p><b>" + E(heroName(uid())) + "</b>, " + E(s.race + " " + s.cls) + "</p>" +
      (back ? '<div class="pwait-note"><b>The DM says:</b> ' + E(typeof a.note === "string" && a.note ? a.note : "Please change a few things.") + "</div>" +
        '<button class="btn primary big" data-a="build">Change my hero</button>'
        : "<p>The DM checks heroes you make yourself before they play. This page changes by itself when the DM says yes.</p>" +
        '<button class="btn big" data-a="build">Change my hero</button>') +
      '<button class="btn small" data-a="away">Use a different code</button></div>';
  }
  function render() {
    if (screen === "join") return joinScreen();
    if (screen === "closed") return show('<div class="pjoin"><div class="pbrand">THE SHOW\'S OVER (FOR NOW)</div><p>The DM closed the room. Thanks for playing!</p><button class="btn primary big" data-a="away">Join another game</button></div>');
    if (screen === "nohero") return show('<div class="pjoin"><div class="pbrand">NO HERO YET</div><p>This room doesn\'t have a hero for you.</p><button class="btn primary big" data-a="build">Make a hero</button><button class="btn big" data-a="pick">My hero is in this game</button><button class="btn small" data-a="away">Use a different code</button></div>');
    if (!D.meta || !sheet() || D.approved === undefined) return show('<div class="pjoin"><p>Connecting...</p></div>');
    if (!ready(uid())) return show(waitHTML());
    // Keep what the player is typing, which sections are open, and the scroll spot.
    var y = window.scrollY, opened = Array.prototype.map.call(document.querySelectorAll(".pmain details"), function (d) { return d.open; });
    var ni = $("#noteIn"), typed = ni ? ni.value : null, focused = ni && document.activeElement === ni;
    var body = { sheet: sheetHTML, dice: diceHTML, clues: cluesHTML, notes: notesHTML }[me.tab] || sheetHTML, n = unreadDm(), nc = newClues();
    show(headHTML() + '<main class="pmain">' + body() + "</main>" +
      '<nav class="ptabs">' + TABS.map(function (t) {
        return '<button class="' + (me.tab === t[0] ? "on" : "") + '" data-a="tab" data-t="' + t[0] + '">' + t[1] + (t[0] === "notes" && n ? '<i class="pbadge">' + n + "</i>" : "") + (t[0] === "clues" && nc ? '<i class="pbadge" title="New clues">' + nc + "</i>" : "") + "</button>";
      }).join("") + "</nav>" + (popHTML || ""));
    Array.prototype.forEach.call(document.querySelectorAll(".pmain details"), function (d, i) { if (opened[i]) d.open = true; });
    ni = $("#noteIn");
    if (ni) {
      if (typed !== null) ni.value = typed;
      if (focused) ni.focus();
      ni.addEventListener("keydown", function (e) { if (e.key === "Enter") sendNote(); });
    }
    var ms = $(".pmsgs"); if (ms) ms.scrollTop = ms.scrollHeight;
    window.scrollTo(0, y);
  }

  /* ---------- Sheet ---------- */
  function pips(n, used, act, key) {
    var s = ""; for (var i = 0; i < n; i++) s += '<button class="pip' + (i < used ? " used" : "") + '" data-a="' + act + '" data-k="' + E(key) + '" data-i="' + i + '" aria-label="' + (i < used ? "used" : "ready") + '"></button>';
    return '<span class="pips">' + s + "</span>";
  }
  function skey(k) { return String(k).replace(/[.#$\[\]\/]/g, "_"); }      // safe as a database key
  function sheetHTML() {
    var s = sheet(), h = hpOf(uid()), used = D.sheet || {}, us = used.slots || {}, uu = used.uses || {}, ko = h.hp <= 0;
    var out = '<section class="pcard2 phero"><div class="pc-name">' + E(heroName(uid())) + '</div><div class="pc-cls">' + E(s.nick) + " · " + E(s.race + " " + s.cls) + " · Level " + s.level + "</div>" +
      '<div class="pstats"><div class="pstat hp' + (ko ? " ko" : "") + '"><span>HP</span><b>' + h.hp + "</b><small>of " + h.max + '</small></div><div class="pstat"><span>AC</span><b>' + s.ac + "</b><small>" + E(s.acNote || "") + '</small></div>' +
      '<div class="pstat"><span>SPEED</span><b>' + s.speed + '</b><small>feet</small></div><button class="pstat tap" data-a="roll" data-l="Initiative" data-m="' + s.init + '"><span>INITIATIVE</span><b>' + OP.sgn(s.init) + "</b><small>tap to roll</small></button></div>" +
      '<div class="phpbox"><button class="hurt" data-a="hp" data-d="-1">Hurt</button><span class="pstep"><button data-a="hpstep" data-d="-1" aria-label="less">−</button><b>' + me.step + '</b><button data-a="hpstep" data-d="1" aria-label="more">+</button></span><button class="heal" data-a="hp" data-d="1">Heal</button></div>' +
      (ko ? '<div class="pko"><b>Knocked out!</b> You can\'t act until a friend heals you. Nobody dies in this game: after the fight you wake up with at least 1 HP.</div>'
        : '<p class="pnote">Got hurt or healed? Pick the number, then tap Hurt or Heal. The DM sees it too.</p>') + "</section>";
    out += '<section class="pcard2"><h2>Abilities <small>tap to roll a check</small></h2><div class="pabil">' + OP.Rules.ABILS.map(function (k) {
      var m = OP.mod(s.abil[k]); return '<button class="pab" data-a="roll" data-l="' + ABIL[k][1] + ' check" data-m="' + m + '"><span>' + ABIL[k][0] + "</span><b>" + OP.sgn(m) + "</b><small>" + s.abil[k] + "</small></button>";
    }).join("") + '</div><h3>Saving throws</h3><div class="pchips">' + OP.Rules.ABILS.map(function (k) {
      var good = s.saves.indexOf(k) >= 0, m = OP.mod(s.abil[k]) + (good ? s.prof : 0);
      return '<button class="pchip' + (good ? " good" : "") + '" data-a="roll" data-l="' + ABIL[k][1] + ' save" data-m="' + m + '">' + ABIL[k][0] + " " + OP.sgn(m) + "</button>";
    }).join("") + '</div><h3>Skills</h3><div class="pchips">' + s.skills.map(function (k) {
      return '<button class="pchip" data-a="roll" data-l="' + E(k[0]) + '" data-m="' + k[1] + '">' + E(k[0]) + " " + OP.sgn(k[1]) + "</button>";
    }).join("") + "</div></section>";
    out += '<section class="pcard2"><h2>Attacks</h2>' + s.attacks.map(function (a) {
      return '<div class="patk"><div><b>' + E(a.name) + "</b><small>" + E(a.note || "") + '</small></div><button class="btn" data-a="roll" data-l="' + E(a.name) + ' to hit" data-m="' + a.hit + '">' + OP.sgn(a.hit) + ' to hit</button>' +
        '<button class="btn" data-a="dmg" data-l="' + E(a.name) + ' damage" data-x="' + E(a.dmg) + '">' + E(a.dmg) + " damage</button></div>";
    }).join("") + "</section>";
    if (s.magic) {
      out += '<section class="pcard2"><h2>Magic</h2><div class="pmagic"><div><span>Save DC</span><b>' + s.magic.dc + '</b></div><button data-a="roll" data-l="Spell attack" data-m="' + s.magic.atk + '"><span>Spell attack</span><b>' + OP.sgn(s.magic.atk) + "</b></button></div>" +
        Object.keys(s.magic.slots).map(function (lv) { return '<div class="pslots"><span>' + (lv === "1" ? "1st" : "2nd") + "-level slots</span>" + pips(s.magic.slots[lv], us[lv] || 0, "slot", lv) + "</div>"; }).join("") +
        '<p class="pnote">Tap a circle when you use a slot. ' + E(s.magic.note || "") + "</p></section>";
    }
    // Power and spell text comes from data/classes.js and data/races.js (ours, not typed by players).
    out += '<section class="pcard2"><h2>Powers</h2>' + s.powers.map(function (p) {
      var key = skey(p.srd || p.fun);
      return '<div class="ppow' + (p.lv > 1 ? " newp" : "") + '"><div class="pp-h"><b>' + E(p.fun) + "</b>" + (p.uses ? pips(p.uses, uu[key] || 0, "use", key) : "") + "</div>" +
        '<div class="pp-k">' + E(p.kind || "") + (p.srd ? " · " + E(p.srd) : "") + '</div><div class="pp-t">' + p.text + "</div></div>";
    }).join("") + "</section>";
    if (s.tips.length) out += '<section class="pcard2 ptips"><h2>Tips</h2><ul>' + s.tips.map(function (t) { return "<li>" + E(t) + "</li>"; }).join("") + "</ul></section>";
    out += '<details class="pcard2"><summary>Things you can do</summary><ul>' + s.canDo.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul></details>";
    out += '<details class="pcard2"><summary>Traits</summary><ul>' + s.traits.map(function (t) { return "<li><b>" + E(t[0]) + ":</b> " + t[1] + "</li>"; }).join("") + "</ul></details>";
    out += '<details class="pcard2"><summary>Gear</summary><p>' + E(s.gear) + "</p></details>";
    out += '<p class="prest pnote">After a long rest (the DM says when), your HP, spell slots and powers come back by themselves.</p>';
    return out;
  }
  function toggleUse(kind, key, i) {
    if (!room) return;
    var cur = D.sheet || {}, grp = kind === "slot" ? "slots" : "uses";
    cur[grp] = cur[grp] || {}; var n = cur[grp][key] || 0;
    cur[grp][key] = i < n ? i : i + 1;            // tap a used one to give it back
    D.sheet = cur; room.set("sheets/" + room.uid, cur); render();
  }
  function changeHp(dir) {
    if (!room) return;
    var h = hpOf(room.uid), n = Math.max(0, Math.min(h.max, h.hp + dir * me.step));
    D.hp[room.uid] = { hp: n }; room.set("hp/" + room.uid, { hp: n }); render();
  }

  /* ---------- rolls ---------- */
  function diceText(r) {
    var parts = r.dice.map(function (d) { return d.rolls.length > 1 ? "rolled " + d.rolls[0] + " and " + d.rolls[1] + ", kept " + d.kept : String(d.kept); });
    return (r.dice.length > 1 && !r.mode ? "[" + parts.join(", ") + "]" : parts.join(", ")) + (r.mod ? " " + OP.sgn(r.mod) : "");
  }
  var popHTML = "", popT = null;
  function popup(label, total, detail, cls) {
    popHTML = '<div class="ppop fresh ' + (cls || "") + '" data-a="closepop"><div class="pp-l">' + E(label) + '</div><div class="pp-v">' + E(String(total)) + '</div><div class="pp-d">' + E(detail) + "</div>" +
      (cls === "nat20" ? '<div class="pp-x">NATURAL 20!</div>' : cls === "nat1" ? '<div class="pp-x">Natural 1...</div>' : "") + "<small>Tap to close</small></div>";
    render(); popHTML = popHTML.replace("ppop fresh ", "ppop ");   // pops in once, not again on every redraw
    clearTimeout(popT); popT = setTimeout(function () { popHTML = ""; render(); }, 6000);
  }
  function sendRoll(label, total, detail) {
    me.rolls.unshift({ label: label, total: total, detail: detail, at: Date.now() }); me.rolls = me.rolls.slice(0, 12); saveMe();
    if (room) room.push("rolls", { uid: room.uid, hero: heroName(room.uid), label: label, detail: detail, total: total, at: room.now() });
  }
  function rollD20(label, mod) {
    var r = OP.rollDice(1, 20, mod, me.mode), lab = label + (r.mode ? (r.mode === "adv" ? " (advantage)" : " (disadvantage)") : "");
    sendRoll(lab, r.total, diceText(r)); popup(lab, r.total, diceText(r), r.nat20 ? "nat20" : r.nat1 ? "nat1" : "");
  }
  function rollExpr(label, expr) { var r = OP.roll(expr); sendRoll(label, r.total, r.detail); popup(label, r.total, r.detail); }

  /* ---------- Dice ---------- */
  function modeBar() {
    return '<div class="pmode">' + [["", "Normal"], ["adv", "Advantage"], ["dis", "Disadvantage"]].map(function (m) {
      return '<button class="' + (me.mode === m[0] ? "on " : "") + (m[0] || "norm") + '" data-a="mode" data-m="' + m[0] + '">' + m[1] + "</button>";
    }).join("") + "</div>";
  }
  function diceHTML() {
    var d = me.dice, adv = me.mode && d.d === 20;
    var hint = !me.mode ? "" : d.d !== 20 ? "Advantage and disadvantage only count for a d20." :
      me.mode === "adv" ? "Rolls two d20s, keeps the higher. Your sheet rolls too." : "Rolls two d20s, keeps the lower. Your sheet rolls too.";
    return '<section class="pcard2 pdicebox"><h2>Roll dice</h2>' + modeBar() + (hint ? '<p class="pnote">' + hint + "</p>" : "") +
      '<div class="pdice">' + [4, 6, 8, 10, 12, 20, 100].map(function (n) { return '<button class="pdie' + (d.d === n ? " on" : "") + (n === 20 ? " d20" : "") + '" data-a="die" data-n="' + n + '">d' + n + "</button>"; }).join("") + "</div>" +
      '<div class="psteps"><div><button data-a="step" data-k="n" data-d="-1" aria-label="One die fewer">−</button><b>' + d.n + '</b><button data-a="step" data-k="n" data-d="1" aria-label="One die more">+</button></div>' +
      '<span class="pdname">d' + d.d + "</span>" +
      '<div><button data-a="step" data-k="mod" data-d="-1" aria-label="Plus less">−</button><b>' + OP.sgn(d.mod) + '</b><button data-a="step" data-k="mod" data-d="1" aria-label="Plus more">+</button></div></div>' +
      '<button class="btn primary big proll" data-a="rolldice">ROLL ' + d.n + "d" + d.d + (d.mod ? OP.sgn(d.mod) : "") + (adv ? (me.mode === "adv" ? " ADV" : " DIS") : "") + "</button></section>" +
      '<section class="pcard2"><h2>My last rolls' + (me.rolls.length ? ' <button class="btn small pclear" data-a="clearmine">Clear</button>' : "") + "</h2>" + (me.rolls.length ? '<ul class="plog">' + me.rolls.map(function (r) {
        return "<li><b>" + E(String(r.total)) + "</b> " + E(r.label) + " <small>" + E(r.detail) + "</small></li>";
      }).join("") + "</ul>" : '<p class="pnote">Nothing rolled yet.</p>') + "</section>";
  }

  /* ---------- Clues ---------- */
  function cluesHTML() {
    var hos = Object.keys(D.handouts || {}).filter(function (k) { return D.handouts[k]; });
    var clues = Object.keys(D.clues || {}).map(function (k) { return D.clues[k]; })
      .filter(function (c) { return c && typeof c.text === "string"; }).sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return (hos.length ? '<section class="pcard2"><h2>Handouts</h2><div class="pchips">' + hos.map(function (id) {
        return '<button class="pchip big" data-a="ho" data-id="' + E(id) + '">📄 ' + E(hoTitle(id)) + "</button>";
      }).join("") + "</div></section>" : "") +
      '<section class="pcard2"><h2>Clue board</h2>' + (clues.length ? '<ul class="pclues">' + clues.map(function (c) { return "<li>" + E(c.text) + "</li>"; }).join("") + "</ul>"
        : '<p class="pnote">No clues yet. When the party finds something, the DM adds it here.</p>') + "</section>";
  }

  /* ---------- Notes ---------- */
  function notesHTML() {
    var list = Object.keys(D.notes).map(function (k) { return D.notes[k]; }).filter(function (m) { return m && typeof m.text === "string"; })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return '<section class="pcard2 pchat"><h2>Secret notes with the DM</h2><p class="pnote">Only you and the DM can see these.</p><div class="pmsgs">' +
      (list.length ? list.map(function (m) { return '<div class="msg ' + (m.from === "p" ? "me" : "them") + '"><div>' + E(m.text) + "</div><small>" + (m.from === "p" ? "You" : "DM") + "</small></div>"; }).join("")
        : '<p class="pnote">No notes yet. Got a sneaky plan? Tell the DM here.</p>') +
      '</div><div class="prow"><input id="noteIn" maxlength="500" placeholder="Write a secret note..." aria-label="Secret note"><button class="btn primary" data-a="note">Send</button></div></section>';
  }
  function sendNote() {
    var el = $("#noteIn"); if (!el || !el.value.trim() || !room) return;
    // Empty the box BEFORE sending: the room can redraw the screen during push(),
    // and the redraw keeps whatever is still in the box.
    var text = el.value.trim().slice(0, 500); el.value = "";
    room.push("notes/" + room.uid, { from: "p", text: text, at: room.now() });
  }

  /* ---------- Handouts (full screen) ---------- */
  // The app carries no story: a handout arrives from the DM (already drawn)
  // only while the DM is showing it, and goes away when it's hidden.
  function hoAt(id) { var h = D.handouts[id]; return h && typeof h === "object" ? h.at || 0 : 0; }
  function hoTitle(id) { var h = D.handouts[id]; return (h && typeof h.t === "string" && h.t) || "Handout"; }
  var openHo = null;
  function openHandout(id) {
    var h = D.handouts[id], html = h && typeof h.html === "string" ? h.html : "";
    if (!html) return;
    openHo = id; var ov = $("#hoView");
    ov.innerHTML = '<div class="ho-bar"><b>' + E(hoTitle(id)) + '</b><button class="btn" data-a="hoclose">Close</button></div><div class="ho-scroll"><div class="ho-pages">' + html + "</div></div>";
    ov.hidden = false; document.body.classList.add("ho-open");
    setTimeout(fitHo, 50);
  }
  // "Level 2!": what changed, on the same full-screen layer as handouts.
  function openLevel(lv) {
    var h = D.heroes[uid()], s = sheet(), old = OP.Rules.build(h, lv - 1);
    if (!s || !old) return;
    var fresh = s.powers.filter(function (p) { return p.lv === lv; });
    var tips = s.tips.filter(function (t) { return old.tips.indexOf(t) < 0; });
    openHo = "_level"; var ov = $("#hoView");
    ov.innerHTML = '<div class="ho-bar"><b>Level up!</b><button class="btn" data-a="hoclose">Close</button></div><div class="ho-scroll"><div class="plevel">' +
      '<div class="plevel-big">LEVEL ' + lv + "!</div><p class=\"plevel-sub\">" + E(heroName(uid())) + " is getting stronger.</p>" +
      "<ul class=\"plevel-list\"><li><b>Max HP: " + old.hp + " → " + s.hp + "</b> (and you're fully rested)</li>" +
      fresh.map(function (p) { return "<li><b>" + E(p.fun) + "</b> <small>" + E(p.kind || "") + "</small><div>" + p.text + "</div></li>"; }).join("") +   // our own data: it has <b> tags
      tips.map(function (t) { return '<li class="plevel-tip">' + E(t) + "</li>"; }).join("") +
      "</ul><p class=\"plevel-sub\">It's all on your Sheet now.</p></div></div>";
    ov.hidden = false; document.body.classList.add("ho-open");
  }
  function fitHo() {
    var pages = $("#hoView .ho-pages"); if (!pages) return;
    pages.style.transform = ""; pages.parentNode.style.height = "";
    var w = pages.scrollWidth, avail = window.innerWidth - 16, sc = Math.min(1.4, avail / w);
    pages.style.transform = "scale(" + sc + ")"; pages.style.transformOrigin = "top left";
    pages.parentNode.style.height = (pages.scrollHeight * sc + 20) + "px";
    pages.style.marginLeft = Math.max(0, (avail - w * sc) / 2) + "px";
  }
  window.addEventListener("resize", function () { if (openHo) fitHo(); });
  function closeHandout() { openHo = null; var ov = $("#hoView"); ov.hidden = true; ov.innerHTML = ""; document.body.classList.remove("ho-open"); }

  /* ---------- menu ---------- */
  function menu() {
    popHTML = '<div class="pmenu-bg" data-a="closepop"><div class="pmenu" data-a="stay"><h2>Menu</h2>' +
      '<a class="btn big" href="player-tutorial.html">How to play</a>' +
      '<button class="btn big" data-a="build">Change my hero</button><button class="btn big" data-a="away">Leave this game</button><button class="btn big" data-a="closepop">Back</button></div></div>';
    render();
  }

  /* ================= clicks ================= */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-a]"); if (!t) return;
    switch (t.getAttribute("data-a")) {
      case "join": join($("#codeIn").value, true); break;
      case "away": popHTML = ""; if (room) room.remove("players/" + room.uid); leave(); screen = "join"; err = ""; joinScreen(); break;
      case "build": popHTML = ""; claimStop(); toBuilder(); break;
      case "claim": claim(t.getAttribute("data-u")); break;
      case "mine": claimStop(); listen(); screen = "main"; heartbeat(); render(); break;
      case "claimcancel": claimStop(); room.remove("players/" + room.uid); pickScreen(); break;
      case "pick": pickScreen(); break;
      case "menu": menu(); break;
      case "tab": me.tab = t.getAttribute("data-t"); if (me.tab === "notes") markRead(); if (me.tab === "clues") cluesRead(); saveMe(); render(); window.scrollTo(0, 0); break;
      case "mode": me.mode = t.getAttribute("data-m"); saveMe(); render(); break;
      case "die": me.dice.d = +t.getAttribute("data-n"); saveMe(); render(); break;
      case "step":
        var k = t.getAttribute("data-k"), d = +t.getAttribute("data-d");
        me.dice[k] = k === "n" ? Math.max(1, Math.min(10, me.dice.n + d)) : Math.max(-10, Math.min(20, me.dice.mod + d)); saveMe(); render(); break;
      case "rolldice":
        var r = OP.rollDice(me.dice.n, me.dice.d, me.dice.mod, me.mode);
        sendRoll(r.label, r.total, diceText(r)); popup(r.label, r.total, diceText(r), r.nat20 ? "nat20" : r.nat1 ? "nat1" : ""); break;
      case "clearmine": me.rolls = []; saveMe(); render(); break;   // only this device's list; the DM's stays
      case "note": sendNote(); break;
      case "ho": openHandout(t.getAttribute("data-id")); break;
      case "hoclose": closeHandout(); break;
      case "roll": rollD20(t.getAttribute("data-l"), parseInt(t.getAttribute("data-m"), 10) || 0); break;
      case "dmg": rollExpr(t.getAttribute("data-l"), t.getAttribute("data-x")); break;
      case "closepop": popHTML = ""; clearTimeout(popT); render(); break;
      case "slot": toggleUse("slot", t.getAttribute("data-k"), +t.getAttribute("data-i")); break;
      case "use": toggleUse("use", t.getAttribute("data-k"), +t.getAttribute("data-i")); break;
      case "hp": changeHp(+t.getAttribute("data-d")); break;
      case "hpstep": me.step = Math.max(1, Math.min(50, me.step + +t.getAttribute("data-d"))); saveMe(); render(); break;
    }
  });

  /* ================= start ================= */
  var qp = /[?&]code=([A-Za-z]{6})(?![A-Za-z])/.exec(location.search);
  if (qp) me.code = qp[1].toUpperCase();
  if (me.code) join(me.code); else joinScreen();
  window.PLAYER = { state: function () { return { me: me, D: D, screen: screen, uid: uid() }; }, room: function () { return room; } };
})();
