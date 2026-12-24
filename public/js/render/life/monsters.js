// The wild creatures of a Real Island, for when monsters are let about on it
// (shared/monsters.js) or march along its road (shared/defense.js): crabs, and
// King Grumble a giant one in his crown; a hairy tarantula; a scorpion, black
// and shiny, its sting held over its back; a mosquito as big as a cat; and a sea
// eagle. (The wolves, foxes and boars are render/real-animals.js's.)
//
// Each is a monster's model as game.js drives it: group (its feet at the
// origin, facing +z), shadow, update(dt, state, air, night), thrown(),
// mouthAt() and dispose().
import * as THREE from '../../../vendor/three.module.js';
import { blobShadow, geo } from '../toon.js';
import { Blob, clamp, Cone, noise, smooth as ss } from '../dog-sculpt.js';
import { stuff } from './body.js';
import { joined, lump, picture, sheet } from './forms.js';
import { eagle, flight } from './fowl.js';
import { rand } from './hair.js';
import { pelt, solid, tube, worn } from './pelt.js';

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const at = (...p) => new THREE.Matrix4().makeTranslation(...p);
const [c0, c1] = [new THREE.Color(), new THREE.Color()];
// A colour, k of the way to another.
const toward = (a, b, k) => c0.set(a).lerp(c1.set(b), clamp(k));
const wrap = (a) => a - TAU * Math.floor((a + PI) / TAU);

const put = (to, geometry, material, m = null) => {
  const o = new THREE.Mesh(geometry, material);
  if (m) o.applyMatrix4(m);
  o.castShadow = true;
  o.receiveShadow = true;
  to.add(o);
  return o;
};

// ------------------------------------------------------------------ legs

// A leg in two parts, the upper one from the hip (hip) to the knee (a long), the
// lower from there to its foot (b long), each made along +z, up +y; its knee
// always up. foot: where it stands; phase: when it steps (0 to 1).
class Leg {
  constructor(to, { hip, foot, a, b, phase, upper, lower }) {
    this.hip = V(...hip);
    this.foot = V(...foot);
    Object.assign(this, { a, b, phase, upper: upper(), lower: lower() });
    this.upper.rotation.order = this.lower.rotation.order = 'YXZ';
    this.upper.position.copy(this.hip);
    to.add(this.upper, this.lower);
  }

  // Puts its foot there (or as near as it reaches).
  reach(p) {
    const { hip, a, b } = this;
    const dy = p.y - hip.y;
    const h = max(1e-4, hypot(p.x - hip.x, p.z - hip.z));
    const yaw = atan2(p.x - hip.x, p.z - hip.z);
    const l = clamp(hypot(h, dy), abs(a - b) * 1.03, (a + b) * 0.997);
    const e = atan2(dy, h) + Math.acos(clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1));
    const [kx, ky] = [cos(e) * a, sin(e) * a];
    this.upper.rotation.set(-e, yaw, 0);
    this.lower.position.set(hip.x + sin(yaw) * kx, hip.y + ky, hip.z + cos(yaw) * kx);
    this.lower.rotation.set(-atan2(dy - ky, h - kx), yaw, 0);
  }
}

// ------------------------------------------------------------- creatures

const foot = V();
const back = new THREE.Matrix4();
class Creature {
  constructor(kind, size) {
    this.kind = kind;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.inner.scale.setScalar(size);
    this.body = new THREE.Group();
    this.body.rotation.order = 'YXZ';
    this.inner.add(this.body);
    this.group.add(this.inner);
    this.size = size;
    this.legs = [];
    this.shadow = blobShadow(0.5, 0.12);
    this.time = Math.random() * 10;
    this.gait = Math.random();
    this.squash = 0;
    this.last = null;
    this.v = { x: 0, z: 0, turn: 0 };
    this.cross = 0;
    this.threw = -Infinity;
    this.seen = 110;
  }

  // How tall it stands, for its hearts and what is said over it.
  stands(height) {
    this.height = height * this.size;
    this.center = this.height * 0.55;
    this.pick = max(0.35, this.height * 0.5);
    this.shadowScale = this.size;
  }

  // How it goes, worked out from where it is put each frame.
  track(dt) {
    const p = this.group.position;
    const yaw = this.group.rotation.y;
    if (this.last && dt > 0) {
      let [dx, dz] = [(p.x - this.last.x) / dt, (p.z - this.last.z) / dt];
      if (hypot(dx, dz) > 25) dx = dz = 0;
      const k = min(1, dt * 12);
      this.v.x += (dx * cos(yaw) - dz * sin(yaw) - this.v.x) * k;
      this.v.z += (dx * sin(yaw) + dz * cos(yaw) - this.v.z) * k;
      this.v.turn += (wrap(yaw - this.last.yaw) / dt - this.v.turn) * k;
    }
    this.last = { x: p.x, z: p.z, yaw };
  }

  // Its legs: each foot on the ground, stepping in turn as it goes (stride long,
  // lifted high), whatever its body does over them.
  walk(dt, { stride = 0.3, high = 0.08, air = 0, spread = 1, raise = null } = {}) {
    const { v, size, body } = this;
    const speed = hypot(v.x, v.z) / size + abs(v.turn) * 0.25;
    this.gait = (this.gait + (dt * min(speed, 9)) / (stride * 1.7)) % 1;
    const go = min(1, speed / 0.35);
    const flat = max(1e-3, hypot(v.x, v.z) / size);
    const [fx, fz] = [v.x / size / max(flat, 0.35), v.z / size / max(flat, 0.35)];
    body.updateMatrix();
    back.copy(body.matrix).invert();
    this.legs.forEach((leg, i) => {
      const p = (this.gait + leg.phase) % 1;
      const step = p < 0.62 ? 1 - (2 * p) / 0.62 : (2 * (p - 0.62)) / 0.38 - 1;
      const lift = p < 0.62 ? 0 : sin(((p - 0.62) / 0.38) * PI);
      const f = leg.foot;
      const turn = clamp(v.turn * 0.12, -0.3, 0.3) * step * 0.5;
      foot.set(f.x * spread + fx * stride * 0.5 * step * go + f.z * turn, lift * high * go, f.z * spread + fz * stride * 0.5 * step * go - f.x * turn);
      if (air > 0.05) foot.set(f.x * 0.82, 0.1 + 0.05 * sin(this.time * 14 + i), f.z * 0.82);
      raise?.(leg, i, foot);
      leg.reach(foot.applyMatrix4(back));
    });
  }

  // Bumped, dizzy, sorry it bumped you, or crouching to spring: how its body is.
  poise(dt, state, low) {
    const t = this.time;
    this.squash = max(0, this.squash - dt * 2.2);
    const want = { crouch: -0.4, rear: 0.2, stomp: -0.35, pounce: 0.1, dazed: -0.55 }[state] ?? 0;
    this.sunk = (this.sunk ?? 0) + (want - (this.sunk ?? 0)) * min(1, dt * 9);
    const angry = ['chase', 'charge', 'rear', 'hurl', 'crouch', 'pounce', 'stomp', 'howl'].includes(state);
    this.cross += ((angry ? 1 : 0) - this.cross) * min(1, dt * 6);
    this.body.position.set(0, (this.sunk - this.squash * 0.5) * low + 0.006 * sin(t * 2.2), 0);
    this.body.rotation.set(0, 0, 0);
    if (state === 'giggle') this.body.rotation.z = sin(t * 24) * 0.07;
    if (state === 'dazed') this.body.rotation.z = sin(t * 5) * 0.1;
  }

  update(dt, state, air = 0, night = false) {
    this.time += dt;
    this.track(dt);
    this.move(dt, state, air, night);
  }

  figurePose() {
    this.update(0, 'idle', 0, false);
  }

  thrown() {
    this.threw = this.time;
  }

  mouthAt() {
    return this.body.localToWorld(V(...this.mouth));
  }

  dispose() {
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}

// ----------------------------------------------------------------- crabs

const CRABS = {
  // Sand brown, for the little ones; red, for the snappy ones; and the king's.
  sand: { top: '#8a5a38', dark: '#4c2c1c', pale: '#d9a877', leg: '#9c6238', claw: '#a4552c', tip: '#efe0c8', belly: '#dfcba8' },
  red: { top: '#93301c', dark: '#4e140e', pale: '#d8764a', leg: '#a63f22', claw: '#b23a20', tip: '#2a1512', belly: '#e3c6a4' },
  king: { top: '#4c2a4a', dark: '#22111f', pale: '#a2688a', leg: '#6e3a56', claw: '#7c2f42', tip: '#f0e2c8', belly: '#cdb59c' },
};
const chitin = () => stuff('#ffffff', 'plastic', {});

class Crab extends Creature {
  constructor(kind, coat, size, { crown = false } = {}) {
    super(kind, size);
    const c = CRABS[coat];
    const m = chitin();
    const G = (name, make) => geo(`crab|${coat}|${name}`, make);
    const speck = (x, y, z, a, b, k = 1) => toward(a, b, k * ss(0.62, 0.72, noise(x * 26, y * 26, z * 26)) + 0.25 * noise(x * 60, y * 60, z * 60));
    const { body } = this;
    // Its shell: broad and domed, a groove either side of its middle, grains over
    // it, and teeth along its front edge.
    put(body, G('shell', () => {
      const g = lump([
        new Blob([0, 0.315, -0.03], [0.385, 0.135, 0.265], { k: 0.07 }),
        new Blob([0.2, 0.325, 0.075], [0.19, 0.095, 0.17], { k: 0.07 }),
        new Blob([0, 0.35, 0.13], [0.16, 0.075, 0.13], { k: 0.05 }),
        new Blob([0.13, 0.44, -0.05], [0.016, 0.035, 0.15], { cut: true, k: 0.05 }),
        new Blob([0.12, 0.35, 0.275], [0.05, 0.028, 0.03], { cut: true, k: 0.02 }),
      ], 0.017);
      const p = g.attributes.position;
      const n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const k = 0.012 * (noise(x * 34, y * 34, z * 34) - 0.5) * ss(0.2, 0.7, n.getY(i)) + 0.008 * (noise(x * 13, y * 13, z * 13) - 0.5);
        p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
      }
      g.computeVertexNormals();
      return tintedBy(g, (x, y, z, ny) => {
        const top = speck(x, y, z, c.top, c.pale, 0.7);
        top.lerp(c1.set(c.dark), 0.75 * ss(0.36, 0.46, y) * noise(x * 7, 3, z * 7) + 0.35 * ss(0.05, 0.0, abs(abs(x) - 0.13)) * ss(0.3, 0.4, y));
        return top.lerp(c1.set(c.belly), ss(-0.1, -0.5, ny));
      });
    }), m);
    put(body, G('teeth', () => {
      const parts = [];
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const a = 0.42 + i * 0.2;
        parts.push([new THREE.ConeGeometry(0.02, 0.055, 8), at(s * sin(a) * 0.39, 0.325, 0.02 + cos(a) * 0.255).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PI / 2, 0, -s * (a + 0.25), 'ZXY'))), rgb(c.pale)]);
      }
      return joined(parts);
    }), m);
    // Its mouth parts, folded shut, with bristles; feelers; and eyes on stalks.
    put(body, G('face', () => {
      const parts = [];
      for (const s of [-1, 1]) {
        parts.push([new THREE.SphereGeometry(1, 14, 10), at(s * 0.038, 0.272, 0.205).multiply(new THREE.Matrix4().makeScale(0.036, 0.045, 0.026)), rgb(c.belly)]);
        parts.push([new THREE.SphereGeometry(1, 12, 8), at(s * 0.036, 0.3, 0.235).multiply(new THREE.Matrix4().makeScale(0.022, 0.032, 0.02)), rgb(c.pale)]);
        parts.push([tube((t) => [s * (0.03 + 0.05 * t), 0.335 + 0.05 * t - 0.03 * t * t, 0.255 + 0.075 * t], 0.004, 0.0015, 10, 6), null, rgb(c.pale)]);
        parts.push([tube((t) => [s * (0.09 + 0.03 * t), 0.335 + 0.085 * t, 0.232 + 0.03 * t], 0.0175, 0.014, 8, 10), null, rgb(c.leg)]);
      }
      return joined(parts);
    }), m);
    put(body, G('eyes', () => solid.join([-1, 1].map((s) => solid.ball([s * 0.122, 0.437, 0.268], [0.021, 0.027, 0.021])))), stuff('#0a0808', 'plastic', { painted: false, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 }));
    // Its legs: four a side, flat and long, ending in a dark point.
    const upper = () => new THREE.Mesh(G('thigh', () => tintedBy(lump([new Cone([0, 0, 0.0], [0, 0.0, 0.2], 0.026, 0.03, { k: 0.02, flat: 0.7 }), new Blob([0, 0.012, 0.1], [0.019, 0.036, 0.11], { k: 0.02 })], 0.009), (x, y, z) => speck(x, y, z, c.leg, c.pale, 0.8).lerp(c1.set(c.dark), 0.5 * ss(0.17, 0.21, z)))), m);
    const lower = () => new THREE.Mesh(G('shin', () => {
      const g = lump([new Cone([0, 0, 0], [0, -0.004, 0.13], 0.026, 0.021, { k: 0.015, flat: 0.7 }), new Cone([0, 0.004, 0.12], [0, -0.012, 0.3], 0.018, 0.004, { k: 0.012 })], 0.008);
      return tintedBy(g, (x, y, z) => speck(x, y, z, c.leg, c.pale, 0.7).lerp(c1.set(c.tip), ss(0.2, 0.26, z)));
    }), m);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = [0.72, 1.28, 1.82, 2.4][i];
      this.legs.push(new Leg(body, { hip: [s * (0.27 - 0.02 * abs(i - 1.5)), 0.27, 0.12 - i * 0.095], foot: [s * (0.27 + sin(a) * 0.37), 0, 0.03 - i * 0.03 + cos(a) * 0.36], a: 0.225, b: 0.31, phase: ((i % 2) * 0.5 + (s > 0 ? 0.5 : 0) + i * 0.09) % 1, upper, lower }));
    }
    for (const l of this.legs) for (const o of [l.upper, l.lower]) o.castShadow = o.receiveShadow = true;
    // Its pincers, one bigger than the other.
    this.claws = [-1, 1].map((s) => {
      const big = s > 0 ? 1.18 : 0.94;
      const arm = new THREE.Group();
      arm.position.set(s * 0.235, 0.285, 0.165);
      arm.rotation.order = 'YXZ';
      body.add(arm);
      put(arm, G(`arm${s}`, () => tintedBy(lump([new Cone([0, 0, 0], [s * 0.14, 0.015, 0.1], 0.03, 0.044, { k: 0.02 }), new Blob([s * 0.17, 0.02, 0.135], [0.05, 0.047, 0.05], { k: 0.025 })], 0.011, { mirrored: false }), (x, y, z) => speck(x, y, z, c.leg, c.pale))), m);
      const hand = new THREE.Group();
      hand.position.set(s * 0.17, 0.02, 0.165);
      hand.rotation.set(0.05, -s * 0.62, s * 0.2, 'YXZ');
      hand.scale.setScalar(big);
      arm.add(hand);
      const bite = (list, y0, y1, z0, z1, up) => {
        for (let i = 0; i < 7; i++) {
          const t = i / 6;
          list.push(new Blob([0, y0 + (y1 - y0) * t + up * 0.006, z0 + (z1 - z0) * t], [0.008, 0.01 * (1.2 - 0.6 * t), 0.012], { k: 0.004 }));
        }
        return list;
      };
      put(hand, G('palm', () => tintedBy(lump(bite([
        new Blob([0, 0, 0.1], [0.052, 0.076, 0.115], { k: 0.03 }),
        new Blob([0, -0.022, 0.17], [0.036, 0.042, 0.07], { k: 0.03 }),
        new Cone([0, -0.04, 0.19], [0, -0.026, 0.29], 0.033, 0.02, { k: 0.02 }),
        new Cone([0, -0.028, 0.28], [0, -0.0, 0.36], 0.02, 0.006, { k: 0.015 }),
      ], -0.008, 0.004, 0.225, 0.33, 0), 0.011), (x, y, z) => speck(x, y, z, c.claw, c.pale, 0.6).lerp(c1.set(c.belly), 0.7 * ss(-0.03, -0.07, y) * ss(0.2, 0.1, z)).lerp(c1.set(c.tip), ss(0.26, 0.32, z)))), m);
      const finger = new THREE.Group();
      finger.position.set(0, 0.038, 0.185);
      hand.add(finger);
      put(finger, G('finger', () => tintedBy(lump(bite([
        new Cone([0, 0, 0], [0, 0.022, 0.085], 0.027, 0.021, { k: 0.02 }),
        new Cone([0, 0.022, 0.08], [0, -0.018, 0.178], 0.02, 0.006, { k: 0.02 }),
      ], -0.012, -0.018, 0.05, 0.15, 0), 0.0095), (x, y, z) => speck(x, y, z, c.claw, c.pale, 0.6).lerp(c1.set(c.tip), ss(0.08, 0.14, z)))), m);
      return { arm, hand, finger, s };
    });
    if (crown) this.crowned();
    this.mouth = [0, 0.28, 0.27];
    this.stands(crown ? 0.72 : 0.5);
  }

  // King Grumble's crown, a little small for him.
  crowned() {
    const g = new THREE.Group();
    g.position.set(0, 0.425, 0.0);
    g.rotation.set(0.1, 0.2, 0.05);
    this.body.add(g);
    put(g, geo('crab-crown', () => {
      const R = 0.135;
      const parts = [[sheet(70, 8, (u, v) => {
        const a = u * TAU;
        const points = 7;
        const peak = max(0, 1 - abs((((u * points) % 1) + 1) % 1 - 0.5) * 2.5);
        const y = v * (0.05 + 0.085 * peak ** 0.9);
        const r = R * (1 + y * 0.9);
        return [sin(a) * r, y, cos(a) * r];
      }, { round: true, th: 0.007 })]];
      for (const [y, r] of [[0.004, 0.0085], [0.046, 0.0055]]) parts.push([new THREE.TorusGeometry(R * (1 + y * 0.9) + 0.002, r, 10, 60).rotateX(PI / 2), at(0, y, 0)]);
      for (let i = 0; i < 7; i++) {
        const a = ((i + 0.5) / 7) * TAU;
        const r = R * 1.122;
        parts.push([new THREE.SphereGeometry(0.0115, 14, 10), at(sin(a) * r, 0.143, cos(a) * r)]);
      }
      return joined(parts);
    }), stuff('#dca94c', 'gold'));
    for (const [hex, off] of [['#b01226', 0], ['#1d4fb0', 1]]) {
      put(g, geo(`crab-gems${off}`, () => joined([0, 1, 2, 3].map((i) => {
        const a = ((i * 2 + off) / 8) * TAU;
        return [new THREE.IcosahedronGeometry(0.0145, 1), at(sin(a) * 0.1435, 0.026, cos(a) * 0.1435).multiply(new THREE.Matrix4().makeScale(1, 1.15, 1))];
      }))), stuff(hex, 'gem'));
    }
  }

  move(dt, state, air) {
    this.poise(dt, state, 0.16);
    const t = this.time;
    const { cross } = this;
    const threw = clamp(1 - (t - this.threw) / 0.5);
    if (state === 'rear' || state === 'howl') this.body.rotation.x = -0.22;
    this.walk(dt, { stride: 0.24, high: 0.075, air });
    for (const { arm, finger, s } of this.claws) {
      const snap = max(0, sin(t * (2 + 7 * cross) + s * 1.7)) ** 3;
      const rise = cross * 0.75 + (state === 'hurl' ? 0.35 : 0) - threw * 1.1;
      arm.rotation.set(-0.12 - rise * 0.8 + 0.04 * sin(t * 1.4 + s), s * cross * 0.35, s * 0.1 * sin(t * 0.9 + s));
      finger.rotation.x = -(0.12 + (0.25 + 0.4 * cross) * snap);
    }
  }
}

const rgb = (hex) => {
  c0.set(hex);
  return [c0.r, c0.g, c0.b];
};
// Colours of its own for every point of a shape: by(x, y, z, ny) gives each.
function tintedBy(g, by) {
  const { position: p, normal: n } = g.attributes;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = by(p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

// -------------------------------------------------------------- tarantula

const HAIRY = { palette: ['#2a1f1b', '#a4481c', '#5a4438', '#15100e'], dither: 0.5, fur: { cell: 0.0065, stretch: 9, rough: 0.75, fine: 0.7 }, droop: 0.12, swirl: 0.75 };

class Tarantula extends Creature {
  constructor(kind, size) {
    super(kind, size);
    const { body } = this;
    const fur = (key, make, paint, w) => worn(pelt(`spider-${key}`, 'redknee', make, { ...HAIRY, ...paint }), w * size);
    body.add(fur('body', () => ({
      cell: 0.02,
      parts: [
        new Blob([0, 0.3, 0.1], [0.165, 0.085, 0.2], { tag: 'front', k: 0.03, hair: [0, 0.2, -1] }),
        new Blob([0, 0.36, 0.2], [0.07, 0.045, 0.08], { tag: 'front', k: 0.04, hair: [0, 0.2, -1] }),
      ],
    }), { long: () => 0.018, colour: (v, set) => (set(2, 0.45), set(1, 0.7 * ss(0.8, 1.0, hypot(v.x / 0.165, (v.z - 0.1) / 0.2)))) }, 0.5));
    // Its abdomen, fat and shaggy, swinging a little behind.
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.3, -0.08);
    body.add(this.tail);
    this.tail.add(fur('belly', () => ({
      cell: 0.02,
      parts: [
        new Blob([0, 0.045, -0.25], [0.215, 0.175, 0.255], { tag: 'back', k: 0.03, hair: [0, 0.25, -1] }),
        new Cone([0, 0.0, 0.02], [0, 0.01, -0.06], 0.045, 0.07, { tag: 'back', k: 0.05, hair: [0, 0, -1] }),
        new Cone([0.03, -0.02, -0.46], [0.04, 0.0, -0.545], 0.022, 0.009, { tag: 'pins', k: 0.015, hair: [0, 0, -1] }),
      ],
    }), { long: (v) => 0.05 - 0.03 * (v.tag.pins ?? 0), lie: 1.0, colour: (v, set) => (set(3, 0.4), set(1, 0.55 * ss(0.55, 0.75, v.noise(26)))) }, 0.6));
    // Its jaws, with a fang folded under each.
    body.add(fur('jaws', () => ({
      cell: 0.014,
      parts: [new Cone([0.045, 0.3, 0.25], [0.045, 0.215, 0.335], 0.05, 0.036, { k: 0.02, hair: [0, -0.7, 0.7] })],
    }), { long: () => 0.022, colour: (v, set) => set(1, 0.25) }, 0.4));
    this.fangs = [-1, 1].map((s) => {
      const f = new THREE.Group();
      f.position.set(s * 0.045, 0.21, 0.345);
      body.add(f);
      put(f, geo('spider-fang', () => tube((t) => [0, -0.1 * sin(t * 1.5), 0.018 * sin(t * PI) - 0.055 * t * t], 0.0145, 0.002, 12, 9)), stuff('#1c0f0d', 'horn', { painted: false, clearcoat: 1, roughness: 0.2 }));
      return f;
    });
    // Eight small eyes, close together on a little hill.
    put(body, geo('spider-eyes', () => solid.join([[0.017, 0.403, 0.243, 0.0125], [0.041, 0.396, 0.236, 0.0095], [0.024, 0.41, 0.216, 0.009], [0.044, 0.402, 0.213, 0.0085]].flatMap(([x, y, z, r]) => [-1, 1].map((s) => solid.ball([s * x, y, z], [r, r, r]))))), stuff('#080606', 'plastic', { painted: false, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }));
    // Eight legs, banded with rust at the knees; and its two feelers.
    const [A, B] = [0.31, 0.43];
    const limb = (key, len, k) => () => {
      const g = new THREE.Group();
      const thigh = key === 'thigh';
      g.add(fur(`${key}|${k}`, () => ({
        cell: 0.0125,
        parts: thigh
          ? [new Cone([0, 0, 0], [0, 0.012, len * 0.45], 0.034 * k, 0.04 * k, { k: 0.02, hair: [0, 0, 1] }), new Cone([0, 0.012, len * 0.45], [0, 0, len], 0.04 * k, 0.033 * k, { k: 0.02, hair: [0, 0, 1] })]
          : [new Cone([0, 0, 0], [0, 0.014, len * 0.42], 0.034 * k, 0.035 * k, { k: 0.02, hair: [0, 0, 1] }), new Cone([0, 0.014, len * 0.42], [0, -0.012, len * 0.86], 0.028 * k, 0.021 * k, { k: 0.018, hair: [0, 0, 1] }), new Blob([0, -0.008, len * 0.93], [0.022 * k, 0.017 * k, 0.045], { k: 0.015, hair: [0, 0, 1] })],
      }), {
        long: () => 0.026 * k,
        lie: 0.9,
        colour: (v, set) => {
          const u = v.z / len;
          set(3, 0.55);
          set(1, (thigh ? ss(0.8, 0.95, u) : ss(0.2, 0.08, u) + ss(0.34, 0.4, u) * ss(0.52, 0.44, u) + 0.8 * ss(0.72, 0.76, u) * ss(0.86, 0.8, u)) * 0.95);
        },
      }, 0.3));
      return g;
    };
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = [0.5, 1.16, 1.86, 2.52][i];
      const far = [0.68, 0.6, 0.6, 0.72][i];
      this.legs.push(new Leg(body, { hip: [s * (0.13 - 0.018 * abs(i - 1.5)), 0.285, 0.2 - i * 0.075], foot: [s * sin(a) * far, 0, 0.09 + cos(a) * far], a: A, b: B, phase: ((i % 2) * 0.5 + (s > 0 ? 0.5 : 0) + i * 0.07) % 1, upper: limb('thigh', A, 1), lower: limb('shin', B, 1) }));
    }
    this.feelers = [-1, 1].map((s) => {
      const l = new Leg(body, { hip: [s * 0.085, 0.29, 0.25], foot: [s * 0.13, 0.05, 0.52], a: 0.19, b: 0.24, phase: 0, upper: limb('thigh', 0.19, 0.72), lower: limb('shin', 0.24, 0.72) });
      l.s = s;
      return l;
    });
    this.mouth = [0, 0.24, 0.36];
    this.stands(0.62);
  }

  move(dt, state, air) {
    this.poise(dt, state, 0.2);
    const t = this.time;
    const { cross } = this;
    // Cross, it rears back with its front legs up, as they do.
    const rear = state === 'rear' || state === 'crouch' ? 1 : state === 'pounce' ? 0.6 : 0;
    this.reared = (this.reared ?? 0) + (rear - (this.reared ?? 0)) * min(1, dt * 8);
    this.body.rotation.x -= this.reared * 0.42;
    this.body.position.y += this.reared * 0.03;
    this.tail.rotation.set(-0.06 * this.reared + 0.02 * sin(t * 1.7), 0.05 * sin(t * 2.3) * (0.3 + min(1, abs(this.v.z))), 0);
    this.walk(dt, {
      stride: 0.36,
      high: 0.1,
      air,
      raise: (leg, i, p) => {
        const front = i % 4 === 0 ? 1 : i % 4 === 1 ? 0.35 : 0;
        const k = front * this.reared;
        p.y += k * (0.62 + 0.05 * sin(t * 9 + i));
        p.z += k * 0.1;
        p.x *= 1 - 0.25 * k;
      },
    });
    for (const l of this.feelers) {
      foot.set(l.foot.x + 0.02 * sin(t * 3 + l.s), 0.035 + 0.05 * max(0, sin(t * 4.2 + l.s * 1.6)) + 0.2 * this.reared, l.foot.z + 0.03 * sin(t * 2.7 + l.s * 2));
      l.reach(foot.applyMatrix4(back));
    }
    this.fangs.forEach((f, i) => (f.rotation.x = -this.reared * 0.9 - cross * (0.25 + 0.2 * sin(t * 10 + i * PI))));
  }
}

// --------------------------------------------------------------- scorpion

const EMPEROR = { top: '#1d1d22', edge: '#5a4334', sheen: '#2c434a', leg: '#5a3a28', tip: '#2a120d', soft: '#5d5046' };
const armour = () => stuff('#ffffff', 'paint', {});

class Scorpion extends Creature {
  constructor(kind, size) {
    super(kind, size);
    const { body } = this;
    const m = armour();
    const c = EMPEROR;
    const G = (name, make) => geo(`scorpion|${name}`, make);
    const grain = (x, y, z, a, b, k = 0.6) => toward(a, b, k * noise(x * 18, y * 18, z * 18));
    // Its body: a shield in front, then seven plates, each over the next.
    put(body, G('body', () => {
      const wide = (z) => (z > 0.12 ? 0.115 + (0.03 * (0.36 - z)) / 0.24 : 0.145 + 0.03 * sin(clamp((0.12 - z) / 0.5) * PI)) * (1 - 0.35 * ss(-0.24, -0.4, z)) * Math.sqrt(max(0, 1 - ss(0.3, 0.385, z) ** 2)) * Math.sqrt(max(0, 1 - ss(-0.33, -0.42, z) ** 2 * 0.75));
      const plate = (z) => (z > 0.12 ? 0 : ((0.12 - z) / 0.0765) % 1);
      return sheet(44, 150, (u, v) => {
        const z = 0.385 - v * 0.805;
        const a = u * TAU;
        const w = max(0.0012, wide(z));
        const p = plate(z);
        const ridge = z > 0.12 ? 0 : 0.021 * p - 0.02 * ss(0.9, 1, p);
        const up = cos(a);
        const h = (up > 0 ? 0.072 : 0.05) * (w / 0.16) ** 0.75 + ridge * max(0, up);
        const keel = up > 0 ? 0.004 * max(0, cos(a * 6)) * ss(0.3, 0.9, up) : 0;
        return [sin(a) * (w + ridge * 0.5) * (1 + 0.06 * abs(sin(a * 2))), 0.235 + up * (h + keel) - 0.02 * ss(0.2, 0.38, z), z];
      }, { round: true, tint: (u, v) => {
        const z = 0.385 - v * 0.805;
        const up = cos(u * TAU);
        const p = plate(z);
        const g = grain(sin(u * TAU) * 0.2, up, z * 2, c.top, c.sheen);
        g.lerp(c1.set(c.edge), z > 0.12 ? 0 : 0.8 * ss(0.8, 0.98, p));
        g.lerp(c1.set(c.soft), ss(0.12, -0.12, up) * 0.85);
        return [g.r, g.g, g.b];
      } });
    }), m);
    // Two eyes on top, two more at each front corner; and its little jaws.
    put(body, G('eyes', () => solid.join([-1, 1].flatMap((s) => [solid.ball([s * 0.017, 0.311, 0.23], [0.011, 0.011, 0.011]), solid.ball([s * 0.082, 0.262, 0.338], [0.007, 0.007, 0.007]), solid.ball([s * 0.092, 0.258, 0.322], [0.006, 0.006, 0.006])]))), stuff('#060505', 'plastic', { painted: false, roughness: 0.05, clearcoat: 1 }));
    put(body, G('jaws', () => joined([-1, 1].flatMap((s) => [
      [lump([new Cone([s * 0.035, 0.22, 0.34], [s * 0.032, 0.21, 0.42], 0.03, 0.024, { k: 0.01 }), new Cone([s * 0.026, 0.2, 0.42], [s * 0.022, 0.185, 0.46], 0.012, 0.004, { k: 0.01 }), new Cone([s * 0.046, 0.21, 0.42], [s * 0.036, 0.19, 0.462], 0.011, 0.004, { k: 0.01 })], 0.008, { mirrored: false }), null, rgb('#5a3320')],
    ]))), m);
    // Eight legs, thin and jointed, tan at the ends.
    const [A, B] = [0.2, 0.31];
    const upper = () => put(new THREE.Group(), G('thigh', () => tintedBy(lump([new Cone([0, 0, 0], [0, 0.006, A * 0.55], 0.02, 0.028, { k: 0.012, flat: 0.62 }), new Cone([0, 0.006, A * 0.5], [0, 0, A], 0.027, 0.018, { k: 0.012, flat: 0.62 })], 0.0075), (x, y, z) => grain(x, y, z, c.top, c.edge).lerp(c1.set(c.leg), ss(A * 0.8, A, z)))), m);
    const lower = () => put(new THREE.Group(), G('shin', () => tintedBy(lump([new Cone([0, 0, 0], [0, 0.012, B * 0.42], 0.018, 0.02, { k: 0.01, flat: 0.7 }), new Cone([0, 0.012, B * 0.42], [0, 0.0, B * 0.72], 0.015, 0.0115, { k: 0.008 }), new Cone([0, 0.0, B * 0.72], [0, -0.004, B * 0.97], 0.0098, 0.005, { k: 0.006 }), new Cone([0.004, -0.004, B * 0.96], [0.013, -0.012, B * 1.01], 0.0038, 0.0012, { k: 0.003 })], 0.0062), (x, y, z) => grain(x, y, z, c.leg, c.soft).lerp(c1.set('#a9825c'), 0.7 * ss(B * 0.6, B * 0.95, z)))), m);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = [0.72, 1.24, 1.82, 2.36][i];
      const far = [0.4, 0.4, 0.44, 0.52][i];
      this.legs.push(new Leg(body, { hip: [s * 0.1, 0.205, 0.26 - i * 0.075], foot: [s * (0.06 + sin(a) * far), 0, 0.17 + cos(a) * far], a: A, b: B, phase: ((i % 2) * 0.5 + (s > 0 ? 0.5 : 0) + i * 0.08) % 1, upper, lower }));
    }
    // Its pincers, held out in front.
    this.claws = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.085, 0.235, 0.315);
      arm.rotation.order = 'YXZ';
      body.add(arm);
      put(arm, G(`arm${s}`, () => tintedBy(lump([
        new Cone([0, 0, 0], [s * 0.115, 0.02, 0.075], 0.026, 0.034, { k: 0.015 }),
        new Cone([s * 0.12, 0.022, 0.08], [s * 0.165, 0.02, 0.215], 0.035, 0.05, { k: 0.018 }),
      ], 0.0095, { mirrored: false }), (x, y, z) => grain(x, y, z, c.top, c.edge))), m);
      const hand = new THREE.Group();
      hand.position.set(s * 0.165, 0.02, 0.23);
      hand.rotation.set(0, -s * 0.5, s * 0.45, 'YXZ');
      arm.add(hand);
      put(hand, G(`palm${s}`, () => tintedBy(bumpy(lump([
        new Blob([0, 0, 0.09], [0.072, 0.052, 0.1], { k: 0.03 }),
        new Blob([s * 0.03, 0, 0.1], [0.05, 0.045, 0.085], { k: 0.03 }),
        new Cone([s * 0.04, 0, 0.15], [s * 0.045, 0.004, 0.25], 0.033, 0.02, { k: 0.02 }),
        new Cone([s * 0.045, 0.004, 0.245], [s * 0.018, 0.004, 0.325], 0.02, 0.005, { k: 0.015 }),
      ], 0.0105, { mirrored: false }), 0.006, 52), (x, y, z) => grain(x, y, z, '#1c1719', '#3a231c').lerp(c1.set('#4b1d14'), 0.6 * ss(0.2, 0.3, z)))), m);
      const finger = new THREE.Group();
      finger.position.set(-s * 0.03, 0.004, 0.155);
      hand.add(finger);
      put(finger, G(`finger${s}`, () => tintedBy(lump([
        new Cone([0, 0, 0], [-s * 0.012, 0, 0.09], 0.023, 0.017, { k: 0.015 }),
        new Cone([-s * 0.012, 0, 0.085], [s * 0.022, 0, 0.17], 0.017, 0.0045, { k: 0.015 }),
      ], 0.0085, { mirrored: false }), (x, y, z) => grain(x, y, z, '#241916', '#4b1d14'))), m);
      return { arm, hand, finger, s };
    });
    // Its tail: five joints, each a keeled barrel, then the sting.
    this.joints = [];
    let to = body;
    let z = -0.4;
    let y = 0.232;
    for (let i = 0; i < 6; i++) {
      const j = new THREE.Group();
      j.position.set(0, y, z);
      to.add(j);
      const L = [0.095, 0.105, 0.115, 0.13, 0.16, 0][i];
      const r = [0.056, 0.052, 0.049, 0.046, 0.042, 0][i];
      if (i < 5) {
        put(j, G(`tail${i}`, () => sheet(32, 22, (u, v) => {
          const a = u * TAU;
          const fat = Math.sqrt(max(0, 1 - (2 * v - 1) ** 6)) * (0.8 + 0.2 * sin(v * PI));
          const k = r * fat * (1 + 0.09 * max(0, cos(a * 4 + PI / 4)) ** 3) + 0.0008;
          return [sin(a) * k, cos(a) * k * 0.92, -v * (L + 0.012) + 0.006];
        }, { round: true, tint: (u, v) => {
          const g = grain(sin(u * TAU), cos(u * TAU), i + v, c.top, c.sheen);
          g.lerp(c1.set(c.edge), 0.7 * (ss(0.12, 0, v) + ss(0.88, 1, v)));
          return [g.r, g.g, g.b];
        } })), m);
      } else {
        put(j, G('sting', () => joined([
          [tintedBy(lump([new Blob([0, -0.004, -0.055], [0.044, 0.043, 0.062], { k: 0.02 }), new Cone([0, -0.004, -0.1], [0, 0.004, -0.13], 0.026, 0.014, { k: 0.02 })], 0.0085), (x, yy, zz) => toward('#6a2f1c', '#341410', ss(-0.05, -0.12, zz)))],
          [tube((t) => [0, 0.004 - 0.062 * t * t + 0.022 * sin(t * PI), -0.124 - 0.058 * sin(t * 1.5)], 0.0125, 0.0015, 14, 10), null, rgb('#1c0a08')],
        ])), m);
      }
      this.joints.push(j);
      to = j;
      y = 0;
      z = -L;
    }
    this.mouth = [0, 0.7, 0.05];
    this.stands(0.8);
  }

  move(dt, state, air) {
    this.poise(dt, state, 0.12);
    const t = this.time;
    const { cross } = this;
    this.walk(dt, { stride: 0.26, high: 0.06, air });
    // Its tail curls right over its back, and whips down to sting or to throw.
    const strike = max(clamp(1 - abs(t - this.threw - 0.06) / 0.16), state === 'charge' ? 0.5 : 0);
    const wave = 0.035 * sin(t * 1.6);
    const bend = [0.42, 0.56, 0.62, 0.66, 0.64, 0.55];
    this.joints.forEach((j, i) => (j.rotation.x = bend[i] * (1 + 0.12 * cross) + wave - strike * (i < 3 ? -0.22 : 0.34)));
    this.joints[0].rotation.y = 0.12 * sin(t * 1.1);
    for (const { arm, finger, s } of this.claws) {
      const snap = max(0, sin(t * (1.6 + 6 * cross) + s * 1.3)) ** 3;
      arm.rotation.set(-0.1 - cross * 0.3 + 0.04 * sin(t * 1.3 + s), s * (0.05 + 0.25 * cross), 0);
      finger.rotation.y = -s * -(0.1 + (0.2 + 0.35 * cross) * snap);
    }
  }
}

// Grains raised all over a shape: high, and how close together.
function bumpy(g, high, close) {
  const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = high * max(0, noise(x * close, y * close, z * close) - 0.45);
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

// --------------------------------------------------------------- mosquito

// Its wing: clear, with brown veins and a fringe along its back edge.
const wingPicture = () =>
  picture('mosquito-wing', 512, 160, (ctx, w, h) => {
    const edge = [[0.0, 0.42], [0.12, 0.24], [0.4, 0.14], [0.75, 0.12], [0.93, 0.22], [0.99, 0.45], [0.9, 0.72], [0.65, 0.88], [0.35, 0.86], [0.12, 0.66], [0, 0.52]];
    const path = () => {
      ctx.beginPath();
      edge.forEach(([x, y], i) => {
        const [nx, ny] = edge[(i + 1) % edge.length];
        const mid = [((x + nx) / 2) * w, ((y + ny) / 2) * h];
        if (i) ctx.quadraticCurveTo(x * w, y * h, ...mid);
        else ctx.moveTo(...mid);
      });
      ctx.closePath();
    };
    path();
    ctx.fillStyle = 'rgba(196,188,172,0.2)';
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.strokeStyle = 'rgba(58,42,30,0.95)';
    const vein = (pts, thick) => {
      ctx.lineWidth = thick;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
      ctx.stroke();
    };
    for (const [pts, thick] of [[[[0, 0.45], [0.2, 0.32], [0.6, 0.22], [0.86, 0.2]], 4], [[[0, 0.46], [0.3, 0.38], [0.7, 0.36], [0.98, 0.4]], 3], [[[0.3, 0.38], [0.6, 0.5], [0.96, 0.55]], 3], [[[0.62, 0.36], [0.8, 0.3], [0.97, 0.3]], 2.4], [[[0, 0.48], [0.25, 0.55], [0.6, 0.66], [0.86, 0.76]], 3], [[[0.25, 0.55], [0.45, 0.72], [0.6, 0.88]], 2.4], [[[0, 0.5], [0.2, 0.68], [0.36, 0.86]], 2.4], [[[0.6, 0.5], [0.8, 0.62], [0.92, 0.7]], 2.2]]) vein(pts, thick);
    ctx.restore();
    // (Scales along every edge.)
    path();
    ctx.lineWidth = 5;
    ctx.stroke();
    const r = rand(5);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 260; i++) {
      const x = 0.1 + 0.85 * (i / 260);
      const y = x < 0.65 ? 0.62 + 0.26 * sin(clamp((x - 0.08) / 0.57) * 1.6) : 0.88 - 0.42 * ((x - 0.65) / 0.34) ** 2;
      ctx.beginPath();
      ctx.moveTo(x * w, (y - 0.02) * h);
      ctx.lineTo((x + 0.012 + 0.01 * r()) * w, (y + 0.09 + 0.05 * r()) * h);
      ctx.stroke();
    }
  });

class Mosquito extends Creature {
  constructor(kind, size) {
    super(kind, size);
    const { body } = this;
    const m = stuff('#ffffff', 'horn', { roughness: 0.6, clearcoat: 0.15 });
    const G = (name, make) => geo(`mosquito|${name}`, make);
    const bands = (u, n, thin = 0.72) => ss(thin, thin + 0.06, ((u * n) % 1 + 1) % 1);
    this.pivot = new THREE.Group();
    this.pivot.position.y = 0.62;
    this.pivot.rotation.order = 'YXZ';
    body.add(this.pivot);
    const p = this.pivot;
    // A humped back in scales, a small head bent under it, all eyes, and a long
    // thin tail end banded black and white.
    p.add(worn(pelt('mosquito-back', 'tiger', () => ({ cell: 0.013, parts: [new Blob([0, 0.02, 0.05], [0.085, 0.1, 0.115], { k: 0.03, hair: [0, 0.4, -1] }), new Blob([0, -0.03, 0.02], [0.065, 0.08, 0.08], { k: 0.03, hair: [0, 0, -1] })] }), {
      palette: ['#2a211d', '#e8e2d8', '#5a4638', '#15100e'], dither: 0.5, fur: { cell: 0.004, stretch: 4 }, long: () => 0.009, droop: 0.1, swirl: 0.6,
      colour: (v, set) => (set(2, 0.35 * v.noise(20)), set(1, ss(0.012, 0.006, abs(abs(v.x) - 0.035)) * ss(0.02, 0.07, v.y) + 0.8 * ss(0.7, 0.8, v.noise(17)) * ss(0.02, -0.02, v.y))),
    }), 0.3 * size));
    this.head = new THREE.Group();
    this.head.position.set(0, -0.01, 0.17);
    p.add(this.head);
    put(this.head, G('eyes', () => tintedBy(solid.join([-1, 1].map((s) => solid.ball([s * 0.026, 0.0, 0.012], [0.03, 0.037, 0.033]))), (x, y, z) => toward('#2f1411', '#0b1f1c', noise(x * 40, y * 40, z * 40)))), stuff('#ffffff', 'plastic', { roughness: 0.18, clearcoat: 0.6 }));
    put(this.head, G('snout', () => {
      const parts = [
        [tube((t) => [0, -0.022 - 0.2 * t, 0.034 + 0.13 * t], 0.0062, 0.0036, 20, 8), null, rgb('#241a16')],
        [new THREE.SphereGeometry(0.0055, 10, 8), at(0, -0.223, 0.165), rgb('#54382a')],
        [new THREE.SphereGeometry(0.021, 14, 10), at(0, 0.004, 0.004), rgb('#1c1512')],
      ];
      for (const s of [-1, 1]) {
        parts.push([tube((t) => [s * (0.012 + 0.012 * t), -0.018 - 0.07 * t, 0.036 + 0.065 * t], 0.0048, 0.0056, 10, 7), null, rgb('#3a2c25')]);
        // Its feelers, plumed.
        const way = (t) => [s * (0.014 + 0.085 * t), 0.018 + 0.055 * t - 0.035 * t * t, 0.034 + 0.15 * t];
        parts.push([tube(way, 0.0032, 0.0014, 16, 6), null, rgb('#2a201b')]);
        for (let i = 2; i < 13; i++) for (let k = 0; k < 6; k++) {
          const q = way(i / 13);
          const a = (k / 6) * TAU + i;
          const l = 0.03 * sin((i / 13) * PI) + 0.008;
          parts.push([tube((t) => [q[0] + cos(a) * l * t * 0.8, q[1] + sin(a) * l * t, q[2] + l * 0.6 * t], 0.0009, 0.0005, 2, 3), null, rgb('#6a5646')]);
        }
      }
      return joined(parts);
    }), m);
    this.tail = new THREE.Group();
    this.tail.position.set(0, -0.01, -0.03);
    p.add(this.tail);
    put(this.tail, G('tail', () => sheet(24, 70, (u, v) => {
      const a = u * TAU;
      const z = v * 0.42;
      const seg = (v * 7.5) % 1;
      const r = (0.036 + 0.02 * sin(clamp(v * 1.05) * PI)) * Math.sqrt(max(0, 1 - ss(0.9, 1, v) ** 2)) * (1 - 0.07 * ss(0.86, 1, seg)) + 0.0005;
      return [sin(a) * r * 1.1, cos(a) * r - 0.09 * v * v, -z];
    }, { round: true, tint: (u, v) => {
      const seg = (v * 7.5) % 1;
      const g = toward('#241c19', '#e6dfd2', ss(0.16, 0.08, seg) * ss(-0.75, 0.1, cos(u * TAU)));
      g.lerp(c1.set('#8b7864'), 0.7 * ss(0.0, -0.8, cos(u * TAU)));
      return [g.r, g.g, g.b];
    } })), m);
    // Six long legs, banded, the last pair curling up behind.
    const leg = (key, a, b, c2) => G(key, () => {
      const parts = [];
      const pts = [[0, 0, 0], a, b, c2];
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => V(...q)), false, 'centripetal', 0.4);
      const g = tube((t) => curve.getPoint(t).toArray(), 0.0098, 0.0028, 44, 8);
      const n = g.attributes.position.count;
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const row = 9;
      for (let i = 0; i < n; i++) {
        const t = min(1, Math.floor(i / row) / 44);
        const w = toward('#231a16', '#e9e3d8', t > 0.42 ? bands(t, 9, 0.6) : 0.25 * bands(t, 4));
        g.attributes.color.setXYZ(i, w.r, w.g, w.b);
      }
      parts.push([g]);
      return g;
    });
    const D = { front: [[0.13, 0.1, 0.12], [0.24, -0.16, 0.24], [0.3, -0.36, 0.27]], mid: [[0.18, 0.13, 0.0], [0.34, -0.15, -0.02], [0.42, -0.38, -0.05]], back: [[0.13, 0.11, -0.16], [0.27, -0.13, -0.4], [0.34, 0.1, -0.66]] };
    this.limbs = [-1, 1].flatMap((s) => [['front', 0.08], ['mid', 0.04], ['back', -0.005]].map(([k, z]) => {
      const g = new THREE.Group();
      g.position.set(s * 0.045, -0.055, z);
      p.add(g);
      put(g, leg(`${k}${s}`, ...D[k].map(([x, y, zz]) => [s * x, y, zz])), m);
      g.userData = { s, k };
      return g;
    }));
    // Its wings, long and narrow.
    this.wings = [-1, 1].map((s) => {
      const w = new THREE.Group();
      w.position.set(s * 0.045, 0.085, 0.035);
      w.rotation.order = 'YXZ';
      p.add(w);
      const pic = wingPicture();
      const plate = new THREE.Mesh(
        G('wing', () => {
          const g = new THREE.PlaneGeometry(0.62, 0.19, 8, 2);
          g.translate(0.31, 0, 0);
          g.rotateX(-PI / 2);
          return g;
        }),
        geoStuff('mosquito-wing', () => new THREE.MeshPhysicalMaterial({ map: pic, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.25, iridescence: 0.6, iridescenceIOR: 1.3, metalness: 0 })),
      );
      plate.scale.x = s;
      plate.userData.noShadow = true;
      w.add(plate);
      w.userData.s = s;
      return w;
    });
    this.mouth = [0, 0.42, 0.34];
    this.stands(0.95);
  }

  move(dt, state) {
    this.poise(dt, state, 0.1);
    const t = this.time;
    const p = this.pivot;
    // Hanging in the air, tail end down; nose down and level as it darts.
    const dart = min(1, max(0, this.v.z) / 4);
    this.lean = (this.lean ?? 0) + (dart - (this.lean ?? 0)) * min(1, dt * 7);
    p.position.y = 0.62 + 0.03 * sin(t * 3.1) + 0.012 * sin(t * 7.3);
    p.rotation.set(-0.22 + 0.42 * this.lean, 0.05 * sin(t * 2.2), clamp(-this.v.turn * 0.12, -0.4, 0.4) + 0.05 * sin(t * 2.7));
    this.tail.rotation.x = -0.16 + 0.1 * this.lean + 0.04 * sin(t * 4);
    this.head.rotation.x = 0.1 + 0.3 * this.cross;
    for (const w of this.wings) {
      const beat = sin(t * 95) * 0.62;
      w.rotation.set(0.12 * cos(t * 95), w.userData.s * 0.42, w.userData.s * (0.28 + beat));
    }
    for (const g of this.limbs) {
      const { s, k } = g.userData;
      const a = k === 'front' ? 0 : k === 'mid' ? 1.4 : 2.6;
      g.rotation.set(0.35 * this.lean + 0.05 * sin(t * 3 + a + s), 0.04 * sin(t * 2.1 + a), s * (0.06 * sin(t * 2.6 + a) - 0.1 * this.lean));
    }
  }
}

// ------------------------------------------------------------------ eagle

class Eagle extends Creature {
  constructor(kind, size) {
    super(kind, size);
    const m = eagle();
    this.bird = m;
    this.body.add(m.group);
    Object.assign(m, { time: 0, headRest: 0, id: 1, vy: 0, turn: 0 });
    // Its claws, curved and black, at the end of every toe.
    m.legs.userData.legs?.forEach((leg, i) => {
      const { x, high, r, toe, z } = m.bird.legs;
      const s = i ? 1 : -1;
      const one = ([a, l]) => tube((t) => [s * x + sin(a) * (l + 0.03 * sin(t * 1.5)), r * 0.75 + 0.012 * sin(t * PI) - 0.024 * t * t, z + cos(a) * (l + 0.03 * sin(t * 1.5))], r * 0.62, r * 0.08, 8, 7);
      const g = put(leg, geo(`eagle-claws${s}`, () => solid.join([[-0.5, toe], [0, toe], [0.5, toe], [PI, toe * 0.45]].map(one))), stuff('#15110f', 'horn', { painted: false }));
      g.position.y = -high;
    });
    this.lastY = null;
    this.mouth = [0, 0.45, 0.55];
    this.stands(0.7);
  }

  move(dt, state, air) {
    this.poise(dt, state, 0.08);
    const m = this.bird;
    const y = this.group.position.y;
    if (this.lastY !== null && dt > 0) m.vy += ((y - this.lastY) / dt - m.vy) * min(1, dt * 8);
    this.lastY = y;
    m.time = this.time;
    m.turn = clamp(this.v.turn, -2, 2);
    // Round and round on still wings; beating them to come at someone, or to
    // hang there before it lets fly.
    m.bird.glide = this.cross > 0.4 || state === 'hurl' ? null : 'soar';
    flight(m, dt, 'fly', true, 2 + air);
    for (const w of m.wings) w.visible = true;
    for (const f of m.folded) f.visible = false;
    // Its feet up under its tail, or out in front of it, claws first.
    const out = max(this.cross, state === 'hurl' ? 1 : 0);
    m.legs.visible = true;
    m.legs.position.set(0, 0.06 + 0.02 * out, -0.1 + 0.16 * out);
    m.legs.rotation.x = 1.25 - 2.1 * out;
    m.pivot.rotation.x -= 0.5 * out * (state === 'hurl' ? 1.1 : 0.5);
    m.head.rotation.x += 0.35 * out;
  }
}

const own = new Map();
function geoStuff(key, make) {
  if (!own.has(key)) own.set(key, make());
  return own.get(key);
}

// ------------------------------------------------------------------- all

const MADE = {
  blob: (id) => new Crab('blob', id % 3 ? 'sand' : 'red', 1.05),
  snapper: () => new Crab('snapper', 'red', 1.05),
  king: () => new Crab('king', 'king', 2.7, { crown: true }),
  spider: () => new Tarantula('spider', 1.15),
  stinger: () => new Scorpion('stinger', 1.55),
  mosquito: () => new Mosquito('mosquito', 1.15),
  hawk: () => new Eagle('hawk', 1),
};

// A monster of that kind as the creature itself; null for one that is not here.
export const realCreature = (kind, id = 1) => MADE[kind]?.(id) ?? null;
