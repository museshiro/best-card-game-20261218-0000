# Sigilfall — Duel of the Ember Court

[![Make the best card game](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Rank](https://make.fun/badge/best-card-game-20261218-0000/museshiro/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Reward](https://make.fun/badge/best-card-game-20261218-0000/museshiro/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Entry for the make.fun bounty: [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

An original, complete, offline card-duel game for the desktop browser. You are the
challenger at the Ember Court; across the emerald felt sits **The Ember Warden**.
Both duelists start at 20 life. Spend energy, summon sigil-bound champions, cast
spells, trade blows on the board — and bring the Warden's life to zero before
yours runs out.

![The duel table](screenshots/1-table.jpg)

## How to play

1. Pick a difficulty on the title screen — **Squire**, **Knight**, or **Warden** —
   then press **Begin the Duel**.
2. Each turn your maximum energy grows by 1 (up to 10) and refills, and you draw
   a card. Click a card in your hand to play it if you can pay its cost (the gem
   in the top-left corner). Some spells then ask you to click a target.
3. Minions wait a turn before attacking unless they have **Charge**. Click one of
   your ready (glowing) minions, then click an enemy minion or the Warden
   himself. Attacker and defender deal their attack to each other.
4. **Guard** minions must be attacked before anything behind them. **Lifesteal**
   heals your hero for the damage dealt. **Battlecry** effects fire when a minion
   is played.
5. Press **End Turn** (or `E`) and the Warden plays his hand and attacks back.
6. Reduce the Warden to 0 life to win; if you reach 0, the court keeps your
   sigil. Rematch instantly from the victory/defeat screen.

Keyboard: `1`–`7` play/select hand cards, `E` end turn, `R` restart, `H` help,
`M` mute, `Esc` cancel targeting / close help.

## Rules summary

- 20 life each (the Warden has 18/20/24 by difficulty), 30-card decks built from
  22 unique cards across four sigil suits (♠ Ember, ♥ Verdant, ♦ Gilded, ♣ Umbral).
- Hand limit 8, board limit 7 minions per side. Drawing from an empty deck deals
  escalating fatigue damage, so games always finish in about 5–10 minutes.
- The AI plays its cards, uses removal and healing spells, respects Guard, and
  chooses trades or face damage by difficulty.

## Run it

Open `game/index.html` in a desktop browser — no build step, no network, no
external assets (sound is synthesized with WebAudio). Or serve the folder with
any static server, e.g. `python3 -m http.server` inside `game/`.

Deterministic showcase states for screenshots: `game/index.html?scene=title`,
`?scene=table`, `?scene=win`, `?scene=loss`.

## Features

- Full duel loop: draw, energy curve, minions, targeted/instant spells, Guard,
  Charge, Lifesteal, Battlecries, fatigue, three AI difficulties.
- Animated table: deal/hover lifts, damage shake and floating numbers, turn
  banners, glowing playable/ready/targetable states, event log.
- Synthesized sound effects with mute; keyboard + mouse; help overlay.

## Layout

- `main.ts` — Node 22 entry: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `game/` — the static game (`index.html`, `style.css`, `src/*.js` split by
  concern: card pool, engine, AI, rendering, audio, input/boot).
- `screenshots/` — real renders of the game (table, title, victory, defeat).

## License

MIT — see [LICENSE](LICENSE).
