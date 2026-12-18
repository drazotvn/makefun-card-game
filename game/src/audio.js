// audio.js — procedural WebAudio for Sigilfall. No samples: every sound is
// oscillators and filtered noise shaped in code. A slow two-oscillator pad
// hums under the table; card sounds are short and tactile. M mutes.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return false; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 0.08);
}
export function isMuted() { return muted; }

/** A single shaped tone. type/freq glide to endFreq over dur seconds. */
function tone({ type = 'sine', freq = 440, end = null, dur = 0.18, gain = 0.2, delay = 0 }) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Filtered noise burst — card slides, hits, whooshes. */
function noise({ dur = 0.15, gain = 0.15, from = 3000, to = 500, delay = 0, q = 0.8 }) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  deal() { noise({ dur: 0.16, gain: 0.10, from: 4200, to: 1400 }); },
  draw() { noise({ dur: 0.12, gain: 0.08, from: 5200, to: 2200 }); },
  hover() { tone({ type: 'sine', freq: 880, dur: 0.05, gain: 0.03 }); },
  play() { noise({ dur: 0.13, gain: 0.16, from: 2600, to: 700 }); tone({ type: 'triangle', freq: 320, end: 190, dur: 0.12, gain: 0.14 }); },
  flip() { noise({ dur: 0.18, gain: 0.13, from: 1800, to: 4800 }); },
  hit(big = false) {
    noise({ dur: big ? 0.34 : 0.2, gain: big ? 0.34 : 0.22, from: 1400, to: 160 });
    tone({ type: 'sine', freq: big ? 130 : 170, end: 52, dur: big ? 0.4 : 0.26, gain: 0.32 });
  },
  shield() { tone({ type: 'triangle', freq: 620, end: 940, dur: 0.22, gain: 0.14 }); tone({ type: 'sine', freq: 1240, dur: 0.3, gain: 0.07, delay: 0.04 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ type: 'sine', freq: f, dur: 0.32, gain: 0.11, delay: i * 0.09 })); },
  poison() { tone({ type: 'sawtooth', freq: 300, end: 140, dur: 0.3, gain: 0.07 }); noise({ dur: 0.3, gain: 0.06, from: 900, to: 300, q: 4 }); },
  energy() { tone({ type: 'square', freq: 740, end: 1480, dur: 0.14, gain: 0.06 }); },
  resonance() { [660, 990].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.28, gain: 0.13, delay: i * 0.07 })); },
  turn() { tone({ type: 'triangle', freq: 392, dur: 0.14, gain: 0.1 }); tone({ type: 'triangle', freq: 587, dur: 0.2, gain: 0.1, delay: 0.1 }); },
  denied() { tone({ type: 'square', freq: 180, end: 140, dur: 0.14, gain: 0.07 }); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.55, gain: 0.16, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone({ type: 'triangle', freq: f, dur: 0.6, gain: 0.15, delay: i * 0.18 })); },
};

/** Start the quiet table pad (two detuned sines through a slow filter LFO). */
export function startPad() {
  if (!ensure() || padNodes) return;
  const g = ctx.createGain();
  g.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 190;
  lfo.connect(lfoGain).connect(filter.frequency);
  const oscs = [110, 164.8, 220].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = i * 4 - 4;
    o.connect(filter);
    o.start();
    return o;
  });
  filter.connect(g).connect(master);
  lfo.start();
  padNodes = { oscs, lfo, g };
}
