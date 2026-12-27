// How someone's body goes about working snow (js/snow/play.js): down on
// their knees or bent over to it, no further than their arms need; a scoop
// taken up with both hands and pressed on with one after the other; the
// shovel driven in, lifted, swung and turned over... For avatar.js, which
// has the joints; hands.js draws what is in their hands.
//
// All of it goes by where things are from their feet: x to the side of the
// second arm (index 1), y up, z the way they face.
import * as THREE from '../../../../vendor/three.module.js';
import { MOLDS } from '../../../shared/snow/molds.js';
import { SHOVEL } from './tools.js';

const { PI, abs, acos, atan2, cbrt, cos, exp, hypot, max, min, sin } = Math;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ease = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const minus = (a, b) => a.map((v, i) => v - b[i]);
const unit = (v) => {
  const l = hypot(...v) || 1;
  return v.map((e) => e / l);
};
const UP = [0, 1, 0];
const FLIPPED = new THREE.Quaternion(1, 0, 0, 0);
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();

// The wrist of a hand whose palm is on something is this much short of it,
// for a hand of size 1.
const PALM = 0.056;

// a: the avatar; job: what they are at (js/snow/play.js work, from their
// feet), or null once they are done. had: how their body would be without:
// { bob, lean, twist, nod, tilt, legs, arms: [[fwd, twist, raise, bend] × 2] }.
// Gives the same, bent to it; or null.
export function snowPose(a, job, dt, had, moving) {
  const B = a.build;
  const S = B.hip / 0.71;
  const st = (a.snowBody ??= { hip: B.hip, lean: 0.05, kneel: 0, on: 0, hands: null, nod: 0 });
  st.on = clamp(st.on + (job ? dt / 0.16 : -dt / 0.2), 0, 1);
  if (job) st.job = job;
  if (!st.on) {
    st.hands = null;
    a.gear = null;
    return null;
  }
  job = st.job;
  const size = a.size;
  const at = job.at ? job.at.map((v) => v / size) : [0, 0.8, 0.5];
  const o = { a, B, S, st, job, at, n: job.n ?? UP, gear: [], reach: at, size };
  // Where a place on the torso is (from the hips), from the feet.
  o.chest = (x, y, z) => {
    const [c, s] = [cos(st.lean), sin(st.lean)];
    return [x * S, st.hip + (y * c - z * s) * S, (y * s + z * c) * S];
  };
  o.shoulder = (i) => {
    const [y, x] = B.shoulder;
    return [i ? x : -x, st.hip + y * cos(st.lean), y * sin(st.lean)];
  };
  o.from = job.from ? [job.from[0] / size, (job.from[1] ?? 0.05) / size, job.from[2] / size] : [0.05, 0.05, 0.42];
  const now = (PARTS[job.part] ?? PARTS.held)(o);
  // The body, no lower and no further bent than the work wants.
  const legless = moving && (job.part === 'push' || job.part === 'carry' || job.part === 'held');
  bend(o, now, dt, legless);
  // The hands, quickly but not at once, from one thing to the next.
  const rest = [[-0.2 * S, B.hip * 0.86, 0.05], [0.2 * S, B.hip * 0.86, 0.05]];
  st.hands ??= rest;
  const k = 1 - exp(-dt * (now.quick ?? 26));
  const off = [[0, 0, 0], [0, 0, 0]];
  const arms = [0, 1].map((i) => {
    const palm = now.palms[i];
    if (!palm) return had.arms[i];
    const from = o.shoulder(i);
    const wrist = plus(palm, unit(minus(palm, from)), -PALM * B.hand);
    st.hands[i] = lerp(st.hands[i], wrist, k);
    // (No further than the arm is long: what is in the hand stays there.)
    const way = minus(st.hands[i], from);
    const far = hypot(...way);
    const most = (B.arm[0] + B.arm[1]) * 0.985;
    if (far > most) st.hands[i] = plus(from, way, most / far);
    off[i] = minus(st.hands[i], wrist);
    // On the torso, turned back by how it leans and turns.
    tmpV.set(st.hands[i][0], st.hands[i][1] - st.hip, st.hands[i][2]).applyEuler(E.set(-st.lean, 0, 0)).applyEuler(E.set(0, -(now.twist ?? 0), 0));
    if (!i) tmpV.x = -tmpV.x;
    return a.reachTo(tmpV.toArray());
  });
  a.gear = now.gear ?? o.gear;
  for (const g of a.gear) if (g.hand !== undefined) g.p = g.hand === 2 ? plus(plus(g.p, off[0], 0.5), off[1], 0.5) : plus(g.p, off[g.hand]);
  // What they look at.
  const head = st.hip + 0.6 * S * cos(st.lean);
  const nod = clamp(atan2(head - (now.look ?? at)[1], max(0.2, (now.look ?? at)[2] - 0.6 * S * sin(st.lean))) - st.lean, -0.55, 0.5);
  st.nod += (nod - st.nod) * (1 - exp(-dt * 9));
  const w = ease(st.on);
  const mix = (x, y) => x + (y - x) * w;
  const legs = legless ? had.legs.map((l, i) => [l[0] - st.fold * 0.55, l[1], l[2] + st.fold * 1.1, l[3]]) : [squat(B, st, -1), squat(B, st, 1)];
  return {
    bob: mix(had.bob, st.hip - B.hip + (legless ? had.bob * 0.6 : 0)),
    lean: mix(had.lean, st.lean),
    twist: mix(had.twist, now.twist ?? 0),
    nod: mix(had.nod, st.nod),
    tilt: mix(had.tilt, now.tilt ?? 0),
    legs: legs.map((l, i) => l.map((v, j) => mix(had.legs[i][j], v))),
    arms: arms.map((arm, i) => arm.map((v, j) => mix(had.arms[i][j], v))),
  };
}
const E = new THREE.Euler();

// Down to it: on both knees for what is low, else knees bent and bent over,
// by the least that brings the arms there.
function bend(o, now, dt, legless) {
  const { B, S, st } = o;
  const W = now.reach ?? o.at;
  const low = W[1] < (st.low ? 0.52 : 0.42) * S;
  st.low = low;
  const kneel = low && !now.squat && !legless;
  const thigh = B.hip - B.knee;
  let hip = B.hip;
  if (kneel) hip = thigh + 0.045 * S;
  else if (low) hip = legless ? B.hip * 0.72 : 0.39 * S;
  else hip -= B.hip * 0.24 * ease((0.98 * S - W[1]) / (0.5 * S));
  const arm = (B.arm[0] + B.arm[1]) * 0.95 + PALM * B.hand;
  const [y0, x0] = B.shoulder;
  let lean = now.lean ?? 0.05;
  // (Up high, one only stretches: to bend over would bring them no nearer.)
  let near = Infinity;
  for (let l = lean; l < (legless ? 0.95 : 1.15); l += 0.04) {
    const d = hypot(max(0, abs(W[0]) - x0), W[1] - hip - y0 * cos(l), W[2] - y0 * sin(l));
    if (d < near - 1e-3) [near, lean] = [d, l];
    if (d < arm) break;
  }
  if (near > arm && W[1] > hip + y0) hip += min(0.07 * S, near - arm);
  const k = 1 - exp(-dt * (now.squat ? 15 : 10));
  st.hip += (hip - st.hip) * k;
  st.lean += (lean - st.lean) * k;
  st.kneel += ((kneel ? 1 : 0) - st.kneel) * k;
  st.fold = max(0, (B.hip - st.hip) / B.hip) * 2.2;
}

// A leg bent for the hips to be as low as they are: [forward (-) or back,
// out, the knee's bend, the shin turned in].
function squat(B, st, side) {
  const [p, q] = [B.hip - B.knee, B.knee];
  const d = clamp(st.hip, abs(p - q) + 0.05, p + q - 1e-3);
  const knee = PI - acos(clamp((p * p + q * q - d * d) / (2 * p * q), -1, 1));
  const fwd = acos(clamp((p * p + d * d - q * q) / (2 * p * d), -1, 1));
  const w = st.kneel;
  return [-fwd * (1 - w) + 0.06 * w, side * (0.05 + 0.1 * min(1, fwd)), knee * (1 - w) + 1.62 * w, 0];
}

// ---------------------------------------------------------------- the parts

// Which way a hand comes at a place: out from it, towards the shoulder.
const towards = (o, i, p) => unit(minus(o.shoulder(i), p));
const hold = (o) => o.chest(0, 0.2, 0.26);
// A handful, in the first hand (0), the second (1) or both (2).
const lump = (o, hand, p, r, seed = 1, wide = 1) => o.gear.push({ key: 'lump', hand, p, r, seed, wide });

const PARTS = {
  // Both hands into the snow by the feet, and up with as much as they hold.
  scoop(o) {
    const { job } = o;
    const h = hold(o);
    const g = plus(o.from, UP, 0.015);
    const down = job.k < 0.42 ? ease(job.k / 0.42) : 1 - ease((job.k - 0.42) / 0.58);
    const p = lerp(h, g, down);
    if (job.k > 0.42) lump(o, 2, plus(p, UP, 0.03), 0.055 + (job.r ?? 0.15) * 0.42, 3, 1.25);
    return { palms: [plus(p, [-0.075, 0, 0]), plus(p, [0.075, 0, 0])], reach: job.k < 0.62 ? g : o.at, squat: o.at[1] > 0.55 * o.S, look: g, twist: 0.75 * down * clamp(atan2(g[0], max(0.1, g[2])), -1.1, 1.1) };
  },
  // The next handful pressed on, the rest kept in the other hand.
  press(o) {
    const { job, at, n } = o;
    const i = job.hand > 0 ? 1 : 0;
    const s = i ? 1 : -1;
    const h = hold(o);
    const on = job.k < 0.5 ? ease(job.k / 0.5) : 1 - ease((job.k - 0.5) / 0.5);
    const palm = lerp(plus(h, [s * 0.06, 0.02, 0]), plus(at, n, 0.02 + 0.03 * (1 - on)), on);
    const r = job.r ?? 0.15;
    if (job.k < 0.5) lump(o, i, plus(palm, towards(o, i, palm), -0.03), r * 0.62, 5);
    if (job.load > 1) lump(o, 1 - i, plus(h, [-s * 0.03, 0.02, 0]), (0.04 + r * 0.4) * cbrt((job.load - 1) / 3), 3, 1.2);
    const palms = [];
    palms[i] = palm;
    palms[1 - i] = plus(h, [-s * 0.05, -0.03, 0]);
    return { palms, twist: -s * 0.16 * on, reach: at };
  },
  smooth(o) {
    const { job, at, n } = o;
    const [u, v] = across(n);
    const a = job.k * 2 * PI;
    const palm = plus(plus(plus(at, n, 0.018), u, cos(a) * 0.05), v, sin(a) * 0.05);
    return { palms: [o.chest(-0.17, 0.02, 0.2), palm], reach: at, twist: -0.12 + 0.03 * sin(a) };
  },
  pat(o) {
    const { job, at, n } = o;
    const up = 0.13 * abs(cos(PI * job.k)) ** 1.3;
    const grip = plus(at, n, 0.055 + up);
    o.gear.push({ key: 'tool', hand: 1, tool: 'board', p: grip, y: n, z: abs(n[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0] });
    return { palms: [o.chest(-0.15, 0.06, 0.22), plus(grip, n, 0.012)], reach: at, twist: -0.12 };
  },
  carve(o) {
    const { job, at, n } = o;
    const out = unit(plus(plus(plus(n, towards(o, 1, at), 0.85), UP, 0.2), [0.18, 0, 0]));
    const grip = plus(at, out, 0.2 + (job.near === false ? 0.08 : 0));
    o.gear.push({ key: 'tool', hand: 1, tool: 'knife', p: grip, y: out.map((v) => -v), z: n });
    return { palms: [o.chest(-0.15, 0.03, 0.22), plus(grip, out, 0.012)], reach: at, twist: -0.14, quick: 34 };
  },
  // With a stick, in the snow on the ground.
  draw(o) {
    const { job, at } = o;
    // (By about the end of it: held high for what is near, low for what is
    // further off.)
    const long = 1.02 / o.size;
    const tip = plus(at, UP, job.near === false ? 0.14 : -0.03);
    const side = 0.16 - tip[0] * 0.5;
    const ahead = clamp(tip[2] - 0.5, 0.26, 0.66);
    const flat = min(0.94 * long, hypot(tip[2] - ahead, side));
    const out = unit([side, Math.sqrt(long * long - flat * flat), ahead - tip[2]]);
    const grip = plus(tip, out, long);
    o.gear.push({ key: 'tool', hand: 1, tool: 'stick', p: plus(tip, out, 0.3 / o.size), y: out, size: 1.5 });
    return { palms: [null, plus(grip, out, 0.012)], reach: grip, twist: -0.1, look: at, quick: 30 };
  },
  // Driven in, and what comes out thrown aside.
  dig(o) {
    const { job, at, n } = o;
    const k = job.k;
    const back = unit(plus(plus(n, towards(o, 1, at), 1.1), UP, 0.3));
    const inn = k < 0.46 ? ease(k / 0.46) : 1;
    const fling = k > 0.46 ? ease((k - 0.46) / 0.3) * (1 - ease((k - 0.8) / 0.2)) : 0;
    const tip0 = plus(plus(at, back, 0.17 * (1 - inn)), n, -0.05 * inn);
    const tip = lerp(k > 0.8 ? plus(at, back, 0.17) : tip0, [0.34, at[1] + 0.24, max(0.2, at[2] - 0.22)], fling);
    const y = unit(lerp(back.map((v) => -v), unit([0.5, 0.25, 0.6]), fling * 0.85));
    const grip = plus(tip, y, -0.29);
    o.gear.push({ key: 'tool', hand: 1, tool: 'trowel', p: grip, y, z: fling > 0.5 ? unit([0.6, 0.6, 0]) : UP });
    if (k > 0.46 && k < 0.7) lump(o, 1, plus(plus(tip, y, -0.09), UP, 0.022), 0.03 + (job.r ?? 0.2) * 0.13, 5, 1.2);
    return { palms: [o.chest(-0.16, 0.04, 0.22), grip], reach: plus(at, back, 0.2), twist: -0.16 + 0.35 * fling, look: at, quick: 34 };
  },
  shovel(o) {
    const { S, at, from, job } = o;
    const k = job.k;
    // The edge of the blade, and which way its shaft goes from there.
    const F = [
      [0, [0.24, 0.3 * S, 0.56], unit([-0.35, 0.8, -0.46])],
      [0.24, [from[0], from[1] - 0.05, from[2] + 0.04], unit([-0.24, 0.8, -0.55])],
      [0.5, [0.14, 0.6 * S, 0.94], unit([-0.12, 0.3, -0.95])],
    ];
    const hands = [0, 0.94 * S, 0.1];
    const over = plus(plus(at, UP, 0.24), [0, 0, -0.07]);
    F.push([0.68, over, unit(minus(hands, over))]);
    F.push([0.84, plus(over, UP, -0.08), unit(minus(hands, over))]);
    F.push([1, F[0][1], F[0][2]]);
    let i = 0;
    while (i < F.length - 2 && k > F[i + 1][0]) i++;
    const t = ease((k - F[i][0]) / (F[i + 1][0] - F[i][0]));
    const tip = lerp(F[i][1], F[i + 1][1], t);
    const y = unit(lerp(F[i][2], F[i + 1][2], t));
    const roll = k < 0.68 ? 0 : k < 0.84 ? ease((k - 0.68) / 0.16) : 1 - ease((k - 0.84) / 0.16);
    // (Its dished side is up, till it is turned over.)
    const up = unit(plus(UP, y, -y[1]));
    const side = cross(y, up);
    const z = unit(plus(up.map((v) => v * cos(roll * 2.3)), side, sin(roll * 2.3)));
    o.gear.push({ key: 'tool', tool: 'shovel', p: tip, y, z });
    if (k > 0.25 && k < 0.8) {
      const off = k > 0.7 ? ease((k - 0.7) / 0.1) : 0;
      o.gear.push({ key: 'lump', p: plus(plus(plus(tip, y, 0.17 - 0.1 * off), z, 0.05), UP, -0.16 * off), r: (0.085 + (job.r ?? 0.14) * 0.16) * (1 - 0.4 * off), seed: 4, wide: 1.35, y: z });
    }
    const lower = plus(tip, y, 0.44 * S);
    const upper = plus(tip, y, SHOVEL * 0.93);
    return { palms: [upper, lower], reach: lower, twist: (k < 0.5 ? ease(k / 0.24) * (1 - ease((k - 0.3) / 0.2)) : 0) * 0.55 * clamp(atan2(from[0], max(0.1, from[2])), -1.1, 1.1) - 0.04, look: k < 0.5 ? from : at, quick: 40 };
  },
  dye(o) {
    const { at, n } = o;
    const out = unit(plus(n, towards(o, 1, at), 1.3));
    const grip = plus(plus(at, out, 0.36), UP, 0.02);
    o.gear.push({ key: 'tool', hand: 1, tool: 'bottle', more: o.job.dye ?? 1, p: grip, y: UP, forward: unit(minus(at, grip)) });
    return { palms: [o.chest(-0.15, 0.04, 0.22), plus(grip, UP, -0.02)], reach: grip, twist: -0.1, look: at };
  },
  // A mould held ready, its open side up.
  hold: (o) => moulding(o, o.job.spot, 0),
  fill: (o) => moulding(o, o.job.spot, o.job.k),
  turn: (o) => moulding(o, o.job.spot, o.job.k),
  lift: (o) => moulding(o, o.job.spot, o.job.k),
  // A brick of an igloo, to its place.
  lay(o) {
    const { job, size } = o;
    const { spot } = job;
    const h = plus(hold(o), [0, -0.05, 0.05]);
    const u = ease((job.k - 0.12) / 0.5);
    const m = MOLDS[spot.which];
    const p = lerp(h, spot.p.map((v) => v / size), u);
    const q = new THREE.Quaternion().slerp(tmpQ.set(...spot.q), u);
    const scale = (spot.size / size) * ease(job.k / 0.12);
    if (job.k < 0.62) o.gear.push({ key: 'cast', hand: 2, which: spot.which, p, q, size: scale });
    const wide = min(0.3, 0.27 * scale);
    const mid = plus(p, tmpV.set(0, m.up * scale, 0).applyQuaternion(q).toArray());
    const x = tmpV.set(1, 0, 0).applyQuaternion(q).toArray();
    if (x[0] < 0) x.forEach((v, i) => (x[i] = -v));
    const off = job.k > 0.62 ? 0.03 : 0;
    return { palms: [plus(mid, x, -wide - off), plus(mid, x, wide + off)], reach: mid, look: mid };
  },
  // Something stuck on, by its own foot.
  stick(o) {
    const { at, job, n } = o;
    const palm = lerp(hold(o), plus(at, n, 0.075), ease(job.k));
    return { palms: [o.chest(-0.15, 0.04, 0.22), palm], reach: at, twist: -0.12 };
  },
  // A snowball squeezed round between the hands.
  squeeze(o) {
    const { job } = o;
    const r = (job.r ?? 0.1) / o.size;
    const c = plus(hold(o), [0, 0.02 + 0.008 * sin(job.k * 2 * PI), 0.02]);
    const give = 0.014 + 0.014 * max(0, cos(job.k * 2 * PI));
    o.gear.push({ key: 'ball', p: c, r: job.r ?? 0.1, seed: job.seed ?? 1, turn: job.t * 1.7 });
    return { palms: [plus(c, [-r - give, 0.01, 0]), plus(c, [r + give, -0.01, 0])], reach: [0, 0.9 * o.S, 0.3], look: c };
  },
  held(o) {
    const { held } = o.job;
    if (!held) return { palms: [null, null], reach: [0, 0.9 * o.S, 0.3], look: [0, 1.2 * o.S, 3] };
    const r = held.r / o.size;
    const c = o.chest(0.15, 0.14 + r * 0.4, 0.25 + r * 0.4);
    o.gear.push({ key: 'ball', p: c, r: held.r, seed: held.seed, q: held.q });
    return { palms: [null, plus(c, [0.01, -r * 0.92, -r * 0.2])], reach: [0, 0.9 * o.S, 0.3], look: [0, 1.2 * o.S, 3] };
  },
  carry(o) {
    const { held } = o.job;
    if (!held?.big) return PARTS.held(o);
    const r = held.r / o.size;
    const c = [0, 0.82 * o.S + r * 0.12, 0.1 * o.S + r];
    o.gear.push({ key: 'ball', p: c, r: held.r, seed: held.seed, q: held.q });
    const w = min(0.36, r * 0.8);
    return { palms: [plus(c, [-w, -r * 0.45, -r * 0.35]), plus(c, [w, -r * 0.45, -r * 0.35])], reach: [0, 0.95 * o.S, 0.25], lean: -0.1, look: [0, 1.1 * o.S, 3] };
  },
  // Between their arms and a place, there or from there.
  bring(o) {
    const { at, job } = o;
    const { held } = job;
    const r = held.r / o.size;
    const k = ease(job.k);
    const arms = held.big ? [0, 0.82 * o.S + r * 0.12, 0.1 * o.S + r] : o.chest(0.15, 0.14 + r * 0.4, 0.25 + r * 0.4);
    const c = plus(lerp(arms, at, k), UP, (0.05 + 0.3 * r) * sin(PI * k));
    o.gear.push({ key: 'ball', p: c, r: held.r, seed: held.seed, q: held.q });
    const w = min(0.36, r * 0.8);
    const reach = plus(c, [0, 0, -r * 0.5]);
    if (!held.big) return { palms: [null, plus(c, [0.01, r * (1.8 * k - 0.92), -r * 0.3])], reach, look: c };
    return { palms: [plus(c, [-w, -r * 0.35, -r * 0.4]), plus(c, [w, -r * 0.35, -r * 0.4])], reach, look: c, quick: 40 };
  },
  // Both hands on a ball, leaning into it.
  push(o) {
    const { ball } = o.job;
    const c = ball.p.map((v) => v / o.size);
    const r = ball.r / o.size;
    const e = min(0.75, 0.32 + r * 0.55);
    const p = [0, c[1] + r * sin(e), c[2] - r * cos(e)];
    const w = min(0.15, r * 0.6);
    return { palms: [plus(p, [-w, 0, 0.02]), plus(p, [w, 0, 0.02])], reach: p, lean: 0.22 + 0.3 * min(1, r * 1.3), look: c };
  },
  // The arm come over, just after a throw.
  throw(o) {
    const t = ease(o.job.k);
    const p = lerp([0.2, 1.36 * o.S, 0.02], [0.02, 0.92 * o.S, 0.42], t);
    return { palms: [o.chest(-0.24, 0.24, 0.2), p], reach: [0, 1 * o.S, 0.3], lean: 0.05 + 0.22 * t, twist: 0.25 - 0.6 * t, look: [0, 1.1 * o.S, 3], quick: 60 };
  },
};

// A mould filled, turned over on to its place and lifted off: t as in
// play.js cast.
function moulding(o, spot, t) {
  const { size } = o;
  const m = MOLDS[spot.which];
  const scale = spot.size / size;
  const h = o.chest(0, 0.02, 0.3);
  const ready = plus(h, UP, m.up * scale);
  const to = spot.p.map((v) => v / size);
  const q1 = tmpQ.set(...spot.q);
  const u = ease((t - 0.4) / 0.2);
  const up = t > 0.7 ? ease((t - 0.7) / 0.3) : 0;
  const n = tmpV.set(0, 1, 0).applyQuaternion(q1).toArray();
  const q = FLIPPED.clone().slerp(q1, u);
  const p = plus(plus(lerp(ready, to, u), UP, 0.16 * sin(PI * u)), n, (m.up * 2 * scale + 0.12) * up + 0.004);
  o.gear.push({ key: 'mold', which: spot.which, p, q, size: scale, full: t < 0.62 ? ease(t / 0.38) : 0, fade: 1 - ease((t - 0.86) / 0.14) });
  const mid = plus(p, tmpV.set(0, m.up * scale, 0).applyQuaternion(q).toArray());
  const wide = min(0.24, 0.29 * scale) + 0.01;
  let palms = [plus(mid, [-wide, 0, -0.03]), plus(mid, [wide, 0, -0.03])];
  let reach = u > 0 ? lerp(h, mid, u) : h;
  let look = mid;
  if (t > 0.02 && t < 0.4) {
    // One hand holds it, the other fills it, twice.
    const g = plus(o.from, UP, 0.02);
    const w = 0.5 + 0.5 * cos((t / 0.38) * 4 * PI);
    const hand = lerp(g, plus(ready, [0, 0.07, 0]), w);
    palms = [plus(mid, [-wide, 0, 0]), hand];
    if (w > 0.25 && sin((t / 0.38) * 4 * PI) < 0) lump(o, 1, plus(hand, UP, 0.03), 0.062, 3, 1.2);
    reach = lerp(g, h, 0.4);
    look = w < 0.5 ? g : mid;
  }
  return { palms, reach, look, squat: o.at[1] > 0.55 * o.S };
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
// Two ways along what faces n.
function across(n) {
  const a = abs(n[1]) < 0.9 ? unit([n[2], 0, -n[0]]) : [1, 0, 0];
  return [a, cross(n, a)];
}
