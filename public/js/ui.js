// Everything on top of the 3D view: the title screen, the toolbar and
// hotbar, the toy box, talking and emotes, name tags and speech bubbles,
// settings, stickers, the ranking, help, logging in and full screen. Big
// buttons, pictures first, few words.
import { speaking } from './boss-voice.js';
import * as B from './shared/blocks.js';
import { ARCADE_GAMES, FACES as CARD_FACES } from './shared/arcade.js';
import { BLACK, GAMES as BOARD_GAMES, gameOf, lessonsOf, NO_MOVE, placeName, WHITE } from './shared/go.js';
import { ALL_TOYS, GASHA_PRICE, MONSTER_FIGURES, MONSTER_PRICE, rarityOdds, rarityOf, TOYS, toysFound } from './shared/gashapon.js';
import { KEYS as PIANO_KEYS, noteOfKey, Recorder, SONGS, songOf } from './shared/piano.js';
import { CHANNELS, channelsWith, isDance, LIVE, nextChannel, ON_AIR } from './shared/tv.js';
import { sinceText } from './shared/screens.js';
import { FINGER_OF, KEY_ROWS, LESSONS, lessonLine, lessonOf, typingScore, WordRain } from './shared/typing.js';
import { paintScreen, TOOL_COLORS } from './render/screens.js';
import { stationId } from './shared/broadcast.js';
import { isBroadcastStation, onAirShow } from './shared/station.js';
import { LiveTv } from './tv-live.js';
import { drawShow, drawStatic } from './tv-shows.js';
import { ANIMAL_TYPES, CRITTER_INFO, headTop, VEHICLES } from './shared/critters.js';
import { FIGHT, FISH_KINDS } from './shared/fishing.js';
import { mallowState } from './shared/mallow.js';
import { ropeDue } from './shared/jump-rope.js';
import { TAMES_TO_INVITE } from './shared/dragon.js';
import { isNight } from './shared/env.js';
import { isValidCode, prettyCode } from './shared/codes.js';
import { STICKER_XP } from './shared/levels.js';
import { boardsOf } from './shared/ranking.js';
import { AUTO_TOKEN, AUTO_TOKENS_MAX, CLOTHES, canPay, diamondsIn, fixPrice, GEAR, isAimed, isBroken, levelDoes, lookWithGear, nextLevel, ownsWeapon, POTION, priceTag, SEED_PACK, seedPrice, sellPrice, statsOf, stillToFind, usesLeft, WEAPONS, WEAPONS_ABOUT, wearing, wornWeapon } from './shared/shop.js';
import { STAMPS } from './shared/stamps.js';
import { PASSWORD_MAX, PASSWORD_MIN, passwordProblem, REPORT_TEXT_MAX, TELL_US_LEVEL, USERNAME_MAX, USERNAME_MIN, usernameProblem, WISH_TEXT_MAX } from './shared/keeper.js';
import { ACCESSORIES, ANIMALS, CHAT_MAX, cleanChat, cleanIslandName, cleanLook, cleanName, EMOTES, BODIES, buildOf, FACES, FUR_COLORS, GENDERS, GROWN_UP, HAIR_COLORS, HAIRS, HATS, headOf, HEADS, heightOf, HEIGHTS, ISLAND_NAME_MAX, isPerson, isValidName, langOf, lookHair, lookIcon, lookTall, NAME_MAX, PET_COATS, petKind, PETS, petYours, PHRASES, randomPetName, SHIRT_COLORS, SKIN_TONES, STICKERS as STICKER_EMOJI, randomIslandName, randomName } from './shared/words.js';
import { lifelike } from './shared/world.js';
import { SIZES, THEMES } from './shared/worldgen.js';
import { blockPrice, friendPrice, isGrow, MANY_AT_ONCE } from './shared/grow.js';
import { COUNT_MS, lapTime, ordinal, RACE_MS } from './shared/race.js';
import { PASSCODE_LENGTH, randomPasscode } from './shared/listing.js';
import { bodyOf, maxHp } from './shared/monsters.js';
import { isBoss } from './shared/bosses.js';
import { isBeast, isMimic } from './shared/beasts.js';
import { towerTop } from './shared/defense.js';
import { OLYMPIADS, QUIZ_LEVELS, quizCoins, quizProgress, SCHOOLS } from './shared/quiz.js';
import { LEARNT_AFTER } from './shared/quizbook.js';
import { isChest } from './shared/treasure.js';
import { dropsOf, HEART_HP } from './shared/loot.js';
import { CLASS_BREAK_MS, CLASS_SIZE } from './shared/school.js';
import { COOK_BREAK_MS, cookCoins, doneness, RECIPES, recipeByKey } from './shared/cooking.js';
import { drawKitchen, KITCHEN_H, KITCHEN_W, rubPoints, VESSEL } from './render/kitchen.js';
import { Kitchen3D } from './render/kitchen3d.js';
import { robotKitDialog } from './ui-robokit.js';
import { duelCard, forgeChip, soulChestLine, soulDuelIntro, soulDuelOver, soulForge, soulLines, soulPartShow, soulSays, soulStageSoon } from './ui-souls.js';
import { tradeDone, tradeEnd, tradeNews } from './ui-trade.js';
import { goldKeyShow, resultsShow, ticketShow } from './ui-prizes.js';
import { stockDialog } from './ui-stocks.js';
import { backpackDialog } from './ui-backpack.js';
import { reindeerNews } from './ui-santa.js';
import { countPieces, pieceCards, pieceDialog, pieceLook, pieceTag, SHELF_ABOUT } from './ui-special.js';
import { SticksView } from './ui-sticks.js';
import { pickKit, redraw as snowNews, snowHint, snowOptions, snowSlots } from './ui-snow.js';
import { BY_HEART, workbookByKey, workbookProgress, WORKBOOKS } from './shared/study.js';
import { BRUSHES, COLORS as DRAW_COLORS, decodePicture, GALLERY_MAX, isBoard, isFrame, MAX_POINTS, PICTURE_H, PICTURE_W } from './shared/drawing.js';
import { paint } from './render/drawings.js';
import { MONSTER_BOOK, monsterStats } from './shared/adventure.js';
import { beatenOf, CHAPTERS, chapterOf, episodeOf, EPISODES, firstStage, introOf, stageName, ticketFits, ticketNeeded, ticketOf, ticketsHeld } from './shared/isle-story.js';
import { STAR_WORDS, STARS, starsText } from './shared/ratings.js';
import { COURAGE } from './nod/fight.js';
import { questLocked, questTags } from './isle-quests-view.js';
import { battleFound, battleStatus, battleTags } from './isle-battles-view.js';
import { caughtKey, popKey, seenKey } from './shared/stickers.js';
import { sweetOf } from './shared/sweets.js';
import { pieceOf } from './shared/special.js';
import { DISH_MAX, isDish } from './shared/dish.js';
import { isBridge } from './shared/bridges.js';
import { floorAt, isSeaArch, laneSpot, SPAN } from './shared/sea-bridges.js';
import { blockIcon } from './render/atlas.js';
import { seatOf } from './shared/seats.js';
import { shirtColor } from './render/avatar.js';
import { fullscreenMode, isFullscreen, onFullscreenChange, setFullscreen } from './fullscreen.js';
import { hairIcon } from './hair-icons.js';
import { hurried } from './hurry.js';
import { NEWS } from './news.js';
import { HILL_MODES, SNOW_TOOL, TOOLS } from './game.js';
import { MICRO_COLORS, MICRO_MODES } from './shared/micro.js';
import { MiniMap } from './minimap.js';
import { load, save } from './storage.js';
import { STICKERS } from './profile.js';
import { QUALITY_CHOICES } from './quality.js';
import { pictureFrom, recentErrors, screenshot } from './report.js';

// Adventure Isle's films seen on this device (filmDialog): each episode's
// opening and ending by their names (shared/isle-story.js EPISODES films:
// 'intro' and 'ending', 'intro2' and 'ending2'), and the start of each game
// begun ('intro@<game>.<journey>'). An episode's opening plays by itself the
// first time you come to it and at the start of each game you begin; its
// ending, once seen, can be watched again from the story. (The last few
// games' starts are kept, the films' own marks always.)
const filmsSeen = () => {
  const seen = load('isleFilms', []);
  return Array.isArray(seen) ? seen.filter((k) => typeof k === 'string') : [];
};
const seeFilm = (name) => {
  const seen = filmsSeen();
  if (seen.includes(name)) return;
  const all = [...seen, name];
  save('isleFilms', [...all.filter((k) => !k.includes('@')), ...all.filter((k) => k.includes('@')).slice(-24)]);
};

// The ideas whose answers this device has shown already (see wishAnswered).
const WISHES_SEEN_KEY = 'kidsworld.wishes-seen';
// The news of an idea, as wishesSeen keeps it: its answer, or its latest step.
export const wishKey = (w) => (w.stage && w.stage !== 'proposed' ? `${w.id}:${w.stage}` : w.id);
// An accepted idea's way into the game, step by step, and the stages
// (shared/keeper.js WISH_STAGES) each step stands for; a problem's own
// names (bugName) where they differ.
const IDEA_STEPS = [
  { icon: '📝', name: 'Read', stages: ['proposed'] },
  { icon: '👍', name: 'Picked', stages: ['approved'] },
  { icon: '🔨', name: 'Building', bugName: 'Fixing', stages: ['building', 'stuck'] },
  { icon: '🔍', name: 'Checking', stages: ['checking'] },
  { icon: '🌟', name: 'In the game', bugName: 'Fixed', stages: ['done'] },
];
const STAGE_ICON = { proposed: '📝', approved: '👍', building: '🔨', stuck: '🧩', checking: '🔍', done: '🌟', dropped: '💭' };
const STAGE_WORDS = {
  en: {
    proposed: 'A grown-up will look at it and pick which idea the helpers build next.',
    approved: 'A grown-up picked your idea! The CTB helpers will build it soon.',
    building: 'A CTB helper is building your idea right now!',
    stuck: 'The helpers got stuck building your idea. A grown-up will help them.',
    checking: 'Your idea is built! A grown-up is checking it before it goes in the game.',
    done: 'Your idea is in Kids World now! Go and find it.',
    dropped: 'Your idea was not picked this time. Thank you for it — send another!',
  },
  ko: {
    proposed: '어른이 보고 도우미들이 다음에 만들 아이디어를 골라요.',
    approved: '어른이 네 아이디어를 골랐어요! CTB 도우미들이 곧 만들 거예요.',
    building: 'CTB 도우미가 지금 네 아이디어를 만들고 있어요!',
    stuck: '도우미들이 네 아이디어를 만들다가 막혔어요. 어른이 도와줄 거예요.',
    checking: '네 아이디어가 다 만들어졌어요! 게임에 넣기 전에 어른이 확인하고 있어요.',
    done: '네 아이디어가 이제 키즈 월드에 있어요! 찾아보세요.',
    dropped: '이번에는 네 아이디어가 뽑히지 않았어요. 고마워요, 또 보내 주세요!',
  },
};
// The same for a problem a player told of (🐞), on its way to being fixed.
const BUG_STAGE_WORDS = {
  en: {
    proposed: 'A grown-up will look at it and pick what the helpers fix next.',
    approved: 'A grown-up picked your problem to fix! The CTB helpers will fix it soon.',
    building: 'A CTB helper is fixing your problem right now!',
    stuck: 'The helpers got stuck fixing your problem. A grown-up will help them.',
    checking: 'Your problem is fixed! A grown-up is checking the fix before it goes in the game.',
    done: 'Your problem is fixed in Kids World now! Thank you for finding it.',
    dropped: 'Your problem was not picked to fix this time. Thank you for telling us!',
  },
  ko: {
    proposed: '어른이 보고 도우미들이 다음에 고칠 것을 골라요.',
    approved: '어른이 네가 알려 준 문제를 고르기로 했어요! CTB 도우미들이 곧 고칠 거예요.',
    building: 'CTB 도우미가 지금 네가 알려 준 문제를 고치고 있어요!',
    stuck: '도우미들이 문제를 고치다가 막혔어요. 어른이 도와줄 거예요.',
    checking: '문제가 고쳐졌어요! 게임에 넣기 전에 어른이 확인하고 있어요.',
    done: '네가 알려 준 문제가 이제 키즈 월드에서 고쳐졌어요! 찾아 줘서 고마워요.',
    dropped: '이번에는 이 문제를 고치기로 뽑히지 않았어요. 알려 줘서 고마워요!',
  },
};
// What an accepted idea's stage means, in the language the idea was written in.
const stageWords = (w) => {
  const words = w.kind === 'bug' ? BUG_STAGE_WORDS : STAGE_WORDS;
  return (words[langOf(w.text)] ?? words.en)[w.stage || 'proposed'];
};
const $ = (id) => document.getElementById(id);

// "just now", "5 minutes ago", "on 10/3/2026".
function ago(t) {
  const minutes = Math.round((Date.now() - t) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes === 1 ? 'a minute ago' : `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`;
  return `on ${new Date(t).toLocaleDateString()}`;
}

// How a workbook is going (shared/study.js workbookProgress), in words.
const studyCount = (p) => `💡 ${p.byHeart} by heart · 📖 ${p.learning} learning · of ${p.total}`;

// A tiny element builder: h('button', { class: 'chip', onclick }, 'Hi').
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

// Line icons for what no emoji shows: full screen (corners pointing out, and
// in once the screen is full) and the Share button.
const LINE_ICONS = {
  full: '<svg class="line-icon full-icon" viewBox="0 0 24 24" aria-hidden="true"><path class="enter" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="leave" d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>',
  share: '<svg class="line-icon share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 10H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1.5M12 3v11M8.5 6.5 12 3l3.5 3.5"/></svg>',
};

function lineIcon(name) {
  const t = document.createElement('template');
  t.innerHTML = LINE_ICONS[name];
  return t.content.firstElementChild;
}

// The camera's ways of looking (render/renderer.js VIEWS), in words and pictures.
const VIEW_NAMES = { behind: 'from behind you', eyes: 'through your eyes', sky: 'from the sky' };
const VIEW_ICONS = { behind: '🧍', eyes: '👀', sky: '☁️' };
// How finished the picture is (quality.js), in words.
const QUALITY_WORDS = { auto: '✨ Auto', high: '🌟 Best', medium: '👍 Good', low: '⚡ Fast' };
const THEME_ICON = Object.fromEntries(THEMES.map((t) => [t.key, t.icon]));

// What the island rule for monsters means (shared/monsters.js).
// The bop button shows while a monster is this near.
const ATTACK_SHOW = 14;
const MONSTERS_ABOUT = 'Grumpy jelly blobs hop after you and take some of your HP (each level up gives you more of it). Jump on one to pop it, or walk right up to it and bop it three times with 👊 (X)! Watch out for big Bruisers and prickly Spikies, more of them at night. HP comes back by itself — or drink a 🧪 potion from the shop to fill it up at once.';
// What a tower defense island is (shared/defense.js).
const DEFENSE_ABOUT = 'Monsters march along a road to the Star Stone. Build towers beside it with friends, and see off every wave!';

// "a peach", "an apple".
// "an elephant", "a unicorn".
const withArticle = (word) => `${/^(?!uni)[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

// What is wrong with a new password, in a few words (see passwordProblem).
const PASSWORD_HELP = {
  short: `Make your password at least ${PASSWORD_MIN} letters or numbers long.`,
  long: `That password is very long! At most ${PASSWORD_MAX} letters or numbers, please.`,
  name: 'Pick a password that is not your username.',
};

// What is wrong with a username, in a few words (see usernameProblem).
const USERNAME_HELP = {
  short: `Make your username at least ${USERNAME_MIN} letters long.`,
  long: `That username is very long! At most ${USERNAME_MAX} letters, please.`,
  odd: 'Use only letters, numbers and signs you can see.',
};

// "3 islands, 12 stickers and 5 treasures", leaving out what there is none of.
function things({ islands, stickers, treasures }) {
  const parts = [
    islands ? `${islands} ${islands === 1 ? 'island' : 'islands'}` : '',
    stickers ? `${stickers} ${stickers === 1 ? 'sticker' : 'stickers'}` : '',
    treasures ? `${treasures} ${treasures === 1 ? 'treasure' : 'treasures'}` : '',
  ].filter(Boolean);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}

// What to tell you when the keeper could not log you in, or make your login
// (the codes of KeeperProblem), as [icon, words].
function loginTrouble(error) {
  switch (error?.code) {
    case 'wrong':
      return ['🙈', 'That username and password do not go together. Try again!'];
    case 'weak':
      return ['🙈', PASSWORD_HELP[error.problem] ?? error.message];
    case 'username':
      return ['🙈', USERNAME_HELP[error.problem] ?? error.message];
    case 'taken':
      return ['🙈', 'Someone has that username already. Try another one!'];
    case 'wait': {
      const minutes = Math.max(1, Math.ceil((error.wait ?? 600000) / 60000));
      return ['⏳', `That was a lot of tries! Wait ${minutes === 1 ? 'a minute' : `${minutes} minutes`}, then try again.`];
    }
    case 'asleep':
      return ['😴', 'The island keeper is asleep right now. Try again when it is awake!'];
    case 'refused':
      return ['🙈', 'The island keeper cannot be reached right now. Try again later.'];
    case 'gone':
      return ['🔑', 'Your login was taken away at the island keeper.'];
    case 'room':
      return ['💾', 'This browser is out of room. Ask a grown-up for help.'];
    default:
      return ['😕', error?.message && error.message !== error.code ? `The island keeper said: ${error.message}` : 'That did not work. Try again later.'];
  }
}

// What to tell you when the keeper could not show the ranking, as [icon, words].
function rankingTrouble(error) {
  // A keeper running code from before the ranking: it says so in its terminal too.
  if (error?.code === 'bad') return ['🛠️', 'The island keeper needs an update before it can show the ranking. Ask a grown-up to update it!'];
  if (error?.code === 'asleep') return ['😴', 'The island keeper is asleep right now. The ranking is there when it is awake!'];
  return loginTrouble(error);
}

// What to tell you when the keeper could not show the players, as [icon, words].
function playersTrouble(error) {
  if (error?.code === 'bad') return ['🛠️', 'The island keeper needs an update before it can show the players. Ask a grown-up to update it!'];
  if (error?.code === 'asleep') return ['😴', 'The island keeper is asleep right now. The players are here when it is awake!'];
  return loginTrouble(error);
}

// What to tell you when an invitation could not go, as [icon, words].
function inviteTrouble(error, name) {
  if (error?.code === 'away') return ['😴', `${name} is not playing right now.`];
  // The AI friend, busy on other islands or unable to reach this one: it says why.
  if (error?.code === 'friend-busy') return ['🤖', error.message || `${name} can't come right now.`];
  if (error?.code === 'wait') return ['⏳', 'Wait a little before inviting again.'];
  return playersTrouble(error);
}

// An invitation can go to the same player again this long after the last.
const INVITE_AGAIN_MS = 15000;

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

// The ranking's worlds: everyone's everywhere, and the isle's own. A world's
// boards come from ranking.js; the keeper ranks each from that world's copy
// of every player.
const RANKING_WORLDS = [
  { key: 'home', icon: '🏝️', name: 'Every island' },
  { key: 'isle', icon: '🌟', name: 'Adventure Isle' },
];

// Another player's level by their name (levels.js), wherever a list says who
// someone is — the tag over them in the world, the ranking, the players, an
// invitation, the friends on an island: it travels in their look (look.level).
// ⭐N, with the level said aloud on a hover.
export const levelTag = (look) => (look?.level ? h('span', { class: 'tag-level', title: `Level ${look.level}` }, `⭐${look.level} `) : null);


export class UI {
  constructor({ profile, isle = null, sound, atlas, input }) {
    this.home = profile;
    this.isle = isle;
    // The world you are in: your profile, or on the shared isle the isle's
    // own (see attach and detach) — its pages show that one's things.
    this.profile = profile;
    this.sound = sound;
    this.atlas = atlas;
    this.input = input;
    this.icons = new Map();
    this.game = null;
    this.tags = new Map();
    // Over Adventure Isle's camps and its boss (see adventureTags).
    this.advTags = new Map();
    // What you got for popping a monster, over where you did it (see reward).
    this.floats = new Map();
    this.floatId = 0;
    this.modalClose = null;
    $('modal-close').addEventListener('click', () => this.closeModal());
    $('modal').addEventListener('pointerdown', (e) => {
      if (e.target === $('modal')) this.closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('modal').hidden) {
        e.preventDefault();
        this.closeModal();
      }
    });
    for (const p of [profile, isle]) {
      if (!p) continue;
      p.addEventListener('sticker', (e) => {
        const s = e.detail;
        this.sound.play('sticker');
        this.toast(s.icon, `New sticker: ${s.name}!`, 'sticker');
      });
      p.addEventListener('basket', () => this.renderBasket());
      for (const type of ['count', 'change']) p.addEventListener(type, () => this.renderLevel());
      // The 🎁 Daily reward button follows your own daily, taken or merged in.
      if (p === this.home) for (const type of ['basket', 'change']) p.addEventListener(type, () => this.renderDaily());
      p.addEventListener('level', (e) => this.levelUp(e.detail.level));
    }
    this.renderLevel();
    this.minimap = new MiniMap($('minimap').querySelector('canvas'), atlas);
    $('minimap').addEventListener('click', () => this.mapDialog());
    this.fullMode = fullscreenMode();
    $('btn-fullscreen').prepend(lineIcon('full'));
    $('btn-fullscreen-hud').append(lineIcon('full'));
    $('btn-fullscreen').onclick = $('btn-fullscreen-hud').onclick = () => this.toggleFullscreen();
    onFullscreenChange(() => this.renderFullscreen());
    this.renderFullscreen();
    // On narrow screens a connection message has a spot of its own where the
    // toasts start, and they make room for it (see .status in the stylesheet).
    new ResizeObserver(() => {
      const h = $('status').offsetHeight;
      document.documentElement.style.setProperty('--status-room', h ? `${h + 8}px` : '0px');
    }).observe($('status'));
    // On upright touch screens the touch buttons and the thumbstick, and on
    // narrow computer screens the talk buttons, stand on the hotbar and the
    // basket over it, which grows a row at a time as it fills (see
    // #touch-buttons and #talk in the stylesheet).
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--bottom-height', `${$('bottom').offsetHeight}px`);
    }).observe($('bottom'));
    new ResizeObserver(() => this.fitFriends()).observe($('friends'));
    // Chat lines keep to the room the stylesheet gives the chat log between
    // the buttons above and below it, which changes with them: a line that no
    // longer fits whole goes, and as the newest is at the bottom, the oldest go
    // first (see .chatlog in the stylesheet). Not a ResizeObserver on the log:
    // the room changes with --bottom-height and --status-room, after the two
    // observers above have reported, too late in the frame for it to report
    // too, and the browser raises a loop error instead.
    this.chatRoom = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.intersectionRatio < 0.99) e.target.remove();
      },
      { root: $('chatlog'), threshold: [0.99, 1] },
    );
  }

  // ------------------------------------------------ icons

  icon(id) {
    // (On a Real Island, a photo of the real thing.)
    const real = lifelike(this.handlers.theme?.());
    const key = real ? `real ${id}` : id;
    let entry = this.icons.get(key);
    if (!entry) {
      entry = { url: null, promise: this.sweetIcon(id) ?? this.pieceIcon(id) ?? (real ? this.realIcon(id) : null) ?? blockIcon(this.atlas, id, 64) };
      entry.promise.then((url) => (entry.url = url));
      this.icons.set(key, entry);
    }
    return entry;
  }

  // What a Real Island makes of a block, a moment later: the renderer builds
  // it and takes its picture (Renderer.portrait), furniture from its front.
  realIcon(id) {
    if (!this.handlers.portrait) return null;
    const turn = B.BLOCKS[id].front === undefined ? -0.6 : Math.PI - 0.6;
    return new Promise((resolve) => this.drawPic({ look: null, options: { block: id, turn, size: 128 }, done: (src) => resolve(src ?? blockIcon(this.atlas, id, 64)) }));
  }

  // A real sweet's, or real food's or a kitchen thing's, is a picture of the
  // thing itself, as the renderer draws it (Renderer.portrait), a moment later:
  // it is baked first (render/sweets/oven.js). null for any other block.
  sweetIcon(id) {
    const sweet = sweetOf(id);
    if (!sweet || !this.handlers.portrait) return null;
    return new Promise((resolve) => this.drawPic({ look: null, options: { sweet, turn: 0.4, size: 128 }, done: (src) => resolve(src ?? blockIcon(this.atlas, id, 64)) }));
  }

  // And so is a special brick's, or a dreamcatcher's (ui-special.js).
  pieceIcon(id) {
    if (!pieceOf(id) || !this.handlers.portrait) return null;
    return new Promise((resolve) => this.drawPic({ look: null, options: { ...pieceLook(id), size: 128 }, done: (src) => resolve(src ?? blockIcon(this.atlas, id, 64)) }));
  }

  img(id, alt = '') {
    const el = h('img', { alt, draggable: false, class: sweetOf(id) || pieceOf(id) ? `treat${pieceOf(id).startsWith('dream') ? ' dream' : ''}` : undefined });
    const entry = this.icon(id);
    if (entry.url) el.src = entry.url;
    else entry.promise.then((url) => (el.src = url));
    return el;
  }

  // ------------------------------------------------ bits and pieces

  // Steps the camera on: from behind you, through your eyes, from the sky.
  nextView() {
    const name = this.game.renderer.nextView();
    this.toast('🎥', `Looking ${VIEW_NAMES[name]}`);
  }

  toast(icon, text, kind = '') {
    // (What is won by a show over everything waits till it has been seen: ui-souls.js.)
    if (this.soulScreen && !this.soulScreen.told && kind.includes('sticker')) {
      this.soulScreen.later.push([icon, text, kind]);
      return;
    }
    const el = h('div', { class: `toast ${kind}` }, h('span', { class: 'icon' }, icon), h('span', {}, text));
    el.told = { what: [icon, text, kind], at: performance.now(), turn: this.turn() };
    $('toasts').append(el);
    while ($('toasts').children.length > 4) $('toasts').firstElementChild.remove();
    setTimeout(() => el.remove(), 4100);
  }

  // The page's turn at work now (one event handled, one frame drawn): the
  // same object till it is over. What came up in the same turn came of the
  // same thing, however long a busy machine took over it (ui-souls.js: a
  // sticker won by what a show shows is told of over it).
  turn() {
    if (!this.turnNow) {
      this.turnNow = {};
      queueMicrotask(() => (this.turnNow = null));
    }
    return this.turnNow;
  }

  // A reward for something you did, over where you did it: a popped
  // monster's XP (game.js popped). A pill of what you got rises away from
  // the spot and fades (frame keeps it over the place as you look about),
  // and the ⭐ ring on the Stickers button pings, the XP going in: what the
  // ring says and what the pill says are the same thing.
  // What a blow says as it lands (game.js strike): the word popping out over
  // what it hit, from the third in a row how many in a row, and gone in a blink.
  // A critical hit's (crit) is on a golden starburst, and stays a little longer.
  // end: THE END, written by Fable on a monster it finished off (game.js theEnd).
  hitWord({ x, y, z, top, text, color, big, chain, up = null, crit = false, end = false }) {
    if (![x, y, z].every(Number.isFinite)) return;
    const tilt = (Math.random() < 0.5 ? -1 : 1) * (end ? 1 + Math.random() * 3 : crit ? 3 + Math.random() * 4 : 4 + Math.random() * 9);
    const el = h('div', { class: `float-hit${big ? ' finish' : ''}${crit ? ' crit' : ''}${end ? ' end' : ''}`, style: `--c:${color};--tilt:${tilt.toFixed(1)}deg` }, h('span', {}, text, chain >= 3 ? h('small', {}, `×${chain}`) : ''));
    this.addFloat(el, { x, y, z, secs: up ? 0.85 : end ? 0.95 : crit ? 0.8 : 0.62, lift: top + 0.72, rise: end ? 0.5 : 0.8, ...(up ? { up: { ...up } } : {}) });
  }

  // How many hearts it took off (off the island's own word), beside the word:
  // bigger and on a starburst of its own, a critical hit's.
  hitNumber({ x, y, z, n, crit = false }) {
    if (![x, y, z, n].every(Number.isFinite)) return;
    const el = h('div', { class: `float-hit num${crit ? ' crit' : ''}`, style: `--tilt:${(Math.random() * 10 - 5).toFixed(1)}deg` }, h('span', {}, `−${n}`));
    this.addFloat(el, { x, y, z, secs: crit ? 0.85 : 0.7, lift: 0.35, rise: 0.8, side: 46 + Math.random() * 14 });
  }

  // Lines rushing in towards a big blow from all round the screen, a moment.
  hitLines({ x, y, z }) {
    const scr = this.game.renderer.project(x, y, z);
    if (!scr.visible) return;
    if (!this.linesEl?.isConnected) this.linesEl = $('overlays').appendChild(h('div', { class: 'hit-lines' }));
    const el = this.linesEl;
    el.style.setProperty('--x', `${Math.round(scr.x)}px`);
    el.style.setProperty('--y', `${Math.round(scr.y)}px`);
    el.style.setProperty('--turn', `${Math.round(Math.random() * 360)}deg`);
    el.classList.remove('on');
    // So one still going starts over.
    void el.offsetWidth;
    el.classList.add('on');
  }

  addFloat(el, f) {
    $('overlays').append(el);
    this.floats.set(`float-${this.floatId++}`, { ...f, at: performance.now(), el });
    while (this.floats.size > 12) {
      const oldest = this.floats.keys().next().value;
      this.floats.get(oldest).el.remove();
      this.floats.delete(oldest);
    }
  }

  reward({ x, y, z, xp }) {
    if (![x, y, z, xp].every(Number.isFinite) || xp <= 0) return;
    const el = h('div', { class: 'float-reward', title: `${xp} XP toward your next level` }, h('span', {}, `⭐ +${xp}`));
    this.addFloat(el, { x, y, z });
    const button = $('btn-stickers-hud');
    button.classList.remove('gain');
    // So a pulse still going round again starts over.
    void button.offsetWidth;
    button.classList.add('gain');
    clearTimeout(this.gainTimer);
    this.gainTimer = setTimeout(() => button.classList.remove('gain'), 700);
  }

  // Something a popped monster dropped, come to you (game.js lootShown): a
  // pill over your head of what it was, a run of them adding up in the same
  // one (+7 🪙), and for coins your purse by your HP, counting up to all you
  // have now.
  lootGained({ k, n, friend = '' }) {
    const g = this.game;
    const b = g?.me?.body;
    if (!b || !(n > 0)) return;
    const coins = k === 'coin' || k === 'bag' || k === 'present';
    // (A jewel as the basket shows it.)
    const jewel = B.COLLECTABLES.find((c) => c.key === k && !coins);
    const icon = coins ? '🪙' : k === 'heart' ? '❤️' : k === 'potion' ? '🧪' : jewel ? `img:${k}` : '✨';
    const amount = k === 'heart' ? n * HEART_HP : n;
    const now = performance.now();
    // (One pill for each kind of thing, a run of it adding up in it; another
    // kind's goes over the ones still showing.)
    this.lootPills = new Map([...(this.lootPills ?? [])].filter(([, p]) => p.el.isConnected && now - p.at < 1500));
    const last = this.lootPills.get(icon);
    const up = g.nod ? g.nod.w.up : null;
    const at = up ? { x: b.x + up.x * 1.3, y: b.y + up.y * 1.3, z: b.z + up.z * 1.3, up: { ...up } } : { x: b.x, y: b.y + 1.3, z: b.z };
    if (last && now - last.at < 1100) {
      last.n += amount;
      last.at = now;
      last.count.textContent = ` +${last.n.toLocaleString()}`;
      const f = this.floats.get(last.key);
      if (f) Object.assign(f, at, { at: now });
      last.text.classList.remove('bump');
      void last.text.offsetWidth;
      last.text.classList.add('bump');
    } else {
      const count = h('b', {}, ` +${amount.toLocaleString()}`);
      const text = h('span', {}, jewel ? this.img(jewel.item, jewel.name) : icon, count);
      const el = h('div', { class: `float-reward float-loot ${coins ? 'coins' : k}`, title: friend ? `Picked up by ${friend}` : '' }, text);
      this.addFloat(el, { ...at, secs: 1.5, lift: 0.5 + 0.42 * this.lootPills.size, rise: 0.9 });
      this.lootPills.set(icon, { el, text, count, n: amount, at: now, key: `float-${this.floatId - 1}` });
    }
    if (coins) this.renderPurse(true);
  }

  // A word over something, rising and fading: the bricks a marching monster
  // was worth (game.js bricksOut).
  lootFloat({ x, y, z, text, kind = '' }) {
    if (![x, y, z].every(Number.isFinite)) return;
    this.addFloat(h('div', { class: `float-reward float-loot ${kind}` }, h('span', {}, text)), { x, y, z, secs: 1.3, lift: 0.3, rise: 1 });
  }

  // Your purse by your HP, a few seconds after coins come in, counting up
  // from what it said to what you have now (come: coins just came).
  renderPurse(come = false) {
    const el = $('purse');
    if (!el) return;
    const coins = this.profile?.data.coins ?? 0;
    if (come) {
      clearTimeout(this.purseTimer);
      this.purseTimer = setTimeout(() => {
        el.hidden = true;
        this.purseShown = null;
      }, 4000);
      const from = this.purseShown ?? Math.max(0, coins - 1);
      this.purseShown = from;
      el.hidden = false;
      el.classList.remove('gain');
      void el.offsetWidth;
      el.classList.add('gain');
      const t0 = performance.now();
      cancelAnimationFrame(this.purseFrame);
      const count = () => {
        const k = Math.min(1, (performance.now() - t0) / 500);
        const now = Math.round(from + (coins - from) * (1 - (1 - k) ** 3));
        el.textContent = `🪙 ${now.toLocaleString()}`;
        el.setAttribute('aria-label', `${coins.toLocaleString()} coins`);
        this.purseShown = now;
        if (k < 1 && !el.hidden) this.purseFrame = requestAnimationFrame(count);
      };
      count();
    }
  }

  loading(text, onCancel = null) {
    $('loading').hidden = false;
    $('loading-text').textContent = text;
    const cancel = $('loading-cancel');
    cancel.hidden = !onCancel;
    cancel.onclick = onCancel;
  }

  hideLoading() {
    $('loading').hidden = true;
  }

  // ------------------------------------------------ dialogs

  // pose: you are choosing how you look, so on a narrow screen everything
  // else makes way for you above the dialog.
  // fills: what the dialog shows comes in after it opens (from the island
  // keeper), so it opens from the top and grows downward: the tabs and
  // buttons above stay where a finger is about to tap them.
  // stage: it is nothing but what lies over a picture of its own, drawn all
  // over the screen in the island's place (ui-sticks.js).
  openModal(build, { narrow = false, onClose = null, seeThrough = false, pose = false, fills = false, film = false, stage = false } = {}) {
    // Opening a dialog over another closes that one first, so what it changed
    // goes back: the camera that turned to you, the big map being drawn. Before
    // building, as the new dialog may set the same things up again.
    const replaced = this.modalClose;
    this.modalClose = null;
    replaced?.();
    const body = $('modal-body');
    body.replaceChildren();
    build(body);
    const panel = $('modal').querySelector('.panel');
    panel.classList.toggle('narrow', narrow);
    panel.classList.toggle('fills', fills);
    $('modal').classList.toggle('see-through', seeThrough);
    $('modal').classList.toggle('film', film);
    $('modal').classList.toggle('stage', stage);
    document.body.classList.toggle('posing', pose);
    document.body.classList.toggle('staging', stage);
    $('modal').hidden = false;
    this.modalClose = onClose;
    this.input.enabled = false;
    this.input.releaseAll();
    if (this.game) this.game.uiBlocking = true;
    this.sound.play('open');
  }

  closeModal() {
    if ($('modal').hidden) return;
    $('modal').hidden = true;
    document.body.classList.remove('posing', 'staging');
    const fn = this.modalClose;
    this.modalClose = null;
    this.input.enabled = Boolean(this.game) && !this.soulScreen;
    if (this.game) this.game.uiBlocking = Boolean(this.soulScreen);
    this.sound.play('close');
    fn?.();
  }

  // A window that came by itself between one thing and the next on Adventure
  // Isle, for the automatic mode to close once there has been time to read it
  // (auto/pilot.js): 'show', 'rate' or 'story'; null for any other, or none.
  get passing() {
    if (this.soulScreen) return this.soulScreen.passing && this.soulScreen.told ? 'show' : null;
    if ($('modal').hidden) return null;
    return this.rateOpen ? 'rate' : this.storyTold ? 'story' : null;
  }

  pass() {
    if (this.soulScreen) this.soulScreen.buttons.firstElementChild?.click();
    else this.closeModal();
  }

  // (A show over everything, a soul weapon's or a prize's, is as good as one:
  // ui-souls.js, ui-prizes.js.)
  get modalOpen() {
    return !$('modal').hidden || Boolean(this.soulScreen);
  }

  // Puts the focus in a dialog's first box a moment after it opens, unless a
  // box in it has the focus already. On a busy device that moment can come
  // late, after another box was picked and typing in it had begun, and the
  // rest of what was typed went into the first box: a password into the
  // username, the numbers of a code into the one already filled.
  focusSoon(box, ms) {
    setTimeout(() => {
      if (!$('modal-body').contains(document.activeElement)) box?.focus();
    }, ms);
  }

  // ------------------------------------------------ title screen

  showTitle(handlers) {
    this.handlers = handlers;
    $('title').hidden = false;
    $('hud').hidden = true;
    this.renderMe();
    this.renderLogin();
    this.renderDaily();
    // The shared isle (server/adventure.js): its own way in, where the list
    // of open islands is — the dedicated server's, or a keeper's.
    this.renderIsle();
    $('btn-isle').onclick = () => handlers.sharedIsle?.();
    $('mode-build').onclick = () => this.setTitleWorld('home');
    $('mode-adventure').onclick = () => this.setTitleWorld('isle');
    $('mode-ctb').onclick = () => this.setTitleWorld('ctb');
    $('btn-ctb').onclick = () => handlers.ctb?.();
    $('btn-new').onclick = () => this.newIslandDialog();
    $('btn-visit').onclick = () => this.visitDialog();
    $('btn-mine').onclick = () => this.myIslandsDialog();
    $('btn-me').onclick = () => this.meDialog();
    $('btn-pet').onclick = () => this.petDialog();
    $('btn-login').onclick = () => (handlers.login.who() ? this.myLoginDialog() : this.loginDialog());
    $('gate-login').onclick = () => this.loginDialog();
    $('gate-make').onclick = () => this.makeLoginDialog();
    $('btn-stickers').onclick = $('btn-level').onclick = () => this.stickersDialog();
    $('btn-shop').onclick = () => this.shopDialog();
    $('btn-backpack').onclick = () => this.backpackDialog();
    $('btn-daily').onclick = () => this.dailyDialog();
    $('btn-ranking').onclick = () => this.rankingDialog(this.profile === this.isle ? 'isle' : 'home');
    $('btn-players').onclick = () => this.playersDialog();
    $('btn-help').onclick = () => this.helpDialog();
    $('btn-news').onclick = () => this.newsDialog();
    $('btn-feedback').onclick = () => this.feedbackDialog();
    $('btn-sound').onclick = () => this.soundDialog();
  }

  hideTitle() {
    $('title').hidden = true;
  }

  renderMe() {
    $('me-name').textContent = `Hi, ${this.profile.name}!`;
  }

  // The 🎁 Daily reward button on the title screen: your own (never the
  // isle's own world of you), saying when today's is waiting.
  renderDaily() {
    const button = $('btn-daily');
    const got = this.home.dailyReward;
    button.textContent = got ? '🎁 Daily reward' : '🎁 Come back tomorrow';
    button.title = got ? `Your daily reward is waiting: 🪙 ${got.coins} coins!` : 'You have your daily reward for today. Come back tomorrow!';
    button.classList.toggle('ready', Boolean(got));
  }

  // Your 🎁 daily reward (shared/daily.js): what today's is, and a button to
  // take it.
  dailyDialog() {
    const p = this.home;
    this.openModal(
      (root) => {
        const draw = () => {
          const got = p.dailyReward;
          root.replaceChildren(
            h('div', { class: 'dialog-head' }, h('h2', {}, '🎁 Daily reward')),
            got
              ? h('p', { class: 'daily-take' }, got.run > 1 ? `Day ${got.run} in a row! ` : 'Your first day! ', 'Today’s reward is ', h('b', {}, `🪙 ${got.coins} coins`), got.bonus ? ` — your 🎁 bonus for a whole week in a row is in there!` : '.')
              : h('p', { class: 'daily-take' }, 'You have your reward for today. Come back tomorrow for more!'),
            h('p', { class: 'muted' }, 'Come back every day for 🪙 coins: 10 to start with, 2 more for each day in a row (up to 20), and every seventh day in a row a 🎁 bonus of 30 more. Miss a day, and it starts again from 10.'),
            got
              ? h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'big green', type: 'button', onclick: claim }, `🎁 Take 🪙 ${got.coins}`))
              : null,
          );
        };
        const claim = () => {
          const got = p.claimDaily();
          if (!got) return draw();
          this.sound.play('fanfare');
          this.toast('🎁', `Daily reward: 🪙 ${got.coins} coins!${got.bonus ? ' With your week’s bonus!' : ''}`);
          this.renderDaily();
          draw();
        };
        draw();
      },
      { narrow: true },
    );
  }

  // Your level and XP (levels.js): on the title screen, and on an island on
  // the ⭐ Stickers button, with a ring round it filling up to the next level.
  renderLevel() {
    const { xp, level, into, need } = this.profile.progress;
    const key = `${xp}|${level}`;
    if (this.levelKey === key) return;
    this.levelKey = key;
    const label = need ? `Level ${level}: ${into.toLocaleString()} of ${need.toLocaleString()} XP to level ${level + 1}` : `Level ${level}, the top level!`;
    const chip = $('btn-level');
    chip.textContent = `⭐ Level ${level}`;
    chip.title = label;
    const button = $('btn-stickers-hud');
    $('level-pip').textContent = String(level);
    button.style.setProperty('--xp', `${need ? Math.floor((100 * into) / need) : 100}%`);
    button.title = label;
    button.setAttribute('aria-label', `Stickers. ${label}`);
  }

  // Up a level: a fanfare (with the HP it brings), and sparkles round you on an island.
  levelUp(level) {
    this.sound.play('levelup');
    this.toast('🎉', `Level up! You are level ${level}! Max HP ${maxHp(level)}!`, 'sticker level-up');
    const me = this.game?.me?.body;
    if (me) {
      const fx = this.game.renderer.effects;
      fx.sparkles(me.x, me.y + 1, me.z, 30, ['#ffd84d', '#ffffff', '#ff8fa3', '#9fe8ff']);
      fx.firework(me.x, me.y + 4, me.z);
    }
  }

  // The 🔑 by your name: there when there is a keeper to log in at, and
  // always while logged in, so a device without one can still log out. The
  // 🏆 Ranking and 👫 Players, kept by the keeper too, are there with one.
  renderLogin() {
    const login = this.handlers?.login;
    const chip = $('btn-login');
    chip.hidden = !login?.available() && !login?.who();
    chip.textContent = login?.who() ? '🔑 My login' : '🔑 Log in';
    chip.classList.toggle('on', Boolean(login?.who()));
    $('btn-ranking').hidden = !login?.available();
    $('btn-players').hidden = !login?.available();
    // Nobody plays without a login: until you log in (or make one), the
    // title screen has only the way to, and says so while there is no
    // keeper to log in at.
    this.renderFeedback();
    const gated = Boolean(login?.required?.());
    $('title').classList.toggle('gated', gated);
    $('login-gate').hidden = !gated;
    $('gate-away').hidden = !gated || Boolean(login?.available());
    for (const id of ['gate-login', 'gate-make']) $(id).disabled = !login?.available();
  }

  // The 🌟 shared isle's own way in, there wherever the list of open
  // islands is: the dedicated server's own list, or a keeper's.
  renderIsle() {
    this.renderTitleWorld();
  }

  // 🧱 Build, ⚔️ Adventure or 🏢 CTB on the title screen: two worlds of you,
  // kept apart, and the CTB island. Build is your islands and your friends',
  // with your level, stickers, shop and ranking; Adventure is the shared
  // isle, with its own. Adventure is there once the isle is (where the list
  // of open islands is) or you have been on it, CTB where the list is;
  // remembered on this device, and the world you last played in.
  hasIsleWorld() {
    return Boolean(this.isle) && (Boolean(this.handlers?.listAvailable?.()) || this.isle.progress.xp > 0);
  }

  setTitleWorld(world) {
    this.titleWorld = ['isle', 'ctb'].includes(world) ? world : 'home';
    save('titleWorld', this.titleWorld);
    this.renderTitleWorld();
  }

  renderTitleWorld() {
    this.titleWorld ??= ['isle', 'ctb'].includes(load('titleWorld', 'home')) ? load('titleWorld', 'home') : 'home';
    const list = Boolean(this.handlers?.listAvailable?.());
    const can = this.hasIsleWorld();
    const isle = can && this.titleWorld === 'isle';
    const ctb = list && this.titleWorld === 'ctb';
    $('mode-switch').hidden = !can && !list;
    $('mode-adventure').hidden = !can;
    $('mode-ctb').hidden = !list;
    for (const [id, on] of [['mode-build', !isle && !ctb], ['mode-adventure', isle], ['mode-ctb', ctb]]) {
      $(id).classList.toggle('on', on);
      $(id).setAttribute('aria-selected', String(on));
    }
    $('btn-isle').hidden = !isle || !list;
    $('isle-away').hidden = !isle || list;
    $('btn-ctb').hidden = !ctb;
    for (const id of ['btn-new', 'btn-visit', 'btn-mine']) $(id).hidden = isle || ctb;
    $('tagline').textContent = isle ? 'Free Adventure Isle from grumpy monsters together!' : ctb ? 'Visit CTB’s helpers at their desks, making Kids World better!' : 'Build a happy island with your friends!';
    // At the title, the pages show the world picked (on an island, the one you are in).
    const p = isle ? this.isle : this.home;
    if (!this.game && p !== this.profile) {
      this.profile = p;
      this.levelKey = '';
      this.renderLevel();
      // You on the title, dressed in that world's gear.
      this.handlers?.lookChanged?.();
    }
  }

  // The island's name: typed, or rolled with 🎲 for its kind (rolled again
  // when another kind is picked, unless changed), and never one of your own
  // islands' nor an open island's. Your first island is free; each after it
  // costs coins (profile.js islandPrice).
  newIslandDialog() {
    let theme = 'sunny';
    let size = SIZES[0].key;
    let rolled = '';
    let online = true;
    let monsters = false;
    let defense = false;
    const p = this.home;
    const price = p.islandPrice(this.handlers.islands().length);
    this.openModal((root) => {
      const nameBox = h('input', { type: 'text', class: 'text-input name-input', placeholder: 'Type a name, or roll one 🎲', maxLength: ISLAND_NAME_MAX * 2, autocomplete: 'off', 'aria-label': 'Island name' });
      nameBox.spellcheck = false;
      const note = h('p', { class: 'login-note warn island-name-note', hidden: true });
      const say = (text) => {
        note.textContent = text;
        note.hidden = !text;
      };
      nameBox.addEventListener('input', () => say(''));
      const roll = (anew) => {
        if (!anew && (!rolled || nameBox.value !== rolled)) return;
        rolled = randomIslandName(theme, Math.random, this.handlers.islands().map((i) => i.name));
        nameBox.value = rolled;
        say('');
      };
      const grid = h('div', { class: 'grid wide' });
      // A Grow Island starts as open sea whatever its size, and has no
      // monsters' road to build (shared/grow.js): no size or tower defense for it.
      const sizeHead = h('h3', {}, 'How big?');
      const defenseRow = h('div', { class: 'setting' });
      const draw = () => {
        sizeHead.hidden = theme === 'grow';
        sizes.hidden = theme === 'grow';
        // (Nor has a Dragon Race Island, all cliffs and stairs, or a Real
        // Snow Island, where a road would be snowed under.)
        defenseRow.hidden = theme === 'grow' || theme === 'skyrace' || theme === 'realsnow';
        grid.replaceChildren(
          ...THEMES.map((t) =>
            h(
              'button',
              {
                class: `choice big-choice${t.key === theme ? ' on' : ''}`,
                type: 'button',
                onclick: () => {
                  theme = t.key;
                  roll(false);
                  this.sound.play('ui');
                  draw();
                },
              },
              h('span', { class: 'emoji' }, t.icon),
              h('b', {}, t.name),
              h('small', {}, t.blurb),
            ),
          ),
        );
      };
      const sizes = h('div', { class: 'grid sizes' });
      draw();
      const drawSizes = () => {
        sizes.replaceChildren(
          ...SIZES.map((s) =>
            h(
              'button',
              {
                class: `choice${s.key === size ? ' on' : ''}`,
                type: 'button',
                'aria-pressed': String(s.key === size),
                onclick: () => {
                  size = s.key;
                  this.sound.play('ui');
                  drawSizes();
                },
              },
              h('span', { class: 'emoji' }, s.icon),
              h('b', {}, s.name),
              h('small', {}, s.blurb),
            ),
          ),
        );
      };
      drawSizes();
      const sw = h('button', { class: 'switch on', type: 'button', 'aria-label': 'Friends can visit', role: 'switch', 'aria-checked': 'true' });
      sw.onclick = () => {
        online = !online;
        sw.classList.toggle('on', online);
        sw.setAttribute('aria-checked', String(online));
        this.sound.play('ui');
      };
      const monsterSw = h('button', { class: 'switch', type: 'button', 'aria-label': 'Monsters', role: 'switch', 'aria-checked': 'false' });
      monsterSw.onclick = () => {
        monsters = !monsters;
        monsterSw.classList.toggle('on', monsters);
        monsterSw.setAttribute('aria-checked', String(monsters));
        this.sound.play('ui');
      };
      const defenseSw = h('button', { class: 'switch', type: 'button', 'aria-label': 'Tower defense', role: 'switch', 'aria-checked': 'false' });
      defenseSw.onclick = () => {
        defense = !defense;
        defenseSw.classList.toggle('on', defense);
        defenseSw.setAttribute('aria-checked', String(defense));
        this.sound.play('ui');
      };
      root.append(
        h('h2', {}, '🏝️ Make an island'),
        h('h3', {}, 'What kind of island?'),
        grid,
        sizeHead,
        sizes,
        h('h3', {}, 'Its name'),
        h(
          'div',
          { class: 'row name-row' },
          nameBox,
          h(
            'button',
            {
              class: 'chip',
              type: 'button',
              onclick: () => {
                roll(true);
                this.sound.play('ui');
              },
            },
            '🎲 New name',
          ),
        ),
        h('div', { class: 'setting' }, h('div', {}, h('b', {}, 'Friends can visit'), h('div', { class: 'muted' }, 'Friends join with your island code. Turn off to play alone.')), sw),
        (defenseRow.append(h('div', {}, h('b', {}, '🗼 Tower defense'), h('div', { class: 'muted' }, DEFENSE_ABOUT)), defenseSw), defenseRow),
        h('div', { class: 'setting' }, h('div', {}, h('b', {}, '👾 Monsters'), h('div', { class: 'muted' }, MONSTERS_ABOUT)), monsterSw),
        price ? h('p', { class: 'muted island-price' }, `A new island costs 🪙 ${price}. You have 🪙 ${p.data.coins.toLocaleString()}.`) : h('p', { class: 'muted island-price' }, '🎁 Your first island is free!'),
        note,
        h(
          'button',
          {
            class: 'big green',
            type: 'button',
            style: 'margin-top:14px',
            onclick: async (e) => {
              const name = cleanIslandName(nameBox.value);
              if (!name) {
                say(nameBox.value.trim() ? 'That is no name for an island. Try another!' : 'Give your island a name, or roll one with 🎲.');
                nameBox.focus();
                return;
              }
              const button = e.currentTarget;
              button.disabled = true;
              const taken = await this.islandNameTaken(name);
              button.disabled = false;
              if (taken) {
                say(`${taken === 'mine' ? 'One of your islands' : 'An open island'} is called “${name}” already. Pick another name!`);
                nameBox.focus();
                return;
              }
              if (p.data.coins < price) {
                say(`You need 🪙 ${price} for a new island, and have 🪙 ${p.data.coins.toLocaleString()}. Sell things in the shop for more!`);
                return;
              }
              if (!note.isConnected || !p.payForIsland(this.handlers.islands().length)) return;
              this.closeModal();
              this.handlers.make({ theme, size, name, online, defense, settings: monsters ? { monsters: true } : null });
            },
          },
          '✨ Make it!',
        ),
      );
    });
  }

  // Whether name is taken: 'mine' by one of your islands, 'open' by an
  // island on the list of open ones (when that list answers soon), or ''.
  async islandNameTaken(name) {
    const same = (other) => typeof other === 'string' && other.toLocaleLowerCase() === name.toLocaleLowerCase();
    if (this.handlers.islands().some((i) => same(i.name))) return 'mine';
    if (!this.handlers.listAvailable?.()) return '';
    const open = await Promise.race([this.handlers.openIslands().catch(() => []), new Promise((done) => setTimeout(() => done([]), 3000))]);
    return open.some((i) => same(i.name)) ? 'open' : '';
  }

  // count boxes of one digit each, like an island code: typing moves on to
  // the next, Backspace back, and a pasted number fills them all. done():
  // Enter in any of them. Returns { row, boxes, value() }.
  digitBoxes(count, prefill, done, label = 'Digit') {
    const boxes = [];
    const row = h('div', { class: 'code-input' });
    for (let i = 0; i < count; i++) {
      const box = h('input', { inputmode: 'numeric', maxlength: 1, pattern: '[0-9]*', autocomplete: 'off', 'aria-label': `${label} ${i + 1}` });
      box.value = prefill[i] ?? '';
      box.addEventListener('input', () => {
        const digits = box.value.replace(/\D/g, '');
        if (digits.length > 1) {
          // Pasted a whole code.
          digits
            .slice(0, count - i)
            .split('')
            .forEach((d, k) => (boxes[i + k].value = d));
          boxes[Math.min(count - 1, i + digits.length)].focus();
          return;
        }
        box.value = digits;
        if (digits && i < count - 1) boxes[i + 1].focus();
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
        if (e.key === 'Enter') done();
      });
      boxes.push(box);
      row.append(box);
    }
    return { row, boxes, value: () => boxes.map((b) => b.value).join('') };
  }

  // Type a code, or pick an island from the list of open islands, which
  // keeps up with them while the dialog is open.
  visitDialog(prefill = '') {
    this.openModal(
      (root) => {
        const go = () => {
          const code = digits.value();
          if (code.length !== 6) {
            this.sound.play('no');
            digits.boxes.find((b) => !b.value)?.focus();
            return;
          }
          this.closeModal();
          this.handlers.visit(code);
        };
        const digits = this.digitBoxes(6, prefill, go);
        root.append(
          h('h2', {}, '✈️ Visit a friend'),
          h('p', {}, 'Type the island code your friend gives you.'),
          digits.row,
          h('button', { class: 'big blue', type: 'button', onclick: go }, '🛶 Let’s go!'),
          h('p', { class: 'muted', style: 'margin-top:12px' }, 'Your friend finds the code at the top of their screen.'),
        );
        if (this.handlers.listAvailable?.()) root.append(this.openIslandList());
        this.focusSoon(digits.boxes[prefill.length >= 6 ? 5 : prefill.length], 50);
      },
      { narrow: true },
    );
  }

  // 🌍 Islands open now: anyone's island that friends can visit, the busiest
  // first, asked for again every few seconds while it is on screen. The CTB
  // island is not among them: it has 🏢 CTB on the title screen.
  openIslandList() {
    const note = h('p', { class: 'muted open-note' }, '🔄 Looking for islands…');
    const list = h('div', { class: 'island-list open-islands' });
    const section = h('div', { class: 'open-section' }, h('h3', {}, '🌍 Islands open now'), note, list);
    const locked = (it) => it.passcode && !this.handlers.visitedBefore(it.code);
    // A game of the isle in an episode of its story you hold no ticket to
    // (shared/isle-story.js): which episode, or 0. Tapped, it says why not.
    const needs = (it) => {
      const episode = it.public && it.adventure ? chapterOf(it.adventure.stage).episode.n : 1;
      return ticketFits(episode, ticketsHeld(this.isle.data.stats)) ? 0 : episode;
    };
    const visit = (it) => {
      if (needs(it)) {
        this.toast('🎫', ticketNeeded(needs(it)), 'warn');
        return;
      }
      if (locked(it)) {
        this.passcodeDialog({ name: it.name }, (typed) => this.handlers.visit(it.code, typed));
        return;
      }
      this.closeModal();
      this.handlers.visit(it.code);
    };
    // Drawn again only when something in it changed: buttons swapped for
    // the same ones would lose a tap made just then.
    let shown = '';
    const draw = (islands) => {
      const now = JSON.stringify(islands);
      if (now === shown) return;
      shown = now;
      note.hidden = islands.length > 0;
      note.textContent = 'No islands are open right now. Make one, and it shows up here for everyone!';
      list.replaceChildren(
        ...islands.map((it) => {
          const full = it.players >= it.max;
          const size = SIZES.find((s) => s.key === it.size)?.name ?? '';
          const who = it.players === 0 ? 'Nobody there right now' : `${it.players} of ${it.max} playing`;
          // A stage of Adventure Isle: which, and which chapter of its story
          // that is.
          const adv = it.adventure
            ? it.adventure.won
              ? '🏆 Freed'
              : `⚔️ ${stageName(it.adventure.stage, true)} · ${chapterOf(it.adventure.stage).name} · ${it.adventure.freed} of ${it.adventure.camps} ${chapterOf(it.adventure.stage).quests ? 'locks open' : chapterOf(it.adventure.stage).battles ? 'battles won' : chapterOf(it.adventure.stage).nightmares ? 'nightmares over' : chapterOf(it.adventure.stage).pages ? 'pages done' : chapterOf(it.adventure.stage).songs ? 'songs played' : 'camps free'}`
            : it.defense
              ? it.defense.won
                ? '🏆 Safe'
                : `🗼 Wave ${it.defense.wave} of ${it.defense.waves}`
              : '';
          return h(
            'div',
            { class: 'island-item' },
            h('span', { class: 'emoji' }, it.public ? '🌟' : (THEME_ICON[it.theme] ?? '🏝️')),
            h('div', { class: 'info' }, h('b', { lang: langOf(it.name) || undefined }, it.name), h('span', { class: 'muted' }, [adv, size, who, it.passcode ? '🔒 Passcode' : ''].filter(Boolean).join(' · '))),
            h(
              'button',
              { class: `chip${full ? '' : ' on'}`, type: 'button', disabled: full, 'aria-label': `Visit ${it.name}`, onclick: () => visit(it) },
              full ? 'Full' : needs(it) ? '🎫 Ticket' : locked(it) ? '🔒 Visit' : '🛶 Visit',
            ),
          );
        }),
      );
    };
    let started = false;
    // Again in a few seconds, or in half a minute when it could not be found.
    const ask = async () => {
      if (started && !list.isConnected) return;
      started = true;
      let again = hurried(5000);
      try {
        const islands = (await this.handlers.openIslands()).filter((it) => !it.watch);
        if (list.isConnected) draw(islands);
      } catch (error) {
        again = 30000;
        if (!list.isConnected) return;
        shown = '';
        list.replaceChildren();
        note.hidden = false;
        if (error?.code === 'bad') note.textContent = '🛠️ The island keeper needs an update before it can show open islands. Ask a grown-up to update it!';
        else if (error?.code === 'asleep' || error?.code === 'refused') note.textContent = '😴 The island keeper is asleep, so there is no list right now. You can still visit with a code!';
        else note.textContent = '😕 The list could not be found right now. You can still visit with a code!';
      }
      if (list.isConnected) setTimeout(ask, again);
    };
    // Once it is in the dialog.
    setTimeout(ask, 0);
    return section;
  }

  // An island with a passcode: four numbers its owner tells you. go(passcode).
  // wrong: the one typed last time was not right. name: the island's.
  passcodeDialog({ wrong = false, name = '' } = {}, go) {
    this.openModal(
      (root) => {
        const done = () => {
          const passcode = digits.value();
          if (passcode.length !== PASSCODE_LENGTH) {
            this.sound.play('no');
            digits.boxes.find((b) => !b.value)?.focus();
            return;
          }
          this.closeModal();
          go(passcode);
        };
        const digits = this.digitBoxes(PASSCODE_LENGTH, '', done, 'Passcode number');
        root.append(
          h('h2', {}, '🔒 Passcode'),
          wrong ? h('p', { class: 'wrong-passcode' }, '🙈 That passcode is not right. Try again!') : null,
          h('p', {}, h('span', { lang: langOf(name) || undefined }, name || 'This island'), ` has a passcode. Type the ${PASSCODE_LENGTH} numbers the island owner tells you.`),
          digits.row,
          h('button', { class: 'big blue', type: 'button', onclick: done }, '🛶 Let’s go!'),
        );
        this.focusSoon(digits.boxes[0], 50);
      },
      { narrow: true },
    );
  }

  // Before the CTB island from the link ?ctb, for someone not logged in: the
  // name they go by there, which they must type (prefill: the one they typed
  // last time on this device). go(name) once it is a name.
  watchNameDialog(prefill, go) {
    this.openModal(
      (root) => {
        const box = h('input', { type: 'text', class: 'text-input name-input', value: prefill, maxLength: NAME_MAX * 2, autocomplete: 'off', placeholder: 'Your name', 'aria-label': 'Your name' });
        box.spellcheck = false;
        const why = h('p', { class: 'muted', 'aria-live': 'polite' });
        const done = () => {
          const name = cleanName(box.value);
          if (!isValidName(name) || [...name].length > NAME_MAX) {
            this.sound.play('no');
            why.textContent = name ? `A name has at most ${NAME_MAX} letters.` : 'Type your name first!';
            box.focus();
            return;
          }
          this.closeModal();
          go(name);
        };
        box.addEventListener('keydown', (e) => e.key === 'Enter' && done());
        root.append(
          h('h2', {}, '🏢 Visit CTB'),
          h('p', {}, 'CTB’s helpers make Kids World better at their desks on the CTB island. What is your name?'),
          box,
          why,
          h('button', { class: 'big blue', type: 'button', onclick: done }, '🛶 Let’s go!'),
        );
        setTimeout(() => box.focus(), 50);
      },
      { narrow: true },
    );
  }

  myIslandsDialog() {
    // Logged in, anything new from your other devices shows up as it comes.
    this.handlers.login?.keeper.resync();
    this.openModal((root) => {
      this.islandList = h('div', { class: 'island-list' });
      this.islandNote = h('p', { class: 'muted island-sync' });
      const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
      file.addEventListener('change', async () => {
        const f = file.files?.[0];
        if (!f) return;
        try {
          const save = JSON.parse(await f.text());
          this.closeModal();
          this.handlers.openFile(save);
        } catch {
          this.toast('😕', 'That file is not an island.', 'warn');
        }
      });
      root.append(
        h('h2', {}, '📒 My islands'),
        this.islandNote,
        this.islandList,
        h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'chip', type: 'button', onclick: () => file.click() }, '📂 Open an island file'), file),
      );
    });
    this.renderIslandList();
  }

  // The islands in My islands, while it is open: again when some come back
  // from the keeper.
  renderIslandList() {
    const el = this.islandList;
    if (!el?.isConnected) return;
    const keeper = this.handlers.login?.keeper;
    const syncing = Boolean(keeper?.login) && (keeper.state === 'connecting' || keeper.syncing);
    this.islandNote.textContent = syncing ? '🔄 Looking for islands from your other devices…' : '';
    this.islandNote.hidden = !syncing;
    const list = this.handlers.islands();
    el.replaceChildren(
      ...(list.length
        ? list.map((it) =>
            h(
              'div',
              { class: 'island-item' },
              h('span', { class: 'emoji' }, THEME_ICON[it.theme] ?? '🏝️'),
              h('div', { class: 'info' }, h('b', { lang: langOf(it.name) || undefined }, it.name), h('span', { class: 'muted' }, `Played ${new Date(it.savedAt).toLocaleDateString()}`)),
              h(
                'button',
                {
                  class: 'chip',
                  type: 'button',
                  'aria-label': `Remove ${it.name}`,
                  onclick: () => {
                    this.confirm(`Say goodbye to ${it.name} forever?`, 'Yes, remove it', () => {
                      this.handlers.forget(it.id);
                      this.myIslandsDialog();
                    });
                  },
                },
                '🗑️',
              ),
              h(
                'button',
                {
                  class: 'chip on',
                  type: 'button',
                  onclick: () => {
                    this.closeModal();
                    this.handlers.open(it.id);
                  },
                },
                '▶ Play',
              ),
            ),
          )
        : [h('p', { class: 'muted' }, 'No islands yet. Make one and it will wait for you here!')]),
    );
  }

  // The island a visitor was on has gone quiet (the friend closed it, or the internet dropped).
  islandGone(goHome) {
    if (this.modalOpen) return;
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '😴 The island is sleeping'),
          h('p', {}, 'Your friend’s island is closed right now, or the internet is taking a nap. We will keep trying to get back in.'),
          h(
            'div',
            { class: 'row', style: 'margin-top:14px' },
            h('button', { class: 'chip', type: 'button', onclick: () => this.closeModal() }, '⏳ Keep waiting'),
            h(
              'button',
              {
                class: 'chip on',
                type: 'button',
                onclick: () => {
                  this.closeModal();
                  goHome();
                },
              },
              '🏠 Go home',
            ),
          ),
        );
      },
      { narrow: true },
    );
  }

  confirm(text, yes, fn) {
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '🤔 Are you sure?'),
          h('p', {}, text),
          h(
            'div',
            { class: 'row', style: 'margin-top:14px' },
            h('button', { class: 'chip', type: 'button', onclick: () => this.closeModal() }, 'No'),
            h(
              'button',
              {
                class: 'chip on',
                type: 'button',
                onclick: () => {
                  this.closeModal();
                  fn();
                },
              },
              yes,
            ),
          ),
        );
      },
      { narrow: true },
    );
  }

  // Changing how you look: a kid (skin and hair) or an animal (fur), t-shirt,
  // hat, and your display name, the name friends see: typed, rolled, or,
  // logged in, your username.
  meDialog() {
    const p = this.profile;
    const look = { ...p.look };
    let name = p.name;
    const username = this.handlers.login?.username() ?? '';
    let same = null;
    const apply = () => {
      p.update({ look: { ...look }, name });
      this.handlers.lookChanged?.();
      $('me-name').textContent = `Hi, ${name}!`;
      if (same) same.checked = name === username;
    };
    this.openModal(
      (root) => {
        // Any name; while what is typed is no name (nothing yet), the last one stays.
        const nameBox = h('input', { type: 'text', class: 'text-input name-input', value: name, maxLength: NAME_MAX * 2, autocomplete: 'off', 'aria-label': 'Display name' });
        nameBox.spellcheck = false;
        nameBox.addEventListener('input', () => {
          const typed = cleanName(nameBox.value);
          if (!isValidName(typed) || [...typed].length > NAME_MAX || typed === name) return;
          name = typed;
          apply();
        });
        nameBox.addEventListener('change', () => (nameBox.value = name));
        // Logged in: the display name can be the username, and stays it while this is on.
        if (username) {
          same = h('input', { type: 'checkbox', checked: name === username });
          same.addEventListener('change', () => {
            if (!same.checked) {
              nameBox.focus();
              nameBox.select();
              return;
            }
            name = username;
            nameBox.value = name;
            this.sound.play('ui');
            apply();
          });
        }
        const animals = h('div', { class: 'grid' });
        // An animal's fur, or a kid's skin and hair.
        const parts = h('div', { class: 'look-parts' });
        // How tall and how built, for an animal too.
        const shape = h('div', { class: 'look-shape' });
        const shirts = h('div', { class: 'swatches' });
        const hats = h('div', { class: 'grid' });
        const accs = h('div', {});
        const choose = (change) => {
          change();
          this.sound.play('ui');
          apply();
          draw();
        };
        const swatches = (colors, chosen, set) =>
          h(
            'div',
            { class: 'swatches' },
            ...Object.entries(colors).map(([key, color]) =>
              h('button', { class: `swatch${key === chosen ? ' on' : ''}`, type: 'button', style: `background:${color}`, 'aria-label': key, onclick: () => choose(() => set(key)) }),
            ),
          );
        // Sharp on a sharp screen, and close enough to see a face's shape.
        const PIC = { size: 128, near: 0.78 };
        // Where to look for each extra (see Renderer.portrait): a backpack from behind, a watch on the wrist.
        const WORN = {
          sunglasses: {},
          necklace: { near: 0.95, aim: 0.42 },
          tie: { near: 1.2, aim: 0.5 },
          backpack: { near: 1.4, aim: 0.5, turn: 2.6 },
          // Halfway down, whoever is wearing it.
          watch: () => ({ near: 0.8, aim: headTop(look.hat, lookHair(look), lookTall(look)) * 0.5, turn: 1.2 }),
        };
        // You as you would be with a choice made, in what you have on (but
        // the weapon), head and shoulders or (body) all of you; the icon
        // (an emoji, or a picture) where it cannot be drawn.
        const pic = (change, icon, options = {}) => {
          const { weapon: _, level: __, ...worn } = lookWithGear({ ...look, ...change }, p.data.gear);
          return this.lookPic(worn, { ...PIC, ...options }, typeof icon === 'string' ? h('span', { class: 'emoji' }, icon) : icon);
        };
        // A row of choices, each seen on you; chosen is the one a look without it has.
        const options = (list, chosen, set, field, options) =>
          h(
            'div',
            { class: 'grid' },
            ...list.map((o) =>
              h('button', { class: `choice${o.key === chosen ? ' on' : ''}`, type: 'button', onclick: () => choose(() => set(o.key)) }, pic({ [field]: o.key }, o.icon, typeof options === 'function' ? options(o) : options), o.name),
            ),
          );
        // An animal's own fur, or the skin and hair a kid or grown-up last had.
        const asAnimal = (a) => (isPerson({ animal: a.key }) ? cleanLook({ ...look, animal: a.key }) : { animal: a.key, fur: a.fur });
        const draw = () => {
          // Heights side by side in one frame, to see how much taller.
          const tallest = Math.max(...HEIGHTS.map((t) => headTop(look.hat, lookHair(look), lookTall({ ...look, height: t.key }))));
          shape.replaceChildren(
            h('h3', {}, 'Height'),
            options(HEIGHTS, heightOf(look).key, (key) => (look.height = key), 'height', { body: true, top: tallest }),
            h('h3', {}, 'Body'),
            options(BODIES, buildOf(look).key, (key) => (look.build = key), 'build', { body: true }),
          );
          animals.replaceChildren(
            ...ANIMALS.map((a) =>
              h(
                'button',
                {
                  class: `choice${a.key === look.animal ? ' on' : ''}`,
                  type: 'button',
                  // A kid or a grown-up keeps the skin and hair last chosen; an animal comes in its own fur.
                  onclick: () => choose(() => Object.assign(look, asAnimal(a))),
                },
                pic(a.key === look.animal ? {} : asAnimal(a), a.key === look.animal ? lookIcon(look) : a.icon),
                a.name,
              ),
            ),
          );
          if (isPerson(look)) {
            parts.replaceChildren(
              h('h3', {}, look.animal === GROWN_UP ? 'Man or woman' : 'Boy or girl'),
              h(
                'div',
                { class: 'grid' },
                ...GENDERS.map((g) => {
                  const icon = lookIcon({ ...look, gender: g.key, face: 'none' });
                  return h(
                    'button',
                    { class: `choice${g.key === look.gender ? ' on' : ''}`, type: 'button', onclick: () => choose(() => (look.gender = g.key)) },
                    pic({ gender: g.key }, icon),
                    look.animal === GROWN_UP ? g.grown : g.name,
                  );
                }),
              ),
              h('h3', {}, 'Face shape'),
              options(HEADS, headOf(look).key, (key) => (look.head = key), 'head'),
              h('h3', {}, 'Skin'),
              swatches(SKIN_TONES, look.skin, (key) => (look.skin = key)),
              h('h3', {}, 'Hair'),
              h(
                'div',
                { class: 'grid' },
                ...HAIRS.map((style) =>
                  h(
                    'button',
                    { class: `choice${style.key === look.hair ? ' on' : ''}`, type: 'button', onclick: () => choose(() => (look.hair = style.key)) },
                    pic({ hair: style.key }, hairIcon(style.key, SKIN_TONES[look.skin], HAIR_COLORS[look.hairColor])),
                    style.name,
                  ),
                ),
              ),
              h('h3', {}, 'Hair colour'),
              swatches(HAIR_COLORS, look.hairColor, (key) => (look.hairColor = key)),
              ...(look.animal === GROWN_UP
                ? [
                    h('h3', {}, 'Face'),
                    h(
                      'div',
                      { class: 'grid' },
                      ...FACES.map((f) =>
                        h(
                          'button',
                          { class: `choice${f.key === look.face ? ' on' : ''}`, type: 'button', onclick: () => choose(() => (look.face = f.key)) },
                          pic({ face: f.key }, hairIcon(look.hair, SKIN_TONES[look.skin], HAIR_COLORS[look.hairColor], f.key)),
                          f.name,
                        ),
                      ),
                    ),
                  ]
                : []),
            );
          } else {
            parts.replaceChildren(h('h3', {}, 'Fur colour'), swatches(FUR_COLORS, look.fur, (key) => (look.fur = key)));
          }
          shirts.replaceChildren(
            ...SHIRT_COLORS.map((i) =>
              h('button', {
                class: `swatch${i === look.shirt ? ' on' : ''}`,
                type: 'button',
                style: `background:${shirtColor(i)}`,
                'aria-label': B.BRICK_COLORS[i][1],
                onclick: () => {
                  look.shirt = i;
                  this.sound.play('ui');
                  apply();
                  draw();
                },
              }),
            ),
          );
          // Sunglasses only for a face to put them on; each seen close where
          // it is worn.
          accs.replaceChildren(
            options(ACCESSORIES.filter((a) => !a.person || isPerson(look)), look.acc ?? 'none', (key) => (look.acc = key), 'acc', (a) => {
              const worn = WORN[a.key] ?? WORN.necklace;
              return typeof worn === 'function' ? worn() : worn;
            }),
          );
          hats.replaceChildren(
            ...HATS.map((hat) =>
              h(
                'button',
                {
                  class: `choice${hat.key === look.hat ? ' on' : ''}`,
                  type: 'button',
                  onclick: () => {
                    look.hat = hat.key;
                    this.sound.play('ui');
                    apply();
                    draw();
                  },
                },
                pic({ hat: hat.key }, hat.icon),
                hat.name,
              ),
            ),
          );
        };
        draw();
        root.append(
          h('h2', {}, '🎨 Change me'),
          h('h3', { class: 'name-label' }, 'Display name ', h('span', { class: 'muted' }, '(what friends see)')),
          h('div', { class: 'row name-row' }, nameBox, h('button', { class: 'chip', type: 'button', onclick: () => {
            name = randomName();
            nameBox.value = name;
            this.sound.play('ui');
            apply();
          } }, '🎲 New name')),
          same ? h('label', { class: 'check-row same-row' }, same, h('span', {}, `Same as my username, ${username}`)) : '',
          h('h3', {}, 'I am a…'),
          animals,
          parts,
          shape,
          h('h3', {}, 'T-shirt'),
          shirts,
          h('h3', {}, 'Hat'),
          hats,
          h('h3', {}, 'Extras'),
          accs,
          h('button', { class: 'big green', type: 'button', style: 'margin-top:16px', onclick: () => this.closeModal() }, '👍 Done'),
        );
      },
      { seeThrough: true, pose: true, onClose: () => this.handlers.lookDone?.() },
    );
    this.handlers.lookOpen?.();
  }

  // The box for a pet's name, with 🎲 New name beside it (row): pet(): the pet
  // being named, or null; changed(): its name just did; show() puts its name in
  // the box. Any name will do; while what is typed is no name (nothing yet), the
  // last one stays.
  petNaming(pet, changed) {
    const box = h('input', { type: 'text', class: 'text-input name-input', maxLength: NAME_MAX * 2, autocomplete: 'off', 'aria-label': "Your pet's name" });
    box.spellcheck = false;
    const show = () => (box.value = pet()?.name ?? '');
    box.addEventListener('input', () => {
      const typed = cleanName(box.value);
      if (!pet() || !isValidName(typed) || [...typed].length > NAME_MAX || typed === pet().name) return;
      pet().name = typed;
      changed();
    });
    box.addEventListener('change', show);
    const roll = h('button', { class: 'chip', type: 'button', onclick: () => {
      if (!pet()) return;
      pet().name = randomPetName(pet().kind, Math.random, pet().name);
      show();
      this.sound.play('ui');
      changed();
    } }, '🎲 New name');
    return { row: h('div', { class: 'row name-row' }, box, roll), show };
  }

  // Your pet: which kind (or none), its coat and its name. It comes along to
  // every island you go to, and sits in front of you, to be seen, while you
  // choose.
  petDialog() {
    const p = this.profile;
    let pet = p.look.pet ? { ...p.look.pet } : null;
    const apply = () => {
      const { pet: _, ...look } = p.look;
      p.update({ look: pet ? { ...look, pet: { ...pet } } : look });
      this.handlers.lookChanged?.();
    };
    this.openModal(
      (root) => {
        const kinds = h('div', { class: 'grid' });
        const coats = h('div', { class: 'swatches' });
        const naming = this.petNaming(() => pet, apply);
        const details = h('div', { class: 'pet-details' });
        const choose = (key) => {
          if (key && key !== pet?.kind) {
            const kind = petKind(key);
            // One you had before, as you left it. For a new one, a name of its
            // own kind's, unless you typed one.
            const had = this.home.data.pets[key];
            const typed = pet && !petKind(pet.kind).names.includes(pet.name);
            pet = had ? { kind: key, ...had } : { kind: key, coat: kind.coats.includes(pet?.coat) ? pet.coat : kind.coats[0], name: typed ? pet.name : randomPetName(key) };
            this.profile.count('adopted', 1, { max: true });
            this.sound.play(key);
          } else if (!key) {
            pet = null;
            this.sound.play('ui');
          }
          apply();
          draw();
          // Up to its colours and its name, over the long list of kinds.
          if (pet) details.scrollIntoView({ block: 'nearest' });
        };
        const draw = () => {
          // Each kind as it is: yours in its own colour, the rest as you left
          // them, or in their first. (One that has to be given to you is not
          // here before it was.)
          const coatOf = (k) => (k.key === pet?.kind ? pet.coat : (this.home.data.pets[k.key]?.coat ?? k.coats[0]));
          const some = PETS.filter((k) => k.key === pet?.kind || petYours(k.key, this.home.data.stats));
          const card = (k) =>
            h(
              'button',
              { class: `choice${k.key === pet?.kind ? ' on' : ''}`, type: 'button', onclick: () => choose(k.key) },
              this.lookPic({ shirt: p.look.shirt, pet: { kind: k.key, coat: coatOf(k) } }, { pet: true, turn: 0.6, size: 128 }, h('span', { class: 'emoji' }, k.icon)),
              k.name,
            );
          kinds.replaceChildren(
            h('h3', { class: 'pet-group' }, '🐕 Dogs'),
            ...some.filter((k) => k.dog).map(card),
            h('h3', { class: 'pet-group' }, '🐾 Other pets'),
            ...some.filter((k) => !k.dog).map(card),
            h('button', { class: `choice${pet ? '' : ' on'}`, type: 'button', onclick: () => choose(null) }, h('span', { class: 'emoji' }, '🚫'), 'No pet'),
          );
          details.hidden = !pet;
          if (!pet) return;
          naming.show();
          coats.replaceChildren(
            ...petKind(pet.kind).coats.map((key) =>
              h('button', {
                class: `swatch${key === pet.coat ? ' on' : ''}`,
                type: 'button',
                style: `background:${PET_COATS[key]}`,
                'aria-label': key,
                onclick: () => {
                  pet.coat = key;
                  this.sound.play('ui');
                  apply();
                  draw();
                },
              }),
            ),
          );
        };
        details.append(h('h3', {}, 'Colour'), coats, h('h3', { class: 'name-label' }, 'Name'), naming.row);
        draw();
        root.append(
          h('h2', {}, '🐾 My pet'),
          h('p', { class: 'muted' }, 'Your pet comes along to every island, and friends see it too.'),
          details,
          kinds,
          h('button', { class: 'big green', type: 'button', style: 'margin-top:16px', onclick: () => this.closeModal() }, '👍 Done'),
        );
      },
      { seeThrough: true, pose: true, onClose: () => this.handlers.lookDone?.() },
    );
    this.handlers.lookOpen?.();
  }

  stickersDialog() {
    const p = this.profile;
    const got = p.data.stickers;
    // On the shared isle, these are the isle's own, apart from yours
    // everywhere else: said so, and ranked on boards of their own.
    const isle = p === this.isle;
    this.openModal((root) => {
      const count = STICKERS.filter((s) => got[s.key]).length;
      const ranking = this.handlers?.login?.available() ? h('button', { class: 'chip', type: 'button', onclick: () => this.rankingDialog(isle ? 'isle' : 'home') }, '🏆 Ranking') : null;
      const { xp, level, into, need } = p.progress;
      root.append(
        h(
          'div',
          { class: 'level-card' },
          h('b', { class: 'level-big' }, `⭐ Level ${level}`),
          h('div', { class: 'level-bar wide', role: 'img', 'aria-label': need ? `${into} of ${need} XP` : 'Full' }, h('span', { style: `width:${need ? Math.floor((100 * into) / need) : 100}%` })),
          h('span', { class: 'muted' }, need ? `${xp.toLocaleString()} XP · ${(need - into).toLocaleString()} more to level ${level + 1}` : `${xp.toLocaleString()} XP · the top level!`),
          h('span', { class: 'muted' }, `Everything you do earns XP: building, finding treasures, petting animals, riding, exploring and popping monsters, and every sticker is ${STICKER_XP} more.`),
          isle ? h('span', { class: 'muted' }, 'Adventure Isle is a world of its own: this XP, this level and these stickers are the isle’s, kept apart from yours everywhere else — and kept at the island keeper with a ranking of their own.') : null,
        ),
        h('div', { class: 'dialog-head' }, h('h2', {}, `⭐ My stickers (${count} of ${STICKERS.length})`), ranking, h('button', { class: 'chip', type: 'button', onclick: () => this.shopDialog() }, '🛒 Shop'), h('button', { class: 'chip', type: 'button', onclick: () => this.backpackDialog() }, '🎒 Backpack'), isle ? h('button', { class: 'chip', type: 'button', onclick: () => this.monsterBook() }, '👾 Monsters') : null, h('button', { class: 'chip', type: 'button', onclick: () => this.collectionDialog() }, '🧸 Collection'), h('button', { class: 'chip', type: 'button', onclick: () => this.galleryDialog() }, '🖼️ My gallery')),
        h(
          'div',
          { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(120px,1fr))' },
          ...STICKERS.map((s) => h('div', { class: `sticker-card${got[s.key] ? '' : ' locked'}` }, h('span', { class: 'emoji' }, s.icon), h('b', {}, got[s.key] ? s.name : '???'), h('span', { class: 'muted' }, s.text), s.goal && !got[s.key] ? h('span', { class: 'muted' }, `${Math.min(s.of === 'stickers' ? count : p.data.stats[s.of] ?? 0, s.goal)}/${s.goal}`) : null)),
        ),
      );
    });
  }

  // Your stats (shop.js statsOf), in the 🎒 backpack, with what each one
  // comes from: HP from your level (and how much of it you have now, on an
  // island), AP from the weapon you hold, DEF from Knight Armor, SPD from
  // shoes or skates and JMP from the Hero Cape. Given the numbers it last
  // showed, each one that went up or down since says so with ▲ or ▼ and a
  // flash, as you put things on and take them off.
  statsCard(was = null) {
    const p = this.profile;
    const s = statsOf(p.progress.level, p.data.gear);
    const g = this.game;
    const now = g && Number.isFinite(g.hp) && g.maxHp === s.hp ? g.hp : s.hp;
    const nums = { hp: s.hp, ap: s.ap, def: s.def, spd: s.speed, jmp: s.jump };
    const stat = (key, icon, name, value, from) => {
      const change = was && nums[key] !== was[key] ? (nums[key] > was[key] ? 'up' : 'down') : '';
      return h(
        'div',
        { class: `stat${change ? ` stat-${change}` : ''}`, 'data-stat': key, title: from },
        h('span', { class: 'stat-name' }, `${icon} ${name}`),
        h('b', { class: 'stat-value' }, value, change ? h('span', { class: 'stat-arrow', 'aria-label': change }, change === 'up' ? ' ▲' : ' ▼') : null),
        h('span', { class: 'muted' }, from),
      );
    };
    const card = h(
      'div',
      { class: 'stats-card', role: 'group', 'aria-label': 'My stats' },
      stat('hp', '❤️', 'HP', now < s.hp ? `${now}/${s.hp}` : String(s.hp), `${maxHp(1)} at level 1, +${maxHp(2) - maxHp(1)} each level up`),
      stat('ap', '⚔️', 'AP', String(s.ap), s.weapon ? `${s.weapon.icon} ${s.weapon.name} · bosses ×${s.king}` : '👊 Bare paws: hold a toy weapon'),
      stat('def', '🛡️', 'DEF', `${s.def}%`, s.def ? '🛡️ Knight Armor: bumps take half' : s.fireproof ? '🧑‍🚒 Fire Suit: lava never burns' : 'Knight Armor halves bumps'),
      stat('spd', '👟', 'SPD', `${s.speed}%`, s.speed > 100 ? 'Faster with your shoes or skates' : 'Running shoes go faster'),
      stat('jmp', '🦘', 'JMP', `${s.jump}%`, s.jump > 100 ? '🦸 Hero Cape: higher jumps' : 'The Hero Cape jumps higher'),
    );
    card.stats = nums;
    return card;
  }

  // The chapter of Adventure Isle's story your stage is (shared/isle-
  // story.js), told like a page of a storybook: which episode it is, what has
  // happened and what to do now, the camps to free one after another along
  // the way and the boss's lair at the end of it, and the Star Shards (or the
  // colours of the rainbow) won back so far.
  // auto: as you arrive, once for each chapter on this device (and again
  // whenever you like from 📖 in the island window).
  storyDialog(auto = false) {
    const adv = this.game?.adventure;
    const story = adv?.story;
    if (!story) return;
    if (auto) {
      const seen = load('isleStory', []);
      if (!Array.isArray(seen) || seen.includes(story.key) || this.modalOpen) return;
      save('isleStory', [...seen, story.key].slice(-CHAPTERS.length));
    }
    const shards = story.shards - (adv.won ? 0 : 1);
    const camps = [...adv.camps.values()];
    const ep = story.episode;
    this.openModal(
      (root) => {
        root.append(
          h('p', { class: 'story-kicker' }, `📖 Episode ${ep.n} · ${ep.title}${adv.journey > 1 ? ` · journey ${adv.journey}` : ''}`),
          h('h2', { class: 'story-title' }, h('span', { class: 'emoji' }, story.icon), ` Chapter ${story.n}: ${story.name}`),
          this.storyTokens(story, shards),
          h('p', { class: 'story-text' }, introOf(adv.stage, adv.journey)),
          // The Land of Nod's nightmares (the sixth episode), each with what to
          // do; Toon Isle's battles (the fifth), each with what to do once it is
          // found; Jinx's challenges (the fourth), each with what to do; or the
          // camps one after another along the way, and the lair.
          // (A story of the Storybook's pages, the seventh episode's; a stage of
          // Melody Isle's songs, the ninth's.)
          this.game.gig
            ? h(
                'ul',
                { class: 'story-way quests' },
                ...story.songs.map((n, i) => {
                  const done = adv.won || this.game.gig?.done.has(i + 1);
                  return h('li', { class: done ? 'free' : '' }, h('b', {}, `${n.icon} ${n.name}${done ? ' ✓' : ''}`), h('span', { class: 'muted' }, ` ${n.hint}`));
                }),
              )
            : this.game.book
            ? h(
                'ul',
                { class: 'story-way quests' },
                ...story.pages.map((n, i) => {
                  const done = adv.won || (!n.boss && this.game.book?.lit.has(i + 1));
                  return h('li', { class: done ? 'free' : '' }, h('b', {}, `${n.icon} ${n.name}${done ? ' ✓' : ''}`), h('span', { class: 'muted' }, ` ${n.hint}`));
                }),
              )
            : this.game.nod
            ? h(
                'ul',
                { class: 'story-way quests' },
                ...story.nightmares.map((n, i) => {
                  const done = adv.won || this.game.nod?.nightmares.get(i + 1)?.done;
                  return h('li', { class: done ? 'free' : '' }, h('b', {}, `${n.icon} ${n.name}${done ? ' ✓' : ''}`), h('span', { class: 'muted' }, ` ${n.hint}`));
                }),
              )
            : adv.battles
            ? h(
                'ul',
                { class: 'story-way quests' },
                ...[...adv.battles.values()].map((b) => h('li', { class: b.done ? 'free' : '' }, h('b', {}, `${b.icon} ${b.name}${b.done ? ' ✓' : ''}`), h('span', { class: 'muted' }, ` ${b.hint}`))),
              )
            : adv.quests
            ? h(
                'ul',
                { class: 'story-way quests' },
                ...[...adv.quests.values()].map((q) => h('li', { class: q.done ? 'free' : '' }, h('b', {}, `${q.icon} ${q.name}${q.done ? ' ✓' : ''}`), h('span', { class: 'muted' }, ` ${q.hint}`))),
              )
            : h(
                'ol',
                { class: 'story-way' },
                ...camps.map((c) => h('li', { class: c.freed ? 'free' : '' }, c.kind === 'castle' ? `${this.game.bossInfo().icon} ` : c.freed ? '🚩 ' : '🏴 ', c.kind === 'castle' ? `${this.game.bossInfo().name} in the ${story.lair}` : this.game.campLabel(c), c.freed ? ' ✓' : '')),
              ),
          // (No films of an episode not filmed yet.)
          ep.films.made === false
            ? ''
            : h(
                'div',
                { class: 'row story-films' },
                h('button', { class: 'chip', type: 'button', onclick: () => this.filmDialog(ep.films.intro) }, '🎬 Watch the intro'),
                filmsSeen().includes(ep.films.ending) ? h('button', { class: 'chip', type: 'button', onclick: () => this.filmDialog(ep.films.ending) }, '🏁 Watch the ending') : '',
              ),
          h('button', { class: `big ${adv.won ? 'green' : 'blue'}`, type: 'button', onclick: () => this.closeModal() }, adv.won ? '👍 OK' : '⚔️ Let’s go!'),
        );
      },
      { narrow: true, onClose: () => (this.storyTold = false) },
    );
    this.storyTold = auto;
  }

  // On a chapter of the seventh episode (shared/book/tale.js), the island card's
  // part about it: its pages in place of camps, each done or not, the stars
  // you have picked up, and how to get about.
  bookCard(g, adv) {
    const story = adv.story;
    const endings = story.shards - (adv.won ? 0 : 1);
    const { book } = g;
    const status = (n, i) => (adv.won || (!n.boss && book.lit.has(i + 1)) ? 'done ✓' : n.boss ? (book.bossState === 'on' ? 'fighting!' : 'at the very end') : book.level.pageAt(book.h.x) === i ? 'you are here' : 'to come');
    return [
      h('h3', {}, adv.won ? `🏆 ${story.name}: happily ever after!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
      h(
        'div',
        { class: 'adventure-list' },
        h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
        h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
        h('div', { class: 'camp' }, '💖', ' Happy Endings', h('span', { class: 'muted' }, `${endings} of ${story.of}`)),
        h('div', { class: 'camp' }, '⭐', ' Your stars', h('span', { class: 'muted' }, `${book.got.size} of ${book.starsAll}`)),
        ...story.pages.map((n, i) => h('div', { class: `camp${status(n, i) === 'done ✓' ? ' free' : ''}` }, `${n.icon} ${n.name}`, h('span', { class: 'muted' }, status(n, i)))),
      ),
      adv.won ? '' : h('p', { class: 'muted' }, `A storybook is flat: ${g.touch ? 'the thumbstick runs' : '← and → run'}, ${g.touch ? '⤴️' : 'Space'} jumps (hold it to go higher), and ${g.touch ? '⬇️' : '↓'} drops you through a plank. Land on a foe to pop it, or bop it with ${g.touch ? '👊' : 'X'} — but never land on anything prickly! Every bookmark you get to keeps everyone’s place.`),
      h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
    ];
  }

  // On a chapter of the ninth episode (shared/gig/gig.js), the island card's
  // part about it: its songs in place of camps, each got right or not, and
  // how to play.
  gigCard(g, adv) {
    const story = adv.story;
    const notes = story.shards - (adv.won ? 0 : 1);
    const { gig } = g;
    const status = (n, i) => (adv.won || gig.done.has(i + 1) ? 'played ✓' : gig.cur === i + 1 ? (gig.state === 'play' ? 'playing now!' : 'up next') : n.boss ? 'at the very end' : 'to come');
    return [
      h('h3', {}, adv.won ? `🏆 ${story.name}: the music is back!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
      h(
        'div',
        { class: 'adventure-list' },
        h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
        h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
        h('div', { class: 'camp' }, story.episode.token.icon, ` ${story.episode.token.many}`, h('span', { class: 'muted' }, `${notes} of ${story.of}`)),
        ...story.songs.map((n, i) => h('div', { class: `camp${status(n, i) === 'played ✓' ? ' free' : ''}` }, `${n.icon} ${n.name}`, h('span', { class: 'muted' }, status(n, i)))),
      ),
      adv.won ? '' : h('p', { class: 'muted' }, `Notes slide down four lanes to the line: ${g.touch ? 'tap the pad under each one' : 'press D, F, J or K (or ←, ↓, ↑, →)'} just as it gets there, and hold it down for a long one. Fill your music meter past its ⭐ by the end of the song to get it right — everybody here plays at once, and it only takes one of you!`),
      h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
    ];
  }

  // On a chapter of the sixth episode (shared/nod/dream.js), the island card's
  // part about it: its nightmares in place of camps, each with how it is going,
  // the winks found, and what to do.
  dreamCard(g, adv) {
    const story = adv.story;
    const dreams = story.shards - (adv.won ? 0 : 1);
    const { nod } = g;
    const status = (n) => (n.done ? 'over ✓' : n.boss && !nod.bossReady ? 'after the rest 🔒' : n.on ? (n.boss ? 'fighting!' : `wave ${n.wave} of ${n.waves}`) : 'waiting');
    return [
      h('h3', {}, adv.won ? `🏆 ${story.name}: sweet dreams!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
      h(
        'div',
        { class: 'adventure-list' },
        h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
        h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
        h('div', { class: 'camp' }, '💤', ' Sweet Dreams', h('span', { class: 'muted' }, `${dreams} of ${story.of}`)),
        h('div', { class: 'camp' }, '😉', ' Winks', h('span', { class: 'muted' }, `${nod.winks.size} of ${nod.world.winks.length}`)),
        ...[...nod.nightmares.values()].map((n) => h('div', { class: `camp${n.done ? ' free' : ''}` }, `${story.nightmares[n.id - 1]?.icon ?? '🌑'} ${story.nightmares[n.id - 1]?.name ?? ''}`, h('span', { class: 'muted' }, status(n)))),
      ),
      adv.won ? '' : h('p', { class: 'muted' }, `Step on a spring and it flings you from one little world to the next. Bops only clang off a fright’s guard: each has a way in. ${g.touch ? 'Tap 💨' : 'Press Shift'} to roll clear just as a blow lands, bop back what is thrown or what flashes, or jump and bop to slam down. Find all forty winks!`),
      h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
    ];
  }

  // On a chapter of the fifth episode (shared/isle-battles.js), the island
  // card's part about it: its battles in place of camps, each with how it is
  // going (or that it is still somewhere under the clouds), and what to do.
  battleCard(g, adv) {
    const story = adv.story;
    const lanterns = story.shards - (adv.won ? 0 : 1);
    const found = [...adv.battles.values()].filter((b) => b.done || battleFound(adv, b)).length;
    const seen = adv.fog ? Math.round((100 * adv.fog.count) / adv.fog.seen.length) : 100;
    return [
      h('h3', {}, adv.won ? `🏆 ${story.name}: the Sky Lantern shines!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
      h(
        'div',
        { class: 'adventure-list' },
        h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
        h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
        h('div', { class: 'camp' }, '🏮', ' Sky Lanterns', h('span', { class: 'muted' }, `${lanterns} of ${story.of}`)),
        h('div', { class: 'camp' }, '☁️', ' Explored', h('span', { class: 'muted' }, `${seen}% · ${found} of ${adv.battles.size} battles found`)),
        ...[...adv.battles.values()].map((b) => h('div', { class: `camp${b.done ? ' free' : ''}` }, h('span', { class: 'lock-dot', style: `background:${b.color}`, 'aria-hidden': 'true' }), ` ${b.icon} ${b.done || battleFound(adv, b) ? b.name : '???'}`, h('span', { class: 'muted' }, battleStatus(adv, b)))),
      ),
      adv.won ? '' : h('p', { class: 'muted' }, 'Toon Isle is hidden under Baron Bluster’s Cloud Blanket: wherever anyone goes, the clouds roll back for everyone. Find every battle and win it — each sends a spark to the Sky Lantern where you landed. Mind the Storm Gang’s gangs on the paths! 📖 The story says what to do in each.'),
      h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
    ];
  }

  // On a chapter of the fourth episode (shared/isle-quests.js), the island
  // card's part about it: its challenges in place of camps, each with its
  // lock's colour and how it is going, and what to do.
  questCard(g, adv) {
    const story = adv.story;
    const bells = story.shards - (adv.won ? 0 : 1);
    const status = (q) => (q.done ? 'done ✓' : questLocked(adv, q) ? 'after the rest 🔒' : q.kind === 'climb' ? 'climb up!' : q.kind === 'stones' ? `round ${Math.min(q.of, q.n + 1)} of ${q.of}` : q.kind === 'fires' ? `all ${q.of} at once` : q.kind === 'chase' ? (q.of > 1 ? `caught ${q.n} of ${q.of}` : 'catch him!') : q.kind === 'jinx' ? `caught ${q.n} of ${q.of}` : `${q.n} of ${q.of}`);
    return [
      h('h3', {}, adv.won ? `🏆 ${story.name}: the bell is free!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
      h(
        'div',
        { class: 'adventure-list' },
        h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
        h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
        h('div', { class: 'camp' }, '🔔', ' Golden Bells', h('span', { class: 'muted' }, `${bells} of ${story.of}`)),
        ...[...adv.quests.values()].map((q) => h('div', { class: `camp${q.done ? ' free' : ''}` }, h('span', { class: 'lock-dot', style: `background:${q.color}`, 'aria-hidden': 'true' }), ` ${q.icon} ${q.name}`, h('span', { class: 'muted' }, status(q)))),
      ),
      adv.won ? '' : h('p', { class: 'muted' }, 'No camps here — only Jinx’s tricks, and a flyer of his keeping watch over each (only a weapon you aim gets at one)! Beat his challenges in any order you like: each opens a lock of its colour on the bell’s cage, where you arrived. 📖 The story says what to do in each.'),
      h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
    ];
  }

  // What a chapter's episode wins back, and how much of it is back so far:
  // the first episode's Star Shards as stars, the second's colours of the
  // rainbow as dots, each in its colour once it is back, the third's
  // Sunstones as suns (its token's own icon, faint until it is back).
  storyTokens(story, got) {
    const { token } = story.episode;
    return h(
      'div',
      { class: `story-shards${token.colours ? ' colours' : ''}`, role: 'img', 'aria-label': `${got} of ${story.of} ${token.many} back` },
      ...Array.from({ length: story.of }, (_, i) =>
        token.colours
          ? h('span', { class: `hue${i < got ? ' got' : ''}`, title: token.colours[i].name, style: i < got ? `background:${token.colours[i].color}` : '' })
          : token.icon
            ? h('span', { class: i < got ? 'got' : 'faint' }, token.icon)
            : h('span', { class: i < got ? 'got' : '' }, i < got ? '⭐' : '☆'),
      ),
    );
  }

  // The games of Adventure Isle going on now (server/adventure.js), each kept
  // apart at its own stage, from the title: join one, or start a new one from
  // stage 1 — of the story's first episode, or of a later one — while the
  // others keep going. games: their listings. An episode after the first is
  // only for those who hold its ticket (shared/isle-story.js): its games and
  // its new game are there to see, shut, and tapped they say how to get one.
  isleGamesDialog(games) {
    const list = [...games].sort((a, b) => b.players - a.players || (a.adventure?.stage ?? 1) - (b.adventure?.stage ?? 1) || (a.adventure?.run ?? 0) - (b.adventure?.run ?? 0));
    const held = ticketsHeld(this.isle.data.stats);
    const shut = (ep) => !ticketFits(ep.n, held);
    const needs = (ep) => `Needs the ${ep.ticket.icon} ${ep.ticket.name}`;
    const why = (ep) => this.toast(ep.ticket.icon, ticketNeeded(ep.n), 'warn');
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '🌟 Adventure Isle'),
          h('p', { class: 'muted' }, 'Each game of the isle is kept apart, at its own stage. Join one — or start a new game from the beginning, and the others keep going.'),
          ...held.map((n) => h('p', { class: 'ticket-note' }, `${ticketOf(n).icon} You hold the ${ticketOf(n).name}: Episode ${n} is open to you.`)),
          h(
            'div',
            { class: 'isle-games' },
            ...list.map((it) => {
              const stage = it.adventure?.stage ?? 1;
              const ch = chapterOf(stage);
              const journey = it.adventure?.journey ?? 1;
              const locked = shut(ch.episode);
              return h(
                'button',
                { class: `isle-game${locked ? ' locked' : ''}`, type: 'button', 'data-code': it.code, onclick: () => (locked ? why(ch.episode) : (this.closeModal(), this.handlers?.visit(it.code))) },
                h('span', { class: 'emoji' }, ch.icon),
                h(
                  'span',
                  { class: 'what' },
                  h('b', {}, `${stageName(stage)}: ${ch.name}`),
                  h('span', { class: 'muted' }, locked ? needs(ch.episode) : [journey > 1 ? `Journey ${journey}` : '', it.adventure?.by ? `started by ${it.adventure.by}` : ''].filter(Boolean).join(' · ') || (ch.n === 1 ? `${ch.episode.title}, from the start` : 'The story so far')),
                ),
                h('span', { class: 'who' }, locked ? '🔒' : it.players ? `👫 ${it.players}` : '▶'),
              );
            }),
            ...EPISODES.map((ep) => {
              const locked = shut(ep);
              return h(
                'button',
                { class: `isle-game new${locked ? ' locked' : ''}`, type: 'button', 'data-episode': String(ep.n), onclick: () => (locked ? why(ep) : (this.closeModal(), this.handlers?.newIsleGame?.(list[0].code, ep.n))) },
                h('span', { class: 'emoji' }, ep.n === 1 ? '🆕' : ep.icon),
                h(
                  'span',
                  { class: 'what' },
                  h('b', {}, ep.n === 1 ? 'Start a new game' : `Start Episode ${ep.n}`),
                  h('span', { class: 'muted' }, locked ? `${needs(ep)}: ${beatenOf(ep.n - 1).verb} ${episodeOf(ep.n - 1).villain} at the end of Episode ${ep.n - 1}` : ep.n === 1 ? `From stage 1, ${chapterOf(1).name}` : `${ep.title}, from ${chapterOf(firstStage(ep.n)).name}`),
                ),
                locked ? h('span', { class: 'who' }, '🔒') : null,
              );
            }),
          ),
        );
      },
      { narrow: true },
    );
  }

  // From the isle: a new game of it, from stage 1 (or from the start of a
  // later episode of its story), kept apart from this one, which goes on for
  // whoever is on it. Asked first, as it takes you away. A later episode is
  // there to start only with its ticket (shared/isle-story.js); without, it
  // says how to get one.
  newIsleGameDialog() {
    const g = this.game;
    if (!g?.shared) return;
    const here = chapterOf(g.adventure?.stage ?? 1);
    const held = ticketsHeld(g.profile.data.stats);
    const later = EPISODES.slice(1);
    const open = later.filter((ep) => ticketFits(ep.n, held));
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '🆕 A new game?'),
          h('p', {}, `Start Adventure Isle again from stage 1, ${chapterOf(1).name}, in a game of its own${open.map((ep) => ` — or begin Episode ${ep.n}, ${ep.title}, at ${chapterOf(firstStage(ep.n)).name}`).join('')}. This game stays just as it is, at stage ${here.n}${here.episode.n > 1 ? ` of Episode ${here.episode.n}` : ''}, for whoever is playing it — and you can come back to it from the 🌟 Adventure Isle button.`),
          ...later.filter((ep) => !open.includes(ep)).map((ep) => h('p', { class: 'muted ticket-shut' }, `🔒 ${ticketNeeded(ep.n)}`)),
          h(
            'div',
            { class: 'row', style: 'justify-content:center;gap:8px;flex-wrap:wrap' },
            h('button', { class: 'big green', type: 'button', onclick: () => (this.closeModal(), g.send({ t: 'isle', op: 'new' })) }, '🆕 Start a new game'),
            ...later.map((ep) =>
              open.includes(ep)
                ? h('button', { class: 'big blue', type: 'button', 'data-episode': String(ep.n), onclick: () => (this.closeModal(), g.send({ t: 'isle', op: 'new', episode: ep.n, tickets: held })) }, `${ep.icon} Start Episode ${ep.n}`)
                : h('button', { class: 'big ticket-locked', type: 'button', 'data-episode': String(ep.n), disabled: true }, `🔒 Episode ${ep.n}`),
            ),
            h('button', { class: 'big', type: 'button', onclick: () => this.closeModal() }, 'Stay here'),
          ),
        );
      },
      { narrow: true },
    );
  }

  // Your ticket to the next episode, just given (game.js islandWon, the first
  // time you are there as an episode is told to its end): shown over the whole
  // screen once its ending has played, as soon as no other window is open (ui-
  // prizes.js) — and before the stage's results, which come after it.
  ticketDialog(tries = 0) {
    const g = this.game;
    const n = g?.ticketWon;
    if (!n) return;
    if (this.modalOpen) {
      if (tries < 60) setTimeout(() => this.game === g && this.ticketDialog(tries + 1), 1000);
      return;
    }
    g.ticketWon = 0;
    ticketShow(this, n, () => g.stageResults && setTimeout(() => this.game === g && g.stageResults && this.stageResultsDialog(), 0));
  }

  // Arriving on the isle: its episode's intro film the first time on this
  // device, and again at the start of each game you begin (the episode's first
  // stage in one of the isle's games, or on its next journey, not begun on this
  // device before); after it (or straight away) the chapter's page of the
  // story. It counts as seen once it has started playing, so one the browser
  // kept from playing comes again next time.
  isleArrival() {
    const g = this.game;
    const adv = g?.adventure;
    if (adv?.duel) soulDuelIntro(this);
    if (!adv?.story || adv.duel) return;
    const seen = filmsSeen();
    const { intro, made } = adv.story.episode.films;
    const start = adv.story.n === 1 && adv.run ? `${intro}@${adv.run}.${adv.journey}` : '';
    if (made !== false && (!seen.includes(intro) || (start && !seen.includes(start))) && !this.modalOpen && !g.watching && !document.hidden) {
      const watched = () => {
        seeFilm(intro);
        if (start) seeFilm(start);
      };
      this.filmDialog(intro, () => setTimeout(() => this.storyDialog(true), 250), watched);
      return;
    }
    this.storyDialog(true);
  }

  // An episode's last stage won: its ending film, as soon as no other window
  // is open (a quiz, say), for everyone who was there when it was won.
  endingFilm(tries = 0) {
    const g = this.game;
    if (!g?.adventure?.story?.final || g.watching) return;
    if (this.modalOpen && !this.filming) {
      if (tries < 90) setTimeout(() => this.endingFilm(tries + 1), 1000);
      return;
    }
    if (this.filming) return;
    const { ending, made } = g.adventure.story.episode.films;
    // (No film made of it yet: on with the story at once.)
    if (made === false) {
      seeFilm(ending);
      this.afterEnding();
      return;
    }
    this.filmDialog(ending, () => this.game === g && this.afterEnding(), () => seeFilm(ending));
  }

  // Straight after an episode's ending film, however soon it was skipped, and
  // before the portal to the next stage opens: how you liked the episode
  // (rateDialog), then the ticket to the next episode, when it has just been
  // given (ticketDialog), then the stage's results (stageResultsDialog), then
  // its golden key quiz — not at the times they would have come had the film
  // played to its end.
  afterEnding() {
    const g = this.game;
    if (!g) return;
    g.endingBy = 0;
    const now = performance.now();
    for (const offer of g.keyOffers) if (offer.gold) offer.at = Math.min(offer.at, now);
    if (g.rateEpisode && this.keeper?.canRate) this.rateDialog();
    else this.afterRating();
  }

  // What comes after rating the episode (or with nothing to rate).
  afterRating() {
    const g = this.game;
    if (!g) return;
    g.rateEpisode = null;
    if (g.ticketWon) this.ticketDialog();
    else if (g.stageResults) this.stageResultsDialog();
    else this.keyOfferNews();
  }

  // An episode of the isle's story told to its end with you there (game.js
  // islandWon): how did you like it? Tap from one star to five, then Send,
  // and your stars go to the keeper, for the grown-ups (shared/ratings.js);
  // or Not now. Either way, the ticket it gives and the stage's results come
  // next (afterRating): they wait for it.
  rateDialog() {
    const g = this.game;
    const rate = g?.rateEpisode;
    if (!rate) return;
    const ep = episodeOf(rate.episode);
    let picked = 0;
    const word = h('p', { class: 'rate-word', 'aria-live': 'polite' }, 'Tap the stars!');
    const send = h('button', { class: 'big green rate-send', type: 'button', disabled: true }, '⭐ Send');
    const stars = Array.from({ length: STARS }, (_, i) =>
      h('button', { class: 'rate-star', type: 'button', 'aria-label': `${i + 1} ${i ? 'stars' : 'star'}: ${STAR_WORDS[i + 1]}`, 'aria-pressed': 'false', onclick: () => pick(i + 1) }, '★'),
    );
    const pick = (n) => {
      picked = n;
      for (const [i, star] of stars.entries()) {
        star.classList.toggle('on', i < n);
        star.setAttribute('aria-pressed', String(i === n - 1));
      }
      word.textContent = STAR_WORDS[n];
      send.disabled = false;
      this.sound.play('ui');
    };
    send.onclick = () => {
      if (!picked) return;
      const sent = this.keeper?.rate({ episode: ep.n, stars: picked, journey: rate.journey });
      this.closeModal();
      if (sent) this.toast('⭐', `Thank you! You gave Episode ${ep.n} ${starsText(picked)}`);
    };
    this.openModal(
      (root) => {
        root.append(
          h('div', { class: 'chest-pic', 'aria-hidden': 'true' }, ep.icon),
          h('h2', {}, `How did you like Episode ${ep.n}?`),
          h('p', { class: 'muted' }, `${ep.title}: the end! Give it from one star to five.`),
          h('div', { class: 'rate-stars', role: 'group', 'aria-label': 'Your stars' }, ...stars),
          word,
          h('div', { class: 'rate-buttons' }, send, h('button', { class: 'big rate-later', type: 'button', onclick: () => this.closeModal() }, 'Not now')),
        );
      },
      {
        narrow: true,
        onClose: () => {
          this.rateOpen = false;
          setTimeout(() => this.game === g && this.afterRating(), 0);
        },
      },
    );
    this.rateOpen = true;
  }

  // One of Adventure Isle's films (made by scripts/films, a video in
  // public/video) over everything: an episode's intro or its ending. It plays with
  // sound if the browser lets it (muted, with 🔊 to tap, if not), the
  // island's music hushed meanwhile, as loud as your sound and music are set;
  // ✖, Skip or Esc ends it, and so does anything going wrong, so it never
  // stands in the way of the game. done: once it is over, however it ended;
  // started: once it has begun playing. A browser that will not play it by
  // itself even without sound (an iPad saving its battery) gets a big ▶ to tap.
  filmDialog(name, done = null, started = null) {
    const video = h('video', { class: 'film-video', preload: 'auto', poster: `video/isle-${name}.jpg` });
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    const level = Math.max(Number(this.profile.settings.sound) || 0, Number(this.profile.settings.music) || 0);
    video.volume = Math.min(1, level || 0);
    video.muted = level <= 0;
    const loud = h('button', { class: 'chip film-sound', type: 'button', hidden: true }, '🔊 Tap for sound');
    const skip = h('button', { class: 'chip film-skip', type: 'button' }, 'Skip ⏭');
    const tap = h('button', { class: 'film-play', type: 'button', hidden: true, 'aria-label': 'Play the film' }, '▶');
    let stall = 0;
    let waiting = false;
    const end = () => {
      if (this.filming === video) this.closeModal();
    };
    this.openModal(
      (root) => {
        root.append(h('div', { class: 'film-frame' }, video, tap, loud, skip));
      },
      {
        film: true,
        onClose: () => {
          clearTimeout(stall);
          this.filming = null;
          video.pause();
          video.removeAttribute('src');
          video.load();
          this.sound.hushMusic(false);
          done?.();
        },
      },
    );
    this.filming = video;
    this.sound.hushMusic(true);
    skip.onclick = end;
    loud.onclick = () => {
      video.muted = false;
      video.volume = Math.max(0.6, video.volume);
      loud.hidden = true;
    };
    video.addEventListener('ended', end);
    video.addEventListener('error', end);
    video.addEventListener('playing', () => {
      tap.hidden = true;
      waiting = false;
      started?.();
      started = null;
    });
    tap.onclick = () => {
      waiting = false;
      tap.hidden = true;
      video.play().catch(end);
    };
    // Never stuck on a film that will not come (no network, say) — unless it
    // waits for a tap.
    stall = setTimeout(() => !waiting && video.readyState < 2 && end(), 9000);
    video.src = `video/isle-${name}.mp4`;
    video.play().catch(() => {
      if (this.filming !== video) return;
      video.muted = true;
      loud.hidden = level <= 0;
      video.play().catch(() => {
        if (this.filming !== video) return;
        waiting = true;
        video.muted = level <= 0;
        loud.hidden = true;
        tap.hidden = false;
      });
    });
  }

  // Your monster collection from Adventure Isle, the isle's own like its
  // stickers (adventure.js MONSTER_BOOK): 👀 Seen, every kind of monster you
  // have come across there (the rest a ???), and 🏆 Defeated, the ones you
  // popped there, each with its name, how many you popped and its stats
  // (monsterStats). No other island adds anything to it.
  monsterBook(tab = 'seen') {
    const stats = this.profile.data.stats;
    const seen = MONSTER_BOOK.filter((m) => stats[seenKey(m.kind)] > 0);
    const beaten = MONSTER_BOOK.filter((m) => stats[popKey(m.kind)] > 0);
    let current = tab;
    let closed = false;
    this.openModal(
      (root) => {
      const tabRow = h('div', { class: 'tabs' });
      const grid = h('div', { class: 'grid monster-book' });
      // Each monster as it really looks, in 3D (render/gasha-stage.js), once
      // the pictures are made: its emoji till then, or without WebGL. One
      // not seen yet is its shadow.
      const pic = (m, got) => {
        const src = this.monsterPictures?.[`monster-${m.kind}`];
        return src ? h('img', { class: `figure${got ? '' : ' shadow'}`, src, alt: got ? m.name : 'A monster not seen yet', draggable: false }) : h('span', { class: 'emoji' }, m.icon);
      };
      const note = h('p', { class: 'muted' });
      const stat = (key, name, value) => h('div', { class: 'stat', 'data-stat': key }, h('span', { class: 'stat-name' }, name), h('b', { class: 'stat-value' }, value));
      const draw = () => {
        const tabs = [
          { key: 'seen', text: `👀 Seen (${seen.length} of ${MONSTER_BOOK.length})` },
          { key: 'defeated', text: `🏆 Defeated (${beaten.length} of ${MONSTER_BOOK.length})` },
        ];
        tabRow.replaceChildren(
          ...tabs.map((t) =>
            h(
              'button',
              {
                class: `chip${t.key === current ? ' on' : ''}`,
                type: 'button',
                'data-tab': t.key,
                onclick: () => {
                  current = t.key;
                  this.sound.play('ui');
                  draw();
                },
              },
              t.text,
            ),
          ),
        );
        grid.dataset.tab = current;
        if (current === 'seen') {
          note.textContent = 'Every monster you come across on Adventure Isle goes in here.';
          grid.replaceChildren(
            ...MONSTER_BOOK.map((m) => {
              const got = stats[seenKey(m.kind)] > 0;
              return h('div', { class: `sticker-card monster-card${got ? '' : ' locked'}`, 'data-kind': m.kind }, pic(m, got), h('b', {}, got ? m.name : '???'));
            }),
          );
          return;
        }
        note.textContent = 'Pop a monster on Adventure Isle to see its stats here. SPD is how quick it comes after you, against how quick you run.';
        grid.replaceChildren(
          ...MONSTER_BOOK.map((m) => {
            const popped = stats[popKey(m.kind)] ?? 0;
            if (!popped) {
              const met = stats[seenKey(m.kind)] > 0;
              return h('div', { class: 'sticker-card monster-card locked', 'data-kind': m.kind }, pic(m, met), h('b', {}, met ? m.name : '???'), h('span', { class: 'muted' }, met ? 'Pop one to see its stats' : 'Not seen yet'));
            }
            const s = monsterStats(m.kind);
            return h(
              'div',
              { class: 'sticker-card monster-card', 'data-kind': m.kind },
              pic(m, true),
              h('b', {}, m.name),
              h('span', { class: 'muted popped' }, `Popped ×${popped.toLocaleString()}`),
              lootLine(m.kind),
              h(
                'div',
                { class: 'monster-stats' },
                stat('hp', '❤️ HP', isBoss(m.kind) ? `${s.hp}+` : String(s.hp)),
                stat('atk', s.fire ? '🔥 ATK' : '💥 ATK', String(s.atk)),
                stat('spd', '👟 SPD', `${s.speed}%`),
                stat('jmp', '🦘 JMP', s.jump),
              ),
            );
          }),
        );
      };
      draw();
      root.append(h('h2', {}, '👾 Monster collection'), tabRow, note, grid);
      if (!this.monsterPictures) {
        import('./render/gasha-stage.js')
          .then(({ toyPortraits }) => {
            this.monsterPictures = toyPortraits(MONSTER_BOOK.map((m) => `monster-${m.kind}`));
            if (!closed) draw();
          })
          .catch(() => {});
      }
      },
      { onClose: () => (closed = true) },
    );
  }

  // The shop: sell what is in your basket for coins, and buy running shoes,
  // flying gear, roller skates, toy weapons, clothes and HP potions with them (shop.js).
  // Redrawn as your basket changes, so what you find while it is open shows
  // up to sell.
  shopDialog() {
    const p = this.profile;
    let onBasket = null;
    this.openModal(
      (root) => {
        const coins = h('span', { class: 'coins', 'aria-label': 'Your coins' });
        const sell = h('div', { class: 'grid shop-grid' });
        const gear = h('div', { class: 'grid shop-grid gear-grid' });
        const potions = h('div', { class: 'grid shop-grid' });
        const autos = h('div', { class: 'grid shop-grid' });
        const weapons = h('div', { class: 'grid shop-grid gear-grid' });
        const clothes = h('div', { class: 'grid shop-grid gear-grid' });
        const seeds = h('div', { class: 'grid shop-grid' });
        const bricks = h('div', { class: 'grid shop-grid gear-grid' });
        // Nothing is planted or built on the shared isle: no vegetables for
        // sale there, and no special bricks.
        const farming = p !== this.isle;
        const button = (text, onclick, disabled = false) => h('button', { class: 'chip', type: 'button', disabled, onclick }, text);
        const draw = () => {
          // The diamonds too, while there is a weapon to buy with them.
          const forDiamonds = WEAPONS.some((w) => w.diamonds && !ownsWeapon(p.data.gear, w.key));
          coins.textContent = `🪙 ${p.data.coins.toLocaleString()}${forDiamonds ? ` · 💎 ${diamondsIn(p.data)}` : ''}`;
          const b = p.basket;
          const have = B.COLLECTABLES.filter((c) => b[c.key] > 0);
          sell.replaceChildren(
            ...(have.length
              ? have.map((c) => {
                  const price = sellPrice(c.key);
                  const n = b[c.key];
                  const sold = (count) => () => {
                    if (!p.sell(c.key, count)) return;
                    this.sound.play('collect');
                    this.toast('🪙', `Sold ${count === 1 ? withArticle(c.name.toLowerCase()) : `${count} ${c.plural.toLowerCase()}`} for ${price * count} ${price * count === 1 ? 'coin' : 'coins'}!`);
                  };
                  return h(
                    'div',
                    { class: 'shop-card' },
                    this.img(c.item, c.name),
                    h('b', {}, `${c.name} × ${n}`),
                    h('span', { class: 'muted' }, `🪙 ${price} each`),
                    h('div', { class: 'shop-buttons' }, button('Sell 1', sold(1)), n > 1 ? button(`Sell all (🪙 ${price * n})`, sold(n)) : null),
                  );
                })
              : [h('p', { class: 'muted shop-empty' }, 'Your basket is empty. Pick fruit, grow vegetables, find seashells, pearls and star pieces, and dig up jewels, then sell them here!')]),
          );
          gear.replaceChildren(
            ...GEAR.map((g) => {
              const level = p.data.gear[g.key];
              const owned = level ? g.levels[level - 1] : null;
              const next = nextLevel(p.data.gear, g.key);
              const buy = () => {
                if (!p.buy(g.key)) {
                  this.sound.play('no');
                  return;
                }
                this.sound.play('fanfare');
                const now = { shoes: "You're running faster now.", wings: "You're flying faster now.", skates: 'Push off and glide! They go on in place of your shoes.', glider: 'Jump, then jump again up in the air to open it!' }[g.key];
                this.toast(next.icon, `You got the ${next.name}! ${now}`);
              };
              return h(
                'div',
                { class: `shop-card gear${owned ? '' : ' locked'}` },
                this.gearPic(g.key, (owned ?? g.levels[0]).key, (owned ?? g.levels[0]).icon),
                h('b', {}, owned ? owned.name : g.name),
                h('span', { class: 'muted' }, owned ? (owned.does ?? `${levelDoes(owned)} ${g.about}`) : g.about),
                next ? h('span', { class: 'muted' }, `${owned ? 'Next' : 'First'}: ${next.icon} ${levelDoes(next)}`) : null,
                h(
                  'div',
                  { class: 'shop-buttons' },
                  next
                    ? button(`${owned ? 'Upgrade to' : 'Buy'} ${next.icon} ${next.name} (🪙 ${next.price.toLocaleString()})`, buy, p.data.coins < next.price)
                    : h('span', { class: 'muted' }, '🏅 The best there is!'),
                ),
                next && p.data.coins < next.price ? h('span', { class: 'muted' }, `${(next.price - p.data.coins).toLocaleString()} more coins to go!`) : null,
              );
            }),
          );
          // Toy weapons: any of them, in any order (shop.js WEAPONS). They
          // wear out as they bop (usesLeft): one of yours that is worn is
          // fixed here as good as new, for less than it cost.
          weapons.replaceChildren(
            ...WEAPONS.map((w) => {
              const owned = ownsWeapon(p.data.gear, w.key);
              const fix = owned ? fixPrice(p.data.gear, w) : 0;
              return h(
                'div',
                { class: `shop-card gear${owned ? '' : ' locked'}` },
                this.gearPic('weapon', w.key, w.icon),
                h('b', {}, w.name),
                h('span', { class: 'muted' }, w.does),
                h(
                  'div',
                  { class: 'shop-buttons' },
                  owned
                    ? h('span', { class: 'muted' }, '✅ In your 🎒 backpack')
                    : button(`Buy ${w.icon} (${priceTag(w)})`, () => {
                        if (!p.buyWeapon(w.key)) {
                          this.sound.play('no');
                          return;
                        }
                        this.sound.play('fanfare');
                        this.toast(w.icon, w.aim ? `You got the ${w.name}! Turn the camera to put the cross-hairs on a monster, then fire with the button (or X)!` : `You got the ${w.name}! Walk up to a monster and bop it with the button (or X)!`);
                      }, !canPay(p.data, w)),
                  fix
                    ? button(`🔧 Fix ${isBroken(p.data.gear, w) ? '(broken)' : `(${usesLeft(p.data.gear, w)}/${w.uses})`} 🪙 ${fix}`, () => {
                        if (!p.fixWeapon(w.key)) {
                          this.sound.play('no');
                          return;
                        }
                        this.sound.play('fanfare');
                        this.toast(w.icon, `Your ${w.name} is as good as new!`);
                      }, p.data.coins < fix)
                    : null,
                ),
                !owned && !canPay(p.data, w) ? h('span', { class: 'muted' }, `${stillToFind(p.data, w)} more ${w.diamonds ? '💎 diamonds' : 'coins'} to go!`) : null,
              );
            }),
          );
          // Clothes: any of them, in any order, one on at a time; some just
          // for looks, some with a power while you have them on.
          clothes.replaceChildren(
            ...CLOTHES.map((c) => {
              const owned = p.data.gear.clothes.includes(c.key);
              return h(
                'div',
                { class: `shop-card gear${owned ? '' : ' locked'}` },
                this.gearPic('outfit', c.key, c.icon),
                h('b', {}, c.name),
                h('span', { class: 'muted' }, `${c.power ? '✨ ' : ''}${c.does}`),
                h(
                  'div',
                  { class: 'shop-buttons' },
                  owned
                    ? h('span', { class: 'muted' }, '✅ In your 🎒 backpack')
                    : button(`Buy ${c.icon} (🪙 ${c.price})`, () => {
                        if (!p.buyClothes(c.key)) {
                          this.sound.play('no');
                          return;
                        }
                        this.sound.play('fanfare');
                        this.toast(c.icon, `You got the ${c.name}! You're wearing it now${c.power ? ` — ${c.does.charAt(0).toLowerCase()}${c.does.slice(1)}` : '.'}`);
                      }, p.data.coins < c.price),
                ),
                !owned && p.data.coins < c.price ? h('span', { class: 'muted' }, `${c.price - p.data.coins} more coins to go!`) : null,
              );
            }),
          );
          potions.replaceChildren(
            h(
              'div',
              { class: 'shop-card gear' },
              h('span', { class: 'emoji' }, POTION.icon),
              h('b', {}, POTION.name),
              h('span', { class: 'muted' }, POTION.does),
              h('span', { class: 'muted' }, p.data.potions > 0 ? `You have ${p.data.potions} ${p.data.potions === 1 ? 'potion' : 'potions'} to drink.` : 'Drink one with the 🧪 button by your HP, or with Y.'),
              h(
                'div',
                { class: 'shop-buttons' },
                button(`Buy one (🪙 ${POTION.price})`, () => {
                  if (!p.buyPotion()) {
                    this.sound.play('no');
                    return;
                  }
                  this.sound.play('collect');
                  this.toast(POTION.icon, `You got an HP Potion! ${p.data.potions} to drink now.`);
                }, p.data.coins < POTION.price),
                button(`Buy 5 (🪙 ${POTION.price * 5})`, () => {
                  if (!p.buyPotion(5)) {
                    this.sound.play('no');
                    return;
                  }
                  this.sound.play('collect');
                  this.toast(POTION.icon, `Five HP Potions! ${p.data.potions} to drink now.`);
                }, p.data.coins < POTION.price * 5 || p.data.potions > 994),
              ),
              p.data.coins < POTION.price ? h('span', { class: 'muted' }, `${POTION.price - p.data.coins} more coins to go!`) : null,
            ),
          );
          // 🤖 Auto Tokens, at the isle's shop (auto/pilot.js).
          const buyAutos = (n) =>
            button(n === 1 ? `Buy one (🪙 ${AUTO_TOKEN.price})` : `Buy ${n} (🪙 ${AUTO_TOKEN.price * n})`, () => {
              if (!p.buyAutos(n)) {
                this.sound.play('no');
                return;
              }
              this.sound.play('collect');
              this.toast(AUTO_TOKEN.icon, `${n === 1 ? 'You got an Auto Token!' : `${n} Auto Tokens!`} ${p.data.autos} to use now.`);
              this.renderAuto();
            }, p.data.coins < AUTO_TOKEN.price * n || p.data.autos + n > AUTO_TOKENS_MAX);
          autos.replaceChildren(
            h(
              'div',
              { class: 'shop-card gear' },
              h('span', { class: 'emoji' }, AUTO_TOKEN.icon),
              h('b', {}, AUTO_TOKEN.name),
              h('span', { class: 'muted' }, AUTO_TOKEN.does),
              h('span', { class: 'muted' }, p.data.autos > 0 ? `You have ${p.data.autos} to use.` : 'Use one with the 🤖 button by your HP, or with U.'),
              h('div', { class: 'shop-buttons' }, buyAutos(1), buyAutos(5)),
              p.data.coins < AUTO_TOKEN.price ? h('span', { class: 'muted' }, `${AUTO_TOKEN.price - p.data.coins} more coins to go!`) : null,
            ),
          );
          if (farming) {
            bricks.replaceChildren(...pieceCards(this));
            seeds.replaceChildren(
              ...B.COLLECTABLES.filter((c) => seedPrice(c.key)).map((c) => {
                const price = seedPrice(c.key);
                const crop = B.cropByKey(c.key);
                return h(
                  'div',
                  { class: 'shop-card' },
                  this.img(c.item, c.name),
                  h('b', {}, `${SEED_PACK} ${c.plural}`),
                  h('span', { class: 'muted' }, `${crop.regrows ? 'Grows back after picking.' : 'Plant again after picking.'} Sells for 🪙 ${sellPrice(c.key)} each.`),
                  h(
                    'div',
                    { class: 'shop-buttons' },
                    button(`Buy ${SEED_PACK} (🪙 ${price})`, () => {
                      if (!p.buySeeds(c.key)) {
                        this.sound.play('no');
                        return;
                      }
                      this.sound.play('collect');
                      this.toast(crop.icon, `${SEED_PACK} ${c.plural.toLowerCase()} in your basket! Tap one there, then tap the ground to plant it.`);
                    }, p.data.coins < price),
                  ),
                );
              }),
            );
          }
        };
        // append() writes a null out as "null": only what is there.
        root.append(
          ...[
            h('div', { class: 'dialog-head' }, h('h2', {}, '🛒 Shop'), coins, h('button', { class: 'chip', type: 'button', onclick: () => this.backpackDialog() }, '🎒 Backpack'), forgeChip(this) ?? '', farming ? h('button', { class: 'chip', type: 'button', onclick: () => this.stockDialog() }, '📈 Stocks') : null),
            p === this.isle ? h('p', { class: 'muted' }, 'Adventure Isle is a world of its own: these coins, these treasures, potions and gear are the isle’s, apart from yours everywhere else.') : null,
            h('p', { class: 'muted' }, 'What you buy goes in your 🎒 backpack, and on you straight away: put things on and take them off there.'),
            h('h3', {}, 'Sell your treasures'),
            sell,
            h('h3', {}, 'Gear'),
            gear,
            h('h3', {}, '🗡️ Toy weapons'),
            h('p', { class: 'muted' }, `${WEAPONS_ABOUT} Any of them, in any order: carry the one you like.`),
            weapons,
            h('h3', {}, '👕 Clothes'),
            h('p', { class: 'muted' }, 'Worn one at a time over your t-shirt: friends see it on you. The ✨ ones give you a power while you have them on.'),
            clothes,
            farming ? h('h3', {}, '✨ Special bricks') : null,
            farming ? h('p', { class: 'muted' }, SHELF_ABOUT) : null,
            farming ? bricks : null,
            h('h3', {}, '🧪 Potions'),
            potions,
            p === this.isle ? h('h3', {}, '🤖 Auto Tokens') : null,
            p === this.isle ? autos : null,
            farming ? h('h3', {}, '🌱 Vegetables to plant') : null,
            farming ? h('p', { class: 'muted' }, 'Plant them on farmland (or grass) and water them: every ripe one you pick gives you two!') : null,
            farming ? seeds : null,
          ].filter(Boolean),
        );
        draw();
        onBasket = draw;
        p.addEventListener('basket', onBasket);
      },
      { onClose: () => p.removeEventListener('basket', onBasket) },
    );
  }

  // Your backpack: everything you have, in pockets (ui-backpack.js).
  backpackDialog() {
    backpackDialog(this);
  }

  // The ranking of the players with a login, from the island keeper, live:
  // a tab for each board, its top players and your own place, redrawn as
  // the keeper tells of changes (a score that changed pops). Logged in, you
  // can leave it, or join it again; as the guest, logging in puts you in it.
  // Adventure Isle has a ranking of its own beside the other one (ranking.js
  // ISLE_BOARDS), from the isle's own world of each player: on the isle, the
  // isle's boards are what it opens with.
  rankingDialog(world = null) {
    const keeper = this.handlers?.login?.keeper;
    if (!keeper) return;
    let on = world === 'isle' || world === 'home' ? world : this.lastRankingWorld ?? (this.profile === this.isle ? 'isle' : 'home');
    let boards = boardsOf(on);
    let current = boards.some((b) => b.key === this.lastBoard) ? this.lastBoard : boards[0].key;
    let onNews = null;
    let onStatus = null;
    this.openModal(
      (root) => {
        const worldRow = h('div', { class: 'tabs ranking-tabs' });
        const tabRow = h('div', { class: 'tabs ranking-tabs' });
        const note = this.loginNote();
        const list = h('ol', { class: 'ranking' });
        const aboutText = h('span');
        const live = h('span', { class: 'live', hidden: true, title: 'Changes show up here as they happen' }, 'Live');
        const about = h('p', { class: 'muted rank-about' }, aboutText, live);
        const foot = h('div', { class: 'ranking-foot' });
        const isLive = () => keeper.watching && keeper.rankingLive && keeper.state === 'ready';
        // The scores last drawn on the board last drawn, by name: one that changed pops.
        let drawn = { key: '', scores: new Map() };
        const row = (e, changed) =>
          h(
            'li',
            { class: `rank-row${e.you ? ' you' : ''}` },
            h('span', { class: 'place', 'aria-label': `Number ${e.rank}` }, MEDALS[e.rank] ?? String(e.rank)),
            h('span', { class: 'avatar', style: `--c:${shirtColor(e.look?.shirt)}`, 'aria-hidden': 'true' }, lookIcon(e.look)),
            h('b', { class: 'who', lang: langOf(e.name) || undefined }, levelTag(e.look), e.name, e.you ? h('span', { class: 'muted' }, ' (you)') : null),
            h('span', { class: `score${changed ? ' bump' : ''}` }, Number(e.score).toLocaleString()),
          );
        const drawWorlds = () => {
          worldRow.replaceChildren(
            ...RANKING_WORLDS.map((w) =>
              h(
                'button',
                {
                  class: `chip${w.key === on ? ' on' : ''}`,
                  type: 'button',
                  onclick: () => switchTo(w.key),
                },
                h('span', { class: 'emoji' }, w.icon),
                h('span', {}, w.name),
              ),
            ),
          );
        };
        // The boards of the world being looked at, made anew when it changes
        // (a tap on one is never lost to the keeper's news redrawing them).
        let tabs = [];
        const makeTabs = () => {
          tabRow.replaceChildren(
            ...(tabs = boards.map((b) =>
              h(
                'button',
                {
                  class: 'chip',
                  type: 'button',
                  onclick: () => {
                    current = b.key;
                    this.sound.play('ui');
                    draw();
                  },
                },
                h('span', { class: 'emoji' }, b.icon),
                h('span', {}, b.name),
              ),
            )),
          );
        };
        const switchTo = (w) => {
          if (w === on) return;
          on = w;
          this.lastRankingWorld = w;
          boards = boardsOf(w);
          if (!boards.some((b) => b.key === current)) current = boards[0].key;
          this.ranking = null;
          drawn = { key: '', scores: new Map() };
          drawWorlds();
          makeTabs();
          draw();
          note.say('🔎', 'Asking the island keeper…');
          keeper.unwatchRanking();
          ask(w);
        };
        const draw = () => {
          this.lastBoard = current;
          boards.forEach((b, i) => tabs[i].classList.toggle('on', b.key === current));
          const board = boards.find((b) => b.key === current);
          const reply = this.ranking;
          const shown = reply?.boards?.find((b) => b.key === current);
          aboutText.textContent = board.text;
          live.hidden = !isLive();
          if (!shown) {
            list.replaceChildren();
            return;
          }
          const top = Array.isArray(shown.top) ? shown.top : [];
          const mine = on === 'isle' && this.isle ? { name: this.profile.name, look: this.isle.shownLook } : { name: this.profile.name, look: this.profile.shownLook };
          const you = shown.you && top.length && !top.some((e) => e.you) ? { ...shown.you, ...mine, you: true } : null;
          const before = drawn.key === current ? drawn.scores : null;
          const changed = (e) => Boolean(before) && before.get(e.name) !== e.score;
          drawn = { key: current, scores: new Map([...top, ...(you ? [you] : [])].map((e) => [e.name, e.score])) };
          if (!top.length) list.replaceChildren(h('li', { class: 'rank-empty muted' }, `Nobody yet. ${board.hint} to be the first!`));
          else list.replaceChildren(...top.map((e) => row(e, changed(e))), you ? h('li', { class: 'rank-gap', 'aria-hidden': 'true' }, '⋯') : '', you ? row(you, changed(you)) : '');
          const hint = keeper.login && reply.shown !== false && !shown.you && top.length ? h('p', { class: 'muted' }, `${board.hint} to be on this board too!`) : '';
          const players = reply.players ? ` ${reply.players} ${reply.players === 1 ? 'player is' : 'players are'} in it now.` : '';
          if (keeper.login) {
            const box = h('input', { type: 'checkbox', checked: reply.shown !== false });
            box.addEventListener('change', async () => {
              box.disabled = true;
              note.say('🔎', 'Asking the island keeper…');
              try {
                // The keeper's news of it redraws all this.
                await keeper.setRanked(box.checked);
                this.sound.play('ui');
                note.say('', '');
              } catch (error) {
                box.checked = !box.checked;
                box.disabled = false;
                note.say(...rankingTrouble(error), 'warn');
              }
            });
            foot.replaceChildren(
              hint,
              h('label', { class: 'check-row' }, box, h('span', {}, 'Show me in the ranking')),
              h('p', { class: 'muted' }, reply.shown === false ? 'You are not in the ranking: nobody sees your name here.' : `Everyone sees your display name, ${this.profile.name}, and how you look.${players}`),
            );
          } else {
            foot.replaceChildren(h('p', { class: 'muted' }, `Players with a login are in the ranking.${players} Log in with 🔑 on the title screen to be in it too!`));
          }
        };
        onNews = (e) => {
          if (e.detail.world !== on) return;
          this.ranking = e.detail;
          note.say('', '');
          if (list.isConnected) draw();
        };
        onStatus = () => {
          if (list.isConnected) live.hidden = !isLive();
        };
        const ask = (w) =>
          keeper.watchRanking(w).then(() => {
            if (!list.isConnected) return;
            // A keeper from before this world's boards answers with the
            // other world's: it says so here, and in its terminal.
            if (!keeper.rankingLive) note.say('🛠️', 'The island keeper needs an update before it can show this ranking. Ask a grown-up to update it!');
          }).catch((error) => {
            if (list.isConnected) note.say(...rankingTrouble(error), 'warn');
          });
        keeper.addEventListener('ranking', onNews);
        keeper.addEventListener('status', onStatus);
        root.append(h('h2', {}, '🏆 Ranking'), worldRow, tabRow, about, h('div', { class: 'rank-note' }, note), list, foot);
        drawWorlds();
        makeTabs();
        draw();
        note.say('🔎', 'Asking the island keeper…');
        ask(on);
      },
      {
        fills: true,
        onClose: () => {
          keeper.removeEventListener('ranking', onNews);
          keeper.removeEventListener('status', onStatus);
          keeper.unwatchRanking();
        },
      },
    );
  }

  // 👫 Players: everyone else with a login, who is playing now first, from
  // the island keeper, asked for again every few seconds while it is open.
  // On an island friends can visit, 💌 Invite asks one who is playing now to
  // come. Logged in, you can leave the list; nobody can invite you then.
  playersDialog() {
    const keeper = this.handlers?.login?.keeper;
    if (!keeper) return;
    this.invitedAt ??= new Map();
    this.openModal(
      (root) => {
        const g = this.game;
        const note = this.loginNote();
        const about = h('p', { class: 'muted' });
        const list = h('div', { class: 'island-list players' });
        const foot = h('div', { class: 'ranking-foot' });
        root.append(h('h2', {}, '👫 Players'), about, h('div', { class: 'rank-note' }, note), list, foot);
        if (!keeper.login) {
          about.textContent = 'Players with a login are here, and they can invite each other to their islands. Log in with 🔑 on the title screen to see them!';
          return;
        }
        // On an island friends can visit (and not closed to new ones), you can invite.
        const canInvite = Boolean(g && this.gameHandlers?.canInvite());
        const inviting = canInvite && !g.settings.locked;
        if (!g) about.textContent = 'Everyone with a login. On your island, invite the ones playing now from the island card at the top!';
        else if (!canInvite) about.textContent = 'You are playing alone on this island. Open it to friends in ⚙️ Settings to invite players.';
        else if (g.settings.locked) about.textContent = 'This island is closed to new visitors. Open it in ⚙️ Settings to invite players.';
        else {
          const passcode = g.settings.passcode && g.pid !== g.host ? ' This island has a passcode: they need it from the island owner too.' : '';
          about.textContent = `Invite a player who is playing now to ${g.world?.name ?? 'this island'}.${passcode}`;
        }
        let reply = null;
        const invite = async (p, button) => {
          button.disabled = true;
          button.textContent = '💌 …';
          try {
            await this.gameHandlers.invitePlayer(p.id);
            this.invitedAt.set(p.id, Date.now());
            this.sound.play('ui');
            note.say('', '');
            this.toast('💌', `You invited ${p.name}!`);
            setTimeout(() => list.isConnected && draw(), INVITE_AGAIN_MS + 100);
          } catch (error) {
            this.sound.play('no');
            note.say(...inviteTrouble(error, p.name), 'warn');
          }
          if (list.isConnected) draw();
        };
        const row = (p) => {
          const sent = Date.now() - (this.invitedAt.get(p.id) ?? 0) < INVITE_AGAIN_MS;
          const button =
            inviting && p.online
              ? h(
                  'button',
                  { class: `chip${sent ? '' : ' on'}`, type: 'button', disabled: sent, 'aria-label': `Invite ${p.name}`, onclick: (e) => invite(p, e.currentTarget) },
                  sent ? '✅ Invited' : '💌 Invite',
                )
              : null;
          return h(
            'div',
            { class: `island-item player-item${p.online ? ' online' : ''}` },
            h('span', { class: 'avatar', style: `--c:${shirtColor(p.look?.shirt)}`, 'aria-hidden': 'true' }, lookIcon(p.look)),
            h('div', { class: 'info' }, h('b', { lang: langOf(p.name) || undefined }, levelTag(p.look), p.name), h('span', { class: 'muted' }, p.online ? '🟢 Playing now' : 'Not playing right now')),
            button,
          );
        };
        const draw = () => {
          if (!reply) return;
          const playing = reply.players.filter((p) => p.online).length;
          list.replaceChildren(...(reply.players.length ? reply.players.map(row) : [h('p', { class: 'muted' }, 'No other players with a login yet.')]));
          const box = h('input', { type: 'checkbox', checked: reply.shown });
          box.addEventListener('change', async () => {
            box.disabled = true;
            note.say('🔎', 'Asking the island keeper…');
            try {
              await keeper.setFindable(box.checked);
              reply.shown = box.checked;
              this.sound.play('ui');
              note.say('', '');
            } catch (error) {
              box.checked = !box.checked;
              note.say(...playersTrouble(error), 'warn');
            }
            if (list.isConnected) draw();
          });
          const count = reply.players.length ? `${reply.players.length} ${reply.players.length === 1 ? 'player' : 'players'}, ${playing} playing now. ` : '';
          foot.replaceChildren(
            h('label', { class: 'check-row' }, box, h('span', {}, 'Other players can find me and invite me')),
            h(
              'p',
              { class: 'muted' },
              count,
              reply.shown ? `They see your display name, ${this.profile.name}, how you look, and whether you are playing now.` : 'You are not on the list: nobody sees you here or can invite you.',
            ),
          );
        };
        let started = false;
        // Again in a few seconds, or in half a minute when it could not be found.
        const ask = async () => {
          if (started && !list.isConnected) return;
          started = true;
          let again = hurried(5000);
          try {
            reply = await keeper.players();
            if (!list.isConnected) return;
            if (note.textContent.startsWith('🔎')) note.say('', '');
            draw();
          } catch (error) {
            again = 30000;
            if (list.isConnected) note.say(...playersTrouble(error), 'warn');
          }
          if (list.isConnected) setTimeout(ask, again);
        };
        note.say('🔎', 'Asking the island keeper…');
        setTimeout(ask, 0);
      },
      { narrow: true, fills: true },
    );
  }

  // Someone invited you to their island: who, and where, with 🛶 Let’s go!
  // and Not now. It goes by itself after a minute, or when the same player
  // invites you again.
  invitation({ from, island }, go) {
    const box = $('invitations');
    const id = String(from.id ?? '');
    for (const el of [...box.children]) if (el.dataset.from === id) el.remove();
    const answer = (yes) => {
      card.remove();
      this.sound.play('ui');
      if (yes) go();
    };
    const card = h(
      'div',
      { class: 'invitation', role: 'alertdialog', 'aria-label': `Invitation from ${from.name}` },
      h('span', { class: 'avatar', style: `--c:${shirtColor(from.look?.shirt)}`, 'aria-hidden': 'true' }, lookIcon(from.look)),
      h(
        'p',
        { class: 'words' },
        h('b', { lang: langOf(from.name) || undefined }, levelTag(from.look), from.name),
        ' invites you to ',
        h('b', { lang: langOf(island.name) || undefined }, `${THEME_ICON[island.theme] ?? '🏝️'} ${island.name}`),
        '!',
      ),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'chip on', type: 'button', onclick: () => answer(true) }, '🛶 Let’s go!'),
        h('button', { class: 'chip', type: 'button', onclick: () => answer(false) }, 'Not now'),
      ),
    );
    card.dataset.from = id;
    box.append(card);
    while (box.children.length > 3) box.firstElementChild.remove();
    this.sound.play('sticker');
    setTimeout(() => card.remove(), 60000);
  }

  helpDialog() {
    const card = (emoji, title, text) => h('div', { class: 'help-card' }, h('span', { class: 'emoji' }, emoji), h('div', {}, h('b', {}, title), h('div', { class: 'muted' }, ...text)));
    this.openModal((root) => {
      root.append(
        h('h2', {}, '❓ How to play'),
        h(
          'div',
          { class: 'help-grid' },
          card('🚶', 'Walk around', ['Keys ', h('kbd', {}, 'W'), h('kbd', {}, 'A'), h('kbd', {}, 'S'), h('kbd', {}, 'D'), ' or the arrows. On a tablet, put your thumb on the left side.']),
          card('⤴️', 'Jump', ['Press ', h('kbd', {}, 'Space'), ' or the jump button. You hop up small steps by yourself.']),
          card('🪽', 'Fly', ['Press ', h('kbd', {}, 'F'), ' or the wings. Space goes up, ', h('kbd', {}, 'Shift'), ' goes down. Not on 🌟 Adventure Isle, though — that one is an adventure on foot!']),
          card('👀', 'Look around', ['Drag the picture with your mouse or finger. Scroll or pinch to zoom.']),
          card('🧱', 'Build', ['Pick a block below, then click or tap where it should go.']),
          card('✋', 'Pick up', ['Choose the hand, then click a block to take it away. Right-click works too.']),
          card('🖌️', 'Paint', ['Choose the brush, pick a colour below, and tap blocks to paint them.']),
          card('🔬', 'Micro bricks', ['Pick 🔬 Micro Bricks at the end of the toy box\'s Bricks tab, then tap any side to put tiny bricks on it, eight to a block, for faces, windows and signs. ➖ or a right-click takes them away, 🎨 paints them; tap ➕ or 🎨 again for the colours.']),
          card('⛰️', 'Hills', ['Raise, dig or flatten the land. Big sizes make big hills!']),
          card('🏠', 'Stamps', ['Put down a whole house, tower, rainbow and more in one tap.']),
          card('🪑', 'Sit down', ['Walk up to a chair or a sofa and tap 🪑 Sit (or press ', h('kbd', {}, 'Q'), '), or to a bed and tap 🛏️ Lie down. Walk, jump or press ', h('kbd', {}, 'Q'), ' again to get up.']),
          card('🛋️', 'Home', ['Make a cozy room with the toy box\'s 🛋️ Home tab: carpets, wood floors and wallpaper, a sofa, a bed, a table and chairs, a kitchen, a TV, a fireplace and more. Furniture turns to face you as you put it down, and a picture goes on the wall you tap. Put sofas, beds, tables or counters side by side to make a big one!']),
          card('🐰', 'Animals', ['Tap an animal to pet it. Give it fruit and it follows you, and a flying friend sits on your head when you stand still! Use the bunny tool to invite new friends. After dark, fireflies come out over the flowers, softly blinking as they drift about — just to look at; they fade away again at dawn.']),
          card('🐶', 'Your pet', ['Pick a puppy, a kitten, a parrot, a baby dragon or another pet in 🐾 My pet. It comes along to every island! Tap it to pet it, and wave or dance: it does tricks too.']),
          card('🐬', 'Sea friends', ['Fish, dolphins, a whale, turtles, crabs and an octopus live in and by the sea, and penguins and seals on snowy islands. Swim out to meet them!']),
          card('🐴', 'Ride', ['Walk up to a pony, a cow, an elephant, a giraffe, a reindeer, a polar bear, a unicorn, a camel or a big dog, and tap Ride (or press ', h('kbd', {}, 'Q'), '). Swim out to a dolphin or the whale and ride them too! Jump to jump, leap, blow water or spray it. ', h('kbd', {}, 'Q'), ' or 👋 gets you off.']),
          card('🐲', 'The dragon', ['Every 🌋 volcano island has a great green dragon, asleep near the crater. Go near and it wakes up and breathes fire: when it rears back, run out of the way it faces! Bop it (', h('kbd', {}, 'X'), ') until it is tired out and it is tame — walk up, tap Ride and hold jump to fly. Tame a dragon ' + TAMES_TO_INVITE + ' times and your own is in the toy box, to bring to any island.']),
          card('🚗', 'Vehicles', ['Walk up to the car, the go-kart, the boat, the digger, a mine cart or the kick scooter and tap Drive (or press ', h('kbd', {}, 'Q'), '). Jump to honk! The scooter is quicker than you run, and its bell goes ring-ring. Drive the digger into a hill to dig a tunnel and find jewels, and push a mine cart along its rails. A sled is quicker on snow than on grass, and slides down hills — bring one from the toy box. A hula hoop from the toy box goes round your waist: walk up to it and tap ⭕ Spin (or press Q), and keep still to keep it up! Jump over a jump rope from the toy box too: walk up to it and tap 🪢 Jump (or press Q), then jump each time the rope comes round to your feet. How many in a row can you do? Bring the paint van from the toy box too: pick a colour with the Paint tool and drive round, and it paints the ground as you go. The lawn mower cuts the grass it rolls over into a short stripe, and the flowers in its path go in your basket — but it never cuts anything anyone built, nor a crop on the farmland. More are in the toy box.']),
          card('🚌', 'Ride together', ['The bus and the ferry have seats for six friends. One of you drives; the others walk up and tap Hop on (or press ', h('kbd', {}, 'Q'), ') to ride along. Jump to honk!']),
          card('🚁', 'Fly', ['Get in the helicopter or the hot-air balloon and hold jump (', h('kbd', {}, 'Space'), ') to fly up, and ⬇️ (', h('kbd', {}, 'Shift'), ') to come down. Friends can hop on too: two in the helicopter, four in the balloon.']),
          card('🎡', 'Fun park', ['A 🎡 Fun Park Island has a roller coaster, a Ferris wheel and a merry-go-round. Walk up to one and tap Hop on (or press ', h('kbd', {}, 'Q'), ') to ride with your friends. Hop in the roller coaster’s train while it waits at the station: up the lift hill, down the drop and round the loop it goes, and you get off back at the station.']),
          card('🏁', 'Racing', ['A 🏁 Racing Island has a race track with 🏎️ go-karts waiting on the grid. Hop in one and drive over the checkered finish line to start your lap clock, go all the way round, and cross it again to see your lap time. To race, tap 🏁 Race! in your kart: everyone in a go-kart lines up behind the line, the computer drives the karts left over, and after 3, 2, 1, GO! it is three laps — first over the line wins!']),
          card('🐉', 'Dragon racing', ['A 🐉 Dragon Race Island has four racing dragons waiting on its landing deck: a Pufflewing turns the quickest, a Lampwing keeps its speed the longest, a Kelpmane is the fastest flat out, and a Cragram dives and climbs the best. Climb on one, hold jump to take off, push ahead to gather speed and dive to go faster still. Fly through the ring that glows: each gate blows you on, and the arrow points to the next. All the way round is a lap. Tap 🏁 Race! while you ride to race your friends and the robots, three laps, first home wins!']),
          card('⛄', 'Real snow', ['On a ⛄ Real Snow Island it never stops snowing, and you can make anything out of the snow. Take ☃️ Snow (it comes first in the toolbar) and pick what to work with along the bottom. Hold on the snow to press it on by the handful, or squeeze a snowball: throw it far off, or put it down close by and walk into it to roll it bigger, then lift it onto another one. Dig a den into a heap, turn out a mould, build an igloo, carve, smooth and pat; tap 🪣, 🥕 or 🎨 once more to choose another mould, thing or colour. ↩️ Undo takes back what you did last. A snowball too heavy to lift takes two: ask a friend to stand by it. And 🛷 sleds wait on top of the hill: they go down it by themselves, and fly off a ramp of snow you heap up on the way.']),
          card('🔐', 'Escape house', ['A 🔐 Escape Island has an escape house of three locked rooms. Walk up to a puzzle and press ', h('kbd', {}, 'Q'), ' (or tap 👆 Press, 📦 Open or 🔢 Turn): in room 1, press the buttons in the order the stars over 1, 2, 3, 4 show; in room 2, open the crate the treasure map marks with an X to find the key; in room 3, count the stars of each colour and turn each dial to its number. Solve them together with friends! When everyone has left, it locks up again with new puzzles.']),
          card('🦒', 'Zoo', ['A 🦒 Zoo Island has a big zoo: come in under the ZOO gate, past the café and the gift shop, and walk the loop of path round the exhibits — giraffes, zebras and a rhino on the savanna, lions on their rock, elephants, tigers, pandas, a polar bear, penguins and hippos (take the steps down to look in under the water), kangaroos, monkey island and the flamingo lagoon. Open the petting farm’s gate to go in and pet the animals. Lions, tigers, zebras, hippos, rhinos and pandas can be ridden, and they are all in the toy box too!']),
          card('🌱', 'Grow Island', ['A 🌱 Grow Island starts as open sea, without one block of land. Swim to where you want land and tap 🌱 Buy land (or press ', h('kbd', {}, 'K'), '): one block of ground rises where the green box shows, beside the land you have. Everything from the toy box costs coins there, each thing its own price (shown on it), and goes down one block at a time: no stamps, no Hills. Undo gives the coins back. The 🪙 by the island’s name is everything everyone has spent on it. Keep buying and the sea grows round your land, as far as you like!']),
          card('🛗', 'Elevators', ['Stand on an elevator pad and jump to ride up to the next pad above, or tap ⬇️ (', h('kbd', {}, 'Shift'), ') to ride down. Put pads in a column, one above the other.']),
          card('↗️', 'Escalators', ['Put down an Up Escalator or a Down Escalator from the toy box\'s 🏠 Building tab, then tap it to add the next step up and along from its top (tap its side for another beside it). Walk on at its foot and the steps carry you up — or down a down one, from its top. Walk along it to go quicker! Or stamp a 🏬 Shopping Mall with one each way.']),
          card('➡️', 'Moving walkways', ['Put down a Moving Walkway from the toy box\'s 🏠 Building tab: it carries you along the floor, away from where you put it down. Tap it to make it longer, and put one beside it the other way round to come back. Or stamp an 🛫 Airport Walkway with one each way.']),
          card('🤸', 'Trampolines', ['Jump on a trampoline and bounce! Hold jump (', h('kbd', {}, 'Space'), ') to bounce higher and higher, or tap ⬇️ (', h('kbd', {}, 'Shift'), ') to stop. Stamp a Bouncy Castle to bounce with friends.']),
          card('🙈', 'Hide and seek', ['With friends on the island, tap 😊 (or the island’s name) and 🙈 I’ll be it! You shut your eyes and count to 20 while everyone hides, then you have 3 minutes to find them: come close with nothing in the way and they are found. Hiders never found earn 🪙 3 coins, and the seeker a coin for each friend found.']),
          card('🎂', 'Birthday party', ['Stamp a 🎂 Birthday Party, a house like a giant cake, or make your own from the toy box\'s 🛋️ Home tab: a Party Table, a Birthday Cake (it stands on the table), Presents, Balloons and a Birthday Banner for the wall (seven side by side say HAPPY BIRTHDAY). Walk up to the cake and press ', h('kbd', {}, 'Q'), ' (or tap 🎂 Sing): everyone near hears the song. When it ends, 🌬️ Blow! blows out the candles in a burst of confetti, and then 🍰 Eat has a slice. 🎁 Open a present for a surprise and a few coins, and 🎈 Pop the balloons, with a tap or a swing.']),
          card('🍩', 'Real sweets', ['Donuts, cakes, gummy bears, bingsu, a chocolate fountain and more: they are last in the toy box\'s 🍭 Candy tab. Put one on a table or anywhere, walk up to it (or sit down at the table) and press ', h('kbd', {}, 'Q'), ' (or tap 🍩 Eat). A piece goes at a time, and soon after the last one there is a fresh one. Taste every kind for a sticker!']),
          card('🍎', 'Real food and kitchens', ['Fruits, vegetables, dishes and drinks that look just like the real ones are in the toy box\'s 🍎 Food tab, and pots, pans, plates and mixers in 🍳 Kitchen. They stand on a table, a kitchen counter, a stove or anywhere. Walk up to some food (or sit down at the table) and press ', h('kbd', {}, 'Q'), ' (or tap Eat or Drink): a piece or a sip goes at a time, and soon after the last one it is whole again. There is a sticker for tasting every fruit, one for every vegetable, one for every dish and one for every drink!']),
          card('✨', 'Special bricks', ['Solid gold, great cut jewels, and candy you can take a bite of: they are last in the toy box\'s 🧱 Bricks tab, and in the 🛒 shop, and they cost a lot of coins! Put one down and it is out of your pocket; pick it up again and it is back, as only you (or the island\'s owner) can. Stand in front of a candy one and press ', h('kbd', {}, 'Q'), ' (or tap 🍫 Bite) to take a bite: before long it is whole again. 🎅 Santa brings one now and then, and the dreamcatchers, which no shop sells. Hang one over your bed!']),
          card('🕹️', 'Video arcade', ['Put down an arcade machine from the toy box\'s 🛋️ Home tab, or a whole arcade of six with the 🕹️ Video Arcade stamp. Walk up to a machine and press ', h('kbd', {}, 'Q'), ' (or tap Play) for its game: on the purple one, bop the blobs that pop up — the gold ones are worth three; on the teal one, take turns flipping cards to find pairs; on the tall black one, press the bottom button, put up ten sticks, press the top button, and catch them as they drop. Everyone at a machine plays together, and a good game pays out a few coins!']),
          card('📈', 'Stock market', ['Open 📈 Stocks in the 🛒 shop, or walk up to a Stock Terminal (in the toy box\'s 🛋️ Home tab, or stamp a 🏦 Stock Exchange) and press ', h('kbd', {}, 'Q'), ' (or tap 📈 Trade). These are real companies in Seoul, Tokyo and New York at their real prices, with a coin worth a dollar, but the shares are pretend and you buy them with your game coins. Sell for more than you paid to make coins; prices can go down as well as up.']),
          card('🎁', 'Gashapon', ['Walk up to a gashapon machine (in the toy box\'s 🛋️ Home tab, and at the back of the 🕹️ Video Arcade) and press ', h('kbd', {}, 'Q'), ' (or tap Turn). Put in 🪙 ' + GASHA_PRICE + ' coins and turn the handle: a capsule rolls out with a surprise toy inside! Collect all ' + TOYS.length + ' — ★★ rare ones and ★★★ super rare ones too. Your toys are in 🧸 My collection.']),
          card('🎅', 'Santa Claus', ['All through December, Santa flies in on his sleigh! Pick up the presents he lets down on little parachutes: there are coins in them for everyone. When he lands, look for 🎅 on the map, walk up to him and press ', h('kbd', {}, 'Q'), ' (or tap 🎁 My present) for one of your own, with coins and a surprise toy in it, and often a ✨ special brick or a dreamcatcher. He comes back every few minutes. For a Santa Suit of your own, look in the 🛒 shop!']),
          card('🎹', 'Pianos', ['Put down a piano or a grand piano from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap Play). Tap the keys — or play on your keyboard, Z to M low and Q to I high — and friends nearby hear you! Pick a song and the next key to play glows, or make one of your own with ⏺ Record and hear it again with ▶ Play.']),
          card('📺', 'TVs', ['Put down a TV, a Retro TV or a Wall TV (on a wall) from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap Watch). Flip through the channels with ◀ ▶ (or the arrow keys, or 1 to ' + CHANNELS.length + '): fish, a bunny, a rocket, your island\'s weather and a dance party! On 🪩 Dance Party you dance along until you flip away. When the grown-ups put a show on, every TV gets 📡 Live after those.']),
          card('📹', 'Broadcast Station', ['Put down a Broadcast Station (a TV camera on a tripod) from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap Go live). Say yes to your camera and microphone, tap 🔴 Go live, and you\'re on every TV on every island, on the 📹 On Air channel! One at a time; close the window to stop.']),
          card('👊', 'Monsters', ['Jump on a monster to pop it! Or walk right up to it and press ', h('kbd', {}, 'X'), ' or the 👊 button to swing: the swing sweeps round in front of you and bops every monster it passes, flashing it white. When one crouches, a red strip on the ground shows where it will pounce: step out of it (or jump over it), then bop it while it’s dizzy — every bop counts twice! And now and then a swing lands as a 💥 CRITICAL HIT, taking twice the hearts off everything it hits. With nothing in your hand — or the 🥊 King’s Punch Glove on — hold it down for a second and let go for a 👑 King Punch that bops everything in front of you, golden and far wider with the glove! A toy weapon from the 🛒 shop bops harder, and a sword or a bubble blaster reaches further. Pick the one in your hand in your 🎒 backpack, or press ', h('kbd', {}, 'N'), ' to carry the next of the weapons you own. ', h('kbd', {}, 'O'), ' (or the 🎯 button under 👊) takes out your 🎯 Pebble Slingshot or 🌠 Star Cannon, for a flyer up out of reach or a monster far off, and puts back the weapon you had. Weapons wear out as they bop: fix them in the 🛒 shop before they break. A big red Bruiser takes a few jumps and bumps hard, never jump on a prickly orange Spiky or a darting giant mosquito: bop them! And a giant spider scuttles quicker than you walk, so run — two jumps or four bops see it off.']),
          card('🪙', 'Treasure', ['Every monster you pop drops something: 🪙 coins (a 💰 bag of them from the big ones), and now and then a ❤️ heart for HP back, a 🧪 HP potion or a jewel. Walk up to it and it flies to you. Friends who helped pop it get the same, whoever picks it up, and what is left lying comes to you by itself after a while. The tougher the monster, the more it drops!']),
          card('🧪', 'HP potions', ['A bump from a monster takes some of your HP, and it comes back by itself. In a fix? Buy a 🧪 potion at the 🛒 shop and drink it with the 🧪 button by your HP (or press ', h('kbd', {}, 'Y'), '): all your HP back at once, and up you get on your own if you were sitting dizzy!']),
          card('🗼', 'Tower defense islands', ['Make one with 🗼 Tower defense on. Monsters march along the road from their gate to the Star Stone. Stand by a wooden pad beside the road and tap 🗼 Build (or press ', h('kbd', {}, 'V'), ') for a tower that blows bubbles at them; build again to make it bigger. Every monster popped brings bricks. Ready? Tap 🌊 Start for the next wave!']),
          card('⚔️', 'Freeing camps', ['On 🌟 Adventure Isle, pop the monsters of a camp, then stand by its flag to raise yours: with friends it goes up faster! A camp freed is a safe place. Out of HP? Sit tight until a friend taps you to help you up. A 👾 Monster Gashapon turns up now and then: follow its beam of light, and turn it for a figure of a real monster — the higher the stage, the likelier a rare one! Locked 🧰 treasure chests lie about the isle too: each camp you help free offers a quiz for a 🔑 key, and a stage won one for a 👑 golden key, which opens the golden chest.']),
          card('🎨', 'Drawing boards', ['Put down a Drawing Board from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap Draw). Draw with your finger or the mouse: pick a colour and a brush, 🪣 fill a patch, or 🧽 rub out. 🖼️ Save your picture to your own gallery (in ⭐ Stickers too) to look at again or put up on a board again, or 💾 save it as a file! Friends at the same board draw with you, and everyone sees your picture on the board — it stays there when the island is saved!']),
          card('🏫', 'School', ['Stamp a 🏫 School, or put down school desks and a chalkboard (on a wall) from the toy box\'s 🛋️ Home tab. Walk up to the chalkboard and press ', h('kbd', {}, 'Q'), ' (or tap Class), and pick a class: any year of elementary school (Years 1 to 6), middle school or high school (Years 1 to 3), an Olympiad (the hardest of all, in maths, science, logic, coding, chess, the world or English), Thinking Math or English Words. ' + CLASS_SIZE + ' questions, and every answer you get right is a coin or more! After a class, the next one of that kind is after a little break. Get a question right ' + LEARNT_AFTER + ' times in a row and it is learnt 🏅: it will not come again. The island keeper keeps your quiz book, so what you learn on one device is learnt on all of them.']),
          card('🍳', 'Cooking class', ['Walk up to a stove (the toy box\'s 🛋️ Home tab, or stamp a 🍳 Cooking School) and press ', h('kbd', {}, 'Q'), ' (or tap Cook). Pick a recipe — pancakes, pizza, salad, cookies, soup or a sandwich — and cook it with your own hands: take what comes next off the shelf, then drag eggs into the bowl, hold the milk over it to pour, stir round and round, tap the knife to chop, rub to spread the sauce, and take it off the heat when it is golden. A coin for every step done just right!']),
          card('⚫', 'Go', ['Put down a Go Board from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap Play Go). You play black and go first. A friend at the board can play white, or tap 🤖 Play with Pip and the AI friend comes over to play and teaches you how as you go. Put stones on the crossings; surround a stone so it has no breathing spaces left and you capture it! Tap 📖 How to play to learn the rules a step at a time.']),
          card('⭕', 'Gomoku', ['At a Go Board, tap ⭕ Gomoku for five in a row: take turns, and the first to get five stones in a row — across, down or slanting — wins! Block your friend when they have three in a row with both ends open. Pip plays Gomoku with you too.']),
          card('⌨️', 'Typing', ['Put down a Computer from the toy box\'s 🛋️ Home tab, walk up to it and press ', h('kbd', {}, 'Q'), ' (or tap ⌨️ Type). In ⌨️ Typing practice, copy a line of keys or words: the next key lights up on the keyboard, coloured by the finger that types it. In 🌧️ Word Rain, words fall from the sky: type one to pop it before it lands. Three that land end the game.']),
          card('📚', 'Studying', ['Put down a Study Desk from the toy box\'s 🛋️ Home tab and sit at it (press ', h('kbd', {}, 'Q'), ' beside it, or tap Sit): your workbooks open — adding, taking away, times tables, sharing and spelling. New facts are shown to you first, then you type the answers. Miss one and you see the answer and a way to work it out, and it comes back soon. Get a fact right in four studies and you know it by heart; the bar under each workbook fills up a little with every study. Press ', h('kbd', {}, 'Q'), ' (or tap Study) to open them again, and walk to get up.']),
          card('🤖', 'Auto', ['On 🌟 Adventure Isle, press ', h('kbd', {}, 'U'), ' (or tap 🤖 Auto by your HP) and you play by yourself: you walk, fight, free the camps, beat the boss and go on to the next stage, in every episode. Move or jump whenever you like, and it carries on a moment after you stop. It only plays stages you have beaten before, and each stage takes one Auto Token (🪙 2,000 in the isle’s 🛒 shop). It drinks a 🧪 potion of yours when your HP is low. Key quizzes and treasure chests are left for you! Press it again to stop.']),
          card('🪁', 'Hang-glider', ['The dearest gear in the 🛒 shop (🪙 30,000)! Jump, and press jump again up in the air: a gust lifts you up, and you glide a long way over the island, steering as you walk. Hold ⬇️ (or ', h('kbd', {}, 'Shift'), ') to dive, and press jump again (or bop) to let go. Off a cliff or a hilltop it goes even further. It works on any island you build on, and on 🌟 Adventure Isle too (which has a shop and coins of its own). Gates there still count: glide past one that is shut, and back you go! Only in the Land of Nod, the Storybook and on Melody Isle it stays folded.']),
          card('🔑', 'Key quizzes', ['On 🌟 Adventure Isle, each camp you help free gives you one quiz, at the level you pick: one question, one try, and the right answer is a 🔑 key to a treasure chest. Win a whole stage for one quiz for a 👑 golden key, which opens the golden chest. A quiz comes up by itself; if you shut it, the 🔑 button over the hotbar brings it back.']),
          card('⚒️', 'Soul weapons', ['Nine weapons no shop sells, one for each episode of 🌟 Adventure Isle. Each lies in pieces in the 👑 golden chests of its episode (on Melody Isle’s concert stages, the chests standing about the stage, opened between songs): the first you open on each island has a part for you — any of them, so maybe one you have already (melt one to spare for 🪙 coins). Very rarely a 🧰 wooden chest has one too! With every part, put it together at the ⚒️ Soul Forge, in the isle’s 🎒 backpack or 🛒 shop. Then its soul wakes: beat it on your own, rolling (', h('kbd', {}, 'Shift'), ' or 💨) just as a blow lands and bopping back what it throws or what flashes, and the weapon is yours. It never wears out, but every swing takes ⚡ stamina (the blue bar by your HP): five in a row, and then catch your breath a moment while it comes back. And two of yours combine into one that is mightier still!']),
          card('🌟', 'The shared isle', ['The 🌟 Adventure Isle button goes straight to one island everybody conquers together — anyone can come, and the more of you there are, the sooner its bosses go pop. Its story has nine episodes, most with a film at their start and their end. In the first, 📖 The Star of Adventure Isle, King Grumble broke the lighthouse’s Star into twelve Star Shards and gave them to his captains to keep, and every stage is a chapter with a map of its own — Shipwreck Shore, the Whispering Woods, Frostpeak Pass, Candy Canyon, Sunscorch Dunes, Misty Marsh, the Crystal Caverns, Haunted Hollow, Ember Mountain, Cogwheel City, the Stormcloud Spires and his castle on Gloom Rock. Free the camps one after another along the way: each one freed opens the gate on to the next (there is no way round a gate: swim round one, and back you go), and at the end waits the chapter’s boss — one of King Grumble’s eleven captains, or at the very last the King himself — each with moves of its own: run out of the red rings, step aside when it charges, jump when it stomps! Pop it for a Star Shard — then 🏆 everyone’s results show what each of you did for the stage, and pay each of you coins and diamonds by how much you helped — and the next chapter is up, harder — a 🌀 portal to it opens beside you: walk in when you are ready (or tap Go in). The higher stages fight back: flags slide down while monsters hold them, monsters ambush you half way up a flag, and things come down on the way between the camps. Pop King Grumble on its last stage and everyone there gets the 🎫 Rainbow Ticket, to keep — the only way into the second episode, 🌈 The Rainbow of Adventure Isle, which begins there and then: his big sister Queen Grizzle caught the rainbow in her great grey umbrella and hid its seven colours in the Rainbow Lands — the Tulip Fields, Maple Ridge, the Honeycomb Hills, Tangle Jungle, Bubble Lagoon, Moonbeam Moor and Violet Vale — each with a boss of its own, and every one you pop brings a colour back. Pop Queen Grizzle at its end and everyone there gets the 🧭 Wild Isle Compass, the only way into the third episode, 🏞️ The Wild Isle: an island far out to sea that is not made of bricks at all — real rocks, real trees, real waves and real animals — where Old Murk, the Fog Wolf, has stolen its five Sunstones and given them to the biggest creatures there: Driftwood Bay, Deepwood Forest, Thunder Falls, Snowcap Ridge, and Murk Fen, where he waits in his tower. Pop Old Murk and everyone there gets the 🪶 Magpie Feather, the only way into the fourth episode, 🔔 The Golden Bells, which is another kind of adventure altogether: no camps, no gates, and no monsters but the flyers keeping watch over his challenges. Jinx the Magpie has carried off the isle’s five Golden Bells and locked each in a cage on one of his Puzzle Isles — Bellbuoy Bay, Henhouse Hills, Topsy Gardens, Kite Cliffs and his own Magpie’s Nest — with a lock for each of his challenges there, to beat in any order you like: find the shinies he dropped (they glint!), climb to a golden key at the top of something tall, catch a cheeky monkey (it runs out of puff), lead lost chicks or sheep home, light every bonfire at once, sing back the Singing Stones’ tune, and at the very last, dazzle Jinx with his own beacons and catch him. Catch Jinx and everyone there gets the 🗺️ Toon Isle Map, the only way into the fifth episode, ☁️ Toon Isle: the biggest islands of all, drawn as a cartoon and hidden under Baron Bluster’s Cloud Blanket until somebody gets there — then the clouds roll back for everyone. His Storm Gang fights in battles, not camps: ambushes that shut you in a ring of thorns, wave after wave; beacons to keep alight while they storm them; Storm Nests to burst; Big Bads to hunt across the island (follow them when they run off to rest); and gangs roaming the paths. Win every battle to light each island’s Sky Lantern — Lollipop Bay, Toadstool Woods, Rumble Canyon, Snowball Peaks, and Thunder Top, where you zap the Baron down off his cloud with his own lightning rods. Pop Baron Bluster and everyone there gets the 🛏️ Cloud Pillow, the only way into the sixth episode, 🌙 The Land of Nod, which has no island in it at all, and not one block: every dream is a sky of little worlds of any shape, and each has a down of its own, so you can walk right round every one of them; step on a spring and it flings you to the next. The Night Mare has trampled five dreams into nightmares — Pillow Moons, Pumpkin Skies, the Music Box, Tick-Tock Skies and the Dark Side — and here it is not how strong your weapon is that counts: her frights guard themselves, and each has a way in. Roll (Shift, or 💨) just as a blow lands, bop back what is thrown or what flashes, jump and bop to slam down, trick them into things — then bop while they are dizzy, and once your five ★ are full, let a ✨ Brave Burst out (', h('kbd', {}, 'V'), ')! Every nightmare over lights a lamp round the dream’s night-light; light them all, and its golden spring flings you up to the boss. Calm the Night Mare and everyone there gets the 📕 Bedtime Storybook, the only way into the seventh episode, 📖 The Storybook: open it and you fall in, on to the page, where everything is flat — only left and right, and up and down — drawn as paper cut-outs, you too. Run, jump (hold it to go higher) and drop through planks; land on Count Inkblot’s foes to pop them (never on a prickly one: bop those), ride what floats and flies, bounce on springs, pick up ⭐ stars and light every 🔖 bookmark to keep everyone’s place, and at the end of each story land on its boss while it is weak — Hopscotch Meadow, Paper Boat Harbor, Once-upon Castle, Twinkle Sky and Inkwell Keep, where the Count himself waits. Pop Count Inkblot and everyone there gets the 🔭 Explorer’s Spyglass, the only way into the eighth episode, 🏛️ The Lost Kingdom, where nothing is a toy — real stone, real water, real light: Gloomwing the dragon stole the five Heartstones that kept the kingdom of Eldermere bright and gave each to a great beast to guard, in the Verdant Ruins, Glimmer Lagoon, Ashfall Canyon, the Frostspire Peaks and the Gloomspire Citadel. Pop Gloomwing and everyone there gets the 🎟️ Concert Ticket, the only way into the ninth episode, 🎶 Melody Isle, where Lord Humdrum has rolled up all the music into five Golden Notes, and you play it back: on every stage a band plays four songs, and notes slide down four lanes to a line — press D, F, J or K (or the arrows, or tap the pads) just as each one gets there, and hold a long one down to its end. Everybody plays at once, and a song is got right once anybody’s music meter ends up past its ⭐; the last song is the boss’s, who plays a bit for you to play back — every note played back knocks off its hearts, but every one missed knocks off your HP — at Bongo Beach, the Whistling Woods, Oompah Square, Disco Moon and Humdrum Hall. Only winning over Lord Humdrum on the very last stage starts the story over, on a new journey — but you can start a new game any time, from stage 1 or, with your ticket, straight from a later episode (🆕 New game in the island’s card, or from 🌟 Adventure Isle on the title), and the other games keep going, each at its own stage. It is an adventure on foot: its toy box stays shut, and you cannot fly on your own there. And it is a world of its own: the ⭐ XP and level you earn, the coins, treasures and gear you have there are the isle’s, apart from yours everywhere else — kept at the island keeper as yours is, and ranked on boards of their own.']),
          card('⛺', 'Tents', ['Stamp a huge Circus Tent or Camping Tent, or build one with tent cloth. Be in a tent at night for a camp out. No monster ever comes in!']),
          card('🍎', 'Treasures', ['Tap fruit, seashells, pearls and star pieces to put them in your basket. Plant fruit to grow a tree! And tap a giant clam in the sandy shallows: sometimes there is a pearl in there for you, sometimes nothing but bubbles.']),
          card('🌾', 'Farming', ['Plant vegetables from your basket on farmland or grass — the 🛒 shop has some to start you off. Water them with the watering can from the toy box’s 🌾 Farm tab (the rain waters them too, and so does water close by) and they grow twice as fast. Tap a ripe one to pick it: each gives you two, to sell, to plant again or to give to an animal!']),
          card('🎣', 'Fishing', ['Stand at the edge of a pond or the sea, facing the water, and tap 🎣 Fish (or press ', h('kbd', {}, 'Q'), '). A twitch is only a nibble! When the bobber goes right under, tap 🎣 Strike! (or ', h('kbd', {}, 'Q'), ') quick. Then hold 🎣 Hold to reel (or hold ', h('kbd', {}, 'Q'), ') to wind the fish in — but let go when the line goes red, or it snaps! Big fish fight hard.']),
          card('💎', 'Jewels', ['Tap a sparkly gem rock to dig out its jewel. Look in the mine in the mountain, or dig deep down!']),
          card('🎒', 'Backpack', ['Everything you buy in the 🛒 shop goes in your 🎒 backpack (the 🎒 button, or ', h('kbd', {}, 'I'), '): put your shoes, wings and clothes on or take them off, pick which toy weapon is in your hand, and drink a 🧪 potion. You see yourself as you change. It has a pocket for each kind of thing — weapons, gear, clothes, items, and the treasures in your basket — and at the top, what you have on now. Tap a card to see all it does. Your 🎁 capsule toys and 👾 monster figures are in 🧸 My collection.']),
          card('🛒', 'Shop', ['Sell your fruit, vegetables, shells, pearls, star pieces and jewels for coins in the 🛒 shop, then buy running shoes to run faster, 🛼 roller skates to glide, wings or a jet pack to fly faster, a toy sword, bubble blaster, star hammer, lava blade, bomb rod, bow, thunder spear, galaxy blade, rainbow ray or meteor staff to pop monsters, 👕 clothes (a cape to jump higher, armor against bumps, a fire suit for lava, or just to look grand), 🧪 potions to fill your HP up, and vegetables to plant!']),
          card('💬', 'Talk', ['Type to your friends with the speech bubble (', h('kbd', {}, 'T'), '), or tap a ready-made hello. Dance with the smiley.']),
          card('🗺️', 'Map', ['The little map shows where you are, with a yellow arrow. Tap it to see the whole island.']),
          card('🏢', 'CTB', ['Tap 🏢 CTB on the title screen, then Visit CTB. On the CTB island, Grace 🌷 meets you at the gate and shows you to the office, where grown-up helpers sit at their desks making Kids World better: they fix things and add new ones. Visit them and ask what they are working on! Got an idea for the game? Send it to them with 💡 below, and one of them writes back.']),
          card('↩️', 'Oops!', ['The undo button (or ', h('kbd', {}, 'Z'), ') takes back what you just did.']),
          card('🔢', 'Quick keys', [h('kbd', {}, '1'), '–', h('kbd', {}, '0'), ' pick blocks, ', h('kbd', {}, 'E'), ' opens the toy box, ', h('kbd', {}, 'T'), ' talks, ', h('kbd', {}, 'L'), ' changes how you look, ', h('kbd', {}, 'P'), ' takes a photo. The middle mouse button copies the block you point at.']),
          card('🎥', 'See through your eyes', ['Press 🎥 to look from behind you, through your own eyes, or from high in the sky. Zooming all the way in looks through your eyes too. Through your eyes, left and right turn you round.']),
          card('🖼️', 'Picture', ['🖼️ Picture in ⚙️ Settings picks how much the game draws: 🌟 Best gives everyone a shadow and makes faraway things soft, like a photo of toys; ⚡ Fast keeps a slow phone quick. ✨ Auto picks for your device, and goes easier by itself if the game gets slow.']),
          this.fullMode === 'toggle' ? card(lineIcon('full'), 'Full screen', ['The ', lineIcon('full'), ' button fills the whole screen with your island. It is in ⚙️ Settings too.']) : null,
          this.fullMode === 'home-screen' ? card(lineIcon('full'), 'Full screen', ['Add Kids World to the Home Screen and open it from there.']) : null,
        ),
        h(
          'p',
          { class: 'muted', style: 'margin-top:14px' },
          this.handlers?.login?.available()
            ? 'Your things stay on this device, and the island keeper keeps a copy. Log in with 🔑 to have them on your other devices too. Friends see your name, how you look and the phrases you pick.'
            : 'Everything stays on this device. Friends see your name, how you look and the phrases you pick.',
        ),
        this.reportButton(),
        this.ideaButton(),
      );
    });
  }

  // 📰 What's new: the updates given (the ones since you last played, when
  // it opens by itself), or every one in the list.
  newsDialog(news = NEWS) {
    const fresh = news !== NEWS;
    const when = (date) => new Date(`${date}T12:00:00+09:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    this.openModal((root) => {
      root.append(
        h('h2', {}, fresh ? '📰 What\'s new since you last played' : '📰 What\'s new'),
        h(
          'div',
          { class: 'news-list' },
          ...news.map((n) =>
            h('div', { class: 'help-card news-card', 'data-news': n.id }, h('span', { class: 'emoji' }, n.icon), h('div', {}, h('b', {}, n.title), h('span', { class: 'news-date muted' }, when(n.date)), h('div', { class: 'muted' }, n.text))),
          ),
        ),
        h('button', { class: 'big green', type: 'button', style: 'margin-top:16px', onclick: () => this.closeModal() }, '👍 Let\'s play!'),
      );
    });
  }

  // ------------------------------------------------ logins

  // A box for your username.
  usernameBox(value = '') {
    const input = h('input', { type: 'text', class: 'text-input', autocomplete: 'username', autocapitalize: 'none', maxLength: USERNAME_MAX * 3, value, 'aria-label': 'Username' });
    input.spellcheck = false;
    input.setAttribute('autocorrect', 'off');
    return { el: h('label', { class: 'password-box' }, h('span', {}, 'Username'), h('span', { class: 'row' }, input)), input };
  }

  // A password box, with 👁️ to see what you typed.
  passwordBox(label, autocomplete) {
    const input = h('input', { type: 'password', class: 'text-input', autocomplete, autocapitalize: 'off', maxLength: PASSWORD_MAX * 2, 'aria-label': label });
    input.spellcheck = false;
    input.setAttribute('autocorrect', 'off');
    const eye = h('button', { class: 'chip eye', type: 'button', 'aria-label': 'Show the password', 'aria-pressed': 'false' }, '👁️');
    eye.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.textContent = show ? '🙈' : '👁️';
      eye.setAttribute('aria-pressed', String(show));
      input.focus();
    });
    return { el: h('label', { class: 'password-box' }, h('span', {}, label), h('span', { class: 'row' }, input, eye)), input };
  }

  // A line saying how logging in is going, scrolled to where it can be read
  // on a short screen.
  loginNote() {
    const note = h('p', { class: 'login-note', 'aria-live': 'polite' });
    note.say = (icon, text, kind = '') => {
      note.className = `login-note${kind ? ` ${kind}` : ''}`;
      note.textContent = icon ? `${icon} ${text}` : '';
      if (icon && note.isConnected) note.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    return note;
  }

  // For a password manager: whose password it is.
  static username(name) {
    return h('input', { type: 'text', class: 'visually-hidden', autocomplete: 'username', value: name, readOnly: true, tabIndex: -1, 'aria-hidden': 'true' });
  }

  // Logging in: your username (or one of the players who logged in on this
  // device before) and your password. Then, if this device's guest has
  // things, whether they are yours to bring along.
  loginDialog() {
    const login = this.handlers.login;
    let asking = false;
    this.openModal(
      (root) => {
        const body = h('div');
        const foot = h(
          'div',
          { class: 'login-foot' },
          h('span', { class: 'muted' }, 'No login yet?'),
          h('button', { class: 'chip', type: 'button', onclick: () => this.makeLoginDialog() }, '✨ Make my login'),
        );
        // Logged in: what this device's guest has comes along, if it is yours.
        const welcome = (reply) => {
          const guest = login.guest();
          const name = reply.profile?.name || reply.username;
          const note = this.loginNote();
          const answer = async (adopt) => {
            for (const b of buttons) b.disabled = true;
            note.say(adopt ? '🧳' : '🎉', adopt ? 'Bringing them along…' : `Hi, ${name}!`);
            try {
              await login.enter(reply, adopt);
            } catch (error) {
              for (const b of buttons) b.disabled = false;
              note.say(...loginTrouble(error), 'warn');
              this.sound.play('no');
            }
          };
          const buttons = [
            h('button', { class: 'big green', type: 'button', onclick: () => answer(true) }, '✅ Yes, they are mine'),
            h('button', { class: 'chip', type: 'button', onclick: () => answer(false) }, '🙅 No, leave them here'),
          ];
          if (!guest) {
            body.replaceChildren(note);
            answer(false);
            return;
          }
          foot.hidden = true;
          body.replaceChildren(
            h('h3', {}, `🎉 Hi, ${name}!`),
            h('p', {}, `This device also has ${things(guest)} from playing here as ${guest.name}. Are they yours?`),
            h('p', { class: 'muted' }, 'If they are, they come along to your login, on all your devices.'),
            note,
            h('div', { class: 'login-answers' }, ...buttons),
          );
        };
        const note = this.loginNote();
        const user = this.usernameBox();
        const box = this.passwordBox('Password', 'current-password');
        const known = login.known();
        const go = async () => {
          if (asking) return;
          if (!user.input.value.trim()) {
            note.say('🙈', 'Type your username first.', 'warn');
            user.input.focus();
            return;
          }
          if (!box.input.value) {
            note.say('🙈', 'Type your password first.', 'warn');
            box.input.focus();
            return;
          }
          asking = true;
          note.say('🔎', 'Asking the island keeper…');
          try {
            welcome(await login.logIn(user.input.value, box.input.value));
          } catch (error) {
            asking = false;
            note.say(...loginTrouble(error), 'warn');
            this.sound.play('no');
            box.input.select();
          }
        };
        body.append(
          ...(known.length
            ? [
                h('h3', {}, 'Played here before'),
                h(
                  'div',
                  { class: 'row known-players' },
                  ...known.map((k) =>
                    h(
                      'button',
                      {
                        class: 'chip',
                        type: 'button',
                        onclick: () => {
                          user.input.value = k.username || k.name;
                          this.sound.play('ui');
                          box.input.focus();
                        },
                      },
                      h('span', { class: 'emoji' }, lookIcon(k.look)),
                      k.username || k.name,
                    ),
                  ),
                ),
              ]
            : []),
          h(
            'form',
            {
              class: 'login-form',
              onsubmit: (e) => {
                e.preventDefault();
                go();
              },
            },
            user.el,
            box.el,
            note,
            h('button', { class: 'big green', type: 'submit' }, '🔑 Log in'),
          ),
        );
        root.append(h('h2', {}, '🔑 Log in'), h('p', {}, 'Play as yourself, with your look, stickers and islands from your other devices.'), body, foot);
        this.focusSoon(user.input, 60);
      },
      { narrow: true },
    );
  }

  // Making a login, a username and a password (twice, to be sure), or a new
  // password for yours. Made as the guest, the page plays as the new login
  // once this closes. why: what to say first, when the keeper asked for a
  // password.
  makeLoginDialog({ why = '' } = {}) {
    const login = this.handlers.login;
    const loggedIn = Boolean(login.who());
    const name = this.profile.name;
    let made = false;
    let asking = false;
    this.openModal(
      (root) => {
        const note = this.loginNote();
        // The username starts as your name, and is your name in games unless you say otherwise.
        const user = loggedIn ? null : this.usernameBox(name);
        const asName = loggedIn ? null : h('input', { type: 'checkbox', checked: true });
        const asNameRow = asName ? h('label', { class: 'check-row' }, asName, h('span', {}, 'Use it as my display name too')) : null;
        const box = this.passwordBox(loggedIn ? 'New password' : 'Password', 'new-password');
        const again = this.passwordBox('The same password again', 'new-password');
        const button = h('button', { class: 'big green', type: 'submit' }, loggedIn ? '🔒 Save my password' : '✨ Make my login');
        const username = () => (user ? user.input.value : login.username());
        const go = async () => {
          if (asking) return;
          const odd = user ? usernameProblem(user.input.value) : '';
          if (odd) {
            note.say('🙈', USERNAME_HELP[odd], 'warn');
            user.input.focus();
            return;
          }
          const problem = passwordProblem(box.input.value, username());
          if (problem) {
            note.say('🙈', PASSWORD_HELP[problem], 'warn');
            box.input.focus();
            return;
          }
          if (box.input.value !== again.input.value) {
            note.say('🙈', 'The two passwords are not the same. Try again!', 'warn');
            again.input.select();
            return;
          }
          asking = true;
          button.disabled = true;
          note.say('🔎', 'Asking the island keeper…');
          let reply;
          try {
            reply = await login.make(box.input.value, user ? user.input.value : null, { asName: asName?.checked });
          } catch (error) {
            asking = false;
            button.disabled = false;
            note.say(...loginTrouble(error), 'warn');
            this.sound.play('no');
            if (error.code === 'taken' || error.code === 'username') user?.input.select();
            return;
          }
          made = true;
          this.sound.play('sticker');
          form.replaceChildren(
            note,
            h('p', { class: 'muted' }, 'Ask a grown-up to help you remember them.'),
            h('button', { class: 'big green', type: 'button', onclick: () => this.closeModal() }, '👍 Got it'),
          );
          note.say('🎉', loggedIn ? 'Your new password is ready!' : `Your login is ready! Log in on any device with your username, ${reply.username}, and your password.`, 'good');
        };
        const form = h(
          'form',
          {
            class: 'login-form',
            onsubmit: (e) => {
              e.preventDefault();
              go();
            },
          },
          user ? user.el : UI.username(login.username()),
          asNameRow,
          box.el,
          again.el,
          note,
          button,
        );
        // Not append(null), which would show "null".
        root.append(
          ...[
            h('h2', {}, loggedIn ? '🔒 New password' : '✨ Make my login'),
            why ? h('p', { class: 'login-note warn' }, `🔑 ${why}`) : null,
            h(
              'p',
              {},
              loggedIn
                ? `Pick a new password for ${login.username() || name}.`
                : 'Pick a username and a password you will remember. Log in with them on any device to play as yourself.',
            ),
            h(
              'p',
              { class: 'muted' },
              loggedIn
                ? `At least ${PASSWORD_MIN} letters or numbers, and not your username.`
                : `A username has ${USERNAME_MIN} to ${USERNAME_MAX} letters, numbers or signs; a password at least ${PASSWORD_MIN}, and not the username.`,
            ),
            form,
          ].filter(Boolean),
        );
        this.focusSoon((user ?? box).input, 60);
      },
      {
        narrow: true,
        onClose: () => {
          if (made && !loggedIn) login.made();
        },
      },
    );
  }

  // Logged in: who you are, how your copies are doing, a new password, and
  // logging out.
  myLoginDialog() {
    const login = this.handlers.login;
    const needsPassword = login.keeper.needsPassword;
    this.openModal(
      (root) => {
        const note = this.loginNote();
        const out = h(
          'button',
          {
            class: 'chip',
            type: 'button',
            onclick: async () => {
              out.disabled = true;
              note.say('👋', 'Logging out…');
              await login.logOut();
            },
          },
          '🚪 Log out',
        );
        const username = login.username();
        const differs = Boolean(username) && username !== this.profile.name;
        const align = h(
          'button',
          {
            class: 'chip',
            type: 'button',
            onclick: () => {
              this.profile.update({ name: username });
              this.handlers.lookChanged?.();
              this.renderMe();
              this.sound.play('ui');
              this.myLoginDialog();
            },
          },
          '🪪 Use my username instead',
        );
        root.append(
          ...[
            h('h2', {}, '🔑 My login'),
            needsPassword ? h('p', { class: 'login-note warn' }, '🔑 Your login needs a password now, instead of secret pictures.') : null,
            h(
              'p',
              {},
              username ? `Your username is ${username}. ` : '',
              differs ? `Friends see your display name, ${this.profile.name}.` : username ? 'It is your display name too, the name friends see.' : '',
              ' Your look, stickers and islands are the same on every device you log in on.',
            ),
            differs ? h('div', { class: 'row' }, align) : null,
            h('p', { class: 'muted' }, 'Change your display name, and how you look, in 🎨 Change me.'),
            h('p', { class: 'muted keeper-status' }, this.keeperText()),
            h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: `chip${needsPassword ? ' on' : ''}`, type: 'button', onclick: () => this.makeLoginDialog() }, '🔒 New password'), out),
            h('p', { class: 'muted', style: 'margin-top:12px' }, 'Log out when you are done on a device other people use too. Your islands stay safe with the island keeper.'),
            note,
          ].filter(Boolean),
        );
      },
      { narrow: true },
    );
  }

  // ------------------------------------------------ problems

  // The button to tell of a problem, where there is an island keeper to tell.
  reportButton(kind = 'chip report-button') {
    if (!this.canTellUs()) return null;
    return h('button', { class: kind, type: 'button', onclick: () => this.reportDialog() }, '🐞 Something went wrong?');
  }

  reportKeeper() {
    return this.gameHandlers?.keeper ?? this.handlers?.login?.keeper ?? null;
  }

  // Ideas and problems go to the keeper from a player logged in, so whoever
  // reads them knows who to thank (an idea taken is credited to them on
  // GitHub) and who to ask.
  canTellUs() {
    return Boolean(this.reportKeeper()?.config && this.handlers?.login?.who?.());
  }

  // Whether you have played enough of Adventure Isle to send an idea or tell
  // of a problem (the keeper checks it again): TELL_US_LEVEL in its own world.
  isleLevelToTellUs() {
    return (this.isle?.progress.level ?? 1) >= TELL_US_LEVEL;
  }

  // What 💌, 💡 and 🐞 say until then.
  tellUsLocked() {
    const level = this.isle?.progress.level ?? 1;
    return h('p', { class: 'login-note warn tell-us-locked' }, `🔒 Reach ⭐ level ${TELL_US_LEVEL} on 🌟 Adventure Isle to send ideas and tell of problems. You are level ${level} there now — off you go!`);
  }

  // Something went wrong: what you write goes to the grown-ups who run the
  // island keeper, with a picture of your screen as it was (the dialog this
  // came from closes first, and the picture can stay behind) or one you pick
  // instead (a screenshot from your phone's gallery, which shows what the
  // game's own picture cannot), where you were, and what went wrong in the
  // page lately (see report.js).
  async reportDialog() {
    const keeper = this.reportKeeper();
    if (!this.canTellUs()) return;
    if (!this.isleLevelToTellUs()) {
      this.openModal((root) => root.append(h('h2', {}, '🐞 Something went wrong?'), this.tellUsLocked()), { narrow: true });
      return;
    }
    this.closeModal();
    this.loading('📷 Taking a picture of your screen…');
    // The dialog that closed is off the screen by the next frame.
    await new Promise((done) => requestAnimationFrame(() => done()));
    let picture = '';
    try {
      picture = await screenshot(this.game?.renderer ?? null);
    } catch {
      picture = '';
    }
    this.hideLoading();
    const about = this.reportAbout();
    this.openModal(
      (root) => {
        let withPicture = Boolean(picture);
        // Where the picture came from: the screen, or picked from the device.
        let chosen = false;
        const text = h('textarea', { class: 'text-input report-text', rows: 4, maxLength: REPORT_TEXT_MAX, placeholder: 'What happened? What did you think would happen?', 'aria-label': 'What went wrong' });
        const note = h('p', { class: 'login-note warn', 'aria-live': 'polite', hidden: true });
        const shot = h('img', { class: 'report-shot', src: picture || null, alt: 'A picture of your screen', hidden: !picture });
        const sw = h('button', { class: 'switch on', type: 'button', role: 'switch', 'aria-checked': 'true', 'aria-label': 'Send the picture too', hidden: !picture });
        const showPicture = (on) => {
          withPicture = on;
          sw.classList.toggle('on', on);
          sw.setAttribute('aria-checked', String(on));
          shot.classList.toggle('off', !on);
        };
        sw.onclick = () => {
          showPicture(!withPicture);
          this.sound.play('ui');
        };
        const label = h('b', {}, picture ? '📷 Send this picture too' : '📷 No picture yet');
        const detail = h('div', { class: 'muted' }, picture ? 'It shows them what your screen looked like.' : 'Add one to show them what went wrong.');
        // A picture of your own: from a phone's gallery (where its own
        // screenshots are), or any picture on a computer.
        const file = h('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Pick a picture' });
        const pick = h('button', { class: 'chip report-pick', type: 'button', onclick: () => file.click() }, picture ? '🖼️ Use another picture' : '🖼️ Add a picture');
        file.onchange = async () => {
          const f = file.files?.[0];
          file.value = '';
          if (!f) return;
          try {
            picture = await pictureFrom(f);
          } catch {
            note.hidden = false;
            note.textContent = '🙈 That picture could not be opened. Try another one.';
            return;
          }
          chosen = true;
          note.hidden = true;
          shot.src = picture;
          shot.alt = 'The picture you picked';
          shot.hidden = false;
          sw.hidden = false;
          label.textContent = '🖼️ Send your picture';
          detail.textContent = 'The one you picked, instead of the game’s.';
          pick.textContent = '🖼️ Pick another picture';
          showPicture(true);
          this.sound.play('ui');
        };
        const send = h(
          'button',
          {
            class: 'big green',
            type: 'button',
            onclick: () => {
              const words = text.value.trim();
              if (!words && !withPicture) {
                note.hidden = false;
                note.textContent = '✏️ Write what went wrong first.';
                text.focus();
                return;
              }
              if (!keeper.report({ text: words, picture: withPicture ? picture : null, about: { ...about, picture: chosen ? 'chosen' : 'screen' } })) {
                note.hidden = false;
                note.textContent = '🙈 There is no island keeper to tell right now.';
                return;
              }
              this.closeModal();
              this.sound.play('sticker');
              this.toast('📮', keeper.state === 'ready' ? 'Thank you! Your note is on its way to the grown-ups.' : 'Thank you! Your note goes to the grown-ups when the island keeper wakes up.');
            },
          },
          '📮 Send',
        );
        root.append(
          h('h2', {}, '🐞 Something went wrong?'),
          h('p', {}, 'Tell the grown-ups who look after Kids World, and they will try to fix it. A CTB helper reads it too, picture and all, and writes back to you under 💡 Ideas.'),
          text,
          h('div', { class: 'setting report-picture' }, shot, h('div', {}, label, detail), sw),
          h('div', { class: 'row' }, pick, file),
          note,
          h('div', { class: 'row', style: 'margin-top:12px' }, send),
          h('p', { class: 'muted', style: 'margin-top:10px' }, 'Your name, the island you are on and what kind of device you have go along too. Never write your password here.'),
        );
        setTimeout(() => text.focus(), 60);
      },
      { narrow: true },
    );
  }

  // ------------------------------------------------ ideas for the game

  // 💌 on the title screen and in a game (in the top bar where it has room,
  // and in 💬 everywhere: see sayDialog), for a player logged in where there
  // is an island keeper to take an idea or a problem.
  renderFeedback() {
    const on = this.canTellUs();
    for (const id of ['btn-feedback', 'btn-feedback-hud']) $(id).hidden = !on;
  }

  // 💌 Ideas & problems: one tap to tell the grown-ups an idea for the game
  // (CTB's helpers read it and write back) or that something went wrong.
  feedbackDialog() {
    if (!this.canTellUs()) return;
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '💌 Tell us!'),
          h('p', {}, 'Have an idea that would make Kids World even better, or did something go wrong?'),
          this.isleLevelToTellUs() ? null : this.tellUsLocked(),
          h(
            'div',
            { class: 'feedback-choices' },
            h('button', { class: 'big yellow', type: 'button', onclick: () => this.ideasDialog() }, h('span', { class: 'emoji' }, '💡'), ' I have an idea!'),
            h('button', { class: 'big blue', type: 'button', onclick: () => this.reportDialog() }, h('span', { class: 'emoji' }, '🐞'), ' Something went wrong'),
          ),
        );
      },
      { narrow: true },
    );
  }

  // The button to send CTB's workers an idea for the game, where there is an
  // island keeper to take it.
  ideaButton(kind = 'chip report-button') {
    if (!this.canTellUs()) return null;
    return h('button', { class: kind, type: 'button', onclick: () => this.ideasDialog() }, '💡 An idea for the game?');
  }

  // Your ideas for Kids World: a box to write a new one in (logged in), and
  // the ones you sent, each with what the CTB helper who read it wrote back.
  // An answer that comes while it is open shows at once (see wishAnswered).
  ideasDialog() {
    const keeper = this.reportKeeper();
    if (!keeper?.config) return;
    const loggedIn = Boolean(this.handlers?.login?.who?.());
    const unlocked = this.isleLevelToTellUs();
    this.openModal(
      (root) => {
        const list = h('div', { class: 'ideas' }, h('p', { class: 'muted' }, 'Looking for your ideas…'));
        const refresh = async () => {
          if (!loggedIn) return;
          try {
            const wishes = await keeper.wishes();
            this.markWishesSeen(wishes);
            list.replaceChildren(...(wishes.length ? wishes.map((w) => this.ideaCard(w)) : [h('p', { class: 'muted' }, 'No ideas yet. What would you love to see?')]));
          } catch {
            list.replaceChildren(h('p', { class: 'muted' }, '🙈 The island keeper is away, so your ideas cannot be shown right now.'));
          }
        };
        this.ideasRefresh = refresh;
        const text = h('textarea', { class: 'text-input report-text', rows: 3, maxLength: WISH_TEXT_MAX, placeholder: 'What would make Kids World even more fun?', 'aria-label': 'Your idea' });
        const note = h('p', { class: 'login-note warn', 'aria-live': 'polite', hidden: true });
        const say = (words) => {
          note.hidden = false;
          note.textContent = words;
        };
        const send = h(
          'button',
          {
            class: 'big green',
            type: 'button',
            onclick: async () => {
              const words = text.value.trim();
              if (!words) {
                say('✏️ Write your idea first.');
                text.focus();
                return;
              }
              send.disabled = true;
              try {
                await keeper.wish(words);
                text.value = '';
                note.hidden = true;
                this.sound.play('sticker');
                this.toast('💡', 'Thank you! A CTB helper will read your idea and write back to you here.');
                await refresh();
              } catch (error) {
                say(error?.code === 'wait' ? `⏳ ${error.message}` : error?.code === 'none' || error?.code === 'away' ? '🙈 The island keeper is away. Try again later!' : `🙈 ${error?.message || 'That did not work. Try again later!'}`);
              } finally {
                send.disabled = false;
              }
            },
          },
          '💡 Send my idea',
        );
        root.append(
          h('h2', {}, '💡 Ideas for Kids World'),
          h('p', {}, 'Tell the helpers at CTB what you would love to see in Kids World. One of them reads your idea and writes back to you!'),
          ...(!loggedIn ? [h('p', { class: 'login-note warn' }, '🔑 Log in to send an idea.')] : unlocked ? [text, note, h('div', { class: 'row', style: 'margin-top:12px' }, send)] : [this.tellUsLocked()]),
          loggedIn ? h('h3', { style: 'margin-top:16px' }, 'Your ideas and problems') : null,
          loggedIn ? list : null,
        );
        refresh();
        if (loggedIn && unlocked) setTimeout(() => text.focus(), 60);
      },
      {
        narrow: true,
        onClose: () => {
          this.ideasRefresh = null;
        },
      },
    );
  }

  // One of your ideas, and its answer once a helper has read it, with the
  // helper's score for it and, once taken on, how far it has got.
  ideaCard(w) {
    const lang = langOf(w.text) || undefined;
    const bug = w.kind === 'bug';
    const score = w.score != null && w.state !== 'waiting' ? h('span', { class: 'idea-score', title: `${w.by || 'The helper'} gave your ${bug ? 'problem' : 'idea'} ${w.score} out of 100` }, `⭐ ${w.score}/100`) : null;
    const status =
      w.state === 'waiting'
        ? h('div', { class: 'muted' }, '⏳ Waiting for a CTB helper to read it')
        : h('div', { class: `idea-answer ${w.state}` }, h('b', {}, w.state === 'accepted' ? `✅ ${w.by}: ` : `💭 ${w.by}: `), h('span', { lang: langOf(w.reply) || undefined }, w.reply));
    let journey = null;
    if (w.state === 'accepted') {
      const at = IDEA_STEPS.findIndex((s) => s.stages.includes(w.stage || 'proposed'));
      journey = h(
        'div',
        { class: 'idea-journey' },
        w.stage === 'dropped'
          ? null
          : h('ol', { class: 'idea-steps', 'aria-label': bug ? 'How far the fix has got' : 'How far your idea has got' }, ...IDEA_STEPS.map((s, k) => h('li', { class: k < at ? 'done' : k === at ? 'now' : '', 'aria-current': k === at ? 'step' : undefined }, h('span', { class: 'emoji' }, s.icon), ' ', bug ? (s.bugName ?? s.name) : s.name))),
        h('div', { class: 'idea-stage', lang }, stageWords(w)),
      );
    }
    return h('div', { class: `idea ${w.kind} ${w.state} ${w.stage}` }, h('p', { class: 'idea-text', lang }, bug ? h('span', { class: 'emoji', title: 'A problem you told of' }, '🐞 ') : null, w.text ? `“${w.text}”` : '📷 A picture you sent', score ? ' ' : null, score), status, journey);
  }

  // News of an idea of yours: a helper's answer, or how far it has got since.
  // Said in a toast, and shown in the ideas window if it is open.
  wishAnswered(wish) {
    if (wish.state === 'waiting') return;
    // Told already (the answer again, as "waiting to be picked"): no toast.
    const told = this.wishesSeen().has(wishKey(wish));
    this.markWishesSeen([wish]);
    if (!told && wish.stage && wish.stage !== 'proposed') this.toast(STAGE_ICON[wish.stage], stageWords(wish));
    else if (!told) this.toast(wish.state === 'accepted' ? '✅' : '💭', `${wish.by} read your ${wish.kind === 'bug' ? 'problem' : 'idea'}${wish.score != null ? ` (⭐ ${wish.score}/100)` : ''}: ${wish.reply}`);
    this.ideasRefresh?.();
  }

  // News already shown on this device, so each is told once: an answer by
  // the idea's id, and each step since by id:stage.
  wishesSeen() {
    try {
      const seen = JSON.parse(localStorage.getItem(WISHES_SEEN_KEY) ?? '[]');
      return new Set(Array.isArray(seen) ? seen : []);
    } catch {
      return new Set();
    }
  }

  markWishesSeen(wishes) {
    const seen = this.wishesSeen();
    for (const w of wishes) {
      if (w.state === 'waiting') continue;
      seen.delete(wishKey(w));
      seen.add(w.id);
      seen.add(wishKey(w));
    }
    try {
      localStorage.setItem(WISHES_SEEN_KEY, JSON.stringify([...seen].slice(-200)));
    } catch {}
  }

  // Who and where you were, for a problem report: your name, the screen, the device, and the
  // island (never its passcode), with what went wrong in the page lately.
  reportAbout() {
    const g = this.game;
    return {
      name: this.profile.name,
      page: `${location.origin}${location.pathname}`,
      agent: navigator.userAgent,
      screen: `${innerWidth}×${innerHeight} @${Math.round(devicePixelRatio * 100) / 100}x`,
      layout: layoutFacts(),
      touch: Boolean(this.input.touchMode),
      where: g ? 'island' : 'title',
      island: g?.world
        ? {
            name: g.world.name,
            code: g.code,
            kind: g.adventure ? 'adventure' : g.defense ? 'defense' : 'build',
            theme: g.world.theme,
            players: g.players.size,
            host: g.pid === g.host,
            online: this.gameHandlers?.canInvite?.() ? 'open to friends' : 'alone',
          }
        : null,
      errors: recentErrors(),
    };
  }

  // ------------------------------------------------ full screen

  toggleFullscreen() {
    if (this.fullMode === 'home-screen') {
      this.homeScreenDialog();
      return;
    }
    this.sound.play('ui');
    setFullscreen(!isFullscreen()).catch(() => this.toast('🙈', 'Full screen did not work this time.', 'warn'));
  }

  renderFullscreen() {
    const on = isFullscreen();
    document.body.classList.toggle('fullscreen', on);
    for (const el of [$('btn-fullscreen'), $('btn-fullscreen-hud')]) {
      el.hidden = this.fullMode === 'none';
      if (this.fullMode === 'toggle') el.setAttribute('aria-pressed', String(on));
    }
    $('btn-fullscreen').classList.toggle('on', on);
    for (const sw of document.querySelectorAll('.fullscreen-switch')) {
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-checked', String(on));
    }
  }

  // What the keeper is up to, in a few words, for the Safe copies row in
  // Settings and for My login.
  keeperText() {
    const k = this.gameHandlers?.keeper ?? this.handlers?.login?.keeper;
    if (!k?.config) return '';
    if (k.state === 'off') return 'Off. Your islands stay on this device only.';
    if (k.syncing) return 'Bringing back what your other devices sent…';
    if (k.sending) return 'Copying to the island keeper…';
    const last = k.lastKept ? `Last copy ${ago(k.lastKept)}.` : '';
    if (k.state === 'away') return `The island keeper is asleep. Copies go when it wakes up. ${last}`.trim();
    if (k.state === 'refused') return 'Copies are paused for now.';
    if (k.login) return last || 'The island keeper keeps your islands for all your devices.';
    return last || 'When the island keeper is on, it keeps a copy of your islands, your look and your stickers.';
  }

  renderKeeper() {
    for (const el of document.querySelectorAll('.keeper-status')) el.textContent = this.keeperText();
    this.renderIslandList();
  }

  // The row in Settings, for screens with no room for the button at the top.
  fullscreenSetting() {
    if (this.fullMode === 'none') return null;
    const label = h('b', {}, lineIcon('full'), ' Full screen');
    if (this.fullMode === 'home-screen') {
      return h(
        'div',
        { class: 'setting' },
        h('div', {}, label, h('div', { class: 'muted' }, 'Open Kids World from the Home Screen.')),
        h('button', { class: 'chip', type: 'button', onclick: () => this.homeScreenDialog() }, 'How?'),
      );
    }
    const on = isFullscreen();
    const sw = h('button', { class: `switch fullscreen-switch${on ? ' on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Full screen', onclick: () => this.toggleFullscreen() });
    return h('div', { class: 'setting' }, h('div', {}, label, h('div', { class: 'muted' }, 'Just your island, without the browser around it.')), sw);
  }

  // An iPhone cannot fill the screen, nor an iPad for long, but the game opened from the Home Screen does.
  homeScreenDialog() {
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '📱 Full screen'),
          h('p', {}, 'Kids World fills the whole screen when you open it from the Home Screen. Ask a grown-up to:'),
          h(
            'ol',
            { class: 'steps' },
            h('li', {}, 'Tap ', h('b', {}, 'Share'), ' ', lineIcon('share')),
            h('li', {}, 'Choose ', h('b', {}, 'Add to Home Screen')),
            h('li', {}, 'Open ', h('b', {}, 'Kids World'), ' from the Home Screen'),
          ),
          h(
            'p',
            { class: 'muted' },
            this.handlers?.login?.available()
              ? 'The Home Screen game keeps its own islands and stickers. To bring yours along, log in there with 🔑 Log in, or save an island to a file in ⚙️ Settings and open the file from 📒 My islands.'
              : 'The Home Screen game keeps its own islands and stickers. To bring an island along, save it to a file in ⚙️ Settings, then open the file from 📒 My islands.',
          ),
        );
      },
      { narrow: true },
    );
  }

  soundDialog() {
    this.openModal((root) => {
      root.append(h('h2', {}, '🔊 Sound'), this.soundSettings());
    }, { narrow: true });
  }

  soundSettings() {
    const s = this.profile.settings;
    const slider = (key, label) => {
      const input = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[key], 'aria-label': label });
      input.addEventListener('input', () => {
        this.profile.setting(key, Number(input.value));
        this.sound.setLevels({ [key]: Number(input.value) });
      });
      input.addEventListener('change', () => this.sound.play(key === 'music' ? 'grow' : 'pop'));
      return h('div', { class: 'setting' }, h('b', {}, label), input);
    };
    return h('div', {}, slider('music', '🎵 Music'), slider('sound', '🔔 Sounds'));
  }

  // ------------------------------------------------ in the game

  attach(game, handlers) {
    this.game = game;
    this.gameHandlers = handlers;
    // The world you are in, as the game has it: on the shared isle its own
    // XP, level, coins, basket and gear show, not yours everywhere else.
    if (game.profile !== this.profile) {
      this.profile = game.profile;
      this.levelKey = '';
      this.renderLevel();
    }
    // Back at the title, the world you played in.
    if (this.isle) this.setTitleWorld(game.profile === this.isle ? 'isle' : game.code && game.code === this.ctbCode ? 'ctb' : 'home');
    $('title').hidden = true;
    $('hud').hidden = false;
    document.body.classList.add('playing');
    // Watching unseen (shared/watch.js): nothing to build, carry or say.
    document.body.classList.toggle('watching', game.watching === true);
    if (game.watching) $('status').textContent = game.watchLabel;
    document.body.classList.toggle('touch', this.input.touchMode);
    this.buildToolbar();
    this.buildHotbar();
    this.renderShared();
    this.renderBasket();
    this.renderFriends();
    this.renderIsland();
    this.renderHp();
    this.minimap.attach(game);
    this.renderMap();
    $('btn-toybox').onclick = () => this.toyBox();
    $('btn-view').onclick = () => this.nextView();
    $('btn-photo').onclick = () => this.takePhoto();
    $('btn-settings').onclick = () => this.settingsDialog();
    $('btn-help-hud').onclick = () => this.helpDialog();
    $('btn-feedback-hud').onclick = () => this.feedbackDialog();
    this.renderFeedback();
    $('btn-stickers-hud').onclick = () => this.stickersDialog();
    $('btn-shop-hud').onclick = () => this.shopDialog();
    $('btn-backpack-hud').onclick = () => this.backpackDialog();
    $('island-badge').onclick = $('friends').onclick = () => this.inviteDialog();
    $('btn-say').onclick = () => this.sayDialog();
    $('btn-emote').onclick = () => this.emoteDialog();
    const hold = (el, key) => {
      el.onpointerdown = (e) => {
        e.preventDefault();
        this.input[key] = true;
        this.sound.unlock();
      };
      el.onpointerup = el.onpointerleave = el.onpointercancel = () => (this.input[key] = false);
    };
    hold($('btn-jump'), 'jumpHeld');
    hold($('btn-down'), 'downHeld');
    $('btn-down').addEventListener('pointerdown', () => game.pressDown());
    $('btn-jump').addEventListener('pointerdown', () => this.input.jumpPresses++);
    $('btn-fly').onclick = () => game.toggleFly();
    $('btn-attack').onpointerdown = (e) => {
      e.preventDefault();
      this.sound.unlock();
      this.input.bopHeld = true;
      game.attack();
    };
    $('btn-attack').onpointerup = $('btn-attack').onpointerleave = $('btn-attack').onpointercancel = () => (this.input.bopHeld = false);
    $('btn-aimed').onclick = () => {
      this.sound.unlock();
      game.swapAimed();
    };
    // 🤖 Adventure Isle played by itself, or by you again (auto/pilot.js).
    $('btn-auto').onmousedown = (e) => e.preventDefault();
    $('btn-auto').onclick = () => {
      $('btn-auto').blur();
      this.pilot?.toggle();
    };
    // The potion button, like the ride button, never keeping the focus,
    // where Space (to jump) would press it again.
    $('btn-potion').onmousedown = (e) => e.preventDefault();
    $('btn-potion').onclick = () => {
      $('btn-potion').blur();
      this.sound.unlock();
      game.drink();
    };
    $('burst').onmousedown = (e) => e.preventDefault();
    $('burst').onclick = () => {
      $('burst').blur();
      this.sound.unlock();
      game.nod?.fight.burst();
    };
    // Never keeping the focus, where Space (to jump) would press it again.
    $('ride').onmousedown = (e) => e.preventDefault();
    $('ride').onclick = () => {
      $('ride').blur();
      if (this.reelPressed) {
        this.reelPressed = false;
        return;
      }
      this.sound.unlock();
      game.toggleRide();
    };
    // Fishing, the button is pressed and held, not clicked: down strikes
    // the moment it goes, and held, it reels in (game.js updateFishing).
    $('ride').onpointerdown = (e) => {
      if (!game.fishing) return;
      e.preventDefault();
      this.sound.unlock();
      this.reelPressed = true;
      game.reelHeld = true;
      $('ride').setPointerCapture?.(e.pointerId);
      game.toggleRide();
    };
    $('ride').onpointerup = $('ride').onpointercancel = () => {
      game.reelHeld = false;
    };
    $('key-quiz').onmousedown = (e) => e.preventDefault();
    $('key-quiz').onclick = () => {
      $('key-quiz').blur();
      this.sound.unlock();
      this.sound.play('ui');
      this.keyQuizDialog();
    };
    $('next-stage').onmousedown = (e) => e.preventDefault();
    $('next-stage').onclick = () => {
      this.sound.unlock();
      this.sound.play('ui');
      this.goNextStage();
    };
    $('land-btn').onmousedown = (e) => e.preventDefault();
    $('land-btn').onclick = () => {
      $('land-btn').blur();
      this.sound.unlock();
      game.buyLand();
    };
    $('race-btn').onmousedown = (e) => e.preventDefault();
    $('race-btn').onclick = () => {
      $('race-btn').blur();
      this.sound.unlock();
      if (game.canCallRace()) game.raceStart();
      else game.raceStop();
    };
    $('defend').onmousedown = (e) => e.preventDefault();
    $('defend').onclick = () => {
      $('defend').blur();
      this.sound.unlock();
      game.defend();
    };
    // 📖 beside the 🎣 Fish button at the water's edge: the 🐟 Fish
    // Dictionary of the kinds you have caught.
    $('fishbook').onmousedown = (e) => e.preventDefault();
    $('fishbook').onclick = () => {
      $('fishbook').blur();
      this.sound.unlock();
      this.sound.play('ui');
      this.fishDialog();
    };
    const on = (type, fn) => game.addEventListener(type, fn);
    on('players', () => {
      this.renderFriends();
      // Who is at a Go board, and whether the AI friend is here to call.
      this.renderGo();
    });
    on('settings', () => {
      this.renderIsland();
      this.renderHp();
    });
    on('hp', () => this.renderHp());
    on('stamina', (e) => this.renderStamina(Boolean(e.detail?.out)));
    on('song', () => {
      this.drawSong?.();
      const song = game.song;
      if (song?.ready && song.id !== this.songToasted) {
        this.songToasted = song.id;
        this.toast('🎵', `Now playing: ${song.name}`);
      }
    });
    on('adventure', () => {
      this.renderHp();
      this.renderIsland();
      this.keyOfferNews();
      if (this.game?.nod && !$('minimap').hidden) this.renderMap();
    });
    // Arriving on a stage of the isle: its chapter of the story, a moment
    // after, once the island is drawn.
    on('story', () => setTimeout(() => this.isleArrival(), 600));
    // The last stage won: the ending, once the fireworks have had a moment.
    on('ending', () => this.endingFilm());
    // A stage won: who did what for it, and what each got for it.
    on('stage-results', () => this.stageResultsDialog());
    on('defense', () => this.renderDefense());
    on('dizzy', () => this.renderHp());
    // On and off a dragon's back: its own hearts by yours (renderHp).
    on('ride', () => this.renderHp());
    on('spent', () => this.renderIsland());
    on('welcome', () => {
      // The tools a Grow Island has are known once its world is (buildToolbar).
      this.buildToolbar();
      this.renderDefense();
      this.renderShared();
    });
    on('arcade-open', () => this.arcadeDialog());
    on('gasha-open', () => this.gashaDialog());
    on('chest-open', () => this.chestDialog());
    // The chest it was for turned out a Golden Mimic (game.js mimicNews).
    on('chest-gone', () => this.modalOpen && $('modal').querySelector('.chest-locked') && this.closeModal());
    on('gasha-gone', () => this.gashaShow?.());
    on('piano-open', () => this.pianoDialog());
    // Off the bench (bumped, sent home, or the piano picked up): its keyboard goes.
    on('piano-gone', () => this.modalOpen && $('modal').querySelector('.piano-board') && this.closeModal());
    on('tv-open', () => this.tvDialog());
    on('screen-open', () => this.screenDialog());
    on('screens', () => this.screenChanged?.());
    on('computer-open', () => this.computerDialog());
    on('stocks-open', () => this.stockDialog());
    on('dish-open', (e) => this.dishDialog(e.detail));
    // 🌉 A bridge gate: Q at one, or one just put down (asked where it goes).
    on('gate-open', (e) => this.bridgeDialog(e.detail));
    on('gate-placed', (e) => !this.modalOpen && this.bridgeDialog(e.detail, { pick: true }));
    on('kit-open', () => this.robotKitDialog());
    on('station-open', () => this.stationDialog());
    on('class-open', () => this.classDialog());
    on('cook-open', () => this.cookDialog());
    on('cooking', () => this.cookingNews());
    on('study-open', () => this.studyDialog());
    on('study', () => this.studyNews());
    on('draw-open', () => this.drawDialog());
    on('frame-open', () => this.galleryDialog({ frame: this.game?.frameAt }));
    on('go-open', () => this.goDialog());
    on('go', () => this.renderGo());
    on('gofx', (e) => this.goHeard(e.detail));
    on('drawing', (e) => this.drawingChanged?.(e.detail));
    on('onair', () => this.onAirNews());
    on('arcade', () => this.renderArcade());
    on('arcade-caught', (e) => this.arcadeEls?.sticks?.caught(e.detail.i, e.detail.by));
    on('hideseek', () => {
      this.renderHideSeek();
      if (this.modalOpen && $('modal').querySelector('.hideseek-part')) this.drawHideSeekPart?.();
    });
    on('race-go', () => {
      this.raceGoAt = performance.now();
    });
    on('key-offer', () => this.keyOfferNews());
    on('treasure', (e) => {
      this.treasurePop(e.detail);
      if (e.detail.part) soulStageSoon();
    });
    // Soul weapons (ui-souls.js): a part out of a chest; and a duel with a
    // weapon's soul, what it says and how it ends.
    on('soul-part', (e) => soulPartShow(this, e.detail));
    on('soul-says', (e) => soulSays(this, e.detail));
    on('duel', (e) => soulDuelOver(this, e.detail));
    // Trading their parts with a friend (ui-trade.js): asked, in it, done, or over.
    on('trade', () => tradeNews(this));
    on('trade-done', (e) => tradeDone(this, e.detail));
    on('trade-end', (e) => tradeEnd(this, e.detail));
    on('quiz', () => this.quizNews());
    on('next-stage', () => this.nextStageNews());
    // Walked into the portal there (never while a window is open).
    // (A moment later: the frame it happened in is the island's still.)
    on('portal-enter', () => setTimeout(() => this.game === game && !this.modalOpen && this.goNextStage(), 0));
    on('tool', () => {
      this.buildToolbar();
      this.buildHotbar();
      this.renderBasket();
    });
    on('undo', () => this.buildToolbar());
    on('snowkit', () => snowNews(this));
    on('toast', (e) => this.toast(e.detail.icon, e.detail.text));
    on('reward', (e) => this.reward(e.detail));
    // What a popped monster dropped, come to you (game.js lootShown), and the
    // bricks one marching on a tower defense island was worth.
    on('loot', (e) => this.lootGained(e.detail));
    on('loot-float', (e) => this.lootFloat(e.detail));
    // A first of a kind of fish: the dictionary's page filled in, said out
    // loud over the catch itself, and marked new there for a little while.
    on('newfish', (e) => {
      this.freshFish = { key: e.detail.key, at: Date.now() };
      this.toast('📖', `New in your 🐟 Fish Dictionary: ${e.detail.name}!`);
    });
    on('hit-word', (e) => this.hitWord(e.detail));
    on('hit-number', (e) => this.hitNumber(e.detail));
    on('hit-lines', (e) => this.hitLines(e.detail));
    on('notice', (e) => this.toast(e.detail.level === 'info' ? '💡' : '🙈', e.detail.text, e.detail.level === 'info' ? '' : 'warn'));
    on('chat', (e) => this.chatLine(e.detail));
    on('fly', (e) => $('btn-fly').classList.toggle('on', e.detail));
    on('aim', (e) => this.aimHint(e.detail));
    // An aimed weapon's cross-hairs (game.js updateAim): where its shot goes.
    on('crosshair', (e) => {
      const el = $('crosshair');
      el.hidden = !e.detail;
      if (e.detail) el.style.top = `${((1 - e.detail.y) / 2) * 100}%`;
    });
    // Come back to a conquered stage (a reconnect, say): on you go from it.
    this.nextStageNews();
    this.input.enabled = true;
    // Arrived on a stage of the isle: its intro the first time, and its chapter of the story.
    setTimeout(() => this.game === game && this.isleArrival(), 600);
  }

  detach() {
    this.game = null;
    this.soulScreen?.close();
    this.soulBanner?.remove();
    document.body.classList.remove('watching');
    // Back at the title, the world picked there.
    this.profile = this.titleWorld === 'isle' && this.hasIsleWorld() ? this.isle : this.home;
    this.levelKey = '';
    this.renderLevel();
    this.minimap.detach();
    this.input.enabled = false;
    $('hud').hidden = true;
    $('ride').hidden = true;
    $('defend').hidden = true;
    $('defense').hidden = true;
    $('hideseek').hidden = true;
    $('race').hidden = true;
    $('race-btn').hidden = true;
    $('land-btn').hidden = true;
    $('race-count').hidden = true;
    $('blindfold').hidden = true;
    this.stopNextStage();
    document.body.classList.remove('playing');
    for (const el of this.tags.values()) el.remove();
    this.tags.clear();
    for (const el of this.advTags.values()) el.remove();
    this.advTags.clear();
    for (const f of this.floats.values()) f.el.remove();
    this.floats.clear();
    this.bossSpeech?.remove();
    this.bossSpeech = null;
    $('chatlog').replaceChildren();
    this.closeModal();
    for (const el of $('invitations').querySelectorAll('.trade-ask')) el.remove();
  }

  // On the shared isle nobody builds and nobody flies on their own, so its
  // tools, its toy box and its fly button are not even there. Nobody builds
  // on the CTB island either (it stays just as it is), so no tools there.
  renderShared() {
    const shared = this.game?.shared === true;
    const stays = this.game?.staysAsMade === true;
    $('toolbar').hidden = stays;
    $('toolopts').hidden = stays;
    $('hotbar').hidden = stays;
    $('btn-toybox').hidden = stays;
    $('btn-fly').hidden = shared;
  }

  buildToolbar() {
    const g = this.game;
    const bar = $('toolbar');
    // A Grow Island has no tools that put down many blocks at once (shared/grow.js).
    const grow = isGrow(g.world);
    if (grow && (MANY_AT_ONCE.includes(g.tool) || g.tool === 'micro')) g.setTool('build');
    // On a Real Snow Island there is ☃️ Snow, first of all, and ⛰️ Hills is in
    // the toy box: the toolbar has no room for one more on a phone.
    const tools = g.snowPlay ? [SNOW_TOOL, ...TOOLS.filter((t) => t.key !== 'hills')] : TOOLS;
    // (The 🔬 Micro tool is one of Build's, and there Hills is.)
    const on = (t) => g.tool === t.key || (t.key === 'build' && !tools.some((o) => o.key === g.tool));
    bar.replaceChildren(
      ...tools.filter((t) => !grow || !MANY_AT_ONCE.includes(t.key)).map((t) =>
        h(
          'button',
          {
            class: `tool${on(t) ? ' on' : ''}`,
            type: 'button',
            title: t.name,
            'aria-label': t.name,
            'aria-pressed': String(on(t)),
            onclick: () => {
              this.sound.play('ui');
              g.setTool(t.key);
              if (t.key === 'stamp' && !this.pickedStamp) this.toyBox('stamps');
              if (t.key === 'friends' && !this.pickedCritter) this.toyBox('animals');
            },
          },
          t.icon,
          h('small', {}, t.name),
        ),
      ),
      h(
        'button',
        {
          class: 'tool undo',
          type: 'button',
          title: 'Undo',
          'aria-label': 'Undo',
          disabled: g.undoStack.length === 0,
          style: g.undoStack.length === 0 ? 'opacity:.45' : '',
          onclick: () => g.undo(),
        },
        '↩️',
        h('small', {}, 'Undo'),
      ),
    );
    this.buildToolOptions();
  }

  buildToolOptions() {
    const g = this.game;
    const opts = $('toolopts');
    const groups = [];
    if (g.tool === 'snow' && g.snowPlay) groups.push(...snowOptions(this, g.snowPlay));
    if (['build', 'pick', 'paint', 'micro', 'hills'].includes(g.tool) && !(g.tool === 'build' && g.basketPick) && !isGrow(g.world)) {
      groups.push(
        h(
          'div',
          { class: 'opt-group', 'aria-label': 'Size' },
          ...[1, 2, 3].map((s) =>
            h(
              'button',
              {
                class: `pill${g.size === s ? ' on' : ''}`,
                type: 'button',
                title: ['Small', 'Medium', 'Big'][s - 1],
                'aria-label': ['Small', 'Medium', 'Big'][s - 1],
                onclick: () => {
                  g.size = s;
                  g.previewKey = '';
                  this.sound.play('ui');
                  this.buildToolOptions();
                },
              },
              h('span', { class: 'dot', style: `width:${6 + s * 5}px;height:${6 + s * 5}px` }),
            ),
          ),
        ),
      );
    }
    if (g.tool === 'hills') {
      groups.push(
        h(
          'div',
          { class: 'opt-group' },
          ...HILL_MODES.map((m) =>
            h(
              'button',
              {
                class: `pill${g.hillMode === m.key ? ' on' : ''}`,
                type: 'button',
                title: m.name,
                'aria-label': m.name,
                onclick: () => {
                  g.hillMode = m.key;
                  g.previewKey = '';
                  this.sound.play('ui');
                  this.buildToolOptions();
                },
              },
              m.icon,
            ),
          ),
        ),
      );
    }
    // The 🔬 Micro tool's (chosen in the toy box's Bricks tab): ➕ and 🎨
    // show the colour along their foot, and a tap on the one already chosen
    // opens the colours, so the options are as wide as Hills'.
    if (g.tool === 'micro') {
      const [, name, color] = MICRO_COLORS[g.microColor];
      groups.push(
        h(
          'div',
          { class: 'opt-group' },
          ...MICRO_MODES.map((m) => {
            const tinted = m.key !== 'remove';
            const label = tinted ? `${m.name} in ${name}` : m.name;
            return h(
              'button',
              {
                class: `pill${g.microMode === m.key ? ' on' : ''}${tinted ? ' tinted' : ''}`,
                type: 'button',
                title: label,
                'aria-label': label,
                style: tinted ? `--tint:${color}` : null,
                onclick: () => {
                  if (tinted && g.microMode === m.key) {
                    this.microColors();
                    return;
                  }
                  g.microMode = m.key;
                  g.previewKey = '';
                  this.sound.play('ui');
                  this.buildToolOptions();
                },
              },
              m.icon,
            );
          }),
        ),
      );
    }
    if (g.tool === 'stamp') {
      const s = STAMPS.find((x) => x.key === g.stamp);
      groups.push(h('div', { class: 'opt-group' }, h('button', { class: 'pill', type: 'button', title: 'Choose a stamp', onclick: () => this.toyBox('stamps') }, s?.icon ?? '🏠')));
    }
    if (g.tool === 'friends') {
      const vehicle = Boolean(CRITTER_INFO[g.critterType].vehicle);
      groups.push(h('div', { class: 'opt-group' }, h('button', { class: 'pill', type: 'button', title: vehicle ? 'Choose a vehicle' : 'Choose an animal', onclick: () => this.toyBox(vehicle ? 'vehicles' : 'animals') }, CRITTER_INFO[g.critterType].icon)));
    }
    opts.replaceChildren(...groups);
  }

  // The 🔬 Micro tool's colours, to pick one from.
  microColors() {
    const g = this.game;
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '🔬 Micro brick colour'),
          h(
            'div',
            { class: 'micro-colors' },
            ...MICRO_COLORS.slice(1).map(([key, name, color], i) =>
              h(
                'button',
                {
                  class: `micro-swatch${g.microColor === i + 1 ? ' on' : ''}`,
                  type: 'button',
                  title: name,
                  'aria-label': name,
                  'data-color': key,
                  style: `background:${color}`,
                  onclick: () => {
                    g.microColor = i + 1;
                    if (g.microMode === 'remove') g.microMode = 'add';
                    g.previewKey = '';
                    this.closeModal();
                    this.buildToolOptions();
                  },
                },
              ),
            ),
          ),
        );
      },
      { narrow: true },
    );
  }

  buildHotbar() {
    const g = this.game;
    const bar = $('hotbar');
    const hot = this.profile.data.hotbar;
    const snow = g.tool === 'snow' && g.snowPlay;
    bar.classList.toggle('snowy', Boolean(snow));
    if (snow) {
      bar.replaceChildren(...snowSlots(this, snow));
      return;
    }
    bar.replaceChildren(
      ...hot.map((id, i) =>
        h(
          'button',
          {
            class: `slot${i === g.slot && !g.basketPick ? ' on' : ''}`,
            type: 'button',
            title: B.block(id).name,
            'aria-label': B.block(id).name,
            onclick: () => this.selectSlot(i),
          },
          this.img(id, B.block(id).name),
          h('span', { class: 'num' }, String((i + 1) % 10)),
          pieceOf(id) ? h('span', { class: 'many', 'data-piece': pieceOf(id) }) : null,
        ),
      ),
    );
    countPieces(this, bar);
  }

  selectSlot(i) {
    const g = this.game;
    if (g.tool === 'snow' && g.snowPlay) {
      pickKit(this, i);
      return;
    }
    g.slot = i;
    g.basketPick = null;
    if (g.tool === 'stamp' || g.tool === 'friends' || g.tool === 'pick' || g.tool === 'hills' || g.tool === 'micro') g.setTool('build');
    g.previewKey = '';
    this.sound.play('ui');
    this.buildHotbar();
    this.renderBasket();
    this.buildToolOptions();
  }

  renderBasket() {
    const g = this.game;
    const el = $('basket');
    if (!g) {
      el.replaceChildren();
      return;
    }
    const b = this.profile.basket;
    el.replaceChildren(
      ...B.COLLECTABLES.filter((c) => b[c.key] > 0).map((c) =>
        h(
          'button',
          {
            class: g.basketPick === c.key ? 'on' : '',
            type: 'button',
            title: c.crop ? `${c.plural}: plant one on farmland or grass, or give one to an animal` : c.sprout ? `${c.plural}: plant one, or give one to an animal` : `${c.plural}: put one down`,
            onclick: () => this.pickBasket(c.key),
          },
          this.img(c.item, c.name),
          String(b[c.key]),
        ),
      ),
    );
    // A potion drunk or bought shows on the 🧪 button too (shop.js), and a
    // special brick put down or bought in the hotbar.
    this.renderPotion();
    countPieces(this, $('hotbar'));
  }

  pickBasket(key) {
    const g = this.game;
    g.basketPick = g.basketPick === key ? null : key;
    if (g.basketPick) g.setTool('build');
    g.previewKey = '';
    this.sound.play('ui');
    this.renderBasket();
    this.buildHotbar();
    this.buildToolOptions();
    if (g.basketPick) {
      const c = B.COLLECTABLES.find((x) => x.key === key);
      if (c.crop) this.toast(B.cropByKey(key).icon, `Tap farmland or grass to plant ${withArticle(c.name.toLowerCase())}, or tap an animal to give it one!`);
      else this.toast(c.sprout ? '🌱' : '✨', c.sprout ? `Tap the ground to plant ${withArticle(c.key)} tree, or tap an animal to give it one!` : `Tap the ground to put down ${withArticle(c.name.toLowerCase())}.`);
    }
  }

  // A block to build with, into the hotbar at the slot picked (unless it is in
  // it already), and back to the island.
  pickBlock(id) {
    const g = this.game;
    const hot = [...this.profile.data.hotbar];
    const already = hot.indexOf(id);
    if (already >= 0) g.slot = already;
    else hot[g.slot] = id;
    this.profile.update({ hotbar: hot });
    g.basketPick = null;
    if (g.tool !== 'paint' || !B.block(id).cube) g.setTool('build');
    g.previewKey = '';
    this.buildHotbar();
    this.closeModal();
  }

  // The toy box: every block, plant, stamp and animal to choose from.
  toyBox(tab = null) {
    const g = this.game;
    // The shared isle stays just as it was made, and the CTB island just as
    // it is: their toy box stays shut.
    if (g?.staysAsMade) {
      this.sound.play('no');
      this.toast('🧸', `${g.world.name} stays just as it was made, so its toy box stays shut!`);
      return;
    }
    // On a Grow Island (shared/grow.js) everything in it has a price, shown
    // on it, and goes down one at a time: no stamps.
    const grow = isGrow(g?.world);
    const price = (n) => (grow ? h('small', { class: 'toy-price' }, `🪙 ${n}`) : '');
    let current = tab ?? this.lastTab ?? 'bricks';
    const tabs = [...B.CATEGORIES, ...(grow ? [] : [{ key: 'stamps', name: 'Stamps', icon: '🏠' }]), { key: 'animals', name: 'Animals', icon: '🐰' }, { key: 'vehicles', name: 'Vehicles', icon: '🚗' }];
    if (grow && current === 'stamps') current = 'bricks';
    this.openModal((root) => {
      const tabRow = h('div', { class: 'tabs' });
      const grid = h('div', { class: 'grid' });
      const draw = () => {
        this.lastTab = current;
        tabRow.replaceChildren(
          ...tabs.map((t) =>
            h(
              'button',
              {
                class: `chip${t.key === current ? ' on' : ''}`,
                type: 'button',
                onclick: () => {
                  current = t.key;
                  this.sound.play('ui');
                  draw();
                },
              },
              t.icon,
              ' ',
              t.name,
            ),
          ),
        );
        if (current === 'stamps') {
          grid.replaceChildren(
            ...STAMPS.map((s) =>
              h(
                'button',
                {
                  class: `choice${g.tool === 'stamp' && g.stamp === s.key ? ' on' : ''}`,
                  type: 'button',
                  onclick: () => {
                    g.stamp = s.key;
                    this.pickedStamp = true;
                    g.setTool('stamp');
                    this.closeModal();
                    this.toast(s.icon, `Tap the ground to put down the ${s.name.toLowerCase()}!`);
                  },
                },
                this.lookPic(null, { stamp: s.key, turn: -0.6, size: 128 }, h('span', { class: 'emoji' }, s.icon)),
                s.name,
              ),
            ),
          );
        } else if (current === 'animals' || current === 'vehicles') {
          const vehicles = current === 'vehicles';
          // The dragon comes last, locked until you have tamed a volcano
          // island's dragon TAMES_TO_INVITE times (dragon.js).
          const tames = this.profile.data.gear.tames ?? 0;
          const open = tames >= TAMES_TO_INVITE;
          const locked = h(
            'button',
            {
              class: 'choice locked',
              type: 'button',
              'aria-label': `Dragon, locked: tamed ${tames} of ${TAMES_TO_INVITE} times`,
              onclick: () => {
                this.sound.play('no');
                this.toast('🔒', `Tame the wild dragon on a 🌋 volcano island ${TAMES_TO_INVITE} times to bring your own! You have tamed it ${tames} ${tames === 1 ? 'time' : 'times'}.`);
              },
            },
            this.lookPic(null, { critter: 'dragon', turn: -0.6, size: 128 }, h('span', { class: 'emoji' }, '🐲')),
            'Dragon',
            h('small', {}, `🔒 ${tames}/${TAMES_TO_INVITE} tamed`),
          );
          grid.replaceChildren(
            ...(vehicles ? VEHICLES : open ? [...ANIMAL_TYPES, 'dragon'] : ANIMAL_TYPES).map((type) =>
              h(
                'button',
                {
                  class: `choice${g.tool === 'friends' && g.critterType === type ? ' on' : ''}`,
                  type: 'button',
                  onclick: () => {
                    g.critterType = type;
                    this.pickedCritter = true;
                    g.setTool('friends');
                    this.closeModal();
                    const what = withArticle(CRITTER_INFO[type].name.toLowerCase());
                    this.toast(CRITTER_INFO[type].icon, vehicles ? `Tap the ground to bring ${what}! Tap a vehicle to send it away.` : `Tap the ground to invite ${what}! Tap an animal to say bye.`);
                  },
                },
                this.lookPic(null, { critter: type, turn: -0.6, size: 128 }, h('span', { class: 'emoji' }, CRITTER_INFO[type].icon)),
                CRITTER_INFO[type].name,
                price(friendPrice(type)),
              ),
            ),
            ...(vehicles || open ? [] : [locked]),
          );
        } else {
          const pick = (id) =>
            h(
              'button',
              {
                class: `choice${this.profile.data.hotbar[g.slot] === id ? ' on' : ''}`,
                type: 'button',
                onclick: () => {
                  // (A special brick is bought first: ui-special.js.)
                  if (pieceOf(id) && !this.profile.pieces(pieceOf(id))) {
                    pieceDialog(this, pieceOf(id));
                    return;
                  }
                  this.pickBlock(id);
                  if (id === B.WATERING_CAN) this.toast('🚿', 'Tap farmland to water it: what grows there grows twice as fast!');
                  else if (id === B.FARMLAND) this.toast('🌱', 'Put down farmland, then plant vegetables from your basket in it. The 🛒 shop has some to start you off!');
                },
              },
              this.img(id, B.block(id).name),
              B.block(id).name,
              pieceOf(id) ? pieceTag(this, id) : price(blockPrice(id)),
            );
          const { groups } = tabs.find((t) => t.key === current);
          grid.replaceChildren(
            // (A long tab's come under headings.)
            ...(groups ? groups.flatMap(([name, ids]) => [h('h3', { class: 'toy-group' }, name), ...ids.map(pick)]) : B.blocksIn(current).map(pick)),
            // Last in the Bricks tab: the 🔬 Micro tool, for tiny bricks.
            // (Nothing in the other tabs: replaceChildren would write null.)
            ...(current === 'bricks' && !grow
              ? [
                  h(
                    'button',
                    {
                      class: `choice micro-choice${g.tool === 'micro' ? ' on' : ''}`,
                      type: 'button',
                      onclick: () => {
                        g.basketPick = null;
                        g.setTool('micro');
                        this.closeModal();
                        this.toast('🔬', 'Tap any side to put tiny bricks on it! ➖ takes them away, 🎨 paints them, and tap ➕ or 🎨 again for the colours. 🧱 Build goes back to whole bricks.');
                      },
                    },
                    h('span', { class: 'emoji' }, '🔬'),
                    'Micro Bricks',
                  ),
                  // (Where ☃️ Snow has its place in the toolbar.)
                  g.snowPlay
                    ? h(
                        'button',
                        {
                          class: `choice${g.tool === 'hills' ? ' on' : ''}`,
                          type: 'button',
                          onclick: () => {
                            g.basketPick = null;
                            g.setTool('hills');
                            this.closeModal();
                            this.toast('⛰️', 'Tap the ground to raise a hill: ⬇️ digs, ➖ makes it flat. 🧱 Build goes back to bricks, ☃️ Snow to the snow.');
                          },
                        },
                        h('span', { class: 'emoji' }, '⛰️'),
                        'Hills',
                      )
                    : null,
                ].filter(Boolean)
              : []),
          );
        }
      };
      draw();
      root.append(h('h2', {}, '🧸 Toy box'), tabRow, grid);
    });
  }

  // Talking: type anything, or tap a phrase or a sticker. What has been said
  // on the island is above, to read again and copy; the box takes a paste.
  sayDialog() {
    const g = this.game;
    this.openModal(
      (root) => {
        const box = h('input', { type: 'text', class: 'text-input', maxLength: CHAT_MAX, autocomplete: 'off', enterKeyHint: 'send', placeholder: 'Type something…', 'aria-label': 'Type something to say' });
        const history = h('div', { class: 'chat-history', role: 'log', 'aria-label': 'What was said' });
        this.chatHistory = { el: history, box };
        const send = () => {
          const text = cleanChat(box.value);
          if (!text) {
            box.focus();
            return;
          }
          g.say({ t: 'say', text });
          this.closeModal();
        };
        root.append(
          h('h2', {}, '💬 Say something'),
          // Telling the grown-ups, rather than the island: ideas and problems, first so it is never scrolled away.
          this.canTellUs() ? h('button', { class: 'chip feedback-chip', type: 'button', onclick: () => this.feedbackDialog() }, '💌 An idea, or something went wrong?') : null,
          history,
          h(
            'form',
            {
              class: 'row say-row',
              onsubmit: (e) => {
                e.preventDefault();
                send();
              },
            },
            box,
            h('button', { class: 'chip on', type: 'submit' }, '📨 Send'),
          ),
          h(
            'div',
            { class: 'phrases' },
            ...PHRASES.map((text, i) =>
              h(
                'button',
                {
                  class: 'chip',
                  type: 'button',
                  onclick: () => {
                    g.say({ t: 'say', p: i });
                    this.closeModal();
                  },
                },
                text,
              ),
            ),
          ),
          h(
            'div',
            { class: 'stickers-row' },
            ...STICKER_EMOJI.map((emoji, i) =>
              h(
                'button',
                {
                  type: 'button',
                  'aria-label': `Sticker ${emoji}`,
                  onclick: () => {
                    g.say({ t: 'say', e: i });
                    this.closeModal();
                  },
                },
                emoji,
              ),
            ),
          ),
        );
        this.renderChatHistory();
        // With a keyboard, straight to typing; on a touch screen, the phrases first.
        if (!this.input.touchMode) setTimeout(() => box.focus(), 60);
      },
      { seeThrough: true, onClose: () => (this.chatHistory = null) },
    );
  }

  // The island's chat so far (the game keeps the last 30, those said before
  // you came too), the newest at the bottom and in view. Each line can be
  // selected, and 📋 copies it; where the clipboard is out of reach (a page
  // not on https), it goes into the box instead.
  renderChatHistory() {
    const g = this.game;
    const view = this.chatHistory;
    if (!g || !view?.el.isConnected) return;
    const lines = g.chat
      .map((m) => ({ m, text: typeof m.text === 'string' && m.text ? m.text : Number.isInteger(m.p) ? PHRASES[m.p] : STICKER_EMOJI[m.e] }))
      .filter((l) => l.text);
    const atEnd = view.el.scrollHeight - view.el.scrollTop - view.el.clientHeight < 8;
    view.el.hidden = !lines.length;
    view.el.replaceChildren(
      ...lines.map(({ m, text }) => {
        const who = m.pid === g.pid ? 'Me' : (m.name ?? g.players.get(m.pid)?.name ?? 'Someone');
        return h(
          'div',
          { class: `said${m.pid === g.pid ? ' mine' : ''}` },
          h('span', { class: 'said-text', lang: langOf(text) || undefined }, h('b', {}, `${who}: `), text),
          h(
            'button',
            {
              class: 'copy',
              type: 'button',
              'aria-label': `Copy “${text}”`,
              title: 'Copy',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  this.toast('📋', 'Copied! Paste it anywhere you type.');
                } catch {
                  view.box.value = [...text].slice(0, CHAT_MAX).join('');
                  view.box.focus();
                }
              },
            },
            '📋',
          ),
        );
      }),
    );
    if (atEnd || !view.shown) view.el.scrollTop = view.el.scrollHeight;
    view.shown = true;
  }

  emoteDialog() {
    const g = this.game;
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '😊 Emotes'),
          h(
            'div',
            { class: 'grid' },
            ...EMOTES.map((e) =>
              h(
                'button',
                {
                  class: 'choice',
                  type: 'button',
                  onclick: () => {
                    g.emote(e.key);
                    this.closeModal();
                  },
                },
                h('span', { class: 'emoji' }, e.icon),
                e.name,
              ),
            ),
          ),
          this.hideSeekPart(),
        );
      },
      { narrow: true, seeThrough: true },
    );
  }

  // Hide and seek, in the island's window: 🙈 I'll be it! to start a round
  // with everyone else on the island hiding, or how the round is going,
  // and 🏳️ Stop for the seeker and the island's owner. It redraws itself as
  // the round changes.
  hideSeekPart() {
    const part = h('div', { class: 'hideseek-part' });
    const draw = () => {
      const g = this.game;
      if (!g) return;
      const r = g.hideseek;
      const friends = [...g.players.values()].filter((p) => p.id !== g.pid).length;
      const rows = [h('h3', {}, '🙈 Hide and seek')];
      if (!r || r.phase === 'done') {
        rows.push(
          h('p', { class: 'muted' }, 'Whoever is it shuts their eyes and counts to 20 while everyone else hides, then has 3 minutes to find them all. Come close with nothing in the way and you are found!'),
          friends
            ? h(
                'div',
                { class: 'row', style: 'justify-content:center' },
                h(
                  'button',
                  {
                    class: 'big green hideseek-start',
                    type: 'button',
                    onclick: () => {
                      g.hideSeekStart();
                      this.closeModal();
                    },
                  },
                  h('span', { class: 'emoji' }, '🙈'),
                  ' I’ll be it!',
                ),
              )
            : h('p', { class: 'muted' }, 'You need a friend on the island to play. Invite one!'),
        );
      } else {
        const hiding = r.hiders.filter((pid) => !r.found.includes(pid)).length;
        const who = r.seeker === g.pid ? 'You are' : `${g.players.get(r.seeker)?.name ?? 'A friend'} is`;
        rows.push(h('p', {}, r.phase === 'hide' ? `${who} counting while everyone hides.` : `${who} looking: ${r.found.length} found, ${hiding} still hiding.`));
        if (r.seeker === g.pid || g.pid === g.host)
          rows.push(
            h(
              'div',
              { class: 'row', style: 'justify-content:center' },
              h(
                'button',
                {
                  class: 'chip hideseek-stop',
                  type: 'button',
                  onclick: () => {
                    g.hideSeekStop();
                    this.closeModal();
                  },
                },
                '🏳️ Stop the round',
              ),
            ),
          );
      }
      part.replaceChildren(...rows);
    };
    this.drawHideSeekPart = draw;
    draw();
    return part;
  }

  inviteDialog() {
    const g = this.game;
    const handlers = this.gameHandlers;
    this.openModal(
      (root) => {
        root.append(h('h2', {}, `🏝️ ${g.world?.name ?? 'Island'}`));
        if (g.shared) root.append(h('p', { class: 'muted' }, '🌟 Everyone’s island: anybody can come, and the more of you there are, the sooner it is free.'));
        // Everyone here by name, first: on phones, the only place to see who is.
        root.append(
          h('h3', {}, `👫 Here now (${g.players.size})`),
          h(
            'div',
            { class: 'here-now' },
            ...[...g.players.values()].map((p) =>
              h(
                'span',
                { class: 'friend', style: `--c:${shirtColor(p.look.shirt)}` },
                this.faceOf(p.look),
                h('span', { class: 'who', lang: langOf(p.name) || undefined }, levelTag(p.look), p.name, p.id === g.host ? ' 🏝️' : '', p.id === g.pid ? h('span', { class: 'muted' }, ' (you)') : ''),
              ),
            ),
          ),
        );
        if (g.shared) {
          // Anyone comes with 🌟 Adventure Isle on the title screen.
        } else if (handlers.canInvite()) {
          const link = handlers.inviteLink();
          root.append(
            h('p', {}, 'Tell your friends this code. They choose “Visit a friend” and type it in:'),
            h('div', { class: 'big-code' }, prettyCode(g.code)),
            h(
              'div',
              { class: 'row', style: 'justify-content:center' },
              h(
                'button',
                {
                  class: 'chip',
                  type: 'button',
                  onclick: async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      this.toast('📋', 'Invite link copied! Ask a grown-up to send it to your friend.');
                    } catch {
                      this.toast('🙈', 'Could not copy. Read the code out loud instead!', 'warn');
                    }
                  },
                },
                '📋 Copy invite link',
              ),
            ),
          );
        } else {
          root.append(h('p', {}, 'You are playing alone on this island. Open it to friends in ⚙️ Settings.'));
        }
        if (g.pid === g.host && g.passcode) {
          root.append(h('p', { class: 'passcode-line' }, '🔒 Passcode ', h('b', { class: 'passcode' }, g.passcode), ': new friends type it to come in.'));
        } else if (g.settings.passcode) {
          root.append(h('p', { class: 'muted' }, '🔒 This island has a passcode.'));
        }
        if (g.song) root.append(h('p', { class: 'muted song-line' }, '🎵 The island song: ', h('b', { lang: langOf(g.song.name) || undefined }, g.song.name)));
        root.append(this.hideSeekPart());
        const adv = g.adventure;
        if (adv?.duel) root.append(...duelCard(this, g));
        else if (g.nod) root.append(...this.dreamCard(g, adv));
        else if (g.book) root.append(...this.bookCard(g, adv));
        else if (g.gig) root.append(...this.gigCard(g, adv));
        else if (adv?.battles) root.append(...this.battleCard(g, adv));
        else if (adv?.quests) root.append(...this.questCard(g, adv));
        else if (adv) {
          const camps = [...adv.camps.values()];
          const castle = camps.find((c) => c.kind === 'castle');
          // Which stage of the isle this is, and which chapter of its story
          // (with the Star Shards won back so far).
          const story = adv.story;
          const shards = story.shards - (adv.won ? 0 : 1);
          root.append(
            h('h3', {}, adv.won ? `🏆 ${story.name} is free!` : `${story.icon} Chapter ${story.n}: ${story.name}`),
            h(
              'div',
              { class: 'adventure-list' },
              h('div', { class: 'camp' }, story.episode.icon, ` Episode ${story.episode.n}`, h('span', { class: 'muted' }, story.episode.title)),
              h('div', { class: 'camp' }, '🌟', ' Stage', h('span', { class: 'muted' }, `${story.n} of ${story.of}`)),
              h('div', { class: 'camp' }, story.episode.token.colours ? '🌈' : (story.episode.token.icon ?? '⭐'), story.episode.token.colours ? ' Colours' : ` ${story.episode.token.many[0].toUpperCase()}${story.episode.token.many.slice(1)}`, h('span', { class: 'muted' }, `${shards} of ${story.of}`)),
              ...camps
                .filter((c) => c.kind === 'camp')
                .map((c) => h('div', { class: `camp${c.freed ? ' free' : ''}` }, c.freed ? '🚩' : '🏴', ` ${g.campLabel(c)}`, h('span', { class: 'muted' }, c.freed ? 'free' : c.progress > 0 ? `${Math.floor(c.progress * 100)}%` : 'monsters'))),
              castle ? h('div', { class: `camp castle${adv.won ? ' free' : ''}` }, g.bossInfo().icon, ` ${g.bossInfo().name}, ${story.lair}`, h('span', { class: 'muted' }, adv.won ? 'popped' : adv.shield ? 'in a bubble 🫧' : 'ready to pop!')) : '',
            ),
            adv.won
              ? ''
              : h('p', { class: 'muted' }, 'Free the camps one after another along the way: each one freed opens the gate on to the next. Pop the monsters of a camp, then stand by its flag together to raise yours. More friends, faster!'),
            h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.storyDialog() }, '📖 The story'), h('button', { class: 'chip', type: 'button', onclick: () => this.monsterBook() }, '👾 Monster collection'), h('button', { class: 'chip', type: 'button', onclick: () => this.newIsleGameDialog() }, '🆕 New game')),
          );
        }
        // (And this episode's soul weapon: ui-souls.js.)
        if (adv && !adv.duel) root.append(...soulLines(this, g));
        const def = g.defense;
        if (def) {
          const built = def.pads.filter((p) => p.level > 0).length;
          root.append(
            h('h3', {}, def.state === 'won' ? '🏆 This island is safe!' : '🗼 Tower defense'),
            h(
              'div',
              { class: 'adventure-list' },
              h('div', { class: `camp${def.state === 'won' ? ' free' : ''}` }, '🌊', ' Wave', h('span', { class: 'muted' }, def.state === 'won' ? 'all seen off' : `${def.wave} of ${def.waves}${def.state === 'march' ? ', coming!' : ''}`)),
              h('div', { class: 'camp' }, '🌟', ' Star Stone', h('span', { class: 'muted' }, `${def.hearts} of ${def.max} hearts`)),
              h('div', { class: 'camp' }, '🗼', ' Towers', h('span', { class: 'muted' }, `${built} of ${def.pads.length} pads`)),
              h('div', { class: 'camp' }, '🧱', ' Bricks', h('span', { class: 'muted' }, String(def.bricks))),
            ),
            def.state === 'won' ? '' : h('p', { class: 'muted' }, 'Stand by a wooden pad beside the road to build a tower there, and again to make it bigger. Pop monsters for more bricks!'),
          );
        }
        // Players with a login, to invite one who is playing now.
        if (this.handlers?.login?.available()) {
          root.append(h('div', { class: 'row', style: 'justify-content:center;margin-top:8px' }, h('button', { class: 'chip', type: 'button', onclick: () => this.playersDialog() }, '👫 Invite a player')));
        }
      },
      { narrow: true },
    );
  }

  // The island's passcode, for its owner: off, anyone can come in; on, new
  // visitors type its four numbers (🎲 rolls new ones). Friends who came in
  // before come back without it.
  passcodeSetting() {
    const g = this.game;
    const handlers = this.gameHandlers;
    const el = h('div', { class: 'passcode-setting' });
    const draw = () => {
      const on = Boolean(g.passcode);
      const sw = h('button', { class: `switch${on ? ' on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Passcode' });
      sw.onclick = () => {
        this.sound.play('ui');
        set(on ? '' : randomPasscode());
      };
      const detail = on
        ? h('div', { class: 'muted' }, 'New visitors type ', h('b', { class: 'passcode' }, g.passcode), ' to come in.')
        : h('div', { class: 'muted' }, `Anyone can come in. Turn on so new visitors need ${PASSCODE_LENGTH} numbers.`);
      el.replaceChildren(h('div', { class: 'setting' }, h('div', {}, h('b', {}, '🔒 Passcode'), detail), sw));
      if (!on) return;
      const box = h('input', { type: 'text', class: 'text-input passcode-input', inputmode: 'numeric', maxLength: PASSCODE_LENGTH, value: g.passcode, autocomplete: 'off', 'aria-label': 'Change the passcode' });
      box.addEventListener('input', () => (box.value = box.value.replace(/\D/g, '').slice(0, PASSCODE_LENGTH)));
      box.addEventListener('change', () => {
        if (box.value.length === PASSCODE_LENGTH) {
          if (box.value !== g.passcode) set(box.value);
          return;
        }
        this.sound.play('no');
        this.toast('🙈', `A passcode has ${PASSCODE_LENGTH} numbers.`, 'warn');
        box.value = g.passcode;
      });
      box.addEventListener('keydown', (e) => e.key === 'Enter' && box.blur());
      const roll = h(
        'button',
        {
          class: 'chip',
          type: 'button',
          onclick: () => {
            this.sound.play('ui');
            set(randomPasscode());
          },
        },
        '🎲 New numbers',
      );
      el.append(h('div', { class: 'row passcode-row' }, box, roll));
    };
    // Shown at once; the island tells everyone it has one, and its owner the numbers.
    const set = (passcode) => {
      handlers.setPasscode(passcode);
      g.passcode = passcode;
      g.settings = { ...g.settings, passcode: passcode !== '' };
      draw();
    };
    draw();
    return el;
  }

  // The island's song, for its owner: an MP3 from their device that plays
  // for everyone instead of the island music, or the island music again.
  songSetting() {
    const g = this.game;
    const handlers = this.gameHandlers;
    const el = h('div', { class: 'song-setting' });
    const file = h('input', { type: 'file', accept: '.mp3,audio/mpeg', hidden: true, 'aria-label': 'Pick an MP3 song' });
    let busy = false;
    file.addEventListener('change', async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked) return;
      busy = true;
      draw();
      const problem = await handlers.playSong(picked);
      busy = false;
      if (problem) {
        this.sound.play('no');
        this.toast('🙈', problem, 'warn');
      }
      draw();
    });
    const draw = () => {
      const song = g.song;
      const detail = busy
        ? 'Getting the song ready…'
        : song
          ? h('span', {}, song.ready ? '▶️ ' : '⏳ ', h('b', { class: 'song-name', lang: langOf(song.name) || undefined }, song.name))
          : 'Play an MP3 from your device for everyone here, instead of the island music.';
      el.replaceChildren(
        h('div', { class: 'setting' }, h('div', {}, h('b', {}, '🎵 Island song'), h('div', { class: 'muted' }, detail))),
        h(
          'div',
          { class: 'row song-row' },
          h(
            'button',
            {
              class: 'chip',
              type: 'button',
              disabled: busy,
              onclick: () => {
                this.sound.unlock();
                this.sound.play('ui');
                file.click();
              },
            },
            song ? '🎵 Pick another song' : '🎵 Pick an MP3',
          ),
          song
            ? h(
                'button',
                {
                  class: 'chip',
                  type: 'button',
                  disabled: busy,
                  onclick: async () => {
                    this.sound.play('ui');
                    await handlers.playSong(null);
                    draw();
                  },
                },
                '🎶 Island music',
              )
            : null,
        ),
        file,
      );
    };
    this.drawSong = draw;
    draw();
    return el;
  }

  // Where the camera looks from, picked outright; 🎥 and L step through the same.
  viewSetting() {
    const r = this.game.renderer;
    const row = h('div', { class: 'row' });
    const draw = () =>
      row.replaceChildren(
        ...Object.entries(VIEW_NAMES).map(([name, words]) =>
          h('button', { class: `chip${r.viewName === name ? ' on' : ''}`, type: 'button', 'data-view': name, onclick: () => {
            this.sound.play('ui');
            r.setView(name);
            draw();
          } }, `${VIEW_ICONS[name]} ${words[0].toUpperCase()}${words.slice(1)}`),
        ),
      );
    draw();
    return h('div', { class: 'setting' }, h('b', {}, '🎥 Look'), row);
  }

  // How finished the picture is (quality.js): Auto, or one picked outright.
  qualitySetting() {
    const p = this.profile;
    const row = h('div', { class: 'row' });
    const draw = () =>
      row.replaceChildren(
        ...QUALITY_CHOICES.map((key) =>
          h('button', { class: `chip${(p.settings.quality ?? 'auto') === key ? ' on' : ''}`, type: 'button', 'data-quality': key, onclick: () => {
            this.sound.play('ui');
            p.setting('quality', key);
            this.gameHandlers.applySettings();
            draw();
          } }, QUALITY_WORDS[key]),
        ),
      );
    draw();
    return h('div', { class: 'setting' }, h('b', {}, '🖼️ Picture'), row);
  }

  settingsDialog() {
    const g = this.game;
    const handlers = this.gameHandlers;
    const p = this.profile;
    const isHost = g.pid === g.host;
    this.openModal((root) => {
      const toggle = (on, label, detail, fn) => {
        const sw = h('button', { class: `switch${on ? ' on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': label });
        sw.onclick = () => {
          on = !on;
          sw.classList.toggle('on', on);
          sw.setAttribute('aria-checked', String(on));
          this.sound.play('ui');
          fn(on);
        };
        return h('div', { class: 'setting' }, h('div', {}, h('b', {}, label), detail ? h('div', { class: 'muted' }, detail) : null), sw);
      };
      root.append(
        h('h2', {}, '⚙️ Settings'),
        this.soundSettings(),
        toggle(p.settings.studs, '🔵 Bumpy bricks', 'The round bumps on top of blocks.', (on) => {
          p.setting('studs', on);
          handlers.applySettings();
        }),
        toggle(p.settings.autoJump, '🦘 Hop up steps by myself', null, (on) => p.setting('autoJump', on)),
        toggle(p.settings.map, '🗺️ Little map', 'Where you, your friends and the animals are.', (on) => {
          p.setting('map', on);
          this.renderMap();
        }),
        this.viewSetting(),
        this.qualitySetting(),
      );
      if (handlers.keeper?.config && handlers.login?.who()) {
        // Logged in, copies always go: that is what the login is for.
        root.append(h('div', { class: 'setting' }, h('div', {}, h('b', {}, `🔑 Logged in as ${handlers.login.username() || p.name}`), h('div', { class: 'muted keeper-status' }, this.keeperText()))));
      } else if (handlers.keeper?.config) {
        root.append(
          toggle(p.settings.keeper !== false, '💾 Safe copies', h('span', { class: 'keeper-status' }, this.keeperText()), (on) => {
            p.setting('keeper', on);
            handlers.keeper.setEnabled(on);
            this.renderKeeper();
          }),
        );
      }
      const full = this.fullscreenSetting();
      if (full) root.append(full);
      if (isHost) {
        root.append(h('h3', {}, '🏝️ Island rules'));
        if (handlers.canToggleOnline()) {
          root.append(toggle(handlers.isOnline(), '👫 Friends can visit', 'Friends join with your island code.', (on) => handlers.setOnline(on)));
        }
        // An island that stays just as it is (the CTB island) has no such toggle.
        if (!g.settings.owned) {
          root.append(
            toggle(g.settings.build === 'everyone', '🧱 Friends can build', 'Turn off so only you can change the island. Friends can still pick up treasures.', (on) =>
              g.send({ t: 'host', cmd: 'settings', settings: { build: on ? 'everyone' : 'host' } }),
            ),
          );
        }
        root.append(
          toggle(g.settings.locked, '🚪 No new visitors', 'Friends already here can stay.', (on) => g.send({ t: 'host', cmd: 'settings', settings: { locked: on } })),
          this.passcodeSetting(),
          toggle(Boolean(g.settings.monsters), '👾 Monsters', MONSTERS_ABOUT, (on) => g.send({ t: 'host', cmd: 'settings', settings: { monsters: on } })),
          this.songSetting(),
        );
        const dayRow = h('div', { class: 'row' });
        const days = [
          ['cycle', '🌗 Day and night'],
          ['day', '☀️ Always day'],
          ['night', '🌙 Always night'],
        ];
        const drawDays = () =>
          dayRow.replaceChildren(
            ...days.map(([key, label]) =>
              h(
                'button',
                {
                  class: `chip${g.settings.day === key ? ' on' : ''}`,
                  type: 'button',
                  onclick: () => {
                    g.send({ t: 'host', cmd: 'settings', settings: { day: key } });
                    g.settings = { ...g.settings, day: key };
                    this.sound.play('ui');
                    drawDays();
                  },
                },
                label,
              ),
            ),
          );
        drawDays();
        root.append(h('div', { class: 'setting' }, h('b', {}, 'Time'), dayRow));
      }
      const others = [...g.players.values()].filter((q) => q.id !== g.pid);
      if (others.length) {
        root.append(
          h('h3', {}, '👫 Friends here'),
          ...others.map((q) =>
            h(
              'div',
              { class: 'player-row' },
              h('span', { class: 'friend', style: `--c:${shirtColor(q.look.shirt)}` }, lookIcon(q.look)),
              h('span', { class: 'who' }, levelTag(q.look), q.name, q.id === g.host ? ' 🏝️' : ''),
              isHost
                ? h(
                    'button',
                    {
                      class: 'chip',
                      type: 'button',
                      onclick: () =>
                        this.confirm(`Send ${q.name} home?`, '👋 Send home', () => {
                          g.send({ t: 'host', cmd: 'kick', pid: q.id });
                        }),
                    },
                    '👋 Send home',
                  )
                : null,
            ),
          ),
        );
      }
      root.append(
        h(
          'div',
          { class: 'row', style: 'margin-top:18px' },
          handlers.canSave() ? h('button', { class: 'chip', type: 'button', onclick: () => handlers.saveFile() }, '💾 Save island to a file') : null,
          h('button', { class: 'chip', type: 'button', onclick: () => this.meDialog() }, '🎨 Change me'),
          h('button', { class: 'chip', type: 'button', onclick: () => this.petDialog() }, '🐾 My pet'),
          this.reportButton('chip'),
          this.ideaButton('chip'),
          h(
            'button',
            {
              class: 'chip',
              type: 'button',
              onclick: () => {
                this.closeModal();
                handlers.leave();
              },
            },
            '🚪 Leave island',
          ),
        ),
      );
    });
  }

  // Saves a picture of the island (without the buttons) to the device, and
  // counts towards the 📸 Photographer sticker (5 of them) — on whichever
  // world you are in: your own, or the isle's own there.
  takePhoto() {
    const g = this.game;
    if (!g) return;
    let url;
    try {
      url = g.renderer.photo();
    } catch {
      this.toast('🙈', 'The camera did not work this time.', 'warn');
      return;
    }
    const flash = $('flash');
    flash.hidden = true;
    void flash.offsetWidth;
    flash.hidden = false;
    setTimeout(() => (flash.hidden = true), 520);
    this.sound.play('photo');
    g.profile?.count('photos');
    const a = document.createElement('a');
    const name = (g.world?.name ?? 'island').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    a.href = url;
    a.download = `${name}-photo.png`;
    document.body.append(a);
    a.click();
    a.remove();
    this.toast('📸', 'Click! Your photo is saved.');
  }

  // The big map: the whole island, everyone's names and the animals.
  mapDialog() {
    const g = this.game;
    if (!g?.world) return;
    this.openModal(
      (root) => {
        const canvas = h('canvas', { class: 'big-map', role: 'img', 'aria-label': `Map of ${g.world.name}` });
        root.append(h('h2', {}, `🗺️ ${g.world.name}`), canvas, h('p', { class: 'muted map-note' }, 'The yellow arrow is you!'));
        this.minimap.big = canvas;
      },
      { onClose: () => (this.minimap.big = null) },
    );
    // Now, not a frame later: there is no next frame in a tab that is not being shown.
    this.minimap.draw();
  }

  // ------------------------------------------------ live parts of the HUD

  // The little map, unless it was switched off in Settings.
  renderMap() {
    // (No map of the Land of Nod: it has no top to look down on it from; nor
    // of a page of the Storybook, which is all there is to see.)
    const off = !this.profile.settings.map || Boolean(this.game?.nod) || Boolean(this.game?.book) || Boolean(this.game?.gig);
    $('minimap').hidden = off;
    this.minimap.hidden = off;
    this.minimap.relayout();
  }

  renderIsland() {
    const g = this.game;
    if (!g?.world) return;
    $('island-name').textContent = `${g.adventure?.duel ? g.adventure.story.icon : (THEME_ICON[g.world.theme] ?? '🏝️')} ${g.world.name}`;
    // The shared isle is open to everyone from the title screen: no code to
    // tell anybody.
    const code = $('island-code');
    code.hidden = g.shared;
    code.replaceChildren(...(g.shared ? [] : this.gameHandlers?.canInvite() || g.watching ? [h('span', { class: 'word' }, 'Code '), prettyCode(g.code)] : ['Playing alone']));
    // Adventure Isle's stage, bright where its code goes (as in 👫 Players);
    // on a Grow Island, every coin spent on it all told, for everyone to see.
    const adv = g.adventure;
    const grow = isGrow(g.world);
    const stage = $('island-stage');
    stage.hidden = !adv && !grow;
    stage.title = grow ? `Coins spent on ${g.world.name} by everyone, all told` : '';
    stage.replaceChildren(...(adv?.duel ? ['⚔️ ', h('span', { class: 'word' }, 'A soul duel')] : adv ? [`${adv.story.episode.icon} `, h('span', { class: 'word' }, 'Stage '), String(adv.story.n)] : grow ? [`🪙 ${(g.spent ?? 0).toLocaleString()}`, h('span', { class: 'word' }, ' spent')] : []));
  }

  // Your HP, shown while the island has monsters (or camps to free): the
  // number and a bar, going amber and then red as it runs low, and a shake
  // when a bump takes some. On Adventure Isle, how many camps are free too.
  renderHp() {
    const el = $('hearts');
    const row = $('hp-row');
    const g = this.game;
    const adv = g?.adventure;
    const shown = Boolean(g?.settings.monsters) || Boolean(adv && !adv.won);
    const auto = this.renderAuto();
    el.hidden = !shown;
    row.hidden = !shown && !auto;
    if (!shown) {
      this.hpShown = Infinity;
      this.renderPotion();
      return;
    }
    const { hp, maxHp } = g;
    const share = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    // A dragon under you has hearts of its own, by yours: monster bumps take
    // those (game.js rideHeartsNews), never your HP.
    const ride = g.riding?.type === 'dragon' ? g.critters.get(g.riding.id) : null;
    const dragon = ride ? { hp: ride.rideHearts ?? 0, max: ride.rideMax ?? 0 } : null;
    const dragonBar = dragon ? h('span', { class: `hp-bar dragon${dragon.hp <= dragon.max * 0.25 ? ' low' : ''}` }, h('span', { style: `width: ${((Math.max(0, dragon.hp) / Math.max(1, dragon.max)) * 100).toFixed(1)}%` })) : '';
    // (On Toon Isle, its battles won so far in place of camps freed.)
    // (In the Land of Nod, its nightmares over, how brave you are feeling and
    // the winks found.)
    const nod = adv && g.nod ? g.nod : null;
    // (In a story of the Storybook, its pages done, and the stars you have.)
    const book = adv && g.book ? g.book : null;
    // (On a stage of Melody Isle, its songs got right.)
    const gig = adv && g.gig ? g.gig : null;
    // (On a chapter told in challenges, the fourth episode's, the locks open
    // on the bell's cage so far.)
    const quests = adv && !nod && !book && !gig && adv.quests?.size ? [...adv.quests.values()] : null;
    const camps = gig ? Array.from({ length: gig.songsAll }, (_, i) => ({ freed: i < gig.songsDone })) : book ? Array.from({ length: book.pagesAll }, (_, i) => ({ freed: i < book.pagesDone })) : nod ? [...nod.nightmares.values()].map((n) => ({ freed: n.done })) : quests ? quests.map((q) => ({ freed: q.done })) : adv ? (adv.battles ? [...adv.battles.values()].map((b) => ({ freed: b.done })) : [...adv.camps.values()].filter((c) => c.kind === 'camp')) : [];
    const freed = camps.filter((c) => c.freed).length;
    el.setAttribute('aria-label', `${hp} of ${maxHp} HP${dragon ? `, dragon ${dragon.hp} of ${dragon.max}` : ''}${adv ? `, ${freed} of ${camps.length} ${nod ? 'nightmares over' : book ? 'pages done' : gig ? 'songs played' : quests ? 'locks open' : adv.battles ? 'battles won' : 'camps free'}` : ''}`);
    el.replaceChildren(
      h('span', { class: 'hp-label' }, '❤️ HP'),
      h('span', { class: `hp-bar${share <= 0.25 ? ' low' : share <= 0.5 ? ' half' : ''}` }, h('span', { style: `width: ${(share * 100).toFixed(1)}%` })),
      h('span', { class: 'hp-num' }, `${hp}/${maxHp}`),
      dragon ? h('span', { class: 'hp-label' }, '🐲') : '',
      dragonBar,
      // A soul weapon in hand: the stamina its swings take (renderStamina).
      g.staminaSoul ? h('span', { class: 'stamina', title: 'Stamina: every swing of a soul weapon takes some, and it comes back as you rest' }, h('span', { class: 'hp-label' }, '⚡'), h('span', { class: 'hp-bar stamina-bar' }, h('span'))) : '',
      adv && !adv.duel ? h('span', { class: 'camps' }, `${nod ? '🌟' : book ? '🔖' : gig ? '🎵' : quests ? '🔓' : adv.battles ? '🏮' : '🚩'} ${freed}/${camps.length}`) : '',
      book ? h('span', { class: 'camps', title: 'Stars picked up' }, `⭐ ${book.got.size}/${book.starsAll}`) : '',
      nod && !adv.duel ? h('span', { class: 'camps', title: 'Winks found' }, `😉 ${nod.winks.size}/${nod.world.winks.length}`) : '',
      nod ? h('span', { class: `courage${nod.fight.courage >= COURAGE ? ' full' : ''}`, 'aria-label': `Courage ${Math.floor(nod.fight.courage)} of ${COURAGE}` }, ...Array.from({ length: COURAGE }, (_, i) => h('i', { class: nod.fight.courage >= i + 1 ? 'on' : nod.fight.courage > i ? 'half' : '' }, '★'))) : '',
    );
    this.renderBurst();
    this.renderStamina();
    if (hp < (this.hpShown ?? Infinity)) {
      el.classList.remove('hurt');
      void el.offsetWidth;
      el.classList.add('hurt');
    }
    this.hpShown = hp;
    this.renderPotion();
  }

  // The 🤖 button, on Adventure Isle only: lit while it plays by itself, with
  // how many tokens you have, and dim with a 🔒 on a stage you have not beaten
  // yet. Whether it is there.
  renderAuto() {
    const el = $('btn-auto');
    const there = Boolean(this.pilot?.can(this.game));
    el.hidden = !there;
    if (there) {
      const fresh = this.pilot.barred(this.game) === 'new';
      const n = this.game.profile.data.autos;
      el.classList.toggle('locked', fresh);
      el.querySelector('.auto-face').textContent = fresh ? '🔒' : '🤖';
      el.querySelector('.auto-word').textContent = fresh ? ' Auto' : ` Auto · ${n}`;
      el.setAttribute('aria-label', fresh ? 'Auto: only on a stage you have beaten before' : `Auto: play by itself (${n} ${n === 1 ? 'token' : 'tokens'} left)`);
    }
    el.classList.toggle('on', there && this.pilot.on);
    el.setAttribute('aria-pressed', String(there && this.pilot.on));
    return there;
  }

  // Not switched on: why not (pilot.js barred).
  autoRefused(why) {
    this.sound.play('no');
    this.toast('🤖', why === 'new' ? 'Auto only plays stages you have beaten before. Beat this one yourself first!' : `You need an Auto Token: 🪙 ${AUTO_TOKEN.price} each in the 🛒 shop. One plays a whole stage.`);
  }

  // A token spent on this stage.
  autoSpent(left) {
    this.renderHp();
    this.toast('🤖', `One Auto Token used for this stage. ${left || 'None'} left.`);
  }

  // The automatic mode switched on or off — by itself, when this stage is not
  // one it may play (why: pilot.js barred).
  autoNews(on, why = '') {
    this.sound.play('ui');
    this.renderHp();
    if (!this.game) return;
    if (why) {
      this.toast('🤖', why === 'new' ? 'Auto is off: you have not beaten this stage yet, so this one is yours to play!' : `Auto is off: no Auto Tokens left. Get more in the 🛒 shop, 🪙 ${AUTO_TOKEN.price} each.`);
      this.keyOfferNews();
      return;
    }
    this.toast('🤖', on ? `Auto is on: you play by yourself! Move whenever you like, and ${this.input.touchMode ? 'tap 🤖' : 'press U'} to stop.` : 'Auto is off: over to you!');
    if (!on) this.keyOfferNews();
  }

  // How much stamina you have for a soul weapon's swings (game.js soulSpend),
  // by your HP; a flash when a swing wanted more than there was.
  renderStamina(out = false) {
    const g = this.game;
    const el = $('hearts');
    const bar = el.querySelector('.stamina');
    // In hand or not since the row was drawn: drawn again (renderHp).
    if (Boolean(bar) !== Boolean(g?.staminaSoul && !el.hidden)) {
      if (!el.hidden) this.renderHp();
      return;
    }
    if (!bar) return;
    const share = (g.staminaShare ?? 100) / 100;
    bar.querySelector('.stamina-bar > span').style.width = `${(share * 100).toFixed(0)}%`;
    bar.querySelector('.stamina-bar').classList.toggle('low', share < 0.2);
    bar.setAttribute('aria-label', `Stamina ${Math.round(share * 100)}%`);
    if (out) {
      bar.classList.remove('out');
      void bar.offsetWidth;
      bar.classList.add('out');
    }
  }

  // The ✨ button (V): a Brave Burst, once you are as brave as can be, in the
  // Land of Nod.
  renderBurst() {
    const el = $('burst');
    const nod = this.game?.nod;
    const ready = Boolean(nod) && nod.fight.courage >= COURAGE && !this.game.dizzy;
    if (el.hidden === ready) el.hidden = !ready;
    if (ready) {
      const touch = this.input.touchMode;
      if (el.dataset.key !== String(touch)) {
        el.dataset.key = String(touch);
        el.replaceChildren('✨ Brave Burst!', touch ? '' : h('kbd', {}, 'V'));
      }
    }
  }

  // The 🧪 button by your HP (shop.js): a potion to drink, there whenever
  // you have one and there is something to drink it for — some HP missing,
  // or sitting dizzy on Adventure Isle.
  renderPotion() {
    const el = $('btn-potion');
    const g = this.game;
    const n = this.profile?.data.potions ?? 0;
    const drinkable = Boolean(g) && !g.closed && n > 0 && (g.hp < g.maxHp || g.dizzy);
    el.hidden = !drinkable;
    if (!drinkable) return;
    const text = `🧪 ${n}`;
    if (el.textContent !== text) el.textContent = text;
    el.setAttribute('aria-label', `Drink an HP potion (${n} left)`);
  }

  // A round of hide and seek: over the hotbar, the count or the time left
  // and how many are found; the seeker, counting, sees only the count.
  // Called every frame, so it changes only what changed.
  renderHideSeek() {
    const g = this.game;
    const r = g?.hideseek;
    const el = $('hideseek');
    const fold = $('blindfold');
    const left = g ? g.hideSeekLeft() : 0;
    const counting = Boolean(g?.counting);
    if (fold.hidden === counting) fold.hidden = !counting;
    if (counting && $('blindfold-count').textContent !== String(left)) $('blindfold-count').textContent = String(left);
    const key = r ? `${r.phase}|${r.seeker}|${r.hiders.join()}|${r.found.join()}|${left}` : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.hidden = !r;
    if (!r) return;
    const name = (pid) => (pid === g.pid ? 'You' : (g.players.get(pid)?.name ?? 'A friend'));
    const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const found = h('span', { class: 'found' }, `👀 ${r.found.length}/${r.hiders.length}`);
    const me = r.seeker === g.pid ? 'seeker' : r.found.includes(g.pid) ? 'found' : r.hiders.includes(g.pid) ? 'hider' : 'watching';
    if (r.phase === 'hide') {
      el.replaceChildren(h('span', {}, `🙈 ${name(r.seeker)} ${r.seeker === g.pid ? 'are' : 'is'} counting: ${left}`), h('span', { class: 'muted' }, me === 'hider' ? 'Hide!' : 'Shh…'));
    } else if (r.phase === 'seek') {
      el.replaceChildren(h('span', {}, `🔍 ${clock}`), found, h('span', { class: 'muted' }, { seeker: 'Find them!', found: 'Found!', hider: 'Stay hidden!', watching: `${name(r.seeker)} is it` }[me]));
    } else {
      el.replaceChildren(h('span', {}, '🙈 Hide and seek is over'), found);
    }
  }

  // A race on a racing island: over the hotbar, the countdown to line up,
  // then your lap, your place and the race's time (or, watching, who is in
  // front), then the podium; and 3, 2, 1, GO! big over the track. Called
  // every frame, so it changes only what changed.
  renderRace(g) {
    const r = g?.race;
    const el = $('race');
    const count = $('race-count');
    const left = g ? g.raceLeft() : 0;
    // The countdown, and GO! for a moment after.
    let big = '';
    if (r?.phase === 'grid' && left <= COUNT_MS && g.racing) big = String(Math.max(1, Math.ceil(left / 1000)));
    else if (performance.now() - (this.raceGoAt ?? -1e9) < 1000 && g?.racing) big = 'GO!';
    if (count.textContent !== big) {
      count.textContent = big;
      count.classList.toggle('go', big === 'GO!');
      if (big) this.sound.play(big === 'GO!' ? 'ding' : 'ui');
    }
    if (count.hidden === Boolean(big)) count.hidden = !big;
    const secs = Math.ceil(left / 1000);
    const going = r?.phase === 'race' ? Math.floor((RACE_MS - left) / 1000) : 0;
    // Up on a dragon round its gates (shared/skyrace.js): which one is next,
    // and, with no race on, your own lap clock.
    const sky = g?.nextGate >= 0 ? g.skyCourse.gates.length : 0;
    const gate = sky ? (g.lap?.start === undefined ? 'To the first gate' : `Gate ${g.nextGate || sky}/${sky}`) : '';
    const own = sky && !r && g.lap?.start !== undefined ? Math.floor((performance.now() - g.lap.start) / 1000) : -1;
    const key = r ? `${r.phase}|${secs}|${going}|${gate}|${r.racers.map((q) => `${q.key}:${q.lap}:${q.place}`).join()}` : own >= 0 ? `own|${own}|${gate}` : '';
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.hidden = !key;
    if (!r) {
      if (own >= 0) el.replaceChildren(h('span', {}, `⏱️ ${Math.floor(own / 60)}:${String(own % 60).padStart(2, '0')}`), h('span', { class: 'muted' }, gate));
      return;
    }
    const me = r.racers.findIndex((q) => q.pid === g.pid);
    const clock = `${Math.floor(going / 60)}:${String(going % 60).padStart(2, '0')}`;
    if (r.phase === 'grid') {
      el.replaceChildren(h('span', {}, `🏁 Race in ${secs}`), h('span', { class: 'muted' }, g.skyCourse ? (g.onRacer ? `${r.racers.length} lined up — wait for GO!` : 'Climb on a 🐉 dragon to race!') : g.onRacer ? `${r.racers.length} lined up — behind the line!` : 'Get in a 🏎️ go-kart to race!'));
    } else if (r.phase === 'race') {
      const mine = r.racers[me];
      if (mine) {
        el.replaceChildren(
          h('span', {}, mine.done ? `🏁 ${lapTime(mine.ms)}` : `🏁 Lap ${Math.max(1, mine.lap)}/${r.laps}`),
          h('span', { class: 'place' }, `${ordinal(me + 1)} of ${r.racers.length}`),
          h('span', { class: 'muted' }, gate && !mine.done ? `${gate} · ⏱️ ${clock}` : `⏱️ ${clock}`),
        );
      } else {
        el.replaceChildren(h('span', {}, '🏁 Race on!'), h('span', { class: 'place' }, `🥇 ${g.racerName(r.racers[0])}`), h('span', { class: 'muted' }, `⏱️ ${clock}`));
      }
    } else {
      const podium = r.racers.slice(0, 3).map((q, i) => `${['🥇', '🥈', '🥉'][i]} ${g.racerName(q)}`);
      el.replaceChildren(h('span', {}, '🏆'), ...podium.map((t) => h('span', {}, t)));
    }
  }

  // 🏁 Race!, while driving a go-kart on a racing island (or up on a dragon
  // on a Dragon Race Island) with no race going;
  // 🏳️ Stop the race, for whoever called it, while it goes. Down over the
  // hotbar, to the left of the kart (its own Get out is on its right).
  raceButton(g, r) {
    const el = $('race-btn');
    const race = g.race;
    const call = g.canCallRace();
    const stop = !call && race && race.phase !== 'done' && race.by === g.pid;
    if ((!call && !stop) || this.modalOpen) {
      el.hidden = true;
      return;
    }
    const label = call ? '🏁 Race!' : '🏳️ Stop the race';
    if (el.dataset.key !== label) {
      el.dataset.key = label;
      el.textContent = label;
      el.setAttribute('aria-label', call ? (g.skyCourse ? 'Start a race: everyone up on a dragon lines up' : 'Start a race: everyone in a go-kart lines up') : 'Stop the race');
    }
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 150;
    // Up in the air on a dragon, down beside how the race is going instead, out
    // of the way of where you are flying.
    const low = g.riding?.r.soar && g.riding.body.flying && w >= 900 && hgt >= 600;
    el.style.transform = low ? `translate(${w / 2 - 175 - width / 2}px, ${hgt - 84}px) translate(-50%, -100%)` : `translate(${Math.max(16 + width / 2, w / 2 - 70 - width / 2)}px, ${Math.max(140, hgt - 230)}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // 🌱 Buy land, on a Grow Island (shared/grow.js), with the plot it buys
  // marked out on the sea in front of you, and what it costs: greyed when
  // your coins are short. Down over the hotbar, right of the middle.
  landButton(g, r) {
    const el = $('land-btn');
    const t = g.landTarget;
    if (!t || this.modalOpen) {
      el.hidden = true;
      return;
    }
    const short = g.profile.data.coins < t.price;
    const key = `${t.price}|${short}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren('🌱 Buy land ', h('span', { class: 'land-price' }, `🪙 ${t.price}`));
      el.setAttribute('aria-label', `Buy the land marked out in green for ${t.price} coins`);
      el.classList.toggle('short', short);
    }
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 170;
    el.style.transform = `translate(${Math.min(w - 16 - width / 2, w / 2 + 70 + width / 2)}px, ${Math.max(140, hgt - 230)}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // On a tower defense island: the wave, the Star Stone's hearts and the
  // bricks to build with; a shake when the Star Stone loses a heart.
  renderDefense() {
    const el = $('defense');
    const d = this.game?.defense;
    el.hidden = !d;
    if (!d) return;
    const wave = d.state === 'won' ? '🏆 Safe!' : `🌊 ${d.wave}/${d.waves}`;
    el.setAttribute('aria-label', `${d.state === 'won' ? 'Every wave seen off' : `Wave ${d.wave} of ${d.waves}`}, the Star Stone has ${d.hearts} of ${d.max} hearts, ${d.bricks} bricks`);
    el.replaceChildren(h('span', {}, wave), h('span', { class: 'stone' }, `🌟 ${d.hearts}`), h('span', {}, `🧱 ${d.bricks}`), d.state === 'march' && d.left ? h('span', { class: 'muted' }, `👾 ${d.left}`) : '');
    if (d.hearts < (this.stoneShown ?? d.max)) {
      el.classList.remove('hurt');
      void el.offsetWidth;
      el.classList.add('hurt');
    }
    this.stoneShown = d.hearts;
  }

  setStatus(state, text) {
    const el = $('status');
    const icon = { online: '🟢', offline: '', connecting: '🟡', reconnecting: '🟡', 'id-taken': '🟡', failed: '🔴' }[state] ?? '';
    // Watching unseen (shared/watch.js), it says so instead, live or a copy.
    el.textContent = this.game?.watching && (state === 'online' || state === 'offline') ? this.game.watchLabel : state === 'online' || state === 'offline' ? '' : `${icon} ${text}`;
    this.renderIsland();
  }

  renderFriends() {
    const g = this.game;
    if (!g) return;
    $('friends').replaceChildren(
      ...[...g.players.values()].map((p) =>
        h(
          'span',
          { class: 'friend', style: `--c:${shirtColor(p.look.shirt)}`, title: p.name },
          this.faceOf(p.look),
          h('span', { class: 'who', lang: langOf(p.name) || undefined }, p.name),
        ),
      ),
    );
    this.fitFriends();
  }

  // A picture of a look as the renderer draws it (see Renderer.portrait), a
  // few each frame so a window full of them opens at once: a blank the size
  // of it until then, or the icon given where nothing can draw it.
  lookPic(look, options, icon) {
    const draw = this.handlers.portrait;
    if (!draw) return icon;
    // (On a Real Island everything is drawn as real.)
    const key = JSON.stringify([look, options, options?.critter || options?.stamp ? this.handlers.theme?.() : lifelike(this.handlers.theme?.())]);
    this.pics ??= new Map();
    const cls = `look-pic${options?.body ? ' body' : ''}`;
    const url = this.pics.get(key);
    if (url) return h('img', { class: cls, src: url, alt: '' });
    const el = h('span', { class: cls });
    this.drawPic({
      look,
      options,
      // Gone again (another pick redrew the row) before it was drawn.
      wanted: () => el.isConnected,
      done: (src) => {
        if (this.pics.size > 600) this.pics.clear();
        if (src) this.pics.set(key, src);
        el.replaceWith(src ? h('img', { class: cls, src, alt: '' }) : icon);
      },
    });
    return el;
  }

  // Draws a picture (Renderer.portrait of look, with options) when its turn
  // comes, if it is still wanted: done(its data URL, or null where nothing
  // can draw it).
  drawPic(job) {
    (this.picQueue ??= []).push(job);
    if (this.drawingPics) return;
    this.drawingPics = true;
    const work = () => {
      const until = performance.now() + 10;
      const waiting = [];
      while (this.picQueue.length && performance.now() < until) {
        const job = this.picQueue.shift();
        if (job.wanted && !job.wanted()) continue;
        let src = null;
        try {
          src = this.handlers.portrait(job.look, job.options);
        } catch {}
        // (Something in it is still being made: again next frame.)
        if (src === undefined) waiting.push(job);
        else job.done(src);
      }
      this.picQueue.push(...waiting);
      this.drawingPics = this.picQueue.length > 0;
      if (this.drawingPics) requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  }

  // A picture of you with something from the shop on (a GEAR level's key,
  // under kind, or an outfit from CLOTHES) and nothing else bought, framed
  // where it is worn: the icon where it cannot be drawn.
  gearPic(kind, key, icon) {
    const { weapon: _, outfit: __, shoes: ___, skates: ____, wings: _____, pet: ______, ...look } = this.profile.look;
    const top = headTop(look.hat, lookHair(look), lookTall(look));
    const options = {
      // A cape from behind.
      outfit: { body: true, turn: key === 'cape' ? 2.6 : 0.4 },
      shoes: { near: 0.75, aim: top - 0.14, turn: 0.5 },
      skates: { near: 0.85, aim: top - 0.18, turn: 1.1 },
      wings: { near: 1.5, aim: 0.55, turn: 2.5 },
      weapon: { held: true },
      glider: { glider: true, turn: 0.6 },
    }[kind];
    return this.lookPic({ ...look, [kind]: key }, { size: 128, ...options }, h('span', { class: 'emoji' }, icon));
  }

  // Someone's face as their avatar has it, drawn by the renderer; their
  // animal or a person as an emoji where it cannot draw one.
  faceOf(look) {
    let url = null;
    try {
      url = this.game?.renderer?.face(look);
    } catch {}
    return url ? h('img', { class: 'face', src: url, alt: '' }) : h('span', { class: 'face' }, lookIcon(look));
  }

  // Names beside the faces in the top bar while they all fit; just the
  // faces when they do not.
  fitFriends() {
    const el = $('friends');
    el.classList.remove('crowded');
    el.classList.toggle('crowded', el.scrollWidth > el.clientWidth + 1);
  }

  chatLine(msg) {
    const g = this.game;
    const who = g?.players.get(msg.pid)?.name ?? 'Someone';
    const el = h('div', { class: 'line', lang: langOf(msg.text) || undefined }, h('b', {}, `${who}: `), msg.text);
    $('chatlog').append(el);
    this.renderChatHistory();
    while ($('chatlog').children.length > 5) $('chatlog').firstElementChild.remove();
    this.chatRoom.observe(el);
    setTimeout(() => {
      this.chatRoom.unobserve(el);
      el.remove();
    }, 8200);
  }

  aimHint(aim) {
    const el = $('aim-hint');
    const g = this.game;
    // (With ☃️ Snow in hand there is more to say of it: ui-snow.js.)
    const snow = g.snowPlay ? snowHint(g, aim) : '';
    if (snow || (g.tool === 'snow' && aim?.kind === 'far')) {
      el.textContent = snow;
      el.hidden = !snow;
      return;
    }
    if (aim?.kind === 'critter') {
      const c = g.critters.get(aim.id);
      const info = CRITTER_INFO[c?.type];
      el.textContent = c ? `${info.icon} ${c.name || info.name}${g.tool === 'friends' ? ' — tap to say bye' : info.vehicle ? ' — tap to honk' : ' — tap to pet'}` : '';
      el.hidden = !c;
    } else if (aim?.kind === 'pet') {
      const pet = g.pets.get(aim.pid);
      const kind = petKind(pet?.kind);
      const owner = aim.pid === g.pid ? '' : g.players.get(aim.pid)?.name;
      el.textContent = pet && kind ? `${kind.icon} ${pet.name}${owner ? ` (${owner}'s ${kind.name.toLowerCase()})` : ''} — tap to pet` : '';
      el.hidden = !pet || !kind;
    } else if (aim?.kind === 'monster') {
      const boss = isBoss(g.monsters.get(aim.id)?.kind) ? g.bossInfo() : null;
      const press = g.touch ? `press ${$('btn-attack').textContent}` : 'press X';
      el.textContent = !boss ? `👾 Monster — walk up and ${press} to bop it!` : g.adventure?.shield ? `🫧 ${boss.name} is in a bubble` : `${boss.icon} ${boss.name} — walk up and ${press} to bop!`;
      el.hidden = false;
    } else if (aim?.kind === 'friend') {
      el.textContent = `🤝 ${g.players.get(aim.pid)?.name ?? 'A friend'} is dizzy — tap to help them up!`;
      el.hidden = false;
    } else if (aim?.kind === 'santa') {
      el.textContent = g.santa.waiting ? '🎅 Santa Claus — he has a present for you!' : '🎅 Santa Claus — tap to talk to him';
      el.hidden = false;
    } else if (aim?.kind === 'far') {
      el.textContent = 'Too far away — walk closer!';
      el.hidden = false;
    } else if (aim?.kind === 'block' && (B.CROP_OF[aim.hit.id] || B.SOIL[aim.hit.id])) {
      // How a crop is getting on, and whether its farmland is watered.
      const { x, y, z, id } = aim.hit;
      const crop = B.cropOf(id);
      const wet = B.SOIL[crop ? g.world.get(x, y - 1, z) : id] === 2;
      if (crop) el.textContent = `${crop.icon} ${crop.plural} — ${['just planted', 'sprouting', 'growing', 'ripe! Tap to pick'][B.STAGE_OF[id]]}${wet ? ' 💧' : ''}`;
      else el.textContent = wet ? '💧 Watered farmland — plant vegetables in it' : '🌱 Farmland — plant vegetables in it, and water it';
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  // Ride, beside the big animal next to you, and Get off, beside you while
  // you ride (or near the top, seeing through your own eyes): kept on the
  // screen, clear of the top bar, the toasts and the hotbar.
  rideButton(g, r) {
    // Only 🎣 Strike! and 🌬️ Blow! flash, as arcadeButton says of them: nothing
    // else the button goes on to be.
    if (!g.partyTarget && !g.fishTarget) $('ride').classList.remove('biting');
    if (g.santaTarget) {
      this.arcadeButton(g, r);
      return;
    }
    if (!g.riding && !g.aboard && !g.seat && (g.hooping || g.hoopTarget)) {
      this.hoopButton(g, r);
      return;
    }
    if (!g.riding && !g.aboard && !g.rideTarget && g.partyTarget) {
      this.arcadeButton(g, r);
      return;
    }
    if (!g.riding && !g.aboard && (g.seat || (!g.rideTarget && g.seatTarget))) {
      this.seatButton(g, r);
      return;
    }
    if (!g.riding && !g.aboard && !g.seat && (g.escapeTarget || (g.chestTarget && !g.rideTarget))) {
      this.arcadeButton(g, r);
      return;
    }
    if (!g.riding && !g.aboard && !g.rideTarget && !g.seat && !g.seatTarget && (g.arcadeTarget || g.gashaTarget || g.pianoTarget || g.tvTarget || g.stationTarget || g.classTarget || g.drawTarget || g.frameTarget || g.stoveTarget || g.goTarget || g.screenTarget || g.computerTarget || g.tankTarget || g.kitTarget || g.stockTarget || g.dishTarget || g.fireTarget || g.fireworkTarget || g.gateTarget || g.fishTarget)) {
      this.arcadeButton(g, r);
      return;
    }
    const el = $('ride');
    const on = g.riding ?? g.aboard;
    const c = g.critters.get(on?.id ?? g.rideTarget);
    const at = on ? g.players.get(g.pid)?.avatar?.root.position : c?.model.group.position;
    // (Nor up in the air on a racing dragon, where it would be in the way of
    // where you are going: come down first.)
    if (!c || !at || this.modalOpen || (g.riding?.r.soar && g.riding.body.flying)) {
      el.hidden = true;
      return;
    }
    const info = CRITTER_INFO[c.type];
    const touch = this.input.touchMode;
    // With someone at the wheel, the others hop on to ride along, as
    // everyone does on a fun park's rides.
    const verb = info.vehicle ? (c.rider || info.fixed ? 'Hop on' : 'Drive') : 'Ride';
    const label = on ? (info.vehicle ? '👋 Get out' : '👋 Get off') : `${info.icon} ${verb}`;
    const key = `${label}|${touch}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(label, touch ? '' : h('kbd', {}, 'Q'));
      el.setAttribute('aria-label', on ? label.slice(3) : `${verb} ${c.name || info.name}`);
    }
    // (By a fun park's ride, down where you get on, not up by its middle.)
    const scr = r.project(at.x, at.y + (on ? 1 : info.fixed ? 1.6 : c.model.center), at.z);
    if (!scr.visible && !on) {
      el.hidden = true;
      return;
    }
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 150;
    const x = scr.visible ? scr.x + 60 + width / 2 : w / 2;
    const y = scr.visible ? scr.y + 24 : 220;
    el.style.transform = `translate(${Math.min(w - 90 - width / 2, Math.max(16 + width / 2, x))}px, ${Math.min(hgt - 150, Math.max(200, y))}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // ⭕ Spin, beside a hula hoop put down next to you, and 👋 Drop while it
  // goes round your waist: the Ride button, for hoops. 🪢 Jump and 👋 Drop for
  // a jump rope.
  hoopButton(g, r) {
    const el = $('ride');
    const c = g.critters.get(g.hooping?.id ?? g.hoopTarget);
    const at = g.hooping ? g.players.get(g.pid)?.avatar?.root.position : c?.model.group.position;
    if (!c || !at || this.modalOpen) {
      el.hidden = true;
      return;
    }
    const touch = this.input.touchMode;
    const rope = c.type === 'rope';
    const label = g.hooping ? '👋 Drop' : rope ? '🪢 Jump' : '⭕ Spin';
    const key = `${label}|${touch}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(label, touch ? '' : h('kbd', {}, 'Q'));
      el.setAttribute('aria-label', g.hooping ? `Drop the ${rope ? 'jump rope' : 'hula hoop'}` : rope ? `Jump with ${c.name || 'the jump rope'}` : `Spin ${c.name || 'the hula hoop'}`);
    }
    // (Held as you hop over a rope, staying where it is to be tapped.)
    const scr = r.project(at.x, at.y + (g.hooping ? 1 - (rope ? g.airOver(at) : 0) : 0.3), at.z);
    if (!scr.visible && !g.hooping) {
      el.hidden = true;
      return;
    }
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 150;
    const x = scr.visible ? scr.x + 60 + width / 2 : w / 2;
    const y = scr.visible ? scr.y + 24 : 220;
    el.style.transform = `translate(${Math.min(w - 90 - width / 2, Math.max(16 + width / 2, x))}px, ${Math.min(hgt - 150, Math.max(200, y))}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // While a hula hoop goes round your waist: how many times round, over the
  // hotbar. With a jump rope in your hands: how many jumps, your best, and,
  // lit up as it comes down to your feet, that it is time to hop.
  renderHoop(g) {
    const el = $('hoop');
    const held = g?.hooping;
    const r = held?.rope;
    const best = r ? g.profile.data.stats.ropebest : 0;
    const due = Boolean(r && g.me.body.onGround && ropeDue(r));
    const key = r ? `${r.jumps}|${r.passes > 0}|${best}|${due}` : String(held ? held.spins : -1);
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.hidden = !held;
    el.classList.toggle('due', due);
    if (r) {
      const count = r.jumps || r.passes ? `🪢 ${r.jumps} ${r.jumps === 1 ? 'jump' : 'jumps'}` : '🪢 Get ready…';
      el.replaceChildren(count, ...(best ? [h('span', { class: 'muted' }, `Best ${best}`)] : []), h('span', { class: 'rope-now' }, g.touch ? 'Jump! ⤴️' : 'Jump!'));
    } else if (held) el.textContent = `⭕ ${held.spins} ${held.spins === 1 ? 'spin' : 'spins'}`;
  }

  // While a fish is on your line: how tight the line is (the needle over
  // green, yellow and red) and how far it has to come in (the fish swimming
  // in to the island), over the hotbar.
  renderFishFight(g) {
    const el = $('fishfight');
    const f = g?.fishing?.phase === 'fight' ? g.fishing.fight : null;
    el.hidden = !f;
    if (!f) return;
    el.querySelector('.fish-needle').style.left = `${(Math.min(1, f.tension) * 100).toFixed(1)}%`;
    el.querySelector('.fish-fish').style.left = `${((1 - f.progress) * 100).toFixed(1)}%`;
    el.classList.toggle('red', f.tension > FIGHT.red);
    el.classList.toggle('running', f.pull > f.power * 0.5 && f.power > 0.2);
  }

  // Sit (or Lie down), beside the chair, sofa or bed next to you, and Get up
  // while you sit there: the Ride button, for seats.
  seatButton(g, r) {
    const el = $('ride');
    const cell = g.seat ?? g.seatTarget;
    const seat = seatOf(g.world.get(cell.x, cell.y, cell.z));
    if (!seat || this.modalOpen) {
      el.hidden = true;
      return;
    }
    const touch = this.input.touchMode;
    const label = g.seat ? (g.atStudyDesk ? '📚 Study' : '👋 Get up') : seat.pose === 'lie' ? '🛏️ Lie down' : seat.pose === 'soak' ? '♨️ Soak' : '🪑 Sit';
    const key = `${label}|${touch}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(label, touch ? '' : h('kbd', {}, 'Q'));
      el.setAttribute('aria-label', label.slice(label.indexOf(' ') + 1));
    }
    const scr = r.project(cell.x + 0.5, cell.y + 1, cell.z + 0.5);
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 150;
    const x = scr.visible ? scr.x + 60 + width / 2 : w / 2;
    const y = scr.visible ? scr.y + 24 : 220;
    el.style.transform = `translate(${Math.min(w - 90 - width / 2, Math.max(16 + width / 2, x))}px, ${Math.min(hgt - 150, Math.max(200, y))}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // Play, beside an arcade machine or a piano next to you, Turn beside a
  // gashapon machine, Watch beside a TV, or Go live beside a broadcast
  // station, Class beside a chalkboard, Draw beside a drawing board, Cook
  // beside a stove, or Feed beside a fish tank or a goldfish bowl: the same
  // button again.
  arcadeButton(g, r) {
    const el = $('ride');
    const t = g.santaTarget ?? g.escapeTarget ?? g.chestTarget ?? g.partyTarget ?? g.arcadeTarget ?? g.gashaTarget ?? g.pianoTarget ?? g.tvTarget ?? g.stationTarget ?? g.classTarget ?? g.drawTarget ?? g.frameTarget ?? g.stoveTarget ?? g.goTarget ?? g.screenTarget ?? g.computerTarget ?? g.tankTarget ?? g.kitTarget ?? g.stockTarget ?? g.dishTarget ?? g.fireTarget ?? g.fireworkTarget ?? g.gateTarget ?? g.fishTarget;
    if (!t || this.modalOpen) {
      el.hidden = true;
      return;
    }
    const touch = this.input.touchMode;
    const puzzle =
      t === g.santaTarget
        ? g.santa.button(t)
        : t === g.partyTarget
        ? g.partyButton(t)
        : t === g.escapeTarget
        ? { button: ['👆 Press', `Press the ${B.ESCAPE_COLORS[t.color]?.[1].toLowerCase()} button`], crate: ['📦 Open', 'Open the crate'], dial: ['🔢 Turn', 'Turn the dial to the next number'] }[t.kind]
        : t === g.chestTarget
          ? g.hasKeyFor(t)
            ? t.gold
              ? ['👑 Open', 'Open the golden chest with a golden key']
              : ['🗝️ Open', 'Open the treasure chest with a key']
            : ['🔒 Locked', t.gold ? 'The golden chest is locked: it takes a golden key' : 'The treasure chest is locked: it takes a key']
          : t === g.fishTarget
            ? !g.fishing
              ? ['🎣 Fish', 'Cast a fishing line onto the water']
              : g.fishing.phase === 'fight'
                ? ['🎣 Hold to reel', 'Hold to reel the fish in; let go when the line goes red']
                : g.fishing.phase === 'landed'
                  ? ['🎉 Caught!', 'Caught!']
                  : g.fishing.striking
                    ? ['🎣 Strike!', 'A fish is biting: strike now!']
                    : ['🎣 Wait…', 'Wait for the bobber to go right under']
        : t === g.fireTarget
          ? g.mallow
            ? { golden: ['🍢 Eat', 'Golden! Eat it now'], dark: ['🍢 Eat', 'A little dark — eat it now, before it burns'] }[mallowState(g.mallow.brown)] ?? ['🍢 Toast', 'Hold it over the flames until it turns golden']
            : ['🍢 Toast', 'Toast a marshmallow over the campfire']
          : t === g.gateTarget
            ? g.bridgeAt(t.x, t.y, t.z)
              ? isSeaArch(g.world.get(t.x, t.y, t.z))
                ? ['🌊 Sea Bridge', `This bridge goes to ${g.bridgeAt(t.x, t.y, t.z).name}: walk along it, over the sea, onto it`]
                : ['🌉 Cross', `Cross the bridge to ${g.bridgeAt(t.x, t.y, t.z).name}`]
              : ['🌉 Where to?', g.mayBuild ? 'Choose where this bridge goes' : 'This bridge does not go anywhere yet']
            : null;
    const label = puzzle ? puzzle[0] : t.game ? '🕹️ Play' : t === g.pianoTarget ? '🎹 Play' : t === g.tvTarget ? '📺 Watch' : t === g.stationTarget ? '📹 Go live' : t === g.classTarget ? '✏️ Class' : t === g.drawTarget ? '🎨 Draw' : t === g.frameTarget ? '🖼️ Hang' : t === g.stoveTarget ? '🍳 Cook' : t === g.goTarget ? '⚫ Play Go' : t === g.screenTarget ? '💻 Look' : t === g.computerTarget ? '⌨️ Type' : t === g.tankTarget ? '🐟 Feed' : t === g.kitTarget ? '🤖 Build' : t === g.stockTarget ? '📈 Trade' : t === g.dishTarget ? '🍽️ Dish' : t === g.fireworkTarget ? '🎆 Light' : t.monster ? '👾 Turn' : '🎁 Turn';
    const key = `${label}|${touch}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(label, touch ? '' : h('kbd', {}, 'Q'));
      el.setAttribute('aria-label', puzzle ? puzzle[1] : t.game ? `Play ${ARCADE_GAMES[t.game].name} at this machine` : t === g.pianoTarget ? `Play the ${t.grand ? 'grand piano' : 'piano'}` : t === g.tvTarget ? `Watch the ${t.name}` : t === g.stationTarget ? 'Go live at the broadcast station' : t === g.classTarget ? 'Have a class at the chalkboard' : t === g.drawTarget ? 'Draw on the drawing board' : t === g.frameTarget ? 'Hang one of your drawings in the picture frame' : t === g.stoveTarget ? 'Have a cooking class at the stove' : t === g.goTarget ? 'Play Go at this board' : t === g.screenTarget ? 'Look at the computer\'s screen' : t === g.computerTarget ? 'Type at the computer: typing practice and Word Rain' : t === g.tankTarget ? `Feed the fish in the ${t.kind === 'fish-bowl' ? 'goldfish bowl' : 'fish tank'}` : t === g.kitTarget ? 'Build and program a robot at the robot kit' : t === g.stockTarget ? 'Buy and sell shares at the stock terminal' : t === g.dishTarget ? 'Put food on the dish, or take some back' : t === g.fireworkTarget ? 'Light the firework, and look up' : t.monster ? 'Turn the Monster Gashapon for a monster figure' : 'Turn the gashapon machine for a capsule toy');
    }
    el.classList.toggle('biting', label === '🎣 Strike!' || label === '🌬️ Blow!');
    const scr = r.project(t.x + 0.5, t.y + 1.2, t.z + 0.5);
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 150;
    const x = scr.visible ? scr.x + 60 + width / 2 : w / 2;
    const y = scr.visible ? scr.y + 24 : 220;
    const left = Math.min(w - 90 - width / 2, Math.max(16 + width / 2, x));
    const top = Math.min(hgt - 150, Math.max(200, y));
    el.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
    el.hidden = false;
    // At the water's edge, the 🐟 Fish Dictionary opens from a 📖 beside the
    // 🎣 Fish button, on its left (its right, with no room there) — while
    // your line is out too.
    const book = $('fishbook');
    if (t === g.fishTarget && !g.watching) {
      const half = (book.offsetWidth || 54) / 2;
      const before = left - width / 2 - 8 - half;
      book.style.transform = `translate(${before - half >= 16 ? before : left + width / 2 + 8 + half}px, ${top}px) translate(-50%, -100%)`;
      book.hidden = false;
    } else book.hidden = true;
  }

  // The game at the arcade machine you pressed Play at, in a window: how it
  // is going, everyone who is at it, and the playing itself. Kept up to
  // date as the island tells of it (renderArcade).
  arcadeDialog() {
    const g = this.game;
    const t = g?.arcadeAt;
    if (!t) return;
    const def = ARCADE_GAMES[t.game];
    const blob = t.game === 'blob';
    this.arcadeEls = null;
    let sticks = null;
    this.openModal(
      (root) => {
        if (t.game === 'sticks') {
          const status = h('div', { class: 'arcade-status', 'aria-live': 'polite' });
          const players = h('div', { class: 'arcade-players' });
          sticks = new SticksView(this, g, { status: (text) => text !== status.textContent && (status.textContent = text) });
          this.arcadeEls = { sticks, status, players };
          sticks.stage.prepend(h('div', { class: 'sticks-top' }, h('h2', {}, `${def.icon} ${def.name}`), status, players));
          sticks.foot.prepend(h('p', { class: 'sticks-how' }, def.how));
          root.append(sticks.stage);
          return;
        }
        const grid = h('div', { class: `arcade-grid ${blob ? 'holes' : 'cards'}`, role: 'group', 'aria-label': def.name });
        const cells = [];
        const n = blob ? 9 : 16;
        for (let i = 0; i < n; i++) {
          const el = h('button', { class: blob ? 'hole' : 'card', type: 'button', 'aria-label': blob ? `Hole ${i + 1}` : `Card ${i + 1}` }, blob ? '' : '?');
          el.onclick = () => {
            this.sound.unlock();
            if (blob) g.arcadeBop(i);
            else g.arcadeFlip(i);
          };
          cells.push(el);
          grid.append(el);
        }
        const play = h('button', { class: 'big green arcade-play', type: 'button', onclick: () => g.arcadePlay() }, '▶ Play');
        this.arcadeEls = { title: def, grid, cells, status: h('div', { class: 'arcade-status' }), players: h('div', { class: 'arcade-players' }), play, blob };
        root.append(h('h2', {}, `${def.icon} ${def.name}`), this.arcadeEls.status, grid, this.arcadeEls.players, play, h('p', { class: 'muted arcade-how' }, def.how));
      },
      { onClose: () => {
        this.arcadeEls = null;
        sticks?.close();
        g.closeArcade();
      }, stage: t.game === 'sticks' },
    );
    this.renderArcade();
  }

  // Who is at the machine, and how each of them is doing.
  arcadePlayers(s, name, icon, turn = null) {
    const { players } = this.arcadeEls;
    const key = JSON.stringify(s?.ps ?? []);
    if (players.dataset.k === key) return;
    players.dataset.k = key;
    players.replaceChildren(...(s?.ps ?? []).map(([pid, n]) => h('span', { class: `chip arc-player${pid === turn ? ' turn' : ''}` }, `${name(pid)} ${icon} ${n}`)));
  }

  // The game's window, as it changes: what is in each hole or on each card,
  // the score or the pairs, whose go it is, who is at the machine, and
  // whether Play is there to be pressed. Only what changed is touched, so a
  // tap never lands on a button that was swapped under it.
  renderArcade() {
    const g = this.game;
    const els = this.arcadeEls;
    if (!g?.arcadeAt || !els || !this.modalOpen) return;
    const s = g.arcade.get(g.arcadeAt.key) ?? null;
    const name = (pid) => (pid === g.pid ? 'You' : g.players.get(pid)?.name ?? 'A friend');
    // What is going on: a count, a round, the scores after, or nothing yet.
    const phase = s ? s.p : -1;
    if (els.sticks) {
      // (By yourself, how many you have caught is said already.)
      this.arcadePlayers(s?.ps.length > 1 ? s : null, name, '🙌');
      els.sticks.render(s);
      return;
    }
    let status = '';
    if (els.blob) {
      if (phase === 0) status = `Get ready… ${Math.max(0, s.t)}!`;
      else if (phase === 1) status = `Score ${s.s} · ${Math.max(0, s.t)}s left`;
      else if (phase === 2) status = `All done — a score of ${s.s} together!`;
      else status = 'Press Play to start a round!';
    } else {
      const found = s ? s.ps.reduce((n, [, p]) => n + p, 0) : 0;
      if (phase === 1) status = s.w ? 'No, not a pair…' : `${s.t === g.pid ? 'Your turn' : `${name(s.t)}'s turn`} · ${found} of ${CARD_FACES.length} pairs found`;
      else if (phase === 2) status = `All ${CARD_FACES.length} pairs found!`;
      else status = 'Press Play to lay out the cards!';
    }
    if (els.status.dataset.k !== status) {
      els.status.dataset.k = status;
      els.status.textContent = status;
    }
    // The holes, or the cards.
    for (let i = 0; i < els.cells.length; i++) {
      const el = els.cells[i];
      let k = 'off';
      let face = '';
      if (els.blob) {
        const kind = s && phase === 1 ? s.h[i] : 0;
        k = kind === 2 ? 'gold' : kind === 1 ? 'up' : 'off';
        face = kind === 2 ? '⭐' : kind === 1 ? '👾' : '';
      } else if (s && phase >= 1) {
        const v = s.d[i];
        if (v >= 9) (k = 'won'), (face = CARD_FACES[v - 9]);
        else if (v >= 1) (k = 'up'), (face = CARD_FACES[v - 1]);
      }
      if (el.dataset.k !== `${k}|${face}`) {
        el.dataset.k = `${k}|${face}`;
        el.className = `${els.blob ? 'hole' : 'card'} ${k}`;
        el.replaceChildren(face || (els.blob ? '' : '?'));
      }
      const can = els.blob ? phase === 1 : phase === 1 && !s?.w && s?.t === g.pid;
      el.disabled = !can;
    }
    this.arcadePlayers(s, name, els.blob ? '👆' : '🃏', !els.blob && phase === 1 ? s.t : null);
    // Play, once the last round (or board) is over with its scores.
    const show = !s || phase === 2;
    els.play.hidden = !show;
    if (show && els.play.dataset.k !== String(phase)) {
      els.play.dataset.k = String(phase);
      els.play.replaceChildren(phase === 2 ? '▶ Play again' : '▶ Play');
    }
  }

  // ------------------------------------------------ Go boards

  // The Go board you sat down at, in a window: how the game is going, the
  // board to tap a stone onto, who plays which colour, Pass (at Go) and Give
  // up, a fresh board of either game, Go or Gomoku, of any of its sizes, 🤖
  // Play with the AI friend, and 📖 How to play, the game's rules a step at a
  // time. Kept up to date as the island tells of the game (renderGo); a tip
  // over the board says what just happened.
  goDialog() {
    const g = this.game;
    if (!g?.goAt) return;
    this.goEls = null;
    this.goTip = '';
    this.openModal(
      (root) => {
        const board = h('div', { class: 'go-board', role: 'grid', 'aria-label': 'The Go board' });
        const status = h('div', { class: 'go-status', role: 'status' });
        const tip = h('div', { class: 'go-tip', hidden: true });
        const players = h('div', { class: 'go-players' });
        const pass = h('button', { class: 'chip', type: 'button', onclick: () => g.goSend('pass') }, '✋ Pass');
        const resign = h('button', { class: 'chip', type: 'button', onclick: () => g.goSend('resign') }, '🏳️ Give up');
        const call = h('button', { class: 'big green go-call', type: 'button', onclick: () => g.goSend('call') }, '🤖 Play with the AI friend');
        const kinds = Object.values(BOARD_GAMES).map((game) => h('button', { class: 'chip go-kind', type: 'button', 'data-kind': game.key, onclick: () => {
          g.goKind = game.key;
          g.goSend('new', { kind: game.key });
        } }, `${game.icon} ${game.name}`));
        const sizes = h('div', { class: 'go-row go-new' });
        const lessons = h('div', { class: 'go-lessons', hidden: true });
        const how = h('button', { class: 'chip', type: 'button', 'aria-expanded': 'false', onclick: () => this.goLesson(lessons.hidden ? 0 : -1) }, '📖 How to play');
        const title = h('h2', {}, '⚫ Go ⚪');
        this.goEls = { title, board, status, tip, players, pass, resign, call, kinds, sizes, lessons, how, n: 0, kind: '', cells: [] };
        root.append(
          title,
          status,
          tip,
          board,
          players,
          h('div', { class: 'go-row' }, pass, resign, how),
          call,
          h('div', { class: 'go-row go-new' }, h('span', { class: 'muted' }, 'Play:'), ...kinds),
          sizes,
          lessons,
        );
      },
      { onClose: () => {
        this.goEls = null;
        g.closeGo();
      } },
    );
    this.renderGo();
  }

  // The AI friend on this island, or null.
  goFriend() {
    for (const p of this.game?.players.values() ?? []) if (p.ai) return p;
    return null;
  }

  renderGo() {
    const g = this.game;
    const els = this.goEls;
    if (!g?.goAt || !els || !this.modalOpen) return;
    const s = g.goGame;
    const name = (pid) => (pid === g.pid ? 'You' : (g.players.get(pid)?.name ?? 'A friend'));
    const mine = s ? (s.p[0] === g.pid ? BLACK : s.p[1] === g.pid ? WHITE : null) : null;
    const friend = this.goFriend();
    // How it is going.
    let status = 'Sitting down…';
    const kind = s?.kind ?? g.goKind;
    const gomoku = kind === 'gomoku';
    if (els.kind !== kind) {
      // The other game: its name, its sizes and its lessons.
      els.kind = kind;
      const game = gameOf(kind);
      els.title.textContent = `⚫ ${game.name} ⚪`;
      els.board.setAttribute('aria-label', `The ${game.name} board`);
      els.sizes.replaceChildren(h('span', { class: 'muted' }, 'New board:'), ...game.sizes.map((n) => h('button', { class: 'chip go-size', type: 'button', 'data-n': n, onclick: () => g.goSend('new', { n }) }, `${n}×${n}`)));
      if (!els.lessons.hidden) this.goLesson(0);
    }
    if (s?.over && gomoku) {
      const o = s.over;
      const won = o.win === 'draw' ? 'It is a draw!' : o.win === mine ? 'You win! 🎉' : mine ? `${name(s.p[o.win === BLACK ? 0 : 1])} wins!` : `${o.win === BLACK ? '⚫ Black' : '⚪ White'} wins!`;
      status = o.why === 'five' ? `Five in a row — ${won}` : o.why === 'full' ? 'The board is full — a draw!' : `${won} (the other side gave up)`;
    } else if (s?.over) {
      const o = s.over;
      const won = o.win === 'draw' ? 'It is a draw!' : o.win === mine ? 'You win! 🎉' : mine ? `${name(s.p[o.win === BLACK ? 0 : 1])} wins!` : `${o.win === BLACK ? '⚫ Black' : '⚪ White'} wins!`;
      status = o.why === 'resign' ? `${won} (the other side gave up)` : `⚫ ${o.b} · ⚪ ${o.w} — ${won}`;
    } else if (s && !s.p[1]) status = s.call ? `Waiting for ${friend?.name ?? 'the AI friend'} to come and play…` : 'Waiting for someone to play white…';
    else if (s && !s.p[0]) status = 'Waiting for someone to play black…';
    else if (s) status = s.t === mine ? `Your turn — you are ${mine === BLACK ? '⚫ black' : '⚪ white'}` : `${name(s.p[s.t === BLACK ? 0 : 1])}'s turn${mine ? '' : ` (${s.t === BLACK ? '⚫' : '⚪'})`}`;
    if (els.status.textContent !== status) els.status.textContent = status;
    els.tip.hidden = !this.goTip;
    if (els.tip.textContent !== this.goTip) els.tip.textContent = this.goTip;
    // The board, made again for a new size.
    const n = s?.n ?? gameOf(kind).size;
    if (els.n !== n) {
      els.n = n;
      els.board.style.setProperty('--n', n);
      els.cells = [];
      const cells = [];
      for (let i = 0; i < n * n; i++) {
        const r = Math.floor(i / n);
        const c = i % n;
        const el = h('button', { class: `go-pt${r === 0 ? ' top' : ''}${r === n - 1 ? ' bottom' : ''}${c === 0 ? ' left' : ''}${c === n - 1 ? ' right' : ''}`, type: 'button', 'aria-label': placeName(n, i), onclick: () => {
          this.sound.unlock();
          g.goSend('move', { i });
        } });
        els.cells.push(el);
        cells.push(el);
      }
      els.board.replaceChildren(...cells);
    }
    const myTurn = Boolean(s && !s.over && mine && s.t === mine && s.p[0] && s.p[1]);
    els.board.classList.toggle('my-turn', myTurn);
    for (let i = 0; i < els.cells.length; i++) {
      const el = els.cells[i];
      const v = s?.b[i] ?? '.';
      const won = s?.over?.line?.includes(i) ?? false;
      const k = `${v}${s?.last === i ? '!' : ''}${won ? '*' : ''}`;
      if (el.dataset.k !== k) {
        el.dataset.k = k;
        el.replaceChildren(...(v === '.' ? [] : [h('span', { class: `go-stone ${v === BLACK ? 'black' : 'white'}${s.last === i ? ' last' : ''}${won ? ' win' : ''}` })]));
        el.setAttribute('aria-label', `${placeName(n, i)}${v === BLACK ? ', black' : v === WHITE ? ', white' : ''}`);
      }
      el.disabled = !myTurn || v !== '.';
    }
    // Who plays which colour, and how many stones each has taken.
    const seats = s ? [0, 1].map((k) => {
      const c = k === 0 ? BLACK : WHITE;
      const who = s.p[k] ? name(s.p[k]) : '…';
      return h('span', { class: `chip go-player${!s.over && s.t === c && s.p[0] && s.p[1] ? ' turn' : ''}` }, `${c === BLACK ? '⚫' : '⚪'} ${who}${s.cap[c] ? ` · took ${s.cap[c]}` : ''}`);
    }) : [];
    const pk = JSON.stringify(seats.map((e) => e.textContent + e.className));
    if (els.players.dataset.k !== pk) {
      els.players.dataset.k = pk;
      els.players.replaceChildren(...seats);
    }
    els.pass.disabled = !myTurn;
    els.pass.hidden = gomoku;
    els.resign.disabled = !(s && !s.over && mine && s.p[0] && s.p[1]);
    // Calling the AI friend over, for black waiting for someone to play.
    els.call.hidden = !(s && !s.over && mine === BLACK && !s.p[1] && !s.call);
    const callText = `🤖 Play with ${friend?.name ?? 'the AI friend'}`;
    if (els.call.textContent !== callText) els.call.textContent = callText;
    for (const b of els.sizes.querySelectorAll('.go-size')) {
      b.classList.toggle('on', Number(b.dataset.n) === n);
      b.disabled = !mine;
    }
    for (const b of els.kinds) {
      b.classList.toggle('on', b.dataset.kind === kind);
      b.disabled = !mine;
    }
  }

  // What just happened at a board, as the tip over yours: why a stone could
  // not go where you tapped, stones in danger or taken, a pass, the count.
  goHeard(msg) {
    const g = this.game;
    if (!g?.goAt || msg?.k !== g.goAt.key) return;
    const s = g.goGame;
    const mine = s ? (s.p[0] === g.pid ? BLACK : s.p[1] === g.pid ? WHITE : null) : null;
    const name = (pid) => (pid === g.pid ? 'You' : (g.players.get(pid)?.name ?? 'A friend'));
    const stones = (k) => (k === 1 ? 'stone' : 'stones');
    let tip = null;
    if (msg.f === 'no' && msg.by === g.pid) tip = `🙅 ${NO_MOVE[msg.why] ?? NO_MOVE.taken}`;
    else if (msg.f === 'move' && msg.took) tip = msg.by === g.pid ? `🎉 You captured ${msg.took} ${stones(msg.took)}!` : mine ? `😮 ${name(msg.by)} captured ${msg.took} of your ${stones(msg.took)}!` : `${name(msg.by)} captured ${msg.took} ${stones(msg.took)}.`;
    else if (msg.f === 'atari' && mine) tip = msg.c === mine ? `⚠️ Your ${msg.n === 1 ? 'stone' : `${msg.n} stones`} at ${placeName(s?.n ?? 5, msg.i)} ${msg.n === 1 ? 'has' : 'have'} one breathing space left! Save ${msg.n === 1 ? 'it' : 'them'}, or ${msg.n === 1 ? 'it' : 'they'} will be captured.` : `👀 ${msg.n === 1 ? 'That stone has' : `Those ${msg.n} stones have`} one breathing space left: you can capture ${msg.n === 1 ? 'it' : 'them'}!`;
    // A tip stays until you play.
    else if (msg.f === 'move' && msg.by === g.pid) tip = '';
    else if (msg.f === 'pass') tip = msg.by === g.pid ? '✋ You passed.' : `✋ ${name(msg.by)} passed. Pass too to end the game and count, or keep playing.`;
    else if (msg.f === 'row' && mine) {
      const what = msg.len === 4 ? 'four in a row' : 'three in a row, both ends open';
      tip = msg.c === mine ? `⭐ You have ${what}! ${msg.len === 4 ? 'One more for five!' : 'Make it an open four!'}` : `⚠️ ${name(msg.by ?? s?.p[msg.c === BLACK ? 0 : 1])} has ${what}: block ${msg.len === 4 ? 'it now' : 'an end'}!`;
    } else if (msg.f === 'end' && msg.kind === 'gomoku') tip = msg.why === 'five' ? (msg.win === mine ? '🎉 Five in a row!' : '🖐️ Five in a row: that is the game.') : '';
    else if (msg.f === 'end') tip = msg.why === 'score' ? `🧮 Counted: your stones, and the empty places only your stones surround. ⚫ ${msg.b} · ⚪ ${msg.w}.` : '';
    else if (msg.f === 'new') tip = '';
    if (tip === null) return;
    // (A stone in danger is told of just after the move that did it.)
    this.goTip = tip;
    this.renderGo();
  }

  // 📖 How to play: lesson k of the rules (or closed, for -1), each with a
  // little board to show it.
  goLesson(k) {
    const els = this.goEls;
    if (!els) return;
    els.lessons.hidden = k < 0;
    els.how.setAttribute('aria-expanded', String(k >= 0));
    if (k < 0) return;
    const lessons = lessonsOf(this.game?.goGame?.kind ?? this.game?.goKind);
    const l = lessons[k];
    const n = l.board.length;
    const mini = h('div', { class: 'go-board mini', style: `--n: ${n}`, 'aria-hidden': 'true' });
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const v = l.board[r][c];
        mini.append(h('div', { class: `go-pt${r === 0 ? ' top' : ''}${r === n - 1 ? ' bottom' : ''}${c === 0 ? ' left' : ''}${c === n - 1 ? ' right' : ''}` }, v === 'b' || v === 'w' ? h('span', { class: `go-stone ${v === 'b' ? 'black' : 'white'}` }) : v === 'o' ? h('span', { class: 'go-mark breath' }) : v === 'x' ? h('span', { class: 'go-mark nope' }, '✕') : null));
      }
    }
    const back = h('button', { class: 'chip', type: 'button', disabled: k === 0, onclick: () => this.goLesson(k - 1) }, '◀ Back');
    const next = k < lessons.length - 1 ? h('button', { class: 'chip', type: 'button', onclick: () => this.goLesson(k + 1) }, 'Next ▶') : h('button', { class: 'chip', type: 'button', onclick: () => this.goLesson(-1) }, '✔ Got it!');
    els.lessons.replaceChildren(
      h('h3', {}, `${k + 1}. ${l.title}`),
      h('div', { class: 'go-lesson' }, mini, h('p', {}, l.text)),
      h('div', { class: 'go-row' }, back, h('span', { class: 'muted' }, `${k + 1} of ${lessons.length}`), next),
    );
    els.lessons.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  // ------------------------------------------------ gashapon machines

  // The gashapon machine you pressed Turn at, in a window: the machine with
  // its handle, your coins, the capsule that comes out and the toy in it,
  // and your collection of capsule toys, the ones still to find as closed
  // capsules. The Monster Gashapon's is the same, with its monster figures,
  // its own price and the odds of a rare one at the island's stage.
  gashaDialog() {
    const g = this.game;
    if (!g?.gashaAt) return;
    const monster = Boolean(g.gashaAt.monster);
    const stageNow = g.gashaStage();
    const kit = monster
      ? { list: MONSTER_FIGURES, price: MONSTER_PRICE, title: '👾 Monster Gashapon', button: '👾 Turn the handle', mine: 'My monster figures' }
      : { list: TOYS, price: GASHA_PRICE, title: '🎁 Gashapon', button: '🎁 Turn the handle', mine: 'My capsule toys' };
    let busy = false;
    const timers = [];
    // The capsule out of the machine and not yet open: what is in it, kept
    // out of the collection below until you see it.
    let got = null;
    // The toy just found, to make its card pop in the collection.
    let fresh = '';
    // The machine in 3D (render/gasha-stage.js), once it is up: without
    // WebGL, the flat one stays.
    let stage3d = null;
    let closed = false;
    this.openModal(
      (root) => {
        const coins = h('div', { class: 'gasha-coins' });
        const handle = h('div', { class: 'gasha-handle' });
        const toyEl = h('span', { class: 'gasha-toy' });
        const capsule = h(
          'button',
          { class: 'gasha-capsule', type: 'button', 'aria-label': 'Open the capsule', hidden: true },
          h('span', { class: 'gasha-burst' }),
          toyEl,
          h('span', { class: 'gasha-bottom' }),
          h('span', { class: 'gasha-top' }),
        );
        const said = h('div', { class: 'gasha-said', 'aria-live': 'polite' }, 'Put in coins and turn the handle!');
        const turn = h('button', { class: 'big green gasha-turn', type: 'button' }, `${kit.button} · 🪙 ${kit.price}`);
        const heading = h('h3', {});
        const grid = h('div', { class: 'gasha-toys' });
        const show = () => {
          const p = g.profile.data;
          const toys = { ...p.gear.toys };
          if (got) toys[got.toy.key] = (toys[got.toy.key] ?? 1) - 1;
          coins.textContent = `🪙 ${p.coins} ${p.coins === 1 ? 'coin' : 'coins'}`;
          const gone = monster && !g.gashaHere();
          turn.disabled = busy || gone || p.coins < kit.price;
          heading.textContent = `${kit.mine} (${toysFound(toys, kit.list)} of ${kit.list.length})`;
          grid.replaceChildren(
            ...kit.list.map((t) => {
              const n = toys[t.key] ?? 0;
              return this.toyCard(t, n, { fresh: t.key === fresh });
            }),
          );
          fresh = '';
          if (!busy && gone) said.textContent = 'The Monster Gashapon has gone! It will turn up again somewhere else.';
          else if (!busy && p.coins < kit.price) said.textContent = `You need 🪙 ${kit.price} coins. Sell treasures from your basket in the 🛒 shop!`;
        };
        this.gashaShow = show;
        const later = (ms, fn) => timers.push(setTimeout(fn, ms));
        const stop = () => {
          timers.forEach((t) => clearTimeout(t));
          timers.length = 0;
        };
        // The capsule pops open: its lid flies off, the toy jumps out in a
        // burst of light, and only then does it join the collection.
        const reveal = () => {
          if (!got) return;
          stop();
          const toy = got.toy;
          const rare = toy.rare === 2 ? '🌟 Super rare! ' : toy.rare === 1 ? '✨ Rare! ' : '';
          capsule.classList.remove('ready');
          capsule.classList.add('open', rarityOf(toy).key);
          stage3d?.open(rarityOf(toy).key);
          this.sound.play(toy.rare ? 'fanfare' : 'pop');
          const name = monster ? `${toy.name} figure` : toy.name;
          said.textContent = got.have === 1 ? `${rare}New! You got the ${name}!` : `${rare}Another ${name}! You have ${got.have} now.`;
          g.openCapsule(monster);
          later(600, () => {
            fresh = toy.key;
            busy = false;
            show();
          });
          got = null;
        };
        turn.onclick = () => {
          if (busy) return;
          this.sound.unlock();
          stop();
          got = g.turnGashapon();
          if (!got) {
            show();
            return;
          }
          busy = true;
          capsule.hidden = true;
          capsule.className = 'gasha-capsule';
          capsule.style.setProperty('--shell', got.shell);
          const drawn = got;
          toyEl.textContent = got.toy.icon;
          handle.classList.remove('turning');
          void handle.offsetWidth;
          handle.classList.add('turning');
          said.textContent = 'Click, click, click…';
          show();
          // It drops out of the chute and bounces, then wobbles, waiting to
          // be tapped open (or opening by itself after a while).
          stage3d?.turn();
          later(800, () => {
            capsule.hidden = false;
            capsule.classList.add('dropping');
            stage3d?.drop(drawn.shell, drawn.toy.key);
            this.sound.play('place', { kind: 'brick' });
          });
          later(stage3d ? 2200 : 1500, () => {
            capsule.classList.replace('dropping', 'ready');
            said.textContent = 'A capsule! Tap it open!';
          });
          later(stage3d ? 4800 : 4000, reveal);
        };
        capsule.onclick = () => {
          if (!capsule.hidden) reveal();
        };
        const machine = h(
          'div',
          { class: 'gasha-machine', 'aria-hidden': 'true' },
          h('div', { class: 'gasha-globe' }, ...Array.from({ length: 14 }, (_, i) => h('span', { class: `gasha-ball b${i % 6}` }))),
          h('div', { class: 'gasha-base' }, handle, h('div', { class: 'gasha-chute' })),
        );
        const canvas = h('canvas', { class: 'gasha-3d', 'aria-hidden': 'true' });
        const stage = h('div', { class: 'gasha-stage' }, machine, h('div', { class: 'gasha-tray' }, capsule), canvas);
        import('./render/gasha-stage.js')
          .then(({ GashaStage, toyPortraits }) => {
            if (closed) return;
            stage3d = new GashaStage(canvas, monster ? 'monster' : 'capsule');
            stage.classList.add('three');
            this.toyPictures ??= toyPortraits(ALL_TOYS.map((t) => t.key));
            show();
          })
          .catch(() => canvas.remove());
        // The Monster Gashapon's odds of a rare figure, better on a higher stage.
        const odds = rarityOdds(kit.list, stageNow).map((o) => `${Math.round(o * 100)}%`);
        const about = monster
          ? `Every turn is 🪙 ${kit.price} coins for one of ${kit.list.length} monster figures. ${stageNow > 1 ? `On stage ${stageNow}` : 'Here'} the odds are ★ ${odds[0]} · ★★ ${odds[1]} · ★★★ ${odds[2]} — the higher the stage, the better the chance of a rare one!`
          : `Every turn is 🪙 ${kit.price} coins for a surprise toy: ${kit.list.length} to collect, ★ common, ★★ rare and ★★★ super rare!`;
        root.append(h('h2', {}, kit.title), coins, stage, said, turn, heading, grid, h('p', { class: 'muted gasha-about' }, about), h('button', { class: 'chip', type: 'button', onclick: () => this.collectionDialog() }, '🧸 My collection'));
        show();
      },
      {
        onClose: () => {
          timers.forEach((t) => clearTimeout(t));
          if (got) g.openCapsule(monster);
          got = null;
          closed = true;
          this.gashaShow = null;
          stage3d?.dispose();
          stage3d = null;
          g.closeGashapon();
        },
      },
    );
  }

  // A capsule toy's card (shared/gashapon.js), for the gashapon's window and
  // the backpack: its figure in 3D once the pictures are made (and its
  // emoji till then, or without WebGL), its name, how rare it is and how
  // many you have — or, with none of it yet, a closed capsule, ??? and how
  // rare the one still to find is. fresh: just found, so it pops.
  toyCard(t, n, { fresh = false } = {}) {
    const pic = this.toyPictures?.[n ? t.key : 'mystery'];
    const r = rarityOf(t);
    return h(
      'div',
      { class: `gasha-toy-card ${n ? r.key : 'missing'}${fresh ? ' fresh' : ''}`, title: n ? `${t.name} (${r.name})` : `A ${r.name.toLowerCase()} ${t.monster ? 'monster figure' : 'toy'} still to find` },
      pic ? h('img', { class: 'figure', src: pic, alt: n ? t.name : 'A capsule still to open', draggable: false }) : h('span', { class: 'icon' }, n ? t.icon : '❓'),
      h('span', { class: 'name' }, n ? t.name : '???'),
      h('span', { class: `rarity ${r.key}`, 'aria-label': r.name }, h('span', { class: 'stars' }, r.stars), ` ${r.name}`),
      n > 1 ? h('span', { class: 'count' }, `×${n}`) : null,
    );
  }

  // The 🐟 Fish Dictionary: a page for every kind of fish there is to catch
  // (shared/fishing.js FISH_KINDS), filled in with its picture and its name
  // the first time you catch one — until then a silhouette, with the rare
  // golden fish saying so. Opened from a 📖 beside the 🎣 Fish button at the
  // water's edge and from the 🎒 backpack. How many of each kind you have
  // caught is counted with the rest of what you do (stickers.js caughtKey),
  // so it goes with a login to your other devices.
  fishDialog() {
    const p = this.profile;
    let onCount = null;
    this.openModal(
      (root) => {
        const heading = h('h3', { class: 'collection-head' });
        const grid = h('div', { class: 'fish-grid', role: 'group', 'aria-label': 'Fish Dictionary' });
        // The fish drawn in 3D as on the island (render/gasha-stage.js), once
        // the pictures are made; its emoji till then, or without WebGL. The
        // ones still to catch are the same pictures, darkened to a silhouette.
        // A kind just caught for the first time says it is new.
        const card = (c, n) => {
          const fresh = n > 0 && this.freshFish?.key === c.key && Date.now() - this.freshFish.at < 10_000;
          const pic = this.fishPictures?.[c.key];
          return h(
            'div',
            { class: `fish-page${n ? '' : ' missing'}${fresh ? ' fresh' : ''}`, 'data-fish': c.key, title: n ? c.name : `A ${c.rare ? 'rare ' : ''}fish still to catch` },
            pic ? h('img', { src: pic, alt: n ? c.name : 'A fish still to catch', draggable: false }) : h('span', { class: 'icon' }, n ? c.icon : '🐟'),
            h('span', { class: 'kind' }, n ? h('b', {}, c.name) : h('b', { class: 'muted' }, '???'), c.rare ? h('span', { class: 'rare' }, '✨ Rare') : null, h('span', { class: 'muted' }, n ? `Caught ${n}` : `${c.cm[0]}–${c.cm[1]} cm`)),
            fresh ? h('span', { class: 'rare' }, 'New!') : null,
          );
        };
        // Drawn again when a count changes, but only once a fish is caught:
        // every step you take is counted too.
        let shown = '';
        const draw = (always = true) => {
          const counts = FISH_KINDS.map((c) => p.data.stats[caughtKey(c.key)] ?? 0);
          const key = counts.join();
          if (!always && key === shown) return;
          shown = key;
          heading.textContent = `${counts.filter((n) => n > 0).length} of ${FISH_KINDS.length} kinds caught — ${this.game?.fishing ? 'your line is still out!' : 'cast a line at the water’s edge'}`;
          grid.replaceChildren(...FISH_KINDS.map((c, i) => card(c, counts[i])));
        };
        root.append(
          h('div', { class: 'dialog-head' }, h('h2', {}, '🐟 Fish Dictionary'), h('button', { class: 'chip', type: 'button', onclick: () => this.backpackDialog() }, '🎒 Backpack')),
          heading,
          h('p', { class: 'muted' }, 'Every kind of fish fills in its page the first time you catch one. Cast a line from the shore — the rare golden fish is the hardest to land!'),
          grid,
        );
        draw();
        if (!this.fishPictures) {
          import('./render/gasha-stage.js')
            .then(({ fishPortraits }) => {
              this.fishPictures = fishPortraits(FISH_KINDS.map((c) => c.key));
              if (this.modalOpen && grid.isConnected) draw();
            })
            .catch(() => {});
        }
        onCount = () => draw(false);
        p.addEventListener('count', onCount);
      },
      { onClose: () => p.removeEventListener('count', onCount) },
    );
  }

  // Your collection, apart from the backpack: on the 🧱 Build side, 🎁 the
  // capsule toys from gashapon machines; on the ⚔️ Adventure side (Adventure
  // Isle's world of its own, the only place they come from), 👾 the monster
  // figures from its Monster Gashapon. Every one of the set (those still to
  // find as closed capsules, with how rare they are), and how many you have.
  collectionDialog() {
    const p = this.profile;
    const isle = p === this.isle;
    const set = isle
      ? { key: 'monster', list: MONSTER_FIGURES, text: '👾 Monster figures', note: 'A 👾 Monster Gashapon turns up on 🌟 Adventure Isle now and then: follow its beam of light to it for a monster figure. The higher the stage, the better the chance of a rare one!' }
      : { key: 'capsule', list: TOYS, text: '🎁 Capsule toys', note: 'Turn a 🎁 gashapon machine for a capsule toy: find them in the toy box’s 🛋️ Home tab and at the 🕹️ Video Arcade.' };
    let onChange = null;
    this.openModal(
      (root) => {
        const heading = h('h3', { class: 'collection-head' });
        const grid = h('div', { class: 'gasha-toys collection-toys', 'data-tab': set.key });
        const draw = () => {
          const toys = p.data.gear.toys;
          heading.textContent = `${set.text} (${toysFound(toys, set.list)} of ${set.list.length})`;
          grid.replaceChildren(...set.list.map((t) => this.toyCard(t, toys[t.key] ?? 0)));
        };
        root.append(
          h('div', { class: 'dialog-head' }, h('h2', {}, '🧸 My collection'), h('button', { class: 'chip', type: 'button', onclick: () => this.backpackDialog() }, '🎒 Backpack')),
          heading,
          h('p', { class: 'muted' }, set.note),
          grid,
        );
        draw();
        this.loadToyPictures(() => {
          if (this.modalOpen && grid.isConnected) draw();
        });
        onChange = draw;
        p.addEventListener('basket', onChange);
      },
      { onClose: () => p.removeEventListener('basket', onChange) },
    );
  }

  // The toys' pictures in 3D (render/gasha-stage.js), made once and kept:
  // then `done`. Without WebGL there are none, and the emoji stay.
  loadToyPictures(done) {
    if (this.toyPictures) return done();
    import('./render/gasha-stage.js')
      .then(({ toyPortraits }) => {
        this.toyPictures = toyPortraits(ALL_TOYS.map((t) => t.key));
        done();
      })
      .catch(() => {});
  }

  // ------------------------------------------------ pianos

  // The piano you pressed Play at, in a window: its keyboard, two octaves
  // of keys to tap (or to play on your own keyboard, each key's letter on
  // it), and songs to follow, the next key to play lit up until the song
  // is done.
  pianoDialog() {
    const g = this.game;
    const t = g?.pianoAt;
    if (!t) return;
    const touch = this.input.touchMode;
    // The song being followed, and how far along it you are.
    let song = null;
    let at = 0;
    // Your own song being made (shared/piano.js Recorder): the notes taken
    // down while ⏺ Record is on, and their timing. It is not kept past this
    // sitting, and playing it back does not take itself down.
    const rec = new Recorder();
    let lastNote = 0;
    let playing = false;
    const keyEls = new Map();
    const said = h('div', { class: 'piano-said', 'aria-live': 'polite' }, 'Tap the keys to play!');
    const songs = h('div', { class: 'piano-songs' });
    const light = () => {
      const next = song ? song.notes[at] : null;
      for (const [n, el] of keyEls) el.classList.toggle('next', n === next);
    };
    const pick = (s) => {
      song = song === s ? null : s;
      at = 0;
      for (const b of songs.children) b.classList.toggle('on', b.dataset.song === song?.key);
      said.textContent = song ? `${song.icon} ${song.name}: play the glowing key!` : 'Tap the keys to play!';
      light();
    };
    // A note played, or one your own song plays back (back): that one sounds
    // the same but counts as no note played and follows no song, so a song
    // picked while it plays is never played for you.
    const play = (n, back = false) => {
      this.sound.unlock();
      g.playPiano(n, !back);
      const now = performance.now() / 1000;
      if (rec.on && !playing) rec.note(n, now - lastNote);
      lastNote = now;
      const el = keyEls.get(n);
      if (el) {
        el.classList.remove('down');
        void el.offsetWidth;
        el.classList.add('down');
      }
      if (!song || back) return;
      if (n !== song.notes[at]) return;
      at++;
      if (at < song.notes.length) {
        said.textContent = `${song.icon} ${song.name}: ${at} of ${song.notes.length}`;
      } else {
        said.textContent = `🎉 You played ${song.name}!`;
        g.playedTune();
        song = null;
        for (const b of songs.children) b.classList.remove('on');
      }
      light();
    };
    // Keys held down on a keyboard play once, not over and over.
    const held = new Set();
    const keydown = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = noteOfKey(e.key);
      if (n === null || held.has(n)) return;
      e.preventDefault();
      held.add(n);
      play(n);
    };
    const keyup = (e) => held.delete(noteOfKey(e.key));
    // ⏺ Record takes down what you play and when each note came, and ▶ Play
    // sounds it back with its timing, as if played (so friends nearby hear it
    // too). Only while you sit here: standing up loses it.
    const take = h('button', { class: 'piano-song rec', type: 'button', 'aria-label': 'Record what you play' }, '⏺ Record');
    const hear = h('button', { class: 'piano-song hear', type: 'button', 'aria-label': 'Play back your song', disabled: true }, '▶ Play');
    const mark = () => {
      take.textContent = rec.on ? '⏹ Stop' : '⏺ Record';
      take.classList.toggle('on', rec.on);
      hear.disabled = rec.on || !rec.notes.length;
    };
    let raf = 0;
    let startAt = 0;
    let heard = 0;
    const stopPlay = () => {
      playing = false;
      cancelAnimationFrame(raf);
      raf = 0;
      hear.textContent = '▶ Play';
      mark();
    };
    // Each moment of playing back: the notes that came due in it sound.
    const tick = (now) => {
      const to = now / 1000 - startAt;
      for (const n of rec.due(heard, to)) play(n, true);
      heard = to;
      if (to > rec.length + 0.4) {
        stopPlay();
        said.textContent = `🎵 Your song, ${rec.notes.length} notes!`;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    take.onclick = () => {
      if (playing) stopPlay();
      if (rec.on) rec.stop();
      else rec.start();
      lastNote = performance.now() / 1000;
      said.textContent = rec.on ? '⏺ Recording — play anything!' : rec.notes.length ? `🎵 ${rec.notes.length} notes taken down — tap ▶ Play!` : 'Tap the keys to play!';
      mark();
    };
    hear.onclick = () => {
      if (playing) return stopPlay();
      if (rec.on || !rec.notes.length) return;
      // Not following a song at the same time, so its news does not talk over
      // the playback's.
      if (song) pick(song);
      playing = true;
      heard = -1;
      startAt = performance.now() / 1000;
      hear.textContent = '⏹ Stop';
      said.textContent = '🎵 Playing your song…';
      raf = requestAnimationFrame(tick);
    };
    this.openModal(
      (root) => {
        const whites = PIANO_KEYS.filter((k) => !k.black);
        const board = h('div', { class: 'piano-board', style: `--whites: ${whites.length}` });
        let white = 0;
        for (const k of PIANO_KEYS) {
          const el = h(
            'button',
            { class: `piano-key ${k.black ? 'black' : 'white'}`, type: 'button', 'aria-label': `${k.name} ${Math.floor(k.n / 12) - 1}`, style: k.black ? `--at: ${white}` : '' },
            touch ? '' : h('span', { class: 'piano-letter' }, k.key.toUpperCase()),
          );
          if (!k.black) white++;
          // On pointer down, so a quick run of taps (and two fingers at
          // once) all sound.
          el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            play(k.n);
          });
          keyEls.set(k.n, el);
          board.append(el);
        }
        songs.append(
          ...SONGS.map((s) => {
            const b = h('button', { class: 'piano-song', type: 'button', 'data-song': s.key }, `${s.icon} ${s.name}`);
            b.onclick = () => pick(songOf(s.key));
            return b;
          }),
        );
        root.append(h('h2', {}, t.grand ? '🎹 Grand Piano' : '🎹 Piano'), said, h('div', { class: 'piano-wrap' }, board), h('h3', {}, '⏺ Make your own'), h('div', { class: 'piano-songs' }, take, hear), h('h3', {}, '🎵 Play a song'), songs, h('p', { class: 'muted' }, touch ? 'Friends nearby hear you play!' : 'Play with your keyboard too: Z X C V B N M for the low keys, Q W E R T Y U I for the high ones. Friends nearby hear you play!'));
        window.addEventListener('keydown', keydown);
        window.addEventListener('keyup', keyup);
      },
      {
        seeThrough: true,
        onClose: () => {
          cancelAnimationFrame(raf);
          window.removeEventListener('keydown', keydown);
          window.removeEventListener('keyup', keyup);
          g.closePiano();
        },
      },
    );
  }

  // ------------------------------------------------ drawing boards

  // The drawing board you pressed Draw at, in a window (shared/drawing.js):
  // its picture to draw on with a finger or the mouse, the colours, the
  // brushes, the fill and the eraser, and a button to wipe it clean. A
  // friend's strokes on it show as they come.
  drawDialog() {
    const g = this.game;
    const t = g?.drawAt;
    if (!t) return;
    const key = `${t.x},${t.y},${t.z}`;
    // The colour, the brush and the tool ('brush', 'fill' or 'eraser'), as
    // they were left last time.
    let { color, brush, tool } = this.drawPicks ?? { color: 1, brush: BRUSHES[1], tool: 'brush' };
    const canvas = h('canvas', { class: 'draw-canvas', width: PICTURE_W, height: PICTURE_H, 'aria-label': 'The drawing board’s picture: draw on it' });
    const redraw = () => paint(canvas, g.drawingAt(t));
    const colors = h('div', { class: 'draw-colors', role: 'group', 'aria-label': 'Colours' });
    const tools = h('div', { class: 'draw-tools', role: 'group', 'aria-label': 'Brushes' });
    const mark = () => {
      this.drawPicks = { color, brush, tool };
      for (const b of colors.children) b.classList.toggle('on', tool !== 'eraser' && Number(b.dataset.c) === color);
      for (const b of tools.children) b.classList.toggle('on', b.dataset.tool === tool && (tool !== 'brush' || b.dataset.r === String(brush.r)));
    };
    // White, the board's own colour, goes last.
    colors.append(
      ...[...DRAW_COLORS.keys()].slice(1).concat(0).map((c) =>
        h('button', {
          class: 'draw-color',
          type: 'button',
          'data-c': c,
          'aria-label': DRAW_COLORS[c].name,
          style: `--c: ${DRAW_COLORS[c].hex}`,
          onclick: () => {
            color = c;
            if (tool === 'eraser') tool = 'brush';
            mark();
          },
        }),
      ),
    );
    const toolButton = (name, label, icon, extra, pick) => h('button', { class: 'draw-tool', type: 'button', 'data-tool': name, 'aria-label': label, ...extra, onclick: () => (pick(), mark()) }, icon);
    let wipeTimer = 0;
    const wipe = h('button', { class: 'draw-tool wipe', type: 'button' }, '🗑️ Wipe clean');
    wipe.onclick = () => {
      if (!wipe.classList.contains('sure')) {
        wipe.classList.add('sure');
        wipe.textContent = '🗑️ Sure? Tap again';
        wipeTimer = setTimeout(() => {
          wipe.classList.remove('sure');
          wipe.textContent = '🗑️ Wipe clean';
        }, 3000);
        return;
      }
      clearTimeout(wipeTimer);
      wipe.classList.remove('sure');
      wipe.textContent = '🗑️ Wipe clean';
      this.sound.play('pop');
      g.drawStroke({ k: 'clear' });
      g.sendStroke({ k: 'clear' });
      redraw();
    };
    tools.append(
      ...BRUSHES.map((b) => toolButton('brush', `${b.name} brush`, h('span', { class: 'draw-dot', style: `--d: ${6 + b.r * 5}px` }), { 'data-r': b.r }, () => ((tool = 'brush'), (brush = b)))),
      toolButton('fill', 'Fill', '🪣', {}, () => (tool = 'fill')),
      toolButton('eraser', 'Eraser', '🧽', {}, () => (tool = 'eraser')),
      wipe,
    );
    // The dot of the picture under a pointer.
    const dotAt = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor(((e.clientX - r.left) / r.width) * PICTURE_W);
      const y = Math.floor(((e.clientY - r.top) / r.height) * PICTURE_H);
      return [Math.min(PICTURE_W - 1, Math.max(0, x)), Math.min(PICTURE_H - 1, Math.max(0, y))];
    };
    // The line being drawn: drawn at once as the pointer moves, and sent a
    // few dots at a time, each bit starting where the last one stopped.
    let line = null;
    let sendTimer = 0;
    const send = () => {
      if (!line || line.pts.length < 2 || line.sent === line.pts.length) return;
      g.sendStroke({ k: 'line', c: line.c, r: line.r, pts: line.pts });
      line.pts = line.pts.slice(-2);
      line.sent = 2;
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (line || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      this.sound.unlock();
      const [x, y] = dotAt(e);
      if (tool === 'fill') {
        const s = { k: 'fill', c: color, x, y };
        g.drawStroke(s);
        g.sendStroke(s);
        g.drew();
        this.sound.play('pop');
        redraw();
        return;
      }
      canvas.setPointerCapture?.(e.pointerId);
      line = { id: e.pointerId, c: tool === 'eraser' ? 0 : color, r: tool === 'eraser' ? 2 : brush.r, pts: [x, y], sent: 0 };
      g.drawStroke({ k: 'line', c: line.c, r: line.r, pts: [x, y] });
      redraw();
      sendTimer = setInterval(send, 60);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!line || e.pointerId !== line.id) return;
      e.preventDefault();
      const [x, y] = dotAt(e);
      const n = line.pts.length;
      if (line.pts[n - 2] === x && line.pts[n - 1] === y) return;
      g.drawStroke({ k: 'line', c: line.c, r: line.r, pts: [line.pts[n - 2], line.pts[n - 1], x, y] });
      line.pts.push(x, y);
      if (line.pts.length >= MAX_POINTS * 2) send();
      redraw();
    });
    const end = (e) => {
      if (!line || e.pointerId !== line.id) return;
      send();
      clearInterval(sendTimer);
      line = null;
      g.drew();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    this.drawingChanged = (k) => {
      if (k === undefined || k === key) redraw();
    };
    // Into your own gallery, to look at again (galleryDialog).
    const keep = () => {
      const { picture, why } = this.home.saveDrawing(g.drawingAt(t), g.world?.name);
      if (picture) {
        this.sound.play('photo');
        this.toast('🖼️', 'Your picture is in your gallery!');
      } else {
        this.sound.play('no');
        this.toast('🖼️', { same: 'That picture is in your gallery already.', full: `Your gallery is full (${GALLERY_MAX} pictures). Take one down to make room!`, blank: 'Draw something first!' }[why], 'warn');
      }
    };
    const saves = h(
      'div',
      { class: 'draw-saves' },
      h('button', { class: 'draw-tool save-gallery', type: 'button', onclick: keep }, '🖼️ To my gallery'),
      h('button', { class: 'draw-tool open-gallery', type: 'button', onclick: () => this.galleryDialog({ board: t }) }, '📂 My gallery'),
      h('button', { class: 'draw-tool save-file', type: 'button', onclick: () => this.savePictureFile(g.drawingAt(t), g.world?.name) }, '💾 Save picture'),
    );
    this.openModal(
      (root) => {
        root.append(h('h2', {}, '🎨 Drawing Board'), h('div', { class: 'draw-wrap' }, canvas), colors, h('div', { class: 'draw-bar' }, tools, saves), h('p', { class: 'muted' }, 'Friends at this board draw with you, and everyone sees your picture on the board!'));
        mark();
        redraw();
      },
      {
        onClose: () => {
          if (line) send();
          clearInterval(sendTimer);
          clearTimeout(wipeTimer);
          line = null;
          this.drawingChanged = null;
          g.closeDrawing();
        },
      },
    );
  }

  // A picture saved on this device as a PNG file, ten times as big, its
  // dots kept sharp.
  savePictureFile(px, island) {
    const small = h('canvas', { width: PICTURE_W, height: PICTURE_H });
    paint(small, px);
    const big = h('canvas', { width: PICTURE_W * 10, height: PICTURE_H * 10 });
    const ctx = big.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, big.width, big.height);
    const a = h('a', { href: big.toDataURL('image/png'), download: `${(island || 'island').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-drawing.png` });
    document.body.append(a);
    a.click();
    a.remove();
    this.sound.play('photo');
    this.toast('💾', 'Your picture is saved!');
  }

  // Your gallery: the drawings you saved from drawing boards (profile.js),
  // newest first, each to save as a file or take down — and, opened from a
  // board, to put up on it again. Kept up to date as it changes (on another
  // device too, with a login).
  galleryDialog({ board = null, frame = null } = {}) {
    const p = this.home;
    const g = this.game;
    const grid = h('div', { class: 'gallery-grid' });
    const title = h('h2', {});
    const render = () => {
      const items = p.data.gallery.items;
      title.textContent = `🖼️ My gallery (${items.length} of ${GALLERY_MAX})`;
      if (!items.length) {
        grid.replaceChildren(h('p', { class: 'muted gallery-empty' }, 'No pictures yet! Draw on a drawing board (in the toy box’s 🛋️ Home tab) and tap 🖼️ To my gallery.'));
        return;
      }
      grid.replaceChildren(
        ...items.map((it) => {
          const px = decodePicture(it.px);
          const pic = h('canvas', { class: 'gallery-pic', width: PICTURE_W, height: PICTURE_H, role: 'img', 'aria-label': `A drawing${it.island ? ` from ${it.island}` : ''}` });
          paint(pic, px);
          const when = it.at ? new Date(it.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
          const down = h('button', { class: 'chip gallery-down', type: 'button', 'aria-label': 'Take this picture down' }, '🗑️');
          down.onclick = () => {
            if (!down.classList.contains('sure')) {
              down.classList.add('sure');
              down.textContent = '🗑️ Sure?';
              setTimeout(() => {
                if (!down.isConnected) return;
                down.classList.remove('sure');
                down.textContent = '🗑️';
              }, 3000);
              return;
            }
            this.sound.play('pop');
            p.takeDownDrawing(it.id);
          };
          const putUp = () => {
            const onFrame = frame && isFrame(g.world?.get(frame.x, frame.y, frame.z));
            const where = board && isBoard(g.world?.get(board.x, board.y, board.z)) ? board : onFrame ? frame : null;
            if (!g || !where) {
              this.sound.play('no');
              return;
            }
            g.drawAt = where;
            const stroke = { k: 'paste', px: it.px };
            g.drawStroke(stroke);
            g.sendStroke(stroke);
            this.sound.play('pop');
            if (onFrame) {
              this.closeModal();
              this.toast('🖼️', 'Your drawing is up on the frame — everyone can see it!');
              return;
            }
            this.drawDialog();
          };
          return h(
            'div',
            { class: 'gallery-card', 'data-id': it.id },
            pic,
            h('span', { class: 'muted' }, [it.island, when].filter(Boolean).join(' · ')),
            h(
              'div',
              { class: 'shop-buttons' },
              board ? h('button', { class: 'chip gallery-put', type: 'button', onclick: putUp }, '🎨 Put it up') : hanging ? h('button', { class: 'chip gallery-put', type: 'button', onclick: putUp }, '🖼️ Hang') : null,
              h('button', { class: 'chip gallery-file', type: 'button', 'aria-label': 'Save as a picture file', onclick: () => this.savePictureFile(px, it.island) }, '💾'),
              down,
            ),
          );
        }),
      );
    };
    const changed = () => render();
    const hanging = Boolean(frame);
    this.openModal(
      (root) => {
        const back = board && g ? h('button', { class: 'chip', type: 'button', onclick: () => ((g.drawAt = board), this.drawDialog()) }, '🎨 Back to the board') : null;
        root.append(
          h('div', { class: 'dialog-head' }, title, back),
          hanging ? h('p', { class: 'muted' }, 'Tap 🖼️ Hang to hang one of your drawings on this frame — for everyone to see!') : board ? h('p', { class: 'muted' }, 'Tap 🎨 Put it up to put a picture on this board again — for everyone to see!') : null,
          grid,
        );
        render();
        p.addEventListener('gallery', changed);
      },
      { onClose: () => p.removeEventListener('gallery', changed) },
    );
  }

  // ------------------------------------------------ TVs

  // Something new on every TV, from the keeper's admin page, or nothing any
  // more (shared/broadcast.js): told while playing, and a TV being watched
  // gets the 📡 Live channel, or loses it.
  tvNews(tv, peerOptions) {
    this.broadcast = tv;
    this.tvPeerOptions = peerOptions;
    if (tv && this.game) this.toast('📡', `On TV now: ${tv.title}! Watch it on any TV, on channel ${channelsWith(tv, this.onAir).indexOf(LIVE) + 1}.`);
    this.tvChanged?.();
  }

  // Someone on air from a broadcast station now, on every TV in the game,
  // or nobody any more (shared/station.js, as the keeper tells of it): told
  // while playing, unless it is you, and a TV being watched gets the 📹 On
  // Air channel, or loses it.
  onAirNews(onAir) {
    this.onAir = onAir;
    this.onAirShow = onAir ? onAirShow(onAir) : null;
    if (onAir && this.game && onAir.station !== this.myStation) this.toast('📹', `${onAir.name} is on air! Watch on any TV, on channel ${channelsWith(this.broadcast, onAir).indexOf(ON_AIR) + 1}.`);
    this.tvChanged?.();
    this.stationChanged?.();
  }

  // The TV you pressed Watch at, in a window: its picture, the show on the
  // channel it is on (tv-shows.js), with a moment of static between
  // channels, and the channels to flip through with ◀ ▶, a tap on one, the
  // arrow keys or the number keys; and while something is on air, 📡 Live,
  // the same on every TV (tv-live.js).
  // A computer's screen, big (shared/screens.js): whose it is, their task,
  // what they are doing and their last steps, each with what they thought,
  // newest first, kept up to date while it is open.
  screenDialog() {
    const g = this.game;
    if (!g?.screenAt) return;
    const canvas = h('canvas', { class: 'screen-picture', width: 512, height: 332, role: 'img' });
    const since = h('p', { class: 'muted screen-since' });
    const steps = h('ol', { class: 'screen-steps' });
    const title = h('h2', {});
    const show = () => {
      const sc = g.screens.get(g.screenAt?.key);
      if (!sc) {
        this.closeModal();
        return;
      }
      title.textContent = `💻 ${sc.name}`;
      paintScreen(canvas, sc);
      canvas.setAttribute('aria-label', sc.issue ? `${sc.name}'s screen: task #${sc.issue.n}, ${sc.issue.title}. ${sc.doing}` : `${sc.name}'s screen: ${sc.doing}`);
      since.textContent = sc.issue ? `Working on #${sc.issue.n} for ${sinceText(sc.since)}.` : 'No task right now.';
      steps.replaceChildren(
        ...[...sc.steps].reverse().map((t) =>
          h(
            'li',
            { class: 'screen-step' },
            h('div', { class: 'screen-what' }, h('span', { class: 'screen-dot', style: `background:${TOOL_COLORS[t.tool] ?? '#e9eef6'}` }), `Step ${t.n}: ${t.what}`),
            t.thought ? h('div', { class: 'screen-thought' }, t.thought) : '',
          ),
        ),
      );
    };
    this.screenChanged = show;
    this.openModal(
      (root) => {
        root.append(title, h('div', { class: 'screen-set' }, canvas), since, steps);
        show();
      },
      {
        seeThrough: true,
        onClose: () => {
          this.screenChanged = null;
          g.closeScreen();
        },
      },
    );
  }

  // A computer showing nobody's work (shared/typing.js): ⌨️ Typing
  // practice, a line to copy with the next key lit on a keyboard, and
  // 🌧️ Word Rain, words falling from the sky to pop by typing them.
  computerDialog() {
    const g = this.game;
    if (!g?.computerAt) return;
    let stop = null;
    const body = h('div', { class: 'type-body' });
    const tabs = [
      ['practice', '⌨️ Typing practice'],
      ['rain', '🌧️ Word Rain'],
    ].map(([key, label]) => h('button', { class: 'chip type-tab', type: 'button', 'data-tab': key, 'aria-pressed': 'false', onclick: () => show(key) }, label));
    const show = (key) => {
      stop?.();
      this.typeTab = key;
      for (const t of tabs) {
        t.classList.toggle('on', t.dataset.tab === key);
        t.setAttribute('aria-pressed', String(t.dataset.tab === key));
      }
      body.replaceChildren();
      stop = key === 'rain' ? this.wordRain(body) : this.typingPractice(body);
    };
    this.openModal(
      (root) => {
        root.append(h('h2', {}, '💻 Computer'), h('div', { class: 'type-tabs' }, ...tabs), body);
        show(this.typeTab ?? 'practice');
      },
      {
        onClose: () => {
          stop?.();
          stop = null;
          g.closeComputer();
        },
      },
    );
  }

  // The Soul Forge, opened on one of its weapons (ui-souls.js).
  soulForgeDialog(key = '') {
    soulForge(this, key);
  }

  // A robot kit's window: build, program and run a robot (ui-robokit.js).
  robotKitDialog() {
    robotKitDialog(this);
  }

  // The stock market's window: buy and sell shares (ui-stocks.js).
  // 🍽️ A dish (shared/dish.js): what is on it, a piece tapped to take it
  // back to your basket, and the food in your basket, one tapped to set a
  // piece on the plate (up to DISH_MAX), for everyone on the island to see.
  dishDialog(t) {
    const g = this.game;
    const p = this.profile;
    let redraw = null;
    this.openModal(
      (root) => {
        const plate = h('div', { class: 'dish-row', role: 'group', 'aria-label': 'On the dish' });
        const basket = h('div', { class: 'dish-row', role: 'group', 'aria-label': 'Food in your basket' });
        const note = h('p', { class: 'muted' });
        const info = (key) => B.COLLECTABLES.find((c) => c.key === key);
        const piece = (key, label, attrs) => h('button', { class: 'chip dish-food', type: 'button', 'data-food': key, ...attrs }, this.img(info(key).item, info(key).name), label);
        redraw = () => {
          // The dish picked up meanwhile: nothing here to show.
          if (!isDish(g.world.get(t.x, t.y, t.z))) {
            this.closeModal();
            return;
          }
          const food = g.dishFood(t.x, t.y, t.z);
          const full = food.length >= DISH_MAX;
          plate.replaceChildren(...(food.length ? food.map((key, i) => piece(key, info(key).name, { 'aria-label': `Take the ${info(key).name.toLowerCase()} back`, onclick: () => g.changeDish(t, { take: i }) })) : [h('span', { class: 'muted' }, 'Nothing on it yet.')]));
          const have = B.DISH_FOODS.filter((key) => p.basket[key] > 0);
          basket.replaceChildren(...(have.length ? have.map((key) => piece(key, `${info(key).name} ×${p.basket[key]}`, { disabled: full, 'aria-label': `Put ${/^[aeiou]/i.test(info(key).name) ? 'an' : 'a'} ${info(key).name.toLowerCase()} on the dish`, onclick: () => g.changeDish(t, { put: key }) })) : [h('span', { class: 'muted' }, 'No fruit, vegetables or fish in your basket: pick some, grow some or catch some!')]));
          note.textContent = full ? `The dish is full: ${DISH_MAX} pieces. Tap one to take it back.` : `Tap food to set it on the dish (up to ${DISH_MAX}), or a piece on the dish to take it back. Everyone here sees it.`;
        };
        root.append(h('h2', {}, '🍽️ Dish'), h('h3', {}, 'On the dish'), plate, h('h3', {}, 'From your basket'), basket, note);
        redraw();
        g.addEventListener('dish', redraw);
        p.addEventListener('basket', redraw);
      },
      {
        narrow: true,
        onClose: () => {
          g.removeEventListener('dish', redraw);
          p.removeEventListener('basket', redraw);
        },
      },
    );
  }

  // 🌉 A bridge gate's window (shared/bridges.js): the island it leads to,
  // and a big button to cross over; for whoever may build here, where else
  // it could lead: one of your own islands, a friend's you have been on,
  // one open now, or any by its code. pick: the gate was just put down, so
  // straight to picking.
  bridgeDialog(t, { pick = false } = {}) {
    const g = this.game;
    let redraw = null;
    // A sea bridge's arch (shared/sea-bridges.js): walked over, not crossed
    // here, and shown with how the island it leads to looks, if known.
    const sea = isSeaArch(g.world.get(t.x, t.y, t.z));
    const kind = sea ? '🌊 Sea Bridge' : '🌉 Bridge Gate';
    this.openModal(
      (root) => {
        const body = h('div', { class: 'bridge-window' });
        let picking = pick;
        const mine = this.handlers.islands().filter((i) => isValidCode(i.code) && i.code !== g.code);
        const ours = new Set(mine.map((i) => i.code));
        const friends = this.handlers.visitedIslands().filter((i) => isValidCode(i.code) && i.code !== g.code && !ours.has(i.code));
        // Islands on the list of open ones, by code: a code typed in that is
        // one of them takes its name.
        const known = new Map([...mine, ...friends].map((i) => [i.code, i]));
        const choose = (it) => {
          if (it.code === g.code) {
            this.sound.play('no');
            this.toast('🙃', 'That is this island! Pick another one.', 'warn');
            return;
          }
          if (g.setBridge(t, { code: it.code, name: it.name, theme: it.theme }, sea ? (this.handlers.islandLook?.(it.code) ?? '') : '')) this.closeModal();
        };
        const item = (icon, it, note) =>
          h(
            'div',
            { class: 'island-item' },
            h('span', { class: 'emoji' }, icon),
            h('div', { class: 'info' }, h('b', { lang: langOf(it.name) || undefined }, it.name), h('span', { class: 'muted' }, note)),
            h('button', { class: 'chip on', type: 'button', 'aria-label': `Make the bridge go to ${it.name}`, onclick: () => choose(it) }, '🌉 Here'),
          );
        const section = (title, items) => (items.length ? [h('h3', {}, title), h('div', { class: 'island-list' }, ...items)] : []);
        // 🌍 Islands open now, asked for once (when there is a list to ask).
        const openNow = h('div', {});
        if (this.handlers.listAvailable?.()) {
          Promise.race([this.handlers.openIslands().catch(() => []), new Promise((done) => setTimeout(() => done([]), 3000))]).then((open) => {
            const more = open.filter((i) => !i.public && !i.watch && isValidCode(i.code) && i.code !== g.code && !known.has(i.code));
            for (const i of more) known.set(i.code, i);
            if (openNow.isConnected) openNow.replaceChildren(...section('🌍 Islands open now', more.slice(0, 12).map((i) => item(THEME_ICON[i.theme] ?? '🏝️', i, [i.players === 0 ? 'Nobody there right now' : `${i.players} playing`, i.passcode ? '🔒 Passcode' : ''].filter(Boolean).join(' · ')))));
          });
        }
        const byCode = () => {
          const code = typed.value();
          if (!isValidCode(code)) {
            this.sound.play('no');
            typed.boxes.find((b) => !b.value)?.focus();
            return;
          }
          choose(known.get(code) ?? { code, name: '', theme: 'sunny' });
        };
        const typed = this.digitBoxes(6, '', byCode);
        redraw = () => {
          // The gate picked up meanwhile: nothing here to show.
          if (!isBridge(g.world.get(t.x, t.y, t.z))) {
            this.closeModal();
            return;
          }
          const to = g.bridgeAt(t.x, t.y, t.z);
          if (to && !picking) {
            body.replaceChildren(
              h('p', {}, 'This bridge goes to'),
              h('div', { class: 'island-list' }, h('div', { class: 'island-item' }, h('span', { class: 'emoji' }, THEME_ICON[to.theme] ?? '🏝️'), h('div', { class: 'info' }, h('b', { lang: langOf(to.name) || undefined }, to.name), h('span', { class: 'muted' }, `Code ${prettyCode(to.code)}`)))),
              sea
                ? h('p', {}, `🚶 Walk out along the bridge, over the sea, and on over onto ${to.name}!`)
                : h(
                    'button',
                    {
                      class: 'big blue',
                      type: 'button',
                      onclick: () => {
                        this.closeModal();
                        this.gameHandlers?.crossBridge(t, to);
                      },
                    },
                    '🛶 Cross the bridge',
                  ),
              h('p', { class: 'muted' }, sea ? `In the middle of the sea it meets ${to.name}’s own 🌊 Sea Bridge back to this island. Until ${to.name} has one, or while nobody is on it, a fence stands across the middle.` : `If ${to.name} has a 🌉 Bridge Gate back to this island, you come out right at it.`),
              g.mayBuild
                ? h(
                    'button',
                    {
                      class: 'chip',
                      type: 'button',
                      onclick: () => {
                        picking = true;
                        redraw();
                      },
                    },
                    '✏️ Change where it goes',
                  )
                : '',
            );
            return;
          }
          if (!g.mayBuild) {
            body.replaceChildren(h('p', {}, 'This bridge does not go anywhere yet. Whoever builds here can pick where it goes!'));
            return;
          }
          body.replaceChildren(
            h('p', {}, sea ? 'Where does this bridge go, over the sea? Pick an island — a friend who puts a 🌊 Sea Bridge back to this one makes it one bridge between you, both ways.' : 'Where does this bridge go? Pick an island — a friend who puts a 🌉 Bridge Gate back to this one makes it a bridge both ways.'),
            ...section('🏝️ Your islands', mine.map((i) => item(THEME_ICON[i.theme] ?? '🏝️', i, `Yours · Code ${prettyCode(i.code)}`))),
            ...section('🧒 Friends’ islands', friends.map((i) => item(THEME_ICON[i.theme] ?? '🏝️', i, `You have been there · Code ${prettyCode(i.code)}`))),
            openNow,
            h('h3', {}, '🔢 An island’s code'),
            typed.row,
            h('button', { class: 'big blue', type: 'button', onclick: byCode }, '🌉 That island'),
            to
              ? h(
                  'div',
                  { class: 'row', style: 'margin-top:12px' },
                  h(
                    'button',
                    {
                      class: 'chip',
                      type: 'button',
                      onclick: () => {
                        picking = false;
                        redraw();
                      },
                    },
                    '↩️ Keep it',
                  ),
                  h('button', { class: 'chip', type: 'button', onclick: () => g.setBridge(t, null) && this.closeModal() }, '🚫 Nowhere'),
                )
              : '',
          );
        };
        root.append(h('h2', {}, kind), body);
        redraw();
        g.addEventListener('bridges', redraw);
      },
      { narrow: true, onClose: () => g.removeEventListener('bridges', redraw) },
    );
  }

  // The island's owner went over a bridge to `to`, and their island, kept
  // on their page, went with them: follow them over, or go home.
  followDialog({ name, to }, follow, home) {
    if (this.modalOpen) this.closeModal();
    const pick = (fn) => () => {
      this.closeModal();
      fn();
    };
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '🌉 Over the bridge!'),
          h('p', {}, `${name} went over the bridge to ${to.name}, and their island goes to sleep while they are away. Follow them there?`),
          h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: 'chip', type: 'button', onclick: pick(home) }, '🏠 Go home'), h('button', { class: 'chip on', type: 'button', onclick: pick(follow) }, `🌉 Follow ${name}`)),
        );
      },
      { narrow: true },
    );
  }

  stockDialog(key = null) {
    stockDialog(this, key);
  }

  // A box to type into, in the computer's window: no capitals or
  // corrections from a phone's keyboard.
  typeBox(label) {
    return h('input', { type: 'text', class: 'text-input type-box', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': label });
  }

  // ⌨️ Typing practice, in `body`: pick a lesson, copy its line.
  typingPractice(body) {
    const g = this.game;
    let lesson = lessonOf(this.typeLesson);
    let line = '';
    let started = 0;
    let done = false;
    const lessons = LESSONS.map((l) =>
      h('button', { class: 'chip type-lesson', type: 'button', 'data-lesson': l.key, onclick: () => {
        this.typeLesson = l.key;
        lesson = l;
        fresh();
      } }, `${l.icon} ${l.name}`),
    );
    const tip = h('p', { class: 'muted type-tip' });
    const shown = h('div', { class: 'type-line', 'aria-hidden': 'true' });
    const box = this.typeBox('Type the line here');
    const keys = new Map();
    const key = (k, label, cls = '') => {
      const el = h('span', { class: `type-key f${FINGER_OF[k]} ${cls}` }, label);
      keys.set(k, el);
      return el;
    };
    const board = h(
      'div',
      { class: 'type-keys', 'aria-hidden': 'true' },
      ...KEY_ROWS.map((row, i) => h('div', { class: `type-row r${i}` }, ...[...row].map((k) => key(k, k.toUpperCase())))),
      h('div', { class: 'type-row' }, key(' ', 'space', 'type-space')),
    );
    const stats = h('div', { class: 'type-stats', role: 'status' });
    const next = h('button', { class: 'big green type-next', type: 'button', hidden: true, onclick: () => fresh() }, '➡️ Next line');
    const paint = () => {
      const typed = box.value;
      shown.replaceChildren(...[...line].map((c, i) => h('span', { class: i < typed.length ? (typed[i] === c ? 'ok' : 'bad') : i === typed.length ? 'at' : '' }, c)));
      const want = done ? null : line[typed.length];
      for (const [k, el] of keys) el.classList.toggle('next', k === want);
      if (done) return;
      const s = typingScore(line, typed, started ? performance.now() - started : 0);
      stats.textContent = typed ? `${s.wpm} words a minute · ${s.accuracy}% right` : 'Start typing — the lit key is next!';
    };
    const fresh = () => {
      line = lessonLine(lesson);
      started = 0;
      done = false;
      box.value = '';
      box.disabled = false;
      next.hidden = true;
      for (const el of lessons) el.classList.toggle('on', el.dataset.lesson === lesson.key);
      tip.textContent = lesson.text;
      paint();
      box.focus();
      // When the window has only just opened, once it shows.
      this.focusSoon(box, 50);
    };
    const finish = () => {
      done = true;
      const s = typingScore(line, box.value, performance.now() - started);
      const xp = g.typingDone(s.wpm, s.accuracy);
      box.disabled = true;
      next.hidden = false;
      stats.textContent = s.accuracy < 50 ? `${s.accuracy}% right — slow down and try to get the letters right!` : `🎉 Done! ${s.wpm} words a minute · ${s.accuracy}% right${xp ? ` · +${xp} ⭐` : ''}`;
      this.sound.play(s.accuracy < 50 ? 'no' : 'ding');
      next.focus();
    };
    box.addEventListener('input', () => {
      if (done) return;
      box.value = box.value.toLowerCase().slice(0, line.length);
      const typed = box.value;
      if (!started && typed) started = performance.now();
      const at = typed.length - 1;
      if (at >= 0) this.sound.play(typed[at] === line[at] ? 'ui' : 'bump');
      if (typed.length === line.length) finish();
      paint();
    });
    body.append(h('div', { class: 'type-lessons' }, ...lessons), tip, shown, box, stats, next, board);
    fresh();
    return null;
  }

  // 🌧️ Word Rain, in `body`: words fall, typing one pops it. The function
  // that stops it.
  wordRain(body) {
    const g = this.game;
    const W = 480;
    const H = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const canvas = h('canvas', { class: 'rain-sky', width: W * dpr, height: H * dpr, role: 'img', 'aria-label': 'Word Rain: words falling from the sky' });
    const ctx = canvas.getContext('2d');
    const box = this.typeBox('Type a falling word');
    box.disabled = true;
    const status = h('div', { class: 'type-stats', role: 'status' });
    const start = h('button', { class: 'big green', type: 'button', onclick: () => begin() }, '▶️ Start');
    let rain = null;
    let pops = [];
    let last = 0;
    const wordsOf = (n) => `${n} word${n === 1 ? '' : 's'}`;
    const begin = () => {
      rain = new WordRain();
      pops = [];
      start.hidden = true;
      box.disabled = false;
      box.value = '';
      status.textContent = 'Type a word and it pops!';
      box.focus();
    };
    const end = () => {
      const best = g.profile.data.stats.rainbest ?? 0;
      const xp = g.rainDone(rain.score);
      status.textContent = xp ? `🎉 A new best: ${wordsOf(rain.score)}! +${xp} ⭐` : `${wordsOf(rain.score)} popped. Your best: ${best}.`;
      this.sound.play(xp ? 'fanfare' : 'ding');
      start.textContent = '🔁 Play again';
      start.hidden = false;
      box.disabled = true;
      start.focus();
    };
    box.addEventListener('input', () => {
      box.value = box.value.toLowerCase();
      if (rain?.type(box.value)) box.value = '';
    });
    // Enter on a word that is not falling: the box empties for another try.
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !box.value) return;
      box.value = '';
      this.sound.play('bump');
    });
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#5aa6e8');
      sky.addColorStop(1, '#bfe3ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#6cc46a';
      ctx.fillRect(0, H - 28, W, 28);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!rain) {
        ctx.fillStyle = '#1d3557';
        ctx.font = '700 24px system-ui, sans-serif';
        ctx.fillText('🌧️ Word Rain', W / 2, H / 2 - 40);
        ctx.font = '500 17px system-ui, sans-serif';
        ctx.fillText('Words fall from the sky.', W / 2, H / 2 - 4);
        ctx.fillText('Type one to pop it before it lands!', W / 2, H / 2 + 20);
        return;
      }
      const typed = box.value.trim();
      ctx.font = '700 18px system-ui, sans-serif';
      for (const w of rain.words) {
        const tw = ctx.measureText(w.text).width + 22;
        const x = Math.min(W - tw / 2 - 4, Math.max(tw / 2 + 4, 20 + w.x * (W - 40)));
        const y = 18 + w.y * (H - 64);
        const hit = typed && w.text.startsWith(typed);
        ctx.fillStyle = hit ? '#fff3c4' : '#ffffff';
        ctx.strokeStyle = hit ? '#f4a300' : '#3d7cc9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - tw / 2, y - 15, tw, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d3557';
        ctx.fillText(w.text, x, y + 1);
        if (hit) {
          ctx.fillStyle = '#e07000';
          ctx.textAlign = 'left';
          ctx.fillText(typed, x - tw / 2 + 11, y + 1);
          ctx.textAlign = 'center';
        }
      }
      for (const p of pops) {
        ctx.globalAlpha = 1 - p.t / 0.5;
        ctx.font = `${24 + p.t * 40}px system-ui, sans-serif`;
        ctx.fillText('✨', 20 + p.x * (W - 40), 18 + p.y * (H - 64));
        ctx.globalAlpha = 1;
      }
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('❤️'.repeat(rain.hearts) + '🤍'.repeat(3 - rain.hearts), 10, H - 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1d3557';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(`⭐ ${rain.score}`, W - 12, H - 14);
      if (rain.over) {
        ctx.fillStyle = 'rgba(29, 53, 87, 0.55)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = '700 26px system-ui, sans-serif';
        ctx.fillText(`Game over — ${wordsOf(rain.score)}!`, W / 2, H / 2);
      }
    };
    let raf = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      if (rain && !rain.over) {
        rain.step(dt);
        for (const e of rain.events) {
          if (e.kind === 'pop') pops.push({ ...e.word, t: 0 });
          this.sound.play(e.kind === 'pop' ? 'pop' : 'ouch');
        }
        rain.events.length = 0;
        if (rain.over) end();
      }
      for (const p of pops) p.t += dt;
      pops = pops.filter((p) => p.t < 0.5);
      draw();
    };
    raf = requestAnimationFrame(frame);
    const best = g.profile.data.stats.rainbest ?? 0;
    status.textContent = best ? `Your best: ${wordsOf(best)}.` : 'Pop as many words as you can!';
    body.append(h('div', { class: 'rain-set' }, canvas), box, status, start);
    // The game going, for tests.
    this.typeRain = () => rain;
    return () => {
      cancelAnimationFrame(raf);
      this.typeRain = null;
    };
  }

  tvDialog() {
    const g = this.game;
    const t = g?.tvAt;
    if (!t) return;
    const W = 320;
    const H = 180;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const canvas = h('canvas', { class: 'tv-picture', width: W * dpr, height: H * dpr, role: 'img' });
    const ctx = canvas.getContext('2d');
    const said = h('div', { class: 'tv-said', hidden: true });
    const screen = h('div', { class: 'tv-screen' }, canvas, said);
    const name = h('div', { class: 'tv-name', 'aria-live': 'polite' });
    const chips = h('div', { class: 'tv-channels' });
    const hint = h('p', { class: 'muted' });
    const channelList = () => channelsWith(this.broadcast, this.onAir);
    // What a live channel shows: the keeper's broadcast, or someone's broadcast station here.
    const showOf = (c) => (c === LIVE ? this.broadcast : c === ON_AIR ? this.onAirShow : null);
    const title = (c) => (c === LIVE ? `Live: ${this.broadcast.title}` : c === ON_AIR ? `On Air: ${this.onAir.name}` : c.name);
    let channels = channelList();
    let channel = g.tvChannel < channels.length ? g.tvChannel : 0;
    let fuzz = 0;
    let frame = 0;
    let live = null;
    const start = performance.now();
    const say = (text) => {
      said.textContent = text;
      said.hidden = !text;
    };
    // The live show, while that is the channel and once the static is over.
    const tune = () => {
      const want = performance.now() >= fuzz ? showOf(channels[channel]) : null;
      if (live && live.tv === want) return;
      live?.close();
      live = null;
      say('');
      if (want) {
        live = new LiveTv(want, this.keeper?.peerOptions ?? this.tvPeerOptions, say);
        screen.append(live.el);
      }
      // No island music over the show.
      this.sound.hushMusic(Boolean(live));
    };
    const show = () => {
      const c = channels[channel];
      // On the Dance Party channel you dance along, until you flip away or
      // stop watching (game.js keeps the dance going).
      g.danceAlong(isDance(c));
      name.textContent = `${channel + 1} · ${c.icon} ${title(c)}`;
      canvas.setAttribute('aria-label', `${title(c)} on the TV`);
      chips.replaceChildren(
        ...channels.map((c, i) => {
          const b = h('button', { class: `tv-channel${i === channel ? ' on' : ''}${showOf(c) ? ' live' : ''}`, type: 'button', 'data-channel': String(i), 'aria-label': `Channel ${i + 1}, ${title(c)}` }, c.icon);
          b.onclick = () => flip(i);
          return b;
        }),
      );
      hint.textContent = this.input.touchMode ? '' : `Flip channels with ← → or 1 to ${channels.length} on your keyboard too.`;
    };
    const flip = (i) => {
      if (i === channel) return;
      channel = i;
      fuzz = performance.now() + 250;
      g.watchChannel(i);
      show();
      tune();
    };
    // Something new on air (or nothing): the channels again, the same one
    // on, or the first if it is gone; a new show on it comes in with static.
    this.tvChanged = () => {
      const was = channels[channel];
      channels = channelList();
      channel = channels.indexOf(was);
      if (channel < 0) {
        channel = 0;
        g.watchChannel(0);
      } else g.tvChannel = channel;
      const now = showOf(channels[channel]);
      if (now && now !== live?.tv) fuzz = performance.now() + 250;
      show();
      tune();
    };
    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      if (now < fuzz) {
        live?.close();
        live = null;
        this.sound.hushMusic(false);
        say('');
        drawStatic(ctx, canvas.width, canvas.height);
        return;
      }
      if (showOf(channels[channel])) {
        if (!live) tune();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawShow(ctx, channels[channel].key, (now - start) / 1000, W, H, g.env);
    };
    const keydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      let i = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') i = nextChannel(channel, 1, channels.length);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') i = nextChannel(channel, -1, channels.length);
      else if (Number.isInteger(n) && n >= 1 && n <= channels.length) i = n - 1;
      if (i === null) return;
      e.preventDefault();
      flip(i);
    };
    this.openModal(
      (root) => {
        const prev = h('button', { class: 'tv-flip', type: 'button', 'aria-label': 'The channel before' }, '◀');
        const next = h('button', { class: 'tv-flip', type: 'button', 'aria-label': 'The next channel' }, '▶');
        prev.onclick = () => flip(nextChannel(channel, -1, channels.length));
        next.onclick = () => flip(nextChannel(channel, 1, channels.length));
        show();
        root.append(h('h2', {}, `📺 ${t.name}`), h('div', { class: 'tv-set' }, screen), h('div', { class: 'tv-remote' }, prev, name, next), chips, hint);
        frame = requestAnimationFrame(draw);
        window.addEventListener('keydown', keydown);
      },
      {
        seeThrough: true,
        onClose: () => {
          cancelAnimationFrame(frame);
          window.removeEventListener('keydown', keydown);
          live?.close();
          this.sound.hushMusic(false);
          this.tvChanged = null;
          g.closeTv();
        },
      },
    );
  }

  // ------------------------------------------------ broadcast stations

  // The broadcast station you pressed Go live at, in a window: your camera
  // in it as you look (your microphone too), and Go live, which makes this
  // page the TV station, a PeerJS peer each TV in the game watching calls
  // for the picture and the sound, and tells the keeper, which tells every
  // page (shared/station.js). Off air again with Stop, by closing the
  // window, when the station is gone or the keeper is; and nobody else goes
  // live while you are.
  stationDialog() {
    const g = this.game;
    const t = g?.stationAt;
    if (!t) return;
    const video = h('video', { class: 'station-camera', playsinline: true, autoplay: true });
    // Never your own voice back at you.
    video.muted = true;
    const said = h('div', { class: 'tv-said' }, '📹 Asking for your camera…');
    const tag = h('div', { class: 'station-tag', hidden: true }, '● ON AIR');
    const status = h('p', { class: 'station-status', 'aria-live': 'polite' }, 'Say yes when your browser asks for the camera and the microphone.');
    const go = h('button', { class: 'primary station-go', type: 'button', disabled: true }, '🔴 Go live');
    const mic = h('button', { class: 'station-mic', type: 'button', hidden: true, 'aria-pressed': 'false' }, '🎙️ Mic on');
    const st = { stream: null, peer: null, id: '', calls: new Set(), live: false, closed: false, check: 0, timer: 0 };
    const viewers = () => [...st.calls].filter((c) => c.open).length;
    const render = () => {
      const live = Boolean(st.id) && this.onAir?.station === st.id;
      tag.hidden = !live;
      go.textContent = st.id ? '⏹️ Stop' : '🔴 Go live';
      go.classList.toggle('primary', !st.id);
      go.disabled = !st.stream;
      if (live) {
        const n = viewers();
        status.textContent = `You’re on air on every TV, on every island! ${n === 1 ? '1 TV is' : `${n} TVs are`} watching.`;
      } else if (st.id) status.textContent = 'Going live…';
    };
    const offAir = (text) => {
      const was = st.id;
      clearTimeout(st.timer);
      st.live = false;
      for (const call of st.calls) call.close();
      st.calls.clear();
      st.peer?.destroy();
      st.peer = null;
      st.id = '';
      this.myStation = '';
      if (was) this.keeper?.goLive(null);
      this.sound.hushMusic(false);
      if (text !== undefined) status.textContent = text;
      if (!st.closed) render();
    };
    const goLive = () => {
      if (typeof Peer === 'undefined' || !this.keeper) {
        status.textContent = 'This browser can’t go live, sorry!';
        return;
      }
      const id = stationId();
      const peer = new Peer(id, this.keeper.peerOptions ?? {});
      st.peer = peer;
      st.id = id;
      this.myStation = id;
      render();
      st.timer = setTimeout(() => {
        if (st.peer === peer && !st.live) offAir('Couldn’t go live just now. Try again!');
      }, 20000);
      peer.on('open', () => {
        if (st.peer === peer) this.keeper.goLive({ name: this.profile.name, station: id });
      });
      peer.on('error', () => {
        if (st.peer === peer && !peer.open) offAir('Couldn’t go live just now. Try again!');
      });
      peer.on('disconnected', () => {
        if (st.peer === peer) peer.reconnect();
      });
      // Each TV calls in, sending nothing, and gets the camera and microphone back.
      peer.on('call', (call) => {
        if (st.peer !== peer) return;
        st.calls.add(call);
        const gone = () => {
          st.calls.delete(call);
          render();
        };
        call.on('close', gone);
        call.on('error', gone);
        call.answer(st.stream);
        setTimeout(render, 1500);
      });
      // No island music under your show.
      this.sound.hushMusic(true);
    };
    go.onclick = () => (st.id ? offAir('You’re off air.') : goLive());
    mic.onclick = () => {
      const on = !st.stream?.getAudioTracks()[0]?.enabled;
      for (const track of st.stream?.getAudioTracks() ?? []) track.enabled = on;
      mic.textContent = on ? '🎙️ Mic on' : '🔇 Mic off';
      mic.setAttribute('aria-pressed', String(!on));
    };
    // The island says who is on air: you at last, someone else first, or
    // nobody any more (the island let you go).
    this.stationChanged = () => {
      if (!st.id) return;
      const on = this.onAir;
      if (on && on.station !== st.id) offAir(`${on.name} is on air already. Wait till they’re done!`);
      else if (!on && st.live) offAir('You’re off air.');
      else {
        st.live = Boolean(on);
        render();
      }
    };
    // The keeper could not be asked, or said no.
    this.liveRefused = (code) => {
      if (!st.id) return;
      offAir(code === 'old' ? 'The island keeper needs an update before anyone can go live. Ask a grown-up!' : code === 'bad' ? 'Couldn’t go live just now. Try again!' : 'Going live needs the island keeper, and it can’t be reached right now. Try again later!');
    };
    const camera = async () => {
      const media = navigator.mediaDevices;
      if (!media?.getUserMedia) {
        said.textContent = '📹 No camera here.';
        status.textContent = 'This browser can’t use a camera (it needs https, or this computer).';
        return;
      }
      const video_ = { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } };
      let stream = null;
      try {
        stream = await media.getUserMedia({ video: video_, audio: { echoCancellation: true, noiseSuppression: true } });
      } catch {
        // No microphone (or not allowed): the picture alone.
        stream = await media.getUserMedia({ video: video_ }).catch(() => null);
      }
      if (st.closed) {
        for (const track of stream?.getTracks() ?? []) track.stop();
        return;
      }
      if (!stream) {
        said.textContent = '📹 No camera';
        status.textContent = 'Your camera didn’t come on. Is it allowed for this page?';
        return;
      }
      st.stream = stream;
      video.srcObject = stream;
      video.play().catch(() => {});
      said.hidden = true;
      mic.hidden = !stream.getAudioTracks().length;
      status.textContent = stream.getAudioTracks().length ? 'That’s you! Tap Go live to be on every TV, on every island.' : 'That’s you, with no microphone. Tap Go live to be on every TV, on every island.';
      render();
    };
    this.openModal(
      (root) => {
        root.append(
          h('h2', {}, '📹 Broadcast Station'),
          h('div', { class: 'tv-set' }, h('div', { class: 'tv-screen station-screen' }, video, said, tag)),
          status,
          h('div', { class: 'station-buttons' }, go, mic),
          h('p', { class: 'muted' }, 'Everyone playing can watch you on any TV, on any island, on the 📹 On Air channel, while you’re live. Closing this window ends it.'),
        );
        camera();
      },
      {
        onClose: () => {
          st.closed = true;
          clearInterval(st.check);
          this.stationChanged = null;
          this.liveRefused = null;
          offAir();
          for (const track of st.stream?.getTracks() ?? []) track.stop();
          video.srcObject = null;
          g.closeStation();
        },
      },
    );
    // The station picked up or broken while you are at it: the window closes.
    st.check = setInterval(() => {
      if (!isBroadcastStation(g.world?.get(t.x, t.y, t.z))) this.closeModal();
    }, 1000);
  }

  // ------------------------------------------------ quizzes

  // A quiz begun or answered, as the game tells of it (game.js startClass,
  // startKeyQuiz and quizAnswer): the window on it opens, or the one already open shows where
  // it has got to.
  quizNews() {
    const g = this.game;
    if (!g?.quiz) return;
    if (this.quizEls?.quiz !== g.quiz) this.quizDialog();
    else this.renderQuiz();
  }

  // The quizzes to pick from (shared/quiz.js), a school at a time: its
  // name, then a button for each of its years; then the Olympiads, a
  // button for each subject; and after them the other quizzes (Thinking
  // Math, English Words). state(level) says whether a quiz is shut now
  // (off) and the little line under its name (sub); pays, whether to say
  // what an answer right earns. A tap picks the quiz. Over them, until your
  // quiz book has come from the island keeper (quizbook.js), that it has not.
  // Returns { list, update }: the buttons are made once and kept up to date
  // (update), so a tap never lands on one just taken away.
  quizPicker({ state, pick, pays = false }) {
    const g = this.game;
    const levels = Object.values(QUIZ_LEVELS);
    const updates = [];
    const update = () => updates.forEach((fn) => fn());
    const button = (l) => {
      // A year or an Olympiad is named short, its group's heading saying
      // the rest; the whole name is what is read out.
      const short = l.school ? `Year ${l.year}` : l.short;
      const under = h('span', { class: 'quiz-sub' });
      const b = h(
        'button',
        {
          class: `big ${l.color} ${l.school ? 'quiz-year' : 'quiz-other'}`,
          type: 'button',
          'data-level': l.key,
          onclick: () => {
            this.sound.unlock();
            this.sound.play('ui');
            pick(l.key);
          },
        },
        l.school ? '' : h('span', { class: 'emoji' }, l.icon),
        h('span', { class: 'quiz-level' }, h('span', {}, short ?? l.name), under),
      );
      updates.push(() => {
        const { off = false, sub = '' } = state(l);
        b.disabled = off;
        under.hidden = !sub;
        if (under.textContent !== sub) under.textContent = sub;
        if (short) b.setAttribute('aria-label', [l.name, sub].filter(Boolean).join(', '));
      });
      return b;
    };
    const note = h('p', { class: 'muted quiz-book-note' }, '📖 Your quiz book is still on its way from the island keeper, so a question you have learnt may come up again. What you answer now goes in it!');
    updates.push(() => (note.hidden = g.quizBook.here));
    // Three to a row, or two when that comes out even (two or four).
    const group = (title, list, note = '') =>
      h(
        'section',
        { class: 'quiz-school' },
        h('h3', {}, title, note ? h('span', { class: 'quiz-pays' }, note) : ''),
        h('div', { class: `quiz-years${list.length % 3 && list.length % 2 === 0 ? ' two' : ''}` }, list.map(button)),
      );
    const list = h(
      'div',
      { class: 'quiz-picker' },
      note,
      SCHOOLS.map((s) =>
        group(
          `${s.icon} ${s.name}`,
          levels.filter((l) => l.school === s.key),
          pays ? `🪙 ${s.coins} a right answer` : '',
        ),
      ),
      group(
        `${OLYMPIADS.icon} ${OLYMPIADS.name}`,
        levels.filter((l) => l.olympiad),
        pays ? `🪙 ${OLYMPIADS.coins} a right answer` : '',
      ),
      group(
        '🧩 More quizzes',
        levels.filter((l) => !l.school && !l.olympiad),
      ),
    );
    update();
    return { list, update };
  }

  // A quiz's button in a picker, as your quiz book has it (quizbook.js
  // pages): shut, its questions all learnt, or how many are learnt, after
  // what it pays (said only for a quiz in no group: a school's or the
  // Olympiads' heading says it for theirs).
  quizState(pages, l, pays = false) {
    const { learnt, left } = quizProgress(pages, l.key);
    if (!left) return { off: true, sub: '🏅 All learnt' };
    return { sub: [pays && !l.school && !l.olympiad ? `🪙 ${l.coins}` : '', learnt ? `🏅 ${learnt} learnt` : ''].filter(Boolean).join(' · ') };
  }

  // ------------------------------------------------ a stage's results

  // A stage of the isle won: its trophy, and everyone who was there, most
  // points first, with what each did for it (monsters popped, bops on the
  // boss, seconds raising flags, friends helped up) and what it paid them
  // (game.js islandWon, shared/adventure.js stageResults), over the whole
  // screen (ui-prizes.js). Never over a film still playing, nor over the stars
  // for an episode just told to its end: it waits for them, and comes after
  // the ticket it gives. Closed, the golden key quiz waiting comes up.
  stageResultsDialog() {
    const g = this.game;
    const res = g?.stageResults;
    if (!res) return;
    if (!$('modal').hidden && ($('modal').classList.contains('film') || this.rateOpen)) {
      clearTimeout(this.resultsWait);
      this.resultsWait = setTimeout(() => g === this.game && g.stageResults === res && this.stageResultsDialog(), 500);
      return;
    }
    g.stageResults = null;
    resultsShow(this, res, () => setTimeout(() => this.keyOfferNews(), 0));
  }

  // ------------------------------------------------ on to the next stage

  // A stage of the shared isle conquered: once its ending film and its results
  // have been seen, a portal to the next stage (game.js nextStage) opens by
  // you (portal-view.js), and you go on when you walk into it, or tap the
  // button that says where it leads — whenever you like, and never by itself.
  nextStageNews() {
    const next = this.game?.nextStage;
    if (!next) {
      this.stopNextStage();
      return;
    }
    if (this.nextGo?.code === next.code) return;
    this.stopNextStage();
    // The next stage is of an episode you hold no ticket to (you were not
    // here as this one was told to its end: shared/isle-story.js): no portal
    // to be turned away at, and you are told how to get one, once.
    const episode = chapterOf(next.stage).episode.n;
    if (!ticketFits(episode, ticketsHeld(this.game.profile.data.stats))) {
      if (this.ticketTold !== next.code) this.toast(ticketOf(episode).icon, ticketNeeded(episode), 'warn');
      this.ticketTold = next.code;
      return;
    }
    // (Nobody unseen, watching from the admin page, goes anywhere.)
    if (this.game.watching) return;
    this.nextGo = { ...next };
    this.nextTimer = setInterval(() => this.openPortal(), 250);
    this.openPortal();
  }

  // The portal, as soon as there is nothing else to see first.
  openPortal() {
    const g = this.game;
    if (g.portal.icon || this.modalOpen || g.stageResults || performance.now() < g.endingBy) return;
    g.portal.open(chapterOf(this.nextGo.stage).icon);
    this.renderNextStage();
  }

  renderNextStage() {
    const go = this.nextGo;
    const el = $('next-stage');
    el.hidden = !go;
    if (!go) return;
    const to = chapterOf(go.stage);
    el.replaceChildren(h('span', { class: 'emoji' }, to.icon), `${go.stage === 1 ? 'A new journey! ' : to.n === 1 ? `Episode ${to.episode.n}! ` : ''}Stage ${to.n}, ${to.name}`, h('span', { class: 'go' }, '🌀 Go in ▶'));
  }

  goNextStage() {
    const go = this.nextGo;
    this.stopNextStage();
    if (go) this.gameHandlers?.nextStage?.(go.code);
  }

  stopNextStage() {
    clearInterval(this.nextTimer);
    this.nextTimer = 0;
    this.nextGo = null;
    this.game?.portal.shut();
    $('next-stage').hidden = true;
  }

  // ------------------------------------------------ school

  // The classes at a chalkboard (game.js openClass, shared/school.js), every
  // school year from Year 1 of elementary school to Year 3 of high school,
  // the Olympiads, Thinking Math and English Words, each a few questions,
  // with the break before the next one counting down on a class just had,
  // and a class whose questions you have all learnt shut.
  classDialog() {
    const g = this.game;
    if (!g) return;
    let timer = 0;
    this.openModal(
      (root) => {
        const { list, update } = this.quizPicker({
          pays: true,
          state: (l) => {
            const shown = this.quizState(g.quizBook.pages, l, true);
            const wait = shown.off ? 0 : g.classBreak(l.key);
            if (wait <= 0) return shown;
            const s = Math.ceil(wait / 1000);
            return { off: true, sub: `🔔 Break ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
          },
          pick: (key) => g.startClass(key),
        });
        root.append(h('h2', {}, '🏫 School'), h('p', {}, `Take a seat — class is about to begin! Pick a class of ${CLASS_SIZE} questions, and every right answer earns coins.`), list);
        timer = setInterval(update, 1000);
      },
      { narrow: true, onClose: () => clearInterval(timer) },
    );
  }

  // ------------------------------------------------ cooking classes

  // The recipes at a stove (game.js openCooking, shared/cooking.js), one big
  // button each, the break before cooking one again counting down on a
  // recipe just made.
  cookDialog() {
    const g = this.game;
    if (!g) return;
    let timer = 0;
    this.openModal(
      (root) => {
        // The buttons made once and kept up to date, so a tap never lands
        // on one just taken away.
        const subs = [];
        const list = h(
          'div',
          { class: 'recipe-list' },
          RECIPES.map((r, i) => {
            subs.push(h('span', { class: 'quiz-sub' }));
            return h(
              'button',
              {
                class: `big ${['blue', 'pink', 'green'][i % 3]}`,
                type: 'button',
                'data-recipe': r.key,
                onclick: () => {
                  this.sound.unlock();
                  this.sound.play('ui');
                  g.startCooking(r.key);
                },
              },
              h('span', { class: 'emoji' }, r.icon),
              h('span', { class: 'quiz-level' }, h('span', {}, r.name), subs[i]),
            );
          }),
        );
        const render = () => {
          RECIPES.forEach((r, i) => {
            const wait = g.cookBreak(r.key);
            const s = Math.ceil(wait / 1000);
            list.children[i].disabled = wait > 0;
            subs[i].textContent = wait > 0 ? `🧽 Washing up: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${r.steps.length} steps · 🪙 up to ${cookCoins(r.steps.length)}`;
          });
        };
        root.append(h('h2', {}, '🍳 Cooking Class'), h('p', {}, 'Aprons on! Pick a recipe and cook it yourself: take what comes next off the shelf, then crack, pour, stir, chop, spread and bake. A coin for every step done just right!'), list);
        render();
        timer = setInterval(render, 1000);
      },
      { onClose: () => clearInterval(timer) },
    );
  }

  // ------------------------------------------------ studying

  // Your workbooks at a study desk (game.js openStudy, shared/study.js), one
  // big button each, with how many of its facts you know by heart.
  studyDialog() {
    const g = this.game;
    if (!g) return;
    const notebook = g.notebook;
    this.openModal(
      (root) => {
        const list = h(
          'div',
          { class: 'recipe-list' },
          WORKBOOKS.map((w, i) => {
            const p = workbookProgress(notebook, w.key);
            return h(
              'button',
              {
                class: `big ${['blue', 'pink', 'green'][i % 3]} workbook`,
                type: 'button',
                'data-book': w.key,
                onclick: () => {
                  this.sound.unlock();
                  this.sound.play('ui');
                  g.startStudy(w.key);
                },
              },
              h('span', { class: 'emoji' }, w.icon),
              h(
                'span',
                { class: 'quiz-level' },
                h('span', {}, w.name),
                h('span', { class: 'quiz-sub' }, w.how),
                h('span', { class: 'study-meter', role: 'img', 'aria-label': `${Math.round(100 * p.done)}% learnt` }, h('span', { style: `width: ${100 * p.done}%` })),
                h('span', { class: 'quiz-sub' }, studyCount(p)),
              ),
            );
          }),
        );
        root.append(
          h('h2', {}, '📚 Study time'),
          h('p', {}, `Pick a workbook. New facts are shown to you first, then you type the answers. Get a fact right in ${BY_HEART} studies and you know it by heart!`),
          list,
        );
      },
      {},
    );
  }

  // The study going changed: its window opened on a new one, or brought up
  // to date.
  studyNews() {
    const s = this.game?.study;
    if (!s) return;
    if (this.studyEls?.study !== s) this.studyingDialog();
    else this.renderStudy();
  }

  // A word said out loud, for spelling (when the browser can speak).
  sayWord(word) {
    try {
      const synth = globalThis.speechSynthesis;
      if (!synth || !globalThis.SpeechSynthesisUtterance) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-US';
      u.rate = 0.8;
      synth.speak(u);
    } catch {
      // no voice: the picture and the sentence still tell the word
    }
  }

  // A study, in a window: a new fact on its card, the question being asked
  // with a box to type the answer in, a miss with the right answer and a way
  // to work it out, and at the end how it went.
  studyingDialog() {
    const g = this.game;
    const s = g?.study;
    if (!s) return;
    const book = workbookByKey(s.book);
    this.studyEls = null;
    this.openModal(
      (root) => {
        const status = h('div', { class: 'quiz-status' });
        const box = h('div', { class: 'study-box' });
        this.studyEls = { study: s, status, box, miss: null, said: -1, cheer: '', start: workbookProgress(g.notebook, s.book) };
        root.append(h('h2', {}, `${book.icon} ${book.name}`), status, box);
      },
      {
        narrow: true,
        onClose: () => {
          this.studyEls = null;
          if (g.study === s) g.closeStudy();
        },
      },
    );
    this.renderStudy();
  }

  renderStudy() {
    const g = this.game;
    const s = g?.study;
    const els = this.studyEls;
    if (!s || els?.study !== s || !this.modalOpen) return;
    const book = workbookByKey(s.book);
    // A fact shown with its answer, as on a card.
    const solved = (fact) => (book.words ? h('div', { class: 'study-q' }, h('span', { class: 'study-picture', 'aria-hidden': 'true' }, fact.picture), ` ${fact.answer}`) : h('div', { class: 'study-q' }, fact.q.replace('?', fact.answer)));
    const button = (label, cls, fn) => h('button', { class: `big ${cls}`, type: 'button', onclick: fn }, label);
    const setStatus = (text) => {
      if (els.status.dataset.k === text) return;
      els.status.dataset.k = text;
      els.status.textContent = text;
    };

    if (els.miss) {
      const { fact } = els.miss;
      setStatus('Not quite!');
      const ok = button('OK, next', 'blue', () => {
        this.sound.play('ui');
        els.miss = null;
        this.renderStudy();
      });
      els.box.replaceChildren(h('p', { class: 'quiz-verdict' }, `🙈 The answer is ${fact.answer}:`), solved(fact), h('p', { class: 'study-hint' }, `💡 ${fact.hint}`), h('p', { class: 'muted' }, 'It will come back again soon, so you can get it right.'), ok);
      this.focusSoon(ok, 50);
      return;
    }

    if (s.done) {
      if (!els.cheered) {
        els.cheered = true;
        this.sound.play(s.missed.length ? 'fanfare' : 'victory');
      }
      const asked = s.asks.filter((a) => !a.again).length;
      const p = workbookProgress(g.notebook, s.book);
      setStatus(`Done! ${s.right} of ${asked} right first time`);
      els.box.replaceChildren(
        h('div', { class: 'cook-dish', 'aria-hidden': 'true' }, s.missed.length ? '📚' : '🌟'),
        h('div', { class: `quiz-result${s.missed.length ? '' : ' perfect'}` }, s.missed.length ? 'Good studying!' : 'Every one right first time!'),
        h('p', { class: 'quiz-credit' }, s.learnt ? `💡 ${s.learnt} more by heart! ` : '', `${book.name} is ${Math.round(100 * p.done)}% learnt (up ${Math.max(1, Math.round(100 * (p.done - els.start.done)))}%).`, s.xp ? ` You earned ⭐ ${s.xp} XP.` : ''),
        s.missed.length ? h('p', { class: 'study-hint' }, '📝 To practise: ', s.asks.filter((a) => !a.again && s.missed.includes(a.fact.key)).map((a) => (book.words ? a.fact.answer : a.fact.q.replace('?', a.fact.answer))).join(', ')) : '',
        h('div', { class: 'study-meter wide', role: 'img', 'aria-label': `${Math.round(100 * p.done)}% learnt` }, h('span', { style: `width: ${100 * p.done}%` })),
        h('p', { class: 'muted' }, studyCount(p)),
        button('🔁 Study again', 'blue', () => {
          this.sound.play('ui');
          g.startStudy(s.book);
        }),
        button('📖 Another workbook', 'pink', () => {
          this.sound.play('ui');
          this.closeModal();
          this.studyDialog();
        }),
        button('Done', 'green', () => this.closeModal()),
      );
      return;
    }

    const ask = s.asks[s.at];
    const { fact } = ask;
    const where = `${s.at + 1} of ${s.asks.length}`;
    if (ask.learn && !s.shown) {
      setStatus(`${where} · New!`);
      const got = button('👍 Got it', 'green', () => {
        this.sound.play('ui');
        g.studySeen();
      });
      if (book.words && els.said !== s.at) {
        els.said = s.at;
        this.sayWord(fact.say);
      }
      els.box.replaceChildren(
        h('p', {}, book.words ? '📖 A new word to learn:' : '📖 A new fact to learn:'),
        solved(fact),
        book.words ? h('p', { class: 'study-sentence' }, fact.q.replace('___', fact.answer)) : '',
        h('p', { class: 'study-hint' }, `💡 ${fact.hint}`),
        book.words ? button('🔊 Hear it', 'blue', () => this.sayWord(fact.say)) : '',
        got,
      );
      this.focusSoon(got, 50);
      return;
    }

    setStatus(`${els.cheer}${where}${ask.again ? ' · Try this one again' : ''}`);
    const input = h('input', {
      type: 'text',
      class: 'text-input study-input',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: false,
      inputmode: book.words ? 'text' : 'numeric',
      maxLength: 20,
      'aria-label': 'Your answer',
      placeholder: book.words ? 'Spell the word' : '?',
    });
    const check = () => {
      if (!input.value.trim()) {
        input.focus();
        return;
      }
      this.sound.unlock();
      const got = g.studyAnswer(input.value);
      if (!got) return;
      // The window is already on the next one: say how this one went.
      els.cheer = got.right ? '✅ Right! · ' : '';
      if (got.right) this.sound.play('collect');
      else {
        this.sound.play('no');
        els.miss = got;
      }
      this.renderStudy();
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    };
    if (book.words && els.said !== s.at) {
      els.said = s.at;
      this.sayWord(fact.say);
    }
    els.box.replaceChildren(
      book.words
        ? h('div', { class: 'study-q' }, h('span', { class: 'study-picture', 'aria-hidden': 'true' }, fact.picture))
        : h('div', { class: 'study-q' }, fact.q),
      book.words ? h('p', { class: 'study-sentence' }, fact.q) : '',
      book.words ? button('🔊 Hear it', 'blue', () => this.sayWord(fact.say)) : '',
      h('form', { class: 'study-answer', onsubmit: (e) => (e.preventDefault(), check()) }, input, h('button', { class: 'big green', type: 'submit' }, 'Check')),
      h('p', { class: 'muted' }, `${studyCount(workbookProgress(g.notebook, s.book))} · a fact is by heart after ${BY_HEART} studies right`),
    );
    this.focusSoon(input, 50);
  }

  // The cooking class going changed: its window opened on a new one, or
  // brought up to date.
  cookingNews() {
    const c = this.game?.cooking;
    if (!c) return;
    if (this.cookEls?.cooking !== c) this.cookingDialog();
    else this.renderCooking();
  }

  // The cooking class, in a window: a kitchen (render/kitchen.js) with what
  // the step is done in and the food so far, the shelf of things to pick
  // the next one from, and the recipe as far as it has got. Picked, you do
  // the step with your own hands: drag it into the bowl, hold it over to
  // pour, stir round, tap to chop, rub over to spread, and take it off the
  // heat when it is golden. At the end, the dish made and what it earned.
  cookingDialog() {
    const g = this.game;
    const c = g?.cooking;
    if (!c) return;
    const recipe = recipeByKey(c.recipe);
    if (this.cookEls) {
      cancelAnimationFrame(this.cookEls.raf);
      this.cookEls.k3?.dispose();
    }
    this.cookEls = null;
    this.openModal(
      (root) => {
        const status = h('div', { class: 'quiz-status cook-hint', 'aria-live': 'polite' });
        const box = h('div', { class: 'cook-box' });
        this.cookEls = { cooking: c, status, box, step: -1, view: { points: [], covered: new Uint8Array(0), spin: 0, pos: null, tool: null, pour: false, down: false, t: 0 } };
        root.append(h('h2', {}, `${recipe.icon} ${recipe.name}`), status, box);
        this.cookKitchen();
      },
      {
        narrow: true,
        onClose: () => {
          if (this.cookEls) {
            cancelAnimationFrame(this.cookEls.raf);
            clearTimeout(this.cookEls.serveTimer);
            this.cookEls.k3?.dispose();
          }
          this.cookEls = null;
          if (g.cooking === c) g.closeCooking();
        },
      },
    );
    this.renderCooking();
  }

  // The kitchen's canvas, shelf and button to take it off the heat, and the
  // hands at work on them.
  cookKitchen() {
    const g = this.game;
    const els = this.cookEls;
    const c = els.cooking;
    const view = els.view;
    const recipe = recipeByKey(c.recipe);
    // The kitchen in 3D (render/kitchen3d.js), or drawn flat where WebGL
    // cannot be had (render/kitchen.js).
    const canvas = h('canvas', { class: 'cook-canvas', role: 'img', 'aria-label': 'The kitchen' });
    let k3 = null;
    let ctx = null;
    try {
      k3 = new Kitchen3D(canvas);
    } catch {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = KITCHEN_W * dpr;
      canvas.height = KITCHEN_H * dpr;
      ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
    }
    els.k3 = k3;
    const say = (text, warn = false) => {
      els.verdict.textContent = text;
      els.verdict.classList.toggle('warn', warn);
    };
    // Where on the food a point on the screen is, in the kitchen's units;
    // and the other way, a place in the kitchen on the screen.
    const at = (e) => {
      if (k3) return k3.toKitchen(e.clientX, e.clientY, c) ?? { x: -1e4, y: -1e4 };
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * KITCHEN_W, y: ((e.clientY - r.top) / r.height) * KITCHEN_H };
    };
    els.screenOf = (x, y) => {
      if (k3) return k3.toScreen(x, y, c);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (x / KITCHEN_W) * r.width, y: r.top + (y / KITCHEN_H) * r.height };
    };
    const inVessel = (p, k = 1) => p && Math.hypot(p.x - VESSEL.x, p.y - VESSEL.y) < VESSEL.r * k;
    const step = () => (c.done ? null : recipe.steps[c.step]);
    // Off the heat: too soon leaves it on, golden or dark finishes the step.
    const takeOut = () => {
      const how = g.cookTakeOut();
      if (how === 'raw') {
        this.sound.play('no');
        say('🙈 Not cooked yet — watch it, and wait a little longer!', true);
      } else if (how === 'golden') {
        this.sound.play('collect');
        say('🌟 Just right!');
      } else if (how === 'dark') {
        this.sound.play('ui');
        say('😅 A little dark, but still yummy!', true);
      }
    };
    const off = h('button', { class: 'big yellow cook-off', type: 'button', hidden: true, onclick: takeOut }, '🧤 Take it off the heat');
    // A drag from the shelf (add, pour): the thing follows your finger, and
    // goes in when let go over the vessel, or pours while held over it.
    let drag = null;
    const shelf = h(
      'div',
      { class: 'cook-shelf', role: 'group', 'aria-label': 'The shelf' },
      c.shelf.map((item, i) => {
        const b = h('button', { class: 'cook-item', type: 'button', 'data-i': i, 'aria-label': item.name }, h('span', { class: 'emoji' }, item.icon), h('span', { class: 'cook-name' }, item.name));
        const pick = () => {
          this.sound.unlock();
          const right = g.cookPick(i);
          if (right === false) {
            this.sound.play('no');
            b.classList.remove('shake');
            void b.offsetWidth;
            b.classList.add('shake');
            clearTimeout(b.shakeTimer);
            b.shakeTimer = setTimeout(() => b.classList.remove('shake'), 900);
            say(`🙈 Not yet! The ${item.name.toLowerCase()} ${item.step < 0 ? 'is not in this recipe' : 'comes later'}.`, true);
          } else if (right) {
            this.sound.play('ui');
            say('');
          }
          return right;
        };
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (!pick()) return;
          const st = step();
          if (st.act === 'add' || st.act === 'pour') {
            drag = { id: e.pointerId, act: st.act };
            b.setPointerCapture?.(e.pointerId);
            view.pos = at(e);
          }
          view.tool = st.act === 'heat' ? null : item.icon;
        });
        b.addEventListener('pointermove', (e) => {
          if (drag?.id === e.pointerId) view.pos = at(e);
        });
        const drop = (e) => {
          if (drag?.id !== e.pointerId) return;
          if (drag.act === 'add' && e.type === 'pointerup' && inVessel(view.pos, 1.15)) {
            this.sound.play('collect');
            view.lastDrop = { ...view.pos };
            g.cookWork(1);
          }
          drag = null;
          view.pour = false;
          view.tool = null;
        };
        b.addEventListener('pointerup', drop);
        b.addEventListener('pointercancel', drop);
        // From the keyboard: picked, and added or poured in one go.
        b.addEventListener('click', (e) => {
          if (e.detail !== 0 || !pick()) return;
          const st = step();
          if (st.act === 'add' || st.act === 'pour') g.cookWork(st.act === 'add' ? 1 : st.n);
        });
        return b;
      }),
    );
    // Hands on the kitchen: stirring, chopping, rubbing, taking it out.
    let last = null;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.unlock();
      const p = at(e);
      view.pos = p;
      const st = step();
      if (!st) return;
      if (c.phase === 'pick') {
        say('👇 First pick what comes next off the shelf!', true);
        return;
      }
      if (st.act === 'heat') {
        if (inVessel(p, 1.4)) takeOut();
        return;
      }
      if (st.act === 'chop') {
        view.down = true;
        if (inVessel(p, 1.5)) {
          this.sound.play('ui');
          g.cookWork(1);
        }
        return;
      }
      if (st.act === 'stir' || st.act === 'rub') {
        view.down = true;
        last = Math.atan2(p.y - VESSEL.y, p.x - VESSEL.x);
        canvas.setPointerCapture?.(e.pointerId);
        rub(p);
      }
    });
    const rub = (p) => {
      const st = step();
      if (st?.act !== 'rub' || !view.points.length) return;
      let fresh = 0;
      view.points.forEach(([x, y], i) => {
        if (!view.covered[i] && Math.hypot(x - p.x, y - p.y) < 20) {
          view.covered[i] = 1;
          fresh++;
        }
      });
      if (fresh) g.cookWork(fresh / view.points.length);
    };
    canvas.addEventListener('pointermove', (e) => {
      const p = at(e);
      view.pos = p;
      const st = step();
      if (!view.down || !st) return;
      if (st.act === 'stir' && inVessel(p, 1.25) && Math.hypot(p.x - VESSEL.x, p.y - VESSEL.y) > 10) {
        const a = Math.atan2(p.y - VESSEL.y, p.x - VESSEL.x);
        let d = a - last;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        last = a;
        view.spin += d;
        g.cookWork(Math.abs(d) / (Math.PI * 2));
      } else if (st.act === 'rub') rub(p);
    });
    const up = () => {
      view.down = false;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !view.down) view.pos = null;
    });
    els.verdict = h('p', { class: 'quiz-verdict cook-verdict', 'aria-live': 'polite' });
    els.steps = h('ol', { class: 'cook-steps' });
    els.shelf = shelf;
    els.off = off;
    els.kitchen = h('div', { class: 'cook-kitchen' }, h('div', { class: 'cook-wrap' }, canvas), off, shelf, els.verdict, els.steps);
    els.box.replaceChildren(els.kitchen);
    // The kitchen's clock: cooking on the heat, pouring, and drawing.
    let then = performance.now();
    const frame = (now) => {
      if (this.cookEls !== els || !els.kitchen.isConnected) return;
      const dt = Math.min(0.1, (now - then) / 1000);
      then = now;
      view.t += dt;
      const st = step();
      if (st && c.phase === 'work' && st.act === 'heat') g.cookHeat(dt);
      view.pour = Boolean(drag && drag.act === 'pour' && inVessel(view.pos, 1.2));
      if (view.pour) g.cookWork(dt);
      if (k3) k3.render(c, view, dt);
      else if (!c.done) drawKitchen(ctx, c, view);
      if (!c.done) {
        const hint = this.cookHint(c, st);
        if (els.status.dataset.k !== hint) {
          els.status.dataset.k = hint;
          els.status.textContent = hint;
        }
        off.hidden = !(st && st.act === 'heat' && c.phase === 'work');
      }
      els.raf = requestAnimationFrame(frame);
    };
    els.raf = requestAnimationFrame(frame);
  }

  // What to do now, over the kitchen.
  cookHint(c, st) {
    const recipe = recipeByKey(c.recipe);
    const where = `Step ${c.step + 1} of ${recipe.steps.length}`;
    if (!st) return '';
    if (c.phase === 'pick') return `${where} · What comes next? Pick it off the shelf 👇`;
    const thing = st.name.toLowerCase();
    if (st.act === 'add') return st.n > 1 ? `Drag the ${thing} into the ${st.vessel}! (${Math.round(c.progress * st.n)} of ${st.n})` : `Drag the ${thing} onto the ${st.vessel}!`;
    if (st.act === 'pour') return `Hold the ${thing} over the ${st.vessel} to pour it in`;
    if (st.act === 'stir') return `Stir round and round in the ${st.vessel}! 🔄`;
    if (st.act === 'chop') return st.n > 1 ? `Tap with the knife to chop! 🔪 (${Math.round(c.progress * st.n)} of ${st.n})` : 'Tap with the knife to cut it in half! 🔪';
    if (st.act === 'rub') return { roll: 'Roll back and forth over the dough to flatten it', sauce: 'Spread the sauce all over the dough', cheese: 'Sprinkle cheese all over the pizza', chips: 'Sprinkle chips on every cookie', wash: 'Rub the vegetables clean under the tap', butter: 'Spread the butter all over the bread' }[st.look];
    const how = doneness(c.heat);
    const golden = st.vessel === 'pot' ? 'just right' : 'golden';
    return how === 'raw' ? `Cooking… take it off when it’s ${golden}!` : how === 'golden' ? `🌟 ${golden[0].toUpperCase() + golden.slice(1)} — take it off now!` : '🔥 It’s been on too long — quick!';
  }

  renderCooking() {
    const g = this.game;
    const c = g?.cooking;
    const els = this.cookEls;
    if (!c || els?.cooking !== c || !this.modalOpen) return;
    const recipe = recipeByKey(c.recipe);
    const total = recipe.steps.length;
    const done = recipe.steps.slice(0, c.step);
    if (c.done) {
      if (els.served) return;
      els.served = true;
      this.sound.play(c.right === total ? 'victory' : 'fanfare');
      els.status.textContent = `Ready! ${c.right} of ${total} steps just right`;
      // The dish stays in the kitchen a moment to be looked at, then its
      // picture goes over what it earned.
      els.view.tool = null;
      els.off.hidden = true;
      els.shelf.hidden = true;
      els.serveTimer = setTimeout(() => this.serveDish(), els.k3 ? 1600 : 0);
      return;
    }
    // A new step: its own places to rub over, and nothing in your hand.
    if (els.step !== c.step) {
      els.step = c.step;
      const view = els.view;
      view.points = rubPoints(c.recipe, c.step);
      view.covered = new Uint8Array(view.points.length);
      view.spin = 0;
      view.tool = null;
      view.down = false;
      els.steps.replaceChildren(...done.map((st) => h('li', {}, `✅ ${st.icon} ${st.text}`)));
    }
    for (const b of els.shelf.children) {
      const item = c.shelf[Number(b.dataset.i)];
      const used = item.step >= 0 && item.step < c.step;
      b.disabled = used;
      b.classList.toggle('used', used);
      b.classList.toggle('on', c.phase === 'work' && item.step === c.step);
    }
  }

  // The dish made: a picture of it as it came out of the kitchen, what it
  // earned, and on to another recipe or done.
  serveDish() {
    const g = this.game;
    const c = g?.cooking;
    const els = this.cookEls;
    if (!c?.done || els?.cooking !== c || !this.modalOpen) return;
    const recipe = recipeByKey(c.recipe);
    const total = recipe.steps.length;
    const done = recipe.steps;
    const photo = els.k3?.snapshot(c, els.view);
    const other = RECIPES.find((r) => r.key !== c.recipe && !g.cookBreak(r.key));
    els.box.replaceChildren(
      photo ? h('img', { class: 'cook-dish cook-photo', src: photo, alt: `Your ${recipe.name}` }) : h('div', { class: 'cook-dish', 'aria-hidden': 'true' }, recipe.icon),
      h('div', { class: `quiz-result${c.right === total ? ' perfect' : ''}` }, `${c.right === total ? '🌟' : '🧑‍🍳'} Your ${recipe.name}${recipe.name.endsWith('s') ? ' are' : ' is'} ready!`),
      h('p', { class: 'quiz-credit' }, c.right === total ? 'Every step just right! ' : 'Yummy! ', `You earned: 🪙 ${c.coins} ${c.coins === 1 ? 'coin' : 'coins'}`, c.xp ? ` and ⭐ ${c.xp} XP` : ''),
      h('ol', { class: 'cook-steps' }, done.map((st) => h('li', {}, `✅ ${st.icon} ${st.text}`))),
      h('p', { class: 'muted' }, `🧽 The ${recipe.name} can be made again after a ${Math.round(COOK_BREAK_MS / 60_000)}-minute wash-up.`),
      other ? h('button', { class: 'big blue', type: 'button', onclick: () => { this.sound.play('ui'); this.closeModal(); this.cookDialog(); } }, h('span', { class: 'emoji' }, '📖'), ' Cook something else') : '',
      h('button', { class: 'big green', type: 'button', onclick: () => this.closeModal() }, 'Done'),
    );
  }

  // The quiz you are taking, in a window: where it has got to, the question
  // being asked with its answers to pick from, and after the last one, what
  // you got and what it earned. Kept up to date as you answer (renderQuiz).
  // A question answered stays up a moment to show which answer was right,
  // until Next goes on to the question after it.
  quizDialog() {
    const g = this.game;
    const q = g?.quiz;
    if (!q) return;
    const def = QUIZ_LEVELS[q.level];
    this.quizEls = null;
    this.quizAt = 0;
    this.openModal(
      (root) => {
        const status = h('div', { class: 'quiz-status' });
        const box = h('div', { class: 'quiz-box' });
        this.quizEls = { quiz: q, status, box };
        const key = q.keyQuiz;
        root.append(
          h('h2', {}, key ? (key.gold ? '👑 Golden key quiz' : '🔑 Key quiz') : `${def.icon} ${def.name}`),
          key ? h('p', { class: 'muted' }, `${def.icon} ${def.name} · one question, one try: get it right for ${key.gold ? 'a golden key' : 'a key'}!`) : '',
          status,
          box,
        );
      },
      {
        narrow: true,
        onClose: () => {
          this.quizEls = null;
          // Another quiz taken over this window (startClass from its results)
          // must not be closed with the window it took over.
          if (g.quiz === q) g.closeQuiz();
        },
      },
    );
    this.renderQuiz();
  }

  // The quiz's window, as it changes: the question and its answers (the one
  // you picked, which was right, and which was not), or the results and what
  // they earned, with the other quiz there to take if it is still to do.
  renderQuiz() {
    const g = this.game;
    const q = g?.quiz;
    const els = this.quizEls;
    if (!q || els?.quiz !== q || !this.modalOpen) return;
    const total = q.questions.length;
    if (q.done && !els.done) {
      els.done = true;
      this.sound.play(q.right === total ? 'victory' : 'fanfare');
    }
    const i = Math.min(this.quizAt, q.picks.length);
    const status = q.done && this.quizAt >= total ? `You got ${q.right} of ${total} right!` : total === 1 ? 'Pick the right answer' : `Question ${i + 1} of ${total} · ${q.right} right`;
    if (els.status.dataset.k !== status) {
      els.status.dataset.k = status;
      els.status.textContent = status;
    }
    // All answered, and past the last one's answer: the results.
    if (q.done && this.quizAt >= total && q.keyQuiz) {
      this.keyQuizResult(q);
      return;
    }
    if (q.done && this.quizAt >= total) {
      const perfect = q.right === total;
      const coins = q.coins ?? quizCoins(q.right, q.level);
      // The next class along that you can take now (Year 3 after Year 2,
      // say), round to the first after the last.
      const order = Object.values(QUIZ_LEVELS);
      const at = order.findIndex((l) => l.key === q.level);
      const other = q.school ? [...order.slice(at + 1), ...order.slice(0, at)].find((l) => !g.classBreak(l.key) && g.quizLeft(l.key) > 0) : null;
      const allLearnt = !g.quizLeft(q.level);
      els.box.replaceChildren(
        h('div', { class: `quiz-result${perfect ? ' perfect' : ''}` }, `${perfect ? '💯' : '🎓'} ${q.right} of ${total} right`),
        h(
          'p',
          { class: 'quiz-credit' },
          perfect ? (total === 1 ? 'Right! ' : 'Perfect, every one right! ') : q.right ? 'Well done! ' : '',
          `You earned: 🪙 ${coins} ${coins === 1 ? 'coin' : 'coins'}`, q.xp ? ` and ⭐ ${q.xp} XP` : '',
        ),
        allLearnt
          ? h('p', { class: 'quiz-learnt' }, `🏅 You have learnt every ${QUIZ_LEVELS[q.level].name} question!`)
          : q.school
            ? h('p', { class: 'muted' }, `🔔 The next ${QUIZ_LEVELS[q.level].name} class is after a ${Math.round(CLASS_BREAK_MS / 60_000)}-minute break.`)
            : '',
        other ? h('button', { class: `big ${other.color}`, type: 'button', onclick: () => { this.sound.play('ui'); g.startClass(other.key); } }, h('span', { class: 'emoji' }, other.icon), ` The ${other.name} class`) : '',
        h('button', { class: 'big green', type: 'button', onclick: () => this.closeModal() }, 'Done'),
      );
      return;
    }
    // The question being asked, or the one just answered, its answers marked.
    const ask = q.questions[i];
    const answered = this.quizAt < q.picks.length;
    const answers = h(
      'div',
      { class: `quiz-answers${ask.pic && ask.choices.every((c) => c.length <= 4) ? ' tiles' : ''}`, role: 'group', 'aria-label': 'Answers' },
      ask.choices.map((choice, at) =>
        h(
          'button',
          {
            class: `quiz-answer${answered ? (at === ask.answer ? ' right' : at === q.picks[this.quizAt] ? ' wrong' : ' dim') : ''}`,
            type: 'button',
            disabled: answered,
            onclick: () => {
              this.sound.unlock();
              const right = g.quizAnswer(at);
              if (right === true) this.sound.play('collect');
              else if (right === false) this.sound.play('no');
            },
          },
          choice,
        ),
      ),
    );
    const word = ask.word && `${ask.word.emoji ? `${ask.word.emoji} ` : ''}${ask.word.word}`;
    els.box.replaceChildren(
      word ? h('div', { class: 'quiz-word' }, answered ? `${word} = ${ask.word.ko}` : word) : '',
      h('div', { class: 'quiz-question' }, ask.q),
      ask.code ? h('pre', { class: 'quiz-code', 'aria-label': 'Program' }, h('code', {}, ask.code)) : '',
      ask.fen ? this.chessBoard(ask.fen) : '',
      ask.pic ? this.quizPic(ask.pic) : '',
      answers,
      answered ? h('p', { class: 'quiz-verdict' }, q.picks[this.quizAt] === ask.answer ? '✅ Yes, that’s the one!' : '❌ Not this one — the right answer is the one outlined green.') : '',
      answered && ask.learnt ? h('p', { class: 'quiz-learnt' }, `🏅 Learnt! Right ${LEARNT_AFTER} times in a row, so this question won’t come again.`) : '',
      answered
        ? h('button', { class: 'big green', type: 'button', onclick: () => { this.sound.play('ui'); this.quizAt++; this.renderQuiz(); } }, this.quizAt === total - 1 ? 'How you did ▶' : 'Next ▶')
        : '',
    );
  }

  // ------------------------------------------------ treasure chests

  // What earns a key quiz on this chapter of the isle: a camp freed, or on one
  // told another way, one of whatever that is told in. { how, did, again }.
  keyWords() {
    const g = this.game;
    if (g?.nod) return { how: 'Be there as a nightmare is over', did: 'A nightmare is over, and you were there!', again: 'See off another nightmare' };
    if (g?.book) return { how: 'Be there as a bookmark lights up', did: 'A page of the story is done, and you were there!', again: 'Get to the next bookmark' };
    if (g?.gig) return { how: 'Help play a song right', did: 'You helped play a song right!', again: 'Play the next song' };
    if (g?.adventure?.battles) return { how: 'Help win a battle', did: 'You helped win a battle!', again: 'Win another battle' };
    if (g?.adventure?.quests) return { how: 'Help beat a challenge', did: 'You helped beat a challenge!', again: 'Beat another challenge' };
    return { how: 'Help free a camp', did: 'You helped free a camp!', again: 'Free another camp' };
  }

  // A locked treasure chest on Adventure Isle without the key it takes
  // (game.js useChest, shared/treasure.js): how to earn one, and the key
  // quiz waiting for you, if there is one.
  chestDialog() {
    const g = this.game;
    const t = g?.chestAt;
    if (!t) return;
    const offer = g.keyOffers[0];
    const { keys, gkeys } = g.profile.data;
    const have = [keys ? `🔑 ${keys} ${keys === 1 ? 'key' : 'keys'}` : '', gkeys ? `👑 ${gkeys} golden ${gkeys === 1 ? 'key' : 'keys'}` : ''].filter(Boolean).join(' and ');
    this.openModal(
      (root) => {
        root.append(
          h('div', { class: 'chest-pic chest-locked', 'aria-hidden': 'true' }, t.gold ? '👑🔒' : '🧰🔒'),
          h('h2', {}, t.gold ? '🔒 The golden chest!' : '🔒 A treasure chest!'),
          h('p', {}, t.gold ? 'It is locked, and only a 👑 golden key opens it. Win a whole stage with your friends, then answer its quiz right for a golden key.' : `It is locked, and it takes a 🔑 key. ${this.keyWords().how}, then answer its quiz right for a key.`),
          t.gold ? soulChestLine(this, g) : '',
          have ? h('p', { class: 'muted' }, `You have ${have}${t.gold ? '' : gkeys && !keys ? ' — a golden key only opens the golden chest' : ''}.`) : '',
          offer ? h('button', { class: 'big yellow', type: 'button', onclick: () => { this.sound.play('ui'); this.keyQuizDialog(); } }, h('span', { class: 'emoji' }, offer.gold ? '👑' : '🔑'), offer.gold ? ' Take your golden key quiz' : ' Take your key quiz') : '',
          h('button', { class: 'big green', type: 'button', onclick: () => this.closeModal() }, 'OK'),
        );
      },
      { narrow: true },
    );
  }

  // The key quizzes waiting (game.js keyOffers): the 🔑 button over the
  // hotbar while there are any, and the first one's window coming up by
  // itself once it is due (never over a window already open: the button
  // waits).
  keyOfferNews() {
    const g = this.game;
    const offer = g?.keyOffers[0];
    const el = $('key-quiz');
    const show = !!offer?.told && !!g.shared;
    el.hidden = !show;
    if (!show) return;
    el.classList.toggle('gold', offer.gold);
    const n = g.keyOffers.filter((o) => o.told).length;
    el.replaceChildren(h('span', { class: 'emoji' }, offer.gold ? '👑' : '🔑'), offer.gold ? ' Golden key quiz!' : n > 1 ? ` Key quiz! (${n})` : ' Key quiz!');
    // (Playing by itself, the window waits behind the button.)
    if (!offer.shown && !this.modalOpen && !this.pilot?.on) {
      offer.shown = true;
      this.keyQuizDialog();
    }
  }

  // The key quiz waiting first: pick its level, then answer its one
  // question right for a key (a golden key after a stage won). One try: the
  // question stays the one picked, and answered, right or not, the try is
  // used; picked already, it goes straight back to that question.
  keyQuizDialog() {
    const g = this.game;
    const offer = g?.keyOffers[0];
    if (!offer) return;
    offer.shown = true;
    if (offer.quiz) {
      if (this.modalOpen) this.closeModal();
      g.startKeyQuiz(offer.quiz.level);
      return;
    }
    this.openModal(
      (root) => {
        const { list, update } = this.quizPicker({ state: (l) => this.quizState(g.quizBook.pages, l), pick: (key) => g.startKeyQuiz(key) });
        // Come from the keeper, say, or filed in on another of your devices.
        this.quizBookChanged = update;
        root.append(
          h('div', { class: 'chest-pic', 'aria-hidden': 'true' }, offer.gold ? '👑' : '🔑'),
          h('h2', {}, offer.gold ? '👑 A golden key quiz!' : '🔑 A key quiz!'),
          h('p', {}, offer.gold ? 'You helped win the whole stage! Pick the level of your quiz: get its one question right for a golden key, which opens the golden chest — and in the first you open on each island there is a part of a soul weapon!' : `${this.keyWords().did} Pick the level of your quiz: get its one question right for a key to a treasure chest.`),
          h('p', { class: 'muted' }, 'One quiz, one try, so pick well and think carefully!'),
          list,
        );
      },
      { narrow: true, onClose: () => (this.quizBookChanged = null) },
    );
  }

  // A key quiz answered: its key, or not this time; and the next key quiz
  // if another is waiting. (A golden key is shown over the whole screen.)
  keyQuizResult(q) {
    const g = this.game;
    const els = this.quizEls;
    const gold = q.keyQuiz.gold;
    const next = g.keyOffers.find((o) => o.told);
    const more = next ? h('button', { class: 'big yellow', type: 'button', onclick: () => { this.sound.play('ui'); this.closeModal(); this.keyQuizDialog(); } }, h('span', { class: 'emoji' }, next.gold ? '👑' : '🔑'), ' Next key quiz') : '';
    const done = h('button', { class: 'big green', type: 'button', onclick: () => this.closeModal() }, 'Done');
    if (!q.key) {
      els.box.replaceChildren(h('div', { class: 'quiz-result' }, '🔒 No key this time'), h('p', { class: 'quiz-credit' }, gold ? 'Not quite! Win another stage for another golden key quiz.' : `Not quite! ${this.keyWords().again} for another try.`), more, done);
      return;
    }
    // A golden key: over the whole screen (ui-prizes.js).
    if (gold) {
      this.closeModal();
      goldKeyShow(this, { have: g.profile.data.gkeys, next: next ? () => this.keyQuizDialog() : null, nextGold: Boolean(next?.gold) });
      return;
    }
    const n = g.profile.data.keys;
    els.box.replaceChildren(
      h('div', { class: 'quiz-result perfect' }, '🔑 You earned a key!'),
      h('p', { class: 'quiz-credit' }, `Right! You have 🔑 ${n} ${n === 1 ? 'key' : 'keys'} now. Find a treasure chest ${g.nod ? 'in the dream' : 'on the isle'} and open it!`),
      more,
      done,
    );
  }

  // What was in a chest you opened (game.js chestNews), springing up in
  // the middle of the screen a few seconds: coins counting up, an HP potion
  // and a diamond popping in after them.
  treasurePop(got) {
    const el = $('treasure-pop');
    clearTimeout(this.treasureTimer);
    const coins = h('span', {}, '+0');
    const things = [h('div', { class: 'tp-thing' }, h('span', { class: 'emoji' }, '🪙'), coins)];
    if (got.potion) things.push(h('div', { class: 'tp-thing', style: 'animation-delay:0.35s' }, h('span', { class: 'emoji' }, '🧪'), h('span', {}, '+1')));
    if (got.diamond) things.push(h('div', { class: 'tp-thing', style: `animation-delay:${got.potion ? 0.6 : 0.35}s` }, h('span', { class: 'emoji' }, '💎'), h('span', {}, '+1')));
    el.className = `treasure-pop${got.gold ? ' gold' : ''}`;
    el.replaceChildren(h('div', { class: 'rays' }), h('div', { class: 'tp-card' }, h('div', { class: 'tp-title' }, got.gold ? '👑 Golden treasure!' : '💰 Treasure!'), h('div', { class: 'tp-things' }, things)));
    el.hidden = false;
    const t0 = performance.now();
    const count = () => {
      const k = Math.min(1, (performance.now() - t0) / 900);
      coins.textContent = `+${Math.round(got.coins * (1 - (1 - k) ** 3))}`;
      if (k < 1 && !el.hidden) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    this.toast(got.gold ? '👑' : '💰', `You opened the ${got.gold ? 'golden chest' : 'treasure chest'}: 🪙 ${got.coins} coins${got.potion ? ' and a 🧪 HP potion' : ''}${got.diamond ? ' and a 💎 diamond' : ''}!`);
    this.treasureTimer = setTimeout(() => {
      el.classList.add('going');
      this.treasureTimer = setTimeout(() => (el.hidden = true), 400);
    }, 3200);
  }

  // A Chess Olympiad position (quiz.js fen) as a board, White at the
  // bottom: light and dark squares, the pieces, the files and ranks named
  // round it so a move can be read off it, and how moves are written.
  chessBoard(fen) {
    const GLYPHS = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟\uFE0E' };
    const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
    const cells = [];
    const said = [];
    fen
      .split(' ')[0]
      .split('/')
      .forEach((row, r) => {
        cells.push(h('span', { class: 'cb-rank' }, String(8 - r)));
        let f = 0;
        for (const ch of row) {
          const empty = /\d/.test(ch) ? Number(ch) : 0;
          for (let i = 0; i < (empty || 1); i++, f++) {
            const piece = empty ? '' : ch;
            const white = piece && piece === piece.toUpperCase();
            if (piece) said.push(`${white ? 'white' : 'black'} ${NAMES[piece.toLowerCase()]} ${'abcdefgh'[f]}${8 - r}`);
            cells.push(h('span', { class: `cb-sq ${(r + f) % 2 ? 'dark' : 'light'}` }, piece ? h('span', { class: `cb-piece ${white ? 'white' : 'black'}` }, GLYPHS[piece.toLowerCase()]) : ''));
          }
        }
      });
    cells.push(h('span'), ...[...'abcdefgh'].map((file) => h('span', { class: 'cb-file' }, file)));
    return h(
      'div',
      { class: 'chess' },
      h('div', { class: 'chess-board', role: 'img', 'aria-label': `Chess board: ${said.join(', ')}` }, cells),
      h('p', { class: 'chess-key muted' }, 'K king · Q queen · R rook · B bishop · N knight · a pawn has no letter · x takes · =Q becomes a queen'),
    );
  }

  // A quiz question's picture (quiz.js): its rows of tiles in a grid, · an
  // empty tile, | a mirror line and ❓ the tile to work out, ringed.
  quizPic(rows) {
    const tiles = rows.map((row) => row.split(' ').filter(Boolean));
    const cols = Math.max(...tiles.map((row) => row.length));
    return h(
      'div',
      { class: `quiz-pic${tiles.length === 1 && cols === 1 ? ' one' : ''}`, role: 'img', 'aria-label': rows.join(' / '), style: `grid-template-columns: repeat(${cols}, auto)` },
      tiles.flatMap((row) =>
        Array.from({ length: cols }, (_, at) => {
          const t = row[at] ?? '·';
          return h('span', { class: t === '·' ? 'gap' : t === '|' ? 'mirror' : t === '❓' ? 'ask' : /^[\p{N}+=−×]+$/u.test(t) ? 'sign' : '' }, t === '·' || t === '|' ? '' : t);
        }),
      ),
    );
  }

  // On a tower defense island: Build, beside the pad you stand by (Bigger,
  // for a tower there, with its cost in bricks), or by none, Start, while
  // the next wave waits.
  defendButton(g, r) {
    const el = $('defend');
    const t = g.defendTarget();
    if (!t || this.modalOpen || (t.pad && !t.cost)) {
      el.hidden = true;
      return;
    }
    const d = g.defense;
    const touch = this.input.touchMode;
    const label = t.start ? `🌊 Start wave ${d.wave}` : t.pad.level ? `⬆️ Bigger · 🧱 ${t.cost}` : `🗼 Build · 🧱 ${t.cost}`;
    const key = `${label}|${touch}|${d.bricks >= (t.cost ?? 0)}`;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren(label, touch ? '' : h('kbd', {}, 'V'));
      el.setAttribute('aria-label', t.start ? `Start wave ${d.wave}` : `${t.pad.level ? 'Make the tower bigger' : 'Build a tower'} for ${t.cost} bricks`);
      el.classList.toggle('short', !t.start && d.bricks < t.cost);
    }
    const w = r.canvas.clientWidth;
    const hgt = r.canvas.clientHeight;
    const width = el.offsetWidth || 170;
    const scr = t.pad ? r.project(t.pad.x, t.pad.y + 1.2, t.pad.z) : null;
    const x = scr?.visible ? scr.x : w / 2;
    const y = scr?.visible ? scr.y : hgt - 170;
    el.style.transform = `translate(${Math.min(w - 16 - width / 2, Math.max(16 + width / 2, x))}px, ${Math.min(hgt - 150, Math.max(200, y))}px) translate(-50%, -100%)`;
    el.hidden = false;
  }

  // On Adventure Isle: over each camp near you, how its flag is going (or
  // what to do there), and over the lair's boss (the chapter's), its hearts
  // (or its bubble); over any other monster, its hearts.
  // A boss saying something (boss-voice.js speaking): its words in a speech
  // bubble over its head, over its name tag, its name on the bubble in its
  // own colour, following it about as the tags do, and over anything else
  // being told. Its head off the top of the screen, the bubble stays just in
  // it, over the boss; the boss behind you, at the top.
  bossBubble(g, r) {
    const s = speaking(g);
    const key = s ? `${s.who}|${s.when}|${s.start}` : '';
    if (this.bossSpeech?.dataset.key !== key) {
      this.bossSpeech?.remove();
      this.bossSpeech = null;
      if (!s) return;
      const el = h('div', { class: 'boss-bubble', style: `--who:${s.color}`, 'data-who': s.who }, h('div', { class: 'bubble boss' }, h('span', { class: 'speaker' }, `${s.icon} ${s.name}`), h('span', { class: 'said' }, s.text)));
      el.dataset.key = key;
      // (Over everything else told just then: its own layer, over the toasts.)
      document.body.append(el);
      this.bossSpeech = el;
    }
    if (!s) return;
    const el = this.bossSpeech;
    const w = r.canvas.clientWidth;
    const ht = r.canvas.clientHeight;
    // (In front of the camera, its head on the screen or just off it: kept on
    // the screen, over where it is. Behind you: at the top.)
    const cam = r.camera;
    const ahead = s.p && cam.getWorldDirection(new cam.position.constructor()).dot(new cam.position.constructor(s.p.x, s.p.y, s.p.z).sub(cam.position)) > 0;
    const scr = ahead ? r.project(s.p.x, s.p.y, s.p.z) : null;
    const on = Boolean(scr) && scr.x > 0 && scr.x < w && scr.y > 0 && scr.y < ht;
    // (Never up under the top bar; and Santa Claus's under what is being told
    // too, as that is most often what he does.)
    const told = s.who === 'santa' && $('toasts').childElementCount ? $('toasts').getBoundingClientRect().bottom + 8 : 0;
    const top = el.firstElementChild.offsetHeight + 52 + Math.max(74, told);
    // (Nor off either side: all of it stays on a phone held upright too.)
    const side = Math.min(w / 2, Math.max(w * 0.16, el.offsetWidth / 2 + 8));
    el.classList.toggle('edge', !on);
    el.style.transform = scr ? `translate(${Math.max(side, Math.min(w - side, scr.x))}px, ${Math.max(top, Math.min(ht - 90, scr.y))}px) translate(-50%, calc(-100% - 52px))` : `translate(${w / 2}px, ${Math.max(96, told + 14)}px) translate(-50%, 0)`;
  }

  adventureTags(g, r) {
    const seen = new Set();
    const adv = g.adventure;
    const me = g.me?.body;
    const tag = (key, x, y, z, state, build, kind = '', onClick = null) => {
      const scr = r.project(x, y, z);
      if (!scr.visible) return;
      seen.add(key);
      let el = this.advTags.get(key);
      if (!el) {
        el = h('div', { class: `adv-tag ${kind}`.trim() });
        if (onClick) el.onclick = () => { this.sound.unlock(); onClick(); };
        this.advTags.set(key, el);
        $('overlays').append(el);
      }
      if (el.dataset.key !== state) {
        el.dataset.key = state;
        el.replaceChildren(...build());
      }
      el.style.transform = `translate(${scr.x}px, ${scr.y}px) translate(-50%, -100%)`;
    };
    const bar = (share, kind) => h('div', { class: `bar ${kind}` }, h('span', { style: `width:${Math.round(share * 100)}%` }));
    // On a tower defense island: over the Star Stone its hearts, over the
    // gate what it is, and over each pad near you what it holds.
    const def = g.defense;
    if (def && me) {
      const s = def.stone;
      if (Math.hypot(s.x - me.x, s.z - me.z) < 50) {
        tag('stone', s.x, s.y + 4.4, s.z, `${def.hearts}|${def.max}`, () => [h('div', { class: 'label' }, `🌟 Star Stone · ${def.hearts}`), bar(def.hearts / Math.max(1, def.max), 'stone')]);
      }
      const gt = def.gate;
      if (def.state !== 'won' && Math.hypot(gt.x - me.x, gt.z - me.z) < 50) tag('gate', gt.x, gt.y + 7.4, gt.z, 'gate', () => [h('div', { class: 'label' }, '👾 Monster gate')]);
      for (const p of def.pads) {
        if (Math.hypot(p.x - me.x, p.z - me.z) > 24) continue;
        const top = p.level ? towerTop(p, p.level).y + 1.1 : p.y + 1;
        const label = p.level ? `🗼 ${'★'.repeat(p.level)}` : '🧱 Tower pad';
        tag(`pad-${p.id}`, p.x, top, p.z, label, () => [h('div', { class: 'label' }, label)]);
      }
    }
    // Santa Claus standing there with a present for you (santa-view.js).
    const santa = me ? g.santa.tag() : null;
    if (santa && Math.hypot(santa.x - me.x, santa.z - me.z) < 40) {
      const label = `🎅 Santa Claus${santa.waiting ? ' · 🎁 for you!' : ''}`;
      tag('santa', santa.x, santa.y, santa.z, label, () => [h('div', { class: 'label' }, label)], 'santa');
    }
    if (adv && me && !adv.won) {
      for (const c of adv.camps.values()) {
        if (c.freed || !c.flag) continue;
        const far = Math.hypot(c.x - me.x, c.z - me.z);
        if (far > 40) continue;
        const p = c.flag.group.position;
        const pct = Math.floor(c.progress * 100);
        let label;
        if (c.kind === 'castle') label = adv.shield ? '🫧 Free every camp first!' : `${g.bossInfo().icon} Pop ${g.bossInfo().name}!`;
        else if (c.friends && c.guarded) label = '👾 Pop the monsters first!';
        else if (c.friends) label = `🚩 ${pct}%${c.friends > 1 ? ` · ${c.friends} friends` : ''}`;
        else if (far < c.r + 3) label = '🚩 Stand by the flag!';
        else label = `🚩 ${g.campLabel(c)}`;
        // Over the heads of friends standing by it.
        tag(`camp-${c.id}`, p.x, p.y + 2.8, p.z, `${label}|${pct}`, () => [h('div', { class: 'label' }, label), c.kind === 'camp' && pct > 0 ? bar(c.progress, 'flag') : '']);
      }
      const king = [...g.monsters.values()].find((e) => isBoss(e.kind));
      const p = king?.model.group.position;
      if (p && adv.king && Math.hypot(p.x - me.x, p.z - me.z) < 45) {
        const { hearts, max } = adv.king;
        const boss = g.bossInfo();
        const label = `${boss.icon} ${boss.name}${adv.shield ? ' 🫧' : ''}`;
        tag('king', p.x, p.y + (king.model.height ?? 1.8) + 1.1, p.z, `${hearts}|${max}|${label}`, () => [h('div', { class: 'label' }, label), adv.shield ? '' : bar(hearts / Math.max(1, max), 'king')]);
      }
    }
    // Jinx's challenges (the fourth episode): over each, from anywhere on
    // the island, its name and how it goes; near you, over its monkey, its
    // lost animals, its bonfires and Jinx (isle-quests-view.js questTags).
    if (adv?.quests && me) {
      for (const t of questTags(g, me)) tag(t.key, t.x, t.y, t.z, `${t.label}|${t.share === null ? '' : Math.round(t.share * 20)}`, () => [h('div', { class: 'label' }, t.label), t.share === null ? '' : bar(t.share, 'flag')], 'quest');
    }
    // Toon Isle's battles (the fifth episode), each once it is found: its
    // name and how it goes; a hunt's over its Big Bad (isle-battles-view.js).
    if (adv?.battles && me) {
      for (const t of battleTags(g, me)) tag(t.key, t.x, t.y, t.z, `${t.label}|${t.share === null ? '' : Math.round(t.share * 20)}`, () => [h('div', { class: 'label' }, t.label), t.share === null ? '' : bar(t.share, 'flag')], 'quest');
    }
    // The Land of Nod (the sixth episode): its frights' hearts and whether
    // their guard is up, what waits where, and the boss (nod/fight.js tags).
    if (g.nod && adv && !adv.won) {
      for (const t of g.nod.tags()) tag(t.key, t.x, t.y, t.z, `${t.label}|${t.share === null ? '' : Math.round(t.share * 24)}|${t.kind}`, () => [h('div', { class: `label ${t.kind}` }, t.label), t.share === null ? '' : bar(t.share, 'king')], t.kind === 'quest' ? 'quest' : 'fright');
    }
    // A story of the Storybook's boss (the seventh episode): its name and hearts.
    if (g.book && adv && !adv.won) {
      for (const t of g.book.tags()) tag(t.key, t.x, t.y, t.z, `${t.label}|${Math.round(t.share * 24)}`, () => [h('div', { class: 'label boss' }, t.label), bar(t.share, 'king')], 'fright');
    }
    // Over a wild dragon near you (dragon.js), its name and the hearts it has left.
    if (me) {
      for (const c of g.critters.values()) {
        const f = c.fight;
        if (c.type !== 'dragon' || !f || f.mood === 'tame') continue;
        const p = c.model.group.position;
        if (Math.hypot(p.x - me.x, p.z - me.z) > 40) continue;
        const label = `🐲 ${c.name || 'Dragon'}${f.mood === 'asleep' ? ' 💤' : ''} · wild`;
        tag(`dragon-${c.id}`, p.x, p.y + c.model.height + 0.6, p.z, `${label}|${f.hearts}|${f.max}`, () => [h('div', { class: 'label' }, label), bar(f.hearts / Math.max(1, f.max), 'king')]);
      }
    }
    // Over every other monster near you, a bar of the hearts it has left.
    if (me) {
      for (const e of g.monsters.values()) {
        if (adv && isBoss(e.kind)) continue;
        const p = e.model.group.position;
        if (Math.hypot(p.x - me.x, p.z - me.z) > 30) continue;
        const max = Math.max(1, e.max ?? 1);
        const hearts = Math.max(0, Math.min(max, e.hearts ?? max));
        // (A Mimic not found out yet: only a treasure chest, with no bar over it.)
        if (isMimic(e.kind) && hearts === max && e.snaps.at(-1)?.state === 'idle') continue;
        const top = isBoss(e.kind) ? (e.model.height ?? 1.8) + 1.1 : isBeast(e.kind) ? e.model.height + 0.3 : bodyOf(e.kind).height + 0.3;
        // Hearts just lost stay on the bar in white a moment, and drain away.
        tag(`mon-${e.id}`, p.x, p.y + top, p.z, `${hearts}|${max}`, () => {
          const was = Math.min(max, e.barWas ?? hearts);
          e.barWas = hearts;
          const left = Math.round((hearts / max) * 100);
          if (was <= hearts) return [bar(hearts / max, 'monster')];
          return [h('div', { class: 'bar monster hit' }, h('i', { style: `left:${left}%;width:${Math.round(((was - hearts) / max) * 100)}%` }), h('span', { style: `width:${left}%` }))];
        }, 'mon');
      }
    }
    // Over each bridge gate near you (shared/bridges.js), the island it
    // leads to.
    if (me && !g.watching) {
      for (const b of g.bridges) {
        if (Math.hypot(b.x + 0.5 - me.x, b.z + 0.5 - me.z) > 40) continue;
        const label = `🌉 ${b.to.name}`;
        // (Over a sea bridge's arch, higher: it is taller than a gate.)
        const high = isSeaArch(g.world.get(b.x, b.y, b.z)) ? 4.6 : 2.6;
        tag(`bridge-${b.x},${b.y},${b.z}`, b.x + 0.5, b.y + high, b.z + 0.5, label, () => [h('div', { class: 'label', lang: langOf(b.to.name) || undefined }, label)], 'bridge');
      }
      // And over each sea bridge's middle, out at sea, where its half meets
      // the far island's (shared/sea-bridges.js).
      for (const lane of g.world.lanes) {
        const at = laneSpot(lane, g.world, SPAN);
        if (Math.hypot(at.x - me.x, at.z - me.z) > 70) continue;
        const label = `🌊 ${lane.to.name}`;
        tag(`sea-${lane.x},${lane.y},${lane.z}`, at.x, floorAt(lane, SPAN) + 4.2, at.z, label, () => [h('div', { class: 'label', lang: langOf(lane.to.name) || undefined }, label)], 'bridge');
      }
    }
    for (const [key, el] of this.advTags) {
      if (seen.has(key)) continue;
      el.remove();
      this.advTags.delete(key);
    }
  }

  // Name tags and speech bubbles follow everyone around; the maps keep up.
  // The bop button, on touch screens while a monster is about, showing the
  // toy weapon in your hand (or a fist). Another weapon goes into your hand
  // from the 🎒 backpack (or N), not a button of its own: one by the touch
  // buttons only got in the way. (Except one you aim yourself: aimedButton.)
  attackButton() {
    const g = this.game;
    const me = g.me?.body;
    const el = $('btn-attack');
    const close = (m, far = ATTACK_SHOW) => Math.hypot(m.x - me.x, m.y - me.y, m.z - me.z) < far;
    // A monster about shows the bop button — on foot, or on a dragon's back,
    // where it breathes fire at them (game.js breath). A wild dragon near
    // shows it too, but only on foot: from a tame dragon's back there is no
    // bopping dragons.
    // (An aimed weapon in hand reaches as far as it fires.)
    const aimed = wornWeapon(this.profile.data.gear)?.aim;
    const monsterNear = Boolean(me) && (!g.riding || g.riding.type === 'dragon') && [...g.monsters.values()].some(({ model: { group: { position: m } } }) => close(m, aimed && !g.riding ? Math.max(ATTACK_SHOW, aimed.range) : ATTACK_SHOW));
    const wildNear = Boolean(me) && !g.riding && [...g.critters.values()].some((c) => c.type === 'dragon' && c.fight && c.fight.mood !== 'tame' && close(c.model.group.position, ATTACK_SHOW + 6));
    // So does a door just ahead, on foot, for a swing to open or shut it.
    const doorNear = Boolean(me) && !g.riding && !g.aboard && !g.seat && Boolean(g.doorAhead());
    const near = monsterNear || wildNear || doorNear || Boolean(g.nod) || Boolean(g.book);
    if (el.hidden === near) el.hidden = !near;
    // (In the Land of Nod, down is a roll.)
    const down = $('btn-down');
    const face = g.nod ? '💨' : '⬇️';
    if (down.textContent !== face) {
      down.textContent = face;
      down.setAttribute('aria-label', g.nod ? 'Roll' : 'Go down');
    }
    const icon = wornWeapon(this.profile.data.gear)?.icon ?? '👊';
    if (el.textContent !== icon) el.textContent = icon;
  }

  // The 🎯 button, on touch screens under the bop button: a weapon you aim
  // yourself into your hand, or the one you had back (game.js swapAimed), as
  // O does on a keyboard; it shows the one it puts in your hand. Only while a
  // monster is as near as that weapon fires, and where it fires (on foot, on
  // an island).
  aimedButton() {
    const g = this.game;
    const p = this.profile;
    const el = $('btn-aimed');
    const me = g.me?.body;
    const held = wornWeapon(p.data.gear);
    const aimed = isAimed(held) ? held : p.aimedSpare;
    const can = Boolean(me && aimed) && !g.riding && !g.aboard && !g.nod && !g.book && !g.gig;
    const near = can && [...g.monsters.values()].some(({ model: { group: { position: m } } }) => Math.hypot(m.x - me.x, m.y - me.y, m.z - me.z) < aimed.aim.range);
    if (el.hidden === near) el.hidden = !near;
    if (!near) return;
    const to = isAimed(held) ? p.aimedBack : aimed;
    const icon = to?.icon ?? '👊';
    if (el.textContent === icon) return;
    el.textContent = icon;
    el.setAttribute('aria-label', to ? to.name : 'Fists');
  }

  frame(dt) {
    const g = this.game;
    if (!g?.world) return;
    this.minimap.frame(dt);
    reindeerNews(this);
    this.attackButton();
    this.aimedButton();
    const r = g.renderer;
    const seen = new Set();
    const me = g.me?.body;
    for (const p of g.players.values()) {
      if (!p.avatar) continue;
      const pos = p.avatar.root.position;
      const far = me ? Math.hypot(pos.x - me.x, pos.z - me.z) : 0;
      // Not for a friend hiding from you at hide and seek, seen through walls.
      const showName = p.id !== g.pid && far < 45 && !g.hiddenFromMe(p.id);
      if (!showName && !p.bubble) continue;
      // (Up is not always up: in the Land of Nod.)
      const top = g.nod ? g.nod.over(p, 1.72 + p.avatar.tall) : { x: pos.x, y: pos.y + 1.72 + p.avatar.tall, z: pos.z };
      const scr = r.project(top.x, top.y, top.z);
      if (!scr.visible) continue;
      seen.add(p.id);
      let tag = this.tags.get(p.id);
      if (!tag) {
        tag = h('div', { class: 'tag' });
        this.tags.set(p.id, tag);
        $('overlays').append(tag);
      }
      const key = `${p.name}|${p.bubble?.text ?? ''}|${showName}|${p.id === g.host}|${p.look.level ?? 0}`;
      if (tag.dataset.key !== key) {
        tag.dataset.key = key;
        tag.style.setProperty('--c', shirtColor(p.look.shirt));
        tag.replaceChildren(
          p.bubble ? h('div', { class: `bubble${p.bubble.sticker ? ' sticker' : ''}`, lang: langOf(p.bubble.text) || undefined }, p.bubble.text) : '',
          showName ? h('div', { class: 'name' }, levelTag(p.look), p.name, p.id === g.host ? ' 🏝️' : '') : '',
        );
      }
      tag.style.transform = `translate(${scr.x}px, ${scr.y}px) translate(-50%, -100%)`;
      tag.at = { x: scr.x, y: scr.y, bubble: Boolean(p.bubble) };
    }
    // A pet's speech bubble (a parrot repeating what you said), over its head
    // wherever it has got to; the same tags again, a little smaller. One
    // perched on its owner's head would cover the owner's own bubble, so it
    // goes up above it.
    for (const [pid, pet] of g.pets) {
      if (!pet.bubble || !pet.model.group.visible || g.hiddenFromMe(pid)) continue;
      const pos = pet.model.group.position;
      const scr = r.project(pos.x, pos.y + pet.model.height + 0.25, pos.z);
      if (!scr.visible) continue;
      seen.add(`pet${pid}`);
      let tag = this.tags.get(`pet${pid}`);
      if (!tag) {
        tag = h('div', { class: 'tag' });
        this.tags.set(`pet${pid}`, tag);
        $('overlays').append(tag);
      }
      if (tag.dataset.key !== pet.bubble.text) {
        tag.dataset.key = pet.bubble.text;
        tag.replaceChildren(h('div', { class: 'bubble pet', lang: langOf(pet.bubble.text) || undefined }, pet.bubble.text));
      }
      let y = scr.y;
      const owner = this.tags.get(pid);
      if (seen.has(pid) && owner.at.bubble) {
        const top = owner.at.y - owner.offsetHeight;
        const across = Math.abs(scr.x - owner.at.x) < (owner.offsetWidth + tag.offsetWidth) / 2;
        if (across && y > top && y - tag.offsetHeight < owner.at.y) y = top - 4;
      }
      tag.style.transform = `translate(${scr.x}px, ${y}px) translate(-50%, -100%)`;
    }
    for (const [pid, tag] of this.tags) {
      if (!seen.has(pid)) {
        tag.remove();
        this.tags.delete(pid);
      }
    }
    this.renderHideSeek();
    this.renderRace(g);
    this.renderHoop(g);
    this.renderFishFight(g);
    // The 📖 Fish Dictionary button at the water's edge: hidden unless this
    // frame's rideButton finds the fishing spot again (arcadeButton).
    $('fishbook').hidden = true;
    this.raceButton(g, r);
    this.landButton(g, r);
    this.rideButton(g, r);
    this.defendButton(g, r);
    this.adventureTags(g, r);
    this.bossBubble(g, r);
    // The floats (a reward, a blow's word): each up out of the world where it
    // happened and gone, a second or so on.
    for (const [key, f] of this.floats) {
      const t = (performance.now() - f.at) / 1000 / (f.secs ?? 1.2);
      if (t >= 1) {
        f.el.remove();
        this.floats.delete(key);
        continue;
      }
      const rise = (f.lift ?? 0.9) + t * (f.rise ?? 1.2);
      const scr = f.up ? r.project(f.x + f.up.x * rise, f.y + f.up.y * rise, f.z + f.up.z * rise) : r.project(f.x, f.y + rise, f.z);
      if (!scr.visible) {
        f.el.style.opacity = '0';
        continue;
      }
      f.el.style.transform = `translate(${scr.x + (f.side ?? 0)}px, ${scr.y}px) translate(-50%, -50%)`;
      f.el.style.opacity = t < 0.7 ? 1 : String(1 - (t - 0.7) / 0.3);
    }
    // The clock: sun, moon and weather.
    const t = g.env.time;
    const w = g.env.weather;
    const sky = isNight(t) ? '🌙' : t < 0.3 ? '🌅' : t > 0.7 ? '🌇' : '☀️';
    const weather = { cloudy: '☁️', rain: '🌧️', storm: '⛈️', rainbow: '🌈', snow: '❄️', sprinkles: '🍬', tornado: '🌪️' }[w] ?? '';
    const clock = $('clock');
    if (clock.textContent !== `${sky}${weather}`) clock.replaceChildren(sky, weather ? h('span', { class: 'weather' }, weather) : '');
  }
}

// What a kind of monster drops, as its card in the monster collection says
// (shared/loot.js dropsOf): its coins, and a heart, an HP potion and a jewel
// when they come with them.
function lootLine(kind) {
  const d = dropsOf(kind);
  const coins = d.coins[0] === d.coins[1] ? `${d.coins[0]}` : `${d.coins[0]}–${d.coins[1]}`;
  const also = [d.heart ? '❤️' : '', d.potion ? '🧪' : '', d.jewel ? '💎' : ''].filter(Boolean);
  return h('span', { class: 'muted drops', title: `What it drops when popped: ${coins} coins${also.length ? ', and now and then more' : ''}` }, `Drops 🪙 ${coins}${also.length ? ` ${also.join('')}` : ''}`);
}

// How the page sits on the screen, for a problem report: what a browser
// reports wrongly shows up here, such as the strip the Home Screen game on an
// iPad leaves along the bottom (the window, the page, 100vh and the world
// against the screen and the notch and status bar's insets).
function layoutFacts() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const cs = getComputedStyle(probe);
  const px = (v) => Math.round(parseFloat(v) || 0);
  const vh = Math.round(probe.getBoundingClientRect().height) - px(cs.paddingTop) - px(cs.paddingBottom);
  const insets = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(px).join(' ');
  probe.remove();
  const vv = globalThis.visualViewport;
  const world = document.getElementById('world')?.getBoundingClientRect();
  const titleEl = document.getElementById('title');
  const title = titleEl && !titleEl.hidden ? titleEl.getBoundingClientRect() : null;
  const app = navigator.standalone === true ? 'yes' : navigator.standalone === false ? 'no' : '?';
  return [
    `home screen ${app}, standalone ${matchMedia('(display-mode: standalone)').matches ? 'yes' : 'no'}`,
    `screen ${screen.width}×${screen.height}`,
    `page ${document.documentElement.clientWidth}×${document.documentElement.clientHeight}`,
    vv ? `visual ${Math.round(vv.width)}×${Math.round(vv.height)}+${Math.round(vv.offsetTop)}` : null,
    `100vh ${vh}`,
    `insets ${insets}`,
    world ? `world ${Math.round(world.top)}..${Math.round(world.bottom)}` : null,
    title ? `title ${Math.round(title.top)}..${Math.round(title.bottom)}` : null,
    `gap ${getComputedStyle(document.documentElement).getPropertyValue('--app-gap').trim() || 'none'}`,
  ]
    .filter(Boolean)
    .join('; ');
}
