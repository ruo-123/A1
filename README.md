# Lowtide Lantern

An original point-and-click adventure for the make.fun best-game bounty.
Nia, apprentice keeper of the Lowtide lighthouse, must relight the great
lamp before the tide-festival fleet reaches the rocks.

## Story

Dusk is falling on the pier, the lamp is dark, and the fleet is an hour
out. Old Bram has the lighthouse key — but he has lost his pipe. Find it,
earn his trust, climb to the lamp room, and light the great lantern.

## How to play

- **Mouse:** click a hotspot to walk Nia there — the interaction fires on
  arrival. Hover a hotspot to see what it does. Click an inventory item to
  select it, then click a hotspot to use it on that hotspot. Right-click or
  Esc deselects.
- **Keyboard:** Arrow keys / A,D walk; Enter or E interacts with the
  hovered (or nearest) hotspot; Esc closes dialogue / deselects; M mutes;
  R restarts after winning.
- **Goal:** light the lantern. The ending panel shows your time and clicks,
  and the best time is kept (localStorage, fail-safe if unavailable).

## The puzzle chain

1. **The Pier** — take the fish hook from the post; use the hook on the
   loose plank to pry it up and find Bram's pipe; give the pipe to Bram —
   he gives you the iron key and his flint, and remembers you. Unlock the
   lighthouse door with the key.
2. **The Keeper's Cottage** — take the oil can from the shelf; use the
   hook on the stuck drawer to pry it open and find the spare wick. The
   portrait and fireplace are worth a look. Climb the stairs.
3. **The Lamp Room** — use the oil can on the lantern, then the wick, then
   strike the flint. Light!

Every hotspot does something — a line at minimum — and there are no dead
ends: anything you need can always be picked up or re-tried.

## File structure

```
main.ts                  Node 22 entry: copies game/ + screenshots/ to /output, writes dossier.json
serve.ts                 Dev static server: node serve.ts -> http://localhost:8080
vendor/makefun-game.ts   make.fun dossier library (copied unchanged from the kit)
game/index.html          Canvas + status line, loads src/main.js as a module
game/src/config.js       Tuning numbers, palette, field size, item definitions
game/src/audio.js        All sound, synthesized with WebAudio (no audio files)
game/src/story.js        Scene / hotspot / dialogue data + pure puzzle rules
game/src/world.js        State machine: scene, walking, inventory, flags, win
game/src/input.js        Pointer + keyboard input, hover tracking, click dispatch
game/src/render.js       All painting: scenes, characters, UI, title / ending
game/src/shots.js        ?shot= staging via the real action handlers
game/src/main.js         Boot, fixed-step loop, ?shot= handling, __shotReady
screenshots/             3-4 JPEGs (first by name is the cover)
```

Screenshot staging: open `?shot=start|play|lamp|end&seed=N` — each stage
runs the real take / use / talk handlers to reach that scene, paints it,
and sets `window.__shotReady = true` after 2 paints.

## Credits

Original work, written for this bounty. All art is painted in code on
canvas and all sounds are synthesized with WebAudio — no external assets,
no network requests, no copied game, art, sounds, or names. MIT licensed.
