"use strict";
/* Sigilfall rendering: builds the whole table DOM from game state.
   Cards are large with big cost/attack/health numerals so the board
   stays readable even in a shrunken screenshot. */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function keywordBadges(card) {
  const wrap = el("div", "badges");
  for (const kw of card.keywords) {
    const label = { charge: "⚡ Charge", guard: "🛡 Guard", lifesteal: "♥ Lifesteal" }[kw] || kw;
    wrap.appendChild(el("span", "badge badge-" + kw, label));
  }
  return wrap;
}

/* One card face. size: "hand" (full text) | "board" (compact) | "showcase". */
function renderCardFace(card, size) {
  const suit = SUITS[card.suit];
  const node = el("div", `card card-${size} suit-${card.suit}`);
  node.dataset.uid = card.uid;

  const cost = el("div", "cost-gem", String(card.cost));
  cost.title = "Energy cost";
  node.appendChild(cost);
  node.appendChild(el("div", "card-suit", suit.glyph));
  node.appendChild(el("div", "card-name", card.name));

  const art = el("div", "card-art");
  art.appendChild(el("span", "card-art-glyph", card.art));
  art.appendChild(el("span", "card-art-suit", suit.glyph));
  node.appendChild(art);

  if (size !== "board") node.appendChild(el("div", "card-text", card.text));
  node.appendChild(keywordBadges(card));

  if (card.kind === "minion") {
    const stats = el("div", "card-stats");
    const atk = el("div", "stat stat-atk", "⚔ " + card.atk);
    const hp = el("div", "stat stat-hp" + (card.hp < card.maxHp ? " stat-hurt" : ""), "♥ " + card.hp);
    stats.append(atk, hp);
    node.appendChild(stats);
  } else {
    node.appendChild(el("div", "card-kind", "✦ SPELL ✦"));
  }
  return node;
}

function renderCardBack() {
  const node = el("div", "card-back");
  node.appendChild(el("div", "card-back-sigil", "♠♥"));
  node.appendChild(el("div", "card-back-sigil small", "♦♣"));
  return node;
}

function energyPips(duelist) {
  const wrap = el("div", "energy");
  wrap.title = `Energy ${duelist.energy} of ${duelist.maxEnergy}`;
  for (let i = 0; i < Math.max(duelist.maxEnergy, 1); i++) {
    wrap.appendChild(el("span", "pip" + (i < duelist.energy ? " pip-full" : ""), "◆"));
  }
  wrap.appendChild(el("span", "energy-num", `${duelist.energy}/${duelist.maxEnergy}`));
  return wrap;
}

function renderHeroBar(game, side) {
  const d = game[side];
  const bar = el("div", `hero-bar hero-${side}`);
  bar.dataset.anchor = side + "-hero";
  if (game.flash[side + "-hero"]) bar.classList.add("flash-" + game.flash[side + "-hero"]);

  const portrait = el("div", "portrait", side === "enemy" ? "♚" : "♞");
  const who = el("div", "hero-who");
  who.append(el("div", "hero-name", d.name), el("div", "hero-title", d.title));

  const life = el("div", "life-total" + (d.life <= 6 ? " life-low" : ""));
  life.append(el("span", "life-heart", "♥"), el("span", "life-num", String(Math.max(0, d.life))));
  life.title = "Life total";

  const piles = el("div", "piles");
  piles.append(
    el("span", "pile", `🂠 Deck ${d.deck.length}`),
    el("span", "pile", `✦ Discard ${d.discard.length}`),
    el("span", "pile", `🃏 Hand ${d.hand.length}`),
  );

  const targetable = isTargetable(game, { side, hero: true });
  if (targetable) bar.classList.add("targetable");
  bar.append(portrait, who, life, energyPips(d), piles);
  bar.addEventListener("click", () => onHeroClicked(side));
  appendFloaters(game, bar, side + "-hero");
  return bar;
}

function appendFloaters(game, parent, anchor) {
  for (const f of game.floaters.filter((x) => x.anchor === anchor)) {
    parent.appendChild(el("div", "floater floater-" + f.kind, f.text));
  }
}

function isTargetable(game, target) {
  if (game.screen !== "playing" || game.activeSide !== "player") return false;
  if (game.pendingSpellUid) {
    const card = game.player.hand.find((c) => c.uid === game.pendingSpellUid);
    if (!card) return false;
    if (card.target === "ally-minion") return target.side === "player" && !target.hero;
    if (card.target === "any") return true;
    return false;
  }
  if (game.selectedAttackerUid) {
    return legalAttackTargets(game, "player")
      .some((t) => t.hero === !!target.hero && (t.hero || t.uid === target.uid));
  }
  return false;
}

function renderBoardRow(game, side) {
  const d = game[side];
  const row = el("div", `board-row board-${side}`);
  if (d.board.length === 0) {
    row.appendChild(el("div", "board-empty",
      side === "enemy" ? "The Warden's champions will stand here" : "Your champions will stand here — play a minion card"));
  }
  for (const minion of d.board) {
    const node = renderCardFace(minion, "board");
    node.dataset.anchor = minion.uid;
    if (minion.justPlayed) node.classList.add("just-played");
    if (game.flash[minion.uid]) node.classList.add("flash-" + game.flash[minion.uid]);
    if (side === "player" && game.activeSide === "player" && minion.ready && !minion.attacked) {
      node.classList.add("ready");
    }
    if (side === "player" && minion.attacked) node.classList.add("spent");
    if (game.selectedAttackerUid === minion.uid) node.classList.add("selected");
    if (isTargetable(game, { side, uid: minion.uid })) node.classList.add("targetable");
    node.title = `${minion.name} — ${minion.text}`;
    node.addEventListener("click", (ev) => { ev.stopPropagation(); onMinionClicked(side, minion.uid); });
    appendFloaters(game, node, minion.uid);
    row.appendChild(node);
  }
  return row;
}

function renderEnemyHand(game) {
  const row = el("div", "enemy-hand");
  for (let i = 0; i < game.enemy.hand.length; i++) row.appendChild(renderCardBack());
  if (game.enemy.hand.length === 0) row.appendChild(el("div", "enemy-hand-empty", "Warden's hand is empty"));
  return row;
}

function renderPlayerHand(game) {
  const row = el("div", "player-hand");
  game.player.hand.forEach((card, index) => {
    const node = renderCardFace(card, "hand");
    node.style.setProperty("--tilt", `${(index - (game.player.hand.length - 1) / 2) * 1.6}deg`);
    const playable = canPlayCard(game, "player", card) && !game.aiBusy;
    node.classList.add(playable ? "playable" : "unplayable");
    if (game.pendingSpellUid === card.uid) node.classList.add("selected");
    node.appendChild(el("div", "hotkey", String(index + 1)));
    node.title = `${card.name} (cost ${card.cost}) — ${card.text}`;
    node.addEventListener("click", () => onHandCardClicked(card.uid));
    row.appendChild(node);
  });
  if (game.player.hand.length === 0) {
    row.appendChild(el("div", "hand-empty", "Your hand is empty — end the turn to draw."));
  }
  return row;
}

function renderSidebar(game) {
  const side = el("aside", "sidebar");
  side.appendChild(el("div", "side-logo", "SIGILFALL"));
  side.appendChild(el("div", "side-sub", "Duel of the Ember Court"));

  const phase = el("div", "phase-box");
  const phaseText = game.screen === "title" ? "Choose your duel"
    : game.screen === "over" ? (game.winner === "player" ? "Victory!" : "Defeat")
    : game.pendingSpellUid ? "Choose a target ✦"
    : game.selectedAttackerUid ? "Choose who to attack ⚔"
    : game.activeSide === "player" ? `Turn ${game.turn} — your move` : `Turn ${game.turn} — Warden moves…`;
  phase.append(el("div", "phase-label", "PHASE"), el("div", "phase-text", phaseText));
  phase.append(el("div", "phase-score",
    `♥ You ${Math.max(0, game.player.life)}  ·  Warden ${Math.max(0, game.enemy.life)} ♥`));
  side.appendChild(phase);

  const endBtn = el("button", "end-turn", game.activeSide === "player" ? "END TURN ▸" : "WARDEN…");
  endBtn.disabled = !(game.screen === "playing" && game.activeSide === "player" && !game.aiBusy);
  endBtn.addEventListener("click", () => onEndTurnClicked());
  side.appendChild(endBtn);

  const tools = el("div", "tool-row");
  const helpBtn = el("button", "tool", "？ Help (H)");
  helpBtn.addEventListener("click", () => { game.helpOpen = true; render(game); });
  const soundBtn = el("button", "tool", SoundFX.muted ? "🔇 Muted (M)" : "🔊 Sound (M)");
  soundBtn.addEventListener("click", () => toggleMute());
  const restartBtn = el("button", "tool", "↻ Restart (R)");
  restartBtn.addEventListener("click", () => onRestartClicked());
  tools.append(helpBtn, soundBtn, restartBtn);
  side.appendChild(tools);

  side.appendChild(el("div", "log-label", "DUEL LOG"));
  const log = el("div", "log");
  for (const line of game.log.slice(-9)) log.appendChild(el("div", "log-line", line));
  side.appendChild(log);

  const legend = el("div", "legend");
  legend.append(
    el("div", "", "⚡ Charge — attacks at once"),
    el("div", "", "🛡 Guard — must be attacked first"),
    el("div", "", "♥ Lifesteal — heals your hero"),
    el("div", "", "◆ Cost gem · ⚔ Attack · ♥ Health"),
  );
  side.appendChild(legend);
  return side;
}

function renderTitleOverlay(game) {
  const overlay = el("div", "overlay overlay-title");
  const panel = el("div", "title-panel");
  panel.appendChild(el("div", "title-sigils", "♠ ♥ ♦ ♣"));
  panel.appendChild(el("h1", "game-title", "SIGILFALL"));
  panel.appendChild(el("div", "game-subtitle", "— Duel of the Ember Court —"));
  panel.appendChild(el("p", "title-blurb",
    "A card duel on emerald felt. Summon sigil-bound champions, cast spells, " +
    "and bring The Ember Warden from 20 life to zero before he does the same to you."));

  const fan = el("div", "title-fan");
  for (const id of ["ember-dragon", "elder-stag", "sun-champion"]) {
    fan.appendChild(renderCardFace(makeCardInstance(id), "showcase"));
  }
  panel.appendChild(fan);

  const diffRow = el("div", "difficulty-row");
  for (const [key, diff] of Object.entries(DIFFICULTIES)) {
    const btn = el("button", "difficulty" + (game.difficulty === key ? " chosen" : ""));
    btn.append(el("span", "difficulty-name", diff.label),
               el("span", "difficulty-blurb", diff.blurb));
    btn.addEventListener("click", () => { game.difficulty = key; SoundFX.click(); render(game); });
    diffRow.appendChild(btn);
  }
  panel.appendChild(diffRow);

  const play = el("button", "begin-duel", "⚔  BEGIN THE DUEL  ⚔");
  play.addEventListener("click", () => onBeginDuelClicked());
  panel.appendChild(play);

  const how = el("button", "how-to", "How to play (H)");
  how.addEventListener("click", () => { game.helpOpen = true; render(game); });
  panel.appendChild(how);
  overlay.appendChild(panel);
  return overlay;
}

function renderGameOverOverlay(game) {
  const won = game.winner === "player";
  const overlay = el("div", "overlay overlay-over");
  const panel = el("div", "over-panel " + (won ? "over-win" : "over-loss"));
  panel.appendChild(el("div", "over-sigil", won ? "♛" : "☾"));
  panel.appendChild(el("h1", "over-title", won ? "VICTORY!" : "DEFEAT"));
  panel.appendChild(el("p", "over-blurb", won
    ? "The Ember Warden bows. The sigils of the court are yours, champion."
    : "Your sigil shatters on the felt. The Warden keeps his court — this time."));
  const stats = el("div", "over-stats");
  stats.append(
    el("span", "", `Turns: ${game.turn}`),
    el("span", "", `Cards played: ${game.stats.cardsPlayed}`),
    el("span", "", `Damage dealt: ${game.stats.damageDealt}`),
    el("span", "", `Final life: ♥ ${Math.max(0, game.player.life)} — ${Math.max(0, game.enemy.life)} ♥`),
  );
  panel.appendChild(stats);
  const rematch = el("button", "begin-duel", "↻  REMATCH");
  rematch.addEventListener("click", () => onBeginDuelClicked());
  panel.appendChild(rematch);
  const title = el("button", "how-to", "Back to title");
  title.addEventListener("click", () => { game.screen = "title"; render(game); });
  panel.appendChild(title);
  overlay.appendChild(panel);
  return overlay;
}

function renderHelpOverlay(game) {
  const overlay = el("div", "overlay overlay-help");
  const panel = el("div", "help-panel");
  panel.appendChild(el("h2", "", "How to play Sigilfall"));
  const lines = [
    "Goal: reduce The Ember Warden to 0 life before he reduces you to 0. Both start at 20 life (Warden difficulty: 24).",
    "Energy: each turn your max energy grows by 1 (up to 10) and refills. The ◆ gem on a card is its cost. Click a glowing card in your hand to play it; some spells then ask you to click a target.",
    "Attacking: minions wait a turn unless they have ⚡ Charge. Click a glowing minion, then click an enemy minion or the Warden. Attacker and defender deal their ⚔ attack to each other; ♥ is health.",
    "🛡 Guard minions must be attacked before anything behind them. ♥ Lifesteal heals your hero for damage dealt. Battlecry effects fire when a minion is played.",
    "Draw: you draw 1 card per turn. Hand limit 8, board limit 7. An empty deck deals growing fatigue damage, so every duel ends.",
    "Keys: 1–7 play hand cards · E end turn · R restart · H help · M mute · Esc cancel.",
  ];
  for (const line of lines) panel.appendChild(el("p", "help-line", line));
  const close = el("button", "begin-duel", "Back to the duel");
  close.addEventListener("click", () => { game.helpOpen = false; render(game); });
  panel.appendChild(close);
  overlay.appendChild(panel);
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) { game.helpOpen = false; render(game); }
  });
  return overlay;
}

function render(game) {
  const root = document.getElementById("stage");
  root.textContent = "";

  const table = el("main", "table");
  table.appendChild(renderEnemyHand(game));
  table.appendChild(renderHeroBar(game, "enemy"));
  table.appendChild(renderBoardRow(game, "enemy"));

  const divider = el("div", "divider");
  divider.append(el("span", "divider-line"), el("span", "banner", game.banner || "Sigilfall"), el("span", "divider-line"));
  table.appendChild(divider);

  table.appendChild(renderBoardRow(game, "player"));
  table.appendChild(renderHeroBar(game, "player"));
  table.appendChild(renderPlayerHand(game));

  root.append(table, renderSidebar(game));
  if (game.screen === "title") root.appendChild(renderTitleOverlay(game));
  if (game.screen === "over") root.appendChild(renderGameOverOverlay(game));
  if (game.helpOpen) root.appendChild(renderHelpOverlay(game));

  // Transient effects live for exactly one render.
  game.flash = {};
  game.floaters = [];
}
