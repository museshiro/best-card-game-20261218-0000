"use strict";
/* Sigilfall boot + input: mouse clicks, keyboard, AI turn pacing,
   and deterministic ?scene= showcase states for screenshots. */

const game = createGame("knight");
let aiTimer = null;

function refresh(sound) {
  render(game);
  if (sound) sound();
  if (game.screen === "over") {
    if (game.winner === "player") SoundFX.victory(); else SoundFX.defeat();
  }
}

function onBeginDuelClicked() {
  SoundFX.ensureContext();
  startDuel(game);
  refresh(() => SoundFX.turn());
}

function onRestartClicked() {
  if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
  game.aiBusy = false;
  startDuel(game);
  refresh(() => SoundFX.turn());
}

function toggleMute() {
  SoundFX.muted = !SoundFX.muted;
  render(game);
}

function onHandCardClicked(cardUid) {
  if (game.screen !== "playing" || game.activeSide !== "player" || game.aiBusy) return;
  const card = game.player.hand.find((c) => c.uid === cardUid);
  if (!card || !canPlayCard(game, "player", card)) { SoundFX.hurt(); return; }
  game.selectedAttackerUid = null;
  if (card.target) {
    game.pendingSpellUid = game.pendingSpellUid === cardUid ? null : cardUid;
    game.banner = game.pendingSpellUid ? `Choose a target for ${card.name} ✦` : "Your turn";
    refresh(() => SoundFX.click());
    return;
  }
  game.pendingSpellUid = null;
  if (playCard(game, "player", cardUid, null)) {
    refresh(() => (card.kind === "minion" ? SoundFX.summon() : SoundFX.playCard()));
  }
}

function resolvePlayerTarget(target) {
  if (game.pendingSpellUid) {
    const card = game.player.hand.find((c) => c.uid === game.pendingSpellUid);
    if (card && isTargetable(game, target)) {
      game.pendingSpellUid = null;
      game.banner = "Your turn";
      if (playCard(game, "player", card.uid, target)) refresh(() => SoundFX.playCard());
      return true;
    }
    return false;
  }
  if (game.selectedAttackerUid && isTargetable(game, target)) {
    if (attackWith(game, "player", game.selectedAttackerUid, target)) {
      refresh(() => SoundFX.attack());
    }
    return true;
  }
  return false;
}

function onMinionClicked(side, uid) {
  if (game.screen !== "playing" || game.activeSide !== "player" || game.aiBusy) return;
  if (resolvePlayerTarget({ side, uid })) return;
  if (side === "player") {
    const minion = game.player.board.find((m) => m.uid === uid);
    if (minion && minion.ready && !minion.attacked) {
      game.selectedAttackerUid = game.selectedAttackerUid === uid ? null : uid;
      game.pendingSpellUid = null;
      game.banner = game.selectedAttackerUid
        ? `${minion.name} ready — click an enemy to attack ⚔` : "Your turn";
      refresh(() => SoundFX.click());
    }
  }
}

function onHeroClicked(side) {
  if (game.screen !== "playing" || game.activeSide !== "player" || game.aiBusy) return;
  resolvePlayerTarget({ side, hero: true });
}

function onEndTurnClicked() {
  if (game.screen !== "playing" || game.activeSide !== "player" || game.aiBusy) return;
  endTurn(game);
  refresh(() => SoundFX.turn());
  runAiTurn();
}

/* Pace the Warden's actions so the player can follow each play. */
function runAiTurn() {
  game.aiBusy = true;
  const step = () => {
    if (game.screen !== "playing" || game.activeSide !== "enemy") {
      game.aiBusy = false;
      render(game);
      return;
    }
    const action = aiNextAction(game);
    if (!action) {
      endTurn(game);
      game.aiBusy = false;
      refresh(() => SoundFX.turn());
      return;
    }
    action();
    render(game);
    SoundFX.playCard();
    aiTimer = setTimeout(step, 750);
  };
  aiTimer = setTimeout(step, 650);
}

document.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (key === "h") { game.helpOpen = !game.helpOpen; render(game); return; }
  if (key === "m") { toggleMute(); return; }
  if (key === "escape") {
    game.helpOpen = false;
    game.pendingSpellUid = null;
    game.selectedAttackerUid = null;
    render(game);
    return;
  }
  if (game.screen === "title" && (key === "enter" || key === " ")) { onBeginDuelClicked(); return; }
  if (game.screen === "over" && key === "r") { onBeginDuelClicked(); return; }
  if (game.screen !== "playing") return;
  if (key === "r") { onRestartClicked(); return; }
  if (key === "e") { onEndTurnClicked(); return; }
  const index = Number(key) - 1;
  if (index >= 0 && index < game.player.hand.length) {
    onHandCardClicked(game.player.hand[index].uid);
  }
});

/* ---------- deterministic showcase scenes (?scene=...) ----------
   Real game state rendered by the real code — used for screenshots. */
function placeOnBoard(side, cardId, patch) {
  const card = makeCardInstance(cardId);
  Object.assign(card, patch || {});
  card.ready = true;
  game[side].board.push(card);
  return card;
}
function giveHandCard(side, cardId) {
  const card = makeCardInstance(cardId);
  game[side].hand.push(card);
  return card;
}

function setupShowcaseScene(scene) {
  startDuel(game);
  game.turn = 7;
  game.player.life = 14; game.player.maxEnergy = 7; game.player.energy = 5;
  game.enemy.life = 9; game.enemy.maxEnergy = 7; game.enemy.energy = 2;
  game.player.hand = []; game.enemy.hand = [];
  game.player.board = []; game.enemy.board = [];
  game.log = [
    "You summon Pyre Knight (4/5).",
    "Pyre Knight hits The Ember Warden for 1. (9 life)",
    "The Ember Warden casts Soul Drain.",
    "Shade Stalker attacks Thorn Warden.",
    "You cast Gilded Insight and draw 2.",
    "Turn 7 — your move. Finish him!",
  ];
  game.banner = "Your turn — 5 energy · Warden at 9 ♥";

  placeOnBoard("enemy", "thorn-warden", { hp: 4 });
  placeOnBoard("enemy", "shade-stalker", {});
  placeOnBoard("enemy", "vault-golem", { hp: 5 });
  placeOnBoard("enemy", "ash-lancer", { hp: 1 });
  placeOnBoard("player", "pyre-knight", {});
  placeOnBoard("player", "elder-stag", { hp: 6 });
  placeOnBoard("player", "coin-squire", { hp: 2 });
  placeOnBoard("player", "sun-champion", { hp: 5 });

  for (const id of ["searing-bolt", "cinder-imp", "overgrowth", "ember-dragon", "bloom-ritual"]) {
    giveHandCard("player", id);
  }
  for (let i = 0; i < 4; i++) giveHandCard("enemy", "cinder-imp");
  game.player.deck = game.player.deck.slice(0, 11);
  game.enemy.deck = game.enemy.deck.slice(0, 9);
  game.player.discard = [makeCardInstance("moss-sprite"), makeCardInstance("umbral-surge")];
  game.enemy.discard = [makeCardInstance("gilded-insight")];
  game.stats = { cardsPlayed: 11, damageDealt: 17, minionsSummoned: 6 };

  if (scene === "table") {
    // Show the interaction state: Sun Champion selected, ready to strike.
    const champion = game.player.board.find((m) => m.id === "sun-champion");
    if (champion) game.selectedAttackerUid = champion.uid;
    game.banner = "Sun Champion ready — click an enemy to attack ⚔";
  } else if (scene === "win") {
    game.enemy.life = 0;
    game.screen = "over"; game.winner = "player"; game.banner = "Victory!";
  } else if (scene === "loss") {
    game.player.life = 0; game.enemy.life = 9;
    game.screen = "over"; game.winner = "enemy"; game.banner = "Defeat";
  } else if (scene === "title") {
    game.screen = "title";
    game.banner = "Sigilfall";
  }
}

function boot() {
  const scene = new URLSearchParams(window.location.search).get("scene");
  if (scene && ["title", "table", "win", "loss"].includes(scene)) {
    setupShowcaseScene(scene);
  } else {
    // Title screen over a living demo table.
    setupShowcaseScene("title");
  }
  render(game);
}

boot();
