// ai.js — the Keepers' brains. A Keeper plans her whole next turn in advance
// (from the hand she holds and the energy she will have), and that plan is
// shown to the player as her INTENT before she acts. She then plays exactly
// those cards, in that order — the intent is a promise, so counter-play is
// real: shield the big hit, burst her before she mends, or race the poison.
//
// Planning is a greedy search over play orders (hands are ≤7 cards): every
// legal sequence is scored by what it does to the table, with personality
// weights per Keeper and a small random tie-break so she is not a metronome.

import { energyForTurn, RESONANCE_BONUS } from './state.js';
import { FX_ICON } from './cards.js';

// How much each Keeper values each effect. Ember wants blood, Thorn wants
// poison and walls, Stars want energy to reach Comet Fall.
const PERSONALITY = [
  { dmg: 1.1, shield: 0.8, heal: 0.85, poison: 0.8, draw: 0.9, energy: 1.0 },
  { dmg: 0.9, shield: 1.0, heal: 0.9, poison: 1.2, draw: 0.9, energy: 0.9 },
  { dmg: 1.1, shield: 0.8, heal: 1.0, poison: 0.7, draw: 1.15, energy: 1.5 },
];

/** Score one card's effects in a hypothetical table state. */
function cardValue(card, resonant, ctx, w) {
  let value = 0;
  card.fx.forEach(([kind, base], i) => {
    let amount = base;
    if (resonant && i === 0 && kind !== 'draw' && kind !== 'energy') amount += RESONANCE_BONUS;
    if (kind === 'dmg') {
      const through = Math.max(0, amount - ctx.playerShield);
      value += (through + Math.min(amount, ctx.playerShield) * 0.45) * w.dmg;
      if (through >= ctx.playerHp) value += 100; // lethal is lethal
    } else if (kind === 'shield') {
      value += Math.min(amount, 14 - ctx.ownShield) * w.shield * (ctx.playerThreat > 6 ? 1.3 : 0.8);
    } else if (kind === 'heal') {
      const missing = ctx.ownMaxHp - ctx.ownHp;
      value += Math.min(amount, missing) * w.heal * (ctx.ownHp < ctx.ownMaxHp * 0.45 ? 1.5 : 0.75);
    } else if (kind === 'poison') {
      value += amount * 1.2 * w.poison; // poison pays out over several turns
    } else if (kind === 'draw') {
      value += amount * 2.2 * w.draw;
    } else if (kind === 'energy') {
      value += amount * 2.6 * w.energy;
    }
  });
  return value;
}

/**
 * Plan the Keeper's next turn. Returns { cards: [...in play order], summary }
 * where summary totals the promised effects for the intent banner.
 * She plans with next turn's energy; cards she draws mid-turn (Deep Current)
 * are a bonus she may add live — the banner marks those with a "+".
 */
export function planIntent(state) {
  const foe = state.foe;
  const w = PERSONALITY[state.duel] || PERSONALITY[0];
  const budget = energyForTurn(foe.turn + 1);
  const ctx = {
    playerHp: state.player.hp,
    playerShield: state.player.shield,
    playerThreat: state.player.hand.reduce((s, c) => s + (c.fx[0][0] === 'dmg' ? c.fx[0][1] : 0), 0),
    ownHp: foe.hp, ownMaxHp: foe.maxHp, ownShield: foe.shield,
  };

  // Depth-first over subsets/orders; hand ≤ 7 so this stays tiny.
  let best = { cards: [], value: 0 };
  const search = (hand, energy, suits, chosen, value, shieldSoFar) => {
    if (value > best.value) best = { cards: [...chosen], value };
    for (let i = 0; i < hand.length; i++) {
      const card = hand[i];
      if (card.cost > energy) continue;
      const resonant = (suits[card.suit] || 0) >= 1;
      const gain = cardValue(card, resonant, { ...ctx, ownShield: shieldSoFar }, w)
        + state.rng() * 0.35; // tie-break jitter
      let nextEnergy = energy - card.cost;
      let nextShield = shieldSoFar;
      for (const [kind, amount] of card.fx) {
        if (kind === 'energy') nextEnergy += amount;
        if (kind === 'shield') nextShield += amount;
      }
      suits[card.suit] = (suits[card.suit] || 0) + 1;
      chosen.push(card);
      search(hand.filter((_, j) => j !== i), nextEnergy, suits, chosen, value + gain, nextShield);
      chosen.pop();
      suits[card.suit] -= 1;
    }
  };
  search([...foe.hand], budget, {}, [], 0, foe.shield);

  return { cards: best.cards, summary: summarize(best.cards), budget };
}

/** Total a planned sequence into banner numbers, resonance included. */
export function summarize(cards) {
  const totals = { dmg: 0, shield: 0, heal: 0, poison: 0, draw: 0, energy: 0 };
  const suits = {};
  for (const card of cards) {
    const resonant = (suits[card.suit] || 0) >= 1;
    suits[card.suit] = (suits[card.suit] || 0) + 1;
    card.fx.forEach(([kind, base], i) => {
      let amount = base;
      if (resonant && i === 0 && kind !== 'draw' && kind !== 'energy') amount += RESONANCE_BONUS;
      totals[kind] += amount;
    });
  }
  return totals;
}

/**
 * One-line intent for the banner, biggest threat first:
 * "⚔ Attack 11 · 🛡 Guard 6" or "☠ Poison 5 · ✚ Mend 4".
 */
export function intentLine(summary) {
  const parts = [];
  if (summary.dmg > 0) parts.push(`${FX_ICON.dmg} Attack ${summary.dmg}`);
  if (summary.poison > 0) parts.push(`${FX_ICON.poison} Poison ${summary.poison}`);
  if (summary.shield > 0) parts.push(`${FX_ICON.shield} Guard ${summary.shield}`);
  if (summary.heal > 0) parts.push(`${FX_ICON.heal} Mend ${summary.heal}`);
  if (summary.draw > 0) parts.push(`${FX_ICON.draw} Draw ${summary.draw}`);
  if (summary.energy > 0 && summary.dmg === 0) parts.push(`${FX_ICON.energy} Surge`);
  return parts.length ? parts.join('  ·  ') : '…she watches and waits';
}

/** A counter-play hint under the intent, so a new player learns the read. */
export function intentHint(state) {
  const s = state.intent?.summary;
  if (!s) return '';
  const p = state.player;
  if (s.dmg >= p.hp + p.shield) return '⚠ LETHAL next turn — shield or heal NOW, or kill her first.';
  if (s.dmg >= 9) return 'A heavy hit is coming — shield is worth double this turn.';
  if (s.heal >= 6 && state.foe.hp < state.foe.maxHp * 0.5) return 'She will mend — burst her down before she does.';
  if (s.poison >= 4) return 'Poison ignores shield — race her, healing only buys time.';
  if (s.shield >= 8) return 'She is walling up — poison and resonance punch through.';
  if (s.dmg === 0) return 'A quiet turn — set up a resonance combo.';
  return 'Read the intent, then spend every energy.';
}
