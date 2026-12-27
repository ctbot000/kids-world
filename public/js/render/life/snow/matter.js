// What snow looks like, close to and far off (render/life/snow/): grains and
// crumbs, a soft edge to its shadows where light has gone in and come out
// again, blue in its hollows, a glint here and there off a crystal that
// happens to face you. For the blanket on the ground (blanket.js), for what is
// made of it (made.js), and for a ball that is being rolled (balls.js).
import { rehearsing } from '../paint.js';
import { surfaces } from '../textures.js';

// Its pictures, in textures.js' way: soft fresh powder, crumbly snow that has
// been shovelled or broken, and the ice of a lake.
const RECIPES = [
  { deep: 0.016, glsl: `
    M m;
    float big = fb(uv, 5.0, 4);
    float mid = fb(uv + 0.21, 19.0, 4);
    float fine = fb(uv + 0.47, 88.0, 3);
    vec3 g = stones(uv + 0.11, 96.0, 1.0, 5.0);
    m.h = 0.2 + big * 0.42 + mid * 0.2 + fine * 0.1 + g.x * 0.1 * step(0.55, g.y);
    m.c = vec3(1.0) * (0.94 + 0.06 * fine);
    m.r = 0.86;
    m.m = 0.0;
    return m;` },
  { deep: 0.05, glsl: `
    M m;
    float fine = fb(uv + 0.47, 70.0, 4);
    float big = fb(uv, 6.0, 5);
    m.h = 0.1 + big * 0.3 + fine * 0.07;
    for (int k = 0; k < 4; k++) {
      float n = k == 0 ? 74.0 : k == 1 ? 45.0 : k == 2 ? 27.0 : 15.0;
      vec3 s = stones(uv + float(k) * 0.237 + fbm(uv + float(k) * 0.3, n * 0.8, 2) * 0.006, n, 1.0, float(k) * 19.0);
      float there = smoothstep(0.02, 0.2, s.z) * step(k == 0 ? 0.3 : k == 1 ? 0.45 : k == 2 ? 0.62 : 0.78, s.y);
      float z = m.h * 0.7 + s.x * (k == 0 ? 0.12 : k == 1 ? 0.19 : k == 2 ? 0.28 : 0.4) * (0.85 + 0.3 * fine);
      m.h = max(m.h, mix(m.h, z, there));
    }
    m.c = vec3(1.0) * (0.93 + 0.07 * fine);
    m.r = 0.9;
    m.m = 0.0;
    return m;` },
  { deep: 0.006, glsl: `
    M m;
    vec2 q = uv + vec2(fbm(uv, 4.0, 5), fbm(uv + 0.5, 4.0, 5)) * 0.075;
    vec3 a = worley(q, 3.0, 1.0);
    vec3 b = worley(q + 0.31, 7.0, 1.0);
    vec3 c = worley(uv + vec2(fbm(uv + 0.2, 9.0, 4), fbm(uv + 0.7, 9.0, 4)) * 0.04, 13.0, 1.0);
    float wide = 0.5 + 1.1 * fb(uv + 0.77, 4.0, 3);
    float l1 = pow(1.0 - sat((a.y - a.x) * 15.0 / wide), 2.0) * smoothstep(0.28, 0.5, fb(uv + 0.42, 4.0, 3));
    float l2 = pow(1.0 - sat((b.y - b.x) * 17.0), 2.5) * smoothstep(0.38, 0.6, fb(uv + 0.6, 4.0, 3));
    float l3 = pow(1.0 - sat((c.y - c.x) * 18.0), 3.0) * smoothstep(0.5, 0.7, fb(uv + 0.1, 5.0, 3));
    // (r: cracks, g: bubbles caught in it, b: where it is milky.)
    vec3 u = worley(uv + 0.17, 46.0, 1.0);
    float bubble = smoothstep(0.24, 0.12, u.x) * step(0.72, u.z) * smoothstep(0.45, 0.62, fb(uv + 0.8, 6.0, 3));
    m.c = vec3(sat(l1 + 0.6 * l2 + 0.35 * l3), bubble, smoothstep(0.35, 0.75, fb(uv + 0.33, 4.0, 6)));
    m.h = 0.5 + 0.3 * fbm(uv, 5.0, 4) - 0.35 * l1;
    m.r = 0.1 + 0.2 * m.c.b;
    m.m = 0.0;
    return m;` },
];
export const POWDER = 0;
export const CRUMBS = 1;
export const SHEET = 2;

let kept = null;
export function snowPictures(gl, size = 512) {
  if (rehearsing()) return surfaces(gl, RECIPES, size);
  if (kept?.size === size && kept.gl === gl) return kept;
  kept?.dispose();
  kept = Object.assign(surfaces(gl, RECIPES, size), { gl, size });
  return kept;
}

// The light on it: put into a material's shader with the define LIFE_SNOW
// (light.js), which asks for: sSnow, how much of what is there is snow;
// sAmid, how much of what is round it is, and throws light on it; sOpen, how
// open to the light from round about it lies; sPixel, how wide a pixel
// of the picture is there (blocks); sWorld, which way it faces.
// (Shadows on it, plain and white as it is, are looked up more often than on
// other things, for their edges to be soft and not speckled.)
export const SNOW_DEFINES = { LIFE_SNOW: 1, LIFE_DRY: 1, NEAR_SHADOW: 'snowShadow' };
export const SNOW_PARS = /* glsl */ `
  #ifdef USE_SHADOWMAP
  float snowShadow(sampler2DShadow map, vec2 size, float intensity, float bias, float radius, vec4 coord) {
    coord.xyz /= coord.w;
    coord.z += bias;
    if (coord.x < 0.0 || coord.x > 1.0 || coord.y < 0.0 || coord.y > 1.0 || coord.z > 1.0) return 1.0;
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    vec2 t = 2.2 * radius / size;
    float s = 0.0;
    for (int i = 0; i < 14; i++) {
      float a = float(i) * 2.399963 + turn;
      s += texture(map, vec3(coord.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 14.0) * t, coord.z));
    }
    return mix(1.0, s / 14.0, intensity);
  }
  #endif
  uniform vec4 uMark;
  uniform float uMarkOn;
  // Where the pointer is on it, and how wide what is in hand works there: a
  // thin blue ring (index.js mark).
  vec3 marked(vec3 c, vec3 p, float pixel) {
    if (uMarkOn <= 0.0) return c;
    float d = distance(p, uMark.xyz);
    float w = max(0.007, pixel * 1.3);
    float ring = 1.0 - smoothstep(w * 0.5, w * 1.5, abs(d - uMark.w));
    float within = 1.0 - smoothstep(uMark.w - w, uMark.w, d);
    return mix(c, vec3(0.04, 0.2, 0.62), uMarkOn * max(ring * 0.8, within * 0.09));
  }
  float sSnow = 1.0;
  float sAmid = 0.0;
  float sOpen = 1.0;
  float sPixel = 0.01;
  vec3 sWorld = vec3(0.0, 1.0, 0.0);
  vec3 snowHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  // A crystal in each little cube of space, facing its own way, that shines
  // only when that is halfway between the sun and you.
  float crystals(vec3 q, vec3 h) {
    vec3 i = floor(q);
    vec3 r = snowHash(i);
    vec3 m = normalize(snowHash(i + 41.7) * 2.0 - 1.0);
    float on = pow(max(dot(m, h), 0.0), 900.0);
    if (on < 0.004) return 0.0;
    vec3 o = fract(q) - 0.5 - (r - 0.5) * 0.5;
    return on * smoothstep(0.42, 0.12, length(o));
  }
  // (As big as a pixel or so however far off, so they neither vanish nor swim.)
  float snowGlints(vec3 p, vec3 h) {
    float l = log2(max(sPixel * 1.7, 0.0045));
    float f = fract(l);
    float a = exp2(floor(l));
    return mix(crystals(p / a, h), crystals(p / (a * 2.0) + 7.3, h), f);
  }
`;
export const SNOW_LIGHT = /* glsl */ `
    {
      vec3 open = mix(vec3(sOpen), sOpen / (1.0 - vec3(0.56, 0.7, 0.84) * (1.0 - sOpen)), max(sSnow, sAmid));
      #if NUM_DIR_LIGHTS > 0
      {
        float nl = dot(geometryNormal, directLight.direction);
        vec3 soaked = max(vec3(0.0), smoothstep(vec3(-0.3, -0.38, -0.52), vec3(1.0), vec3(nl)) * 0.92 - max(nl, 0.0));
        reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * soaked * sSnow;
        vec3 halfway = inverseTransformDirection(normalize(directLight.direction + geometryViewDir), viewMatrix);
        reflectedLight.directSpecular += directLight.color * smoothstep(-0.05, 0.3, nl) * sSnow * snowGlints(vLife, halfway) * 5.0;
      }
      #endif
      // (A lamp's light goes on through the snow and lights all of a den, but
      // most what is turned to it: to where it is lighter.)
      vec3 lamp = lampShare(lifeLevel.y);
      float facing = 1.0;
      if (lifeLevel.y > 0.05) {
        const vec2 e = vec2(0.9, 0.0);
        vec3 way = vec3(levelsAt(vLife + e.xyy).y - levelsAt(vLife - e.xyy).y, levelsAt(vLife + e.yxy).y - levelsAt(vLife - e.yxy).y, levelsAt(vLife + e.yyx).y - levelsAt(vLife - e.yyx).y);
        // (Its flame is a little over the ground it stands on.)
        way.y += 0.07 * max(0.0, lifeN.y);
        float steep = length(way);
        facing += 0.6 * dot(lifeN, way / max(steep, 1e-4)) * smoothstep(0.0, 0.1, steep);
      }
      irradiance = (irradiance - lamp) * open + lamp * facing * mix(vec3(1.0), open, 0.45);
      iblIrradiance *= open;
      radiance *= mix(vec3(1.0), open, 0.8);
      reflectedLight.directDiffuse *= mix(vec3(1.0), open, 0.45);
    }
`;
