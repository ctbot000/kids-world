// The way on foot over an island's blocks, for the automatic mode (pilot.js):
// from where you stand to a spot, a step up at a time and down any drop, as
// the isle's maps are made to be walked (shared/adventure.js walker). Never
// through water or lava from dry land — the gates hold for those who go round
// by sea too — but out of it again for someone who has fallen in.
import * as B from '../shared/blocks.js';
import { walker } from '../shared/adventure.js';

const WAYS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];
// A step up costs a little more than one on the level, a stroke in the water
// more still, and a cell somebody got stuck in a lot more.
const UP = 0.6;
const SWIM = 3;
const STUCK = 12;
// No further down than this in one go, when there is another way.
const DROP = 0.25;

export class Paths {
  constructor(world) {
    this.world = world;
    const n = world.W * world.D * world.H;
    this.best = new Float32Array(n);
    this.from = new Int32Array(n);
    // Which search a cell's numbers are of, so nothing is wiped between them.
    this.mark = new Uint32Array(n);
    this.search = 0;
    this.heap = [];
    this.cost = [];
    // Cells somebody got stuck in, and until when to go round them (ms).
    this.stuck = new Map();
  }

  cell(i) {
    const { D, H } = this.world;
    const y = i % H;
    const z = ((i - y) / H) % D;
    return [(i - y - z * H) / (H * D), y, z];
  }

  // Going round the cell at p for a while: there was no getting on there.
  avoid(p, until) {
    const { D, H } = this.world;
    const [x, z] = [Math.floor(p.x), Math.floor(p.z)];
    for (let y = Math.floor(p.y) - 1; y <= Math.floor(p.y) + 1; y++) this.stuck.set((x * D + z) * H + y, until);
  }

  push(i, cost) {
    const { heap, cost: key } = this;
    let k = heap.length;
    heap.push(i);
    key.push(cost);
    while (k > 0) {
      const up = (k - 1) >> 1;
      if (key[up] <= cost) break;
      heap[k] = heap[up];
      key[k] = key[up];
      k = up;
    }
    heap[k] = i;
    key[k] = cost;
  }

  pop() {
    const { heap, cost: key } = this;
    const top = heap[0];
    const i = heap.pop();
    const c = key.pop();
    const n = heap.length;
    if (n) {
      let k = 0;
      for (;;) {
        let down = 2 * k + 1;
        if (down >= n) break;
        if (down + 1 < n && key[down + 1] < key[down]) down++;
        if (key[down] >= c) break;
        heap[k] = heap[down];
        key[k] = key[down];
        k = down;
      }
      heap[k] = i;
      key[k] = c;
    }
    return top;
  }

  // The way from `from` ({ x, y, z }, where someone stands) to the nearest to
  // get to of `goals` ({ x, y, z, near (how close will do), tall (how far up
  // or down will) }): { cells: [{ x, y, z }] (their middles, the first where
  // they are), goal (which, or -1), left (how far from it the way ends) }.
  // With no way to any, the way to as near as one can get (goal -1).
  route(from, goals, { now = 0 } = {}) {
    const { world } = this;
    const { W, D, H, blocks } = world;
    const { step, spot } = walker(world);
    for (const [i, until] of this.stuck) if (until <= now) this.stuck.delete(i);
    this.search++;
    this.heap.length = 0;
    this.cost.length = 0;
    const id = (x, y, z) => (x * D + z) * H + y;
    const wet = (i) => blocks[i] === B.WATER || blocks[i] === B.LAVA;
    const swims = (x, y, z) => x >= 0 && z >= 0 && x < W && z < D && y > 0 && y < H - 1 && wet(id(x, y, z)) && !B.SOLID[blocks[id(x, y + 1, z)]];
    let start = spot([from.x, from.y, from.z]);
    const [sx, sy, sz] = [Math.floor(from.x), Math.floor(from.y + 0.3), Math.floor(from.z)];
    if (sx < 0 || sz < 0 || sx >= W || sz >= D) return { cells: [], goal: -1, left: Infinity };
    // (In the water: up at the top of it. Or on the edge of something, over
    // nothing: the nearest cell round about to stand in.)
    if (start < 0) {
      let y = Math.max(1, Math.min(H - 2, sy));
      if (wet(id(sx, y, sz))) {
        while (y < H - 2 && wet(id(sx, y + 1, sz))) y++;
        start = id(sx, y, sz);
      } else {
        let best = Infinity;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const i = spot([from.x + dx, from.y, from.z + dz]);
            const d = Math.hypot(sx + dx + 0.5 - from.x, sz + dz + 0.5 - from.z);
            if (i >= 0 && d < best) [start, best] = [i, d];
          }
        }
      }
    }
    if (start < 0 || !goals.length) return { cells: [], goal: -1, left: Infinity };
    const far = (x, y, z) => {
      let best = Infinity;
      for (const g of goals) {
        const d = Math.hypot(x + 0.5 - g.x, z + 0.5 - g.z) - (g.near ?? 0.8);
        const up = Math.abs(y - g.y) - (g.tall ?? 1.6);
        best = Math.min(best, Math.max(0, d) + Math.max(0, up));
      }
      return best;
    };
    const { best, from: back, mark, search } = this;
    const open = (i, cost, prev) => {
      if (mark[i] === search && best[i] <= cost) return;
      mark[i] = search;
      best[i] = cost;
      back[i] = prev;
      const [x, y, z] = this.cell(i);
      this.push(i, cost + far(x, y, z));
    };
    open(start, 0, -1);
    let end = -1;
    let left = Infinity;
    while (this.heap.length) {
      const key = this.cost[0];
      const i = this.pop();
      const [x, y, z] = this.cell(i);
      const h = far(x, y, z);
      // (Come to again more cheaply since.)
      if (key > best[i] + h + 1e-3) continue;
      if (h < left - 1e-6) [end, left] = [i, h];
      if (h === 0) break;
      const here = best[i];
      const swimming = wet(i);
      for (const [dx, dz, len] of WAYS) {
        const [nx, nz] = [x + dx, z + dz];
        if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue;
        if (swimming) {
          if (dx && dz) continue;
          if (swims(nx, y, nz)) open(id(nx, y, nz), here + SWIM, i);
          else {
            const to = spot([nx, y + 1, nz]);
            if (to >= 0 && Math.abs((to % H) - y) <= 1) open(to, here + SWIM, i);
          }
          continue;
        }
        let ny;
        if (dx && dz) {
          // Across a corner only on the level, with both sides of it clear.
          if (step(x, y, z, dx, 0) !== y || step(x, y, z, 0, dz) !== y) continue;
          ny = step(x + dx, y, z, 0, dz);
          if (ny !== y) continue;
        } else {
          ny = step(x, y, z, dx, dz);
          if (ny < 0) continue;
        }
        const to = id(nx, ny, nz);
        open(to, here + len + (ny > y ? UP : (y - ny) * DROP) + (this.stuck.has(to) ? STUCK : 0), i);
      }
    }
    if (end < 0) return { cells: [], goal: -1, left };
    const cells = [];
    for (let i = end; i >= 0; i = back[i]) {
      const [x, y, z] = this.cell(i);
      cells.push({ x: x + 0.5, y, z: z + 0.5 });
    }
    cells.reverse();
    const last = cells.at(-1);
    const goal = left === 0 ? goals.findIndex((g) => Math.hypot(last.x - g.x, last.z - g.z) <= (g.near ?? 0.8) + 1e-6 && Math.abs(last.y - g.y) <= (g.tall ?? 1.6) + 1e-6) : -1;
    return { cells, goal, left };
  }

  // Whether someone can walk straight from a to b (both at a's height, on the
  // level all the way): nothing in the way and ground under them.
  straight(a, b) {
    const { world } = this;
    const { stand } = walker(world);
    const y = Math.round(a.y);
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(d / 0.3);
    // (As wide as they are: both sides of them clear too.)
    const [px, pz] = d ? [(-(b.z - a.z) / d) * 0.32, ((b.x - a.x) / d) * 0.32] : [0, 0];
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / Math.max(1, n);
      const z = a.z + ((b.z - a.z) * i) / Math.max(1, n);
      for (const k of [-1, 1]) {
        const [cx, cz] = [Math.floor(x + px * k), Math.floor(z + pz * k)];
        if (cx < 0 || cz < 0 || cx >= world.W || cz >= world.D || !stand(cx, y, cz)) return false;
      }
    }
    return true;
  }
}
