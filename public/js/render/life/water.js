// The sea, the stream, its falls and the pond of a Real Island
// (render/life/). Waves of every length roll over it with the wind, worked
// out each frame as the sum of a few dozen of them (Swell); in the shallows
// they draw together, break and run up the sand. What is under it is seen
// through it, bent and dimmed as water does — blue where it is deep, green
// over sand, nothing at all in the hollow of a hand; the sky, the clouds and
// the cliffs are seen in it; the sun glitters on it.
//
// Where there is water is what the island's blocks say (shared/world.js): dig
// a canal and it runs along it.
import * as THREE from '../../../vendor/three.module.js';
import * as B from '../../shared/blocks.js';
import { CLOUDY_GLSL } from './atmosphere.js';
import { bedOut, brink, LAND_OF, PATCH } from './ground.js';
import { life, LIFE_PARS } from './light.js';
import { brush, paint } from './paint.js';

// How far up its block the water stands.
export const WATER_UP = 0.8;

// ---------------------------------------------------------------- waves

const BIG = 61;
const SMALL = 9.7;

const WAVES = /* glsl */ `
  varying vec2 vUv;
  layout(location = 0) out vec4 outMove;
  layout(location = 1) out vec4 outSlope;
  uniform vec4 uWave[24];
  uniform vec2 uPhase[24];
  uniform float uSize;
  void main() {
    vec2 p = vUv * 6.2831853;
    vec3 move = vec3(0.0);
    vec2 slope = vec2(0.0);
    float pinch = 0.0;
    for (int i = 0; i < 24; i++) {
      // (xy: how many of it cross the picture, z: how high, w: its number.)
      vec4 w = uWave[i];
      float a = dot(p, w.xy) - uPhase[i].x;
      float s = sin(a);
      float c = cos(a);
      vec2 k = w.xy * 6.2831853 / uSize;
      float kl = length(k);
      move += vec3(-k.x / kl * s, c, -k.y / kl * s) * w.z;
      slope -= k * s * w.z;
      pinch += kl * c * w.z;
    }
    outMove = vec4(move, pinch);
    outSlope = vec4(slope, dot(slope, slope), pinch);
  }
`;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const waveBrush = (uniforms = {}) => brush(WAVES, uniforms, { glslVersion: THREE.GLSL3 });

// What the water mirrors: the picture at a quarter of its size, each square of
// it what is nearest there and (alpha) how far off that is. The sky showing
// between a tree's leaves is left out, or the mirrored tree would be full of
// specks of it.
const SHRINK = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tSceneDepth;
  uniform vec2 uNearFar;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) * 4;
    float z[16];
    float near = 1e9;
    for (int i = 0; i < 16; i++) {
      z[i] = uNearFar.x * uNearFar.y / (uNearFar.y - texelFetch(tSceneDepth, p + ivec2(i & 3, i >> 2), 0).x * (uNearFar.y - uNearFar.x));
      near = min(near, z[i]);
    }
    vec4 c = vec4(0.0);
    for (int i = 0; i < 16; i++) if (z[i] < near * 1.06 + 0.4) c += vec4(min(texelFetch(tScene, p + ivec2(i & 3, i >> 2), 0).rgb, vec3(30.0)), 1.0);
    gl_FragColor = vec4(c.rgb / c.a, near);
  }`;
export const mirrorBrush = (uniforms = {}) => brush(SHRINK, uniforms);

// Waves over a square of sea `size` blocks across that repeats: how far each
// point of it has moved, and which way it slopes.
class Swell {
  constructor(size, { from, to, steep, spread, seed, way }) {
    const r = seeded(seed);
    this.size = size;
    this.target = new THREE.WebGLRenderTarget(256, 256, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
    this.target.textures.forEach((t, i) => Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: i ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps: i === 1, anisotropy: i ? 8 : 1 }));
    this.target.textures[0].generateMipmaps = true;
    this.waves = [];
    this.phase = [];
    this.speed = [];
    for (let i = 0; i < 24; i++) {
      const n = from * (to / from) ** ((i + r() * 0.8) / 24);
      const a = way + (r() + r() - 1) * spread;
      const x = Math.round(Math.cos(a) * n) || (i % 2 ? 1 : 0);
      const y = Math.round(Math.sin(a) * n) || (x ? 0 : 1);
      const k = (Math.hypot(x, y) * Math.PI * 2) / size;
      this.waves.push(new THREE.Vector4(x, y, (steep * (0.6 + 0.8 * r())) / k / Math.sqrt(24), i));
      this.phase.push(new THREE.Vector2(r() * Math.PI * 2, 0));
      this.speed.push(Math.sqrt(9.81 * k * (1 + (k / 370) ** 2)));
    }
    this.brush = waveBrush({ uWave: { value: this.waves }, uPhase: { value: this.phase }, uSize: { value: size } });
  }

  update(gl, dt) {
    for (let i = 0; i < 24; i++) this.phase[i].x = (this.phase[i].x + this.speed[i] * dt) % (Math.PI * 2);
    paint(gl, this.brush, this.target);
  }

  dispose() {
    this.target.dispose();
    this.brush.dispose();
  }
}

// ---------------------------------------------------------------- the surface

const SHORE_GLSL = /* glsl */ `
  uniform float uSwell;
  uniform sampler2D tSoft;
  // A wave coming in to the shore, s blocks off it: x: how high it stands,
  // y: where in its turn it is (0 to 1: 0 as its crest comes by).
  vec2 breaker(float s, vec2 p, float t) {
    float n = texture2D(tSoft, p / 83.0).r;
    float ph = s * 0.062 + t * 0.105 + n * 1.35;
    float f = fract(ph);
    float crest = exp(-f * 9.0) + exp(-(1.0 - f) * 26.0);
    return vec2(crest, f);
  }
`;

const VERT = /* glsl */ `
  attribute vec4 aWater;
  attribute vec3 aFlow;
  uniform sampler2D tMove;
  uniform float uLifeTime;
  varying vec3 vLife;
  varying vec4 vWater;
  varying vec3 vFlow;
  varying vec2 vRest;
  varying float vViewZ;
  ${SHORE_GLSL}
  void main() {
    vec3 p = position;
    vRest = p.xz;
    // (aWater: how far off the shore, how deep, whether it is the sea, how
    // fast it tumbles.)
    float sea = aWater.z;
    float out_ = smoothstep(1.0, 24.0, aWater.x);
    vec3 m = textureLod(tMove, p.xz / ${BIG.toFixed(1)}, smoothstep(60.0, 400.0, distance(p.xz, cameraPosition.xz)) * 5.0).xyz;
    p += m * uSwell * sea * out_ * smoothstep(900.0, 250.0, distance(p.xz, cameraPosition.xz));
    if (sea > 0.0 && aWater.x < 26.0) {
      vec2 b = breaker(aWater.x, p.xz, uLifeTime);
      float calm = smoothstep(26.0, 8.0, aWater.x);
      p.y += (b.x * 0.34 * smoothstep(-0.5, 2.6, aWater.x) + 0.15 * (0.5 + 0.5 * sin((b.y + 0.12) * -6.2831853)) * smoothstep(5.0, 0.5, aWater.x) - 0.06) * calm * sea * (0.5 + 0.5 * uSwell);
    }
    vLife = p;
    vWater = aWater;
    vFlow = aFlow;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vViewZ = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vLife;
  varying vec4 vWater;
  varying vec3 vFlow;
  varying vec2 vRest;
  varying float vViewZ;
  uniform sampler2D tSlopeBig;
  uniform sampler2D tSlopeSmall;
  uniform sampler2D tScene;
  uniform sampler2D tSceneDepth;
  uniform sampler2D tMirror;
  uniform vec2 uScreen;
  uniform vec2 uNearFar;
  uniform mat4 uProject;
  uniform vec3 uSunLight;
  uniform vec3 uSkyLight;
  uniform float uRain;
  uniform sampler2D tWeb;
  ${LIFE_PARS}
  ${CLOUDY_GLSL}
  ${SHORE_GLSL}
  vec3 beyond(vec3 d) { return skyAir(normalize(vec3(d.x, 0.015, d.z))) * mix(vec3(1.0), vec3(0.62, 0.72, 0.8), smoothstep(0.0, -0.012, d.y)); }
  float far_(float z) { return uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x)); }
  // What the water scatters back of each colour, a block.
  const vec3 MURK = vec3(0.0024, 0.0030, 0.0032);
  vec2 rings(vec2 p, float t) {
    // Rain falling on it: rings spreading from where each drop has fallen.
    vec2 sum = vec2(0.0);
    for (int k = 0; k < 3; k++) {
      vec2 q = p * 2.4 + float(k) * 7.31;
      vec2 c = floor(q);
      vec2 f = fract(q) - 0.5;
      float at = fract(t * 1.3 + lifeHash(c + float(k) * 3.0));
      vec2 o = f - (vec2(lifeHash(c + 1.3), lifeHash(c + 5.7)) - 0.5) * 0.5;
      float d = length(o);
      float r = at * 0.42;
      sum += o / max(d, 1e-3) * sin((d - r) * 46.0) * exp(-pow((d - r) * 16.0, 2.0)) * (1.0 - at) * smoothstep(0.5, 0.35, d);
    }
    return sum;
  }
  void main() {
    vec3 toEye = cameraPosition - vLife;
    float dist = length(toEye);
    vec3 V = toEye / dist;
    float sea = vWater.z;
    float shore = vWater.x;
    // Which way it slopes, big waves and small.
    float open = sea * smoothstep(1.0, 24.0, shore);
    vec4 a = texture2D(tSlopeBig, vRest / ${BIG.toFixed(1)});
    vec4 b;
    vec4 c;
    float ripple = mix(0.3, 1.0, smoothstep(0.0, 14.0, shore) * sea);
    float quick = length(vFlow.xy);
    if (quick > 0.01) {
      // Running water carries its ripples along with it.
      float t = uLifeTime * 0.5;
      float f0 = fract(t);
      float f1 = fract(t + 0.5);
      float w = abs(f0 * 2.0 - 1.0);
      vec2 q0 = vRest - vFlow.xy * (f0 - 0.5) * 2.0;
      vec2 q1 = vRest - vFlow.xy * (f1 - 0.5) * 2.0 + 3.7;
      b = mix(texture2D(tSlopeSmall, q0 / ${SMALL.toFixed(1)}), texture2D(tSlopeSmall, q1 / ${SMALL.toFixed(1)}), w);
      c = mix(texture2D(tSlopeSmall, q0.yx / ${(SMALL * 0.37).toFixed(2)}), texture2D(tSlopeSmall, q1.yx / ${(SMALL * 0.37).toFixed(2)}), w);
      ripple = 0.2 + min(1.0, quick * 0.55) + vWater.w * 1.6;
    } else {
      b = texture2D(tSlopeSmall, vRest / ${SMALL.toFixed(1)});
      vec2 q = vec2(vRest.x * 0.82 + vRest.y * 0.57, vRest.y * 0.82 - vRest.x * 0.57);
      c = texture2D(tSlopeSmall, q / ${(SMALL * 0.34).toFixed(2)});
    }
    float gust = mix(0.55, 1.15, texture2D(tSoft, vRest / 143.0 + uLifeTime * 0.004).g);
    float small = ripple * gust * (0.35 + 0.65 * uSwell);
    vec2 slope = a.xy * uSwell * open + b.xy * small + c.xy * small * 0.55;
    // (What is too fine to see from here roughens it instead.)
    float fine = max(0.0, a.z - dot(a.xy, a.xy)) * uSwell * uSwell * open * open + (max(0.0, b.z - dot(b.xy, b.xy)) + max(0.0, c.z - dot(c.xy, c.xy)) * 0.3) * small * small;
    vec2 surf = breaker(shore, vRest, uLifeTime);
    if (uRain > 0.01) slope += rings(vRest, uLifeTime) * uRain * 0.5 * smoothstep(40.0, 10.0, dist);
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
    // (The back of a wave far off is no underside: that is seen from below.)
    bool under = uDive.w > 0.0 || (!gl_FrontFacing && cameraPosition.y < vLife.y + 0.4);
    vec2 screen = gl_FragCoord.xy / uScreen;
    float lit = farShadow(vLife);
    vec2 level = levelsAt(vLife + vec3(0.0, 0.7, 0.0));
    float seen = skyShare(level.x);
    lit *= smoothstep(0.55, 0.9, level.x);
    vec3 E = uSunLight * lit;
    vec3 body = MURK * (E * max(uSunWay.y, 0.0) * 0.9 + uSkyLight * 3.14 * seen) + MURK * lampShare(level.y) * 1.5;
    if (under) {
      // From below: a window of sky overhead; past its edge no light gets out
      // or in, and the bed is mirrored there, and the blue of the water.
      vec3 back = reflect(-V, -N);
      float way = min(max(vWater.y, 0.3) / max(-back.y, 0.04), 80.0);
      vec3 T = exp(-SWALLOW * way);
      vec3 bed = vec3(0.42, 0.36, 0.25) * (E * max(uSunWay.y, 0.0) * 0.8 / 3.14159 + uSkyLight * seen) * exp(-SWALLOW * max(vWater.y, 0.0) * 0.5);
      vec3 col = bed * T + uDive.rgb * (1.0 - T) * (0.75 + 0.5 * back.y);
      vec3 out_ = refract(-V, -N, 1.33);
      if (dot(out_, out_) > 0.0) {
        out_ = normalize(vec3(out_.x, max(out_.y, 0.004), out_.z));
        float s = max(dot(out_, uSunWay), 0.0);
        vec3 above = heavens(out_) * mix(0.25, 1.0, seen) * vec3(0.8, 0.96, 1.0) + E * (9.0 * pow(s, 1500.0) + 0.12 * pow(s, 60.0));
        col = mix(above, col, 0.02 + 0.98 * pow(1.0 - clamp(dot(out_, N), 0.0, 1.0), 5.0));
      }
      gl_FragColor = vec4(min(col, vec3(260.0)), 1.0);
      gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vLife);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    float nv = max(dot(N, V), 0.0);
    float F = 0.02 + 0.98 * pow(1.0 - max(nv, 0.03), 5.0);
    F = mix(F, F / (1.0 + 7.0 * sqrt(fine + 1e-5)), 0.7);
    // What is under it.
    float path;
    vec3 below = vec3(0.0);
    #ifdef SEE_UNDER
      // (At the edge of a triangle what it is given can be of a point out past
      // it, even behind the camera.)
      float here = max(vViewZ, uNearFar.x);
      vec2 bent = screen + (viewMatrix * vec4(N.x, 0.0, N.z, 0.0)).xy * vec2(0.09, 0.12) / max(1.0, dist * 0.22) * smoothstep(0.0, 0.6, vWater.y + 0.25);
      float z = far_(texture2D(tSceneDepth, bent).x);
      if (z < here) { bent = screen; z = far_(texture2D(tSceneDepth, bent).x); }
      path = max(0.0, z - here) * min(dist / here, 2.0);
      below = texture2D(tScene, bent).rgb;
      #ifdef SOFT_EDGE
        float brim = smoothstep(0.0, 0.05, path);
      #else
        float brim = 1.0;
      #endif
    #else
      path = max(vWater.y, 0.0) / max(0.3, sqrt(1.0 - (1.0 - V.y * V.y) * 0.565));
      float brim = max(sea, smoothstep(0.0, 0.16, vWater.y));
    #endif
    vec3 T = exp(-SWALLOW * path);
    vec3 deep = body * (1.0 - T) / SWALLOW * 0.52;
    // What is seen in it.
    vec3 R = reflect(-V, N);
    R.y = abs(R.y) + 0.004;
    vec3 sky = heavens(normalize(R)) * mix(0.25, 1.0, seen);
    #ifdef MIRROR
    if (F > 0.03) {
      // The shore and what stands on it, looked for along the ray across the
      // picture itself.
      vec3 o = (viewMatrix * vec4(vLife, 1.0)).xyz;
      vec3 Rs = reflect(-V, normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.55)));
      Rs.y = abs(Rs.y) + 0.004;
      vec3 d = (viewMatrix * vec4(normalize(Rs), 0.0)).xyz;
      float grow = MIRROR > 15 ? 1.26 : 1.42;
      float step_ = 0.4;
      float t = step_;
      float last = 0.0;
      vec4 found = vec4(0.0);
      vec2 size = vec2(textureSize(tMirror, 0));
      for (int i = 0; i < MIRROR; i++) {
        vec3 q = o + d * t;
        if (q.z > -0.1) break;
        vec4 s = uProject * vec4(q, 1.0);
        vec2 uv = s.xy / s.w * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x >= 1.0 || uv.y >= 1.0 || uv.y < 0.0) break;
        float gap = -q.z - texelFetch(tMirror, ivec2(uv * size), 0).a;
        // (Far behind something, it goes on past it.)
        if (gap > 0.0 && gap < step_ * 1.8 + 0.5) {
          float lo = last;
          float hi = t;
          for (int k = 0; k < 4; k++) {
            float m = 0.5 * (lo + hi);
            vec3 qm = o + d * m;
            vec4 sm = uProject * vec4(qm, 1.0);
            vec2 um = clamp(sm.xy / sm.w * 0.5 + 0.5, 0.0, 0.9999);
            if (-qm.z > texelFetch(tMirror, ivec2(um * size), 0).a) hi = m; else lo = m;
            uv = um;
          }
          vec2 e = smoothstep(vec2(0.0), vec2(0.08, 0.06), uv) * smoothstep(vec2(1.0), vec2(0.92, 0.94), uv);
          found = vec4(texture2D(tMirror, uv).rgb, e.x * e.y);
          break;
        }
        last = t;
        step_ *= grow;
        t += step_;
      }
      sky = mix(sky, found.rgb, found.a);
    }
    #endif
    // The sun glittering on it.
    vec3 H = normalize(V + uSunWay);
    float nh = max(N.y > 0.0 ? dot(N, H) : 0.0, 1e-3);
    float m2 = clamp(0.0011 + fine * 0.95, 0.0011, 0.12);
    float c2 = nh * nh;
    float D = exp((c2 - 1.0) / (c2 * m2)) / (3.14159 * m2 * c2 * c2);
    float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
    float nl = max(dot(N, uSunWay), 0.0);
    vec3 glitter = E * min(D * Fs * 0.25 / max(nv, 0.12), 260.0) * smoothstep(0.0, 0.1, nl);
    #ifdef SEE_UNDER
      vec3 col = mix(below * T + deep, sky, F * brim) + glitter * brim;
      float alpha = 1.0;
    #else
      // (Laid over the picture, it can only let all colours through alike:
      // as much as it does of red, which goes first, and the green and the
      // blue that sand down there would send back are put to its own.)
      vec3 bed = vec3(0.42, 0.36, 0.25) * (E * max(0.25, nl) / 3.14159 + uSkyLight * seen);
      vec3 col = sky * F + (deep + bed * (T - T.r)) * (1.0 - F) + glitter;
      float alpha = F + (1.0 - F) * (1.0 - T.r);
      #ifdef TONE_MAPPING
        // (A glint hides what is under it.)
        alpha = 1.0 - (1.0 - alpha) * exp(-dot(glitter, vec3(0.333)) * toneMappingExposure * 0.5);
      #endif
    #endif
    // Foam: where waves break, along the edge of the sand and round rocks,
    // where the crests are pinched on a windy day, and below the falls.
    vec2 drift = quick > 0.01 ? vFlow.xy * fract(uLifeTime * 0.25) * 2.0 : vec2(0.0);
    vec4 f0 = texture2D(tWeb, (vRest - drift) / 2.3 + slope * 0.03);
    vec4 f1 = texture2D(tWeb, vRest / 6.1 + 0.4 + uLifeTime * 0.004);
    vec4 f2 = texture2D(tWeb, (vRest - drift) / 0.83 + 0.7 + slope * 0.05);
    float lace = f0.r * 0.42 + f1.r * 0.26 + f2.r * 0.32 + (f0.g - 0.5) * 0.35;
    float near = sea * smoothstep(13.0, 2.0, shore) * smoothstep(-1.2, 0.2, shore);
    float broken = near * (smoothstep(0.35, 0.95, surf.x) * 0.95 + exp(-surf.y * 3.6) * 0.62) * smoothstep(1.9, 0.5, vWater.y) * (0.5 + 0.5 * uSwell);
    float edge = sea * smoothstep(0.34, 0.02, path) * 0.6 + (1.0 - sea) * smoothstep(0.1, 0.0, path) * 0.1;
    float caps = smoothstep(0.42, 0.95, a.w * uSwell * open + b.w * 0.06) * smoothstep(0.8, 1.6, uSwell) * 0.8;
    float foam = clamp(max(max(broken, edge), max(caps, vWater.w * 0.5)), 0.0, 1.0);
    foam = smoothstep(1.0 - foam * 1.1, 1.62 - foam * 0.9, lace + 0.42) * smoothstep(0.0, 0.2, foam);
    // Where it runs down over the rocks it is white in long threads, drawn
    // out the way it goes, and never still.
    if (vWater.w > 0.02) {
      vec2 way = quick > 0.01 ? vFlow.xy / max(length(vFlow.xy), 0.01) : vec2(0.0, 1.0);
      float white0 = 0.0;
      for (int k = 0; k < 2; k++) {
        float ph = fract(uLifeTime * 0.9 + 0.5 * float(k) + 0.13 * f1.g);
        vec2 q = vRest - way * (ph - 0.5) * 1.5;
        float th = 0.0;
        for (int j = 0; j < 9; j++) {
          vec2 at = q + way * (float(j) - 4.0) * 0.21;
          th += texture2D(tSoft, vec2(at.x * 0.47 + at.y * 0.36, at.y * 0.47 - at.x * 0.36) + 0.37 * float(k)).b + 0.55 * texture2D(tSoft, at * 1.31 + 0.2).g;
        }
        white0 += th / 13.95 * (1.0 - abs(ph * 2.0 - 1.0));
      }
      float wild = clamp(vWater.w, 0.0, 1.0);
      foam = mix(foam * (1.0 - smoothstep(0.02, 0.3, wild)), 1.0, smoothstep(-0.15, 0.6, (white0 - 0.5) * 7.0 + wild * 0.95 - 0.5) * smoothstep(0.02, 0.35, wild));
    }
    vec3 white = vec3(0.78, 0.82, 0.84) * (E * max(0.25, nl) / 3.14159 + uSkyLight * seen + lampShare(level.y) / 3.14159);
    col = mix(col, white, foam * 0.92 * brim);
    alpha = mix(alpha, 1.0, foam * 0.92);
    // (Far out it becomes the band of sea the sky's picture has under the
    // horizon: atmosphere.js.)
    float out_ = smoothstep(uNearFar.y * 0.45, uNearFar.y * 0.85, dist);
    #ifdef SEE_UNDER
      col = throughAir(col, vLife);
      col = mix(col, beyond(-V), out_);
    #else
      col = throughAir(col / max(alpha, 0.02), vLife);
      alpha *= brim;
    #endif
    gl_FragColor = vec4(min(col, vec3(260.0)), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #ifndef SEE_UNDER
      // (Laid over what is under it, which is in the screen's colours already.)
      gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 1.0) * alpha;
    #endif
  }
`;

const FALL_VERT = /* glsl */ `
  attribute vec4 aFall;
  uniform float uLifeTime;
  uniform sampler2D tSoft;
  varying vec3 vLife;
  varying vec4 vFall;
  varying vec3 vN;
  void main() {
    vec3 p = position;
    vFall = aFall;
    vN = normal;
    // (It leaps out from the lip, and swells and frays as it comes down; the
    // outer of its two veils is thrown further.)
    float d = max(aFall.y, 0.0);
    vec4 n = texture2D(tSoft, vec2(aFall.x * 0.23 + aFall.w * 0.4, sqrt(d + 0.3) * 0.5 - uLifeTime * 0.55));
    p += normal * (0.06 + 0.1 * aFall.w + (0.2 + 0.12 * aFall.w) * sqrt(d) + (n.g - 0.5) * 0.5 * min(1.0, d));
    vec3 across = vec3(normal.z, 0.0, -normal.x);
    p += across * (aFall.z - 0.5) * 0.1 * sqrt(d);
    vLife = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const FALL_FRAG = /* glsl */ `
  varying vec3 vLife;
  varying vec4 vFall;
  varying vec3 vN;
  uniform sampler2D tSoft;
  uniform vec3 uSunLight;
  uniform vec3 uSkyLight;
  ${LIFE_PARS}
  void main() {
    // Threads of white water, falling faster the further they have come.
    float d = max(vFall.y, 0.0);
    float t = uLifeTime * (1.15 + 0.2 * vFall.w);
    float run = sqrt(d + 0.35) * 1.5 - t;
    float x = vFall.x + vFall.w * 3.7;
    float a = texture2D(tSoft, vec2(x * 0.21, run * 0.13)).g;
    float b = texture2D(tSoft, vec2(x * 0.62 + 0.3, run * 0.2 + 0.2)).b;
    float c = texture2D(tSoft, vec2(x * 1.9 + 0.7, run * 0.3)).a;
    float thread = (a * 0.4 + b * 0.36 + c * 0.24 - 0.5) * 3.4;
    // Frayed at its sides, thick in the middle, thinner the further down.
    float side = min(vFall.z, 1.0 - vFall.z) * 2.0;
    float thick = smoothstep(0.0, 0.75, side + (a - 0.5) * 1.1) * 1.25 - 0.36 - 0.42 * vFall.w - 0.05 * d;
    float w = smoothstep(-0.25, 0.55, thread + thick) * smoothstep(0.0, 0.22, side + (b - 0.5) * 0.35);
    vec2 level = levelsAt(vLife + vN * 0.6);
    float lit = farShadow(vLife + vN * 0.4) * smoothstep(0.55, 0.9, level.x);
    vec3 E = uSunLight * lit;
    float face = 0.4 + 0.6 * max(dot(vN, uSunWay), 0.0);
    // (Thick water is blue-grey deep in it, white where it is broken up.)
    float broken = smoothstep(-0.4, 0.9, thread + 0.12 * d);
    vec3 tint = mix(vec3(0.34, 0.45, 0.5), vec3(0.86, 0.9, 0.92), broken);
    vec3 col = tint * (E * face * 0.26 + uSkyLight * skyShare(level.x) * 0.9 + lampShare(level.y) * 0.3);
    col = throughAir(col, vLife);
    gl_FragColor = vec4(col, w * (0.62 + 0.34 * broken) * smoothstep(-0.05, 0.25, d + 0.05));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The mist and the spray where it lands: soft puffs, drifting up and out.
const MIST_VERT = /* glsl */ `
  attribute vec4 aSpot;
  attribute vec4 aPuff;
  uniform float uLifeTime;
  uniform vec4 uWindy;
  varying vec2 vUv2;
  varying vec3 vLife;
  varying float vAge;
  varying float vSort;
  void main() {
    float rate = 0.2 + 0.16 * aPuff.y;
    vAge = fract(uLifeTime * rate + aPuff.x);
    vSort = aPuff.z;
    float turn = floor(uLifeTime * rate + aPuff.x);
    float way = aPuff.w * 6.283 + turn * 2.4;
    float big = min(1.4, 0.5 + aSpot.w * 0.12);
    vec3 c = aSpot.xyz + vec3(cos(way), 0.0, sin(way)) * (0.25 + vAge * 1.1) * big;
    c.xz += uWindy.xy * uWindy.z * vAge * 0.5;
    c.y += 0.1 + (vAge * 1.3 - vAge * vAge * 0.75) * big * (0.6 + 0.8 * aPuff.y);
    float size = (0.35 + 0.95 * vAge) * big * (0.7 + 0.6 * aPuff.y);
    vec4 v = viewMatrix * vec4(c, 1.0);
    vUv2 = position.xy;
    float a = aPuff.x * 6.3 + vAge * (aPuff.y - 0.5) * 2.0;
    v.xy += mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * size;
    vLife = c;
    gl_Position = projectionMatrix * v;
  }
`;
const MIST_FRAG = /* glsl */ `
  varying vec2 vUv2;
  varying vec3 vLife;
  varying float vAge;
  varying float vSort;
  uniform sampler2D tSoft;
  uniform vec3 uSunLight;
  uniform vec3 uSkyLight;
  ${LIFE_PARS}
  void main() {
    float r = length(vUv2);
    float n = texture2D(tSoft, vUv2 * 0.2 + vSort * 7.0).g;
    float a = smoothstep(1.0, 0.1, r + (n - 0.5) * 0.9) * smoothstep(0.0, 0.12, vAge) * pow(1.0 - vAge, 1.4) * 0.3;
    if (a < 0.004) discard;
    vec2 level = levelsAt(vLife + vec3(0.0, 0.5, 0.0));
    vec3 E = uSunLight * farShadow(vLife) * smoothstep(0.55, 0.9, level.x);
    vec3 col = vec3(0.86, 0.9, 0.93) * (E * 0.2 + uSkyLight * skyShare(level.x) * 0.95 + lampShare(level.y) * 0.3);
    gl_FragColor = vec4(throughAir(col, vLife), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Shafts of sunlight slanting down through the water, for someone in it: they
// stand where they are as you swim by, and come and go with the waves.
const SHAFTS = { many: 90, over: 30, long: 15 };
const SHAFT_VERT = /* glsl */ `
  attribute vec4 aShaft;
  uniform vec4 uDive;
  uniform float uLifeTime;
  uniform vec3 uSunWay;
  uniform float uDeep;
  varying vec2 vAcross;
  varying float vShine;
  varying float vFar;
  void main() {
    vec2 at = cameraPosition.xz + (fract((aShaft.xy * ${SHAFTS.over.toFixed(1)} - cameraPosition.xz) / ${SHAFTS.over.toFixed(1)}) - 0.5) * ${SHAFTS.over.toFixed(1)};
    vec2 lean = uSunWay.xz / 1.33;
    vec3 way = vec3(-lean.x, -sqrt(max(0.05, 1.0 - dot(lean, lean))), -lean.y);
    float t = uLifeTime * (0.35 + 0.3 * aShaft.z) + aShaft.w * 40.0;
    vShine = max(0.0, 0.25 + sin(t) * 0.45 + sin(t * 1.7 + 1.0) * 0.3) * uDeep;
    vec3 p = vec3(at.x, uDive.w, at.y) + way * (1.0 - uv.y) * ${SHAFTS.long.toFixed(1)};
    vFar = distance(p, cameraPosition);
    vec3 side = normalize(cross(way, p - cameraPosition));
    p += side * position.x * (0.25 + 1.5 * aShaft.z * aShaft.z * aShaft.z) * (1.0 + 0.7 * (1.0 - uv.y));
    vShine *= smoothstep(${(SHAFTS.over * 0.5).toFixed(1)}, ${(SHAFTS.over * 0.3).toFixed(1)}, distance(at, cameraPosition.xz)) * smoothstep(1.0, 4.0, vFar);
    vAcross = vec2(position.x * 2.0, 1.0 - uv.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const SHAFT_FRAG = /* glsl */ `
  uniform vec3 uSunLight;
  varying vec2 vAcross;
  varying float vShine;
  varying float vFar;
  void main() {
    float a = pow(max(0.0, 1.0 - vAcross.x * vAcross.x), 3.0) * smoothstep(0.0, 0.16, vAcross.y) * pow(1.0 - vAcross.y, 1.3) * vShine;
    vec3 swallow = exp(-vec3(0.46, 0.085, 0.062) * (vFar + vAcross.y * ${SHAFTS.long.toFixed(1)}));
    #ifdef TONE_MAPPING
      // (Laid over what is in the screen's colours already.)
      a *= 0.22;
    #endif
    gl_FragColor = vec4(uSunLight * swallow * a * 0.022, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
class Shafts extends THREE.Mesh {
  constructor(uniforms) {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    g.setIndex(plane.index);
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('uv', plane.attributes.uv);
    const r = seeded(77);
    g.setAttribute('aShaft', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SHAFTS.many * 4 }, r), 4));
    g.instanceCount = SHAFTS.many;
    super(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uDeep: { value: 0 } }, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.frustumCulled = false;
    this.visible = false;
    this.renderOrder = 5;
  }

  // How much of them there is to see: by how deep it is, and the sun.
  show(deep, sun) {
    this.material.uniforms.uDeep.value = deep * ease(0.05, 0.3, sun);
    this.visible = this.material.uniforms.uDeep.value > 0.01;
  }
}
const ease = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- where it is

// The water of an island: a sheet of it over each patch (ground.js), and its
// falls. place: where the island's cells are, if not where they say
// (across.js): then only what lies above the sea, which is the same one for
// all. (The shaders go by where it is in the world: the shapes are made
// there.)
class Sheets {
  constructor(world, ground, place = null) {
    this.world = world;
    this.ground = ground;
    this.place = place;
    this.group = new THREE.Group();
    this.group.name = 'water';
    this.patches = new Map();
    const n = world.W * world.D;
    this.level = new Int16Array(n);
    this.shore = new Float32Array(n);
    this.flow = new Float32Array(n * 2);
    this.tumble = new Float32Array(n);
  }

  // Where the water stands in every column, how far it is from the shore,
  // which way it runs and where it tumbles.
  survey() {
    const { flow, level, shore, tumble, world } = this;
    const { W, D, H, sea, blocks } = world;
    for (let c = 0; c < W * D; c++) {
      let y = H - 1;
      const base = c * H;
      while (y >= 0 && blocks[base + y] !== B.WATER) y--;
      // (A floe lies in the sea, which goes on under it.)
      if (y === sea - 1 && blocks[base + sea] === B.ICE) y = sea;
      level[c] = y;
    }
    // How far off the shore (blocks): out from every column with no water, or
    // water at another height.
    const FAR = 60;
    const DIAG = Math.SQRT2;
    for (let c = 0; c < W * D; c++) shore[c] = level[c] === sea ? FAR : 0;
    const pass = (x0, x1, sx, z0, z1, sz) => {
      for (let x = x0; x !== x1; x += sx) {
        for (let z = z0; z !== z1; z += sz) {
          const c = x * D + z;
          if (!shore[c]) continue;
          let d = shore[c];
          for (const [a, b, k] of [[-sx, 0, 1], [0, -sz, 1], [-sx, -sz, DIAG], [-sx, sz, DIAG]]) {
            if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
            d = Math.min(d, shore[c + a * D + b] + k);
          }
          shore[c] = d;
        }
      }
    };
    pass(0, W, 1, 0, D, 1);
    pass(W - 1, -1, -1, D - 1, -1, -1);
    // (And in on the land, a little way, the other way: how far from the sea.)
    const inland = new Float32Array(W * D).fill(0);
    for (let c = 0; c < W * D; c++) inland[c] = shore[c] ? 0 : 9;
    for (let r = 0; r < 3; r++) {
      for (let x = 0; x < W; x++) {
        for (let z = 0; z < D; z++) {
          const c = x * D + z;
          if (!inland[c]) continue;
          for (const [a, b, k] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, DIAG], [1, -1, DIAG], [-1, 1, DIAG], [-1, -1, DIAG]]) {
            if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
            inland[c] = Math.min(inland[c], inland[c + a * D + b] + k);
          }
        }
      }
    }
    for (let c = 0; c < W * D; c++) shore[c] = shore[c] ? shore[c] - 0.5 : 0.5 - inland[c];
    // Inland, it runs towards lower water: from every place it can spill
    // over, back up through what is at one height.
    flow.fill(0);
    tumble.fill(0);
    const far = new Int32Array(W * D).fill(-1);
    const queue = [];
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const c = x * D + z;
        if (level[c] <= sea) continue;
        for (const [a, b] of near) {
          if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
          const o = level[(x + a) * D + z + b];
          if (o >= sea && o < level[c]) {
            flow[c * 2] += a;
            flow[c * 2 + 1] += b;
            tumble[c] = Math.max(tumble[c], 0.55);
            tumble[(x + a) * D + z + b] = Math.max(tumble[(x + a) * D + z + b], Math.min(1, 0.45 + (level[c] - o) * 0.14));
            if (far[c] < 0) {
              far[c] = 0;
              queue.push(c);
            }
          }
        }
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      const x = Math.floor(c / D);
      const z = c % D;
      for (const [a, b] of near) {
        if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
        const o = (x + a) * D + z + b;
        if (level[o] !== level[c] || far[o] >= 0 || level[o] <= sea) continue;
        far[o] = far[c] + 1;
        queue.push(o);
      }
    }
    for (let i = queue.length - 1; i >= 0; i--) {
      const c = queue[i];
      if (!far[c]) continue;
      const x = Math.floor(c / D);
      const z = c % D;
      for (const [a, b] of near) {
        if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
        const o = (x + a) * D + z + b;
        if (level[o] === level[c] && far[o] >= 0 && far[o] < far[c]) {
          flow[c * 2] += a;
          flow[c * 2 + 1] += b;
        }
      }
      // (Wide water runs slower.)
      let wide = 0;
      for (let k = -3; k <= 3; k++) for (const o of [c + k, c + k * D]) if (o >= 0 && o < W * D && level[o] === level[c]) wide++;
      const l = Math.hypot(flow[c * 2], flow[c * 2 + 1]) || 1;
      const speed = 1.5 * Math.max(0.08, Math.min(1, 1.25 - wide / 12));
      flow[c * 2] *= speed / l;
      flow[c * 2 + 1] *= speed / l;
    }
  }

  // Everything afresh: the sheet over each patch, and the falls.
  build() {
    for (const m of this.patches.values()) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.patches.clear();
    const { W, D } = this.world;
    for (let px = 0; px * PATCH < W; px++) for (let pz = 0; pz * PATCH < D; pz++) this.patch(px, pz);
    this.buildFalls();
  }

  // A shape made among the island's cells, put where they are.
  put(g) {
    if (!this.place) return;
    g.applyMatrix4(this.place);
    const flow = g.getAttribute('aFlow');
    for (let i = 0; i < (flow?.count ?? 0); i++) {
      tmpV.fromBufferAttribute(flow, i).set(tmpV.x, 0, tmpV.y).transformDirection(this.place).multiplyScalar(Math.hypot(flow.getX(i), flow.getY(i)));
      flow.setXY(i, tmpV.x, tmpV.z);
    }
  }

  // Whether the sheet of water goes over column (x, z): where there is water
  // at height y, and a little way in under the land beside it, for the waves
  // to run up.
  over(x, z, y) {
    const { level, world } = this;
    const { W, D, sea } = world;
    if (x < 0 || z < 0 || x >= W || z >= D) return false;
    const own = level[x * D + z];
    if (own === y) return true;
    // (And the sea a little way up the bed of a stream running into it.)
    return (own < y || (y === sea && own === sea + 1)) && LAND_OF[world.get(x, y, z)] >= 0;
  }

  patch(px, pz) {
    const { flow, ground, level, shore, tumble, world } = this;
    const { W, D, sea } = world;
    const pos = [];
    const wat = [];
    const flo = [];
    const idx = [];
    const seen = new Map();
    const at = (c, f) => f[c];
    // A value at a corner of the columns: the mean of the four round it.
    const mean = (i, k, y, get, other) => {
      let s = 0;
      let n = 0;
      for (let a = 0; a < 4; a++) {
        const x = i - 1 + (a & 1);
        const z = k - 1 + (a >> 1);
        if (x < 0 || z < 0 || x >= W || z >= D) continue;
        const c = x * D + z;
        if (other && Math.abs(level[c] - y) > 1) continue;
        s += get(c, x, z);
        n++;
      }
      return n ? s / n : 0;
    };
    // Where water stepping down meets at a corner, however many steps, it
    // is all at one height; into the sea it runs down to the sea's. Past
    // its bank it goes under the land, however low that is.
    const meet = (i, k, y) => {
      const all = [];
      let land = Infinity;
      for (let a = 0; a < 4; a++) {
        const x = i - 1 + (a & 1);
        const z = k - 1 + (a >> 1);
        if (x < 0 || z < 0 || x >= W || z >= D) continue;
        const c = x * D + z;
        if (level[c] >= sea) all.push(level[c]);
        land = Math.min(land, ground.corners[c * 4 + 3 - a] || ground.top[c] + 1);
      }
      all.sort((a, b) => a - b);
      let from = all.indexOf(y);
      if (from < 0) return Math.min(y, land - WATER_UP - 0.08);
      let to = from;
      while (from > 0 && all[from] - all[from - 1] <= 1) from--;
      while (to + 1 < all.length && all[to + 1] - all[to] <= 1) to++;
      if (all[from] === sea) return sea;
      let sum = 0;
      for (let a = from; a <= to; a++) sum += all[a];
      return sum / (to - from + 1);
    };
    const corner = (i, k, y) => {
      const key = `${i},${k},${y}`;
      if (seen.has(key)) return seen.get(key);
      const isSea = y === sea;
      const h = isSea ? y : meet(i, k, y);
      const deep = mean(i, k, y, (c, x, z) => {
        const a = (i > x ? 1 : 0) + (k > z ? 2 : 0);
        return h + WATER_UP - (ground.corners[c * 4 + a] || ground.top[c] + 1);
      }, false);
      const v = pos.length / 3;
      pos.push(i, h + WATER_UP, k);
      wat.push(isSea ? mean(i, k, y, (c) => at(c, shore), false) : 0.5, deep, isSea ? 1 : 0, mean(i, k, y, (c) => tumble[c], true));
      flo.push(mean(i, k, y, (c) => flow[c * 2], true), mean(i, k, y, (c) => flow[c * 2 + 1], true), 0);
      seen.set(key, v);
      return v;
    };
    for (let x = px * PATCH; x < Math.min(W, (px + 1) * PATCH); x++) {
      for (let z = pz * PATCH; z < Math.min(D, (pz + 1) * PATCH); z++) {
        const own = level[x * D + z];
        const heights = new Set(own >= 0 ? [own] : []);
        // (The water beside it, coming in under this column's land.)
        for (let a = -2; a <= 2; a++) {
          for (let b = -2; b <= 2; b++) {
            if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || Math.abs(a) + Math.abs(b) > 3) continue;
            const y = level[(x + a) * D + z + b];
            if (y >= 0 && (y === sea || Math.max(Math.abs(a), Math.abs(b)) <= 1) && this.over(x, z, y)) heights.add(y);
          }
        }
        for (const y of heights) {
          if (this.place && y <= sea) continue;
          const a = corner(x, z, y);
          const b = corner(x, z + 1, y);
          const c = corner(x + 1, z + 1, y);
          const d = corner(x + 1, z, y);
          idx.push(a, b, c, a, c, d);
        }
      }
    }
    if (!idx.length) return;
    // Cut finer, for the waves along the shore to be round.
    const g = refine(pos, wat, flo, idx, 2);
    const mesh = new THREE.Mesh(g, this.material);
    mesh.name = 'water';
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = -3;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((px + 0.5) * PATCH, sea + 10, (pz + 0.5) * PATCH), 30);
    this.put(g);
    this.group.add(mesh);
    this.patches.set(`${px},${pz}`, mesh);
  }

  // Sheets of falling water, wherever a column of it stands a block and
  // more over the next.
  buildFalls() {
    const { level, world } = this;
    const { W, D, sea } = world;
    if (this.fallMesh) {
      this.group.remove(this.fallMesh);
      this.fallMesh.geometry.dispose();
      this.fallMesh = null;
    }
    const pos = [];
    const nor = [];
    const fall = [];
    const idx = [];
    this.spray = [];
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const y = level[x * D + z];
        if (y <= sea) continue;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) continue;
          const o = level[(x + a) * D + z + b];
          if (o < 0 || o > y - 2) continue;
          // Whether it goes on to either side.
          const side = (s) => {
            const xx = x + (b ? s : 0);
            const zz = z + (a ? s : 0);
            return xx >= 0 && zz >= 0 && xx < W && zz < D && level[xx * D + zz] === y && level[(xx + a) * D + zz + b] <= y - 2 && level[(xx + a) * D + zz + b] >= 0;
          };
          const left = side(-1) ? 0.5 : 0;
          const right = side(1) ? 0.5 : 1;
          const top = y + WATER_UP;
          const down = o + WATER_UP;
          const rows = Math.max(3, Math.ceil((top - down) * 2));
          // (Where it ends it spreads a little past the edge of its block.)
          const from = side(-1) ? 0 : -0.16;
          const to = side(1) ? 1 : 1.16;
          for (const veil of [0, 1]) {
            const v0 = pos.length / 3;
            for (let r = 0; r <= rows; r++) {
              const yy = top + (down - 0.15 - top) * (r / rows);
              for (let k = 0; k <= 4; k++) {
                const t = from + ((to - from) * k) / 4;
                pos.push(x + (a > 0 ? 1 : a < 0 ? 0 : t), yy, z + (b > 0 ? 1 : b < 0 ? 0 : t));
                nor.push(a, 0, b);
                fall.push((a ? z : x) + t, top - yy, left + ((right - left) * k) / 4, veil);
              }
            }
            for (let r = 0; r < rows; r++) {
              for (let k = 0; k < 4; k++) {
                const v = v0 + r * 5 + k;
                idx.push(v, v + 5, v + 1, v + 1, v + 5, v + 6);
              }
            }
          }
          this.spray.push({ x: x + 0.5 + a * 0.9, y: down, z: z + 0.5 + b * 0.9, tall: top - down });
        }
      }
    }
    if (!idx.length) {
      this.buildMist();
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 4));
    g.setIndex(idx);
    this.put(g);
    this.fallMesh = new THREE.Mesh(g, this.falls);
    this.fallMesh.renderOrder = -2;
    this.fallMesh.matrixAutoUpdate = false;
    this.fallMesh.name = 'falls';
    this.group.add(this.fallMesh);
    this.buildMist();
  }

  // Puffs of mist where falling water lands.
  buildMist() {
    if (this.mist) {
      this.group.remove(this.mist);
      this.mist.geometry.dispose();
      this.mist = null;
    }
    const each = this.quality === 'low' ? 5 : 11;
    const spots = this.spray.slice(0, 60);
    if (!spots.length) return;
    const spot = [];
    const puff = [];
    let n = 0;
    for (const s of spots) {
      if (this.place) tmpV.set(s.x, s.y, s.z).applyMatrix4(this.place);
      else tmpV.set(s.x, s.y, s.z);
      for (let i = 0; i < each; i++) {
        spot.push(tmpV.x, tmpV.y, tmpV.z, s.tall);
        const f = (k) => (Math.sin(++n * 12.9898 + k * 78.233) * 43758.5453) % 1;
        puff.push(Math.abs(f(1)), Math.abs(f(2)), Math.abs(f(3)), Math.abs(f(4)));
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 4));
    g.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(puff), 4));
    this.mist = new THREE.Mesh(g, this.misty);
    this.mist.name = 'mist';
    this.mist.frustumCulled = false;
    this.mist.matrixAutoUpdate = false;
    this.mist.renderOrder = -1;
    this.group.add(this.mist);
  }

  // Blocks changed: whether any of it was water, or beside some.
  cellsChanged(cells) {
    const { level, world } = this;
    const { W, D } = world;
    for (let i = 0; i < cells.length && !this.stale; i += 4) {
      const [x, y, z] = [cells[i], cells[i + 1], cells[i + 2]];
      for (let a = -2; a <= 2 && !this.stale; a++) for (let b = -2; b <= 2; b++) if (x + a >= 0 && z + b >= 0 && x + a < W && z + b < D && level[(x + a) * D + z + b] >= y - 1) this.stale = true;
      if (cells[i + 3] === B.WATER) this.stale = true;
    }
  }

  keepUp() {
    if (!this.stale) return;
    this.stale = false;
    this.survey();
    this.build();
  }
}

// The ponds, streams and falls of an island across the sea, in the water of
// this one (`main`: its Water).
export class Pools extends Sheets {
  constructor(world, ground, main, place) {
    super(world, ground, place);
    this.main = main;
    main.group.add(this.group);
    this.survey();
    this.build();
  }

  get material() {
    return this.main.material;
  }

  get falls() {
    return this.main.falls;
  }

  get misty() {
    return this.main.misty;
  }

  get quality() {
    return this.main.quality;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry?.dispose());
  }
}

const tmpV = new THREE.Vector3();

export class Water extends Sheets {
  constructor(gl, world, ground, sky, noise, quality) {
    super(world, ground);
    this.gl = gl;
    this.sky = sky;
    const way = ((world.seed ?? 1) * 0.7) % 6.28;
    this.big = new Swell(BIG, { from: 2, to: 15, steep: 0.21, spread: 0.7, seed: 11, way });
    this.small = new Swell(SMALL, { from: 2, to: 26, steep: 0.2, spread: 1.5, seed: 29, way });
    this.uniforms = {
      ...life,
      ...sky.uniforms,
      tMove: { value: this.big.target.textures[0] },
      tSlopeBig: { value: this.big.target.textures[1] },
      tSlopeSmall: { value: this.small.target.textures[1] },
      tSoft: { value: noise.soft },
      tWeb: { value: noise.web },
      tScene: { value: null },
      tSceneDepth: { value: null },
      tMirror: { value: null },
      uScreen: { value: new THREE.Vector2(1, 1) },
      uNearFar: { value: new THREE.Vector2(0.1, 1000) },
      uProject: { value: new THREE.Matrix4() },
      uSwell: { value: 1 },
      uRain: { value: 0 },
      uSunLight: { value: new THREE.Vector3() },
      uSkyLight: { value: new THREE.Vector3() },
    };
    this.falls = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: FALL_VERT, fragmentShader: FALL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.misty = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false });
    // Just before the water, a copy of the picture so far — all that is
    // solid — for it to show what is under it; and a small one, for what
    // stands round it to be mirrored in it.
    this.copy = this.mirror = null;
    this.shrink = mirrorBrush(this.uniforms);
    const spot = new THREE.BufferGeometry();
    spot.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    this.before = new THREE.Mesh(spot, new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, depthTest: false }));
    this.before.frustumCulled = false;
    this.before.renderOrder = -4;
    this.before.onBeforeRender = (g, scene, camera) => this.takeCopy(camera);
    this.group.add(this.before);
    this.shafts = new Shafts(this.uniforms);
    this.group.add(this.shafts);
    this.setQuality(quality);
    this.survey();
    this.build();
  }

  setQuality(quality) {
    if (quality === this.quality) return;
    this.quality = quality;
    const see = quality !== 'low';
    const defines = see ? { SEE_UNDER: 1, SOFT_EDGE: 1, ...(quality === 'high' ? { MIRROR: 19 } : { MIRROR: 12 }) } : {};
    const old = this.material;
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
      ...(see ? { blending: THREE.NoBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }),
    });
    this.group.traverse((o) => {
      if (o.isMesh && o.material === old) o.material = this.material;
    });
    old?.dispose();
    this.before.visible = see;
    if (!see) this.dropCopy();
  }

  dropCopy() {
    this.copy?.depthTexture?.dispose();
    this.copy?.dispose();
    this.mirror?.dispose();
    this.copy = this.mirror = null;
  }

  takeCopy(camera) {
    const { gl } = this;
    const from = gl.getRenderTarget();
    if (!from) return;
    const { width, height } = from;
    if (!this.copy || this.copy.width !== width || this.copy.height !== height || this.copy.texture.type !== from.texture.type) {
      this.dropCopy();
      this.copy = new THREE.WebGLRenderTarget(width, height, { type: from.texture.type, depthTexture: new THREE.DepthTexture(width, height) });
      this.copy.texture.generateMipmaps = false;
      gl.initRenderTarget(this.copy);
      gl.setRenderTarget(from);
      this.mirror = new THREE.WebGLRenderTarget(Math.max(1, width >> 2), Math.max(1, height >> 2), { type: THREE.HalfFloatType, depthBuffer: false });
    }
    const ctx = gl.getContext();
    const src = gl.properties.get(from);
    const fb = from.samples > 0 ? src.__webglMultisampledFramebuffer : src.__webglFramebuffer;
    ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER, fb);
    ctx.bindFramebuffer(ctx.DRAW_FRAMEBUFFER, gl.properties.get(this.copy).__webglFramebuffer);
    ctx.disable(ctx.SCISSOR_TEST);
    ctx.blitFramebuffer(0, 0, width, height, 0, 0, width, height, ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT, ctx.NEAREST);
    ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER, fb);
    ctx.bindFramebuffer(ctx.DRAW_FRAMEBUFFER, fb);
    const u = this.uniforms;
    u.tScene.value = this.copy.texture;
    u.tSceneDepth.value = this.copy.depthTexture;
    u.tMirror.value = this.mirror.texture;
    u.uScreen.value.set(width, height);
    u.uProject.value.copy(camera.projectionMatrix);
    u.uNearFar.value.set(camera.near, camera.far);
    paint(gl, this.shrink, this.mirror);
  }

  // And the open sea out to the horizon.
  build() {
    super.build();
    this.openSea();
  }

  // The sea beyond the map, in rings out to the horizon.
  openSea() {
    const { W, D, sea } = this.world;
    if (this.wide) {
      this.group.remove(this.wide);
      this.wide.geometry.dispose();
    }
    // (Between the blocks as well, but for a low quality.)
    let edge = brink(this.ground);
    if (this.quality !== 'low') {
      edge = edge.flatMap((a, i) => {
        const b = edge[(i + 1) % edge.length];
        return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]];
      });
    }
    const rings = [0, 1, 2, 3.5, 5, 7, 9.5, 12.5, 16, 20, 25, 31, 38, 46, 56, 68, 82, 100, 125, 160, 210, 290, 420, 700, 1100, 1480];
    const pos = [];
    const wat = [];
    const idx = [];
    for (const d of rings) {
      for (const [x, z, h] of edge) {
        const fx = x <= 0 ? -1 : x >= W ? 1 : 0;
        const fz = z <= 0 ? -1 : z >= D ? 1 : 0;
        pos.push(x + fx * d, sea + WATER_UP, z + fz * d);
        const cx = Math.min(W - 1, Math.max(0, Math.floor(x)));
        const cz = Math.min(D - 1, Math.max(0, Math.floor(z)));
        wat.push(Math.max(this.shore[cx * D + cz], 0) + d, sea + WATER_UP - bedOut(sea, h, d, x, z), 1, 0);
      }
    }
    const n = edge.length;
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let k = 0; k < n; k++) {
        const a = r * n + k;
        const b = r * n + ((k + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aWater', new THREE.Float32BufferAttribute(wat, 4));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    this.wide = new THREE.Mesh(g, this.material);
    this.wide.name = 'open sea';
    this.wide.frustumCulled = false;
    this.wide.matrixAutoUpdate = false;
    this.wide.renderOrder = -3;
    this.group.add(this.wide);
  }

  update(dt, { sun, windy, rain, camera }) {
    this.keepUp();
    const u = this.uniforms;
    this.big.update(this.gl, dt * 0.9);
    this.small.update(this.gl, dt * 0.8);
    const swell = 0.55 + windy * 0.75;
    u.uSwell.value += (swell - u.uSwell.value) * Math.min(1, dt * 0.3);
    u.uRain.value += (rain - u.uRain.value) * Math.min(1, dt);
    u.uSunLight.value.set(sun.r, sun.g, sun.b);
    u.uNearFar.value.set(camera.near, camera.far);
    this.dive(camera.position, sun);
  }

  // Whether you look out from under it, and what it looks like in there.
  dive(eye, sun) {
    const { world } = this;
    const { uDive, uSunWay } = life;
    const [x, z] = [Math.floor(eye.x), Math.floor(eye.z)];
    let y = Math.floor(eye.y);
    let top = 0;
    if (world.inBounds(x, y, z)) {
      if (world.get(x, y, z) === B.WATER) {
        while (world.get(x, y + 1, z) === B.WATER) y++;
        top = y + WATER_UP;
      }
    } else if (y > 0 && y <= world.sea) top = world.sea + WATER_UP;
    if (eye.y >= top) top = 0;
    uDive.value.w = top;
    let bed = y;
    while (bed > 0 && world.get(x, bed, z) === B.WATER) bed--;
    this.shafts.show(top ? ease(1.5, 4, top - bed) : 0, uSunWay.value.y);
    if (!top) return;
    const light = this.uniforms.uSkyLight.value;
    const down = Math.max(uSunWay.value.y, 0) * 0.9;
    const of = (murk, takes, a, b) => ((murk * (a * down + b * 3.14)) / takes) * 1.1 * Math.exp(-takes * (top - eye.y) * 0.5);
    uDive.value.x = of(0.0024, 0.46, sun.r, light.x);
    uDive.value.y = of(0.003, 0.085, sun.g, light.y);
    uDive.value.z = of(0.0032, 0.062, sun.b, light.z);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry?.dispose());
    this.material.dispose();
    this.falls.dispose();
    this.misty.dispose();
    this.big.dispose();
    this.small.dispose();
    this.before.material.dispose();
    this.shafts.material.dispose();
    this.shrink.dispose();
    this.dropCopy();
  }
}

// A sheet of squares cut into k by k smaller ones each, sharing corners.
function refine(pos, wat, flo, idx, k) {
  const P = [];
  const A = [];
  const F = [];
  const I = [];
  const have = new Map();
  const put = (x, y, z, w, f) => {
    const key = `${Math.round(x * 8)},${Math.round(z * 8)},${Math.round(y * 4)}`;
    let v = have.get(key);
    if (v === undefined) {
      v = P.length / 3;
      P.push(x, y, z);
      A.push(...w);
      F.push(...f);
      have.set(key, v);
    }
    return v;
  };
  for (let q = 0; q < idx.length; q += 6) {
    // (a, b, c, d: x0z0, x0z1, x1z1, x1z0.)
    const c = [idx[q], idx[q + 1], idx[q + 2], idx[q + 5]];
    const lerp = (arr, n, u, v) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push((arr[c[0] * n + i] * (1 - v) + arr[c[1] * n + i] * v) * (1 - u) + (arr[c[3] * n + i] * (1 - v) + arr[c[2] * n + i] * v) * u);
      return out;
    };
    const grid = [];
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k; j++) grid.push(put(...lerp(pos, 3, i / k, j / k), lerp(wat, 4, i / k, j / k), lerp(flo, 3, i / k, j / k)));
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) {
        const a = grid[i * (k + 1) + j];
        const b = grid[i * (k + 1) + j + 1];
        const d = grid[(i + 1) * (k + 1) + j];
        const e = grid[(i + 1) * (k + 1) + j + 1];
        I.push(a, b, e, a, e, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aWater', new THREE.Float32BufferAttribute(A, 4));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(F, 3));
  g.setIndex(I);
  return g;
}
