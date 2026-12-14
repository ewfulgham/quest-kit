/* =====================================================================
   A click-through test for the player app (player.html), test mode.
   Taps every roll button, the HP controls, slots, a DM long rest, a
   DM level-up (the "Level N!" popup), a
   fight (initiative, whose turn), every die
   in every mode, then plays the DM through this tab's own room
   connection: adds a clue, sends a note, shows a handout, and sends
   some junk to check it can't crash the page.

   To run (test mode: add ?test to each address, which keeps the tab
   off Firebase): open dm.html?test and start or reopen a game, then join it in
   player.html with a finished hero. On the Sheet, paste this in the
   browser console:
     var s = document.createElement("script"); s.src = "tests/player-test.js";
     s.onload = function () { playerTest().then(function (r) { console.log(r); }); }; document.body.appendChild(s);
   A healthy run ends with "errCount": 0. It cleans up the clues, notes
   and handout it added, and leaves your hero at full HP.
   ===================================================================== */
window.playerTest = function () {
  "use strict";
  var errs = [], counts = { rolls: 0, dice: 0 }, lv0;
  var q = function (s) { return document.querySelector(s); };
  var qa = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var P = window.PLAYER, room = P.room(), me = P.state().me, u = P.state().uid;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms || 40); }); }
  function click(sel, what) { var el = typeof sel === "string" ? q(sel) : sel; if (!el) throw new Error("missing: " + (what || sel)); el.click(); }
  function tab(t) { click('[data-a="tab"][data-t="' + t + '"]', t + " tab"); }
  function hp() { return +q(".pstat.hp b").textContent; }
  function bad(where) {
    var txt = document.getElementById("papp").textContent, m = txt.match(/undefined|NaN|\[object|\{\w+(:[^}]*)?\}/);
    if (m) errs.push(where + ": bad text \"" + m[0] + "\" near " + txt.substr(Math.max(0, txt.indexOf(m[0]) - 40), 70));
  }
  function popTotal(where) {
    var p = q(".ppop"); if (!p) { errs.push(where + ": no roll popup"); return NaN; }
    var v = +q(".ppop .pp-v").textContent;
    if (!isFinite(v)) errs.push(where + ": popup total " + q(".ppop .pp-v").textContent);
    click(".ppop"); return v;
  }
  window.addEventListener("error", function (e) { errs.push("JS: " + e.message); });
  if (P.state().screen !== "main" || !room) return Promise.resolve({ errCount: 1, errors: ["Join a room with a finished hero first."] });

  return Promise.resolve().then(function () {
    // ---- Sheet: every roll button ----
    tab("sheet"); me.mode = ""; bad("sheet");
    var rollers = qa('[data-a="roll"], [data-a="dmg"]').map(function (b) { return [b.getAttribute("data-a"), b.getAttribute("data-l")]; });
    rollers.forEach(function (r) {
      click('[data-a="' + r[0] + '"][data-l="' + r[1].replace(/"/g, '\\"') + '"]', r[1]);
      var v = popTotal(r[1]); counts.rolls++;
      if (r[0] === "roll" && !(v >= -10 && v <= 40)) errs.push(r[1] + ": odd d20 total " + v);
    });
    if (me.rolls[0] && me.rolls[0].label !== rollers[rollers.length - 1][1]) errs.push("last roll not first in my rolls");

    // ---- HP ----
    var max = P.state().D.heroes[u] ? OP.Rules.build(P.state().D.heroes[u], (P.state().D.meta || {}).level).hp : 0;
    for (var i = 0; i < 60; i++) click('[data-a="hpstep"][data-d="1"]');
    if (+q(".pstep b").textContent !== 50) errs.push("HP step not capped at 50");
    click('[data-a="hp"][data-d="-1"]');
    if (hp() !== 0 || !q(".pko")) errs.push("Hurt 50 didn't knock out (HP " + hp() + ")");
    click('[data-a="hp"][data-d="1"]');
    if (hp() !== max) errs.push("Heal 50 went to " + hp() + ", max is " + max);
    for (i = 0; i < 60; i++) click('[data-a="hpstep"][data-d="-1"]');
    click('[data-a="hp"][data-d="-1"]');
    if (hp() !== max - 1) errs.push("Hurt 1 gave " + hp());

    // ---- slots and uses, then long rest ----
    var pips = qa(".pip").length;
    qa(".pip").forEach(function (p, n) { click(qa(".pip")[n]); });
    if (pips && !qa(".pip.used").length) errs.push("tapping circles used nothing");
    // Long rest is the DM's button: it clears this hero's used slots and HP.
    if (q('[data-a="rest"]')) errs.push("players still have a rest button");
    room.remove("sheets/" + u); room.remove("hp/" + u);
    return wait();
  }).then(function () {
    if (qa(".pip.used").length) errs.push("long rest left used circles");
    if (hp() !== +q(".pstat.hp small").textContent.replace(/\D/g, "")) errs.push("long rest didn't fill HP");

    // ---- A fight: roll initiative, then my turn ----
    if (P.state().D.combat && P.state().D.combat.on) { errs.push("a real fight is on: test skipped the fight part"); return; }
    var order = {}; order["h_" + u] = { name: "Me", hero: u, init: null }; order.m_ztest = { name: "Test Goblin", init: 30 };
    room.set("combat", { on: true, started: room.now(), round: 1, cur: null, order: order });
    return wait().then(function () {
      if (!q('.pfight [data-a="roll"][data-l="Initiative"]')) errs.push("no Roll initiative button in a fight");
      room.set("combat/order/h_" + u + "/init", 12); room.set("combat/cur", "m_ztest");
      return wait();
    }).then(function () {
      if (!/Now: Test Goblin/.test(q(".pfight").textContent) || !/get ready/.test(q(".pfight").textContent)) errs.push("fight banner: " + q(".pfight").textContent);
      room.set("combat/cur", "h_" + u); return wait();
    }).then(function () {
      if (!q(".pfight.mine")) errs.push("no YOUR TURN banner");
      room.remove("combat"); return wait();
    }).then(function () { if (q(".pfight")) errs.push("fight banner stayed after the fight"); });
  }).then(function () {
    // ---- Dice: every die, every mode ----
    tab("dice"); bad("dice");
    ["", "adv", "dis"].forEach(function (mode) {
      click('[data-a="mode"][data-m="' + mode + '"]');
      [4, 6, 8, 10, 12, 20, 100].forEach(function (d) {
        click('[data-a="die"][data-n="' + d + '"]');
        var n = me.dice.n, m = me.dice.mod;
        click('[data-a="rolldice"]'); var v = popTotal("d" + d + " " + mode); counts.dice++;
        if (!(v >= n + m && v <= n * d + m)) errs.push(n + "d" + d + m + " " + mode + ": " + v + " out of range");
      });
    });
    click('[data-a="step"][data-k="n"][data-d="1"]'); click('[data-a="step"][data-k="mod"][data-d="1"]');
    if (!/ROLL 2d100\+1/.test(q(".proll").textContent)) errs.push("dice button says " + q(".proll").textContent);
    click('[data-a="step"][data-k="n"][data-d="-1"]'); click('[data-a="step"][data-k="mod"][data-d="-1"]');
    click('[data-a="mode"][data-m=""]'); click('[data-a="die"][data-n="20"]');

    // ---- Notes ----
    tab("notes"); bad("notes");
    q("#noteIn").value = "test note <b>bold?</b>";
    click('[data-a="note"]');
    return wait();
  }).then(function () {
    if (q("#noteIn").value) errs.push("note box not emptied");
    var mine = qa(".msg.me").map(function (m) { return m.firstChild.textContent; });
    if (mine.indexOf("test note <b>bold?</b>") < 0) errs.push("sent note not shown as plain text");
    tab("sheet");
    room.push("notes/" + u, { from: "dm", text: "test note from the DM", at: room.now() + 1000 });
    return wait();
  }).then(function () {
    if (!q('[data-t="notes"] .pbadge')) errs.push("no unread badge for a DM note");
    tab("notes");
    if (q('[data-t="notes"] .pbadge')) errs.push("badge still there after opening Notes");
    if (!qa(".msg.them").some(function (m) { return /test note from the DM/.test(m.textContent); })) errs.push("DM note not shown");

    // ---- Clues and a handout ----
    room.set("clues/ztest", { text: "<i>The fiddle case was empty</i>", at: room.now() });
    room.set("handouts/ztest", { t: "Test handout", at: room.now(), html: '<div class="page" style="width:500px;padding:20px;background:#fff">Test handout</div>' });
    return wait(80);
  }).then(function () {
    var ho = q("#hoView");
    if (ho.hidden || !/Test handout/.test(ho.textContent)) errs.push("handout didn't pop up");
    click('[data-a="hoclose"]');
    if (!ho.hidden) errs.push("handout didn't close");
    tab("clues"); bad("clues");
    if (!qa("ul.pclues li").some(function (li) { return li.textContent === "<i>The fiddle case was empty</i>"; })) errs.push("clue not shown as plain text");
    if (!q('[data-a="ho"][data-id="ztest"]')) errs.push("no handout button on Clues");
    room.remove("handouts/ztest");
    // Junk from the room must not crash anything.
    room.set("clues/zjunk", "just a string");
    room.set("handouts/zjunk", { t: 5, html: 7, at: "x" });
    room.push("notes/" + u, { from: "dm", text: 12, at: "x" });
    return wait(80);
  }).then(function () {
    if (q('[data-a="ho"][data-id="ztest"]')) errs.push("hidden handout still listed");
    ["sheet", "dice", "clues", "notes"].forEach(function (t) { tab(t); bad(t + " after junk"); });
    // ---- the DM levels the party up: a "Level N!" popup, once ----
    lv0 = (P.state().D.meta || {}).level;
    if (lv0 === 3) return;
    tab("sheet");
    me.seenLv = {}; me.seenLv[me.code] = lv0 || 1;          // as if this device had only seen the current level
    room.update("meta", { level: (lv0 || 1) + 1 });
    return wait(120).then(function () {
      var ov = q("#hoView"), want = "LEVEL " + ((lv0 || 1) + 1) + "!";
      if (!ov || ov.hidden || ov.textContent.indexOf(want) < 0) errs.push("no level-up popup");
      else if (/undefined|NaN|\[object/.test(ov.textContent)) errs.push("bad text in level-up popup");
      if (ov && !ov.hidden) click('#hoView [data-a="hoclose"]');
      if (document.getElementById("papp").textContent.indexOf("Level " + ((lv0 || 1) + 1)) < 0) errs.push("sheet didn't go up a level");
      room.update("meta", { level: "junk" });
      return wait(80);
    }).then(function () {
      if (!q("#hoView").hidden) errs.push("a popup showed for a junk level");
      bad("sheet with a junk level");
      room.update("meta", { level: lv0 || null });
      return wait(80);
    }).then(function () {
      if (!q("#hoView").hidden) errs.push("a popup showed when the level went back down");
    });
  }).then(function () {
    // ---- clean up ----
    room.remove("clues/ztest"); room.remove("clues/zjunk"); room.remove("handouts/zjunk");
    var notes = P.state().D.notes;
    Object.keys(notes).forEach(function (k) { if (/^test note/.test(notes[k].text) || typeof notes[k].text !== "string") room.remove("notes/" + u + "/" + k); });
    tab("sheet");
    return wait();
  }).then(function () {
    // ---- the DM sends this device out of the room, then it comes back to the same hero ----
    room.set("kick/" + u, room.now());
    return wait(150);
  }).then(function () {
    if (P.state().screen !== "join") errs.push("sent out but still on screen " + P.state().screen);
    if (!/sent you out/.test(document.getElementById("papp").textContent)) errs.push("no 'sent you out' message");
    if (q("#codeIn").value) errs.push("the old room code is still in the box after being sent out");
    q("#codeIn").value = room.code;
    click('[data-a="join"]', "Join again");
    return wait(400);
  }).then(function () {
    // typed the code by hand: the hero list, with their own hero first
    if (P.state().screen !== "pick") errs.push("joining by hand didn't show the hero list: " + P.state().screen);
    var mine = q('[data-a="mine"]');
    if (!mine || mine.textContent.indexOf(P.state().D.heroes[u].name) < 0) errs.push("own hero not first in the list");
    click('[data-a="mine"]', "my hero");
    return wait(200);
  }).then(function () {
    if (P.state().screen !== "main") errs.push("didn't come back after being sent out: " + P.state().screen);
    else if (P.state().uid !== u || !q(".pstat.hp")) errs.push("came back without the same hero");
    room = P.room();
    room.remove("kick/" + u);
    return wait(150);
  }).then(function () {
    if (P.state().screen !== "main") errs.push("removing the old send-out sent them out again");
    return { rolls: counts.rolls, dice: counts.dice, errCount: errs.length, errors: errs.slice(0, 40) };
  }, function (e) {
    errs.push("CRASH: " + e.message);
    return { errCount: errs.length, errors: errs };
  });
};
