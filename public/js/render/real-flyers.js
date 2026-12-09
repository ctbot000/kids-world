// The real flyers (shared/monsters.js RAVEN, FALCON and WISP): the ones up
// out of reach over the camps of the islands drawn as the real thing — the
// Wild Isle (render/real.js) and the Lost Kingdom (render/vista/) — in place
// of the toy Sky Bat, Saucer Blob and Sky Jelly, and going about it the
// same ways.
//
// - A Raven: big and glossy black, with a heavy beak, a shaggy throat, a
//   wedge of a tail and the long fingers of its wingtips spread as it soars
//   round and round; hanging in the air flapping hard, its pine cone in its
//   feet, until it lets go (state 'hurl').
// - A Falcon, a kestrel: rusty brown and spotted on its back, buff and
//   streaked underneath, a blue-grey head with a dark moustache, and a grey
//   tail with a black band and a white tip; level and quick as it zips from
//   spot to spot, and hanging in the wind between, tail fanned and wings
//   a-flicker; drawing itself up before it dives (state 'hurl': the dive
//   itself is renderer.js hurl's).
// - A Will-o'-the-Wisp: a ball of pale ghostly light with flames flickering
//   up off it and two dark grumpy eyes, trailing motes; brighter as it sinks
//   (state 'sink'), and flaring as its fire comes.
//
// Each is a monster's model as game.js drives it: group (its feet at the
// origin, facing +z), shadow, update(dt, state, air, night) and thrown().
import * as THREE from '../../vendor/three.module.js';
import { blobShadow, cone, cylinder, geo, loft, mesh, sphere } from './toon.js';

const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (u) => u * u * (3 - 2 * u);

// ---------------------------------------------------------------- shapes

// A feather: a long flat vane, its quill end at the origin and its tip len
// along -z, w across at its widest; tip: how narrow it ends (0 round, 1 a
// point). Flat in x and z, facing up, so it lies in a wing.
const feather = (len, w, tip = 0.3) =>
  geo(`real-feather${len}|${w}|${tip}`, () => {
    const s = new THREE.Shape();
    const t = w * 0.5 * (1 - tip);
    s.moveTo(-w * 0.22, 0);
    s.bezierCurveTo(-w * 0.56, len * 0.3, -w * 0.5, len * 0.78, -t, len * 0.97);
    s.quadraticCurveTo(0, len * 1.03, t, len * 0.97);
    s.bezierCurveTo(w * 0.5, len * 0.78, w * 0.56, len * 0.3, w * 0.22, 0);
    s.lineTo(-w * 0.22, 0);
    const g = new THREE.ShapeGeometry(s, 6);
    g.rotateX(-Math.PI / 2);
    return g;
  });

// A shape of the cache (geo) with a colour at each corner, worked out from
// where it is by paint(x, y, z) as [r, g, b] (sRGB, 0 to 1): for the
// falcon's spots, streaks and bands.
const tmpColor = new THREE.Color();
function painted(key, base, paint) {
  return geo(`real-painted-${key}`, () => {
    const g = base.clone();
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      tmpColor.setRGB(...paint(p.getX(i), p.getY(i), p.getZ(i)), THREE.SRGBColorSpace);
      colors.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  });
}
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * clamp(k, 0, 1));

// A bird's wing on one side (1 its right, -1 its left), out along x from its
// shoulder at `at` on the body: the arm (turning up and down at the shoulder:
// rotation.z) with the coverts over the bases of its secondaries, and the
// hand (likewise at the wrist), with its primaries fanned from pointing back
// to pointing out. o: { at, arm, hand (how long each is), chord, thick, edge
// (how far forward the feathers start), secondaries: [len, w], n, primaries:
// [[len, out]…], priW, fingers (tip of a primary), and materials coverts,
// handCoverts, secQuill, priQuill (or quill for both) }.
function wing(parent, side, o) {
  const arm = new THREE.Group();
  arm.position.set(side * o.at[0], o.at[1], o.at[2]);
  parent.add(arm);
  arm.add(mesh(sphere(1, 18, 10), o.coverts, side * o.arm * 0.5, 0.004, o.edge - o.chord * 0.32, o.arm * 0.56, o.thick, o.chord * 0.5));
  const [secLen, secW] = o.secondaries;
  for (let i = 0; i < o.n; i++) {
    const u = (i + 0.5) / o.n;
    const f = mesh(o.secondary?.(i) ?? feather(secLen * (1 - u * 0.1), secW, 0.12), o.secQuill ?? o.quill, side * (0.015 + u * (o.arm - 0.03)), -0.004 - i * 0.0008, o.edge);
    f.rotation.y = side * (0.05 - u * 0.14);
    arm.add(f);
  }
  const hand = new THREE.Group();
  hand.position.set(side * o.arm, 0, 0);
  arm.add(hand);
  hand.add(mesh(sphere(1, 16, 10), o.handCoverts ?? o.coverts, side * o.hand * 0.42, 0.003, o.edge - o.chord * 0.22, o.hand * 0.52, o.thick * 0.75, o.chord * 0.36));
  o.primaries.forEach(([len, out], i) => {
    const u = i / Math.max(1, o.primaries.length - 1);
    const f = mesh(o.primary?.(i) ?? feather(len, o.priW, o.fingers), o.priQuill ?? o.quill, side * (0.005 + u * o.hand * 0.92), -0.006 - i * 0.0008, o.edge * 0.6);
    f.rotation.y = -side * out;
    hand.add(f);
  });
  return { arm, hand, side };
}

// A wing's pose: lift (up at the shoulder), bend (the hand up or down from
// the arm at the wrist) and sweep (the whole wing swept back, folding).
function poseWing(w, lift, bend, sweep) {
  w.arm.rotation.set(0, w.side * sweep, w.side * lift);
  w.hand.rotation.set(0, w.side * sweep * 0.9, w.side * bend);
}

// A tail of feathers fanned out behind from (0, y, z): n of them, each len
// (shorter out to the sides by short), spread across `spread` either way.
function tail(parent, n, len, w, short, mat, shape = null) {
  const t = new THREE.Group();
  parent.add(t);
  const feathers = [];
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) / ((n - 1) / 2);
    const f = mesh(shape?.(len * (1 - short * Math.abs(u) ** 1.4)) ?? feather(len * (1 - short * Math.abs(u) ** 1.4), w, 0.05), mat, 0, 0.0012 * (n - Math.abs(u) * n), 0);
    f.userData.u = u;
    t.add(f);
    feathers.push(f);
  }
  return { group: t, feathers };
}
// A tail spread across `spread` (radians from the middle to either side).
function fan(t, spread) {
  for (const f of t.feathers) f.rotation.y = f.userData.u * spread;
}

// A bird's legs, tucked back under it as it flies or let down: each a shank
// and three toes forward and one back, curled.
function legs(parent, at, len, r, mat, clawMat) {
  const out = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * at[0], at[1], at[2]);
    leg.add(mesh(cylinder(r, r * 0.85, len, 6), mat, 0, -len / 2, 0));
    for (const a of [-0.45, 0, 0.45]) {
      const toe = mesh(cylinder(r * 0.7, r * 0.45, len * 0.55, 5), mat, Math.sin(a) * len * 0.24, -len - 0.004, Math.cos(a) * len * 0.24);
      toe.rotation.set(Math.PI / 2 - 0.5, a, 0);
      leg.add(toe);
      const claw = mesh(cone(r * 0.45, len * 0.25, 5), clawMat, Math.sin(a) * len * 0.5, -len - 0.03, Math.cos(a) * len * 0.5);
      claw.rotation.set(Math.PI / 2 + 0.9, a, 0);
      leg.add(claw);
    }
    const back = mesh(cylinder(r * 0.6, r * 0.4, len * 0.4, 5), mat, 0, -len, -len * 0.18);
    back.rotation.x = -Math.PI / 2 - 0.4;
    leg.add(back);
    parent.add(leg);
    out.push(leg);
  }
  return out;
}

// A pine cone, for a raven to drop (the very one boss-fx.js throws).
function pineCone(mat) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) g.add(mesh(cone(0.2 - i * 0.025, 0.12, 9), mat, 0, -0.18 + i * 0.07, 0));
  g.scale.setScalar(0.62);
  return g;
}

let shared = null;
function materials() {
  shared ??= {
    raven: new THREE.MeshStandardMaterial({ color: 0x1e1f28, roughness: 0.5 }),
    ravenQuill: new THREE.MeshStandardMaterial({ color: 0x24252f, roughness: 0.58, side: THREE.DoubleSide }),
    ravenEdge: new THREE.MeshStandardMaterial({ color: 0x2c2e3a, roughness: 0.6, side: THREE.DoubleSide }),
    beak: new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.3 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.06 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    pinecone: new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.85 }),
    falcon: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    falconQuill: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, side: THREE.DoubleSide }),
    falconBeak: new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.35 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf0bd2a, roughness: 0.45 }),
    talon: new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 0.3 }),
    moustache: new THREE.MeshStandardMaterial({ color: 0x2f2620, roughness: 0.8 }),
  };
  return shared;
}

// Every part of a model throwing a shadow (the glows of a wisp do not).
function castShadows(group) {
  group.traverse((o) => {
    if (o.isMesh && !o.userData.noShadow) o.castShadow = true;
  });
}

// ---------------------------------------------------------------- a Raven

export class RavenModel {
  constructor() {
    const M = materials();
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const pivot = new THREE.Group();
    pivot.position.y = 0.32;
    this.body.add(pivot);
    this.pivot = pivot;
    // A long, deep body, narrowing to the tail.
    pivot.add(
      mesh(
        loft(
          [
            [-0.27, 0.04, 0.03, 0.035, 0.012],
            [-0.18, 0.085, 0.07, 0.078, 0.0],
            [-0.05, 0.125, 0.105, 0.118, -0.006],
            [0.08, 0.135, 0.112, 0.13, -0.012],
            [0.19, 0.112, 0.1, 0.104, 0.0],
            [0.28, 0.076, 0.076, 0.078, 0.022],
          ],
          { along: 'z', segs: 22, n: 2 },
        ),
        M.raven,
      ),
    );
    // Its head, with the shaggy feathers of its throat hanging under it.
    const head = new THREE.Group();
    head.position.set(0, 0.05, 0.31);
    pivot.add(head);
    this.head = head;
    head.add(mesh(sphere(1, 20, 14), M.raven, 0, 0, 0, 0.088, 0.082, 0.104));
    for (const [x, y, z, s] of [[0, -0.07, 0.0, 1], [-0.03, -0.065, -0.03, 0.85], [0.03, -0.065, -0.03, 0.85], [0, -0.075, -0.05, 0.8]]) {
      const tuft = mesh(cone(0.026 * s, 0.09 * s, 6), M.raven, x, y, z);
      tuft.rotation.x = Math.PI + 0.5;
      head.add(tuft);
    }
    // A great heavy beak, its tip hooked down a little, bristles over its base.
    head.add(
      mesh(
        loft(
          [
            [0.05, 0.032, 0.034, 0.028, -0.006],
            [0.11, 0.025, 0.028, 0.02, -0.013],
            [0.18, 0.013, 0.016, 0.01, -0.023],
            [0.225, 0.003, 0.004, 0.003, -0.036],
          ],
          { along: 'z', segs: 14, n: 2.4 },
        ),
        M.beak,
      ),
    );
    head.add(mesh(sphere(1, 10, 8), M.raven, 0, 0.022, 0.08, 0.03, 0.018, 0.04));
    // Dark eyes, each with a glint (brighter at night, as it glares).
    this.glints = [];
    for (const side of [-1, 1]) {
      head.add(mesh(sphere(1, 12, 10), M.eye, side * 0.058, 0.022, 0.05, 0.018));
      const glint = mesh(sphere(1, 6, 4), M.glint, side * 0.068, 0.03, 0.062, 0.005);
      glint.userData.noShadow = true;
      head.add(glint);
      this.glints.push(glint);
    }
    // Its wedge of a tail, longest down the middle.
    this.tail = tail(pivot, 9, 0.3, 0.06, 0.28, M.ravenQuill);
    this.tail.group.position.set(0, 0.0, -0.22);
    // Broad wings with long fingers at their tips.
    const W = {
      at: [0.08, 0.06, 0.07],
      arm: 0.36,
      hand: 0.2,
      chord: 0.2,
      thick: 0.024,
      edge: 0.035,
      secondaries: [0.22, 0.056],
      n: 9,
      primaries: [[0.27, 0.22], [0.3, 0.42], [0.34, 0.64], [0.37, 0.88], [0.38, 1.1], [0.35, 1.3]],
      priW: 0.058,
      fingers: 0.55,
      coverts: M.raven,
      secQuill: M.ravenQuill,
      priQuill: M.ravenEdge,
    };
    this.wings = [wing(pivot, -1, W), wing(pivot, 1, W)];
    // Its feet, tucked back as it flies, and the pine cone in them.
    this.feet = legs(pivot, [0.045, -0.09, 0.02], 0.09, 0.011, M.beak, M.beak);
    this.cone = pineCone(M.pinecone);
    this.cone.position.set(0, -0.27, 0.03);
    this.cone.visible = false;
    pivot.add(this.cone);
    castShadows(this.group);
    this.height = 0.6;
    this.center = 0.32;
    this.pick = 0.6;
    this.shadowScale = 1.3;
    this.seen = 130;
    this.shadow = blobShadow(0.5, 0.18);
    this.time = Math.random() * 10;
    this.lastYaw = 0;
    this.turn = 0;
    this.squash = 0;
    this.state = 'idle';
  }

  // Lets go of the pine cone it held (the island said it dropped it).
  thrown() {
    this.cone.visible = false;
    this.letGo = this.time;
  }

  // state: idle or hop (gliding about, a few flaps now and then), chase
  // (circling someone, banking into the turn), hurl (hanging in the air,
  // flapping hard, about to drop its pine cone) or giggle. night: its eyes
  // glint brighter.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    const dy = wrap(this.group.rotation.y - this.lastYaw);
    this.lastYaw = this.group.rotation.y;
    if (dt > 0) this.turn += (dy / dt - this.turn) * Math.min(1, dt * 12);
    if (state === 'hurl' && this.state !== 'hurl' && !(this.letGo > t - 1)) this.cone.visible = true;
    if (state !== 'hurl') this.cone.visible = false;
    this.state = state;
    const still = state === 'hurl';
    // Hanging still: deep quick beats, tail fanned wide, body up on end a
    // little. Otherwise slow strong beats, a long glide between every few.
    let lift;
    let bend;
    let sweep;
    if (still) {
      const beat = Math.sin(t * 13);
      lift = 0.2 + beat * 0.75;
      bend = -0.25 + Math.sin(t * 13 - 0.9) * 0.45;
      sweep = 0.12 - beat * 0.12;
    } else {
      const cycle = (t * 0.55) % 1;
      const flapping = cycle < 0.45;
      const beat = Math.sin(t * 7.5);
      lift = flapping ? 0.1 + beat * 0.55 : 0.12 + Math.sin(t * 1.3) * 0.03;
      bend = flapping ? -0.1 + Math.sin(t * 7.5 - 0.9) * 0.35 : -0.06;
      sweep = flapping ? 0.05 - beat * 0.06 : 0.02;
    }
    for (const w of this.wings) poseWing(w, lift, bend, sweep);
    fan(this.tail, still ? 0.42 : 0.2 + Math.abs(this.turn) * 0.1);
    this.tail.group.rotation.x = still ? 0.45 : -0.04 + clamp(this.turn * 0.05, -0.1, 0.1);
    // Banking into its turn as it circles; nose up as it hangs there.
    this.pivot.rotation.set(still ? -0.55 : 0.04, 0, clamp(-this.turn * 0.4, -0.7, 0.7));
    const squash = (this.squash = Math.max(0, this.squash - dt * 2.2));
    this.body.position.y = -lift * (still ? 0.05 : 0.025) - squash * 0.06;
    this.body.rotation.set(0, 0, state === 'giggle' ? Math.sin(t * 20) * 0.25 : 0);
    // Looking about as it soars; down at whoever is below as it drops one.
    this.head.rotation.set(still ? 0.45 : 0.1, still || state === 'chase' ? clamp(-this.turn * 0.3, -0.5, 0.5) : Math.sin(t * 0.8) * 0.45, 0);
    for (const f of this.feet) f.rotation.x = still ? 0.15 : 1.25;
    for (const g of this.glints) g.scale.setScalar(night ? 0.0075 : 0.005);
  }

  dispose() {
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}

// ---------------------------------------------------------------- a Falcon

// Its colours (sRGB): rusty back, dark spots, buff underneath and its dark
// streaks, blue-grey head and tail, black band, white tip, dark flight
// feathers.
const RUST = rgb(0xb5602f);
const SPOT = rgb(0x3a2416);
const BUFF = rgb(0xead3a6);
const STREAK = rgb(0x7a5333);
const GREY = rgb(0x8590a0);
const BAND = rgb(0x1c1c22);
const WHITE = rgb(0xf4f2ea);
const DARK = rgb(0x2b231e);
const BROWN = rgb(0x5a3a24);

// Rusty with dark spots on top, buff with streaks underneath.
const backAndBelly = (x, y, z, mid = 0) => {
  const top = clamp((y - mid + 0.02) / 0.04, 0, 1);
  const spots = Math.sin(z * 58 + 1.3) * Math.sin(x * 52 + z * 9) > 0.62;
  const streaks = Math.sin(x * 74) > 0.82 && Math.sin(z * 34 + x * 6) > 0.15;
  return mix(streaks ? STREAK : BUFF, spots ? SPOT : RUST, top);
};

export class FalconModel {
  constructor() {
    const M = materials();
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const pivot = new THREE.Group();
    pivot.position.y = 0.3;
    this.body.add(pivot);
    this.pivot = pivot;
    // A slim body: rusty and spotted on top, buff and streaked beneath.
    const bodyRings = [
      [-0.21, 0.035, 0.03, 0.032, 0.012],
      [-0.12, 0.072, 0.062, 0.068, 0.0],
      [0.0, 0.104, 0.088, 0.104, -0.01],
      [0.1, 0.108, 0.092, 0.11, -0.014],
      [0.18, 0.084, 0.078, 0.084, 0.0],
      [0.24, 0.06, 0.06, 0.06, 0.02],
    ];
    pivot.add(mesh(painted('falcon-body', loft(bodyRings, { along: 'z', segs: 22, n: 2 }), (x, y, z) => backAndBelly(x, y, z, -0.01)), M.falcon));
    // Its head: a blue-grey cap, pale cheeks, a dark moustache under each eye,
    // big dark eyes ringed in yellow, and a short hooked beak.
    const head = new THREE.Group();
    head.position.set(0, 0.045, 0.27);
    pivot.add(head);
    this.head = head;
    const skull = painted('falcon-head', sphere(1, 20, 14), (x, y, z) => mix(GREY, BUFF, clamp((-y + 0.05 + Math.max(0, z) * 0.35) / 0.35, 0, 1)));
    head.add(mesh(skull, M.falcon, 0, 0, 0, 0.074, 0.07, 0.082));
    for (const side of [-1, 1]) {
      const stripe = mesh(sphere(1, 8, 6), M.moustache, side * 0.05, -0.025, 0.045, 0.012, 0.034, 0.012);
      stripe.rotation.z = side * 0.25;
      head.add(stripe);
      head.add(mesh(sphere(1, 12, 10), M.yellow, side * 0.045, 0.018, 0.048, 0.021));
      head.add(mesh(sphere(1, 12, 10), M.eye, side * 0.05, 0.019, 0.052, 0.019));
      const glint = mesh(sphere(1, 6, 4), M.glint, side * 0.057, 0.027, 0.066, 0.005);
      glint.userData.noShadow = true;
      head.add(glint);
    }
    head.add(
      mesh(
        loft(
          [
            [0.055, 0.019, 0.02, 0.016, -0.006],
            [0.09, 0.013, 0.016, 0.01, -0.014],
            [0.118, 0.003, 0.005, 0.003, -0.032],
          ],
          { along: 'z', segs: 12, n: 2.4 },
        ),
        M.falconBeak,
      ),
    );
    head.add(mesh(sphere(1, 10, 8), M.yellow, 0, 0.004, 0.062, 0.02, 0.016, 0.014));
    // A long grey tail with a black band and a white tip.
    const tailFeather = (len) => painted(`falcon-tail${len}`, feather(len, 0.05, 0.02), (x, y, z) => {
      const u = -z / len;
      return u > 0.9 ? WHITE : u > 0.72 ? BAND : mix(GREY, BAND, Math.max(0, Math.sin(u * 30)) * 0.25 * u);
    });
    this.tail = tail(pivot, 7, 0.3, 0.05, 0.12, M.falconQuill, tailFeather);
    this.tail.group.position.set(0, 0.0, -0.18);
    // Long pointed wings: spotted rusty coverts, dark brown secondaries and
    // near-black primaries, paler at their bases.
    const coverts = painted('falcon-coverts', sphere(1, 18, 10), (x, y, z) => backAndBelly(x * 0.3, y, z * 0.35));
    const handCoverts = painted('falcon-hand', sphere(1, 16, 10), (x, y, z) => mix(BUFF, mix(RUST, DARK, 0.55), clamp((y + 0.02) / 0.04, 0, 1)));
    const quill = (key, len, w, tip, from) => painted(`falcon-${key}${len}`, feather(len, w, tip), (x, y, z) => mix(from, DARK, clamp((-z / len) * 1.6 - 0.2, 0, 1)));
    const W = {
      at: [0.07, 0.055, 0.06],
      arm: 0.3,
      hand: 0.2,
      chord: 0.16,
      thick: 0.02,
      edge: 0.03,
      secondaries: [0.17, 0.05],
      n: 8,
      secondary: (i) => quill('sec', +(0.17 * (1 - ((i + 0.5) / 8) * 0.1)).toFixed(4), 0.05, 0.12, BROWN),
      primaries: [[0.22, 0.35], [0.27, 0.58], [0.31, 0.8], [0.34, 1.0], [0.35, 1.16], [0.33, 1.3]],
      primary: (i) => quill('pri', [0.22, 0.27, 0.31, 0.34, 0.35, 0.33][i], 0.05, 0.85, mix(BROWN, BUFF, 0.25)),
      priW: 0.05,
      fingers: 0.85,
      coverts: M.falcon,
      handCoverts: M.falcon,
      quill: M.falconQuill,
    };
    // (The painted coverts in place of plain ones.)
    this.wings = [wing(pivot, -1, W), wing(pivot, 1, W)];
    for (const w of this.wings) {
      w.arm.children[0].geometry = coverts;
      w.hand.children[0].geometry = handCoverts;
    }
    this.feet = legs(pivot, [0.04, -0.08, 0.03], 0.085, 0.012, M.yellow, M.talon);
    castShadows(this.group);
    this.height = 0.6;
    this.center = 0.3;
    this.pick = 0.55;
    this.shadowScale = 1.15;
    this.seen = 130;
    this.shadow = blobShadow(0.5, 0.18);
    this.time = Math.random() * 10;
    this.lastYaw = 0;
    this.turn = 0;
    this.hs = 0;
    this.last = null;
    this.squash = 0;
    this.hurlFor = 0;
    this.state = 'idle';
  }

  thrown() {}

  // state: zip (dashing to its next spot: level, quick beats), hurl (about
  // to dive: drawn up, wings raised and half folded, looking straight down),
  // giggle, or anything else: going slowly, or hanging still in the wind,
  // tail fanned, nose up, wings flickering.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    const p = this.group.position;
    if (this.last && dt > 0) this.hs += (Math.hypot(p.x - this.last.x, p.z - this.last.z) / dt - this.hs) * Math.min(1, dt * 10);
    this.last = p.clone();
    const dy = wrap(this.group.rotation.y - this.lastYaw);
    this.lastYaw = this.group.rotation.y;
    if (dt > 0) this.turn += (dy / dt - this.turn) * Math.min(1, dt * 12);
    this.hurlFor = state === 'hurl' ? this.hurlFor + dt : 0;
    this.state = state;
    const fast = state === 'zip' || this.hs > 3.5;
    let lift;
    let bend;
    let sweep;
    let pitch;
    let spread;
    if (state === 'hurl') {
      // Drawing itself up to dive: wings up over its back and in.
      const k = ease(Math.min(1, this.hurlFor / 0.6));
      lift = 0.5 + k * 0.6 + Math.sin(t * 20) * 0.12 * (1 - k);
      bend = -0.3 - k * 0.5;
      sweep = 0.2 + k * 0.6;
      pitch = 0.5 + k * 0.5;
      spread = 0.25;
    } else if (fast) {
      const beat = Math.sin(t * 17);
      lift = 0.08 + beat * 0.45;
      bend = -0.15 + Math.sin(t * 17 - 0.8) * 0.3;
      sweep = 0.35;
      pitch = 0.08;
      spread = 0.06;
    } else {
      // Hanging in the wind: quick shallow flickers of the wings.
      const beat = Math.sin(t * 24);
      lift = 0.22 + beat * 0.32;
      bend = -0.05 + Math.sin(t * 24 - 0.7) * 0.2;
      sweep = 0.05;
      pitch = -0.55;
      spread = 0.5;
    }
    for (const w of this.wings) poseWing(w, lift, bend, sweep);
    fan(this.tail, spread);
    this.tail.group.rotation.x = state === 'hurl' ? -0.2 : fast ? -0.04 : 0.5;
    this.pivot.rotation.set(pitch, 0, clamp(-this.turn * 0.35, -0.6, 0.6));
    const squash = (this.squash = Math.max(0, this.squash - dt * 2.2));
    this.body.position.y = -squash * 0.06;
    this.body.rotation.set(0, 0, state === 'giggle' ? Math.sin(t * 20) * 0.25 : 0);
    // Its head kept level, looking down for whoever it is after.
    this.head.rotation.set(-this.pivot.rotation.x + (state === 'hurl' ? 0.9 : 0.35), fast ? 0 : Math.sin(t * 1.7) * 0.35, 0);
    for (const f of this.feet) f.rotation.x = state === 'hurl' ? -0.5 : fast ? 1.3 : 0.6;
  }

  dispose() {
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}

// ---------------------------------------------------------------- a Wisp

const FLAMES = 7;
const MOTES = 9;

export class WispModel {
  constructor() {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = 0.45;
    this.group.add(this.body);
    // Its own glows, as it brightens and dims.
    const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    // (A pale mint flame, never white: what glows over it adds up.)
    this.core = new THREE.MeshBasicMaterial({ color: 0x5ff2c6 });
    this.inner = glow(0x2fd9a6, 0.34);
    this.outer = glow(0x2a9cff, 0.1);
    this.flameMat = glow(0x5cf5c4, 0.45);
    this.moteMat = glow(0x9dffe3, 0.8);
    this.mats = [this.core, this.inner, this.outer, this.flameMat, this.moteMat];
    const noFlash = (o) => {
      o.userData.noFlash = true;
      return o;
    };
    this.body.add(mesh(sphere(1, 24, 16), this.core, 0, 0, 0, 0.2));
    this.glow1 = noFlash(mesh(sphere(1, 24, 16), this.inner, 0, 0.02, 0, 0.34));
    this.glow2 = noFlash(mesh(sphere(1, 24, 16), this.outer, 0, 0.05, 0, 0.6));
    this.body.add(this.glow1, this.glow2);
    // Flames licking up off it, each a tongue of light.
    const tongue = geo('wisp-tongue', () => new THREE.LatheGeometry([0, 0.35, 0.6, 0.8, 0.95, 1].map((y, i, a) => new THREE.Vector2(i === a.length - 1 ? 0.0001 : Math.sin(Math.PI * Math.min(1, y * 1.15)) * (1 - y) * 0.9 + 0.08 * (1 - y), y)), 10));
    this.flames = [];
    for (let i = 0; i < FLAMES; i++) {
      const a = (i / FLAMES) * Math.PI * 2;
      const r = i % 2 ? 0.1 : 0.05;
      const f = noFlash(mesh(tongue, this.flameMat, Math.sin(a) * r, 0.08, Math.cos(a) * r, 0.11, 0.34 + (i % 3) * 0.08, 0.11));
      f.userData.a = a;
      f.userData.k = 0.8 + (i % 3) * 0.15;
      this.body.add(f);
      this.flames.push(f);
    }
    // Two dark grumpy eyes, and brows frowning over them.
    const dark = new THREE.MeshBasicMaterial({ color: 0x0b2a2c });
    this.mats.push(dark);
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = mesh(sphere(1, 12, 10), dark, side * 0.065, 0.015, 0.17, 0.034, 0.05, 0.02);
      this.body.add(eye);
      this.eyes.push(eye);
      const brow = mesh(cylinder(0.011, 0.011, 0.085, 6), dark, side * 0.068, 0.085, 0.175);
      brow.rotation.z = Math.PI / 2 - side * 0.5;
      this.body.add(brow);
    }
    // Motes of light trailing off it, down and away.
    this.motes = [];
    for (let i = 0; i < MOTES; i++) {
      const m = noFlash(mesh(sphere(1, 6, 4), this.moteMat, 0, 0, 0, 0.03));
      m.userData.phase = i / MOTES;
      m.userData.a = i * 2.39;
      this.body.add(m);
      this.motes.push(m);
    }
    this.height = 1.1;
    this.center = 0.45;
    this.pick = 0.55;
    this.shadowScale = 0.9;
    this.seen = 140;
    this.shadow = blobShadow(0.45, 0.1);
    this.time = Math.random() * 10;
    this.squash = 0;
    this.sinkFor = 0;
    this.bright = 0;
    this.state = 'idle';
  }

  thrown() {}

  // state: sink (coming down to flare: brighter and brighter, its flames
  // leaping), giggle, or anything else: floating along, flickering. night:
  // brighter all round.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    this.sinkFor = state === 'sink' ? this.sinkFor + dt : 0;
    this.state = state;
    const want = (state === 'sink' ? 0.55 + Math.min(0.45, this.sinkFor * 0.3) : 0.15) + (night ? 0.25 : 0);
    this.bright += (want - this.bright) * Math.min(1, dt * 4);
    const flicker = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3 + 1);
    const pulse = state === 'sink' ? 0.5 + 0.5 * Math.sin(t * (10 + this.sinkFor * 10)) : 0;
    this.inner.opacity = (0.26 + this.bright * 0.3 + pulse * 0.12) * flicker;
    this.outer.opacity = (0.06 + this.bright * 0.14) * flicker;
    this.flameMat.opacity = (0.38 + this.bright * 0.32) * flicker;
    this.glow1.scale.setScalar(0.34 * (1 + this.bright * 0.2 + pulse * 0.08));
    this.glow2.scale.setScalar(0.6 * (1 + this.bright * 0.35));
    for (const [i, f] of this.flames.entries()) {
      const k = f.userData.k * (1 + this.bright * 0.7);
      f.scale.y = (0.3 + 0.12 * Math.sin(t * (11 + i) + i * 1.7)) * k;
      f.rotation.set(Math.cos(f.userData.a) * 0.35 + Math.sin(t * 5 + i) * 0.15, 0, -Math.sin(f.userData.a) * 0.35 + Math.sin(t * 4.3 + i * 2) * 0.15);
    }
    for (const m of this.motes) {
      const u = (t * 0.45 + m.userData.phase) % 1;
      const a = m.userData.a + t * 0.6;
      const r = 0.12 + u * 0.35;
      m.position.set(Math.sin(a) * r, -0.15 - u * 0.75, Math.cos(a) * r - u * 0.25);
      m.scale.setScalar(0.035 * (1 - u) + 0.008);
    }
    // Bobbing gently as it floats; a squash when bopped, a wobble giggling.
    const squash = (this.squash = Math.max(0, this.squash - dt * 2.2));
    this.body.position.y = 0.45 + Math.sin(t * 2.2) * 0.06;
    this.body.scale.set(1 + squash * 0.2, 1 - squash * 0.3, 1 + squash * 0.2);
    this.body.rotation.set(0, 0, state === 'giggle' ? Math.sin(t * 20) * 0.25 : Math.sin(t * 1.3) * 0.08);
  }

  dispose() {
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    for (const m of this.mats) m.dispose();
  }
}
