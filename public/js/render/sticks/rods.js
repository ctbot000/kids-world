// The ten sticks of the Catching Sticks machine (stage.js): tubes of black
// foam, each a little bent in its own way, with a steel cap the machine's
// magnet holds. They hang, fall as anything falls, are held in a hand, or
// land on their ends, tip over, bounce and roll till they lie still.
import * as THREE from '../../../vendor/three.module.js';
import { ARC, BASKET_AT, PLACES, POST, RING, ROOM, STICK } from './plan.js';
import { thingMaterial } from './stuff.js';

export const G = 9.81;
// Where the middle of a hanging stick is, and where it is as its lower end
// meets the ring; and so how long it falls, in seconds.
export const HUNG_Y = ARC.low - 0.004 - STICK.long / 2;
const DOWN_Y = RING.high + STICK.long / 2;
export const FALL = Math.sqrt((2 * (HUNG_Y - DOWN_Y)) / G);

const rand = (seed) => {
  let s = Math.floor(seed * 7919 + 13) % 2147483647;
  return () => {
    s = (s * 16807 + 11) % 2147483647;
    return s / 2147483647;
  };
};

// One tube, its top end up: bent by `bow` (metres at the middle) towards x.
function tube(bow, seed) {
  const r = STICK.thick;
  const inner = r * 0.5;
  const L = STICK.long;
  const next = rand(seed);
  const [wob, at] = [next() * 0.35, next() * 6.28];
  const lean = (y) => {
    const t = (y / L) * 2;
    return [bow * (1 - t * t) * (1 + 0.25 * t), bow * wob * Math.sin(t * 2.4 + at) * (1 - t * t)];
  };
  // Down its side from the top, round the lower edge and up inside.
  const profile = [];
  const edge = 0.0016;
  for (let i = 0; i <= 2; i++) profile.push([r - edge + edge * Math.sin((i / 2) * (Math.PI / 2)), L / 2 - edge + edge * Math.cos((i / 2) * (Math.PI / 2))]);
  for (let i = 1; i < 18; i++) profile.push([r, L / 2 - edge - ((L - 2 * edge) * i) / 18]);
  for (let i = 0; i <= 2; i++) profile.push([r - edge + edge * Math.cos((i / 2) * (Math.PI / 2)), -L / 2 + edge - edge * Math.sin((i / 2) * (Math.PI / 2))]);
  profile.push([inner + 0.0012, -L / 2], [inner, -L / 2 + 0.0015], [inner * 0.98, -L / 2 + 0.05]);
  const S = 20;
  const pos = [];
  const index = [];
  for (const [q, y] of profile) {
    const [dx, dz] = lean(y);
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      pos.push(Math.cos(a) * q + dx, y, Math.sin(a) * q + dz);
    }
  }
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < S; i++) {
      const [p, q] = [j * S + i, j * S + ((i + 1) % S)];
      index.push(p, q, p + S, q, q + S, p + S);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion();

// What a loose stick meets.
const MID = POST.front - POST.deep / 2;
const [C, S] = [Math.cos(ROOM.turn), Math.sin(ROOM.turn)];
function push(p, r) {
  // Out of the floor and the ring, the post and the walls: how far (into v2),
  // or nothing.
  let hit = false;
  v2.set(0, 0, 0);
  const d = Math.hypot(p.x, p.z);
  if (p.y < r) {
    v2.y = r - p.y;
    hit = true;
  }
  if (d > RING.inner - r && d < RING.outer + r && p.y < RING.high + r) {
    const up = RING.high + r - p.y;
    const inn = d - (RING.inner - r);
    const out = RING.outer + r - d;
    const least = Math.min(up, inn, out);
    if (least === up) v2.y = Math.max(v2.y, up);
    else {
      const k = (least === inn ? -inn : out) / (d || 1);
      v2.x += p.x * k;
      v2.z += p.z * k;
    }
    hit = true;
  }
  const px = p.x;
  const pz = p.z - MID;
  const [hx, hz] = [POST.wide / 2 + r, POST.deep / 2 + r];
  if (p.y < POST.high && Math.abs(px) < hx && Math.abs(pz) < hz) {
    if (hx - Math.abs(px) < hz - Math.abs(pz)) v2.x += Math.sign(px || 1) * (hx - Math.abs(px));
    else v2.z += Math.sign(pz || 1) * (hz - Math.abs(pz));
    hit = true;
  }
  // (The walls, in the room's own measures.)
  const rx = p.x * C - p.z * S;
  const rz = p.x * S + p.z * C;
  let [ax, az] = [0, 0];
  if (rz < ROOM.back + 0.05 + r) az = ROOM.back + 0.05 + r - rz;
  if (rx < ROOM.left + r) ax = ROOM.left + r - rx;
  if (rx > ROOM.right - r) ax = ROOM.right - r - rx;
  if (ax || az) {
    v2.x += ax * C + az * S;
    v2.z += -ax * S + az * C;
    hit = true;
  }
  return hit;
}

export class Rod {
  constructor(i, { solid, blurred, cap, magnet }) {
    this.i = i;
    const next = rand(i * 3.7 + 1);
    this.bow = (0.003 + 0.011 * next()) * (next() < 0.5 ? -1 : 1);
    this.turn = next() * Math.PI * 2;
    this.group = new THREE.Group();
    this.geometry = tube(this.bow, i + 5);
    this.solid = solid;
    this.blurred = blurred;
    this.mesh = new THREE.Mesh(this.geometry, solid);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // Its cap, and the steel in it.
    this.cap = new THREE.Mesh(cap, magnet.cap);
    this.cap.position.y = STICK.long / 2 - 0.0005;
    this.steel = new THREE.Mesh(magnet.disc, magnet.steel);
    this.steel.position.y = STICK.long / 2 + 0.0012;
    this.group.add(this.mesh, this.cap, this.steel);
    this.p = this.group.position;
    this.q = this.group.quaternion;
    // Hanging, it is never quite plumb.
    this.plumb = new THREE.Quaternion().setFromEuler(new THREE.Euler((next() - 0.5) * 0.11, this.turn, (next() - 0.5) * 0.11));
    // Where it stands in the basket.
    const a = next() * Math.PI * 2;
    const b = (i % 2 ? 0.066 : 0.03) + next() * 0.02;
    const foot = new THREE.Vector3(Math.cos(a) * b, 0.02, Math.sin(a) * b);
    const c = a + (next() - 0.5) * 1.8;
    const brim = new THREE.Vector3(Math.cos(c) * 0.112, BASKET_AT.high, Math.sin(c) * 0.112);
    const way = brim.sub(foot).normalize();
    this.stowed = { p: foot.addScaledVector(way, STICK.long / 2).add(new THREE.Vector3(BASKET_AT.x, 0, BASKET_AT.z)), q: new THREE.Quaternion().setFromUnitVectors(UP, way).multiply(q1.setFromAxisAngle(UP, this.turn)) };
    this.spare = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.stow();
  }

  place() {
    return PLACES[this.i];
  }

  // Where its middle hangs, from the magnet.
  hungAt(out) {
    const { x, y, z } = PLACES[this.i];
    v1.set(0, -STICK.long / 2 - 0.002, 0).applyQuaternion(this.plumb);
    return out.set(x, y + 0.006, z).add(v1);
  }

  stow() {
    this.mode = 'basket';
    this.p.copy(this.stowed.p);
    this.q.copy(this.stowed.q);
    this.blur(0);
  }

  hang() {
    this.mode = 'hung';
    this.hungAt(this.p);
    this.q.copy(this.plumb);
    this.blur(0);
  }

  // Off somewhere through the air, in secs: to its place, or to the basket.
  fly(now, to, secs, wait = 0, high = 0.25) {
    Object.assign(this, { mode: 'fly', to, flyAt: now + wait, flySecs: secs, high });
    this.fromP = this.p.clone();
    this.fromQ = this.q.clone();
    this.blur(0);
  }

  // Let go of at `now`, after the light over it has blinked for `tell` secs.
  drop(now, tell) {
    this.hang();
    this.mode = 'fall';
    this.offAt = now + tell;
    this.fallP = this.p.clone();
  }

  // How high its middle is at `now`, falling freely.
  heightAt(now) {
    const t = Math.max(0, now - this.offAt);
    return this.fallP.y - 0.5 * G * t * t;
  }

  // In a hand, which moves it (player.js).
  held() {
    this.mode = 'held';
    this.blur(0);
  }

  // Loose, going as it was (v: along, w: turning).
  loose(v = null, w = null) {
    this.mode = 'loose';
    if (v) this.v.copy(v);
    if (w) this.w.copy(w);
    this.still = 0;
    this.blur(0);
    // As two heavy ends with a stiff stick between them.
    const r = STICK.thick;
    const along = v1.copy(UP).applyQuaternion(this.q);
    const half = STICK.long / 2 - r;
    this.a = { p: this.p.clone().addScaledVector(along, half), v: new THREE.Vector3() };
    this.b = { p: this.p.clone().addScaledVector(along, -half), v: new THREE.Vector3() };
    for (const e of [this.a, this.b]) e.v.copy(this.v).add(v2.copy(this.w).cross(v3.copy(e.p).sub(this.p)));
    this.axis = along.clone();
    this.rolled = 0;
  }

  // Drawn as a camera sees it at speed (metres gone by while its shutter is open).
  blur(far) {
    const moving = far > 0.004;
    const material = moving ? this.blurred[this.i] : this.solid;
    if (this.mesh.material !== material) {
      this.mesh.material = material;
      this.cap.visible = this.steel.visible = !moving;
    }
    this.mesh.scale.y = moving ? (STICK.long + far) / STICK.long : 1;
    if (moving) material.userData.blur.value.set(far, STICK.long + far);
  }

  update(now, dt) {
    if (this.mode === 'fly') {
      const t = Math.min(1, Math.max(0, (now - this.flyAt) / this.flySecs));
      const up = this.to === 'hung';
      const e = up ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t);
      const end = up ? this.hungAt(v3) : v3.copy(this.stowed.p);
      this.p.lerpVectors(this.fromP, end, e);
      this.p.y += Math.sin(e * Math.PI) * this.high;
      this.q.slerpQuaternions(this.fromQ, up ? this.plumb : this.stowed.q, e);
      if (t >= 1) {
        if (up) this.hang();
        else this.stow();
        this.landed?.(this);
      }
      return;
    }
    if (this.mode === 'fall') {
      const t = now - this.offAt;
      if (t < 0) {
        // (The magnet about to let go: it shivers.)
        const k = Math.min(1, (now - this.toldAt) * 6) * 0.0011;
        this.p.copy(this.fallP);
        this.p.x += Math.sin(now * 95) * k;
        this.p.z += Math.cos(now * 83) * k;
        return;
      }
      this.p.set(this.fallP.x, this.heightAt(now), this.fallP.z);
      this.blur(Math.min(0.14, G * t * 0.016));
      if (this.p.y <= DOWN_Y) {
        this.p.y = DOWN_Y;
        const next = rand(this.i + now * 31);
        // (Onto one end, a little aslant, so it tips one way or another.)
        const away = Math.atan2(this.p.x, this.p.z) + (next() - 0.5) * 2.4;
        this.loose(v1.set(Math.sin(away) * 0.25, -G * t, Math.cos(away) * 0.25), v2.set(Math.cos(away) * (1.5 + next() * 2.5), (next() - 0.5) * 6, -Math.sin(away) * (1.5 + next() * 2.5)));
        this.landed?.(this);
      }
      return;
    }
    if (this.mode === 'loose') this.tumble(dt);
  }

  tumble(dt) {
    if (this.still > 0.35) return;
    const r = STICK.thick;
    const long = STICK.long - 2 * r;
    const n = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / n;
    const { a, b } = this;
    const [pa, pb] = [this.pa ??= new THREE.Vector3(), this.pb ??= new THREE.Vector3()];
    let touching = false;
    for (let s = 0; s < n; s++) {
      for (const e of [a, b]) e.v.y -= G * h;
      pa.copy(a.p);
      pb.copy(b.p);
      a.p.addScaledVector(a.v, h);
      b.p.addScaledVector(b.v, h);
      let hitA = 0;
      let hitB = 0;
      const fast = Math.min(a.v.y, b.v.y);
      for (let k = 0; k < 5; k++) {
        const t = k / 4;
        v1.lerpVectors(a.p, b.p, t);
        if (!push(v1, r)) continue;
        // (Shared out between its ends, the nearer one more.)
        const m = 1 / ((1 - t) * (1 - t) + t * t);
        a.p.addScaledVector(v2, (1 - t) * m);
        b.p.addScaledVector(v2, t * m);
        hitA = Math.max(hitA, 1 - t);
        hitB = Math.max(hitB, t);
      }
      v1.subVectors(b.p, a.p);
      const d = v1.length();
      v1.multiplyScalar((d - long) / d / 2);
      a.p.add(v1);
      b.p.sub(v1);
      for (const [e, was, hit] of [[a, pa, hitA], [b, pb, hitB]]) {
        const vy = e.v.y;
        e.v.subVectors(e.p, was).divideScalar(h);
        if (!hit) continue;
        touching = true;
        // Foam on carpet: a low bounce, and it drags.
        if (vy < -0.5) e.v.y = Math.max(e.v.y, -vy * 0.34 * hit);
        const drag = Math.exp(-h * (fast < -1 ? 18 : 2.6) * hit);
        // (Across itself it rolls, along itself it rubs.)
        v2.subVectors(a.p, b.p).setY(0).normalize();
        const along = e.v.x * v2.x + e.v.z * v2.z;
        const rub = along * (1 - Math.exp(-h * 9 * hit));
        e.v.x = (e.v.x - v2.x * rub) * drag;
        e.v.z = (e.v.z - v2.z * rub) * drag;
      }
    }
    this.p.addVectors(a.p, b.p).multiplyScalar(0.5);
    const axis = v1.subVectors(a.p, b.p).normalize();
    this.q.premultiply(q1.setFromUnitVectors(this.axis, axis)).normalize();
    this.axis.copy(axis);
    if (touching && Math.abs(axis.y) < 0.5) {
      // It rolls as it goes sideways.
      const side = v2.crossVectors(UP, axis).normalize();
      const going = ((a.v.x + b.v.x) * side.x + (a.v.z + b.v.z) * side.z) / 2;
      this.q.premultiply(q1.setFromAxisAngle(axis, (going * dt) / r)).normalize();
    }
    const quick = Math.max(a.v.length(), b.v.length());
    this.still = quick < 0.05 ? this.still + dt : 0;
  }

  // Its two ends, for the shadow under it.
  ends(a, b) {
    v1.copy(UP).applyQuaternion(this.q).multiplyScalar(STICK.long / 2 - STICK.thick);
    a.copy(this.p).add(v1);
    b.copy(this.p).sub(v1);
  }
}

export function makeRods(scene) {
  const solid = thingMaterial('foam', { color: '#1d1d1f', rough: 1.5, shine: 0.45, side: THREE.DoubleSide });
  const blurred = Array.from({ length: PLACES.length }, () => {
    const m = thingMaterial('foam', { color: '#1d1d1f', rough: 1.5, shine: 0.45, transparent: true, depthWrite: false });
    const blur = { value: new THREE.Vector2(0.1, 0.5) };
    m.userData.blur = blur;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (shader, gl) => {
      before(shader, gl);
      shader.uniforms.uBlur = blur;
      // (Each end is only there for some of the time the shutter is open.)
      shader.fragmentShader = `uniform vec2 uBlur;\n${shader.fragmentShader}`.replace('#include <alphatest_fragment>', `diffuseColor.a *= clamp((0.5 - abs(vOwn.y) / ${STICK.long.toFixed(3)}) * uBlur.y / uBlur.x, 0.0, 1.0);\n#include <alphatest_fragment>`);
    };
    m.customProgramCacheKey = () => 'sticks-blurred';
    return m;
  });
  const cap = new THREE.CylinderGeometry(STICK.thick * 0.98, STICK.thick * 1.0, 0.004, 24);
  const disc = new THREE.CylinderGeometry(0.0085, 0.0085, 0.003, 20);
  const magnet = { disc, cap: new THREE.MeshStandardMaterial({ color: '#77797c', roughness: 0.7 }), steel: new THREE.MeshStandardMaterial({ color: '#c9cbd0', roughness: 0.3, metalness: 1 }) };
  const rods = PLACES.map((_, i) => new Rod(i, { solid, blurred, cap, magnet }));
  for (const r of rods) scene.add(r.group);
  return {
    rods,
    dispose() {
      for (const r of rods) {
        r.group.removeFromParent();
        r.geometry.dispose();
      }
      for (const x of [solid, ...blurred, cap, disc, magnet.cap, magnet.steel]) x.dispose();
    },
  };
}
