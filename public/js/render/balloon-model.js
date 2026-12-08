// A Balloon Blob (shared/monsters.js BALLOON): a grumpy jelly blob, a blob
// as any (monster-model.js), hanging by its strings from a bunch of three
// shiny balloons — red, yellow and blue — that bob and sway over it as it
// drifts along. Getting ready to lob a water balloon (state 'hurl'), it
// blows one up at its mouth, bigger and bigger, until it lets go (thrown).
// Every shot that hits it pops a balloon (setHearts, told how many hearts it
// has left): the balloon bursts and is gone, and with the last gone it falls
// (state 'fall'), wobbling, and is only a blob from then on.
import * as THREE from '../../vendor/three.module.js';
import { balloonsLeft } from '../shared/monsters.js';
import { MonsterModel } from './monster-model.js';
import { cone, cylinder, mesh, sphere, toon } from './toon.js';

const COLORS = ['#ff4d6d', '#ffd23f', '#4dabff'];
// Each balloon's middle over the blob's feet, in the order they pop last to
// first: the top one goes first.
const SPOTS = [
  [-0.3, 1.32, 0.06],
  [0.31, 1.38, -0.05],
  [0.02, 1.78, 0.02],
];
// Where the strings meet, on top of the blob.
const KNOT = new THREE.Vector3(0, 0.66, 0);
const UP = new THREE.Vector3(0, 1, 0);

// One balloon: a round, slightly tall shiny ball, a shine on it, a knot
// under it, and its string down to the blob.
function balloon(color, [x, y, z]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const skin = toon(color, { transparent: true, opacity: 0.94 });
  g.add(mesh(sphere(1, 20, 16), skin, 0, 0, 0, 0.27, 0.32, 0.27));
  g.add(mesh(sphere(1, 10, 8), toon('#ffffff', { emissive: 0.5, transparent: true, opacity: 0.75 }), -0.1, 0.12, 0.2, 0.055, 0.08, 0.03));
  g.add(mesh(cone(0.05, 0.07, 8), skin, 0, -0.34, 0).rotateX(Math.PI));
  // The string, from the knot down to where they all meet on the blob.
  const from = new THREE.Vector3(0, -0.37, 0);
  const to = KNOT.clone().sub(g.position);
  const len = from.distanceTo(to);
  const s = mesh(cylinder(0.008, 0.008, len, 4), toon('#f4f0e8'));
  s.position.copy(from).add(to).multiplyScalar(0.5);
  s.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  g.add(s);
  return g;
}

export class BalloonBlobModel {
  constructor(theme = 'sunny', id = 1) {
    this.group = new THREE.Group();
    this.blob = new MonsterModel(theme, 'blob', id);
    this.group.add(this.blob.group);
    this.shadow = this.blob.shadow;
    // The bunch sways as one, about where the strings meet.
    this.bunch = new THREE.Group();
    this.group.add(this.bunch);
    this.balloons = SPOTS.map((at, i) => {
      const b = balloon(COLORS[(i + id) % COLORS.length], at);
      this.bunch.add(b);
      return { g: b, popping: 0, gone: false };
    });
    // The water balloon it blows up to lob, at its mouth.
    this.water = new THREE.Group();
    this.water.position.set(0, 0.32, 0.5);
    this.water.add(mesh(sphere(1, 16, 12), toon('#4fc3ff', { transparent: true, opacity: 0.85 }), 0, 0, 0, 0.2, 0.18, 0.2));
    this.water.add(mesh(sphere(1, 8, 6), toon('#ffffff', { emissive: 0.5 }), -0.07, 0.07, 0.15, 0.04));
    this.water.add(mesh(cone(0.04, 0.06, 6), toon('#2f9be0'), 0, 0, -0.2).rotateX(-Math.PI / 2));
    this.water.visible = false;
    this.group.add(this.water);
    this.center = 0.4;
    this.pick = 0.6;
    this.shadowScale = 1.1;
    this.seen = 120;
    this.time = Math.random() * 10;
    this.state = 'idle';
    this.left = SPOTS.length;
    this.pops = [];
  }

  // How tall it is, for what shows over it: the balloons too, while it has any.
  get height() {
    return this.left ? 2.1 : this.blob.height;
  }

  // Its hearts as the island has them: a balloon for each two over the last
  // two (BALLOON). The ones gone burst (takePops says where, for the bits).
  setHearts(hearts) {
    const left = balloonsLeft(hearts);
    for (let i = this.balloons.length - 1; i >= left; i--) {
      const b = this.balloons[i];
      if (b.gone || b.popping) continue;
      b.popping = 0.001;
      this.pops.push(b.g.getWorldPosition(new THREE.Vector3()));
    }
    this.left = Math.min(this.left, left);
  }

  // Where balloons burst since last asked.
  takePops() {
    const out = this.pops;
    this.pops = [];
    return out;
  }

  // Lets go of the water balloon (the island said it threw it).
  thrown() {
    this.water.visible = false;
    this.letGo = this.time;
  }

  // state: as a blob's, or hurl (blowing up a water balloon), or fall.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    // Hanging from its balloons it hardly hops: its feet kick, its body
    // wobbles; falling, it spins about; down, a blob as ever.
    const up = this.left > 0;
    this.blob.update(dt, state === 'hurl' ? 'chase' : state === 'fall' ? 'giggle' : state, up ? 0 : air, night);
    if (up) this.blob.body.rotation.z = Math.sin(t * 2.2) * 0.08;
    if (state === 'fall') this.blob.body.rotation.y = t * 9;
    // The bunch bobbing and swaying over it.
    this.bunch.rotation.set(Math.sin(t * 1.3) * 0.08, 0, Math.sin(t * 1.7) * 0.1);
    this.bunch.position.y = Math.sin(t * 2.1) * 0.03;
    for (const [i, b] of this.balloons.entries()) {
      if (b.gone) continue;
      if (b.popping) {
        // Swelling a moment, then gone.
        b.popping += dt;
        const k = Math.min(1, b.popping / 0.09);
        b.g.scale.setScalar(1 + k * 0.4);
        if (k >= 1) {
          b.gone = true;
          b.g.visible = false;
        }
        continue;
      }
      b.g.rotation.z = Math.sin(t * 1.6 + i * 2) * 0.12;
      b.g.position.y = SPOTS[i][1] + Math.sin(t * 2.4 + i * 1.7) * 0.04;
    }
    // Blowing up a water balloon, bigger and bigger, until it lets go.
    if (state === 'hurl' && this.state !== 'hurl' && !(this.letGo > t - 0.6)) {
      this.water.visible = true;
      this.blowing = 0;
    }
    if (state !== 'hurl') this.water.visible = false;
    if (this.water.visible) {
      this.blowing += dt;
      const k = Math.min(1, 0.25 + this.blowing / 0.55);
      this.water.scale.set(k, k * (1 + Math.sin(t * 18) * 0.04), k);
    }
    this.state = state;
  }

  dispose() {
    this.group.removeFromParent();
    this.blob.dispose();
  }
}
