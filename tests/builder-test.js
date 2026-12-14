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

  // ---- a name that looks like code shows as plain text ----
  click('[data-a="next"]'); click('[data-a="next"]');
  type("#bName", "<img src=x onerror=window.__bad=1>");
  click('[data-a="next"]');
  if (q("#tapp img") || window.__bad) errs.push("name was treated as HTML");
  if (q(".bsheet h1").textContent !== "<img src=x onerror=window.__bad=1>") errs.push("name not shown as typed");
  // Keeps the test hero, with a tidy name for whoever looks next.
  click('[data-a="go"][data-v="name"]'); type("#bName", "Pip Test"); click('[data-a="next"]');

  return { built: built, errCount: errs.length, errors: errs.slice(0, 40) };
};
