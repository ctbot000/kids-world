// The race course of a Dragon Race Island (shared/skyrace.js), as you see it:
// rings woven of willow, each held up in the air by two paper sky lanterns,
// with lanterns on it and long ribbons blowing off it. The one to fly through
// next glows, and while you are up on a dragon a gilded arrow in front of you
// points the way to it. And, going fast, the wind past you.
import * as THREE from '../../vendor/three.module.js';
import { GATE_R } from '../shared/skyrace.js';
import { stuff } from './life/body.js';
import { joined, sheet } from './life/forms.js';
import { solid, tube } from './life/pelt.js';

const { cos, min, max, PI, sin } = Math;
const TAU = PI * 2;
const plain = (color, name, o = {}) => stuff(color, name, { painted: false, ...o });
// The ribbons, two by two, gate after gate.
const DYES = ['#d8402f', '#f0b92e', '#2f7fb8', '#e8e2d0', '#3f9a6c'];
const STREAKS = 46;

// The ring, facing along z: three withies wound round each other, bound every
// so often.
function ringShape() {
  const strand = (k) => (t) => {
    const a = t * TAU;
    const b = a * 9 + (k / 3) * TAU;
    const r = GATE_R + cos(b) * 0.13;
    return [cos(a) * r, sin(a) * r, sin(b) * 0.13];
  };
  const bands = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    const g = new THREE.TorusGeometry(0.235, 0.045, 8, 18);
    g.deleteAttribute('uv');
    g.rotateY(PI / 2);
    g.rotateZ(a + PI / 2);
    g.translate(cos(a) * GATE_R, sin(a) * GATE_R, 0);
    return g;
  });
  return { withies: solid.join([0, 1, 2].map((k) => tube(strand(k), 0.115, 0.115, 220, 7))), bands: solid.join(bands) };
}
// What holds it up: the two sky lanterns' ropes, and the frame of each.
const UP = [-1, 1].map((s) => [s * 2.3, 6.1, 0]);
const ropes = () => solid.join(UP.flatMap(([x, y]) => [-0.42, 0.42].map((d) => tube((t) => [x * (0.92 + 0.08 * t) + d * t, 3.55 + (y - 1.02 - 3.55) * t, 0], 0.028, 0.028, 6, 6))));
// A tall bag of paper in eight gores, narrow and open underneath, a dome on
// top: lit from inside by the flame under it, brightest down there, its seams
// dark.
const paper = () => joined(UP.map(([x, y, z]) => [sheet(96, 26, (u, v) => {
  const a = u * TAU;
  const wide = v < 0.72 ? 0.46 + 0.4 * (v / 0.72) ** 0.8 : 0.86 * Math.sqrt(max(0, 1 - ((v - 0.72) / 0.28) ** 2));
  const r = wide * (0.93 + 0.07 * Math.abs(sin(a * 4)) ** 0.6);
  return [x + cos(a) * r, y - 1.05 + v * 2.2, z + sin(a) * r];
}, {
  tint: (u, v) => {
    const seam = 1 - 0.45 * max(0, 1 - Math.abs(sin(u * TAU * 4)) * 7) - 0.2 * max(0, 1 - Math.abs(v - 0.72) * 40);
    const k = min(1, max(0, v * 1.15)) ** 0.8;
    return [1, 0.86 - 0.56 * k, 0.5 - 0.42 * k].map((c) => c * seam * (1.05 - 0.32 * k));
  },
})]));
// Round the mouth of each, a hoop with two wires across it, and its flame.
const hoops = () => solid.join(UP.flatMap(([x, y, z]) => [
  tube((t) => [x + cos(t * TAU) * 0.46, y - 1.05, z + sin(t * TAU) * 0.46], 0.026, 0.026, 40, 7),
  tube((t) => [x - 0.45 + 0.9 * t, y - 1.05, z], 0.012, 0.012, 4, 5),
  tube((t) => [x, y - 1.05, z - 0.45 + 0.9 * t], 0.012, 0.012, 4, 5),
]));
const flames = () => solid.join(UP.map(([x, y, z]) => tube((t) => [x, y - 1.06 + 0.36 * t, z], 0.11, 0.012, 8, 10)));
const lamps = () => solid.join(Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * TAU + PI / 6;
  return solid.ball([cos(a) * (GATE_R - 0.42), sin(a) * (GATE_R - 0.42), 0], [0.17, 0.21, 0.17]);
}));
// A ribbon, hanging from where it is tied and blown back along -z.
const ribbon = () => sheet(3, 26, (u, v) => {
  const w = 0.42 * (1 - 0.25 * v);
  return [(u - 0.5) * w + 0.12 * sin(v * 7), -2.6 * v - 0.18 * sin(v * 9), -2.1 * v ** 1.4 + 0.22 * sin(v * 11)];
});
// A gilded arrow, round and stout, to be read from any side: along +z.
const arrowShape = () => {
  const turned = (list) => {
    const g = new THREE.LatheGeometry(list.map(([r, y]) => new THREE.Vector2(r, y)), 24);
    g.deleteAttribute('uv');
    g.rotateX(PI / 2);
    return g;
  };
  const fins = [0, 1, 2].map((k) => {
    const g = new THREE.BoxGeometry(0.035, 0.26, 0.3);
    g.deleteAttribute('uv');
    g.translate(0, 0.15, -0.52);
    g.rotateZ((k / 3) * TAU);
    return g;
  });
  return solid.join([turned([[0.001, -0.66], [0.07, -0.64], [0.075, 0.12], [0.001, 0.12]]), turned([[0.001, 0.1], [0.27, 0.08], [0.29, 0.13], [0.001, 0.72]]), ...fins]);
};
// The glow round a ring: bright on it and fading away either side of it.
function haloShape() {
  const g = new THREE.RingGeometry(GATE_R - 1.5, GATE_R + 1.5, 96, 12);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const d = Math.abs(Math.hypot(p.getX(i), p.getY(i)) - GATE_R) / 1.5;
    c.fill(max(0, 1 - d) ** 2.6, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// A soft round light, to be seen from far off.
let softMap = null;
function softLight(color, opacity) {
  if (!softMap) {
    const n = 64;
    const data = new Uint8Array(n * n * 4).fill(255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[(y * n + x) * 4 + 3] = 255 * max(0, 1 - Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2) ** 2.4;
    softMap = new THREE.DataTexture(data, n, n);
    Object.assign(softMap, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.renderOrder = 3;
  s.raycast = () => {};
  return s;
}

const Z = new THREE.Vector3(0, 0, 1);
const UPWARD = new THREE.Vector3(0, 1, 0);
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const q2 = new THREE.Quaternion();
const v3 = new THREE.Vector3();
const w3 = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

export class SkyCourseView {
  constructor(course) {
    this.course = course;
    this.group = new THREE.Group();
    this.time = 0;
    this.shapes = [];
    const { gates } = course;
    const n = gates.length;
    const shape = (g) => (this.shapes.push(g), g);
    const { withies, bands } = ringShape();
    const many = (g, mat, count = n, shadow = true) => {
      const m = new THREE.InstancedMesh(shape(g), mat, count);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.raycast = () => {};
      this.group.add(m);
      return m;
    };
    this.rings = [
      many(withies, plain('#8a6236', 'wood')),
      many(bands, plain('#e0cfa4', 'cloth')),
      many(ropes(), plain('#b59a6a', 'cloth')),
      many(paper(), stuff('#ffc48a', 'cloth', { side: THREE.DoubleSide, glow: 0.16 })),
      many(hoops(), plain('#6d4a2a', 'wood')),
      many(flames(), plain('#ffd27a', 'cloth', { glow: 4 }), n, false),
      many(lamps(), plain('#ffbe5e', 'cloth', { glow: 3.2 }), n, false),
    ];
    // The way through each: level, whichever way the course climbs there.
    this.poses = gates.map((g) => {
      const flat = Math.hypot(g.tx, g.tz) || 1;
      return { at: new THREE.Vector3(g.x, g.y, g.z), turn: new THREE.Quaternion().setFromUnitVectors(Z, v3.set(g.tx / flat, 0, g.tz / flat)), phase: g.s * 0.7 };
    });
    // Two ribbons a gate, tied either side of it.
    this.ribbons = many(ribbon(), plain('#ffffff', 'cloth', { side: THREE.DoubleSide }), n * 2);
    const c = new THREE.Color();
    for (let i = 0; i < n * 2; i++) this.ribbons.setColorAt(i, c.set(DYES[(i >> 1) % DYES.length]));
    // The glow of the next gate, and (fainter) of the one after.
    this.halos = [1, 0.3].map((o) => {
      const m = new THREE.Mesh(shape(haloShape()), new THREE.MeshBasicMaterial({ color: '#ffc94a', vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.renderOrder = 3;
      m.raycast = () => {};
      m.userData.o = o;
      this.group.add(m);
      return m;
    });
    this.beacon = softLight('#ffcf6a', 0.22);
    this.beacon.scale.setScalar(13);
    this.group.add(this.beacon);
    this.arrow = new THREE.Mesh(shape(arrowShape()), plain('#ffc53d', 'gem', { glow: 0.7 }));
    this.arrow.raycast = () => {};
    this.arrow.visible = false;
    this.group.add(this.arrow);
    // The wind past you: short faint lines, in a tube round the camera.
    const pos = new Float32Array(STREAKS * 6);
    const g = shape(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.streaks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    this.streaks.frustumCulled = false;
    this.streaks.raycast = () => {};
    this.streaks.visible = false;
    this.group.add(this.streaks);
    this.specks = Array.from({ length: STREAKS }, () => ({ a: Math.random() * TAU, r: 2.6 + Math.random() * 6, z: Math.random() }));
    this.passed = -1;
    this.flash = 0;
    this.sway(0);
  }

  // Each gate hanging in the wind.
  sway() {
    const t = this.time;
    this.poses.forEach((p, i) => {
      v3.copy(p.at);
      v3.y += 0.16 * sin(t * 0.8 + p.phase);
      q.copy(p.turn).multiply(q2.setFromAxisAngle(Z, 0.035 * sin(t * 0.62 + p.phase * 2)));
      m4.compose(v3, q, ONE);
      for (const r of this.rings) r.setMatrixAt(i, m4);
      for (const s of [0, 1]) {
        const a = s ? PI * 0.12 : PI * 0.88;
        w3.set(cos(a) * GATE_R, sin(a) * GATE_R, 0).applyQuaternion(q).add(v3);
        q2.setFromEuler(EULER.set(0.22 * sin(t * 1.9 + p.phase + s), 0.4 * sin(t * 1.1 + p.phase * 3 + s * 2), 0.1 * sin(t * 1.4 + s)));
        m4.compose(w3, q2.premultiply(q), ONE);
        this.ribbons.setMatrixAt(i * 2 + s, m4);
      }
    });
    for (const r of [...this.rings, this.ribbons]) r.instanceMatrix.needsUpdate = true;
  }

  // Someone went through gate i: it flashes.
  through(i) {
    this.passed = i;
    this.flash = 1;
  }

  // next: the gate you are after (or -1, nobody up on a dragon here); rider:
  // { x, y, z, vx, vy, vz } of the dragon you are on, in the air, or null.
  update(dt, { next = -1, rider = null, camera }) {
    this.time += dt;
    this.sway();
    this.flash = max(0, this.flash - dt * 1.6);
    const n = this.poses.length;
    const beat = 0.5 + 0.5 * sin(this.time * 4.2);
    this.halos.forEach((h, k) => {
      const i = k === 0 && this.flash > 0.45 ? this.passed : next < 0 ? -1 : (next + k) % n;
      h.visible = i >= 0;
      if (i < 0) return;
      const p = this.poses[i];
      const big = k === 0 && this.flash > 0.45 ? 1 + (1 - this.flash) * 0.9 : 1 + 0.02 * beat;
      h.position.copy(p.at);
      h.quaternion.copy(p.turn);
      h.scale.set(big, big, 1);
      h.material.opacity = h.userData.o * (0.65 + 0.35 * beat);
    });
    this.beacon.visible = next >= 0;
    if (next >= 0) this.beacon.position.copy(this.poses[next].at);
    // (Up close it would only be in the way.)
    if (next >= 0 && rider) this.beacon.material.opacity = 0.22 * min(1, max(0, (this.poses[next].at.distanceTo(v3.set(rider.x, rider.y, rider.z)) - 6) / 22));
    this.point(dt, next, rider, camera);
    this.wind(dt, rider, camera);
  }

  // The arrow, over your dragon's head: it turns to the next gate while that
  // is off to one side or behind you, and goes once you have it in front.
  point(dt, next, rider, camera) {
    const a = this.arrow;
    const far = next >= 0 && rider ? v3.copy(this.poses[next].at).sub(w3.set(rider.x, rider.y + 1, rider.z)).length() : 0;
    const e = camera?.matrixWorld.elements;
    const ahead = far && e ? -(v3.x * e[8] + v3.y * e[9] + v3.z * e[10]) / far : -1;
    const on = far > 9 && ahead < (a.visible ? 0.95 : 0.9);
    a.scale.setScalar(max(0.001, min(1, (a.visible ? a.scale.x : 0.001) + (on ? dt : -dt) * 5)));
    a.visible = Boolean(rider) && (on || a.scale.x > 0.01);
    if (!a.visible) return;
    a.position.set(rider.x, rider.y + 3.7 + 0.08 * sin(this.time * 3), rider.z);
    m4.lookAt(v3.setLength(1), w3.set(0, 0, 0), UPWARD);
    q.setFromRotationMatrix(m4);
    a.quaternion.slerp(q, min(1, dt * 9));
  }

  wind(dt, rider, camera) {
    const v = rider ? Math.hypot(rider.vx, rider.vy, rider.vz) : 0;
    const k = min(1, max(0, (v - 12.5) / 8));
    const mat = this.streaks.material;
    mat.opacity += (k * 0.2 - mat.opacity) * min(1, dt * 4);
    this.streaks.visible = mat.opacity > 0.01 && Boolean(camera);
    if (!this.streaks.visible) return;
    if (v > 1) this.way = (this.way ?? new THREE.Vector3()).set(rider.vx, rider.vy, rider.vz).divideScalar(v);
    if (!this.way) return;
    const across = v3.crossVectors(this.way, UPWARD).normalize();
    const over = w3.crossVectors(across, this.way);
    const pos = this.streaks.geometry.attributes.position;
    this.specks.forEach((s, i) => {
      s.z -= (dt * (v + 6)) / 34;
      if (s.z < 0) Object.assign(s, { z: 1, a: Math.random() * TAU, r: 2.6 + Math.random() * 6 });
      const [cx, cy] = [cos(s.a) * s.r, sin(s.a) * s.r];
      const long = 0.4 + k * 0.9;
      for (const e of [0, 1]) {
        const d = s.z * 34 - 6 + e * long;
        pos.setXYZ(i * 2 + e, camera.position.x + across.x * cx + over.x * cy + this.way.x * d, camera.position.y + across.y * cx + over.y * cy + this.way.y * d, camera.position.z + across.z * cx + over.z * cy + this.way.z * d);
      }
    });
    pos.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    for (const g of this.shapes) g.dispose();
    for (const m of [...this.rings, this.ribbons]) m.dispose();
    for (const h of this.halos) h.material.dispose();
    this.streaks.material.dispose();
    this.beacon.material.dispose();
  }
}
const EULER = new THREE.Euler();
