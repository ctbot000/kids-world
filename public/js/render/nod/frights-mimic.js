// The Golden Mimic of the Land of Nod (shared/nod/mimic.js), a fake golden chest
// found out: shut, it is the very golden chest it was, in a chest's own
// materials here and as big (nod/chests-view.js), so nothing changes as it
// takes the chest's place. Then its padlock drops away, the lid flies up on rows
// of teeth, a tongue lolls out over the rim and two eyes glare out of the dark
// inside, and up it gets on four golden clawed feet, a third bigger again. It
// gnashes as it comes, gapes wide before it spits its fool's gold, and holds
// still, its lid down, while it winds up a leap. The Wooden Mimic is the same
// out of a wooden chest, on dark wooden feet, with fewer coins in its throat.
import * as THREE from '../../../vendor/three.module.js';
import { chestPieces } from '../chest-model.js';
import { addFrightModels, ball, cap, cone, ease, eyes, Fright, joint, piece } from './frights.js';
import { NOD_CHEST_BIG, nodChestFinish, where } from './kit.js';

const GROW = 0.3;
const LEGS = 0.2;

// Each kind: its chest's, the colour of its legs, and the coins in its throat.
const LOOKS = {
  goldmimic: { gold: true, leg: '#e3b23b', color: '#f2c44a', coins: [[-0.2, 0.1], [-0.08, 0.14], [0.05, 0.1], [0.18, 0.13], [-0.13, 0.03], [0.12, 0.04]] },
  woodmimic: { gold: false, leg: '#6e4524', color: '#b8723a', coins: [[-0.12, 0.11], [0.02, 0.14], [0.15, 0.1]] },
};

class ChestMimic extends Fright {
  constructor(kind) {
    const look = LOOKS[kind];
    super({ height: 1.1, radius: 0.7, color: look.color });
    const { box, lid, lock, size } = chestPieces(nodChestFinish(), look.gold);
    const { w: W, d: D, h: H, r: R } = size;
    this.top = joint(this.body);
    // The chest, as big as one is drawn here, turned to face +z (a chest faces -z).
    this.chest = joint(this.top);
    this.chest.rotation.y = Math.PI;
    this.chest.scale.setScalar(NOD_CHEST_BIG);
    this.chest.add(box, lid, lock);
    for (const part of [box, lid, lock]) {
      part.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
      });
    }
    this.lid = lid;
    this.lock = lock;
    // In the chest's own frame (its front to -z): teeth round the rim of the box
    // but along the hinge, and under the lid's rim, pointing down.
    const rim = [];
    for (let i = -4; i <= 4; i++) rim.push([cone(0.03, 0.09, 6), '#fffdf0', where(i * 0.075, H + 0.035, -(D / 2 - 0.04))]);
    for (const x of [-1, 1]) for (let i = -1; i <= 2; i++) rim.push([cone(0.026, 0.075, 6), '#fffdf0', where(x * (W / 2 - 0.04), H + 0.028, i * 0.09 - 0.06)]);
    // Gold coins heaped at the back of its throat.
    for (const [k, [x, z]] of look.coins.entries()) rim.push([new THREE.CylinderGeometry(0.05, 0.05, 0.016, 12), '#ffcc33', where(x, H - 0.07 + (k % 3) * 0.01, z, 1, 0.25 * (k % 2 ? 1 : -1), 0, 0.2 * (k - 2))]);
    piece(this.chest, 'gloss', rim);
    const top = [];
    for (let i = -4; i <= 4; i++) top.push([cone(0.03, 0.09, 6), '#fffdf0', where(i * 0.075, -0.03, -2 * R + 0.04, 1, Math.PI, 0, 0)]);
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) top.push([cone(0.026, 0.075, 6), '#fffdf0', where(x * (W / 2 - 0.04), -0.025, -0.12 - i * 0.11, 1, Math.PI, 0, 0)]);
    piece(lid, 'gloss', top);
    // Two eyes in the dark inside, at the back, looking out over the front (+z
    // of the monster, so put on the monster's own frame, scaled as the chest).
    this.face = joint(this.top, 0, (H + 0.07) * NOD_CHEST_BIG, -0.08 * NOD_CHEST_BIG);
    this.look = eyes(this.face, { x: 0.18, y: 0, z: 0.02, r: 0.1, slope: 0.5 });
    // A long tongue, lolling out over the front of the rim.
    this.tongue = joint(this.top, 0, (H - 0.02) * NOD_CHEST_BIG, 0);
    piece(this.tongue, 'soft', [
      [ball(1, 14, 10), '#ff6f8e', where(0, 0, 0.27, [0.16, 0.035, 0.4])],
      [ball(1, 8, 6), '#e8526f', where(0, 0.03, 0.27, [0.014, 0.01, 0.32])],
    ]);
    // Four legs, tucked away under it while it is a chest, clawed.
    this.feet = [];
    for (const [x, z] of [[-0.36, 0.22], [0.36, 0.22], [-0.36, -0.22], [0.36, -0.22]]) {
      const foot = joint(this.body, x, LEGS, z);
      piece(foot, 'gloss', [
        [cap(0.065, 0.12, 10), look.leg, where(0, -LEGS / 2, 0)],
        [ball(1, 10, 8), look.leg, where(0, -LEGS + 0.035, 0.03, [0.1, 0.045, 0.12])],
        ...[-1, 0, 1].map((c) => [cone(0.022, 0.06, 6), '#fff4d6', where(c * 0.05, -LEGS + 0.03, 0.13, 1, Math.PI / 2, 0, 0)]),
      ]);
      this.feet.push(foot);
    }
    this.open = 0;
    this.lift = 0;
    this.shadow.scale.setScalar(0.01);
  }

  pose(dt, s) {
    const t = this.time;
    // Shut while it shows itself coming out? No: it bursts open as it wakes.
    const winding = s.state === 'wind';
    const leap = s.kind === 'leap';
    const spit = s.kind === 'shot';
    const chomp = 0.35 + Math.abs(Math.sin(t * (s.speed > 0.3 ? 9 : 5))) * 0.6;
    const want = s.open === 'flip' || s.open === 'spent' ? 0.3 : winding ? (leap ? 0.15 : spit ? 1.25 : 1.05) : s.state === 'act' ? (spit ? 1.2 : 0.95) : s.state === 'come' ? 1.15 : chomp;
    this.open = ease(this.open, want, 18, dt);
    // (A chest's lid opens turning +x about its hinge.)
    this.lid.rotation.x = this.open * 1.1;
    this.tongue.visible = this.open > 0.2;
    this.tongue.scale.set(1, 1, Math.max(0.01, Math.min(1, this.open * 1.3)));
    this.tongue.rotation.x = 0.2 + Math.sin(t * 7) * 0.08;
    this.lift = ease(this.lift, 1, s.state === 'come' ? 9 : 14, dt);
    this.lock.visible = this.lift < 0.05;
    const crouch = winding && leap ? (s.k ?? 0) : 0;
    this.top.position.y = this.lift * LEGS * (1 - crouch * 0.6);
    this.feet.forEach((f, i) => {
      f.visible = this.lift > 0.05;
      f.rotation.x = s.speed > 0.3 ? Math.sin(this.step * 3 + i * Math.PI) * 0.45 : 0;
      f.scale.set(1, Math.max(0.01, this.lift) * (1 - crouch * 0.6), 1);
    });
    // As big as a chest at first, growing a third as it gets up (never the
    // coming-out swell other frights have: it is there already, as a chest).
    const grow = 1 + GROW * this.lift;
    const q = 1 + this.squash * 0.35;
    this.body.scale.set(q * grow, (1 - this.squash * 0.4) * grow, q * grow);
    this.shadow.scale.setScalar(Math.max(0.01, this.lift));
    this.look.mood(Boolean(s.open) || s.state === 'hurt', winding ? 1 : 0.5, t);
  }
}

// (Each made with its kind: frights.js makeFright.)
addFrightModels({ goldmimic: ChestMimic, woodmimic: ChestMimic });
