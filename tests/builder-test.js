/* =====================================================================
   A click-through test for the hero builder (builder.html).
   Builds every class x race by clicking the real buttons, checks the
   skill picking rules, and checks a nasty name shows as plain text.

   To run: open builder.html?test through a local server (?test keeps it
   in test mode, off Firebase), then paste this in
   the browser console:
     var s = document.createElement("script"); s.src = "tests/builder-test.js";
     s.onload = function () { console.log(builderTest()); }; document.body.appendChild(s);
   A healthy run ends with "errCount": 0. It throws away the hero saved
   in this browser and leaves a test hero behind.
   ===================================================================== */
window.builderTest = function () {
  "use strict";
  var errs = [], built = 0;
  var q = function (s) { return document.querySelector(s); };
  var qa = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function click(sel, what) { var el = q(sel); if (!el) throw new Error("missing: " + (what || sel)); el.click(); }
  function step() { return window.BUILDER.state().B.step; }
  function nextOn() { var b = q('[data-a="next"]'); return !!b && !b.disabled; }
  function type(sel, text) { var el = q(sel); el.value = text; el.dispatchEvent(new Event("input", { bubbles: true })); }
  function toStart() {
    if (step() === "done") click('[data-a="go"][data-v="class"]');
    while (step() !== "class") click('[data-a="back"]');
  }
  function bad(where) {
    var txt = document.getElementById("tapp").textContent;
    var m = txt.match(/undefined|NaN|null|\{\w+(:[^}]*)?\}/);
    if (m) errs.push(where + ": bad text \"" + m[0] + "\" near " + txt.substr(Math.max(0, txt.indexOf(m[0]) - 40), 70));
  }
  window.addEventListener("error", function (e) { errs.push("JS: " + e.message); });

  // ---- every class x race, using the pre-picked skills ----
  Object.keys(CLASSES).forEach(function (c) {
    Object.keys(RACES).forEach(function (r) {
      var tag = c + "/" + r;
      try {
        toStart();
        click('[data-a="cls"][data-v="' + c + '"]'); bad(tag + " class");
        click('[data-a="next"]');
        click('[data-a="race"][data-v="' + r + '"]'); bad(tag + " race");
        click('[data-a="next"]');
        if (step() !== "skills") errs.push(tag + ": not on skills");
        if (!nextOn()) errs.push(tag + ": skills not pre-picked");
        bad(tag + " skills");
        click('[data-a="next"]'); bad(tag + " look");
        click('[data-a="next"]');
        type("#bName", "Test " + c);
        if (!nextOn()) errs.push(tag + ": Finish not on after a name");
        click('[data-a="next"]');
        if (step() !== "done") errs.push(tag + ": not done");
        bad(tag + " sheet");
        var s = window.BUILDER.sheet(), H = window.BUILDER.state().H;
        if (H.skills.length !== CLASSES[c].skillPick.n) errs.push(tag + ": " + H.skills.length + " class skills");
        if (H.raceSkills.length !== (RACES[r].skillPicks || 0)) errs.push(tag + ": " + H.raceSkills.length + " race skills");
        var names = s.skills.map(function (k) { return k[0]; });
        if (names.length !== names.filter(function (n, i) { return names.indexOf(n) === i; }).length) errs.push(tag + ": a skill listed twice");
        built++;
      } catch (e) { errs.push(tag + ": " + e.message); }
    });
  });

  // ---- skill picking rules (Half-Elf Rogue has all three lists) ----
  toStart();
  click('[data-a="cls"][data-v="rogue"]'); click('[data-a="next"]');
  click('[data-a="race"][data-v="half-elf"]'); click('[data-a="next"]');
  var on = qa('[data-g="cls"].bchip.on'), off = qa('[data-g="cls"].bchip:not(.on)');
  if (on.length !== 4) errs.push("rogue: " + on.length + " class chips on, want 4");
  if (qa('[data-g="race"].bchip.on').length !== 2) errs.push("half-elf: race chips on, want 2");
  if (qa('[data-g="ex"].bchip.on').length !== 2) errs.push("rogue: expertise chips on, want 2");
  click('[data-g="cls"][data-v="' + off[0].getAttribute("data-v") + '"]');            // a 5th: refused
  if (!/already/.test(q(".bhint").textContent)) errs.push("no hint when full");
  if (qa('[data-g="cls"].bchip.on').length !== 4) errs.push("a 5th class skill was allowed");
  var first = on[0].getAttribute("data-v");
  click('[data-g="cls"][data-v="' + first + '"]');                                   // unpick: Next off
  if (nextOn()) errs.push("Next on with 3 of 4 skills");
  click('[data-g="cls"][data-v="' + off[0].getAttribute("data-v") + '"]');           // pick another
  // If the new class skill was a bonus pick, it moves over: pick a new bonus skill.
  if (qa('[data-g="race"].bchip.on').length < 2) {
    if (!/moved/.test(q(".bhint").textContent)) errs.push("no hint when a bonus skill moved");
    if (nextOn()) errs.push("Next on with 1 of 2 bonus skills");
    click('[data-g="race"].bchip:not(.on)', "a bonus skill to pick");
  }
  // If the unpicked skill was a Star Skill, it drops out of Star Skills too: pick a new one.
  if (qa('[data-g="ex"].bchip.on').length < 2) {
    if (nextOn()) errs.push("Next on with 1 of 2 Star Skills");
    click('[data-g="ex"].bchip:not(.on)', "a Star Skill to pick");
  }
  if (!nextOn()) errs.push("Next off with all skills picked");
  var ex = window.BUILDER.state().H.picks.expertise, known = window.BUILDER.state().H.skills.concat(window.BUILDER.state().H.raceSkills, ["Performance", "Thieves' Tools"]);
  ex.forEach(function (s) { if (known.indexOf(s) < 0) errs.push("expertise on an unknown skill: " + s); });

  // ---- the Ranger picks an enemy and home ground on the skills step ----
  toStart();
  click('[data-a="cls"][data-v="ranger"]'); click('[data-a="next"]');
  click('[data-a="race"][data-v="human"]'); click('[data-a="next"]');
  var hp = function () { return window.BUILDER.state().H.picks; };
  if (hp().enemy !== "construct" || hp().terrain !== "mountain") errs.push("ranger: picks not on the defaults: " + JSON.stringify(hp()));
  if (qa('[data-a="choose"][data-g="enemy"]').length !== 13) errs.push("ranger: want 13 enemy chips");
  if (qa('[data-a="choose"][data-g="terrain"]').length !== 8) errs.push("ranger: want 8 terrain chips");
  if (!nextOn()) errs.push("ranger: Next off with the default picks");
  click('[data-a="choose"][data-g="enemy"][data-v="beast"]');
  click('[data-a="choose"][data-g="terrain"][data-v="swamp"]');
  if (qa('[data-a="choose"].bchip.on').length !== 2) errs.push("ranger: want 2 picks lit");
  if (!/Swamp Guide:/.test(q("#tapp").textContent)) errs.push("ranger: the swamp note is missing");
  if (hp().enemy !== "beast" || hp().terrain !== "swamp") errs.push("ranger: picks didn't change");
  click('[data-a="next"]'); click('[data-a="next"]'); type("#bName", "Test Ranger"); click('[data-a="next"]');
  var rs = OP.Rules.build(window.BUILDER.state().H, 1);
  if (rs.powers[0].fun !== "Beast Tracker" || rs.powers[1].fun !== "Swamp Guide") errs.push("ranger: sheet powers " + rs.powers[0].fun + ", " + rs.powers[1].fun);
  if (!/Beast Tracker/.test(q("#tapp").textContent)) errs.push("ranger: done page doesn't show Beast Tracker");
  // Another class drops the Ranger picks.
  toStart();
  click('[data-a="cls"][data-v="fighter"]'); click('[data-a="next"]');
  click('[data-a="race"][data-v="human"]'); click('[data-a="next"]');
  if ("enemy" in hp() || "terrain" in hp()) errs.push("fighter kept Ranger picks");
  if (qa('[data-a="choose"]').length) errs.push("fighter shows Ranger picks");

  // ---- a name that looks like code shows as plain text ----
  click('[data-a="next"]'); click('[data-a="next"]');
  type("#bName", "<img src=x onerror=window.__bad=1>");
  click('[data-a="next"]');
  if (q("#tapp img") || window.__bad) errs.push("name was treated as HTML");
  if (q(".bsheet h1").textContent !== "<img src=x onerror=window.__bad=1>") errs.push("name not shown as typed");
  // Keeps the test hero, with a tidy name for whoever looks next.
  click('[data-a="go"][data-v="name"]'); type("#bName", "Pip Test"); click('[data-a="next"]');

  // ---- "Create your own": roll, place, limits, finish ----
  try {
    toStart();
    click('[data-a="cls"][data-v="bard"]');
    window.BUILDER.state().H.custom = null;      // start the custom hero fresh
    click('[data-a="cls"][data-v="custom"]');
    click('[data-a="next"]');
    if (step() !== "who") errs.push("custom: next went to " + step());
    if (nextOn()) errs.push("custom: next on with no names");
    type("#cCls", "Sky Pirate"); type("#cRace", "Cloud Fox");
    if (!nextOn()) errs.push("custom: next off after names");
    click('[data-a="next"]');
    if (nextOn()) errs.push("custom: next on before rolling");
    click('[data-a="croll"]');
    var c = window.BUILDER.state().H.custom, L = OP.Rules.LIMITS;
    if (!c.rolls || c.rolls.length !== 6) errs.push("custom: no six rolls");
    (c.rolls || []).forEach(function (v) { if (v < L.rollBase + 1 || v > L.rollBase + L.rollDie) errs.push("custom: roll out of range " + v); });
    var first = c.rolls.slice();
    click('[data-a="creroll"]');
    if (String(window.BUILDER.state().H.custom.rolls) !== String(first)) errs.push("custom: one tap rerolled (should ask twice)");
    click('[data-a="creroll"]');
    if (!window.BUILDER.state().H.custom.rerolled) errs.push("custom: reroll not marked");
    if (q('[data-a="creroll"]')) errs.push("custom: second reroll still offered");
    OP.Rules.ABILS.forEach(function (ab, i) { click('[data-a="cpick"][data-v="' + i + '"]'); click('[data-a="cplace"][data-v="' + ab + '"]'); });
    // swap: put number 0 on cha, so str and cha trade numbers
    click('[data-a="cpick"][data-v="0"]'); click('[data-a="cplace"][data-v="cha"]');
    c = window.BUILDER.state().H.custom;
    if (c.place.cha !== 0 || c.place.str !== 5) errs.push("custom: swapping numbers went wrong " + JSON.stringify(c.place));
    click('[data-a="cplus"][data-k="plus2"][data-v="dex"]'); click('[data-a="cplus"][data-k="plus1"][data-v="dex"]');
    if (window.BUILDER.state().H.custom.plus2) errs.push("custom: +2 and +1 on the same score");
    click('[data-a="cplus"][data-k="plus2"][data-v="con"]');
    c = window.BUILDER.state().H.custom;
    if (!c.abil || c.abil.dex !== c.rolls[c.place.dex] + 1 || c.abil.con !== c.rolls[c.place.con] + 2) errs.push("custom: scores wrong " + JSON.stringify(c.abil));
    if (!nextOn()) errs.push("custom: next off after placing");
    bad("custom roll");
    click('[data-a="next"]');
    click('[data-a="chp"]');
    c = window.BUILDER.state().H.custom;
    var want = Math.min(L.hpMax, L.hpBase + c.hpRoll + OP.Rules.mod(c.abil.con));
    if (c.hp !== want) errs.push("custom: hp " + c.hp + ", want " + want);
    if (q('[data-a="chp"]')) errs.push("custom: HP roll still offered after rolling once");
    var k, cc = function () { return window.BUILDER.state().H.custom; }, dx = OP.Rules.mod(cc().abil.dex), ws = OP.Rules.mod(cc().abil.wis);
    if (cc().ac !== Math.max(10, 10 + dx)) errs.push("custom: no-armor AC " + cc().ac);
    click('[data-a="carmor"][data-v="leather"]'); if (cc().ac !== 11 + dx) errs.push("custom: leather AC " + cc().ac);
    click('[data-a="carmor"][data-v="shirt"]'); if (cc().ac !== 13 + Math.min(dx, 2)) errs.push("custom: chain shirt AC " + cc().ac);
    click('[data-a="carmor"][data-v="guard"]'); if (cc().ac !== Math.max(L.acMin, Math.min(L.acMax, 10 + dx + ws))) errs.push("custom: guard AC " + cc().ac);
    if (!q('[data-a="cshield"]').disabled) errs.push("custom: shield allowed with the guard");
    click('[data-a="carmor"][data-v="mail"]'); click('[data-a="cshield"]');
    if (cc().ac !== L.acMax) errs.push("custom: chain mail + shield AC " + cc().ac);
    click('[data-a="csize"][data-v="small"]'); if (cc().speed !== 25) errs.push("custom: small speed " + cc().speed);
    click('[data-a="csize"][data-v="fast"]'); if (cc().speed !== 35) errs.push("custom: fast speed " + cc().speed);
    click('[data-a="csave"][data-v="dex"]'); click('[data-a="csave"][data-v="cha"]'); click('[data-a="csave"][data-v="wis"]');
    if (window.BUILDER.state().H.custom.saves.length !== 2) errs.push("custom: more than 2 saves");
    ["Stealth", "Arcana", "History", "Insight", "Nature"].forEach(function (sk) { click('[data-a="skill"][data-g="custom"][data-v="' + sk + '"]'); });
    if (window.BUILDER.state().H.skills.length !== L.skillsMax) errs.push("custom: skills not capped at " + L.skillsMax);
    if (!nextOn()) errs.push("custom: next off on the stats step");
    bad("custom stats");
    click('[data-a="next"]');
    if (nextOn()) errs.push("custom: next on with an unnamed attack");
    type('[data-cf="atk"][data-k="name"]', "Hook");
    for (k = 0; k < 10; k++) click('[data-a="cstep"][data-k="hit"][data-d="1"]');
    for (k = 0; k < 10; k++) click('[data-a="cstep"][data-k="dbonus"][data-d="1"]');
    var sel = q('[data-cf="atk"][data-k="die"]'); sel.value = "2d6"; sel.dispatchEvent(new Event("input", { bubbles: true }));
    var at = window.BUILDER.state().H.custom.attacks[0];
    if (at.hit !== L.hitMax || at.dmg !== "2d6+4") errs.push("custom: attack " + at.hit + " " + at.dmg);
    for (k = 1; k < L.attacksMax; k++) click('[data-a="catkadd"]');
    if (window.BUILDER.state().H.custom.attacks.length !== L.attacksMax || q('[data-a="catkadd"]')) errs.push("custom: attack cap wrong");
    click('[data-a="catkrm"][data-i="2"]'); click('[data-a="catkrm"][data-i="1"]');
    for (k = 0; k < L.powersMax - 1; k++) click('[data-a="cpowadd"]');
    if (cc().powers.length !== L.powersMax - 1 || q('[data-a="cpowadd"]')) errs.push("custom: Fast didn't use up a power: " + cc().powers.length);
    for (k = 0; k < L.powersMax - 2; k++) click('[data-a="cpowrm"][data-i="0"]');
    type('[data-cf="pow"][data-k="name"]', "<b>Gust</b>");
    if (nextOn()) errs.push("custom: next on with a power with no text");
    type('[data-cf="pow"][data-k="text"]', 'Jump far. <img src=x onerror="window.__qkx=1">');
    if (!nextOn()) errs.push("custom: next off when everything is filled in: " + (q("#cWhy") || {}).textContent);
    click('[data-a="next"]');
    if (step() !== "look") errs.push("custom: after attacks went to " + step());
    click('[data-a="next"]');
    type("#bName", "Test Custom");
    click('[data-a="next"]');
    if (step() !== "done") errs.push("custom: finish went to " + step());
    bad("custom done");
    if (q("#tapp img") || window.__qkx) errs.push("custom: power text made a real tag");
    var s2 = window.BUILDER.sheet();
    if (!s2 || s2.cls !== "Sky Pirate" || s2.race !== "Cloud Fox") errs.push("custom: sheet wrong " + (s2 && s2.cls));
    if (document.getElementById("tapp").textContent.indexOf("<b>Gust</b>") < 0) errs.push("custom: power name not shown as plain text");
    built++;
  } catch (e) { errs.push("custom: " + e.message); }

  // ---- "Create your own", started from each class ----
  try {
    toStart();
    click('[data-a="cls"][data-v="bard"]');
    window.BUILDER.state().H.custom = null;
    if (q('.bopts .bopt').getAttribute("data-v") !== "custom") errs.push("Create your own isn't the first card");
    click('[data-a="cls"][data-v="custom"]'); click('[data-a="next"]');
    type("#cRace", "Cloud Fox");
    var cc2 = function () { return window.BUILDER.state().H.custom; };
    Object.keys(CLASSES).forEach(function (id) {
      click('[data-a="cfrom"][data-v="' + id + '"]');
      var c = cc2(), C0 = CLASSES[id];
      if (c.from !== id || !c.tplScores || !c.abil) errs.push("from " + id + ": not filled in");
      if (c.cls !== C0.cls) errs.push("from " + id + ": class name stayed " + c.cls);
      if (c.hp !== Math.min(L.hpMax, +C0.hitDie.slice(1) + OP.Rules.mod(c.abil.con))) errs.push("from " + id + ": HP " + c.hp);
      if (c.powers.length > L.powersMax || c.attacks.length > L.attacksMax) errs.push("from " + id + ": too many attacks or powers");
      click('[data-a="next"]'); click('[data-a="next"]'); click('[data-a="next"]');
      if (step() !== "attacks") errs.push("from " + id + ": stopped at " + step());
      else if (!nextOn()) errs.push("from " + id + ": not valid as filled in: " + (q("#cWhy") || {}).textContent);
      bad("from " + id);
      while (step() !== "who") click('[data-a="back"]');
    });
    // rolls can't be bought by switching: roll once, go to scratch and back, same numbers
    click('[data-a="next"]'); click('[data-a="croll"]');
    var mine = String(cc2().rolls);
    if (cc2().tplScores || cc2().rollCount !== 1) errs.push("from a class: Roll my own didn't roll");
    click('[data-a="back"]'); click('[data-a="cfrom"][data-v=""]');
    if (String(cc2().rolls) !== mine) errs.push("from scratch: lost the numbers rolled");
    click('[data-a="cfrom"][data-v="monk"]'); click('[data-a="next"]'); click('[data-a="croll"]');
    if (String(cc2().rolls) !== mine || cc2().rollCount !== 1) errs.push("switching gave a new roll");
    click('[data-a="back"]'); click('[data-a="cfrom"][data-v="monk"]');
    click('[data-a="cfrom"][data-v="cleric"]');
    for (var n = 0; n < 4; n++) click('[data-a="next"]');
    if (step() !== "look") errs.push("from cleric: didn't reach Look, at " + step());
    click('[data-a="next"]'); type("#bName", "Test From Cleric"); click('[data-a="next"]');
    if (step() !== "done" || !window.BUILDER.sheet()) errs.push("from cleric: didn't finish");
    var pub = window.BUILDER.state().H.custom;
    if (pub.from !== "cleric") errs.push("from cleric: from not kept");
    bad("from cleric done");
    built++;
  } catch (e) { errs.push("from a class: " + e.message); }

  return { built: built, errCount: errs.length, errors: errs.slice(0, 40) };
};
