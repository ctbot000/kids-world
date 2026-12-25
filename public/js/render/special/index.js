// The special bricks (shared/special.js) as the real things look: a brick
// cast in gold, five cut from jewels, and six of candy, with bites out of
// them. Many of a kind are drawn at once; what is alike in how they are lit is
// in brick.js, what gold and jewels are made of in precious.js, their shapes
// in shapes.js; and the candy ones are in candy.js and candy-shapes.js.
import * as THREE from '../../../vendor/three.module.js';
import { BITES, BLOCKS, GOLD_BRICK, SPECIAL } from '../../shared/blocks.js';
import { CHUNK } from '../../shared/world.js';
import { oven } from '../sweets/oven.js';
import { alone, brickDepth, drop, layOut, many, seen } from './brick.js';
import { brickKind, studKind } from './candy-shapes.js';
import { candyMaterial } from './candy.js';
import { goldMaterial, jewelMaterial } from './precious.js';
import { goldShape, goldStud, jewelShape, jewelStud } from './shapes.js';

export { brickStudio, lightBricks } from './brick.js';
export { gemTurns } from './precious.js';

const kept = new Map();
const keep = (name, make) => {
  if (!kept.has(name)) kept.set(name, make());
  return kept.get(name);
};
const shape = ({ index, normal, position }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
};

// How finely the candy ones are made. (Not FINE, as those are let go of when
// nobody has looked at them for a while.)
const CANDY = 0.9;
// The one shape in what the oven gives of a candy brick, whichever part it is.
const only = (parts) => parts && Object.values(parts)[0];

// How one is drawn: its body, the stud on it, and what they are of.
function looks(id) {
  const { key, special } = BLOCKS[id];
  if (special === 'candy') return { body: only(oven.now(brickKind(key, BITES), CANDY, 0)), stud: only(oven.now(studKind(key), CANDY, 0)), material: keep(key, () => candyMaterial(key)) };
  if (special === 'jewel') {
    const gem = key.replace('-brick', '');
    return { body: keep(`${gem} body`, () => shape(jewelShape(gem))), stud: keep('jewel stud', () => shape(jewelStud())), material: keep(gem, () => jewelMaterial(gem)) };
  }
  return { body: keep('gold body', () => shape(goldShape())), stud: keep('gold stud', () => shape(goldStud())), material: keep('gold', goldMaterial) };
}
const depth = () => keep('depth', brickDepth);

// Only the i-th ones of what layOut gave.
function some({ spot, lit }, which) {
  const out = { spot: new Float32Array(which.length * 4), lit: new Uint32Array(which.length * 12) };
  for (const [k, i] of which.entries()) {
    out.spot.set(spot.subarray(i * 4, i * 4 + 4), k * 4);
    out.lit.set(lit.subarray(i * 12, i * 12 + 12), k * 12);
  }
  return out;
}

// Those of one chunk.
class Bricks {
  constructor(group, sphere, { casts, made = null }) {
    this.group = group;
    this.sphere = sphere;
    this.casts = casts;
    this.meshes = [];
    this.near = true;
    // Whether the shader one is drawn with is made (made(mesh): it is asked
    // for by that): a long one, so nothing waits for it, and those it is for
    // are not drawn until it is.
    this.made = made;
    this.unmade = new Set();
    // The candy ones, of each kind: { id, cells, open (whether each has its
    // stud), laid, meshes, bitten }.
    this.candy = [];
  }

  add(base, material, spots, stud = false) {
    const g = many(base, spots);
    g.boundingSphere = this.sphere;
    const mesh = new THREE.Mesh(g, material);
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = true;
    mesh.castShadow = this.casts;
    mesh.customDepthMaterial = depth();
    mesh.userData.stud = stud;
    this.group.add(mesh);
    this.meshes.push(mesh);
    if (this.made && !this.made(mesh)) this.unmade.add(mesh);
    this.show(mesh);
    return mesh;
  }

  show(mesh) {
    mesh.visible = !this.unmade.has(mesh) && (!mesh.userData.stud || this.near);
  }

  remove(mesh) {
    mesh.removeFromParent();
    drop(mesh.geometry);
    this.unmade.delete(mesh);
    this.meshes.splice(this.meshes.indexOf(mesh), 1);
  }

  // Those of a kind: where they are, how each is lit, and which have a stud.
  put(id, cells, laid, open) {
    const kind = { id, laid, open, at: new Map(cells.map((c, i) => [c.join(','), i])), meshes: [], bitten: '' };
    this.whole(kind, new Map());
    if (BLOCKS[id].special !== 'candy') return;
    this.candy.push(kind);
    for (const studs of new Set(open)) this.next(kind, BITES, studs);
  }

  // The shape one of a kind will have after its next bite, in the oven ahead
  // of it.
  next({ id }, left, studs) {
    if (left) oven.get(brickKind(BLOCKS[id].key, left - 1, studs), CANDY, 0);
  }

  // The whole ones of a kind drawn: all but the `bitten` (by their number:
  // the shape of what is left of each).
  whole(kind, bitten) {
    for (const m of kind.meshes) this.remove(m);
    const { body, material, stud } = looks(kind.id);
    const rest = [...kind.at.values()].filter((i) => !bitten.has(i));
    kind.meshes = [];
    if (rest.length) kind.meshes.push(this.add(body, material, some(kind.laid, rest)));
    const topped = rest.filter((i) => kind.open[i]);
    if (topped.length) kind.meshes.push(this.add(stud, material, some(kind.laid, topped), true));
    for (const [i, base] of bitten) kind.meshes.push(this.add(base, material, some(kind.laid, [i])));
  }

  // Once a frame: the bites out of the candy ones, as `sweets` has them
  // (shared/sweets.js Sweets) at `now` (ms). One shows once its shape is out
  // of the oven.
  bite(sweets, now) {
    if (!this.candy.length || (!sweets.eaten.size && this.candy.every((k) => !k.bitten))) return;
    for (const kind of this.candy) {
      const { key } = BLOCKS[kind.id];
      const bitten = new Map();
      let sign = '';
      let ready = true;
      for (const cell of sweets.eaten.keys()) {
        const i = kind.at.get(cell);
        const left = i === undefined ? BITES : sweets.left(key, cell, now);
        if (left >= BITES) continue;
        const base = only(oven.get(brickKind(key, left, kind.open[i]), CANDY, 0));
        if (base) bitten.set(i, base);
        else ready = false;
        this.next(kind, left, kind.open[i]);
        sign += `${i}:${left} `;
      }
      if (!ready || sign === kind.bitten) continue;
      kind.bitten = sign;
      this.whole(kind, bitten);
    }
  }

  // Once a frame: whether their studs are near enough to be drawn, and those
  // whose shader is made by now.
  look(near) {
    for (const m of this.unmade) if (this.made(m)) this.unmade.delete(m);
    this.near = near;
    for (const m of this.meshes) this.show(m);
  }

  dispose() {
    while (this.meshes.length) this.remove(this.meshes[0]);
    this.candy = [];
  }
}

// All of them there are in a chunk of an island, drawn into `group`, or null
// for none. real: on a Real Island, where bricks have no studs and cast
// shadows as all blocks there do.
export function bricksIn(world, light, cx, cz, group, sphere, { real = false, made = null } = {}) {
  const { D, H, W, blocks } = world;
  const byKind = new Map();
  for (let x = cx * CHUNK; x < Math.min(W, (cx + 1) * CHUNK); x++) {
    for (let z = cz * CHUNK; z < Math.min(D, (cz + 1) * CHUNK); z++) {
      const col = (x * D + z) * H;
      for (let y = 0; y < H; y++) {
        const id = blocks[col + y];
        if (!SPECIAL[id]) continue;
        if (!byKind.has(id)) byKind.set(id, []);
        byKind.get(id).push([x, y, z]);
      }
    }
  }
  if (!byKind.size) return null;
  const visible = seen(world);
  const bricks = new Bricks(group, sphere, { casts: real, made });
  for (const [id, all] of byKind) {
    const cells = all.filter((c) => visible(...c));
    if (cells.length) bricks.put(id, cells, layOut(world, light, cells), cells.map(([x, y, z]) => !real && world.get(x, y + 1, z) === 0));
  }
  return bricks;
}

// Whether one can be drawn at once: a candy brick is baked first
// (sweets/oven.js), which this asks for.
export const brickReady = (id) => {
  const { key, special } = BLOCKS[id];
  return special !== 'candy' || [oven.get(brickKind(key, BITES), CANDY, 0), oven.get(studKind(key), CANDY, 0)].every(only);
};

// One on its own, for its picture (Renderer.portrait).
export function brickModel(id = GOLD_BRICK, { stud = true } = {}) {
  const group = new THREE.Group();
  const bricks = new Bricks(group, new THREE.Sphere(new THREE.Vector3(), 1.2), { casts: false });
  bricks.put(id, [[0, 0, 0]], alone(), [stud]);
  group.userData.dispose = () => bricks.dispose();
  return group;
}
