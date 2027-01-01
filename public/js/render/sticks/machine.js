// The Catching Sticks machine itself (stage.js), as the real ones are made:
// a post of black powder-coated steel, a half circle of it over the player's
// head with little lights along its inner side and magnets under it, a flat
// ring on the floor; on the post a speaker with lights behind its grille, a
// red number of two figures, and two round buttons that light up.
import * as THREE from '../../../vendor/three.module.js';
import { RoundedBoxGeometry } from '../../../vendor/three-addons/geometries/RoundedBoxGeometry.js';
import { ARC, BASKET_AT, PLACES, POST, RING } from './plan.js';
import { drawing } from './room.js';
import { thingMaterial } from './stuff.js';

// Where things are on the post.
export const SPEAKER = { y: 1.868, r: 0.078 };
export const DISPLAY = { y: 1.702, w: 0.104, h: 0.07 };
export const BUTTONS = { start: { y: 1.562, r: 0.043 }, power: { y: 1.3, r: 0.043 } };

// A bar bent round the middle, from the angle a0 to a1 (0: behind, as the
// post is): a rectangle across with its edges a little rounded.
function bent(ri, ro, y0, y1, a0, a1, segs, round = 0.0025) {
  const across = [];
  const K = 3;
  const corners = [[ro - round, y0 + round, -Math.PI / 2], [ro - round, y1 - round, 0], [ri + round, y1 - round, Math.PI / 2], [ri + round, y0 + round, Math.PI]];
  for (const [r, y, from] of corners) {
    for (let i = 0; i <= K; i++) {
      const t = from + (i / K) * (Math.PI / 2);
      across.push([r + Math.cos(t) * round, y + Math.sin(t) * round, Math.cos(t), Math.sin(t)]);
    }
  }
  across.push(across[0]);
  const pos = [];
  const nor = [];
  const index = [];
  const n = across.length;
  for (let j = 0; j <= segs; j++) {
    const a = a0 + ((a1 - a0) * j) / segs;
    const [s, c] = [Math.sin(a), -Math.cos(a)];
    for (const [r, y, nr, ny] of across) {
      pos.push(s * r, y, c * r);
      nor.push(s * nr, ny, c * nr);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < n - 1; i++) {
      const p = j * n + i;
      index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
    }
  }
  // (Its ends, cut square, unless it goes all the way round.)
  if (a1 - a0 < Math.PI * 2 - 1e-3) {
    for (const [a, way] of [[a0, -1], [a1, 1]]) {
      const [s, c] = [Math.sin(a), -Math.cos(a)];
      const base = pos.length / 3;
      for (const [r, y] of across.slice(0, -1)) {
        pos.push(s * r, y, c * r);
        nor.push(Math.cos(a) * way, 0, Math.sin(a) * way);
      }
      for (let i = 1; i < n - 2; i++) index.push(...(way > 0 ? [base, base + i, base + i + 1] : [base, base + i + 1, base + i]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}

// What shines: as bright as it says whatever the light it is in.
const SHINES = { toneMapped: true, transparent: true, depthWrite: false };
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const SPEAKER_GLSL = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOn;
  vec3 lights(float a, float t) {
    // Red, green and blue lights behind a milky ring, each on its own way
    // round, so they mix into blues, pinks and greens.
    vec3 c = vec3(0.5 + 0.5 * sin(a * 2.0 + t * 1.7 + 0.6), 0.5 + 0.5 * sin(a * 3.0 - t * 1.25 + 2.1), 0.75 + 0.25 * sin(a + t * 0.8));
    return mix(vec3(0.14, 0.34, 1.0), c * vec3(0.95, 0.85, 1.15), 0.72);
  }
  float line(float r, float at, float wide, float aa) { return 1.0 - smoothstep(wide, wide + aa * 1.5, abs(r - at)); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float aa = fwidth(r);
    float whole = 1.0 - smoothstep(1.0 - aa * 1.5, 1.0, r);
    // The milky ring, in steps.
    vec3 glow = lights(a, uTime);
    vec3 outer = glow * glow * 0.95 + 0.07;
    outer *= mix(0.66, 1.0, smoothstep(0.66, 0.78, r)) * mix(1.0, 0.7, smoothstep(0.92, 1.0, r));
    outer *= 1.0 - 0.34 * line(r, 0.71, 0.008, aa) - 0.2 * line(r, 0.8, 0.006, aa) - 0.34 * line(r, 0.9, 0.008, aa);
    // Inside it, pearly light behind a black sun: long rays and short ones by
    // turns, each like a flame, and four holes in the middle of it.
    vec3 inner = mix(lights(a + 1.2, -uTime * 0.9), vec3(0.95, 0.93, 0.9), 0.42) * (0.82 + 0.3 * smoothstep(0.1, 0.5, r));
    float n = 24.0;
    float turn = (a / 6.2831853 + 0.5) * n + 0.3 * sin(r * 24.0) * smoothstep(0.14, 0.3, r);
    float id = floor(turn);
    float reach = mod(id, 2.0) < 0.5 ? 0.57 : 0.44;
    float wide = 0.47 * pow(clamp((reach - r) / (reach - 0.13), 0.0, 1.0), 0.62);
    float w = min(0.5, n * aa / (6.2831853 * max(r, 0.05)));
    float sun = smoothstep(wide + w, wide - w, abs(fract(turn) - 0.5)) * step(0.004, wide);
    sun = max(sun, smoothstep(0.19 + aa, 0.19 - aa, r));
    sun *= 1.0 - 0.7 * smoothstep(0.034 + aa, 0.034 - aa, length(abs(p) - 0.062));
    inner *= 1.0 - 0.95 * sun;
    vec3 col = mix(inner, outer, smoothstep(0.64 - aa, 0.64 + aa, r));
    // What holds the two together: a thin dark ring, and a catch on each side.
    vec2 q = abs(p);
    float along = max(q.x, q.y);
    float off = min(q.x, q.y);
    col *= 1.0 - 0.88 * max(line(r, 0.63, 0.014, aa), smoothstep(aa, -aa, off - (along - 0.56) * 0.5) * smoothstep(0.56, 0.58, along) * smoothstep(0.7 + aa, 0.7, along));
    gl_FragColor = vec4(col * uOn * 1.45, whole);
    ${OUT}
  }`;

const BUTTON_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vEye;
  varying vec3 vOn;
  void main() {
    vOn = position;
    vec4 v = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vEye = -v.xyz;
    gl_Position = projectionMatrix * v;
  }`;
const BUTTON_GLSL = /* glsl */ `
  varying vec3 vN;
  varying vec3 vEye;
  varying vec3 vOn;
  uniform vec3 uColor;
  uniform float uOn;
  uniform float uSize;
  void main() {
    vec3 n = normalize(vN);
    vec3 e = normalize(vEye);
    float facing = max(0.0, dot(n, e));
    // Milky plastic lit from inside by a red, a green and a blue light, each
    // in a place of its own: nearly white in the middle, and not quite the
    // same colour all round its edge. The dark middle of the switch is seen
    // dimly through it, a little to one side.
    vec2 at = vOn.xy / uSize;
    float r = length(at);
    vec3 own = uColor * 1.45 + 0.05;
    vec3 side = mix(own, uColor.brg * 0.7 + uColor * 0.85 + 0.05, smoothstep(-0.2, 0.9, at.x - at.y * 0.3) * 0.6);
    vec3 milk = mix(mix(vec3(1.35), own, 0.3), side, smoothstep(0.25, 0.97, r + 0.12 * at.x));
    vec2 off = at - vec2(0.16, 0.03) + e.xy * 0.16;
    float d = length(off);
    vec3 heart = mix(vec3(0.3, 0.25, 0.36), uColor, 0.16) * mix(0.62, 1.25, smoothstep(0.3, 0.05, length(off + vec2(0.07, -0.07))));
    vec3 col = mix(milk, heart, smoothstep(0.36, 0.28, d) * 0.9) * uOn * 1.12;
    col += vec3(0.16) * (1.0 - uOn) * (0.3 + 0.7 * facing);
    // A highlight of the lamps overhead.
    vec3 h = reflect(-e, n);
    col += vec3(0.5) * smoothstep(0.96, 0.99, dot(h, normalize(vec3(0.25, 0.85, 0.5))));
    gl_FragColor = vec4(col, 1.0);
    ${OUT}
  }`;

// The glow of a light on the steel round it.
const HALO_GLSL = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uSize;
  void main() {
    float r = length(vUv * 2.0 - 1.0);
    float x = max(0.0, (r - uSize) / (1.0 - uSize));
    float g = pow(max(0.0, 1.0 - x), 3.0) * 0.14 + pow(max(0.0, 1.0 - x * 2.8), 2.0) * 0.9;
    gl_FragColor = vec4(uColor * g, 1.0);
    ${OUT}
  }`;
function halo(size, inner, strength = 1) {
  const m = new THREE.ShaderMaterial({ ...SHINES, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(0, 0, 0) }, uSize: { value: inner } }, vertexShader: FLAT, fragmentShader: HALO_GLSL });
  m.userData.strength = strength;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
}

// Figures of seven strokes, leaning a little.
const STROKES = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function drawFigures(g, w, h, text) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const [fw, fh, t] = [w * 0.28, h * 0.78, h * 0.115];
  [...text].forEach((ch, k) => {
    g.save();
    g.translate(w * (0.3 + 0.41 * k), h * 0.5);
    g.transform(1, 0, -0.1, 1, 0, 0);
    const across = (y) => [[-fw / 2 + t * 0.2, y], [fw / 2 - t * 0.2, y]];
    const up = (x, y0, y1) => [[x, y0 + t * 0.16], [x, y1 - t * 0.16]];
    const places = { a: across(-fh / 2), g: across(0), d: across(fh / 2), f: up(-fw / 2, -fh / 2, 0), b: up(fw / 2, -fh / 2, 0), e: up(-fw / 2, 0, fh / 2), c: up(fw / 2, 0, fh / 2) };
    for (const [name, [[x0, y0], [x1, y1]]] of Object.entries(places)) {
      const lit = STROKES[ch]?.includes(name);
      g.lineCap = 'butt';
      for (const [wide, style] of lit ? [[t * 1.5, 'rgba(255,0,20,0.3)'], [t, '#f0101f'], [t * 0.56, '#ffa9ae']] : [[t, '#0b0102']]) {
        g.strokeStyle = style;
        g.lineWidth = wide;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    }
    g.restore();
  });
}

const WAY = new THREE.Vector3();
const tmpC = new THREE.Color();

export function makeMachine() {
  const group = new THREE.Group();
  group.name = 'machine';
  const made = [];
  const own = (m) => (made.push(m), m);
  const coat = own(thingMaterial('coat', { color: '#1d1d20', rough: 0.95, shine: 0.42 }));
  const trodden = own(thingMaterial('trodden', { color: '#1b1b1d', rough: 1, shine: 0.45 }));
  const steel = own(thingMaterial('coat', { color: '#a9abb0', rough: 0.55, metal: 1, deep: 0.2 }));
  const dark = own(new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9 }));
  const add = (geometry, material, { casts = true, to = group } = {}) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = casts;
    m.receiveShadow = true;
    to.add(m);
    return m;
  };
  const at = (g, x, y, z) => g.translate(x, y, z);
  const box = (w, h, d, x, y, z, r = 0.003) => at(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.45, h * 0.45, d * 0.45)), x, y, z);
  const { front, deep, wide, high } = POST;
  const mid = front - deep / 2;

  // ---------------------------------------------------------- the floor ring
  add(bent(RING.inner, RING.outer, 0.002, RING.high, 0, Math.PI * 2, 128, 0.004), trodden);
  const screws = [];
  const screw = (x, y, z, way, size = 1) => screws.push([x, y, z, way, size]);
  for (const a of [0.19, 1.5, 2.55, 3.75, 4.8, -0.19]) {
    // (Made of pieces, screwed together: the seams between them.)
    const g = new THREE.BoxGeometry(0.0016, 0.0012, RING.outer - RING.inner - 0.006);
    g.translate(0, RING.high + 0.0001, -(RING.inner + RING.outer) / 2).rotateY(-a);
    add(g, dark, { casts: false });
    for (const r of [RING.inner + 0.022, RING.outer - 0.022]) for (const d of [-0.022, 0.022]) screw(Math.sin(a + d / r) * r, RING.high, -Math.cos(a + d / r) * r, 'y');
  }

  // ---------------------------------------------------------- the post
  const join = 0.72;
  add(box(wide + 0.004, join, deep + 0.004, 0, join / 2, mid), coat);
  add(box(wide - 0.006, 0.004, deep - 0.006, 0, join + 0.001, mid, 0.001), dark, { casts: false });
  add(box(wide, high - join - 0.003, deep, 0, (high + join + 0.003) / 2, mid), coat);
  for (const x of [-0.055, 0.055]) for (const y of [join - 0.035, join + 0.035]) screw(x, y, front + (y < join ? 0.002 : 0), 'z', 0.8);
  // (Where it is bolted down, a plate to each side.)
  add(box(wide + 0.016, 0.1, 0.005, 0, 0.05, front + 0.0045, 0.002), coat);
  for (const x of [-1, 1]) add(box(0.005, 0.1, deep + 0.01, x * (wide / 2 + 0.0055), 0.05, mid, 0.002), coat);
  for (const x of [-0.08, 0.08]) for (const y of [0.024, 0.08]) screw(x, y, front + 0.007, 'z', 1.1);
  // The head: a plate with its corners cut, and the brackets that hold the arc.
  const shape = new THREE.Shape();
  const [hw, hy] = [wide / 2, high];
  [[-hw - 0.052, hy + 0.036], [hw + 0.052, hy + 0.036], [hw + 0.052, hy + 0.004], [hw + 0.03, hy - 0.022], [hw + 0.006, hy - 0.034], [hw + 0.006, hy - 0.078], [hw - 0.006, hy - 0.092], [-hw + 0.006, hy - 0.092], [-hw - 0.006, hy - 0.078], [-hw - 0.006, hy - 0.034], [-hw - 0.03, hy - 0.022], [-hw - 0.052, hy + 0.004]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const bevel = { depth: 0.004, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 };
  add(at(new THREE.ExtrudeGeometry(shape, bevel), 0, 0, front + 0.001), coat);
  add(box(wide + 0.1, 0.02, deep * 0.9, 0, high + 0.026, mid, 0.002), coat);
  for (const x of [-hw + 0.02, hw - 0.02]) for (const y of [hy - 0.02, hy - 0.066]) screw(x, y, front + 0.006, 'z');
  for (const s of [-1, 1]) {
    // (A fin behind the arc on either side.)
    const fin = new THREE.Shape();
    [[0, 0], [0.075, 0], [0.018, 0.062], [0, 0.062]].forEach(([x, y], i) => (i ? fin.lineTo(x, y) : fin.moveTo(x, y)));
    const g = new THREE.ExtrudeGeometry(fin, { ...bevel, depth: 0.005 }).rotateY(Math.PI / 2).translate(s * (hw - 0.012), ARC.high - 0.002, -ARC.outer + 0.075);
    add(g, coat);
  }

  // ---------------------------------------------------------- the arc
  add(bent(ARC.inner, ARC.outer, ARC.low, ARC.high, -ARC.reach, ARC.reach, 96), coat);
  // Its magnets, one for each stick.
  const magnets = new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 24);
  for (const p of PLACES) add(magnets.clone().translate(p.x, ARC.low - 0.001, p.z), steel, { casts: false });
  magnets.dispose();
  // And the lights along its inner side: three that shine, then two that
  // hardly do, and so on round.
  const LEDS = 80;
  const SPREAD = 0.058;
  const bulb = new THREE.PlaneGeometry(SPREAD, SPREAD);
  const ledM = own(
    new THREE.ShaderMaterial({
      ...SHINES,
      blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float share; varying vec2 vAt; varying vec3 vLit; varying float vShare; void main() { vAt = position.xy; vLit = instanceColor; vShare = share; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      // (So bright in the middle that it is nearly white there, its colour
      // round that and on the steel beside it; the dim ones only a dot.)
      fragmentShader: /* glsl */ `
        varying vec2 vAt;
        varying vec3 vLit;
        varying float vShare;
        void main() {
          float big = step(0.5, vShare);
          float r = length(vAt * vec2(1.0, 0.82)) / mix(0.0036, 0.0088, big);
          float aa = fwidth(r);
          float core = smoothstep(1.0 + aa, 0.5 - aa * 0.5, r);
          float white = max(vLit.r, max(vLit.g, vLit.b));
          vec3 c = mix(vLit, vec3(white), mix(0.45, 0.3 * smoothstep(0.7, 0.0, r), big)) * core * mix(0.2, 1.0, big);
          float far = length(vAt) / ${(SPREAD / 2).toFixed(4)};
          float near = length(vAt) / 0.0135;
          c += vLit * vLit * big * (exp(-near * near) * 0.16 + pow(max(0.0, 1.0 - far), 2.0) * 0.035);
          gl_FragColor = vec4(c * mix(1.0, vShare, big), 1.0);
          ${OUT}
        }`,
    }),
  );
  const leds = new THREE.InstancedMesh(bulb, ledM, LEDS);
  leds.frustumCulled = false;
  const ledAt = [];
  const M = new THREE.Matrix4();
  for (let i = 0; i < LEDS; i++) {
    const a = -ARC.reach + 0.02 + ((2 * ARC.reach - 0.04) * (i + 0.5)) / LEDS;
    const r = ARC.inner - 0.0014;
    M.lookAt(WAY.set(0, 0, 0), new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), THREE.Object3D.DEFAULT_UP);
    M.setPosition(Math.sin(a) * r, (ARC.low + ARC.high) / 2 - 0.004, -Math.cos(a) * r);
    leds.setMatrixAt(i, M);
    leds.setColorAt(i, tmpC.setRGB(0, 0, 0));
    ledAt.push({ a, share: [0.2, 0.9, 1, 0.84, 0.2][i % 5] });
  }
  bulb.setAttribute('share', new THREE.InstancedBufferAttribute(new Float32Array(ledAt.map((l) => l.share)), 1));
  group.add(leds);
  // (Their light on the steel beside them.)
  const strip = bent(ARC.inner - 0.0007, ARC.inner - 0.0003, ARC.low + 0.004, ARC.high - 0.004, -ARC.reach, ARC.reach, 96, 0.0001);
  const sheen = own(
    new THREE.ShaderMaterial({
      ...SHINES,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vAt;
        uniform vec3 uColor;
        void main() {
          float y = (vAt.y - ${((ARC.low + ARC.high) / 2 - 0.004).toFixed(4)}) / 0.022;
          float a = (atan(vAt.x, -vAt.z) + ${(ARC.reach - 0.02).toFixed(3)}) / ${(2 * ARC.reach - 0.04).toFixed(3)} * ${(LEDS / 5).toFixed(3)};
          float three = smoothstep(0.5, 0.2, abs(fract(a) - 0.5));
          gl_FragColor = vec4(uColor * exp(-y * y) * (0.3 + 0.7 * three), 1.0);
          ${OUT}
        }`,
    }),
  );
  const sheenMesh = add(strip, sheen, { casts: false });
  sheenMesh.receiveShadow = false;

  // ---------------------------------------------------------- what is on the post
  const face = front + 0.0008;
  const speaker = own(new THREE.ShaderMaterial({ ...SHINES, uniforms: { uTime: { value: 0 }, uOn: { value: 1 } }, vertexShader: FLAT, fragmentShader: SPEAKER_GLSL }));
  const disc = add(at(new THREE.PlaneGeometry(SPEAKER.r * 2, SPEAKER.r * 2), 0, SPEAKER.y, face + 0.004), speaker, { casts: false });
  disc.renderOrder = 3;
  const rim = new THREE.TorusGeometry(SPEAKER.r, 0.001, 6, 56).translate(0, SPEAKER.y, face + 0.002);
  add(rim, coat, { casts: false });
  // The number.
  const figures = drawing(256, 156, (g, w, h) => drawFigures(g, w, h, '00'));
  made.push(figures);
  const glass = own(new THREE.MeshBasicMaterial({ color: '#050203' }));
  add(box(DISPLAY.w, DISPLAY.h, 0.002, 0, DISPLAY.y, face + 0.0006, 0.001), glass, { casts: false });
  const number = own(new THREE.MeshBasicMaterial({ map: figures, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  add(at(new THREE.PlaneGeometry(DISPLAY.w * 0.97, DISPLAY.h * 0.97), 0, DISPLAY.y, face + 0.0024), number, { casts: false }).renderOrder = 3;
  const numberHalo = halo(0.22, 0.3, 0.05);
  numberHalo.position.set(0, DISPLAY.y, face + 0.0018);
  numberHalo.scale.y = 0.72;
  group.add(numberHalo);
  numberHalo.material.uniforms.uColor.value.setRGB(0.16, 0.006, 0.01);
  made.push(numberHalo.material);
  // The buttons.
  const domeOf = (r) => {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r * 0.42));
    }
    return new THREE.LatheGeometry(pts, 40).rotateX(Math.PI / 2);
  };
  const buttons = {};
  for (const [name, b] of Object.entries(BUTTONS)) {
    const m = own(new THREE.ShaderMaterial({ toneMapped: true, uniforms: { uColor: { value: new THREE.Color(0, 1, 0) }, uOn: { value: 1 }, uSize: { value: b.r } }, vertexShader: BUTTON_VERT, fragmentShader: BUTTON_GLSL }));
    const dome = add(domeOf(b.r), m, { casts: false });
    dome.position.set(0, b.y, face + 0.002);
    dome.userData.button = name;
    const h = halo(0.2, 0.43, 0.75);
    h.position.set(0, b.y, face + 0.0016);
    group.add(h);
    made.push(h.material);
    buttons[name] = { dome, halo: h, material: m, rest: dome.position.z, in: 0 };
  }
  const speakerHalo = halo(0.24, 0.65, 0.2);
  speakerHalo.position.set(0, SPEAKER.y, face + 0.0014);
  group.add(speakerHalo);
  made.push(speakerHalo.material);
  // (A light shines on the steel, not past its edge.)
  for (const h of [speakerHalo, numberHalo, buttons.start.halo, buttons.power.halo]) {
    const g = h.geometry;
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = Math.max(-wide / 2 + 0.002, Math.min(wide / 2 - 0.002, p.getX(i)));
      uv.setX(i, 0.5 + x / g.parameters.width);
      p.setX(i, x);
    }
  }

  // ---------------------------------------------------------- the screws
  const head = new THREE.LatheGeometry([[0, 0.0019], [0.0024, 0.0017], [0.0036, 0.0008], [0.0038, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  head.computeVertexNormals();
  const heads = new THREE.InstancedMesh(head, own(new THREE.MeshStandardMaterial({ color: '#b6b8bd', roughness: 0.32, metalness: 1, side: THREE.DoubleSide })), screws.length);
  const Q = new THREE.Quaternion();
  screws.forEach(([x, y, z, way, size], i) => {
    Q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, way === 'y' ? THREE.Object3D.DEFAULT_UP : WAY.set(0, 0, 1));
    heads.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(size, size, size)));
  });
  heads.receiveShadow = true;
  group.add(heads);

  // ---------------------------------------------------------- the basket
  const net = [];
  const B = BASKET_AT;
  for (const [y, r] of [[0.004, 0.118], [0.1, 0.127], [0.2, 0.136], [B.high, B.wide]]) net.push(new THREE.TorusGeometry(r, y > 0.29 ? 0.0045 : 0.0026, 8, 44).rotateX(Math.PI / 2).translate(0, y, 0));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(0.0019, 0.0019, B.high, 6).translate(0, B.high / 2, 0);
    g.applyMatrix4(M.makeRotationAxis(WAY.set(Math.sin(a), 0, -Math.cos(a)), -(B.wide - 0.118) / B.high));
    net.push(g.translate(Math.cos(a) * 0.118, 0, Math.sin(a) * 0.118));
  }
  for (const k of [0.04, 0.08]) net.push(new THREE.TorusGeometry(k, 0.0022, 6, 30).rotateX(Math.PI / 2).translate(0, 0.004, 0));
  for (const g of net) add(at(g, B.x, 0, B.z), coat);

  const api = {
    group,
    leds: ledAt,
    buttons,
    // The lights round the arc: of(a, c) says each one's colour (into c).
    lightArc(of) {
      for (let i = 0; i < LEDS; i++) {
        of(ledAt[i].a, tmpC);
        leds.setColorAt(i, tmpC);
      }
      leds.instanceColor.needsUpdate = true;
    },
    sheen: sheen.uniforms.uColor.value,
    figures(text) {
      if (text === api.shown) return;
      api.shown = text;
      drawFigures(figures.image.getContext('2d'), figures.image.width, figures.image.height, text);
      figures.needsUpdate = true;
    },
    // How bright the number is.
    number(k) {
      number.color.setRGB(k, k, k);
      numberHalo.material.uniforms.uColor.value.setRGB(0.02 * k, 0.0004 * k, 0.0012 * k);
    },
    speaker(time, on) {
      speaker.uniforms.uTime.value = time;
      speaker.uniforms.uOn.value = on;
      speakerHalo.material.uniforms.uColor.value.setRGB(0.1 + 0.05 * Math.sin(time * 1.7), 0.16 + 0.05 * Math.sin(time * 1.25 + 2), 0.34).multiplyScalar(on * 0.62);
    },
    button(name, color, on) {
      const b = buttons[name];
      b.material.uniforms.uColor.value.copy(color);
      b.material.uniforms.uOn.value = on;
      b.halo.material.uniforms.uColor.value.copy(color).multiplyScalar(on * b.halo.material.userData.strength);
      b.dome.position.z = b.rest - b.in * 0.007;
    },
    dispose() {
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      for (const m of made) m.dispose();
    },
  };
  return api;
}
