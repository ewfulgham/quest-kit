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
  var STEPS_STD = [["class", "Pick a class"], ["race", "Pick a race"], ["skills", "Pick skills"], ["look", "Your look"], ["name", "Your name"]];
  // "Create your own": the player names, rolls and writes everything; the DM approves it.
  var STEPS_CUSTOM = [["class", "Pick a class"], ["who", "Name your kind of hero"], ["roll", "Roll your scores"], ["stats", "HP, armor and skills"],
    ["attacks", "Attacks and powers"], ["look", "Your look"], ["name", "Your name"]];
  function steps() { return H.cls === "custom" ? STEPS_CUSTOM : STEPS_STD; }
  var CUSTOM_C = { nick: "Your own hero", cls: "Create your own", difficulty: "You decide everything (the DM checks it)",
    pitch: "Make up your own kind of hero, or start from a class and change it. You name it, roll its scores and write its powers. The DM checks it before it plays.",
    look: "", names: ["Juniper", "Bram", "Pepper", "Moss", "Tally", "Quince", "Wren", "Fennick"],
    why: ["I ran away to join the show.", "The troupe found me, and I never left.", "I'm looking for someone, and the troupe goes everywhere."] };
  var ABIL_WHAT = { str: "muscle", dex: "quick and sneaky", con: "tough", int: "smart", wis: "notices things", cha: "charm" };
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
    var h = {
      cls: H.cls, race: H.race, level: H.level || 1, skills: H.skills, raceSkills: H.raceSkills,
      picks: H.picks || {}, name: H.name.trim(), look: H.look, why: H.why, at: room.now()
    };
    if (H.cls === "custom") { h.custom = customOut(); h.raceSkills = []; h.picks = {}; }
    room.set("heroes/" + room.uid, h);
  }

  function C() {
    if (H.cls !== "custom") return CLASSES[H.cls];
    var x = {}, k, n = H.custom && H.custom.cls.trim();
    for (k in CUSTOM_C) x[k] = CUSTOM_C[k];
    if (n) { x.nick = n; x.cls = n; }
    return x;
  }
  function RC() { return H.cls === "custom" ? { name: (H.custom && H.custom.race.trim()) || "" } : RACES[H.race]; }
  function sheet(over) {
    var h = {}, k;
    for (k in H) h[k] = H[k];
    for (k in over || {}) h[k] = over[k];
    if (h.cls === "custom") h.custom = customOut();
    return h.cls && h.race ? R.build(h, partyLv) : null;
  }

  /* ---------------- "create your own" ---------------- */
  // H.custom also holds builder-only fields (place, plus2, plus1, the attack's
  // die and bonus); customOut() is what goes to the room.
  // from: the class it started from ("" = from scratch). tplScores: the scores are
  // still that class's, not rolled. myRolls / rollCount stay when switching, so
  // switching back and forth can't buy extra rolls (one roll, one roll-again).
  function newCustom() {
    return { cls: "", race: "", from: "", tplScores: false, rolls: null, myRolls: null, rollCount: 0, rerolled: false, place: {}, plus2: "", plus1: "", abil: null,
      hpRoll: 0, hpFixed: 0, hp: 0, armor: "none", shield: false, size: "medium", ac: 10, speed: 30, saves: [],
      attacks: [{ name: "", hit: 2, die: "1d6", bonus: 0, dmg: "1d6" }], powers: [] };
  }
  // What goes to the room. Only fields with a value: Firebase refuses undefined,
  // and the rules want hpRoll 1-6 and rolls only when the player rolled.
  function customOut() {
    var c = H.custom || newCustom();
    var o = { cls: c.cls.trim(), race: c.race.trim(), abil: c.abil, rerolled: !!c.rerolled, hp: c.hp,
      ac: c.ac, speed: c.speed, saves: c.saves.slice(),
      attacks: c.attacks.map(function (a) { return { name: a.name.trim(), hit: a.hit, dmg: a.dmg }; }),
      powers: c.powers.map(function (p) { return { name: p.name.trim(), text: p.text.trim() }; }) };
    if (c.rolls && !c.tplScores) o.rolls = c.rolls;
    if (c.hpRoll && !c.from) o.hpRoll = c.hpRoll;
    if (c.from) o.from = c.from;
    return o;
  }
  // AC from armor (5e: leather 11 + Dex, chain shirt 13 + Dex up to 2, chain mail 16,
  // a monk-style guard 10 + Dex + Wis), a shield adds 2. Speed from size.
  var ARMOR = [["none", "No armor", "10 + Dex"], ["leather", "Leather", "11 + Dex"], ["shirt", "Chain shirt", "13 + Dex (up to +2)"],
    ["mail", "Chain mail", "16, Dex doesn't count"], ["guard", "Dance guard", "10 + Dex + Wis, no armor or shield"]];
  var SIZES = [["small", "Small", 25, "little folk"], ["medium", "Medium", 30, "most people"], ["fast", "Fast", 35, "uses up one of your powers"]];
  function armorAc(c) {
    var dx = c.abil ? R.mod(c.abil.dex) : 0, ws = c.abil ? R.mod(c.abil.wis) : 0, k = c.armor;
    var ac = k === "leather" ? 11 + dx : k === "shirt" ? 13 + Math.min(dx, 2) : k === "mail" ? 16 : k === "guard" ? 10 + dx + ws : 10 + dx;
    if (c.shield && k !== "guard") ac += 2;
    return clamp(ac, L.acMin, L.acMax);
  }
  function powersMax() { return H.custom.size === "fast" ? L.powersMax - 1 : L.powersMax; }
  function plainText(html) { var el = document.createElement("div"); el.innerHTML = html; return el.textContent; }   // our own class text
  // Fill everything in from one of the six classes (level 1), to change from there.
  function applyTemplate(id) {
    var old = H.custom, C0 = CLASSES[id], c = H.custom = newCustom();
    c.cls = old.cls; c.race = old.race; c.myRolls = old.myRolls; c.rollCount = old.rollCount; c.rerolled = old.rerolled; c.hpRoll = old.hpRoll;
    if (!C0) {                                   // from scratch: their own rolls, if they made any
      if (c.myRolls) c.rolls = c.myRolls.slice();
      H.skills = []; B.sel = null; cScores(); return;
    }
    var def = C0.skillPick.def.slice(0, C0.skillPick.n);
    var s = R.build({ cls: id, race: "human", level: 1, skills: def, raceSkills: [], picks: {} }, 1);
    // A blank class name, or one that came from another class, follows the pick.
    var taken = Object.keys(CLASSES).map(function (k) { return CLASSES[k].cls; });
    c.from = id; if (!c.cls.trim() || taken.indexOf(c.cls.trim()) >= 0) c.cls = C0.cls;
    c.rolls = R.ABILS.map(function (a) { return C0.base[a]; }); c.tplScores = true;
    R.ABILS.forEach(function (a, i) { c.place[a] = i; });
    c.plus2 = C0.prio[0]; c.plus1 = C0.prio[1];
    c.hpFixed = +String(C0.hitDie).replace(/\D/g, "");   // their own HP roll (if any) is kept for "from scratch"
    var A = C0.armor, add = A.add || [];
    c.armor = add.indexOf("wis") >= 0 ? "guard" : A.base >= 16 ? "mail" : A.base === 13 ? "shirt" : A.base === 11 ? "leather" : "none";
    c.shield = A.base >= 18;
    c.saves = C0.saves.slice(0, 2);
    H.skills = def.filter(function (k) { return R.SKILLS[k] && R.TROUPE_SKILLS.indexOf(k) < 0; }).slice(0, L.skillsMax);
    c.attacks = s.attacks.slice(0, L.attacksMax).map(function (a) {
      var m = /^(\d+d\d+)(?:\+(\d+))?/.exec(a.dmg) || [], die = DICE.indexOf(m[1]) >= 0 ? m[1] : "1d6", bonus = clamp(+(m[2] || 0), 0, 4);
      return { name: String(a.name).slice(0, L.powerName), hit: clamp(a.hit, L.hitMin, L.hitMax), die: die, bonus: bonus, dmg: die + (bonus ? "+" + bonus : "") };
    });
    c.powers = s.powers.slice(0, L.powersMax).map(function (p) { return { name: String(p.fun).slice(0, L.powerName), text: plainText(p.text).slice(0, L.powerText) }; });
    B.sel = null; cScores();
  }
  var L = R.LIMITS;
  function d(n) { return 1 + Math.floor(Math.random() * n); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  // Scores from the placed rolls and the +2/+1; HP follows CON.
  function cScores(changed) {
    var c = H.custom, out = {}, ok = !!c.rolls, dmSet = c.dmSet || {};
    // The DM's edits stay until the player changes what they come from.
    if (changed === "scores") { delete dmSet.abil; delete dmSet.hp; }
    if (changed === "armor") delete dmSet.ac;
    if (changed === "size") delete dmSet.speed;
    R.ABILS.forEach(function (a) {
      var i = c.place[a];
      if (typeof i !== "number" || !c.rolls) { ok = false; return; }
      out[a] = c.rolls[i] + (c.plus2 === a ? L.bonuses[0] : 0) + (c.plus1 === a ? L.bonuses[1] : 0);
    });
    c.abil = ok && c.plus2 && c.plus1 && c.plus2 !== c.plus1 ? out : null;
    // HP: a class's level 1 HP (its hit die, full), or 5 + their roll; plus the Con bonus.
    var base = c.from ? c.hpFixed : c.hpRoll ? L.hpBase + c.hpRoll : 0;
    c.hp = base && c.abil ? clamp(base + R.mod(c.abil.con), 1, L.hpMax) : 0;
    c.ac = armorAc(c);
    c.speed = SIZES.filter(function (z) { return z[0] === c.size; }).map(function (z) { return z[2]; })[0] || 30;
    ["abil", "hp", "ac", "speed"].forEach(function (k) { if (dmSet[k] != null) c[k] = dmSet[k]; });
  }
  function placedAt(i) { var c = H.custom; return R.ABILS.filter(function (a) { return c.place[a] === i; })[0]; }
  function whoHTML() {
    var c = H.custom;
    return "<h1>Name your kind of hero</h1><p>Make it up! A class is what your hero is great at. A race is what kind of person they are.</p>" +
      '<label class="blabel" for="cCls">Class</label><input id="cCls" class="bfield" maxlength="' + L.nameMax + '" placeholder="Sky Pirate" data-cf="cls" value="' + E(c.cls) + '">' +
      '<label class="blabel" for="cRace">Race</label><input id="cRace" class="bfield" maxlength="' + L.nameMax + '" placeholder="Cloud Fox" data-cf="race" value="' + E(c.race) + '">' +
      '<h2>Start from</h2><p class="tnote">Start from nothing, or from one of the classes and change what you like.</p><div class="bchips">' +
      [["", "From scratch"]].concat(Object.keys(CLASSES).map(function (id) { return [id, CLASSES[id].cls]; })).map(function (x) {
        return '<button class="bchip' + (c.from === x[0] ? " on" : "") + '" data-a="cfrom" data-v="' + x[0] + '">' + E(x[1]) + "</button>";
      }).join("") + "</div>" +
      '<p class="bhint">' + E(hint) + "</p>" +
      '<p class="tnote">The DM checks your hero before it plays.</p>';
  }
  function rollHTML() {
    var c = H.custom;
    var out = "<h1>" + (c.tplScores ? "Your scores" : "Roll your scores") + "</h1>" + (c.tplScores
      ? "<p>These are the " + E(CLASSES[c.from].cls) + "'s numbers. Move them around, or roll your own instead (each is " + L.rollBase + " plus a d" + L.rollDie + ").</p>" +
        '<button class="btn small" data-a="croll">' + (c.myRolls ? "Use the numbers I rolled" : "Roll my own instead") + "</button>"
      : "<p>Each ability score is " + L.rollBase + " plus a d" + L.rollDie + ". Roll six numbers, then put each one on an ability.</p>");
    if (!c.rolls) return out + '<button class="btn primary big" data-a="croll">Roll six numbers</button>';
    return out + "<h2>Your numbers <small>tap one, then tap an ability</small></h2><div class=\"bchips\">" + c.rolls.map(function (v, i) {
      var at = placedAt(i);
      return '<button class="bchip' + (B.sel === i ? " on" : "") + (at ? " used" : "") + '" data-a="cpick" data-v="' + i + '">' + v + (at ? " <small>" + ABIL_SHORT[at] + "</small>" : "") + "</button>";
    }).join("") + "</div>" +
      '<div class="cabil">' + R.ABILS.map(function (a) {
        var i = c.place[a], has = typeof i === "number", plus = (c.plus2 === a ? L.bonuses[0] : 0) + (c.plus1 === a ? L.bonuses[1] : 0);
        return '<button class="cabrow' + (has ? " set" : "") + '" data-a="cplace" data-v="' + a + '"><b>' + ABIL_SHORT[a] + "</b><span>" + ABIL_WHAT[a] +
          (has && plus ? " (" + c.rolls[i] + " +" + plus + ")" : "") + "</span><em>" + (has ? c.rolls[i] + plus : "?") + "</em></button>";
      }).join("") + "</div>" +
      "<h2>Bonus: +" + L.bonuses[0] + " on one ability</h2><div class=\"bchips\">" + R.ABILS.map(function (a) {
        return '<button class="bchip' + (c.plus2 === a ? " on" : "") + '" data-a="cplus" data-k="plus2" data-v="' + a + '">' + ABIL_SHORT[a] + "</button>";
      }).join("") + "</div>" +
      "<h2>and +" + L.bonuses[1] + " on another</h2><div class=\"bchips\">" + R.ABILS.map(function (a) {
        return '<button class="bchip' + (c.plus1 === a ? " on" : "") + '" data-a="cplus" data-k="plus1" data-v="' + a + '">' + ABIL_SHORT[a] + "</button>";
      }).join("") + "</div>" +
      (c.abil ? '<p class="tnote">Your scores: ' + R.ABILS.map(function (a) { return ABIL_SHORT[a] + " " + c.abil[a]; }).join(", ") + "</p>" : "") +
      (c.tplScores ? "" : c.rerolled ? '<p class="tnote">You rolled again once already.</p>' : '<button class="btn small" data-a="creroll">Roll all six again (only once)</button>') +
      '<p class="bhint">' + E(hint) + "</p>";
  }
  function stepper(a, k, label, val, i) {
    return '<span class="cstep"><button data-a="cstep" data-k="' + k + '" data-d="-1"' + (i != null ? ' data-i="' + i + '"' : "") + ' aria-label="' + label + ' down">−</button><b>' + val + "</b>" +
      '<button data-a="cstep" data-k="' + k + '" data-d="1"' + (i != null ? ' data-i="' + i + '"' : "") + ' aria-label="' + label + ' up">+</button></span>';
  }
  function cstatsHTML() {
    var c = H.custom, M = c.abil ? R.mod(c.abil.con) : 0, dx = c.abil ? R.mod(c.abil.dex) : 0;
    return "<h1>HP, armor and skills</h1>" +
      "<h2>Hit points</h2>" + (c.from ? "<p>HP <b>" + c.hp + "</b> = the " + E(CLASSES[c.from].cls) + "'s " + c.hpFixed + " + Con bonus " + R.sign(M) + " (most is " + L.hpMax + ").</p>" : c.hpRoll ? "<p>HP <b>" + c.hp + "</b> = " + L.hpBase + " + you rolled " + c.hpRoll + " + Con bonus " + R.sign(M) + " (most is " + L.hpMax + "). You roll this once.</p>"
        : "<p>HP is " + L.hpBase + " + a d" + L.hpDie + " + your Con bonus (" + R.sign(M) + "). You roll it once.</p><button class=\"btn primary\" data-a=\"chp\">Roll for HP</button>") +
      "<h2>Armor: AC <b>" + c.ac + "</b></h2><p class=\"tnote\">How hard you are to hit. Your Dex bonus is " + R.sign(dx) + ". Most is " + L.acMax + ".</p><div class=\"bchips\">" + ARMOR.map(function (x) {
        return '<button class="bchip' + (c.armor === x[0] ? " on" : "") + '" data-a="carmor" data-v="' + x[0] + '">' + E(x[1]) + " <small>" + E(x[2]) + "</small></button>";
      }).join("") + '<button class="bchip' + (c.shield && c.armor !== "guard" ? " on" : "") + '" data-a="cshield"' + (c.armor === "guard" ? " disabled" : "") + ">Shield <small>+2</small></button></div>" +
      "<h2>Size: speed <b>" + c.speed + " ft</b></h2><div class=\"bchips\">" + SIZES.map(function (z) {
        return '<button class="bchip' + (c.size === z[0] ? " on" : "") + '" data-a="csize" data-v="' + z[0] + '">' + E(z[1]) + " <small>" + z[2] + " ft, " + E(z[3]) + "</small></button>";
      }).join("") + "</div>" +
      "<h2>Saving throws: pick 2 " + counter(c.saves.length, 2) + "</h2><p class=\"tnote\">What you're best at resisting (a trap, a spell, a scare).</p><div class=\"bchips\">" + R.ABILS.map(function (a) {
        return '<button class="bchip' + (c.saves.indexOf(a) >= 0 ? " on" : "") + '" data-a="csave" data-v="' + a + '">' + ABIL_SHORT[a] + "</button>";
      }).join("") + "</div>" +
      "<h2>Skills: up to " + L.skillsMax + " " + counter(H.skills.length, L.skillsMax) + "</h2><p class=\"tnote\">You already know Performance (everyone in the troupe does).</p><div class=\"bchips\">" +
      Object.keys(R.SKILLS).filter(function (k) { return R.TROUPE_SKILLS.indexOf(k) < 0; }).map(function (k) { return chip(k, H.skills.indexOf(k) >= 0, "custom"); }).join("") + "</div>" +
      '<p class="bhint">' + E(hint) + "</p>";
  }
  var DICE = ["1d4", "1d6", "1d8", "1d10", "1d12", "2d4", "2d6"];
  function attacksHTML() {
    var c = H.custom, sm = c.abil ? R.mod(c.abil.str) : 0, dm = c.abil ? R.mod(c.abil.dex) : 0, why = R.checkCustom(customOut(), H.skills) || (c.powers.length > powersMax() ? "Fast uses up one power: remove one, or pick another size." : "");
    return "<h1>Attacks and powers</h1>" +
      "<h2>Attacks</h2><p class=\"tnote\">To hit is usually your Str bonus (" + R.sign(sm) + ") or Dex bonus (" + R.sign(dm) + ") + 2 for training. Most is " + R.sign(L.hitMax) + ".</p>" +
      c.attacks.map(function (a, i) {
        return '<div class="catk"><input class="bfield" maxlength="' + L.powerName + '" placeholder="Grappling hook" aria-label="Attack name" data-cf="atk" data-i="' + i + '" data-k="name" value="' + E(a.name) + '">' +
          '<div class="catk-row"><span>To hit ' + stepper("", "hit", "To hit", R.sign(a.hit), i) + "</span>" +
          '<span>Damage <select data-cf="atk" data-i="' + i + '" data-k="die" aria-label="Damage dice">' + DICE.map(function (x) { return "<option" + (x === a.die ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select>" +
          stepper("", "dbonus", "Damage bonus", "+" + a.bonus, i) + "</span>" +
          (c.attacks.length > 1 ? '<button class="btn small" data-a="catkrm" data-i="' + i + '">Remove</button>' : "") + "</div></div>";
      }).join("") +
      (c.attacks.length < L.attacksMax ? '<button class="btn small" data-a="catkadd">Add an attack</button>' : "") +
      "<h2>Powers <small>up to " + powersMax() + (powersMax() < L.powersMax ? " (Fast uses one)" : "") + "</small></h2><p class=\"tnote\">What makes your hero special. Keep each one small and fun: the DM checks them.</p>" +
      c.powers.map(function (p, i) {
        return '<div class="catk"><input class="bfield" maxlength="' + L.powerName + '" placeholder="Power name" aria-label="Power name" data-cf="pow" data-i="' + i + '" data-k="name" value="' + E(p.name) + '">' +
          '<textarea class="bfield" maxlength="' + L.powerText + '" rows="2" placeholder="What it does" aria-label="What the power does" data-cf="pow" data-i="' + i + '" data-k="text">' + E(p.text) + "</textarea>" +
          '<button class="btn small" data-a="cpowrm" data-i="' + i + '">Remove</button></div>';
      }).join("") +
      (c.powers.length < powersMax() ? '<button class="btn small" data-a="cpowadd">Add a power</button>' : "") +
      '<p class="bhint" id="cWhy">' + E(why) + "</p>";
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
    if (!H.cls || H.cls === "custom") return;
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
    ["enemy", "terrain"].forEach(function (k) {   // the Ranger's choices (C.choose)
      var spec = C().choose && C().choose[k];
      if (!spec) delete H.picks[k];
      else if (!spec.opts.some(function (o) { return o.id === H.picks[k]; })) H.picks[k] = spec.def;
    });
  }

  function stepDone(id) {
    if (id === "class") return !!H.cls;
    if (id === "race") return !!H.race;
    if (id === "skills") return !!H.cls && H.skills.length === C().skillPick.n && H.raceSkills.length === raceN() &&
      (!hasL1Expertise() || (H.picks.expertise || []).length === 2);
    if (id === "who") return !!(H.custom.cls.trim() && H.custom.race.trim());
    if (id === "roll") return !!H.custom.abil;
    if (id === "stats") return !!H.custom.hp && H.custom.saves.length === 2 && H.skills.length <= L.skillsMax;
    if (id === "attacks") return !R.checkCustom(customOut(), H.skills) && H.custom.powers.length <= powersMax();
    if (id === "look") return true;
    if (id === "name") return !!H.name.trim();
    return false;
  }
  function stepIndex() { for (var i = 0; i < steps().length; i++) if (steps()[i][0] === B.step) return i; return steps().length; }

  /* ---------------- drawing ---------------- */
  function render(top) {
    if (B.step === "done") app.innerHTML = doneHTML();
    else {
      var i = stepIndex(), ST = steps(), body = { "class": classHTML, race: raceHTML, skills: skillsHTML, look: lookHTML, name: nameHTML,
        who: whoHTML, roll: rollHTML, stats: cstatsHTML, attacks: attacksHTML }[B.step]();
      app.innerHTML = '<div class="thead"><div><b>Make your hero</b><small>Step ' + (i + 1) + " of " + ST.length + ": " + ST[i][1] + "</small></div></div>" +
        '<div class="tbar"><i style="width:' + Math.round(100 * (i + 1) / ST.length) + '%"></i></div>' +
        '<div class="blay' + (H.cls ? "" : " solo") + '"><div><section class="tcard">' + body + "</section>" +
        '<div class="tnav"><button class="btn" data-a="back"' + (i ? "" : " disabled") + '>Back</button>' +
        '<button class="btn primary big" data-a="next"' + (stepDone(B.step) ? "" : " disabled") + ">" + (i === steps().length - 1 ? "Finish" : "Next") + "</button></div></div>" +
        (H.cls ? '<aside class="tcard bprev">' + previewHTML() + "</aside>" : "") + "</div>";
    }
    if (top) window.scrollTo(0, 0);
  }

  function classHTML() {
    return "<h1>Pick a class</h1><p>Your class is what your hero is great at. Tap one to see it on the right.</p>" +
      '<div class="bopts">' + '<button class="bopt bcustom' + (H.cls === "custom" ? " on" : "") + '" data-a="cls" data-v="custom"><span class="bnick">' + E(CUSTOM_C.nick) + "</span><b>" + E(CUSTOM_C.cls) + "</b>" +
        "<span>" + E(CUSTOM_C.pitch) + "</span><small>" + E(CUSTOM_C.difficulty) + "</small></button>" + Object.keys(CLASSES).map(function (id) {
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
    Object.keys(c.choose || {}).forEach(function (k) {
      var spec = c.choose[k], cur = spec.opts.filter(function (o) { return o.id === H.picks[k]; })[0];
      out += "<h2>" + E(spec.label) + "</h2><p class=\"tnote\">" + E(spec.note) + "</p>" +
        '<div class="bchips">' + spec.opts.map(function (o) {
          return '<button class="bchip' + (o === cur ? " on" : "") + '" data-a="choose" data-g="' + k + '" data-v="' + E(o.id) + '">' + E(o.fun) + "</button>";
        }).join("") + "</div>" +
        (cur ? '<p class="tnote"><b>' + E(cur.fun) + ":</b> " + E(cur.word) + "</p>" : "");
    });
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
    if (!s) return head + "<p>" + E(c.pitch) + '</p><p class="tnote">' + (H.cls === "custom" ? "Finish the steps to see all your numbers." : "Pick a race to see your numbers.") + "</p>" +
      (H.cls === "custom" && H.custom.abil ? '<div class="bstats babil">' + R.ABILS.map(function (a) {
        return '<div class="bstat"><b>' + R.sign(R.mod(H.custom.abil[a])) + "</b><small>" + ABIL_SHORT[a] + " " + H.custom.abil[a] + "</small></div>";
      }).join("") + "</div>" : "");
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
      (H.cls === "custom" ? '<p class="tnote"><b>The DM checks your hero</b> before it plays. Your app shows "Waiting for the DM" until then.</p>' : "") +
      (s.canDo.length ? "<h2>What you can do</h2><ul>" + s.canDo.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>" : "") +
      "<h2>Attacks</h2><ul class=\"bmini\">" + s.attacks.map(function (a) { return "<li><span><b>" + E(a.name) + "</b> <small>" + E(a.note) + "</small></span><span>" + R.sign(a.hit) + " to hit, " + E(a.dmg) + "</span></li>"; }).join("") + "</ul>" +
      (s.magic ? "<p>Spell save DC <b>" + s.magic.dc + "</b>, spell attack <b>" + R.sign(s.magic.atk) + "</b>, spell slots: <b>" + (s.magic.slots[1] || 0) + "</b> per day.</p>" : "") +
      "<h2>Powers</h2>" + s.powers.map(function (p) {
        return '<div class="bpow"><b>' + E(p.fun) + "</b> <small>" + E(p.srd) + (p.kind ? " · " + E(p.kind) : "") + (p.uses ? " · " + p.uses + " uses" : "") + "</small><br>" + p.text + "</div>";
      }).join("") +
      "<h2>Skills</h2><ul class=\"bmini\">" + s.skills.map(function (k) { return "<li><span>" + E(k[0]) + "</span><span>" + R.sign(k[1]) + "</span></li>"; }).join("") + "</ul>" +
      (s.traits.length ? "<h2>Traits</h2>" + s.traits.map(function (t) { return '<div class="bpow"><b>' + E(t[0]) + "</b><br>" + t[1] + "</div>"; }).join("") : "") +
      (s.gear ? "<h2>Gear</h2><p>" + E(s.gear) + "</p>" : "") + "</section>" + troupeHTML() +
      '<section class="tcard"><h2>Change something</h2><div class="bedit">' + steps().map(function (st) {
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
        if (H.cls !== v) {
          var wasCustom = H.cls === "custom";
          H.cls = v; H.skills = []; H.raceSkills = []; H.picks = {}; H.look = ""; H.why = "";
          if (v === "custom") { H.race = "custom"; H.custom = H.custom || newCustom(); }
          else { if (wasCustom) H.race = ""; fixSkills(true); }
        }
        break;
      case "croll": case "creroll":
        var cr = H.custom;
        if (t.getAttribute("data-a") === "creroll") {
          if (cr.rollCount >= 2 || cr.tplScores) return;
          if (!t.getAttribute("data-armed")) { t.setAttribute("data-armed", "1"); t.classList.add("armed"); t.textContent = "Tap again: roll all six again (you can't go back)"; return; }
        } else if (cr.rolls && !cr.tplScores) return;
        cr.tplScores = false; cr.place = {}; B.sel = null; hint = "";
        if (t.getAttribute("data-a") === "croll" && cr.myRolls) cr.rolls = cr.myRolls.slice();   // rolled before: those numbers again
        else {
          cr.rolls = [0, 0, 0, 0, 0, 0].map(function () { return L.rollBase + d(L.rollDie); });
          cr.myRolls = cr.rolls.slice(); cr.rollCount++; cr.rerolled = cr.rollCount >= 2;
        }
        cScores("scores");
        break;
      case "cfrom":
        if ((H.custom.from || "") === (v || "")) break;
        applyTemplate(v);
        hint = v ? "Filled in from the " + CLASSES[v].cls + ". Change anything you like." : "";
        break;
      case "carmor": H.custom.armor = v; cScores("armor"); break;
      case "cshield": H.custom.shield = !H.custom.shield; cScores("armor"); break;
      case "csize": H.custom.size = v; cScores("size"); break;
      case "cpick": B.sel = +v; hint = ""; break;
      case "cplace":
        if (typeof B.sel !== "number") { hint = "Tap one of your numbers first."; break; }
        var c0 = H.custom, prevAt = placedAt(B.sel), mine = c0.place[v];
        if (prevAt) { if (typeof mine === "number") c0.place[prevAt] = mine; else delete c0.place[prevAt]; }
        c0.place[v] = B.sel; B.sel = null; hint = ""; cScores("scores");
        break;
      case "cplus":
        var k0 = t.getAttribute("data-k"), other = k0 === "plus2" ? "plus1" : "plus2";
        H.custom[k0] = v; if (H.custom[other] === v) H.custom[other] = ""; cScores("scores");
        break;
      case "chp": if (!H.custom.hpRoll && H.custom.abil) { H.custom.hpRoll = d(L.hpDie); cScores("scores"); } else if (!H.custom.abil) hint = "Roll your scores first."; break;
      case "cstep":
        var ck = t.getAttribute("data-k"), dd = +t.getAttribute("data-d"), ci = +t.getAttribute("data-i"), c1 = H.custom;
        if (ck === "hit") c1.attacks[ci].hit = clamp(c1.attacks[ci].hit + dd, L.hitMin, L.hitMax);
        if (ck === "dbonus") { var at0 = c1.attacks[ci]; at0.bonus = clamp(at0.bonus + dd, 0, 4); at0.dmg = at0.die + (at0.bonus ? "+" + at0.bonus : ""); }
        break;
      case "csave": toggle(H.custom.saves, v, 2); break;
      case "catkadd": if (H.custom.attacks.length < L.attacksMax) H.custom.attacks.push({ name: "", hit: 2, die: "1d6", bonus: 0, dmg: "1d6" }); break;
      case "catkrm": if (H.custom.attacks.length > 1) H.custom.attacks.splice(+t.getAttribute("data-i"), 1); break;
      case "cpowadd": if (H.custom.powers.length < powersMax()) H.custom.powers.push({ name: "", text: "" }); break;
      case "cpowrm": H.custom.powers.splice(+t.getAttribute("data-i"), 1); break;
      case "race": H.race = v; fixSkills(true); break;
      case "skill":
        var g = t.getAttribute("data-g");
        if (g === "custom") toggle(H.skills, v, L.skillsMax);
        else if (g === "cls") {
          var wasBonus = H.raceSkills.indexOf(v) >= 0;
          toggle(H.skills, v, C().skillPick.n);
          if (wasBonus && H.skills.indexOf(v) >= 0) hint = v + " moved to your " + C().cls + " skills. Pick another " + RC().name + " bonus skill.";
        }
        else if (g === "race") toggle(H.raceSkills, v, raceN());
        else toggle(H.picks.expertise, v, 2);
        fixSkills(false);
        break;
      case "choose":
        var ck = t.getAttribute("data-g"), cs = C().choose && C().choose[ck];
        if (cs && cs.opts.some(function (o) { return o.id === v; })) H.picks[ck] = v;
        break;
      case "why": H.why = v; break;
      case "name": H.name = v; break;
      case "next":
        if (!stepDone(B.step)) return;
        if (B.step === "look" && !H.look) H.look = C().look;
        B.step = stepIndex() < steps().length - 1 ? steps()[stepIndex() + 1][0] : "done";
        if (B.step === "done") publish();
        hint = ""; save(); render(true); return;
      case "back": B.step = steps()[Math.max(0, stepIndex() - 1)][0]; hint = ""; save(); render(true); return;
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
    var cf = e.target.getAttribute && e.target.getAttribute("data-cf");
    if (cf) {
      var c = H.custom, i = +e.target.getAttribute("data-i"), k = e.target.getAttribute("data-k"), val = e.target.value;
      if (cf === "cls" || cf === "race") c[cf] = val;
      if (cf === "atk") { c.attacks[i][k] = val; if (k === "die") c.attacks[i].dmg = val + (c.attacks[i].bonus ? "+" + c.attacks[i].bonus : ""); }
      if (cf === "pow") c.powers[i][k] = val;
      save();
      var nb0 = app.querySelector('[data-a="next"]'); if (nb0) nb0.disabled = !stepDone(B.step);
      var why = app.querySelector("#cWhy"); if (why) why.textContent = R.checkCustom(customOut(), H.skills);
      return;
    }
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

  // The DM may have changed a custom hero while approving it: keep their version here,
  // so changing something later doesn't undo it.
  function normCustom() {
    if (H.cls === "custom" && !H.custom) H.custom = newCustom();
    if (H.custom) {   // a hero saved before a field existed, or one from the room
      var nc = newCustom(), k;
      for (k in nc) if (!(k in H.custom)) H.custom[k] = nc[k];
      if (H.custom.rolls && !H.custom.from && !H.custom.rollCount) { H.custom.rollCount = H.custom.rerolled ? 2 : 1; H.custom.myRolls = H.custom.rolls.slice(); }
    }
  }
  // Take the room's copy of this device's hero as the one being edited.
  function fromRoom(v) {
    var c = JSON.parse(JSON.stringify(v));
    B.hero = H = { level: c.level || 1, cls: c.cls, race: c.race, skills: c.skills || [], raceSkills: c.raceSkills || [], picks: c.picks || {},
      look: c.look || "", why: c.why || "", name: c.name || "" };
    if (c.custom) H.custom = c.custom;
    normCustom();
    B.step = "done";
    fixSkills(false);
    save(); render();
    adopt(v);
  }
  function adopt(v) {
    if (!v || v.cls !== "custom" || H.cls !== "custom" || !v.custom || R.checkCustom(v.custom, v.skills)) return;
    var c = H.custom, x = v.custom;
    ["cls", "race", "abil", "hp", "ac", "speed"].forEach(function (k) { c[k] = x[k]; });
    // Keep the DM's numbers until the player changes that part again (see cScores).
    c.dmSet = { abil: x.abil, hp: x.hp, ac: x.ac, speed: x.speed };
    c.saves = x.saves.slice(); H.skills = (v.skills || []).slice();
    c.attacks = x.attacks.map(function (a) { var m = /^(\d+d\d+)(?:\+(\d))?$/.exec(a.dmg) || [];
      return { name: a.name, hit: a.hit, die: m[1] || a.dmg, bonus: +(m[2] || 0), dmg: a.dmg }; });
    c.powers = (x.powers || []).map(function (p) { return { name: p.name, text: p.text }; });
    if (typeof v.name === "string") H.name = v.name;
    save(); render();
  }
  function start(r) {
    room = r;
    load();
    normCustom();
    if (B.step === "done" && !(H.cls && H.race && H.name && sheet())) B.step = "class";   // a broken save: start again
    fixSkills(false);
    render();
    room.once("heroes/" + room.uid).then(function (v) {
      // The DM moved or swapped a hero onto this device: edit that one, not the old
      // save. (A hero half-way through changes is left alone.)
      if (v && (B.step === "done" || !H.cls) && (v.name !== H.name || v.cls !== H.cls || v.race !== H.race)) { fromRoom(v); return; }
      // A finished hero arriving in a new room (the next town) joins it straight away.
      if (B.step === "done") { if (!v) publish(); else adopt(v); }
    });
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
