// The real sweets (shared/sweets.js, blocks.js SWEETS), made as the real
// things look and not of boxes: donuts and cakes, candy and ices, each on its
// plate, eaten a piece at a time. The real food and kitchen things
// (shared/food.js) are drawn as they are.
//
// How they are made is in recipes.js, what they are made of in glaze.js; they
// are baked in oven.js, coarsely for most of the time and finely for the few
// that are looked at close up.
import * as THREE from '../../../vendor/three.module.js';
import { keyOf } from '../../shared/arcade.js';
import { BLOCKS, KITCHEN_TOOLS, REAL_FOODS, SWEETS } from '../../shared/blocks.js';
import { treatInfo } from '../../shared/sweets.js';
import { sweetMaterials } from './glaze.js';
import { oven } from './oven.js';
import { COARSE, FINE, PARTS } from './recipes.js';

export { sweetMaterials } from './glaze.js';
export { oven } from './oven.js';
export { COARSE, FINE, trayOf } from './recipes.js';

// Every block drawn here, and their kinds.
const ALL = [...SWEETS, ...REAL_FOODS, ...KITCHEN_TOOLS];
export const BAKED_KINDS = new Set(ALL.map((id) => BLOCKS[id].real));
// The kinds that look the same from every side, whose blocks do not turn:
// each stands a little differently from the one beside it.
const ROUND = new Set(ALL.filter((id) => !BLOCKS[id].turns).map((id) => BLOCKS[id].real));

let made = null;
const materials = () => (made ??= sweetMaterials());

// A mesh for each part a sweet can have, to give shapes to (show).
function parts(group) {
  const meshes = {};
  for (const part of PARTS) {
    const mesh = new THREE.Mesh(undefined, materials()[part]);
    // (Light goes through a gummy and a glass.)
    mesh.castShadow = part === 'solid' || part === 'flow';
    mesh.receiveShadow = part !== 'clear';
    mesh.visible = false;
    group.add(mesh);
    meshes[part] = mesh;
  }
  return meshes;
}
function show(meshes, shapes) {
  for (const part of PARTS) {
    if (shapes[part]) meshes[part].geometry = shapes[part];
    meshes[part].visible = Boolean(shapes[part]);
  }
}

// One of a kind standing on its own, for its picture (Renderer.portrait), or
// null while it is still in the oven. now: made at once, whatever it takes.
export function sweetModel(kind, { q = COARSE, left = treatInfo(kind).pieces, now = false } = {}) {
  const shapes = now ? oven.now(kind, q, left) : oven.get(kind, q, left);
  if (!shapes) return null;
  const group = new THREE.Group();
  group.name = `sweet ${kind}`;
  show(parts(group), shapes);
  return group;
}

// Turns one on its own round so that its front shows (its -z side, as all
// furniture's), `turn` radians to the side, and puts a camera where it just
// fills the picture, looking a little down on it.
export function frameSweet(model, camera, turn, above = 0.42) {
  model.rotation.y = Math.PI + turn;
  model.updateMatrixWorld(true);
  const [up, over] = [Math.cos(above), Math.sin(above)];
  const [lo, hi] = [new THREE.Vector3(Infinity, Infinity, Infinity), new THREE.Vector3(-Infinity, -Infinity, -Infinity)];
  // Every corner of it as the camera has it: across, up, and towards it.
  const corners = [];
  model.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      p.set(p.x, p.y * up - p.z * over, p.y * over + p.z * up);
      lo.min(p);
      hi.max(p);
      corners.push(p);
    }
  });
  const mid = lo.add(hi).multiplyScalar(0.5);
  const wide = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.98;
  let far = 0;
  for (const p of corners) far = Math.max(far, p.z + Math.max(Math.abs(p.x - mid.x) / camera.aspect, Math.abs(p.y - mid.y)) / wide);
  camera.position.set(mid.x, mid.y * up + far * over, far * up - mid.y * over);
  camera.lookAt(mid.x, mid.y * up, -mid.y * over);
}

// At each picture quality (Renderer.setQuality), how near one is drawn finely
// (blocks from the eye), and how many at most at once: the nearest. And how
// far off one is too small to be worth drawing.
export const SWEET_DETAIL = { high: { close: 3, most: 6 }, medium: { close: 2.2, most: 3 }, low: { close: 0, most: 0 } };
const TOO_FAR = 45;

// How a pudding wobbles once a spoon has been in it: how far it leans to one
// side, s seconds after.
const wobble = (s) => (s < 1.4 ? 0.16 * Math.sin(s * 21) * Math.exp(-s * 3.4) : 0);

// The sweets standing about an island (render/terrain.js).
export class SweetShow {
  constructor() {
    this.models = new Set();
  }

  // The one in cell [x, y, z], as much of it there as `sweets` says
  // (shared/sweets.js Sweets). It shows once it is out of the oven.
  model(kind, [x, y, z], sweets) {
    const key = keyOf(x, y, z);
    const group = new THREE.Group();
    group.name = `sweet ${kind}`;
    const dish = new THREE.Group();
    if (ROUND.has(kind)) dish.rotation.y = ((((x * 7 + y * 5 + z * 11) % 9) + 9) % 9) * 0.7;
    group.add(dish);
    const meshes = parts(dish);
    const own = group.userData;
    // (By the renderer's own time, as what is told of them is: game.js.)
    own.together = true;
    own.fine = false;
    own.shown = null;
    let still = true;
    own.tick = (t) => {
      const now = t * 1000;
      const left = sweets.left(kind, key, now);
      const shapes = (own.fine && oven.get(kind, FINE, left)) || oven.get(kind, COARSE, left);
      if (shapes && shapes !== own.shown) {
        show(meshes, shapes);
        own.shown = shapes;
      }
      if (kind !== 'pudding') return;
      const ate = sweets.ateAt(kind, key, now);
      const lean = ate === null ? 0 : wobble((now - ate) / 1000);
      if (!lean && still) return;
      still = !lean;
      for (const mesh of Object.values(meshes)) {
        mesh.matrix.set(1, lean, 0, 0, 0, 1, 0, 0, 0, lean * 0.4, 1, 0, 0, 0, 0, 1);
        mesh.matrixWorldNeedsUpdate = true;
      }
    };
    own.dispose = () => this.models.delete(group);
    this.models.add(group);
    return group;
  }

  // Once a frame, from where they are looked at (in the island's own cells):
  // which of them are near enough to be drawn finely (SWEET_DETAIL).
  look(eye, { close, most } = SWEET_DETAIL.high) {
    oven.stoke();
    if (!this.models.size) return;
    const near = [];
    for (const m of this.models) {
      const d = m.position.distanceTo(eye);
      m.visible = d < TOO_FAR;
      // (One that is, till it is a little further off.)
      if (d < close * (m.userData.fine ? 1.15 : 1)) near.push([d, m]);
      m.userData.fine = false;
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, m] of near.slice(0, most)) m.userData.fine = true;
  }

  // Whether every one of them is out of the oven and showing.
  get ready() {
    for (const m of this.models) if (!m.userData.shown) return false;
    return true;
  }
}
