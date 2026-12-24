// What the living things of a Real Island are sculpted from, besides the
// jointed rig of render/dog-model.js: a pelt over a shape made of clay (fur,
// down or bare skin: the same fur the dogs have, on a thing that needs no
// bones), and horns, saddles, eyes and the like (solid).
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, sphere, toyMaterial } from '../toon.js';
import { bakePlates, bakeSurface, eyeBall, eyeMaterial, occlusion } from '../dog-model.js';
import { furMaterials, shellGeometry, shellsFor } from '../dog-fur.js';
import { clamp, noise, Sculpture, smooth } from '../dog-sculpt.js';
import { Store } from '../grain.js';
import { make } from './finish.js';

// ---------------------------------------------------------------- pelts

const shapes = new Store();
const pelts = new Store();

// A pelt of a shape. shape: the name of the shape; coat: the name of what is
// painted on it. sculpt() gives { parts, plates (lists of ears and other thin
// plates), cell (how fine the skin is), grid (finer where, as bakeSurface
// takes it), mirrored } and paint: { palette, dither, pattern, fur: {cell,
// stretch, locks, rough, sheen}, long(v): how long its fur is, colour(v, set),
// bare(v): [colour, how bare] of the skin that shows, droop, swirl }, with v
// { x, y, z, nx, ny, nz, tag, noise(q) }.
export function pelt(shape, coat, sculpt, paint) {
  const key = `${shape}|${coat}`;
  let p = pelts.get(key);
  if (p) return p;
  let s = shapes.get(shape);
  if (!s) {
    const o = sculpt();
    const k = o.cell ?? 0.03;
    const skins = [];
    if (o.parts) skins.push(bakeSurface(o.parts, { x: k, y: k, z: k, margin: k * 2, ...o.grid }, { mirrored: o.mirrored ?? true }));
    for (const plates of o.plates ?? []) skins.push(bakePlates(plates));
    s = {
      skins,
      tags: [...new Set(skins.flatMap((m) => m.sculpture.parts.map((q) => q.tag)))],
      cuts: [...new Set(skins.flatMap((m) => m.sculpture.cuts.map((q) => q.tag).filter((t) => t !== 'torso')))],
    };
    shapes.set(shape, s);
  }
  const count = s.skins.reduce((n, m) => n + m.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const coats = new Float32Array(count * 4);
  const bare = new Float32Array(count * 4);
  const fur = new Float32Array(count * 4);
  const ao = new Float32Array(count);
  const index = [];
  const hex = new THREE.Color();
  const w = [1, 0, 0, 0];
  const v = { tag: {} };
  let at = 0;
  for (const m of s.skins) {
    const { parts } = m.sculpture;
    for (let i = 0; i < m.count; i++) {
      const o = at + i;
      const x = m.points[i * 3];
      const y = m.points[i * 3 + 1];
      const z = m.points[i * 3 + 2];
      const n = [m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]];
      for (const t of s.tags) v.tag[t] = 0;
      let hx = 0;
      let hy = 0;
      let hz = 0;
      let sum = 0;
      for (const q of parts) {
        if (q.side && x * q.side < -0.012) continue;
        const k = Math.exp(-Math.max(0, q.at(x, y, z)) / q.reach);
        if (k < 1e-3) continue;
        v.tag[q.tag] += k * k;
        sum += k * k;
        const way = q.hair ?? q.axis.map((a) => a * q.flow);
        hx += way[0] * k;
        hy += way[1] * k;
        hz += way[2] * k;
      }
      if (sum) for (const t of s.tags) v.tag[t] /= sum;
      // (How near what is cut out of it, by name: a mouth, the rims of eyes.)
      for (const t of s.cuts) v.tag[t] = 0;
      if (s.cuts.length) for (const q of m.sculpture.cuts) if (q.tag in v.tag) v.tag[q.tag] = Math.max(v.tag[q.tag], Math.exp(-Math.max(0, q.at(x, y, z)) / q.reach));
      Object.assign(v, { x, y, z, nx: n[0], ny: n[1], nz: n[2], noise: (q, d = 0) => noise(x * q + d, y * q - d, z * q + d * 0.5) });
      position.set([x, y, z], o * 3);
      normal.set(n, o * 3);
      // How its hair lies: along the skin, hanging a little.
      const dot = hx * n[0] + hy * n[1] + hz * n[2];
      const swirl = paint.swirl ?? 0.7;
      let cx = hx - n[0] * dot + (noise(x * 9, y * 9, z * 9) - 0.5) * swirl;
      let cy = hy - n[1] * dot - (paint.droop ?? 0.3) + (noise(x * 9 + 9, y * 9, z * 9) - 0.5) * swirl;
      let cz = hz - n[2] * dot + (noise(x * 9, y * 9 + 7, z * 9) - 0.5) * swirl;
      const l = Math.hypot(cx, cy, cz) || 1;
      const long = paint.long ? paint.long(v) * (0.82 + 0.36 * noise(x * 11, y * 11, z * 11)) : 0;
      const lie = long * (paint.lie ?? 1.3);
      cx = (cx / l) * lie;
      cy = (cy / l) * lie;
      cz = (cz / l) * lie;
      fur.set([cx, cy, cz, long], o * 4);
      w[0] = 1;
      w[1] = w[2] = w[3] = 0;
      paint.colour?.(v, (j, k) => {
        const c = clamp(k);
        for (let q = 0; q < 4; q++) w[q] += ((q === j ? 1 : 0) - w[q]) * c;
      });
      coats.set(w, o * 4);
      const skin = paint.bare?.(v);
      if (skin) {
        hex.set(skin[0]);
        bare.set([hex.r, hex.g, hex.b, clamp(skin[1])], o * 4);
      }
      ao[o] = occlusion([m.sculpture], x, y, z, n) * (v.tag.mouth ? 1 - 0.97 * smooth(0.4, 0.8, v.tag.mouth) : 1);
    }
    for (const t of m.tris) index.push(t + at);
    at += m.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('aCoat', new THREE.BufferAttribute(coats, 4));
  geometry.setAttribute('aSkin', new THREE.BufferAttribute(bare, 4));
  geometry.setAttribute('aFur', new THREE.BufferAttribute(fur, 4));
  geometry.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geometry.setIndex(index);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.1;
  const { skinMaterial, furMaterial } = furMaterials(paint, paint.fur ?? {});
  p = { geometry, furry: paint.long ? shellGeometry(geometry) : null, skinMaterial, furMaterial };
  pelts.set(key, p);
  return p;
}

// The same over a shape that is there already (its places, ways out and what
// bones they move with): a pelt that bends. paint as above, with way(v), the
// way its hair lies; more(v): anything else of each point, put in v.
export function coated(key, shape, paint, more = null) {
  let p = pelts.get(key);
  if (p) return p;
  const { position, normal, color, skinIndex, skinWeight } = shape.attributes;
  const n = position.count;
  const [coats, bare, fur, ao] = [new Float32Array(n * 4), new Float32Array(n * 4), new Float32Array(n * 4), new Float32Array(n)];
  const v = { tag: {} };
  const w = [1, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    Object.assign(v, { x, y, z, nx: normal.getX(i), ny: normal.getY(i), nz: normal.getZ(i), noise: (q, d = 0) => noise(x * q + d, y * q - d, z * q + d * 0.5) });
    more?.(v);
    const way = paint.way(v);
    const dot = way[0] * v.nx + way[1] * v.ny + way[2] * v.nz;
    const swirl = paint.swirl ?? 0.7;
    const [cx, cy, cz] = [way[0] - v.nx * dot + (noise(x * 24, y * 24, z * 24) - 0.5) * swirl, way[1] - v.ny * dot - (paint.droop ?? 0.3) + (noise(x * 24 + 9, y * 24, z * 24) - 0.5) * swirl, way[2] - v.nz * dot + (noise(x * 24, y * 24 + 7, z * 24) - 0.5) * swirl];
    const l = Math.hypot(cx, cy, cz) || 1;
    const long = paint.long(v) * (0.82 + 0.36 * noise(x * 30, y * 30, z * 30));
    const lie = (long * (paint.lie ?? 1.3)) / l;
    fur.set([cx * lie, cy * lie, cz * lie, long], i * 4);
    w[0] = 1;
    w[1] = w[2] = w[3] = 0;
    paint.colour?.(v, (j, k) => {
      const c = clamp(k);
      for (let q = 0; q < 4; q++) w[q] += ((q === j ? 1 : 0) - w[q]) * c;
    });
    coats.set(w, i * 4);
    ao[i] = color ? Math.min(1, color.getY(i)) : 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  if (skinIndex) {
    geometry.setAttribute('skinIndex', skinIndex);
    geometry.setAttribute('skinWeight', skinWeight);
  }
  geometry.setAttribute('aCoat', new THREE.BufferAttribute(coats, 4));
  geometry.setAttribute('aSkin', new THREE.BufferAttribute(bare, 4));
  geometry.setAttribute('aFur', new THREE.BufferAttribute(fur, 4));
  geometry.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geometry.setIndex(shape.index);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const { skinMaterial, furMaterial } = furMaterials(paint, paint.fur ?? {});
  p = { geometry, furry: shellGeometry(geometry), skinMaterial, furMaterial };
  pelts.set(key, p);
  return p;
}

// One of them to wear: its skin and, over it, its fur. size: how big it is
// drawn, for how many layers of fur it needs.
// made: what makes its meshes (one bound to bones, if it bends).
export function worn(p, size = 1, made = (g, m) => new THREE.Mesh(g, m)) {
  const g = new THREE.Group();
  const skin = made(p.geometry, p.skinMaterial);
  skin.castShadow = true;
  skin.receiveShadow = true;
  g.add(skin);
  if (p.furry) {
    const fur = made(p.furry, p.furMaterial);
    fur.userData.noShadow = true;
    fur.raycast = () => {};
    fur.onBeforeRender = function (renderer, scene, camera, geometry) {
      geometry.instanceCount = shellsFor(renderer, camera, this, size);
    };
    g.add(fur);
  }
  return g;
}

// ---------------------------------------------------------------- shapes

// A tube along a curve (fn(t), t from 0 to 1), r0 to r1 thick, shut at both
// ends.
export function tube(fn, r0, r1, seg = 14, sides = 9) {
  const position = [];
  const normal = [];
  const index = [];
  const at = Array.from({ length: seg + 1 }, (_, i) => new THREE.Vector3(...fn(i / seg)));
  const n = new THREE.Vector3(1, 0, 0);
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  const rings = [];
  for (let i = 0; i <= seg; i++) {
    d.subVectors(at[Math.min(seg, i + 1)], at[Math.max(0, i - 1)]).normalize();
    n.addScaledVector(d, -n.dot(d));
    if (n.lengthSq() < 1e-6) n.set(0, 1, 0).addScaledVector(d, -d.y);
    n.normalize();
    b.crossVectors(d, n);
    rings.push([at[i], r0 + (r1 - r0) * (i / seg), n.clone(), b.clone()]);
  }
  // (Its tip, rounded over.)
  const end = rings.at(-1);
  for (const [k, r] of [[0.55, 0.8], [0.9, 0.4], [1, 0.02]]) rings.push([end[0].clone().addScaledVector(d, end[1] * k), end[1] * r, end[2], end[3]]);
  rings.forEach(([c, r, u, w], i) => {
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const x = u.x * Math.cos(a) + w.x * Math.sin(a);
      const y = u.y * Math.cos(a) + w.y * Math.sin(a);
      const z = u.z * Math.cos(a) + w.z * Math.sin(a);
      position.push(c.x + x * r, c.y + y * r, c.z + z * r);
      normal.push(x, y, z);
      if (i && s) {
        const k = i * (sides + 1) + s;
        index.push(k - sides - 2, k - 1, k - sides - 1, k - 1, k, k - sides - 1);
      }
    }
  });
  return shapeOf(position, normal, index);
}

function shapeOf(position, normal, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  if (!normal) g.computeVertexNormals();
  return g;
}

const cache = new Map();
const stuff = (name, hex, o) => {
  const key = `${name}|${hex}|${JSON.stringify(o)}`;
  if (!cache.has(key)) {
    const m = make(toyMaterial({ color: hex }), name);
    Object.assign(m, o);
    cache.set(key, m);
  }
  return cache.get(key);
};

// How far out along (dx, dy) from (0, y, z) a shape's skin is.
const reach = (field, y, z, dx, dy) => {
  let lo = 0;
  let hi = 0.7;
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    if (field(dx * m, y + dy * m, z) < 0) lo = m;
    else hi = m;
  }
  return lo;
};

// A sheet over a body round its long axis: rows along z, cols round it; put(u,
// v) gives [z, angle from straight up, how far off the skin].
function sheet(field, y, rows, cols, put) {
  const position = [];
  const index = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const [z, a, off] = put(i / rows, j / cols);
      const dx = Math.sin(a);
      const dy = Math.cos(a);
      const r = reach(field, y, z, dx, dy) + off;
      position.push(dx * r, y + dy * r, z);
      if (i && j) {
        const k = i * (cols + 1) + j;
        index.push(k, k - 1, k - cols - 2, k, k - cols - 2, k - cols - 1);
      }
    }
  }
  return { position, index };
}

export const solid = {
  sphere: (r, w, h) => sphere(r, w, h),
  skin: (hex, roughness = 0.6) => stuff('skin', hex, { roughness }),
  horn: (hex, roughness = 0.5) => stuff('horn', hex, { roughness }),
  cloth: (hex) => stuff('wool', hex, {}),
  leather: (hex) => stuff('leather', hex, {}),
  field: (parts) => new Sculpture(parts),

  ball(c, r) {
    const g = new THREE.SphereGeometry(1, 20, 14);
    g.deleteAttribute('uv');
    g.scale(...r);
    g.translate(...c);
    return g;
  },

  // Shapes joined into one (their places and ways out only).
  join(list) {
    const position = [];
    const normal = [];
    const index = [];
    for (const g of list) {
      const from = position.length / 3;
      position.push(...g.attributes.position.array);
      normal.push(...g.attributes.normal.array);
      if (g.index) for (const i of g.index.array) index.push(i + from);
      else for (let i = 0; i < g.attributes.position.count; i++) index.push(i + from);
    }
    return shapeOf(position, normal, index);
  },

  // One ring of an elephant's trunk, long along z, wrinkled across.
  ring(r0, r1, L, i, n) {
    const rows = 6;
    const cols = 16;
    const position = [];
    const normal = [];
    const index = [];
    for (let a = 0; a <= rows; a++) {
      const t = -0.16 + (a / rows) * 1.32;
      const r = (r0 + (r1 - r0) * t) * (1 + 0.045 * Math.sin(t * Math.PI * 4));
      for (let b = 0; b <= cols; b++) {
        const q = (b / cols) * Math.PI * 2;
        // (Flatter underneath, where it curls.)
        const flat = 1 - 0.16 * Math.max(0, -Math.sin(q));
        position.push(Math.cos(q) * r, Math.sin(q) * r * flat, t * L);
        normal.push(Math.cos(q), Math.sin(q), 0.1 * Math.cos(t * Math.PI * 4) * -1);
        if (a && b) {
          const k = a * (cols + 1) + b;
          index.push(k, k - 1, k - cols - 2, k, k - cols - 2, k - cols - 1);
        }
      }
    }
    if (i === n - 1) {
      // Its open end, dark, with a finger over it.
      const from = position.length / 3;
      position.push(0, 0, L * 0.9);
      normal.push(0, 0, 1);
      for (let b = 0; b <= cols; b++) {
        const k = rows * (cols + 1) + b;
        position.push(position[k * 3], position[k * 3 + 1], position[k * 3 + 2]);
        normal.push(0, 0, 1);
        if (b) index.push(from, from + b, from + b + 1);
      }
    }
    const g = solid.bare(shapeOf(position, normal, index));
    g.computeVertexNormals();
    return g;
  },

  // What a bare hide's material (dog-fur.js) asks of a shape of its own: how
  // much of each colour of the coat, all over.
  bare(g, coat = [0.55, 0.25, 0.2, 0.45]) {
    const { count } = g.attributes.position;
    const fill = (name, v) => {
      const out = new Float32Array(count * v.length);
      for (let k = 0; k < count; k++) out.set(v, k * v.length);
      g.setAttribute(name, new THREE.BufferAttribute(out, v.length));
    };
    fill('aCoat', coat);
    fill('aSkin', [0, 0, 0, 0]);
    fill('aFur', [0, 0, 0, 0]);
    fill('aAO', [0.95]);
    g.computeBoundingSphere();
    return g;
  },

  // An elephant's ear, from where it is joined down the side of its head out
  // and back: broad and rounded at the top, its edge folded over there, drawn
  // to a lobe below, and rippled all round.
  flap(side, wide, high) {
    const rows = 34;
    const cols = 18;
    const edge = new THREE.CatmullRomCurve3([[0.03, 0.4], [0.2, 0.52], [0.48, 0.56], [0.78, 0.46], [0.97, 0.24], [1, -0.02], [0.88, -0.24], [0.66, -0.42], [0.46, -0.58], [0.28, -0.62], [0.13, -0.48], [0.03, -0.3]].map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal').getSpacedPoints(rows);
    const position = [];
    const index = [];
    for (const face of [1, -1]) {
      const from = position.length / 3;
      for (let i = 0; i <= rows; i++) {
        const v = i / rows;
        const root = 0.36 - v * 0.64;
        const e = edge[i];
        for (let j = 0; j <= cols; j++) {
          const u = j / cols;
          const thick = 0.0095 * Math.sqrt(1 - u ** 8) * Math.min(1, Math.min(v, 1 - v) * 14 + 0.12) + 0.0008;
          const wave = (Math.sin(v * 21) * 0.5 + Math.sin(v * 9 + 1) + 0.4 * Math.sin(v * 37 + u * 3)) * 0.014 * u * u;
          const vein = 0.0022 * Math.sin(v * 46 + Math.sin(u * 5) * 1.3) * Math.sin(u * Math.PI);
          const fold = 0.05 * smooth(0.42, 0.1, v) * smooth(0.72, 1, u);
          position.push(side * (0.012 + Math.sin(u * 1.25) * 0.085 + wave - fold + face * (thick + vein)), high * (root + (e.y - root) * u), -wide * e.z * u);
          if (i && j) {
            const k = from + i * (cols + 1) + j;
            if (face * side > 0) index.push(k, k - cols - 2, k - 1, k, k - cols - 1, k - cols - 2);
            else index.push(k, k - 1, k - cols - 2, k, k - cols - 2, k - cols - 1);
          }
        }
      }
    }
    return solid.bare(shapeOf(position, null, index), [0.55, 0.4, 0.05, 0.4]);
  },

  // A horn with a twist to it, from at along way.
  twist(at, way, len, r) {
    const d = new THREE.Vector3(...way).normalize();
    const u = new THREE.Vector3(1, 0, 0);
    const w = new THREE.Vector3().crossVectors(d, u).normalize();
    const position = [];
    const index = [];
    const rows = 60;
    const cols = 18;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      for (let j = 0; j <= cols; j++) {
        const a = (j / cols) * Math.PI * 2;
        const k = r * (1 - t * 0.94) * (1 + 0.17 * Math.sin(a * 2 + t * 46));
        const p = u.clone().multiplyScalar(Math.cos(a) * k).addScaledVector(w, Math.sin(a) * k).addScaledVector(d, t * len);
        position.push(at[0] + p.x, at[1] + p.y, at[2] + p.z);
        if (i && j) {
          const q = i * (cols + 1) + j;
          index.push(q, q - 1, q - cols - 2, q, q - cols - 2, q - cols - 1);
        }
      }
    }
    return shapeOf(position, null, index);
  },

  // A blanket over a back about z, half as long either way, off the skin.
  drape(field, z, half, off) {
    const f = (x, y, q) => field(x, y, q);
    const y = 0.72;
    const s = sheet(f, y, 12, 26, (u, v) => {
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const a = (v - 0.5) * 2 * 1.62;
      return [z + (u - 0.5) * 2 * half * (1 - 0.06 * Math.abs(v - 0.5) * 2), a, off * smooth(0, 0.05, edge) + 0.003 * Math.sin(u * 40) * smooth(0.05, 0.2, edge)];
    });
    return shapeOf(s.position, null, s.index);
  },

  // Its leather: a seat dipped in the middle (its top `lift` over the back at
  // y), flaps down both sides, and a girth under its belly.
  saddleSeat(field, z, y, lift) {
    const mid = 0.72;
    const seat = sheet(field, mid, 18, 30, (u, v) => {
      const s = (v - 0.5) * 2;
      const l = (u - 0.5) * 2;
      const wide = 0.5 + 0.62 * smooth(1, 0.35, Math.abs(l + 0.1));
      const top = Math.max(0, 1 - (Math.abs(s) * wide) / 0.52);
      const rim = Math.min(1 - Math.abs(s), 1 - Math.abs(l));
      // The pommel in front, the cantle behind.
      const ends = smooth(0.45, 0.92, l) * 0.055 + smooth(-0.35, -0.88, l) * 0.062;
      return [z + l * 0.17, s * wide * 1.32, 0.024 * smooth(0, 0.09, rim) + (lift * 0.9 + ends) * smooth(0, 0.7, top) * smooth(0, 0.12, rim)];
    });
    const girth = sheet(field, mid - 0.06, 2, 40, (u, v) => [z + 0.045 + (u - 0.5) * 0.05, 1.15 + v * (Math.PI * 2 - 2.3), 0.008 * (u > 0.1 && u < 0.9 ? 1 : 0.4)]);
    const a = shapeOf(seat.position, null, seat.index);
    const b = shapeOf(girth.position, null, girth.index);
    return solid.join([a, b]);
  },

  // An eye that looks out along +z: iris and pupil, wet, in a dark rim.
  eye(hex, r) {
    const g = new THREE.Group();
    g.add(mesh(eyeBall(), eyeMaterial(hex), 0, 0, 0, r));
    return g;
  },
};
