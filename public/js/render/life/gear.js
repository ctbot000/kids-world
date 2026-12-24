// What the people of a Real Island fly with, and carry: wings of real
// feathers, a fairy's like a dragonfly's, a jet pack of steel; and a way to
// make any toy (render/avatar.js weapon and the rest) out of what such toys
// are really made of.
import * as THREE from '../../../vendor/three.module.js';
import { geo, toyMaterial } from '../toon.js';
import { stuff, topClay } from './body.js';
import { onto, through } from './cloth.js';
import { cling, pillow } from './extras.js';
import { make } from './finish.js';
import { band, joined, lathe, picture, sheet } from './forms.js';
import { armFeathers, handFeathers, plumeMaterial } from './plumage.js';

const { sin, cos, min, abs, PI } = Math;
const TAU = PI * 2;
const M = () => new THREE.Matrix4();
const ringOf = (r, n) => Array.from({ length: n }, (_, i) => [cos((i / n) * TAU) * r, sin((i / n) * TAU) * r]);
const flat = (w, t) => [[-w, -t], [-w * 1.03, 0], [-w, t], [-w * 0.6, t * 1.15], [w * 0.6, t * 1.15], [w, t], [w * 1.03, 0], [w, -t]];
const put = (to, g, m, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  to.add(o);
  return o;
};

// ---------------------------------------------------------------- toys, for real

const hsl = { h: 0, s: 0, l: 0 };
const redone = new WeakMap();
// What a toy of that colour is likely made of.
function likely(m) {
  m.color.getHSL(hsl, THREE.SRGBColorSpace);
  const h = hsl.h * 360;
  const { s, l } = hsl;
  if (l < 0.17) return ['rubber', null];
  if (m.metalness > 0.5) return [s > 0.3 ? 'gold' : 'steel', null];
  if (s < 0.2 && l < 0.9) return ['steel', '#c4c8cd'];
  if (s > 0.6 && h > 36 && h < 56 && l > 0.4 && l < 0.76) return ['gold', '#d9ae58'];
  if (h > 12 && h < 42 && s < 0.68 && l < 0.64) return ['wood', null];
  return ['plastic', null];
}
// A model's materials, as the real things': by(material) may say which stuff
// it is of (finish.js), or [stuff, colour].
export function redress(o, by = null) {
  o.traverse((e) => {
    const t = e.material;
    if (!e.isMesh || !t?.isMeshStandardMaterial || t.userData.matter || t.userData.real || t.onBeforeCompile === undefined) return;
    if (!redone.has(t)) {
      const glows = t.emissiveIntensity > 0.05 && t.emissive.getHex() !== 0;
      const said = by?.(t);
      const [stuffed, color] = Array.isArray(said) ? said : [said ?? likely(t)[0], said ? null : likely(t)[1]];
      const m = toyMaterial({
        color: color ?? t.color.clone(),
        side: t.side,
        map: t.map,
        vertexColors: t.vertexColors,
        transparent: t.transparent,
        opacity: t.transparent ? min(t.opacity, 0.6) : 1,
        depthWrite: t.depthWrite,
      });
      if (glows) {
        m.emissive = t.emissive.clone();
        m.emissiveIntensity = t.emissiveIntensity * 1.6;
      }
      if (t.transparent) Object.assign(m, { roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });
      else make(m, glows && stuffed !== 'gold' ? 'plastic' : stuffed);
      m.userData.real = true;
      redone.set(t, m);
    }
    e.material = redone.get(t);
    e.castShadow = true;
    e.receiveShadow = true;
  });
  return o;
}

// ---------------------------------------------------------------- wings

// A swan's: the arm out and up from the shoulder blade, its secondaries
// hanging, and the hand folded out and down with its long primaries.
function feathered(side, k) {
  const g = new THREE.Group();
  const white = [[0, '#e9e6de'], [0.6, '#f8f6f0'], [1, '#ffffff']];
  const o = { arm: 0.21, hand: 0.17, sec: 0.25, pri: 0.36, n: [11, 10], w: 0.052, out: 0.95, lead: 0.1, colors: { sec: white, pri: white, cov: '#f6f3ec', small: '#fbf9f4' } };
  const arm = geo(`angel-arm|${side}`, () => armFeathers(side, o));
  const hand = geo(`angel-hand|${side}`, () => handFeathers(side, o));
  const a = new THREE.Group();
  // (A wing is made lying flat, its feathers back: here they hang down.)
  a.rotation.set(-PI / 2, 0, 0);
  const lifted = new THREE.Group();
  lifted.rotation.z = side * 0.62;
  lifted.add(a);
  put(a, arm, plumeMaterial());
  const h = new THREE.Group();
  h.position.set(side * o.arm, 0, 0);
  h.rotation.y = -side * -0.72;
  a.add(h);
  put(h, hand, plumeMaterial());
  // The bones of it, under down.
  put(a, geo(`angel-bone|${side}`, () => joined([[band(through([[0, 0, 0.012], [side * o.arm * 0.5, 0.004, 0.02], [side * o.arm, 0, 0.012]], 12).map((p, i) => ({ p, n: [0, 1, 0], wide: 1 - i * 0.03 })), ringOf(0.019, 10))]])), stuff('#f6f3ec', 'plush'));
  g.add(lifted);
  g.scale.setScalar(k * 1.12);
  return g;
}

// A fairy's: clear as a dragonfly's, ribbed with fine veins, and shining in
// more than one colour as they turn.
function film() {
  const map = picture('fairy-wing', 512, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const top = (x) => h * (0.5 - 0.47 * sin(PI * min(1, 0.06 + x * 0.9)) ** 0.72 * (0.62 + 0.38 * x));
    const low = (x) => h * (0.5 + 0.44 * sin(PI * min(1, 0.05 + x * 0.93)) ** 0.8 * (0.8 + 0.2 * x));
    const outline = () => {
      c.beginPath();
      for (let i = 0; i <= 60; i++) c[i ? 'lineTo' : 'moveTo']((i / 60) * w * 0.985 + 3, top(i / 60));
      for (let i = 60; i >= 0; i--) c.lineTo((i / 60) * w * 0.985 + 3, low(i / 60));
      c.closePath();
    };
    outline();
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(214,226,255,0.42)');
    g.addColorStop(0.6, 'rgba(226,214,255,0.26)');
    g.addColorStop(1, 'rgba(206,240,250,0.34)');
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(92,84,120,0.85)';
    // The long veins from the root, and the net between them.
    const ways = [0.08, 0.22, 0.38, 0.55, 0.72, 0.9];
    const at = (v, x) => top(x) + (low(x) - top(x)) * (0.5 + (v - 0.5) * min(1, 0.15 + x * 1.5));
    ways.forEach((v, i) => {
      c.lineWidth = i === 0 ? 5 : 2.6;
      c.beginPath();
      for (let j = 0; j <= 40; j++) c[j ? 'lineTo' : 'moveTo']((j / 40) * w, at(v, j / 40));
      c.stroke();
    });
    c.lineWidth = 1.2;
    for (let i = 0; i < ways.length - 1; i++) {
      for (let j = 1; j < 26; j++) {
        const x = (j + (i % 2) * 0.5) / 26;
        c.beginPath();
        c.moveTo(x * w, at(ways[i], x));
        c.lineTo((x + 0.012 * (j % 3 ? 1 : -1)) * w, at(ways[i + 1], x));
        c.stroke();
      }
    }
    c.restore();
    outline();
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(86,78,112,0.9)';
    c.stroke();
  });
  const m = toyMaterial({ color: '#ffffff', map, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.12, iridescence: 1, iridescenceIOR: 1.55, iridescenceThicknessRange: [180, 420] });
  m.userData.real = true;
  return m;
}
let filmed = null;
function fairy(side, k) {
  filmed ??= film();
  const g = new THREE.Group();
  const lobe = (name, long, wide, bow) => geo(`fairy|${name}|${side}`, () => sheet(18, 8, (u, v) => {
    const y = (v - 0.5) * wide;
    return [side * u * long, y, -bow * sin(u * PI * 0.6) - 0.02 * abs(v - 0.5) * u];
  }, { uv: (u, v) => [u, v] }));
  for (const [name, long, wide, turn, y] of [['up', 0.36, 0.2, 0.72, 0.02], ['low', 0.27, 0.15, -0.38, -0.02]]) {
    const w = put(g, lobe(name, long, wide, 0.02), filmed, false);
    w.position.y = y * k;
    w.rotation.z = side * turn;
    w.renderOrder = 2;
  }
  put(g, geo('fairy-root', () => new THREE.SphereGeometry(0.014, 14, 10)), stuff('#cfc4e6', 'pearl', { painted: false }));
  g.scale.setScalar(k);
  return g;
}

// ---------------------------------------------------------------- a jet pack

// A burning jet: white where it comes out, then blue, then gone.
let burning = null;
export function jet(r, long) {
  burning ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.32, 0.32), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const g = geo(`jet|${r}|${long}`, () => {
    const lay = (wide, l, [a, b, c]) => sheet(18, 14, (u, v) => {
      const d = 1 - v;
      const q = wide * (0.72 + 0.5 * sin(min(1, d * 2.2) * PI * 0.5)) * (1 - d ** 1.6);
      return [sin(u * TAU) * q, -d * l, cos(u * TAU) * q];
    }, { round: true, tint: (u, v) => {
      const d = 1 - v;
      const fade = (1 - d) ** 1.6 * 3.2;
      // (Shock diamonds, down its middle.)
      const s = 0.75 + 0.25 * cos(d * 26);
      return [a * fade * s, b * fade * s, c * fade];
    } });
    return joined([[lay(r * 0.55, long * 0.62, [1, 0.92, 0.8])], [lay(r, long, [0.2, 0.42, 1])], [lay(r * 1.3, long * 0.8, [0.5, 0.2, 0.08])]]);
  });
  const m = new THREE.Mesh(g, burning);
  m.userData.noShadow = true;
  m.renderOrder = 3;
  return m;
}

function jetpack(g, B, wild, out, back) {
  const k = B.hip / 0.71;
  const turned = (pts, n = 28) => lathe(pts, n, k);
  const each = (fn) => [-1, 1].flatMap((s) => fn(s, M().makeTranslation(s * 0.056 * k, -0.03 * k, -0.052 * k)));
  put(g, geo(`jet-steel|${B.key}`, () => joined(each((s, at) => [
    // Its tank, with a domed top, and rings welded round it.
    [turned([[0, 0.142], [0.012, 0.1415], [0.026, 0.136], [0.036, 0.125], [0.041, 0.11], [0.0415, 0.06], [0.0425, 0.058], [0.0425, 0.052], [0.0415, 0.05], [0.0415, -0.05], [0.0425, -0.052], [0.0425, -0.06], [0.0415, -0.062], [0.041, -0.095], [0.034, -0.11], [0.02, -0.118]]), at],
    [turned([[0.004, 0.14], [0.0085, 0.142], [0.0085, 0.152], [0.006, 0.156], [0, 0.157]], 14), at, 0.8],
  ]))), stuff('#cfd3d8', 'steel'));
  put(g, geo(`jet-iron|${B.key}`, () => joined([
    ...each((s, at) => [[turned([[0.012, -0.108], [0.016, -0.12], [0.014, -0.128], [0.02, -0.142], [0.028, -0.165], [0.0305, -0.182], [0.027, -0.182], [0.018, -0.15], [0.01, -0.135]]), at]]),
    // The frame between them, and pipes from each tank to its nozzle.
    [pillow(0.05 * k, 0.085 * k, 0.012 * k, 0.4), M().makeTranslation(0, -0.03 * k, -0.018 * k)],
    ...[-1, 1].map((s) => [band(through([[s * 0.012, 0.05, -0.036], [s * 0.012, 0.0, -0.052], [s * 0.02, -0.08, -0.058], [s * 0.044, -0.145, -0.05]].map((p) => p.map((q) => q * k)), 20).map((p) => ({ p, n: [0, 0, -1] })), ringOf(0.0048 * k, 8))]),
  ])), stuff('#4a4d52', 'iron'));
  put(g, geo(`jet-red|${B.key}`, () => joined([
    ...each((s, at) => [[turned([[0.0418, 0.045], [0.0426, 0.044], [0.0426, 0.012], [0.0418, 0.011]]), at]]),
    [pillow(0.018 * k, 0.03 * k, 0.012 * k, 0.5), M().makeTranslation(0, 0.012 * k, -0.034 * k)],
  ])), stuff('#b3202a', 'paint'));
  // Straps over the shoulders.
  const { clay } = topClay(B, wild);
  put(g, geo(`jet-straps|${B.key}|${wild}`, () => {
    const y = B.shoulder[0];
    const list = [];
    for (const s of [-1, 1]) {
      const x = s * B.shoulder[1] * 0.56;
      const line = through([[x * 0.8, y, -back], [x, y + 0.06 * k, 0], [x * 1.05, y - 0.02 * k, 0.07 * k], [x * 1.22, y - 0.1 * k, 0.09 * k], [x * 1.6, y - 0.19 * k, 0.03 * k], [x * 1.2, y - 0.2 * k, -back]], 40);
      list.push([band(line.map((p) => cling(clay, p, 0.0045 * k)), flat(0.013 * k, 0.003 * k)), M().makeTranslation(0, -g.position.y, -g.position.z)]);
    }
    return joined(list);
  }), stuff('#2a2a2e', 'cloth'));
  for (const s of [-1, 1]) {
    const f = jet(0.026 * k, 0.26 * k);
    f.position.set(s * 0.056 * k, -0.205 * k, -0.052 * k);
    g.add(f);
    out.flames.push(f);
  }
}

// Flying gear on somebody's back (as render/avatar.js wingsOn): gives { sides,
// sweep, flaps, flames }.
export function putWings(av, kind, B, wild, caped) {
  const k = B.hip / 0.71;
  const y = B.shoulder[0] - 0.05 * k;
  const back = -onto(topClay(B, wild).clay, [0, y, -0.5], [0, 0, 1]).p[2];
  const g = new THREE.Group();
  g.position.set(0, y, -back - (caped ? 0.075 : 0.006) * k);
  av.torso.add(g);
  const out = { sides: [], sweep: kind === 'feather' ? 0.3 : 0.24, flaps: kind === 'feather' ? 9 : 16, flames: [] };
  if (kind === 'jetpack') {
    jetpack(g, B, wild, out, back);
    return out;
  }
  for (const side of [-1, 1]) {
    const w = new THREE.Group();
    w.position.x = side * 0.034 * k;
    w.add(kind === 'feather' ? feathered(side, k) : fairy(side, k));
    g.add(w);
    out.sides.push(w);
  }
  return out;
}

// ---------------------------------------------------------------- on the feet

const side90 = M().makeRotationZ(PI / 2);

// What else running shoes from the shop have on each foot (the knee's group,
// the sole at -B.knee): gives their flames.
export function putShoeExtras(knee, { bolt, rocket, bouncy }, B, side, boltShape) {
  const f = B.foot;
  const g = new THREE.Group();
  g.position.y = -B.knee;
  g.scale.setScalar(f);
  knee.add(g);
  if (bolt) {
    const b = put(g, boltShape(), stuff(bolt, 'rubber'));
    b.position.set(side * 0.0385, 0.042, 0.02);
    b.scale.x = side;
  }
  // Springs of steel under the heel of a bouncy pair.
  if (bouncy) {
    put(g, geo('shoe-spring', () => joined([-1, 1].map((s) => [band(Array.from({ length: 60 }, (_, i) => {
      const a = (i / 59) * TAU * 3.5;
      return { p: [s * 0.017 + cos(a) * 0.0125, 0.003 + (i / 59) * 0.021, -0.03 + sin(a) * 0.0125], n: [cos(a), 0, sin(a)] };
    }), ringOf(0.0022, 7))]))), stuff('#d2d6db', 'steel'));
  }
  if (!rocket) return [];
  put(g, geo('shoe-cuff', () => joined([
    [lathe([[0.036, 0.074], [0.0435, 0.075], [0.046, 0.079], [0.046, 0.095], [0.0435, 0.099], [0.036, 0.1]], 32), M().makeTranslation(0, 0, 0.002)],
    [pillow(0.014, 0.02, 0.008, 0.6), M().makeTranslation(0, 0.066, -0.05)],
  ])), stuff('#c9cdd3', 'steel'));
  put(g, geo('shoe-nozzle', () => joined([[lathe([[0.004, 0.018], [0.011, 0.016], [0.011, 0.006], [0.009, 0.002], [0.013, -0.006], [0.019, -0.02], [0.0205, -0.028], [0.0175, -0.028], [0.008, -0.004]]), M().makeRotationX(-0.5).setPosition(0, 0.052, -0.066)]])), stuff('#54575d', 'iron'));
  const fire = jet(0.016, 0.13);
  fire.position.set(0, 0.03, -0.054);
  fire.rotation.x = -0.5;
  g.add(fire);
  return [fire];
}

// Roller skates: an aluminium plate and trucks under the boot, four cast
// wheels turning on their bearings, and a rubber stop at the toe. Gives the
// wheels, to roll about their own x.
export function putSkates(knee, { wheels, stopper, glow }, B) {
  const f = B.foot;
  const g = new THREE.Group();
  g.position.y = -B.knee;
  g.scale.setScalar(f);
  knee.add(g);
  const R = 0.022;
  const axle = -0.03;
  put(g, geo('skate-plate', () => joined([
    [pillow(0.026, 0.0035, 0.092, 0.5), M().makeTranslation(0, -0.005, 0.052)],
    ...[-0.012, 0.118].flatMap((z) => [
      [lathe([[0.02, -0.006], [0.017, -0.012], [0.0095, -0.02], [0.0085, -0.032], [0, -0.034]], 18), M().makeTranslation(0, 0, z)],
      [new THREE.CylinderGeometry(0.0034, 0.0034, 0.092, 10), M().makeTranslation(0, axle, z).multiply(side90)],
      [new THREE.CylinderGeometry(0.0075, 0.0085, 0.032, 14), M().makeTranslation(0, axle, z).multiply(side90)],
    ]),
    [new THREE.CylinderGeometry(0.006, 0.006, 0.02, 12), M().makeRotationX(0.75).setPosition(0, -0.01, 0.15)],
  ])), stuff('#c3c7cd', 'steel'));
  put(g, geo('skate-stop', () => joined([[lathe([[0, -0.012], [0.012, -0.012], [0.0165, -0.008], [0.017, 0.002], [0.013, 0.008], [0, 0.008]], 20), M().makeRotationX(0.75).setPosition(0, -0.019, 0.16)]])), stuff(stopper, 'rubber'));
  const tyre = geo('skate-wheel', () => joined([[lathe([[0.0125, -0.012], [0.0185, -0.0125], [0.0212, -0.0105], [R, -0.006], [R, 0.006], [0.0212, 0.0105], [0.0185, 0.0125], [0.0125, 0.012]], 30), side90]]));
  const hub = geo('skate-hub', () => joined([
    [lathe([[0.0035, -0.0105], [0.0085, -0.0105], [0.0085, -0.0085], [0.0125, -0.0085], [0.0125, 0.0085], [0.0085, 0.0085], [0.0085, 0.0105], [0.0035, 0.0105]], 20), side90],
    ...Array.from({ length: 6 }, (_, i) => [new THREE.SphereGeometry(0.0015, 6, 5), M().makeTranslation(0, cos((i / 6) * TAU) * 0.0105, sin((i / 6) * TAU) * 0.0105).premultiply(M().makeScale(12, 1, 1)), 0.5]),
  ]));
  const out = [];
  [-0.012, 0.118].forEach((z, i) =>
    [-1, 1].forEach((side, j) => {
      // (A toy's wheel is a cylinder laid on its side: it rolls about the same axis.)
      const wheel = new THREE.Group();
      wheel.position.set(side * 0.034, axle, z);
      const colour = wheels[(i * 2 + j) % wheels.length];
      const m = put(wheel, tyre, stuff(colour, 'plastic', glow ? { emissive: 1 } : {}));
      void m;
      put(wheel, hub, stuff('#d8dbdf', 'steel'));
      g.add(wheel);
      out.push(wheel);
    }),
  );
  return out;
}

// ---------------------------------------------------------------- in the hand

// A mug of coffee, of glazed stoneware (r: its radius, h: its height).
export function realMug(r, h, hole) {
  const g = new THREE.Group();
  put(g, geo(`mug|${r}`, () => joined([
    [lathe([[0, -h * 0.5], [r * 0.72, -h * 0.5], [r * 0.8, -h * 0.485], [r * 0.95, -h * 0.4], [r, -h * 0.25], [r, h * 0.45], [r * 0.985, h * 0.49], [r * 0.95, h * 0.5], [r * 0.9, h * 0.485], [r * 0.885, h * 0.42], [r * 0.88, -h * 0.36], [r * 0.5, -h * 0.42], [0, -h * 0.42]], 40), null],
    [band(through([[-r * 0.96, h * 0.3, 0], [-r * 1.5, h * 0.32, 0], [-r * 1.86, h * 0.05, 0], [-r * 1.55, -h * 0.25, 0], [-r * 0.96, -h * 0.28, 0]], 26).map((p) => ({ p: [p[0] * Math.sign(-hole), p[1], p[2]], n: [0, 0, 1] })), ringOf(1, 10).map(([x, y]) => [x * 0.0062, y * 0.0085])), null],
  ])), stuff('#e9e4d8', 'paint'));
  put(g, geo(`mug-band|${r}`, () => joined([[lathe([[r * 1.002, -h * 0.2], [r * 1.012, -h * 0.19], [r * 1.012, h * 0.02], [r * 1.002, h * 0.03]], 40), null]])), stuff('#2f6f73', 'paint'));
  const coffee = put(g, geo(`mug-coffee|${r}`, () => new THREE.CircleGeometry(r * 0.885, 28).rotateX(-PI / 2)), stuff('#2a1509', 'plastic'));
  coffee.position.y = h * 0.4;
  return g;
}
