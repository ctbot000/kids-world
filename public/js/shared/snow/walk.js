// Walking on what is made of snow (field.js), and not through it: up a heap
// and down the other side, in under the roof of an igloo with your head
// down, along a wall. The blocks have had their say about each step already
// (physics.js); this is what the snow has to say.
//
// Snow is where it is drawn, and so are people: a little higher or lower
// than their blocks have them (render/life/snow/lie.js). foot knows how much:
// foot.under(x, y, z) says over which block's top (foot.g) and how much
// higher than that they stand (foot.up), and whether that is the land, which
// rolls on smoothly (foot.on); foot.field is the snow. A world with such snow
// has one (world.foot), and all that moves in it goes by it: on a
// page the real one (render/life/snow/index.js), on the island itself, which
// draws nothing, a rough one (RoughFoot).

import { SOLID, TERRAIN } from '../blocks.js';
import { bodyOverlapsSolid, shove } from '../physics.js';
import { MID, N, UNIT } from './field.js';

const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;

// How high a step up is only a step; how far down one goes and stays on the
// snow; and what stops you: over your feet, so far out from your middle (of
// how wide you are).
const STEP = 0.34;
const DROP = 0.4;
const SHIN = 0.62;
const UPHILL = 0.7;
const WIDE = 0.8;
const GRAVITY = 26;
// What a whole person wants for room, and the least there is for them, on
// hands and knees. (Nobody taller, like a pony, gets down on those.)
export const TALL = 1.46;
const LEAST = 0.72;
const RING = Array.from({ length: 8 }, (_, i) => [sin((i * PI) / 4), cos((i * PI) / 4)]);

// Where someone at a height is drawn, this wide, and the other way round.
export const drawnAt = (foot, x, y, z, wide = 0.3) => {
  foot.under(x, y, z, max(0.3, wide));
  const over = y - foot.g;
  return y + foot.up * (over < 1 ? 1 : max(0, 1 - (over - 1) / 2));
};
const undrawn = (foot, Y) => {
  const { g, up } = foot;
  if (Y - up <= g + 1) return Y - up;
  if (Y >= g + 3) return Y;
  return (Y - (up * (g + 3)) / 2) / (1 - up / 2);
};

// The height at which someone at (x, z) is drawn at Y.
export function heightFor(foot, x, Y, z, wide = 0.3) {
  let y = Y;
  for (let i = 0; i < 2; i++) {
    foot.under(x, i ? y : Y + 0.6, z, max(0.3, wide));
    y = foot.on ? max(foot.g, undrawn(foot, Y)) : Y;
    if (abs(drawnAt(foot, x, y, z, wide) - Y) < 0.02) break;
  }
  return y;
}

export function snowAbout(field, x, y, z) {
  if (!field.bricks.size) return false;
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 2; e++) if (field.brick(i + a, j + e, k + c)) return true;
  return false;
}

// How high (in whole blocks) what is made of snow stands in a column over y;
// 0 where nothing does. (For whoever wants a place with none of it.)
export function madeOver(field, x, z, y) {
  for (let j = floor(y) + 7; field.bricks.size && j >= y; j--) if (field.brick(x, j, z)) return j + 1;
  return 0;
}

// How much room there is over a floor at (x, z), and round it a little: as
// much as is wanted, at most.
export function roomOver(field, x, z, floorY, tall = TALL) {
  let room = tall;
  for (const r of [0, 0.13]) {
    for (let i = 0; i < (r ? 8 : 1); i += 2) {
      const [px, pz] = [x + RING[i][0] * r, z + RING[i][1] * r];
      // (The side of a heap, or a wall, goes on down from there: no roof.)
      if (r && field.column(px, pz, floor((floorY + 0.3) * N - 0.5)) > MID) continue;
      const top = field.ceiling(px, pz, floorY + 0.3, floorY + room);
      room = min(room, top - floorY);
    }
  }
  return room;
}

// About how high the snow lies, for those the island itself moves: animals,
// monsters, whatever is parked. It has only the blocks to go by, which is
// near enough to know what is a step and what is a wall; each page draws them
// on the snow as it has it (game.js).
export class RoughFoot {
  constructor(world, field) {
    this.world = world;
    this.field = field;
    this.g = 0;
    this.up = 0;
    this.on = false;
  }

  // The top of the highest block in a column, from `from` down.
  top(x, z, from) {
    const { world } = this;
    let y = min(world.H, from);
    while (y > 1 && !SOLID[world.get(x, y - 1, z)]) y--;
    return y;
  }

  under(x, y, z, wide = 0.3) {
    const { world } = this;
    const [cx, cz] = [floor(x), floor(z)];
    const from = floor(y + 0.05);
    let g = this.top(cx, cz, from);
    const own = g;
    for (const [s, c] of RING) g = max(g, this.top(floor(x + s * wide), floor(z + c * wide), from));
    this.g = g;
    this.up = 0.15;
    this.on = Boolean(TERRAIN[world.get(cx, own - 1, cz)]) && g - own <= 2;
    if (!this.on) return;
    // (The land rolls on smoothly from one block's top to the next.)
    const weights = (f) => [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2];
    const [wx, wz] = [weights(x - cx - 0.5), weights(z - cz - 0.5)];
    for (let a = -1; a <= 1; a++) {
      for (let c = -1; c <= 1; c++) {
        const t = a || c ? this.top(cx + a, cz + c, own + 3) : own;
        this.up += wx[a + 1] * wz[c + 1] * ((abs(t - own) < 3 ? t : own) - g);
      }
    }
  }
}

// How high the snow is at (x, z), as drawn, for whoever is at about the
// height y: as it lies there, or what is made of it on top of that.
export function surfaceAt(foot, x, y, z) {
  foot.under(x, y + 1.5, z);
  let land = foot.g + foot.up;
  if (!foot.on) {
    // (On something built.)
    const { world } = foot.field;
    const [cx, cz] = [floor(x), floor(z)];
    land = floor(y + 1.05);
    for (const low = land - 5; land > low && !SOLID[world.get(cx, land - 1, cz)]; ) land--;
  }
  if (!snowAbout(foot.field, x, land, z)) return land;
  const made = foot.field.floor(x, z, max(land, y) + 0.9, land - 0.3);
  return made === Infinity ? max(land, y) + 0.9 : max(land, made);
}

// The height for a body at about y at (x, z) to stand on the snow there, or
// on what is made of it; null where there is none under its feet, or it is
// up in the air, or snowed under.
export function settledOn(foot, x, y, z) {
  const Y = drawnAt(foot, x, y, z);
  foot.under(x, y + 1.02, z);
  let on = foot.on && abs(foot.g + foot.up - Y) < 0.7 ? foot.g + foot.up : -1;
  // (Between one word of it and the next, it may cut through a ridge.)
  for (const over of snowAbout(foot.field, x, y, z) ? [0.5, 1.1] : []) {
    const made = foot.field.floor(x, z, max(on, Y) + over, Y - 0.45);
    if (made === Infinity && over < 1) continue;
    on = max(on, made);
    break;
  }
  return on === -1 || on === Infinity ? null : heightFor(foot, x, on, z);
}

// How high a body that comes down out of the air on what is made of snow (a
// bird on a heap) has to be to sit on top of it: its own y where it is in none.
export function upOnto(foot, x, y, z) {
  const { field } = foot;
  if (!snowAbout(field, x, y, z)) return y;
  const Y = drawnAt(foot, x, y, z);
  let top = Y;
  while (top < Y + 6 && field.sample(x, top + 0.04, z) > MID) top += 1 / N;
  return top > Y ? heightFor(foot, x, top, z) : y;
}

// How far the snow under a sled's runners is over its middle (b.skims: which
// way they point): they lie on all of it together, small bumps and all.
const RUNNER = 0.32;
const along = (field, b, x, z, from, low) => {
  const F = field.floor(x, z, from, low);
  if (F === -1 || F === Infinity) return F;
  let sum = F;
  for (const k of [-RUNNER, RUNNER]) {
    const f = field.floor(x + b.skims.x * k, z + b.skims.z * k, from + 0.5, low - 0.2);
    sum += f === Infinity ? F : max(f, low - 0.2);
  }
  return sum / 3;
};

// In the air they go up and down as they are drawn: over the land as it
// rolls on, not over its blocks, which drop away from under them a whole one
// at a time.
function sail(foot, b, x0, y0, z0) {
  const Y = drawnAt(foot, x0, y0, z0, b.radius) + b.y - y0;
  if (abs(drawnAt(foot, b.x, b.y, b.z, b.radius) - Y) < 1e-3) return;
  const { y } = b;
  b.y = max(foot.g, undrawn(foot, Y));
  if (abs(b.y - y) > 1.3 || (b.y > y && bodyOverlapsSolid(foot.field.world, b))) b.y = y;
}

// After a step of a body from (x0, y0, z0) to where it is now. jumped: it has
// just jumped; stood: it was on the ground, or on snow, before.
export function stepOnSnow(foot, b, x0, y0, z0, dt, jumped, stood, events) {
  const { field } = foot;
  const wasOn = b.onSnow === true;
  b.into = null;
  b.onSnow = false;
  if (!b.onGround && !b.flying && !b.inWater) sail(foot, b, x0, y0, z0);
  if (!snowAbout(field, b.x, b.y, b.z)) {
    if (b.duck) b.duck = max(0, b.duck - dt * 5);
    b.rise = 0;
    return;
  }
  const wide = b.radius * WIDE;
  const tall = b.height - 0.04;
  const least = tall > TALL + 0.01 ? tall : min(LEAST, tall);
  const Y0 = drawnAt(foot, x0, y0, z0, b.radius);
  // (Snowed under, or in the snow somehow: up out of it, and free to go.)
  const buried = field.floor(x0, z0, Y0 + STEP, Y0 - 0.1) === Infinity;
  let room = tall;
  if (!buried) {
    // How deep in what is in the way someone at (x, z) is, about: into `n`,
    // which way out of it.
    // (A sled's bow is up over what it runs at by the time it is there.)
    const n = [0, 0];
    const ahead = b.skims ? field.floor(b.x, b.z, Y0 + STEP, Y0) : 0;
    const shin = SHIN + (ahead > Y0 && ahead < Infinity ? ahead - Y0 : 0);
    const into = (x, z) => {
      let deep = 0;
      for (const [s, c] of RING) {
        const [px, pz] = [x + s * wide, z + c * wide];
        const v = field.sample(px, Y0 + shin, pz);
        const d = (v - MID) / (UNIT * N);
        if (d <= deep) continue;
        deep = d;
        const [a, , e] = field.normal(px, Y0 + shin, pz);
        const l = hypot(a, e);
        n[0] = l > 0.25 ? a / l : -s;
        n[1] = l > 0.25 ? e / l : -c;
      }
      return deep;
    };
    const free = (x, z) => {
      const F = field.floor(x, z, Y0 + STEP, Y0 - DROP);
      if (F === Infinity) return false;
      room = roomOver(field, x, z, max(F, Y0), tall);
      return room >= least;
    };
    // Out of it as far as they went in, and so along it: round a ball,
    // along a wall.
    const [vx, vz] = [b.vx, b.vz];
    let deep = 0;
    let hit = false;
    for (let turn = 0; turn < 4; turn++) {
      deep = into(b.x, b.z);
      if (deep < 0.004) break;
      hit = true;
      shove(field.world, b, n[0] * (deep + 0.001), n[1] * (deep + 0.001));
    }
    if ((hit && deep > 0.03 && deep > into(x0, z0)) || !free(b.x, b.z)) {
      // (Not even so: as far along one way or the other as there is room.)
      const [x, z] = [b.x, b.z];
      hit = true;
      if (into(x, z0) < 0.03 && free(x, z0)) b.z = z0;
      else if (into(x0, z) < 0.03 && free(x0, z)) b.x = x0;
      else {
        b.x = x0;
        b.z = z0;
        free(x0, z0);
      }
    }
    if (hit && dt > 0) {
      // (What they were at, to go on at next: rubbing along it slows nobody
      // down.)
      events.bumped = true;
      b.into = [vx, vz];
      b.vx = (b.x - x0) / dt;
      b.vz = (b.z - z0) / dt;
    }
  }
  let Y = drawnAt(foot, b.x, b.y, b.z, b.radius);
  // Up against a roof of it, one comes down again.
  if (b.vy > 0 && room < tall && Y + max(least, min(tall - 0.16, room)) > Y0 + room + 0.02 && !buried) {
    b.vy = 0;
    Y = max(min(Y, Y0), Y0 - 0.01);
    b.y = undrawn(foot, Y);
  }
  const keep = (stood || wasOn) && !jumped && b.vy <= 0 && !b.flying && !b.inWater;
  // (A sled is off it where it falls away from under it quicker than the
  // sled does: over a crest, or the end of a ramp, as fast up as it went. A
  // hair over it, it is as good as on it.)
  const thrown = b.skims && keep && wasOn ? Y0 + b.rise * dt - GRAVITY * 0.5 * dt * dt : null;
  const low = Y - (keep ? DROP : 0.01);
  const F = buried ? Infinity : b.skims ? along(field, b, b.x, b.z, max(Y0, Y) + STEP, low) : field.floor(b.x, b.z, max(Y0, Y) + STEP, low);
  if (thrown !== null && !b.onGround && F < thrown) {
    b.y = undrawn(foot, thrown);
    b.rise -= GRAVITY * dt;
    if (F < thrown - 0.07) b.vy = b.rise;
    else {
      b.vy = 0;
      b.onGround = b.onSnow = true;
    }
  } else if (F === Infinity) {
    b.y = undrawn(foot, Y0 + 2.6 * dt);
    b.vy = 0;
    b.onGround = b.onSnow = true;
  } else if (F > -1 && (F >= Y || keep) && (b.vy <= 0 || (b.skims && F >= Y))) {
    // (The ground itself holds one up where it is higher. And a slope that
    // goes up quicker than a sled flies has it again.)
    if (F >= Y || !b.onGround || (wasOn && F >= Y - 0.05)) {
      const falls = -b.vy;
      if (!stood && !wasOn && falls > 1.5) events.landed = max(events.landed, falls);
      // Onto it, at once if from over it; and out of it as fast as one climbs.
      const climb = (2.4 + 1.5 * hypot(b.vx, b.vz)) * dt;
      Y = Y0 >= F - 0.02 ? F : min(F, max(Y, Y0) + climb);
      // (Uphill in it is slow going, the steeper the slower.)
      const [dx, dz] = [b.x - x0, b.z - z0];
      const run = hypot(dx, dz);
      if (b.skims) {
        // (Running up against a sharp bend upwards costs it speed; a smooth
        // one none.)
        const bend = run > 1e-4 ? atan2(Y - Y0, run) - atan2(b.rise * dt, run) - 0.25 : 0;
        if (bend > 0) {
          b.vx *= cos(bend);
          b.vz *= cos(bend);
        }
        b.rise = min(9, b.rise + ((Y - Y0) / dt - b.rise) * min(1, dt * 25));
      }
      else if (Y > Y0 && run > 1e-5) {
        const slow = 1 / (1 + UPHILL * min(1.5, (Y - Y0) / run));
        b.x = x0 + dx * slow;
        b.z = z0 + dz * slow;
      }
      b.y = undrawn(foot, Y);
      b.vy = 0;
      b.onGround = b.onSnow = true;
    }
  }
  if (!b.onSnow) b.rise = 0;
  const bent = tall > TALL + 0.01 ? 0 : max(0, min(1, (tall - 0.04 - room) / 0.6));
  b.duck = (b.duck ?? 0) + max(-dt * 4, min(dt * 7, bent - (b.duck ?? 0)));
  if (abs(b.duck) < 1e-3) b.duck = 0;
}
