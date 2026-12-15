// A stage of Melody Isle on screen (the isle's ninth episode: shared/gig/):
// a concert, wherever its chapter is — under the palms of Bongo Beach, in a
// clearing of the Whistling Woods, at the bandstand of Oompah Square, on
// the dance floor of Disco Moon, or before the great organ of Humdrum Hall —
// with its band at the back, a crowd of critters at the sides, lights
// swinging to the beat, its boss up at the back, and everyone playing at
// the front, bouncing to the beat (gig/gig-game.js puts them there: spot).
// The notes themselves are not here: they come down their road over the
// picture (gig/lanes.js). And its treasure chests at the corners of the
// boards, where the island says they stand (shared/gig/gig.js).
import * as THREE from '../../../vendor/three.module.js';
import { GIG_CHEST_SPOTS } from '../../shared/gig/gig.js';
import { chestMaterials, chestModel, openingChest } from '../chest-model.js';
import { CritterModel } from '../critter-models.js';
import { cone, cylinder, mesh, roundedBox, sphere, toon, torus, toyMaterial } from '../toon.js';

// The middle of the stage (the world: shared/isle-maps.js concert), and how
// high its floor is.
const MID = { x: 16, z: 16 };
const FLOOR = 1;
// How high the boss's riser at the back stands over the stage.
const RISER = 2.4;
// Where the camera is, and where it looks.
const EYE = { x: 0, y: 4.6, z: 15.5 };
const AIM = { x: 0, y: 3.6, z: -2 };

// Each chapter's look: its sky (top and horizon), the ground, the stage, the
// colours of its lights, whether it is night, its band and its crowd; and
// how bright its light is (light, 1 when not given: Oompah Square's pale
// paint glares white in the full sun, its bandleader lost in the glow).
export const GIG_THEMES = {
  bongo: { sky: ['#4fb8ff', '#ffe2a8'], ground: '#f1d49a', stage: '#c88a4a', trim: '#7a4a22', lights: ['#ff7b54', '#ffd166', '#06d6a0', '#ff5d8f'], night: false, band: ['crab', 'turtle', 'monkey'], crowd: ['crab', 'seagull', 'turtle', 'dolphin', 'flamingo', 'monkey', 'duck', 'bunny'] },
  whistle: { sky: ['#6cc4ff', '#dff7cf'], ground: '#68b84f', stage: '#8a5a2c', trim: '#5a3a1a', lights: ['#ffd27a', '#a8ff8f', '#ff9ec8', '#8fd8ff'], night: false, band: ['bunny', 'sheep', 'duck'], crowd: ['bunny', 'sheep', 'duck', 'bird', 'chick', 'pony', 'reindeer', 'cow'] },
  oompah: { sky: ['#86ceff', '#fff0cf'], ground: '#b9a27f', stage: '#d9c4a0', trim: '#d1352f', lights: ['#ffd23f', '#ff5d5d', '#ffffff', '#5db8ff'], night: false, light: 0.7, band: ['penguin', 'penguin', 'penguin'], crowd: ['penguin', 'dog', 'cow', 'pony', 'sheep', 'bunny', 'duck', 'elephant'] },
  disco: { sky: ['#07042a', '#3a1470'], ground: '#a9a8bd', stage: '#1d1640', trim: '#ff4fd8', lights: ['#ff4fd8', '#4cf2ff', '#fff04c', '#7b5cff'], night: true, band: ['flamingo', 'panda', 'kangaroo'], crowd: ['panda', 'kangaroo', 'flamingo', 'zebra', 'giraffe', 'lion', 'tiger', 'hippo'] },
  humdrum: { sky: ['#140c1c', '#2b1830'], ground: '#3a2418', stage: '#5a3a26', trim: '#c9a24a', lights: ['#ffd98a', '#ff8a5c', '#c9a2ff', '#ffffff'], night: true, band: ['sheep', 'owl', 'polarbear'], crowd: ['sheep', 'polarbear', 'reindeer', 'cow', 'elephant', 'giraffe', 'rhino', 'camel'] },
};

// Whose stage each chapter's is.
const BOSS_OF = { bongo: 'bongo', whistle: 'hoot', oompah: 'oompah', disco: 'static', humdrum: 'humdrum' };
// How much bigger than an island's its treasure chests are, to be seen from
// out among the audience.
const CHEST_BIG = 1.6;
let chestMats = null;

export class GigView {
  constructor(scene, key, { quality = 'high' } = {}) {
    this.key = key;
    this.theme = GIG_THEMES[key] ?? GIG_THEMES.bongo;
    this.quality = quality;
    this.group = new THREE.Group();
    this.group.name = 'gig';
    this.group.position.set(MID.x, 0, MID.z);
    scene.add(this.group);
    this.own = [];
    this.time = 0;
    this.beat = 0;
    this.hitAt = -10;
    this.healAt = -10;
    this.cheerAt = -10;
    this.cheerOk = true;
    this.downAt = -1;
    this.energy = 0;
    this.makeSky();
    this.makeGround();
    this.makeStage();
    this.makeScenery();
    this.makeLights();
    this.band = this.makeBand();
    this.crowd = this.makeCrowd();
    this.boss = makeBoss(BOSS_OF[key] ?? 'humdrum');
    this.boss.group.position.set(0, FLOOR + RISER, -6.2);
    this.group.add(this.boss.group);
    // Its treasure chests, by their spots: { gold, open, model }.
    this.chestsAt = new Map();
  }

  dispose() {
    this.group.removeFromParent();
    for (const o of this.own) o.dispose?.();
  }

  // ------------------------------------------------ treasure chests

  // Where they are, as the island says: [spot, golden, open] each. Which
  // spots have one now that had none.
  chests(rows) {
    const seen = new Set();
    const fresh = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const [i, gold, open] = row;
      if (!GIG_CHEST_SPOTS[i]) continue;
      seen.add(i);
      const was = this.chestsAt.get(i);
      if (was && was.gold === (gold === 1) && was.open === (open === 1)) continue;
      was?.model.removeFromParent();
      this.putChest(i, gold === 1, open === 1);
      if (!was) fresh.push(i);
    }
    for (const [i, c] of this.chestsAt) {
      if (seen.has(i)) continue;
      c.model.removeFromParent();
      this.chestsAt.delete(i);
    }
    return fresh;
  }

  putChest(i, gold, open) {
    const spot = GIG_CHEST_SPOTS[i];
    chestMats ??= chestMaterials(toyMaterial);
    const model = chestModel(chestMats, `${gold ? 'gold' : 'treasure'}-chest${open ? '-open' : ''}`, chestCell(i));
    // (In the view's own place: the stage's middle at its origin. Its front,
    // -z of its own, to the audience.)
    model.position.set(spot.x - MID.x, spot.y, spot.z - MID.z);
    model.rotation.y = Math.PI;
    model.scale.setScalar(CHEST_BIG);
    model.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    this.group.add(model);
    this.chestsAt.set(i, { gold, open, model });
  }

  // Somebody opened one: its opening plays, its lid flying up.
  openChest(i) {
    const c = this.chestsAt.get(i);
    if (!c || c.open) return;
    openingChest(...chestCell(i));
    c.model.removeFromParent();
    this.putChest(i, c.gold, true);
  }

  // The top of the chest at a spot, in the world.
  chestTop(i) {
    const spot = GIG_CHEST_SPOTS[i];
    return spot ? { x: spot.x, y: spot.y + 0.75 * CHEST_BIG, z: spot.z } : null;
  }

  // What is made here alone (not the shared toy shapes and paints), to go
  // when the view does.
  keep(...things) {
    this.own.push(...things);
    return things[0];
  }

  // A light's own glow: brighter than white, so it blooms.
  glow(color, k = 2.6) {
    return this.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false }));
  }

  // ------------------------------------------------ building it

  makeSky() {
    const [top, low] = this.theme.sky;
    const g = this.keep(new THREE.SphereGeometry(90, 32, 16));
    const colors = [];
    const a = new THREE.Color(top);
    const b = new THREE.Color(low);
    const c = new THREE.Color();
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = Math.max(0, Math.min(1, pos.getY(i) / 50 + 0.15));
      c.copy(b).lerp(a, k);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const m = this.keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    const dome = new THREE.Mesh(g, m);
    dome.renderOrder = -10;
    this.group.add(dome);
    if (this.theme.night) {
      // Stars.
      const n = 500;
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const u = Math.random() * Math.PI * 2;
        const v = Math.random() * 0.9 + 0.05;
        p.set([Math.cos(u) * Math.cos(v) * 80, Math.sin(v) * 80, Math.sin(u) * Math.cos(v) * 80], i * 3);
      }
      const sg = this.keep(new THREE.BufferGeometry());
      sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const sm = this.keep(new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, sizeAttenuation: true, fog: false }));
      this.group.add(new THREE.Points(sg, sm));
    }
  }

  makeGround() {
    const g = this.keep(new THREE.CircleGeometry(70, 48));
    g.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(g, toon(this.theme.ground));
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  makeStage() {
    const t = this.theme;
    const stage = new THREE.Group();
    // The boards, and a lip of light along the front.
    stage.add(mesh(roundedBox(20, FLOOR, 11, 0.15), toon(t.stage), 0, FLOOR / 2, -1.5));
    stage.add(mesh(roundedBox(20.4, 0.18, 0.35, 0.06), toon(t.trim), 0, FLOOR - 0.05, 4.05));
    // The boss's riser at the back.
    stage.add(mesh(cylinder(2.6, 2.9, RISER, 32), toon(t.trim), 0, FLOOR + RISER / 2, -6.2));
    stage.add(mesh(cylinder(2.7, 2.7, 0.12, 32), toon(t.stage), 0, FLOOR + RISER, -6.2));
    // Lights along the front edge.
    this.bulbs = [];
    for (let i = 0; i < 17; i++) {
      const b = mesh(sphere(), this.glow(t.lights[i % t.lights.length]), -9.6 + i * 1.2, FLOOR - 0.1, 4.3, 0.13);
      stage.add(b);
      this.bulbs.push(b);
    }
    // Speakers either side.
    for (const s of [-1, 1]) {
      stage.add(mesh(roundedBox(1.6, 3.2, 1.3, 0.12), toon('#222033'), s * 10.6, FLOOR + 1.6, 0.6));
      for (const y of [0.9, 2.2]) {
        const cone1 = mesh(cylinder(0.5, 0.5, 0.1, 24), toon('#4a4860'), s * 10.6, FLOOR + y, 1.27);
        cone1.rotation.x = Math.PI / 2;
        stage.add(cone1);
      }
    }
    this.speakers = stage.children.slice(-6);
    this.group.add(stage);
    this.stage = stage;
  }

  makeScenery() {
    const g = new THREE.Group();
    const k = this.key;
    if (k === 'bongo') {
      // The sea behind, palms, the sun and torches.
      const sea = mesh(this.keep(new THREE.CircleGeometry(80, 40, 0, Math.PI)), toon('#1fb5d9'), 0, 0.03, -14);
      sea.rotation.x = -Math.PI / 2;
      g.add(sea);
      for (const [x, z, s] of [[-14, -6, 1.1], [-17, 2, 1.3], [-12, -12, 0.9], [14, -7, 1.2], [18, 1, 1.0], [12, -13, 1.1], [-22, -3, 1.2], [23, -4, 1.3]]) g.add(palm(x, z, s));
      g.add(mesh(sphere(), this.keep(new THREE.MeshBasicMaterial({ color: '#fff2b0', fog: false })), 24, 30, -70, 7));
      for (const x of [-9.4, 9.4]) g.add(torch(x, -6.4, this.glow('#ff9a3c', 2.2)));
    } else if (k === 'whistle') {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const r = 20 + (i % 3) * 4;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r - 4;
        if (z > 8) continue;
        g.add(pine(x, z, 1 + (i % 4) * 0.25));
      }
      // An arch of branches over the stage, with lanterns.
      for (const s of [-1, 1]) g.add(mesh(cylinder(0.45, 0.6, 9, 12), toon('#6b4423'), s * 9.5, 4.5, -3));
      const arch = mesh(torus(9.5, 0.45, Math.PI), toon('#6b4423'), 0, 9, -3);
      g.add(arch);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.12 + i * 0.127);
        g.add(mesh(sphere(), this.glow(['#ffd27a', '#ff9ec8', '#a8ff8f'][i % 3]), Math.cos(a) * 9.5, 9 + Math.sin(a) * 9.5 - 0.9, -3, 0.35));
      }
    } else if (k === 'oompah') {
      // The bandstand's roof on its posts, houses round the square, bunting.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        g.add(mesh(cylinder(0.18, 0.2, 7, 10), toon('#efe6d6'), Math.cos(a) * 9.2, FLOOR + 3.5, Math.sin(a) * 5.8 - 1.5));
      }
      const roof = mesh(cone(11, 3.4, 8), toon('#d1352f'), 0, FLOOR + 8.6, -1.5, 1, 1, 0.64);
      roof.rotation.y = Math.PI / 8;
      g.add(roof);
      g.add(mesh(cylinder(11.1, 11.1, 0.5, 8), toon('#efe6d6'), 0, FLOOR + 6.95, -1.5, 1, 1, 0.64));
      const colors = ['#ffd6a5', '#bde0fe', '#ffc8dd', '#caffbf', '#fdffb6'];
      for (let i = 0; i < 9; i++) {
        const x = -24 + i * 6;
        const z = -16 - (i % 2) * 3;
        g.add(mesh(roundedBox(5, 7 + (i % 3), 5, 0.2), toon(colors[i % colors.length]), x, 3.5 + (i % 3) / 2, z));
        const r = mesh(cone(3.9, 3, 4), toon('#7a3b2e'), x, 8.5 + (i % 3), z);
        r.rotation.y = Math.PI / 4;
        g.add(r);
      }
      for (let i = 0; i < 24; i++) {
        const x = -11 + i;
        const flag = mesh(cone(0.3, 0.6, 3), toon(['#d1352f', '#ffffff', '#3a73d8'][i % 3]), x, FLOOR + 6.3 - Math.sin((i / 23) * Math.PI) * 0.6, 4.2);
        flag.rotation.x = Math.PI;
        g.add(flag);
      }
    } else if (k === 'disco') {
      // A mirror ball, neon hoops and the Earth in the sky; craters about.
      const ballM = this.keep(new THREE.MeshStandardMaterial({ color: '#d8d8f0', metalness: 1, roughness: 0.18, flatShading: true, emissive: '#3a3060' }));
      this.ball = new THREE.Mesh(this.keep(new THREE.IcosahedronGeometry(1.6, 2)), ballM);
      this.ball.position.set(0, 10.5, -1);
      g.add(this.ball);
      g.add(mesh(cylinder(0.03, 0.03, 4, 6), toon('#888899'), 0, 14, -1));
      this.hoops = [];
      for (let i = 0; i < 4; i++) {
        const hoop = mesh(torus(9 + i * 1.4, 0.12), this.glow(this.theme.lights[i], 1.8), 0, FLOOR, -4 - i * 2.2);
        g.add(hoop);
        this.hoops.push(hoop);
      }
      g.add(mesh(sphere(), toon('#3a7bd5'), -26, 26, -60, 6));
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const r = 16 + (i % 5) * 4;
        const c = mesh(cylinder(1.4 + (i % 3) * 0.6, 1.8 + (i % 3) * 0.6, 0.2, 20), toon('#8d8ca3'), Math.cos(a) * r, 0.05, Math.sin(a) * r - 6);
        g.add(c);
      }
      // The floor of the stage lights up, square by square.
      this.tiles = [];
      for (let ix = 0; ix < 10; ix++) {
        for (let iz = 0; iz < 5; iz++) {
          const m = this.keep(new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false }));
          const tile = mesh(roundedBox(1.85, 0.06, 1.85, 0.05), m, -9 + ix * 2, FLOOR + 0.03, -5.4 + iz * 2);
          g.add(tile);
          this.tiles.push({ tile, m, ix, iz });
        }
      }
    } else {
      // Humdrum Hall: the great organ's pipes, columns, curtains, chandeliers.
      g.add(mesh(roundedBox(40, 22, 1, 0.2), toon('#3b2a3f'), 0, 11, -14));
      for (let i = 0; i < 21; i++) {
        const x = (i - 10) * 1.05;
        const hgt = 5 + (10 - Math.abs(i - 10)) * 0.7;
        g.add(mesh(cylinder(0.38, 0.38, hgt, 14), toon('#d4af5a'), x, FLOOR + 3 + hgt / 2, -11));
        g.add(mesh(cone(0.38, 0.5, 14), toon('#d4af5a'), x, FLOOR + 3 - 0.25, -11, 1, -1, 1));
      }
      g.add(mesh(roundedBox(9, 3, 2.2, 0.15), toon('#4a2a1a'), 0, FLOOR + 1.5, -9.6));
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) g.add(mesh(cylinder(0.9, 1, 18, 16), toon('#d9d0c8'), s * (13 + i * 5), 9, -10 + i * 3));
        for (let i = 0; i < 6; i++) g.add(mesh(roundedBox(0.7, 14, 0.5, 0.2), toon('#8e1b2e'), s * (10.6 + i * 0.55), 8.5, -8 + (i % 2) * 0.25));
      }
      this.chandeliers = [];
      for (const x of [-9, 9]) {
        const c = new THREE.Group();
        c.add(mesh(torus(1.2, 0.08), toon('#d4af5a'), 0, 0, 0));
        c.children[0].rotation.x = Math.PI / 2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          c.add(mesh(sphere(), this.glow('#ffe9b0', 3), Math.cos(a) * 1.2, 0.25, Math.sin(a) * 1.2, 0.16));
        }
        c.position.set(x, 12, 0);
        g.add(c);
        this.chandeliers.push(c);
      }
    }
    this.group.add(g);
  }

  // Beams of light from up over the stage, swinging to the beat.
  makeLights() {
    const t = this.theme;
    this.beams = [];
    const geo = this.keep(new THREE.ConeGeometry(1.6, 12, 24, 1, true));
    geo.translate(0, -6, 0);
    for (let i = 0; i < 6; i++) {
      const m = this.keep(new THREE.MeshBasicMaterial({ color: t.lights[i % t.lights.length], transparent: true, opacity: t.night ? 0.16 : 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
      const beam = new THREE.Mesh(geo, m);
      const x = -8 + i * 3.2;
      beam.position.set(x, 13, -1);
      beam.userData = { x, side: i % 2 ? 1 : -1, m, base: m.opacity };
      this.group.add(beam);
      this.beams.push(beam);
    }
  }

  makeBand() {
    const band = [];
    const t = this.theme;
    const at = [[-6.5, -3.6], [6.5, -3.6], [-3.6, -5.6]];
    t.band.forEach((type, i) => {
      const c = new CritterModel(type, 3 + i * 7, 'sunny');
      c.group.scale.setScalar(Math.min(3.2, 1.6 / Math.max(0.3, c.height ?? 0.6)));
      c.group.position.set(at[i][0], FLOOR, at[i][1]);
      c.group.rotation.y = Math.atan2(-at[i][0] * 0.3, 6);
      this.group.add(c.group);
      // Its instrument, in front of it.
      const inst = instrument(this.key, i);
      inst.position.set(at[i][0], FLOOR, at[i][1] + 0.9);
      this.group.add(inst);
      band.push({ c, base: c.group.position.y, phase: i * 0.7 });
    });
    return band;
  }

  // The audience, on the sand in front of the stage either side of the
  // middle (where the notes' road is), facing the band.
  makeCrowd() {
    const crowd = [];
    const t = this.theme;
    let id = 1;
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 4; k++) {
          const type = t.crowd[(id * 3 + row) % t.crowd.length];
          const c = new CritterModel(type, id++, 'sunny');
          c.group.scale.setScalar(Math.min(2.6, (1.05 + (id % 3) * 0.1) / Math.max(0.3, c.height ?? 0.6)));
          const x = side * (4.4 + k * 1.5 + (row % 2) * 0.7 + row * 0.3);
          const z = 6.2 + row * 1.5;
          c.group.position.set(x, 0, z);
          c.group.rotation.y = Math.PI + Math.atan2(x, z + 2) * 0.6;
          this.group.add(c.group);
          crowd.push({ c, x, z, phase: Math.random() * Math.PI * 2, hop: 0.12 + Math.random() * 0.12 });
        }
      }
    }
    return crowd;
  }

  // ------------------------------------------------ where everyone stands

  // Where the i-th of n players stands, in world coordinates: either side
  // of the road the notes come down (it hides the middle), facing out.
  spot(i, n) {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2);
    const row = Math.floor(k / 3);
    const x = MID.x + side * (5.2 + (k % 3) * 1.6 + row * 0.8);
    const z = MID.z + 2.4 - row * 1.6;
    void n;
    return { x, y: FLOOR, z, yaw: -side * 0.35 };
  }

  // Over the boss's head, and its middle, in the world (boss-voice.js: where
  // its words are said).
  bossTop() {
    const b = this.boss;
    const g = b.group;
    const tall = b.top * g.scale.y;
    const x = MID.x + g.position.x;
    const z = MID.z + g.position.z;
    return { x, y: g.position.y + tall + 0.5, z, mid: { x, y: g.position.y + tall * 0.5, z } };
  }

  // ------------------------------------------------ what happens

  song() {
    this.downAt = -1;
    this.boss.group.visible = true;
    this.boss.group.scale.setScalar(this.boss.size);
  }

  hit(grade, combo) {
    if (grade < 3) this.energy = Math.min(1, this.energy + 0.04);
    void combo;
  }

  cheer(ok) {
    this.cheerAt = this.time;
    this.cheerOk = ok;
  }

  bossHit() {
    this.hitAt = this.time;
  }

  bossHeal() {
    this.healAt = this.time;
  }

  bossDown() {
    this.downAt = this.time;
    this.cheer(true);
  }

  // ------------------------------------------------ each frame

  // state: gig-game.js viewState; camera: the renderer's.
  frame(dt, state, camera) {
    this.time += dt;
    const t = this.time;
    const phase = state.playing ? state.phase : (t * 1.6) % 1;
    const pulse = Math.pow(1 - phase, 3);
    this.energy = Math.max(state.energy * 0.8, this.energy - dt * 0.15);
    const e = 0.4 + this.energy * 0.6;
    // The camera, swaying a little with the music.
    const sway = state.playing ? Math.sin(t * 0.5) * 0.35 : Math.sin(t * 0.2) * 0.6;
    camera.position.set(MID.x + EYE.x + sway, EYE.y + pulse * 0.04, MID.z + EYE.z);
    camera.lookAt(MID.x + AIM.x + sway * 0.3, AIM.y, MID.z + AIM.z);
    // Lights.
    for (const [i, b] of this.bulbs.entries()) b.scale.setScalar(0.11 + 0.06 * (((i + Math.floor(t * 4)) % 3 === 0 ? 1 : 0) * pulse + pulse * 0.5));
    for (const [i, beam] of this.beams.entries()) {
      const u = beam.userData;
      beam.rotation.z = Math.sin(t * (0.8 + i * 0.13) + i) * 0.45 * u.side;
      beam.rotation.x = Math.cos(t * 0.6 + i * 1.3) * 0.25 - 0.1;
      u.m.opacity = u.base * (0.5 + 0.9 * e * (0.5 + pulse * 0.8));
    }
    for (const s of this.speakers ?? []) s.scale.setScalar(1 + pulse * 0.04 * e);
    if (this.ball) this.ball.rotation.y += dt * 0.8;
    if (this.hoops) for (const [i, h] of this.hoops.entries()) h.scale.setScalar(1 + (i % 2 ? pulse : 1 - pulse) * 0.03);
    if (this.tiles) {
      const beatN = Math.floor(t * 2);
      for (const { m, ix, iz } of this.tiles) {
        const on = (ix + iz + beatN) % 3 === 0;
        m.color.set(on ? this.theme.lights[(ix + beatN) % 4] : '#140f30');
        if (on) m.color.multiplyScalar(0.8 + pulse * 1.6);
      }
    }
    for (const c of this.chandeliers ?? []) c.rotation.y += dt * 0.1;
    // The chests' lids, as one opens.
    const now = performance.now() / 1000;
    for (const c of this.chestsAt.values()) c.model.userData.tick?.(now);
    // The band and the crowd, bouncing.
    for (const b of this.band) {
      b.c.update(dt, 'idle', false);
      b.c.group.position.y = b.base + Math.abs(Math.sin((phase + b.phase) * Math.PI)) * 0.15 * (state.playing ? 1 : 0.3);
    }
    const cheering = t - this.cheerAt < 2.5;
    for (const m of this.crowd) {
      m.c.update(dt, cheering && this.cheerOk ? 'happy' : 'idle', false);
      const hop = cheering && this.cheerOk ? Math.abs(Math.sin(t * 9 + m.phase)) * 0.6 : Math.abs(Math.sin((phase + m.phase / 6) * Math.PI)) * m.hop * (state.playing ? 1 : 0.4);
      m.c.group.position.y = hop;
    }
    this.frameBoss(dt, state, phase, pulse);
  }

  frameBoss(dt, state, phase, pulse) {
    const b = this.boss;
    const g = b.group;
    const t = this.time;
    b.critter?.update(dt, 'idle', false);
    if (this.downAt >= 0) {
      // Won over: a spin and a happy hop, then off it goes, small.
      const k = t - this.downAt;
      g.rotation.y = k * 6;
      g.position.y = FLOOR + RISER + Math.abs(Math.sin(k * 5)) * 1.2;
      g.scale.setScalar(b.size * Math.max(0.35, 1 - k * 0.25));
      return;
    }
    const busy = state.calling ? 1 : 0.35;
    g.position.y = FLOOR + RISER + Math.abs(Math.sin(phase * Math.PI)) * 0.25 * busy;
    g.rotation.y = Math.sin(t * (state.calling ? 3 : 0.8)) * 0.25 * busy;
    const hurt = t - this.hitAt < 0.25 ? 1 - (t - this.hitAt) / 0.25 : 0;
    g.rotation.x = -hurt * 0.3;
    const healed = t - this.healAt < 0.6 ? Math.sin(((t - this.healAt) / 0.6) * Math.PI) : 0;
    g.scale.setScalar(b.size * (1 + pulse * 0.04 * busy + healed * 0.12));
    b.animate?.(t, state, phase);
  }
}

// ------------------------------------------------ props

// A palm, its trunk leaning out in a gentle curve, ringed light and dark.
function palm(x, z, s) {
  const g = new THREE.Group();
  const lean = (k) => k * k * 1.4;
  const N = 10;
  for (let i = 0; i < N; i++) {
    const k0 = i / N;
    const k1 = (i + 1) / N;
    const seg = mesh(cylinder(0.3 - k1 * 0.08, 0.34 - k0 * 0.08, 0.86, 10), toon(i % 2 ? '#a0703e' : '#8b5e34'), (lean(k0) + lean(k1)) / 2, ((k0 + k1) / 2) * 8, 0);
    seg.rotation.z = -Math.atan2(lean(k1) - lean(k0), 0.8);
    g.add(seg);
  }
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(sphere(), toon(i % 2 ? '#2f9e44' : '#3fb950'), 0, 0, 0, 1.9, 0.12, 0.5);
    const a = (i / 7) * Math.PI * 2;
    leaf.position.set(1.4 + Math.cos(a) * 1.4, 8, Math.sin(a) * 1.4);
    leaf.rotation.set(0, -a, -0.45);
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  return g;
}

function pine(x, z, s) {
  const g = new THREE.Group();
  g.add(mesh(cylinder(0.35, 0.45, 2, 10), toon('#6b4423'), 0, 1, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(cone(2.4 - i * 0.6, 2.8, 12), toon(['#2d6a4f', '#40916c', '#52b788'][i]), 0, 2.6 + i * 1.6, 0));
  g.position.set(x, 0, z);
  g.scale.setScalar(s * 1.4);
  return g;
}

function torch(x, z, flame) {
  const g = new THREE.Group();
  g.add(mesh(cylinder(0.12, 0.16, 3, 8), toon('#6b4423'), 0, 1.5, 0));
  g.add(mesh(sphere(), flame, 0, 3.25, 0, 0.32, 0.5, 0.32));
  g.position.set(x, 0, z);
  return g;
}

// What a band critter plays: drums on the beach, a fiddle in the woods,
// horns in the square, keys on the moon, a cello in the hall.
function instrument(key, i) {
  const g = new THREE.Group();
  if (key === 'bongo') {
    g.add(mesh(cylinder(0.55, 0.45, 0.9, 20), toon('#c0c4cc'), 0, 0.45, 0));
    g.add(mesh(cylinder(0.56, 0.56, 0.05, 20), toon('#e9ecef'), 0, 0.92, 0));
  } else if (key === 'whistle') {
    const f = mesh(roundedBox(0.4, 0.9, 0.15, 0.1), toon('#9c5a2a'), 0.1, 1.0, 0);
    f.rotation.z = 0.5;
    g.add(f);
  } else if (key === 'oompah') {
    const bell = mesh(cone(0.35, 0.9, 16), toon('#e0b13c'), 0, 1.2, 0);
    bell.rotation.x = Math.PI / 2;
    g.add(bell);
  } else if (key === 'disco') {
    g.add(mesh(roundedBox(1.4, 0.15, 0.5, 0.05), toon(['#ff4fd8', '#4cf2ff', '#fff04c'][i % 3], { emissive: 0.4 }), 0, 0.95, 0));
  } else {
    g.add(mesh(roundedBox(0.5, 1.3, 0.3, 0.15), toon('#7a3e1c'), 0, 0.8, 0));
  }
  return g;
}

// ------------------------------------------------ the bosses

// (A chest's opening is played by a cell: one of its own, which no block is in.)
const chestCell = (i) => [i, -8000, 0];

// Each chapter's boss, up at the back: { group, size, animate }. (Also on
// their own in Melody Isle's films: scripts/films/stage.js bandleader.)
export function makeBoss(key) {
  const group = new THREE.Group();
  // (top: how tall it stands, before size.)
  const out = { group, size: 1.35, animate: null, critter: null, top: 4 };
  if (key === 'bongo') {
    // Big Bongo: a great monkey behind two bongo drums.
    const c = new CritterModel('monkey', 1, 'sunny');
    c.group.scale.setScalar(5.2);
    group.add(c.group);
    out.critter = c;
    out.top = (c.height ?? 0.7) * 5.2;
    const drums = new THREE.Group();
    for (const s of [-1, 1]) {
      drums.add(mesh(cylinder(0.5 + (s > 0 ? 0.08 : 0), 0.42, 1.1, 20), toon('#b5651d'), s * 0.62, 0.55, 1.3));
      drums.add(mesh(cylinder(0.52 + (s > 0 ? 0.08 : 0), 0.52 + (s > 0 ? 0.08 : 0), 0.05, 20), toon('#f3e5c0'), s * 0.62, 1.12, 1.3));
    }
    group.add(drums);
    out.animate = (t, state, phase) => {
      drums.scale.y = 1 - Math.pow(1 - phase, 6) * 0.08 * (state.calling ? 1 : 0.3);
    };
  } else if (key === 'hoot') {
    // Professor Hoot: an owl with a baton.
    const c = new CritterModel('owl', 2, 'sunny');
    c.group.scale.setScalar(5);
    group.add(c.group);
    out.critter = c;
    out.top = (c.height ?? 0.6) * 5;
    const baton = mesh(cylinder(0.03, 0.03, 1.4, 6), toon('#ffffff'), 1.3, 2.4, 0.6);
    baton.rotation.z = -0.8;
    group.add(baton);
    out.animate = (t, state) => {
      baton.rotation.z = -0.8 + Math.sin(t * (state.calling ? 9 : 2)) * 0.5;
    };
  } else if (key === 'oompah') {
    // Sergeant Oompah: a walrus with a tuba.
    const c = new CritterModel('seal', 3, 'sunny');
    c.group.scale.setScalar(5);
    group.add(c.group);
    out.critter = c;
    out.top = (c.height ?? 0.5) * 5;
    for (const s of [-1, 1]) {
      const tusk = mesh(cone(0.07, 0.6, 8), toon('#fffaf0'), s * 0.18, 1.05, 1.25);
      tusk.rotation.x = Math.PI;
      group.add(tusk);
    }
    const tuba = new THREE.Group();
    tuba.add(mesh(torus(0.55, 0.14), toon('#e0b13c'), 0, 0, 0));
    const bell = mesh(cone(0.6, 0.9, 20, true), toon('#e0b13c'), 0.4, 0.85, 0);
    tuba.add(bell);
    tuba.position.set(1.3, 1.3, 0.8);
    group.add(tuba);
    out.animate = (t, state, phase) => {
      tuba.scale.setScalar(1 + (state.calling ? Math.pow(1 - phase, 4) * 0.12 : 0));
    };
  } else if (key === 'static') {
    // DJ Static: a robot at his decks.
    out.top = 3.8;
    const body = toon('#b8c0cc');
    group.add(mesh(roundedBox(1.6, 1.8, 1.1, 0.2), body, 0, 1.6, 0));
    const head = new THREE.Group();
    head.add(mesh(roundedBox(1.3, 1, 1, 0.2), body, 0, 0, 0));
    const visor = new THREE.MeshBasicMaterial({ color: new THREE.Color('#4cf2ff').multiplyScalar(2), toneMapped: false });
    head.add(mesh(roundedBox(1.0, 0.32, 0.1, 0.05), visor, 0, 0.05, 0.5));
    head.add(mesh(cylinder(0.03, 0.03, 0.6, 6), toon('#666677'), 0, 0.75, 0));
    head.add(mesh(sphere(), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4fd8').multiplyScalar(2.4), toneMapped: false }), 0, 1.08, 0, 0.12));
    for (const s of [-1, 1]) head.add(mesh(cylinder(0.3, 0.3, 0.25, 16), toon('#333344'), s * 0.7, 0, 0, 1, 1, 1).rotateZ(Math.PI / 2));
    head.position.set(0, 3.1, 0);
    group.add(head);
    for (const s of [-1, 1]) group.add(mesh(cylinder(0.14, 0.14, 1.3, 8), body, s * 1.0, 1.7, 0.3).rotateX(-0.9));
    const desk = mesh(roundedBox(3.2, 1.2, 1.1, 0.1), toon('#26203f'), 0, 0.6, 1.4);
    group.add(desk);
    const discs = [];
    for (const s of [-1, 1]) {
      const d = mesh(cylinder(0.45, 0.45, 0.06, 24), toon('#111111'), s * 0.8, 1.24, 1.4);
      group.add(d);
      discs.push(d);
    }
    out.animate = (t, state, phase) => {
      for (const d of discs) d.rotation.y += state.calling ? 0.3 : 0.08;
      visor.color.set(state.calling ? (Math.floor(t * 8) % 2 ? '#ff4fd8' : '#4cf2ff') : '#4cf2ff').multiplyScalar(2);
      head.rotation.z = Math.sin(phase * Math.PI * 2) * 0.12 * (state.calling ? 1 : 0.3);
    };
  } else {
    // Lord Humdrum: tall, grey and gloomy, in a top hat, at the organ.
    out.top = 4.7;
    const coat = toon('#3c2f4a');
    group.add(mesh(cone(1.1, 3.2, 20), coat, 0, 1.6, 0));
    const head = new THREE.Group();
    head.add(mesh(sphere(), toon('#e8dccb'), 0, 0, 0, 0.55, 0.62, 0.55));
    head.add(mesh(cone(0.09, 0.5, 8), toon('#e0c8b0'), 0, -0.05, 0.62).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) head.add(mesh(sphere(), toon('#111111'), s * 0.2, 0.1, 0.47, 0.07));
    head.add(mesh(cylinder(0.7, 0.7, 0.06, 24), toon('#1a1420'), 0, 0.5, 0));
    head.add(mesh(cylinder(0.42, 0.45, 0.9, 24), toon('#1a1420'), 0, 0.98, 0));
    head.add(mesh(cylinder(0.46, 0.46, 0.16, 24), toon('#7a2340'), 0, 0.62, 0));
    head.position.set(0, 3.6, 0);
    group.add(head);
    const arms = [];
    for (const s of [-1, 1]) {
      const arm = mesh(cylinder(0.14, 0.16, 1.5, 10), coat, s * 0.8, 2.4, 0.5);
      arm.rotation.x = -1.1;
      group.add(arm);
      arms.push(arm);
    }
    group.add(mesh(roundedBox(3.4, 1.1, 1, 0.1), toon('#4a2a1a'), 0, 1.2, 1.5));
    group.add(mesh(roundedBox(3, 0.1, 0.5, 0.03), toon('#f5f0e6'), 0, 1.8, 1.4));
    out.animate = (t, state, phase) => {
      arms.forEach((a, i) => (a.rotation.x = -1.1 + (state.calling ? Math.sin(t * 10 + i * 2) * 0.15 : 0)));
      head.rotation.z = Math.sin(t * 0.7) * 0.06 + (state.calling ? Math.sin(phase * Math.PI * 2) * 0.08 : 0);
    };
  }
  return out;
}
