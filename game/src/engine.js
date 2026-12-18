"use strict";
/* Sigilfall duel engine: state, turn flow, playing cards, combat, effects.
   Rendering (render.js) and the Warden AI (ai.js) sit on top of this. */

const DIFFICULTIES = {
  squire: { label: "Squire", wardenLife: 18, blurb: "A gentle first duel. The Warden holds back." },
  knight: { label: "Knight", wardenLife: 20, blurb: "An even duel at the Ember Court." },
  warden: { label: "Warden", wardenLife: 24, blurb: "The Ember Warden at full strength, extra card in hand." },
};

const HAND_LIMIT = 8;
const BOARD_LIMIT = 7;

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeDuelist(name, title, life) {
  return {
    name, title, life, maxLife: life,
    energy: 0, maxEnergy: 0, fatigue: 0,
    deck: shuffled(buildDeckRecipe()).map(makeCardInstance),
    hand: [], board: [], discard: [],
  };
}

function createGame(difficulty) {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.knight;
  const game = {
    screen: "title", // title | playing | over
    difficulty,
    turn: 1,
    activeSide: "player",
    player: makeDuelist("You", "Challenger of the Court", 20),
    enemy: makeDuelist("The Ember Warden", "Keeper of the Sigils", diff.wardenLife),
    selectedAttackerUid: null,
    pendingSpellUid: null,
    log: [],
    banner: "",
    winner: null,
    stats: { cardsPlayed: 0, damageDealt: 0, minionsSummoned: 0 },
    flash: {}, // uid-or-hero -> "hit" | "heal" | "buff", cleared after render
    floaters: [], // {anchor, text, kind}
    helpOpen: false,
    aiBusy: false,
  };
  return game;
}

function otherSide(side) { return side === "player" ? "enemy" : "player"; }

function addLog(game, line) {
  game.log.push(line);
  if (game.log.length > 40) game.log.shift();
}

function startDuel(game) {
  const fresh = createGame(game.difficulty);
  Object.assign(game, fresh);
  game.screen = "playing";
  for (let i = 0; i < 4; i++) { drawCard(game, "player", true); drawCard(game, "enemy", true); }
  if (game.difficulty === "warden") drawCard(game, "enemy", true);
  addLog(game, "The duel begins. Bring the Warden to 0 life!");
  beginTurn(game, "player", true);
}

function drawCard(game, side, silent) {
  const d = game[side];
  if (d.deck.length === 0) {
    d.fatigue += 1;
    damageHero(game, side, d.fatigue, "Fatigue");
    if (!silent) addLog(game, `${d.name} is out of cards — fatigue ${d.fatigue}!`);
    return null;
  }
  const card = d.deck.pop();
  if (d.hand.length >= HAND_LIMIT) {
    d.discard.push(card);
    if (!silent) addLog(game, `${d.name}'s hand is full — ${card.name} burns away.`);
    return null;
  }
  d.hand.push(card);
  return card;
}

function beginTurn(game, side, isFirstTurn) {
  const d = game[side];
  game.activeSide = side;
  game.selectedAttackerUid = null;
  game.pendingSpellUid = null;
  d.maxEnergy = Math.min(10, d.maxEnergy + 1);
  d.energy = d.maxEnergy;
  for (const m of d.board) { m.ready = true; m.attacked = false; m.justPlayed = false; }
  if (!isFirstTurn) drawCard(game, side);
  game.banner = side === "player" ? `Your turn — ${d.energy} energy` : "The Warden's turn";
  checkGameOver(game);
}

function endTurn(game) {
  if (game.screen !== "playing") return;
  game.selectedAttackerUid = null;
  game.pendingSpellUid = null;
  if (game.activeSide === "player") {
    beginTurn(game, "enemy");
  } else {
    game.turn += 1;
    beginTurn(game, "player");
  }
}

/* ---------- damage / healing / death ---------- */

function damageHero(game, side, amount, sourceName) {
  if (amount <= 0) return;
  const d = game[side];
  d.life -= amount;
  game.flash[side + "-hero"] = "hit";
  game.floaters.push({ anchor: side + "-hero", text: "-" + amount, kind: "damage" });
  if (side === "enemy") game.stats.damageDealt += amount;
  if (sourceName) addLog(game, `${sourceName} hits ${d.name} for ${amount}. (${Math.max(0, d.life)} life)`);
  checkGameOver(game);
}

function healHero(game, side, amount) {
  const d = game[side];
  const healed = Math.min(amount, d.maxLife - d.life);
  if (healed <= 0) return 0;
  d.life += healed;
  game.flash[side + "-hero"] = "heal";
  game.floaters.push({ anchor: side + "-hero", text: "+" + healed, kind: "heal" });
  return healed;
}

function damageMinion(game, side, minion, amount) {
  minion.hp -= amount;
  game.flash[minion.uid] = "hit";
  game.floaters.push({ anchor: minion.uid, text: "-" + amount, kind: "damage" });
  if (minion.hp <= 0) {
    const d = game[side];
    d.board = d.board.filter((m) => m.uid !== minion.uid);
    d.discard.push(minion);
    addLog(game, `${minion.name} is destroyed.`);
    if (game.selectedAttackerUid === minion.uid) game.selectedAttackerUid = null;
  }
}

function checkGameOver(game) {
  if (game.screen !== "playing") return;
  if (game.enemy.life <= 0) {
    game.screen = "over"; game.winner = "player";
    game.banner = "Victory!";
    addLog(game, "The Ember Warden falls. The court is yours!");
  } else if (game.player.life <= 0) {
    game.screen = "over"; game.winner = "enemy";
    game.banner = "Defeat";
    addLog(game, "Your sigil shatters. The Warden keeps the court.");
  }
}

/* ---------- playing cards ---------- */

function canPlayCard(game, side, card) {
  const d = game[side];
  if (game.screen !== "playing" || game.activeSide !== side) return false;
  if (card.cost > d.energy) return false;
  if (card.kind === "minion" && d.board.length >= BOARD_LIMIT) return false;
  if (card.target === "ally-minion" && d.board.length === 0) return false;
  return true;
}

/* Play a card from hand. For targeted spells, `target` is
   {side, uid} for a minion or {side, hero:true}. Returns true on success. */
function playCard(game, side, cardUid, target) {
  const d = game[side];
  const at = d.hand.findIndex((c) => c.uid === cardUid);
  if (at < 0) return false;
  const card = d.hand[at];
  if (!canPlayCard(game, side, card)) return false;
  if (card.target && !target) return false; // needs a chosen target first
  d.hand.splice(at, 1);
  d.energy -= card.cost;
  if (side === "player") game.stats.cardsPlayed += 1;

  if (card.kind === "minion") {
    card.justPlayed = true;
    card.ready = card.keywords.includes("charge");
    d.board.push(card);
    if (side === "player") game.stats.minionsSummoned += 1;
    addLog(game, `${d.name} summons ${card.name} (${card.atk}/${card.hp}).`);
    if (card.effect) resolveCardEffect(game, side, card, target);
  } else {
    addLog(game, `${d.name} casts ${card.name}.`);
    resolveCardEffect(game, side, card, target);
    d.discard.push(card);
  }
  checkGameOver(game);
  return true;
}

function resolveTargetMinion(game, target) {
  if (!target || target.hero) return null;
  return game[target.side].board.find((m) => m.uid === target.uid) || null;
}

function resolveCardEffect(game, side, card, target) {
  const foe = otherSide(side);
  const me = game[side];
  switch (card.effect) {
    case "ping-hero": damageHero(game, foe, 1, card.name); break;
    case "ping-hero-2": damageHero(game, foe, 2, card.name); break;
    case "mend-2": healHero(game, side, 2); break;
    case "draw-1": drawCard(game, side); break;
    case "draw-2": drawCard(game, side); drawCard(game, side); break;
    case "bloom": healHero(game, side, 6); drawCard(game, side); break;
    case "flame-wave":
      for (const m of game[foe].board.slice()) damageMinion(game, foe, m, 3);
      addLog(game, `${card.name} scorches the enemy board for 3.`);
      break;
    case "damage-3":
    case "drain-2": {
      const amount = card.effect === "damage-3" ? 3 : 2;
      const minion = resolveTargetMinion(game, target);
      if (minion) { damageMinion(game, target.side, minion, amount); addLog(game, `${card.name} hits ${minion.name} for ${amount}.`); }
      else if (target) damageHero(game, target.side, amount, card.name);
      if (card.effect === "drain-2") healHero(game, side, 2);
      break;
    }
    case "buff-3": {
      const minion = resolveTargetMinion(game, target);
      if (minion) {
        minion.atk += 3; minion.hp += 3; minion.maxHp += 3;
        if (!minion.keywords.includes("guard")) minion.keywords.push("guard");
        game.flash[minion.uid] = "buff";
        game.floaters.push({ anchor: minion.uid, text: "+3/+3", kind: "buff" });
        addLog(game, `${minion.name} grows to ${minion.atk}/${minion.hp} with Guard.`);
      }
      break;
    }
    case "buff-all-2":
      for (const m of me.board) {
        m.atk += 2; m.hp += 2; m.maxHp += 2;
        game.flash[m.uid] = "buff";
        game.floaters.push({ anchor: m.uid, text: "+2/+2", kind: "buff" });
      }
      addLog(game, `${card.name} empowers the whole board (+2/+2).`);
      break;
    case "surge": {
      const minion = resolveTargetMinion(game, target);
      if (minion) {
        minion.atk += 2;
        if (!minion.keywords.includes("charge")) minion.keywords.push("charge");
        if (!minion.attacked) minion.ready = true;
        game.flash[minion.uid] = "buff";
        game.floaters.push({ anchor: minion.uid, text: "+2 ATK", kind: "buff" });
        addLog(game, `${minion.name} surges to ${minion.atk} attack with Charge.`);
      }
      break;
    }
    default: break;
  }
}

/* ---------- combat ---------- */

function guardMinions(game, side) {
  return game[side].board.filter((m) => m.keywords.includes("guard"));
}

/* Legal attack targets for `side`: enemy Guards if any, else everything. */
function legalAttackTargets(game, side) {
  const foe = otherSide(side);
  const guards = guardMinions(game, foe);
  if (guards.length > 0) return guards.map((m) => ({ side: foe, uid: m.uid }));
  return game[foe].board.map((m) => ({ side: foe, uid: m.uid }))
    .concat([{ side: foe, hero: true }]);
}

function attackWith(game, side, attackerUid, target) {
  const foe = otherSide(side);
  const attacker = game[side].board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.ready || attacker.attacked) return false;
  const legal = legalAttackTargets(game, side);
  const ok = legal.some((t) => t.hero === !!target.hero && (t.hero || t.uid === target.uid));
  if (!ok) return false;
  attacker.attacked = true;
  attacker.ready = false;
  game.selectedAttackerUid = null;

  const defender = resolveTargetMinion(game, target);
  if (defender) {
    addLog(game, `${attacker.name} attacks ${defender.name}.`);
    const back = defender.atk;
    damageMinion(game, foe, defender, attacker.atk);
    if (attacker.keywords.includes("lifesteal")) healHero(game, side, attacker.atk);
    if (game[side].board.includes(attacker)) damageMinion(game, side, attacker, back);
  } else {
    addLog(game, `${attacker.name} strikes ${game[foe].name} for ${attacker.atk}!`);
    damageHero(game, foe, attacker.atk, null);
    if (attacker.keywords.includes("lifesteal")) healHero(game, side, attacker.atk);
  }
  checkGameOver(game);
  return true;
}
