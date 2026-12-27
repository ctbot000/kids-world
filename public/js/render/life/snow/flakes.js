// The snow falling on a Real Snow Island (render/life/snow/), all the time:
// thousands of flakes, drawn by the GPU alone, in a box that goes wherever
// the camera does. Each comes down at its own pace and sways as it does; the
// wind carries them all; none get in under a roof, or into an igloo.
//
// And the powder that flies when somebody digs, throws or knocks something
// down (Puffs): crumbs that drop and lie, and a cloud that hangs and settles.
import * as THREE from '../../../../vendor/three.module.js';
import { LIFE_PARS, life } from '../light.js';
import { LIE_GLSL } from './cover.js';

const { cos, max, min, PI, random, sin, sqrt } = Math;

// By picture quality: how many flakes there are when it snows its hardest, and
// how big a box they fill (blocks).
const MANY = { high: 24000, medium: 11000, low: 3600 };
const BOX = { high: [28, 15, 28], medium: [24, 14, 24], low: [18, 12, 18] };

// (All of it but what only a pixel can do.)
const PARS = LIFE_PARS.replace(/void dissolve\(vec3 p\) \{[\s\S]*?\n {2}\}/, '');
const uniformsOf = (shared, more) => {
  const { tTop, tLie, tDent, tSoft, tVeil, uLand } = shared;
  return { ...life, tTop, tLie, tDent, tSoft, tVeil, uLand, ...more };
};

const FLAKE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform vec3 uBox;
  uniform vec3 uMid;
  uniform vec3 uGone;
  uniform float uT;
  uniform float uScale;
  uniform float uMuch;
  varying float vSee;
  varying float vSoft;
  varying float vToSun;
  varying float vSun;
  varying vec3 vLife;
  ${PARS}
  ${LIE_GLSL}
  void main() {
    float own = 0.72 + 0.6 * aSeed.y;
    float ph = aSeed.z * 6.2831853;
    vec3 p = position * uBox + vec3(uGone.x, uGone.y * own, uGone.z);
    p.xz += vec2(sin(uT * (0.7 + aSeed.w) + ph), cos(uT * (0.55 + aSeed.y) + ph * 1.7)) * (0.12 + 0.2 * aSeed.w);
    p = uMid + mod(p - uMid + uBox * 0.5, uBox) - uBox * 0.5;
    vLife = p;
    vec3 way = p - cameraPosition;
    float dist = length(way);
    vToSun = dot(way / dist, uSunWay);
    // (Only so many of them as it is snowing, fading at the box's edge.)
    float show = smoothstep(uMuch, uMuch - 0.06, aSeed.x);
    vec3 edge = abs(p - uMid) / (uBox * 0.5);
    show *= 1.0 - smoothstep(0.78, 1.0, max(edge.x, max(edge.y, edge.z)));
    show *= smoothstep(0.86, 0.96, levelsAt(p).x);
    vec2 at = p.xz / uLand;
    if (show > 0.0 && all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0)))) {
      float veil = textureLod(tVeil, at, 0.0).r;
      if (veil < 0.62 && p.y < topAt(p.xz) + 2.6) show *= smoothstep(0.42, 0.62, veil);
    }
    float size = 0.014 + 0.024 * aSeed.w * aSeed.w;
    float px = size * uScale / max(dist, 0.3);
    // (Right before the lens one is a big soft blur.)
    float blur = smoothstep(1.6, 0.35, dist);
    vSoft = mix(0.35, 0.95, blur);
    px *= 1.0 + blur * 1.6;
    vSee = show * min(1.0, px * px / 1.9) * mix(0.95, 0.2, blur) * smoothstep(0.2, 0.5, dist);
    vSun = vSee > 0.004 ? farShadow(p) : 0.0;
    gl_PointSize = max(px, 1.6) * (0.9 + vSoft * 0.5);
    gl_Position = vSee > 0.004 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(0.0, 0.0, 9.0, 1.0);
  }
`;
const FLAKE_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uSunny;
  varying float vSee;
  varying float vSoft;
  varying float vToSun;
  varying float vSun;
  varying vec3 vLife;
  ${LIFE_PARS}
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = vSee * (1.0 - smoothstep(1.0 - vSoft, 1.0, r));
    if (a < 0.004) discard;
    // Bright round the sun, that shines through them.
    vec3 c = uWhite + uSunny * vSun * (1.0 + 4.0 * pow(max(vToSun, 0.0), 12.0));
    gl_FragColor = vec4(throughAir(c, vLife), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Flakes {
  // shared: the cover's uniforms.
  constructor(shared, quality) {
    this.uniforms = uniformsOf(shared, {
      uBox: { value: new THREE.Vector3() },
      uMid: { value: new THREE.Vector3() },
      uGone: { value: new THREE.Vector3() },
      uT: { value: 0 },
      uScale: { value: 500 },
      uMuch: { value: 0.3 },
      uWhite: { value: new THREE.Vector3(1, 1, 1) },
      uSunny: { value: new THREE.Vector3() },
    });
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: FLAKE_VERT, fragmentShader: FLAKE_FRAG, transparent: true, depthWrite: false });
    this.points = new THREE.Points(new THREE.BufferGeometry(), this.material);
    this.points.name = 'snowfall';
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.gone = this.uniforms.uGone.value.set(0, 1e3, 0);
    this.setQuality(quality);
  }

  setQuality(quality) {
    const n = MANY[quality] ?? MANY.low;
    const pos = new Float32Array(n * 3).map(() => random());
    const seed = new Float32Array(n * 4).map(() => random());
    // (The first of each: which go first as it snows less.)
    for (let i = 0; i < n; i++) seed[i * 4] = (i + 0.5) / n;
    this.points.geometry.dispose();
    const g = (this.points.geometry = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.uniforms.uBox.value.fromArray(BOX[quality] ?? BOX.low);
    this.many = n;
  }

  // thick: how hard it snows (0 to 1); shade: how bright what is white is now,
  // out of the sun; sun: the sun's light; height: of the picture, in pixels.
  update(dt, camera, { thick, shade, sun, height }) {
    const { gone, uniforms } = this;
    const wind = life.uWindy.value;
    const gust = 0.5 + 0.5 * sin(wind.w * 0.23) * sin(wind.w * 0.61 + 1);
    const blow = (0.35 + 1.5 * thick) * (0.45 + 0.8 * gust);
    gone.x += wind.x * blow * dt;
    gone.z += wind.y * blow * dt;
    gone.y -= (0.85 + 0.55 * thick) * dt;
    uniforms.uT.value = wind.w % 3600;
    const { uBox, uMid, uMuch, uScale, uSunny, uWhite } = uniforms;
    // (Mostly before the camera.)
    camera.getWorldDirection(tmpV);
    uMid.value.copy(camera.position).addScaledVector(tmpV.setY(tmpV.y * 0.5), uBox.value.x * 0.3);
    uMuch.value = 0.16 + 0.88 * thick ** 1.2;
    uScale.value = height / (2 * Math.tan((camera.fov * PI) / 360));
    uWhite.value.set(0.92, 0.97, 1.05).multiplyScalar(shade * 1.1);
    uSunny.value.set(sun.r, sun.g, sun.b).multiplyScalar(0.15);
    this.points.geometry.setDrawRange(0, Math.ceil(this.many * min(1, uMuch.value + 0.02)));
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}

// ---------------------------------------------------------------- powder

const PUFF_VERT = /* glsl */ `
  attribute vec3 aGo;
  attribute float aBorn;
  attribute vec4 aLook;
  uniform float uT;
  uniform float uScale;
  varying float vSee;
  varying float vKind;
  varying float vSun;
  varying vec3 vLife;
  varying vec2 vSpin;
  ${PARS}
  void main() {
    // aLook: how big, how long it lasts, the ground under it, and what it is
    // (0: a crumb, 1: a cloud).
    float t = uT - aBorn;
    vKind = aLook.w;
    vSun = 0.0;
    vSee = 0.0;
    gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
    gl_PointSize = 1.0;
    if (t < 0.0 || t > aLook.y) return;
    vec3 p = position;
    float size = aLook.x;
    float age = t / aLook.y;
    if (vKind < 0.5) {
      float fall = max(0.0, position.y - aLook.z);
      float land = (aGo.y + sqrt(max(0.0, aGo.y * aGo.y + 19.0 * fall))) / 9.5;
      float s = min(t, land);
      p += vec3(aGo.x, aGo.y, aGo.z) * s;
      p.y -= 4.75 * s * s;
      vSee = 1.0 - smoothstep(0.75, 1.0, age);
    } else {
      p += aGo * (1.0 - exp(-3.2 * t)) / 3.2;
      p.xz += uSnowWind * t * 0.35;
      p.y -= 0.12 * t * t;
      size *= 1.0 + 2.2 * sqrt(t);
      vSee = 0.42 * smoothstep(0.0, 0.05, t) * pow(1.0 - age, 1.6);
    }
    vLife = p;
    float dist = distance(p, cameraPosition);
    float px = size * uScale / max(dist, 0.3);
    vSee *= min(1.0, px * px / 2.0) * smoothstep(0.3, 0.8, dist);
    vSun = farShadow(p);
    float a = aBorn * 91.7;
    vSpin = vec2(cos(a), sin(a));
    gl_PointSize = clamp(px * 1.2, 1.5, 420.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`.replace('attribute vec3 aGo;', 'attribute vec3 aGo;\n  uniform vec2 uSnowWind;');
const PUFF_FRAG = /* glsl */ `
  uniform vec3 uWhite;
  uniform vec3 uSunny;
  uniform sampler2D tSoft;
  uniform vec3 uSide;
  varying float vSee;
  varying float vKind;
  varying float vSun;
  varying vec3 vLife;
  varying vec2 vSpin;
  ${LIFE_PARS}
  void main() {
    vec2 q = (gl_PointCoord - 0.5) * 2.0;
    vec2 s = vec2(q.x * vSpin.x - q.y * vSpin.y, q.x * vSpin.y + q.y * vSpin.x);
    float n = texture2D(tSoft, s * 0.11 + vSpin * 0.37).r;
    float r = length(q);
    float a;
    float lit;
    if (vKind < 0.5) {
      a = vSee * (1.0 - smoothstep(0.66, 0.9, r + (n - 0.5) * 0.7));
      vec3 nn = vec3(q.x, -q.y, sqrt(max(0.0, 1.0 - r * r)));
      lit = 0.45 + 0.75 * max(0.0, dot(nn, uSide));
    } else {
      a = vSee * smoothstep(1.0, 0.1, r + (n - 0.5) * 0.9);
      lit = 0.85;
    }
    if (a < 0.004) discard;
    vec2 l = levelsAt(vLife);
    vec3 c = (uWhite * (0.7 + 0.3 * lit) + uSunny * lit * vSun) * (0.15 + 0.85 * l.x);
    gl_FragColor = vec4(throughAir(c, vLife), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const ROOM = { high: 3000, medium: 1600, low: 700 };

export class Puffs {
  constructor(shared, quality) {
    const n = ROOM[quality] ?? ROOM.low;
    this.n = n;
    this.next = 0;
    this.time = 0;
    this.last = -9;
    this.share = quality === 'high' ? 1 : quality === 'medium' ? 0.6 : 0.35;
    this.uniforms = uniformsOf(shared, {
      uT: { value: 0 },
      uScale: { value: 500 },
      uWhite: { value: new THREE.Vector3(1, 1, 1) },
      uSunny: { value: new THREE.Vector3() },
      uSide: { value: new THREE.Vector3(0, 1, 0) },
      uSnowWind: { value: new THREE.Vector2() },
    });
    const g = new THREE.BufferGeometry();
    const add = (name, each) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * each), each);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = add('position', 3);
    this.go = add('aGo', 3);
    this.born = add('aBorn', 1);
    this.look = add('aLook', 4);
    this.born.array.fill(-99);
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false });
    this.points = new THREE.Points(g, this.material);
    this.points.name = 'snow powder';
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    this.points.visible = false;
  }

  put(x, y, z, vx, vy, vz, size, lasts, ground, kind) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    this.at.setXYZ(i, x, y, z);
    this.go.setXYZ(i, vx, vy, vz);
    this.born.setX(i, this.time);
    this.look.setXYZW(i, size, lasts, ground, kind);
    for (const a of [this.at, this.go, this.born, this.look]) {
      a.addUpdateRange(i * a.itemSize, a.itemSize);
      a.needsUpdate = true;
    }
    this.last = max(this.last, this.time + lasts);
    this.points.visible = true;
  }

  // Snow flying up from a place: way, the way it goes, mostly (a unit vector);
  // fast, how fast (blocks a second); wide, how far from there it starts;
  // crumbs and dust, how many of each; ground, how high the ground is there.
  burst(x, y, z, { way = [0, 1, 0], fast = 1.6, wide = 0.12, crumbs = 14, dust = 5, size = 1, ground = y - 0.4 } = {}) {
    const any = () => {
      const a = random() * PI * 2;
      const u = random() * 2 - 1;
      const s = sqrt(1 - u * u);
      return [cos(a) * s, u, sin(a) * s];
    };
    for (let i = 0; i < crumbs * this.share; i++) {
      const [a, b, c] = any();
      const v = fast * (0.35 + 0.9 * random());
      this.put(x + a * wide, y + b * wide * 0.6, z + c * wide, (way[0] + a * 0.75) * v, (way[1] + b * 0.6) * v + 0.4, (way[2] + c * 0.75) * v, size * (0.02 + 0.05 * random() ** 2.5), 1.1 + random() * 1.4, ground, 0);
    }
    for (let i = 0; i < dust * this.share; i++) {
      const [a, b, c] = any();
      const v = fast * (0.3 + 0.7 * random());
      this.put(x + a * wide * 0.7, y + b * wide * 0.4, z + c * wide * 0.7, (way[0] * 0.8 + a * 0.6) * v, (way[1] * 0.7 + b * 0.35) * v + 0.15, (way[2] * 0.8 + c * 0.6) * v, size * (0.16 + 0.2 * random()), 0.7 + random() * 0.9, ground, 1);
    }
  }

  update(dt, camera, { shade, sun, height }) {
    this.time += dt;
    if (this.time > this.last) this.points.visible = false;
    if (!this.points.visible) return;
    const { uniforms } = this;
    uniforms.uT.value = this.time;
    uniforms.uScale.value = height / (2 * Math.tan((camera.fov * PI) / 360));
    uniforms.uWhite.value.set(0.92, 0.97, 1.04).multiplyScalar(shade);
    uniforms.uSunny.value.set(sun.r, sun.g, sun.b).multiplyScalar(0.2);
    uniforms.uSide.value.copy(life.uSunWay.value).transformDirection(camera.matrixWorldInverse);
    const wind = life.uWindy.value;
    uniforms.uSnowWind.value.set(wind.x, wind.y).multiplyScalar(0.6);
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}

const tmpV = new THREE.Vector3();
