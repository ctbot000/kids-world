// The land of a Dragon Race Island (worldgen.js makes the rest of it): high
// green cliffs of dark rock columns standing out of deep water, far up north.
// A fjord runs in between two long arms of it to a harbour, with a village of
// painted cottages climbing the steps behind, a mountain at its back, and a
// waterfall coming down into the fjord. Off the cliffs stand stacks of rock
// with grass on their tops, and one worn through into an arch.
//
// All round it goes a race course for dragons (skyrace.js), a loop in the
// air: off the landing deck on one arm, down over the waves, through the
// arch, up round the back of the mountain, down the other side, through a
// cave right under the other arm, and out over the fjord.
//
// It is laid out the same way round every time ("u" across, "v" from the
// mountain out to the mouth of the fjord, from the middle), and turned and
// mirrored by its seed. It is all blocks; render/life/ draws it.
import * as B from './blocks.js';
import { fbm } from './noise.js';
import { hash2, Rng } from './rng.js';
import { distances, LAND, rain } from './realland.js';
import { layInn, villageOf } from './skyinn.js';
import { CourseLine } from './skyline.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, round, sin } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Tall enough for the mountain, and the sky over it.
export const SKY_H = 96;

// The course on an island 128 across: where it goes, and how high over the
// sea. The first is the starting gate, in front of the landing deck.
const COURSE = [
  [-19, 47, 19],
  [-34, 52, 12],
  [-50, 39, 6],
  [-54, 11, 7],
  [-51, -16, 13],
  [-40, -41, 22],
  [-14, -56, 30],
  [16, -56, 32],
  [41, -42, 25],
  [53, -17, 15],
  [54, 6, 9],
  [46, 19, 9],
  [29, 17, 10],
  [9, 16, 11],
  [-1, 24, 13],
  [-6, 35, 16],
];
// Which of them goes through the arch, and between which it is under ground.
const ARCH = 3;

// How the island is turned: from (u, v) to the world and back.
export class Lay {
  constructor(W, D, seed) {
    const rng = new Rng(seed ^ 0x3a91c7);
    this.W = W;
    this.D = D;
    this.quarter = rng.int(0, 3);
    this.side = rng.chance(0.5) ? 1 : -1;
    this.k = W / 128;
  }

  at(u, v) {
    const [a, b] = this.way(u, v);
    return [this.W / 2 + a, this.D / 2 + b];
  }

  // (Which way, only.)
  way(u, v) {
    const a = u * this.side;
    return [[a, v], [-v, a], [-a, -v], [v, -a]][this.quarter];
  }

  // Back again.
  from(x, z) {
    const a = x - this.W / 2;
    const b = z - this.D / 2;
    const [u, v] = [[a, b], [b, -a], [-a, -b], [-b, a]][this.quarter];
    return [u * this.side, v];
  }

  // The column of the cell from (u, v) to (u + 1, v + 1).
  cell(u, v) {
    const [x, z] = this.at(u + 0.5, v + 0.5);
    return [floor(x), floor(z)];
  }

  // Which way a thing faces (blocks.js front) that looks along (u, v).
  front(u, v) {
    const [a, b] = this.way(u, v);
    return abs(a) > abs(b) ? (a > 0 ? 0 : 2) : b > 0 ? 1 : 3;
  }
}

// Where the landing deck is: its middle, and how high over the sea.
// (Out at the edge of the cliffs, with only the sea in front of it.)
export const deckOf = ({ k }) => ({ u: floor(-21 * k), v: floor(33 * k) - 8, h: 19 });

// Where each of the four racing dragons waits, looking out to sea: two rows
// of two. From the island's size and seed alone, so they find their way home
// whatever anyone builds.
export function perchesOf(lay, sea) {
  const deck = deckOf(lay);
  const [dx, dz] = lay.way(0, 1);
  const yaw = atan2(dx, dz);
  return [5, 1].flatMap((v) => [-3.5, 3.5].map((u) => {
    const [x, z] = lay.at(deck.u + u, deck.v + v);
    return { x, y: sea + deck.h + 1, z, yaw };
  }));
}

// The course on an island this size: its line through the air, in the world.
export function layCourse(lay, sea) {
  const { k } = lay;
  const points = COURSE.map(([u, v, h]) => {
    const [x, z] = lay.at(u * k, v * k);
    return { x, y: sea + h * (0.85 + 0.15 * k), z };
  });
  return new CourseLine(points);
}

// ---------------------------------------------------------------- the shape

// The heights of it (over the sea, in blocks), what each spot is (LAND), and
// where its water stands.
export function shapeSky({ W, D, sea, seed }) {
  const lay = new Lay(W, D, seed);
  const { k } = lay;
  const rng = new Rng(seed ^ 0x51f3);
  const n = W * D;
  const h = new Float32Array(n);
  const kind = new Uint8Array(n);
  const water = new Uint8Array(n);
  const land = new Uint8Array(n);
  const deep = new Uint8Array(n);
  const line = layCourse(lay, sea);
  // The fjord's half width, and where it ends.
  const wide = 9.2 * (0.6 + 0.4 * k);
  const head = 9 * k;
  const blobs = [
    [0, -16, 36, 33],
    [-22, 11, 14, 23],
    [21, 11, 13.5, 21],
  ].map((b) => b.map((q) => q * k));
  const fjordAt = (u, v) => hypot(u, max(0, head + wide - v)) - wide;
  const coast = () => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const [u0, v0] = lay.from(x + 0.5, z + 0.5);
        const u = u0 + fbm(seed + 11, x / 22, z / 22, 4) * 6 * k;
        const v = v0 + fbm(seed + 13, x / 22, z / 22, 4) * 6 * k;
        let e = -1e3;
        for (const [a, b, r, s] of blobs) e = max(e, (1 - hypot((u - a) / r, (v - b) / s)) * min(r, s));
        // (The fjord's own walls are nearly straight, whatever the coast is.)
        e = min(e, fjordAt(u0 + fbm(seed + 17, x / 11, z / 11, 3) * 2, v0));
        const edge = min(x, z, W - 1 - x, D - 1 - z);
        land[i] = e > 0 && edge > 6 ? 1 : 0;
        deep[i] = land[i] ? 0 : 1;
      }
    }
  };
  coast();
  const inland = distances(deep, W, D);
  const offshore = distances(land, W, D);
  // How far each spot is from the shore (less than none, out at sea).
  const shore = new Float32Array(n);
  const measure = () => {
    for (let i = 0; i < n; i++) shore[i] = land[i] ? inland[i] : -offshore[i];
  };
  measure();

  const peak = { u: 1 * k, v: -34 * k, r: 19 * k, height: min(44, 27 + 8 * k + rng.range(-2, 2)) };
  const raise = () => {
    // The columns of the cliffs: each of a jittered net of them stands as
    // high as the ground is at its middle, give or take.
    const step = 2.5;
    const cliff = (x, z) => {
      const i = min(W - 1, max(0, floor(x))) * D + min(D - 1, max(0, floor(z)));
      const e = shore[i];
      const roll = fbm(seed + 19, x / 30, z / 30, 4);
      if (e < 0) return -4 + max(-13, e * 0.55) + fbm(seed + 23, x / 7, z / 7, 3) * 1.4;
      const [u, v] = lay.from(x, z);
      const tall = 18.5 + 2.4 * k + roll * 3.4 + 4.5 * smooth(-4 * k, -22 * k, v) + 1.5 * smooth(12 * k, 30 * k, abs(u));
      const f = e + fbm(seed + 29, x / 6, z / 6, 3) * 1.5;
      return tall * (0.5 * smooth(-0.3, 1.1, f) + 0.27 * smooth(1.9, 3.1, f) + 0.23 * smooth(4, 5.6, f)) + 0.03 * min(e, 26);
    };
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        let y = cliff(x, z);
        if (shore[i] > -1 && shore[i] < 8) {
          let best = 1e9;
          const ci = floor(x / step);
          const cj = floor(z / step);
          let at = null;
          for (let a = -1; a <= 1; a++) {
            for (let b = -1; b <= 1; b++) {
              const px = (ci + a + 0.15 + 0.7 * hash2(seed + 31, ci + a, cj + b)) * step;
              const pz = (cj + b + 0.15 + 0.7 * hash2(seed + 37, ci + a, cj + b)) * step;
              const d = hypot(px - x, pz - z);
              if (d < best) ((best = d), (at = [px, pz, hash2(seed + 41, ci + a, cj + b)]));
            }
          }
          if (land[i]) y = lerp(cliff(at[0], at[1]) + (at[2] - 0.4) * 3.2, y, smooth(5.5, 8, shore[i]));
        }
        h[i] = y;
        // The mountain at its back, ridged.
        const [u, v] = lay.from(x + 0.5, z + 0.5);
        const wx = fbm(seed + 43, x / 16, z / 16, 3) * 7;
        const wz = fbm(seed + 47, x / 16, z / 16, 3) * 7;
        const t = 1 - hypot(u + wx - peak.u, (v + wz - peak.v) * 1.12) / peak.r;
        if (t > 0) {
          const ridge = 1 - abs(fbm(seed + 53, x / 19, z / 19, 4)) * 2.2;
          h[i] += smooth(0, 5, shore[i]) * peak.height * (0.6 * t * t * (3 - 2 * t) + 0.4 * t ** 1.3 * (0.4 + 0.8 * ridge));
        }
      }
    }
  };
  raise();
  const worn = new Float32Array(n);
  const soften = () => {
    for (let i = 0; i < n; i++) worn[i] = smooth(22, 28, h[i]) * smooth(4, 9, shore[i]);
  };
  soften();
  rain(h, worn, W, D, rng, round(15000 * k * k));

  // ---------------------------------------------------------------- the village
  // Steps of level ground up from the harbour, a stair up the middle of them,
  // and a green at the top.
  const village = villageOf(k);
  // How high the ground is at (u, v) in the village (or, for the stair up the
  // middle of it, `stair`).
  const levelAt = (v, stair = false) => {
    const back = village.v0 - 4 - v;
    if (back <= 0) return village.low;
    const step = floor(back / village.deep);
    if (step >= village.steps) return village.top;
    const into = back - step * village.deep;
    return village.low + step * village.rise + (stair ? max(0, ceil(into - (village.deep - village.rise))) : 0);
  };
  village.levelAt = levelAt;
  const digVillage = () => {
    const { half, v0, vTop } = village;
    const green = 11;
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const [u, v] = lay.from(x + 0.5, z + 0.5);
        if (v > v0 + 1 || v < vTop - green - 9 || abs(u) > half + 12) continue;
        // (Out from the middle of the steps, and past the top of them.)
        const out = max(abs(u) - half + 1.5 * fbm(seed + 59, x / 6, z / 6, 2), vTop - green - v, 0);
        const y = levelAt(v);
        if (out <= 0) {
          h[i] = y;
          kind[i] = abs(u) < 2 ? LAND.path : LAND.meadow;
          shore[i] = max(shore[i], 9);
          land[i] = 1;
        } else if (h[i] > y || land[i]) h[i] = lerp(y, h[i], smooth(0, 9, out));
      }
    }
  };
  digVillage();
  // The quay in front of it.
  const quay = () => {
    for (let u = -ceil(village.half); u < village.half; u++) {
      for (let v = floor(village.v0) - 3; v <= village.v0; v++) {
        const [x, z] = lay.cell(u, v);
        if (abs(u) > wide + 4) continue;
        h[x * D + z] = village.low;
        kind[x * D + z] = LAND.path;
      }
    }
  };
  quay();

  // ---------------------------------------------------------------- the falls
  // A stream over the left arm from a tarn on it, off the edge into the fjord,
  // across from where the course comes out of its cave. (`s`: how far back
  // from the edge.)
  const falls = { v: floor(head + 4.5 + 2.5 * k), level: 0, u: 0 };
  const stream = () => {
    const y0 = (u, v) => {
      const [x, z] = lay.cell(u, v);
      return h[x * D + z];
    };
    // Where the wall of the fjord first stands up, how high it could run
    // there, and how far back to its tarn, well in from the cliffs on the far
    // side.
    const course = (v) => {
      let out = floor(wide) - 3;
      while (out < 40 * k && y0(-out - 1, v) < 13) out++;
      const level = floor(min(y0(-out - 4, v), y0(-out - 7, v), y0(-out - 10, v), 19)) - 1;
      const ringed = (q) => {
        for (let a = 0; a < 16; a++) {
          const [x, z] = lay.cell(-out - 1 - q + 7 * cos((a / 8) * PI), v + 7 * sin((a / 8) * PI));
          const i = x * D + z;
          if (!land[i] || shore[i] < 2 || h[i] < 9) return false;
        }
        return true;
      };
      let len = round(12 + 6 * k);
      while (len > 8 && !ringed(len)) len--;
      return { v, out, level, len };
    };
    // (As near as can be to where it should come down, and from high up.)
    const ways = [0, -1, 1, -2, 2, -3, -4, -5, -6].map((q) => course(falls.v + q));
    const { v, out, level, len } = ways.find((q) => q.level >= 14) ?? ways.reduce((a, b) => (b.level > a.level ? b : a));
    Object.assign(falls, { v, u: -out - 1, level });
    for (let q = -9; q <= len + 6; q++) {
      const mid = v + (q > 0 ? 1.4 * sin(q * 0.4 + seed) * smooth(0, 5, q) : 0);
      for (let w = floor(mid) - 9; w <= mid + 9; w++) {
        const [x, z] = lay.cell(-out - 1 - q, w);
        const i = x * D + z;
        const off = abs(w - mid);
        if (q < 0) {
          // Under them, deep water right up to the foot of the wall.
          if (off < 3.4 && q > -8) ((h[i] = min(h[i], -3)), (kind[i] = LAND.sea));
          continue;
        }
        const tarn = hypot(q - len, w - mid) - 4.2;
        const bed = min(off - 1.6, tarn);
        if (bed <= 0) {
          h[i] = level - (tarn < -1.5 ? 3 : 2);
          water[i] = sea + level - 1;
          kind[i] = LAND.bed;
        } else if (bed < (q < 2 ? 3 : 5)) {
          h[i] = max(level, lerp(level + max(0, bed - 1) * 0.5, h[i], smooth(1, 5, bed)));
          if (kind[i] === LAND.bed) kind[i] = 0;
        }
      }
    }
  };
  stream();

  // ---------------------------------------------------------------- the deck
  // Where the dragons land, near the end of the left arm: level ground for it,
  // out to where its timbers stand over the edge (layDeck).
  const deck = deckOf(lay);
  const levelDeck = () => {
    for (let u = deck.u - 13; u <= deck.u + 13; u++) {
      for (let w = deck.v - 10; w <= deck.v + 6; w++) {
        const [x, z] = lay.cell(u, w);
        const i = x * D + z;
        const out = max(abs(u + 0.5 - deck.u) - 7.5, deck.v - 5 - w, w - deck.v - 1, 0);
        if (water[i] || kind[i] === LAND.bed) continue;
        // (Rock under it, if the sea had come in so far.)
        if (out <= 0) ((h[i] = deck.h), (land[i] = 1), (shore[i] = max(shore[i], 3)));
        else if (land[i] && h[i] > 9) h[i] = lerp(deck.h, h[i], smooth(0, 5, out));
      }
    }
    // Nothing in the way of a dragon setting off: the cliff cut back in front
    // of it, all the way down to the sea.
    for (let u = deck.u - 12; u <= deck.u + 12; u++) {
      for (let w = deck.v + 5; w <= deck.v + 24; w++) {
        const [x, z] = lay.cell(u, w);
        const i = x * D + z;
        const side = max(0, abs(u + 0.5 - deck.u) - 8);
        h[i] = min(h[i], max(-3, deck.h - 3 - (w - deck.v - 5) * 1.6 + side * 3));
      }
    }
  };
  levelDeck();

  // ---------------------------------------------------------------- the stacks
  const stacks = [];
  const pillar = (x, z, r, tall, { long = 1, turn = 0 } = {}) => {
    const c = cos(turn);
    const s = sin(turn);
    const R = r * long + 3;
    for (let i = max(2, floor(x - R)); i <= min(W - 3, x + R); i++) {
      for (let j = max(2, floor(z - R)); j <= min(D - 3, z + R); j++) {
        const a = ((i + 0.5 - x) * c + (j + 0.5 - z) * s) / long;
        const b = -(i + 0.5 - x) * s + (j + 0.5 - z) * c;
        // (In columns, as the cliffs are.)
        const gi = floor(i / 2.4);
        const gj = floor(j / 2.4);
        const own = hash2(seed + 61, gi, gj);
        const d = hypot(a, b) + 1.3 * fbm(seed + 67, i / 4, j / 4, 2) + (own - 0.5) * 0.9;
        const q = i * D + j;
        const y = d < r ? tall - (d / r) ** 3 * tall * 0.2 - (d > r * 0.55 ? own * 5 : 0) : tall * 0.62 - (d - r) * 13;
        if (y > h[q]) {
          h[q] = y;
          kind[q] = d < r * 0.62 && r > 3 ? LAND.meadow : LAND.rock;
        }
      }
    }
    stacks.push({ x, z, r, tall });
  };
  const standStacks = () => {
    const want = round(rng.int(9, 11) * k ** 1.3);
    for (let tries = 0; tries < 2600 && stacks.length < want; tries++) {
      const x = rng.range(9, W - 9);
      const z = rng.range(9, D - 9);
      const i = floor(x) * D + floor(z);
      const r = rng.range(2.6, 5.4) * (0.9 + 0.1 * k);
      if (shore[i] > -r - 3) continue;
      const near = line.nearest(x, null, z).d;
      if (near < r + 6.5 || near > r + 21) continue;
      // (Not in the mouth of the fjord, nor in front of the deck.)
      const [u, v] = lay.from(x, z);
      if (v > 18 * k && abs(u) < 15 * k) continue;
      if (v > deck.v && v < deck.v + 40 && abs(u - deck.u) < 11 + r) continue;
      if (stacks.some((o) => hypot(o.x - x, o.z - z) < o.r + r + 5)) continue;
      pillar(x, z, r, rng.chance(0.3) ? rng.range(4, 10) : rng.range(14, 23 + 6 * min(1.5, k)));
    }
  };
  standStacks();
  // The arch: a wall of rock right across the course, which wears it through.
  const arch = line.at(line.knots[ARCH]);
  pillar(arch.x, arch.z, 3.6, arch.y - sea + 13, { long: 3.3, turn: atan2(-arch.tx, arch.tz) + PI });
  stacks.at(-1).arch = true;

  // Nothing stands up on its own, one block across.
  const wear = () => {
    for (let pass = 0; pass < 2; pass++) {
      for (let x = 1; x < W - 1; x++) {
        for (let z = 1; z < D - 1; z++) {
          const i = x * D + z;
          if (h[i] < 0 || kind[i] === LAND.path || kind[i] === LAND.bed) continue;
          const beside = [h[i - D], h[i + D], h[i - 1], h[i + 1]].sort((a, b) => b - a);
          if (h[i] > beside[1] + 1.6) h[i] = beside[1] + 1;
        }
      }
    }
  };
  wear();
  const name = () => {
    const up = (x, z) => h[min(W - 1, max(0, x)) * D + min(D - 1, max(0, z))];
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        if (kind[i] && kind[i] !== LAND.meadow) continue;
        const y = h[i];
        if (y < 0) {
          kind[i] = LAND.sea;
          continue;
        }
        const steep = max(abs(up(x + 1, z) - up(x - 1, z)), abs(up(x, z + 1) - up(x, z - 1))) / 2;
        const speckle = hash2(seed + 71, x, z) * 0.3;
        const bare = y > 33 + 6 * fbm(seed + 73, x / 9, z / 9, 3);
        if (steep > 1.35 + speckle || (bare && steep > 0.6)) kind[i] = LAND.rock;
        else if (y < 1.5) kind[i] = LAND.shingle;
        else {
          const woods = fbm(seed + 79, x / 21, z / 21, 3);
          kind[i] = woods > 0.12 && y > 10 && y < 34 && shore[i] > 8 && steep < 1.1 ? LAND.wood : LAND.meadow;
        }
      }
    }
  };
  name();
  return { lay, line, h, kind, water, shore, peak, village, falls, deck, stacks, wide, head };
}

// ---------------------------------------------------------------- an island of it

// How far round the course the air is kept clear for the dragons, and how much
// farther where it bends, and a way on from there (they swing out wide).
const CLEAR = { wide: 5.7, high: 5.2, bend: 2.6, on: 24 };

const [RED, , YELLOW, , , , , BLUE, , , , WHITE, , , , TAN] = B.TOY_BRICKS;

// The land laid in blocks on an empty `world`, with the village, the deck,
// and all that grows there. Gives the heights it laid, its trees, where the
// dragons wait (`perches`). `inn`: with the dragons' hotel and café on the
// green (skyinn.js), built last, over whatever is there.
export function laySky(world, seed, { inn = true } = {}) {
  const { W, D, H, sea } = world;
  const land = shapeSky({ W, D, sea, seed });
  const { lay, line, kind, water, shore, village, deck } = land;
  const rng = new Rng(seed ^ 0x2b7e1);
  const heights = new Int16Array(W * D);
  const at = (x, z) => x * D + z;
  const hi = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? 0 : heights[x * D + z]);
  const fill = () => {
    for (let i = 0; i < W * D; i++) heights[i] = max(2, min(H - 14, sea + round(land.h[i])));
    // Banks as high as the water they hold in.
    for (let x = 3; x < W - 3; x++) {
      for (let z = 3; z < D - 3; z++) {
        const y = water[at(x, z)];
        if (!y) continue;
        for (let a = -2; a <= 2; a++) {
          for (let b = -2; b <= 2; b++) {
            const i = at(x + a, z + b);
            if (!water[i] && heights[i] >= sea && hypot(a, b) < 2.4) heights[i] = max(heights[i], y);
          }
        }
      }
    }
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = at(x, z);
        const y1 = heights[i];
        const r = hash2(seed + 3, x, z);
        let top = B.GRASS;
        let under = B.DIRT;
        let thick = 2;
        const k = kind[i];
        if (k === LAND.rock) top = under = B.BASALT;
        else if (k === LAND.shingle) ((top = B.PEBBLES), (under = B.BASALT));
        else if (k === LAND.path) top = B.PEBBLES;
        else if (k === LAND.bed) ((top = r < 0.6 ? B.PEBBLES : B.SAND), (thick = 1));
        else if (k === LAND.sea) top = under = shore[i] > -12 ? B.BASALT : r < 0.3 ? B.PEBBLES : B.SAND;
        world.set(x, 0, z, B.MAGIC_FLOOR);
        for (let y = 1; y <= y1; y++) world.set(x, y, z, y === y1 ? top : y >= y1 - thick ? under : B.BASALT);
        for (let y = y1 + 1; y <= max(sea, water[i]); y++) world.set(x, y, z, B.WATER);
      }
    }
  };
  fill();

  // The air along the course: through whatever rock is well over it, a cave;
  // through what is not, open to the sky.
  const roofed = [];
  const carve = () => {
    const turning = Array.from({ length: ceil(line.length) }, (_, s) => {
      const [a, b] = [line.at(s - 7), line.at(s + 7)];
      return 1 - (a.tx * b.tx + a.tz * b.tz) / ((hypot(a.tx, a.tz) || 1) * (hypot(b.tx, b.tz) || 1));
    });
    const swing = (s) => {
      let most = 0;
      for (let q = 0; q <= CLEAR.on; q++) most = max(most, turning[(s - q + turning.length) % turning.length] * (1 - 0.5 * (q / CLEAR.on) ** 2));
      return min(1, most * 1.6) * CLEAR.bend;
    };
    for (let s = 0; s < line.length; s += 1) {
      const p = line.at(s);
      const [px, pz] = [floor(p.x), floor(p.z)];
      const roof = hi(px, pz) - p.y;
      const cave = roof > CLEAR.high + 2;
      if (cave) roofed.push(s);
      const room = CLEAR.wide + swing(s);
      const R = room + 1;
      for (let x = floor(p.x - R); x <= p.x + R; x++) {
        for (let z = floor(p.z - R); z <= p.z + R; z++) {
          if (x < 2 || z < 2 || x > W - 3 || z > D - 3) continue;
          const along = (x + 0.5 - p.x) * p.tx + (z + 0.5 - p.z) * p.tz;
          if (abs(along) > 1.6) continue;
          const off = hypot(x + 0.5 - p.x, z + 0.5 - p.z);
          const rag = fbm(seed + 83, x / 4, z / 4, 2) * 0.9;
          for (let y = max(sea + 1, floor(p.y - CLEAR.high - 1)); y < H; y++) {
            const dy = y + 0.5 - p.y;
            const inside = hypot(off / (room + rag), dy / (CLEAR.high + rag * 0.7)) < 1 || (!cave && dy > 0 && off < room + rag - 0.6);
            if (!inside) {
              if (dy > CLEAR.high + 2 && cave) break;
              continue;
            }
            const id = world.get(x, y, z);
            if (id !== B.AIR && id !== B.WATER) world.set(x, y, z, B.AIR);
          }
        }
      }
    }
    // The ground as it is now, seen from over it: bare rock where it was cut.
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = at(x, z);
        const y = world.top(x, z);
        if (y >= heights[i]) continue;
        heights[i] = y;
        if (y > sea) {
          kind[i] = LAND.rock;
          world.set(x, y, z, B.BASALT);
        } else kind[i] = LAND.sea;
      }
    }
  };
  carve();
  land.roofed = roofed;

  const taken = new Uint8Array(W * D);
  const claim = (x, z, r) => {
    for (let a = -ceil(r); a <= r; a++) for (let b = -ceil(r); b <= r; b++) if (hypot(a, b) <= r && x + a >= 0 && z + b >= 0 && x + a < W && z + b < D) taken[at(x + a, z + b)] = 1;
  };
  const plot = new Plot(world, lay, heights, taken);
  const perches = layDeck(plot, land);
  layVillage(plot, land, rng);
  layFootbridge(plot, land);
  const spawn = world.spawn;
  claim(floor(spawn.x), floor(spawn.z), 3);

  // ---------------------------------------------------------------- what grows
  const free = (x, z) => x > 2 && z > 2 && x < W - 3 && z < D - 3 && !taken[at(x, z)] && !water[at(x, z)] && hi(x, z) > sea && world.get(x, hi(x, z) + 1, z) === B.AIR;
  // (Nothing tall in the dragons' way, nor between you and them on the deck.)
  const clear = (x, z, tall) => {
    const [u, v] = lay.from(x + 0.5, z + 0.5);
    if (abs(u - deck.u) < 14 && v > deck.v - 17) return false;
    const p = line.nearest(x, null, z);
    return p.d > 9 || p.y > hi(x, z) + tall + 7 || p.y < hi(x, z) - 6;
  };
  const trees = [];
  const area = (W * D) / (128 * 128);
  const woods = () => {
    const want = round(84 * area);
    for (let tries = 0, n = 0; tries < 9000 * area && n < want; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      const wood = kind[i] === LAND.wood;
      if ((!wood && !(kind[i] === LAND.meadow && rng.chance(0.03))) || shore[i] < 6 || !free(x, z) || !clear(x, z, 9)) continue;
      if (trees.some((t) => hypot(t.x - x, t.z - z) < (wood ? 3.2 : 7))) continue;
      const birch = rng.chance(0.24);
      const y = hi(x, z) + 1;
      const cells = [[x, y, z, birch ? B.WILD_BIRCH : B.WILD_PINE]];
      for (let k = 1; k <= rng.int(birch ? 3 : 4, birch ? 4 : 6); k++) cells.push([x, y + k, z, B.TREE_CORE]);
      for (const [a, b, c, id] of cells) world.set(a, b, c, id);
      trees.push({ x, z, cells, r: 4 });
      claim(x, z, 1);
      n++;
    }
  };
  woods();
  const put = (x, z, id) => {
    world.set(x, hi(x, z) + 1, z, id);
    taken[at(x, z)] = 1;
  };
  const grassy = (x, z) => free(x, z) && world.get(x, hi(x, z), z) === B.GRASS;
  const flowers = () => {
    for (let k = 0; k < round(70 * area); k++) {
      const x0 = rng.int(5, W - 6);
      const z0 = rng.int(5, D - 6);
      if (kind[at(x0, z0)] !== LAND.meadow) continue;
      const flower = rng.pick([B.BLUEBELL, B.BLUEBELL, B.COSMOS, B.DAISY]);
      for (let j = rng.int(6, 16); j > 0; j--) {
        const a = rng.next() * PI * 2;
        const r = rng.next() * 4.5;
        const x = round(x0 + cos(a) * r);
        const z = round(z0 + sin(a) * r);
        if (grassy(x, z)) put(x, z, flower);
      }
    }
    for (let x = 3; x < W - 3; x++) {
      for (let z = 3; z < D - 3; z++) {
        if (!grassy(x, z)) continue;
        const r = hash2(seed + 89, x, z);
        const wood = kind[at(x, z)] === LAND.wood;
        if (r < (wood ? 0.08 : 0.012)) put(x, z, B.FERN);
        else if (r > 0.965) put(x, z, B.TALL_GRASS);
        else if (r > 0.96) put(x, z, B.BUSH);
      }
    }
  };
  flowers();
  const boulders = () => {
    for (let tries = 0, n = 0; tries < 5000 * area && n < 24 * area; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      if (!free(x, z) || (kind[i] !== LAND.rock && !rng.chance(0.06))) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => abs(hi(x + a, z + b) - hi(x, z)) > 1)) continue;
      put(x, z, B.BOULDER);
      n++;
    }
  };
  boulders();
  // A light on the tops of the tallest stacks, for the dark.
  for (const s of land.stacks) {
    const [x, z] = [floor(s.x), floor(s.z)];
    if (s.arch || s.tall < 13 || !free(x, z) || !clear(x, z, 3)) continue;
    const y = hi(x, z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (hi(x + a, z + b) >= y - 1 && (a === 0 || b === 0)) world.set(x + a, y + 1, z + b, B.STONE);
    world.set(x, y + 2, z, B.CAMPFIRE);
  }
  if (inn) {
    layInn(plot);
    world.inn = 1;
  }
  return { heights, land, trees, spawn: { x: floor(spawn.x), z: floor(spawn.z) }, perches };
}

// Building on it, going by (u, v): y over the bottom of the world.
export class Plot {
  constructor(world, lay, heights, taken) {
    Object.assign(this, { world, lay, heights, taken });
  }

  set(u, y, v, id) {
    const [x, z] = this.lay.cell(u, v);
    this.world.set(x, y, z, id);
    this.taken[x * this.world.D + z] = 1;
  }

  get(u, y, v) {
    const [x, z] = this.lay.cell(u, v);
    return this.world.get(x, y, z);
  }

  high(u, v) {
    const [x, z] = this.lay.cell(u, v);
    return x < 0 || z < 0 || x >= this.world.W || z >= this.world.D ? 0 : this.heights[x * this.world.D + z];
  }

  // What faces along (du, dv) there.
  face(u, y, v, id, du, dv) {
    this.set(u, y, v, B.turnedTo(id, this.lay.front(du, dv)));
  }

  // Ground at `y` from (u0, v0) up to (u1, v1), with nothing on it.
  level(u0, v0, u1, v1, y, id) {
    for (let u = u0; u < u1; u++) {
      for (let v = v0; v < v1; v++) {
        const h = this.high(u, v);
        for (let q = h + 1; q < y; q++) this.set(u, q, v, B.STONE);
        for (let q = y + 1; q <= max(h, y + 12); q++) this.set(u, q, v, B.AIR);
        this.set(u, y, v, id);
        const [x, z] = this.lay.cell(u, v);
        this.heights[x * this.world.D + z] = y;
      }
    }
  }
}

// The landing deck: timbers on posts, built out over the edge of the cliff,
// where the dragons wait for whoever would fly them; lanterns along its rail.
function layDeck(plot, land) {
  const { deck, lay } = land;
  const { world } = plot;
  const y = world.sea + deck.h;
  const [u0, u1, v0, v1] = [deck.u - 7, deck.u + 7, deck.v - 5, deck.v + 8];
  for (let u = u0; u < u1; u++) {
    for (let v = v0; v < v1; v++) {
      const h = plot.high(u, v);
      const post = (u === u0 || u === u1 - 1 || u === deck.u) && (v - v0) % 5 === 3;
      if (post) for (let q = h + 1; q < y; q++) plot.set(u, q, v, B.WOOD);
      for (let q = y + 1; q <= max(h, y + 10); q++) plot.set(u, q, v, B.AIR);
      plot.set(u, y, v, B.PLANKS);
      // (Beams under it, where it stands out over nothing.)
      if (h < y - 1 && (u === u0 || u === u1 - 1 || (v - v0) % 5 === 3)) plot.set(u, y - 1, v, B.WOOD);
    }
  }
  // A rail down its sides, open to the sea and to the island.
  for (const u of [u0, u1 - 1]) {
    for (let v = v0; v < v1 - 3; v++) plot.set(u, y + 1, v, B.FENCE);
    for (const v of [v0, v1 - 3]) {
      plot.set(u, y + 1, v, B.WOOD);
      plot.set(u, y + 2, v, B.WOOD);
      plot.set(u, y + 3, v, B.LAMP);
    }
  }
  // Its front posts braced, out over the drop, and a mast either side of the
  // way out, a pennant of coloured cloth at the top of each.
  for (const u of [u0, u1 - 1]) {
    const inward = u === u0 ? 1 : -1;
    for (let q = 1; q <= 3; q++) if (plot.get(u + inward * q, y - q - 1, v1 - 1) === B.AIR) plot.set(u + inward * q, y - q - 1, v1 - 1, B.WOOD);
    for (let q = 1; q <= 6; q++) plot.set(u, y + q, v1 - 1, B.WOOD);
    for (let q = 1; q <= 3; q++) for (let a = 1; a <= 4 - q; a++) plot.set(u - inward * a, y + 7 - q, v1 - 1, (q + a) % 2 ? RED : YELLOW);
  }
  // Hay for the dragons to lie on, and logs to sit on.
  for (const [u, v, q] of [[u0 + 1, v0, 1], [u0 + 2, v0, 1], [u0 + 1, v0, 2], [u0 + 1, v0 + 1, 1]]) plot.set(u, y + q, v, B.HAY);
  for (const [u, v] of [[u1 - 2, v0], [u1 - 2, v0 + 1]]) plot.set(u, y + 1, v, B.LOGS);
  const [dx, dz] = lay.way(0, 1);
  // Everyone comes in behind them, looking out over them (a camera looks
  // along the way (-sin, -cos) of its yaw).
  const [x, z] = lay.at(deck.u + 0.5, v0 + 1.5);
  world.spawn = { x, y: y + 1, z, yaw: atan2(-dx, -dz) };
  return perchesOf(lay, world.sea);
}

// Planks across the stream, on the way between the village and the deck.
function layFootbridge(plot, land) {
  const { falls, deck } = land;
  const y = plot.world.sea + falls.level;
  for (let v = falls.v - 4; v <= falls.v + 4; v++) {
    for (const u of [deck.u - 1, deck.u]) {
      if (plot.high(u, v) > y) continue;
      plot.set(u, y, v, B.PLANKS);
      for (let q = 1; q <= 3; q++) plot.set(u, y + q, v, B.AIR);
    }
  }
}

// A cottage from (u, v) up to (u + wide, v + deep), its floor at y and its
// door looking along u (`side`: 1 or -1), or along v with side 0: a stone
// footing, painted walls between dark posts, windows, a lamp by the door
// and a steep roof.
function cottage(plot, { u, v, wide, deep, y, side, paint, roof, tall = 3 }) {
  plot.level(u, v, u + wide, v + deep, y, B.PARQUET);
  const [u1, v1] = [u + wide - 1, v + deep - 1];
  for (let a = u; a <= u1; a++) {
    for (let b = v; b <= v1; b++) {
      const edge = a === u || a === u1 || b === v || b === v1;
      const corner = (a === u || a === u1) && (b === v || b === v1);
      if (edge) for (let q = 0; q <= tall; q++) plot.set(a, y + q, b, corner && q ? B.WOOD : q === 0 ? B.STONE : paint);
      plot.set(a, y + tall + 1, b, B.PLANKS);
    }
  }
  // The roof, its ridge along u: up from the eaves on either side.
  const half = ceil(deep / 2);
  for (let r = 0; r < half + 1; r++) {
    const [lo, hi] = [v - 1 + r, v1 + 1 - r];
    if (lo > hi) break;
    for (let a = u - 1; a <= u1 + 1; a++) {
      const q = y + tall + 1 + r;
      if (lo === hi) plot.set(a, q, lo, B.PLANKS);
      else {
        plot.face(a, q, lo, roof, 0, -1);
        plot.face(a, q, hi, roof, 0, 1);
      }
    }
    // Its gables.
    for (const a of [u, u1]) for (let b = lo + 1; b < hi; b++) plot.set(a, y + tall + 1 + r, b, paint);
  }
  // The door in the middle of its side, a lamp by it, windows round about.
  const mid = side ? v + floor(deep / 2) : u + floor(wide / 2);
  const wall = side > 0 ? u1 : side < 0 ? u : v1;
  const on = (k, q, id) => (side ? plot.set(wall, q, mid + k, id) : plot.set(mid + k, q, wall, id));
  for (const q of [1, 2]) side ? plot.face(wall, y + q, mid, B.DOORS[1], side, 0) : plot.face(mid, y + q, wall, B.DOORS[1], 0, 1);
  on(0, y, B.STONE);
  if ((side ? deep : wide) >= 5) for (const k of [-(side ? 1 : 2), side ? 1 : 2]) on(k, y + 2, B.GLASS);
  if (side) for (let a = u + 2; a < u1 - 1; a += 2) for (const b of [v, v1]) plot.set(a, y + 2, b, B.GLASS);
  else for (const a of [u, u1]) plot.set(a, y + 2, v + floor(deep / 2), B.GLASS);
  // Someone's home: a bed, a table, a fire.
  const inner = side ? [side > 0 ? u + 1 : u1 - 1, v + 1] : [u + 1, v + 1];
  plot.set(inner[0], y + 1, inner[1], B.LAMP);
  if (side && wide >= 5) {
    plot.face(inner[0], y + 1, v1 - 1, B.FIREPLACE, side, 0);
    plot.set(inner[0] + side * 2, y + 1, v + 1, B.TABLE);
  }
}

// A lighthouse round (u, v), its door looking down the stair: narrower as it
// goes up, a gallery round its lamp room, and a little tiled roof.
function lantern(plot, u0, v0, y) {
  const TALL = 17;
  const each = (r, f) => {
    for (let u = floor(u0 - r); u <= u0 + r + 1; u++) {
      for (let v = floor(v0 - r); v <= v0 + r + 1; v++) {
        const d = hypot(u + 0.5 - u0 - 0.5, v + 0.5 - v0 - 0.5);
        if (d <= r) f(u, v, d);
      }
    }
  };
  plot.level(floor(u0 - 4), floor(v0 - 4), floor(u0 + 6), floor(v0 + 6), y, B.PEBBLES);
  for (let q = 0; q <= TALL; q++) {
    const r = 3.7 - (q / TALL) * 1.3;
    // Bands of red and white, over a footing of stone.
    const paint = q < 2 ? B.STONE : floor((q - 2) / 3) % 2 ? RED : WHITE;
    each(r, (u, v, d) => plot.set(u, y + q, v, d > r - 1.15 ? paint : q % 6 === 0 ? B.PLANKS : B.AIR));
  }
  each(3.6, (u, v, d) => {
    plot.set(u, y + TALL + 1, v, B.STONE);
    if (d > 2.6) plot.set(u, y + TALL + 2, v, B.FENCE);
  });
  for (let q = 2; q <= 4; q++) each(2.3, (u, v, d) => plot.set(u, y + TALL + q, v, d > 1.3 ? B.GLASS : B.LAMP));
  each(2.9, (u, v) => plot.set(u, y + TALL + 5, v, RED));
  each(1.6, (u, v) => plot.set(u, y + TALL + 6, v, RED));
  // Its door, a lamp over it, and little windows up its front.
  const front = floor(v0 + 0.5 + 3.4);
  for (let v = front - 1; v <= front + 1; v++) for (const q of [1, 2]) plot.set(0, y + q, v, B.AIR);
  let out = front + 1;
  while (out > front - 2 && plot.get(1, y + 1, out) === B.AIR) out--;
  for (const q of [1, 2]) plot.face(0, y + q, out, B.DOORS[2], 0, 1);
  for (const q of [6, 11]) {
    let v = front + 1;
    while (v > v0 && plot.get(0, y + q, v) === B.AIR) v--;
    plot.set(0, y + q, v, B.GLASS);
  }
}

// The village: cottages either side of the stair, a lighthouse on the green
// over them, lanterns all the way up, and a jetty from the quay.
function layVillage(plot, land, rng) {
  const { village, wide } = land;
  const { world } = plot;
  const { sea } = world;
  const ground = (v, stair) => sea + village.levelAt(v + 0.5, stair);
  const v0 = floor(village.v0);
  const vTop = floor(village.vTop);
  // The stair, three across, a stone wall holding up each step of ground.
  for (let v = vTop - 1; v < v0 - 3; v++) {
    for (let u = -2; u < 2; u++) {
      const y = ground(v, true);
      for (let q = y + 1; q <= y + 8; q++) plot.set(u, q, v, B.AIR);
      for (let q = ground(v); q <= y; q++) plot.set(u, q, v, B.STONE);
    }
  }
  const paints = [RED, WHITE, YELLOW, BLUE, TAN, WHITE, RED, YELLOW, BLUE, WHITE];
  let n = rng.int(0, 9);
  const half = floor(village.half);
  for (let step = 0; step < village.steps; step++) {
    // (A step of ground: from its front edge back to the wall behind it.)
    const front = v0 - 4 - step * village.deep;
    const y = sea + village.low + step * village.rise;
    for (const side of [-1, 1]) {
      const far = half >= 15 ? 2 : 1;
      for (let row = 0; row < far; row++) {
        const w = 6;
        const near = 3 + row * 7;
        const u = side > 0 ? near : -near - w;
        if (near + w > half) continue;
        const roof = n % 3 === 1 ? B.ROOF_SLATE : n % 3 === 2 ? B.ROOF_TILE : B.ROOF_TURF;
        cottage(plot, { u, v: front - 7, wide: w, deep: 6, y, side: -side, paint: paints[n % paints.length], roof, tall: 3 + ((n + step) % 2) });
        n++;
      }
      // A lantern at the foot of each flight.
      const lu = side > 0 ? 2 : -3;
      plot.set(lu, y + 1, front, B.FENCE);
      plot.set(lu, y + 2, front, B.LAMP);
    }
  }
  // The Lantern Tower on the green: a lighthouse in red and white bands, its
  // lamp seen from all round the course; and a fire to sit by beside it.
  const green = sea + village.top;
  lantern(plot, -0.5, vTop - 7.5, green);
  plot.set(5, green + 1, vTop - 3, B.CAMPFIRE);
  for (const [u, v] of [[3, vTop - 3], [5, vTop - 5], [7, vTop - 3]]) plot.set(u, green + 1, v, B.LOGS);

  // The jetty, out over the fjord, and crates on the quay.
  const ju = -floor(wide * 0.45);
  for (let v = v0; v < v0 + 13; v++) {
    for (const u of [ju, ju + 1]) {
      const h = plot.high(u, v);
      if (h > sea + 1) continue;
      plot.set(u, sea + 1, v, B.PLANKS);
      if ((v - v0) % 4 === 3) for (let q = h + 1; q <= sea; q++) plot.set(u, q, v, B.WOOD);
    }
  }
  plot.set(ju, sea + 2, v0 + 12, B.WOOD);
  plot.set(ju, sea + 3, v0 + 12, B.LAMP);
  for (const [u, q] of [[5, 1], [6, 1], [5, 2]]) plot.set(u, sea + village.low + q, v0 - 2, B.HAY);
}
