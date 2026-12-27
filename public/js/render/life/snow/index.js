// The snow of a Real Snow Island (shared/snow/), drawn as the real thing:
// what lies on the ground (cover.js, over lie.js, less the hollows in it:
// hollows.js) and what has been made of it. One of these to an island, kept by
// LifeWorld (../index.js); the snow itself is the page's own copy of the
// island's (world.snow, game.js), and this keeps up with it as it changes.
import * as THREE from '../../../../vendor/three.module.js';
import { snowAir } from '../atmosphere.js';
import { matterMaterial } from '../matter.js';
import { Balls, ballShape } from './balls.js';
import { Bits, bitShape } from './bits.js';
import { Cover } from './cover.js';
import { Flakes, Puffs } from './flakes.js';
import { Gear } from './gear.js';
import { Hollows } from './hollows.js';
import { Lie } from './lie.js';
import { Made, madeMaterial } from './made.js';
import { snowPictures } from './matter.js';
import { snowPhoto } from './photo.js';

// How far round a block that changed the land's skin may have (../ground.js).
const REACH = 7;
// How long and how wide each one's feet are (half of it), how far from the
// middle, how far apart the steps; body: how far before and behind the middle
// a four-legged one's are.
// tracks: what runs on runners or wheels, how far from the middle those are.
const FEET = {
  player: { long: 0.17, wide: 0.085, apart: 0.11, stride: 0.42 },
  penguin: { long: 0.085, wide: 0.07, apart: 0.08, stride: 0.2 },
  seal: { long: 0.3, wide: 0.17, apart: 0.02, stride: 0.3 },
  bird: { long: 0.04, wide: 0.03, apart: 0.03, stride: 0.12 },
  paws: { long: 0.075, wide: 0.065, apart: 0.09, stride: 0.34, body: 0.22 },
  hooves: { long: 0.075, wide: 0.06, apart: 0.13, stride: 0.55, body: 0.42 },
  bigpaws: { long: 0.12, wide: 0.1, apart: 0.16, stride: 0.55, body: 0.42 },
  polarbear: { long: 0.17, wide: 0.13, apart: 0.24, stride: 0.75, body: 0.55 },
  // (Two runners; and wheels one behind the other.)
  sled: { tracks: 0.33, wide: 0.05, stride: 0.1 },
  scooter: { tracks: 0.02, wide: 0.05, stride: 0.1 },
};
const PICTURES = { high: 1024, medium: 512, low: 256 };
const { max, min } = Math;

export class SnowView {
  // life: the LifeWorld it is part of.
  constructor(life) {
    const { gl, ground, noise, quality, surfaces, world } = life;
    this.life = life;
    this.gl = gl;
    this.world = world;
    this.snow = world.snow;
    this.group = new THREE.Group();
    this.group.name = 'snow';
    this.lie = new Lie(world, ground, life.feet);
    this.hollows = new Hollows(gl, world, this.snow.blanket, this.share(quality));
    this.pictures = snowPictures(gl, PICTURES[quality] ?? 256);
    this.cover = new Cover(gl, world, { lie: this.lie, hollows: this.hollows, snow: this.pictures, ground: surfaces, noise, quality });
    life.sunk.tLie.value = this.cover.howTexture;
    life.sunk.tSunk.value = this.cover.sunkTexture;
    this.group.add(this.cover.mesh);
    this.made = new Made(gl, world, this.snow, { cover: this.cover, lie: this.lie, far: life.far, quality });
    this.group.add(this.made.group);
    // (On what is in hand, and what is as small as a button, no snow lies.)
    this.clean = matterMaterial(life.matter, { dry: true });
    this.bits = new Bits(this.snow, { snowy: life.mats.wood, clean: this.clean }, life.far, (x, y, z) => this.lift(x, y, z, 0.05));
    this.group.add(this.bits.group);
    this.loose = madeMaterial(this.cover.uniforms, true);
    this.balls = new Balls(this.snow, this.loose, (x, y, z) => this.lift(x, y, z, 0.05));
    this.group.add(this.balls.group);
    this.gear = new Gear(this.clean, this.loose);
    this.group.add(this.gear.group);
    this.flakes = new Flakes(this.cover.uniforms, quality);
    this.puffs = new Puffs(this.cover.uniforms, quality);
    this.group.add(this.flakes.points, this.puffs.points);
    this.size = new THREE.Vector2();
    // Where everyone last put a foot down.
    this.steps = new WeakMap();
    // How thickly it snows now (0 to 1): of itself, or as told (heavy).
    this.heavy = null;
    this.thick = 0.3;
    // The ball this page itself is pushing (its id).
    this.mine = 0;
    world.foot = this.foot;
  }

  // How the sky is to be (../atmosphere.js): it goes on snowing, now lightly
  // and the sun coming through, now thickly; about as it is for everyone else
  // here.
  air() {
    const t = Date.now() / 60000 + (this.world.seed % 97);
    const s = 0.5 + 0.34 * Math.sin(t * 0.9) + 0.26 * Math.sin(t * 0.37 + 2) - 0.12;
    this.thick = this.heavy ?? Math.min(1, Math.max(0, s));
    return snowAir(this.thick);
  }

  // Each frame.
  update(dt, camera, you) {
    this.snow.blanket.step(dt);
    this.hollows.update(dt);
    this.gl.getDrawingBufferSize(this.size);
    this.cover.update(camera, this.size.y, you);
    this.made.update(dt, camera, you);
    if (this.bits.update()) this.life.lamps(this.bits.lanterns);
    this.balls.update(dt, this.mine);
    const how = { thick: this.thick, shade: this.life.shade ?? 1, sun: this.life.sun, height: this.size.y };
    this.flakes.update(dt, camera, how);
    this.puffs.update(dt, camera, how);
  }

  // Blocks changed ([x, y, z, id, …]), and the land's skin over them already.
  cellsChanged(cells, trees) {
    const { W, D } = this.world;
    let [x0, z0, x1, z1] = [W, D, 0, 0];
    for (let i = 0; i < cells.length; i += 4) {
      x0 = Math.min(x0, cells[i]);
      x1 = Math.max(x1, cells[i] + 1);
      z0 = Math.min(z0, cells[i + 2]);
      z1 = Math.max(z1, cells[i + 2] + 1);
    }
    if (trees) this.lie.trees(this.life.feet);
    this.lie.columns(x0 - REACH, z0 - REACH, x1 + REACH, z1 + REACH);
    this.cover.lay(x0 - REACH, z0 - REACH, x1 + REACH, z1 + REACH);
  }

  // How finely the hollows in it are kept: 1 for all there is to know, 2 for
  // half that each way (a quarter of the room).
  share(quality) {
    const { W, D } = this.world;
    return quality === 'high' || (quality === 'medium' && W * D < 40000) ? 1 : 2;
  }

  // Something of the ☃️ Snow tool's, for its picture to be taken.
  photo(what) {
    return snowPhoto(this, what);
  }

  // One of each sort of thing there may be, for the shaders of those not here
  // yet to be sent ahead too (../index.js samples).
  samples() {
    const g = ballShape(1);
    return [new THREE.Mesh(g, this.made.material), new THREE.Mesh(g, this.loose), new THREE.Mesh(bitShape(0, 0), this.clean)].map((m) => Object.assign(m, { castShadow: true, receiveShadow: true })).concat(new THREE.Points(this.puffs.points.geometry, this.puffs.material));
  }

  setQuality(quality) {
    const { gl } = this;
    if (this.share(quality) !== this.hollows.share) {
      this.hollows.setShare(this.share(quality));
      this.cover.uniforms.tDent.value = this.hollows.texture;
    }
    this.pictures = snowPictures(gl, PICTURES[quality] ?? 256);
    this.cover.uniforms.tSnow.value = this.pictures.colour;
    this.cover.uniforms.tSnowRelief.value = this.pictures.relief;
    this.cover.setQuality(quality);
    this.made.setQuality(quality);
    this.flakes.setQuality(quality);
  }

  // How far up or down to draw what stands at (x, y, z), to stand in the snow
  // there: as Ground.lift.
  lift(x, y, z, radius) {
    return this.lie.lift(x, y, z, radius, this.snow.blanket.gone(x, z)) ?? this.life.ground.lift(x, y, z, radius);
  }

  // A ring round a place on the snow, r wide, drawn as strongly as that says:
  // where the pointer is, and how wide what is in hand works (null: none).
  mark(at, r = 0, strength = 0) {
    const { uMark, uMarkOn } = this.cover.uniforms;
    uMarkOn.value = at ? strength : 0;
    if (at) uMark.value.set(at.x, at.y, at.z, r);
  }

  // What is in someone's hands (an Avatar), and what would go where the
  // pointer is (gear.js).
  dress(avatar) {
    this.gear.dress(avatar);
  }

  preview(spot) {
    this.gear.preview(spot);
  }

  // How far along a way from a place there is nothing made of snow, up to
  // `far` (for the camera): what is right beside you does not count, unless
  // you are in under a roof of it.
  clear(o, d, far) {
    const { field } = this.snow;
    const hit = field.raycast(o.x, o.y, o.z, d.x, d.y, d.z, far + 0.25);
    let free = far;
    if (hit && (hit.dist > 0.9 || field.raycast(o.x, o.y, o.z, 0, 1, 0, 2.4))) free = max(0.35, hit.dist - 0.22);
    // (Nor is it ever in the snow itself.)
    for (let i = 0; i < 30 && free > 0.4 && field.sample(o.x + d.x * free, o.y + d.y * free, o.z + d.z * free) > 2; i++) free -= 0.12;
    return min(far, max(0.35, free));
  }

  // How much of the daylight comes in to where the camera is: less in under a
  // roof of snow.
  within(p) {
    const top = this.lie.top(p.x, p.z);
    return top === null || p.y > top + 2.4 ? 1 : 0.36 + 0.64 * this.made.shelter(p.x, p.z);
  }

  // The camera kept out of what lies on the ground.
  keepOver(p) {
    const top = this.lie.top(p.x, p.z, this.snow.blanket.gone(p.x, p.z));
    if (top !== null && p.y < top + 0.28 && p.y > top - 1.6) p.y = top + 0.28;
  }

  // For whoever walks on what is made of it (shared/snow/walk.js): what is
  // under them, and how much higher than its blocks they stand; and whether
  // there is snow to slide on (deep).
  get foot() {
    const { lie, snow } = this;
    return (this.walks ??= {
      g: 0,
      up: 0,
      on: false,
      deep: 0,
      get field() {
        return snow.field;
      },
      under(x, y, z, wide = 0.3) {
        const gone = snow.blanket.gone(x, z);
        const any = lie.under(x, y, z, wide, gone);
        this.g = lie.g;
        this.up = lie.up;
        this.on = lie.on;
        this.deep = any ? lie.at.rest * (1 - gone) : 0;
      },
    });
  }

  // Everyone going about near you: { o: whose they are, x, y, z (where they
  // are), yaw, kind }. They leave their prints, or their tracks (kind: how
  // far from their middle the wheels are).
  walk(all) {
    for (const w of all) {
      let had = this.steps.get(w.o);
      if (!had) this.steps.set(w.o, (had = { x: w.x, z: w.z, side: 1 }));
      const dx = w.x - had.x;
      const dz = w.z - had.z;
      const far = Math.hypot(dx, dz);
      const foot = typeof w.kind === 'number' ? { tracks: w.kind, wide: 0.1, stride: 0.1 } : (FEET[w.kind] ?? FEET.player);
      if (far > 3) {
        had.x = w.x;
        had.z = w.z;
      }
      if (far < foot.stride || far > 3) continue;
      const mid = [(had.x + w.x) / 2, (had.z + w.z) / 2];
      had.x = w.x;
      had.z = w.z;
      had.side = -had.side;
      // (Not in the air, nor on something that keeps them out of it.)
      const lift = this.lie.lift(w.x, w.y, w.z, 0.3, 0);
      const top = lift === null || !lift ? null : this.lie.tops[Math.floor(w.x) * this.world.D + Math.floor(w.z)];
      if (top === null || w.y - top > 0.1) continue;
      const yaw = Math.atan2(dx, dz);
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      if (foot.tracks) {
        for (const side of [-foot.tracks, foot.tracks]) this.hollows.tread(mid[0] + c * side, mid[1] - s * side, yaw, far / 2 + 0.12, foot.wide, 0.62);
        continue;
      }
      const put = (along, across) => this.hollows.tread(w.x + s * along + c * across, w.z + c * along - s * across, yaw, foot.long, foot.wide);
      put(foot.body ? foot.body : 0, had.side * foot.apart);
      if (foot.body) put(-foot.body, -had.side * foot.apart);
    }
  }

  dispose() {
    if (this.world.foot === this.walks) this.world.foot = null;
    this.group.removeFromParent();
    this.made.dispose();
    this.bits.dispose();
    this.balls.dispose();
    this.gear.dispose();
    this.loose.dispose();
    this.clean.dispose();
    this.flakes.dispose();
    this.puffs.dispose();
    this.cover.dispose();
    this.hollows.dispose();
  }
}
