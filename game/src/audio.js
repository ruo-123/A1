// Lowtide Lantern — all sound, synthesized with WebAudio. No audio files.
// Every effect is built from oscillators / filtered noise at call time, so the
// game loads nothing over the network and plays fully offline.

let ctx = null; // AudioContext, created lazily on the first user gesture.
let master = null; // Master gain (mute lives here).
let muted = false;
let ambienceNodes = null; // { noise, gain, lfo } for the waves loop, or null.

/** Create (or return) the audio context. Safe to call before any gesture; it just stays suspended. */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

/** Mute / unmute everything. Returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

/** Short decaying tone. `type` is an oscillator type, `slideTo` an optional end frequency. */
function tone({ freq = 440, slideTo = null, dur = 0.12, type = 'sine', vol = 0.25, delay = 0 }) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** Filtered noise burst (waves, scrapes, whooshes). */
function noiseBurst({ dur = 0.3, vol = 0.2, freq = 1200, q = 1, slideTo = null, delay = 0, type = 'bandpass' }) {
  if (!ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

// ---- named effects (the names world.js / input.js call) ----

export function sfxClick() { tone({ freq: 660, slideTo: 520, dur: 0.06, type: 'triangle', vol: 0.18 }); }
export function sfxPickup() {
  tone({ freq: 523, dur: 0.1, type: 'sine', vol: 0.22 });
  tone({ freq: 784, dur: 0.16, type: 'sine', vol: 0.22, delay: 0.07 });
}
export function sfxDoor() {
  // A slow wooden creak: low sawtooth sliding up with a little wobble.
  tone({ freq: 90, slideTo: 170, dur: 0.55, type: 'sawtooth', vol: 0.1 });
  noiseBurst({ dur: 0.5, vol: 0.06, freq: 500, slideTo: 900 });
}
export function sfxPry() {
  noiseBurst({ dur: 0.28, vol: 0.22, freq: 2400, slideTo: 700, q: 2 });
  tone({ freq: 180, slideTo: 90, dur: 0.15, type: 'square', vol: 0.08, delay: 0.05 });
}
export function sfxWhoosh() {
  noiseBurst({ dur: 0.7, vol: 0.25, freq: 400, slideTo: 3200, q: 0.8 });
}
export function sfxSuccess() {
  // Rising arpeggio: C – E – G – C.
  [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.28, type: 'triangle', vol: 0.22, delay: i * 0.09 }));
}
export function sfxGull() {
  tone({ freq: 1400, slideTo: 900, dur: 0.16, type: 'sine', vol: 0.1 });
  tone({ freq: 1600, slideTo: 1100, dur: 0.14, type: 'sine', vol: 0.08, delay: 0.18 });
}
export function sfxStep() { tone({ freq: 140, slideTo: 90, dur: 0.05, type: 'sine', vol: 0.05 }); }

/** Quiet looping waves: brown-ish noise through a slow-breathing lowpass. Call once after the first gesture. */
export function startAmbience() {
  if (!ensureAudio() || ambienceNodes) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02; // leaky integrator: soft brown noise
    data[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09; // one slow swell every ~11 s
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
  ambienceNodes = { src, gain, lfo };
}
