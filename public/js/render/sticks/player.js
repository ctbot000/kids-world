// Whoever plays at the Catching Sticks machine (stage.js): someone's own look
// in flesh and cloth (render/avatar.js, real), standing in the ring with
// their hands out, looking up. Their hands go wherever they are sent, and the
// rest of them goes along: shoulders turn, hips shift and sink, feet step.
import * as THREE from '../../../vendor/three.module.js';
import { ANIM, Avatar } from '../avatar.js';
import { G, HUNG_Y } from './rods.js';
import { PLACES } from './plan.js';

const { clamp, lerp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const UP = V(0, 1, 0);

// Where a stick is held, in a hand of size 1 (render/avatar.js FIST): across
// the palm, under the knuckles.
const HELD = V(0, -0.064, -0.0285);
// How long a hand takes to get there, and how long it keeps what it caught.
const REACH = 0.13;
const KEEP = 1.05;
const TOSS = 0.2;

const t1 = V();
const t2 = V();
const t3 = V();
const t4 = V();
const q1 = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();

// Which way a hand is turned: its fingers along f, its palm towards n.
function handTurn(f, n, out) {
  const y = t1.copy(f).normalize().negate();
  const z = t2.copy(n).addScaledVector(y, -n.dot(y)).normalize().negate();
  return out.setFromRotationMatrix(m1.makeBasis(t3.crossVectors(y, z), y, z));
}

// q as far as e of the way to it from `from`.
const turnFrom = (from, q, e) => q.copy(q1.copy(from).slerp(q, e));

// Two bones from `from` to `to`, a and b long, bent towards `hint`: which way
// the first and the second go.
function bend(from, to, a, b, hint, first, second) {
  const n = t1.subVectors(to, from);
  const far = n.length();
  const d = clamp(far, Math.abs(a - b) + 1e-3, a + b - 1e-4);
  n.divideScalar(far || 1);
  const c = (a * a - b * b + d * d) / (2 * d);
  const rho = Math.sqrt(Math.max(0, a * a - c * c));
  t2.copy(hint).addScaledVector(n, -hint.dot(n)).normalize();
  first.copy(n).multiplyScalar(c).addScaledVector(t2, rho);
  second.copy(n).multiplyScalar(d).sub(first).divideScalar(b);
  first.divideScalar(a);
}

// Something that follows where it should be as if on a spring, and settles
// without swinging to and fro.
class Spring {
  constructor(x = 0) {
    this.x = x;
    this.v = 0;
  }

  to(target, dt, quick) {
    const k = Math.exp(-quick * dt);
    const d = this.x - target;
    const c = this.v + quick * d;
    this.x = target + (d + c * dt) * k;
    this.v = (this.v - quick * c * dt) * k;
    return this.x;
  }
}

export class Player {
  // at: where they stand (x, z); facing: which way (radians; 0 towards +z).
  constructor(look, { at = [0, 0.05], facing = Math.PI } = {}) {
    const { weapon: _, pet: __, ...rest } = look;
    this.avatar = new Avatar(rest, { real: true });
    const { avatar } = this;
    this.root = avatar.root;
    this.root.position.set(at[0], 0, at[1]);
    this.root.rotation.y = facing;
    const B = avatar.build;
    const s = avatar.size;
    this.B = B;
    this.size = s;
    this.arm = (B.arm[0] + B.arm[1]) * s;
    this.tall = (B.hip + B.shoulder[0]) * s;
    this.hand = B.hand * s;
    this.hipX = new Spring();
    this.hipZ = new Spring();
    this.sink = new Spring();
    this.yaw = new Spring();
    this.lean = new Spring();
    this.side = new Spring();
    this.twist = new Spring();
    this.nod = new Spring(-0.2);
    this.look = new Spring();
    avatar.head.rotation.order = 'YXZ';
    this.hands = [-1, 1].map((side, i) => {
      const { rest: still, piano } = avatar.hands[i].userData;
      still.removeFromParent();
      avatar.hands[i].add(piano.group);
      return { i, side, piano, mode: 'rest', at: 0, secs: 0.3, p: V(), q: new THREE.Quaternion(), from: V(), fromQ: new THREE.Quaternion(), curl: 0.3, fromCurl: 0.3, rod: null, grip: V(), gripQ: new THREE.Quaternion(), fresh: true };
    });
    // The feet: a joint at each ankle, which the model itself has none of.
    this.ankle = 0.055 * B.foot;
    this.feet = [-1, 1].map((side, i) => {
      const knee = avatar.knees[i];
      const g = new THREE.Group();
      const y = -(B.knee - this.ankle);
      g.position.y = y;
      for (const c of [...knee.children]) {
        if (c.isBone || c.isSkinnedMesh) continue;
        g.add(c);
        c.position.y -= y;
      }
      knee.add(g);
      return { side, joint: g, p: V(side * 0.11, 0, 0), yaw: side * 0.16, from: V(), to: V(), fromYaw: 0, toYaw: 0, at: -1, lift: 0 };
    });
    // A cape or a robe: which way each length of its cloth hangs.
    this.cloth = (avatar.outfit?.cloak?.joints ?? []).slice(1).map(() => new Spring());
    this.now = 0;
    this.pose = 'rest';
    this.eyeOn = V(0, 2, -0.6);
    this.quirk = Math.random() * 50;
  }

  // 'rest': arms hanging; 'ready': hands out; 'cheer': both up in the air.
  stand(pose) {
    if (pose === this.pose) return;
    this.pose = pose;
    for (const h of this.hands) if (['rest', 'ready', 'cheer'].includes(h.mode)) this.send(h, pose, pose === 'cheer' ? 0.28 : 0.55);
  }

  send(h, mode, secs) {
    Object.assign(h, { mode, at: this.now, secs, fromCurl: h.curl });
    h.from.copy(h.p);
    h.fromQ.copy(h.q);
  }

  // The hand to send to a place: the one on that side, or the other if it is
  // full; a full one lets go of what it has had longest.
  handFor(x, z) {
    const local = this.toRoot(t1.set(x, 0, z));
    const near = this.hands[local.x > 0 ? 1 : 0];
    const far = this.hands[local.x > 0 ? 0 : 1];
    const busy = (h) => h.mode === 'reach' || h.mode === 'hold';
    if (!busy(near)) return near;
    if (!busy(far)) return far;
    return near.at <= far.at ? near : far;
  }

  // Whether a place is near enough for a hand to get to.
  near({ x, z }) {
    return Math.hypot(x - this.root.position.x, z - this.root.position.z) < this.arm + 0.24;
  }

  toRoot(v) {
    return v.sub(this.root.position).applyAxisAngle(UP, -this.root.rotation.y);
  }

  // Catch this stick, falling or just about to. Returns when it is in hand.
  grab(rod, now) {
    const { x, z } = PLACES[rod.i];
    const h = this.handFor(x, z);
    if (h.rod) this.drop(h);
    this.now = now;
    this.send(h, 'reach', REACH);
    h.rod = rod;
    // Where they meet: where it will be by then, as high and as low as an
    // arm can reach.
    const high = Math.min(HUNG_Y - 0.06, this.tall + this.arm * 0.62);
    const low = 0.34;
    const y0 = rod.fallP.y;
    const when = (y) => rod.offAt + Math.sqrt((2 * Math.max(0, y0 - y)) / G);
    let at = now + REACH;
    let y = rod.heightAt(at);
    if (y > high) [y, at] = [high, Math.max(at, when(high))];
    else if (y < low) y = low;
    h.meet = { x, y: y + 0.02, z, at };
    h.secs = Math.max(REACH, Math.min(0.24, at - now));
    h.caught = false;
    return at;
  }

  // Close a hand on nothing there.
  snatch(i, y, now) {
    const { x, z } = PLACES[i];
    const h = this.handFor(x, z);
    if (h.rod) return;
    this.now = now;
    this.send(h, 'air', REACH);
    h.meet = { x, y: clamp(y, 0.5, this.tall + this.arm * 0.5), z, at: now + REACH };
  }

  // Push something at a point, with the hand nearer to it.
  press(p, now) {
    const h = this.hands.find((o) => !o.rod) ?? this.hands[0];
    this.now = now;
    this.send(h, 'press', 0.2);
    h.meet = { x: p.x, y: p.y, z: p.z, at: now + 0.2 };
  }

  // Let go of what a hand holds.
  drop(h) {
    const { rod } = h;
    h.rod = null;
    if (!rod) return;
    if (h.caught) rod.loose(t1.set(0, -0.4, 0), t2.set(0.6, 0, 0.9));
  }

  emptyHands() {
    for (const h of this.hands) {
      h.rod = null;
      this.send(h, this.pose, 0.4);
    }
  }

  // Where a hand should be now (the wrist), and turned how: into p and q.
  aim(h, mode, p, q) {
    const { B, avatar, now } = this;
    const { side } = h;
    const k = B.hip / 0.71;
    const breath = Math.sin(now * 1.5 + this.quirk) * 0.006 + Math.sin(now * 0.63 + h.i * 2) * 0.008;
    // On the torso, in its own measures.
    const on = (x, y, z, f, n) => {
      avatar.torso.localToWorld(p.set(side * x * k, y * k, z * k));
      handTurn(f.transformDirection(avatar.torso.matrixWorld), n.transformDirection(avatar.torso.matrixWorld), q);
    };
    if (mode === 'rest') {
      on(0.172, -0.055 + breath * 0.4, 0.045, t4.set(side * 0.06, -1, 0.16), V(-side, -0.05, -0.25));
      return 0.34;
    }
    if (mode === 'cheer') {
      const beat = Math.abs(Math.sin(now * 7));
      on(0.2, 0.7 + beat * 0.05, 0.1, t4.set(side * 0.1, 1, 0.1), V(-side * 0.5, 0, 1));
      return 0.95;
    }
    if (mode === 'ready') {
      // As in front of a ball: hands out at the chest, palms up and in, the
      // one nearer to what is about to fall a little ahead of the other.
      const on_ = this.hint?.side === side ? this.hint.k : 0;
      on(0.245 + 0.05 * on_, 0.212 + breath + 0.13 * on_, 0.335 + 0.02 * on_, t4.set(-side * 0.1, 0.3 + 0.25 * on_, 1), V(-side * 0.66, 0.85, 0.1));
      return 0.2;
    }
    if (mode === 'press') {
      const m = h.meet;
      const f = t4.set(m.x, 0, m.z).sub(this.root.position).setY(0).normalize();
      const n = V(0, -1, 0).addScaledVector(f, 0.1);
      handTurn(f.clone().addScaledVector(UP, -0.12), n, q);
      p.set(m.x, m.y, m.z).addScaledVector(f, -0.1 * this.hand);
      return 0.5;
    }
    if (mode === 'show') {
      // What was caught, held up in front.
      on(0.13, 0.27 + breath, 0.25, t4.set(-side * 0.75, 0.15, 0.65), V(-side * 0.55, 0, -0.8));
      return 1;
    }
    // At a stick: the fingers going round it, the thumb up, the palm half
    // turned to it from outside.
    const m = h.meet;
    avatar.torso.localToWorld(t4.set(side * B.shoulder[1], B.shoulder[0], 0));
    const f = V(m.x - t4.x, 0, m.z - t4.z).normalize();
    const out = V().crossVectors(f, UP).multiplyScalar(-side);
    // (The side away from the middle of them.)
    const go = f.clone().multiplyScalar(0.82).addScaledVector(out, 0.5).normalize();
    const palm = V().crossVectors(go, UP).multiplyScalar(side);
    // (Reaching up, the hand points up too, and down when it is low.)
    const up = clamp((m.y - t4.y) / this.arm, -0.8, 0.7) * 0.5;
    go.addScaledVector(UP, up);
    handTurn(go, palm, q);
    p.copy(HELD).multiplyScalar(this.hand).applyQuaternion(q).negate();
    p.x += m.x;
    p.y += m.y;
    p.z += m.z;
    return 1;
  }

  update(dt, now, rods = []) {
    const { avatar, B, size, hands } = this;
    this.now = now;
    avatar.update(dt, ANIM.idle, 0);
    // What is falling, or about to: the lowest first.
    let next = null;
    for (const r of rods) if (r.mode === 'fall' && !r.taken && (!next || r.offAt < next.offAt)) next = r;
    this.hint = null;
    let busy = null;
    for (const h of hands) if ((h.mode === 'reach' || h.mode === 'air') && (!busy || h.at > busy.at)) busy = h;
    if (next) {
      const l = this.toRoot(t1.set(PLACES[next.i].x, 0, PLACES[next.i].z));
      this.hint = { side: l.x > 0 ? 1 : -1, k: clamp((now - next.toldAt - 0.12) * 4, 0, 1) };
    }

    // ------------------------------------------------- where the body goes
    const ready = this.pose === 'ready';
    const sway = this.quirk + now;
    const scan = ready ? Math.sin(sway * 0.47) * 0.16 + Math.sin(sway * 0.21 + 1) * 0.12 : Math.sin(sway * 0.3) * 0.05;
    const want = { x: Math.sin(sway * 0.55) * 0.012, z: 0, sink: (ready ? 0.03 : 0) * size + Math.sin(sway * 1.5) * 0.002, yaw: scan * 0.35, lean: ready ? 0.09 : 0.015, side: 0, twist: scan * 0.3 };
    let quick = 7;
    let lunge = null;
    const towards = busy ?? hands.find((h) => h.mode === 'hold' && now - h.meet.at < 0.25) ?? hands.find((h) => h.mode === 'press');
    if (towards) {
      const m = towards.meet;
      const l = this.toRoot(t1.set(m.x, 0, m.z));
      const a = Math.atan2(l.x, l.z);
      const far = Math.hypot(l.x, l.z);
      const short = Math.max(0, this.tall - 0.3 * this.arm - m.y);
      want.yaw = a * 0.5;
      want.twist = a * 0.26;
      const shift = clamp(far - this.arm * 0.92, 0.02, 0.36);
      want.x = (l.x / far) * shift;
      want.z = (l.z / far) * shift;
      want.sink = clamp(short * 0.62, 0.02, 0.33 * B.hip * size);
      want.lean = 0.1 + clamp(short * 0.95, 0, 0.75) + (towards.mode === 'press' ? 0.06 : 0);
      want.side = -Math.sin(a - want.yaw - want.twist) * 0.16;
      const out = clamp(shift + short * 0.32, 0, 0.3) * size;
      if (towards.mode !== 'press' && out > 0.07) lunge = { side: l.x > 0 ? 1 : -1, x: (l.x / far) * out, z: (l.z / far) * out };
      quick = 17;
    } else if (next && this.hint.k > 0) {
      const l = this.toRoot(t1.set(PLACES[next.i].x, 0, PLACES[next.i].z));
      const a = Math.atan2(l.x, l.z);
      want.yaw = a * 0.3 * this.hint.k;
      want.twist = a * 0.16 * this.hint.k;
      want.x = (l.x / 0.66) * 0.05;
      quick = 9;
    }
    if (this.pose === 'cheer') {
      want.sink = 0;
      want.yaw = Math.sin(now * 3.4) * 0.12;
      want.lean = -0.05;
    }
    const px = this.hipX.to(want.x, dt, quick);
    const pz = this.hipZ.to(want.z, dt, quick);
    const sink = this.sink.to(want.sink, dt, quick);
    const yaw = this.yaw.to(want.yaw, dt, quick);
    const lean = this.lean.to(want.lean, dt, quick);
    const side = this.side.to(want.side, dt, quick);
    const twist = this.twist.to(want.twist, dt, quick);
    const hop = this.pose === 'cheer' ? Math.abs(Math.sin(now * 7)) * 0.045 : 0;
    const back = Math.sin(clamp(sink / (0.33 * B.hip * size), 0, 1) * 1.1) * 0.07 * size;
    const body = avatar.body;
    const floor = avatar.skateLift ?? 0;
    body.rotation.set(0, yaw, 0);
    body.position.set(px - Math.sin(yaw) * back, floor - sink + hop, pz - Math.cos(yaw) * back);
    avatar.torso.rotation.set(lean, twist, side);

    // ------------------------------------------------- feet
    const [ys, yc] = [Math.sin(yaw * 0.7), Math.cos(yaw * 0.7)];
    const wide = B.hipX * size * 1.28 + 0.012;
    for (const f of this.feet) {
      f.to.set(px + f.side * wide * yc, 0, pz - f.side * wide * ys + (ready ? f.side * 0.035 : 0));
      // The one on that side goes out after the hand, the lower the further.
      if (lunge && f.side === lunge.side) {
        f.to.x += lunge.x;
        f.to.z += lunge.z;
      }
      f.turn = yaw * 0.7 + f.side * 0.17;
      f.off = Math.hypot(f.to.x - f.p.x, f.to.z - f.p.z);
    }
    // One at a time, the one further from its place first.
    const step = this.feet[0].off > this.feet[1].off ? 0 : 1;
    for (const i of [step, 1 - step]) {
      const f = this.feet[i];
      if (f.at < 0 && (f.off > 0.075 || Math.abs(f.turn - f.yaw) > 0.42) && this.feet[1 - i].at < 0) {
        f.at = now;
        f.secs = lunge ? 0.14 : 0.19;
        f.from.copy(f.p);
        f.fromYaw = f.yaw;
      }
      f.lift = 0;
      if (f.at >= 0) {
        const t = Math.min(1, (now - f.at) / f.secs);
        f.p.lerpVectors(f.from, f.to, ease(t));
        f.yaw = lerp(f.fromYaw, f.turn, t);
        f.lift = Math.sin(t * Math.PI) * 0.045;
        if (t >= 1) f.at = -1;
      }
      const leg = avatar.legs[i];
      const knee = avatar.knees[i];
      // From the hip to the ankle, on the body.
      const from = V(f.side * B.hipX, B.hip, 0);
      const to = V(f.p.x, floor + f.lift + hop + this.ankle * size, f.p.z);
      to.sub(body.position).applyAxisAngle(UP, -yaw).divideScalar(size);
      const hint = V(Math.sin(f.yaw - yaw) * 0.6 + f.side * 0.06, 0, 1);
      const [u, w] = [V(), V()];
      bend(from, to, B.hip - B.knee, B.knee - this.ankle, hint, u, w);
      const y = u.clone().negate();
      const z = w.clone().addScaledVector(u, -w.dot(u));
      const bent = z.length();
      if (bent < 1e-4) z.copy(hint).addScaledVector(u, -hint.dot(u));
      else z.negate();
      z.normalize();
      leg.quaternion.setFromRotationMatrix(m1.makeBasis(t3.crossVectors(y, z), y, z));
      const fold = Math.atan2(bent, w.dot(u));
      knee.rotation.set(fold, 0, 0);
      // The sole flat on the floor, whatever the shin does; the heel first up
      // in a step.
      q1.copy(leg.quaternion).multiply(knee.quaternion).invert();
      f.joint.quaternion.copy(q1).multiply(q2.setFromEuler(new THREE.Euler(f.lift * 5, f.yaw - yaw, 0, 'YXZ')));
    }

    this.root.updateMatrixWorld(true);
    if (this.cloth.length) this.drape(dt);

    // ------------------------------------------------- hands
    for (const h of hands) this.moveHand(h);

    // ------------------------------------------------- eyes
    const eye = avatar.head.getWorldPosition(t4);
    eye.y += 0.12 * size;
    const see = V();
    const held = hands.find((h) => h.mode === 'hold' && h.caught);
    if (busy) see.copy(busy.rod ? busy.rod.p : t1.set(busy.meet.x, busy.meet.y, busy.meet.z));
    else if (next && this.hint.k > 0.3) see.copy(next.p);
    else if (held) see.copy(held.rod?.p ?? held.p);
    else if (this.pose === 'rest') see.copy(this.eyeOn);
    else {
      // Up along the sticks, from one to another.
      const a = Math.sin(sway * 0.47) * 1.0 + Math.sin(sway * 1.3) * 0.16;
      see.set(Math.sin(a) * 0.66, 2.06, -Math.cos(a) * 0.66);
    }
    avatar.torso.worldToLocal(see);
    avatar.torso.worldToLocal(eye);
    see.sub(eye);
    const turned = clamp(Math.atan2(see.x, Math.max(0.02, see.z)), -1.15, 1.15);
    const pitch = clamp(-Math.atan2(see.y, Math.hypot(see.x, see.z)), -0.72, 0.62);
    avatar.head.rotation.set(this.nod.to(pitch, dt, 13), this.look.to(turned, dt, 13), 0);
    this.root.updateMatrixWorld(true);
    return this;
  }

  // A cape or a robe, as cloth hangs: straight down from the shoulders, but
  // over the back and whichever leg is in its way, and along the floor where
  // it is too long. Worked out from its side, on the torso: each length of it
  // has an angle, 0 along the back and more the further out behind.
  drape(dt) {
    const { avatar, B, size } = this;
    const { torso } = avatar;
    const { joints, half } = avatar.outfit.cloak;
    const k = B.hip / 0.71;
    // What is in its way, as balls: [x, y, z, radius].
    const balls = [];
    const back = Math.max(...B.shirt.map((ring) => ring[3]));
    for (let y = -0.05 * k; y < B.shoulder[0] * 0.8; y += 0.08 * k) balls.push([0, y, 0, back]);
    const on = (o, y = 0, z = 0) => torso.worldToLocal(o.localToWorld(V(0, y, z)));
    const limb = (a, b, radii) => {
      for (let n = 0; n <= 6; n++) {
        const t = n / 6;
        const r = t < 0.5 ? lerp(radii[0], radii[1], t * 2) : lerp(radii[1], radii[2], t * 2 - 1);
        balls.push([lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t), r]);
      }
    };
    avatar.legs.forEach((leg, i) => {
      const { joint } = this.feet[i];
      const [hip, knee, foot] = [on(leg), on(avatar.knees[i]), on(joint)];
      limb(hip, knee, B.thigh);
      limb(knee, foot, B.shin);
      const heel = on(joint, -this.ankle * 0.45, -0.045 * B.foot);
      balls.push([heel.x, heel.y, heel.z, 0.042 * B.foot]);
    });
    const top = joints[0].position;
    const long = joints.slice(1).reduce((sum, j) => sum - j.position.y, 0);
    const under = t1.copy(UP).negate().applyQuaternion(torso.getWorldQuaternion(q1).invert());
    const down = Math.atan2(-under.z, -under.y);
    let { y, z } = top;
    let high = torso.localToWorld(t2.copy(top)).y;
    let was = 0;
    this.cloth.forEach((spring, i) => {
      const part = -joints[i + 1].position.y;
      // No lower than the floor…
      let most = down + Math.acos(clamp((high - 0.03) / (part * size), 0, 1));
      // …and past everything in its way.
      for (const [bx, by, bz, r] of balls) {
        const wide = lerp(half[0], half[1], clamp((top.y - by) / long, 0, 1));
        const over = clamp((wide + r - Math.abs(bx)) / (0.08 * k), 0, 1);
        if (!over) continue;
        // (Its two sides come round a little to the front.)
        const clear = r + (0.018 + 0.03 * Math.min(1, (bx / wide) ** 2)) * k;
        const [below, ahead] = [y - by, bz - z];
        if (below < 0 && ahead < 0) continue;
        const need = Math.min(1.4, Math.asin(Math.min(1, clear / Math.hypot(below, ahead))) - Math.atan2(ahead, below));
        most = Math.max(most, lerp(down, need, over));
      }
      if (spring.to(most, dt, 9) < most) spring.x = most;
      const a = spring.x;
      joints[i].rotation.x += a - was;
      was = a;
      y -= part * Math.cos(a);
      z -= part * Math.sin(a);
      high -= part * size * Math.cos(a - down);
    });
    torso.updateMatrixWorld(true);
  }

  moveHand(h) {
    const { avatar, B, now } = this;
    const { i, side } = h;
    const since = now - h.at;
    let mode = h.mode;
    if (mode === 'hold') {
      const t = now - h.meet.at;
      if (t > KEEP) {
        // Into the basket with it.
        this.send(h, 'toss', TOSS);
        mode = 'toss';
      }
    }
    const p = V();
    const q = new THREE.Quaternion();
    let curl;
    if (mode === 'reach') {
      curl = this.aim(h, 'reach', p, q);
      const t = clamp(since / h.secs, 0, 1);
      const e = ease(t);
      const left = h.meet.at - now;
      p.lerpVectors(h.from, p, e);
      turnFrom(h.fromQ, q, e);
      curl = lerp(h.fromCurl * 0.4, 1, clamp(1 - left / 0.055, 0, 1));
      if (left <= 0) {
        h.caught = true;
        h.at = now;
        h.mode = 'hold';
        h.rod.held();
      }
    } else if (mode === 'hold') {
      // It pulls the hand down with it a little; then up, to be looked at.
      const t = now - h.meet.at;
      const a = V();
      const b = new THREE.Quaternion();
      this.aim(h, 'reach', a, b);
      a.y -= 0.12 * Math.sin(Math.min(1, t / 0.3) * Math.PI * 0.5) * Math.exp(-t * 0.6);
      this.aim(h, 'show', p, q);
      const e = ease(clamp((t - 0.24) / 0.42, 0, 1));
      p.lerpVectors(a, p, e);
      turnFrom(b, q, e);
      curl = 1;
    } else if (mode === 'toss') {
      const t = clamp(since / TOSS, 0, 1);
      avatar.torso.localToWorld(p.set(side * 0.12, B.shoulder[0] * 0.92, B.arm[0] * 1.45));
      handTurn(t4.set(0, 0.5, 1).transformDirection(avatar.torso.matrixWorld), V(-side * 0.8, 0.5, 0).transformDirection(avatar.torso.matrixWorld), q);
      p.lerpVectors(h.from, p, ease(t));
      turnFrom(h.fromQ, q, ease(t));
      curl = t > 0.6 ? 0.15 : 1;
      if (t > 0.6 && h.rod) {
        const r = h.rod;
        h.rod = null;
        r.fly(now, 'basket', 0.5, 0, 0.3);
      }
      if (t >= 1) this.send(h, this.pose, 0.35);
    } else if (mode === 'air' || mode === 'press') {
      const out = h.secs;
      const stay = mode === 'press' ? 0.12 : 0.1;
      curl = this.aim(h, mode, p, q);
      const e = ease(clamp(since / out, 0, 1));
      p.lerpVectors(h.from, p, e);
      turnFrom(h.fromQ, q, e);
      curl = lerp(h.fromCurl, curl, clamp((since - out * 0.7) / 0.06, 0, 1));
      if (since > out + stay) this.send(h, this.pose, 0.4);
    } else {
      curl = this.aim(h, mode, p, q);
      const e = h.fresh ? 1 : ease(clamp(since / h.secs, 0, 1));
      p.lerpVectors(h.from, p, e);
      turnFrom(h.fromQ, q, e);
      curl = lerp(h.fromCurl, curl, e);
    }
    h.fresh = false;
    h.p.copy(p);
    h.q.copy(q);
    h.curl = curl;

    // The arm to it.
    const { torso } = avatar;
    const wrist = torso.worldToLocal(p.clone());
    const shoulder = V(side * B.shoulder[1], B.shoulder[0], 0);
    const high = clamp((wrist.y - shoulder.y) / (B.arm[0] + B.arm[1]), 0, 1);
    const hint = V(side * (0.3 + high * 1.1), -1 + high * 0.55, -0.42);
    const [u, w] = [V(), V()];
    bend(shoulder, wrist, B.arm[0], B.arm[1], hint, u, w);
    const y = u.clone().negate();
    const z = w.clone().addScaledVector(u, -w.dot(u));
    const bent = z.length();
    if (bent < 1e-3) z.set(0, 0, 1).addScaledVector(u, -u.z);
    z.normalize();
    avatar.arms[i].quaternion.setFromRotationMatrix(m1.makeBasis(t3.crossVectors(y, z), y, z));
    avatar.elbows[i].rotation.set(-Math.atan2(bent, w.dot(u)), 0, 0);
    avatar.arms[i].updateMatrixWorld(true);
    // And the hand on it, no further round than a wrist goes.
    const fore = avatar.elbows[i].getWorldQuaternion(q1);
    const local = q2.copy(fore).invert().multiply(q);
    const fingers = t4.set(0, -1, 0).applyQuaternion(local);
    const off = Math.acos(clamp(-fingers.y, -1, 1));
    const most = 1.15;
    if (off > most) local.premultiply(new THREE.Quaternion().setFromUnitVectors(fingers, V(0, -1, 0).lerp(fingers, most / off).normalize()));
    h.piano.group.quaternion.copy(local);
    h.piano.group.updateMatrixWorld(true);
    h.piano.fingers.forEach(({ knuckle, joint }, k) => {
      knuckle.rotation.x = lerp(0.1 + 0.07 * k, 1.16, curl);
      joint.rotation.x = lerp(0.16 + 0.05 * k, 1.2, curl);
    });
    h.piano.thumb.rotation.x = lerp(0.1, 1.05, curl);

    // What it holds.
    h.piano.group.localToWorld(h.grip.copy(HELD));
    h.piano.group.getWorldQuaternion(h.gripQ);
    const { rod } = h;
    if (!rod) return;
    const up = t4.set(-side, 0, 0).applyQuaternion(h.gripQ);
    const turn = q1.setFromUnitVectors(UP, up);
    const at = V().copy(h.grip).addScaledVector(up, 0.02);
    if (h.caught) {
      rod.p.copy(at);
      rod.q.copy(turn);
      return;
    }
    // On its way into the hand: where it falls, drawn over to where it is held.
    const e = clamp(1 - (h.meet.at - now) / 0.08, 0, 1);
    rod.p.lerp(at, e * e);
    rod.q.slerp(turn, e * e);
  }

  // The body as a few capsules, for the shadow under it: [from, to, radius]
  // each (few: only its legs and trunk).
  parts(out, few = false) {
    const { avatar, size, B } = this;
    const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(V(x, y, z));
    for (let i = 0; i < 2; i++) {
      const hip = at(avatar.legs[i]);
      const knee = at(avatar.knees[i]);
      const foot = at(this.feet[i].joint, 0, -this.ankle * 0.4, 0.01);
      out.push([hip, knee.lerp(foot, 0.5), B.thigh[1] * size * 1.1]);
      if (few) continue;
      const toe = at(this.feet[i].joint, 0, -this.ankle * 0.55, 0.09 * B.foot);
      out.push([knee, toe, 0.045 * B.foot * size]);
    }
    out.push([at(avatar.torso, 0, 0.03, 0), at(avatar.torso, 0, B.shoulder[0] * 0.9, 0), B.shirt[3][1] * size]);
    if (!few) for (let i = 0; i < 2; i++) out.push([at(avatar.arms[i]), at(avatar.hands[i]), B.arm[3] * size * 1.3]);
    return out;
  }

  dispose() {
    for (const h of this.hands) h.rod = null;
    this.avatar.dispose();
  }
}
