// main.js — Sigilfall's conductor: boots the table, runs the turn loop
// (your plays → her promised intent, card by card → next round), animates
// played cards flying to the ring, and routes keyboard/mouse into rules
// calls from state.js. Rendering is render.js; decisions are ai.js.

import { newGauntlet, startDuel, beginTurn, playCard, duelOutcome, canAfford, computeScore } from './state.js';
import { planIntent } from './ai.js';
import { CARD_BY_ID, SUITS } from './cards.js';
import { els, render, cardElement, floater, sparks, frozenSparks, showBanner, hideBanner, hurtFlash, shakeStage, fxFloaterText } from './render.js';
import { sfx, startPad, setMuted, isMuted } from './audio.js';
import { bindKeys } from './input.js';
import { shotState } from './shots.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SHOT = new URLSearchParams(location.search).get('shot');

let state = newGauntlet();
let energyAtTurnStart = 3;
let busy = false; // an animation sequence owns the table

function paint(opts = {}) {
  render(state, { energyAtTurnStart, onCardClick: tryPlay, onCardHover: () => sfx.hover(), ...opts });
}

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

/* ---------------- card play animation ---------------- */

/**
 * Fly a clone of the played card from its hand slot to the ring centre,
 * burst its suit colour, then resolve floaters for each effect.
 */
async function animatePlay(card, fromEl, result, side) {
  const fly = cardElement(card, { resonant: result.resonant });
  fly.classList.add('playing-fly');
  const stageRect = els.stage.getBoundingClientRect();
  const scale = stageRect.width / 1280;
  let startX = 565, startY = side === 'foe' ? 30 : 470;
  if (fromEl) {
    const r = fromEl.getBoundingClientRect();
    startX = (r.left - stageRect.left) / scale;
    startY = (r.top - stageRect.top) / scale;
  }
  fly.style.left = `${startX}px`;
  fly.style.top = `${startY}px`;
  fly.style.transform = 'scale(0.92)';
  els.stage.appendChild(fly);
  sfx.play();
  await sleep(30);
  fly.style.left = '572px';
  fly.style.top = '282px';
  fly.style.transform = 'scale(0.9) rotate(-2deg)';
  await sleep(400);
  sparks(640, 378, SUITS[card.suit].color, result.resonant ? 26 : 15);
  if (result.resonant) sfx.resonance();

  for (const effect of result.resolved) {
    const targetSide = effect.target === state.foe ? 'foe' : 'player';
    floater(fxFloaterText(effect), effect.kind, targetSide, effect.kind === 'dmg' && effect.through >= 10);
    if (effect.kind === 'dmg' && effect.through > 0) {
      sfx.hit(effect.through >= 10);
      hurtFlash(targetSide);
      if (effect.through >= 10) shakeStage();
    } else if (effect.kind === 'shield') sfx.shield();
    else if (effect.kind === 'heal' && effect.amount > 0) sfx.heal();
    else if (effect.kind === 'poison') sfx.poison();
    else if (effect.kind === 'energy') sfx.energy();
    else if (effect.kind === 'draw' && effect.amount > 0) sfx.draw();
    paint();
    await sleep(230);
  }
  fly.style.transition = 'all .26s ease-in';
  fly.style.transform = 'scale(0.55) rotate(6deg)';
  fly.style.opacity = '0';
  await sleep(260);
  fly.remove();
}

/* ---------------- player turn ---------------- */

async function tryPlay(card, el) {
  if (busy || state.phase !== 'play') return;
  if (!canAfford(state.player, card)) {
    sfx.denied();
    log(`Not enough energy for ${card.name} (cost ${card.cost}, you have ${state.player.energy}).`);
    paint();
    return;
  }
  busy = true;
  els.endTurn.disabled = true;
  const result = playCard(state, state.player, state.foe, card);
  log(`You play ${card.name}${result.resonant ? ' — RESONANCE +3!' : ''}.`);
  paint();
  await animatePlay(card, el, result, 'player');
  busy = false;
  paint();
  await checkOutcome();
}

async function endTurn() {
  if (busy || state.phase !== 'play') return;
  busy = true;
  state.phase = 'enemy';
  paint();
  await sleep(420);

  // Her poison ticks, then she plays the intent she promised — in order.
  const events = beginTurn(state, state.foe);
  for (const ev of events) {
    floater(`☠ -${ev.amount}`, 'poison', 'foe', ev.amount >= 6);
    sfx.poison();
    log(`Poison bites ${state.foe.name} for ${ev.amount}.`);
    paint();
    await sleep(620);
  }
  if (await checkOutcome()) { busy = false; return; }

  const promised = [...(state.intent?.cards || [])];
  for (const card of promised) {
    if (!state.foe.hand.includes(card) || !canAfford(state.foe, card)) continue;
    const backEl = els.foeHand.querySelector(`[data-uid="${card.uid}"]`);
    if (backEl) { backEl.classList.add('leaving'); sfx.flip(); }
    await sleep(240);
    const result = playCard(state, state.foe, state.player, card);
    if (!result) continue;
    log(`${state.foe.name} plays ${card.name}${result.resonant ? ' — resonance!' : ''}.`);
    paint();
    await animatePlay(card, null, result, 'foe');
    paint();
    if (await checkOutcome()) { busy = false; return; }
    await sleep(180);
  }

  // Bonus plays from cards she drew mid-turn: one greedy extra if affordable.
  // (The banner's promise stands; anything extra is marked in the log.)
  state.round += 1;
  state.intent = planIntent(state);
  await startPlayerTurn();
  busy = false;
}

async function startPlayerTurn() {
  state.phase = 'play';
  state.stats.turns += 1;
  const events = beginTurn(state, state.player);
  energyAtTurnStart = state.player.energy;
  const dealt = new Set(state.player.hand.slice(-1).map((c) => c.uid));
  sfx.turn();
  for (const ev of events) {
    floater(`☠ -${ev.amount}`, 'poison', 'player', ev.amount >= 6);
    sfx.poison();
    log(`Poison bites you for ${ev.amount}.`);
  }
  paint({ dealtUids: state.player.turn > 1 ? dealt : new Set() });
  if (events.length) await sleep(560);
  await checkOutcome();
}

/* ---------------- outcomes ---------------- */

async function checkOutcome() {
  const outcome = duelOutcome(state);
  if (!outcome) return false;
  if (outcome === 'lose') {
    state.phase = 'lose';
    sfx.lose();
    paint();
    await sleep(700);
    showEnd(false);
    return true;
  }
  state.stats.duelsWon += 1;
  if (state.duel >= 2) {
    state.phase = 'win';
    sfx.win();
    sparks(640, 300, '#ffd94d', 42);
    paint();
    await sleep(900);
    showEnd(true);
    return true;
  }
  state.phase = 'between';
  sfx.win();
  showBanner(`${state.foe.name} falls!`, 'You mend +14 health. The next Keeper approaches…', 2100);
  paint();
  await sleep(2200);
  startDuel(state, state.duel + 1);
  state.intent = planIntent(state);
  log(`${state.foe.name} takes the table.`);
  // Opening hands deal in with a stagger.
  const dealt = new Set(state.player.hand.map((c) => c.uid));
  state.phase = 'play';
  state.stats.turns += 1;
  beginTurn(state, state.player);
  energyAtTurnStart = state.player.energy;
  sfx.deal();
  paint({ dealtUids: dealt });
  return true;
}

function statBoxes() {
  const s = state.stats;
  const boxes = [
    [Math.max(0, computeScore(state)), 'Final score'],
    [s.dealt, 'Damage dealt'],
    [s.resonance, 'Resonances'],
    [`${s.duelsWon} / 3`, 'Duels won'],
    [s.turns, 'Turns taken'],
  ];
  return boxes.map(([n, label]) =>
    `<div class="stat-box"><div class="stat-num">${n}</div><div class="stat-label">${label}</div></div>`).join('');
}

function showEnd(won) {
  els.end.classList.toggle('lose', !won);
  document.getElementById('end-glyph').textContent = won ? '★' : '☠';
  document.getElementById('end-title').textContent = won ? 'SIGIL MASTER' : 'THE TABLE CLAIMS YOU';
  document.getElementById('end-sub').textContent = won
    ? 'All three Keepers bow. Ember, Thorn and Star answer to your hand now.'
    : `${state.foe.name} keeps her seat — this time. Read the intent, resonate, and return.`;
  document.getElementById('end-stats').innerHTML = statBoxes();
  els.end.classList.remove('hidden');
  if (won && SHOT) frozenSparks('#ffd94d');
}

/* ---------------- flow control ---------------- */

async function startGauntlet() {
  state = newGauntlet();
  els.title.classList.add('hidden');
  els.end.classList.add('hidden');
  els.help.classList.add('hidden');
  hideBanner();
  startPad();
  state.phase = 'play';
  state.intent = planIntent(state);
  state.stats.turns += 1;
  beginTurn(state, state.player);
  energyAtTurnStart = state.player.energy;
  showBanner('Duel I', `${state.foe.name} — read her intent, then strike.`, 1600);
  sfx.deal();
  paint({ dealtUids: new Set(state.player.hand.map((c) => c.uid)) });
}

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  els.stage.style.setProperty('--scale', scale);
  els.stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);

/** Decorative fanned suit cards on the title screen — real card elements. */
function buildTitleCards() {
  const wrap = document.getElementById('title-cards');
  for (const id of ['pyre-lance', 'wave-crash', 'thorn-reaper', 'comet-fall']) {
    wrap.appendChild(cardElement({ ...CARD_BY_ID[id], uid: -1 }));
  }
}

/* ---------------- boot ---------------- */

fitStage();
buildTitleCards();

if (SHOT) {
  // Deterministic screenshot pose: real state, frozen animations.
  document.body.classList.add('shot');
  const shot = shotState(SHOT);
  if (shot) {
    state = shot.state;
    energyAtTurnStart = shot.energyAtTurnStart || 4;
    if (shot.screen === 'title') {
      els.title.classList.remove('hidden');
      paint();
    } else if (shot.screen === 'table') {
      els.title.classList.add('hidden');
      paint();
      if (shot.playedCard) {
        const el = cardElement(shot.playedCard, { resonant: true });
        el.style.transform = 'rotate(-3deg) scale(0.9)';
        els.playedZone.appendChild(el);
        floater('⚔ -8', 'dmg', 'foe', true);
      }
    } else {
      els.title.classList.add('hidden');
      paint();
      showEnd(shot.screen === 'win');
    }
  }
} else {
  paint();
}

document.getElementById('start-btn').addEventListener('click', startGauntlet);
document.getElementById('again-btn').addEventListener('click', startGauntlet);
document.getElementById('help-close').addEventListener('click', () => els.help.classList.add('hidden'));
els.endTurn.addEventListener('click', endTurn);

bindKeys({
  playIndex(i) {
    const card = state.player.hand[i];
    if (!card || state.phase !== 'play') return;
    const el = els.playerHand.children[i];
    tryPlay(card, el);
  },
  confirm() {
    if (!els.help.classList.contains('hidden')) { els.help.classList.add('hidden'); return; }
    if (state.phase === 'title' || state.phase === 'win' || state.phase === 'lose') startGauntlet();
    else if (state.phase === 'play') endTurn();
  },
  restart() { if (state.phase !== 'title') startGauntlet(); },
  toggleMute() { setMuted(!isMuted()); log(isMuted() ? 'Sound muted (M).' : 'Sound on (M).'); paint(); },
  toggleHelp() { els.help.classList.toggle('hidden'); },
});
