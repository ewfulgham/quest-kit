/* =====================================================================
   A click-through test for the DM tool (dm.html), test mode.
   Taps through every tab: party HP and sheets, the dice bar in every
   mode, a whole fight (monsters, initiative, turns, a defeated monster,
   a knocked-out hero, End the fight), long rest, notes both ways, the
   DM's own notes, clues, a handout, level up and set back, the Play tab with the sample
   story (scenes, a story clue, a story fight, a bad file), the coaching tips and their
   switches. It also plays a player through this tab's room connection
   (a roll, a note) and sends junk to check nothing crashes.

   To run: open dm.html?test (test mode, off Firebase) with a room that has at least one hero in it
   (make one in builder.html), and no fight going on. Paste this in the
   browser console:
     var s = document.createElement("script"); s.src = "tests/dm-test.js";
     s.onload = function () { dmTest().then(function (r) { console.log(r); }); }; document.body.appendChild(s);
   A healthy run ends with "errCount": 0. It cleans up after itself and
   puts every hero's HP, the DM's own notes and the loaded story back as
   they were.
   ===================================================================== */
window.dmTest = function () {
  "use strict";
  var errs = [], counts = { dice: 0, turns: 0 };
  var q = function (s) { return document.querySelector(s); };
  var qa = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var room = DM.room(), S = DM.state, D = S().D, dm = S().dm;
  function modalHidden() { var m = document.getElementById("modal"); return !m || m.hidden; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms || 60); }); }
  function until(fn, ms) { var end = Date.now() + (ms || 3000); return new Promise(function (res) { (function go() { if (fn() || Date.now() > end) res(); else setTimeout(go, 50); })(); }); }
  function click(sel, what) { var el = typeof sel === "string" ? q(sel) : sel; if (!el) throw new Error("missing: " + (what || sel)); el.click(); }
  function tab(t) { click('[data-a="tab"][data-t="' + t + '"]', t + " tab"); }
  function bad(where) {
    // (the test's own note and clue have tags on purpose: they must show as plain text)
    var txt = (document.getElementById("app").textContent + document.getElementById("modal").textContent + document.getElementById("coach").textContent)
      .split("test note <b>to the hero</b>").join("").split("<i>test clue</i>").join("");
    var m = txt.match(/undefined|NaN|\[object|<b>|<i>|\{\w+(:[^}]*)?\}/);
    if (m) errs.push(where + ": bad text \"" + m[0] + "\" near " + txt.substr(Math.max(0, txt.indexOf(m[0]) - 40), 70));
  }
  function card(type) { return q('#coach .coachcard[data-type="' + type + '"]'); }
  function nowName() { var r = q(".dmorder tr.now .dmwho b"); return r ? r.textContent : ""; }
  window.addEventListener("error", function (e) { errs.push("JS: " + e.message); });

  var heroes = Object.keys(D.heroes).filter(function (u) { return OP.Rules.build(D.heroes[u]); });
  if (!room || !heroes.length) return Promise.resolve({ errCount: 1, errors: ["Open a room with at least one hero first."] });
  if (D.combat && D.combat.on) return Promise.resolve({ errCount: 1, errors: ["A fight is going on: end it first."] });
  var u0 = heroes[0], name0 = D.heroes[u0].name, max0 = OP.Rules.build(D.heroes[u0], (D.meta || {}).level).hp;
  var hpBefore = JSON.parse(JSON.stringify(D.hp || {})), saved = JSON.parse(JSON.stringify({ tab: dm.tab, step: dm.step, coach: dm.coach }));
  var made = { rolls: [] }, hoId = "", mon = [];
  var notesBefore = D.dm && D.dm.notes ? JSON.parse(JSON.stringify(D.dm.notes)) : null;
  var storyBefore = null; try { storyBefore = localStorage.getItem("questkit.story.v1"); } catch (e) { storyBefore = null; }
  var sceneBefore = dm.sceneId, lvBefore = D.meta && D.meta.level;
  dm.coach = { off: false, never: {} };
  function hpNow(u) { var v = S().D.hp[u] && S().D.hp[u].hp; return typeof v === "number" ? v : OP.Rules.build(S().D.heroes[u], (S().D.meta || {}).level).hp; }

  return until(function () { return S().live; }).then(function () {
    // ---- Table: sheets, HP ----
    tab("table"); bad("table");
    heroes.forEach(function (u) { click('[data-a="sheet"][data-u="' + u + '"]', "sheet " + u); bad("sheet of " + D.heroes[u].name); click('[data-a="closemodal"]'); });
    room.remove("hp/" + u0);
    return wait();
  }).then(function () {
    click('[data-a="step"][data-n="1"]');
    var cardOf = function () { return qa(".dmhero").filter(function (h) { return h.querySelector(".dmname").textContent === name0; })[0]; };
    click(cardOf().querySelector('[data-d="-1"]'));
    return wait().then(function () {
      if (hpNow(u0) !== max0 - 1) errs.push("Hurt 1 gave " + hpNow(u0) + " (max " + max0 + ")");
      click(cardOf().querySelector('[data-d="1"]')); return wait();
    }).then(function () {
      click(cardOf().querySelector('[data-d="1"]')); return wait();          // can't go over max
    }).then(function () {
      if (hpNow(u0) !== max0) errs.push("Heal went to " + hpNow(u0) + ", max " + max0);
      click('[data-a="step"][data-n="10"]');
      var n = Math.ceil(max0 / 10) + 1, p = Promise.resolve();
      for (var i = 0; i < n; i++) p = p.then(function () { click(cardOf().querySelector('[data-d="-1"]')); return wait(); });
      return p;
    }).then(function () {
      if (hpNow(u0) !== 0) errs.push("HP went below 0 or didn't reach it: " + hpNow(u0));
      if (!cardOf().classList.contains("down")) errs.push("knocked-out hero card not marked");
      if (!card("ko")) errs.push("no knocked-out tip");
      bad("table, knocked out");
      room.remove("hp/" + u0); return wait();
    });
  }).then(function () {
    // ---- Dice bar: every die, every mode; nothing goes to the room ----
    var rollsBefore = Object.keys(S().D.rolls).length;
    ["", "adv", "dis"].forEach(function (mode) {
      click('[data-a="hdmode"][data-m="' + mode + '"]');
      [4, 6, 8, 10, 12, 20, 100].forEach(function (d) {
        q("#hdDie").value = String(d); q("#hdCount").value = "2"; q("#hdMod").value = "-1";
        click('[data-a="hdroll"]'); counts.dice++;
        var v = +q("#hdOut").textContent;
        if (!(v >= 2 - 1 && v <= 2 * d - 1)) errs.push("2d" + d + "-1 " + mode + " gave " + v);
        if (q("#hdPop").hidden) errs.push("dice popup didn't show");
      });
    });
    click('[data-a="hdmode"][data-m=""]'); q("#hdDie").value = "20"; q("#hdCount").value = "1"; q("#hdMod").value = "0"; click('[data-a="hdclose"]');
    return wait().then(function () { if (Object.keys(S().D.rolls).length !== rollsBefore) errs.push("the DM's roll was sent to the room"); });
  }).then(function () {
    // ---- A fight ----
    tab("combat"); bad("combat, no fight");
    click('[data-a="fightstart"]'); return wait();
  }).then(function () {
    if (!card("fight")) errs.push("no fight tip");
    if (!q('[data-a="nextturn"]').disabled) errs.push("First turn allowed before anyone rolled");
    // bad monsters are refused
    [["", "10", "3"], ["Test Rat", "0", "3"], ["Test Rat", "10", "0"]].forEach(function (b) {
      q("#mName").value = b[0]; q("#mAc").value = b[1]; q("#mHp").value = b[2]; click('[data-a="monadd"]');
      if (!q("#mErr").textContent) errs.push("monster " + JSON.stringify(b) + " was allowed");
    });
    q("#mName").value = "Test Rat"; q("#mCount").value = "2"; q("#mAc").value = "10"; q("#mHp").value = "3"; q("#mInit").value = "0";
    click('[data-a="monadd"]');
    return wait();
  }).then(function () {
    var rats = OP.Fight.order(S().D.combat).filter(function (e) { return !e.hero; });
    if (rats.map(function (e) { return e.name; }).sort().join() !== "Test Rat 1,Test Rat 2") errs.push("monsters: " + rats.map(function (e) { return e.name; }).join());
    if (q("#mErr").textContent) errs.push("good monster refused: " + q("#mErr").textContent);
    // a player rolls initiative in the app with Advantage on
    made.rolls.push(room.push("rolls", { uid: u0, hero: name0, label: "Initiative (advantage)", detail: "rolled 4 and 17, kept 17 +1", total: 18, at: room.now() }));
    return wait(250);
  }).then(function () {
    var e0 = OP.Fight.order(S().D.combat).filter(function (e) { return e.hero === u0; })[0];
    if (!e0 || e0.init !== 18) errs.push("Initiative rolled with advantage didn't reach the fight: " + JSON.stringify(e0));
    var fr = q(".dmfightrolls");
    if (!fr || !/Initiative \(advantage\)/.test(fr.textContent)) errs.push("players' rolls not shown on the Combat tab");
    // heroes type in their numbers (a player who rolled real dice)
    qa('[data-init^="h_"]').forEach(function (inp, i) { inp.value = String(25 - i); inp.dispatchEvent(new Event("change", { bubbles: true })); });
    return wait();
  }).then(function () {
    if (q(".dmwait")) errs.push("still waiting for initiative after typing it");
    click('[data-a="nextturn"]'); return wait();
  }).then(function () {
    if (nowName() !== name0 && heroes.length === 1) errs.push("first turn went to " + nowName());
    // Rat 1 defeated, the first hero knocked out: both must be skipped.
    click('[data-a="step"][data-n="10"]');
    var rat1 = qa(".dmorder tbody tr").filter(function (r) { return r.querySelector(".dmwho b").textContent === "Test Rat 1"; })[0];
    click(rat1.querySelector('[data-d="-1"]'));
    return wait();
  }).then(function () {
    var rat1 = qa(".dmorder tbody tr").filter(function (r) { return r.querySelector(".dmwho b").textContent === "Test Rat 1"; })[0];
    if (!rat1.classList.contains("out")) errs.push("Rat 1 at 0 HP not marked defeated");
    room.set("hp/" + u0, { hp: 0 });
    return wait();
  }).then(function () {
    var seen = [], seenIds = [], rounds = S().D.combat.round, p = Promise.resolve();
    for (var i = 0; i < heroes.length * 2 + 4; i++) p = p.then(function () {
      click('[data-a="nextturn"]'); return wait().then(function () { seen.push(nowName()); seenIds.push(S().D.combat.cur); counts.turns++; });
    });
    return p.then(function () {
      if (seen.indexOf("Test Rat 1") >= 0) errs.push("a defeated monster got a turn");
      if (seenIds.indexOf("h_" + u0) >= 0) errs.push("a knocked-out hero got a turn");   // by id: two heroes can share a name
      if (seen.indexOf("Test Rat 2") < 0) errs.push("Rat 2 never got a turn: " + seen.join(", "));
      if (S().D.combat.round <= rounds) errs.push("the round never went up");
      if (!card("monster") && seen[seen.length - 1] === "Test Rat 2") errs.push("no monster-turn tip");
      bad("combat");
      click("#fightEnd"); click("#fightEnd"); return wait();
    });
  }).then(function () {
    if (S().D.combat && S().D.combat.on) errs.push("fight didn't end");
    if (S().D.dm && S().D.dm.fight) errs.push("monsters left in dm/fight");
    if (hpNow(u0) !== 1) errs.push("knocked-out hero woke at " + hpNow(u0) + " HP, not 1");
    if (!card("fightend")) errs.push("no fight-over tip");
    // fight history: saved on end, listed on the Combat tab, opens to the details
    var f = (S().dm.fights || [])[0];
    if (!f || Date.now() - f.at > 10000) errs.push("fight wasn't saved to the history");
    else {
      var rat = f.who.filter(function (x) { return x.n === "Test Rat 1"; })[0], me = f.who.filter(function (x) { return x.hero && x.n === S().D.heroes[u0].name && x.down; })[0];
      if (!rat || !rat.down) errs.push("history: defeated rat not marked");
      if (!me) errs.push("history: knocked-out hero not marked");
      if (!(f.rounds >= 2)) errs.push("history: rounds " + f.rounds);
      tab("combat");
      if (!q('.dmpast [data-a="fightopen"][data-i="0"]')) errs.push("no Past fights list");
      else {
        if (q('.dmpast [data-a="fightopen"][data-i="0"]').getAttribute("aria-expanded") !== "true") errs.push("newest fight not open");
        if (q(".dmpast").textContent.indexOf("Test Rat 1") < 0) errs.push("past fight details missing the rat");
        click('.dmpast [data-a="fightopen"][data-i="0"]');
        if (q(".dmpast table")) errs.push("past fight didn't close");
        bad("past fights");
      }
      S().dm.fights.shift();   // leave the DM's real history as it was
    }
    // ---- Long rest ----
    tab("table"); click("#restAll"); click("#restAll"); return wait();
  }).then(function () {
    heroes.forEach(function (u) { if (hpNow(u) !== OP.Rules.build(S().D.heroes[u], (S().D.meta || {}).level).hp) errs.push(S().D.heroes[u].name + " not full after long rest"); });
    // ---- Notes ----
    tab("notes"); bad("notes");
    click('[data-a="thread"][data-u="' + u0 + '"]');
    q("#dmNoteIn").value = "test note <b>to the hero</b>"; click('[data-a="dmnote"]');
    return wait();
  }).then(function () {
    if (q("#dmNoteIn").value) errs.push("note box not emptied");
    if (!qa(".dmnotes .msg.me").some(function (m) { return m.firstChild.textContent === "test note <b>to the hero</b>"; })) errs.push("sent note not shown as plain text");
    tab("table");
    room.push("notes/" + u0, { from: "p", text: "test note from the player", at: room.now() + 1000 });
    return wait();
  }).then(function () {
    if (!q('[data-t="notes"] .tabwarn')) errs.push("no unread count on the Notes tab");
    if (!card("note")) errs.push("no secret-note tip");
    tab("notes");
    if (q('[data-t="notes"] .tabwarn')) errs.push("unread count stayed after opening the thread");
    q("#dmMine").value = "test: my own notes";
    q("#dmMine").dispatchEvent(new Event("input", { bubbles: true }));
    return wait(900);
  }).then(function () {
    var mine = S().D.dm && S().D.dm.notes;
    if (!mine || mine.text !== "test: my own notes") errs.push("my notes not saved: " + JSON.stringify(mine));
    // ---- Clues and a handout ----
    tab("clues"); bad("clues");
    Object.keys(S().D.clues).forEach(function (k) { if (S().D.clues[k] && S().D.clues[k].text === "<i>test clue</i>") room.remove("clues/" + k); });   // from a run that crashed
    q("#clueIn").value = "<i>test clue</i>"; click('[data-a="clueadd"]');
    // The first handout in the list (the loaded story's, or the sample): start it hidden.
    var hoBtn = q('#view [data-a="hoshow"], #view [data-a="hohide"]');
    hoId = hoBtn ? hoBtn.getAttribute("data-id") : "";
    if (!hoId) { errs.push("no handouts to show"); return; }
    room.remove("handouts/" + hoId);
    return wait();
  }).then(function () {
    if (hoId) click('[data-a="hoshow"][data-id="' + hoId + '"]');
    return wait();
  }).then(function () {
    var li = qa(".dmclues li").filter(function (l) { return l.firstChild.textContent === "<i>test clue</i>"; })[0];
    if (!li) errs.push("clue not shown as plain text");
    if (hoId && (!S().D.handouts[hoId] || !q('[data-a="hohide"][data-id="' + hoId + '"]'))) errs.push("handout not showing");
    if (li) click(li.querySelector('[data-a="cluerm"]'));
    if (hoId) click('[data-a="hohide"][data-id="' + hoId + '"]');
    return wait();
  }).then(function () {
    if (qa(".dmclues li").some(function (l) { return l.firstChild.textContent === "<i>test clue</i>"; })) errs.push("clue not removed");
    if (hoId && S().D.handouts[hoId]) errs.push("handout not hidden");
    // ---- Tips: a player's roll, then the switches ----
    made.rolls.push(room.push("rolls", { uid: u0, hero: name0, label: "Stealth", detail: "12 +2", total: 14, at: room.now() }));
    return wait();
  }).then(function () {
    if (!card("roll") || !/rolled 14/.test(card("roll").textContent)) errs.push("no roll tip");
    click('#coach [data-a="ccok"][data-t="roll"]');
    if (card("roll")) errs.push("Got it didn't close the tip");
    click('#coach [data-a="ccnever"][data-t="note"]');
    if (!dm.coach.never.note) errs.push("Don't show again wasn't saved");
    room.push("notes/" + u0, { from: "p", text: "test note 2", at: room.now() + 2000 });
    return wait();
  }).then(function () {
    if (card("note")) errs.push("a tip came back after Don't show again");
    click("#coachBtn");
    if (!q("#coach").hidden || q("#coachBtn").textContent !== "Tips: off") errs.push("Tips off didn't hide the tips");
    made.rolls.push(room.push("rolls", { uid: u0, hero: name0, label: "Athletics", detail: "3", total: 3, at: room.now() }));
    return wait();
  }).then(function () {
    if (!q("#coach").hidden) errs.push("a tip showed with Tips off");
    click("#coachBtn");
    if (dm.coach.off || dm.coach.never.note) errs.push("Tips on didn't bring every kind back");
    // ---- Junk from the room must not crash anything ----
    room.set("clues/zjunk", "just a string");
    room.set("notes/" + u0 + "/zjunk", { from: "p", text: 5, at: "x" });
    room.set("rolls/zjunk", { label: 7 });
    room.set("heroes/zjunk", { cls: "constructor", race: "toString", name: "<b>junk</b>" });
    room.set("handouts/zjunk", { t: 5 });
    return wait();
  }).then(function () {
    ["play", "table", "combat", "notes", "clues"].forEach(function (t) { tab(t); bad(t + " after junk"); });
    if (q('[data-u="zjunk"]')) errs.push("a junk hero was listed");
  }).then(function () {
    // ---- Level up the party (and set it back) ----
    tab("table");
    if (lvBefore === 3) return;
    room.set("hp/" + u0, { hp: 1 });
    return wait().then(function () {
      click("#levelUpT", "level up button"); click("#levelUpT");
      return wait();
    }).then(function () {
      var want = (lvBefore || 1) + 1;
      if (S().D.meta.level !== want) errs.push("level up set level " + S().D.meta.level);
      if (S().D.hp[u0]) errs.push("level up didn't rest the party");
      if (q(".dmsub").textContent.indexOf("Level " + want) < 0) errs.push("hero card didn't show level " + want);
      if (hpNow(u0) !== OP.Rules.build(S().D.heroes[u0], want).hp) errs.push("HP isn't the level " + want + " max");
      click("#roomChip"); click("#levelDown", "set back button"); click("#levelDown");
      return wait();
    }).then(function () {
      if ((S().D.meta.level || 1) !== (lvBefore || 1)) errs.push("set back gave level " + S().D.meta.level);
      click('[data-a="closemodal"]');
    });
  }).then(function () {
    // ---- Play tab, with the sample story ----
    return fetch("data/sample-story.json", { cache: "no-cache" }).then(function (r) { return r.text(); });
  }).then(function (text) {
    if (!DM.story(text)) { errs.push("the sample story didn't load"); return; }
    if (DM.story("{}") || DM.story("not json") || DM.story('{"app":"questkit-story","scenes":[{"title":"no id"}]}')) errs.push("a bad story file was accepted");
    if (!S().story || S().story.id !== "sample") errs.push("a bad story file replaced the loaded one");
    tab("play"); bad("play");
    var ids = qa('.pnav [data-a="scene"]').map(function (b) { return b.getAttribute("data-id"); });
    if (ids.length !== S().story.scenes.length + 1) errs.push("scene list has " + ids.length + " entries");
    ids.forEach(function (id) {
      click('[data-a="scene"][data-id="' + id + '"]'); bad("scene " + id);
      if (id !== "_about" && !q(".dmread")) errs.push("scene " + id + " has no read-aloud box");
    });
    room.remove("clues/s_hoof");
    return wait();
  }).then(function () {
    if (!S().story) return;
    click('[data-a="scene"][data-id="market"]');
    click('[data-a="sclue"][data-id="hoof"]', "story clue button");
    return wait();
  }).then(function () {
    if (!S().story) return;
    var c = S().D.clues.s_hoof;
    if (!c || c.text !== "Goat hoofprints lead toward the cabbage stall.") errs.push("story clue not on the board");
    if (q('[data-a="sclue"][data-id="hoof"]')) errs.push("story clue button still there after adding");
    if (!/Clues found: 1 of 2/.test(q(".dmsc-top").textContent)) errs.push("clue count wrong: " + q(".dmsc-top").textContent);
    made.rolls.push(room.push("rolls", { uid: u0, hero: name0, label: "Perception", detail: "12", total: 12, at: room.now() }));
    return wait();
  }).then(function () {
    if (!S().story) return;
    if (!card("roll") || !/DC 10.*they make it/.test(card("roll").textContent)) errs.push("roll tip didn't use the scene's DC: " + (card("roll") ? card("roll").textContent.slice(0, 90) : "no tip"));
    tab("clues");
    if (q('.dmfromstory [data-id="hoof"]')) errs.push("Clues tab still offers a clue that's on the board");
    tab("play"); click('[data-a="scene"][data-id="stall"]');
    click('[data-a="sfight"]', "story fight button");
    return wait();
  }).then(function () {
    if (!S().story) return;
    var c = S().D.combat;
    mon = c && c.on ? Object.keys(c.order).filter(function (k) { return !c.order[k].hero; }) : [];
    if (mon.length !== 2) errs.push("story fight added " + mon.length + " monsters");
    if (dm.tab !== "combat") errs.push("story fight didn't open Combat");
    if (qa(".dmatk").length !== 2) errs.push("monster attack lines not shown");
    bad("story fight");
    mon.forEach(function (k) { room.set("dm/fight/" + k + "/hp", 0); });
    return wait();
  }).then(function () {
    if (!S().story) return;
    if (!card("alldown")) errs.push("no tip when every monster was down");
    click("#fightEnd"); click("#fightEnd");
    room.remove("clues/s_hoof");
    return wait();
  }).then(function () {
    if (S().D.combat && S().D.combat.on) errs.push("story fight didn't end");
  }).then(function () {
    // ---- a hero moves to a new device (the DM says yes), then the DM removes it ----
    var h = JSON.parse(JSON.stringify(D.heroes[u0])); h.name = "Move Test"; h.at = room.now();
    room.set("heroes/zmoveA", h); room.set("hp/zmoveA", { hp: 3 });
    room.set("notes/zmoveA/k1", { from: "p", text: "move me", at: room.now() });
    click('[data-a="tab"][data-t="table"]');
    return wait(150);
  }).then(function () {
    room.set("players/zmoveB", { seen: room.now(), claim: "zmoveA" });
    return wait(150);
  }).then(function () {
    var c = q(".dmclaim");
    if (!c || !/Move Test/.test(c.textContent)) errs.push("no Allow box for a new device");
    if (!card("claim")) errs.push("no tip for a new device");
    click('[data-a="claimok"][data-u="zmoveB"]', "Yes, move");
    return wait(150);
  }).then(function () {
    var d = S().D;
    if (!d.heroes.zmoveB || d.heroes.zmoveB.name !== "Move Test") errs.push("hero didn't move to the new device");
    if (d.heroes.zmoveA || d.hp.zmoveA || d.notes.zmoveA || d.players.zmoveA) errs.push("old device still has the hero's things");
    if (!d.hp.zmoveB || d.hp.zmoveB.hp !== 3) errs.push("HP didn't move: " + JSON.stringify(d.hp.zmoveB));
    if (!d.notes.zmoveB) errs.push("notes didn't move");
    if (!d.players.zmoveB || d.players.zmoveB.claim) errs.push("request not cleared after yes");
    if (q(".dmclaim")) errs.push("Allow box still showing after yes");
    room.set("players/zmoveC", { seen: room.now(), claim: "zmoveB" });
    return wait(150);
  }).then(function () {
    click('[data-a="claimno"][data-u="zmoveC"]', "No");
    return wait(150);
  }).then(function () {
    var d = S().D;
    if (d.players.zmoveC) errs.push("No didn't clear the request");
    if (!d.heroes.zmoveB) errs.push("No moved the hero anyway");
    click('[data-a="sheet"][data-u="zmoveB"]', "sheet of moved hero");
    click('[data-a="kick"]', "Send out of the room");
    return wait(150);
  }).then(function () {
    if (!modalHidden()) errs.push("sheet still open after Send out");
    if (!S().D.heroes.zmoveB) errs.push("Send out deleted the hero");
    if (S().D.players.zmoveB) errs.push("Send out left the device marked as here");
    return room.once("kick/zmoveB");
  }).then(function (t) {
    if (typeof t !== "number") errs.push("Send out didn't record a time: " + JSON.stringify(t));
    click('[data-a="sheet"][data-u="zmoveB"]', "sheet of moved hero");
    click('[data-a="rmhero"]', "Delete hero");
    if (!/Tap again/.test(q('[data-a="rmhero"]').textContent)) errs.push("Remove didn't ask twice");
    if (!S().D.heroes.zmoveB) errs.push("Remove happened on the first tap");
    click('[data-a="rmhero"]');
    return wait(150);
  }).then(function () {
    var d = S().D;
    if (d.heroes.zmoveB || d.hp.zmoveB || d.notes.zmoveB || d.players.zmoveB) errs.push("Remove left things behind");
    return room.once("kick/zmoveB").then(function (t) { if (t) errs.push("Delete left the send-out time behind"); });
    if (!modalHidden()) errs.push("sheet still open after Remove");
  }).then(function () {
    // ---- a device that already plays a hero asks for another: yes swaps them ----
    var h = JSON.parse(JSON.stringify(D.heroes[u0]));
    var ha = JSON.parse(JSON.stringify(h)); ha.name = "Switch From"; ha.at = room.now();
    var hb = JSON.parse(JSON.stringify(h)); hb.name = "Switch To"; hb.at = room.now() + 1;
    room.set("heroes/zswA", ha); room.set("hp/zswA", { hp: 5 }); room.set("notes/zswA/k1", { from: "p", text: "old notes", at: room.now() });
    room.set("heroes/zswB", hb); room.set("hp/zswB", { hp: 2 }); room.set("players/zswB", { seen: room.now() });
    room.set("players/zswA", { seen: room.now(), claim: "zswB" });
    tab("table");
    return until(function () { return q('[data-a="claimok"][data-u="zswA"]'); });
  }).then(function () {
    var c = q('[data-a="claimok"][data-u="zswA"]');
    if (!c) { errs.push("no swap box for a device that has a hero"); return; }
    if (!/Switch From's device wants to play Switch To instead/.test(c.parentNode.textContent) || !/Switch To's device gets Switch From/.test(c.parentNode.textContent)) errs.push("swap box text: " + c.parentNode.textContent);
    c.click();
    return wait(150);
  }).then(function () {
    var d = S().D;
    if (!d.heroes.zswA || d.heroes.zswA.name !== "Switch To") errs.push("swap: the asking device didn't get the new hero");
    if (!d.heroes.zswB || d.heroes.zswB.name !== "Switch From") errs.push("swap: the other device didn't get the first hero");
    if (!d.hp.zswA || d.hp.zswA.hp !== 2 || !d.hp.zswB || d.hp.zswB.hp !== 5) errs.push("swap: HP didn't go with the heroes: " + JSON.stringify([d.hp.zswA, d.hp.zswB]));
    if (d.notes.zswA || !d.notes.zswB) errs.push("swap: notes didn't go with the hero");
    if (!d.players.zswA || d.players.zswA.claim || !d.players.zswB) errs.push("swap: device records wrong: " + JSON.stringify([d.players.zswA, d.players.zswB]));
    if (q('[data-a="claimok"][data-u="zswA"]')) errs.push("switch box still showing after yes");
  }).then(function () {
    // ---- a hero made from scratch: review, send back, edit, approve ----
    tab("table");
    room.set("heroes/zcustT", { cls: "custom", race: "custom", level: 1, skills: ["Stealth"], name: "Zed Custom", look: "", why: "", at: room.now(),
      custom: { cls: "Sky Pirate", race: "Cloud Fox", abil: { str: 11, dex: 16, con: 13, int: 10, wis: 9, cha: 13 }, rolls: [13, 13, 11, 10, 9, 11], rerolled: false,
        hp: 11, hpRoll: 5, ac: 15, speed: 30, saves: ["dex", "cha"], attacks: [{ name: "Hook", hit: 5, dmg: "2d6+4" }], powers: [{ name: "Gust", text: "Jump far." }] } });
    return until(function () { return q('[data-a="review"][data-u="zcustT"]'); });
  }).then(function () {
    if (!q('[data-a="review"][data-u="zcustT"]')) errs.push("no Review box for a custom hero");
    if (S().D.heroes.zcustT && q(".qhp") && q(".qhp").textContent.indexOf("Zed Custom") >= 0) errs.push("unapproved custom hero is in the party");
    if (!card("review")) errs.push("no coaching card for a custom hero");
    click('[data-a="review"][data-u="zcustT"]');
    var ty = function (id, v) { var e = q("#" + id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); };
    ty("rvAD0", "3d6");
    if (!q("#rvOk").disabled) errs.push("Approve on with damage over the limit");
    ty("rvAD0", "1d8+2");
    if (q("#rvOk").disabled) errs.push("Approve off with good numbers: " + q("#rvWhy").textContent);
    bad("review form");
    q("#rvNote").value = "Smaller hook please";
    click('[data-a="revback"]');
    return wait(150);
  }).then(function () {
    var a = S().D.approved.zcustT;
    if (!a || a.ok !== false || a.note !== "Smaller hook please" || a.at !== S().D.heroes.zcustT.at) errs.push("Send back wrote " + JSON.stringify(a));
    if (!modalHidden()) errs.push("review still open after Send back");
    click('[data-a="review"][data-u="zcustT"]');
    var e = q("#rvAD0"); e.value = "1d8+2"; e.dispatchEvent(new Event("input", { bubbles: true }));
    click("#rvOk");
    return wait(150);
  }).then(function () {
    var h = S().D.heroes.zcustT, a = S().D.approved.zcustT;
    if (!a || a.ok !== true || a.at !== h.at) errs.push("Approve didn't match the hero version");
    if (h.custom.attacks[0].dmg !== "1d8+2") errs.push("the DM's edit wasn't saved: " + h.custom.attacks[0].dmg);
    if (q('[data-a="review"][data-u="zcustT"]')) errs.push("Review box still there after Approve");
    if (q(".qhp").textContent.indexOf("Zed Custom") < 0) errs.push("approved custom hero not in the party");
    // the player changes it: needs a look again
    var nh = JSON.parse(JSON.stringify(h)); nh.at = room.now() + 1; nh.custom.ac = 16;
    room.set("heroes/zcustT", nh);
    return wait(150);
  }).then(function () {
    if (!q('[data-a="review"][data-u="zcustT"]')) errs.push("a changed custom hero didn't need approval again");
  }).then(function () {
    // ---- clean up ----
    ["zmoveA", "zmoveB", "zmoveC", "zcustT", "zswA", "zswB"].forEach(function (k) { ["heroes/", "hp/", "notes/", "players/", "sheets/", "kick/", "approved/"].forEach(function (p) { room.remove(p + k); }); });
    ["clues/zjunk", "notes/" + u0 + "/zjunk", "rolls/zjunk", "heroes/zjunk", "handouts/zjunk"].forEach(function (p) { room.remove(p); });
    room.set("dm/notes", notesBefore);
    room.update("meta", { level: lvBefore || null });
    DM.story(storyBefore); dm.sceneId = sceneBefore;
    var notes = S().D.notes[u0] || {};
    Object.keys(notes).forEach(function (k) { if (/^test note/.test(notes[k].text)) room.remove("notes/" + u0 + "/" + k); });
    made.rolls.forEach(function (k) { room.remove("rolls/" + k); });
    room.set("hp", Object.keys(hpBefore).length ? hpBefore : null);
    dm.tab = saved.tab; dm.step = saved.step; dm.coach = saved.coach || { off: false, never: {} };
    click('[data-a="tab"][data-t="' + dm.tab + '"]');
    return wait();
  }).then(function () {
    return { dice: counts.dice, turns: counts.turns, errCount: errs.length, errors: errs.slice(0, 40) };
  }, function (e) {
    errs.push("CRASH: " + e.message);
    return { errCount: errs.length, errors: errs };
  });
};
