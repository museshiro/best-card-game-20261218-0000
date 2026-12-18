"use strict";
/* Sigilfall card pool: 22 unique cards across four sigil suits.
   Suits: ember ♠ (fire/aggro), verdant ♥ (growth/heal),
          gilded ♦ (wealth/draw), umbral ♣ (shadow/control).
   effect codes are interpreted by engine.js (resolveCardEffect). */

const SUITS = {
  ember:   { glyph: "♠", label: "Ember",   color: "#ff7a45" },
  verdant: { glyph: "♥", label: "Verdant", color: "#5fd68a" },
  gilded:  { glyph: "♦", label: "Gilded",  color: "#ffd166" },
  umbral:  { glyph: "♣", label: "Umbral",  color: "#b18cff" },
};

// kind: "minion" | "spell"; target: none | enemy | ally | any-minion | enemy-minion
const CARD_POOL = [
  // --- Ember ♠ ---
  { id: "cinder-imp",     name: "Cinder Imp",     suit: "ember",   kind: "minion", cost: 1, atk: 2, hp: 1, art: "♟", text: "Charge.", keywords: ["charge"] },
  { id: "ash-lancer",     name: "Ash Lancer",     suit: "ember",   kind: "minion", cost: 3, atk: 4, hp: 2, art: "♞", text: "Charge.", keywords: ["charge"] },
  { id: "pyre-knight",    name: "Pyre Knight",    suit: "ember",   kind: "minion", cost: 4, atk: 4, hp: 5, art: "♜", text: "Battlecry: deal 1 to the enemy hero.", effect: "ping-hero" },
  { id: "ember-dragon",   name: "Ember Dragon",   suit: "ember",   kind: "minion", cost: 8, atk: 8, hp: 8, art: "♛", text: "Battlecry: deal 3 to all enemy minions.", effect: "flame-wave" },
  { id: "searing-bolt",   name: "Searing Bolt",   suit: "ember",   kind: "spell",  cost: 2, art: "✦", text: "Deal 3 damage to any target.", effect: "damage-3", target: "any" },
  { id: "wildfire",       name: "Wildfire",       suit: "ember",   kind: "spell",  cost: 5, art: "☀", text: "Deal 3 damage to all enemy minions.", effect: "flame-wave" },

  // --- Verdant ♥ ---
  { id: "moss-sprite",    name: "Moss Sprite",    suit: "verdant", kind: "minion", cost: 1, atk: 1, hp: 3, art: "♟", text: "Battlecry: restore 2 life to your hero.", effect: "mend-2" },
  { id: "thorn-warden",   name: "Thorn Warden",   suit: "verdant", kind: "minion", cost: 3, atk: 2, hp: 6, art: "♜", text: "Guard.", keywords: ["guard"] },
  { id: "elder-stag",     name: "Elder Stag",     suit: "verdant", kind: "minion", cost: 5, atk: 5, hp: 7, art: "♞", text: "Guard. Lifesteal.", keywords: ["guard", "lifesteal"] },
  { id: "bloom-ritual",   name: "Bloom Ritual",   suit: "verdant", kind: "spell",  cost: 2, art: "❀", text: "Restore 6 life to your hero. Draw a card.", effect: "bloom" },
  { id: "overgrowth",     name: "Overgrowth",     suit: "verdant", kind: "spell",  cost: 3, art: "♣", text: "Give a friendly minion +3/+3 and Guard.", effect: "buff-3", target: "ally-minion" },

  // --- Gilded ♦ ---
  { id: "coin-squire",    name: "Coin Squire",    suit: "gilded",  kind: "minion", cost: 2, atk: 2, hp: 3, art: "♟", text: "Battlecry: draw a card.", effect: "draw-1" },
  { id: "vault-golem",    name: "Vault Golem",    suit: "gilded",  kind: "minion", cost: 4, atk: 3, hp: 7, art: "♜", text: "Guard.", keywords: ["guard"] },
  { id: "sun-champion",   name: "Sun Champion",   suit: "gilded",  kind: "minion", cost: 6, atk: 6, hp: 6, art: "♚", text: "Lifesteal.", keywords: ["lifesteal"] },
  { id: "gilded-insight", name: "Gilded Insight", suit: "gilded",  kind: "spell",  cost: 3, art: "♦", text: "Draw 2 cards.", effect: "draw-2" },
  { id: "royal-decree",   name: "Royal Decree",   suit: "gilded",  kind: "spell",  cost: 4, art: "⚜", text: "Give your minions +2/+2.", effect: "buff-all-2" },

  // --- Umbral ♣ ---
  { id: "shade-stalker",  name: "Shade Stalker",  suit: "umbral",  kind: "minion", cost: 2, atk: 3, hp: 2, art: "♝", text: "Lifesteal.", keywords: ["lifesteal"] },
  { id: "grave-keeper",   name: "Grave Keeper",   suit: "umbral",  kind: "minion", cost: 4, atk: 3, hp: 5, art: "♝", text: "Battlecry: draw a card.", effect: "draw-1" },
  { id: "night-revenant", name: "Night Revenant", suit: "umbral",  kind: "minion", cost: 7, atk: 7, hp: 7, art: "♛", text: "Charge. Lifesteal.", keywords: ["charge", "lifesteal"] },
  { id: "soul-drain",     name: "Soul Drain",     suit: "umbral",  kind: "spell",  cost: 3, art: "☾", text: "Deal 2 to any target. Restore 2 life.", effect: "drain-2", target: "any" },
  { id: "umbral-surge",   name: "Umbral Surge",   suit: "umbral",  kind: "spell",  cost: 1, art: "✧", text: "Give a friendly minion +2 attack and Charge.", effect: "surge", target: "ally-minion" },
  { id: "court-executioner", name: "Court Executioner", suit: "umbral", kind: "minion", cost: 5, atk: 5, hp: 4, art: "♞", text: "Battlecry: deal 2 to the enemy hero.", effect: "ping-hero-2" },
];

const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

/* A 30-card deck: two copies of most cards, one of the two finishers,
   trimmed to an even mana curve so games end in 5-10 minutes. */
function buildDeckRecipe() {
  const recipe = [];
  for (const card of CARD_POOL) {
    const copies = card.cost >= 7 ? 1 : 2;
    for (let i = 0; i < copies; i++) recipe.push(card.id);
  }
  // 22 cards -> 40 with doubles; trim the priciest duplicates down to 30.
  const trimmed = recipe.slice();
  const dropOrder = ["wildfire", "royal-decree", "elder-stag", "sun-champion",
    "court-executioner", "pyre-knight", "grave-keeper", "vault-golem",
    "gilded-insight", "soul-drain"];
  for (const id of dropOrder) {
    if (trimmed.length <= 30) break;
    const at = trimmed.lastIndexOf(id);
    if (at >= 0) trimmed.splice(at, 1);
  }
  return trimmed.slice(0, 30);
}

let instanceCounter = 0;
function makeCardInstance(cardId) {
  const def = CARD_BY_ID[cardId];
  instanceCounter += 1;
  return {
    uid: "u" + instanceCounter,
    id: def.id, name: def.name, suit: def.suit, kind: def.kind,
    cost: def.cost, art: def.art, text: def.text,
    effect: def.effect || null, target: def.target || null,
    keywords: (def.keywords || []).slice(),
    atk: def.atk || 0, hp: def.hp || 0, maxHp: def.hp || 0,
    ready: false, attacked: false, justPlayed: false,
  };
}
