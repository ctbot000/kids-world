// What stands and runs on the snow of a Real Snow Island, as this page draws
// it. The island moves its animals by its blocks, near enough; here they
// stand on what is made of snow just as it is. And a sled (or a car) lies
// along the slope it is on, with whoever sits on it, and throws up snow as it
// goes.
import { ANIM } from '../render/avatar.js';
import { CRITTER_INFO } from '../shared/critters.js';
import { drawnAt, heightFor, settledOn, surfaceAt } from '../shared/snow/walk.js';

const { abs, atan2, cos, exp, hypot, max, min, random, sin } = Math;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
// Further off than this (blocks) nobody sees which way a sled leans.
const SEEN = 60;
// Half as long as they are, and wide: where their runners or wheels are.
const SLED = [0.42, 0.33];
const reachOf = (type, r) => (type === 'sled' ? SLED : [r.radius * 1.15, r.radius * 0.72]);

export class Slides {
  // play: the SnowPlay it is part of (play.js).
  constructor(play) {
    this.play = play;
    // How each vehicle lies, and who is leaning along with one.
    this.lies = new WeakMap();
    this.leant = new Set();
  }

  // How high someone this wide is on the way from one place they were told of
  // to the next (a, b, so far: k), now at (x, z): between them as they are
  // drawn, over land that rolls on smoothly and not its blocks, which go up
  // and down a whole one at a time.
  between(a, b, k, x, z, wide) {
    const { foot } = this.play.world;
    if (!foot) return a.y + (b.y - a.y) * k;
    const from = drawnAt(foot, a.x, a.y, a.z, wide);
    return heightFor(foot, x, from + (drawnAt(foot, b.x, b.y, b.z, wide) - from) * k, z, wide);
  }

  // What a friend (whose Avatar this is) rides, m, under them: as far down from
  // where they are drawn as it is from where they are, and they as high as it
  // is from then on (renderer.js liftEntities).
  under(avatar, m, wide) {
    const { foot } = this.play.world;
    if (!foot) return;
    const at = avatar.root.position;
    const down = at.y - m.y;
    m.y = heightFor(foot, m.x, drawnAt(foot, at.x, at.y, at.z, wide) - down, m.z, wide);
    at.y = m.y + down;
  }

  // How high a monster is at (x, z), as high over the snow there as it was
  // over the snow at p (or, there, in it).
  hopping(p, x, z) {
    const { foot } = this.play.world;
    if (!foot) return p.y;
    const over = max(0, drawnAt(foot, p.x, p.y, p.z) - surfaceAt(foot, p.x, p.y, p.z));
    return over > 3 ? p.y : heightFor(foot, x, surfaceAt(foot, x, p.y, z) + over, z);
  }

  // How high an animal the island has at (x, y, z) is, on its feet there.
  settle(x, y, z) {
    const { foot } = this.play.world;
    return (foot ? settledOn(foot, x, y, z) : null) ?? y;
  }

  // Each frame, once everything is where it goes (game.js).
  update(dt) {
    const { game, world } = this.play;
    const { foot } = world;
    const was = this.leant;
    this.leant = new Set();
    const eye = game.renderer.camera.position;
    for (const c of foot ? game.critters.values() : []) {
      const { ride, vehicle } = CRITTER_INFO[c.type];
      const g = c.model.group;
      if (vehicle !== 'land' || !ride || !g.visible || abs(g.position.x - eye.x) > SEEN || abs(g.position.z - eye.z) > SEEN) continue;
      this.lay(c, g, ride, foot, dt);
      for (const pid of [c.rider, ...c.passengers]) if (pid) this.lean(game.players.get(pid)?.avatar, g, pid === game.pid && (game.riding ?? game.aboard)?.hop);
    }
    for (const a of was) if (!this.leant.has(a)) a.root.rotation.x = a.root.rotation.z = 0;
  }

  // A vehicle along the slope it is on; in the air, the way it flies.
  lay(c, g, ride, foot, dt) {
    const { x, y, z } = g.position;
    const [long, wide] = reachOf(c.type, ride);
    const yaw = g.rotation.y;
    const [s, k] = [sin(yaw), cos(yaw)];
    const at = (a, b) => surfaceAt(foot, x + s * a + k * b, y, z + k * a - s * b);
    const on = at(0, 0);
    const high = drawnAt(foot, x, y, z, ride.radius);
    let how = this.lies.get(c);
    const first = !how;
    if (first) this.lies.set(c, (how = { x, z, yaw, high, pitch: 0, roll: 0, air: 0, fell: 0, gone: 0 }));
    const far = hypot(x - how.x, z - how.z);
    const up = dt > 0 ? (high - how.high) / dt : 0;
    const air = high - on > 0.16;
    const pitch = air ? -0.7 * atan2(up, max(4, far / max(dt, 1e-3))) : atan2(at(-long, 0) - at(long, 0), 2 * long);
    const roll = air ? 0 : atan2(at(0, wide) - at(0, -wide), 2 * wide);
    const ease = first || far > 3 ? 1 : 1 - exp(-dt * (air ? 5 : 18));
    how.pitch += (clamp(pitch, -0.95, 0.95) - how.pitch) * ease;
    how.roll += (clamp(roll, -0.8, 0.8) - how.roll) * ease;
    g.rotation.set(how.pitch, yaw, how.roll, 'YXZ');
    if (dt > 0 && far < 3) this.spray(c, how, { x, y: on, z, s, k, long, wide }, far, air ? 0 : far / dt, abs(yaw - how.yaw) / dt, dt);
    if (air) {
      how.air += dt;
      how.fell = min(how.fell, up);
    } else how.air = how.fell = 0;
    Object.assign(how, { x, z, yaw, high });
  }

  // Snow thrown up behind the runners: the faster, and the sharper it turns,
  // the more; and all round as it comes down out of the air.
  spray(c, how, at, far, fast, turning, dt) {
    const { view } = this.play;
    if (!view || !fast) return;
    if (how.air > 0.12 && how.fell < -2) {
      const big = min(1, -how.fell / 9);
      view.puffs.burst(at.x, at.y + 0.05, at.z, { fast: 1.4 + 2 * big, wide: 0.4, crumbs: 14 + 40 * big, dust: 8 + 16 * big, size: 1.1, ground: at.y });
      this.play.sound('snow-fall', at.x, at.z, { big: 0.25 + 0.4 * big });
    }
    how.gone += far;
    if (fast < 2.4 || how.gone < 0.3) return;
    const much = min(1, fast / 12) + min(1.2, turning * fast * 0.03);
    how.gone = random() * 0.12;
    for (const b of [-at.wide, at.wide]) {
      const a = -at.long * (0.4 + 0.6 * random());
      view.puffs.burst(at.x + at.s * a + at.k * b, at.y + 0.04, at.z + at.k * a - at.s * b, { way: [-at.s * 0.25 + at.k * b, 0.8, -at.k * 0.25 - at.s * b], fast: 0.5 + 1.5 * much, wide: 0.06, crumbs: 1 + 7 * much, dust: 0.6 + 3.2 * much, size: 0.75, ground: at.y - 0.02 });
    }
  }

  // Whoever sits on it leans as it does.
  lean(a, g, hopping) {
    if (!a || a.anim !== ANIM.ride || hopping) return;
    const { root } = a;
    const yaw = root.rotation.y;
    root.rotation.set(0, yaw, 0, 'YXZ');
    // (From its middle on the snow to where they are: turned with it.)
    root.position.sub(g.position).applyAxisAngle(UP, -g.rotation.y).applyQuaternion(g.quaternion).add(g.position);
    root.rotation.set(g.rotation.x, yaw, g.rotation.z, 'YXZ');
    this.leant.add(a);
  }
}

const UP = { x: 0, y: 1, z: 0 };
