// Lowtide Lantern — world state machine: scene, player walk, inventory,
// flags, selected item, dialogue, action resolution and the win condition.
// No drawing, no DOM. Rendering reads this state; input writes through it.

import { FIELD_W, GROUND_Y, WALK_SPEED, ARRIVE_DIST, ITEMS } from './config.js';
import { SCENES, resolve } from './story.js';
import { mulberry32 } from './config.js';

export const TITLE = 'title'; // title screen
export const PLAYING = 'playing';
export const WON = 'won';

/** Fresh world state. `seed` drives the deterministic decoration (gulls). */
export function createWorld(seed = 20261206) {
  return {
    mode: TITLE,
    scene: 'pier',
    player: { x: 640, y: GROUND_Y, facing: 1, walking: false },
    walkTarget: null, // { x, y } or null
    pending: null, // { hotspotId, itemId } to fire on arrival
    inventory: new Set(),
    selected: null, // selected inventory item id, or null
    flags: {
      hookTaken: false, plankPried: false, pipeGiven: false,
      doorUnlocked: false, oilTaken: false, drawerOpened: false,
      lanternOiled: false, lanternWicked: false, lampLit: false,
    },
    dialogue: null, // { speaker, text, shown, instant } or null
    instantText: false, // true in screenshot staging: typewriter skipped
    hover: null, // hovered hotspot id, or null
    clicks: 0,
    startTime: 0, // performance.now() when play begins
    elapsedMs: 0,
    winTimeMs: null,
    bestMs: loadBest(),
    rng: mulberry32(seed),
    seed,
    time: 0, // seconds since boot, drives ambient animation
    beamAngle: 0, // sweeps once the lamp is lit
    gulls: null, // seeded decoration, built lazily
  };
}

/** Best time in localStorage; fail-safe (private mode, blocked storage). */
export function loadBest() {
  try {
    const v = window.localStorage.getItem('lowtide-best-ms');
    const n = v === null ? null : Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch { return null; }
}
function saveBest(ms) {
  try { window.localStorage.setItem('lowtide-best-ms', String(ms)); } catch { /* storage unavailable: best time just isn't kept */ }
}

/** Start (or restart) a run: title -> pier, everything reset. */
export function startGame(world) {
  const best = world.bestMs;
  const seed = world.seed;
  Object.assign(world, createWorld(seed));
  world.bestMs = best;
  world.mode = PLAYING;
  world.startTime = performance.now();
  world.player = { x: 640, y: GROUND_Y, facing: -1, walking: false };
}

/** Add an item (real inventory path — staging uses this too). */
export function addItem(world, id) {
  if (ITEMS[id]) world.inventory.add(id);
}
export function removeItem(world, id) {
  world.inventory.delete(id);
  if (world.selected === id) world.selected = null;
}
export function hasItem(world, id) { return world.inventory.has(id); }

/** Show a dialogue line. In shot mode the full text appears at once. */
export function say(world, speaker, text) {
  world.dialogue = { speaker, text, shown: world.instantText ? text.length : 0, instant: world.instantText };
}

/** Advance the typewriter by dt seconds. Returns true while text is still typing. */
export function tickDialogue(world, dt) {
  const d = world.dialogue;
  if (!d || d.instant || d.shown >= d.text.length) return false;
  d.shown = Math.min(d.text.length, d.shown + dt * 55); // ~55 chars/sec
  return d.shown < d.text.length;
}
export function dialogueDone(world) {
  const d = world.dialogue;
  return !d || d.shown >= d.text.length;
}
/** Instantly finish the current line (Enter/click during typing). */
export function finishDialogue(world) {
  if (world.dialogue) world.dialogue.shown = world.dialogue.text.length;
}
/** Close the dialogue bar. */
export function closeDialogue(world) { world.dialogue = null; }

/** Hotspot lookup in the current scene. */
export function hotspotById(world, id) {
  return SCENES[world.scene].hotspots.find((h) => h.id === id) || null;
}
export function hotspotAt(world, x, y) {
  for (const h of SCENES[world.scene].hotspots) {
    const dx = x - h.x, dy = y - h.y;
    if (dx * dx + dy * dy <= h.r * h.r) return h;
  }
  return null;
}
export function nearestHotspot(world) {
  let best = null, bestD = Infinity;
  for (const h of SCENES[world.scene].hotspots) {
    const d = Math.hypot(h.x - world.player.x, h.y - world.player.y);
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}

/**
 * The one action entry point — clicks, keyboard and screenshot staging all
 * call this. Nia walks to the hotspot first; the rule fires on arrival.
 * If she is already close, it fires immediately.
 */
export function interact(world, hotspotId, itemId = null) {
  const hotspot = hotspotById(world, hotspotId);
  if (!hotspot || world.mode !== PLAYING) return false;
  const item = itemId || world.selected;
  const dx = hotspot.standX - world.player.x;
  const dy = hotspot.standY - world.player.y;
  if (Math.hypot(dx, dy) > ARRIVE_DIST) {
    world.walkTarget = { x: hotspot.standX, y: hotspot.standY };
    world.pending = { hotspotId, itemId: item };
    world.player.walking = true;
    return true;
  }
  fireAction(world, hotspotId, item);
  return true;
}

/** Walk straight toward a point (click on empty ground / keyboard). */
export function walkTo(world, x, y) {
  if (world.mode !== PLAYING) return;
  world.pending = null;
  world.walkTarget = { x: Math.max(40, Math.min(FIELD_W - 40, x)), y: SCENES[world.scene].groundY };
  world.player.walking = true;
}

/** Per-frame update: walking, arrival, dialogue typing, beam sweep. */
export function update(world, dt) {
  world.time += dt;
  if (world.mode === PLAYING || world.mode === WON) tickDialogue(world, dt);
  if (world.flags.lampLit) world.beamAngle += dt * 0.55; // slow celebratory sweep

  const p = world.player;
  if (!world.walkTarget) { p.walking = false; return; }
  const dx = world.walkTarget.x - p.x;
  const dy = world.walkTarget.y - p.y;
  const dist = Math.hypot(dx, dy);
  const step = WALK_SPEED * dt;
  if (dist <= Math.max(step, ARRIVE_DIST * 0.4)) {
    p.x = world.walkTarget.x;
    p.y = world.walkTarget.y;
    world.walkTarget = null;
    p.walking = false;
    if (world.pending) {
      const { hotspotId, itemId } = world.pending;
      world.pending = null;
      fireAction(world, hotspotId, itemId);
    }
    return;
  }
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  p.facing = dx >= 0 ? 1 : -1;
  p.walking = true;
}

/** Apply one resolved action: dialogue, items, flags, scene change, win. */
function fireAction(world, hotspotId, itemId) {
  const result = resolve(world, hotspotId, itemId);
  world.selected = null; // using an item always deselects it
  for (const id of result.give || []) addItem(world, id);
  for (const id of result.take || []) removeItem(world, id);
  Object.assign(world.flags, result.setFlag || {});
  say(world, result.speaker, result.text);
  world.sound = result.sound || null; // main.js plays it once, then clears
  if (result.goto) changeScene(world, result.goto);
  if (result.win) winGame(world);
}

/** Move Nia to a new scene (keeps inventory, flags, dialogue). */
export function changeScene(world, sceneId) {
  world.scene = sceneId;
  world.walkTarget = null;
  world.pending = null;
  world.player.walking = false;
  const ground = SCENES[sceneId].groundY;
  // Enter at a sensible door-side spot.
  world.player.x = sceneId === 'pier' ? 200 : sceneId === 'cottage' ? 200 : 640;
  world.player.y = ground;
  world.player.facing = 1;
}

/** Win: stop the clock, record the best time, switch to the ending panel. */
function winGame(world) {
  world.mode = WON;
  world.winTimeMs = performance.now() - world.startTime;
  world.elapsedMs = world.winTimeMs;
  if (world.bestMs === null || world.winTimeMs < world.bestMs) {
    world.bestMs = world.winTimeMs;
    saveBest(world.winTimeMs);
  }
  world.sound = 'light'; // whoosh + arpeggio, played by main.js
}

/** "mm:ss" for the ending panel and title screen. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '—';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Seeded gull positions for the pier sky (built once per run). */
export function gulls(world) {
  if (world.gulls) return world.gulls;
  const rng = mulberry32(world.seed);
  world.gulls = Array.from({ length: 4 }, (_, i) => ({
    x: 150 + rng() * 950, y: 90 + rng() * 130, speed: 12 + rng() * 18, phase: rng() * Math.PI * 2, i,
  }));
  return world.gulls;
}
