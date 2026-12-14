/* =====================================================================
   PRACTICE LESSONS (dm-tutorial.html and player-tutorial.html).
   Draws whichever lesson set the page loaded into window.TUTORIAL_SET
   (data/dm-lessons.js or data/player-lessons.js) and runs the practice
   fight. Nothing here talks to the game room: it is a safe place to
   practice. Progress (which lessons are done) is kept in this browser.
   ===================================================================== */
(function () {
  "use strict";
  var E = OP.esc, SET = window.TUTORIAL_SET, LESSONS = SET.lessons, CHEATS = SET.cheats;
  var app = document.getElementById("tapp");

  var P = OP.Store.get(SET.key, null) || {};
  P.done = P.done || {};
  function save() { OP.Store.setLocal(SET.key, P); }

  var view = "home";     // home | lesson | cheats
  var cur = null;        // the open lesson: { li, si, picked{}, r, judged }
  var F = null;          // the practice fight (see newFight)

  function step() { return LESSONS[cur.li].steps[cur.si]; }
  function render(top) {
    app.innerHTML = view === "home" ? homeHTML() : view === "cheats" ? cheatsView() : lessonHTML();
    if (top) window.scrollTo(0, 0);
  }

  /* ================= HOME ================= */
  function homeHTML() {
    var done = LESSONS.filter(function (l) { return P.done[l.id]; }).length, mins = 0, next = -1;
    LESSONS.forEach(function (l, i) { mins += l.mins; if (next < 0 && !P.done[l.id]) next = i; });
    return '<section class="tcard thero"><h1>' + E(SET.title) + "</h1>" +
      "<p>" + LESSONS.length + " short lessons, about " + mins + " minutes in all. " + E(SET.blurb) + "</p>" +
      (next < 0 ? '<p class="tfb ok"><b>All lessons done.</b> ' + E(SET.doneMsg) + "</p>"
        : '<button class="btn primary big" data-a="open" data-i="' + next + '">' + (done ? "Continue" : "Start") + ": " + E(LESSONS[next].title) + "</button>") + "</section>" +
      '<section class="tcard"><h2>Lessons</h2><ol class="tlist">' + LESSONS.map(function (l, i) {
        return '<li><button data-a="open" data-i="' + i + '"><span class="tl-n">' + (i + 1) + '</span><span class="tl-t">' + E(l.title) + "</span><small>" +
          (P.done[l.id] ? '<b class="tl-d">Done</b>' : "about " + l.mins + " min") + "</small></button></li>";
      }).join("") + "</ol></section>" +
      '<div class="actions"><button class="btn" data-a="cheats">Open ' + E(SET.cheatTitle.toLowerCase()) + "</button>" + (done ? '<button class="btn small danger" data-a="reset">Clear my progress</button>' : "") + "</div>";
  }

  /* ================= LESSON ================= */
  function open(i) { cur = { li: i, si: 0 }; freshStep(); view = "lesson"; render(true); }
  function freshStep() { cur.picked = {}; cur.r = null; cur.judged = null; if (step().fight) newFight(step().fight); }
  function canNext() {
    var s = step();
    if (s.ask) return Object.keys(cur.picked).length > 0;
    if (s.roll) return cur.judged !== null;
    if (s.fight) return F.stage === "end";
    return true;
  }
  function next() {
    var L = LESSONS[cur.li];
    if (!canNext()) return;
    if (cur.si < L.steps.length - 1) { cur.si++; freshStep(); render(true); return; }
    P.done[L.id] = true; save(); view = "home"; cur = null; render(true);
  }
  function back() {
    if (cur.si > 0) { cur.si--; freshStep(); render(true); }
    else { view = "home"; cur = null; render(true); }
  }
  function lessonHTML() {
    var L = LESSONS[cur.li], s = step(), n = L.steps.length, last = cur.si === n - 1;
    var body = s.say ? s.say : s.ask ? askHTML(s) : s.roll ? rollHTML(s) : s.fight ? fightHTML() : s.cheats ? cheatsHTML() : "";
    return '<div class="thead"><button class="btn small" data-a="home">All lessons</button><div><b>Lesson ' + (cur.li + 1) + ": " + E(L.title) + "</b><small>Step " + (cur.si + 1) + " of " + n + "</small></div></div>" +
      '<div class="tbar"><i style="width:' + Math.round(100 * (cur.si + 1) / n) + '%"></i></div>' +
      '<section class="tcard tstep">' + body + "</section>" +
      '<div class="tnav"><button class="btn" data-a="back">Back</button><button class="btn primary big" data-a="next"' + (canNext() ? "" : " disabled") + ">" + (last ? "Finish lesson" : "Next") + "</button></div>";
  }

  /* ---------- "What would you do?" ---------- */
  function askHTML(s) {
    var any = Object.keys(cur.picked).length > 0, found = s.options.some(function (o, i) { return o.good && cur.picked[i]; });
    return s.ask + '<div class="topts">' + s.options.map(function (o, i) {
      var p = cur.picked[i];
      return '<button class="topt' + (p ? (o.good ? " good" : " bad") : "") + '" data-a="pick" data-i="' + i + '">' + E(o.t) +
        (p ? '<span class="twhy"><b>' + (o.good ? "Good call." : "Not quite.") + "</b> " + E(o.why) + "</span>" : "") + "</button>";
    }).join("") + "</div>" + (any && !found ? '<p class="tnote">Try another answer to find the best one, or tap Next.</p>' : "");
  }

  /* ---------- roll a real d20 and judge it ---------- */
  function rollHTML(s) {
    var r = cur.r, out = s.roll;
    if (!r) return out + '<div class="actions"><button class="die-btn d20" data-a="roll">Roll the d20</button></div>';
    out += mathHTML(r.die, s.mod, "the number " + s.dc);
    if (cur.judged === null) {
      return out + '<p><b>Did it work?</b></p><div class="actions"><button class="btn big" data-a="judge" data-v="pass">It works</button><button class="btn big" data-a="judge" data-v="fail">It fails</button></div>';
    }
    var pass = r.total >= s.dc, right = cur.judged === pass;
    return out + '<p class="tfb ' + (right ? "ok" : "no") + '"><b>' + (right ? "Right." : "Not quite.") + "</b> " + r.total + (pass ? (r.total === s.dc ? " ties " + s.dc + ", and a tie succeeds." : " beats " + s.dc + ", so it works.") : " is lower than " + s.dc + ", so it fails.") + "</p>" +
      '<p class="tsay"><b>' + E(SET.sayLabel) + "</b> " + E(pass ? s.pass : s.fail) + "</p>" +
      '<div class="actions"><button class="btn" data-a="again">Roll again for practice</button></div>';
  }
  function mathHTML(die, mod, against) {
    return '<div class="tmath"><span class="tdie">' + die + "</span> <span>" + (mod < 0 ? "−" : "+") + " " + Math.abs(mod) + " =</span> <b>" + (die + mod) + "</b> <small>against " + E(against) + "</small></div>";
  }

  /* ---------- cheat sheet ---------- */
  function cheatsHTML() {
    return '<table class="tcheat"><tr><th>When this happens</th><th>Do this</th></tr>' + CHEATS.map(function (c) { return "<tr><td>" + E(c[0]) + "</td><td>" + E(c[1]) + "</td></tr>"; }).join("") + "</table>";
  }
  function cheatsView() {
    return '<div class="thead"><button class="btn small" data-a="home">All lessons</button><div><b>' + E(SET.cheatTitle) + "</b><small>For when you're stuck</small></div></div><section class=\"tcard\">" + cheatsHTML() + "</section>";
  }

  /* ================= PRACTICE FIGHT =================
     Two heroes against two bandits, with real dice. Two ways to play it:

     mode "dm": the pretend heroes take their own turns and say what they
       rolled; the DM judges each roll and plays the bandits.
         hero:   hjudge -> hdmg -> after           (or hjudge -> after on a miss)
         bandit: ftarget -> froll -> fjudge -> fdmg -> after
                 morale (when it's the last bandit standing)

     mode "player": you play one hero ("me"). Your teammate and the bandits
       take their turns by themselves (auto), and the DM's calls are made
       for you.
         you:    ptarget -> proll -> phit -> after  (or proll -> after on a miss)
         others: after

     Both start intro -> order and finish at end. F.stage is what's on screen. */
  function newFight(mode) {
    var player = mode === "player";
    F = { mode: player ? "player" : "dm", stage: "intro", round: 1, idx: -1, fb: "", fbOk: true, msg: "", math: null, atk: null, tgt: null, initRoll: null, myInit: null, inits: null, endMsg: "",
      base: player ? ["me", "pal", "a", "b"] : ["dynamo", "planner", "a", "b"],
      c: {
        a: { name: "Bandit A", obj: "Bandit A", side: "foe", ac: 12, hp: 9, max: 9, hit: 3, dmg: "1d6+1", init: 1, verb: "swings a club at" },
        b: { name: "Bandit B", obj: "Bandit B", side: "foe", ac: 12, hp: 9, max: 9, hit: 3, dmg: "1d6+1", init: 1, verb: "swings a club at" }
      } };
    if (player) {
      F.c.a.hp = F.c.a.max = F.c.b.hp = F.c.b.max = 12;     // tougher, so you get more than one turn
      F.c.me  = { name: "You",           obj: "you",           side: "hero", ac: 15, hp: 10, max: 10, hit: 5, dmg: "1d6+3", init: 3 };
      F.c.pal = { name: "Your teammate", obj: "your teammate", side: "hero", ac: 14, hp: 11, max: 11, hit: 5, dmg: "1d8+3", init: 2, verb: "swings a sword at" };
    } else {
      F.c.planner = { name: "The Planner", obj: "The Planner", side: "hero", ac: 14, hp: 11, max: 11, hit: 5, dmg: "1d8+3", init: 2, verb: "swing my sword at" };
      F.c.dynamo  = { name: "The Dynamo",  obj: "The Dynamo",  side: "hero", ac: 15, hp: 10, max: 10, hit: 5, dmg: "1d6+3", init: 3, verb: "spin-kick" };
    }
    F.order = F.base.slice();
  }
  function standing(side) { return F.order.filter(function (id) { return F.c[id].side === side && F.c[id].hp > 0; }); }
  function weakest(ids) { return ids.slice().sort(function (x, y) { return F.c[x].hp - F.c[y].hp; })[0]; }
  function d20(mod) { var die = OP.rand(20); return { die: die, mod: mod, total: die + mod }; }
  function turnId() { return F.order[F.idx]; }
  // A 20 on the die always hits (and is a critical hit); a 1 always misses.
  function attack(who, target) {
    var r = d20(F.c[who].hit);
    return { who: who, target: target, die: r.die, total: r.total, crit: r.die === 20, fumble: r.die === 1,
             hit: r.die === 20 || (r.die !== 1 && r.total >= F.c[target].ac) };
  }
  function doubled(expr) { return expr.replace(/^(\d+)d/, function (m, n) { return (n * 2) + "d"; }); }   // critical hit: "1d8+3" -> "2d8+3"
  function dmgOf(a) { var d = F.c[a.who].dmg; return a.crit ? doubled(d) : d; }
  function fHurt(id, n) { var c = F.c[id]; c.hp = Math.max(0, c.hp - n); return c; }
  // One sentence about someone's HP after they were hit.
  function hpLine(id) {
    var c = F.c[id];
    if (id === "me") return c.hp ? "You have " + c.hp + " HP left." : "You're at 0 HP: knocked out, not dead. You skip your turns, and you wake up with 1 HP when the fight ends.";
    if (c.hp) return c.name + " has " + c.hp + " HP left.";
    return c.side === "foe" ? c.name + " is down. Knocked out, not dead." : c.name + " is knocked out, not dead.";
  }

  function fInit() {
    var r = d20(F.c.a.init);                      // one roll for all the bandits
    F.initRoll = r; F.inits = {};
    F.base.forEach(function (id) {
      var c = F.c[id], h;
      if (c.side === "foe") { F.inits[id] = r.total; return; }
      h = d20(c.init); F.inits[id] = h.total;
      if (id === "me") F.myInit = h;
    });
    // Highest first. The heroes are listed first, so a tie goes to them.
    F.order = F.base.slice().sort(function (x, y) { return F.inits[y] - F.inits[x]; });
    F.stage = "order";
  }
  function fNext() {
    var player = F.mode === "player";
    F.fb = ""; F.msg = ""; F.math = null; F.atk = null; F.tgt = null;
    if (!standing("foe").length) return fEnd(player ? "Both bandits are down. You win!" : "Both bandits are down. The fight is over.");
    if (!standing("hero").length) return fEnd(player ? "You're both knocked out. Nobody dies: you wake up later, tied up in the bandits' hideout. Losing a fight just starts a new part of the story."
      : "Both heroes are knocked out. Nobody dies: they wake up later, tied up in the bandits' camp. A lost fight is a new scene, not the end of the story.");
    do {
      F.idx++;
      if (F.idx >= F.order.length) { F.idx = 0; F.round++; }
    } while (F.c[turnId()].hp <= 0);
    if (F.round > 4) return fEnd(player ? "The bandits have had enough. They turn and run. You win!"
      : "Four rounds is plenty. The bandits decide this isn't worth it and run. When a fight stops being exciting, end it.");
    var id = turnId(), c = F.c[id], lastFoe = c.side === "foe" && standing("foe").length === 1;
    if (player) {
      if (id === "me") { F.stage = "ptarget"; return; }
      if (lastFoe && F.round > 1) return fEnd("The last bandit looks at the two of you, drops the club, and puts both hands up. You win! Now you get to ask who sent him.");
      var heroes = standing("hero");
      F.msg = auto(id, c.side === "hero" ? weakest(standing("foe")) : heroes[OP.rand(heroes.length) - 1]);
      F.stage = "after"; return;
    }
    if (c.side === "hero") { F.atk = attack(id, weakest(standing("foe"))); F.stage = "hjudge"; }
    else if (lastFoe && !c.stubborn) F.stage = "morale";
    else F.stage = "ftarget";
  }
  // Player mode: a turn the tutorial plays by itself. Returns what happened, as a sentence.
  function auto(who, target) {
    var a = attack(who, target), w = F.c[who], t = F.c[target];
    var s = w.name + " " + w.verb + " " + t.obj + ": " + a.die + " + " + w.hit + " = " + a.total + " against AC " + t.ac + ". ";
    if (!a.hit) return s + (a.fumble ? "A 1 on the die always misses." : "Miss!");
    var d = OP.roll(dmgOf(a)); fHurt(target, d.total);
    return s + (a.crit ? "A 20! Critical hit for " : "Hit for ") + d.total + " damage. " + hpLine(target);
  }

  /* ---------- DM mode ---------- */
  function fJudge(saidHit) {
    var a = F.atk, t = F.c[a.target], hero = F.c[a.who].side === "hero";
    F.fbOk = saidHit === a.hit;
    F.fb = (F.fbOk ? "Right. " : "Not quite. ") +
      (a.fumble ? "A 1 on the die always misses, whatever the total."
        : a.crit ? "A 20 on the die always hits, and it's a critical hit: roll the damage dice twice."
        : a.total + (a.hit ? (a.total === t.ac ? " ties AC " + t.ac + ", and a tie hits." : " beats AC " + t.ac + ", so it hits.") : " is lower than AC " + t.ac + ", so it misses."));
    if (!a.hit) { F.msg = "Describe the miss in a few words, then move on."; F.stage = "after"; return; }
    if (hero) { a.dmg = OP.roll(dmgOf(a)); F.stage = "hdmg"; }
    else F.stage = "fdmg";
  }
  function fApply() {                       // the DM takes a hero's damage off a bandit
    fHurt(F.atk.target, F.atk.dmg.total);
    F.fb = ""; F.msg = hpLine(F.atk.target); F.stage = "after";
  }
  function fDmg() {                         // the DM rolls a bandit's damage on a hero
    var a = F.atk, d = OP.roll(dmgOf(a)), t = fHurt(a.target, d.total);
    a.dmg = d; F.fb = "";
    F.msg = "You rolled " + d.total + " damage. Tell " + t.name + ': "You take ' + d.total + '." ' +
      (t.hp ? "They have " + t.hp + " HP left." : t.name + " is at 0 HP: knocked out, not dead. They skip their turns until someone heals them, and wake up with 1 HP when the fight ends.");
    F.stage = "after";
  }
  function fMorale(v) {
    if (v === "stay") {
      F.c[turnId()].stubborn = true; F.fbOk = false;
      F.fb = "You can, but a lone bandit who keeps swinging just makes the fight longer. Next time, try letting it give up.";
      F.stage = "ftarget"; return;
    }
    fEnd(v === "yield" ? "The last bandit drops the club and puts both hands up. Fight over. Now the players can ask questions, which is often more fun than the last few swings."
      : "The last bandit bolts down the alley. Fight over. Maybe the heroes chase, maybe they let it go. Either way the story moves.");
  }

  /* ---------- player mode ---------- */
  function pRoll() {                        // you roll to hit
    var a = attack("me", F.tgt), t = F.c[a.target];
    F.atk = a; F.math = { die: a.die, mod: F.c.me.hit, against: t.name + "'s AC " + t.ac };
    if (a.hit) { F.stage = "phit"; return; }
    F.msg = (a.fumble ? "A 1 on the die always misses. " : a.total + " is lower than " + t.ac + ". ") + 'The DM says: "Miss! Your kick whooshes right past his nose."';
    F.stage = "after";
  }
  function pDmg() {                         // you roll damage
    var a = F.atk, d = OP.roll(dmgOf(a));
    fHurt(a.target, d.total);
    F.math = null; F.msg = "You rolled " + d.total + " damage. " + hpLine(a.target); F.stage = "after";
  }

  function fEnd(msg) {
    // Anyone knocked out wakes up with 1 HP (if their side is still standing).
    var out = standing("hero").length ? F.order.filter(function (id) { return F.c[id].side === "hero" && F.c[id].hp <= 0; }) : [];
    out.forEach(function (id) { F.c[id].hp = 1; });
    F.endMsg = msg + (out.length ? (out[0] === "me" ? " You wake up with 1 HP." : " " + F.c[out[0]].name + " wakes up with 1 HP.") : "");
    F.fb = ""; F.msg = ""; F.math = null; F.stage = "end";
  }

  function fightHTML() {
    var player = F.mode === "player";
    var on = F.stage === "intro" || F.stage === "order" || F.stage === "end" ? null : turnId();
    var strip = '<div class="tf-strip">' + F.order.map(function (id) {
      var c = F.c[id], pct = Math.round(100 * c.hp / c.max);
      return '<div class="tf-c ' + c.side + (c.hp <= 0 ? " down" : "") + (id === on ? " on" : "") + '"><b>' + E(c.name) + "</b><small>AC " + c.ac + (F.inits ? " · init " + F.inits[id] : "") + '</small><div class="tf-hp"><i style="width:' + pct + '%"></i></div><small>' + (c.hp > 0 ? c.hp + " / " + c.max + " HP" : "knocked out") + "</small></div>";
    }).join("") + "</div>";
    var fb = F.fb ? '<p class="tfb ' + (F.fbOk ? "ok" : "no") + '">' + E(F.fb) + "</p>" : "";
    var math = F.math ? mathHTML(F.math.die, F.math.mod, F.math.against) : "";
    var a = F.atk, who = a && F.c[a.who], t = a && F.c[a.target], c = on && F.c[on], box = "";
    var hitMiss = '<div class="actions"><button class="btn big" data-a="f" data-v="hit">Hit</button><button class="btn big" data-a="f" data-v="miss">Miss</button></div>';
    switch (F.stage) {
      case "intro":
        box = player
          ? "<p>Two bandits jump out of an alley behind the theater!</p><p>First, initiative. Roll a d20 and add your bonus (<b>+" + F.c.me.init + "</b>). Highest goes first.</p>" +
            '<div class="actions"><button class="die-btn d20" data-a="f" data-v="init">Roll initiative</button></div>'
          : "<p>Two bandits jump out of an alley. Step one is initiative.</p><p>Your players roll their own. You roll <b>once</b> for all the bandits (their bonus is +1). One roll for a whole group of enemies keeps things quick.</p>" +
            '<div class="actions"><button class="die-btn d20" data-a="f" data-v="init">Roll initiative for the bandits</button></div>';
        break;
      case "order":
        box = (player
          ? "<p>You rolled " + F.myInit.die + " + " + F.myInit.mod + " = <b>" + F.myInit.total + "</b>. Your teammate got " + F.inits.pal + ". The DM rolled " + F.initRoll.total + " for the bandits.</p>" +
            "<p>Highest goes first. The cards above are now in turn order, left to right.</p>"
          : "<p>You rolled " + F.initRoll.die + " + 1 = <b>" + F.initRoll.total + "</b> for the bandits. The Planner calls out " + F.inits.planner + ", the Dynamo calls out " + F.inits.dynamo + ".</p>" +
            "<p>Highest goes first. The cards above are now in turn order, left to right. (On a tie, let the heroes go first.)</p>") +
          '<div class="actions"><button class="btn primary big" data-a="f" data-v="next">Start round 1</button></div>';
        break;
      /* DM mode */
      case "hjudge":
        box = '<p class="tsay"><b>' + E(who.name) + ':</b> "I ' + E(who.verb) + " " + E(t.name) + "! I rolled " + a.die + " + " + who.hit + " = " + a.total + '."</p>' +
          "<p>" + E(t.name) + "'s AC is <b>" + t.ac + "</b>. Hit or miss?</p>" + hitMiss;
        break;
      case "hdmg":
        box = fb + '<p class="tsay"><b>' + E(who.name) + ':</b> "' + a.dmg.total + ' damage!"</p>' +
          '<div class="actions"><button class="btn primary big" data-a="f" data-v="apply">Take ' + a.dmg.total + " HP off " + E(t.name) + "</button></div>";
        break;
      case "ftarget":
        box = fb + "<p><b>" + E(c.name) + "'s turn.</b> You play the bandit. Who does it attack?</p>" +
          '<div class="actions">' + standing("hero").map(function (id) { return '<button class="btn big" data-a="ftarget" data-v="' + id + '">' + E(F.c[id].name) + "</button>"; }).join("") + "</div>" +
          '<p class="tnote">Tip: spread the attacks around so no one player gets picked on.</p>';
        break;
      case "froll":
        box = "<p>" + E(c.name) + " swings a club at " + E(F.c[F.tgt].name) + ". Its attack bonus is <b>+" + c.hit + "</b>.</p>" +
          '<div class="actions"><button class="die-btn d20" data-a="f" data-v="froll">Roll the attack</button></div>';
        break;
      case "fjudge":
        box = mathHTML(a.die, who.hit, t.name + "'s AC " + t.ac) + "<p>Hit or miss?</p>" + hitMiss;
        break;
      case "fdmg":
        box = fb + "<p>It hits. Now roll the bandit's damage (" + dmgOf(a) + (a.crit ? ", doubled dice for the critical hit" : "") + ").</p>" +
          '<div class="actions"><button class="die-btn" data-a="f" data-v="fdmg">Roll damage</button></div>';
        break;
      case "morale":
        box = "<p><b>" + E(c.name) + "'s turn.</b> Its partner is down and it's outnumbered. What does it do?</p>" +
          '<div class="actions"><button class="btn big" data-a="morale" data-v="stay">Keep fighting</button><button class="btn big" data-a="morale" data-v="yield">Surrender</button><button class="btn big" data-a="morale" data-v="run">Run for it</button></div>';
        break;
      /* player mode */
      case "ptarget":
        box = "<p><b>Your turn!</b> You get a move and one action. Let's attack. Who do you go for?</p>" +
          '<div class="actions">' + standing("foe").map(function (id) { return '<button class="btn big" data-a="ftarget" data-v="' + id + '">' + E(F.c[id].name) + "</button>"; }).join("") + "</div>";
        break;
      case "proll":
        box = "<p>You run at " + E(F.c[F.tgt].name) + " and launch a spinning kick. Your attack bonus is <b>+" + F.c.me.hit + "</b>.</p>" +
          '<div class="actions"><button class="die-btn d20" data-a="f" data-v="proll">Roll to hit</button></div>';
        break;
      case "phit":
        box = math + '<p class="tsay"><b>The DM:</b> ' + (a.crit ? '"A natural 20! That\'s a critical hit. Roll your damage dice twice."' : '"That hits! Roll your damage."') + "</p>" +
          '<div class="actions"><button class="die-btn" data-a="f" data-v="pdmg">Roll damage (' + dmgOf(a) + ")</button></div>";
        break;
      /* both */
      case "after":
        box = math + fb + "<p>" + E(F.msg) + '</p><div class="actions"><button class="btn primary big" data-a="f" data-v="next">Next turn</button></div>';
        break;
      case "end":
        box = '<p class="tfb ok"><b>Fight over.</b> ' + E(F.endMsg) + '</p><div class="actions"><button class="btn" data-a="f" data-v="redo">Fight again for practice</button></div>';
        break;
    }
    return strip + (F.stage !== "intro" && F.stage !== "end" ? '<div class="tf-round">Round ' + F.round + "</div>" : "") + '<div class="tf-box">' + box + "</div>";
  }
  function fightAct(v) {
    switch (v) {
      case "init": fInit(); break;
      case "next": fNext(); break;
      case "hit": fJudge(true); break;
      case "miss": fJudge(false); break;
      case "apply": fApply(); break;
      case "froll": F.atk = attack(turnId(), F.tgt); F.stage = "fjudge"; break;
      case "fdmg": fDmg(); break;
      case "proll": pRoll(); break;
      case "pdmg": pDmg(); break;
      case "redo": newFight(F.mode); break;
    }
  }

  /* ================= clicks ================= */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-a]"); if (!t || t.disabled) return;
    var a = t.getAttribute("data-a"), v = t.getAttribute("data-v"), s;
    switch (a) {
      case "home": view = "home"; cur = null; render(true); break;
      case "cheats": view = "cheats"; render(true); break;
      case "open": open(+t.getAttribute("data-i")); break;
      case "next": next(); break;
      case "back": back(); break;
      case "pick": cur.picked[+t.getAttribute("data-i")] = true; render(); break;
      case "roll": case "again": s = step(); cur.r = d20(s.mod); cur.judged = null; render(); break;
      case "judge": cur.judged = v === "pass"; render(); break;
      case "f": fightAct(v); render(); break;
      case "ftarget": F.tgt = v; F.fb = ""; F.stage = F.mode === "player" ? "proll" : "froll"; render(); break;
      case "morale": fMorale(v); render(); break;
      case "reset":
        if (t.getAttribute("data-armed")) { P.done = {}; save(); render(true); }
        else { t.setAttribute("data-armed", "1"); t.textContent = "Tap again to clear"; }
        break;
    }
  });

  render(true);
  window.TUTORIAL = { state: function () { return { view: view, cur: cur, F: F, P: P }; } };   // for testing
})();
