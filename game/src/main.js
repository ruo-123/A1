// Lowtide Lantern — boot, fixed-step loop, ?shot= staging, __shotReady.
// The game is plain static files: canvas + ES modules, no network requests.

import { FIELD_W, FIELD_H } from './config.js';
import { createWorld, update } from './world.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { sfxPickup, sfxPry, sfxDoor, sfxGull, sfxWhoosh, sfxSuccess } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

// Fixed logical size; CSS scales the canvas to the window.
canvas.width = FIELD_W;
canvas.height = FIELD_H;

// ?shot=start|play|lamp|end&seed=N — deterministic staging for screenshots.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261206') || 20261206;

const world = createWorld(seed);
bindInput(canvas, world);

let paints = 0; // staged shots report ready after 2 real paints

if (shot) {
  try {
    stageShot(world, shot);
  } catch (err) {
    // A bad shot name must fail loudly, not silently stage the title screen.
    console.error(err);
    document.title = `Lowtide Lantern — shot error: ${err.message}`;
  }
}

/** Play the one sound the last action asked for, then clear it. */
function playPendingSound() {
  if (!world.sound) return;
  const name = world.sound;
  world.sound = null;
  if (name === 'pickup') sfxPickup();
  else if (name === 'pry') sfxPry();
  else if (name === 'door') sfxDoor();
  else if (name === 'gull') sfxGull();
  else if (name === 'light') { sfxWhoosh(); sfxSuccess(); }
}

/** Keep the screen-reader status line in step with the game. */
function updateStatus() {
  if (!status) return;
  if (world.mode === 'title') status.textContent = 'Lowtide Lantern. Title screen. Click to begin.';
  else if (world.mode === 'won') status.textContent = 'The lamp is lit! The fleet is safe. Press R to play again.';
  else if (world.dialogue) status.textContent = `${world.dialogue.speaker}: ${world.dialogue.text}`;
}

// Fixed-step loop: 60 updates/sec, render every frame.
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;

function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    update(world, STEP / 1000);
    playPendingSound();
    acc -= STEP;
  }
  render(ctx, world);
  updateStatus();
  paints++;
  if (shot && paints >= 2 && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
