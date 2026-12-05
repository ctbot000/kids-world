// A Sky Bat (shared/monsters.js): a round fuzzy purple bat with great
// pointed ears, cross red eyes that glow at night and two little fangs,
// flapping on wide leathery wings, each a scalloped membrane stretched over
// its fingers. It flies high, well out of reach, banking round as it circles
// whoever it is after. Hanging still to drop one of its berries (state
// 'hurl'), it holds the berry in its feet, flapping hard and bobbing, until
// it lets go (thrown).
import * as THREE from '../../vendor/three.module.js';
import { blobShadow, capsule, cone, cylinder, geo, mesh, sphere, toon } from './toon.js';

const FUR = ['#6f4fa8', '#7c58b8', '#634797'];
const SKIN = '#4b3570';
const MEMBRANE = '#8d6cc8';

const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// One wing's membrane, flat in its plane, out along +x from the shoulder:
// a top edge out to the wrist, then three scallops back between the
// fingers' tips to the body.
const wingShape = () =>
  geo('skybat-wing', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.06);
    s.lineTo(0.3, 0.12);
    s.lineTo(0.62, 0.05);
    s.quadraticCurveTo(0.5, -0.06, 0.52, -0.2);
    s.quadraticCurveTo(0.4, -0.12, 0.32, -0.26);
    s.quadraticCurveTo(0.22, -0.14, 0.1, -0.22);
    s.quadraticCurveTo(0.06, -0.1, 0, -0.1);
    s.lineTo(0, 0.06);
    const g = new THREE.ShapeGeometry(s, 8);
    // Lying flat (in x and z), its top edge towards the bat's front.
    g.rotateX(-Math.PI / 2);
    return g;
  });

function wing(parent, side) {
  const w = new THREE.Group();
  w.position.set(side * 0.2, 0.08, 0);
  w.userData.side = side;
  const skin = mesh(wingShape(), toon(MEMBRANE, { side: THREE.DoubleSide }));
  skin.scale.set(side * 1.35, 1, 1.35);
  w.add(skin);
  // The arm along its top edge, and the fingers out to each point.
  const bone = toon(SKIN);
  for (const [x, z, len, yaw] of [
    [0.2, -0.12, 0.42, 0.18],
    [0.62, 0.13, 0.36, 1.2],
    [0.58, -0.02, 0.4, 1.75],
    [0.42, -0.1, 0.38, 2.3],
  ]) {
    const f = mesh(cylinder(0.012, 0.009, len, 5), bone, side * x, 0.004, -z);
    f.rotation.set(Math.PI / 2, 0, 0);
    f.rotateZ(side * yaw);
    w.add(f);
  }
  parent.add(w);
  return w;
}

export class SkyBatModel {
  constructor(theme = 'sunny', id = 1) {
    const fur = toon(FUR[(id + 1) % FUR.length]);
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    const pivot = new THREE.Group();
    pivot.position.y = 0.4;
    this.body.add(pivot);
    this.pivot = pivot;
    // A round fuzzy body, a paler tummy, and tufts of fur on top.
    pivot.add(mesh(sphere(), fur, 0, 0, 0, 0.26, 0.27, 0.25));
    pivot.add(mesh(sphere(), toon('#b9a2e6'), 0, -0.05, 0.12, 0.17, 0.18, 0.14));
    for (const [x, z] of [[-0.06, 0.04], [0.05, 0.06], [0, -0.04]]) pivot.add(mesh(cone(0.04, 0.09, 6), fur, x, 0.27, z));
    // Great pointed ears, pink inside.
    const head = new THREE.Group();
    head.position.set(0, 0.1, 0.05);
    pivot.add(head);
    this.head = head;
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * 0.13, 0.17, -0.02);
      ear.rotation.z = -side * 0.35;
      ear.add(mesh(cone(0.085, 0.26, 10), fur, 0, 0.12, 0));
      ear.add(mesh(cone(0.05, 0.18, 8), toon('#ff9fce'), 0, 0.1, 0.035));
      head.add(ear);
    }
    // Cross red eyes (aglow at night), each with a shine and a frowning brow,
    // a little snout, and two fangs.
    this.eyeDim = toon('#7a1830');
    this.eyeGlow = toon('#ff5b6e', { emissive: 0.9 });
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = mesh(sphere(1, 12, 10), this.eyeDim, side * 0.085, 0.04, 0.2, 0.055, 0.065, 0.04);
      head.add(eye);
      this.eyes.push(eye);
      head.add(mesh(sphere(1, 6, 4), toon('#ffffff', { emissive: 0.5 }), side * 0.1, 0.07, 0.235, 0.016));
      const brow = mesh(capsule(0.014, 0.08, 3, 6), toon('#2b1f3d'), side * 0.085, 0.115, 0.215);
      brow.rotation.z = Math.PI / 2 - side * 0.45;
      head.add(brow);
    }
    head.add(mesh(sphere(), toon(SKIN), 0, -0.04, 0.24, 0.05, 0.035, 0.03));
    for (const side of [-1, 1]) head.add(mesh(cone(0.014, 0.05, 6), toon('#ffffff'), side * 0.03, -0.085, 0.235).rotateX(Math.PI));
    // Its wings, and two little feet hanging under it.
    this.wings = [wing(pivot, -1), wing(pivot, 1)];
    this.feet = [];
    for (const side of [-1, 1]) {
      const foot = mesh(capsule(0.025, 0.08, 3, 6), toon(SKIN), side * 0.07, -0.29, 0);
      pivot.add(foot);
      this.feet.push(foot);
    }
    // The berry it drops, held in its feet while it gets ready to.
    this.berry = new THREE.Group();
    this.berry.position.set(0, -0.4, 0.02);
    this.berry.add(mesh(sphere(1, 14, 10), toon('#e3342b'), 0, 0, 0, 0.12));
    this.berry.add(mesh(sphere(1, 6, 4), toon('#ffffff', { emissive: 0.4 }), 0.04, 0.05, 0.08, 0.025));
    this.berry.add(mesh(cone(0.05, 0.06, 5), toon('#35a852'), 0, 0.12, 0));
    this.berry.visible = false;
    pivot.add(this.berry);
    this.height = 0.7;
    this.center = 0.4;
    this.pick = 0.55;
    this.shadowScale = 1.1;
    this.seen = 120;
    this.shadow = blobShadow(0.5, 0.2);
    this.time = Math.random() * 10;
    this.lastYaw = 0;
    this.turn = 0;
    this.squash = 0;
    this.state = 'idle';
  }

  // Lets go of the berry it held (the island said it threw it).
  thrown() {
    this.berry.visible = false;
    this.letGo = this.time;
  }

  // state: idle, hop (flitting about), chase (circling someone), hurl
  // (hanging still to drop a berry) or giggle (shared/monsters.js).
  // night: eyes aglow.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    const dy = wrap(this.group.rotation.y - this.lastYaw);
    this.lastYaw = this.group.rotation.y;
    if (dt > 0) this.turn += (dy / dt - this.turn) * Math.min(1, dt * 15);
    // The berry shows from when it starts hanging still until it lets go.
    if (state === 'hurl' && this.state !== 'hurl' && !(this.letGo > t - 1)) this.berry.visible = true;
    if (state !== 'hurl') this.berry.visible = false;
    this.state = state;
    // Wings beating: steady circling, hard and quick hanging still.
    const still = state === 'hurl';
    const beat = Math.sin(t * (still ? 16 : 10));
    for (const w of this.wings) w.rotation.z = w.userData.side * (0.15 + beat * (still ? 0.75 : 0.6));
    // Banking into the turn as it circles, bobbing with each beat.
    this.pivot.rotation.set(still ? -0.15 : 0.15, 0, clamp(-this.turn * 0.35, -0.6, 0.6));
    const squash = (this.squash = Math.max(0, this.squash - dt * 2.2));
    this.body.position.y = -beat * (still ? 0.06 : 0.04) - squash * 0.06;
    this.body.rotation.set(0, 0, state === 'giggle' ? Math.sin(t * 22) * 0.2 : 0);
    this.head.rotation.y = state === 'chase' || still ? 0 : Math.sin(t * 0.9) * 0.4;
    for (const [i, f] of this.feet.entries()) f.rotation.x = 0.3 + Math.sin(t * 3 + i) * 0.15;
    const mat = night ? this.eyeGlow : this.eyeDim;
    for (const eye of this.eyes) if (eye.material !== mat) eye.material = mat;
  }

  dispose() {
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
