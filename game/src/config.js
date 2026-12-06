// Lowtide Lantern — tuning numbers, palette, field size and item definitions.
// Nothing here draws or decides anything; it is the single place to tune the game.

// Logical playfield. The canvas is always 1280x720 and CSS scales it to the window.
export const FIELD_W = 1280;
export const FIELD_H = 720;

// Ground line each scene walks on (feet y). Scenes may override with their own groundY.
export const GROUND_Y = 620;

// Nia's walk speed in logical pixels per second — brisk, so no walk ever drags.
export const WALK_SPEED = 420;
// How close Nia must be to a hotspot before its interaction fires.
export const ARRIVE_DIST = 46;
// Keyboard walk speed matches click-to-walk speed.
export const KEY_WALK_SPEED = 420;

// One coherent art voice: dusk blues/teals against warm amber lamplight.
export const PALETTE = {
  skyTop: '#1b2a4a',
  skyMid: '#2e4a6b',
  skyHorizon: '#e08a4e',
  seaDeep: '#16324a',
  seaLight: '#2a5a74',
  sand: '#8a6f52',
  pierWood: '#6b4a33',
  pierWoodDark: '#4e3423',
  cloak: '#3a4a6b',
  cloakDark: '#2a3550',
  skin: '#e8b88a',
  amber: '#ffb347',
  amberBright: '#ffd27a',
  lampGlow: '#ffcf7d',
  cottageWall: '#7a5238',
  cottageFloor: '#5a3d28',
  brass: '#c9973f',
  ink: '#101623',
  panel: '#101a2cee',
  panelEdge: '#ffb347',
  text: '#f4ead6',
  muted: '#b9c4d6',
};

// Item definitions: id, label shown in the inventory strip, and a short description.
export const ITEMS = {
  hook: { id: 'hook', label: 'Fish hook', blurb: 'A sturdy iron hook, bent just right for prying.' },
  pipe: { id: 'pipe', label: "Bram's pipe", blurb: 'Bram’s old pipe, lost under a loose plank.' },
  key: { id: 'key', label: 'Iron key', blurb: 'Heavy iron key to the lighthouse door.' },
  flint: { id: 'flint', label: 'Flint', blurb: 'Bram’s flint. One good strike makes a spark.' },
  oil: { id: 'oil', label: 'Oil can', blurb: 'Lamp oil, smelling faintly of the sea.' },
  wick: { id: 'wick', label: 'Spare wick', blurb: 'A clean spare wick, still stiff with newness.' },
};

// The order items appear in the inventory strip.
export const ITEM_ORDER = ['hook', 'pipe', 'key', 'flint', 'oil', 'wick'];

/** Deterministic PRNG (mulberry32) so ?seed=N stages identical gulls and waves. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
