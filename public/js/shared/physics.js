// Walking, jumping, swimming, flying and bouncing on trampolines through a
// world of blocks. A body is an upright box: (x, z) its centre, y its feet.
// Lava is swum in as water is, only thicker (half speed again), for the
// volcano island: the burning itself is the host's to do (shared/room.js).
import { LAVA, SOLID, TERRAIN, TRAMPOLINE, WATER } from './blocks.js';
import { stepOnSnow } from './snow/walk.js';

export const BODY = { radius: 0.3, height: 1.5, eye: 1.3 };

export const MOVE = {
  walk: 4.6,
  run: 7,
  swim: 3,
  fly: 9,
  flyUp: 7, // up and down
  gravity: 26,
  jump: 8.7, // about 1.45 blocks high
  groundAccel: 45,
  airAccel: 16,
  maxFall: 30,
};

// Scooting along the floor in a wheeled desk chair (game.js scootInSeat):
// slower than a walk, picking up speed and slowing down only gradually, as
// something on little wheels does, and never jumping.
export const SCOOT = {
  walk: 2.4,
  run: 3.2,
  groundAccel: 9,
  airAccel: 9,
  jump: 0,
};

// Landing on a trampoline bounces a body back up with some of the speed it
// came down with (keep), so the bounces die away by themselves, and stop
// once slower than stop. With jump held it goes up faster each time (push),
// as high as max; down held lands it, as on anything. A jump off one goes
// higher than off the ground.
export const BOUNCE = {
  jump: 12.5, // about 3 blocks high
  keep: 0.75,
  push: 2.5,
  max: 21, // about 8.5 blocks high
  stop: 3.5,
};

// Hanging from a hang-glider (shop.js GEAR, game.js glide): it goes where it
// is steered at cruise, or straight on at drift with nobody steering, sinking
// slowly; down held, it dives, faster. Opened off a jump, a gust under the
// sail lifts it first, for so long as gravity (ease) takes to wear it out.
// Touching the ground or the water folds it.
export const GLIDE = {
  cruise: 12,
  drift: 7,
  accel: 18,
  sink: 1.3,
  dive: 7,
  swoop: 15,
  gust: 9, // about 4 blocks up
  ease: 9,
  brake: 45,
};

const EPS = 1e-4;

export function makeBody(x, y, z) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, onGround: false, inWater: false, inLava: false, headInWater: false, flying: false, gliding: false, radius: BODY.radius, height: BODY.height };
}

function overlapsSolid(world, x0, y0, z0, x1, y1, z1) {
  for (let x = Math.floor(x0); x <= Math.floor(x1 - EPS); x++) {
    for (let y = Math.floor(y0); y <= Math.floor(y1 - EPS); y++) {
      for (let z = Math.floor(z0); z <= Math.floor(z1 - EPS); z++) {
        if (SOLID[world.get(x, y, z)]) return true;
      }
    }
  }
  return false;
}

export function bodyOverlapsSolid(world, b) {
  return overlapsSolid(world, b.x - b.radius, b.y, b.z - b.radius, b.x + b.radius, b.y + b.height, b.z + b.radius);
}

// Moves the body along one axis, stopping at the first solid block. Returns
// true if something was in the way.
function sweep(world, b, axis, delta) {
  if (delta === 0) return false;
  const r = b.radius;
  if (axis === 1) {
    const x0 = b.x - r;
    const x1 = b.x + r;
    const z0 = b.z - r;
    const z1 = b.z + r;
    if (delta < 0) {
      const target = b.y + delta;
      for (let y = Math.floor(b.y - EPS); y >= Math.floor(target); y--) {
        if (overlapsSolid(world, x0, y, z0, x1, y + 1, z1)) {
          b.y = y + 1;
          return true;
        }
      }
      b.y = target;
    } else {
      const target = b.y + delta;
      const top = b.y + b.height;
      for (let y = Math.floor(top + EPS); y <= Math.floor(target + b.height); y++) {
        if (overlapsSolid(world, x0, y, z0, x1, y + 1, z1)) {
          b.y = Math.min(target, y - b.height);
          return true;
        }
      }
      b.y = target;
    }
    return false;
  }
  const y0 = b.y;
  const y1 = b.y + b.height;
  if (axis === 0) {
    const z0 = b.z - r;
    const z1 = b.z + r;
    const target = b.x + delta;
    if (delta > 0) {
      for (let x = Math.floor(b.x + r + EPS); x <= Math.floor(target + r); x++) {
        if (overlapsSolid(world, x, y0, z0, x + 1, y1, z1)) {
          b.x = Math.min(target, x - r - EPS);
          return true;
        }
      }
    } else {
      for (let x = Math.floor(b.x - r - EPS); x >= Math.floor(target - r); x--) {
        if (overlapsSolid(world, x, y0, z0, x + 1, y1, z1)) {
          b.x = Math.max(target, x + 1 + r + EPS);
          return true;
        }
      }
    }
    b.x = target;
    return false;
  }
  const x0 = b.x - r;
  const x1 = b.x + r;
  const target = b.z + delta;
  if (delta > 0) {
    for (let z = Math.floor(b.z + r + EPS); z <= Math.floor(target + r); z++) {
      if (overlapsSolid(world, x0, y0, z, x1, y1, z + 1)) {
        b.z = Math.min(target, z - r - EPS);
        return true;
      }
    }
  } else {
    for (let z = Math.floor(b.z - r - EPS); z >= Math.floor(target - r); z--) {
      if (overlapsSolid(world, x0, y0, z, x1, y1, z + 1)) {
        b.z = Math.max(target, z + 1 + r + EPS);
        return true;
      }
    }
  }
  b.z = target;
  return false;
}

// Could the body stand lift blocks higher here — a ledge it can hop onto?
function canStepUp(world, b, dx, dz, lift = 1) {
  const r = b.radius;
  const x = b.x + Math.sign(dx) * 0.35;
  const z = b.z + Math.sign(dz) * 0.35;
  const y = Math.floor(b.y + EPS) + lift;
  const blocked = overlapsSolid(world, x - r, b.y + 0.05, z - r, x + r, b.y + 1, z + r);
  const free = !overlapsSolid(world, x - r, y, z - r, x + r, y + b.height, z + r);
  const headroom = !overlapsSolid(world, b.x - r, b.y + b.height, b.z - r, b.x + r, y + b.height, b.z + r);
  return blocked && free && headroom;
}

// Whether there is something solid in the box, and all of it is the land
// (natural ground: blocks.js TERRAIN), nothing built.
function allLand(world, x0, y0, z0, x1, y1, z1) {
  let any = false;
  for (let x = Math.floor(x0); x <= Math.floor(x1 - EPS); x++) {
    for (let y = Math.floor(y0); y <= Math.floor(y1 - EPS); y++) {
      for (let z = Math.floor(z0); z <= Math.floor(z1 - EPS); z++) {
        const id = world.get(x, y, z);
        if (!SOLID[id]) continue;
        if (!TERRAIN[id]) return false;
        any = true;
      }
    }
  }
  return any;
}

// Up a one-block step of the land as up a slope (options.ramps, where the
// land is drawn smooth over its blocks: render/real-ground.js): onto it at
// once, with no hop, and on at the same speed. Whether it went up.
function rampUp(world, b, dx, dz) {
  if (!canStepUp(world, b, dx, dz)) return false;
  const r = b.radius;
  const x = b.x + Math.sign(dx) * 0.35;
  const z = b.z + Math.sign(dz) * 0.35;
  if (!allLand(world, x - r, b.y + 0.05, z - r, x + r, b.y + 1, z + r)) return false;
  b.y = Math.floor(b.y + EPS) + 1;
  return true;
}

// Down a step of the land as down a slope: walking off it, a body keeps to
// the ground a block or two lower (drawn smooth, a drop of two is a steep
// bank, not a cliff), rather than falling. Off anything built, or further
// down, it falls. (Up, only one: two is a wall to climb, or jump.)
function rampDown(world, b) {
  const r = b.radius;
  if (overlapsSolid(world, b.x - r, b.y - 0.05, b.z - r, b.x + r, b.y, b.z + r)) return;
  const top = Math.floor(b.y + EPS);
  for (let y = top - 1; y >= top - 2; y--) {
    if (overlapsSolid(world, b.x - r, y, b.z - r, b.x + r, y + 1, b.z + r)) return;
    if (!overlapsSolid(world, b.x - r, y - 0.05, b.z - r, b.x + r, y, b.z + r)) continue;
    if (allLand(world, b.x - r, y - 0.05, b.z - r, b.x + r, y, b.z + r)) b.y = y;
    return;
  }
}

// If a block was put where the body stands, lift it to the nearest free spot above.
export function unstick(world, b) {
  if (!bodyOverlapsSolid(world, b)) return false;
  const start = b.y;
  for (let lift = 1; lift < world.H + 4; lift++) {
    b.y = Math.floor(start) + lift;
    if (!bodyOverlapsSolid(world, b)) {
      b.vy = 0;
      return true;
    }
  }
  b.y = start;
  return false;
}

// Whether the body stands on a trampoline: the block under its middle, or,
// with nothing there, one under its edge holding it up.
export function onTrampoline(world, b) {
  const y = Math.floor(b.y - 0.05);
  const mid = world.get(Math.floor(b.x), y, Math.floor(b.z));
  if (SOLID[mid]) return mid === TRAMPOLINE;
  const r = b.radius;
  for (const x of [Math.floor(b.x - r), Math.floor(b.x + r - EPS)]) {
    for (const z of [Math.floor(b.z - r), Math.floor(b.z + r - EPS)]) if (world.get(x, y, z) === TRAMPOLINE) return true;
  }
  return false;
}

// How fast a body landing on a trampoline at speed goes back up (0: it
// stays down).
export function bounceSpeed(speed, input) {
  if (input.down) return 0;
  if (input.jump) return Math.min(BOUNCE.max, Math.max(BOUNCE.jump, speed + BOUNCE.push));
  const up = Math.min(BOUNCE.max, speed * BOUNCE.keep);
  return up < BOUNCE.stop ? 0 : up;
}

// Notes the fastest bounce of a step, and where the feet were for it.
function bounced(events, b) {
  if (b.vy < events.bounced) return;
  events.bounced = b.vy;
  events.bouncedAt = b.y;
}

const approach = (v, target, rate) => (v < target ? Math.min(target, v + rate) : Math.max(target, v - rate));

// input: { mx, mz } a wish direction in the world (length up to 1), jump,
// down (sink or descend), run. options: { autoJump, move, bounce, ramps }:
// move has speeds and a jump of its own to use instead of a player's (MOVE),
// for a big animal and for one with a rider on (riding.js); bounce, for a
// player on foot, bounces on trampolines (events.bounced is how fast it went
// up, and bouncedAt the height of its feet then); ramps, where the land is
// drawn smooth, walks its steps as slopes (rampUp, rampDown). In a world
// where things are made of snow (world.foot), it goes over them and round
// them (snow/walk.js), and anyone at all walks the land's steps as slopes.
export function stepBody(world, b, input, dt, options = {}) {
  const autoJump = options.autoJump !== false;
  const move = options.move ? { ...MOVE, ...options.move } : MOVE;
  const bounce = options.bounce === true;
  const snow = world.foot ?? null;
  const ramps = options.ramps === true || snow !== null;
  let remaining = Math.min(dt, 0.25);
  const events = { jumped: false, landed: 0, splashed: false, bumped: false, bounced: 0, bouncedAt: 0 };
  while (remaining > 1e-6) {
    const h = Math.min(remaining, 1 / 90);
    remaining -= h;
    if (!snow) {
      stepOnce(world, b, input, h, autoJump, events, move, bounce, ramps);
      continue;
    }
    const { x, y, z, onGround } = b;
    const up = b.vy;
    if (b.into) [b.vx, b.vz] = b.into;
    stepOnce(world, b, input, h, autoJump, events, move, bounce, ramps);
    stepOnSnow(snow, b, x, y, z, h, b.vy > 1 && up <= 0, onGround, events);
  }
  return events;
}

// In the water a body floats with the height float (over its feet) at the
// top: a player's head, or a big animal's back with its rider on it. It is
// in the water once that is wade deep (half a block; less for a pet, whose
// float is lower than that).
function stepOnce(world, b, input, dt, autoJump, events, move, bounce, ramps) {
  const wasInWater = b.inWater;
  const wade = world.get(Math.floor(b.x), Math.floor(b.y + (b.wade ?? 0.5)), Math.floor(b.z));
  b.inWater = wade === WATER;
  b.inLava = wade === LAVA;
  const inLiquid = b.inWater || b.inLava;
  b.headInWater = [WATER, LAVA].includes(world.get(Math.floor(b.x), Math.floor(b.y + (b.float ?? b.height - 0.2)), Math.floor(b.z)));
  if (inLiquid && !wasInWater && b.vy < -4) events.splashed = true;

  let mx = input.mx || 0;
  let mz = input.mz || 0;
  const len = Math.hypot(mx, mz);
  if (len > 1) {
    mx /= len;
    mz /= len;
  }
  // (Bent double, or on hands and knees, under a low roof of snow: slower.)
  const speed = (b.flying ? move.fly : b.inLava ? move.swim * 0.5 : b.inWater ? move.swim : input.run ? move.run : move.walk) * (b.duck ? 1 - 0.55 * b.duck : 1);
  // On roller skates (move.glide, shop.js SKATE_GLIDE), the ground is
  // slippery: you build up speed and roll on when you let go.
  if (b.gliding && (b.onGround || inLiquid || b.flying)) b.gliding = false;
  const glide = move.glide && b.onGround && !b.flying && !inLiquid ? move.glide : null;
  const accel = (glide ? (mx || mz ? glide.push : glide.coast) : b.flying || b.onGround || inLiquid ? move.groundAccel : move.airAccel) * dt;
  if (b.gliding) {
    // Steered, or straight on the way it goes.
    const going = Math.hypot(b.vx, b.vz);
    const [hx, hz, pace] = len > 0.1 ? [mx, mz, input.down ? GLIDE.swoop : GLIDE.cruise] : going > 0.1 ? [b.vx / going, b.vz / going, GLIDE.drift] : [0, 0, 0];
    b.vx = approach(b.vx, hx * pace, GLIDE.accel * dt);
    b.vz = approach(b.vz, hz * pace, GLIDE.accel * dt);
  } else {
    b.vx = approach(b.vx, mx * speed, accel);
    b.vz = approach(b.vz, mz * speed, accel);
  }

  if (b.gliding) {
    const fall = input.down ? -GLIDE.dive : -GLIDE.sink;
    b.vy = approach(b.vy, fall, (b.vy < fall ? GLIDE.brake : input.down ? GLIDE.brake / 2 : GLIDE.ease) * dt);
  } else if (b.flying) {
    const target = input.jump ? move.flyUp : input.down ? -move.flyUp : 0;
    b.vy = approach(b.vy, target, 40 * dt);
  } else if (inLiquid) {
    if (input.jump) {
      // Swim up; at the surface, a kick is enough to climb out onto a ledge,
      // as high as a block over the water.
      const out = len > 0.1 && !b.headInWater;
      if (b.headInWater) b.vy = Math.min(4, b.vy + 22 * dt);
      else if (out && canStepUp(world, b, b.vx, b.vz)) b.vy = Math.max(b.vy, move.jump * 0.85);
      else if (out && canStepUp(world, b, b.vx, b.vz, 2)) b.vy = Math.max(b.vy, Math.sqrt(2 * move.gravity * (Math.floor(b.y + EPS) + 2.25 - b.y)));
      else b.vy = Math.max(b.vy, 3);
    } else if (input.down) {
      b.vy = approach(b.vy, -4, 20 * dt);
    } else {
      b.vy = approach(b.vy, b.headInWater ? 1.6 : -1.2, 9 * dt); // float up gently
    }
  } else {
    b.vy = Math.max(-move.maxFall, b.vy - move.gravity * dt);
    if (input.jump && b.onGround) {
      // Off a trampoline: as fast as it bounces you, from a stand or (just
      // over it, and so on the ground already) still coming down onto it.
      const up = bounce && onTrampoline(world, b) ? bounceSpeed(Math.max(0, -b.vy), input) : 0;
      b.vy = up || move.jump;
      b.onGround = false;
      events.jumped = true;
      if (up) bounced(events, b);
    }
  }

  const fallSpeed = b.vy;
  const hitY = sweep(world, b, 1, b.vy * dt);
  if (hitY) {
    if (fallSpeed < 0) b.gliding = false;
    // Coming down onto a trampoline: back up. Standing on one comes down
    // too slowly to bounce (and on anything else, it is not looked for).
    const up = bounce && fallSpeed < 0 && !b.flying && !b.inWater ? bounceSpeed(-fallSpeed, input) : 0;
    if (up && onTrampoline(world, b)) {
      b.vy = up;
      bounced(events, b);
    } else {
      if (b.vy < 0) {
        // A landing: coming down faster than one step of gravity (all a
        // body standing still gets), on the ground already or not: just
        // over it counts as on it (below).
        if (-fallSpeed > move.gravity * dt) events.landed = Math.max(events.landed, -fallSpeed);
        b.onGround = true;
      }
      b.vy = 0;
    }
  } else if (b.vy !== 0 || !b.onGround) {
    // Just over the ground counts as on it, so a jump pressed a moment
    // before touching down still jumps. A body coming down is often here a
    // step before it lands.
    b.onGround = b.vy <= 0 && overlapsSolid(world, b.x - b.radius, b.y - 0.05, b.z - b.radius, b.x + b.radius, b.y, b.z + b.radius);
  }
  if (b.flying && b.onGround && !input.jump) {
    // Flying down onto the ground lands you.
    b.flying = false;
  }

  // Walking on the land where it is drawn smooth (ramps), its steps are
  // slopes, up and down (rampUp, rampDown). Not from anything built: that
  // is drawn as blocks, and a body on it is too.
  const onLand = ramps && !b.flying && !inLiquid && b.onGround && (len > 0.1 || b.skims) && allLand(world, b.x - b.radius, b.y - 0.05, b.z - b.radius, b.x + b.radius, b.y, b.z + b.radius);
  let hitX = sweep(world, b, 0, b.vx * dt);
  let hitZ = sweep(world, b, 2, b.vz * dt);
  if ((hitX || hitZ) && onLand && rampUp(world, b, hitX ? mx : 0, hitZ ? mz : 0)) {
    if (hitX) hitX = sweep(world, b, 0, b.vx * dt);
    if (hitZ) hitZ = sweep(world, b, 2, b.vz * dt);
  }
  if (onLand && b.vy === 0) rampDown(world, b);
  if (hitX || hitZ) {
    events.bumped = true;
    if (autoJump && !b.flying && b.onGround && len > 0.1 && canStepUp(world, b, hitX ? mx : 0, hitZ ? mz : 0)) {
      b.vy = move.jump;
      b.onGround = false;
      events.jumped = true;
    }
    if (hitX) b.vx = 0;
    if (hitZ) b.vz = 0;
  }

  // The edges of the world are invisible walls (but out along a sea
  // bridge: world.hold, sea-bridges.js); the sky is open for flyers.
  const r = b.radius;
  if (!world.hold?.(b)) {
    if (b.x < r) (b.x = r), (b.vx = 0);
    if (b.z < r) (b.z = r), (b.vz = 0);
    if (b.x > world.W - r) (b.x = world.W - r), (b.vx = 0);
    if (b.z > world.D - r) (b.z = world.D - r), (b.vz = 0);
  }
  if (b.y > world.H + 6) (b.y = world.H + 6), (b.vy = Math.min(0, b.vy));
  if (b.y < 1) {
    b.y = 1;
    b.vy = 0;
    b.onGround = true;
  }
}

// How far over the ground (or the water) a hang-glider opens on the way down,
// so a jump pressed just before landing is a jump.
export const GLIDE_OVER = 2;

// Opens the hang-glider of a body up in the air, off the way it faces (yaw)
// if it is going nowhere: with a gust under the sail (gust), or only to hold
// it up. Whether it opened.
export function openGlider(world, b, yaw, gust) {
  if (b.gliding || b.flying || b.onGround || b.inWater || b.inLava) return false;
  if (b.vy < -3) {
    for (let y = Math.floor(b.y); y >= b.y - GLIDE_OVER; y--) {
      const id = world.get(Math.floor(b.x), y, Math.floor(b.z));
      if (SOLID[id] || id === WATER || id === LAVA) return false;
    }
  }
  b.gliding = true;
  if (gust) b.vy = GLIDE.gust;
  if (Math.hypot(b.vx, b.vz) < GLIDE.drift) {
    b.vx = Math.sin(yaw) * GLIDE.drift;
    b.vz = Math.cos(yaw) * GLIDE.drift;
  }
  return true;
}

// Boxes overlap test, for keeping blocks out of people.
export function cellHitsBody(x, y, z, b) {
  return x < b.x + b.radius && x + 1 > b.x - b.radius && z < b.z + b.radius && z + 1 > b.z - b.radius && y < b.y + b.height && y + 1 > b.y;
}

// Keeping things out of each other: people, animals, monsters and pets are
// upright boxes too ({ x, y, z, radius, height }, round ones side to side),
// and none stands in another. Each one that moves itself (you on your page,
// an animal or a monster on the host, a pet on every page) steps out of
// whatever it has walked into, sideways, as far as the blocks about let it.
// Feet over the other's middle is standing or landing on it (a jump onto
// a monster), not in it. key: who each is (a string), to settle which way
// two in the very same spot go: opposite ways.
export function pushOut(b, others, key = '') {
  let dx = 0;
  let dz = 0;
  for (const o of others) {
    if (b.y >= o.y + o.height * 0.5 || o.y >= b.y + b.height * 0.5) continue;
    const ox = b.x + dx - o.x;
    const oz = b.z + dz - o.z;
    const need = b.radius + o.radius;
    const d = Math.hypot(ox, oz);
    if (d >= need) continue;
    if (d > 1e-4) {
      dx += (ox / d) * (need - d);
      dz += (oz / d) * (need - d);
    } else {
      // Right on top of each other: a way of their own, and the other the opposite way.
      const a = spotAngle(key < (o.key ?? '') ? key + (o.key ?? '') : (o.key ?? '') + key) + (key < (o.key ?? '') ? 0 : Math.PI);
      dx += Math.sin(a) * need;
      dz += Math.cos(a) * need;
    }
  }
  return { dx, dz };
}

function spotAngle(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

// Moves a body sideways by (dx, dz), stopping at blocks as walking does.
// Returns whether it moved at all.
export function shove(world, b, dx, dz) {
  const x = b.x;
  const z = b.z;
  if (dx) sweep(world, b, 0, dx);
  if (dz) sweep(world, b, 2, dz);
  const r = b.radius;
  if (!world.hold?.(b)) {
    b.x = Math.min(world.W - r, Math.max(r, b.x));
    b.z = Math.min(world.D - r, Math.max(r, b.z));
  }
  return b.x !== x || b.z !== z;
}

// A body stepped out of all of others it stands in (see pushOut).
export function keepApart(world, b, others, key = '') {
  const { dx, dz } = pushOut(b, others, key);
  return dx || dz ? shove(world, b, dx, dz) : false;
}
