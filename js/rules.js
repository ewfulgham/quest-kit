/* =====================================================================
   RULES: turns a hero's choices into a full sheet (SRD 5.1 math).
   A hero is only the choices:
     { cls: "bard", race: "half-elf", level: 1,
       skills: ["Persuasion", ...],          // class skills the player picked
       raceSkills: [...],                    // race skill picks (Half-Elf)
       picks: { expertise: [...], lore: [...],     // later picks
                enemy: "beast", terrain: "forest" } } // Ranger choices (C.choose)
   Everything else (scores, HP, AC, bonuses, spell DC) is worked out
   here, so changing the race or level can never leave a stale number.
   The sheet has the same shape as Songbird's OP.Sheet.build().

   Text tokens filled in by fill():
     {prof} proficiency bonus      {half} half of it, rounded down
     {mod:dex} a score's bonus     {cast} spellcasting bonus
     {dc} spell save DC            {spellAtk} spell attack bonus
     {dc:wis} 8 + prof + that score's bonus (Ki, Breath Weapon)
     {hit:0} {dmg:0} the first attack's numbers
     {skill:Stealth} a skill's bonus
     {list:expertise} "Performance +7, Acrobatics +6"
     {sum:dex+level+3} add up scores' bonuses, the level, numbers
     {lvl:5} 5 x level             {level} {ac} {speed}
     {sneak} Sneak Attack dice     {breath} Breath Weapon damage
   Bonuses come out signed ("+3", "-1"), so text reads "1d4{cast}".

   Feature effects (on a power or a level-up change):
     "joat"            Jack of All Trades
     { skills: key }   learn the skills picked under picks[key]
     { expertise: key } double proficiency on picks[key]
     { speed: 10 }     faster
     { rangedHit: 2 }  better aim with ranged attacks
   A change with upd: true rewrites the power with the same srd name
   instead of adding a new one ("Sneak Attack gets bigger").
   ===================================================================== */
(function () {
  "use strict";

  var ABILS = ["str", "dex", "con", "int", "wis", "cha"];
  var SKILLS = {
    "Acrobatics": "dex", "Animal Handling": "wis", "Arcana": "int", "Athletics": "str",
    "Deception": "cha", "History": "int", "Insight": "wis", "Intimidation": "cha",
    "Investigation": "int", "Medicine": "wis", "Nature": "int", "Perception": "wis",
    "Performance": "cha", "Persuasion": "cha", "Religion": "int", "Sleight of Hand": "dex",
    "Stealth": "dex", "Survival": "wis"
  };
  // Tools a class knows, listed with the skills (Expertise can go on them).
  var TOOLS = { "Thieves' Tools": "dex" };
  // House rule: every hero is in the troupe, so everyone knows Performance.
  // (Takes the place of an SRD background, which has only Acolyte.)
  var TROUPE_SKILLS = ["Performance"];

  function mod(score) { return Math.floor((score - 10) / 2); }
  function profAt(level) { return 2 + Math.floor((level - 1) / 4); }
  function sign(n) { return (n < 0 ? "" : "+") + n; }
  function dieSize(d) { return +String(d).replace(/\D/g, ""); }   // "d8" -> 8
  function abOf(name) { return SKILLS.hasOwnProperty(name) ? SKILLS[name] : TOOLS.hasOwnProperty(name) ? TOOLS[name] : undefined; }
  // Heroes from the room may be junk: anything that should be a list and isn't counts as empty.
  function list(x) { return Array.isArray(x) ? x : []; }

  // Class starting scores + race bonus. Flexible +1s go to the class's
  // most important scores first (its prio list).
  function scores(C, R) {
    var out = {};
    ABILS.forEach(function (a) { out[a] = C.base[a] + ((R.bonus || {})[a] || 0); });
    if (R.flex) {
      C.prio.filter(function (a) { return R.flex.not.indexOf(a) < 0; })
        .slice(0, R.flex.n).forEach(function (a) { out[a] += 1; });
    }
    return out;
  }

  // Every feature in effect at this level: level 1 powers, then changes.
  function featuresUpTo(C, level) {
    var out = C.lv[1].powers.map(function (p) { return { ch: p, lv: 1 }; });
    for (var n = 2; n <= level; n++) {
      ((C.lv[n] || {}).changes || []).forEach(function (ch) { out.push({ ch: ch, lv: n }); });
    }
    return out;
  }

  // A pick, kept to n valid skills: the player's picks first, then the
  // class defaults, then any other valid skill. Valid means a skill the
  // hero knows (from "known", like Expertise) or doesn't know yet (from
  // "any", like new skills).
  // A one-of-a-list choice (C.choose[key]): the hero's pick if it's on the
  // list, else the class default. Unknown ids can't break a sheet.
  function chosen(C, hero, key) {
    var spec = C.choose && C.choose[key];
    if (!spec) return null;
    var v = (hero.picks || {})[key], def = null, hit = null;
    spec.opts.forEach(function (o) { if (o.id === v) hit = o; if (o.id === spec.def) def = o; });
    return hit || def;
  }

  function resolvePicks(spec, mine, known) {
    var ok = function (s) { return abOf(s) && (spec.from === "known") === (known.indexOf(s) >= 0); };
    var out = [];
    (mine || []).concat(spec.def, spec.from === "known" ? known : Object.keys(SKILLS)).forEach(function (s) {
      if (out.length < spec.n && ok(s) && out.indexOf(s) < 0) out.push(s);
    });
    return out;
  }

  /* ---- "Create your own" heroes ----
     { cls: "custom", race: "custom", skills: [...], name, look, why, at,
       custom: { cls: "Sky Pirate", race: "Cloud Fox",
                 abil: { str..cha }, rolls: [six 8+1d6 rolls], rerolled: false,
                 hp: level 1 HP (5 + 1d6 + CON bonus, rolled once),
                 ac, speed, saves: ["dex", "cha"],
                 attacks: [{ name, hit, dmg: "1d8+2" }], powers: [{ name, text }] } }
     The player rolls and types; LIMITS keep it to what a level 1-3 hero could
     have, and the DM approves it before it plays (approved/{uid}). The same
     limits are in database.rules.json. */
  var LIMITS = {
    rollBase: 8, rollDie: 6, bonuses: [2, 1],           // each score: 8 + 1d6, then +2 and +1
    abilMin: 8, abilMax: 17, abilTotal: 87,
    hpBase: 5, hpDie: 6, hpMax: 14,                       // level 1 HP: 5 + 1d6 + CON bonus
    acMin: 10, acMax: 18, speedMin: 20, speedMax: 40,
    hitMin: -2, hitMax: 5, dmg: /^[12]d(4|6|8|10|12)([+-][0-4])?$/,
    nameMax: 24, skillsMax: 4, attacksMax: 3, powersMax: 4, powerName: 30, powerText: 200
  };
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function int(x) { return typeof x === "number" && isFinite(x) && x % 1 === 0; }
  function text(x, max) { return typeof x === "string" && x.trim().length > 0 && x.length <= max; }
  // What's wrong with a custom hero, in words for the builder and the DM ("" = fine).
  function checkCustom(c, skills) {
    var L = LIMITS, total = 0;
    if (!c || typeof c !== "object") return "No hero yet.";
    if (!text(c.cls, L.nameMax)) return "Give your class a name (up to " + L.nameMax + " letters).";
    if (!text(c.race, L.nameMax)) return "Give your race a name (up to " + L.nameMax + " letters).";
    for (var i = 0; i < ABILS.length; i++) {
      var v = c.abil && c.abil[ABILS[i]];
      if (!int(v) || v < L.abilMin || v > L.abilMax) return "Each ability score is " + L.abilMin + " to " + L.abilMax + ".";
      total += v;
    }
    if (total > L.abilTotal) return "The six scores add up to more than " + L.abilTotal + ".";
    if (!int(c.hp) || c.hp < 1 || c.hp > L.hpMax) return "HP at level 1 is 1 to " + L.hpMax + ".";
    if (!int(c.ac) || c.ac < L.acMin || c.ac > L.acMax) return "AC is " + L.acMin + " to " + L.acMax + ".";
    if (!int(c.speed) || c.speed < L.speedMin || c.speed > L.speedMax || c.speed % 5) return "Speed is " + L.speedMin + " to " + L.speedMax + " feet, in 5s.";
    var sv = list(c.saves);
    if (sv.length !== 2 || sv[0] === sv[1] || ABILS.indexOf(sv[0]) < 0 || ABILS.indexOf(sv[1]) < 0) return "Pick two saving throws.";
    var sk = list(skills);
    if (sk.length > L.skillsMax || sk.some(function (x) { return !SKILLS.hasOwnProperty(x); })) return "Pick up to " + L.skillsMax + " skills.";
    var at = list(c.attacks);
    if (!at.length || at.length > L.attacksMax) return "Give your hero 1 to " + L.attacksMax + " attacks.";
    for (i = 0; i < at.length; i++) {
      var a = at[i] || {};
      if (!text(a.name, L.powerName)) return "Each attack needs a name.";
      if (!int(a.hit) || a.hit < L.hitMin || a.hit > L.hitMax) return "To hit is " + sign(L.hitMin) + " to " + sign(L.hitMax) + ".";
      if (typeof a.dmg !== "string" || !L.dmg.test(a.dmg)) return "Damage looks like 1d8 or 2d6+2 (dice up to d12, plus up to 4).";
    }
    var pw = list(c.powers);
    if (pw.length > L.powersMax) return "Up to " + L.powersMax + " powers.";
    for (i = 0; i < pw.length; i++) {
      if (!text((pw[i] || {}).name, L.powerName)) return "Each power needs a name.";
      if (!text((pw[i] || {}).text, L.powerText)) return "Say what each power does (up to " + L.powerText + " letters).";
    }
    return "";
  }
  // Can this hero play? Guided heroes always can. A custom hero needs the DM's
  // OK on this exact version: approved/{uid} = { at: hero.at, ok: true }.
  // { at, ok: false, note } means the DM sent it back.
  function ready(hero, appr) {
    if (!hero || hero.cls !== "custom") return true;
    return !!appr && appr.ok === true && appr.at === hero.at;
  }
  function buildCustom(hero, level) {
    var c = hero.custom;
    if (checkCustom(c, hero.skills)) return null;            // junk or over the limits
    var prof = profAt(level), M = {}, abil = {};
    ABILS.forEach(function (a) { abil[a] = c.abil[a]; M[a] = mod(c.abil[a]); });
    var known = [];
    TROUPE_SKILLS.concat(list(hero.skills)).forEach(function (s) { if (known.indexOf(s) < 0) known.push(s); });
    var skills = known.map(function (s, i) { return { s: s, b: M[SKILLS[s]] + prof, i: i }; })
      .sort(function (x, y) { return y.b - x.b || x.i - y.i; }).map(function (x) { return [x.s, x.b]; });
    var hp = c.hp + (level - 1) * Math.max(1, 4 + M.con);
    return {
      id: "custom", race_id: "custom", custom: true, level: level, nick: "Made from scratch", cls: c.cls, race: c.race,
      abil: abil, saves: c.saves.slice(), hitDie: "d8", prof: prof,
      hp: hp, ac: c.ac, acNote: "", speed: c.speed, init: M.dex,
      skills: skills,
      attacks: c.attacks.map(function (a) { return { name: a.name, hit: a.hit, dmg: a.dmg, note: "" }; }),
      magic: null,
      // Typed by a player. Sheets show power text as HTML (ours has <b>), so the text
      // is escaped here; the name is escaped where it's shown, like every power name.
      powers: list(c.powers).map(function (p) { return { fun: p.name, srd: "", text: esc(p.text) }; }),
      traits: [], gear: "", canDo: [], tips: []
    };
  }

  // level (optional): the party's level, set by the DM, used instead of
  // hero.level. Everyone levels up together (milestones).
  function build(hero, level) {
    var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    if (hero && hero.cls === "custom") return buildCustom(hero, Math.max(1, Math.min(3, (level === undefined ? hero.level : level) | 0 || 1)));
    if (!hero || !own(window.CLASSES, hero.cls) || !own(window.RACES, hero.race)) return null;   // e.g. "constructor"
    var C = window.CLASSES[hero.cls], R = window.RACES[hero.race];
    level = Math.max(1, Math.min(3, (level === undefined ? hero.level : level) | 0 || 1));
    var prof = profAt(level), half = Math.floor(prof / 2);
    var abil = scores(C, R), M = {};
    ABILS.forEach(function (a) { M[a] = mod(abil[a]); });
    var feats = featuresUpTo(C, level);
    function effects(fn) { feats.forEach(function (x) { if (x.ch.effect) fn(x.ch.effect); }); }

    // ---- skills ----
    var known = [], expert = {}, joat = false, picked = {}, speedUp = 0, rangedHit = 0;
    function know(name) { if (abOf(name) && known.indexOf(name) < 0) known.push(name); }
    function pick(key) { return (picked[key] = resolvePicks(C.picks[key], list((hero.picks || {})[key]), known)); }
    TROUPE_SKILLS.forEach(know);
    (R.skills || []).forEach(know);
    list(hero.skills).forEach(know);
    list(hero.raceSkills).forEach(know);       // Half-Elf's extra picks
    (C.tools || []).forEach(know);
    // New skills first, so Expertise can only go on skills the hero has.
    effects(function (e) {
      if (e === "joat") joat = true;
      if (e.skills) pick(e.skills).forEach(know);
      if (e.speed) speedUp += e.speed;
      if (e.rangedHit) rangedHit += e.rangedHit;
    });
    effects(function (e) { if (e.expertise) pick(e.expertise).forEach(function (s) { expert[s] = true; }); });
    function pickList(key) { return picked[key] || []; }
    function skillBonus(name) {
      var a = abOf(name), on = known.indexOf(name) >= 0;
      return M[a] + (on ? prof * (expert[name] ? 2 : 1) : (joat && SKILLS[name] ? half : 0));
    }
    var skills = known.map(function (s, i) { return { s: s, b: skillBonus(s), i: i }; })
      .sort(function (x, y) { return y.b - x.b || x.i - y.i; })
      .map(function (x) { return [x.s, x.b]; });

    // ---- HP, AC, speed, initiative ----
    var hd = dieSize(C.hitDie), per = R.hpPerLevel || 0;
    var hp = hd + M.con + per + (level - 1) * (hd / 2 + 1 + M.con + per);
    var A = C.armor, ac = A.base;
    (A.add || []).forEach(function (a) { ac += a === "dex" && A.dexMax != null ? Math.min(M.dex, A.dexMax) : M[a]; });
    var init = M.dex + (joat ? half : 0), speed = R.speed + speedUp;

    // ---- attacks ----
    var attacks = C.attacks.map(function (w) {
      var a = w.ab === "finesse" ? (M.dex > M.str ? "dex" : "str") : w.ab;
      var hit = M[a] + prof + (w.ranged ? rangedHit : 0), d = M[a] + (w.dmgBonus || 0);
      return { name: w.name, hit: hit, dmg: w.die + (d ? sign(d) : ""), note: w.note };
    });

    // ---- magic ----
    var casting = C.cast && level >= (C.castFrom || 1), cast = C.cast ? M[C.cast] : 0, magic = null;
    if (casting) magic = { dc: 8 + prof + cast, atk: prof + cast, slots: C.slots[level] || {}, note: C.magicNote || "" };

    var T = {
      prof: sign(prof), half: sign(half), cast: sign(cast), breath: "2d6", level: level, ac: ac, speed: speed,
      sneak: Math.ceil(level / 2) + "d6", dc: magic ? magic.dc : "", spellAtk: magic ? sign(magic.atk) : ""
    };
    function sum(expr) {
      return expr.split("+").reduce(function (t, p) {
        return t + (p === "level" ? level : p === "prof" ? prof : M[p] != null ? M[p] : +p);
      }, 0);
    }
    function fill(str) {
      return String(str || "").replace(/\{(\w+)(?::([^}]+))?\}/g, function (all, k, arg) {
        if (arg == null) return T[k] != null && T[k] !== "" ? T[k] : all;
        if (k === "mod") return sign(M[arg]);
        if (k === "dc") return 8 + prof + M[arg];
        if (k === "hit") return attacks[+arg] ? sign(attacks[+arg].hit) : all;
        if (k === "dmg") return attacks[+arg] ? attacks[+arg].dmg : all;
        if (k === "skill") return sign(skillBonus(arg));
        if (k === "list") return pickList(arg).map(function (s) { return s + " " + sign(skillBonus(s)); }).join(", ");
        if (k === "sum") return sign(sum(arg));
        if (k === "lvl") return +arg * level;
        if (k === "choose") { var o = chosen(C, hero, arg); return o ? o.word : all; }
        return all;
      });
    }
    function uses(p) {
      if (p.uses === "level") return level;
      return typeof p.uses === "string" ? Math.max(1, M[p.uses]) : (p.uses || 0);
    }

    var powers = [], tips = [];
    feats.forEach(function (x) {
      var ch = x.ch, o = ch.choose ? chosen(C, hero, ch.choose) : null;
      if (/^Spell slots/i.test(ch.fun)) return;            // shown by magic.slots
      if (o) ch = { fun: o.fun, srd: o.srd, kind: ch.kind, text: ch.text, uses: ch.uses, upd: ch.upd };
      var p = { fun: ch.fun, srd: ch.srd, kind: x.lv === 1 ? ch.kind || "" : "New at level " + x.lv, text: fill(ch.text), uses: uses(ch), lv: x.lv };
      var prev = ch.upd ? powers.filter(function (q) { return q.srd === ch.srd; })[0] : null;
      if (prev) { prev.fun = p.fun; prev.text = p.text; prev.uses = p.uses || prev.uses; prev.lv = x.lv; prev.kind = "Better at level " + x.lv; return; }
      powers.push(p);
    });
    for (var n = 2; n <= level; n++) if (C.lv[n] && C.lv[n].tip) tips.push(C.lv[n].tip);
    if (magic) magic.note = fill(magic.note);

    var L1 = C.lv[1];
    var traits = R.traits.concat(L1.traits || []).map(function (t) { return [t[0], fill(t[1])]; });

    var choices = {};
    Object.keys(C.choose || {}).forEach(function (k) { choices[k] = chosen(C, hero, k).id; });

    return {
      id: hero.cls, race_id: hero.race, choices: choices, level: level, nick: C.nick, cls: C.cls, race: R.name,
      abil: abil, saves: C.saves, hitDie: C.hitDie, prof: prof,
      hp: hp, ac: ac, acNote: A.name, speed: speed, init: init,
      skills: skills, attacks: attacks, magic: magic, powers: powers,
      traits: traits, gear: L1.gear || "", canDo: (L1.canDo || []).map(fill), tips: tips
    };
  }

  window.OP = window.OP || {};
  OP.Rules = { build: build, LIMITS: LIMITS, checkCustom: checkCustom, ready: ready, SKILLS: SKILLS, TOOLS: TOOLS, ABILS: ABILS, TROUPE_SKILLS: TROUPE_SKILLS, mod: mod, profAt: profAt, sign: sign, scores: scores };
})();
