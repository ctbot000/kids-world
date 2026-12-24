// The heads of the people of a Real Island: a skull, a brow, cheeks, a nose,
// lips and ears melted together out of clay (render/dog-sculpt.js) with the
// neck that carries them, eyes with an iris in them under lids that close,
// and eyebrows and lashes of hairs. All in the measure of the toy's heads
// (render/avatar.js: 0.34 from the middle to the top), so every hat fits.
import * as THREE from '../../../vendor/three.module.js';
import { geo, mesh, toyMaterial } from '../toon.js';
import { Blob, clamp, Cone, noise, Part, Sculpture, smooth } from '../dog-sculpt.js';
import { BONE } from './body.js';
import { onto, outOf, Sewing, through } from './cloth.js';
import { picture } from './forms.js';
import { rand } from './hair.js';

const mix3 = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// ---------------------------------------------------------------- its measures

// A kid's face and a grown-up's: where the eyes, the nose, the mouth and the
// chin are, up from the middle of the head, and how strong each is.
const AGES = {
  kid: { eyeY: -0.04, apart: 0.103, eyeR: 0.0475, hu: 0.0176, hl: 0.0168, wide: 0.0432, iris: 0.0212, chin: -0.322, nose: -0.142, out: 0.045, tip: 0.0245, mouth: -0.216, mouthW: 0.066, lips: 0.92, brow: 0.0, cheek: 1.12, jaw: 0.92, neck: 0.116, bone: 0.85 },
  grown: { eyeY: -0.018, apart: 0.104, eyeR: 0.0445, hu: 0.0152, hl: 0.0152, wide: 0.0418, iris: 0.0188, chin: -0.372, nose: -0.15, out: 0.057, tip: 0.0268, mouth: -0.238, mouthW: 0.08, lips: 1, brow: 0.55, cheek: 0.86, jaw: 1, neck: 0.146, bone: 1 },
};
// A boy's (a man's) and a girl's (a woman's), grown: a heavier brow, jaw and
// neck, or fuller lips and bigger eyes.
const OF = {
  boy: { brow: 0.45, jaw: 0.05, neck: 0.008, lips: -0.08, tip: 0.0016 },
  girl: { brow: -0.42, jaw: -0.07, neck: -0.016, lips: 0.14, tip: -0.002, hu: 0.0022, hl: 0.0012, cheek: 0.05 },
};
// The shapes of face to choose from (shared/words.js HEADS).
export function faceOf(grown, girl, head) {
  const f = { ...AGES[grown ? 'grown' : 'kid'] };
  const k = grown ? 1 : 0.35;
  for (const [n, v] of Object.entries(OF[girl ? 'girl' : 'boy'])) f[n] += v * k;
  f.key = `${grown ? 'grown' : 'kid'}|${girl ? 'girl' : 'boy'}|${head.key}`;
  f.grown = grown;
  f.girl = girl;
  // Longer or shorter from the eyes to the chin.
  f.long = 1 + (head.jaw - 1) * 0.55;
  f.mouth = f.eyeY + (f.mouth - f.eyeY) * f.long;
  f.nose = f.eyeY + (f.nose - f.eyeY) * f.long;
  f.chin = f.eyeY + (f.chin - f.eyeY) * f.long;
  // And how wide at the jaw.
  f.wideJaw = { oval: 0, round: 0.022, long: -0.012, square: 0.03 }[head.key] ?? 0;
  f.square = head.key === 'square' ? 1 : 0;
  f.cheek *= head.key === 'round' ? 1.12 : head.key === 'long' ? 0.92 : 1;
  f.eyeZ = grown ? 0.229 : 0.228;
  return f;
}

// The slit between the lids: an almond, seen from in front, of an eye at c
// turned out by a, cut straight in.
class Slit extends Part {
  constructor(c, side, f, o = {}) {
    super({ cut: true, k: 0.004, ...o });
    this.c = c;
    this.s = side;
    this.f = f;
    this.r = 0.1;
  }

  at(x, y, z) {
    const { c, f, s } = this;
    if (z < c[2]) return Math.hypot(x - c[0], y - c[1], z - c[2]);
    const u = ((x - c[0]) * s) / f.wide;
    // (Its outer corner a little the higher.)
    const v = y - c[1] - u * 0.0035;
    if (Math.abs(u) >= 1) return Math.hypot((Math.abs(u) - 1) * f.wide, v);
    const q = 1 - u * u;
    // (The upper lid is fullest nearer the nose, the lower nearer the ear.)
    const top = f.hu * q ** 0.72 * (1 - u * 0.1);
    const low = f.hl * q ** 0.85 * (1 + u * 0.16);
    return Math.max(v - top, -v - low) * 0.86;
  }
}

function headParts(f) {
  const { eyeY, apart, chin, nose, out, tip, mouth, mouthW, eyeZ, bone, jaw, cheek, wideJaw: wj } = f;
  const g = f.grown ? 1 : 0;
  const parts = [
    new Blob([0, 0.05, -0.035], [0.256, 0.287, 0.284], { k: 0.06, tag: 'skull' }),
    new Blob([0, 0.095, 0.098], [0.2, 0.196, g ? 0.186 : 0.196], { k: 0.07, tag: 'skull' }),
    new Blob([0, eyeY - 0.045, 0.078], [0.2 + wj * 0.5, 0.18, 0.19], { k: 0.06, tag: 'face' }),
    new Blob([0, (nose + chin) / 2 + 0.03, 0.115], [0.142 + wj, (nose - chin) * 0.62 + 0.03, 0.16], { k: 0.06, tag: 'face' }),
    new Blob([0, chin + 0.046, 0.226 + g * 0.012], [0.058 + f.square * 0.014 + (jaw - 0.92) * 0.12, 0.046, 0.056 + (jaw - 0.92) * 0.1], { k: 0.045, tag: 'chin' }),
    // What shows of the chest in a collar, the neck, and where it goes into
    // the back of the head.
    new Blob([0, -0.66, -0.05], [0.29, 0.16, 0.165], { k: 0.07, tag: 'chest' }),
    new Cone([0, -0.16, -0.07], [0, -0.62, -0.052], f.neck * 0.98, f.neck * 1.03, { k: 0.05, tag: 'neck' }),
    new Cone([0, -0.1, -0.15], [0, -0.5, -0.072], 0.118, f.neck * 0.86, { k: 0.06, tag: 'neck' }),
    // The bridge of the nose, its tip, and what is under it.
    new Cone([0, eyeY + 0.022, 0.262], [0, nose + 0.022, 0.276 + out * 0.72], 0.0195, 0.022 + tip * 0.12, { k: 0.034, flat: 0.92, tag: 'nose' }),
    new Blob([0, nose, 0.276 + out - tip * 0.35], [tip * 1.04, tip * 0.92, tip], { k: 0.02, tag: 'nose' }),
    new Cone([0, nose - tip * 0.55, 0.276 + out * 0.82 - tip * 0.3], [0, nose - tip * 1.18, 0.276 + out * 0.2], tip * 0.42, tip * 0.46, { k: 0.012, tag: 'nose' }),
    // The swell of the mouth over the teeth.
    new Blob([0, mouth + 0.004, 0.228], [mouthW * 1.12, 0.052, 0.062], { k: 0.05, tag: 'face' }),
  ];
  if (g && !f.girl) parts.push(new Blob([0, -0.47, 0.075], [0.026, 0.034, 0.028], { k: 0.04, tag: 'neck' }));
  for (const s of [-1, 1]) {
    const o = (tag, k) => ({ tag, k, side: s });
    parts.push(
      // The angle of the jaw, and along it to the chin.
      new Cone([s * (0.13 + 0.024 * g + wj), chin + 0.165, -0.012], [s * (0.046 + f.square * 0.022), chin + 0.048, 0.196], 0.044 + 0.01 * jaw, 0.042, o('jaw', 0.055)),
      new Blob([s * (0.176 + wj * 0.5), -0.03, 0.055], [0.054, 0.15, g ? 0.15 : 0.16], o('face', 0.07)),
      new Blob([s * 0.168, 0.055, 0.1], [0.066, 0.12, 0.12], o('skull', 0.06)),
      // Cheekbones, and the cheeks under them.
      new Blob([s * 0.136, eyeY - 0.064, 0.164], [0.066, 0.044 * bone, 0.076], o('cheek', 0.075)),
      new Blob([s * (0.122 + wj * 0.6), (nose + chin) / 2 + 0.055, 0.1], [g ? 0.064 : 0.054, 0.095, 0.108], o('cheek', 0.07)),
      new Blob([s * 0.095, mouth - 0.014, 0.152], [0.07, 0.085, 0.09], o('cheek', 0.07)),
      new Blob([s * 0.098, (nose + mouth) / 2 + 0.012, 0.172], [0.076 * cheek, 0.08 * cheek, 0.082 * cheek], o('cheek', 0.065)),
      // The brow, over the eyes.
      new Cone([s * 0.034, eyeY + 0.06, 0.262 + f.brow * 0.008], [s * 0.168, eyeY + 0.064, 0.188], 0.026 + f.brow * 0.006, 0.026, o('brow', 0.042)),
      // The lids, round the eye.
      new Blob([s * apart, eyeY, eyeZ], [f.eyeR * 1.12, f.eyeR * 1.13, f.eyeR * 1.13], o('lid', 0.03)),
      // The wings of the nose.
      new Blob([s * tip * 1.0, nose - tip * 0.36, 0.276 + out * 0.42], [tip * 0.66, tip * 0.64, tip * 0.98], o('nose', 0.021)),
      // The cords of the neck, from behind the ears to the breastbone.
      new Cone([s * 0.15, -0.2, -0.075], [s * 0.032, -0.6, 0.042], 0.032 * (f.neck / 0.146), 0.022, o('neck', 0.045)),
      // The lips: the upper in a bow, the lower fuller.
      new Cone([s * 0.011, mouth + 0.0125, 0.287], [s * mouthW * 0.98, mouth + 0.003, 0.236], 0.0125 * f.lips, 0.005, o('lip', 0.006)),
      new Cone([s * 0.0, mouth - 0.0155, 0.283], [s * mouthW * 0.92, mouth - 0.003, 0.238], 0.0158 * f.lips, 0.005, o('lip', 0.008)),
    );
  }
  // Out again: the hollows of the eyes, the slits of the lids, the nostrils,
  // the line of the mouth and the dent under the lower lip.
  for (const s of [-1, 1]) {
    const o = (k) => ({ k, cut: true, side: s });
    parts.push(
      new Blob([s * apart * 0.98, eyeY + 0.004, 0.362], [0.078, 0.052, 0.07], o(0.05)),
      new Slit([s * apart, eyeY, eyeZ], s, f),
      new Blob([s * tip * 0.52, nose - tip * 1.06, 0.276 + out * 0.5], [tip * 0.27, tip * 0.42, tip * 0.42], o(0.006)),
    );
  }
  parts.push(new Blob([0, mouth - 0.058 * f.long, 0.318], [0.042, 0.018, 0.03], { k: 0.04, cut: true }));
  parts.push(new Blob([0, (nose - tip * 1.1 + mouth) / 2 + 0.004, 0.316], [0.0095, 0.02, 0.012], { k: 0.018, cut: true }));
  return parts;
}

// An ear, on its own, its back to the head at x 0 and facing out (+x), about
// the size of from the brow to the bottom of the nose.
function earParts() {
  const parts = [];
  const rim = [[0.012, -0.05, 0.03], [0.02, -0.012, 0.048], [0.026, 0.035, 0.05], [0.03, 0.075, 0.03], [0.032, 0.09, -0.004], [0.034, 0.078, -0.038], [0.034, 0.038, -0.056], [0.03, -0.01, -0.052], [0.024, -0.05, -0.034], [0.018, -0.084, -0.012]];
  for (let i = 0; i < rim.length - 1; i++) parts.push(new Cone(rim[i], rim[i + 1], 0.0092, 0.0088, { k: 0.006, tag: 'rim' }));
  // The fold inside the rim, the bowl's back wall, the flap in front, the lobe.
  parts.push(
    new Blob([0.012, 0.012, -0.006], [0.0085, 0.082, 0.05], { k: 0.012, tag: 'back' }),
    new Cone([0.027, 0.05, -0.016], [0.026, 0.004, -0.03], 0.0085, 0.0085, { k: 0.01, tag: 'fold' }),
    new Cone([0.026, 0.004, -0.03], [0.022, -0.038, -0.01], 0.0085, 0.008, { k: 0.01, tag: 'fold' }),
    new Blob([0.02, -0.022, 0.03], [0.009, 0.0135, 0.0085], { k: 0.008, tag: 'fold' }),
    new Blob([0.018, -0.074, 0.002], [0.0095, 0.024, 0.02], { k: 0.014, tag: 'lobe' }),
    new Cone([0, 0.03, 0.012], [0.012, 0.02, 0.0], 0.03, 0.026, { k: 0.02, tag: 'back' }),
    new Blob([0.03, -0.012, 0.004], [0.012, 0.026, 0.02], { k: 0.01, cut: true }),
  );
  return parts;
}

const clays = new Map();
// The clay of a face (and only of the skull: what hair grows on).
export function clayOf(f) {
  if (!clays.has(f.key)) {
    const parts = headParts(f);
    clays.set(f.key, { whole: new Sculpture(parts), smoothed: new Sculpture(parts.filter((p) => !p.cut && p.tag !== 'lip' && p.tag !== 'nose')), parts });
  }
  return clays.get(f.key);
}

// The head and the neck, as one skin, in the body's own measure: place, where
// the skull goes in the body.
export const headShape = (f, ears, B, place) =>
  geo(`life-head|${f.key}|${ears}|${B.key}`, () => {
    const sew = new Sewing();
    const { parts } = clayOf(f);
    const { eyeY, apart, chin, nose, mouth, mouthW, tip, eyeZ } = f;
    const lipLine = (x) => mouth + 0.0045 * (Math.abs(x) / mouthW) ** 2;
    const weigh = (x, y, z) => {
      const w = smooth(-0.56, -0.3, y - z * 0.1);
      return [[BONE.torso, 1 - w], [BONE.head, w]];
    };
    const pinch = noise;
    sew.skin(parts, 0.026, {
      weigh,
      shade: 0.5,
      mirrored: true,
      grid: {
        margin: 0.03,
        xNear: [[0, 0.165, 0.0088]],
        yNear: [[chin - 0.02, eyeY + 0.085, 0.0088], [mouth - 0.03, mouth + 0.03, 0.006], [eyeY - 0.03, eyeY + 0.034, 0.0066]],
        zNear: [[0.17, 0.38, 0.0098]],
      },
      paint: (x, y, z, n) => {
        const s = Math.abs(x);
        let c = [1, 1, 1];
        const front = smooth(0.05, 0.16, z);
        // Blood nearer the skin: cheeks, the tip of the nose, the chin.
        const rosy = Math.exp(-(((s - 0.135) / 0.055) ** 2) - ((y - (nose + 0.012)) / 0.05) ** 2);
        const tipOf = Math.exp(-((s / 0.04) ** 2) - ((y - nose) / 0.034) ** 2) * smooth(0.28, 0.32, z);
        c = mix3(c, [1.08, 0.8, 0.78], front * clamp(rosy * (f.grown ? 0.42 : 0.62) + tipOf * 0.34));
        // Thinner and darker about the eyes.
        const e = Math.hypot((s - apart) / 0.062, (y - eyeY) / 0.04);
        c = mix3(c, [0.84, 0.75, 0.74], front * 0.5 * smooth(1.25, 0.6, e));
        // The rims of the lids and the corner by the nose, pink.
        const q = Math.hypot(s - apart, y - eyeY, z - eyeZ);
        c = mix3(c, [0.86, 0.56, 0.53], 0.8 * smooth(1.2, 1.0, e) * smooth(f.eyeR * 1.1, f.eyeR * 1.05, q));
        // Eyebrows' shadow on the skin.
        const bx = (s - apart * 0.98) / 0.062;
        const by = (y - (eyeY + 0.066 + 0.008 * (1 - bx * bx) + bx * 0.004)) / 0.0125;
        c = mix3(c, [0.62, 0.54, 0.52], front * 0.5 * smooth(1.15, 0.5, Math.hypot(Math.max(0, Math.abs(bx) - 0.75) * 4, by)));
        // Lips.
        const ly = y - lipLine(x);
        const lx = clamp(1 - (s / (mouthW * 1.03)) ** 2);
        const bow = 0.021 * f.lips * lx ** 0.6 - 0.0042 * Math.exp(-((s / 0.0085) ** 2));
        const low = 0.0285 * f.lips * lx ** 0.62;
        const lip = z > 0.2 && s < mouthW * 1.03 ? (ly > 0 ? smooth(bow + 0.0026, bow - 0.0026, ly) : smooth(low + 0.0034, low - 0.0034, -ly)) : 0;
        c = mix3(c, f.girl && f.grown ? [0.92, 0.45, 0.46] : [0.95, 0.6, 0.58], lip * 0.86);
        // The line between them, and inside the nostrils.
        if (z > 0.2 && s < mouthW * 1.04) c = mix3(c, [0.3, 0.13, 0.12], smooth(0.0046, 0.0012, Math.abs(ly)) * 0.85);
        const nostril = Math.hypot((s - tip * 0.56) / (tip * 0.42), (y - (nose - tip * 0.86)) / (tip * 0.36));
        if (z > 0.27 && n[1] < 0.1) c = mix3(c, [0.24, 0.12, 0.11], smooth(1.05, 0.5, nostril) * 0.9);
        // (Under the nose, and between them, is in its own shade.)
        const under = smooth(tip * 1.25, tip * 0.7, s) * smooth(tip * 0.62, tip * 0.9, nose - y) * smooth(tip * 1.75, tip * 1.4, nose - y) * smooth(0.25, 0.28, z);
        c = mix3(c, [0.34, 0.2, 0.17], under * smooth(0.35, -0.25, n[1]) * 0.85);
        // Where a man shaves.
        if (f.grown && !f.girl) {
          const shave = smooth(nose - 0.02, nose - 0.05, y) * smooth(-0.44, -0.38, y) * smooth(0.0, 0.08, z) * (1 - lip);
          c = mix3(c, [0.8, 0.78, 0.8], shave * 0.34);
        }
        // A few freckles, moles and blotches: no skin is one colour.
        const m = 0.96 + 0.08 * pinch(x * 26, y * 26, z * 26);
        return c.map((v) => v * m);
      },
    });
    if (ears) {
      for (const s of [-1, 1]) {
        const at = sew.count;
        sew.skin(earParts(), 0.0072, {
          weigh: () => [[BONE.head, 1]],
          shade: 0.8,
          paint: (x, y, z) => mix3([1.04, 0.86, 0.84], [0.8, 0.52, 0.5], 0.75 * smooth(0.032, 0.014, x) * smooth(0.07, 0.03, Math.hypot(y * 0.6, z))),
        });
        // At the side of the head, leaning back, and standing out a little.
        const m = new THREE.Matrix4().compose(new THREE.Vector3(s * 0.232, eyeY - 0.052, -0.022), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, s * (f.grown ? -0.3 : -0.42), 0, 'YXZ')), new THREE.Vector3(s * 1.05, 1.08, 1.08));
        const q = new THREE.Matrix3().getNormalMatrix(m);
        const v = new THREE.Vector3();
        for (let i = at; i < sew.count; i++) {
          v.fromArray(sew.position, i * 3).applyMatrix4(m).toArray(sew.position, i * 3);
          v.fromArray(sew.normal, i * 3).applyMatrix3(q).normalize().toArray(sew.normal, i * 3);
        }
        // (Turned over, on one side: so are its faces.)
        if (s < 0) {
          let from = sew.index.length;
          while (from > 0 && sew.index[from - 1] >= at) from--;
          for (let i = from; i < sew.index.length; i += 3) [sew.index[i], sew.index[i + 1]] = [sew.index[i + 1], sew.index[i]];
        }
      }
    }
    return sew.done(place);
  });

// ---------------------------------------------------------------- eyes

// An eye, seen from in front: its white, not quite white, with fine veins
// towards its corners; the iris, dark at its rim, its fibres; and the pupil.
const irisOf = (hex, size) =>
  picture(`human-eye|${hex}|${size}`, 256, 256, (g) => {
    const r = rand(17);
    const c = new THREE.Color(hex);
    const css = (k, l = 0) => {
      const q = c.clone().multiplyScalar(k);
      if (l) q.lerp(new THREE.Color('#e8c79a'), l);
      return `#${q.getHexString()}`;
    };
    const white = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    white.addColorStop(0, '#f1ebe4');
    white.addColorStop(0.6, '#e9dfd6');
    white.addColorStop(0.85, '#dcb9ab');
    white.addColorStop(1, '#c08a80');
    g.fillStyle = white;
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 0.7;
    for (let i = 0; i < 26; i++) {
      const a = (i % 2 ? 0 : Math.PI) + (r() - 0.5) * 1.3;
      g.strokeStyle = `rgba(190,70,60,${0.1 + r() * 0.16})`;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
      g.quadraticCurveTo(128 + Math.cos(a + (r() - 0.5) * 0.4) * 95, 128 + Math.sin(a + (r() - 0.5) * 0.4) * 95, 128 + Math.cos(a + (r() - 0.5) * 0.3) * (68 + r() * 14), 128 + Math.sin(a + (r() - 0.5) * 0.3) * (68 + r() * 14));
      g.stroke();
    }
    const R = 128 * size;
    const iris = g.createRadialGradient(128, 128, R * 0.3, 128, 128, R);
    iris.addColorStop(0, css(1.15, 0.1));
    iris.addColorStop(0.45, css(1.05));
    iris.addColorStop(0.8, css(0.72));
    iris.addColorStop(0.93, css(0.34));
    iris.addColorStop(1, css(0.24));
    // (Its edge soft against the white.)
    g.shadowColor = css(0.3);
    g.shadowBlur = 5;
    g.fillStyle = iris;
    g.beginPath();
    g.arc(128, 128, R, 0, 7);
    g.fill();
    g.shadowBlur = 0;
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2;
      const [r0, r1] = [R * (0.4 + r() * 0.12), R * (0.62 + r() * 0.3)];
      g.strokeStyle = r() < 0.5 ? css(1.7, 0.22) : css(0.42);
      g.globalAlpha = 0.18 + r() * 0.26;
      g.lineWidth = 0.7 + r() * 0.9;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      g.lineTo(128 + Math.cos(a + (r() - 0.5) * 0.12) * r1, 128 + Math.sin(a + (r() - 0.5) * 0.12) * r1);
      g.stroke();
    }
    g.globalAlpha = 1;
    // The upper lid's shadow on it.
    const shade = g.createLinearGradient(0, 128 - R * 1.15, 0, 128 + R * 0.3);
    shade.addColorStop(0, 'rgba(20,8,6,0.62)');
    shade.addColorStop(1, 'rgba(20,8,6,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#050304';
    g.beginPath();
    g.arc(128, 128, R * 0.4, 0, 7);
    g.fill();
  });
const ball = () =>
  geo('life-eye-ball', () => {
    const g = new THREE.SphereGeometry(1, 28, 20);
    const { position, uv } = g.attributes;
    // The clear bulge in front of the iris, for its glint.
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      uv.setXY(i, x * 0.5 + 0.5, y * 0.5 + 0.5);
      const d = Math.hypot(x, y);
      if (z > 0 && d < 0.5) position.setZ(i, z + 0.1 * (1 - (d / 0.5) ** 2));
    }
    g.computeVertexNormals();
    return g;
  });
const eyes = new Map();
function eyeStuff(hex, size) {
  const key = `${hex}|${size.toFixed(3)}`;
  if (!eyes.has(key)) eyes.set(key, toyMaterial({ map: irisOf(hex, size), roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1 }));
  return eyes.get(key);
}

// The upper lid that comes down over an eye: a piece of a ball round it, from
// the edge that meets the slit up and back under the brow; and the line of its
// lashes. Placed with the middle of the eye at 0.
const lidShape = (f) =>
  geo(`life-lid|${f.key}`, () => {
    const position = [];
    const color = [];
    const index = [];
    const [cols, rows] = [16, 8];
    const R = f.eyeR * 1.075;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1;
        const x = u * f.wide * 1.06;
        const q = Math.max(0, 1 - u * u);
        const y = f.hu * q ** 0.72 * 0.97 + u * 0;
        const a = Math.asin(clamp(y / Math.sqrt(R * R - x * x), -1, 1)) + (j / rows) * 1.35;
        const r = Math.sqrt(R * R - x * x);
        position.push(x, Math.sin(a) * r, Math.cos(a) * r);
        const c = j === 0 ? [0.5, 0.34, 0.33] : [0.9, 0.76, 0.73];
        color.push(...c);
        if (i < cols && j < rows) {
          const p = j * (cols + 1) + i;
          index.push(p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
const lashShape = (f) =>
  geo(`life-lashes|${f.key}`, () => {
    const position = [];
    const normal = [];
    const index = [];
    const R = f.eyeR * 1.085;
    const on = (u) => {
      const x = u * f.wide;
      const y = f.hu * Math.max(0, 1 - u * u) ** 0.72 * 0.97;
      return [x, y, Math.sqrt(Math.max(0, R * R - x * x - y * y))];
    };
    // The dark line at the roots…
    const N = 18;
    for (let i = 0; i <= N; i++) {
      const p = on((i / N) * 1.96 - 0.98);
      const t = 0.0021 * (0.6 + 0.4 * Math.sin((i / N) * Math.PI));
      position.push(p[0], p[1] - t * 0.5, p[2] + 0.0008, p[0], p[1] + t, p[2] + 0.001);
      normal.push(0, 0.3, 1, 0, 0.3, 1);
      if (i < N) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    // …and lashes standing out from it, curling up.
    const long = f.girl ? 0.0205 : 0.0115;
    const many = f.girl ? 22 : 18;
    for (let i = 0; i < many; i++) {
      const u = ((i + 0.5) / many) * 1.86 - 0.93;
      const p = on(u);
      const l = long * (0.62 + 0.38 * Math.abs(u) ** 0.8);
      const way = [u * 0.75, 0.28, 0.86];
      const at = position.length / 3;
      const w = 0.0011;
      for (let k = 0; k <= 3; k++) {
        const t = k / 3;
        const x = p[0] + way[0] * l * t;
        const y = p[1] + (way[1] * t + 0.42 * t * t) * l;
        const z = p[2] + way[2] * l * (t - 0.18 * t * t);
        position.push(x - w * (1 - t * 0.9), y, z, x + w * (1 - t * 0.9), y, z);
        normal.push(0, 0.6, 0.8, 0, 0.6, 0.8);
        if (k < 3) index.push(at + k * 2, at + k * 2 + 1, at + k * 2 + 2, at + k * 2 + 1, at + k * 2 + 3, at + k * 2 + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  });
let lashStuff = null;

// Eyes and lids on a skull. Returns the lids, as render/avatar.js wants them:
// a group that turns about the middles of the eyes, by userData.shut to close.
export function putEyes(skull, f, skin, hex = '#5d3a22') {
  const m = eyeStuff(hex, f.iris / f.eyeR);
  const lids = new THREE.Group();
  lids.position.set(0, f.eyeY, f.eyeZ);
  lashStuff ??= toyMaterial({ color: '#17100d', roughness: 0.8, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const e = mesh(ball(), m, s * f.apart, f.eyeY, f.eyeZ, f.eyeR);
    e.receiveShadow = true;
    skull.add(e);
    for (const [g, stuff] of [[lidShape(f), skin], [lashShape(f), lashStuff]]) {
      const l = mesh(g, stuff, s * f.apart, 0, 0, s, 1, 1);
      l.rotation.z = 0.0035 / f.wide;
      l.receiveShadow = true;
      lids.add(l);
    }
  }
  lids.userData.shut = Math.asin((f.hu * 0.97) / f.eyeR) + Math.asin((f.hl * 0.82) / f.eyeR);
  skull.add(lids);
  return lids;
}

// ---------------------------------------------------------------- brows

// Eyebrows: short hairs along the ridge of the brow, standing up by the nose
// and lying outwards further on.
const browShape = (f, bushy) =>
  geo(`life-brows|${f.key}|${bushy}`, () => {
    const { whole } = clayOf(f);
    const r = rand(9);
    const position = [];
    const normal = [];
    const index = [];
    const full = (f.girl ? 0.8 : 1) * (f.grown ? 1 : 0.86) * bushy;
    for (const s of [-1, 1]) {
      const n = Math.round(150 * full);
      for (let i = 0; i < n; i++) {
        const t = (i + r() * 0.9) / n;
        const x = f.apart * 0.98 + (t * 2 - 1) * 0.063;
        const arch = f.girl ? 0.013 : 0.0075;
        const thick = 0.0088 * full * Math.min(1, 0.55 + t * 3) * (1 - t ** 2.4 * 0.82);
        const y = f.eyeY + 0.058 + arch * (1 - (t * 1.7 - 1.05) ** 2) + (r() * 2 - 1) * thick;
        const { p, n: out } = onto(whole, [s * x, y, 0.5], [0, 0, -1]);
        const up = 1.1 * (1 - t) ** 1.8 - 0.3 * t * t + (r() - 0.5) * 0.34;
        const l = Math.hypot(1, up);
        // (Along the skin, and a little out from it.)
        let way = [s / l, up / l, 0];
        const k = way[0] * out[0] + way[1] * out[1];
        way = way.map((v, q) => v - out[q] * (k - 0.13 * bushy));
        const long = (0.017 + r() * 0.011) * (1 - 0.25 * t) * Math.max(1, bushy * 0.85);
        const across = [out[1] * way[2] - out[2] * way[1], out[2] * way[0] - out[0] * way[2], out[0] * way[1] - out[1] * way[0]];
        const w = (0.0013 + r() * 0.0006) * Math.max(1, bushy * 0.8);
        const at = position.length / 3;
        const b = p.map((v, q) => v + out[q] * 0.0006);
        for (const e of [-1, 1]) position.push(...b.map((v, q) => v + across[q] * w * e));
        position.push(...b.map((v, q) => v + way[q] * long));
        for (let q = 0; q < 3; q++) normal.push(...out);
        index.push(at, at + 1, at + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  });
const browStuff = new Map();
export function putBrows(skull, f, color, bushy = 1) {
  if (!browStuff.has(color)) browStuff.set(color, toyMaterial({ color, roughness: 0.9, specularIntensity: 0.25, side: THREE.DoubleSide }));
  const m = mesh(browShape(f, bushy), browStuff.get(color));
  m.receiveShadow = true;
  skull.add(m);
}

export { outOf, through };
