/* =====================================================================
   CLASSES (SRD 5.1), adapted from Songbird's pre-made heroes.
   Numbers are NOT written here: js/rules.js works them out from the
   race and level and fills the {tokens} in the text (see rules.js).

   base:  starting scores before the race bonus (the standard array
          15, 14, 13, 12, 10, 8, placed for this class).
   prio:  most important scores first; flexible race +1s go here.
   skillPick: how many class skills the player picks, and from where.
   picks: choices made at later levels, with defaults.
   choose: one-of-a-list choices made in the builder (the Ranger's enemy
          and home ground). The hero stores the option's id in
          picks[key]; a power with choose: key takes that option's fun
          and srd, and {choose:key} in text gives the option's word.
   attacks[].ab: "str", "dex" or "finesse" (whichever is higher).
   armor: AC = base + the scores in add (dexMax caps Dexterity).
   slots: spell slots per day by level, { spell level: count }.
   effect on a change: "joat" (Jack of All Trades), { skills: pickKey },
          { expertise: pickKey }.
   uses: a number, or a score ("cha") meaning its bonus, at least 1.
   ===================================================================== */
window.CLASSES = {
  /* ------------------------------------------------------------------ */
  bard: {
    nick: "The Spellbound Dancer", cls: "Bard", forWho: "dancer", difficulty: "Tricky (lots of magic)",
    pitch: "Your dancing is MAGIC. When you dance, enemies stumble, friends feel brave, and wounds close up.",
    names: ["Juniper Vale", "Rosie Quickstep", "Celeste Starling"],
    look: "A sparkly stage costume, silver castanets, and dancing shoes that click like rain.",
    why: ["You joined the troupe after dancing on a market table", "You want to dance on every stage in the world", "The troupe took you in when you had nowhere to go"],
    base: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    prio: ["cha", "dex", "con", "wis", "int", "str"],
    saves: ["dex", "cha"], hitDie: "d8", cast: "cha",
    skillPick: { n: 3, from: "any", def: ["Persuasion", "Deception", "Acrobatics"] },
    picks: {
      expertise: { n: 2, from: "known", def: ["Performance", "Acrobatics"] },
      lore: { n: 3, from: "any", def: ["Stealth", "Investigation", "History"] }
    },
    armor: { name: "costume armor", base: 11, add: ["dex"] },
    attacks: [
      { name: "Dancer's Rapier", die: "1d8", ab: "finesse", note: "slashing twirls, up close" },
      { name: "Throwing Dagger", die: "1d4", ab: "finesse", note: "thrown 20/60 ft" }
    ],
    slots: { 1: { 1: 2 }, 2: { 1: 3 }, 3: { 1: 4, 2: 2 } },
    magicNote: "Spell save DC {dc} = the number an enemy must roll to resist your magic.",
    lv: {
      1: {
        canDo: [
          "Dance-fight with your <b>rapier</b> ({hit:0} to hit, {dmg:0} damage).",
          "<b>Dazzling Taunt</b> an enemy from far away. Free, every turn!",
          "Give a friend an <b>Encore!</b> die (bonus action, a few times a day).",
          "Heal a friend from across the room with <b>Encore Heal</b>.",
          "Make an enemy fall over laughing with <b>Tickle Tango</b>.",
          "Talk, charm, and perform your way out of trouble."
        ],
        powers: [
          { fun: "Encore!", srd: "Bardic Inspiration", kind: "Bonus action", uses: "cha", text: "Strike a pose and point at a friend within 60 ft. They get a <b>d6</b> to add to ONE attack, check, or save in the next 10 minutes." },
          { fun: "Dazzling Taunt", srd: "Vicious Mockery, cantrip", kind: "Action · free", text: "An enemy within 60 ft that can hear you rolls a WIS save against <b>DC {dc}</b>. If it fails: <b>1d4</b> damage AND disadvantage on its next attack." },
          { fun: "Glow Dancers", srd: "Dancing Lights, cantrip", kind: "Action · free", text: "Up to 4 floating lights that dance wherever you want (60 ft) for 1 minute. Concentration." },
          { fun: "Encore Heal", srd: "Healing Word, 1st level", kind: "Bonus action · slot", text: "A friend you can see within 60 ft heals <b>1d4{cast}</b> HP." },
          { fun: "Tickle Tango", srd: "Hideous Laughter, 1st level", kind: "Action · slot", text: "An enemy within 30 ft rolls a WIS save or falls down laughing and can't do anything. It tries again at the end of each of its turns and whenever it gets hurt. Concentration, up to 1 minute." },
          { fun: "Charming Curtsy", srd: "Charm Person, 1st level", kind: "Action · slot", text: "A person within 30 ft rolls a WIS save (easier if you're fighting them) or treats you like a friend for 1 hour. They know afterward!" },
          { fun: "Quick Change", srd: "Disguise Self, 1st level", kind: "Action · slot", text: "Look like a different person (face, hair, clothes) for 1 hour." }
        ],
        traits: [["Concentration", "Only one Concentration spell at a time. If you get hurt, roll a CON save (DC 10) to keep it going."]],
        gear: "Costume armor, rapier, dagger, silver castanets (your magic instrument), ribbons, 1 Potion of Healing (heals 2d4+2), backpack, 10 coins"
      },
      2: {
        changes: [
          { fun: "Natural Talent", srd: "Jack of All Trades", effect: "joat", text: "Add <b>{half}</b> to any ability check that isn't one of your skills (like Athletics or Stealth), and to initiative." },
          { fun: "Lullaby", srd: "Song of Rest", text: "During a short rest, if you dance or sing, every friend who heals by rolling Hit Dice heals an extra <b>1d6</b>." },
          { fun: "Spell slots: 3", srd: "", text: "You can now cast 3 slot spells per day (was 2)." },
          { fun: "NEW SPELL: Lullaby Waltz", srd: "Sleep, 1st level", text: "Roll <b>5d8</b>. Creatures within 20 ft of a spot you pick (up to 90 ft away) fall asleep, weakest first, until you run out of points. They sleep for 1 minute, or until hurt or shaken awake." }
        ],
        tip: "Lullaby Waltz is amazing against a whole gang of troublemakers!"
      },
      3: {
        changes: [
          { fun: "Heckle", srd: "Cutting Words, College of Lore", text: "When an enemy within 60 ft makes an attack, check, or damage roll, use your <b>reaction</b> and one Encore! die: roll it and SUBTRACT it from their roll. (Decide after they roll, before the DM says if it hits.)" },
          { fun: "Star Skills", srd: "Expertise", effect: { expertise: "expertise" }, text: "Your two best skills get even better: <b>{list:expertise}</b>." },
          { fun: "Bonus Skills", srd: "Bonus Proficiencies", effect: { skills: "lore" }, text: "You learned three new skills: <b>{list:lore}</b>." },
          { fun: "Spell slots: 4 + 2", srd: "", text: "4 first-level slots AND 2 second-level slots per day." },
          { fun: "NEW SPELL: Vanishing Pirouette", srd: "Invisibility, 2nd level", text: "Touch yourself or a friend: <b>invisible</b> for up to 1 hour, until they attack or cast a spell. Concentration. Uses a 2nd-level slot." }
        ],
        tip: "Spin, vanish, reappear behind the villain. Dramatic!"
      }
    }
  },
  /* ------------------------------------------------------------------ */
  monk: {
    nick: "The Whirlwind Dancer", cls: "Monk", forWho: "dancer", difficulty: "Easy (fast and simple)",
    pitch: "Your dancing is a FIGHTING STYLE. Spins become kicks, leaps become dodges, and nobody can pin you down.",
    names: ["Mira Swift", "Tessa Quickstep", "Lark Delaney"],
    look: "A flowing practice outfit, soft dance slippers, hair tied up, always moving to a beat only you can hear.",
    why: ["You trained at a secret dance-fighting school", "The troupe's old acrobat taught you everything", "You want to prove dancers are the toughest people alive"],
    base: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
    prio: ["dex", "wis", "con", "str", "cha", "int"],
    saves: ["str", "dex"], hitDie: "d8",
    skillPick: { n: 2, from: ["Acrobatics", "Athletics", "History", "Insight", "Religion", "Stealth"], def: ["Acrobatics", "Stealth"] },
    picks: {},
    armor: { name: "Dance Guard (no armor)", base: 10, add: ["dex", "wis"] },
    attacks: [
      { name: "Twirl Staff", die: "1d6", ab: "finesse", note: "up close" },
      { name: "Dance Kick", die: "1d4", ab: "finesse", note: "up close" },
      { name: "Throwing Darts (10)", die: "1d4", ab: "finesse", ranged: true, note: "thrown 20/60 ft" }
    ],
    lv: {
      1: {
        canDo: [
          "Attack with your <b>Twirl Staff</b> ({hit:0} to hit, {dmg:0})...",
          "...then do a FREE bonus <b>Dance Kick</b> ({hit:1}, {dmg:1}). Two hits every turn!",
          "Throw <b>darts</b> at far-away enemies.",
          "Leap, flip, and balance anywhere (Acrobatics {skill:Acrobatics}).",
          "Sneak (Stealth {skill:Stealth}) and spot danger (Perception {skill:Perception})."
        ],
        powers: [
          { fun: "Combo", srd: "Martial Arts", kind: "Bonus action", text: "When you attack with your staff or a kick on your turn, you get one extra <b>Dance Kick</b> as a bonus action." },
          { fun: "Dance Guard", srd: "Unarmored Defense", kind: "Always on", text: "With no armor, your AC is <b>{ac}</b> (10 + Dexterity + Wisdom). You're too quick to hit!" }
        ],
        traits: [],
        gear: "Twirl Staff, 10 darts, practice outfit, dance slippers, a long silk ribbon, 1 Potion of Healing (heals 2d4+2), backpack, 5 coins"
      },
      2: {
        changes: [
          { fun: "Fast Feet", srd: "Unarmored Movement", effect: { speed: 10 }, text: "Your speed is now <b>{speed} ft</b> (10 ft faster)." },
          { fun: "Rhythm Points", srd: "Ki", uses: "level", text: "You have <b>{level} Rhythm Points</b>. They refill after a short or long rest. Spend 1 to do ONE of the moves below as a bonus action. Save DC for your moves: <b>{dc:wis}</b>." },
          { fun: "Whirlwind Combo", srd: "Flurry of Blows (1 point)", text: "After you attack, make <b>TWO</b> Dance Kicks instead of one." },
          { fun: "Dodge Dance", srd: "Patient Defense (1 point)", text: "Dodge as a bonus action: enemies have disadvantage to hit you until your next turn." },
          { fun: "Leap Step", srd: "Step of the Wind (1 point)", text: "Dash or Disengage as a bonus action, and your jumps go twice as far." }
        ],
        tip: "Whirlwind Combo = 3 attacks in one turn!"
      },
      3: {
        changes: [
          { fun: "Rhythm Points", srd: "Ki", upd: true, uses: "level", text: "You have <b>{level} Rhythm Points</b>. They refill after a short or long rest. Spend 1 to do ONE of the moves below as a bonus action. Save DC for your moves: <b>{dc:wis}</b>." },
          { fun: "Spin & Sweep", srd: "Open Hand Technique, Way of the Open Hand", text: "When you hit with a Whirlwind Combo kick, pick one: the enemy makes a DEX save (DC {dc:wis}) or <b>falls down</b>; OR a STR save (DC {dc:wis}) or gets <b>pushed 15 ft</b>; OR it can't use reactions until your next turn." },
          { fun: "Catch!", srd: "Deflect Missiles", text: "When an arrow, bolt, or thrown weapon hits you, use your <b>reaction</b>: reduce the damage by <b>1d10{sum:dex+level}</b>. If that makes it 0, you CATCH it! Spend 1 Rhythm Point to throw it right back ({hit:0} to hit)." }
        ],
        tip: "Sweep the villain's legs, then catch their dagger out of the air."
      }
    }
  },
  /* ------------------------------------------------------------------ */
  fighter: {
    nick: "The Soldier", cls: "Fighter", forWho: "maker", difficulty: "Easy (tough and simple)",
    pitch: "Shield up, sword ready. You stand between your friends and danger, and you're very hard to knock down.",
    names: ["Max Hale", "Theo Brandt", "Sam Archer"],
    look: "A padded jacket over chain mail, a battered shield painted with the troupe's crest, boots that have marched a thousand miles.",
    why: ["You used to guard a castle, and now you guard the troupe", "You joined to see the world, and the stage fights are a bonus", "Your grandparent was a hero, and you want to be one too"],
    base: { str: 15, dex: 13, con: 14, int: 12, wis: 10, cha: 8 },
    prio: ["str", "con", "dex", "wis", "int", "cha"],
    saves: ["str", "con"], hitDie: "d10",
    skillPick: { n: 2, from: ["Acrobatics", "Animal Handling", "Athletics", "History", "Insight", "Intimidation", "Perception", "Survival"], def: ["Athletics", "Perception"] },
    picks: {},
    armor: { name: "chain mail + shield", base: 18, add: [] },
    attacks: [
      { name: "Longsword", die: "1d8", ab: "str", dmgBonus: 2, note: "up close (+2 from Sword Master)" },
      { name: "Javelin (3)", die: "1d6", ab: "str", note: "thrown 30/120 ft" }
    ],
    lv: {
      1: {
        canDo: [
          "Swing your <b>longsword</b> ({hit:0} to hit, {dmg:0} damage!).",
          "Throw <b>javelins</b> at enemies far away.",
          "Stand in front of your friends. With AC {ac}, you're hard to hit.",
          "Heal yourself with <b>Grit</b> when things get rough.",
          "Climb, jump, lift, and shove (Athletics {skill:Athletics})."
        ],
        powers: [
          { fun: "Sword Master", srd: "Fighting Style: Dueling", kind: "Always on", text: "+2 damage when you fight with a sword in one hand. (Already added to your longsword.)" },
          { fun: "Grit", srd: "Second Wind", kind: "Bonus action", uses: 1, text: "Catch your breath and heal <b>1d10{sum:level}</b> HP. Refills after a short or long rest." }
        ],
        traits: [],
        gear: "Chain mail, shield with the troupe's crest, longsword, 3 javelins, field pack, compass, canteen, 1 Potion of Healing (heals 2d4+2), 10 coins"
      },
      2: {
        changes: [
          { fun: "Charge!", srd: "Action Surge", uses: 1, text: "Once, on your turn, take <b>one extra action</b>: attack again, or anything else. Refills after a short or long rest." }
        ],
        tip: "Charge! + longsword = two big hits in one turn."
      },
      3: {
        changes: [
          { fun: "Battle Instinct", srd: "Improved Critical, Champion", text: "Your attacks are <b>critical hits on a 19 OR 20</b>. (Critical hit = roll the damage dice twice!)" }
        ],
        tip: "Roll a 19? That's a critical hit for you. Roll those damage dice twice!"
      }
    }
  },
  /* ------------------------------------------------------------------ */
  ranger: {
    nick: "The Scout", cls: "Ranger", forWho: "maker", difficulty: "Medium",
    pitch: "The eyes of the team: a sharp-eyed archer who reads tracks, knows the wild, and never misses a detail.",
    names: ["Ash Farrow", "Wren Hollis", "Jory Fenwick"],
    look: "A long scout's coat with a dozen pockets, a spyglass, and a longbow across your back.",
    why: ["You mapped every mountain pass the troupe travels", "You tracked a pack of wolves for a whole winter", "You're the best shot in the troupe, and you know it"],
    base: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 },
    prio: ["dex", "wis", "con", "str", "int", "cha"],
    saves: ["str", "dex"], hitDie: "d10", cast: "wis", castFrom: 2,
    skillPick: { n: 3, from: ["Animal Handling", "Athletics", "Insight", "Investigation", "Nature", "Perception", "Stealth", "Survival"], def: ["Stealth", "Survival", "Perception"] },
    picks: {},
    choose: {
      enemy: {
        label: "Favorite enemy", note: "Your hero has studied one kind of creature: tracking it is easy, and you know its secrets.", def: "construct",
        opts: [
          { id: "aberration", fun: "Strange Thing Hunter", srd: "Favored Enemy: Aberrations", word: "Strange creatures from beyond, like tentacled mind-readers" },
          { id: "beast", fun: "Beast Tracker", srd: "Favored Enemy: Beasts", word: "Animals and wild beasts" },
          { id: "celestial", fun: "Star Watcher", srd: "Favored Enemy: Celestials", word: "Heavenly beings like angels and sky spirits" },
          { id: "construct", fun: "Machine Hunter", srd: "Favored Enemy: Constructs", word: "Clockwork machines and enchanted objects" },
          { id: "dragon", fun: "Dragon Hunter", srd: "Favored Enemy: Dragons", word: "Dragons and dragon-kin" },
          { id: "elemental", fun: "Storm Chaser", srd: "Favored Enemy: Elementals", word: "Living fire, water, earth and air" },
          { id: "fey", fun: "Fairy Finder", srd: "Favored Enemy: Fey", word: "Fairies, pixies and other magical folk" },
          { id: "fiend", fun: "Shadow Hunter", srd: "Favored Enemy: Fiends", word: "Devils, demons and other wicked creatures" },
          { id: "giant", fun: "Giant Hunter", srd: "Favored Enemy: Giants", word: "Giants, ogres and trolls" },
          { id: "monstrosity", fun: "Monster Hunter", srd: "Favored Enemy: Monstrosities", word: "Monsters like owlbears, griffons and basilisks" },
          { id: "ooze", fun: "Slime Hunter", srd: "Favored Enemy: Oozes", word: "Oozes, slimes and jellies" },
          { id: "plant", fun: "Plant Hunter", srd: "Favored Enemy: Plants", word: "Walking trees, creeping vines and grabby plants" },
          { id: "undead", fun: "Ghost Hunter", srd: "Favored Enemy: Undead", word: "Ghosts, skeletons and zombies" }
        ]
      },
      terrain: {
        label: "Home ground", note: "The kind of wild place your hero knows best.", def: "mountain",
        opts: [
          { id: "arctic", fun: "Ice Guide", srd: "Natural Explorer: Arctic", word: "the frozen north" },
          { id: "coast", fun: "Coast Guide", srd: "Natural Explorer: Coast", word: "the coast" },
          { id: "desert", fun: "Desert Guide", srd: "Natural Explorer: Desert", word: "the desert" },
          { id: "forest", fun: "Forest Guide", srd: "Natural Explorer: Forest", word: "the forest" },
          { id: "grassland", fun: "Grassland Guide", srd: "Natural Explorer: Grassland", word: "the grasslands" },
          { id: "mountain", fun: "Mountain Guide", srd: "Natural Explorer: Mountains", word: "the mountains" },
          { id: "swamp", fun: "Swamp Guide", srd: "Natural Explorer: Swamp", word: "the swamp" },
          { id: "underdark", fun: "Underground Guide", srd: "Natural Explorer: Underdark", word: "the deep caves underground" }
        ]
      }
    },
    armor: { name: "leather coat", base: 11, add: ["dex"] },
    attacks: [
      { name: "Longbow", die: "1d8", ab: "dex", ranged: true, note: "range 150/600 ft" },
      { name: "Shortsword", die: "1d6", ab: "finesse", note: "up close" }
    ],
    slots: { 2: { 1: 2 }, 3: { 1: 3 } },
    magicNote: "Spell save DC {dc} = the number an enemy must roll to resist your magic.",
    lv: {
      1: {
        canDo: [
          "Shoot your <b>longbow</b> from really far away ({hit:0} to hit, {dmg:0}).",
          "Fight up close with your <b>shortsword</b>.",
          "Spot hidden things (Perception {skill:Perception}) and sneak (Stealth {skill:Stealth}).",
          "Track footprints and follow trails (Survival {skill:Survival}).",
          "Never get lost in {choose:terrain}."
        ],
        powers: [
          { fun: "Machine Hunter", srd: "Favored Enemy: Constructs", choose: "enemy", kind: "Always on", text: "{choose:enemy}: advantage on Survival checks to track them and Intelligence checks to remember facts about them." },
          { fun: "Mountain Guide", srd: "Natural Explorer: Mountains", choose: "terrain", kind: "Always on", text: "In {choose:terrain}: your group can't get lost, rough ground doesn't slow you down, and your bonus counts double on checks about {choose:terrain}." }
        ],
        traits: [],
        gear: "Leather coat (armor), longbow + 20 arrows, shortsword, spyglass, 50 ft of rope, 1 Potion of Healing (heals 2d4+2), 10 coins"
      },
      2: {
        changes: [
          { fun: "Sharpshooter", srd: "Fighting Style: Archery", effect: { rangedHit: 2 }, text: "+2 to hit with your bow. Your <b>Longbow is now {hit:0}</b>." },
          { fun: "Ranger Magic", srd: "Spellcasting", text: "Spell save DC {dc}, spell attack {spellAtk}. <b>2 spell slots</b> per day." },
          { fun: "NEW SPELL: Target Lock", srd: "Hunter's Mark, 1st level", text: "Bonus action: mark an enemy within 90 ft. Your attacks deal <b>+1d6</b> damage to it. Concentration, up to 1 hour. If it goes down, move the mark with a bonus action." },
          { fun: "NEW SPELL: Field Patch", srd: "Cure Wounds, 1st level", text: "Touch a friend: they heal <b>1d8{cast}</b> HP." }
        ],
        tip: "Target Lock first, then fire away. Every arrow does extra damage!"
      },
      3: {
        changes: [
          { fun: "Weak Spot", srd: "Colossus Slayer, Hunter", text: "Once per turn, when you hit an enemy that's already hurt, deal <b>+1d8</b> extra damage." },
          { fun: "Sense Danger", srd: "Primeval Awareness", text: "Spend a spell slot: for 1 minute you sense if dragons, fiends, undead, fey, or other strange creatures are within 1 mile." },
          { fun: "Spell slots: 3", srd: "", text: "3 spell slots per day (was 2)." },
          { fun: "NEW SPELL: Smoke Screen", srd: "Fog Cloud, 1st level", text: "Fill a 20-ft-radius area within 120 ft with thick fog. Nobody can see in or out. Concentration, up to 1 hour. Perfect for escapes!" }
        ],
        tip: "Target Lock + Weak Spot + a lucky arrow = huge damage."
      }
    }
  },
  /* ------------------------------------------------------------------ */
  rogue: {
    nick: "The Trickster", cls: "Rogue", forWho: "maker", difficulty: "Easy to Medium",
    pitch: "Sneaky and full of tricks. You pick locks, tell fibs, and strike from the shadows.",
    names: ["Pip Whistler", "Dot Calloway", "Nico Button"],
    look: "A coat two sizes too big, a hat with a hidden pocket, and lockpicks tucked into your shoelaces.",
    why: ["You were a pickpocket until the troupe gave you a real job", "You play the villain on stage, and sometimes off it", "You've wanted to be a master thief since you were tiny"],
    base: { str: 8, dex: 15, con: 13, int: 10, wis: 12, cha: 14 },
    prio: ["dex", "cha", "con", "wis", "int", "str"],
    saves: ["dex", "int"], hitDie: "d8",
    skillPick: { n: 4, from: ["Acrobatics", "Athletics", "Deception", "Insight", "Intimidation", "Investigation", "Perception", "Performance", "Persuasion", "Sleight of Hand", "Stealth"], def: ["Stealth", "Deception", "Sleight of Hand", "Perception"] },
    tools: ["Thieves' Tools"],
    picks: { expertise: { n: 2, from: "known", def: ["Stealth", "Deception"] } },
    armor: { name: "leather coat", base: 11, add: ["dex"] },
    attacks: [
      { name: "Shortsword", die: "1d6", ab: "finesse", note: "up close" },
      { name: "Shortbow", die: "1d6", ab: "dex", ranged: true, note: "range 80/320 ft" },
      { name: "Throwing Dagger (2)", die: "1d4", ab: "finesse", note: "thrown 20/60 ft" }
    ],
    lv: {
      1: {
        canDo: [
          "Strike with your <b>shortsword</b> or <b>shortbow</b> ({hit:0} to hit).",
          "Add <b>Surprise Strike</b> damage when a friend is next to the enemy.",
          "Hide and sneak (Stealth {skill:Stealth}).",
          "Lie, bluff, and wear disguises (Deception {skill:Deception}).",
          "Pick locks ({skill:Thieves' Tools}) and pockets (Sleight of Hand {skill:Sleight of Hand})."
        ],
        powers: [
          { fun: "Surprise Strike", srd: "Sneak Attack", kind: "Once per turn", text: "When you hit with your shortsword, bow, or dagger, add <b>+{sneak}</b> damage if you have advantage OR a friend is next to the enemy." },
          { fun: "Star Skills", srd: "Expertise", kind: "Always on", effect: { expertise: "expertise" }, text: "Your two best skills count double (already included): <b>{list:expertise}</b>." },
          { fun: "Secret Code", srd: "Thieves' Cant", kind: "Always on", text: "You know secret hand signals and slang that only thieves and tricksters understand." }
        ],
        traits: [],
        gear: "Leather coat (armor), shortsword, shortbow + 20 arrows, 2 daggers, lockpicks, hat with hidden pocket, 1 Potion of Healing (heals 2d4+2), 15 coins"
      },
      2: {
        changes: [
          { fun: "Quick Moves", srd: "Cunning Action", text: "Every turn, as a <b>bonus action</b>: Dash (double move), Disengage (escape without getting hit), or Hide." }
        ],
        tip: "Attack, then Hide as a bonus action. Next turn you'll have advantage = Surprise Strike!"
      },
      3: {
        changes: [
          { fun: "Surprise Strike", srd: "Sneak Attack", upd: true, text: "When you hit with your shortsword, bow, or dagger, add <b>+{sneak}</b> damage if you have advantage OR a friend is next to the enemy. (Bigger now!)" },
          { fun: "Quick Fingers", srd: "Fast Hands, Thief", text: "Quick Moves can ALSO be: pick a pocket, pick a lock, disarm a trap, or use an object (like throwing a smoke pellet!)." },
          { fun: "Rooftop Runner", srd: "Second-Story Work, Thief", text: "Climbing costs no extra movement, and your running jumps go farther." }
        ],
        tip: "Pick a lock AND attack in the same turn."
      }
    }
  },
  /* ------------------------------------------------------------------ */
  cleric: {
    nick: "The Field Medic", cls: "Cleric", forWho: "adult", difficulty: "Tricky (great for an adult)",
    pitch: "You keep everyone standing. Healing magic patches wounds, your shield protects friends, and your hammer reminds villains to behave.",
    names: ["Doc Brannock", "Hilde Stone", "Rook Ironside"],
    look: "A medic's armband, chain mail, a satchel of bandages, and a sturdy hammer.",
    why: ["You ran a healer's tent and never lost a patient", "The sun chose you to heal", "Somebody has to keep this troupe in one piece"],
    base: { str: 13, dex: 10, con: 14, int: 8, wis: 15, cha: 12 },
    prio: ["wis", "con", "str", "cha", "dex", "int"],
    saves: ["wis", "cha"], hitDie: "d8", cast: "wis",
    skillPick: { n: 2, from: ["History", "Insight", "Medicine", "Persuasion", "Religion"], def: ["Medicine", "Insight"] },
    picks: {},
    armor: { name: "chain mail + shield", base: 18, add: [] },
    attacks: [
      { name: "Warhammer", die: "1d8", ab: "str", note: "up close" },
      { name: "Light Crossbow", die: "1d8", ab: "dex", ranged: true, note: "range 80/320 ft" }
    ],
    slots: { 1: { 1: 2 }, 2: { 1: 3 }, 3: { 1: 4, 2: 2 } },
    magicNote: "Spell save DC {dc}. Your healing already includes Healer's Touch.",
    lv: {
      1: {
        canDo: [
          "<b>Heal</b> friends: Quick Patch from far away, Field Surgery by touch.",
          "<b>Bless</b> the team: +1d4 on their attacks and saves.",
          "Blast an enemy with <b>Flare</b> (4d6!).",
          "<b>Sunbeam</b> an enemy from far away (free, every turn).",
          "Whack bad guys with your <b>warhammer</b>.",
          "Notice things and read people (Perception {skill:Perception}, Insight {skill:Insight})."
        ],
        powers: [
          { fun: "Sunbeam", srd: "Sacred Flame, cantrip", kind: "Action · free", text: "An enemy within 60 ft rolls a DEX save against <b>DC {dc}</b> or takes <b>1d8</b> radiant damage." },
          { fun: "Good Luck", srd: "Guidance, cantrip", kind: "Action · free", text: "Touch a friend: +1d4 to one ability check in the next minute. Concentration." },
          { fun: "Steady Now", srd: "Spare the Dying, cantrip", kind: "Action · free", text: "Touch a knocked-out friend (0 HP): they're steady and safe until they wake up." },
          { fun: "Blessing", srd: "Bless, 1st level (always ready)", kind: "Action · slot", text: "Up to 3 friends within 30 ft add <b>+1d4</b> to attacks and saves for 1 minute. Concentration." },
          { fun: "Field Surgery", srd: "Cure Wounds, 1st level (always ready)", kind: "Action · slot", text: "Touch a friend: heal <b>1d8{sum:wis+3}</b>." },
          { fun: "Quick Patch", srd: "Healing Word, 1st level", kind: "Bonus action · slot", text: "A friend within 60 ft heals <b>1d4{sum:wis+3}</b>." },
          { fun: "Flare", srd: "Guiding Bolt, 1st level", kind: "Action · slot", text: "Spell attack ({spellAtk}): <b>4d6</b> radiant damage, and the next attack on that enemy has advantage." },
          { fun: "Shield Charm", srd: "Shield of Faith, 1st level", kind: "Bonus action · slot", text: "A friend within 60 ft gets <b>+2 AC</b> for 10 minutes. Concentration." },
          { fun: "Safe Zone", srd: "Sanctuary, 1st level", kind: "Bonus action · slot", text: "Protect a friend within 30 ft: enemies must pass a WIS save to attack them (1 minute, or until the friend attacks)." }
        ],
        traits: [["Healer's Touch", "Disciple of Life: your healing spells heal +3 extra (already included)."], ["Concentration", "Only one Concentration spell at a time. If you get hurt, roll a CON save (DC 10) to keep it going."]],
        gear: "Chain mail, shield with a medic's star, warhammer, light crossbow + 20 bolts, healer's kit (10 uses), sun pendant (your magic focus), 1 Potion of Healing (heals 2d4+2), 10 coins"
      },
      2: {
        changes: [
          { fun: "Rally!", srd: "Channel Divinity: Preserve Life", uses: 1, text: "Action: heal up to <b>{lvl:5} HP total</b>, split among friends within 30 ft (nobody above half their max HP). Once per short or long rest." },
          { fun: "Spell slots: 3", srd: "", text: "3 slot spells per day (was 2)." },
          { fun: "NEW SPELL: Halt!", srd: "Command, 1st level", text: "Give a one-word command to a creature within 60 ft (\"Drop!\", \"Flee!\", \"Halt!\", \"Grovel!\"). WIS save or it obeys on its next turn." }
        ],
        tip: "Use Rally! when two friends are hurt at once."
      },
      3: {
        changes: [
          { fun: "Spell slots: 4 + 2", srd: "", text: "4 first-level slots AND 2 second-level slots per day." },
          { fun: "NEW: Spirit Hammer", srd: "Spiritual Weapon, 2nd level (always ready)", text: "Bonus action: a glowing hammer appears within 60 ft and attacks ({spellAtk}, <b>1d8{cast}</b>). Each turn, a bonus action moves it 20 ft and attacks again. Lasts 1 minute. No concentration!" },
          { fun: "NEW: Fresh Air", srd: "Lesser Restoration, 2nd level (always ready)", text: "Touch a friend: cure being blinded, deafened, paralyzed, or poisoned." },
          { fun: "NEW SPELL: Rally Banner", srd: "Aid, 2nd level", text: "Up to 3 friends within 30 ft get <b>+5 max HP and +5 HP</b> for 8 hours. Cast it before the big fight!" },
          { fun: "Healer's Touch", srd: "Disciple of Life", text: "Healing with a 2nd-level slot heals +4 extra instead of +3." }
        ],
        tip: "Before the final fight: Rally Banner on everyone. During: Spirit Hammer every turn."
      }
    }
  }
};
