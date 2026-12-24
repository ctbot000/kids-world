// Pictures painted by the GPU for a Real Island (render/life/): a shader run
// over a whole picture, a part of one or one layer of a stack of them. The
// sky's tables, the clouds, the sea's waves and every material's texture
// are painted this way, from formulas and noise: no photographs are loaded.
import * as THREE from '../../../vendor/three.module.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
let quad = null;
const scene = new THREE.Scene();
const camera = new THREE.Camera();

function ready() {
  if (quad) return;
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  // (As three's own passes over a picture have it: with no normals.)
  quad.geometry.deleteAttribute('normal');
  quad.frustumCulled = false;
  scene.add(quad);
  scene.matrixWorldAutoUpdate = false;
}

// Turning a shader into a program takes the GPU's driver long, and nearly
// all of the time a Real Island takes to come up the first time on a
// computer; but it does many side by side, if it is given them all before
// the first is needed. So they are sent off ahead: these materials, to be
// drawn over a whole picture (or, `last` of all, over the screen),
let small = null;
export function sendAhead(gl, materials, last = false) {
  ready();
  small ??= new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const was = { target: gl.getRenderTarget(), face: gl.getActiveCubeFace(), mip: gl.getActiveMipmapLevel() };
  gl.setRenderTarget(last ? null : small);
  for (const m of materials) {
    quad.material = m;
    gl.compile(scene, camera);
  }
  gl.setRenderTarget(was.target, was.face, was.mip);
}

// and every brush that `make` makes, which paints nothing this time. They
// are kept, for the same ones made after it to use their programs, until
// what this returns is called.
let rehearsal = null;
export const rehearsing = () => rehearsal !== null;
export function rehearse(gl, make) {
  const brushes = [];
  rehearsal = brushes;
  try {
    make();
  } finally {
    rehearsal = null;
  }
  sendAhead(gl, brushes);
  return () => brushes.forEach((b) => b.dispose());
}

// The painting of what is made meanwhile, put off until paintAll(): the
// shaders of what shows the pictures can be sent ahead first, and are then
// made while they are painted.
let waiting = null;
export function putOff() {
  waiting ??= [];
}
export function later(job) {
  if (waiting && !rehearsal) waiting.push(job);
  else job();
}
export function paintAll() {
  const jobs = waiting ?? [];
  waiting = null;
  for (const job of jobs) job();
}

// A brush: a fragment shader with uniforms of its own, to paint with (paint).
export function brush(fragmentShader, uniforms = {}, extra = {}) {
  const b = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
  rehearsal?.push(b);
  return b;
}

// Paints `target` with a brush: all of it, or only `part` ({ x, y, w, h },
// in pixels), on `layer` of a stack. Leaves the renderer as it was.
export function paint(gl, material, target, { layer = 0, part = null } = {}) {
  if (rehearsal) return;
  ready();
  const was = { target: gl.getRenderTarget(), face: gl.getActiveCubeFace(), mip: gl.getActiveMipmapLevel(), clear: gl.autoClear, shadows: gl.shadowMap.autoUpdate };
  quad.material = material;
  gl.autoClear = false;
  gl.shadowMap.autoUpdate = false;
  if (target) {
    const { width, height } = target;
    if (part) {
      target.viewport.set(part.x, part.y, part.w, part.h);
      target.scissor.set(part.x, part.y, part.w, part.h);
    } else {
      target.viewport.set(0, 0, width, height);
      target.scissor.set(0, 0, width, height);
    }
    target.scissorTest = Boolean(part);
  }
  gl.setRenderTarget(target, layer);
  gl.render(scene, camera);
  gl.autoClear = was.clear;
  gl.shadowMap.autoUpdate = was.shadows;
  gl.setRenderTarget(was.target, was.face, was.mip);
}

// Noise for painting with: hashes, gradient noise and cells, plain and
// repeating (so a picture of them tiles), in two and three dimensions.
export const NOISE_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  // Gradient noise that repeats every per cells.
  float gnoise(vec2 p, vec2 per) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = hash22(mod(i, per)) * 2.0 - 1.0;
    vec2 b = hash22(mod(i + vec2(1.0, 0.0), per)) * 2.0 - 1.0;
    vec2 c = hash22(mod(i + vec2(0.0, 1.0), per)) * 2.0 - 1.0;
    vec2 d = hash22(mod(i + vec2(1.0, 1.0), per)) * 2.0 - 1.0;
    return mix(mix(dot(a, f), dot(b, f - vec2(1.0, 0.0)), u.x), mix(dot(c, f - vec2(0.0, 1.0)), dot(d, f - vec2(1.0, 1.0)), u.x), u.y) * 1.4;
  }
  float gnoise3(vec3 p, float per) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define G3(o) dot(hash33(mod(i + o, per)) * 2.0 - 1.0, f - o)
    return mix(mix(mix(G3(vec3(0, 0, 0)), G3(vec3(1, 0, 0)), u.x), mix(G3(vec3(0, 1, 0)), G3(vec3(1, 1, 0)), u.x), u.y),
               mix(mix(G3(vec3(0, 0, 1)), G3(vec3(1, 0, 1)), u.x), mix(G3(vec3(0, 1, 1)), G3(vec3(1, 1, 1)), u.x), u.y), u.z);
  }
  // Fractal sums over a square (uv 0 to 1) from base cells across.
  float fbm(vec2 uv, float base, int oct) {
    float s = 0.0;
    float a = 0.5;
    float n = 0.0;
    float f = base;
    for (int i = 0; i < 8; i++) {
      if (i >= oct) break;
      s += a * gnoise(uv * f + float(i) * 17.31, vec2(f));
      n += a;
      a *= 0.5;
      f *= 2.0;
    }
    return s / n;
  }
  float ridged(vec2 uv, float base, int oct) {
    float s = 0.0;
    float a = 0.5;
    float n = 0.0;
    float f = base;
    for (int i = 0; i < 8; i++) {
      if (i >= oct) break;
      s += a * (1.0 - abs(gnoise(uv * f + float(i) * 7.7, vec2(f))));
      n += a;
      a *= 0.5;
      f *= 2.0;
    }
    return s / n;
  }
  // Cells (Worley), n across: how far to the nearest point and the next, and
  // a number for the nearest cell.
  vec3 worley(vec2 uv, float n, float jitter) {
    vec2 p = uv * n;
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 c = mod(i + g, n);
        vec2 o = 0.5 + (hash22(c) - 0.5) * jitter;
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = c;
        } else if (d < d2) d2 = d;
      }
    }
    return vec3(sqrt(d1), sqrt(d2), hash12(id + 0.37));
  }
  float worley3(vec3 p, float per) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    float d = 8.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 r = g + hash33(mod(i + g, per)) - f;
      d = min(d, dot(r, r));
    }
    return 1.0 - min(1.0, sqrt(d));
  }
`;
