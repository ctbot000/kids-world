// Balls of snow that lie about loose on a Real Snow Island (shared/snow/):
// walk into one and it rolls on before you, a track behind it where the snow
// has stuck to it, and it is bigger for that; let go of on a slope it rolls on
// by itself, and it bursts if it runs into something fast. The page of whoever
// last had their hands on it says where it is (ROLL), a few times a second.
import { raycast } from '../shared/raycast.js';
import { SOLID } from '../shared/blocks.js';
import { MID } from '../shared/snow/field.js';
import { BALL_MAX, GONE, Snow } from '../shared/snow/index.js';
import { HEAP, TRACK, U } from '../shared/snow/strokes.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, round, sin } = Math;

// How far a ball has to go to grow: its radius times what it grows by is this
// for every block it goes, in snow that is deep enough.
const GATHER = 0.014;
// A ball friends have touched this lately is theirs to move (ms; the island's
// own is host.js OWN_MS).
const THEIRS_MS = 800;
const SEND_MS = 90;
// How steep it has to be for one to roll off by itself, and how fast one
// bursts at that runs into something.
const ROLLS_OFF = 0.3;
const BURSTS = 3.6;
const GRAVITY = 14;
const BODY = 0.27;

// A turn by `a` about the way (x, y, z), a unit vector, before the turn q.
export function turned(q, x, y, z, a) {
  const s = sin(a / 2);
  const [bx, by, bz, bw] = [x * s, y * s, z * s, cos(a / 2)];
  const [ax, ay, az, aw] = q;
  const out = [bw * ax + bx * aw + by * az - bz * ay, bw * ay - bx * az + by * aw + bz * ax, bw * az + bx * ay - by * ax + bz * aw, bw * aw - bx * ax - by * ay - bz * az];
  const l = hypot(...out);
  return out.map((v) => v / l);
}

export class Loose {
  // play: play.js SnowPlay.
  constructor(play) {
    this.play = play;
    // How hard it is to go on, with a ball before you: what your speed is
    // times (1: nothing there).
    this.ease = 1;
    // The ball you are pushing now (its id), the last one you did, and when.
    this.pushing = 0;
    this.pushed = 0;
    this.pushedAt = 0;
  }

  // How high the snow is that a ball at (x, z) lies on, whatever made it, up
  // to `from`.
  ground(x, z, from) {
    const { play } = this;
    const under = play.standAt(x, z);
    const f = play.field.floor(x, z, from, (under ?? from - 4) - 0.2);
    return max(under ?? -99, f === Infinity ? from : f);
  }

  // How steep it is there: up the way (gx, gz).
  slope(x, z, from) {
    const e = 0.35;
    return [(this.ground(x + e, z, from) - this.ground(x - e, z, from)) / (2 * e), (this.ground(x, z + e, from) - this.ground(x, z - e, from)) / (2 * e)];
  }

  // Whether something keeps a ball from being at (x, z), its middle at y.
  blocked(ball, x, y, z) {
    const { play } = this;
    const { r } = ball;
    const { field, world } = play;
    if (x < r || z < r || x > world.W - r || z > world.D - r) return true;
    for (let i = 0; i < 8; i++) {
      const [s, c] = [sin((i * PI) / 4), cos((i * PI) / 4)];
      const [px, pz] = [x + s * r * 0.8, z + c * r * 0.8];
      for (const h of [0, r * 0.55]) {
        if (SOLID[world.get(Math.floor(px), Math.floor(y + h), Math.floor(pz))] && !play.overLand(px, y + h, pz)) return true;
        if (field.sample(px, y + h, pz) > MID) return true;
      }
    }
    for (const o of play.snow.balls.values()) {
      if (o === ball || o.hidden) continue;
      if (hypot(o.x - x, o.y - y, o.z - z) < (o.r + r) * 0.94 && hypot(o.x - x, o.z - z) < hypot(o.x - ball.x, o.z - ball.z)) return true;
    }
    return false;
  }

  // Each frame. me: your body; at: how high it is drawn.
  step(dt, me, at) {
    const { play } = this;
    const { balls } = play.snow;
    this.ease = 1;
    this.pushing = 0;
    if (!balls.size || !(dt > 0)) return;
    const now = performance.now();
    for (const b of balls.values()) {
      if (b.hidden) continue;
      const theirs = b.by && b.by !== play.game.pid && now - b.heard < THEIRS_MS;
      const pushed = me && this.push(b, me, at, theirs, dt);
      if (theirs) continue;
      if (pushed || b.going) this.roll(b, dt, pushed, now);
    }
  }

  // You against a ball: it gives way, or you do.
  push(b, me, at, theirs, dt) {
    const dx = b.x - me.x;
    const dz = b.z - me.z;
    const d = hypot(dx, dz) || 1e-3;
    // (Feet to head against how round it is at that height.)
    const low = max(0, b.y - (at + 1.4), at + 0.1 - b.y);
    if (low >= b.r) return false;
    const wide = Math.sqrt(b.r * b.r - low * low);
    const over = BODY + wide * 0.94 - d;
    if (over <= 0) return false;
    const [ux, uz] = [dx / d, dz / d];
    if (theirs || at > b.y + b.r * 0.55) {
      this.back(me, -ux * over, -uz * over);
      return false;
    }
    const toward = me.vx * ux + me.vz * uz;
    // The bigger, the harder; and uphill harder still.
    const [gx, gz] = this.slope(b.x, b.z, b.y + 0.3);
    const up = max(0, gx * ux + gz * uz);
    this.ease = min(this.ease, 1 / (1 + (b.r / 0.62) ** 2.1 * (0.75 + 3 * up)));
    if (b.r > 0.5 && up * b.r > 0.55) {
      this.back(me, -ux * over, -uz * over);
      return false;
    }
    if (toward < 0.05 && over < 0.04) return false;
    b.push = [ux * over, uz * over];
    this.pushing = this.pushed = b.id;
    this.pushedAt = performance.now();
    b.speed = min(5, over / dt);
    return true;
  }

  back(me, dx, dz) {
    this.play.shove(me, dx, dz);
  }

  // Lets one go on: pushed, down a slope, or till it stops.
  roll(b, dt, pushed, now) {
    const { play } = this;
    b.vx ??= 0;
    b.vz ??= 0;
    b.vy ??= 0;
    let dx;
    let dz;
    if (pushed) {
      [dx, dz] = b.push;
      const k = min(1, dt * 12);
      b.vx += (max(-4.5, min(4.5, dx / dt)) - b.vx) * k;
      b.vz += (max(-4.5, min(4.5, dz / dt)) - b.vz) * k;
    } else {
      const [gx, gz] = this.slope(b.x, b.z, b.y + 0.3);
      const steep = hypot(gx, gz);
      if (steep > ROLLS_OFF && b.y - b.r < this.ground(b.x, b.z, b.y) + 0.15) {
        const a = (GRAVITY * 0.55 * min(1.2, steep)) / Math.sqrt(1 + steep * steep);
        b.vx -= (gx / steep) * a * dt;
        b.vz -= (gz / steep) * a * dt;
      }
      const slow = exp(-dt * (steep > ROLLS_OFF ? 0.35 : 2.6));
      b.vx *= slow;
      b.vz *= slow;
      dx = b.vx * dt;
      dz = b.vz * dt;
    }
    const far = hypot(dx, dz);
    const speed = hypot(b.vx, b.vz);
    if (far > 1e-5) {
      const [nx, nz] = [b.x + dx, b.z + dz];
      const next = this.ground(nx, nz, b.y + 0.2);
      // (Up no more than a step for its size at once; out of a footprint, or
      // the hole it came from, with your hands behind it.)
      const climbs = next - (b.y - b.r * 0.96) > min(0.5, b.r * 0.62 + (pushed ? 0.28 : 0));
      if (climbs || this.blocked(b, nx, max(b.y, next + b.r * 0.96), nz)) {
        if (!pushed && speed > BURSTS) {
          this.burst(b);
          return;
        }
        b.vx = b.vz = 0;
        if (pushed) {
          this.back(play.game.me.body, -dx, -dz);
          this.pushing = 0;
          this.ease = min(this.ease, 0.3);
        }
      } else {
        this.carry(b, nx, nz, far);
      }
    }
    // Down on to the ground, or falling to it.
    const floor = this.ground(b.x, b.z, b.y + 0.2) + b.r * 0.96;
    if (b.y > floor + 0.02) {
      b.vy -= GRAVITY * dt;
      b.y = max(floor, b.y + b.vy * dt);
      if (b.y === floor) {
        if (b.vy < -7) {
          this.burst(b);
          return;
        }
        b.vy = 0;
      }
    } else {
      b.y += (floor - b.y) * min(1, dt * 18);
      b.vy = 0;
    }
    const [gx, gz] = this.slope(b.x, b.z, b.y + 0.3);
    b.going = pushed || hypot(b.vx, b.vz) > 0.12 || hypot(gx, gz) > ROLLS_OFF || b.y > floor + 0.03;
    if (play.wet(b.x, b.y - b.r * 0.5, b.z)) {
      play.do([GONE, b.id, 1]);
      play.view?.puffs.burst(b.x, b.y, b.z, { fast: 1.4, wide: b.r, crumbs: 10, dust: 6 });
      play.game.sound.play('splash');
      return;
    }
    if (now - (b.said ?? 0) > SEND_MS || !b.going) {
      b.said = now;
      b.moving = b.going;
      play.send(Snow.roll(b));
      if (!b.going) b.vx = b.vz = 0;
    }
  }

  // A ball a little way on: turned as it rolls, more snow stuck to it.
  carry(b, nx, nz, far) {
    const { play } = this;
    const [ux, uz] = [(nx - b.x) / far, (nz - b.z) / far];
    b.q = turned(b.q, uz, 0, -ux, far / b.r);
    const rest = play.restAt(nx + ux * b.r * 0.4, nz + uz * b.r * 0.4);
    if (rest > 0.03 && b.y - b.r < (play.standAt(nx, nz) ?? -99) + 0.25) {
      b.r = min(BALL_MAX, b.r + ((GATHER / max(0.12, b.r)) * far * min(1, rest / 0.22)));
      // Its track, a bit at a time.
      b.from ??= [b.x, b.z];
      const way = hypot(nx - b.from[0], nz - b.from[1]);
      if (way > 2) b.from = [nx, nz];
      else if (way > min(0.16, b.r * 0.5)) {
        play.do([TRACK, ...[...b.from, nx, nz].map((v) => round(v * U)), max(3, min(128, round(b.r * 0.72 * U))), 175]);
        b.from = [nx, nz];
        b.heardRoll = (b.heardRoll ?? 0) + way;
        if (b.heardRoll > 0.34) {
          b.heardRoll = 0;
          play.sound('snow-roll', b.x, b.z, { big: min(1, b.r) });
          play.view?.puffs.burst(nx + ux * b.r * 0.7, b.y - b.r * 0.7, nz + uz * b.r * 0.7, { way: [ux * 0.5, 0.5, uz * 0.5], fast: 0.7, wide: b.r * 0.5, crumbs: 3 + b.r * 6, dust: 1 });
        }
      }
    } else b.from = null;
    b.x = nx;
    b.z = nz;
  }

  // It ran into something, and is only a heap of snow now.
  burst(b) {
    const { play } = this;
    play.do([GONE, b.id, 2]);
    const volume = max(5, min(2000, round(4.19 * b.r ** 3 * 620)));
    const [gx, gz] = this.slope(b.x, b.z, b.y + 0.3);
    const ground = play.standAt(b.x, b.z);
    if (ground !== null) play.do([HEAP, round(b.x * U), round(max(1, play.topAt(b.x, b.z) ?? ground) * U), round(b.z * U), volume, ...[gx, gz].map((v) => max(-300, min(300, round(v * 100)))), b.seed]);
    play.view?.puffs.burst(b.x, b.y, b.z, { fast: 3.4, wide: b.r, crumbs: 40 + 50 * b.r, dust: 16, size: 1.3 });
    play.sound('snow-fall', b.x, b.z, { big: min(1, b.r) });
  }
}

// How a snowball thrown from one place to another flies: its speed.
export function arc(from, to, fast = 13) {
  const [dx, dy, dz] = to.map((v, i) => v - from[i]);
  const far = hypot(dx, dz);
  const t = max(0.12, hypot(dx, dy, dz) / fast);
  return { v: [dx / t, dy / t + 0.5 * GRAVITY * t, dz / t], far, yaw: atan2(dx, dz) };
}

// Snowballs in the air, everyone's; only the thrower's page says where theirs
// burst.
export class Flying {
  constructor(play) {
    this.play = play;
    this.all = [];
  }

  add(x, y, z, vx, vy, vz, r, mine = 0) {
    const { view } = this.play;
    if (!view) return;
    const mesh = view.balls.mesh(1 + ((abs(x * 97 + z * 31) | 0) % 5), r);
    mesh.position.set(x, y, z);
    view.balls.group.add(mesh);
    this.all.push({ mesh, x, y, z, vx, vy, vz, r, mine, t: 0 });
  }

  step(dt) {
    const { play } = this;
    this.all = this.all.filter((f) => {
      f.t += dt;
      const step = [f.vx * dt, (f.vy - GRAVITY * dt * 0.5) * dt, f.vz * dt];
      f.vy -= GRAVITY * dt;
      const long = hypot(...step) || 1e-6;
      const way = step.map((v) => v / long);
      const hit = this.meets(f, way, long);
      if (hit) {
        [f.x, f.y, f.z] = hit.at;
        if (f.mine) play.splat(f, hit, way);
      } else {
        f.x += step[0];
        f.y += step[1];
        f.z += step[2];
      }
      f.mesh.position.set(f.x, f.y, f.z);
      f.mesh.rotation.x += dt * 7;
      const over = hit || f.t > 6 || f.y < 0;
      if (over) f.mesh.removeFromParent();
      return !over;
    });
  }

  // What it meets on its way: people, snow, the ground, blocks.
  meets(f, way, long) {
    const { play } = this;
    const person = f.mine ? play.personAt(f.x + way[0] * long, f.y + way[1] * long, f.z + way[2] * long, f.r) : null;
    if (person) return { at: [f.x, f.y, f.z], n: way.map((v) => -v), person };
    const made = play.field.raycast(f.x, f.y, f.z, ...way, long + f.r * 0.5);
    if (made) return { at: [made.x, made.y, made.z], n: [made.nx, made.ny, made.nz], on: 'made' };
    const top = play.topAt(f.x + way[0] * long, f.z + way[2] * long);
    const y = f.y + way[1] * long;
    if (top !== null && y < top + f.r * 0.4 && y > top - 1.2) return { at: [f.x + way[0] * long, top, f.z + way[2] * long], n: [0, 1, 0], on: 'ground' };
    const block = raycast(play.world, f.x, f.y, f.z, ...way, long + f.r * 0.5, (id) => SOLID[id] === 1);
    if (block) return { at: [f.x + way[0] * block.dist, f.y + way[1] * block.dist, f.z + way[2] * block.dist], n: [block.nx, block.ny, block.nz], on: 'block' };
    return null;
  }

  clear() {
    for (const f of this.all) f.mesh.removeFromParent();
    this.all = [];
  }
}
