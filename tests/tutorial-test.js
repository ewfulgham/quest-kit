/* =====================================================================
   A click-through test for the practice lessons. It taps through every
   step of every lesson on the page that's open, and plays the practice
   fight 300 times with random choices, looking for crashes, dead ends
   and nonsense text.

   To run: open dm-tutorial.html or player-tutorial.html through a local
   server, then paste this in the browser console:
     var s = document.createElement("script"); s.src = "tests/tutorial-test.js";
     s.onload = function () { console.log(tutorialTest()); }; document.body.appendChild(s);
   A healthy run ends with "errCount": 0. It clears that page's saved
   progress first and leaves every lesson marked done.
   ===================================================================== */
window.tutorialTest = function () {
  "use strict";
  var SET = window.TUTORIAL_SET, L = SET.lessons, errs = [];
  var q = function (s) { return document.querySelector(s); };
  function click(el, what) { if (!el) throw new Error("missing button: " + what); el.click(); }
  function state() { return window.TUTORIAL.state(); }
  window.addEventListener("error", function (e) { errs.push("JS: " + e.message); });
  localStorage.removeItem(SET.key);
  if (state().view !== "home") click(q("[data-a=home]"), "home");

  function checkFight() {
    var F = state().F, txt = q(".tf-box").textContent;
    Object.keys(F.c).forEach(function (k) { var c = F.c[k]; if (!(c.hp >= 0 && c.hp <= c.max)) errs.push("bad hp " + k + " " + c.hp); });
    if (/undefined|NaN|null/.test(txt)) errs.push("bad text: " + txt.slice(0, 90));
  }
  // Plays one fight to the end. Judges hits right 80% of the time, to test the feedback both ways.
  function fight() {
    var clicks = 0, stages = {}, turns = 0;
    while (state().F.stage !== "end" && clicks++ < 400) {
      var F = state().F, btns = document.querySelectorAll(".tf-box [data-a]");
      stages[F.stage] = 1; if (F.stage === "ptarget") turns++;
      if (!btns.length) { errs.push("no buttons at " + F.stage); break; }
      if (F.stage === "hjudge" || F.stage === "fjudge") {
        var wrong = Math.random() < 0.2;
        click(q("[data-a=f][data-v=" + ((F.atk.hit !== wrong) ? "hit" : "miss") + "]"), "hit/miss");
        if (state().F.fbOk === wrong) errs.push("wrong feedback on a judged roll");
      } else btns[Math.floor(Math.random() * btns.length)].click();
      checkFight();
    }
    if (clicks >= 400) errs.push("fight never ended");
    return { clicks: clicks, stages: stages, turns: turns };
  }

  var log = { page: SET.title, steps: 0, fights: 0, endings: {}, rounds: {}, stages: {}, yourTurns: {}, maxClicks: 0 };
  for (var li = 0; li < L.length; li++) {
    click(document.querySelectorAll(".tlist button")[li], "lesson " + li);
    var guard = 0;
    while (state().view === "lesson" && guard++ < 60) {
      var st = state(), s = L[st.cur.li].steps[st.cur.si], i, r;
      // Next must be locked until the step's task is done.
      if (q("[data-a=next]").disabled !== !!(s.ask || s.roll || s.fight)) errs.push("Next button state wrong at " + li + "/" + st.cur.si);
      if (s.ask) {
        for (i = 0; i < s.options.length; i++) document.querySelectorAll(".topt")[i].click();
        if (document.querySelectorAll(".twhy").length !== s.options.length) errs.push("missing answer feedback at " + li + "/" + st.cur.si);
        if (!s.options.some(function (o) { return o.good; })) errs.push("no good answer at " + li + "/" + st.cur.si);
      } else if (s.roll) {
        click(q("[data-a=roll]"), "roll"); r = state().cur.r;
        click(q("[data-a=judge][data-v=" + (r.total >= s.dc ? "pass" : "fail") + "]"), "judge");
        if (!q(".tfb.ok")) errs.push("right answer marked wrong on a roll");
        click(q("[data-a=again]"), "again"); r = state().cur.r;
        click(q("[data-a=judge][data-v=" + (r.total >= s.dc ? "fail" : "pass") + "]"), "judge");
        if (!q(".tfb.no")) errs.push("wrong answer marked right on a roll");
      } else if (s.fight) {
        for (var n = 0; n < 300; n++) {
          var f = fight(), F = state().F, key = F.endMsg.slice(0, 32);
          Object.keys(f.stages).forEach(function (k) { log.stages[k] = (log.stages[k] || 0) + 1; });
          log.endings[key] = (log.endings[key] || 0) + 1; log.rounds[F.round] = (log.rounds[F.round] || 0) + 1;
          if (F.mode === "player") log.yourTurns[f.turns] = (log.yourTurns[f.turns] || 0) + 1;
          log.maxClicks = Math.max(log.maxClicks, f.clicks); log.fights++;
          if (n < 299) click(q("[data-a=f][data-v=redo]"), "fight again");
        }
      } else if (s.cheats) {
        if (document.querySelectorAll(".tstep .tcheat tr").length !== SET.cheats.length + 1) errs.push("cheat sheet rows");
      }
      log.steps++;
      if (q("[data-a=next]").disabled) { errs.push("Next still locked at " + li + "/" + st.cur.si); break; }
      click(q("[data-a=next]"), "next");
    }
  }
  click(q("[data-a=cheats]"), "cheat sheet"); click(q("[data-a=home]"), "home");
  log.lessonsDone = Object.keys(state().P.done).length + " of " + L.length;
  log.saved = !!localStorage.getItem(SET.key);
  log.errs = errs.slice(0, 10); log.errCount = errs.length;
  return JSON.stringify(log, null, 1);
};
