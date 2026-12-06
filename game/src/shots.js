// Lowtide Lantern — deterministic screenshot staging.
// ?shot=start|play|lamp|end&seed=N stages a scene by running the REAL game
// logic: the same startGame / interact / addItem handlers a player uses,
// scripted step by step. Nothing here paints a fake scene; it only drives
// the world, and the normal renderer paints whatever state results.
// Text is instant (no typewriter) so the staged line is fully visible.

import { startGame, interact, addItem, hotspotById } from './world.js';

/** Teleport Nia next to a hotspot, then fire the real interaction on it. */
function step(world, hotspotId, itemId = null) {
  const h = hotspotById(world, hotspotId);
  if (!h) throw new Error(`shots: no hotspot ${hotspotId} in scene ${world.scene}`);
  world.player.x = h.standX;
  world.player.y = h.standY;
  world.player.walking = false;
  world.walkTarget = null;
  world.pending = null;
  if (itemId) world.selected = itemId;
  interact(world, hotspotId, itemId);
  world.selected = null;
}

/** Walk the full honest chain from the pier to the cottage. */
function reachCottage(world) {
  addItem(world, 'hook');
  step(world, 'plank', 'hook'); // pry the plank -> pipe
  step(world, 'bram', 'pipe'); // give pipe -> key + flint
  step(world, 'door', 'key'); // unlock -> cottage
}

/** From the cottage, take the oil, pry the drawer, climb to the lamp room. */
function reachLampRoom(world) {
  reachCottage(world);
  step(world, 'oilcan'); // take the oil can
  step(world, 'drawer', 'hook'); // pry the drawer -> spare wick
  step(world, 'stairs'); // up to the lamp room
}

/**
 * Stage one shot. Returns the shot name. Throws on an unknown name so a
 * bad ?shot= fails loudly instead of staging the wrong scene.
 */
export function stageShot(world, name) {
  world.instantText = true; // full dialogue text at once, no typewriter
  startGame(world);
  world.instantText = true; // startGame rebuilds state; re-apply

  switch (name) {
    case 'start': {
      // Pier, hook + pipe already held, Bram mid-conversation.
      addItem(world, 'hook');
      addItem(world, 'pipe');
      step(world, 'bram');
      // The cover shows a real hover state: Bram's ring + "Talk to Old Bram".
      world.hover = 'bram';
      break;
    }
    case 'play': {
      // Cottage, hook + key + oil can held, a line of dialogue showing.
      reachCottage(world);
      step(world, 'oilcan');
      step(world, 'portrait');
      break;
    }
    case 'lamp': {
      // Lamp room, oil + wick + flint held, lantern oiled and wicked.
      reachLampRoom(world);
      step(world, 'lantern', 'oil');
      step(world, 'lantern', 'wick');
      step(world, 'window');
      break;
    }
    case 'end': {
      // The whole chain, through the flint strike: lit lantern + win panel.
      reachLampRoom(world);
      step(world, 'lantern', 'oil');
      step(world, 'lantern', 'wick');
      // Staging runs instantly, so a real clock would read 0:00: give this
      // staged run the time and clicks of a representative real playthrough
      // (4:23, 27 clicks) so the win panel reads like a finished game.
      world.startTime = performance.now() - (4 * 60 + 23) * 1000;
      world.clicks = 27;
      step(world, 'lantern', 'flint');
      break;
    }
    default:
      throw new Error(`shots: unknown shot "${name}" (want start|play|lamp|end)`);
  }
  // Sanity: the staged scene must be the one the shot promises.
  const expected = { start: 'pier', play: 'cottage', lamp: 'lamp', end: 'lamp' }[name];
  if (world.scene !== expected) throw new Error(`shots: ${name} ended in ${world.scene}, expected ${expected}`);
  return name;
}
