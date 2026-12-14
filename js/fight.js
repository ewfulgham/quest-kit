/* =====================================================================
   FIGHT: turn order, shared by the DM tool and the player app.
   The DM tool writes the fight; everyone reads it:
     combat  { on, started, round, cur, order: { id: { name, hero?, init, out? } } }
       id     "h_" + player uid for a hero, "m_" + key for a monster
       hero   the player's uid (heroes only)
       init   the initiative roll, or null while a player hasn't rolled
       out    a monster at 0 HP (heroes at 0 HP are worked out from hp/)
       cur    whose turn it is (an id), null before the first turn
   ===================================================================== */
(function () {
  "use strict";
  // Highest initiative first. Ties: heroes before monsters, then by name.
  // No initiative yet: at the bottom.
  function order(c) {
    var o = (c && c.order) || {};
    return Object.keys(o).filter(function (k) { return o[k] && typeof o[k].name === "string"; }).map(function (k) {
      return { id: k, name: o[k].name, hero: typeof o[k].hero === "string" ? o[k].hero : null,
               init: typeof o[k].init === "number" && isFinite(o[k].init) ? o[k].init : null, out: !!o[k].out };
    }).sort(function (a, b) {
      var ai = a.init === null ? -999 : a.init, bi = b.init === null ? -999 : b.init;
      return bi - ai || (b.hero ? 1 : 0) - (a.hero ? 1 : 0) || a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1);
    });
  }
  // Who acts after `cur`: skips anyone with no initiative yet, out of the
  // fight, or who canAct(entry) says can't (a knocked-out hero).
  // Returns { id, wrapped } (wrapped = a new round starts) or null.
  function next(list, cur, canAct) {
    var n = list.length, start = -1, i, step;
    for (i = 0; i < n; i++) if (list[i].id === cur) start = i;
    for (step = 1; step <= n; step++) {
      i = start < 0 ? step - 1 : (start + step) % n;
      var e = list[i];
      if (e.init !== null && !e.out && (!canAct || canAct(e))) return { id: e.id, wrapped: start >= 0 && i <= start };
    }
    return null;
  }
  OP.Fight = { order: order, next: next };
})();
