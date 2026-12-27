// Pictures of what snow is worked with, and of what comes of it, for the
// ☃️ Snow tool's slots and choosers (js/ui-snow.js): the very things that are
// in your hands, stood up to be told apart (renderer.js portrait).
import * as THREE from '../../../../vendor/three.module.js';
import { BIT_BY_KEY, BITS, DYES, ICED } from '../../../shared/snow/index.js';
import { iglooBricks } from '../../../shared/snow/igloo.js';
import { MOLDS } from '../../../shared/snow/molds.js';
import { ballShape } from './balls.js';
import { bitShape } from './bits.js';
import { moldShape, plastic, toolShape } from './tools.js';

const { PI } = Math;

// How each thing is turned to be seen best ([about x, y, z]): what is stuck
// on by its foot points out of the picture, or lies on its back.
const TURNED = {
  carrot: [0.25, 0.5, 1.95],
  coal: [0.3, 0.4, 0],
  button: [1.05, 0, 0.35],
  stick: [0.1, 0.3, -0.75],
  cone: [0.3, 0.2, -0.5],
  berry: [0.2, 0, 0],
  stone: [0.35, 0.4, 0],
  twig: [0.1, 0.3, -0.7],
  scarf: [0.42, 0.35, 0],
  tophat: [0.28, 0, -0.12],
  woolly: [0.2, 0, -0.1],
  pail: [0.24, 0, -0.12],
  mitten: [0.25, 0.25, -0.45],
  glasses: [1.3, 0, 0.05],
  flag: [0, 0.35, -0.12],
  lantern: [0.18, 0.5, 0],
};
// (Of the tools: its business end down to the left.)
const HELD = { shovel: ['shovel', [0.3, 0.5, -0.72]], dig: ['trowel', [0.35, 0.55, 2.35]], pat: ['board', [1.05, 0.15, 0.5]], carve: ['knife', [0.2, 0.75, 2.36]], dye: ['bottle', [0.12, -1.05, 0]] };

// view: ./index.js SnowView. what: [which, more, colour]. { group, box,
// dispose }, or null.
export function snowPhoto(view, [which, more = 0, colour = 0]) {
  const group = new THREE.Group();
  const own = [];
  const add = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0], size = 1) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.scale.setScalar(size);
    group.add(m);
    return m;
  };
  const snowball = (r, at, seed = 3, dye = 0) => {
    let g = ballShape(seed);
    if (dye) {
      g = g.clone();
      const c = new THREE.Color(DYES[dye].colour).toArray().map((v) => v * 255);
      const tint = g.attributes.aTint;
      g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(tint.count * 4).map((_, i) => (dye === ICED ? 255 : i % 4 === 3 ? 0 : c[i % 4])), 4, true));
      own.push(g);
    }
    return add(g, view.loose, at, [0, 0, 0], r);
  };
  const mitten = (at, turn, c) => add(bitShape(BIT_BY_KEY.mitten, c), view.clean, at, turn);
  if (which === 'hands') {
    mitten([0, 0, 0], [0.3, 0.1, -0.5], 0);
    snowball(0.068, [0.075, 0.115, 0.08], 5);
  } else if (which === 'ball') snowball(0.2, [0, 0, 0]);
  else if (which === 'smooth') {
    snowball(0.2, [0, -0.2, 0], 4);
    mitten([0.15, 0.03, 0.06], [0.3, 0, 1.42], 1);
  } else if (which === 'dyed') snowball(0.2, [0, 0, 0], 2, more);
  else if (which === 'igloo') {
    for (const b of iglooBricks(1.45, 0.55)) add(moldShape(b.which).snow, view.loose, [b.x, b.y, b.z], [0, 0, 0], b.size).quaternion.set(...b.q);
  } else if (which === 'mold') {
    const { snow, shell } = moldShape(more);
    const turn = MOLDS[more].flat ? [1.15, 0, 0.1] : [0, 0.6, 0];
    add(snow, view.loose, [0, 0, 0], turn);
    add(shell, plastic(more), [0, 0, 0], turn).renderOrder = 1;
  } else if (which === 'stick') add(bitShape(more, colour), view.clean, [0, 0, 0], TURNED[BITS[more].key]);
  else if (HELD[which]) {
    const [tool, turn] = HELD[which];
    add(toolShape(tool, which === 'dye' ? more : 0), view.clean, [0, 0, 0], turn);
  } else return null;
  group.updateMatrixWorld(true);
  return { group, box: new THREE.Box3().setFromObject(group, true), dispose: () => own.forEach((g) => g.dispose()) };
}
