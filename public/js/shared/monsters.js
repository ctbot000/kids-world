// Monsters: an island rule the owner can turn on (off unless they do).
// Grumpy little jelly blobs hop out of the bushes, more of them at night,
// and come after whoever is near. One that bumps into you knocks you back
// and takes some of your HP; with none left you pop back home with all of
// it again. Jump on one and it goes pop. Bopping one (the 👊 button, or X)
// works too, but only right up close, as far as your arm (or the toy weapon
// in it) reaches, and it takes a few bops: each one knocks it back a little,
// and it comes straight back at you, crosser and quicker than before.
//
// Most of them pounce, too (POUNCE): one that has come nearly near enough
// stops a little further off than an arm reaches, crouches, a red strip on
// the ground showing the way it will spring, then springs along it quicker
// than you can run. Step out of the strip (or jump over it) and it lands
// sitting dizzy a moment, when every bop counts twice and knocks it nowhere.
// Stand still, and it gets you.
//
// Tougher ones come out among them too, more of them at night: a Big
// Bruiser, twice the size, that bumps twice as much HP off you and takes six bops
// (a landing on it takes three, and you can land on it again and again),
// and a Spiky, quick and prickly, that no one can jump on (landing on it
// counts as a bump) and that takes four bops.
//
// And a giant mosquito, the one that used to drone about the meadows as a
// friend: it never touches the ground now, but hangs in the air well up out
// of reach, whining, and darts down at whoever it sees quicker than you
// walk (never as quick as you run) to bump some HP off them. Nobody can
// jump on one — it is up in the air — so swat it instead: two bops and it
// goes pop. Being a flyer, it crosses the water, where the others cannot
// follow, but it keeps out of the safe places like any of them.
//
// And a Sky Bat, a fuzzy purple bat that flies higher still (BAT), far out
// of reach of any arm, weapon or jump: it circles round whoever it is after,
// and every few seconds stops still in the air over them to drop a squishy
// berry, a red ring on the ground showing where it will splat (step out of
// it). Nothing bops it up there: shoot it down with a weapon you aim
// yourself (shop.js aim: the Pebble Slingshot or the Star Cannon), leading
// it as it circles — or catch it hanging still as it drops one. Being a
// flyer, it crosses the water, but keeps out of the safe places.
//
// And three more flyers out of reach up there, each to be aimed at its own
// way (SKY_KINDS): a Balloon Blob, a grumpy blob hanging from a bunch of
// balloons, drifting along slowly a little way off and lobbing water
// balloons (BALLOON) — every shot pops a balloon, and with the last gone
// down it comes, a blob to bop or jump on; a Sky Jelly, a glowing jellyfish
// of the sky, floating over whoever it is after and sinking down slowly to
// zap the ground under it (JELLY), so shoot it from a little way off as it
// sinks; and a Saucer Blob, a blob in a little flying saucer, zipping from
// spot to spot round you quicker than anybody runs and stopping still a
// moment at each, every few zips right over you to beam the ground under it
// (SAUCER), so catch it while it is still.
//
// And where everything is drawn as the real thing (the Wild Isle and the
// Lost Kingdom on Adventure Isle), three real flyers go about it the same
// ways: a Raven circling like a Sky Bat and dropping pine cones (RAVEN), a
// Falcon zipping from spot to spot like a Saucer Blob, hanging dead still
// in the wind, and every few stops right over you, diving down onto the
// ground under it (FALCON), and a Will-o'-the-Wisp, a ghostly light of the
// marshes, drifting over you like a Sky Jelly and sinking to flare up the
// ground under it (WISP).
//
// And a giant spider, low and wide on eight legs, mostly out at night: it
// scuttles as quick as a mosquito darts, quicker than you walk (never as
// quick as you run), so run away from one rather than walk. Unlike a Spiky
// or a mosquito you can jump on it: two of its four hearts come off with
// each landing, so two jumps see it off — or four bops. It keeps to the
// ground, out of the water and the safe places like the others.
//
// And on the higher stages of Adventure Isle, two tougher
// still keep the camps (adventure.js): a Grumble Knight, a blob in a steel
// helmet with a shield, that bumps twice as much HP off you, takes eight
// bops and only gives up two hearts to a landing on its helmet, and when
// cross comes after you nearly as quick as you run; and a Stone Golem, a
// great lump of mossy rock nearly twice your height, slow, that bumps three
// times as much HP off you and takes twelve bops (a landing, two).
//
// And a Mummy, on a desert island only: a little monster wrapped head to
// foot in bandages, shuffling after you slower than you walk (cross, though,
// once bopped, like any of them). A jump landing on one and three bops each
// see it off, and every bop knocks a bandage loose that unravels off it as
// it hops back — then it winds itself up again. It keeps to the ground, out
// of the water and the safe places like the others.
//
// And a Lava Ghost, on a volcano island only: a floating wisp of molten
// rock that drifts slowly after you over the ground and the lava lakes alike
// (never over water, nor into a tent or the safe place round the start, like
// any of them) and every few seconds breathes a short jet of fire from its
// mouth (GHOST_FIRE), the dragon's breath drawn smaller, burning whoever is
// in it. Nobody lands on one — it is up in the air — so bop it three times
// and it goes pop.
//
// And the Queen Mosquito, the giant one's mother and much bigger, with a
// little crown: she guards the deepest camp of a stage of Adventure Isle. Like her
// little cousins she darts down out of the air to bump HP off you — twice as
// much — and nobody can jump on her, and she takes a lot of bops to pop. Her
// own trick: with nobody within a few steps of her for a few seconds, she gets
// a heart back every two seconds, so friends have to keep at her together.
//
// And on Adventure Isle, the monsters of the corners of the isle its story
// goes through (isle-story.js), among the camps' guards there: a Snappy
// Crab on Shipwreck Shore, low and wide, that scuttles sideways quicker than
// a blob hops (one jump on its shell pops it); a Puffshroom in the
// Whispering Woods, a slow grumpy mushroom that now and then swells and
// puffs a cloud of spores all round it (step back out of the cloud — or
// bounce on its cap, twice); a Little Yeti on Frostpeak Pass, a fluffy
// snow monster that stomps the ground as King Grumble does, nearer (jump,
// and it misses you); and a Gummy Bear in Candy Canyon that splits into
// two Gummy Cubs when it pops (room.js popMonster), each popped by a jump.
//
// And the beasts (beasts.js), mightier species still, each with moves of its
// own as a boss has them: Rattlebones, Stingtail, the Shadow Wolf, the
// Thunderhawk, the Mimic, the Grumble Oak, the Grumble Wizard, the Swamp Hydra,
// the Cyclops and Rumble Rex. Now and then one comes out among the others,
// oftener at night, and on Adventure Isle each chapter's camps have them as
// champions. (And the Golden and Wooden Mimics, only ever out of a fake
// treasure chest on Adventure Isle: treasure.js.)
//
// On a tower defense island (defense.js) they march along the road from
// their gate to the Star Stone instead, bumping nobody on the way.
//
// On Adventure Isle (adventure.js) monsters also keep to their camps,
// whether the rule is on or not: guards that chase whoever comes into their
// camp and go back to it after, and in its lair each chapter's boss, big and
// slow, with moves of its own (bosses.js).
//
// Nobody gets hurt: HP comes back by itself, the start of the island
// (and every camp freed) and every tent are safe places no monster goes
// into, and they cannot swim, reach someone in a vehicle (an animal's
// rider they can: room.js stepMonsters) or catch anyone who runs.
//
// The host moves them (Room.tick); everyone sees them a few times a second,
// as they see the animals. They are never saved: turning monsters off, or
// opening the island again, starts it without any.
import { BEASTS, beastsOfTier, isBeast, SCATTER, weakTo } from './beasts.js';
import * as B from './blocks.js';
import { BOSSES, isBoss, KING_BODY, planOf, STOMP } from './bosses.js';
import { bodyOverlapsSolid, makeBody, MOVE as BODY_MOVE, pushOut, shove, stepBody } from './physics.js';
import { MAX_LEVEL } from './levels.js';
import { Rng } from './rng.js';
import { underTent } from './tents.js';
import { lifelike } from './world.js';

// Your HP (hit points): BASE_HP at level 1 and HP_PER_LEVEL more with each
// level up (levels.js), so the higher your level the more bumps you can take.
// A bump takes BUMP_HP (twice that from a Big Bruiser), so five of them send
// someone at level 1 home.
export const BASE_HP = 100;
export const HP_PER_LEVEL = 5;
export const BUMP_HP = 20;
export const maxHp = (level) => BASE_HP + HP_PER_LEVEL * (Math.max(1, Math.min(MAX_LEVEL, Number.isInteger(level) ? level : 1)) - 1);
// HP_BACK of it back this long after the last bump, and every this long after that.
export const HP_BACK_MS = 6000;
export const HP_BACK = 20;
// After a bump, a moment when nothing can bump you again.
export const SAFE_MS = 1600;
// Standing in lava takes this many bumps' worth of HP off (twice a monster
// bump's 20: much more than any of them), again and again while you stay in
// it, each hit as far apart apart as a bump — get out of the lava!
// (shared/room.js does the taking.)
export const LAVA_BUMPS = 2;
// How far round the island's start a monster never goes.
export const SAFE_RADIUS = 9;
// How many there are for each player on the island, by day and at night,
// and never more than this many on the whole island (not counting those
// that keep to a camp).
const PER_PLAYER = { day: 2, night: 4 };
export const MAX_MONSTERS = 16;
const SPAWN_MS = 3500;
// Where one comes out, round a player: further than this...
const SPAWN_NEAR = 14;
// ...and nearer than this.
const SPAWN_FAR = 30;
// How near someone has to be for one to come after them, and how far they
// get away before it gives up.
const NOTICE = 11;
const GIVE_UP = 18;
// A camp's monsters come after anyone this far beyond its fence, and give
// up on whoever gets this far beyond it.
const WATCH = 4;
const LEASH = 9;
// Off by itself this far from everyone for this long, it goes away.
const LONELY = 44;
const LONELY_MS = 15000;
// Hopping about: slower than you walk (4.6), much slower than you run (7);
// a hop gets it up a step a block high, never two.
const MOVE = { walk: 1.6, run: 3.4, jump: 8 };
// Its size: as wide as it is round, and up to a player's middle.
export const MONSTER_BODY = { radius: 0.42, height: 0.8 };
// A Big Bruiser: about as tall as a player, and wide.
export const BIG_BODY = { radius: 0.7, height: 1.3 };
// A Spiky: a blob's size, with its spikes.
export const SPIKY_BODY = { radius: 0.45, height: 0.85 };
// A giant mosquito: about a Big Bruiser's height, rounder, and it never
// touches the ground.
export const MOSQUITO_BODY = { radius: 0.5, height: 1.15 };
// A giant spider: wider than a Big Bruiser is round but only up to your
// middle, skittering about on its eight legs.
export const SPIDER_BODY = { radius: 0.55, height: 0.95 };
// Mr. Mole: a little wider than a blob, and only as far out of the ground
// as he is tall when he pops up.
export const MOLE_BODY = { radius: 0.5, height: 1.0 };
// A Queen Mosquito: bigger than the giant one, crown and all.
export const QUEEN_BODY = { radius: 0.8, height: 1.8 };
// A Grumble Knight: a blob a little bigger than most, its helmet on top.
export const KNIGHT_BODY = { radius: 0.52, height: 1.05 };
// A Stone Golem: taller than a player and wider than a Big Bruiser.
export const GOLEM_BODY = { radius: 0.85, height: 1.75 };
// A Mummy: about a blob's size, wrapped head to foot in bandages.
export const MUMMY_BODY = { radius: 0.45, height: 1.0 };
const FOX_BODY = { radius: 0.34, height: 0.72 };
// A Lava Ghost: a blob's width but taller, hanging in the air a little way.
export const GHOST_BODY = { radius: 0.45, height: 0.95 };
// A Snappy Crab: wider than a blob and lower.
export const SNAPPER_BODY = { radius: 0.5, height: 0.6 };
// A Puffshroom: a blob's width, a little taller, its cap on top.
export const SHROOM_BODY = { radius: 0.5, height: 1.0 };
// A Little Yeti: about as tall as you, and broad.
export const YETI_BODY = { radius: 0.62, height: 1.35 };
// A Gummy Bear: up to your middle and more; a Gummy Cub, half that.
export const GUMMY_BODY = { radius: 0.48, height: 0.95 };
export const CUB_BODY = { radius: 0.3, height: 0.55 };
// A Storm Nest (Toon Isle's, isle-battles.js): a grumpy little thundercloud
// sitting on the ground, about your height and wide.
export const NEST_BODY = { radius: 0.95, height: 1.5 };
// A Sky Bat's: as wide as its wings, and short.
export const BAT_BODY = { radius: 0.6, height: 0.7 };
// A Balloon Blob's, up in the air: a blob and the bunch of balloons it hangs
// from, high over it (shoot the balloons, or the blob); down on the ground,
// only a blob's (MONSTER_BODY: see hit).
export const BALLOON_BODY = { radius: 0.6, height: 2.3 };
// A Sky Jelly's: its round bell and the frills under it (the long tentacles
// trailing below are too thin to hit).
export const JELLY_BODY = { radius: 0.7, height: 1.0 };
// A Saucer Blob's: a wide, flat saucer with its glass dome on top.
export const SAUCER_BODY = { radius: 0.85, height: 0.8 };
// The real flyers': a Raven's and a Falcon's as wide as their wings, and
// a Will-o'-the-Wisp's its ball of light and the flames over it.
export const RAVEN_BODY = { radius: 0.65, height: 0.6 };
export const FALCON_BODY = { radius: 0.6, height: 0.6 };
export const WISP_BODY = { radius: 0.6, height: 1.1 };
// King Grumble and the other bosses (bosses.js): big, slow and with bigger
// hops, getting about the quicker the crosser they get (rage: 0, 1 at two
// thirds of their hearts, 2 at a third), never as quick as you run.
export { KING_BODY, STOMP };
export const bossPace = (m) => ({ walk: 1.8, run: m.plan.run[m.rage ?? 0] ?? m.plan.run[m.plan.run.length - 1], jump: 9 });
// How one gets about just now: a boss as crossness has it, the others quicker
// for a while after a bop.
// (A Balloon Blob down on the ground hops about as a blob does.)
const paceOf = (m, now) => (m.plan?.run ? bossPace(m) : now < m.cross ? kindOf(m.grounded ? 'blob' : m.kind).cross : kindOf(m.grounded ? 'blob' : m.kind).move);
// Marching along a tower defense island's road: a little quicker than they
// hop about, and King Grumble slower.
const MARCH = { walk: 2.5, run: 2.5, jump: 8 };
const KING_MARCH = { walk: 1.4, run: 1.4, jump: 9 };
// A Little Yeti stomps the way King Grumble does (bosses.js STOMP), nearer
// and not as high; down from one, it sits dazed a moment too, bumping nobody.
export const YETI_STOMP = { every: 6000, windup: 850, reach: 3.5, jump: 8 };
// Who stomps, and how (a boss as its moves say: bosses.js).
export const stompOf = (kind) => (kind === 'king' ? STOMP : kind === 'yeti' ? YETI_STOMP : null);
// What a boss shows as it winds up for each of its moves (MONSTER_STATES).
const WINDUP_STATE = { stomp: 'stomp', leap: 'leap', charge: 'rear', hurl: 'hurl', puff: 'puff', breath: 'breathe', call: 'howl', blink: 'blink' };
// How far off whoever a boss is after can be for each move to be started at
// them, from what the move reaches.
const moveRange = (mv) => (mv.move === 'stomp' ? mv.reach + 2 : mv.move === 'puff' ? mv.reach + 0.5 : mv.move === 'breath' ? mv.reach + 1.5 : mv.far);
// A boss charging at someone stuck against a wall this long: bonk, and it
// sits dazed.
const BONK_SECS = 0.12;
export const DAZE_MS = 2200;
export const DAZED_HIT = 3;
// Bumping: how close (between middles, side to side) and how long it stops
// to giggle after.
const BUMP_PAD = 0.38;
const GIGGLE_MS = 1400;
// Bopping one: a swing sweeps round in front of you (game.js), as far as your arm
// reaches (ARM_REACH, from your side to its side, and about level with you),
// further with a toy weapon in it (see shop.js). The host lets a little more
// through (BOP_SLACK), as a monster on the move is a little further on there
// than on your screen.
export const ARM_REACH = 1.2;
export const BOP_SLACK = 1.2;
// A King Punch (a bare fist held to charge, game.js) reaches further and
// round a wider arc than an ordinary swing, and knocks them back harder.
export const KING_REACH = 3.2;
export const KING_SWEEP = -0.6;
export const KING_PUSH = 13;
// How far a body b (a monster's) is from the side of someone standing at p,
// if it is about level with them and no further than reach, else null.
export function bopGap(p, b, reach) {
  if (b.y > p.y + 2.1 || b.y + b.height < p.y - 0.6) return null;
  const gap = Math.max(0, Math.hypot(b.x - p.x, b.z - p.z) - b.radius - 0.3);
  return gap <= reach ? gap : null;
}
// A blob's hearts: one comes off with each bop (each friend can bop it once
// in HIT_MS), and with none left it goes pop. Left alone this long, it has
// them all again.
export const BLOB_HEARTS = 3;
export const HIT_MS = 400;
export const HEAL_MS = 5000;
// The Queen Mosquito's healing (see step): a heart back this long apart, but
// only once nobody has been within QUEEN_NEAR steps of her for this long.
export const QUEEN_HEAL_MS = 2000;
export const QUEEN_NEAR = 12;
export const QUEEN_LONELY_MS = 3000;
// A bop knocks it back this fast, and up a little; then for a while it comes
// after whoever tapped it this fast: quicker than you walk, slower than you run.
export const HIT_PUSH = 7;
const CROSS_MS = 5000;
const CROSS_RUN = 6.5;
const CROSS_MOVE = { ...MOVE, run: CROSS_RUN };
// A pounce (see step): once one after you is this near (side to side, from
// its side to yours: a little further than an arm reaches, and no nearer than
// near), it stops and crouches for windup ms, the way it will spring shown on
// the ground, then springs that way (the way you were as it crouched, not
// wherever you have gone since) as far as far at speed — quicker than you
// run (7), for a moment. Missing you, it sits dizzy for tired ms, when a bop
// takes TIRED_HIT times the hearts and knocks it nowhere; the next pounce
// comes from every[0] to every[1] ms after that. The first comes soon after
// it starts coming after someone (POUNCE_FIRST), and a bop puts the next off
// a little (POUNCE_REARM). Each kind that pounces has one in KINDS.
export const POUNCE = { gap: 1.9, near: 0.5, windup: 650, speed: 10, far: 3.6, tired: 1300, every: [1500, 2500] };
export const TIRED_HIT = 2;
const POUNCE_FIRST = 400;
const POUNCE_REARM = 300;
// A pounce held up this long (into a wall, say) is over.
const POUNCE_STUCK_SECS = 0.12;
// Its pounce due, one this much further off than it crouches from creeps in
// the rest of the way at its walk, on little hops this high (a hop that
// size), so it is on the ground there to crouch, not sailing over in a hop.
const STALK = 2.4;
const STALK_HOP = 4.5;
// A pounce is for close quarters: whoever is getting away from it quicker
// than this (blocks a second, along the way from it to them) is chased as
// ever, not crept up on or pounced at, so it catches whom it always caught.
const FLEE = 2;
// Mr. Mole's burrowing: how fast his mound of dirt glides along under the
// ground (quicker than you walk, never as quick as you run), how near you he
// comes up out of it, how long he stays up for a bop or a jump, and how long
// the dip back down takes before he is under again.
export const MOLE_DIG = { run: 5.4, pop: 3.0, up: 2600, down: 800 };
// The roaming kinds, and how tough each is: its hearts, how many it bumps
// off you, how many a landing on it takes (Infinity: it pops at once; 0:
// nobody lands on it, it bumps them), and how it gets about, usually and
// cross. A Big Bruiser is slow, but cross as quick as you walk; a Spiky is
// quicker than a blob, though never as quick as you run.
export const KINDS = {
  blob: { hearts: BLOB_HEARTS, bump: 1, land: Infinity, move: MOVE, cross: CROSS_MOVE, pounce: POUNCE },
  big: { hearts: 6, bump: 2, land: 3, move: { walk: 1.4, run: 3.6, jump: 9 }, cross: { walk: 1.4, run: 4.6, jump: 9 }, pounce: { ...POUNCE, windup: 800, speed: 9, far: 3.8, tired: 1600 } },
  spiky: { hearts: 4, bump: 1, land: 0, move: { walk: 2, run: 4.2, jump: 8 }, cross: { ...MOVE, run: CROSS_RUN }, pounce: { ...POUNCE, windup: 550, speed: 11, far: 4, tired: 1100 } },
  // A mosquito darts at you, so its run is how fast it flies; cross (after
  // a bop) as quick as the others get, still never as quick as you run.
  mosquito: { hearts: 2, bump: 1, land: 0, move: { walk: 2.2, run: 5.2 }, cross: { walk: 2.2, run: 6.5 } },
  // A giant spider scuttles: as quick as a mosquito, so quicker than you
  // walk (never as quick as you run); cross as quick as the others get. A
  // landing on its back takes two of its four hearts.
  spider: { hearts: 4, bump: 1, land: 2, move: { walk: 2.4, run: 5.2, jump: 8 }, cross: { walk: 2.4, run: 6.5, jump: 8 }, pounce: { ...POUNCE, windup: 500, speed: 12, far: 4.4, tired: 1000 } },
  // A Grumble Knight marches about steadily, and cross is nearly as quick
  // as you run (6.6 against 7). Its helmet takes the worst of a landing.
  knight: { hearts: 8, bump: 2, land: 2, move: { walk: 1.8, run: 4.6, jump: 8 }, cross: { walk: 1.8, run: 6.6, jump: 8 }, pounce: { ...POUNCE, windup: 650, speed: 11, far: 4, tired: 1400 } },
  // A Stone Golem lumbers, slower than a Big Bruiser, but bumps the hardest.
  golem: { hearts: 12, bump: 3, land: 2, move: { walk: 1.2, run: 3.2, jump: 9 }, cross: { walk: 1.2, run: 4.4, jump: 9 }, pounce: { ...POUNCE, windup: 950, speed: 8.5, far: 3.8, tired: 1900 } },
  // A Lava Ghost drifts after you, slow as a Big Bruiser and never as quick
  // as you walk, and its fire does the hurting (GHOST_FIRE): it bumps nobody.
  ghost: { hearts: 3, bump: 0, land: 0, move: { walk: 1.1, run: 2.4 }, cross: { walk: 1.1, run: 3.4 } },
  // Mr. Mole burrows: the run is how fast his mound of dirt glides along
  // under the ground, quicker than you walk and never as quick as you run.
  // Above ground he is only up a moment, and one bop or landing counts the
  // same (see MOLE_DIG and step).
  mole: { hearts: 3, bump: 1, land: Infinity, move: { walk: 2, run: MOLE_DIG.run, jump: 8 }, cross: { walk: 2, run: 6.5, jump: 8 } },
  // The Queen Mosquito: many hearts, a bump twice a giant mosquito's, and
  // nobody lands on her — she is up in the air, like her little cousins.
  queen: { hearts: 14, bump: 2, land: 0, move: { walk: 2, run: 5 }, cross: { walk: 2, run: 6.4 } },
  // A Snappy Crab scuttles quicker than a blob hops (never as quick as you
  // run), and pops at one landing on its shell.
  snapper: { hearts: 2, bump: 1, land: Infinity, move: { walk: 2.4, run: 5, jump: 7 }, cross: { walk: 2.4, run: 6.4, jump: 7 }, pounce: { ...POUNCE, windup: 500, speed: 11, far: 3.8, tired: 1000 } },
  // A Puffshroom shuffles slowly, its spores doing most of the hurting
  // (SPORES); its cap is bouncy, two landings.
  shroom: { hearts: 4, bump: 1, land: 2, move: { walk: 1, run: 2.6, jump: 7 }, cross: { walk: 1, run: 3.6, jump: 7 } },
  // A Mummy shambles after you, slower than you walk, and pops at one
  // landing on it or three bops (a bandage unravels off it with each).
  mummy: { hearts: 3, bump: 1, land: Infinity, move: { walk: 1.2, run: 3.2, jump: 8 }, cross: { walk: 1.2, run: 4.4, jump: 8 }, pounce: { ...POUNCE, windup: 800, speed: 8.5, far: 3.4, tired: 1600 } },
  // A Little Yeti lumbers, and stomps (YETI_STOMP); three landings.
  yeti: { hearts: 6, bump: 2, land: 2, move: { walk: 1.5, run: 3.6, jump: 9 }, cross: { walk: 1.5, run: 5, jump: 9 } },
  // A Gummy Bear: two landings, and it splits in two (room.js).
  gummy: { hearts: 4, bump: 1, land: 2, move: { walk: 1.8, run: 4, jump: 9 }, cross: { walk: 1.8, run: 5.6, jump: 9 }, pounce: POUNCE },
  // A Storm Nest never moves at all (still), bumps nobody and nobody lands
  // on it: it just sits there hatching the Storm Gang (isle-battles.js)
  // until it is bopped till it bursts.
  nest: { hearts: 12, bump: 0, land: 0, still: true, move: { walk: 0, run: 0, jump: 0 }, cross: { walk: 0, run: 0, jump: 0 } },
  // A Gummy Cub: quick, one heart, one landing.
  cub: { hearts: 1, bump: 1, land: Infinity, move: { walk: 2.4, run: 4.8, jump: 8 }, cross: { walk: 2.4, run: 6.2, jump: 8 }, pounce: { ...POUNCE, windup: 500, far: 3.2, tired: 1000 } },
  // A Sky Bat flies high (BAT), round whoever it is after, quicker than you
  // walk; it bumps nobody (up there it cannot), and nobody lands on it: its
  // berries do the hurting. Three hearts: two pebbles, or one star.
  skybat: { hearts: 3, bump: 0, land: 0, flies: true, notice: 16, hover: { high: 5.5, low: 5.5, up: 3 }, move: { walk: 2.4, run: 3.6 }, cross: { walk: 2.4, run: 4.4 } },
  // A Balloon Blob drifts along up high (BALLOON), slower than a blob hops,
  // keeping its distance, and its water balloons do the hurting. Three
  // balloons of two hearts each: shoot them all and down it comes, a blob
  // with two hearts left, which bumps, and pops landed on, as any blob does.
  balloon: { hearts: 8, bump: 1, land: Infinity, flies: true, notice: 18, hover: { high: 6, low: 6, up: 2 }, move: { walk: 1.4, run: 2.2, jump: 8 }, cross: { walk: 1.4, run: 2.8, jump: 8 } },
  // A Sky Jelly floats over whoever it is after, slower than you walk, and
  // sinks down to zap the ground under it (JELLY); it bumps nobody, and
  // nobody lands on it. Five hearts: three pebbles, or one star.
  jelly: { hearts: 5, bump: 0, land: 0, flies: true, notice: 16, hover: { high: 7, low: 7, up: 1.6 }, move: { walk: 1.2, run: 2.2 }, cross: { walk: 1.2, run: 2.8 } },
  // A Saucer Blob zips about whoever it is after (SAUCER), stopping still in
  // between, and beams the ground under it; it bumps nobody, and nobody lands
  // on it. Four hearts: two pebbles, or one star.
  saucer: { hearts: 4, bump: 0, land: 0, flies: true, notice: 18, hover: { high: 6.5, low: 6.5, up: 4 }, move: { walk: 2.5, run: 2.5 }, cross: { walk: 2.5, run: 2.5 } },
  // The real flyers (RAVEN, FALCON, WISP): a Raven as a Sky Bat, a Falcon
  // as a Saucer Blob and a Will-o'-the-Wisp as a Sky Jelly, as many hearts.
  raven: { hearts: 3, bump: 0, land: 0, flies: true, notice: 16, hover: { high: 5.5, low: 5.5, up: 3 }, move: { walk: 2.6, run: 3.8 }, cross: { walk: 2.6, run: 4.6 } },
  falcon: { hearts: 4, bump: 0, land: 0, flies: true, notice: 18, hover: { high: 6.5, low: 6.5, up: 4 }, move: { walk: 2.8, run: 2.8 }, cross: { walk: 2.8, run: 2.8 } },
  wisp: { hearts: 5, bump: 0, land: 0, flies: true, notice: 16, hover: { high: 7, low: 7, up: 1.6 }, move: { walk: 1.3, run: 2.3 }, cross: { walk: 1.3, run: 2.9 } },
  // A fox of the Wild Isle (the third episode), grumpy in Old Murk's fog:
  // quick on its feet, three bops, and one landing on it sends it off.
  fox: { hearts: 3, bump: 1, land: Infinity, move: { walk: 2.6, run: 5.4, jump: 8 }, cross: { walk: 2.6, run: 6.6, jump: 8 }, pounce: { ...POUNCE, windup: 500, speed: 12, far: 4.4, tired: 1000 } },
  // And the mightier species, with moves of their own.
  ...BEASTS,
};
export const kindOf = (kind) => KINDS[kind] ?? KINDS.blob;
// How one pounces (POUNCE), if it does: never a boss nor a beast, which have
// moves of their own, nor one marching along a road.
export const pounceOf = (m) => (m.plan || m.march || isBoss(m.kind) ? null : (KINDS[m.kind]?.pounce ?? null));
// Whether that kind pounces at all (for a page, which sees only the kind).
export const kindPounces = (kind) => !isBoss(kind) && !isBeast(kind) && Boolean(KINDS[kind]?.pounce);
// Which kind comes out, by day and at night: the rest are blobs. A giant
// spider is hardly ever about by day and oftener at night.
// (A Sky Bat last, out of the blobs' share, so the others come as often as
// they did before there were any; and the other flyers after it, by day.)
const TOUGH = { day: { spiky: 0.2, mosquito: 0.12, spider: 0.08, mole: 0.1, skybat: 0.1, balloon: 0.04, jelly: 0.03, saucer: 0.03 }, night: { big: 0.2, spiky: 0.25, mosquito: 0.2, spider: 0.16, mole: 0.14, skybat: 0.04 } };
// How often the one that comes out is a beast (beasts.js), and of those how
// often one of the mightiest: by day hardly ever, and none of those.
const WILD = { day: { share: 0.04, mighty: 0 }, night: { share: 0.12, mighty: 0.25 } };
// On a Real Island only creatures there are come out, never a toy: these, by
// day and at night, and crabs the rest of the time.
export const WILDLIFE = { day: { fox: 0.2, spider: 0.12, mosquito: 0.15, boar: 0.05, hawk: 0.03, stinger: 0.03 }, night: { fox: 0.2, spider: 0.25, mosquito: 0.2, wolf: 0.08, stinger: 0.06, boar: 0.06 } };
// How often the one that comes out on a volcano island is a Lava Ghost.
const GHOST_SHARE = 0.3;
// How often the one that comes out on a desert island is a Mummy.
export const MUMMY_SHARE = 0.3;
// How high a mosquito keeps itself over the ground (or the water) beneath
// it: well up out of reach of arm and jump until it darts at someone, when
// it comes down to bump height; and how quickly it rises and sinks.
export const MOSQUITO_HOVER = { high: 2.3, low: 1.0, march: 1.1, up: 3 };
// A Lava Ghost's breath of fire (dragon.js FIRE, drawn smaller): it rears
// back this long first — long enough to see it coming — then a short jet of
// flames pours out as far as GHOST_FIRE.reach in front of its mouth, in a
// cone GHOST_FIRE.angle either side, and burns whoever is in it for this many
// bumps' worth of HP (monsters.js BUMP_HP): half that in Knight Armor or a
// Fire Suit. One breath every GHOST_FIRE.every while it is after someone.
export const GHOST_FIRE = { first: 1500, every: 3200, windup: 750, ms: 1000, reach: 4.5, angle: 0.4, bumps: 1.5 };
// A Puffshroom's cloud of spores: after a while chasing someone it swells up
// (long enough to see it coming), then puffs a cloud as far as reach all
// round it, taking this many bumps' worth of HP off whoever is in it, once.
// The next one comes every this long.
export const SPORES = { first: 1800, every: 4200, windup: 900, reach: 2.8, bumps: 1 };
// A Sky Bat (see KINDS.skybat for how high it flies): it circles round
// whoever it is after this far off, side to side, each way about at a share
// of its pace (spin); once a while has gone by (first, then every, in ms),
// near them, it hangs still in the air for hold, then drops a berry (what)
// at where they stand then, which falls for fall, splatting whoever is
// within reach of that spot for bumps' worth of HP; and it hangs there
// still for rest after, before it circles on.
export const BAT = { ring: 7, spin: 1, first: 1800, every: [2800, 4200], hold: 700, rest: 500, fall: 900, reach: 1.3, bumps: 1, what: 'berry' };
// A Balloon Blob (see KINDS.balloon): it keeps about keep away from whoever
// it is after (side to side, facing them), and once a while has gone by
// (first, then every, in ms), no further off than far, it hangs still
// holding up a water balloon for hold (state 'hurl'), then lobs it at where
// they stand then; it comes down in fall, splashing whoever is within reach
// of that spot for bumps' worth of HP. Each of its balloons is per of its
// hearts: with only ground of them left, it has none, and down it comes
// (state 'fall'), sitting dizzy for daze once it lands (every bop counting
// twice), and a blob from then on.
export const BALLOON = { keep: 5, far: 12, first: 2200, every: [3400, 4800], hold: 650, fall: 1100, reach: 1.6, bumps: 1, what: 'waterballoon', per: 2, ground: 2, daze: 2500 };
// How many balloons a Balloon Blob with these hearts still hangs from.
export const balloonsLeft = (hearts) => Math.max(0, Math.ceil((hearts - BALLOON.ground) / BALLOON.per));
// A Sky Jelly (see KINDS.jelly): it floats along to over whoever it is
// after, and once a while has gone by (first, then every), right over them
// (no further off than near), it sinks (state 'sink') down to low over the
// ground, drifting after them only slowly; there, still, it zaps the ground
// under it: a ring as wide as reach for ms, then the bolt, bumps' worth of
// HP to whoever is still in it. Then up it goes again.
export const JELLY = { near: 1.5, low: 3.4, first: 2500, every: [3600, 5000], ms: 900, reach: 2.2, bumps: 1, what: 'zap' };
// A Saucer Blob (see KINDS.saucer): it zips (state 'zip', zip blocks a
// second) to a spot round whoever it is after, between ring[0] and ring[1]
// away, and stops dead there for wait ms; after zips of those, it zips to
// right over them instead and, still there, beams the ground under it: a
// ring as wide as reach for ms (state 'hurl'), then the beam, bumps' worth
// of HP to whoever is still in it. A zip gives up after long ms.
export const SAUCER = { ring: [4.5, 8.5], wait: [1000, 1600], zip: 10, zips: [2, 3], long: 2200, ms: 1000, reach: 1.5, bumps: 1, what: 'beam' };
// The real flyers, each going about it as the toy it is like does: a Raven
// as a Sky Bat, dropping pine cones; a Falcon as a Saucer Blob, a little
// quicker, diving (its stoop) where a saucer beams; a Will-o'-the-Wisp as a
// Sky Jelly, its flare of ghostly fire for a zap.
export const RAVEN = { ...BAT, what: 'pinecone' };
export const FALCON = { ...SAUCER, zip: 11, what: 'stoop' };
export const WISP = { ...JELLY, what: 'wispfire' };
// The flyers up out of reach of any bop or jump, which only a weapon you
// aim yourself (shop.js aim) gets at, each going about it its own way (see
// MonsterSim.batMove and the rest); a Balloon Blob only while it has a
// balloon left. And what their drops, zaps and beams take off you.
// (And the real ones: RAVEN and the rest.)
export const SKY_KINDS = ['skybat', 'balloon', 'jelly', 'saucer', 'raven', 'falcon', 'wisp'];
const SKY_MOVES = { skybat: 'batMove', balloon: 'balloonMove', jelly: 'jellyMove', saucer: 'saucerMove', raven: 'batMove', falcon: 'saucerMove', wisp: 'jellyMove' };
const SKY_SPECS = { skybat: BAT, balloon: BALLOON, jelly: JELLY, saucer: SAUCER, raven: RAVEN, falcon: FALCON, wisp: WISP };
export const skySpec = (kind) => SKY_SPECS[kind] ?? BAT;
export const SKY_HURTS = Object.fromEntries(SKY_KINDS.map((k) => [k, SKY_SPECS[k].bumps]));
// The flyers drawn as the real thing (render/real-flyers.js), for the
// islands that are (isle-story.js real), in place of the toy ones.
export const REAL_SKY_KINDS = ['raven', 'falcon', 'wisp'];
export const highUp = (kind, hearts = Infinity) => SKY_KINDS.includes(kind) && !(kind === 'balloon' && balloonsLeft(hearts) === 0);
// The body a shot is aimed at: a Balloon Blob down on the ground is a blob.
export const aimBodyOf = (kind, hearts = Infinity) => (kind === 'balloon' && balloonsLeft(hearts) === 0 ? MONSTER_BODY : bodyOf(kind));
// How high a Lava Ghost floats over the ground (or the lava) beneath it: low
// enough to bop, high enough that nobody lands on it by jumping.
export const GHOST_HOVER = { high: 1.5, chase: 1.0, up: 2.5 };
// Landing on one: your feet this far above its middle at least, and this
// close side to side (a little more than touching, as you have moved on a
// little by the time the host hears of it).
const LAND_PAD = 0.9;

// New states and kinds go on the end: the wire sends the index.
export const MONSTER_STATES = ['idle', 'hop', 'chase', 'giggle', 'stomp', 'dazed', 'breathe', 'dig', 'puff', 'rear', 'charge', 'hurl', 'leap', 'heap', 'howl', 'blink', 'crouch', 'pounce', 'fall', 'sink', 'zip'];
export const MONSTER_KINDS = ['blob', 'king', 'big', 'spiky', 'mosquito', 'spider', 'knight', 'golem', 'ghost', 'mole', 'queen', 'snapper', 'shroom', 'yeti', 'gummy', 'cub', 'clawbeard', 'puffcap', 'frostfang', 'gumbo', 'bogmaw', 'moltok', 'rattle', 'stinger', 'wolf', 'hawk', 'mimic', 'oak', 'wizard', 'hydra', 'cyclops', 'rex', 'scarabold', 'glimmershell', 'baronboo', 'sprocket', 'nimbus', 'dotty', 'bushytail', 'bumble', 'blendalot', 'inkwell', 'mochi', 'grizzle', 'mummy', 'fox', 'boar', 'ironclaw', 'bramblepaw', 'gnasher', 'curlhorn', 'murk', 'nest', 'bluster', 'goldmimic', 'woodmimic', 'shadowpaw', 'coralclaw', 'embermane', 'frostantler', 'gloomwing', 'skybat', 'balloon', 'jelly', 'saucer', 'raven', 'falcon', 'wisp'];

export const bodyOf = (kind) => BOSSES[kind]?.body ?? BEASTS[kind]?.body ?? ({ big: BIG_BODY, spiky: SPIKY_BODY, mosquito: MOSQUITO_BODY, spider: SPIDER_BODY, knight: KNIGHT_BODY, golem: GOLEM_BODY, ghost: GHOST_BODY, mole: MOLE_BODY, queen: QUEEN_BODY, snapper: SNAPPER_BODY, shroom: SHROOM_BODY, yeti: YETI_BODY, gummy: GUMMY_BODY, cub: CUB_BODY, mummy: MUMMY_BODY, fox: FOX_BODY, nest: NEST_BODY, skybat: BAT_BODY, balloon: BALLOON_BODY, jelly: JELLY_BODY, saucer: SAUCER_BODY, raven: RAVEN_BODY, falcon: FALCON_BODY, wisp: WISP_BODY })[kind] ?? MONSTER_BODY;
// Whether Mr. Mole is under the ground, from his state as the wire sends
// it: up out of it he only ever hops or giggles (see step).
export const moleUnder = (kind, state) => kind === 'mole' && state !== 'hop' && state !== 'giggle';
// The heavy ones: a bigger knock when they bump you, and a bigger pop.
export const isHeavy = (kind) => isBoss(kind) || kind === 'big' || kind === 'golem' || kind === 'queen' || kind === 'yeti' || BEASTS[kind]?.tier === 2;
// How far a blow sends one, against a blob: the biggest hardly feel it.
export const staggerOf = (kind) => BEASTS[kind]?.stagger ?? 1;

const FL = Math.floor;
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

// How far (x, z) is from the middle of a camp (or any safe place), the way
// its shape measures it: round, or square for a castle.
export function campDistance(camp, x, z) {
  const dx = x - camp.x;
  const dz = z - camp.z;
  return camp.kind === 'castle' ? Math.max(Math.abs(dx), Math.abs(dz)) : Math.hypot(dx, dz);
}

// Whether (x, z) is in one of the safe places (nothing is thrown at anyone there).
const inHaven = (havens, p) => havens.some((h) => campDistance(h, p.x, p.z) < h.r);

// What a flyer keeps itself up over: the top of whatever is beneath it, or
// the sea.
const skyBase = (world, b) => Math.max(world.top(FL(b.x), FL(b.z)), world.sea) + 1;

// Somewhere a monster can stand: on the ground (not a tree or a tent, not in
// the water), with room above it.
function groundAt(world, x, z) {
  const cx = FL(x);
  const cz = FL(z);
  if (cx < 1 || cz < 1 || cx >= world.W - 1 || cz >= world.D - 1) return null;
  const y = world.top(cx, cz);
  if (y < 1 || y >= world.H - 2) return null;
  const under = world.get(cx, y, cz);
  if (!B.SOLID[under] || B.TREE_PART[under] || B.CLOTH[under]) return null;
  if (B.SOLID[world.get(cx, y + 1, cz)] || B.SOLID[world.get(cx, y + 2, cz)] || world.get(cx, y + 1, cz) === B.WATER || world.get(cx, y + 1, cz) === B.LAVA) return null;
  return y + 1;
}

// Whether any of a monster standing at (x, y, z) would be in a tent: its
// corners, not just its middle, which could cut a tent's corner on the way.
function tentAt(world, x, y, z, r) {
  return underTent(world, x - r, y, z - r) || underTent(world, x + r, y, z - r) || underTent(world, x - r, y, z + r) || underTent(world, x + r, y, z + r);
}

// Whether the column at (x, z) is water or lava a monster would fall into
// (a volcano island's sea and lakes are lava: into the fire, no monster goes).
// overLava: a Lava Ghost, which floats over the lava but keeps out of water.
function wet(world, x, y, z, overLava = false) {
  const cx = FL(x);
  const cz = FL(z);
  for (let yy = FL(y + 0.5); yy >= Math.max(0, FL(y) - 3); yy--) {
    const id = world.get(cx, yy, cz);
    if (id === B.WATER || (id === B.LAVA && !overLava)) return true;
    if (B.SOLID[id] || id === B.LAVA) return false;
  }
  return false;
}

// How long something jumping up at speed vy is in the air till it comes
// down to dy above where it left from, in seconds; null if it never gets
// that high.
function flightSecs(vy, dy) {
  const g = BODY_MOVE.gravity;
  const disc = vy * vy - 2 * g * dy;
  return disc < 0 ? null : (vy + Math.sqrt(disc)) / g;
}

// The safe places of an island without camps: just its start.
const startOnly = (world) => [{ x: world.spawn.x, z: world.spawn.z, r: SAFE_RADIUS }];

// Whether a point (x, y, z) is in a Lava Ghost's jet of fire, breathed from
// its body b the way yaw faces (dragon.js inFlames, drawn smaller), or in a
// boss's (fire: its breath, bosses.js), as far and as wide as that reaches.
export function inGhostFlames(b, yaw, x, y, z, fire = GHOST_FIRE) {
  const dx = x - b.x;
  const dz = z - b.z;
  const d = Math.hypot(dx, dz);
  if (d > fire.reach || y < b.y - 1.5 || y > b.y + Math.max(2.5, b.height + 0.7)) return false;
  if (d < Math.max(1, b.radius + 0.5)) return true;
  return Math.abs(wrap(Math.atan2(dx, dz) - yaw)) <= fire.angle;
}

export class MonsterSim {
  constructor(seed = 1) {
    this.rng = new Rng(seed);
    // The camps' monsters draw from randomness of their own, so the others
    // do just as they would without them.
    this.campRng = new Rng((seed ^ 0x2f6b1d3a) >>> 0);
    // And which kind comes out from randomness of its own, so where and
    // when they do is just as it was before there were tougher ones.
    this.kindRng = new Rng((seed ^ 0x5bd1e995) >>> 0);
    // And when each pounces, so the rest goes on just as before pouncing.
    this.pounceRng = new Rng((seed ^ 0x68e31da4) >>> 0);
    this.list = [];
    this.nextId = 1;
    this.spawnAt = 0;
    // Camp monsters that went by themselves (into the water), King
    // Grumble's landings and Lava Ghosts' breaths of fire, since they were
    // last taken (see takeGone, takeStomps, takeFires, takeBurns).
    this.gone = [];
    this.stomps = [];
    this.fires = [];
    this.burns = [];
    // And Mr. Mole's comings up out of the ground (see takeUps).
    this.ups = [];
    // And the hearts the Queen Mosquito got back (see takeHealed).
    this.healed = [];
    // And the Puffshrooms' clouds of spores (see takePuffs).
    this.puffs = [];
    // And the bosses' moves as they come (bosses.js): things thrown, charges
    // and leaps about to come, and bonks into a wall (see takeHurls,
    // takeRears, takeLeaps and takeBonks).
    this.hurls = [];
    this.rears = [];
    this.leaps = [];
    this.bonks = [];
    // And the beasts': calling for help, blinking away, and getting up out of a
    // heap of bones (see takeCalls, takeBlinks and takeRises).
    this.calls = [];
    this.blinks = [];
    this.rises = [];
  }

  get(id) {
    return this.list.find((m) => m.id === id) ?? null;
  }

  // How many hop about the island by themselves, not keeping to a camp
  // nor marching.
  get roaming() {
    let n = 0;
    for (const m of this.list) if (!m.camp && !m.march) n++;
    return n;
  }

  // camp: the id of the camp it keeps to (0: none); kind: 'blob' or 'king';
  // march: the way it marches along, as [{ x, y, z }] (a tower defense
  // island's road, see defense.js), or null; plan: how a boss fights
  // (bosses.js planOf).
  add(world, x, y, z, { camp = 0, kind = 'blob', march = null, plan = planOf(kind) } = {}) {
    if (!camp && !march && this.roaming >= MAX_MONSTERS) return null;
    const size = bodyOf(kind);
    const body = makeBody(x, y, z);
    body.radius = size.radius;
    body.height = size.height;
    // A mosquito comes out already on the wing, and so do a Lava Ghost, the
    // Queen Mosquito, a Thunderhawk and the flyers up out of reach.
    if (kind === 'mosquito' || kind === 'ghost' || kind === 'queen' || KINDS[kind]?.flies) body.flying = true;
    const rng = camp || march ? this.campRng : this.rng;
    const hearts = kindOf(kind).hearts;
    const m = { id: this.nextId++, body, yaw: rng.range(-Math.PI, Math.PI), state: 'idle', target: 0, wander: null, rest: rng.range(0.5, 2), lonely: 0, giggle: 0, hearts, max: hearts, hits: new Map(), hitAt: 0, healAt: 0, cross: 0, camp, kind: MONSTER_KINDS.includes(kind) ? kind : 'blob' };
    // Mr. Mole comes out under the ground, as a mound of dirt on the move.
    if (kind === 'mole') Object.assign(m, { under: true, up: 0 });
    // A Balloon Blob's balloons never grow back: its hearts stay as they go.
    if (kind === 'balloon') m.keepHearts = true;
    // A boss, with its moves: none under way, the first due once it is
    // after someone (see bossMove).
    if (plan && isBoss(m.kind)) Object.assign(m, { plan, move: null, moveAt: 0, turn: 0 });
    // A beast has moves too (beasts.js), the same way.
    if (isBeast(m.kind)) Object.assign(m, { plan: BEASTS[m.kind], move: null, moveAt: 0, turn: 0 });
    if (march) Object.assign(m, { march, leg: 1, along: 0, stuck: 0, arrived: false, passive: true });
    this.list.push(m);
    return m;
  }

  remove(id) {
    const i = this.list.findIndex((m) => m.id === id);
    if (i < 0) return null;
    return this.list.splice(i, 1)[0];
  }

  clear() {
    this.list = [];
  }

  // Only the ones roaming about: those of the camps, and those marching, stay.
  clearRoaming() {
    this.list = this.list.filter((m) => m.camp || m.march);
  }

  takeGone() {
    const out = this.gone;
    this.gone = [];
    return out;
  }

  takeStomps() {
    const out = this.stomps;
    this.stomps = [];
    return out;
  }

  // The hearts the Queen Mosquito has got back since they were last taken, as
  // the ids of the moments she healed, for the room to show everyone.
  takeHealed() {
    const out = this.healed;
    this.healed = [];
    return out;
  }

  // Mr. Mole's poppings up, since they were last taken: for the burst of
  // dirt as he comes out of the ground (see room.js).
  takeUps() {
    const out = this.ups;
    this.ups = [];
    return out;
  }

  // The Lava Ghosts that breathed fire since last asked, and the people they
  // burned, for the host to tell everyone about.
  takeFires() {
    const out = this.fires;
    this.fires = [];
    return out;
  }

  // Who a Lava Ghost's fire burned, or a Puffshroom's spores got: { monster,
  // pid, spores, and what, for a cloud or a breath that is something else: a
  // Swamp Hydra's venom, Rumble Rex's roar }.
  takeBurns() {
    const out = this.burns;
    this.burns = [];
    return out;
  }

  // The clouds of spores puffed: { monster, x, y, z } each (and a boss's
  // reach, and what the cloud is: spores, or swamp gas).
  takePuffs() {
    const out = this.puffs;
    this.puffs = [];
    return out;
  }

  // Things the bosses threw, since last asked: { monster, what, from, to,
  // ms, reach, bumps }, coming down at each of to ({ x, y, z }) ms after.
  takeHurls() {
    const out = this.hurls;
    this.hurls = [];
    return out;
  }

  // Bosses rearing back to charge: { monster, yaw, far, ms }, off the way
  // yaw faces as far as far, in ms.
  takeRears() {
    const out = this.rears;
    this.rears = [];
    return out;
  }

  // Bosses crouching to leap: { monster, x, y, z, reach, ms }, coming down
  // there in about ms.
  takeLeaps() {
    const out = this.leaps;
    this.leaps = [];
    return out;
  }

  // Bosses that charged into a wall: { monster, x, y, z }.
  takeBonks() {
    const out = this.bonks;
    this.bonks = [];
    return out;
  }

  // Monsters that called for help, since last asked: { monster, x, y, z }.
  takeCalls() {
    const out = this.calls;
    this.calls = [];
    return out;
  }

  // Monsters that blinked away: { monster, from, to }, each { x, y, z }.
  takeBlinks() {
    const out = this.blinks;
    this.blinks = [];
    return out;
  }

  // Heaps of bones that got up again: { monster, x, y, z }.
  takeRises() {
    const out = this.rises;
    this.rises = [];
    return out;
  }

  // Which kind comes out next, by day or at night (see TOUGH). A Lava Ghost
  // comes out only on a volcano island, near the lava lakes and the sea of it,
  // and a Mummy only on a desert island. Now and then it is a beast (see WILD).
  // A Real Island has kinds of its own (see WILDLIFE).
  pickKind(night, theme = null) {
    if (lifelike(theme)) {
      let r = this.kindRng.next();
      for (const [kind, share] of Object.entries(WILDLIFE[night ? 'night' : 'day'])) {
        if (r < share) return kind;
        r -= share;
      }
      return 'snapper';
    }
    if (theme === 'volcano' && this.kindRng.chance(GHOST_SHARE)) return 'ghost';
    if (theme === 'desert' && this.kindRng.chance(MUMMY_SHARE)) return 'mummy';
    const wild = WILD[night ? 'night' : 'day'];
    if (this.kindRng.chance(wild.share)) return this.kindRng.pick(beastsOfTier(this.kindRng.chance(wild.mighty) ? 2 : 1));
    let r = this.kindRng.next();
    for (const [kind, share] of Object.entries(TOUGH[night ? 'night' : 'day'])) {
      if (r < share) return kind;
      r -= share;
    }
    return 'blob';
  }

  // How many there should be with these players on the island.
  wanted(players, night) {
    return Math.min(MAX_MONSTERS, players * PER_PLAYER[night ? 'night' : 'day']);
  }

  // A spot for a new one: out of sight round one of the players, away from
  // all of them and from the safe places (the island's start, and on
  // Adventure Isle every camp freed).
  findSpot(world, people, havens = startOnly(world)) {
    if (!people.length) return null;
    for (let tries = 0; tries < 40; tries++) {
      const p = this.rng.pick(people);
      const a = this.rng.range(-Math.PI, Math.PI);
      const d = this.rng.range(SPAWN_NEAR, SPAWN_FAR);
      const x = FL(p.x + Math.sin(a) * d) + 0.5;
      const z = FL(p.z + Math.cos(a) * d) + 0.5;
      const y = groundAt(world, x, z);
      if (y === null) continue;
      if (havens.some((h) => campDistance(h, x, z) < h.r + 3)) continue;
      if (people.some((q) => Math.hypot(q.x - x, q.z - z) < SPAWN_NEAR - 2)) continue;
      return { x, y, z };
    }
    return null;
  }

  // One roaming comes out at a spot (one too big for it, a blob instead), with
  // the rest of its pack beside it if it hunts in one.
  spawn(world, at, kind) {
    const size = bodyOf(kind);
    const fits = (x, z) => !bodyOverlapsSolid(world, { x, y: at.y, z, radius: size.radius, height: size.height });
    const m = this.add(world, at.x, at.y, at.z, { kind: size.radius > 0.6 && !fits(at.x, at.z) ? 'blob' : kind });
    for (let i = 1; m && i < (kindOf(m.kind).pack ?? 1); i++) {
      const x = at.x + 1.6 * i;
      if (groundAt(world, x, at.z) === at.y && fits(x, at.z)) this.add(world, x, at.y, at.z, { kind: m.kind });
    }
    return m;
  }

  // Moves them on by dt seconds. people: the players on the island, as
  // { id, x, y, z, flying, riding, dizzy, safeUntil, mount }. options: roam, whether
  // monsters come out round the players (the island rule); havens, the safe
  // places ({ x, z, r, kind }); camps, what the camp monsters keep to (an
  // AdventureSim, or anything with campById). Returns who each one bumped
  // into, as [{ monster, pid }].
  step(world, dt, now, people, night, { roam = true, havens = startOnly(world), camps = null } = {}) {
    if (roam && now >= this.spawnAt) {
      this.spawnAt = now + SPAWN_MS;
      if (this.roaming < this.wanted(people.length, night)) {
        const at = this.findSpot(world, people, havens);
        if (at) this.spawn(world, at, this.pickKind(night, world.theme));
      }
    }
    const bumps = [];
    // Who is in a tent, where nothing can get at them.
    const inTent = new Map();
    const sheltered = (p) => {
      if (!inTent.has(p)) inTent.set(p, underTent(world, p.x, p.y, p.z));
      return inTent.get(p);
    };
    for (const m of [...this.list]) {
      if (m.march) {
        this.marchOn(world, m, dt);
        continue;
      }
      // Held where it is by whatever has it (Baron Bluster up on his cloud,
      // isle-battles.js): nothing of its own.
      if (m.held) continue;
      const b = m.body;
      const fly = (m.kind === 'mosquito' || m.kind === 'queen' || kindOf(m.kind).flies === true) && !m.grounded;
      // A Lava Ghost floats too, but it keeps out of the water where a
      // mosquito crosses it (into the fire of a lava lake, though, it goes).
      const float = m.kind === 'ghost';
      const swim = fly;
      const camp = m.camp ? (camps?.campById(m.camp) ?? null) : null;
      // Lonely, far from everyone: off it goes (one of a camp stays). In the
      // water or the lava, it goes too.
      if (!m.camp) {
        const nearest = people.reduce((best, p) => Math.min(best, Math.hypot(p.x - b.x, p.z - b.z)), Infinity);
        m.lonely = nearest > LONELY ? m.lonely + dt * 1000 : 0;
      }
      if (m.lonely > LONELY_MS || b.inWater || b.inLava || b.y < 2 || (m.camp && !camp)) {
        this.remove(m.id);
        if (m.camp) this.gone.push(m);
        continue;
      }
      const rng = m.camp ? this.campRng : this.rng;
      // Whom it is after: the nearest it can get at (not someone in a
      // vehicle, flying high, dizzy or in a tent), until they get away. One of a camp
      // is after whoever comes into it, as far as a little way out.
      // (Something only one camp's monsters go for — a beacon of Toon Isle's,
      // isle-battles.js — the rest leave alone, and so does a flyer of its.)
      const fair = (p) => !p.riding && !p.dizzy && p.y - b.y < 4 && !sheltered(p) && (!p.only || (p.only === m.camp && !m.flyer));
      let target = m.passive ? null : (people.find((p) => p.id === m.target) ?? null);
      if (camp) {
        if (target && (!fair(target) || campDistance(camp, target.x, target.z) > camp.r + LEASH)) target = null;
        if (!target && !m.passive) {
          let best = kindOf(m.kind).shut ? kindOf(m.kind).notice : Infinity;
          for (const p of people) {
            const d = Math.hypot(p.x - b.x, p.z - b.z);
            if (d < best && campDistance(camp, p.x, p.z) <= camp.r + WATCH && fair(p)) {
              best = d;
              target = p;
            }
          }
        }
      } else {
        if (target && (target.riding || target.dizzy || Math.hypot(target.x - b.x, target.z - b.z) > GIVE_UP || sheltered(target))) target = null;
        if (!target) {
          let best = kindOf(m.kind).notice ?? NOTICE;
          for (const p of people) {
            const d = Math.hypot(p.x - b.x, p.z - b.z);
            if (d < best && fair(p)) {
              best = d;
              target = p;
            }
          }
        }
      }
      m.target = target?.id ?? 0;
      // Left alone a while: all its hearts back. The Queen Mosquito is
      // another matter: while nobody is within a few steps of her for a few
      // seconds, she gets a heart back every two seconds (see takeHealed), so
      // friends have to keep at her together.
      if (m.kind === 'queen') {
        const near = people.some((p) => Math.hypot(p.x - b.x, p.z - b.z) <= QUEEN_NEAR);
        m.quiet = near ? 0 : (m.quiet ?? 0) + dt * 1000;
        if (m.hearts < m.max && m.quiet >= QUEEN_LONELY_MS && now - Math.max(m.hitAt, m.healAt ?? 0) >= QUEEN_HEAL_MS) {
          m.hearts++;
          m.healAt = now;
          this.healed.push(m.id);
        }
      } else if (m.hitAt && now - m.hitAt >= HEAL_MS && !m.keepHearts) {
        // (One whose hearts something else looks after keeps them as they
        // are: a Big Bad on a hunt, a Storm Nest, isle-battles.js.)
        m.hearts = m.max ?? BLOB_HEARTS;
        m.hitAt = 0;
      }
      // One that never moves just sits there (a Storm Nest).
      if (kindOf(m.kind).still) {
        m.target = 0;
        m.state = 'idle';
        continue;
      }
      // A beast gets crosser as its hearts go, as a boss does (adventure.js
      // stepCastle): its moves come sooner, and more of them.
      if (m.plan && !isBoss(m.kind)) m.rage = m.hearts <= m.max / 3 ? 2 : m.hearts <= (m.max * 2) / 3 ? 1 : 0;
      // A heap of bones left alone: up it gets again (see hit).
      if (m.heap && now >= m.heap) {
        m.heap = 0;
        m.hearts = Math.max(1, Math.round(m.max * kindOf(m.kind).rises.share));
        m.hitAt = now;
        m.cross = now + CROSS_MS;
        this.moveDone(m, now);
        this.rises.push({ monster: m, x: b.x, y: b.y, z: b.z });
      }
      // King Grumble's stomp only ever counts down while he is after someone.
      if (!target) m.stompAt = 0;
      // A Sky Bat with nobody to drop a berry on lets go of none.
      // (Nor do the other flyers lob, zap or beam at nobody: see skyMove.)
      if (!target && (m.drop || m.lob || m.sink || m.beam)) Object.assign(m, { drop: 0, lob: 0, sink: 0, zap: 0, beam: 0, hover: undefined });
      // A Lava Ghost's breath of fire counts down only while it is after
      // someone too: with nobody to breathe at, it gives up on one (and a
      // Puffshroom on its spores).
      if (!target && (m.kind === 'ghost' || m.kind === 'shroom')) {
        m.windup = 0;
        m.fireAt = 0;
      }
      // How it pounces, if it does. With nobody to pounce at, a crouch is
      // given up (a pounce under way goes on), and the first at whoever it
      // comes after next comes soon after.
      const pounce = pounceOf(m);
      if (!target && pounce) {
        m.crouch = 0;
        m.pounceAt = 0;
      }
      // Its dizzy spell after a pounce over: bops count as ever again.
      if (m.tired && now >= (m.dazed ?? 0)) m.tired = false;
      m.stalk = false;
      let mx = 0;
      let mz = 0;
      // How it stomps, if it does (a boss as its moves say, in bossMove).
      const stomp = m.plan ? null : stompOf(m.kind);
      const every = stomp?.every ?? STOMP.every;
      // A boss busy with one of its moves, or starting one at whoever it is
      // after (bosses.js): which way it goes, and how.
      const busy = m.plan && now >= (m.dazed ?? 0) && now >= m.giggle ? this.bossMove(world, m, target, people, now, havens, sheltered, camp) : null;
      if (m.fall) {
        // A Balloon Blob with no balloons left, falling: nothing else till it lands.
        m.state = 'fall';
      } else if (now < (m.dazed ?? 0)) {
        m.state = m.heap ? 'heap' : 'dazed';
      } else if (now < m.giggle) {
        m.state = 'giggle';
      } else if (busy) {
        mx = busy.mx;
        mz = busy.mz;
      } else if (m.windup || m.slam) {
        // Crouched for a stomp, then up he goes, straight up, so he comes
        // down just where the ring on the ground said he would.
        // (A Lava Ghost rearing back to breathe fire uses the same windup.)
        m.state = m.windup ? (m.kind === 'ghost' ? 'breathe' : m.kind === 'shroom' ? 'puff' : 'stomp') : 'chase';
        if (m.windup && now >= m.windup) {
          m.windup = 0;
          if (m.kind === 'shroom') {
            // Swollen up: out puffs its cloud of spores, all round it, and
            // whoever is in it gets a lungful (see takePuffs and takeBurns).
            m.state = 'puff';
            m.fireAt = now + SPORES.every;
            this.puffs.push({ monster: m, x: b.x, y: b.y, z: b.z });
            for (const p of people) {
              if (p.riding || p.dizzy || sheltered(p) || now < (p.safeUntil ?? 0)) continue;
              if (Math.hypot(p.x - b.x, p.z - b.z) > SPORES.reach || Math.abs(p.y - b.y) > 2) continue;
              this.burns.push({ monster: m, pid: p.id, spores: true });
            }
          } else if (m.kind === 'ghost') {
            // Rearing back is over: the jet of fire pours out now, the way it
            // faced (see fires, which the host tells everyone about).
            m.state = 'breathe';
            m.breath = now + GHOST_FIRE.ms;
            m.burned = new Set();
            b.vx = 0;
            b.vz = 0;
            this.fires.push(m);
          } else {
            m.slam = true;
            b.vx = 0;
            b.vz = 0;
            b.vy = (stomp ?? STOMP).jump;
            b.onGround = false;
          }
        }
      } else if (m.breath) {
        // A Lava Ghost breathing fire stands still while it lasts, burning
        // each of the people in the flames once (the host tells everyone:
        // see takeFires and takeBurns).
        m.state = 'breathe';
        for (const p of people) {
          if (p.riding || p.dizzy || m.burned.has(p.id) || sheltered(p) || now < (p.safeUntil ?? 0)) continue;
          if (inGhostFlames(b, m.yaw, p.x, p.y, p.z)) {
            m.burned.add(p.id);
            this.burns.push({ monster: m, pid: p.id });
          }
        }
        if (now >= m.breath) {
          m.breath = 0;
          m.fireAt = now + GHOST_FIRE.every;
        }
      } else if (m.pounce) {
        // Springing along the way it crouched to go, until it has gone as far
        // as it springs, or something stops it (see below).
        m.state = 'pounce';
        mx = m.pounce.x;
        mz = m.pounce.z;
      } else if (m.crouch) {
        // Crouched, still, then off it springs.
        m.state = 'crouch';
        if (now >= m.crouch) {
          m.crouch = 0;
          m.pounce = { x: m.aim.x, z: m.aim.z, until: now + (pounce.far / pounce.speed) * 1000, stuck: 0 };
          m.state = 'pounce';
          mx = m.aim.x;
          mz = m.aim.z;
        }
      } else if (target) {
        const dx = target.x - b.x;
        const dz = target.z - b.z;
        const d = Math.hypot(dx, dz) || 1;
        mx = dx / d;
        mz = dz / d;
        // Round a wall it could not hop over, for a moment.
        if (m.detour && now < m.detour.until) {
          mx = m.detour.x;
          mz = m.detour.z;
        }
        m.state = 'chase';
        // A Lava Ghost stops and breathes fire at whoever it is after, near
        // enough: it rears back first (see GHOST_FIRE), then a short jet of
        // flames pours out the way it faces, and it drifts on after them.
        if (m.kind === 'ghost' && !m.windup && !m.breath) {
          if (!m.fireAt) m.fireAt = now + GHOST_FIRE.first;
          else if (now >= m.fireAt && d < GHOST_FIRE.reach + 1.5) {
            m.fireAt = 0;
            m.windup = now + GHOST_FIRE.windup;
            m.state = 'breathe';
            mx = 0;
            mz = 0;
          }
        }
        // A Puffshroom swells up to puff its spores at whoever is near.
        if (m.kind === 'shroom' && !m.windup) {
          if (!m.fireAt) m.fireAt = now + SPORES.first;
          else if (now >= m.fireAt && d < SPORES.reach + 0.5) {
            m.fireAt = 0;
            m.windup = now + SPORES.windup;
            m.state = 'puff';
            mx = 0;
            mz = 0;
          }
        }
        if (stomp && b.onGround && !m.slam) {
          if (!m.stompAt) m.stompAt = now + every * 0.6;
          else if (now >= m.stompAt && d < stomp.reach + 2) {
            m.stompAt = 0;
            m.windup = now + stomp.windup;
            m.state = 'stomp';
            mx = 0;
            mz = 0;
          }
        }
        // Nearly near enough, and its pounce due: it stops and crouches to
        // spring at them, the way they are now, which everyone sees on the
        // ground (a rear, as a boss's charge: takeRears) as wide as it bumps.
        if (pounce) {
          const gap = d - b.radius - 0.3;
          // How fast they are getting away, from where they were a moment ago.
          const last = m.seen?.id === target.id && now - m.seen.at <= 500 ? m.seen : null;
          const away = last && now > last.at ? (((target.x - last.x) * dx + (target.z - last.z) * dz) / d) * (1000 / (now - last.at)) : 0;
          m.seen = { id: target.id, x: target.x, z: target.z, at: now };
          if (!m.pounceAt) m.pounceAt = now + POUNCE_FIRST;
          const due = now >= m.pounceAt && away < FLEE && Math.abs(target.y - b.y) < 1.2 && !(m.detour && now < m.detour.until);
          m.stalk = due && gap <= pounce.gap + STALK;
          if (due && b.onGround && gap <= pounce.gap && gap >= pounce.near) {
            m.stalk = false;
            m.crouch = now + pounce.windup;
            m.aim = { x: dx / d, z: dz / d };
            m.yaw = Math.atan2(dx, dz);
            m.state = 'crouch';
            mx = 0;
            mz = 0;
            this.rears.push({ monster: m, yaw: m.yaw, far: pounce.far, ms: pounce.windup, w: 2 * (b.radius + BUMP_PAD) });
          }
        }
      } else if (kindOf(m.kind).shut && (!camp || campDistance(camp, b.x, b.z) <= camp.r - 1.5)) {
        // A Mimic with nobody near: a treasure chest, shut and still.
        m.state = 'idle';
      } else if (camp) {
        // Keeping to its camp: about inside it, and back in from outside.
        const home = campDistance(camp, b.x, b.z);
        m.rest -= dt;
        if (m.rest <= 0 || (home > camp.r - 1.5 && !m.homeward)) {
          m.rest = rng.range(2, 5);
          m.homeward = home > camp.r - 2.5;
          const a = m.homeward ? Math.atan2(camp.x - b.x, camp.z - b.z) + rng.range(-0.4, 0.4) : rng.range(-Math.PI, Math.PI);
          m.wander = !m.homeward && (m.passive || rng.chance(0.35)) ? null : { x: Math.sin(a), z: Math.cos(a) };
        }
        if (m.wander) {
          mx = m.wander.x;
          mz = m.wander.z;
          // Not out of the camp by itself.
          if (!m.homeward && campDistance(camp, b.x + mx, b.z + mz) > camp.r - 1.5) {
            mx = 0;
            mz = 0;
            m.wander = null;
          }
          if (m.homeward && home < camp.r - 3) m.homeward = false;
        }
        m.state = mx || mz ? 'hop' : 'idle';
      } else {
        m.rest -= dt;
        if (m.rest <= 0) {
          m.rest = rng.range(2, 5);
          // Mostly roughly towards the nearest player, so it finds them in the end.
          const near = people.reduce((best, p) => (!best || Math.hypot(p.x - b.x, p.z - b.z) < Math.hypot(best.x - b.x, best.z - b.z) ? p : best), null);
          const a = near && rng.chance(0.65) ? Math.atan2(near.x - b.x, near.z - b.z) + rng.range(-0.7, 0.7) : rng.range(-Math.PI, Math.PI);
          m.wander = rng.chance(0.25) ? null : { x: Math.sin(a), z: Math.cos(a) };
        }
        if (m.wander) {
          mx = m.wander.x;
          mz = m.wander.z;
        }
        m.state = m.wander ? 'hop' : 'idle';
      }
      // A flyer up out of reach after someone goes about it its own way: a
      // Sky Bat circles round them dropping berries, a Balloon Blob keeps its
      // distance lobbing water balloons, a Sky Jelly sinks over them to zap
      // and a Saucer Blob zips about them to beam (see batMove and the rest).
      let face = null;
      if (target && m.state === 'chase' && SKY_MOVES[m.kind] && !m.grounded) ({ mx, mz, face = null } = this[SKY_MOVES[m.kind]](world, m, target, dt, now, rng, havens));
      // Never into a safe place (round its edge instead), nor, on the
      // ground, into the water or a tent (a mosquito flies over both).
      if (mx || mz) {
        const into = (x, z) => havens.find((h) => campDistance(h, x, z) < h.r && campDistance(h, x, z) < campDistance(h, b.x, b.z)) ?? null;
        const h = into(b.x + mx * 0.9, b.z + mz * 0.9);
        if (h) {
          const rx = b.x - h.x;
          const rz = b.z - h.z;
          const r = Math.hypot(rx, rz) || 1;
          const side = mx * -rz + mz * rx >= 0 ? 1 : -1;
          mx = (side * -rz) / r;
          mz = (side * rx) / r;
        }
        const ax = b.x + mx * 0.9;
        const az = b.z + mz * 0.9;
        if (into(ax, az) || (!swim && (wet(world, ax, b.y, az, float) || (tentAt(world, ax, b.y, az, b.radius) && !underTent(world, b.x, b.y, b.z))))) {
          mx = 0;
          mz = 0;
          m.wander = null;
          if (m.state === 'hop') m.state = 'idle';
        }
      }
      const pace = paceOf(m, now);
      // A boss charging stops short of a safe place or the water (the check
      // above): no bonk, it just stops.
      if (busy?.dash && !mx && !mz) this.moveDone(m, now);
      // A pounce likewise, though it sits dizzy after all the same.
      if (m.pounce && !mx && !mz) this.pounceOver(m, now);
      let events;
      if (m.kind === 'mole') {
        // Mr. Mole: under the ground his mound of dirt glides along, up and
        // down the ground as it rises and falls (no hops, and no falling into
        // anything: a digger goes round the water, as the check above sees
        // to). Beside whoever he is after, up he pops for a bop or a jump,
        // then dips back under and carries on.
        if (m.under) {
          // Burrowing along: a mound of dirt on the move, chasing whoever he
          // is after (the model shows him under the ground either way).
          m.state = target ? 'chase' : 'dig';
          b.flying = false;
          const want = groundAt(world, b.x, b.z) ?? b.y;
          const d = want - b.y;
          b.y += Math.sign(d) * Math.min(Math.abs(d), 6 * dt);
          b.vy = 0;
          b.onGround = false;
          events = stepBody(world, b, { mx, mz, run: true }, dt, { autoJump: false, move: { ...pace, jump: 0 } });
          if (target) {
            const near = Math.hypot(target.x - b.x, target.z - b.z);
            if (near <= MOLE_DIG.pop) {
              // Up he comes, right beside them, with a burst of dirt.
              m.under = false;
              m.up = now + MOLE_DIG.up;
              m.state = 'hop';
              this.ups.push({ monster: m, x: b.x, y: b.y, z: b.z });
            }
          }
        } else {
          // Up out of the ground, on his feet a moment: he comes at whoever
          // he popped up beside, hopping as a blob does, to bump them — and
          // to give them their chance to bop him or jump on him.
          events = stepBody(world, b, { mx, mz, jump: (mx || mz) && b.onGround, run: m.state === 'chase' }, dt, { autoJump: true, move: pace });
          m.state = now < m.giggle ? 'giggle' : 'hop';
          // His moment up top over: back under, and on he goes.
          if (now >= (m.up ?? 0)) {
            m.under = true;
            m.state = 'idle';
            b.vx = 0;
            b.vz = 0;
          }
        }
      } else if (fly || float) {
        // A mosquito hangs in the air well up out of reach, coming down to
        // bump height only as it darts at someone; a Lava Ghost drifts low
        // over whatever is beneath it, a little lower on the chase.
        b.flying = true;
        const heights = kindOf(m.kind).hover ?? MOSQUITO_HOVER;
        // (A Sky Jelly sinking says how low it goes: m.hover, see jellyMove.)
        const hover = fly ? (m.hover ?? (m.state === 'chase' ? heights.low : heights.high)) : m.state === 'chase' || m.state === 'breathe' ? GHOST_HOVER.chase : GHOST_HOVER.high;
        // A Lava Ghost floats over the lava lakes too, so for it the surface
        // of any liquid above the ground counts as the ground.
        let base = Math.max(world.top(FL(b.x), FL(b.z)), world.sea) + 1;
        if (float) {
          for (let y = FL(base); y < world.H - 1; y++) {
            const id = world.get(FL(b.x), y, FL(b.z));
            if (B.SOLID[id] || id === B.WATER || id === B.LAVA) base = y + 1;
            else break;
          }
        }
        const want = base + hover;
        events = stepBody(world, b, { mx, mz, jump: b.y < want - 0.2, down: b.y > want + 0.2, run: false }, dt, { move: { fly: m.state === 'zip' ? skySpec(m.kind).zip ?? SAUCER.zip : m.state === 'chase' ? pace.run : pace.walk, flyUp: fly ? heights.up : GHOST_HOVER.up } });
      } else if (m.pounce) {
        // Springing along (no hops: up a step at most), quicker than you run.
        events = stepBody(world, b, { mx, mz, jump: false, run: true }, dt, { autoJump: true, move: { walk: pounce.speed, run: pounce.speed, jump: 8, groundAccel: 120, airAccel: 120 } });
      } else if (busy?.move) {
        // A boss charging along (no hops: it rushes, up a step at most), or
        // up in the air on a leap or a stomp, keeping the speed it left with.
        events = stepBody(world, b, { mx, mz, jump: false, run: true }, dt, { autoJump: true, move: busy.move });
      } else {
        // The others get about in hops (a beast that walks, up a step at most).
        // (Creeping in to pounce: at its walk, on little hops: see STALK.)
        events = stepBody(world, b, { mx, mz, jump: !kindOf(m.kind).walks && (mx || mz) && b.onGround, run: m.state === 'chase' && !m.stalk }, dt, { autoJump: true, move: m.stalk ? { ...pace, jump: Math.min(pace.jump ?? STALK_HOP, STALK_HOP) } : pace });
      }
      if (events.bumped && m.state === 'hop') m.rest = 0;
      // A Balloon Blob down on the ground at last: it sits dizzy a while, bops
      // counting twice, and is a blob from then on.
      if (m.fall && b.onGround) {
        m.fall = false;
        m.dazed = now + BALLOON.daze;
        m.tired = true;
      }
      // Charging into a wall, held there a moment (or sliding along it,
      // hardly getting on the way it charges): bonk, and dazed.
      if (busy?.dash && m.dash) {
        const along = b.vx * m.dash.x + b.vz * m.dash.z;
        m.dash.stuck = along < busy.move.run * 0.4 ? m.dash.stuck + dt : 0;
        if (m.dash.stuck >= BONK_SECS) {
          const daze = m.move?.daze ?? DAZE_MS;
          this.moveDone(m, now);
          m.dazed = now + daze;
          this.bonks.push({ monster: m, x: b.x, y: b.y, z: b.z });
        }
      }
      // A pounce gone as far as it springs, or held up (into a wall, or
      // sliding along one): over, and it sits dizzy (see pounceOver).
      if (m.pounce) {
        const along = b.vx * m.pounce.x + b.vz * m.pounce.z;
        m.pounce.stuck = along < pounce.speed * 0.4 ? m.pounce.stuck + dt : 0;
        if (now >= m.pounce.until || m.pounce.stuck >= POUNCE_STUCK_SECS) this.pounceOver(m, now);
      }
      // Down from a stomp (or a boss's leap): the thump (see takeStomps),
      // and a while till the next.
      if (m.slam && b.onGround) {
        m.slam = false;
        m.dazed = now + (m.move?.daze ?? DAZE_MS);
        if (m.plan) {
          const mv = m.move;
          this.moveDone(m, now);
          this.stomps.push({ monster: m, x: b.x, y: b.y, z: b.z, reach: mv?.reach ?? STOMP.reach, bumps: mv?.bumps ?? 1, ...(mv?.move === 'leap' ? { leap: true } : {}) });
        } else {
          m.stompAt = now + every;
          this.stomps.push({ monster: m, x: b.x, y: b.y, z: b.z, reach: (stomp ?? STOMP).reach });
        }
      }
      // Stuck at a wall while chasing: off to one side for a moment.
      if (events.bumped && m.state === 'chase' && !(m.detour && now < m.detour.until) && Math.hypot(b.vx, b.vz) < 0.5) {
        const side = rng.chance(0.5) ? 1 : -1;
        m.detour = { x: -mz * side, z: mx * side, until: now + rng.range(700, 1500) };
      }
      if (mx || mz) m.yaw = Math.atan2(mx, mz);
      if (face !== null) m.yaw = face;
      // Bumping into someone: they are knocked back, and it giggles a moment.
      // A Lava Ghost bumps nobody: its fire does the hurting (GHOST_FIRE).
      // Nor does Mr. Mole under the ground: he pops up first.
      if (now >= m.giggle && now >= (m.dazed ?? 0) && !m.passive && m.kind !== 'ghost' && !m.under && !highUp(m.kind, m.hearts)) {
        for (const p of people) {
          if (p.riding || p.dizzy || now < (p.safeUntil ?? 0) || (p.only && p.only !== m.camp)) continue;
          // mount: the dragon someone rides (room.js), as wide as it is.
          if (Math.hypot(p.x - b.x, p.z - b.z) > b.radius + BUMP_PAD + (p.mount ?? 0) || sheltered(p)) continue;
          // Their feet over its top: they are jumping on it, not bumped (see
          // bop), unless it is a Spiky, which nobody lands on.
          const top = kindOf(m.kind).land ? b.height - 0.25 : b.height + 0.3;
          if (p.y > b.y + top || p.y + 1.5 < b.y) continue;
          // A boss charging into someone: harder, and that is its charge done.
          bumps.push({ monster: m, pid: p.id, ...(m.dash ? { bumps: m.dash.bumps, charge: true } : {}), ...(m.pounce ? { pounce: true } : {}) });
          // A beast bumping someone drops whatever it was winding up for, or it
          // would come at once as its giggle ends, with nothing to show for it.
          if (m.dash || (m.plan && m.windup && !isBoss(m.kind))) this.moveDone(m, now);
          // Its pounce got them (or they walked into it crouching): that one
          // is over, and the next comes a while after its giggle.
          if (m.pounce || m.crouch) {
            m.pounce = null;
            m.crouch = 0;
            m.pounceAt = now + GIGGLE_MS + this.pounceRng.range(pounce.every[0], pounce.every[1]);
          }
          m.giggle = now + GIGGLE_MS;
          m.target = 0;
          m.yaw = Math.atan2(p.x - b.x, p.z - b.z);
          break;
        }
      }
    }
    return bumps;
  }

  // A Sky Bat (or a Raven: RAVEN) after target (BAT): round and round
  // them, ring away from them, quickly enough to keep up with where on the
  // ring it is going; and when its berry is due, near enough, still in the
  // air over them while it lets go of one (state 'hurl'), and a moment
  // after. Returns which way it goes, as { mx, mz }. (Nobody in a safe place
  // has one dropped on them.)
  batMove(world, m, target, dt, now, rng, havens) {
    const S = skySpec(m.kind);
    const b = m.body;
    if (m.drop || now < (m.still ?? 0)) {
      m.state = 'hurl';
      if (m.drop && now >= m.drop) {
        m.drop = 0;
        m.still = now + S.rest;
        m.dropAt = now + rng.range(S.every[0], S.every[1]);
        if (!inHaven(havens, target)) this.hurls.push({ monster: m, what: S.what, from: { x: b.x, y: b.y, z: b.z }, to: [{ x: target.x, y: target.y, z: target.z }], ms: S.fall, reach: S.reach, bumps: S.bumps });
      }
      return { mx: 0, mz: 0 };
    }
    const pace = paceOf(m, now).run;
    if (m.orbit === undefined) {
      m.orbit = Math.atan2(b.x - target.x, b.z - target.z);
      m.spin = rng.chance(0.5) ? 1 : -1;
    }
    m.orbit += (m.spin * S.spin * pace * dt) / S.ring;
    const gx = target.x + Math.sin(m.orbit) * S.ring - b.x;
    const gz = target.z + Math.cos(m.orbit) * S.ring - b.z;
    const d = Math.hypot(gx, gz);
    if (!m.dropAt) m.dropAt = now + S.first;
    else if (now >= m.dropAt && Math.hypot(target.x - b.x, target.z - b.z) < S.ring + 2) {
      m.drop = now + S.hold;
      m.yaw = Math.atan2(target.x - b.x, target.z - b.z);
      m.state = 'hurl';
      return { mx: 0, mz: 0 };
    }
    return d < 0.3 ? { mx: 0, mz: 0 } : { mx: gx / d, mz: gz / d };
  }

  // A Balloon Blob after target (BALLOON): drifting to about keep away from
  // them and staying there, facing them; and when its water balloon is due,
  // no further off than far, still while it holds one up (state 'hurl'),
  // then lobbing it at where they stand then. Returns which way it goes and
  // faces, as { mx, mz, face }.
  balloonMove(world, m, target, dt, now, rng, havens) {
    const b = m.body;
    const dx = target.x - b.x;
    const dz = target.z - b.z;
    const d = Math.hypot(dx, dz) || 1;
    const face = Math.atan2(dx, dz);
    if (m.lob) {
      m.state = 'hurl';
      if (now >= m.lob) {
        m.lob = 0;
        m.lobAt = now + rng.range(BALLOON.every[0], BALLOON.every[1]);
        if (!inHaven(havens, target)) this.hurls.push({ monster: m, what: BALLOON.what, from: { x: b.x, y: b.y + 0.5, z: b.z }, to: [{ x: target.x, y: target.y, z: target.z }], ms: BALLOON.fall, reach: BALLOON.reach, bumps: BALLOON.bumps });
      }
      return { mx: 0, mz: 0, face };
    }
    if (!m.lobAt) m.lobAt = now + BALLOON.first;
    else if (now >= m.lobAt && d <= BALLOON.far) {
      m.lob = now + BALLOON.hold;
      m.state = 'hurl';
      return { mx: 0, mz: 0, face };
    }
    // Further off than it keeps: nearer; nearer: back off; about there: still.
    const off = d - BALLOON.keep;
    if (Math.abs(off) < 0.75) return { mx: 0, mz: 0, face };
    const away = Math.sign(off);
    return { mx: (away * dx) / d, mz: (away * dz) / d, face };
  }

  // A Sky Jelly (or a Will-o'-the-Wisp: WISP) after target (JELLY):
  // floating over to right above them, up high; and when its zap is due and
  // it is over them, sinking (state 'sink', as low as m.hover says), still
  // drifting after them, only slowly, till it is down low; then still there
  // while the ground under it crackles (the ring), and the bolt comes; then
  // up again. Returns which way it goes.
  jellyMove(world, m, target, dt, now, rng, havens) {
    const S = skySpec(m.kind);
    const b = m.body;
    const dx = target.x - b.x;
    const dz = target.z - b.z;
    const d = Math.hypot(dx, dz);
    const after = d < 0.3 ? { mx: 0, mz: 0 } : { mx: dx / d, mz: dz / d };
    if (!m.sink) {
      if (!m.zapAt) m.zapAt = now + S.first;
      else if (now >= m.zapAt && d <= S.near) m.sink = now;
      if (!m.sink) return after;
    }
    m.state = 'sink';
    m.hover = S.low;
    if (m.zap) {
      // The bolt come: up it goes again, after them as ever.
      if (now >= m.zap) {
        Object.assign(m, { sink: 0, zap: 0, hover: undefined, zapAt: now + rng.range(S.every[0], S.every[1]) });
        m.state = 'chase';
      }
      return { mx: 0, mz: 0 };
    }
    // Down low enough: still, the ring on the ground under it, then the bolt.
    const base = skyBase(world, b);
    if (b.y > base + S.low + 0.25) return after;
    m.zap = now + S.ms;
    if (!inHaven(havens, b)) this.hurls.push({ monster: m, what: S.what, from: { x: b.x, y: b.y, z: b.z }, to: [{ x: b.x, y: base, z: b.z }], ms: S.ms, reach: S.reach, bumps: S.bumps });
    return { mx: 0, mz: 0 };
  }

  // A Saucer Blob (or a Falcon: FALCON) after target (SAUCER): still a
  // moment at a spot round them, then zipping off to another (state 'zip'),
  // and stopping dead there; after a few, it zips to right over them
  // instead and, still, beams the ground under it (state 'hurl', a ring for
  // ms first). Returns which way it goes and faces, as { mx, mz, face }.
  saucerMove(world, m, target, dt, now, rng, havens) {
    const S = skySpec(m.kind);
    const b = m.body;
    const face = Math.atan2(target.x - b.x, target.z - b.z);
    if (m.beam) {
      m.state = 'hurl';
      if (now >= m.beam) {
        m.beam = 0;
        m.pause = now + rng.range(S.wait[0], S.wait[1]);
      }
      return { mx: 0, mz: 0, face };
    }
    if (!m.goal) {
      if (now < (m.pause ?? 0)) return { mx: 0, mz: 0, face };
      // Off to the next spot: right over them after so many, else round them.
      m.zips ??= rng.int(S.zips[0], S.zips[1]);
      if (m.zips <= 0) {
        m.goal = { x: target.x, z: target.z, over: true, until: now + S.long };
      } else {
        m.zips--;
        // (A good way round from where it is, never a little hop.)
        const a = Math.atan2(b.x - target.x, b.z - target.z) + (rng.chance(0.5) ? 1 : -1) * rng.range(1, 2.6);
        const r = rng.range(S.ring[0], S.ring[1]);
        m.goal = { x: target.x + Math.sin(a) * r, z: target.z + Math.cos(a) * r, over: false, until: now + S.long };
      }
    }
    const gx = m.goal.x - b.x;
    const gz = m.goal.z - b.z;
    const gd = Math.hypot(gx, gz);
    // (Near enough that it would be past it by the next step counts as there.)
    if (gd >= 0.5 + Math.hypot(b.vx, b.vz) * dt && now < m.goal.until) {
      m.state = 'zip';
      return { mx: gx / gd, mz: gz / gd, face: Math.atan2(gx, gz) };
    }
    // There (or as near as it got): stopped dead, and beaming if it came to.
    const { over } = m.goal;
    m.goal = null;
    b.vx = 0;
    b.vz = 0;
    if (!over) {
      m.pause = now + rng.range(S.wait[0], S.wait[1]);
      return { mx: 0, mz: 0, face };
    }
    m.zips = rng.int(S.zips[0], S.zips[1]);
    m.beam = now + S.ms;
    m.state = 'hurl';
    if (!inHaven(havens, b)) this.hurls.push({ monster: m, what: S.what, from: { x: b.x, y: b.y, z: b.z }, to: [{ x: b.x, y: skyBase(world, b), z: b.z }], ms: S.ms, reach: S.reach, bumps: S.bumps });
    return { mx: 0, mz: 0, face };
  }

  // A boss (bosses.js) busy with one of its moves, or starting one at
  // target, whoever it is after: which way it goes this moment, as
  // { mx, mz }, with move, how (physics.js stepBody) while it charges or is
  // up in the air, and dash while it charges; or null when it is free to come
  // after them (or, with nobody to come after, to keep to its camp).
  bossMove(world, m, target, people, now, havens, sheltered, camp = null) {
    const b = m.body;
    const mv = m.move;
    // Up in the air on a stomp or a leap, keeping the speed it left with
    // until it comes down (step sees to the landing).
    if (m.slam) {
      m.state = mv?.move === 'leap' ? 'leap' : 'chase';
      return { mx: 0, mz: 0, move: { ...paceOf(m, now), airAccel: 0 } };
    }
    // Charging along the way it reared back to go, until it has gone as
    // far as the move goes (or step sees it stuck against a wall).
    if (m.dash) {
      m.state = 'charge';
      if (now < m.dash.until) return { mx: m.dash.x, mz: m.dash.z, dash: true, move: { walk: mv.speed, run: mv.speed, jump: 9, groundAccel: 120, airAccel: 120 } };
      this.moveDone(m, now);
      return null;
    }
    // Breathing fire, standing still while it lasts, burning each of the
    // people in the flames once.
    if (m.breath) {
      m.state = 'breathe';
      for (const p of people) {
        if (p.riding || p.dizzy || m.burned.has(p.id) || sheltered(p) || now < (p.safeUntil ?? 0)) continue;
        if (!inGhostFlames(b, m.yaw, p.x, p.y, p.z, mv)) continue;
        m.burned.add(p.id);
        this.burns.push({ monster: m, pid: p.id, bumps: mv.bumps, ...(mv.what ? { what: mv.what } : {}) });
      }
      if (now >= m.breath) {
        m.breath = 0;
        this.moveDone(m, now);
      }
      return { mx: 0, mz: 0 };
    }
    // Winding up, standing still (and showing it: see WINDUP_STATE); then
    // the move itself.
    if (m.windup) {
      m.state = WINDUP_STATE[mv.move];
      if (now < m.windup) return { mx: 0, mz: 0 };
      m.windup = 0;
      this.bossAct(world, m, people, now, havens, sheltered, camp);
      return { mx: 0, mz: 0, ...(m.slam ? { move: { ...paceOf(m, now), airAccel: 0 } } : {}) };
    }
    // Free: the next move, once it is due, at whoever it is after (the first
    // a moment after it starts coming after them).
    if (!target) {
      m.moveAt = 0;
      return null;
    }
    if (!m.moveAt) m.moveAt = now + this.gapOf(m) * 0.6;
    if (now < m.moveAt || !(b.onGround || b.flying)) return null;
    const next = this.nextMove(world, m, target, havens);
    if (!next) return null;
    m.move = next;
    m.windup = now + next.windup;
    m.state = WINDUP_STATE[next.move];
    m.yaw = Math.atan2(target.x - b.x, target.z - b.z);
    if (next.move === 'charge') {
      // The way it will charge, shown on the ground while it rears back.
      this.rears.push({ monster: m, yaw: m.yaw, far: next.far, ms: next.windup });
    } else if (next.move === 'leap') {
      // Where it will come down, shown there while it crouches and flies.
      const to = m.leapTo;
      this.leaps.push({ monster: m, x: to.x, y: to.y, z: to.z, reach: next.reach, ms: next.windup + to.ms });
    }
    return { mx: 0, mz: 0 };
  }

  // A boss's wind-up over: the move itself (see bossMove).
  bossAct(world, m, people, now, havens, sheltered, camp = null) {
    const b = m.body;
    const mv = m.move;
    const fair = (p) => !p.riding && !p.dizzy && !sheltered(p) && now >= (p.safeUntil ?? 0);
    if (mv.move === 'stomp') {
      // Straight up, so it comes down just where the ring said it would.
      Object.assign(b, { vx: 0, vz: 0, vy: mv.jump, onGround: false });
      m.slam = true;
    } else if (mv.move === 'leap') {
      // Up and over to where it is coming down: as fast along as gets it
      // there by the time it falls back to that height.
      const to = m.leapTo;
      const dx = to.x - b.x;
      const dz = to.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      const t = flightSecs(mv.jump, to.y - b.y) ?? 0;
      const v = t ? d / t : 0;
      Object.assign(b, { vx: (dx / d) * v, vz: (dz / d) * v, vy: mv.jump, onGround: false });
      m.slam = true;
    } else if (mv.move === 'charge') {
      m.dash = { x: Math.sin(m.yaw), z: Math.cos(m.yaw), until: now + (mv.far / mv.speed) * 1000, stuck: 0, bumps: mv.bumps };
    } else if (mv.move === 'breath') {
      m.breath = now + mv.ms;
      m.burned = new Set();
      this.fires.push(m);
    } else if (mv.move === 'puff') {
      // All round it, once: whoever is in the cloud gets a lungful.
      this.puffs.push({ monster: m, x: b.x, y: b.y, z: b.z, reach: mv.reach, what: mv.what });
      for (const p of people) {
        if (!fair(p) || Math.hypot(p.x - b.x, p.z - b.z) > mv.reach + 0.3 || Math.abs(p.y - b.y) > 2.5) continue;
        this.burns.push({ monster: m, pid: p.id, spores: true, bumps: mv.bumps, ...(mv.what ? { what: mv.what } : {}) });
      }
      this.moveDone(m, now);
    } else if (mv.move === 'hurl') {
      // One at each of the nearest few within reach (not in a safe place),
      // coming down where they stand now: they have till then to get out of
      // the way (room.js works out who it hits).
      const near = people
        .filter((p) => fair(p) && Math.abs(p.y - b.y) < 6 && Math.hypot(p.x - b.x, p.z - b.z) <= mv.far + 2 && !havens.some((h) => campDistance(h, p.x, p.z) < h.r))
        .sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))
        .slice(0, mv.count);
      if (near.length) {
        const top = b.y + b.height + 0.6;
        const to = near.map((p) => ({ x: p.x, y: p.y, z: p.z }));
        // A rain of them: more coming down round each, wherever there is ground.
        for (const p of near) {
          for (let i = 0; i < (mv.scatter ?? 0); i++) {
            const a = this.campRng.range(-Math.PI, Math.PI);
            const x = p.x + Math.sin(a) * SCATTER;
            const z = p.z + Math.cos(a) * SCATTER;
            const y = groundAt(world, x, z);
            if (y !== null && Math.abs(y - p.y) < 4 && !havens.some((h) => campDistance(h, x, z) < h.r)) to.push({ x, y, z });
          }
        }
        this.hurls.push({ monster: m, what: mv.what, from: { x: b.x, y: top, z: b.z }, to, ms: mv.ms, reach: mv.reach, bumps: mv.bumps });
      }
      this.moveDone(m, now);
    } else if (mv.move === 'call') {
      // Help comes, up out of the ground beside it, after whoever it is after.
      m.called = (m.called ?? 0) + 1;
      this.calls.push({ monster: m, x: b.x, y: b.y, z: b.z });
      for (let i = 0; i < mv.count; i++) {
        const a = m.yaw + Math.PI * (0.5 + i) + this.campRng.range(-0.4, 0.4);
        const x = b.x + Math.sin(a) * (b.radius + 1.2);
        const z = b.z + Math.cos(a) * (b.radius + 1.2);
        const y = groundAt(world, x, z);
        if (y === null || Math.abs(y - b.y) > 3 || wet(world, x, y, z)) continue;
        const helper = this.add(world, x, y, z, { camp: m.camp, kind: mv.kind });
        if (helper) Object.assign(helper, { helper: true, target: m.target });
      }
      this.moveDone(m, now);
    } else if (mv.move === 'blink') {
      const to = this.blinkSpot(world, m, mv, people.find((p) => p.id === m.target) ?? null, havens, camp);
      if (to) {
        this.blinks.push({ monster: m, from: { x: b.x, y: b.y, z: b.z }, to });
        Object.assign(b, { x: to.x, y: to.y, z: to.z, vx: 0, vy: 0, vz: 0 });
      }
      this.moveDone(m, now);
    }
  }

  // Where one blinking away from target comes back: a way off from them, as far
  // as the move says, on ground it fits (not the water, a tent or a safe place),
  // no higher or lower than they are by much, and for one of a camp, in it.
  // Null if nowhere.
  blinkSpot(world, m, mv, target, havens, camp) {
    if (!target) return null;
    const b = m.body;
    for (let tries = 0; tries < 16; tries++) {
      const a = this.campRng.range(-Math.PI, Math.PI);
      const d = this.campRng.range(mv.to[0], mv.to[1]);
      const x = FL(target.x + Math.sin(a) * d) + 0.5;
      const z = FL(target.z + Math.cos(a) * d) + 0.5;
      const y = groundAt(world, x, z);
      if (y === null || Math.abs(y - target.y) > 3 || wet(world, x, y, z) || tentAt(world, x, y, z, b.radius)) continue;
      if (camp && campDistance(camp, x, z) > camp.r - 1) continue;
      if (havens.some((h) => campDistance(h, x, z) < h.r + 1)) continue;
      if (bodyOverlapsSolid(world, { x, y, z, radius: b.radius, height: b.height })) continue;
      return { x, y, z };
    }
    return null;
  }

  // A pounce over without getting anyone: it sits dizzy a while, when a bop
  // counts TIRED_HIT times over and knocks it nowhere (see hit), and the next
  // comes a while after.
  pounceOver(m, now) {
    const pounce = pounceOf(m) ?? POUNCE;
    m.pounce = null;
    m.dazed = now + pounce.tired;
    m.tired = true;
    m.pounceAt = m.dazed + this.pounceRng.range(pounce.every[0], pounce.every[1]);
    m.body.vx *= 0.3;
    m.body.vz *= 0.3;
  }

  // A boss's move over: the next a while after (gapOf).
  moveDone(m, now) {
    m.move = null;
    m.dash = null;
    m.windup = 0;
    m.moveAt = now + this.gapOf(m);
  }

  // How long a boss waits between its moves: the crosser, the less.
  gapOf(m) {
    const gap = m.plan.gap;
    // (Sooner on the isle's higher stages: adventure.js stageGap.)
    return (gap[m.rage ?? 0] ?? gap[gap.length - 1]) * (m.gapScale ?? 1);
  }

  // The next of a boss's moves it can start at target: in turn from the one
  // after the last it did, the first it is cross enough for, with target in
  // range for it (and for a leap, somewhere to come down beside them).
  nextMove(world, m, target, havens) {
    const b = m.body;
    // (One that has called for all the help it may, or is help itself, calls no more.)
    const moves = m.plan.moves.filter((mv) => mv.from <= (m.rage ?? 0) && (mv.move !== 'call' || (!m.helper && (m.called ?? 0) < mv.most)));
    // Bopped a moment ago and slipping away (see hit): that before anything.
    if (m.slipping) {
      m.slipping = false;
      const blink = moves.find((mv) => mv.move === 'blink');
      if (blink) return blink;
    }
    const d = Math.hypot(target.x - b.x, target.z - b.z);
    for (let i = 0; i < moves.length; i++) {
      const k = (m.turn + i) % moves.length;
      const mv = moves[k];
      if (d < (mv.near ?? 0) || d > moveRange(mv)) continue;
      if (mv.move === 'leap') {
        m.leapTo = this.leapSpot(world, m, mv, target, havens);
        if (!m.leapTo) continue;
      }
      m.turn = k + 1;
      return mv;
    }
    return null;
  }

  // Where a boss leaping at target comes down: where they stand, on the
  // ground (not the water, a tree or a safe place), and not too high to
  // get up to; with how long it is in the air, in ms. Null if nowhere.
  leapSpot(world, m, mv, target, havens) {
    const y = groundAt(world, target.x, target.z);
    if (y === null || wet(world, target.x, y, target.z) || havens.some((h) => campDistance(h, target.x, target.z) < h.r + 1)) return null;
    const t = flightSecs(mv.jump, y - m.body.y);
    return t === null ? null : { x: target.x, y, z: target.z, ms: Math.round(t * 1000) };
  }

  // Where each one is, for keeping things out of it (see physics.js pushOut).
  boxes() {
    return this.list.map((m) => ({ x: m.body.x, y: m.body.y, z: m.body.z, radius: m.body.radius, height: m.body.height, key: `m${m.id}`, m }));
  }

  // Those that walked into someone, an animal or each other step back out
  // (others: boxes of the players and the animals, each with a key). Right
  // up against someone is still near enough to bump them. Those marching
  // along a tower defense road keep to it, single file.
  keepApart(world, others) {
    const boxes = this.boxes();
    const all = [...others, ...boxes];
    for (const box of boxes) {
      // (Nor one held where it is, or that never moves: a Storm Nest stays put.)
      if (box.m.march || box.m.held || kindOf(box.m.kind).still) continue;
      const { dx, dz } = pushOut(box, all.filter((o) => o !== box), box.key);
      if (!dx && !dz) continue;
      const b = box.m.body;
      shove(world, b, dx, dz);
      [box.x, box.z] = [b.x, b.z];
    }
  }

  // One marching along its way (see add): hop by hop from one cell of the
  // road to the next, until it gets to the end of it (arrived). Stuck for a
  // while, it hops on to where it was going; into the water, it is gone.
  // along: how far it has got, in cells, for the towers to pick the one
  // furthest on.
  marchOn(world, m, dt) {
    const b = m.body;
    if (b.inWater || b.inLava || b.y < 2) {
      this.remove(m.id);
      this.gone.push(m);
      return;
    }
    const way = m.march;
    let to = way[m.leg];
    while (to && Math.hypot(to.x - b.x, to.z - b.z) < 0.75) {
      m.leg++;
      m.stuck = 0;
      to = way[m.leg];
    }
    if (!to) {
      m.arrived = true;
      m.along = way.length;
      m.state = 'idle';
      return;
    }
    const dx = to.x - b.x;
    const dz = to.z - b.z;
    const d = Math.hypot(dx, dz) || 1;
    m.along = m.leg - Math.min(1, d);
    const mx = dx / d;
    const mz = dz / d;
    m.yaw = Math.atan2(mx, mz);
    m.state = 'hop';
    // A mosquito flits along above the road, the same height all the way
    // and quicker than the hop-alongs (and a Thunderhawk with it); the others
    // hop along it, or walk it, each beast at a pace of its own.
    const beast = BEASTS[m.kind];
    if (m.kind === 'mosquito' || beast?.flies) {
      b.flying = true;
      const want = to.y + MOSQUITO_HOVER.march;
      stepBody(world, b, { mx, mz, jump: b.y < want - 0.2, down: b.y > want + 0.2, run: false }, dt, { move: { fly: beast?.march ?? 3.2, flyUp: MOSQUITO_HOVER.up } });
    } else if (beast) {
      stepBody(world, b, { mx, mz, jump: !beast.walks && b.onGround, run: false }, dt, { autoJump: true, move: { walk: beast.march, run: beast.march, jump: beast.move.jump } });
    } else {
      stepBody(world, b, { mx, mz, jump: b.onGround, run: false }, dt, { autoJump: true, move: m.kind === 'king' ? KING_MARCH : MARCH });
    }
    m.stuck = Math.hypot(b.vx, b.vz) < 0.4 ? m.stuck + dt : 0;
    if (m.stuck > 3) {
      m.stuck = 0;
      Object.assign(b, { x: to.x, y: Math.max(b.y, to.y), z: to.z, vx: 0, vy: 0, vz: 0 });
    }
  }

  // Whether someone with their feet at p is landing on the one numbered id.
  landsOn(id, p) {
    const m = this.get(id);
    if (!m || m.under) return null;
    const b = m.body;
    const up = p.y - b.y;
    if (up < b.height * 0.4 || up > b.height + 1.2) return null;
    return Math.hypot(p.x - b.x, p.z - b.z) <= b.radius + LAND_PAD ? m : null;
  }

  // A bop on a blob, by the player pid standing at p: a heart off it, a hop
  // back away from them, and it comes after them, crosser and quicker, for a
  // while. power: the hearts a bop takes (more with a toy weapon), push how
  // hard it is knocked back (a King Punch's is harder; the biggest beasts hardly
  // feel it). what: what the blow was (a shop.js key, or 'fire'), for a beast it
  // is weak to. Returns { wait } (they tapped it a moment ago), or the hearts it
  // has left (0: it goes pop), with still when it took the bop sitting dizzy
  // after a pounce (twice over, and not knocked anywhere). Rattlebones' last
  // heart only knocks it into a heap, with one left: any blow on the heap pops
  // it, or up it gets again.
  hit(m, pid, p, now, power = 1, push = HIT_PUSH, what = null) {
    if (now - (m.hits.get(pid) ?? -Infinity) < HIT_MS) return { wait: true };
    m.hits.set(pid, now);
    m.hitAt = now;
    if (m.heap) {
      m.hearts = 0;
      return { hearts: 0 };
    }
    // Sitting dizzy after a pounce that missed: the bop counts twice over.
    const tired = Boolean(m.tired) && now < (m.dazed ?? 0);
    m.hearts = Math.max(0, m.hearts - power * weakTo(m.kind, what) * (tired ? TIRED_HIT : 1));
    const beast = BEASTS[m.kind];
    if (!m.hearts && beast?.rises) {
      m.hearts = 1;
      m.heap = now + beast.rises.ms;
      m.dazed = m.heap;
      m.slam = false;
      this.moveDone(m, now);
      Object.assign(m.body, { vx: 0, vz: 0 });
      return { hearts: 1 };
    }
    if (!m.hearts) return { hearts: 0 };
    // A Balloon Blob's last balloon popped: down it comes (see step), a blob
    // from now on, after whoever shot it once it is up again.
    if (m.kind === 'balloon' && !m.grounded && balloonsLeft(m.hearts) === 0) {
      Object.assign(m, { grounded: true, fall: true, lob: 0, cross: now + CROSS_MS });
      Object.assign(m.body, { flying: false, radius: MONSTER_BODY.radius, height: MONSTER_BODY.height, vx: 0, vz: 0, vy: 0, onGround: false });
      if (!m.passive) m.target = pid;
      return { hearts: m.hearts };
    }
    // A bop cuts a crouch short, and puts the next off a little. Once it has
    // sprung, though, nothing stops it: a bop then lands, but it keeps coming.
    if (m.pounce) return { hearts: m.hearts, still: true };
    if (pounceOf(m)) {
      m.crouch = 0;
      m.pounceAt = Math.max(m.pounceAt ?? 0, now + POUNCE_REARM);
    }
    // Dizzy, it takes the bop where it sits (and comes after them, cross, once
    // it is up again).
    if (tired) {
      m.cross = now + CROSS_MS;
      if (!m.passive) m.target = pid;
      return { hearts: m.hearts, still: true };
    }
    const b = m.body;
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const felt = push * staggerOf(m.kind);
    Object.assign(b, { vx: (dx / d) * felt, vz: (dz / d) * felt, vy: 4 * staggerOf(m.kind), onGround: false });
    m.yaw = Math.atan2(-dx, -dz);
    m.cross = now + CROSS_MS;
    if (!m.passive) m.target = pid;
    // A Grumble Wizard slips away a moment after a bop.
    if (beast?.slips && !m.passive) {
      m.slipping = true;
      m.moveAt = Math.min(m.moveAt || Infinity, now + beast.slips);
    }
    return { hearts: m.hearts };
  }

  // Sat down dizzy by a blow that did not pop it, for ms (a soul weapon's din, or
  // its lullaby: souls.js): whatever it was up to is over, and bops on it count
  // twice over till it is up again. Not a boss, nor one marching, one in a heap or
  // one under the ground. Says whether it was.
  daze(m, now, ms) {
    if (isBoss(m.kind) || m.march || m.heap || m.under || m.passive) return false;
    if (m.plan) this.moveDone(m, now);
    Object.assign(m, { crouch: 0, pounce: null, windup: 0, slam: false, tired: true, dazed: Math.max(m.dazed ?? 0, now + ms) });
    if (pounceOf(m)) m.pounceAt = m.dazed + POUNCE_REARM;
    return true;
  }

  // Whether someone at p can bop the one numbered id from where they stand:
  // as far as an arm reaches, and extra further with a toy weapon in it (see
  // shop.js).
  canBop(id, p, extra = 0) {
    const m = this.get(id);
    // Nobody bops Mr. Mole while he is under the ground: only his mound of
    // dirt is there, and that is not him.
    if (!m || m.under) return null;
    return bopGap(p, m.body, ARM_REACH + extra + BOP_SLACK) === null ? null : m;
  }

  // Compact numbers for the wire: [id, x, y, z, yaw, state, kind] in hundredths.
  pack() {
    return this.list.map((m) => [
      m.id,
      Math.round(m.body.x * 100),
      Math.round(m.body.y * 100),
      Math.round(m.body.z * 100),
      Math.round((wrap(m.yaw) + Math.PI) * 100),
      MONSTER_STATES.indexOf(m.state),
      MONSTER_KINDS.indexOf(m.kind),
      // Its hearts, and how many it had to start with, for the bar over it
      // (a boss's in its lair are adventure.js's instead).
      m.hearts,
      m.max ?? BLOB_HEARTS,
    ]);
  }
}

export function unpackMonster(row) {
  if (!Array.isArray(row) || row.length < 6 || !row.every(Number.isFinite)) return null;
  return { id: row[0], x: row[1] / 100, y: row[2] / 100, z: row[3] / 100, yaw: row[4] / 100 - Math.PI, state: MONSTER_STATES[row[5]] ?? 'idle', kind: MONSTER_KINDS[row[6]] ?? 'blob', hearts: row[7] ?? BLOB_HEARTS, max: Math.max(1, row[8] ?? BLOB_HEARTS) };
}

// HP, for one player: how much after a bump that counts n times over (0:
// home they go, and back to all of it), and how much comes back while
// nothing bumps them.
export function hpAfterBump(hp, n = 1) {
  return Math.max(0, hp - n * BUMP_HP);
}

export function hpBack(hp, max, sinceBumpMs) {
  if (hp >= max || sinceBumpMs < HP_BACK_MS) return hp;
  return Math.min(max, hp + HP_BACK);
}
