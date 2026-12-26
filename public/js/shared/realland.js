// The lie of the land on a Real Island (worldgen.js makes the rest of it):
// shaped the way a small island out at sea really is, rather than as hills
// of blocks. One side of it faces the wind and the waves, and is cliffs of
// dark rock with skerries and stacks standing off them; the other is
// sheltered, a sandy cove curving between two points, with dunes and a
// meadow behind it. Between them a crag rises, worn into gullies by the
// rain, with a round grassy hill or two beside it; and off its flank comes a
// stream, over a waterfall into a pool, down through the meadow, into a pond
// and out over the beach to the sea. A footpath climbs from the beach to the
// top, past the pool.
//
// It is all blocks, as every island is: what everyone walks on, digs and
// builds on. render/life/ draws it as the real thing, the ground as one
// smooth skin. Everything here is worked out as fine heights first (metres,
// one block each) and rounded to blocks last.
import * as B from './blocks.js';
import { fbm } from './noise.js';
import { hash2, Rng } from './rng.js';
import { fruitTree, placeTemplate } from './stamps.js';

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, round, sin, sqrt } = Math;
const smooth = (a, b, x) => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const turn = (a) => atan2(sin(a), cos(a));

// What the ground is at each spot (land.kind): what grows and lies there
// goes by it.
export const LAND = { sea: 0, beach: 1, shingle: 2, rock: 3, meadow: 4, wood: 5, path: 6, bed: 7, soil: 8 };

// How far each spot is from the nearest one marked (1) in `mask`, in
// blocks: two passes over the map, near enough round for a coast.
export function distances(mask, W, D) {
  const d = new Float32Array(W * D);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : 1e6;
  const q = Math.SQRT2;
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const i = x * D + z;
      let v = d[i];
      if (x > 0) {
        v = min(v, d[i - D] + 1);
        if (z > 0) v = min(v, d[i - D - 1] + q);
        if (z < D - 1) v = min(v, d[i - D + 1] + q);
      }
      if (z > 0) v = min(v, d[i - 1] + 1);
      d[i] = v;
    }
  }
  for (let x = W - 1; x >= 0; x--) {
    for (let z = D - 1; z >= 0; z--) {
      const i = x * D + z;
      let v = d[i];
      if (x < W - 1) {
        v = min(v, d[i + D] + 1);
        if (z > 0) v = min(v, d[i + D - 1] + q);
        if (z < D - 1) v = min(v, d[i + D + 1] + q);
      }
      if (z < D - 1) v = min(v, d[i + 1] + 1);
      d[i] = v;
    }
  }
  return d;
}

// Rain running down the heights `h` (blocks over the sea), one drop at a
// time: each picks up earth where it runs fast and lays it down where it
// slows, wearing gullies into the slopes and filling their feet. `worn` says
// how much of it each spot takes (none on the beach or the meadow).
export function rain(h, worn, W, D, rng, drops) {
  const at = (x, z) => {
    const i = floor(x);
    const j = floor(z);
    const u = x - i;
    const v = z - j;
    const k = i * D + j;
    const a = h[k];
    const b = h[k + D];
    const c = h[k + 1];
    const d = h[k + D + 1];
    return { k, u, v, y: (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v, gx: (b - a) * (1 - v) + (d - c) * v, gz: (c - a) * (1 - u) + (d - b) * u };
  };
  const spread = (p, amount) => {
    h[p.k] += amount * (1 - p.u) * (1 - p.v) * worn[p.k];
    h[p.k + D] += amount * p.u * (1 - p.v) * worn[p.k + D];
    h[p.k + 1] += amount * (1 - p.u) * p.v * worn[p.k + 1];
    h[p.k + D + 1] += amount * p.u * p.v * worn[p.k + D + 1];
  };
  for (let n = 0; n < drops; n++) {
    let x = rng.range(3, W - 4);
    let z = rng.range(3, D - 4);
    if (!worn[floor(x) * D + floor(z)]) continue;
    let dx = 0;
    let dz = 0;
    let speed = 1;
    let water = 1;
    let soil = 0;
    for (let step = 0; step < 42; step++) {
      const p = at(x, z);
      dx = dx * 0.12 - p.gx * 0.88;
      dz = dz * 0.12 - p.gz * 0.88;
      const len = hypot(dx, dz);
      if (len < 1e-4) break;
      dx /= len;
      dz /= len;
      x += dx;
      z += dz;
      if (x < 2 || z < 2 || x > W - 4 || z > D - 4) break;
      const dy = at(x, z).y - p.y;
      const carry = max(-dy, 0.02) * speed * water * 4;
      if (soil > carry || dy > 0) {
        const lay = dy > 0 ? min(dy, soil) : (soil - carry) * 0.3;
        soil -= lay;
        spread(p, lay);
      } else {
        const take = min((carry - soil) * 0.32, -dy);
        soil += take;
        spread(p, -take);
      }
      speed = sqrt(max(0, speed * speed - dy * 4));
      water *= 0.985;
      if (water < 0.05) break;
    }
  }
}

// The easiest way over the land from (x0, z0) to wherever `there` says, as
// [x, z] spots, going by what each step costs (`cost(from, to, diagonal)`,
// Infinity for no way): Dijkstra's, over a queue sorted into buckets.
function wayOver(W, D, x0, z0, there, cost) {
  const dist = new Float32Array(W * D).fill(Infinity);
  const from = new Int32Array(W * D).fill(-1);
  const SCALE = 4;
  const buckets = [];
  const put = (i, d) => (buckets[floor(d * SCALE)] ??= []).push(i);
  const start = x0 * D + z0;
  dist[start] = 0;
  put(start, 0);
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    if (!list) continue;
    for (let n = 0; n < list.length; n++) {
      const i = list[n];
      const d0 = dist[i];
      if (floor(d0 * SCALE) !== b) continue;
      const x = floor(i / D);
      const z = i - x * D;
      if (there(x, z)) {
        const way = [];
        for (let k = i; k >= 0; k = from[k]) way.push([floor(k / D), k % D]);
        return way.reverse();
      }
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          if (!ox && !oz) continue;
          const nx = x + ox;
          const nz = z + oz;
          if (nx < 2 || nz < 2 || nx >= W - 2 || nz >= D - 2) continue;
          const j = nx * D + nz;
          const c = cost(i, j, ox && oz);
          if (!(c < Infinity)) continue;
          const d = d0 + max(0.05, c);
          if (d < dist[j]) {
            dist[j] = d;
            from[j] = i;
            put(j, d);
          }
        }
      }
    }
    buckets[b] = null;
  }
  return null;
}

// A way of whole steps made into a line that bends (each spot the mean of
// those round it, the ends where they were).
function eased(way, passes) {
  let pts = way.map(([x, z]) => [x, z]);
  for (let n = 0; n < passes; n++) pts = pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + p[0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + p[1] * 2 + pts[i + 1][1]) / 4]));
  return pts;
}

// The whole island's land: its height at every column (`h`, in blocks over
// the sea's: the top block's y is the sea's and that, rounded), what it is there (`kind`, LAND), where water stands (`water`,
// the y of the topmost water block there, or 0 for none over the sea bed's),
// how far each column is from the sea (`shore`, under it when negative), how
// exposed it is (`wild`, 0 to 1), the crag and hills ({ x, z, height }), the
// pond, the pool under the falls, the path and the cove.
export function shapeLand({ W, D, sea, seed }) {
  const rng = new Rng(seed ^ 0x5eaf00d);
  const n = W * D;
  const big = W / 128;
  const cx = W / 2;
  const cz = D / 2;
  // Which way the wind blows from: the wild side.
  const wind = rng.next() * PI * 2;
  const wx = cos(wind);
  const wz = sin(wind);
  // The shore: headlands and bays all round, and the cove bitten out of the
  // sheltered side.
  const lobes = [2, 3, 5].map((k) => ({ k, a: rng.range(0.022, 0.05), p: rng.next() * PI * 2 }));
  const coveTurn = wind + PI + rng.range(-0.35, 0.35);
  const coveR = W * rng.range(0.15, 0.18);
  const coveAt = W * 0.385;
  const cove = { x: cx + cos(coveTurn) * coveAt, z: cz + sin(coveTurn) * coveAt, r: coveR, turn: coveTurn };
  const land = new Uint8Array(n);
  const sound = new Uint8Array(n);
  const layCoast = () => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const px = x + 0.5 - cx + fbm(seed + 101, x / 40, z / 40, 4) * 11 * sqrt(big);
        const pz = z + 0.5 - cz + fbm(seed + 107, x / 40, z / 40, 4) * 11 * sqrt(big);
        const a = atan2(pz, px);
        let reach = 0.8;
        for (const l of lobes) reach += sin(a * l.k + l.p) * l.a;
        // (Drawn in a little on the wild side: the waves wear it away.)
        reach -= 0.03 * max(0, cos(a - wind));
        let r = hypot(px, pz) / (W / 2);
        const c = hypot(x - cove.x - cos(coveTurn) * coveR * 0.55, z - cove.z - sin(coveTurn) * coveR * 0.55) / coveR;
        r += 0.55 * smooth(1.45, 0.35, c);
        // (And never out to the edge of the map.)
        const edge = min(x, z, W - 1 - x, D - 1 - z);
        r += 0.4 * smooth(19, 7, edge);
        const on = r < reach && edge >= 8;
        land[x * D + z] = on ? 1 : 0;
        sound[x * D + z] = on ? 0 : 1;
      }
    }
  };
  layCoast();
  const inland = distances(sound, W, D);
  const offshore = distances(land, W, D);
  const shore = new Float32Array(n);
  const wild = new Float32Array(n);
  const h = new Float32Array(n);
  // The crag, towards the wild side, and the round hills.
  const cragA = wind + rng.range(-0.5, 0.5);
  const crag = { x: cx + cos(cragA) * W * rng.range(0.1, 0.15), z: cz + sin(cragA) * W * rng.range(0.1, 0.15), r: W * 0.2 + 5, height: min(26, 14.5 + 4.5 * big + rng.range(0, 3)), crag: true };
  const hills = [crag];
  const wantHills = big < 1.2 ? 1 : big < 1.7 ? 3 : 5;
  const placeHills = () => {
    for (let tries = 0; tries < 300 && hills.length < 1 + wantHills; tries++) {
      const a = rng.next() * PI * 2;
      const d = rng.range(0.14, 0.42) * W;
      const c = { x: cx + cos(a) * d, z: cz + sin(a) * d, r: rng.range(15, 22) * (1 + 0.12 * big), height: rng.range(7, 12) + big, crag: false };
      const k = floor(c.x) * D + floor(c.z);
      if (!(inland[k] > c.r * 0.72) || hypot(c.x - cove.x, c.z - cove.z) < coveR + c.r * 0.55) continue;
      if (hills.some((o) => hypot(o.x - c.x, o.z - c.z) < (o.crag ? o.r * 0.78 : o.r * 0.9) + c.r * 0.7)) continue;
      hills.push(c);
    }
  };
  placeHills();
  const raise = () => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const e = land[i] ? inland[i] : -offshore[i];
        shore[i] = e;
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = hypot(dx, dz) || 1;
        const facing = (dx * wx + dz * wz) / d;
        const w = smooth(-0.28, 0.42, facing + fbm(seed + 131, x / 24, z / 24, 3) * 0.55 - 0.5 * smooth(coveR * 1.9, coveR * 1.2, hypot(x - cove.x, z - cove.z)));
        wild[i] = w;
        const rough = fbm(seed + 137, x / 7, z / 7, 3);
        const roll = fbm(seed + 139, x / 31, z / 31, 4);
        // The sheltered side: the sand shelves up out of the shallows, over
        // a dune, to the meadow.
        let lee;
        if (e < 0) lee = max(-13, -0.35 + e * 0.105 - smooth(24, 44, -e) * 5 + rough * 0.18);
        else lee = 0.12 * min(e, 11) + smooth(9, 17, e) * (1.35 + 0.5 * fbm(seed + 149, x / 9, z / 9, 2)) + smooth(14, 34, e) * 1.6 + roll * 2.1 * smooth(14, 34, e);
        // The wild side: straight up out of deep water, in ledges.
        const tall = 7.2 + 3.4 * fbm(seed + 151, x / 26, z / 26, 3) + 1.4 * big;
        let cliff;
        if (e < 0) cliff = -2.2 + max(-11, e * 0.42) + rough * 1.3;
        else {
          const f = e + rough * 1.7;
          cliff = tall * (0.36 * smooth(0, 1.6, f) + 0.3 * smooth(2.4, 3.9, f) + 0.34 * smooth(4.6, 6.6, f)) + 0.05 * min(e, 30) + roll * 1.6 * smooth(6, 20, e);
        }
        h[i] = lerp(lee, cliff, w);
      }
    }
    for (const m of hills) {
      const x0 = max(1, floor(m.x - m.r));
      const x1 = min(W - 2, ceil(m.x + m.r));
      const z0 = max(1, floor(m.z - m.r));
      const z1 = min(D - 2, ceil(m.z + m.r));
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const i = x * D + z;
          const wx1 = fbm(seed + 163, x / 17, z / 17, 3) * (m.crag ? 7 : 3);
          const wz1 = fbm(seed + 167, x / 17, z / 17, 3) * (m.crag ? 7 : 3);
          const t = 1 - hypot(x + wx1 - m.x, z + wz1 - m.z) / m.r;
          if (t <= 0) continue;
          const by = smooth(0, 7, shore[i]);
          if (m.crag) {
            const ridge = 1 - abs(fbm(seed + 173, x / 21, z / 21, 4)) * 2.1;
            h[i] += by * m.height * (0.62 * t * t * (3 - 2 * t) + 0.38 * t ** 1.35 * (0.45 + 0.75 * ridge));
          } else {
            // A round grassy cone, a dimple in its top.
            const cone = t * t * (3 - 2 * t);
            h[i] += by * (m.height * cone - 2.4 * smooth(0.74, 0.97, t));
          }
        }
      }
    }
  };
  raise();
  // The rain, on the slopes of the crag and (a little) the hills.
  const worn = new Float32Array(n);
  const wearable = () => {
    for (let i = 0; i < n; i++) worn[i] = smooth(5, 10, h[i]) * smooth(3, 8, shore[i]);
  };
  wearable();
  rain(h, worn, W, D, rng, round(26000 * big * big));

  // ---------------------------------------------------------------- the stream
  const kind = new Uint8Array(n);
  const water = new Uint8Array(n);
  const inside = (x, z) => x >= 2 && z >= 2 && x < W - 2 && z < D - 2;
  // Down the crag's flank towards the cove: the falls where it is seven or
  // so blocks up, with a wall of rock behind the pool under them.
  const fallsTurn = turn(atan2(cove.z - crag.z, cove.x - crag.x) + rng.range(-0.35, 0.35));
  const fx = cos(fallsTurn);
  const fz = sin(fallsTurn);
  let falls = null;
  for (let d = crag.r * 0.22; d < crag.r * 1.1 && !falls; d += 0.5) {
    const x = crag.x + fx * d;
    const z = crag.z + fz * d;
    if (h[floor(x) * D + floor(z)] <= 9.5) falls = { x: x + fx * 3, z: z + fz * 3, level: 6, r: 4.6 };
  }
  falls ??= { x: crag.x + fx * crag.r * 0.6, z: crag.z + fz * crag.r * 0.6, level: 6, r: 4.6 };
  const wall = 6 + rng.range(0, 1.5);
  const digFalls = () => {
    const R = 22;
    for (let x = max(2, floor(falls.x - R)); x <= min(W - 3, falls.x + R); x++) {
      for (let z = max(2, floor(falls.z - R)); z <= min(D - 3, falls.z + R); z++) {
        const i = x * D + z;
        const dx = x + 0.5 - falls.x;
        const dz = z + 0.5 - falls.z;
        // up: how far back towards the crag; side: across.
        const up = -(dx * fx + dz * fz);
        const side = -dx * fz + dz * fx;
        const rag = fbm(seed + 181, x / 5, z / 5, 2) * 1.6;
        const d = hypot(dx, dz) + rag * 0.7;
        // The bluff behind the pool, sinking into the slope either side.
        const bluff = smooth(falls.r - 1.4, falls.r + 0.6, up + rag * 0.5 + 0.045 * side * side) * smooth(15, 8, abs(side) + rag) * smooth(21, 13, up);
        if (bluff > 0) h[i] = lerp(h[i], max(h[i], falls.level + wall + rag * 0.35), bluff);
        // The bowl it stands in.
        const bowl = smooth(falls.r + 5.5, falls.r + 0.8, d) * (1 - bluff);
        if (bowl > 0) h[i] = lerp(h[i], falls.level + 0.6 + max(0, d - falls.r) * 0.16, bowl);
      }
    }
  };
  digFalls();
  // From the pool down to the sea in the cove, the easiest way, through the
  // spot for the pond.
  let pond = null;
  const findPond = () => {
    let best = -Infinity;
    for (let x = 14; x < W - 14; x += 2) {
      for (let z = 14; z < D - 14; z += 2) {
        const i = x * D + z;
        if (h[i] < 2.4 || h[i] > 6.5 || shore[i] < 19) continue;
        const toFalls = hypot(x - falls.x, z - falls.z);
        const toCove = hypot(x - cove.x, z - cove.z);
        if (toFalls < 15) continue;
        let steep = 0;
        for (let a = 0; a < 8; a++) steep = max(steep, abs(h[floor(x + cos((a * PI) / 4) * 8) * D + floor(z + sin((a * PI) / 4) * 8)] - h[i]));
        const s = -steep * 3 - abs(toFalls + toCove - hypot(falls.x - cove.x, falls.z - cove.z)) * 0.6 - abs(toFalls - 24) * 0.12 - max(0, 21 - toFalls) * 1.5;
        if (s > best) {
          best = s;
          pond = { x: x + 0.5, z: z + 0.5, r: rng.range(5.4, 7) + big, level: max(2, min(floor(h[i]), 4)) };
        }
      }
    }
  };
  findPond();
  const down = (goal) => (i, j, diagonal) => {
    const rise = h[j] - h[i];
    if (h[j] < -0.4 && !goal) return Infinity;
    // (It winds: every so often there is somewhere easier to one side.)
    const bend = fbm(seed + 191, floor(j / D) / 8, (j % D) / 8, 2);
    return (diagonal ? 1.41 : 1) * (0.35 + max(0, rise) * 7 + max(0, h[j]) * 0.16 + 9 * smooth(-0.12, 0.45, bend));
  };
  // How far (x, z) is from the middle of a pool, its rim being 1.
  const poolAt = (p, x, z) => {
    const a = atan2(z - p.z, x - p.x);
    return hypot(x - p.x, z - p.z) / (p.r * (1 + 0.16 * sin(a * 2 + p.x) + 0.1 * sin(a * 3 + p.z)));
  };
  const streams = [];
  // The way water takes from one place to the next (or to the sea), and how
  // high it stands all along: down with the ground, never uphill, a block at
  // a time with a few steps between, cut in deeper where the ground ahead
  // falls away. (out: where it has left the pool it comes from.)
  const STEPS = 4;
  const course = (from, to, low) => {
    const near = (x, z) => (to ? hypot(x - to.x, z - to.z) < to.r * 0.6 : h[x * D + z] < -0.2);
    const way = wayOver(W, D, floor(from.x), floor(from.z), near, down(!to));
    if (!way) return null;
    const pts = eased(way, 7);
    const out = max(0, pts.findIndex(([x, z]) => poolAt(from, x + 0.5, z + 0.5) > 1));
    let level = 99;
    const levels = pts.map(([x, z], k) => {
      if (k >= out) level = min(level, to && poolAt(to, x + 0.5, z + 0.5) < 1.1 ? low : max(low, floor(h[round(x) * D + round(z)] - 0.15)));
      return level;
    });
    for (let k = levels.length - 1 - STEPS; k >= out; k--) levels[k] = min(levels[k], levels[k + STEPS] + 1);
    return { pts, levels, out };
  };
  // Out of a pool standing at `level`: only ever a block under it at first.
  const leave = (way, level) => {
    way.levels = way.levels.map((l, k) => (k < way.out ? level : min(level, max(l, level - 1 - floor((k - way.out) / STEPS)))));
    streams.push(way);
  };
  const flow = () => {
    const last = course(pond ?? falls, null, 0);
    // (The pond stands no higher than where it runs out lets it.)
    if (pond && last) pond.level = max(2, min(pond.level, last.levels[last.out] + 1));
    const first = pond && course(falls, pond, pond.level);
    if (first) leave(first, falls.level);
    if (last) leave(last, (pond ?? falls).level);
  };
  flow();
  // Where water stands: how deep under the ground's own level each spot of
  // it is dug, the lowest water anywhere near (so none stands over a bank).
  const wet = new Float32Array(n).fill(99);
  const digStreams = () => {
    for (const { pts, levels } of streams) {
      pts.forEach(([x, z], k) => {
        const half = max(1.05, 1.15 + 0.45 * fbm(seed + 193, k / 9, 3, 2)) + (k < 6 ? 0.8 : 0);
        const level = levels[k];
        const r = 5;
        for (let i = max(2, floor(x - r)); i <= min(W - 3, x + r); i++) {
          for (let j = max(2, floor(z - r)); j <= min(D - 3, z + r); j++) {
            const q = i * D + j;
            const d = hypot(i - x, j - z);
            if (d <= half) {
              if (level > 0) {
                water[q] = water[q] ? min(water[q], sea + level) : sea + level;
                wet[q] = min(wet[q], level);
              }
              h[q] = min(h[q], level - 1);
              kind[q] = LAND.bed;
            } else {
              // Its banks: never lower than the water, sloping up to the land.
              const bank = level + 0.9 + (d - half) * 0.75;
              if (!water[q] && h[q] > bank) h[q] = lerp(bank, h[q], smooth(half + 1.5, r, d));
            }
          }
        }
      });
    }
  };
  digStreams();
  // The pool under the falls and the pond, and the stream up on the bluff.
  const digPool = (p, deep) => {
    for (let x = max(2, floor(p.x - p.r - 4)); x <= min(W - 3, p.x + p.r + 4); x++) {
      for (let z = max(2, floor(p.z - p.r - 4)); z <= min(D - 3, p.z + p.r + 4); z++) {
        const i = x * D + z;
        const d = poolAt(p, x + 0.5, z + 0.5);
        const r = hypot(x + 0.5 - p.x, z + 0.5 - p.z) / d;
        if (d < 1) {
          h[i] = p.level - 1 - round(deep * (1 - d * d));
          water[i] = sea + p.level;
          kind[i] = LAND.bed;
        } else if (!water[i]) {
          const out = (d - 1) * r;
          if (out < 4 && h[i] > p.level + 1) h[i] = lerp(min(h[i], p.level + 0.8 + out * 0.45), h[i], p === falls && -((x - p.x) * fx + (z - p.z) * fz) > p.r * 0.55 ? 1 : smooth(2, 4, out));
        }
      }
    }
  };
  digPool(falls, 2.2);
  if (pond) digPool(pond, 2.6);
  // (The pool reaches in to the foot of the bluff, for the falls to land in;
  // and nowhere does a stream stand two blocks over the water beside it.)
  const joinUp = () => {
    for (let up = 0; up < falls.r + 2.5; up += 0.5) {
      for (let side = -2.5; side <= 2.5; side += 0.5) {
        const i = floor(falls.x - fx * up - fz * side) * D + floor(falls.z - fz * up + fx * side);
        if (water[i] === sea + falls.level || h[i] > falls.level + 2.5) continue;
        h[i] = falls.level - 1;
        water[i] = sea + falls.level;
        kind[i] = LAND.bed;
      }
    }
    for (let moved = true; moved; ) {
      moved = false;
      for (let x = 2; x < W - 2; x++) {
        for (let z = 2; z < D - 2; z++) {
          const i = x * D + z;
          if (!water[i] || poolAt(falls, x + 0.5, z + 0.5) < 1 || (pond && poolAt(pond, x + 0.5, z + 0.5) < 1)) continue;
          for (const j of [i - D, i + D, i - 1, i + 1]) {
            const by = water[j] || (h[j] < 0 ? sea : 255);
            if (water[i] <= by + 1) continue;
            water[i] = by + 1;
            h[i] = min(h[i], by - sea);
            moved = true;
          }
        }
      }
    }
  };
  joinUp();
  // Over the bluff: a rill from a spring in the rocks to the lip.
  const lipAt = falls.level + round(wall);
  const spring = () => {
    for (let k = 0; k < 11; k += 0.5) {
      const up = falls.r - 1.2 + k;
      const sway = 1.3 * sin(k * 0.55 + seed);
      const x0 = falls.x - fx * up - fz * sway;
      const z0 = falls.z - fz * up + fx * sway;
      const half = k > 9 ? 0.6 : 1.05;
      for (let x = floor(x0 - 2.4); x <= x0 + 2.4; x++) {
        for (let z = floor(z0 - 2.4); z <= z0 + 2.4; z++) {
          if (!inside(x, z)) continue;
          const i = x * D + z;
          const d = hypot(x + 0.5 - x0, z + 0.5 - z0);
          if (h[i] < falls.level + 2.5) continue;
          if (d <= half + 0.35) {
            h[i] = lipAt - 1;
            water[i] = sea + lipAt;
            kind[i] = LAND.bed;
          } else if (!water[i]) h[i] = max(h[i], lipAt + 0.6);
        }
      }
    }
  };
  spring();

  // ---------------------------------------------------------------- the path
  // From the back of the cove's beach to the top of the crag, by the pool
  // if that is not far out of the way: where it is easy to walk, dug in
  // where a step would be too high.
  // (Starting on the beach's dry sand, clear of the stream.)
  let start = null;
  const findStart = () => {
    const ax = cove.x - cos(coveTurn) * coveR * 0.95;
    const az = cove.z - sin(coveTurn) * coveR * 0.95;
    let best = Infinity;
    for (let x = max(3, floor(ax - 26)); x <= min(W - 4, ax + 26); x++) {
      for (let z = max(3, floor(az - 26)); z <= min(D - 4, az + 26); z++) {
        const i = x * D + z;
        if (water[i] || kind[i] || h[i] < 0.9 || h[i] > 2.4) continue;
        const d = hypot(x - ax, z - az) + abs(h[i] - 1.3) * 3;
        if (d < best) ((best = d), (start = { x, z }));
      }
    }
  };
  findStart();
  let summit = { x: floor(crag.x), z: floor(crag.z), y: -1 };
  const findTop = () => {
    for (let x = floor(crag.x - 12); x <= crag.x + 12; x++) for (let z = floor(crag.z - 12); z <= crag.z + 12; z++) if (inside(x, z) && h[x * D + z] > summit.y) summit = { x, z, y: h[x * D + z] };
  };
  findTop();
  const climb = (i, j, diagonal) => {
    if (water[j]) return 26;
    if (h[j] < 0.6) return Infinity;
    const rise = abs(h[j] - h[i]);
    return (diagonal ? 1.41 : 1) * (1 + rise * rise * 5 + max(0, rise - 0.8) * 26 + 1.2 * abs(fbm(seed + 197, floor(j / D) / 8, (j % D) / 8, 2)));
  };
  const path = [];
  const tread = (from, to, r) => {
    const way = wayOver(W, D, from.x, from.z, (x, z) => hypot(x - to.x, z - to.z) < r, climb);
    if (!way) return from;
    path.push(...(path.length ? way.slice(1) : way));
    const [x, z] = way.at(-1);
    return { x, z };
  };
  if (start) {
    const here = tread(start, { x: falls.x + fx * (falls.r + 4), z: falls.z + fz * (falls.r + 4) }, 3);
    tread(here, summit, 1.5);
  }
  const layPath = () => {
    if (path.length < 8) return;
    const line = eased(path, 4);
    // Never a step of more than one, up or down, all along.
    const ys = line.map(([x, z]) => h[round(x) * D + round(z)]);
    for (let pass = 0; pass < 60; pass++) {
      let moved = false;
      for (let k = 1; k < ys.length; k++) {
        const room = 0.62 * hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
        if (ys[k] > ys[k - 1] + room) ((ys[k] -= (ys[k] - ys[k - 1] - room) * 0.5), (moved = true));
        if (ys[k - 1] > ys[k] + room) ((ys[k - 1] -= (ys[k - 1] - ys[k] - room) * 0.5), (moved = true));
      }
      if (!moved) break;
    }
    line.forEach(([x, z], k) => {
      const wide = 1.0 + 0.3 * fbm(seed + 199, k / 7, 1, 2);
      for (let i = max(2, floor(x - 4)); i <= min(W - 3, x + 4); i++) {
        for (let j = max(2, floor(z - 4)); j <= min(D - 3, z + 4); j++) {
          const q = i * D + j;
          if (water[q] || kind[q] === LAND.bed) continue;
          const d = hypot(i - x, j - z);
          if (d > 4) continue;
          h[q] = lerp(ys[k], h[q], smooth(wide + 0.1, 4, d));
          if (d < wide) kind[q] = LAND.path;
        }
      }
    });
  };
  layPath();

  // Rocks standing out of the sea off the wild side, worn off their cliffs.
  const stacks = () => {
    const want = round(rng.int(5, 8) * big);
    for (let tries = 0, k = 0; tries < 600 && k < want; tries++) {
      const x = rng.int(8, W - 9);
      const z = rng.int(8, D - 9);
      const i = x * D + z;
      if (wild[i] < 0.6 || shore[i] > -5 || shore[i] < -21) continue;
      const tall = rng.chance(0.4) ? rng.range(4, 9.5) : rng.range(0.6, 2.6);
      const r = rng.range(1.6, 2.4) + tall * 0.24;
      for (let ox = -ceil(r + 2); ox <= r + 2; ox++) {
        for (let oz = -ceil(r + 2); oz <= r + 2; oz++) {
          if (!inside(x + ox, z + oz)) continue;
          const d = hypot(ox, oz) + 0.9 * fbm(seed + 211, (x + ox) / 3, (z + oz) / 3, 2);
          const q = (x + ox) * D + z + oz;
          const y = d < r ? tall * (1 - 0.28 * (d / r) ** 2) : tall - (d - r) * 6;
          if (y > h[q]) {
            h[q] = y;
            kind[q] = LAND.rock;
          }
        }
      }
      k++;
    }
  };
  stacks();

  // Nothing stands up on its own like a chimney, one block across: the wind
  // has worn it down to the ground round it.
  const wear = () => {
    for (let pass = 0; pass < 3; pass++) {
      for (let x = 1; x < W - 1; x++) {
        for (let z = 1; z < D - 1; z++) {
          const i = x * D + z;
          if (h[i] < 0 || kind[i] === LAND.path || kind[i] === LAND.bed) continue;
          const round_ = [h[i - D], h[i + D], h[i - 1], h[i + 1]].sort((a, b) => b - a);
          if (h[i] > round_[1] + 1.4) h[i] = round_[1] + 0.9;
        }
      }
    }
  };
  wear();

  // ---------------------------------------------------------------- what it is
  // Steep ground is bare rock, and so is high ground here and there; sand
  // round the cove, shingle between it and the rocks; woods where the noise
  // says, meadow elsewhere.
  const name = () => {
    const up = (x, z) => h[min(W - 1, max(0, x)) * D + min(D - 1, max(0, z))];
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        if (kind[i] === LAND.path || kind[i] === LAND.bed || kind[i] === LAND.rock) continue;
        const y = h[i];
        const steep = max(abs(up(x + 1, z) - up(x - 1, z)), abs(up(x, z + 1) - up(x, z - 1))) / 2;
        const speckle = hash2(seed + 223, x, z) * 0.25;
        const low = y < 1.7 + 0.5 * fbm(seed + 227, x / 8, z / 8, 2) + (wild[i] < 0.4 ? 0.55 : 0);
        if (y < 0) {
          kind[i] = LAND.sea;
          continue;
        }
        if (steep > 1.18 + speckle || (y > 15 && steep + 0.5 * fbm(seed + 229, x / 6, z / 6, 3) > 0.92)) kind[i] = LAND.rock;
        else if (low && shore[i] < 26) kind[i] = wild[i] < 0.3 ? LAND.beach : wild[i] < 0.55 ? LAND.shingle : LAND.rock;
        else {
          const woods = fbm(seed + 233, x / 27, z / 27, 3) + 0.12 * smooth(3, 12, y) - 0.5 * smooth(coveR * 2.1, coveR * 1.35, hypot(x - cove.x, z - cove.z));
          kind[i] = woods > 0.06 && y < 19 && shore[i] > 9 ? LAND.wood : LAND.meadow;
        }
      }
    }
  };
  name();
  return { h, kind, water, shore, wild, hills, crag, cove, pond, falls: { ...falls, lip: lipAt, dx: fx, dz: fz }, path, summit, wind, coveTurn };
}

// ---------------------------------------------------------------- an island of it

// The land laid in blocks on an empty `world`, with everything that grows
// and stands on it: palms behind the cove, oaks and birches, pines up the
// slopes, an orchard of `fruit`, flowers, ferns, reeds, boulders, driftwood
// and shells; and what people have left there: a jetty, a lighthouse on the
// wildest point and a ring of logs round a fire on the beach. Gives the
// heights it laid, the crag as a mountain to mine, and the trees.
export function layLand(world, seed, fruit) {
  const { W, D, H, sea } = world;
  const land = shapeLand({ W, D, sea, seed });
  const rng = new Rng(seed ^ 0x7ea1);
  const heights = new Int16Array(W * D);
  const { kind, water, shore, wild } = land;
  const hi = (x, z) => (x < 0 || z < 0 || x >= W || z >= D ? 0 : heights[x * D + z]);
  const fill = () => {
    for (let i = 0; i < W * D; i++) heights[i] = max(2, min(H - 12, sea + round(land.h[i])));
    // Soft ground has no lone lumps in it, nor holes: a column higher (or
    // lower) than three of the four round it is worn down (or filled up).
    for (let pass = 0; pass < 2; pass++) {
      for (let x = 1; x < W - 1; x++) {
        for (let z = 1; z < D - 1; z++) {
          const i = x * D + z;
          if (water[i] || heights[i] <= sea || kind[i] === LAND.rock || kind[i] === LAND.path || kind[i] === LAND.bed) continue;
          const beside = [heights[i - D], heights[i + D], heights[i - 1], heights[i + 1]].sort((a, b) => b - a);
          if (heights[i] > beside[1]) heights[i] = max(sea + 1, beside[1]);
          else if (heights[i] < beside[2]) heights[i] = beside[2];
        }
      }
    }
    // No water stands beside thin air: its banks are as high as it is, two
    // blocks across, with no drop behind them. (But where it runs out into
    // the sea.)
    for (let x = 3; x < W - 3; x++) {
      for (let z = 3; z < D - 3; z++) {
        const y = water[x * D + z];
        if (!y) continue;
        for (let a = -3; a <= 3; a++) {
          for (let b = -3; b <= 3; b++) {
            const i = (x + a) * D + z + b;
            const d = hypot(a, b);
            if (d < 3.3 && !water[i] && heights[i] >= sea) heights[i] = max(heights[i], d < 2.3 ? y : y - 1);
          }
        }
      }
    }
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const i = x * D + z;
        const h = heights[i];
        const k = kind[i];
        const r = hash2(seed + 3, x, z);
        let top = B.GRASS;
        let under = B.DIRT;
        let deep = 3;
        if (k === LAND.beach) top = under = B.SAND;
        else if (k === LAND.shingle) ((top = B.PEBBLES), (under = r < 0.5 ? B.PEBBLES : B.SAND));
        else if (k === LAND.rock) top = under = B.BASALT;
        else if (k === LAND.path) top = h > sea + 13 ? B.PEBBLES : B.DIRT;
        else if (k === LAND.bed) ((top = r < 0.42 ? B.PEBBLES : B.SAND), (deep = 1));
        else if (k === LAND.sea) {
          const reef = fbm(seed + 241, x / 9, z / 9, 3);
          top = under = wild[i] > 0.62 && shore[i] > -9 ? B.BASALT : reef > 0.42 ? B.BASALT : reef > 0.33 ? B.PEBBLES : B.SAND;
        }
        world.set(x, 0, z, B.MAGIC_FLOOR);
        for (let y = 1; y <= h; y++) world.set(x, y, z, y === h ? top : y >= h - deep ? under : B.BASALT);
        for (let y = h + 1; y <= max(sea, water[i]); y++) world.set(x, y, z, B.WATER);
      }
    }
  };
  fill();

  const taken = new Uint8Array(W * D);
  const claim = (x, z, r) => {
    for (let ox = -ceil(r); ox <= r; ox++) for (let oz = -ceil(r); oz <= r; oz++) if (hypot(ox, oz) <= r && x + ox >= 0 && z + oz >= 0 && x + ox < W && z + oz < D) taken[(x + ox) * D + z + oz] = 1;
  };
  for (const [x, z] of land.path) claim(x, z, 2);
  const at = (x, z) => x * D + z;
  // Dry, open ground of its own with nothing on it.
  const free = (x, z) => x > 2 && z > 2 && x < W - 3 && z < D - 3 && !taken[at(x, z)] && !water[at(x, z)] && hi(x, z) > sea && world.get(x, hi(x, z) + 1, z) === B.AIR;
  const level = (x, z, r, most = 0) => {
    const h = hi(x, z);
    for (let ox = -r; ox <= r; ox++) for (let oz = -r; oz <= r; oz++) if (abs(hi(x + ox, z + oz) - h) > most || water[at(x + ox, z + oz)]) return false;
    return true;
  };

  // ---------------------------------------------------------------- arriving
  // At the top of the beach, by the foot of the path, looking out over the
  // cove.
  const { cove, coveTurn } = land;
  let spawn = null;
  const findSpawn = () => {
    const [sx, sz] = land.path[0] ?? [cove.x - cos(coveTurn) * cove.r, cove.z - sin(coveTurn) * cove.r];
    let best = Infinity;
    for (let x = 6; x < W - 6; x++) {
      for (let z = 6; z < D - 6; z++) {
        const i = at(x, z);
        if (kind[i] !== LAND.meadow || heights[i] > sea + 8 || !level(x, z, 1)) continue;
        const d = hypot(x - sx, z - sz) + (level(x, z, 3, 1) ? 0 : 9);
        if (d < best) ((best = d), (spawn = { x, z }));
      }
    }
  };
  findSpawn();
  spawn ??= { x: floor(W / 2), z: floor(D / 2) };
  world.spawn = { x: spawn.x + 0.5, y: hi(spawn.x, spawn.z) + 1, z: spawn.z + 0.5, yaw: atan2(spawn.x - land.crag.x, spawn.z - land.crag.z) };
  claim(spawn.x, spawn.z, 4);

  // ---------------------------------------------------------------- what people left
  const jetty = layJetty(world, land, hi, claim, rng);
  const light = layLighthouse(world, land, hi, heights, claim);
  layCamp(world, land, hi, free, level, claim, spawn, jetty);

  // ---------------------------------------------------------------- trees
  const trees = [];
  const spaced = (x, z, r) => trees.every((t) => abs(t.x - x) >= r || abs(t.z - z) >= r || hypot(t.x - x, t.z - z) >= r);
  const grow = (foot, x, z, trunk) => {
    const y = hi(x, z) + 1;
    const cells = [[x, y, z, foot]];
    for (let k = 1; k <= trunk; k++) cells.push([x, y + k, z, B.TREE_CORE]);
    for (const [a, b, c, id] of cells) world.set(a, b, c, id);
    trees.push({ x, z, cells, r: 4 });
    claim(x, z, 1);
  };
  const area = (W * D) / (128 * 128);
  // Palms, in twos and threes along the back of the beach.
  const palms = () => {
    const want = round(13 * area ** 0.6);
    for (let tries = 0, n = 0; tries < 9000 && n < want; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      if (wild[i] > 0.4 || shore[i] < 9 || shore[i] > 19 || (kind[i] !== LAND.beach && kind[i] !== LAND.meadow) || !free(x, z)) continue;
      if (hypot(x - spawn.x, z - spawn.z) < 5 || !spaced(x, z, 3)) continue;
      // (Company, but for one now and then on its own.)
      if (n > 2 && !rng.chance(0.12) && !trees.some((t) => hypot(t.x - x, t.z - z) < 8)) continue;
      grow(B.WILD_PALM, x, z, rng.int(3, 5));
      n++;
    }
  };
  palms();
  // An orchard in rows, on the most level meadow not far from where
  // everyone arrives.
  const orchard = () => {
    let best = null;
    for (let x = 10; x < W - 10; x += 2) {
      for (let z = 10; z < D - 10; z += 2) {
        if (!free(x, z)) continue;
        const d = hypot(x - spawn.x, z - spawn.z);
        if (d < 15 || d > 48 * sqrt(area)) continue;
        let rough = 0;
        let clear = true;
        for (let ox = -6; ox <= 6 && clear; ox += 2) {
          for (let oz = -6; oz <= 6 && clear; oz += 2) {
            const i = at(x + ox, z + oz);
            if (kind[i] !== LAND.meadow || taken[i] || water[i]) clear = false;
            rough += abs(hi(x + ox, z + oz) - hi(x, z));
          }
        }
        if (!clear) continue;
        const score = -rough * 0.5 - d * 0.12;
        if (!best || score > best.score) best = { x, z, score };
      }
    }
    const plant = (x, z) => {
      const cells = placeTemplate(fruitTree(rng, fruit, rng.int(3, 5)), x, hi(x, z) + 1, z, 0);
      for (const [a, b, c, id] of cells) if (world.inBounds(a, b, c) && world.get(a, b, c) === B.AIR) world.set(a, b, c, id);
      trees.push({ x, z, cells, r: 4 });
      claim(x, z, 1);
    };
    if (best) {
      for (const ox of [-5, 0, 5]) for (const oz of [-5, 0, 5]) if (free(best.x + ox, best.z + oz)) plant(best.x + ox, best.z + oz);
      return;
    }
    // With no meadow level enough for rows, here and there about it.
    for (let tries = 0, n = 0; tries < 4000 && n < 7; tries++) {
      const x = rng.int(8, W - 9);
      const z = rng.int(8, D - 9);
      const d = hypot(x - spawn.x, z - spawn.z);
      if (d < 8 || d > (tries < 2000 ? 34 : 70) || kind[at(x, z)] !== LAND.meadow || !free(x, z) || !level(x, z, 1, 1) || !spaced(x, z, 5.5)) continue;
      plant(x, z);
      n++;
    }
  };
  orchard();
  // The woods: pines on the high ground and the windy side, oaks and
  // birches lower down; and a few oaks out in the meadow on their own.
  const woods = () => {
    const want = round(118 * area);
    for (let tries = 0, n = 0; tries < 9000 * area && n < want; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      const wood = kind[i] === LAND.wood;
      if ((!wood && !(kind[i] === LAND.meadow && rng.chance(0.045))) || !free(x, z)) continue;
      if (hypot(x - spawn.x, z - spawn.z) < 9) continue;
      const y = hi(x, z) - sea;
      const piney = fbm(seed + 251, x / 23, z / 23, 2) + 0.05 * (y - 7) + 0.35 * (wild[i] - 0.4);
      if (!spaced(x, z, wood ? (piney > 0.12 ? 3.3 : 4.4) : 9)) continue;
      if (piney > 0.12) grow(B.WILD_PINE, x, z, rng.int(4, 6));
      else if (wood && rng.chance(0.42)) grow(B.WILD_BIRCH, x, z, rng.int(3, 5));
      else grow(B.WILD_OAK, x, z, rng.int(3, 4));
      n++;
    }
    // One or two that lightning or the wind has killed, by the cliffs.
    for (let tries = 0, n = 0; tries < 4000 && n < round(2 * area ** 0.7); tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      const i = at(x, z);
      if (wild[i] < 0.6 || shore[i] < 7 || shore[i] > 16 || kind[i] !== LAND.meadow || !free(x, z) || !spaced(x, z, 7)) continue;
      grow(B.WILD_SNAG, x, z, 3);
      n++;
    }
  };
  woods();

  // ---------------------------------------------------------------- small things
  const put = (x, z, id) => {
    world.set(x, hi(x, z) + 1, z, id);
    taken[at(x, z)] = 1;
  };
  const grassy = (x, z) => free(x, z) && world.get(x, hi(x, z), z) === B.GRASS;
  // Drifts of one flower at a time over the meadow.
  const flowers = () => {
    for (let k = 0; k < round(46 * area); k++) {
      const x0 = rng.int(5, W - 6);
      const z0 = rng.int(5, D - 6);
      if (kind[at(x0, z0)] !== LAND.meadow) continue;
      const flower = rng.pick([B.DAISY, B.DAISY, B.COSMOS, B.COSMOS, B.BLUEBELL, B.TULIP]);
      const n = rng.int(6, 16);
      for (let j = 0; j < n; j++) {
        const a = rng.next() * PI * 2;
        const r = rng.next() * 5;
        const x = round(x0 + cos(a) * r);
        const z = round(z0 + sin(a) * r);
        if (grassy(x, z) && hypot(x - spawn.x, z - spawn.z) > 2) put(x, z, flower);
      }
    }
  };
  flowers();
  const undergrowth = () => {
    for (let x = 3; x < W - 3; x++) {
      for (let z = 3; z < D - 3; z++) {
        const i = at(x, z);
        const r = hash2(seed + 61, x, z);
        // Reeds with their feet by still water; bushes and ferns in the
        // woods, and along their edges.
        if (!grassy(x, z)) continue;
        const h = hi(x, z);
        const by = [i - D, i + D, i - 1, i + 1].some((j) => water[j] === sea + (land.pond?.level ?? -1) && h <= water[j] + 1);
        if (by && r < 0.62) put(x, z, B.REEDS);
        else if (kind[i] === LAND.wood) {
          if (r < 0.085) put(x, z, B.FERN);
          else if (r < 0.105) put(x, z, B.BUSH);
          else if (r > 0.992) put(x, z, B.MUSHROOM);
        } else if (r < 0.03) put(x, z, B.TALL_GRASS);
        else if (r > 0.9965) put(x, z, B.BUSH);
      }
    }
  };
  undergrowth();
  // Boulders fallen from the rocks, and along the stream.
  const boulders = () => {
    for (let tries = 0, n = 0; tries < 6000 * area && n < 26 * area; tries++) {
      const x = rng.int(4, W - 5);
      const z = rng.int(4, D - 5);
      if (!free(x, z) || hypot(x - spawn.x, z - spawn.z) < 7) continue;
      const i = at(x, z);
      let rocky = kind[i] === LAND.shingle;
      for (let ox = -3; ox <= 3 && !rocky; ox++) for (let oz = -3; oz <= 3 && !rocky; oz++) rocky = kind[at(x + ox, z + oz)] === LAND.rock || (kind[at(x + ox, z + oz)] === LAND.bed && rng.chance(0.03));
      if (!rocky && !rng.chance(0.02)) continue;
      if (!level(x, z, 1, 1)) continue;
      put(x, z, B.BOULDER);
      n++;
    }
  };
  boulders();
  // Driftwood along the tide line, and shells.
  const washedUp = () => {
    for (let tries = 0, n = 0; tries < 4000 && n < round(4 * area ** 0.6); tries++) {
      const x = rng.int(4, W - 8);
      const z = rng.int(4, D - 8);
      const i = at(x, z);
      if (kind[i] !== LAND.beach || hi(x, z) > sea + 1) continue;
      const alongX = rng.chance(0.5);
      const len = rng.int(2, 4);
      let ok = true;
      for (let k = 0; k < len && ok; k++) ok = free(x + (alongX ? k : 0), z + (alongX ? 0 : k)) && hi(x + (alongX ? k : 0), z + (alongX ? 0 : k)) === hi(x, z);
      if (!ok) continue;
      for (let k = 0; k < len; k++) put(x + (alongX ? k : 0), z + (alongX ? 0 : k), B.LOGS);
      n++;
    }
    for (let tries = 0, n = 0; tries < 5000 * area && n < 16 * area; tries++) {
      const x = rng.int(1, W - 2);
      const z = rng.int(1, D - 2);
      if (kind[at(x, z)] !== LAND.beach || hi(x, z) > sea + 1 || !free(x, z)) continue;
      put(x, z, B.SHELL);
      n++;
    }
  };
  washedUp();
  return { heights, land, trees, spawn, mountains: land.hills.map((m) => ({ x: m.x, z: m.z, height: m.height })), jetty, light };
}

// A wooden jetty out over the cove, wide enough to pass on, to where a boat
// can lie; a lamp at its end. Gives where it stands, or null.
function layJetty(world, land, hi, claim, rng) {
  const { cove, coveTurn } = land;
  const { sea } = world;
  // Straight along x or z, whichever is nearer out to sea, off to one side.
  const alongX = abs(cos(coveTurn)) > abs(sin(coveTurn));
  const dx = alongX ? Math.sign(cos(coveTurn)) : 0;
  const dz = alongX ? 0 : Math.sign(sin(coveTurn));
  for (let tries = 0; tries < 60; tries++) {
    const off = rng.range(-0.75, 0.75) * cove.r;
    let x = round(cove.x + (alongX ? 0 : off) - dx * cove.r * 1.3);
    let z = round(cove.z + (alongX ? off : 0) - dz * cove.r * 1.3);
    // To the last dry sand on the way out.
    let k = 0;
    const dry = (a, b) => hi(a, b) >= sea + 1 && !land.water[a * world.D + b];
    if (!world.inBounds(x, sea, z) || !dry(x, z)) continue;
    while (k < 60 && world.inBounds(x + dx, sea, z + dz) && dry(x + dx, z + dz)) ((x += dx), (z += dz), k++);
    if (hi(x, z) > sea + 1) continue;
    const len = 15;
    const cells = [];
    let ok = true;
    for (let i = -1; i <= len && ok; i++) {
      for (let p = 0; p <= 1; p++) {
        const a = x + dx * i + (alongX ? 0 : p);
        const b = z + dz * i + (alongX ? p : 0);
        if (!world.inBounds(a, sea, b) || a < 3 || b < 3 || a > world.W - 4 || b > world.D - 4 || land.water[a * world.D + b] || (i > 2 && hi(a, b) >= sea)) ok = false;
        cells.push([a, b, i, p]);
      }
    }
    if (!ok || hi(x + dx * len, z + dz * len) > sea - 2) continue;
    for (const [a, b, i, p] of cells) {
      if (hi(a, b) > sea) continue;
      world.set(a, sea + 1, b, B.PLANKS);
      if (i % 4 === 0 || i === len) for (let y = hi(a, b) + 1; y <= sea; y++) world.set(a, y, b, B.WOOD);
      if (i === len && p === 0) {
        world.set(a, sea + 2, b, B.WOOD);
        world.set(a, sea + 3, b, B.LAMP);
      }
    }
    claim(x, z, 3);
    return { x: x + dx * len, z: z + dz * len, dx, dz, y: sea + 2 };
  }
  return null;
}

// A square lighthouse of white brick on the wildest point, red round its
// middle: a door, a stair winding up inside, a gallery to walk round and a
// lamp behind glass at the top.
function layLighthouse(world, land, hi, heights, claim) {
  const { W, D, sea } = world;
  const { shore, wild, water, kind, wind } = land;
  let best = null;
  const look = () => {
    for (let x = 10; x < W - 10; x++) {
      for (let z = 10; z < D - 10; z++) {
        const i = x * D + z;
        if (wild[i] < 0.75 || shore[i] < 7 || shore[i] > 14 || water[i] || kind[i] === LAND.path) continue;
        const h = heights[i];
        if (h < sea + 6 || h > sea + 18) continue;
        let rough = 0;
        for (let ox = -3; ox <= 3; ox += 1) for (let oz = -3; oz <= 3; oz += 1) rough += abs(hi(x + ox, z + oz) - h);
        const out = (x - W / 2) * cos(wind) + (z - D / 2) * sin(wind);
        const score = out * 0.35 - rough * 0.35 + (h - sea) * 0.2 - hypot(x - land.crag.x, z - land.crag.z) * -0.12;
        if (!best || score > best.score) best = { x, z, score, h };
      }
    }
  };
  look();
  if (!best) return null;
  const { x, z } = best;
  const y0 = best.h + 1;
  const [WHITE, RED] = [B.TOY_BRICKS[11], B.TOY_BRICKS[0]];
  const set = (ox, y, oz, id) => world.set(x + ox, y, z + oz, id);
  // Its footing: cut stone, down to the ground wherever that is lower.
  for (let ox = -4; ox <= 4; ox++) {
    for (let oz = -4; oz <= 4; oz++) {
      const edge = max(abs(ox), abs(oz)) === 4;
      const h = hi(x + ox, z + oz);
      if (edge && abs(h - best.h) > 1) continue;
      for (let y = h + 1; y <= best.h; y++) set(ox, y, oz, edge ? B.DIRT : B.STONE);
      for (let y = best.h + 1; y <= h; y++) set(ox, y, oz, B.AIR);
      set(ox, best.h, oz, edge ? B.GRASS : B.STONE);
      heights[(x + ox) * D + z + oz] = best.h;
    }
  }
  claim(x, z, 7);
  // Its door faces the middle of the island.
  const toX = W / 2 - x;
  const toZ = D / 2 - z;
  const door = abs(toX) > abs(toZ) ? [Math.sign(toX) * 2, 0] : [0, Math.sign(toZ) * 2];
  const tall = 12;
  const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  // (The stair starts just past the door, going round.)
  const first = (ring.findIndex(([a, b]) => a === Math.sign(door[0]) && b === Math.sign(door[1])) + 1) % 8;
  for (let k = 0; k < tall; k++) {
    for (let ox = -2; ox <= 2; ox++) {
      for (let oz = -2; oz <= 2; oz++) {
        const wall = max(abs(ox), abs(oz)) === 2;
        if (wall) set(ox, y0 + k, oz, k >= 5 && k <= 7 ? RED : WHITE);
        else set(ox, y0 + k, oz, ox === 0 && oz === 0 ? WHITE : B.AIR);
      }
    }
    const [sx, sz] = ring[(first + k) % 8];
    if (k < tall - 1 || k % 8 !== 0) set(sx, y0 + k, sz, B.PLANKS);
    // A window on each side in turn as it climbs.
    if (k % 3 === 2) {
      const [a, b] = [[2, 0], [0, 2], [-2, 0], [0, -2]][((k - 2) / 3) % 4];
      set(a, y0 + k, b, B.GLASS);
    }
  }
  const front = { '1,0': 0, '0,1': 1, '-1,0': 2, '0,-1': 3 }[`${Math.sign(door[0])},${Math.sign(door[1])}`];
  for (const k of [0, 1]) set(door[0], y0 + k, door[1], B.turnedTo(B.DOORS[2], front));
  // The gallery, its railing, and the lantern room.
  const g = y0 + tall;
  const [hx, hz] = ring[(first + tall - 1) % 8];
  const [bx, bz] = ring[(first + tall - 2 + 8) % 8];
  for (let ox = -3; ox <= 3; ox++) {
    for (let oz = -3; oz <= 3; oz++) {
      if (!((ox === hx && oz === hz) || (ox === bx && oz === bz))) set(ox, g, oz, B.STONE);
      else set(ox, g, oz, B.AIR);
      if (max(abs(ox), abs(oz)) === 3) set(ox, g + 1, oz, B.FENCE);
    }
  }
  set(hx, g, hz, B.PLANKS);
  set(0, g + 1, 0, B.STONE);
  set(0, g + 2, 0, B.LAMP);
  for (const [a, b] of ring) set(a, g + 3, b, RED);
  set(0, g + 3, 0, RED);
  set(0, g + 4, 0, RED);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    if (a === hx && b === hz) continue;
    set(a, g + 1, b, WHITE);
    set(a, g + 2, b, WHITE);
  }
  return { x, z, y: y0, door };
}

// Logs to sit on round a campfire, on the sand not far from where everyone
// arrives.
function layCamp(world, land, hi, free, level, claim, spawn, jetty) {
  const { W, D, sea } = world;
  let best = null;
  for (let x = 6; x < W - 6; x++) {
    for (let z = 6; z < D - 6; z++) {
      if (land.kind[x * D + z] !== LAND.beach || hi(x, z) < sea + 1 || !free(x, z) || !level(x, z, 2)) continue;
      const d = hypot(x - spawn.x, z - spawn.z);
      if (d < 6 || (jetty && hypot(x - jetty.x, z - jetty.z) < 9)) continue;
      if (!best || d < best.d) best = { x, z, d };
    }
  }
  if (!best) return;
  const { x, z } = best;
  const y = hi(x, z) + 1;
  world.set(x, y, z, B.CAMPFIRE);
  for (const k of [-1, 0]) {
    world.set(x - 2, y, z + k, B.LOGS);
    world.set(x + k + 1, y, z + 2, B.LOGS);
  }
  claim(x, z, 4);
}
