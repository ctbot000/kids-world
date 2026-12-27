// The sky over a Real Island (render/life/index.js), worked out as light really
// goes through air: sunlight scattered by the air itself (blue overhead, red
// at either end of the day), by the haze low down over the sea and by the
// ozone high up, into a small table of the whole sky drawn afresh as the
// sun moves (after Hillaire, "A Scalable and Production Ready Sky and
// Atmosphere Rendering Technique", 2020). Fair-weather clouds drift through
// it, real volumes of mist marched through ray by ray, a little of the sky
// each frame, lit by the sun. At night the full moon lights the same air,
// and the stars come out.
//
// All the light there is on the island comes from here: the sun's (or the
// moon's) colour, what the sky gives everything from every side (`env`, for
// three's materials to be lit by), and the haze far things fade into, which
// is the very sky behind them.
import * as THREE from '../../../vendor/three.module.js';
import { brush, NOISE_GLSL, paint, rehearsing } from './paint.js';

// How bright the sun is above the air, and the full moon (a good deal
// brighter than the real one next to it: nights here are for playing in).
const SUN = 14;
const MOON = 0.42;

// The air: what scatters and what swallows light in it, by height, per km.
const AIR_GLSL = /* glsl */ `
  const float PI_ = 3.14159265;
  const float GROUND = 6360.0;
  const float TOP = 6460.0;
  const vec3 RAYLEIGH = vec3(5.802, 13.558, 33.1) * 1e-3;
  const vec3 OZONE = vec3(0.650, 1.881, 0.085) * 1e-3;
  uniform float uMist;
  void airAt(float h, out vec3 rs, out float ms, out vec3 ext) {
    float rd = exp(-max(h, 0.0) / 8.0);
    float md = exp(-max(h, 0.0) / 1.2) * uMist;
    rs = RAYLEIGH * rd;
    ms = 3.996e-3 * md;
    ext = rs + vec3(ms + 0.6e-3 * md) + OZONE * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  }
  // Where a ray from p (km from the middle of the world) leaves a ball.
  float ball(vec3 p, vec3 d, float r) {
    float b = dot(p, d);
    float c = dot(p, p) - r * r;
    float q = b * b - c;
    if (q < 0.0) return -1.0;
    q = sqrt(q);
    if (c > 0.0) return -b - q > 0.0 ? -b - q : -1.0;
    return -b + q;
  }
  vec2 tableAt(float h, float mu) { return vec2(clamp(0.5 + 0.5 * mu, 0.0, 1.0), clamp(h / 100.0, 0.0, 1.0)); }
`;

const TRANSMIT = /* glsl */ `
  varying vec2 vUv;
  ${AIR_GLSL}
  void main() {
    float mu = 2.0 * vUv.x - 1.0;
    float h = vUv.y * 100.0;
    vec3 p = vec3(0.0, GROUND + max(h, 0.02), 0.0);
    vec3 d = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
    if (ball(p, d, GROUND) > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    float far = ball(p, d, TOP);
    vec3 sum = vec3(0.0);
    float t = 0.0;
    for (int i = 0; i < 48; i++) {
      float nt = (float(i) + 0.3) / 48.0 * far;
      vec3 rs; float ms; vec3 ext;
      airAt(length(p + d * nt) - GROUND, rs, ms, ext);
      sum += ext * (nt - t);
      t = nt;
    }
    gl_FragColor = vec4(exp(-sum), 1.0);
  }
`;

// Light scattered more than once, as if evenly from every side.
const MULTIPLE = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tTransmit;
  ${AIR_GLSL}
  void main() {
    float mu = 2.0 * vUv.x - 1.0;
    vec3 sun = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
    vec3 p = vec3(0.0, GROUND + max(0.02, vUv.y * 100.0), 0.0);
    vec3 lum = vec3(0.0);
    vec3 fms = vec3(0.0);
    for (int i = 0; i < 64; i++) {
      float th = PI_ * (float(i / 8) + 0.5) / 8.0 * 2.0;
      float ph = acos(clamp(1.0 - 2.0 * (float(i % 8) + 0.5) / 8.0, -1.0, 1.0));
      vec3 d = vec3(cos(th) * sin(ph), cos(ph), sin(th) * sin(ph));
      float toGround = ball(p, d, GROUND);
      float far = toGround > 0.0 ? toGround : ball(p, d, TOP);
      vec3 through = vec3(1.0);
      vec3 l = vec3(0.0);
      vec3 f = vec3(0.0);
      float t = 0.0;
      for (int s = 0; s < 20; s++) {
        float nt = (float(s) + 0.3) / 20.0 * far;
        float dt = nt - t;
        t = nt;
        vec3 q = p + d * t;
        float r = length(q);
        vec3 rs; float ms; vec3 ext;
        airAt(r - GROUND, rs, ms, ext);
        vec3 step_ = exp(-dt * ext);
        vec3 sc = rs + ms;
        f += through * (sc - sc * step_) / ext;
        vec3 sunT = texture2D(tTransmit, tableAt(r - GROUND, dot(q / r, sun))).rgb;
        vec3 in_ = sc * sunT / (4.0 * PI_);
        l += through * (in_ - in_ * step_) / ext;
        through *= step_;
      }
      if (toGround > 0.0) {
        vec3 q = normalize(p + d * toGround);
        l += through * texture2D(tTransmit, tableAt(0.0, dot(q, sun))).rgb * max(0.0, dot(q, sun)) * 0.12 / PI_;
      }
      fms += f / 64.0;
      lum += l / 64.0;
    }
    gl_FragColor = vec4(lum / (1.0 - fms), 1.0);
  }
`;

// The whole sky seen from the island: across, how far round from the sun
// (0 to half a turn: it is the same either side); up, how high, finer near
// the horizon.
const SKYVIEW = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tTransmit;
  uniform sampler2D tMultiple;
  uniform float uSunUp;
  uniform vec3 uSunE;
  uniform vec3 uMoonE;
  ${AIR_GLSL}
  vec3 scatter(vec3 rs, float ms, float cs, vec3 T, vec3 M) {
    float rp = 3.0 / (16.0 * PI_) * (1.0 + cs * cs);
    const float g = 0.78;
    float mp = 3.0 / (8.0 * PI_) * ((1.0 - g * g) * (1.0 + cs * cs)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cs, 1.5));
    return rs * (rp * T + M) + ms * (mp * T + M);
  }
  void main() {
    float az = vUv.x * PI_;
    float v = vUv.y * 2.0 - 1.0;
    float el = sign(v) * v * v * PI_ * 0.5;
    vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
    vec3 sun = vec3(sqrt(max(0.0, 1.0 - uSunUp * uSunUp)), uSunUp, 0.0);
    vec3 p = vec3(0.0, GROUND + 0.2, 0.0);
    float toGround = ball(p, d, GROUND);
    float far = toGround > 0.0 ? toGround : ball(p, d, TOP);
    float cs = dot(d, sun);
    vec3 lum = vec3(0.0);
    vec3 through = vec3(1.0);
    float t = 0.0;
    for (int i = 0; i < 40; i++) {
      float k = (float(i) + 0.3) / 40.0;
      float nt = k * k * far;
      float dt = nt - t;
      t = nt;
      vec3 q = p + d * t;
      float r = length(q);
      vec3 rs; float ms; vec3 ext;
      airAt(r - GROUND, rs, ms, ext);
      vec3 step_ = exp(-dt * ext);
      float mu = dot(q / r, sun);
      vec2 a = tableAt(r - GROUND, mu);
      vec2 b = tableAt(r - GROUND, -mu);
      vec3 in_ = uSunE * scatter(rs, ms, cs, texture2D(tTransmit, a).rgb, texture2D(tMultiple, a).rgb)
        + uMoonE * scatter(rs, ms, -cs, texture2D(tTransmit, b).rgb, texture2D(tMultiple, b).rgb);
      lum += through * (in_ - in_ * step_) / ext;
      through *= step_;
    }
    gl_FragColor = vec4(lum, 1.0);
  }
`;

// The sky along a way of looking, for everything that shows it: the dome, the
// water, the haze and the clouds. skyAir: the air alone; uGrey: how much of
// it a sheet of rain cloud hides.
export const SKY_GLSL = /* glsl */ `
  uniform sampler2D tSkyView;
  uniform vec2 uSunFlat;
  uniform vec4 uGrey;
  vec3 skyAir(vec3 d) {
    float flat_ = length(d.xz);
    float az = flat_ < 1e-4 ? 0.5 : acos(clamp(dot(d.xz / flat_, uSunFlat), -1.0, 1.0)) / 3.14159265;
    float el = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963;
    vec3 c = texture2D(tSkyView, vec2(az * 0.9948 + 0.0026, 0.5 + 0.5 * sign(el) * sqrt(abs(el)))).rgb;
    float up = clamp(d.y, 0.0, 1.0);
    return mix(c, uGrey.rgb * (1.12 - 0.42 * up), uGrey.a);
  }
`;

// ---------------------------------------------------------------- clouds

const CLOUD_BASE = /* glsl */ `
  varying vec2 vUv;
  uniform float uSlice;
  ${NOISE_GLSL}
  void main() {
    vec3 p = vec3(vUv, uSlice);
    float per = 0.0;
    float a = 0.55;
    float f = 4.0;
    for (int i = 0; i < 4; i++) { per += a * gnoise3(p * f + float(i) * 3.7, f); a *= 0.5; f *= 2.0; }
    float perlin = clamp(per * 0.9 + 0.5, 0.0, 1.0);
    float w1 = worley3(p * 4.0, 4.0);
    float w2 = worley3(p * 8.0, 8.0);
    float w3 = worley3(p * 16.0, 16.0);
    float w4 = worley3(p * 32.0, 32.0);
    float wf = w1 * 0.6 + w2 * 0.28 + w3 * 0.12;
    // Billows on top of the drifts: Perlin's noise puffed up by the cells.
    float pw = clamp((perlin - (wf - 1.0)) / (1.0 - (wf - 1.0)), 0.0, 1.0);
    gl_FragColor = vec4(pw, wf, w2 * 0.6 + w3 * 0.28 + w4 * 0.12, perlin);
  }
`;
const CLOUD_DETAIL = /* glsl */ `
  varying vec2 vUv;
  uniform float uSlice;
  ${NOISE_GLSL}
  void main() {
    vec3 p = vec3(vUv, uSlice);
    float w = worley3(p * 3.0, 3.0) * 0.55 + worley3(p * 6.0, 6.0) * 0.3 + worley3(p * 12.0, 12.0) * 0.15;
    gl_FragColor = vec4(w, 0.0, 0.0, 1.0);
  }
`;

// The sky's upper half on a square: the horizon round its edge, straight up
// in the middle.
const DOME_GLSL = /* glsl */ `
  vec2 domeUv(vec3 d) {
    vec2 p = d.xz / (abs(d.x) + max(d.y, 0.0) + abs(d.z));
    return vec2(p.x + p.y, p.x - p.y) * 0.5 + 0.5;
  }
  vec3 domeDir(vec2 uv) {
    vec2 q = uv * 2.0 - 1.0;
    vec2 p = vec2(q.x + q.y, q.x - q.y) * 0.5;
    return normalize(vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y));
  }
`;

// How high the clouds lie, bottom and top, in km.
const LOW = 1.1;
const HIGH = 2.7;

const CLOUDS = /* glsl */ `
  precision highp sampler3D;
  uniform vec2 uSize;
  uniform sampler3D tBase;
  uniform sampler3D tDetail;
  uniform sampler2D tTransmit;
  uniform vec3 uSunDir;
  uniform vec3 uSunE;
  uniform vec3 uMoonE;
  uniform vec2 uWind;
  uniform float uCover;
  uniform float uDense;
  uniform int uSteps;
  ${AIR_GLSL}
  ${SKY_GLSL}
  ${DOME_GLSL}
  float remap(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }
  float density(vec3 p, bool fine) {
    float h = (p.y - ${LOW.toFixed(2)}) / ${(HIGH - LOW).toFixed(2)};
    if (h <= 0.0 || h >= 1.0) return 0.0;
    vec2 at = p.xz + uWind;
    // Where there are any, in drifts and streets of them, and how tall each
    // grows.
    float w = texture(tBase, vec3(at / 31.0, 0.31)).a * 0.6 + texture(tBase, vec3(at / 11.0, 0.77)).a * 0.4;
    float cover = clamp(remap(w, 0.8 - uCover * 0.8, 1.02 - uCover * 0.8, 0.0, 1.0), 0.0, 1.0);
    if (cover <= 0.0) return 0.0;
    float tall = mix(0.3, 1.0, cover);
    // Flat at their feet, where the air is just cool enough for them, and
    // heaped up in the middle.
    float shape = smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(tall * 0.25, tall, h));
    vec4 b = texture(tBase, vec3(at.x, p.y * 1.1, at.y) / 3.7);
    float d = clamp(remap(b.r * (0.35 + 0.65 * shape), 1.0 - 0.86 * cover * shape, 1.0, 0.0, 1.0), 0.0, 1.0);
    if (d <= 0.0) return 0.0;
    if (fine) {
      float e = texture(tDetail, vec3(at.x + p.y * 0.4, p.y, at.y) / 0.7).r;
      // Wisps at their feet, billows on their heads.
      e = mix(1.0 - e, e, clamp(h * 5.0, 0.0, 1.0));
      d = clamp(remap(d, e * 0.36, 1.0, 0.0, 1.0), 0.0, 1.0);
    }
    return smoothstep(0.0, 0.35, d) * uDense;
  }
  float hg(float c, float g) { return (1.0 - g * g) / (4.0 * PI_ * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
  void main() {
    vec3 d = domeDir(gl_FragCoord.xy / uSize);
    float up = max(d.y, 0.0);
    if (up < 0.012) { gl_FragColor = vec4(0.0); return; }
    // (The layer curves down over the horizon with the world.)
    vec3 eye = vec3(0.0, GROUND, 0.0);
    float t0 = ball(eye, d, GROUND + ${LOW.toFixed(2)});
    float t1 = ball(eye, d, GROUND + ${HIGH.toFixed(2)});
    float seen = exp(-t0 / 42.0) * smoothstep(0.012, 0.05, up);
    t1 = min(t1, t0 + 9.0);
    float n = float(uSteps) * mix(1.0, 0.7, up);
    float dt = (t1 - t0) / n;
    float jitter = 0.25 + 0.5 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float t = t0 + dt * jitter;
    bool day = uSunDir.y > -0.09;
    vec3 L = day ? uSunDir : -uSunDir;
    vec3 E = (day ? uSunE : uMoonE) * texture2D(tTransmit, tableAt(1.9, L.y)).rgb;
    float cs = dot(d, L);
    vec3 above = skyAir(vec3(0.0, 1.0, 0.0)) * 1.5 + skyAir(normalize(vec3(L.x, 0.25, L.z))) * 0.5;
    vec3 below = skyAir(normalize(vec3(-L.x, 0.08, -L.z))) * 0.5 + E * max(L.y, 0.0) * 0.05;
    vec3 col = vec3(0.0);
    float through = 1.0;
    float far = 0.0;
    float weight = 0.0;
    for (int i = 0; i < 128; i++) {
      if (float(i) >= n || through < 0.02) break;
      vec3 q = d * t;
      float hh = length(eye + q) - GROUND;
      vec3 p = vec3(q.x, hh, q.z);
      float s = density(p, true);
      if (s > 0.0) {
        // How much cloud there is between here and the sun.
        float od = 0.0;
        float ls = 0.05;
        vec3 lp = p;
        for (int k = 0; k < 6; k++) {
          lp += L * ls;
          od += density(lp, k < 2) * ls;
          ls *= 1.7;
        }
        float depth = od * 26.0;
        // Light that has bounced about inside it, over and over, softer and
        // wider each time (after Wrenninge).
        float lit = 0.0;
        float a = 1.0;
        float b = 1.0;
        float g = 1.0;
        for (int k = 0; k < 3; k++) {
          lit += b * exp(-depth * a) * mix(hg(cs, 0.72 * g), hg(cs, -0.22 * g), 0.36);
          a *= 0.32;
          b *= 0.62;
          g *= 0.5;
        }
        float h = (hh - ${LOW.toFixed(2)}) / ${(HIGH - LOW).toFixed(2)};
        vec3 ambient = mix(below, above, clamp(h * 1.6 + 0.1, 0.0, 1.0)) * (0.45 + 0.55 * h) * 0.4;
        vec3 src = E * lit * 3.6 + ambient;
        float ext = s * 26.0;
        float st = exp(-ext * dt);
        col += through * (1.0 - st) * src;
        far += through * (1.0 - st) * t;
        weight += through * (1.0 - st);
        through *= st;
      }
      t += dt;
    }
    float opaque = 1.0 - through;
    // Far off, faded into the air in front of them.
    if (weight > 0.0) {
      float air = exp(-(far / weight) / 34.0);
      col = mix(skyAir(d) * opaque, col, air);
    }
    gl_FragColor = vec4(col, opaque) * seen;
  }
`;

// ---------------------------------------------------------------- the dome

const DOME_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

// Everything in the sky, clouds and all: what the dome shows, what the water
// gives back and what lights the island.
export const CLOUDY_GLSL = /* glsl */ `
  ${DOME_GLSL}
  uniform sampler2D tCloudsA;
  uniform sampler2D tCloudsB;
  uniform vec4 uCloudsAt;
  uniform float uCloudsMix;
  // The clouds as painted at one moment, blown on since (at: how far, km).
  vec4 cloudsIn(sampler2D map, vec3 d, vec2 at) {
    vec3 q = normalize(vec3(d.xz * 1.75 / max(d.y, 0.02) + at, 1.75).xzy);
    q = mix(d, q, smoothstep(0.02, 0.09, d.y));
    vec2 uv = domeUv(q);
    #ifdef SMOOTH_CLOUDS
      // (Its grain, from marching through them in steps, smoothed away.)
      vec2 t = 0.8 / vec2(textureSize(map, 0));
      return (texture2D(map, uv + t * vec2(1.0, 0.35)) + texture2D(map, uv + t * vec2(-0.35, 1.0)) + texture2D(map, uv + t * vec2(-1.0, -0.35)) + texture2D(map, uv + t * vec2(0.35, -1.0))) * 0.25;
    #else
      return texture2D(map, uv);
    #endif
  }
  vec4 cloudsAt(vec3 d) {
    if (d.y < 0.0) return vec4(0.0);
    return mix(cloudsIn(tCloudsA, d, uCloudsAt.xy), cloudsIn(tCloudsB, d, uCloudsAt.zw), uCloudsMix);
  }
  vec3 heavens(vec3 d) {
    vec3 col = skyAir(d);
    vec4 c = cloudsAt(d);
    return col * (1.0 - c.a) + c.rgb;
  }
`;
const HEAVENS_GLSL = SKY_GLSL + CLOUDY_GLSL;

const DOME_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uSunDisc;
  uniform vec3 uMoonDisc;
  uniform float uStars;
  uniform float uRainbow;
  uniform vec3 uBowAt;
  uniform float uTime;
  uniform float uExposure;
  uniform vec4 uDive;
  varying vec3 vDir;
  ${HEAVENS_GLSL}
  ${NOISE_GLSL}
  vec3 bow(float a) {
    // (a: 0 at the red outer edge, 1 at the violet inner one.)
    vec3 c = vec3(smoothstep(0.62, 0.0, a) + smoothstep(0.8, 1.0, a) * 0.45, smoothstep(0.1, 0.42, a) * smoothstep(0.85, 0.45, a), smoothstep(0.42, 0.72, a));
    return c * smoothstep(-0.12, 0.08, a) * smoothstep(1.15, 0.9, a);
  }
  void main() {
    vec3 d = normalize(vDir);
    vec3 col = skyAir(d);
    vec4 c = cloudsAt(d);
    // (What stands behind the clouds hardly glimmers through them.)
    float clear_ = (1.0 - uGrey.a) * pow(1.0 - min(c.a, 1.0), 2.0);
    if (uStars > 0.001 && d.y > -0.02) {
      // Stars: points of light, few of them bright, on cells over a ball
      // that turns with the night.
      float ang = uTime * 0.0012;
      vec3 s = vec3(d.x * cos(ang) - d.y * sin(ang), d.x * sin(ang) + d.y * cos(ang), d.z);
      vec3 stars = vec3(0.0);
      for (int k = 0; k < 2; k++) {
        float n = k == 0 ? 90.0 : 210.0;
        vec3 cell = floor(s * n);
        vec3 h = hash33(cell + float(k) * 17.0);
        vec3 at = normalize(cell + 0.2 + 0.6 * h);
        float far = length(s - at) * 900.0;
        float bright = pow(hash13(cell * 1.7 + 3.1), k == 0 ? 160.0 : 110.0) * (k == 0 ? 3.0 : 0.7);
        float spot = exp(-far * far * 1.1);
        stars += spot * bright * mix(vec3(1.0, 0.82, 0.62), vec3(0.72, 0.84, 1.0), h.z) * (0.85 + 0.15 * sin(uTime * (2.0 + h.x * 4.0) + h.y * 40.0));
      }
      // The Milky Way across them.
      vec3 pole = normalize(vec3(0.55, 0.35, -0.75));
      float band = exp(-pow(dot(s, pole) * 4.2, 2.0));
      vec2 mw = vec2(atan(s.x, s.y) * 1.3, dot(s, pole) * 3.0);
      float cloudy = fbm(mw * 0.5 + 7.0, 3.0, 6) * 0.5 + 0.5;
      float dust = smoothstep(0.5, 0.75, fbm(mw * 0.7 + 1.3, 4.0, 6) * 0.5 + 0.55) * exp(-pow(dot(s, pole) * 9.0, 2.0));
      stars += vec3(0.62, 0.68, 0.86) * band * cloudy * cloudy * 0.055 * (1.0 - dust * 0.8);
      col += stars * uStars * clear_ * smoothstep(-0.02, 0.2, d.y);
    }
    float cs = dot(d, uSunDir);
    // The sun: a disc half a degree across, darker at its edge, and the
    // glare round it.
    float r = acos(clamp(cs, -1.0, 1.0));
    col += uSunDisc * clear_ * (smoothstep(0.0056, 0.0050, r) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - r * r / 3.1e-5))) + 0.012 * exp(-r * 42.0) + 0.0022 * exp(-r * 9.0));
    // The full moon, its seas showing.
    float m = acos(clamp(-cs, -1.0, 1.0));
    if (m < 0.0128 && uMoonDisc.r > 0.0) {
      vec3 mz = -uSunDir;
      vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.1), mz));
      vec2 q = vec2(dot(d, mx), dot(d, cross(mz, mx))) / 0.0122;
      float seas = smoothstep(-0.12, 0.34, fbm(q * 0.31 + 0.42, 3.0, 5));
      float limb = sqrt(max(0.0, 1.0 - dot(q, q)));
      col = mix(col, uMoonDisc * (1.0 - seas * 0.5) * (0.82 + 0.18 * limb), smoothstep(1.02, 0.96, length(q)) * clear_);
    }
    col += uMoonDisc * clear_ * (0.02 * exp(-m * 38.0) + 0.004 * exp(-m * 8.0));
    if (uRainbow > 0.001 && d.y > -0.02) {
      float a = degrees(acos(clamp(dot(d, uBowAt), -1.0, 1.0)));
      float glow = 0.5 * dot(col, vec3(0.33));
      col += (bow((42.6 - a) / 2.6) * 2.4 + bow((a - 50.0) / 4.0) * 0.6 + smoothstep(43.0, 34.0, a) * vec3(0.12)) * glow * uRainbow * smoothstep(-0.02, 0.06, d.y);
    }
    col = col * (1.0 - c.a) + c.rgb;
    // (Past where the sea is drawn: more of it.)
    if (d.y < 0.0) col = skyAir(normalize(vec3(d.x, 0.015, d.z))) * mix(vec3(1.0), vec3(0.62, 0.72, 0.8), smoothstep(0.0, -0.012, d.y));
    // (Under water, there is but water.)
    if (uDive.w > 0.0) col = uDive.rgb * (0.75 + 0.5 * d.y);
    gl_FragColor = vec4(min(col, vec3(180.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The sky all round as a flat picture, land and sea under it, to light the
// island with. (Without the sun and the moon: they are lights of their own.)
const ROUND_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uBelow;
  ${HEAVENS_GLSL}
  void main() {
    float az = (vUv.x - 0.5) * 6.2831853;
    float el = (vUv.y - 0.5) * 3.14159265;
    vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
    vec3 up = heavens(normalize(vec3(d.x, max(d.y, 0.005), d.z)));
    vec3 down = mix(uBelow, up * 0.5, exp(min(d.y, 0.0) * 9.0) * 0.6);
    gl_FragColor = vec4(min(mix(down, up, smoothstep(-0.03, 0.02, d.y)), vec3(24.0)), 1.0);
  }
`;

// How much sky each kind of weather hides: how many clouds there are (0 to
// 1), how thick, and how grey a sheet of rain cloud lies over it all.
const WEATHER = {
  clear: { cover: 0.4, dense: 1, grey: 0, mist: 1.15 },
  rainbow: { cover: 0.44, dense: 1, grey: 0, mist: 1.5 },
  cloudy: { cover: 0.66, dense: 1.1, grey: 0.18, mist: 2 },
  sprinkles: { cover: 0.6, dense: 1, grey: 0.22, mist: 2 },
  snow: { cover: 0.85, dense: 1.2, grey: 0.72, mist: 4 },
  rain: { cover: 0.92, dense: 1.6, grey: 0.72, mist: 4 },
  tornado: { cover: 0.95, dense: 1.8, grey: 0.78, mist: 4 },
  storm: { cover: 1, dense: 2, grey: 0.86, mist: 5 },
};
// Where it never stops snowing (a Real Snow Island), it does so now lightly,
// the sun coming through, now thickly. thick: from 0 to 1.
export const snowAir = (thick) => ({ cover: 0.44 + 0.42 * thick, dense: 0.9 + 0.3 * thick, grey: 0.08 + 0.5 * thick, mist: 1.5 + 2 * thick });

const CLOUD_FOR = { high: { size: 1536, steps: 72, tiles: 144 }, medium: { size: 1032, steps: 54, tiles: 144 }, low: { size: 512, steps: 40, tiles: 64 } };

// All the brushes a sky is painted with (paint.js rehearse).
export function skyBrushes(gl, quality) {
  new Atmosphere(gl, quality);
  cloudNoise(gl);
}

let noise = null;
function cloudNoise(gl) {
  if (noise && !rehearsing()) return noise;
  const make = (size, frag) => {
    const t = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
    Object.assign(t.texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, generateMipmaps: false });
    const b = brush(frag, { uSlice: { value: 0 } });
    for (let i = 0; i < size; i++) {
      b.uniforms.uSlice.value = (i + 0.5) / size;
      paint(gl, b, t, { layer: i });
    }
    b.dispose();
    return t;
  };
  const made = { base: make(96, CLOUD_BASE), detail: make(32, CLOUD_DETAIL) };
  if (!rehearsing()) noise = made;
  return made;
}

// What is left of sunlight once it has come down through the air, from this
// high up (mu: the sine of how high it stands): for the sun's own light.
function sunThrough(mu, mist, out) {
  if (mu < -0.12) return out.setRGB(0, 0, 0);
  const R = 6360;
  const h0 = 0.05;
  const m = Math.max(mu, 0.004);
  const p = R + h0;
  const far = -p * m + Math.sqrt(p * p * (m * m - 1) + 6460 * 6460);
  let r = 0;
  let g = 0;
  let b = 0;
  let t = 0;
  for (let i = 0; i < 40; i++) {
    const nt = ((i + 0.3) / 40) * far;
    const h = Math.sqrt(p * p + nt * nt + 2 * p * nt * m) - R;
    const dt = nt - t;
    t = nt;
    const rd = Math.exp(-h / 8);
    const md = Math.exp(-h / 1.2) * mist * 4.596e-3;
    const oz = Math.max(0, 1 - Math.abs(h - 25) / 15);
    r += (5.802e-3 * rd + md + 0.65e-3 * oz) * dt;
    g += (13.558e-3 * rd + md + 1.881e-3 * oz) * dt;
    b += (33.1e-3 * rd + md + 0.085e-3 * oz) * dt;
  }
  // (Sinking under the horizon, it goes out over a little while.)
  const k = Math.min(1, Math.max(0, (mu + 0.045) / 0.06));
  return out.setRGB(Math.exp(-r) * k, Math.exp(-g) * k, Math.exp(-b) * k);
}

const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Atmosphere {
  constructor(gl, quality = 'high') {
    this.gl = gl;
    const table = (w, h) => {
      const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      t.texture.generateMipmaps = false;
      return t;
    };
    this.tables = { transmit: table(256, 64), multiple: table(32, 32), view: table(192, 128), round: table(256, 128) };
    this.mist = { value: 1.2 };
    // What everything that shows the sky goes by.
    this.uniforms = {
      tSkyView: { value: this.tables.view.texture },
      uSunFlat: { value: new THREE.Vector2(1, 0) },
      uGrey: { value: new THREE.Vector4(0, 0, 0, 0) },
      tCloudsA: { value: null },
      tCloudsB: { value: null },
      uCloudsAt: { value: new THREE.Vector4() },
      uCloudsMix: { value: 0 },
    };
    const sunE = (this.sunE = { value: new THREE.Vector3(SUN, SUN, SUN) });
    const moonE = (this.moonE = { value: new THREE.Vector3() });
    this.sunDir = { value: new THREE.Vector3(0, 1, 0) };
    this.brushes = {
      transmit: brush(TRANSMIT, { uMist: this.mist }),
      multiple: brush(MULTIPLE, { uMist: this.mist, tTransmit: { value: this.tables.transmit.texture } }),
      view: brush(SKYVIEW, { uMist: this.mist, tTransmit: { value: this.tables.transmit.texture }, tMultiple: { value: this.tables.multiple.texture }, uSunUp: { value: 1 }, uSunE: sunE, uMoonE: moonE }),
      clouds: brush(CLOUDS, {
        ...this.uniforms,
        uMist: this.mist,
        uSize: { value: new THREE.Vector2() },
        tBase: { value: null },
        tDetail: { value: null },
        tTransmit: { value: this.tables.transmit.texture },
        uSunDir: this.sunDir,
        uSunE: sunE,
        uMoonE: moonE,
        uWind: { value: new THREE.Vector2() },
        uCover: { value: 0.4 },
        uDense: { value: 1 },
        uSteps: { value: 64 },
      }),
      round: brush(ROUND_FRAG, { ...this.uniforms, uBelow: { value: new THREE.Vector3() } }),
    };
    this.domeUniforms = {
      ...this.uniforms,
      uSunDir: this.sunDir,
      uSunDisc: { value: new THREE.Vector3() },
      uMoonDisc: { value: new THREE.Vector3() },
      uStars: { value: 0 },
      uRainbow: { value: 0 },
      uBowAt: { value: new THREE.Vector3(0, 0, 1) },
      uTime: { value: 0 },
      uExposure: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.domeUniforms, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false, defines: { SMOOTH_CLOUDS: 1 } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(950, 48, 32), this.material);
    this.dome.name = 'life sky';
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    // The light that comes from it.
    this.sun = new THREE.Color();
    this.ambient = new THREE.Color();
    this.pmrem = new THREE.PMREMGenerator(gl);
    const was = gl.getRenderTarget();
    gl.setRenderTarget(this.tables.round);
    this.pmrem.compileEquirectangularShader();
    gl.setRenderTarget(was);
    this.envTarget = null;
    // (Before it is made: nothing, but of its size, which the shaders of all
    // that it lights are made by.)
    this.standIn = Object.assign(new THREE.Texture({ width: 336, height: 256 }), { mapping: THREE.CubeUVReflectionMapping });
    this.air = { ...WEATHER.clear };
    this.drawn = { up: 9, mist: 0, grey: -1 };
    this.wind = new THREE.Vector2();
    this.first = true;
    // Whether what it shines on is white with snow.
    this.white = false;
    this.setQuality(quality);
  }

  get env() {
    return this.envTarget?.texture ?? null;
  }

  setQuality(quality) {
    const want = CLOUD_FOR[quality] ?? CLOUD_FOR.low;
    if (this.cloudy === want) return;
    this.cloudy = want;
    for (const m of this.maps ?? []) m.target.dispose();
    this.maps = [0, 1, 2].map(() => {
      const target = new THREE.WebGLRenderTarget(want.size, want.size, { type: THREE.HalfFloatType, depthBuffer: false });
      return { target, at: new THREE.Vector2() };
    });
    this.brushes.clouds.uniforms.uSize.value.set(want.size, want.size);
    this.brushes.clouds.uniforms.uSteps.value = want.steps;
    this.redraw = true;
  }

  // The sky now: env as sky.js environment gives it (the sun's place, how
  // much day it is), and the weather. dt: seconds since the last; to: how
  // the air is to be, if not as in that weather.
  update(dt, time, env, weather, camera, to = WEATHER[weather] ?? WEATHER.clear) {
    const k = this.first ? 1 : 1 - Math.exp(-dt / 7);
    for (const key of Object.keys(this.air)) this.air[key] += (to[key] - this.air[key]) * k;
    const { air, gl, brushes: b, tables } = this;
    const up = env.sunDir.y;
    const u = this.uniforms;
    this.sunDir.value.copy(env.sunDir);
    u.uSunFlat.value.set(env.sunDir.x, env.sunDir.z).normalize();
    const night = ease(-0.02, -0.2, up);
    this.moonE.value.setScalar(MOON * ease(0.0, -0.14, up)).multiply(tmpV.set(0.62, 0.78, 1.0));
    // The tables: the air's own when its haze changes, the sky's as the sun
    // goes over.
    if (Math.abs(air.mist - this.drawn.mist) > 0.05) {
      this.drawn.mist = this.mist.value = air.mist;
      paint(gl, b.transmit, tables.transmit);
      paint(gl, b.multiple, tables.multiple);
      this.drawn.up = 9;
    }
    // The sheet of rain cloud: as bright as the light that gets through it.
    sunThrough(up, air.mist, this.sun);
    const lum = this.sun.r * 0.3 + this.sun.g * 0.5 + this.sun.b * 0.2;
    const dim = 1 - 0.55 * ease(0.7, 0.9, air.grey);
    const g = (SUN * lum * Math.max(0.12, up) * 0.115 + 0.35 * ease(-0.2, 0.15, up)) * dim + 0.028 + 0.0;
    u.uGrey.value.set(g * 0.92, g * 0.97, g * 1.06, air.grey);
    if (Math.abs(up - this.drawn.up) > 0.0008) {
      this.drawn.up = up;
      b.view.uniforms.uSunUp.value = up;
      paint(gl, b.view, tables.view);
    }
    // (Day turned to night all at once: what is painted bit by bit, the
    // clouds and the light, at once too.)
    if (Math.abs(up - (this.up ?? up)) > 0.1) {
      this.redraw = true;
      this.wait = 0;
    }
    this.up = up;
    this.clouds(dt);
    this.light(dt, up, night);
    const d = this.domeUniforms;
    d.uTime.value = time;
    d.uSunDisc.value.set(this.sun.r, this.sun.g, this.sun.b).multiplyScalar(SUN * 9);
    d.uMoonDisc.value.set(1.0, 0.97, 0.9).multiplyScalar(0.55 * ease(0.06, -0.1, up) + 0.12);
    d.uStars.value = ease(-0.02, -0.22, up) * (1 - air.grey) * 1.15;
    const bow = weather === 'rainbow' && up > 0.02 ? 1 : 0;
    d.uRainbow.value += (bow - d.uRainbow.value) * Math.min(1, dt * 0.5);
    // (Opposite the sun, as they are — but never so far down that there is
    // none to see at noon.)
    const low = -Math.min(up, 0.3);
    const flat = Math.hypot(env.sunDir.x, env.sunDir.z) || 1;
    d.uBowAt.value.set((-env.sunDir.x / flat) * Math.sqrt(1 - low * low), low, (-env.sunDir.z / flat) * Math.sqrt(1 - low * low));
    this.dome.position.copy(camera.position);
    this.first = false;
  }

  // The clouds: painted a tile at a time into the picture to come, the one
  // before it fading into the last while they are; blown on by the wind
  // in between.
  clouds(dt) {
    const { gl, air, maps, cloudy, uniforms: u } = this;
    const b = this.brushes.clouds;
    const n = cloudNoise(gl);
    b.uniforms.tBase.value = n.base.texture;
    b.uniforms.tDetail.value = n.detail.texture;
    // (About 12 m a second, up there.)
    this.wind.x += dt * 0.012;
    this.wind.y += dt * 0.0045;
    const start = (m) => {
      m.at.copy(this.wind);
      b.uniforms.uWind.value.copy(this.wind);
      b.uniforms.uCover.value = air.cover;
      b.uniforms.uDense.value = air.dense;
    };
    if (this.redraw || this.first) {
      this.redraw = false;
      for (const m of maps) start(m);
      paint(gl, b, maps[0].target);
      paint(gl, b, maps[1].target);
      this.tile = 0;
      start(maps[2]);
    }
    const across = Math.sqrt(cloudy.tiles);
    const size = cloudy.size / across;
    const { tile } = this;
    paint(gl, b, maps[2].target, { part: { x: (tile % across) * size, y: Math.floor(tile / across) * size, w: size, h: size } });
    this.tile++;
    if (this.tile >= cloudy.tiles) {
      this.tile = 0;
      maps.push(maps.shift());
      start(maps[2]);
    }
    u.tCloudsA.value = maps[0].target.texture;
    u.tCloudsB.value = maps[1].target.texture;
    u.uCloudsMix.value = this.tile / cloudy.tiles;
    u.uCloudsAt.value.set(this.wind.x - maps[0].at.x, this.wind.y - maps[0].at.y, this.wind.x - maps[1].at.x, this.wind.y - maps[1].at.y);
  }

  // What the sky lights the island with: painted all round and blurred for
  // every roughness (three's PMREM), every couple of seconds.
  light(dt, up, night) {
    const { air, gl, brushes: b, tables } = this;
    // The sun's own light, or the moon's, less what the sheet of cloud keeps.
    const through = 1 - 0.97 * ease(0.1, 0.85, air.grey);
    this.sun.multiplyScalar(SUN * through);
    this.moon = this.moonE.value.y * through;
    this.wait = (this.wait ?? 0) - dt;
    if (this.wait > 0 && this.envTarget) return;
    this.wait = 1.5;
    const lit = this.sun;
    const s = Math.max(0, up);
    const sky = 1.3 * ease(-0.12, 0.35, up) + 0.02;
    const back = b.round.uniforms.uBelow.value.set((lit.r * s + sky * 0.7) * 0.075, (lit.g * s + sky * 0.9) * 0.082, (lit.b * s + sky) * 0.07).multiplyScalar(0.62);
    // (Snow lying all over it sends nearly all of it back up.)
    if (this.white) back.multiply(tmpV.set(3.4, 3.25, 3.9));
    back.addScalar(0.004 * (1 + night));
    paint(gl, b.round, tables.round);
    tables.round.texture.mapping = THREE.EquirectangularReflectionMapping;
    this.envTarget = this.pmrem.fromEquirectangular(tables.round.texture, this.envTarget);
  }

  dispose() {
    for (const t of Object.values(this.tables)) t.dispose();
    for (const b of Object.values(this.brushes)) b.dispose();
    for (const m of this.maps) m.target.dispose();
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.dome.geometry.dispose();
    this.material.dispose();
  }
}

const tmpV = new THREE.Vector3();
