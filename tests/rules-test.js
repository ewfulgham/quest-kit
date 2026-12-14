/* =====================================================================
   A test for js/rules.js (the character math).
   1. Builds each class with its Songbird race and skills and checks the
      numbers match Songbird's hand-worked sheets (the "expected" list).
   2. Builds every class x every race x levels 1-3 and looks for
      unfilled {tokens}, NaN, undefined, and impossible numbers.
   3. A few race spot checks worked out by hand.

   To run: open tests/rules-test.html through a local server. The page
   shows the result. A healthy run ends with "errCount": 0.
   ===================================================================== */
window.rulesTest = function () {
  "use strict";
  var errs = [], checks = 0, R = OP.Rules;
  function eq(what, got, want) {
    checks++;
    var g = JSON.stringify(got), w = JSON.stringify(want);
    if (g !== w) errs.push(what + ": got " + g + ", want " + w);
  }
  function has(what, text, part) {
    checks++;
    if (String(text).indexOf(part) < 0) errs.push(what + ": missing \"" + part + "\" in " + String(text).slice(0, 120));
  }
  function power(s, srd) { return s.powers.filter(function (p) { return p.srd === srd; })[0] || { text: "", uses: -1 }; }
  function skillMap(s) { var o = {}; s.skills.forEach(function (x) { o[x[0]] = x[1]; }); return o; }

  // ---- 1. Songbird's numbers (copied from songbird-main/data/characters.js) ----
  var expected = [
    {
      hero: { cls: "bard", race: "half-elf", skills: ["Performance", "Persuasion", "Deception", "Acrobatics", "Sleight of Hand", "Perception", "Insight"] },
      abil: { str: 8, dex: 15, con: 14, int: 10, wis: 12, cha: 17 },
      lv: {
        1: { hp: 10, ac: 13, init: 2, speed: 30, dc: 13, atk: 5, slots: { 1: 2 },
             skills: { "Performance": 5, "Persuasion": 5, "Deception": 5, "Acrobatics": 4, "Sleight of Hand": 4, "Perception": 3, "Insight": 3 },
             attacks: [["Dancer's Rapier", 4, "1d8+2"], ["Throwing Dagger", 4, "1d4+2"]],
             uses: { "Bardic Inspiration": 3 }, text: { "Healing Word, 1st level": "1d4+3" } },
        2: { hp: 17, slots: { 1: 3 }, text: { "Jack of All Trades": "+1" } },
        3: { hp: 24, slots: { 1: 4, 2: 2 },
             skills: { "Performance": 7, "Acrobatics": 6, "Stealth": 4, "Investigation": 2, "History": 2 },
             text: { "Expertise": "Performance +7, Acrobatics +6", "Bonus Proficiencies": "Stealth +4, Investigation +2, History +2" } }
      }
    },
    {
      hero: { cls: "monk", race: "human", skills: ["Acrobatics", "Stealth", "Perception", "Performance"] },
      abil: { str: 11, dex: 16, con: 14, int: 9, wis: 15, cha: 13 },
      lv: {
        1: { hp: 10, ac: 15, init: 3, speed: 30, noMagic: true,
             skills: { "Acrobatics": 5, "Stealth": 5, "Perception": 4, "Performance": 3 },
             attacks: [["Twirl Staff", 5, "1d6+3"], ["Dance Kick", 5, "1d4+3"], ["Throwing Darts (10)", 5, "1d4+3"]],
             text: { "Unarmored Defense": "AC is <b>15</b>" } },
        2: { hp: 17, speed: 40, uses: { "Ki": 2 } },
        3: { hp: 24, uses: { "Ki": 3 }, text: { "Open Hand Technique, Way of the Open Hand": "DC 12", "Deflect Missiles": "1d10+6" } }
      }
    },
    {
      hero: { cls: "fighter", race: "human", skills: ["Athletics", "History", "Insight", "Perception"] },
      abil: { str: 16, dex: 14, con: 15, int: 13, wis: 11, cha: 9 },
      lv: {
        1: { hp: 12, ac: 18, init: 2, speed: 30, noMagic: true,
             skills: { "Athletics": 5, "History": 3, "Insight": 2, "Perception": 2 },
             attacks: [["Longsword", 5, "1d8+5"], ["Javelin (3)", 5, "1d6+3"]],
             uses: { "Second Wind": 1 }, text: { "Second Wind": "1d10+1" } },
        2: { hp: 20, uses: { "Action Surge": 1 }, text: { "Second Wind": "1d10+2" } },
        3: { hp: 28, text: { "Second Wind": "1d10+3" } }
      }
    },
    {
      hero: { cls: "ranger", race: "elf", skills: ["Stealth", "Survival", "Athletics", "Investigation", "Nature"] },
      abil: { str: 12, dex: 17, con: 13, int: 11, wis: 14, cha: 8 },
      lv: {
        1: { hp: 11, ac: 14, init: 3, speed: 30, noMagic: true,
             skills: { "Stealth": 5, "Perception": 4, "Survival": 4, "Athletics": 3, "Investigation": 2, "Nature": 2 },
             attacks: [["Longbow", 5, "1d8+3"], ["Shortsword", 5, "1d6+3"]] },
        2: { hp: 18, dc: 12, atk: 4, slots: { 1: 2 }, attacks: [["Longbow", 7, "1d8+3"]],
             text: { "Cure Wounds, 1st level": "1d8+2", "Fighting Style: Archery": "now +7" } },
        3: { hp: 25, slots: { 1: 3 } }
      }
    },
    {
      // Songbird listed "Lockpicking (tools)"; here it's Thieves' Tools.
      hero: { cls: "rogue", race: "halfling", skills: ["Stealth", "Deception", "Sleight of Hand", "Persuasion", "Perception", "Investigation"] },
      abil: { str: 8, dex: 17, con: 13, int: 10, wis: 12, cha: 15 },
      lv: {
        1: { hp: 9, ac: 14, init: 3, speed: 25, noMagic: true,
             skills: { "Stealth": 7, "Deception": 6, "Sleight of Hand": 5, "Thieves' Tools": 5, "Persuasion": 4, "Perception": 3, "Investigation": 2 },
             attacks: [["Shortsword", 5, "1d6+3"], ["Shortbow", 5, "1d6+3"], ["Throwing Dagger (2)", 5, "1d4+3"]],
             text: { "Sneak Attack": "+1d6" } },
        2: { hp: 15 },
        3: { hp: 21, text: { "Sneak Attack": "+2d6" } }
      }
    },
    {
      hero: { cls: "cleric", race: "dwarf", skills: ["Medicine", "Insight", "Perception", "Persuasion"] },
      abil: { str: 13, dex: 10, con: 16, int: 8, wis: 16, cha: 12 },
      lv: {
        1: { hp: 12, ac: 18, init: 0, speed: 25, dc: 13, atk: 5, slots: { 1: 2 },
             skills: { "Medicine": 5, "Insight": 5, "Perception": 5, "Persuasion": 3 },
             attacks: [["Warhammer", 3, "1d8+1"], ["Light Crossbow", 2, "1d8"]],
             text: { "Cure Wounds, 1st level (always ready)": "1d8+6", "Healing Word, 1st level": "1d4+6", "Guiding Bolt, 1st level": "(+5)" } },
        2: { hp: 21, slots: { 1: 3 }, text: { "Channel Divinity: Preserve Life": "10 HP" } },
        // Songbird kept 10 HP at level 3; the SRD says 5 x cleric level = 15.
        3: { hp: 30, slots: { 1: 4, 2: 2 }, text: { "Channel Divinity: Preserve Life": "15 HP", "Spiritual Weapon, 2nd level (always ready)": "(+5, <b>1d8+3</b>)" } }
      }
    }
  ];
  expected.forEach(function (E) {
    [1, 2, 3].forEach(function (level) {
      var X = E.lv[level], s = R.build({ cls: E.hero.cls, race: E.hero.race, level: level, skills: E.hero.skills });
      var tag = E.hero.cls + " L" + level;
      if (!s) { errs.push(tag + ": build returned null"); return; }
      if (level === 1) eq(tag + " abil", s.abil, E.abil);
      eq(tag + " hp", s.hp, X.hp);
      if (X.ac != null) eq(tag + " ac", s.ac, X.ac);
      if (X.init != null) eq(tag + " init", s.init, X.init);
      if (X.speed != null) eq(tag + " speed", s.speed, X.speed);
      if (X.noMagic) eq(tag + " no magic yet", s.magic, null);
      if (X.dc != null) { eq(tag + " dc", s.magic.dc, X.dc); eq(tag + " spell atk", s.magic.atk, X.atk); }
      if (X.slots) eq(tag + " slots", s.magic.slots, X.slots);
      var sm = skillMap(s);
      Object.keys(X.skills || {}).forEach(function (k) { eq(tag + " skill " + k, sm[k], X.skills[k]); });
      (X.attacks || []).forEach(function (a, i) { eq(tag + " attack " + i, [s.attacks[i].name, s.attacks[i].hit, s.attacks[i].dmg], a); });
      Object.keys(X.uses || {}).forEach(function (k) { eq(tag + " uses " + k, power(s, k).uses, X.uses[k]); });
      Object.keys(X.text || {}).forEach(function (k) { has(tag + " text " + k, power(s, k).text, X.text[k]); });
    });
  });

  // ---- 2. every class x race x level ----
  var combos = 0;
  Object.keys(CLASSES).forEach(function (c) {
    Object.keys(RACES).forEach(function (r) {
      [1, 2, 3].forEach(function (level) {
        var tag = c + "/" + r + " L" + level, s = R.build({ cls: c, race: r, level: level, skills: CLASSES[c].skillPick.def });
        combos++;
        if (!s) { errs.push(tag + ": build returned null"); return; }
        var all = JSON.stringify(s);
        checks++;
        if (/\{\w+(:[^}]*)?\}/.test(all)) errs.push(tag + ": unfilled token " + all.match(/\{\w+(:[^}]*)?\}/)[0]);
        if (/NaN|undefined|null,"(hp|ac)/.test(all)) errs.push(tag + ": bad value in " + all.match(/.{40}(NaN|undefined).{0,20}/)[0]);
        [s.hp, s.ac, s.init, s.speed].forEach(function (n) { checks++; if (n !== Math.floor(n)) errs.push(tag + ": not a whole number " + n); });
        checks++;
        if (s.hp < 6 || s.ac < 10 || s.ac > 20) errs.push(tag + ": odd hp/ac " + s.hp + "/" + s.ac);
        checks++;
        R.ABILS.forEach(function (a) { if (s.abil[a] < 3 || s.abil[a] > 18) errs.push(tag + ": odd " + a + " " + s.abil[a]); });
        has(tag + " troupe skill", JSON.stringify(s.skills), "Performance");
      });
    });
  });

  // ---- 3. race spot checks (worked out by hand) ----
  var b = function (race, level) { return R.build({ cls: "bard", race: race, level: level || 1, skills: [] }); };
  // Halfling: dex 14+2=16 (+3), cha 15+1=16 (+3).
  eq("halfling rapier", [b("halfling").attacks[0].hit, b("halfling").attacks[0].dmg], [5, "1d8+3"]);
  eq("halfling ac", b("halfling").ac, 14);
  eq("halfling speed", b("halfling").speed, 25);
  // Hill Dwarf: con 13+2=15 (+2), +1 HP per level. L3: 8+2+1 + 2*(5+2+1) = 27.
  eq("dwarf hp L3", b("dwarf", 3).hp, 27);
  // Human: every score +1. con 14 (+2), cha 16 (+3).
  eq("human abil", b("human").abil, { str: 9, dex: 15, con: 14, int: 11, wis: 13, cha: 16 });
  // Half-Orc knows Intimidation: cha 15 (+2) + prof 2 = 4.
  eq("half-orc intimidation", skillMap(b("half-orc"))["Intimidation"], 4);
  // Elf knows Perception: wis 12 (+1) + 2 = 3.
  eq("elf perception", skillMap(b("elf"))["Perception"], 3);
  // Jack of All Trades adds +1 to initiative at level 2 (dex +2 -> +3).
  eq("joat init L2", b("half-elf", 2).init, 3);
  // Dragonborn Breath Weapon DC: 8 + 2 + con 13 (+1) = 11.
  has("dragonborn breath dc", JSON.stringify(b("dragonborn").traits), "DC 11");

  // Expertise only goes on known skills. Tiefling bard who picked only
  // Persuasion: default Acrobatics isn't known, so Persuasion is next.
  // cha 15+2=17 (+3) + prof 2 x 2 = 7.
  var t3 = R.build({ cls: "bard", race: "tiefling", level: 3, skills: ["Persuasion"] });
  eq("expertise fallback", skillMap(t3)["Persuasion"], 7);
  has("expertise text", power(t3, "Expertise").text, "Performance +7, Persuasion +7");
  // New skills skip ones already known, and nonsense picks are ignored.
  var t4 = R.build({ cls: "bard", race: "human", level: 3, skills: ["Stealth"], picks: { lore: ["Flying", "Arcana"] } });
  has("lore picks", power(t4, "Bonus Proficiencies").text, "Arcana +2, Investigation +2, History +2");

  // A level-up that improves a power rewrites it, not a second copy.
  var r3 = R.build({ cls: "rogue", race: "human", level: 3 });
  eq("one Sneak Attack", r3.powers.filter(function (p) { return p.srd === "Sneak Attack"; }).length, 1);
  eq("one Ki", R.build({ cls: "monk", race: "human", level: 3 }).powers.filter(function (p) { return p.srd === "Ki"; }).length, 1);
  // Rogue Expertise on a skill the player didn't pick falls back to a known one.
  // The party level (second argument) wins over hero.level, and is kept to 1-3.
  eq("party level", R.build({ cls: "fighter", race: "human", level: 1 }, 3).level, 3);
  eq("party level hp", R.build({ cls: "fighter", race: "human", level: 1 }, 2).hp, R.build({ cls: "fighter", race: "human", level: 2 }).hp);
  eq("party level too high", R.build({ cls: "fighter", race: "human" }, 9).level, 3);
  eq("party level junk", R.build({ cls: "fighter", race: "human", level: 2 }, "x").level, 1);
  eq("no party level", R.build({ cls: "fighter", race: "human", level: 2 }).level, 2);
  eq("rogue expertise fallback", skillMap(R.build({ cls: "rogue", race: "human", skills: ["Perception"] }))["Perception"], 5);

  // Junk from the room must not crash anything.
  [null, {}, { cls: "constructor", race: "elf" }, { cls: "bard", race: "__proto__" },
   { cls: "bard", race: "elf", skills: "Stealth", raceSkills: 5, picks: { expertise: "x" } },
   { cls: "rogue", race: "elf", skills: ["toString", "constructor"], picks: "nope", level: "high" }].forEach(function (h, i) {
    checks++;
    try { R.build(h); } catch (e) { errs.push("junk hero " + i + " crashed: " + e.message); }
  });
  eq("junk class gives no sheet", R.build({ cls: "constructor", race: "elf" }), null);
  eq("junk skills ignored", skillMap(R.build({ cls: "bard", race: "elf", skills: ["toString"] }))["toString"], undefined);

  return { checks: checks, combos: combos, errCount: errs.length, errors: errs.slice(0, 40) };
};
