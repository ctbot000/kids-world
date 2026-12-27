// What is in people's hands as they work the snow of a Real Snow Island
// (pose.js says what and where: avatar.gear), hung on their bodies; a tool
// they only have with them (avatar.toolOut); and what would go where the
// pointer is: a mould, a carrot.
import * as THREE from '../../../../vendor/three.module.js';
import { ballShape } from './balls.js';
import { bitShape } from './bits.js';
import { ghost, moldShape, plastic, toolShape } from './tools.js';

const { max } = Math;

// How each is held by the hand when it is only carried along: how far up it
// from its own foot the hand is, and which way its y goes from there.
const CARRIED = {
  shovel: { up: 0.56, y: [-0.05, 0.97, -0.2], z: [0, 0.2, 1] },
  dig: { tool: 'trowel', up: 0, y: [0, -0.55, 0.84], z: [0, 1, 0] },
  pat: { tool: 'board', up: 0, y: [1, 0.12, 0], z: [0, -0.35, 0.94] },
  carve: { tool: 'knife', up: 0, y: [0, -0.5, 0.86], z: [0, 1, 0] },
  dye: { tool: 'bottle', up: -0.02, y: [0, 1, 0], z: [0, 0, 1] },
};

const [X, Y, Z, V, M] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];


// Turns something for its own y to go one way, and its z as near another as
// that lets it.
function facing(o, y, z) {
  Y.set(...y).normalize();
  Z.set(...z);
  Z.addScaledVector(Y, -Z.dot(Y));
  if (Z.lengthSq() < 1e-4) {
    Z.set(Math.abs(Y.x) < 0.8 ? 1 : 0, 0, Math.abs(Y.x) < 0.8 ? 0 : 1);
    Z.addScaledVector(Y, -Z.dot(Y));
  }
  Z.normalize();
  X.crossVectors(Y, Z);
  o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

export class Gear {
  // wood: the material of ready-made things (../index.js mats.wood); snow:
  // that of snow in hand (made.js madeMaterial, loose).
  constructor(wood, snow) {
    this.wood = wood;
    this.snow = snow;
    // Where a press would put something, drawn there.
    this.group = new THREE.Group();
    this.group.name = 'snow to be';
    this.shown = '';
  }

  // The mesh of that name among those in `group`: `make` it, if it is not
  // there; those not asked for this time are hidden after (tidy).
  mesh(group, name, make) {
    const { userData } = group;
    userData.n ??= new Map();
    const n = userData.n.get(name) ?? 0;
    userData.n.set(name, n + 1);
    const key = `${name}#${n}`;
    let m = group.children.find((o) => o.userData.key === key);
    if (!m) {
      m = make();
      m.userData.key = key;
      m.castShadow = m.receiveShadow = !m.material.transparent;
      group.add(m);
    }
    m.visible = true;
    m.scale.setScalar(1);
    m.quaternion.identity();
    return m;
  }

  tidy(group) {
    for (const m of group.children) {
      const [name, n] = m.userData.key.split('#');
      if (Number(n) >= (group.userData.n?.get(name) ?? 0)) m.visible = false;
    }
    group.userData.n?.clear();
    // (Not to keep every ball there ever was.)
    if (group.children.length > 24) for (const m of [...group.children]) if (!m.visible) group.remove(m);
  }

  // Dresses someone for what they are at.
  dress(a) {
    const out = a.gear?.length ? null : a.toolOut;
    let { snowGear: group } = a;
    if (!a.gear?.length && !out) {
      if (group) group.visible = false;
      return;
    }
    if (!group) {
      group = a.snowGear = new THREE.Group();
      group.name = 'at the snow';
    }
    // (A change of looks makes a new body.)
    if (group.parent !== a.body) a.body.add(group);
    group.visible = true;
    if (out) this.carried(a, group, out);
    else for (const g of a.gear) this[g.key]?.(group, g, a.size);
    this.tidy(group);
  }

  carried(a, group, { tool, more = 0, size = 1, colour = 0 }) {
    const hand = a.hands[1];
    hand.updateWorldMatrix(true, false);
    a.body.worldToLocal(hand.getWorldPosition(V));
    V.y -= 0.035 * a.build.hand;
    const p = V.toArray();
    if (tool === 'mold') {
      const { up } = moldShape(more);
      const s = (0.9 * size) / a.size;
      this.mold(group, { which: more, p: [p[0] + 0.02, p[1] - up * 1.25 * s, p[2] + 0.02], q: new THREE.Quaternion(1, 0, 0, 0), size: s, full: 0, fade: 1 });
      return;
    }
    if (tool === 'stick') {
      const m = this.mesh(group, `bit|${more}|${colour}`, () => new THREE.Mesh(bitShape(more, colour), this.wood));
      m.position.set(...p);
      m.scale.setScalar(size / a.size);
      facing(m, [0, 0.35, 0.94], [0, 0.94, -0.35]);
      return;
    }
    const c = CARRIED[tool];
    if (!c) return;
    const y = new THREE.Vector3(...c.y).normalize();
    this.tool(group, { tool: c.tool ?? tool, more, p: p.map((v, i) => v - y.getComponent(i) * c.up), y: c.y, z: c.z });
  }

  // ------------------------------------------------ what there may be

  // A handful, or what a shovel has on it.
  lump(group, { p, r, seed, wide = 1, y }) {
    if (r < 0.004) return;
    const m = this.mesh(group, `ball|${seed}`, () => new THREE.Mesh(ballShape(seed), this.snow));
    m.position.set(...p);
    if (y) facing(m, y, [0.1, 0.2, 1]);
    m.scale.set(r * wide, r * (y ? 0.72 : 0.85), r * wide);
  }

  ball(group, { p, r, seed, q, turn = 0 }, size) {
    const m = this.mesh(group, `ball|${seed}`, () => new THREE.Mesh(ballShape(seed), this.snow));
    m.position.set(...p);
    if (q) m.quaternion.set(...q);
    else m.quaternion.setFromAxisAngle(V.set(0.6, 0.64, 0.48), turn);
    m.scale.setScalar(r / size);
  }

  tool(group, { tool, more = 0, p, y, z, forward, size = 1 }) {
    const m = this.mesh(group, `tool|${tool}|${more}`, () => new THREE.Mesh(toolShape(tool, more), this.wood));
    m.position.set(...p);
    m.scale.setScalar(size);
    facing(m, y, z ?? forward ?? [0, 0, 1]);
  }

  // A mould and as much snow as there is in it: filled upside down, from its
  // closed end.
  mold(group, { which, p, q, size, full, fade }) {
    const { snow, shell, tall } = moldShape(which);
    if (fade > 0.3) {
      const m = this.mesh(group, `shell|${which}`, () => new THREE.Mesh(shell, plastic(which)));
      m.position.set(...p);
      m.quaternion.copy(q);
      m.scale.setScalar(size);
    }
    if (full < 0.04) return;
    const m = this.mesh(group, `cast|${which}`, () => new THREE.Mesh(snow, this.snow));
    m.quaternion.copy(q);
    m.scale.set(size, size * full, size);
    m.position.set(...p).add(V.set(0, tall * size * (1 - full), 0).applyQuaternion(q));
  }

  cast(group, { which, p, q, size }) {
    if (size < 0.03) return;
    const m = this.mesh(group, `cast|${which}`, () => new THREE.Mesh(moldShape(which).snow, this.snow));
    m.position.set(...p);
    m.quaternion.copy(q);
    m.scale.setScalar(size);
  }

  // ------------------------------------------------ what would be

  // Where the pointer would put something (js/snow/play.js spot): only its
  // likeness, or (`real`) it itself, held there already. null: nothing.
  preview(spot) {
    const { group } = this;
    group.visible = Boolean(spot);
    if (!spot) return;
    const at = spot.shown ?? [spot.x, spot.y, spot.z];
    let made;
    if (spot.which !== undefined) {
      const { shell, snow } = moldShape(spot.which);
      made = [this.mesh(group, `shell|${spot.which}`, () => new THREE.Mesh(shell, plastic(spot.which))), this.mesh(group, `ghost|${spot.which}`, () => new THREE.Mesh(asGhost(snow), ghost()))];
      made[1].scale.setScalar(0.985);
    } else {
      const { colour, kind, real } = spot;
      made = [this.mesh(group, `${real ? 'real' : 'ghost'}|${kind}|${colour}`, () => new THREE.Mesh(bitShape(kind, colour), real ? this.wood : ghost()))];
    }
    for (const m of made) {
      m.position.set(...at);
      m.quaternion.set(...spot.q);
      m.scale.multiplyScalar(max(0.01, spot.size));
    }
    this.tidy(group);
  }

  dispose() {
    this.group.removeFromParent();
  }
}

// The same shape with its normals where other materials look for them.
const ghosts = new WeakMap();
function asGhost(snow) {
  let g = ghosts.get(snow);
  if (!g) {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', snow.attributes.position);
    g.setAttribute('normal', snow.attributes.aLean.clone());
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setW(i, 0);
    g.setIndex(snow.index);
    g.boundingSphere = snow.boundingSphere;
    g.boundingBox = snow.boundingBox;
    ghosts.set(snow, g);
  }
  return g;
}

