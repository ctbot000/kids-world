// Sola, the Dawn Dragon: the soul of the eighth soul weapon (Dawnbringer, the
// Lost Kingdom's: shared/souls.js), fought as the others are (soul-foes.js) on
// her mountain top (worlds/souls.js). Added after every other kind of fright
// (dream.js imports this last, after mimic.js), so that those keep their
// numbers on the wire.
//
// Round her mountain top she flies, flinging sparks of dawn that can be bopped
// right back — and down she comes — diving through the air, rolling rings of
// sunrise out over the ground, sweeping a beam of dawn light round, calling
// sparks to her help, and at the last bringing the whole sunrise up out of
// the ground round you.
import { soulOf } from '../souls.js';
import { NOD_BOSSES, rageOf } from './bosses.js';
import { addFrights } from './foes.js';
import { big, from, helpers, only, ringAt, SOUL_FOES, under, wisp } from './soul-foes.js';

const SPARKS = { k: 'shot', near: 1, far: 60, speed: 9.8, len: 30, r: 0.46, b: 0.9, rest: 250, every: 800, back: true, look: 'star' };
const DIVE = { k: 'lunge', near: 1, far: 17, len: 12.5, speed: 14.5, w: 0.95, b: 1.2, rest: 500, every: 700, flash: true, swoop: true };
const sunrise = (sim, f, p) => {
  const c = under(sim, f, p);
  return [c, ...ringAt(f, c, 6, 4, sim.rng.range(0, 6))];
};
const sola = [
  { ...SPARKS, windup: 780, n: 3, fan: 0.38, seek: 0.4 },
  { ...DIVE, windup: 820, open: 'spent', when: only(0) },
  { k: 'wave', near: 0, far: 60, windup: 850, n: 2, gap: 900, speed: 9, reach: 26, w: 1.1, b: 1, rest: 300, every: 700 },
  { k: 'beam', near: 0, far: 60, windup: 950, len: 14, sweep: 5.4, ms: 2500, w: 0.36, lead: 0.18, b: 1, rest: 300, every: 700, when: from(1) },
  { ...DIVE, windup: 680, rest: 150, every: 250, when: from(1) },
  { ...DIVE, windup: 620, open: 'spent', when: from(1) },
  { ...SPARKS, windup: 800, n: 5, fan: 0.34, seek: 0.5, when: from(1) },
  { k: 'call', near: 0, far: 60, windup: 700, kind: 'wispkingdom', n: 2, rest: 300, every: 700, when: (f, sim) => rageOf(f) >= 1 && helpers(f, sim) < 2 },
  // The whole sunrise: bursts of dawn-fire up out of the ground in a ring
  // round you, and then right under you.
  {
    k: 'spots', near: 0, far: 60, windup: 950, r: 1.6, b: 1.1, rest: 300, every: 700, when: from(2),
    where: sunrise,
    also: [{ after: 900, mv: { k: 'spots', windup: 900, r: 2.2, b: 1.1, where: (sim, f, p) => [under(sim, f, p)] } }],
  },
];

const DAWN = {
  soulkingdom: { ...big, hearts: 9, radius: 1.15, height: 2.6, speed: 5.4, style: 'fly', alt: 2.9, range: [6, 10], moves: sola, told: 'Sola’s sparks of dawn can be bopped right back at her: then down she comes! Roll clear as she dives, and after her second dive she is out of puff. Jump her rings of sunrise, and keep out of her beam!' },
  wispkingdom: wisp('A spark of dawn', '✨'),
};
const w = soulOf('kingdom');
Object.assign(DAWN.soulkingdom, { name: w.soul.name, icon: w.icon });
Object.assign(SOUL_FOES, DAWN);
addFrights(DAWN);

Object.assign(NOD_BOSSES, {
  soulkingdom: { name: 'Sola', icon: '🐉', moves: ['Dawn sparks', 'Dive', 'Sunrise'] },
});
