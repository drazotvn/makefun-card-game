// render.js — everything the eye sees: card elements, hands, health bars,
// the intent banner, floating numbers and victory sparks. It reads state
// and paints it; it never decides rules.

import { SUITS, powerLabel, FX_ICON } from './cards.js';
import { resonates, canAfford, computeScore } from './state.js';
import { intentLine, intentHint } from './ai.js';
import { KEEPERS } from './cards.js';

const $ = (id) => document.getElementById(id);
export const els = {
  stage: $('stage'), foeHand: $('foe-hand'), playerHand: $('player-hand'),
  foeName: $('foe-name'), foeGlyph: $('foe-glyph'), foePortrait: $('foe-portrait'),
  foeFill: $('foe-hpfill'), foeHp: $('foe-hptext'), foeStatus: $('foe-status'),
  playerFill: $('player-hpfill'), playerHp: $('player-hptext'), playerStatus: $('player-status'),
  playerPortrait: document.querySelector('.player-portrait'),
  energyRow: $('energy-row'), endTurn: $('end-turn'),
  intent: $('intent'), intentLine: $('intent-line'), intentHint: $('intent-hint'),
  duelLabel: $('duel-label'), roundLabel: $('round-label'), scoreLabel: $('score-label'),
  logLine: $('log-line'), foeDeckCount: $('foe-deck-count'), playerDeckCount: $('player-deck-count'),
  playedZone: $('played-zone'), fx: $('fx-layer'),
  banner: $('banner'), bannerTitle: $('banner-title'), bannerSub: $('banner-sub'),
  title: $('title-screen'), end: $('end-screen'), help: $('help-screen'),
};

/** Build one face-up card element. `opts`: {keyHint, resonant, playable}. */
export function cardElement(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card';
  el.style.setProperty('--color', suit.color);
  el.style.setProperty('--deep', suit.deep);
  el.dataset.uid = card.uid;
  el.innerHTML = `
    <div class="cost">${card.cost}</div>
    <div class="suit-tag">${suit.glyph} ${suit.label}</div>
    <div class="art"><span class="art-glyph">${suit.glyph}</span></div>
    ${opts.resonant ? '<div class="res-badge">RESONANCE +3</div>' : ''}
    <div class="card-name">${card.name}</div>
    <div class="card-text">${card.text}</div>
    ${opts.keyHint ? `<div class="key-hint">${opts.keyHint}</div>` : ''}
    <div class="power">${powerLabel(card)}</div>`;
  return el;
}

/** A face-down Keeper card: patterned back, suit glyph hidden. */
export function cardBackElement() {
  const el = document.createElement('div');
  el.className = 'card back';
  el.innerHTML = '<span class="back-glyph">✦</span>';
  return el;
}

function statusPills(who) {
  const pills = [];
  if (who.shield > 0) pills.push(`<span class="pill shield">🛡 Shield ${who.shield}</span>`);
  if (who.poison > 0) pills.push(`<span class="pill poison">☠ Poison ${who.poison}</span>`);
  if (!pills.length) pills.push('<span class="pill none">no shield · no poison</span>');
  return pills.join('');
}

function paintDuelist(who, fill, hpText, status) {
  const pct = Math.max(0, Math.min(100, (who.hp / who.maxHp) * 100));
  fill.style.width = `${pct}%`;
  fill.classList.toggle('low', who.hp <= who.maxHp * 0.3);
  hpText.textContent = `♥ ${Math.max(0, who.hp)} / ${who.maxHp}`;
  status.innerHTML = statusPills(who);
}

/** Fan angle for the i-th of n hand cards, so hands arc like held cards. */
function fanTransform(i, n, lift) {
  const mid = (n - 1) / 2;
  const rot = (i - mid) * 4.2;
  const drop = Math.abs(i - mid) * Math.abs(i - mid) * 3.2;
  return `rotate(${rot}deg) translateY(${drop - lift}px)`;
}

/**
 * Repaint the whole table from state. `opts.dealtUids` marks freshly drawn
 * player cards so they animate in from the deck.
 */
export function render(state, opts = {}) {
  const keeper = KEEPERS[state.duel];
  els.foeName.textContent = keeper.name;
  els.foeGlyph.textContent = keeper.glyph;
  els.foeGlyph.style.color = keeper.hue;
  paintDuelist(state.foe, els.foeFill, els.foeHp, els.foeStatus);
  paintDuelist(state.player, els.playerFill, els.playerHp, els.playerStatus);
  els.foeDeckCount.textContent = state.foe.deck.length;
  els.playerDeckCount.textContent = state.player.deck.length;
  els.duelLabel.textContent = `Duel ${['I', 'II', 'III'][state.duel]} of III · ${keeper.name}`;
  els.roundLabel.textContent = `Round ${state.round}`;
  els.scoreLabel.textContent = `Score ${Math.max(0, computeScore(state))}`;
  els.logLine.textContent = state.log[state.log.length - 1] || '';

  // Energy orbs: filled = available now, hollow = spent this turn.
  const maxOrbs = Math.max(state.player.energy, opts.energyAtTurnStart || 0, 3);
  let orbs = '<span class="energy-label">ENERGY</span>';
  for (let i = 0; i < maxOrbs; i++) orbs += `<span class="orb${i < state.player.energy ? ' full' : ''}"></span>`;
  orbs += `<span class="energy-num">${state.player.energy}</span>`;
  els.energyRow.innerHTML = orbs;

  // Intent banner.
  if (state.intent && (state.phase === 'play' || state.phase === 'enemy')) {
    els.intent.style.visibility = 'visible';
    els.intentLine.textContent = intentLine(state.intent.summary);
    els.intentHint.textContent = intentHint(state);
    const s = state.intent.summary;
    els.intent.classList.toggle('lethal', s.dmg >= state.player.hp + state.player.shield && s.dmg > 0);
  } else {
    els.intent.style.visibility = 'hidden';
  }

  // Keeper hand: backs, fanned.
  els.foeHand.innerHTML = '';
  state.foe.hand.forEach((card, i) => {
    const back = cardBackElement();
    back.style.transform = fanTransform(i, state.foe.hand.length, 0);
    back.dataset.uid = card.uid;
    els.foeHand.appendChild(back);
  });

  // Player hand: faces, playable state, resonance badges, key hints.
  els.playerHand.innerHTML = '';
  const myTurn = state.phase === 'play';
  state.player.hand.forEach((card, i) => {
    const affordable = canAfford(state.player, card);
    const res = myTurn && resonates(state.player, card);
    const el = cardElement(card, { keyHint: i + 1, resonant: res });
    if (state.player.hand.length > 5) el.style.margin = '0 -24px';
    el.style.transform = fanTransform(i, state.player.hand.length, 0);
    el.classList.toggle('playable', myTurn && affordable);
    el.classList.toggle('unplayable', !myTurn || !affordable);
    if (res) el.classList.add('resonant');
    if (opts.dealtUids?.has(card.uid)) {
      el.classList.add('dealt');
      el.style.animationDelay = `${[...opts.dealtUids].indexOf(card.uid) * 90}ms`;
    }
    el.addEventListener('click', () => opts.onCardClick?.(card, el));
    el.addEventListener('mouseenter', () => opts.onCardHover?.(card));
    els.playerHand.appendChild(el);
  });

  els.endTurn.disabled = !myTurn;
  els.endTurn.textContent = state.phase === 'enemy' ? 'Keeper is playing…' : 'End Turn ⏎';
}

/** A floating number over a portrait: -11, +5 shield, ☠ 3… */
export function floater(text, kind, side, big = false) {
  const el = document.createElement('div');
  el.className = `floater ${kind}${big ? ' big' : ''}`;
  el.textContent = text;
  const anchor = side === 'foe' ? { x: 130, y: 158 } : { x: 130, y: 548 };
  el.style.left = `${anchor.x + (Math.random() * 70 - 35)}px`;
  el.style.top = `${anchor.y}px`;
  els.fx.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

/** Burst of coloured sparks at a point (card landings, victory). */
export function sparks(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.style.background = color;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    els.fx.appendChild(el);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 60 + Math.random() * 130;
    el.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * dist - 4}px, ${Math.sin(angle) * dist + 46}px) scale(0.15)`, opacity: 0 },
    ], { duration: 620 + Math.random() * 420, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => el.remove();
  }
}

/** Frozen spark field for the victory screenshot (no animation clock). */
export function frozenSparks(color) {
  const spots = [[300,180],[420,120],[640,90],[860,120],[980,190],[520,240],[760,240],[640,300],[380,330],[900,330],[240,300],[1040,300]];
  for (const [x, y] of spots) {
    const el = document.createElement('div');
    el.className = 'spark';
    el.style.cssText = `left:${x}px;top:${y}px;background:${color};width:13px;height:13px;box-shadow:0 0 16px ${color}`;
    els.fx.appendChild(el);
  }
}

export function showBanner(title, sub = '', ms = 1500) {
  els.bannerTitle.textContent = title;
  els.bannerSub.textContent = sub;
  els.banner.classList.remove('hidden');
  if (ms > 0) setTimeout(() => els.banner.classList.add('hidden'), ms);
}
export function hideBanner() { els.banner.classList.add('hidden'); }

export function hurtFlash(side) {
  const el = side === 'foe' ? els.foePortrait : els.playerPortrait;
  el.classList.remove('hurt');
  void el.offsetWidth;
  el.classList.add('hurt');
}

export function shakeStage() {
  els.stage.classList.remove('shake');
  void els.stage.offsetWidth;
  els.stage.classList.add('shake');
}

/** Effect icon + signed amount for floaters, e.g. "⚔ -11". */
export function fxFloaterText(effect) {
  const icon = FX_ICON[effect.kind];
  if (effect.kind === 'dmg') return effect.through > 0 ? `${icon} -${effect.through}` : `${icon} blocked`;
  if (effect.kind === 'heal') return `${icon} +${effect.amount}`;
  if (effect.kind === 'shield') return `${icon} +${effect.amount}`;
  if (effect.kind === 'poison') return `${icon} +${effect.amount}`;
  if (effect.kind === 'draw') return `${icon} +${effect.amount}`;
  if (effect.kind === 'energy') return `${icon} +${effect.amount}`;
  return `${icon} ${effect.amount}`;
}
