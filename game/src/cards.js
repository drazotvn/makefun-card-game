// cards.js — the card pool of Sigilfall: four suits, eighteen original cards,
// and the deck recipes for the player and the three Keepers.
//
// A card is data, not code: { id, name, suit, cost, fx, text } where fx is a
// list of [kind, amount] effects applied in order. Kinds: dmg, shield, heal,
// poison, draw, energy. The first numeric effect is the card's "power" — the
// one Suit Resonance boosts when it is the second card of its suit in a turn.

export const SUITS = {
  ember: { label: 'Ember', glyph: '▲', color: '#ff7a3c', deep: '#7a2408', role: 'damage' },
  tide:  { label: 'Tide',  glyph: '●', color: '#35c4e8', deep: '#0a4a63', role: 'mend & draw' },
  thorn: { label: 'Thorn', glyph: '◆', color: '#7ddb5a', deep: '#27540f', role: 'poison & guard' },
  star:  { label: 'Star',  glyph: '★', color: '#ffd94d', deep: '#6b4e05', role: 'energy & burst' },
};

export const CARDS = [
  // Ember — direct damage, priced to finish fights.
  { id: 'spark-jab',    name: 'Spark Jab',    suit: 'ember', cost: 1, fx: [['dmg', 3]],                 text: 'Deal 3 damage.' },
  { id: 'flame-arc',    name: 'Flame Arc',    suit: 'ember', cost: 2, fx: [['dmg', 6]],                 text: 'Deal 6 damage.' },
  { id: 'pyre-lance',   name: 'Pyre Lance',   suit: 'ember', cost: 3, fx: [['dmg', 9]],                 text: 'Deal 9 damage.' },
  { id: 'cinder-rush',  name: 'Cinder Rush',  suit: 'ember', cost: 1, fx: [['dmg', 2], ['draw', 1]],    text: 'Deal 2. Draw 1.' },
  { id: 'ember-aegis',  name: 'Ember Aegis',  suit: 'ember', cost: 2, fx: [['dmg', 3], ['shield', 5]],  text: 'Deal 3. Shield 5.' },
  // Tide — healing, shielding mist, and card flow.
  { id: 'tide-mend',    name: 'Tide Mend',    suit: 'tide',  cost: 1, fx: [['heal', 5]],                text: 'Heal 5.' },
  { id: 'mist-veil',    name: 'Mist Veil',    suit: 'tide',  cost: 1, fx: [['shield', 6]],              text: 'Shield 6.' },
  { id: 'deep-current', name: 'Deep Current', suit: 'tide',  cost: 2, fx: [['heal', 4], ['draw', 2]],   text: 'Heal 4. Draw 2.' },
  { id: 'wave-crash',   name: 'Wave Crash',   suit: 'tide',  cost: 2, fx: [['dmg', 4], ['heal', 3]],    text: 'Deal 4. Heal 3.' },
  { id: 'moonlit-surge',name: 'Moonlit Surge',suit: 'tide',  cost: 3, fx: [['heal', 7], ['energy', 1]], text: 'Heal 7. +1 energy.' },
  // Thorn — poison that ticks every turn, behind bramble walls.
  { id: 'thorn-dart',   name: 'Thorn Dart',   suit: 'thorn', cost: 1, fx: [['dmg', 2], ['poison', 2]],  text: 'Deal 2. Poison 2.' },
  { id: 'bramble-wall', name: 'Bramble Wall', suit: 'thorn', cost: 2, fx: [['shield', 8]],              text: 'Shield 8.' },
  { id: 'venom-bloom',  name: 'Venom Bloom',  suit: 'thorn', cost: 2, fx: [['poison', 4]],              text: 'Poison 4.' },
  { id: 'briar-strike', name: 'Briar Strike', suit: 'thorn', cost: 2, fx: [['dmg', 5], ['shield', 3]],  text: 'Deal 5. Shield 3.' },
  { id: 'thorn-reaper', name: 'Thorn Reaper', suit: 'thorn', cost: 3, fx: [['dmg', 4], ['poison', 3]],  text: 'Deal 4. Poison 3.' },
  // Star — energy tricks and the biggest single hit in the game.
  { id: 'star-sigil',   name: 'Star Sigil',   suit: 'star',  cost: 0, fx: [['energy', 1]],              text: '+1 energy.' },
  { id: 'astral-ward',  name: 'Astral Ward',  suit: 'star',  cost: 1, fx: [['shield', 4], ['draw', 1]], text: 'Shield 4. Draw 1.' },
  { id: 'nova-bolt',    name: 'Nova Bolt',    suit: 'star',  cost: 2, fx: [['dmg', 5], ['draw', 1]],    text: 'Deal 5. Draw 1.' },
  { id: 'comet-fall',   name: 'Comet Fall',   suit: 'star',  cost: 4, fx: [['dmg', 12]],                text: 'Deal 12 damage.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Deck recipes: [cardId, copies]. The player gets a balanced 29-card deck.
// Each Keeper leans into a suit identity and hits harder than the last, so
// the counter-play changes: race the Ember keeper, outlast the Thorn one,
// and never let the Star keeper's big turn land unshielded.
const PLAYER_RECIPE = [
  ['spark-jab', 2], ['flame-arc', 2], ['pyre-lance', 2], ['cinder-rush', 2], ['ember-aegis', 1],
  ['tide-mend', 2], ['mist-veil', 2], ['deep-current', 2], ['wave-crash', 2], ['moonlit-surge', 1],
  ['thorn-dart', 2], ['bramble-wall', 1], ['venom-bloom', 1], ['briar-strike', 1], ['thorn-reaper', 1],
  ['star-sigil', 2], ['astral-ward', 1], ['nova-bolt', 1], ['comet-fall', 1],
];

export const KEEPERS = [
  {
    name: 'Keeper of Embers', title: 'Duel I · She races you — race back or shield early.',
    hp: 24, hue: '#ff7a3c', glyph: '▲',
    recipe: [
      ['spark-jab', 3], ['flame-arc', 2], ['pyre-lance', 1], ['cinder-rush', 2], ['ember-aegis', 2],
      ['mist-veil', 2], ['wave-crash', 2], ['bramble-wall', 1], ['thorn-dart', 1],
      ['star-sigil', 1], ['nova-bolt', 2], ['tide-mend', 1],
    ],
  },
  {
    name: 'Keeper of Thorns', title: 'Duel II · Poison ticks every turn — end it fast.',
    hp: 28, hue: '#7ddb5a', glyph: '◆',
    recipe: [
      ['thorn-dart', 3], ['bramble-wall', 2], ['venom-bloom', 2], ['briar-strike', 2], ['thorn-reaper', 2],
      ['tide-mend', 2], ['mist-veil', 2], ['deep-current', 1], ['flame-arc', 1],
      ['astral-ward', 1], ['nova-bolt', 1], ['star-sigil', 1],
    ],
  },
  {
    name: 'Keeper of Stars', title: 'Duel III · She saves for Comet Fall — watch the intent.',
    hp: 34, hue: '#ffd94d', glyph: '★',
    recipe: [
      ['star-sigil', 3], ['astral-ward', 2], ['nova-bolt', 3], ['comet-fall', 2],
      ['pyre-lance', 2], ['flame-arc', 2], ['moonlit-surge', 2], ['deep-current', 2],
      ['bramble-wall', 2], ['thorn-reaper', 1], ['wave-crash', 1],
    ],
  },
];

let uid = 0;
/** Build a shuffled deck (array of card instances) from a recipe. */
export function buildDeck(recipe, rng) {
  const deck = [];
  for (const [id, copies] of recipe) {
    for (let i = 0; i < copies; i++) deck.push({ ...CARD_BY_ID[id], uid: ++uid });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function playerDeck(rng) { return buildDeck(PLAYER_RECIPE, rng); }
export function keeperDeck(index, rng) { return buildDeck(KEEPERS[index].recipe, rng); }

/** The numeric headline of a card, e.g. "11" for Pyre Lance, "+1⚡" for Star Sigil. */
export function powerLabel(card) {
  const [kind, amount] = card.fx[0];
  if (kind === 'energy') return `+${amount}⚡`;
  if (kind === 'draw') return `+${amount}🂡`;
  return String(amount);
}

export const FX_ICON = { dmg: '⚔', shield: '🛡', heal: '✚', poison: '☠', draw: '🂡', energy: '⚡' };
export const FX_WORD = { dmg: 'damage', shield: 'shield', heal: 'healing', poison: 'poison', draw: 'draw', energy: 'energy' };
