// One visit to an island, from this player's side: the copy of the world,
// you walking about, your friends, the animals and any monsters moving
// smoothly, your HP, Adventure Isle's camps and flags, a tower
// defense island's waves and towers, the tools,
// and everything said and done. Talks to the island through a link (see
// net.js) and draws through the renderer.
import * as B from './shared/blocks.js';
import { ARCADE_GAMES, arcadeNear, cellNear, keyOf } from './shared/arcade.js';
import { dishNear, dishWith, isDish } from './shared/dish.js';
import { cleanBridgeTo, cleanIslandLook, gateArrival, gateNear, gateTo, isBridge, isGate, unpackBridges } from './shared/bridges.js';
import { alongOf, isSeaArch, laneSpot, laneTo, laneUnder, lanesOf, placeFar, readLook, RISE_MAX, setLanes, SPAN, turnBy } from './shared/sea-bridges.js';
import { diffCells } from './far.js';
import { goBoardNear, isGoBoard } from './shared/go.js';
import { cleanRound } from './shared/hideseek.js';
import { figuresOwned, gashaponNear, isGashapon } from './shared/gashapon.js';
import { BENCH_H, pianoNear, pianoSeat } from './shared/piano.js';
import { tvNear } from './shared/tv.js';
import { cleanScreens, isComputer, screenNear } from './shared/screens.js';
import { computerNear } from './shared/typing.js';
import { cleanKit, isKit, kitNear } from './shared/robokit.js';
import { furnitureDrop } from './shared/furniture.js';
import { stationNear } from './shared/station.js';
import { breakLeft, chalkboardNear, CLASS_SIZE } from './shared/school.js';
import { cookBreakLeft, cookCoins, heatUp, makeLesson, pickItem, recipeByKey, stoveNear, takeOut, workOn } from './shared/cooking.js';
import { isTank, tankNear } from './shared/fishtank.js';
import { castSpot, catchFor, FIGHT, fightStep, lineState, newFight, NIBBLE_MS, planBites, STAY } from './shared/fishing.js';
import { campfireNear, isCampfire, mallowState, overFlames, toastStep } from './shared/mallow.js';
import { marshmallowStick } from './render/mallow-model.js';
// How far from a campfire's middle you stand to toast over it (startToast).
const TOAST_STAND = 0.95;
import { FishingLine } from './render/fishing-rod.js';
import { allByHeart, answerStudy, cleanNotebook, fileAnswer, isStudyDesk, makeStudy, workbookByKey } from './shared/study.js';
import { load, save } from './storage.js';
import { applyStroke, blankPicture, boardNear, cleanStroke, decodePicture, frameNear, isBlank, isBoard, isFrame, isPictureAt } from './shared/drawing.js';
import { DRAGON_HEARTS, FIRE, RIDE_FIRE, RIDE_HEARTS, TAMES_TO_INVITE } from './shared/dragon.js';
import { CRITTER_INFO, critterBox, headTop, heldToy, hoopTurn, mountUnder, riderAt, seatsFor, SURFACE, unpackCritter, waterColumn } from './shared/critters.js';
import { newRope, packTurn, ROPE, stepRope, unpackTurn } from './shared/jump-rope.js';
import { trainAt } from './shared/coaster.js';
import { advanceTime, isNight, TORNADO_HEIGHT, TORNADO_REACH, tornadoAt } from './shared/env.js';
import { cleanStage, HELP_REACH } from './shared/adventure.js';
import { chapterOf, ticketOf, ticketsHeld, tokensBack, toldKey } from './shared/isle-story.js';
import { questBeaten, questFrame, questFx, readQuests, readRow } from './isle-quests-view.js';
import { battleFrame, battleFx, battleWon, fogNews, fogSeen, readBattleRow, readBattles, readFog } from './isle-battles-view.js';
import { bossHeard, bossSays, bossVoiceFrame, talkLevel } from './boss-voice.js';
import { NodGame } from './nod/nod-game.js';
import { BookGame } from './book/book-game.js';
import { bossSpec as bookBossSpec } from './shared/book/bosses.js';
import { isBookKey } from './shared/book/stories/index.js';
import { GigGame } from './gig/gig-game.js';
import { isGigKey } from './shared/gig/index.js';
import { LootView } from './loot-view.js';
import { PortalView } from './portal-view.js';
import { compass } from './minimap.js';
import { SantaView } from './santa-view.js';
import { JEWELS } from './shared/loot.js';
import { CRIT_TIMES } from './shared/crits.js';
import { NOD_BOSSES } from './shared/nod/bosses.js';
import { duelStory } from './shared/nod/duel.js';
import { isNodKey } from './shared/nod/worlds/index.js';
import { BEASTS, GOLD_MIMIC, isBeast, isMimic, WOOD_MIMIC } from './shared/beasts.js';
import { isBoss, planOf } from './shared/bosses.js';
import { BUILD_REACH, DEFENSE_STATES, MAX_LEVEL, TOWER_COST, towerTop } from './shared/defense.js';
import { XP_FOR } from './shared/levels.js';
import { caughtKey, gotKey, popKey, seenKey, tastedKey } from './shared/stickers.js';
import { aimBodyOf, ARM_REACH, bodyOf, bopGap, GHOST_FIRE, highUp, HIT_MS, HIT_PUSH, isHeavy, KING_REACH, KING_SWEEP, kindOf, kindPounces, maxHp, moleUnder, SPORES, staggerOf, STOMP, TIRED_HIT, unpackMonster } from './shared/monsters.js';
import { padUnder, startLift, stepLift } from './shared/elevator.js';
import { boardEscalator, ESCALATOR_SPEED, stepEscalator } from './shared/escalator.js';
import { dinnerServed, EMOTE_TRICKS, hearsay, makePet, placePet, petPose, sendToDish, startTrick, stepPet } from './shared/pets.js';
import { BODY, BOUNCE, bodyOverlapsSolid, cellHitsBody, keepApart, makeBody, MOVE, onTrampoline, openGlider, SCOOT, stepBody, unstick } from './shared/physics.js';
import { raycast } from './shared/raycast.js';
import { freeSpot, scootsAt, seatNear, seatOf, seatPose, standUpAt, teaTableNear, tubsShared } from './shared/seats.js';
import { getOffAt, gusted, rideState, startRide, stepRide } from './shared/riding.js';
import { isValidCode } from './shared/codes.js';
import { PROTOCOL } from './shared/room.js';
import { RUMBLE_MS, SPLASH_HOT_MS, SPLASH_R } from './shared/volcano.js';
import { cleanPiece, SONG_MAX_BYTES, songName, SongPieces, songPieces } from './shared/song.js';
import { gearMove, isAimed, METEOR_FALL_MS, ownedAimed, POTION, ROD_LOB_MS, weaponOf, wearing, wornOutfit, wornWeapon } from './shared/shop.js';
import { flyShot, makeShot } from './shared/aim.js';
import { facingFromYaw, STAMPS } from './shared/stamps.js';
import { cleanRace, COUNT_MS, lapStep, lapTime, ordinal, raceTrack } from './shared/race.js';
import { skyCourse, skyStep, windAt } from './shared/skyrace.js';
import { doorOpen, escapeHouse, puzzleNear, roomAt } from './shared/escape.js';
import { underTent } from './shared/tents.js';
import { applyCells, buildEdit, doorEdit, drillEdit, emptied, findsTreasure, harvestEdit, hillEdit, mowEdit, paintEdit, paintVanEdit, pickEdit, REACH, stampEdit, waterEdit } from './shared/tools.js';
import { makeQuiz, quizCoins, QUIZ_LEVELS, quizProgress, WIN_OFFER_MS } from './shared/quiz.js';
import { partWaits, placeOf, soulOf, soulOfEpisode, soulWeapon, woodOf, woodPartRoll } from './shared/souls.js';
import { chestNear, chestTreasure, isGoldChest } from './shared/treasure.js';
import { CHEST_RATTLE_MS, CHEST_TAKE_MS, CHEST_TAKE_SECS, openingChest } from './render/chest-model.js';
import { CANDLE_TOP, SLICES, SONG_MS, SURPRISES, balloonColors, balloonSpots, candleSpot, isBalloons, partyNear, presentCoins } from './shared/party.js';
import { foodGroup } from './shared/food.js';
import { candyNear, SWEET_KINDS, sweetNear, sweetOf, treatInfo, treatOf } from './shared/sweets.js';
import { pieceInfo, pieceOf, putDown } from './shared/special.js';
import { STICKS } from './shared/sticks.js';
import { terminalNear } from './shared/stocks.js';
import { isSnowland, Snow } from './shared/snow/index.js';
import { SnowPlay } from './snow/play.js';
import { World } from './shared/world.js';
import { applyMicro, currentMicro, decodeMicro, encodeMicro, microBrush, microEdit, microRaycast, MICRO_SIZES, unpackMicro } from './shared/micro.js';
import { editPrice, friendPrice, isGrow, isLand, landCount, landPrice, landProblem, MANY_AT_ONCE, PAID_KINDS, raiseColumn } from './shared/grow.js';
import { lookHair, lookTall, petKind, PHRASES, STICKERS as STICKER_EMOJI } from './shared/words.js';
import { ANIM, CHARGE_SECS, CHARGE_TOLD, shirtColor, SWINGS, swingOf } from './render/avatar.js';
import { rockedSitter, rockingAt, rockPhase } from './render/rocking-model.js';
import { GENTLE, MOST, packSwing, PUMP, settle, swingAt, swingPhase, swungSitter, unpackSwing } from './render/swing-model.js';
import { slashLead } from './render/effects.js';
import { Stamina } from './shared/stamina.js';
import { flashModel, jellyColor } from './render/toon.js';

export const TOOLS = [
  { key: 'build', name: 'Build', icon: '🧱', key1: 'B' },
  { key: 'pick', name: 'Pick up', icon: '✋' },
  { key: 'paint', name: 'Paint', icon: '🖌️' },
  { key: 'hills', name: 'Hills', icon: '⛰️' },
  { key: 'stamp', name: 'Stamps', icon: '🏠' },
  { key: 'friends', name: 'Animals', icon: '🐰' },
];
// (The 🔬 Micro tool, tool 'micro', is chosen in the Build tool's options:
// the toolbar has no room for another on an upright phone. On a Real Snow
// Island (shared/snow/) working the snow, tool 'snow', has the place of Hills,
// which is chosen there too.)
export const SNOW_TOOL = { key: 'snow', name: 'Snow', icon: '☃️' };
export const HILL_MODES = [
  { key: 'raise', name: 'Raise', icon: '⬆️' },
  { key: 'lower', name: 'Dig', icon: '⬇️' },
  { key: 'flat', name: 'Flatten', icon: '➖' },
];

// How long the tornado spins you round before it flings you out (seconds).
const WHIRL_SECONDS = 3.2;
// How fast left and right turn you round looking through your own eyes (radians a second).
const TURN_SPEED = 2.4;
// How fast pushing sideways turns you up on a racing dragon, flying ahead.
const SOAR_TURN = 1.5;
// Watching an island unseen, how fast you fly about (blocks a second), and
// how much faster running (Ctrl or R) or backed far off; and how far past
// its edges and above it you can go.
const GHOST = { speed: 12, climb: 9, run: 3, far: 40, high: 80 };
// How the camera looks arriving at an island with a view to show: nearly level, to take in a building.
const ARRIVE_PITCH = -0.06;
const INTERP_MS = 130;
const CRITTER_INTERP_MS = 260;
// What a friend does on the ground (see interpolate): standing, walking,
// running, or riding something.
const ON_FOOT = new Set([ANIM.idle, ANIM.walk, ANIM.run, ANIM.ride, ANIM.work, ANIM.push, ANIM.carry]);
// A monster is drawn where it is now (see monsterNow): carried on from its
// last update no further than this, a guess put right fading out this fast,
// and not carried on at all in these states, when it stands still.
const PREDICT_MS = 260;
const PREDICT_FADE = 8;
const STILL_STATES = new Set(['idle', 'giggle', 'stomp', 'dazed', 'breathe', 'rear', 'hurl', 'heap', 'howl', 'blink', 'crouch']);
// A bopped monster flies back about this far (the host's HIT_PUSH, see
// monsters.js), most of it in the first KICK_SECS: drawn so at once, for
// KICK_HOLD_SECS at most, not only once the host's updates say so.
const KICK_DIST = 1.4;
const KICK_SECS = 0.15;
const KICK_HOLD_SECS = 0.45;
// And as it flies back, it hops up off the ground (KICK_HOP high at the
// top, a small one less) and leans back from the blow (KICK_LEAN radians at
// the most), springing upright again, all in RECOIL_SECS.
const KICK_HOP = 0.45;
const KICK_LEAN = 0.5;
const RECOIL_SECS = 0.4;
const MOVE_SEND_MS = 90;
// Everything there is to use beside you, before a candy brick to bite into.
const OTHER_USES = ['santa', 'escape', 'chest', 'party', 'seat', 'ride', 'hoop', 'arcade', 'gasha', 'piano', 'tv', 'station', 'class', 'draw', 'frame', 'stove', 'go', 'screen', 'computer', 'tank', 'kit', 'stock', 'dish', 'fire', 'firework', 'gate'].map((k) => `${k}Target`);
// A firework lit anywhere on the island says to look up, but not for every
// one of a show: once in this long at most (fireworkLit).
const LOOK_UP_MS = 20000;
// Lighting a firework yourself, you watch it go through your own eyes,
// looking this far up (radians), for its flight and this long after it
// bursts, and then the camera goes back as it was: from behind you it
// never looks up far enough to see a burst overhead (renderer.js orbit).
const FIREWORK_LOOK = -1.3;
const FIREWORK_WATCH_MS = 2600;
const REPEAT_MS = 230;
// Drops of water out of the watering can, and how seldom crops ripening near
// you play their little tune.
const WATER_DROPS = ['#5fb8ff', '#a8dcff', '#ffffff'];
// The elephant's spray, ridden or petted: how fast its drops leave the trunk,
// out in front and up (m/s), and how fast they fall, so that the arc rises
// over a rider's head (seen from behind them) and comes down a few steps in
// front of it, where a friend who petted it stands.
const SPRAY_OUT = 2.4;
const SPRAY_UP = 5;
const SPRAY_FALL = 9.8;
const SPRAY_LIFE = 1.5;
// The little bits of grass and petals that fly up where the mower cuts.
const GRASS_CLIPPINGS = ['#8fd865', '#6fbf4c', '#f47fb8'];
const RIPE_TUNE_MS = 4000;
const UNDO_KEEP = 40;
// Game time, not wall-clock time: a frame that comes late cannot use up a
// speech bubble before it has been drawn.
const BUBBLE_SECS = 4.5;
// The 👊 button: the bubble blaster's bubble (and the bow's arrow) goes at a monster no further
// round from straight ahead than this (the cosine of 70°); any other swing
// sweeps round in front of you, like a sword in a Zelda game, and hits every
// monster it passes, as far round as this either side (the cosine of 100°).
const FRONT = 0.34;
const SWEEP = -0.17;
// The 👊 button pressed this long (ms) before the next swing can go still
// swings, as soon as it can: rather than a press lost, a beat kept.
const ATTACK_SOON_MS = 180;
// A weapon this many swings from breaking says so.
const WEAR_WARN = 10;
// How hard the Bomb Rod's little bomb is pulled down as it flies (game.js
// lobBomb): a short steep arc, over a fence and down in a few steps.
const ROD_ARC_G = 9;
// The gravity of a lava bomb's arc out of the crater (shared/volcano.js), a
// little heavier than the Bomb Rod's little bomb so it comes down harder.
const VOLCANO_G = 11;
// How long after the throw starts the bomb leaves the hand (seconds).
const ROD_LEAVES_HAND = 0.1;
// How fast the blaster's bubble flies (blocks a second).
const BUBBLE_SPEED = 13;
// An aimed weapon's cross-hairs (shop.js aim): this far up the screen from
// its middle (as a share of half its height), over your head, looking from
// behind you; right in the middle, looking through your own eyes.
const AIM_NDC_Y = 0.3;
// How long a shot of yours takes to come from your hand onto the line
// through the cross-hairs it really flies along (seconds): fireAimed.
const SHOT_BLEND = 0.12;
// The Rainbow Ray's beam bops whatever it passes this close to, side to side
// (a monster's own width over and above it).
const BEAM_SIDE = 0.6;
// How high a meteor comes down from over where it lands, with nothing in its
// way, and how far off to one side and back along the way its caller faces, for
// each block of that: so that from behind them it comes slanting across the
// picture, in sight for most of the way.
const METEOR_HIGH = 12;
const METEOR_SIDE = 0.9;
const METEOR_BACK = 0.3;
// Seconds its fall is drawn longer than the island takes, as the island's word
// that it landed takes a moment to come.
const METEOR_LATE = 0.06;

// A monster bopped flashes white: solid while the blow holds it (and for this
// long at least), and then, in FLASH_TAIL, a blink off, on and off. On and off
// for longer it would only look like something else, not a blow landing.
const FLASH_MS = 230;
const FLASH_TAIL = 150;
const flashOn = (left) => left > 0 && (left > FLASH_TAIL || Math.floor(left / (FLASH_TAIL / 3)) === 1);
// One sitting dizzy after a pounce that missed (shared/monsters.js POUNCE),
// as far as can be told from here: a bop on it counts TIRED_HIT times.
const dizzyAfterPounce = (entry) => entry.snaps.at(-1)?.state === 'dazed' && kindPounces(entry.kind);
// How a monster crouching to pounce, then springing, is drawn (posePounce):
// squashed down and wider, leaning back and shivering; then stretched out
// along the way it goes, leaning into it. Eased in and out at POSE_EASE.
const CROUCH_POSE = { down: 0.24, wide: 0.14, back: 0.24, shiver: 0.06 };
const POUNCE_POSE = { long: 0.32, low: 0.12, narrow: 0.06, lean: 0.32 };
const POSE_EASE = 16;
// A volcano island's own dragon, still wild (dragon.js): not to ride yet, but to bop.
const wildDragon = (c) => c.type === 'dragon' && Boolean(c.fight) && c.fight.mood !== 'tame';
// How each swing's slash looks (render/effects.js slash): its colour, how
// high over the swinger's feet, and the hammer's coming down from overhead.
// The blaster has none: it blows a bubble.
const SLASHES = {
  punch: { color: '#ffe27a', y: 0.95 },
  sword: { color: '#4fc3ff', y: 0.95 },
  hammer: { color: '#ffc21a', y: 1.25, upright: true },
  // The Diamond Hammer's: the Star Hammer's swing, in icy blue.
  diamondhammer: { color: '#9fe8ff', y: 1.25, upright: true },
  lavablade: { color: '#ff6a1f', y: 0.95 },
  // The King Punch: a wider, golden shockwave all round in front.
  king: { color: '#ffd84d', y: 0.9, wide: true },
  // The King's Punch Glove's bop: golden, like the King Punch it charges into.
  punchglove: { color: '#ffd84d', y: 0.95 },
  // The Galaxy Blade's: all the way round, for as long as you spin, ending in
  // front as it lands, with stars thrown off it.
  galaxyblade: { color: '#9a7bff', y: 0.95, from: -6.15, to: 0.13, secs: 0.46, tilt: -0.07, stars: true },
};
// How each swing lands on a monster: your swing and the monsters it hit stop
// dead for stop ms (a little longer for each more one), the picture jolts
// (kick and down as shares of the screen's height, roll in radians, zoom how
// far it is pushed in: renderer.jolt), the hit bursts in color, as big as
// burst, your device buzzes for buzz ms if it can, and one of words pops up.
// The heavier the weapon, the harder it lands.
const IMPACTS = {
  punch: { color: SLASHES.punch.color, stop: 70, kick: 0.012, roll: 0.005, zoom: 0.018, burst: 0.85, buzz: 14, words: ['POW!', 'BAM!', 'BOP!'] },
  sword: { color: SLASHES.sword.color, stop: 85, kick: 0.015, roll: 0.008, zoom: 0.022, burst: 1, buzz: 16, words: ['THWACK!', 'SMACK!'] },
  hammer: { color: SLASHES.hammer.color, stop: 140, kick: 0.012, down: 0.024, roll: 0.012, zoom: 0.035, burst: 1.35, buzz: 40, words: ['BONK!', 'WHAM!'], thud: true, lines: true },
  // The Diamond Hammer lands as its weight says: a little harder than the Star Hammer's.
  diamondhammer: { color: SLASHES.diamondhammer.color, stop: 145, kick: 0.012, down: 0.026, roll: 0.012, zoom: 0.036, burst: 1.4, buzz: 42, words: ['BONK!', 'WHAM!', 'CRACK!'], thud: true, lines: true },
  lavablade: { color: SLASHES.lavablade.color, stop: 110, kick: 0.022, down: 0.006, roll: 0.012, zoom: 0.03, burst: 1.25, buzz: 28, words: ['SIZZLE!', 'FWOOM!'], embers: true },
  // A King Punch lands harder than any toy weapon.
  king: { color: SLASHES.king.color, stop: 170, kick: 0.03, down: 0.012, roll: 0.016, zoom: 0.05, burst: 1.6, buzz: 50, words: ['KAPOW!'], lines: true },
  // What flies lands lighter, from further off.
  blaster: { color: '#9fe8ff', stop: 50, kick: 0.008, roll: 0.003, zoom: 0.01, burst: 0.7, buzz: 10, words: ['BLOOP!', 'SPLOSH!'] },
  bow: { color: '#ff8fc4', stop: 65, kick: 0.01, roll: 0.004, zoom: 0.014, burst: 0.8, buzz: 12, words: ['THWOP!', 'THUNK!'] },
  // The aimed ones (shop.js aim), from far off: a pebble's ping, a star's burst.
  slingshot: { color: '#c2c7cf', stop: 60, kick: 0.009, roll: 0.004, zoom: 0.012, burst: 0.8, buzz: 12, words: ['PING!', 'BONK!', 'GOTCHA!'] },
  starcannon: { color: '#ffe14d', stop: 100, kick: 0.02, roll: 0.008, zoom: 0.03, burst: 1.3, buzz: 30, words: ['KA-POW!', 'BULLSEYE!', 'TWINKLE!'], lines: true },
  // The mightiest, each landing harder than what it comes after.
  thunderspear: { color: '#7fd4ff', stop: 120, kick: 0.024, roll: 0.014, zoom: 0.034, burst: 1.35, buzz: 32, words: ['ZAP!', 'KZZT!', 'CRACK!'], lines: true },
  galaxyblade: { color: SLASHES.galaxyblade.color, stop: 130, kick: 0.026, down: 0.008, roll: 0.016, zoom: 0.038, burst: 1.45, buzz: 36, words: ['SWOOSH!', 'WHIRRR!', 'TWINKLE!'], lines: true },
  rainbowray: { color: '#ff7ad9', stop: 110, kick: 0.024, roll: 0.01, zoom: 0.036, burst: 1.4, buzz: 34, words: ['ZZZAP!', 'PEW PEW!', 'SHINE!'], lines: true },
  meteorstaff: { color: '#ff8a2a', stop: 150, kick: 0.03, down: 0.02, roll: 0.018, zoom: 0.04, burst: 1.6, buzz: 44, words: ['KABOOM!'], lines: true },
  punchglove: { color: '#ffd84d', stop: 145, kick: 0.028, down: 0.014, roll: 0.016, zoom: 0.042, burst: 1.55, buzz: 42, words: ['SOCK!', 'WHAM!', 'BAM!'], lines: true },
};
// A soul weapon's slash (souls.js), and how it lands, by the soul its form is of.
// (Doodle's stroke of paint is slash enough.)
const SOUL_SLASHES = {
  star: { color: '#ffe27a', y: 1, from: -2.1, to: 1.7, secs: 0.2 },
  rainbow: { color: '#ff9fe0', y: 0.95 },
  wild: { color: '#a9f06a', y: 1.2, upright: true },
  bells: { color: '#ffd84d', y: 1.25, upright: true },
  nod: { color: '#c9b0ff', y: 0.95, from: -6.15, to: 0.13, secs: 0.46, tilt: -0.05, stars: true },
  book: { color: '#9fb8ff', y: 1.05, from: -2.2, to: 1.8, secs: 0.22, tilt: -0.3 },
};
const SOUL_IMPACTS = {
  star: { color: '#ffe27a', stop: 135, kick: 0.028, down: 0.01, roll: 0.016, zoom: 0.042, burst: 1.55, buzz: 40, words: ['STARFALL!', 'SHING!', 'TWINKLE!'], lines: true },
  rainbow: { color: '#ff9fe0', stop: 110, kick: 0.024, roll: 0.014, zoom: 0.038, burst: 1.45, buzz: 34, words: ['WHIRRR!', 'ZOOM!', 'DAZZLE!'], lines: true },
  wild: { color: '#a9f06a', stop: 135, kick: 0.03, down: 0.012, roll: 0.018, zoom: 0.042, burst: 1.55, buzz: 42, words: ['AWOOO!', 'CHOMP!', 'RRRAH!'], lines: true },
  bells: { color: '#ffd84d', stop: 155, kick: 0.018, down: 0.028, roll: 0.016, zoom: 0.044, burst: 1.6, buzz: 46, words: ['DONG!', 'BONG!', 'CLANG!'], thud: true, lines: true },
  toon: { color: '#ff5cb0', stop: 120, kick: 0.028, roll: 0.018, zoom: 0.04, burst: 1.6, buzz: 38, words: ['SPLAT!', 'SPLOSH!', 'SPLODGE!'], lines: true },
  nod: { color: '#c9b0ff', stop: 130, kick: 0.026, down: 0.008, roll: 0.018, zoom: 0.04, burst: 1.5, buzz: 38, words: ['NIGHTY NIGHT!', 'HUSH!', 'SWISH!'], lines: true },
  book: { color: '#9fb8ff', stop: 125, kick: 0.026, down: 0.01, roll: 0.016, zoom: 0.04, burst: 1.5, buzz: 38, words: ['SCRIBBLE!', 'SWOOSH!', 'ONCE UPON!'], lines: true },
};
const slashOf = (kind = 'punch') => SLASHES[kind] ?? SOUL_SLASHES[soulWeapon(kind)?.souls[0]] ?? null;
const impactOf = (kind) => IMPACTS[kind] ?? SOUL_IMPACTS[soulWeapon(kind)?.souls[0]] ?? IMPACTS.punch;
// How far a swing's slash goes, of a weapon's reach: a soul weapon's only as far
// as it sweeps (what flies off it goes further).
const slashReach = (w) => (w?.soul ? Math.min(3, w.sweep) : (w?.reach ?? 0));
// Whether a soul weapon swung that way (x, z) strikes what is there: in the sweep
// of it, all the way round, or in the line of what flies off it (souls.js).
function soulTakes(spec, hit, x, z) {
  const d = Math.hypot(hit.dx, hit.dz) || 1;
  const ahead = hit.dx * x + hit.dz * z;
  const far = hit.gap - ARM_REACH;
  if (far <= spec.sweep && (ahead / d >= spec.arc || hit.gap <= 0.25)) return true;
  if (spec.round && far <= spec.round) return true;
  return Boolean(spec.line) && far <= spec.line && ahead > 0 && Math.abs(hit.dx * z - hit.dz * x) <= hit.size.radius + spec.wide;
}
// Prisma is out of the hand this long, thrown (render/soul-fx.js RingFlight).
const RING_SECS = 0.78;
// A part of a soul weapon found in a chest comes up out of it after the rest of its
// treasure, and is shown to whoever found it once everyone there has seen it.
const PART_RISES_MS = 3000;
const PART_SHOW_MS = 5900;
// Nothing in a dream touches whoever is looking at the part they found.
const PART_SAFE_MS = 11000;
const STOP_MORE = 15;
const STOP_MAX = 230;
// The blow that takes a monster's last heart lands harder still: this much
// longer a stop, a bigger jolt and burst, and it flies off and goes pop.
const FINISH = { stop: 60, jolt: 1.35, burst: 1.2, buzz: 20, words: ['KA-POW!', 'WHAMMO!', 'SPLAT!'] };
// A critical hit (shared/crits.js) lands harder too, last blow or not, and says
// so: a longer stop, a bigger jolt and burst, a golden flash with stars thrown
// out of it, lines rushing in, a chime over the whack and a word of its own.
// One the island tells of only after it landed (late: yours it had not said
// would be, or a friend's) still says so, as long as it has not just said so.
const CRIT = { stop: 50, jolt: 1.3, burst: 1.25, buzz: 24, word: 'CRITICAL!', color: '#ff5a36', late: 400 };
// How far a monster being stopped by a blow shudders along it, at the start.
const SHUDDER = 0.14;
// If the island has not said it popped once the stop is over, it waits as it
// is for this much longer (ms): it was only a guess, but a good one.
const POP_WAIT = 220;
// A monster flung off by its last blow: how long it flies before it pops, how
// far back, how high and how far it tumbles over (radians).
const FLING_SECS = 0.22;
const FLING_DIST = 1.5;
const FLING_HOP = 0.9;
const FLING_SPIN = 2.6;
// Blows landing no further apart than this (ms) are a chain: each sounds a note
// higher than the last, and from the third on says how many.
const CHAIN_MS = 1500;
// What a blow sounds on, for those not made of jelly (sound.js whack).
const HIT_ON = { knight: 'metal', golem: 'stone', moltok: 'stone', rattle: 'stone', stinger: 'metal', mimic: 'metal', goldmimic: 'metal', woodmimic: 'metal', oak: 'stone' };
// How much more than HIT_MS apart bops are sent.
const BOP_SPACING = 120;
// How high round a kid's middle a hula hoop goes, above their feet (a
// grown-up's higher, as they are taller).
const HOOP_WAIST = 0.75;
// How far a hoop's middle swings out from yours, its ring round your waist.
const HOOP_ORBIT = 0.26;
// The King Punch: how long the bop button must be held with an empty hand
// before the fist is charged (and glowing), and how long the charge is kept
// once the button is up, in case the swing cannot go just yet.
const KING_CHARGE_MS = CHARGE_SECS * 1000;
const KING_HOLD_MS = 400;
// The flyers up out of reach, by name (shared/monsters.js SKY_KINDS).
const SKY_NAMES = { skybat: ['🦇', 'Sky Bat'], balloon: ['🎈', 'Balloon Blob'], jelly: ['🪼', 'Sky Jelly'], saucer: ['🛸', 'Saucer Blob'], raven: ['🐦‍⬛', 'Raven'], falcon: ['🦅', 'Falcon'], wisp: ['✨', 'Will-o’-the-Wisp'] };
// What each tougher monster is, told the first time one comes out near you.
const TOUGH_TOLD = {
  big: { icon: '💪', text: 'A Big Bruiser! It bumps twice as much HP off you and takes six bops. Jumping on it takes three.' },
  spiky: { icon: '🦔', text: 'A Spiky! Don’t jump on it, ouch! Bop it four times instead.' },
  mosquito: { icon: '🦟', text: 'A giant mosquito! It darts at you out of the air, so don’t try to jump on it — swat it instead: two bops and it’s off!' },
  skybat: { icon: '🦇', text: 'A Sky Bat! It flies too high to bop. Shoot it down with a weapon you aim yourself — the 🎯 Pebble Slingshot or the 🌠 Star Cannon from the 🛒 shop — a little ahead of it as it circles. When it stops to drop a berry, step out of the red ring!' },
  balloon: { icon: '🎈', text: 'A Balloon Blob! It floats up high on three balloons, throwing water balloons — step out of the red ring! Shoot its balloons with a 🎯 Pebble Slingshot or a 🌠 Star Cannon: with the last one popped, down it comes, and then you can bop it or jump on it.' },
  jelly: { icon: '🪼', text: 'A Sky Jelly! It floats over you and sinks down to zap the ground under it — when it crackles, step away! Shoot it with a weapon you aim yourself, from a little way off, as it comes down.' },
  saucer: { icon: '🛸', text: 'A Saucer Blob! It zips about quicker than you can run, and beams the ground under it. Shoot it with a weapon you aim yourself the moment it stops still — before it zips off again!' },
  raven: { icon: '🐦‍⬛', text: 'A Raven! It circles too high to bop, and drops pine cones on you — step out of the red ring! Shoot it down with a weapon you aim yourself, the 🎯 Pebble Slingshot or the 🌠 Star Cannon, a little ahead of it as it circles.' },
  falcon: { icon: '🦅', text: 'A Falcon! It darts about quicker than you can run, then hangs still in the wind — and now and then it dives on the ground right under it. Shoot it with a weapon you aim yourself while it hangs still, and step out of the red ring!' },
  wisp: { icon: '✨', text: 'A Will-o’-the-Wisp! This ghostly light floats over you and sinks down to set the ground under it alight with ghost fire — when it glows bright, step away! Shoot it with a weapon you aim yourself as it comes down.' },
  spider: { icon: '🕷️', text: 'A giant spider! It scuttles quicker than you walk, so run! You can jump on it — twice — or bop it four times.' },
  knight: { icon: '🛡️', text: 'A Grumble Knight! Its helmet and shield make it tough: eight bops, or four jumps on its helmet. Cross, it is nearly as quick as you run!' },
  golem: { icon: '🗿', text: 'A Stone Golem! Slow but very strong: a bump takes three times as much HP. Twelve bops — or six jumps — to see it off.' },
  ghost: { icon: '👻', text: 'A Lava Ghost! It floats after you and breathes fire. When it rears back, get out of the way it is facing — then bop it three times!' },
  mole: { icon: '🐹', text: 'Mr. Mole! He burrows under the ground — you can’t bop him there. When he pops up beside you, bop him three times or jump on him!' },
  queen: { icon: '👑', text: 'The Queen Mosquito! She darts down out of the air and bumps twice as hard as her little cousins, and nobody can jump on her. Keep at her with your friends: left alone, she gets her hearts back!' },
  // The beasts (shared/beasts.js), and how to beat each.
  rattle: { icon: '💀', text: 'Rattlebones! Knock it to pieces, then bop the heap of bones quickly, before it pulls itself back together. A hammer does it twice as fast!' },
  stinger: { icon: '🦂', text: 'A Stingtail! Don’t jump on it, its armour bites back. When it rears up and a strip shows on the ground, step aside — then bop it.' },
  wolf: { icon: '🐺', text: 'A Shadow Wolf! Wolves hunt in twos, nearly as quick as you run. Get out of the red ring when one crouches to pounce — and hurt, it howls for another!' },
  hawk: { icon: '🦅', text: 'A Thunderhawk! It calls lightning down on the red rings, so run out of them. It is out of reach up there: bop it when it swoops down at you.' },
  mimic: { icon: '🎁', text: 'A Mimic! That was no treasure chest! Bop it or jump on it: it is full of coins.' },
  goldmimic: { icon: '👑', text: 'A Golden Mimic! That golden chest was a fake! Bop it or jump on it, and run out of the red rings where it spits its fool’s gold. It is stuffed with treasure — and your golden key is still yours.' },
  woodmimic: { icon: '🧰', text: 'A Wooden Mimic! That treasure chest was a fake! Bop it or jump on it, and get out of the way when it crouches to leap. There is treasure in it — and your key is still yours.' },
  oak: { icon: '🌳', text: 'A Grumble Oak! Very slow, but its roots burst up out of the ground on the red rings. It hates fire: a Lava Blade or a dragon’s breath does twice the harm.' },
  wizard: { icon: '🧙', text: 'A Grumble Wizard! Run out of the red rings where his stars fall. Bop him and he blinks away, so keep after him — or bop him from afar.' },
  hydra: { icon: '🐍', text: 'A Swamp Hydra, with three heads! When they reach forward together, get out of the way of their venom. Nobody can jump that high: bop it!' },
  cyclops: { icon: '👁️', text: 'A Cyclops! Watch for its boulders coming down on the red rings, and jump when it raises its club: its stomp misses anyone in the air.' },
  rex: { icon: '🦖', text: 'Rumble Rex! A bump takes a lot of HP, so keep away and bring your mightiest weapon. Step out of the strip when it rears up, and jump when it crouches!' },
  // The bosses of Adventure Isle (shared/bosses.js), and how to beat each.
  clawbeard: { icon: '🦀', text: 'Captain Clawbeard! When he rears back and a strip shows on the ground, step out of his way — charging into a wall, he sits dazed: bop him then!' },
  puffcap: { icon: '🍄', text: 'Old Puffcap! When he swells up, step back out of his cloud of spores — and run out of the red rings, where his spore pods come down!' },
  frostfang: { icon: '❄️', text: 'Frostfang! Jump when he crouches — his stomp misses anyone in the air — and run out of the red rings, where his snowballs come down!' },
  gumbo: { icon: '🧸', text: 'Gumbo the Gummy Giant! When a red ring shows round you, he is about to come down on it: run out of it, or jump!' },
  bogmaw: { icon: '🐸', text: 'Bogmaw the Bog Toad! Run out of the red rings where he leaps and his mud comes down — and step back when he puffs himself up!' },
  moltok: { icon: '🌋', text: 'Moltok the Lava Golem! Get out of the way he faces when he rears back, jump when he crouches, and run out of the red rings!' },
  scarabold: { icon: '🪲', text: 'Sir Scarabold! Step out of the strip when he lowers his horn, run out of the red rings where his sand comes down — and when his wings open, he is about to land on you!' },
  glimmershell: { icon: '🐢', text: 'Old Glimmershell! Jump when he stomps, run out of the red rings where his crystals fall, and step aside when he spins along in his shell!' },
  baronboo: { icon: '🎩', text: 'Baron Boo! He vanishes and pops up somewhere else, so keep looking about. Run out of the red rings where his pumpkins land, and step back out of his cold mist!' },
  sprocket: { icon: '🤖', text: 'Big Sprocket! Jump when he stomps, run out of the red rings where his gears rain down, and keep out of the way of the steam from his mouth!' },
  nimbus: { icon: '🌩️', text: 'Old Nimbus! Run out of the red rings, where his lightning strikes, and step back when he puffs himself up to blow a gale!' },
  // And of its second episode.
  dotty: { icon: '🐞', text: 'Lady Dotty! Step out of the strip when she tucks in her legs to come rolling, and run out of the red ring when her wings open — she is about to land on it!' },
  bushytail: { icon: '🐿️', text: 'Duke Bushytail! Run out of the red rings where his acorns come down, and out of the big one when he crouches to bound at you!' },
  bumble: { icon: '🐝', text: 'Baroness Bumble! Run out of the red rings where her honey comes down, step out of the strip when her sting curls under her, and step back from her cloud of pollen!' },
  blendalot: { icon: '🦎', text: 'Sir Blendalot! He fades away and pops up somewhere else, so keep looking about — and run out of the red rings where his bananas land!' },
  inkwell: { icon: '🐙', text: 'Admiral Inkwell! Jump when all his arms go up — they come down all round him — and run out of the red rings where his ink lands!' },
  mochi: { icon: '🐇', text: 'Mochi the Moon Rabbit! Jump when his mallet goes up — it shakes the whole moor — and run out of the red ring when he crouches to bound at you!' },
  grizzle: { icon: '👸', text: 'Queen Grizzle! Run out of the red rings where her smudges land, jump when she stomps — and when her umbrella opens she floats off, so look about for where she comes down!' },
  // The Wild Isle's (the third episode).
  fox: { icon: '🦊', text: 'A grumpy fox! It is quick, so bop it three times — or land on it once, and off it runs.' },
  boar: { icon: '🐗', text: 'A Wild Boar! When it lowers its head, a strip shows where it will charge: step aside!' },
  ironclaw: { icon: '🦀', text: 'Old Ironclaw! Step aside when he scuttles at you, jump when his claw comes down — and run out of the red rings where his coconuts land!' },
  bramblepaw: { icon: '🐻', text: 'Old Bramblepaw! Jump when he rears up — he comes down with a thump — step aside when he charges, and run out of the red rings!' },
  gnasher: { icon: '🦫', text: 'Gnasher! Jump when he lifts his tail to slap it down, and run out of the red rings where his sticks land!' },
  curlhorn: { icon: '🐏', text: 'Old Curlhorn! Step aside when he lowers his horns — he charges hard — and run out of the red ring when he crouches to leap!' },
  murk: { icon: '🐺', text: 'Old Murk, the Fog Wolf! Run out of the red rings, step back from his fog — and when he vanishes into it, look about for where he comes out!' },
  // Toon Isle's (the fifth episode).
  nest: { icon: '🥚', text: 'A Storm Nest! It hatches the Storm Gang every few seconds. Bop it till it bursts — it never comes after you, but its hatchlings do!' },
  bluster: { icon: '🎩', text: 'Baron Bluster! Up on his cloud nobody can reach him: stand on all three lightning rods at once to zap him down, then bop him. Run out of the red rings where his lightning strikes!' },
  // The Lost Kingdom's (the eighth episode).
  shadowpaw: { icon: '🐆', text: 'Shadowpaw! Run out of the red ring when he crouches to pounce, step aside when he charges — and when he melts into the shadows, look about for where he comes out!' },
  coralclaw: { icon: '🦀', text: 'Coralclaw! Step aside when she scuttles at you, jump when her claw comes down, and run out of the red rings where her coral lands!' },
  embermane: { icon: '🦁', text: 'Embermane! Get out of the way when he rears back to breathe fire, run out of the red rings where his lava lands — and out of the ring when he crouches to pounce!' },
  frostantler: { icon: '🦌', text: 'Frostantler! Step aside when he lowers his antlers, jump when he rears up to stamp, and run out of the red rings where his ice lands!' },
  gloomwing: { icon: '🐉', text: 'Gloomwing! Keep out of the way of his fire, run out of the red rings where his gloom lands, jump when he stamps — and when he vanishes, look about for where he comes out!' },
};
// What each thing a boss throws looks like coming down (see bossFx), and
// the sound of it.
const THROWN_SOUND = { waterballoon: 'splash', zap: 'zap', beam: 'ray', stoop: 'whack', wispfire: 'zap', coconut: 'whack', pod: 'blow', snowball: 'splat', gumdrop: 'boing', mud: 'splash', lava: 'boom', bomb: 'boom', boulder: 'boom', bone: 'whack', venom: 'splat', bolt: 'zap', star: 'blink', root: 'creak', sandball: 'splat', crystal: 'ding', pumpkin: 'whack', gear: 'clack', berry: 'splat', acorn: 'whack', honey: 'splat', banana: 'boing', ink: 'splat', ricecake: 'boing', smudge: 'splat', nut: 'whack', rock: 'boom', stick: 'creak', pinecone: 'whack', fog: 'blow', coin: 'tink' };
// What a Swamp Hydra breathes (and anything else that is no fire).
const VENOM_COLORS = ['#d6ff5a', '#a6e04a', '#7fb83a', '#c9f06a', '#5d8f2e'];
// Big Sprocket's steam.
const STEAM_COLORS = ['#ffffff', '#eef2f6', '#d8e0e8', '#f6f9fc', '#c8d2dc'];
// The volcano's lava: what the crater's fountain and the bombs' bursts throw
// about (see shared/volcano.js).
const LAVA_COLORS = ['#ff7a26', '#ffb13d', '#ff5a1f', '#ffd23f', '#e8481c'];
// What each beast says as it comes at you.
const BEAST_SOUND = { rattle: 'rattle', stinger: 'hiss', wolf: 'growl', hawk: 'caw', mimic: 'chomp', goldmimic: 'chomp', woodmimic: 'chomp', oak: 'bellow', wizard: 'chant', hydra: 'hiss', cyclops: 'bellow', rex: 'roar' };
// How long after the isle's last stage is won its ending film starts (ui.js).
const ENDING_AFTER_MS = 3500;
// (It waits for a window open just then to be closed, this long at most.)
const ENDING_WAIT_MS = 100_000;
// A stage won: everyone's results come up this long after (once the news
// of it has had its moment and its toasts are gone; at the end of an
// episode, as the ending film ends), and the golden key quiz this long
// after that.
const RESULTS_AFTER_MS = 4300;
const RESULTS_BEFORE_KEY_MS = 400;

// A stage's results as the island tells of them (shared/adventure.js
// stageResults), checked: null when there are none, or they make no sense.
function cleanBoard(board) {
  if (!Array.isArray(board) || !board.length) return null;
  const n = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
  const rows = board.slice(0, 32).filter((r) => Number.isInteger(r?.id) && typeof r.name === 'string');
  if (!rows.length) return null;
  return rows.map((r) => ({ id: r.id, name: r.name.slice(0, 40), here: r.here === true, pops: n(r.pops, 99999), boss: n(r.boss, 99999), flag: n(r.flag, 99999), helps: n(r.helps, 99999), play: n(r.play, 99999), score: n(r.score, 9999999), place: Math.max(1, n(r.place, 99)), coins: n(r.coins, 500), gems: n(r.gems, 3) }));
}
// A key quiz comes up this long after the camp it is for is freed (once
// its fanfare and its news have had their moment).
const KEY_OFFER_MS = 4500;
// An opening chest's treasure bursts out as its lid flies up, after it has
// rattled (render/chest-model.js), and what was inside is shown once the
// lid is up.
const OPEN_BURST_MS = CHEST_RATTLE_MS + 120;
const TREASURE_SHOW_MS = 1400;
// What popping the Queen Mosquito pays over an ordinary monster's pop (see
// popped): a few coins, on top of the XP her own count carries (levels.js).
// (Only on an island from before loot: she drops them now, shared/loot.js.)
const QUEEN_POP = { coins: 5 };

// Which way is up on an island.
const UP = { x: 0, y: 1, z: 0 };

const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

// The firework nearest a body standing beside it (blocks.js FIREWORK), within
// reach to light: { x, y, z, key } of its cell, or null. campfireNear's way
// of telling (shared/mallow.js).
const fireworkNear = (world, body) => cellNear(world, body, (id) => (id === B.FIREWORK ? {} : null), 2.2, 1);

export class Game extends EventTarget {
  constructor({ link, renderer, sound, profile, quizBook, mode }) {
    super();
    this.link = link;
    this.renderer = renderer;
    this.sound = sound;
    this.profile = profile;
    // Your quiz book (quizbook.js): the same one on every island.
    this.quizBook = quizBook;
    // What swinging a soul weapon takes out of you (stamina.js).
    this.stamina = new Stamina(performance.now());
    this.mode = mode; // 'host', 'guest' or 'server'
    this.world = null;
    this.pid = 0;
    this.host = 0;
    this.code = '';
    this.token = '';
    // Who you are when logged in, the same on all your devices (see main.js).
    this.who = '';
    this.friendWho = '';
    this.settings = { build: 'everyone', locked: false, day: 'cycle', monsters: false, passcode: false };
    // The island's passcode, known while you are its owner ('' for none),
    // and the one you typed to come in as a new visitor.
    this.passcode = '';
    this.song = null;
    this.songPieces = new SongPieces();
    this.typedPasscode = '';
    // The pass an invitation came with, which lets you in without the passcode.
    this.invitePass = '';
    // Watching the island unseen, from the keeper's admin page (main.js).
    this.watching = false;
    // And what the top bar says meanwhile.
    this.watchLabel = '';
    this.players = new Map();
    this.critters = new Map();
    // Everyone's pets (shared/pets.js), by their owner: each page moves them all.
    this.pets = new Map();
    // Monsters (shared/monsters.js), while the island has them, and your HP.
    this.monsters = new Map();
    // Monsters popped by a blow, still flying off (fling).
    this.flung = [];
    // What popped monsters dropped, lying about (loot-view.js).
    this.loot = new LootView(this);
    // The portal to the isle's next stage, this one won (portal-view.js).
    this.portal = new PortalView(this);
    // What has come of it to you lately (lootShown): a run of coins sounds
    // higher and higher.
    this.lootRun = { n: 0, at: 0 };
    // Santa Claus, all through December (santa-view.js), and what there is to do
    // with him beside you.
    this.santa = new SantaView(this);
    this.santaTarget = null;
    // The volcano island's crater erupting (shared/volcano.js): the show as
    // this page draws it — the eruption going and the glowing splashes
    // cooling where the bombs came down. Never in the world.
    this.eruption = null;
    this.volcanoSplashes = new Map();
    this.hp = this.maxHp = maxHp(1);
    this.env = { time: 0.3, weather: 'clear', mode: 'cycle' };
    this.chat = [];
    this.me = null;
    this.tool = 'build';
    this.size = 1;
    this.slot = 0;
    this.stamp = STAMPS[0].key;
    this.hillMode = 'raise';
    // The 🔬 Micro tool's: add, take away or paint (micro.js MICRO_MODES),
    // and in which colour (MICRO_COLORS).
    this.microMode = 'add';
    this.microColor = 1;
    this.critterType = 'bunny';
    this.basketPick = null; // a basket key, when planting fruit or placing a shell or star
    this.seq = 0;
    this.pending = new Map();
    // The special pieces (shared/special.js) in the edits the island has not
    // answered yet: by an edit's seq, each one's cell and which it is.
    this.piecesOut = new Map();
    this.undoStack = [];
    this.target = null;
    this.previewKey = '';
    this.holding = null;
    this.lastMoveSent = 0;
    this.lastState = '';
    this.stepAcc = 0;
    this.wasInWater = false;
    this.seenNight = false;
    this.seenRainbow = false;
    // Adventure Isle's camps and its stage's boss (shared/adventure.js), as
    // the island tells of them (null on any other island); whether you sit
    // dizzy there, out of HP, until a friend helps you up; the fireworks
    // when it is all free; and the quiz you are taking (shared/quiz.js).
    this.adventure = null;
    this.dizzy = false;
    this.fireworks = [];
    // Quizzes for a chest key (offerKeyQuiz): one for each camp you helped
    // free, and one for a golden key for each stage you helped win, waiting
    // in turn ({ gold, at, told, quiz }), until each is taken.
    this.keyOffers = [];
    // A trade of soul weapon parts with a friend on the isle (trades.js) that you
    // are in or are asked to, as the island last told it, or null (tradeNews).
    this.trade = null;
    // A stage won: everyone's results (islandWon), for the window (ui.js).
    this.stageResults = null;
    // The shared isle's next stage once this one is conquered (setNextStage).
    this.nextStage = null;
    // The episode whose ticket you have just been given (islandWon), until
    // the page has shown it to you (ui.js ticketDialog); 0 for none.
    this.ticketWon = 0;
    // An episode's ending film still to come, until then at the latest.
    this.endingBy = 0;
    this.quiz = null;
    // A dream of the Land of Nod (nod/nod-game.js), on a chapter of the isle's
    // sixth episode: it takes over moving, fighting and the camera (null on
    // anything with an island to it).
    this.nod = null;
    // A story of the Storybook (book/book-game.js), on a chapter of the isle's
    // seventh episode: as flat as a page.
    this.book = null;
    // A stage of Melody Isle, the isle's ninth episode: a concert, its notes
    // played in time (gig/gig-game.js).
    this.gig = null;
    // Your hands in the snow of a Real Snow Island (snow/play.js; null on any
    // other), and what you had of its kit out last.
    this.snowPlay = null;
    this.snowKit = null;
    // A tower defense island's road, pads, towers and waves
    // (shared/defense.js), as the island tells of them (null on any other).
    this.defense = null;
    // The flying friend that sat on your head, once one has.
    this.perchedOn = 0;
    // The animal you are riding (see shared/riding.js), and the one close
    // enough to get on.
    this.riding = null;
    this.rideTarget = 0;
    // The seat you sit on (its cell, see shared/seats.js), and the one close
    // enough to sit on.
    this.seat = null;
    this.seatTarget = null;
    // The hula hoop you are spinning (critters.js hoop), or the jump rope in
    // your hands (with rope, as shared/jump-rope.js has it): which one, when it
    // wobbles down and drops, how far round it is and how many turns it has
    // done. Also the hoop beside you, close enough to spin.
    this.hooping = null;
    this.hoopTarget = 0;
    // The games going at the island's arcade machines (shared/arcade.js),
    // by their machines' cells; the one close enough to play at, and the
    // one whose game you have open (see ui.js).
    this.arcade = new Map();
    this.arcadeTarget = null;
    this.arcadeAt = null;
    // The games of Go at the island's Go boards (shared/go.js), by their
    // boards' cell keys, the board you are by, and the one you play at.
    this.goGames = new Map();
    this.goTarget = null;
    this.goAt = null;
    // The game picked last at a board, to sit down to next: 'go' or 'gomoku'.
    this.goKind = 'go';
    // A round of hide and seek on the island (shared/hideseek.js), or null,
    // and when it was told of, to count its time down from.
    this.hideseek = null;
    this.hsAt = 0;
    // A race round a racing island's track (shared/race.js), or null.
    this.race = null;
    // The gashapon machine beside you, and the one whose window is open.
    this.gashaTarget = null;
    this.gashaAt = null;
    // The piano beside you, and the one whose keyboard is open.
    this.pianoTarget = null;
    this.pianoAt = null;
    // The TV beside you, the one being watched, and its channel (the last
    // one watched, for the next TV too).
    this.tvTarget = null;
    this.tvAt = null;
    this.tvChannel = 0;
    // Whether you are watching the Dance Party channel, dancing along until
    // you flip away or stop watching (see danceAlong).
    this.dancing = false;
    this.dancedAt = 0;
    // Rounds after the first not yet echoed back: they count no dance and no
    // pet trick, so watching is not a way to pile up stats and XP.
    this.danceRepeats = 0;
    // What the island's computers show, by cell (shared/screens.js), the
    // computer beside you to look at, and the one being looked at.
    this.screens = new Map();
    this.screenTarget = null;
    this.screenAt = null;
    // The computer beside you that shows nobody's work, to type at
    // (shared/typing.js), and the one whose window is open.
    this.computerTarget = null;
    this.computerAt = null;
    // The fish tank or bowl beside you, to feed (shared/fishtank.js).
    this.tankTarget = null;
    // The stock terminal beside you, to trade at (shared/stocks.js).
    this.stockTarget = null;
    this.dishTarget = null;
    // Bridges to other islands (shared/bridges.js): the island's gates and
    // where they lead ({ x, y, z, to } each), the gate beside you to cross,
    // the island you are coming over the bridge from (its code, set by
    // main.js before you arrive: you come out at the gate back to it), who
    // here went over a bridge and to where (by player), and where the
    // island's owner went, should they leave it that way.
    this.bridges = [];
    this.gateTarget = null;
    this.arriveVia = '';
    this.arriveFrom = null;
    this.crossers = new Map();
    this.hostCrossed = null;
    // The birthday cake, present or balloons beside you (shared/party.js), and
    // the song you can hear going: { key, x, y, z, stop, until, notes }.
    this.partyTarget = null;
    this.partySong = null;
    // Fishing (shared/fishing.js): your line out on the water, { spot, x, z,
    // phase, nibbles, strikeAt, catch, fight }, the water in front of you to
    // cast onto, every line out on the island (yours too), by player, and
    // whether the 🎣 button is held down, reeling in.
    this.fishing = null;
    this.reelHeld = false;
    this.fishTarget = null;
    // Toasting a marshmallow over a campfire (shared/mallow.js): the stick in
    // your hand, { fire: { x, y, z }, brown }, or null; the campfire beside
    // you to toast at, and everyone's stick out on the island, by player.
    this.mallow = null;
    this.fireTarget = null;
    // The firework put down beside you (blocks.js FIREWORK), to light with Q,
    // and when a firework's word to look up may come again (fireworkLit).
    this.fireworkTarget = null;
    this.lookUpAt = 0;
    // The view you had before looking up at your own firework, while you do.
    this.lookingUp = null;
    this.sticks = new Map();
    // On a Grow Island (shared/grow.js), the block of land you could buy
    // next, under you or just in front of you: { x, z, price }, or null.
    this.landTarget = null;
    this.lines = new Map();
    // The robot kit beside you, the one whose window is open, and the robots
    // and programs at the island's kits, by cell key (shared/robokit.js).
    this.kitTarget = null;
    this.kitAt = null;
    this.kits = new Map();
    // The robots let out of their kits, driving on the island, by their
    // kit's cell key, as the island tells (room.js packBots).
    this.bots = new Map();
    // The broadcast station beside you, and the one you opened (shared/station.js).
    this.stationTarget = null;
    this.stationAt = null;
    // The chalkboard beside you (shared/school.js), and when your last class
    // of each level ended, for the break before the next one.
    this.classTarget = null;
    // The drawing board beside you, the one whose picture is open, and the
    // pictures on the island's boards, by cell key (shared/drawing.js). So too
    // the picture frame beside you, and the one whose gallery is open.
    this.drawTarget = null;
    this.drawAt = null;
    this.frameTarget = null;
    this.frameAt = null;
    this.drawings = new Map();
    this.classEnded = {};
    // The stove beside you (shared/cooking.js), when you last cooked each
    // recipe, for the break before the next time, and the cooking class
    // going (shared/cooking.js makeLesson, and its coins and xp when done).
    this.stoveTarget = null;
    this.cookEnded = {};
    this.cooking = null;
    // The study going at a study desk (shared/study.js): { book, asks, at,
    // shown, missed, right, done, learnt, xp }.
    this.study = null;
    this.closed = false;
    this.onMessage = (e) => this.receive(e.detail);
    link.addEventListener('message', this.onMessage);
    // A new pet (or none) chosen while here: at your side at once. Your
    // monster figures too, when they change: the island keeps them on you.
    this.onProfile = () => {
      this.syncPet(this.pid);
      this.sendFigures();
    };
    profile.addEventListener('change', this.onProfile);
    // A figure won from a Monster Gashapon changes only the gear (a 'basket'
    // event, profile.js shopped): the island hears of it then too.
    this.onGear = () => this.sendFigures();
    profile.addEventListener('basket', this.onGear);
  }

  // ------------------------------------------------ talking to the island

  joinMessage() {
    const p = this.profile;
    return { t: 'join', protocol: PROTOCOL, name: p.name, look: p.shownLook, token: this.token, trade: true, ...(this.who ? { who: this.who } : {}), ...(this.friendWho ? { friendWho: this.friendWho } : {}), ...(this.typedPasscode ? { passcode: this.typedPasscode } : {}), ...(this.invitePass ? { pass: this.invitePass } : {}) };
  }

  // The monster figures you have in My collection (shared/gashapon.js), as
  // their keys, for the island to keep on you: owning one takes a heart more
  // off that kind of monster with every bop on Adventure Isle (room.js
  // figBonus). Said again whenever they change, as your look is.
  // Said only when the list changes, and again on each arrival (welcome).
  sendFigures() {
    if (!this.pid || this.watching) return;
    const keys = figuresOwned(this.profile.data.gear.toys);
    if (keys.join() === this.figuresSent) return;
    this.figuresSent = keys.join();
    this.send({ t: 'figures', keys });
  }

  // The world's own profile to earn and carry with here (the shared isle has
  // one apart from yours — see main.js, which swaps it in once the island has
  // said it is that one). Everything after — counts, basket, gear, the level
  // in your look — goes to whichever it is.
  useProfile(profile) {
    if (this.profile === profile) return;
    this.profile.removeEventListener('change', this.onProfile);
    this.profile.removeEventListener('basket', this.onGear);
    this.profile = profile;
    this.profile.addEventListener('change', this.onProfile);
    this.profile.addEventListener('basket', this.onGear);
    if (this.pid) this.syncPet(this.pid);
    // The isle's own figures, which welcome (still on your own profile, which
    // has none) could not have told the island.
    this.sendFigures();
  }

  // As the owner of an island with a passcode: a pass for a friend you
  // invite, so they come in without it (see Room.givePass). Resolves with
  // it, or '' when the island gave none in a few seconds.
  askPass() {
    return new Promise((done) => {
      const got = (e) => finish(e.detail);
      const finish = (pass) => {
        clearTimeout(timer);
        this.removeEventListener('pass', got);
        done(pass);
      };
      const timer = setTimeout(() => finish(''), 4000);
      this.addEventListener('pass', got);
      this.send({ t: 'pass' });
    });
  }

  send(msg) {
    // Watching unseen (shared/watch.js), the island hears nothing from here.
    if (this.watching) return;
    this.link.send(msg);
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  receive(msg) {
    if (this.closed) return;
    // (What comes is the automatic mode's to hear too, while it plays: auto/pilot.js.)
    this.heard?.(msg);
    switch (msg.t) {
      case 'welcome':
        this.welcome(msg);
        break;
      case 'joined':
        this.addPlayer(msg.player, true);
        break;
      case 'left':
        this.removePlayer(msg.pid, msg.kicked);
        break;
      case 'look': {
        const p = this.players.get(msg.pid);
        if (p) {
          p.look = msg.look;
          if (typeof msg.name === 'string' && msg.name) p.name = msg.name;
          p.avatar?.setLook(msg.look);
          // The saddle under them changes colour with their T-shirt.
          for (const c of this.critters.values()) {
            if (c.rider === msg.pid) c.model.setRider(shirtColor(msg.look.shirt));
            const seat = c.passengers.indexOf(msg.pid);
            if (seat >= 0) c.model.setPassenger(seat, shirtColor(msg.look.shirt));
          }
          if (msg.pid !== this.pid) {
            this.syncPet(msg.pid);
            // (Staying with the pet they have: santa-special.js.)
            this.santa.chosen(msg.pid);
          }
          this.emit('players');
        }
        break;
      }
      case 'host':
        this.host = msg.pid;
        this.emit('players');
        this.emit('settings');
        break;
      case 'm':
        this.remoteMove(msg.p, msg.s);
        break;
      case 'edit':
        this.remoteEdit(msg);
        break;
      case 'micro':
        this.microHeard(msg);
        break;
      case 'snow':
        this.snowPlay?.heard(msg);
        break;
      case 'land':
        this.landNews(msg);
        break;
      case 'spent':
        if (Number.isFinite(msg.n)) {
          this.spent = msg.n;
          this.emit('spent');
        }
        break;
      case 'ack':
        this.ack(msg);
        break;
      case 'say':
        this.said(msg);
        break;
      case 'emote':
        this.emoted(msg.pid, msg.e);
        break;
      case 'hoop':
        this.hoopNews(msg);
        break;
      case 'rod':
        this.rodNews(msg);
        break;
      case 'mallow':
        this.mallowNews(msg);
        break;
      case 'draw':
        this.drawHeard(msg);
        break;
      case 'dish':
        this.dishHeard(msg);
        break;
      case 'dishes':
        this.setDishes(msg.d ?? []);
        break;
      case 'bridge':
        this.bridgeHeard(msg);
        break;
      case 'crossed':
        this.crossedHeard(msg);
        break;
      case 'kit':
        this.kitHeard(msg);
        break;
      case 'bots':
        this.setBots(msg.b);
        break;
      case 'botbeep':
        this.botBeep(msg);
        break;
      case 'piano':
        this.pianoHeard(msg);
        break;
      // A friend's King Punch charging, or let go (chargeBop).
      case 'charge':
        if (msg.pid !== this.pid) this.players.get(msg.pid)?.avatar?.charging(msg.on === true);
        break;
      // Fish food sprinkled on a tank or a bowl (fishtank.js) by whoever stood
      // there: its flakes and darting fish, for everyone to see.
      case 'fish':
        this.pinchTank({ x: msg.at[0], y: msg.at[1], z: msg.at[2] });
        break;
      case 'party':
        this.partyNews(msg);
        break;
      case 'sweet':
        this.sweetNews(msg);
        break;
      // Special pieces of yours taken away from where they were, by you or
      // anything else (special.js).
      case 'pieces':
        this.profile.givePieces(msg.back, this.fleeting);
        this.previewKey = '';
        break;
      case 'swing': {
        const avatar = this.players.get(msg.pid)?.avatar;
        const lands = avatar?.swing() ?? 0;
        const king = msg.king === true;
        this.slashSoon(avatar, lands, king);
        const world = this.world;
        if (king) {
          setTimeout(() => {
            if (this.world === world) this.shockwaveFrom(avatar);
          }, lands * 1000);
        }
        // A friend's soul weapon shows as it lands, and their Rainbow Ray fires,
        // the way they face.
        if (soulWeapon(avatar?.weaponKind)) {
          setTimeout(() => {
            if (this.world === world) this.soulSwingFrom(avatar, false, this.nod || this.book ? 0.5 : 1);
          }, lands * 1000);
        }
        if (avatar?.weaponKind === 'rainbowray') {
          setTimeout(() => {
            if (this.world === world) this.rayFrom(avatar);
          }, lands * 1000);
        }
        break;
      }
      case 'c':
        this.critterStates(msg.c);
        break;
      case 'cadd':
        this.critterAdded(msg);
        break;
      case 'cdel':
        this.critterRemoved(msg);
        break;
      case 'cfx':
        this.critterFx(msg);
        break;
      case 'ride':
        this.rideNews(msg);
        break;
      case 'chearts':
        this.rideHeartsNews(msg);
        break;
      case 'dragon':
        this.dragonNews(msg);
        break;
      case 'dhit':
        this.dragonHit(msg);
        break;
      case 'tamed':
        this.dragonTamed(msg);
        break;
      case 'pfx':
        // Your own taps showed at once (see touchPet).
        if (msg.by !== this.pid) this.petFx(msg);
        break;
      case 'mon':
        this.monsterStates(msg.m);
        break;
      case 'bump':
        if (this.nod && msg.nod !== undefined) this.nod.fight.bumped(msg);
        else if (this.book && msg.pid === this.pid) this.book.bumped(msg);
        else if (this.gig && msg.gig) this.gig.bumped(msg);
        else this.bumped(msg);
        break;
      // A story of the Storybook, on the isle's seventh episode (book/): what
      // happens in it, its clock, and a page of it done.
      case 'bx':
        this.book?.news(msg);
        break;
      case 'bt':
        this.book?.tick(msg.c);
        break;
      case 'bookmark':
        this.bookmarkLit(msg);
        break;
      // A stage of Melody Isle, on the isle's ninth episode (gig/): what
      // happens on it, its clock and how everyone is doing, and a song got
      // right.
      case 'gx':
        this.gig?.news(msg);
        break;
      case 'gt':
        this.gig?.ticked(msg);
        break;
      // (A song of Melody Isle got right: not 'song', an island's own MP3.)
      case 'sung':
        this.songDone(msg);
        break;
      // The Land of Nod, on the isle's sixth episode (nod/): where its frights
      // are, a blow of one of them being wound up, what else there is to see of
      // them, and a nightmare over.
      case 'nf':
        this.nod?.fight.rows(msg.f);
        break;
      case 'na':
        this.nod?.fight.told(msg);
        break;
      case 'nx':
        this.nod?.fight.news(msg);
        break;
      case 'nightmare':
        this.nightmareOver(msg);
        break;
      case 'hp':
        this.setHp(msg);
        break;
      case 'pop':
        this.popped(msg);
        break;
      // What popped monsters dropped, picked up (or flown off by itself).
      case 'took':
        this.loot.took(msg);
        break;
      case 'santa':
        this.santa.news(msg);
        break;
      case 'adv':
        this.adventureNews(msg);
        break;
      case 'gasha':
        this.gashaNews(msg);
        break;
      case 'chest':
        this.chestNews(msg);
        break;
      case 'mimic':
        this.mimicNews(msg);
        break;
      // What someone here has come by of soul weapons (souls.js).
      case 'soul':
        this.soulNews(msg);
        break;
      // A trade of their parts with a friend (trades.js).
      case 'trade':
        this.tradeNews(msg);
        break;
      // A weapon's soul beaten, in a duel with it (shared/nod/duel.js).
      case 'duel':
        if (this.adventure?.duel && msg.won === true) {
          this.adventure.won = true;
          this.sound.setDuel(null);
          this.emit('duel', { won: true, w: this.adventure.duel });
        }
        break;
      case 'freed':
        this.campFreed(msg);
        break;
      // Jinx the Magpie's challenges, on the isle's fourth episode
      // (isle-quests-view.js): what everyone sees of one, and one beaten.
      case 'qfx':
        questFx(this, msg);
        break;
      case 'quest':
        this.questDone(msg);
        break;
      // Toon Isle's battles, on the isle's fifth episode (isle-battles-view.js):
      // the clouds rolling back, what everyone sees of a battle, and one won.
      case 'fog':
        fogNews(this, msg);
        break;
      case 'bfx':
        battleFx(this, msg);
        break;
      case 'battle':
        this.battleDone(msg);
        break;
      case 'shield':
        this.shieldDown();
        break;
      case 'kinghit':
        this.kingHit(msg);
        break;
      case 'ambush':
        this.ambushed(msg);
        break;
      case 'mhit':
        this.monsterHit(msg);
        break;
      // Your swing numbered msg.n will land as a critical hit (room.js swung).
      case 'luck':
        if (Number.isInteger(msg.n) && msg.n > this.swings) this.critSwing = msg.n;
        break;
      case 'stomp':
        this.stomped(msg);
        break;
      case 'mfire':
        this.monsterFire(msg);
        break;
      case 'won':
        this.islandWon(msg);
        break;
      // A boss starting its first words on a friend's page (boss-voice.js).
      case 'bossays':
        bossHeard(this, msg);
        break;
      case 'next':
        this.setNextStage(msg);
        break;
      // A portal there opened by a friend (or by you).
      case 'portal':
        this.portal.news(msg.at);
        break;
      // A new game of the isle started, kept apart from this one (server/
      // adventure.js newRun): where it is, to go there (main.js), or why not.
      case 'isle-run':
        this.emit('isle-run', { code: typeof msg.code === 'string' && isValidCode(msg.code) ? msg.code : '', error: typeof msg.error === 'string' ? msg.error.slice(0, 200) : '' });
        break;
      case 'helped':
        this.helped(msg);
        break;
      case 'healed':
        this.healed(msg);
        break;
      case 'def':
        this.defenseNews(msg);
        break;
      case 'zap':
        this.zapped(msg);
        break;
      case 'leak':
        this.leaked(msg);
        break;
      case 'dwave':
        this.waveNews(msg);
        break;
      case 'tower':
        this.towerBuilt(msg);
        break;
      case 'arc':
        this.setArcade(msg.s);
        break;
      case 'arcfx':
        this.arcadeFx(msg);
        break;
      case 'go':
        this.setGo(msg.s);
        break;
      case 'screens':
        this.setScreens(msg.s);
        break;
      case 'gofx':
        this.goFx(msg);
        break;
      case 'hs':
        this.setHideSeek(msg.s);
        break;
      case 'hsfx':
        this.hideSeekFx(msg);
        break;
      case 'rc':
        this.setRace(msg.s);
        break;
      case 'rcfx':
        this.raceFx(msg);
        break;
      case 'escfx':
        this.escapeFx(msg);
        break;
      case 'home':
        this.cameHome(msg);
        break;
      case 'mheal':
        this.monsterHealed(msg);
        break;
      case 'env':
        this.setEnv(msg);
        break;
      case 'strike':
        this.lightning(msg);
        break;
      case 'fire':
        this.renderer.fires.set(this.world, msg.on, msg.off);
        if (msg.by === this.pid && msg.off.length) this.emit('toast', { icon: '🚿', text: 'Fire out! Well done.' });
        break;
      case 'fx':
        if (msg.kind === 'star') this.fallingStar(msg);
        else if (msg.kind === 'blast') this.blast(msg);
        else if (msg.kind === 'fuse') this.fuse(msg);
        else if (msg.kind === 'fw-light') this.fireworkLit(msg);
        else if (msg.kind === 'firework') this.fireworkUp(msg);
        else if (msg.kind === 'lob' && msg.pid !== this.pid) this.lobBomb(msg.x, msg.y, msg.z, msg.tx, msg.tz);
        else if (msg.kind === 'bolt') this.boltNews(msg);
        else if (msg.kind === 'fling' && msg.pid !== this.pid) this.friendShot(msg);
        else if (msg.kind === 'meteor' && msg.pid !== this.pid) this.callMeteor(msg.tx, msg.y - 1, msg.tz, Math.atan2(msg.tx - msg.x, msg.tz - msg.z));
        break;
      case 'vfx':
        this.volcanoNews(msg);
        break;
      case 'mfx':
        // Mr. Mole popping up: his burst of dirt (see room.js).
        if (msg.kind === 'dirt') {
          this.renderer.effects.dirt(msg.x, msg.y, msg.z);
          this.sound.play('mole');
        }
        // A Puffshroom puffing its cloud of spores (a boss's reaching
        // further, and Bogmaw's swamp gas).
        // (Rumble Rex's roar is a ring rushing out, and no cloud.)
        if (msg.kind === 'spores' && msg.what === 'roar') {
          this.stomped(msg);
          this.sound.play('roar');
        } else if (msg.kind === 'spores' && [msg.x, msg.y, msg.z].every(Number.isFinite) && this.near(msg.x, msg.y, msg.z, 40)) {
          this.renderer.effects.spores(msg.x, msg.y, msg.z, Number.isFinite(msg.r) ? msg.r : SPORES.reach, ['gas', 'mist', 'gust', 'pollen', 'ink', 'drizzle'].includes(msg.what) ? msg.what : 'spores');
          this.sound.play('blow');
        }
        // A boss's moves (shared/bosses.js): what shows before they come.
        if (msg.kind === 'hurl' || msg.kind === 'leap' || msg.kind === 'rear' || msg.kind === 'bonk') this.bossFx(msg);
        // A beast's (shared/beasts.js).
        if (msg.kind === 'howl' || msg.kind === 'blink' || msg.kind === 'rise') this.beastFx(msg);
        break;
      case 'settings':
        this.settings = msg.settings;
        this.emit('settings');
        break;
      case 'notice':
        this.emit('notice', { text: msg.text, level: msg.level ?? 'warn' });
        if (msg.level !== 'info') this.sound.play('no');
        break;
      case 'song':
        this.songNews(msg);
        break;
      case 'passcode':
        this.passcode = typeof msg.passcode === 'string' ? msg.passcode : '';
        this.emit('settings');
        break;
      case 'pass':
        if (typeof msg.pass === 'string') this.emit('pass', msg.pass);
        break;
      case 'error':
        this.emit('fatal', { code: msg.code, text: msg.text, wrong: msg.wrong === true, wait: msg.wait === true });
        break;
      default:
        break;
    }
  }

  welcome(msg) {
    const again = Boolean(this.world) && this.code === msg.code;
    this.pid = msg.you;
    this.host = msg.host;
    // An island everybody owns, so nobody is its owner (the public adventure
    // island): its card says which of its stages you are on.
    this.shared = msg.shared === true;
    this.code = msg.code;
    // An island its server keeps for a while only: what you put down on it of
    // your special pieces is noted under its code (profile.js lend).
    this.fleeting = msg.fleeting === true ? msg.code : '';
    this.token = msg.token;
    this.settings = msg.settings;
    this.passcode = typeof msg.passcode === 'string' ? msg.passcode : '';
    this.chat = msg.chat ?? [];
    // Your swings are numbered from 1 again from here, for the island to know
    // which a bop is of; and the island says which will be a critical hit
    // (room.js swung), the first one now.
    this.swings = 0;
    this.critSwing = msg.luck === 1 ? 1 : 0;
    const keep = again && this.me ? { x: this.me.body.x, y: this.me.body.y, z: this.me.body.z } : null;
    // A Grow Island that grew west or north moved everything east or south
    // under you (room.js resizeWorld): you move with it.
    if (keep && Array.isArray(msg.shift) && msg.shift.every(Number.isFinite)) {
      keep.x += msg.shift[0];
      keep.z += msg.shift[1];
    }
    // Walked over a sea bridge onto this island (main.js crossSea): the
    // very world seen across the sea is this one now, changed only where it
    // changed since.
    const over = !again && this.over?.code === msg.code ? this.over : null;
    this.over = null;
    const world = World.decode(msg.meta, msg.blocks);
    unpackMicro(world, msg.micro);
    const seen = over?.world;
    let changed = null;
    if (seen && seen.W === world.W && seen.H === world.H && seen.D === world.D && seen.sea === world.sea) {
      changed = diffCells(seen, world);
      seen.blocks.set(world.blocks);
      seen.micro = world.micro;
      Object.assign(seen, { name: world.name, theme: world.theme, spawn: world.spawn, seed: world.seed });
      this.world = seen;
    } else this.world = world;
    // The snow of a Real Snow Island, and all there is made of it.
    if (isSnowland(this.world)) Snow.copy(this.world, msg.snow);
    // Where its bridge gates lead (and so where you come out, over one),
    // and its sea bridges out past its edge (sea-bridges.js).
    this.bridges = unpackBridges(msg.bridges, { world: this.world, here: msg.code });
    setLanes(this.world, lanesOf(this.world, this.bridges));
    this.seaArmed = false;
    this.fenceArmed = false;
    this.crossers.clear();
    this.hostCrossed = null;
    // Walked over, the island drawn across the sea is the island now, as
    // drawn (renderer.js crossOver); otherwise it is drawn.
    const crossed = Boolean(over && this.world === seen && this.renderer.crossOver(this.world, over.place));
    if (crossed) {
      if (changed.length) this.renderer.terrain.cellsChanged(changed);
    } else {
      this.renderer.setWorld(this.world);
      this.renderer.terrain.buildAll();
    }
    // A racing island's track, to time laps round (race.js).
    this.raceTrack = raceTrack(this.world);
    // A Dragon Race Island's course, its gates in the air (skyrace.js).
    this.skyCourse = skyCourse(this.world);
    this.renderer.setCourse(this.skyCourse);
    this.lap = null;
    // An escape island's escape house, its puzzles to use (escape.js).
    this.escapeHouse = escapeHouse(this.world);
    this.escapeRoom = 0;
    this.riding = null;
    this.aboard = null;
    this.pending.clear();
    // Special pieces put down as the island was lost sight of: it may never
    // have heard of them.
    if (again && !msg.shift) for (const put of this.piecesOut.values()) this.piecesBack(put, (cell, key) => pieceOf(this.world.get(...cell.split(',').map(Number))) !== key);
    this.piecesOut.clear();
    this.undoStack = [];
    for (const pid of [...this.players.keys()]) this.removePlayer(pid, false, true);
    for (const id of [...this.critters.keys()]) this.dropCritter(id);
    const spawn = this.world.spawn;
    // Over a bridge, on the sea bridge back to the island you came from, out
    // near its middle and facing this island (sea-bridges.js), or
    // at the gate back to it (shared/bridges.js), facing away from it onto
    // this island, if there is one.
    const lane = !keep && !this.watching ? laneTo(this.world.lanes, this.arriveVia) : null;
    const back = lane ?? (!keep && !this.watching ? gateTo(this.bridges.filter((b) => isGate(this.world.get(b.x, b.y, b.z))), this.arriveVia) : null);
    const mid = lane ? laneSpot(lane, this.world, SPAN - 2) : null;
    const arrive = lane ? { x: mid.x, y: lane.y, z: mid.z, yaw: mid.yaw } : back ? gateArrival(this.world, back.x, back.y, back.z) : null;
    this.arrivedAt = arrive ? { x: back.x, y: back.y, z: back.z } : null;
    // A gate back known only by its island's code (typed in): come over from
    // that island, you know its name, for everyone here — and over a sea
    // bridge, how it looks now, to see it across the sea by.
    const from = this.arriveFrom;
    if (back && this.mayBuild && from?.code === back.to.code) {
      const named = back.to.name === `Island ${back.to.code}` && from.name && from.name !== back.to.name;
      const look = lane && from.look && from.look !== lane.look ? cleanIslandLook(from.look) : '';
      if (named || look) this.send({ t: 'bridge', at: [back.x, back.y, back.z], to: named ? { code: from.code, name: from.name, theme: from.theme } : back.to, ...(look ? { look } : {}), quiet: true });
    }
    let body = arrive ? makeBody(arrive.x, arrive.y, arrive.z) : makeBody(keep?.x ?? spawn.x, keep?.y ?? spawn.y, keep?.z ?? spawn.z);
    // Walked over: just where you were, as you were, going on the way you
    // went, in this island's cells.
    const carry = over?.carry;
    if (carry) {
      const at = over.place.fromHome(carry.x, carry.y, carry.z);
      const [vx, vz] = turnBy(carry.vx, carry.vz, -over.place.k);
      body = { ...makeBody(at.x, at.y, at.z), vx, vy: carry.vy, vz, onGround: carry.onGround, flying: carry.flying };
    }
    unstick(this.world, body);
    // (Yours, and only yours, walks out along sea bridges past the island's
    // edge: shared/sea-bridges.js holdOn.)
    body.seaBridges = true;
    this.me = { body, yaw: carry ? over.place.yawFromHome(carry.yaw) : Math.PI, anim: carry?.anim ?? ANIM.idle, speed: carry?.speed ?? 0 };
    // Snow to work with, the first thing in your hands where there is any.
    this.snowPlay?.clear();
    this.snowPlay = this.world.snow && !this.watching ? new SnowPlay(this) : null;
    if (this.snowPlay ? !again : this.tool === 'snow') this.setTool(this.snowPlay ? 'snow' : 'build');
    // (And seen from nearer by, as work done by hand is.)
    if (this.snowPlay && !again) this.renderer.view.dist = Math.min(this.renderer.view.dist, 5.5);
    // Watching unseen: up in the air at once, to look about from, with a
    // camera nothing gets in the way of (ghostMove).
    this.renderer.free = this.watching;
    if (this.watching) {
      if (!keep) body.y += 8;
      body.flying = true;
    }
    for (const p of msg.players) this.addPlayer(p, false);
    const names = new Map(msg.critters.map((c) => [c.id, c]));
    for (const row of msg.pack) {
      const c = unpackCritter(row);
      if (c) this.addCritter({ ...c, name: names.get(c.id)?.name ?? '', rider: names.get(c.id)?.rider ?? 0, passengers: names.get(c.id)?.passengers }).fight = c.fight;
    }
    for (const id of [...this.monsters.keys()]) this.dropMonster(id);
    this.monsterStates(msg.monsters ?? []);
    this.setHp(msg);
    this.dizzy = false;
    this.setAdventure(msg.adventure ?? null);
    this.setNextStage(msg.next ?? null);
    this.setDefense(msg.defense ?? null);
    this.setArcade(msg.arcade ?? []);
    this.setGo(msg.go ?? []);
    this.setScreens(msg.screens ?? []);
    this.setHideSeek(msg.hideseek ?? null);
    this.setRace(msg.race ?? null);
    this.setDrawings(msg.drawings ?? []);
    this.setDishes(msg.dishes ?? []);
    this.renderer.terrain.setBridges(this.bridges);
    this.seaBridgesChanged();
    this.emit('bridges');
    // What has been spent on a Grow Island all told (room.js spend).
    this.spent = Number.isFinite(msg.spent) ? msg.spent : 0;
    this.setKits(msg.kits ?? []);
    this.setBots(msg.bots ?? []);
    // What popped monsters dropped, lying about as you come (room.js loot),
    // once it is known which way is up here.
    this.loot.reset(msg.loot ?? []);
    this.portal.reset(msg.portals);
    this.santa.reset(msg.santa ?? null, again);
    this.setEnv(msg.env);
    this.renderer.fires.reset(this.world, msg.fires ?? []);
    // An eruption already going as you came in (room.js volcano): the
    // fountain plays on for whatever is left of it, and that is all you see.
    this.eruption = null;
    this.volcanoSplashes.clear();
    if (msg.volcano && Array.isArray(msg.volcano.at) && msg.volcano.phase === 'burst') {
      this.eruption = { at: msg.volcano.at, blowing: true, spoutAt: 0, rumbleAt: 0, shakeAt: 0 };
    }
    // The song goes on playing over a reconnect; its pieces come after this.
    if (msg.song?.id !== this.song?.id) this.setSong(msg.song ? { id: msg.song.id, name: songName(msg.song.name), ready: false } : null);
    // An island with a view to show turns you to it as you arrive; over a
    // bridge, you look on from its gate. Walked over a sea bridge, the
    // camera looks on as it did (crossOver turned it, or here).
    const view = !again && !carry && Number.isFinite(arrive?.yaw ?? spawn.yaw);
    const yaw = arrive?.yaw ?? spawn.yaw;
    if (carry) {
      if (!crossed) this.renderer.view.yaw = over.place.yawFromHome(this.renderer.view.yaw);
    } else this.renderer.view.yaw = view ? yaw : Math.PI * 0.9;
    if (view) {
      // (Down over the landing deck of a Dragon Race Island, not up at a gate.)
      this.renderer.view.pitch = this.skyCourse ? 0.3 : ARRIVE_PITCH;
      this.me.yaw = yaw + Math.PI;
    }
    // The island hears which monster figures you have, for the bop bonus of
    // owning the one you are bopping (room.js figures).
    this.figuresSent = null;
    this.sendFigures();
    this.emit('welcome', { again });
    this.emit('players');
    this.emit('settings');
  }

  // ------------------------------------------------ the island's song

  // What is playing: null (the island music), or { id, name, ready } with
  // ready false while its pieces are still coming. blob: the song itself.
  setSong(song, blob = null) {
    this.song = song;
    this.songPieces = new SongPieces();
    this.sound.setSong(blob);
    this.emit('song');
  }

  songNews(msg) {
    if (msg.off === true) {
      if (this.song) this.setSong(null);
      return;
    }
    const piece = cleanPiece(msg);
    if (!piece || (this.song?.ready && this.song.id === piece.id)) return;
    if (this.song?.id !== piece.id) this.setSong({ id: piece.id, name: piece.name, ready: false });
    const whole = this.songPieces.add(piece);
    if (whole == null) return;
    const id = piece.id;
    fetch(`data:audio/mpeg;base64,${whole}`)
      .then((r) => r.blob())
      .then((blob) => {
        if (!this.closed && this.song?.id === id) this.setSong({ ...this.song, ready: true }, blob);
      })
      .catch(() => {});
  }

  // The owner plays an MP3 (a File, or a Blob with its name) for everyone.
  // Resolves to '' once it is on its way, or what is wrong with it.
  async playSong(file, name = file.name) {
    if (this.pid !== this.host) return 'Only the island owner can pick the song.';
    if (!(file.type === 'audio/mpeg' || /\.mp3$/i.test(name ?? ''))) return 'That is not an MP3 song.';
    if (file.size > SONG_MAX_BYTES) return `That song is too big. Pick one under ${SONG_MAX_BYTES / 1024 / 1024} MB.`;
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    const base64 = url.slice(url.indexOf(',') + 1);
    if (!base64 || this.closed) return 'That song could not be read.';
    const { id, n, pieces } = songPieces(base64);
    const song = { id, name: songName(name), ready: true };
    this.setSong(song, file.type === 'audio/mpeg' ? file : new Blob([file], { type: 'audio/mpeg' }));
    pieces.forEach((data, i) => this.send({ t: 'host', cmd: 'song', id, name: song.name, i, n, data }));
    return '';
  }

  // Back to the island music, for everyone.
  stopSong() {
    if (!this.song) return;
    this.send({ t: 'host', cmd: 'song', off: true });
    this.setSong(null);
  }

  // ------------------------------------------------ players

  addPlayer(p, announce) {
    if (p.id === this.pid) {
      this.players.set(p.id, { id: p.id, name: p.name, look: p.look, me: true });
      const a = this.renderer.addAvatar(p.id, p.look, p.name);
      this.players.get(p.id).avatar = a;
      this.syncPet(p.id, { quiet: true });
      this.emit('players');
      return;
    }
    const old = this.players.get(p.id);
    if (old?.avatar) this.renderer.removeAvatar(p.id);
    const player = { id: p.id, name: p.name, look: p.look, snaps: [], avatar: this.renderer.addAvatar(p.id, p.look, p.name), anim: 0, bubble: null, dizzy: p.dizzy === true, ai: p.ai === true };
    if (Array.isArray(p.hold)) this.snowPlay?.holds(player, p.hold);
    this.players.set(p.id, player);
    if (p.s) {
      this.remoteMove(p.id, p.s, true);
      player.avatar.root.position.set(p.s[0], p.s[1], p.s[2]);
      player.avatar.root.rotation.y = p.s[3];
    }
    this.syncPet(p.id, { quiet: !announce });
    this.emit('players');
    if (announce) {
      this.sound.play('join');
      this.emit('toast', { icon: '👋', text: `${p.name} came to play!` });
      if (this.pid === this.host) this.profile.count('guests');
    }
  }

  removePlayer(pid, kicked = false, quiet = false) {
    const p = this.players.get(pid);
    if (!p) return;
    this.renderer.removeAvatar(pid);
    this.dropPet(pid);
    this.lines.get(pid)?.dispose();
    this.lines.delete(pid);
    this.sticks.delete(pid);
    this.players.delete(pid);
    this.emit('players');
    if (!quiet && pid !== this.pid) {
      this.sound.play('leave');
      const over = this.crossers.get(pid);
      this.crossers.delete(pid);
      if (over && !kicked) this.emit('toast', { icon: '🌉', text: `${p.name} went over the bridge to ${over.name}!` });
      else this.emit('toast', { icon: '👋', text: kicked ? `${p.name} went home.` : `${p.name} went home. Bye bye!` });
    }
  }

  remoteMove(pid, s, jump = false) {
    const p = this.players.get(pid);
    if (!p || p.me || !Array.isArray(s)) return;
    const now = performance.now();
    p.snaps.push({ t: now, x: s[0], y: s[1], z: s[2], yaw: s[3], anim: s[4], flags: s[5] });
    if (p.snaps.length > 12) p.snaps.shift();
    if (jump) p.snaps = [p.snaps[p.snaps.length - 1]];
  }

  // The top of the ground under someone at (x, z), their feet no higher
  // than y: the highest solid block under their footprint (physics.js
  // BODY), up to three blocks down.
  groundTop(x, y, z) {
    const w = this.world;
    const r = BODY.radius;
    let top = -Infinity;
    for (const ox of [-r, 0, r]) {
      for (const oz of [-r, 0, r]) {
        for (let yy = Math.floor(y + 0.05) - 1; yy >= Math.floor(y) - 3; yy--) {
          if (!B.SOLID[w.get(Math.floor(x + ox), yy, Math.floor(z + oz))]) continue;
          top = Math.max(top, yy + 1);
          break;
        }
      }
    }
    return top;
  }

  // Where a friend should be drawn: a little in the past, between two updates.
  // (wide: how wide what they ride is, if they do.)
  interpolate(snaps, delay, wide = 0.3) {
    const t = performance.now() - delay;
    if (snaps.length === 0) return null;
    let a = snaps[0];
    if (t <= a.t) return a;
    for (let i = 1; i < snaps.length; i++) {
      const b = snaps[i];
      if (b.t >= t) {
        const k = (t - a.t) / Math.max(1, b.t - a.t);
        // Walking a step of the land as a slope (physics.js ramps), the feet
        // go up or down it at once, as on their own page, where the ground
        // under them does, drawn on the slope all the same
        // (render/real-ground.js lift); eased, they would float over it.
        const dy = b.y - a.y;
        const step = this.ramps && dy !== 0 && Math.abs(dy) < 2.01 && Math.abs(dy - Math.round(dy)) < 0.01 && ON_FOOT.has(a.anim) && ON_FOOT.has(b.anim);
        const x = a.x + (b.x - a.x) * k;
        const z = a.z + (b.z - a.z) * k;
        let y = a.y + dy * k;
        if (this.snowPlay) y = this.snowPlay.slides.between(a, b, k, x, z, wide);
        else if (step) {
          const top = this.groundTop(x, Math.max(a.y, b.y), z);
          y = Math.abs(top - a.y) <= Math.abs(top - b.y) ? a.y : b.y;
        }
        return { x, y, z, yaw: lerpAngle(a.yaw, b.yaw, k), anim: b.anim, state: b.state, flags: b.flags, was: a.flags, k };
      }
      a = b;
    }
    return a;
  }

  // ------------------------------------------------ animals

  addCritter(c) {
    const model = this.renderer.addCritter(c.id, c.type);
    const entry = { id: c.id, type: c.type, name: c.name, snaps: [{ t: performance.now(), x: c.x, y: c.y, z: c.z, yaw: c.yaw, state: c.state }], model, last: null, voiceAt: 0, rider: 0, passengers: new Array(seatsFor(c.type)).fill(0) };
    this.critters.set(c.id, entry);
    if (c.rider) this.rideNews({ id: c.id, pid: c.rider });
    if (Array.isArray(c.passengers)) c.passengers.forEach((pid, i) => pid && this.rideNews({ id: c.id, pid, seat: i + 1 }));
    return entry;
  }

  dropCritter(id) {
    this.renderer.removeCritter(id);
    this.critters.delete(id);
  }

  critterStates(rows) {
    const now = performance.now();
    const seen = new Set();
    for (const row of rows) {
      const c = unpackCritter(row);
      if (!c) continue;
      seen.add(c.id);
      let entry = this.critters.get(c.id);
      if (!entry) entry = this.addCritter({ ...c, name: '' });
      entry.fight = c.fight;
      // A ridden dragon's own hearts ride along in its fight (dragon.js packFight).
      if (c.fight?.rideHearts != null) {
        entry.rideHearts = c.fight.rideHearts;
        entry.rideMax = RIDE_HEARTS;
      }
      entry.snaps.push({ t: now, x: c.x, y: c.y, z: c.z, yaw: c.yaw, state: c.state });
      if (entry.snaps.length > 8) entry.snaps.shift();
    }
    for (const id of [...this.critters.keys()]) if (!seen.has(id)) this.dropCritter(id);
  }

  critterAdded(msg) {
    const c = msg.s ? unpackCritter(msg.s) : null;
    if (!c || this.critters.has(c.id)) return;
    const entry = this.addCritter({ ...c, name: msg.critter.name });
    entry.fight = c.fight;
    // A ridden dragon's own hearts ride along in its fight (dragon.js packFight).
    if (c.fight?.rideHearts != null) {
      entry.rideHearts = c.fight.rideHearts;
      entry.rideMax = RIDE_HEARTS;
    }
    this.renderer.effects.sparkles(c.x, c.y + 0.4, c.z, 14);
    if (msg.by === this.pid) {
      const info = CRITTER_INFO[entry.type];
      // A friend from the toy box costs coins on a Grow Island.
      if (isGrow(this.world)) this.profile.pay(friendPrice(entry.type), { force: true });
      this.sound.play(entry.type);
      this.emit('toast', { icon: info.icon, text: `${msg.critter.name} the ${info.name.toLowerCase()} ${info.hoop ? 'is here! Walk up to it and spin it.' : info.rope ? 'is here! Walk up to it and jump.' : info.vehicle ? 'is here! Walk up to it to drive it.' : 'moved in!'}` });
      // A hoop or a rope you put down, Undo takes away again (while nobody has it).
      if (heldToy(entry.type)) {
        this.undoStack.push({ kind: 'hoop', critter: entry.id, cells: [] });
        if (this.undoStack.length > UNDO_KEEP) this.undoStack.shift();
        this.emit('undo', this.undoStack.length);
      }
    }
  }

  critterRemoved(msg) {
    const entry = this.critters.get(msg.id);
    if (!entry) return;
    if (this.riding?.id === msg.id) this.dismount();
    if (this.aboard?.id === msg.id) this.hopOff();
    const p = entry.model.group.position;
    this.renderer.effects.sparkles(p.x, p.y + 0.4, p.z, 16);
    this.renderer.effects.hearts(p.x, p.y + 0.6, p.z, 2);
    if (msg.by === this.pid) this.sound.play('bye');
    this.dropCritter(msg.id);
  }

  critterFx(msg) {
    const entry = this.critters.get(msg.id);
    if (!entry) return;
    const p = entry.model.group.position;
    // A whale ridden blows water, and an elephant sprays it from its trunk.
    if (msg.fx === 'spout') {
      entry.spoutUntil = performance.now() + 2400;
      return;
    }
    if (msg.fx === 'spray') {
      entry.sprayUntil = performance.now() + 1500;
      entry.model.trick = 1.6;
      if (this.near(p.x, p.y, p.z, 30)) this.sound.play('trumpet');
      return;
    }
    // A giant clam tapped: its shells gape with a puff of bubbles, and the
    // one who tapped it finds a pearl in their basket if there was one.
    if (msg.fx === 'clam') {
      this.renderer.effects.sparkles(p.x, p.y + 0.3, p.z, 12, ['#cfeeff', '#ffffff', '#9fe8ff', '#e8f8ff']);
      if (this.near(p.x, p.y, p.z, 20)) this.sound.play('clam');
      if (msg.by === this.pid) {
        if (msg.pearl) {
          this.profile.addToBasket('pearl', 1);
          this.profile.count('pearls');
          this.sound.play('collect');
          this.emit('toast', { icon: '🦪', text: 'A pearl! It shines like the moon. ✨' });
        } else {
          this.sound.play('bubble');
        }
      }
      return;
    }
    // A vehicle honked, or tapped (it honks then too): its lights flash.
    if (CRITTER_INFO[entry.type].vehicle) {
      entry.model.trick = 0.7;
      if (this.near(p.x, p.y, p.z, 30)) this.sound.play('honk', { type: entry.type });
      return;
    }
    // A racing dragon at its café's fish, or in its bed at the hotel
    // (skyinn.js), brought there by someone or by itself (by: 0).
    if (msg.fx === 'fish' || msg.fx === 'bed') {
      const fish = msg.fx === 'fish';
      if (msg.by) this.renderer.effects.hearts(p.x, p.y + entry.model.height, p.z, 5);
      if (fish && this.near(p.x, p.y, p.z, 24)) this.sound.play('yum');
      if (msg.by !== this.pid) return;
      this.profile.count(fish ? 'dragonfish' : 'dragonnaps');
      this.sound.play('collect');
      this.emit('toast', fish ? { icon: '🐟', text: `${entry.name} is tucking into a tub of fish. Yum!` } : { icon: '🏨', text: `${entry.name} is off to bed. Sleep tight! 💤` });
      return;
    }
    this.renderer.effects.hearts(p.x, p.y + entry.model.height, p.z, msg.fx === 'yum' ? 5 : 3);
    if (this.near(p.x, p.y, p.z, 20)) {
      // An elephant petted has just trumpeted with its spray; its voice —
      // the same trumpet — is not played on top of it.
      if (!(entry.sprayUntil > performance.now())) this.sound.play(entry.type);
      if (msg.fx === 'yum') this.sound.play('yum');
    }
  }

  // ------------------------------------------------ pets

  // A player's pet as their look has it now: brought along (popping in
  // beside them unless quiet), changed, or gone. Yours is as your profile
  // has it, at once, even before the island hears of it.
  syncPet(pid, { quiet = false } = {}) {
    const p = this.players.get(pid);
    const look = pid === this.pid ? this.profile.look : p?.look;
    const want = p && look?.pet ? look.pet : null;
    const have = this.pets.get(pid);
    if (have && want && have.kind === want.kind && have.coat === want.coat) {
      have.name = want.name;
      have.model.setCollar(shirtColor(look.shirt));
      return;
    }
    const was = have ? { x: have.sim.x, y: have.sim.y, z: have.sim.z, yaw: have.sim.yaw, mode: have.sim.mode } : null;
    if (have) this.dropPet(pid);
    const owner = want && this.world ? this.petOwner(pid) : null;
    if (!owner) return;
    // The baby reindeer just out of Santa's present, going along with its new
    // owner: that very one, from where it is (santa-special.js).
    const out = want.kind === 'reindeer' ? this.santa.takeSpecial(pid) : null;
    const sim = out?.sim ?? makePet(want.kind, owner.x, owner.y, owner.z, { yaw: owner.yaw, seed: (pid * 2654435761) >>> 0 || 1 });
    // A new kind where the old one was; otherwise in beside its owner.
    if (out) {
      sim.last = { x: owner.x, y: owner.y, z: owner.z };
      if (was) this.renderer.effects.sparkles(was.x, was.y + 0.3, was.z, 14);
    } else if (was && !petKind(want.kind)?.flies === !petKind(have.kind)?.flies && was.mode !== 'ride') {
      Object.assign(sim.body, { x: was.x, y: was.y, z: was.z });
      Object.assign(sim, { x: was.x, y: was.y, z: was.z, yaw: was.yaw });
      sim.last = { x: owner.x, y: owner.y, z: owner.z };
    } else {
      placePet(this.world, sim, owner);
    }
    const model = this.renderer.addPet(pid, want, shirtColor(look.shirt));
    model.group.position.set(sim.x, sim.y, sim.z);
    model.group.rotation.y = sim.yaw;
    if (out) Object.assign(model.cur, out.model.cur);
    this.pets.set(pid, { pid, kind: want.kind, coat: want.coat, name: want.name, sim, model, voiceAt: performance.now() + 4000 + Math.random() * 8000, zzzAt: 0 });
    if (!quiet && !out) {
      this.renderer.effects.sparkles(sim.x, sim.y + 0.3, sim.z, 14);
      if (this.near(sim.x, sim.y, sim.z, 20)) this.sound.play(want.kind);
    }
  }

  dropPet(pid) {
    this.renderer.removePet(pid);
    this.pets.delete(pid);
  }

  // A pet's owner as this page sees them, for it to follow (see stepPet):
  // you as you are, or a friend where they are drawn. Null if not here.
  petOwner(pid) {
    const p = this.players.get(pid);
    if (!p || !this.me) return null;
    const look = p.me ? this.profile.look : p.look;
    const head = headTop(look?.hat, lookHair(look), lookTall(look));
    if (p.me) {
      const b = this.me.body;
      const speed = this.me.speed;
      return {
        x: b.x,
        y: b.y,
        z: b.z,
        yaw: this.me.yaw,
        speed,
        moving: speed > 0.5 || (!b.onGround && !b.inWater && !b.flying && !this.riding),
        flying: b.flying,
        swimming: b.inWater && !this.riding,
        riding: this.riding?.type ?? '',
        head,
        headTaken: this.headTaken(b.x, b.y + head, b.z),
        pose: Boolean(this.portrait),
      };
    }
    const a = p.avatar?.root;
    if (!a) return null;
    const s = p.snaps[p.snaps.length - 1];
    const anim = s?.anim ?? ANIM.idle;
    const last = p.petLast ?? { x: a.position.x, z: a.position.z, speed: 0 };
    const now = performance.now();
    const dt = Math.max(1e-3, (now - (last.at ?? now)) / 1000);
    const speed = last.at ? last.speed + (Math.hypot(a.position.x - last.x, a.position.z - last.z) / dt - last.speed) * Math.min(1, dt * 8) : 0;
    p.petLast = { x: a.position.x, z: a.position.z, speed, at: now };
    const mount = anim === ANIM.ride ? [...this.critters.values()].find((c) => c.rider === pid) : null;
    return {
      x: a.position.x,
      y: a.position.y,
      z: a.position.z,
      yaw: a.rotation.y,
      speed,
      moving: speed > 0.5 || anim === ANIM.air || anim === ANIM.walk || anim === ANIM.run,
      flying: anim === ANIM.fly,
      swimming: anim === ANIM.swim,
      riding: mount?.type ?? '',
      head,
      headTaken: this.headTaken(a.position.x, a.position.y + head, a.position.z),
      pose: false,
    };
  }

  // Everyone and everything standing about, as this page sees them, for
  // keeping out of each other (see physics.js keepApart): players (someone
  // riding counts as what they ride), the animals and vehicles on the
  // ground, monsters, and pets on their feet. Each has a key; skip: the one
  // asking. You are left out unless a pet is asking.
  standing(skip = `p${this.pid}`) {
    const out = [];
    const add = (key, at, radius, height) => {
      if (key !== skip) out.push({ x: at.x, y: at.y, z: at.z, radius, height, key });
    };
    for (const p of this.players.values()) {
      if (p.me) {
        if (!this.riding && !this.aboard) add(`p${p.id}`, this.me.body, BODY.radius, BODY.height);
        continue;
      }
      const s = p.snaps?.[p.snaps.length - 1];
      if (p.avatar && s?.anim !== ANIM.ride) add(`p${p.id}`, p.avatar.root.position, BODY.radius, BODY.height);
    }
    for (const c of this.critters.values()) {
      const box = critterBox(c.type);
      if (box && c.model) add(`c${c.id}`, c.model.group.position, box.radius, box.height);
    }
    for (const m of this.monsters.values()) {
      const size = bodyOf(m.kind);
      add(`m${m.id}`, m.model.group.position, size.radius, size.height);
    }
    for (const pet of this.pets.values()) {
      const sim = pet.sim;
      if (!sim.info.flies && sim.mode !== 'ride') add(`pet${pet.pid}`, sim.body, sim.body.radius, sim.body.height);
    }
    return out;
  }

  // Whether a flying friend (an animal) sits on a head at the top (x, y, z).
  headTaken(x, y, z) {
    for (const c of this.critters.values()) {
      if (!CRITTER_INFO[c.type]?.flies) continue;
      const m = c.model.group.position;
      if (Math.hypot(m.x - x, m.z - z) < 0.3 && Math.abs(m.y - y) < 0.35) return true;
    }
    return false;
  }

  // Every pet, after its owner, as this page sees them; riding along with
  // them on whatever they ride.
  updatePets(dt) {
    const night = isNight(this.env.time);
    const cam = this.renderer.camera.position;
    const now = performance.now();
    const fx = this.renderer.effects;
    // The dishes with food on them, for the pets to find their dinner (pets.js).
    const dishes = this.dishList();
    for (const pet of this.pets.values()) {
      const owner = this.petOwner(pet.pid);
      if (!owner) continue;
      const sim = pet.sim;
      // Dinner from a dish: only its owner's page picks the dish and tells
      // the island, so every page sees one dinner, one piece off the plate
      // (petDinner).
      const mine = pet.pid === this.pid;
      const ev = stepPet(this.world, sim, owner, dt, { night, dishes, picks: mine });
      if (mine) this.petDinner(ev);
      if (ev.munch) this.petMunch(pet);
      // Curled up in its bed it stays put: nothing shoves it out.
      const abed = sim.mode === 'bed' && sim.state === 'sleep';
      if (!abed && !sim.info.flies && sim.mode !== 'ride' && keepApart(this.world, sim.body, this.standing(`pet${pet.pid}`), `pet${pet.pid}`)) [sim.x, sim.z] = [sim.body.x, sim.body.z];
      const m = pet.model;
      const seat = sim.mode === 'ride' ? this.petMount(pet.pid) : null;
      if (ev.boarded) pet.hop = { t: 0, x: m.group.position.x, y: m.group.position.y, z: m.group.position.z };
      let at = seat ?? { x: sim.x, y: sim.y, z: sim.z, yaw: sim.yaw };
      if (pet.hop && seat) {
        // A little hop up from where it stood.
        const h = pet.hop;
        h.t += dt;
        const k = Math.min(1, h.t / 0.35);
        at = { ...at, x: h.x + (at.x - h.x) * k, y: h.y + (at.y - h.y) * k + Math.sin(Math.PI * k) * 0.6, z: h.z + (at.z - h.z) * k };
        if (k >= 1) pet.hop = null;
      }
      m.group.position.set(at.x, at.y, at.z);
      m.group.rotation.y = at.yaw;
      // Far off, too small to see; and looking through your own eyes, a
      // parrot on your head would sit on them. A friend hiding from you at
      // hide and seek hides with their pet: it would give them away.
      m.group.visible = Math.hypot(at.x - cam.x, at.y - cam.y, at.z - cam.z) < m.seen && !(pet.pid === this.pid && sim.mode === 'perch' && this.renderer.camDist <= 1.3) && !this.hiddenFromMe(pet.pid);
      if (m.group.visible) {
        m.dark = 1 - (this.renderer.env?.daylight ?? 1);
        m.update(dt, petPose(sim));
        this.renderer.placeShadow(m.shadow, at.x, at.y, at.z, 1);
        if (seat) m.shadow.visible = false;
      } else {
        m.shadow.visible = false;
      }
      if (ev.popped && ev.popped !== 'pose') {
        fx.sparkles(sim.x, sim.y + 0.3, sim.z, 10);
        if (this.near(sim.x, sim.y, sim.z, 16)) this.sound.play('pop');
      }
      if (ev.splashed && this.near(sim.x, sim.y, sim.z, 20)) fx.splash(sim.x, sim.y + 0.3, sim.z);
      const pose = petPose(sim);
      // A reindeer flies on a wisp of sparkles.
      if (pet.kind === 'reindeer' && pose === 'fly' && m.group.visible && this.near(at.x, at.y, at.z, 30) && Math.random() < dt * 14) {
        fx.add('sparkle', at.x - Math.sin(at.yaw) * 0.15, at.y + 0.1 + Math.random() * 0.2, at.z - Math.cos(at.yaw) * 0.15, { vx: (Math.random() - 0.5) * 0.3, vy: -0.2 - Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.3, size: 0.1 + Math.random() * 0.1, life: 0.7 + Math.random() * 0.5, spin: 3, color: Math.random() < 0.6 ? '#ffe680' : '#ffffff' });
      }
      if (pose === 'sleep' && now > pet.zzzAt && this.near(at.x, at.y, at.z, 30)) {
        pet.zzzAt = now + 1600 + Math.random() * 800;
        fx.zzz(at.x, at.y + m.height, at.z);
      }
      // Now and then it says something, awake and near you.
      if (pose !== 'sleep' && now > pet.voiceAt && this.near(at.x, at.y, at.z, 10)) {
        pet.voiceAt = now + 20000 + Math.random() * 25000;
        this.sound.play(pet.kind);
      }
      // The parrot's echo come due: the words again, over it, with a squawk.
      if (ev.echoed) {
        pet.bubble = { text: ev.echoed, left: BUBBLE_SECS + Math.min(6, [...ev.echoed].length / 20) };
        if (this.near(at.x, at.y, at.z, 24)) this.sound.play(pet.kind);
      }
      if (pet.bubble && (pet.bubble.left -= dt) <= 0) pet.bubble = null;
    }
  }

  // Where a pet riding along with its owner sits (on the animal or in the
  // vehicle they ride), or null when it is nowhere to be seen.
  petMount(pid) {
    const entry = pid === this.pid && this.riding ? this.critters.get(this.riding.id) : [...this.critters.values()].find((c) => c.rider === pid || (c.lastRider === pid && performance.now() - c.leftAt < 600));
    return entry ? this.renderer.petSeat(entry.model) : null;
  }

  // Petting a pet (anyone's), or giving it a fruit or a vegetable you are
  // holding: it shows here at once, and everyone else sees it too.
  touchPet(pid) {
    const pet = this.pets.get(pid);
    if (!pet) return;
    const fruit = this.basketPick && B.isFood(this.basketPick) ? this.basketPick : null;
    if (fruit && (this.profile.basket[fruit] ?? 0) > 0) {
      this.send({ t: 'pet', op: 'feed', pid, fruit });
      this.spendBasket();
      this.profile.count('fed');
      this.petFx({ pid, by: this.pid, fx: 'yum', fruit });
    } else {
      this.send({ t: 'pet', op: 'pet', pid });
      this.petFx({ pid, by: this.pid, fx: 'pet' });
    }
    this.profile.count('petted');
    if (pid !== this.pid) this.profile.count('petpals');
  }

  // Someone petted a pet (fx: pet) or gave it a fruit (yum): it is happy, or
  // munches it. Or its owner's page sent it off to its dinner (fx: dinner,
  // pets.js sendToDish), to munch when the island says it ate (petAte).
  petFx(msg) {
    const pet = this.pets.get(msg.pid);
    if (!pet) return;
    const sim = pet.sim;
    if (msg.fx === 'dinner') {
      if (Array.isArray(msg.at) && msg.at.length === 3 && msg.at.every(Number.isInteger)) sendToDish(this.world, sim, msg.at);
      return;
    }
    if (sim.mode !== 'ride') startTrick(sim, msg.fx === 'yum' ? 'eat' : 'happy');
    const p = pet.model.group.position;
    this.renderer.effects.hearts(p.x, p.y + pet.model.height, p.z, msg.fx === 'yum' ? 5 : 3);
    if (this.near(p.x, p.y, p.z, 20)) {
      this.sound.play(pet.kind);
      if (msg.fx === 'yum') this.sound.play('yum');
    }
    const by = this.players.get(msg.by);
    if (msg.pid === this.pid && msg.by !== this.pid && by) this.emit('toast', { icon: petKind(pet.kind)?.icon ?? '🐾', text: msg.fx === 'yum' ? `${by.name} gave ${pet.name} a treat!` : `${by.name} petted ${pet.name}!` });
  }

  // ------------------------------------------------ monsters

  monsterStates(rows) {
    if (!Array.isArray(rows)) return;
    const now = performance.now();
    const seen = new Set();
    for (const row of rows) {
      const m = unpackMonster(row);
      if (!m) continue;
      seen.add(m.id);
      let entry = this.monsters.get(m.id);
      if (!entry) {
        entry = { id: m.id, kind: m.kind, snaps: [], model: this.renderer.addMonster(m.id, m.kind), grumbleAt: now + Math.random() * 4000 };
        this.monsters.set(m.id, entry);
        if (this.near(m.x, m.y, m.z, 40)) this.renderer.effects.dust(m.x, m.y, m.z);
      }
      // A Mimic is nothing but a treasure chest until it opens up (and a
      // Golden Mimic a golden one).
      const hidden = isMimic(m.kind) && m.state === 'idle' && m.hearts === m.max;
      // The first tough one near you this time: what it is.
      const told = TOUGH_TOLD[m.kind];
      if (told && !hidden && !this.toldKinds?.has(m.kind) && this.near(m.x, m.y, m.z, 30)) {
        (this.toldKinds ??= new Set()).add(m.kind);
        // (A flyer, with a weapon of yours that reaches it: how it comes out, swapAimed.)
        const spare = SKY_NAMES[m.kind] && this.profile.aimedSpare;
        this.emit('toast', spare ? { ...told, text: `${told.text} ${this.aimedHow(spare)}` } : told);
      }
      // Rattlebones falling apart.
      if (m.state === 'heap' && entry.lastState !== 'heap' && this.near(m.x, m.y, m.z, 40)) {
        this.sound.play('rattle');
        this.renderer.effects.dust(m.x, m.y, m.z);
        if (!this.toldHeap) {
          this.toldHeap = true;
          this.emit('toast', { icon: '💀', text: 'It fell apart! Bop the heap of bones quickly, before it gets up again.' });
        }
      }
      // Springing at someone (shared/monsters.js POUNCE): a whoosh and a puff
      // of dust; and missing, it sits dizzy (stars round it: updateMonsters).
      if (m.state === 'pounce' && entry.lastState !== 'pounce' && this.near(m.x, m.y, m.z, 30)) {
        this.sound.play('swish', { lands: 0.12 });
        this.renderer.effects.dust(m.x, m.y, m.z);
      }
      // A Balloon Blob down on the ground with its last balloon gone: a bump of
      // dust, and while it sits dizzy, it can be bopped (or jumped on).
      if (m.kind === 'balloon' && m.state === 'dazed' && entry.lastState === 'fall' && this.near(m.x, m.y, m.z, 30)) {
        this.renderer.effects.dust(m.x, m.y, m.z);
        this.sound.play('boing', { near: 0.8 });
        if (!this.toldDown) {
          this.toldDown = true;
          this.emit('toast', { icon: '🎈', text: 'Down it came! Bop it or jump on it while it’s dizzy — every bop counts twice.' });
        }
      }
      if (m.state === 'dazed' && entry.lastState === 'pounce' && this.near(m.x, m.y, m.z, 20)) {
        this.renderer.effects.dust(m.x, m.y, m.z);
        if (!this.toldTired) {
          this.toldTired = true;
          this.emit('toast', { icon: '💫', text: 'It missed, and now it’s dizzy! Bop it quick: every bop counts twice.' });
        }
      }
      entry.lastState = m.state;
      // On Adventure Isle, one near you goes in your monster collection as
      // seen (ui.js monsterBook), whether it came out there or came up to you.
      if (this.shared && this.adventure && !hidden && !this.profile.data.stats[seenKey(m.kind)] && this.near(m.x, m.y, m.z, 30)) this.profile.count(seenKey(m.kind), 1, { max: true });
      entry.snaps.push({ t: now, x: m.x, y: m.y, z: m.z, yaw: m.yaw, state: m.state });
      entry.hearts = m.hearts;
      entry.max = m.max;
      if (entry.snaps.length > 8) entry.snaps.shift();
    }
    // Gone (monsters turned off, or wandered off): a puff where each was.
    for (const [id, entry] of [...this.monsters]) {
      if (seen.has(id)) continue;
      const p = entry.model.group.position;
      if (this.near(p.x, p.y, p.z, 40)) this.renderer.effects.sparkles(p.x, p.y + 0.4, p.z, 8, ['#ffffff', '#d9c8ff']);
      this.dropMonster(id);
    }
  }

  dropMonster(id) {
    this.renderer.removeMonster(id);
    this.monsters.delete(id);
  }

  // The Queen Mosquito got a heart back (monsters.js step, while nobody is
  // near her): little hearts rise over her, as they do over a fed pet, so
  // everyone sees her mending and knows to come back and keep at her.
  monsterHealed(msg) {
    if (!Array.isArray(msg.m)) return;
    for (const id of msg.m) {
      const entry = this.monsters.get(id);
      const p = entry?.model.group.position;
      if (!p || entry.kind !== 'queen') continue;
      if (this.near(p.x, p.y, p.z, 40)) this.renderer.effects.hearts(p.x, p.y + (entry.model.height ?? 1.8) * 0.9, p.z, 2);
    }
  }

  // Your HP, and the most you can have, as a message carries them ({ hp, max }).
  setHp(msg) {
    if (Number.isInteger(msg?.max) && msg.max > 0) this.maxHp = msg.max;
    if (Number.isInteger(msg?.hp)) this.hp = Math.max(0, Math.min(this.maxHp, msg.hp));
    this.emit('hp', this.hp);
  }

  // A monster bumped into someone: you are knocked back (further by a
  // boss), or out of HP sent home, or on Adventure Isle left sitting dizzy
  // for a friend to help up; a friend gets a little burst of stars.
  bumped(msg) {
    const entry = this.monsters.get(msg.id);
    if (entry) entry.model.squash = 0.3;
    if (msg.pid !== this.pid) {
      const p = this.players.get(msg.pid);
      if (p) p.dizzy = msg.dizzy === true;
      const at = p?.avatar?.root.position;
      if (at && this.near(at.x, at.y, at.z, 30)) {
        this.renderer.effects.bang(at.x, at.y + 1.7, at.z);
        this.sound.play('bump');
      }
      if (msg.dizzy && p) this.emit('toast', { icon: '💫', text: `${p.name} is out of HP! Go and tap them to help them up.` });
      return;
    }
    if (msg.spiky && !this.toldSpikes) {
      this.toldSpikes = true;
      this.emit('toast', { icon: '🦔', text: 'Ouch, spikes! Bop a Spiky instead of jumping on it.' });
    }
    if (msg.what === 'venom' && !this.toldVenom) {
      this.toldVenom = true;
      this.emit('toast', { icon: '🐍', text: 'Ouch, venom! When a Swamp Hydra’s heads reach forward, get out of the way they are facing.' });
    }
    if (msg.spores && !msg.what && !this.toldSpores) {
      this.toldSpores = true;
      this.emit('toast', { icon: '🍄', text: 'Achoo, spores! When a Puffshroom swells up, step back out of its cloud — then bop it, or bounce on its cap.' });
    }
    if (msg.hurl && !this.toldHurl) {
      this.toldHurl = true;
      this.emit('toast', { icon: '🎯', text: 'Ouch! When a red ring shows on the ground under you, run out of it — something is about to come down there!' });
    }
    if (msg.charge && !this.toldCharge) {
      this.toldCharge = true;
      this.emit('toast', { icon: '💨', text: 'Ouch, a charge! When a boss rears back, step out of the strip on the ground in front of it.' });
    }
    if (msg.stomp && this.monsters.get(msg.id)?.kind === 'yeti' && !this.toldYeti) {
      this.toldYeti = true;
      this.emit('toast', { icon: '❄️', text: 'A yeti stomp! When a Little Yeti crouches, jump — its stomp misses anyone in the air.' });
    }
    if (msg.fire && msg.ghost && !this.toldGhostFire) {
      this.toldGhostFire = true;
      this.emit('toast', { icon: '🔥', text: 'Ouch, a Lava Ghost’s fire! When it rears back, move out of the way it is facing — then bop it!' });
    } else if (msg.fire && !msg.ghost && !this.toldFire) {
      this.toldFire = true;
      this.emit('toast', { icon: '🔥', text: 'Ouch, dragon fire! When it rears back, run out of the way it is facing — then bop it!' });
    }
    if (msg.burn && !this.toldBurn) {
      this.toldBurn = true;
      this.emit('toast', { icon: '🔥', text: 'Ouch, fire! Step out of the flames — or put them out with the watering can.' });
    }
    if (msg.lava && !this.toldLava) {
      this.toldLava = true;
      this.emit('toast', { icon: '🔥', text: 'Hot, hot, hot! Get out of the lava — it burns a lot!' });
    }
    this.setHp(msg);
    this.sound.play('bump');
    const b = this.me?.body;
    if (!b) return;
    this.renderer.jolt(b.x - (Number(msg.x) || b.x), b.z - (Number(msg.z) || b.z), { kick: msg.big ? 0.02 : 0.013, roll: msg.big ? 0.012 : 0.007, zoom: 0.012 });
    this.buzz(msg.big ? 40 : 25);
    // Knocked out of your seat, or off the piano bench.
    if (this.seat) this.standUp();
    if (this.pianoAt) {
      this.emit('piano-gone');
      this.closePiano();
    }
    this.renderer.effects.bang(b.x, b.y + 1.7, b.z);
    if (msg.home) {
      this.goHome(msg.at, this.adventure ? 'Out of HP! Back to the nearest safe place, where no monster goes.' : 'Out of HP! Back to the start of the island, where no monster goes.');
      return;
    }
    // Knocked back, away from it, and up a little.
    const dx = b.x - (Number(msg.x) || b.x);
    const dz = b.z - (Number(msg.z) || b.z);
    const d = Math.hypot(dx, dz);
    const dir = d > 0.01 ? [dx / d, dz / d] : [-Math.sin(this.me.yaw), -Math.cos(this.me.yaw)];
    const push = msg.big ? 13 : 9;
    // On an animal's back, it is the animal that is knocked (riding.js moves
    // you with it); in the water, only sideways.
    const ride = this.riding;
    const k = ride?.body ?? b;
    b.gliding = false;
    k.vx = dir[0] * push;
    k.vz = dir[1] * push;
    if (!ride?.r.sea) {
      k.vy = Math.max(k.vy, msg.big ? 7 : 6);
      k.onGround = false;
    }
    this.flashUntil = performance.now() + 1600;
    if (msg.dizzy) {
      // Out of HP, with friends about: sit tight for one to come.
      this.dizzy = true;
      if (this.riding) this.dismount();
      if (this.aboard) this.hopOff();
      b.flying = false;
      this.emit('fly', false);
      this.sound.play('dizzy');
      this.emit('toast', { icon: '💫', text: 'Out of HP! Sit tight: a friend can tap you to help you up.' });
      this.emit('dizzy', true);
    }
  }

  // Back to a safe place (at, as [x, y, z]; or the start of the island), and
  // on your feet (with all your HP, unless the text says why else you go).
  goHome(at, text, icon = '💖') {
    if (this.gig) {
      this.gig.home();
      return;
    }
    if (this.book) {
      if (Array.isArray(at) && at.length === 3 && at.every(Number.isFinite)) this.book.home({ x: at[0], y: at[1] });
      return;
    }
    if (this.nod) {
      if (Array.isArray(at) && at.length === 3 && at.every(Number.isFinite)) this.nod.fight.home({ x: at[0], y: at[1], z: at[2] });
      return;
    }
    if (this.pianoAt) {
      this.pianoAt = null;
      this.emit('piano-gone');
    }
    if (this.riding) this.dismount();
    if (this.aboard) this.hopOff();
    const b = this.me.body;
    const spawn = this.world.spawn;
    const [x, y, z] = Array.isArray(at) && at.length === 3 && at.every(Number.isFinite) ? at : [spawn.x, spawn.y, spawn.z];
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, flying: false, gliding: false });
    unstick(this.world, b);
    this.dizzy = false;
    this.emit('dizzy', false);
    this.renderer.view.ready = false;
    this.renderer.effects.sparkles(b.x, b.y + 1, b.z, 20);
    this.sendMove(true);
    this.emit('toast', { icon, text });
  }

  // A monster popped: bopped or jumped on.
  popped(msg) {
    const entry = this.monsters.get(msg.id);
    const p = entry?.model.group.position ?? { x: msg.x, y: msg.y, z: msg.z };
    const fx = this.renderer.effects;
    const here = [p.x, p.y, p.z].every(Number.isFinite);
    const boss = isBoss(entry?.kind);
    const beast = BEASTS[entry?.kind];
    const near = here && this.near(p.x, p.y, p.z, boss || entry?.kind === 'queen' || beast?.tier === 2 ? 120 : 40);
    const mine = msg.by === this.pid;
    // The last of its hearts it lost: only you hear how many.
    if (mine && near && entry?.hearts > 0) this.emit('hit-number', { x: p.x, y: p.y, z: p.z, n: entry.hearts, crit: msg.crit === true });
    // THE END written on it by Fable (souls.js end), for everyone to see.
    if (msg.end === true && near) this.theEnd(p, entry);
    this.critNews(msg, here ? p : null, entry ? bodyOf(entry.kind).height : 0, entry);
    // Off the end of a swing it flies off, and goes pop as it lands (fling).
    // (The mightiest beasts are too heavy to fly anywhere: they go pop where they stand.)
    const away = near && entry && !boss && beast?.tier !== 2 ? this.blownAway(entry, msg.by) : null;
    const queen = entry?.kind === 'queen';
    const xp = XP_FOR.popped.xp + (queen ? XP_FOR.queens.xp : 0) + (beast ? XP_FOR.beasts.xp : 0);
    // What it drops, out of it as it goes pop (shared/loot.js), for everyone
    // to see; and on a tower defense island, the bricks it is worth.
    // (An island from before loot pays a beast's coins and the Queen's straight away.)
    const loot = Array.isArray(msg.loot) ? msg.loot : null;
    const pop = (x, y, z) => {
      if (near) this.popBurst(entry, x, y, z);
      if (loot) this.loot.burst(loot, { x, y: y + bodyOf(entry?.kind ?? 'blob').height * 0.5, z }, { big: boss });
      if (near && msg.bricks > 0) this.bricksOut(x, y, z, msg.bricks, mine || (!msg.by && this.near(x, y, z, 20)));
      // The reward for it, where it happened: stars out of the monster, and
      // a "+N ⭐" float over the spot (ui.js reward), with the XP it really
      // gave (levels.js), so what it says is what you got.
      if (!mine) return;
      if (near) fx.stars(x, y + (boss ? 1.4 : 0.7), z, isHeavy(entry?.kind) ? 7 : 4);
      if (here) this.emit('reward', { x, y, z, xp });
    };
    if (away) {
      // (A friend's last blow, as yours burst already as it landed.)
      if (!mine) {
        const size = bodyOf(entry.kind);
        const kind = this.players.get(msg.by)?.avatar?.weaponKind;
        const look = impactOf(kind);
        fx.impact(p.x - away.x * size.radius * 0.8, p.y + size.height * 0.55, p.z - away.z * size.radius * 0.8, away.x, away.z, look.color, look.burst, false);
        this.sound.play('whack', { kind, on: HIT_ON[entry.kind], final: true, near: 0.6 });
      }
      this.fling(msg.id, entry, away, pop);
    } else {
      pop(p.x, p.y, p.z);
      this.dropMonster(msg.id);
    }
    if (mine) {
      const first = !this.profile.data.stats.popped;
      this.profile.count('popped');
      // And as defeated in the collection, on Adventure Isle.
      if (this.shared && this.adventure && entry) {
        this.profile.count(seenKey(entry.kind), 1, { max: true });
        this.profile.count(popKey(entry.kind));
      }
      // Popping the Queen Mosquito is a feat of its own: a count of her, a
      // few coins and the XP that comes with it, over and above a monster's.
      if (queen) {
        this.profile.count('queens');
        if (!loot) this.profile.earn(QUEEN_POP.coins);
      }
      // And a beast, each worth a few coins of its own (a Mimic, a lot), in
      // what it drops.
      if (beast) {
        this.profile.count('beasts');
        if (!loot) this.profile.earn(beast.coins);
        if (isMimic(entry.kind) && near) fx.sparkles(p.x, p.y + 0.8, p.z, entry.kind === GOLD_MIMIC ? 70 : 40, ['#ffd84d', '#ffcc33', '#ffffff']);
      }
      if (first && !boss) this.emit('toast', { icon: '👾', text: 'Pop! Jump on a monster to pop it at once, or walk up to it and bop it until it pops.' });
      // The first time something drops for you: what to do with it.
      else if (loot?.length && !this.profile.data.stats.loot && !this.toldLoot) {
        this.toldLoot = true;
        const world = this.world;
        setTimeout(() => this.world === world && this.emit('toast', { icon: '🪙', text: 'It dropped treasure! Walk up to it to pick it up — and your friends who helped pop it get it too.' }), 900);
      }
    }
  }

  // The way a monster's last blow sends it, if a swing is what it was: yours,
  // or a friend's just now. Not one landed on, nor one caught in a blast.
  blownAway(entry, by) {
    const swung = by === this.pid ? performance.now() - (entry.swungAt ?? -Infinity) < 1500 : this.justSwung(by);
    if (!swung) return null;
    const from = by === this.pid ? this.me?.body : this.players.get(by)?.avatar?.root.position;
    const m = entry.model.group.position;
    const dx = from ? m.x - from.x : 0;
    const dz = from ? m.z - from.z : 0;
    const d = Math.hypot(dx, dz);
    return d > 0.01 ? { x: dx / d, z: dz / d } : null;
  }

  justSwung(pid) {
    const avatar = this.players.get(pid)?.avatar;
    return avatar && avatar.time - (avatar.swingAt ?? -Infinity) < 0.9;
  }

  // A monster going pop at (x, y, z): out of it, drops of its own colour, and
  // the sparkles and sound of it.
  popBurst(entry, x, y, z) {
    const fx = this.renderer.effects;
    const kind = entry?.kind;
    if (entry) {
      const { height } = bodyOf(kind);
      fx.jellyPop(x, y + height * 0.5, z, jellyColor(entry.model.group), Math.min(1.8, 0.6 + height * 0.45));
    }
    fx.sparkles(x, y + 0.4, z, 18, ['#ffd84d', '#ffffff', '#b18cff', '#7fe08c']);
    fx.dust(x, y, z);
    // King Grumble goes with a much bigger pop.
    if (kind === 'big' || kind === 'knight' || kind === 'golem') fx.sparkles(x, y + 0.9, z, 30, kind === 'golem' ? ['#b9bec7', '#ffffff', '#7fe08c'] : kind === 'knight' ? ['#c9ced6', '#ffffff', '#62c4f5'] : ['#ff8fa3', '#ffffff', '#ffd84d']);
    // The mightiest beasts go with a big pop of their own.
    if (BEASTS[kind]?.tier === 2) {
      fx.sparkles(x, y + 1.4, z, 60, ['#ffd84d', '#ffffff', '#ff8fc4', '#7fe08c']);
      fx.firework(x, y + 3, z);
    }
    // The Queen Mosquito goes with a big pop of her own, crown and all.
    if (kind === 'queen') {
      fx.sparkles(x, y + 1.1, z, 45, ['#ffd84d', '#ffffff', '#ff8fc4', '#b18cff']);
      fx.firework(x, y + 2, z);
    }
    // A Mummy goes with a flurry of its bandages, all of them off at once.
    if (kind === 'mummy') fx.sparkles(x, y + 0.7, z, 26, ['#f4ecd6', '#e7dabc', '#ffffff', '#d9c9a3']);
    if (isBoss(kind)) {
      fx.sparkles(x, y + 1.2, z, 60, ['#ffd84d', '#ffffff', '#b18cff', '#ff8fc4']);
      fx.firework(x, y + 2, z);
    }
    this.sound.play('splat');
  }

  // ------------------------------------------------ loot (shared/loot.js)

  // Something a monster dropped, yours now (loot-view.js took): coins in
  // your purse, an HP potion in your pocket, a jewel in your basket. (A
  // heart's HP the island gave you already.) Counted, for the stickers. Or the
  // coins in a present Santa dropped, which is no monster's.
  lootGot(k, n) {
    const p = this.profile;
    if (k === 'present') {
      p.earn(n);
      return;
    }
    if (k === 'coin' || k === 'bag') p.earn(n);
    else if (k === 'potion') for (let i = 0; i < n; i++) p.findPotion();
    else if (JEWELS.includes(k)) p.addToBasket(k, n);
    p.count('loot');
  }

  // ...and as it reaches you: its sound (coins higher and higher, one after
  // another), and what it was over your head (ui.js lootGained). by: who
  // picked it up (0: it flew to you by itself).
  lootShown(k, n, by = this.pid) {
    const now = performance.now();
    const run = this.lootRun;
    run.n = now - run.at < 1200 ? run.n + 1 : 0;
    run.at = now;
    // (Many at once, a fountain's, one after another, not all in the same blink.)
    const wait = Math.max(0, (run.next ?? 0) - now);
    run.next = now + wait + 55;
    const sound = k === 'coin' || k === 'bag' ? 'coin' : k === 'present' ? 'present' : k === 'heart' ? 'heart' : k === 'potion' ? 'potion' : 'jewel';
    const step = run.n;
    if (wait < 1500) setTimeout(() => !this.closed && this.sound.play(sound, { n: step, k }), wait);
    if (k === 'heart' && this.me) this.renderer.effects.hearts(this.me.body.x, this.me.body.y + 1.5, this.me.body.z, 4);
    this.emit('loot', { k, n, by, friend: by && by !== this.pid ? (this.players.get(by)?.name ?? '') : '' });
  }

  // A monster marching on a tower defense island popped: the toy bricks it
  // was worth, bursting out of it for everyone to see, and how many over it
  // (told: by you, or by a tower).
  bricksOut(x, y, z, n, told) {
    const fx = this.renderer.effects;
    const colors = ['#e23b33', '#ffd23f', '#3f8fe0', '#4cc46a', '#ff8a2a', '#ffffff'];
    for (let i = 0; i < Math.min(14, 4 + n * 2); i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 1.8;
      fx.add('square', x, y + 0.6, z, { vx: Math.cos(a) * s, vy: 3.5 + Math.random() * 2.5, vz: Math.sin(a) * s, size: 0.13 + Math.random() * 0.06, life: 0.8 + Math.random() * 0.3, gravity: 13, color: colors[i % colors.length] });
    }
    if (told) this.emit('loot-float', { x, y: y + 1, z, text: `🧱 +${n}`, kind: 'bricks' });
  }

  // A monster's last blow: gone as far as the game goes, but what you see of
  // it stays a moment: still stopped dead, then thrown back tumbling, swelling
  // up, and pop! at the end of it (pop(x, y, z)).
  fling(id, entry, away, pop) {
    const now = performance.now();
    const group = entry.model.group;
    this.flung.push({
      id,
      model: entry.model,
      at: Math.max(now, entry.finishAt || entry.stopUntil || now),
      x: group.position.x,
      y: group.position.y,
      z: group.position.z,
      yaw: group.rotation.y,
      scale: group.scale.x,
      away,
      pop,
    });
    this.monsters.delete(id);
  }

  updateFlung(now) {
    this.flung = this.flung.filter((f) => {
      const { model, away } = f;
      const group = model.group;
      const k = (now - f.at) / 1000 / FLING_SECS;
      let { x, y, z } = f;
      if (k >= 1) {
        flashModel(group, false);
        this.renderer.removeMonster(f.id);
        f.pop(x + away.x * FLING_DIST, y, z + away.z * FLING_DIST);
        return false;
      }
      if (k < 0) {
        const shudder = SHUDDER * this.stopFlip;
        x += away.x * shudder;
        z += away.z * shudder;
        flashModel(group, true);
      } else {
        const out = 1 - (1 - k) ** 2;
        x += away.x * FLING_DIST * out;
        z += away.z * FLING_DIST * out;
        y += FLING_HOP * 4 * k * (1 - k);
        const spin = FLING_SPIN * out;
        const c = Math.cos(f.yaw);
        const sn = Math.sin(f.yaw);
        group.rotation.x = spin * (away.x * sn + away.z * c);
        group.rotation.z = -spin * (away.x * c - away.z * sn);
        group.scale.setScalar(f.scale * (1 + 0.55 * k * k * k));
        // White, its colour back, and white again just as it goes.
        flashModel(group, k < 0.25 || k > 0.8);
      }
      group.position.set(x, y, z);
      this.renderer.placeShadow(model.shadow, x, y, z, model.shadowScale ?? 1);
      return true;
    });
  }

  clearFlung() {
    for (const f of this.flung) this.renderer.removeMonster(f.id);
    this.flung = [];
  }

  // A monster bopped, with hearts left: it squashes and hops back, and
  // whoever bopped it hears how many more bops it takes.
  // A Lava Ghost breathing fire: its flames pour out the way it faced, for
  // a moment (updateMonsters draws them from its mouth).
  monsterFire(msg) {
    const entry = this.monsters.get(msg.id);
    if (!entry) return;
    entry.fireYaw = Number(msg.yaw) || 0;
    entry.fireUntil = performance.now() + (Number(msg.ms) || GHOST_FIRE.ms);
    // (A boss's breath reaches as far and as wide as its own: msg.r, msg.a.)
    entry.fireReach = Number.isFinite(msg.r) ? msg.r : GHOST_FIRE.reach;
    entry.fireAngle = Number.isFinite(msg.a) ? msg.a : GHOST_FIRE.angle;
    entry.fireColors = msg.what === 'venom' ? VENOM_COLORS : msg.what === 'steam' ? STEAM_COLORS : undefined;
    const p = entry.model.group.position;
    if (this.near(p.x, p.y, p.z, 30)) this.sound.play(msg.what === 'venom' || msg.what === 'steam' ? 'hiss' : 'fire');
  }

  // The island's word that a blow landed as a critical hit (msg.crit: a mhit,
  // pop, kinghit or dhit), on what stands at `at`, top tall (thing: the
  // monster or dragon, as this page has it). Yours is counted, and the first
  // you ever land says what it is; yours that did not show as it landed (the
  // island had not said it would be, or it was a bomb's) says so now, and a
  // friend's flashes gold and chimes, a little quieter.
  critNews(msg, at, top = 0, thing = null) {
    if (msg.crit !== true) return;
    const now = performance.now();
    const mine = msg.by === this.pid;
    if (mine) this.critLanded();
    if (!at || (mine && now - (thing?.critAt ?? -Infinity) < 1500) || !this.near(at.x, at.y, at.z, 30)) return;
    this.renderer.effects.critBurst(at.x, at.y + top * 0.55, at.z, mine, mine ? 1 : 0.75);
    // (A blast that catches a crowd: one chime, and one word.)
    if (now - (this.critChimeAt ?? -Infinity) > 150) {
      this.critChimeAt = now;
      this.sound.play('crit', { near: mine ? 1 : 0.5 });
    }
    if (mine && now - (this.critShownAt ?? -Infinity) > CRIT.late) {
      this.critShownAt = now;
      this.emit('hit-word', { x: at.x, y: at.y, z: at.z, top, text: CRIT.word, color: CRIT.color, big: true, crit: true });
    }
  }

  // One of your blows landed as a critical hit: counted (stickers are for
  // them), and the first you ever land told of.
  critLanded() {
    const first = !this.profile.data.stats.crits;
    this.profile.count('crits');
    if (first) this.emit('toast', { icon: '💥', text: 'A critical hit! Now and then a swing lands twice as hard — keep swinging!' });
  }

  monsterHit(msg) {
    const now = performance.now();
    const entry = this.monsters.get(msg.id);
    // Your own bop landed already (strike): it flashed, stopped and burst then.
    const struck = entry && msg.by === this.pid && now - (entry.struckAt ?? -Infinity) < 1500;
    const mine = msg.by === this.pid;
    if (entry) entry.model.squash = Math.max(entry.model.squash ?? 0, 0.4);
    // A Mummy's bandages come loose with the blow and unravel off it
    // (render/mummy-model.js), winding back on as it comes back at you.
    entry?.model.bopped?.();
    if (entry && !struck) entry.flashUntil = now + FLASH_MS;
    // How many hearts that took off it, as the island says: only you hear.
    const lost = entry && Number.isInteger(msg.hearts) ? (entry.hearts ?? msg.hearts) - msg.hearts : 0;
    if (entry && Number.isInteger(msg.hearts)) entry.hearts = msg.hearts;
    // Its last blow, we thought, and it was not (a friend's heart came back,
    // say): it need not wait to go pop.
    if (entry?.finishAt) {
      entry.stopUntil = Math.min(entry.stopUntil, entry.finishAt);
      entry.finishAt = 0;
    }
    // Knocked back away from whoever bopped it (one marching keeps to its
    // road), once it has stopped dead from the blow.
    const from = msg.by === this.pid ? this.me?.body : this.players.get(msg.by)?.avatar?.root.position;
    let away = null;
    if (entry?.drawn && from) {
      const dx = entry.drawn.x - from.x;
      const dz = entry.drawn.z - from.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01) away = { x: dx / d, z: dz / d };
    }
    // Whatever the one who bopped it has in their hand, as a friend's swing lands.
    const kind = this.players.get(msg.by)?.avatar?.weaponKind;
    const look = impactOf(kind);
    if (entry && !struck && away) {
      entry.stopAt = now;
      entry.stopUntil = now + look.stop;
      entry.flashUntil = entry.stopUntil + FLASH_TAIL;
      if (!msg.march) entry.recoil = { ...away, at: entry.stopUntil };
    }
    // (Not one that took it sitting dizzy, or springing at you: it stays put.)
    if (away && !msg.march && !msg.still) {
      entry.kick = {
        ...away,
        at: Math.max(now, entry.stopUntil ?? 0),
        fromX: entry.drawn.x - (entry.err?.x ?? 0),
        fromZ: entry.drawn.z - (entry.err?.z ?? 0),
        dist: KICK_DIST * ((weaponOf(kind)?.push ?? HIT_PUSH) / HIT_PUSH) * staggerOf(entry.kind),
      };
    }
    const p = entry?.model.group.position;
    if (p && this.near(p.x, p.y, p.z, 30)) {
      if (!struck && away) {
        const size = bodyOf(entry.kind);
        const r = size.radius * 0.8;
        this.renderer.effects.impact(p.x - away.x * r, p.y + size.height * 0.55, p.z - away.z * r, away.x, away.z, look.color, look.burst * 0.8, mine);
      }
      if (mine && lost > 0) this.emit('hit-number', { x: p.x, y: p.y, z: p.z, n: lost, crit: msg.crit === true });
      // Your own swing sounded and burst as it landed (strike). A friend's, or
      // your bomb's, as the island says.
      if (!struck) {
        this.renderer.effects.bang(p.x, p.y + 1, p.z);
        this.sound.play('whack', { kind, on: HIT_ON[entry.kind], near: 0.6 });
      }
    }
    this.critNews(msg, p, entry ? bodyOf(entry.kind).height : 0, entry);
    if (msg.by === this.pid && performance.now() > (this.toldHit ?? 0)) {
      this.toldHit = performance.now() + 20000;
      const n = msg.hearts | 0;
      const more = n === 1 ? 'One more bop' : `${n} more bops`;
      const land = kindOf(entry?.kind).land;
      const jump = isBeast(entry?.kind) ? (land ? 'Jumping on it hurts it too.' : 'Don’t jump on it, though!') : ({ big: 'Jumping on it takes three.', spiky: 'Don’t jump on it, though!' }[entry?.kind] ?? 'Jumping on it pops it at once.');
      this.emit('toast', { icon: '👾', text: msg.march ? `Bonk! ${more} and it pops. Jumping on it takes three!` : `Bonk! ${more} and it pops. Watch out, it’s cross now! ${jump}` });
    }
  }

  // ------------------------------------------------ the dragon (dragon.js)

  // A wild dragon woke up, breathed fire, went back to sleep or wild again.
  dragonNews(msg) {
    const c = this.critters.get(msg.id);
    if (!c) return;
    const p = c.model.group.position;
    const near = this.near(p.x, p.y, p.z, 45);
    if (msg.fx === 'fire') {
      // Its own rider lit the flames and heard the whoosh at once (breath);
      // the island's word is for everyone else.
      if (this.riding?.id === c.id) return;
      c.fireYaw = Number(msg.yaw) || 0;
      c.fireUntil = performance.now() + (Number(msg.ms) || FIRE.ms);
      if (near) this.sound.play('fire');
    } else if (msg.fx === 'wake' && near) {
      this.sound.play('roar');
    }
  }

  // A wild dragon bopped: it flashes, and whoever bopped it hears how it is going.
  dragonHit(msg) {
    const c = this.critters.get(msg.id);
    if (!c) return;
    const now = performance.now();
    if (msg.by !== this.pid) c.flashUntil = now + FLASH_MS;
    if (c.fight && Number.isInteger(msg.hearts)) c.fight = { ...c.fight, mood: msg.hearts ? 'awake' : 'tame', hearts: msg.hearts };
    const p = c.model.group.position;
    if (this.near(p.x, p.y, p.z, 30)) {
      this.renderer.effects.bang(p.x, p.y + CRITTER_INFO.dragon.ride.height * 0.7, p.z);
      this.sound.play('bump');
    }
    this.critNews(msg, p, CRITTER_INFO.dragon.ride.height, c);
    if (msg.by === this.pid && msg.hearts && now > (this.toldDragonHit ?? 0)) {
      this.toldDragonHit = now + 20000;
      this.emit('toast', { icon: '🐲', text: `Bonk! ${msg.hearts} more ${msg.hearts === 1 ? 'heart' : 'hearts'} and ${c.name || 'the dragon'} is tired out. Watch out for its fire!` });
    }
  }

  // A wild dragon bopped tame: everyone who helped has tamed it once more
  // (kept in your gear), and after TAMES_TO_INVITE a dragon of your own
  // comes from the toy box.
  dragonTamed(msg) {
    const c = this.critters.get(msg.id);
    if (c) {
      c.fight = { mood: 'tame', hearts: 0, max: c.fight?.max ?? DRAGON_HEARTS };
      c.fireUntil = 0;
      const p = c.model.group.position;
      if (this.near(p.x, p.y, p.z, 60)) {
        const top = p.y + CRITTER_INFO.dragon.ride.height;
        this.renderer.effects.hearts(p.x, top, p.z, 8);
        this.renderer.effects.sparkles(p.x, top - 1, p.z, 30, ['#7fe08c', '#ffffff', '#ffd84d']);
        this.renderer.effects.firework(p.x, top + 2, p.z);
        this.sound.play('victory');
      }
    }
    const name = msg.name || 'the dragon';
    if (!Array.isArray(msg.by) || !msg.by.includes(this.pid)) {
      const hero = this.players.get(msg.hero)?.name;
      if (hero) this.emit('toast', { icon: '🐲', text: `${hero} tamed ${name}! Anyone can ride it now.` });
      return;
    }
    const n = this.profile.tameDragon();
    const left = TAMES_TO_INVITE - n;
    const text =
      left > 0
        ? `You tamed ${name}! Walk up and ride it. Tame a dragon ${left} more ${left === 1 ? 'time' : 'times'} to bring your own from the toy box (${n} of ${TAMES_TO_INVITE}).`
        : left === 0
          ? `You tamed ${name} — that’s ${TAMES_TO_INVITE} times! 🐲 A dragon of your own is in your toy box now: bring it to any island!`
          : `You tamed ${name} again! That’s ${n} times. Walk up and ride it!`;
    this.emit('toast', { icon: '🐲', text });
  }

  // Each frame, a dragon's flames while it breathes them, white flashes when
  // bopped, and a word about a wild one the first time you come near it.
  dragonFrame(c, s, now) {
    const m = c.model;
    const flash = flashOn((c.flashUntil ?? 0) - now);
    if (flash || c.flashed) flashModel(m.group, flash);
    c.flashed = flash;
    if (now < (c.fireUntil ?? 0) && m.group.visible && m.mouth) {
      const at = m.mouth();
      this.renderer.effects.flames(at.x, at.y, at.z, c.fireYaw ?? s.yaw, FIRE.reach, FIRE.angle);
    }
    const me = this.me?.body;
    if (me && wildDragon(c) && !this.toldWild && Math.hypot(s.x - me.x, s.z - me.z) < 18) {
      this.toldWild = true;
      this.emit('toast', { icon: '🐲', text: `A wild dragon! Come close and it wakes up and breathes fire. Bop it (${this.touch ? '👊' : 'X'}) until it is tired out to tame it, then ride it!` });
    }
  }

  // Bopping a monster, or landing on it (on). A King Punch's bop (king) is
  // the island's to allow for: it reaches further and hits harder. A swing's
  // bop says which swing it is of (n), for the island to know whether it is a
  // critical hit.
  bop(id, on = false, king = false, n = 0) {
    const swing = n ? { n } : {};
    this.send(on ? { t: 'bop', id, on: true } : king ? { t: 'bop', id, king: true, ...swing } : { t: 'bop', id, ...swing });
  }

  // The next of your swings: its number (sent with it and with its bops) and
  // whether the island said it would be a critical hit (crits.js).
  nextSwing() {
    const n = (this.swings = (this.swings ?? 0) + 1);
    return { n, crit: this.critSwing === n };
  }

  // Drinking an HP potion (the 🧪 button by your HP, or Y): one out of your
  // pocket and, the island agreeing (room.js), all your HP back at once —
  // sitting dizzy too, up you get on your own. Says whether you drank it.
  drink() {
    if (!this.world || !this.me) return false;
    if (this.adventure?.duel) {
      this.emit('toast', { icon: '🧪', text: 'No potions in a duel with a soul: just you and it!' });
      return false;
    }
    if (this.hp >= this.maxHp && !this.dizzy) {
      this.emit('toast', { icon: '🧪', text: 'Your HP is already full up!' });
      return false;
    }
    if (!this.profile.drinkPotion()) {
      this.emit('toast', { icon: '🧪', text: `No potions left! The 🛒 shop sells them for ${POTION.price} coins.` });
      return false;
    }
    this.send({ t: 'potion' });
    return true;
  }

  // The next of your toy weapons into your hand (N): whichever of those you
  // own you like, kept for every island.
  // Says whether it changed (with one weapon or none, there is nothing to
  // change, and the shop is where weapons come from).
  cycleWeapon() {
    if (!this.world || !this.profile) return false;
    const weapon = this.profile.nextWeapon();
    if (!weapon) return false;
    this.sound.play('ui');
    this.emit('toast', { icon: weapon.icon, text: `${weapon.name} in hand!` });
    return true;
  }

  // Whether the 👊 button can swing now: the last swing over, and this one
  // landing well over HIT_MS after the last bop went (the host takes one a
  // moment from each friend, and a bop that goes late, or comes quicker over
  // the network, must not come too soon after it).
  attackReady() {
    return this.attackWait() <= 0;
  }

  // How long until it can (ms).
  attackWait() {
    const now = performance.now();
    const swing = swingOf(wornWeapon(this.profile.data.gear)?.key);
    return Math.max((this.attackAt ?? 0) - now, (this.bopSentAt ?? -Infinity) + HIT_MS + BOP_SPACING - swing.secs * swing.strike * 1000 - now);
  }

  // The slash a swing leaves in the air as it lands, round in front of
  // whoever swung (avatar) as far as their weapon reaches. A King Punch's is
  // the wide golden one, and it brings a shockwave with it (shockwaveFrom) —
  // further still with the King's Punch Glove on.
  slashFrom(avatar, king = false) {
    const look = avatar && slashOf(king ? 'king' : avatar.weaponKind ?? 'punch');
    if (!look) return;
    const { position: at, rotation, scale } = avatar.root;
    if (!this.near(at.x, at.y, at.z, 40)) return;
    const reach = king ? KING_REACH + 0.6 + (avatar.weaponKind === 'punchglove' ? weaponOf('punchglove').wave : 0) : 0.3 + ARM_REACH + slashReach(weaponOf(avatar.weaponKind));
    const y = at.y + look.y * scale.y;
    this.renderer.effects.slash(at.x, y, at.z, rotation.y, { reach, color: look.color, upright: look.upright, tilt: look.tilt, secs: look.secs, from: look.wide ? -2.4 : look.from, to: look.wide ? 2.4 : look.to });
    if (look.stars) this.renderer.effects.starWhirl(at.x, y, at.z, rotation.y, reach, look.from, look.to, look.secs);
  }

  // The slash of a swing landing in lands seconds: it sets off that much sooner
  // than the blow, so the blade comes round to the monster just as it lands.
  slashSoon(avatar, lands, king = false) {
    const look = avatar && slashOf(king ? 'king' : avatar.weaponKind ?? 'punch');
    if (!look) return;
    const world = this.world;
    const lead = slashLead({ upright: look.upright, ...(look.wide ? { from: -2.4, to: 2.4 } : {}), ...(look.from ? { from: look.from, to: look.to, secs: look.secs } : {}) });
    setTimeout(() => {
      if (this.world === world) this.slashFrom(avatar, king);
    }, Math.max(0, lands - lead) * 1000);
  }

  // The show of a soul weapon's swing as it lands (render/soul-fx.js), round
  // whoever swung it: all its souls'. empty: it hit nothing (so Wildheart's wolf
  // springs out by itself); near: how much of its reach it has (in a dream).
  soulSwingFrom(avatar, empty = true, near = 1) {
    const spec = soulWeapon(avatar?.weaponKind);
    if (!spec) return;
    const { position: at } = avatar.root;
    if (!this.near(at.x, at.y, at.z, 45)) return;
    this.renderer.soulSwing(spec, avatar.root, { empty, near });
    if (spec.souls[0] === 'rainbow') avatar.throwIt(RING_SECS);
    this.sound.play('soul-swing', { souls: spec.souls, near: avatar === this.players.get(this.pid)?.avatar ? 1 : 0.5 });
  }

  // A monster finished off by a weapon that writes THE END on it (souls.js end:
  // Fable's): its last words, in gold on a ribbon of paper over it, and golden
  // ink splashing out of it.
  theEnd(p, entry) {
    const top = entry ? bodyOf(entry.kind).height : 1;
    this.emit('hit-word', { x: p.x, y: p.y, z: p.z, top: top + 0.3, text: 'THE END', color: '#ffd84d', end: true });
    const fx = this.renderer.effects;
    fx.sparkles(p.x, p.y + top * 0.6, p.z, 24, ['#ffd84d', '#ffe9a0', '#9fb8ff', '#ffffff']);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      fx.add('drop', p.x, p.y + top * 0.6, p.z, { vx: Math.cos(a) * 2.6, vy: 2.5 + Math.random() * 2.5, vz: Math.sin(a) * 2.6, gravity: 10, size: 0.14 + Math.random() * 0.1, life: 0.7, color: i % 2 ? '#4f7dff' : '#ffd84d' });
    }
    this.sound.play('soul-end');
  }

  // The golden shockwave of a King Punch, whoever threw it: a ring bursting
  // out from them as far as it bops, with sparks flying off it.
  shockwaveFrom(avatar) {
    if (!avatar) return;
    const { position: at, rotation } = avatar.root;
    if (!this.near(at.x, at.y, at.z, 40)) return;
    this.shockwave(at.x, at.y + 0.9, at.z, rotation.y, avatar.weaponKind === 'punchglove');
  }

  shockwave(x, y, z, yaw, big = false) {
    const e = this.renderer.effects;
    const round = big ? 14 : 10;
    for (let i = 0; i < round; i++) {
      const a = yaw + ((i / round) * 2 - 1) * (big ? 1.9 : 1.25);
      e.add('sparkle', x + Math.sin(a) * 0.8, y, z + Math.cos(a) * 0.8, {
        vx: Math.sin(a) * (big ? 10 : 7),
        vz: Math.cos(a) * (big ? 10 : 7),
        vy: 0.4,
        size: big ? 0.55 : 0.4,
        life: 0.5,
        drag: 3,
        grow: 0.6,
        color: i % 2 ? '#ffd84d' : '#fff3a0',
      });
    }
    e.ripple(x, y - 0.85, z, 0.5, (big ? KING_REACH + weaponOf('punchglove').wave : KING_REACH) + 1.2);
    this.sound.play('boom', { near: 0.4 });
  }

  // Your swing landing on monsters (hits, as attack found them), at once,
  // not only once the island says so: the swing and every monster in it
  // stop dead a moment, as in a Zelda game, shuddering, and the slash with them;
  // the picture jolts, each one goes white and squashes, a burst flies off it
  // from where the blow met it, and it hops back leaning away from the blow; the
  // whack is as heavy as the weapon (kind) is. The blow that takes a monster's
  // last heart lands harder still, and so does a critical hit (crit: the
  // island said this swing would be one, room.js swung), twice as heavy. Not
  // a boss safe in its bubble: that bounces.
  strike(hits, kind, dragons = [], crit = false) {
    const look = impactOf(kind);
    const now = performance.now();
    const b = this.me.body;
    const weapon = weaponOf(kind);
    const landing = hits.filter((hit) => {
      const entry = this.monsters.get(hit.id);
      return entry && !(isBoss(entry.kind) && this.adventure?.shield);
    });
    // A monster's last blow, as far as anyone can tell from here. A boss has
    // its hearts kept apart, and a boss feels a weapon its own way.
    const times = crit ? CRIT_TIMES : 1;
    const lastBlow = (entry) => (isBoss(entry.kind) ? (this.adventure?.king?.hearts ?? Infinity) <= (weapon?.king ?? 1) * times : entry.hearts <= (weapon?.power ?? 1) * times * (dizzyAfterPounce(entry) ? TIRED_HIT : 1));
    const finish = landing.some((hit) => lastBlow(this.monsters.get(hit.id)));
    const until = now + Math.min(STOP_MAX, look.stop + STOP_MORE * (hits.length - 1) + (finish ? FINISH.stop : 0) + (crit ? CRIT.stop : 0));
    // (Bursts side by side are smaller, or they hide all there is to see.)
    const side = hits.length + dragons.length > 1 ? 0.72 : 1;
    const burst = look.burst * (finish ? FINISH.burst : 1) * (crit ? CRIT.burst : 1) * side;
    let first = null;
    for (const hit of landing) {
      const entry = this.monsters.get(hit.id);
      const m = entry.model.group.position;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      const last = lastBlow(entry) && !isBoss(entry.kind);
      entry.stopAt = now;
      entry.stopUntil = last ? until + POP_WAIT : until;
      entry.finishAt = last ? until : 0;
      entry.struckAt = now;
      entry.swungAt = now;
      // (A critical hit shown already: the island's word of it need not be.)
      entry.critAt = crit ? now : 0;
      entry.flashUntil = until + FLASH_TAIL;
      entry.model.squash = Math.max(entry.model.squash ?? 0, last ? 0.6 : 0.45);
      entry.recoil = { x: dx / d, z: dz / d, at: until };
      // Where the blow met it: its near side, a little over half way up.
      const r = hit.size.radius * 0.8;
      const at = { x: m.x - (dx / d) * r, y: m.y + hit.size.height * 0.55, z: m.z - (dz / d) * r };
      if (crit) this.renderer.effects.critBurst(at.x, at.y, at.z, true, side);
      this.renderer.effects.impact(at.x, at.y, at.z, dx / d, dz / d, look.color, burst);
      if (look.embers) this.renderer.effects.embers(at.x, at.y, at.z);
      first ??= { m: { x: m.x, y: m.y, z: m.z }, top: hit.size.height, at, dx: dx / d, dz: dz / d, on: HIT_ON[entry.kind] };
    }
    for (const hit of dragons) {
      const c = this.critters.get(hit.id);
      if (!c) continue;
      const m = c.model.group.position;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      c.flashUntil = until + FLASH_TAIL;
      c.critAt = crit ? now : 0;
      const r = hit.size.radius * 0.8;
      const at = { x: m.x - (dx / d) * r, y: m.y + hit.size.height * 0.35, z: m.z - (dz / d) * r };
      if (crit) this.renderer.effects.critBurst(at.x, at.y, at.z, true, side);
      this.renderer.effects.impact(at.x, at.y, at.z, dx / d, dz / d, look.color, burst);
      first ??= { m: { x: m.x, y: m.y, z: m.z }, top: hit.size.height, at, dx: dx / d, dz: dz / d };
    }
    if (!first) return;
    this.hitStopUntil = until;
    this.renderer.effects.holdSlashes(until);
    const more = (finish ? FINISH.jolt : 1) * (crit ? CRIT.jolt : 1);
    this.renderer.jolt(first.dx, first.dz, { kick: look.kick * more, down: (look.down ?? 0) * more, roll: look.roll * more, zoom: look.zoom * more });
    if (look.thud) {
      const y = this.renderer.groundUnder(first.m.x, first.m.y, first.m.z) ?? first.m.y;
      this.renderer.shockwave(first.m.x, y, first.m.z, 3.2);
      this.renderer.effects.thud(first.m.x, y, first.m.z);
    }
    // A chain of blows, each a note higher than the last.
    this.chain = now - (this.chainAt ?? -Infinity) < CHAIN_MS ? (this.chain ?? 0) + 1 : 1;
    this.chainAt = now;
    this.sound.play('whack', { kind, on: first.on, final: finish, chain: this.chain });
    if (crit) {
      this.sound.play('crit');
      this.critShownAt = now;
      this.emit('hit-word', { ...first.m, top: first.top, text: CRIT.word, color: CRIT.color, big: true, crit: true });
    } else {
      const words = finish ? FINISH.words : look.words;
      this.emit('hit-word', { ...first.m, top: first.top, text: words[this.chain % words.length], color: finish ? '#ffd84d' : look.color, big: finish, chain: this.chain });
    }
    if (finish || crit || look.lines) this.emit('hit-lines', first.at);
    this.buzz(look.buzz + (finish ? FINISH.buzz : 0) + (crit ? CRIT.buzz : 0));
  }

  // Landing on a monster: a thump down through the picture as you hit it.
  stompLands(entry, m, size) {
    const now = performance.now();
    entry.struckAt = now;
    entry.stopAt = now;
    entry.stopUntil = now + IMPACTS.punch.stop;
    entry.flashUntil = entry.stopUntil + FLASH_TAIL;
    this.renderer.jolt(0, 0, { down: 0.016, zoom: 0.014 });
    this.renderer.effects.impact(m.x, m.y + size.height, m.z, 0, 0, '#ffffff', 0.8);
    this.sound.play('whack', { on: HIT_ON[entry.kind] });
    this.buzz(14);
  }

  // A buzz of the device in your hands, on one that has it and once you have
  // touched the page (browsers refuse it before then).
  buzz(ms) {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
  }

  // The bop button held down (👊 or X) with an empty hand or the King's Punch
  // Glove on it: after a moment the fist glows and hums, and on release a King
  // Punch goes out — a wide golden shockwave that bops every monster in front
  // of you, harder than a punch. With any other toy weapon in hand there is no
  // charge: the button swings as ever.
  chargeBop(input) {
    const glove = wornWeapon(this.profile.data.gear)?.key === 'punchglove';
    const held = Boolean(input?.bop) && !this.aboard && !this.riding && !this.dizzy && this.world && this.me && (!wornWeapon(this.profile.data.gear) || glove);
    const now = performance.now();
    const avatar = this.players.get(this.pid)?.avatar;
    if (!this.charge) {
      if (!held) return;
      this.charge = { at: now, told: false };
    }
    if (!held) {
      // Let go: the punch goes if it was charged, and the charge is spent.
      const ready = now - this.charge.at >= KING_CHARGE_MS - 60;
      if (this.charge.sent) this.send({ t: 'charge', on: false });
      this.charge = null;
      if (avatar) avatar.chargeUp(0);
      if (ready) this.kingPunch(input);
      return;
    }
    const k = Math.min(1, (now - this.charge.at) / KING_CHARGE_MS);
    if (avatar) avatar.chargeUp(k);
    // Held past a tap: friends see the fist glow too (a quick tap tells nobody).
    if (!this.charge.sent && now - this.charge.at >= CHARGE_TOLD * 1000) {
      this.charge.sent = true;
      this.send({ t: 'charge', on: true });
    }
    // The moment it is charged: a word of it, and the fizz of the charge.
    if (k >= 1 && !this.charge.told) {
      this.charge.told = true;
      this.emit('toast', { icon: '👑', text: 'King Punch ready! Let go to bop everything in front of you!' });
    }
  }


  // The charged fist let go: a King Punch. A wide golden shockwave sweeps
  // round in front of you, further and wider than any swing, and bops every
  // monster it passes through at once, each one hit harder than a punch bops
  // it (HP and XP as ever: a heart off each, a Bruiser or King Grumble the
  // same as a punch would). With the King's Punch Glove on, the wave reaches
  // further still (its wave) and the island knows to bop harder (room.js).
  // Returns how many it bopped.
  kingPunch() {
    if (!this.world || !this.me || this.aboard || this.dizzy || !this.attackReady()) return 0;
    const now = performance.now();
    const glove = weaponOf('punchglove') === wornWeapon(this.profile.data.gear);
    this.attackAt = now + (SWINGS[glove ? 'punchglove' : 'punch'].secs) * 1000;
    const reach = KING_REACH + (glove ? weaponOf('punchglove').wave : 0);
    const sweep = KING_SWEEP - (glove ? 0.35 : 0);
    const b = this.me.body;
    if (this.renderer.camDist <= 1.3) this.me.yaw = this.renderer.view.yaw + Math.PI;
    const fx = Math.sin(this.me.yaw);
    const fz = Math.cos(this.me.yaw);
    const hits = [];
    for (const [id, entry] of this.monsters) {
      if (moleUnder(entry.kind, entry.snaps.at(-1)?.state)) continue;
      const m = entry.model.group.position;
      const size = bodyOf(entry.kind);
      const gap = bopGap(b, { x: m.x, y: m.y, z: m.z, radius: size.radius, height: size.height }, reach);
      if (gap === null) continue;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      // Further round than a swing: nearly everything in front of you.
      if (gap > 0.25 && (dx * fx + dz * fz) / d < sweep) continue;
      const ey = b.y + BODY.eye;
      const dy = m.y + size.height / 2 - ey;
      const len = Math.hypot(dx, dy, dz) || 1;
      if (raycast(this.world, b.x, ey, b.z, dx / len, dy / len, dz / len, Math.max(0, len - size.radius), (block) => B.SOLID[block] === 1)) continue;
      hits.push({ id, gap, dx, dz, m, size });
    }
    // The wild dragons in the sweep too, as a swing's are.
    const dragons = [];
    for (const c of this.critters.values()) {
      if (!wildDragon(c)) continue;
      const m = c.model.group.position;
      const r = CRITTER_INFO.dragon.ride;
      const size = { radius: r.radius, height: r.height };
      const gap = bopGap(b, { x: m.x, y: m.y, z: m.z, ...size }, reach);
      if (gap === null) continue;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      if (gap > 0.25 && (dx * fx + dz * fz) / d < sweep) continue;
      dragons.push({ id: c.id, gap, dx, dz, m, size, dragon: true });
    }
    // The wind-up as any swing: the pose, the whoosh and the word to friends.
    // With the glove on it is the glove's own mightier swing, and a bigger
    // golden wave goes out of it.
    const lands = this.players.get(this.pid)?.avatar?.swing() ?? 0;
    const swing = this.nextSwing();
    this.send({ t: 'swing', king: true, n: swing.n });
    this.sound.play('swish', { lands });
    this.slashSoon(this.players.get(this.pid)?.avatar, lands, true);
    const world = this.world;
    setTimeout(() => {
      if (this.world !== world) return;
      const yaw = this.me.yaw;
      this.shockwave(b.x, b.y + 0.95, b.z, yaw, glove);
      this.strike(hits, 'king', dragons, swing.crit);
      this.bopSentAt = performance.now();
      for (const hit of [...hits, ...dragons]) {
        if (hit.dragon) this.send({ t: 'critter', op: 'hit', id: hit.id, n: swing.n });
        else this.bop(hit.id, false, true, swing.n);
      }
      this.wearOut();
    }, lands * 1000);
    return hits.length + dragons.length;
  }

  // The 👊 button (or X): a swing of the arm, and whatever is in it. It
  // sweeps round in front of you and bops every monster it passes through,
  // as far as an arm reaches, further with a toy weapon (see shop.js), and
  // nothing through a wall; the bubble blaster's bubble goes at the nearest
  // one in front of you instead. Returns the nearest one's id, or null.
  attack() {
    if (!this.world || !this.me || this.aboard) return null;
    if (this.nod) return this.nod.fight.attack();
    if (this.book) return this.book.attack();
    if (this.gig) return null;
    // On a dragon's back, a swing is a breath of fire instead (see breath).
    if (this.riding) return this.breath();
    if (this.dizzy) return null;
    // Hands off the bar of a hang-glider to swing: down you drop.
    this.me.body.gliding = false;
    // Pressed just too soon: it is not lost, and goes the moment it can (update).
    const wait = this.attackWait();
    if (wait > 0) {
      this.attackSoon = wait <= ATTACK_SOON_MS;
      return null;
    }
    const now = performance.now();
    const weapon = wornWeapon(this.profile.data.gear);
    if (!this.soulSpend(weapon)) return null;
    // An aimed weapon fires where the cross-hairs are, at nothing in particular.
    if (isAimed(weapon)) return this.fireAimed(weapon, now);
    // Not again before this swing is over.
    this.attackAt = now + swingOf(weapon?.key).secs * 1000;
    const b = this.me.body;
    const reach = ARM_REACH + (weapon?.reach ?? 0);
    // In front: the way you face, or, looking through your own eyes, the way
    // you look.
    if (this.renderer.camDist <= 1.3) this.me.yaw = this.renderer.view.yaw + Math.PI;
    const fx = Math.sin(this.me.yaw);
    const fz = Math.cos(this.me.yaw);
    const bow = weapon?.key === 'bow';
    // The bubble blaster and the bow shoot at the one nearest in front.
    const blaster = weapon?.key === 'blaster' || bow;
    const rod = weapon?.key === 'bombrod';
    const meteor = weapon?.key === 'meteorstaff';
    // A soul weapon strikes in every way its souls do (soulTakes).
    const soul = weapon?.soul ? weapon : null;
    // The Thunder Spear stabs the one nearest in front (the island's bolt leaps
    // on from it), and the Rainbow Ray fires at it, through all in the line.
    const spear = Boolean(weapon?.chain) && !soul;
    const ray = Boolean(weapon?.beam);
    // The Galaxy Blade goes right round.
    const spin = Boolean(weapon?.spin);
    const aimed = blaster || rod || meteor || spear || ray;
    const arc = spin || soul ? -1 : aimed ? FRONT : SWEEP;
    const hits = [];
    let best = null;
    for (const [id, entry] of this.monsters) {
      // Mr. Mole's mound of dirt is not him: nothing to bop there.
      if (moleUnder(entry.kind, entry.snaps.at(-1)?.state)) continue;
      const m = entry.model.group.position;
      const size = bodyOf(entry.kind);
      const gap = bopGap(b, { x: m.x, y: m.y, z: m.z, radius: size.radius, height: size.height }, reach);
      if (gap === null) continue;
      // In front of you (or right up against you, anywhere round you).
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      if (gap > 0.25 && (dx * fx + dz * fz) / d < arc) continue;
      const ey = b.y + BODY.eye;
      const dy = m.y + size.height / 2 - ey;
      const len = Math.hypot(dx, dy, dz) || 1;
      if (raycast(this.world, b.x, ey, b.z, dx / len, dy / len, dz / len, Math.max(0, len - size.radius), (block) => B.SOLID[block] === 1)) continue;
      const hit = { id, gap, dx, dz, m, size };
      hits.push(hit);
      if (!best || gap < best.gap) best = hit;
    }
    // A wild dragon in the sweep too (dragon.js): bopped tame.
    const dragons = [];
    for (const c of this.critters.values()) {
      if (!wildDragon(c)) continue;
      const m = c.model.group.position;
      const r = CRITTER_INFO.dragon.ride;
      const size = { radius: r.radius, height: r.height };
      const gap = bopGap(b, { x: m.x, y: m.y, z: m.z, ...size }, reach);
      if (gap === null) continue;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz) || 1;
      if (gap > 0.25 && (dx * fx + dz * fz) / d < arc) continue;
      const hit = { id: c.id, gap, dx, dz, m, size, dragon: true };
      dragons.push(hit);
      if (!best || gap < best.gap) best = hit;
    }
    // The blaster turns to aim at its one; a sweep goes the way you face,
    // turning only for one right up against you behind. What flies off a soul
    // weapon goes at the nearest in front of you.
    const toward = (hit) => (hit.dx * fx + hit.dz * fz) / (Math.hypot(hit.dx, hit.dz) || 1);
    const behind = (hit) => toward(hit) < SWEEP;
    if (soul) best = [...hits, ...dragons].filter((hit) => toward(hit) >= FRONT || hit.gap <= 0.6).sort((a, b) => a.gap - b.gap)[0] ?? null;
    if (best && (aimed || soul?.line || (!spin && behind(best)))) this.me.yaw = Math.atan2(best.dx, best.dz);
    // What it lands on, of what is in reach: the spear's one, those in the ray's
    // line now it has turned to aim, and for all the others all of them.
    const aimX = Math.sin(this.me.yaw);
    const aimZ = Math.cos(this.me.yaw);
    const inLine = (hit) => hit.dx * aimX + hit.dz * aimZ > 0 && Math.abs(hit.dx * aimZ - hit.dz * aimX) <= hit.size.radius + BEAM_SIDE;
    const takes = (hit) => (soul ? soulTakes(soul, hit, aimX, aimZ) : spear ? hit === best : !ray || hit === best || inLine(hit));
    const struck = hits.filter(takes);
    const struckDragons = dragons.filter(takes);
    if (soul) best = [...struck, ...struckDragons].includes(best) ? best : (struck[0] ?? struckDragons[0] ?? null);
    // The bop (and a blaster's bubble) goes when the swing lands, a moment on;
    // the whoosh of a swing as it starts.
    const avatar = this.players.get(this.pid)?.avatar;
    const lands = avatar?.swing() ?? 0;
    const swing = this.nextSwing();
    this.send({ t: 'swing', n: swing.n });
    if (ray) this.sound.play('raycharge', { lands });
    else if (meteor) this.sound.play('summon', { lands });
    else if (!blaster) this.sound.play('swish', { lands });
    if (bow) this.sound.play('creak');
    if (spin) this.sound.play('starspin', { lands });
    if (!blaster && !rod) this.slashSoon(avatar, lands);
    const world = this.world;
    setTimeout(() => {
      if (this.world !== world) return;
      const yaw = this.me.yaw;
      const hand = { x: b.x + Math.sin(yaw) * 0.5, y: b.y + 1, z: b.z + Math.cos(yaw) * 0.5 };
      const at = best && (this.monsters.get(best.id)?.model.group.position ?? best.m);
      // A bow's arrow bops as it lands on its monster, a blink after it flies.
      let shot = 0;
      if (bow) {
        shot = at
          ? this.renderer.effects.arrowShot(hand.x, hand.y + 0.25, hand.z, at.x, at.y + best.size.height / 2, at.z, true)
          : this.renderer.effects.arrowShot(hand.x, hand.y + 0.25, hand.z, hand.x + Math.sin(yaw) * reach * 1.6, hand.y + 0.3, hand.z + Math.cos(yaw) * reach * 1.6);
        this.sound.play('twang');
        if (!at) shot = 0;
      } else if (blaster) {
        // The nearer the monster, the sooner the bubble is there.
        if (at) shot = this.renderer.effects.bubbleShot(hand.x, hand.y, hand.z, at.x, at.y + best.size.height / 2, at.z, Math.max(0.1, Math.min(0.28, Math.hypot(at.x - hand.x, at.z - hand.z) / BUBBLE_SPEED)));
        else this.renderer.effects.bubbleShot(hand.x, hand.y, hand.z, hand.x + Math.sin(yaw) * reach, hand.y, hand.z + Math.cos(yaw) * reach);
        this.sound.play('blow');
      } else if (rod) {
        // The little bomb lobbed in an arc to where you face, popping as it lands there.
        const d = best ? Math.hypot(best.dx, best.dz) : reach;
        this.lobBomb(hand.x, hand.y, hand.z, b.x + Math.sin(yaw) * d, b.z + Math.cos(yaw) * d);
        this.sound.play('swish');
        this.send({ t: 'bomb', d: +d.toFixed(2), n: swing.n });
        this.wearOut();
        return;
      } else if (meteor) {
        // Called down out of the sky at the one aimed at, or a few steps ahead.
        const d = best ? Math.hypot(best.dx, best.dz) : reach;
        this.callMeteor(b.x + Math.sin(yaw) * d, b.y, b.z + Math.cos(yaw) * d, yaw);
        this.send({ t: 'bomb', d: +d.toFixed(2), n: swing.n });
        this.wearOut();
        return;
      } else {
        const aim = at && { x: at.x, y: at.y + best.size.height / 2, z: at.z };
        if (spear) this.zapFrom(avatar, aim, reach);
        else if (ray) this.rayFrom(avatar, aim);
        else if (soul) this.soulSwingFrom(avatar, !struck.length);
        if (struck.length || struckDragons.length) this.strike(struck, weapon?.key ?? 'punch', struckDragons, swing.crit);
      }
      if (best) {
        const bop = () => {
          if (this.world !== world) return;
          // What flies lands as it gets there, on the one it was shot at.
          if (shot) this.strike(best.dragon ? [] : [best], weapon.key, best.dragon ? [best] : [], swing.crit);
          this.bopSentAt = performance.now();
          for (const hit of blaster ? [best] : [...struck, ...struckDragons]) {
            if (hit.dragon) this.send({ t: 'critter', op: 'hit', id: hit.id, n: swing.n });
            else this.bop(hit.id, false, false, swing.n);
          }
          this.wearOut();
        };
        if (shot) setTimeout(bop, shot * 1000);
        else bop();
      }
    }, lands * 1000);
    if (best) return best.id;
    // Nothing to bop but perhaps a door: one the swing passes through swings
    // open, and the next bop shuts it again.
    if (this.bopDoor(b, fx, fz, reach)) return null;
    // Or balloons: a swing pops one.
    if (this.bopBalloons(b, fx, fz, reach)) return null;
    // A flyer overhead (a Sky Bat, a Balloon Blob…), out of reach of this:
    // say what reaches it — yours (once fixed, if it is broken), or the shop's.
    const sky = [...this.monsters.values()].find((e) => highUp(e.kind, e.hearts) && this.near(e.model.group.position.x, e.model.group.position.y, e.model.group.position.z, 16));
    if (sky && now > (this.toldBat ?? 0)) {
      this.toldBat = now + 20000;
      const [icon, name] = SKY_NAMES[sky.kind];
      const ready = this.profile.aimedSpare;
      const broken = ownedAimed(this.profile.data.gear).at(-1);
      const how = ready ? this.aimedHow(ready, ' and shoot it down') : broken ? `Fix your ${broken.icon} ${broken.name} in the 🛒 shop to shoot it down.` : 'Shoot it down with a 🎯 Pebble Slingshot or a 🌠 Star Cannon from the 🛒 shop.';
      this.emit('toast', { icon, text: `The ${name} is too high up to bop! ${how}` });
      return null;
    }
    // A monster you can see but not reach: say how bopping works, now and then.
    const near = [...this.monsters.values()].some(({ model: { group: { position: m } } }) => Math.hypot(m.x - b.x, m.y - b.y, m.z - b.z) < 8);
    if (near && now > (this.toldReach ?? 0)) {
      this.toldReach = now + 20000;
      this.emit('toast', { icon: weapon?.icon ?? '👊', text: aimed ? 'Turn to face a monster a few steps away, then bop!' : 'Walk right up to a monster, then swing!' });
    }
    return null;
  }

  // Where an aimed weapon's cross-hairs are on the screen (-1..1 each way):
  // over your head from behind you, in the middle through your own eyes.
  aimNdc() {
    return this.renderer.camDist <= 1.3 ? { x: 0, y: 0 } : { x: 0, y: AIM_NDC_Y };
  }

  // 🎯 (O, or the 🎯 button under 👊 on touch screens): a weapon you aim
  // yourself into your hand, the dearest of yours not broken; with one in
  // your hand, the one you had before back (profile.swapAimed). Says so, and
  // how to fire; or, with none of yours to aim, where to get one. Says
  // whether the weapon in your hand changed.
  swapAimed() {
    if (!this.me) return false;
    const gear = this.profile.data.gear;
    const held = wornWeapon(gear);
    const done = this.profile.swapAimed();
    if (!done) {
      const broken = ownedAimed(gear).at(-1);
      this.sound.play('no');
      this.emit('toast', broken ? { icon: broken.icon, text: `Your ${broken.name} is broken! Fix it in the 🛒 shop.` } : { icon: '🎯', text: 'No weapon to aim yet! Get a 🎯 Pebble Slingshot or a 🌠 Star Cannon in the 🛒 shop.' });
      return false;
    }
    this.sound.play('ui');
    const { out, back } = done;
    if (out) this.emit('toast', { icon: out.icon, text: `${out.name} in hand! Put the cross-hairs on what you want to hit, then ${this.touch ? `tap ${out.icon}` : 'press X'} to fire.` });
    else this.emit('toast', back ? { icon: back.icon, text: `${back.name} back in hand!` } : { icon: held.icon, text: `${held.name} put away.` });
    return true;
  }

  // How a weapon you aim yourself (w) comes out (swapAimed), and then what
  // (and): with O, or on touch screens with the button under 👊, which shows
  // its icon.
  aimedHow(w, and = '') {
    return `${this.touch ? `Tap ${w.icon} for your ${w.name}` : `Press O for your ${w.icon} ${w.name}`}${and}!`;
  }

  // Whether an aimed weapon (shop.js aim) is in your hand now, ready to fire:
  // on foot, on an island (not in a dream or a storybook).
  aiming() {
    return Boolean(this.me) && !this.riding && !this.aboard && !this.nod && !this.book && !this.gig && !this.watching && isAimed(wornWeapon(this.profile.data.gear));
  }

  // An aimed weapon (shop.js aim) fired: drawn back as the swing starts, and
  // as it lets go, its shot flies off along the line through the cross-hairs
  // (aimNdc), from the point on it nearest your hand, so it meets what they
  // are on — if it gets there before that has moved on, and before it has
  // dropped below it (stepShots). Friends see it fly (room.js fling).
  fireAimed(weapon, now) {
    this.attackAt = now + swingOf(weapon.key).secs * 1000;
    const turn = this.renderer.ray(this.aimNdc().x, this.aimNdc().y).dir;
    this.me.yaw = Math.atan2(turn.x, turn.z);
    const avatar = this.players.get(this.pid)?.avatar;
    const lands = avatar?.swing() ?? 0;
    const swing = this.nextSwing();
    this.send({ t: 'swing', n: swing.n });
    this.sound.play('creak');
    const world = this.world;
    setTimeout(() => {
      if (this.world !== world || !this.me) return;
      const b = this.me.body;
      const { origin: o, dir } = this.renderer.ray(this.aimNdc().x, this.aimNdc().y);
      this.me.yaw = Math.atan2(dir.x, dir.z);
      const hand = avatar?.muzzle() ?? { x: b.x + dir.x * 0.5, y: b.y + 1.3, z: b.z + dir.z * 0.5 };
      const along = Math.max(0, (hand.x - o.x) * dir.x + (hand.y - o.y) * dir.y + (hand.z - o.z) * dir.z);
      const start = { x: o.x + dir.x * along, y: o.y + dir.y * along, z: o.z + dir.z * along };
      const shot = Object.assign(makeShot(start, dir, weapon.aim), { key: weapon.key, n: swing.n, crit: swing.crit, mine: true, world, off: { x: hand.x - start.x, y: hand.y - start.y, z: hand.z - start.z } });
      shot.model = this.renderer.shots.add(weapon.key);
      this.renderer.shots.place(shot.model, hand.x, hand.y, hand.z, 0);
      (this.shots ??= []).push(shot);
      this.send({ t: 'fling', f: [hand.x, hand.y, hand.z].map((n) => +n.toFixed(2)), v: [shot.vx, shot.vy, shot.vz].map((n) => +n.toFixed(2)) });
      this.sound.play(weapon.key === 'starcannon' ? 'blink' : 'twang');
    }, lands * 1000);
    return null;
  }

  // A friend's shot fired (room.js fling), as their page fired it: flying
  // from their hand, and stopping on whatever it meets here.
  friendShot(msg) {
    const aim = weaponOf(msg.w)?.aim;
    const ok = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    if (!aim || !ok(msg.f) || !ok(msg.v) || !this.near(msg.f[0], msg.f[1], msg.f[2], 60)) return;
    const [x, y, z] = msg.f;
    const shot = Object.assign(makeShot({ x, y, z }, { x: msg.v[0], y: msg.v[1], z: msg.v[2] }, aim), { key: msg.w, mine: false, world: this.world, off: { x: 0, y: 0, z: 0 } });
    shot.model = this.renderer.shots.add(msg.w);
    (this.shots ??= []).push(shot);
    this.sound.play(msg.w === 'starcannon' ? 'blink' : 'twang', { near: 0.5 });
  }

  // Each frame, the shots of aimed weapons in flight (shared/aim.js): on, and
  // drawn there (your own coming from your hand onto its line, SHOT_BLEND);
  // and one that met something, gone with a burst. One of yours that hit a
  // monster tells the island (room.js shot), and lands as any blow of yours.
  stepShots(dt) {
    if (!this.shots?.length) return;
    const bodies = [];
    for (const [id, entry] of this.monsters) {
      if (moleUnder(entry.kind, entry.snaps.at(-1)?.state)) continue;
      const m = entry.model.group.position;
      // (A Balloon Blob's balloons too, while it has any.)
      const size = aimBodyOf(entry.kind, entry.hearts);
      bodies.push({ id, x: m.x, y: m.y, z: m.z, radius: size.radius, height: size.height, size });
    }
    const fx = this.renderer.effects;
    for (const s of [...this.shots]) {
      // (One fired on another island is gone with it.)
      const met = s.world === this.world ? flyShot(s, dt, this.world, bodies) : { gone: true };
      const k = Math.max(0, 1 - s.age / SHOT_BLEND);
      this.renderer.shots.place(s.model, s.x + s.off.x * k, s.y + s.off.y * k, s.z + s.off.z * k, dt);
      if (!met) continue;
      this.shots.splice(this.shots.indexOf(s), 1);
      this.renderer.shots.drop(s.model);
      if (met.wall) {
        fx.dust(met.x, met.y, met.z);
        if (s.key === 'starcannon') fx.sparkles(met.x, met.y, met.z, 8, ['#ffe14d', '#ffffff']);
      }
      if (!met.hit) continue;
      if (!s.mine) {
        fx.sparkles(met.x, met.y, met.z, 8, [impactOf(s.key).color, '#ffffff']);
        continue;
      }
      this.send({ t: 'shot', id: met.hit.id, n: s.n, x: +met.x.toFixed(2), y: +met.y.toFixed(2), z: +met.z.toFixed(2) });
      this.strike([{ id: met.hit.id, size: met.hit.size }], s.key, [], s.crit);
      this.wearOut();
    }
  }

  // The cross-hairs of an aimed weapon in your hand (ui.js), where they are
  // on the screen, or none; and the camera free to look up high while it is
  // in hand (renderer.orbit), and back down to where it may look after.
  updateAim() {
    const aim = this.aiming() ? this.aimNdc() : null;
    const key = aim ? `${aim.x},${aim.y}` : '';
    if (key === this.aimShown) return;
    this.aimShown = key;
    const v = this.renderer.view;
    if (!aim && this.renderer.aiming && !this.renderer.free) v.pitch = Math.max(v.pitch, -0.35);
    this.renderer.aiming = Boolean(aim);
    this.emit('crosshair', aim);
  }

  // Your Thunder Spear's stab: a bolt from its point to aim ({ x, y, z }, what it
  // stabs), or with nothing there as far as it reaches, ending in sparks.
  zapFrom(avatar, aim, reach) {
    const tip = avatar?.muzzle();
    if (!tip) return;
    const yaw = this.me.yaw;
    const to = aim ?? { x: tip.x + Math.sin(yaw) * reach, y: tip.y, z: tip.z + Math.cos(yaw) * reach };
    this.renderer.zapBolt([tip, to]);
    if (!aim) this.renderer.effects.zapSparks(to.x, to.y, to.z);
    this.sound.play('zap');
  }

  // A Thunder Spear's bolt as the island tells it: through the monsters ids,
  // leaping from each to the next. The first leap for friends is from the
  // point of the spear; your own you lit as you stabbed (zapFrom).
  boltNews(msg) {
    if (!Array.isArray(msg.ids)) return;
    const points = [];
    for (const id of msg.ids) {
      const entry = this.monsters.get(id);
      const at = entry?.model.group.position;
      if (at) points.push({ x: at.x, y: at.y + bodyOf(entry.kind).height / 2, z: at.z });
    }
    if (!points.length || !this.near(points[0].x, points[0].y, points[0].z, 40)) return;
    // (Out of a soul weapon, it is Wildheart's wolf that leaps from one to the next.)
    const who = this.players.get(msg.pid)?.avatar;
    if (soulWeapon(who?.weaponKind)) {
      const { position: at } = who.root;
      points.unshift({ x: at.x, y: at.y + 0.9, z: at.z });
      this.renderer.spiritWolf(points, UP);
      this.sound.play('soul-wolf', { near: msg.pid === this.pid ? 1 : 0.5 });
      return;
    }
    if (msg.pid !== this.pid) {
      const tip = this.players.get(msg.pid)?.avatar?.muzzle();
      if (tip) points.unshift(tip);
      this.sound.play('zap', { near: 0.6 });
    }
    if (points.length > 1) this.renderer.zapBolt(points);
  }

  // A Rainbow Ray firing from avatar's hand: its beam, at aim ({ x, y, z }, what
  // it is aimed at) and on past it, or straight on the way they face, as far as
  // the ray reaches or to the first wall.
  rayFrom(avatar, aim = null) {
    const from = avatar?.muzzle();
    if (!from || !this.near(from.x, from.y, from.z, 50)) return;
    const yaw = avatar === this.players.get(this.pid)?.avatar ? this.me.yaw : avatar.root.rotation.y;
    let dx = Math.sin(yaw);
    let dy = 0;
    let dz = Math.cos(yaw);
    const long = ARM_REACH + weaponOf('rainbowray').reach + 0.6;
    if (aim) {
      const side = Math.hypot(aim.x - from.x, aim.z - from.z) || 1;
      dx = (aim.x - from.x) / side;
      dz = (aim.z - from.z) / side;
      // Up at one over your head, straight at it; down at one on the ground,
      // only down to its height by the far end, or it would go into the ground
      // just past it.
      dy = (aim.y - from.y) / (aim.y > from.y ? side : long);
    }
    const wall = raycast(this.world, from.x, from.y, from.z, dx, dy, dz, long, (id) => B.SOLID[id] === 1);
    const d = wall ? wall.dist : long;
    const to = { x: from.x + dx * d, y: from.y + dy * d, z: from.z + dz * d };
    this.renderer.rainbowBeam(from, to);
    this.renderer.effects.beamSparks(from.x, from.y, from.z, to.x, to.y, to.z);
    this.sound.play('ray', { near: avatar === this.players.get(this.pid)?.avatar ? 1 : 0.6 });
  }

  // The ground (or the water) at (x, z) nearest the height y: up out of a hill
  // there, or down to what is under it.
  groundNear(x, y, z) {
    const stops = (at) => {
      const id = this.world.get(Math.floor(x), at, Math.floor(z));
      return B.SOLID[id] === 1 || id === B.WATER || id === B.LAVA;
    };
    const from = Math.floor(y + 0.1);
    let at = from;
    if (stops(at)) {
      while (stops(at) && at < from + 8) at++;
      return at;
    }
    while (!stops(at - 1) && at > Math.max(1, from - 10)) at--;
    return at;
  }

  // A meteor called down at (x, z) by someone at height y facing yaw (yours, or
  // a friend's as the island tells it): slanting down out of the sky, from one
  // side or the other, from no higher than what is over the spot lets it. It
  // lands as the island says (blast).
  callMeteor(x, y, z, yaw) {
    if (!this.near(x, y, z, 60)) return;
    const ground = this.groundNear(x, y, z);
    let high = METEOR_HIGH;
    for (let h = 2; h < METEOR_HIGH; h++) {
      if (B.SOLID[this.world.get(Math.floor(x), ground + h, Math.floor(z))] === 1) {
        high = h - 0.5;
        break;
      }
    }
    const side = high * METEOR_SIDE * (Math.random() < 0.5 ? -1 : 1);
    const back = high * METEOR_BACK;
    const from = [x + Math.cos(yaw) * side - Math.sin(yaw) * back, ground + high, z - Math.sin(yaw) * side - Math.cos(yaw) * back];
    this.renderer.meteor(from, [x, ground + 0.3, z], METEOR_FALL_MS + METEOR_LATE * 1000, weaponOf('meteorstaff').blast);
    this.sound.play('whistle', { secs: METEOR_FALL_MS / 1000 });
  }

  // A door the swing of the fist (👊 or X) passes through: the one the ray of
  // your bop meets first, a step in front of you, whatever tool you hold.
  // Swinging at it swings it open (or shut again), which everyone on the
  // island sees. Returns true when one swung.
  bopDoor(b, fx, fz, reach) {
    const hit = this.doorAhead(b, fx, fz, reach);
    if (!hit) return false;
    const cells = doorEdit(this.world, hit.x, hit.y, hit.z);
    if (!cells.length) return false;
    // Anyone may bop a door, wherever the island's owner lets friends build
    // or not: nobody is ever stuck in or out. A bop is not a build, so Undo
    // never takes it back.
    if (!this.edit('door', cells, { undoable: false, anyone: true })) return false;
    this.sound.play('place', { kind: B.block(cells[3]).sound });
    return true;
  }

  // Balloons the swing of the fist (👊 or X) passes through, a step in front
  // of you: one of them pops, as a tap on 🎈 Pop does. Returns true when so.
  bopBalloons(b, fx, fz, reach) {
    if (!this.world || this.watching) return false;
    const stop = (id) => isBalloons(id) || B.SOLID[id] === 1;
    const hit = raycast(this.world, b.x, b.y + 0.5, b.z, fx, 0, fz, Math.max(1.8, reach + 0.6), stop);
    if (!hit || !isBalloons(hit.id) || !this.renderer.terrain.party.balloonsUp(keyOf(hit.x, hit.y, hit.z), this.partyNow)) return false;
    this.send({ t: 'party', at: [hit.x, hit.y, hit.z] });
    return true;
  }

  // The door straight ahead within a swing's reach (the cell it is in), or
  // null: the ray goes at waist height, as a door fills one cell, the lower
  // of a doorway two blocks high, and at chest height would pass over it.
  doorAhead(b = this.me?.body, fx = Math.sin(this.me?.yaw ?? 0), fz = Math.cos(this.me?.yaw ?? 0), reach = ARM_REACH + (wornWeapon(this.profile.data.gear)?.reach ?? 0)) {
    if (!this.world || !b) return null;
    const stop = (id) => B.DOOR[id] === 1 || B.SOLID[id] === 1;
    const hit = raycast(this.world, b.x, b.y + 0.5, b.z, fx, 0, fz, Math.max(1.8, reach + 0.6), stop);
    return hit && B.DOOR[hit.id] ? hit : null;
  }

  // On a dragon's back (attack above): a burst of fire ahead of it, told to
  // the island (room.js dragonBreath, which bops the monsters in the flames
  // and keeps the once-a-second pace) and lit here at once, the way a wild
  // dragon's flames show (dragonFrame). Returns the ride, or null — nothing
  // at all when the breath is not ready yet.
  breath() {
    const ride = this.riding;
    if (!ride || ride.type !== 'dragon') return null;
    const now = performance.now();
    if (now - (this.breathAt ?? -Infinity) < RIDE_FIRE.every) return null;
    this.breathAt = now;
    this.send({ t: 'critter', op: 'fire', id: ride.id });
    // The flames and the whoosh right away, on its entry — that is what
    // mountPose and dragonFrame read — and the island's word comes to
    // everyone else as a 'dragon' fx (dragonNews), as for a wild one.
    const c = this.critters.get(ride.id);
    if (c) {
      c.fireYaw = this.me.yaw;
      c.fireUntil = now + RIDE_FIRE.ms;
    }
    this.sound.play('fire');
    return ride;
  }

  // A soul weapon swings only with the stamina for it (stamina.js): a swing's
  // worth spent (true), or, out of it, no swing — a puff, the bar flashing,
  // and now and then a word why (false). Any other weapon takes none.
  soulSpend(weapon) {
    if (!weapon?.soul) return true;
    const now = performance.now();
    if (this.stamina.spend(now)) {
      this.emit('stamina');
      return true;
    }
    this.sound.play('no');
    this.emit('stamina', { out: true });
    if (now - (this.puffedAt ?? -Infinity) > 8000) {
      this.puffedAt = now;
      this.emit('toast', { icon: '😮‍💨', text: `Out of stamina! Catch your breath a moment and ${weapon.name} swings again.` });
    }
    return false;
  }

  // Whether a soul weapon is in your hand, and how much stamina you have (0
  // to 1, in hundredths): told to the page (ui.js renderStamina) whenever
  // either changes, a frame at a time.
  staminaFrame() {
    const soul = Boolean(wornWeapon(this.profile.data.gear)?.soul);
    const share = Math.round(this.stamina.share(performance.now()) * 100);
    if (soul === this.staminaSoul && share === this.staminaShare) return;
    this.staminaSoul = soul;
    this.staminaShare = share;
    this.emit('stamina');
  }

  // A swing that landed wears the weapon in your hand (shop.js usesLeft):
  // a word when it is nearly worn out, and when it breaks — out of your
  // hand, the next best you have in it (or your fist; or, for one taken out
  // with 🎯, what was in it before: swapAimed) — till the shop fixes it.
  wearOut() {
    const used = this.profile.useWeapon();
    if (!used) return;
    const { weapon, left } = used;
    if (!left) {
      this.sound.play('no');
      if (this.profile.beforeAimed?.key === weapon.key) this.profile.handBack();
      const next = wornWeapon(this.profile.data.gear);
      this.emit('toast', { icon: '💔', text: `Your ${weapon.name} broke! ${next ? `${next.icon} ${next.name} in hand. ` : ''}Fix it in the 🛒 shop.` });
    } else if (left === WEAR_WARN) {
      this.emit('toast', { icon: weapon.icon, text: `Your ${weapon.name} is wearing out: ${left} more bops. Fix it in the 🛒 shop!` });
    }
  }

  // Landing on a monster pops it, and bounces you up.
  stomp() {
    const b = this.me.body;
    if (b.vy >= -0.5 || b.onGround || b.inWater || b.gliding) return;
    const now = performance.now();
    for (const entry of this.monsters.values()) {
      // King Grumble can be landed on again and again (and so can one
      // marching on a tower defense island, which a landing only hurts).
      if (entry.stomped && now < entry.stomped) continue;
      // Nobody lands on a Spiky, or on a beast too tall or too sharp for it: the
      // host counts it as a bump. Nor on Mr. Mole under the ground.
      if (entry.kind === 'spiky' || (isBeast(entry.kind) && !kindOf(entry.kind).land) || moleUnder(entry.kind, entry.snaps.at(-1)?.state)) continue;
      const m = entry.model.group.position;
      const size = bodyOf(entry.kind);
      if (Math.hypot(m.x - b.x, m.z - b.z) > size.radius + BODY.radius) continue;
      const up = b.y - m.y;
      if (up < size.height * 0.5 || up > size.height + 0.5) continue;
      // (Only one that pops at once is landed on just the once.)
      entry.stomped = isHeavy(entry.kind) || entry.kind === 'knight' || kindOf(entry.kind).land !== Infinity || this.defense ? now + 500 : Infinity;
      this.stompLands(entry, m, size);
      this.bop(entry.id, true);
      b.vy = 9;
      this.sound.play('jump');
      return;
    }
  }

  // Where a monster is drawn: where it is now, as near as can be told, not
  // where it was a moment ago like the animals. Drawn in the past, one
  // chasing you was still a step off when its bump knocked you back, and one
  // you bopped flew back long after the bonk. So side to side it carries on
  // from its last update at the speed it was going (still, if it was
  // standing still), no further than PREDICT_MS on; a guess put right by
  // the next update fades out rather than jumping. Up and down it hops as
  // it did a moment ago (a hop is too quick to guess), stepping up onto
  // whatever it is over now; and it is never drawn inside you.
  monsterNow(entry, dt) {
    const snaps = entry.snaps;
    const last = snaps[snaps.length - 1];
    if (!last) return null;
    const past = this.interpolate(snaps, CRITTER_INTERP_MS);
    const prev = snaps[snaps.length - 2];
    let x = last.x;
    let z = last.z;
    if (prev && !STILL_STATES.has(last.state) && last.t - prev.t > 20) {
      const k = Math.min(performance.now() - last.t, PREDICT_MS) / (last.t - prev.t);
      x += (last.x - prev.x) * k;
      z += (last.z - prev.z) * k;
    }
    // Bopped a moment ago: flying back already, as far at least as the blow
    // would have sent it by now, however little the updates have it moved yet.
    const kick = entry.kick;
    let kicked = entry.seenSnap !== last;
    if (kick) {
      const t = Math.max(0, performance.now() - kick.at) / 1000;
      if (t >= KICK_HOLD_SECS) {
        entry.kick = null;
        kicked = true;
      } else {
        const want = kick.dist * (1 - Math.exp(-t / KICK_SECS));
        const got = (x - kick.fromX) * kick.x + (z - kick.fromZ) * kick.z;
        if (want > got) {
          x += kick.x * (want - got);
          z += kick.z * (want - got);
        }
      }
    }
    // A new update moving the guess (or the end of a kick): from where it was
    // drawn, smoothly.
    if (kicked && entry.drawn) {
      entry.err = { x: entry.drawn.x - x, z: entry.drawn.z - z };
    }
    entry.seenSnap = last;
    if (entry.err) {
      const fade = Math.exp(-dt * PREDICT_FADE);
      entry.err.x *= fade;
      entry.err.z *= fade;
      // Not across the island: a long way off, it just goes there.
      if (Math.hypot(entry.err.x, entry.err.z) > 4) entry.err = null;
      else {
        x += entry.err.x;
        z += entry.err.z;
      }
    }
    let y = this.snowPlay ? this.snowPlay.slides.hopping(past, x, z) : past.y;
    const w = this.world;
    for (let up = 0; up < 2 && w && B.SOLID[w.get(Math.floor(x), Math.floor(y + 0.05), Math.floor(z))] === 1; up++) y = Math.floor(y + 0.05) + 1;
    // Hopping back from a bop: up and down again (a big one hardly leaves the ground).
    const recoil = entry.recoil;
    if (recoil) {
      const k = (performance.now() - recoil.at) / 1000 / RECOIL_SECS;
      if (k >= 1) entry.recoil = null;
      else if (k > 0) y += KICK_HOP * (isBoss(entry.kind) ? 0 : entry.kind === 'golem' ? 0.2 : entry.kind === 'big' ? 0.4 : staggerOf(entry.kind)) * 4 * k * (1 - k);
    }
    // Never inside you: right up against you at the most.
    const me = this.me?.body;
    if (me && !this.riding && !this.aboard) {
      const size = bodyOf(entry.kind);
      const dx = x - me.x;
      const dz = z - me.z;
      const d = Math.hypot(dx, dz);
      const min = size.radius + BODY.radius;
      if (d < min && d > 0.001 && y < me.y + BODY.height && y + size.height > me.y) {
        x = me.x + (dx / d) * min;
        z = me.z + (dz / d) * min;
      }
    }
    entry.drawn = { x, z };
    entry.yaw = entry.yaw === undefined ? last.yaw : lerpAngle(entry.yaw, last.yaw, 1 - Math.exp(-dt * 12));
    return { x, y, z, yaw: entry.yaw, state: last.state };
  }

  // A monster crouched to pounce, or springing (shared/monsters.js POUNCE),
  // drawn so on top of whatever its model does: see CROUCH_POSE and
  // POUNCE_POSE. Its own scale is kept, and put back once it is done.
  posePounce(entry, m, state, dt) {
    const want = state === 'crouch' ? 1 : state === 'pounce' ? -1 : 0;
    const pose = (entry.pose ?? 0) + (want - (entry.pose ?? 0)) * Math.min(1, dt * POSE_EASE);
    entry.pose = Math.abs(pose) < 0.01 && !want ? 0 : pose;
    const base = (entry.baseScale ??= m.group.scale.clone());
    if (!entry.pose) {
      if (entry.posed) m.group.scale.copy(base);
      entry.posed = false;
      return;
    }
    entry.posed = true;
    const c = Math.max(0, entry.pose);
    const p = Math.max(0, -entry.pose);
    m.group.scale.set(base.x * (1 + CROUCH_POSE.wide * c - POUNCE_POSE.narrow * p), base.y * (1 - CROUCH_POSE.down * c - POUNCE_POSE.low * p), base.z * (1 + CROUCH_POSE.wide * c + POUNCE_POSE.long * p));
    m.group.rotation.x += POUNCE_POSE.lean * p - CROUCH_POSE.back * c;
    m.group.rotation.z += Math.sin(performance.now() / 22) * CROUCH_POSE.shiver * c;
  }

  updateMonsters(dt) {
    const now = performance.now();
    const night = isNight(this.env.time);
    const cam = this.renderer.camera.position;
    this.stopFlip = -(this.stopFlip ?? 1);
    this.updateFlung(now);
    for (const entry of this.monsters.values()) {
      // Stopped dead by a blow: held where it was, shuddering to and fro along
      // the blow, less and less. (Waiting for the island to say it popped, still.)
      const stopped = now < (entry.stopUntil ?? 0) && entry.held;
      const s = stopped ? entry.held : this.monsterNow(entry, dt);
      if (!s) continue;
      if (!stopped) entry.held = s;
      const m = entry.model;
      const left = entry.recoil ? entry.recoil.at - now : 0;
      const shudder = stopped && left > 0 ? SHUDDER * this.stopFlip * Math.min(1, left / Math.max(1, entry.recoil.at - (entry.stopAt ?? now))) : 0;
      m.group.position.set(s.x + (entry.recoil?.x ?? 0) * shudder, s.y, s.z + (entry.recoil?.z ?? 0) * shudder);
      m.group.rotation.order = 'YXZ';
      m.group.rotation.y = s.yaw;
      // Leaning back from the blow, top first, and springing upright.
      const recoil = entry.recoil;
      const k = recoil ? (now - recoil.at) / 1000 / RECOIL_SECS : 1;
      const lean = k > 0 && k < 1 ? KICK_LEAN * (isBoss(entry.kind) ? 0.3 : Math.max(0.3, staggerOf(entry.kind))) * Math.sin(Math.PI * Math.sqrt(k)) * (1 - k) : 0;
      const c = Math.cos(s.yaw);
      const sn = Math.sin(s.yaw);
      m.group.rotation.x = lean ? lean * (recoil.x * sn + recoil.z * c) : 0;
      m.group.rotation.z = lean ? -lean * (recoil.x * c - recoil.z * sn) : 0;
      // (Not under the clouds on Toon Isle, either.)
      m.group.visible = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) < m.seen && !this.inFog(s.x, s.z);
      if (!m.group.visible) {
        m.shadow.visible = false;
        continue;
      }
      const ground = this.renderer.groundUnder(s.x, s.y, s.z);
      // (A Balloon Blob shows a balloon for each two of its hearts.)
      m.setHearts?.(entry.hearts);
      m.update(stopped ? 0 : dt, s.state ?? 'idle', ground === null ? 9 : s.y - ground, night, Boolean(this.adventure?.shield));
      // Its balloons bursting: bits of them, and a pop.
      for (const at of m.takePops?.() ?? []) {
        this.renderer.effects.jellyPop(at.x, at.y, at.z, '#ff4d6d', 0.45);
        this.renderer.effects.sparkles(at.x, at.y, at.z, 6, ['#ffd23f', '#4dabff', '#ffffff']);
        if (this.near(at.x, at.y, at.z, 40)) this.sound.play('balloon-pop', { near: 0.8 });
      }
      // King Grumble puffed up, at the end of the story: half as big again.
      if (entry.kind === 'king') {
        const big = this.adventure?.king?.second ? 1.45 : 1;
        entry.grown = (entry.grown ?? 1) + (big - (entry.grown ?? 1)) * Math.min(1, dt * 3);
        m.group.scale.setScalar(entry.grown);
      }
      this.posePounce(entry, m, s.state, stopped ? 0 : dt);
      // Talking (boss-voice.js): up and wider with each loud bit of its words.
      const talk = talkLevel(this, entry.kind);
      if (talk > 0 || entry.talking) {
        if (!entry.posed && entry.kind !== 'king' && entry.baseScale) m.group.scale.copy(entry.baseScale);
        if (talk > 0) {
          m.group.scale.set(m.group.scale.x * (1 + 0.06 * talk), m.group.scale.y * (1 + 0.12 * talk), m.group.scale.z * (1 + 0.06 * talk));
          m.group.position.y += 0.15 * talk;
        }
        entry.talking = talk > 0;
      }
      const flash = flashOn((entry.flashUntil ?? 0) - now);
      if (flash || entry.flashed) flashModel(m.group, flash);
      entry.flashed = flash;
      this.renderer.placeShadow(m.shadow, s.x, s.y, s.z, m.shadowScale ?? 1);
      // A Lava Ghost's flames, from its mouth, while it breathes them (and a
      // Swamp Hydra's venom, from all three, each its own way).
      if (now < (entry.fireUntil ?? 0) && m.mouthsAt) {
        const mouths = m.mouthsAt();
        const { at, off } = mouths[(entry.mouthTurn = ((entry.mouthTurn ?? 0) + 1) % mouths.length)];
        this.renderer.effects.flames(at.x, at.y, at.z, (entry.fireYaw ?? s.yaw) + off, entry.fireReach ?? GHOST_FIRE.reach, (entry.fireAngle ?? GHOST_FIRE.angle) * 0.5, entry.fireColors);
      } else if (now < (entry.fireUntil ?? 0) && m.mouthAt) {
        const at = m.mouthAt();
        this.renderer.effects.flames(at.x, at.y, at.z, entry.fireYaw ?? s.yaw, entry.fireReach ?? GHOST_FIRE.reach, entry.fireAngle ?? GHOST_FIRE.angle, entry.fireColors);
      }
      const boss = isBoss(entry.kind);
      const big = isHeavy(entry.kind);
      // A boss dazed from a stomp (or a leap, or a charge into a wall): stars
      // round its head, and the first time you see it near, how to make the
      // most of it.
      // (And any monster sitting dizzy after a pounce that missed.)
      if (s.state === 'dazed' && this.near(s.x, s.y, s.z, 40)) {
        this.renderer.effects.dizzy(s.x, s.y + (m.height ?? 1.8) + 0.4, s.z, now / 1000, 0.75);
        if (boss && !this.toldDazed && this.near(s.x, s.y, s.z, 20)) {
          this.toldDazed = true;
          this.emit('toast', { icon: '💫', text: `${this.bossInfo().name} is dazed! Bop now: every bop counts three times.` });
        }
      }
      if (s.state === 'chase' && now > entry.grumbleAt && this.near(s.x, s.y, s.z, big ? 24 : 10)) {
        entry.grumbleAt = now + 3500 + Math.random() * 4000;
        // A mosquito whines and a spider skitters as they come at you; the
        // others grumble.
        if (entry.kind === 'mosquito') this.sound.play('mosquito');
        else if (entry.kind === 'queen') this.sound.play('queen');
        else if (entry.kind === 'spider') this.sound.play('spider');
        else if (BEAST_SOUND[entry.kind]) this.sound.play(BEAST_SOUND[entry.kind]);
        else this.sound.play('grumble', { big });
      }
    }
  }

  // ------------------------------------------------ Adventure Isle

  // The camps as the island tells of them as you arrive, each with its flag
  // pole: only ever on Adventure Isle (an island hosted by a page from
  // before it was the only adventure may still tell of some: not here).
  setAdventure(a) {
    this.renderer.clearFlags();
    this.renderer.setFog?.(null);
    this.adventure = null;
    this.quiz = null;
    this.questShow = [];
    const asleep = this.nod;
    this.nod?.dispose();
    this.nod = null;
    this.book?.dispose();
    this.book = null;
    this.gig?.dispose();
    this.gig = null;
    // A chapter of the sixth episode: a dream of the Land of Nod, which has no
    // island at all (nod/nod-game.js).
    if (this.shared && a?.duel && duelStory(a.duel) && a.nod && isNodKey(a.nod.key) && this.renderer.nod) {
      // (Or a duel with a weapon's soul, which is nothing else: shared/nod/duel.js.)
      this.adventure = { camps: new Map(), won: a.won === true, stage: 1, journey: 1, run: 0, king: null, shield: false, story: duelStory(a.duel), nod: true, duel: a.duel };
      this.nod = new NodGame(this, { key: a.nod.key });
      this.nod.rows(a.nod.n);
      this.adventureNews(a);
    } else if (this.shared && a?.nod && isNodKey(a.nod.key) && this.renderer.nod) {
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      this.adventure = { camps: new Map(), won: a.won === true, stage, journey, run, king: null, shield: false, story: chapterOf(stage), nod: true };
      this.nod = new NodGame(this, { key: a.nod.key, winks: Array.isArray(a.nod.winks) ? a.nod.winks.filter(Number.isInteger) : [], chests: a.nod.chests }, asleep && asleep.world.key === a.nod.key ? { x: asleep.w.x, y: asleep.w.y, z: asleep.w.z } : null);
      this.nod.rows(a.nod.n);
      this.adventureNews(a);
    }
    // A chapter of the seventh episode: a story of the Storybook, as flat as a
    // page (book/book-game.js).
    else if (this.shared && a?.book && isBookKey(a.book.key) && this.renderer.book) {
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      this.adventure = { camps: new Map(), won: a.won === true, stage, journey, run, king: null, shield: false, story: chapterOf(stage), book: true };
      this.book = new BookGame(this, a.book);
      this.adventureNews(a);
    }
    // A chapter of the ninth episode: a stage of Melody Isle, a concert
    // whose songs are played in time (gig/gig-game.js).
    else if (this.shared && a?.gig && isGigKey(a.gig.key) && this.renderer.gig) {
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      this.adventure = { camps: new Map(), won: a.won === true, stage, journey, run, king: null, shield: false, story: chapterOf(stage), gig: true };
      this.gig = new GigGame(this, a.gig);
      this.adventureNews(a);
    }
    // A chapter of the fifth episode: no camps, but its battles, its Sky
    // Lantern and the Cloud Blanket over whatever nobody has got to yet
    // (shared/isle-battles.js).
    else if (this.shared && a && Array.isArray(a.battles) && a.battles.length) {
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      const cell = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite);
      const hub = a.hub && cell(a.hub.lantern) ? { lantern: a.hub.lantern, lamps: Array.isArray(a.hub.lamps) ? a.hub.lamps.filter(cell).slice(0, 6) : [] } : null;
      const fog = a.won === true ? null : readFog(a.fog);
      this.adventure = { camps: new Map(), won: a.won === true, stage, journey, run, king: null, shield: false, story: chapterOf(stage), battles: readBattles(a.battles, stage), hub, fog };
      this.renderer.setFog?.(fog);
      // (Its Sky Lantern glowing, once the stage is won.)
      this.renderer.cartoon?.setLantern(a.won === true);
      this.adventureNews(a);
    } else if (this.shared && a && Array.isArray(a.quests) && a.quests.length) {
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      const cell = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite);
      const hub = a.hub && cell(a.hub.bell) ? { bell: a.hub.bell, locks: Array.isArray(a.hub.locks) ? a.hub.locks.filter(cell).slice(0, 4) : [] } : null;
      this.adventure = { camps: new Map(), won: a.won === true, stage, journey, run, king: null, shield: false, story: chapterOf(stage), quests: readQuests(a.quests, stage), hub };
      this.adventureNews(a);
    } else if (this.shared && a && Array.isArray(a.camps) && a.camps.length) {
      const camps = new Map();
      for (const c of a.camps) {
        if (!Number.isInteger(c?.id) || ![c.x, c.y, c.z, c.r].every(Number.isFinite)) continue;
        const kind = c.kind === 'castle' ? 'castle' : 'camp';
        camps.set(c.id, { id: c.id, kind, x: c.x, y: c.y, z: c.z, r: c.r, freed: c.freed === true, progress: Number(c.progress) || 0, friends: 0, guarded: false, flag: this.renderer.addFlag(c.id, kind) });
      }
      // The isle's stage, and the chapter of its story it is
      // (shared/isle-story.js).
      const stage = Number.isInteger(a.stage) ? Math.min(9999, Math.max(1, a.stage)) : 1;
      // (And which journey round the story this is: server/adventure.js.)
      const journey = Number.isInteger(a.journey) && a.journey >= 1 ? a.journey : 1;
      // (And which of its games, server/adventure.js: 0 for none said.)
      const run = Number.isInteger(a.run) && a.run >= 1 ? a.run : 0;
      this.adventure = { camps, won: a.won === true, stage, journey, run, king: null, shield: true, story: chapterOf(stage) };
      this.adventureNews(a);
    }
    this.sound.setDuel(this.adventure?.duel ? { soul: this.adventure.duel, rage: 0 } : null);
    this.emit('adventure');
    // The chapter's story is told as you arrive (ui.js).
    if (this.adventure && !this.adventure.duel) this.emit('story');
  }

  // What a camp of the isle is called: its name in the story ('Seaside
  // Village'), and the lair's for the boss's castle.
  campLabel(c) {
    const { story } = this.adventure;
    return c.kind === 'castle' ? story.lair : (story.camps[c.id - 1] ?? `Camp ${c.id}`);
  }

  // Who holds the lair (shared/bosses.js): the chapter's boss — or, away
  // from the isle, King Grumble, who marches with a tower defense island's
  // waves; { kind, icon, name, moves, ... }.
  bossInfo() {
    // (Or whose dream it is, in the Land of Nod: nod/bosses.js.)
    if (this.nod) return { kind: this.nod.world.boss.kind, ...NOD_BOSSES[this.nod.world.boss.kind] };
    // (Or at the end of a story of the Storybook: book/bosses.js.)
    if (this.book) return { kind: this.book.level.boss.kind, ...bookBossSpec(this.book.level.boss.kind) };
    // (Or whose song is the last, on a stage of Melody Isle.)
    if (this.gig) {
      const boss = this.adventure?.story?.songs?.find((s) => s.boss);
      return { kind: this.adventure?.story?.boss ?? 'king', icon: boss?.icon ?? '🎼', name: boss?.name ?? 'The boss' };
    }
    const kind = this.adventure?.story.boss ?? 'king';
    return { kind, ...planOf(kind) };
  }

  // How far up each flag is, how many friends are by it and whether its
  // monsters guard it, and the boss's hearts, a few times a second.
  adventureNews(msg) {
    const adv = this.adventure;
    if (!adv) return;
    const seen = new Set();
    for (const row of Array.isArray(msg.c) ? msg.c : []) {
      const c = adv.camps.get(row?.[0]);
      if (!c || c.freed) continue;
      seen.add(c.id);
      c.progress = Math.max(0, Math.min(1, (Number(row[1]) || 0) / 100));
      c.friends = row[2] | 0;
      c.guarded = row[3] === 1;
    }
    for (const c of adv.camps.values()) {
      if (seen.has(c.id)) continue;
      c.friends = 0;
      c.guarded = false;
    }
    adv.king = Array.isArray(msg.k) && msg.k.length >= 2 ? { hearts: msg.k[0], max: msg.k[1], second: msg.k[2] === 1 } : null;
    adv.shield = msg.shield !== false && !adv.won;
    // (In the Land of Nod, how each nightmare is going.)
    if (adv.nod) {
      adv.shield = false;
      this.nod?.rows(msg.n);
    }
    // (In a story of the Storybook, its pages done.)
    if (adv.book) {
      adv.shield = false;
      this.book?.rows(msg.bk);
    }
    // (On a stage of Melody Isle, its songs got right.)
    if (adv.gig) {
      adv.shield = false;
      this.gig?.rows(msg.gg);
    }
    // (On a chapter told in battles, how each is going, and no bubble.)
    if (adv.battles) {
      adv.shield = false;
      for (const row of Array.isArray(msg.b) ? msg.b : []) {
        const b = adv.battles.get(row?.[0]);
        if (b) readBattleRow(b, row);
      }
    }
    // (On a chapter told in challenges, how each is going, and no bubble.)
    if (adv.quests) {
      adv.shield = false;
      for (const row of Array.isArray(msg.q) ? msg.q : []) {
        const q = adv.quests.get(row?.[0]);
        if (q) readRow(q, row);
      }
    }
    this.emit('adventure');
  }

  // One of Toon Isle's battles won (shared/isle-battles.js), its lamp lit on
  // the Sky Lantern; yours (you were there), a quiz for a chest key a little
  // while after, as for a camp freed.
  battleDone(msg) {
    const mine = battleWon(this, msg);
    if (mine) {
      this.profile.count('freed');
      this.offerKeyQuiz(false, KEY_OFFER_MS);
    }
    this.emit('adventure');
  }

  // A page of a story of the Storybook done (shared/book/tale.js), its bookmark
  // lit; yours (you were there, or near), a quiz for a chest key a little while
  // after, as for a camp freed.
  bookmarkLit(msg) {
    const mine = this.book?.bookmark(msg);
    if (mine && !msg.won) {
      this.profile.count('freed');
      this.offerKeyQuiz(false, KEY_OFFER_MS);
    }
    this.emit('adventure');
  }

  // A song of a stage of Melody Isle got right (shared/gig/gig.js), with
  // everyone who played it; yours, a quiz for a chest key a little while
  // after, as for a camp freed. (Or, won, the boss's: islandWon says.)
  songDone(msg) {
    this.gig?.song(msg);
    const mine = Array.isArray(msg.by) && msg.by.includes(this.pid);
    if (mine && !msg.won) {
      this.profile.count('freed');
      this.offerKeyQuiz(false, KEY_OFFER_MS);
    }
    this.emit('adventure');
  }

  // A nightmare of the Land of Nod over (shared/nod/dream.js), its lamp lit by
  // the night-light; yours (you were there), a quiz for a chest key a little
  // while after, as for a camp freed.
  nightmareOver(msg) {
    const mine = this.nod?.over_(msg);
    if (mine && !msg.won) {
      this.profile.count('freed');
      this.offerKeyQuiz(false, KEY_OFFER_MS);
    }
    this.emit('adventure');
  }

  // Whether (x, z) is still under the Cloud Blanket on Toon Isle: nothing
  // there is drawn until someone gets there (isle-battles-view.js).
  inFog(x, z) {
    const fog = this.adventure?.fog;
    return fog ? !fogSeen(fog, x, z) : false;
  }

  // One of Jinx's challenges beaten (shared/isle-quests.js), its lock lit on
  // the bell's cage; yours, a quiz for a chest key a little while after, as
  // for a camp freed.
  questDone(msg) {
    const mine = questBeaten(this, msg);
    if (mine) {
      this.profile.count('freed');
      this.offerKeyQuiz(false, KEY_OFFER_MS);
    }
    this.emit('adventure');
  }

  campFreed(msg) {
    const adv = this.adventure;
    const c = adv?.camps.get(msg.id);
    if (!c) return;
    Object.assign(c, { freed: true, progress: 1, friends: 0, guarded: false });
    const left = [...adv.camps.values()].filter((o) => o.kind === 'camp' && !o.freed).length;
    if (this.near(c.x, c.y, c.z, 60)) {
      this.sound.play('fanfare');
      this.renderer.effects.sparkles(c.x, c.y + (c.flag?.top ?? 4), c.z, 30, ['#ffd84d', '#ffffff', '#5cc3f2', '#7fe08c']);
    }
    const mine = Array.isArray(msg.by) && msg.by.includes(this.pid);
    if (mine) this.profile.count('freed');
    // A camp you helped free: a quiz for a chest key, a little while after.
    if (mine) this.offerKeyQuiz(false, KEY_OFFER_MS);
    // The gate it opened (Adventure Isle's), crumbling away in sparkles.
    if (Array.isArray(msg.gate) && msg.gate.length === 3 && msg.gate.every(Number.isFinite)) {
      const [x, y, z] = msg.gate;
      if (this.near(x, y, z, 80)) {
        this.renderer.effects.sparkles(x + 0.5, y + 1.5, z + 0.5, 40, ['#ffd84d', '#ffffff', '#b98cff', '#7fe08c']);
        for (let i = 0; i < 6; i++) this.renderer.effects.dust(x + 0.5 + (Math.random() - 0.5) * 4, y, z + 0.5 + (Math.random() - 0.5) * 4);
        this.sound.play('creak');
      }
    }
    const line = adv.story.freed[c.id - 1];
    if (line) {
      this.emit('toast', { icon: '🚩', text: `${line}${mine ? ' It is a safe place now.' : ''}` });
    } else {
      const more = left ? ` ${left === 1 ? 'One more camp' : `${left} more camps`} to free!` : '';
      this.emit('toast', { icon: '🚩', text: mine ? `You freed ${this.campLabel(c)}! It is a safe place now.${more}` : `${this.campLabel(c)} is free!${more}` });
    }
    this.emit('adventure');
  }

  // Every camp free: the boss's bubble popped.
  shieldDown() {
    const adv = this.adventure;
    if (!adv?.shield) return;
    adv.shield = false;
    for (const e of this.monsters.values()) {
      const p = e.model.group.position;
      if (isBoss(e.kind) && this.near(p.x, p.y, p.z, 60)) this.renderer.effects.sparkles(p.x, p.y + 1.2, p.z, 30, ['#cdeeff', '#ffffff', '#ffd84d']);
    }
    this.sound.play('shield');
    const boss = this.bossInfo();
    this.emit('toast', { icon: '🫧', text: `Every camp is free! ${boss.name}’s bubble popped. Off to the ${adv.story.lair}, and pop ${boss.kind === 'moltok' ? 'it' : 'him'}!` });
    // (And the boss, out of its bubble, has something to say about it.)
    bossSays(this, boss.kind, 'before');
    this.emit('adventure');
  }

  // The lair's boss bopped: a heart off it, or a boing off its bubble.
  kingHit(msg) {
    const entry = this.monsters.get(msg.id);
    const p = entry?.model.group.position;
    if (msg.shielded) {
      entry?.model.bubbleBounce?.();
      if (p && this.near(p.x, p.y, p.z, 30)) this.sound.play('bubble');
      if (msg.by === this.pid && performance.now() > (this.toldBubble ?? 0)) {
        this.toldBubble = performance.now() + 8000;
        this.emit('toast', { icon: '🫧', text: `${this.bossInfo().name} is safe in a bubble until every camp is free!` });
      }
      return;
    }
    if (this.adventure && Number.isInteger(msg.hearts)) this.adventure.king = { hearts: msg.hearts, max: msg.max, second: msg.second === true || this.adventure.king?.second === true };
    // The last boss of an episode (King Grumble, Queen Grizzle) puffing up,
    // at the very end of its tale.
    if (msg.second) {
      if (p) {
        this.renderer.effects.sparkles(p.x, p.y + 1.5, p.z, 60, ['#b18cff', '#ffd84d', '#ff8fc4', '#ffffff']);
        this.renderer.shake(0.35);
      }
      this.sound.play('roar');
      const boss = this.bossInfo();
      bossSays(this, boss.kind, 'again');
      this.emit('toast', { icon: '😤', text: `${boss.name} puffs ${boss.she ? 'herself' : 'himself'} up, bigger and grumpier than ever — and gets half ${boss.she ? 'her' : 'his'} hearts back! Keep at ${boss.she ? 'her' : 'him'}, together!` });
    }
    if (entry) entry.model.squash = msg.dazed ? 0.6 : 0.45;
    if (entry) entry.flashUntil = performance.now() + FLASH_MS;
    if (p && this.near(p.x, p.y, p.z, 40)) {
      this.renderer.effects.sparkles(p.x, p.y + 1.4, p.z, msg.dazed ? 36 : 14, ['#ffd84d', '#ffffff', '#ff8fc4']);
      this.renderer.effects.bang(p.x, p.y + 2.3, p.z);
      this.sound.play('ouch');
    }
    this.critNews(msg, p, entry ? bodyOf(entry.kind).height : 0, entry);
    this.emit('adventure');
  }

  // A camp's monsters ambushing whoever is raising its flag, half way up (on
  // the isle's higher stages): more of them come running.
  ambushed(msg) {
    const c = this.adventure?.camps.get(msg.id);
    if (!c) return;
    const near = this.near(c.x, c.y, c.z, c.r + 20);
    if (near) {
      this.sound.play('grumble', { big: true });
      this.renderer.shake(0.15);
    }
    this.emit('toast', { icon: '⚔️', text: `An ambush at ${this.campLabel(c)}! ${msg.n > 1 ? `${msg.n} more monsters come` : 'Another monster comes'} running to pull the flag down — pop them, then keep raising it!` });
  }

  // A boss (or a Little Yeti) landing from a stomp: a ring rushing out over
  // the ground, dust, a thump, and the ground shaking under anyone near.
  stomped(msg) {
    if (![msg.x, msg.y, msg.z].every(Number.isFinite) || !this.me) return;
    const d = Math.hypot(this.me.body.x - msg.x, this.me.body.z - msg.z);
    if (d > 60) return;
    // (A Little Yeti's stomp reaches less far than King Grumble's: msg.r.)
    const reach = Number.isFinite(msg.r) ? msg.r : STOMP.reach;
    this.renderer.shockwave(msg.x, msg.y, msg.z, reach);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.renderer.effects.dust(msg.x + Math.cos(a) * 1.4, msg.y, msg.z + Math.sin(a) * 1.4);
    }
    this.sound.play('stomp', { near: Math.max(0.2, 1 - d / 60) });
    if (d < 14) this.renderer.shake(0.3 * (1 - d / 14));
  }

  // A beast's own moves (shared/beasts.js), as the host tells of them: a howl
  // or a chant for help, a blink away (sparkles where it was and where it is
  // now), and a heap of bones getting up again.
  beastFx(msg) {
    const fx = this.renderer.effects;
    const spot = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    if (msg.kind === 'blink') {
      if (!spot(msg.from) || !spot(msg.to) || !this.near(msg.to[0], msg.to[1], msg.to[2], 60)) return;
      const colors = ['#b18cff', '#ffffff', '#7ae0ff', '#ffd84d'];
      fx.sparkles(msg.from[0], msg.from[1] + 0.9, msg.from[2], 26, colors);
      fx.sparkles(msg.to[0], msg.to[1] + 0.9, msg.to[2], 26, colors);
      this.sound.play('blink');
      return;
    }
    if (![msg.x, msg.y, msg.z].every(Number.isFinite) || !this.near(msg.x, msg.y, msg.z, 60)) return;
    if (msg.kind === 'rise') {
      fx.dust(msg.x, msg.y, msg.z);
      this.sound.play('rattle');
    } else if (this.monsters.get(msg.id)?.kind === 'wizard') {
      fx.sparkles(msg.x, msg.y + 1.2, msg.z, 40, ['#b18cff', '#ffffff', '#7ae0ff']);
      this.sound.play('chant');
    } else {
      this.sound.play('howl');
    }
  }

  // A boss's move coming (shared/bosses.js), as the host tells of it: red
  // rings on the ground where what it threw comes down (and it flying
  // there), or where it will land from a leap; a strip on the ground the
  // way it is about to charge; or a bonk, charging into a wall.
  bossFx(msg) {
    const fx = this.renderer.effects;
    const spot = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    const ms = Math.min(4000, Math.max(100, Number(msg.ms) || 1000));
    const r = Math.min(9, Math.max(0.5, Number(msg.r) || 2));
    if (msg.kind === 'hurl') {
      if (!spot(msg.from) || !Array.isArray(msg.to)) return;
      const to = msg.to.filter(spot).slice(0, 8);
      if (!this.near(msg.from[0], msg.from[1], msg.from[2], 80)) return;
      this.monsters.get(msg.id)?.model.thrown?.();
      const what = THROWN_SOUND[msg.what] ? msg.what : 'bomb';
      // (Adventure Isle's hazards fall out of the sky, thrown by nobody.)
      this.renderer.hurl(msg.from, to, ms, r, what, ([x, y, z]) => {
        if (this.near(x, y, z, 40)) this.sound.play(THROWN_SOUND[what], { near: 0.8 });
      }, msg.sky === true);
      // (A Sky Jelly's zap, a Saucer Blob's beam and a wisp's fire charge up
      // till they strike; a falcon screeches as it goes to dive.)
      if (what === 'zap' || what === 'beam' || what === 'wispfire') this.sound.play('raycharge', { lands: ms / 1000 });
      else if (what === 'stoop') this.sound.play('caw');
      else if (!msg.sky) this.sound.play('swish');
      return;
    }
    if (![msg.x, msg.y, msg.z].every(Number.isFinite) || !this.near(msg.x, msg.y, msg.z, 80)) return;
    if (msg.kind === 'leap') {
      this.renderer.warnRing(msg.x, msg.y, msg.z, r, ms);
      this.sound.play('boing');
    } else if (msg.kind === 'rear') {
      const d = Math.min(24, Math.max(1, Number(msg.d) || 10));
      const w = Math.min(4, Math.max(0.5, Number(msg.w) || 2));
      this.renderer.warnStrip(msg.x, msg.y, msg.z, Number(msg.yaw) || 0, d, w, ms);
      // (Or an ordinary monster crouching to pounce: shared/monsters.js POUNCE.)
      const kind = this.monsters.get(msg.id)?.kind;
      const pounce = Boolean(kind) && !isBoss(kind) && !isBeast(kind);
      this.sound.play('grumble', { big: !pounce || isHeavy(kind) });
      if (pounce && !this.toldCrouch && this.near(msg.x, msg.y, msg.z, 16)) {
        this.toldCrouch = true;
        this.emit('toast', { icon: '🐾', text: 'It’s crouching to pounce! Step out of the red strip — or jump over it.' });
      }
    } else if (msg.kind === 'bonk') {
      for (let i = 0; i < 8; i++) fx.dust(msg.x + (Math.random() - 0.5) * 2, msg.y, msg.z + (Math.random() - 0.5) * 2);
      fx.stars(msg.x, msg.y + 2, msg.z, 6);
      this.sound.play('whack');
      const d = this.me ? Math.hypot(this.me.body.x - msg.x, this.me.body.z - msg.z) : Infinity;
      if (d < 14) this.renderer.shake(0.25 * (1 - d / 14));
      if (!this.toldBonk && d < 30) {
        this.toldBonk = true;
        this.emit('toast', { icon: '💥', text: `Bonk! ${this.bossInfo().name} charged into the wall and is dazed — bop now!` });
      }
    }
  }

  // The whole island free: fireworks, a fanfare, and for everyone who was
  // there, a sticker and a diamond.
  islandWon(msg) {
    const adv = this.adventure;
    if (adv) {
      Object.assign(adv, { won: true, shield: false, king: null });
      for (const c of adv.camps.values()) Object.assign(c, { freed: true, progress: 1, friends: 0, guarded: false });
      for (const q of adv.quests?.values() ?? []) q.done = true;
      for (const b of adv.battles?.values() ?? []) Object.assign(b, { done: true, state: 'done' });
      for (const n of this.nod?.nightmares.values() ?? []) Object.assign(n, { done: true, on: false });
    }
    // The Sky Lantern lit (the fifth episode), glowing over the landing.
    if (adv?.battles) this.renderer.cartoon?.setLantern(true);
    // A Golden Bell let out of its cage (the fourth episode): ding, dong.
    if (adv?.quests && [msg.x, msg.y, msg.z].every(Number.isFinite) && this.near(msg.x, msg.y, msg.z, 120)) {
      for (const [i, n] of [55, 50, 55, 50].entries()) setTimeout(() => this.adventure === adv && this.sound.play('bell', { n, big: true }), 500 + i * 650);
      this.renderer.effects.confetti(msg.x, msg.y + 4, msg.z, 140, 1.4);
    }
    const b = this.me?.body;
    const [x, y, z] = [msg.x, msg.y, msg.z].every(Number.isFinite) ? [msg.x, msg.y, msg.z] : [b?.x ?? 0, b?.y ?? 0, b?.z ?? 0];
    const now = performance.now();
    for (let i = 0; i < 10; i++) this.fireworks.push({ at: now + 300 + i * 380, x: x + (Math.random() - 0.5) * 16, y: y + 11 + Math.random() * 6, z: z + (Math.random() - 0.5) * 16 });
    this.sound.play('victory');
    const mine = Array.isArray(msg.by) && msg.by.includes(this.pid);
    // Who did what for the stage, and what it pays each (shared/adventure.js
    // stageResults), when the island tells: yours paid to you, and everyone's
    // shown in a window once the fireworks have had their moment (ui.js) —
    // after the ending film, at the end of an episode.
    const board = cleanBoard(msg.board);
    const own = board?.find((r) => r.id === this.pid && r.here);
    const after = adv?.story?.final ? ENDING_AFTER_MS + adv.story.episode.films.endingMs : WIN_OFFER_MS;
    const resultsAt = adv?.story?.final ? after : RESULTS_AFTER_MS;
    if (mine) {
      this.profile.count('kings');
      // (Beaten: 🤖 Auto may play it from now on, auto/pilot.js.)
      if (this.shared && adv?.story) this.profile.beat(adv.story.key);
      if (!board) this.profile.addToBasket('diamond', 1);
      else if (own?.gems) this.profile.addToBasket('diamond', own.gems);
      if (own?.coins) this.profile.earn(own.coins);
      // An episode of the isle's story told to its end with you there: counted
      // — and the first time, that is your ticket to the next one (isle-
      // story.js), told below and shown once the ending has played (ui.js).
      if (this.shared && adv?.story?.final) {
        const before = ticketsHeld(this.profile.data.stats);
        this.profile.count(toldKey(adv.story.episode.n));
        this.ticketWon = ticketsHeld(this.profile.data.stats).find((n) => !before.includes(n)) ?? 0;
        // And how you liked it is asked, first of all once its ending has
        // played (ui.js rateDialog).
        this.rateEpisode = { episode: adv.story.episode.n, journey: adv.journey ?? 1 };
      }
      // Everyone who freed the island gets a quiz for a golden key: it comes
      // up by itself once the fireworks have had their moment
      // (updateAdventure), after the results (ui.js stageResults). (At the
      // end of an episode, its ending film first, however long that is: ui.js
      // endingFilm.)
      this.offerKeyQuiz(true, board ? resultsAt + RESULTS_BEFORE_KEY_MS : after);
    }
    if (board) {
      this.stageResults = { rows: board, mine: own ?? null, stage: adv?.story?.n ?? 0, name: adv?.story?.name ?? '' };
      setTimeout(() => this.stageResults?.rows === board && this.emit('stage-results'), resultsAt);
    }
    if (this.dizzy) {
      this.dizzy = false;
      this.emit('dizzy', false);
    }
    const hero = msg.hero === this.pid ? 'You' : this.players.get(msg.hero)?.name;
    const boss = this.bossInfo();
    // The boss popped, after its battle (a fright of the Land of Nod says its
    // as it goes: nod/fight.js).
    if (msg.hero && !adv?.nod) bossSays(this, boss.kind, 'after', '', { at: Number.isFinite(msg.x) && Number.isFinite(msg.y) && Number.isFinite(msg.z) ? { x: msg.x, y: msg.y + (boss.body?.height ?? 2) + 1.1, z: msg.z } : null });
    const quests = Boolean(adv?.quests);
    const battles = Boolean(adv?.battles);
    const nod = Boolean(adv?.nod);
    const book = Boolean(adv?.book);
    const what = quests ? 'Every lock is open!' : nod ? 'Every nightmare is over!' : book ? `${boss.name} goes pop!` : hero ? `${hero} popped ${boss.name}!` : battles ? 'Every battle is won!' : 'Every camp is free!';
    const story = adv?.story;
    // On the isle, the chapter's ending, and the Star Shards (or the colours
    // of the rainbow, or the Golden Bells) won back so far.
    const thanks = !mine ? '' : board ? ' Rewards for everyone, by how much each helped! 🏆' : ' A diamond for everyone who helped! 💎';
    if (story) this.emit('toast', { icon: quests ? '🔔' : battles ? '🏮' : nod ? '💤' : book ? '💖' : story.episode.token.colours ? '🌈' : '⭐', text: `${hero ? (nod ? `${hero} took the last heart off ${boss.name.replace(/^The /, 'the ')}! ` : `${hero} gave ${boss.name} the last bop! `) : ''}${story.won} ${tokensBack(story)}${thanks}` });
    // Your ticket to the next episode, the first time you see this one told
    // to its end.
    if (this.ticketWon) {
      const ticket = ticketOf(this.ticketWon);
      this.emit('toast', { icon: ticket.icon, text: `You got the ${ticket.name}! It lets you into Episode ${this.ticketWon} of Adventure Isle, and it is yours to keep.` });
    }
    // The end of an episode: its ending, once the fireworks have had a moment (ui.js).
    if (story?.final) {
      this.endingBy = now + ENDING_WAIT_MS;
      setTimeout(() => this.adventure === adv && this.emit('ending'), ENDING_AFTER_MS);
    }
    else this.emit('toast', { icon: '👑', text: nod ? `${what} Sweet dreams in ${story.name}.` : `${what} ${this.world?.name ?? 'The island'} is free!${story ? '' : thanks}` });
    this.emit('adventure');
  }

  // The shared isle's stage conquered, the next one is up: { code, stage }
  // of its island (server/adventure.js), where the portal that opens by you
  // leads (ui.js, portal-view.js). Says 'next-stage'.
  setNextStage(msg) {
    const code = typeof msg?.code === 'string' && isValidCode(msg.code) && msg.code !== this.code ? msg.code : '';
    this.nextStage = code ? { code, stage: cleanStage(msg.stage) } : null;
    this.emit('next-stage');
  }

  // ------------------------------------------------ quizzes

  // How many of a quiz's questions are still to learn, by your quiz book:
  // none, and it has nothing left to ask you.
  quizLeft(level) {
    return quizProgress(this.quizBook.pages, level).left;
  }

  // A quiz (a class at school, or a key quiz), its questions picked and shuffled by chance: { level, questions, picks (the
  // answers you have given), right (how many of them were right), done }.
  // Says 'quiz', for the window taking it (ui.js). Returns true when the
  // answer was right, false when it was not, and undefined when it was no
  // answer to take (no quiz going, the quiz done, or a nonsense answer).
  // Each answer is filed in your quiz book straight away, wherever the quiz
  // is (here, at school or at a chest): a question learnt by it says so
  // (learnt), for the window to tell you.
  quizAnswer(i) {
    const q = this.quiz;
    if (!q || q.done) return;
    const ask = q.questions[q.picks.length];
    if (!ask || !Number.isInteger(i) || i < 0 || i >= ask.choices.length) return;
    const right = i === ask.answer;
    q.picks.push(i);
    if (right) q.right++;
    if (this.quizBook.file(q.level, ask.key, right)) ask.learnt = true;
    if (q.picks.length < q.questions.length) {
      this.emit('quiz');
      return right;
    }
    // The last one answered: the quiz is done, and what it pays is yours.
    q.done = true;
    // A key quiz pays a key, and nothing else: not coins, XP or the
    // quizzes' counts (the chest pays when it is opened). Right or not, its
    // offer is used up: one try for each.
    if (q.keyQuiz) {
      q.coins = 0;
      q.xp = 0;
      const at = this.keyOffers.indexOf(q.keyQuiz);
      if (at >= 0) this.keyOffers.splice(at, 1);
      if (q.right === q.questions.length && this.profile.addKey(q.keyQuiz.gold)) {
        q.key = true;
        this.profile.count('keys');
      }
      this.emit('key-offer');
      this.emit('quiz');
      return right;
    }
    q.coins = quizCoins(q.right, q.level);
    q.xp = XP_FOR.quizzes.xp + q.right * XP_FOR.quizright.xp + (q.right === q.questions.length ? XP_FOR.quizperfect.xp : 0);
    if (q.school) this.classEnded[q.level] = performance.now();
    this.profile.count('quizzes');
    this.profile.count('quizright', q.right);
    if (q.right === q.questions.length) this.profile.count('quizperfect');
    if (q.coins) this.profile.earn(q.coins);
    const b = this.me?.body;
    if (b) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp: q.xp });
    this.emit('quiz');
    return right;
  }

  // ------------------------------------------------ treasure chests

  // Q (or the Open button) by a locked treasure chest on Adventure Isle
  // (shared/treasure.js): with the key it takes (a golden key for a golden
  // chest), the island is asked to open it (the key is spent once it says
  // you did, chestNews); without, the window says how to earn one, and
  // offers a key quiz waiting for you (ui.js chestDialog).
  useChest() {
    const t = this.chestTarget;
    if (!t) return;
    this.chestAt = t;
    if (this.hasKeyFor(t)) {
      this.openChest();
      return;
    }
    this.sound.play('ui');
    this.emit('chest-open');
  }

  // Whether you have the key a chest takes: a golden key for a golden one.
  hasKeyFor(t) {
    return (t?.gold ? this.profile.data.gkeys : this.profile.data.keys) > 0;
  }

  // A key turned in the chest you are by (the one the window is for, or
  // the one beside you).
  openChest() {
    const t = this.chestAt ?? this.chestTarget;
    if (!t || !this.hasKeyFor(t)) return;
    // (In the Land of Nod, by its spot: nod/chests-view.js; in a story of the
    // Storybook, by its spot too: book/book-game.js; and on a stage of Melody
    // Isle: gig/gig-game.js.)
    if (t.nod !== undefined) this.send({ t: 'nod', op: 'chest', i: t.nod });
    else if (t.gig !== undefined) this.send({ t: 'gig', op: 'chest', i: t.gig });
    else if (t.book !== undefined) {
      this.sendMove(true);
      this.send({ t: 'book', op: 'chest', i: t.book });
    } else this.send({ t: 'chest', at: [t.x, t.y, t.z] });
  }

  // One quiz for a chest key, offered (a while after, `after` ms): after a
  // camp you helped free, or a golden key's after a stage you helped win.
  // Only when some quiz still has a question for you.
  offerKeyQuiz(gold, after = 0) {
    if (!Object.keys(QUIZ_LEVELS).some((k) => this.quizLeft(k) > 0)) return;
    this.keyOffers.push({ gold, at: performance.now() + after, told: false, quiz: null });
  }

  // The key quiz waiting first, of the level you pick: one question (one
  // you have not learnt), which earns its key if it is answered right. Its
  // question, once picked, stays the one asked, so closing the window and
  // picking again is no second try. Says 'quiz', which opens the window.
  startKeyQuiz(level) {
    const offer = this.keyOffers[0];
    if (!offer) return;
    if (!offer.quiz) {
      if (!QUIZ_LEVELS[level] || !this.quizLeft(level)) return;
      offer.quiz = { level, ...makeQuiz(level, (Math.random() * 2 ** 31) | 0, undefined, this.quizBook.pages) };
    }
    this.quiz = { ...offer.quiz, keyQuiz: offer, picks: [], right: 0, done: false };
    this.emit('quiz');
  }

  // A chest opened, as the island tells of it: everyone near sees its lid
  // fly open (render/chest-model.js) and its treasure burst out; by you,
  // your key is spent and the treasure is yours.
  chestNews(msg) {
    const { x, y, z } = msg;
    if (![x, y, z].every(Number.isInteger)) return;
    const gold = isGoldChest(this.world.get(x, y, z));
    openingChest(x, y, z);
    if (this.near(x + 0.5, y, z + 0.5, 40)) this.treasureBurst(x + 0.5, y, z + 0.5, gold);
    // The treasure taken out of it, flying to whoever opened it.
    setTimeout(() => this.treasureTaken(x + 0.5, y, z + 0.5, msg.by, gold), CHEST_TAKE_MS);
    if (msg.by === this.pid) this.chestWon(gold, { x: x + 0.5, y: y + 1, z: z + 0.5 });
  }

  // A fake golden chest found out (shared/treasure.js), as the island tells
  // of it: a Golden Mimic where it stood (already among the monsters), its
  // lid bursting up in a spray of gold for everyone near; and the chest's
  // window, if it was up for that chest, gone — there is no chest there now.
  mimicNews(msg) {
    const { x, y, z } = msg;
    if (![x, y, z].every(Number.isInteger)) return;
    const at = this.chestAt ?? this.chestTarget;
    if (at && at.nod === undefined && at.book === undefined && at.x === x && at.y === y && at.z === z) {
      this.chestTarget = null;
      this.chestAt = null;
      this.emit('chest-gone');
    }
    if (!this.near(x + 0.5, y, z + 0.5, 40)) return;
    const fx = this.renderer.effects;
    this.sound.play('gotcha');
    // (Out of a wooden one, fewer glints, and splinters.)
    const gold = this.monsters.get(msg.id)?.kind !== WOOD_MIMIC;
    fx.sparkles(x + 0.5, y + 0.7, z + 0.5, gold ? 50 : 30, gold ? ['#ffd84d', '#ffcc33', '#fff3a0', '#ffffff'] : ['#ffd84d', '#c98a4a', '#8a5a2b', '#ffffff']);
    fx.dust(x + 0.5, y, z + 0.5);
    if (msg.by === this.pid) this.renderer.shake(0.25);
  }

  // A chest opened by you: your key is spent, and the treasure is yours.
  chestWon(gold, at) {
    this.profile.useKey(gold);
    const got = chestTreasure(Math.random, this.adventure?.story.level ?? 1, gold);
    const part = this.partFound(at, gold);
    this.profile.earn(got.coins);
    if (got.potion) got.potion = this.profile.findPotion();
    if (got.diamond) this.profile.addToBasket('diamond', 1);
    this.profile.count('chests');
    this.emit('reward', { ...at, xp: XP_FOR.chests.xp });
    // What was inside, shown once the lid is up (ui.js treasurePop).
    setTimeout(() => this.emit('treasure', { ...got, gold, part }), TREASURE_SHOW_MS);
  }

  // ------------------------------------------------ soul weapons

  // The soul weapon whose parts are in the golden chests here (souls.js), and
  // whether there is one for you in them still: { w, place, waits }, or null where
  // there are none.
  soulHere() {
    const adv = this.adventure;
    const w = this.shared && adv && !adv.duel ? soulOfEpisode(adv.story.episode.n) : null;
    if (!w) return null;
    const place = placeOf({ run: adv.run, journey: adv.journey, stage: adv.stage, code: this.code });
    return { w, place, waits: partWaits(this.profile.data.gear.souls, w.key, place) };
  }

  // A chest opened by you, with a part of a soul weapon in it if it holds one for
  // you — the golden chest of each island does, and very rarely one of its wooden
  // ones too (souls.js woodPartRoll): everyone near sees it rise out of the chest,
  // and then you are shown it (ui-souls.js). Whether there was one.
  partFound(at, gold) {
    const here = this.soulHere();
    const place = !here ? '' : gold ? here.place : woodPartRoll() ? woodOf(here.place) : '';
    const got = place ? this.profile.findPart(here.w.key, place) : null;
    if (!got) return false;
    const world = this.world;
    setTimeout(() => {
      this.profile.partSeen();
      if (this.world !== world || this.closed) return;
      this.send({ t: 'soul', op: 'part', w: got.key, i: got.i, at: [at.x, at.y, at.z].map((v) => +v.toFixed(2)), fresh: got.fresh });
      if (this.nod) this.nod.fight.safeUntil = Math.max(this.nod.fight.safeUntil, performance.now() + PART_SAFE_MS);
      if (this.book) this.book.safeUntil = Math.max(this.book.safeUntil, performance.now() + PART_SAFE_MS);
    }, PART_RISES_MS);
    setTimeout(() => {
      if (!this.closed) this.emit('soul-part', got);
    }, PART_SHOW_MS);
    return true;
  }

  // What someone here has come by, as the island tells it: a part risen out of a
  // chest, a weapon put together, its soul beaten, or two combined.
  soulNews(msg) {
    const p = this.players.get(msg.pid);
    const mine = msg.pid === this.pid;
    const name = p?.name ?? 'A friend';
    if (msg.op === 'part') {
      const w = soulOf(msg.w);
      const part = w?.parts[msg.i];
      if (!part || !Array.isArray(msg.at) || msg.at.length !== 3 || !msg.at.every(Number.isFinite)) return;
      const [x, y, z] = msg.at;
      if (this.near(x, y, z, 60)) {
        const up = this.nod ? this.nod.space.up(x, y, z) : UP;
        const body = () => {
          const root = this.players.get(msg.pid)?.avatar?.root.position;
          return root ? { x: root.x + up.x * 0.9, y: root.y + up.y * 0.9, z: root.z + up.z * 0.9 } : null;
        };
        this.renderer.partBeam({ x: x - up.x * 0.6, y: y - up.y * 0.6, z: z - up.z * 0.6 }, up, w.key, msg.i, body);
        this.sound.play('soul-beam', { near: mine ? 1 : 0.5 });
        this.renderer.shake(mine ? 0.25 : 0.1);
      }
      if (!mine) this.emit('toast', { icon: part.icon, text: `${name} found the ${part.name} of ${w.name}!` });
      return;
    }
    if (mine) return;
    if (msg.op === 'forged' && soulOf(msg.w)) this.emit('toast', { icon: '⚒️', text: `${name} put ${soulOf(msg.w).name}, ${soulOf(msg.w).title}, together!` });
    else if (msg.op === 'won' && soulOf(msg.w)) this.emit('toast', { icon: soulOf(msg.w).icon, text: `${name} beat ${soulOf(msg.w).soul.name}: ${soulOf(msg.w).name} is theirs!` });
    else if (msg.op === 'fused' && soulWeapon(msg.key)) this.emit('toast', { icon: '💫', text: `${name} combined two soul weapons into ${soulWeapon(msg.key).name}!` });
    else if (msg.op === 'traded' && msg.with !== this.pid) this.emit('toast', { icon: '🤝', text: `${name} and ${this.players.get(msg.with)?.name ?? 'a friend'} traded parts of soul weapons!` });
  }

  // ------------------------------------------------ trading parts

  // A trade of soul weapon parts with a friend here (trades.js), as the island tells
  // it: the one you are in or are asked to (s), or null. Done, the parts you gave go
  // out of yours and those you got come in, at once ('trade-done'); over without a
  // trade, 'trade-end' says why (by: who stopped it, gone: who left, late: the one
  // asked never came).
  tradeNews(msg) {
    const s = msg.s && typeof msg.s === 'object' && Array.isArray(msg.s.give) ? msg.s : null;
    // (Not one you stopped, as the island may tell of it once more on the way.)
    this.trade = s && (s.a === this.pid || s.b === this.pid) && s.id !== this.tradeStopped ? s : null;
    const d = msg.done ?? msg.end;
    const side = d?.a === this.pid ? 0 : d?.b === this.pid ? 1 : -1;
    if (msg.done && side >= 0 && Array.isArray(msg.done.give)) {
      const got = this.profile.tradeParts(msg.done.give[side], msg.done.give[1 - side]);
      this.sound.play('soul-trade');
      this.emit('trade-done', { id: d.id, with: side ? d.a : d.b, ...got });
    } else if (msg.end && side >= 0) this.emit('trade-end', { ...msg.end, with: side ? d.a : d.b });
    this.emit('trade');
  }

  // Asking someone here to trade (their pid); coming to the trade you are asked to;
  // what you put in ([[key, i, how many], ...]) and the parts you lack ([[key, i],
  // ...]); ✅ Trade! (or not yet) to it as you last saw it; and stopping, or not now.
  tradeAsk(pid) {
    this.send({ t: 'trade', op: 'ask', to: pid });
  }

  tradeJoin() {
    if (this.trade?.b === this.pid && !this.trade.here) this.send({ t: 'trade', op: 'join', id: this.trade.id });
  }

  tradeGive(give, wants) {
    if (this.trade) this.send({ t: 'trade', op: 'give', id: this.trade.id, give, wants });
  }

  tradeOk(on) {
    if (this.trade) this.send({ t: 'trade', op: 'ok', id: this.trade.id, v: this.trade.v, on });
  }

  tradeClose() {
    if (!this.trade) return;
    this.send({ t: 'trade', op: 'close', id: this.trade.id });
    this.tradeStopped = this.trade.id;
    this.trade = null;
    this.emit('trade');
  }

  // The treasure whirling up out of a chest and flying, coin after coin, to
  // whoever opened it (by: their pid), if they are in sight.
  treasureTaken(x, y, z, by, gold) {
    if (!this.near(x, y, z, 40)) return;
    const p = this.players.get(by)?.avatar?.root.position;
    const fx = this.renderer.effects;
    fx.sparkles(x, y + 0.8, z, 14, ['#ffd84d', '#fff3b0', '#ffffff']);
    if (!p) return;
    const n = gold ? 26 : 16;
    for (let i = 0; i < n; i++) {
      const life = 0.45 + Math.random() * 0.2;
      const [sx, sy, sz] = [x + (Math.random() - 0.5) * 0.4, y + 0.7 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.4];
      fx.add(i % 5 ? 'coin' : 'sparkle', sx, sy, sz, { vx: (p.x - sx) / life, vy: (p.y + 1 - sy) / life, vz: (p.z - sz) / life, color: i % 3 ? '#ffd84d' : '#ffe98a', size: 0.17 + Math.random() * 0.06, life, spin: 10, delay: (i / n) * CHEST_TAKE_SECS });
    }
  }

  // A chest's lid flying open: a rattle, the creak and a burst of light,
  // then coins and sparkles fountaining out of it and a bright chord, and
  // for a golden chest, confetti too. Timed to the model's lid
  // (render/chest-model.js CHEST_OPENING).
  treasureBurst(x, y, z, gold) {
    const fx = this.renderer.effects;
    this.sound.play('treasure', { gold });
    setTimeout(() => {
      fx.sparkles(x, y + 0.7, z, gold ? 40 : 24, ['#ffd84d', '#fff3b0', '#ffffff', gold ? '#c78cff' : '#ffb84d']);
      for (let i = 0; i < (gold ? 34 : 20); i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 0.6 + Math.random() * 1.6;
        fx.add('coin', x, y + 0.6, z, { vx: Math.cos(a) * s, vy: 4.5 + Math.random() * 3, vz: Math.sin(a) * s, color: i % 3 ? '#ffd84d' : '#ffe98a', size: 0.2 + Math.random() * 0.08, life: 1.1 + Math.random() * 0.5, gravity: 11, spin: 8, delay: i * 0.02 });
      }
      for (let i = 0; i < 10; i++) fx.add('star', x, y + 0.9, z, { vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2, size: 0.22 + Math.random() * 0.12, life: 1.3, drag: 0.8, color: ['#ffd84d', '#ffffff', '#fff3a0'][i % 3], delay: 0.1 + i * 0.04 });
      if (gold) fx.confetti(x, y + 1, z, 90, 0.8);
    }, OPEN_BURST_MS);
  }

  // The quiz window closed: a quiz half done simply goes, to be begun afresh
  // if you like (nothing was earned from it yet).
  closeQuiz() {
    this.quiz = null;
  }

  // A friend helped someone up (by 0: the island did, being freed).
  helped(msg) {
    const p = this.players.get(msg.pid);
    if (p) p.dizzy = false;
    const at = p?.avatar?.root.position;
    if (at && this.near(at.x, at.y, at.z, 30)) this.renderer.effects.hearts(at.x, at.y + 1.6, at.z, 5);
    const helper = msg.by ? this.players.get(msg.by) : null;
    if (msg.pid === this.pid) {
      this.dizzy = false;
      this.emit('dizzy', false);
      this.setHp(msg);
      this.sound.play('helpup');
      this.emit('toast', { icon: '🤝', text: helper ? `${helper.name} helped you up!` : 'Up you get!' });
    } else if (msg.by === this.pid) {
      this.profile.count('helped');
      this.sound.play('helpup');
      this.emit('toast', { icon: '🤝', text: `You helped ${p?.name ?? 'your friend'} up!` });
    }
  }

  // Someone drank an HP potion (shop.js): hearts over them wherever they
  // stand, and their HP — and their feet, if they sat dizzy — their own
  // again. What it filled up to is in the message ({ hp, max }).
  healed(msg) {
    const p = this.players.get(msg.pid);
    if (p) p.dizzy = false;
    const mine = msg.pid === this.pid;
    const at = mine ? this.me?.body : p?.avatar?.root.position;
    if (at && this.near(at.x, at.y, at.z, 30)) {
      this.renderer.effects.hearts(at.x, at.y + 1.6, at.z, 5);
      this.renderer.effects.sparkles(at.x, at.y + 1.2, at.z, 8, ['#ff8fc4', '#ffffff', '#b18cff']);
    }
    if (!mine) return;
    this.dizzy = false;
    this.emit('dizzy', false);
    this.setHp(msg);
    this.sound.play('sip');
    this.emit('toast', { icon: '🧪', text: 'Glug glug… HP filled right up!' });
  }

  // Dizzy too long, with no friend coming: back to the nearest safe place.
  cameHome(msg) {
    const p = this.players.get(msg.pid);
    if (p) p.dizzy = false;
    if (msg.pid !== this.pid || !this.me) return;
    this.setHp(msg);
    // (Sent back from past a gate of the isle that is still shut: room.js sendBack.)
    if (msg.why === 'gate') this.goHome(msg.at, 'There is no way round a gate! Free the camp before it, and it opens. Back you go.', '🚧');
    else this.goHome(msg.at, 'Back you go to the nearest safe place, with all your HP.');
  }

  // Each frame: the flags where their camps are, fireworks going off, stars
  // going round the head of anyone dizzy, and the quizzes a conquered island
  // comes offering once the fireworks have had their moment.
  updateAdventure(dt) {
    this.portal.update(dt);
    const adv = this.adventure;
    const now = performance.now();
    const keyOffer = this.keyOffers[0];
    if (keyOffer && !keyOffer.told && now >= keyOffer.at) {
      keyOffer.told = true;
      this.emit('key-offer');
    }
    if (adv) {
      for (const c of adv.camps.values()) {
        if (!c.flag) continue;
        const top = this.world.top(Math.floor(c.x), Math.floor(c.z));
        c.flag.group.position.set(c.x, top >= 0 ? top + 1 : c.y, c.z);
        c.flag.update(dt, c.progress, c.freed);
      }
      // (Or the Singing Stones singing, shinies glinting, Jinx seeing stars;
      // or Toon Isle's battles' sparks and glints.)
      if (adv.quests) questFrame(this, now);
      if (adv.battles) battleFrame(this, now);
      // Come along after the boss's bubble popped: it has something to say
      // as soon as you see it (boss-voice.js).
      if (!adv.shield && !adv.won && adv.camps.size) bossSays(this, this.bossInfo().kind, 'before');
      bossVoiceFrame(this, now);
    }
    while (this.fireworks.length && this.fireworks[0].at <= now) {
      const f = this.fireworks.shift();
      this.renderer.effects.firework(f.x, f.y, f.z);
      if (this.near(f.x, f.y, f.z, 90)) this.sound.play('pop');
    }
    const t = now / 1000;
    for (const p of this.players.values()) {
      if (!(p.me ? this.dizzy : p.dizzy) || !p.avatar) continue;
      const a = this.nod ? this.nod.over(p, 0) : p.avatar.root.position;
      if (this.book) {
        this.renderer.effects.dizzy(a.x, a.y + p.avatar.sitTop + 0.12, a.z, t, 0.24);
        continue;
      }
      if (this.near(a.x, a.y, a.z, 40)) this.renderer.effects.dizzy(a.x, a.y + p.avatar.sitTop + 0.12, a.z, t, 0.24);
    }
  }

  // ------------------------------------------------ a tower defense island

  // The road, the pads and the Star Stone, as the island tells of them as you arrive.
  setDefense(d) {
    this.defense = null;
    const point = (o) => (o && [o.x, o.y, o.z].every(Number.isFinite) ? { x: o.x, y: o.y, z: o.z } : null);
    if (d && Array.isArray(d.path) && Array.isArray(d.pads) && point(d.stone) && point(d.gate)) {
      const pads = d.pads.filter((p) => Number.isInteger(p?.id) && point(p)).map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, level: 0 }));
      this.defense = { path: d.path.filter((c) => Array.isArray(c) && c.every(Number.isFinite)), pads, stone: point(d.stone), gate: point(d.gate), wave: 1, waves: 10, state: 'ready', hearts: 10, max: 10, bricks: 0, left: 0 };
      this.defenseNews(d);
    }
    this.emit('defense');
  }

  // The wave, the Star Stone's hearts, the bricks and the towers, as they change.
  defenseNews(msg) {
    const d = this.defense;
    if (!d) return;
    const int = (v, was) => (Number.isInteger(v) ? v : was);
    d.wave = int(msg.w, d.wave);
    d.waves = int(msg.n, d.waves);
    d.state = DEFENSE_STATES[msg.s] ?? d.state;
    d.hearts = int(msg.h, d.hearts);
    d.max = int(msg.hm, d.max);
    d.bricks = int(msg.b, d.bricks);
    d.left = int(msg.l, d.left);
    if (Array.isArray(msg.lv)) d.pads.forEach((p, i) => (p.level = Math.max(0, Math.min(MAX_LEVEL, msg.lv[i] | 0))));
    this.emit('defense');
  }

  // Towers blowing bubbles: each one flying from the top of its tower to
  // the monster it is after.
  zapped(msg) {
    const d = this.defense;
    if (!d || !Array.isArray(msg.z)) return;
    const now = performance.now();
    for (const [padId, id] of msg.z) {
      const pad = d.pads.find((p) => p.id === padId);
      const entry = this.monsters.get(id);
      if (!pad || !entry) continue;
      const from = towerTop(pad, Math.max(1, pad.level));
      const to = entry.model.group.position;
      if (!this.near(from.x, from.y, from.z, 60)) continue;
      this.renderer.effects.bubbleShot(from.x, from.y, from.z, to.x, to.y + 0.5, to.z);
      entry.model.squash = Math.max(entry.model.squash ?? 0, 0.25);
      if (now > (this.zapSoundAt ?? 0) && this.near(from.x, from.y, from.z, 25)) {
        this.zapSoundAt = now + 120;
        this.sound.play('blow');
      }
    }
  }

  // A monster got to the Star Stone: a heart off it.
  leaked(msg) {
    const d = this.defense;
    if (!d) return;
    if (Number.isInteger(msg.hearts)) d.hearts = msg.hearts;
    this.dropMonster(msg.id);
    const s = d.stone;
    if (this.near(s.x, s.y, s.z, 60)) {
      this.renderer.effects.sparkles(s.x, s.y + 2, s.z, 16, ['#b18cff', '#ffffff', '#7b4fd0']);
      this.renderer.effects.bang(s.x, s.y + 3.5, s.z);
      this.sound.play('ouch');
    }
    if (performance.now() > (this.toldLeak ?? 0)) {
      this.toldLeak = performance.now() + 15000;
      this.emit('toast', { icon: '🌟', text: `A monster got to the Star Stone! ${d.hearts} ${d.hearts === 1 ? 'heart' : 'hearts'} left. Build more towers by the road!` });
    }
    this.emit('defense');
  }

  // A wave on its way, seen off, or lost (the Star Stone out of hearts);
  // with the last one seen off, the island is safe: fireworks over the
  // Star Stone, and a sticker and a diamond for everyone there.
  waveNews(msg) {
    const d = this.defense;
    if (!d) return;
    const n = msg.wave | 0;
    if (msg.k === 'start') {
      d.state = 'march';
      this.sound.play('grumble', { big: true });
      const by = msg.by === this.pid ? '' : `${this.players.get(msg.by)?.name ?? 'A friend'} pressed Start. `;
      this.emit('toast', { icon: '🌊', text: `${by}Wave ${n} is coming! Here they come out of the gate…` });
    } else if (msg.k === 'lost') {
      d.state = 'ready';
      this.sound.play('no');
      this.emit('toast', { icon: '💫', text: `The monsters got the Star Stone! It shines again. Build more towers and try wave ${n} again!` });
    } else if (msg.k === 'clear') {
      const mine = Array.isArray(msg.by) && msg.by.includes(this.pid);
      if (msg.won) {
        d.state = 'won';
        const s = d.stone;
        const now = performance.now();
        for (let i = 0; i < 10; i++) this.fireworks.push({ at: now + 300 + i * 380, x: s.x + (Math.random() - 0.5) * 16, y: s.y + 11 + Math.random() * 6, z: s.z + (Math.random() - 0.5) * 16 });
        this.sound.play('victory');
        if (mine) {
          this.profile.count('defended');
          this.profile.addToBasket('diamond', 1);
        }
        this.emit('toast', { icon: '🏆', text: `Every wave is seen off! ${this.world?.name ?? 'The island'} is safe!${mine ? ' A diamond for everyone who helped! 💎' : ''}` });
      } else {
        d.state = 'ready';
        this.sound.play('fanfare');
        this.emit('toast', { icon: '🎉', text: `Wave ${n} seen off! 🧱 ${msg.bricks | 0} bricks for it. Press Start when you are ready for wave ${n + 1}.` });
      }
    }
    this.emit('defense');
  }

  // A tower built on a pad, or made bigger.
  towerBuilt(msg) {
    const d = this.defense;
    const pad = d?.pads.find((p) => p.id === msg.pad);
    if (!pad) return;
    pad.level = Math.max(0, Math.min(MAX_LEVEL, msg.level | 0));
    const top = towerTop(pad, pad.level);
    if (this.near(top.x, top.y, top.z, 50)) {
      this.renderer.effects.sparkles(top.x, top.y, top.z, 24, ['#ffd84d', '#ffffff', '#5cc3f2']);
      this.sound.play('stamp');
    }
    if (msg.by === this.pid) {
      this.profile.count('towers');
      if (pad.level === 1 && !this.toldTower) {
        this.toldTower = true;
        this.emit('toast', { icon: '🏰', text: 'A tower! It blows bubbles at monsters going by. Build by it again to make it bigger.' });
      }
    }
    this.emit('defense');
  }

  // What the Build button does here: build on (or make bigger) the pad
  // you stand by, or, by none, start the next wave. Null: nothing to do.
  defendTarget() {
    const d = this.defense;
    if (!d || !this.me || this.riding || this.aboard || d.state === 'won') return null;
    const b = this.me.body;
    let pad = null;
    let near = BUILD_REACH;
    for (const p of d.pads) {
      const far = Math.hypot(p.x - b.x, p.z - b.z);
      if (far <= near && Math.abs(b.y - p.y) < 4) {
        near = far;
        pad = p;
      }
    }
    if (pad) return { pad, cost: pad.level < MAX_LEVEL ? TOWER_COST[pad.level + 1] : 0 };
    return d.state === 'ready' ? { start: true } : null;
  }

  defend() {
    const t = this.defendTarget();
    if (!t) return;
    if (t.start) this.send({ t: 'defend', cmd: 'start' });
    else if (t.cost) {
      if (this.defense.bricks < t.cost) {
        this.sound.play('no');
        this.emit('toast', { icon: '🧱', text: `That takes 🧱 ${t.cost} bricks, and there are ${this.defense.bricks}. Pop monsters to get more!` });
        return;
      }
      this.send({ t: 'defend', cmd: 'build', pad: t.pad.id });
    }
  }

  // ------------------------------------------------ gashapon machines

  // Q (or the Turn button) by a gashapon machine: its window opens.
  openGashapon() {
    const t = this.gashaTarget;
    if (!t) return;
    this.gashaAt = t;
    this.sound.play('ui');
    this.emit('gasha-open');
  }

  // The handle turned in its window (shared/gashapon.js): coins in, and a
  // capsule toy out of the machine with a sparkle. Returns what came out,
  // or null without the coins.
  turnGashapon() {
    const monster = Boolean(this.gashaAt?.monster);
    if (monster && !this.gashaHere()) {
      this.sound.play('no');
      return null;
    }
    const got = this.profile.turnGashapon(Math.random, { later: true, monster, stage: this.gashaStage() });
    if (!got) {
      this.sound.play('no');
      return null;
    }
    this.sound.play('gasha');
    const t = this.gashaAt;
    if (t) this.renderer.effects.sparkles(t.x + 0.5, t.y + 0.4, t.z + 0.5, got.toy.rare ? 14 : 8, got.toy.rare === 2 ? ['#ffd84d', '#fff3b0'] : [got.shell, '#ffffff']);
    return got;
  }

  // The capsule out of it opened (or its window closed before it was):
  // counted, with any sticker it earns.
  openCapsule(monster = false) {
    this.profile.openCapsule(monster);
  }

  // How hard Adventure Isle's stage is (as a stage of its first episode),
  // for the Monster Gashapon's odds (1 anywhere else).
  gashaStage() {
    return this.adventure?.story.level ?? 1;
  }

  // Whether the machine whose window is open is still there (the Monster
  // Gashapon goes after a while).
  gashaHere() {
    const t = this.gashaAt;
    return Boolean(t) && isGashapon(this.world.get(t.x, t.y, t.z));
  }

  // The Monster Gashapon turned up somewhere on the island, or went: told
  // to everyone, with a sparkle where it is if it is near.
  gashaNews(msg) {
    const { x, y, z } = msg;
    if (![x, y, z].every(Number.isInteger)) return;
    if (msg.gone) {
      if (this.gashaAt && this.gashaAt.x === x && this.gashaAt.y === y && this.gashaAt.z === z) this.emit('gasha-gone');
      this.emit('toast', { icon: '👾', text: 'The Monster Gashapon has gone! It will turn up again somewhere else.' });
      return;
    }
    const me = this.me?.body;
    const far = me ? Math.hypot(me.x - x - 0.5, me.z - z - 0.5) : 0;
    const way = me ? compass(x + 0.5 - me.x, z + 0.5 - me.z) : '';
    this.emit('toast', { icon: '👾', text: `A Monster Gashapon turned up${me ? ` ${Math.round(far)} steps ${way} of you` : ''}! Follow the light to it for a monster figure, before it goes.` });
    this.sound.play('fanfare');
    if (this.near(x + 0.5, y, z + 0.5, 60)) this.renderer.effects.sparkles(x + 0.5, y + 1.2, z + 0.5, 30, ['#b18cff', '#7fe08c', '#ffffff']);
  }

  closeGashapon() {
    this.gashaAt = null;
  }

  // ------------------------------------------------ pianos

  // Q (or the Play button) by a piano: its keyboard opens.
  // You sit down on the bench in front of its keys, facing it, hands on
  // the keys (render/avatar.js ANIM.piano), and stay there till it closes.
  openPiano() {
    const t = this.pianoTarget;
    const seat = t && pianoSeat(this.world, t.x, t.y, t.z);
    if (!seat) return;
    const b = this.me.body;
    if (b.flying) {
      b.flying = false;
      this.emit('fly', false);
    }
    this.pianoAt = t;
    this.atPiano(seat);
    this.sound.play('place', { kind: 'wood' });
    this.emit('piano-open');
    this.emit('ride');
  }

  // On the bench at the piano being played, and seen to be (sent at once).
  atPiano(seat) {
    const me = this.me;
    Object.assign(me.body, { x: seat.x, y: seat.y, z: seat.z, vx: 0, vy: 0, vz: 0, onGround: true, inWater: false, flying: false });
    me.yaw = seat.yaw;
    me.speed = 0;
    me.anim = ANIM.piano;
  }

  // At the piano, staying put; if the piano goes (someone picked it up),
  // its keyboard closes.
  stayAtPiano(dt) {
    const t = this.pianoAt;
    const seat = pianoSeat(this.world, t.x, t.y, t.z);
    if (!seat) {
      this.emit('piano-gone');
      this.closePiano();
      return;
    }
    this.atPiano(seat);
    const a = this.players.get(this.pid)?.avatar;
    if (a) {
      a.root.position.set(seat.x, seat.y, seat.z);
      a.root.rotation.y = seat.yaw;
      a.update(dt, ANIM.piano, 0);
      a.shadow.visible = false;
    }
  }

  // A key played (MIDI note n) on the open piano: heard at once, a note
  // floats up from the piano, and it goes to the island for friends to
  // hear (shared/piano.js).
  // A note on the piano you sit at; one your own song plays back (counts
  // false) sounds and goes to the island the same, but is not one you played.
  playPiano(n, counts = true) {
    const t = this.pianoAt;
    if (!t) return;
    this.sound.piano(n, { grand: t.grand });
    this.players.get(this.pid)?.avatar?.pianoNote(n);
    this.pianoFx(t, n);
    this.send({ t: 'piano', n, at: [t.x, t.y, t.z] });
    if (counts) this.profile.count('notes');
  }

  // A song followed all the way through on the piano.
  playedTune() {
    this.profile.count('tunes');
    this.sound.play('fanfare');
    const t = this.pianoAt;
    if (t) this.renderer.effects.sparkles(t.x + 0.5, t.y + 1.2, t.z + 0.5, 16);
  }

  // Up off the bench, standing where it was.
  closePiano() {
    const t = this.pianoAt;
    if (!t) return;
    this.pianoAt = null;
    const b = this.me.body;
    Object.assign(b, { y: b.y - BENCH_H, vx: 0, vy: 0, vz: 0, onGround: false });
    unstick(this.world, b);
    this.me.anim = ANIM.idle;
    this.emit('ride');
  }

  // ------------------------------------------------ TVs

  // Q (or the Watch button) by a TV: its picture opens (shared/tv.js).
  openTv() {
    const t = this.tvTarget;
    if (!t) return;
    this.tvAt = t;
    this.sound.play('ui');
    this.emit('tv-open');
  }

  // Flipped to channel i on the TV being watched: counted for XP and the
  // Channel Surfer sticker.
  watchChannel(i) {
    if (!this.tvAt || i === this.tvChannel) return;
    this.tvChannel = i;
    this.sound.play('ui');
    this.profile.count('channels');
  }

  closeTv() {
    this.tvAt = null;
    this.danceAlong(false);
  }

  // Watching the 🪩 Dance Party channel, you dance along: the dance emote
  // over and over (each one told to the island, so friends see you dance)
  // until you flip to another channel or stop watching, which calls this with
  // false. Sitting down, riding or flying, a round waits until you are back
  // on your feet.
  danceAlong(on) {
    this.dancing = on === true;
    if (!this.dancing) this.dancedAt = 0;
  }

  // The next round of the dance, started soon enough that it runs straight
  // on from the last (the dance emote lasts 3.2 seconds). Only the first
  // round of a dance-along counts as a dance.
  danceLoop() {
    if (!this.dancing || this.seat || this.riding || this.aboard || this.pianoAt || this.me.body.flying) return;
    if (performance.now() < this.dancedAt) return;
    const first = !this.dancedAt;
    this.dancedAt = performance.now() + 3200;
    if (!first) this.danceRepeats++;
    this.emote('dance', first);
  }

  // ------------------------------------------------ school

  // Q (or the Class button) by a chalkboard: the classes to pick from open
  // (shared/school.js).
  openClass() {
    if (!this.classTarget) return;
    this.sound.play('ui');
    this.emit('class-open');
  }

  // How long until a class of a level may begin (0: now).
  classBreak(level) {
    return breakLeft(this.classEnded[level], performance.now());
  }

  // A class begun at the chalkboard: a quiz of CLASS_SIZE questions, out of
  // the quizzes' banks (fewer when there are not that many you have not
  // learnt), unless that level's break is still on. Says 'quiz', which
  // opens the window on it (ui.js).
  startClass(level) {
    if (!QUIZ_LEVELS[level] || this.classBreak(level) > 0 || !this.quizLeft(level)) return;
    this.quiz = { level, school: true, ...makeQuiz(level, (Math.random() * 2 ** 31) | 0, CLASS_SIZE, this.quizBook.pages), picks: [], right: 0, done: false };
    this.emit('quiz');
  }

  // ------------------------------------------------ cooking classes

  // Q (or the Cook button) by a stove: the recipes to pick from open
  // (shared/cooking.js).
  openCooking() {
    if (!this.stoveTarget) return;
    this.sound.play('ui');
    this.emit('cook-open');
  }

  // How long until a recipe may be cooked again (0: now).
  cookBreak(key) {
    return cookBreakLeft(this.cookEnded[key] ?? 0, performance.now());
  }

  // A cooking class begun, its shelf laid out, unless the recipe's break is
  // still on. Says 'cooking', which opens the window on it (ui.js).
  startCooking(key) {
    if (!recipeByKey(key) || this.cookBreak(key) > 0) return;
    this.cooking = makeLesson(key, (Math.random() * 2 ** 31) | 0);
    this.emit('cooking');
  }

  // The thing at shelf place i picked up: true when it is what comes next,
  // false when not (a miss: try again), undefined when there is nothing to
  // pick. Says 'cooking'.
  cookPick(i) {
    const c = this.cooking;
    if (!c || c.done || !Number.isInteger(i)) return;
    const right = pickItem(c, i);
    if (right !== undefined) this.emit('cooking');
    return right;
  }

  // Some of the step done with your hands (shared/cooking.js workOn): true
  // when that finished it. Says 'cooking' only then, for this comes with
  // every move of a stir or a rub.
  cookWork(amount) {
    const c = this.cooking;
    if (!c || !workOn(c, amount)) return false;
    this.cooked();
    return true;
  }

  // Time going by on the heat, from the window's own clock.
  cookHeat(dt) {
    heatUp(this.cooking, dt);
  }

  // Off the heat: 'raw' (left on), 'golden' or 'dark' (the step done), or
  // undefined.
  cookTakeOut() {
    const c = this.cooking;
    const how = c ? takeOut(c) : undefined;
    if (how && how !== 'raw') this.cooked();
    return how;
  }

  // A step finished: with the last one the dish is made, its coins and XP
  // yours. Says 'cooking'.
  cooked() {
    const c = this.cooking;
    if (c.done && c.coins === undefined) {
      c.coins = cookCoins(c.right);
      c.xp = XP_FOR.dishes.xp + c.right * XP_FOR.cookright.xp;
      this.cookEnded[c.recipe] = performance.now();
      this.profile.count('dishes');
      this.profile.count('cookright', c.right);
      if (c.coins) this.profile.earn(c.coins);
      const b = this.me?.body;
      if (b) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp: c.xp });
    }
    this.emit('cooking');
  }

  // The cooking window closed: a class half done simply goes.
  closeCooking() {
    this.cooking = null;
  }

  // ------------------------------------------------ studying

  // Whether you are sitting at a study desk.
  get atStudyDesk() {
    const c = this.seat;
    return !!c && isStudyDesk(this.world.get(c.x, c.y, c.z));
  }

  // Your notebook (shared/study.js), what you know of each workbook, kept on
  // this device for whoever is playing (storage.js).
  get notebook() {
    return cleanNotebook(load('notebook', {}));
  }

  // Sitting at a study desk (or the Study button there): your workbooks open.
  openStudy() {
    if (!this.atStudyDesk) return;
    this.sound.play('ui');
    this.emit('study-open');
  }

  // A study of a workbook begun. Says 'study', which opens the window on it
  // (ui.js).
  startStudy(book) {
    if (!workbookByKey(book) || !this.atStudyDesk) return;
    this.study = { ...makeStudy(book, this.notebook, (Math.random() * 2 ** 31) | 0), learnt: 0, xp: 0 };
    this.emit('study');
  }

  // A new fact read on its card: on to being asked it.
  studySeen() {
    const s = this.study;
    if (!s || s.done || !s.asks[s.at]?.learn || s.shown) return;
    s.shown = true;
    this.emit('study');
  }

  // An answer typed: { right, fact }, or undefined for nothing to answer.
  // Each one is filed in your notebook straight away, so a study left half
  // done still counts; with the last one, what you learnt counts for XP
  // and stickers.
  studyAnswer(text) {
    const s = this.study;
    if (!s || s.done) return;
    const ask = s.asks[s.at];
    if (ask?.learn && !s.shown) return;
    const got = answerStudy(s, text);
    if (!got) return;
    const notebook = this.notebook;
    if (fileAnswer(notebook, s.book, ask, got.right)) s.learnt++;
    save('notebook', notebook);
    if (s.done) {
      s.byHeart = allByHeart(notebook);
      s.xp = XP_FOR.studies.xp + s.right * XP_FOR.studyright.xp;
      this.profile.count('studies');
      this.profile.count('studyright', s.right);
      this.profile.count('byheart', s.byHeart, { max: true });
      const b = this.me?.body;
      if (b) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp: s.xp });
    }
    this.emit('study');
    return got;
  }

  // The study window closed: a study half done simply goes, what was
  // answered already filed.
  closeStudy() {
    this.study = null;
  }

  // ------------------------------------------------ computers' screens

  // What the island's computers show, as the island tells of it (the CTB
  // island's workers' real work), drawn on their screens for everyone.
  setScreens(list) {
    const before = this.screens;
    this.screens = cleanScreens(list);
    for (const [k, sc] of this.screens) {
      const id = this.world?.get(sc.x, sc.y, sc.z);
      if (isComputer(id)) this.renderer.screens.show(k, sc, id, furnitureDrop(id, this.world.get(sc.x, sc.y - 1, sc.z)));
      else this.screens.delete(k);
    }
    for (const k of before.keys()) if (!this.screens.has(k)) this.renderer.screens.remove(k);
    if (this.screenAt) this.screenAt = this.screens.get(this.screenAt.key) ? this.screenAt : null;
    this.emit('screens');
  }

  // Q (or the Look button) by a computer with a screen: it opens big.
  openScreen() {
    const t = this.screenTarget;
    if (!t) return;
    this.screenAt = t;
    this.sound.play('ui');
    this.emit('screen-open');
  }

  closeScreen() {
    this.screenAt = null;
  }

  // ------------------------------------------------ typing at a computer

  // Q (or the Type button) by a computer that shows nobody's work: its
  // window opens, for typing practice and Word Rain (shared/typing.js).
  openComputer() {
    const t = this.computerTarget;
    if (!t) return;
    this.computerAt = t;
    this.sound.play('open');
    this.emit('computer-open');
  }

  closeComputer() {
    this.computerAt = null;
  }

  // ------------------------------------------------ dishes

  // The food on the dish in cell (x, y, z), as the island last said.
  dishFood(x, y, z) {
    return this.renderer.terrain.dishFood.get(`${x},${y},${z}`) ?? [];
  }

  // A piece of food from your basket onto the dish `t` (ui.js dishDialog),
  // or the piece at `take` off it: the island says whether it can be, and
  // only then does your basket give it up or get it back (dishHeard).
  changeDish(t, change) {
    if (this.staysAsMade) {
      this.emit('notice', { text: `${this.world.name} stays just as it is — no laying the table here!`, level: 'info' });
      return false;
    }
    if (change.put && !(this.profile.basket[change.put] > 0)) return false;
    const food = dishWith(this.dishFood(t.x, t.y, t.z), change);
    if (!food) return false;
    this.send({ t: 'dish', at: [t.x, t.y, t.z], food });
    return true;
  }

  // Every dish's food, as the island tells of it on arrival or when a dish
  // goes.
  setDishes(rows) {
    this.renderer.terrain.setDishes((Array.isArray(rows) ? rows : []).filter((r) => Array.isArray(r) && isDish(this.world.get(r[0], r[1], r[2]))));
    this.emit('dish');
  }

  // The dishes with food on them, as this page sees them, for a pet to find
  // its dinner (pets.js stepPet). None where the table cannot be laid at all.
  dishList() {
    if (this.staysAsMade) return null;
    return [...this.renderer.terrain.dishFood].map(([key, food]) => {
      const [x, y, z] = key.split(',').map(Number);
      return { x, y, z, food };
    });
  }

  // Your pet off to its dinner, and at the plate (pets.js ev.dinner and
  // ev.eat): the island tells everyone's page where it is going, so it goes
  // there on theirs too (petFx), and takes the piece off the plate itself —
  // nothing comes back to your basket, for the pet ate it.
  petDinner(ev) {
    if (ev.dinner) this.send({ t: 'pet', op: 'dinner', pid: this.pid, at: [ev.dinner.x, ev.dinner.y, ev.dinner.z] });
    if (ev.eat) this.send({ t: 'pet', op: 'eat', pid: this.pid, at: [ev.eat.x, ev.eat.y, ev.eat.z], piece: ev.eat.piece });
  }

  // A pet ate a piece off the dish at (x, y, z) (the island's word, dish
  // msg.pet): it munches, with hearts, for everyone there — on a page where
  // it is still on its way to the plate, once it gets there (ev.munch).
  petAte(x, y, z, pid) {
    const pet = this.pets.get(pid);
    if (pet && dinnerServed(pet.sim)) this.petMunch(pet);
  }

  petMunch(pet) {
    const p = pet.model.group.position;
    this.renderer.effects.hearts(p.x, p.y + pet.model.height, p.z, 4);
    if (this.near(p.x, p.y, p.z, 20)) this.sound.play('yum');
  }

  // A dish changed, by whoever: drawn so. If it was you, the piece put on
  // leaves your basket, or the one taken off goes in it — unless a pet ate
  // it (msg.pet): then it munches, with hearts.
  dishHeard(msg) {
    const [x, y, z] = msg.at;
    const was = this.dishFood(x, y, z);
    const food = Array.isArray(msg.food) ? msg.food : [];
    this.renderer.terrain.setDish(x, y, z, food);
    if (msg.pet) {
      this.petAte(x, y, z, msg.pid);
    } else if (msg.pid === this.pid) {
      const left = [...was];
      for (const key of food) {
        const i = left.indexOf(key);
        if (i >= 0) left.splice(i, 1);
        else {
          this.profile.addToBasket(key, -1);
          this.sound.play('collect');
        }
      }
      for (const key of left) {
        this.profile.addToBasket(key, 1);
        this.sound.play('pop');
      }
    }
    this.emit('dish');
  }

  // ------------------------------------------------ bridges

  // Where the gate in cell (x, y, z) leads, as the island last said: { code,
  // name, theme }, or null.
  bridgeAt(x, y, z) {
    return this.bridges.find((b) => b.x === x && b.y === y && b.z === z)?.to ?? null;
  }

  // Where the gate `t` leads from now on ({ code, name, theme }, or null for
  // nowhere), for everyone here: the island says whether it can be. For a
  // sea bridge's arch, `look`: how that island looks, if known (main.js
  // keeps the looks of islands you have been on), to see it across the sea.
  setBridge(t, to, look = '') {
    if (!this.mayBuild) {
      this.emit('notice', { text: this.staysAsMade ? `${this.world.name} stays just as it is — no building here!` : 'The island owner is the only builder right now.', level: 'warn' });
      return false;
    }
    const clean = to === null ? null : cleanBridgeTo(to, this.code);
    if (to !== null && !clean) return false;
    const seen = clean && isSeaArch(this.world.get(t.x, t.y, t.z)) ? cleanIslandLook(look) : '';
    this.send({ t: 'bridge', at: [t.x, t.y, t.z], to: clean, ...(seen ? { look: seen } : {}) });
    return true;
  }

  // A gate's way changed, by whoever (or the gate went): its mist takes the
  // colours of the island it leads to, and its name shows over it. A sea
  // bridge's goes on past the island's edge to it, or no more.
  bridgeHeard(msg) {
    if (!Array.isArray(msg.at)) return;
    const [x, y, z] = msg.at;
    const to = msg.to ? cleanBridgeTo(msg.to, this.code) : null;
    this.bridges = this.bridges.filter((b) => !(b.x === x && b.y === y && b.z === z));
    const look = to && isSeaArch(this.world.get(x, y, z)) ? cleanIslandLook(msg.look) : '';
    if (to && isBridge(this.world.get(x, y, z))) this.bridges.push({ x, y, z, to, ...(look ? { look } : {}) });
    setLanes(this.world, lanesOf(this.world, this.bridges));
    this.seaBridgesChanged();
    this.renderer.terrain.setBridges(this.bridges);
    if (to && msg.pid === this.pid && !msg.quiet) {
      this.sound.play('collect');
      this.emit('toast', { icon: '🌉', text: `This bridge goes to ${to.name} now!` });
    }
    this.emit('bridges');
  }

  // Someone here went over a bridge: where to, for their goodbye. If it was
  // the island's owner, who keeps it peer to peer, it goes with them, and
  // their friends here can follow (main.js).
  crossedHeard(msg) {
    const to = cleanBridgeTo(msg.to, this.code);
    if (!to || msg.pid === this.pid || !this.players.has(msg.pid)) return;
    this.crossers.set(msg.pid, to);
    if (msg.pid === this.host) this.hostCrossed = { name: this.players.get(msg.pid).name, to };
  }

  // Off over the bridge at the gate `t` (main.js crossBridge): everyone here
  // hears where you went.
  crossing(t) {
    this.send({ t: 'cross', at: [t.x, t.y, t.z] });
  }

  // Out along a sea bridge past its middle, on foot (`on` your body): on
  // the island it leads to now, its half of the bridge under you (main.js
  // crossSea) — once, and once more only after a step back to this side of
  // the middle (walked over, you come out short of it: a step back the way
  // you came is half a block more). Up at the fence across the middle of
  // one that cannot be walked over: why (sea-fence), once each time you
  // come up to it.
  seaCross(on) {
    const lanes = this.world.lanes;
    const lane = lanes.length && !this.watching && !this.riding && !this.aboard ? laneUnder(lanes, this.world, on) : null;
    const out = lane ? alongOf(lane, this.world, on.x, on.z) : -1;
    if (lane && !lane.shut && out > SPAN + 0.25 && this.seaArmed) {
      this.seaArmed = false;
      this.emit('sea-cross', lane);
    } else if (out < SPAN) this.seaArmed = true;
    if (lane?.shut && out > SPAN - 1.5 && this.fenceArmed) {
      this.fenceArmed = false;
      this.emit('sea-fence', lane);
    } else if (out < SPAN - 5) this.fenceArmed = true;
  }

  // Out on a sea bridge, the sky goes over to the far island's as you go
  // (its time of day and weather, as far.js knows them): half way by the
  // middle, where you cross, so nothing changes as you do. `b`: where you
  // are. Returns { time, weather }.
  skyOver(b) {
    const env = this.env;
    const w = this.world;
    const lane = w.lanes.length && this.fars && !this.watching ? laneUnder(w.lanes, w, b) : null;
    const there = lane ? this.fars.get(lane.to.code)?.env : null;
    if (!there) return env;
    const m = Math.min(1, Math.max(0, alongOf(lane, w, b.x, b.z) / (2 * SPAN)));
    // (The short way round the clock.)
    const d = ((((there.time - env.time) % 1) + 1.5) % 1) - 0.5;
    return { time: (((env.time + d * m) % 1) + 1) % 1, weather: m < 0.5 ? env.weather : there.weather };
  }

  // The sea bridges here, with what this page knows of the islands they
  // lead to (this.fars, far.js, from main.js): the height each far half
  // meets this one at (meet), and whether a fence stands across the middle
  // (shut) and why (why: 'unjoined', no half back; 'closed', the island not
  // open; 'busy'; 'steep', the halves too far apart in height to meet) —
  // then drawn, the islands with them.
  seaBridgesChanged() {
    const w = this.world;
    if (!w) return;
    const fars = new Map();
    for (const lane of w.lanes) {
      const far = this.fars?.get(lane.to.code) ?? null;
      let meet = null;
      if (far?.world) {
        const place = placeFar(lane, w, far.world, far.lanes, this.code);
        if (place.back) meet = place.back.y + place.dy;
        fars.set(lane.to.code, far);
      } else {
        // Not seen: its half as its look shows it.
        const look = lane.look ? readLook(lane.look) : null;
        const arch = look?.arches.find((a) => a.code === this.code);
        if (arch) meet = arch.y + w.sea - look.sea;
      }
      const steep = meet !== null && Math.abs(meet - lane.y) > RISE_MAX;
      lane.meet = meet ?? undefined;
      lane.shut = !(meet !== null && !steep && far?.world && far.ready);
      lane.why = !lane.shut ? '' : steep ? 'steep' : (far?.world && meet === null) || far?.why === 'unjoined' ? 'unjoined' : far?.why === 'busy' ? 'busy' : 'closed';
    }
    this.renderer.setSeaBridges(w, w.lanes, this.code, fars);
  }

  // ------------------------------------------------ the stock market

  // Q (or the Trade button) by a stock terminal: the market's window opens.
  openStocks() {
    if (!this.stockTarget) return;
    this.sound.play('ui');
    this.emit('stocks-open');
  }

  // ------------------------------------------------ robot kits

  // The robots at the island's kits, as the island tells of them on arrival.
  setKits(rows) {
    this.kits.clear();
    this.renderer.robotKits.clear();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!Array.isArray(row)) continue;
      const [x, y, z, raw] = row;
      this.showKit(x, y, z, cleanKit(raw));
    }
  }

  showKit(x, y, z, kit) {
    const key = keyOf(x, y, z);
    const id = this.world?.get(x, y, z);
    if (!kit || !isKit(id)) {
      this.kits.delete(key);
      this.renderer.robotKits.remove(key);
      return;
    }
    this.kits.set(key, kit);
    this.renderer.robotKits.show(key, id, this.world.get(x, y - 1, z), x, y, z, kit.parts);
  }

  // A kit's robot and program: nothing on it yet when none was built there.
  kitOf(t) {
    return this.kits.get(keyOf(t.x, t.y, t.z)) ?? { parts: [], code: [] };
  }

  // Q (or the 🤖 Build button) by a robot kit: its window opens.
  openKit() {
    const t = this.kitTarget;
    if (!t) return;
    if (this.settings.owned) {
      this.emit('notice', { text: `${this.world.name} stays just as it is — no building here!`, level: 'info' });
      return;
    }
    this.kitAt = t;
    this.sound.play('ui');
    this.emit('kit-open');
  }

  closeKit() {
    this.kitAt = null;
  }

  // The open kit's robot or program changed: shown at once, and kept by the
  // island for everyone.
  saveKit(raw) {
    const t = this.kitAt;
    if (!t || !isKit(this.world.get(t.x, t.y, t.z))) return;
    const kit = cleanKit(raw);
    this.showKit(t.x, t.y, t.z, kit);
    this.send({ t: 'kit', at: [t.x, t.y, t.z], kit });
  }

  // A friend changed a kit's robot or program.
  kitHeard(msg) {
    if (!Array.isArray(msg.at)) return;
    const [x, y, z] = msg.at;
    this.showKit(x, y, z, cleanKit(msg.kit));
    this.emit('kit', keyOf(x, y, z));
  }

  // ▶ On the island: the open kit's robot drives out in front of it and runs
  // its program there, for everyone to see; or it is called back.
  kitOut(out = true) {
    const t = this.kitAt;
    if (!t) return;
    this.send({ t: 'kitrun', at: [t.x, t.y, t.z], op: out ? 'run' : 'home' });
    if (out) this.ranRobot();
  }

  // The robots out on the island, as they go.
  setBots(list) {
    this.bots.clear();
    for (const b of Array.isArray(list) ? list : []) if (typeof b?.k === 'string' && [b.x, b.y, b.z, b.a].every(Number.isFinite)) this.bots.set(b.k, b);
    this.renderer.robotKits.setBots(this.bots, (k) => {
      const [x, y, z] = k.split(',').map(Number);
      return { parts: this.kits.get(k)?.parts ?? [], id: this.world?.get(x, y, z) };
    }, (x, y, z) => this.studded(x, y, z));
    this.emit('bots');
  }

  // Whether the ground something stands on at (x, y, z) is drawn with studs, for
  // it to stand on top of them.
  studded(x, y, z) {
    return this.renderer.terrain.studsOn && B.BLOCKS[this.world?.get(Math.floor(x), Math.round(y) - 1, Math.floor(z))]?.studs === true;
  }

  // A robot on the island beeping: louder the nearer you are.
  botBeep(msg) {
    const b = this.bots.get(msg.k);
    const me = this.me?.body;
    if (!b || !me || !Number.isFinite(msg.n)) return;
    const d = Math.hypot(b.x - me.x, b.y - me.y, b.z - me.z);
    if (d < 24) this.sound.beep(msg.n, Math.min(4, Math.max(0.1, Number(msg.s) || 0.3)), 1 / (1 + d / 4));
  }

  // A program run on the play mat, counted for XP and the Robot Maker sticker.
  ranRobot() {
    this.profile.count('robotruns');
  }

  // Blocks changed: a kit picked up takes its robot with it, and one turned
  // turns it round.
  kitsChanged(cells) {
    if (!this.kits.size || !cells) return;
    for (let i = 0; i < cells.length; i += 4) {
      const key = keyOf(cells[i], cells[i + 1], cells[i + 2]);
      const kit = this.kits.get(key);
      if (kit) this.showKit(cells[i], cells[i + 1], cells[i + 2], isKit(cells[i + 3]) ? kit : null);
    }
  }

  // ------------------------------------------------ feeding the fish

  // Q (or the 🐟 Feed button) beside a fish tank or a fish bowl: a pinch of
  // flakes goes onto the water (shared/fishtank.js), the fish dart over and
  // nibble them up, and everyone on the island sees it — the island passes the
  // pinch to them all, so when it says the fish are full, no one sees flakes.
  feedFish() {
    const t = this.tankTarget;
    if (!t) return;
    this.send({ t: 'fish', at: [t.x, t.y, t.z] });
  }

  // A pinch the island passed on, from whoever fed the tank in cell (x, y, z):
  // flakes on its water and its fish darting over to nibble them up, with a
  // heart or two rising.
  pinchTank(t) {
    if (!this.renderer.feedFish(t.x, t.y, t.z)) return;
    this.sound.play('water');
    this.renderer.effects.hearts(t.x + 0.5, t.y + 0.9, t.z + 0.5, 2);
  }

  // ------------------------------------------------ a birthday party

  // The clock a party goes by here (shared/party.js): the renderer's, so it
  // keeps to what is drawn.
  get partyNow() {
    return this.renderer.time * 1000;
  }

  // What of a birthday party is beside you to use, or a real sweet or real food
  // to eat (shared/sweets.js), whichever is nearer, or null. A chair plainly
  // nearer to you than it wins, so you can walk up to one at the table and
  // sit; otherwise it is the chair that waits, as the gap beside the cake has
  // chairs either side of it.
  partyBeside(on) {
    if (this.watching || this.riding || this.aboard || this.dizzy || this.hooping || on.flying || this.atStudyDesk || (!this.seat && !on.onGround)) return null;
    // Sitting up at a table, that is: not from your bed or the hot tub.
    if (this.seat && seatOf(this.world.get(this.seat.x, this.seat.y, this.seat.z))?.pose !== 'sit') return null;
    const far = (t) => (t ? Math.hypot(t.x + 0.5 - on.x, t.z + 0.5 - on.z) : Infinity);
    const [party, sweet] = [
      partyNear(this.world, on, this.renderer.terrain.party, this.partyNow, Boolean(this.seat)),
      sweetNear(this.world, on, this.renderer.terrain.sweets, this.partyNow, Boolean(this.seat)),
    ];
    const t = far(sweet) < far(party) ? sweet : party;
    if (!t) return null;
    // So does a stove, with food on the counter beside it: you came to cook.
    if (!this.seat && far(stoveNear(this.world, on)) + 0.35 < far(t)) return null;
    const s = this.seatTarget;
    if (s) {
      if (far(s) + 0.35 < far(t)) return null;
      this.seatTarget = null;
    }
    return t;
  }

  // On your own two feet on the ground, up to nothing else.
  onFoot(on) {
    return !this.watching && !this.riding && !this.aboard && !this.seat && !this.dizzy && !this.hooping && !this.atStudyDesk && !on.flying && !on.inWater && on.onGround;
  }

  // What the button beside it says, and says to a screen reader.
  partyButton(t) {
    if (t.kind === 'sweet') {
      const { icon, verb = 'Eat', have } = treatInfo(t.sweet);
      return [`${icon} ${verb}`, have];
    }
    if (t.kind === 'present') return ['🎁 Open', 'Open the present'];
    if (t.kind === 'balloons') return ['🎈 Pop', 'Pop a balloon'];
    const { phase } = this.renderer.terrain.party.cake(t.key, this.partyNow);
    if (phase === 'song') return ['🎵 Sing along', 'Everyone is singing Happy Birthday'];
    if (phase === 'blow') return ['🌬️ Blow!', 'Blow out the candles'];
    return phase === 'out' ? ['🍰 Eat', 'Have a slice of cake'] : ['🎂 Sing', 'Sing Happy Birthday'];
  }

  // Q, or that button: the island is asked, and says what happened
  // (partyNews). While the song goes on there is nothing to do but sing.
  useParty() {
    const t = this.partyTarget;
    if (!t) return;
    if (t.kind === 'cake' && this.renderer.terrain.party.cake(t.key, this.partyNow).phase === 'song') return;
    this.send({ t: t.kind === 'sweet' ? 'sweet' : 'party', at: [t.x, t.y, t.z] });
  }

  // Somebody had a piece of a real sweet, or of real food, or a sip of a drink,
  // as the island tells it: a few crumbs of it and a heart or two, and it counts
  // for whoever ate it, each kind on its own too (stickers.js tastedKey). A bite
  // out of a candy brick is the same, the crumbs flying off the side it was
  // bitten from.
  sweetNews(msg) {
    if (!Array.isArray(msg.at) || !msg.at.every(Number.isInteger)) return;
    const [x, y, z] = msg.at;
    const id = this.world.get(x, y, z);
    if (!this.renderer.terrain.sweets.hear(id, keyOf(x, y, z), msg, this.partyNow)) return;
    const sweet = treatOf(id);
    const brick = !sweetOf(id);
    const group = foodGroup(sweet);
    const foot = y + (brick ? 0.3 : furnitureDrop(id, this.world.get(x, y - 1, z)));
    let [cx, cz] = [x + 0.5, z + 0.5];
    const eater = brick && this.players.get(msg.pid)?.avatar?.root.position;
    if (eater) {
      const out = 0.55 / Math.max(0.01, Math.abs(eater.x - cx), Math.abs(eater.z - cz));
      cx += (eater.x - cx) * out;
      cz += (eater.z - cz) * out;
    }
    if (this.near(cx, y, cz, 30)) {
      const fx = this.renderer.effects;
      const { crumbs, verb } = treatInfo(sweet);
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 0.3 + Math.random() * 0.7;
        fx.add('square', cx + Math.cos(a) * 0.12, foot + 0.3, cz + Math.sin(a) * 0.12, { vx: Math.cos(a) * s, vy: 1 + Math.random() * 1.2, vz: Math.sin(a) * s, size: 0.02 + Math.random() * 0.03, life: 0.45 + Math.random() * 0.3, gravity: 7, drag: 1.2, color: crumbs[i % crumbs.length] });
      }
      fx.hearts(cx, foot + 0.7, cz, 2);
      this.sound.play(verb === 'Drink' ? 'sip' : 'yum');
    }
    if (msg.pid !== this.pid) return;
    this.partyCount(group ? 'foods' : 'sweets', cx, foot + 1, cz);
    if (brick) {
      this.profile.count('bites');
      return;
    }
    const { stats } = this.profile.data;
    const first = !(stats[tastedKey(sweet)] > 0);
    this.profile.count(tastedKey(sweet));
    if (first) {
      const { kinds, of } = group ?? { kinds: SWEET_KINDS, of: 'kinds of sweets' };
      const tasted = kinds.filter((k) => stats[tastedKey(k)] > 0).length;
      this.emit('toast', { icon: treatInfo(sweet).icon, text: tasted < kinds.length ? `Yum! That is ${tasted} of ${kinds.length} ${of} you have tasted.` : `Yum! You have tasted all ${kinds.length} ${of} there are!` });
    }
  }

  // Something happened at a birthday party, as the island tells it.
  partyNews(msg) {
    if (!Array.isArray(msg.at) || !msg.at.every(Number.isInteger)) return;
    const [x, y, z] = msg.at;
    const key = keyOf(x, y, z);
    this.renderer.terrain.party.hear(key, msg, this.partyNow);
    const here = this.near(x + 0.5, y, z + 0.5, 30);
    const me = msg.pid === this.pid;
    const who = this.players.get(msg.pid)?.name ?? 'Someone';
    const fx = this.renderer.effects;
    // Where its foot is: down on the table, on a table.
    const foot = y + furnitureDrop(this.world.get(x, y, z), this.world.get(x, y - 1, z));
    const cx = x + 0.5;
    const cz = z + 0.5;
    switch (msg.op) {
      case 'sing': {
        if (!here) return;
        this.endPartySong();
        this.partySong = { key, x: cx, y: foot + CANDLE_TOP, z: cz, stop: this.sound.birthday(), until: this.partyNow + SONG_MS, notes: 0 };
        this.emit('toast', { icon: '🎵', text: me ? 'Happy birthday to you! Sing along, and blow out the candles when the song ends.' : `${who} started the birthday song! Sing along, and blow out the candles when it ends.` });
        return;
      }
      case 'blow': {
        if (this.partySong?.key === key) this.endPartySong();
        if (here) {
          for (let i = 0; i < SLICES; i++) {
            const [dx, dz] = candleSpot(i);
            fx.add('puff', cx + dx, foot + CANDLE_TOP + 0.05, cz + dz, { vx: (Math.random() - 0.5) * 0.25, vy: 0.5 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.25, size: 0.09, grow: 0.3, drag: 0.4, life: 1.4 + Math.random() * 0.5, color: '#d9d5d0' });
          }
          fx.confetti(cx, foot + 0.9, cz);
          fx.sparkles(cx, foot + 0.8, cz, 14);
          this.sound.play('wish');
          this.emit('toast', { icon: '🎂', text: me ? 'You blew out the candles! Make a wish — and now, cake!' : `${who} blew out the candles! Happy birthday! Now, cake!` });
        }
        if (me) {
          this.partyCount('wishes', cx, foot + 1, cz);
          if (!this.seat) this.emote('cheer');
        }
        return;
      }
      case 'eat': {
        if (here) {
          fx.hearts(cx, foot + 0.7, cz, 2);
          this.sound.play('yum');
        }
        if (me) this.partyCount('slices', cx, foot + 1, cz);
        return;
      }
      case 'open': {
        if (here) {
          fx.confetti(cx, foot + 0.6, cz, 36, 0.55);
          fx.sparkles(cx, foot + 0.7, cz, 8);
          this.sound.play('present');
        }
        if (me) {
          const toy = SURPRISES[this.renderer.terrain.party.present(key, this.partyNow)?.toy ?? 0];
          const coins = presentCoins();
          this.profile.earn(coins);
          this.partyCount('presents', cx, foot + 1, cz);
          this.emit('toast', { icon: '🎁', text: `Surprise! ${toy.icon} ${toy.name} says hello, and there ${coins === 1 ? 'is' : 'are'} 🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'} inside!` });
        }
        return;
      }
      case 'pop': {
        const spot = balloonSpots(!B.SOLID[this.world.get(x, y + 1, z)])[msg.i];
        if (here && spot) {
          const color = balloonColors(x, y, z)[msg.i];
          fx.add('bang', cx + spot[0], foot + spot[1], cz + spot[2], { size: 0.5, life: 0.16, grow: 2.4, color: '#ffffff' });
          for (let i = 0; i < 12; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 1 + Math.random() * 2;
            fx.add('square', cx + spot[0], foot + spot[1], cz + spot[2], { vx: Math.cos(a) * s, vy: (Math.random() - 0.3) * 3, vz: Math.sin(a) * s, size: 0.06 + Math.random() * 0.06, life: 0.5 + Math.random() * 0.4, gravity: 7, drag: 1.5, color });
          }
          this.sound.play('balloon-pop');
        }
        if (me) this.profile.count('balloons');
        return;
      }
    }
  }

  // One more of what you did at a party, and the XP for it rising from there,
  // while it still earns any.
  partyCount(stat, x, y, z) {
    if (this.profile.data.stats[stat] < XP_FOR[stat].cap) this.emit('reward', { x, y, z, xp: XP_FOR[stat].xp });
    this.profile.count(stat);
  }

  // The song going: notes rising off the cake, stopped if you go too far away
  // to hear it, and at the end of it, the word to blow out the candles.
  updatePartySong() {
    const song = this.partySong;
    if (!song) return;
    if (!this.near(song.x, song.y, song.z, 40)) {
      this.endPartySong();
      return;
    }
    const left = song.until - this.partyNow;
    if (left <= 0) {
      this.endPartySong();
      if (this.renderer.terrain.party.cake(song.key, this.partyNow).phase === 'blow') this.emit('toast', { icon: '🌬️', text: 'Now blow out the candles!' });
      return;
    }
    const due = Math.floor((SONG_MS - left) / 450);
    if (due >= song.notes) {
      song.notes = due + 1;
      this.renderer.effects.notes(song.x, song.y + 0.2, song.z);
    }
  }

  endPartySong() {
    this.partySong?.stop();
    this.partySong = null;
  }

  // A typing lesson finished at `wpm` words a minute with `accuracy` (0-100)
  // per cent right: it counts for XP and stickers. The XP it earned.
  typingDone(wpm, accuracy) {
    if (accuracy < 50) return 0;
    const best = this.profile.data.stats.typewpm ?? 0;
    this.profile.count('typed');
    this.profile.count('typewpm', wpm, { max: true });
    const xp = XP_FOR.typed.xp + Math.max(0, wpm - best) * XP_FOR.typewpm.xp;
    const b = this.me?.body;
    if (b) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp });
    return xp;
  }

  // A game of Word Rain over with `score` words popped: a new best counts
  // for XP and stickers. The XP it earned.
  rainDone(score) {
    const best = this.profile.data.stats.rainbest ?? 0;
    if (score <= best) return 0;
    this.profile.count('rainbest', score, { max: true });
    const xp = (score - best) * XP_FOR.rainbest.xp;
    const b = this.me?.body;
    if (b) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp });
    return xp;
  }

  // Whether everyone's spot in the seat in cell (x, y, z) is taken by
  // someone else sitting (or lying) in it: it is theirs until they get up.
  seatTaken(x, y, z) {
    return this.seatSpot(x, y, z) < 0;
  }

  // The spot free for you in the seat in cell (x, y, z) (shared/seats.js
  // freeSpot: a hot tub has two), or -1.
  seatSpot(x, y, z) {
    const others = [...this.players.values()].filter((p) => !p.me && p.inSeat && p.avatar).map((p) => p.avatar.root.position);
    return freeSpot(this.world, x, y, z, others);
  }

  // ------------------------------------------------ Go boards

  // The games of Go going at the island's boards, as the island tells of
  // them (shared/go.js packs them), drawn on their boards for everyone.
  setGo(list) {
    const before = this.goGames;
    this.goGames = new Map();
    for (const g of Array.isArray(list) ? list : []) {
      if (!g || typeof g.k !== 'string' || !isGoBoard(this.world?.get(g.x, g.y, g.z))) continue;
      this.goGames.set(g.k, g);
      this.renderer.goBoards.show(g.k, g);
    }
    for (const k of before.keys()) if (!this.goGames.has(k)) this.renderer.goBoards.remove(k);
    this.emit('go');
  }

  // Q (or the Play button) by a Go board: you sit down to play at it (a new
  // game if none is going there), and its window opens.
  openGo() {
    const t = this.goTarget;
    if (!t) return;
    this.goAt = t;
    this.goSend('sit', { kind: this.goKind });
    this.sound.play('open');
    this.emit('go-open');
  }

  // Something done at the board you play at: a stone at place i, a pass, a
  // fresh board of size n, calling the AI friend over, or giving up.
  goSend(op, extra = {}) {
    const t = this.goAt;
    if (t) this.send({ t: 'go', op, x: t.x, y: t.y, z: t.z, ...extra });
  }

  // The window closed: you get up from the board.
  closeGo() {
    const t = this.goAt;
    this.goAt = null;
    if (t) this.send({ t: 'go', op: 'leave', x: t.x, y: t.y, z: t.z });
  }

  // The game at the board you play at, or null.
  get goGame() {
    return this.goAt ? (this.goGames.get(this.goAt.key) ?? null) : null;
  }

  // What just happened at a board: a stone's click, a capture's pop, and at
  // the end of a game you played, counted for XP and the Go and Gomoku
  // stickers.
  goFx(msg) {
    const mine = this.goAt?.key === msg.k;
    if (msg.f === 'move') {
      const g = this.goGames.get(msg.k);
      if (mine || (g && Math.hypot(g.x + 0.5 - this.me.body.x, g.z + 0.5 - this.me.body.z) < 8)) {
        this.sound.play('place', { kind: 'stone' });
        if (msg.took) this.sound.play('pop');
      }
    } else if (msg.f === 'no' && msg.by === this.pid) {
      this.sound.play('no');
    } else if (msg.f === 'end' && Array.isArray(msg.p)) {
      const seat = msg.p.indexOf(this.pid);
      if (seat >= 0) {
        const gomoku = msg.kind === 'gomoku';
        this.profile.count(gomoku ? 'gomokugames' : 'gogames');
        const won = msg.win === (seat === 0 ? 'b' : 'w');
        if (won) this.profile.count(gomoku ? 'gomokuwins' : 'gowins');
        this.sound.play(won ? 'fanfare' : 'ding');
      }
    }
    this.emit('gofx', msg);
  }

  // ------------------------------------------------ drawing boards

  // The pictures on the island's boards, as the island tells of them on
  // arrival.
  setDrawings(rows) {
    this.drawings.clear();
    this.renderer.drawings.clear();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (!Array.isArray(row)) continue;
      const [x, y, z, text] = row;
      const px = decodePicture(text);
      if (px && isPictureAt(this.world.get(x, y, z))) this.showDrawing(x, y, z, px);
    }
    this.emit('drawing');
  }

  showDrawing(x, y, z, px) {
    const key = keyOf(x, y, z);
    if (isBlank(px)) {
      this.drawings.delete(key);
      this.renderer.drawings.remove(key);
      return;
    }
    this.drawings.set(key, px);
    this.renderer.drawings.show(key, this.world.get(x, y, z), x, y, z, px);
  }

  // The picture on a board, blank when nothing is drawn on it.
  drawingAt(t) {
    return this.drawings.get(keyOf(t.x, t.y, t.z)) ?? blankPicture();
  }

  // Q (or the Draw button) by a drawing board: its picture opens. By a picture
  // frame instead: your gallery opens, to hang one of your drawings in it.
  openDrawing() {
    const t = this.drawTarget;
    if (!t) return;
    if (this.settings.owned) {
      this.emit('notice', { text: `${this.world.name} stays just as it is — no drawing here!`, level: 'info' });
      return;
    }
    this.drawAt = t;
    this.emit('draw-open');
  }

  openFrame() {
    const t = this.frameTarget;
    if (!t) return;
    if (this.settings.owned) {
      this.emit('notice', { text: `${this.world.name} stays just as it is — no drawing here!`, level: 'info' });
      return;
    }
    this.frameAt = t;
    this.sound.play('ui');
    this.emit('frame-open', t);
  }

  // A stroke drawn on the open board, there at once. A line is drawn a bit
  // at a time as the finger moves and sent a few bits together (sendStroke):
  // drawn either way, it comes out the same.
  drawStroke(raw) {
    const t = this.drawAt;
    const s = cleanStroke(raw);
    if (!t || !s || !isPictureAt(this.world.get(t.x, t.y, t.z))) return;
    const px = this.drawingAt(t);
    applyStroke(px, s);
    this.showDrawing(t.x, t.y, t.z, px);
  }

  // A stroke drawn on the open board, to the island for everyone else.
  sendStroke(raw) {
    const t = this.drawAt;
    const s = cleanStroke(raw);
    if (t && s) this.send({ t: 'draw', at: [t.x, t.y, t.z], s });
  }

  // A friend's stroke on a board.
  drawHeard(msg) {
    const s = cleanStroke(msg.s);
    if (!s || !Array.isArray(msg.at)) return;
    const [x, y, z] = msg.at;
    if (!isPictureAt(this.world?.get(x, y, z))) return;
    const t = { x, y, z };
    const px = this.drawingAt(t);
    applyStroke(px, s);
    this.showDrawing(x, y, z, px);
    this.emit('drawing', keyOf(x, y, z));
  }

  // A line finished or a patch filled on the board: counted, for XP and the
  // Little Artist sticker.
  drew() {
    this.profile.count('strokes');
  }

  closeDrawing() {
    this.drawAt = null;
  }

  // Blocks changed: a board picked up takes its picture with it, and one
  // turned takes it round.
  drawingsChanged(cells) {
    if (!this.drawings.size || !cells) return;
    for (let i = 0; i < cells.length; i += 4) {
      const key = keyOf(cells[i], cells[i + 1], cells[i + 2]);
      const px = this.drawings.get(key);
      if (!px) continue;
      if (isPictureAt(cells[i + 3])) {
        this.renderer.drawings.show(key, cells[i + 3], cells[i], cells[i + 1], cells[i + 2], px);
      } else {
        this.drawings.delete(key);
        this.renderer.drawings.remove(key);
        this.emit('drawing', key);
      }
    }
  }

  // ------------------------------------------------ broadcast stations

  // Q (or the Go live button) by a broadcast station: its window opens,
  // your camera in it, to go live on every TV in the game (shared/station.js).
  openStation() {
    const t = this.stationTarget;
    if (!t) return;
    this.stationAt = t;
    this.sound.play('ui');
    this.emit('station-open');
  }

  closeStation() {
    this.stationAt = null;
  }

  // A friend playing a piano: heard when it is near, softer further away.
  pianoHeard(msg) {
    const [x, y, z] = msg.at;
    if (!this.near(x + 0.5, y, z + 0.5, 32)) return;
    const b = this.me.body;
    const d = Math.hypot(b.x - x - 0.5, b.y - y, b.z - z - 0.5);
    this.sound.piano(msg.n, { gain: Math.min(1, 4 / Math.max(4, d)), grand: B.BLOCKS[this.world.get(x, y, z)]?.model === 'grand-piano' });
    this.players.get(msg.pid)?.avatar?.pianoNote(msg.n);
    this.pianoFx({ x, y, z }, msg.n);
  }

  // Now and then a little note floats up out of a piano being played.
  pianoFx(t, n) {
    const now = performance.now();
    if (now - (this.pianoFxAt ?? 0) < 250) return;
    this.pianoFxAt = now;
    this.renderer.effects.notes(t.x + 0.5, t.y + 1 + (n - 60) / 48, t.z + 0.5);
  }

  // ------------------------------------------------ the video arcade

  // The games going at the island's arcade machines, as the island tells of
  // them (shared/arcade.js packs them).
  setArcade(list) {
    this.arcade = new Map();
    for (const p of Array.isArray(list) ? list : []) {
      if (!p || typeof p.k !== 'string') continue;
      this.arcade.set(p.k, p);
    }
    this.emit('arcade');
  }

  // Q (or the Play button) by a machine: its game opens, a round of it
  // starting if none is going.
  openArcade() {
    const t = this.arcadeTarget;
    if (!t) return;
    this.arcadeAt = t;
    this.send({ t: 'arcade', op: 'play', x: t.x, y: t.y, z: t.z });
    this.sound.play('ui');
    this.emit('arcade-open');
  }

  // ▶ Play in the game's window (a new round, or joining one).
  arcadePlay() {
    const t = this.arcadeAt;
    if (!t) return;
    this.send({ t: 'arcade', op: 'play', x: t.x, y: t.y, z: t.z });
  }

  arcadeBop(i) {
    const t = this.arcadeAt;
    if (t) this.send({ t: 'arcade', op: 'bop', x: t.x, y: t.y, z: t.z, i });
  }

  arcadeFlip(i) {
    const t = this.arcadeAt;
    if (t) this.send({ t: 'arcade', op: 'flip', x: t.x, y: t.y, z: t.z, i });
  }

  // Catching Sticks (shared/sticks.js): 'power', 'hang' (at place i, or -1),
  // 'start' or 'catch' (stick i).
  arcadeSticks(op, i) {
    const t = this.arcadeAt;
    if (t) this.send({ t: 'arcade', op, x: t.x, y: t.y, z: t.z, i });
  }

  // The game's window closed: you leave the machine (its game goes on).
  closeArcade() {
    const t = this.arcadeAt;
    this.arcadeAt = null;
    if (t) this.send({ t: 'arcade', op: 'leave', x: t.x, y: t.y, z: t.z });
  }

  // What just happened at a machine: a blob popped, a card turned over, a
  // pair found, a round or a board done. The window open at it shows it,
  // and whoever it was earns their count of it (and a few coins, for a
  // round or a board done together).
  arcadeFx(msg) {
    const mine = this.arcadeAt?.key === msg.k;
    const playing = (rows) => Array.isArray(rows) && rows.some(([pid]) => pid === this.pid);
    switch (msg.f) {
      case 'pop':
        if (msg.by === this.pid) this.profile.count('blobpops');
        if (mine) this.sound.play('pop');
        else {
          const at = this.arcade.get(msg.k);
          if (at && this.near(at.x + 0.5, at.y + 1, at.z + 0.5, 25)) this.renderer.effects.sparkles(at.x + 0.5, at.y + 1, at.z + 0.5, 6, ['#ffd84d', '#ff8fc4']);
        }
        break;
      case 'flip':
        if (mine) this.sound.play('place', { kind: 'cloth' });
        break;
      case 'pair':
        if (msg.by === this.pid) this.profile.count('pairsfound');
        if (mine) this.sound.play('collect');
        break;
      case 'round': {
        if (mine) this.sound.play('fanfare');
        if (!playing(msg.ps)) break;
        this.profile.count('arcade');
        const minePops = msg.ps.find(([pid]) => pid === this.pid)?.[1] ?? 0;
        const coins = msg.s >= 35 ? 3 : msg.s >= 25 ? 2 : msg.s >= 15 ? 1 : 0;
        if (coins && minePops) this.profile.earn(coins);
        const best = msg.ps.reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0]);
        const who = best[0] === this.pid ? 'You' : this.players.get(best[0])?.name ?? 'A friend';
        this.emit('toast', {
          icon: '👾',
          text: `Bop-a-Blob over — a score of ${msg.s} together! ${who} bopped the most.${coins && minePops ? ` 🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'} for playing!` : ''}`,
        });
        break;
      }
      case 'catch':
        if (msg.by === this.pid) this.profile.count('sticks');
        if (mine) {
          this.sound.play('collect');
          this.emit('arcade-caught', msg);
        } else {
          const at = this.arcade.get(msg.k);
          if (at && this.near(at.x + 0.5, at.y + 1, at.z + 0.5, 25)) this.renderer.effects.sparkles(at.x + 0.5, at.y + 1, at.z + 0.5, 6, ['#ffffff', '#ffd84d']);
        }
        break;
      case 'sticks': {
        const all = msg.s === STICKS;
        if (mine) this.sound.play(all ? 'victory' : 'fanfare');
        if (!playing(msg.ps)) break;
        this.profile.count('arcade');
        const caught = msg.ps.find(([pid]) => pid === this.pid)?.[1] ?? 0;
        if (all && caught) this.profile.count('tensticks');
        const coins = !caught ? 0 : all ? 3 : msg.s >= 7 ? 2 : msg.s >= 4 ? 1 : 0;
        if (coins) this.profile.earn(coins);
        this.emit('toast', { icon: '🙌', text: `${all ? 'All ten sticks caught!' : `${msg.s} of ${STICKS} sticks caught!`}${coins ? ` 🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'} for playing!` : ''}` });
        break;
      }
      case 'board': {
        if (mine) this.sound.play('victory');
        if (!playing(msg.ps)) break;
        this.profile.count('arcade');
        const found = msg.ps.find(([pid]) => pid === this.pid)?.[1] ?? 0;
        if (found) this.profile.earn(2);
        this.emit('toast', { icon: '🃏', text: `All the pairs found! You found ${found} of them.${found ? ' 🪙 2 coins for playing!' : ''}` });
        break;
      }
      default:
        break;
    }
  }

  // ------------------------------------------------ hide and seek

  // The round as the island tells of it, each time it changes.
  setHideSeek(raw) {
    const was = this.hideseek;
    this.hideseek = cleanRound(raw);
    this.hsAt = performance.now();
    // Eyes shut to count: off whatever you were riding or driving, and
    // out of any window, to stand still where you are.
    if (this.counting && !(was?.phase === 'hide' && was.seeker === this.pid)) {
      if (this.riding) this.getOff();
      else if (this.aboard) this.getOut();
    }
    this.emit('hideseek');
  }

  // You, counting with your eyes shut while everyone else hides.
  get counting() {
    const r = this.hideseek;
    return r?.phase === 'hide' && r.seeker === this.pid;
  }

  // The seconds left of the count, or of the seeking.
  hideSeekLeft() {
    const r = this.hideseek;
    return r ? Math.max(0, Math.ceil((r.left - (performance.now() - this.hsAt)) / 1000)) : 0;
  }

  // Whether a friend is hiding from you, the seeker: their name tag, their
  // pet and their dot on the maps are not shown, so they hide for real.
  hiddenFromMe(pid) {
    const r = this.hideseek;
    return Boolean(r) && r.phase !== 'done' && r.seeker === this.pid && pid !== this.pid && r.hiders.includes(pid) && !r.found.includes(pid);
  }

  // 🙈 I'll be it! — a round with everyone else on the island hiding.
  hideSeekStart() {
    this.send({ t: 'hideseek', op: 'start' });
    this.sound.play('ui');
  }

  // 🏳️ Stop the round (the seeker, or the island's owner).
  hideSeekStop() {
    this.send({ t: 'hideseek', op: 'stop' });
  }

  // What just happened in the round: it started, the count was over,
  // someone was found, or it was over. Whoever played earns their counts
  // of it at the end, and a few coins: the seeker for each friend found,
  // and a hider never found for staying hidden.
  hideSeekFx(msg) {
    const name = (pid) => (pid === this.pid ? 'You' : (this.players.get(pid)?.name ?? 'A friend'));
    const toast = (icon, text) => this.emit('toast', { icon, text });
    switch (msg.f) {
      case 'start':
        this.sound.play('fanfare');
        if (msg.seeker === this.pid) toast('🙈', 'You are it! Eyes shut — count to 20 while everyone hides…');
        else toast('🙈', `${name(msg.seeker)} is it! Run and hide, quick!`);
        break;
      case 'seek':
        this.sound.play('ding');
        toast('🔍', this.hideseek?.seeker === this.pid ? 'Ready or not, here you come! Find everyone!' : `Ready or not, ${name(this.hideseek?.seeker)} is coming!`);
        break;
      case 'found': {
        this.sound.play(msg.pid === this.pid || msg.by === this.pid ? 'boing' : 'pop');
        if (msg.by === this.pid) this.profile.count('seekfound');
        const p = this.players.get(msg.pid);
        const at = p?.me ? this.me.body : p?.avatar?.root.position;
        if (at) this.renderer.effects.bang(at.x, at.y + 2.2, at.z);
        if (msg.pid === this.pid) toast('👀', `${name(msg.by)} found you!`);
        else toast('👀', `${name(msg.by)} found ${name(msg.pid)}!`);
        break;
      }
      case 'end': {
        const mine = msg.seeker === this.pid || msg.found.includes(this.pid) || msg.hidden.includes(this.pid);
        if (mine && msg.why !== 'stopped') this.profile.count('hideseek');
        let coins = 0;
        if (msg.seeker === this.pid) coins = msg.found.length;
        else if (msg.hidden.includes(this.pid) && !msg.why) {
          this.profile.count('hidden');
          coins = 3;
        }
        if (coins && !msg.why) this.profile.earn(coins);
        const pay = coins && !msg.why ? ` 🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'}!` : '';
        if (mine) this.sound.play(msg.hidden.includes(this.pid) || (msg.seeker === this.pid && !msg.hidden.length) ? 'victory' : 'fanfare');
        let text;
        if (msg.why === 'stopped') text = 'Hide and seek was stopped. Play again any time!';
        else if (msg.why === 'seeker') text = 'The seeker went home, so hide and seek is over.';
        else if (msg.why === 'hiders') text = 'Nobody is left to find, so hide and seek is over.';
        else if (!msg.hidden.length) text = `${name(msg.seeker)} found everyone!${pay}`;
        else text = `Time's up! Never found: ${msg.hidden.map(name).join(', ')}.${pay}`;
        toast('🙈', text);
        break;
      }
      default:
        break;
    }
  }

  // ------------------------------------------------ riding

  // Someone got on an animal, or off it (pid 0).
  rideNews(msg) {
    const entry = this.critters.get(msg.id);
    if (!entry) return;
    if (msg.seat) {
      this.seatNews(entry, msg);
      return;
    }
    const was = entry.rider;
    entry.rider = msg.pid;
    if (was && was !== msg.pid) {
      // Its last rider, still drawn on its back for a moment after.
      entry.lastRider = was;
      entry.leftAt = performance.now();
    }
    const look = this.players.get(msg.pid)?.look;
    entry.model.setRider(msg.pid && look ? shirtColor(look.shirt) : null);
    // Someone took the wheel of the one you ride along in.
    if (msg.pid && msg.pid !== this.pid && this.aboard?.id === entry.id) this.profile.count('along');
    if (msg.pid === this.pid && this.riding?.id !== entry.id) this.mount(entry);
    else if (was === this.pid && msg.pid !== this.pid && this.riding?.id === entry.id) this.dismount();
    this.emit('ride');
  }

  // A ridden dragon's own hearts (dragon.js RIDE_HEARTS), as they change: a
  // bump knocks some off (the rider's HP never), they come back by themselves,
  // and with none left the dragon rests — its rider, set down beside it, hears
  // why. rest: how long until it can be ridden again.
  rideHeartsNews(msg) {
    const c = this.critters.get(msg.id);
    if (!c) return;
    const was = c.rideHearts ?? msg.max ?? RIDE_HEARTS;
    c.rideHearts = msg.hearts;
    c.rideRestUntil = msg.rest ? performance.now() + msg.rest : 0;
    const p = c.model.group.position;
    if (msg.hearts < was) {
      c.flashUntil = performance.now() + FLASH_MS;
      if (this.near(p.x, p.y, p.z, 30)) {
        this.renderer.effects.bang(p.x, p.y + CRITTER_INFO.dragon.ride.height * 0.7, p.z);
        this.sound.play('bump');
      }
    }
    if (msg.rest && this.riding?.id === c.id) {
      this.getOff();
      this.emit('toast', { icon: '🐲', text: `${c.name || 'The dragon'} is worn out! Let it catch its breath a moment, then climb on again.` });
      this.sound.play('no');
    }
    this.emit('ride');
  }

  // Someone hopped on to ride along in one of a vehicle's seats for
  // friends, or got out of it (pid 0).
  seatNews(entry, msg) {
    const i = msg.seat - 1;
    if (!(i < entry.passengers.length)) return;
    const was = entry.passengers[i];
    entry.passengers[i] = msg.pid;
    const look = this.players.get(msg.pid)?.look;
    entry.model.setPassenger(i, msg.pid && look ? shirtColor(look.shirt) : null);
    // A friend out of a roller coaster's seat stands up straight again.
    const left = was && was !== msg.pid ? this.players.get(was)?.avatar : null;
    if (left) left.root.rotation.set(0, left.root.rotation.y, 0);
    if (msg.pid === this.pid && this.aboard?.id !== entry.id) this.hopOn(entry, msg.seat);
    else if (was === this.pid && msg.pid !== this.pid && this.aboard?.id === entry.id) this.hopOff();
    this.emit('ride');
  }

  // Whether you could get on this: nobody is riding it, or it has a seat
  // free for you to ride along in.
  canBoard(c) {
    return !c.rider || c.passengers.includes(0);
  }

  // The big animal or vehicle you could get on: the nearest one beside you
  // with room for you.
  findRideable() {
    if (this.riding || this.aboard || !this.me) return 0;
    const b = this.me.body;
    let best = 0;
    let near = Infinity;
    for (const c of this.critters.values()) {
      const r = CRITTER_INFO[c.type]?.ride;
      if (!r || !this.canBoard(c) || !c.model.group.visible || wildDragon(c)) continue;
      // The roller coaster's train, only while it waits at the station.
      if (r.coaster && trainAt().phase !== 'station') continue;
      const p = c.model.group.position;
      const d = Math.hypot(p.x - b.x, p.z - b.z) - r.radius;
      const up = b.y - p.y;
      if (d < 2 && d < near && up > -1.6 && up < (r.sea ? 1.4 : r.seat + 0.6)) {
        best = c.id;
        near = d;
      }
    }
    return best;
  }

  // Q, or the Ride button: on the animal beside you, or off the one you are on.
  toggleRide() {
    if (this.dizzy || this.counting) return;
    // Fishing: Q reels the line in, with a fish on it if one has the bobber.
    if (this.fishing) {
      this.reel();
      return;
    }
    // Spinning a hula hoop: Q drops it again (Shift does too, in input.js).
    if (this.hooping) {
      this.dropHoop();
      return;
    }
    if (this.hoopTarget && !this.santaTarget) {
      this.startHoop();
      return;
    }
    if (this.aboard) {
      this.getOut();
      return;
    }
    if (this.riding) {
      this.getOff();
      return;
    }
    if (this.seat) {
      // At a study desk Q opens your workbooks; at a table with a birthday
      // cake on it, it sings to it or blows it out from where you sit, and
      // walking gets you up.
      if (this.atStudyDesk) this.openStudy();
      else if (this.partyTarget) this.useParty();
      else this.standUp();
      return;
    }
    if (this.santaTarget) {
      this.santa.use();
      return;
    }
    if (this.escapeTarget) {
      this.useEscape();
      return;
    }
    if (this.chestTarget && !this.rideTarget) {
      this.useChest();
      return;
    }
    if (this.partyTarget && !this.rideTarget) {
      this.useParty();
      return;
    }
    // Toasting a marshmallow: Q eats it once one is in your hand, and starts
    // one at a campfire beside you.
    if (this.mallow) {
      this.eatMallow();
      return;
    }
    if (this.fireTarget) {
      this.startToast();
      return;
    }
    // A firework put down beside you (blocks.js FIREWORK): Q lights it, as a
    // tap on it does, and up it goes for everyone. An animal to ride comes first.
    if (this.fireworkTarget && !this.rideTarget) {
      this.send({ t: 'firework', at: [this.fireworkTarget.x, this.fireworkTarget.y, this.fireworkTarget.z] });
      return;
    }
    const id = this.rideTarget;
    if (!id && this.seatTarget) {
      this.sitDown(this.seatTarget);
      return;
    }
    if (!id && this.arcadeTarget) {
      this.openArcade();
      return;
    }
    if (!id && this.gashaTarget) {
      this.openGashapon();
      return;
    }
    if (!id && this.pianoTarget) {
      this.openPiano();
      return;
    }
    if (!id && this.tvTarget) {
      this.openTv();
      return;
    }
    if (!id && this.stationTarget) {
      this.openStation();
      return;
    }
    if (!id && this.classTarget) {
      this.openClass();
      return;
    }
    if (!id && this.stoveTarget) {
      this.openCooking();
      return;
    }
    if (!id && this.drawTarget) {
      this.openDrawing();
      return;
    }
    if (!id && this.frameTarget) {
      this.openFrame();
      return;
    }
    if (!id && this.goTarget) {
      this.openGo();
      return;
    }
    if (!id && this.screenTarget) {
      this.openScreen();
      return;
    }
    if (!id && this.computerTarget) {
      this.openComputer();
      return;
    }
    if (!id && this.tankTarget) {
      this.feedFish();
      return;
    }
    if (!id && this.kitTarget) {
      this.openKit();
      return;
    }
    if (!id && this.stockTarget) {
      this.openStocks();
      return;
    }
    if (!id && this.dishTarget) {
      this.sound.play('ui');
      this.emit('dish-open', this.dishTarget);
      return;
    }
    if (!id && this.gateTarget) {
      this.sound.play('ui');
      this.emit('gate-open', this.gateTarget);
      return;
    }
    if (!id && this.fishTarget) {
      this.castLine();
      return;
    }
    if (!id) {
      this.emit('notice', { text: 'Walk up to a big animal, a vehicle or a seat to ride it or sit on it!', level: 'info' });
      this.sound.play('no');
      return;
    }
    this.send({ t: 'critter', op: 'ride', id });
  }

  // Down on a chair or a sofa, or into bed (see shared/seats.js): you stay
  // there until you move, jump, press Shift or Q, or something bumps you.
  sitDown(cell) {
    const spot = this.seatSpot(cell.x, cell.y, cell.z);
    const pose = spot < 0 ? null : seatPose(this.world, cell.x, cell.y, cell.z, spot);
    if (!pose) return;
    const b = this.me.body;
    if (b.flying) {
      b.flying = false;
      this.emit('fly', false);
    }
    this.seat = { x: cell.x, y: cell.y, z: cell.z, spot };
    this.teaCounted = false;
    this.tubCounted = false;
    // On a swing you start off swinging gently, and pump up from there.
    this.swing = GENTLE;
    Object.assign(b, { x: pose.x, y: pose.y, z: pose.z, vx: 0, vy: 0, vz: 0 });
    this.sound.play('place', { kind: 'cloth' });
    this.profile.count('sat');
    // At a study desk your workbooks open as you sit down.
    if (isStudyDesk(this.world.get(cell.x, cell.y, cell.z))) this.emit('study-open');
    if (!this.toldSeat) {
      this.toldSeat = true;
      const id = this.world.get(cell.x, cell.y, cell.z);
      const name = B.block(id).name.toLowerCase();
      // A desk chair on wheels rolls as you walk, and only Q (or the button)
      // gets you off it.
      const rolls = scootsAt(this.world, cell.x, cell.y, cell.z);
      const swings = B.block(id).model === 'swing-set';
      const off = this.touch ? 'Tap 👋 Get up to get off.' : 'Press Q to get off.';
      // At a study desk Q (and the button) open your workbooks instead.
      const how = isStudyDesk(id) ? 'Walk' : rolls || swings ? off : this.touch ? 'Walk, or tap 👋 Get up,' : 'Walk, or press Q,';
      const hint = rolls ? pose.pose === 'sit' ? `You sit on the ${name} — walk to scoot it along! ${off}` : off : swings ? `You sit on the ${name} — tap ${this.touch ? 'jump' : 'Space'} in time to swing higher! ${off}` : pose.pose === 'soak' ? `Ahh, into the ${name}! ${how} to get out.` : pose.pose !== 'sit' ? `Snuggled up in bed! ${how} to get up.` : `You sit ${isStudyDesk(id) ? 'at' : 'on'} the ${name}. ${how} to get up.`;
      this.emit('toast', { icon: pose.pose === 'soak' ? '♨️' : rolls ? '🪑' : swings ? '🎠' : pose.pose === 'sit' ? '🛋️' : '🛏️', text: hint });
    }
    this.emit('ride');
  }

  // ------------------------------------------------ hula hoops

  // The hula hoop put down nearest you, within reach to spin (findRideable's
  // way of telling, but for hoops, which nobody rides): its id, or 0.
  hoopNear(on) {
    const b = on ?? this.me?.body;
    if (!b) return 0;
    let best = 0;
    let near = Infinity;
    for (const c of this.critters.values()) {
      if (!heldToy(c.type) || c.hooper || !c.model.group.visible) continue;
      const p = c.model.group.position;
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < 1.6 && Math.abs(p.y - b.y) < 1 && d < near) {
        best = c.id;
        near = d;
      }
    }
    return best;
  }

  // Q (or the ⭕ Spin button) by a hoop put down: the island puts it round
  // your waist (hoopNews), your hips swing to keep it up, and it wobbles down
  // and drops by itself after a while (updateHoop), ready to spin again.
  startHoop() {
    if (this.hoopTarget) this.send({ t: 'hoop', op: 'spin', id: this.hoopTarget });
  }

  // Q, Shift, walking or jumping while you hoop, or its time up: down it
  // comes, at your feet. Ours drops at once; the island tells everyone else.
  dropHoop() {
    const h = this.hooping;
    if (!h) return;
    this.send({ t: 'hoop', op: 'drop', id: h.id });
    const c = this.critters.get(h.id);
    if (c) this.hoopEnded(c, this.pid);
  }

  // What the island says of a hoop: up round someone's waist, or dropped.
  hoopNews(msg) {
    const c = this.critters.get(msg.id);
    if (!c) return;
    if (msg.op === 'spin') this.hoopBegan(c, msg.pid);
    else if (msg.op === 'drop') this.hoopEnded(c, msg.pid);
  }

  // A hoop up round pid's waist, from now: drawn there going round
  // (mountPose), and, yours, counted over the hotbar (ui.js) as it goes.
  hoopBegan(c, pid) {
    c.hooper = pid;
    c.spinAt = performance.now();
    if (pid !== this.pid) return;
    if (c.type === 'rope') {
      this.hooping = { id: c.id, rope: newRope(), best: this.profile.data.stats.ropebest };
      this.emit('hoop');
      if (!this.toldRope) {
        this.toldRope = true;
        this.emit('toast', { icon: '🪢', text: `Round it goes! ${this.touch ? 'Tap ⤴️' : 'Press Space'} to hop over it each time it comes down to your feet.` });
      }
      return;
    }
    this.hooping = { id: c.id, at: c.spinAt, spins: 0 };
    this.emit('hoop');
    if (!this.toldHoop) {
      this.toldHoop = true;
      this.emit('toast', { icon: '⭕', text: `Round and round it goes! Keep still to keep it up — ${this.touch ? 'tap 👋 Drop' : 'press Q or Shift'} to drop it.` });
    }
  }

  // A hoop down on the ground again, with a thud and a puff of dust (once,
  // whoever says so first).
  hoopEnded(c, pid) {
    if (!c.hooper) return;
    c.hooper = 0;
    c.model.hoopTurn = 0;
    c.model.hoopTilt = 0;
    c.model.hoopOrbit = 0;
    const at = c.model.group.position;
    if (this.near(at.x, at.y, at.z, 24)) this.sound.play(c.type, { drop: true });
    this.renderer.effects.dust(at.x, at.y + 0.1, at.z);
    if (pid === this.pid && this.hooping) {
      const h = this.hooping;
      this.hooping = null;
      this.emit('hoop');
      if (h.rope) this.ropeDone(h);
    }
  }

  // Each frame while you hoop: the turns counted, a whoosh each time round,
  // and down it comes when its time is up, or you walk, jump or press Shift
  // (as you get up from a seat).
  updateHoop(dt, input) {
    const h = this.hooping;
    if (!h) return;
    const c = this.critters.get(h.id);
    if (!c || c.hooper !== this.pid) {
      this.hooping = null;
      this.emit('hoop');
      return;
    }
    if (h.rope) {
      this.updateRope(dt, input, h);
      return;
    }
    const spin = CRITTER_INFO.hoop.hoop;
    const secs = (performance.now() - h.at) / 1000;
    const move = input.readMove();
    if (secs > spin.spin + spin.wobble || this.dizzy || !this.me.body.onGround || this.me.body.inWater || Math.hypot(move.x, move.y) > 0.3 || input.jump || input.down) {
      this.dropHoop();
      return;
    }
    const spins = Math.floor(hoopTurn(secs, spin) / (Math.PI * 2));
    if (spins > h.spins) {
      h.spins = spins;
      this.sound.play('hoop', { soft: secs > spin.spin });
      this.emit('hoop');
    }
  }

  // ------------------------------------------------ jump ropes

  // Each frame with a jump rope in your hands (shared/jump-rope.js): round it
  // goes, jump presses hop you over it (moveMe, which has the hop go), and
  // the jumps are counted, until it catches your feet. It stays in your hands
  // only while you stay put on the ground: walking, flying, falling, sinking
  // or Shift drop it.
  updateRope(dt, input, h) {
    const b = this.me.body;
    const move = input.readMove();
    h.presses ??= input.jumpPresses;
    const pressed = input.jumpPresses !== h.presses;
    h.presses = input.jumpPresses;
    if (this.dizzy || this.counting || this.lift || this.escalator || b.flying || b.inWater || b.vy < -ROPE.hop * 1.5 || Math.hypot(move.x, move.y) > 0.3 || input.down) {
      this.dropHoop();
      return;
    }
    const r = h.rope;
    const was = r.jumps;
    const now = stepRope(r, dt, { up: !b.onGround, pressed });
    h.hop = now.hop;
    if (now.caught) {
      h.caught = true;
      this.dropHoop();
      return;
    }
    if (now.passed) this.sound.play('rope');
    if (r.jumps === was) return;
    this.profile.count('ropejumps');
    this.profile.count('ropebest', r.jumps, { max: true });
    // Every ten in a row, a little cheer.
    if (r.jumps % 10 === 0) {
      this.sound.play('ding');
      this.renderer.effects.sparkles(b.x, b.y + 0.3, b.z, 12);
    }
  }

  // How it went, once the rope is down.
  ropeDone(h) {
    const { jumps } = h.rope;
    const said = `${jumps} ${jumps === 1 ? 'jump' : 'jumps'}`;
    if (jumps > h.best) this.emit('toast', { icon: '🪢', text: `${said} in a row: your best yet!` });
    else if (jumps) this.emit('toast', { icon: '🪢', text: `${said} in a row! Your best is ${h.best}.` });
    else if (h.caught) this.emit('toast', { icon: '🪢', text: `Oops, it caught your feet! ${this.touch ? 'Tap ⤴️' : 'Press Space'} just before it gets to them.` });
  }

  // A friend's rope, for their avatar to turn as far round as their moves say
  // (s: as they are drawn, a moment behind them, so it goes under their feet
  // just as they hop over it) and to reach the ground under them, slapping it
  // each time round if you are near.
  friendsRope(a, s) {
    const to = unpackTurn(s.flags);
    const turn = (lerpAngle(unpackTurn(s.was ?? s.flags), to, s.k ?? 1) + Math.PI * 2) % (Math.PI * 2);
    if (turn < (a.ropeTurn ?? 0) - Math.PI && this.near(s.x, s.y, s.z, 16)) this.sound.play('rope', { soft: true });
    a.ropeTurn = turn;
    a.ropeAir = this.airOver(s);
  }

  // How far over the ground someone's feet are.
  airOver({ x, y, z }) {
    const ground = this.renderer.groundUnder(x, y, z);
    return ground === null ? 0 : Math.max(0, y - ground);
  }

  // ------------------------------------------------ fishing

  // Q (or the 🎣 Fish button) facing water at the shore: the rod comes out
  // and the bobber flies out onto the water (shared/fishing.js), for everyone
  // on the island to see, and the fish that will bite comes swimming in under
  // it — what comes up is settled now, so the fish you watch is the one you
  // catch (a seashell, a pearl or a boot has none: the line snags on it).
  castLine() {
    const spot = this.fishTarget;
    const b = this.me.body;
    if (!spot || this.fishing) return;
    this.me.yaw = Math.atan2(spot.x + 0.5 - b.x, spot.z + 0.5 - b.z);
    const now = performance.now();
    const c = catchFor(Math.random(), Math.random());
    this.fishing = { spot, x: b.x, z: b.z, phase: 'wait', ...planBites(Math.random, now), nibbled: 0, catch: c };
    this.lastCast = { x: b.x, z: b.z };
    this.send({ t: 'rod', op: 'cast', at: [spot.x, spot.y, spot.z], fish: c.key, cm: c.length });
    this.showLine(this.pid, spot, c);
    this.sound.play('cast');
    this.emit('fishing');
    if (!this.toldFishing) {
      this.toldFishing = true;
      this.emit('toast', { icon: '🎣', text: `A twitch is only a nibble! Wait till the bobber goes right under, then ${this.touch ? 'tap 🎣 Strike!' : 'press Q'} quick.` });
    }
  }

  // Each frame while your line is out: the fish nibbling (the bobber
  // twitches) and biting (it goes under, with a plink and a splash), or
  // swimming off (and another along later); on the hook, the fight; landed,
  // the catch held up a moment. The line comes in if you walk off, jump,
  // swim or get up into the air.
  updateFishing(dt, input) {
    const f = this.fishing;
    if (!f) return;
    const b = this.me.body;
    const move = input.readMove();
    const now = performance.now();
    const off = this.dizzy || b.flying || b.inWater || !b.onGround || input.jump || Math.hypot(move.x, move.y) > 0.3 || Math.hypot(b.x - f.x, b.z - f.z) > STAY;
    if (f.phase === 'landed') {
      if (off || now >= f.endAt) this.stopFishing(f.catch.key);
      return;
    }
    if (off || this.world.get(f.spot.x, f.spot.y, f.spot.z) !== B.WATER) {
      this.stopFishing('');
      return;
    }
    const me = this.players.get(this.pid)?.avatar;
    if (f.phase === 'fight') {
      const holding = input.keys.has('KeyQ') || this.reelHeld;
      fightStep(f.fight, dt, holding, Math.random);
      f.holding = holding;
      if (me) me.rodDip = Math.min(1, 0.2 + f.fight.pull);
      if (holding && now - (f.ticked ?? 0) > 260) {
        f.ticked = now;
        this.sound.play('reel', { soft: true });
      }
      // A run starting: now and then the fish leaps right out of the water.
      const running = f.fight.run > 0;
      if (running && !f.running && f.catch.cm && Math.random() < 0.6) {
        const line = this.lines.get(this.pid);
        if (line?.leap()) {
          this.sound.play('splash');
          this.renderer.effects.splash(line.hook.x, line.hook.y, line.hook.z);
        }
      }
      f.running = running;
      if (f.fight.tension > FIGHT.red && now - (f.strained ?? 0) > 300) {
        f.strained = now;
        this.sound.play('strain');
      }
      if (now - (f.sentAt ?? 0) > 200) {
        f.sentAt = now;
        this.send({ t: 'rod', op: 'pull', p: +f.fight.progress.toFixed(2), pull: +f.fight.pull.toFixed(2) });
      }
      if (f.fight.over === 'landed') this.landCatch();
      else if (f.fight.over === 'snapped') this.loseFish('Snap! The line broke — let go of the reel when it goes red!', '💥');
      else if (f.fight.over === 'escaped') this.loseFish('It got away! Hold the reel to wind it in.', '🐟');
      return;
    }
    const state = lineState(f, now);
    if (state === 'nibble') {
      const i = f.nibbles.findIndex((t) => now >= t && now < t + NIBBLE_MS);
      if (i >= f.nibbled) {
        f.nibbled = i + 1;
        this.sound.play('nibble');
        this.renderer.effects.ripple(f.spot.x + 0.5, f.spot.y + 0.88, f.spot.z + 0.5, 0.08, 0.35);
      }
    } else if (state === 'strike' && !f.striking) {
      f.striking = true;
      this.sound.play('bite');
      this.renderer.effects.splash(f.spot.x + 0.5, f.spot.y + 0.9, f.spot.z + 0.5);
      this.emit('fishing');
    } else if (state === 'gone') {
      // That one swims off, and another comes along.
      const c = catchFor(Math.random(), Math.random());
      Object.assign(f, planBites(Math.random, now), { nibbled: 0, striking: false, catch: c });
      this.send({ t: 'rod', op: 'fish', fish: c.key, cm: c.length });
      this.lines.get(this.pid)?.setFish(c.key, c.length, this.outFrom(f.spot));
      this.emit('notice', { text: 'Too slow — it swam off! Wait for the next one…', level: 'info' });
      this.emit('fishing');
    }
    if (me) me.rodDip = state === 'strike' ? 1 : state === 'nibble' ? 0.3 : 0;
  }

  // Q (or the button) with your line out: hooks the fish while the bobber is
  // under, and the fight is on; any sooner (a nibble is not a bite), it
  // scares the fish off and the line comes in empty. In the fight, holding
  // Q reels in (updateFishing).
  reel() {
    const f = this.fishing;
    if (!f || f.phase !== 'wait') return;
    if (lineState(f, performance.now()) !== 'strike') {
      this.emit('notice', { text: 'Too soon — you scared it off! Wait till the bobber goes right under.', level: 'info' });
      this.loseFish('', '');
      return;
    }
    const c = f.catch;
    Object.assign(f, { phase: 'fight', fight: newFight(c.power, c.still) });
    this.send({ t: 'rod', op: 'hook' });
    this.sound.play('splash');
    this.emit('fishing');
    if (c.power > 0.6) this.emit('toast', { icon: '😮', text: 'Whoa, it’s a big one!' });
    if (!this.toldFight) {
      this.toldFight = true;
      this.emit('toast', { icon: '🎣', text: `Hooked! ${this.touch ? 'Hold 🎣 Reel' : 'Hold Q'} to wind it in — let go when the line goes red, or it snaps!` });
    }
  }

  // The fish in: up out of the water onto your line, held up a moment, and
  // into your basket — or a seashell, a pearl or an old boot.
  landCatch() {
    const f = this.fishing;
    const c = f.catch;
    f.phase = 'landed';
    f.endAt = performance.now() + 2600;
    this.lines.get(this.pid)?.land(c.key, c.length);
    this.send({ t: 'rod', op: 'land', caught: c.key, cm: c.length });
    this.sound.play('splash');
    this.emit('fishing');
    const b = this.me.body;
    if (c.basket) {
      const best = this.profile.data.stats.fishcm ?? 0;
      this.profile.addToBasket(c.basket, 1);
      // Each kind of fish counted on its own (stickers.js caughtKey): the
      // first of a kind fills its page in the 🐟 Fish Dictionary.
      if (c.basket === 'fish') {
        const first = !(this.profile.data.stats[caughtKey(c.key)] > 0);
        this.profile.count(caughtKey(c.key));
        if (first) {
          this.sound.play('newfish');
          this.emit('newfish', { key: c.key, name: c.name, icon: c.icon, rare: c.rare });
        }
      }
      this.profile.count(c.basket === 'fish' ? 'fished' : c.basket === 'shell' ? 'shells' : 'pearls');
      if (c.basket === 'fish') this.profile.count('fishcm', c.length, { max: true });
      this.sound.play('collect');
      this.renderer.effects.sparkles(b.x, b.y + 1.4, b.z, 14, ['#9fe8ff', '#ffffff', '#ffd84d', '#4aa8e8']);
      if (c.basket === 'fish') this.emit('reward', { x: b.x, y: b.y, z: b.z, xp: XP_FOR.fished.xp });
      this.emit('collected', { key: c.basket, id: B.blockByKey(c.basket)?.id });
      if (c.basket === 'fish' && best && c.length > best) this.emit('toast', { icon: '🏆', text: `Your biggest fish yet! The last best was ${best} cm.` });
    } else {
      this.sound.play('bubble');
    }
    const text = c.basket === 'fish' ? `You caught ${/^[aeiou]/i.test(c.name) ? 'an' : 'a'} ${c.name}, ${c.length} cm long!` : c.key === 'boot' ? 'An old boot! Back in the water it goes.' : c.key === 'pearl' ? 'A pearl on the hook! It shines like the moon. ✨' : 'A seashell on the hook!';
    this.emit('toast', { icon: c.icon, text });
  }

  // The fish gone, with `text` to say so (none: said already), and the line in.
  loseFish(text, icon) {
    if (text) this.emit('toast', { icon, text });
    this.stopFishing('', true);
  }

  // The line in, with what came up on it (a CATCHES key, or '' for nothing);
  // `lost`, a fish that got away, swimming off first.
  stopFishing(caught, lost = false) {
    if (!this.fishing) return;
    this.fishing = null;
    this.reelHeld = false;
    const me = this.players.get(this.pid)?.avatar;
    if (me) me.rodDip = 0;
    this.send({ t: 'rod', op: 'reel', caught, lost });
    this.dropLine(this.pid, caught, lost);
    this.emit('fishing');
  }

  // What the island says of a friend's line: cast out, a fish hooked and
  // fighting, landed, or the line reeled in.
  rodNews(msg) {
    if (msg.pid === this.pid) return;
    const fish = msg.fish ? { key: msg.fish, length: msg.cm } : null;
    if (msg.op === 'cast' && Array.isArray(msg.at)) this.showLine(msg.pid, { x: msg.at[0], y: msg.at[1], z: msg.at[2] }, fish);
    const line = this.lines.get(msg.pid);
    if (!line) return;
    if (msg.op === 'fish' && fish) line.setFish(fish.key, fish.length);
    else if (msg.op === 'hook') line.state = { phase: 'fight', progress: FIGHT.start, pull: 0 };
    else if (msg.op === 'pull' && line.state?.phase === 'fight') Object.assign(line.state, { progress: msg.p, pull: msg.pull });
    else if (msg.op === 'land') {
      line.state = { phase: 'landed' };
      line.land(msg.caught, msg.cm);
      const p = line.hook;
      if (this.near(p.x, p.y, p.z, 24)) this.sound.play('splash');
    } else if (msg.op === 'reel') this.dropLine(msg.pid, msg.caught, msg.lost);
  }

  // A line out onto the water cell `at`, by player `pid`, with the fish that
  // will bite, { key, length }, swimming in to it (once the bobber is down).
  showLine(pid, at, fish = null) {
    this.lines.get(pid)?.dispose();
    const line = new FishingLine(this.renderer.scene, at);
    line.state = { phase: 'wait' };
    line.coming = fish;
    this.lines.set(pid, line);
  }

  // The way out from the shore to the water cell `at`, from where you stand.
  outFrom(at) {
    const b = this.me.body;
    const d = Math.hypot(at.x + 0.5 - b.x, at.z + 0.5 - b.z) || 1;
    return { x: (at.x + 0.5 - b.x) / d, y: 0, z: (at.z + 0.5 - b.z) / d };
  }

  // A line reeled in: the reel's whirr, and a ripple where the bobber was;
  // a fish that got away swims off first, under the water.
  dropLine(pid, caught, lost = false) {
    const line = this.lines.get(pid);
    if (!line || line.endAt) return;
    const at = line.bobber.position;
    if (this.near(at.x, at.y, at.z, 24)) this.sound.play('reel');
    if (caught) {
      const p = line.caught?.position ?? at;
      this.renderer.effects.sparkles(p.x, p.y, p.z, 10, ['#9fe8ff', '#ffffff', '#ffd84d']);
    } else this.renderer.effects.ripple(at.x, at.y - 0.05, at.z);
    if (lost) {
      line.state = { phase: 'lost' };
      line.endAt = performance.now() + 900;
      return;
    }
    this.lines.delete(pid);
    line.dispose();
  }

  // Each frame, every line out on the island: from its fisher's rod tip to
  // the bobber, as the line is going; a plop as each bobber lands.
  updateLines(dt) {
    if (!this.lines.size) return;
    const now = performance.now();
    const t = now / 1000;
    const f = this.fishing;
    for (const [pid, line] of this.lines) {
      if (line.endAt && now >= line.endAt) {
        this.lines.delete(pid);
        line.dispose();
        continue;
      }
      const p = this.players.get(pid);
      const a = p?.avatar;
      const tip = line.endAt ? null : (a?.rodTip(line.tip) ?? null);
      if (pid === this.pid && f && !line.endAt) {
        const phase = f.phase === 'wait' ? lineState(f, now) : f.phase;
        line.state = { phase: phase === 'gone' ? 'wait' : phase, progress: f.fight?.progress ?? 0, pull: f.fight?.pull ?? 0 };
        // Winding the reel round while you hold it.
        if (f.holding && a?.rod) a.rod.getObjectByName('handle').rotation.x -= dt * 16;
      }
      if (a) line.state.shore = a.root.position;
      line.update(tip, dt, t, line.state);
      if (!line.landed && line.age >= line.flight) {
        line.landed = true;
        const at = line.at;
        if (this.near(at.x, at.y, at.z, 24)) this.sound.play('plop');
        this.renderer.effects.ripple(at.x, at.y - 0.05, at.z);
        // The fish that will bite comes swimming in, from out in the deep.
        if (line.coming) {
          const out = line.state.shore ? { x: at.x - line.state.shore.x, z: at.z - line.state.shore.z } : null;
          const d = out ? Math.hypot(out.x, out.z) || 1 : 1;
          line.setFish(line.coming.key, line.coming.length, out ? { x: out.x / d, z: out.z / d } : null);
          line.coming = null;
        }
      }
    }
  }

  // ------------------------------------------------ marshmallows

  // Q (or the 🍢 Toast button) at a lit campfire: a marshmallow on a stick in
  // your hand, and everyone else sees you hold it out over the flames. Brown
  // enough already and the same tap eats it instead (updateToasting).
  startToast() {
    const fire = this.fireTarget;
    const b = this.me.body;
    if (!fire || this.mallow) return;
    // Up close beside it, if there is room, so the marshmallow on the end of
    // the stick is out over the flames (the button shows a step or two off).
    const off = Math.hypot(b.x - fire.x - 0.5, b.z - fire.z - 0.5);
    if (off > TOAST_STAND + 0.05) {
      const at = { ...b, x: fire.x + 0.5 + ((b.x - fire.x - 0.5) / off) * TOAST_STAND, z: fire.z + 0.5 + ((b.z - fire.z - 0.5) / off) * TOAST_STAND };
      if (!bodyOverlapsSolid(this.world, at)) Object.assign(b, { x: at.x, z: at.z, vx: 0, vz: 0 });
    }
    this.me.yaw = Math.atan2(fire.x + 0.5 - b.x, fire.z + 0.5 - b.z);
    this.mallow = { fire: { x: fire.x, y: fire.y, z: fire.z }, brown: 0 };
    this.send({ t: 'mallow', op: 'hold', at: [fire.x, fire.y, fire.z] });
    this.showStick(this.pid);
    this.sound.play('place', { kind: 'wood' });
    if (!this.toldToast) {
      this.toldToast = true;
      this.emit('toast', { icon: '🍢', text: `Hold it over the flames till it turns golden, then ${this.touch ? 'tap 🍢 Eat' : 'press Q'} for a munch! Leave it too long and it burns.` });
    }
  }

  // Each frame while your stick is out: it browns over the flames of the
  // campfire you stand beside (stepping away stops it, as overFlames says no),
  // and the fire gone from under you — picked up, or put out — drops the stick.
  updateToasting(dt, input) {
    const m = this.mallow;
    if (!m) return;
    const b = this.me.body;
    const fire = m.fire;
    if (!isCampfire(this.world.get(fire.x, fire.y, fire.z)) || this.dizzy || b.flying || b.inWater) {
      this.dropMallow();
      return;
    }
    const at = this.stickAt();
    const over = overFlames(at, fire.x, fire.y, fire.z);
    const was = mallowState(m.brown);
    m.brown = toastStep(m.brown, over, dt);
    const now = mallowState(m.brown);
    if (now !== was) {
      if (now === 'golden') this.emit('toast', { icon: '🍢', text: 'Golden! Tap to eat it, or hold on a moment more for a little darker.' });
      else if (now === 'burnt') {
        this.burnMallow();
        return;
      }
    }
    // What everyone else sees: how brown it is now, now and then on the way.
    const now2 = performance.now();
    if (now2 - (m.sentAt ?? 0) > 400) {
      m.sentAt = now2;
      this.send({ t: 'mallow', op: 'brown', p: +m.brown.toFixed(2) });
    }
    this.sticks.get(this.pid)?.userData.setBrown(m.brown);
  }

  // Where the marshmallow itself is in the world, while you hold it out: your
  // hand's own place, tipped forward over the fire.
  stickAt() {
    const at = this.players.get(this.pid)?.avatar?.mallowTip();
    if (at) return at;
    const b = this.me.body;
    return { x: b.x, y: b.y + 0.9, z: b.z };
  }

  // Q (or the button) with a marshmallow in hand: eat it. Golden, a happy
  // munch and a heart; raw, a polite little nibble; burnt, an Oops! and a puff
  // of smoke.
  eatMallow() {
    const m = this.mallow;
    if (!m) return;
    const state = mallowState(m.brown);
    const b = this.me.body;
    this.mallow = null;
    this.hideStick(this.pid);
    this.send({ t: 'mallow', op: 'eat', p: +m.brown.toFixed(2) });
    this.eatFx(this.pid, state, m.brown, b.x, b.y + 1.1, b.z);
    if (state === 'golden') {
      if (this.profile.data.stats.toasted < XP_FOR.toasted.cap) this.emit('reward', { x: b.x, y: b.y, z: b.z, xp: XP_FOR.toasted.xp });
      this.profile.count('toasted');
    }
  }

  // The marshmallow left too long over the flames: burnt black, with a puff
  // of smoke and an Oops!
  burnMallow() {
    const m = this.mallow;
    const b = this.me.body;
    this.mallow = null;
    this.hideStick(this.pid);
    this.send({ t: 'mallow', op: 'burn' });
    this.eatFx(this.pid, 'burnt', m.brown, b.x, b.y + 1.1, b.z);
  }

  // The stick dropped: the campfire picked up mid-toast, or you walked off.
  dropMallow() {
    if (!this.mallow) return;
    this.mallow = null;
    this.send({ t: 'mallow', op: 'drop' });
    this.hideStick(this.pid);
  }

  // Someone toasting: the stick in their hand, browning, eaten or burnt, or
  // put away again.
  mallowNews(msg) {
    if (msg.pid === this.pid) return;
    if (msg.op === 'hold') this.showStick(msg.pid);
    else if (msg.op === 'brown') this.sticks.get(msg.pid)?.userData.setBrown(msg.p);
    else if (msg.op === 'eat') {
      const at = this.stickAtOf(msg.pid);
      this.sticks.get(msg.pid)?.userData.setBrown(msg.p);
      this.eatFx(msg.pid, mallowState(msg.p), msg.p, at.x, at.y, at.z);
      this.hideStick(msg.pid);
    } else if (msg.op === 'burn') {
      const at = this.stickAtOf(msg.pid);
      this.eatFx(msg.pid, 'burnt', 0, at.x, at.y, at.z);
      this.hideStick(msg.pid);
    } else if (msg.op === 'drop') this.hideStick(msg.pid);
  }

  // Where a friend's marshmallow is in the world, while they hold one out.
  stickAtOf(pid) {
    const p = this.players.get(pid);
    const at = p?.avatar?.mallowTip();
    if (at) return at;
    const s = p?.avatar?.root.position;
    return s ? { x: s.x, y: s.y + 1.1, z: s.z } : { x: 0, y: 0, z: 0 };
  }

  // The eating itself: the munch, the heart (or the smoke and the Oops!), for
  // everyone to see and hear, whoever's marshmallow it was.
  eatFx(pid, state, brown, x, y, z) {
    const fxs = this.renderer.effects;
    if (state === 'burnt') {
      for (let i = 0; i < 4; i++) {
        fxs.add('puff', x + (Math.random() - 0.5) * 0.2, y + 0.2, z + (Math.random() - 0.5) * 0.2, {
          vy: 0.7 + Math.random() * 0.3,
          size: 0.12 + Math.random() * 0.06,
          grow: 0.3,
          drag: 0.2,
          life: 1.2,
          color: ['#5a544e', '#6e6359'][i % 2],
        });
      }
      if (this.near(x, y, z, 24)) this.sound.play('oops');
      if (pid === this.pid) this.emit('toast', { icon: '😖', text: 'Oops! You left it too long — it burnt black! Another one?' });
      return;
    }
    fxs.hearts(x, y + 0.4, z, state === 'golden' ? 3 : 1);
    if (this.near(x, y, z, 20)) this.sound.play('yum');
    if (pid === this.pid) this.emit('toast', { icon: '🍢', text: state === 'golden' ? 'Mmm, golden and gooey! Yum! 💛' : state === 'dark' ? 'A little dark, but still tasty!' : 'Still white inside… hold it over the flames a little longer!' });
  }

  // The stick in a player's hand, shown (and where it is kept, by player).
  showStick(pid) {
    this.hideStick(pid);
    const stick = marshmallowStick(0, Boolean(this.renderer.life));
    this.sticks.set(pid, stick);
    const p = this.players.get(pid);
    if (p?.avatar) p.avatar.holdStick(stick);
  }

  // The stick out of a player's hand again.
  hideStick(pid) {
    const stick = this.sticks.get(pid);
    if (!stick) return;
    const p = this.players.get(pid);
    p?.avatar?.holdStick(null);
    this.sticks.delete(pid);
  }

  // Up out of your seat, in front of it (or beside it, or on top).
  standUp() {
    const c = this.seat;
    if (!c) return;
    this.seat = null;
    const at = standUpAt(this.world, c.x, c.y, c.z);
    const b = this.me.body;
    Object.assign(b, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, onGround: false });
    unstick(this.world, b);
    this.emit('ride');
  }

  // The island's hot tubs, each frame: steam rises off the water over
  // everyone soaking in one, you and your friends, and while two or more soak
  // in the same tub together, hearts show over it, like a tea party.
  updateHotTubs() {
    const now = performance.now();
    // Everyone soaking: you, and friends sitting in a hot tub's cell.
    const soaking = [];
    if (this.seat) {
      const pose = seatPose(this.world, this.seat.x, this.seat.y, this.seat.z, this.seat.spot);
      if (pose?.pose === 'soak') soaking.push({ who: this.players.get(this.pid), me: true, x: pose.x, y: pose.y, z: pose.z });
    }
    for (const p of this.players.values()) {
      if (p.me || !p.inSeat || !p.avatar) continue;
      const a = p.avatar.root.position;
      if (B.block(this.world.get(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z))).model !== 'hot-tub') continue;
      soaking.push({ who: p, me: false, x: a.x, y: a.y, z: a.z });
    }
    for (const s of soaking) {
      // Now and then, a wisp of steam off the water round their shoulders.
      if (!s.who || now < (s.who.steamAt ?? 0) || !this.near(s.x, s.y, s.z, 40)) continue;
      s.who.steamAt = now + 400 + Math.random() * 300;
      this.renderer.effects.steam(s.x, s.y + 0.5, s.z);
    }
    // Hearts over any tub two are soaking in together, now and then while
    // they do, as a tea party's do. Only the tubs near enough to see, so a
    // far-off one is left alone. The first time you share one with a friend
    // you are told so, once each time you get in; the soak itself counts for
    // the Comfy Spot sticker, as any seat does (sitDown).
    for (const tub of tubsShared(this.world, soaking)) {
      if (!this.near(tub.x + 0.5, tub.y, tub.z + 0.5, 40) || now < (this.tubHeartsAt ?? 0)) continue;
      this.tubHeartsAt = now + 900 + Math.random() * 400;
      this.renderer.effects.hearts(tub.x + 0.5, tub.y + 1.3, tub.z + 0.5, 3);
      const inOne = tub.in.map((i) => soaking[i]);
      const friend = inOne.find((s) => !s.me)?.who?.name ?? null;
      if (!inOne.some((s) => s.me) || !friend || this.tubCounted) continue;
      this.tubCounted = true;
      this.emit('toast', { icon: '♨️', text: `A cozy soak with ${friend}!` });
    }
  }


  // A friend on a swing: carried with their seat, as high as their moves say
  // they have pumped it (sendMove), and the seat told so (seatMotion).
  friendsSwing(a, s, cell) {
    let spot = 0;
    let near = Infinity;
    for (let k = 0; k < 2; k++) {
      const pose = seatPose(this.world, ...cell, k);
      const d = pose ? Math.hypot(s.x - pose.x, s.z - pose.z) : Infinity;
      if (d < near) [spot, near] = [k, d];
    }
    const amp = unpackSwing(s.flags ?? 0);
    a.swingSeat = { cell, spot, amp };
    const r = swungSitter(swingAt(this.renderer.time + swingPhase(...cell), amp), a.root.rotation.y);
    a.rocked = r;
    a.root.rotation.x = r.lean;
    a.root.position.x += r.dx;
    a.root.position.y += r.dy;
    a.root.position.z += r.dz;
  }

  // An avatar sitting in a rocking chair rocked by `angle`, its root where
  // the chair's seat has them and turned to face its way: leaned with the
  // chair, and carried with the seat as it swings about the rockers.
  rockWith(a, angle) {
    const r = rockedSitter(angle, a.root.rotation.y);
    a.rocked = r;
    a.root.rotation.x = r.lean;
    a.root.position.x += r.dx;
    a.root.position.y += r.dy;
    a.root.position.z += r.dz;
  }

  // The seats someone is in, for the renderer: the rocking chairs with someone
  // in them (you or a friend sitting) as 'x,y,z' keys, so those rock and the
  // rest stand still, and the swing sets likewise with the height each seat
  // has been swung to (render/terrain.js animate). A friend's swing swings
  // along with them at whatever height their hips say they are at.
  seatMotion() {
    const satIn = new Set();
    const swinging = new Map();
    const add = (x, y, z, spot, amp) => {
      const model = B.block(this.world.get(x, y, z)).model;
      const key = `${x},${y},${z}`;
      if (model === 'rocking-chair') satIn.add(key);
      if (model !== 'swing-set') return;
      satIn.add(key);
      const amps = swinging.get(key) ?? [0, 0];
      // How high this one is swinging: your own is what you have pumped it to,
      // a friend's what their moves say (friendsSwing).
      amps[spot] = amp ?? GENTLE;
      swinging.set(key, amps);
    };
    if (this.seat) add(this.seat.x, this.seat.y, this.seat.z, this.seat.spot, this.swing ?? GENTLE);
    for (const p of this.players.values()) {
      if (p.me || !p.inSeat || !p.avatar) continue;
      const sw = p.avatar.swingSeat;
      if (sw) add(...sw.cell, sw.spot, sw.amp);
      else {
        const a = p.avatar.root.position;
        add(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z), 0);
      }
    }
    return { satIn, swinging };
  }

  // A tea party: you and a friend both sitting (shared/seats.js) with a Tea
  // Table beside each of your seats, at the same table or two pushed
  // together. Counted once each time you sit down, with hearts over the
  // table; the 🫖 sticker is what it earns.
  checkTeaParty() {
    if (this.teaCounted || !this.seat) return;
    const pose = seatPose(this.world, this.seat.x, this.seat.y, this.seat.z);
    if (!pose || pose.pose !== 'sit') return;
    const mine = teaTableNear(this.world, this.seat.x, this.seat.y, this.seat.z);
    if (!mine) return;
    for (const p of this.players.values()) {
      if (p.me || !p.sitting || !p.avatar) continue;
      const a = p.avatar.root.position;
      const theirs = teaTableNear(this.world, Math.floor(a.x), Math.floor(a.y), Math.floor(a.z));
      if (!theirs || Math.hypot(theirs.x - mine.x, theirs.z - mine.z) > 2) continue;
      this.teaCounted = true;
      this.profile.count('teas');
      this.renderer.effects.hearts(mine.x + 0.5, mine.y + 1.4, mine.z + 0.5, 5);
      if (!this.toldTea) {
        this.toldTea = true;
        this.emit('toast', { icon: '🫖', text: `Tea time with ${p.name}!` });
      }
      return;
    }
  }

  // In your seat, staying put: up you get if you move, or if the seat goes
  // (someone picked it up) or something else moved you (sent home, say).
  stayInSeat(dt, input) {
    const me = this.me;
    const b = me.body;
    const c = this.seat;
    // A desk chair on wheels rolls along the floor with you instead — but
    // only where you may build, for the chair is carried from cell to cell as
    // it goes; anywhere else it is a seat like any other.
    if (this.mayBuild && scootsAt(this.world, c.x, c.y, c.z)) {
      this.scootInSeat(dt, input);
      return;
    }
    // On a swing you swing back and forth, and tapping jump in time as you
    // swing forward pumps you higher; moving, or Shift, gets you off.
    if (B.block(this.world.get(c.x, c.y, c.z)).model === 'swing-set') {
      this.swingInSeat(dt, input);
      return;
    }
    const pose = seatPose(this.world, c.x, c.y, c.z, c.spot);
    if (!pose || Math.hypot(b.x - pose.x, b.z - pose.z) > 0.8) {
      this.seat = null;
      if (pose) return;
      unstick(this.world, b);
      this.emit('ride');
      return;
    }
    const move = input.readMove();
    if (this.dizzy || Math.hypot(move.x, move.y) > 0.3 || input.jump || input.down) {
      this.standUp();
      this.liftLatch = true;
      return;
    }
    Object.assign(b, { x: pose.x, y: pose.y, z: pose.z, vx: 0, vy: 0, vz: 0, onGround: true, inWater: false, flying: false });
    me.yaw = pose.yaw;
    me.speed = 0;
    me.anim = { sit: ANIM.sit, soak: ANIM.sit, lie: ANIM.lie, curl: ANIM.curl }[pose.pose];
    const a = this.players.get(this.pid)?.avatar;
    if (a) {
      a.root.position.set(b.x, b.y, b.z);
      a.root.rotation.y = me.yaw;
      // In a rocking chair you rock with it, leaned over with the seat.
      a.root.rotation.order = 'YXZ';
      a.root.rotation.x = 0;
      if (B.block(this.world.get(c.x, c.y, c.z)).model === 'rocking-chair') this.rockWith(a, rockingAt(this.renderer.time + rockPhase(c.x, c.y, c.z)));
      a.update(dt, me.anim, 0);
      a.shadow.visible = false;
    }
  }

  // On a swing, swinging: you swing gently back and forth on your own, and a
  // tap of jump as you swing forward pumps you higher (a mistimed one less),
  // up to almost level with the top bar. Walking off, or Shift, gets you off
  // beside it. Friends see you swing: your seat swings with you (render/
  // terrain.js), each at the height you have pumped it to.
  swingInSeat(dt, input) {
    const me = this.me;
    const b = me.body;
    const c = this.seat;
    const pose = seatPose(this.world, c.x, c.y, c.z, c.spot);
    if (!pose) {
      this.seat = null;
      unstick(this.world, b);
      this.emit('ride');
      return;
    }
    const move = input.readMove();
    if (this.dizzy || input.down || Math.hypot(move.x, move.y) > 0.3) {
      this.standUp();
      this.liftLatch = true;
      return;
    }
    const t = this.renderer.time + swingPhase(c.x, c.y, c.z);
    // How high you have swung so far, settling back to a gentle swing when you
    // stop pumping, as a swing left alone does.
    this.swing = settle(this.swing ?? GENTLE, dt);
    // A tap of jump as you swing forward (and only a tap: holding it does no
    // more) puts your legs out and pumps you higher, the better timed the
    // higher — the front of the swing is where it counts.
    if (input.jump && !this.pumpLatch) {
      this.pumpLatch = true;
      // Well timed is at the bottom of the swing, going forward: putting your
      // legs out there does the most, and the further from that the less.
      const how = Math.max(0, Math.cos(t * Math.PI));
      this.swing = Math.min(MOST, this.swing + PUMP * how);
      this.sound.play('jump', { hop: true });
    }
    if (!input.jump) this.pumpLatch = false;
    const a = swingAt(t, this.swing);
    Object.assign(b, { x: pose.x, y: pose.y, z: pose.z, vx: 0, vy: 0, vz: 0, onGround: false, inWater: false, flying: false });
    me.yaw = pose.yaw;
    me.speed = 0;
    me.anim = ANIM.sit;
    const av = this.players.get(this.pid)?.avatar;
    if (av) {
      av.root.position.set(b.x, b.y, b.z);
      av.root.rotation.y = me.yaw;
      // On a swing you swing with the seat, leaned back as it goes up.
      av.root.rotation.order = 'YXZ';
      const s = swungSitter(a, me.yaw);
      av.root.position.x += s.dx;
      av.root.position.y += s.dy;
      av.root.position.z += s.dz;
      av.root.rotation.x = s.lean;
      av.update(dt, me.anim, 0);
      av.shadow.visible = false;
    }
  }

  // Rolling round the floor in a wheeled desk chair you are sitting in: the
  // walk keys roll it gently the way you steer, and it turns as it goes. Your
  // body leads and the chair follows from cell to cell, so friends see both
  // move; when you stop or get off, there it stays. A bump into anything solid
  // stops it, and the ground only: it will not roll off a step, into water or
  // out of the island.
  scootInSeat(dt, input) {
    const me = this.me;
    const b = me.body;
    const w = this.world;
    const c = this.seat;
    // Any get-off (jump or Shift) gets you off, beside the chair where it
    // stopped.
    if (this.dizzy || input.jump || input.down) {
      this.standUp();
      this.liftLatch = true;
      return;
    }
    const move = this.steer(input.readMove(), dt);
    const yaw = this.renderer.view.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const mx = fx * move.y + -fz * move.x;
    const mz = fz * move.y + fx * move.x;
    // The chair's own cell is where you sit, so as far as this one roll is
    // concerned it is not there: you glide out of it, and into whatever is
    // beside it, which is what stops you. (physics.js needs no more of a world
    // than this.)
    const free = { W: w.W, H: w.H, D: w.D, get: (x, y, z) => (x === c.x && y === c.y && z === c.z ? B.AIR : w.get(x, y, z)) };
    // Rolling is gentler than walking, and speeds up and slows down only
    // gradually, as a chair on wheels does: let go and it coasts to a stop.
    stepBody(free, b, { mx, mz, jump: false, down: false, run: false }, dt, { move: SCOOT, bounce: false });
    b.inWater = false;
    b.vy = 0;
    b.flying = false;
    b.onGround = true;
    // Where the chair now is: the cell your hips are over, if it is a place it
    // could stand (empty, with headroom, on solid dry ground, inside the
    // island); otherwise it stays where it was and you with it.
    const id = w.get(c.x, c.y, c.z);
    const nx = Math.floor(b.x);
    const ny = Math.floor(b.y + 0.1);
    const nz = Math.floor(b.z);
    const sits = (x, y, z) => w.inBounds(x, y, z) && !B.SOLID[w.get(x, y, z)] && !B.SOLID[w.get(x, y + 1, z)] && B.SOLID[w.get(x, y - 1, z)] && w.get(x, y, z) !== B.WATER && w.get(x, y - 1, z) !== B.WATER;
    if ((nx !== c.x || ny !== c.y || nz !== c.z) && sits(nx, ny, nz)) {
      // The chair turns to face the way it is rolling, so its back is behind
      // you as you scoot (as any seat, you face the way it faces); standing
      // still, it keeps the way it faces.
      const going = Math.hypot(b.vx, b.vz) > 0.3 ? Math.atan2(b.vx, b.vz) : null;
      // Its front (RAIL_DIRS: 0 +x, 1 +z, 2 -x, 3 -z) is the way it rolls —
      // atan2(vx, vz) is 0 rolling toward +z — so its back is behind you as you
      // scoot; standing still, it keeps the way it faces.
      const front = going === null ? B.block(id).front : ((1 - Math.round(going / (Math.PI / 2))) % 4 + 4) % 4;
      const moved = B.turnedTo(id, front);
      // The cell it leaves must still be the chair, so a friend's build landing
      // there between one roll and the next does not get wiped away.
      if (this.edit('scoot', [nx, ny, nz, moved, c.x, c.y, c.z, B.AIR], { expect: [B.AIR, id], undoable: false })) {
        c.x = nx;
        c.y = ny;
        c.z = nz;
      }
    }
    // You sit as the chair has you, facing the way it faces.
    const pose = seatPose(w, c.x, c.y, c.z, c.spot) ?? null;
    if (!pose) {
      this.seat = null;
      unstick(w, b);
      this.emit('ride');
      return;
    }
    Object.assign(b, { x: pose.x, y: pose.y, z: pose.z, onGround: true, inWater: false, flying: false });
    me.yaw = pose.yaw;
    me.speed = Math.hypot(b.vx, b.vz);
    me.anim = ANIM.sit;
    const a = this.players.get(this.pid)?.avatar;
    if (a) {
      a.root.position.set(b.x, b.y, b.z);
      a.root.rotation.y = me.yaw;
      a.root.rotation.order = 'YXZ';
      a.root.rotation.x = 0;
      a.update(dt, me.anim, 0);
      a.shadow.visible = false;
    }
  }

  // Up on its back (the island said yes): from now on you move it, and the
  // island puts it under you.
  mount(entry) {
    const m = entry.model.group;
    const ride = startRide(this.world, entry.type, { x: m.position.x, y: m.position.y, z: m.position.z, yaw: m.rotation.y });
    if (!ride) {
      this.send({ t: 'critter', op: 'off' });
      this.emit('notice', { text: `There is no room to ride ${entry.name || 'it'} here. Lead them somewhere more open!`, level: 'info' });
      return;
    }
    const b = this.me.body;
    ride.id = entry.id;
    // A little hop up onto its back.
    ride.hop = { t: 0, x: b.x, y: b.y, z: b.z };
    this.riding = ride;
    // Room to see a racing dragon and the way ahead of it.
    if (ride.r.soar) {
      const v = this.renderer.view;
      ride.viewWas = v.goal?.dist ?? v.dist;
      v.goal = { dist: Math.max(ride.viewWas, 10), pitch: 0.2 };
    }
    // Its own hearts, for the bar by yours (ui.js renderHp): full, until the
    // island says a bump has taken some.
    entry.rideHearts = entry.rideHearts ?? RIDE_HEARTS;
    entry.rideMax = entry.rideMax ?? RIDE_HEARTS;
    b.flying = false;
    this.emit('fly', false);
    this.sound.play('jump');
    this.sound.play(entry.type);
    const info = CRITTER_INFO[entry.type];
    const name = entry.name || `the ${info.name.toLowerCase()}`;
    if (info.vehicle) {
      const how = this.touch ? 'Tap 👋 Get out to get out.' : 'Press Q to get out.';
      const what = {
        digger: `Drive into a hill to dig a tunnel! Hold jump to dig up, or ${this.touch ? '⬇️' : 'Shift'} to dig down.`,
        kart: 'The fastest wheels on the island! On a race track, cross the finish line to start your lap clock.',
        paintvan: 'It paints the ground you drive over, in the colour you picked with the Paint tool!',
        minecart: 'Push to roll along the rails! Jump to ring the bell.',
        scooter: 'Quicker than you run! Jump to ring the bell.',
        bus: 'Friends can hop on behind you! Jump to honk!',
        ferry: 'Friends can hop on behind you! Jump to toot!',
        helicopter: `Hold jump to fly up, and ${this.touch ? '⬇️' : 'Shift'} to come down! Two friends can hop on behind you.`,
        balloon: `Hold jump to float up, and ${this.touch ? '⬇️' : 'Shift'} to come down! Four friends can hop on with you.`,
      }[entry.type] ?? 'Jump to honk!';
      this.emit('toast', { icon: info.icon, text: `You are driving ${name}! ${what} ${how}` });
      this.profile.count('drives');
    } else {
      const how = this.touch ? 'Tap 👋 Get off to get down.' : 'Press Q to get off.';
      const soar = `Hold jump to take off! Push ahead to gather speed, sideways to turn, and ${this.touch ? '⬇️' : 'Shift'} to dive.${this.skyCourse ? ' Follow the arrow through the gates!' : ''}`;
      const trick =
        { leap: 'Jump to leap!', spout: 'Jump to blow water!', spray: 'Jump to spray water!' }[ride.r.trick] ??
        (ride.r.soar ? soar : ride.r.air ? `Hold jump to fly up, and ${this.touch ? '⬇️' : 'Shift'} to come down!` : 'Jump to jump!');
      // A dragon bops from the saddle: fire at whatever is ahead (attack above).
      const fire = entry.type === 'dragon' ? ` Bop (${this.touch ? '👊' : 'X'}) to breathe fire!` : '';
      this.emit('toast', { icon: info.icon, text: `You are riding ${name}! ${trick}${fire} ${how}` });
      this.profile.count('rides');
      if (ride.r.sea) this.profile.count('searides');
    }
    this.railed = 0;
    this.emit('ride');
  }

  // Getting off, at once: the island is told where you left it.
  getOff() {
    const ride = this.riding;
    // Not in the middle of a leap.
    if (!ride || ride.leap) return;
    this.sendMove(true);
    this.send({ t: 'critter', op: 'off' });
    this.dismount();
  }

  // Down beside it (or, if it went away, off where it was), and on foot again.
  dismount() {
    const ride = this.riding;
    if (!ride) return;
    this.riding = null;
    if (ride.viewWas !== undefined) this.renderer.view.goal = { dist: ride.viewWas, pitch: this.renderer.view.pitch };
    const at = getOffAt(this.world, ride);
    const b = this.me.body;
    // Out of a helicopter or a balloon up in the air, you fly — but never
    // on the shared isle, where nobody flies on their own: there you come down.
    const flying = !this.shared && Boolean(at.flying);
    Object.assign(b, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, onGround: false, flying });
    if (flying) this.emit('fly', true);
    unstick(this.world, b);
    const entry = this.critters.get(ride.id);
    if (entry) {
      // It stays where it was left, until the island says where it goes next.
      const r = ride.body;
      entry.snaps = [{ t: performance.now(), x: r.x, y: r.y, z: r.z, yaw: ride.yaw, state: 'idle' }];
      entry.model.setRider(null);
    }
    this.sound.play('land');
    this.emit('ride');
  }

  // In a seat for friends (the island said yes): a friend drives, and you
  // ride along wherever they go.
  hopOn(entry, seat) {
    const b = this.me.body;
    if (b.flying) {
      b.flying = false;
      this.emit('fly', false);
    }
    this.seat = null;
    this.aboard = { id: entry.id, seat, type: entry.type, held: true, hop: { t: 0, x: b.x, y: b.y, z: b.z } };
    this.sound.play('jump');
    const info = CRITTER_INFO[entry.type];
    const name = entry.name || `the ${info.name.toLowerCase()}`;
    const driver = this.players.get(entry.rider);
    const who = driver ? `${driver.name || 'A friend'} is driving.` : 'Nobody is driving yet.';
    const how = this.touch ? 'Tap 👋 Get out to get out.' : 'Press Q to get out.';
    // A fun park's ride goes round by itself; the roller coaster's lap bar
    // comes down.
    if (info.ride.coaster) this.emit('toast', { icon: info.icon, text: `Lap bar down! The ${info.name} sets off soon. Hold on tight!` });
    else if (info.fixed) this.emit('toast', { icon: info.icon, text: `All aboard the ${info.name}! Round and round you go. ${how}` });
    else this.emit('toast', { icon: info.icon, text: `All aboard ${name}! ${who} Jump to honk. ${how}` });
    if (driver) this.profile.count('along');
    this.emit('ride');
  }

  // Getting out of a seat for friends, at once.
  getOut() {
    if (!this.aboard) return;
    // Out of the roller coaster only at the station.
    if (CRITTER_INFO[this.aboard.type].ride.coaster && trainAt().phase !== 'station') {
      if (performance.now() > (this.holdOnAt ?? 0)) {
        this.holdOnAt = performance.now() + 3000;
        this.emit('toast', { icon: '🎢', text: 'Hold on tight! You get off back at the station.' });
      }
      return;
    }
    this.sendMove(true);
    this.send({ t: 'critter', op: 'off' });
    this.hopOff();
  }

  // Down beside the vehicle (or where you were, if it went away), and on
  // foot again.
  hopOff() {
    const a = this.aboard;
    if (!a) return;
    this.aboard = null;
    const b = this.me.body;
    let flying = false;
    // Upright again, out of the roller coaster.
    const av = this.players.get(this.pid)?.avatar;
    if (av) av.root.rotation.set(0, av.root.rotation.y, 0);
    const entry = this.critters.get(a.id);
    if (entry) {
      const g = entry.model.group;
      const at = getOffAt(this.world, { body: { x: g.position.x, y: g.position.y, z: g.position.z, inWater: false }, yaw: g.rotation.y, r: CRITTER_INFO[a.type].ride });
      Object.assign(b, { x: at.x, y: at.y, z: at.z });
      flying = Boolean(at.flying);
    }
    // Out of a helicopter or a balloon up in the air, you fly — but never
    // on the shared isle, where nobody flies on their own: there you come down.
    flying = !this.shared && flying;
    Object.assign(b, { vx: 0, vy: 0, vz: 0, onGround: false, flying });
    if (flying) this.emit('fly', true);
    unstick(this.world, b);
    this.sound.play('land');
    this.emit('ride');
  }

  // Riding along: nothing to steer, but jump honks.
  rideAlong(input) {
    const a = this.aboard;
    if (!this.critters.get(a.id) || this.dizzy) {
      this.hopOff();
      return;
    }
    input.readMove();
    if (input.jump && !a.held) {
      const now = performance.now();
      if (now > (a.trickAt ?? 0)) {
        a.trickAt = now + 700;
        this.send({ t: 'critter', op: 'trick' });
      }
    }
    a.held = Boolean(input.jump);
    this.me.anim = ANIM.ride;
    if (CRITTER_INFO[a.type].ride.coaster) this.coasterAlong(a);
  }

  // On the roller coaster: the camera behind you the way the train goes
  // (but not swung round in the loop, upside down), the chain clacking up
  // the lift hill, a whoosh down the drops, and back at the station a word
  // on getting off or going round again.
  coasterAlong(a) {
    const now = performance.now();
    const train = trainAt();
    const f = a.frame;
    if (f && f.up > 0.4 && train.v > 1) {
      const v = this.renderer.view;
      const heading = f.yaw + Math.PI;
      v.yaw += (heading - v.yaw - Math.PI * 2 * Math.floor((heading - v.yaw + Math.PI) / (Math.PI * 2))) * Math.min(1, (now - (a.lastAt ?? now)) / 400);
    }
    a.lastAt = now;
    if (train.phase === 'lift' && now > (a.clackAt ?? 0)) {
      a.clackAt = now + 280;
      this.sound.play('clack', { speed: 3 });
    }
    if (train.v > 11 && !a.whooshed) {
      a.whooshed = true;
      this.sound.play('swish');
    } else if (train.v < 8) a.whooshed = false;
    if (train.phase === 'station' && a.away) {
      this.emit('toast', { icon: '🎢', text: `Back at the station! ${this.touch ? 'Tap 👋 Get out' : 'Press Q'} to get off, or stay on to go again.` });
      this.profile.count('coasters');
    }
    a.away = train.phase !== 'station';
  }

  // Whoever rides is drawn as high as what they ride is, over ground drawn
  // smooth (renderer.js liftEntities).
  sayMounts() {
    for (const p of this.players.values()) if (p.avatar) p.avatar.root.userData.on = null;
    for (const c of this.critters.values()) {
      for (const pid of [c.rider, ...c.passengers]) {
        const a = pid ? this.players.get(pid)?.avatar : null;
        if (a?.anim === ANIM.ride) a.root.userData.on = c.model.group;
      }
    }
  }

  // Everyone riding along in a vehicle, in their seats in it as it is drawn
  // (you too, and the camera with you), whatever their page last said.
  seatPassengers(dt) {
    for (const c of this.critters.values()) {
      if (!c.passengers.some(Boolean)) continue;
      const g = c.model.group;
      const r = CRITTER_INFO[c.type].ride;
      const speed = c.model.hs ?? 0;
      c.passengers.forEach((pid, i) => {
        if (!pid) return;
        const seat = riderAt(c.type, { x: g.position.x, y: g.position.y, z: g.position.z, yaw: g.rotation.y }, i + 1);
        const p = this.players.get(pid);
        const mine = pid === this.pid && this.aboard?.id === c.id;
        // A friend's page that has not put them in it yet: where they are.
        if (!p?.avatar || (!mine && !p.seated)) return;
        let { x, y, z } = seat;
        if (mine) {
          Object.assign(this.me.body, { x, y, z, vx: 0, vy: 0, vz: 0, onGround: true, inWater: false, flying: false });
          this.me.yaw = seat.yaw;
          this.me.speed = speed;
          const h = this.aboard.hop;
          if (h) {
            // Hopping up from where you stood.
            h.t += dt;
            const k = Math.min(1, h.t / 0.3);
            x = h.x + (x - h.x) * k;
            y = h.y + (y - h.y) * k + Math.sin(Math.PI * k) * 0.5;
            z = h.z + (z - h.z) * k;
            if (k >= 1) this.aboard.hop = null;
          }
        }
        const av = p.avatar;
        av.root.position.set(x, y, z);
        // On the roller coaster, turned with the track: up the lift, down
        // the drops, head down over the top of the loop.
        if (seat.q && !(mine && this.aboard.hop)) av.root.quaternion.set(...seat.q);
        else av.root.rotation.set(0, seat.yaw, 0);
        if (mine) this.aboard.frame = { yaw: seat.yaw, up: seat.up ?? 1 };
        av.ride = r;
        av.along = true;
        if (mine) av.update(dt, ANIM.ride, speed);
        av.shadow.visible = false;
      });
    }
  }

  // Your animal, moved as you steer it, and you on its back.
  moveRide(dt, input) {
    const ride = this.riding;
    const me = this.me;
    // On the grid for 3, 2, 1… nobody goes till GO.
    const frozen = this.raceFrozen();
    const move = frozen ? { x: 0, y: 0 } : this.steer(input.readMove(), dt);
    const soaring = Boolean(ride.r.soar && ride.body.flying);
    // Up on a racing dragon, sideways as you push on ahead turns you.
    if (soaring && move.y > 0.2) this.renderer.view.yaw -= move.x * SOAR_TURN * dt;
    const yaw = this.renderer.view.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const wind = soaring && this.skyCourse && !frozen ? windAt(this.skyCourse, me.body.x, me.body.y, me.body.z, ride.body.vx, ride.body.vz) : 0;
    // Down (Shift, or ⬇️) dives at sea (and gets off on land: see pressDown).
    const ev = stepRide(this.world, ride, { mx: fx * move.y + -fz * move.x, mz: fz * move.y + fx * move.x, jump: input.jump && !frozen, down: input.down && !frozen, run: input.run, wind }, dt, { ramps: this.ramps });
    const r = ride.body;
    // Rolling along rails, the camera swings round behind you the way you
    // are going, as on a roller coaster: pushing ahead keeps you going ahead.
    if (ride.rail?.next && ride.rail.v > 0.5) {
      const heading = Math.atan2(ride.rail.next.x - ride.rail.x, ride.rail.next.z - ride.rail.z) + Math.PI;
      const v = this.renderer.view;
      v.yaw += (heading - v.yaw - Math.PI * 2 * Math.floor((heading - v.yaw + Math.PI) / (Math.PI * 2))) * Math.min(1, dt * 2.5);
    }
    // On land and off the rails, it steps out of whatever it walked into too.
    if (!ride.r.sea && !ride.rail) keepApart(this.world, r, this.standing(`c${ride.id}`), `c${ride.id}`);
    const seat = riderAt(ride.type, { x: r.x, y: r.y, z: r.z, yaw: ride.yaw });
    const b = me.body;
    // Flying with it (a helicopter or a balloon) says so on your own body
    // too: the island knows, and King Grumble's stomp misses.
    Object.assign(b, { x: seat.x, y: seat.y, z: seat.z, vx: r.vx, vy: r.vy, vz: r.vz, onGround: r.onGround, inWater: false, flying: Boolean(r.flying) });
    const speed = Math.hypot(r.vx, r.vz);
    me.yaw = ride.yaw;
    me.speed = speed;
    me.anim = ANIM.ride;
    const fxs = this.renderer.effects;
    const entry = this.critters.get(ride.id);
    if (ev.jumped) {
      this.sound.play('jump');
      if (Math.random() < 0.4) this.sound.play(ride.type);
    }
    if (ev.landed > 7) {
      this.sound.play('land');
      fxs.dust(r.x, r.y, r.z);
    }
    if (ev.leapt || ev.splashed) {
      const top = this.surfaceAt(r.x, r.z);
      if (top !== null) fxs.splash(r.x, top, r.z);
      this.sound.play('splash');
    }
    if (ev.trick) {
      const now = performance.now();
      if (now > (ride.trickAt ?? 0)) {
        // A honk can come again sooner than a spout or a spray.
        ride.trickAt = now + (ride.r.trick === 'honk' ? 700 : 2600);
        this.send({ t: 'critter', op: 'trick' });
      }
    }
    if (ev.dig) this.drill(ev.dig);
    if (ev.paint) this.paintTrail(ev.paint);
    if (ev.mow) this.mow(ev.mow);
    if (this.raceTrack) this.timeLap(lapStep(this.lapClock(), this.raceTrack, r.x, r.y, r.z, performance.now()));
    else if (this.skyCourse && ride.r.soar) this.flyGates(b, dt);
    // Along the rails: clickety-clack over each rail, a clunk at the end of the line.
    if (ev.rolled) {
      this.railed += ev.rolled;
      this.stepAcc += ev.rolled;
      if (this.stepAcc > 1) {
        this.stepAcc = 0;
        this.sound.play('clack', { speed });
      }
      if (this.railed >= 1) {
        this.profile.count('railed', Math.floor(this.railed));
        this.railed %= 1;
      }
    }
    if (ev.bumped) this.sound.play('bump');
    // Up into the air, and back down.
    if (ev.tookOff) {
      this.sound.play('liftoff', { type: ride.type });
      fxs.dust(r.x, r.y, r.z);
      // The 🚁 sticker is for flying the aircraft — and the dragon.
      if (CRITTER_INFO[ride.type].vehicle || ride.r.air) this.profile.count('flights');
    }
    if (ev.touchedDown) {
      this.sound.play('land');
      fxs.dust(r.x, r.y, r.z);
    }
    const vehicle = CRITTER_INFO[ride.type].vehicle;
    if (vehicle) {
      // An engine's hum, a little higher the faster it goes (and up in the
      // air, the whirr of the rotor or the roar of the burner, even hovering).
      const flying = r.flying;
      if (!ride.rail && (speed > 0.5 || flying) && ride.type !== 'minecart') {
        this.stepAcc += Math.max(speed, flying ? 4 : 0) * dt;
        if (this.stepAcc > 1.4) {
          this.stepAcc = 0;
          this.sound.play('motor', { type: ride.type, speed });
          if (r.onGround || ride.r.sea) this.profile.count('steps');
        }
      }
      if (ride.r.sea && speed > 2 && Math.random() < dt * 10) {
        const top = this.surfaceAt(r.x, r.z);
        if (top !== null) fxs.splash(r.x - Math.sin(ride.yaw) * 0.8, top, r.z - Math.cos(ride.yaw) * 0.8);
      }
    } else if (r.onGround && speed > 0.5) {
      // Hoofbeats, or big soft paws.
      this.stepAcc += speed * dt;
      if (this.stepAcc > (speed > ride.r.walk * 1.1 ? 1.6 : 1)) {
        this.stepAcc = 0;
        this.sound.play('hoof', { big: ride.type === 'elephant' || ride.type === 'polarbear' });
        this.profile.count('steps');
      }
    }
    // A racing dragon's wings, now and then as it glides.
    if (soaring) {
      this.stepAcc += dt * (r.vy > 2 ? 1.6 : 1);
      if (this.stepAcc > 0.95) {
        this.stepAcc = 0;
        this.sound.play('flap', { speed });
      }
    }
    // A unicorn leaves sparkles where it goes.
    if (ride.type === 'unicorn' && speed > 1 && Math.random() < dt * 14) fxs.sparkles(r.x - Math.sin(ride.yaw) * 0.6, r.y + 0.7, r.z - Math.cos(ride.yaw) * 0.6, 2, ['#ff9ec7', '#fff08a', '#8fd3ff', '#c7a4ff']);
    if (b.y > 40) this.profile.count('highest', Math.floor(b.y), { max: true });
    const self = this.players.get(this.pid);
    if (self?.avatar) {
      const a = self.avatar;
      let { x, y, z } = seat;
      if (ride.hop) {
        // Hopping up from where you stood.
        const h = ride.hop;
        h.t += dt;
        const k = Math.min(1, h.t / 0.3);
        x = h.x + (x - h.x) * k;
        y = h.y + (y - h.y) * k + Math.sin(Math.PI * k) * 0.5;
        z = h.z + (z - h.z) * k;
        if (k >= 1) ride.hop = null;
      }
      a.root.position.set(x, y, z);
      a.root.rotation.y = ride.yaw;
      a.ride = ride.r;
      a.along = false;
      a.update(dt, ANIM.ride, speed);
      a.shadow.visible = false;
    }
    if (entry) entry.model.setRider(shirtColor(this.profile.look.shirt));
  }

  // Shift or ⬇️ pressed: off the animal you are riding on land (at sea, it
  // dives, as long as it is held; the digger digs down, a helicopter or a
  // balloon comes down, and a mine cart on its rails rolls on). On foot in the air, it lands you at the next bounce
  // on a trampoline, held down then or not.
  pressDown() {
    if (this.dizzy) return;
    // (In the Land of Nod, down is a roll.)
    if (this.nod) {
      this.nod.fight.roll();
      return;
    }
    // (In a story of the Storybook, down is held, to drop through a plank.)
    if (this.book || this.gig) return;
    if (this.seat) {
      this.standUp();
      return;
    }
    if (this.riding) {
      if (!this.riding.r.sea && !this.riding.r.drill && !this.riding.rail && !this.riding.r.air) this.getOff();
      return;
    }
    if (this.aboard) {
      const r = CRITTER_INFO[this.aboard.type].ride;
      if (!r.sea && !r.air) this.getOut();
      return;
    }
    const b = this.me?.body;
    if (b && !b.flying && !b.inWater && !(b.onGround && b.vy === 0)) this.landNext = true;
  }

  // The digger's drill taking out the ground in front of it, with any jewels
  // in it going in your basket (and, those dug out, for keeps).
  drill(dig) {
    // Only the owner builds on this island right now (or it is the shared
    // isle, nobody's to build on): the drill stays still.
    if (!this.mayBuild) {
      if (!this.riding.toldNoDig) this.emit('notice', { text: this.staysAsMade ? `${this.world.name} stays just as it is, so the digger cannot dig.` : 'The island owner is the only builder right now, so the digger cannot dig.', level: 'info' });
      this.riding.toldNoDig = true;
      return;
    }
    const plan = drillEdit(this.world, dig);
    const cells = plan.cells;
    if (!this.edit('pick', cells, { undoable: !plan.collected.length })) return;
    this.previewKey = '';
    this.editEffects('pick', cells, true);
    for (let i = 0; i < cells.length; i += 8) this.renderer.effects.dust(cells[i] + 0.5, cells[i + 1], cells[i + 2] + 0.5);
    this.sound.play('dig');
    let dug = 0;
    for (let i = 3; i < cells.length; i += 4) if (cells[i] === B.AIR || cells[i] === B.WATER) dug++;
    this.profile.count('drilled', dug);
    if (plan.collected.length) this.collect(plan.collected, cells);
  }

  // Round a racing island's track, the lap clock: crossing the finish line
  // starts it, and crossing it again after going all the way round tells
  // you your time, and whether it is your best on this island yet (kept in
  // this browser).
  timeLap(ev) {
    if (!ev) return;
    const key = this.lapKey;
    if (ev.lap !== undefined) this.profile.count(this.skyCourse ? 'skylaps' : 'laps');
    // In a race, the race tells you how you are doing instead (raceFx).
    if (this.racing) return;
    if (ev.start) {
      this.emit('toast', { icon: '🏁', text: this.skyCourse ? 'Go! Your lap clock is running — through every gate and back to this one!' : 'Go! Your lap clock is running — all the way round and back over the line!' });
      this.sound.play('ding');
      return;
    }
    if (ev.lap === undefined) return;
    if (ev.best) save('laps', { ...load('laps', {}), [key]: ev.lap });
    this.emit('toast', { icon: ev.best ? '🏆' : '🏁', text: `Lap: ${lapTime(ev.lap)}${ev.best ? ' — your best yet!' : ` (your best: ${lapTime(this.lap.best)})`}` });
    this.sound.play(ev.best ? 'fanfare' : 'ding');
  }

  get lapKey() {
    return `${this.world.name}|${this.world.seed}`;
  }

  // Your lap clock on what you are riding, a new one for each.
  lapClock() {
    if (this.lap?.id !== this.riding.id) this.lap = { id: this.riding.id, best: load('laps', {})[this.lapKey] };
    return this.lap;
  }

  // Up on one of a Dragon Race Island's dragons, round its gates
  // (skyrace.js): each one you go through blows a gust of wind behind you.
  flyGates(b, dt) {
    const c = this.skyCourse;
    const now = performance.now();
    const clock = this.lapClock();
    // In a race it is the island that counts your gates: where its count and
    // yours are not the same a while (one of you just missed one), its.
    const mine = this.racing && this.race.phase === 'race' ? this.race.racers.find((q) => q.pid === this.pid) : null;
    if (mine && (mine.next ?? 0) !== (clock.next ?? 0)) {
      this.gatesOff = (this.gatesOff ?? 0) + dt;
      if (this.gatesOff > 1.2) Object.assign(clock, { next: mine.next ?? 0, was: undefined });
    } else this.gatesOff = 0;
    const ev = skyStep(clock, c.gates, b.x, b.y, b.z, now);
    if (!ev) return;
    gusted(this.riding);
    this.renderer.course?.through(ev.gate);
    this.sound.play('gate', { n: ev.gate });
    const g = c.gates[ev.gate];
    this.renderer.effects.sparkles(g.x, g.y, g.z, 14, ['#fff3c4', '#ffd35a', '#ffffff', '#ffb870']);
    this.timeLap(ev);
  }

  // The gate you are after, up on one of its dragons: -1 with none.
  get nextGate() {
    if (!this.skyCourse || !this.riding?.r.soar) return -1;
    return this.lap?.id === this.riding.id ? (this.lap.next ?? 0) : 0;
  }

  // How flying a racing dragon looks: the camera leaning into its turns and
  // drawing wider with its speed, its gates, and the wind past you.
  flyView(dt) {
    const v = this.renderer.view;
    const ride = this.riding?.r.soar && this.riding.body.flying ? this.riding : null;
    const b = ride?.body;
    const speed = b ? Math.hypot(b.vx, b.vz) : 0;
    if (ride || v.rush) {
      const rush = ride ? Math.min(1, Math.max(0, (speed - 9) / 13)) * (this.renderer.joltScale < 1 ? 0.4 : 1) : 0;
      v.rush = (v.rush ?? 0) + (rush - (v.rush ?? 0)) * Math.min(1, dt * 2.5);
      if (!ride && v.rush < 0.004) v.rush = 0;
      const d = ride ? ride.yaw - (ride.wasYaw ?? ride.yaw) : 0;
      if (ride) ride.wasYaw = ride.yaw;
      const turning = (d - Math.PI * 2 * Math.floor((d + Math.PI) / (Math.PI * 2))) / Math.max(dt, 1e-3);
      // (Hardly at all for whoever asked their computer for less motion.)
      const bank = Math.min(0.13, Math.max(-0.13, turning * 0.075)) * v.rush * this.renderer.joltScale;
      v.bank = (v.bank ?? 0) + (bank - (v.bank ?? 0)) * Math.min(1, dt * 3);
      if (!ride && Math.abs(v.bank) < 1e-3) v.bank = 0;
    }
    this.renderer.course?.update(dt, { next: this.nextGate, rider: b ? { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz } : null, camera: this.renderer.camera });
  }

  // ------------------------------------------------ the escape house

  // Q (or the Press, Open or Turn button) at a puzzle in an escape house
  // (shared/escape.js): the island works out what it does, for everyone.
  useEscape() {
    const t = this.escapeTarget;
    if (t) this.send({ t: 'escape', at: [t.x, t.y, t.z] });
  }

  // What came of someone using a puzzle in the escape house (or of it
  // locking up again), as the island tells of it: heard and told by
  // whoever is in or by the house.
  escapeFx(msg) {
    const b = this.me?.body;
    const house = this.escapeHouse;
    if (!b || !house) return;
    const near = Math.hypot(b.x - house.cx, b.z - house.cz) < 30;
    if (!near) return;
    const at = Array.isArray(msg.at) ? msg.at : null;
    const fx = at ? this.renderer.effects : null;
    const toast = (icon, text) => this.emit('toast', { icon, text });
    switch (msg.f) {
      case 'press':
        this.sound.play('ding');
        fx?.sparkles(at[0] + 0.5, at[1] + 0.5, at[2] + 0.5, 6);
        break;
      case 'wrong':
        this.sound.play('no');
        toast('❌', 'Oops, not that one — the buttons all went dark. Look at the stars over 1, 2, 3, 4 again!');
        break;
      case 'empty':
        this.sound.play('clack');
        toast('📦', 'Empty! Look at the map again — which crate has the X?');
        break;
      case 'turn':
        this.sound.play('clack');
        break;
      case 'open':
        if (msg.out) {
          this.sound.play('victory');
          toast('🎉', `You escaped${Number.isFinite(msg.ms) ? ` in ${lapTime(msg.ms)}` : ''}! The way out is open!`);
          if (roomAt(house, b.x, b.y, b.z) || this.escapeRoom) this.profile.count('escapes');
        } else {
          this.sound.play(msg.key ? 'fanfare' : 'open');
          toast(msg.key ? '🗝️' : '🔓', msg.key ? 'You found the key! The door to room 3 is open!' : 'Click! The door to room 2 is open!');
        }
        if (fx) fx.sparkles(at[0] + 0.5, at[1] + 0.8, at[2] + 0.5, 20);
        break;
      case 'reset':
        toast('🔐', 'The escape house is locked up again, with new puzzles inside!');
        break;
      default:
        break;
    }
  }

  // Walking into a room of the escape house: what its puzzle is, unless
  // it is solved already.
  escapeHints() {
    const b = this.me.body;
    const room = roomAt(this.escapeHouse, b.x, b.y, b.z);
    if (room === this.escapeRoom) return;
    this.escapeRoom = room;
    const tip = [
      null,
      ['🔴', 'Room 1: press the buttons (Q) in the order the stars over 1, 2, 3, 4 show!'],
      ['🗺️', 'Room 2: the map shows which crate hides the key — open it (Q)!'],
      ['🔢', 'Room 3: count the stars of each colour, then turn (Q) each dial to its number!'],
    ][room];
    if (tip && !doorOpen(this.world, this.escapeHouse, room)) this.emit('toast', { icon: tip[0], text: tip[1] });
  }

  // ------------------------------------------------ races

  // A race round a racing island's track (shared/race.js), as the island
  // tells of it, each time it changes.
  setRace(raw) {
    const was = this.race?.phase;
    this.race = cleanRace(raw);
    this.raceAt = performance.now();
    // Which dragons have a robot up (skyrace.js).
    this.robots = new Set(this.skyCourse ? (this.race?.racers ?? []).filter((q) => q.pid === undefined).map((q) => Number(q.key.slice(1))) : []);
    // Off from the first gate, whatever your clock was doing before.
    if (this.skyCourse && this.race?.phase === 'race' && was === 'grid') this.lap = null;
    this.emit('race');
  }

  // The ms left of this phase of the race (lining up, racing, results).
  raceLeft() {
    const r = this.race;
    return r ? Math.max(0, r.left - (performance.now() - this.raceAt)) : 0;
  }

  // You, in the race going (on the grid, or racing and not over the line yet).
  get racing() {
    const r = this.race;
    if (!r || r.phase === 'done') return false;
    return r.racers.some((q) => q.pid === this.pid && !q.done) || (r.phase === 'grid' && this.onRacer);
  }

  // Up on what races here: a go-kart, or on a Dragon Race Island a dragon.
  get onRacer() {
    const type = this.riding?.type;
    return Boolean(type) && (this.skyCourse ? this.skyCourse.mounts(type) : type === 'kart');
  }

  // The countdown before GO, when nobody on the grid moves.
  raceFrozen() {
    return this.race?.phase === 'grid' && this.onRacer && this.raceLeft() <= COUNT_MS;
  }

  // Whether 🏁 Race! can be called: driving a go-kart on a racing island (or
  // up on a dragon, on theirs) with no race going.
  canCallRace() {
    return Boolean(this.raceTrack ?? this.skyCourse) && this.onRacer && !(this.race && this.race.phase !== 'done');
  }

  raceStart() {
    this.send({ t: 'race', op: 'start' });
    this.sound.play('ui');
  }

  raceStop() {
    this.send({ t: 'race', op: 'stop' });
  }

  // A racer's name: You, a friend's, or the computer's driver.
  racerName(q) {
    if (!q) return 'Someone';
    if (q.pid === undefined) return q.name;
    return q.pid === this.pid ? 'You' : (this.players.get(q.pid)?.name ?? 'A friend');
  }

  // What just happened in the race: called, GO, a lap, someone over the
  // line, the results. Whoever raced earns coins for a place on the podium.
  raceFx(msg) {
    const toast = (icon, text) => this.emit('toast', { icon, text });
    const racer = (key) => this.race?.racers.find((q) => q.key === key) ?? (key === `p${this.pid}` ? { pid: this.pid } : null);
    const mine = (key) => key === `p${this.pid}`;
    switch (msg.f) {
      case 'start': {
        this.sound.play('fanfare');
        const who = msg.by === this.pid ? 'You called a race!' : `${this.players.get(msg.by)?.name ?? 'A friend'} called a race!`;
        toast('🏁', this.skyCourse ? `${who} Climb on a dragon by the landing deck — three laps, through every gate!` : `${who} Get in a go-kart and line up behind the finish line — three laps!`);
        break;
      }
      case 'go':
        this.sound.play('fanfare');
        this.emit('race-go');
        break;
      case 'lap':
        if (!mine(msg.key)) break;
        this.sound.play('ding');
        toast('🏁', msg.lap === this.race?.laps ? 'Final lap! Go go go!' : `Lap ${msg.lap} of ${this.race?.laps ?? 3}!`);
        break;
      case 'finish': {
        const name = this.racerName(racer(msg.key));
        if (mine(msg.key)) {
          this.sound.play(msg.place === 1 ? 'victory' : 'fanfare');
          toast(msg.place === 1 ? '🏆' : '🏁', `You finished ${ordinal(msg.place)}! ${lapTime(msg.ms)}`);
        } else {
          this.sound.play('ding');
          toast('🏁', `${name} finished ${ordinal(msg.place)}!`);
        }
        break;
      }
      case 'end': {
        if (msg.why === 'stopped') toast('🏳️', 'The race was stopped. Call another any time!');
        else if (msg.why === 'empty' && !msg.results.length) toast('🏁', this.skyCourse ? 'Nobody was up on a dragon, so there was no race.' : 'Nobody lined up in a go-kart, so there was no race.');
        const me = msg.results.find((q) => q.pid === this.pid);
        if (me && !msg.why?.match(/stopped/)) {
          const coins = { 1: 5, 2: 3, 3: 1 }[me.place] ?? 0;
          this.profile.count('races');
          if (me.place === 1 && msg.results.length > 1) this.profile.count('racewins');
          if (coins) this.profile.earn(coins);
          const podium = msg.results.slice(0, 3).map((q) => `${['🥇', '🥈', '🥉'][q.place - 1]} ${q.pid === undefined ? q.name : q.pid === this.pid ? 'You' : (this.players.get(q.pid)?.name ?? 'A friend')}`).join('  ');
          toast(me.place === 1 ? '🏆' : '🏁', `${podium}${coins ? `  🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'}!` : ''}`);
        }
        break;
      }
    }
    this.emit('race');
  }

  // The lawn mower's blade cutting the grass it rolls over short (riding.js),
  // the flowers and plants in its path popping off (and, any that count as
  // treasure, going in your basket).
  mow(swath) {
    // Only the owner builds on this island right now (or it is the shared
    // isle, nobody's to build on): the blade is stopped.
    if (!this.mayBuild) {
      if (!this.riding.toldNoMow) this.emit('notice', { text: this.staysAsMade ? `${this.world.name} stays just as it is, so the mower cannot mow.` : 'The island owner is the only builder right now, so the mower cannot mow.', level: 'info' });
      this.riding.toldNoMow = true;
      return;
    }
    const plan = mowEdit(this.world, swath.cells, swath.cut);
    if (!plan.cells.length) return;
    if (!this.edit('pick', plan.cells, { undoable: !plan.collected.length })) return;
    this.previewKey = '';
    this.editEffects('pick', plan.cells, true);
    // A puff of grass clippings over what it cut, petals where a flower popped.
    const fx = this.renderer.effects;
    for (let i = 0; i < plan.cells.length; i += 8) fx.sparkles(plan.cells[i] + 0.5, plan.cells[i + 1] + 0.8, plan.cells[i + 2] + 0.5, 2, GRASS_CLIPPINGS);
    this.sound.play('plant');
    this.profile.count('picked', plan.cells.length / 4);
    if (plan.collected.length) this.collect(plan.collected, plan.cells);
  }

  // The paint van's roller painting the ground it rolls over (riding.js), in
  // the colour picked with the Paint tool. Undo takes the whole trail away, a
  // swath at a time as it was painted.
  paintTrail(cells) {
    // Only the owner builds on this island right now (or it is the shared
    // isle, nobody's to build on): the roller rolls on dry.
    if (!this.mayBuild) {
      if (!this.riding.toldNoPaint) this.emit('notice', { text: this.staysAsMade ? `${this.world.name} stays just as it is, so the paint van cannot paint.` : 'The island owner is the only builder right now, so the paint van cannot paint.', level: 'info' });
      this.riding.toldNoPaint = true;
      return;
    }
    const id = this.paintVanColor();
    if (!id) return;
    const plan = paintVanEdit(this.world, cells, id);
    if (!plan.cells.length) return;
    // What each swath paints over, noted before it is painted, as undo keeps
    // it: [x, y, z, before, after, ...]. A block painted twice keeps its first
    // colour for undo, the one that was there when the trail began.
    const w = this.world;
    const undo = [];
    for (let i = 0; i < plan.cells.length; i += 4) undo.push(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2], w.get(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2]), plan.cells[i + 3]);
    if (!this.edit('paint', plan.cells, { undoable: false })) return;
    // One undo for the whole trail: each swath joins the last one's, so long as
    // the same drive is going on (a moment since the last one). Undo takes the
    // whole road or field away at once. Redoing over a cell it painted already
    // (a U-turn) leaves it as it was: it was painted to stay that colour.
    const now = performance.now();
    const last = this.undoStack[this.undoStack.length - 1];
    if (last?.kind === 'paint' && last.drive === this.riding?.id && now - last.at < 2000) last.at = now;
    else {
      this.undoStack.push({ kind: 'paint', drive: this.riding?.id, at: now, cells: [] });
      if (this.undoStack.length > UNDO_KEEP) this.undoStack.shift();
      this.emit('undo', this.undoStack.length);
    }
    const trail = this.undoStack[this.undoStack.length - 1];
    trail.done ??= new Set();
    for (let i = 0; i < undo.length; i += 5) {
      const k = `${undo[i]},${undo[i + 1]},${undo[i + 2]}`;
      if (trail.done.has(k)) continue;
      trail.done.add(k);
      trail.cells.push(undo[i], undo[i + 1], undo[i + 2], undo[i + 3], undo[i + 4]);
    }
    this.previewKey = '';
    const fx = this.renderer.effects;
    for (let i = 0; i < plan.cells.length; i += 8) fx.sparkles(plan.cells[i] + 0.5, plan.cells[i + 1] + 0.7, plan.cells[i + 2] + 0.5, 2, [B.BLOCKS[id].color, '#ffffff']);
    this.sound.play('paint');
    this.profile.count('painted', plan.cells.length / 4);
  }

  // Where an animal with someone on it is drawn: under you, as you move it;
  // under a friend, from where they are drawn. Null when it is on its own.
  mountPose(c) {
    if (this.riding?.id === c.id) {
      const r = this.riding.body;
      const now = performance.now();
      const state = c.spoutUntil > now ? 'spout' : now < (c.fireUntil ?? 0) && c.type === 'dragon' ? 'fire' : rideState(this.riding);
      return { x: r.x, y: r.y, z: r.z, yaw: this.riding.yaw, state };
    }
    // A hula hoop being spun goes round its spinner's waist (from when it
    // went up, hoopBegan), wobbling lower as its time runs out.
    if (c.type === 'hoop' && c.hooper) {
      const mine = c.hooper === this.pid;
      const avatar = this.players.get(c.hooper)?.avatar;
      const at = mine ? this.me.body : avatar?.root.position;
      if (!at) return null;
      const spin = CRITTER_INFO.hoop.hoop;
      const secs = (performance.now() - c.spinAt) / 1000;
      // The island's word that it dropped never came (it did, there): down.
      if (secs > spin.spin + spin.wobble + 3) {
        this.hoopEnded(c, c.hooper);
        return null;
      }
      const sink = Math.max(0, secs - spin.spin) / spin.wobble;
      const tall = avatar?.root.scale.y ?? 1;
      c.model.hoopTurn = hoopTurn(secs, spin);
      c.model.hoopTilt = 0.08 + sink * 0.3;
      c.model.hoopOrbit = HOOP_ORBIT * tall;
      return { x: at.x, y: at.y + HOOP_WAIST * tall * (1 - sink * 0.6), z: at.z, yaw: 0, state: 'hoop' };
    }
    const recent = c.lastRider && performance.now() - c.leftAt < 600 ? c.lastRider : 0;
    const p = this.players.get(c.rider || recent);
    if (!p || p.me || !p.avatar || !p.seated) return null;
    const a = p.avatar.root;
    const at = mountUnder(c.type, { x: a.position.x, y: a.position.y, z: a.position.z, yaw: a.rotation.y });
    // A dragon breathing fire rears as it does it (dragonFrame lights the flames).
    const state = performance.now() < (c.fireUntil ?? 0) && c.type === 'dragon' ? 'fire' : this.ridden(c, at);
    return { ...at, state };
  }

  // How an animal a friend is riding moves, from how it is drawn going.
  ridden(c, at) {
    const r = CRITTER_INFO[c.type].ride;
    if (c.spoutUntil > performance.now()) return 'spout';
    if (r.sea) return at.y > (this.surfaceAt(at.x, at.z) ?? Infinity) ? 'jump' : 'swim';
    if (this.world.get(Math.floor(at.x), Math.floor(at.y + 0.5), Math.floor(at.z)) === B.WATER) return 'swim';
    const ground = this.renderer.groundUnder(at.x, at.y, at.z);
    if (ground !== null && at.y - ground > 0.35) return 'jump';
    const hs = c.model.hs;
    return hs > r.walk * 1.1 ? 'run' : hs > 0.4 ? 'walk' : 'idle';
  }

  // Where the land is drawn smooth over its blocks (the Wild Isle, Toon
  // Isle: render/real-ground.js), its steps are walked as the slopes they
  // look like, not hopped up and dropped off (physics.js ramps).
  get ramps() {
    return Boolean(this.renderer?.skin);
  }

  // ------------------------------------------------ edits

  // Whether you may change this island: yours, or its owner lets friends
  // build. The shared isle is nobody's to build on: it stays as it was made,
  // and so does an island owned by one login (the CTB island), even for its owner.
  get mayBuild() {
    return !this.staysAsMade && (this.settings.build !== 'host' || this.pid === this.host);
  }

  get staysAsMade() {
    return this.shared || this.settings.owned === true;
  }

  // Makes a change here at once and asks the island to make it for everyone.
  // `found`: the treasures it takes away go in your basket (the plan's
  // `collected`), so Undo leaves them found.
  edit(kind, cells, { expect = null, undoable = true, anyone = false, refund = 0, found = false } = {}) {
    if (!cells.length || this.watching) return false;
    // Only the owner builds here right now (or it is the shared isle,
    // nobody's to build on): nothing changes, so nothing is picked up,
    // collected or spent either (the island would only say no). A bopped
    // door is anyone's to swing, so it slips past this; and so does a
    // treasure picked up where only the owner builds (tools.js findsTreasure),
    // as the island lets it.
    if (!this.mayBuild && !anyone && !(!this.staysAsMade && findsTreasure(this.world, kind, cells))) {
      this.emit('notice', { text: this.staysAsMade ? `${this.world.name} stays just as it is — no building here!` : 'The island owner is the only builder right now.', level: 'warn' });
      this.sound.play('no');
      return false;
    }
    const w = this.world;
    // On a Grow Island everything put down costs coins (each thing its own
    // price), goes down one at a time, and only on land bought (shared/grow.js).
    let paid = 0;
    if (isGrow(w) && (PAID_KINDS.includes(kind) || MANY_AT_ONCE.includes(kind))) {
      const many = MANY_AT_ONCE.includes(kind);
      let sea = false;
      for (let i = 0; i < cells.length && !sea; i += 4) sea = cells[i + 3] !== B.AIR && !isLand(w, cells[i], cells[i + 2]);
      if (many || sea) {
        this.emit('notice', { text: many ? `On ${w.name} everything goes down one block at a time!` : 'That is open sea! Buy the land there first: 🌱 Buy land.', level: 'info' });
        this.sound.play('no');
        return false;
      }
      paid = editPrice(w, kind, cells);
      if (paid > this.profile.data.coins) {
        this.emit('notice', { text: `That costs 🪙 ${paid} here, and you have 🪙 ${this.profile.data.coins}.`, level: 'info' });
        this.sound.play('no');
        return false;
      }
    }
    // The special pieces it puts down (shared/special.js) come out of your
    // pocket. (Undo puts back what it can of them, and the rest of it all.)
    let pieces = putDown(w, cells);
    if (pieces.length) {
      const need = {};
      const short = new Set();
      for (const [key, i] of pieces) {
        if (this.profile.pieces(key) > (need[key] ?? 0)) need[key] = (need[key] ?? 0) + 1;
        else short.add(i);
      }
      if (short.size) {
        this.noneLeft(pieceOf(cells[[...short][0] + 3]));
        cells = kind === 'undo' ? cells.filter((_, i) => !short.has(i - (i % 4))) : [];
        if (expect) expect = expect.filter((_, i) => !short.has(i * 4));
        if (!cells.length) return false;
        pieces = putDown(w, cells);
      }
      this.profile.usePieces(need, this.fleeting);
    }
    const seq = ++this.seq;
    if (pieces.length) this.piecesOut.set(seq, new Map(pieces.map(([key, i]) => [keyOf(cells[i], cells[i + 1], cells[i + 2]), key])));
    const undo = [];
    const microBack = [];
    for (let i = 0; i < cells.length; i += 4) {
      const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
      // A dish picked up (or undone) with food on it: the food comes back
      // to your basket, not lost with the plate.
      if (isDish(w.get(x, y, z)) && !isDish(id)) for (const key of this.dishFood(x, y, z)) this.profile.addToBasket(key, 1);
      // A treasure found is for keeps: Undo brings back the rest (the block
      // a shell sat on, the tree its fruit hung from) and leaves where it was
      // empty, never the treasure to be found again (each changed one is in
      // the plan's `collected`).
      const was = found && B.block(w.get(x, y, z)).collect ? emptied(w, x, y, z) : w.get(x, y, z);
      if (was !== id) undo.push(x, y, z, was, id);
      // A block of micro bricks taken away: Undo puts them back.
      const grid = was === B.MICRO && w.micro.get(w.index(x, y, z));
      if (grid) microBack.push([x, y, z, encodeMicro(grid)]);
      this.pending.set(w.index(x, y, z), seq);
    }
    // A bridge gate you put down (on its own, or at the end of a stamped
    // bridge) is asked where it leads, once the island has it (ui.js).
    let gate = null;
    if (kind !== 'undo') for (let i = 0; i < cells.length && !gate; i += 4) if (isBridge(cells[i + 3]) && !isBridge(w.get(cells[i], cells[i + 1], cells[i + 2]))) gate = { x: cells[i], y: cells[i + 1], z: cells[i + 2] };
    applyCells(w, cells);
    this.changed(cells);
    if (this.me && !this.seat && !this.aboard) unstick(w, this.riding?.body ?? this.me.body);
    const msg = { t: 'edit', seq, kind, cells };
    if (gate) this.newGate = { ...gate, seq };
    if (expect) msg.expect = expect;
    // Coins Undo gives back on a Grow Island, off what it has had spent on it.
    if (refund) msg.refund = refund;
    this.send(msg);
    this.profile.pay(paid, { force: true });
    // (Undo is a build: one who may not build has nothing to undo. Nor is
    // there anything when all of it was treasure found.)
    if (undoable && this.mayBuild && undo.length) {
      this.undoStack.push({ kind, cells: undo, ...(paid ? { paid } : {}), ...(microBack.length ? { micro: microBack } : {}) });
      if (this.undoStack.length > UNDO_KEEP) this.undoStack.shift();
      this.emit('undo', this.undoStack.length);
    }
    return true;
  }

  // You have none of a special piece to put down: said, and where there are more.
  noneLeft(key) {
    const { name, price } = pieceInfo(key);
    const has = this.profile.data.stats[gotKey(key)] > 0;
    this.emit('notice', { text: `You have no ${name}${has ? ' left' : ''}. ${price ? 'The 🛒 shop sells them, and the 🧸 toy box too!' : 'Only Santa Claus brings them, in December!'}`, level: 'info' });
    this.sound.play('no');
  }

  // Special pieces that did not stay where you put them, back in your pocket:
  // the island would not have them there (gone(cell, key) says which).
  piecesBack(put, gone) {
    const back = {};
    for (const [cell, key] of put) if (gone(cell, key)) back[key] = (back[key] ?? 0) + 1;
    if (Object.keys(back).length) this.profile.givePieces(back, this.fleeting);
  }

  remoteEdit(msg) {
    const w = this.world;
    if (!w) return;
    const mine = msg.by === this.pid;
    const apply = [];
    for (let i = 0; i < msg.cells.length; i += 4) {
      const [x, y, z, id] = [msg.cells[i], msg.cells[i + 1], msg.cells[i + 2], msg.cells[i + 3]];
      if (!w.inBounds(x, y, z)) continue;
      const k = w.index(x, y, z);
      const pending = this.pending.get(k);
      if (mine) {
        // Our own change coming back: settled, unless we changed it again since.
        if (pending === msg.seq) this.pending.delete(k);
        else if (pending !== undefined) continue;
      } else if (pending !== undefined) {
        // Our own newer change will arrive after this one anyway.
        continue;
      }
      if (w.get(x, y, z) !== id) apply.push(x, y, z, id);
    }
    if (apply.length) {
      applyCells(w, apply);
      this.changed(apply);
    }
    if (!mine) this.editEffects(msg.kind, msg.cells, false);
    if (this.me && !this.seat && !this.aboard) unstick(w, this.riding?.body ?? this.me.body);
    // The bridge gate you put down is there (the island put it down too):
    // where does it lead?
    const gate = this.newGate;
    if (mine && gate?.seq === msg.seq) {
      this.newGate = null;
      let there = false;
      for (let i = 0; i < msg.cells.length && !there; i += 4) there = msg.cells[i] === gate.x && msg.cells[i + 1] === gate.y && msg.cells[i + 2] === gate.z && isBridge(msg.cells[i + 3]);
      if (there && isBridge(w.get(gate.x, gate.y, gate.z)) && !this.bridgeAt(gate.x, gate.y, gate.z)) this.emit('gate-placed', { x: gate.x, y: gate.y, z: gate.z });
    }
  }

  ack(msg) {
    const w = this.world;
    if (!w) return;
    const put = this.piecesOut.get(msg.seq);
    if (put) {
      this.piecesOut.delete(msg.seq);
      const is = new Map();
      for (let i = 0; i < (msg.fix?.length ?? 0); i += 4) is.set(keyOf(msg.fix[i], msg.fix[i + 1], msg.fix[i + 2]), msg.fix[i + 3]);
      this.piecesBack(put, (cell, key) => is.has(cell) && pieceOf(is.get(cell)) !== key);
    }
    const fix = [];
    for (let i = 0; i < (msg.fix?.length ?? 0); i += 4) {
      const [x, y, z, id] = [msg.fix[i], msg.fix[i + 1], msg.fix[i + 2], msg.fix[i + 3]];
      if (!w.inBounds(x, y, z)) continue;
      const k = w.index(x, y, z);
      const pending = this.pending.get(k);
      if (pending !== undefined && pending !== msg.seq) continue;
      this.pending.delete(k);
      if (w.get(x, y, z) !== id) fix.push(x, y, z, id);
    }
    // Anything else of this edit that was not echoed back has settled too.
    for (const [k, seq] of this.pending) if (seq === msg.seq) this.pending.delete(k);
    // (A bridge gate the island would not have is asked nothing.)
    if (this.newGate?.seq === msg.seq) this.newGate = null;
    if (fix.length) {
      applyCells(w, fix);
      this.changed(fix);
    }
  }

  // Blocks of this copy of the world just changed: redraw them, and the map.
  changed(cells) {
    this.renderer.terrain.cellsChanged(cells);
    this.renderer.fires.changed();
    this.drawingsChanged(cells);
    this.kitsChanged(cells);
    this.emit('cells', cells);
  }

  // ------------------------------------------------ micro bricks

  // What a tap with the 🔬 Micro tool at a hit (microRaycast's) does, in
  // mode: the plate of micro bricks it would cover (shown under the pointer)
  // and those of them it changes.
  microPlan(hit, mode) {
    if (!hit.micro) return null;
    const size = MICRO_SIZES[this.size - 1] ?? 1;
    const plate = microBrush(hit.micro, mode, size, this.microColor);
    return { kind: 'micro', plate, v: microEdit(this.world, plate, mode), mode, cells: [], collected: [] };
  }

  microCommit(plan) {
    if (!plan?.v.length) {
      this.sound.play('no');
      return;
    }
    if (!this.microSend(plan.v, true)) return;
    this.previewKey = '';
    this.sound.play(plan.mode === 'paint' ? 'paint' : plan.mode === 'remove' ? 'pop' : 'place', { kind: 'brick' });
    this.profile.count(plan.mode === 'paint' ? 'painted' : plan.mode === 'remove' ? 'picked' : 'placed');
  }

  // Micro bricks ([gx, gy, gz, colour, ...]) changed here at once, and the
  // island asked to change them for everyone; Undo can put them back.
  microSend(v, undoable) {
    if (!v?.length || this.watching) return false;
    const w = this.world;
    if (!this.mayBuild || isGrow(w)) {
      this.emit('notice', { text: this.staysAsMade ? `${w.name} stays just as it is — no building here!` : isGrow(w) ? `On ${w.name} everything goes down one block at a time!` : 'The island owner is the only builder right now.', level: 'warn' });
      this.sound.play('no');
      return false;
    }
    const before = currentMicro(w, v);
    const body = this.riding?.body ?? this.me.body;
    const clear = (x, y, z) => !cellHitsBody(x, y, z, { ...body, radius: BODY.radius, height: BODY.height });
    const { done, cells } = applyMicro(w, v, clear);
    if (!done.length) {
      this.emit('notice', { text: 'No room for micro bricks there!', level: 'info' });
      this.sound.play('no');
      return false;
    }
    this.changed(cells);
    this.send({ t: 'micro', v: done });
    if (undoable) {
      const was = new Map();
      for (let i = 0; i < before.length; i += 4) was.set(`${before[i]},${before[i + 1]},${before[i + 2]}`, before[i + 3]);
      const back = [];
      for (let i = 0; i < done.length; i += 4) back.push(done[i], done[i + 1], done[i + 2], was.get(`${done[i]},${done[i + 1]},${done[i + 2]}`) ?? 0);
      this.undoStack.push({ kind: 'micro', v: back, cells: [] });
      if (this.undoStack.length > UNDO_KEEP) this.undoStack.shift();
      this.emit('undo', this.undoStack.length);
    }
    return true;
  }

  // Whole blocks of micro bricks put back ([x, y, z, text] rows) where they
  // were taken away: here, and asked of the island.
  microPut(rows) {
    const w = this.world;
    const put = [];
    const cells = [];
    for (const [x, y, z, text] of rows) {
      const grid = decodeMicro(text);
      if (!grid || w.get(x, y, z) !== B.AIR) continue;
      w.micro.set(w.index(x, y, z), grid);
      w.set(x, y, z, B.MICRO);
      put.push([x, y, z, text]);
      cells.push(x, y, z, B.MICRO);
    }
    if (!put.length) return false;
    this.changed(cells);
    this.send({ t: 'micro', put });
    return true;
  }

  // Micro bricks changed by someone else, or put right by the island.
  microHeard(msg) {
    const w = this.world;
    if (!w) return;
    const cells = [];
    if (Array.isArray(msg.v)) cells.push(...applyMicro(w, msg.v).cells);
    for (const row of Array.isArray(msg.put) ? msg.put : []) {
      const [x, y, z, text] = row;
      const grid = decodeMicro(text);
      if (!grid || !w.inBounds(x, y, z) || ![B.AIR, B.MICRO].includes(w.get(x, y, z))) continue;
      w.set(x, y, z, B.AIR);
      w.micro.set(w.index(x, y, z), grid);
      w.set(x, y, z, B.MICRO);
      cells.push(x, y, z, B.MICRO);
    }
    if (cells.length) {
      this.changed(cells);
      if (this.me && !this.seat && !this.aboard) unstick(w, this.riding?.body ?? this.me.body);
    }
  }

  undo() {
    const last = this.undoStack.pop();
    this.emit('undo', this.undoStack.length);
    if (!last) {
      this.sound.play('no');
      return;
    }
    if (last.kind === 'micro') {
      if (this.microSend(last.v, false)) this.sound.play('pop');
      return;
    }
    if (last.kind === 'snow') {
      this.snowPlay?.undo();
      this.sound.play('pop');
      return;
    }
    if (last.critter) {
      if (this.critters.has(last.critter)) {
        this.send({ t: 'critter', op: 'bye', id: last.critter });
        this.sound.play('pop');
      }
      return;
    }
    const cells = [];
    const expect = [];
    const w = this.world;
    // The coins paid for what is taken back come back (a Grow Island's):
    // all of them, or for as much of it as is still there to take back.
    let back = 0;
    let placed = 0;
    for (let i = last.cells.length - 5; i >= 0; i -= 5) {
      const [x, y, z, before, after] = last.cells.slice(i, i + 5);
      // A door put down and bopped open since is still the one put down.
      const here = w.get(x, y, z);
      if (here !== after && !(B.DOOR[after] && B.turnedDoor(after) === here)) continue;
      // (A block of micro bricks comes back as its micro bricks, below.)
      if (before === B.MICRO) {
        if (here !== B.AIR) cells.push(x, y, z, B.AIR), expect.push(here);
        continue;
      }
      cells.push(x, y, z, before);
      expect.push(here);
      if (after !== B.AIR && after !== before) back++;
    }
    for (let i = 0; i < last.cells.length; i += 5) if (last.cells[i + 4] !== B.AIR && last.cells[i + 4] !== last.cells[i + 3]) placed++;
    const refund = last.paid && placed ? Math.floor((last.paid * Math.min(back, placed)) / placed) : 0;
    const microBack = last.micro ?? [];
    if (!cells.length && microBack.length && this.microPut(microBack)) {
      this.sound.play('pop');
      return;
    }
    if (this.edit('undo', cells, { expect, undoable: false, refund })) {
      if (microBack.length) this.microPut(microBack);
      this.profile.refund(refund);
      this.sound.play('pop');
      for (let i = 0; i < Math.min(cells.length, 40); i += 4) this.renderer.effects.sparkles(cells[i] + 0.5, cells[i + 1] + 0.5, cells[i + 2] + 0.5, 2);
    }
  }

  editEffects(kind, cells, mine) {
    const fx = this.renderer.effects;
    const n = cells.length / 4;
    const first = [cells[0], cells[1], cells[2]];
    // The island's farming: crops moving on a stage, farmland soaking up
    // the rain or drying out, all over the island.
    if (kind === 'crop') {
      this.cropEffects(cells);
      return;
    }
    // A chair rolling across the floor is furniture sliding, not a build: no
    // burst of studs or thump of wood, it just glides.
    if (kind === 'scoot') return;
    if (!mine && !this.near(first[0], first[1], first[2], 28)) return;
    const tint = this.renderer.atlas.studTint;
    const colorOf = (id) => `rgb(${tint[id * 3]},${tint[id * 3 + 1]},${tint[id * 3 + 2]})`;
    const every = Math.max(1, Math.floor(n / 24));
    for (let i = 0; i < n; i += every) {
      const [x, y, z, id] = [cells[i * 4], cells[i * 4 + 1], cells[i * 4 + 2], cells[i * 4 + 3]];
      if (kind === 'grow' || kind === 'nature') fx.sparkles(x + 0.5, y + 0.5, z + 0.5, 3);
      else if (kind === 'water') fx.sparkles(x + 0.5, y + 1.3, z + 0.5, 4, WATER_DROPS);
      else if (id === B.AIR || id === B.WATER) fx.pop(x, y, z, '#ffffff', n > 4 ? 3 : 10);
      else fx.place(x, y, z, colorOf(id));
    }
    if (kind === 'grow' && this.near(first[0], first[1], first[2], 24)) this.sound.play('grow');
    if (!mine && this.near(first[0], first[1], first[2], 14)) {
      const id = cells[3];
      if (kind === 'pick') this.sound.play('pop');
      else if (kind === 'build' || kind === 'stamp') this.sound.play('place', { kind: B.block(id).sound });
      else if (kind === 'water') this.sound.play('water');
      // A friend's bop on a door: the same creak of wood as your own.
      else if (kind === 'door') this.sound.play('place', { kind: B.block(id).sound });
    }
  }

  // Crops the island moved on a stage (and farmland it watered or dried,
  // which shows by itself): a twinkle of its colour over each one that is
  // ripe now, and near you a little tune — not more than every few seconds,
  // however many ripen.
  cropEffects(cells) {
    let near = false;
    for (let i = 0; i < cells.length; i += 4) {
      const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
      if (!B.isRipe(id) || !this.near(x, y, z, 28)) continue;
      this.renderer.effects.sparkles(x + 0.5, y + 0.7, z + 0.5, 5, [B.cropOf(id).color, '#ffffff', '#fff3a0']);
      near ||= this.near(x, y, z, 16);
    }
    const now = performance.now();
    if (near && now >= (this.ripeTuneAt ?? 0)) {
      this.ripeTuneAt = now + RIPE_TUNE_MS;
      this.sound.play('grow');
    }
  }

  near(x, y, z, d) {
    if (!this.me) return false;
    const b = this.me.body;
    return Math.hypot(b.x - x, b.y - y, b.z - z) < d;
  }

  // ------------------------------------------------ talking

  say(entry) {
    this.send(entry);
    this.profile.count('said');
  }

  // Something said: typed (text), a phrase (p) or a sticker (e). A long one
  // stays up a little longer, to be read.
  said(msg) {
    const typed = typeof msg.text === 'string' ? msg.text : '';
    const text = typed || (Number.isInteger(msg.p) ? PHRASES[msg.p] : STICKER_EMOJI[msg.e]);
    if (!text) return;
    this.chat.push(msg);
    if (this.chat.length > 30) this.chat.shift();
    const p = this.players.get(msg.pid);
    if (p) {
      const sticker = !typed && !Number.isInteger(msg.p);
      p.bubble = { text, left: BUBBLE_SECS + Math.min(6, [...typed].length / 20), sticker };
      if (sticker) this.sound.play('ui');
      else this.sound.babble(text, msg.pid);
    }
    // Their parrot hears it, to repeat in a moment (see updatePets). A sticker
    // is a picture, not something to say.
    const pet = this.pets.get(msg.pid);
    if (pet) hearsay(pet.sim, this.petOwner(msg.pid) ?? { x: pet.sim.x, z: pet.sim.z }, typed || Number.isInteger(msg.p) ? text : '');
    this.emit('chat', { ...msg, text });
  }

  emote(key, counts = true) {
    this.send({ t: 'emote', e: key });
    if (key === 'dance' && counts) this.profile.count('danced');
  }

  emoted(pid, key) {
    // Your own dance-along round coming back: no trick counted for it.
    const repeat = pid === this.pid && key === 'dance' && this.danceRepeats > 0;
    if (repeat) this.danceRepeats--;
    const p = this.players.get(pid);
    if (!p?.avatar) return;
    p.avatar.playEmote(key);
    p.emoteFx = { key, until: performance.now() + 2200, next: 0 };
    const pos = p.avatar.root.position;
    if (this.near(pos.x, pos.y, pos.z, 24)) this.sound.play('emote', { emote: key });
    // Their pet joins in, with a trick of its own.
    const pet = this.pets.get(pid);
    if (pet && EMOTE_TRICKS[key] && pet.sim.mode !== 'ride') {
      startTrick(pet.sim, EMOTE_TRICKS[key]);
      if (key === 'hearts') this.renderer.effects.hearts(pet.sim.x, pet.sim.y + pet.model.height, pet.sim.z, 2);
      if (pid === this.pid && !repeat) this.profile.count('tricks');
    }
  }

  // ------------------------------------------------ time and weather

  setEnv(env) {
    const was = this.env.weather;
    this.env.time = env.time;
    this.env.weather = env.weather;
    this.env.mode = env.mode;
    const tw = env.twister;
    this.env.twister = tw && Number.isFinite(tw.seed) && Number.isFinite(tw.age) ? { seed: tw.seed, age: tw.age } : null;
    if (env.weather === 'tornado' && was !== 'tornado' && this.world) {
      this.emit('toast', { icon: '🌪️', text: 'A tornado! Get indoors to stay safe — or go near it for a wild spin!' });
    }
    this.emit('env');
  }

  // Where the tornado touches down just now, or null with none about.
  tornadoFoot() {
    const tw = this.env.twister;
    if (this.env.weather !== 'tornado' || !tw || !this.world) return null;
    const w = this.world;
    const { x, z } = tornadoAt(tw.seed, tw.age, w.W, w.D);
    const ground = Math.max(w.sea, w.top(Math.floor(x), Math.floor(z)) + 1);
    // Up and down over hills and houses smoothly, not in steps.
    this.tornadoY = this.tornadoY === undefined || Math.abs(this.tornadoY - ground) > 20 ? ground : this.tornadoY + (ground - this.tornadoY) * 0.05;
    return { x, y: this.tornadoY, z };
  }

  // Out in the open close to the tornado, on foot or flying: swept up. A
  // roof (or anything else) over your head keeps you safe.
  caughtByTornado(foot) {
    if (!foot || this.dizzy || this.counting || this.lift || performance.now() < (this.whirlAfter ?? 0)) return false;
    const b = this.me.body;
    if (Math.hypot(b.x - foot.x, b.z - foot.z) > TORNADO_REACH || b.y < foot.y - 2 || b.y > foot.y + TORNADO_HEIGHT * 0.6) return false;
    return this.world.top(Math.floor(b.x), Math.floor(b.z)) < b.y + 0.5;
  }

  // Round and round and up the funnel, then flung out the side to land
  // somewhere else (a bit dizzy, but never hurt).
  whirlAround(dt, foot) {
    const me = this.me;
    const b = me.body;
    if (!this.whirl) {
      this.whirl = { t: 0, ang: Math.atan2(b.z - foot.z, b.x - foot.x), y: b.y };
      if (b.flying) {
        b.flying = false;
        this.emit('fly', false);
      }
      this.sound.play('whirl');
      this.profile.count('tornadoes');
      if (!this.toldWhirl) {
        this.toldWhirl = true;
        this.emit('toast', { icon: '🌪️', text: 'Whoooa! Round and round you go!' });
      }
    }
    const wh = this.whirl;
    wh.t += dt;
    wh.ang += (4 + wh.t * 1.5) * dt;
    // Rising to about halfway up, and the funnel widens as you go.
    const up = Math.min(TORNADO_HEIGHT * 0.5, wh.t * 4.5);
    const r = 1.6 + up * 0.18;
    b.x = foot.x + Math.cos(wh.ang) * r;
    b.z = foot.z + Math.sin(wh.ang) * r;
    b.y = Math.max(wh.y, foot.y) + up;
    b.vx = b.vy = b.vz = 0;
    b.onGround = false;
    me.yaw += 9 * dt;
    me.anim = ANIM.air;
    me.speed = 0;
    if (wh.t >= WHIRL_SECONDS) {
      // Flung out, away from the middle.
      b.vx = Math.cos(wh.ang) * 12;
      b.vz = Math.sin(wh.ang) * 12;
      b.vy = 5;
      this.whirl = null;
      this.whirlAfter = performance.now() + 5000;
      unstick(this.world, b);
      this.sound.play('jump');
    }
    const a = this.players.get(this.pid)?.avatar;
    if (a) {
      a.root.position.set(b.x, b.y, b.z);
      a.root.rotation.y = me.yaw;
      a.root.rotation.x = 0;
      a.update(dt, me.anim, 0);
      this.renderer.placeShadow(a.shadow, b.x, b.y, b.z);
    }
  }

  // A bolt of lightning (room.js stepStorm): the same one for everyone,
  // where the room says it struck, with thunder after it, later and softer
  // the further off it is. What it set alight comes as a 'fire'.
  lightning(msg) {
    const b = this.me?.body;
    if (!b || ![msg.x, msg.y, msg.z].every(Number.isFinite)) return;
    this.renderer.sky.strike(msg, { x: b.x, y: b.y, z: b.z, cloudY: this.renderer.focus.cloudY });
    const far = Math.hypot(msg.x + 0.5 - b.x, msg.z + 0.5 - b.z);
    this.sound.thunder(far);
    if (far < 60) this.renderer.effects.sparkles(msg.x + 0.5, msg.y + 1.1, msg.z + 0.5, 14, ['#ffffff', '#dfe6ff', '#fff3c4']);
    if (msg.fire && far < 70 && !this.toldLightningFire) {
      this.toldLightningFire = true;
      this.emit('toast', { icon: '🔥', text: 'Lightning set it on fire! Put the fire out with the watering can (toy box 🌾 Farm tab) — and don’t stand in it!' });
    }
  }

  fallingStar(msg) {
    this.renderer.sky.shootingStar(msg);
    this.sound.play('star');
    this.emit('toast', { icon: '🌠', text: 'A shooting star! Look for a star piece on the ground.' });
  }

  // A mining bomb's fuse fizzing (shared/room.js stepBombs, while it waits):
  // a few little sparks off the top of the bomb, so it reads as about to pop.
  fuse(msg) {
    this.renderer.effects.sparkles(msg.x, msg.y, msg.z, 5, ['#ffdf5a', '#ffffff', '#ff8fc4']);
  }

  // A firework's fuse lit (shared/room.js lightFirework, tapped or swung
  // at): a fizz and a few sparks at its fuse, the same as a bomb's, and a word
  // to look up, so the show is not missed.
  fireworkLit(msg) {
    this.renderer.effects.sparkles(msg.x, msg.y, msg.z, 5, ['#ffdf5a', '#ffffff', '#ff8fc4']);
    this.sound.play('fw-fizz');
    const now = performance.now();
    if (now < this.lookUpAt) return;
    this.lookUpAt = now + LOOK_UP_MS;
    this.emit('toast', { icon: '🎆', text: 'Look up! A firework is going up!' });
  }

  // A firework going up (shared/room.js stepFireworks, when its fuse burns
  // out): a bright point with a tail of sparks climbing from where it stood —
  // the host says where it burst, how high the point it left is (fy), how long
  // the flight is and the one colour it will burst in — and then, at the top,
  // a ball of stars in that colour drifting down and fading, and a soft bang
  // for everyone on the island, softer from far off.
  fireworkUp(msg) {
    const fx = this.renderer.effects;
    const t = Math.max(0.1, msg.flight / 1000);
    const vy = (msg.y - msg.fy) / t;
    fx.add('puff', msg.x, msg.fy, msg.z, { vy, size: 0.26, life: t, grow: 0.2, color: '#ffd23f' });
    fx.add('sparkle', msg.x, msg.fy, msg.z, { vy, size: 0.13, life: t, color: '#ffef9a' });
    fx.add('sparkle', msg.x, msg.fy, msg.z, { vy, vx: 0.25, size: 0.11, life: t * 0.7, color: '#ffffff', delay: t * 0.3 });
    this.sound.play('fw-whistle', { secs: t });
    // (three.js's Color reads the old comma-separated hsl, not the spacey new one.)
    const color = `hsl(${Math.max(0, Math.min(359, Math.floor(msg.color)))}, 100%, 65%)`;
    setTimeout(() => {
      fx.burst(msg.x, msg.y, msg.z, color);
      fx.add('puff', msg.x, msg.y, msg.z, { size: 0.5, life: 0.5, grow: 2.2, color: '#ffffff' });
      const d = this.me ? Math.hypot(this.me.body.x - msg.x, this.me.body.y - msg.y, this.me.body.z - msg.z) : 0;
      this.sound.play('fw-bang', { near: Math.max(0.4, 1 - d / 160) });
    }, t * 1000);
    if (msg.by === this.pid && this.me && !this.riding && !this.aboard) this.watchFirework(t * 1000);
  }

  // Through your own eyes, looking up at a firework you lit, for its
  // flight (ms) and burst; then back to the view you had. A few lit one
  // after another keep you looking up till the last has burst.
  watchFirework(flight) {
    const r = this.renderer;
    const v = r.view;
    this.lookingUp ??= { dist: v.goal?.dist ?? v.dist, pitch: v.goal?.pitch ?? v.pitch };
    r.setView('eyes');
    v.goal = { ...v.goal, pitch: FIREWORK_LOOK };
    clearTimeout(this.lookingUpTimer);
    this.lookingUpTimer = setTimeout(() => {
      if (this.lookingUp) r.view.goal = { ...this.lookingUp };
      this.lookingUp = null;
    }, flight + FIREWORK_WATCH_MS);
  }

  // The Bomb Rod's little bomb (shop.js bombrod), lobbed from the hand at
  // (x, y, z) to land at (tx, tz): a dark ball with its fuse fizzing, flying
  // in an arc over the way. It pops where it lands (the host's word comes back
  // as a blast fx, blast), so here is only the flight of it.
  lobBomb(x, y, z, tx, tz) {
    const t = ROD_LOB_MS / 1000 - ROD_LEAVES_HAND;
    const ty = Math.max(this.me.body.y, this.world.top(Math.floor(tx), Math.floor(tz)) + 1) + 0.3;
    const vx = (tx - x) / t;
    const vz = (tz - z) / t;
    // Enough of a push up to rise over the arc and come down there (gravity
    // pulls the particle down all the while, as much as half of it again).
    const vy = (ty - y) / t + 0.5 * ROD_ARC_G * t;
    this.renderer.effects.add('puff', x, y, z, { vx, vy, vz, size: 0.24, life: t, grow: 0.3, gravity: ROD_ARC_G, color: '#3b3644', delay: ROD_LEAVES_HAND });
    this.renderer.effects.add('sparkle', x, y, z, { vx, vy, vz, size: 0.12, life: t, gravity: ROD_ARC_G, color: '#ffd23f', delay: ROD_LEAVES_HAND });
  }

  // The volcano island's crater erupting (shared/volcano.js, room.js
  // stepVolcano): the rumble rising, the boom as it blows, the fountain of
  // lava out of the crater (the whale's blowhole spout scaled up, in lava
  // colours), the lava bombs arcing out on the thrown-object physics, and
  // the glowing splash each leaves where it lands, cooling and fading away.
  // Nothing is set in the world, so an island opened again shows no trace.
  volcanoNews(msg) {
    const fx = this.renderer.effects;
    const at = msg.at ?? msg.to ?? msg.from ?? [0, 0, 0];
    const b = this.me?.body;
    const d = b ? Math.hypot(at[0] - b.x, at[1] - b.y, at[2] - b.z) : 0;
    if (msg.kind === 'start') {
      this.eruption = { at: msg.at, rumbleAt: performance.now() + RUMBLE_MS, spoutAt: 0, shakeAt: 0 };
      this.sound.play('rumble', { near: Math.max(0.4, 1 - d / 260) });
      if (d < 90) this.renderer.shake(0.25 * (1 - d / 90));
      return;
    }
    if (msg.kind === 'blow') {
      this.sound.play('eruption', { near: Math.max(0.35, 1 - d / 200) });
      this.renderer.shake(0.5 * (1 - Math.min(1, d / 110)));
      fx.sparkles(at[0], at[1] + 1, at[2], 20, LAVA_COLORS);
      if (this.eruption) this.eruption.blowing = true;
      return;
    }
    if (msg.kind === 'bomb') {
      this.volcanoBomb(msg);
      return;
    }
    if (msg.kind === 'splash') {
      // The burst where it landed, and the glowing pool it leaves, cooling.
      fx.pop(Math.floor(at[0]), Math.floor(at[1]) - 1, Math.floor(at[2]), '#3b3644', 10);
      fx.sparkles(at[0], at[1] + 0.4, at[2], 10, LAVA_COLORS);
      this.sound.play('boom', { near: Math.max(0.3, 1 - d / 90) });
      const born = performance.now();
      if (msg.keep > 0) this.volcanoSplashes.set(msg.id, { at, born, until: born + msg.keep, next: 0 });
      return;
    }
    if (msg.kind === 'cool') {
      for (const [id, s] of [...this.volcanoSplashes]) if (Math.hypot(s.at[0] - at[0], s.at[2] - at[2]) < 0.9) this.volcanoSplashes.delete(id);
      // What is left goes off as a little steam.
      for (let i = 0; i < 3; i++) {
        fx.add('puff', at[0] + (Math.random() - 0.5) * 0.8, at[1] + 0.2, at[2] + (Math.random() - 0.5) * 0.8, {
          vx: (Math.random() - 0.5) * 0.2,
          vy: 0.5 + Math.random() * 0.3,
          vz: (Math.random() - 0.5) * 0.2,
          size: 0.35,
          life: 1.4,
          grow: 0.4,
          color: STEAM_COLORS[i % STEAM_COLORS.length],
        });
      }
      return;
    }
    if (msg.kind === 'end') this.eruption = null;
  }

  // A lava bomb on its way out of the crater, flying the arc the host laid
  // out for it (from, to, ms): a glowing ball with a tail of sparks.
  volcanoBomb({ from, to, ms }) {
    const t = ms / 1000;
    const vx = (to[0] - from[0]) / t;
    const vz = (to[2] - from[2]) / t;
    // Enough of a push up to rise over the arc and come down there, as the
    // Bomb Rod's little bomb does (lobBomb).
    const vy = (to[1] - from[1]) / t + 0.5 * VOLCANO_G * t;
    this.renderer.effects.add('puff', from[0], from[1], from[2], { vx, vy, vz, size: 1.1, life: t, grow: 0.3, gravity: VOLCANO_G, color: '#ff7a26' });
    this.renderer.effects.add('sparkle', from[0], from[1], from[2], { vx, vy, vz, size: 0.5, life: t, gravity: VOLCANO_G, color: '#ffd23f', delay: 0 });
  }

  // A mining bomb going off (shared/room.js stepBombs): the boom seen and
  // heard wherever you stand — softer from far off — and any jewels the
  // blast shook out of gem rocks into the basket of whoever laid it.
  blast(msg) {
    const fx = this.renderer.effects;
    const d = this.me ? Math.hypot(this.me.body.x - msg.x, this.me.body.y - msg.y, this.me.body.z - msg.z) : 0;
    if (msg.meteor) {
      this.meteorLands(msg, d);
    } else {
      fx.pop(Math.floor(msg.x), Math.floor(msg.y), Math.floor(msg.z), '#d9d3c7', 24);
      fx.sparkles(msg.x, msg.y + 0.5, msg.z, 30, ['#ffd84d', '#ff8fc4', '#ffffff']);
      this.sound.play('boom', { near: Math.max(0.35, 1 - d / 120) });
      if (d < 16) {
        this.renderer.shake(0.35 * (1 - d / 16));
        fx.impact(msg.x, msg.y + 0.5, msg.z, 0, 0, '#ffb13d', 1.5, false);
        this.emit('hit-lines', { x: msg.x, y: msg.y + 0.5, z: msg.z });
        this.emit('hit-word', { x: msg.x, y: msg.y, z: msg.z, top: 1.2, text: 'BOOM!', color: '#ffb13d', big: true });
        this.buzz(30);
      }
    }
    if (msg.by !== this.pid || !msg.gems?.length) return;
    const cells = [];
    for (let i = 0; i < msg.gems.length; i++) cells.push(Math.floor(msg.x), Math.floor(msg.y), Math.floor(msg.z), B.AIR);
    this.collect(msg.gems, cells);
  }

  // A Meteor Staff's meteor landing, d blocks from you: fire rolling out as far
  // as it reached, a ring rushing over the ground, the sky lit up and the
  // picture shaken, the closer the harder.
  meteorLands(msg, d) {
    const r = weaponOf('meteorstaff').blast;
    const y = this.groundNear(msg.x, msg.y, msg.z);
    this.renderer.effects.fireball(msg.x, y, msg.z, r);
    this.renderer.shockwave(msg.x, y, msg.z, r + 1.4);
    this.sound.play('kaboom', { near: Math.max(0.35, 1 - d / 120) });
    if (d >= 30) return;
    const k = 1 - d / 30;
    this.renderer.shake(0.9 * k);
    this.renderer.sky.flash = Math.max(this.renderer.sky.flash, 0.5 * k);
    this.emit('hit-lines', { x: msg.x, y: y + 1, z: msg.z });
    this.emit('hit-word', { x: msg.x, y, z: msg.z, top: 2, text: 'KABOOM!', color: '#ffb13d', big: true });
    this.buzz(70);
  }

  // ------------------------------------------------ tools

  selectedBlock() {
    if (this.basketPick) {
      const c = B.COLLECTABLES.find((x) => x.key === this.basketPick);
      return c ? c.sprout || c.item : 0;
    }
    return this.profile.data.hotbar[this.slot] ?? B.GRASS;
  }

  // The colour the paint van paints in: the one picked with the Paint tool
  // (a cube block in the hotbar slot), kept from before if what is in the
  // slot now is no colour to paint with.
  paintVanColor() {
    const id = this.profile.data.hotbar[this.slot] ?? 0;
    if (id && B.block(id).cube && id !== B.WATER) this.lastPaint = id;
    return this.lastPaint ?? 0;
  }

  // Everything the pointer could mean: a monster, an animal, a block, or
  // nothing. What is drawn see-through right in front of the camera, such as a
  // tree crown it slipped into, is looked through.
  aim(ndc) {
    if (!this.world || !this.me) return null;
    const r = this.renderer;
    const ray = r.ray(ndc.x, ndc.y);
    const tool = this.tool;
    const w = this.world;
    const stopAt = (id, x, y, z, start, dist) => {
      if (id === B.AIR || r.seeThrough(dist, ray.dir)) return false;
      const kind = B.KIND[id];
      if (kind === B.K_WATER) return (tool === 'build' || tool === 'stamp' || tool === 'friends') && start !== B.WATER && !this.basketPick;
      if (kind === B.K_ITEM) return true;
      if (kind === B.K_PLANT) return tool !== 'hills';
      return true;
    };
    const eye = { x: this.me.body.x, y: this.me.body.y + BODY.eye, z: this.me.body.z };
    const maxDist = REACH + r.camDist;
    // (The 🔬 Micro tool aims at the micro bricks inside a block of them.)
    const hit = (tool === 'micro' ? microRaycast : raycast)(w, ray.origin.x, ray.origin.y, ray.origin.z, ray.dir.x, ray.dir.y, ray.dir.z, maxDist, stopAt);
    // A monster, unless a solid block is in the way: flowers and grass never
    // hide one (it hops about in them), nor does the ground just under it.
    const monster = r.pickMonster(ray, maxDist);
    if (monster) {
      const entry = this.monsters.get(monster.id);
      // Not bopped with a tap (that is the 👊 button, see attack), but named,
      // and a tap at one builds nothing behind it.
      const size = bodyOf(entry?.kind);
      const wall = raycast(w, ray.origin.x, ray.origin.y, ray.origin.z, ray.dir.x, ray.dir.y, ray.dir.z, monster.dist - size.radius, (id, x, y, z, start, dist) => B.SOLID[id] === 1 && !r.seeThrough(dist, ray.dir));
      if (entry && !wall) return { kind: 'monster', id: monster.id };
    }
    // A friend sitting dizzy, to help up from beside them, unless a solid
    // block is in the way: the flowers of a camp just freed never hide one.
    const dizzy = [...this.players.values()].filter((p) => p.dizzy && !p.me).map((p) => p.id);
    const friend = dizzy.length ? r.pickAvatar(ray, maxDist, dizzy) : null;
    if (friend) {
      const wall = raycast(w, ray.origin.x, ray.origin.y, ray.origin.z, ray.dir.x, ray.dir.y, ray.dir.z, friend.dist - 0.4, (id, x, y, z, start, dist) => B.SOLID[id] === 1 && !r.seeThrough(dist, ray.dir));
      const a = this.players.get(friend.id)?.avatar?.root.position;
      if (a && !wall) return Math.hypot(a.x - this.me.body.x, a.y - this.me.body.y, a.z - this.me.body.z) <= HELP_REACH ? { kind: 'friend', pid: friend.id } : { kind: 'far' };
    }
    // Santa Claus, standing beside his sleigh, unless a solid block is in the way.
    const santa = this.santa.pick(ray, maxDist);
    if (santa !== null && !(hit && B.SOLID[hit.id] === 1 && hit.dist < santa)) return { kind: 'santa' };
    // Not the animal you are riding, which is in the middle of the picture,
    // nor your pet riding along with you or sitting on your head.
    const critter = r.pickCritter(ray, maxDist, this.riding?.id ?? this.aboard?.id);
    const mode = this.pets.get(this.pid)?.sim.mode;
    const pet = r.pickPet(ray, maxDist, mode === 'ride' || mode === 'perch' ? this.pid : null);
    // Flowers and grass are see-through: one in front of an animal, or the
    // one it stands in (a bee at a flower is inside its cell), does not hide
    // it; nor does the water hide what swims in it.
    const seeThrough = !hit ? 0 : B.KIND[hit.id] === B.K_PLANT ? 1.5 : B.KIND[hit.id] === B.K_WATER ? 8 : 0;
    // The nearer of the two, an animal or a pet.
    const friends = [critter && { aim: { kind: 'critter', id: critter.id }, dist: critter.dist, at: this.critters.get(critter.id)?.model.group.position }, pet && { aim: { kind: 'pet', pid: pet.id }, dist: pet.dist, at: this.pets.get(pet.id)?.model.group.position }];
    for (const f of friends.filter(Boolean).sort((a, b) => a.dist - b.dist)) {
      if (hit && f.dist >= hit.dist + seeThrough) continue;
      if (f.at && Math.hypot(f.at.x - eye.x, f.at.y - eye.y, f.at.z - eye.z) <= REACH) return f.aim;
    }
    // Something made of snow, in front of any block (shared/snow/).
    const made = this.snowPlay ? w.snow.field.raycast(ray.origin.x, ray.origin.y, ray.origin.z, ray.dir.x, ray.dir.y, ray.dir.z, Math.min(maxDist, hit?.dist ?? maxDist)) : null;
    if (made && !(hit && this.finds(hit) && hit.dist < made.dist + 0.5)) return { kind: 'snow', hit: made };
    if (!hit) return null;
    if (Math.hypot(hit.x + 0.5 - eye.x, hit.y + 0.5 - eye.y, hit.z + 0.5 - eye.z) > REACH) return { kind: 'far' };
    return { kind: 'block', hit };
  }

  // Whether a tap on a block does something of its own, whatever the tool: a
  // treasure to pick up, a jewel in its rock, a ripe crop, a firework.
  finds(hit) {
    return B.KIND[hit.id] === B.K_ITEM || Boolean(B.GEM_ROCK[hit.id]) || B.isRipe(hit.id) || hit.id === B.FIREWORK;
  }

  // The change the current tool would make at a hit, and how to show it.
  plan(hit) {
    const w = this.world;
    const facing = facingFromYaw(this.renderer.view.yaw);
    // On a Grow Island one block at a time (shared/grow.js): the smallest
    // size, and nothing that puts down many at once.
    const grow = isGrow(w);
    const size = grow ? 1 : this.size;
    if (grow && MANY_AT_ONCE.includes(this.tool)) return null;
    // Treasures, and gem rocks to dig a jewel out of, whatever the tool.
    if (B.KIND[hit.id] === B.K_ITEM || B.GEM_ROCK[hit.id]) return { kind: 'collect', ...pickEdit(w, hit, 1), mode: 'remove' };
    // A ripe crop to pick, whatever the tool.
    if (B.isRipe(hit.id)) return { kind: 'collect', ...harvestEdit(w, hit), mode: 'remove' };
    switch (this.tool) {
      case 'build': {
        const id = this.selectedBlock();
        // The watering can waters farmland; it is never put down itself.
        if (id === B.WATERING_CAN) return { kind: 'water', ...waterEdit(w, hit, size), mode: 'paint' };
        if (this.basketPick && (this.profile.basket[this.basketPick] ?? 0) <= 0) return { kind: 'build', cells: [], collected: [], mode: 'add', empty: true };
        // A special piece goes down one at a time, while you have any.
        const piece = pieceOf(id);
        if (piece && !this.profile.pieces(piece)) return { kind: 'build', cells: [], collected: [], mode: 'add', none: piece };
        if (piece) this.renderer.expect(id);
        const bodies = [{ ...this.me.body, radius: BODY.radius + 0.02, height: BODY.height }];
        if (this.riding) bodies.push({ ...this.riding.body, radius: this.riding.body.radius + 0.02 });
        return { kind: 'build', ...buildEdit(w, hit, id, this.basketPick || piece ? 1 : size, bodies, facing), mode: 'add' };
      }
      case 'pick':
        return { kind: 'pick', ...pickEdit(w, hit, size), mode: 'remove' };
      case 'paint': {
        const id = this.profile.data.hotbar[this.slot];
        return { kind: 'paint', ...paintEdit(w, hit, id, size), mode: 'paint' };
      }
      case 'hills':
        return { kind: 'hills', ...hillEdit(w, hit, this.hillMode, this.size), mode: 'mixed' };
      case 'stamp':
        return { kind: 'stamp', ...stampEdit(w, hit, this.stamp, facing), mode: 'add' };
      case 'friends':
        return { kind: 'invite', cells: [], collected: [], mode: 'none', spot: hit };
      case 'micro':
        return this.microPlan(hit, this.microMode);
      default:
        return null;
    }
  }

  // Shows what would happen under the pointer (desktop only: fingers do not hover).
  updatePreview(ndc) {
    const r = this.renderer;
    if (!ndc || !this.world || this.uiBlocking) {
      this.target = null;
      r.showPreview(null);
      r.showOutline(null);
      this.previewKey = '';
      return;
    }
    const aim = this.aim(ndc);
    this.target = aim;
    r.showMicroPreview(null);
    // (With snow in hand, snow/play.js shows what there is to see.)
    if (!aim || aim.kind !== 'block' || (this.tool === 'snow' && !this.finds(aim.hit))) {
      r.showPreview(null);
      r.showOutline(null);
      this.previewKey = '';
      this.emit('aim', aim);
      return;
    }
    const h = aim.hit;
    const key = `${h.x},${h.y},${h.z},${h.nx},${h.ny},${h.nz},${this.tool},${this.size},${this.slot},${this.stamp},${this.hillMode},${this.basketPick},${facingFromYaw(r.view.yaw)},${this.world.get(h.x, h.y, h.z)},${h.micro?.g},${h.micro?.n},${this.microMode},${this.microColor}`;
    if (key === this.previewKey) return;
    this.previewKey = key;
    const plan = this.plan(h);
    this.plannedFor = key;
    this.planned = plan;
    if (plan?.kind === 'micro') {
      r.showPreview(null);
      r.showOutline(null);
      r.showMicroPreview(plan.plate, plan.mode);
    } else if (!plan || plan.mode === 'none') {
      r.showPreview(null);
      r.showOutline([h.x, h.y, h.z]);
    } else {
      r.showPreview(plan.cells, plan.mode === 'mixed' ? 'add' : plan.mode);
      r.showOutline(plan.kind === 'build' || plan.kind === 'stamp' ? null : [h.x, h.y, h.z]);
    }
    this.emit('aim', aim);
  }

  // A tap or click at a point on the screen.
  use(ndc, secondary = false) {
    if (!this.world || !this.me) return;
    // (In the Land of Nod there is nothing to build: a click is a bop.)
    if (this.nod) {
      if (!this.touch && !secondary) this.nod.fight.attack();
      else if (secondary) this.nod.fight.roll();
      return;
    }
    // (Nor in a story of the Storybook: a click is a bop.)
    if (this.book) {
      if (!this.touch && !secondary) this.book.attack();
      return;
    }
    // (On a stage of Melody Isle, the notes are played with keys and pads.)
    if (this.gig) return;
    // Sitting dizzy, you wait for a friend.
    if (this.dizzy) {
      this.sound.play('no');
      return;
    }
    const aim = this.aim(ndc);
    // A snowball in your hand is thrown wherever you point, at friends too.
    if (this.tool === 'snow' && !secondary && this.snowPlay?.throwing(aim)) {
      this.snowPlay.tap(ndc);
      return;
    }
    if (!aim) return;
    if (aim.kind === 'far') {
      if (this.tool === 'snow' && this.snowPlay) {
        if (!secondary) this.snowPlay.tap(ndc);
        return;
      }
      this.emit('notice', { text: 'That is too far away. Walk closer!', level: 'info' });
      this.sound.play('no');
      return;
    }
    if (aim.kind === 'critter') {
      this.touchCritter(aim.id);
      return;
    }
    if (aim.kind === 'pet') {
      this.touchPet(aim.pid);
      return;
    }
    if (aim.kind === 'monster') {
      this.emit('notice', { text: this.touch ? 'Walk up to it and press 👊 to bop it!' : 'Walk up to it and press X to bop it!', level: 'info' });
      return;
    }
    if (aim.kind === 'friend') {
      this.send({ t: 'help', pid: aim.pid });
      return;
    }
    if (aim.kind === 'santa') {
      this.santa.tap();
      return;
    }
    const tool = this.tool;
    if (tool === 'snow' && !(aim.kind === 'block' && this.finds(aim.hit))) {
      if (!secondary) this.snowPlay?.tap(ndc);
      return;
    }
    if (aim.kind === 'snow') {
      this.emit('notice', { text: 'That is made of snow: take ☃️ Snow in your hands to work on it!', level: 'info' });
      this.sound.play('no');
      return;
    }
    // The 🔬 Micro tool's micro bricks, and a right-click takes them away.
    if (tool === 'micro' && aim.hit.micro && !B.isRipe(aim.hit.id) && B.KIND[aim.hit.id] !== B.K_ITEM && !B.GEM_ROCK[aim.hit.id]) {
      this.microCommit(this.microPlan(aim.hit, secondary ? 'remove' : this.microMode));
      return;
    }
    if (secondary && tool !== 'pick' && !B.isRipe(aim.hit.id)) {
      // Right-click always picks up, whatever the tool (a ripe crop is picked as ever).
      const plan = pickEdit(this.world, aim.hit, 1);
      this.commit({ kind: 'pick', ...plan }, aim.hit);
      return;
    }
    // A firework (blocks.js FIREWORK) lights with a tap — the whole island
    // gets the show (room.js lightFirework) — but the pick tool picks one up,
    // unlit as it is, as a right-click above does: on a touch screen, with
    // no right-click, it is the only way to take one away but Undo.
    if (!secondary && tool !== 'pick' && aim.hit.id === B.FIREWORK) {
      this.send({ t: 'firework', at: [aim.hit.x, aim.hit.y, aim.hit.z] });
      return;
    }
    const plan = this.plan(aim.hit);
    if (!plan) return;
    if (plan.kind === 'invite') {
      this.invite(aim.hit);
      return;
    }
    if (plan.empty) {
      this.emit('notice', { text: 'Your basket is empty. Find some more first!', level: 'info' });
      this.sound.play('no');
      return;
    }
    if (plan.none) {
      this.noneLeft(plan.none);
      return;
    }
    // The watering can puts out a fire round where it is tapped.
    if (plan.kind === 'water' && this.douse(aim.hit)) return;
    // Watering farmland that is wet already only splashes; anything else
    // the watering can is no good for.
    if (plan.kind === 'water' && !plan.cells.length) {
      if (plan.spots.length) this.waterFx(plan.spots);
      else {
        this.emit('notice', { text: 'The watering can is for farmland: tap the soil, or what grows in it!', level: 'info' });
        this.sound.play('no');
      }
      return;
    }
    this.commit(plan, aim.hit);
  }

  commit(plan, hit) {
    const cells = plan.cells;
    if (!cells.length) {
      this.sound.play('no');
      // A sea bridge that cannot be laid from here (tools.js seaBridgeEdit): why.
      const why = {
        way: 'Something is in the way! Stand on the shore, look out to the open sea, and put the 🌊 Sea Bridge down at the water’s edge.',
        far: 'The edge of the island’s sea is too far from here. Go nearer to it, out along the shore, and look out to sea!',
        side: 'There is no room for a 🌊 Sea Bridge so near the corner of the island. Try a bit further along the shore!',
      }[plan.blocked];
      if (why) this.emit('notice', { text: why, level: 'info' });
      return;
    }
    const kind = plan.kind === 'collect' ? 'pick' : plan.kind;
    // Undo would put a treasure back to be found again: finding is for keeps.
    // (Nor does it dry out what the watering can watered.) Treasure found on
    // the way, by a right-click or a block picked up from under it, a stamp
    // or the hills tool, stays found too, while Undo takes back the rest.
    if (!this.edit(kind, cells, { undoable: plan.kind !== 'collect' && plan.kind !== 'water', found: plan.collected?.length > 0 })) return;
    this.previewKey = '';
    this.editEffects(kind, cells, true);
    const p = this.profile;
    const n = cells.length / 4;
    const first = cells[3];
    switch (plan.kind) {
      case 'build':
        this.sound.play('place', { kind: B.block(first).sound });
        if (this.basketPick) {
          // A vegetable planted (on the farmland it may have turned over).
          const sown = cells.some((id, i) => i % 4 === 3 && B.CROP_OF[id]);
          this.spendBasket();
          if (B.block(first).grows) p.count('sprouts');
          if (sown) p.count('sown');
        } else if (B.KIND[first] === B.K_PLANT) {
          p.count('planted', n);
          if (B.block(first).grows) p.count('sprouts', n);
        } else {
          p.count('placed', n);
          if (B.KIND[first] === B.K_FURNITURE) p.count('furnished', n);
        }
        break;
      case 'pick':
      case 'collect':
        this.sound.play(B.GEM_ROCK[plan.collected?.[0]] ? 'dig' : 'pop');
        p.count('picked', n);
        break;
      case 'paint':
        this.sound.play('paint');
        p.count('painted', n);
        break;
      case 'hills':
        this.sound.play('hills');
        p.count('hills');
        break;
      case 'stamp':
        this.sound.play('stamp');
        p.count('stamps');
        // A cozy house stamped on a volcano island is one of the ten that
        // earn the Pompeii sticker: on any other island it is just a house.
        if (this.stamp === 'house' && this.world.theme === 'volcano') p.count('volcanohouses');
        this.renderer.effects.sparkles(hit.x + 0.5, hit.y + 1.5, hit.z + 0.5, 20);
        break;
      case 'water':
        this.sound.play('water');
        p.count('watered', n);
        break;
      default:
        break;
    }
    if (plan.collected?.length) this.collect(plan.collected, cells);
  }

  // The watering can poured on farmland that is wet already ([x, y, z]
  // cells): drops on it and a trickle, and nothing else (an edit that
  // waters some shows its drops in editEffects).
  // A fire at or round the block tapped with the watering can: water on it,
  // and the room puts it out (room.js douse). False with none there.
  douse(hit) {
    const { x, y, z } = hit;
    const fires = this.renderer.fires;
    let near = false;
    for (let dx = -1; dx <= 1 && !near; dx++) for (let dy = -1; dy <= 1 && !near; dy++) for (let dz = -1; dz <= 1 && !near; dz++) near = fires.has(x + dx, y + dy, z + dz);
    if (!near) return false;
    this.send({ t: 'douse', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    this.waterFx([[x, y, z]]);
    this.renderer.effects.steam(x + 0.5, y + 1.2, z + 0.5);
    this.renderer.effects.steam(x + 0.5, y + 1.4, z + 0.5);
    return true;
  }

  waterFx(spots) {
    for (const [x, y, z] of spots) this.renderer.effects.sparkles(x + 0.5, y + 1.3, z + 0.5, 4, WATER_DROPS);
    this.sound.play('water');
  }

  collect(ids, cells) {
    const p = this.profile;
    const colors = ['#ffd84d', '#ffffff', '#ff8fc4'];
    const dug = [];
    for (const id of ids) {
      const key = B.block(id).collect;
      if (!key) continue;
      p.addToBasket(key, 1);
      if (B.FRUIT_ITEMS.includes(id)) p.count('fruit');
      else if (B.isRipe(id)) p.count('harvested');
      else if (id === B.SHELL) p.count('shells');
      else if (id === B.PEARL) p.count('pearls');
      else if (id === B.STAR_PIECE) p.count('stars');
      else if (B.isJewel(id)) {
        p.count('gems');
        if (key === 'diamond') p.count('diamonds');
        const gem = B.GEMS.find(([k]) => k === key);
        if (gem) colors.unshift(gem[3], gem[3]);
        if (B.GEM_ROCK[id]) dug.push(gem);
      }
      const crop = B.cropOf(id);
      if (crop) colors.unshift(crop.color, crop.color);
      this.emit('collected', { key, id });
    }
    // Dug out of the rock: say which jewel it was.
    if (dug.length === 1) this.emit('toast', { icon: '💎', text: `You found ${/^[aeiou]/i.test(dug[0][1]) ? 'an' : 'a'} ${dug[0][1]}!` });
    else if (dug.length > 1) this.emit('toast', { icon: '💎', text: `You found ${dug.length} jewels!` });
    this.sound.play('collect');
    this.renderer.effects.sparkles(cells[0] + 0.5, cells[1] + 0.6, cells[2] + 0.5, dug.length ? 24 : 12, colors);
  }

  // Uses one of the chosen treasure; when the last one is gone, back to blocks.
  spendBasket() {
    const key = this.basketPick;
    this.profile.addToBasket(key, -1);
    if ((this.profile.basket[key] ?? 0) <= 0) {
      this.basketPick = null;
      this.previewKey = '';
      this.emit('tool');
    }
  }

  // Puts the kind of block under the pointer into your hand (the middle mouse button).
  pickBlock(ndc) {
    const aim = this.aim(ndc);
    if (aim?.kind !== 'block') return null;
    const id = B.baseOf(aim.hit.id);
    const def = B.block(id);
    if (!def.category) return null;
    const hot = [...this.profile.data.hotbar];
    const already = hot.indexOf(id);
    if (already >= 0) this.slot = already;
    else {
      hot[this.slot] = id;
      this.profile.update({ hotbar: hot });
    }
    this.basketPick = null;
    if (this.tool !== 'paint') this.setTool('build');
    this.previewKey = '';
    this.sound.play('ui');
    this.emit('tool');
    return id;
  }

  touchCritter(id) {
    const entry = this.critters.get(id);
    if (!entry) return;
    if (this.tool === 'friends') {
      // What is on the shared isle is everyone's, and stays with the island.
      if (this.shared) {
        this.emit('notice', { text: `${this.world.name} is everyone’s, so its animals and vehicles stay.`, level: 'info' });
        this.sound.play('no');
        return;
      }
      this.send({ t: 'critter', op: 'bye', id });
      return;
    }
    // A firefly is only for looking at: no petting, and no fruit spent.
    if (CRITTER_INFO[entry.type].look) {
      this.emit('toast', { icon: CRITTER_INFO[entry.type].icon, text: `${entry.name || 'A firefly'} glows softly — just for looking at!` });
      return;
    }
    // A vehicle is only honked at, whatever is in your hand.
    if (CRITTER_INFO[entry.type].vehicle) {
      this.send({ t: 'critter', op: 'pet', id });
      return;
    }
    // A giant clam is only tapped at, whatever is in your hand (it opens,
    // and maybe there is a pearl in there).
    if (entry.type === 'clam') {
      this.send({ t: 'critter', op: 'pet', id });
      return;
    }
    const fruit = this.basketPick && B.isFood(this.basketPick) ? this.basketPick : null;
    if (fruit && (this.profile.basket[fruit] ?? 0) > 0) {
      this.send({ t: 'critter', op: 'feed', id, fruit });
      this.spendBasket();
      this.profile.count('fed');
      this.emit('toast', { icon: '💕', text: `${entry.name || 'Your friend'} loves it! Now they will follow you for a while.` });
    } else {
      this.send({ t: 'critter', op: 'pet', id });
    }
    this.profile.count('petted');
  }

  invite(hit) {
    // The shared isle's toy box stays shut: nothing is brought to it.
    if (this.shared) {
      this.emit('notice', { text: `${this.world.name} stays just as it was made, so its toy box stays shut!`, level: 'info' });
      this.sound.play('no');
      return;
    }
    const price = isGrow(this.world) ? friendPrice(this.critterType) : 0;
    if (price > this.profile.data.coins) {
      this.emit('notice', { text: `${CRITTER_INFO[this.critterType].name} costs 🪙 ${price} here. You have 🪙 ${this.profile.data.coins}.`, level: 'info' });
      this.sound.play('no');
      return;
    }
    const x = hit.x + hit.nx + 0.5;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz + 0.5;
    this.send({ t: 'critter', op: 'invite', type: this.critterType, x, y, z });
    this.profile.count('invited');
  }

  // ------------------------------------------------ Grow Island (shared/grow.js)

  // The block of land you could buy next: the column you are in, if it is
  // open sea, or else the first open sea just in front of you. Null where
  // there is none to buy, or this is no Grow Island.
  landAhead() {
    const w = this.world;
    if (!isGrow(w) || this.watching || !this.me || !this.mayBuild) return null;
    const b = this.riding?.body ?? this.me.body;
    const fx = Math.sin(this.me.yaw);
    const fz = Math.cos(this.me.yaw);
    for (let d = 0; d <= 2; d += 0.5) {
      const x = Math.floor(b.x + fx * d);
      const z = Math.floor(b.z + fz * d);
      if (isLand(w, x, z)) continue;
      return landProblem(w, x, z) ? null : { x, z, price: landPrice(landCount(w)) };
    }
    return null;
  }

  // 🌱 Buy land: the island raises it for everyone (room.js landOp), and
  // the coins go once it says the land is yours (landNews).
  buyLand() {
    const t = this.landTarget;
    if (!t) return;
    const coins = this.profile.data.coins;
    if (coins < t.price) {
      this.emit('notice', { text: `This land costs 🪙 ${t.price}, and you have 🪙 ${coins}. Earn more coins in quizzes, classes, games and the 🛒 shop!`, level: 'info' });
      this.sound.play('no');
      return;
    }
    this.send({ t: 'land', x: t.x, z: t.z, price: t.price });
  }

  // A block of land bought on this Grow Island, by anyone: { x, z, by, price }.
  landNews(msg) {
    const w = this.world;
    if (!isGrow(w) || !Number.isInteger(msg.x) || !Number.isInteger(msg.z) || !w.inBounds(msg.x, 0, msg.z)) return;
    const cells = raiseColumn(w, msg.x, msg.z);
    this.changed(cells);
    if (this.me && !this.seat && !this.aboard) unstick(w, this.riding?.body ?? this.me.body);
    this.renderer.effects.sparkles(msg.x + 0.5, w.sea + 2.3, msg.z + 0.5, 8, ['#7ed957', '#ffd84d', '#ffffff']);
    this.sound.play('place', { kind: 'grass' });
    if (msg.by === this.pid) {
      this.profile.pay(msg.price, { force: true });
      if (landCount(w) === 1) this.emit('toast', { icon: '🌱', text: `Land ho! The very first block of ${w.name}. Keep tapping 🌱 Buy land to make it bigger!` });
    }
    this.emit('land');
  }

  setTool(tool) {
    this.tool = tool;
    if (tool !== 'build') this.basketPick = tool === 'friends' ? null : this.basketPick;
    this.previewKey = '';
    this.emit('tool');
  }

  // ------------------------------------------------ each frame

  update(dt, input) {
    if (!this.world || !this.me) return;
    this.staminaFrame();
    if (this.nod) {
      this.nod.update(dt, input);
      return;
    }
    if (this.book) {
      this.book.update(dt, input);
      return;
    }
    if (this.gig) {
      this.gig.update(dt, input);
      return;
    }
    const env = this.env;
    env.time = advanceTime(env.time, dt, env.mode);
    this.fars?.tick(dt);
    if (env.twister) env.twister.age += dt;
    const foot = this.tornadoFoot();
    // Swept up by the tornado: off whatever you were on, round you go.
    if (!this.watching && !this.whirl && !this.riding && !this.aboard && !this.seat && !this.pianoAt && this.caughtByTornado(foot)) this.whirlAround(0, foot);
    this.touch = input.touchMode;
    this.glide(input);
    if (this.watching) this.ghostMove(dt, input);
    else if (this.whirl) {
      if (foot) this.whirlAround(dt, foot);
      // Blown out under you: dropped where you are.
      else this.whirl = null;
    } else if (this.riding) this.moveRide(dt, input);
    else if (this.aboard) this.rideAlong(input);
    else {
      this.updateHoop(dt, input);
      this.moveMe(dt, input);
      this.updateFishing(dt, input);
      this.updateToasting(dt, input);
    }
    this.snowPlay?.update(dt, Math.hypot(input.move.x, input.move.y) > 0.05 || Boolean(this.me.body.flying));
    // The wind roars louder the closer it is.
    // (And rushes by, softly, under a hang-glider.)
    this.sound.wind(Math.max(this.me.body.gliding ? 0.35 : 0, foot ? 1 - Math.hypot(this.me.body.x - foot.x, this.me.body.z - foot.z) / 50 : 0));
    this.rideTarget = this.findRideable();
    const on = this.me.body;
    this.seatTarget = !this.riding && !this.aboard && !this.seat && !this.dizzy && !on.flying && on.onGround ? seatNear(this.world, on, undefined, (x, y, z) => this.seatTaken(x, y, z)) : null;
    // Santa Claus beside you comes before anything else there is to use.
    this.santaTarget = this.santa.beside(on);
    this.partyTarget = this.partyBeside(on);
    this.arcadeTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.dizzy && !on.flying && on.onGround ? arcadeNear(this.world, on) : null;
    this.gashaTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.dizzy && !on.flying && on.onGround ? gashaponNear(this.world, on) : null;
    this.pianoTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.dizzy && !on.flying && on.onGround ? pianoNear(this.world, on) : null;
    this.tvTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.dizzy && !on.flying && on.onGround ? tvNear(this.world, on) : null;
    this.stationTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.dizzy && !on.flying && on.onGround ? stationNear(this.world, on) : null;
    this.classTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.dizzy && !on.flying && on.onGround ? chalkboardNear(this.world, on) : null;
    this.drawTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.dizzy && !on.flying && on.onGround ? boardNear(this.world, on) : null;
    this.frameTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.dizzy && !on.flying && on.onGround ? frameNear(this.world, on) : null;
    this.stoveTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.dizzy && !on.flying && on.onGround ? stoveNear(this.world, on) : null;
    this.goTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.dizzy && !on.flying && on.onGround ? goBoardNear(this.world, on) : null;
    this.screenTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.dizzy && !on.flying && on.onGround ? screenNear(this.world, on, this.screens) : null;
    this.computerTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.dizzy && !on.flying && on.onGround ? computerNear(this.world, on) : null;
    this.tankTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.dizzy && !on.flying && on.onGround ? tankNear(this.world, on) : null;
    this.kitTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.dizzy && !on.flying && on.onGround ? kitNear(this.world, on) : null;
    this.stockTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.dizzy && !on.flying && on.onGround ? terminalNear(this.world, on) : null;
    // A dish to set food on, or take it off (dishDialog in ui.js).
    this.dishTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.stockTarget && !this.dizzy && !on.flying && on.onGround ? dishNear(this.world, on) : null;
    // A campfire beside you, to toast a marshmallow over (shared/mallow.js);
    // while your stick is out, the one it is over.
    this.fireTarget = this.mallow ? this.mallow.fire : !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.stockTarget && !this.dishTarget && !this.dizzy && !on.flying && !on.inWater && on.onGround ? campfireNear(this.world, on) : null;
    // A firework put down beside you (blocks.js FIREWORK), for Q to light: the
    // nearest one within reach, when no machine or campfire is there too. Only
    // on foot, standing on the ground.
    this.fireworkTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.frameTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.stockTarget && !this.dishTarget && !this.fireTarget && !this.dizzy && !on.flying && on.onGround ? fireworkNear(this.world, on) : null;
    // A bridge gate beside you (shared/bridges.js), for Q to open its window:
    // where it leads, to cross over (ui.js bridgeDialog). Only on foot.
    this.gateTarget = !this.watching && !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.frameTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.stockTarget && !this.dishTarget && !this.fireTarget && !this.fireworkTarget && !this.dizzy && !on.flying && on.onGround ? gateNear(this.world, on) : null;
    // Walked out over the sea along a sea bridge, to its middle: over to
    // the island it leads to.
    this.seaCross(on);
    // In an escape house, the puzzle you face: a button, a crate or a dial.
    this.escapeTarget = this.escapeHouse && !this.riding && !this.aboard && !this.seat && !this.dizzy && !on.flying ? puzzleNear(this.world, this.escapeHouse, on, this.me.yaw) : null;
    if (this.escapeHouse) this.escapeHints();
    // On Adventure Isle, a locked treasure chest beside you.
    const chest = this.shared && !this.riding && !this.aboard && !this.seat && !this.dizzy && !on.flying && on.onGround ? chestNear(this.world, on) : null;
    this.chestTarget = chest && !chest.open ? chest : null;
    // A hula hoop put down beside you: in reach to spin it. Only on foot,
    // standing on the ground, and not spinning one already.
    this.hoopTarget = !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.dizzy && !this.hooping && !on.flying && on.onGround ? this.hoopNear(on) : 0;
    // Water in front of you at the shore, to fish in, when there is nothing
    // else beside you to use; while your line is out, where its bobber is.
    this.fishTarget = this.fishing
      ? this.fishing.spot
      : !this.watching && !this.riding && !this.aboard && !this.seat && !this.seatTarget && !this.rideTarget && !this.hoopTarget && !this.hooping && !this.arcadeTarget && !this.gashaTarget && !this.pianoTarget && !this.tvTarget && !this.stationTarget && !this.classTarget && !this.drawTarget && !this.frameTarget && !this.stoveTarget && !this.goTarget && !this.screenTarget && !this.computerTarget && !this.tankTarget && !this.kitTarget && !this.stockTarget && !this.dishTarget && !this.gateTarget && !this.escapeTarget && !this.chestTarget && !this.dizzy && !on.flying && !on.inWater && on.onGround
        ? castSpot(this.world, on, this.me.yaw)
        : null;
    // With nothing else beside you to use, the candy brick in front of you to
    // take a bite of (shared/sweets.js), eaten as a sweet on a table is.
    const candy = !this.fishing && this.onFoot(on) && !OTHER_USES.some((k) => this[k]) ? candyNear(this.world, on, this.me.yaw, this.renderer.terrain.sweets, this.partyNow) : null;
    if (candy) {
      this.partyTarget = candy;
      this.fishTarget = null;
    }
    this.landTarget = this.landAhead();
    const lt = this.landTarget;
    this.renderer.showPlot(lt ? { x: lt.x, z: lt.z, size: 1, y: this.world.sea + 2, ok: this.profile.data.coins >= lt.price } : null);
    this.sendMove();
    this.snowPlay?.friends(dt);
    this.updatePlayers(dt);
    this.snowPlay?.dress();
    this.danceLoop();
    if (this.seat) this.checkTeaParty();
    this.updateHotTubs();
    this.updatePartySong();
    this.updateLines(dt);
    this.updateCritters(dt);
    this.flyView(dt);
    this.seatPassengers(dt);
    if (this.renderer.life) this.sayMounts();
    this.snowPlay?.slides.update(dt);
    this.updatePets(dt);
    this.updateMonsters(dt);
    this.stepShots(dt);
    this.loot.update(dt);
    this.santa.update(dt);
    this.updateAdventure(dt);
    // The bop button held down (input.bop): a bare fist charges up a King
    // Punch while it is held, and swings when it is let go.
    this.chargeBop(input);
    // A press of it that came just too soon, for the swing it asked for.
    if (this.attackSoon && this.attackReady()) {
      this.attackSoon = false;
      this.attack();
    }
    // Holding the button down (after a moment) keeps building or picking as you sweep.
    const hold = this.holding;
    if (hold && performance.now() >= hold.at && this.tool !== 'stamp' && this.tool !== 'friends' && this.tool !== 'snow') {
      hold.at = performance.now() + REPEAT_MS;
      hold.acted = true;
      const ndc = input.hoverNdc() ?? hold.ndc;
      if (ndc) this.use(ndc);
    }
    this.updatePreview(input.hoverNdc());
    this.snowPlay?.hover(this.uiBlocking ? null : input.hoverNdc());
    this.renderer.view.still = this.snowPlay?.steady ?? false;
    const b = this.me.body;
    if (this.portrait) {
      const v = this.renderer.view;
      v.yaw = lerpAngle(v.yaw, this.me.yaw, Math.min(1, dt * 4));
      v.pitch += (0.12 - v.pitch) * Math.min(1, dt * 4);
      v.dist += (this.pose.dist - v.dist) * Math.min(1, dt * 4);
    }
    // Sitting or lying down, your eyes are lower than your hips are high.
    this.renderer.updateCamera(dt, this.seat ? { x: b.x, y: b.y - (this.me.anim === ANIM.sit ? 0.45 : 0.95), z: b.z } : this.pianoAt ? { x: b.x, y: b.y - BENCH_H, z: b.z } : this.riding && this.renderer.life ? { x: b.x, y: b.y, z: b.z, on: this.riding.body } : b);
    this.selfVisible(this.renderer.camDist > 1.3);
    this.updateAim();
    const sky = this.skyOver(b);
    this.renderer.frame(dt, { time: sky.time, weather: sky.weather, tornado: foot, focus: { x: b.x, y: b.y, z: b.z }, ...this.seatMotion() });
    // The roar and crackle of a fire, louder the closer you are.
    // A campfire crackles softly, only close by.
    const fire = this.renderer.fires.nearest(b.x, b.y, b.z);
    const camp = this.renderer.nearestCampfire(b.x, b.y, b.z);
    this.sound.fireLoop(Math.max(fire < 24 ? Math.min(1, 3 / Math.max(1, fire)) : 0, camp < 8 ? 0.35 * Math.min(1, 1.5 / Math.max(1, camp)) : 0));
    this.observe();
  }

  // The hang-glider (shop.js), with one on: jump pressed up in the air opens
  // it, with a gust to lift you the first time since you were last down, and
  // pressed again lets go. Auto never presses it: what it plays by has no
  // presses of its own.
  glide(input) {
    const b = this.me.body;
    const pressed = input.jumpPresses !== (this.glidePresses ?? input.jumpPresses);
    this.glidePresses = input.jumpPresses;
    if (b.onGround || b.inWater || b.inLava) this.gustSpent = false;
    const free = !this.watching && !this.whirl && !this.riding && !this.aboard && !this.seat && !this.pianoAt && !this.dizzy && !this.counting && !this.lift && !this.escalator && !this.hooping;
    if (!free) {
      b.gliding = false;
      return;
    }
    if (!pressed || !wearing(this.profile.data.gear, 'glider')) return;
    if (b.gliding) {
      b.gliding = false;
      this.sound.play('swish');
    } else if (openGlider(this.world, b, this.me.yaw, !this.gustSpent)) {
      this.gustSpent = true;
      this.sound.play('flap', { speed: 20 });
      this.renderer.effects.dust(b.x, b.y, b.z);
    }
  }

  // On an elevator pad, jump goes up to the next pad above and down goes to
  // the one below.
  boardLift(input) {
    const b = this.me.body;
    if (b.flying || (!input.jump && !input.down)) return false;
    const lift = startLift(this.world, b, input.jump ? 1 : -1);
    if (!lift) return false;
    this.lift = lift;
    this.sound.play('lift', { up: lift.dir > 0 });
    this.profile.count('lifts');
    return true;
  }

  // Carries you along the ride you are on, and the events a step has.
  rideLift(dt) {
    const b = this.me.body;
    const lift = this.lift;
    if (b.flying || Math.hypot(b.x - lift.x, b.z - lift.z) > 1.5) {
      this.lift = null;
      return { jumped: false, landed: 0, splashed: false, bumped: false };
    }
    if (stepLift(b, lift, dt)) {
      this.lift = null;
      this.liftLatch = true;
      unstick(this.world, b);
      this.sound.play('ding');
    }
    return { jumped: false, landed: 0, splashed: false, bumped: false };
  }

  // Come onto an escalator's steps or a moving walkway's belt (from fromY,
  // where your feet were before this step): from now on they carry you.
  boardEscalator(fromY) {
    const ride = boardEscalator(this.world, this.me.body, fromY);
    if (!ride) return;
    this.escalator = ride;
    const flat = ride.slope === 0;
    this.sound.play('escalator', { up: ride.way > 0 });
    this.profile.count(flat ? 'walkways' : 'escalators');
    const told = flat ? 'toldWalkway' : 'toldEscalator';
    if (!this[told]) {
      this[told] = true;
      this.emit('toast', flat ? { icon: '➡️', text: 'A moving walkway! Stand still and it carries you along — walk along it to go even quicker.' } : { icon: '↗️', text: `An escalator! Stand still and it carries you ${ride.way > 0 ? 'up' : 'down'} — walk along it to go quicker.` });
    }
  }

  // Carried along the escalator you are on, walking along it (the part of
  // where you head that goes along it) and hopping as you like; at its end,
  // or with the steps gone from under you, off you go on your own (kept at
  // the end while someone stands in the way there).
  rideEscalator(dt, mx, mz, jump, run, gear) {
    const move = { ...MOVE, ...gear };
    const ride = this.escalator;
    const walk = (mx * ride.dx + mz * ride.dz) * (run ? move.run : move.walk);
    const events = stepEscalator(this.world, this.me.body, ride, dt, { walk, jump: jump ? move.jump : 0, accel: move.groundAccel, gravity: move.gravity, others: this.standing() });
    if (events.off || events.gone) this.escalator = null;
    return events;
  }

  // Hidden while you look through your own eyes, and blinking for a moment
  // after a monster bumps into you.
  selfVisible(on) {
    const a = this.players.get(this.pid)?.avatar;
    const now = performance.now();
    const blink = now < (this.flashUntil ?? 0) && Math.floor(now / 90) % 2 === 1;
    if (a) a.root.visible = on && !blink;
  }

  // Looking through your own eyes, left and right turn you (and the way you
  // look) instead of stepping sideways; from anywhere else they walk that way.
  steer(move, dt) {
    if (this.renderer.camDist > 1.3 || !move.x) return move;
    this.renderer.view.yaw -= move.x * TURN_SPEED * dt;
    if (!this.riding) this.me.yaw = this.renderer.view.yaw + Math.PI;
    return { x: 0, y: move.y };
  }

  // Watching unseen: flying where you like, through anything (blocks,
  // water, animals, a tornado), up with jump and down with down, faster
  // running or backed far off, over the island and a way past its edges.
  ghostMove(dt, input) {
    const me = this.me;
    const b = me.body;
    const w = this.world;
    const move = this.steer(input.readMove(), dt);
    const yaw = this.renderer.view.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const fast = (input.run ? GHOST.run : 1) * Math.max(1, this.renderer.view.dist / 10);
    const vx = (fx * move.y - fz * move.x) * GHOST.speed * fast;
    const vz = (fz * move.y + fx * move.x) * GHOST.speed * fast;
    const vy = ((input.jump ? 1 : 0) - (input.down ? 1 : 0)) * GHOST.climb * fast;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    Object.assign(b, {
      x: clamp(b.x + vx * dt, -GHOST.far, w.W + GHOST.far),
      y: clamp(b.y + vy * dt, 0, w.H + GHOST.high),
      z: clamp(b.z + vz * dt, -GHOST.far, w.D + GHOST.far),
      vx,
      vy,
      vz,
      flying: true,
      onGround: false,
      inWater: false,
      inLava: false,
      headInWater: false,
    });
    const speed = Math.hypot(vx, vz);
    if (speed > 0.3) me.yaw = lerpAngle(me.yaw, Math.atan2(vx, vz), Math.min(1, dt * 12));
    me.speed = speed;
    me.anim = ANIM.fly;
  }

  moveMe(dt, input) {
    if (this.seat) {
      this.stayInSeat(dt, input);
      return;
    }
    if (this.pianoAt) {
      this.stayAtPiano(dt);
      return;
    }
    const me = this.me;
    const b = me.body;
    const w = this.world;
    // Sitting dizzy, you go nowhere; nor do you, eyes shut, counting to hide and seek.
    // (Nor on your back in the snow, making an angel: snow/play.js.)
    const snow = this.snowPlay;
    const still = this.dizzy || this.counting || Boolean(snow?.angel);
    const move = this.steer(still ? { x: 0, y: 0 } : input.readMove(), dt);
    const yaw = this.renderer.view.yaw;
    // Forward is away from the camera.
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    let mx = fx * move.y + -fz * move.x;
    let mz = fz * move.y + fx * move.x;
    // (Over to the snow you are at work on, by yourself.)
    const over = !still && !mx && !mz ? snow?.steer() : null;
    if (over) [mx, mz] = [over.x, over.z];
    // Faster in the gear you wear from the shop.
    let gear = gearMove(this.profile.data.gear, MOVE);
    // (And slower with a ball of snow to push along.)
    if (snow && snow.loose.ease < 1) gear = { ...gear, walk: (gear?.walk ?? MOVE.walk) * snow.loose.ease, run: (gear?.run ?? MOVE.run) * snow.loose.ease };
    // Jump still held on getting off a lift does not also hop.
    if (!input.jump) this.liftLatch = false;
    // With a jump rope in your hands, only the little hops updateRope says
    // to, and pressing jump on a lift or a trampoline is only one more of them.
    const rope = this.hooping?.rope ? this.hooping : null;
    const jump = rope ? Boolean(rope.hop) : (!still && input.jump && !this.liftLatch) || Boolean(over && snow.hop);
    const fromY = b.y;
    const events = this.lift
      ? this.rideLift(dt)
      : !still && !rope && this.boardLift(input)
        ? this.rideLift(dt)
        : this.escalator
          ? this.rideEscalator(dt, mx, mz, jump, input.run, gear)
          : stepBody(w, b, { mx, mz, jump, down: !still && (input.down || this.landNext), run: input.run }, dt, { autoJump: this.profile.settings.autoJump, bounce: !rope, move: rope ? { ...gear, jump: ROPE.hop } : gear, ramps: this.ramps });
    if (!this.lift && !this.escalator && !events.off) this.boardEscalator(fromY);
    // Down pressed while bouncing lasts until you stand on something.
    if ((b.onGround && b.vy === 0) || b.flying || b.inWater) this.landNext = false;
    if (this.monsters.size) this.stomp();
    // Walked into someone, an animal, a monster or a pet: back out of them.
    if (!this.lift && !this.escalator) keepApart(w, b, this.standing(), `p${this.pid}`);
    if (!this.toldLift && !this.lift && padUnder(w, b)) {
      this.toldLift = true;
      this.emit('toast', { icon: '🛗', text: `An elevator! ${this.touch ? 'Jump' : 'Press Space'} to go up, ${this.touch ? '⬇️' : 'Shift'} to go down.` });
    }
    if (!this.toldBounce && (events.bounced || (b.onGround && onTrampoline(w, b)))) {
      this.toldBounce = true;
      this.emit('toast', { icon: '🤸', text: `A trampoline! Hold ${this.touch ? 'jump' : 'Space'} to bounce higher and higher, ${this.touch ? '⬇️' : 'Shift'} to stop.` });
    }
    // On an escalator you face the way you go, but your feet only walk as
    // fast as you walk along its steps.
    const going = Math.hypot(b.vx, b.vz);
    if (going > 0.3) me.yaw = lerpAngle(me.yaw, Math.atan2(b.vx, b.vz), Math.min(1, dt * 12));
    const speed = this.escalator ? Math.abs(this.escalator.v - this.escalator.way * ESCALATOR_SPEED) : going;
    me.speed = speed;
    // With a jump rope, up and down on the spot, in the air or not.
    if (rope && !still && !b.inWater) me.anim = ANIM.rope;
    // Hooping, the hips swing on the spot; walking or jumping drops the hoop.
    else if (this.hooping && !still && b.onGround && speed <= 0.4 && !b.inWater) me.anim = ANIM.hoop;
    // Fishing, the rod held out over the water; walking off reels it in.
    else if (this.fishing && !still && b.onGround && speed <= 0.4 && !b.inWater) me.anim = ANIM.fish;
    // Toasting a marshmallow, the stick held out over the campfire; walking
    // off drops the stick (updateToasting).
    else if (this.mallow && !still && b.onGround && speed <= 0.4 && !b.inWater) me.anim = ANIM.toast;
    // At work on the snow, or with some of it in your arms.
    else if (snow?.anim && b.onGround && !b.flying && !b.inWater) me.anim = snow.anim;
    else me.anim = b.gliding ? ANIM.glide : b.flying ? ANIM.fly : b.inWater ? ANIM.swim : !b.onGround ? ANIM.air : still ? ANIM.dizzy : speed > ((gear ?? MOVE).walk + (gear ?? MOVE).run) / 2 ? ANIM.run : speed > 0.4 ? ANIM.walk : ANIM.idle;
    const fxs = this.renderer.effects;
    if (events.bounced) {
      this.sound.play('boing', { speed: events.bounced });
      fxs.boing(b.x, events.bouncedAt, b.z, events.bounced >= BOUNCE.max);
      this.profile.count('bounces');
    } else if (events.jumped) {
      this.sound.play(rope ? 'rope' : 'jump', { hop: true });
    }
    // Not on whether you were on the ground before this frame: just over it
    // counts as on it, and a fall can end there a frame before it lands.
    if (events.landed > 7) {
      this.sound.play('land');
      fxs.dust(b.x, b.y, b.z);
    }
    if (events.splashed || (b.inWater && !this.wasInWater && b.vy < -2)) {
      this.sound.play('splash');
      fxs.splash(b.x, b.y + 0.8, b.z);
    }
    // A swim in the lava counts too, bold swimmer (it burns: room.js).
    if ((b.inWater || b.inLava) && !this.wasInWater) this.profile.count('swims');
    // In a Fire Suit, lava does not burn (room.js): said so the first time.
    if (b.inLava && !this.toldFireproof && wornOutfit(this.profile.data.gear)?.power === 'fireproof') {
      this.toldFireproof = true;
      this.emit('toast', { icon: '🧑‍🚒', text: 'Your Fire Suit keeps you cool — swim in the lava all you like!' });
    }
    this.wasInWater = b.inWater || b.inLava;
    if (b.onGround && speed > 0.5) {
      this.stepAcc += speed * dt;
      if (this.stepAcc > 1.1) {
        this.stepAcc = 0;
        const under = w.get(Math.floor(b.x), Math.floor(b.y - 0.1), Math.floor(b.z));
        if (snow?.crunches(b)) this.sound.play('snow-step', { at: 0.7 });
        else this.sound.play('step', { kind: B.block(under).sound });
        this.profile.count('steps');
      }
    }
    if (b.y > 40) this.profile.count('highest', Math.floor(b.y), { max: true });
    // Walking into a wall for a while: maybe stuck in a hole. Offer a way out.
    // (Not out on a sea bridge: up against its fence, flying is no way over;
    // seaCross said why it is there.)
    const pushing = Math.hypot(move.x, move.y) > 0.5 && b.onGround && !b.flying && speed < 0.3 && !(w.lanes.length && laneUnder(w.lanes, w, b));
    this.stuckFor = pushing ? (this.stuckFor ?? 0) + dt : 0;
    if (this.stuckFor > 3 && performance.now() > (this.stuckHintAt ?? 0)) {
      this.stuckHintAt = performance.now() + 90000;
      this.emit('toast', { icon: '🪽', text: 'Stuck? Press F or tap the wings to fly!' });
    }
    const self = this.players.get(this.pid);
    if (self?.avatar) {
      const a = self.avatar;
      a.root.position.set(b.x, b.y, b.z);
      a.root.rotation.y = me.yaw;
      a.root.rotation.x = 0;
      if (rope) {
        a.ropeTurn = rope.rope.turn;
        a.ropeAir = this.airOver(b);
      }
      if (snow) Object.assign(a, { job: snow.job, toolOut: snow.inHand, duck: b.duck ?? 0 });
      // Your swing stops dead a moment as it lands on a monster (strike).
      a.update(performance.now() < (this.hitStopUntil ?? 0) ? 0 : dt, me.anim, speed);
      this.renderer.placeShadow(a.shadow, b.x, b.y, b.z);
    }
  }

  // Turns the camera round to look at you from the front (while choosing how you look).
  // pose: where on the screen you show, and from how far; calling again moves you there.
  setPortrait(on, pose = { shift: 0, lift: 0, dist: 3.4 }) {
    const v = this.renderer.view;
    if (on) {
      this.portrait ??= { yaw: v.yaw, pitch: v.pitch, dist: v.dist };
      this.pose = pose;
      Object.assign(v, { shift: pose.shift, lift: pose.lift });
    } else if (this.portrait) {
      Object.assign(v, this.portrait, { shift: 0, lift: 0 });
      this.portrait = null;
    }
  }

  toggleFly() {
    const b = this.me?.body;
    if (!b || this.dizzy) return;
    // The shared isle is an adventure on foot: you cannot fly there on
    // your own (and its maps have no helicopter or balloon to fly over
    // their gates).
    // A watcher is nobody there, so it flies anywhere.
    if (this.shared && !this.watching) {
      this.emit('notice', { text: `No flying on your own on ${this.world.name} — it is an adventure on foot!`, level: 'info' });
      this.sound.play('no');
      return;
    }
    // Off the animal you are riding, and up into the air.
    if (this.aboard) {
      this.getOut();
      b.flying = false;
    }
    if (this.riding) {
      this.getOff();
      if (this.riding) return;
      b.flying = false;
    }
    b.flying = !b.flying;
    if (b.flying) b.vy = 4;
    this.sound.play(b.flying ? 'jump' : 'land');
    this.emit('fly', b.flying);
  }

  // force: now, however soon after the last time (to get off an animal
  // right where you are).
  sendMove(force = false) {
    const now = performance.now();
    if (!force && now - this.lastMoveSent < MOVE_SEND_MS) return;
    const b = this.me.body;
    const rope = this.hooping?.rope;
    // On a swing, how high you are swinging goes where a rope's turn would.
    const c = this.seat;
    const swing = c && B.block(this.world.get(c.x, c.y, c.z)).model === 'swing-set' ? packSwing(this.swing ?? GENTLE) : 0;
    const s = [+b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2), +this.me.yaw.toFixed(2), this.me.anim, (b.flying ? 1 : 0) | (rope ? packTurn(rope.turn) : swing || (this.snowPlay?.saying ?? 0))];
    const key = s.join(',');
    if (!force && key === this.lastState && now - this.lastMoveSent < 1000) return;
    this.lastState = key;
    this.lastMoveSent = now;
    this.send({ t: 'm', s });
  }

  updatePlayers(dt) {
    const now = performance.now();
    for (const p of this.players.values()) {
      if (p.me || !p.avatar) continue;
      const s = this.interpolate(p.snaps, INTERP_MS, p.avatar.root.userData.on?.userData.wide);
      if (!s) continue;
      const a = p.avatar;
      const prev = a.root.position;
      // Rocked in a rocking chair, where they were is less the swing (rockWith).
      const [rx, rz] = a.rocked ? [a.rocked.dx, a.rocked.dz] : [0, 0];
      const speed = Math.hypot(s.x - prev.x + rx, s.z - prev.z + rz) / Math.max(dt, 1e-3);
      a.rocked = null;
      a.swingSeat = null;
      a.root.position.set(s.x, s.y, s.z);
      a.root.rotation.y = s.yaw;
      // In a rocking chair, a friend rocks with it, leaned over like the
      // chair is (each chair at a time of its own, as render/terrain.js has it).
      a.root.rotation.order = 'YXZ';
      a.root.rotation.x = 0;
      const cell = [Math.floor(s.x), Math.floor(s.y), Math.floor(s.z)];
      if (s.anim === ANIM.sit && B.block(this.world.get(...cell)).model === 'rocking-chair') this.rockWith(a, rockingAt(this.renderer.time + rockPhase(...cell)));
      if (s.anim === ANIM.sit && B.block(this.world.get(...cell)).model === 'swing-set') this.friendsSwing(a, s, cell);
      // On an animal: sitting astride it, with no shadow of their own.
      p.seated = s.anim === ANIM.ride;
      // Sitting on a chair or a sofa (not lying in bed): tea party company.
      // At a desk, typing or on a coffee break (the CTB office's workers), is sitting too.
      p.sitting = s.anim === ANIM.sit || s.anim === ANIM.type || s.anim === ANIM.coffee;
      // In a seat at all, sitting or lying: nobody else can sit there.
      p.inSeat = p.sitting || s.anim === ANIM.lie || s.anim === ANIM.curl;
      const mount = p.seated ? [...this.critters.values()].find((c) => c.rider === p.id || c.lastRider === p.id || c.passengers.includes(p.id)) : null;
      a.ride = mount ? CRITTER_INFO[mount.type].ride : null;
      a.along = Boolean(mount?.passengers.includes(p.id));
      if (s.anim === ANIM.rope) this.friendsRope(a, s);
      a.update(dt, s.anim, Math.min(speed, 12));
      this.renderer.placeShadow(a.shadow, s.x, s.y, s.z);
      if (p.seated || p.inSeat || s.anim === ANIM.piano) a.shadow.visible = false;
    }
    for (const p of this.players.values()) {
      if (p.bubble && (p.bubble.left -= dt) <= 0) p.bubble = null;
    }
    // Emote effects: hearts, notes and so on above whoever is emoting.
    for (const p of this.players.values()) {
      const e = p.emoteFx;
      if (!e || !p.avatar) continue;
      if (e.until < now) {
        p.emoteFx = null;
        continue;
      }
      if (now < e.next) continue;
      const { x, z } = p.avatar.root.position;
      const y = p.avatar.root.position.y + p.avatar.tall;
      const fx = this.renderer.effects;
      if (e.key === 'hearts') fx.hearts(x, y + 1.5, z, 1);
      else if (e.key === 'dance') fx.notes(x, y + 1.6, z);
      else if (e.key === 'sleepy') fx.zzz(x, y + 1.5, z);
      else if (e.key === 'surprise' && !e.done) {
        fx.bang(x, y + 1.7, z);
        e.done = true;
      } else if (e.key === 'cheer' || e.key === 'clap') fx.sparkles(x, y + 1.6, z, 2);
      e.next = now + (e.key === 'sleepy' ? 600 : 350);
    }
  }

  updateCritters(dt) {
    const now = performance.now();
    const night = isNight(this.env.time);
    const cam = this.renderer.camera.position;
    for (const c of this.critters.values()) {
      const mount = this.mountPose(c);
      const up = mount && this.snowPlay && c.rider !== this.pid ? this.players.get(c.rider)?.avatar : null;
      if (up) this.snowPlay.slides.under(up, mount, CRITTER_INFO[c.type].ride?.radius);
      let s = mount ?? this.interpolate(c.snaps, CRITTER_INTERP_MS, CRITTER_INFO[c.type].ride?.radius);
      if (!s) continue;
      if (!mount && this.snowPlay && !CRITTER_INFO[c.type].flies && s.state !== 'swim') s = { ...s, y: this.snowPlay.slides.settle(s.x, s.y, s.z) };
      const m = c.model;
      const prev = m.group.position.clone();
      m.group.position.set(s.x, s.y, s.z);
      m.group.rotation.y = s.yaw;
      const state = s.state ?? 'idle';
      // Whether it went anywhere this frame, and far enough off it is too
      // small to see, and is not drawn.
      const moving = Math.hypot(s.x - prev.x, s.z - prev.z) > 0.004;
      m.group.visible = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) < m.seen && !this.inFog(s.x, s.z);
      // A jump rope in someone's hands is drawn there (render/avatar.js).
      if (c.type === 'rope' && (c.hooper || state === 'hoop')) m.group.visible = false;
      // A go-kart racing with nobody in it has the computer's driver at the wheel.
      if (m.robot) m.robot.visible = (state === 'race' || Boolean(this.robots?.has(c.id))) && !c.rider;
      if (m.group.visible) {
        const ground = this.renderer.groundUnder(s.x, s.y, s.z);
        m.update(dt, state, moving, ground === null ? 9 : s.y - ground);
        // Jinx talking (boss-voice.js): up and wider with his words.
        const talk = c.type === 'magpie' ? talkLevel(this, 'jinx') : 0;
        if (talk > 0 || c.talking) {
          const base = (c.talkBase ??= m.group.scale.clone());
          m.group.scale.set(base.x * (1 + 0.08 * talk), base.y * (1 + 0.16 * talk), base.z * (1 + 0.08 * talk));
          m.group.position.y += 0.12 * talk;
          c.talking = talk > 0;
        }
        this.renderer.placeShadow(m.shadow, s.x, s.y, s.z, 1);
        m.shadow.visible = m.shadow.visible && m.hasShadow;
      } else {
        m.shadow.visible = false;
      }
      if (c.sprayUntil > now) this.spray(c, now);
      if (c.type === 'dragon') this.dragonFrame(c, s, now);
      if (state === 'sleep' && !m.tiny && now > (c.zzzAt ?? 0)) {
        c.zzzAt = now + 1400 + Math.random() * 800;
        if (this.near(s.x, s.y, s.z, 30)) this.renderer.effects.zzz(s.x, s.y + m.height, s.z);
      }
      // Now and then an animal says hello, if you are near (and it is awake:
      // owls only at night). Seagulls and the whale are heard from further
      // off, and less often.
      const info = CRITTER_INFO[c.type];
      const far = { seagull: 24, whale: 34, dolphin: 18 }[c.type] ?? (info?.big ? 14 : 9);
      const rare = c.type === 'seagull' || c.type === 'whale' ? 2 : 1;
      if (!info?.vehicle && state !== 'sleep' && night === Boolean(info?.nocturnal) && now > c.voiceAt && this.near(s.x, s.y, s.z, far)) {
        c.voiceAt = now + (9000 + Math.random() * 14000) * rare;
        if (c.type !== 'butterfly' && c.type !== 'firefly') this.sound.play(c.type === 'dragon' ? 'roar' : c.type);
      }
      this.onYourHead(c, s, state);
      if (c.type === 'firefly' && state === 'hand') this.onYourHand(c, s);
      this.seaSights(c, s, state, now, moving);
    }
    this.stepVolcanoFx(dt, now);
  }

  // The eruption's own show, each frame while it lasts: the fountain of lava
  // out of the crater (the whale's blowhole spout scaled up, in lava colours),
  // shaking the picture as it rumbles, and the glowing splashes cooling where
  // the bombs came down. Nothing here is in the world at all.
  stepVolcanoFx(dt, now) {
    const e = this.eruption;
    const fx = this.renderer.effects;
    const b = this.me?.body;
    if (e) {
      // The rumble: one long low shake through the island's rock.
      if (now < e.rumbleAt && now >= (e.shakeAt ?? 0)) {
        e.shakeAt = now + 400;
        const d = b ? Math.hypot(e.at[0] - b.x, e.at[2] - b.z) : 0;
        if (d < 120) this.renderer.shake(0.12 * (1 - d / 120));
      }
      // The fountain, once it has blown: drops of lava hurled up out of the
      // crater, falling back into it, as the whale's blowhole spout does only
      // far bigger.
      // Big enough to see from the far side of the island: the volcano is
      // the tallest thing there, and its crater is high over everyone.
      if (e.blowing && now >= e.spoutAt && b && Math.hypot(e.at[0] - b.x, e.at[2] - b.z) < 160) {
        e.spoutAt = now + 40;
        for (let i = 0; i < 6; i++) {
          fx.add('drop', e.at[0], e.at[1] + 0.5, e.at[2], {
            vx: (Math.random() - 0.5) * 4.5,
            vy: 15 + Math.random() * 7,
            vz: (Math.random() - 0.5) * 4.5,
            size: 1,
            life: 2.4,
            gravity: 11,
            color: LAVA_COLORS[Math.floor(Math.random() * LAVA_COLORS.length)],
          });
        }
        // The glow of the lava welling up in the crater's mouth, and a plume
        // of dark ash climbing high over the summit.
        if (now >= (e.plumeAt ?? 0)) {
          e.plumeAt = now + 150;
          fx.add('puff', e.at[0], e.at[1] + 1, e.at[2], { vy: 2, size: 3.2, life: 0.6, grow: 1, color: '#ff8a2a' });
          fx.add('puff', e.at[0] + (Math.random() - 0.5) * 2, e.at[1] + 3, e.at[2] + (Math.random() - 0.5) * 2, { vx: (Math.random() - 0.5) * 0.8, vy: 4 + Math.random() * 2, vz: (Math.random() - 0.5) * 0.8, size: 2.4, life: 4.5, grow: 1.6, drag: 0.15, color: ['#4a4450', '#5c5560', '#3a3540'][Math.floor(Math.random() * 3)] });
        }
      }
    }
    // Each splash still glowing: a low pad of lava light, cooling and fading
    // as its time runs out.
    for (const [id, s] of [...this.volcanoSplashes]) {
      if (now >= s.until) {
        this.volcanoSplashes.delete(id);
        continue;
      }
      if (now < s.next || !b || Math.hypot(s.at[0] - b.x, s.at[2] - b.z) > 120) continue;
      s.next = now + 160;
      // Orange while it is hot enough to burn (room.js stepVolcano), then
      // darkened to spent rock as it cools, so you can see which to keep off.
      fx.add('puff', s.at[0], s.at[1] + 0.3, s.at[2], { size: 2.6 * SPLASH_R, life: 0.9, grow: 0.2, color: now - s.born < SPLASH_HOT_MS ? '#ff7a26' : '#8a3b12' });
    }
  }

  // A splash where a dolphin, a penguin or a fish leaves the water or goes
  // back in, or a penguin or a seal dives; a penguin sliding on its tummy and
  // the whale's spout, which are each worth a sticker.
  seaSights(c, s, state, now, moving) {
    const fx = this.renderer.effects;
    const was = c.was;
    c.was = state;
    if ((c.type === 'penguin' || c.type === 'seal') && state === 'dive' && was === 'swim') {
      const top = this.surfaceAt(s.x, s.z);
      if (top !== null && this.near(s.x, s.y, s.z, 30)) fx.splash(s.x, top, s.z);
    }
    if (c.type === 'penguin' && state === 'slide' && was !== 'slide' && this.near(s.x, s.y, s.z, 25)) this.profile.count('slides');
    // A duck paddling along leaves a little ripple at its tail every couple
    // of seconds, spreading out and fading away behind it. Ashore, drifting
    // asleep afloat, or under the water, there is nothing: only paddling
    // actually going somewhere stirs it.
    if (c.type === 'duck' && state === 'swim' && moving && this.near(s.x, s.y, s.z, 90) && now >= (c.rippleAt ?? 0)) {
      const top = this.surfaceAt(s.x, s.z);
      if (top !== null) {
        c.rippleAt = now + 2000;
        fx.ripple(s.x - Math.sin(s.yaw) * 0.3, top + 0.02, s.z - Math.cos(s.yaw) * 0.3);
      }
    }
    if (c.type === 'dolphin' || c.type === 'penguin') {
      const top = this.surfaceAt(s.x, s.z);
      const out = top !== null && s.y > top;
      if (top !== null && c.out !== undefined && out !== c.out && this.near(s.x, s.y, s.z, 40)) {
        fx.splash(s.x, top, s.z);
        if (this.near(s.x, s.y, s.z, 20)) this.sound.play('splash');
      }
      c.out = out;
    } else if (c.type === 'fish') {
      const jumping = state === 'jump';
      const top = this.surfaceAt(s.x, s.z);
      if (jumping !== Boolean(c.jumping) && top !== null && this.near(s.x, s.y, s.z, 30)) fx.splash(s.x + Math.sin(s.yaw) * (jumping ? 0.1 : 0.9), top, s.z + Math.cos(s.yaw) * (jumping ? 0.1 : 0.9));
      c.jumping = jumping;
    } else if (c.type === 'whale') {
      const spouting = state === 'spout' || c.spoutUntil > now;
      if (spouting && !c.spouting && this.near(s.x, s.y, s.z, 50)) {
        this.sound.play('spout');
        this.profile.count('spouts');
      }
      c.spouting = spouting;
      if (spouting && now >= (c.spoutAt ?? 0) && this.near(s.x, s.y, s.z, 120)) {
        c.spoutAt = now + 50;
        // Up out of the blowhole, on top towards the front.
        const x = s.x + Math.sin(s.yaw) * 0.55;
        const z = s.z + Math.cos(s.yaw) * 0.55;
        for (let i = 0; i < 3; i++) {
          fx.add('drop', x, s.y + 0.55, z, { vx: (Math.random() - 0.5) * 1.2, vy: 5 + Math.random() * 1.8, vz: (Math.random() - 0.5) * 1.2, size: 0.17, life: 1.1, gravity: 8, color: '#e9f7ff' });
        }
      }
    }
  }

  // Water out of the elephant's trunk, ridden (jump) or petted: a thick arc of
  // big drops, blue and white like the watering can's so that it shows against
  // the sky, the grass and the elephant's own grey, coming down a few steps in
  // front of it with a splash where it lands. The drops go along with it as it
  // walks, so a ridden one does not overtake its own spray.
  spray(c, now) {
    const at = c.model.group.position;
    if (now < (c.sprayAt ?? 0) || !this.near(at.x, at.y, at.z, 60)) return;
    c.sprayAt = now + 40;
    const tip = c.model.tip?.getWorldPosition(at.clone());
    if (!tip) return;
    const last = c.sprayFrom;
    const secs = last ? (now - last.t) / 1000 : 0;
    const moving = secs > 0 && secs < 0.2;
    const mx = moving ? Math.max(-8, Math.min(8, (tip.x - last.x) / secs)) : 0;
    const mz = moving ? Math.max(-8, Math.min(8, (tip.z - last.z) / secs)) : 0;
    c.sprayFrom = { x: tip.x, z: tip.z, t: now };
    const fx = this.renderer.effects;
    const sx = Math.sin(c.model.group.rotation.y);
    const sz = Math.cos(c.model.group.rotation.y);
    for (let i = 0; i < 5; i++) {
      const out = SPRAY_OUT + (Math.random() - 0.5) * 1.1;
      fx.add('drop', tip.x, tip.y, tip.z, {
        vx: mx + sx * out + (Math.random() - 0.5) * 0.7,
        vy: SPRAY_UP + (Math.random() - 0.5) * 1.2,
        vz: mz + sz * out + (Math.random() - 0.5) * 0.7,
        size: 0.2 + Math.random() * 0.12,
        life: SPRAY_LIFE,
        gravity: SPRAY_FALL,
        color: WATER_DROPS[i % WATER_DROPS.length],
      });
    }
    // Where the middle of the arc comes down (on the water, out at sea): first
    // as if on the ground it stands on, then on the ground there. It splashes
    // there once the water gets there.
    if (now < (c.splashAt ?? 0)) return;
    c.splashAt = now + 160;
    const land = (ground) => (SPRAY_UP + Math.sqrt(SPRAY_UP * SPRAY_UP + 2 * SPRAY_FALL * Math.max(0, tip.y - ground))) / SPRAY_FALL;
    let t = land(at.y);
    let x = tip.x + (mx + sx * SPRAY_OUT) * t;
    let z = tip.z + (mz + sz * SPRAY_OUT) * t;
    const ground = this.surfaceAt(x, z) ?? this.world.top(Math.floor(x), Math.floor(z)) + 1;
    if (ground > tip.y) return;
    t = land(ground);
    if (t > SPRAY_LIFE) return;
    x = tip.x + (mx + sx * SPRAY_OUT) * t;
    z = tip.z + (mz + sz * SPRAY_OUT) * t;
    fx.splash(x, ground, z, t);
  }

  // The height of the water's surface over (x, z), or null where there is none.
  surfaceAt(x, z) {
    const w = waterColumn(this.world, x, z);
    return w ? w.top + SURFACE : null;
  }

  // A flying friend sitting on your head is worth a sticker.
  onYourHead(c, s, state) {
    const b = this.me?.body;
    if (this.perchedOn || !b || state !== 'idle' || !CRITTER_INFO[c.type]?.flies) return;
    if (Math.hypot(s.x - b.x, s.z - b.z) > 0.2 || s.y - b.y < 1.2 || s.y - b.y > 2) return;
    this.perchedOn = c.id;
    this.profile.count('perched');
    this.emit('toast', { icon: CRITTER_INFO[c.type].icon, text: `${c.name || 'A friend'} is sitting on your head!` });
  }

  // A firefly that has landed sits right on the hand, however it sways as
  // they stand, rather than where the island's last word of it was (which
  // would lag and judder behind): whose hand the one nearest to it is.
  onYourHand(c, s) {
    const at = (this.handAt ??= c.model.group.position.clone());
    let best = Infinity;
    let who = null;
    for (const p of this.players.values()) {
      const hand = p.avatar?.hands?.[1];
      if (!hand) continue;
      hand.getWorldPosition(at);
      const d = Math.hypot(at.x - s.x, at.y - s.y, at.z - s.z);
      if (d < best) {
        best = d;
        who = p;
      }
    }
    // Nobody's hand near where the island has it: left where it is.
    if (!who || best > 1) return;
    // On the back of that hand: the outside of the hand itself (the group's
    // own point is the wrist, inside the arm), however the arm sways.
    const rest = who.avatar.hands[1].userData.rest;
    if (!rest.geometry.boundingSphere) rest.geometry.computeBoundingSphere();
    const { center, radius } = rest.geometry.boundingSphere;
    rest.localToWorld(c.model.group.position.set(center.x + radius * 0.8, center.y, center.z));
    c.model.group.rotation.y = who.avatar.root.rotation.y;
  }

  // Things worth a sticker that just happen: night skies, rainbows, and a
  // night in a tent.
  observe() {
    const night = isNight(this.env.time);
    if (night && !this.seenNight) {
      this.seenNight = true;
      this.profile.count('nights');
    }
    const b = this.me.body;
    const inTent = underTent(this.world, b.x, b.y, b.z);
    if (inTent && !night && !this.toldTent) {
      this.toldTent = true;
      this.emit('toast', { icon: '⛺', text: 'A tent! Come in here at night for a camp out.' });
    }
    // Once a night: in a tent, that is a camp out.
    if (!night) this.campedOut = false;
    else if (inTent && !this.campedOut) {
      this.campedOut = true;
      this.toldTent = true;
      this.profile.count('campouts');
      this.emit('toast', { icon: '⛺', text: 'A camp out! Snug as a bug in a tent.' });
      this.renderer.effects.sparkles(b.x, b.y + 1.8, b.z, 12, ['#ffd84d', '#ffffff', '#c3a9f2']);
    }
    if (this.env.weather === 'rainbow' && !this.seenRainbow) {
      this.seenRainbow = true;
      this.profile.count('rainbows');
    }
    this.sound.setMood(night ? 'night' : 'day', this.env.weather);
  }

  close() {
    this.closed = true;
    this.renderer.free = false;
    this.link.removeEventListener('message', this.onMessage);
    this.profile.removeEventListener('change', this.onProfile);
    this.profile.removeEventListener('basket', this.onGear);
    for (const pid of [...this.pets.keys()]) this.dropPet(pid);
    for (const pid of [...this.players.keys()]) this.renderer.removeAvatar(pid);
    for (const id of [...this.critters.keys()]) this.renderer.removeCritter(id);
    for (const id of [...this.monsters.keys()]) this.renderer.removeMonster(id);
    this.clearFlung();
    this.loot.clear();
    this.portal.shut();
    this.santa.clear();
    this.santaTarget = null;
    this.renderer.clearFlags();
    this.players.clear();
    this.critters.clear();
    this.monsters.clear();
    this.arcade.clear();
    this.arcadeAt = null;
    this.arcadeTarget = null;
    this.hideseek = null;
    this.race = null;
    this.gashaAt = null;
    this.gashaTarget = null;
    this.pianoAt = null;
    this.pianoTarget = null;
    this.tvAt = null;
    this.tvTarget = null;
    this.dancing = false;
    this.danceRepeats = 0;
    this.stationAt = null;
    this.stationTarget = null;
    this.classTarget = null;
    this.stoveTarget = null;
    this.cooking = null;
    this.study = null;
    this.drawAt = null;
    this.drawTarget = null;
    this.frameAt = null;
    this.frameTarget = null;
    this.goGames.clear();
    this.goAt = null;
    this.goTarget = null;
    this.renderer.goBoards.clear();
    this.screens.clear();
    this.screenAt = null;
    this.screenTarget = null;
    this.computerAt = null;
    this.computerTarget = null;
    this.tankTarget = null;
    this.stockTarget = null;
    this.dishTarget = null;
    this.gateTarget = null;
    this.partyTarget = null;
    this.endPartySong();
    this.kitTarget = null;
    this.kitAt = null;
    this.kits.clear();
    this.bots.clear();
    this.renderer.robotKits.clear();
    this.escapeTarget = null;
    this.chestTarget = null;
    this.chestAt = null;
    this.hooping = null;
    this.hoopTarget = 0;
    this.fishing = null;
    this.fishTarget = null;
    for (const line of this.lines.values()) line.dispose();
    this.lines.clear();
    this.renderer.screens.clear();
    this.drawings.clear();
    this.renderer.drawings.clear();
    this.renderer.showPreview(null);
    this.renderer.showOutline(null);
    this.sound.setSong(null);
  }
}
