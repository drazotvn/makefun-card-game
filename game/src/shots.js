// shots.js — deterministic screenshot states (?shot=cover|title|win|lose).
// Each one builds a real game state through the same rules code the player
// uses, then freezes it mid-scene: a mid-duel table with both hands, the
// intent banner and a just-played card for the cover; the title; and the
// two end screens with honest-looking final stats. Nothing here is a mock
// image — it is the game, posed.

import { CARD_BY_ID } from './cards.js';
import { newGauntlet, startDuel } from './state.js';

/** A seeded rng so every capture of a shot is byte-stable in layout. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let shotUid = 90000;
function handOf(ids) {
  return ids.map((id) => ({ ...CARD_BY_ID[id], uid: ++shotUid }));
}

/**
 * Build the state for a named shot. Returns { state, screen, playedCard }
 * where screen is 'table' | 'title' | 'win' | 'lose' and playedCard (cover
 * only) is the card frozen in the centre of the ring.
 */
export function shotState(name) {
  if (name === 'title') {
    const state = newGauntlet(seeded(7));
    state.phase = 'title';
    return { state, screen: 'title' };
  }

  if (name === 'cover') {
    // Duel II, round 4: you just resonated a Pyre Lance into the Thorn
    // Keeper; she promises poison + a wall next. Both hands, both health
    // bars, shield, poison, energy and intent all on screen at once.
    const state = newGauntlet(seeded(42));
    startDuel(state, 1);
    state.phase = 'play';
    state.round = 4;
    state.player.turn = 4;
    state.foe.turn = 3;
    state.player.hp = 25;
    state.player.shield = 6;
    state.player.poison = 2;
    state.player.energy = 2;
    state.player.suitsThisTurn = { ember: 2 };
    state.player.hand = handOf(['flame-arc', 'mist-veil', 'venom-bloom', 'nova-bolt', 'tide-mend']);
    state.foe.hp = 19;
    state.foe.shield = 4;
    state.foe.poison = 3;
    state.foe.hand = handOf(['thorn-dart', 'bramble-wall', 'venom-bloom', 'briar-strike', 'tide-mend']);
    state.intent = {
      cards: state.foe.hand.slice(0, 2),
      summary: { dmg: 2, shield: 8, heal: 0, poison: 6, draw: 0, energy: 0 },
      budget: 4,
    };
    state.stats = { dealt: 41, taken: 18, resonance: 3, cardsPlayed: 11, turns: 7, duelsWon: 1 };
    state.log = ['Pyre Lance resonates for 12 — her shield eats 4.'];
    return { state, screen: 'table', playedCard: { ...CARD_BY_ID['pyre-lance'], uid: ++shotUid }, energyAtTurnStart: 4 };
  }

  if (name === 'win') {
    const state = newGauntlet(seeded(99));
    startDuel(state, 2);
    state.phase = 'win';
    state.player.hp = 17;
    state.foe.hp = 0;
    state.stats = { dealt: 118, taken: 46, resonance: 9, cardsPlayed: 34, turns: 21, duelsWon: 3 };
    return { state, screen: 'win' };
  }

  if (name === 'lose') {
    const state = newGauntlet(seeded(123));
    startDuel(state, 1);
    state.phase = 'lose';
    state.player.hp = 0;
    state.foe.hp = 12;
    state.stats = { dealt: 52, taken: 44, resonance: 4, cardsPlayed: 19, turns: 12, duelsWon: 1 };
    return { state, screen: 'lose' };
  }

  return null;
}
