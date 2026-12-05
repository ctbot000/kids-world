// What an aimed weapon fires (shared/aim.js), as it flies: a Pebble
// Slingshot's grey pebble, or a Star Cannon's little glowing star, which
// leaves a twinkling trail behind it (game.js stepShots). Kept in a few
// and used again, as a shot lasts a moment.
import * as THREE from '../../vendor/three.module.js';
import { cylinder, mesh, sphere, toon } from './toon.js';

const KEEP = 12;

function shotModel(kind) {
  const g = new THREE.Group();
  if (kind === 'starcannon') {
    const star = mesh(cylinder(0.16, 0.16, 0.07, 5), toon('#ffe14d', { emissive: 1 }), 0, 0, 0);
    star.rotation.x = Math.PI / 2;
    g.add(star, mesh(sphere(1, 10, 8), toon('#fff8d0', { emissive: 1.2 }), 0, 0, 0, 0.09));
    g.userData.spin = 9;
  } else {
    g.add(mesh(sphere(1, 10, 8), toon('#8d929c'), 0, 0, 0, 0.09, 0.08, 0.085), mesh(sphere(1, 6, 4), toon('#c2c7cf'), 0.03, 0.035, 0.02, 0.03));
    g.userData.spin = 5;
  }
  g.userData.kind = kind;
  return g;
}

export class Shots {
  constructor(scene, effects) {
    this.scene = scene;
    this.effects = effects;
    this.free = [];
  }

  // One shot's model, of the weapon kind, in the scene.
  add(kind) {
    const i = this.free.findIndex((g) => g.userData.kind === kind);
    const g = i >= 0 ? this.free.splice(i, 1)[0] : shotModel(kind);
    g.visible = true;
    this.scene.add(g);
    return g;
  }

  // Where it is now, after dt seconds more on the way (spinning as it goes).
  place(g, x, y, z, dt) {
    g.position.set(x, y, z);
    g.rotation.y += dt * g.userData.spin;
    g.rotation.x += dt * g.userData.spin * 0.6;
    if (g.userData.kind === 'starcannon' && Math.random() < 0.8) this.effects.add('sparkle', x, y, z, { vy: 0.4, size: 0.16, life: 0.35, color: Math.random() < 0.5 ? '#ffe14d' : '#ffffff' });
  }

  // Done with: out of the scene, kept for the next.
  drop(g) {
    g.removeFromParent();
    g.visible = false;
    if (this.free.length < KEEP) this.free.push(g);
  }
}
