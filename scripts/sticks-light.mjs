// Works out how light falls in the room of the Catching Sticks machine
// (public/js/render/sticks/), and keeps it as a small picture, light.webp:
// for every spot of the floor, the walls and the ceiling, how much light comes
// to it from the lamps, straight and off everything else there, with the soft
// shadows the machine throws. Light is followed about the room (path tracing),
// which takes a minute here and could not be done in a game.
// Run after changing plan.js: node scripts/sticks-light.mjs [paths per spot]
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { ARC, BASKET_AT, LAMPS, LIGHT, POST, POSTER, RING, ROOM, TABLE, WOOD } from '../public/js/render/sticks/plan.js';

const PATHS = Number(process.argv[2] ?? 384);
const BOUNCES = 6;

// How much of each colour everything gives back.
const WALL = [0.84, 0.84, 0.85];
const CARPET = [0.3, 0.245, 0.17];
const PALE = [0.5, 0.33, 0.18];
const DARK = [0.2, 0.125, 0.075];
const CEILING = [0.8, 0.8, 0.78];
const BLACK = [0.03, 0.03, 0.032];
const YELLOW = [0.75, 0.53, 0.08];
const PRINT = [0.25, 0.32, 0.6];

const cos = Math.cos(ROOM.turn);
const sin = Math.sin(ROOM.turn);
const boxes = [
  // The wooden cupboard, proud of the back wall, and the poster.
  { b: [WOOD.left, 0, ROOM.back, WOOD.right, ROOM.high, ROOM.back + WOOD.out], c: PALE },
  { b: [POSTER.x - POSTER.wide / 2, 0.04, POSTER.z - 0.02, POSTER.x + POSTER.wide / 2, POSTER.high, POSTER.z + 0.02], c: PRINT },
];
// (In the machine's own frame.)
const posts = [{ b: [-POST.wide / 2, 0, POST.front - POST.deep, POST.wide / 2, POST.high, POST.front], c: BLACK }];
const drums = [
  { x: TABLE.x, z: TABLE.z, r: TABLE.wide, y0: TABLE.high - 0.025, y1: TABLE.high, c: YELLOW },
];
const bins = [{ x: BASKET_AT.x, z: BASKET_AT.z, r: BASKET_AT.wide, y0: 0, y1: BASKET_AT.high, c: BLACK }];
const hoops = [
  { ri: RING.inner, ro: RING.outer, y0: 0, y1: RING.high, reach: Math.PI + 1, c: BLACK },
  { ri: ARC.inner, ro: ARC.outer, y0: ARC.low, y1: ARC.high, reach: ARC.reach, c: BLACK },
];

const EPS = 1e-4;
// The nearest thing a ray meets: how far, which way it faces, its colour and
// how brightly it shines.
const hit = { t: 0, x: 0, y: 0, z: 0, c: null, lum: 0 };
function box(ox, oy, oz, ix, iy, iz, b, best) {
  let t0 = -Infinity;
  let t1 = Infinity;
  let axis = 0;
  for (let k = 0; k < 3; k++) {
    const o = k === 0 ? ox : k === 1 ? oy : oz;
    const i = k === 0 ? ix : k === 1 ? iy : iz;
    let a = (b[k] - o) * i;
    let c = (b[k + 3] - o) * i;
    if (a > c) [a, c] = [c, a];
    if (a > t0) {
      t0 = a;
      axis = k;
    }
    if (c < t1) t1 = c;
  }
  if (t0 > t1 || t0 < EPS || t0 >= best) return 0;
  hit.t = t0;
  hit.x = axis === 0 ? -Math.sign(ix) : 0;
  hit.y = axis === 1 ? -Math.sign(iy) : 0;
  hit.z = axis === 2 ? -Math.sign(iz) : 0;
  return 1;
}
function drum(ox, oy, oz, dx, dy, dz, r, y0, y1, best) {
  let found = 0;
  const a = dx * dx + dz * dz;
  const b = ox * dx + oz * dz;
  const c = ox * ox + oz * oz - r * r;
  const d = b * b - a * c;
  if (d <= 0) return 0;
  const t = (-b - Math.sqrt(d)) / a;
  if (t > EPS && t < best) {
    const y = oy + dy * t;
    if (y > y0 && y < y1) {
      best = t;
      found = 1;
      Object.assign(hit, { t, x: (ox + dx * t) / r, y: 0, z: (oz + dz * t) / r });
    }
  }
  for (const [y, n] of [[y0, -1], [y1, 1]]) {
    if (dy * n >= 0) continue;
    const s = (y - oy) / dy;
    if (s <= EPS || s >= best) continue;
    const x = ox + dx * s;
    const z = oz + dz * s;
    if (x * x + z * z < r * r) {
      best = s;
      found = 1;
      Object.assign(hit, { t: s, x: 0, y: n, z: 0 });
    }
  }
  return found;
}
function hoop(ox, oy, oz, dx, dy, dz, { ri, ro, y0, y1, reach }, best) {
  let found = 0;
  const within = (x, z) => reach > Math.PI || Math.abs(Math.atan2(x, -z)) <= reach;
  const a = dx * dx + dz * dz;
  const b = ox * dx + oz * dz;
  for (const [r, n] of [[ro, 1], [ri, -1]]) {
    const d = b * b - a * (ox * ox + oz * oz - r * r);
    if (d <= 0) continue;
    const q = Math.sqrt(d);
    // (From outside onto its outer side, from inside onto its inner.)
    const t = n > 0 ? (-b - q) / a : (-b + q) / a;
    if (t <= EPS || t >= best) continue;
    const y = oy + dy * t;
    const x = ox + dx * t;
    const z = oz + dz * t;
    if (y > y0 && y < y1 && within(x, z)) {
      best = t;
      found = 1;
      Object.assign(hit, { t, x: (n * x) / r, y: 0, z: (n * z) / r });
    }
  }
  for (const [y, n] of [[y0, -1], [y1, 1]]) {
    if (dy * n >= 0) continue;
    const t = (y - oy) / dy;
    if (t <= EPS || t >= best) continue;
    const x = ox + dx * t;
    const z = oz + dz * t;
    const r = x * x + z * z;
    if (r > ri * ri && r < ro * ro && within(x, z)) {
      best = t;
      found = 1;
      Object.assign(hit, { t, x: 0, y: n, z: 0 });
    }
  }
  return found;
}
const atLamp = (x, z) => {
  for (const l of LAMPS) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) return l.lum;
  return 0;
};
// (only: whether anything at all is nearer than far.)
function trace(ox, oy, oz, dx, dy, dz, far = Infinity, only = false) {
  let best = far;
  let c = null;
  let lum = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const ix = 1 / dx;
  const iy = 1 / dy;
  const iz = 1 / dz;
  if (!only) {
    // The room itself, from inside.
    const tx = ((dx > 0 ? ROOM.right : ROOM.left) - ox) * ix;
    const ty = ((dy > 0 ? ROOM.high : 0) - oy) * iy;
    const tz = ((dz > 0 ? ROOM.front : ROOM.back) - oz) * iz;
    best = Math.min(tx, ty, tz);
    if (best === tx) {
      nx = -Math.sign(dx);
      c = dx > 0 ? DARK : WALL;
    } else if (best === ty) {
      ny = -Math.sign(dy);
      c = dy > 0 ? CEILING : CARPET;
      if (dy > 0) lum = atLamp(ox + dx * best, oz + dz * best);
    } else {
      nz = -Math.sign(dz);
      c = WALL;
    }
  }
  const take = (o) => {
    best = hit.t;
    nx = hit.x;
    ny = hit.y;
    nz = hit.z;
    c = o.c;
    lum = 0;
  };
  for (const o of boxes) if (box(ox, oy, oz, ix, iy, iz, o.b, best)) { if (only) return true; take(o); }
  for (const o of drums) if (drum(ox - o.x, oy, oz - o.z, dx, dy, dz, o.r, o.y0, o.y1, best)) { if (only) return true; take(o); }
  // The machine's, in its own frame (only where it is).
  const mx = ox * cos + oz * sin;
  const mz = -ox * sin + oz * cos;
  const ex = dx * cos + dz * sin;
  const ez = -dx * sin + dz * cos;
  let turned = false;
  const jx = 1 / ex;
  const jz = 1 / ez;
  for (const o of posts) if (box(mx, oy, mz, jx, iy, jz, o.b, best)) { if (only) return true; take(o); turned = true; }
  for (const o of bins) if (drum(mx - o.x, oy, mz - o.z, ex, dy, ez, o.r, o.y0, o.y1, best)) { if (only) return true; take(o); turned = true; }
  for (const o of hoops) if (hoop(mx, oy, mz, ex, dy, ez, o, best)) { if (only) return true; take(o); turned = true; }
  if (only) return false;
  if (turned) [nx, nz] = [nx * cos - nz * sin, nx * sin + nz * cos];
  Object.assign(hit, { t: best, x: nx, y: ny, z: nz, c, lum });
  return true;
}

let seed = 1;
// (Never quite 0: a ray that goes dead along a wall gets nowhere.)
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
};

// What comes straight from the lamps to a spot facing n: a dot on each lamp.
function direct(x, y, z, nx, ny, nz, u, v) {
  let sum = 0;
  for (const l of LAMPS) {
    const px = l.x0 + (l.x1 - l.x0) * u;
    const pz = l.z0 + (l.z1 - l.z0) * v;
    let dx = px - x;
    let dy = ROOM.high - y;
    let dz = pz - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2);
    dx /= d;
    dy /= d;
    dz /= d;
    const c = dx * nx + dy * ny + dz * nz;
    if (c <= 0 || dy <= 0) continue;
    if (trace(x, y, z, dx, dy, dz, d - 1e-3, true)) continue;
    sum += (l.lum * c * dy * (l.x1 - l.x0) * (l.z1 - l.z0)) / (Math.PI * d2);
  }
  return sum;
}

// Any way out of a surface facing n, most often straight out of it.
const way = [0, 0, 0];
function scatter(nx, ny, nz, u, v) {
  const r = Math.sqrt(u);
  const a = v * Math.PI * 2;
  const up = Math.sqrt(1 - u);
  let tx;
  let ty;
  let tz;
  if (Math.abs(ny) > 0.9) [tx, ty, tz] = [1, 0, 0];
  else [tx, ty, tz] = [0, 1, 0];
  let bx = ny * tz - nz * ty;
  let by = nz * tx - nx * tz;
  let bz = nx * ty - ny * tx;
  const l = Math.hypot(bx, by, bz);
  bx /= l;
  by /= l;
  bz /= l;
  tx = by * nz - bz * ny;
  ty = bz * nx - bx * nz;
  tz = bx * ny - by * nx;
  const c = Math.cos(a) * r;
  const s = Math.sin(a) * r;
  way[0] = tx * c + bx * s + nx * up;
  way[1] = ty * c + by * s + ny * up;
  way[2] = tz * c + bz * s + nz * up;
}

// Where a dot of a sheet is, and which way it faces.
const SIDES = {
  floor: (u, v) => [u, 0, v, 0, 1, 0],
  ceiling: (u, v) => [u, ROOM.high, v, 0, -1, 0],
  back: (u, v) => [u, v, ROOM.back, 0, 0, 1],
  wood: (u, v) => [u, v, ROOM.back + WOOD.out, 0, 0, 1],
  left: (u, v) => [ROOM.left, v, u, 1, 0, 0],
  right: (u, v) => [ROOM.right, v, u, -1, 0, 0],
};

function spot(side, u, v) {
  const [x, y, z, nx, ny, nz] = SIDES[side](u, v);
  const n = Math.round(Math.sqrt(PATHS));
  const out = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n * n; i++) {
    const a = ((i % n) + rand()) / n;
    const b = (Math.floor(i / n) + rand()) / n;
    const s = direct(x + nx * 1e-3, y + ny * 1e-3, z + nz * 1e-3, nx, ny, nz, a, b);
    out[0] += s;
    // Off everything else.
    scatter(nx, ny, nz, a, (b + 0.37) % 1);
    let [dx, dy, dz] = way;
    let px = x + nx * 1e-3;
    let py = y + ny * 1e-3;
    let pz = z + nz * 1e-3;
    const give = [1, 1, 1];
    for (let k = 0; k < BOUNCES; k++) {
      trace(px, py, pz, dx, dy, dz);
      // (A lamp's own light is counted by direct.)
      if (hit.lum) break;
      const { t, c } = hit;
      const [hx, hy, hz] = [hit.x, hit.y, hit.z];
      px += dx * t + hx * 1e-3;
      py += dy * t + hy * 1e-3;
      pz += dz * t + hz * 1e-3;
      for (let j = 0; j < 3; j++) give[j] *= c[j];
      if (Math.max(...give) < 0.02) break;
      const d = direct(px, py, pz, hx, hy, hz, rand(), rand());
      for (let j = 0; j < 3; j++) out[3 + j] += give[j] * d;
      scatter(hx, hy, hz, rand(), rand());
      [dx, dy, dz] = way;
    }
  }
  return out.map((q) => q / (n * n));
}

if (!isMainThread) {
  const { jobs } = workerData;
  for (const { side, row } of jobs) {
    const s = LIGHT[side];
    seed = row * 7919 + side.length * 104729;
    const line = new Float32Array(s.w * 6);
    for (let i = 0; i < s.w; i++) {
      const u = s.u0 + ((i + 0.5) / s.w) * (s.u1 - s.u0);
      const v = s.v0 + ((row + 0.5) / s.h) * (s.v1 - s.v0);
      line.set(spot(side, u, v), i * 6);
    }
    parentPort.postMessage({ side, row, line });
  }
} else {
  const began = Date.now();
  const jobs = Object.keys(SIDES).flatMap((side) => Array.from({ length: LIGHT[side].h }, (_, row) => ({ side, row })));
  const got = Object.fromEntries(Object.keys(SIDES).map((side) => [side, new Float32Array(LIGHT[side].w * LIGHT[side].h * 6)]));
  const n = Math.max(1, cpus().length - 2);
  await Promise.all(
    Array.from({ length: n }, (_, k) =>
      new Promise((done, fail) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, i) => i % n === k) }, argv: process.argv.slice(2) });
        w.on('message', ({ side, row, line }) => got[side].set(line, row * LIGHT[side].w * 6));
        w.on('error', fail);
        w.on('exit', done);
      }),
    ),
  );
  // What has come off other things is soft by nature: its grain is smoothed
  // out more than that of the shadows.
  const smooth = (from, w, h, channels, at, r) => {
    const k = Array.from({ length: Math.ceil(r * 2.5) + 1 }, (_, i) => Math.exp((-i * i) / (2 * r * r)));
    let a = from;
    for (const [sx, sy] of [[1, 0], [0, 1]]) {
      const b = Float32Array.from(a);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const c of channels) {
        let s = 0;
        let q = 0;
        for (let i = 1 - k.length; i < k.length; i++) {
          const [X, Y] = [x + i * sx, y + i * sy];
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          s += a[(Y * w + X) * at + c] * k[Math.abs(i)];
          q += k[Math.abs(i)];
        }
        b[(y * w + x) * at + c] = s / q;
      }
      a = b;
    }
    return a;
  };
  const { width, height } = LIGHT;
  const out = new Uint8ClampedArray(width * height * 4).fill(255);
  let most = 0;
  for (const side of Object.keys(SIDES)) {
    const s = LIGHT[side];
    let g = smooth(got[side], s.w, s.h, [0], 6, 0.7);
    g = smooth(g, s.w, s.h, [3, 4, 5], 6, side === 'floor' ? 2 : 1.6);
    const mean = [0, 0, 0];
    for (let y = -2; y < s.h + 2; y++) for (let x = -2; x < s.w + 2; x++) {
      // (A margin round each, of its own edge, for looking up between dots.)
      const i = Math.min(s.h - 1, Math.max(0, y)) * s.w + Math.min(s.w - 1, Math.max(0, x));
      const [X, Y] = [s.x + x, s.y + y];
      if (X < 0 || Y < 0 || X >= width || Y >= height) continue;
      for (let c = 0; c < 3; c++) {
        const e = g[i * 6] + g[i * 6 + 3 + c];
        most = Math.max(most, e);
        mean[c] += e / ((s.w + 4) * (s.h + 4));
        out[(Y * width + X) * 4 + c] = Math.sqrt(Math.min(1, e / LIGHT.most)) * 255 + Math.random() - 0.5;
      }
    }
    console.log(side.padEnd(8), 'on average', mean.map((v) => v.toFixed(4)).join(' '));
  }
  console.log('brightest', most.toFixed(3), 'of', LIGHT.most, `(${((Date.now() - began) / 1000).toFixed(0)} s)`);
  if (!Number.isFinite(most)) throw new Error('some of the light is not a number: light.webp is left as it was');
  const { default: sharp } = await import('sharp');
  const webp = await sharp(Buffer.from(out.buffer), { raw: { width, height, channels: 4 } }).removeAlpha().webp({ quality: 99, smartSubsample: true, effort: 6 }).toBuffer();
  writeFileSync(new URL('../public/js/render/sticks/light.webp', import.meta.url), webp);
  if (process.env.PNG) await sharp(webp).png().toFile(process.env.PNG);
  console.log(`light.webp: ${(webp.length / 1024).toFixed(0)} KB`);
}
