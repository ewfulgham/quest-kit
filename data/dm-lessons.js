/* =====================================================================
   DM PRACTICE: the lessons, as data. js/tutorial.js draws them.
   ---------------------------------------------------------------------
   Each lesson is a list of steps. A step is ONE of:
     { say: "html" }                      something to read
     { ask: "html", options: [...] }      a situation; pick what you'd do
         option = { t: "label", good: true|false, why: "feedback" }
     { roll: "html", mod: n, dc: n, pass: "html", fail: "html" }
                                          roll a real d20 and judge it
     { fight: "dm" }                      the practice fight: "dm" or "player" (js/tutorial.js)
     { cheats: true }                     the cheat sheet (DM_CHEATS below)
   The pretend players are "the Planner" (thinks it through) and
   "the Dynamo" (wants action now). No real names in here.
   ===================================================================== */

window.DM_LESSONS = [
  /* ------------------------------------------------------------------ */
  {
    id: "job", title: "Your job", mins: 2,
    steps: [
      { say: "<p>The DM (Dungeon Master) is not the players' enemy, and not a storyteller reading to an audience. You run the world, and the players decide what their heroes do in it.</p>" +
             "<p>The whole game is one loop, repeated all night:</p>" +
             "<ol class='tloop'><li><b>Describe</b> what the heroes see.</li><li><b>Ask</b> \"What do you do?\"</li><li><b>Say what happens.</b> Sometimes a dice roll decides.</li></ol>" +
             "<p>If you ever feel lost, go back to step 2 and ask the question.</p>" },
      { say: "<p><b>You do not need to know every rule.</b> Nobody does.</p>" +
             "<p>When you're unsure, make a fair call, keep the game moving, and look it up after. Players remember whether it was fun. They don't remember rulings.</p>" },
      { ask: "<p>The heroes walk into a busy market. What's the best thing to say?</p>",
        options: [
          { t: "Spend a few minutes describing the market's history, the stalls, the weather, and who runs the town.", good: false,
            why: "Too long. Attention drifts after two or three sentences. Give a quick picture, then hand it over." },
          { t: "\"You step into a noisy market. A juggler has drawn a crowd, and a guard is arguing with a merchant beside a cart with a broken wheel. What do you do?\"", good: true,
            why: "Short, gives them two or three things to poke at, and ends with the question." },
          { t: "\"You're in a market. Everybody roll Perception.\"", good: false,
            why: "Don't open with a roll. Give them something to react to first. Rolls come from what the players choose to do." }
        ] }
    ]
  },
  /* ------------------------------------------------------------------ */
  {
    id: "when", title: "When to ask for a roll", mins: 3,
    steps: [
      { say: "<p>Ask for a roll only when <b>both</b> are true:</p>" +
             "<ul><li>It could fail.</li><li>Failing would be interesting.</li></ul>" +
             "<p>Otherwise it just happens. Walking across a room, opening an unlocked door, asking a friendly baker for directions: no roll.</p>" },
      { say: "<p>A roll is a <b>d20</b> (the 20-sided die) plus a number from the hero's sheet. You pick the target number. It's called the <b>DC</b> (Difficulty Class).</p>" +
             "<table class='tdc'><tr><th>Easy</th><th>Medium</th><th>Hard</th></tr><tr><td>10</td><td>15</td><td>20</td></tr></table>" +
             "<p><b>Not sure? Say 12.</b> That works for almost anything.</p>" +
             "<p>In this app, players tap a skill on their sheet and the total shows up on your screen. You only have to pick the DC and say what happens.</p>" },
      { ask: "<p>A player says: <i>\"I open the door.\"</i> It isn't locked.</p>",
        options: [
          { t: "No roll. \"It swings open. Inside you see...\"", good: true, why: "It can't really fail, so there's nothing to roll for." },
          { t: "Strength check, DC 10.", good: false, why: "If they roll a 3, the hero can't open a door. That's silly, not interesting." },
          { t: "Dexterity check, DC 15.", good: false, why: "Same problem, and harder. Save rolls for moments with something at stake." }
        ] },
      { ask: "<p>A player says: <i>\"I climb the slippery castle wall before the guards come back around.\"</i></p>",
        options: [
          { t: "No roll, they just climb it.", good: false, why: "This one is risky and failing matters (guards!). It deserves a roll." },
          { t: "Athletics check, DC 15.", good: true, why: "Slippery plus time pressure is a Medium challenge. Athletics covers climbing." },
          { t: "Athletics check, DC 25.", good: false, why: "New heroes add about +5 at best, so DC 25 is impossible. Hard is 20." }
        ] },
      { ask: "<p>A player says: <i>\"I tell the guard we're royal inspectors.\"</i> They are not royal inspectors. Which skill?</p>",
        options: [
          { t: "Deception", good: true, why: "It's a lie, so Deception. Set a DC (12 if the guard is bored, 15 if suspicious)." },
          { t: "Persuasion", good: false, why: "Persuasion is for honest convincing. But a close-enough skill is fine. Don't stop the game over it." },
          { t: "Intimidation", good: false, why: "That's for threats. They're bluffing, not threatening." }
        ] },
      { ask: "<p>A player says: <i>\"Can I swing on the chandelier and kick him?\"</i> You have no idea what the rules say about chandeliers.</p>",
        options: [
          { t: "\"Yes! Roll Acrobatics, DC 12. If you make it, you get advantage on the kick.\"", good: true,
            why: "The rule of thumb: say yes, pick the closest skill, DC 12. Rewarding a cool idea makes players try more cool ideas." },
          { t: "\"No, that's not in the rules.\"", good: false, why: "Nothing kills the fun faster. The rules are a toolbox, not a fence." },
          { t: "\"Hang on, let me look that up.\"", good: false, why: "A two-minute rules search loses the table. Make a call now, check later." }
        ] }
    ]
  },
  /* ------------------------------------------------------------------ */
  {
    id: "dice", title: "Reading the dice", mins: 3,
    steps: [
      { say: "<p><b>Die + bonus = total.</b> If the total is the DC or higher, it works. A tie succeeds.</p>" +
             "<p><b>Advantage:</b> roll two d20s, keep the higher. <b>Disadvantage:</b> keep the lower.</p>" +
             "<p>Advantage is the easiest tool you have. Clever plan? Good teamwork? Great description? Give advantage. No math needed.</p>" },
      { roll: "<p>A hero picks a lock. Their bonus is <b>+5</b>. You set the DC at <b>12</b>.</p>", mod: 5, dc: 12,
        pass: "\"Click. The lock pops open.\"", fail: "\"The pick slips. It's still locked, and you hear footsteps.\"" },
      { roll: "<p>A hero leaps across a gap between rooftops. Their bonus is <b>+2</b>. You set the DC at <b>15</b>.</p>", mod: 2, dc: 15,
        pass: "\"You land in a roll and pop back up.\"", fail: "\"You come up short and catch the edge with your fingers. You're hanging there.\"" },
      { roll: "<p>A hero sneaks past a sleeping guard dog. Their bonus is <b>+7</b>. You set the DC at <b>10</b>.</p>", mod: 7, dc: 10,
        pass: "\"The dog's ear twitches. It keeps snoring.\"", fail: "\"A floorboard creaks. The dog lifts its head.\"" },
      { say: "<p>Look at those failures again. None of them said \"nothing happens.\"</p>" +
             "<p>This is called <b>failing forward</b>: a failed roll changes the situation, it doesn't stop the game. The hero is hanging from a ledge. The dog is awake. Now there's a new problem to solve.</p>" +
             "<p>About 20s and 1s: by the rules they only matter on attacks (a 20 always hits and does extra damage, a 1 always misses). Cheer for them anyway.</p>" },
      { ask: "<p>The story needs the heroes to find a secret door. They search, and they fail the roll.</p>",
        options: [
          { t: "\"You find it, but it took so long that the patrol is coming around the corner.\"", good: true,
            why: "Failing forward. The story continues, and the failure still cost something." },
          { t: "\"You don't find anything.\"", good: false, why: "Now the game is stuck and everyone stares at you." },
          { t: "\"Roll again.\" (Repeat until they pass.)", good: false,
            why: "Then the roll meant nothing. If the story needs it to happen, don't roll for whether. Roll for how well." }
        ] }
    ]
  },
  /* ------------------------------------------------------------------ */
  {
    id: "scene", title: "Running a scene", mins: 4,
    steps: [
      { say: "<p>Most tables have two kinds of player. Meet your pretend ones:</p>" +
             "<ul><li><b>The Planner</b> likes to think it through, ask questions, and find the smart way in.</li><li><b>The Dynamo</b> wants to do something right now.</li></ul>" +
             "<p>Neither is wrong. Your job is to <b>share the spotlight</b> so both get to play their way.</p>" +
             "<p>The scene: a locked gatehouse, one bored guard, and a festival in the street outside.</p>" },
      { ask: "<p>The Planner has asked five questions about the guard's schedule. The Dynamo is fidgeting and staring at the ceiling.</p>",
        options: [
          { t: "Turn to the Dynamo: \"While they're talking, you notice the festival dancers are about to pass right by the gate. What do you do?\"", good: true,
            why: "You gave the action player something to do without cutting off the thinker. Asking a player by name is your best tool." },
          { t: "Tell the Planner to hurry up.", good: false, why: "Planning is how that player has fun. Don't shut it down. Give the other player a turn instead." },
          { t: "Wait for the Planner to finish.", good: false, why: "By then you've lost the Dynamo. Switch the spotlight every few minutes." }
        ] },
      { ask: "<p>The Dynamo shouts: <i>\"I cartwheel past the guard and grab his keys!\"</i> The Planner groans. They had a plan.</p>",
        options: [
          { t: "Let the Dynamo roll. Whatever happens, turn to the Planner: \"The guard is distracted. What's your move?\"", good: true,
            why: "The bold move happens, and the plan still matters. One player's action became the other player's opening." },
          { t: "\"No, wait until the plan is ready.\"", good: false, why: "You'd be picking one player's fun over the other's. Let it happen and fold the plan in." },
          { t: "Let it work automatically so nobody argues.", good: false, why: "Grabbing keys off a guard is risky. That's exactly what rolls are for." }
        ] },
      { ask: "<p>The players have been debating what to do for several minutes. Nothing is happening.</p>",
        options: [
          { t: "\"A bell rings. The guards change in one minute. What do you do?\"", good: true,
            why: "This is called putting a clock on it. Time pressure ends debates without you taking sides." },
          { t: "Decide for them and move on.", good: false, why: "Choices belong to the players. Push them to decide. Don't decide for them." },
          { t: "Keep waiting. They'll get there.", good: false, why: "Long stalls drain the table. A small nudge from the world gets things moving." }
        ] },
      { ask: "<p>A player asks: <i>\"What's the guard's name?\"</i> It isn't in your notes.</p>",
        options: [
          { t: "\"Bram.\" (Make it up, then write it down.)", good: true,
            why: "Making things up is the job. Write it down so Bram is still Bram next time." },
          { t: "\"I don't know, it doesn't say.\"", good: false, why: "That reminds everyone there's a script. The world should feel bigger than your notes." },
          { t: "Flip through your notes to check.", good: false, why: "It's not in there, and the table is waiting. Invent it." }
        ] },
      { say: "<p><b>Pacing tips that help everyone, and help restless players most:</b></p>" +
             "<ul><li>Plan a five-minute stretch break about every 45 minutes.</li>" +
             "<li>Change what's happening every 15 minutes or so: talking, then a puzzle, then action.</li>" +
             "<li>Hand out jobs. A player who needs to move can roll for the monsters, track whose turn it is, or move the pieces on the map.</li>" +
             "<li>Keep turns short. \"You have ten seconds, what do you do?\" is allowed.</li></ul>" }
    ]
  },
  /* ------------------------------------------------------------------ */
  {
    id: "fight", title: "Running a fight", mins: 6,
    steps: [
      { say: "<p>A fight is just taking turns.</p>" +
             "<ol><li>Everyone rolls <b>initiative</b> (d20 + their bonus). Highest goes first, then down the list. That order repeats every round.</li>" +
             "<li>On your turn you can <b>move</b> and do <b>one action</b>. Usually the action is an attack.</li></ol>" +
             "<p><b>An attack:</b> roll d20 + attack bonus. If the total is the target's <b>AC</b> (Armor Class) or higher, it hits. Then roll damage and take it off the target's <b>HP</b> (hit points).</p>" },
      { say: "<p><b>Our table rule: nobody dies.</b></p>" +
             "<ul><li>A hero at 0 HP is <b>knocked out</b>. They wake up with 1 HP when a friend heals them or when the fight ends.</li>" +
             "<li>An enemy at 0 HP is knocked out, gives up, or runs away. Your choice.</li>" +
             "<li>Enemies don't fight to the last one standing. When they're losing, they <b>run or surrender</b>. That's also how you end a fight that's dragging on.</li></ul>" +
             "<p>Now try it. Your pretend players will take their own turns and tell you what they rolled. You judge the rolls and play the bandits.</p>" },
      { fight: "dm" },
      { say: "<p>That was a whole fight. What you just did:</p>" +
             "<ul><li>Rolled initiative once for all the bandits.</li><li>Judged hits by comparing a total to an AC.</li><li>Played the enemies, and chose who they went after.</li><li>Ended it when the enemies had had enough.</li></ul>" +
             "<p><b>One more tip:</b> describe the hits and misses. \"You miss\" is flat. \"Your blade clangs off his shield\" makes it a story. A sentence is plenty.</p>" }
    ]
  },
  /* ------------------------------------------------------------------ */
  {
    id: "stuck", title: "When you're stuck", mins: 1,
    steps: [
      { say: "<p>Every DM gets stuck. Here's what to do in each case. You can open this cheat sheet any time from the start page.</p>" },
      { cheats: true }
    ]
  }
];

/* The cheat sheet: [ "When this happens", "Do this" ] */
window.DM_CHEATS = [
  ["I don't know the rule.", "Make a fair call and keep going. Look it up after the game."],
  ["A player wants to do something strange.", "Say yes. Pick the closest skill. DC 12."],
  ["I don't know how hard it should be.", "Easy 10, Medium 15, Hard 20. Not sure? 12."],
  ["A player had a great idea.", "Give advantage: roll two d20s, keep the higher."],
  ["They failed a roll the story needs.", "It works, but at a cost. Fail forward."],
  ["The players are stuck or arguing.", "Put a clock on it. Something happens in the world."],
  ["One player is doing all the talking.", "Ask another player by name: \"What are you doing?\""],
  ["The fight is dragging.", "The enemies run or surrender."],
  ["A hero hits 0 HP.", "Knocked out, not dead. Back up with 1 HP when healed or when the fight ends."],
  ["I've lost my place.", "Ask: \"What do you do?\" It always works."],
  ["Everyone's getting restless.", "Five-minute break. Stand up, get snacks."]
];

/* What js/tutorial.js reads. (data/player-lessons.js makes the same object for the players' page.) */
window.TUTORIAL_SET = {
  key: "questkit.dmtutorial.v1",
  title: "DM Practice",
  blurb: "You practice on pretend players, so nothing here can go wrong.",
  doneMsg: "You're ready to run a game. Come back any time for a refresher.",
  sayLabel: "You might say:",
  cheatTitle: "Cheat sheet",
  lessons: window.DM_LESSONS,
  cheats: window.DM_CHEATS
};
