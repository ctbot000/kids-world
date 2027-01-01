// The Catching Sticks machine as it is played at (render/sticks/), without
// its picture: a stick on the screen falls from the moment it is let go of,
// with no light to tell which, lands when the rules say its time is up, and
// comes to rest on the floor; your hand gets to every one that falls, whoever
// you are, and no leg goes through your cape; and there is light in every part
// of the picture of how light falls in the room (scripts/sticks-light.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { LIGHT, PLACES, ROOM, STICK } from '../public/js/render/sticks/plan.js';
import { Player } from '../public/js/render/sticks/player.js';
import { makeRods } from '../public/js/render/sticks/rods.js';
import { SticksStage } from '../public/js/render/sticks/stage.js';
import { FALL_MS } from '../public/js/shared/sticks.js';
import * as THREE from '../public/vendor/three.module.js';

const FRAME = 1 / 60;
const { rods } = makeRods(new THREE.Scene());
// As the stage has a stick let go of (SticksStage.drop).
const drop = (i, secs, time) => SticksStage.prototype.drop.call({ rods, time }, i, secs);

test('a stick on the screen falls as soon as it is let go of, and lands just when its time is up, at every level', () => {
  for (const ms of FALL_MS) {
    for (const r of rods) {
      let now = 5;
      drop(r.i, ms / 1000, now);
      const hung = r.p.y;
      for (; now < 5.1; now += FRAME) r.update(now, FRAME);
      assert.ok(hung - r.p.y > 0.01, `stick ${r.i} is on its way at once`);
      for (; r.mode === 'fall'; now += FRAME) r.update(now, FRAME);
      assert.ok(Math.abs(now - 5 - ms / 1000) < 0.04, `stick ${r.i} lands after ${(now - 5).toFixed(3)} s of ${ms} ms`);
      r.stow();
    }
  }
  drop(0, FALL_MS.at(-1) / 1000, 0);
  assert.ok(Math.abs(rods[0].g - 9.81) < 0.2, 'at the top level, as fast as anything falls');
  rods[0].stow();
});

test('no light on the machine tells which stick is next, or which one goes', () => {
  // Every light there is, as it is at one moment of the game.
  const lights = () => {
    const seen = [];
    const see = (...all) => seen.push(...all.map((x) => x?.getHexString?.() ?? x));
    const machine = {
      lightArc: (of) => {
        for (let a = -1.6; a <= 1.6; a += 0.04) {
          const c = new THREE.Color();
          of(a, c);
          see(a, c);
        }
      },
      sheen: new THREE.Color(),
      speaker: see,
      figures: see,
      number: see,
      button: see,
      buttons: { start: { in: 0 }, power: { in: 0 } },
    };
    SticksStage.prototype.lights.call({ machine, rods, phase: 'play', count: '00', cheerTill: 0, pressed: { start: -9, power: -9 }, nextButton: null }, FRAME, 9.1);
    return [...seen, machine.sheen.getHexString()];
  };
  for (const r of rods) r.hang();
  const all = lights();
  for (const r of rods) {
    drop(r.i, FALL_MS[0] / 1000, 9);
    r.update(9.1, FRAME);
    assert.deepEqual(lights(), all, `stick ${r.i}`);
    r.hang();
  }
  for (const r of rods) r.stow();
});

test('a stick nobody caught comes to rest on the floor, in the room', () => {
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let n = 0; n < 6; n++) {
    for (const r of rods) {
      let now = 3 + n * 0.37;
      const run = (secs) => {
        for (const till = now + secs; now < till; now += FRAME) r.update(now, FRAME);
      };
      drop(r.i, FALL_MS.at(-1) / 1000, now);
      run(7);
      const was = r.p.clone();
      run(0.3);
      assert.ok(was.distanceTo(r.p) < 0.001, `stick ${r.i} lies still`);
      r.ends(a, b);
      for (const end of [a, b]) {
        assert.ok(end.y > STICK.thick * 0.9 && end.y < 0.2, `an end of stick ${r.i} is ${end.y.toFixed(3)} m up`);
        assert.ok(Math.hypot(end.x, end.z) < Math.hypot(ROOM.left, ROOM.front), 'not through a wall');
      }
      r.stow();
    }
  }
});

test('your hand gets to every stick that falls, however short you are, and waits for one it is early for', () => {
  for (const look of [{ animal: 'kid', height: 'short' }, { animal: 'grownup', height: 'tall' }, { animal: 'mouse' }]) {
    const player = new Player({ shirt: 1, ...look });
    const stage = { rods, player, friends: new Map(), time: 0 };
    const run = (secs) => {
      for (const till = stage.time + secs; stage.time < till;) {
        stage.time += FRAME;
        for (const r of rods) r.update(stage.time, FRAME);
        player.update(FRAME, stage.time, rods);
      }
    };
    player.stand('ready');
    run(1);
    // Caught on its way down, and as it has only just let go: at the first
    // level and at the last.
    for (const [ms, after] of [[FALL_MS[0], 0.6], [FALL_MS[0], 0.05], [FALL_MS.at(-1), 0.3], [FALL_MS.at(-1), 0.05]]) {
      for (const r of rods) {
        const who = `${look.animal}, ${look.height ?? 'as tall as most'}, stick ${r.i}, ${after} of ${ms / 1000} s`;
        drop(r.i, ms / 1000, stage.time);
        run(after);
        SticksStage.prototype.grab.call(stage, r.i);
        for (let n = 0; n < 60 && r.mode !== 'held'; n++) run(FRAME / 2);
        assert.equal(r.mode, 'held', `${who} is in a hand`);
        const { x, z } = PLACES[r.i];
        const aside = Math.hypot(r.p.x - x, r.p.z - z);
        assert.ok(aside < 0.05, `${who} is caught where it falls, not ${aside.toFixed(3)} m off`);
        player.emptyHands();
        r.stow();
        r.taken = false;
        run(0.5);
      }
    }
    player.dispose();
  }
});

test('a cape or a robe hangs clear of your legs and off the floor, however far you step for a stick', () => {
  for (const look of [{ height: 'short', outfit: 'robe' }, { outfit: 'cape' }]) {
    const player = new Player({ animal: 'kid', shirt: 1, ...look });
    const { avatar, B, size, feet } = player;
    const stage = { rods, player, friends: new Map(), time: 0 };
    const cloth = avatar.outfit.cloak.joints[0].parent;
    const points = cloth.geometry.attributes.position.count;
    const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
    const bone = new THREE.Line3();
    const check = (i) => {
      cloth.skeleton.update();
      const at = (o) => o.getWorldPosition(new THREE.Vector3());
      const legs = avatar.legs.flatMap((leg, n) => [[at(leg), at(avatar.knees[n]), B.thigh[2]], [at(avatar.knees[n]), at(feet[n].joint), B.shin[2]]]);
      for (let n = 0; n < points; n += 5) {
        cloth.getVertexPosition(n, p).applyMatrix4(cloth.matrixWorld);
        assert.ok(p.y > 0, `its ${look.outfit} is ${(-p.y * 100).toFixed(1)} cm under the floor at stick ${i}`);
        for (const [a, b, r] of legs) {
          const d = bone.set(a, b).closestPointToPoint(p, true, q).distanceTo(p);
          assert.ok(d > r * size * 0.95, `a leg is through its ${look.outfit} at stick ${i}`);
        }
      }
    };
    const run = (secs, i) => {
      let n = 0;
      for (const till = stage.time + secs; stage.time < till; n++) {
        stage.time += FRAME;
        for (const r of rods) r.update(stage.time, FRAME);
        player.update(FRAME, stage.time, rods);
        if (i !== undefined && n % 5 === 0) check(i);
      }
    };
    player.stand('ready');
    run(1);
    for (const r of rods) {
      // High up, and nearly on the floor.
      for (const after of [0.2, 0.55]) {
        drop(r.i, FALL_MS.at(-1) / 1000, stage.time);
        run(after);
        SticksStage.prototype.grab.call(stage, r.i);
        run(0.7, r.i);
        player.emptyHands();
        r.stow();
        r.taken = false;
        run(0.3);
      }
    }
    player.dispose();
  }
});

test('the picture of the light in the room is as big as the plan has it, with light in every part', async () => {
  const file = fileURLToPath(new URL('../public/js/render/sticks/light.webp', import.meta.url));
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [LIGHT.width, LIGHT.height]);
  for (const side of ['floor', 'back', 'wood', 'left', 'right', 'ceiling']) {
    const { x, y, w, h } = LIGHT[side];
    let sum = 0;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) sum += data[(j * info.width + i) * info.channels];
    assert.ok(sum / (w * h) > 40, `there is light on the ${side} (${(sum / (w * h)).toFixed(0)} of 255)`);
  }
});
