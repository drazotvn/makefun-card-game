// state.js — Sigilfall rules core. Pure state transitions, no DOM: main.js
// drives the animation and asks this module what a play actually does.
//
// Rules in one breath: both duelists start with a 5-card hand. On your turn
// your energy refills (3, growing to 6 as the duel runs long) and you draw 1.
// Cards cost energy. The second card of the same suit in one turn resonates:
// its first numeric effect grows by +3. Shield absorbs damage and persists.
// Poison ticks at the start of the victim's turn, then fades by 1. Reduce the
// Keeper to 0 to advance; fall to 0 and the gauntlet ends.

import { playerDeck, keeperDeck, KEEPERS } from './cards.js';

export const PLAYER_MAX_HP = 38;
export const HAND_LIMIT = 7;
export const RESONANCE_BONUS = 3;
export const SHIELD_CAP = 24;

/** Energy granted at the start of a duelist's nth turn (1-based). */
export function energyForTurn(turn) {
  return Math.min(3 + Math.floor((turn - 1) / 2), 6);
}

function makeDuelist(name, hp, deck) {
  return {
    name, hp, maxHp: hp, shield: 0, poison: 0,
    deck, hand: [], discard: [], energy: 0, turn: 0,
    suitsThisTurn: {}, // suit -> cards played this turn, for resonance
  };
}

/** A fresh gauntlet: duel 0, full health, score zeroed. rng is injectable for shots/tests. */
export function newGauntlet(rng = Math.random) {
  const state = {
    rng,
    phase: 'title', // title | play | enemy | between | win | lose
    duel: 0,
    round: 1,
    player: makeDuelist('You', PLAYER_MAX_HP, playerDeck(rng)),
    foe: null,
    intent: null, // the Keeper's telegraphed plan for her next turn
    log: [],
    stats: { dealt: 0, taken: 0, resonance: 0, cardsPlayed: 0, turns: 0, duelsWon: 0 },
    score: 0,
  };
  startDuel(state, 0, true);
  return state;
}

/** Set up duel `index`. The player's deck and health carry between duels. */
export function startDuel(state, index, first = false) {
  const keeper = KEEPERS[index];
  state.duel = index;
  state.round = 1;
  state.foe = makeDuelist(keeper.name, keeper.hp, keeperDeck(index, state.rng));
  if (!first) {
    // Between duels: mend a little, reshuffle everything you own.
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 14);
    state.player.poison = 0;
    state.player.shield = 0;
    state.player.deck = [...state.player.deck, ...state.player.hand, ...state.player.discard];
    shuffle(state.player.deck, state.rng);
    state.player.hand = [];
    state.player.discard = [];
  }
  state.player.turn = 0;
  drawCards(state, state.player, 5);
  drawCards(state, state.foe, 5);
  state.log = [`${keeper.name} takes the table. ${keeper.title}`];
}

export function shuffle(deck, rng) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Draw up to n cards; an empty deck reshuffles the discard (no fatigue). */
export function drawCards(state, who, n) {
  const drawn = [];
  for (let i = 0; i < n && who.hand.length < HAND_LIMIT; i++) {
    if (who.deck.length === 0) {
      if (who.discard.length === 0) break;
      who.deck = shuffle(who.discard.splice(0), state.rng);
    }
    const card = who.deck.pop();
    who.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

/**
 * Begin `who`'s turn: poison ticks first (it can kill), then energy refills
 * and a card is drawn (not on the very first turn — the opening hand is 5).
 * Returns an event list for the renderer: [{kind:'poison', amount, died}].
 */
export function beginTurn(state, who) {
  const events = [];
  who.turn += 1;
  who.suitsThisTurn = {};
  if (who.poison > 0) {
    const amount = who.poison;
    who.hp -= amount; // poison ignores shield — that is its whole point
    who.poison = Math.max(0, who.poison - 1);
    events.push({ kind: 'poison-tick', who, amount });
    if (who === state.player) state.stats.taken += amount;
  }
  who.energy = energyForTurn(who.turn);
  if (who.turn > 1) drawCards(state, who, 1);
  return events;
}

/** Would playing this card resonate right now? (2nd+ card of its suit this turn) */
export function resonates(who, card) {
  return (who.suitsThisTurn[card.suit] || 0) >= 1;
}

export function canAfford(who, card) { return who.energy >= card.cost; }

/**
 * Play `card` from `who`'s hand against `foe`. Mutates state and returns
 * the resolved effect list [{kind, amount, target}] after resonance and
 * shield absorption, so the renderer can float honest numbers.
 */
export function playCard(state, who, foe, card) {
  const idx = who.hand.indexOf(card);
  if (idx < 0 || !canAfford(who, card)) return null;
  who.hand.splice(idx, 1);
  who.discard.push(card);
  who.energy -= card.cost;
  const resonant = resonates(who, card);
  who.suitsThisTurn[card.suit] = (who.suitsThisTurn[card.suit] || 0) + 1;
  if (who === state.player) {
    state.stats.cardsPlayed += 1;
    if (resonant) state.stats.resonance += 1;
  }

  const resolved = [];
  card.fx.forEach(([kind, base], i) => {
    let amount = base;
    if (resonant && i === 0 && kind !== 'draw' && kind !== 'energy') amount += RESONANCE_BONUS;
    if (kind === 'dmg') {
      const absorbed = Math.min(foe.shield, amount);
      foe.shield -= absorbed;
      const through = amount - absorbed;
      foe.hp -= through;
      if (who === state.player) state.stats.dealt += through;
      else state.stats.taken += through;
      resolved.push({ kind, amount, absorbed, through, target: foe, resonant: resonant && i === 0 });
    } else if (kind === 'shield') {
      who.shield = Math.min(SHIELD_CAP, who.shield + amount);
      resolved.push({ kind, amount, target: who, resonant: resonant && i === 0 });
    } else if (kind === 'heal') {
      const healed = Math.min(who.maxHp - who.hp, amount);
      who.hp += healed;
      resolved.push({ kind, amount: healed, target: who, resonant: resonant && i === 0 });
    } else if (kind === 'poison') {
      foe.poison += amount;
      resolved.push({ kind, amount, target: foe, resonant: resonant && i === 0 });
    } else if (kind === 'draw') {
      const drawn = drawCards(state, who, amount);
      resolved.push({ kind, amount: drawn.length, target: who });
    } else if (kind === 'energy') {
      who.energy += amount;
      resolved.push({ kind, amount, target: who });
    }
  });
  return { card, resonant, resolved };
}

/** 'win' | 'lose' | null for the current duel, from the player's seat. */
export function duelOutcome(state) {
  if (state.player.hp <= 0) return 'lose';
  if (state.foe.hp <= 0) return 'win';
  return null;
}

/** Score: damage and resonance pay, speed pays, leftover health pays most. */
export function computeScore(state) {
  const s = state.stats;
  return s.dealt * 10 + s.resonance * 25 + s.duelsWon * 300
    + Math.max(0, state.player.hp) * 15 - s.turns * 5;
}
