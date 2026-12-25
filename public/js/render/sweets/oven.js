// Bakes the real sweets (recipes.js) while the game goes on: in a worker, as
// a fine one takes a few hundredths of a second and more on a tablet, and
// walking past a table of them would stutter. A sweet asked for is out of the
// oven a few frames later. Where there can be no worker they are baked here,
// one a frame.
//
// Every sweet of a kind on the page shares what came out for it: only how
// many pieces of it are left is its own.
import * as THREE from '../../../vendor/three.module.js';
import { bake, FINE, PARTS } from './recipes.js';

// How many are kept at most, once they are not being looked at (ms ago): a fine
// one takes a couple of megabytes, a coarse one a few hundred kilobytes, and
// they are soon baked again.
const FINE_KEPT = 6;
const COARSE_KEPT = 30;
const LOOKED_AT = 5000;

// A corner's numbers by name: how many there are, and whether they are bytes
// standing for 0 to 1.
const CORNERS = { position: [3], normal: [3], color: [3], finish: [4, true], micro: [4, true] };

// One kind of sweet at one fineness.
class Batch {
  constructor(kind, q) {
    this.kind = kind;
    this.q = q;
    // By part: { corners, index, runs }, once it is out of the oven.
    this.parts = null;
    // By how many pieces are left: how light each corner is, by part, and
    // its shapes, by part.
    this.light = new Map();
    this.shapes = new Map();
    this.used = 0;
  }

  out({ left, light, parts }) {
    if (parts && !this.parts) {
      this.parts = {};
      for (const part of PARTS) {
        const p = parts[part];
        if (!p) continue;
        const corners = {};
        for (const [name, [size, bytes = false]] of Object.entries(CORNERS)) corners[name] = new THREE.BufferAttribute(p[name], size, bytes);
        this.parts[part] = { corners, index: new THREE.BufferAttribute(p.index, 1), runs: p.runs };
      }
    }
    if (!this.parts) return;
    const lit = {};
    for (const part of Object.keys(this.parts)) if (light[part]) lit[part] = new THREE.BufferAttribute(light[part], 1, true);
    this.light.set(left, lit);
    // (Shown already in the light of another number of them left.)
    for (const [part, g] of Object.entries(this.shapes.get(left) ?? {})) if (lit[part]) g.setAttribute('ao', lit[part]);
  }

  // Its shapes with `left` pieces of it there, by part, only those it has any
  // of, or null while it is in the oven. Until the light on it with just
  // that many left is worked out, they are lit as with some other number.
  shape(left) {
    if (!this.parts) return null;
    let s = this.shapes.get(left);
    if (s) return s;
    s = {};
    const light = this.light.get(left) ?? this.light.values().next().value;
    for (const [part, { corners, index, runs }] of Object.entries(this.parts)) {
      const [first, count] = runs[Math.min(left, runs.length - 1)];
      if (!count) continue;
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(corners)) g.setAttribute(name, a);
      if (light[part]) g.setAttribute('ao', light[part]);
      g.setIndex(index);
      g.setDrawRange(first, count);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 0.9);
      s[part] = g;
    }
    this.shapes.set(left, s);
    return s;
  }

  dispose() {
    for (const s of this.shapes.values()) for (const g of Object.values(s)) g.dispose();
  }
}

export class Oven {
  constructor() {
    this.batches = new Map();
    // What has been ordered and is not out yet, by its key, in order.
    this.orders = new Map();
    // The worker, false where there is none, and null till it is wanted.
    this.worker = null;
  }

  batch(kind, q) {
    const key = `${kind}|${q}`;
    let b = this.batches.get(key);
    if (!b) this.batches.set(key, (b = new Batch(kind, q)));
    b.used = performance.now();
    return b;
  }

  // The shapes of a sweet with `left` pieces of it there, by part, or null
  // while it is in the oven: ask again next frame.
  get(kind, q, left) {
    const b = this.batch(kind, q);
    if (!b.light.has(left)) this.order(b, left);
    return b.shape(left);
  }

  // The same, at once, however long that takes.
  now(kind, q, left) {
    const b = this.batch(kind, q);
    if (!b.light.has(left)) b.out(bake(kind, q, left, !b.parts));
    return b.shape(left);
  }

  order(b, left) {
    const key = `${b.kind}|${b.q}|${left}`;
    if (this.orders.has(key)) return;
    const whole = !b.parts && ![...this.orders.values()].some((o) => o.whole && o.kind === b.kind && o.q === b.q);
    const order = { kind: b.kind, q: b.q, left, whole };
    this.orders.set(key, order);
    if (this.worker === null) this.start();
    if (this.worker) this.worker.postMessage(order);
  }

  start() {
    this.worker = false;
    if (typeof Worker === 'undefined' || typeof document === 'undefined') return;
    try {
      const worker = new Worker(new URL('./oven-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => this.out(data);
      // (It never started, or fell over: what is ordered is baked here instead.)
      worker.onerror = (e) => {
        e.preventDefault?.();
        worker.terminate();
        this.worker = false;
      };
      this.worker = worker;
    } catch {
      // (No workers of this kind in an old browser.)
    }
  }

  out({ kind, q, ...baked }) {
    this.orders.delete(`${kind}|${q}|${baked.left}`);
    this.batches.get(`${kind}|${q}`)?.out(baked);
    this.clearOut(q);
  }

  // Once a frame: with no worker, the next one ordered is baked.
  stoke() {
    if (this.worker || !this.orders.size) return;
    const { kind, q, left } = this.orders.values().next().value;
    const parts = this.batches.get(`${kind}|${q}`)?.parts;
    this.out({ kind, q, ...bake(kind, q, left, !parts) });
  }

  clearOut(q) {
    const now = performance.now();
    const all = [...this.batches.values()].filter((b) => b.q === q).sort((a, b) => b.used - a.used);
    for (const b of all.slice(q === FINE ? FINE_KEPT : COARSE_KEPT)) {
      if (now - b.used < LOOKED_AT) continue;
      b.dispose();
      this.batches.delete(`${b.kind}|${b.q}`);
    }
  }
}

// The one oven there is, for everywhere on the page a sweet is drawn.
export const oven = new Oven();
