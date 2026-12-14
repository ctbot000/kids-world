// Lyra, the Lyrebird: the soul of the ninth soul weapon (Encore, Melody Isle's:
// shared/souls.js), fought as the others are (soul-foes.js) on her stage in the
// stars (worlds/souls.js). Added after every other kind of fright (dream.js
// imports this last, after soul-foes-dawn.js), so that those keep their numbers
// on the wire.
//
// A lyrebird can sing any sound there is, and Lyra sings back the other souls'
// moves: Astra's lunge, Carillon's peal, Rowan's charge (BONK, into one of her
// loudspeakers), Nocturne's crescents and Scrawl's paint, between notes of her
// own that can be bopped right back — and at the last the grand finale, every
// sound there is at once.
import { soulOf } from '../souls.js';
import { NOD_BOSSES, rageOf } from './bosses.js';
import { addFrights } from './foes.js';
import { big, from, helpers, only, ringAt, SOUL_FOES, under, wisp } from './soul-foes.js';

const NOTES = { k: 'shot', near: 1, far: 60, speed: 9.4, len: 30, r: 0.48, b: 0.9, rest: 250, every: 800, back: true, look: 'note' };
const LUNGE = { k: 'lunge', near: 0, far: 9, len: 7.5, speed: 15, w: 0.85, b: 1.2, rest: 150, every: 260, flash: true };
const PEAL = { k: 'wave', near: 0, far: 60, gap: 900, speed: 8.8, reach: 26, w: 1.1, b: 1, rest: 400, every: 900, open: 'spent' };
const CHARGE = { k: 'charge', near: 4, far: 60, len: 34, speed: 15, w: 1.2, b: 1.5, rest: 700, every: 800 };
const finale = (sim, f, p) => {
  const c = under(sim, f, p);
  return [c, ...ringAt(f, c, 7, 4, sim.rng.range(0, 6))];
};
const lyra = [
  // Her own song: a fan of notes.
  { ...NOTES, windup: 780, n: 3, fan: 0.36, seek: 0.4 },
  { ...LUNGE, windup: 720 },
  { ...PEAL, windup: 950, n: 3, when: only(0) },
  { ...CHARGE, windup: 950 },
  { k: 'shot', near: 1, far: 60, windup: 800, n: 1, seek: 1.5, speed: 9, len: 30, r: 0.48, b: 0.9, rest: 250, every: 800, back: true, look: 'moon', when: from(1) },
  // (Quicker, crosser, and no flash to give her away.)
  { ...LUNGE, windup: 600, flash: false, when: from(1) },
  { ...CHARGE, windup: 780, len: 40, speed: 17, when: from(1) },
  { ...PEAL, windup: 900, n: 4, gap: 860, when: from(1) },
  { k: 'lob', near: 1, far: 60, windup: 760, n: 4, spread: 4, ms: 1000, high: 7, r: 1.6, b: 0.9, rest: 250, every: 700, each: true, look: 'paint', when: from(1) },
  { k: 'call', near: 0, far: 60, windup: 700, kind: 'wispmelody', n: 2, rest: 300, every: 700, when: (f, sim) => rageOf(f) >= 1 && helpers(f, sim) < 2 },
  // The grand finale: bursts of every sound there is up out of the ground in a
  // ring round you, then right under you, and a fan of stars after.
  {
    k: 'spots', near: 0, far: 60, windup: 950, r: 1.6, b: 1.1, rest: 300, every: 700, when: from(2),
    where: finale,
    also: [
      { after: 900, mv: { k: 'spots', windup: 900, r: 2.2, b: 1.1, where: (sim, f, p) => [under(sim, f, p)] } },
      { after: 1900, mv: { k: 'shot', windup: 700, n: 5, fan: 0.3, speed: 10, len: 30, r: 0.46, b: 0.9, back: true, look: 'star' } },
    ],
  },
  { ...NOTES, windup: 760, n: 5, fan: 0.3, seek: 0.5, when: from(2) },
];

const SONG = {
  soulmelody: { ...big, hearts: 9, radius: 1.05, height: 2.6, speed: 5.4, style: 'circle', range: [4.5, 8], bonk: true, moves: lyra, told: 'Lyra sings back every other soul’s moves! Bop her notes right back at her, bop as she flashes in, jump every ring of her song till she is sung right out — and roll aside as she charges: BONK, into a loudspeaker!' },
  wispmelody: wisp('A little note', '🎵'),
};
const w = soulOf('melody');
Object.assign(SONG.soulmelody, { name: w.soul.name, icon: w.icon });
Object.assign(SOUL_FOES, SONG);
addFrights(SONG);

Object.assign(NOD_BOSSES, {
  soulmelody: { name: 'Lyra', icon: '🎶', moves: ['Copycat', 'Song of notes', 'Grand finale'] },
});
