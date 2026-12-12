// Bridges between islands: a 🌉 Bridge Gate (blocks.js BRIDGE_GATE) leads to
// another island by its code — a friend's, or another of your own — which
// whoever puts it down picks (ui.js bridgeDialog). Cross it and you come out
// on that island at its own gate back to the island you came from, if it has
// one, so two friends who each put a gate to the other's island have one
// bridge between them, both ways; on an island with none, where everyone
// comes in.
//
// Where each gate leads is the island's (room.js): told to everyone there
// and saved with it, as the food on its dishes is. Crossing is the page's
// (main.js crossBridge): it leaves this island for that one, as Visit a
// friend does, or opens it if it is one of your own, and comes back here
// if that island cannot be reached.
import * as B from './blocks.js';
import { cellNear } from './arcade.js';
import { isValidCode } from './codes.js';
import { isSeaArch, readLook } from './sea-bridges.js';
import { THEMES } from './worldgen.js';
import { cleanIslandName } from './words.js';

// How many gates on one island lead somewhere, at most.
export const BRIDGES_MAX = 32;

// Whether a block is a bridge gate, any way it faces.
export const isGate = (id) => B.BLOCKS[id]?.model === 'bridge-gate';
// Whether it is either way to another island: a bridge gate, or a sea
// bridge's arch (sea-bridges.js), which leads somewhere as a gate does.
export const isBridge = (id) => isGate(id) || isSeaArch(id);

// The bridge gate (or sea bridge's arch) nearest a body standing at it: {
// x, y, z, key } of its cell, or null.
export const gateNear = (world, body, reach = 2.4) => cellNear(world, body, (id) => (isBridge(id) ? {} : null), reach);

// Where a gate leads, as anyone sent it, tidied: { code, name, theme }, or
// null. Never `here`, the island it stands on. A name that is none (an
// island known by its code alone) is the code's.
export function cleanBridgeTo(raw, here = '') {
  if (!raw || typeof raw !== 'object' || !isValidCode(raw.code) || raw.code === here) return null;
  return {
    code: raw.code,
    name: cleanIslandName(raw.name) || `Island ${raw.code}`,
    theme: THEMES.some((t) => t.key === raw.theme) ? raw.theme : 'sunny',
  };
}

// A gate and where it leads, as the island sends it and saves it:
// [x, y, z, code, name, theme], and for a sea bridge what that island looks
// like (sea-bridges.js lookOf), when that is known.
export const packBridge = ({ x, y, z, to, look }) => [x, y, z, to.code, to.name, to.theme, ...(look ? [look] : [])];

// A look sent for a sea bridge, if it is one (sea-bridges.js readLook), or ''.
export const cleanIslandLook = (look) => (typeof look === 'string' && readLook(look) ? look : '');

// Packed gates back, each { x, y, z, to } (and `look`, for a sea bridge's
// arch with one): only rows that make sense, on cells of `world` that hold
// a gate or an arch (when a world is given), at most BRIDGES_MAX, never to
// `here`.
export function unpackBridges(rows, { world = null, here = '' } = {}) {
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (out.length >= BRIDGES_MAX) break;
    if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger)) continue;
    const [x, y, z, code, name, theme, raw] = row;
    const to = cleanBridgeTo({ code, name, theme }, here);
    if (!to || (world && !isBridge(world.get(x, y, z)))) continue;
    const look = world && isSeaArch(world.get(x, y, z)) ? cleanIslandLook(raw) : '';
    out.push({ x, y, z, to, ...(look ? { look } : {}) });
  }
  return out;
}

// The ways a gate can face (blocks.js `front`), as [dx, dz].
const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

// Somewhere to stand in cell (x, y, z): air (not water, nor lava) with room
// for a head above it and something solid under it.
function standable(world, x, y, z) {
  if (!world.inBounds(x, y, z) || y < 1) return false;
  const here = world.get(x, y, z);
  return !B.SOLID[here] && here !== B.WATER && !B.isLava(here) && !B.SOLID[world.get(x, y + 1, z)] && B.SOLID[world.get(x, y - 1, z)] === 1;
}

// Where you come out of the gate at (x, y, z), crossing over to it: on the
// floor a step or two in front of it (with nowhere to stand there, behind
// it, then beside it), facing away from it. { x, y, z, yaw } — yaw the
// camera's, 0 looking toward -z — or null.
export function gateArrival(world, x, y, z) {
  const id = world.get(x, y, z);
  if (!isGate(id)) return null;
  const front = B.BLOCKS[id].front;
  for (const turn of [0, 2, 1, 3]) {
    const [dx, dz] = DIRS[(front + turn) % 4];
    for (let step = 1; step <= 3; step++) {
      const cx = x + dx * step;
      const cz = z + dz * step;
      for (const cy of [y, y + 1, y - 1, y + 2, y - 2]) {
        // (A camera's yaw looks toward (-sin yaw, -cos yaw): away from the gate.)
        if (standable(world, cx, cy, cz)) return { x: cx + 0.5, y: cy, z: cz + 0.5, yaw: Math.atan2(-dx, -dz) };
      }
    }
  }
  return null;
}

// The gate among `bridges` ({ x, y, z, to } each) that leads to the island
// with code `via` (the one you crossed over from), or null.
export const gateTo = (bridges, via) => (isValidCode(via) ? (bridges.find((b) => b.to.code === via) ?? null) : null);
