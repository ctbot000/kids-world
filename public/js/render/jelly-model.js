// A Sky Jelly (shared/monsters.js JELLY): a jellyfish of the sky, its round
// bell see-through pink and violet, glowing softly (brighter at night), with
// a grumpy little face on it, a frill round its rim, four frilly arms and
// long thin tentacles trailing below, swaying as it goes. It swims through
// the air the way a jellyfish swims, its bell squeezing in and opening out.
// Sinking down to zap (state 'sink'), its tentacles crackle bright yellow,
// sparks flickering along them.
import * as THREE from '../../vendor/three.module.js';
import { blobShadow, capsule, cylinder, lathe, mesh, sphere, toon, torus } from './toon.js';

const BELL = '#d58cff';
const INNER = '#ff9fe0';
// The bell's shape, out from its middle, as (radius, height) up from its rim.
const BELL_SHAPE = [
  [0.001, 0.56],
  [0.22, 0.53],
  [0.4, 0.44],
  [0.53, 0.3],
  [0.6, 0.14],
  [0.62, 0.02],
  [0.58, 0],
];
// Its tentacles: how many, how many joints each, and how long each joint.
const TENTACLES = 8;
const JOINTS = 6;
const JOINT = 0.24;

export class JellyModel {
  constructor(theme = 'sunny', id = 1) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = 0.42;
    this.group.add(this.body);
    // (Its own, as it glows brighter or dimmer than any other.)
    this.bellMat = toon(BELL, { emissive: 0.25, transparent: true, opacity: 0.72 }).clone();
    this.glow = toon('#ffe866', { emissive: 1 });
    // The bell, a paler layer inside it, and a frill round its rim.
    this.bell = new THREE.Group();
    this.body.add(this.bell);
    this.bell.add(mesh(lathe(BELL_SHAPE, 28), this.bellMat));
    this.bell.add(mesh(sphere(1, 18, 12), toon(INNER, { emissive: 0.45, transparent: true, opacity: 0.55 }), 0, 0.2, 0, 0.36, 0.24, 0.36));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.bell.add(mesh(sphere(1, 8, 6), this.bellMat, Math.sin(a) * 0.6, 0.0, Math.cos(a) * 0.6, 0.09, 0.06, 0.09));
    }
    this.bell.add(mesh(torus(0.58, 0.025), toon('#ffd6f5', { emissive: 0.4 }), 0, 0.02, 0).rotateX(Math.PI / 2));
    // A grumpy little face: cross eyes with a shine, frowning brows, a frown.
    this.eyeDim = toon('#3b1d4f');
    this.eyeGlow = toon('#ffffff', { emissive: 1 });
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = mesh(sphere(1, 12, 10), this.eyeDim, side * 0.15, 0.3, 0.47, 0.06, 0.07, 0.04);
      this.bell.add(eye);
      this.eyes.push(eye);
      this.bell.add(mesh(sphere(1, 6, 4), toon('#ffffff', { emissive: 0.6 }), side * 0.165, 0.33, 0.505, 0.018));
      const brow = mesh(capsule(0.014, 0.09, 3, 6), toon('#5a2a78'), side * 0.15, 0.4, 0.46);
      brow.rotation.z = Math.PI / 2 - side * 0.45;
      this.bell.add(brow);
    }
    this.bell.add(mesh(torus(0.05, 0.012, Math.PI), toon('#5a2a78'), 0, 0.17, 0.53).rotateZ(0));
    // Four frilly arms under it, wavy ribbons of little lumps.
    this.arms = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = new THREE.Group();
      arm.position.set(Math.sin(a) * 0.14, 0.02, Math.cos(a) * 0.14);
      for (let j = 0; j < 5; j++) arm.add(mesh(sphere(1, 8, 6), toon(INNER, { emissive: 0.35, transparent: true, opacity: 0.7 }), Math.sin(j * 1.7) * 0.04, -0.08 - j * 0.09, 0, 0.07 - j * 0.008, 0.06, 0.05));
      this.body.add(arm);
      this.arms.push(arm);
    }
    // Its long tentacles, each a chain of joints swaying one after the other.
    this.tentacles = [];
    this.sparks = [];
    const strand = toon('#e9b8ff', { emissive: 0.3, transparent: true, opacity: 0.8 });
    for (let i = 0; i < TENTACLES; i++) {
      const a = (i / TENTACLES) * Math.PI * 2;
      let parent = new THREE.Group();
      parent.position.set(Math.sin(a) * 0.5, 0.02, Math.cos(a) * 0.5);
      this.body.add(parent);
      const joints = [];
      for (let j = 0; j < JOINTS; j++) {
        const joint = new THREE.Group();
        if (j) joint.position.y = -JOINT;
        const seg = mesh(cylinder(0.016 - j * 0.002, 0.014 - j * 0.002, JOINT, 5), strand, 0, -JOINT / 2, 0);
        seg.userData.strand = true;
        joint.add(seg);
        parent.add(joint);
        joints.push(joint);
        parent = joint;
        if (j % 2 === 1) {
          const spark = mesh(sphere(1, 6, 4), this.glow, 0, -JOINT, 0, 0.04);
          spark.visible = false;
          joint.add(spark);
          this.sparks.push(spark);
        }
      }
      this.tentacles.push({ joints, a, segs: joints.map((jt) => jt.children[0]) });
    }
    this.strand = strand;
    this.crackle = toon('#fff27a', { emissive: 1 });
    this.height = 1.0;
    this.center = 0.65;
    this.pick = 0.7;
    this.shadowScale = 1.2;
    this.seen = 120;
    this.shadow = blobShadow(0.55, 0.16);
    this.time = Math.random() * 10;
    this.lastY = null;
    this.vy = 0;
  }

  // state: idle, hop (drifting about), chase (floating after someone), sink
  // (going down to zap, crackling) or giggle. night: aglow.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    const y = this.group.position.y;
    if (this.lastY !== null && dt > 0) this.vy += ((y - this.lastY) / dt - this.vy) * Math.min(1, dt * 6);
    this.lastY = y;
    // Swimming: the bell squeezes in and opens out, quicker going up.
    const rate = this.vy > 0.4 ? 5.5 : 3;
    const pulse = Math.sin(t * rate);
    this.bell.scale.set(1 - pulse * 0.07, 1 + pulse * 0.09, 1 - pulse * 0.07);
    this.body.position.y = 0.42 + Math.sin(t * rate) * 0.04;
    this.body.rotation.z = state === 'giggle' ? Math.sin(t * 22) * 0.15 : Math.sin(t * 0.9) * 0.05;
    // The arms and tentacles: a slow wave down each, trailing up behind it
    // as it sinks.
    const trail = Math.max(-0.5, Math.min(0.5, -this.vy * 0.2));
    for (const [i, arm] of this.arms.entries()) arm.rotation.set(Math.sin(t * 2 + i) * 0.18, 0, Math.cos(t * 1.7 + i) * 0.18);
    for (const tent of this.tentacles) {
      for (const [j, joint] of tent.joints.entries()) {
        const w = Math.sin(t * 2.2 - j * 0.8 + tent.a * 3) * (0.12 + j * 0.03);
        joint.rotation.set(w + trail * 0.25 * Math.cos(tent.a), 0, Math.cos(t * 1.9 - j * 0.7 + tent.a * 2) * (0.1 + j * 0.03) - trail * 0.25 * Math.sin(tent.a));
      }
    }
    // Crackling as it sinks to zap: tentacles alight, sparks flickering.
    const zapping = state === 'sink';
    const mat = zapping && Math.sin(t * 40) > -0.3 ? this.crackle : this.strand;
    for (const tent of this.tentacles) for (const seg of tent.segs) if (seg.material !== mat) seg.material = mat;
    for (const [i, s] of this.sparks.entries()) s.visible = zapping && Math.sin(t * 31 + i * 2.3) > 0.2;
    this.bellMat.emissiveIntensity = zapping ? 0.55 + Math.sin(t * 30) * 0.2 : night ? 0.5 : 0.25;
    const eye = night || zapping ? this.eyeGlow : this.eyeDim;
    for (const e of this.eyes) if (e.material !== eye) e.material = eye;
  }

  dispose() {
    this.bellMat.dispose();
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
