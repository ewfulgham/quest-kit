/* =====================================================================
   HERO BUILDER (builder.html). One choice per screen:
     class -> race -> skills -> look -> name -> finished sheet.
   The hero is only the choices (see js/rules.js); every number on the
   screen comes from OP.Rules.build(). Saved on this device as you go,
   so a reload picks up where you left off.

   Room: on Finish, the hero's choices go to heroes/{uid} in the game
   room (js/sync.js), and the finished screen lists every hero there.
   The player app (player.html) sends you here with the room code in
   the address (builder.html?code=ABCDEF), and "Start playing" takes
   you back. Opened on its own, it uses the practice room TESTER.
   In test mode each browser TAB is its own player, with its own hero.
   ===================================================================== */
(function () {
  "use strict";
  var E = OP.esc, R = OP.Rules, KEY = "questkit.hero.v1", partyLv = 1;
  var room = null, troupe = {};
  var app = document.getElementById("tapp");
  var STEPS = [["class", "Pick a class"], ["race", "Pick a race"], ["skills", "Pick skills"], ["look", "Your look"], ["name", "Your name"]];
  var ABIL_SHORT = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };

  var B, H, hint = "";
  function blank() { return { step: "class", hero: { level: 1, skills: [], raceSkills: [], picks: {}, look: "", why: "", name: "" } }; }
  // One saved hero per player: the key ends with the room's player id
  // (a tab in test mode, the device's sign-in on real devices).
  function load() {
    KEY = "questkit.hero.v1." + room.uid;
    B = OP.Store.get(KEY, null) || blank();
    H = B.hero;
  }
  function save() { OP.Store.setLocal(KEY, B); }

  // Only the choices go to the room; everyone works out the numbers.
  function publish() {
    room.set("heroes/" + room.uid, {
      cls: H.cls, race: H.race, level: H.level || 1, skills: H.skills, raceSkills: H.raceSkills,
      picks: H.picks || {}, name: H.name.trim(), look: H.look, why: H.why, at: room.now()
    });
  }

  function C() { return CLASSES[H.cls]; }
  function RC() { return RACES[H.race]; }
  function sheet(over) {
    var h = {}, k;
    for (k in H) h[k] = H[k];
    for (k in over || {}) h[k] = over[k];
    return h.cls && h.race ? R.build(h, partyLv) : null;
  }

  /* ---------------- skill rules for the picking screen ---------------- */
  // Skills the hero gets without picking (troupe, race, class tools).
  function autoSkills() {
    var out = R.TROUPE_SKILLS.concat((RC() && RC().skills) || [], (C() && C().tools) || []);
    return out.filter(function (s, i) { return out.indexOf(s) === i; });
  }
  function classList() {
    var f = C().skillPick.from;
    return f === "any" ? Object.keys(R.SKILLS) : f;
  }
  function raceN() { return (RC() && RC().skillPicks) || 0; }
  function hasL1Expertise() {
    return C().lv[1].powers.some(function (p) { return p.effect && p.effect.expertise; });
  }
  function knownNow() { return autoSkills().concat(H.skills, H.raceSkills); }

  // Keeps picks valid after the class or race changes. With fill, tops
  // the lists back up from the class defaults (so Next works right away).
  function fixSkills(fill) {
    if (!H.cls) return;
    var auto = autoSkills(), list = classList(), n = C().skillPick.n;
    H.skills = H.skills.filter(function (s, i) { return list.indexOf(s) >= 0 && auto.indexOf(s) < 0 && H.skills.indexOf(s) === i; }).slice(0, n);
    if (fill) C().skillPick.def.concat(list).forEach(function (s) {
      if (H.skills.length < n && auto.indexOf(s) < 0 && H.skills.indexOf(s) < 0) H.skills.push(s);
    });
    var rn = raceN(), taken = auto.concat(H.skills);
    H.raceSkills = H.raceSkills.filter(function (s) { return R.SKILLS[s] && taken.indexOf(s) < 0; }).slice(0, rn);
    if (fill) C().skillPick.def.concat(Object.keys(R.SKILLS)).forEach(function (s) {
      if (H.raceSkills.length < rn && taken.indexOf(s) < 0 && H.raceSkills.indexOf(s) < 0) H.raceSkills.push(s);
    });
    H.picks = H.picks || {};
    if (hasL1Expertise()) {
      var known = knownNow();
      var ex = (H.picks.expertise || []).filter(function (s) { return known.indexOf(s) >= 0; });
      if (fill) C().picks.expertise.def.concat(known).forEach(function (s) {
        if (ex.length < 2 && known.indexOf(s) >= 0 && ex.indexOf(s) < 0) ex.push(s);
      });
      H.picks.expertise = ex.slice(0, 2);
    } else delete H.picks.expertise;
  }

  function stepDone(id) {
    if (id === "class") return !!H.cls;
    if (id === "race") return !!H.race;
    if (id === "skills") return !!H.cls && H.skills.length === C().skillPick.n && H.raceSkills.length === raceN() &&
      (!hasL1Expertise() || (H.picks.expertise || []).length === 2);
    if (id === "look") return true;
    if (id === "name") return !!H.name.trim();
    return false;
  }
  function stepIndex() { for (var i = 0; i < STEPS.length; i++) if (STEPS[i][0] === B.step) return i; return STEPS.length; }

  /* ---------------- drawing ---------------- */
  function render(top) {
    if (B.step === "done") app.innerHTML = doneHTML();
    else {
      var i = stepIndex(), body = { "class": classHTML, race: raceHTML, skills: skillsHTML, look: lookHTML, name: nameHTML }[B.step]();
      app.innerHTML = '<div class="thead"><div><b>Make your hero</b><small>Step ' + (i + 1) + " of " + STEPS.length + ": " + STEPS[i][1] + "</small></div></div>" +
        '<div class="tbar"><i style="width:' + Math.round(100 * (i + 1) / STEPS.length) + '%"></i></div>' +
        '<div class="blay' + (H.cls ? "" : " solo") + '"><div><section class="tcard">' + body + "</section>" +
        '<div class="tnav"><button class="btn" data-a="back"' + (i ? "" : " disabled") + '>Back</button>' +
        '<button class="btn primary big" data-a="next"' + (stepDone(B.step) ? "" : " disabled") + ">" + (i === STEPS.length - 1 ? "Finish" : "Next") + "</button></div></div>" +
        (H.cls ? '<aside class="tcard bprev">' + previewHTML() + "</aside>" : "") + "</div>";
    }
    if (top) window.scrollTo(0, 0);
  }

  function classHTML() {
    return "<h1>Pick a class</h1><p>Your class is what your hero is great at. Tap one to see it on the right.</p>" +
      '<div class="bopts">' + Object.keys(CLASSES).map(function (id) {
        var c = CLASSES[id];
        return '<button class="bopt' + (H.cls === id ? " on" : "") + '" data-a="cls" data-v="' + id + '"><span class="bnick">' + E(c.nick) + "</span><b>" + E(c.cls) + "</b>" +
          "<span>" + E(c.pitch) + "</span><small>" + E(c.difficulty) + "</small></button>";
      }).join("") + "</div>";
  }

  function bonusText(r) {
    var b = r.bonus || {}, keys = Object.keys(b);
    if (keys.length === 6) return "+1 to every score";
    return keys.map(function (a) { return "+" + b[a] + " " + ABIL_SHORT[a]; }).join(", ") + (r.flex ? ", +1 to two others" : "");
  }
  function raceHTML() {
    return "<h1>Pick a race</h1><p>Your race is what kind of person your hero is. It changes a few numbers and gives special traits.</p>" +
      '<div class="bopts">' + Object.keys(RACES).map(function (id) {
        var r = RACES[id], s = sheet({ race: id });
        return '<button class="bopt' + (H.race === id ? " on" : "") + '" data-a="race" data-v="' + id + '"><b>' + E(r.name) + "</b><span>" + E(r.pitch) + "</span>" +
          '<span class="bbon">' + E(bonusText(r)) + "</span><small>As a " + E(C().cls) + ": HP " + s.hp + " · AC " + s.ac + " · Speed " + s.speed + " ft</small></button>";
      }).join("") + "</div>";
  }

  function chip(s, on, group) {
    var a = R.SKILLS[s] || R.TOOLS[s];
    return '<button class="bchip' + (on ? " on" : "") + '" data-a="skill" data-g="' + group + '" data-v="' + E(s) + '">' + E(s) + " <small>" + ABIL_SHORT[a] + "</small></button>";
  }
  function counter(have, n) { return '<span class="bcount' + (have === n ? " full" : "") + '">' + have + " of " + n + " picked</span>"; }
  function skillsHTML() {
    var c = C(), auto = autoSkills(), n = c.skillPick.n, rn = raceN();
    var out = "<h1>Pick skills</h1><p>Skills are things your hero is trained in. When you try one, you add a bonus to your d20 roll. We picked some to start. Tap to change them.</p>" +
      "<h2>You already know</h2>" + '<div class="bchips">' + auto.map(function (s) {
        return '<span class="bchip fixed">' + E(s) + " <small>" + (R.TROUPE_SKILLS.indexOf(s) >= 0 ? "troupe" : (RC().skills || []).indexOf(s) >= 0 ? RC().name.split(" (")[0] : c.cls) + "</small></span>";
      }).join("") + "</div>" +
      "<h2>" + E(c.cls) + " skills " + counter(H.skills.length, n) + "</h2>" +
      '<div class="bchips">' + classList().filter(function (s) { return auto.indexOf(s) < 0; }).map(function (s) {
        return chip(s, H.skills.indexOf(s) >= 0, "cls");
      }).join("") + "</div>";
    if (rn) {
      out += "<h2>" + E(RC().name) + " bonus: any " + rn + " more " + counter(H.raceSkills.length, rn) + "</h2>" +
        '<div class="bchips">' + Object.keys(R.SKILLS).filter(function (s) { return auto.indexOf(s) < 0 && H.skills.indexOf(s) < 0; }).map(function (s) {
          return chip(s, H.raceSkills.indexOf(s) >= 0, "race");
        }).join("") + "</div>";
    }
    if (hasL1Expertise()) {
      var ex = H.picks.expertise || [];
      out += "<h2>Star Skills: your best 2 " + counter(ex.length, 2) + "</h2><p class=\"tnote\">These get double the bonus.</p>" +
        '<div class="bchips">' + knownNow().map(function (s) { return chip(s, ex.indexOf(s) >= 0, "ex"); }).join("") + "</div>";
    }
    return out + '<p class="bhint">' + E(hint) + "</p>";
  }

  function lookHTML() {
    var c = C();
    return "<h1>Your look</h1><p>What does your hero look like? Change anything you like.</p>" +
      '<label class="blabel" for="bLook">Looks like</label><textarea id="bLook" class="bfield" maxlength="300" data-f="look">' + E(H.look || c.look) + "</textarea>" +
      '<span class="blabel">Why are you with the troupe?</span><div class="bopts">' + c.why.map(function (w) {
        return '<button class="bopt' + (H.why === w ? " on" : "") + '" data-a="why" data-v="' + E(w) + '"><span>' + E(w) + "</span></button>";
      }).join("") + "</div>" +
      '<label class="blabel" for="bWhy">Or write your own</label><input id="bWhy" class="bfield" maxlength="120" data-f="why" value="' + E(c.why.indexOf(H.why) >= 0 ? "" : H.why) + '">';
  }

  function nameHTML() {
    return "<h1>Your name</h1><p>Your <b>hero's</b> name, not your own. Pick one or make one up.</p>" +
      '<label class="blabel" for="bName">Hero name</label><input id="bName" class="bfield" maxlength="30" autocomplete="off" data-f="name" value="' + E(H.name) + '">' +
      '<div class="bchips">' + C().names.map(function (n) { return '<button class="bchip" data-a="name" data-v="' + E(n) + '">' + E(n) + "</button>"; }).join("") + "</div>";
  }

  function statsHTML(s) {
    return '<div class="bstats"><div class="bstat"><b>' + s.hp + '</b><small>HP</small></div><div class="bstat"><b>' + s.ac + '</b><small>AC</small></div>' +
      '<div class="bstat"><b>' + s.speed + '</b><small>Speed</small></div><div class="bstat"><b>' + R.sign(s.init) + '</b><small>Init</small></div></div>' +
      '<div class="bstats babil">' + R.ABILS.map(function (a) {
        return '<div class="bstat"><b>' + R.sign(R.mod(s.abil[a])) + "</b><small>" + ABIL_SHORT[a] + " " + s.abil[a] + "</small></div>";
      }).join("") + "</div>";
  }
  function previewHTML() {
    var c = C(), s = sheet();
    var head = "<h2>" + E(H.name.trim() || c.nick) + "</h2><small>" + E((RC() ? RC().name + " " : "") + c.cls) + ", level " + partyLv + "</small>";
    if (!s) return head + "<p>" + E(c.pitch) + '</p><p class="tnote">Pick a race to see your numbers.</p>';
    return head + statsHTML(s) +
      "<b>Attacks</b><ul class=\"bmini\">" + s.attacks.map(function (a) { return "<li><span>" + E(a.name) + "</span><span>" + R.sign(a.hit) + ", " + E(a.dmg) + "</span></li>"; }).join("") + "</ul>" +
      (s.magic ? '<p class="tnote">Spell save DC ' + s.magic.dc + ", spell attack " + R.sign(s.magic.atk) + "</p>" : "") +
      "<b>Skills</b><ul class=\"bmini\">" + s.skills.map(function (k) { return "<li><span>" + E(k[0]) + "</span><span>" + R.sign(k[1]) + "</span></li>"; }).join("") + "</ul>";
  }

  function doneHTML() {
    var s = sheet(), c = C();
    return '<section class="tcard bsheet"><h1>' + E(H.name) + "</h1><p><b>" + E(s.race + " " + s.cls) + "</b>, level " + s.level + " · " + E(c.nick) + "</p>" +
      "<p>" + E(H.look || c.look) + "</p>" + (H.why ? "<p><i>" + E(H.why) + "</i></p>" : "") +
      statsHTML(s) +
      "<h2>What you can do</h2><ul>" + s.canDo.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>" +
      "<h2>Attacks</h2><ul class=\"bmini\">" + s.attacks.map(function (a) { return "<li><span><b>" + E(a.name) + "</b> <small>" + E(a.note) + "</small></span><span>" + R.sign(a.hit) + " to hit, " + E(a.dmg) + "</span></li>"; }).join("") + "</ul>" +
      (s.magic ? "<p>Spell save DC <b>" + s.magic.dc + "</b>, spell attack <b>" + R.sign(s.magic.atk) + "</b>, spell slots: <b>" + (s.magic.slots[1] || 0) + "</b> per day.</p>" : "") +
      "<h2>Powers</h2>" + s.powers.map(function (p) {
        return '<div class="bpow"><b>' + E(p.fun) + "</b> <small>" + E(p.srd) + (p.kind ? " · " + E(p.kind) : "") + (p.uses ? " · " + p.uses + " uses" : "") + "</small><br>" + p.text + "</div>";
      }).join("") +
      "<h2>Skills</h2><ul class=\"bmini\">" + s.skills.map(function (k) { return "<li><span>" + E(k[0]) + "</span><span>" + R.sign(k[1]) + "</span></li>"; }).join("") + "</ul>" +
      (s.traits.length ? "<h2>Traits</h2>" + s.traits.map(function (t) { return '<div class="bpow"><b>' + E(t[0]) + "</b><br>" + t[1] + "</div>"; }).join("") : "") +
      "<h2>Gear</h2><p>" + E(s.gear) + "</p></section>" + troupeHTML() +
      '<section class="tcard"><h2>Change something</h2><div class="bedit">' + STEPS.map(function (st) {
        return '<button class="btn" data-a="go" data-v="' + st[0] + '">' + E(st[1].replace("Pick ", "")) + "</button>";
      }).join("") + '</div><div class="actions"><a class="btn primary big" href="player.html?code=' + E(room.code) + '">Start playing</a><a class="btn" href="player-tutorial.html">Learn how to play</a>' +
      '<button class="btn small danger" data-a="reset">Start a new hero</button></div></section>';
  }

  // Every finished hero in the room, yours first.
  function troupeHTML() {
    var ids = Object.keys(troupe).sort(function (a, b) { return (a === room.uid ? -1 : 0) - (b === room.uid ? -1 : 0) || (troupe[a].at || 0) - (troupe[b].at || 0); });
    return '<section class="tcard"><h2>Your troupe</h2><p class="tnote">Room ' + E(room.code) + ". Heroes show up here as each player finishes.</p>" +
      '<ul class="bmini btroupe">' + ids.map(function (id) {
        var h = troupe[id], s = R.build(h, partyLv);
        if (!s) return "";
        return "<li><span><b>" + E(h.name || "?") + "</b>" + (id === room.uid ? " (you)" : "") + " <small>" + E(s.race + " " + s.cls) + "</small></span>" +
          "<span>HP " + s.hp + " · AC " + s.ac + "</span></li>";
      }).join("") + "</ul></section>";
  }

  /* ---------------- clicks and typing ---------------- */
  function toggle(list, s, max) {
    var i = list.indexOf(s);
    if (i >= 0) { list.splice(i, 1); hint = ""; return; }
    if (list.length >= max) { hint = "You have " + max + " already. Tap one to unpick it first."; return; }
    list.push(s); hint = "";
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-a]");
    if (!t || t.disabled) return;
    var v = t.getAttribute("data-v");
    switch (t.getAttribute("data-a")) {
      case "cls":
        if (H.cls !== v) { H.cls = v; H.skills = []; H.raceSkills = []; H.picks = {}; H.look = ""; H.why = ""; fixSkills(true); }
        break;
      case "race": H.race = v; fixSkills(true); break;
      case "skill":
        var g = t.getAttribute("data-g");
        if (g === "cls") {
          var wasBonus = H.raceSkills.indexOf(v) >= 0;
          toggle(H.skills, v, C().skillPick.n);
          if (wasBonus && H.skills.indexOf(v) >= 0) hint = v + " moved to your " + C().cls + " skills. Pick another " + RC().name + " bonus skill.";
        }
        else if (g === "race") toggle(H.raceSkills, v, raceN());
        else toggle(H.picks.expertise, v, 2);
        fixSkills(false);
        break;
      case "why": H.why = v; break;
      case "name": H.name = v; break;
      case "next":
        if (!stepDone(B.step)) return;
        if (B.step === "look" && !H.look) H.look = C().look;
        B.step = stepIndex() < STEPS.length - 1 ? STEPS[stepIndex() + 1][0] : "done";
        if (B.step === "done") publish();
        hint = ""; save(); render(true); return;
      case "back": B.step = STEPS[Math.max(0, stepIndex() - 1)][0]; hint = ""; save(); render(true); return;
      case "go": B.step = v; save(); render(true); return;
      case "reset":
        if (!t.getAttribute("data-armed")) { t.setAttribute("data-armed", "1"); t.classList.add("armed"); t.textContent = "Tap again to start over"; return; }
        OP.Store.remove(KEY);
        room.remove("heroes/" + room.uid);
        B = blank(); H = B.hero;
        render(true); return;
      default: return;
    }
    save(); render();
  });
  // Typing saves without redrawing, so the text box keeps its place.
  document.addEventListener("input", function (e) {
    var f = e.target.getAttribute && e.target.getAttribute("data-f");
    if (!f) return;
    H[f] = e.target.value;
    if (f === "why" && !H.why.trim()) H.why = "";
    save();
    var nb = app.querySelector('[data-a="next"]');
    if (nb) nb.disabled = !stepDone(B.step);
    if (f === "why") Array.prototype.forEach.call(app.querySelectorAll('[data-a="why"]'), function (b) { b.classList.remove("on"); });
    if (f === "name") { var h = app.querySelector(".bprev h2"); if (h) h.textContent = H.name.trim() || C().nick; }
  });

  function start(r) {
    room = r;
    load();
    if (B.step === "done" && !(H.cls && H.race && H.name)) B.step = "class";   // a broken save: start again
    fixSkills(false);
    render();
    // A finished hero arriving in a new room (the next town) joins it straight away.
    if (B.step === "done") room.once("heroes/" + room.uid).then(function (v) { if (!v) publish(); });
    room.on("heroes", function (v) { troupe = v || {}; if (B.step === "done") render(); });
    // The party's level, set by the DM (a hero joining the next town starts at it).
    room.on("meta", function (v) { var l = v && v.level; partyLv = l === 2 || l === 3 ? l : 1; render(); });
  }
  var code = OP.Sync.cleanCode((/[?&]code=([^&]*)/.exec(location.search) || [])[1] || "TESTER");
  OP.Sync.open(code).then(start, function (e) {
    app.innerHTML = '<section class="tcard"><p class="tfb no">Couldn\'t open room ' + E(code) + " (" + E(e.message) + ").</p></section>";
  });
  window.BUILDER = {
    state: function () { return { B: B, H: H }; }, sheet: function () { return sheet(); },
    room: function () { return room; }, troupe: function () { return troupe; }
  };
})();
