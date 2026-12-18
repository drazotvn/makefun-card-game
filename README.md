# Sigilfall — Duel of Four Suits

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/drazotvn/makefun-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/drazotvn/makefun-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Entry for the make.fun bounty **"Make the best card game"**:
https://make.fun/bounty/best-card-game-20261218-0000

A turn-based card duel against three Keepers, built around one idea:
**the opponent's next turn is promised face-up.** The intent banner shows
exactly what she will play — total damage, poison, guard, mending — and she
keeps her word, card by card. Every hand becomes a counter-play puzzle:
shield the heavy hit, burst her before she mends, or ignore a quiet turn and
set up a combo.

## How to play

- You duel with a 5-card hand drawn from a 29-card deck; each Keeper has
  her own suit-leaning deck and 5-card hand.
  Energy refills each turn (3, growing to 6); unspent energy is lost.
- **Resonance:** the 2nd card of the same suit in one turn gains **+3 power**
  to its first number. Sequencing a cheap Spark Jab before Pyre Lance turns
  9 damage into 12.
- **Shield** absorbs damage and persists (cap 24). **Poison** ticks at the
  start of the victim's turn, ignores shield, then fades by 1.
- Four suits, 19 original cards: ▲ Ember (damage), ● Tide (mend & draw),
  ◆ Thorn (poison & guard), ★ Star (energy & burst) — six effect kinds:
  damage, shield, heal, poison, draw, energy.
- Three duels, one health bar (38 HP, +14 mend between duels): the Ember
  Keeper races you (24 HP), the Thorn Keeper poisons you (28 HP), the Star
  Keeper saves for Comet Fall (34 HP). Each plans her turn with her own
  personality weights — and telegraphs it.
- Score pays for damage dealt, resonances, duels won, speed, and leftover
  health.

**Controls:** click a card or press **1–7** to play · **Enter/Space** end
turn / continue · **R** restart · **M** mute · **H** help. Procedural
WebAudio throughout — card slides, hits, shield chimes, a quiet table pad.

## Run it

Static files, no build step, fully offline:

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html`.

Hand-in build (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot poses live at `?shot=cover|title|win|lose`.

## Layout

- `game/index.html`, `game/style.css` — the 1280×720 candle-lit table.
- `game/src/cards.js` — four suits, 19 cards, deck recipes, Keeper roster.
- `game/src/state.js` — rules core: turns, energy, resonance, poison, score.
- `game/src/ai.js` — Keeper planning (greedy sequence search) + intent text.
- `game/src/render.js` — cards, hands, bars, intent banner, floaters, sparks.
- `game/src/audio.js` — procedural WebAudio SFX and pad.
- `game/src/input.js` — keyboard map.
- `game/src/shots.js` — deterministic screenshot states.
- `game/src/main.js` — turn-loop conductor and play animations.
- `main.ts` / `serve.ts` — hand-in build and local server (Node stdlib only).
- `vendor/makefun-game.ts` — vendored make.fun dossier library (from the kit).

MIT licensed. All names, cards, art (CSS-drawn) and sounds are original.
