// A Saucer Blob (shared/monsters.js SAUCER): a grumpy jelly blob (as any,
// monster-model.js, only smaller) at the controls of a little flying saucer:
// a wide silvery-lilac disc with a ring of lights running round its rim, a
// glass dome over the blob, and a glowing lens underneath. It hums along,
// tipping into the way it zips (state 'zip') and rocking as it stops dead.
// Getting ready to beam the ground under it (state 'hurl'), its lens glows
// brighter and brighter, and a pale cone of light reaches down to the ground.
import * as THREE from '../../vendor/three.module.js';
import { MonsterModel } from './monster-model.js';
import { blobShadow, cylinder, lathe, mesh, sphere, toon, torus } from './toon.js';

// The disc, out from its middle as (radius, height): its underside, the rim,
// and its top up to the dome.
const DISC = [
  [0.001, -0.12],
  [0.22, -0.13],
  [0.5, -0.08],
  [0.82, 0.0],
  [0.86, 0.04],
  [0.8, 0.09],
  [0.55, 0.15],
  [0.38, 0.18],
  [0.001, 0.19],
];
const LIGHTS = ['#ff5a7a', '#ffd23f', '#5fe08a', '#4dc3ff'];
const DOME = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2);

export class SaucerModel {
  constructor(theme = 'sunny', id = 1) {
    this.group = new THREE.Group();
    this.craft = new THREE.Group();
    this.craft.position.y = 0.3;
    this.group.add(this.craft);
    // The disc and the band round its rim.
    this.craft.add(mesh(lathe(DISC, 32), toon('#c9c3e6')));
    this.craft.add(mesh(torus(0.84, 0.035), toon('#8f86c2'), 0, 0.03, 0).rotateX(Math.PI / 2));
    // The lights round the rim, running round.
    this.lights = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const color = LIGHTS[i % LIGHTS.length];
      const light = mesh(sphere(1, 8, 6), toon(color), Math.sin(a) * 0.74, 0.07, Math.cos(a) * 0.74, 0.05);
      light.userData.on = toon(color, { emissive: 1 });
      light.userData.off = light.material;
      this.craft.add(light);
      this.lights.push(light);
    }
    // The lens underneath: its own glow, brighter as it gets ready to beam.
    this.lensMat = toon('#9ff3ff', { emissive: 0.5 }).clone();
    this.craft.add(mesh(sphere(1, 16, 10), this.lensMat, 0, -0.12, 0, 0.2, 0.06, 0.2));
    // The blob at the controls, under its glass dome.
    this.pilot = new MonsterModel(theme, 'blob', id);
    this.pilot.group.scale.setScalar(0.62);
    this.pilot.group.position.y = 0.17;
    this.pilot.shadow.geometry.dispose();
    this.pilot.shadow.material.dispose();
    this.craft.add(this.pilot.group);
    this.craft.add(mesh(DOME, toon('#c8f1ff', { transparent: true, opacity: 0.16 }), 0, 0.16, 0, 0.4, 0.44, 0.4));
    this.craft.add(mesh(torus(0.4, 0.03), toon('#8f86c2'), 0, 0.17, 0).rotateX(Math.PI / 2));
    // The cone of light it beams down with (as long as it is up: update).
    // (Its outside only: seen from in it, by a camera up close, it would hide
    // everything; whoever is under it has the ring on the ground.)
    this.beamMat = new THREE.MeshBasicMaterial({ color: '#b8fbff', transparent: true, opacity: 0, depthWrite: false });
    this.beam = new THREE.Mesh(cylinder(0.12, 1, 1, 24), this.beamMat);
    this.beam.visible = false;
    this.group.add(this.beam);
    this.height = 0.8;
    this.center = 0.35;
    this.pick = 0.9;
    this.shadowScale = 1.5;
    this.seen = 120;
    this.shadow = blobShadow(0.6, 0.2);
    this.time = Math.random() * 10;
    this.lastAt = null;
    this.tip = { x: 0, z: 0 };
    this.rock = 0;
    this.state = 'idle';
  }

  // state: idle, hop, chase (still, watching someone), zip, hurl (getting
  // ready to beam) or giggle. air: how high it is over the ground.
  update(dt, state, air = 0, night = false) {
    this.time += dt;
    const t = this.time;
    // Which way it is going, from where it was, for tipping into it.
    const at = this.group.position;
    let vx = 0;
    let vz = 0;
    if (this.lastAt && dt > 0) {
      vx = (at.x - this.lastAt.x) / dt;
      vz = (at.z - this.lastAt.z) / dt;
    }
    this.lastAt = { x: at.x, z: at.z };
    // Into its own frame (it turns to face the way it zips, or whoever it is after).
    const yaw = this.group.rotation.y;
    const fwd = vx * Math.sin(yaw) + vz * Math.cos(yaw);
    const side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    const k = Math.min(1, dt * 8);
    this.tip.x += (Math.max(-0.35, Math.min(0.35, fwd * 0.035)) - this.tip.x) * k;
    this.tip.z += (Math.max(-0.3, Math.min(0.3, -side * 0.03)) - this.tip.z) * k;
    // Stopping dead from a zip: it rocks a moment.
    if (this.state === 'zip' && state !== 'zip') this.rock = 1;
    this.rock = Math.max(0, this.rock - dt * 1.6);
    const wobble = Math.sin(t * 14) * 0.12 * this.rock;
    this.craft.rotation.set(this.tip.x + wobble, 0, this.tip.z + Math.sin(t * 1.3) * 0.04);
    this.craft.position.y = 0.3 + Math.sin(t * 2.4) * 0.05;
    // The lights running round, quicker zipping and beaming.
    const run = Math.floor(t * (state === 'zip' || state === 'hurl' ? 16 : 6));
    for (const [i, light] of this.lights.entries()) {
      const on = (i + run) % 3 === 0 || (night && (i + run) % 3 === 1);
      const mat = on ? light.userData.on : light.userData.off;
      if (light.material !== mat) light.material = mat;
    }
    // The pilot: cross, chasing; giggling, giggling.
    this.pilot.update(dt, state === 'giggle' ? 'giggle' : 'chase', 0, night);
    // Getting ready to beam: the lens brighter and brighter, and the cone of
    // light down to the ground, stronger as it comes.
    const beaming = state === 'hurl';
    this.charge = beaming ? Math.min(1, (this.charge ?? 0) + dt / 0.9) : 0;
    this.lensMat.emissiveIntensity = 0.5 + this.charge * 1.5 + (beaming ? Math.sin(t * 30) * 0.2 : 0);
    this.beam.visible = beaming && air > 0.5;
    if (this.beam.visible) {
      const h = air + 0.1;
      this.beam.scale.set(1.5, h, 1.5);
      this.beam.position.y = 0.18 - h / 2;
      this.beamMat.opacity = 0.06 + this.charge * 0.18 + Math.sin(t * 25) * 0.03;
    }
    this.state = state;
  }

  dispose() {
    this.lensMat.dispose();
    this.beamMat.dispose();
    this.group.removeFromParent();
    this.shadow.removeFromParent();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
