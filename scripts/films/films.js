// Adventure Isle's films, shot by shot (stage.js shoots them, score.js makes
// their music, make-films.mjs puts them together). The first episode's:
//
// - The intro, played the first time you come to the isle: the Star shining
//   on the lighthouse over a happy isle, King Grumble stealing it in a storm
//   and breaking it into twelve Star Shards, his eleven captains each in their
//   lair with one, the last shard with him on Gloom Rock, and a little boat
//   washed up on the beach in the storm: you and your friends.
// - The ending, played when King Grumble is popped once and for all on the
//   last stage: the shards flying home, the Star whole again, the whole isle
//   cheering, the captains friends now, fireworks, the credits — and King
//   Grumble already puffing himself up again for the next journey.
//
// And the second episode's (intro2, ending2):
//
// - Its intro, played the first time you come to it: a rainbow over the happy
//   isle, Queen Grizzle floating down under her great grey umbrella, catching
//   the rainbow in it and shaking its seven colours out into seven jars, her
//   six helpers each in its lair with one, the last with her in Castle Drab,
//   and you and your friends at the foot of the Tulip Fields.
// - Its ending, played when Queen Grizzle is popped on its last stage: the
//   colours flying up into the sky, the rainbow whole again, everyone on the
//   beach under it, the credits — and Queen Grizzle floating home, having to
//   say it looks rather nice, and the story going on.
//
// And the third episode's (intro3, ending3), on the Wild Isle, drawn as the
// real thing (render/real.js): Old Murk and the five Sunstones (see intro3
// and ending3 below). And the fourth's (intro4, ending4): Jinx the Magpie and
// the five Golden Bells, on his Puzzle Isles (see below). And the fifth's
// (intro5, ending5): Baron Bluster, his Cloud Blanket and the five Sky
// Lanterns of Toon Isle, drawn as a cartoon (render/cartoon.js). And the
// sixth's (intro6, ending6): the Night Mare and the five Sweet Dreams of the
// Land of Nod, where there is no island at all (shared/nod/worlds); the
// seventh's (intro7, ending7): Count Inkblot and the five Happy Endings of the
// Storybook, as flat as its pages (shared/book); the eighth's (intro8,
// ending8): Gloomwing and the five Heartstones of the Lost Kingdom; and the
// ninth's (intro9, ending9): Lord Humdrum and the five Golden Notes of
// Melody Isle, on its concert stages (render/gig/view.js).
import { BOSSES } from '/js/shared/bosses.js';
import { questIcon } from '/js/shared/isle-quests.js';
import { BATTLE_ICONS } from '/js/shared/isle-battles.js';
import { Lanes } from '/js/gig/lanes.js';
import { arrange } from '/js/shared/gig/band.js';
import { chart } from '/js/shared/gig/chart.js';
import { CHAPTERS, RAINBOW } from '/js/shared/isle-story.js';
import { soulOf } from '/js/shared/souls.js';
import { laneAt } from '/js/shared/nod/attacks.js';
import { NOD_BOSSES } from '/js/shared/nod/bosses.js';
import { add as plus, cross, flatUnit, sub, turn, unit } from '/js/shared/nod/shape.js';
import { ANIM, B, bandleader, bookOf, critter, dreamOf, fright, H, halo, isle, kid, monster, nameCard, NightLight, prop, reel, renderer, roll, star, THREE, titleCard, toon, voiced, W } from './stage.js';

const SEA = 20;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// Where something stands on a column: just over its top (not a tree's).
function groundY(world, x, z) {
  for (let y = world.H - 2; y > 0; y--) {
    const id = world.get(Math.floor(x), y, Math.floor(z));
    if (B.SOLID[id] && !B.TREE_PART[id]) return y + 1;
  }
  return SEA + 1;
}

// A camera moving through keys, each { t, pos, look, fov }, eased between.
function keys(list) {
  return (t) => {
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1].t) i++;
    const a = list[i];
    const b = list[Math.min(i + 1, list.length - 1)];
    const k = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 0;
    return { pos: mix(a.pos, b.pos, k), look: mix(a.look, b.look, k), fov: lerp(a.fov ?? 50, b.fov ?? 50, k), ...(a.up ? { up: mix(a.up, b.up ?? a.up, k) } : {}) };
  };
}

// A camera going round (cx, cy, cz), r away and up high, from angle a0 to a1.
function orbit([cx, cy, cz], r, high, a0, a1, dur, fov = 50) {
  return (t) => {
    const a = lerp(a0, a1, t / dur);
    return { pos: [cx + Math.sin(a) * r, cy + high, cz + Math.cos(a) * r], look: [cx, cy, cz], fov };
  };
}

// The yaw that turns something at (x, z) to face `pos` (a camera's, say):
// models face +z at yaw 0.
const towards = (pos, x, z) => Math.atan2(pos[0] - x, pos[2] - z);
// From yaw a to yaw b, k of the way, the short way round.
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// (dx, dz) a step long.
const flat2 = (dx, dz) => {
  const d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d];
};

// Something to do once, the first frame at or past `at` in a shot.
function once(shot, key, t, at, fn) {
  shot.done ??= new Set();
  if (t < at || shot.done.has(key)) return;
  shot.done.add(key);
  fn();
}

// A bolt of lightning striking near (x, z), the island lit up.
function strike(world, x, z, cam) {
  renderer.sky.strike({ x: Math.floor(x), y: groundY(world, x, z) - 1, z: Math.floor(z) }, { x: cam[0], z: cam[2] });
}

const KIDS = [
  { animal: 'kid', skin: 'golden', hair: 'short', hairColor: 'brown', shirt: 0, hat: 'cap' },
  { animal: 'kid', skin: 'light', hair: 'pigtails', hairColor: 'black', shirt: 6, hat: 'none' },
  { animal: 'bunny', fur: 'white', shirt: 10, hat: 'flower' },
];

// The first episode's chapters (the second's come after them).
const STAR_CHAPTERS = CHAPTERS.filter((ch) => !ch.episode);

// The chapter's own time of day for its captain's shot.
const dayOf = (ch) => (ch.day === 'night' ? 0.02 : ch.key === 'ember' ? 0.72 : ch.key === 'hollow' ? 0.02 : 0.36);

// Shore (stage 1): the lighthouse, the village, the beach.
function shoreSpots(m) {
  const { world } = m;
  const top = groundY(world, 92, 20);
  return { world, light: [92.5, top, 20.5], gallery: top - 5, village: m.camps[0], spawn: world.spawn };
}

// ------------------------------------------------------------ the intro

// A camera made once the shot's lines are placed (its keys going by when they
// are said): make(shot) → a camera, made the first time it is needed.
function later(make) {
  let cam = null;
  return function (t) {
    cam ??= make(this);
    return cam(t);
  };
}

// The three of you, each with a voice of their own (cast.js).
const VOICE_OF = ['boy', 'girl', 'bunny'];
const hero = (i, act) => voiced(kid(KIDS[i], act), VOICE_OF[i]);

// What each of King Grumble's captains says, shown with its shard.
const CAPTAIN_SAYS = {
  clawbeard: 'Arr! Finders keepers!',
  puffcap: 'Shh! It’s mine now.',
  frostfang: 'Brrr! Hands off!',
  gumbo: 'Gumbo… likes… shiny!',
  scarabold: 'Halt! None shall pass!',
  bogmaw: 'Ribbit! Mine! Ribbit!',
  glimmershell: 'Come and get it… slowly.',
  baronboo: 'Boo! Ha ha ha!',
  moltok: 'Too hot to handle!',
  sprocket: 'Shard. Secured. Beep.',
  nimbus: 'Rumble rumble! Go away!',
};

// Villagers of the happy isle (not you: you come later, by boat).
const VILLAGERS = [
  { animal: 'pig', fur: 'pink', shirt: 4, hat: 'party' },
  { animal: 'fox', fur: 'orange', shirt: 9, hat: 'none' },
];

function intro() {
  const shore = isle(1);
  const happy = isle(1, { freed: true });
  const S = shoreSpots(shore);
  const L = S.light;
  const r = reel();

  // 1. Night over the sea, the Star shining on the lighthouse.
  r.add({
    name: 'night',
    dur: 7,
    world: shore,
    time: 0.03,
    cut: 'fade',
    speak: 0.9,
    lines: [
      ['teller', 'Far out in the sparkling sea lies Adventure Isle.'],
      ['teller', 'And high on its lighthouse shines the Star.', { gap: 0.5 }],
    ],
    setup() {
      const s = star(1.1);
      prop(s, (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
    },
    camera: keys([
      { t: 0, pos: [L[0] - 46, SEA + 5, L[2] - 52], look: [L[0], L[1] - 4, L[2]], fov: 46 },
      { t: 7, pos: [L[0] - 14, L[1] + 3, L[2] - 13], look: [L[0], L[1] + 1.5, L[2]], fov: 46 },
    ]),
  });

  // 2. A happy isle in the sunshine: the village, its animals and villagers
  // dancing, the lighthouse far off.
  r.add({
    name: 'village',
    dur: 7.5,
    world: happy,
    time: 0.38,
    cut: 'fade',
    lines: [['teller', 'The Star kept the whole isle happy and bright, from the sandy shore to the tallest mountain.']],
    setup() {
      const v = S.village;
      for (let i = 0; i < 6; i++) {
        const type = ['bunny', 'chick', 'sheep', 'bunny', 'chick', 'cow'][i];
        const a0 = i * 1.05;
        critter(type, (t) => {
          const a = a0 + t * 0.18 * (i % 2 ? 1 : -1);
          const x = v.x + Math.cos(a) * (4 + (i % 3));
          const z = v.z + Math.sin(a) * (4 + (i % 3));
          return { x, y: groundY(happy.world, x, z), z, yaw: a + Math.PI / 2, state: 'walk', moving: true };
        });
      }
      for (const [i, look] of VILLAGERS.entries()) kid(look, () => ({ x: v.x + 2 - i * 3, y: v.y, z: v.z + 3 - i, yaw: Math.PI - i * 0.6, emote: i ? 'clap' : 'dance' }));
    },
    camera: keys([
      { t: 0, pos: [S.village.x - 21, S.village.y + 17, S.village.z + 19], look: [S.village.x, S.village.y + 1, S.village.z], fov: 46 },
      { t: 5, pos: [S.village.x + 7, S.village.y + 18, S.village.z + 24], look: [S.village.x, S.village.y + 1.5, S.village.z], fov: 46 },
      { t: 7.5, pos: [S.village.x + 9, S.village.y + 21, S.village.z + 22], look: [L[0], L[1], L[2]], fov: 44 },
    ]),
  });

  // 3. A stormy night: King Grumble creeps up the lighthouse, grabs the Star
  // as the storyteller says who it is, gloats over it, and leaps off into the
  // dark with it.
  const kingStand = [L[0] + 1.5, L[1] - 0.6, L[2] - 0.9];
  const storm = r.add({
    name: 'storm',
    dur: 8,
    world: shore,
    time: 0.92,
    weather: 'storm',
    cut: 'flash',
    speak: 0.6,
    lines: [
      ['teller', 'Then, one stormy night, somebody very grumpy crept up the lighthouse…'],
      ['grumble', 'Hee hee! It’s mine! All mine!', { gap: 0.6 }],
      ['grumble', 'Off I go!', { gap: 0.35 }],
    ],
    hold: 2.6,
    keepCamera: true,
    marks: (s) => ({ grab: s.said[0].end - 0.4, leap: s.said[2].at }),
    setup(shot) {
      const { grab, leap } = shot.marks(shot);
      const s = star(1.1);
      prop(s, (t) => {
        // Grabbed, held up over his head, and off he goes with it.
        if (t < grab) return { x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 };
        const k = shot.king;
        return { x: k.x, y: k.y + 2.8, z: k.z, ry: t * 3, scale: 0.8 };
      });
      shot.king = { x: kingStand[0], y: kingStand[1], z: kingStand[2] };
      const king = monster('king', (t) => {
        const k = shot.king;
        if (t < 1.6) {
          // Climbing up over the gallery's rail.
          const u = ease(t / 1.6);
          Object.assign(k, { x: kingStand[0] + 3 * (1 - u), y: kingStand[1] - 6 * (1 - u) + Math.sin(u * Math.PI) * 2, z: kingStand[2] });
          return { ...k, yaw: -Math.PI / 2, state: 'hop', air: 1 - u };
        }
        if (t < leap) {
          Object.assign(k, { x: kingStand[0], y: kingStand[1], z: kingStand[2] });
          // (Tiptoeing round to it, then holding it up, delighted.)
          return { ...k, yaw: Math.atan2(L[0] - k.x, L[2] - k.z), state: t < grab ? 'idle' : 'giggle' };
        }
        // And away, leaping down off the lighthouse into the dark.
        const u = (t - leap) / 2.4;
        Object.assign(k, { x: kingStand[0] + u * 14, y: kingStand[1] + Math.sin(Math.min(1, u * 1.4) * Math.PI) * 4 - u * u * 18, z: kingStand[2] + u * 8 });
        return { ...k, yaw: Math.PI / 2, state: 'leap', air: 2 };
      });
      voiced(king, 'grumble');
    },
    fx(t) {
      const { grab, leap } = storm.marks(storm);
      once(storm, 'bolt1', t, 0.4, () => strike(shore.world, L[0] - 20, L[2] + 10, storm.camera(t).pos));
      once(storm, 'grab', t, grab, () => renderer.effects.sparkles(L[0], L[1] + 2.4, L[2], 40, ['#ffd84d', '#ffffff', '#ffe680']));
      once(storm, 'bolt2', t, grab + 0.1, () => strike(shore.world, L[0] + 12, L[2] + 16, storm.camera(t).pos));
      once(storm, 'bolt3', t, leap + 0.8, () => strike(shore.world, L[0] - 6, L[2] + 24, storm.camera(t).pos));
    },
    camera: later((shot) => {
      const { grab, leap } = shot.marks(shot);
      return keys([
        { t: 0, pos: [L[0] - 9, L[1] - 1, L[2] + 8], look: [L[0], L[1] - 2, L[2]], fov: 52 },
        { t: grab, pos: [L[0] - 7.5, L[1] + 0.2, L[2] + 6.5], look: [L[0] + 0.6, L[1] - 1, L[2] - 0.6], fov: 50 },
        // (In close on him while he gloats.)
        { t: leap - 0.2, pos: [L[0] - 4.2, L[1] + 2.2, L[2] + 3.8], look: [kingStand[0], kingStand[1] + 1.4, kingStand[2]], fov: 46 },
        { t: leap + 2.4, pos: [L[0] - 9, L[1] + 2, L[2] + 9], look: [L[0] + 8, L[1] - 8, L[2] + 6], fov: 52 },
      ]);
    }),
  });

  // 4. On the cliff top: no more shiny Star. He breaks it into twelve Star
  // Shards, and off they fly.
  const cliff = [84.5, groundY(shore.world, 84, 34), 34.5];
  const smash = r.add({
    name: 'break',
    dur: 6.5,
    world: shore,
    time: 0.95,
    weather: 'storm',
    cut: 'cut',
    speak: 0.3,
    lines: [
      ['grumble', 'No more shiny Star!'],
      ['teller', 'He broke it into twelve Star Shards, and gave them to his captains to keep, all over the isle.', { gap: 0.9 }],
    ],
    marks: (s) => ({ smash: s.said[0].end + 0.25 }),
    setup(shot) {
      const { smash: at } = shot.marks(shot);
      const whole = star(0.9);
      prop(whole, (t) => ({ x: cliff[0], y: cliff[1] + 3, z: cliff[2], ry: t * 2, scale: t < at ? 1 + Math.sin(t * 30) * 0.05 * t : 0.001, visible: t < at }));
      voiced(
        monster('king', (t) => ({ x: cliff[0], y: cliff[1], z: cliff[2], yaw: -2.6, state: t < at ? 'hurl' : 'giggle' })),
        'grumble',
      );
      for (let i = 0; i < 12; i++) {
        const s = star(0.32);
        const a = (i / 12) * Math.PI * 2;
        const up = 0.5 + (i % 3) * 0.35;
        prop(s, (t) => {
          const u = Math.max(0, t - at);
          return { x: cliff[0] + Math.cos(a) * u * 9, y: cliff[1] + 3 + u * (6 * up) + u * u * 0.6, z: cliff[2] + Math.sin(a) * u * 9, ry: t * 5, visible: t >= at };
        });
      }
    },
    fx(t) {
      const { smash: at } = smash.marks(smash);
      once(smash, 'break', t, at, () => {
        renderer.effects.sparkles(cliff[0], cliff[1] + 3, cliff[2], 80, ['#ffd84d', '#ffffff', '#ffe680', '#ff9a3d']);
        renderer.effects.bang(cliff[0], cliff[1] + 3, cliff[2]);
        renderer.sky.flash = 1;
      });
      if (t > at && t < at + 2.8) {
        for (let i = 0; i < 12; i += 3) {
          const a = (i / 12) * Math.PI * 2;
          const u = t - at;
          renderer.effects.add('sparkle', cliff[0] + Math.cos(a) * u * 9, cliff[1] + 3 + u * 4, cliff[2] + Math.sin(a) * u * 9, { size: 0.16, life: 0.6, vy: -0.5, color: '#ffe680' });
        }
      }
    },
    camera: keys([
      { t: 0, pos: [cliff[0] - 4.2, cliff[1] + 1, cliff[2] + 3.8], look: [cliff[0], cliff[1] + 2.4, cliff[2]], fov: 48 },
      { t: 6.5, pos: [cliff[0] - 9, cliff[1] + 1.5, cliff[2] + 9], look: [cliff[0], cliff[1] + 5, cliff[2]], fov: 56 },
    ]),
  });

  // 5. The captains, each in its lair with its shard, a bar of the music
  // each, and each with something to say about it.
  for (const [i, ch] of STAR_CHAPTERS.slice(0, 11).entries()) {
    const m = isle(i + 1);
    const lair = m.camps.at(-1);
    const c = [lair.x, lair.y, lair.z];
    const a0 = 0.6 + i * 0.9;
    const shot = r.add({
      name: `cap${i}`,
      dur: 2.5,
      fixed: true,
      world: m,
      time: dayOf(ch),
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.3,
      lines: [[ch.boss, CAPTAIN_SAYS[ch.boss], { max: 1.95 }]],
      setup() {
        const plan = BOSSES[ch.boss];
        const tall = plan.body.height;
        voiced(
          monster(ch.boss, (t) => ({ x: c[0], y: c[1] + 1, z: c[2], yaw: a0 + 0.3, state: t < 2.1 ? 'idle' : 'giggle' })),
          ch.boss,
        );
        prop(star(0.4), (t) => ({ x: c[0], y: c[1] + 1 + tall + 1.4 + Math.sin(t * 3) * 0.15, z: c[2], ry: t * 2 }));
      },
      camera: (t) => {
        const tall = BOSSES[ch.boss].body.height;
        return orbit([c[0], c[1] + 1 + tall * 0.55, c[2]], 5.6 + tall, 1.4, a0, a0 + 0.35, 2.5, 46)(t);
      },
    });
    r.over(nameCard(shot.start + 0.15, 2.2, `${BOSSES[ch.boss].icon} ${BOSSES[ch.boss].name}`, `${ch.icon} ${ch.name} · ${ch.lair}`, { top: true }));
  }

  // 6. The last shard, with King Grumble himself on Gloom Rock.
  const castle = isle(12);
  const throne = castle.camps.at(-1);
  r.add({
    name: 'throne',
    dur: 6,
    world: castle,
    time: 0.74,
    weather: 'cloudy',
    cut: 'flash',
    lines: [
      ['teller', 'The last shard, King Grumble kept for himself, high up on Gloom Rock.'],
      ['grumble', 'And nobody will ever, ever get them back! Hee hee hee!', { gap: 0.4 }],
    ],
    setup(shot) {
      const gloat = shot.said[1].at;
      voiced(
        monster('king', (t) => ({ x: throne.x, y: throne.y + 1, z: throne.z, yaw: 0.4, state: t < gloat ? 'idle' : 'giggle' })),
        'grumble',
      );
      prop(star(0.45), (t) => ({ x: throne.x, y: throne.y + 4.6 + Math.sin(t * 2) * 0.2, z: throne.z, ry: t * 1.5 }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        monster('knight', (t) => ({ x: throne.x + Math.sin(a) * 5, y: throne.y, z: throne.z + Math.cos(a) * 5, yaw: a + Math.PI, state: (t + i) % 1.4 < 0.7 ? 'hop' : 'idle', air: Math.abs(Math.sin((t + i) * 4.5)) * 0.3 }));
      }
    },
    camera: keys([
      { t: 0, pos: [throne.x + 4, throne.y + 11, throne.z + 9], look: [throne.x, throne.y + 2, throne.z], fov: 52 },
      { t: 6, pos: [throne.x + 2, throne.y + 2.4, throne.z + 7], look: [throne.x, throne.y + 2.4, throne.z], fov: 48 },
    ]),
  });

  // 7. That same night, a little boat tossed on the stormy sea, and the three
  // of you in it, holding on.
  const boatAt = [6.5, SEA + 0.75, 120.5];
  const boat = r.add({
    name: 'boat',
    dur: 7,
    world: shore,
    time: 0.94,
    weather: 'storm',
    cut: 'fade',
    lines: [
      ['teller', 'That same stormy night, a little boat was tossed this way and that, far out at sea…'],
      ['girl', 'Whoa! Hold on tight!', { gap: 0.35, pan: 0.15 }],
      ['boy', 'Here comes a big one!', { gap: 0.2, pan: -0.15 }],
    ],
    setup() {
      const roll = (t) => Math.sin(t * 2.1) * 0.22;
      const bob = (t) => Math.sin(t * 2.7) * 0.28;
      critter('boat', (t) => ({ x: boatAt[0] + t * 0.9, y: boatAt[1] + bob(t), z: boatAt[2] - t * 0.6, yaw: -0.9, roll: roll(t), pitch: Math.sin(t * 1.7) * 0.12 }));
      for (const i of [0, 1, 2]) {
        const off = (i - 1) * 0.55;
        hero(i, (t) => ({ x: boatAt[0] + t * 0.9 + Math.cos(-0.9) * off, y: boatAt[1] + bob(t) + 0.35, z: boatAt[2] - t * 0.6 + Math.sin(-0.9) * off, yaw: -0.9, anim: ANIM.sit }));
      }
    },
    fx(t) {
      once(boat, 'b1', t, 1.2, () => strike(shore.world, 30, 108, [boatAt[0], 0, boatAt[2]]));
      once(boat, 'b2', t, 4.6, () => strike(shore.world, 18, 96, [boatAt[0], 0, boatAt[2]]));
      if (Math.random() < 0.4) renderer.effects.splash(boatAt[0] + t * 0.9 + (Math.random() - 0.5) * 3, SEA + 1, boatAt[2] - t * 0.6 + (Math.random() - 0.5) * 3);
    },
    keepCamera: true,
    camera: (t) => ({ pos: [boatAt[0] + t * 0.9 - 3.4, SEA + 2.7 + Math.sin(t * 2.2) * 0.35, boatAt[2] - t * 0.6 + 3.6], look: [boatAt[0] + t * 0.9, SEA + 1.5, boatAt[2] - t * 0.6], fov: 44 }),
  });

  // 8. Morning on the beach: you, waking up, wondering where you are, seeing
  // the lighthouse dark far off — and off to win back the Star. The title.
  const sp = S.spawn;
  const morning = r.add({
    name: 'morning',
    dur: 10,
    world: shore,
    time: 0.29,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'In the morning, the boat lay on the beach… and out of it climbed… you!'],
      ['girl', 'Where are we?', { gap: 0.5 }],
      ['boy', 'Look! The lighthouse has gone dark!', { gap: 0.3 }],
      ['bunny', 'Let’s win back the Star, together!', { gap: 1.1 }],
      ['teller', 'The Star of Adventure Isle!', { gap: 0.6, quiet: true }],
    ],
    hold: 3.4,
    keepCamera: true,
    marks: (s) => ({ title: s.said[4].at - 0.2 }),
    setup(shot) {
      const [, where, look, go] = shot.said;
      const cam = [sp.x - 2, sp.y + 1.8, sp.z + 7];
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 1 + Math.abs(i - 1) * 0.6;
        // (Turning to the lighthouse when it is pointed out, and back.)
        hero(i, (t) => {
          const k = t < look.at ? 0 : t < go.at - 0.3 ? ease((t - look.at) / 0.5) : 1 - ease((t - go.at + 0.3) / 0.5);
          return { x, y: groundY(shore.world, x, z), z, yaw: turnTo(towards(cam, x, z), towards(L, x, z), k), emote: t < where.end ? 'surprise' : t < look.at ? 'wave' : t < go.at ? undefined : 'cheer', anim: ANIM.idle };
        });
      }
    },
    camera: later((shot) => {
      const [, , look, go] = shot.said;
      // (Behind them, the way they look, the lighthouse far off over them.)
      const away = flat2(L[0] - sp.x, L[2] - sp.z);
      return keys([
        { t: 0, pos: [sp.x - 2, sp.y + 1.8, sp.z + 7], look: [sp.x, sp.y + 1, sp.z + 1], fov: 46 },
        { t: look.at + 0.1, pos: [sp.x - 3, sp.y + 2.3, sp.z + 8], look: [sp.x, sp.y + 1.2, sp.z + 1], fov: 46 },
        // (Rising up behind them over the village's roofs, to see it.)
        { t: look.end + 0.1, pos: [sp.x - away[0] * 4, sp.y + 12, sp.z + 1.2 - away[1] * 4], look: [L[0], L[1] - 2, L[2]], fov: 26 },
        { t: go.at - 0.1, pos: [sp.x - away[0] * 4.5, sp.y + 13, sp.z + 1.2 - away[1] * 4.5], look: [L[0], L[1] - 1, L[2]], fov: 23 },
        { t: go.at + 0.7, pos: [sp.x - 2.5, sp.y + 2.2, sp.z + 7.5], look: [sp.x, sp.y + 1.2, sp.z + 1], fov: 46 },
        { t: go.end + 5, pos: [sp.x - 8, sp.y + 16, sp.z + 18], look: [L[0], L[1] - 6, L[2]], fov: 52 },
      ]);
    }),
  });
  const title = morning.start + morning.marks(morning).title;
  r.over(titleCard(title, morning.start + morning.dur - title - 0.2, 'The Star of Adventure Isle', 'Win back all twelve Star Shards — together!'));
  return r.done({ poster: title + 1.8 });
}

// ------------------------------------------------------------ the ending

// What the captains say, cheered up at last.
const CAPTAIN_CHEERS = {
  clawbeard: 'Arr! What a sparkle!',
  puffcap: 'Ooh, how bright!',
  gumbo: 'Gumbo… happy!',
  baronboo: 'Boo! What a lovely day!',
  sprocket: 'Happiness. Detected.',
  nimbus: 'Sunshine! How lovely!',
};

function ending() {
  const castle = isle(12, { freed: true });
  const happy = isle(1, { freed: true });
  const S = shoreSpots(happy);
  const L = S.light;
  const throne = castle.camps.at(-1);
  const r = reel();

  // 1. King Grumble, beaten, puffing up bigger and bigger — pop! The last
  // shard rises.
  const last = r.add({
    name: 'pop',
    dur: 6.5,
    world: castle,
    time: 0.7,
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['grumble', 'Oh no… oh no, no, no!'],
      ['girl', 'We did it!', { gap: 0.9, pan: -0.2 }],
      ['teller', 'King Grumble was beaten once and for all — and up rose the last Star Shard.', { gap: 0.4 }],
    ],
    marks: (s) => ({ pop: s.said[0].end + 0.25 }),
    setup(shot) {
      const { pop } = shot.marks(shot);
      voiced(
        monster('king', (t) => ({ x: throne.x, y: throne.y + 1, z: throne.z, yaw: 0.3, state: 'dazed', scale: 1.45 * (1 + Math.min(t, pop) * 0.1), visible: t < pop })),
        'grumble',
        0.6,
      );
      prop(star(0.45), (t) => ({ x: throne.x, y: throne.y + 1.5 + Math.max(0, t - pop) * 1.2, z: throne.z, ry: t * 2, visible: t >= pop }));
      for (const i of [0, 1, 2]) {
        const a = 0.3 + (i - 1) * 0.55;
        const x = throne.x + Math.sin(a) * 6;
        const z = throne.z + Math.cos(a) * 6;
        hero(i, (t) => ({ x, y: throne.y, z, yaw: a + Math.PI, emote: t > pop + 0.1 ? 'cheer' : null, anim: ANIM.idle }));
      }
    },
    fx(t) {
      const { pop } = last.marks(last);
      once(last, 'pop', t, pop, () => {
        renderer.effects.jellyPop(throne.x, throne.y + 1.4, throne.z, '#b18cff', 2.4);
        renderer.effects.confetti(throne.x, throne.y + 2, throne.z, 160, 1.6);
        renderer.effects.bang(throne.x, throne.y + 2, throne.z);
      });
      if (t > pop) renderer.effects.add('sparkle', throne.x, throne.y + 1.5 + (t - pop) * 1.2, throne.z, { size: 0.18, life: 0.7, vy: -0.6, color: '#ffe680' });
    },
    keepCamera: true,
    camera: later((shot) => {
      const { pop } = shot.marks(shot);
      return keys([
        { t: 0, pos: [throne.x + 2, throne.y + 3.2, throne.z + 7.5], look: [throne.x, throne.y + 2.4, throne.z], fov: 50 },
        { t: pop, pos: [throne.x + 2.5, throne.y + 3.5, throne.z + 8.5], look: [throne.x, throne.y + 1.8, throne.z], fov: 52 },
        { t: shot.dur, pos: [throne.x + 1.5, throne.y + 3, throne.z + 8.5], look: [throne.x, throne.y + 9, throne.z], fov: 56 },
      ]);
    }),
  });

  // 2. From all over the isle the shards fly home, across the dusk sky.
  r.add({
    name: 'home',
    dur: 7,
    world: castle,
    time: 0.76,
    cut: 'cut',
    lines: [['teller', 'From every corner of the isle, the twelve Star Shards flew home…']],
    setup() {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        prop(star(0.38), (t) => {
          const k = ease(t / 5);
          const r = lerp(40, 3.5, k);
          const spin = a + t * 0.9;
          return { x: throne.x + Math.cos(spin) * r - t * 6 * ease((t - 4) / 3), y: throne.y + 14 + Math.sin(i + t) * 1.5 + k * 4, z: throne.z + Math.sin(spin) * r + t * 6 * ease((t - 4) / 3), ry: t * 4 };
        });
      }
    },
    fx(t) {
      for (let i = 0; i < 12; i += 2) {
        const a = (i / 12) * Math.PI * 2;
        const k = ease(t / 5);
        const r = lerp(40, 3.5, k);
        const spin = a + t * 0.9;
        renderer.effects.add('sparkle', throne.x + Math.cos(spin) * r - t * 6 * ease((t - 4) / 3), throne.y + 14 + k * 4, throne.z + Math.sin(spin) * r + t * 6 * ease((t - 4) / 3), { size: 0.2, life: 0.8, vy: -0.4, color: ['#ffe680', '#ffffff', '#ff9a3d'][i % 3] });
      }
    },
    camera: keys([
      { t: 0, pos: [throne.x + 2, throne.y + 4, throne.z + 26], look: [throne.x, throne.y + 14, throne.z], fov: 58 },
      { t: 7, pos: [throne.x - 6, throne.y + 9, throne.z + 20], look: [throne.x - 20, throne.y + 18, throne.z + 18], fov: 58 },
    ]),
  });

  // 3. Round the lighthouse they gather: the Star whole again, and dawn.
  r.add({
    name: 'whole',
    dur: 8.5,
    world: happy,
    time: (t) => lerp(0.08, 0.3, ease((t - 3) / 5)),
    cut: 'fade',
    lines: [['teller', '…and the Star of Adventure Isle shone again!', { at: 3.6 }]],
    keepCamera: true,
    setup() {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        prop(star(0.34), (t) => {
          const r = lerp(9, 0, ease((t - 0.5) / 2.6));
          return { x: L[0] + Math.cos(a + t * 2) * r, y: L[1] + 2.4 + Math.sin(a * 3 + t) * 0.4 * r / 9, z: L[2] + Math.sin(a + t * 2) * r, ry: t * 4, visible: t < 3.1 };
        });
      }
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8, scale: t < 3.1 ? 0.001 : ease((t - 3.1) / 0.6) * 1.05, visible: t >= 3.1 }));
    },
    fx(t) {
      const shot = r.shots.find((x) => x.name === 'whole');
      once(shot, 'whole', t, 3.1, () => {
        renderer.effects.sparkles(L[0], L[1] + 2.4, L[2], 120, ['#ffd84d', '#ffffff', '#ffe680', '#9fe8ff']);
        renderer.effects.bang(L[0], L[1] + 2.4, L[2]);
        renderer.sky.flash = 1;
      });
    },
    camera: orbit([L[0], L[1] + 1.4, L[2]], 13, 2.5, 2.2, 3.4, 8.5, 50),
  });

  // 4. All over the isle, the gloom gone, and the captains cheered up —
  // and saying so.
  const party = [
    [1, 'clawbeard', 0.4],
    [2, 'puffcap', 0.4],
    [4, 'gumbo', 0.42],
    [8, 'baronboo', 0.02],
    [10, 'sprocket', 0.45],
    [11, 'nimbus', 0.38],
  ];
  for (const [i, [stage, boss, time]] of party.entries()) {
    const m = isle(stage, { freed: true });
    const lair = m.camps.at(-1);
    const a0 = 0.8 + i;
    r.add({
      name: `cheer${i}`,
      dur: 2.6,
      world: m,
      time,
      cut: i ? 'cut' : 'fade',
      speak: i ? 0.3 : 0.5,
      lines: [...(i ? [] : [['teller', 'All over the isle the gloom went away — and even the grumpy captains cheered up.']]), [boss, CAPTAIN_CHEERS[boss], { max: 2, gap: 0.4 }]],
      hold: 0.5,
      setup() {
        voiced(
          monster(boss, (t) => ({ x: lair.x, y: lair.y + 1 + Math.abs(Math.sin(t * 5)) * 0.4, z: lair.z, yaw: a0 + 0.2, state: 'giggle', air: Math.abs(Math.sin(t * 5)) * 0.4 })),
          boss,
        );
        const look = KIDS[i % 3];
        kid(look, (t) => ({ x: lair.x + Math.sin(a0 - 0.6) * 4, y: lair.y, z: lair.z + Math.cos(a0 - 0.6) * 4, yaw: a0 - 0.6 + Math.PI, emote: 'dance' }));
      },
      fx(t) {
        if (time < 0.2 && Math.random() < 0.04) renderer.effects.firework(lair.x + (Math.random() - 0.5) * 20, lair.y + 14, lair.z + (Math.random() - 0.5) * 20);
        if (Math.random() < 0.12) renderer.effects.add('sparkle', lair.x + (Math.random() - 0.5) * 8, lair.y + 3 + Math.random() * 3, lair.z + (Math.random() - 0.5) * 8, { size: 0.16, life: 0.8, vy: 0.4, color: ['#ffe680', '#ff8fc4', '#9fe8ff'][Math.floor(Math.random() * 3)] });
      },
      camera: orbit([lair.x, lair.y + 2.2, lair.z], 9.5, 2.4, a0, a0 + 0.4, 2.6, 48),
    });
  }

  // 5. A party on the beach, fireworks over the shining lighthouse.
  const sp = S.spawn;
  r.add({
    name: 'beach',
    dur: 9,
    world: happy,
    time: 0.86,
    cut: 'fade',
    speak: 0.8,
    lines: [
      ['bunny', 'Fireworks!', { pan: 0.25 }],
      ['boy', 'Best day ever!', { gap: 0.5, pan: -0.25 }],
      ['teller', 'Thank you, heroes of Adventure Isle!', { gap: 0.8 }],
    ],
    hold: 1.6,
    setup() {
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.5;
        hero(i, () => ({ x, y: groundY(happy.world, x, z), z, yaw: Math.PI * 0.8, emote: ['cheer', 'dance', 'clap'][i] }));
      }
      for (let i = 0; i < 5; i++) {
        const type = ['bunny', 'chick', 'sheep', 'bunny', 'dog'][i];
        critter(type, (t) => {
          const x = sp.x - 4 + i * 2;
          const z = sp.z + 3 + (i % 2);
          return { x, y: groundY(happy.world, x, z) + Math.abs(Math.sin(t * 6 + i)) * 0.5, z, yaw: Math.PI * 0.8, state: 'idle' };
        });
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(L[0] - 30 + Math.random() * 50, L[1] + 6 + Math.random() * 10, L[2] + 30 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(sp.x, sp.y + 3, sp.z, 140, 1.4);
    },
    camera: keys([
      { t: 0, pos: [sp.x + 3, sp.y + 2, sp.z + 8], look: [sp.x, sp.y + 1.5, sp.z], fov: 50 },
      { t: 9, pos: [sp.x - 1, sp.y + 9, sp.z + 15], look: [L[0] - 20, L[1] + 6, L[2] + 30], fov: 56 },
    ]),
  });

  // 6. The credits, round the Star shining over the sea at night.
  const credits = r.add({
    name: 'credits',
    dur: 15,
    world: happy,
    time: 0.94,
    cut: 'fade',
    setup() {
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
    },
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(L[0] - 20 + Math.random() * 40, L[1] + 8 + Math.random() * 8, L[2] + 10 + Math.random() * 30);
    },
    camera: orbit([L[0], L[1] - 2, L[2]], 30, 6, 2.6, 3.6, 15, 50),
  });
  const cast = STAR_CHAPTERS.map((ch) => `${BOSSES[ch.boss].icon} ${BOSSES[ch.boss].name}`);
  r.over(roll(credits.start + 0.3, 14.5, ['#The Star of Adventure Isle', '', '#Starring', 'You and your friends', '', '#and', ...cast, '', '#The twelve chapters', ...STAR_CHAPTERS.map((ch) => `${ch.icon} ${ch.name}`), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 7. But far out at sea, a crown bobs up: King Grumble, puffing himself up
  // again, and promising more.
  const sea = [L[0] - 4, SEA + 0.4, L[2] - 26];
  const teaser = r.add({
    name: 'teaser',
    dur: 8.5,
    world: happy,
    time: 0.97,
    cut: 'fade',
    out: 'fade',
    lines: [
      ['teller', 'But far out at sea…'],
      ['grumble', 'Next time, heroes. Next time! Hee hee!', { gap: 1.6 }],
    ],
    hold: 3.6,
    marks: (s) => ({ title: s.said[1].end + 0.3 }),
    setup(shot) {
      const up = shot.said[1].at;
      voiced(
        monster('king', (t) => ({ x: sea[0], y: sea[1] - 1.2 + ease(t / 3) * 0.9 + Math.sin(t * 2) * 0.08, z: sea[2], yaw: 0.2, state: t > up ? 'giggle' : 'idle', scale: 1 + Math.max(0, t - up) * 0.05 })),
        'grumble',
      );
    },
    fx(t) {
      if (Math.random() < 0.2) renderer.effects.add('puff', sea[0] + (Math.random() - 0.5) * 2, SEA + 1.1, sea[2] + (Math.random() - 0.5) * 2, { size: 0.15, life: 0.8, vy: 0.6, color: '#d8ecff' });
    },
    camera: keys([
      { t: 0, pos: [sea[0] + 1, SEA + 2.4, sea[2] + 9], look: [sea[0], SEA + 1, sea[2]], fov: 44 },
      { t: 8.5, pos: [sea[0] + 0.5, SEA + 1.8, sea[2] + 5], look: [sea[0], SEA + 1.4, sea[2]], fov: 40 },
    ]),
  });
  const title = teaser.start + teaser.marks(teaser).title;
  r.over(titleCard(title, teaser.start + teaser.dur - title - 0.2, 'A new journey begins!', 'Come back to Adventure Isle!', { size: 70 }));
  const whole = r.shots.find((x) => x.name === 'whole');
  return r.done({ poster: whole.start + 5.5 });
}

// ------------------------------------------------------------ episode 2

// A rainbow: its seven bows one inside another, R across at the outside,
// standing up over wherever it is put (its feet at y there).
function rainbow(R = 50, w = 1.6) {
  const g = new THREE.Group();
  RAINBOW.forEach(({ color }, i) => {
    g.add(new THREE.Mesh(new THREE.TorusGeometry(R - i * w, w * 0.52, 6, 80, Math.PI), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, fog: false })));
  });
  return g;
}

// One of the seven jars a colour of the rainbow is shut up in: glass, a cork,
// and the colour glowing inside it.
function jar(color, size = 1) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color })));
  inner.add(new THREE.Mesh(new THREE.SphereGeometry(0.66, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending })));
  inner.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.72, 16), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.3, depthWrite: false })));
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.16, 12), new THREE.MeshBasicMaterial({ color: '#9a6a3c' }));
  cork.position.y = 0.44;
  inner.add(cork);
  inner.scale.setScalar(size);
  g.add(inner);
  return g;
}

// The second episode's chapters, and where each starts among the stages.
const RAINBOW_FROM = CHAPTERS.findIndex((ch) => ch.episode === 2) + 1;
const RAINBOW_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 2);
// Where the rainbow stands over the isle, seen from the south.
const BOW = [64, SEA - 2, 6];

// ------------------------------------------------------------ the intro, episode 2

// What each of Queen Grizzle's helpers says, shown with its jar.
const HELPER_SAYS = {
  dotty: 'Spotted it first! Mine!',
  bushytail: 'Hidden with my nuts!',
  bumble: 'Bzzz! Buzz off!',
  blendalot: 'You can’t see me!',
  inkwell: 'Ink-credible! Mine!',
  mochi: 'Too slow, heroes!',
};

function intro2() {
  const shore = isle(1, { freed: true });
  const S = shoreSpots(shore);
  const L = S.light;
  const r = reel();

  // 1. Morning over a happy isle: the Star on its lighthouse, a rainbow across the sky.
  r.add({
    name: 'morning',
    dur: 6.5,
    world: shore,
    time: 0.31,
    cut: 'fade',
    speak: 0.8,
    lines: [['teller', 'The Star shone again over Adventure Isle — and every morning, its light painted a rainbow right across the sky.']],
    setup() {
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
      prop(rainbow(), () => ({ x: BOW[0], y: BOW[1], z: BOW[2] }));
    },
    camera: keys([
      { t: 0, pos: [40, SEA + 26, 168], look: [66, SEA + 20, 20], fov: 48 },
      { t: 6.5, pos: [58, SEA + 20, 142], look: [70, SEA + 22, 20], fov: 48 },
    ]),
  });

  // 2. Queen Grizzle comes down under her great grey umbrella, onto the end
  // of the Old Pier, out over the sea under the rainbow — and does not like
  // what she sees.
  const cliff = [39.5, SEA + 2, 13.5];
  const down = r.add({
    name: 'grizzle',
    dur: 7,
    world: shore,
    time: 0.34,
    weather: 'cloudy',
    cut: 'fade',
    lines: [
      ['teller', 'But King Grumble’s big sister, Queen Grizzle, cannot bear bright colours.'],
      ['grizzle', 'Ugh! Colours! Far too cheerful!', { gap: 0.4 }],
    ],
    setup() {
      voiced(
        monster('grizzle', (t) => {
          if (t < 3.4) {
            const u = ease(t / 3.4);
            return { x: cliff[0] + (1 - u) * 5, y: cliff[1] + (1 - u) * 15, z: cliff[2] - (1 - u) * 3, yaw: 0.15, state: 'leap', air: 1 };
          }
          return { x: cliff[0], y: cliff[1], z: cliff[2], yaw: 0.15, state: t < 4.8 ? 'idle' : 'giggle' };
        }),
        'grizzle',
      );
    },
    fx(t) {
      once(down, 'land', t, 3.4, () => renderer.effects.dust(cliff[0], cliff[1], cliff[2]));
    },
    keepCamera: true,
    camera: later((shot) =>
      keys([
        { t: 0, pos: [cliff[0] + 1.2, cliff[1] + 2.5, cliff[2] + 13], look: [cliff[0] + 3, cliff[1] + 11, cliff[2] - 2], fov: 52 },
        { t: 3.6, pos: [cliff[0] + 0.8, cliff[1] + 1.6, cliff[2] + 8.5], look: [cliff[0], cliff[1] + 1.8, cliff[2]], fov: 48 },
        { t: shot.dur, pos: [cliff[0] + 0.5, cliff[1] + 1.3, cliff[2] + 5.6], look: [cliff[0], cliff[1] + 1.5, cliff[2]], fov: 46 },
      ]),
    ),
  });

  // 3. She catches the rainbow in it, and shakes its colours out into seven jars.
  const hold = [cliff[0], cliff[1] + 3.2, cliff[2]];
  const catchIt = r.add({
    name: 'catch',
    dur: 7.5,
    world: shore,
    time: 0.36,
    weather: 'cloudy',
    cut: 'cut',
    speak: 0.4,
    lines: [
      ['grizzle', 'Into my umbrella with you!'],
      ['teller', 'She caught the rainbow, and shook its seven colours out into seven jars!', { at: 4.8 }],
      ['grizzle', 'There. Lovely and grey.', { gap: 0.4 }],
    ],
    setup() {
      prop(rainbow(), (t) => {
        // Sucked down out of the sky into her umbrella, from 1.2 s to 4.2.
        const u = ease((t - 1.2) / 3);
        return { x: lerp(BOW[0], hold[0], u), y: lerp(BOW[1], hold[1], u), z: lerp(BOW[2], hold[2], u), scale: lerp(1, 0.02, u), rz: u * 2.4, visible: t < 4.25 };
      });
      voiced(
        monster('grizzle', (t) => ({ x: cliff[0], y: cliff[1], z: cliff[2], yaw: 0.3, state: t < 1 ? 'idle' : t < 4.5 ? 'puff' : 'giggle' })),
        'grizzle',
      );
      RAINBOW.forEach(({ color }, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        const up = 0.6 + (i % 3) * 0.3;
        prop(jar(color, 1.1), (t) => {
          const u = Math.max(0, t - 4.5);
          return { x: hold[0] + Math.cos(a) * u * 8, y: hold[1] + u * 5 * up + u * u * 0.5, z: hold[2] + Math.sin(a) * u * 8, ry: t * 4, visible: t >= 4.5 && u < 5 };
        });
      });
    },
    fx(t) {
      if (t > 1.2 && t < 4.2 && Math.random() < 0.7) {
        const u = ease((t - 1.2) / 3);
        const c = RAINBOW[Math.floor(Math.random() * 7)].color;
        renderer.effects.add('sparkle', lerp(BOW[0], hold[0], u) + (Math.random() - 0.5) * 30 * (1 - u), lerp(BOW[1] + 30, hold[1], u) + Math.random() * 6 * (1 - u), lerp(BOW[2], hold[2], u), { size: 0.3, life: 0.7, vy: -1, color: c });
      }
      once(catchIt, 'shake', t, 4.5, () => {
        renderer.effects.sparkles(hold[0], hold[1], hold[2], 90, RAINBOW.map((c) => c.color));
        renderer.effects.bang(hold[0], hold[1], hold[2]);
        renderer.sky.flash = 1;
      });
    },
    keepCamera: true,
    camera: later((shot) =>
      keys([
        { t: 0, pos: [cliff[0] + 3, cliff[1] + 1.5, cliff[2] + 17], look: [cliff[0] + 9, cliff[1] + 20, cliff[2] - 8], fov: 62 },
        { t: 4.2, pos: [cliff[0] + 2.4, cliff[1] + 1.6, cliff[2] + 10], look: [cliff[0], cliff[1] + 3.2, cliff[2]], fov: 50 },
        { t: 7.5, pos: [cliff[0] + 3.5, cliff[1] + 1.6, cliff[2] + 12], look: [cliff[0], cliff[1] + 6.5, cliff[2]], fov: 56 },
        // (Back down to her, pleased with herself.)
        { t: shot.dur, pos: [cliff[0] + 1.6, cliff[1] + 1.8, cliff[2] + 7.5], look: [cliff[0], cliff[1] + 1.8, cliff[2]], fov: 48 },
      ]),
    ),
  });

  // 4. Her helpers, each in its lair in the Rainbow Lands with its jar, a bar
  // of the music each, and each with something to say.
  for (const [i, ch] of RAINBOW_CHAPTERS.slice(0, 6).entries()) {
    const m = isle(RAINBOW_FROM + i);
    const lair = m.camps.at(-1);
    const c = [lair.x, lair.y, lair.z];
    const a0 = 0.6 + i * 0.9;
    const tall = BOSSES[ch.boss].body.height;
    const shot = r.add({
      name: `help${i}`,
      dur: 2.5,
      fixed: true,
      world: m,
      time: dayOf(ch),
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.3,
      lines: [[ch.boss, HELPER_SAYS[ch.boss], { max: 1.95 }]],
      setup() {
        voiced(
          monster(ch.boss, (t) => ({ x: c[0], y: c[1] + 1, z: c[2], yaw: a0 + 0.3, state: t < 2.1 ? 'idle' : 'giggle' })),
          ch.boss,
        );
        prop(jar(RAINBOW[i].color, 1.7), (t) => ({ x: c[0], y: c[1] + 1 + tall + 1.6 + Math.sin(t * 3) * 0.15, z: c[2], ry: t * 2 }));
      },
      camera: (t) => orbit([c[0], c[1] + 1 + tall * 0.55, c[2]], 5.6 + tall, 1.4, a0, a0 + 0.35, 2.5, 46)(t),
    });
    r.over(nameCard(shot.start + 0.15, 2.2, BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name, ch.icon + ' ' + ch.name + ' · ' + ch.lair, { top: true }));
  }

  // 5. The last colour, violet, with Queen Grizzle herself in Castle Drab.
  const vale = isle(RAINBOW_FROM + 6);
  const yard = vale.camps.at(-1);
  r.add({
    name: 'drab',
    dur: 5.5,
    world: vale,
    time: 0.4,
    weather: 'cloudy',
    cut: 'flash',
    lines: [
      ['teller', 'The last colour, violet, she kept for herself, in Castle Drab.'],
      ['grizzle', 'And nobody is getting it back. Hmph!', { gap: 0.4 }],
    ],
    setup(shot) {
      const sniff = shot.said[1].at;
      voiced(
        monster('grizzle', (t) => ({ x: yard.x, y: yard.y + 1, z: yard.z, yaw: 0.4, state: t < sniff ? 'idle' : 'giggle' })),
        'grizzle',
      );
      prop(jar(RAINBOW[6].color, 1.7), (t) => ({ x: yard.x, y: yard.y + 5 + Math.sin(t * 2) * 0.2, z: yard.z, ry: t * 1.5 }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        monster('knight', (t) => ({ x: yard.x + Math.sin(a) * 5, y: yard.y, z: yard.z + Math.cos(a) * 5, yaw: a + Math.PI, state: (t + i) % 1.4 < 0.7 ? 'hop' : 'idle', air: Math.abs(Math.sin((t + i) * 4.5)) * 0.3 }));
      }
    },
    camera: keys([
      { t: 0, pos: [yard.x + 5, yard.y + 12, yard.z + 11], look: [yard.x - 4, yard.y + 3, yard.z - 2], fov: 54 },
      { t: 5.5, pos: [yard.x + 2, yard.y + 2.2, yard.z + 7.5], look: [yard.x, yard.y + 2.4, yard.z], fov: 50 },
    ]),
  });

  // 6. You at the foot of the Tulip Fields, the colours fading, and the way ahead.
  const fields = isle(RAINBOW_FROM);
  const sp = fields.world.spawn;
  const first = fields.camps[0];
  const start = r.add({
    name: 'fields',
    dur: 9,
    world: fields,
    time: 0.3,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'Without its colours, the whole isle is fading to grey.'],
      ['girl', 'Oh no! Everything’s going grey!', { gap: 0.4 }],
      ['boy', 'Then let’s bring the rainbow home!', { gap: 0.3 }],
      ['teller', 'The Rainbow of Adventure Isle!', { gap: 0.7, quiet: true }],
    ],
    hold: 3.2,
    marks: (s) => ({ title: s.said[3].at - 0.2 }),
    setup(shot) {
      const [, oh, go] = shot.said;
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.6 - Math.abs(i - 1) * 0.5;
        hero(i, (t) => ({ x, y: groundY(fields.world, x, z), z, yaw: Math.atan2(first.x - x, first.z - z) + Math.PI, emote: t < oh.end ? 'surprise' : t < go.end ? 'wave' : 'cheer', anim: ANIM.idle }));
      }
    },
    camera: keys([
      { t: 0, pos: [sp.x - 5, sp.y + 2, sp.z - 5], look: [sp.x, sp.y + 1, sp.z], fov: 46 },
      { t: 3, pos: [sp.x - 6, sp.y + 2.6, sp.z - 6], look: [sp.x, sp.y + 1.2, sp.z], fov: 46 },
      { t: 9, pos: [sp.x + 9, sp.y + 22, sp.z + 12], look: [first.x - 22, first.y + 6, first.z - 26], fov: 54 },
    ]),
  });
  const title = start.start + start.marks(start).title;
  r.over(titleCard(title, start.start + start.dur - title - 0.2, 'The Rainbow of Adventure Isle', 'Episode 2 · Win back all seven colours — together!', { size: 72 }));
  return r.done({ poster: title + 1.6 });
}

// ------------------------------------------------------------ the ending, episode 2

function ending2() {
  const vale = isle(RAINBOW_FROM + 6, { freed: true });
  const yard = vale.camps.at(-1);
  const happy = isle(1, { freed: true });
  const S = shoreSpots(happy);
  const L = S.light;
  const sp = S.spawn;
  const colors = RAINBOW.map((c) => c.color);
  const r = reel();

  // 1. Castle Drab: the last bop, and Queen Grizzle goes pop, umbrella and all.
  const last = r.add({
    name: 'pop',
    dur: 6,
    world: vale,
    time: 0.38,
    weather: 'cloudy',
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['grizzle', 'My umbrella! Oh, bother!'],
      ['teller', 'Pop! Queen Grizzle was popped, umbrella and all!', { gap: 0.7 }],
    ],
    marks: (s) => ({ pop: s.said[0].end + 0.2 }),
    setup(shot) {
      const { pop } = shot.marks(shot);
      voiced(
        monster('grizzle', (t) => ({ x: yard.x, y: yard.y + 1, z: yard.z, yaw: 0.3, state: 'dazed', visible: t < pop, scale: 1 + Math.max(0, t - pop + 0.5) * 0.5 })),
        'grizzle',
        0.6,
      );
      prop(jar(RAINBOW[6].color, 1.4), (t) => ({ x: yard.x, y: yard.y + 2.2 + Math.max(0, t - pop) * 1.4, z: yard.z, ry: t * 2.4, visible: t >= pop }));
      for (const i of [0, 1, 2]) {
        const a = -0.5 + i * 0.5;
        const x = yard.x + Math.sin(a) * 4.2;
        const z = yard.z + Math.cos(a) * 4.2;
        hero(i, (t) => ({ x, y: yard.y + 1, z, yaw: a, emote: t < pop ? 'surprise' : 'cheer', anim: ANIM.idle }));
      }
    },
    fx(t) {
      once(last, 'pop', t, last.marks(last).pop, () => {
        renderer.effects.sparkles(yard.x, yard.y + 2, yard.z, 110, colors);
        renderer.effects.bang(yard.x, yard.y + 2, yard.z);
        renderer.effects.confetti(yard.x, yard.y + 4, yard.z, 120, 1.3);
        renderer.sky.flash = 1;
      });
    },
    camera: keys([
      { t: 0, pos: [yard.x + 3, yard.y + 3, yard.z + 9], look: [yard.x, yard.y + 2.2, yard.z], fov: 48 },
      { t: 6, pos: [yard.x + 5, yard.y + 6, yard.z + 12], look: [yard.x, yard.y + 5, yard.z], fov: 52 },
    ]),
  });

  // 2. The seven colours fly up into the sky, and the rainbow stands again.
  const bow = r.add({
    name: 'bow',
    dur: 7.5,
    world: happy,
    time: 0.33,
    cut: 'flash',
    lines: [
      ['teller', 'All seven colours flew up into the sky — and the rainbow stood over Adventure Isle again, brighter than ever!'],
      ['bunny', 'Ooh! So pretty!', { gap: 0.4 }],
    ],
    setup() {
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
      RAINBOW.forEach(({ color }, i) => {
        prop(jar(color, 1.6), (t) => {
          // Up from behind the isle, one after another, to the top of the bow.
          const u = ease((t - i * 0.25) / 3.4);
          return { x: lerp(118 - i * 6, BOW[0] + (i - 3) * 2.5, u), y: lerp(SEA + 4, BOW[1] + 46, u) + Math.sin(u * Math.PI) * 10, z: lerp(120, BOW[2], u), ry: t * 5, visible: t < 3.6 + i * 0.25 };
        });
      });
      prop(rainbow(), (t) => ({ x: BOW[0], y: BOW[1], z: BOW[2], scale: ease((t - 3.2) / 2.6), visible: t >= 3.2 }));
    },
    fx(t) {
      once(bow, 'whole', t, 3.6, () => {
        renderer.effects.sparkles(BOW[0], BOW[1] + 44, BOW[2], 140, colors);
        renderer.sky.flash = 1;
      });
      if (t > 3.2 && Math.random() < 0.5) renderer.effects.add('sparkle', BOW[0] + (Math.random() - 0.5) * 90, BOW[1] + 20 + Math.random() * 28, BOW[2], { size: 0.4, life: 0.9, vy: -1.5, color: colors[Math.floor(Math.random() * 7)] });
    },
    keepCamera: true,
    camera: later((shot) =>
      keys([
        { t: 0, pos: [70, SEA + 12, 150], look: [84, SEA + 16, 60], fov: 52 },
        { t: shot.dur, pos: [52, SEA + 22, 158], look: [66, SEA + 24, 20], fov: 50 },
      ]),
    ),
  });

  // 3. The party on the beach: everyone there, the Queen's helpers too.
  r.add({
    name: 'party',
    dur: 8.5,
    world: happy,
    time: 0.36,
    cut: 'fade',
    lines: [
      ['teller', 'Even the Queen’s helpers came to see.'],
      ['bumble', 'Bzzz! Wonderful!', { gap: 0.3, pan: 0.3 }],
      ['mochi', 'Best party ever!', { gap: 0.2, pan: -0.3 }],
      ['teller', 'Thank you, heroes of Adventure Isle!', { gap: 0.6 }],
    ],
    setup() {
      prop(rainbow(), () => ({ x: BOW[0], y: BOW[1], z: BOW[2] }));
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 1.4;
        hero(i, () => ({ x, y: groundY(happy.world, x, z), z, yaw: Math.PI, emote: i === 1 ? 'dance' : 'cheer', anim: ANIM.idle }));
      }
      for (const [i, ch] of RAINBOW_CHAPTERS.slice(0, 6).entries()) {
        const a = -1.25 + i * 0.5;
        const x = sp.x + Math.sin(a) * 8.5;
        const z = sp.z + 1 - Math.cos(a) * 7;
        voiced(
          monster(ch.boss, (t) => ({ x, y: groundY(happy.world, x, z) + Math.abs(Math.sin(t * 5 + i)) * 0.5, z, yaw: -a * 0.5, state: 'giggle', scale: 0.7 })),
          ch.boss,
        );
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(L[0] - 30 + Math.random() * 50, L[1] + 6 + Math.random() * 10, L[2] + 30 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(sp.x, sp.y + 3, sp.z, 140, 1.4);
    },
    camera: keys([
      { t: 0, pos: [sp.x + 2, sp.y + 2.4, sp.z + 10], look: [sp.x, sp.y + 1.6, sp.z - 2], fov: 54 },
      { t: 8.5, pos: [sp.x - 2, sp.y + 8, sp.z + 17], look: [sp.x + 12, sp.y + 14, sp.z - 40], fov: 56 },
    ]),
  });

  // 4. The credits, round the lighthouse, the rainbow behind it.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: happy,
    time: 0.7,
    cut: 'fade',
    setup() {
      prop(star(1.1), (t) => ({ x: L[0], y: L[1] + 2.4, z: L[2], ry: t * 0.8 }));
      prop(rainbow(), () => ({ x: BOW[0], y: BOW[1], z: BOW[2] }));
    },
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(L[0] - 20 + Math.random() * 40, L[1] + 8 + Math.random() * 8, L[2] + 10 + Math.random() * 30);
    },
    camera: orbit([L[0], L[1] - 2, L[2]], 34, 7, 0.5, -0.4, 14, 50),
  });
  const cast = RAINBOW_CHAPTERS.map((ch) => BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name);
  r.over(roll(credits.start + 0.3, 13.5, ['#The Rainbow of Adventure Isle', 'Episode 2', '', '#Starring', 'You and your friends', '', '#and', ...cast, '', '#The seven colours', ...RAINBOW_CHAPTERS.map((ch, i) => ch.icon + ' ' + ch.name + ' · ' + RAINBOW[i].name), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 5. Far out over the sea, Queen Grizzle floats home under her umbrella —
  // and has to say it.
  const sea = [56, SEA + 8, 136];
  const teaser = r.add({
    name: 'teaser',
    dur: 7.5,
    world: happy,
    time: 0.74,
    cut: 'fade',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'Far out over the sea, Queen Grizzle floated home.'],
      ['grizzle', 'Hmph. I suppose it does look rather nice.', { gap: 0.6 }],
    ],
    hold: 3.4,
    marks: (s) => ({ title: s.said[1].end + 0.4 }),
    setup(shot) {
      prop(rainbow(), () => ({ x: BOW[0], y: BOW[1], z: BOW[2] }));
      const nice = shot.said[1].at;
      voiced(
        monster('grizzle', (t) => ({ x: sea[0] - t * 0.5, y: sea[1] + Math.sin(t * 1.3) * 0.5, z: sea[2] + t * 0.7, yaw: -0.45, state: t > nice ? 'giggle' : 'leap', air: 1 })),
        'grizzle',
      );
    },
    camera: keys([
      { t: 0, pos: [sea[0] - 4, sea[1] + 0.4, sea[2] + 11], look: [sea[0], sea[1] + 1.6, sea[2]], fov: 46 },
      { t: 7.5, pos: [sea[0] - 6.5, sea[1] + 0.8, sea[2] + 15.5], look: [sea[0] - 3.4, sea[1] + 1.9, sea[2] + 5], fov: 42 },
    ]),
  });
  const title = teaser.start + teaser.marks(teaser).title;
  r.over(titleCard(title, teaser.start + teaser.dur - title - 0.2, 'The story goes on…', 'Where the rainbow ends: Episode 3, The Wild Isle', { size: 70 }));
  return r.done({ poster: bow.start + 7.2 });
}

// ------------------------------------------------------------ the third episode

// A Sunstone (the third episode's): a golden stone, glowing like a little
// sun, a halo round it.
function sunstone(size = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ffb020', emissiveIntensity: 2.2, roughness: 0.25, metalness: 0.3, flatShading: true }));
  g.add(body);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd77a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })));
  g.scale.setScalar(size);
  return g;
}

// Where a boss stands in its lair: beside the flag's floor in the middle of
// the yard, as on the isle (adventure.js kingSpot), on the ground there.
function lairSpot(m, dx = 4, dz = 0) {
  const lair = m.camps.at(-1);
  const x = lair.x + dx;
  const z = lair.z + dz;
  return { x, y: groundY(m.world, x, z), z };
}

// The third episode's chapters, and where each starts among the stages.
const WILD_FROM = CHAPTERS.findIndex((ch) => ch.episode === 3) + 1;
const WILD_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 3);

// ------------------------------------------------------------ the intro, episode 3

// Its intro: the rainbow over the happy isle, its end out to sea; flying in
// out of the fog to the Wild Isle, an island not made of bricks at all; Old
// Murk in Murk Fen, letting the fog in as the Sunstones scatter; his four big
// helpers each in its lair with one, and grumbling; the last with him in Murk
// Tower; and you and your friends on the beach of Driftwood Bay, shivering.

// What each of the Wild Isle's biggest creatures says, grumpy in the fog.
const CREATURE_SAYS = {
  ironclaw: 'Snip! Snap! Go away!',
  bramblepaw: 'Grrr… my Sunstone.',
  gnasher: 'Chomp! Chomp! Mine!',
  curlhorn: 'Butt out, or else!',
};

function intro3() {
  const shore = isle(1, { freed: true });
  const cove = isle(WILD_FROM);
  const fen = isle(WILD_FROM + 4);
  const tower = lairSpot(fen);
  const r = reel();

  // 1. The rainbow over the happy isle, its end far out to sea.
  r.add({
    name: 'rainbow',
    dur: 6.5,
    world: shore,
    time: 0.32,
    cut: 'fade',
    speak: 0.6,
    lines: [['teller', 'The rainbow shone over Adventure Isle again — and one morning, its end pointed far out to sea…']],
    setup() {
      prop(rainbow(), () => ({ x: BOW[0], y: BOW[1], z: BOW[2] }));
    },
    camera: keys([
      { t: 0, pos: [64, SEA + 30, 150], look: [64, SEA + 18, 10], fov: 50 },
      { t: 6.5, pos: [64, SEA + 14, 110], look: [64, SEA + 8, -60], fov: 50 },
    ]),
  });

  // 2. Out of the fog, the Wild Isle: an island no map shows.
  const sp = cove.world.spawn;
  r.add({
    name: 'wild',
    dur: 8,
    world: cove,
    time: 0.3,
    weather: 'cloudy',
    cut: 'white',
    lines: [
      ['teller', '…to an island no map shows: the Wild Isle.'],
      ['teller', 'Its rocks are real rocks, its trees are real trees, and its waves are real waves.', { gap: 0.5 }],
    ],
    camera: keys([
      { t: 0, pos: [64, SEA + 10, 260], look: [64, SEA + 6, 64], fov: 46 },
      { t: 8, pos: [70, SEA + 22, 150], look: [64, SEA + 8, 60], fov: 50 },
    ]),
  });

  // 3. Old Murk, the Fog Wolf, in his fen: in rolls the fog, up goes his
  // howl, and off fly the five Sunstones.
  const howl = r.add({
    name: 'howl',
    dur: 6.5,
    world: fen,
    time: 0.26,
    weather: 'cloudy',
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['murk', 'Let the fog roll in… and the sun go out.'],
      ['teller', 'Old Murk, the Fog Wolf, had stolen its five Sunstones — and his fog made every animal there grumpy.', { gap: 1.2 }],
    ],
    marks: (s) => ({ howl: s.said[0].end + 0.2 }),
    setup(shot) {
      const { howl: at } = shot.marks(shot);
      voiced(
        monster('murk', (t) => ({ x: tower.x, y: tower.y, z: tower.z, yaw: 0.6, state: t < at ? 'idle' : 'howl' })),
        'murk',
        0.6,
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        prop(sunstone(0.9), (t) => {
          const u = Math.max(0, t - at - 1.2);
          return { x: tower.x + Math.cos(a) * u * 9, y: tower.y + 4 + u * 3 + Math.sin(t * 3 + i) * 0.2, z: tower.z + Math.sin(a) * u * 9, ry: t * 2, visible: u < 3.1 };
        });
      }
    },
    keepCamera: true,
    camera: later((shot) =>
      keys([
        { t: 0, pos: [tower.x + 5, tower.y + 2.2, tower.z + 6.5], look: [tower.x, tower.y + 2, tower.z], fov: 50 },
        { t: shot.marks(shot).howl, pos: [tower.x + 7, tower.y + 2.5, tower.z + 9], look: [tower.x, tower.y + 2, tower.z], fov: 50 },
        { t: shot.dur, pos: [tower.x + 10, tower.y + 7, tower.z + 14], look: [tower.x, tower.y + 5, tower.z], fov: 56 },
      ]),
    ),
  });

  // 4. His four big helpers, each in its lair with a Sunstone, grumbling.
  for (const [i, ch] of WILD_CHAPTERS.slice(0, 4).entries()) {
    const m = isle(WILD_FROM + i);
    const spot = lairSpot(m);
    const c = [spot.x, spot.y, spot.z];
    const a0 = 0.6 + i * 0.9;
    const tall = BOSSES[ch.boss].body.height;
    const shot = r.add({
      name: `beast${i}`,
      dur: 2.6,
      fixed: true,
      world: m,
      time: dayOf(ch),
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.3,
      lines: [[ch.boss, CREATURE_SAYS[ch.boss], { max: 2.05 }]],
      setup() {
        voiced(
          monster(ch.boss, (t) => ({ x: c[0], y: c[1], z: c[2], yaw: a0 + 0.3, state: t < 2.2 ? 'idle' : 'chase' })),
          ch.boss,
          0.7,
        );
        prop(sunstone(1.2), (t) => ({ x: c[0], y: c[1] + tall + 1.6 + Math.sin(t * 3) * 0.15, z: c[2], ry: t * 2 }));
      },
      camera: (t) => orbit([c[0], c[1] + tall * 0.55, c[2]], 6 + tall, 1.5, a0, a0 + 0.35, 2.6, 46)(t),
    });
    r.over(nameCard(shot.start + 0.15, 2.3, BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name, ch.icon + ' ' + ch.name + ' · ' + ch.lair, { top: true }));
  }

  // 5. The last Sunstone, with Old Murk himself in Murk Tower.
  r.add({
    name: 'tower',
    dur: 5,
    world: fen,
    time: 0.3,
    weather: 'cloudy',
    cut: 'flash',
    lines: [
      ['teller', 'The last one he kept for himself, in Murk Tower.'],
      ['murk', 'Nobody brings back the sun. Nobody…', { gap: 0.4 }],
    ],
    setup(shot) {
      const growl = shot.said[1].end;
      voiced(
        monster('murk', (t) => ({ x: tower.x, y: tower.y, z: tower.z, yaw: 0.4, state: t < growl ? 'idle' : 'howl' })),
        'murk',
        0.6,
      );
      prop(sunstone(1.4), (t) => ({ x: tower.x, y: tower.y + 4.6 + Math.sin(t * 2) * 0.2, z: tower.z, ry: t * 1.5 }));
    },
    camera: keys([
      { t: 0, pos: [tower.x + 6, tower.y + 11, tower.z + 13], look: [tower.x - 3, tower.y + 3, tower.z - 2], fov: 56 },
      { t: 5, pos: [tower.x + 2, tower.y + 2.4, tower.z + 8.5], look: [tower.x, tower.y + 2.6, tower.z], fov: 50 },
    ]),
  });

  // 6. You on the beach of Driftwood Bay, shivering in the fog; the way ahead.
  const first = cove.camps[0];
  const beach = r.add({
    name: 'beach',
    dur: 9,
    world: cove,
    time: 0.32,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'Without its Sunstones, the Wild Isle will never see the sun again.'],
      ['boy', 'Brrr! It’s so foggy!', { gap: 0.4 }],
      ['girl', 'Come on, let’s find those Sunstones!', { gap: 0.3 }],
      ['teller', 'The Wild Isle!', { gap: 0.7, quiet: true }],
    ],
    hold: 3.2,
    marks: (s) => ({ title: s.said[3].at - 0.2 }),
    setup(shot) {
      const [, brr, go] = shot.said;
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.6 - Math.abs(i - 1) * 0.5;
        hero(i, (t) => ({ x, y: groundY(cove.world, x, z), z, yaw: Math.atan2(first.x - x, first.z - z) + Math.PI, emote: t < brr.end ? 'surprise' : t < go.end ? 'wave' : 'cheer', anim: ANIM.idle }));
      }
    },
    camera: keys([
      { t: 0, pos: [sp.x + 5, sp.y + 2, sp.z + 5], look: [sp.x, sp.y + 1, sp.z], fov: 46 },
      { t: 3, pos: [sp.x + 6, sp.y + 2.6, sp.z + 6], look: [sp.x, sp.y + 1.2, sp.z], fov: 46 },
      { t: 9, pos: [sp.x + 4, sp.y + 22, sp.z + 22], look: [first.x - 18, first.y + 4, first.z - 30], fov: 54 },
    ]),
  });
  const title = beach.start + beach.marks(beach).title;
  r.over(titleCard(title, beach.start + beach.dur - title - 0.2, 'The Wild Isle', 'Episode 3 · Win back all five Sunstones — together!', { size: 78 }));
  return r.done({ poster: title + 1.6 });
}

// ------------------------------------------------------------ the ending, episode 3

// Its ending: Old Murk popped in Murk Tower; the five Sunstones flying up
// together and the fog blowing away; the party on the beach of Driftwood Bay
// with the animals, friendly now; the credits round the lighthouse; and Old
// Murk asleep in a sunny spot, only ever cold — while a magpie goes by over
// him, with an eye for something shiny.
function ending3() {
  const fen = isle(WILD_FROM + 4, { freed: true });
  const tower = lairSpot(fen);
  const cove = isle(WILD_FROM, { freed: true });
  const sp = cove.world.spawn;
  const light = cove.camps[2];
  const gold = ['#ffcf4a', '#ffe08a', '#fff3c4', '#ffb020'];
  const r = reel();

  // 1. Murk Tower: the last bop, and Old Murk goes pop, fog and all.
  const last = r.add({
    name: 'pop',
    dur: 6,
    world: fen,
    time: 0.34,
    weather: 'cloudy',
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['murk', 'No… not my lovely fog…'],
      ['teller', 'Old Murk was popped at last — and his fog went with him!', { gap: 0.7 }],
    ],
    marks: (s) => ({ pop: s.said[0].end + 0.2 }),
    setup(shot) {
      const { pop } = shot.marks(shot);
      voiced(
        monster('murk', (t) => ({ x: tower.x, y: tower.y, z: tower.z, yaw: 0.3, state: 'dazed', visible: t < pop })),
        'murk',
        0.6,
      );
      prop(sunstone(1.2), (t) => ({ x: tower.x, y: tower.y + 2 + Math.max(0, t - pop) * 1.2, z: tower.z, ry: t * 2.4, visible: t >= pop }));
      for (const i of [0, 1, 2]) {
        const a = -0.5 + i * 0.5;
        const x = tower.x + Math.sin(a) * 5;
        const z = tower.z + Math.cos(a) * 5;
        hero(i, (t) => ({ x, y: tower.y, z, yaw: a + Math.PI, emote: t < pop ? 'surprise' : 'cheer', anim: ANIM.idle }));
      }
    },
    fx(t) {
      once(last, 'pop', t, last.marks(last).pop, () => {
        renderer.effects.sparkles(tower.x, tower.y + 2, tower.z, 110, gold);
        renderer.effects.bang(tower.x, tower.y + 2, tower.z);
        renderer.effects.spores(tower.x, tower.y, tower.z, 6, 'mist');
        renderer.sky.flash = 1;
      });
    },
    camera: keys([
      { t: 0, pos: [tower.x + 3, tower.y + 3.2, tower.z + 10], look: [tower.x, tower.y + 2, tower.z], fov: 50 },
      { t: 6, pos: [tower.x + 5, tower.y + 6, tower.z + 13], look: [tower.x, tower.y + 4.5, tower.z], fov: 54 },
    ]),
  });

  // 2. The five Sunstones fly up together, the fog blows away, the sun comes out.
  const sun = r.add({
    name: 'sun',
    dur: 7.5,
    world: fen,
    time: (t) => 0.27 + t * 0.012,
    cut: 'flash',
    lines: [['teller', 'All five Sunstones flew up together, the fog blew away over the sea — and the sun shone on the Wild Isle again!']],
    setup() {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        prop(sunstone(1.3), (t) => {
          const u = ease((t - i * 0.2) / 3.6);
          return { x: lerp(tower.x + Math.cos(a) * 30, tower.x, u), y: lerp(tower.y + 2, tower.y + 30, u), z: lerp(tower.z + Math.sin(a) * 30, tower.z, u), ry: t * 4, visible: t < 4.2 + i * 0.1 };
        });
      }
    },
    fx(t) {
      once(sun, 'sun', t, 4, () => {
        renderer.effects.sparkles(tower.x, tower.y + 30, tower.z, 160, gold);
        renderer.sky.flash = 1;
      });
    },
    camera: keys([
      { t: 0, pos: [tower.x + 30, tower.y + 14, tower.z + 40], look: [tower.x, tower.y + 10, tower.z], fov: 54 },
      { t: 7.5, pos: [tower.x + 40, tower.y + 30, tower.z + 55], look: [tower.x, tower.y + 22, tower.z], fov: 56 },
    ]),
  });

  // 3. The party on the beach, the animals there too, friendly now — and
  // warm at last.
  r.add({
    name: 'party',
    dur: 8.5,
    world: cove,
    time: 0.36,
    cut: 'fade',
    lines: [
      ['teller', 'Every animal on the island came to see — friendly again, every one of them.'],
      ['bramblepaw', 'Ahh… sunshine!', { gap: 0.4, pan: -0.3 }],
      ['curlhorn', 'Lovely and warm!', { gap: 0.2, pan: 0.3 }],
      ['teller', 'Thank you, heroes of the Wild Isle!', { gap: 0.6 }],
    ],
    setup() {
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.5;
        hero(i, () => ({ x, y: groundY(cove.world, x, z), z, yaw: Math.PI, emote: i === 1 ? 'dance' : 'cheer', anim: ANIM.idle }));
      }
      // (Up the beach behind them, inland: the sea is the other way.)
      for (const [i, ch] of WILD_CHAPTERS.slice(0, 4).entries()) {
        const a = -1.1 + i * 0.75;
        const x = sp.x + Math.sin(a) * 7;
        const z = sp.z - 3 - Math.cos(a) * 4;
        voiced(
          monster(ch.boss, (t) => ({ x, y: groundY(cove.world, x, z), z, yaw: Math.atan2(sp.x - x, sp.z - z), state: t % 3 < 1.5 ? 'idle' : 'giggle', scale: 0.6 })),
          ch.boss,
          0.7,
        );
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(sp.x - 30 + Math.random() * 50, sp.y + 14 + Math.random() * 10, sp.z + 20 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(sp.x, sp.y + 3, sp.z, 140, 1.4);
    },
    camera: keys([
      { t: 0, pos: [sp.x - 1, sp.y + 2.6, sp.z + 9], look: [sp.x, sp.y + 1.4, sp.z - 3], fov: 56 },
      { t: 8.5, pos: [sp.x + 3, sp.y + 7, sp.z + 15], look: [sp.x - 4, sp.y + 5, sp.z - 30], fov: 58 },
    ]),
  });

  // 4. The credits, round the lighthouse at sunset.
  const L = [light.x - 6, light.y, light.z - 12];
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: cove,
    time: 0.71,
    cut: 'fade',
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(L[0] - 20 + Math.random() * 40, L[1] + 16 + Math.random() * 8, L[2] + 10 + Math.random() * 30);
    },
    camera: orbit([L[0], L[1] + 6, L[2]], 36, 8, 0.5, -0.4, 14, 50),
  });
  const cast = WILD_CHAPTERS.map((ch) => BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name);
  r.over(roll(credits.start + 0.3, 13.5, ['#The Wild Isle', 'Episode 3', '', '#Starring', 'You and your friends', '', '#and', ...cast, '', '#The five Sunstones', ...WILD_CHAPTERS.map((ch) => ch.icon + ' ' + ch.name), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 5. Old Murk, curled up asleep in a sunny spot; and high over the fen, a
  // magpie flapping by with an eye for something shiny: the story goes on, in
  // the fourth episode.
  const teaser = r.add({
    name: 'teaser',
    dur: 7,
    world: fen,
    time: 0.5,
    cut: 'fade',
    out: 'fade',
    speak: 0.5,
    lines: [
      ['teller', 'And Old Murk? He curled up in a sunny spot and went to sleep.'],
      ['murk', 'So… warm…', { gap: 0.4 }],
      ['teller', 'He was only ever cold.', { gap: 0.4 }],
      ['jinx', 'Ooh! Shiny!', { gap: 0.5 }],
    ],
    hold: 3,
    marks: (s) => ({ title: s.said[3].end + 0.3, shiny: s.said[3].at }),
    setup(shot) {
      const { shiny } = shot.marks(shot);
      voiced(
        monster('murk', () => ({ x: tower.x, y: tower.y, z: tower.z, yaw: 1.1, state: 'dazed', scale: 0.8 })),
        'murk',
        0.3,
      );
      voiced(
        critter('magpie', (t) => ({ x: tower.x - 14 + (t - shiny + 2) * 3.4, y: tower.y + 9 + Math.sin(t * 2) * 0.4, z: tower.z - 10 + (t - shiny + 2) * 1.2, yaw: 1.2, state: 'fly', moving: true })),
        'jinx',
      );
    },
    camera: keys([
      { t: 0, pos: [tower.x + 4, tower.y + 1.6, tower.z + 5], look: [tower.x, tower.y + 0.8, tower.z], fov: 46 },
      { t: 7, pos: [tower.x + 6, tower.y + 3.5, tower.z + 8], look: [tower.x, tower.y + 1, tower.z], fov: 46 },
    ]),
  });
  const title = teaser.start + teaser.marks(teaser).title;
  r.over(titleCard(title, teaser.start + teaser.dur - title - 0.2, 'The story goes on…', 'A magpie feather floats down: Episode 4, The Golden Bells', { size: 70 }));
  return r.done({ poster: sun.start + 7 });
}

// ------------------------------------------------------------ the fourth episode

// A Golden Bell (the fourth episode's): gold, flared at its lip, a ring on
// its crown and a clapper inside, hung from the top of it (where the prop
// stands), so it swings from there.
function goldenBell(size = 1) {
  const g = new THREE.Group();
  const hung = new THREE.Group();
  hung.position.y = -1.18;
  g.add(hung);
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#a8700c', emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85, side: THREE.DoubleSide });
  const shape = [[0.66, 0], [0.7, 0.04], [0.6, 0.14], [0.48, 0.36], [0.43, 0.62], [0.4, 0.86], [0.3, 1.0], [0.16, 1.06], [0, 1.08]].map(([x, y]) => new THREE.Vector2(x, y));
  hung.add(new THREE.Mesh(new THREE.LatheGeometry(shape, 28), gold));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 16), gold);
  ring.position.y = 1.14;
  hung.add(ring);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshStandardMaterial({ color: '#7a4c12', roughness: 0.5 }));
  clapper.position.y = 0.1;
  hung.add(clapper);
  g.scale.setScalar(size);
  return g;
}

// The fourth episode's chapters, where each starts among the stages, and the
// cage of a chapter's bell on its map (isle-bells.js bellCage: where the bell
// hangs, where Jinx perches on its roof).
const BELL_FROM = CHAPTERS.findIndex((ch) => ch.episode === 4) + 1;
const BELL_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 4);
const cageOf = (m) => ({ bell: m.hub.bell, perch: m.hub.perch ?? [m.hub.bell[0], m.hub.bell[1] + 6, m.hub.bell[2]] });

// ------------------------------------------------------------ the intro, episode 4

// Its intro: dawn over Adventure Isle, its five Golden Bells ringing round
// the lighthouse's lantern; Jinx the Magpie swooping down in the night, all
// delight, and flying off with them all; each of his Puzzle Isles with a bell
// locked in a cage, and Jinx on its roof daring you; the last bell with him
// in his own nest; and you and your friends by the first cage, in Bellbuoy
// Bay, Jinx laughing at you from its roof.

// What Jinx says on the roof of each of his cages.
const JINX_DARES = ['Find my shinies, if you can!', 'Chicks everywhere! Ha!', 'Sing my song, if you can!', 'Mind the wind! Ha ha!'];

function intro4() {
  const shore = isle(1, { freed: true });
  const { light: L } = shoreSpots(shore);
  const bay = isle(BELL_FROM);
  const nestM = isle(BELL_FROM + 4);
  const nestQ = nestM.quests.find((q) => q.kind === 'jinx');
  const perch = nestQ.perch;
  const r = reel();
  const ringAt = (i, t) => {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    return { x: L[0] + Math.cos(a) * 3.4, y: L[1] - 2.5, z: L[2] + Math.sin(a) * 3.4, rz: Math.sin(t * 3.2 + i) * 0.35 };
  };

  // 1. Dawn: five Golden Bells ringing round the lighthouse's lantern.
  r.add({
    name: 'dawn',
    dur: 7,
    world: shore,
    time: (t) => 0.24 + t * 0.004,
    cut: 'fade',
    speak: 0.8,
    lines: [['teller', 'Every morning, five Golden Bells rang Adventure Isle awake. Ding, dong!']],
    setup() {
      for (let i = 0; i < 5; i++) prop(goldenBell(1), (t) => ringAt(i, t));
    },
    fx(t) {
      if (Math.random() < 0.05) renderer.effects.notes(L[0] + (Math.random() - 0.5) * 8, L[1] - 1, L[2] + (Math.random() - 0.5) * 8);
    },
    camera: keys([
      { t: 0, pos: [L[0] + 34, SEA + 6, L[2] - 44], look: [L[0], L[1] - 3, L[2]], fov: 46 },
      { t: 7, pos: [L[0] + 8, L[1] + 1, L[2] - 10], look: [L[0], L[1] - 2.5, L[2]], fov: 46 },
    ]),
  });

  // 2. Night: Jinx swoops down on to the lantern, can hardly believe his eyes,
  // and off he flies with every one of them.
  const swoop = r.add({
    name: 'swoop',
    dur: 8,
    world: shore,
    time: 0.03,
    cut: 'fade',
    lines: [
      ['jinx', 'Ooh! So shiny! I want them all!', { at: 2.5 }],
      ['teller', 'One night, Jinx the Magpie, the cheekiest bird on the seven seas, carried them all off!', { gap: 0.6 }],
      ['jinx', 'Finders keepers!', { gap: 0.3, pan: 0.4 }],
    ],
    keepCamera: true,
    marks: (s) => ({ off: s.said[0].end + 0.2 }),
    setup(shot) {
      const { off } = shot.marks(shot);
      const jinx = (t) => {
        if (t < 2.4) return { x: L[0] - 30 + t * 12.5, y: L[1] + 8 - t * 3.2, z: L[2] + 18 - t * 7.2 };
        if (t < off) return { x: L[0] + 0.5, y: L[1] + 0.4, z: L[2] + 1 };
        const u = t - off;
        return { x: L[0] + u * 9, y: L[1] + 1 + u * 3, z: L[2] - u * 7 };
      };
      voiced(
        critter('magpie', (t) => ({ ...jinx(t), yaw: t < 2.4 ? 0.9 : t < off ? -0.6 : 2.2, state: t >= 2.4 && t < off ? 'idle' : 'fly', moving: true })),
        'jinx',
      );
      for (let i = 0; i < 5; i++) {
        prop(goldenBell(1), (t) => {
          const home = ringAt(i, 0);
          if (t < off + i * 0.12) return { ...home, rz: t > 2.4 ? Math.sin(t * 20) * 0.2 : 0 };
          const j = jinx(t);
          const u = ease((t - off - i * 0.12) / 0.8);
          return { x: lerp(home.x, j.x - 1 - i * 0.9, u), y: lerp(home.y, j.y - 1.5 - i * 0.35, u), z: lerp(home.z, j.z + i * 0.7, u), rz: Math.sin(t * 8 + i) * 0.4 };
        });
      }
    },
    fx(t) {
      once(swoop, 'grab', t, swoop.marks(swoop).off - 0.2, () => renderer.effects.sparkles(L[0], L[1] - 1, L[2], 60, ['#ffd84d', '#fff3a0', '#ffffff']));
    },
    camera: later((shot) => {
      const { off } = shot.marks(shot);
      return keys([
        { t: 0, pos: [L[0] - 14, L[1] + 2, L[2] + 16], look: [L[0] - 6, L[1] + 2, L[2] + 6], fov: 52 },
        { t: 2.6, pos: [L[0] - 8, L[1] + 1, L[2] + 10], look: [L[0], L[1] - 1, L[2]], fov: 50 },
        // (In on him while he gloats over them.)
        { t: off - 0.2, pos: [L[0] - 4.5, L[1] + 1.2, L[2] + 6], look: [L[0] + 0.5, L[1] + 0.6, L[2] + 1], fov: 46 },
        { t: off + 4.6, pos: [L[0] - 10, L[1] + 4, L[2] + 14], look: [L[0] + 22, L[1] + 12, L[2] - 22], fov: 54 },
      ]);
    }),
  });

  // 3. His Puzzle Isles: each bell in a cage, Jinx on its roof, daring you.
  for (const [i, ch] of BELL_CHAPTERS.slice(0, 4).entries()) {
    const m = isle(BELL_FROM + i);
    const { bell, perch: roof } = cageOf(m);
    const a0 = 0.5 + i * 1.1;
    const shot = r.add({
      name: `cage${i}`,
      dur: 2.9,
      fixed: true,
      world: m,
      time: 0.36,
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.35,
      lines: [['jinx', JINX_DARES[i], { max: 2.3 }]],
      setup() {
        voiced(
          critter('magpie', (t) => ({ x: roof[0] + 0.5, y: roof[1], z: roof[2] + 0.5, yaw: a0 + Math.sin(t * 2) * 0.4, state: 'idle' })),
          'jinx',
        );
      },
      camera: (t) => orbit([bell[0] + 0.5, bell[1] + 1, bell[2] + 0.5], 13, 3, a0, a0 + 0.4, 2.9, 48)(t),
    });
    r.over(nameCard(shot.start + 0.15, 2.6, `${ch.icon} ${ch.name}`, ch.quests.map((q) => `${questIcon(q)} ${q.name}`).join(' · '), { top: true }));
  }

  // 4. The last bell, in his own nest, and Jinx chattering on top of it.
  r.add({
    name: 'nest',
    dur: 5.5,
    world: nestM,
    time: 0.3,
    cut: 'flash',
    lines: [
      ['teller', 'The last bell he keeps in his own nest.'],
      ['jinx', 'Catch me if you can! Ha ha!', { gap: 0.4 }],
    ],
    setup() {
      voiced(
        critter('magpie', (t) => ({ x: perch[0] + 0.5, y: perch[1], z: perch[2] + 0.5, yaw: 0.2 + Math.sin(t * 3) * 0.3, state: t % 1.6 < 0.3 ? 'hop' : 'idle' })),
        'jinx',
      );
      prop(goldenBell(1.1), (t) => ({ x: perch[0] + 3, y: perch[1] + 2.6, z: perch[2] + 1, rz: Math.sin(t * 2.4) * 0.25 }));
    },
    camera: keys([
      { t: 0, pos: [perch[0] + 12, perch[1] + 11, perch[2] + 22], look: [perch[0], perch[1] + 1, perch[2]], fov: 54 },
      { t: 5.5, pos: [perch[0] + 4, perch[1] + 4, perch[2] + 12], look: [perch[0], perch[1] + 1.4, perch[2]], fov: 46 },
    ]),
  });

  // 5. You by the first cage, in Bellbuoy Bay, Jinx on its roof; and the title.
  const sp = bay.world.spawn;
  const { bell, perch: roof } = cageOf(bay);
  const start = r.add({
    name: 'bay',
    dur: 9,
    world: bay,
    time: 0.32,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'No monsters this time — only tricks!'],
      ['girl', 'A cage? With locks on it?', { gap: 0.4 }],
      ['boy', 'Then let’s beat his challenges!', { gap: 0.3 }],
      ['jinx', 'Bet you can’t!', { gap: 0.3, pan: -0.3 }],
      ['teller', 'The Golden Bells!', { gap: 0.6, quiet: true }],
    ],
    hold: 3.2,
    marks: (s) => ({ title: s.said[4].at - 0.2 }),
    setup(shot) {
      const [, cage, go] = shot.said;
      voiced(
        critter('magpie', (t) => ({ x: roof[0] + 0.5, y: roof[1], z: roof[2] + 0.5, yaw: 1.4 + Math.sin(t * 1.5) * 0.5, state: 'idle' })),
        'jinx',
      );
      for (const i of [0, 1, 2]) {
        const x = bell[0] + 6 + i * 1.5;
        const z = bell[2] - 2 + i * 1.6;
        hero(i, (t) => ({ x, y: groundY(bay.world, x, z), z, yaw: Math.atan2(bell[0] - x, bell[2] - z), emote: t < cage.end ? 'surprise' : t < go.end ? 'wave' : 'cheer', anim: ANIM.idle }));
      }
    },
    camera: keys([
      { t: 0, pos: [bell[0] + 13, bell[1] + 1, bell[2] + 5], look: [bell[0] + 2, bell[1], bell[2]], fov: 48 },
      { t: 3.2, pos: [bell[0] + 14, bell[1] + 2.5, bell[2] + 7], look: [bell[0] + 2, bell[1] + 1, bell[2]], fov: 48 },
      { t: 9, pos: [sp.x + 6, sp.y + 24, sp.z + 24], look: [64, sp.y + 2, 50], fov: 56 },
    ]),
  });
  const title = start.start + start.marks(start).title;
  r.over(titleCard(title, start.start + start.dur - title - 0.2, 'The Golden Bells', 'Episode 4 · Win back all five bells — together!', { size: 78 }));
  return r.done({ poster: title + 1.6 });
}

// ------------------------------------------------------------ the ending, episode 4

// Its ending: Jinx caught at last, dazzled on the clearing below his nest,
// and owning up; the five Golden Bells flying home out of it; the party round
// the open cage in Bellbuoy Bay, the monkeys, chicks and sheep there too, the
// bells ringing over it; the credits round the bay's lighthouse; and Jinx at
// dawn, listening to the bells as good as gold — well, almost — with a
// present for you.
function ending4() {
  const nestM = isle(BELL_FROM + 4);
  const q = nestM.quests.find((o) => o.kind === 'jinx');
  const land = [q.land[0] + 0.5, q.land[1], q.land[2] + 0.5];
  const perch = q.perch;
  // (An island of its own, not the intro's: its cage open, the bars at its
  // front gone, every lock lit.)
  const bay = isle(BELL_FROM, { freed: true });
  if (!bay.opened) {
    for (let k = 0; k < bay.hub.open.length; k += 4) bay.world.set(bay.hub.open[k], bay.hub.open[k + 1], bay.hub.open[k + 2], bay.hub.open[k + 3]);
    for (const [i, c] of bay.hub.locks.entries()) bay.world.set(c[0], c[1], c[2], B.ESCAPE_BUTTONS_ON[i]);
    bay.opened = true;
  }
  const { bell, perch: roof } = cageOf(bay);
  const lighthouseAt = [58.5, groundY(bay.world, 58, 24), 24.5];
  const gold = ['#ffcf4a', '#ffe08a', '#fff3c4', '#ffb020'];
  const r = reel();

  // 1. Jinx, dazzled on the clearing, giving up — caught.
  const caught = r.add({
    name: 'caught',
    dur: 6,
    world: nestM,
    time: 0.34,
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['jinx', 'Ooh, I’m all dizzy… All right, all right, you caught me!'],
      ['teller', 'Caught! Jinx the Magpie was caught, fair and square.', { gap: 0.5 }],
    ],
    marks: (s) => ({ caught: s.said[0].end }),
    setup(shot) {
      const { caught: at } = shot.marks(shot);
      voiced(
        critter('magpie', (t) => ({ x: land[0], y: land[1], z: land[2], yaw: 0.3, state: 'idle', roll: t < at ? Math.sin(t * 6) * 0.15 : 0 })),
        'jinx',
      );
      for (const i of [0, 1, 2]) {
        const a = -0.6 + i * 0.6;
        const x = land[0] + Math.sin(a) * 3.6;
        const z = land[2] + Math.cos(a) * 3.6;
        hero(i, (t) => ({ x, y: land[1], z, yaw: a + Math.PI, emote: t < at ? 'surprise' : 'cheer', anim: ANIM.idle }));
      }
    },
    fx(t) {
      const { caught: at } = caught.marks(caught);
      if (t < at) renderer.effects.dizzy(land[0], land[1] + 2.3, land[2], t, 0.6);
      once(caught, 'caught', t, at, () => {
        renderer.effects.sparkles(land[0], land[1] + 1.4, land[2], 110, gold);
        renderer.effects.stars(land[0], land[1] + 1.6, land[2], 12);
        renderer.sky.flash = 1;
      });
    },
    camera: keys([
      { t: 0, pos: [land[0] + 2, land[1] + 2.4, land[2] + 8.5], look: [land[0], land[1] + 1.2, land[2]], fov: 50 },
      { t: 6, pos: [land[0] + 4, land[1] + 4.5, land[2] + 11], look: [land[0], land[1] + 1.6, land[2]], fov: 54 },
    ]),
  });

  // 2. The five Golden Bells, flying home out of his nest, and Jinx owning up.
  r.add({
    name: 'home',
    dur: 7.5,
    world: nestM,
    time: 0.36,
    cut: 'flash',
    lines: [
      ['jinx', 'Here, have them back. Playing with you was more fun anyway!'],
      ['teller', 'All he ever wanted was someone to play with.', { gap: 0.5 }],
    ],
    setup() {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        prop(goldenBell(1.2), (t) => {
          const u = ease((t - i * 0.25) / 4);
          return { x: perch[0] + Math.cos(a) * (2 + u * 6) + u * 10, y: perch[1] + 1 + u * 16, z: perch[2] + Math.sin(a) * (2 + u * 6) + u * 40, rz: Math.sin(t * 5 + i) * 0.35 };
        });
      }
      voiced(
        critter('magpie', (t) => ({ x: perch[0] + 0.5, y: perch[1], z: perch[2] + 0.5, yaw: 0.2 + Math.sin(t * 1.3) * 0.3, state: 'idle' })),
        'jinx',
      );
    },
    fx(t) {
      if (Math.random() < 0.12) renderer.effects.notes(perch[0] + Math.random() * 10, perch[1] + 4 + t * 2, perch[2] + 6 + t * 5);
    },
    camera: keys([
      { t: 0, pos: [perch[0] - 10, perch[1] + 4, perch[2] - 12], look: [perch[0], perch[1] + 2, perch[2]], fov: 52 },
      { t: 7.5, pos: [perch[0] - 14, perch[1] + 10, perch[2] - 10], look: [perch[0] + 8, perch[1] + 14, perch[2] + 30], fov: 56 },
    ]),
  });

  // 3. The party round the open cage, the bells ringing over it.
  const party = r.add({
    name: 'party',
    dur: 8.5,
    world: bay,
    time: 0.36,
    cut: 'fade',
    lines: [
      ['teller', 'Ding, dong! All five Golden Bells ring out over Adventure Isle again!'],
      ['bunny', 'Listen to them ring!', { gap: 0.4, pan: 0.3 }],
      ['teller', 'Thank you, heroes!', { gap: 0.6 }],
    ],
    setup() {
      for (let i = 0; i < 5; i++) prop(goldenBell(0.9), (t) => ({ x: bell[0] + 0.5 + (i - 2) * 2.2, y: bell[1] + 8.5, z: bell[2] + 0.5, rz: Math.sin(t * 3 + i * 0.9) * 0.4 }));
      critter('magpie', (t) => ({ x: roof[0] + 0.5, y: roof[1], z: roof[2] + 0.5, yaw: 1.6, state: t % 2 < 0.4 ? 'hop' : 'idle' }));
      for (const i of [0, 1, 2]) {
        const x = bell[0] + 7 + i * 1.6;
        const z = bell[2] - 1.5 + i * 1.4;
        hero(i, () => ({ x, y: groundY(bay.world, x, z), z, yaw: -Math.PI / 2, emote: i === 1 ? 'dance' : 'cheer', anim: ANIM.idle }));
      }
      // Coco, Kiki and Bobo, friends now.
      for (let i = 0; i < 3; i++) {
        const x = bell[0] + 5 + i * 1.3;
        const z = bell[2] + 4.5;
        critter('monkey', (t) => ({ x, y: groundY(bay.world, x, z), z, yaw: Math.PI + 0.4, state: (t + i) % 2 < 1 ? 'happy' : 'idle' }));
      }
      for (let i = 0; i < 4; i++) {
        const x = bell[0] + 5 + i * 0.8;
        const z = bell[2] - 5;
        critter('chick', (t) => ({ x: x + Math.sin(t * 2 + i) * 0.3, y: groundY(bay.world, x, z), z, yaw: 0.4 * i, state: 'walk', moving: true }));
      }
      for (let i = 0; i < 2; i++) {
        const x = bell[0] + 10 + i * 1.8;
        const z = bell[2] + 3;
        critter('sheep', () => ({ x, y: groundY(bay.world, x, z), z, yaw: -1.2, state: 'eat' }));
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(bell[0] - 20 + Math.random() * 40, bell[1] + 16 + Math.random() * 10, bell[2] - 20 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(bell[0] + 4, bell[1] + 4, bell[2], 160, 1.5);
      if (Math.random() < 0.1) renderer.effects.notes(bell[0] + (Math.random() - 0.5) * 10, bell[1] + 9, bell[2] + (Math.random() - 0.5) * 3);
    },
    camera: keys([
      { t: 0, pos: [bell[0] + 17, bell[1] - 0.6, bell[2] + 6], look: [bell[0] + 2, bell[1] + 2.4, bell[2]], fov: 54 },
      { t: 8.5, pos: [bell[0] + 21, bell[1] + 4, bell[2] + 10], look: [bell[0], bell[1] + 5, bell[2]], fov: 58 },
    ]),
  });

  // 4. The credits, round the bay's lighthouse at sunset.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: bay,
    time: 0.71,
    cut: 'fade',
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(lighthouseAt[0] - 20 + Math.random() * 40, lighthouseAt[1] + 16 + Math.random() * 8, lighthouseAt[2] + 10 + Math.random() * 30);
    },
    camera: orbit([lighthouseAt[0], lighthouseAt[1] + 6, lighthouseAt[2]], 34, 8, 0.6, -0.3, 14, 50),
  });
  r.over(roll(credits.start + 0.3, 13.5, ['#The Golden Bells', 'Episode 4', '', '#Starring', 'You and your friends', '', '#and', '🐦 Jinx the Magpie', '🐒 Coco, Kiki and Bobo', '🐥 the chicks of Henhouse Hills', '🐑 the sheep of Kite Cliffs', '', '#The five Puzzle Isles', ...BELL_CHAPTERS.map((ch) => ch.icon + ' ' + ch.name), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 5. Dawn: the bells ring, and Jinx listens — as good as gold. Almost. And
  // he has a present for you: an old sea chart. The story goes on, in the
  // fifth episode.
  const teaser = r.add({
    name: 'teaser',
    dur: 7,
    world: bay,
    time: 0.26,
    cut: 'fade',
    out: 'fade',
    lines: [
      ['teller', 'Now Jinx perches by the bells every morning to listen, as good as gold. Well… almost.'],
      ['jinx', 'Psst! For you. My best shiny of all: an old sea chart!', { gap: 0.5 }],
    ],
    hold: 3,
    marks: (s) => ({ title: s.said[1].end + 0.3 }),
    setup(shot) {
      const psst = shot.said[1].at;
      // (The bells in a row behind him, as the camera sees it.)
      for (let i = 0; i < 5; i++) prop(goldenBell(0.8), (t) => ({ x: roof[0] - 3, y: roof[1] + 4.2, z: roof[2] + 0.5 + (i - 2) * 2.2, rz: Math.sin(t * 2.6 + i * 0.9) * 0.3 }));
      voiced(
        critter('magpie', (t) => ({ x: roof[0] + 0.5, y: roof[1], z: roof[2] + 0.5, yaw: t < psst - 0.5 ? 1.6 : 1.6 + Math.min(1, (t - psst + 0.5) * 2) * 1.5, state: 'idle' })),
        'jinx',
      );
    },
    camera: keys([
      { t: 0, pos: [roof[0] + 10, roof[1] + 1.5, roof[2] + 2], look: [roof[0], roof[1] + 1.6, roof[2]], fov: 46 },
      { t: 7, pos: [roof[0] + 7.5, roof[1] + 2, roof[2] + 1.5], look: [roof[0], roof[1] + 1.6, roof[2]], fov: 42 },
    ]),
  });
  const title = teaser.start + teaser.marks(teaser).title;
  r.over(titleCard(title, teaser.start + teaser.dur - title - 0.2, 'The story goes on…', 'An old sea chart from Jinx: Episode 5, Toon Isle', { size: 70 }));
  return r.done({ poster: party.start + 6 });
}

// ------------------------------------------------------------ the fifth episode

// A Sky Lantern (the fifth episode's): a big red paper lantern, ribbed, gold
// at its top and foot, glowing from inside while it is lit; lit: a function
// of the shot's time saying whether it is.
function skyLantern(size = 1, lit = () => true) {
  const g = new THREE.Group();
  const paper = toonMat('#ff5a4a', 0.9);
  const dark = toonMat('#c8463c', 0);
  const gold = toonMat('#ffcf4a', 0.2);
  const shape = [0, 0.15, 0.55, 0.85, 1.0, 1.02, 1.0, 0.85, 0.55, 0.15, 0].map((r, i) => new THREE.Vector2(Math.max(0.01, r * 1.05), i * 0.26));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(shape, 24), paper);
  shell.position.y = -1.3;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.28, 16), gold);
  cap.position.y = 1.45;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.28, 16), gold);
  foot.position.y = -1.42;
  g.add(shell, cap, foot);
  g.scale.setScalar(size);
  g.userData.light = (t) => {
    shell.material = lit(t) ? paper : dark;
  };
  return g;
}
const toonMat = (color, glow) => toon(color, glow ? { emissive: glow } : {});

// The Cloud Blanket over the whole of a Toon Isle island, as the game draws
// it (isle-battles-view.js readFog, render/cartoon-clouds.js): every tile
// hidden but those round `clear` ([x, z, r] each).
function blanket(world, clear = []) {
  const tile = 8;
  const w = Math.ceil(world.W / tile);
  const h = Math.ceil(world.D / tile);
  const fog = { tile, w, h, seen: new Uint8Array(w * h), at: new Float64Array(w * h).fill(Infinity), count: 0 };
  for (const [x, z, r] of clear) unveil(fog, x, z, r);
  return fog;
}

// The clouds rolled back round (x, z), as far as r: the tiles newly seen.
function unveil(fog, x, z, r) {
  const out = [];
  for (let i = 0; i < fog.w; i++) {
    for (let j = 0; j < fog.h; j++) {
      const k = i * fog.h + j;
      if (fog.seen[k]) continue;
      const dx = Math.max(i * fog.tile - x, 0, x - (i + 1) * fog.tile);
      const dz = Math.max(j * fog.tile - z, 0, z - (j + 1) * fog.tile);
      if (dx * dx + dz * dz > r * r) continue;
      fog.seen[k] = 1;
      fog.count++;
      out.push(k);
    }
  }
  return out;
}

// Trees of every kind, each from its foot (blocks.js WILD_TREES, TOON_TREES).
const TREE_FEET = new Set([...B.WILD_TREES, ...B.TOON_TREES]);

// A tree of kind `id` to film from r away, and from where: the one, and the
// angle round it (as orbit takes it), whose line of sight, level with its
// top, passes farthest outside every other tree's crown (each as wide and
// tall as its trunk is tall: render/cartoon-plants.js) and over the ground,
// as near the angle `prefer` as it can; and how high its top is (a giant
// toadstool's cap) over its foot.
function clearestTree(world, id, r, prefer) {
  const trees = [];
  const want = [];
  for (let x = 40; x < 216; x++) {
    for (let z = 40; z < 216; z++) {
      for (let y = world.H - 2; y > SEA - 6; y--) {
        const b = world.get(x, y, z);
        if (!TREE_FEET.has(b)) continue;
        let trunk = 0;
        while (world.get(x, y + 1 + trunk, z) === B.TREE_CORE) trunk++;
        const tree = { x: x + 0.5, y, z: z + 0.5, size: trunk + 1.2 };
        trees.push(tree);
        if (b === id && x >= 60 && x < 200 && z >= 60 && z < 200) want.push(tree);
      }
    }
  }
  let best = null;
  for (const t of want) {
    const cap = 0.97 * t.size;
    const h = t.y + cap;
    const near = trees.filter((o) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < r + 8);
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const dx = Math.sin(a) * r;
      const dz = Math.cos(a) * r;
      let clear = 4;
      for (const o of near) {
        // (Over its crown or under it: clear of it.)
        if (h < o.y + 0.35 * o.size - 0.5 || h > o.y + 1.5 * o.size + 0.5) continue;
        const s = Math.max(0, Math.min(1, ((o.x - t.x) * dx + (o.z - t.z) * dz) / (r * r)));
        clear = Math.min(clear, Math.hypot(t.x + dx * s - o.x, t.z + dz * s - o.z) - 0.7 * o.size);
      }
      for (let s = 0.15; s <= 1; s += 0.05) if (groundY(world, t.x + dx * s, t.z + dz * s) > h - 0.8) clear = Math.min(clear, -2);
      const score = clear - 0.4 * Math.abs(Math.atan2(Math.sin(a - prefer), Math.cos(a - prefer)));
      if (!best || score > best.score) best = { score, at: [t.x, t.y, t.z], angle: a, cap };
    }
  }
  return best ?? { at: [128.5, SEA + 4, 128.5], angle: prefer, cap: 4 };
}

const TOON_FROM = CHAPTERS.findIndex((ch) => ch.episode === 5) + 1;
const TOON_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 5);

// ------------------------------------------------------------ the intro, episode 5

// Its intro: you and your friends in a little boat out at sea, sailing up to a
// mountain of cloud — Toon Isle under Baron Bluster's Cloud Blanket; the Baron
// himself, laughing over it, blowing out its five Sky Lanterns one by one;
// under the clouds, the Big Bads of its corners, each with something to say;
// the Baron daring you up to Thunder Top; and you on the beach of Lollipop
// Bay, the clouds rolling back as you go.

// Who each corner's Big Bad is in the cast, and what it says.
const BIG_BADS = [
  ['snapjaw', 'Snap! Snap! Snap!'],
  ['thumpwood', 'Who goes there? Thump!'],
  ['rumbletooth', 'Roar! I am the biggest!'],
  ['blink', 'I see you! Blink, blink!'],
];

function intro5() {
  const bay = isle(TOON_FROM);
  const top = isle(TOON_FROM + 4);
  const sp = bay.world.spawn;
  const lantern = bay.hub.lantern;
  const r = reel();

  // 1. Out at sea, the three of you sailing up to a mountain of cloud.
  r.add({
    name: 'sea',
    dur: 8,
    world: bay,
    time: 0.3,
    cut: 'fade',
    speak: 0.7,
    lines: [
      ['teller', 'Jinx’s old sea chart led you to Toon Isle: the biggest island on the seven seas — where everything looks like a cartoon!'],
      ['girl', 'Look! A mountain made of clouds!', { gap: 0.5 }],
    ],
    setup() {
      renderer.setFog(blanket(bay.world));
      const at = (t) => ({ x: sp.x + 4, y: SEA + 0.9, z: sp.z + 44 - t * 1.6 });
      critter('boat', (t) => ({ ...at(t), yaw: Math.PI, moving: true }));
      for (const i of [0, 1, 2]) hero(i, (t) => ({ ...at(t), x: sp.x + 4 + (i - 1) * 0.55, y: SEA + 1.25, yaw: Math.PI, anim: ANIM.sit }));
    },
    // (Behind the boat, the mountain of cloud ahead of it.)
    keepCamera: true,
    camera: (t) => {
      const z = sp.z + 44 - t * 1.6;
      const k = ease(t / 11);
      return { pos: [sp.x + 4 + lerp(4, 2, k), SEA + lerp(3.4, 2.8, k), z + lerp(10, 7.5, k)], look: [sp.x + 3, SEA + lerp(1.6, 3.2, k), z - 20], fov: 50 };
    },
  });

  // 2. Baron Bluster over the clouds, blowing out the Sky Lanterns one by one.
  const cx = 128;
  const cz = 120;
  const cy = SEA + 30;
  const blow = r.add({
    name: 'blow',
    dur: 8,
    world: bay,
    time: 0.34,
    cut: 'cut',
    lines: [
      ['bluster', 'Out you go!', { at: 0.9 }],
      ['bluster', 'And you!', { at: 2.4 }],
      ['bluster', 'And you, and you, and you! Ho ho!', { at: 3.7 }],
      ['teller', 'Baron Bluster blew out all five Sky Lanterns — and pulled his Cloud Blanket over the whole island!', { gap: 0.5 }],
    ],
    setup() {
      renderer.setFog(blanket(bay.world));
      voiced(
        monster('bluster', (t) => ({ x: cx, y: cy + Math.sin(t * 1.3) * 0.4, z: cz, yaw: 0.4 + Math.sin(t * 0.8) * 0.3, state: Math.floor(t / 1.6) % 2 ? 'puff' : 'giggle', scale: 1.4 })),
        'bluster',
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const out = 1.4 + i * 1.3;
        const l = skyLantern(0.9, (t) => t < out);
        prop(l, (t) => {
          l.userData.light(t);
          return { x: cx + Math.cos(a + t * 0.2) * 7, y: cy - 1 + Math.sin(t * 1.6 + i) * 0.5, z: cz + Math.sin(a + t * 0.2) * 7 };
        });
      }
    },
    fx(t) {
      for (let i = 0; i < 5; i++) {
        once(blow, `out${i}`, t, 1.4 + i * 1.3, () => {
          const a = (i / 5) * Math.PI * 2 + (1.4 + i * 1.3) * 0.2;
          for (let k = 0; k < 6; k++) renderer.effects.add('puff', cx + Math.cos(a) * 7, cy - 0.5, cz + Math.sin(a) * 7, { vy: 1, size: 0.6, life: 0.8, grow: 1.4, color: '#e6defa', delay: k * 0.03 });
        });
      }
    },
    keepCamera: true,
    camera: later((shot) => orbit([cx, cy - 1, cz], 17, 2, 0.3, 0.3 + shot.dur * 0.1, shot.dur, 50)),
  });

  // 3. Under the clouds: the Big Bad of each corner, and its battles.
  for (const [i, ch] of TOON_CHAPTERS.slice(0, 4).entries()) {
    const m = isle(TOON_FROM + i);
    const hunt = m.battles.find((b) => b.kind === 'hunt');
    const [hx, hz] = hunt.range[4];
    const beast = ch.battles.find((b) => b.kind === 'hunt').beast;
    const a0 = 0.6 + i * 1.3;
    const camera = orbit([hx, groundY(m.world, hx, hz) + 2, hz], 11, 2.5, a0, a0 + 0.45, 3, 48);
    const [who, says] = BIG_BADS[i];
    const shot = r.add({
      name: `bad${i}`,
      dur: 3,
      fixed: true,
      world: m,
      time: 0.38,
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.35,
      lines: [[who, says, { max: 2.4 }]],
      setup() {
        renderer.setFog(null);
        // Face on to the camera, swaying its head a little.
        voiced(
          monster(beast, (t) => ({ x: hx, y: groundY(m.world, hx, hz), z: hz, yaw: towards(camera(t).pos, hx, hz) + Math.sin(t) * 0.3, state: t < 2.5 ? 'idle' : 'chase' })),
          who,
          0.7,
        );
      },
      camera,
    });
    r.over(nameCard(shot.start + 0.15, 2.7, `${ch.icon} ${ch.name}`, ch.battles.map((b) => `${BATTLE_ICONS[b.kind]} ${b.name}`).join(' · '), { top: true }));
  }

  // 4. Thunder Top: the Baron over his arena, lightning all round, daring you.
  const arena = top.battles.find((b) => b.kind === 'showdown');
  const thunder = r.add({
    name: 'top',
    dur: 6,
    world: top,
    time: 0.4,
    weather: 'cloudy',
    cut: 'flash',
    lines: [
      ['bluster', 'Come up to Thunder Top, if you dare! Ho ho ho!'],
      ['teller', 'And his Storm Gang is everywhere under the clouds!', { gap: 0.5 }],
    ],
    setup() {
      renderer.setFog(null);
      voiced(
        monster('bluster', (t) => {
          const x = arena.x + Math.sin(t * 0.5) * 3;
          const z = arena.z + Math.cos(t * 0.5) * 3;
          return { x, y: arena.y + 8 + Math.sin(t * 1.3) * 0.4, z, yaw: towards(thunder.camera(t).pos, x, z) + Math.sin(t * 0.9) * 0.25, state: t % 2 < 1 ? 'hurl' : 'giggle' };
        }),
        'bluster',
      );
    },
    fx(t) {
      for (const k of [1.2, 3, 4.6, 6.6]) once(thunder, `bolt${k}`, t, k, () => strike(top.world, arena.x + Math.sin(k * 3) * 9, arena.z + Math.cos(k * 3) * 9, [arena.x + 18, 0, arena.z + 22]));
    },
    keepCamera: true,
    camera: later((shot) =>
      keys([
        { t: 0, pos: [arena.x + 10, arena.y + 5, arena.z + 13], look: [arena.x, arena.y + 7.5, arena.z], fov: 50 },
        { t: shot.dur, pos: [arena.x + 7, arena.y + 6, arena.z + 9], look: [arena.x, arena.y + 8.2, arena.z], fov: 48 },
      ]),
    ),
  });

  // 5. You on the beach of Lollipop Bay, the clouds rolling back as you go;
  // and the title.
  const fog = blanket(bay.world, [[sp.x, sp.z, 22]]);
  const way = bay.roads[0];
  const walkAt = (t, lag) => {
    const s = Math.max(0, t * 2.6 - lag);
    let i = 0;
    let left = s;
    while (i < way.length - 2 && left > Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1])) {
      left -= Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]);
      i++;
    }
    const [ax, az] = way[i];
    const [bx, bz] = way[i + 1];
    const d = Math.hypot(bx - ax, bz - az) || 1;
    const k = Math.min(1, left / d);
    return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az) };
  };
  const walk = r.add({
    name: 'walk',
    dur: 10,
    world: bay,
    time: 0.3,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'But wherever you go, the clouds roll back — for everyone!'],
      ['bunny', 'Look! The clouds are moving!', { gap: 0.4 }],
      ['boy', 'Come on! Let’s light those lanterns!', { gap: 0.3 }],
      ['teller', 'Toon Isle!', { gap: 0.6, quiet: true }],
    ],
    hold: 3.4,
    marks: (s) => ({ title: s.said[3].at - 0.2 }),
    setup(shot) {
      renderer.setFog(fog);
      const { title } = shot.marks(shot);
      // (Walking slower, to stay in the picture as long as the shot is.)
      const pace = 10 / shot.dur;
      for (const i of [0, 1, 2]) {
        hero(i, (t) => {
          const p = walkAt(t * pace, i * 1.6);
          const x = p.x + (i - 1) * 1.2;
          return { x, y: groundY(bay.world, x, p.z), z: p.z, yaw: p.yaw, anim: t > 0.3 ? ANIM.walk : ANIM.idle, speed: 2.6 * pace, emote: t > title ? 'cheer' : undefined };
        });
      }
      prop(skyLantern(1, () => false), () => ({ x: lantern[0] + 0.5, y: lantern[1] + 2.6, z: lantern[2] + 0.5 }));
    },
    fx(t) {
      const lead = walkAt((t * 10) / walk.dur, 0);
      const fresh = unveil(fog, lead.x, lead.z, 22);
      if (fresh.length) renderer.fogChanged(fog, fresh);
    },
    camera: keys([
      { t: 0, pos: [sp.x + 9, sp.y + 4, sp.z + 12], look: [sp.x, sp.y + 1.5, sp.z - 4], fov: 50 },
      { t: 10, pos: [sp.x + 16, sp.y + 22, sp.z + 26], look: [sp.x - 4, sp.y + 2, sp.z - 40], fov: 56 },
    ]),
  });
  const title = walk.start + walk.marks(walk).title;
  r.over(titleCard(title, walk.start + walk.dur - title - 0.2, 'Toon Isle', 'Episode 5 · Light all five Sky Lanterns — together!', { size: 84 }));
  return r.done({ poster: title + 1.8 });
}

// ------------------------------------------------------------ the ending, episode 5

// Its ending: Baron Bluster popped on his arena, whizzing round and round
// and shrinking to a little white cloud; the five Sky Lanterns floating up
// together; the Cloud Blanket blowing away off Lollipop Bay; everyone on the
// beach under the lanterns, with fireworks; the credits; and the little cloud
// watering the toadstools, politely — with a present for you.
function ending5() {
  const top = isle(TOON_FROM + 4);
  const bay = isle(TOON_FROM);
  const woods = isle(TOON_FROM + 1);
  const arena = top.battles.find((b) => b.kind === 'showdown');
  const lantern = bay.hub.lantern;
  const sp = bay.world.spawn;
  const r = reel();

  // 1. Pop! The Baron whizzes round and round over his arena, shrinking.
  const pop = r.add({
    name: 'pop',
    dur: 7,
    world: top,
    time: 0.42,
    cut: 'fade',
    speak: 0.3,
    lines: [
      ['bluster', 'No! Not my top hat!'],
      ['teller', 'Baron Bluster is popped, top hat and all! Off he whizzes like a burst balloon, round and round, shrinking as he goes…', { gap: 0.6 }],
    ],
    marks: (s) => ({ pop: s.said[0].end + 0.1 }),
    setup(shot) {
      const { pop: at } = shot.marks(shot);
      const whizz = Math.max(5, shot.dur - at - 0.5);
      voiced(
        monster('bluster', (t) => {
          const u = Math.max(0, t - at);
          const k = ease(Math.min(1, u / whizz));
          const a = u * (3 + u * 1.2 * (5 / whizz));
          const r0 = u <= 0 ? 0 : 6 * Math.sin(Math.min(1, u / whizz) * Math.PI);
          return { x: arena.x + Math.cos(a) * r0, y: arena.y + 3 + k * 5, z: arena.z + Math.sin(a) * r0, yaw: a + Math.PI / 2, state: u <= 0 ? 'dazed' : 'giggle', scale: 1 - 0.72 * k };
        }),
        'bluster',
        0.6,
      );
      for (const i of [0, 1, 2]) {
        const x = arena.x + 7 + i * 1.6;
        const z = arena.z + 6 - i;
        hero(i, (t) => ({ x, y: groundY(top.world, x, z), z, yaw: Math.atan2(arena.x - x, arena.z - z), emote: t > at + 0.2 ? 'cheer' : 'surprise', anim: ANIM.idle }));
      }
    },
    fx(t) {
      once(pop, 'pop', t, pop.marks(pop).pop, () => {
        renderer.effects.confetti(arena.x, arena.y + 4, arena.z, 160, 1.6);
        renderer.effects.sparkles(arena.x, arena.y + 4, arena.z, 60, ['#ffffff', '#e6defa', '#fff3a0']);
      });
    },
    camera: keys([
      { t: 0, pos: [arena.x + 11, arena.y + 4, arena.z + 11], look: [arena.x, arena.y + 3, arena.z], fov: 50 },
      { t: 7, pos: [arena.x + 18, arena.y + 6, arena.z + 18], look: [arena.x, arena.y + 7, arena.z], fov: 54 },
    ]),
  });

  // 2. The five Sky Lanterns float up together.
  r.add({
    name: 'lanterns',
    dur: 7,
    world: top,
    time: 0.74,
    cut: 'cut',
    lines: [['teller', 'All five Sky Lanterns float up together, brighter than ever…']],
    setup() {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const l = skyLantern(1, () => true);
        prop(l, (t) => ({ x: arena.x + Math.cos(a + t * 0.15) * (3 + t * 0.8), y: arena.y + 2 + t * 2.4 + Math.sin(t * 2 + i) * 0.3, z: arena.z + Math.sin(a + t * 0.15) * (3 + t * 0.8), rz: Math.sin(t * 1.5 + i) * 0.1 }));
      }
    },
    fx() {
      if (Math.random() < 0.3) renderer.effects.sparkles(arena.x + (Math.random() - 0.5) * 10, arena.y + 6 + Math.random() * 10, arena.z + (Math.random() - 0.5) * 10, 4, ['#fff3a0', '#ffd84d', '#ffffff']);
    },
    camera: keys([
      { t: 0, pos: [arena.x + 16, arena.y + 2, arena.z + 16], look: [arena.x, arena.y + 4, arena.z], fov: 52 },
      { t: 7, pos: [arena.x + 20, arena.y + 4, arena.z + 22], look: [arena.x, arena.y + 16, arena.z], fov: 56 },
    ]),
  });

  // 3. …and the Cloud Blanket blows away, from the middle out.
  const fog = blanket(bay.world, [[sp.x, sp.z, 30]]);
  r.add({
    name: 'clear',
    dur: 8,
    world: bay,
    time: 0.36,
    cut: 'flash',
    lines: [['teller', '…and the Cloud Blanket blows away for good! Toon Isle shines in the sun from end to end, brighter than any cartoon!']],
    setup() {
      renderer.setFog(fog);
    },
    fx(t) {
      const fresh = unveil(fog, 128, 124, Math.max(0, (t - 0.6) * 22));
      if (fresh.length) renderer.fogChanged(fog, fresh);
    },
    camera: keys([
      { t: 0, pos: [128 + 60, SEA + 70, 124 + 120], look: [128, SEA + 6, 118], fov: 54 },
      { t: 8, pos: [128 + 80, SEA + 90, 124 + 140], look: [128, SEA + 4, 112], fov: 56 },
    ]),
  });

  // 4. Everyone on the beach of Lollipop Bay, the Sky Lantern lit, fireworks.
  const party = r.add({
    name: 'party',
    dur: 8,
    world: bay,
    time: 0.3,
    cut: 'fade',
    lines: [
      ['girl', 'We did it!', { pan: 0.2 }],
      ['boy', 'Toon Isle is free!', { gap: 0.3, pan: 0.3 }],
      ['teller', 'The Sky Lanterns shine over Toon Isle again. Thank you, heroes!', { gap: 0.6 }],
    ],
    setup() {
      renderer.setFog(null);
      prop(skyLantern(1, () => true), (t) => ({ x: lantern[0] + 0.5, y: lantern[1] + 2.6 + Math.sin(t * 2) * 0.1, z: lantern[2] + 0.5 }));
      for (const i of [0, 1, 2]) {
        const x = lantern[0] + 4 + i * 1.6;
        const z = lantern[2] + 5 - i * 0.6;
        hero(i, (t) => ({ x, y: groundY(bay.world, x, z), z, yaw: Math.PI + 0.5, emote: (t + i) % 3 < 1.5 ? 'cheer' : 'wave', anim: ANIM.idle }));
      }
      for (let i = 0; i < 3; i++) {
        const x = lantern[0] - 4 - i * 1.4;
        const z = lantern[2] + 4 + i;
        critter('bunny', (t) => ({ x: x + Math.sin(t * 2 + i) * 0.4, y: groundY(bay.world, x, z), z, yaw: 0.5 * i, state: 'hop', moving: true }));
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(lantern[0] - 20 + Math.random() * 40, lantern[1] + 18 + Math.random() * 10, lantern[2] - 30 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(lantern[0] + 3, lantern[1] + 4, lantern[2] + 3, 160, 1.5);
    },
    camera: keys([
      { t: 0, pos: [lantern[0] + 10, lantern[1] + 2.5, lantern[2] + 16], look: [lantern[0] + 1, lantern[1] + 2.5, lantern[2]], fov: 54 },
      { t: 8, pos: [lantern[0] + 14, lantern[1] + 6, lantern[2] + 22], look: [lantern[0], lantern[1] + 6, lantern[2]], fov: 58 },
    ]),
  });

  // 5. The credits, over the island at sunset.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: bay,
    time: 0.71,
    cut: 'fade',
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(100 + Math.random() * 60, SEA + 30 + Math.random() * 10, 100 + Math.random() * 40);
    },
    camera: orbit([128, SEA + 6, 124], 120, 60, 0.6, -0.2, 14, 50),
  });
  const cast = TOON_CHAPTERS.flatMap((ch) => ch.battles.filter((b) => b.kind === 'hunt').map((b) => `🐾 ${b.who}`));
  r.over(roll(credits.start + 0.3, 13.5, ['#Toon Isle', 'Episode 5', '', '#Starring', 'You and your friends', '', '#and', '🎩 Baron Bluster', ...cast, '🥚 the Storm Nests', '', '#The five Sky Lanterns', ...TOON_CHAPTERS.map((ch) => ch.icon + ' ' + ch.name), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 6. The little cloud, watering the toadstools. Politely. And so sorry, he
  // gives away the softest bit of himself: the story goes on, in the sixth
  // episode. (A toadstool seen from where no other tree is in the way: the
  // woods are thick.)
  const { at: shroomAt, angle, cap } = clearestTree(woods.world, B.TOON_SHROOM, 10, 0.93);
  const [sx, sy, sz] = shroomAt;
  const shroomCamera = keys([
    { t: 0, pos: [sx + Math.sin(angle) * 10, sy + cap + 0.4, sz + Math.cos(angle) * 10], look: [sx, sy + cap + 0.9, sz], fov: 46 },
    { t: 7, pos: [sx + Math.sin(angle - 0.1) * 7.8, sy + cap + 0.8, sz + Math.cos(angle - 0.1) * 7.8], look: [sx, sy + cap + 1.2, sz], fov: 44 },
  ]);
  const teaser = r.add({
    name: 'teaser',
    dur: 7,
    world: woods,
    time: 0.3,
    cut: 'fade',
    out: 'fade',
    speak: 0.5,
    lines: [
      ['teller', 'And the Baron? He is a little white cloud now, and every morning he waters the toadstools. Politely.'],
      ['puff', 'Oh! And this is for you: the softest bit of me. A Cloud Pillow!', { gap: 0.6 }],
    ],
    hold: 3,
    marks: (s) => ({ title: s.said[1].end + 0.3 }),
    setup() {
      renderer.setFog(null);
      const baron = voiced(
        monster('bluster', (t) => {
          const x = sx + Math.sin(t * 0.6) * 0.6;
          return { x, y: sy + cap + 2.45 + Math.sin(t * 1.4) * 0.2, z: sz, yaw: towards(shroomCamera(t).pos, x, sz) + Math.sin(t * 0.7) * 0.2, state: 'idle', scale: 0.32 };
        }),
        'puff',
      );
      baron.model.calm();
    },
    fx() {
      if (Math.random() < 0.6) renderer.effects.add('drop', sx + (Math.random() - 0.5) * 1.2, sy + cap + 2, sz + (Math.random() - 0.5) * 1.2, { vy: -6, size: 0.12, life: 0.7, color: '#8fc9ff' });
    },
    camera: shroomCamera,
  });
  const title = teaser.start + teaser.marks(teaser).title;
  r.over(titleCard(title, teaser.start + teaser.dur - title - 0.2, 'The story goes on…', 'The Baron’s Cloud Pillow: Episode 6, The Land of Nod', { size: 70 }));
  return r.done({ poster: party.start + 5 });
}

// ------------------------------------------------------------ the sixth episode

const NOD_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 6);
const arr = (p) => [p.x, p.y, p.z];
const V = (x, y, z) => ({ x, y, z });

// Some way off a spot of a body: ahead of it the way dir goes, over it, and to
// its right.
const offOf = (s, dir, ahead, over, right = 0) => plus(plus(plus(s, dir, ahead), s.up, over), cross(s.up, dir), right);

// A camera before a spot, looking at something standing there (high over it)
// from its front, moved from one place to another round it; up there is up.
function facing(s, dir, high, list, dur) {
  return keys(
    list.map(([ahead, over, right, fov], i) => ({ t: (dur * i) / Math.max(1, list.length - 1), pos: arr(offOf(s, dir, ahead, over, right)), look: arr(offOf(s, dir, 0, high)), up: arr(s.up), fov: fov ?? 48 })),
  );
}

// A Sweet Dream: a ball of soft light with a star in it, in a colour of its own.
const DREAM_COLORS = ['#ffd0e6', '#fff0a8', '#b9d4ff', '#ffc890', '#d9b8ff'];
function sweetDream(i, size = 1) {
  const group = new THREE.Group();
  const inside = star(0.28 * size, DREAM_COLORS[i]);
  inside.userData.halo.removeFromParent();
  group.add(inside);
  // (A bubble round it, brightest at its edge, and a soft glow round that.)
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.55 * size, 28, 20),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(DREAM_COLORS[i]) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - min(1.0, abs(dot(normalize(vN), normalize(vV)))); gl_FragColor = vec4(uColor * (0.18 + 1.1 * f * f), 1.0); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(bubble);
  return group;
}

// The Cloud Pillow, as Baron Bluster gave it: a soft white pillow of puffs.
function cloudPillow(size = 1) {
  const group = new THREE.Group();
  const white = toon('#d2cbec');
  for (const [x, y, z, r] of [[0, 0.35, 0, 1.25], [-1.1, 0.3, 0.5, 0.8], [1.1, 0.3, 0.5, 0.8], [-1.1, 0.3, -0.6, 0.8], [1.1, 0.3, -0.6, 0.8], [0, 0.28, 1, 0.75], [0, 0.28, -1.1, 0.75], [1.75, 0.2, 0, 0.5], [-1.75, 0.2, 0, 0.5]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * size, 24, 16), white);
    m.position.set(x * size, y * size, z * size);
    m.scale.y = 0.6;
    group.add(m);
  }
  return group;
}

// Someone at a spot of a body, going along a path over it (as Body.walk gives).
function along(path, s) {
  const total = path.length - 1;
  const far = Math.max(0, Math.min(total, s));
  const q = laneAt(path, far, total);
  return { x: q.x, y: q.y, z: q.z, up: q.up, h: flatUnit(q.dir, q.up) };
}

// ------------------------------------------------------------ the intro, episode 6

// Its intro: Baron Bluster's Cloud Pillow on the beach of Lollipop Bay, the
// little cloud wishing you sweet dreams, and you and your friends sinking
// right through it; down through the sky of the first dream; the Night Mare,
// galloping round her black moon with the Sweet Dreams; a dream after
// another, and who has each, and what they say; her frights; and you and
// your friends on the great pillow, and the title.

// What the frights of each dream say, shown with it.
const NOD_SAYS = { pillow: ['rambunctious', 'Baa! Out of my way!'], garden: ['munch', 'Munch, munch! Yummy dreams!'], music: ['maestro', 'Louder! Louder!'], clock: ['tock', 'Tick, tock… bong!'] };

function intro6() {
  const bay = isle(TOON_FROM);
  const sp = bay.world.spawn;
  const pillow = dreamOf('pillow');
  const dark = dreamOf('mare');
  const r = reel();

  // 1. The beach of Lollipop Bay at dusk: the Cloud Pillow, the little cloud
  // wishing you sweet dreams, and down you sink.
  const px = sp.x;
  const pz = sp.z - 3;
  const py = groundY(bay.world, px, pz);
  r.add({
    name: 'pillow',
    dur: 9,
    world: bay,
    time: 0.74,
    cut: 'fade',
    speak: 0.6,
    lines: [
      ['puff', 'My softest bit, just for you. Sweet dreams!'],
      ['teller', 'Lie down on the Cloud Pillow… and down you sink…', { at: 4 }],
    ],
    setup() {
      renderer.setFog(null);
      prop(cloudPillow(1.5), (t) => ({ x: px, y: py + Math.sin(t * 1.6) * 0.05, z: pz, scale: 1 + Math.sin(t * 1.6) * 0.02 }));
      const baron = voiced(
        monster('bluster', (t) => ({ x: px - 3.6, y: py + 3.2 + Math.sin(t * 1.4) * 0.2, z: pz - 1.5, yaw: 0.75 + Math.sin(t * 0.7) * 0.15, state: 'idle', scale: 0.42 })),
        'puff',
      );
      baron.model.calm();
      for (const i of [0, 1, 2]) {
        const lx = px + (i - 1) * 1.3;
        hero(i, (t) => {
          const k = ease(Math.min(1, Math.max(0, (t - 0.3) / 2)));
          const on = t > 2.4;
          const sink = ease(Math.min(1, Math.max(0, (t - 5.4 - i * 0.4) / 2)));
          const z = lerp(pz + 6, pz + (on ? 0.7 : 1.6), k);
          return { x: lx, y: (on ? py + 1.42 : groundY(bay.world, lx, z)) - sink * 2.4, z: on ? pz + 1.1 : z, yaw: on ? 0 : Math.PI, anim: on ? ANIM.lie : t > 0.3 ? ANIM.walk : ANIM.idle, speed: 2.4, visible: sink < 0.98 };
        });
      }
    },
    fx(t) {
      if (t > 5.2 && Math.random() < 0.5) renderer.effects.sparkles(px + (Math.random() - 0.5) * 4, py + 1.4, pz + (Math.random() - 0.5) * 2.4, 3, ['#ffffff', '#e6defa', '#fff3a0']);
    },
    camera: keys([
      { t: 0, pos: [px + 5, py + 4.2, pz + 11], look: [px - 0.6, py + 1.9, pz], fov: 50 },
      { t: 9, pos: [px + 2.4, py + 3.6, pz + 7], look: [px - 0.2, py + 1.5, pz], fov: 46 },
    ]),
  });

  // 2. Down through the sky of the first dream.
  const cradle = pillow.dream.space.byKey.get('cradle');
  const land = cradle.spot(V(0, 6, 5));
  const drop = (t, i) => {
    const k = ease(Math.min(1, t / 7.4));
    return V(lerp(40, land.x + (i - 1) * 1.7, k) + Math.sin(t * 1.2 + i * 2) * (1 - k) * 1.2, lerp(36, land.y + 1.4, k), lerp(64, land.z + 1.5, k) + (i === 1 ? 1.4 : 0) * (1 - k));
  };
  r.add({
    name: 'fall',
    dur: 8,
    world: pillow,
    cut: 'white',
    lit: 0.2,
    stretch: true,
    lines: [
      ['boy', 'Whoa! We’re falling!'],
      ['bunny', 'Into a dream!', { gap: 0.2 }],
      ['teller', '…right through, into the Land of Nod: no island, no sea, and not a brick to be seen — only skies of little worlds!', { gap: 0.4 }],
    ],
    setup() {
      for (const i of [0, 1, 2]) hero(i, (t) => ({ ...drop(t, i), up: unit(V(0.25 * Math.sin(t * 0.9 + i), 1, 0.2)), h: flatUnit(V(-0.5, 0, -0.85), V(0, 1, 0)), anim: ANIM.air, speed: 0 }));
    },
    camera: (t) => {
      const p = drop(t, 1);
      const back = lerp(13, 9, ease(t / 8));
      return { pos: [p.x + 0.55 * back, p.y + 4.2, p.z + 0.83 * back], look: mix(arr(p), [4, 8, -8], 0.22), fov: 56 };
    },
  });

  // 3. The Night Mare, galloping round and round her black moon.
  const moon = dark.dream.space.byKey.get('moon');
  const ms = moon.spot(V(-4, 10, 12));
  const gallop = moon.walk(ms, flatUnit(V(1, 0.1, -0.2), ms.up), 96, 1);
  r.add({
    name: 'mare',
    dur: 8,
    world: dark,
    cut: 'flash',
    lines: [['teller', 'But the Night Mare has trampled five dreams into nightmares — and carried off their Sweet Dreams!']],
    keepCamera: true,
    setup() {
      fright('mare', (t) => ({ ...along(gallop, t * 8.5), state: 'walk', speed: 9, more: [0, 0] }));
      for (let i = 0; i < 5; i++) {
        prop(sweetDream(i, 0.8), (t) => {
          const q = along(gallop, t * 8.5 - 2.6 - i * 0.35);
          const r0 = plus(plus(q, q.up, 3.4 + Math.sin(t * 2.4 + i * 1.3) * 0.5), cross(q.up, q.h), Math.sin(t * 1.9 + i * 1.26) * 1.5);
          return { ...r0, ry: t };
        });
      }
    },
    fx(t) {
      const q = along(gallop, t * 8.5 - 0.6);
      for (let i = 0; i < 2; i++) renderer.effects.add('sparkle', q.x + (Math.random() - 0.5), q.y + (Math.random() - 0.5), q.z + (Math.random() - 0.5), { vx: Math.random() - 0.5, vy: Math.random(), vz: Math.random() - 0.5, size: 0.25, life: 0.6, color: ['#c05cff', '#ff9fe0', '#ffd27a'][i] });
    },
    camera: (t) => {
      const q = along(gallop, t * 8.5 + 2.4);
      const side = cross(q.up, q.h);
      const k = ease(t / 8);
      const p = plus(plus(plus(q, side, lerp(6.6, 5.4, k)), q.up, lerp(2, 2.8, k)), q.h, lerp(4.4, 3, k));
      const at2 = along(gallop, t * 8.5 + 0.4);
      return { pos: arr(p), look: arr(plus(at2, at2.up, 1.7)), up: arr(q.up), fov: 54 };
    },
  });

  // 4. A dream after another, who has each, and what it says.
  const bossIn = (key, frame) => {
    const d = dreamOf(key);
    const b = d.dream.boss;
    const body = d.dream.space.byKey.get(b.body);
    return { d, b, body, s: { ...b.at, dir: b.at.dir ?? flatUnit(V(0, 0, 1), b.at.up) }, frame };
  };
  const castOf = {
    pillow(x, who) {
      voiced(
        fright('rambunctious', (t) => ({ ...x.s, h: x.s.dir, state: t % 1.5 < 1 ? 'wind' : 'idle', k: t % 1.5, kind: 'charge', speed: 0, more: [0, 0] })),
        who,
        0.6,
      );
    },
    garden(x, who) {
      const path = x.body.walk(x.s, flatUnit(turn(x.s.dir, x.s.up, 0), x.s.up), 60, 1);
      voiced(
        fright('munch', (t) => ({ ...along(path, 16 + t * 2.2), state: 'walk', speed: 2.4, more: [0, 0] })),
        who,
        0.6,
      );
      for (let i = 0; i < 7; i++) fright('munchseg', (t) => ({ ...along(path, 16 + t * 2.2 - 1.9 - i * 1.55), state: 'walk', speed: 2.4, more: [i === 6 ? 1 : 0, 0] }));
    },
    music(x, who) {
      voiced(
        fright('maestro', (t) => ({ ...x.s, h: x.s.dir, state: 'idle', speed: 0, more: [t % 2 < 1.4 ? 1 : 0] })),
        who,
        0.6,
      );
    },
    clock(x, who) {
      voiced(
        fright('tock', (t) => ({ ...x.s, h: x.s.dir, state: t % 2 < 1 ? 'act' : 'idle', run: t % 1, kind: 'beam', speed: 0, more: [0, 0] })),
        who,
        0.6,
      );
    },
  };
  for (const [i, ch] of NOD_CHAPTERS.slice(0, 4).entries()) {
    const x = bossIn(ch.key);
    const boss = NOD_BOSSES[x.b.kind];
    const [who, says] = NOD_SAYS[ch.key];
    let camera;
    if (ch.key === 'garden') {
      const path = x.body.walk(x.s, x.s.dir, 60, 1);
      camera = (t) => {
        const q = along(path, 17 + t * 2.2);
        const p = plus(plus(plus(q, q.h, 4.6), q.up, 4), cross(q.up, q.h), 5.4);
        const at2 = along(path, 13.6 + t * 2.2);
        return { pos: arr(p), look: arr(plus(at2, at2.up, 0.9)), up: arr(at2.up), fov: 54 };
      };
    } else {
      const high = ch.key === 'clock' ? 2.9 : ch.key === 'music' ? 1.9 : 1.6;
      camera = facing(x.s, x.s.dir, high, ch.key === 'clock' ? [[11, 4.6, 5, 50], [9, 3.6, 2, 48]] : [[8.4, 3.2, 4, 50], [7, 2.6, 1.4, 46]], 3);
    }
    const shot = r.add({
      name: `dream${i}`,
      dur: 3,
      fixed: true,
      world: x.d,
      cut: i === 0 ? 'flash' : 'cut',
      lit: 0.75,
      speak: 0.35,
      lines: [[who, says, { max: 2.4 }]],
      setup() {
        castOf[ch.key](x, who);
      },
      camera,
    });
    r.over(nameCard(shot.start + 0.15, 2.7, `${ch.icon} ${ch.name}`, `${boss.icon} ${boss.name} · ${ch.nightmares.slice(0, 3).map((n) => n.name).join(' · ')}`, { top: true }));
  }

  // 5. Her frights, coming over the edge of a moon.
  const big = pillow.dream.space.byKey.get('moon');
  const fs = big.spot(V(-2, 10, 12));
  const fd = flatUnit(V(-0.2, -0.7, 0.8), fs.up);
  const back = big.walk(fs, flatUnit(V(0.2, 0.7, -0.8), fs.up), 9, 1).at(-1);
  const side = cross(fs.up, fd);
  const rows = [['thimble', -3, 1], ['ram', 0, 0], ['bunny', -1.5, 2.6], ['bunny', 1.4, 2.8], ['bunny', 3.4, 2], ['moth', 2.6, -0.6], ['alarm', -5, -1.4], ['inkling', 5, 0.6], ['twin', 4.4, -2.4]];
  r.add({
    name: 'frights',
    dur: 6,
    world: pillow,
    cut: 'flash',
    lit: 0.5,
    stretch: true,
    lines: [['teller', 'Her frights guard themselves, and bops only clang. Here, you have to be brave at just the right moment!']],
    setup() {
      for (const [kind, right, ahead] of rows) {
        const from = big.spotNear(plus(plus(back, cross(back.up, flatUnit(sub(fs, back), back.up)), -right), flatUnit(sub(fs, back), back.up), ahead));
        const path = big.walk(from, flatUnit(sub(fs, from), from.up), 14, 0.7);
        fright(kind, (t) => ({ ...along(path, Math.min(13, t * 2.6)), state: t > 4.4 ? 'wind' : 'walk', k: Math.min(1, Math.max(0, t - 4.4)), kind: 'charge', speed: t > 4.4 ? 0 : 2.6, alt: kind === 'moth' ? 1.6 + Math.sin(t * 3) * 0.2 : 0 }));
      }
    },
    camera: (t) => {
      const k = ease(t / 6);
      const p = plus(plus(plus(fs, fd, lerp(5.2, 4.2, k)), fs.up, lerp(4.6, 3.6, k)), side, lerp(-3, -1.4, k));
      return { pos: arr(p), look: arr(plus(plus(fs, fs.up, -0.9), fd, -2.4)), up: arr(fs.up), fov: 60 };
    },
  });

  // 6. You on the great pillow, wondering where you are; and the title.
  const hero0 = pillow.dream.start;
  const start = r.add({
    name: 'start',
    dur: 10,
    world: pillow,
    cut: 'white',
    out: 'fade',
    lit: 0.3,
    speak: 0.5,
    lines: [
      ['girl', 'Where are we?'],
      ['boy', 'It’s a dream! Look at all the little worlds!', { gap: 0.3 }],
      ['teller', 'Walk right round every little world, calm every nightmare, and bring the Sweet Dreams home!', { gap: 0.5 }],
      ['teller', 'The Land of Nod!', { gap: 0.6, quiet: true }],
    ],
    hold: 3.4,
    marks: (s) => ({ title: s.said[3].at - 0.2 }),
    setup(shot) {
      const [where, look] = shot.said;
      for (const i of [0, 1, 2]) {
        const s0 = cradle.spotNear(plus(plus(hero0, hero0.dir, -1), cross(hero0.up, hero0.dir), (i - 1) * 1.7));
        const path = cradle.walk(s0, flatUnit(hero0.dir, s0.up), 4, 0.7);
        hero(i, (t) => {
          const q = along(path, Math.min(3.4, Math.max(0, t - 0.4) * 1.7) * (1 / 0.7));
          return { ...q, anim: t > 0.4 && t < 2.5 ? ANIM.walk : ANIM.idle, speed: t < 2.5 ? 1.7 : 0, emote: t < where.end ? 'surprise' : t < look.end ? 'wave' : t > look.end + 0.3 * i ? 'cheer' : undefined };
        });
      }
    },
    fx() {
      if (Math.random() < 0.15) renderer.effects.sparkles(hero0.x + (Math.random() - 0.5) * 10, hero0.y + 2 + Math.random() * 4, hero0.z + (Math.random() - 0.5) * 8, 2, ['#fff3a0', '#ffffff', '#ffd6ec']);
    },
    camera: keys([
      { t: 0, pos: [hero0.x + 6, hero0.y + 2.4, hero0.z + 7.5], look: [hero0.x, hero0.y + 1.5, hero0.z - 2], fov: 50 },
      { t: 10, pos: [hero0.x + 20, hero0.y + 15, hero0.z + 30], look: [hero0.x - 1, hero0.y + 8, hero0.z - 14], fov: 58 },
    ]),
  });
  const title = start.start + start.marks(start).title;
  r.over(titleCard(title, start.start + start.dur - title - 0.2, 'The Land of Nod', 'Episode 6 · Bring back all five Sweet Dreams — together!', { size: 84 }));
  return r.done({ poster: title + 2 });
}

// ------------------------------------------------------------ the ending, episode 6

// Its ending: the Night Mare standing trembling in the light of the three
// lanterns — only a young horse, and afraid of the dark, and saying so; the
// night-light, given her to keep, and how she sleeps; the five Sweet Dreams
// floating home; a party on the great pillow; the credits; and morning on the
// beach of Lollipop Bay.
function ending6() {
  const bay = isle(TOON_FROM);
  const sp = bay.world.spawn;
  const dark = dreamOf('mare');
  const pillow = dreamOf('pillow');
  const garden = dreamOf('garden');
  const moon = dark.dream.space.byKey.get('moon');
  const top = { ...moon.spot(V(0.4, 12, 6)) };
  top.dir = flatUnit(V(0.1, 0, 1), top.up);
  const r = reel();
  const kidsRound = (far, emote) => {
    for (const i of [0, 1, 2]) {
      // (Beside her, out of the camera's way.)
      const way = turn(top.dir, top.up, [-1.25, -0.85, 1.15][i]);
      const s0 = moon.walk(top, way, far, 0.7).at(-1);
      hero(i, (t) => ({ x: s0.x, y: s0.y, z: s0.z, up: s0.up, h: flatUnit(sub(top, s0), s0.up), anim: ANIM.idle, emote: emote(t, i) }));
    }
  };

  // 1. In the light of the three lanterns, trembling — and afraid of the dark.
  r.add({
    name: 'calm',
    dur: 8,
    world: dark,
    cut: 'fade',
    lit: 1,
    speak: 0.6,
    lines: [
      ['teller', 'The Night Mare does not pop. She stands in the light of every lamp you lit, and trembles…'],
      ['mare', 'Please… don’t turn the lights off.', { gap: 0.5 }],
      ['teller', 'She is only a young horse — and she is afraid of the dark.', { gap: 0.5 }],
    ],
    setup(shot) {
      const [, please] = shot.said;
      for (const l of renderer.nod.lanterns) l.set(true);
      voiced(
        fright('mare', (t) => ({ ...top, x: top.x + Math.sin(t * 34) * 0.025, h: top.dir, state: 'idle', speed: 0.4, more: [0, 0] })),
        'mare',
        0.5,
      );
      kidsRound(4.2, (t) => (t > please.at && t < please.end + 1.6 ? 'surprise' : undefined));
    },
    camera: facing(top, top.dir, 1.5, [[10, 4.6, 4, 50], [8, 3.6, 2, 48]], 8),
  });

  // 2. The night-light, hers to keep; and she sleeps.
  const lightAt = moon.walk(top, turn(top.dir, top.up, 0.26), 3.7, 0.5).at(-1);
  let night = null;
  r.add({
    name: 'light',
    dur: 8,
    world: dark,
    cut: 'cut',
    lit: 1,
    speak: 0.4,
    lines: [
      ['girl', 'Here. You can keep our night-light.'],
      ['mare', 'For me? Oh… thank you.', { gap: 0.6 }],
      ['teller', 'And she lies down, puts her nose by it, and sleeps.', { gap: 0.6 }],
    ],
    setup(shot) {
      const [here, thanks] = shot.said;
      const sleep = thanks.end + 0.4;
      for (const l of renderer.nod.lanterns) l.set(true);
      voiced(
        fright('mare', (t) => ({ ...top, h: top.dir, state: t > sleep ? 'sleep' : 'idle', speed: 0, more: [0, 0] })),
        'mare',
        0.5,
      );
      kidsRound(4.2, (t) => (t < here.end ? 'wave' : t > sleep + 2.4 ? 'cheer' : undefined));
      night = new NightLight({ x: 0, y: 0, z: 0, up: V(0, 1, 0), dir: V(0, 0, 1), k: 0.3 });
      const holder = new THREE.Group();
      holder.add(night.group);
      prop(holder, (t, dt) => {
        night.update(dt, 1);
        // (Put down by her as it is given.)
        const k = ease(Math.min(1, Math.max(0, t - here.at) / 1.2));
        return { x: lightAt.x + lightAt.up.x * (1 - k) * 2, y: lightAt.y + lightAt.up.y * (1 - k) * 2, z: lightAt.z + lightAt.up.z * (1 - k) * 2, up: lightAt.up, h: flatUnit(top.dir, lightAt.up) };
      });
      shot.sleep = sleep;
    },
    fx(t) {
      const shot = r.shots.find((x) => x.name === 'light');
      if (t > (shot.sleep ?? 99) + 1 && Math.random() < 0.06) renderer.effects.hearts?.(top.x, top.y + 2.4, top.z, 1);
    },
    camera: facing(top, top.dir, 0.9, [[8.6, 4, -4.4, 48], [7, 2.8, -3.4, 46]], 8),
  });

  // 3. The five Sweet Dreams, floating home.
  const c = moon.c;
  const dreams = r.add({
    name: 'dreams',
    dur: 8,
    world: dark,
    cut: 'flash',
    lit: 1,
    lines: [['teller', 'All five Sweet Dreams float home, and everyone asleep, anywhere, turns over… and smiles.']],
    setup() {
      for (const l of renderer.nod.lanterns) l.set(true);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        prop(sweetDream(i, 3), (t) => {
          const k = t * (0.5 + t * 0.07);
          return { x: c.x + Math.cos(a + t * 0.35) * (6 + k * 1.4), y: c.y + 16 + k * 1.7 + Math.sin(t * 2 + i) * 0.5, z: c.z + Math.sin(a + t * 0.35) * (6 + k * 1.4), ry: t };
        });
      }
    },
    fx() {
      if (Math.random() < 0.4) renderer.effects.sparkles(c.x + (Math.random() - 0.5) * 24, c.y + 16 + Math.random() * 14, c.z + (Math.random() - 0.5) * 24, 3, ['#fff3a0', '#ffd0e6', '#b9d4ff']);
    },
    camera: keys([
      { t: 0, pos: [c.x + 18, c.y + 20, c.z + 26], look: [c.x, c.y + 15, c.z], fov: 52 },
      { t: 8, pos: [c.x + 26, c.y + 22, c.z + 40], look: [c.x, c.y + 24, c.z], fov: 58 },
    ]),
  });

  // 4. A party on the great pillow: everyone's friends now.
  const cradle = pillow.dream.space.byKey.get('cradle');
  const hero0 = pillow.dream.start;
  r.add({
    name: 'party',
    dur: 8,
    world: pillow,
    cut: 'fade',
    lit: 1,
    lines: [
      ['teller', 'There is not a nightmare left in the Land of Nod.'],
      ['bunny', 'Best dream ever!', { gap: 0.4, pan: 0.2 }],
      ['teller', 'Thank you, heroes!', { gap: 0.5 }],
    ],
    setup() {
      for (const l of renderer.nod.lamps.values()) l.set(true);
      for (const i of [0, 1, 2]) {
        const s0 = cradle.spotNear(plus(hero0, V(1, 0, 0), (i - 1) * 1.8));
        hero(i, (t) => ({ x: s0.x, y: s0.y, z: s0.z, up: s0.up, h: flatUnit(V(0.35, 0, 1), s0.up), emote: (t + i) % 3 < 1.5 ? 'cheer' : 'dance', anim: ANIM.idle }));
      }
      for (const [i, kind] of ['bunny', 'bunny', 'ram', 'thimble', 'bunny', 'alarm'].entries()) {
        const s0 = cradle.spotNear(plus(plus(hero0, V(1, 0, 0), (i - 2.5) * 2), V(0, 0, 1), -3.4 - (i % 2) * 1.2));
        const h = flatUnit(V(0.2, 0, 1), s0.up);
        fright(kind, (t) => ({ ...s0, h: flatUnit(turn(h, s0.up, Math.sin(t * 2 + i) * 0.4), s0.up), state: 'walk', speed: 1.4, alt: Math.abs(Math.sin(t * 4 + i * 0.8)) * 0.35 }));
      }
    },
    fx(t) {
      if (Math.random() < 0.09) renderer.effects.firework(hero0.x - 16 + Math.random() * 32, hero0.y + 14 + Math.random() * 8, hero0.z - 26 + Math.random() * 12);
      if (t < 0.1) renderer.effects.confetti(hero0.x, hero0.y + 4, hero0.z, 160, 1.5);
    },
    camera: keys([
      { t: 0, pos: [hero0.x + 4, hero0.y + 2.2, hero0.z + 8], look: [hero0.x, hero0.y + 1.8, hero0.z - 2], fov: 54 },
      { t: 8, pos: [hero0.x + 7, hero0.y + 5, hero0.z + 14], look: [hero0.x, hero0.y + 4.4, hero0.z - 4], fov: 58 },
    ]),
  });

  // 5. The credits, going round Pumpkin Skies in the sun.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: garden,
    cut: 'fade',
    lit: 1,
    camera: (t) => {
      const a = 0.7 - t * 0.045;
      return { pos: [Math.sin(a) * 96, 46, Math.cos(a) * 96], look: [0, 26, 0], fov: 52 };
    },
  });
  r.over(roll(credits.start + 0.3, 13.5, ['#The Land of Nod', 'Episode 6', '', '#Starring', 'You and your friends', '', '#and', '🐴 The Night Mare', ...Object.values(NOD_BOSSES).slice(0, 4).map((q) => `${q.icon} ${q.name}`), '🌑 and all her frights', '', '#The five Sweet Dreams', ...NOD_CHAPTERS.map((ch) => ch.icon + ' ' + ch.name), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 6. Morning on the beach of Lollipop Bay: what a dream that was.
  const px = sp.x;
  const pz = sp.z - 3;
  const py = groundY(bay.world, px, pz);
  const morning = r.add({
    name: 'morning',
    dur: 7,
    world: bay,
    time: 0.27,
    cut: 'white',
    out: 'fade',
    speak: 1.6,
    lines: [
      ['boy', 'Whoa… what a dream!'],
      ['puff', 'Good morning! Did you sleep well?', { gap: 0.4 }],
      ['teller', 'And the Night Mare? She sleeps right through every night now, with her night-light on.', { gap: 0.5 }],
    ],
    hold: 3,
    marks: (s) => ({ title: s.said[2].end + 0.3 }),
    setup(shot) {
      const [whoa] = shot.said;
      renderer.setFog(null);
      prop(cloudPillow(1.5), (t) => ({ x: px, y: py + Math.sin(t * 1.6) * 0.05, z: pz }));
      const baron = voiced(
        monster('bluster', (t) => ({ x: px - 3.6, y: py + 3 + Math.sin(t * 1.4) * 0.2, z: pz - 1, yaw: 0.75, state: 'idle', scale: 0.42 })),
        'puff',
      );
      baron.model.calm();
      for (const i of [0, 1, 2]) {
        const lx = px + (i - 1) * 1.3;
        const up = whoa.at - 0.6 + i * 0.3;
        hero(i, (t) => (t < up ? { x: lx, y: py + 1.42, z: pz + 1.1, yaw: 0, anim: ANIM.lie } : { x: lx, y: py + 1.2, z: pz + 0.9, yaw: 0.2, anim: ANIM.idle, emote: t > whoa.end + 0.3 * i ? 'cheer' : undefined }));
      }
    },
    camera: keys([
      { t: 0, pos: [px + 2.4, py + 3.8, pz + 7.5], look: [px - 0.4, py + 1.7, pz], fov: 46 },
      { t: 7, pos: [px + 4, py + 4.4, pz + 10], look: [px - 0.6, py + 2.1, pz], fov: 48 },
    ]),
  });
  const title = morning.start + morning.marks(morning).title;
  r.over(titleCard(title, morning.start + morning.dur - title - 0.2, 'The story goes on…', 'The Night Mare’s storybook: Episode 7, The Storybook', { size: 70 }));
  return r.done({ poster: dreams.start + 5 });
}

// ------------------------------------------------------------ the seventh episode

const BOOK_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 7);
// A page of the Storybook is seen from in front, from far off, through a long
// lens, as the game sees it (render/book/themes.js BOOK_D).
const PAGE_D = 60;
const pageFov = (high) => (2 * Math.atan(high / 2 / PAGE_D) * 180) / Math.PI;
// A camera before a page, looking at (x, y) on it with `high` metres of it top
// to bottom, eased from one key to the next: each [t, x, y, high].
function pageCam(list) {
  return keys(list.map(([t, x, y, high]) => ({ t, pos: [x, y, PAGE_D], look: [x, y, 0], fov: pageFov(high) })));
}
// Facing along the page, a little round towards you (book-game.js faceYaw).
const RIGHT = Math.PI / 2 - 0.6;
const LEFT = -RIGHT;

// The Bedtime Storybook: red covers, its pages, a gold star on the front;
// open, 0 (shut) to 1 (wide open).
function storybook(size = 1) {
  const group = new THREE.Group();
  const w = 1.1 * size;
  const d = 1.5 * size;
  const red = toon('#c8423a');
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06 * size, d), red);
  back.position.y = 0.03 * size;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.14 * size, d * 0.94), toon('#fff6e0', { emissive: 0.08 }));
  pages.position.y = 0.13 * size;
  const hinge = new THREE.Group();
  hinge.position.set(-w / 2, 0.23 * size, 0);
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06 * size, d), red);
  front.position.x = w / 2;
  const mark = star(0.22 * size, '#ffd23f');
  mark.userData.halo.scale.setScalar(0.6 * size);
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(w / 2, 0.05 * size, 0);
  hinge.add(front, mark);
  group.add(back, pages, hinge);
  group.userData.open = (k) => {
    hinge.rotation.z = k * Math.PI * 0.96;
  };
  return group;
}

// Count Inkblot, as his moves have him (shared/book/bosses.js): phase, begun at
// `at` seconds into the shot, from (x, y) facing face, going for x `to`.
const inkblot = (phase, at, x, y, face = 1, to = null, hearts = 6) => ({ kind: 'inkblot', phase, at: at * 1000, from: { x, y, face }, to: to === null ? null : { x: to }, n: 1, hearts, max: 6, prev: null });

// A story's page as the film shows it: its boss doing as `boss(t)` says.
const story = (boss) => (t) => {
  const b = boss?.(t) ?? null;
  return b ? { boss: b, bossState: 'on' } : {};
};

function intro7() {
  const dark = dreamOf('mare');
  const meadow = bookOf('meadow');
  const harbor = bookOf('harbor');
  const turret = bookOf('turret');
  const starry = bookOf('starry');
  const inkwell = bookOf('inkwell');
  const moon = dark.dream.space.byKey.get('moon');
  const top = { ...moon.spot(V(0.4, 12, 6)) };
  top.dir = flatUnit(V(0.1, 0, 1), top.up);
  const bookAt = moon.walk(top, turn(top.dir, top.up, 0.3), 3.4, 0.5).at(-1);
  const r = reel();
  const kidsRound = (far, emote) => {
    for (const i of [0, 1, 2]) {
      const way = turn(top.dir, top.up, [-1.25, -0.85, 1.15][i]);
      const s0 = moon.walk(top, way, far, 0.7).at(-1);
      hero(i, (t) => ({ x: s0.x, y: s0.y, z: s0.z, up: s0.up, h: flatUnit(sub(bookAt, s0), s0.up), anim: ANIM.idle, emote: emote?.(t, i) }));
    }
  };
  const book = storybook(1.3);
  const bookProp = (open, lift = () => 0) =>
    prop(book, (t) => {
      book.userData.open(open(t));
      const up = lift(t);
      return { x: bookAt.x + bookAt.up.x * (0.02 + up), y: bookAt.y + bookAt.up.y * (0.02 + up), z: bookAt.z + bookAt.up.z * (0.02 + up), up: bookAt.up, h: flatUnit(top.dir, bookAt.up) };
    });

  // 1. The Night Mare, asleep at last with her night-light on: one more present.
  r.add({
    name: 'gift',
    dur: 9,
    world: dark,
    cut: 'fade',
    lit: 1,
    speak: 0.6,
    lines: [
      ['teller', 'The Night Mare slept soundly at last, with her night-light on — and she had one more present for everyone who calmed her.'],
      ['mare', 'My Bedtime Storybook. Will you read me a story?', { gap: 0.5 }],
    ],
    setup(shot) {
      const [, ask] = shot.said;
      for (const l of renderer.nod.lanterns) l.set(true);
      voiced(fright('mare', (t) => ({ ...top, h: top.dir, state: t < ask.at - 0.4 ? 'sleep' : 'idle', speed: 0, more: [0, 0] })), 'mare', 0.5);
      kidsRound(4.2, (t) => (t > ask.end ? 'cheer' : undefined));
      // (Floating down to them.)
      bookProp(() => 0, (t) => Math.max(0, 3 - t * 0.6));
    },
    fx(t) {
      if (Math.random() < 0.3) renderer.effects.sparkles(bookAt.x, bookAt.y + 1, bookAt.z, 2, ['#fff3a0', '#ffd0e6']);
    },
    camera: facing(top, top.dir, 1.2, [[9.5, 4.4, 3, 50], [7.4, 3.4, 1.6, 48]], 9),
  });

  // 2. Open it… and in you fall.
  r.add({
    name: 'open',
    dur: 7,
    world: dark,
    cut: 'cut',
    lit: 1,
    speak: 0.4,
    lines: [
      ['girl', 'Once upon a time…'],
      ['teller', 'Open it — and in you fall, right on to the page!', { gap: 0.5 }],
    ],
    setup() {
      for (const l of renderer.nod.lanterns) l.set(true);
      bookProp((t) => ease(Math.min(1, Math.max(0, (t - 0.6) / 2.2))));
    },
    fx(t) {
      if (t > 1.6 && Math.random() < 0.8) renderer.effects.sparkles(bookAt.x + (Math.random() - 0.5) * 0.8, bookAt.y + 0.4, bookAt.z + (Math.random() - 0.5) * 1.2, 4, ['#ffffff', '#fff3a0', '#ffd0e6', '#b9d4ff']);
    },
    camera: facing(bookAt, top.dir, 0.2, [[3.2, 2.6, 0.4, 46], [1.6, 1.3, 0.1, 40]], 7),
  });

  // 3. On the page: as flat as paper.
  const land = [8, 10, 12];
  r.add({
    name: 'flat',
    dur: 8,
    world: meadow,
    cut: 'white',
    speak: 1.6,
    lines: [
      ['boy', 'Whoa! Everything is flat!'],
      ['bunny', 'There’s only left and right… and up and down!', { gap: 0.3, pan: 0.2 }],
    ],
    setup() {
      for (const i of [0, 1, 2]) {
        const at = 0.3 + i * 0.35;
        hero(i, (t) => {
          const k = Math.max(0, t - at);
          // (Down out of the sky on to the page, with a bounce.)
          const y = k < 0.9 ? 16 - 12 * (k / 0.9) ** 2 : 4 + Math.max(0, Math.sin((k - 0.9) * 9) * 0.6 * Math.exp(-(k - 0.9) * 4));
          return { x: land[i], y, z: 0, yaw: t < 3.4 ? 0 : RIGHT, anim: k < 0.9 ? ANIM.air : ANIM.idle };
        });
      }
    },
    camera: pageCam([
      [0, 10, 8.4, 11],
      [8, 10.6, 7.2, 9],
    ]),
  });

  // 4. Count Inkblot, who cannot stand a happy ending.
  const A = inkwell.level.arena;
  const mid = (A.x0 + A.x1) / 2;
  r.add({
    name: 'count',
    dur: 9,
    world: inkwell,
    cut: 'fade',
    speak: 0.8,
    lines: [
      ['inkblot', 'Happy endings? Not in my book! Ha!'],
      ['teller', 'But Count Inkblot, a blot of ink in a top hat, has spilt himself over five of its stories — and taken every Happy Ending.', { gap: 0.4 }],
    ],
    book: story((t) => (t < 3.2 ? inkblot('glide', 0, A.x0 + 3, A.floor + 6, 1) : t < 5.1 ? inkblot('blots', 3.2, A.x1 - 3, A.floor + 6, -1, mid) : inkblot('flood', 5.1, A.x1 - 3, A.floor + 6.2, -1, null, 3))),
    camera: pageCam([
      [0, mid - 3, A.floor + 5.2, 11.5],
      [9, mid, A.floor + 5.6, 13],
    ]),
  });

  // 5. Its stories, one after another.
  const H = harbor.level;
  r.add({
    name: 'harbor',
    dur: 4,
    world: harbor,
    cut: 'cut',
    speak: 0.3,
    lines: [['teller', 'A harbor of paper boats…']],
    camera: pageCam([
      [0, 26, 7, 12],
      [4, 40, 7, 12],
    ]),
  });
  const T = turret.level.arena;
  r.add({
    name: 'castle',
    dur: 4,
    world: turret,
    cut: 'cut',
    speak: 0.3,
    lines: [['teller', 'a castle with a dragon on its roof…']],
    book: story((t) => ({ kind: 'paperdragon', phase: 'fly', at: 0, from: { x: T.x0 + 3, y: T.floor + 7, face: 1 }, to: null, n: 1, hearts: 4, max: 4, prev: null })),
    camera: pageCam([
      [0, T.x0 + 9, T.floor + 5.5, 13],
      [4, T.x0 + 14, T.floor + 5.5, 13],
    ]),
  });
  const S = starry.level.arena;
  r.add({
    name: 'moon',
    dur: 4,
    world: starry,
    cut: 'cut',
    speak: 0.3,
    lines: [['teller', 'a moon made of cheese, and a very greedy mouse…']],
    book: story((t) => ({ kind: 'nibbles', phase: 'hop', at: Math.floor(t / 1.2) * 1200, from: { x: S.x0 + 8 + Math.floor(t / 1.2) * 3, y: S.floor, face: 1 }, to: { x: S.x0 + 11 + Math.floor(t / 1.2) * 3 }, n: 1, hearts: 4, max: 4, prev: 'hop' })),
    camera: pageCam([
      [0, S.x0 + 11, S.floor + 4.5, 12],
      [4, S.x0 + 15, S.floor + 4.5, 12],
    ]),
  });

  // 6. Off you go: run, jump, land on his foes.
  const f = meadow.level.foes[0];
  const go = r.add({
    name: 'go',
    dur: 8,
    world: meadow,
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['boy', 'Come on — let’s go!'],
      ['teller', 'Run, jump, land on his foes — and bring all five Happy Endings back!', { gap: 0.4 }],
    ],
    hold: 3,
    marks: (shot) => ({ title: shot.said[1].end + 0.2, stomp: 2.3 }),
    setup(shot) {
      const hop = 2.3;
      for (const i of [0, 1, 2]) {
        const x0 = 18 - i * 1.6;
        hero(i, (t) => {
          const x = x0 + Math.min(t, 3.6) * 4.2;
          // (The first of them up, and down on the Inkling.)
          const k = i === 0 ? t - (hop - 0.45) : -1;
          const y = k > 0 && k < 0.9 ? 4 + 7 * k * (0.9 - k) * 2.2 : 4;
          return { x, y: Math.max(4, y), z: 0, yaw: RIGHT, anim: t > 3.6 ? ANIM.idle : y > 4.05 ? ANIM.air : ANIM.run, speed: 6, emote: t > 4.4 ? 'cheer' : undefined };
        });
      }
      shot.foeAt = null;
    },
    book: (t) => (t > 2.3 ? { gone: new Set([f.id]) } : {}),
    fx(t) {
      once(go, 'pop', t, 2.3, () => {
        renderer.book?.popFoe(f, { x: 18 + 2.3 * 4.2 + 0.4, y: 4, face: 1 }, 'stomp');
      });
    },
    camera: pageCam([
      [0, 22, 7, 11],
      [8, 30, 7.4, 12],
    ]),
  });
  const title = go.start + go.marks(go).title;
  r.over(titleCard(title, go.start + go.dur - title - 0.2, 'The Storybook', 'Episode 7 · Bring back all five Happy Endings — together!', { size: 84 }));
  return r.done({ poster: go.start + 2.6 });
}

// THE END, written in ink, the way a storybook ends.
function theEnd(at, secs) {
  return {
    at,
    until: at + secs,
    draw(c, k, local) {
      c.save();
      c.globalAlpha = k;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `italic 700 120px Georgia, "Times New Roman", serif`;
      const text = 'The End';
      const shown = Math.min(text.length, Math.floor(local * 6));
      c.lineJoin = 'round';
      c.lineWidth = 12;
      c.strokeStyle = 'rgba(255,250,235,0.9)';
      c.strokeText(text.slice(0, shown), 640, 300);
      c.fillStyle = '#2b2050';
      c.fillText(text.slice(0, shown), 640, 300);
      c.restore();
    },
  };
}

function ending7() {
  const meadow = bookOf('meadow');
  const harbor = bookOf('harbor');
  const starry = bookOf('starry');
  const inkwell = bookOf('inkwell');
  const dark = dreamOf('mare');
  const A = inkwell.level.arena;
  const mid = (A.x0 + A.x1) / 2;
  const r = reel();
  const kids = (xs, y, emote) => {
    for (const i of [0, 1, 2]) hero(i, (t) => ({ x: xs[i], y, z: 0, yaw: i === 2 ? LEFT : RIGHT, anim: ANIM.idle, emote: emote?.(t, i) }));
  };

  // 1. SPLOSH.
  const splosh = r.add({
    name: 'splosh',
    dur: 8,
    world: inkwell,
    cut: 'fade',
    speak: 0.6,
    lines: [
      ['inkblot', 'Splosh! The end… of me.'],
      ['teller', 'Count Inkblot goes pop with an enormous SPLOSH!', { gap: 0.6 }],
    ],
    marks: (shot) => ({ pop: shot.said[0].end + 0.3 }),
    setup(shot) {
      kids([mid - 6, mid - 4.4, mid + 6.5], A.floor, (t) => (t > shot.marks(shot).pop + 0.6 ? 'cheer' : undefined));
    },
    book: (t) => {
      const pop = splosh.marks(splosh).pop;
      return { boss: t < pop ? inkblot('land', -1, mid + 1, A.floor, -1, null, 1) : { ...inkblot('land', 0, mid + 1, A.floor, -1, null, 0), phase: 'beaten', at: pop * 1000 }, bossState: 'on' };
    },
    fx(t) {
      once(splosh, 'pop', t, splosh.marks(splosh).pop, () => {
        renderer.effects.confetti(mid + 1, A.floor + 2, 0.5, 200, 2);
        renderer.book?.burst(mid + 1, A.floor + 2.5, 'POP!');
      });
    },
    camera: pageCam([
      [0, mid, A.floor + 3.6, 10],
      [8, mid, A.floor + 4, 11],
    ]),
  });

  // 2. Back into his inkwell, and THE END.
  const end = r.add({
    name: 'theend',
    dur: 8,
    world: inkwell,
    cut: 'cut',
    speak: 0.4,
    lines: [['teller', 'Every drop of him runs back into his inkwell, where ink belongs — and writes, in the neatest letters anybody ever saw…']],
    hold: 2.6,
    setup() {
      kids([mid - 6, mid - 4.4, mid + 6.5], A.floor, () => 'surprise');
    },
    fx(t) {
      if (t < 4 && Math.random() < 0.7) renderer.effects.add('drop', mid + 1 + (Math.random() - 0.5) * 6, A.floor + 0.6 + Math.random() * 3, 0.6, { vy: 3 + Math.random() * 3, size: 0.18, life: 0.9, color: '#2b2050' });
    },
    camera: pageCam([
      [0, mid, A.floor + 4.2, 11],
      [8, mid, A.floor + 4.6, 12],
    ]),
  });
  r.over(theEnd(end.start + end.said[0].end + 0.2, end.dur - end.said[0].end - 0.3));

  // 3. Every story's Happy Ending.
  r.add({
    name: 'meadow',
    dur: 4.5,
    world: meadow,
    cut: 'fade',
    speak: 0.3,
    lines: [['teller', 'All five Happy Endings are back.']],
    setup() {
      kids([12, 14, 16.5], 4, (t, i) => ((t + i) % 2 < 1 ? 'cheer' : 'dance'));
    },
    fx() {
      if (Math.random() < 0.15) renderer.effects.firework(8 + Math.random() * 14, 12 + Math.random() * 3, -3);
    },
    camera: pageCam([
      [0, 13.5, 6.6, 9],
      [4.5, 15, 6.6, 9],
    ]),
  });
  r.add({
    name: 'harbor',
    dur: 4,
    world: harbor,
    cut: 'cut',
    speak: 0.3,
    lines: [['boy', 'Toot toot! The boats are all home!']],
    setup() {
      kids([6, 8, 10], 4, () => 'wave');
    },
    camera: pageCam([
      [0, 9, 6.2, 9],
      [4, 11, 6.2, 9],
    ]),
  });
  const S = starry.level.arena;
  r.add({
    name: 'moon',
    dur: 4.5,
    world: starry,
    cut: 'cut',
    speak: 0.3,
    lines: [['girl', 'And the moon is round again!']],
    setup() {
      kids([S.x0 + 8, S.x0 + 10, S.x0 + 12.5], S.floor, (t, i) => (i === 1 ? 'hearts' : 'cheer'));
    },
    camera: pageCam([
      [0, S.x0 + 10.5, S.floor + 3.8, 10],
      [4.5, S.x0 + 11, S.floor + 4.2, 11],
    ]),
  });

  // 4. The credits, going along Hopscotch Meadow.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: meadow,
    cut: 'fade',
    camera: pageCam([
      [0, 20, 7.5, 12],
      [14, 120, 8.5, 12],
    ]),
  });
  r.over(roll(credits.start + 0.3, 13.5, ['#The Storybook', 'Episode 7', '', '#Starring', 'You and your friends', '', '#and', '🎩 Count Inkblot', '🌻 Grumbleweed', '🦀 Captain Crumple', '🐉 The Paper Dragon', '🐭 King Nibbles', '', '#The five stories', ...BOOK_CHAPTERS.map((ch) => `${ch.icon} ${ch.name}`), '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 5. Back in the Land of Nod: the Storybook shuts itself, with a happy sigh.
  const moon = dark.dream.space.byKey.get('moon');
  const top = { ...moon.spot(V(0.4, 12, 6)) };
  top.dir = flatUnit(V(0.1, 0, 1), top.up);
  const bookAt = moon.walk(top, turn(top.dir, top.up, 0.3), 3.4, 0.5).at(-1);
  const night = r.add({
    name: 'goodnight',
    dur: 8,
    world: dark,
    cut: 'white',
    out: 'fade',
    lit: 1,
    speak: 0.6,
    lines: [
      ['bunny', 'Again! Read it again!'],
      ['teller', 'And the Storybook shuts itself with a happy sigh. The End.', { gap: 0.6 }],
    ],
    hold: 3,
    marks: (shot) => ({ title: shot.said[1].end + 0.3, shut: shot.said[0].end + 0.4 }),
    setup(shot) {
      const shut = shot.marks(shot).shut;
      for (const l of renderer.nod.lanterns) l.set(true);
      fright('mare', () => ({ ...top, h: top.dir, state: 'sleep', speed: 0, more: [0, 0] }));
      for (const i of [0, 1, 2]) {
        const way = turn(top.dir, top.up, [-1.25, -0.85, 1.15][i]);
        const s0 = moon.walk(top, way, 4.2, 0.7).at(-1);
        hero(i, (t) => ({ x: s0.x, y: s0.y, z: s0.z, up: s0.up, h: flatUnit(sub(bookAt, s0), s0.up), anim: ANIM.idle, emote: t > shut + 0.8 ? 'sleepy' : i === 2 && t < shut ? 'cheer' : undefined }));
      }
      const book = storybook(1.3);
      prop(book, (t) => {
        book.userData.open(1 - ease(Math.min(1, Math.max(0, (t - shut) / 1.6))));
        return { x: bookAt.x + bookAt.up.x * 0.02, y: bookAt.y + bookAt.up.y * 0.02, z: bookAt.z + bookAt.up.z * 0.02, up: bookAt.up, h: flatUnit(top.dir, bookAt.up) };
      });
    },
    camera: facing(top, top.dir, 1.2, [[9, 4.2, 2.6, 50], [7.6, 3.6, 1.8, 48]], 8),
  });
  const title = night.start + night.marks(night).title;
  r.over(titleCard(title, night.start + night.dur - title - 0.2, 'To be continued…', 'Look through the spyglass: Episode 8, The Lost Kingdom!', { size: 70 }));
  return r.done({ poster: end.start + 6 });
}


// ------------------------------------------------------------ the intro, episode 8

// The Lost Kingdom (the eighth episode, drawn by its own WebGPU renderer:
// render/vista/): a spyglass out of the Storybook's back cover, and through
// it the kingdom of Eldermere asleep in the gloom; Gloomwing stealing its five
// Heartstones from his citadel; his four great beasts each in its lair with
// one; the last with him on Gloomspire; and you and your friends on the beach
// under the jungle ruins.
const KINGDOM_FROM = CHAPTERS.findIndex((ch) => ch.episode === 8) + 1;
const KINGDOM_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 8);
const BEAST_SAYS = {
  shadowpaw: 'The shadows are mine!',
  coralclaw: 'Snip! This shrine is mine!',
  embermane: 'Roar! Feel the fire!',
  frostantler: 'Turn back! The peaks are mine!',
};

// A Heartstone: a crystal of clear blue light, glowing.
function heartstone(size = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: '#7fe6ff', emissive: '#2fb8ff', emissiveIntensity: 2.4, roughness: 0.15, metalness: 0.2, flatShading: true }));
  body.scale.set(0.8, 1.25, 0.8);
  g.add(body);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })));
  g.scale.setScalar(size);
  return g;
}

function intro8() {
  const shore = isle(1, { freed: true });
  const verdant = isle(KINGDOM_FROM);
  const citadel = isle(KINGDOM_FROM + 4);
  const spire = lairSpot(citadel);
  const r = reel();

  // 1. Dawn over Adventure Isle: the spyglass out of the Storybook.
  r.add({
    name: 'spyglass',
    dur: 6.5,
    world: shore,
    time: 0.27,
    cut: 'fade',
    speak: 0.6,
    lines: [['teller', 'As the Storybook closed on THE END, something slid out of its back cover: an old brass spyglass.']],
    camera: keys([
      { t: 0, pos: [64, SEA + 24, 140], look: [64, SEA + 14, 20], fov: 50 },
      { t: 6.5, pos: [64, SEA + 12, 120], look: [64, SEA + 10, -80], fov: 44 },
    ]),
  });

  // 2. Through it, far across the sea: the Lost Kingdom.
  r.add({
    name: 'kingdom',
    dur: 9,
    world: verdant,
    time: 0.3,
    cut: 'white',
    lines: [
      ['teller', 'And through it, far across the sea, lay the Lost Kingdom of Eldermere — its towers grown over by jungle, its valleys deep in shadow.'],
      ['teller', 'Nothing there is a toy: its stone is real stone, its water real water.', { gap: 0.4 }],
    ],
    camera: keys([
      { t: 0, pos: [64, SEA + 12, 250], look: [64, SEA + 8, 64], fov: 42 },
      { t: 9, pos: [86, SEA + 34, 150], look: [64, SEA + 10, 56], fov: 50 },
    ]),
  });

  // 3. Gloomwing on Gloomspire: the gloom rolls in, and off fly the Heartstones.
  r.add({
    name: 'gloomwing',
    dur: 7,
    world: citadel,
    time: 0.7,
    weather: 'cloudy',
    cut: 'fade',
    speak: 0.4,
    lines: [
      ['gloomwing', 'Sunshine? Not while I have wings!'],
      ['teller', 'Gloomwing, a dragon who cannot bear sunshine, stole its five Heartstones — and the whole kingdom fell fast asleep.', { gap: 1 }],
    ],
    keepCamera: true,
    marks: (s) => ({ roar: s.said[0].end + 0.2 }),
    setup(shot) {
      const { roar } = shot.marks(shot);
      voiced(
        monster('gloomwing', (t) => ({ x: spire.x, y: spire.y, z: spire.z, yaw: 0.5, state: t < roar ? 'idle' : 'puff' })),
        'gloomwing',
        0.6,
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        prop(heartstone(0.9), (t) => {
          const u = Math.max(0, t - roar - 1);
          return { x: spire.x + Math.cos(a) * u * 9, y: spire.y + 4.5 + u * 3 + Math.sin(t * 3 + i) * 0.2, z: spire.z + Math.sin(a) * u * 9, ry: t * 2, visible: u < 3.1 };
        });
      }
    },
    camera: later((shot) =>
      keys([
        { t: 0, pos: [spire.x + 4, spire.y + 6.5, spire.z + 7], look: [spire.x, spire.y + 2.2, spire.z], fov: 50 },
        { t: shot.marks(shot).roar, pos: [spire.x + 5, spire.y + 7.5, spire.z + 8.5], look: [spire.x, spire.y + 2.6, spire.z], fov: 52 },
        { t: shot.dur, pos: [spire.x + 9, spire.y + 13, spire.z + 13], look: [spire.x, spire.y + 5, spire.z], fov: 58 },
      ]),
    ),
  });

  // 4. His four great beasts, each in its lair with a Heartstone.
  for (const [i, ch] of KINGDOM_CHAPTERS.slice(0, 4).entries()) {
    const m = isle(KINGDOM_FROM + i);
    const spot = lairSpot(m);
    const c = [spot.x, spot.y, spot.z];
    const a0 = 0.6 + i * 0.9;
    const tall = BOSSES[ch.boss].body.height;
    const shot = r.add({
      name: `beast${i}`,
      dur: 2.6,
      fixed: true,
      world: m,
      time: 0.36,
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.3,
      lines: [[ch.boss, BEAST_SAYS[ch.boss], { max: 2.05 }]],
      setup() {
        voiced(
          monster(ch.boss, (t) => ({ x: c[0], y: c[1], z: c[2], yaw: a0 + 0.3, state: t < 2.2 ? 'idle' : 'chase' })),
          ch.boss,
          0.7,
        );
        prop(heartstone(1.2), (t) => ({ x: c[0], y: c[1] + tall + 1.8 + Math.sin(t * 3) * 0.15, z: c[2], ry: t * 2 }));
      },
      camera: (t) => orbit([c[0], c[1] + tall * 0.55, c[2]], 4.5 + tall * 0.8, 3.2 + tall * 0.5, a0, a0 + 0.35, 2.6, 48)(t),
    });
    r.over(nameCard(shot.start + 0.15, 2.3, BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name, ch.icon + ' ' + ch.name + ' · ' + ch.lair, { top: true }));
  }

  // 5. The last Heartstone, with Gloomwing himself.
  r.add({
    name: 'last',
    dur: 5,
    world: citadel,
    time: 0.7,
    weather: 'cloudy',
    cut: 'flash',
    lines: [
      ['teller', 'The last he kept for himself, on Gloomspire.'],
      ['gloomwing', 'Let the gloom roll in… and stay forever!', { gap: 0.4 }],
    ],
    setup(shot) {
      const growl = shot.said[1].end;
      voiced(
        monster('gloomwing', (t) => ({ x: spire.x, y: spire.y, z: spire.z, yaw: 0.4, state: t < growl ? 'idle' : 'puff' })),
        'gloomwing',
        0.6,
      );
      prop(heartstone(1.4), (t) => ({ x: spire.x, y: spire.y + 5.2 + Math.sin(t * 2) * 0.2, z: spire.z, ry: t * 1.5 }));
    },
    camera: keys([
      { t: 0, pos: [spire.x + 7, spire.y + 12, spire.z + 14], look: [spire.x - 3, spire.y + 3, spire.z - 2], fov: 56 },
      { t: 5, pos: [spire.x + 3, spire.y + 6, spire.z + 8], look: [spire.x, spire.y + 2.8, spire.z], fov: 52 },
    ]),
  });

  // 6. You and your friends on the beach under the jungle ruins.
  const sp = verdant.world.spawn;
  const first = verdant.camps[0];
  const beach = r.add({
    name: 'beach',
    dur: 9,
    world: verdant,
    time: 0.32,
    cut: 'white',
    out: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'Without its Heartstones, the Lost Kingdom will sleep forever.'],
      ['boy', 'Look at those old ruins!', { gap: 0.4 }],
      ['girl', 'Come on — let’s wake the kingdom up!', { gap: 0.3 }],
      ['teller', 'The Lost Kingdom!', { gap: 0.7, quiet: true }],
    ],
    hold: 3.2,
    marks: (s) => ({ title: s.said[3].at - 0.2 }),
    setup(shot) {
      const [, look, go] = shot.said;
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.6 - Math.abs(i - 1) * 0.5;
        hero(i, (t) => ({ x, y: groundY(verdant.world, x, z), z, yaw: Math.atan2(first.x - x, first.z - z) + Math.PI, emote: t < look.end ? 'surprise' : t < go.end ? 'wave' : 'cheer', anim: ANIM.idle }));
      }
    },
    camera: keys([
      { t: 0, pos: [sp.x + 5, sp.y + 2, sp.z + 5], look: [sp.x, sp.y + 1, sp.z], fov: 46 },
      { t: 3, pos: [sp.x + 6, sp.y + 2.6, sp.z + 6], look: [sp.x, sp.y + 1.2, sp.z], fov: 46 },
      { t: 9, pos: [sp.x + 4, sp.y + 24, sp.z + 24], look: [first.x - 20, first.y + 6, first.z - 36], fov: 54 },
    ]),
  });
  const title = beach.start + beach.marks(beach).title;
  r.over(titleCard(title, beach.start + beach.dur - title - 0.2, 'The Lost Kingdom', 'Episode 8 · Win back all five Heartstones — together!', { size: 78 }));
  return r.done({ poster: title + 1.6 });
}

// ------------------------------------------------------------ the ending, episode 8

// Its ending: Gloomwing going POOF on Gloomspire, a little dragon sneezing in
// the sun; the five Heartstones flying home and the kingdom waking up; the
// party on the lagoon's beach with the great beasts, friendly now; the
// credits round the citadel; and Gloomwing asleep in the sunniest spot there
// is — to be continued, on Melody Isle.
function ending8() {
  const lagoon = isle(KINGDOM_FROM + 1, { freed: true });
  const citadel = isle(KINGDOM_FROM + 4, { freed: true });
  const verdant = isle(KINGDOM_FROM, { freed: true });
  const spire = lairSpot(citadel);
  const gold = ['#fff3c4', '#ffd27a', '#4fd6ff', '#ffffff'];
  const r = reel();

  // 1. POOF: Gloomwing shrinks in a cloud of grey into a little dragon.
  const poof = r.add({
    name: 'poof',
    dur: 7,
    world: citadel,
    time: 0.3,
    cut: 'fade',
    speak: 0.5,
    lines: [
      ['teller', 'Gloomwing did not go pop. He went POOF!'],
      ['gloomwing', 'Aah… aah… ACHOO!', { gap: 0.8 }],
    ],
    marks: (s) => ({ poof: s.said[0].end - 0.4 }),
    setup(shot) {
      const at = shot.marks(shot).poof;
      voiced(
        monster('gloomwing', (t) => ({ x: spire.x, y: spire.y, z: spire.z, yaw: 0.5, state: t < at ? 'dazed' : 'idle', scale: t < at ? 1 : 0.38 })),
        'gloomwing',
        0.8,
      );
    },
    fx(t) {
      once(poof, 'poof', t, poof.marks(poof).poof, () => {
        renderer.effects.spores(spire.x, spire.y + 1, spire.z, 8, 'mist');
        renderer.effects.sparkles(spire.x, spire.y + 2, spire.z, 90, gold);
        renderer.effects.bang(spire.x, spire.y + 2, spire.z);
      });
    },
    camera: keys([
      { t: 0, pos: [spire.x + 4, spire.y + 7, spire.z + 8], look: [spire.x, spire.y + 2, spire.z], fov: 50 },
      { t: 7, pos: [spire.x + 2, spire.y + 3.2, spire.z + 5], look: [spire.x, spire.y + 0.8, spire.z], fov: 46 },
    ]),
  });

  // 2. The five Heartstones fly home, and the sun comes out over the kingdom.
  const home = r.add({
    name: 'home',
    dur: 8,
    world: citadel,
    time: (t) => 0.28 + t * 0.01,
    cut: 'flash',
    lines: [['teller', 'All five Heartstones rose up together and flew home to the five great halls — and the Lost Kingdom woke up at last.']],
    setup() {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        prop(heartstone(1.3), (t) => {
          const u = ease((t - i * 0.2) / 4.5);
          return { x: lerp(spire.x, spire.x + Math.cos(a) * 60, u), y: lerp(spire.y + 3, spire.y + 18, Math.sin(u * Math.PI)), z: lerp(spire.z, spire.z + Math.sin(a) * 60, u), ry: t * 4, visible: t < 5 + i * 0.1 };
        });
      }
    },
    fx(t) {
      once(home, 'home', t, 0.3, () => renderer.effects.sparkles(spire.x, spire.y + 3, spire.z, 140, gold));
    },
    camera: keys([
      { t: 0, pos: [spire.x + 14, spire.y + 8, spire.z + 22], look: [spire.x, spire.y + 4, spire.z], fov: 54 },
      { t: 8, pos: [spire.x + 50, spire.y + 40, spire.z + 70], look: [64, SEA + 14, 64], fov: 58 },
    ]),
  });

  // 3. The jungle ruins in the morning sun.
  r.add({
    name: 'awake',
    dur: 6,
    world: verdant,
    time: 0.31,
    cut: 'fade',
    lines: [['teller', 'Its fountains splashed, its flags flew, and its bells rang from end to end.']],
    camera: keys([
      { t: 0, pos: [120, SEA + 30, 120], look: [70, SEA + 12, 60], fov: 52 },
      { t: 6, pos: [100, SEA + 22, 128], look: [60, SEA + 12, 50], fov: 50 },
    ]),
  });

  // 4. The party on the lagoon's beach, the great beasts friendly now.
  const sp = lagoon.world.spawn;
  r.add({
    name: 'party',
    dur: 9,
    world: lagoon,
    time: 0.38,
    cut: 'fade',
    lines: [
      ['teller', 'Every beast in the kingdom came to the party — friendly again, every one of them.'],
      ['embermane', 'Purr… lovely and warm.', { gap: 0.4, pan: -0.3 }],
      ['gloomwing', 'Can I stay? It’s so nice in the sun!', { gap: 0.3, pan: 0.3 }],
      ['teller', 'Thank you, heroes of the Lost Kingdom!', { gap: 0.6 }],
    ],
    setup() {
      for (const i of [0, 1, 2]) {
        const x = sp.x - 1.6 + i * 1.6;
        const z = sp.z + 0.5;
        hero(i, () => ({ x, y: groundY(lagoon.world, x, z), z, yaw: Math.PI, emote: i === 1 ? 'dance' : 'cheer', anim: ANIM.idle }));
      }
      for (const [i, ch] of KINGDOM_CHAPTERS.entries()) {
        const a = -1.2 + i * 0.6;
        const x = sp.x + Math.sin(a) * 8;
        const z = sp.z - 3 - Math.cos(a) * 4.5;
        voiced(
          monster(ch.boss, (t) => ({ x, y: groundY(lagoon.world, x, z), z, yaw: Math.atan2(sp.x - x, sp.z - z), state: t % 3 < 1.5 ? 'idle' : 'giggle', scale: ch.boss === 'gloomwing' ? 0.38 : 0.6 })),
          ch.boss,
          0.7,
        );
      }
    },
    fx(t) {
      if (Math.random() < 0.08) renderer.effects.firework(sp.x - 30 + Math.random() * 50, sp.y + 14 + Math.random() * 10, sp.z + 20 + Math.random() * 30);
      if (t < 0.1) renderer.effects.confetti(sp.x, sp.y + 3, sp.z, 140, 1.4);
    },
    camera: keys([
      { t: 0, pos: [sp.x - 1, sp.y + 2.8, sp.z + 10], look: [sp.x, sp.y + 1.4, sp.z - 3], fov: 56 },
      { t: 9, pos: [sp.x + 3, sp.y + 7, sp.z + 16], look: [sp.x - 4, sp.y + 4, sp.z - 30], fov: 58 },
    ]),
  });

  // 5. The credits, round the citadel at sunset.
  const C = [spire.x, spire.y, spire.z];
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: citadel,
    time: 0.71,
    cut: 'fade',
    fx() {
      if (Math.random() < 0.03) renderer.effects.firework(C[0] - 20 + Math.random() * 40, C[1] + 16 + Math.random() * 8, C[2] + 10 + Math.random() * 30);
    },
    camera: orbit([C[0], C[1] + 6, C[2]], 40, 10, 0.5, -0.4, 14, 50),
  });
  const cast = KINGDOM_CHAPTERS.map((ch) => BOSSES[ch.boss].icon + ' ' + BOSSES[ch.boss].name);
  r.over(roll(credits.start + 0.3, 13.5, ['#The Lost Kingdom', 'Episode 8', '', '#Starring', 'You and your friends', '', '#and', ...cast, '', '#The five Heartstones', ...KINGDOM_CHAPTERS.map((ch) => ch.icon + ' ' + ch.name), '', '#Drawn with', 'three.js and WebGPU', '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 6. Gloomwing asleep in the sunniest spot in the whole kingdom.
  const nap = r.add({
    name: 'nap',
    dur: 7.5,
    world: citadel,
    time: 0.45,
    cut: 'fade',
    out: 'fade',
    speak: 0.5,
    lines: [['teller', 'And Gloomwing? He found the sunniest spot in the whole kingdom, and fell fast asleep in it.']],
    hold: 2.6,
    marks: (s) => ({ title: s.said[0].end + 0.3 }),
    setup() {
      monster('gloomwing', () => ({ x: spire.x, y: spire.y, z: spire.z, yaw: 0.9, state: 'dazed', scale: 0.38 }));
    },
    camera: keys([
      { t: 0, pos: [spire.x + 3, spire.y + 2, spire.z + 5], look: [spire.x, spire.y + 0.5, spire.z], fov: 44 },
      // Up over the yard: the castle's walls are 10 from its middle, the
      // spot 4 east of it, so the camera stays inside them as it rises.
      // He ends up below the title card.
      { t: 7.5, pos: [spire.x - 4, spire.y + 11, spire.z + 8], look: [spire.x - 2, spire.y + 4, spire.z - 3], fov: 52 },
    ]),
  });
  const title = nap.start + nap.marks(nap).title;
  r.over(titleCard(title, nap.start + nap.dur - title - 0.2, 'To be continued…', 'A Concert Ticket from Gloomwing: Episode 9, Melody Isle!', { size: 70 }));
  return r.done({ poster: home.start + 5 });
}


// ------------------------------------------------------------ the ninth episode

// Melody Isle (the ninth episode, played in time to music: shared/gig/): no
// island to walk about, a concert on each of its stages (render/gig/view.js,
// a world of its own with the stage's middle at x 16, z 16): its band at the
// back, its bandleader up on the riser behind them, a crowd of critters in
// front and everyone playing at the front of the stage, either side of the
// road the notes come down.
const MELODY_FROM = CHAPTERS.findIndex((ch) => ch.episode === 9) + 1;
const MELODY_CHAPTERS = CHAPTERS.filter((ch) => ch.episode === 9);
// The riser, where a bandleader stands facing the crowd.
const RISER = { x: 16, y: 3.4, z: 9.8 };
// Where the i-th player stands to play (as GigView spot has it).
function gigSpot(i) {
  const side = i % 2 === 0 ? -1 : 1;
  const k = Math.floor(i / 2);
  return { x: 16 + side * (5.2 + (k % 3) * 1.6), y: 1, z: 18.4, yaw: -side * 0.35 };
}
// How far through its beat a song at bpm is, t seconds in (0 to 1).
const beatOf = (t, bpm) => (((t * bpm) / 60) % 1 + 1) % 1;
// A concert going: the band playing to the beat, the lights and the crowd
// as lively as `energy` (0 to 1), from `from` seconds into its song.
const concert = (bpm, energy = 1, from = 0) => (t) => ({ playing: true, phase: beatOf(t + from, bpm), bpm, energy: typeof energy === 'function' ? energy(t) : energy });
// How much each stage's bright things glow in the films (a shot's bloom):
// Oompah Square is all pale paint in strong sun, so close up its glow would
// whiten the whole picture.
const MELODY_BLOOM = [1, 1, 0.15, 1, 1];
const BANDLEADER_SAYS = {
  bongo: 'Boom-ba-boom! All mine!',
  hoot: 'Hoo! Silence, please!',
  oompah: 'Attention! No marching!',
  static: 'Bzzt! Just static!',
};

// Close up, the studio's light shines off the dark lacquer of Humdrum Hall's
// back wall (toon.js finish) in a white blur: in the films it is matte.
function matteHall() {
  renderer.gig?.group.traverse((o) => {
    if (!o.isMesh || o.userData.matte || o.material.color?.getHexString() !== '3b2a3f') return;
    o.material = o.material.clone();
    o.material.clearcoat = 0;
    o.material.roughness = 0.85;
    o.userData.matte = true;
  });
}

// A Golden Note: a quaver of gold, glowing.
function goldenNote(size = 1, glow = 2.6) {
  const g = new THREE.Group();
  const gold = toon('#ffd23f', { emissive: 0.8 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), gold);
  head.scale.set(1.3, 0.95, 0.75);
  head.rotation.z = 0.5;
  head.position.set(-0.3, -0.62, 0);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.45, 10), gold);
  stem.position.set(0.12, 0.08, 0);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.52, -0.25, 0.5, -0.85);
  shape.quadraticCurveTo(0.4, -0.45, 0, -0.38);
  shape.closePath();
  const flag = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), gold);
  flag.position.set(0.1, 0.8, -0.05);
  g.add(head, stem, flag);
  if (glow) g.add(halo(glow));
  g.scale.setScalar(size);
  return g;
}

// A Concert Ticket: a golden card with a pink stripe (the colours of the
// episode's soul weapon, as every ticket's are), shining. (Plain standard materials: it is given out in the
// Lost Kingdom, drawn by its WebGPU renderer.)
function concertTicket(size = 1) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.04), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: soulOf('melody').glow, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.35 })));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.64, 0.05), new THREE.MeshStandardMaterial({ color: soulOf('melody').color, emissive: soulOf('melody').color, emissiveIntensity: 0.45, roughness: 0.4 }));
  stripe.position.x = 0.36;
  g.add(stripe);
  g.scale.setScalar(size);
  return g;
}

// Gloomwing's old hoard: a heap of gold coins.
function hoard() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: 0.75, roughness: 0.3, emissive: '#6b4700', emissiveIntensity: 0.5 });
  const coin = new THREE.CylinderGeometry(0.16, 0.16, 0.045, 16);
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4;
    const r = 0.05 + Math.sqrt(i / 60) * 0.95;
    const c = new THREE.Mesh(coin, gold);
    c.position.set(Math.cos(a) * r, 0.03 + (0.95 - r) * 0.5 + (i % 3) * 0.02, Math.sin(a) * r);
    c.rotation.set((i % 5) * 0.32 - 0.6, 0, (i % 7) * 0.22 - 0.6);
    g.add(c);
  }
  return g;
}

// The notes of a song coming down the four lanes, as the game shows them
// (gig/lanes.js), every one played just as it gets to the line: from `at`
// for secs, the song `from` ms in as it starts (its music: score.js, from the
// same place), charted at tier (its chapter's place in the episode). spec:
// the song's name and icon.
let road = null;
const ROAD = 0.84;
function noteRoad(at, secs, key, tier, from, spec) {
  const song = arrange(key);
  const ch = chart(key, tier);
  const notes = ch.notes.filter((n) => !n.ghost);
  return {
    at,
    until: at + secs,
    draw(c, k, local) {
      // (The game's own lanes, made the first time: lanes.js puts its canvas,
      // pads and buttons on the page, which the film never shows.)
      road ??= new Lanes({});
      const ms = from + local * 1000;
      const now = performance.now();
      // (What came of each note, told in the film's own time: lanes.js goes by
      // performance.now, so each is as long ago from now as it is in the film.)
      const played = notes.filter((n) => n.t <= ms);
      const ago = (n) => now - (ms - n.t);
      const last = played.at(-1);
      road.pops = last && ms - last.t < 520 ? [{ grade: 0, lane: last.lane, at: ago(last) }] : [];
      road.flash = [0, 1, 2, 3].map((l) => {
        const n = played.findLast((x) => x.lane === l);
        return n ? ago(n) : -1e6;
      });
      road.sparks = played
        .filter((n) => ms - n.t < 450)
        .flatMap((n) => Array.from({ length: 10 }, (_, q) => ({ lane: n.lane, at: ago(n), a: ((n.t * 7 + q * 37) % 628) / 100, v: 60 + ((n.t * 3 + q * 53) % 140), c: q % 2 ? '#fff5b0' : '#ffe45e' })));
      road.draw({
        t: ms,
        chart: ch,
        noteState: (i) => (ch.notes[i].t <= ms ? 1 : 0),
        look: 1750,
        lanes: [0, 1, 2, 3].map((l) => played.some((n) => n.lane === l && ms - n.t < 140)),
        beats: song.beats,
        beatPhase: 0,
        count: null,
        banner: null,
        trick: null,
        meter: Math.min(1, 0.05 + played.length * 0.034),
        goal: 0.6,
        progress: ms / song.ms,
        title: `${spec.icon} ${spec.name}`,
        combo: played.length,
        hearts: null,
        boss: '',
        touch: false,
        friends: [],
      });
      // (A little smaller than in the game, and higher, clear of what is said.)
      c.save();
      c.globalAlpha = k;
      c.drawImage(road.canvas, (W * (1 - ROAD)) / 2, 6, W * ROAD, H * ROAD);
      c.restore();
    },
  };
}

// ------------------------------------------------------------ the intro, episode 9

// Its intro: little Gloomwing, in the sun of the Lost Kingdom, digging a
// golden Concert Ticket each out of his old hoard; Melody Isle without a
// sound; Lord Humdrum at the great organ of Humdrum Hall, who rolled its
// music up into five Golden Notes; his four bandleaders each on its stage with
// one; the last with him; and you and your friends on the stage of Bongo
// Beach, the notes sliding down to you as the steel band plays.
function intro9() {
  const lagoon = isle(KINGDOM_FROM + 1, { freed: true });
  const beach = isle(MELODY_FROM);
  const hall = isle(MELODY_FROM + 4);
  const R = RISER;
  const r = reel();

  // 1. The Lost Kingdom in the sun: Gloomwing's hoard, and a ticket each.
  // (Gloomwing with his hoard beside him, the three of you in a row
  // before him, and the camera off to the side, so all are seen.)
  const sp = lagoon.world.spawn;
  const gw = { x: sp.x + 0.8, z: sp.z - 1.6 };
  const pile = { x: gw.x + 1.3, z: gw.z - 0.5 };
  const kids = [0, 1, 2].map((i) => ({ x: gw.x - 2.3 - Math.abs(i - 1) * 0.35, z: gw.z + (i - 1) * 1.15 + 0.3 }));
  const gy = groundY(lagoon.world, gw.x, gw.z);
  const py = groundY(lagoon.world, pile.x, pile.z);
  const eye = [gw.x - 3.6, gy + 2.3, gw.z + 6.2];
  const tickets = r.add({
    name: 'tickets',
    dur: 10,
    world: lagoon,
    time: 0.33,
    cut: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'As the Lost Kingdom woke, Gloomwing dug something out of his old hoard.'],
      ['gloomwing', 'Achoo! Here — one for each of you!', { gap: 0.5 }],
      ['teller', 'A golden Concert Ticket each — to Melody Isle, where all the world’s music comes from!', { gap: 0.5 }],
    ],
    marks: (s) => ({ achoo: s.said[1].at + 0.05, give: s.said[1].at + 0.7 }),
    setup(shot) {
      const { achoo, give } = shot.marks(shot);
      voiced(
        monster('gloomwing', (t) => ({ x: gw.x, y: gy, z: gw.z, yaw: -0.8, state: t > achoo && t < achoo + 0.7 ? 'giggle' : 'idle', scale: 0.38 })),
        'gloomwing',
        0.8,
      );
      prop(hoard(), () => ({ x: pile.x, y: py, z: pile.z }));
      for (const [i, kd] of kids.entries()) {
        const y = groundY(lagoon.world, kd.x, kd.z);
        const from = give + i * 0.3;
        const got = from + 1.5;
        hero(i, (t) => ({ x: kd.x, y, z: kd.z, yaw: Math.atan2(gw.x - kd.x, gw.z - kd.z), emote: t < got ? (t > achoo ? 'surprise' : undefined) : 'cheer', anim: ANIM.idle }));
        // (Each ticket ends up held out in front of whoever it is for.)
        const [fx, fz] = flat2(gw.x - kd.x, gw.z - kd.z);
        const to = { x: kd.x + fx * 0.45, z: kd.z + fz * 0.45 };
        prop(concertTicket(0.42), (t) => {
          const u = ease((t - from) / 1.5);
          return {
            x: lerp(pile.x, to.x, u),
            y: lerp(py + 0.6, y + 1.1, u) + Math.sin(u * Math.PI) * 1.2 + (u >= 1 ? Math.sin(t * 3 + i) * 0.05 : 0),
            z: lerp(pile.z, to.z, u),
            ry: u < 1 ? t * 5 : towards(eye, to.x, to.z),
            visible: t > from,
          };
        });
      }
    },
    fx(t) {
      const { achoo, give } = tickets.marks(tickets);
      once(tickets, 'achoo', t, achoo, () => renderer.effects.spores(gw.x, gy + 0.9, gw.z + 0.5, 1.6, 'mist'));
      for (let i = 0; i < 3; i++) once(tickets, `give${i}`, t, give + i * 0.3, () => renderer.effects.sparkles(pile.x, py + 0.6, pile.z, 18));
    },
    camera: keys([
      { t: 0, pos: eye, look: [gw.x - 0.9, gy + 0.8, gw.z + 0.2], fov: 46 },
      { t: 10, pos: [gw.x - 2.6, gy + 1.8, gw.z + 5], look: [gw.x - 1, gy + 1, gw.z + 0.3], fov: 44 },
    ]),
  });

  // 2. Melody Isle: the stage of Bongo Beach under the palms, and not a sound.
  r.add({
    name: 'quiet',
    dur: 9,
    world: beach,
    cut: 'white',
    speak: 0.9,
    lines: [
      ['teller', 'But when they landed on Melody Isle…'],
      ['teller', 'there was not a sound. Not a bird singing, not a wave splashing.', { gap: 0.6 }],
    ],
    marks: (s) => ({ hush: s.said[1].at - 0.35 }),
    setup() {
      bandleader('bongo', () => ({ x: R.x, y: R.y, z: R.z }));
    },
    camera: keys([
      { t: 0, pos: [16 - 30, 24, 16 + 42], look: [16, 3, 6], fov: 50 },
      { t: 9, pos: [16 - 7, 6.5, 16 + 22], look: [16, 4, 10], fov: 46 },
    ]),
  });

  // 3. Lord Humdrum at his great organ, and the music rolled up into five
  // Golden Notes, which fly away.
  const organ = { x: R.x, y: R.y + 3.2, z: R.z + 2.2 };
  const rolled = r.add({
    name: 'humdrum',
    dur: 8,
    world: hall,
    cut: 'fade',
    speak: 0.5,
    lines: [
      ['humdrum', 'Music? A dreadful racket! Hush, all of you!'],
      ['teller', 'So Lord Humdrum had rolled every note on the island up into five Golden Notes.', { gap: 1 }],
    ],
    keepCamera: true,
    marks: (s) => ({ roll: s.said[0].end + 0.2 }),
    setup(shot) {
      matteHall();
      const { roll } = shot.marks(shot);
      voiced(
        bandleader('humdrum', () => ({ x: R.x, y: R.y, z: R.z })),
        'humdrum',
        0.6,
      );
      // Every little note on the island, swept in round and round him…
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2;
        const far = 9 + (i % 4) * 2;
        prop(goldenNote(0.32, 0), (t) => {
          const u = ease((t - roll - (i % 4) * 0.08) / 1.3);
          const a = a0 + u * 2.4;
          const d = far * (1 - u);
          return { x: organ.x + Math.cos(a) * d, y: organ.y + 1.5 + Math.sin(a * 2) * (1 - u) * 1.5, z: organ.z + Math.sin(a) * d, ry: t * 3, visible: t > roll && u < 1 };
        });
      }
      // …and five Golden Notes, flying off over the island.
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        prop(goldenNote(0.85, 1.6), (t) => {
          const k = t - roll - 1.3;
          const u = Math.max(0, k - 0.5);
          return { x: organ.x + Math.cos(a) * u * 8, y: organ.y + 1.5 + Math.min(1, k * 2) * 0.6 + u * 3 + Math.sin(t * 3 + i) * 0.15, z: organ.z + Math.sin(a) * u * 8, ry: t * 2, scale: Math.min(1, Math.max(0.001, k * 2)) * 0.85, visible: k > 0 && u < 3.2 };
        });
      }
    },
    fx(t) {
      const { roll } = rolled.marks(rolled);
      once(rolled, 'roll', t, roll + 1.3, () => renderer.effects.sparkles(organ.x, organ.y + 1.5, organ.z, 50));
    },
    // (In the hall the camera keeps low and in front of its chandeliers, 6
    // in front of the riser and 12 up: so near, they would glow it all white.)
    camera: later((shot) =>
      keys([
        { t: 0, pos: [R.x + 2, R.y + 3.2, R.z + 5.6], look: [R.x, R.y + 3.6, R.z], fov: 52 },
        { t: shot.marks(shot).roll, pos: [R.x + 2.6, R.y + 3, R.z + 5.8], look: [R.x, R.y + 3.9, R.z], fov: 56 },
        { t: shot.dur, pos: [R.x + 3, R.y + 1.2, R.z + 14], look: [R.x, R.y + 5.5, R.z], fov: 60 },
      ]),
    ),
  });

  // 4. His four bandleaders, each on its stage with a Golden Note.
  for (const [i, ch] of MELODY_CHAPTERS.slice(0, 4).entries()) {
    // (Big Bongo seen from his right, so the sun is not behind his note.)
    const a0 = [0.35, 0.05, -0.45, 0.05][i];
    const shot = r.add({
      name: `band${i}`,
      dur: 2.6,
      fixed: true,
      world: isle(MELODY_FROM + i),
      bloom: MELODY_BLOOM[i],
      cut: i === 0 ? 'flash' : 'cut',
      speak: 0.3,
      lines: [[ch.boss, BANDLEADER_SAYS[ch.boss], { max: 2.05 }]],
      setup(s) {
        const lead = voiced(
          bandleader(ch.boss, (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 1.4) * 0.12, calling: t > 2.1 })),
          ch.boss,
          0.7,
        );
        s.tall = lead.model.top * lead.base;
        // (No glow round it in Oompah Square, where it would only whiten the
        // pale houses behind.)
        prop(goldenNote(0.8, MELODY_BLOOM[i] < 1 ? 0 : 1.6), (t) => ({ x: R.x, y: R.y + s.tall + 0.9 + Math.sin(t * 3) * 0.12, z: R.z, ry: Math.sin(t * 1.5) * 0.6 }));
      },
      // (Low enough to stay under the bandstand's roof in Oompah Square.)
      camera: later((s) => (t) => orbit([R.x, R.y + s.tall * 0.6, R.z], 5.5 + s.tall * 0.95, 0.4 + s.tall * 0.12, a0, a0 + 0.3, 2.6, 50)(t)),
    });
    const lead = ch.songs.at(-1);
    r.over(nameCard(shot.start + 0.15, 2.3, `${lead.icon} ${lead.name}`, `${ch.icon} ${ch.name}`, { top: true }));
  }

  // 5. The last Golden Note, on the music stand of his great organ.
  const stand = { x: R.x, y: R.y + 3.1, z: R.z + 2.1 };
  r.add({
    name: 'last',
    dur: 5,
    world: hall,
    cut: 'flash',
    lines: [
      ['teller', 'The last he kept for himself, on the music stand of his great organ.'],
      ['humdrum', 'Not one note. Not ever!', { gap: 0.4 }],
    ],
    setup() {
      matteHall();
      voiced(
        bandleader('humdrum', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 0.6) * 0.08 })),
        'humdrum',
        0.6,
      );
      prop(goldenNote(1.1, 1.8), (t) => ({ x: stand.x, y: stand.y + Math.sin(t * 2) * 0.1, z: stand.z, ry: Math.sin(t * 1.2) * 0.5 }));
    },
    camera: keys([
      { t: 0, pos: [R.x - 3.6, R.y + 4.4, R.z + 7.4], look: [R.x, R.y + 4.6, R.z + 1.4], fov: 52 },
      { t: 5, pos: [R.x - 2.2, R.y + 4.2, R.z + 6.2], look: [R.x, R.y + 4.4, R.z + 1.6], fov: 48 },
    ]),
  });

  // 6. You and your friends on the stage of Bongo Beach, the band waiting.
  const front = [0, 1, 2].map((i) => ({ x: 14.4 + i * 1.6, z: 18.8 - Math.abs(i - 1) * 0.4 }));
  r.add({
    name: 'stage',
    dur: 8,
    world: beach,
    cut: 'white',
    speak: 0.5,
    lines: [
      ['teller', 'The only way to get the music back is to play it back!'],
      ['boy', 'Look — a band, ready to play!', { gap: 0.4 }],
      ['girl', 'Come on, let’s play the music back!', { gap: 0.3 }],
    ],
    setup(shot) {
      const [, look, go] = shot.said;
      const lead = bandleader('bongo', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 0.8) * 0.1 }));
      const tall = lead.model.top * lead.base;
      prop(goldenNote(0.8, 1.6), (t) => ({ x: R.x, y: R.y + tall + 0.9 + Math.sin(t * 3) * 0.12, z: R.z, ry: Math.sin(t * 1.5) * 0.6 }));
      for (const [i, f] of front.entries()) {
        hero(i, (t) => ({ x: f.x, y: 1, z: f.z, yaw: t < go.at ? Math.PI : turnTo(Math.PI, 0, ease((t - go.at) / 0.8)), emote: t < look.at ? undefined : t < look.end + 0.3 ? 'surprise' : 'cheer', anim: ANIM.idle }));
      }
    },
    camera: keys([
      { t: 0, pos: [16 + 2.5, 2.2, 26], look: [16, 2.6, 14], fov: 50 },
      { t: 8, pos: [16 + 1.2, 2.6, 23.5], look: [16, 2.4, 16], fov: 46 },
    ]),
  });

  // 7. And play! The notes sliding down the lanes, every one played, the
  // steel band playing along, and the title.
  const FROM = 2500;
  const play = r.add({
    name: 'play',
    dur: 15,
    world: beach,
    cut: 'cut',
    out: 'fade',
    speak: 0.4,
    keepCamera: true,
    lines: [
      ['teller', 'Notes slide down four lanes. Play each one just as it gets to the line!'],
      ['girl', 'We’re doing it!', { gap: 0.9 }],
      ['teller', 'Melody Isle!', { at: 10.6, quiet: true }],
    ],
    hold: 3.4,
    marks: (s) => ({ title: s.said[2].at - 0.2 }),
    gig: concert(96, (t) => Math.min(1, t / 6), FROM / 1000),
    setup(shot) {
      const { title } = shot.marks(shot);
      const lead = bandleader('bongo', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 1.2) * 0.15, phase: beatOf(t + FROM / 1000, 96) }));
      const tall = lead.model.top * lead.base;
      prop(goldenNote(0.8, 1.6), (t) => ({ x: R.x, y: R.y + tall + 0.9 + Math.sin(t * 3) * 0.12, z: R.z, ry: Math.sin(t * 1.5) * 0.6 }));
      for (const i of [0, 1, 2]) {
        const at = gigSpot(i);
        hero(i, (t) => ({ x: at.x, y: at.y + Math.abs(Math.sin(beatOf(t + FROM / 1000, 96) * Math.PI)) * 0.1, z: at.z, yaw: at.yaw, emote: t > title ? 'cheer' : undefined, anim: ANIM.idle }));
      }
    },
    fx(t) {
      once(play, 'cheer', t, play.marks(play).title, () => renderer.gig?.cheer(true));
    },
    // (Where the game's own camera is, among the crowd, swaying with the music.)
    camera: (t) => {
      const sway = Math.sin(t * 0.5) * 0.35;
      return { pos: [16 + sway, 4.6, 31.5], look: [16 + sway * 0.3, 3.6, 14], fov: 50 };
    },
  });
  const title = play.start + play.marks(play).title;
  r.over(noteRoad(play.start + 0.2, title - play.start - 0.6, 'twinkle', 1, FROM, MELODY_CHAPTERS[0].songs[0]));
  r.over(titleCard(title, play.start + play.dur - title - 0.2, 'Melody Isle', 'Episode 9 · Win back all five Golden Notes — together!', { size: 84 }));
  return r.done({ poster: title + 1.6 });
}

// ------------------------------------------------------------ the ending, episode 9

// The songs the whole island sings at the end, a stage at a time (shared/gig/
// songs.js), and how quick each is.
const SINGING = [
  { song: 'bridge', bpm: 104 },
  { song: 'jacques', bpm: 108 },
  { song: 'saints', bpm: 112 },
  { song: 'boogie', bpm: 120 },
];

// Its ending: Lord Humdrum, won over, playing again — the best tune anybody
// ever heard; the fifth Golden Note popping open and every note flying home;
// the whole island singing, a stage at a time; everyone on the dance floor of
// Disco Moon, the bandleaders friends now; the credits round Bongo Beach; and
// Lord Humdrum playing every day, never on his own.
function ending9() {
  const hall = isle(MELODY_FROM + 4);
  const beach = isle(MELODY_FROM);
  const moon = isle(MELODY_FROM + 3);
  const R = RISER;
  const stand = { x: R.x, y: R.y + 3.1, z: R.z + 2.1 };
  const front = [0, 1, 2].map((i) => ({ x: 14.4 + i * 1.6, z: 18.8 - Math.abs(i - 1) * 0.4 }));
  const r = reel();

  // 1. Lord Humdrum stops; the hall quiet; then he plays again.
  const encore = r.add({
    name: 'encore',
    dur: 11,
    world: hall,
    cut: 'fade',
    speak: 0.6,
    lines: [
      ['teller', 'Lord Humdrum stopped playing, and the hall was quiet for a moment…'],
      ['humdrum', 'Oh… oh my. May I… play too?', { gap: 1 }],
      ['teller', 'Then he played again — and it was not humdrum at all. It was the best tune anybody ever heard!', { gap: 0.7 }],
    ],
    keepCamera: true,
    marks: (s) => ({ play: s.said[2].at - 0.3 }),
    gig(t) {
      const play = encore.marks(encore).play;
      return t < play ? { playing: false, energy: 0 } : concert(112, Math.min(1, (t - play) / 3))(t - play);
    },
    setup(shot) {
      matteHall();
      const { play } = shot.marks(shot);
      voiced(
        bandleader('humdrum', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: t < play ? 0 : Math.sin((t - play) * 1.2) * 0.1, calling: t > play, phase: beatOf(t - play, 112) })),
        'humdrum',
        0.6,
      );
      prop(goldenNote(1.1, 1.8), (t) => ({ x: stand.x, y: stand.y + Math.sin(t * 2) * 0.1, z: stand.z, ry: Math.sin(t * 1.2) * 0.5 }));
      for (const [i, f] of front.entries()) hero(i, (t) => ({ x: f.x, y: 1, z: f.z, yaw: Math.PI, emote: t > play + 1 ? 'dance' : undefined, anim: ANIM.idle }));
    },
    fx(t) {
      const { play } = encore.marks(encore);
      if (t > play && Math.random() < 0.12) renderer.effects.notes(R.x + (Math.random() - 0.5) * 6, R.y + 5, R.z + 2);
    },
    camera: later((shot) => {
      const { play } = shot.marks(shot);
      return keys([
        { t: 0, pos: [R.x + 2.6, R.y + 4.4, R.z + 7.2], look: [R.x, R.y + 4.6, R.z + 1], fov: 52 },
        { t: play, pos: [R.x + 2.2, R.y + 4.2, R.z + 6.6], look: [R.x, R.y + 4.6, R.z + 1], fov: 52 },
        { t: shot.dur, pos: [R.x + 3, R.y + 2.5, R.z + 21], look: [R.x, R.y + 3.2, R.z], fov: 56 },
      ]);
    }),
  });

  // 2. The fifth Golden Note pops open, and every note of Melody Isle flies home.
  const home = r.add({
    name: 'home',
    dur: 7,
    world: hall,
    cut: 'flash',
    speak: 0.8,
    lines: [['teller', 'The fifth Golden Note popped open, and every note of Melody Isle flew home.']],
    marks: { pop: 0.5 },
    gig: concert(112, 1, 0.5),
    setup() {
      matteHall();
      bandleader('humdrum', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 1.2) * 0.1, calling: true, phase: beatOf(t + 0.5, 112) }));
      prop(goldenNote(1.1, 1.8), (t) => ({ x: stand.x, y: stand.y, z: stand.z, scale: 1.1 * (1 + Math.max(0, t) * 0.6), visible: t < 0.5 }));
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4;
        const up = 0.5 + (i % 5) * 0.18;
        prop(goldenNote(0.3 + (i % 3) * 0.08, 0), (t) => {
          const u = t - 0.5 - (i % 8) * 0.05;
          return { x: stand.x + Math.cos(a) * u * (3 + (i % 4)), y: stand.y + 0.5 + u * u * 1.6 * up + u * 3 * up, z: stand.z + Math.sin(a) * u * (3 + (i % 4)), ry: t * 4 + i, visible: u > 0 && u < 4.5 };
        });
      }
      for (const [i, f] of front.entries()) hero(i, () => ({ x: f.x, y: 1, z: f.z, yaw: Math.PI, emote: 'cheer', anim: ANIM.idle }));
    },
    fx(t) {
      once(home, 'pop', t, 0.5, () => {
        renderer.effects.bang(stand.x, stand.y, stand.z);
        renderer.effects.sparkles(stand.x, stand.y, stand.z, 120);
        renderer.gig?.cheer(true);
      });
    },
    camera: keys([
      { t: 0, pos: [R.x + 1.5, R.y + 1.6, R.z + 5.5], look: [R.x, R.y + 4.5, R.z + 1.5], fov: 60 },
      { t: 7, pos: [R.x + 1, R.y + 0.6, R.z + 6.2], look: [R.x, R.y + 12, R.z - 1], fov: 66 },
    ]),
  });

  // 3. The whole island singing, a stage at a time.
  const CAMS = [
    [[16 - 10, 3, 30], [16 - 4, 8, 24], [16, 4, 12]],
    [[16 + 14, 3, 25], [16 + 8, 5, 27], [16, 6, 12]],
    [[16, 6, 31], [16 - 6, 8.5, 26], [16, 5, 13]],
    [[16 + 12, 6, 28], [16 - 12, 7, 28], [16, 7, 12]],
  ];
  const sing = MELODY_CHAPTERS.slice(0, 4).map((ch, i) => {
    const { bpm } = SINGING[i];
    const [p0, p1, look] = CAMS[i];
    const shot = r.add({
      name: `sing${i}`,
      dur: 2.8,
      fixed: true,
      world: isle(MELODY_FROM + i),
      bloom: MELODY_BLOOM[i],
      cut: i === 0 ? 'fade' : 'cut',
      gig: concert(bpm, 1),
      setup(s) {
        const lead = bandleader(ch.boss, (t) => ({ x: R.x, y: R.y + Math.abs(Math.sin(beatOf(t, bpm) * Math.PI)) * 0.25, z: R.z, yaw: Math.sin(t * 2) * 0.2, calling: true, phase: beatOf(t, bpm) }));
        s.tall = lead.model.top * lead.base;
        // (Its Golden Note home again, into the bandleader's hands.)
        prop(goldenNote(0.9), (t) => ({ x: R.x, y: R.y + s.tall + 6 - ease(t / 0.8) * 5, z: R.z + 1, ry: t * 3, visible: t < 0.8 }));
      },
      fx(t) {
        once(shot, 'home', t, 0.8, () => {
          renderer.effects.sparkles(R.x, R.y + shot.tall + 1, R.z + 1, 60);
          renderer.gig?.cheer(true);
        });
        if (Math.random() < 0.25) renderer.effects.notes(R.x + (Math.random() - 0.5) * 16, 3 + Math.random() * 2, 12 + Math.random() * 4);
      },
      camera: keys([
        { t: 0, pos: p0, look, fov: 52 },
        { t: 2.8, pos: p1, look, fov: 50 },
      ]),
    });
    return shot;
  });
  r.say('teller', 'And the whole island sang: the waves, the trees, the bandstands and the moon — and everybody on it, all together!', sing[0].start + 0.4);

  // 4. Everyone on the dance floor of Disco Moon, the bandleaders friends now.
  // (The isle's own tune, as quick as the films play it: score.js BPM.)
  const PARTY = 96;
  const AROUND = { bongo: [10.6, 17.2, 0.45], hoot: [7.9, 15.4, 0.6], oompah: [21.4, 17.2, -0.45], static: [24.1, 15.4, -0.6] };
  const party = r.add({
    name: 'party',
    dur: 10,
    world: moon,
    cut: 'flash',
    speak: 0.6,
    lines: [
      ['bongo', 'Ha ha ha! Nobody ever drummed me back before!', { pan: -0.3 }],
      ['static', 'Bzzt! Best… party… ever!', { gap: 0.3, pan: 0.3 }],
      ['humdrum', 'From the top, everybody — all together!', { gap: 0.3 }],
      ['teller', 'Thank you, heroes of Melody Isle!', { gap: 0.6 }],
    ],
    gig: concert(PARTY, 1),
    setup() {
      voiced(bandleader('humdrum', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 1.2) * 0.12, calling: true, phase: beatOf(t, PARTY) })), 'humdrum', 0.6);
      for (const [key, [x, z, yaw]] of Object.entries(AROUND)) {
        voiced(bandleader(key, (t) => ({ x, y: 1 + Math.abs(Math.sin(beatOf(t, PARTY) * Math.PI)) * 0.2, z, yaw: yaw + Math.sin(t * 2 + x) * 0.15, scale: 0.58, calling: true, phase: beatOf(t, PARTY) })), key, 0.7);
      }
      for (const [i, f] of front.entries()) hero(i, () => ({ x: f.x, y: 1, z: f.z, yaw: 0, emote: i === 1 ? 'cheer' : 'dance', anim: ANIM.idle }));
    },
    fx(t) {
      if (t < 0.1) renderer.effects.confetti(16, 6, 17, 160, 1.6);
      if (Math.random() < 0.08) renderer.effects.firework(16 - 22 + Math.random() * 44, 16 + Math.random() * 10, -6 + Math.random() * 14);
      once(party, `cheer${Math.floor(t / 2.4)}`, t, Math.floor(t / 2.4) * 2.4, () => renderer.gig?.cheer(true));
    },
    camera: keys([
      { t: 0, pos: [16, 4, 30], look: [16, 4.2, 13], fov: 52 },
      { t: 10, pos: [16 + 3.5, 6.5, 26.5], look: [16, 5, 11], fov: 54 },
    ]),
  });

  // 5. The credits, round the stage of Bongo Beach.
  const credits = r.add({
    name: 'credits',
    dur: 14,
    world: beach,
    cut: 'fade',
    gig: concert(80, 0.5),
    setup() {
      bandleader('bongo', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 0.8) * 0.15, calling: true, phase: beatOf(t, 80) }));
    },
    fx() {
      if (Math.random() < 0.12) renderer.effects.notes(16 + (Math.random() - 0.5) * 16, 3 + Math.random() * 2, 12 + Math.random() * 4);
    },
    camera: orbit([16, 3, 12], 27, 9, -0.75, 0.55, 14, 50),
  });
  const leads = MELODY_CHAPTERS.map((ch) => {
    const lead = ch.songs.at(-1);
    return `${lead.icon} ${lead.name}`;
  });
  r.over(roll(credits.start + 0.3, 13.5, ['#Melody Isle', 'Episode 9', '', '#Starring', 'You and your friends', '', '#and', ...leads, '', '#The five Golden Notes', ...MELODY_CHAPTERS.map((ch) => `${ch.icon} ${ch.name}`), '', '#Music', 'The bands of Melody Isle', '', '#Voices', 'Kokoro', '', '#Made in Kids World', 'Thank you for playing!']));

  // 6. Lord Humdrum, playing every day now — and never on his own.
  const finale = r.add({
    name: 'finale',
    dur: 8,
    world: hall,
    cut: 'fade',
    out: 'fade',
    speak: 0.5,
    lines: [['teller', 'And Lord Humdrum? He plays every single day now — and never on his own.']],
    hold: 2.8,
    marks: (s) => ({ title: s.said[0].end + 0.3 }),
    gig: concert(112, 0.7),
    setup() {
      matteHall();
      bandleader('humdrum', (t) => ({ x: R.x, y: R.y, z: R.z, yaw: Math.sin(t * 1.2) * 0.1, calling: true, phase: beatOf(t, 112) }));
      bandleader('hoot', (t) => ({ x: 12.3, y: 1, z: 13.2, yaw: 0.5, scale: 0.6, calling: true, phase: beatOf(t, 112) }));
      bandleader('bongo', (t) => ({ x: 19.7, y: 1, z: 13.2, yaw: -0.5, scale: 0.6, calling: true, phase: beatOf(t, 112) }));
      for (const [i, f] of front.entries()) hero(i, () => ({ x: f.x, y: 1, z: f.z, yaw: Math.PI, emote: 'dance', anim: ANIM.idle }));
    },
    camera: keys([
      // (Hoot and Bongo playing along at his feet…)
      { t: 0, pos: [R.x + 1.2, R.y - 0.2, R.z + 13], look: [R.x, R.y + 2.2, R.z], fov: 58 },
      // (…then up and back: he ends up below the title card.)
      { t: 8, pos: [R.x + 1, R.y + 5, R.z + 20], look: [R.x, R.y + 4.5, R.z], fov: 56 },
    ]),
  });
  const title = finale.start + finale.marks(finale).title;
  r.over(titleCard(title, finale.start + finale.dur - title - 0.2, 'A new journey begins!', 'Come back to Adventure Isle!', { size: 70 }));
  return r.done({ poster: party.start + 5 });
}

export const films = { intro, ending, intro2, ending2, intro3, ending3, intro4, ending4, intro5, ending5, intro6, ending6, intro7, ending7, intro8, ending8, intro9, ending9 };
