// A hosted island: the world and everything around it — who is here, their
// reconnect tokens, the animals, the clock and the weather, sprouts growing
// into trees, fruit growing back, crops growing on farmland (and the rain
// and water close by watering it), what the island's owner allows, the
// monsters when the owner lets them in (with everyone's HP), and on a stage
// of Adventure Isle its camps to free (see adventure.js), and on a tower
// defense island the waves of monsters and the towers (see defense.js).
//
// Transport-agnostic. The host environment (the Node server, a host's
// browser, or solo play) attaches connection objects with send(text) and
// optional close(), hands every decoded message to receive(), and calls
// tick() about ten times a second.

import { AdventureSim, cleanStage, DIZZY_MS, freeCells, HAZARD, HELP_REACH, helpHp, PORTAL_NEAR, retireCamps, stageResults } from './adventure.js';
import { ArcadeSim, gameOfBlock, keyOf, REACH } from './arcade.js';
import { BUILD_REACH, DefenseSim } from './defense.js';
import { HideSeekSim } from './hideseek.js';
import { RaceSim, raceTrack } from './race.js';
import { INN_GROUND } from './skyinn.js';
import { Lay } from './skyland.js';
import { skyCourse } from './skyrace.js';
import { SnowHost } from './snow/host.js';
import { buildHouse, escapeHouse, houseCells, houseUsed, inHouse, puzzleAt, RESET_MS, useEscape } from './escape.js';
import { GoSim, isGoBoard, REACH as GO_REACH } from './go.js';
import { BLOCK_CM, cleanKit, IslandEnv, isKit, MAX_BOTS, MAX_KITS, problems, RobotSim, startFrom } from './robokit.js';
import * as B from './blocks.js';
import { raycast } from './raycast.js';
import { trainAt } from './coaster.js';
import { CRITTER_INFO, CritterSim, FLOWERS, heldToy, isFixed, MAX_FIREFLIES, spinAt, maxCritters, mountUnder, nearestWater, NEEDS_WATER, needsRoom, busesClearOf, placeAircraft, placeBig, placeBuses, placeFlyers, placePolar, placeScooters, placeSea, placeVehicles, riderAt, seatsFor, roomFor, standHeight } from './critters.js';
import { advanceTime, DAY_MODES, isNight, isRaining, nextWeather, WEATHERS } from './env.js';
import { Rng } from './rng.js';
import { FIRE as BLAZE, Fires, strikeSpot } from './fire.js';
import { blastEdit, findsTreasure, gemBlastEdit, growEdit, REACH as TAP_REACH, validCells } from './tools.js';
import { cellHitsBody, BODY } from './physics.js';
import { applyMicro, currentMicro, decodeMicro, isEmptyMicro, MAX_MICRO, packMicro, unpackMicro, validMicro } from './micro.js';
import { lifelike, World } from './world.js';
import { editPrice, friendPrice, grownWorld, isGrow, isLand, landCount, landPrice, landProblem, MANY_AT_ONCE, PAID_KINDS, raiseColumn, seaWanted, settleSea } from './grow.js';
import { addInn, generate, hideGems, palette, SIZES } from './worldgen.js';
import { buildIsle } from './isle-maps.js';
import { ticketFits, ticketNeeded } from './isle-story.js';
import { cleanLevel } from './levels.js';
import { isPasscode, normalizePasscode } from './listing.js';
import { canRide, FIRE, hitDragon, inFlames, isWild, RIDE_BUMP_MS, RIDE_FIRE, RIDE_HEAL_MS, RIDE_HEAL_NEAR, RIDE_REST_MS, rideOf, stepDragons } from './dragon.js';
import { SPLASH_COOL_MS, VolcanoSim } from './volcano.js';
import { underTent } from './tents.js';
import { FIG_HEARTS, isMonsterGashapon, kindsOfFigures } from './gashapon.js';
import { cleanDishFood, DISH_MAX, isDish } from './dish.js';
import { BRIDGES_MAX, cleanBridgeTo, cleanIslandLook, isBridge, packBridge, unpackBridges } from './bridges.js';
import { alongOf, isSeaArch, laneUnder, lanesOf, SEA_BRIDGES_MAX, setLanes, SPAN } from './sea-bridges.js';
import { CHEST_REACH } from './treasure.js';
import { isBeast, isFakeMimic } from './beasts.js';
import { mimicAt } from './book/mimic.js';
import { BOSS_LINES } from './boss-lines.js';
import { isBoss } from './bosses.js';
import { ARM_REACH, BOP_SLACK, bopGap, BUMP_HP, GHOST_FIRE, hpAfterBump, hpBack, isHeavy, KING_PUSH, KING_REACH, kindOf, LAVA_BUMPS, maxHp, MonsterSim, SAFE_MS, SPORES, STOMP } from './monsters.js';
import { BOSS_LOOT_MS, HEART_HP, HELP_MS, Loot, lootOf, lootSpots, nodLootSpots, packLoot, TAKE_SLACK } from './loot.js';
import { CRIT_TIMES, critRoll, isSwing } from './crits.js';
import { isNote, isPiano } from './piano.js';
import { feedTank, isTank } from './fishtank.js';
import { Party } from './party.js';
import { catchStick, hangStick, powerOn, startSticks } from './sticks.js';
import { Sweets } from './sweets.js';
import { DROP_LIFE_MS, isGiftToy, SantaSim, specialSpot } from './santa.js';
import { Pieces, pieceInfo } from './special.js';
import { canFloat } from './fishing.js';
import { applyStroke, blankPicture, cleanStroke, decodePicture, encodePicture, isBlank, isPictureAt, MAX_PICTURES } from './drawing.js';
import { cleanPiece } from './song.js';
import { canWatch } from './watch.js';
import { isValidCode } from './codes.js';
import { hasPower, METEOR_FALL_MS, ROD_LOB_MS, weaponOf } from './shop.js';
import { fairShot } from './aim.js';
import { duelWorld, SoulDuel } from './nod/duel.js';
import { packBoss } from './book/bosses.js';
import { soulOf, soulWeapon } from './souls.js';
import { ASK_EVERY_MS, Trades } from './trades.js';
import { cleanChat, cleanIslandName, cleanLook, cleanName, EMOTE_KEYS, isValidName, lookHair, lookTall, NAME_MAX, PHRASES, randomIslandName, randomName, STICKERS } from './words.js';

// The most HP someone has, from the level on their look.
const hpFor = (p) => maxHp(cleanLevel(p.look?.level) || 1);

// 2: block ids take two bytes (world.js FORMAT).
export const PROTOCOL = 2;

// A player's name as sent: any name as typed, tidied, or '' for an empty,
// invisible or overlong one. (Two players of one name on an island get a
// number from uniqueName.)
function nameOf(raw) {
  const name = cleanName(raw);
  return isValidName(name) && [...name].length <= NAME_MAX ? name : '';
}
export const MAX_PLAYERS = 8;
export const EDIT_KINDS = ['build', 'pick', 'paint', 'hills', 'stamp', 'undo', 'grow', 'nature', 'water', 'door', 'scoot'];

// The last of the ways to stand, sit, work... (render/avatar.js ANIM).
const LAST_POSE = 22;
const RATE_BURST = 240;
const RATE_PER_SEC = 90;
const CELL_BURST = 16000;
const CELLS_PER_SEC = 4000;
const CRITTER_MS = 200;
// Landing on a monster marching on a tower defense island takes this many of its hearts.
const LAND_POWER = 3;
const ENV_MS = 5000;
// How long a robot let out on the island runs its program at most, and how
// long it waits where it stopped before going back to its kit (robokit.js).
const BOT_RUN_MS = 5 * 60000;
const BOT_PARK_MS = 3 * 60000;
const GROW_MS = [45000, 80000];
const REGROW_MS = [120000, 200000];
// On a volcano island, ice melts into water after this long, and water
// boils away after this (a little sparkle and it is gone, stepMelts).
const MELT_MS = [5000, 9000];
const BOIL_MS = [7000, 13000];
// Crops (blocks.js CROPS) are looked at this often, each moving on a stage
// once it has grown long enough: its crop's `stage` seconds on watered
// farmland, twice that on dry, each one a little more or less (STAGE_SPREAD)
// so that a field ripens a few at a time.
const FARM_MS = 1000;
const STAGE_SPREAD = [0.8, 1.2];
// Farmland is looked at about this often for rain falling on it (out under
// the open sky) or water close by (SOAK blocks across, a block up or down),
// which water it; watered, it dries out once DRY_MS has passed with neither.
const SOIL_MS = [3000, 6000];
const DRY_MS = [240000, 360000];
const SOAK = 2;
const SHELL_MS = 60000;
const STAR_MS = 25000;
const MAX_SHELLS = 16;
const MAX_STARS = 6;
const CHAT_KEEP = 30;
// A mining bomb (blocks.js BOMB), once placed: this long a fuse, sparking
// away, before it pops (stepBombs).
const BOMB_FUSE_MS = [2200, 2800];
// How often a waiting bomb throws its fizzing spark (stepBombs).
const BOMB_SPARK_MS = 400;
// A firework (blocks.js FIREWORK), once lit: this long a fuse, fizzing, before
// it launches (stepFireworks), then this long in the air whistling up.
const FIREWORK_FUSE_MS = [1200, 1800];
const FIREWORK_FLIGHT_MS = 1400;
// How high it climbs before it bursts, in blocks.
const FIREWORK_HEIGHT = 22;
// A Bomb Rod (shop.js bombrod) throws its little bomb this far at most, and
// its pop reaches this far round where it lands (rodBlast).
const ROD_RANGE = 5;
const ROD_BLAST = 2;
// What is thrown or called down with each of them: how far off it can land,
// how far round its pop reaches, how long it takes, and how friends are told.
const BLASTS = {
  bombrod: { range: ROD_RANGE, blast: ROD_BLAST, ms: ROD_LOB_MS, fx: 'lob' },
  meteorstaff: { range: 7, blast: weaponOf('meteorstaff').blast, ms: METEOR_FALL_MS, fx: 'meteor' },
};
// A Thunder Spear's bolt leaps from one monster to another no further off
// than this (middle to middle); and a soul weapon's wolf springs out of a swing
// the once, however many it bops.
const BOLT_LEAP = 5;
const WOLF_MS = 300;
// How many of someone's last swings the island keeps, critical or not, for the
// bops of each (an arrow, or an aimed shot, can land after the next swing has gone).
const SWINGS_KEPT = 4;
// What someone has come by of soul weapons is told no oftener than this. A part
// comes out of a chest (a golden one, or very rarely a wooden one) opened no
// longer ago than that (PART_OPENED_MS), and nothing touches them for a while as
// they look at it.
const SOUL_NEWS_MS = 1500;
const PART_SAFE_MS = 10000;
// On a stage of Melody Isle (gig/), how much of a bump each note missed in
// the boss's song is, and how long someone out of HP sits out.
const GIG_MISS_BUMP = 0.25;
const GIG_DIZZY_MS = 4000;
const PART_OPENED_MS = 12000;
// Whether a blow of a weapon that writes THE END (souls.js end: Fable's) left a
// monster so few hearts that it is popped there and then: no more than the blow
// took. (Not one that rises again from a heap, as a beast may.)
const writesEnd = (weapon, m, hit, blow) => Boolean(weapon?.end) && hit.hearts > 0 && !m.heap && hit.hearts <= blow;
// Talking: a few at once, then about one a second.
const TALK_BURST = 5;
const TALK_PER_SEC = 1;
const KEEP_PLAYERS = 64;
// Wrong passcodes, for the whole island (anyone can try from anywhere): a
// few at once, then one every ten seconds, so four numbers take days to guess.
const GUESS_BURST = 5;
const GUESS_EVERY_MS = 10000;
// Passes the owner gives with invitations: each lets one new visitor in
// without the passcode, within this long.
const PASS_MS = 30 * 60000;
const MAX_PASSES = 16;
// How many pages may see the island at once from the far ends of its sea
// bridges (peek), at most.
const MAX_PEEKS = 24;
// King Grumble's stomp: who it knocks over is worked out this long after he
// lands, so that a jump only just reaching the host still counts; anyone
// in the air within this long of then is missed.
const STOMP_SETTLE_MS = 250;
const AIR_GRACE_MS = 500;
// Something a boss threw (bosses.js hurl) hits whoever is this near level
// with where it comes down, as well as within its reach.
const HURL_HIGH = 2.5;

export function randomToken() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function defaultSettings() {
  return { build: 'everyone', locked: false, day: 'cycle', monsters: false };
}

function cleanSettings(raw, base = defaultSettings()) {
  return {
    build: raw?.build === 'host' || raw?.build === 'everyone' ? raw.build : base.build,
    locked: typeof raw?.locked === 'boolean' ? raw.locked : base.locked,
    day: DAY_MODES.includes(raw?.day) ? raw.day : base.day,
    monsters: typeof raw?.monsters === 'boolean' ? raw.monsters : base.monsters,
  };
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

// A fun park ride's seats (0 on), the nearest to someone standing at s
// first, where they are on it now: the cabin at the bottom of a Ferris
// wheel, the horse going by on a merry-go-round.
function nearestSeats(c, s) {
  const ms = Date.now();
  const spin = spinAt(c.type, ms);
  const far = (i) => {
    const at = riderAt(c.type, { x: c.x, y: c.y, z: c.z, yaw: c.yaw, spin, ms }, i + 1);
    return Math.hypot(at.x - s[0], at.y - s[1], at.z - s[2]);
  };
  return c.passengers.map((_, i) => [i, far(i)]).sort((a, b) => a[1] - b[1]).map(([i]) => i);
}

// Who a logged-in player is, as their pages tell an island (see main.js).
export const isWho = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);

// Who throws the isle's hazards on the way (adventure.js stepHazards): nobody,
// as far as a bump of one is told (id 0).
const HAZARD_THROWER = { id: 0, kind: 'blob', plan: null, body: { x: 0, y: 0, z: 0 } };
// One player may start a new game of the isle at most this often (isleOp).
const ISLE_NEW_MS = 10000;
// The tickets a page says it holds, to the episodes of the isle's story after
// the first (isle-story.js ticketsHeld): the episodes of them, a few at most.
// Every page says, if only that it holds none; one that says nothing at all is
// from before there were tickets, and may hold one once it is reloaded.
const ticketsSaid = (list) => (Array.isArray(list) ? list.filter((n) => Number.isInteger(n) && n >= 2 && n <= 99).slice(0, 16) : []);
const ticketsNotSaid = 'Kids World has been updated! Reload the page to come to this island.';
// Which episode of the isle's story a new game is asked for (isle-story.js):
// a small whole number, or the first.
const episodeAsked = (n) => (Number.isInteger(n) && n >= 1 && n <= 99 ? n : 1);

export class Room {
  // Either { theme, size, name, seed, defense } for a brand-new island, or
  // { save }. shared: an island everybody owns, so nobody becomes its owner,
  // and its toy box stays shut: nobody builds on it or brings anything to
  // it. Adventure Isle is one, made with adventure on too (shared and
  // adventure: a stage of the isle, server/adventure.js): stage, which one,
  // and journey, how many times round its story this is. soul: whose, for a duel
  // with the soul of a soul weapon (nod/duel.js), and nothing else.
  constructor({ code = '', theme = 'sunny', size = 'small', name = '', seed = 0, adventure = false, defense = false, save = null, settings = null, stage = 1, journey = 1, shared = false, soul = null, fleeting = false, now = () => Date.now(), log = () => {}, random = Math.random } = {}) {
    this.code = code;
    // Kept nowhere: gone for good a while after everyone has left it (the
    // dedicated server's islands, server/server.js).
    this.fleeting = fleeting === true;
    this.now = now;
    this.log = log;
    this.random = random;
    this.stage = cleanStage(stage);
    // How many times round the isle's story this is (server/adventure.js).
    this.journey = Number.isInteger(journey) && journey >= 1 ? Math.min(journey, 9999) : 1;
    const duel = soulOf(soul);
    this.shared = shared === true || Boolean(duel);
    this.clients = new Map();
    this.tokens = new Map();
    this.players = new Map();
    this.kicked = new Set();
    this.chat = [];
    this.nextPid = 1;
    this.host = 0;
    this.reservedHost = 0;
    // An island owned by one login (whoever keeps it sets this, as the CTB
    // island's keeper does): only a player whose page says it is that login
    // (isWho, the hash every page of a login sends) is ever its owner, and
    // with them away it has none. '' for an island like any other.
    this.ownerWho = '';
    this.growth = new Map();
    this.regrow = new Map();
    // The crops growing and the farmland they grow in (see farm), by cell.
    this.crops = new Map();
    this.soil = new Map();
    // The pictures on the island's drawing boards (drawing.js), by cell:
    // { x, y, z, px }. Saved with the island.
    this.drawings = new Map();
    // The robots and programs at the island's robot kits (robokit.js), by
    // cell: { x, y, z, kit }. Saved with the island.
    this.kits = new Map();
    // The food set on the island's dishes (dish.js), by cell: { x, y, z,
    // food: [key, ...] }. Saved with the island.
    this.dishes = new Map();
    // The special bricks and dreamcatchers put down on the island
    // (special.js), and whose each is. Saved with the island.
    this.pieces = new Pieces();
    // Where the island's bridge gates lead (bridges.js), by cell: { x, y,
    // z, to: { code, name, theme } }. Saved with the island.
    this.bridges = new Map();
    // The robots let out of their kits, driving on the island, by their
    // kit's cell: { k, at, sim, env, since, stopped }. Never saved.
    this.bots = new Map();
    // What the computers on some desks show (whoever keeps the island sets
    // this, as the CTB island's office does with its workers' real work):
    // [{ x, y, z, name, issue, doing, steps, since }], or null for none.
    this.screens = null;
    this.counts = { shells: 0, stars: 0 };
    // On a Grow Island (grow.js), every coin anyone has spent on it all told:
    // its land, everything put down on it and every friend brought, less
    // what Undo gave back. Saved with the island, and everyone sees it.
    this.spent = 0;
    this.encoded = null;
    this.onUpdate = null;
    this.closed = false;
    // The owner's passcode, which new visitors type to come in, or ''.
    this.passcode = '';
    // Invitations' passes, and until when each is good (see givePass).
    this.passes = new Map();
    const t = now();
    this.guesses = { left: GUESS_BURST, at: t };
    this.lastTick = t;
    this.critterSentAt = 0;
    this.envSentAt = t;
    this.shellAt = t + SHELL_MS;
    this.starAt = t + STAR_MS;
    this.farmAt = t + FARM_MS;
    this.farmedAt = t;
    // The camps to free, on Adventure Isle (adventure.js), and the stomps
    // and leaps still to work out (see stepMonsters).
    this.adventure = null;
    this.advSent = '';
    this.stomps = [];
    // And the things the bosses threw, still in the air (see stepBossMoves).
    this.thrown = [];
    // The snow of a Real Snow Island, and whatever is made of it (snow/host.js).
    this.snow = null;
    // The road, the towers and the waves, on a tower defense island (defense.js).
    this.defense = null;
    this.defSent = '';
    // The owner's song (song.js), in its pieces as they came, or null. Never
    // saved: it is the owner's page that keeps it and plays it again.
    this.song = null;
    // The games going at the island's arcade machines (arcade.js), by their
    // machines' cells. Never saved either: an island opened again starts
    // with none.
    this.arcade = null;
    this.arcSent = '';
    // A round of hide and seek (hideseek.js), never saved either.
    this.hideseek = new HideSeekSim();
    this.hsSent = '';
    // The games of Go at the island's Go boards (go.js), never saved either.
    this.go = new GoSim();
    this.goSent = '';
    // Parts of soul weapons being traded on the isle (trades.js), never saved either.
    this.trades = new Trades();
    // The fireflies out tonight (their critter ids), and whether it is night
    // as far as they are concerned. Never saved: they come out again at dusk.
    this.fireflies = [];
    this.firefliesNight = null;

    if (save) {
      this.loadSave(save);
    } else {
      const s = seed >>> 0 || Math.floor(random() * 2 ** 31) + 1;
      const islandName = cleanIslandName(name) || randomIslandName(theme, random);
      const duelled = duel ? { world: duelWorld(duel.key, s), critters: [] } : null;
      // The shared isle, Adventure Isle, is the map of its stage's chapter
      // of the story (isle-maps.js), not a random island.
      const isle = this.shared && adventure;
      const made = duelled ?? (isle ? buildIsle({ stage: this.stage, seed: s, journey: this.journey }) : generate({ seed: s, theme, size, name: islandName, defense }));
      if (isle || duel) made.world.name = duel ? `The soul of ${duel.name}` : islandName;
      this.world = made.world;
      this.critters = new CritterSim(s ^ 0x5bd1e995);
      this.keepRacers();
      this.critters.max = maxCritters(this.world);
      // (On a chapter of the isle told in challenges, its own animals first —
      // its monkeys, its lost chicks, Jinx — so there is always room for them.)
      if (isle) {
        this.adventure = new AdventureSim({ camps: made.camps, stage: this.stage, journey: this.journey, gates: made.gates, chestSpots: made.chestSpots, quests: made.quests, hub: made.hub, battles: made.battles, roads: made.roads, world: this.world }, s ^ 0x510e527f);
        this.adventure.setup(this.world, this.critters);
      }
      if (duel) this.adventure = new SoulDuel(duel.key, s);
      for (const c of made.critters) this.critters.add(c.type, c.x, c.y, c.z, null, c.yaw);
      this.settings = cleanSettings(settings);
      this.env = { time: 0.3, weather: 'clear', left: 240 };
      this.snow = SnowHost.of(this.world, { wild: made.snow });
      if (this.snow) this.env.weather = 'snow';
      this.rng = new Rng(s ^ 0x27d4eb2d);
      if (made.defense) this.defense = new DefenseSim(made.defense, s ^ 0x2b992ddf);
    }
    // Never saved: an island opened again starts without any.
    this.monsters = new MonsterSim((this.world.seed ^ 0x7f4a7c15 ^ (t | 0)) >>> 0);
    this.monstersSent = false;
    // What popped monsters dropped, lying about (loot.js): never saved either.
    this.loot = new Loot((this.world.seed ^ 0x1b873593 ^ (t | 0)) >>> 0);
    // Which swings land as critical hits (crits.js): luck drawn for nothing
    // else, so that nothing else on the island goes another way for it.
    this.critRng = new Rng((this.world.seed ^ 0x2545f491 ^ (t | 0)) >>> 0);
    this.arcade = new ArcadeSim((this.world.seed ^ 0x5a7d3b1f ^ (t | 0)) >>> 0);
    this.party = new Party();
    this.sweets = new Sweets();
    // Santa Claus, who drops in all through December (santa.js), but not on
    // the shared isle. Never saved, and his luck drawn for nothing else.
    this.santa = this.shared ? null : new SantaSim((this.world.seed ^ 0x53616e74 ^ (t | 0)) >>> 0);
    this.hookWorld();
  }

  // ------------------------------------------------ the world

  // Where a Dragon Race Island's dragons wait, sleep and eat.
  keepRacers() {
    const course = skyCourse(this.world);
    Object.assign(this.critters, { perches: course?.perches ?? null, inn: course?.inn ?? null });
  }

  hookWorld() {
    const w = this.world;
    this.counts = { shells: 0, stars: 0 };
    this.growth.clear();
    this.crops.clear();
    this.soil.clear();
    // On a volcano island, water brought to it boils away and ice melts into
    // water that boils away in turn (stepMelts, each tick): what the heat
    // has left to do, by the cell it will do it to.
    this.melts = new Map();
    // Mining bombs placed, by the cell they sit in: the cell, who placed one
    // there, and when it pops (stepBombs).
    this.bombs = new Map();
    // Fireworks put down (blocks.js FIREWORK): unlit ones sit where they are
    // until someone lights them by a tap (lightFirework), and lit ones fly
    // from their fuse to their burst (stepFireworks).
    this.fireworks = new Map();
    // The volcano island's eruptions (shared/volcano.js): never saved, so an
    // island opened again starts quietly, and the bombs in the air now.
    // Not on Adventure Isle, though its Ember Mountain is a volcano: its
    // stages are laid out and balanced as they are (isle-story.js).
    this.volcano = this.shared ? null : new VolcanoSim(w, () => this.rng.next());
    this.lavaBombs = [];
    // The Bomb Rod's little bombs in the air: where each will land, and when.
    this.rodBombs = [];
    // Fires lightning has started (stepStorm), never saved; and when the
    // next strike comes, in a storm. Their own draws, so the weather goes
    // on as before.
    const fireRng = new Rng((w.seed ^ 0x6c8e9cf5) >>> 0);
    this.fires = new Fires(w, () => fireRng.next());
    this.strikeAt = 0;
    const volcano = w.theme === 'volcano';
    for (let x = 0; x < w.W; x++) {
      for (let z = 0; z < w.D; z++) {
        for (let y = 1; y < w.H; y++) {
          const id = w.blocks[w.index(x, y, z)];
          if (id === B.AIR) continue;
          if (id === B.SHELL) this.counts.shells++;
          else if (id === B.STAR_PIECE) this.counts.stars++;
          else if (B.block(id).grows) this.growth.set(w.index(x, y, z), this.now() + this.between(GROW_MS));
          else if (B.CROP_OF[id]) this.planted(x, y, z, id);
          else if (B.SOIL[id]) this.tilled(x, y, z, id);
          // A mining bomb saved before it popped: its fuse burns again, the
          // jewels it shakes loose going to nobody (who laid it is not known).
          else if (id === B.BOMB) this.bombs.set(w.index(x, y, z), { x, y, z, by: 0, at: this.now() + this.between(BOMB_FUSE_MS), next: this.now() });
          else if (volcano && id === B.WATER) this.melts.set(w.index(x, y, z), { x, y, z, at: this.now() + this.between(BOIL_MS), to: B.AIR });
          else if (volcano && id === B.ICE) this.melts.set(w.index(x, y, z), { x, y, z, at: this.now() + this.between(MELT_MS), to: B.WATER });
        }
      }
    }
    w.onSet = (x, y, z, before, after) => {
      this.encoded = null;
      this.snow?.snow.blockSet(x, y, z, after, before);
      const k = w.index(x, y, z);
      if (before === B.SHELL) this.counts.shells--;
      if (after === B.SHELL) this.counts.shells++;
      if (before === B.STAR_PIECE) this.counts.stars--;
      if (after === B.STAR_PIECE) this.counts.stars++;
      if (B.block(after).grows) this.growth.set(k, this.now() + this.between(GROW_MS));
      else if (B.block(before).grows) this.growth.delete(k);
      if (B.FRUIT_ITEMS.includes(before) && after === B.AIR) this.regrow.set(k, { id: before, at: this.now() + this.between(REGROW_MS), x, y, z });
      if (B.FRUIT_ITEMS.includes(after)) this.regrow.delete(k);
      // A crop planted, picked, or on a stage (which starts it growing
      // afresh), and farmland turned over, watered or dried out.
      if (B.CROP_OF[after]) this.planted(x, y, z, after);
      else if (B.CROP_OF[before]) this.crops.delete(k);
      if (B.SOIL[after]) this.tilled(x, y, z, after);
      else if (B.SOIL[before]) this.soil.delete(k);
      // A drawing board or a picture frame picked up (or painted over): its
      // picture goes with it.
      if (isPictureAt(before) && !isPictureAt(after)) this.drawings.delete(k);
      // A robot kit picked up takes its robot and program with it.
      if (isKit(before) && !isKit(after) && this.kits.delete(k)) this.broadcast({ t: 'kit', at: [x, y, z], kit: null });
      if (isKit(before) && !isKit(after)) this.botHome(k);
      // A dish picked up (or painted over): what is on it goes with it.
      if (isDish(before) && !isDish(after) && this.dishes.delete(k)) this.sendDishes();
      // A special brick or a dreamcatcher put down is whose hand it was in;
      // taken away, whatever took it, it goes back to them (givePieces).
      this.pieces.changed(k, x, y, z, before, after, this.placer ?? 0);
      // A bridge gate picked up (or built over): its bridge goes with it.
      // (A sea bridge's arch too, and the bridge on past the edge with it.)
      if (isBridge(before) && !isBridge(after) && this.bridges.delete(k)) this.broadcast({ t: 'bridge', at: [x, y, z], to: null });
      if (isSeaArch(before) || isSeaArch(after)) this.lanes();
      // An arcade machine picked up (or painted over): its game goes with it.
      if (gameOfBlock(before) && !gameOfBlock(after)) this.arcadeGone(x, y, z);
      // A Go board picked up: its game goes with it.
      if (isGoBoard(before) && !isGoBoard(after) && this.go.removeAt(x, y, z)) this.sendGo();
      // A mining bomb placed starts its fuse, and one taken away (picked up,
      // or built over) stops it.
      if (after === B.BOMB) this.bombs.set(k, { x, y, z, by: this.placer ?? 0, at: this.now() + this.between(BOMB_FUSE_MS), next: this.now() });
      else if (before === B.BOMB) this.bombs.delete(k);
      // A firework taken away (picked up, undone, or built over) goes with
      // its block, so undo of an unlit one leaves nothing to rise. One put
      // down waits unlit until someone lights it (lightFirework); when it
      // launches, the entry is dropped first and the flight told, so it does
      // not matter that the block goes a moment later.
      if (before === B.FIREWORK && after !== B.FIREWORK) this.fireworks.delete(k);
      // Water or ice put down on a volcano island is not there to stay.
      if (volcano) {
        if (after === B.WATER) this.melts.set(k, { x, y, z, at: this.now() + this.between(BOIL_MS), to: B.AIR });
        else if (after === B.ICE) this.melts.set(k, { x, y, z, at: this.now() + this.between(MELT_MS), to: B.WATER });
        else this.melts.delete(k);
      }
    };
  }

  between([lo, hi]) {
    return lo + (hi - lo) * this.random();
  }

  encodedBlocks() {
    this.encoded ??= this.world.encode();
    return this.encoded;
  }

  // ------------------------------------------------ connections

  attach(conn) {
    this.clients.set(conn, { pid: 0, token: '', budget: RATE_BURST, cells: CELL_BURST, talk: TALK_BURST, at: this.now(), talkAt: this.now() });
  }

  detach(conn) {
    const c = this.clients.get(conn);
    if (!c) return;
    this.clients.delete(conn);
    if (c.pid) this.leave(c.pid);
  }

  get online() {
    let n = 0;
    for (const c of this.clients.values()) if (c.pid) n++;
    return n;
  }

  connected(pid) {
    for (const c of this.clients.values()) if (c.pid === pid) return true;
    return false;
  }

  onlinePlayers() {
    return [...this.players.values()].filter((p) => p.online);
  }

  leave(pid) {
    const p = this.players.get(pid);
    if (!p || this.connected(pid)) return;
    this.unride(pid);
    this.unhoop(pid);
    if (this.arcade.left(pid)) this.sendArcade();
    if (this.go.left(pid)) this.sendGo();
    this.hideSeekLeft(pid);
    this.raceLeft(pid);
    const trade = this.trades.left(pid);
    if (trade) this.tradeOver(trade, { gone: pid });
    p.online = false;
    p.hold = null;
    this.broadcast({ t: 'left', pid });
    if (this.host === pid) this.passHost();
    this.changed();
  }

  passHost() {
    // An island owned by one login has no owner while they are away.
    if (this.ownerWho) {
      this.host = 0;
      this.broadcast({ t: 'host', pid: 0 });
      return;
    }
    const next = this.onlinePlayers().sort((a, b) => a.id - b.id)[0];
    if (!next) return;
    this.host = next.id;
    this.broadcast({ t: 'host', pid: next.id });
    this.tellHost();
    this.dropHalfSong();
  }

  // A song the owner was still sending when someone else became the owner
  // never finishes coming: it goes, and the island music comes back.
  dropHalfSong() {
    // (Its parts are holes until they come, which every() would skip.)
    if (!this.song?.parts.includes(undefined)) return;
    this.song = null;
    this.broadcast({ t: 'song', off: true });
  }

  // Everything of the song that has come so far, for a newcomer.
  sendSong(conn) {
    const s = this.song;
    if (!s) return;
    s.parts.forEach((data, i) => data !== undefined && this.sendTo(conn, { t: 'song', id: s.id, name: s.name, i, n: s.n, data }));
  }

  // ------------------------------------------------ messages

  receive(conn, msg) {
    const c = this.clients.get(conn);
    if (!c || !msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    if (!this.allow(c)) return;
    try {
      if (conn.watchOnly && !c.watch && msg.t !== 'watch' && msg.t !== 'ping') {
        // A page connected only for the admin page to watch it (net.js):
        // nobody else comes in that way.
        this.sendTo(conn, { t: 'error', code: 'locked', text: 'This island is not open to visitors right now.' });
      } else if (c.watch) {
        // Watching unseen (watch.js): only its pings, and its goodbye; and,
        // seeing it from the far end of a sea bridge (peek), walking over
        // the middle onto it: in as anyone comes in, or, not let in, still
        // seeing it.
        if (msg.t === 'ping') this.sendTo(conn, { t: 'pong' });
        else if (msg.t === 'leave') {
          this.clients.delete(conn);
          conn.close?.();
        } else if (msg.t === 'join' && c.peek) {
          const from = c.peek;
          c.watch = false;
          c.peek = '';
          this.join(conn, c, { ...msg, from });
          if (!c.pid) {
            c.watch = true;
            c.peek = from;
          }
        }
      } else if (!c.pid) {
        if (msg.t === 'join') this.join(conn, c, msg);
        else if (msg.t === 'watch') this.watch(conn, c, msg);
        else if (msg.t === 'peek') this.peek(conn, c, msg);
        else if (msg.t === 'ping') this.sendTo(conn, { t: 'pong' });
      } else {
        this.handle(conn, c, msg);
      }
    } catch (error) {
      this.log(error);
      this.sendTo(conn, { t: 'notice', text: 'Oops, the island got a little muddled. Try that again!' });
    }
  }

  allow(c) {
    const now = this.now();
    const secs = Math.max(0, (now - c.at) / 1000);
    c.budget = Math.min(RATE_BURST, c.budget + secs * RATE_PER_SEC);
    c.cells = Math.min(CELL_BURST, c.cells + secs * CELLS_PER_SEC);
    c.at = now;
    if (c.budget < 1) return false;
    c.budget -= 1;
    return true;
  }

  handle(conn, c, msg) {
    const pid = c.pid;
    const p = this.players.get(pid);
    switch (msg.t) {
      case 'm':
        this.move(conn, p, msg.s);
        break;
      case 'edit':
        this.edit(conn, c, p, msg);
        break;
      case 'douse':
        this.douse(p, msg);
        break;
      case 'land':
        this.landOp(conn, p, msg);
        break;
      case 'say':
        this.say(conn, c, p, msg);
        break;
      case 'emote':
        if (EMOTE_KEYS.includes(msg.e)) this.broadcast({ t: 'emote', pid, e: msg.e });
        break;
      // A boss on the isle starting to say its first words, as someone there
      // sees it (boss-voice.js): everyone else near it sees it say them too.
      case 'bossays':
        if (this.adventure && typeof msg.who === 'string' && Object.hasOwn(BOSS_LINES, msg.who) && msg.when === 'before' && typeof msg.where === 'string' && msg.where.length <= 12) this.broadcast({ t: 'bossays', who: msg.who, when: msg.when, where: msg.where, by: pid }, conn);
        break;
      // A hula hoop spun round the waist (critters.js hoop), and dropped:
      // everyone's copy of the island draws the hoop at their friend's waist,
      // swinging their hips, until it drops. The hoop itself stays where it
      // was put down on the ground, so nothing more needs saying. A jump rope
      // taken up in the hands (critters.js rope) goes the same way.
      case 'hoop': {
        const c = this.critters.get(msg.id);
        if (!c || !heldToy(c.type)) break;
        if (msg.op === 'spin') {
          // Only a hoop nobody else is spinning, lying beside you, and only
          // one at a time: it goes round with you (critters.js) until it
          // drops, a hoop by itself at the latest when its time is up (a
          // rope goes on for as long as you keep hopping over it).
          if ((c.hooper && c.hooper !== pid) || Math.hypot(c.x - p.s[0], c.z - p.s[2]) > 3 || Math.abs(c.y - p.s[1]) > 2) break;
          this.unhoop(pid);
          const spin = CRITTER_INFO[c.type].hoop;
          Object.assign(c, { hooper: pid, state: 'hoop', hoopUntil: spin ? this.now() + (spin.spin + spin.wobble + 2) * 1000 : Infinity });
          this.broadcast({ t: 'hoop', op: 'spin', id: c.id, pid });
        } else if (msg.op === 'drop' && c.hooper === pid) {
          this.unhoop(pid);
        }
        break;
      }
      // A swing at a monster (the 👊 button), for friends to see it start as
      // it does: the bop it lands comes a moment later. A King Punch (a bare
      // fist held to charge) says so, for friends to see the shockwave. Its
      // number (msg.n) is for the bops it lands, a critical hit or not.
      case 'swing':
        this.broadcast({ t: 'swing', pid, king: msg.king === true ? true : undefined }, conn);
        this.swung(p, msg.n);
        break;
      // A King Punch charging (a bare fist held down), or let go: friends see
      // the fist glow.
      case 'charge':
        this.broadcast({ t: 'charge', pid, on: msg.on === true }, conn);
        break;
      // A key played on a piano (piano.js), by someone standing at it, for
      // everyone else to hear from there.
      case 'piano':
        if (!isNote(msg.n) || !Array.isArray(msg.at) || !msg.at.every(Number.isInteger)) break;
        if (!isPiano(this.world.get(...msg.at))) break;
        if (Math.hypot(p.s[0] - msg.at[0] - 0.5, p.s[2] - msg.at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - msg.at[1]) > 4) break;
        this.broadcast({ t: 'piano', pid, n: msg.n, at: msg.at }, conn);
        break;
      // A pinch of fish food on a tank or a bowl (fishtank.js), for everyone
      // else to see the flakes and the fish dart over. Too soon after the
      // last pinch, only the feeder is told the fish are full.
      case 'fish': {
        if (!Array.isArray(msg.at) || !msg.at.every(Number.isInteger)) break;
        if (!isTank(this.world.get(...msg.at))) break;
        if (Math.hypot(p.s[0] - msg.at[0] - 0.5, p.s[2] - msg.at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - msg.at[1]) > 4) break;
        const fed = feedTank({ x: msg.at[0], y: msg.at[1], z: msg.at[2], key: keyOf(...msg.at) }, (this.fedFish ??= new Map()), this.now());
        if (fed.full) this.sendTo(conn, { t: 'notice', text: 'The fish are full — they will be hungry again in a little while.', level: 'info' });
        else this.broadcast({ t: 'fish', pid, at: msg.at });
        break;
      }
      // Someone at a birthday party (party.js) sang to a cake, blew it out or
      // had a slice, opened a present or popped a balloon, for everyone to see.
      case 'party': {
        if (!Array.isArray(msg.at) || msg.at.length !== 3 || !msg.at.every(Number.isInteger)) break;
        if (Math.hypot(p.s[0] - msg.at[0] - 0.5, p.s[2] - msg.at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - msg.at[1]) > 4) break;
        const news = this.party.tap(this.world.get(...msg.at), keyOf(...msg.at), this.now(), () => this.rng.next());
        if (news) this.broadcast({ t: 'party', pid, at: msg.at, ...news });
        break;
      }
      // Someone beside a real sweet (sweets.js) had a piece of it, for everyone
      // to see it gone.
      case 'sweet': {
        if (!Array.isArray(msg.at) || msg.at.length !== 3 || !msg.at.every(Number.isInteger)) break;
        if (Math.hypot(p.s[0] - msg.at[0] - 0.5, p.s[2] - msg.at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - msg.at[1]) > 4) break;
        const news = this.sweets.tap(this.world.get(...msg.at), keyOf(...msg.at), this.now());
        if (news) this.broadcast({ t: 'sweet', pid, at: msg.at, ...news });
        break;
      }
      // Santa (santa.js) asked for a present by someone standing by him: theirs,
      // once a visit, the toy in it picked by their page (which knows the toys
      // they have already, and whether they had the special one yet: special is
      // where that one is set down), for everyone to see it opened.
      case 'santa': {
        const at = { x: p.s[0], y: p.s[1], z: p.s[2] };
        if (!isGiftToy(msg.toy) || !this.santa?.give(pid, at, this.now())) break;
        const special = specialSpot(msg.special, at);
        // (What else is in it, special.js giftPiece: not in the very special one.)
        const piece = !special && typeof msg.piece === 'string' && pieceInfo(msg.piece) ? msg.piece : null;
        this.broadcast({ t: 'santa', op: 'gift', pid, toy: msg.toy, ...(special ? { special } : {}), ...(piece ? { piece } : {}) });
        break;
      }
      // A fishing line (fishing.js) cast onto the water, a fish hooked, how
      // the fight goes, the catch landed, and the line reeled in: everyone
      // else sees the line out from the caster's rod to the bobber, the fish
      // fighting on it and what comes up. What was caught goes into the
      // caster's own basket, as a pearl from a clam does.
      case 'rod': {
        const word = (v) => (typeof v === 'string' && /^[a-z]{0,16}$/.test(v) ? v : '');
        const part = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, +v.toFixed(2))) : 0);
        const cm = (v) => (Number.isInteger(v) ? Math.max(0, Math.min(99, v)) : 0);
        if (msg.op === 'cast') {
          if (canFloat(this.world, msg.at, p.s)) this.broadcast({ t: 'rod', pid, op: 'cast', at: msg.at, fish: word(msg.fish), cm: cm(msg.cm) }, conn);
        } else if (msg.op === 'fish') this.broadcast({ t: 'rod', pid, op: 'fish', fish: word(msg.fish), cm: cm(msg.cm) }, conn);
        else if (msg.op === 'hook') this.broadcast({ t: 'rod', pid, op: 'hook' }, conn);
        else if (msg.op === 'pull') this.broadcast({ t: 'rod', pid, op: 'pull', p: part(msg.p), pull: part(msg.pull) }, conn);
        else if (msg.op === 'land') this.broadcast({ t: 'rod', pid, op: 'land', caught: word(msg.caught), cm: cm(msg.cm) }, conn);
        else if (msg.op === 'reel') this.broadcast({ t: 'rod', pid, op: 'reel', caught: word(msg.caught), lost: msg.lost === true }, conn);
        break;
      }
      case 'mallow': {
        const part = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(9, +v.toFixed(2))) : 0);
        const ops = ['hold', 'brown', 'eat', 'burn', 'drop'];
        if (ops.includes(msg.op) && (msg.op !== 'hold' || (Array.isArray(msg.at) && msg.at.every(Number.isInteger)))) this.broadcast({ t: 'mallow', pid, op: msg.op, at: msg.at, p: part(msg.p) }, conn);
        break;
      }
      case 'micro':
        this.microOp(conn, c, p, msg);
        break;
      case 'snow':
        this.snowActs(conn, p, msg);
        break;
      case 'draw':
        this.draw(conn, p, msg);
        break;
      case 'dish':
        this.dish(conn, p, msg);
        break;
      case 'bridge':
        this.bridgeTo(conn, p, msg);
        break;
      case 'cross':
        this.crossed(conn, p, msg);
        break;
      case 'kit':
        this.kit(conn, p, msg);
        break;
      case 'kitrun':
        this.kitRun(conn, p, msg);
        break;
      case 'look': {
        // A new look, and a new name with it when one comes (🎨 Change me while here).
        p.look = cleanLook(msg.look, this.random);
        this.levelHp(p);
        const name = nameOf(msg.name);
        if (name) p.name = this.uniqueName(name, p.id);
        this.broadcast({ t: 'look', pid, look: p.look, name: p.name });
        this.changed();
        break;
      }
      // The monster figures someone has in My collection (shared/gashapon.js):
      // kept by the island on them, for the bop bonus of owning the one they
      // are bopping (bop). Their page says which each time it changes, as it
      // does their look — nobody else needs to know.
      case 'figures': {
        const kinds = kindsOfFigures(msg.keys);
        if (p.figs && kinds.join() === p.figs.join()) break;
        p.figs = kinds;
        break;
      }
      case 'critter':
        this.critterOp(conn, p, msg);
        break;
      case 'pet':
        this.petOp(p, msg);
        break;
      case 'bop':
        this.bop(p, msg);
        break;
      // A shot of an aimed weapon (shop.js aim) fired, for friends to see it
      // fly (aim.js); and one that hit a monster, as the shooter's page saw it.
      case 'fling':
        this.fling(conn, p, msg);
        break;
      case 'shot':
        this.shot(p, msg);
        break;
      // What a popped monster dropped, walked up to: picked up (loot.js).
      case 'loot':
        this.takeLoot(p, msg);
        break;
      // A Bomb Rod's throw (shop.js bombrod): the bomb lands where the thrower
      // faces, a few steps off, and pops at once.
      case 'bomb':
        this.rodBlast(p, msg);
        break;
      // A firework tapped or swung at to light it (blocks.js FIREWORK): its
      // fuse fizzles for everyone, then up it goes to burst over the island
      // (lightFirework, stepFireworks).
      case 'firework':
        this.lightFirework(p, msg);
        break;
      case 'potion':
        this.drank(p);
        break;
      case 'host':
        this.hostCommand(conn, p, msg);
        break;
      case 'pass':
        this.givePass(conn, c);
        break;
      case 'help':
        this.help(p, msg);
        break;
      case 'defend':
        this.defendOp(conn, p, msg);
        break;
      case 'arcade':
        this.arcadeOp(conn, p, msg);
        break;
      case 'hideseek':
        this.hideSeekOp(conn, p, msg);
        break;
      case 'race':
        this.raceOp(conn, p, msg);
        break;
      case 'escape':
        this.escapeOp(conn, p, msg);
        break;
      case 'chest':
        this.chestOp(conn, p, msg);
        break;
      case 'soul':
        this.soulOp(p, msg);
        break;
      case 'trade':
        this.tradeOp(conn, p, msg);
        break;
      case 'isle':
        this.isleOp(conn, p, msg);
        break;
      case 'go':
        this.goOp(conn, p, msg);
        break;
      case 'portal':
        this.portalOp(p, msg);
        break;
      case 'nod':
        this.nodOp(conn, p, msg);
        break;
      case 'book':
        this.bookOp(conn, p, msg);
        break;
      case 'gig':
        this.gigOp(conn, p, msg);
        break;
      case 'leave':
        this.clients.delete(conn);
        this.leave(pid);
        conn.close?.();
        break;
      case 'ping':
        this.sendTo(conn, { t: 'pong' });
        break;
      default:
        break;
    }
  }

  join(conn, c, msg) {
    if (msg.protocol !== PROTOCOL) {
      this.sendTo(conn, { t: 'error', code: 'protocol', text: 'This island needs a newer (or older) Kids World. Reload the page and try again.' });
      return;
    }
    // On the shared isle, a page come only to start a new game of it (from
    // the title; episode: of which episode of its story, the first unless
    // said): told where that one is, and nothing more — it goes there.
    if (msg.isle === 'new' && this.shared) {
      this.sendTo(conn, { t: 'isle-run', ...this.newIsleGame(cleanName(msg.name), msg, isWho(msg.who) ? msg.who : '') });
      return;
    }
    // An episode of the isle's story after the first is only for those who
    // hold its ticket — what the episode before it gives, told to its end
    // (isle-story.js): anyone else is told how to get one.
    const episode = this.shared ? this.adventure?.story.episode.n : 0;
    if (episode && !ticketFits(episode, ticketsSaid(msg.tickets))) {
      this.sendTo(conn, Array.isArray(msg.tickets) ? { t: 'error', code: 'ticket', text: ticketNeeded(episode) } : { t: 'error', code: 'reload', text: ticketsNotSaid });
      return;
    }
    let token = typeof msg.token === 'string' ? msg.token : '';
    let p = this.tokens.has(token) ? this.players.get(this.tokens.get(token)) : null;
    // A login's pages say who they are (see main.js), so the same login on
    // another device comes back as the same player instead of a second one.
    const who = isWho(msg.who) ? msg.who : '';
    const known = !p && who ? ([...this.players.values()].find((q) => q.who === who) ?? null) : null;
    if (known && this.kicked.has(known.id)) {
      this.sendTo(conn, { t: 'error', code: 'kicked', text: 'The island owner said goodbye for now.' });
      return;
    }
    // Peer to peer, the page the island lives in cannot be the one replaced.
    if (known && [...this.clients].some(([other, oc]) => oc.pid === known.id && other.hosting)) {
      this.sendTo(conn, { t: 'error', code: 'twice', text: 'You are on this island already, on another device.' });
      return;
    }
    if (p && this.kicked.has(p.id)) {
      this.sendTo(conn, { t: 'error', code: 'kicked', text: 'The island owner said goodbye for now.' });
      return;
    }
    if (!p) {
      token = '';
      if (this.settings.locked && this.players.size > 0) {
        this.sendTo(conn, { t: 'error', code: 'locked', text: 'This island is closed to new visitors right now.' });
        return;
      }
      if (this.online - (known?.online ? 1 : 0) >= MAX_PLAYERS) {
        this.sendTo(conn, { t: 'error', code: 'full', text: `This island already has ${MAX_PLAYERS} friends on it. Try again later!` });
        return;
      }
      if (this.passcode && this.players.size > 0 && !this.passFits(msg.pass) && !this.passcodeFits(conn, msg.passcode)) return;
      // Only the reconnect token lets someone past the lock or the passcode:
      // a login comes back by who it is once it is let in like anyone else.
      p = known;
    }
    const look = cleanLook(msg.look, this.random);
    const wanted = nameOf(msg.name) || randomName(this.random);
    const friendWho = isWho(msg.friendWho) ? msg.friendWho : '';
    if (p) {
      // Coming back: whoever was using this player in another tab is replaced.
      for (const [other, oc] of this.clients) {
        if (oc.pid === p.id && other !== conn) {
          oc.pid = 0;
          this.sendTo(other, { t: 'error', code: 'replaced', text: 'You joined this island from another tab or device.' });
          other.close?.();
        }
      }
      p.online = true;
      p.look = look;
      p.hp = p.maxHp = hpFor(p);
      p.dizzyUntil = 0;
      p.name = this.uniqueName(wanted, p.id);
      p.ai = msg.ai === true;
      p.friendWho = friendWho;
      p.trades = msg.trade === true;
    } else {
      const spawn = this.world.spawn;
      p = { id: this.nextPid++, name: this.uniqueName(wanted, 0), look, online: true, s: [spawn.x, spawn.y, spawn.z, 0, 0, 0], ...(who ? { who } : {}), friendWho, ...(msg.ai === true ? { ai: true } : {}), trades: msg.trade === true };
      p.hp = p.maxHp = hpFor(p);
      this.players.set(p.id, p);
      this.prunePlayers();
    }
    // Walked over a sea bridge from the island it leads to: out on its half
    // here, where they are, for everyone to see them come.
    const over = this.overFrom(msg);
    if (over) p.s = over;
    if (!token) {
      token = randomToken();
      this.tokens.set(token, p.id);
    }
    if (p.id === this.reservedHost) this.reservedHost = 0;
    // A shared island has no owner: nobody becomes its host, so its rules
    // stay as they are and nobody can close it or passcode it.
    const before = this.host;
    if (this.ownerWho) {
      if (who && who === this.ownerWho) this.host = p.id;
    } else if (!this.shared && (!this.host || (!this.players.get(this.host)?.online && !this.reservedHost))) this.host = p.id;
    this.broadcast({ t: 'joined', player: this.describePlayer(p) });
    // Its owner coming back to it takes it over from whoever had it.
    if (this.ownerWho && this.host !== before) {
      this.broadcast({ t: 'host', pid: this.host }, conn);
      this.dropHalfSong();
    }
    c.pid = p.id;
    c.token = token;
    this.sendWelcome(conn, c);
    // Special pieces of theirs taken away while they were gone.
    this.givePieces();
    this.sendSong(conn);
    this.tellFriendWho();
    // Back in the middle of a trade (a page reloaded, say): told of it again, or,
    // on a page that cannot trade, out of it.
    const trade = this.trades.of(p.id);
    if (trade && p.trades) this.sendTrade(trade);
    else if (trade && this.trades.close(p.id, trade.id)) this.tradeOver(trade, { gone: p.id });
    this.changed();
  }

  // Who each logged-in player here is, for the AI friend alone, which knows
  // them by their logins (server/personality.js friendWho): nobody else needs it.
  tellFriendWho() {
    const who = Object.fromEntries(this.onlinePlayers().filter((p) => p.friendWho).map((p) => [p.id, p.friendWho]));
    for (const [conn, c] of this.clients) {
      if (this.players.get(c.pid)?.ai) this.sendTo(conn, { t: 'friendWho', who });
    }
  }

  // Where someone walking over a sea bridge from the island `msg.from` comes
  // in (msg.arrive, { x, y, z, yaw }, main.js crossSea): out on the half of
  // that bridge here, near its middle, as a player's state — or null.
  overFrom(msg) {
    const a = msg.arrive;
    if (!a || typeof a !== 'object' || !isValidCode(msg.from) || ![a.x, a.y, a.z].every(Number.isFinite)) return null;
    const w = this.world;
    const lane = w.lanes.find((l) => l.to.code === msg.from);
    const out = { x: a.x, z: a.z, seaBridges: true };
    if (!lane || !w.hold?.(out) || laneUnder(w.lanes, w, out) !== lane || alongOf(lane, w, out.x, out.z) < SPAN - 6) return null;
    return [+out.x.toFixed(2), +Math.min(w.H + 8, Math.max(0, a.y)).toFixed(2), +out.z.toFixed(2), Number.isFinite(a.yaw) ? +(a.yaw % (Math.PI * 2)).toFixed(2) : 0, 0, 0];
  }

  // Someone on the island with the code `from`, seeing this one across the
  // sea from the far end of a sea bridge (far.js): told everything everyone
  // hears, as the admin page's watching is, and no player, so nobody is
  // told — so long as one of this island's own sea bridges leads there (its
  // owner joined the two). Walking over the middle, they come in (receive).
  peek(conn, c, msg) {
    if (msg.protocol !== PROTOCOL) {
      this.sendTo(conn, { t: 'error', code: 'protocol', text: 'This island needs a newer (or older) Kids World. Reload the page and try again.' });
      return;
    }
    const from = typeof msg.from === 'string' ? msg.from : '';
    if (this.shared || !isValidCode(from) || from === this.code || !this.world.lanes.some((l) => l.to.code === from)) {
      this.sendTo(conn, { t: 'error', code: 'unjoined', text: 'No sea bridge on this island leads there.' });
      return;
    }
    if ([...this.clients.values()].filter((o) => o.peek).length >= MAX_PEEKS) {
      this.sendTo(conn, { t: 'error', code: 'busy', text: 'Lots of friends are looking at this island right now.' });
      return;
    }
    c.watch = true;
    c.peek = from;
    this.sendWelcome(conn, c);
  }

  // The keeper's admin page watching the island unseen, with a ticket the
  // keeper signed for it (watch.js): everything everyone hears, and no
  // player, so nobody is told and it counts for nothing here.
  watch(conn, c, msg) {
    canWatch(this.code, msg.ticket)
      .then((ok) => {
        if (!ok || this.clients.get(conn) !== c || c.pid || c.watch) return;
        c.watch = true;
        this.sendWelcome(conn, c);
        this.sendSong(conn);
      })
      .catch((error) => this.log(error));
  }

  // The same on the page the island lives in, which needs no ticket: a copy
  // of an island the keeper kept, opened from its admin page to look round
  // (main.js).
  watchHere(conn) {
    const c = this.clients.get(conn);
    if (!c || c.pid) return;
    c.watch = true;
    this.sendWelcome(conn, c);
    this.sendSong(conn);
  }

  // Whether a new visitor typed the island's passcode; if not, they are told
  // why they cannot come in.
  passcodeFits(conn, raw) {
    const typed = normalizePasscode(raw);
    if (!typed) {
      this.sendTo(conn, { t: 'error', code: 'passcode', text: 'This island has a passcode. Ask the island owner for it!' });
      return false;
    }
    const now = this.now();
    const g = this.guesses;
    g.left = Math.min(GUESS_BURST, g.left + (now - g.at) / GUESS_EVERY_MS);
    g.at = now;
    if (g.left < 1) {
      this.sendTo(conn, { t: 'error', code: 'passcode', wait: true, text: 'Lots of wrong passcodes were tried here. Wait a minute, then try again.' });
      return false;
    }
    if (typed === this.passcode) return true;
    g.left -= 1;
    this.sendTo(conn, { t: 'error', code: 'passcode', wrong: true, text: 'That passcode is not right. Ask the island owner for it!' });
    return false;
  }

  // An invitation's pass, used up as it lets its friend in.
  passFits(pass) {
    if (typeof pass !== 'string' || !((this.passes.get(pass) ?? 0) > this.now())) return false;
    this.passes.delete(pass);
    return true;
  }

  // A pass for a friend the owner invites to an island with a passcode, so
  // they come in without it. Only the owner gets one, as only they know the
  // passcode, and nobody but the friend they invited sees it.
  givePass(conn, c) {
    if (c.pid !== this.host) return;
    const now = this.now();
    for (const [pass, until] of this.passes) if (until <= now) this.passes.delete(pass);
    while (this.passes.size >= MAX_PASSES) this.passes.delete(this.passes.keys().next().value);
    const pass = randomToken();
    this.passes.set(pass, now + PASS_MS);
    this.sendTo(conn, { t: 'pass', pass });
  }

  uniqueName(name, self) {
    const taken = new Set([...this.players.values()].filter((q) => q.online && q.id !== self).map((q) => q.name));
    if (!taken.has(name)) return name;
    for (let n = 2; n <= 9; n++) if (!taken.has(`${name} ${n}`)) return `${name} ${n}`;
    return name;
  }

  prunePlayers() {
    if (this.players.size <= KEEP_PLAYERS) return;
    for (const p of this.players.values()) {
      if (this.players.size <= KEEP_PLAYERS) break;
      // (One with special bricks here is waited for: they are theirs.)
      if (p.online || p.id === this.host || p.id === this.reservedHost || (this.players.size <= 2 * KEEP_PLAYERS && this.pieces.has(p.id))) continue;
      this.players.delete(p.id);
      for (const [token, owner] of this.tokens) if (owner === p.id) this.tokens.delete(token);
    }
  }

  describePlayer(p) {
    return { id: p.id, name: p.name, look: p.look, s: p.s, ...((p.dizzyUntil ?? 0) > this.now() ? { dizzy: true } : {}), ...(p.ai ? { ai: true } : {}), ...(p.hold ? { hold: p.hold } : {}) };
  }

  // shift: how far the world moved under everyone ([dx, dz]), welcoming
  // them to it again after it grew (resizeWorld).
  sendWelcome(conn, c, { shift = null } = {}) {
    // They number their swings from 1 again from here: whether that first one
    // lands as a critical hit (crits.js) goes with it.
    const me = c.watch ? null : this.players.get(c.pid);
    if (me) me.swings = new Map();
    const luck = me ? this.dealLuck(me, 1) : false;
    this.sendTo(conn, {
      t: 'welcome',
      ...(luck ? { luck: 1 } : {}),
      ...(shift ? { shift } : {}),
      protocol: PROTOCOL,
      code: this.code,
      // A watcher is nobody here: -1, never anyone's id, nor the owner's.
      you: c.watch ? -1 : c.pid,
      token: c.token,
      host: this.host,
      settings: this.publicSettings(),
      // Only the owner hears the passcode itself.
      ...(c.pid && c.pid === this.host ? { passcode: this.passcode } : {}),
      meta: this.world.meta(),
      blocks: this.encodedBlocks(),
      players: this.onlinePlayers().map((p) => this.describePlayer(p)),
      critters: this.critters.describe(),
      pack: this.critters.pack(),
      monsters: this.monsters.pack(),
      // What popped monsters dropped, lying about (loot.js).
      loot: this.loot.pack(),
      ...this.hpOf(this.players.get(c.pid)),
      env: this.envMessage(),
      fires: this.fires.pack(),
      // The eruption going as they came in, if one is (shared/volcano.js).
      volcano: this.volcano?.pack(this.now()) ?? null,
      // Santa's visit, if he is here (santa.js).
      santa: this.santa?.pack(this.now()) ?? null,
      chat: this.chat,
      adventure: this.adventureFor(me),
      defense: this.defense?.describe(this.monsters) ?? null,
      arcade: this.arcade.pack(this.now()),
      hideseek: this.hideseek.pack(this.now()),
      race: this.raceSim()?.pack(this.now()) ?? null,
      go: this.go.pack(),
      drawings: this.packDrawings(),
      micro: packMicro(this.world),
      ...(this.snow ? { snow: this.snow.welcome() } : {}),
      dishes: this.packDishes(),
      bridges: this.packBridges(),
      kits: this.packKits(),
      bots: this.packBots(),
      ...(this.screens ? { screens: this.screens } : {}),
      song: this.song ? { id: this.song.id, name: this.song.name } : null,
      // An island everybody owns (the public adventure island).
      shared: this.shared === true,
      ...(this.fleeting ? { fleeting: true } : {}),
      // A conquered stage of it: where everyone goes on to (server/adventure.js).
      ...(this.next ? { next: this.next } : {}),
      // And the portals there already open (portalOp).
      ...(this.portals?.length ? { portals: this.portals } : {}),
      // What has been spent on a Grow Island all told.
      ...(isGrow(this.world) ? { spent: this.spent } : {}),
    });
  }

  move(conn, p, s) {
    if (!Array.isArray(s) || s.length < 6 || !s.every(finite)) return;
    const w = this.world;
    // (The Land of Nod goes every way from its middle: nod/shape.js Space.)
    const sky = this.adventure?.dream?.space;
    // (A story of the Storybook is as flat as its page: book/level.js.)
    // (On a stage of Melody Isle everyone stands on the stage: gig/.)
    if (this.adventure?.gig) {
      const state = [+Math.min(w.W, Math.max(0, s[0])).toFixed(2), +Math.min(w.H, Math.max(0, s[1])).toFixed(2), +Math.min(w.D, Math.max(0, s[2])).toFixed(2), +(s[3] % (Math.PI * 2)).toFixed(2), Math.max(0, Math.min(LAST_POSE, s[4] | 0)), s[5] & 0xff];
      p.s = state;
      this.broadcast({ t: 'm', p: p.id, s: state }, conn);
      return;
    }
    const tale = this.adventure?.tale;
    if (tale) {
      const L = tale.level;
      const state = [+Math.min(L.w, Math.max(0, s[0])).toFixed(2), +Math.min(L.h + 8, Math.max(-6, s[1])).toFixed(2), 0, +(s[3] % (Math.PI * 2)).toFixed(2), Math.max(0, Math.min(LAST_POSE, s[4] | 0)), s[5] & 0xff];
      p.s = state;
      this.broadcast({ t: 'm', p: p.id, s: state }, conn);
      return;
    }
    const far = sky ? sky.reach + 60 : 0;
    const within = (v, c, hi) => (sky ? Math.min(c + far, Math.max(c - far, v)) : Math.min(hi, Math.max(0, v)));
    let x = within(s[0], sky?.c.x, w.W);
    const y = within(s[1], sky?.c.y, w.H + 8);
    let z = within(s[2], sky?.c.z, w.D);
    // Out past the island's edge on a sea bridge (sea-bridges.js), as far
    // as its lane goes.
    if (!sky && w.hold && (s[0] < 0 || s[2] < 0 || s[0] > w.W || s[2] > w.D)) {
      const out = { x: s[0], z: s[2], seaBridges: true };
      if (w.hold(out)) ({ x, z } = out);
    }
    const state = [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +(s[3] % (Math.PI * 2)).toFixed(2), Math.max(0, Math.min(LAST_POSE, s[4] | 0)), s[5] & 0xff];
    p.s = state;
    // Up in the air (or flying, or swimming), for a boss's stomp to miss.
    if (this.adventure && !sky) {
      const ground = w.groundBelow(Math.floor(x), Math.floor(y + 0.05), Math.floor(z)) + 1;
      if (state[5] & 1 || y - ground > 0.3) p.airAt = this.now();
    }
    this.broadcast({ t: 'm', p: p.id, s: state }, conn);
  }

  edit(conn, c, p, msg) {
    const seq = Number.isInteger(msg.seq) ? msg.seq : 0;
    const cells = validCells(this.world, msg.cells);
    const kind = EDIT_KINDS.includes(msg.kind) ? msg.kind : 'build';
    if (!cells) {
      this.sendTo(conn, { t: 'ack', seq, fix: [] });
      return;
    }
    const n = cells.length / 4;
    const expect = Array.isArray(msg.expect) && msg.expect.length === n ? msg.expect : null;
    // What only the island puts down (the Monster Gashapon) nobody picks up
    // or builds over: the whole edit is put back as it was.
    let islandOnly = false;
    for (let i = 0; i < cells.length && !islandOnly; i += 4) islandOnly = Boolean(B.BLOCKS[this.world.get(cells[i], cells[i + 1], cells[i + 2])]?.islandOnly);
    if (islandOnly) {
      this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
      return;
    }
    // The shared isle is nobody's to build on: it stays as it was made, for
    // everyone who comes, so nothing is picked up or collected either. So
    // does an island owned by one login (the CTB island), even for its owner.
    if (this.shared || this.ownerWho) {
      this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
      this.notice(conn, `${this.world.name} stays just as it is — no building here!`);
      return;
    }
    // A door swinging open or shut is no build: anyone may bop one, wherever
    // the island's owner lets friends build or not, so nobody is stuck in or
    // out. The halves of a tall door swing together, so a swing may touch the
    // whole vertical run of them — and nothing else may ride along with it.
    const swing = kind === 'door' && cells.length <= this.world.H * 4 && (() => {
      const [fx, , fz] = cells;
      const first = this.world.get(cells[0], cells[1], cells[2]);
      if (!B.DOOR[first]) return false;
      const ys = [];
      for (let i = 0; i < cells.length; i += 4) {
        const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
        if (B.DOOR[id] !== 1 || id !== B.turnedDoor(this.world.get(x, y, z))) return false;
        if (x !== fx || z !== fz || ys.includes(y)) return false;
        if (!B.sameDoor(first, this.world.get(x, y, z))) return false;
        ys.push(y);
      }
      ys.sort((a, b) => a - b);
      return ys.every((y, i) => i === 0 || y === ys[i - 1] + 1);
    })();
    // Nor is picking up a treasure where it lies (fruit, a seashell, a
    // jewel: tools.js findsTreasure): friends find what lies about an
    // island whoever builds on it.
    const finding = !swing && findsTreasure(this.world, kind, cells);
    const refused = !swing && !finding && this.settings.build === 'host' && p.id !== this.host;
    if (refused || c.cells < n) {
      this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
      this.notice(conn, refused ? 'The island owner is the only builder right now.' : 'Whoa, slow down a little!');
      return;
    }
    // A friend's special brick or dreamcatcher is theirs to pick up, or the
    // island's owner's to tidy away (it goes back to them all the same).
    const theirs = p.id === this.host ? null : this.pieces.notTheirs(this.world, cells, p.id);
    if (theirs) {
      this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
      this.notice(conn, `That ${pieceInfo(theirs.key).name} is ${this.players.get(theirs.by)?.name ?? 'somebody else'}’s!`, 'info');
      return;
    }
    // A tower defense island's road, its pads and its towers stay as they are.
    if (this.defense) {
      let road = false;
      for (let i = 0; i < cells.length && !road; i += 4) road = this.defense.protects(cells[i], cells[i + 1], cells[i + 2]);
      if (road) {
        this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
        this.notice(conn, 'The monsters’ road, the tower pads and the Star Stone stay just as they are.');
        return;
      }
    }
    // On a Grow Island (grow.js), everything goes down one at a time (no
    // stamps or hills), and only on land bought.
    if (isGrow(this.world) && kind !== 'undo' && kind !== 'door' && kind !== 'scoot') {
      let sea = MANY_AT_ONCE.includes(kind);
      for (let i = 0; i < cells.length && !sea; i += 4) sea = cells[i + 3] !== B.AIR && !isLand(this.world, cells[i], cells[i + 2]);
      if (sea) {
        this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
        this.notice(conn, MANY_AT_ONCE.includes(kind) ? 'On a Grow Island everything goes down one block at a time!' : 'That is open sea! Buy the land there first: 🌱 Buy land.');
        return;
      }
    }
    // A desk chair rolling on (game.js scootInSeat) goes all at once or not
    // at all: from one cell and into the next, so a friend's build in the
    // way, or the chair already gone, never leaves it nowhere, or twice over.
    if (kind === 'scoot') {
      let ok = Boolean(expect);
      for (let i = 0; i < cells.length && ok; i += 4) {
        const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
        ok = expect[i / 4] === this.world.get(x, y, z) && !(B.SOLID[id] && this.onlinePlayers().some((q) => q.id !== p.id && cellHitsBody(x, y, z, { x: q.s[0], y: q.s[1], z: q.s[2], radius: BODY.radius, height: BODY.height })));
      }
      if (!ok) {
        this.sendTo(conn, { t: 'ack', seq, fix: this.current(cells) });
        return;
      }
    }
    c.cells -= n;
    // What this costs on a Grow Island, counted once it is done.
    const cost = isGrow(this.world) && PAID_KINDS.includes(kind) ? editPrice(this.world, kind, cells) : 0;
    // Who is placing this: a special piece is theirs (special.js), and a
    // mining bomb's jewels go in their basket (stepBombs).
    this.placer = p.id;
    const others = this.onlinePlayers().filter((q) => q.id !== p.id);
    const applied = [];
    const fix = [];
    for (let i = 0; i < cells.length; i += 4) {
      const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
      const here = this.world.get(x, y, z);
      // The watering can waters what it is tapped at; it is never put down.
      let ok = (!expect || expect[i / 4] === here) && id !== B.WATERING_CAN;
      if (ok && B.SOLID[id] && !B.SOLID[here]) {
        for (const q of others) {
          const body = { x: q.s[0], y: q.s[1], z: q.s[2], radius: BODY.radius, height: BODY.height };
          if (cellHitsBody(x, y, z, body)) {
            ok = false;
            break;
          }
        }
      }
      if (ok) {
        if (here !== id) {
          this.world.set(x, y, z, id);
          applied.push(x, y, z, id);
        }
      } else {
        fix.push(x, y, z, here);
      }
    }
    if (applied.length) this.broadcast({ t: 'edit', by: p.id, seq, kind, cells: applied });
    this.sendTo(conn, { t: 'ack', seq, fix });
    // And what Undo gave back to the one who paid (their page says how much).
    if (applied.length && isGrow(this.world)) this.spend(kind === 'undo' && Number.isInteger(msg.refund) && msg.refund > 0 ? -msg.refund : cost);
    if (applied.length) this.changed();
    this.placer = 0;
    this.givePieces();
  }

  // The special pieces taken away from where they were put down, back to
  // whose they are: those here now, and the others when they come back.
  givePieces() {
    for (const pid of [...this.pieces.owed.keys()]) if (this.players.get(pid)?.online) this.sendToPid(pid, { t: 'pieces', back: this.pieces.pay(pid) });
  }

  // Someone sent home by the island's owner, who cannot come back for them,
  // takes their special pieces along.
  takeHome(pid) {
    this.natureEdit([...this.pieces.down.values()].filter((p) => p.by === pid).flatMap((p) => [p.x, p.y, p.z, B.AIR]));
    this.givePieces();
  }

  current(cells) {
    const out = [];
    for (let i = 0; i < cells.length; i += 4) out.push(cells[i], cells[i + 1], cells[i + 2], this.world.get(cells[i], cells[i + 1], cells[i + 2]));
    return out;
  }

  // ------------------------------------------------ Grow Island (grow.js)

  // A block of land bought: { x, z, price }, the column there raised out
  // of the sea, the price the buyer's page takes from their coins once it
  // hears the land is theirs. Everyone hears { t: 'land', x, z, by, price }
  // and raises it on their copy of the island. Where the land comes near the
  // edge of the world, the sea grows round it first, and everyone is
  // welcomed to the grown island again (resizeWorld) before hearing of it.
  landOp(conn, p, msg) {
    const w = this.world;
    if (!isGrow(w)) return;
    if (this.shared || this.ownerWho || (this.settings.build === 'host' && p.id !== this.host)) {
      this.notice(conn, 'The island owner is the only builder right now.');
      return;
    }
    const why = landProblem(w, msg.x, msg.z);
    if (why) {
      this.notice(conn, why === 'owned' ? 'That land is bought already!' : why === 'far' ? 'New land has to touch the land there is: swim next to it.' : 'That is past the edge of the world.', 'info');
      return;
    }
    const price = landPrice(landCount(w));
    if (msg.price !== price) {
      this.notice(conn, `That land costs 🪙 ${price} now.`, 'info');
      return;
    }
    const first = !landCount(w);
    raiseColumn(w, msg.x, msg.z);
    // Everyone arrives on the first land bought from then on.
    if (first) w.spawn = { x: msg.x + 0.5, y: w.sea + 2, z: msg.z + 0.5 };
    let { x, z } = msg;
    const more = seaWanted(w, x, z);
    if (more) {
      const grown = grownWorld(w, more);
      this.resizeWorld(grown.world, grown.dx, grown.dz);
      x += grown.dx;
      z += grown.dz;
    }
    this.broadcast({ t: 'land', x, z, by: p.id, price });
    this.spend(price);
    this.changed();
  }

  // n coins more spent on this Grow Island (fewer, for a refund): everyone
  // hears the new total.
  spend(n) {
    if (!n) return;
    this.spent = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, this.spent + n));
    this.broadcast({ t: 'spent', n: this.spent });
  }

  // The world swapped for a grown one (grow.js grownWorld), everything in it
  // moved dx east and dz south with it: the pictures, robots and food where
  // they were, the animals and everyone on the island. What is going on in
  // a game (the arcade, Go, hide and seek) starts again, the monsters go,
  // and everybody's page is welcomed to the new world, told how far it moved.
  resizeWorld(world, dx, dz) {
    for (const pid of this.players.keys()) this.unride(pid);
    for (const pid of this.players.keys()) this.unhoop(pid);
    for (const k of [...this.bots.keys()]) this.botHome(k);
    const move = (map) => new Map([...map.values()].map((v) => [world.index((v.x += dx), v.y, (v.z += dz)), v]));
    const drawings = move(this.drawings);
    const kits = move(this.kits);
    const dishes = move(this.dishes);
    const bridges = move(this.bridges);
    const regrow = move(this.regrow);
    // The micro bricks go along with their blocks.
    const old = this.world;
    for (const [k, grid] of old.micro) {
      const y = k % old.H;
      const z = Math.floor(k / old.H) % old.D;
      const x = Math.floor(k / (old.H * old.D));
      if (world.get(x + dx, y, z + dz) === B.MICRO) world.micro.set(world.index(x + dx, y, z + dz), grid);
    }
    const pieces = this.pieces.moved(world, dx, dz);
    this.world = world;
    this.encoded = null;
    this.hookWorld();
    Object.assign(this, { drawings, kits, dishes, bridges, regrow, pieces });
    this.lanes();
    for (const c of this.critters.list) {
      c.x += dx;
      c.z += dz;
      c.tx += dx;
      c.tz += dz;
      if (c.home) c.home = { x: c.home.x + dx, z: c.home.z + dz };
    }
    for (const at of this.critters.stood.values()) {
      at.x += dx;
      at.z += dz;
    }
    this.critters.max = maxCritters(world);
    for (const p of this.players.values()) {
      p.s[0] += dx;
      p.s[2] += dz;
    }
    const t = this.now();
    this.monsters = new MonsterSim((world.seed ^ 0x7f4a7c15 ^ (t | 0)) >>> 0);
    this.loot.shift(dx, dz);
    this.santa?.shift(dx, dz);
    this.arcade = new ArcadeSim((world.seed ^ 0x5a7d3b1f ^ (t | 0)) >>> 0);
    this.go = new GoSim();
    this.hideseek = new HideSeekSim();
    this.race = undefined;
    this.escape = undefined;
    this.stomps = [];
    this.thrown = [];
    for (const [conn, c] of this.clients) if (c.pid || c.watch) this.sendWelcome(conn, c, { shift: [dx, dz] });
  }

  // A phrase (p), a sticker (e), or something typed (text), tidied.
  say(conn, c, p, msg) {
    let entry = null;
    const text = cleanChat(msg.text);
    if (Number.isInteger(msg.p) && msg.p >= 0 && msg.p < PHRASES.length) entry = { pid: p.id, name: p.name, p: msg.p };
    else if (Number.isInteger(msg.e) && msg.e >= 0 && msg.e < STICKERS.length) entry = { pid: p.id, name: p.name, e: msg.e };
    else if (text) entry = { pid: p.id, name: p.name, text };
    if (!entry) return;
    const now = this.now();
    c.talk = Math.min(TALK_BURST, c.talk + ((now - c.talkAt) / 1000) * TALK_PER_SEC);
    c.talkAt = now;
    if (c.talk < 1) {
      this.notice(conn, 'Whoa, slow down a little!');
      return;
    }
    c.talk -= 1;
    entry.ts = now;
    this.chat.push(entry);
    if (this.chat.length > CHAT_KEEP) this.chat.splice(0, this.chat.length - CHAT_KEEP);
    this.broadcast({ t: 'say', ...entry });
  }

  critterOp(conn, p, msg) {
    const now = this.now();
    const who = { x: p.s[0], y: p.s[1], z: p.s[2] };
    switch (msg.op) {
      case 'pet': {
        const c = this.critters.pet(msg.id, who, now);
        // An elephant petted lifts its trunk and sprays first — the same show
        // as when it is ridden, told to everyone the same way — then hearts.
        if (c && CRITTER_INFO[c.type].ride?.trick === 'spray') this.broadcast({ t: 'cfx', id: c.id, fx: 'spray', by: p.id });
        if (c) this.broadcast({ t: 'cfx', id: c.id, fx: CRITTER_INFO[c.type].vehicle ? 'pet' : c.type === 'clam' ? 'clam' : 'pet', by: p.id, pearl: c.type === 'clam' ? c.pearl : undefined });
        break;
      }
      case 'feed': {
        // Fruit or a vegetable (still `fruit`, as pages from before vegetables send it).
        if (!B.isFood(msg.fruit)) return;
        const c = this.critters.feed(msg.id, p.id, who, now);
        // A vehicle is only honked at.
        if (c) this.broadcast({ t: 'cfx', id: c.id, fx: CRITTER_INFO[c.type].vehicle ? 'pet' : 'yum', by: p.id, fruit: msg.fruit });
        break;
      }
      case 'invite': {
        // A fun park's rides are built with it, not brought.
        // Nor are fireflies: they come out by themselves at night.
        // Nor do the isle's own (Jinx the Magpie): only the isle puts them anywhere.
        if (!CRITTER_INFO[msg.type] || isFixed(msg.type) || CRITTER_INFO[msg.type].look || CRITTER_INFO[msg.type].story || ![msg.x, msg.y, msg.z].every(finite)) return;
        // A dragon comes only to those who have tamed a volcano island's
        // dragon often enough (dragon.js TAMES_TO_INVITE: their page keeps
        // count and only sends for one then), and tame: one of your own.
        // The shared isle's toy box stays shut: nothing is brought to it,
        // animal or vehicle — it has everything it means to have.
        if (this.shared) {
          this.notice(conn, `${this.world.name} stays just as it was made, so its toy box stays shut!`, 'info');
          return;
        }
        if (this.critters.animals() >= this.critters.max) {
          this.notice(conn, 'The island is full of animal friends already!', 'info');
          return;
        }
        const w = this.world;
        const x = Math.min(w.W - 0.5, Math.max(0.5, msg.x));
        const z = Math.min(w.D - 0.5, Math.max(0.5, msg.z));
        let at = { x, y: standHeight(w, x, z, msg.y) ?? msg.y, z };
        // Flying friends come in above any water, and fly off from there.
        if (CRITTER_INFO[msg.type].flies) while (at.y < w.H && w.get(Math.floor(x), Math.floor(at.y), Math.floor(z)) === B.WATER) at.y++;
        // Swimmers (and boats) come in at the nearest water they can live
        // in, and big animals, air mounts and land vehicles at the nearest
        // spot with room for them, facing the one who asked for them.
        const info = CRITTER_INFO[msg.type];
        const roomy = info.big || Boolean(info.ride?.air) || info.vehicle === 'land';
        if (info.sea === 'water') at = nearestWater(w, msg.type, x, z);
        if (roomy) at = roomFor(w, msg.type, x, at.y, z);
        if (!at) {
          this.notice(conn, roomy ? needsRoom(msg.type) : NEEDS_WATER[msg.type], 'info');
          return;
        }
        const c = this.critters.add(msg.type, at.x, at.y, at.z, null, info.vehicle || info.wild ? Math.atan2(p.s[0] - at.x, p.s[2] - at.z) : null);
        if (c && info.wild) c.tame = true;
        if (c) this.broadcast({ t: 'cadd', critter: { id: c.id, type: c.type, name: c.name }, s: this.critters.pack().find((r) => r[0] === c.id), by: p.id });
        if (c && isGrow(w)) this.spend(friendPrice(c.type));
        this.changed();
        break;
      }
      case 'bye': {
        // Nor is anything sent away: what is on the shared isle is
        // everyone's, and it stays with the island.
        if (this.shared) {
          this.notice(conn, `${this.world.name} is everyone’s, so its animals and vehicles stay.`, 'info');
          return;
        }
        const riding = this.critters.get(msg.id);
        if (riding?.rider || riding?.passengers?.some(Boolean) || riding?.hooper) {
          this.notice(conn, riding.hooper ? `Someone is ${riding.type === 'rope' ? 'jumping with' : 'spinning'} ${riding.name}! Wait until it drops.` : `Someone is riding ${riding.name}! Wait until they get off.`, 'info');
          return;
        }
        // Nor do a Dragon Race Island's racing dragons go.
        if (riding && CRITTER_INFO[riding.type].racer) {
          this.notice(conn, `${riding.name} is one of the island’s own racing dragons — they stay!`, 'info');
          return;
        }
        // The island's own dragon stays: the volcano island would not be
        // itself without it. (One brought tame from the toy box can go.)
        if (isWild(riding)) {
          this.notice(conn, `${riding.name} the dragon is the island’s own — they stay!`, 'info');
          return;
        }
        // Nor do a fun park's rides, built where they stand.
        if (riding && isFixed(riding.type)) {
          this.notice(conn, `The ${CRITTER_INFO[riding.type].name} is part of the fun park — it stays!`, 'info');
          return;
        }
        const c = this.critters.remove(msg.id);
        if (c) this.broadcast({ t: 'cdel', id: c.id, by: p.id });
        this.changed();
        break;
      }
      case 'ride': {
        const c = this.critters.get(msg.id);
        const r = c && CRITTER_INFO[c.type].ride;
        if (!r || c.rider === p.id || c.passengers?.includes(p.id)) return;
        // A wild dragon has to be tamed first (dragon.js), and a tired one
        // (its ride-hearts gone, see stepRides) needs a moment to catch its
        // breath before anyone climbs on again.
        if (!canRide(c)) {
          this.notice(conn, `${c.name} the dragon is wild! Bop it until it is tired out to tame it — and watch out for its fire!`, 'info');
          return;
        }
        if (c.type === 'dragon' && (rideOf(c).restUntil ?? 0) > now) {
          this.notice(conn, `${c.name} is worn out! Let it catch its breath a moment.`, 'info');
          return;
        }
        // With someone driving, the others ride along, in the seats it has;
        // and on a fun park's ride, which nobody drives, everyone does.
        const along = Boolean(c.rider) || isFixed(c.type);
        if (along && !seatsFor(c.type)) {
          this.notice(conn, `Someone is already riding ${c.name}!`, 'info');
          return;
        }
        if (along && !c.passengers.includes(0)) {
          this.notice(conn, `${c.name} is full! Wait for a seat.`, 'info');
          return;
        }
        // The roller coaster's train takes riders on only in the station.
        if (r.coaster && trainAt().phase !== 'station') {
          this.notice(conn, 'The train is out on the track! Wait at the station: it is back soon.', 'info');
          return;
        }
        // Close enough to climb on (with some room for being a little behind).
        if (Math.hypot(c.x - p.s[0], c.z - p.s[2]) > r.radius + 4 || Math.abs(c.y - p.s[1]) > 5) return;
        this.unride(p.id);
        const seat = along ? this.critters.board(c.id, p.id, isFixed(c.type) ? nearestSeats(c, p.s) : null) : 0;
        if (!along) this.critters.ride(c.id, p.id);
        // Up on its back at once, until they say where they are.
        const at = riderAt(c.type, c, seat);
        p.s = [+at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2), +c.yaw.toFixed(2), p.s[4], p.s[5]];
        this.broadcast({ t: 'ride', id: c.id, pid: p.id, ...(seat ? { seat } : {}) });
        break;
      }
      case 'off':
        this.unride(p.id);
        break;
      case 'hit':
        this.hitDragon(p, msg);
        break;
      case 'fire':
        this.dragonBreath(p, msg);
        break;
      case 'trick': {
        // A spout from the whale, a spray from the elephant's trunk, or a honk.
        // Friends riding along can honk too.
        const c = this.critters.list.find((o) => o.rider === p.id || o.passengers?.includes(p.id));
        const trick = c && CRITTER_INFO[c.type].ride.trick;
        if (trick === 'spout' || trick === 'spray' || trick === 'honk') this.broadcast({ t: 'cfx', id: c.id, fx: trick, by: p.id });
        break;
      }
      default:
        break;
    }
  }

  // Someone petting a player's pet, or giving it a fruit, for everyone to
  // see; or its owner's page telling of its dinner (petDinner). Pets are no
  // island's: every page moves them itself (pets.js), so this is all the
  // island hears of them.
  petOp(p, msg) {
    if (msg.op === 'dinner' || msg.op === 'eat') {
      this.petDinner(p, msg);
      return;
    }
    const owner = this.players.get(msg.pid);
    if (!owner?.online || !owner.look?.pet) return;
    if (msg.op === 'feed' && B.isFood(msg.fruit)) this.broadcast({ t: 'pfx', pid: owner.id, by: p.id, fx: 'yum', fruit: msg.fruit });
    else if (msg.op === 'pet') this.broadcast({ t: 'pfx', pid: owner.id, by: p.id, fx: 'pet' });
  }

  // Whatever pid is riding stays where they got off it; a seat they rode
  // along in is free again.
  unride(pid) {
    const p = this.players.get(pid);
    for (const c of this.critters.list) {
      const seat = c.passengers?.indexOf(pid) ?? -1;
      if (seat >= 0) {
        c.passengers[seat] = 0;
        this.broadcast({ t: 'ride', id: c.id, pid: 0, seat: seat + 1 });
      }
      if (c.rider !== pid) continue;
      if (p) Object.assign(c, mountUnder(c.type, { x: p.s[0], y: p.s[1], z: p.s[2], yaw: p.s[3] }));
      this.critters.letGo(c);
      this.broadcast({ t: 'ride', id: c.id, pid: 0 });
    }
  }

  // Whatever hula hoop pid was spinning, or jump rope they had in their
  // hands, drops where they stand: nobody's hooping it now, and everyone is
  // told.
  unhoop(pid) {
    for (const c of this.critters.list) {
      if (c.hooper !== pid) continue;
      Object.assign(c, { hooper: 0, state: 'idle', body: null });
      this.broadcast({ t: 'hoop', op: 'drop', id: c.id, pid });
    }
  }

  notice(conn, text, level = 'warn') {
    this.sendTo(conn, { t: 'notice', text, level });
  }

  // ------------------------------------------------ owner commands

  hostCommand(conn, p, msg) {
    if (this.shared) {
      this.notice(conn, 'This island is everyone’s, so nobody is its owner. Everybody is welcome!', 'info');
      return;
    }
    if (p.id !== this.host) {
      this.notice(conn, 'Only the island owner can do that.');
      return;
    }
    switch (msg.cmd) {
      case 'settings': {
        const before = this.settings.day;
        this.settings = cleanSettings(msg.settings, this.settings);
        // Nobody builds on an island owned by one login, whatever the toggle says.
        if (this.ownerWho) this.settings.build = 'host';
        this.broadcast({ t: 'settings', settings: this.publicSettings() });
        if (!this.settings.monsters) this.noMonsters();
        if (before !== this.settings.day) {
          this.env.time = advanceTime(this.env.time, 0, this.settings.day);
          if (this.settings.day === 'cycle' && before !== 'cycle') this.env.time = 0.3;
          this.broadcast(this.envMessage());
        }
        this.changed();
        break;
      }
      case 'kick': {
        const target = this.players.get(msg.pid);
        if (!target || target.id === this.host) return;
        this.takeHome(target.id);
        for (const [other, oc] of this.clients) {
          if (oc.pid !== target.id) continue;
          this.sendTo(other, { t: 'error', code: 'kicked', text: 'The island owner said goodbye for now.' });
          oc.pid = 0;
          other.close?.();
        }
        this.unride(target.id);
        if (this.arcade.left(target.id)) this.sendArcade();
        if (this.go.left(target.id)) this.sendGo();
        this.hideSeekLeft(target.id);
        this.raceLeft(target.id);
        this.kicked.add(target.id);
        for (const [token, owner] of this.tokens) if (owner === target.id) this.tokens.delete(token);
        target.online = false;
        this.broadcast({ t: 'left', pid: target.id, kicked: true });
        this.changed();
        break;
      }
      case 'handover': {
        const target = this.players.get(msg.pid);
        if (!target?.online) return;
        // An island owned by one login stays theirs.
        if (this.ownerWho) {
          this.notice(conn, 'This island always stays yours.', 'info');
          return;
        }
        this.host = target.id;
        this.broadcast({ t: 'host', pid: target.id });
        this.tellHost();
        this.dropHalfSong();
        break;
      }
      case 'song': {
        // A piece of a new song, passed on to everyone else as it comes, or
        // off: the island music again.
        if (msg.off === true) {
          if (!this.song) return;
          this.song = null;
          this.broadcast({ t: 'song', off: true }, conn);
          return;
        }
        const piece = cleanPiece(msg);
        if (!piece) return;
        if (this.song?.id !== piece.id || this.song.n !== piece.n) this.song = { id: piece.id, name: piece.name, n: piece.n, parts: new Array(piece.n) };
        if (this.song.parts[piece.i] !== undefined) return;
        this.song.parts[piece.i] = piece.data;
        this.broadcast({ t: 'song', ...piece, name: this.song.name }, conn);
        break;
      }
      case 'passcode': {
        // Four numbers, or '' for none: anyone can come in again.
        const passcode = msg.passcode === '' ? '' : normalizePasscode(msg.passcode);
        if (msg.passcode !== '' && !passcode) return;
        this.passcode = passcode;
        this.broadcast({ t: 'settings', settings: this.publicSettings() });
        this.tellHost();
        this.changed();
        break;
      }
      default:
        break;
    }
  }

  // The island's rules as everyone hears them: whether it has a passcode, never the passcode.
  publicSettings() {
    // owned: an island owned by one login (the CTB island), that stays just as it is.
    return { ...this.settings, passcode: this.passcode !== '', ...(this.ownerWho ? { owned: true } : {}) };
  }

  // The owner, whoever that is now, hears the passcode.
  tellHost() {
    const text = JSON.stringify({ t: 'passcode', passcode: this.passcode });
    for (const [conn, c] of this.clients) if (c.pid && c.pid === this.host) this.safeSend(conn, text);
  }

  // The island on the list of open islands (see listing.js), or null while
  // it is closed to new visitors.
  // anyway: one closed to new visitors too (for the keeper's admin page,
  // which watches any island: shared/watch.js).
  listing({ anyway = false } = {}) {
    if (this.settings.locked && !anyway) return null;
    const w = this.world;
    return {
      code: this.code,
      name: w.name,
      theme: w.theme,
      size: SIZES.find((s) => s.side === w.W)?.key ?? SIZES[0].key,
      players: this.online,
      max: MAX_PLAYERS,
      passcode: this.passcode !== '',
      // The one public adventure island (whoever keeps it sets this, see
      // server/adventure.js): true while it is the one to conquer.
      public: this.public === true,
      // An island anyone may come to straight from a link without logging
      // in (whoever keeps it sets this): the CTB island (server/ctb-office.js).
      ...(this.watchable === true ? { watch: true } : {}),
      // A stage of Adventure Isle: how many camps it has, how many are free, whether all of it is, and which stage;
      // and which of its journeys it is, how many times round the story, and who started it (server/adventure.js).
      ...(this.adventure ? { adventure: { ...this.adventure.tally(), ...(this.isleRun ? { run: this.isleRun.id, journey: this.adventure.journey, ...(this.isleRun.by ? { by: this.isleRun.by } : {}) } : {}) } } : {}),
      // A tower defense island: the wave it is on, of how many, and whether every one is done.
      ...(this.defense ? { defense: this.defense.tally() } : {}),
    };
  }

  // ------------------------------------------------ time

  envMessage() {
    const tw = this.env.twister;
    // A tornado's path comes from its seed; its age says where along it it is.
    return { t: 'env', time: +this.env.time.toFixed(5), weather: this.env.weather, mode: this.settings.day, ...(tw ? { twister: { seed: tw.seed, age: +tw.age.toFixed(2) } } : {}) };
  }

  tick() {
    if (this.closed) return;
    const now = this.now();
    const dt = Math.min(1, Math.max(0, (now - this.lastTick) / 1000));
    this.lastTick = now;
    const env = this.env;
    env.time = advanceTime(env.time, dt, this.settings.day);
    env.left -= dt;
    if (env.twister) env.twister.age += dt;
    if (env.left <= 0) {
      // (A chapter of the isle's story may have only some weathers: isle-story.js.)
      const only = this.adventure?.story?.weather;
      const next = only ? { weather: only[Math.floor(this.rng.next() * only.length)], seconds: 150 + this.rng.next() * 150 } : nextWeather(env.weather, this.world.theme, () => this.rng.next());
      env.weather = next.weather;
      env.left = next.seconds;
      // Each tornado a path of its own (no draw of the rng of its own, so
      // the weather after it comes out as before).
      env.twister = next.weather === 'tornado' ? { seed: Math.floor(next.seconds * 1e6) >>> 0, age: 0 } : null;
      this.broadcast(this.envMessage());
      this.envSentAt = now;
    } else if (now - this.envSentAt >= ENV_MS) {
      this.broadcast(this.envMessage());
      this.envSentAt = now;
    }

    const where = new Map();
    for (const p of this.players.values()) {
      if (p.online) where.set(p.id, { x: p.s[0], y: p.s[1], z: p.s[2], yaw: p.s[3], anim: p.s[4], flying: (p.s[5] & 1) === 1, hat: p.look?.hat, hair: lookHair(p.look), tall: lookTall(p.look) });
    }
    const healed = this.snow?.step(dt, now);
    if (healed) this.broadcast({ t: 'snow', by: 0, bricks: healed });
    this.stepFireflies(isNight(env.time));
    this.critters.step(this.world, dt, now, where, isNight(env.time));
    for (const news of this.critters.innNews.splice(0)) this.broadcast({ t: 'cfx', ...news });
    // A wave with nobody left to see it goes home, to come again on Start.
    if (this.defense?.marching && this.online === 0) this.popAll(this.defense.stop(this.monsters));
    const dream = this.adventure?.dream;
    const tale = this.adventure?.tale;
    const gig = this.adventure?.gig;
    if (dream) this.stepDream(dream, dt, now, where);
    else if (gig) this.stepGig(gig, now, where);
    else if (tale) this.stepTale(tale, now, where);
    else if (this.settings.monsters || this.adventure?.active || this.defense?.marching) this.stepMonsters(dt, now, where);
    this.stepDragons(now, where);
    this.stepLoot(now);
    this.givePieces();
    this.stepSanta(now, where);
    // The Monster Gashapon only ever turns up on the shared isle, Adventure Isle.
    if (this.adventure && this.shared && !dream && !tale && !gig) for (const news of this.adventure.stepGasha(this.world, now, [...where].map(([id, w]) => ({ id, ...w })))) this.gashaNews(news);
    // Jinx on his bell's cage, on a chapter told in challenges: watching
    // everyone, and off he flies once it is won.
    if (this.adventure?.perched) this.adventure.stepPerch(this.world, now, [...where].map(([id, w]) => ({ id, ...w })));
    // So do its treasure chests: put down, and gone a while after they open.
    if (this.adventure && this.shared && !dream && !tale && !gig) {
      const cells = this.adventure.stepChests(this.world, now, this.monsters).flat();
      if (cells.length) {
        this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
        this.changed();
      }
    }
    this.keepApart(where);
    // The volcano's own dangers and chores: lava burns whoever stands in it,
    // water boils away and ice melts, and HP comes back whatever took it.
    this.stepLava(now);
    this.stepStorm(now);
    this.stepMelts(now);
    this.stepRides(now);
    this.stepBots(dt, now);
    this.healUp(now);
    // A round of hide and seek, as it goes.
    if (this.hideseek.round) {
      for (const fx of this.hideseek.step(this.world, now, where)) this.broadcast({ t: 'hsfx', ...fx });
      this.sendHideSeek();
    }
    // Someone asked to trade who never came.
    if (this.trades.list.size) for (const t of this.trades.expire(now)) this.tradeOver(t, { late: true });
    // A race round a racing island's track, as it goes.
    if (this.race?.round) {
      const { mounts } = this.race.course;
      const drivers = new Set(this.critters.list.filter((c) => c.rider && mounts(c.type)).map((c) => c.rider));
      for (const fx of this.race.step(now, dt, where, drivers)) this.broadcast({ t: 'rcfx', ...fx });
      this.sendRace();
    }
    // An escape island's house, locked up again once played and left.
    this.stepEscape(now, where);
    // The games at the arcade machines, as they go.
    if (this.arcade.sessions.size) {
      for (const fx of this.arcade.step(now)) this.broadcast({ t: 'arcfx', ...fx });
      this.sendArcade();
    }
    if (now - this.critterSentAt >= CRITTER_MS && this.online > 0) {
      this.critterSentAt = now;
      this.broadcast({ t: 'c', c: this.critters.pack() });
      // Monsters too, while there are any, and once more when the last goes.
      const any = this.monsters.list.length > 0;
      if (any || this.monstersSent) this.broadcast({ t: 'mon', m: this.monsters.pack() });
      this.monstersSent = any;
      // The flags going up, and King Grumble's hearts, as they change.
      if (this.adventure) {
        const pack = this.adventure.pack();
        const text = JSON.stringify(pack);
        if (text !== this.advSent) {
          this.advSent = text;
          this.broadcast({ t: 'adv', ...pack });
        }
      }
      // The wave, the Star Stone's hearts, the bricks and the towers, as they change.
      if (this.defense) this.sendDefense();
    }

    this.grow(now);
    this.farm(now);
    this.nature(now);
    this.stepBombs(now);
    this.stepFireworks(now);
    this.stepRodBombs(now);
    this.stepVolcano(now);
  }

  // The fireflies: the host lets a few out over the flowers at dusk and
  // sees them all home again at dawn, telling everyone, so an island's
  // night has the same little lights for everybody in it.
  stepFireflies(night) {
    if (night === this.firefliesNight) return;
    this.firefliesNight = night;
    const w = this.world;
    if (!night) {
      for (const id of this.fireflies.splice(0)) {
        const c = this.critters.remove(id);
        if (c) this.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
      return;
    }
    // Over a flower first, or over open grass where there are none; low,
    // so the glow stays near the ground.
    const flowerTop = (x, z) => {
      const h = w.top(x, z);
      return h >= 0 && FLOWERS.has(w.get(x, h + 1, z)) ? h : -1;
    };
    for (let n = 0; n < MAX_FIREFLIES; n++) {
      let at = null;
      for (let tries = 0; tries < 60 && !at; tries++) {
        const x = this.rng.int(2, w.W - 3);
        const z = this.rng.int(2, w.D - 3);
        const h = tries < 40 ? flowerTop(x, z) : w.top(x, z);
        if (h < 1 || w.get(x, h, z) !== B.GRASS) continue;
        if (w.get(x, h + 1, z) !== B.AIR && B.KIND[w.get(x, h + 1, z)] !== B.K_PLANT) continue;
        at = [x + 0.5, h + 1 + 0.6 + this.rng.range(0, 0.4), z + 0.5];
      }
      if (!at) break;
      const c = this.critters.add('firefly', at[0], at[1], at[2]);
      if (c) {
        this.fireflies.push(c.id);
        this.broadcast({ t: 'cadd', critter: { id: c.id, type: c.type, name: c.name }, s: this.critters.pack().find((r) => r[0] === c.id), by: 0 });
      }
    }
  }

  // Animals and monsters that walked into someone, or into each other, step
  // back out. Players keep out of everything themselves, each on their own
  // page; someone riding is up on what they ride, which counts for them.
  keepApart(where) {
    const riding = this.critters.aboard();
    const people = [];
    for (const [id, w] of where) if (!riding.has(id)) people.push({ x: w.x, y: w.y, z: w.z, radius: BODY.radius, height: BODY.height, key: `p${id}` });
    this.critters.keepApart(this.world, [...people, ...this.monsters.boxes()]);
    if (this.monsters.list.length) this.monsters.keepApart(this.world, [...people, ...this.critters.boxes()]);
  }

  // ------------------------------------------------ monsters

  stepMonsters(dt, now, where) {
    // Dizzy for too long, with no friend to help: back to the nearest safe
    // place — before the monsters move, so nothing bumps them at the very
    // moment they come round.
    for (const p of this.players.values()) {
      if (p.online && p.dizzyUntil && now >= p.dizzyUntil) this.sendHome(p, now);
    }
    // (Who rides an animal is no safer from monsters than on foot: only a
    // vehicle or a fun park's ride keeps them out of reach.)
    const riding = this.safelyAboard();
    const people = [];
    for (const [id, w] of where) {
      const p = this.players.get(id);
      // Someone on a dragon's back is fair game, as the dragon under them:
      // a bump there takes its hearts (see hurt), never theirs.
      const dragon = this.dragonUnder(id);
      if (dragon) {
        people.push({ id, x: dragon.x, y: dragon.y, z: dragon.z, flying: w.flying, riding: false, mount: CRITTER_INFO.dragon.ride.radius, safeUntil: 0, dizzy: false });
        continue;
      }
      // On any other animal, as the animal under them, as wide as it is: a
      // bump takes their own HP, as on foot.
      const animal = this.animalUnder(id);
      if (animal) {
        people.push({ id, x: animal.x, y: animal.y, z: animal.z, flying: false, riding: false, mount: CRITTER_INFO[animal.type].ride.radius, safeUntil: p.safeUntil ?? 0, dizzy: (p.dizzyUntil ?? 0) > now, power: weaponOf(p.look?.weapon)?.power ?? 1 });
        continue;
      }
      // (power: the hearts a bop of theirs takes, by the toy weapon in their
      // hand: Toon Isle's Storm Gang comes tougher against mightier ones.)
      people.push({ id, x: w.x, y: w.y, z: w.z, flying: w.flying, riding: riding.has(id), safeUntil: p.safeUntil ?? 0, dizzy: (p.dizzyUntil ?? 0) > now, power: weaponOf(p.look?.weapon)?.power ?? 1 });
    }
    const adv = this.adventure;
    if (adv?.active) {
      for (const news of adv.step(this.world, dt, now, people, this.monsters, this.online)) {
        if (news.t === 'ambush') this.broadcast({ t: 'ambush', id: news.camp.id, n: news.count });
        // A chapter told in challenges (isle-quests.js): what everyone sees
        // and hears of them, what they change on the island, and each beaten.
        else if (news.t === 'qfx') this.broadcast(news);
        else if (news.t === 'cells') this.natureEdit(news.cells);
        else if (news.t === 'quest') this.questDone(news);
        // A chapter told in battles (isle-battles.js): the clouds rolling
        // back, what everyone sees of each battle, lightning out of the sky
        // and each won.
        else if (news.t === 'fog') this.broadcast(news);
        else if (news.t === 'bfx') this.broadcast(news);
        else if (news.t === 'sky') this.skyHurl(news, now);
        else if (news.t === 'battle') this.battleDone(news);
        else this.campFreed(news);
      }
      // The isle's hazards on the way (adventure.js stepHazards): shown
      // falling out of the sky, and a moment later, whoever is still under
      // one is hit (stepBossMoves, as for what a boss throws).
      if (this.shared) {
        for (const h of adv.stepHazards(this.world, now, people)) {
          const at = (q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)];
          const [first] = h.to;
          this.broadcast({ t: 'mfx', kind: 'hurl', id: 0, sky: true, what: h.what, from: at({ ...first, y: first.y + HAZARD.high }), to: h.to.map(at), ms: h.ms, r: h.reach });
          this.thrown.push({ monster: HAZARD_THROWER, what: h.what, to: h.to, reach: h.reach, bumps: h.bumps, at: now + h.ms });
        }
        // Nobody gets round a gate that is still shut (adventure.js
        // stepSneaks): whoever has, by sea or over a wall, goes back.
        for (const pid of adv.stepSneaks(this.world, now, people)) this.sendBack(this.players.get(pid), now);
        // A fake chest somebody came up beside (treasure.js): a Golden or
        // Wooden Mimic, after them.
        if (adv.fakesHere) for (const { chest, person } of adv.chests.fakesWoken(people)) this.springFake(chest, person);
      }
    }
    // (And on Toon Isle the Storm Gang goes for its beacons too: isle-battles.js.)
    const decoys = adv?.active ? adv.decoys() : [];
    const bumps = this.monsters.step(this.world, dt, now, decoys.length ? [...people, ...decoys] : people, isNight(this.env.time), { roam: this.settings.monsters, havens: adv?.havens(this.world), camps: adv });
    for (const m of this.monsters.takeGone()) adv?.guardGone(m, now);
    // The Queen Mosquito getting a heart back (monsters.js step): everyone
    // near sees the little hearts over her.
    const healed = this.monsters.takeHealed();
    if (healed.length) this.broadcast({ t: 'mheal', m: healed });
    // A Lava Ghost's breath of fire: the jet everyone sees, and whoever it
    // burned, with Knight Armor or a Fire Suit taking half of it.
    // (A boss's breath, as far and as wide as its own: bosses.js.)
    for (const m of this.monsters.takeFires()) {
      const breath = m.plan ? m.move : null;
      this.broadcast({ t: 'mfire', id: m.id, yaw: +m.yaw.toFixed(3), ms: breath?.ms ?? GHOST_FIRE.ms, ...(breath ? { r: breath.reach, a: breath.angle } : {}), ...(breath?.what ? { what: breath.what } : {}) });
    }
    // A Puffshroom's cloud of spores: the puff everyone sees, and whoever
    // was in it (Knight Armor takes half of that, too). A boss's reaches
    // further (and Bogmaw's is swamp gas).
    for (const u of this.monsters.takePuffs()) this.broadcast({ t: 'mfx', kind: 'spores', id: u.monster.id, x: +u.x.toFixed(2), y: +u.y.toFixed(2), z: +u.z.toFixed(2), ...(u.reach ? { r: u.reach } : {}), ...(u.what && u.what !== 'spores' ? { what: u.what } : {}) });
    for (const { monster: m, pid, spores, bumps, what } of this.monsters.takeBurns()) {
      const p = this.players.get(pid);
      if (!p) continue;
      // (A Swamp Hydra's venom and Rumble Rex's roar are no fire either.)
      const other = what === 'venom' || what === 'roar' ? what : null;
      if (spores || other) {
        const half = hasPower(p.look, 'armor');
        const n = bumps ?? SPORES.bumps;
        this.knock(p, now, hpAfterBump(p.hp, half ? n / 2 : n), { t: 'bump', pid, id: m.id, spores: true, x: +m.body.x.toFixed(2), z: +m.body.z.toFixed(2), ...(other ? { what: other } : {}) });
        continue;
      }
      const half = hasPower(p.look, 'armor') || hasPower(p.look, 'fireproof');
      const n = bumps ?? GHOST_FIRE.bumps;
      this.knock(p, now, hpAfterBump(p.hp, half ? n / 2 : n), { t: 'bump', pid, id: m.id, fire: true, ghost: true, x: +m.body.x.toFixed(2), z: +m.body.z.toFixed(2) });
    }
    this.stepBossMoves(now, riding);
    // The beasts' own (beasts.js): a howl for help, a blink away, and a heap of
    // bones getting up again.
    for (const u of this.monsters.takeCalls()) this.broadcast({ t: 'mfx', kind: 'howl', id: u.monster.id, x: +u.x.toFixed(2), y: +u.y.toFixed(2), z: +u.z.toFixed(2) });
    for (const u of this.monsters.takeBlinks()) {
      const at = (q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)];
      this.broadcast({ t: 'mfx', kind: 'blink', id: u.monster.id, from: at(u.from), to: at(u.to) });
    }
    for (const u of this.monsters.takeRises()) this.broadcast({ t: 'mfx', kind: 'rise', id: u.monster.id, x: +u.x.toFixed(2), y: +u.y.toFixed(2), z: +u.z.toFixed(2) });
    if (this.defense) this.stepDefense(now);
    for (const { monster, pid, bumps: n, charge, pounce } of bumps) {
      if (pid < 0) {
        // A beacon bumped (isle-battles.js), a heart off it.
        const fx = adv?.decoyBumped(pid, monster, now);
        if (fx) this.broadcast({ t: 'bfx', ...fx, m: monster.id });
        continue;
      }
      this.hurt(pid, monster, now, { bumps: n, charge, pounce });
    }
    // Mr. Mole coming up out of the ground beside someone: a burst of dirt
    // everyone sees, and his little grunt of arrival.
    for (const u of this.monsters.takeUps()) {
      this.broadcast({ t: 'mfx', kind: 'dirt', id: u.monster.id, x: +u.x.toFixed(2), y: +u.y.toFixed(2), z: +u.z.toFixed(2) });
    }
    // King Grumble landing: a thump everyone sees, and a moment later, whoever
    // was on the ground near him then is knocked over.
    for (const s of this.monsters.takeStomps()) {
      this.broadcast({ t: 'stomp', id: s.monster.id, x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), ...(s.reach !== STOMP.reach ? { r: s.reach } : {}) });
      this.stomps.push({ ...s, at: now + STOMP_SETTLE_MS });
    }
    for (const s of [...this.stomps]) {
      if (s.at > now) continue;
      this.stomps.splice(this.stomps.indexOf(s), 1);
      for (const p of this.players.values()) {
        if (!p.online || riding.has(p.id) || (p.dizzyUntil ?? 0) > now || now < (p.safeUntil ?? 0)) continue;
        if (Math.hypot(p.s[0] - s.x, p.s[2] - s.z) > (s.reach ?? STOMP.reach) || Math.abs(p.s[1] - s.y) > 2) continue;
        if (now - (p.airAt ?? -Infinity) <= AIR_GRACE_MS) continue;
        this.hurt(p.id, s.monster, now, { stomp: true, bumps: s.bumps });
      }
    }
  }

  // The bosses' moves as they come (bosses.js, monsters.js bossMove): a
  // charge or a leap about to come, shown to everyone before it does; a
  // bonk into a wall; and things thrown, shown flying, which a moment later
  // come down and hit whoever is still where each one comes down.
  stepBossMoves(now, riding) {
    for (const r of this.monsters.takeRears()) {
      const b = r.monster.body;
      this.broadcast({ t: 'mfx', kind: 'rear', id: r.monster.id, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), yaw: +r.yaw.toFixed(3), d: r.far, w: +(r.w ?? b.radius * 2).toFixed(2), ms: r.ms });
    }
    for (const l of this.monsters.takeLeaps()) this.broadcast({ t: 'mfx', kind: 'leap', id: l.monster.id, x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), r: l.reach, ms: l.ms });
    for (const k of this.monsters.takeBonks()) this.broadcast({ t: 'mfx', kind: 'bonk', id: k.monster.id, x: +k.x.toFixed(2), y: +k.y.toFixed(2), z: +k.z.toFixed(2) });
    for (const h of this.monsters.takeHurls()) {
      const at = (q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)];
      this.broadcast({ t: 'mfx', kind: 'hurl', id: h.monster.id, what: h.what, from: at(h.from), to: h.to.map(at), ms: h.ms, r: h.reach });
      this.thrown.push({ ...h, at: now + h.ms });
    }
    for (const h of [...this.thrown]) {
      if (h.at > now) continue;
      this.thrown.splice(this.thrown.indexOf(h), 1);
      for (const p of this.players.values()) {
        if (!p.online || riding.has(p.id) || (p.dizzyUntil ?? 0) > now || now < (p.safeUntil ?? 0)) continue;
        const spot = h.to.find((q) => Math.hypot(p.s[0] - q.x, p.s[2] - q.z) <= h.reach && Math.abs(p.s[1] - q.y) <= HURL_HIGH);
        if (spot) this.hurt(p.id, h.monster, now, { bumps: h.bumps, hurl: h.what, x: spot.x, z: spot.z });
      }
    }
  }

  // A monster bumped into someone, or its move hit them (how: stomp, King
  // Grumble's landing knocked them over; charge, a boss rushed into them;
  // hurl, what a boss threw came down on them, at x, z; bumps, how hard, if
  // not as hard as its bumps): some HP gone, and all that follows (see knock).
  hurt(pid, monster, now, how = {}) {
    const p = this.players.get(pid);
    if (!p) return;
    // (Toon Isle's Storm Gang bumps harder: isle-battles.js FIERCE.)
    const bumps = (how.bumps ?? monster.plan?.bump ?? kindOf(monster.kind).bump) * (monster.fierce ?? 1);
    const dragon = this.dragonUnder(pid);
    if (dragon) {
      this.bumpRide(dragon, Math.ceil(bumps), now);
      return;
    }
    const from = how.hurl ? how : monster.body;
    const msg = { t: 'bump', pid, id: monster.id, x: +from.x.toFixed(2), z: +from.z.toFixed(2) };
    if (isHeavy(monster.kind)) msg.big = true;
    if (monster.kind === 'spiky') msg.spiky = true;
    if (how.stomp) msg.stomp = true;
    if (how.charge) msg.charge = true;
    if (how.pounce) msg.pounce = true;
    if (how.hurl) msg.hurl = how.hurl;
    // Knight Armor (shop.js CLOTHES) takes half of it.
    this.knock(p, now, hpAfterBump(p.hp, hasPower(p.look, 'armor') ? bumps / 2 : bumps), msg);
  }

  // HP off someone, by whatever took it — a monster's bump, a boss's stomp,
  // the lava — with the safe moment after, and with none left, they sit
  // dizzy where they are on Adventure Isle while a friend there could come
  // and help them up; otherwise back they go to the nearest safe place,
  // with all their HP again. The message says what happened.
  knock(p, now, hp, msg) {
    p.hp = hp;
    p.bumpAt = now;
    p.healAt = now;
    p.safeUntil = now + SAFE_MS;
    Object.assign(msg, this.hpOf(p), { home: false });
    if (p.hp === 0) {
      if (this.adventure?.duel) {
        // (Out of HP in a duel with a weapon's soul: it is lost, this time.)
        this.adventure.lost = true;
        p.dizzyUntil = Infinity;
        Object.assign(msg, { dizzy: true, lost: true });
      } else if (this.adventure && this.helperFor(p.id, now)) {
        p.dizzyUntil = now + DIZZY_MS;
        msg.dizzy = true;
      } else {
        const at = this.goHome(p, now);
        Object.assign(msg, { home: true, ...this.hpOf(p), at });
      }
    }
    this.broadcast(msg);
  }

  // The wild dragons' fights (dragon.js): waking, the fire they breathe and
  // whoever it burns, and going back to sleep or wild again. What it does
  // as it goes shows in the animals' states (critters.js pack); each breath
  // and its burns are told as they come.
  stepDragons(now, where) {
    if (!this.online || !this.critters.list.some(isWild)) return;
    const riding = this.critters.aboard();
    const people = [];
    for (const [id, w] of where) {
      const p = this.players.get(id);
      people.push({ id, x: w.x, y: w.y, z: w.z, riding: riding.has(id), dizzy: (p.dizzyUntil ?? 0) > now, sheltered: underTent(this.world, w.x, w.y, w.z) });
    }
    const news = stepDragons(this.critters, people, now);
    for (const c of news.woke) this.broadcast({ t: 'dragon', id: c.id, fx: 'wake' });
    for (const { c, yaw } of news.fires) this.broadcast({ t: 'dragon', id: c.id, fx: 'fire', yaw: +yaw.toFixed(3), ms: FIRE.ms });
    for (const { c, pid } of news.burns) {
      const p = this.players.get(pid);
      if (!p || now < (p.safeUntil ?? 0)) continue;
      // Knight Armor or a Fire Suit (shop.js CLOTHES) takes half of it.
      const half = hasPower(p.look, 'armor') || hasPower(p.look, 'fireproof');
      this.knock(p, now, hpAfterBump(p.hp, half ? FIRE.bumps / 2 : FIRE.bumps), { t: 'bump', pid, id: c.id, fire: true, x: +c.x.toFixed(2), z: +c.z.toFixed(2) });
    }
    for (const c of news.slept) this.broadcast({ t: 'dragon', id: c.id, fx: 'sleep' });
    for (const c of news.wild) this.broadcast({ t: 'dragon', id: c.id, fx: 'wild' });
  }

  // Fire, at its rider's word: a tame dragon with someone on its back
  // breathes a short burst ahead of it (dragon.js RIDE_FIRE), at most about
  // once a second — the same flames a wild one pours, and every monster in
  // them takes one bop (the rider's, so it counts for them). A tired dragon
  // (its ride-hearts gone, see the bumps below) does nothing at all.
  dragonBreath(p, msg) {
    const c = this.critters.get(msg.id);
    if (!c || c.type !== 'dragon' || c.rider !== p.id || !canRide(c)) return;
    const now = this.now();
    const ride = rideOf(c);
    if ((ride.restUntil ?? 0) > now || now - ride.breathAt < RIDE_FIRE.every) return;
    ride.breathAt = now;
    this.broadcast({ t: 'dragon', id: c.id, fx: 'fire', yaw: +c.yaw.toFixed(3), ms: RIDE_FIRE.ms });
    // The monsters in the flames: each a heart off (the wild fire's reach and
    // cone, dragon.js inFlames), and pop with the last — told as any bop is.
    for (const m of [...this.monsters.list]) {
      // Mr. Mole under the ground: no fire reaches him there.
      if (m.under) continue;
      if (m.march) {
        if (this.inFlamesOf(c, m.body)) this.bopMarcher(p, m, now, 1);
        continue;
      }
      if (isBoss(m.kind)) {
        if (this.inFlamesOf(c, m.body)) this.bopKing(p, m, now, 1);
        continue;
      }
      if (!this.inFlamesOf(c, m.body)) continue;
      const hit = this.monsters.hit(m, p.id, { x: c.x, y: c.y, z: c.z }, now, 1, undefined, 'fire');
      if (hit.wait) continue;
      if (hit.hearts) {
        this.broadcast({ t: 'mhit', id: m.id, by: p.id, hearts: hit.hearts, ...(hit.still ? { still: true } : {}) });
        continue;
      }
      this.popMonster(p, m, now);
    }
  }

  // A monster popped by someone (bopped, landed on, burned, blasted): gone,
  // everyone told, a camp's to come back in a while — and a Gummy Bear
  // split into two Gummy Cubs where it was, keeping to the same camp. crit:
  // popped by a critical hit (crits.js), for everyone to see.
  // end: THE END was written on it (souls.js end), for all to see.
  popMonster(p, m, now, crit = false, end = false) {
    this.monsters.remove(m.id);
    const b = m.body;
    // (Out of it comes what it drops: loot.js.)
    const loot = this.dropLoot(m.kind, b, p, now, { hits: m.hits });
    this.broadcast({ t: 'pop', id: m.id, by: p.id, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), ...(loot ? { loot } : {}), ...(crit ? { crit: true } : {}), ...(end ? { end: true } : {}) });
    if (this.adventure?.active) this.adventure.credit(p.id, 'pops');
    // (A battle of Toon Isle may be waiting on it: isle-battles.js.)
    this.adventure?.popped(m);
    if (m.camp) this.adventure?.guardGone(m, now);
    if (m.kind === 'gummy') {
      for (const side of [-1, 1]) {
        const x = b.x + Math.cos(m.yaw) * side * 0.6;
        const z = b.z - Math.sin(m.yaw) * side * 0.6;
        const cub = this.monsters.add(this.world, x, b.y + 0.2, z, { camp: m.camp, kind: 'cub' });
        if (cub) Object.assign(cub.body, { vx: Math.cos(m.yaw) * side * 3, vy: 5, vz: -Math.sin(m.yaw) * side * 3 });
      }
    }
  }

  // ------------------------------------------------ loot (loot.js)

  // What a monster of this kind popped by p at `at` drops (lootOf), where each
  // thing comes down round it (lootSpots, or in the Land of Nod nodLootSpots),
  // lying there for whoever popped it and whoever helped (hits: when each
  // last bopped it) — or, for a boss (everyone), for everyone on the island,
  // flying to them in a moment. For the wire, as the pop tells it; null when
  // it drops nothing (in a duel with a weapon's soul, nothing does).
  dropLoot(kind, at, p, now, { hits = null, march = false, nod = null, everyone = false } = {}) {
    const adv = this.adventure;
    if (adv?.duel) return null;
    const rand = () => this.loot.rng.next();
    const things = lootOf(kind, rand, { level: adv?.story?.level ?? 1, march, nod });
    if (!things.length) return null;
    const helpers = [...(hits ?? [])].filter(([pid, t]) => pid !== p.id && now - t <= HELP_MS).map(([pid]) => pid);
    const to = everyone ? this.onlinePlayers().map((q) => q.id) : [p.id, ...helpers];
    const from = { x: at.x, y: at.y, z: at.z };
    const dream = adv?.dream;
    const spots = dream ? nodLootSpots(dream.space, from, things.length, rand) : lootSpots(this.world, from, things.length, rand, { fallback: { x: p.s[0], y: p.s[1], z: p.s[2] } });
    const made = this.loot.add(things, spots, to, now, everyone ? BOSS_LOOT_MS : undefined);
    return made.map(packLoot);
  }

  // A portal to the next stage opening by someone (portal-view.js), this one
  // won: told to everyone, so friends there have the same one. Never one near
  // another, far from whoever opens it, nor past so many.
  portalOp(p, msg) {
    const at = msg.at;
    if (!this.next || !Array.isArray(at) || at.length !== 3 || !at.every(finite)) return;
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    this.portals ??= [];
    if (this.portals.length >= 16 || far(at, p.s) > 12 || this.portals.some((o) => far(at, o) < PORTAL_NEAR)) return;
    this.portals.push([...at]);
    this.broadcast({ t: 'portal', at });
  }

  // Someone walked up to what lies there (ids): theirs, if they are near
  // enough to it as the island sees them, and not sitting dizzy.
  takeLoot(p, msg) {
    if (!Array.isArray(msg.ids) || !msg.ids.length) return;
    const now = this.now();
    if ((p.dizzyUntil ?? 0) > now) return;
    const [x, y, z] = p.s;
    const nod = Boolean(this.adventure?.dream);
    const near = (d) => (nod ? Math.hypot(d.x - x, d.y - y, d.z - z) <= TAKE_SLACK + 1 : Math.hypot(d.x - x, d.z - z) <= TAKE_SLACK && Math.abs(d.y - y) <= TAKE_SLACK);
    const got = this.loot.take(msg.ids.filter(Number.isInteger).slice(0, 32), near);
    if (got.length) this.giveLoot(got, p.id);
  }

  // Loot gone to whoever it is for, everyone told: picked up by `by` (who
  // gets it too, whether they helped or not), or (by 0) flown off by itself.
  // A heart is HP back for each of them, at once.
  giveLoot(list, by) {
    const now = this.now();
    for (const d of list) {
      d.to = [...new Set([...(by ? [by] : []), ...d.to])].filter((pid) => this.players.get(pid)?.online);
      if (d.k !== 'heart') continue;
      for (const pid of d.to) {
        const q = this.players.get(pid);
        if ((q.dizzyUntil ?? 0) > now || q.hp >= q.maxHp) continue;
        q.hp = Math.min(q.maxHp, q.hp + HEART_HP * d.n);
        this.sendToPid(pid, { t: 'hp', ...this.hpOf(q) });
      }
    }
    this.broadcast({ t: 'took', by, got: list.map((d) => ({ id: d.id, k: d.k, n: d.n, to: d.to })) });
  }

  // What has been lying about long enough flies off to whoever it is for.
  stepLoot(now) {
    if (!this.loot.list.length && !this.loot.over?.length) return;
    const due = this.loot.due(now);
    if (due.length) this.giveLoot(due, 0);
  }

  // ------------------------------------------------ Santa Claus (santa.js)

  // Santa on his way, as he goes: everyone told as he sets off, and each
  // present he lets down over the island lying there for whoever finds it, some
  // coins in it for everyone. He stays away while a race, a round of hide and
  // seek or a wave of monsters is on.
  stepSanta(now, where) {
    if (!this.santa) return;
    const busy = Boolean(this.race?.round || this.hideseek.round || this.defense?.marching);
    for (const news of this.santa.step(this.world, now, where, { busy })) {
      if (news.op !== 'drop') {
        this.broadcast({ t: 'santa', ...news });
        continue;
      }
      const everyone = this.onlinePlayers().map((q) => q.id);
      const made = this.loot.add([{ k: 'present', n: news.coins }], [news.to], everyone, now, DROP_LIFE_MS);
      this.broadcast({ t: 'santa', op: 'drop', from: news.from, loot: made.map(packLoot) });
    }
  }

  // Whether a monster's body stands in the flames a dragon breathes from
  // where it is (its middle, facing the way it faces).
  inFlamesOf(c, b) {
    return inFlames({ x: c.x, y: c.y, z: c.z }, c.yaw, b.x, b.y + b.height / 2, b.z);
  }

  // A bop at a wild dragon, from as far as an arm (or the toy weapon in it)
  // reaches: hearts off it, and with the last it is tame, and everyone who
  // bopped it in that fight has tamed it (their pages count it).
  hitDragon(p, msg) {
    const c = this.critters.get(msg.id);
    const now = this.now();
    if (!isWild(c) || (p.dizzyUntil ?? 0) > now || this.critters.aboard().has(p.id)) return;
    const weapon = weaponOf(p.look?.weapon);
    const r = CRITTER_INFO.dragon.ride;
    const at = { x: p.s[0], y: p.s[1], z: p.s[2] };
    if (bopGap(at, { x: c.x, y: c.y, z: c.z, radius: r.radius, height: r.height }, ARM_REACH + (weapon?.reach ?? 0) + BOP_SLACK) === null) return;
    this.dragonBlow(p, c, now, weapon, this.critOf(p, msg.n));
  }

  // A wild dragon taking a blow of theirs, with weapon in hand (or none):
  // twice over, a critical one (crits.js).
  dragonBlow(p, c, now, weapon, crit = false) {
    const hit = hitDragon(c, p.id, now, (weapon?.power ?? 1) * (crit ? CRIT_TIMES : 1));
    if (!hit || hit.wait) return;
    this.broadcast({ t: 'dhit', id: c.id, by: p.id, hearts: hit.hearts, max: hit.max, ...(crit ? { crit: true } : {}) });
    if (hit.tamed) {
      for (const q of this.players.values()) if (q.online && q.hp < q.maxHp && hit.fighters.includes(q.id)) this.allWellFor(q);
      this.broadcast({ t: 'tamed', id: c.id, by: hit.fighters, hero: p.id, name: c.name });
    }
  }

  // All HP back for one player who just won a fight.
  allWellFor(q) {
    q.hp = q.maxHp;
    this.sendToPid(q.id, { t: 'hp', ...this.hpOf(q) });
  }

  // Lava burns: standing in it takes twice a monster bump's HP off, again
  // and again while you stay in it, each hit as far apart as a bump. Riding
  // anything — the dragon, say — you are up out of it and safe, and so is
  // anyone in a Fire Suit (shop.js CLOTHES).
  stepLava(now) {
    if (this.world.theme !== 'volcano') return;
    const riding = this.critters.aboard();
    for (const p of this.players.values()) {
      if (!p.online || riding.has(p.id) || (p.dizzyUntil ?? 0) > now || now < (p.safeUntil ?? 0) || hasPower(p.look, 'fireproof')) continue;
      const s = p.s;
      if (this.world.get(Math.floor(s[0]), Math.floor(s[1] + 0.5), Math.floor(s[2])) !== B.LAVA) continue;
      this.knock(p, now, hpAfterBump(p.hp, LAVA_BUMPS), { t: 'bump', pid: p.id, lava: true });
    }
  }

  // A thunderstorm's lightning, and the fires it starts (fire.js). Every few
  // seconds a bolt strikes the highest of a few spots on the island, which
  // everyone sees and hears in the same place; what it hits may catch fire,
  // and fire spreads to what burns next to it, burning it away, and burns
  // whoever stands in it (not in a Fire Suit, nor up on a ride).
  stepStorm(now) {
    if (this.env.weather === 'storm') {
      if (!this.strikeAt) this.strikeAt = now + this.fireBetween(BLAZE.strikeMs);
      if (now >= this.strikeAt) {
        this.strikeAt = now + this.fireBetween(BLAZE.strikeMs);
        const spot = strikeSpot(this.world, this.fires.random);
        if (spot) {
          const caught = this.fires.random() < BLAZE.catches && this.fires.ignite(spot.x, spot.y, spot.z, now);
          this.broadcast({ t: 'strike', x: spot.x, y: spot.y, z: spot.z, fire: caught });
        }
      }
    } else this.strikeAt = 0;
    if (!this.fires.list.size) return;
    const { on, off, burnt } = this.fires.step(now, isRaining(this.env.weather));
    if (burnt.length) {
      const cells = [];
      for (let i = 0; i < burnt.length; i += 4) {
        const [x, y, z, id] = burnt.slice(i, i + 4);
        if (this.world.get(x, y, z) === id) continue;
        this.world.set(x, y, z, id);
        cells.push(x, y, z, id);
      }
      if (cells.length) {
        this.broadcast({ t: 'edit', by: 0, kind: 'nature', cells });
        this.changed();
      }
    }
    if (on.length || off.length) this.broadcast({ t: 'fire', on, off });
    const riding = this.critters.aboard();
    for (const p of this.players.values()) {
      if (!p.online || riding.has(p.id) || (p.dizzyUntil ?? 0) > now || now < (p.safeUntil ?? 0) || hasPower(p.look, 'fireproof')) continue;
      if (!this.fires.burning(p.s[0], p.s[1], p.s[2])) continue;
      this.knock(p, now, hpAfterBump(p.hp, BLAZE.bumps), { t: 'bump', pid: p.id, burn: true });
    }
  }

  fireBetween([lo, hi]) {
    return lo + this.fires.random() * (hi - lo);
  }

  // The watering can tapped at (x, y, z): any fire round there goes out.
  douse(p, msg) {
    if (!p || ![msg.x, msg.y, msg.z].every(finite)) return;
    // Only within reach of where they stand.
    if (Math.hypot(msg.x - p.s[0], msg.y - p.s[1], msg.z - p.s[2]) > 12) return;
    const off = this.fires.douse(msg.x, msg.y, msg.z);
    if (off.length) this.broadcast({ t: 'fire', on: [], off, by: p.id });
  }

  // The tame dragon someone is riding, and can still ride, or null.
  // The animal someone rides (or rides along on), not a vehicle, a fun
  // park's ride or a dragon (dragonUnder), or null.
  animalUnder(pid) {
    for (const c of this.critters.list) {
      if (c.rider !== pid && !c.passengers?.includes(pid)) continue;
      const info = CRITTER_INFO[c.type];
      return info?.ride && !info.vehicle && c.type !== 'dragon' ? c : null;
    }
    return null;
  }

  // Everyone aboard something that keeps monsters off them: a vehicle or a
  // fun park's ride, or a dragon (which takes the bumps itself: hurt).
  safelyAboard() {
    const out = this.critters.aboard();
    for (const pid of [...out]) if (this.animalUnder(pid)) out.delete(pid);
    return out;
  }

  dragonUnder(pid) {
    for (const c of this.critters.list) {
      if (c.rider === pid) return c.type === 'dragon' && canRide(c) && !(rideOf(c).restUntil > this.now()) ? c : null;
    }
    return null;
  }

  // A monster bumped into a ridden dragon (hurt): bumps of its hearts off
  // (the rider's HP never, they are safe up on its back), not too often, and
  // with none left the rider is set down beside it, unhurt, while the dragon
  // rests, too tired to ride, for a short while.
  bumpRide(c, bumps, now) {
    const ride = rideOf(c);
    if (now - ride.bumpAt < RIDE_BUMP_MS) return;
    ride.hearts = Math.max(0, ride.hearts - bumps * BUMP_HP);
    ride.bumpAt = now;
    ride.healAt = now;
    if (ride.hearts) {
      this.broadcast({ t: 'chearts', id: c.id, hearts: ride.hearts, max: ride.max });
      return;
    }
    ride.restUntil = now + RIDE_REST_MS;
    this.unride(c.rider);
    this.broadcast({ t: 'chearts', id: c.id, hearts: 0, max: ride.max, rest: RIDE_REST_MS });
  }

  // The tame dragons being ridden, as they go: their hearts come back by
  // themselves once no monster has been near for a while, and one resting
  // (see bumpRide) has all of them back when its rest is over.
  stepRides(now) {
    for (const c of this.critters.list) {
      // Only a rideable dragon has ride-hearts (a wild one's fight has its own).
      if (c.type !== 'dragon' || !c.ride || !canRide(c)) continue;
      const ride = c.ride;
      if (ride.restUntil) {
        if (now < ride.restUntil) continue;
        ride.restUntil = 0;
        ride.hearts = ride.max;
        ride.healAt = now;
        this.broadcast({ t: 'chearts', id: c.id, hearts: ride.hearts, max: ride.max });
        continue;
      }
      // No monster near for a while: a heart back, again and again until full.
      if (ride.hearts >= ride.max) continue;
      const near = this.monsters.list.some((m) => !m.march && Math.hypot(m.body.x - c.x, m.body.z - c.z) < RIDE_HEAL_NEAR);
      if (near || now - ride.healAt < RIDE_HEAL_MS) continue;
      ride.hearts++;
      ride.healAt = now;
      this.broadcast({ t: 'chearts', id: c.id, hearts: ride.hearts, max: ride.max });
    }
  }

  // Water boils away on a volcano island, and ice melts into water that
  // boils away in turn (see hookWorld for what is queued, and when): a
  // little at a time, as one edit everyone sees, so no one cell pops on its
  // own. What somebody has changed by hand since is left alone.
  stepMelts(now) {
    if (!this.melts.size) return;
    const cells = [];
    for (const [k, m] of this.melts) {
      if (m.at > now) continue;
      this.melts.delete(k);
      const id = this.world.get(m.x, m.y, m.z);
      if (id !== (m.to === B.WATER ? B.ICE : B.WATER)) continue;
      this.world.set(m.x, m.y, m.z, m.to);
      cells.push(m.x, m.y, m.z, m.to);
    }
    if (cells.length) {
      this.broadcast({ t: 'edit', by: 0, kind: 'nature', cells });
      this.changed();
    }
  }

  // HP comes back by itself, whatever took it: 20 every six seconds that
  // nothing has (ten, in the thick of a fight in the Land of Nod), for everyone
  // in, sent to them alone.
  healUp(now) {
    for (const p of this.players.values()) {
      if (!p.online) continue;
      if (p.hp >= p.maxHp || p.dizzyUntil) continue;
      const slow = this.adventure?.dream?.fighting(p.id) ? 0.6 : 1;
      const hp = hpBack(p.hp, p.maxHp, (now - Math.max(p.bumpAt ?? 0, p.healAt ?? 0)) * slow);
      if (hp === p.hp) continue;
      p.hp = hp;
      p.healAt = now;
      this.sendToPid(p.id, { t: 'hp', ...this.hpOf(p) });
    }
  }

  // Whether anyone else on the island could help someone up (nobody dizzy too).
  helperFor(pid, now) {
    for (const q of this.players.values()) if (q.online && q.id !== pid && !((q.dizzyUntil ?? 0) > now)) return true;
    return false;
  }

  // Back to the nearest safe place (the start, or a camp freed), safe, with
  // all their HP again. Returns where, as [x, y, z].
  goHome(p, now) {
    const at = this.adventure?.dream ? this.adventure.dream.homeFor(p.id) : this.adventure?.tale ? this.adventure.tale.homeFor() : this.adventure?.gig ? this.world.spawn : this.adventure ? this.adventure.homeFor(this.world, p.s[0], p.s[2]) : this.world.spawn;
    p.hp = p.maxHp;
    p.dizzyUntil = 0;
    p.healAt = now;
    p.safeUntil = now + SAFE_MS;
    p.s = [at.x, at.y, at.z, p.s[3], 0, 0];
    return [at.x, at.y, at.z];
  }

  sendHome(p, now) {
    const at = this.goHome(p, now);
    this.broadcast({ t: 'home', pid: p.id, at, ...this.hpOf(p) });
  }

  // Someone who got past a gate of the isle that is still shut, back to the
  // nearest safe place (the start, or a camp freed) as they are: no HP given
  // or taken, and safe from bumps for a moment as they land.
  sendBack(p, now) {
    if (!p || !this.adventure) return;
    const at = this.adventure.homeFor(this.world, p.s[0], p.s[2]);
    p.safeUntil = now + SAFE_MS;
    p.s = [at.x, at.y, at.z, p.s[3], 0, 0];
    this.broadcast({ t: 'home', pid: p.id, at: [at.x, at.y, at.z], why: 'gate', ...this.hpOf(p) });
  }

  // A friend tapping someone sitting dizzy, from beside them: up they get,
  // with some of their HP.
  help(p, msg) {
    const now = this.now();
    const q = this.players.get(msg.pid);
    if (!q?.online || q === p || !((q.dizzyUntil ?? 0) > now) || (p.dizzyUntil ?? 0) > now) return;
    if (Math.hypot(q.s[0] - p.s[0], q.s[1] - p.s[1], q.s[2] - p.s[2]) > HELP_REACH + 1.5) return;
    Object.assign(q, { dizzyUntil: 0, hp: helpHp(q.maxHp), bumpAt: now, healAt: now, safeUntil: now + SAFE_MS * 2 });
    this.broadcast({ t: 'helped', pid: q.id, by: p.id, ...this.hpOf(q) });
    if (this.adventure?.active) this.adventure.credit(p.id, 'helps');
  }

  // An HP potion drunk (shop.js, one out of the drinker's pocket at their
  // end): all their HP back at once, and up on their own if they were the
  // one sitting dizzy. With none missing, there is nothing to drink for.
  drank(p) {
    if (this.adventure?.duel) return;
    const now = this.now();
    const dizzy = (p.dizzyUntil ?? 0) > now;
    if (p.hp >= p.maxHp && !dizzy) return;
    p.hp = p.maxHp;
    p.dizzyUntil = 0;
    p.healAt = now;
    p.safeUntil = Math.max(p.safeUntil ?? 0, now + SAFE_MS);
    this.broadcast({ t: 'healed', pid: p.id, ...this.hpOf(p) });
  }

  // A hit from someone who owns that kind of monster's figure (the Monster
  // Gashapon's, in My collection) takes FIG_HEARTS more off it, so collecting
  // figures makes you stronger. Only where the camps are, the shared isle
  // Adventure Isle, and only the island's ordinary monsters and the camps'
  // guards: beasts, the chapters' bosses and King Grumble feel a blow from a
  // figure's owner as any other (see bop).
  figBonus(p, m) {
    if (!this.adventure || m.march || isBoss(m.kind) || isBeast(m.kind)) return 0;
    return p.figs?.includes(m.kind) ? FIG_HEARTS : 0;
  }

  // The luck of someone's swing numbered n, dealt a swing ahead: whether it
  // will land as a critical hit (crits.js). Says whether it will.
  dealLuck(p, n) {
    p.luck = { n, crit: critRoll(() => this.critRng.next()) };
    return p.luck.crit;
  }

  // A swing of someone's, by the number their page gives it (from 1 at the
  // island's welcome): a critical hit for every blow it lands, if the luck
  // dealt for it said so, and their next one's luck dealt — told to them alone
  // when it is critical, so their page can show it as it lands. A page from
  // before critical hits numbers no swing, and none of its swings is one.
  swung(p, n) {
    if (!p || !isSwing(n)) return;
    const swings = (p.swings ??= new Map());
    swings.delete(n);
    swings.set(n, p.luck?.n === n && p.luck.crit);
    // (A few back, for what a swing shot that lands after the next swing.)
    while (swings.size > SWINGS_KEPT) swings.delete(swings.keys().next().value);
    if (this.dealLuck(p, n + 1)) this.sendToPid(p.id, { t: 'luck', n: n + 1 });
  }

  // Whether a blow of someone's swing numbered n is a critical hit.
  critOf(p, n) {
    return isSwing(n) && p.swings?.get(n) === true;
  }

  // Jumping on a monster (msg.on): pop! Tapping one: a heart off it (more,
  // and from further, with a toy weapon in hand), and pop with the last.
  // (King Grumble takes a lot of either, a Big Bruiser a few landings, and
  // a Spiky is not landed on at all: see MonsterSim.step.) A tap of a swing
  // the luck made critical (msg.n, crits.js) takes twice as much of either.
  // One roaming about is bopped only on an island that has them roam; one of
  // a camp's, one marching, and a Golden or Wooden Mimic out of a fake chest
  // (springFake) on any.
  bop(p, msg) {
    if (!Number.isInteger(msg.id)) return;
    const now = this.now();
    const m = this.monsters.get(msg.id);
    if (!m || (!m.camp && !m.march && !isFakeMimic(m.kind) && !this.settings.monsters) || (p.dizzyUntil ?? 0) > now) return;
    // A King Punch (a bare fist held to charge, game.js): with an empty hand
    // it is a punch that reaches further round a wider arc (KING_REACH); with
    // the King's Punch Glove on, far further still (its wave) and harder (its
    // shock) than its plain bop. HP and XP are as a punch.
    const weapon = weaponOf(p.look?.weapon);
    const glove = msg.king === true && weapon?.key === 'punchglove' ? weapon : null;
    const king = Boolean(glove) || (msg.king === true && !weapon);
    const at = { x: p.s[0], y: p.s[1], z: p.s[2] };
    const landed = msg.on === true && this.monsters.landsOn(m.id, at);
    if (!landed && !this.monsters.canBop(m.id, at, king ? (glove ? KING_REACH + glove.wave : KING_REACH) : weapon?.reach ?? 0)) return;
    const crit = !landed && this.critOf(p, msg.n);
    const times = crit ? CRIT_TIMES : 1;
    if (!landed && weapon?.chain && !(weapon.soul && now - (p.boltAt ?? -Infinity) < WOLF_MS)) {
      p.boltAt = now;
      this.boltOn(p, m, now, weapon, crit);
    }
    if (m.march) {
      this.bopMarcher(p, m, now, (landed ? LAND_POWER : m.kind === 'king' ? (glove ? glove.king : king ? 1 : weapon?.king ?? 1) : (glove ? glove.shock : king ? 1 : weapon?.power ?? 1)) * times, crit);
      return;
    }
    if (isBoss(m.kind)) {
      this.bopKing(p, m, now, (glove ? glove.king : king ? 1 : weapon?.king ?? 1) * times, crit);
      return;
    }
    const land = kindOf(m.kind).land;
    if (landed && !land) return;
    let end = false;
    if (!landed || land !== Infinity) {
      const blow = ((landed ? land : (glove ? glove.shock : king ? 1 : weapon?.power ?? 1)) + this.figBonus(p, m)) * times;
      const hit = this.monsters.hit(m, p.id, at, now, blow, king ? (glove ? KING_PUSH + 4 : KING_PUSH) : weapon?.push, landed ? null : weapon?.key);
      if (hit.wait) return;
      end = !landed && writesEnd(weapon, m, hit, blow);
      if (hit.hearts && !end) {
        if (!landed && weapon?.daze) this.monsters.daze(m, now, weapon.daze);
        this.broadcast({ t: 'mhit', id: m.id, by: p.id, hearts: hit.hearts, ...(hit.still ? { still: true } : {}), ...(crit ? { crit: true } : {}) });
        return;
      }
    }
    this.popMonster(p, m, now, crit, end);
  }

  // Whether p's blows land on m at all: one roaming about only on an island
  // that has them roam; one of a camp's, one marching, and a Golden or Wooden
  // Mimic out of a fake chest (springFake) on any. Never while p sits dizzy.
  bopsLand(p, m, now) {
    return Boolean(m) && (m.camp || m.march || isFakeMimic(m.kind) || this.settings.monsters) && (p.dizzyUntil ?? 0) <= now;
  }

  // An aimed weapon's shot fired (shop.js aim), from the shooter's hand
  // (msg.f, [x, y, z]) at msg.v ([vx, vy, vz], blocks a second): friends
  // see it fly, and land where it lands, as their own page has it (aim.js).
  fling(conn, p, msg) {
    const weapon = weaponOf(p?.look?.weapon);
    const ok = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    if (!weapon?.aim || !ok(msg.f) || !ok(msg.v)) return;
    // From their hand, so near where they stand, and no quicker than it shoots.
    if (Math.hypot(msg.f[0] - p.s[0], msg.f[1] - p.s[1] - 1, msg.f[2] - p.s[2]) > 3) return;
    const speed = Math.hypot(...msg.v);
    if (!(speed > 0)) return;
    const k = Math.min(1, weapon.aim.speed / speed);
    const round = (a, by = 1) => a.map((n) => +(n * by).toFixed(2));
    this.broadcast({ t: 'fx', kind: 'fling', pid: p.id, w: weapon.key, f: round(msg.f), v: round(msg.v, k) }, conn);
  }

  // An aimed weapon's shot that hit the monster msg.id where the shooter's
  // page saw it (msg.x, msg.y, msg.z), of their swing numbered msg.n: a blow
  // of theirs (as a bolt's or a blast's is, weaponBlow), if it is near there
  // and within the weapon's range of them (aim.js fairShot) — once a swing.
  shot(p, msg) {
    if (!p || !Number.isInteger(msg.id) || !isSwing(msg.n)) return;
    const now = this.now();
    const weapon = weaponOf(p.look?.weapon);
    const m = this.monsters.get(msg.id);
    if (!weapon?.aim || !this.bopsLand(p, m, now) || m.under) return;
    // Of a swing of theirs, and one shot for each.
    if (!p.swings?.has(msg.n) || p.shot?.has(msg.n)) return;
    if (!fairShot(weapon, { x: p.s[0], y: p.s[1], z: p.s[2] }, m.body, { x: +msg.x, y: +msg.y, z: +msg.z })) return;
    (p.shot ??= new Set()).add(msg.n);
    while (p.shot.size > SWINGS_KEPT) p.shot.delete(p.shot.values().next().value);
    this.weaponBlow(p, m, now, weapon, { x: p.s[0], y: p.s[1], z: p.s[2] }, this.critOf(p, msg.n));
  }

  // A monster marching on a tower defense island tapped (or landed on):
  // power hearts off it, and with the last it goes pop, with bricks for it.
  // crit: it was a critical hit (power counts it already), for all to see.
  bopMarcher(p, m, now, power, crit = false) {
    const hit = this.defense?.tap(m, p.id, now, power);
    if (!hit || hit.wait) return;
    const told = crit ? { crit: true } : {};
    if (hit.hearts) {
      this.broadcast({ t: 'mhit', id: m.id, by: p.id, hearts: hit.hearts, march: true, ...told });
      return;
    }
    const { bricks } = this.defense.popped(m, this.monsters);
    const b = m.body;
    const loot = this.dropLoot(m.kind, b, p, now, { hits: m.hits, march: true });
    this.broadcast({ t: 'pop', id: m.id, by: p.id, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), bricks, ...(loot ? { loot } : {}), ...told });
    this.sendDefense();
  }

  // A blow of a weapon's that lands by itself, not with a swing's bop: a bolt
  // leaping on to it, or a blast round it. It is its owner's bop all the same,
  // and as critical as the swing it came of (crit).
  // from: where it comes from, to be knocked back away from.
  weaponBlow(p, m, now, weapon, from, crit = false) {
    const times = crit ? CRIT_TIMES : 1;
    if (m.march) {
      this.bopMarcher(p, m, now, weapon.power * times, crit);
      return;
    }
    if (isBoss(m.kind)) {
      this.bopKing(p, m, now, weapon.king * times, crit);
      return;
    }
    const blow = (weapon.power + this.figBonus(p, m)) * times;
    const hit = this.monsters.hit(m, p.id, from, now, blow, weapon.push, weapon.key);
    if (hit.wait) return;
    const end = writesEnd(weapon, m, hit, blow);
    if (hit.hearts && !end) {
      if (weapon.daze) this.monsters.daze(m, now, weapon.daze);
      this.broadcast({ t: 'mhit', id: m.id, by: p.id, hearts: hit.hearts, ...(hit.still ? { still: true } : {}), ...(crit ? { crit: true } : {}) });
      return;
    }
    this.popMonster(p, m, now, crit, end);
  }

  // A Thunder Spear's stab, landing on m (shop.js thunderspear): the bolt
  // leaps on to the nearest monster from there, and from that one to the next,
  // as many times as the spear's chain, each one taking the spear's blow (a
  // critical one, of a critical stab). It goes through no wall, and leaps no
  // further than BOLT_LEAP. Everyone sees it by the monsters it went through,
  // in order (m first, which bop goes on to hit).
  boltOn(p, m, now, weapon, crit = false) {
    const middle = ({ body: b }) => ({ x: b.x, y: b.y + b.height / 2, z: b.z });
    const path = [m];
    while (path.length <= weapon.chain) {
      const a = middle(path.at(-1));
      let next = null;
      let best = BOLT_LEAP;
      for (const q of this.monsters.list) {
        if (q.under || path.includes(q)) continue;
        const c = middle(q);
        const d = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z);
        if (d >= best) continue;
        if (raycast(this.world, a.x, a.y, a.z, c.x - a.x, c.y - a.y, c.z - a.z, d, (id) => B.SOLID[id] === 1)) continue;
        next = q;
        best = d;
      }
      if (!next) break;
      path.push(next);
    }
    this.broadcast({ t: 'fx', kind: 'bolt', pid: p.id, ids: path.map((q) => q.id) });
    for (let i = 1; i < path.length; i++) this.weaponBlow(p, path[i], now, weapon, middle(path[i - 1]), crit);
  }

  // A Bomb Rod thrown (shop.js bombrod), or a meteor called down with a Meteor
  // Staff: it pops where it lands, a few steps off, bopping every monster
  // caught in its blast — the thrower's bops, as any swing of theirs is — and
  // shaking the jewels out of any gem rocks there into their basket (tools.js
  // gemBlastEdit). The ground is never dug, and nothing anyone built, planted
  // or furnished is ever broken. Of a critical swing (msg.n), all it bops is
  // a critical hit.
  rodBlast(p, msg) {
    const now = this.now();
    const key = weaponOf(p.look?.weapon)?.key;
    const how = BLASTS[key];
    if ((p.dizzyUntil ?? 0) > now || !how) return;
    // Where it pops: a few steps the way they face, no further than it can
    // land, on the ground there (or in it, so a blast against a wall still
    // catches the gem rocks in the wall).
    const fx = Math.sin(p.s[3] ?? 0);
    const fz = Math.cos(p.s[3] ?? 0);
    const dist = Math.min(how.range, Math.max(0, +msg.d || 0));
    const x = Math.floor(p.s[0] + fx * dist);
    const z = Math.floor(p.s[2] + fz * dist);
    const y = Math.floor(p.s[1] + 0.5);
    if (!this.world.inBounds(x, y, z)) return;
    // Friends see it fly from the thrower's hand, arcing down to it (or fall
    // out of the sky at it), and it pops as it lands (stepRodBombs), from where
    // they threw it.
    this.broadcast({ t: 'fx', kind: how.fx, pid: p.id, x: +p.s[0].toFixed(2), y: +(p.s[1] + 1).toFixed(2), z: +p.s[2].toFixed(2), tx: x + 0.5, tz: z + 0.5 });
    this.rodBombs.push({ pid: p.id, key, x, y, z, from: { x: p.s[0], y: p.s[1], z: p.s[2] }, at: now + how.ms, crit: this.critOf(p, msg.n) });
  }

  // The Bomb Rod's little bombs, and meteors, landing.
  stepRodBombs(now) {
    if (!this.rodBombs.length) return;
    const landed = this.rodBombs.filter((bomb) => bomb.at <= now);
    this.rodBombs = this.rodBombs.filter((bomb) => bomb.at > now);
    for (const bomb of landed) {
      const p = this.players.get(bomb.pid);
      if (p) this.rodBurst(p, bomb, now);
    }
  }

  rodBurst(p, { key, x, y, z, from, crit = false }, now) {
    const weapon = weaponOf(key);
    const { blast } = BLASTS[key];
    const meteor = key === 'meteorstaff';
    const caught = (b) => Math.hypot(b.x - x - 0.5, b.z - z - 0.5) <= blast + b.radius && b.y <= y + blast + 1 && b.y + b.height >= y - blast;
    // The monsters in the blast: each takes a bop of the thrower's.
    for (const m of [...this.monsters.list]) {
      if (!m.under && caught(m.body)) this.weaponBlow(p, m, now, weapon, from, crit);
    }
    // A meteor catches a wild dragon too (a bomb is too little to trouble one).
    if (meteor) {
      const { radius, height } = CRITTER_INFO.dragon.ride;
      for (const c of [...this.critters.list]) {
        if (isWild(c) && caught({ x: c.x, y: c.y, z: c.z, radius, height })) this.dragonBlow(p, c, now, weapon, crit);
      }
    }
    // The gem rocks caught in it: their jewels, and the boom everyone hears.
    const plan = gemBlastEdit(this.world, x, y, z, meteor ? blast : undefined);
    if (plan.cells.length) {
      for (let i = 0; i < plan.cells.length; i += 4) this.world.set(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2], plan.cells[i + 3]);
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'pick', cells: plan.cells });
      this.changed();
    }
    this.broadcast({ t: 'fx', kind: 'blast', x: x + 0.5, y: y + 0.5, z: z + 0.5, by: p.id, gems: plan.collected, ...(meteor ? { meteor: true } : {}) });
  }

  // The volcano island's crater erupting on its own (shared/volcano.js): a rumble, then a fountain of lava and lava bombs out of the crater, every few minutes. It is all a show told to everyone as 'vfx' — nothing is set in the world, so an island saved and opened again shows no trace of one. Each bomb bursts where it lands, and the splash it leaves burns anyone standing in it while it is still hot, as lava does; Knight Armor takes half of that, and a Fire Suit all of it (as with a monster's bump); riding anything, you are up out of it. Never on Adventure Isle (hookWorld).
  stepVolcano(now) {
    const v = this.volcano;
    if (!v) return;
    // What the eruption does as it goes, told to everyone at once.
    for (const msg of v.step(now)) {
      if (msg.kind === 'bomb') {
        // The bomb comes down this long from now: remember it, so its burst
        // lands on the host's word too.
        msg.at = now + msg.ms;
        this.lavaBombs.push(msg);
      }
      this.broadcast(msg);
    }
    // Each bomb as it lands: a pop like a Mining Bomb's and its splash.
    for (const bomb of this.lavaBombs.filter((b) => b.at <= now)) {
      const splash = v.splashAt(bomb.to[0], bomb.to[1], bomb.to[2], now);
      this.broadcast({ t: 'vfx', kind: 'splash', id: bomb.id, at: bomb.to, keep: splash ? SPLASH_COOL_MS : 0 });
    }
    this.lavaBombs = this.lavaBombs.filter((b) => b.at > now);
    // The splashes cooling away, and whoever is standing in one still hot.
    for (const gone of v.stepSplashes(now)) this.broadcast({ t: 'vfx', kind: 'cool', at: [gone.x + 0.5, gone.y, gone.z + 0.5] });
    if (!v.going && !this.lavaBombs.length && !v.splashes.size) return;
    // Riding anything, you are up out of it, as out of lava (stepLava).
    const riding = this.critters.aboard();
    for (const p of this.players.values()) {
      if (!p.online || riding.has(p.id) || (p.safeUntil ?? 0) > now || (p.dizzyUntil ?? 0) > now) continue;
      if (hasPower(p.look, 'fireproof')) continue;
      if (!v.burning(p.s[0], p.s[1], p.s[2], now)) continue;
      this.knock(p, now, hpAfterBump(p.hp, hasPower(p.look, 'armor') ? LAVA_BUMPS / 2 : LAVA_BUMPS), { t: 'bump', pid: p.id, lava: true });
    }
  }

  // ------------------------------------------------ tower defense

  // Start pressed, or a tower built on a pad (or made bigger) by someone
  // standing by it. Anyone on the island can do either.
  defendOp(conn, p, msg) {
    const def = this.defense;
    if (!def) return;
    const now = this.now();
    if (msg.cmd === 'start') {
      if (!def.start(now, this.online, lifelike(this.world.theme))) return;
      this.broadcast({ t: 'dwave', k: 'start', wave: def.wave, by: p.id });
      this.sendDefense();
      return;
    }
    if (msg.cmd !== 'build' || !Number.isInteger(msg.pad)) return;
    const pad = def.padById(msg.pad);
    if (!pad || Math.hypot(p.s[0] - pad.x, p.s[2] - pad.z) > BUILD_REACH + 1 || Math.abs(p.s[1] - pad.y) > 4) return;
    const made = def.build(pad.id);
    if (made.no) {
      if (made.no === 'bricks') this.notice(conn, `That takes 🧱 ${made.cost} bricks. Pop monsters to get more!`);
      return;
    }
    // Over anyone standing there, it goes up anyway (their page lifts them out of it).
    const cells = made.cells;
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
    this.broadcast({ t: 'tower', pad: pad.id, level: made.level, by: p.id });
    this.sendDefense();
    this.changed();
  }

  // The wave moving on (after the monsters have): towers' bubbles, monsters
  // popped by them or getting to the Star Stone, and the wave done or lost.
  stepDefense(now) {
    const def = this.defense;
    const zaps = [];
    for (const n of def.step(this.world, now, this.monsters)) {
      const b = n.monster?.body;
      switch (n.t) {
        case 'zap':
          zaps.push([n.pad.id, n.monster.id, n.hearts]);
          break;
        case 'pop':
          this.broadcast({ t: 'pop', id: n.monster.id, by: 0, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), bricks: n.bricks });
          break;
        case 'leak':
          this.broadcast({ t: 'leak', id: n.monster.id, hearts: n.hearts, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2) });
          break;
        case 'lost':
          this.popAll(n.gone);
          this.broadcast({ t: 'dwave', k: 'lost', wave: n.wave });
          break;
        case 'clear':
          this.broadcast({ t: 'dwave', k: 'clear', wave: n.wave, bricks: n.bricks, won: n.won, by: this.onlinePlayers().map((q) => q.id) });
          this.changed();
          break;
        default:
          break;
      }
    }
    if (zaps.length) this.broadcast({ t: 'zap', z: zaps });
    if (zaps.length) this.sendDefense();
  }

  // Monsters gone home all at once (by: nobody), each with a pop.
  popAll(gone) {
    for (const m of gone) {
      const b = m.body;
      this.broadcast({ t: 'pop', id: m.id, by: 0, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2) });
    }
  }

  // The defense as it is now, to everyone, when anything in it changed.
  sendDefense() {
    const pack = this.defense.pack(this.monsters);
    const text = JSON.stringify(pack);
    if (text === this.defSent) return;
    this.defSent = text;
    this.broadcast({ t: 'def', ...pack });
  }

  // ------------------------------------------------ the video arcade

  // Play pressed at an arcade machine, a bop at a blob, or a card turned
  // over: anyone standing near the machine it is at (leaving it, from
  // wherever they have got to). The games themselves run along in tick, and
  // what each of these did is told to everyone in the 'arc' that follows
  // (and at once, for a bop or a pair, in 'arcfx').
  arcadeOp(conn, p, msg) {
    if (msg.op === 'leave') {
      if (this.arcade.left(p.id)) this.sendArcade();
      return;
    }
    if (![msg.x, msg.y, msg.z].every(Number.isInteger)) return;
    const game = gameOfBlock(this.world.get(msg.x, msg.y, msg.z));
    if (!game) return;
    const now = this.now();
    if (Math.hypot(p.s[0] - msg.x - 0.5, p.s[2] - msg.z - 0.5) > REACH + 1 || Math.abs(p.s[1] - msg.y) > 4) return;
    const key = keyOf(msg.x, msg.y, msg.z);
    if (msg.op === 'play') {
      this.arcade.play(msg.x, msg.y, msg.z, game, p.id, now);
      this.sendArcade();
      return;
    }
    if (msg.op === 'bop') {
      const fx = this.arcade.bop(key, msg.i, p.id, now);
      if (!fx) return;
      this.broadcast({ t: 'arcfx', ...fx });
      this.sendArcade();
      return;
    }
    // Catching Sticks (sticks.js), for those at it: its bottom button, a stick
    // put up, its top button, and a catch.
    const s = this.arcade.sessions.get(key);
    if (s?.game === 'sticks' && s.players.includes(p.id)) {
      if (msg.op === 'catch') {
        const fx = catchStick(s, msg.i, p.id, now);
        if (fx) this.broadcast({ t: 'arcfx', ...fx });
      } else if (msg.op === 'power') powerOn(s);
      else if (msg.op === 'hang') hangStick(s, msg.i);
      else if (msg.op === 'start') startSticks(s, now, this.arcade.rng);
      this.sendArcade();
      return;
    }
    if (msg.op === 'flip') {
      for (const fx of this.arcade.flip(key, msg.i, p.id, now)) this.broadcast({ t: 'arcfx', ...fx });
      this.sendArcade();
    }
  }

  // ------------------------------------------------ hide and seek

  // 🙈 I'll be it! from anyone on the island (a round with everyone else on
  // it hiding), or 🏳️ Stop from the seeker or the island's owner.
  hideSeekOp(conn, p, msg) {
    const now = this.now();
    if (msg.op === 'start') {
      const ids = this.onlinePlayers().map((q) => q.id);
      const res = this.hideseek.start(p.id, ids, now);
      if (res.why === 'alone') this.notice(conn, 'Hide and seek needs a friend on the island to hide!', 'info');
      else if (res.why === 'busy') this.notice(conn, 'A round of hide and seek is going already!', 'info');
      if (!res.ok) return;
      this.broadcast({ t: 'hsfx', f: 'start', seeker: p.id });
      this.sendHideSeek();
      return;
    }
    if (msg.op === 'stop') {
      const r = this.hideseek.round;
      if (!this.hideseek.playing || (r.seeker !== p.id && p.id !== this.host)) return;
      this.broadcast({ t: 'hsfx', ...this.hideseek.end(now, 'stopped') });
      this.sendHideSeek();
    }
  }

  // Someone gone from the island, out of a round of hide and seek.
  hideSeekLeft(pid) {
    const fx = this.hideseek.left(pid, this.now());
    if (!fx.length) return;
    for (const f of fx) this.broadcast({ t: 'hsfx', ...f });
    this.sendHideSeek();
  }

  // The round to everyone, as it changes (a new phase, someone found): each
  // page counts its time down by itself from there.
  sendHideSeek() {
    const pack = this.hideseek.pack(this.now());
    const text = JSON.stringify(pack && { ...pack, left: 0 });
    if (text === this.hsSent) return;
    this.hsSent = text;
    this.broadcast({ t: 'hs', s: pack });
  }

  // ------------------------------------------------ the escape house

  // An escape island's escape house (escape.js): where it is, and when it
  // was first played since it was last locked up and when last left. Null
  // on any other island. Nothing of it is saved but the house itself.
  escapeSim() {
    if (this.escape === undefined) {
      const house = escapeHouse(this.world);
      this.escape = house ? { house, startedAt: 0, idleSince: 0 } : null;
    }
    return this.escape;
  }

  // A button pressed, a crate opened or a dial turned in the escape house,
  // by someone standing at it: the house changes for everyone, and everyone
  // hears what came of it ({ t: 'escfx' }: escape.js useEscape's fx, who did
  // it, and on the way out, how long it took since the first puzzle).
  escapeOp(conn, p, msg) {
    const esc = this.escapeSim();
    if (!esc || !Array.isArray(msg.at) || msg.at.length !== 3 || !msg.at.every(Number.isInteger)) return;
    const [x, y, z] = msg.at;
    if (!puzzleAt(this.world, x, y, z)) return;
    if (Math.hypot(p.s[0] - x - 0.5, p.s[2] - z - 0.5) > REACH + 1 || Math.abs(p.s[1] - y) > 4) return;
    const used = useEscape(this.world, esc.house, x, y, z);
    if (!used) return;
    const now = this.now();
    if (!esc.startedAt) esc.startedAt = now;
    this.islandCells(used.cells);
    const fx = { t: 'escfx', ...used.fx, by: p.id, at: msg.at };
    if (fx.out) fx.ms = now - esc.startedAt;
    this.broadcast(fx);
  }

  // Blocks the island itself changes (x, y, z, id, …), for everyone.
  islandCells(cells) {
    const applied = [];
    for (let i = 0; i < cells.length; i += 4) {
      const [x, y, z, id] = cells.slice(i, i + 4);
      if (this.world.get(x, y, z) === id) continue;
      this.world.set(x, y, z, id);
      applied.push(x, y, z, id);
    }
    if (!applied.length) return;
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: applied });
    this.changed();
  }

  // Once the house has been played, and nobody has been in it for a while,
  // it locks up again with new puzzles: everything in it built again, and
  // whoever is about told so.
  stepEscape(now, where) {
    const esc = this.escapeSim();
    if (!esc || now - (esc.checkedAt ?? 0) < 1000) return;
    esc.checkedAt = now;
    const inside = [...where.values()].some((w) => inHouse(esc.house, w.x, w.y, w.z));
    if (inside || !houseUsed(this.world, esc.house)) {
      esc.idleSince = 0;
      return;
    }
    if (!esc.idleSince) esc.idleSince = now;
    if (now - esc.idleSince < RESET_MS) return;
    const cells = [...houseCells(esc.house)];
    const before = cells.map(([x, y, z]) => this.world.get(x, y, z));
    buildHouse(this.world, esc.house, new Rng((this.random() * 0x100000000) >>> 0));
    const changed = [];
    cells.forEach(([x, y, z], i) => {
      const id = this.world.get(x, y, z);
      if (id !== before[i]) changed.push(x, y, z, id);
    });
    if (changed.length) {
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: changed });
      this.changed();
    }
    Object.assign(esc, { startedAt: 0, idleSince: 0 });
    this.broadcast({ t: 'escfx', f: 'reset' });
  }

  // ------------------------------------------------ races

  // A racing island's races (race.js), or a Dragon Race Island's (skyrace.js),
  // never saved: null on any other island.
  raceSim() {
    if (this.race === undefined) {
      const track = raceTrack(this.world) ?? skyCourse(this.world);
      this.race = track ? new RaceSim(track) : null;
    }
    return this.race;
  }

  // 🏁 Race! from someone driving a go-kart on a racing island (everyone in
  // a kart lines up, and the island's other karts race too, driven by the
  // computer), or 🏳️ Stop from whoever called it or the island's owner. On a
  // Dragon Race Island, its dragons for go-karts.
  raceOp(conn, p, msg) {
    const race = this.raceSim();
    if (!race) return;
    const now = this.now();
    if (msg.op === 'start') {
      const { mounts, near, kind } = race.course;
      const kart = this.critters.list.find((c) => c.rider === p.id);
      if (!kart || !mounts(kart.type)) {
        this.notice(conn, kind === 'sky' ? 'Climb on a dragon to start a race!' : 'Get in a go-kart to start a race!', 'info');
        return;
      }
      const free = this.critters.list.filter((c) => mounts(c.type) && !c.rider && !c.passengers?.some(Boolean) && near(c, 1));
      const res = race.start(p.id, free, now);
      if (res.why === 'busy') this.notice(conn, 'A race is going already!', 'info');
      if (!res.ok) return;
      this.broadcast({ t: 'rcfx', f: 'start', by: p.id });
      this.sendRace();
      return;
    }
    if (msg.op === 'stop') {
      const r = race.round;
      if (!race.playing || (r.by !== p.id && p.id !== this.host)) return;
      this.broadcast({ t: 'rcfx', ...race.end(now, 'stopped') });
      this.sendRace();
    }
  }

  raceLeft(pid) {
    if (!this.race?.round) return;
    for (const f of this.race.left(pid, this.now())) this.broadcast({ t: 'rcfx', ...f });
    this.sendRace();
  }

  // The race to everyone, as it changes (a new phase, a lap, a place):
  // each page counts its time down by itself from there.
  sendRace() {
    const pack = this.race.pack(this.now());
    const text = JSON.stringify(pack && { ...pack, left: 0 });
    if (text === this.raceSent) return;
    this.raceSent = text;
    this.broadcast({ t: 'rc', s: pack });
  }

  // ------------------------------------------------ Go

  // At a Go board: sitting down to play (a new game of Go or Gomoku, or the
  // empty seat of one), a fresh board (of either game), calling the AI friend over, a stone, a pass,
  // giving up, or getting up. Anyone near the board, as for the arcade; a
  // stone that cannot go there is told of in a 'gofx' 'no', for the page to
  // say why (and the AI friend to explain).
  goOp(conn, p, msg) {
    if (![msg.x, msg.y, msg.z].every(Number.isInteger) || !isGoBoard(this.world.get(msg.x, msg.y, msg.z))) return;
    const k = keyOf(msg.x, msg.y, msg.z);
    if (msg.op === 'leave') {
      if (this.go.leave(k, p.id)) this.sendGo();
      return;
    }
    if (Math.hypot(p.s[0] - msg.x - 0.5, p.s[2] - msg.z - 0.5) > GO_REACH + 1 || Math.abs(p.s[1] - msg.y) > 4) return;
    let fx = [];
    const kind = msg.kind === 'gomoku' ? 'gomoku' : 'go';
    if (msg.op === 'sit') fx = this.go.sit(msg.x, msg.y, msg.z, p.id, p.ai === true, kind);
    else if (msg.op === 'new') fx = this.go.restart(k, p.id, msg.n, msg.kind === undefined ? null : kind);
    else if (msg.op === 'call') {
      if (!this.onlinePlayers().some((q) => q.ai)) {
        this.notice(conn, 'The AI friend is not on this island right now. 💌 Invite it from 👫 Players, then ask again!', 'info');
        return;
      }
      fx = this.go.call(k, p.id);
    } else if (msg.op === 'move') {
      const res = this.go.move(k, p.id, msg.i);
      fx = Array.isArray(res) ? res : [{ k, f: 'no', by: p.id, i: msg.i, why: res.why }];
    } else if (msg.op === 'pass') fx = this.go.pass(k, p.id);
    else if (msg.op === 'resign') fx = this.go.resign(k, p.id);
    for (const f of fx) this.broadcast({ t: 'gofx', ...f });
    this.sendGo();
  }

  // The games of Go, to everyone, as they change.
  sendGo() {
    const pack = this.go.pack();
    const text = JSON.stringify(pack);
    if (text === this.goSent) return;
    this.goSent = text;
    this.broadcast({ t: 'go', s: pack });
  }

  // A machine gone (picked up, say): its game goes with it.
  arcadeGone(x, y, z) {
    if (this.arcade.removeAt(x, y, z)) this.sendArcade();
  }

  // The games at the arcade machines, to everyone, as they change.
  sendArcade() {
    const pack = this.arcade.pack(this.now());
    const text = JSON.stringify(pack);
    if (text === this.arcSent) return;
    this.arcSent = text;
    this.broadcast({ t: 'arc', s: pack });
  }

  // A bop for the lair's boss (the chapter's: bosses.js): nothing in its
  // bubble, otherwise a heart (three while it sits dazed; it is too big to
  // knock back); with none left it goes pop, and the whole stage is won.
  // crit: a critical hit (times counts it already), for everyone to see.
  bopKing(p, m, now, times = 1, crit = false) {
    const hit = this.adventure?.hitKing(p.id, now, now < (m.dazed ?? 0), times);
    if (!hit || hit.wait) return;
    if (hit.shielded) {
      this.broadcast({ t: 'kinghit', id: m.id, by: p.id, shielded: true });
      return;
    }
    this.adventure.credit(p.id, 'boss', times);
    const msg = { t: 'kinghit', id: m.id, by: p.id, hearts: hit.hearts, max: hit.max };
    if (hit.dazed) msg.dazed = true;
    if (crit) msg.crit = true;
    // King Grumble puffing himself up, at the end of the story: his helpers
    // come running as he does.
    if (hit.second) {
      msg.second = true;
      m.dazed = 0;
    }
    this.broadcast(msg);
    if (hit.beaten) this.winAdventure(p, m);
  }

  // A camp of Adventure Isle freed: its monsters go pop, its gloomy ground
  // turns back into the island's own, and everyone hears (and, with the
  // last camp, that the boss's bubble popped).
  // One of Jinx's challenges beaten (isle-quests.js): its lock on the bell's
  // cage lit, everyone told (and who beat it: a key quiz for them, as for a
  // camp freed) — and with that the last, the cage opens and the stage is won.
  questDone(news) {
    const q = news.quest;
    this.natureEdit(news.cells);
    this.broadcast({ t: 'quest', id: q.id, by: news.by, ...(news.won ? { won: true } : {}) });
    if (news.won) {
      const bell = this.adventure.hub?.bell ?? [this.world.spawn.x, this.world.spawn.y, this.world.spawn.z];
      this.broadcast({ t: 'won', by: this.onlinePlayers().map((p) => p.id), x: bell[0] + 0.5, y: bell[1], z: bell[2] + 0.5, board: this.stageBoard() });
      this.allWell();
    }
    this.changed();
  }

  // Lightning thrown down out of the sky (Baron Bluster's, up on his cloud:
  // isle-battles.js): shown falling on its red rings, and a moment later
  // whoever is still under one is hit, as by what a boss throws.
  skyHurl(h, now) {
    const at = (q) => [+q.x.toFixed(2), +q.y.toFixed(2), +q.z.toFixed(2)];
    this.broadcast({ t: 'mfx', kind: 'hurl', id: h.id, sky: true, what: h.what, from: at(h.from), to: h.to.map(at), ms: h.ms, r: h.reach });
    const monster = this.monsters.get(h.id) ?? HAZARD_THROWER;
    this.thrown.push({ monster, what: h.what, to: h.to, reach: h.reach, bumps: h.bumps, at: now + h.ms });
  }

  // A battle of Toon Isle won (isle-battles.js): its lamp lit on the Sky
  // Lantern, everyone told (and who was there: a key quiz for them, as for a
  // camp freed) — and with that the last, the Sky Lantern shines, the Cloud
  // Blanket blows away and the stage is won.
  battleDone(news) {
    const b = news.battle;
    this.natureEdit(news.cells);
    this.broadcast({ t: 'battle', id: b.id, by: news.by, ...(news.won ? { won: true } : {}) });
    if (news.won) {
      if (news.fog?.length) this.broadcast({ t: 'fog', a: news.fog, all: true });
      const at = this.adventure.hub?.lantern ?? [this.world.spawn.x, this.world.spawn.y, this.world.spawn.z];
      this.broadcast({ t: 'won', by: this.onlinePlayers().map((p) => p.id), x: at[0] + 0.5, y: at[1], z: at[2] + 0.5, board: this.stageBoard() });
      this.allWell();
    }
    this.changed();
  }

  // Battles won and clouds rolled back before (kept over a restart:
  // server/adventure.js), as they were again, with nobody there to see.
  restoreBattles(ids, fog = '') {
    const cells = this.adventure?.restoreBattles(this.world, ids, fog) ?? [];
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
  }

  // Challenges beaten before (kept over a restart: server/adventure.js),
  // beaten again with nobody there to see.
  restoreQuests(ids) {
    const cells = this.adventure?.restoreQuests(this.world, ids) ?? [];
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
  }

  // A dream of the Land of Nod moved on (nod/dream.js): its frights, and what
  // everyone sees of them — each blow as it is wound up, and the rest of it.
  stepDream(dream, dt, now, where) {
    for (const p of this.players.values()) {
      if (p.online && p.dizzyUntil && now >= p.dizzyUntil) this.sendHome(p, now);
    }
    const people = [];
    for (const [id, w] of where) {
      const p = this.players.get(id);
      people.push({ id, x: w.x, y: w.y, z: w.z, dizzy: (p.dizzyUntil ?? 0) > now });
    }
    const out = dream.step(dt, now, people);
    for (const a of out.acts) this.broadcast({ t: 'na', ...a });
    this.dreamNews(dream, out.fx);
    if (out.gone.length) this.broadcast({ t: 'nx', k: 'gone', ids: out.gone });
    for (const { n, by } of out.done) this.nightmareOver(n, by);
    // Where they all are, ten times a second while there are any.
    const any = dream.frights.list.length > 0;
    if ((any || this.frightsSent) && this.online > 0) this.broadcast({ t: 'nf', f: dream.frights.pack() });
    this.frightsSent = any;
  }

  // What there is to see in a dream (nod/dream.js): everyone told. A Golden
  // or Wooden Mimic just woken out of a fake chest is among the frights before
  // the chest goes, so it never blinks out between the two on anyone's page.
  dreamNews(dream, fx) {
    if (fx.some((f) => f.k === 'mimic')) {
      this.broadcast({ t: 'nf', f: dream.frights.pack() });
      this.frightsSent = true;
    }
    for (const f of fx) this.broadcast({ t: 'nx', ...f });
  }

  // How the adventure is going, for someone (me) arriving: in a story of the
  // Storybook, with the stars they have picked up in it already.
  adventureFor(me) {
    const a = this.adventure?.describe() ?? null;
    if (a?.book && me) a.book.stars = this.adventure.tale.starsOf(me.id);
    return a;
  }

  // A story of the Storybook moved on (book/tale.js): its bookmarks lit as
  // anyone gets to them, its foes back, its boss's moves — and the story's
  // clock, twice a second, for every page to keep in step with.
  stepTale(tale, now, where) {
    for (const p of this.players.values()) {
      if (p.online && p.dizzyUntil && now >= p.dizzyUntil) this.sendHome(p, now);
    }
    const people = [];
    for (const [id, w] of where) {
      const p = this.players.get(id);
      people.push({ id, x: w.x, y: w.y, dizzy: (p.dizzyUntil ?? 0) > now });
    }
    const out = tale.step(now, people);
    for (const fx of out.fx) this.broadcast({ t: 'bx', ...fx });
    for (const { id, by } of out.lit) this.pageTurned(id, by);
    if (out.won) this.bookWon(tale);
    if (this.online > 0 && now - (this.taleSentAt ?? 0) >= 500) {
      this.taleSentAt = now;
      this.broadcast({ t: 'bt', c: Math.round(tale.clock) });
    }
  }

  // A bookmark lit (a page of the story done): everyone told who got to it.
  pageTurned(id, by) {
    const adv = this.adventure;
    adv.credit(by, 'play', 10);
    this.broadcast({ t: 'bookmark', id, by });
    this.changed();
  }

  // A Golden or Wooden Mimic of a story popped by p (book/mimic.js): what was
  // in it (loot.js lootOf, as its kind's anywhere) for p and everyone who hit
  // it lately, a heart's HP given here and the rest on their pages.
  mimicPopped(tale, m, p, now) {
    const got = lootOf(m.kind, () => this.loot.rng.next(), { level: this.adventure.story.level });
    const to = [p.id, ...[...(m.hits ?? [])].filter(([pid, at]) => pid !== p.id && tale.clock - at <= HELP_MS).map(([pid]) => pid)].filter((pid) => this.players.get(pid)?.online);
    const hearts = got.filter((d) => d.k === 'heart').reduce((n, d) => n + d.n, 0);
    for (const pid of hearts ? to : []) {
      const q = this.players.get(pid);
      if ((q.dizzyUntil ?? 0) > now || q.hp >= q.maxHp) continue;
      q.hp = Math.min(q.maxHp, q.hp + HEART_HP * hearts);
      this.sendToPid(pid, { t: 'hp', ...this.hpOf(q) });
    }
    const pose = mimicAt(m, tale.clock, tale.fast);
    this.broadcast({ t: 'bx', k: 'mpop', id: m.id, kind: m.kind, pid: p.id, x: +pose.x.toFixed(2), y: +pose.y.toFixed(2), to, got });
  }

  // A story's boss gone pop: the stage is won.
  bookWon(tale) {
    const adv = this.adventure;
    for (const id of tale.bossBy) adv.credit(id, 'play', 20);
    const b = tale.level.boss;
    this.broadcast({ t: 'bookmark', id: tale.bossId, by: [...tale.bossBy][0] ?? 0, won: true });
    adv.win(this.monsters);
    this.broadcast({ t: 'won', by: this.onlinePlayers().map((q) => q.id), x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: 0, board: this.stageBoard() });
    this.allWell();
    this.changed();
  }

  // What someone does in a story of the Storybook, as their page says, with
  // when on the story's clock (t): a foe landed on (stomp) or bopped, a crate
  // bopped to bits, a star picked up (or a crate's), a treasure chest opened,
  // the boss landed on while it was weak, what hurt them (a foe, what one spat,
  // the boss, thorns) or a fall off the page. (When, as `at`.)
  bookOp(conn, p, msg) {
    const tale = this.adventure?.tale;
    // (Stars and treasure chests are there to be had after the boss, too.)
    if (!tale || (this.adventure.won && msg.op !== 'star' && msg.op !== 'chest')) return;
    const now = this.now();
    if ((p.dizzyUntil ?? 0) > now) return;
    const at = { id: p.id, x: p.s[0], y: p.s[1] };
    const t = Number.isFinite(msg.at) ? msg.at : null;
    switch (msg.op) {
      case 'stomp':
      case 'bop': {
        const ids = msg.op === 'bop' && Array.isArray(msg.ids) ? msg.ids.filter(Number.isInteger).slice(0, 8) : Number.isInteger(msg.f) ? [msg.f] : [];
        for (const id of ids) {
          const f = tale.pop(at, id, t, msg.op === 'bop');
          if (!f) continue;
          this.adventure.credit(p.id, 'pops', 1);
          this.broadcast({ t: 'bx', k: 'pop', f: id, pid: p.id, how: msg.op });
        }
        break;
      }
      case 'crate': {
        const c = Number.isInteger(msg.i) ? tale.crate(at, msg.i) : null;
        if (c) this.broadcast({ t: 'bx', k: 'crate', i: c.i, pid: p.id, ...(c.star ? { star: true } : {}) });
        break;
      }
      // A treasure chest (by its spot) opened with a key: everyone sees it,
      // and whoever opened it spends the key and gets what is inside. (A fake
      // one: a Golden or Wooden Mimic, and the key kept: book/mimic.js.)
      case 'chest': {
        const woke = { fx: [] };
        if (Number.isInteger(msg.i) && tale.tryFake(at, msg.i, woke)) {
          for (const fx of woke.fx) this.broadcast({ t: 'bx', ...fx });
          break;
        }
        const c = Number.isInteger(msg.i) ? tale.openChest(at, msg.i, now) : null;
        if (!c) break;
        p.chestAt = now;
        this.broadcast({ t: 'bx', k: 'chest', i: c.i, pid: p.id });
        break;
      }
      case 'star':
        if (Number.isInteger(msg.i) && (msg.i >= 1000 ? tale.crateStar(at, msg.i - 1000) : tale.star(at, msg.i))) this.adventure.credit(p.id, 'play', 1);
        break;
      // A Golden or Wooden Mimic landed on or bopped: a heart off it, or
      // popped, and out of it a shower of treasure for whoever helped.
      case 'mimic': {
        const hit = Number.isInteger(msg.id) ? tale.hitMimic(at, msg.id, t, msg.how === 'bop') : null;
        if (!hit) break;
        if (!hit.popped) {
          this.broadcast({ t: 'bx', k: 'mhit', id: msg.id, hearts: hit.hearts, pid: p.id, how: msg.how === 'bop' ? 'bop' : 'stomp' });
          break;
        }
        this.adventure.credit(p.id, 'pops', 3);
        this.mimicPopped(tale, hit.m, p, now);
        break;
      }
      case 'boss':
        if (tale.stompBoss(at, t)) {
          this.adventure.credit(p.id, 'boss', 5);
          this.broadcast({ t: 'bx', k: 'boss', b: packBoss(tale.boss), hit: p.id });
          this.changed();
        }
        break;
      case 'hurt':
      case 'fall': {
        if (now < (p.safeUntil ?? 0)) break;
        const n = (1 + Math.max(0, tale.difficulty - 16) * 0.06) * (hasPower(p.look, 'armor') ? 0.5 : 1);
        this.knock(p, now, Math.round(hpAfterBump(p.hp, n)), { t: 'bump', pid: p.id, book: msg.op });
        break;
      }
      default:
        break;
    }
  }

  // A stage of Melody Isle moved on (gig/gig.js): a song called, over, got
  // right or played again, the boss's song won — and its clock, with how
  // each player is doing, twice a second, for every page to keep in step
  // with. Out of HP in the boss's song, a player sits out a moment, then is
  // back with all of it.
  stepGig(gig, now, where) {
    for (const p of this.players.values()) {
      if (p.online && p.dizzyUntil && now >= p.dizzyUntil) this.sendHome(p, now);
    }
    const out = gig.step(now, [...where.keys()].map((id) => ({ id })));
    for (const fx of out.fx) this.broadcast({ t: 'gx', ...fx });
    if (out.over) for (const r of out.over.board) this.adventure.credit(r.id, 'play', Math.round(r.meter * 10));
    if (out.cleared) {
      this.broadcast({ t: 'sung', id: out.cleared.id, by: out.cleared.played });
      this.changed();
    }
    if (out.won) this.gigWon(gig);
    if (this.online > 0 && now - (this.gigSentAt ?? 0) >= 500) {
      this.gigSentAt = now;
      this.broadcast({ t: 'gt', c: Math.round(gig.clock), l: gig.live(), ...(gig.kingPack() ? { h: gig.hearts } : {}) });
    }
  }

  // The boss of a stage of Melody Isle won over: the stage is won.
  gigWon(gig) {
    const adv = this.adventure;
    const board = gig.board();
    for (const r of board) adv.credit(r.id, 'boss', Math.round(r.dealt * 2));
    this.broadcast({ t: 'sung', id: gig.bossId, by: this.onlinePlayers().map((q) => q.id), won: true });
    adv.win(this.monsters);
    const at = this.world.spawn;
    this.broadcast({ t: 'won', by: this.onlinePlayers().map((q) => q.id), x: at.x, y: at.y, z: at.z, board: this.stageBoard() });
    this.allWell();
    this.changed();
  }

  // What someone does on a stage of Melody Isle, as their page says: ▶ to
  // start the song waiting (go), or how their notes went (hit: gig.js hits).
  // Each note missed in the boss's song is a knock off their HP; out of it,
  // they sit out a moment (and the boss gets a heart back). Or one of its
  // treasure chests (by its spot) opened with a key, the stage won or not:
  // everyone sees it, and whoever opened it spends the key and gets what is
  // inside (game.js chestWon) — a part of a soul weapon, too, out of a golden
  // one (soulOp).
  gigOp(conn, p, msg) {
    const gig = this.adventure?.gig;
    if (!gig) return;
    const now = this.now();
    if (msg.op === 'chest') {
      const c = gig.openChest(msg.i, now);
      if (!c) return;
      p.chestAt = now;
      this.broadcast({ t: 'gx', k: 'chest', i: c.i, pid: p.id });
      return;
    }
    if (this.adventure.won) return;
    switch (msg.op) {
      case 'go': {
        const out = gig.go(now);
        for (const fx of out?.fx ?? []) this.broadcast({ t: 'gx', ...fx, by: p.id });
        break;
      }
      case 'hit': {
        if ((p.dizzyUntil ?? 0) > now) break;
        const got = gig.hits(p.id, msg, now);
        if (!got) break;
        if (got.down) {
          this.adventure.credit(p.id, 'boss', 5);
          this.broadcast({ t: 'gx', k: 'down', pid: p.id });
          break;
        }
        // (Nothing knocks anyone looking at a part of a soul weapon: soulOp.)
        if (!gig.isBoss || !got.misses || gig.state !== 'play' || now - (p.partAt ?? -Infinity) < PART_SAFE_MS) break;
        const n = got.misses * GIG_MISS_BUMP * (1 + Math.max(0, this.adventure.level - 18) * 0.1) * (hasPower(p.look, 'armor') ? 0.5 : 1);
        p.hp = Math.round(hpAfterBump(p.hp, n));
        p.bumpAt = now;
        p.healAt = now;
        const out = p.hp === 0;
        if (out) p.dizzyUntil = now + GIG_DIZZY_MS;
        this.broadcast({ t: 'bump', pid: p.id, gig: 1, ...this.hpOf(p), home: false, ...(out ? { dizzy: true } : {}) });
        if (out && gig.heal(1)) this.broadcast({ t: 'gx', k: 'heal', pid: p.id, hearts: gig.hearts });
        break;
      }
      default:
        break;
    }
  }

  // A nightmare over (or the boss popped, and with it the stage won): its lamp
  // lit, and everyone told who was there.
  nightmareOver(n, by, hero = 0) {
    const adv = this.adventure;
    // (A weapon's soul beaten: nod/duel.js.)
    if (adv.duel) {
      adv.win();
      this.broadcast({ t: 'duel', won: true, w: adv.duel });
      this.allWell();
      return;
    }
    for (const id of by) adv.credit(id, 'play', n.boss ? 20 : 10);
    this.broadcast({ t: 'nightmare', id: n.id, by, ...(n.boss ? { won: true } : {}) });
    if (n.boss) {
      adv.win(this.monsters);
      this.broadcast({ t: 'won', by: this.onlinePlayers().map((q) => q.id), ...(hero ? { hero } : {}), x: +n.at.x.toFixed(2), y: +n.at.y.toFixed(2), z: +n.at.z.toFixed(2), board: this.stageBoard() });
      this.allWell();
    }
    this.changed();
  }

  // What someone does in the Land of Nod, as their page says: a bop on frights,
  // a blow of theirs that got them, or that they rolled clear of, bopped back or
  // sent home, a slam, a Brave Burst, a roll (for friends to see), a spring, a
  // wink found, a treasure chest opened.
  nodOp(conn, p, msg) {
    const dream = this.adventure?.dream;
    if (!dream) return;
    const now = this.now();
    const dizzy = (p.dizzyUntil ?? 0) > now;
    const at = { id: p.id, x: p.s[0], y: p.s[1], z: p.s[2] };
    const act = Number.isInteger(msg.a) ? dream.act(msg.a) : null;
    if (dizzy && msg.op !== 'fling') return;
    switch (msg.op) {
      case 'bop': {
        if (!Array.isArray(msg.ids) || !msg.ids.every(Number.isInteger)) break;
        this.nodHits(p, dream.bop(at, msg.ids, now, weaponOf(p.look?.weapon)?.power ?? 1));
        break;
      }
      case 'hurt': {
        // (Once for each blow, and not in the safe moment after another.)
        if (!act || now < (p.safeUntil ?? 0) || act.got?.has(p.id)) break;
        (act.got ??= new Set()).add(p.id);
        const n = act.b * dream.fierce * (hasPower(p.look, 'armor') ? 0.5 : 1);
        this.knock(p, now, Math.round(hpAfterBump(p.hp, n)), { t: 'bump', pid: p.id, nod: act.f, a: act.id });
        break;
      }
      case 'dodge':
        if (act) {
          const trip = dream.frights.dodged(act, now);
          this.broadcast({ t: 'nx', k: 'dodge', pid: p.id, a: act.id, f: act.f, ...(trip ? { trip: true } : {}) });
        }
        break;
      case 'parry':
        if (act) this.broadcast({ t: 'nx', k: 'parry', pid: p.id, a: act.id, f: act.f, ...(dream.frights.parried(act, now) ? { got: true } : {}) });
        break;
      case 'back':
        // (One of a fan of them, i: gone from everyone's air, back at whoever
        // threw it, which gets it a moment later.)
        if (act?.mv.back) {
          const i = Number.isInteger(msg.i) ? msg.i : 0;
          this.broadcast({ t: 'nx', k: 'back', pid: p.id, a: act.id, f: act.f, i });
          const got = dream.frights.returned(act, now);
          if (got) this.adventure.credit(p.id, 'play', 1);
        }
        break;
      case 'slam': {
        this.broadcast({ t: 'nx', k: 'slam', pid: p.id, p: p.s.slice(0, 3) }, conn);
        const got = dream.frights.slam(at, now, undefined, dream.upOf(at));
        dream.slammed(at, now);
        this.nodHits(p, dream.bop(at, got.filter((g) => !g.flip).map((g) => g.f.id), now, weaponOf(p.look?.weapon)?.power ?? 1));
        break;
      }
      case 'burst': {
        const got = dream.burst(at, now);
        if (!got) break;
        this.broadcast({ t: 'nx', k: 'burst', pid: p.id, p: p.s.slice(0, 3) });
        for (const g of got) if (g.pop) this.nodPop(p, g.f);
        // Friends near feel braver for it too: some HP back.
        for (const q of this.players.values()) {
          if (!q.online || (q.dizzyUntil ?? 0) > now || q.hp >= q.maxHp || Math.hypot(q.s[0] - at.x, q.s[1] - at.y, q.s[2] - at.z) > 14) continue;
          q.hp = Math.min(q.maxHp, q.hp + 40);
          this.sendToPid(q.id, { t: 'hp', ...this.hpOf(q) });
        }
        break;
      }
      case 'roll':
        this.broadcast({ t: 'nx', k: 'roll', pid: p.id, ...(finite(msg.y) ? { y: +msg.y.toFixed(2) } : {}) }, conn);
        break;
      case 'fling':
        if (Number.isInteger(msg.s)) this.broadcast({ t: 'nx', k: 'fling', pid: p.id, s: msg.s }, conn);
        break;
      case 'wink':
        if (Number.isInteger(msg.i) && dream.wink(at, msg.i)) {
          this.adventure.credit(p.id, 'play', 1);
          this.broadcast({ t: 'nx', k: 'wink', pid: p.id, i: msg.i, n: dream.winks.size, of: dream.world.winks.length });
        }
        break;
      case 'chest': {
        // A fake chest (nod/chests.js): a Golden or Wooden Mimic, and the key kept.
        const woke = { fx: [] };
        if (Number.isInteger(msg.i) && dream.tryFake(msg.i, at, now, woke)) {
          this.dreamNews(dream, woke.fx);
          break;
        }
        // (Whoever the island says opened it spends the key: chestOp.)
        const chest = Number.isInteger(msg.i) ? dream.chests.open(at, msg.i, now) : null;
        if (chest) {
          p.chestAt = now;
          this.broadcast({ t: 'nx', k: 'chest', pid: p.id, i: chest.i });
        }
        break;
      }
      default:
        break;
    }
  }

  // What came of bops on frights, for everyone to see.
  nodHits(p, hits) {
    const rows = [];
    for (const h of hits) {
      if (h.pop) {
        this.nodPop(p, h.f);
        continue;
      }
      if (h.broke && h.f.spec.boss) this.adventure.credit(p.id, 'boss', 5);
      rows.push({ f: h.id, ...(h.clang ? { clang: true } : { h: h.hearts, l: +(h.left ?? 0).toFixed(2) }), ...(h.broke ? { broke: true } : {}) });
    }
    if (rows.length) this.broadcast({ t: 'nx', k: 'hit', pid: p.id, r: rows });
  }

  nodPop(p, f) {
    if (this.adventure.active) this.adventure.credit(p.id, f.spec.boss ? 'boss' : 'pops', f.spec.boss ? 8 : f.spec.guard === 'none' ? 1 : 3);
    const now = this.now();
    // (What it drops, on the ground of its body: loot.js; a boss's, for everyone.)
    const loot = this.dropLoot(f.kind, f, p, now, { hits: f.hits, nod: f.spec, everyone: Boolean(f.spec.boss) });
    this.broadcast({ t: 'nx', k: 'pop', pid: p.id, f: f.id, kind: f.kind, p: [f.x, f.y, f.z].map((v) => +v.toFixed(2)), ...(loot ? { loot } : {}) });
    const { boss } = this.adventure.dream;
    if (boss.hero && f.id !== boss.fright && !this.adventure.won) {
      const won = this.dropLoot(boss.spec.kind, f, p, now, { nod: { boss: true }, everyone: true });
      this.broadcast({ t: 'nx', k: 'pop', pid: p.id, f: boss.fright, kind: boss.spec.kind, p: [f.x, f.y, f.z].map((v) => +v.toFixed(2)), ...(won ? { loot: won } : {}) });
    }
    if ((f.id === boss.fright || boss.hero) && boss.done && !this.adventure.won) this.nightmareOver(boss, [...new Set([...boss.by, p.id])], p.id);
  }

  campFreed(news) {
    const c = news.camp;
    for (const m of news.gone) {
      const b = m.body;
      this.broadcast({ t: 'pop', id: m.id, by: 0, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2) });
    }
    this.ungloom(c);
    const gate = this.openGates(news.gates);
    this.broadcast({ t: 'freed', id: c.id, by: news.by, x: c.x, y: c.y, z: c.z, ...(gate ? { gate } : {}) });
    if (news.shieldDown) this.broadcast({ t: 'shield', up: false });
    if (news.won) {
      this.broadcast({ t: 'won', by: this.onlinePlayers().map((q) => q.id), x: c.x, y: c.y, z: c.z, board: this.stageBoard() });
      this.allWell();
    }
    this.changed();
  }

  // The Monster Gashapon turned up (or went), as the adventure says: put
  // down (or taken away) by the island, and everyone told.
  gashaNews(news) {
    const { x, y, z } = news;
    if (news.t === 'gasha') {
      this.natureCell([x, y, z], news.id);
      this.broadcast({ t: 'gasha', x, y, z });
    } else {
      if (isMonsterGashapon(this.world.get(x, y, z))) this.natureCell([x, y, z], B.AIR);
      this.broadcast({ t: 'gasha', x, y, z, gone: true });
    }
  }

  // Someone with a key opening a treasure chest on the shared isle
  // (treasure.js), standing by it: it opens for everyone, and everyone hears
  // who opened it ({ t: 'chest', x, y, z, by }) — the one who did spends
  // their key and gets what is inside.
  chestOp(conn, p, msg) {
    if (!this.adventure?.chests || !this.shared || !Array.isArray(msg.at) || msg.at.length !== 3 || !msg.at.every(Number.isInteger)) return;
    const [x, y, z] = msg.at;
    if (Math.hypot(p.s[0] - x - 0.5, p.s[2] - z - 0.5) > CHEST_REACH || Math.abs(p.s[1] - y) > 3) return;
    // A fake chest (treasure.js): a Golden or Wooden Mimic, and the key kept.
    const fake = this.adventure.chests.fakeAt(x, y, z);
    if (fake) {
      if (this.adventure.active && p.online) this.springFake(fake, { id: p.id, x: p.s[0], y: p.s[1], z: p.s[2] });
      return;
    }
    const cells = this.adventure.chests.open(this.world, x, y, z, this.now());
    if (!cells) return;
    p.chestAt = this.now();
    // Who opened it first, while it is still shut where everyone is, so
    // each page knows which kind it was and plays its opening from the
    // start (render/chest-model.js); then the chest open.
    this.broadcast({ t: 'chest', x, y, z, by: p.id });
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
    this.changed();
  }

  // A fake chest found out by person (beside it, or trying a key in it): a
  // Golden Mimic (of a golden one) or a Wooden Mimic where it stood, after
  // them (adventure.js springFake). Everyone is told ({ t: 'mimic', id, x, y, z, by }) with the
  // monster already there, before the chest goes, so it never blinks out
  // between the two on anyone's page.
  springFake(chest, person) {
    const sprung = this.adventure.springFake(this.world, chest, person, this.monsters, this.online);
    if (!sprung) return;
    this.broadcast({ t: 'mon', m: this.monsters.pack() });
    this.monstersSent = true;
    this.broadcast({ t: 'mimic', id: sprung.monster.id, x: chest.x, y: chest.y, z: chest.z, by: person.id });
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: sprung.cells });
    this.changed();
  }

  // What someone on the isle has come by of soul weapons (souls.js), for everyone
  // there to see: a part risen out of a chest they opened — and nothing touches
  // them for a while, as they look at it — a weapon put together, its soul beaten,
  // or two combined.
  soulOp(p, msg) {
    if (!this.shared || !this.adventure || this.adventure.duel) return;
    const now = this.now();
    if (now - (p.soulAt ?? -Infinity) < SOUL_NEWS_MS) return;
    p.soulAt = now;
    const w = soulOf(msg.w);
    if (msg.op === 'part') {
      if (!w?.parts[Number.isInteger(msg.i) ? msg.i : -1] || now - (p.chestAt ?? -Infinity) > PART_OPENED_MS) return;
      p.chestAt = -Infinity;
      const near = Array.isArray(msg.at) && msg.at.length === 3 && msg.at.every(finite) && Math.hypot(msg.at[0] - p.s[0], msg.at[1] - p.s[1], msg.at[2] - p.s[2]) < 9;
      const at = (near ? msg.at : p.s.slice(0, 3)).map((v) => +v.toFixed(2));
      p.safeUntil = Math.max(p.safeUntil ?? 0, now + PART_SAFE_MS);
      p.partAt = now;
      this.broadcast({ t: 'soul', op: 'part', pid: p.id, w: w.key, i: msg.i, at });
    } else if ((msg.op === 'forged' || msg.op === 'won') && w) this.broadcast({ t: 'soul', op: msg.op, pid: p.id, w: w.key });
    else if (msg.op === 'fused' && soulWeapon(msg.key)?.souls.length > 1) this.broadcast({ t: 'soul', op: 'fused', pid: p.id, key: msg.key });
  }

  // ------------------------------------------------ trading parts

  // Trading parts of soul weapons with someone else on the isle (trades.js): asking
  // them (to: their pid), coming when asked, what you put in and still lack, ✅
  // Trade! or not yet (on) to it as it was (v), and stopping. Both are told how it
  // stands whenever it changes ({ t: 'trade', s }); once both said yes to the same,
  // what changed hands ({ t: 'trade', done }), for each page to take its own out
  // and put the other's in; and everyone there hears they traded.
  tradeOp(conn, p, msg) {
    if (!this.shared || !this.adventure || this.adventure.duel) return;
    if (msg.op === 'ask') {
      this.tradeAsk(conn, p, msg.to);
      return;
    }
    if (msg.op === 'join') {
      const t = this.trades.join(p.id, msg.id);
      if (t) this.sendTrade(t);
    } else if (msg.op === 'give') {
      const t = this.trades.give(p.id, msg.id, msg.give, msg.wants);
      if (t) this.sendTrade(t);
    } else if (msg.op === 'ok') {
      const res = this.trades.ok(p.id, msg.id, msg.v, msg.on === true);
      if (res?.done) this.tradeDone(res.trade);
      else if (res) this.sendTrade(res.trade);
    } else if (msg.op === 'close') {
      const t = this.trades.close(p.id, msg.id);
      if (t) this.tradeOver(t, { by: p.id });
    }
  }

  // Asking someone on the isle to trade: told of it at once (an old page, which
  // cannot, never is), and so is whoever asked, or why not.
  tradeAsk(conn, p, to) {
    const now = this.now();
    if (now - (p.tradeAskAt ?? -Infinity) < ASK_EVERY_MS) return;
    p.tradeAskAt = now;
    const q = Number.isInteger(to) ? this.players.get(to) : null;
    if (!q?.online || q.ai || q === p) {
      this.notice(conn, 'They are not on this island any more.', 'info');
      return;
    }
    if (!q.trades) {
      this.notice(conn, `${q.name} has to reload Kids World before they can trade.`, 'info');
      return;
    }
    const res = this.trades.ask(p.id, q.id, now);
    if (res.why === 'mine') this.notice(conn, `Finish trading with ${this.players.get(res.with)?.name ?? 'your friend'} first!`, 'info');
    else if (res.why === 'busy') this.notice(conn, `${q.name} is trading with somebody else just now. Try again in a moment!`, 'info');
    if (res.trade) this.sendTrade(res.trade);
  }

  sendTrade(t) {
    const msg = { t: 'trade', s: Trades.pack(t) };
    this.sendToPid(t.a, msg);
    this.sendToPid(t.b, msg);
  }

  // Both said yes: the parts change hands, on both their pages.
  tradeDone(t) {
    const msg = { t: 'trade', s: null, done: { id: t.id, a: t.a, b: t.b, give: t.give } };
    this.sendToPid(t.a, msg);
    this.sendToPid(t.b, msg);
    this.broadcast({ t: 'soul', op: 'traded', pid: t.a, with: t.b });
  }

  // Over with nothing traded: stopped by one of them (by), one gone from the island
  // (gone), or the one asked never came (late); here, whether they had come.
  tradeOver(t, why) {
    const msg = { t: 'trade', s: null, end: { id: t.id, a: t.a, b: t.b, here: t.here, ...why } };
    this.sendToPid(t.a, msg);
    this.sendToPid(t.b, msg);
  }

  // Someone on the shared isle starting a new game of it, from stage 1 (of
  // the episode of its story they ask for, the first unless said), kept apart
  // from this one (server/adventure.js newRun): they are told where it is
  // ({ t: 'isle-run', code } or { error }), and go there. Not too often.
  isleOp(conn, p, msg) {
    if (msg.op !== 'new' || !this.shared || !this.onIsleNew) return;
    const now = this.now();
    if (now - (p.isleNewAt ?? -Infinity) < ISLE_NEW_MS) return;
    p.isleNewAt = now;
    this.sendTo(conn, { t: 'isle-run', ...this.newIsleGame(p.name, msg, p.who ?? '') });
  }

  // A new game of the isle as someone asks for it ({ episode, tickets }): where
  // it is ({ code, stage }), or { error } — an episode after the first only
  // for someone holding its ticket (isle-story.js). who: their login's, which
  // counts their games (each may have only so many).
  newIsleGame(name, msg, who = '') {
    const episode = episodeAsked(msg.episode);
    if (!ticketFits(episode, ticketsSaid(msg.tickets))) return { error: Array.isArray(msg.tickets) ? ticketNeeded(episode) : ticketsNotSaid };
    return this.onIsleNew?.(name, episode, who) ?? { error: 'A new game cannot be started here.' };
  }

  // Gates the adventure opened (Adventure Isle's, shut across its way until
  // the camp before them is freed): their cells as they open, for everyone.
  // Returns where the first one stood ([x, y, z]), or null for none.
  openGates(gates = []) {
    const cells = gates.flatMap((g) => g.cells);
    if (!cells.length) return null;
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
    const [g] = gates;
    return [g.x, g.y, g.z];
  }

  // The gloomy ground round a camp back to the island's own, with flowers.
  ungloom(c) {
    const cells = freeCells(this.world, c, palette(this.world.theme), this.adventure.rng);
    if (!cells.length) return;
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
  }

  // The lair's boss popped (the chapter's): every camp's monster goes, its
  // lair is free, and so is the island, for everyone on it.
  winAdventure(p, king) {
    const adv = this.adventure;
    // (On Toon Isle: the last battle's lamp lit, Baron Bluster's, and the
    // Cloud Blanket blown away.)
    const battles = adv.battles ? adv.lampCells(adv.battles.list.filter((b) => !b.done).map((b) => b.id)) : [];
    const fog = adv.battles ? adv.battles.fog.revealAll() : [];
    const now = this.now();
    for (const m of adv.win(this.monsters)) {
      const b = m.body;
      // (Out of the boss, a fountain of treasure for everyone: loot.js.)
      const loot = m === king ? this.dropLoot(m.kind, b, p, now, { everyone: true }) : null;
      this.broadcast({ t: 'pop', id: m.id, by: m === king ? p.id : 0, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), ...(loot ? { loot } : {}) });
    }
    // And any fake chest still shut up as one (treasure.js): pop, with the
    // rest of the monsters.
    const fakes = adv.chests?.dropFakes(this.world) ?? [];
    for (const [x, y, z] of fakes) this.broadcast({ t: 'pop', id: 0, by: 0, x: x + 0.5, y, z: z + 0.5 });
    if (fakes.length) this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: fakes.flat() });
    const castle = adv.castle;
    if (castle) this.ungloom(castle);
    this.openGates(adv.openGates());
    if (battles.length) this.natureEdit(battles);
    if (fog.length) this.broadcast({ t: 'fog', a: fog, all: true });
    const b = king.body;
    this.broadcast({ t: 'won', by: this.onlinePlayers().map((q) => q.id), hero: p.id, x: +b.x.toFixed(2), y: +b.y.toFixed(2), z: +b.z.toFixed(2), board: this.stageBoard() });
    this.allWell();
    this.changed();
  }

  // Who did what for the stage just won, and what it pays each of them
  // (adventure.js stageResults): the rows of everyone's results window.
  stageBoard() {
    const all = [...this.players.values()];
    return stageResults(this.adventure.deeds, all.filter((p) => p.online), all.filter((p) => !p.online));
  }

  // The island free: anyone dizzy gets up, and with no monsters roaming, nothing
  // can bump anyone now, so everyone has all their HP.
  allWell() {
    const now = this.now();
    // Whatever monsters dropped flies to whoever it is for, once a boss's
    // fountain has had its moment (loot.js).
    this.loot.hurry(now + BOSS_LOOT_MS);
    for (const p of this.players.values()) {
      if ((p.dizzyUntil ?? 0) > now) {
        p.dizzyUntil = 0;
        p.hp = this.settings.monsters ? helpHp(p.maxHp) : p.maxHp;
        if (p.online) this.broadcast({ t: 'helped', pid: p.id, by: 0, ...this.hpOf(p) });
        continue;
      }
      p.dizzyUntil = 0;
      if (this.settings.monsters || p.hp === p.maxHp) continue;
      p.hp = p.maxHp;
      if (p.online) this.sendToPid(p.id, { t: 'hp', ...this.hpOf(p) });
    }
  }

  // Monsters turned off: every one roaming about goes (those of camps to
  // free stay), and, unless those are about, everyone has all their HP.
  noMonsters() {
    this.monsters.clearRoaming();
    if (this.adventure?.active) return;
    for (const p of this.players.values()) {
      if (p.hp === p.maxHp) continue;
      p.hp = p.maxHp;
      if (p.online) this.sendToPid(p.id, { t: 'hp', ...this.hpOf(p) });
    }
  }

  // Someone's HP as a message carries it: { hp, max }.
  hpOf(p) {
    const max = p?.maxHp ?? maxHp(1);
    return { hp: p?.hp ?? max, max };
  }

  // A new look with a new level on it: a level up gives more HP (levels.js),
  // and as much of it as is new comes straight away.
  levelHp(p) {
    const max = hpFor(p);
    if (max === p.maxHp) return;
    p.hp = Math.max(0, Math.min(max, (p.hp ?? max) + Math.max(0, max - (p.maxHp ?? max))));
    p.maxHp = max;
    if (p.online) this.sendToPid(p.id, { t: 'hp', ...this.hpOf(p) });
  }

  sendToPid(pid, msg) {
    const text = JSON.stringify(msg);
    for (const [conn, c] of this.clients) if (c.pid === pid) this.safeSend(conn, text);
  }

  // Mining bombs placed (blocks.js BOMB), their fuses burning down: a
  // fizzing spark at the fuse's end every few moments, so everyone can see
  // (and steer clear of) a bomb about to pop. One that pops digs its blast
  // hole (tools.js blastEdit) as an edit by the island itself, telling
  // everyone where to see and hear the boom, and any jewels it shook loose
  // go to whoever placed it: the blast is theirs, so what it dug out belongs
  // in their basket. The jewels travel with the boom as a list of item ids,
  // which each page drops into that player's basket.
  stepBombs(now) {
    const w = this.world;
    for (const [k, bomb] of [...this.bombs]) {
      if (bomb.at > now) {
        if (bomb.next > now) continue;
        bomb.next = now + BOMB_SPARK_MS;
        if (w.get(bomb.x, bomb.y, bomb.z) === B.BOMB) this.broadcast({ t: 'fx', kind: 'fuse', x: bomb.x + 0.5, y: bomb.y + 0.9, z: bomb.z + 0.5 });
        continue;
      }
      this.bombs.delete(k);
      // Picked up or built over before it went off: nothing to pop.
      if (w.get(bomb.x, bomb.y, bomb.z) !== B.BOMB) continue;
      const plan = blastEdit(w, bomb.x, bomb.y, bomb.z);
      if (!plan.cells.length) continue;
      for (let i = 0; i < plan.cells.length; i += 4) w.set(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2], plan.cells[i + 3]);
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'pick', cells: plan.cells });
      this.broadcast({ t: 'fx', kind: 'blast', x: bomb.x + 0.5, y: bomb.y + 0.5, z: bomb.z + 0.5, by: bomb.by, gems: plan.collected });
      this.changed();
    }
  }

  // A firework lit (blocks.js FIREWORK, tapped or swung at): its fuse
  // fizzles for everyone where it stands, and the island takes it from there —
  // when it goes off, the flight and burst are told to everyone
  // (stepFireworks). Only one within a tap's reach can light it (tools.js
  // REACH, as far as a page lets a tap on a block go: lit from a few steps
  // back too, not only from beside it as a machine's arcade REACH would
  // have it), and only once: a second tap at a burning fuse does nothing.
  lightFirework(p, msg) {
    if (!Array.isArray(msg.at) || !msg.at.every(Number.isInteger)) return;
    if (Math.hypot(p.s[0] - msg.at[0] - 0.5, p.s[1] - msg.at[1], p.s[2] - msg.at[2] - 0.5) > TAP_REACH + 2) return;
    const w = this.world;
    if (w.get(...msg.at) !== B.FIREWORK) return;
    const k = w.index(...msg.at);
    if (this.fireworks.has(k)) return;
    const now = this.now();
    // One colour for the burst, picked now and sent with it, so everyone on
    // the island sees the same one: a hue on the wheel.
    this.fireworks.set(k, { x: msg.at[0], y: msg.at[1], z: msg.at[2], by: p.id, at: now + this.between(FIREWORK_FUSE_MS), next: now, color: Math.floor(this.random() * 360) });
    this.broadcast({ t: 'fx', kind: 'fw-light', x: msg.at[0] + 0.5, y: msg.at[1] + 1.1, z: msg.at[2] + 0.5, by: p.id });
  }

  // Fireworks lit (blocks.js FIREWORK): while the fuse burns its spark
  // fizzles for everyone as a bomb's does; then the block goes as an edit by
  // the island itself — a pick of that one cell, so it digs nothing and harms
  // nothing built, planted, furnished or anyone — and the rocket's flight and
  // burst are told, high over where it stood.
  stepFireworks(now) {
    const w = this.world;
    for (const [k, fw] of [...this.fireworks]) {
      if (fw.at > now) {
        if (fw.next > now) continue;
        fw.next = now + BOMB_SPARK_MS;
        if (w.get(fw.x, fw.y, fw.z) === B.FIREWORK) this.broadcast({ t: 'fx', kind: 'fuse', x: fw.x + 0.5, y: fw.y + 1.1, z: fw.z + 0.5 });
        continue;
      }
      this.fireworks.delete(k);
      // Picked up or built over before it went off: nothing to rise.
      if (w.get(fw.x, fw.y, fw.z) !== B.FIREWORK) continue;
      w.set(fw.x, fw.y, fw.z, B.AIR);
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'pick', cells: [fw.x, fw.y, fw.z, B.AIR] });
      this.broadcast({ t: 'fx', kind: 'firework', x: fw.x + 0.5, y: fw.y + FIREWORK_HEIGHT, z: fw.z + 0.5, fy: fw.y + 1.1, by: fw.by, color: fw.color, flight: FIREWORK_FLIGHT_MS });
      this.changed();
    }
  }

  grow(now) {
    const w = this.world;
    for (const [k, at] of [...this.growth]) {
      if (at > now) continue;
      this.growth.delete(k);
      const y = k % w.H;
      const rest = (k - y) / w.H;
      const z = rest % w.D;
      const x = (rest - z) / w.D;
      const cells = growEdit(w, x, y, z, Math.floor(this.rng.next() * 2 ** 31));
      if (!cells.length) continue;
      for (let i = 0; i < cells.length; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'grow', cells });
      this.changed();
    }
    for (const [k, r] of [...this.regrow]) {
      if (r.at > now) continue;
      this.regrow.delete(k);
      if (w.get(r.x, r.y, r.z) !== B.AIR) continue;
      const leafy = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ].some(([dx, dy, dz]) => B.TREE_PART[w.get(r.x + dx, r.y + dy, r.z + dz)]);
      if (!leafy) continue;
      w.set(r.x, r.y, r.z, r.id);
      this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: [r.x, r.y, r.z, r.id] });
      this.changed();
    }
  }

  // A crop at a stage, to grow from nothing on to the next (see farm): how
  // long that takes, in seconds on dry farmland.
  planted(x, y, z, id) {
    const crop = B.cropOf(id);
    this.crops.set(this.world.index(x, y, z), { x, y, z, grown: 0, need: 2 * crop.stage * this.between(STAGE_SPREAD) });
  }

  // Farmland, to look at for rain or water close by now and then (see
  // farm), and once watered, when it dries out.
  tilled(x, y, z, id) {
    const now = this.now();
    this.soil.set(this.world.index(x, y, z), { x, y, z, at: now + this.between(SOIL_MS), dryAt: B.SOIL[id] === 2 ? now + this.between(DRY_MS) : 0 });
  }

  // Crops grow a stage at a time, twice as fast in watered farmland; the
  // rain waters farmland out under the open sky, and water close by any
  // farmland at all, which dries out a while after neither does. What
  // changes goes out as one edit, the crops' and the farmland's together.
  farm(now) {
    if (now < this.farmAt) return;
    // Up to a minute at a time: a host page whose ticks were held back
    // (hidden, say) catches up rather than stopping.
    const dt = Math.min(60, (now - this.farmedAt) / 1000);
    this.farmedAt = now;
    this.farmAt = now + FARM_MS;
    if (!this.crops.size && !this.soil.size) return;
    const w = this.world;
    const cells = [];
    for (const c of this.crops.values()) {
      const id = w.get(c.x, c.y, c.z);
      if (!B.CROP_OF[id] || B.STAGE_OF[id] >= B.RIPE) continue;
      c.grown += dt * (B.SOIL[w.get(c.x, c.y - 1, c.z)] === 2 ? 2 : 1);
      if (c.grown >= c.need) cells.push(c.x, c.y, c.z, B.CROP_STAGES[B.CROP_OF[id] - 1][B.STAGE_OF[id] + 1]);
    }
    const raining = isRaining(this.env.weather);
    for (const s of this.soil.values()) {
      if (s.at > now) continue;
      s.at = now + this.between(SOIL_MS);
      const id = w.get(s.x, s.y, s.z);
      const soaked = (raining && w.top(s.x, s.z) === s.y) || this.waterNear(s.x, s.y, s.z);
      if (B.SOIL[id] === 1 && soaked) cells.push(s.x, s.y, s.z, B.WET_FARMLAND);
      else if (B.SOIL[id] === 2 && soaked) s.dryAt = now + this.between(DRY_MS);
      else if (B.SOIL[id] === 2 && now >= s.dryAt) cells.push(s.x, s.y, s.z, B.FARMLAND);
    }
    if (!cells.length) return;
    for (let i = 0; i < cells.length; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'crop', cells });
    this.changed();
  }

  // Whether there is water within SOAK blocks across of a cell, from a block
  // below it to a block above.
  waterNear(x, y, z) {
    const w = this.world;
    for (let dx = -SOAK; dx <= SOAK; dx++) {
      for (let dz = -SOAK; dz <= SOAK; dz++) {
        for (let dy = -1; dy <= 1; dy++) if (w.get(x + dx, y + dy, z + dz) === B.WATER) return true;
      }
    }
    return false;
  }

  // Seashells wash up on the beach; at night, stars fall.
  nature(now) {
    const w = this.world;
    if (now >= this.shellAt) {
      this.shellAt = now + SHELL_MS;
      if (this.counts.shells < MAX_SHELLS) {
        const spot = this.findSpot((x, h, z) => w.get(x, h, z) === B.SAND && h >= w.sea && h <= w.sea + 1);
        if (spot) this.natureCell(spot, B.SHELL);
      }
    }
    if (now >= this.starAt) {
      this.starAt = now + STAR_MS;
      if (isNight(this.env.time) && this.counts.stars < MAX_STARS && this.rng.chance(0.6)) {
        const spot = this.findSpot((x, h, z) => B.SOLID[w.get(x, h, z)] && h > w.sea && B.TERRAIN[w.get(x, h, z)]);
        if (spot) {
          this.broadcast({ t: 'fx', kind: 'star', x: spot[0] + 0.5, y: spot[1] + 0.5, z: spot[2] + 0.5 });
          this.natureCell(spot, B.STAR_PIECE);
        }
      }
    }
  }

  findSpot(test) {
    const w = this.world;
    for (let tries = 0; tries < 300; tries++) {
      const x = this.rng.int(1, w.W - 2);
      const z = this.rng.int(1, w.D - 2);
      const h = w.top(x, z);
      if (h < 1 || h >= w.H - 1 || w.get(x, h + 1, z) !== B.AIR) continue;
      if (test(x, h, z)) return [x, h + 1, z];
    }
    return null;
  }

  natureCell([x, y, z], id) {
    this.world.set(x, y, z, id);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: [x, y, z, id] });
    this.changed();
  }

  // Many cells changed by the island itself, as one edit ([x, y, z, id, ...]).
  natureEdit(cells) {
    if (!cells?.length) return;
    for (let i = 0; i < cells.length; i += 4) this.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
    this.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
    this.changed();
  }

  // ------------------------------------------------ output

  changed() {
    this.onUpdate?.();
  }

  broadcast(msg, except = null) {
    const text = JSON.stringify(msg);
    for (const [conn, c] of this.clients) if ((c.pid || c.watch) && conn !== except) this.safeSend(conn, text);
  }

  sendTo(conn, msg) {
    this.safeSend(conn, JSON.stringify(msg));
  }

  safeSend(conn, text) {
    try {
      conn.send(text);
    } catch (error) {
      this.log(error);
    }
  }

  // ------------------------------------------------ snow

  // What someone did to the snow of a Real Snow Island (snow/index.js acts):
  // done here too, and passed on. An owner who builds alone makes things of
  // snow alone as well.
  snowActs(conn, p, msg) {
    if (!this.snow) return;
    const may = this.settings.build !== 'host' || p.id === this.host;
    if (msg.undo === true) {
      const undone = may ? this.snow.undo(p) : null;
      if (!undone) return;
      this.broadcast({ t: 'snow', by: 0, bricks: undone.bricks, acts: undone.acts });
      if (undone.hold) this.broadcast({ t: 'snow', by: p.id, acts: [undone.hold] });
      this.changed();
      return;
    }
    const { done, back, refused } = this.snow.take(p, msg.acts, this.now(), may, Number.isSafeInteger(msg.go) ? msg.go : 0);
    if (done.length) {
      this.broadcast({ t: 'snow', by: p.id, acts: done }, conn);
      this.changed();
    }
    if (back.length) this.sendTo(conn, { t: 'snow', by: 0, acts: back });
    if (!refused) return;
    this.sendTo(conn, { t: 'snow', by: 0, bricks: this.snow.around(p.s[0], p.s[2]) });
    if (!may) this.notice(conn, 'The island owner is the only builder right now.');
  }

  // ------------------------------------------------ micro bricks

  // Micro bricks added, taken away or painted with the 🔬 Micro tool
  // (shared/micro.js), by someone near them: put in the island's copy and
  // passed on to everyone else. Whatever could not be is told back to them as
  // it is, so their page puts it right.
  microOp(conn, c, p, msg) {
    if (Array.isArray(msg.put)) return this.microPut(conn, c, p, msg.put);
    const v = validMicro(this.world, msg.v);
    if (!v) return;
    const back = () => this.sendTo(conn, { t: 'micro', v: currentMicro(this.world, v) });
    const no = (text) => {
      back();
      this.notice(conn, text);
    };
    if (this.shared || this.ownerWho) return no(`${this.world.name} stays just as it is — no building here!`);
    if (this.settings.build === 'host' && p.id !== this.host) return no('The island owner is the only builder right now.');
    if (isGrow(this.world)) return no('On a Grow Island everything goes down one block at a time!');
    const n = v.length / 4;
    const cost = Math.ceil(n / 16);
    if (c.cells < cost) return no('Whoa, slow down a little!');
    for (let i = 0; i < v.length; i += 4) {
      const [x, y, z] = [v[i] / 8, v[i + 1] / 8, v[i + 2] / 8];
      if (Math.hypot(p.s[0] - x, p.s[2] - z) > TAP_REACH + 2 || Math.abs(p.s[1] - y) > TAP_REACH + 2) return back();
    }
    c.cells -= cost;
    const bodies = this.onlinePlayers().map((q) => ({ x: q.s[0], y: q.s[1], z: q.s[2], radius: BODY.radius, height: BODY.height }));
    const may = (x, y, z) => !this.defense?.protects(x, y, z) && !bodies.some((b) => cellHitsBody(x, y, z, b));
    const { done } = applyMicro(this.world, v, may);
    if (done.length) {
      this.broadcast({ t: 'micro', by: p.id, v: done }, conn);
      this.changed();
    }
    if (done.length < v.length) back();
  }

  // Whole blocks of micro bricks put back where they were taken away (Undo
  // after a pick or a stamp): [x, y, z, text] rows, each into air. One that
  // cannot be is told back as it is.
  microPut(conn, c, p, rows) {
    const w = this.world;
    const put = [];
    const fix = [];
    const may = !this.shared && !this.ownerWho && !isGrow(w) && !(this.settings.build === 'host' && p.id !== this.host);
    const bodies = this.onlinePlayers().map((q) => ({ x: q.s[0], y: q.s[1], z: q.s[2], radius: BODY.radius, height: BODY.height }));
    for (const row of rows.slice(0, 64)) {
      if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger) || !w.inBounds(row[0], row[1], row[2]) || row[1] === 0) continue;
      const [x, y, z, text] = row;
      const grid = decodeMicro(text);
      const near = Math.hypot(p.s[0] - x - 0.5, p.s[2] - z - 0.5) <= TAP_REACH + 2;
      if (!may || !grid || isEmptyMicro(grid) || !near || w.get(x, y, z) !== B.AIR || w.micro.size >= MAX_MICRO || c.cells < 1 || this.defense?.protects(x, y, z) || bodies.some((b) => cellHitsBody(x, y, z, b))) {
        fix.push(x, y, z, w.get(x, y, z));
        continue;
      }
      c.cells--;
      w.micro.set(w.index(x, y, z), grid);
      w.set(x, y, z, B.MICRO);
      put.push([x, y, z, text]);
    }
    if (put.length) {
      this.broadcast({ t: 'micro', by: p.id, put }, conn);
      this.changed();
    }
    if (fix.length) this.sendTo(conn, { t: 'edit', by: 0, seq: 0, kind: 'nature', cells: fix });
  }

  // ------------------------------------------------ drawing boards

  // A stroke on a drawing board or a picture hung in a frame (drawing.js),
  // by someone standing at it: drawn on the island's copy of its picture and
  // passed on to everyone else, who draw it on theirs.
  draw(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isPictureAt(this.world.get(...at))) return;
    if (Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - at[1]) > 4) return;
    const stroke = cleanStroke(msg.s);
    if (!stroke) return;
    if (this.ownerWho) {
      this.notice(conn, `${this.world.name} stays just as it is — no drawing here!`);
      return;
    }
    const k = this.world.index(...at);
    let pic = this.drawings.get(k);
    if (!pic) {
      if (stroke.k === 'clear') return;
      if (this.drawings.size >= MAX_PICTURES) {
        this.notice(conn, 'This island has all the pictures it can keep. Wipe one clean to draw on another board!');
        return;
      }
      pic = { x: at[0], y: at[1], z: at[2], px: blankPicture() };
      this.drawings.set(k, pic);
    }
    applyStroke(pic.px, stroke);
    if (isBlank(pic.px)) this.drawings.delete(k);
    this.broadcast({ t: 'draw', pid: p.id, at, s: stroke }, conn);
    this.changed();
  }

  // ------------------------------------------------ robot kits

  // A robot kit's robot and program changed by someone standing at it
  // (robokit.js): kept, and passed on to everyone else.
  kit(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isKit(this.world.get(...at))) return;
    if (Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - at[1]) > 4) return;
    if (this.ownerWho) {
      this.notice(conn, `${this.world.name} stays just as it is — no building here!`);
      return;
    }
    const k = this.world.index(...at);
    const kit = cleanKit(msg.kit);
    if (kit && !this.kits.has(k) && this.kits.size >= MAX_KITS) {
      this.notice(conn, 'This island has all the robots it can keep. Empty another kit to build here!');
      return;
    }
    if (kit) this.kits.set(k, { x: at[0], y: at[1], z: at[2], kit });
    else this.kits.delete(k);
    // A robot out on the island is called back to be built or coded afresh.
    this.botHome(k);
    this.broadcast({ t: 'kit', pid: p.id, at, kit }, conn);
    this.changed();
  }

  // ------------------------------------------------ dishes

  // Food set on a dish, or taken off it (dish.js), by someone standing at
  // it: kept, and passed on to everyone else. `food` is the pieces on it
  // after the change, [] when the last is taken off. (A pet's bite is
  // petDinner's.)
  dish(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isDish(this.world.get(...at))) return;
    if (Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - at[1]) > 4) return;
    if (this.ownerWho) {
      this.notice(conn, `${this.world.name} stays just as it is — no laying the table here!`);
      return;
    }
    // Only pieces of food, never more than a dish holds.
    if (!Array.isArray(msg.food) || msg.food.length > DISH_MAX) return;
    const food = cleanDishFood(msg.food);
    if (food.length !== msg.food.length) return;
    const k = this.world.index(...at);
    const was = this.dishes.get(k)?.food ?? [];
    // One piece at a time comes or goes, so nothing is conjured or spirited
    // away: every kind but one is as it was, and that one has one more or one
    // fewer piece on it.
    const counts = new Map();
    for (const f of was) counts.set(f, (counts.get(f) ?? 0) + 1);
    for (const f of food) counts.set(f, (counts.get(f) ?? 0) - 1);
    const changes = [...counts.values()].filter((n) => n !== 0);
    if (changes.length !== 1 || Math.abs(changes[0]) !== 1) return;
    if (food.length) this.dishes.set(k, { x: at[0], y: at[1], z: at[2], food });
    else this.dishes.delete(k);
    // To everyone, whoever did it too: it is when the island says so that
    // their basket gives the piece up, or gets it back (game.js dishHeard).
    this.broadcast({ t: 'dish', pid: p.id, at, food });
    this.changed();
  }

  // ------------------------------------------------ bridges

  // Where a bridge gate leads (bridges.js), set by someone who may build
  // here, wherever they stand on the island (a gate put down at the far end
  // of a long bridge is a way off): { at: [x, y, z], to: { code, name,
  // theme } }, to null for nowhere. Kept, saved with the island and told to
  // everyone.
  bridgeTo(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isBridge(this.world.get(...at))) return;
    if (this.shared || this.ownerWho) return this.notice(conn, `${this.world.name} stays just as it is — no building here!`);
    if (this.settings.build === 'host' && p.id !== this.host) return this.notice(conn, 'The island owner is the only builder right now.');
    const to = msg.to === null ? null : cleanBridgeTo(msg.to, this.code);
    if (msg.to !== null && !to) return;
    const k = this.world.index(...at);
    const sea = isSeaArch(this.world.get(...at));
    if (to && !this.bridges.has(k) && this.bridges.size >= BRIDGES_MAX) return this.notice(conn, `This island has ${BRIDGES_MAX} bridges already!`);
    if (to && sea && !this.bridges.has(k) && [...this.bridges.values()].filter((b) => isSeaArch(this.world.get(b.x, b.y, b.z))).length >= SEA_BRIDGES_MAX) return this.notice(conn, `This island has ${SEA_BRIDGES_MAX} sea bridges already!`);
    // A sea bridge's look of the island it leads to: as sent, or kept while
    // it leads to the same island still.
    const was = this.bridges.get(k);
    const look = sea && to ? cleanIslandLook(msg.look) || (was?.to.code === to.code ? (was.look ?? '') : '') : '';
    if (to) this.bridges.set(k, { x: at[0], y: at[1], z: at[2], to, ...(look ? { look } : {}) });
    else if (!this.bridges.delete(k)) return;
    if (sea) this.lanes();
    // (quiet: a gate's island named as someone comes over from it, or its
    // look brought over, which tells them nothing.)
    this.broadcast({ t: 'bridge', pid: p.id, at, to, ...(look ? { look } : {}), ...(msg.quiet === true ? { quiet: true } : {}) });
    this.changed();
  }

  // The lanes of the island's sea bridges out past its edge, for its world
  // to hand out the cells of and hold everyone out there to
  // (sea-bridges.js setLanes).
  lanes() {
    setLanes(this.world, lanesOf(this.world, [...this.bridges.values()]));
  }

  // Someone going over the bridge at the gate at `at` (main.js
  // crossBridge), standing at it: everyone else here is told where to.
  // Peer to peer, an island its owner leaves closes behind them, and their
  // friends on it can follow them over (ui.js followDialog).
  crossed(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isBridge(this.world.get(...at))) return;
    const b = this.bridges.get(this.world.index(...at));
    if (!b) return;
    // Over a sea bridge, from out in its middle; over a gate, from at it.
    const lane = this.world.lanes.find((l) => l.x === at[0] && l.y === at[1] && l.z === at[2]);
    if (lane ? alongOf(lane, this.world, p.s[0], p.s[2]) < SPAN - 4 : Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 2 || Math.abs(p.s[1] - at[1]) > 4) return;
    this.broadcast({ t: 'crossed', pid: p.id, to: b.to }, conn);
  }

  // A pet's dinner (pets.js), as its owner's page tells it, standing near
  // the dish: where it is off to (op dinner), for everyone's page to send it
  // there too, and then its bite (op eat) — one piece off the plate, the one
  // it went for if still there, taken by the island itself, so nothing comes
  // to or from a basket (pet: true).
  petDinner(p, msg) {
    const at = msg.at;
    if (!p.look?.pet || !Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isDish(this.world.get(...at))) return;
    if (Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - at[1]) > 4) return;
    const k = this.world.index(...at);
    const was = this.dishes.get(k)?.food ?? [];
    if (!was.length) return;
    if (msg.op === 'dinner') {
      this.broadcast({ t: 'pfx', pid: p.id, by: p.id, fx: 'dinner', at });
      return;
    }
    const i = Math.max(0, was.indexOf(msg.piece));
    const food = was.filter((_, n) => n !== i);
    if (food.length) this.dishes.set(k, { x: at[0], y: at[1], z: at[2], food });
    else this.dishes.delete(k);
    this.broadcast({ t: 'dish', pid: p.id, at, food, pet: true });
    this.changed();
  }

  // ▶ On the island at a robot kit: its robot drives out in front of it and
  // runs its program on the island itself, for everyone (robokit.js
  // IslandEnv); or, op 'home', it is called back.
  kitRun(conn, p, msg) {
    const at = msg.at;
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger) || !isKit(this.world.get(...at))) return;
    if (Math.hypot(p.s[0] - at[0] - 0.5, p.s[2] - at[2] - 0.5) > REACH + 1 || Math.abs(p.s[1] - at[1]) > 4) return;
    const k = this.world.index(...at);
    if (msg.op === 'home') {
      this.botHome(k);
      return;
    }
    if (this.ownerWho) {
      this.notice(conn, `${this.world.name} stays just as it is — no robots out here!`);
      return;
    }
    const kit = this.kits.get(k)?.kit;
    if (!kit || problems(kit.parts).some((w) => /hub/.test(w)) || !kit.code.length) {
      this.notice(conn, 'Build a robot with a hub and give it a program first!');
      return;
    }
    let bot = this.bots.get(k);
    if (!bot) {
      if (this.bots.size >= MAX_BOTS) {
        this.notice(conn, `${MAX_BOTS} robots at most can be out on an island at once. Call one back first!`);
        return;
      }
      const start = startFrom(this.world, ...at, B.BLOCKS[this.world.get(...at)].front);
      if (!start) {
        this.notice(conn, 'There is no room for the robot in front of its kit. Clear a space on the floor there!');
        return;
      }
      const env = new IslandEnv(this.world, start.level, () => this.onlinePlayers().map((q) => ({ x: q.s[0], y: q.s[1], z: q.s[2] })));
      const sim = new RobotSim(kit.parts, env);
      sim.reset(start);
      bot = { k, at, sim, env };
      this.bots.set(k, bot);
    }
    bot.sim.start(kit.code);
    bot.since = this.now();
    bot.stopped = 0;
    this.sendBots();
  }

  // A robot back in its kit.
  botHome(k) {
    if (this.bots.delete(k)) this.sendBots();
  }

  // The robots out on the island, as they go: each runs its program for
  // RUN_MS at most, waits where it stopped for PARK_MS, and goes back to
  // its kit; one lost in water or lava, or off the bottom, goes back at once.
  stepBots(dt, now) {
    if (!this.bots.size) return;
    for (const bot of [...this.bots.values()]) {
      const { sim, env } = bot;
      if (sim.running) {
        for (let t = 0; t < dt - 1e-9; t += 1 / 60) sim.step(Math.min(1 / 60, dt - t));
        for (const b of sim.sounds.splice(0)) this.broadcast({ t: 'botbeep', k: keyOf(...bot.at), n: b.note, s: b.sec });
        if (now - bot.since > BOT_RUN_MS) sim.stop();
        if (!sim.running) bot.stopped = now;
      }
      if (env.lost || (!sim.running && now - bot.stopped > BOT_PARK_MS)) this.bots.delete(bot.k);
    }
    this.sendBots();
  }

  packBots() {
    return [...this.bots.values()].map(({ at, sim, env }) => ({
      k: keyOf(...at),
      x: Math.round((sim.x / BLOCK_CM) * 1000) / 1000,
      y: env.level,
      z: Math.round((sim.z / BLOCK_CM) * 1000) / 1000,
      a: Math.round(sim.a * 1000) / 1000,
      m: sim.matrix,
      l: sim.lamps,
      d: Object.fromEntries(Object.entries(sim.motors).map(([p, m]) => [p, Math.round(m.deg)])),
      r: sim.running,
    }));
  }

  sendBots() {
    const text = JSON.stringify(this.packBots());
    if (text === this.botsSent) return;
    this.botsSent = text;
    this.broadcast({ t: 'bots', b: JSON.parse(text) });
  }

  // The robots, as [x, y, z, { parts, code }] each.
  packKits() {
    return [...this.kits.values()].map((d) => [d.x, d.y, d.z, d.kit]);
  }

  // The pictures, as [x, y, z, text] each.
  // New screens for the island's computers (see this.screens), told to everyone there.
  setScreens(list) {
    this.screens = Array.isArray(list) && list.length ? list : null;
    this.broadcast({ t: 'screens', s: this.screens ?? [] });
  }

  packDrawings() {
    return [...this.drawings.values()].map((d) => [d.x, d.y, d.z, encodePicture(d.px)]);
  }

  // The bridge gates and where they lead, as [x, y, z, code, name, theme]
  // each (bridges.js packBridge).
  packBridges() {
    return [...this.bridges.values()].map(packBridge);
  }

  // The dishes' food, as [x, y, z, [key, ...]] each.
  packDishes() {
    return [...this.dishes.values()].map((d) => [d.x, d.y, d.z, d.food]);
  }

  // The dishes' food now, told to everyone there (a dish changed, or the
  // island opened with food on them).
  sendDishes() {
    this.broadcast({ t: 'dishes', d: this.packDishes() });
  }

  // ------------------------------------------------ saving

  exportSave() {
    return {
      app: 'kids-world',
      kind: 'island',
      // 2: made since birds, owls, bees and seagulls came to the islands;
      // 3: since the sea creatures did; 4: since penguins and seals did; 5:
      // since the big animals did; 6: since jewels were hidden in the rock;
      // 7: since the vehicles came; 8: since the bus and the ferry did; 9:
      // since the helicopter and the balloon did; 10: since the giant
      // mosquitos did; 11: since the kick scooter did.
      v: 11,
      code: this.code,
      savedAt: this.now(),
      meta: this.world.meta(),
      blocks: this.encodedBlocks(),
      critters: this.critters.save(),
      env: { time: +this.env.time.toFixed(4), weather: this.env.weather },
      settings: this.settings,
      passcode: this.passcode,
      host: this.host,
      nextPid: this.nextPid,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, look: p.look, ...(p.who ? { who: p.who } : {}) })),
      tokens: [...this.tokens],
      ...(this.defense ? { defense: this.defense.save() } : {}),
      ...(this.drawings.size ? { drawings: this.packDrawings() } : {}),
      ...(this.world.micro.size ? { micro: packMicro(this.world) } : {}),
      ...(this.snow ? { snow: this.snow.snow.save() } : {}),
      ...(this.kits.size ? { kits: this.packKits() } : {}),
      ...(this.dishes.size ? { dishes: this.packDishes() } : {}),
      ...this.pieces.save(),
      ...(this.bridges.size ? { bridges: this.packBridges() } : {}),
      ...(isGrow(this.world) ? { spent: this.spent } : {}),
    };
  }

  // The hotel and the café just built where some animals were: they are out in
  // front of the lighthouse now.
  outOfInn() {
    const { inn } = this.critters;
    const lay = new Lay(this.world.W, this.world.D, this.world.seed);
    for (const c of this.critters.list) {
      const [u, v] = lay.from(c.x, c.z);
      if (CRITTER_INFO[c.type].racer || !INN_GROUND.some(([u0, v0, u1, v1]) => u >= u0 && u < u1 && v >= inn.T + v0 && v < inn.T + v1)) continue;
      const [x, z] = lay.at(6.5, inn.T - 7.5);
      Object.assign(c, { x, y: inn.y + 1, z, tx: x, tz: z, home: { x, z } });
    }
  }

  loadSave(save) {
    if (!save || save.app !== 'kids-world' || save.kind !== 'island') throw new Error('That is not a Kids World island file.');
    this.world = World.decode(save.meta, save.blocks);
    // A Grow Island from when its land came in plots: its sea made sea again.
    if (isGrow(this.world)) settleSea(this.world);
    // The micro bricks, in their blocks (a block of them saved without any
    // goes).
    unpackMicro(this.world, save.micro);
    // A Dragon Race Island from before its hotel and café gets them.
    const inn = addInn(this.world);
    this.snow = SnowHost.of(this.world, { save: save.snow ?? {} });
    this.spent = Number.isSafeInteger(save.spent) && save.spent > 0 ? save.spent : 0;
    const seed = this.world.seed;
    this.rng = new Rng(seed ^ 0x27d4eb2d ^ (Number(save.savedAt) | 0));
    this.critters = new CritterSim(seed ^ 0x5bd1e995 ^ (Number(save.savedAt) | 0));
    this.keepRacers();
    this.critters.max = maxCritters(this.world);
    for (const c of Array.isArray(save.critters) ? save.critters.slice(0, this.critters.max) : []) {
      if (!CRITTER_INFO[c?.type] || ![c.x, c.y, c.z].every(finite)) continue;
      const w = this.world;
      const added = this.critters.add(c.type, Math.min(w.W - 0.5, Math.max(0.5, c.x)), Math.min(w.H, Math.max(1, c.y)), Math.min(w.D - 0.5, Math.max(0.5, c.z)), c.name, finite(c.yaw) ? c.yaw : null);
      if (added && c.tame === true && CRITTER_INFO[c.type].wild) added.tame = true;
    }
    if (inn) this.outOfInn();
    // Animals that came to the islands since this one was saved move in, once.
    const v = Number(save.v) || 1;
    if (v < 2) for (const f of placeFlyers(this.world, new Rng(seed ^ 0x2545f491))) this.critters.add(f.type, f.x, f.y, f.z);
    if (v < 3) for (const f of placeSea(this.world, new Rng(seed ^ 0x6b43a9b5))) this.critters.add(f.type, f.x, f.y, f.z);
    if (v < 4) for (const f of placePolar(this.world, new Rng(seed ^ 0x3c6ef372))) this.critters.add(f.type, f.x, f.y, f.z);
    if (v < 5) for (const f of placeBig(this.world, new Rng(seed ^ 0x1b873593))) this.critters.add(f.type, f.x, f.y, f.z);
    // (Islands from before v 10 got giant mosquitos here; they are monsters
    // now, monsters.js, so islands from before them get none.)
    // And vehicles: a car, a boat and a digger (the mines of an island from
    // before them have no rails, nor a mine cart).
    if (v < 7) for (const f of placeVehicles(this.world, new Rng(seed ^ 0x4cf5ad43))) this.critters.add(f.type, f.x, f.y, f.z, null, f.yaw);
    // Jewels too, deep in the rock where nothing anyone built can be.
    if (v < 6) hideGems(this.world, new Rng(seed ^ 0x2c1b3c6d), { open: false });
    // The pictures, on the drawing boards still there.
    for (const row of Array.isArray(save.drawings) ? save.drawings.slice(0, MAX_PICTURES) : []) {
      if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger)) continue;
      const [x, y, z, text] = row;
      const px = decodePicture(text);
      if (px && !isBlank(px) && isPictureAt(this.world.get(x, y, z))) this.drawings.set(this.world.index(x, y, z), { x, y, z, px });
    }
    // The robots, at the kits still there.
    for (const row of Array.isArray(save.kits) ? save.kits.slice(0, MAX_KITS) : []) {
      if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger)) continue;
      const [x, y, z, raw] = row;
      const kit = cleanKit(raw);
      if (kit && isKit(this.world.get(x, y, z))) this.kits.set(this.world.index(x, y, z), { x, y, z, kit });
    }
    // The special bricks and dreamcatchers, and whose each is.
    this.pieces.load(this.world, save);
    // The food, on the dishes still there.
    for (const row of Array.isArray(save.dishes) ? save.dishes : []) {
      if (!Array.isArray(row) || !row.slice(0, 3).every(Number.isInteger)) continue;
      const [x, y, z, raw] = row;
      const food = cleanDishFood(raw);
      if (food.length && isDish(this.world.get(x, y, z))) this.dishes.set(this.world.index(x, y, z), { x, y, z, food });
    }
    // Where the bridge gates still there lead.
    for (const b of unpackBridges(save.bridges, { world: this.world, here: this.code })) this.bridges.set(this.world.index(b.x, b.y, b.z), b);
    this.lanes();
    this.settings = cleanSettings(save.settings);
    this.passcode = isPasscode(save.passcode) ? save.passcode : '';
    // An island made with ⚔️ Adventure on, from when any island could be
    // one: an island like any other now, its camps' gloomy ground grass
    // again (adventure.js retireCamps).
    const camps = retireCamps(save.adventure, this.world, palette(this.world.theme), new Rng(seed ^ 0x510e527f));
    this.defense = DefenseSim.load(save.defense, this.world, (seed ^ 0x2b992ddf ^ (Number(save.savedAt) | 0)) >>> 0);
    // And a bus and a ferry, to ride in together, clear of the camps or the road.
    if (v < 8) {
      const clear = busesClearOf(this.critters.list.filter((c) => CRITTER_INFO[c.type].vehicle), camps, this.defense);
      for (const f of placeBuses(this.world, new Rng(seed ^ 0x3243f6a8), clear)) this.critters.add(f.type, f.x, f.y, f.z, null, f.yaw);
    }
    // And a helicopter and a hot-air balloon, the same way.
    if (v < 9) {
      const clear = busesClearOf(this.critters.list.filter((c) => CRITTER_INFO[c.type].vehicle), camps, this.defense);
      for (const f of placeAircraft(this.world, new Rng(seed ^ 0x13198a2e), clear)) this.critters.add(f.type, f.x, f.y, f.z, null, f.yaw);
    }
    // And a kick scooter, the same way.
    if (v < 11) {
      const clear = busesClearOf(this.critters.list.filter((c) => CRITTER_INFO[c.type].vehicle), camps, this.defense);
      for (const f of placeScooters(this.world, new Rng(seed ^ 0x85ebca6b), clear)) this.critters.add(f.type, f.x, f.y, f.z, null, f.yaw);
    }
    const time = finite(save.env?.time) ? ((save.env.time % 1) + 1) % 1 : 0.3;
    // A tornado blew itself out while the island was put away.
    const weather = save.env?.weather === 'tornado' ? 'cloudy' : save.env?.weather;
    this.env = { time, weather: this.snow ? 'snow' : WEATHERS.includes(weather) ? weather : 'clear', left: 180 };
    if (Array.isArray(save.players)) {
      for (const raw of save.players.slice(-2 * KEEP_PLAYERS)) {
        if (!Number.isInteger(raw?.id) || raw.id < 1) continue;
        const spawn = this.world.spawn;
        this.players.set(raw.id, {
          id: raw.id,
          name: isValidName(raw.name) ? raw.name : randomName(this.random),
          look: cleanLook(raw.look, this.random),
          online: false,
          s: [spawn.x, spawn.y, spawn.z, 0, 0, 0],
          ...(isWho(raw.who) ? { who: raw.who } : {}),
        });
      }
    }
    const maxId = Math.max(0, ...this.players.keys());
    this.nextPid = Math.max(maxId + 1, Number.isInteger(save.nextPid) ? save.nextPid : 1);
    for (const [token, pid] of Array.isArray(save.tokens) ? save.tokens : []) {
      if (typeof token === 'string' && this.players.has(pid)) this.tokens.set(token, pid);
    }
    if (this.players.has(save.host)) {
      this.host = save.host;
      this.reservedHost = save.host;
    }
  }

  close() {
    this.closed = true;
    for (const conn of this.clients.keys()) {
      try {
        conn.close?.();
      } catch {
        // already gone
      }
    }
    this.clients.clear();
  }
}
