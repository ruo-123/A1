// Lowtide Lantern — all painting. Canvas gradients, layered shapes and soft
// glows; no flat placeholder rectangles, no external images.
// The canvas is 1280x720 logical; CSS scales it to the window.

import { FIELD_W, FIELD_H, PALETTE, ITEMS, ITEM_ORDER } from './config.js';
import { SCENES, hotspotActionLabel } from './story.js';
import { gulls, formatTime } from './world.js';
import { INV } from './input.js';

const P = PALETTE;

// ---------------------------------------------------------------- helpers

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, x, y, radius, color, alpha = 0.55) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function text(ctx, str, x, y, { size = 16, color = P.text, font = 'Georgia, serif', align = 'left', bold = false } = {}) {
  ctx.save();
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** Soft sea: layered sine waves over a vertical gradient. */
function paintSea(ctx, y0, y1, t, base) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, P.seaLight);
  g.addColorStop(1, P.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, FIELD_W, y1 - y0);
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#9fd4e8';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = y0 + 18 + row * 22;
    ctx.beginPath();
    for (let x = 0; x <= FIELD_W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + t * (0.7 + row * 0.15) + row * 2) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  void base;
}

/** Dusk sky with a low amber sun-band on the horizon. */
function paintSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 430);
  g.addColorStop(0, P.skyTop);
  g.addColorStop(0.55, P.skyMid);
  g.addColorStop(1, P.skyHorizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD_W, 430);
  glow(ctx, 980, 400, 260, 'rgba(255,170,90,0.5)', 0.7); // setting sun glow
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(980, 405, 34, 0, Math.PI * 2);
  ctx.fill();
  // A few early stars up high.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 24; i++) {
    const x = (i * 173) % FIELD_W, y = (i * 97) % 130 + 10;
    ctx.fillRect(x, y, 2, 2);
  }
}

/** The lighthouse silhouette on the headland, lamp dark unless lit. */
function paintLighthouse(ctx, x, baseY, scale, lit, beamAngle) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  // Rock.
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.moveTo(-90, 0); ctx.lineTo(-60, -46); ctx.lineTo(70, -40); ctx.lineTo(110, 0);
  ctx.closePath(); ctx.fill();
  // Tower: tapered, with pale bands.
  ctx.fillStyle = '#dfe6ee';
  ctx.beginPath();
  ctx.moveTo(-26, -46); ctx.lineTo(-18, -260); ctx.lineTo(18, -260); ctx.lineTo(26, -46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#274b63';
  ctx.fillRect(-24, -120, 48, 26);
  ctx.fillRect(-22, -200, 44, 22);
  // Gallery + lamp room.
  ctx.fillStyle = '#1c2733';
  ctx.fillRect(-30, -292, 60, 12);
  ctx.fillRect(-24, -318, 48, 26);
  if (lit) {
    glow(ctx, 0, -305, 60, P.lampGlow, 0.9);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-20, -316, 40, 22);
  } else {
    ctx.fillStyle = '#0e1622';
    ctx.fillRect(-20, -316, 40, 22);
  }
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.moveTo(-28, -318); ctx.lineTo(0, -340); ctx.lineTo(28, -318); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (lit) paintBeam(ctx, x, baseY - 305 * scale, beamAngle);
}

/** A sweeping translucent beam from a lamp position. */
function paintBeam(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(angle) * 0.5 - 0.15);
  const g = ctx.createLinearGradient(0, 0, 900, 0);
  g.addColorStop(0, 'rgba(255,214,130,0.55)');
  g.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(900, -70);
  ctx.lineTo(900, 70);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- characters

/** Nia: hooded cloak, readable silhouette, small lantern glow at her side. */
function paintNia(ctx, world) {
  const { x, y, facing, walking } = world.player;
  const bob = walking ? Math.sin(world.time * 14) * 2 : Math.sin(world.time * 2) * 1;
  const lit = world.flags.lampLit;
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  // Her little lantern glows warm against the dusk — her readable signature.
  glow(ctx, facing * 26, -34, 46, P.lampGlow, 0.5);
  // Cloak.
  ctx.fillStyle = P.cloak;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(20, -70, 22, -44);
  ctx.lineTo(30, 0);
  ctx.lineTo(-30, 0);
  ctx.lineTo(-22, -44);
  ctx.quadraticCurveTo(-20, -70, 0, -72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.cloakDark; // cloak shading
  ctx.beginPath(); ctx.moveTo(-8, -70); ctx.lineTo(-4, 0); ctx.lineTo(-22, 0); ctx.lineTo(-18, -46); ctx.closePath(); ctx.fill();
  // Hood + face.
  ctx.fillStyle = P.cloakDark;
  ctx.beginPath(); ctx.arc(0, -66, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.skin;
  ctx.beginPath(); ctx.arc(facing * 4, -64, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.cloak; // hood rim
  ctx.beginPath(); ctx.arc(0, -70, 13, Math.PI, Math.PI * 2); ctx.fill();
  // Held lantern.
  ctx.strokeStyle = '#2a2118'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(facing * 18, -40); ctx.lineTo(facing * 26, -34); ctx.stroke();
  ctx.fillStyle = lit ? '#ffe9a8' : P.amberBright;
  roundRect(ctx, facing * 26 - 6, -36, 12, 14, 3); ctx.fill();
  ctx.fillStyle = '#2a2118'; ctx.fillRect(facing * 26 - 7, -38, 14, 3);
  // Feet mid-step.
  ctx.fillStyle = '#1d2436';
  const step = walking ? Math.sin(world.time * 14) * 6 : 0;
  ctx.fillRect(-12 + step, -4, 10, 5);
  ctx.fillRect(2 - step, -4, 10, 5);
  ctx.restore();
}

/** Old Bram, seated, mending nets beside a basket. */
function paintBram(ctx, t) {
  const x = 205, y = 560;
  ctx.save();
  ctx.translate(x, y);
  // Basket + net.
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(-44, -26); ctx.lineTo(8, -26); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9b18a'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-48 + i * 12, -24); ctx.lineTo(-40 + i * 12, -2); ctx.stroke(); }
  // Seated body: coat + beard + cap.
  ctx.fillStyle = '#5a4632';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(-26, -52, -6, -58); ctx.lineTo(14, -58); ctx.quadraticCurveTo(26, -50, 20, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc'; // beard
  ctx.beginPath(); ctx.moveTo(-6, -72); ctx.quadraticCurveTo(6, -72, 6, -56); ctx.quadraticCurveTo(0, -48, -6, -56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a06b';
  ctx.beginPath(); ctx.arc(0, -70, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3c4a2e'; // flat cap
  ctx.beginPath(); ctx.arc(0, -76, 12, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-12, -78, 26, 4);
  // Mending arm, gently bobbing.
  const bob = Math.sin(t * 2.2) * 3;
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(34, -18 + bob); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- scenes

function paintPier(ctx, world) {
  const t = world.time;
  paintSky(ctx);
  paintSea(ctx, 400, 560, t);
  // Distant fleet lights on the water.
  ctx.fillStyle = '#ffd27a';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 130 + Math.sin(t * 0.5 + i) * 4;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    ctx.globalAlpha = 0.4 + 0.6 * tw;
    ctx.fillRect(x, 438 + (i % 2) * 14, 3, 3);
  }
  ctx.globalAlpha = 1;
  // Headland + lighthouse (dark lamp until the win).
  paintLighthouse(ctx, 1095, 430, 0.85, world.flags.lampLit, world.beamAngle);
  // Gulls (seeded positions, drifting).
  for (const g of gulls(world)) {
    const gx = ((g.x + t * g.speed) % (FIELD_W + 120)) - 60;
    const gy = g.y + Math.sin(t + g.phase) * 10;
    ctx.strokeStyle = '#1c2733'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const flap = Math.sin(t * 6 + g.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 10, gy + flap); ctx.quadraticCurveTo(gx, gy - 3, gx, gy);
    ctx.quadraticCurveTo(gx, gy - 3, gx + 10, gy + flap);
    ctx.stroke();
  }
  // Pier deck: planks with gaps, posts, rope.
  const deck = ctx.createLinearGradient(0, 540, 0, 700);
  deck.addColorStop(0, P.pierWood);
  deck.addColorStop(1, P.pierWoodDark);
  ctx.fillStyle = deck;
  ctx.fillRect(0, 540, FIELD_W, 180);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let x = 0; x < FIELD_W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 540); ctx.lineTo(x, 720); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 600); ctx.lineTo(FIELD_W, 600); ctx.stroke();
  // Loose plank (lifts once pried).
  ctx.save();
  ctx.translate(420, 600);
  if (world.flags.plankPried) ctx.rotate(-0.22);
  ctx.fillStyle = '#8a6242';
  roundRect(ctx, -52, -10, 104, 20, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  ctx.restore();
  // Post with the fish hook.
  ctx.fillStyle = '#3d2a1a';
  ctx.fillRect(628, 470, 16, 80);
  ctx.fillStyle = '#2c1e12'; ctx.fillRect(620, 462, 32, 10);
  if (!world.flags.hookTaken) {
    ctx.strokeStyle = '#d8d8e0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(648, 520, 10, -0.4, Math.PI * 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(648, 510); ctx.lineTo(648, 498); ctx.stroke();
  }
  // Rowboat, bobbing at the pier's end.
  const bobY = Math.sin(t * 1.2) * 3;
  ctx.save();
  ctx.translate(990, 585 + bobY);
  ctx.fillStyle = '#7a4a30';
  ctx.beginPath(); ctx.moveTo(-70, 0); ctx.quadraticCurveTo(0, 26, 70, 0); ctx.lineTo(58, -14); ctx.lineTo(-58, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3420'; ctx.fillRect(-58, -14, 116, 6);
  ctx.restore();
  paintBram(ctx, t);
}

function paintCottage(ctx, world) {
  const t = world.time;
  // Warm walls, floor, rug.
  const wall = ctx.createLinearGradient(0, 0, 0, 560);
  wall.addColorStop(0, '#8a5f3f'); wall.addColorStop(1, P.cottageWall);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, FIELD_W, 560);
  ctx.fillStyle = '#6b4226'; ctx.fillRect(0, 0, FIELD_W, 14); // beam
  const floor = ctx.createLinearGradient(0, 560, 0, 720);
  floor.addColorStop(0, P.cottageFloor); floor.addColorStop(1, '#3d2716');
  ctx.fillStyle = floor; ctx.fillRect(0, 560, FIELD_W, 160);
  ctx.fillStyle = '#8a3b2e'; // rug
  ctx.beginPath(); ctx.ellipse(640, 650, 260, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9a05a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(640, 650, 230, 26, 0, 0, Math.PI * 2); ctx.stroke();
  // Window: warm amber focal point against the dusk.
  glow(ctx, 640, 200, 150, 'rgba(255,180,90,0.35)', 0.8);
  ctx.fillStyle = '#2a2118'; roundRect(ctx, 580, 120, 120, 150, 8); ctx.fill();
  const win = ctx.createLinearGradient(0, 130, 0, 260);
  win.addColorStop(0, '#2e4a6b'); win.addColorStop(1, '#e08a4e');
  ctx.fillStyle = win; ctx.fillRect(588, 128, 104, 134);
  ctx.fillStyle = '#2a2118'; ctx.fillRect(636, 128, 8, 134); ctx.fillRect(588, 190, 104, 8);
  // Fireplace with a live fire.
  ctx.fillStyle = '#4a3226'; roundRect(ctx, 70, 380, 150, 180, 8); ctx.fill();
  ctx.fillStyle = '#1c130c'; roundRect(ctx, 95, 430, 100, 110, 6); ctx.fill();
  const flick = Math.sin(t * 9) * 4 + Math.sin(t * 23) * 2;
  glow(ctx, 145, 505, 55, 'rgba(255,140,50,0.6)', 0.8);
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath(); ctx.moveTo(145, 530); ctx.quadraticCurveTo(120, 490 + flick, 145, 462); ctx.quadraticCurveTo(170, 490 - flick, 145, 530); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.moveTo(145, 530); ctx.quadraticCurveTo(132, 505, 145, 486); ctx.quadraticCurveTo(158, 505, 145, 530); ctx.fill();
  // Shelf with the oil can.
  ctx.fillStyle = '#4a3226'; ctx.fillRect(220, 380, 170, 12);
  if (!world.flags.oilTaken) paintOilCan(ctx, 300, 348);
  // Portrait of the old keeper.
  ctx.fillStyle = '#c9973f'; roundRect(ctx, 596, 150, 88, 110, 4); ctx.fill();
  ctx.fillStyle = '#22303f'; ctx.fillRect(604, 158, 72, 94);
  ctx.fillStyle = '#d9a06b'; ctx.beginPath(); ctx.arc(640, 196, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.moveTo(626, 206); ctx.quadraticCurveTo(640, 226, 654, 206); ctx.quadraticCurveTo(640, 214, 626, 206); ctx.fill();
  ctx.fillStyle = '#3c4a2e'; ctx.beginPath(); ctx.arc(640, 188, 15, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4632'; ctx.fillRect(612, 224, 56, 28);
  // Chest of drawers; top drawer sticks out once opened.
  ctx.fillStyle = '#5a3d28'; roundRect(ctx, 740, 430, 170, 140, 6); ctx.fill();
  ctx.fillStyle = '#6b4a33'; ctx.fillRect(750, 442, 150, 52);
  if (world.flags.drawerOpened) {
    ctx.fillStyle = '#7a5636'; ctx.fillRect(758, 436, 134, 30);
    ctx.fillStyle = '#1c130c'; ctx.fillRect(758, 448, 134, 14);
  }
  ctx.fillStyle = '#6b4a33'; ctx.fillRect(750, 506, 150, 52);
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(825, 468, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(825, 532, 6, 0, Math.PI * 2); ctx.fill();
  // Stairs up, right side.
  ctx.fillStyle = '#4a3226';
  for (let i = 0; i < 6; i++) ctx.fillRect(1060 + i * 4, 540 - i * 26, 150 - i * 8, 12);
  ctx.fillStyle = '#2a1c10'; ctx.fillRect(1180, 300, 14, 240);
  // Back door, left edge.
  ctx.fillStyle = '#3d2716'; roundRect(ctx, 20, 340, 80, 220, 6); ctx.fill();
  ctx.fillStyle = P.brass; ctx.beginPath(); ctx.arc(88, 460, 6, 0, Math.PI * 2); ctx.fill();
  // Hanging lantern glow over the table.
  glow(ctx, 640, 90, 90, 'rgba(255,200,110,0.35)', 0.7);
}

function paintLampRoom(ctx, world) {
  const t = world.time;
  const lit = world.flags.lampLit;
  // Round room: deep blue walls, brass fittings.
  const wall = ctx.createRadialGradient(640, 360, 60, 640, 360, 700);
  wall.addColorStop(0, lit ? '#3a4a68' : '#232f45');
  wall.addColorStop(1, '#141c2c');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.fillStyle = '#1a2436'; ctx.fillRect(0, 560, FIELD_W, 160);
  ctx.strokeStyle = 'rgba(201,151,63,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 560); ctx.lineTo(FIELD_W, 560); ctx.stroke();
  // Windows: dark sea + fleet lights outside.
  for (const wx of [185, 1095]) {
    ctx.fillStyle = '#0e1622'; roundRect(ctx, wx - 75, 150, 150, 200, 40); ctx.fill();
    const sea = ctx.createLinearGradient(0, 160, 0, 340);
    sea.addColorStop(0, '#1b2a4a'); sea.addColorStop(1, '#16324a');
    ctx.fillStyle = sea; ctx.fillRect(wx - 66, 160, 132, 180);
    ctx.fillStyle = '#ffd27a';
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i * 2 + wx);
      ctx.fillRect(wx - 50 + i * 45, 250 + (i % 2) * 22, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = P.brass; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx, 160); ctx.lineTo(wx, 340); ctx.stroke();
  }
  // The great lens: concentric brass rings around the lantern.
  const cx = 640, cy = 330;
  if (lit) glow(ctx, cx, cy, 260, P.lampGlow, 0.9);
  ctx.strokeStyle = P.brass; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cx, cy, 150, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 118, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#cfe6f5'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 118, cy + Math.sin(a) * 118);
    ctx.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); ctx.stroke();
  }
  ctx.restore();
  // Lantern body: dark glass, or burning amber when lit.
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, cx - 52, cy - 70, 104, 140, 12); ctx.fill();
  if (lit) {
    glow(ctx, cx, cy, 90, '#fff3c4', 1);
    ctx.fillStyle = '#ffe9a8';
    roundRect(ctx, cx - 40, cy - 58, 80, 116, 10); ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.moveTo(cx, cy + 40); ctx.quadraticCurveTo(cx - 18, cy - 10, cx, cy - 46); ctx.quadraticCurveTo(cx + 18, cy - 10, cx, cy + 40); ctx.fill();
  } else if (world.flags.lanternOiled) {
    ctx.fillStyle = '#3a2c14'; // oil glints in the reservoir
    roundRect(ctx, cx - 40, cy + 10, 80, 48, 10); ctx.fill();
    if (world.flags.lanternWicked) {
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy - 22); ctx.stroke();
    }
  }
  ctx.fillStyle = P.brass; ctx.fillRect(cx - 58, cy - 80, 116, 10); // cap
  ctx.fillRect(cx - 58, cy + 70, 116, 10); // base
  // Beam sweeps the sea once lit.
  if (lit) paintBeam(ctx, cx, cy, world.beamAngle);
  // Logbook on its stand.
  ctx.fillStyle = '#5a3d28'; ctx.fillRect(1000, 500, 70, 60);
  ctx.fillStyle = '#3d2716'; ctx.beginPath(); ctx.moveTo(985, 500); ctx.lineTo(1085, 500); ctx.lineTo(1075, 478); ctx.lineTo(995, 478); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(1002, 478, 30, 22); ctx.fillRect(1038, 478, 30, 22);
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(1006, 484 + i * 6); ctx.lineTo(1028, 484 + i * 6); ctx.stroke(); }
  // Stairs down, right edge.
  ctx.fillStyle = '#4a3226';
  for (let i = 0; i < 5; i++) ctx.fillRect(1100, 560 - i * 6, 90, 10);
}

// ---------------------------------------------------------------- item icons

function paintOilCan(ctx, x, y) {
  ctx.fillStyle = '#3d5a74';
  roundRect(ctx, x - 22, y - 18, 44, 36, 6); ctx.fill();
  ctx.fillStyle = '#2c4256';
  ctx.beginPath(); ctx.moveTo(x + 22, y - 8); ctx.lineTo(x + 38, y - 22); ctx.lineTo(x + 38, y - 12); ctx.lineTo(x + 22, y + 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.brass; ctx.fillRect(x - 6, y - 26, 12, 8);
}

function paintItemIcon(ctx, id, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  switch (id) {
    case 'hook':
      ctx.strokeStyle = '#d8d8e0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 4, 11, -0.4, Math.PI * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -16); ctx.stroke();
      break;
    case 'pipe':
      ctx.fillStyle = '#5a3d28'; ctx.beginPath(); ctx.arc(0, 6, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6242'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(20, -8); ctx.stroke();
      ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'key':
      ctx.strokeStyle = '#d8b25a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-6, 0, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(18, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(13, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(18, 8); ctx.stroke();
      break;
    case 'flint':
      ctx.fillStyle = '#6b6f7a'; ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-4, -10); ctx.lineTo(10, -6); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(18, -6); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill();
      break;
    case 'oil':
      paintOilCan(ctx, 0, 0);
      break;
    case 'wick':
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, 10); ctx.quadraticCurveTo(0, -14, 12, 8); ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

/** Hover highlight ring + tooltip naming the action. */
function paintHover(ctx, world) {
  if (!world.hover || world.mode !== 'playing') return;
  const h = SCENES[world.scene].hotspots.find((s) => s.id === world.hover);
  if (!h) return;
  const pulse = 0.5 + 0.5 * Math.sin(world.time * 5);
  ctx.save();
  ctx.strokeStyle = `rgba(255,211,122,${0.55 + 0.35 * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 4 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  const label = hotspotActionLabel(world.scene, h, world.selected, world.flags);
  ctx.save();
  ctx.font = 'bold 15px Georgia, serif';
  const w = ctx.measureText(label).width + 24;
  const x = Math.max(8, Math.min(FIELD_W - w - 8, h.x - w / 2));
  const y = Math.max(8, h.y - h.r - 40);
  ctx.fillStyle = 'rgba(16,22,35,0.92)';
  roundRect(ctx, x, y, w, 30, 8); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, label, x + 12, y + 16, { size: 15, bold: true });
  ctx.restore();
}

/** Inventory strip along the bottom, above the dialogue bar. */
function paintInventory(ctx, world) {
  const ids = ITEM_ORDER.filter((id) => world.inventory.has(id));
  if (ids.length === 0) return;
  const totalW = ids.length * INV.slot;
  const x0 = (FIELD_W - totalW) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(16,22,35,0.78)';
  roundRect(ctx, x0 - 8, INV.y - 6, totalW + 16, INV.h + 12, 10); ctx.fill();
  ids.forEach((id, i) => {
    const cx = x0 + i * INV.slot + INV.slot / 2;
    const cy = INV.y + 22;
    const selected = world.selected === id;
    if (selected) {
      ctx.fillStyle = 'rgba(255,179,71,0.25)';
      roundRect(ctx, cx - 40, INV.y - 2, 80, 44, 8); ctx.fill();
      ctx.strokeStyle = P.amber; ctx.lineWidth = 2;
      roundRect(ctx, cx - 40, INV.y - 2, 80, 44, 8); ctx.stroke();
    }
    paintItemIcon(ctx, id, cx, cy, 0.85);
    text(ctx, ITEMS[id].label, cx, INV.y + 48, { size: 11, color: selected ? P.amberBright : P.muted, align: 'center' });
  });
  ctx.restore();
}

/** Dialogue bar: speaker name + (typewriter) line. */
function paintDialogue(ctx, world) {
  const d = world.dialogue;
  if (!d) return;
  const shown = d.text.slice(0, Math.floor(d.shown));
  ctx.save();
  ctx.fillStyle = P.panel;
  roundRect(ctx, 60, 656, FIELD_W - 120, 52, 10); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, d.speaker, 80, 672, { size: 13, bold: true, color: P.amberBright });
  text(ctx, shown, 80, 692, { size: 16 });
  ctx.restore();
}

/** Title screen: painted pier behind, title, how-to, best time. */
function paintTitle(ctx, world) {
  paintPier(ctx, world);
  ctx.fillStyle = 'rgba(10,16,28,0.55)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, 'LOWTIDE LANTERN', FIELD_W / 2, 190, { size: 64, bold: true, align: 'center', color: P.amberBright });
  text(ctx, 'A point-and-click tale of the lighthouse keeper', FIELD_W / 2, 240, { size: 20, align: 'center', color: P.muted });
  text(ctx, 'Nia must relight the great lamp before the tide-festival fleet reaches the rocks.', FIELD_W / 2, 275, { size: 17, align: 'center' });
  text(ctx, 'Click a hotspot to walk there — click an item, then a hotspot, to use it.', FIELD_W / 2, 330, { size: 16, align: 'center', color: P.muted });
  text(ctx, 'Arrows / A,D walk · Enter interacts · Esc deselects · M mutes · R restarts after winning', FIELD_W / 2, 358, { size: 15, align: 'center', color: P.muted });
  const pulse = 0.6 + 0.4 * Math.sin(world.time * 3);
  text(ctx, '— Click to begin —', FIELD_W / 2, 430, { size: 26, bold: true, align: 'center', color: `rgba(255,211,122,${pulse})` });
  if (world.bestMs !== null) {
    text(ctx, `Best time: ${formatTime(world.bestMs)}`, FIELD_W / 2, 480, { size: 16, align: 'center', color: P.muted });
  }
}

/** Ending panel over the lit lamp room: stats + replay. */
function paintWin(ctx, world) {
  ctx.fillStyle = 'rgba(10,16,28,0.45)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  ctx.fillStyle = P.panel;
  roundRect(ctx, 340, 170, 600, 340, 14); ctx.fill();
  ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'THE LAMP IS LIT', 640, 225, { size: 40, bold: true, align: 'center', color: P.amberBright });
  text(ctx, 'The beam sweeps the dark water, and the fleet', 640, 285, { size: 18, align: 'center' });
  text(ctx, 'steers safe past the rocks. The festival is saved.', 640, 312, { size: 18, align: 'center' });
  text(ctx, `Time: ${formatTime(world.winTimeMs)}    Clicks: ${world.clicks}`, 640, 370, { size: 18, align: 'center', color: P.muted });
  if (world.bestMs !== null) text(ctx, `Best time: ${formatTime(world.bestMs)}`, 640, 400, { size: 16, align: 'center', color: P.muted });
  const pulse = 0.6 + 0.4 * Math.sin(world.time * 3);
  text(ctx, 'Press R to play again', 640, 460, { size: 22, bold: true, align: 'center', color: `rgba(255,211,122,${pulse})` });
}

/** Scene name caption, top-left, during play. */
function paintCaption(ctx, world) {
  text(ctx, SCENES[world.scene].name, 24, 30, { size: 18, bold: true, color: 'rgba(244,234,214,0.85)' });
  text(ctx, 'M: mute', FIELD_W - 24, 30, { size: 14, align: 'right', color: 'rgba(185,196,214,0.7)' });
}

// ---------------------------------------------------------------- main entry

export function render(ctx, world) {
  ctx.clearRect(0, 0, FIELD_W, FIELD_H);
  if (world.mode === 'title') {
    paintTitle(ctx, world);
    return;
  }
  if (world.scene === 'pier') paintPier(ctx, world);
  else if (world.scene === 'cottage') paintCottage(ctx, world);
  else paintLampRoom(ctx, world);

  paintNia(ctx, world);
  paintHover(ctx, world);
  paintInventory(ctx, world);
  paintDialogue(ctx, world);
  paintCaption(ctx, world);
  if (world.mode === 'won') paintWin(ctx, world);
}
