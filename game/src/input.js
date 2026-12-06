// Lowtide Lantern — pointer + keyboard input.
// Pointer coordinates are converted from screen space to the 1280x720 field.
// Clicking a hotspot walks Nia there and fires it; clicking empty ground just
// walks; clicking an inventory item selects it. Esc / right-click deselects.

import { FIELD_W, FIELD_H } from './config.js';
import { ITEM_ORDER } from './config.js';
import {
  startGame, interact, walkTo, hotspotAt, hotspotById, nearestHotspot,
  closeDialogue, finishDialogue, dialogueDone, say,
} from './world.js';
import { ensureAudio, startAmbience, toggleMute, sfxClick } from './audio.js';

/** Convert a pointer event to logical field coordinates. */
export function toField(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD_W,
    y: ((event.clientY - rect.top) / rect.height) * FIELD_H,
  };
}

// Inventory strip geometry — must match render.js's layout exactly.
export const INV = { y: 596, slot: 92, h: 52 };

/** Which inventory slot (item id) sits under field point (x, y), or null. */
function inventoryHit(world, x, y) {
  if (y < INV.y || y > INV.y + INV.h) return null;
  const ids = ITEM_ORDER.filter((id) => world.inventory.has(id));
  const totalW = ids.length * INV.slot;
  const x0 = (FIELD_W - totalW) / 2;
  const i = Math.floor((x - x0) / INV.slot);
  if (i < 0 || i >= ids.length) return null;
  const cx = x0 + i * INV.slot + INV.slot / 2;
  if (Math.abs(x - cx) > 34) return null;
  return ids[i];
}

/** Wire up all input on the canvas. `hooks` lets main.js react (sounds, etc.). */
export function bindInput(canvas, world, hooks = {}) {
  const onFirstGesture = () => { ensureAudio(); startAmbience(); };

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toField(canvas, event);
    if (world.mode !== 'playing') { world.hover = null; return; }
    const h = hotspotAt(world, x, y);
    world.hover = h ? h.id : null;
    canvas.style.cursor = h ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', (event) => {
    onFirstGesture();
    if (event.button === 2) { // right-click deselects
      world.selected = null;
      closeDialogue(world);
      return;
    }
    if (event.button !== 0) return;
    const { x, y } = toField(canvas, event);
    world.clicks++;

    if (world.mode === 'title') { sfxClick(); startGame(world); hooks.onStart?.(); return; }
    if (world.mode === 'won') return; // R restarts; clicks on the panel do nothing

    // Typing dialogue: first click finishes the line, second closes it.
    if (world.dialogue && !dialogueDone(world)) { finishDialogue(world); return; }

    const item = inventoryHit(world, x, y);
    if (item) {
      sfxClick();
      world.selected = world.selected === item ? null : item;
      return;
    }
    const hotspot = hotspotAt(world, x, y);
    if (hotspot) {
      sfxClick();
      interact(world, hotspot.id, world.selected);
      return;
    }
    // Empty ground: walk there (and clear any half-typed line first).
    if (world.dialogue) closeDialogue(world);
    walkTo(world, x, y);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    onFirstGesture();

    if (key === 'm' || key === 'M') { toggleMute(); hooks.onMute?.(); return; }

    if (world.mode === 'title') {
      if (key === 'Enter' || key === ' ') { sfxClick(); startGame(world); hooks.onStart?.(); }
      return;
    }
    if (world.mode === 'won') {
      if (key === 'r' || key === 'R' || key === 'Enter') { sfxClick(); startGame(world); hooks.onStart?.(); }
      return;
    }

    if (key === 'Escape') {
      if (world.selected) { world.selected = null; return; }
      closeDialogue(world);
      return;
    }
    if (key === 'Enter' || key === 'e' || key === 'E') {
      if (world.dialogue && !dialogueDone(world)) { finishDialogue(world); return; }
      if (world.dialogue) closeDialogue(world);
      const target = world.hover ? hotspotById(world, world.hover) : nearestHotspot(world);
      if (target) { sfxClick(); interact(world, target.id, world.selected); }
      return;
    }
    // A / D / arrows walk directly (no click-to-walk queue).
    if (key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ArrowRight' || key === 'd' || key === 'D') {
      const dir = (key === 'ArrowLeft' || key === 'a' || key === 'A') ? -1 : 1;
      world.pending = null;
      world.walkTarget = null;
      world.player.facing = dir;
      world.player.walking = true;
      world.player.x += dir * 14; // one keyframe step; held keys repeat via keydown
      const ground = world.player.y;
      world.player.x = Math.max(40, Math.min(FIELD_W - 40, world.player.x));
      world.player.y = ground;
      return;
    }
    // (Tab is left unbound: hover + Enter already covers keyboard play.)
  });

  // Keyboard walking needs a keyup to stop the walk animation cleanly.
  window.addEventListener('keyup', (event) => {
    const k = event.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ArrowRight' || k === 'd' || k === 'D') {
      world.player.walking = false;
    }
  });
}
