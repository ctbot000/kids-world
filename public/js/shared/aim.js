// Aimed weapons (shop.js, those with aim): a Pebble Slingshot or a Star
// Cannon fires its shot where you aim it, not at the monster nearest in
// front of you as every other weapon does. The shot leaves along the line
// through the cross-hairs on your screen (game.js fling), flies at its
// speed and drops as it goes, so a far one is aimed a little high, and one
// on the move — a Sky Bat circling overhead (monsters.js BAT) — is aimed
// where it is going to be, not where it is. Whatever it meets first stops
// it: a monster (a hit), or a wall or the ground (a miss).
//
// The page flies each shot (flyShot) and tells the island what it hit; the
// island takes its word only for a monster near where it says, within the
// weapon's range of the shooter (fairShot), once for each swing.
import * as B from './blocks.js';

// How often a shot is checked along its way, at most this far apart, so a
// quick one never skips through a monster between two frames.
export const SHOT_STEP = 0.2;
// How fat a shot is: a monster is hit this much further out than its body.
export const SHOT_RADIUS = 0.18;
// How long a shot can be on its way at most (s), whatever it meets.
export const SHOT_SECS = 3;
// How much further from the shooter, and from where the page says it hit,
// the island lets a hit through: a monster on the move is a little further
// on there than on the shooter's screen.
export const SHOT_SLACK = 2.5;

// A shot fired from at (x, y, z), along dir (any length), with an aimed
// weapon's aim ({ speed, drop, range }): where it is, how fast it goes,
// how far it has come.
export function makeShot(at, dir, aim) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  return { x: at.x, y: at.y, z: at.z, vx: (dir.x / len) * aim.speed, vy: (dir.y / len) * aim.speed, vz: (dir.z / len) * aim.speed, drop: aim.drop, range: aim.range, gone: 0, age: 0 };
}

// Whether a point is inside one of bodies (as { id, x, y, z, radius, height },
// feet at y), padded by SHOT_RADIUS: the first such, or null.
function bodyAt(bodies, x, y, z) {
  for (const b of bodies) {
    if (y < b.y - SHOT_RADIUS || y > b.y + b.height + SHOT_RADIUS) continue;
    if (Math.hypot(x - b.x, z - b.z) <= b.radius + SHOT_RADIUS) return b;
  }
  return null;
}

// Moves a shot on by dt seconds through world, past bodies (monsters, as
// bodyAt has them). Returns what it met: { hit: body, x, y, z } for a
// monster, { wall: true, x, y, z } for something solid, { gone: true } once
// it has flown its range (or for too long), or null while it flies on.
export function flyShot(shot, dt, world, bodies) {
  const speed = Math.hypot(shot.vx, shot.vy, shot.vz);
  const steps = Math.max(1, Math.ceil((speed * dt) / SHOT_STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    shot.vy -= shot.drop * h;
    const nx = shot.x + shot.vx * h;
    const ny = shot.y + shot.vy * h;
    const nz = shot.z + shot.vz * h;
    shot.gone += Math.hypot(nx - shot.x, ny - shot.y, nz - shot.z);
    shot.age += h;
    shot.x = nx;
    shot.y = ny;
    shot.z = nz;
    const body = bodyAt(bodies, nx, ny, nz);
    if (body) return { hit: body, x: nx, y: ny, z: nz };
    if (world && B.SOLID[world.get(Math.floor(nx), Math.floor(ny), Math.floor(nz))] === 1) return { wall: true, x: nx, y: ny, z: nz };
    if (ny < 0 || shot.gone >= shot.range || shot.age >= SHOT_SECS) return { gone: true };
  }
  return null;
}

// The island's check of a hit a page says its shot made: from shooter (their
// feet, { x, y, z }) with weapon, on the body b (a monster's, feet at y) at
// the spot at ({ x, y, z }). Whether to take it.
export function fairShot(weapon, shooter, b, at) {
  const aim = weapon?.aim;
  if (!aim || !b || ![at?.x, at?.y, at?.z].every(Number.isFinite)) return false;
  // Within its range of the shooter's eyes (the shot drops, but never goes further).
  const mid = { x: b.x, y: b.y + b.height / 2, z: b.z };
  if (Math.hypot(mid.x - shooter.x, mid.y - shooter.y - 1.5, mid.z - shooter.z) > aim.range + SHOT_SLACK) return false;
  // And where it says it hit, near the monster as the island has it.
  if (Math.hypot(at.x - b.x, at.z - b.z) > b.radius + SHOT_RADIUS + SHOT_SLACK) return false;
  return at.y >= b.y - SHOT_SLACK && at.y <= b.y + b.height + SHOT_SLACK;
}
