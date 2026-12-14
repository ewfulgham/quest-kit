/* =====================================================================
   DM TOOL (dm.html): the DM's screen at the table, on a laptop or iPad.
     - Room: make a code, open or close the game, show the code big.
     - Table: every hero with HP (Hurt/Heal), AC, passive Perception and
       an "online" dot; tap a name for the whole sheet. Players' rolls
       come in on the right.
     - Dice bar (top): the DM's own rolls. These stay on this screen;
       players never see them.
     - Play: the story, scene by scene (read-aloud text, which roll to ask
       for, what to do off script) with one-tap buttons for its clues,
       handouts and monsters. The story file is private (story/ is not in
       the repo): the DM picks it from this computer.
   The DM writes meta and can change anyone's hp/{uid}. Everything else
   here is read from what the players' apps write (see js/sync.js).
     - Combat: turn order (js/fight.js), monsters, HP, Next turn, and
       End the fight, which wakes knocked-out heroes at 1 HP.
     - Long rest for everyone (the players' apps don't have the button).
     - Notes: a secret thread with each player, and the DM's own notes
       (dm/notes: only the DM reads dm/).
     - Clues: the party's clue board, and handouts to show or hide.
     - Coaching cards: short tips when something happens (a fight starts,
       a hero is knocked out, a roll comes in...). "Got it" closes one;
       the Tips switch in the top bar turns them all off.
   ===================================================================== */
(function () {
  "use strict";
  var E = OP.esc, $ = function (s, r) { return (r || document).querySelector(s); };
  var KEY = "questkit.dm.v1", ONLINE_MS = OP.Sync.HEARTBEAT_MS * 2.5;
  var dm = OP.Store.get(KEY, null) || {};
  dm.tab = dm.tab || "table"; dm.step = dm.step || 1; dm.readP = dm.readP || {}; dm.coach = dm.coach || { off: false, never: {} };
  function saveDm() { OP.Store.set(KEY, dm); }

  var room = null, offs = [], D = { meta: null, heroes: {}, hp: {}, sheets: {}, players: {}, rolls: {}, combat: {}, dm: {}, clues: {}, notes: {}, handouts: {}, approved: {} };
  var view = $("#view"), modal = $("#modal"), openSheet = null, roomBox = false;

  /* ---------- reading the room ---------- */
  function heroIds() {
    return Object.keys(D.heroes).filter(function (u) { return sheetOf(u) && ready(u); })
      .sort(function (a, b) { return heroName(a).localeCompare(heroName(b)); });
  }
  // The party's level (meta.level, 1-3). Everyone levels up together.
  function partyLevel() { var l = D.meta && D.meta.level; return l === 2 || l === 3 ? l : 1; }
  function sheetOf(u) { return D.heroes[u] ? OP.Rules.build(D.heroes[u], partyLevel()) : null; }
  // Heroes made from scratch play once the DM approves them (OP.Rules.ready).
  function ready(u) { return OP.Rules.ready(D.heroes[u], D.approved[u]); }
  function sentBack(u) { var a = D.approved[u], h = D.heroes[u]; return !!(a && h && a.ok === false && a.at === h.at); }
  function toReview() {
    return Object.keys(D.heroes).filter(function (u) { return D.heroes[u] && D.heroes[u].cls === "custom" && !ready(u); })
      .sort(function (a, b) { return (D.heroes[a].at || 0) - (D.heroes[b].at || 0); });
  }
  function levelUp() {
    // Up a level, then a full rest so the new max HP and slots start full.
    room.update("meta", { level: Math.min(3, partyLevel() + 1) });
    heroIds().forEach(function (x) { room.remove("sheets/" + x); room.remove("hp/" + x); });
  }
  function levelBtn(where) {
    if (partyLevel() >= 3 || !heroIds().length || fight()) return "";
    return '<button class="btn primary" data-a="levelup" id="levelUp' + where + '">Level up the party (to ' + (partyLevel() + 1) + ")</button>";
  }
  function heroName(u) { var h = D.heroes[u]; return h && typeof h.name === "string" && h.name ? h.name : "?"; }
  // Same rule as the player app: stored HP is only the current number, max comes from the sheet.
  function hpOf(u) {
    var s = sheetOf(u), max = s ? s.hp : 1, v = D.hp[u] && D.hp[u].hp;
    return { hp: typeof v === "number" && v >= 0 ? Math.min(v, max) : max, max: max };
  }
  function online(u) { var p = D.players[u]; return !!(p && +p.seen && room && room.now() - p.seen < ONLINE_MS); }
  // Passive Perception: 10 + the Perception bonus (the ability modifier if not trained).
  function passive(s) {
    var p = (s.skills || []).filter(function (k) { return k[0] === "Perception"; })[0];
    return 10 + (p ? p[1] : OP.mod(s.abil.wis));
  }

  /* ---------- signing in (live play only) ---------- */
  // With Firebase set up, the DM signs in with Google, and the security rules
  // let only accounts listed under dms/ run games. Test mode skips all this.
  var F = OP.Sync.firebase, auth = F ? "checking" : "dm", user = null, authErr = "";   // checking | out | notdm | dm
  function authHTML() {
    var box = function (h) { return '<div class="qtable"><div class="tcard center dmstart">' + h + "</div></div>"; };
    if (auth === "checking") return box("<p>Checking sign-in...</p>");
    if (auth === "out") return box("<h2>Sign in</h2><p>Sign in with the DM's Google account to run games.</p>" +
      '<button class="btn primary big" data-a="signin" id="signIn">Sign in with Google</button><p id="authErr" class="dmerr">' + E(authErr) + "</p>" +
      '<p class="muted">Players: you\'re in the wrong place. Your app is player.html.</p>');
    return box("<h2>Not a DM account yet</h2><p>This Google account can't run games. If you <b>are</b> the DM setting up, this is your <b>DM ID</b>. " +
      "Add it in the Firebase console: Realtime Database, Data tab, under <b>dms</b>, with the value <b>true</b>. Then reload this page.</p>" +
      '<p class="dmcode" id="dmUid">' + E(user ? user.uid : "") + '</p><p><button class="btn" data-a="copyuid">Copy</button> <button class="btn" data-a="signout" id="signOutBtn">Sign out</button></p>' +
      '<p class="muted">It\'s a random ID, not your email.</p><p id="authErr" class="dmerr">' + E(authErr) + "</p>");
  }
  function openSaved() { if (dm.code) use(dm.code).catch(function () { render(); }); else render(); }
  function onUser(u) {
    if (u && user && u.uid === user.uid && auth !== "checking" && auth !== "out") return;   // the same sign-in, reported twice
    user = u;
    if (!u) { auth = "out"; if (room) { offs.forEach(function (f) { f(); }); offs = []; room.close(); room = null; } render(); return; }
    F.db().ref("dms/" + u.uid).once("value").then(function (snap) {
      if (snap.val() !== true) { auth = "notdm"; render(); return; }
      auth = "dm"; authErr = "";
      vaultPull();
      OP.Sync.sweep(OP.Sync.KEEP_DAYS, dm.code).then(function (gone) { if (gone.length && window.console) console.info("Quest Kit: removed " + gone.length + " rooms unused for 30 days"); },
        function (e) { if (window.console) console.warn("Quest Kit: room cleanup failed", e && e.code); });
      openSaved();
    }, function (e) { auth = "notdm"; authErr = "Couldn't check this account (" + (e && (e.code || e.message) || "error") + ")."; render(); });
  }
  function signOut() {
    // Signing out also forgets the story on this computer (it's still in the vault).
    story = null; dm.sceneId = null; saveDm();
    try { localStorage.removeItem(STORY_KEY); } catch (e) { /* blocked: nothing saved anyway */ }
    F.signOut().then(function () { location.reload(); }, function () { location.reload(); });
  }

  /* ---------- room ---------- */
  function use(code) {
    code = OP.Sync.cleanCode(code);
    if (code.length !== OP.Sync.CODE_LEN) return Promise.reject(new Error("bad code"));
    return OP.Sync.open(code).then(function (r) {
      offs.forEach(function (f) { f(); }); offs = []; if (room) room.close();
      room = r; dm.code = code; saveDm();
      if (F) OP.Sync.touch(code).catch(function (e) { if (window.console) console.warn("Quest Kit: couldn't mark the room as used", e && e.code); });
      // Tips are for what happens from now on, not what was already in the room.
      live = false; cards = []; setTimeout(function () { if (room === r) live = true; }, 1500);
      Object.keys(D).forEach(function (p) {
        offs.push(room.on(p, function (v) {
          var old = D[p];
          D[p] = v && typeof v === "object" ? v : (p === "meta" ? null : {});
          watch(p, old || {}, D[p]); render();
        }));
      });
      return room;
    });
  }
  // Go to a room the DM already made, by its code. Checks it exists first,
  // so a typo doesn't make an empty room. Doesn't open or close it.
  function goRoom(code, err) {
    code = OP.Sync.cleanCode(code);
    var say = function (m) { var el = $(err); if (el) el.textContent = m; };
    if (code.length !== OP.Sync.CODE_LEN) { say("A room code is 6 letters."); return Promise.reject(new Error("bad code")); }
    if (room && room.code === code) { closeModal(); return Promise.resolve(room); }
    say("Looking for room " + code + "...");
    return OP.Sync.open(code).then(function (r) {
      return r.once("meta").then(function (m) { r.close(); return m; }, function (e) { r.close(); throw e; });
    }).then(function (m) {
      if (!m) { say("No game with the code " + code + ". Check the letters."); throw new Error("no room"); }
      closeModal();
      return use(code);
    }, function (e) { say("Couldn't open room " + code + " (" + (e && (e.code || e.message) || "error") + ")."); throw e; });
  }
  function openRoom() { return room.update("meta", { open: true, created: (D.meta && D.meta.created) || room.now() }); }
  function newGame() {
    var lv = partyLevel();     // the party keeps its level in the next town
    use(OP.Sync.newCode()).then(function () { return room.set("meta", { open: true, created: room.now(), level: lv }); }).then(function () { roomModal(); });
  }

  /* ---------- screens ---------- */
  var TABS = [["play", "Play"], ["table", "Table"], ["combat", "Combat"], ["notes", "Notes"], ["clues", "Clues"]];
  function render() {
    renderChip();
    var c = fight();
    if (room && dm.tab === "notes" && dm.thread && heroIds().indexOf(dm.thread) >= 0) markRead(dm.thread);   // before the tab count is drawn
    $("#tabs").innerHTML = room ? TABS.map(function (t) {
      return '<button class="' + (dm.tab === t[0] ? "on" : "") + '" data-a="tab" data-t="' + t[0] + '">' + t[1] +
        (t[0] === "combat" && c ? ' <i class="tabwarn" title="A fight is on">' + (c.round || 1) + "</i>" : "") +
        (t[0] === "notes" && unreadAll() ? ' <i class="tabwarn" title="New notes from players">' + unreadAll() + "</i>" : "") + "</button>";
    }).join("") : "";
    if (auth !== "dm" || !room) { view.innerHTML = auth !== "dm" ? authHTML() : startHTML(); return; }
    if (c) syncFight(c);
    // Redraws come with every room change: keep what the DM is typing.
    var y = window.scrollY, keep = {}, focus = document.activeElement && view.contains(document.activeElement) ? document.activeElement.id : "";
    Array.prototype.forEach.call(view.querySelectorAll("input[id], textarea[id]"), function (el) { if (el.getAttribute("data-init") === null || el.id === focus) keep[el.id] = el.value; });
    view.innerHTML = ({ play: playHTML, combat: combatHTML, notes: notesHTML, clues: cluesHTML }[dm.tab] || tableHTML)();
    var ms = $(".pmsgs", view); if (ms) ms.scrollTop = ms.scrollHeight;
    Object.keys(keep).forEach(function (id) { var el = document.getElementById(id); if (el) el.value = keep[id]; });
    if (focus && document.getElementById(focus)) document.getElementById(focus).focus();
    window.scrollTo(0, y);
    if (openSheet) sheetModal(openSheet);
    if (roomBox) roomModal();
    coachDraw();
  }
  function renderChip() {
    var c = $("#roomChip");
    c.hidden = !room;
    if (!room) return;
    var open = !!(D.meta && D.meta.open);
    c.className = "dmroom" + (open ? "" : " off");
    c.setAttribute("data-a", "roommodal");
    c.innerHTML = "Room <b>" + E(room.code) + "</b> · " + (open ? "open" : "closed");
  }

  function startHTML() {
    return '<div class="qtable"><div class="tcard center dmstart"><h2>Start a game</h2>' +
      "<p>The app makes a room code. Players type it into their app to join.</p>" +
      '<button class="btn primary big" data-a="newgame">Start a new game</button>' +
      '<p class="muted">Going back to a game you already started?</p>' +
      '<div class="row dmjoin"><input id="codeIn" maxlength="6" placeholder="ABCDEF" aria-label="Room code" value="' + E(dm.code || "") + '">' +
      '<button class="btn" data-a="reopen">Go back to it</button></div><p id="startErr" class="dmerr"></p></div></div>';
  }

  function tableHTML() {
    var ids = heroIds(), open = D.meta && D.meta.open;
    var party = ids.length ? '<div class="qhp">' + ids.map(heroCard).join("") + "</div>"
      : '<div class="dmempty"><p>No heroes yet.</p><p>Players open the player app and type <b class="dmcode">' + E(room.code) + "</b></p>" +
        (open ? "" : '<p class="dmerr">The room is closed, so nobody can join. <button class="btn small" data-a="open">Open it</button></p>') + "</div>";
    return '<div class="qtable"><div class="qgrid">' +
      '<section class="qsec"><div class="qsec-h"><h3>Party</h3>' + stepHTML() + "</div>" + claimsHTML() + reviewsHTML() + party +
      (ids.length && !fight() ? '<div class="dmrest"><button class="btn" data-a="restall" id="restAll">Long rest for everyone</button>' +
        '<span class="muted small">Full HP, spell slots and powers back. After a night\'s sleep, not in the middle of things.</span></div>' +
        '<div class="dmrest">' + levelBtn("T") + '<span class="muted small">Party level ' + partyLevel() + ". Level up at the end of a story (" + (partyLevel() >= 3 ? "3 is the top level for now" : "it includes a long rest") + ").</span></div>" : "") + "</section>" +
      '<section class="qsec"><div class="qsec-h"><h3>Players\' rolls</h3>' + (Object.keys(D.rolls).length ? '<button class="btn small" data-a="clearrolls">Clear rolls</button>' : "") + "</div>" + rollsHTML() + "</section>" +
      "</div></div>";
  }
  function stepHTML() {
    return '<div class="qstep" role="group" aria-label="How much to hurt or heal">' + [1, 2, 5, 10].map(function (n) {
      return '<button class="' + (dm.step === n ? "on" : "") + '" data-a="step" data-n="' + n + '">' + n + "</button>";
    }).join("") + "</div>";
  }
  function heroCard(u) {
    var s = sheetOf(u), h = hpOf(u), pct = Math.round(100 * h.hp / h.max), on = online(u);
    return '<div class="qhero dmhero' + (h.hp === 0 ? " down" : "") + '">' +
      '<button class="dmname" data-a="sheet" data-u="' + E(u) + '"><i class="dmdot' + (on ? " on" : "") + '" title="' + (on ? "App open" : "App not open") + '"></i>' + E(heroName(u)) + "</button>" +
      '<div class="dmsub">' + E(s.race + " " + s.cls + " · Level " + s.level) + "</div>" +
      '<div class="qh-hp"><b>' + h.hp + "</b> / " + h.max + " HP</div>" +
      '<div class="hpbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="dmstats"><span>AC <b>' + s.ac + '</b></span><span title="Passive Perception: they notice anything hidden with a DC this high or lower, without rolling">Notices <b>' + passive(s) + "</b></span></div>" +
      (h.hp === 0 ? '<div class="qh-down">Knocked out (not dead). Back at 1 HP after the fight.</div>' : "") +
      '<div class="qh-btns"><button class="qbtn hurt" data-a="hp" data-u="' + E(u) + '" data-d="-1" aria-label="Hurt ' + E(heroName(u)) + " by " + dm.step + '">−' + dm.step + "</button>" +
      '<button class="qbtn heal" data-a="hp" data-u="' + E(u) + '" data-d="1" aria-label="Heal ' + E(heroName(u)) + " by " + dm.step + '">+' + dm.step + "</button></div></div>";
  }
  function ago(t) {
    var s = Math.max(0, Math.round((room.now() - t) / 1000));
    return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : Math.floor(s / 3600) + " h ago";
  }
  function rollsHTML(n) {
    var rs = Object.keys(D.rolls).map(function (k) { return D.rolls[k]; })
      .filter(function (r) { return r && typeof r.label === "string" && +r.at; })
      .sort(function (a, b) { return b.at - a.at; }).slice(0, n || 30);
    if (!rs.length) return '<p class="muted">Nothing yet. When a player taps a roll in their app, it shows here.</p>';
    return '<ul class="dmrolls">' + rs.map(function (r) {
      return "<li><b class=\"dmtot\">" + E(String(r.total)) + '</b><div><div><b>' + E(String(r.hero || "?")) + "</b> " + E(r.label) + "</div><small>" +
        E(String(r.detail || "")) + " · " + ago(r.at) + "</small></div></li>";
    }).join("") + "</ul>";
  }

  /* ---------- combat ---------- */
  // Monsters' numbers live in dm/fight/{id} { ac, hp, max }: only the DM sees
  // them. Players see names and turn order (combat, js/fight.js).
  function fight() { return D.combat && D.combat.on ? D.combat : null; }
  function mons() { return (D.dm && D.dm.fight && typeof D.dm.fight === "object") ? D.dm.fight : {}; }
  // A player's Initiative roll, with or without advantage: "Initiative (advantage)".
  function isInit(label) { return typeof label === "string" && /^Initiative( \(|$)/.test(label); }
  function canAct(e) { return e.hero ? hpOf(e.hero).hp > 0 : true; }
  // Heroes who join mid-fight are added, and a player's Initiative roll
  // (made after the fight started) fills in their number.
  function syncFight(c) {
    var o = c.order || {}, rolls = Object.keys(D.rolls).map(function (k) { return D.rolls[k]; });
    heroIds().forEach(function (u) {
      var id = "h_" + u;
      if (!o[id]) { room.set("combat/order/" + id, { name: heroName(u), hero: u, init: null }); return; }
      if (typeof o[id].init === "number") return;
      var r = rolls.filter(function (x) { return x && x.uid === u && isInit(x.label) && +x.at >= +c.started && typeof x.total === "number"; })
        .sort(function (a, b) { return b.at - a.at; })[0];
      if (r) room.set("combat/order/" + id + "/init", r.total);
    });
  }
  function startFight() {
    var order = {};
    heroIds().forEach(function (u) { order["h_" + u] = { name: heroName(u), hero: u, init: null }; });
    room.remove("dm/fight");
    room.set("combat", { on: true, started: room.now(), round: 1, cur: null, order: order });
  }
  function nextTurn() {
    var c = fight(), list = OP.Fight.order(c), n = OP.Fight.next(list, c.cur, canAct);
    if (!n) return;
    room.update("combat", { cur: n.id, round: (c.round || 1) + (n.wrapped ? 1 : 0) });
  }
  /* Fight history: a summary of each fight, saved on this computer when the
     fight ends (the last 30). While a fight is on, dm.fightLog notes who got
     knocked out and which monsters were taken out, since the room forgets. */
  function fightLog(c) {
    if (!dm.fightLog || dm.fightLog.started !== c.started) dm.fightLog = { started: c.started, ko: [], gone: [] };
    return dm.fightLog;
  }
  function fightNote(kind, name) {
    var c = fight(); if (!c) return;
    var l = fightLog(c);
    if (l[kind].indexOf(name) < 0) l[kind].push(name);
    saveDm();
  }
  function sceneTitle() {
    var sc = story && dm.sceneId ? scenes().filter(function (x) { return x.id === dm.sceneId; })[0] : null;
    return sc && str(sc.title) ? sc.title : "";
  }
  function saveFight() {
    var c = fight(); if (!c) return;
    var M = mons(), log = fightLog(c);
    var who = OP.Fight.order(c).map(function (e) {
      if (e.hero) { var h = hpOf(e.hero); return { n: e.name, hero: true, init: e.init, hp: h.hp, max: h.max, down: h.hp === 0 || log.ko.indexOf(e.name) >= 0 }; }
      var m = M[e.id] || {};
      return { n: e.name, init: e.init, hp: +m.hp || 0, max: +m.max || 0, down: !!e.out || +m.hp === 0 };
    });
    var rec = { at: room.now(), started: +c.started || room.now(), rounds: c.round || 1, code: room.code, scene: sceneTitle(), who: who, gone: log.gone.slice() };
    dm.fights = [rec].concat(Array.isArray(dm.fights) ? dm.fights : []).slice(0, 30);
    dm.fightLog = null; openFight = 0; saveDm();
  }
  var openFight = -1;
  function pastFightsHTML() {
    var l = Array.isArray(dm.fights) ? dm.fights : [];
    if (!l.length) return "";
    var when = function (t) { var d = new Date(t); return d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    return '<section class="qsec dmpast"><div class="qsec-h"><h3>Past fights</h3><button class="btn small" data-a="fightsclear">Clear all</button></div><ul>' + l.map(function (f, i) {
      var mins = Math.max(1, Math.round(((+f.at || 0) - (+f.started || 0)) / 60000)), heroes = (f.who || []).filter(function (x) { return x.hero; }), foes = (f.who || []).filter(function (x) { return !x.hero; });
      var head = '<button class="dmpast-h" data-a="fightopen" data-i="' + i + '" aria-expanded="' + (openFight === i) + '"><b>' + E(when(f.at)) + "</b><span>" + (f.rounds || 1) + " round" + (f.rounds === 1 ? "" : "s") + " · " + mins + " min" +
        " · " + foes.filter(function (x) { return x.down; }).length + " of " + foes.length + " monsters defeated" + (f.scene ? " · " + E(f.scene) : "") + "</span></button>";
      if (openFight !== i) return "<li>" + head + "</li>";
      return "<li>" + head + '<table class="dmorder"><thead><tr><th>Init</th><th>Who</th><th>HP at the end</th></tr></thead><tbody>' + (f.who || []).map(function (x) {
        return '<tr class="' + (x.down ? "out" : "") + '"><td>' + (typeof x.init === "number" ? x.init : "?") + '</td><td class="dmwho"><b>' + E(String(x.n)) + "</b><small>" + (x.hero ? "Hero" : "Monster") +
          (x.down ? (x.hero ? " · knocked out (woke at 1 HP)" : " · defeated") : "") + "</small></td><td>" + x.hp + " / " + x.max + "</td></tr>";
      }).join("") + "</tbody></table>" +
        (f.gone && f.gone.length ? '<p class="muted small">Taken out of the fight: ' + E(f.gone.join(", ")) + "</p>" : "") +
        '<p class="muted small">Room ' + E(String(f.code || "")) + ". " + heroes.length + " hero" + (heroes.length === 1 ? "" : "es") + ".</p></li>";
    }).join("") + "</ul></section>";
  }
  function endFight() {
    saveFight();
    // The house rule: nobody dies. Knocked-out heroes wake up at 1 HP.
    OP.Fight.order(fight()).forEach(function (e) { if (e.hero && D.heroes[e.hero] && hpOf(e.hero).hp === 0) room.set("hp/" + e.hero, { hp: 1 }); });
    room.remove("combat"); room.remove("dm/fight");
  }
  function addMonsters() {
    var name = $("#mName").value.trim().slice(0, 40), n = parseInt($("#mCount").value, 10) || 1;
    var ac = parseInt($("#mAc").value, 10), hp = parseInt($("#mHp").value, 10), mod = parseInt($("#mInit").value, 10) || 0;
    var err = !name ? "Give the monster a name." : !(ac >= 1 && ac <= 30) ? "AC is a number from 1 to 30." : !(hp >= 1 && hp <= 999) ? "HP is a number from 1 to 999." : !(n >= 1 && n <= 8) ? "Add 1 to 8 at a time." : "";
    $("#mErr").textContent = err;
    if (err) return;
    addGroup(name, n, ac, hp, mod, "");
    $("#mName").value = ""; $("#mCount").value = "1";
  }
  function addGroup(name, n, ac, hp, mod, atk) {
    // Same name twice: number them (Goblin 1, Goblin 2...), carrying on from any already in the fight.
    var have = OP.Fight.order(fight()).filter(function (e) { return !e.hero && (e.name === name || e.name.indexOf(name + " ") === 0); }).length;
    for (var i = 0; i < n; i++) {
      var id = "m_" + OP.Sync.newKey(), label = n > 1 || have ? name + " " + (have + i + 1) : name;
      room.set("dm/fight/" + id, { ac: ac, hp: hp, max: hp, atk: atk || null });
      room.set("combat/order/" + id, { name: label, init: OP.rollDice(1, 20, mod).total });
    }
  }

  function combatHTML() {
    var c = fight();
    if (!c) return '<div class="qtable"><div class="tcard center dmstart"><h2>Combat</h2>' +
      "<p>Start a fight when the action begins. The whole party joins in, and you add the monsters.</p>" +
      (heroIds().length ? '<button class="btn primary big" data-a="fightstart">Start a fight</button>' : '<p class="muted">No heroes in the room yet.</p>') + "</div>" + pastFightsHTML() + "</div>";
    var list = OP.Fight.order(c), M = mons(), now = list.filter(function (e) { return e.id === c.cur; })[0];
    var waiting = list.filter(function (e) { return e.hero && e.init === null; }).map(function (e) { return e.name; });
    var nx = OP.Fight.next(list, c.cur, canAct);
    var rows = list.map(function (e) {
      var m = M[e.id] || {}, h = e.hero ? hpOf(e.hero) : { hp: +m.hp || 0, max: +m.max || 0 };
      var down = e.hero ? h.hp === 0 : e.out, ac = e.hero ? (sheetOf(e.hero) || {}).ac : m.ac;
      return '<tr class="' + (e.id === c.cur ? "now" : "") + (down ? " out" : "") + '">' +
        '<td class="dmini"><input id="init_' + E(e.id) + '" data-init="' + E(e.id) + '" type="number" value="' + (e.init === null ? "" : e.init) + '" placeholder="?" aria-label="Initiative for ' + E(e.name) + '"></td>' +
        '<td class="dmwho">' + (e.id === c.cur ? '<span class="dmarrow">Now</span>' : "") + "<b>" + E(e.name) + "</b><small>" + (e.hero ? "Hero" : "Monster") +
        (down ? (e.hero ? " · knocked out" : " · defeated") : "") + (e.init === null && e.hero ? " · hasn't rolled" : "") + "</small>" +
        (!e.hero && typeof m.atk === "string" && m.atk ? '<small class="dmatk">' + E(m.atk) + "</small>" : "") + "</td>" +
        "<td>AC <b>" + E(String(ac == null ? "?" : ac)) + "</b></td>" +
        '<td class="dmhpc"><b>' + h.hp + "</b> / " + h.max + "</td>" +
        '<td class="dmhpb"><button class="qbtn hurt" data-a="fhp" data-id="' + E(e.id) + '" data-d="-1">−' + dm.step + '</button><button class="qbtn heal" data-a="fhp" data-id="' + E(e.id) + '" data-d="1">+' + dm.step + "</button></td>" +
        "<td>" + (e.hero ? "" : '<button class="mini" data-a="monrm" data-id="' + E(e.id) + '" aria-label="Take ' + E(e.name) + ' out of the fight">Remove</button>') + "</td></tr>";
    }).join("");
    return '<div class="qtable"><div class="dmfight-h"><div><h2>Round ' + (c.round || 1) + "</h2><p>" +
      (now ? "Now: <b>" + E(now.name) + "</b>" + (nx && nx.id !== now.id ? " · next: " + E(list.filter(function (e) { return e.id === nx.id; })[0].name) : "")
        : "Everyone rolls initiative, then tap <b>First turn</b>.") + "</p></div>" +
      '<div class="dmfight-btns">' + stepHTML() +
      '<button class="btn primary big" data-a="nextturn"' + (nx ? "" : " disabled") + ">" + (c.cur ? "Next turn" : "First turn") + "</button>" +
      '<button class="btn danger" data-a="fightend" id="fightEnd">End the fight</button></div></div>' +
      (waiting.length ? '<p class="dmwait">Waiting for initiative from <b>' + E(waiting.join(", ")) + "</b>. They tap Initiative in their app, or you type their number in the box.</p>" : "") +
      '<table class="dmorder"><thead><tr><th>Init</th><th>Who</th><th></th><th>HP</th><th></th><th></th></tr></thead><tbody>' + rows + "</tbody></table>" +
      '<div class="qsec dmfightrolls"><h3>Players\' rolls</h3>' + rollsHTML(8) + "</div>" +
      '<div class="qsec dmadd"><h3>Add monsters</h3><div class="dmadd-row">' +
      '<label>Name<input id="mName" maxlength="40" placeholder="Goblin"></label>' +
      '<label>How many<input id="mCount" type="number" min="1" max="8" value="1"></label>' +
      '<label>AC<input id="mAc" type="number" min="1" max="30" placeholder="15"></label>' +
      '<label>HP<input id="mHp" type="number" min="1" max="999" placeholder="7"></label>' +
      '<label>Initiative bonus<input id="mInit" type="number" min="-5" max="10" value="0"></label>' +
      '<button class="btn primary" data-a="monadd">Add</button></div><p id="mErr" class="dmerr"></p>' +
      '<p class="muted small">The app rolls their initiative. AC and HP stay on your screen: players only see names and whose turn it is.</p></div></div>';
  }

  /* ---------- story (Play tab) ---------- */
  // A story file (see data/sample-story.json for a small one):
  //   { app: "questkit-story", version, id, title, summary,
  //     people: [{ name, wants, play }], clues: [{ id, text }],
  //     handouts: [{ id, t, html }],
  //     monsters: { key: { name, ac, hp, init, atk, note } },
  //     scenes: [{ id, title, kind: "action"|"thinking", time, goal, read: [], do: [],
  //                rolls: [{ skill, dc, why, yes, no }], clues: [ids], handouts: [ids],
  //                fight: [{ m: monster key, n }], offscript: [] }],
  //     offscript: [] }
  // All text is shown as plain text. Only a handout's html is HTML: it's the
  // page the players see. The file stays on this computer (localStorage).
  var STORY_KEY = "questkit.story.v1", story = null;
  function str(v) { return typeof v === "string" ? v : ""; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function okStory(b) { return b && typeof b === "object" && b.app === "questkit-story" && arr(b.scenes).some(function (s) { return s && typeof s.id === "string" && s.id; }) ? b : null; }
  function readStory(text) { try { return okStory(JSON.parse(text)); } catch (e) { return null; } }
  try { story = readStory(localStorage.getItem(STORY_KEY) || ""); } catch (e) { story = null; }
  // Live play: the story also goes in the DM's private vault in Firebase, so it's
  // there on any computer where the DM signs in. The vault copy wins.
  function vaultPush(text) {
    if (!F || auth !== "dm") return;
    F.db().ref("vault/story").set({ text: text, at: F.now() }).catch(function (e) {
      var el = $("#storyErr"); if (el) el.textContent = "Couldn't save the story in your vault (" + (e && e.code || "error") + ").";
      if (window.console) console.warn("Quest Kit: story vault upload failed", e && e.code);
    });
  }
  function vaultPull() {
    F.db().ref("vault/story").once("value").then(function (snap) {
      var v = snap.val(), local = null;
      try { local = localStorage.getItem(STORY_KEY); } catch (e) { local = null; }
      if (v && typeof v.text === "string") { if (v.text !== local && setStory(v.text)) render(); }
      else if (story && local) vaultPush(local);                 // first sign-in with a story already picked here
    }, function (e) { if (window.console) console.warn("Quest Kit: couldn't read the story vault", e && e.code); });
  }
  function setStory(text) {
    var b = readStory(text);
    if (!b) return false;
    try { localStorage.setItem(STORY_KEY, text); } catch (e) { /* blocked or too big: it still works until a reload */ }
    story = b; dm.sceneId = null; saveDm(); return true;
  }
  function scenes() { return arr(story.scenes).filter(function (s) { return s && typeof s === "object" && str(s.id); }); }
  function storyClue(id) { return arr(story.clues).filter(function (c) { return c && c.id === id && str(c.text); })[0]; }
  function storyMon(key) { var m = story.monsters && typeof story.monsters === "object" && story.monsters.hasOwnProperty(key) ? story.monsters[key] : null; return m && str(m.name) && +m.ac > 0 && +m.hp > 0 ? m : null; }
  function paras(list) { return arr(list).filter(str).map(function (t) { return "<p>" + E(t) + "</p>"; }).join(""); }
  function bullets(list) { var l = arr(list).filter(str); return l.length ? "<ul>" + l.map(function (t) { return "<li>" + E(t) + "</li>"; }).join("") + "</ul>" : ""; }

  function playHTML() {
    if (!story) return '<div class="qtable"><div class="tcard center dmstart"><h2>Load your story</h2>' +
      "<p>Pick the story file Claude made for you (for example <b>town1.json</b> in the story folder). " +
      (F ? "It's kept in your private DM vault, so it's there on any computer where you sign in." : "It stays on this computer (test mode).") +
      " Players only see a clue or handout when you tap to show it.</p>" +
      '<input type="file" id="storyFile" accept=".json,application/json" aria-label="Story file"><p id="storyErr" class="dmerr"></p>' +
      '<p class="muted">Just trying things out? <button class="btn small" data-a="storysample">Load the sample story</button></p></div></div>';
    var list = scenes(), cur = dm.sceneId, i = -1;
    list.forEach(function (sc, n) { if (sc.id === cur) i = n; });
    if (cur !== "_about" && i < 0) { i = 0; cur = list[0].id; }
    var nav = '<button class="navitem boardnav' + (cur === "_about" ? " on" : "") + '" data-a="scene" data-id="_about"><span>About this story</span></button><ol class="navlist dmscenes">' +
      list.map(function (sc, n) {
        return '<li><button class="navitem' + (n === i && cur !== "_about" ? " on" : "") + '" data-a="scene" data-id="' + E(str(sc.id)) + '"><span>' + (n + 1) + ". " + E(str(sc.title)) + "</span><small>" + E(str(sc.kind)) + "</small></button></li>";
      }).join("") + "</ol>";
    return '<div class="play"><nav class="pnav" aria-label="Scenes"><h3 class="dmstitle">' + E(str(story.title)) + "</h3>" + nav + "</nav>" +
      '<div class="stage">' + (cur === "_about" ? aboutHTML() : sceneHTML(list[i], i, list.length)) + "</div></div>";
  }
  function aboutHTML() {
    var people = arr(story.people).filter(function (p) { return p && str(p.name); });
    return '<div class="scene-card"><h2>' + E(str(story.title)) + "</h2>" + paras([story.summary]) +
      (people.length ? '<h3>People</h3><table class="dmpeople"><thead><tr><th>Who</th><th>Wants</th><th>How to play them</th></tr></thead><tbody>' +
        people.map(function (p) { return "<tr><td><b>" + E(p.name) + "</b></td><td>" + E(str(p.wants)) + "</td><td>" + E(str(p.play)) + "</td></tr>"; }).join("") + "</tbody></table>" : "") +
      (arr(story.offscript).length ? "<h3>If they go off script</h3>" + bullets(story.offscript) : "") +
      '<div class="actions"><button class="btn danger" data-a="storyclear" id="storyClear">Load a different story</button></div></div>';
  }
  function sceneHTML(sc, i, n) {
    var clues = arr(sc.clues).map(storyClue).filter(Boolean);
    var hos = arr(sc.handouts).map(function (id) { return handoutList().filter(function (h) { return h.id === id; })[0]; }).filter(Boolean);
    var fights = arr(sc.fight).filter(function (f) { return f && storyMon(f.m) && +f.n >= 1; });
    var rolls = arr(sc.rolls).filter(function (r) { return r && str(r.skill); });
    var taps = (clues.length ? "<h3>Clues</h3><ul class=\"dmclues\">" + clues.map(function (c) {
        var on = !!D.clues["s_" + c.id];
        return "<li><span>" + E(c.text) + "</span>" + (on ? '<b class="dmshowing">On the board</b>' : '<button class="btn small primary" data-a="sclue" data-id="' + E(c.id) + '">Add to clue board</button>') + "</li>";
      }).join("") + "</ul>" : "") +
      (hos.length ? "<h3>Handouts</h3><ul class=\"dmclues\">" + hos.map(function (h) {
        var on = !!D.handouts[h.id];
        return "<li><span>" + E(str(h.t)) + "</span>" + (on ? '<button class="btn small" data-a="hohide" data-id="' + E(h.id) + '">Hide</button>' : '<button class="btn small primary" data-a="hoshow" data-id="' + E(h.id) + '">Show to players</button>') + "</li>";
      }).join("") + "</ul>" : "") +
      (fights.length ? "<h3>Fight</h3><ul class=\"dmclues\">" + fights.map(function (f, k) {
        var m = storyMon(f.m);
        return "<li><span><b>" + (+f.n) + " × " + E(m.name) + "</b> · AC " + (+m.ac) + ", " + (+m.hp) + " HP" + (str(m.atk) ? ", " + E(m.atk) : "") + (str(m.note) ? '<br><small class="muted">' + E(m.note) + "</small>" : "") + "</span>" +
          '<button class="btn small primary" data-a="sfight" data-k="' + k + '">' + (fight() ? "Add to the fight" : "Start this fight") + "</button></li>";
      }).join("") + "</ul>" : "");
    var found = arr(story.clues).filter(function (c) { return c && D.clues["s_" + c.id]; }).length;
    return '<div class="scene-card"><div class="dmsc-top"><span>Scene ' + (i + 1) + " of " + n + "</span>" + (str(sc.kind) ? '<span class="dmkind ' + E(sc.kind) + '">' + E(sc.kind) + "</span>" : "") + (str(sc.time) ? "<span>about " + E(sc.time) + "</span>" : "") +
      (arr(story.clues).length ? '<span class="dmfound">Clues found: ' + found + " of " + arr(story.clues).length + "</span>" : "") + "</div>" +
      "<h2>" + E(str(sc.title)) + "</h2>" + (str(sc.goal) ? '<p class="dmgoal"><b>The point of this scene:</b> ' + E(sc.goal) + "</p>" : "") +
      (arr(sc.read).length ? '<div class="dmread"><div class="dmread-h">Read aloud</div>' + paras(sc.read) + "</div>" : "") +
      (arr(sc.do).length ? "<h3>What to do</h3>" + bullets(sc.do) : "") +
      (rolls.length ? "<h3>Ask for a roll</h3><ul class=\"dmrollask\">" + rolls.map(function (r) {
        return "<li><b>" + E(r.skill) + (+r.dc ? " DC " + (+r.dc) : "") + "</b>" + (str(r.why) ? " to " + E(r.why) : "") +
          (str(r.yes) ? '<div class="dmyes">If they make it: ' + E(r.yes) + "</div>" : "") + (str(r.no) ? '<div class="dmno">If not: ' + E(r.no) + "</div>" : "") + "</li>";
      }).join("") + "</ul>" : "") +
      taps +
      (arr(sc.offscript).length ? "<h3>If they go off script</h3>" + bullets(sc.offscript) : "") +
      '<div class="pager"><button class="btn" data-a="scene" data-id="' + (i > 0 ? E(str(scenes()[i - 1].id)) : "_about") + '">← ' + (i > 0 ? "Previous scene" : "About this story") + "</button>" +
      (i < n - 1 ? '<button class="btn primary" data-a="scene" data-id="' + E(str(scenes()[i + 1].id)) + '">Next scene →</button>' : "<span>The end." + (levelBtn("P") ? " Time to level up! " + levelBtn("P") : partyLevel() > 1 ? " The party is level " + partyLevel() + "." : "") + "</span>") + "</div></div>";
  }
  // Rolls the current scene asks for that match a player's roll label.
  function sceneAsks(label) {
    if (!story || typeof label !== "string" || !label) return [];
    var sc = scenes().filter(function (x) { return x.id === dm.sceneId; })[0];
    if (!sc) return [];
    return arr(sc.rolls).filter(function (r) { return r && str(r.skill).toLowerCase().indexOf(label.toLowerCase()) >= 0 && +r.dc > 0; });
  }
  function allDown(d) {
    var f = d && d.fight && typeof d.fight === "object" ? d.fight : {}, ids = Object.keys(f);
    return ids.length > 0 && ids.every(function (k) { return !(f[k] && +f[k].hp > 0); });
  }
  function storyFight(k) {
    var sc = scenes().filter(function (x) { return x.id === dm.sceneId; })[0] || scenes()[0];
    var f = arr(sc.fight).filter(function (x) { return x && storyMon(x.m) && +x.n >= 1; })[k];
    if (!f) return;
    var m = storyMon(f.m);
    if (!fight()) startFight();
    addGroup(m.name.slice(0, 40), Math.min(8, +f.n), Math.min(30, +m.ac), Math.min(999, +m.hp), parseInt(m.init, 10) || 0, str(m.atk).slice(0, 80));
    dm.tab = "combat"; saveDm(); render(); window.scrollTo(0, 0);
  }

  /* ---------- notes ---------- */
  function thread(u) {
    var t = D.notes[u];
    return t && typeof t === "object" ? Object.keys(t).map(function (k) { return t[k]; })
      .filter(function (m) { return m && typeof m.text === "string" && +m.at; }).sort(function (a, b) { return a.at - b.at; }) : [];
  }
  // "Read up to" is the newest note's own time (the player's clock), as in the player app.
  function unread(u) { var r = dm.readP[u] || 0; return thread(u).filter(function (m) { return m.from === "p" && m.at > r; }).length; }
  function unreadAll() { return heroIds().reduce(function (n, u) { return n + unread(u); }, 0); }
  function markRead(u) { var l = thread(u), t = l.length ? l[l.length - 1].at : 0; if (t > (dm.readP[u] || 0)) { dm.readP[u] = t; saveDm(); } }
  function notesHTML() {
    var ids = heroIds();
    if (!dm.thread || ids.indexOf(dm.thread) < 0) dm.thread = ids[0] || null;
    var u = dm.thread, list = u ? thread(u) : [];
    var side = ids.map(function (x) {
      var n = unread(x);
      return '<li><button class="navitem' + (x === u ? " on" : "") + '" data-a="thread" data-u="' + E(x) + '"><span>' + E(heroName(x)) + "</span>" + (n ? '<i class="tabwarn">' + n + "</i>" : "") + "</button></li>";
    }).join("");
    var chat = !u ? '<p class="muted">No heroes yet.</p>' :
      "<h3>Secret notes with " + E(heroName(u)) + '</h3><p class="muted small">Only you and this player see these: a secret clue for one hero, or a player\'s sneaky plan.</p>' +
      '<div class="msgs pmsgs">' + (list.length ? list.map(function (m) {
        return '<div class="msg ' + (m.from === "dm" ? "me" : "them") + '"><div>' + E(m.text) + "</div><small>" + (m.from === "dm" ? "You" : E(heroName(u))) + "</small></div>";
      }).join("") : '<p class="muted">No notes yet.</p>') + "</div>" +
      '<div class="dmsend"><input id="dmNoteIn" maxlength="500" placeholder="A secret note to ' + E(heroName(u)) + '..." aria-label="Secret note"><button class="btn primary" data-a="dmnote">Send</button></div>';
    var mine = D.dm && D.dm.notes && typeof D.dm.notes.text === "string" ? D.dm.notes.text : "";
    return '<div class="qtable"><div class="dmnotes"><section class="qsec"><h3>Players</h3><ul class="navlist">' + side + "</ul></section>" +
      '<section class="qsec">' + chat + "</section>" +
      '<section class="qsec"><h3>My notes</h3><p class="muted small">Just for you: names you made up, what happened, what to remember next time. Saved as you type.</p>' +
      '<textarea id="dmMine" rows="14" aria-label="My notes">' + E(mine) + '</textarea><small id="dmSaved" class="muted"></small></section></div></div>';
  }
  function sendDmNote() {
    var el = $("#dmNoteIn"); if (!el || !el.value.trim() || !dm.thread) return;
    var text = el.value.trim().slice(0, 500); el.value = "";      // empty it first: the send redraws the screen
    room.push("notes/" + dm.thread, { from: "dm", text: text, at: room.now() });
  }
  var mineT = null;
  function saveMine() {
    clearTimeout(mineT);
    mineT = setTimeout(function () {
      var el = $("#dmMine"); if (!el || !room) return;
      room.set("dm/notes", { text: el.value.slice(0, 20000), at: room.now() }).then(function () { var s = $("#dmSaved"); if (s) s.textContent = "Saved"; });
    }, 700);
  }

  /* ---------- clues and handouts ---------- */
  // Handouts come from the story file. With no story loaded there is one
  // sample to try the button with.
  var SAMPLE = [{ id: "sample", t: "Sample: wanted poster",
    html: '<div class="page" style="width:600px;padding:40px;background:#fff;font-family:Georgia,serif;text-align:center"><h1 style="font-size:48px;margin:0">WANTED</h1><p style="font-size:22px">The Masked Fiddler</p><p>Last seen near the town fountain. Reward: 50 gold.</p></div>' }];
  function handoutList() {
    if (!story) return SAMPLE;
    return arr(story.handouts).filter(function (h) { return h && str(h.id) && str(h.html); });
  }
  function storyCluesHTML() {
    var left = arr(story.clues).filter(function (c) { return c && str(c.id) && str(c.text) && !D.clues["s_" + c.id]; });
    return left.length ? '<div class="dmfromstory"><h4>From the story: not on the board yet</h4><ul class="dmclues">' + left.map(function (c) {
      return "<li><span>" + E(c.text) + '</span><button class="btn small primary" data-a="sclue" data-id="' + E(c.id) + '">Add</button></li>';
    }).join("") + "</ul></div>" : "";   // (not a <details>: every redraw would close it)
  }
  function cluesHTML() {
    var cl = Object.keys(D.clues).map(function (k) { return { k: k, c: D.clues[k] }; })
      .filter(function (x) { return x.c && typeof x.c.text === "string"; }).sort(function (a, b) { return (a.c.at || 0) - (b.c.at || 0); });
    var hos = handoutList(), known = hos.map(function (h) { return h.id; });
    var other = Object.keys(D.handouts).filter(function (k) { return D.handouts[k] && known.indexOf(k) < 0; });
    return '<div class="qtable"><div class="qgrid">' +
      '<section class="qsec"><h3>Clue board</h3><p class="muted small">Everyone sees these on the Clues tab of their app. When the party finds something important, add it in a few words.</p>' +
      '<div class="dmsend"><input id="clueIn" maxlength="200" placeholder="The stage door hinges were oiled" aria-label="New clue"><button class="btn primary" data-a="clueadd">Add</button></div>' +
      (story ? storyCluesHTML() : "") +
      (cl.length ? '<ul class="dmclues">' + cl.map(function (x) { return "<li><span>" + E(x.c.text) + '</span><button class="mini" data-a="cluerm" data-k="' + E(x.k) + '">Remove</button></li>'; }).join("") + "</ul>"
        : '<p class="muted">No clues yet.</p>') + "</section>" +
      '<section class="qsec"><h3>Handouts</h3><p class="muted small">Show one and it pops up full screen in every player\'s app. Hide it when you\'re done.</p><ul class="dmclues">' +
      hos.map(function (h) {
        var on = !!D.handouts[h.id];
        return '<li><span>' + E(h.t) + (on ? ' <b class="dmshowing">Showing</b>' : "") + "</span>" +
          (on ? '<button class="btn small" data-a="hohide" data-id="' + E(h.id) + '">Hide</button>' : '<button class="btn small primary" data-a="hoshow" data-id="' + E(h.id) + '">Show</button>') + "</li>";
      }).join("") +
      other.map(function (k) { return '<li><span>' + E(String(D.handouts[k].t || k)) + ' <b class="dmshowing">Showing</b></span><button class="btn small" data-a="hohide" data-id="' + E(k) + '">Hide</button></li>'; }).join("") +
      "</ul></section></div></div>";
  }

  /* ---------- coaching cards ---------- */
  // Each kind of tip shows when its moment comes. A new one of the same
  // kind replaces the old; at most 2 at once. Roll tips (the most common)
  // go away by themselves after 25 seconds. Nothing is sent to players.
  var cards = [], live = false, quietAt = {};
  var TIPS = {
    roll: function (r) {
      var head = "<b>" + E(String(r.hero || "Someone")) + " rolled " + E(String(r.total)) + "</b> (" + E(r.label) + "). ", asks = sceneAsks(r.label);
      // The scene being played asks for this roll: say the DC and the result.
      if (asks.length === 1) return head + "The scene says <b>DC " + (+asks[0].dc) + "</b>: " +
        (+r.total >= +asks[0].dc ? "<b>they make it.</b> " + E(str(asks[0].yes)) : "<b>not this time.</b> " + E(str(asks[0].no)));
      if (asks.length > 1) return head + "The scene asks for this roll " + asks.length + " ways: " + asks.map(function (a) {
        return "<b>DC " + (+a.dc) + "</b> to " + E(str(a.why)) + " (" + (+r.total >= +a.dc ? "made it" : "missed") + ")"; }).join(", ") + ".";
      return head + "Compare it to a number you pick: 10 is easy, 15 is tricky, 20 is very hard. " +
        "Then say what happens. A miss can still move the story: they make noise, it takes longer, or something else goes wrong.";
    },
    alldown: function () { return "<b>All the monsters are down.</b> Tap <b>End the fight</b>: knocked-out heroes wake up at 1 HP."; },
    fight: function () { return "<b>A fight!</b> Ask everyone to tap <b>Roll initiative</b> in their app. Add your monsters while they roll, then tap <b>First turn</b>. Describe each turn in a sentence or two, then move on."; },
    monster: function (n) {
      return "<b>" + E(n) + "'s turn.</b> Pick a hero and roll a d20 in the dice bar, adding the monster's attack bonus. Equal to or over the hero's AC is a hit: roll damage, then tap the hero's − button. " +
        "Monsters can also run, hide, or try something sneaky.";
    },
    ko: function (n) { return "<b>" + E(n) + " is knocked out</b>, not dead: nobody dies in this game. Describe them dazed on the floor. A friend can heal them now; otherwise they wake at 1 HP after the fight. Their turns are skipped until then."; },
    fightend: function () { return "<b>The fight's over.</b> Give everyone a breath: describe the scene, then let them search the place or talk to whoever is left."; },
    review: function (n) { return "<b>" + E(n) + " was made from scratch.</b> Tap Review on the Table tab. Fix anything too strong, then approve it, or send it back with a note."; },
    claim: function (n) { return "<b>A new device says it's " + E(n) + ".</b> Say yes or no on the Table tab. Yes moves the hero, HP and notes to that device."; },
    note: function (n) { return "<b>Secret note from " + E(n) + ".</b> It's on the Notes tab. Answer quietly, or use it in the story. If it's a sneaky plan, ask for a roll when they try it."; },
    quiet: function (n) { return "<b>" + E(n) + "</b> hasn't rolled anything for a while. Try asking them directly: \"" + E(n) + ", what is your hero doing?\""; }
  };
  function coach(type, html) {
    if (dm.coach.off || dm.coach.never[type]) return;
    cards = cards.filter(function (c) { return c.type !== type; });
    var c = { type: type, html: html };
    cards.push(c);
    if (cards.length > 2) cards.shift();
    if (type === "roll") setTimeout(function () { if (cards.indexOf(c) >= 0) { cards = cards.filter(function (x) { return x !== c; }); coachDraw(); } }, 25000);
  }
  function coachDraw() {
    var box = $("#coach"), b = $("#coachBtn");
    b.hidden = !room;
    b.textContent = "Tips: " + (dm.coach.off ? "off" : "on");
    b.className = "dmtips" + (dm.coach.off ? " off" : "");
    box.hidden = dm.coach.off || !cards.length || !room;
    box.innerHTML = cards.map(function (c) {
      return '<div class="coachcard" data-type="' + c.type + '"><div class="cc-h">Tip</div><p>' + c.html + '</p><div class="cc-btns">' +
        '<button class="btn small" data-a="ccok" data-t="' + c.type + '">Got it</button><button class="mini" data-a="ccnever" data-t="' + c.type + '">Don\'t show this kind again</button></div></div>';
    }).join("");
  }
  function hpIn(map, u) {
    var s = sheetOf(u), max = s ? s.hp : 1, v = map && map[u] && map[u].hp;
    return typeof v === "number" && v >= 0 ? Math.min(v, max) : max;
  }
  // What changed in the room: the moments a tip is for.
  function watch(p, old, v) {
    if (!live) return;
    if (p === "heroes") {   // a new custom hero, or a new version of one: it needs a look
      toReview().forEach(function (u) { if ((!old[u] || old[u].at !== D.heroes[u].at) && !sentBack(u)) coach("review", TIPS.review(heroName(u))); });
    }
    if (p === "players") {
      claims().forEach(function (k) { if (!(old[k] && old[k].claim)) coach("claim", TIPS.claim(heroName(D.players[k].claim))); });
    }
    if (p === "rolls") {
      var fresh = Object.keys(v).filter(function (k) { return !old[k] && v[k] && typeof v[k].label === "string" && !isInit(v[k].label); })
        .map(function (k) { return v[k]; }).sort(function (a, b) { return b.at - a.at; });
      if (fresh.length) coach("roll", TIPS.roll(fresh[0]));
    } else if (p === "dm") {
      if (fight() && allDown(v) && !allDown(old)) coach("alldown", TIPS.alldown());
    } else if (p === "hp") {
      heroIds().forEach(function (u) {
        if (hpIn(old, u) > 0 && hpIn(v, u) === 0) { coach("ko", TIPS.ko(heroName(u))); if (fight()) fightNote("ko", heroName(u)); }
      });
    } else if (p === "combat") {
      var was = !!(old && old.on), is = !!(v && v.on);
      if (!was && is) coach("fight", TIPS.fight());
      if (is && v.cur && !(old && old.cur)) cards = cards.filter(function (c) { return c.type !== "fight"; });   // the fight's under way
      if (was && !is) { coach("fightend", TIPS.fightend()); cards = cards.filter(function (c) { return c.type !== "monster" && c.type !== "fight" && c.type !== "alldown"; }); }
      if (is && v.cur && v.cur !== (old && old.cur)) {
        var e = OP.Fight.order(v).filter(function (x) { return x.id === v.cur; })[0];
        if (e && !e.hero) coach("monster", TIPS.monster(e.name)); else cards = cards.filter(function (c) { return c.type !== "monster"; });
      }
    } else if (p === "notes") {
      heroIds().forEach(function (u) {
        var before = (old && old[u]) ? Object.keys(old[u]).length : 0, after = thread(u);
        var reading = dm.tab === "notes" && dm.thread === u;          // already looking at it
        if (after.length > before && after[after.length - 1].from === "p" && !reading) coach("note", TIPS.note(heroName(u)));
      });
    }
  }
  // Someone quiet for 20 minutes while the others are playing.
  function quietCheck() {
    if (!live || !room || heroIds().length < 2) return;
    var now = room.now(), last = {}, any = 0;
    Object.keys(D.rolls).forEach(function (k) { var r = D.rolls[k]; if (r && +r.at) { any = Math.max(any, r.at); if (!last[r.uid] || r.at > last[r.uid]) last[r.uid] = r.at; } });
    if (now - any > 5 * 60000) return;                    // nobody is rolling: probably a break
    heroIds().forEach(function (u) {
      var t = Math.max(last[u] || 0, +D.heroes[u].at || 0);
      if (now - t > 20 * 60000 && now - (quietAt[u] || 0) > 20 * 60000) { quietAt[u] = now; coach("quiet", TIPS.quiet(heroName(u))); }
    });
  }

  /* ---------- modals ---------- */
  function showModal(html, wide) {
    modal.innerHTML = '<div class="modal-box' + (wide ? " wide" : "") + '"><button class="modal-x" data-a="closemodal" aria-label="Close">&times;</button>' + html + "</div>";
    modal.hidden = false;
  }
  function closeModal() { modal.hidden = true; modal.innerHTML = ""; openSheet = null; roomBox = false; reviewing = null; }

  function roomModal() {
    var open = !!(D.meta && D.meta.open);
    roomBox = true;
    showModal('<div class="dmroombox"><p class="muted">Room code: players type this into their app</p><div class="dmbig">' + E(room.code) + "</div>" +
      "<p>The room is <b>" + (open ? "open" : "closed") + "</b>." + (open ? " Players can join." : " Nobody can join, and players see \"The show's over\".") + "</p>" +
      "<p>Party level: <b>" + partyLevel() + "</b>" + (partyLevel() > 1 ? ' <button class="btn small" data-a="leveldown" id="levelDown">Set back to level ' + (partyLevel() - 1) + "</button>" : "") + "</p>" +
      '<div class="actions">' + (open ? '<button class="btn danger" data-a="close">Close the room</button>' : '<button class="btn primary" data-a="open">Open the room</button>') +
      '<button class="btn" data-a="newgame" id="newGameBtn">Start a new game (next town)</button></div>' +
      '<p class="muted small">A new game gets a new code. Heroes carry over: each player types the new code and their hero comes along, at the same party level.</p>' +
      '<h3>Go to another room</h3><p class="muted small">Type the code of a game you already made. This room stays as it is.</p>' +
      '<div class="row dmjoin"><input id="goCode" maxlength="6" placeholder="ABCDEF" aria-label="Room code to go to">' +
      '<button class="btn" data-a="goroom">Go</button></div><p id="goErr" class="dmerr"></p>' +
      '<p class="muted small">' + (F ? "Live: synced through Firebase. Signed in as the DM. " + '<button class="btn small" data-a="signout" id="signOutBtn">Sign out</button>'
        : "Test mode: only tabs in this browser share the room.") + "</p></div>");
  }

  function sheetModal(u) {
    var s = sheetOf(u); roomBox = false;
    if (!s) { closeModal(); return; }
    openSheet = u;
    var h = hpOf(u), used = D.sheets[u] || {}, ABIL = { str: "STR", dex: "DEX", con: "CON", int: "INT", wis: "WIS", cha: "CHA" };
    var slots = s.magic ? Object.keys(s.magic.slots).map(function (lv) {
      var max = s.magic.slots[lv], u2 = +(used.slots && used.slots[lv]) || 0;
      return "Level " + lv + ": " + Math.max(0, max - u2) + " of " + max + " left";
    }) : [];
    var html = "<h2>" + E(heroName(u)) + '</h2><p class="muted">' + E(s.nick + " · " + s.race + " " + s.cls + " · Level " + s.level) +
      (s.custom ? ' <button class="btn small" data-a="review" data-u="' + E(u) + '">Edit</button>' : "") + "</p>" +
      '<div class="dmsheet-top"><span>HP <b>' + h.hp + "/" + h.max + "</b></span><span>AC <b>" + s.ac + "</b></span><span>Speed <b>" + s.speed + "</b></span><span>Initiative <b>" + OP.sgn(s.init) + "</b></span><span>Notices <b>" + passive(s) + "</b></span></div>" +
      '<div class="dmabil">' + OP.Rules.ABILS.map(function (k) {
        var save = s.saves.indexOf(k) >= 0;
        return "<div><small>" + ABIL[k] + "</small><b>" + OP.sgn(OP.mod(s.abil[k])) + "</b><small>save " + OP.sgn(OP.mod(s.abil[k]) + (save ? s.prof : 0)) + (save ? " ★" : "") + "</small></div>";
      }).join("") + "</div>" +
      "<h3>Trained skills</h3><p>" + s.skills.map(function (k) { return E(k[0]) + " " + OP.sgn(k[1]); }).join(" · ") + "</p>" +
      "<h3>Attacks</h3><ul>" + s.attacks.map(function (a) { return "<li><b>" + E(a.name) + "</b> " + OP.sgn(a.hit) + " to hit, " + E(a.dmg) + (a.note ? ' <span class="muted">(' + E(a.note) + ")</span>" : "") + "</li>"; }).join("") + "</ul>" +
      (s.magic ? "<h3>Magic</h3><p>Spell save DC <b>" + s.magic.dc + "</b> · spell attack " + OP.sgn(s.magic.atk) + (slots.length ? "<br>" + slots.join(" · ") : "") + "</p>" : "") +
      "<h3>Powers</h3><ul>" + s.powers.map(function (p) {
        var left = "";
        if (p.uses) { var k = p.srd || p.fun, n = +(used.uses && used.uses[k]) || 0; left = ' <span class="muted">(' + Math.max(0, p.uses - n) + " of " + p.uses + " left)</span>"; }
        return "<li><b>" + E(p.fun) + "</b>" + (p.srd && p.srd !== p.fun ? ' <span class="muted">' + E(p.srd) + "</span>" : "") + left + ": " + p.text + "</li>";   // our own data text (with <b>), as in the player app
      }).join("") + "</ul>" +
      (s.traits && s.traits.length ? "<h3>Traits</h3><ul>" + s.traits.map(function (t) { return "<li><b>" + E(t[0]) + "</b>: " + t[1] + "</li>"; }).join("") + "</ul>" : "");
    html += '<div class="dmremove"><button class="btn small" data-a="kick" data-u="' + E(u) + '">Send out of the room</button>' +
      '<span class="muted small">Their app goes back to the room code. The hero is kept: typing the code again brings them back to it.</span></div>' +
      '<div class="dmremove"><button class="btn small danger" data-a="rmhero" data-u="' + E(u) + '">' +
      (rmArm === u ? "Tap again: delete " + E(heroName(u)) + " for good (can't be undone)" : "Delete hero") + "</button>" +
      '<span class="muted small">Deletes this hero, its HP, slots, secret notes and place in a fight. They can make a new hero while the room is open.</span></div>';
    showModal('<div class="dmsheet">' + html + "</div>", true);
  }
  // A new device says "this hero is me" (players/{new}.claim). The DM allows or says no.
  function claims() {
    return Object.keys(D.players).filter(function (k) {
      var c = D.players[k] && D.players[k].claim;
      return typeof c === "string" && k !== c && D.heroes[c];   // k may already play a hero: then it's a switch
    });
  }
  /* ---------- custom heroes: review, edit, approve or send back ---------- */
  function reviewsHTML() {
    return toReview().map(function (u) {
      var c = D.heroes[u].custom || {}, back = sentBack(u);
      return '<div class="dmclaim' + (back ? " dmback" : "") + '"><p><b>' + (back ? "Sent back to " : "New custom hero: ") + E(heroName(u)) + "</b>" +
        (typeof c.race === "string" && typeof c.cls === "string" ? ", " + E(c.race + " " + c.cls) : "") + (back ? ". Waiting for them to change it." : ". Check it before it plays.") + "</p>" +
        '<button class="btn ' + (back ? "" : "primary ") + 'small" data-a="review" data-u="' + E(u) + '">Review</button></div>';
    }).join("");
  }
  var reviewing = null;
  function reviewModal(u) {
    var h = D.heroes[u]; if (!h || h.cls !== "custom") return;
    var c = h.custom && typeof h.custom === "object" ? h.custom : {}, R = OP.Rules, L = R.LIMITS;
    var ab = c.abil || {}, skills = Array.isArray(h.skills) ? h.skills : [], saves = Array.isArray(c.saves) ? c.saves : [];
    var atk = Array.isArray(c.attacks) ? c.attacks.slice(0, L.attacksMax) : [], pw = Array.isArray(c.powers) ? c.powers.slice(0, L.powersMax) : [];
    while (atk.length < L.attacksMax) atk.push({ name: "", hit: 0, dmg: "" });
    while (pw.length < L.powersMax) pw.push({ name: "", text: "" });
    var v = function (x) { return E(x == null ? "" : String(x)); };
    var num = function (id, val, lo, hi, label) { return '<label>' + label + '<input type="number" id="' + id + '" min="' + lo + '" max="' + hi + '" value="' + v(val) + '"></label>'; };
    reviewing = u; openSheet = null; roomBox = false;
    showModal('<div class="dmrev" id="revForm"><h2>Review: ' + E(heroName(u)) + '</h2><p class="muted">Made from scratch. Change anything, then approve it or send it back with a note. ' +
      "The limits are built in: scores " + L.abilMin + "-" + L.abilMax + ", HP up to " + L.hpMax + ", AC up to " + L.acMax + ", to hit up to +" + L.hitMax + ".</p>" +
      '<p class="muted small">' + (typeof c.from === "string" && CLASSES[c.from] ? "Started from the " + E(CLASSES[c.from].cls) + ". " : "") +
      (Array.isArray(c.rolls) ? "Rolled: " + c.rolls.map(v).join(", ") + (c.rerolled ? " (rolled again once)" : " (first roll)") : "Scores: the class's, not rolled") +
      (c.hpRoll ? ". HP die: " + v(c.hpRoll) : "") + ".</p>" +
      '<div class="dmrev-row"><label>Hero name<input id="rvName" maxlength="30" value="' + v(h.name) + '"></label>' +
      '<label>Class<input id="rvCls" maxlength="' + L.nameMax + '" value="' + v(c.cls) + '"></label><label>Race<input id="rvRace" maxlength="' + L.nameMax + '" value="' + v(c.race) + '"></label></div>' +
      '<h3>Scores</h3><div class="dmrev-row">' + R.ABILS.map(function (a) { return num("rv_" + a, ab[a], L.abilMin, L.abilMax, a.toUpperCase()); }).join("") + "</div>" +
      '<div class="dmrev-row">' + num("rvHp", c.hp, 1, L.hpMax, "HP (level 1)") + num("rvAc", c.ac, L.acMin, L.acMax, "AC") + num("rvSpeed", c.speed, L.speedMin, L.speedMax, "Speed") + "</div>" +
      '<h3>Saving throws (2)</h3><div class="dmrev-checks">' + R.ABILS.map(function (a) { return '<label><input type="checkbox" name="rvSave" value="' + a + '"' + (saves.indexOf(a) >= 0 ? " checked" : "") + "> " + a.toUpperCase() + "</label>"; }).join("") + "</div>" +
      '<h3>Skills (up to ' + L.skillsMax + ', plus Performance)</h3><div class="dmrev-checks">' + Object.keys(R.SKILLS).filter(function (k) { return R.TROUPE_SKILLS.indexOf(k) < 0; }).map(function (k) {
        return '<label><input type="checkbox" name="rvSkill" value="' + v(k) + '"' + (skills.indexOf(k) >= 0 ? " checked" : "") + "> " + E(k) + "</label>";
      }).join("") + "</div>" +
      '<h3>Attacks <small class="muted">blank name = no attack</small></h3>' + atk.map(function (a, i) {
        return '<div class="dmrev-row"><label>Name<input id="rvAN' + i + '" maxlength="' + L.powerName + '" value="' + v(a.name) + '"></label>' + num("rvAH" + i, a.hit, L.hitMin, L.hitMax, "To hit") +
          '<label>Damage<input id="rvAD' + i + '" maxlength="8" placeholder="1d8+2" value="' + v(a.dmg) + '"></label></div>';
      }).join("") +
      '<h3>Powers <small class="muted">blank name = no power</small></h3>' + pw.map(function (p, i) {
        return '<div class="dmrev-pow"><input id="rvPN' + i + '" maxlength="' + L.powerName + '" placeholder="Power name" aria-label="Power name" value="' + v(p.name) + '">' +
          '<textarea id="rvPT' + i + '" maxlength="' + L.powerText + '" rows="2" placeholder="What it does" aria-label="What it does">' + v(p.text) + "</textarea></div>";
      }).join("") +
      '<p id="rvWhy" class="dmerr"></p>' +
      '<div class="actions"><button class="btn primary" data-a="revok" id="rvOk">Approve</button></div>' +
      '<h3>Or send it back</h3><textarea id="rvNote" maxlength="300" rows="2" placeholder="What to change (they see this)"></textarea>' +
      '<div class="actions"><button class="btn" data-a="revback">Send back</button><button class="btn" data-a="closemodal">Close</button></div></div>', true);
    reviewCheck();
  }
  // What the form says, as a hero (same shape the builder sends).
  function reviewRead() {
    var R = OP.Rules, h = D.heroes[reviewing], c = (h && h.custom) || {}, val = function (id) { var el = $("#" + id); return el ? el.value : ""; };
    var n = function (id) { var x = val(id).trim(); return x === "" ? NaN : Number(x); };
    var checked = function (name) { return Array.prototype.filter.call(document.querySelectorAll('input[name="' + name + '"]'), function (x) { return x.checked; }).map(function (x) { return x.value; }); };
    var abil = {}; R.ABILS.forEach(function (a) { abil[a] = n("rv_" + a); });
    var atk = [], pw = [];
    for (var i = 0; i < R.LIMITS.attacksMax; i++) if (val("rvAN" + i).trim()) atk.push({ name: val("rvAN" + i).trim(), hit: n("rvAH" + i), dmg: val("rvAD" + i).replace(/\s/g, "").toLowerCase() });
    for (i = 0; i < R.LIMITS.powersMax; i++) if (val("rvPN" + i).trim()) pw.push({ name: val("rvPN" + i).trim(), text: val("rvPT" + i).trim() });
    var custom = { cls: val("rvCls").trim(), race: val("rvRace").trim(), abil: abil, hp: n("rvHp"), ac: n("rvAc"), speed: n("rvSpeed"), saves: checked("rvSave"), attacks: atk, powers: pw };
    if (Array.isArray(c.rolls)) custom.rolls = c.rolls;
    custom.rerolled = !!c.rerolled;
    if (typeof c.hpRoll === "number") custom.hpRoll = c.hpRoll;
    if (typeof c.from === "string" && CLASSES[c.from]) custom.from = c.from;
    return { name: val("rvName").trim(), skills: checked("rvSkill"), custom: custom };
  }
  function reviewCheck() {
    var f = reviewRead(), why = OP.Rules.checkCustom(f.custom, f.skills) || (f.name ? "" : "The hero needs a name.");
    var w = $("#rvWhy"), ok = $("#rvOk");
    if (w) w.textContent = why;
    if (ok) ok.disabled = !!why;
    return !why && f;
  }
  function approve() {
    var u = reviewing, h = D.heroes[u], f = reviewCheck();
    if (!h || !f) return;
    var nh = {}, k;
    for (k in h) nh[k] = h[k];
    nh.name = f.name; nh.skills = f.skills; nh.custom = f.custom;
    // Changed: a new version (the builder picks up the DM's edits from it).
    if (JSON.stringify([h.name, h.skills, h.custom]) !== JSON.stringify([nh.name, nh.skills, nh.custom])) { nh.at = room.now(); room.set("heroes/" + u, nh); }
    room.set("approved/" + u, { at: nh.at, ok: true });
    closeModal(); reviewing = null;
  }
  function sendBack() {
    var u = reviewing, h = D.heroes[u]; if (!h) return;
    var note = ($("#rvNote").value || "").trim().slice(0, 300);
    room.set("approved/" + u, note ? { at: h.at, ok: false, note: note } : { at: h.at, ok: false });
    closeModal(); reviewing = null;
  }

  function claimsHTML() {
    return claims().map(function (k) {
      var old = D.players[k].claim;
      if (D.heroes[k]) return '<div class="dmclaim"><p><b>' + E(heroName(k)) + "'s device wants to play " + E(heroName(old)) + " instead.</b> " +
        "Yes swaps them: " + E(heroName(old)) + "'s device gets " + E(heroName(k)) + ". " + (online(old) ? "Careful: " + E(heroName(old)) + "'s app is open on another device right now." : "") + "</p>" +
        '<button class="btn primary small" data-a="claimok" data-u="' + E(k) + '">Yes, swap them</button><button class="btn small" data-a="claimno" data-u="' + E(k) + '">No</button></div>';
      return '<div class="dmclaim"><p><b>A new device says it\'s ' + E(heroName(old)) + ".</b> " +
        (online(old) ? "Careful: " + E(heroName(old)) + "'s app is open on another device right now." : "Say yes if that's their new phone or tablet.") + "</p>" +
        '<button class="btn primary small" data-a="claimok" data-u="' + E(k) + '">Yes, move ' + E(heroName(old)) + '</button><button class="btn small" data-a="claimno" data-u="' + E(k) + '">No</button></div>';
    }).join("");
  }
  // Copy the hero and everything that's theirs to the new device, then clear the old one.
  function moveHero(nu) {
    var p = D.players[nu], old = p && p.claim;
    if (!old || !D.heroes[old]) return;
    if (D.heroes[nu]) { swapHeroes(nu, old); return; }
    room.set("heroes/" + nu, D.heroes[old]);
    if (D.hp[old]) room.set("hp/" + nu, D.hp[old]);
    if (D.sheets[old]) room.set("sheets/" + nu, D.sheets[old]);
    if (D.approved[old]) room.set("approved/" + nu, D.approved[old]);
    if (D.notes[old]) room.set("notes/" + nu, D.notes[old]);
    var c = D.combat, e = c && c.order && c.order["h_" + old];
    if (e) {
      room.set("combat/order/h_" + nu, { name: e.name, hero: nu, init: typeof e.init === "number" ? e.init : null, out: !!e.out });
      if (c.cur === "h_" + old) room.set("combat/cur", "h_" + nu);
      room.remove("combat/order/h_" + old);
    }
    room.set("players/" + nu, { seen: room.now() });               // clears the request
    noOtherClaims(nu, old);
    ["notes/", "sheets/", "hp/", "players/", "kick/", "heroes/"].forEach(function (x) { room.remove(x + old); });
    if (dm.readP[old]) { dm.readP[nu] = dm.readP[old]; delete dm.readP[old]; }
    if (dm.thread === old) dm.thread = nu;
    saveDm();
  }
  function noOtherClaims(nu, old) {                                // anyone else asking for the same hero: no
    Object.keys(D.players).forEach(function (k) {
      if (k !== nu && D.players[k] && D.players[k].claim === old) room.remove("players/" + k);
    });
  }
  // A device that plays a hero asked for another: the two devices trade heroes,
  // each with its HP, sheet, approval, notes and place in the turn order.
  function swapHeroes(a, b) {
    ["heroes", "hp", "sheets", "approved", "notes"].forEach(function (x) {
      var va = D[x][a], vb = D[x][b];
      if (vb) room.set(x + "/" + a, vb); else room.remove(x + "/" + a);
      if (va) room.set(x + "/" + b, va); else room.remove(x + "/" + b);
    });
    var c = D.combat, o = (c && c.order) || {}, ea = o["h_" + a], eb = o["h_" + b];
    function entry(e, u) { return { name: e.name, hero: u, init: typeof e.init === "number" ? e.init : null, out: !!e.out }; }
    if (eb) room.set("combat/order/h_" + a, entry(eb, a)); else if (ea) room.remove("combat/order/h_" + a);
    if (ea) room.set("combat/order/h_" + b, entry(ea, b)); else if (eb) room.remove("combat/order/h_" + b);
    if (c && c.cur === "h_" + a) room.set("combat/cur", "h_" + b);       // the turn stays with the hero
    else if (c && c.cur === "h_" + b) room.set("combat/cur", "h_" + a);
    room.set("players/" + a, { seen: room.now() });                // clears the request
    noOtherClaims(a, b);
    var ra = dm.readP[a], rb = dm.readP[b];
    if (rb) dm.readP[a] = rb; else delete dm.readP[a];
    if (ra) dm.readP[b] = ra; else delete dm.readP[b];
    if (dm.thread === a) dm.thread = b; else if (dm.thread === b) dm.thread = a;
    saveDm();
  }
  // Take a hero out of the room. Their app sees the hero gone and offers to make a new one.
  var rmArm = null;
  function removeHero(u) {
    rmArm = null; closeModal();
    if (D.combat && D.combat.order && D.combat.order["h_" + u]) {
      if (D.combat.cur === "h_" + u) room.set("combat/cur", null);
      room.remove("combat/order/h_" + u);
    }
    ["notes/", "sheets/", "hp/", "players/", "kick/", "approved/", "heroes/"].forEach(function (p) { room.remove(p + u); });
    delete dm.readP[u]; if (dm.thread === u) dm.thread = null; saveDm();
  }

  /* ---------- DM dice bar (rolls stay on this screen) ---------- */
  var hd = { mode: "", last: null };
  function hdRoll() {
    var n = +$("#hdCount").value, d = +$("#hdDie").value, m = parseInt($("#hdMod").value, 10) || 0;
    var r = OP.rollDice(n, d, m, hd.mode); hd.last = r;
    // The DM's own history: on this computer only, the last 20.
    dm.myRolls = [{ label: r.count + "d" + r.sides + (r.mod ? OP.sgn(r.mod) : "") + (r.mode ? " " + r.mode.toUpperCase() : ""), total: r.total, at: Date.now() }]
      .concat(Array.isArray(dm.myRolls) ? dm.myRolls : []).slice(0, 20);
    saveDm();
    var out = $("#hdOut"); out.textContent = r.total; out.className = r.nat20 ? "nat20 pop" : r.nat1 ? "nat1 pop" : "pop";
    setTimeout(function () { out.classList.remove("pop"); }, 400);
    hdShow();
  }
  // all: the whole list (opened from History); otherwise the newest is shown above it.
  function hdHistory(all) {
    var l = Array.isArray(dm.myRolls) ? dm.myRolls.slice(all ? 0 : 1) : [];
    if (!l.length) return all ? '<p class="pnote">No rolls yet. Your rolls show here, on this computer only.</p>' : "";
    return '<div class="hdhist"><div class="qsec-h"><b>' + (all ? "The last 20, on this computer" : "My earlier rolls") + '</b><button class="btn small" data-a="hdclear">Clear</button></div><ul>' +
      l.map(function (x) { return "<li><b>" + E(String(x.total)) + "</b> " + E(String(x.label)) + ' <span class="muted small">' + E(new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })) + "</span></li>"; }).join("") + "</ul></div>";
  }
  function hdShowAll() {
    var p = $("#hdPop");
    p.innerHTML = '<button class="pop-x" data-a="hdclose" aria-label="Close">&times;</button><div class="ptitle">My rolls</div>' + hdHistory(true);
    p.hidden = false; hd.all = true;
  }
  function hdShow() {
    var r = hd.last, p = $("#hdPop"); if (!r) return;
    hd.all = false;
    var dice = r.dice.map(function (x) {
      return x.rolls.length > 1 ? '<span class="pair">' + x.rolls.map(function (v, i) { return '<span class="pd' + (v !== x.kept || (i === 1 && x.rolls[0] === x.kept) ? " drop" : "") + '">' + v + "</span>"; }).join("") + "</span>"
        : '<span class="pd">' + x.kept + "</span>";
    }).join("");
    p.innerHTML = '<button class="pop-x" data-a="hdclose" aria-label="Close">&times;</button><div class="ptitle">' + r.count + "d" + r.sides + (r.mod ? " " + OP.sgn(r.mod) : "") + "</div>" +
      (r.mode ? '<div class="pmode ' + r.mode + '">' + (r.mode === "adv" ? "Advantage: kept the higher" : "Disadvantage: kept the lower") + "</div>" : "") +
      '<div class="pline">' + dice + (r.mod ? '<span class="pmod">' + OP.sgn(r.mod) + "</span>" : "") + '<span class="peq">=</span><span class="ptot">' + r.total + "</span></div>" +
      (r.nat20 ? '<div class="pnat good">Natural 20!</div>' : r.nat1 ? '<div class="pnat bad">Natural 1</div>' : "") +
      '<p class="pnote">Only you see this roll.</p>' + hdHistory();
    p.hidden = false;
  }

  /* ---------- taps ---------- */
  var armed = null;
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-a]");
    if (!t) { if (e.target === modal) closeModal(); return; }
    var a = t.getAttribute("data-a"), u = t.getAttribute("data-u");
    switch (a) {
      case "tab": dm.tab = t.getAttribute("data-t"); saveDm(); render(); break;
      case "review": closeModal(); reviewModal(u); break;
      case "revok": approve(); break;
      case "revback": sendBack(); break;
      case "clearrolls":
        // Two taps: this empties the roll list on every screen in the room.
        if (armed !== t) { armed = t; t.textContent = "Tap again: clear everyone's rolls"; t.classList.add("danger"); return; }
        armed = null; room.remove("rolls"); break;
      case "newgame":
        // From the room box, starting over asks twice: the old code stops being shown.
        if (t.id === "newGameBtn" && armed !== t) { armed = t; t.textContent = "Tap again: new code for the next town"; return; }
        armed = null; closeModal(); newGame(); break;
      case "reopen":
        goRoom($("#codeIn").value, "#startErr").then(function () { return openRoom(); }, function () { /* goRoom said why */ });
        break;
      case "goroom": goRoom($("#goCode").value, "#goErr").catch(function () { /* goRoom said why */ }); break;
      case "roommodal": roomModal(); break;
      case "open": openRoom(); break;          // the room box redraws when the change arrives
      case "close": room.update("meta", { open: false }); break;
      case "closemodal": closeModal(); break;
      case "step": dm.step = +t.getAttribute("data-n"); saveDm(); render(); break;
      case "hp":
        var h = hpOf(u), v = Math.max(0, Math.min(h.max, h.hp + dm.step * +t.getAttribute("data-d")));
        room.set("hp/" + u, { hp: v }); break;
      case "sheet": rmArm = null; sheetModal(u); break;
      case "claimok": moveHero(u); break;
      case "claimno": room.remove("players/" + u); break;
      case "kick": rmArm = null; closeModal(); room.set("kick/" + u, room.now()); room.remove("players/" + u); break;
      case "rmhero":
        if (rmArm !== u) { rmArm = u; sheetModal(u); return; }
        removeHero(u); break;
      case "thread": dm.thread = u; saveDm(); render(); var ni = $("#dmNoteIn"); if (ni) ni.focus(); break;
      case "dmnote": sendDmNote(); break;
      case "scene": dm.sceneId = t.getAttribute("data-id"); saveDm(); render(); window.scrollTo(0, 0); break;
      case "storysample":
        fetch("data/sample-story.json", { cache: "no-cache" }).then(function (r) { return r.text(); }).then(function (text) {
          if (!setStory(text)) throw new Error("bad sample");
          vaultPush(text); render();
        }).catch(function (err) { var el = $("#storyErr"); if (el) el.textContent = "Couldn't load the sample (" + (err && err.message || "error") + ")."; });
        break;
      case "storyclear":
        if (armed !== t) { armed = t; t.textContent = "Tap again: forget this story on this computer"; return; }
        armed = null; story = null; dm.sceneId = null; saveDm();
        try { localStorage.removeItem(STORY_KEY); } catch (err) { /* blocked: nothing saved anyway */ }
        if (F && auth === "dm") F.db().ref("vault/story").remove().catch(function (e) { if (window.console) console.warn("Quest Kit: couldn't clear the story vault", e && e.code); });
        render(); break;
      case "signin":
        t.disabled = true; t.textContent = "Opening Google sign-in...";
        F.signIn().catch(function (err) {
          var c = err && err.code || "";
          authErr = c === "auth/popup-blocked" ? "The browser blocked the sign-in window. Allow pop-ups for this site and try again."
            : c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request" ? ""
            : c === "auth/unauthorized-domain" ? "This web address isn't in Firebase's authorized domains yet (Authentication > Settings)."
            : "Sign-in didn't work (" + (c || err && err.message || "error") + ").";
          render();
        });
        break;
      case "signout":
        if (armed !== t) { armed = t; t.textContent = "Tap again: sign out on this computer"; return; }
        armed = null; signOut(); break;
      case "copyuid":
        var uidTxt = user ? user.uid : "";
        (navigator.clipboard ? navigator.clipboard.writeText(uidTxt) : Promise.reject(new Error("no clipboard"))).then(function () { t.textContent = "Copied"; },
          function () { var rg = document.createRange(); rg.selectNodeContents($("#dmUid")); var sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg); t.textContent = "Selected: press Cmd+C"; });
        break;
      case "sclue":
        var sc1 = storyClue(t.getAttribute("data-id"));
        if (sc1) room.set("clues/s_" + sc1.id, { text: sc1.text.slice(0, 200), at: room.now() });
        break;
      case "sfight": storyFight(+t.getAttribute("data-k")); break;
      case "clueadd":
        var ci = $("#clueIn"), ct = ci.value.trim().slice(0, 200);
        if (ct) { ci.value = ""; room.push("clues", { text: ct, at: room.now() }); }
        break;
      case "cluerm": room.remove("clues/" + t.getAttribute("data-k")); break;
      case "hoshow":
        var ho = handoutList().filter(function (x) { return x.id === t.getAttribute("data-id"); })[0];
        if (ho) room.set("handouts/" + ho.id, { t: ho.t, html: ho.html, at: room.now() });
        break;
      case "hohide": room.remove("handouts/" + t.getAttribute("data-id")); break;
      case "ccok": cards = cards.filter(function (c) { return c.type !== t.getAttribute("data-t"); }); coachDraw(); break;
      case "ccnever": dm.coach.never[t.getAttribute("data-t")] = true; saveDm(); cards = cards.filter(function (c) { return c.type !== t.getAttribute("data-t"); }); coachDraw(); break;
      case "coachtoggle":
        dm.coach.off = !dm.coach.off;
        if (dm.coach.off) cards = []; else dm.coach.never = {};      // switching back on brings every kind back
        saveDm(); coachDraw(); break;
      case "levelup":
        if (armed !== t) { armed = t; t.textContent = "Tap again: everyone goes up to level " + Math.min(3, partyLevel() + 1); return; }
        armed = null; levelUp(); break;
      case "leveldown":
        if (armed !== t) { armed = t; t.textContent = "Tap again: back to level " + (partyLevel() - 1); return; }
        armed = null; room.update("meta", { level: Math.max(1, partyLevel() - 1) }); break;
      case "restall":
        if (armed !== t) { armed = t; t.textContent = "Tap again: everyone rests"; return; }
        armed = null;
        heroIds().forEach(function (x) { room.remove("sheets/" + x); room.remove("hp/" + x); });
        break;
      case "fightstart": startFight(); break;
      case "fightopen": var fi = +t.getAttribute("data-i"); openFight = openFight === fi ? -1 : fi; render(); break;
      case "fightsclear":
        if (armed !== t) { armed = t; t.textContent = "Tap again: clear all past fights"; t.classList.add("danger"); return; }
        armed = null; dm.fights = []; openFight = -1; saveDm(); render(); break;
      case "nextturn": nextTurn(); break;
      case "fightend":
        if (armed !== t) { armed = t; t.textContent = "Tap again: end it (knocked-out heroes wake at 1 HP)"; return; }
        armed = null; endFight(); break;
      case "monadd": addMonsters(); break;
      case "monrm":
        var rid = t.getAttribute("data-id");
        if (fight().cur === rid) nextTurn();
        var gone = OP.Fight.order(fight()).filter(function (x) { return x.id === rid; })[0];
        if (gone) fightNote("gone", gone.name);
        room.remove("combat/order/" + rid); room.remove("dm/fight/" + rid); break;
      case "fhp":
        var id = t.getAttribute("data-id"), d = dm.step * +t.getAttribute("data-d");
        if (id.indexOf("h_") === 0) { var hh = hpOf(id.slice(2)); room.set("hp/" + id.slice(2), { hp: Math.max(0, Math.min(hh.max, hh.hp + d)) }); }
        else {
          var m = mons()[id]; if (!m) break;
          var nv = Math.max(0, Math.min(+m.max, +m.hp + d));
          room.set("dm/fight/" + id + "/hp", nv);
          room.set("combat/order/" + id + "/out", nv === 0 ? true : null);
        }
        break;
      case "hdmode":
        hd.mode = t.getAttribute("data-m");
        Array.prototype.forEach.call(document.querySelectorAll(".hdmode button"), function (b) { var on = b === t; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
        $(".hdice").className = "hdice" + (hd.mode ? " " + hd.mode : ""); break;
      case "hdroll": hdRoll(); break;
      case "hdlast": if ($("#hdPop").hidden) hdShow(); else $("#hdPop").hidden = true; break;
      case "hdclose": $("#hdPop").hidden = true; break;
      case "hdhist": if (!$("#hdPop").hidden && hd.all) $("#hdPop").hidden = true; else hdShowAll(); break;
      case "hdclear":
        if (hd.all) { dm.myRolls = []; saveDm(); hdShowAll(); break; }
        dm.myRolls = dm.myRolls && dm.myRolls.length ? dm.myRolls.slice(0, 1) : []; saveDm(); hdShow(); break;
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeModal(); $("#hdPop").hidden = true; }
    if (e.key === "Enter" && e.target.id === "codeIn") $('[data-a="reopen"]').click();
    if (e.key === "Enter" && e.target.id === "goCode") $('[data-a="goroom"]').click();
    if (e.key === "Enter" && e.target.id === "dmNoteIn") sendDmNote();
    if (e.key === "Enter" && e.target.id === "clueIn") $('[data-a="clueadd"]').click();
    if (e.key === "Enter" && e.target.closest && e.target.closest(".dmadd-row")) addMonsters();
    if (e.key === "Enter" && e.target.getAttribute && e.target.getAttribute("data-init") !== null) e.target.blur();
  });
  // Picking the story file.
  document.addEventListener("change", function (e) {
    if (e.target.id !== "storyFile") return;
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onerror = function () { $("#storyErr").textContent = "Couldn't read that file."; };
    rd.onload = function () {
      var text = String(rd.result || "");
      if (setStory(text)) { vaultPush(text); render(); } else $("#storyErr").textContent = "That isn't a Quest Kit story file.";
    };
    rd.readAsText(f);
  });
  document.addEventListener("input", function (e) { if (reviewing && e.target.closest && e.target.closest("#revForm")) reviewCheck(); });
  document.addEventListener("change", function (e) { if (reviewing && e.target.closest && e.target.closest("#revForm")) reviewCheck(); });
  document.addEventListener("input", function (e) { if (e.target.id === "dmMine") { var s = $("#dmSaved"); if (s) s.textContent = ""; saveMine(); } });
  // Typing an initiative number (for a player who rolled real dice, or to fix one).
  document.addEventListener("change", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-init");
    if (id === null || id === undefined || !fight()) return;
    var v = parseInt(e.target.value, 10);
    room.set("combat/order/" + id + "/init", isFinite(v) ? Math.max(-10, Math.min(50, v)) : null);
  });
  // "x min ago" and the online dots age without any room change.
  setInterval(function () { quietCheck(); if (room && modal.hidden) render(); }, 30000);

  if (F) { render(); F.onUser(onUser); if (F.ready()) onUser(F.user()); }
  else openSaved();
  // For tests/dm-test.js: swap the story in and out (null forgets it).
  function testStory(text) {
    if (text !== null) { var ok = setStory(text); render(); return ok; }
    story = null; dm.sceneId = null; saveDm();
    try { localStorage.removeItem(STORY_KEY); } catch (e) { /* blocked: nothing saved anyway */ }
    render(); return true;
  }
  window.DM = { state: function () { return { dm: dm, D: D, cards: cards, live: live, story: story }; }, room: function () { return room; }, quietCheck: quietCheck, story: testStory };
})();
