// The hollows in the snow on the ground, as a picture of the island from
// above for its shader to look up (cover.js): how much of the snow is gone at
// each place, scooped up or rolled over (red: the island's own,
// shared/snow/blanket.js), and trodden down (green: everyone's footprints,
// that this page makes for itself). Snow falling fills them all up again.
import * as THREE from '../../../../vendor/three.module.js';
import { BARE, FALL_TIME } from '../../../shared/snow/blanket.js';
import { N } from '../../../shared/snow/field.js';

// How many columns are sent to the GPU a frame at most, besides those
// somebody has just worked; and how long one may wait for the snow that has
// fallen since to show (seconds).
const A_FRAME = 24;
const STALE = 7;
const { abs, cos, floor, max, min, sin } = Math;

export class Hollows {
  // share: 1 for all it knows, 2 for every other cell (plainer pictures).
  constructor(gl, world, blanket, share = 1) {
    this.gl = gl;
    this.world = world;
    this.blanket = blanket;
    // Footprints by column, as the blanket's tiles.
    this.trod = new Map();
    this.sent = new Map();
    this.fresh = new Set();
    this.time = 0;
    this.turn = [];
    this.setShare(share);
  }

  setShare(share) {
    const { blanket, gl, world } = this;
    this.texture?.dispose();
    this.share = share;
    const n = N / share;
    this.n = n;
    this.scrap = new Uint8Array(n * n * 2);
    this.texture = new THREE.DataTexture(new Uint8Array(world.W * n * world.D * n * 2), world.W * n, world.D * n, THREE.RGFormat, THREE.UnsignedByteType);
    Object.assign(this.texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, unpackAlignment: 1 });
    this.texture.needsUpdate = true;
    gl.initTexture(this.texture);
    // (Only the GPU keeps it all.)
    this.texture.onUpdate = null;
    for (const tiles of [blanket.tiles, this.trod]) for (const key of tiles.keys()) this.fresh.add(key);
  }

  // A foot has been set down at (x, z), pointing the way yaw, so long and so
  // wide (its halves, in blocks).
  tread(x, z, yaw, long, wide, much = 1) {
    const { W, D } = this.world;
    const reach = (max(long, wide) + 0.1) * N;
    const cx = x * N;
    const cz = z * N;
    const s = sin(yaw);
    const c = cos(yaw);
    const { fallen } = this.blanket;
    for (let i = floor(cx - reach); i <= cx + reach; i++) {
      for (let k = floor(cz - reach); k <= cz + reach; k++) {
        const bx = i >> 4;
        const bz = k >> 4;
        if (bx < 0 || bz < 0 || bx >= W || bz >= D) continue;
        const px = (i + 0.5 - cx) / N;
        const pz = (k + 0.5 - cz) / N;
        // (Along the foot, and across it: narrower at the heel.)
        const a = (px * s + pz * c) / long;
        const b = (px * c - pz * s) / (wide * (0.86 + 0.14 * a));
        const q = 1.5 - max(abs(a) ** 2.4 + abs(b) ** 2.4, 0) * 1.0;
        if (q <= 0) continue;
        const key = bx * D + bz;
        let t = this.trod.get(key);
        if (!t) this.trod.set(key, (t = { d: new Uint8Array(N * N), at: fallen }));
        else this.settle(t);
        const at = ((i & 15) << 4) | (k & 15);
        t.d[at] = max(t.d[at], min(BARE, q * 170 * much));
        this.fresh.add(key);
      }
    }
  }

  settle(t) {
    const more = this.blanket.fallen - t.at;
    if (more <= 0) return true;
    t.at = this.blanket.fallen;
    let left = false;
    for (let i = 0; i < t.d.length; i++) {
      const v = t.d[i] - more;
      t.d[i] = v > 0 ? v : 0;
      if (v > 0) left = true;
    }
    return left;
  }

  // How much is gone there now, boots and all (0 to 1).
  gone(px, pz) {
    return this.blanket.gone(px, pz);
  }

  update(dt) {
    this.time += dt;
    const { blanket, sent } = this;
    for (const key of blanket.fresh) this.fresh.add(key);
    blanket.fresh.clear();
    let left = 200;
    for (const key of this.fresh) {
      if (!left--) break;
      this.fresh.delete(key);
      this.send(key);
    }
    // Then those longest unseen to, in turn.
    if (!this.turn.length) for (const [key, at] of sent) if (this.time - at > STALE * FALL_TIME * 0.5) this.turn.push(key);
    for (let i = 0; i < A_FRAME && this.turn.length; i++) this.send(this.turn.pop());
  }

  send(key) {
    const { blanket, gl, n, scrap, share, texture, trod, world } = this;
    const z = key % world.D;
    const x = (key - z) / world.D;
    const dug = blanket.tiles.get(key);
    const step = trod.get(key);
    if (step && !this.settle(step)) trod.delete(key);
    const late = dug ? blanket.fallen - dug.at : 0;
    let any = false;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        const at = ((i * share) << 4) | (k * share);
        const o = (k * n + i) * 2;
        const a = dug ? max(0, dug.d[at] - late) : 0;
        const b = step ? step.d[at] : 0;
        scrap[o] = a;
        scrap[o + 1] = b;
        if (a || b) any = true;
      }
    }
    if (any) this.sent.set(key, this.time);
    else this.sent.delete(key);
    const ctx = gl.getContext();
    gl.state.activeTexture(ctx.TEXTURE0);
    gl.state.bindTexture(ctx.TEXTURE_2D, gl.properties.get(texture).__webglTexture);
    ctx.pixelStorei(ctx.UNPACK_FLIP_Y_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 1);
    ctx.texSubImage2D(ctx.TEXTURE_2D, 0, x * n, z * n, n, n, ctx.RG, ctx.UNSIGNED_BYTE, scrap);
    gl.state.unbindTexture();
  }

  dispose() {
    this.texture.dispose();
  }
}
