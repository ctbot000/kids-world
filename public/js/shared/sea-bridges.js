// Sea bridges: a bridge over the open sea that joins two islands. The 🌊
// Sea Bridge stamp (tools.js seaBridgeEdit) lays planks from where you
// stand on the shore straight out to the island's edge, with an arch there
// (blocks.js SEA_BRIDGE), which leads to another island (bridges.js: picked
// as it is put down, kept by the island). Leading somewhere, the bridge
// goes on past the edge, out over the sea: this island's half of it, out to
// the middle. The island it leads to is out there, across the sea, the far
// end of the bridge lined up with its own sea bridge back here (placeFar),
// and its half, if it has one, meets this one in the middle (floorAt: the
// lower half climbs to the higher, a step a plank). Two halves that meet
// make one bridge, walked across: past the middle you are on the other
// island, on its half, walking on (main.js crossSea). Without a half back
// (or while the island cannot be gone to), a fence stands at the middle.
//
// Past the island's edge there are no blocks: a bridge's lane out there is
// cells of its own (beyondAt), which the world hands out for cells past its
// sides (world.js beyond), and bodies out on it are held to it (holdOn)
// instead of by the world's invisible walls (physics.js). What this page
// knows of the far island goes on each lane as it learns it (far.js): meet,
// the height its half comes in at, here; shut, a fence at the middle.
import * as B from './blocks.js';
import { isValidCode } from './codes.js';

// How far the lane goes past the island's edge to the middle of the
// bridge, where the two halves meet; and so how far apart two islands with
// a sea bridge between them are, edge to edge.
export const SPAN = 20;
export const GAP = SPAN * 2;
// How far a half climbs to meet the other, at most.
export const RISE_MAX = SPAN - 4;
// How many sea bridges one island has, at most.
export const SEA_BRIDGES_MAX = 8;
// How long a look is at most (base64 text).
export const LOOK_MAX = 16000;
// How far a sea bridge's planks reach from where they are put down, at most.
export const LAY_MAX = 128;

// Whether a block is a sea bridge's arch, any way it faces.
export const isSeaArch = (id) => B.BLOCKS[id]?.model === 'sea-bridge';

// The ways a block can face (blocks.js `front`), as [dx, dz].
export const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const dirIndex = (dx, dz) => DIRS.findIndex(([a, b]) => a === dx && b === dz);

// The lane of the sea bridge whose arch is in cell (x, y, z): { x, y, z,
// ox, oz, c } — out to sea one step (ox, oz), the arch's back being turned
// to it, and c the middle of its planks across — or null. Only an arch on
// the very edge of the island, its back to the open sea, has one, with room
// beside it for planks either side.
export function laneOf(world, x, y, z) {
  const id = world.get(x, y, z);
  if (!isSeaArch(id) || !world.inBounds(x, y, z)) return null;
  const [ox, oz] = DIRS[(B.BLOCKS[id].front + 2) % 4];
  const atEdge = ox > 0 ? x === world.W - 1 : ox < 0 ? x === 0 : oz > 0 ? z === world.D - 1 : z === 0;
  const c = ox ? z : x;
  const side = ox ? world.D : world.W;
  if (!atEdge || c < 2 || c > side - 3 || y < 2 || y > world.H - 4) return null;
  return { x, y, z, ox, oz, c };
}

// The lanes of an island's sea bridges that lead somewhere (`bridges`, its
// list: { x, y, z, to, look } each): each laneOf one, with its `to` and
// `look`.
export function lanesOf(world, bridges) {
  const out = [];
  for (const b of bridges) {
    const lane = laneOf(world, b.x, b.y, b.z);
    if (lane && b.to) out.push({ ...lane, to: b.to, look: typeof b.look === 'string' ? b.look : '' });
  }
  return out;
}

// How far past the island's edge a point (x, z) is, out along `lane`
// (less than 0: still on the island).
export const alongOf = (lane, world, x, z) => (lane.ox > 0 ? x - world.W : lane.ox < 0 ? -x : lane.oz > 0 ? z - world.D : -z);
// Where across the lane a point is, in the island's x or z.
const acrossOf = (lane, x, z) => (lane.ox ? z : x);

// A point on the middle of the lane, `along` past the island's edge: { x,
// z }, and the camera's yaw facing back to the island (yaw 0 looks toward -z).
export function laneSpot(lane, world, along) {
  const m = lane.c + 0.5;
  const x = lane.ox > 0 ? world.W + along : lane.ox < 0 ? -along : m;
  const z = lane.oz > 0 ? world.D + along : lane.oz < 0 ? -along : m;
  // (Facing in: forward is (-sin yaw, -cos yaw), the way back.)
  return { x, z, yaw: Math.atan2(lane.ox, lane.oz) };
}

// The floor of a lane's planks (the height walked at) `a` planks out past
// the edge (1 the first): its arch's floor, out to where the far island's
// half meets it higher up (lane.meet): from there a plank higher each
// plank, to be up at its height by the middle, the last three planks of
// the half (the far half's last ones lie there too). A half meeting a
// lower one keeps to its own height: that one climbs.
export function floorAt(lane, a) {
  const rise = Math.min(RISE_MAX, Math.max(0, (Number.isInteger(lane.meet) ? lane.meet : lane.y) - lane.y));
  return lane.y + Math.max(0, Math.min(rise, rise - (SPAN - 1 - a)));
}

// The block in cell (x, y, z) past the island's edge, on one of `lanes`:
// planks five wide a step under the floor (floorAt), with wooden posts
// along both sides every third plank and lanterns on every ninth, out to a
// plank past the middle; and, the lane shut, a fence across its last plank,
// two high (one would be stepped over).
// Anything else past the edge is air.
export function beyondAt(lanes, world, x, y, z) {
  for (const l of lanes) {
    const a = l.ox > 0 ? x - world.W + 1 : l.ox < 0 ? -x : l.oz > 0 ? z - world.D + 1 : -z;
    if (a < 1 || a > SPAN + 1) continue;
    const q = (l.ox ? z : x) - l.c;
    if (q < -2 || q > 2) continue;
    const side = q === -2 || q === 2;
    const f = floorAt(l, a);
    if (y === f - 1) return side && a % 3 === 0 ? B.WOOD : B.PLANKS;
    if (side && a % 3 === 0 && y === f) return B.WOOD;
    if (side && a % 9 === 0 && y === f + 1) return B.LAMP;
    if (l.shut && a === SPAN + 1 && (y === f || y === f + 1) && !side) return B.FENCE;
  }
  return B.AIR;
}

// A body at or past the island's edge, on one of `lanes`, held to it: to
// the planks between its posts, and out as far as its middle (and a little
// more). One still on the island steps out onto it only from between its
// posts. Whether it was held (the world's own invisible walls hold the rest).
// Only a player's own body goes out there (b.seaBridges): never an animal,
// a monster, a pet or anything ridden, which all keep to the island.
export function holdOn(lanes, world, b) {
  if (!b.seaBridges) return false;
  const r = b.radius ?? 0;
  for (const l of lanes) {
    const out = alongOf(l, world, b.x, b.z);
    if (out <= -r) continue;
    const q = acrossOf(l, b.x, b.z);
    const lo = l.c - 1 + r;
    const hi = l.c + 2 - r;
    if (out <= 0 ? q < lo - 1e-6 || q > hi + 1e-6 : q < l.c - 2 || q > l.c + 3) continue;
    const held = Math.min(hi, Math.max(lo, q));
    const end = SPAN + 1 - r;
    const o = Math.min(end, out);
    if (l.ox) {
      if (held !== q) (b.z = held), (b.vz = 0);
      if (o !== out) (b.x = l.ox > 0 ? world.W + o : -o), (b.vx = 0);
    } else {
      if (held !== q) (b.x = held), (b.vx = 0);
      if (o !== out) (b.z = l.oz > 0 ? world.D + o : -o), (b.vz = 0);
    }
    return true;
  }
  return false;
}

// The lane a body is out on, past the island's edge (between its posts),
// or null.
export function laneUnder(lanes, world, b) {
  for (const l of lanes) {
    const out = alongOf(l, world, b.x, b.z);
    const q = acrossOf(l, b.x, b.z);
    if (out > 0 && q >= l.c - 2 && q <= l.c + 3) return l;
  }
  return null;
}

// The world's cells past its sides and its hold on bodies there, for
// `lanes` (none: as ever, air and invisible walls).
export function setLanes(world, lanes) {
  world.lanes = lanes;
  world.beyond = lanes.length ? (x, y, z) => beyondAt(lanes, world, x, y, z) : null;
  world.hold = lanes.length ? (b) => holdOn(lanes, world, b) : null;
}

// The sea bridge among `lanes` leading to the island with code `via` (the
// one you came over from), or null.
export const laneTo = (lanes, via) => (isValidCode(via) ? (lanes.find((l) => l.to.code === via) ?? null) : null);

// ------------------------------------------------------------ looks

// What an island looks like from far off, small enough to keep with a
// bridge to it: a map of its ground and of what stands on it, a patch of
// `step` by `step` columns at a time — each patch's highest natural ground
// and highest block of anything, and what they are — and where its sea
// bridges are and where they lead (to line one up with a bridge to it).
// An island wider than 256 is mapped round `around` ({ x, z }, its sea
// bridge to where you are going) or its middle. As base64 text.
export function lookOf(world, { lanes = [], around = null } = {}) {
  const ww = Math.min(world.W, 256);
  const wd = Math.min(world.D, 256);
  const mid = around ?? { x: world.W / 2, z: world.D / 2 };
  const ox = Math.max(0, Math.min(world.W - ww, Math.round(mid.x - ww / 2)));
  const oz = Math.max(0, Math.min(world.D - wd, Math.round(mid.z - wd / 2)));
  const columns = surface(world, ox, oz, ww, wd);
  for (let step = Math.max(1, Math.ceil(Math.max(ww, wd) / 64)); step <= 64; step++) {
    const text = packLook(world, lanes, columns, { ox, oz, ww, wd, step });
    if (text.length <= LOOK_MAX) return text;
  }
  return '';
}

// Each column's natural ground and highest block (heights one over the
// block, 0 for none) and what they are.
function surface(world, ox, oz, ww, wd) {
  const n = ww * wd;
  const gh = new Uint8Array(n);
  const gid = new Uint16Array(n);
  const th = new Uint8Array(n);
  const tid = new Uint16Array(n);
  for (let x = 0; x < ww; x++) {
    for (let z = 0; z < wd; z++) {
      const i = x * wd + z;
      const top = world.top(ox + x, oz + z);
      if (top < 0) continue;
      th[i] = top + 1;
      tid[i] = world.get(ox + x, top, oz + z);
      for (let y = top; y >= 0; y--) {
        const id = world.get(ox + x, y, oz + z);
        if (B.TERRAIN[id]) {
          gh[i] = y + 1;
          gid[i] = id;
          break;
        }
      }
    }
  }
  return { gh, gid, th, tid };
}

class Bytes {
  constructor() {
    this.a = [];
  }
  byte(n) {
    this.a.push(n & 0xff);
  }
  varint(n) {
    while (n >= 0x80) {
      this.a.push((n & 0x7f) | 0x80);
      n = Math.floor(n / 128);
    }
    this.a.push(n);
  }
}

function packLook(world, lanes, cols, { ox, oz, ww, wd, step }) {
  const gw = Math.ceil(ww / step);
  const gd = Math.ceil(wd / step);
  const o = new Bytes();
  o.byte(1);
  o.varint(world.W);
  o.varint(world.D);
  o.byte(world.sea);
  o.byte(step);
  o.varint(ox);
  o.varint(oz);
  o.varint(ww);
  o.varint(wd);
  const arches = lanes.filter((l) => isValidCode(l.to?.code)).slice(0, SEA_BRIDGES_MAX);
  o.byte(arches.length);
  for (const l of arches) {
    o.varint(l.x);
    o.byte(l.y);
    o.varint(l.z);
    o.byte(dirIndex(l.ox, l.oz));
    o.varint(Number(l.to.code));
  }
  // Patch by patch, the same patch over and over as one: how many, then it.
  let run = 0;
  let last = null;
  const flush = () => {
    if (!run) return;
    o.varint(run);
    o.byte(last[0]);
    o.varint(last[1]);
    o.byte(last[2]);
    o.varint(last[3]);
  };
  for (let gx = 0; gx < gw; gx++) {
    for (let gz = 0; gz < gd; gz++) {
      const p = [0, 0, 0, 0];
      for (let x = gx * step; x < Math.min(ww, (gx + 1) * step); x++) {
        for (let z = gz * step; z < Math.min(wd, (gz + 1) * step); z++) {
          const i = x * wd + z;
          if (cols.gh[i] > p[0]) (p[0] = cols.gh[i]), (p[1] = cols.gid[i]);
          if (cols.th[i] > p[2]) (p[2] = cols.th[i]), (p[3] = cols.tid[i]);
        }
      }
      if (p[2] <= p[0]) (p[2] = p[0]), (p[3] = 0);
      if (last && p.every((v, k) => v === last[k])) run++;
      else {
        flush();
        last = p;
        run = 1;
      }
    }
  }
  flush();
  return toBase64(o.a);
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x2000) s += String.fromCharCode(...bytes.slice(i, i + 0x2000));
  return btoa(s);
}

// A look back from its text (lookOf), every part of it checked: { W, D,
// sea, step, ox, oz, ww, wd, gw, gd, arches: [{ x, y, z, out, code }], gh,
// gid, th, tid } (the patches' heights and blocks, gx * gd + gz each), or
// null.
export function readLook(text) {
  if (typeof text !== 'string' || !text || text.length > LOOK_MAX || !/^[A-Za-z0-9+/]+=*$/.test(text)) return null;
  let raw;
  try {
    raw = atob(text);
  } catch {
    return null;
  }
  let i = 0;
  const byte = () => {
    if (i >= raw.length) throw new Error('short');
    return raw.charCodeAt(i++);
  };
  const varint = () => {
    let n = 0;
    let mul = 1;
    for (let k = 0; k < 5; k++) {
      const b = byte();
      n += (b & 0x7f) * mul;
      if (b < 0x80) return n;
      mul *= 128;
    }
    throw new Error('long');
  };
  try {
    if (byte() !== 1) return null;
    const W = varint();
    const D = varint();
    const sea = byte();
    const step = byte();
    const ox = varint();
    const oz = varint();
    const ww = varint();
    const wd = varint();
    if (!(W >= 16 && D >= 16 && W <= 4096 && D <= 4096 && step >= 1 && step <= 64 && ww >= 1 && wd >= 1 && ww <= 256 && wd <= 256 && ox + ww <= W && oz + wd <= D && sea < 128)) return null;
    const arches = [];
    for (let n = byte(); n > 0; n--) {
      const a = { x: varint(), y: byte(), z: varint(), out: byte(), code: String(varint()).padStart(6, '0') };
      if (a.x < W && a.z < D && a.out < 4 && isValidCode(a.code)) arches.push(a);
    }
    const gw = Math.ceil(ww / step);
    const gd = Math.ceil(wd / step);
    const n = gw * gd;
    const gh = new Uint8Array(n);
    const gid = new Uint16Array(n);
    const th = new Uint8Array(n);
    const tid = new Uint16Array(n);
    let k = 0;
    while (k < n) {
      const run = varint();
      const p = [byte(), varint(), byte(), varint()];
      if (run < 1 || k + run > n || !B.isKnown(p[1]) || !B.isKnown(p[3])) return null;
      gh.fill(p[0], k, k + run);
      gid.fill(p[1], k, k + run);
      th.fill(Math.max(p[0], p[2]), k, k + run);
      tid.fill(p[3], k, k + run);
      k += run;
    }
    return { W, D, sea, step, ox, oz, ww, wd, gw, gd, arches, gh, gid, th, tid };
  } catch {
    return null;
  }
}

// Turning (dx, dz) a quarter turn k times, the way DIRS go round.
export const turnBy = (dx, dz, k) => turn(dx, dz, k);
const turn = (dx, dz, k) => {
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) [dx, dz] = [-dz, dx];
  return [dx, dz];
};

// Where the island at the far end of `lane` is, from `home` (the island the
// lane is on, its world; `here`, its code): its own world `far`, turned a
// quarter turn `k` times and moved so that its sea bridge back here (among
// `farLanes`, its lanes: `back`) runs back along this one, its arch GAP + 1
// on from this one's, and its sea on this one's (`dy` higher). With no sea
// bridge back, as if it had one in the middle of its side facing this way,
// at this one's height. Returns { k, dy, back, arch, toHome, fromHome,
// yawToHome, yawFromHome, position, rotation }: toHome(x, y, z) a point of
// the far island's (its cells' corners at whole numbers) where it is here,
// as { x, y, z }, and fromHome back; a camera's (or a body's) yaw the same;
// and position ({ x, y, z }) and rotation (about y) putting a drawing of
// its cells where they go.
export function placeFar(lane, home, far, farLanes = [], here = '') {
  const back = farLanes.find((l) => l.to?.code === here) ?? null;
  const dy = home.sea - far.sea;
  const outIndex = dirIndex(lane.ox, lane.oz);
  let arch;
  if (back) arch = { x: back.x, y: back.y, z: back.z, out: dirIndex(back.ox, back.oz) };
  else {
    const out = (outIndex + 2) % 4;
    const [fx, fz] = DIRS[out];
    arch = { x: fx > 0 ? far.W - 1 : fx < 0 ? 0 : Math.floor(far.W / 2), y: lane.y - dy, z: fz > 0 ? far.D - 1 : fz < 0 ? 0 : Math.floor(far.D / 2), out };
  }
  const k = (((outIndex + 2 - arch.out) % 4) + 4) % 4;
  // Its arch's middle, here: one past the far end of the bridge.
  const ax = lane.x + lane.ox * (GAP + 1) + 0.5;
  const az = lane.z + lane.oz * (GAP + 1) + 0.5;
  const toHome = (x, y, z) => {
    const [rx, rz] = turn(x - arch.x - 0.5, z - arch.z - 0.5, k);
    return { x: ax + rx, y: y + dy, z: az + rz };
  };
  const fromHome = (x, y, z) => {
    const [rx, rz] = turn(x - ax, z - az, -k);
    return { x: arch.x + 0.5 + rx, y: y - dy, z: arch.z + 0.5 + rz };
  };
  const quarter = Math.PI / 2;
  const [px, pz] = turn(arch.x + 0.5, arch.z + 0.5, k);
  return {
    k,
    dy,
    back,
    arch,
    toHome,
    fromHome,
    // (A yaw looks along (-sin yaw, -cos yaw): turned once, a quarter less.)
    yawToHome: (yaw) => yaw - k * quarter,
    yawFromHome: (yaw) => yaw + k * quarter,
    position: { x: ax - px, y: dy, z: az - pz },
    rotation: -k * quarter,
  };
}

// Blocks to draw an island's look with (readLook) out past the end of
// `lane`, as seen from `home` (the island the lane is on, its world): turned
// so its own sea bridge back to `home` (homeCode) faces back along the lane
// and lines up with its end, its sea level on this one's. With no sea bridge
// back, it faces the lane square on, the lane coming in at its middle.
// Returns { cells, fill, x0, y0, z0, W, H, D, arrive } — cells a function
// (x, y, z) over a box W by H by D with its corner at (x0, y0, z0) in
// `home`'s cells, and fill(world) putting them all in a world that size at
// once — and arrive, the floor height its far end comes in at, and back,
// whether it has a sea bridge back there (its half of this one).
export function farIsland(look, lane, home, homeCode = '') {
  const outIndex = dirIndex(lane.ox, lane.oz);
  const back = look.arches.find((a) => a.code === homeCode && a.x >= look.ox && a.x < look.ox + look.ww && a.z >= look.oz && a.z < look.oz + look.wd);
  const dy = home.sea - look.sea;
  // The arch it lines up with: its sea bridge back, or the middle of its
  // side facing this way, as if it had one there.
  let arch;
  if (back) arch = back;
  else {
    const out = (outIndex + 2) % 4;
    const [fx, fz] = DIRS[out];
    const x = fx > 0 ? look.ox + look.ww - 1 : fx < 0 ? look.ox : look.ox + Math.floor(look.ww / 2);
    const z = fz > 0 ? look.oz + look.wd - 1 : fz < 0 ? look.oz : look.oz + Math.floor(look.wd / 2);
    arch = { x, z, y: lane.y - dy, out };
  }
  const k = (((outIndex + 2 - arch.out) % 4) + 4) % 4;
  // Where its arch is in this island's cells: one past the end of the lane.
  const ax = lane.x + lane.ox * (GAP + 1);
  const az = lane.z + lane.oz * (GAP + 1);
  const place = (x, z) => {
    const [rx, rz] = turn(x - arch.x, z - arch.z, k);
    return [ax + rx, az + rz];
  };
  // The box its window turns into.
  const corners = [place(look.ox, look.oz), place(look.ox + look.ww - 1, look.oz), place(look.ox, look.oz + look.wd - 1), place(look.ox + look.ww - 1, look.oz + look.wd - 1)];
  const x0 = Math.min(...corners.map((c) => c[0]));
  const z0 = Math.min(...corners.map((c) => c[1]));
  const W = Math.max(...corners.map((c) => c[0])) - x0 + 1;
  const D = Math.max(...corners.map((c) => c[1])) - z0 + 1;
  let top = 0;
  for (let i = 0; i < look.th.length; i++) top = Math.max(top, look.th[i]);
  const y0 = Math.max(0, home.sea - 6);
  const H = Math.max(8, Math.min(160, top + dy - y0 + 2));
  // Back from a cell of the box to the patch of the look it shows.
  const [ix, iz] = turn(1, 0, -k);
  const [jx, jz] = turn(0, 1, -k);
  const patch = (x, z) => {
    const rx = x + x0 - ax;
    const rz = z + z0 - az;
    const lx = arch.x + rx * ix + rz * jx - look.ox;
    const lz = arch.z + rx * iz + rz * jz - look.oz;
    if (lx < 0 || lz < 0 || lx >= look.ww || lz >= look.wd) return -1;
    return Math.floor(lx / look.step) * look.gd + Math.floor(lz / look.step);
  };
  const lumps = (id) => B.KIND[id] === B.K_SOLID || B.KIND[id] === B.K_GLASS;
  // A patch's column, in the box's heights: its ground from `from` up to
  // `ground` (its top block `gid`, `under` below), then what stands on it
  // from there up to `top` (`tid`).
  const column = (p) => {
    const g = look.gh[p];
    const gid = look.gid[p];
    const tid = lumps(look.tid[p]) ? look.tid[p] : 0;
    // Ground down in the sea is out of sight: nothing to draw of it.
    const ground = g + dy < home.sea - 3 ? 0 : g + dy - y0;
    // What stands on it; out in the sea (a pier, a bridge's planks), only
    // its top.
    const top = tid ? look.th[p] + dy - y0 : 0;
    const from = tid && g + dy < home.sea + 1 ? top - 1 : ground;
    return { ground, gid, under: B.block(gid).under || gid, from, top, tid };
  };
  const cells = (x, y, z) => {
    const p = patch(x, z);
    if (p < 0) return B.AIR;
    const c = column(p);
    if (y < c.ground) return y === c.ground - 1 ? c.gid : c.under;
    if (y >= c.from && y < c.top) return c.tid;
    return B.AIR;
  };
  const fill = (world) => {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const p = patch(x, z);
        if (p < 0) continue;
        const c = column(p);
        const base = (x * world.D + z) * world.H;
        for (let y = 0; y < Math.min(c.ground, H); y++) world.blocks[base + y] = y === c.ground - 1 ? c.gid : c.under;
        for (let y = Math.max(0, c.from); y < Math.min(c.top, H); y++) world.blocks[base + y] = c.tid;
      }
    }
  };
  return { cells, fill, x0, y0, z0, W, H, D, arrive: arch.y + dy, back: Boolean(back) };
}

// The blocks of the bridge out past the island's edge, as drawn: this
// island's half as it is walked (beyondAt), and, with `far` ({ y }: the
// floor of the far island's own half at its arch, in this island's cells,
// placeFar), the far island's half too, on from the middle to its arch,
// climbing as that half does to meet this one (or not); both on posts
// standing in the sea. Returns { cells, x0, y0, z0, W, H, D } — cells a
// function (x, y, z) over a box W by H by D with its corner at (x0, y0,
// z0) in this island's cells.
export function spanOf(lane, home, far = null) {
  const here = far ? { ...lane, meet: far.y } : lane;
  const there = far ? { y: far.y, meet: lane.y } : null;
  const along = far ? GAP : SPAN + 1;
  let top = lane.y;
  for (let a = 1; a <= along; a++) top = Math.max(top, a <= SPAN + 1 ? floorAt(here, a) : 0, there && a >= SPAN ? floorAt(there, GAP + 1 - a) : 0);
  const lo = Math.max(0, home.sea - 9);
  const hi = top + 3;
  const box = lane.ox
    ? { x0: lane.ox > 0 ? home.W : -along, z0: lane.c - 2, W: along, D: 5 }
    : { x0: lane.c - 2, z0: lane.oz > 0 ? home.D : -along, W: 5, D: along };
  // A half's block at its plank `a` (1 the first, by its arch), `q` across
  // its middle, at height y.
  const half = (l, a, q, y, shut) => {
    const side = q === -2 || q === 2;
    const f = floorAt(l, a);
    if (y === f - 1) return side && a % 3 === 0 ? B.WOOD : B.PLANKS;
    if (side && a % 3 === 0 && y === f) return B.WOOD;
    if (side && a % 9 === 0 && y === f + 1) return B.LAMP;
    if (shut && a === SPAN + 1 && (y === f || y === f + 1) && !side) return B.FENCE;
    // Posts down into the sea under the planks, every sixth.
    if (side && a % 6 === 0 && y < f - 1) return B.WOOD;
    return B.AIR;
  };
  const cells = (x, y, z) => {
    const wx = x + box.x0;
    const wz = z + box.z0;
    const wy = y + lo;
    const a = lane.ox > 0 ? wx - home.W + 1 : lane.ox < 0 ? -wx : lane.oz > 0 ? wz - home.D + 1 : -wz;
    const q = (lane.ox ? wz : wx) - lane.c;
    const mine = a <= SPAN + 1 ? half(here, a, q, wy, Boolean(lane.shut)) : B.AIR;
    return mine !== B.AIR || !there || a < SPAN ? mine : half(there, GAP + 1 - a, q, wy, false);
  };
  return { cells, x0: box.x0, y0: lo, z0: box.z0, W: box.W, H: hi - lo + 1, D: box.D };
}
