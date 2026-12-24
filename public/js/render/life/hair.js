// Locks of hair, for the manes and tails of the animals of a Real Island
// (render/life/beasts.js) and the heads of its people: each a narrow ribbon
// from its root, falling as it goes, with a picture of many fine hairs on it
// that thin out towards its tip.
import * as THREE from '../../../vendor/three.module.js';
import { litByStudio, ToyMaterial } from '../toon.js';
import { solidEdges } from './light.js';

const rand = (seed) => {
  let s = seed * 7919 + 13;
  return () => {
    s = (s * 16807 + 11) % 2147483647;
    return s / 2147483647;
  };
};

// Hairs side by side, from their roots (the top) to their tips: how bright
// each is, and how much of the lock they still cover.
let picture = null;
function hairs() {
  if (picture) return picture;
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const r = rand(5);
  // (Thick ones first, thin ones over them.)
  for (let i = 0; i < 300; i++) {
    const big = i < 90;
    const x = W * (0.5 + (r() - 0.5) * 0.93);
    const edge = Math.abs(x / W - 0.5) * 2;
    const long = H * (1 - edge * edge * 0.4) * (0.5 + 0.5 * r());
    const to = x + (r() - 0.5) * 14 + (W / 2 - x) * 0.4;
    const v = Math.round(big ? 70 + 120 * r() : 90 + 165 * r());
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = big ? 3 + r() * 4 : 1 + r() * 1.5;
    g.beginPath();
    g.moveTo(x, -4);
    g.bezierCurveTo(x + (r() - 0.5) * 8, long * 0.35, to + (r() - 0.5) * 12, long * 0.7, to, long);
    g.stroke();
  }
  picture = new THREE.CanvasTexture(c);
  picture.colorSpace = THREE.NoColorSpace;
  picture.wrapS = THREE.RepeatWrapping;
  picture.anisotropy = 16;
  picture.generateMipmaps = true;
  return picture;
}

class HairMaterial extends ToyMaterial {
  onBeforeCompile(shader) {
    super.onBeforeCompile(shader);
    shader.uniforms.uHairs = { value: hairs() };
    shader.vertexShader = `attribute vec2 aLock;\nattribute vec3 aFlow;\nvarying vec2 vLock;\nvarying vec3 vFlow;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLock = aLock;\nvFlow = normalMatrix * aFlow;');
    shader.fragmentShader = `uniform sampler2D uHairs;\nvarying vec2 vLock;\nvarying vec3 vFlow;\n${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 strand = texture2D(uHairs, vec2(vLock.x, 1.0 - vLock.y));
        // (A lock far off is as thick as it was near: the smaller pictures
        // thin it out.)
        strand.a = clamp(strand.a * (1.0 + max(0.0, 0.25 * log2(max(1.0, length(fwidth(vLock * vec2(128.0, 256.0))))))) , 0.0, 1.0);
        strand.a = smoothstep(0.42 - 0.5 * fwidth(strand.a) - 0.01, 0.42 + 0.5 * fwidth(strand.a) + 0.01, strand.a);
        if (strand.a < 0.02) discard;
        diffuseColor.a = strand.a;
        float hairTone = strand.r;
        diffuseColor.rgb *= mix(0.36, 1.3, hairTone) * mix(0.74, 1.0, smoothstep(0.0, 0.3, vLock.y));`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        normal = normalize(normal + (hairTone - 0.5) * 0.35);`,
      );
  }

  customProgramCacheKey() {
    return `hair|${super.customProgramCacheKey()}`;
  }
}

const materials = new Map();
// One for each colour (the locks have only shades of it, unless coloured themselves).
export function hairMaterial(color = '#ffffff') {
  if (!materials.has(color)) materials.set(color, litByStudio(solidEdges(new HairMaterial({ color, vertexColors: true, roughness: 0.7, metalness: 0, specularIntensity: 0.35, envMapIntensity: 0.5, side: THREE.DoubleSide, defines: { LIFE_HAIR: '' } }))));
  return materials.get(color);
}

const tint = new THREE.Color();
const v3 = (a) => new THREE.Vector3(...a);

// A shape of locks. Each: { at: [x, y, z] its root, out: the way it leaves
// the skin, len, w (wide at its root), fall (how soon it hangs straight down:
// 0 never, 1 at once), lift (the way it is pushed over as it falls), color,
// flat (which way its face looks, else out) }.
export function locks(list, seg = 6) {
  const position = [];
  const normal = [];
  const color = [];
  const lock = [];
  const flow = [];
  const index = [];
  const r = rand(list.length + 3);
  for (const l of list) {
    const p = v3(l.at);
    const d = v3(l.out).normalize();
    const n0 = v3(l.flat ?? l.out).normalize();
    const push = l.lift ? v3(l.lift) : null;
    const step = l.len / seg;
    const from = position.length / 3;
    tint.set(l.color).multiplyScalar(0.82 + r() * 0.34);
    const wave = r() * 6.28;
    const u0 = r() < 0.5 ? 0 : 1;
    const phase = r() * 0.25;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      // Across the lock: square to where it goes and to the way it faces.
      const across = new THREE.Vector3().crossVectors(d, n0);
      if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
      across.normalize().multiplyScalar(l.w * 0.5 * (1 - t * 0.45));
      const face = new THREE.Vector3().crossVectors(across, d).normalize();
      if (face.dot(n0) < 0) face.negate();
      face.lerp(n0, 0.35).normalize();
      for (const s of [-1, 1]) {
        position.push(p.x + across.x * s, p.y + across.y * s, p.z + across.z * s);
        const round = face.clone().addScaledVector(across, (s * 0.7) / (across.length() || 1)).normalize();
        normal.push(round.x, round.y, round.z);
        color.push(tint.r, tint.g, tint.b);
        lock.push(s < 0 ? u0 : 1 - u0, phase * (1 - t) + t);
        flow.push(d.x, d.y, d.z);
      }
      if (i < seg) {
        const a = from + i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      p.addScaledVector(d, step);
      const k = Math.min(1, (l.fall ?? 0.3) * (0.6 + t));
      d.lerp(new THREE.Vector3(0, -1, 0), k);
      if (push) d.addScaledVector(push, 0.25);
      d.x += Math.sin(wave + t * 5) * (l.wave ?? 0.06);
      d.z += Math.cos(wave * 1.7 + t * 4) * (l.wave ?? 0.06);
      d.normalize();
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aLock', new THREE.Float32BufferAttribute(lock, 2));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

// Locks whose every step is known already (life/hairdo.js), as one shape. Each:
// { pts, nor (which way each point faces), lit (which way it is lit from, if
// not that), w, tone (how pale), taper (how much narrower its tip is) }; or a whole sheet of hair: { sheet: columns of { p, n }
// from the crown down, tiles: how many locks go round, off, tone }.
export function ribbons(list) {
  const position = [];
  const normal = [];
  const color = [];
  const lock = [];
  const flow = [];
  const index = [];
  const r = rand(list.length + 11);
  const d = new THREE.Vector3();
  const n = new THREE.Vector3();
  const across = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (const l of list) {
    const from = position.length / 3;
    if (l.sheet) {
      const cols = l.sheet.length - 1;
      const rows = l.sheet[0].length - 1;
      l.sheet.forEach((row, i) => {
        row.forEach(({ p, n: o }, j) => {
          position.push(...p);
          normal.push(...o);
          color.push(l.tone, l.tone, l.tone);
          lock.push((i / cols) * l.tiles + l.off, l.full ? 0.02 : 0.3 + (j / rows) * 0.7);
          const [a, b] = [row[Math.max(0, j - 1)].p, row[Math.min(rows, j + 1)].p];
          d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
          flow.push(d.x, d.y, d.z);
          if (i < cols && j < rows) {
            const a = from + i * (rows + 1) + j;
            index.push(a, a + 1, a + rows + 1, a + 1, a + rows + 2, a + rows + 1);
          }
        });
      });
      continue;
    }
    const seg = l.pts.length - 1;
    const twist = (r() - 0.5) * 0.7;
    const u0 = r() < 0.5 ? 0 : 1;
    const phase = r() * 0.22;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const a = l.pts[Math.max(0, i - 1)];
      const b = l.pts[Math.min(seg, i + 1)];
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      n.set(...l.nor[i]);
      across.crossVectors(d, n);
      if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
      across.normalize();
      face.crossVectors(across, d).normalize();
      if (face.dot(n) < 0) face.negate();
      // (Each turned a little its own way.)
      across.multiplyScalar(Math.cos(twist)).addScaledVector(face, Math.sin(twist));
      face.crossVectors(across, d).normalize();
      if (face.dot(n) < 0) face.negate();
      const w = l.w * 0.5 * (0.82 + 0.18 * Math.min(1, t * 6)) * (1 - (l.taper ?? 0.4) * t);
      const p = l.pts[i];
      for (const s of [-1, 1]) {
        position.push(p[0] + across.x * w * s, p[1] + across.y * w * s, p[2] + across.z * w * s);
        // (Lit as the whole head of hair is, more than as a ribbon.)
        const o = l.lit ? new THREE.Vector3(...l.lit[i]).addScaledVector(across, s * 0.3).normalize() : face.clone().lerp(n, 0.7).addScaledVector(across, s * 0.22).normalize();
        normal.push(o.x, o.y, o.z);
        flow.push(d.x, d.y, d.z);
        color.push(l.tone, l.tone, l.tone);
        lock.push(s < 0 ? u0 : 1 - u0, phase * (1 - t) + t);
      }
      if (i < seg) {
        const q = from + i * 2;
        index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aLock', new THREE.Float32BufferAttribute(lock, 2));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export { rand };
