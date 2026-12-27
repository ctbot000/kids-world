// The sky: a colour gradient that follows the time of day, a smiling sun,
// a sleepy moon, twinkling stars, blocky clouds drifting by, rain, snow or
// candy sprinkles, rainbows after the rain, and the odd shooting star.
import * as THREE from '../../vendor/three.module.js';
import { daylight } from '../shared/env.js';

// Sky colours through the day: [time, zenith, horizon].
const KEYS = [
  [0.0, '#070c28', '#18224e'],
  [0.19, '#101740', '#262f60'],
  [0.235, '#3a3f88', '#f2a8b8'],
  [0.28, '#6ab2ec', '#ffd9a8'],
  [0.36, '#52b0ee', '#c6ecff'],
  [0.5, '#3f9fe8', '#d6f0ff'],
  [0.66, '#52a8ec', '#daf0ff'],
  [0.73, '#5a7ed0', '#ff9a6b'],
  [0.775, '#2c3778', '#d884a0'],
  [0.82, '#101740', '#262f60'],
  [1.0, '#070c28', '#18224e'],
];
const KEY_COLORS = KEYS.map(([t, a, b]) => [t, new THREE.Color(a), new THREE.Color(b)]);

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const tmpV = new THREE.Vector3();

// A bolt's stretch of channel: a quad pushed out sideways across the way it
// goes, square to the camera, glowing white at its middle and blue-violet
// out to its edges.
const BOLT_VERT = /* glsl */ `
  attribute vec3 dir;
  attribute vec4 info; // side (-1 or 1), width, brightness, fork (0 or 1)
  varying float vSide;
  varying float vBright;
  uniform float uForks;
  void main() {
    vec3 across = normalize(cross(dir, cameraPosition - position));
    vec3 p = position + across * info.x * info.y * 0.5;
    vSide = info.x;
    vBright = info.z * mix(1.0, uForks, info.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const BOLT_FRAG = /* glsl */ `
  varying float vSide;
  varying float vBright;
  uniform float uOn;
  void main() {
    float d = abs(vSide);
    float core = exp(-pow(d * 7.0, 2.0));
    float glow = exp(-d * 3.2) * (1.0 - d);
    vec3 c = vec3(1.0) * core * 1.6 + vec3(0.55, 0.62, 1.0) * glow * 0.75;
    gl_FragColor = vec4(c * uOn * vBright, 1.0);
  }
`;
// Return strokes: [seconds, brightness] to step through, the last when it
// is gone. A few kinds, picked at random.
const STROKES = [
  [[0, 1], [0.06, 0.15], [0.1, 0.95], [0.15, 0.2], [0.24, 0.8], [0.3, 0.1], [0.42, 0]],
  [[0, 1], [0.08, 0.25], [0.13, 1], [0.2, 0.1], [0.34, 0]],
  [[0, 0.9], [0.05, 0.2], [0.09, 0.7], [0.12, 0.15], [0.17, 1], [0.24, 0.3], [0.31, 0.7], [0.38, 0.05], [0.5, 0]],
];
function strokeAt(strokes, t) {
  let on = 0;
  for (const [at, v] of strokes) if (t >= at) on = v;
  return on;
}

function skyAt(time, top, horizon) {
  for (let i = 0; i < KEY_COLORS.length - 1; i++) {
    const [t0, a0, b0] = KEY_COLORS[i];
    const [t1, a1, b1] = KEY_COLORS[i + 1];
    if (time >= t0 && time <= t1) {
      const k = (time - t0) / (t1 - t0);
      top.copy(a0).lerp(a1, k);
      horizon.copy(b0).lerp(b1, k);
      return;
    }
  }
  top.copy(KEY_COLORS[0][1]);
  horizon.copy(KEY_COLORS[0][2]);
}

const GRAY_DAY = new THREE.Color('#9fb0c4');
const GRAY_NIGHT = new THREE.Color('#1c2236');
const CANDY_TINT = new THREE.Color('#ffb3d9');
const VOLCANO_TINT = new THREE.Color('#ff8a5c');
// Adventure Isle's own corners (shared/isle-story.js): warm over the dunes,
// purple over the haunted hollow and the caverns, smoky over the clockwork
// city, and deep blue up over the spires.
const DUNES_TINT = new THREE.Color('#ffc98a');
const HOLLOW_TINT = new THREE.Color('#5a3f8a');
const CRYSTAL_TINT = new THREE.Color('#5f4fd6');
const WORKS_TINT = new THREE.Color('#c9a06a');
const SPIRES_TINT = new THREE.Color('#2f6fff');
// And the Rainbow Lands of its second episode: amber over the maples, golden
// over the honeycomb, a green haze over the jungle, turquoise over the lagoon,
// indigo over the moor, and grey over the vale that has lost its colours.
const MAPLE_TINT = new THREE.Color('#ffae5e');
const HONEY_TINT = new THREE.Color('#ffe08a');
const JUNGLE_TINT = new THREE.Color('#a8e6b0');
const LAGOON_TINT = new THREE.Color('#46d6e0');
const MOOR_TINT = new THREE.Color('#4b3fb5');
const VALE_TINT = new THREE.Color('#a3a7ad');
// And Toon Isle of its fifth episode, a cartoon's skies: bright cyan over the
// bay and the woods, warm over the canyon, icy over the peaks, and a stormy
// purple over Thunder Top.
const TOON_TINT = new THREE.Color('#8fe6ff');
const TOON_TOP = new THREE.Color('#2f86ff');
const TOON_CANYON_TINT = new THREE.Color('#ffc27a');
const TOON_PEAK_TINT = new THREE.Color('#d6ecff');
const TOON_STORM_TINT = new THREE.Color('#6d5fb8');

// Everything the scene's lighting needs for a moment of the day.
export function environment(time, weather, theme, out = {}) {
  const top = (out.top ??= new THREE.Color());
  const horizon = (out.horizon ??= new THREE.Color());
  skyAt(time, top, horizon);
  const day = daylight(time);
  const gloom = weather === 'storm' ? 0.62 : weather === 'rain' ? 0.5 : weather === 'tornado' ? 0.45 : weather === 'cloudy' ? 0.28 : weather === 'snow' ? 0.3 : weather === 'sprinkles' ? 0.15 : 0;
  if (gloom) {
    tmpA.copy(GRAY_NIGHT).lerp(GRAY_DAY, day);
    top.lerp(tmpA, gloom);
    horizon.lerp(tmpA, gloom * 0.8);
  }
  if (theme === 'candy') horizon.lerp(CANDY_TINT, 0.25 * day);
  // Over a volcano island the sky smoulders, warmest at the horizon.
  if (theme === 'volcano') {
    horizon.lerp(VOLCANO_TINT, 0.22 + 0.18 * day);
    top.lerp(VOLCANO_TINT, 0.1 * day);
  }
  // A desert island's sky: warm gold at the horizon over the dunes, a touch
  // of it high up.
  if (theme === 'desert') {
    horizon.lerp(DUNES_TINT, 0.22 * day);
    top.lerp(DUNES_TINT, 0.05 * day);
  }
  if (theme === 'dunes') {
    horizon.lerp(DUNES_TINT, 0.4 * day);
    top.lerp(DUNES_TINT, 0.08 * day);
  } else if (theme === 'hollow') {
    horizon.lerp(HOLLOW_TINT, 0.45);
    top.lerp(HOLLOW_TINT, 0.3);
  } else if (theme === 'crystal') {
    horizon.lerp(CRYSTAL_TINT, 0.4);
    top.lerp(CRYSTAL_TINT, 0.25);
  } else if (theme === 'works') {
    horizon.lerp(WORKS_TINT, 0.35);
    top.lerp(WORKS_TINT, 0.12);
  } else if (theme === 'spires') {
    top.lerp(SPIRES_TINT, 0.25 * day);
  } else if (theme === 'maple') {
    horizon.lerp(MAPLE_TINT, 0.3 * day);
  } else if (theme === 'honey') {
    horizon.lerp(HONEY_TINT, 0.35 * day);
  } else if (theme === 'jungle') {
    horizon.lerp(JUNGLE_TINT, 0.3 * day);
  } else if (theme === 'lagoon') {
    horizon.lerp(LAGOON_TINT, 0.3 * day);
    top.lerp(LAGOON_TINT, 0.12 * day);
  } else if (theme === 'moor') {
    horizon.lerp(MOOR_TINT, 0.45);
    top.lerp(MOOR_TINT, 0.3);
  } else if (theme === 'vale') {
    horizon.lerp(VALE_TINT, 0.6);
    top.lerp(VALE_TINT, 0.45);
  } else if (theme === 'toonbay' || theme === 'toonwood') {
    horizon.lerp(TOON_TINT, 0.3 * day);
    top.lerp(TOON_TOP, 0.45 * day);
  } else if (theme === 'tooncanyon') {
    horizon.lerp(TOON_CANYON_TINT, 0.35 * day);
    top.lerp(TOON_TOP, 0.35 * day);
  } else if (theme === 'toonpeak') {
    horizon.lerp(TOON_PEAK_TINT, 0.35 * day);
    top.lerp(TOON_TOP, 0.4 * day);
  } else if (theme === 'toonstorm') {
    horizon.lerp(TOON_STORM_TINT, 0.4);
    top.lerp(TOON_STORM_TINT, 0.35);
  }
  const sunAngle = (time - 0.25) * Math.PI * 2;
  // (Over a Real Snow Island, far up north, it never climbs high.)
  out.sunDir = (out.sunDir ?? new THREE.Vector3()).set(Math.cos(sunAngle), Math.sin(sunAngle), theme === 'realsnow' ? 1.55 : 0.32).normalize();
  out.moonDir = (out.moonDir ?? new THREE.Vector3()).copy(out.sunDir).multiplyScalar(-1);
  out.day = day;
  // Night is blue moonlight, never pitch dark; mornings and evenings are golden.
  const sun = (out.sun ??= new THREE.Color());
  const warm = Math.max(0, 1 - Math.abs(Math.sin(sunAngle)) * 3.2);
  sun.setRGB(1, 0.96, 0.88).lerp(tmpB.setRGB(1, 0.72, 0.5), warm * day);
  sun.lerp(tmpB.setRGB(0.42, 0.52, 0.9), 1 - day);
  if (gloom) sun.multiplyScalar(1 - gloom * 0.35);
  // Under a storm's black clouds it is dim even at noon.
  out.daylight = (0.34 + 0.66 * day) * (weather === 'storm' ? 0.62 : 1);
  out.ambient = (out.ambient ?? new THREE.Color()).setRGB(0.1, 0.11, 0.17);
  out.fog = (out.fog ??= new THREE.Color()).copy(horizon);
  // How soon above the horizon the sky is its top's colour: sooner over Toon
  // Isle, a storybook's deep blue sky.
  out.skyRise = theme?.startsWith('toon') ? 0.3 : 0.55;
  out.stars = Math.max(0, 1 - day * 1.6) * (1 - gloom);
  return out;
}

// ---------------------------------------------------------------- textures

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sunTexture() {
  return canvasTexture(256, (ctx, s) => {
    const c = s / 2;
    const glow = ctx.createRadialGradient(c, c, s * 0.1, c, c, s * 0.5);
    glow.addColorStop(0, 'rgba(255,240,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,225,140,0.45)');
    glow.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffd84d';
    ctx.beginPath();
    ctx.arc(c, c, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffb627';
    ctx.lineWidth = 6;
    ctx.stroke();
    // A happy face.
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath();
    ctx.arc(c - 18, c - 8, 6, 0, Math.PI * 2);
    ctx.arc(c + 18, c - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a12';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(c, c + 4, 16, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,120,0.6)';
    ctx.beginPath();
    ctx.arc(c - 30, c + 8, 7, 0, Math.PI * 2);
    ctx.arc(c + 30, c + 8, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

function moonTexture() {
  return canvasTexture(256, (ctx, s) => {
    const c = s / 2;
    const glow = ctx.createRadialGradient(c, c, s * 0.16, c, c, s * 0.5);
    glow.addColorStop(0, 'rgba(220,230,255,0.55)');
    glow.addColorStop(1, 'rgba(200,215,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#fbf6dc';
    ctx.beginPath();
    ctx.arc(c, c, s * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210,200,160,0.6)';
    for (const [x, y, r] of [
      [-16, -14, 9],
      [14, 12, 7],
      [-6, 22, 5],
    ]) {
      ctx.beginPath();
      ctx.arc(c + x, c + y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sleepy closed eyes.
    ctx.strokeStyle = '#7d7358';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(c - 14, c - 2, 7, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.moveTo(c + 21, c - 2);
    ctx.arc(c + 14, c - 2, 7, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  });
}

function dropTexture(kind) {
  return canvasTexture(32, (ctx, s) => {
    if (kind === 'snow') {
      const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 14);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    } else if (kind === 'sprinkles') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(12, 4, 8, 24, 4);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(210,235,255,0.9)';
      ctx.beginPath();
      ctx.roundRect(14, 2, 4, 28, 2);
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------- the sky

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform float uStars;
  uniform float uDay;
  uniform float uTime;
  uniform float uRise;
  varying vec3 vDir;
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -1.0, 1.0);
    vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, uRise, h));
    col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.3, h));
    float sun = max(dot(d, uSunDir), 0.0);
    col += vec3(1.0, 0.85, 0.6) * pow(sun, 8.0) * 0.1;
    col += vec3(1.0, 0.92, 0.72) * pow(sun, 32.0) * 0.22;
    // A band of haze resting on the horizon, brighter through the day.
    col = mix(col, uHorizon * 1.05, smoothstep(0.18, 0.0, abs(h)) * 0.4 * uDay);
    if (uStars > 0.01 && h > 0.0) {
      vec3 cell = floor(d * 160.0);
      float r = hash(cell);
      if (r > 0.9935) {
        vec3 centre = (cell + 0.5) / 160.0;
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + r * 60.0);
        float dot0 = smoothstep(0.004, 0.0, length(d - normalize(centre)));
        col += vec3(1.0, 0.97, 0.85) * dot0 * uStars * twinkle * smoothstep(0.0, 0.15, h);
      }
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'sky';
    scene.add(this.group);
    this.uniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uStars: { value: 0 },
      uDay: { value: 1 },
      uTime: { value: 0 },
      uRise: { value: 0.55 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(900, 32, 16),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }),
    );
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.dome = dome;
    this.group.add(dome);

    const sprite = (map, scale) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
      s.scale.setScalar(scale);
      s.renderOrder = -9;
      return s;
    };
    this.sun = sprite(sunTexture(), 150);
    this.moon = sprite(moonTexture(), 120);
    this.group.add(this.sun, this.moon);

    this.clouds = this.makeClouds();
    this.group.add(this.clouds);
    this.rainbow = this.makeRainbow();
    this.group.add(this.rainbow);
    this.weather = null;
    this.weatherKind = 'clear';
    this.shooting = [];
    // Lightning bolts flickering (strike), and the flash they light the
    // island with (0 to 1, renderer.js).
    this.bolts = [];
    this.flash = 0;
    this.rainbowAlpha = 0;
  }

  makeClouds() {
    const group = new THREE.Group();
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
    const r = mulberry(7);
    const puffs = [];
    for (let i = 0; i < 26; i++) {
      const cx = (r() - 0.5) * 520;
      const cz = (r() - 0.5) * 520;
      const n = 3 + Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        puffs.push([cx + (r() - 0.5) * 30, (r() - 0.5) * 3, cz + (r() - 0.5) * 16, 10 + r() * 22, 3.5 + r() * 3, 8 + r() * 14]);
      }
    }
    const mesh = new THREE.InstancedMesh(box, this.cloudMaterial, puffs.length);
    const m = new THREE.Matrix4();
    // Each puff a touch of its own: never a flat sheet of the same white.
    const shade = new THREE.Color('#c9d6e8');
    const tint = new THREE.Color();
    puffs.forEach(([x, y, z, sx, sy, sz], i) => {
      m.makeScale(sx, sy, sz).setPosition(x, y, z);
      mesh.setMatrixAt(i, m);
      tint.setRGB(1, 1, 1).lerp(shade, 0.15 + 0.35 * r());
      mesh.setColorAt(i, tint);
    });
    mesh.frustumCulled = false;
    mesh.renderOrder = -5;
    group.add(mesh);
    group.userData.drift = 0;
    return group;
  }

  makeRainbow() {
    const geom = new THREE.TorusGeometry(260, 22, 8, 64, Math.PI);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uAlpha: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        varying vec3 vLocal;
        vec3 band(float t) {
          vec3 c[7];
          c[0] = vec3(0.56, 0.36, 0.84); c[1] = vec3(0.23, 0.45, 0.85); c[2] = vec3(0.38, 0.77, 0.96);
          c[3] = vec3(0.21, 0.66, 0.32); c[4] = vec3(0.99, 0.84, 0.21); c[5] = vec3(0.96, 0.58, 0.19); c[6] = vec3(0.91, 0.27, 0.24);
          float f = clamp(t, 0.0, 0.999) * 6.0;
          int i = int(f);
          return mix(c[i], c[i + 1], smoothstep(0.25, 0.75, fract(f)));
        }
        void main() {
          float r = length(vLocal.xy);
          float t = (r - 238.0) / 44.0;
          float edge = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.85, t);
          gl_FragColor = vec4(band(t), uAlpha * edge * 0.55);
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -6;
    mesh.visible = false;
    return mesh;
  }

  setWeather(kind) {
    if (kind === this.weatherKind) return;
    this.weatherKind = kind;
    if (this.weather) {
      this.group.remove(this.weather);
      this.weather.geometry.dispose();
      this.weather.material.dispose();
      this.weather = null;
    }
    if (kind !== 'rain' && kind !== 'snow' && kind !== 'sprinkles' && kind !== 'storm') return;
    const n = kind === 'snow' ? 900 : 1200;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const r = mulberry(3);
    const sprinkle = [new THREE.Color('#ff6b8a'), new THREE.Color('#7fe08c'), new THREE.Color('#ffd24a'), new THREE.Color('#7cc4ff'), new THREE.Color('#c79bff')];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 60;
      pos[i * 3 + 1] = r() * 40;
      pos[i * 3 + 2] = (r() - 0.5) * 60;
      const c = kind === 'sprinkles' ? sprinkle[i % sprinkle.length] : new THREE.Color(1, 1, 1);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: kind === 'snow' ? 0.35 : kind === 'sprinkles' ? 0.3 : 0.28,
      map: dropTexture(kind === 'storm' ? 'rain' : kind),
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      opacity: kind === 'rain' || kind === 'storm' ? 0.7 : 0.95,
    });
    this.weather = new THREE.Points(g, mat);
    this.weather.frustumCulled = false;
    this.weather.userData = { kind, speed: kind === 'snow' ? 2.2 : kind === 'sprinkles' ? 6 : kind === 'storm' ? 22 : 16 };
    this.group.add(this.weather);
  }

  // A bolt of lightning from the clouds down to the block at `at` (the
  // room picks it, so everyone sees the same one): a jagged channel, worked
  // out by splitting each stretch and nudging its middle sideways again and
  // again, with forks off it that fade before the ground. It flickers as a
  // real one does, a few return strokes in under half a second, each lighting
  // the island up (flash, renderer.js), brighter the closer it is to `you`.
  strike(at, you, random = Math.random) {
    const end = new THREE.Vector3(at.x + 0.5, at.y + 1, at.z + 0.5);
    const top = Math.max(end.y + 40, (you.cloudY ?? end.y + 60) + 6);
    const start = new THREE.Vector3(end.x + (random() - 0.5) * 30, top, end.z + (random() - 0.5) * 30);
    const segs = [];
    // Points from a to b, `depth` times split, each middle nudged sideways
    // by `rough` of the stretch's length.
    const channel = (a, b, depth, rough) => {
      let pts = [a, b];
      for (let d = 0; d < depth; d++) {
        const next = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1];
          const q = pts[i];
          const len = p.distanceTo(q);
          const mid = p.clone().lerp(q, 0.4 + random() * 0.2);
          mid.x += (random() - 0.5) * len * rough;
          mid.z += (random() - 0.5) * len * rough;
          mid.y += (random() - 0.5) * len * rough * 0.3;
          next.push(mid, q);
        }
        pts = next;
      }
      return pts;
    };
    const add = (pts, width, bright, fork) => {
      for (let i = 1; i < pts.length; i++) {
        // A fork thins and fades towards its tip.
        const k = fork ? 1 - i / pts.length : 1;
        segs.push({ a: pts[i - 1], b: pts[i], width: width * (0.4 + 0.6 * k), bright: bright * (0.25 + 0.75 * k), fork });
      }
    };
    const main = channel(start, end, 7, 0.55);
    add(main, 2.6, 1, 0);
    for (let i = 8; i < main.length - 12; i++) {
      if (random() > 0.07) continue;
      const from = main[i];
      const drop = (end.y - from.y) * (0.25 + random() * 0.35);
      const side = new THREE.Vector3((random() - 0.5) * 2, 0, (random() - 0.5) * 2).normalize().multiplyScalar(Math.abs(drop) * (0.4 + random() * 0.5));
      const to = from.clone().add(side).setY(from.y + drop);
      const fork = channel(from, to, 5, 0.6);
      add(fork, 1.5, 0.55, 1);
      // Now and then a fork forks again.
      if (random() < 0.4) {
        const j = 8 + Math.floor(random() * (fork.length - 16));
        const sub = fork[j];
        add(channel(sub, sub.clone().add(new THREE.Vector3((random() - 0.5) * 10, -6 - random() * 8, (random() - 0.5) * 10)), 4, 0.6), 0.9, 0.35, 1);
      }
    }
    // One quad a stretch, its two sides pushed out across it, facing the
    // camera (the vertex shader).
    const n = segs.length;
    const pos = new Float32Array(n * 4 * 3);
    const dir = new Float32Array(n * 4 * 3);
    const info = new Float32Array(n * 4 * 4);
    const index = new Uint32Array(n * 6);
    segs.forEach((g, i) => {
      const d = tmpV.subVectors(g.b, g.a);
      [[g.a, -1], [g.a, 1], [g.b, -1], [g.b, 1]].forEach(([p, side], k) => {
        const v = i * 4 + k;
        pos.set([p.x, p.y, p.z], v * 3);
        dir.set([d.x, d.y, d.z], v * 3);
        info.set([side, g.width, g.bright, g.fork], v * 4);
      });
      index.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
    geom.setAttribute('info', new THREE.BufferAttribute(info, 4));
    geom.setIndex(new THREE.BufferAttribute(index, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 1 }, uForks: { value: 1 } },
      vertexShader: BOLT_VERT,
      fragmentShader: BOLT_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    this.group.add(mesh);
    // How strongly it lights up where you are: a bolt far off, hardly.
    const near = Math.max(0.25, Math.min(1, 1.3 - Math.hypot(end.x - you.x, end.z - you.z) / 160));
    this.bolts.push({ mesh, mat, t: 0, near, strokes: STROKES[Math.floor(random() * STROKES.length)] });
    this.flash = near;
  }

  shootingStar(from) {
    const mat = new THREE.SpriteMaterial({ map: this.starTexture ??= dropTexture('snow'), color: 0xfff3b0, transparent: true, depthWrite: false });
    const s = new THREE.Sprite(mat);
    s.scale.setScalar(10);
    const start = new THREE.Vector3(from.x - 160, 180, from.z - 120);
    s.position.copy(start);
    this.group.add(s);
    this.shooting.push({ sprite: s, start, t: 0, target: new THREE.Vector3(from.x, from.y, from.z) });
  }

  update(dt, time, env, camera, focus) {
    const u = this.uniforms;
    u.uTop.value.copy(env.top);
    u.uHorizon.value.copy(env.horizon);
    u.uRise.value = env.skyRise ?? 0.55;
    u.uSunDir.value.copy(env.sunDir);
    u.uStars.value = env.stars;
    u.uDay.value = env.day;
    u.uTime.value = time;
    this.dome.position.copy(camera.position);
    this.sun.position.copy(camera.position).addScaledVector(env.sunDir, 700);
    this.moon.position.copy(camera.position).addScaledVector(env.moonDir, 700);
    this.sun.visible = env.sunDir.y > -0.15;
    this.moon.visible = env.moonDir.y > -0.15;
    // Clouds drift slowly and wrap around the island.
    const drift = (this.clouds.userData.drift = (this.clouds.userData.drift + dt * 0.7) % 520);
    this.clouds.position.set(focus.x + ((drift + 260) % 520) - 260, focus.cloudY, focus.z);
    const night = 1 - env.day;
    this.cloudMaterial.color.setRGB(1, 1, 1).lerp(new THREE.Color(0.28, 0.32, 0.5), night * 0.85);
    const dark = this.weatherKind === 'storm' ? 0.5 : this.weatherKind === 'rain' || this.weatherKind === 'tornado' ? 0.35 : this.weatherKind === 'cloudy' ? 0.15 : 0;
    this.cloudMaterial.color.multiplyScalar(1 - dark);
    this.cloudMaterial.opacity = this.weatherKind === 'clear' || this.weatherKind === 'rainbow' ? 0.72 : 0.88;

    const wantRainbow = this.weatherKind === 'rainbow' && env.day > 0.3 ? 1 : 0;
    this.rainbowAlpha += (wantRainbow - this.rainbowAlpha) * Math.min(1, dt * 0.6);
    this.rainbow.visible = this.rainbowAlpha > 0.01;
    this.rainbow.material.uniforms.uAlpha.value = this.rainbowAlpha;
    this.rainbow.position.set(focus.x + 60, -40, focus.z - 380);

    if (this.weather) {
      const p = this.weather.geometry.attributes.position;
      const { speed, kind } = this.weather.userData;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) - speed * dt * (0.8 + (i % 7) * 0.05);
        let x = p.getX(i);
        if (kind === 'snow') x += Math.sin(time * 0.8 + i) * dt * 0.4;
        if (y < 0) y += 40;
        p.setXY(i, x, y);
      }
      p.needsUpdate = true;
      this.weather.position.set(focus.x, focus.y - 12, focus.z);
    }

    // Lightning, as its return strokes flicker (STROKES), lighting the
    // island up as it goes.
    let flash = 0;
    for (const b of [...this.bolts]) {
      b.t += dt;
      const on = strokeAt(b.strokes, b.t);
      b.mat.uniforms.uOn.value = on;
      // Forks show in the first stroke; the strokes after go down the main
      // channel alone.
      b.mat.uniforms.uForks.value = b.t < b.strokes[1][0] ? 1 : 0.15;
      flash = Math.max(flash, on * b.near);
      if (b.t > b.strokes.at(-1)[0]) {
        this.group.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mat.dispose();
        this.bolts.splice(this.bolts.indexOf(b), 1);
      }
    }
    this.flash = Math.max(flash, this.flash - dt * 6, 0);

    for (const s of [...this.shooting]) {
      s.t += dt / 1.6;
      s.sprite.position.lerpVectors(s.start, s.target, Math.min(1, s.t));
      s.sprite.material.opacity = 1 - Math.max(0, s.t - 0.8) * 5;
      if (s.t >= 1) {
        this.group.remove(s.sprite);
        s.sprite.material.dispose();
        this.shooting.splice(this.shooting.indexOf(s), 1);
      }
    }
  }
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
