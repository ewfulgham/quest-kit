/* =====================================================================
   RACES (SRD 5.1 only, one subrace each where the SRD has subraces).
   bonus: added to the class's starting scores.
   flex:  extra +1s the app places using the class's priority list
          (Half-Elf: +1 to two scores other than Charisma).
   skills: skills every hero of this race knows.
   skillPicks: extra skills the player chooses (Half-Elf).
   hpPerLevel: extra HP each level (Hill Dwarf).
   Trait text can use the tokens js/rules.js fills in ({prof}, {dc:con}...).
   ===================================================================== */
window.RACES = {
  human: {
    name: "Human", speed: 30,
    pitch: "Good at a little of everything. Every score goes up by 1.",
    bonus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    traits: []
  },
  "half-elf": {
    name: "Half-Elf", speed: 30,
    pitch: "Charming, with a bit of elf magic. Learns two extra skills.",
    bonus: { cha: 2 }, flex: { n: 2, not: ["cha"] }, skillPicks: 2,
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Fey Ancestry", "Hard to charm, and magic can't put you to sleep."]
    ]
  },
  elf: {
    name: "Elf (High Elf)", speed: 30,
    pitch: "Graceful, sharp-eyed, and a little bit magic.",
    bonus: { dex: 2, int: 1 }, skills: ["Perception"],
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Keen Senses", "You know the Perception skill."],
      ["Fey Ancestry", "Hard to charm, and magic can't put you to sleep."],
      ["Trance", "Instead of sleeping, you meditate for 4 hours."],
      ["Elf Magic", "You know one wizard cantrip (a small free spell). Ask your DM which."]
    ]
  },
  dwarf: {
    name: "Dwarf (Hill Dwarf)", speed: 25,
    pitch: "Tough as a mountain, with extra HP every level.",
    bonus: { con: 2, wis: 1 }, hpPerLevel: 1,
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Dwarven Resilience", "Poison barely bothers you: advantage on saves against it, and you take half damage from it."],
      ["Stonecunning", "You know a lot about stonework (double bonus on History checks about it)."],
      ["Dwarven Toughness", "+1 HP every level (already added)."],
      ["Steady Feet", "Heavy armor doesn't slow you down."]
    ]
  },
  halfling: {
    name: "Halfling (Lightfoot)", speed: 25,
    pitch: "Small, lucky, and very hard to catch.",
    bonus: { dex: 2, cha: 1 },
    traits: [
      ["Lucky", "Roll a 1 on a d20 attack, check, or save? Roll it again and use the new roll."],
      ["Brave", "Advantage on saves against being frightened."],
      ["Nimble", "You can move through the space of anyone bigger than you."],
      ["Naturally Stealthy", "You can hide behind someone bigger than you."]
    ]
  },
  gnome: {
    name: "Gnome (Rock Gnome)", speed: 25,
    pitch: "Small, clever, and always tinkering with gadgets.",
    bonus: { int: 2, con: 1 },
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Gnome Cunning", "Advantage on INT, WIS, and CHA saves against magic."],
      ["Tinker's Lore", "Double bonus on History checks about magic items and gadgets."],
      ["Tinker", "With tools and an hour, you can build a tiny wind-up toy, fire starter, or music box."]
    ]
  },
  dragonborn: {
    name: "Dragonborn", speed: 30,
    pitch: "Part dragon. Breathe fire (or lightning, or frost) once per rest.",
    bonus: { str: 2, cha: 1 },
    traits: [
      ["Breath Weapon", "Once per rest, breathe on enemies in front of you. They roll a save against <b>DC {dc:con}</b>; if they fail they take <b>{breath}</b> damage (half if they pass). Pick your dragon color with your DM."],
      ["Damage Resistance", "You take half damage from your dragon color's element."]
    ]
  },
  "half-orc": {
    name: "Half-Orc", speed: 30,
    pitch: "Strong and scary. Once a day you refuse to fall down.",
    bonus: { str: 2, con: 1 }, skills: ["Intimidation"],
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Menacing", "You know the Intimidation skill."],
      ["Relentless Endurance", "Once per day, when you'd drop to 0 HP, you drop to 1 HP instead."],
      ["Savage Attacks", "When you roll a critical hit with a weapon, roll one of its damage dice one extra time."]
    ]
  },
  tiefling: {
    name: "Tiefling", speed: 30,
    pitch: "Horns, a tail, and a spark of fire magic.",
    bonus: { cha: 2, int: 1 },
    traits: [
      ["Darkvision", "See in the dark up to 60 ft (in shades of gray)."],
      ["Hellish Resistance", "You take half damage from fire."],
      ["Infernal Legacy", "You know the Thaumaturgy cantrip: make your voice boom, flames flicker, or the ground tremble. From level 3, once per day you can also cast Hellish Rebuke (flames burst over someone who just hurt you)."]
    ]
  }
};
