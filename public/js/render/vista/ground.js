// The Lost Kingdom's ground (render/vista/), in three.js's shading language
// (TSL): the same smooth skin over the blocks as the Wild Isle's
// (real-ground.js RealGround, whose vertices say how much of each material
// is there: splatA, splatB), painted with each material's pattern
// (textures.js groundPatterns) in the island's own colours (themes.js),
// blended by their heights so grass grows between paving stones and sand
// drifts into the cracks; rock laid on from all three sides on the cliffs,
// in strata where the island has them, with moss on its tops in the jungle
// and frost in the peaks; the sand dark and glossy where the sea wets it;
// shaded where the land hides the sky (extra.x) and glowing by the lamps
// at night (extra.y).
import * as THREE from '../../../vendor/three.webgpu.js';
import { abs, attribute, cameraViewMatrix, clamp, float, Fn, max, mix, mx_noise_float, normalize, normalWorld, positionWorld, pow, smoothstep, texture, uniform, vec2, vec3, vec4 } from '../../../vendor/three.tsl.js';

// How many blocks each material's pattern covers before it repeats.
const TILE = 2.5;
// The materials: all eight (the last is the gloom on a camp not yet freed:
// Gloomwing's, dark and faintly purple, real-ground.js SPLATS gloom).
const USED = 8;
const ROCK = 4;

// The second colour of each material from its first: dry grass, fallen
// leaves, pebbles, shells, lichen (or darker rock), mortar, blue shade.
function accents(look) {
  const [g, f, d, s, r, p, n] = [look.grass, look.forest, look.dirt, look.sand, look.rock, look.gravel, look.snow];
  return [
    [g[0] * 1.9, g[1] * 1.35, g[2] * 0.7],
    [0.5, 0.28, 0.1].map((v, i) => v * 0.7 + f[i] * 0.3),
    d.map((v) => v * 1.45),
    look.strata ? s.map((v) => v * 0.72) : [0.92, 0.88, 0.8],
    look.moss > 0.5 ? [0.32, 0.38, 0.17] : r.map((v) => v * 0.62),
    [look.dirt[0] * 0.8, look.dirt[1] * 0.8, look.dirt[2] * 0.75].map((v, i) => v * 0.6 + g[i] * 0.4 * (look.moss > 0.3 ? 1 : 0.3)),
    [0.62, 0.72, 0.9].map((v, i) => v * 0.8 + n[i] * 0.2),
    [0.38, 0.24, 0.5],
  ];
}

// The ground's material for an island of this look; uniforms: { night,
// lamp (colour), sea (its level) } for the caller to move.
export function groundMaterial(look, patterns) {
  // (The look's colours are as seen on a screen: made linear, as light is.)
  const base = [look.grass, look.forest, look.dirt, look.sand, look.rock, look.gravel, look.snow, [0.2, 0.17, 0.22]].map((c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
  const second = accents(look).map((c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace));
  const u = {
    night: uniform(0),
    lamp: uniform(new THREE.Color(1.0, 0.6, 0.28)),
    sea: uniform(21),
  };
  const baseU = base.map((c) => uniform(c));
  const secondU = second.map((c) => uniform(c));
  const pat = patterns.pattern;
  const nrm = patterns.normal;
  const moss = float(look.moss ?? 0);
  const strata = float(look.strata ?? 0);
  const frost = float(look.frost ?? 0);

  // The weight of each material where the pixel is.
  const weights = () => {
    const a = attribute('splatA', 'vec4');
    const b = attribute('splatB', 'vec4');
    return [a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w];
  };
  const top = () => positionWorld.xz.div(TILE);
  // How much each side's picture counts for the rock, by which way the ground faces.
  const sides = () => {
    const n = pow(abs(normalWorld), vec3(4));
    return n.div(n.x.add(n.y).add(n.z));
  };
  // The rock's picture from its three sides (its strata run along y on the cliffs).
  const rockAt = (tex) => {
    const w = sides();
    const p = positionWorld.div(TILE);
    const x = texture(tex, vec2(p.z, p.y.mul(mix(1, 0.55, strata)))).depth(ROCK);
    const y = texture(tex, p.xz).depth(ROCK);
    const z = texture(tex, vec2(p.x, p.y.mul(mix(1, 0.55, strata)))).depth(ROCK);
    return { x, y, z, w, all: x.mul(w.x).add(y.mul(w.y)).add(z.mul(w.z)) };
  };

  // Colour (rgb) and roughness (a), blended.
  const colour = Fn(() => {
    const ws = weights();
    const uv = top();
    const sum = vec4(0).toVar();
    const total = float(0).toVar();
    for (let k = 0; k < USED; k++) {
      const s = k === ROCK ? rockAt(pat).all : texture(pat, uv).depth(k);
      const w = ws[k].mul(pow(s.a.add(0.12), 3));
      let albedo = mix(baseU[k], secondU[k], s.g).mul(s.r.mul(0.95).add(0.5));
      if (k === ROCK) {
        // Strata: bands of lighter and darker rock up the cliffs.
        const band = mx_noise_float(vec3(positionWorld.x.mul(0.05), positionWorld.y.mul(0.9), positionWorld.z.mul(0.05))).mul(strata).mul(0.22);
        albedo = albedo.mul(band.add(1));
      }
      sum.addAssign(vec4(albedo, s.b).mul(w));
      total.addAssign(w);
    }
    const c = sum.div(max(total, 1e-4)).toVar();
    // Moss on the tops of rock in the jungle, frost in the peaks.
    const up = smoothstep(0.45, 0.85, normalWorld.y);
    const rockW = ws[ROCK];
    const patch = smoothstep(0.35, 0.7, mx_noise_float(positionWorld.mul(0.35)).mul(0.5).add(0.5));
    c.assign(mix(c, vec4(0.2, 0.33, 0.1, 0.95), rockW.mul(up).mul(patch).mul(moss).mul(0.85)));
    c.assign(mix(c, vec4(0.88, 0.92, 0.98, 0.55), rockW.mul(up).mul(frost).mul(0.75)));
    // The land's colour wanders a little over the island, so nothing repeats.
    const wander = mx_noise_float(positionWorld.xz.mul(0.035)).mul(0.1).add(mx_noise_float(positionWorld.xz.mul(0.13)).mul(0.05));
    c.rgb.assign(c.rgb.mul(wander.add(1)));
    // Wet by the sea: darker and glossier.
    const wet = smoothstep(u.sea.add(1.3), u.sea.add(0.2), positionWorld.y);
    c.rgb.assign(c.rgb.mul(mix(1, 0.62, wet)));
    c.a.assign(mix(c.a, 0.25, wet));
    return c;
  });

  // The bumps, as a normal in view space.
  const bumps = Fn(() => {
    const ws = weights();
    const uv = top();
    const n = vec3(0).toVar();
    const total = float(0).toVar();
    for (let k = 0; k < USED; k++) {
      let d;
      let h;
      if (k === ROCK) {
        const r = rockAt(nrm);
        const ex = r.x.xy.mul(2).sub(1);
        const ey = r.y.xy.mul(2).sub(1);
        const ez = r.z.xy.mul(2).sub(1);
        d = vec3(0, ex.y, ex.x).mul(r.w.x).add(vec3(ey.x, 0, ey.y).mul(r.w.y)).add(vec3(ez.x, ez.y, 0).mul(r.w.z));
        h = r.all.a;
      } else {
        const s = texture(nrm, uv).depth(k);
        const e = s.xy.mul(2).sub(1);
        d = vec3(e.x, 0, e.y);
        h = s.a;
      }
      const w = ws[k].mul(pow(h.add(0.12), 3));
      n.addAssign(d.mul(w));
      total.addAssign(w);
    }
    const world = normalize(normalWorld.add(n.div(max(total, 1e-4)).mul(0.9)));
    return normalize(cameraViewMatrix.mul(vec4(world, 0)).xyz);
  });

  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const c = colour();
  m.colorNode = c.rgb;
  m.roughnessNode = clamp(c.a, 0.2, 1);
  m.normalNode = bumps();
  const extra = attribute('extra', 'vec2');
  m.aoNode = extra.x;
  // The lamps' warm light on the ground round them, by night.
  m.emissiveNode = c.rgb.mul(u.lamp).mul(extra.y).mul(u.night).mul(0.9);
  m.userData.vista = u;
  return m;
}
