"use strict";
/* The Ember Warden AI: plays cards, casts spells, and attacks with simple
   heuristics that sharpen with difficulty. One action per step so the
   player can watch the turn unfold. */

function aiPickTargetForSpell(game, card) {
  const me = game.enemy, foe = game.player;
  if (card.target === "ally-minion") {
    if (me.board.length === 0) return null;
    const best = me.board.slice().sort((a, b) => (b.atk + b.hp) - (a.atk + a.hp))[0];
    return { side: "enemy", uid: best.uid };
  }
  if (card.target === "any") {
    const amount = card.effect === "damage-3" ? 3 : 2;
    // Lethal on the hero first.
    if (foe.life <= amount) return { side: "player", hero: true };
    // Remove the most threatening minion it can kill.
    const killable = foe.board.filter((m) => m.hp <= amount)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && (killable.atk >= 3 || game.difficulty !== "squire")) {
      return { side: "player", uid: killable.uid };
    }
    // Otherwise chip the hero (Squire wastes it more often).
    if (game.difficulty === "squire" && Math.random() < 0.4 && foe.board.length) {
      const any = foe.board[Math.floor(Math.random() * foe.board.length)];
      return { side: "player", uid: any.uid };
    }
    return { side: "player", hero: true };
  }
  return null;
}

function aiShouldCastNow(game, card) {
  const me = game.enemy, foe = game.player;
  switch (card.effect) {
    case "flame-wave": return foe.board.length >= 2 || foe.board.some((m) => m.atk >= 4);
    case "bloom": return me.life <= me.maxLife - 4 || me.hand.length <= 2;
    case "buff-all-2": return me.board.length >= 2;
    case "buff-3": case "surge": return me.board.length >= 1;
    default: return true;
  }
}

/* Returns a function performing the next AI action, or null when done. */
function aiNextAction(game) {
  const me = game.enemy, foe = game.player;
  if (game.screen !== "playing" || game.activeSide !== "enemy") return null;

  // 1) Play the most expensive affordable card that makes sense now.
  const playable = me.hand
    .filter((c) => canPlayCard(game, "enemy", c) && aiShouldCastNow(game, c))
    .sort((a, b) => b.cost - a.cost);
  if (playable.length > 0) {
    const pick = game.difficulty === "squire" && playable.length > 1 && Math.random() < 0.35
      ? playable[Math.floor(Math.random() * playable.length)]
      : playable[0];
    return () => {
      const target = pick.target ? aiPickTargetForSpell(game, pick) : null;
      if (pick.target && !target) { me.hand = me.hand.filter((c) => c.uid !== pick.uid); me.discard.push(pick); return; }
      playCard(game, "enemy", pick.uid, target);
    };
  }

  // 2) Attack with each ready minion.
  const attacker = me.board.find((m) => m.ready && !m.attacked && m.atk > 0);
  if (attacker) {
    return () => aiAttackWith(game, attacker);
  }
  return null;
}

function aiAttackWith(game, attacker) {
  const foe = game.player;
  const legal = legalAttackTargets(game, "enemy");
  const heroTarget = legal.find((t) => t.hero);
  const minionTargets = legal.filter((t) => !t.hero)
    .map((t) => foe.board.find((m) => m.uid === t.uid)).filter(Boolean);

  // Lethal: everything goes face.
  const totalReady = game.enemy.board.filter((m) => m.ready && !m.attacked)
    .reduce((s, m) => s + m.atk, 0);
  if (heroTarget && totalReady >= foe.life) {
    attackWith(game, "enemy", attacker.uid, heroTarget);
    return;
  }
  // Favorable trade: kill a minion and survive, or trade up in attack.
  const goodTrade = minionTargets
    .filter((m) => m.hp <= attacker.atk && (m.atk < attacker.hp || m.atk > attacker.atk))
    .sort((a, b) => b.atk - a.atk)[0];
  if (goodTrade && game.difficulty !== "squire") {
    attackWith(game, "enemy", attacker.uid, { side: "player", uid: goodTrade.uid });
    return;
  }
  // Must clear a Guard even at a loss when it blocks lethal-ish pressure.
  if (!heroTarget && minionTargets.length > 0) {
    const guard = minionTargets.sort((a, b) => a.hp - b.hp)[0];
    attackWith(game, "enemy", attacker.uid, { side: "player", uid: guard.uid });
    return;
  }
  // Squire sometimes trades badly; Knight/Warden mostly go face.
  if (game.difficulty === "squire" && minionTargets.length && Math.random() < 0.45) {
    const any = minionTargets[Math.floor(Math.random() * minionTargets.length)];
    attackWith(game, "enemy", attacker.uid, { side: "player", uid: any.uid });
    return;
  }
  if (heroTarget) attackWith(game, "enemy", attacker.uid, heroTarget);
}
