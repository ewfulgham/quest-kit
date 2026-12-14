/* =====================================================================
   PLAYER PRACTICE: the lessons for players, as data. Same step types as
   data/dm-lessons.js (say / ask / roll / fight / cheats); js/tutorial.js
   draws them. Kept short: less reading, more tapping.
   The heroes are a traveling troupe of performers, so the examples
   happen on stages and backstage.
   ===================================================================== */

window.TUTORIAL_SET = {
  key: "questkit.playertutorial.v1",
  title: "How to Play",
  blurb: "You'll roll real dice and win a practice fight.",
  doneMsg: "You know how to play. Time to make your hero.",
  sayLabel: "The DM might say:",
  cheatTitle: "Quick help",

  lessons: [
    /* ---------------------------------------------------------------- */
    {
      id: "game", title: "How the game works", mins: 1,
      steps: [
        { say: "<p>This is a story game. There's no board, and nobody loses.</p>" +
               "<p>You play <b>one hero</b>. The DM (the person running the game) plays everyone else and describes the world.</p>" +
               "<ol class='tloop'><li>The DM tells you what's happening.</li><li><b>You say what your hero does.</b></li><li>Sometimes you roll dice to see how it goes.</li></ol>" +
               "<p>You can try anything. Really, anything.</p>" },
        { say: "<p>In this game, your heroes are a <b>traveling troupe</b> of performers.</p>" +
               "<p>On stage, you're the stars of the show. Off stage, you fix the problems each town can't fix on its own.</p>" },
        { ask: "<p>The DM says: <i>\"You're backstage. A masked stranger slips out the side door carrying the troupe's cash box. What do you do?\"</i></p><p>More than one answer is good here.</p>",
          options: [
            { t: "\"I chase them!\"", good: true, why: "Great. You told the DM what your hero does. Now the story moves." },
            { t: "\"I ask the stagehand if they saw who that was.\"", good: true, why: "Also great. Asking questions is doing something. There's never just one right move." },
            { t: "Wait for the DM to tell me what happens next.", good: false, why: "The DM is waiting for you! There's no script. You decide what your hero does." }
          ] }
      ]
    },
    /* ---------------------------------------------------------------- */
    {
      id: "numbers", title: "Your hero's numbers", mins: 2,
      steps: [
        { say: "<p>Every hero has six <b>abilities</b>. They say what your hero is good at.</p>" +
               "<table class='tcheat'>" +
               "<tr><td>Strength</td><td>Lifting, pushing, climbing, hitting hard</td></tr>" +
               "<tr><td>Dexterity</td><td>Quick, balanced, sneaky, good aim</td></tr>" +
               "<tr><td>Constitution</td><td>Tough, healthy, never gives up</td></tr>" +
               "<tr><td>Intelligence</td><td>Knowing stuff, solving puzzles</td></tr>" +
               "<tr><td>Wisdom</td><td>Noticing things, reading people</td></tr>" +
               "<tr><td>Charisma</td><td>Charm, confidence, performing</td></tr></table>" +
               "<p>Each one gives you a bonus, like <b>+3</b>. Bigger is better. You add it to your dice rolls.</p>" },
        { ask: "<p>You want to walk a tightrope between two rooftops. Which ability?</p>",
          options: [
            { t: "Dexterity", good: true, why: "Balance is Dexterity." },
            { t: "Strength", good: false, why: "Strength is for lifting and climbing. Staying balanced is Dexterity." },
            { t: "Charisma", good: false, why: "Charisma is for charming people. The rope doesn't care how charming you are." }
          ] },
        { ask: "<p>The mayor says he has no idea who took the cash box. You want to work out if he's lying. Which ability?</p>",
          options: [
            { t: "Wisdom", good: true, why: "Reading people is Wisdom." },
            { t: "Intelligence", good: false, why: "Close! Intelligence is knowing facts and solving puzzles. Reading a person's face is Wisdom." },
            { t: "Strength", good: false, why: "You could shake him, but that won't tell you if he's lying." }
          ] },
        { ask: "<p>The crowd is grumpy and the show is about to start. You want to get them cheering. Which ability?</p>",
          options: [
            { t: "Charisma", good: true, why: "Performing and winning people over is Charisma." },
            { t: "Constitution", good: false, why: "Constitution is toughness. Handy if they throw tomatoes, though." },
            { t: "Dexterity", good: false, why: "A flashy flip might help, but winning over a crowd is Charisma." }
          ] },
        { say: "<p>Two more numbers matter in a fight:</p>" +
               "<ul><li><b>HP</b> (hit points): how much hurt you can take. At 0 you're knocked out. <b>Never dead.</b></li>" +
               "<li><b>AC</b> (Armor Class): how hard you are to hit. Enemies have to roll your AC or higher.</li></ul>" +
               "<p>You don't need to memorize any of this. It's all on your sheet, and tapping a skill rolls it with the bonus already added.</p>" }
      ]
    },
    /* ---------------------------------------------------------------- */
    {
      id: "dice", title: "Rolling the dice", mins: 2,
      steps: [
        { say: "<p>When you try something risky, the DM asks for a roll.</p>" +
               "<ol><li>Roll the <b>d20</b> (the 20-sided die).</li><li>Add your bonus.</li><li>Say the total out loud.</li></ol>" +
               "<p>The DM has a target number in mind. Match it or beat it, and it works.</p>" },
        { roll: "<p>A lantern falls from the rigging above the stage. You dive to catch it.</p><p>Your Acrobatics bonus is <b>+5</b>. The DM's number is <b>12</b>.</p>", mod: 5, dc: 12,
          pass: "\"You snatch it an inch from the floor. The crowd thinks it's part of the act.\"",
          fail: "\"It hits the stage and rolls. Now the curtain is smoking.\"" },
        { roll: "<p>You try to bluff your way past a doorman: <i>\"We're with the band.\"</i></p><p>Your Deception bonus is <b>+3</b>. The DM's number is <b>13</b>.</p>", mod: 3, dc: 13,
          pass: "\"He looks you up and down, then waves you through.\"",
          fail: "\"The band already went in,\" he says, and folds his arms." },
        { say: "<p><b>Advantage</b> means you roll two d20s and keep the higher one. <b>Disadvantage</b> means you keep the lower one.</p>" +
               "<p>Want advantage? Come up with a clever plan, help a teammate, or describe what you do in an awesome way. DMs love that.</p>" +
               "<p>And a bad roll isn't the end. It just makes the story twistier. Some of the best moments come from terrible rolls.</p>" }
      ]
    },
    /* ---------------------------------------------------------------- */
    {
      id: "fight", title: "Your turn in a fight", mins: 3,
      steps: [
        { say: "<p>Fights go in turns. At the start, everyone rolls <b>initiative</b> to set the order.</p>" +
               "<p>On your turn you get:</p>" +
               "<ul><li><b>A move.</b> Run, climb, jump, up to your speed.</li><li><b>One action.</b> Attack, cast a spell, or anything else you can think of.</li></ul>" +
               "<p>Some heroes also get a small <b>bonus action</b>. Your sheet tells you if you have one.</p>" },
        { ask: "<p>It's your turn. A bandit is on a balcony above the stage. What can you do?</p>",
          options: [
            { t: "Climb the curtain and attack him.", good: true, why: "Yes. That's a move and an action." },
            { t: "Throw something at him.", good: true, why: "Yes. Most heroes have something to throw or shoot." },
            { t: "Cut the rope so a sandbag drops on him.", good: true, why: "Yes! That isn't on your sheet, and that's fine. Tell the DM your idea and they'll tell you what to roll." }
          ] },
        { say: "<p><b>How to attack:</b></p>" +
               "<ol><li>Roll d20 + your attack bonus. Say the total.</li><li>The DM tells you if it hits.</li><li>If it hits, roll your damage.</li></ol>" +
               "<p>And remember: <b>nobody dies in this game.</b> At 0 HP you're knocked out, and you wake up when the fight ends. So be brave.</p>" +
               "<p>Now try a fight. You and a teammate against two bandits.</p>" },
        { fight: "player" },
        { say: "<p>That's a whole fight. You rolled initiative, picked a target, rolled to hit, and rolled damage.</p>" +
               "<p>In the real game your sheet does the adding for you. Tap the attack, say the number.</p>" }
      ]
    },
    /* ---------------------------------------------------------------- */
    {
      id: "team", title: "Being a great teammate", mins: 1,
      steps: [
        { say: "<p>The best players make the game more fun for everyone at the table. Three habits:</p>" +
               "<ul><li><b>Share the spotlight.</b> Everybody gets a turn to shine.</li>" +
               "<li><b>Build on ideas.</b> \"Yes, and...\" beats \"No, but...\"</li>" +
               "<li><b>Plan while you wait.</b> When it isn't your turn, work out your next move.</li></ul>" },
        { ask: "<p>Your teammate is working out a careful plan. You want to do something <b>now</b>.</p>",
          options: [
            { t: "Say: \"While you work that out, can I go distract the guard?\"", good: true, why: "You get your action, and their plan gets a head start. Everybody wins." },
            { t: "Charge in without saying anything.", good: false, why: "Bold! But you just flattened your teammate's plan. Tell the table first." },
            { t: "Sit there and wait until you're asked.", good: false, why: "Don't wait to be asked. Tell the DM what your hero is up to." }
          ] },
        { ask: "<p>You had a plan. Your teammate just did something wild, and now the plan is wrecked.</p>",
          options: [
            { t: "Use it: \"OK, new plan. While everyone's looking at them, I...\"", good: true, why: "The best plans bend. Chaos makes a great distraction." },
            { t: "Tell them they ruined everything.", good: false, why: "It's a story, not a test. Wrecked plans make the best stories." },
            { t: "Ask the DM to undo it.", good: false, why: "What happened, happened. Work with it." }
          ] }
      ]
    },
    /* ---------------------------------------------------------------- */
    {
      id: "help", title: "Quick help", mins: 1,
      steps: [
        { say: "<p>Stuck during the game? Here's what to do. You can open this any time from the start page.</p>" },
        { cheats: true }
      ]
    }
  ],

  /* [ "When this happens", "Do this" ] */
  cheats: [
    ["It's my turn in a fight.", "Move, then do one action. Say what you do, then roll."],
    ["I don't know what to do.", "Ask the DM: \"What do I see?\" Or look at \"Things you can do\" on your sheet."],
    ["I want to do something that isn't on my sheet.", "Just say it. The DM will tell you what to roll."],
    ["The DM asked for a roll.", "Tap the skill on your sheet. Say the total out loud."],
    ["I have advantage.", "Roll two d20s and keep the higher one."],
    ["I got hurt.", "Take the damage off your HP. The DM can fix it if it's wrong."],
    ["I'm at 0 HP.", "You're knocked out, not dead. You wake up with 1 HP when a friend heals you or the fight ends."],
    ["I used a spell or a power.", "Tap one of its circles so you remember it's used."],
    ["I have an idea, but it isn't my turn.", "Hold that thought and plan your move. Your turn is coming."]
  ]
};
