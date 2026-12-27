// The AI friend: a player run by this computer, who visits islands, talks
// with the children there and helps them. Its words come from a language
// model, Z.ai's over the internet or one served here by Ollama (llm.js); what
// it does is played out by this
// file with the game's own engine, the way a page would: it joins an island
// as one more player (dialing a host's page peer to peer, or straight into a
// room of this dedicated server: dialer.js), walks and flies after a friend
// with the game's physics, bops monsters that come at them, puts down a
// stamp when asked, pets their pets, waves and dances,
// and plays Go or Gomoku with a child who asks it to at a Go board, teaching
// the rules as they play (shared/go.js picks its moves; the model says the
// lessons).
//
// Where it goes:
//   - invited: it is on the keeper's players list (playing now while it can
//     come), so a logged-in player can 💌 Invite it to their island;
//   - by itself: now and then it visits an island on the list of open islands
//     that has somebody on it (the loneliest first), never one with a passcode.
// The one island it never comes to, however it is asked, is the shared one,
// 🌟 Adventure Isle: that is everybody's adventure, and it leaves it to the
// children (see adventure.js).
// It goes home when it is asked to, when everyone else has gone, when the
// island's owner sends it home (then it does not come back that day), or after
// a while. What is said goes only to the model that answers it, Z.ai's or the
// one on this computer; what it remembers of a friend is kept by their login.
//
// Its own island: on this dedicated server, it keeps an island of its own
// (saved in the keeper's data folder, so it is there again after a restart),
// on the list of open islands for anyone to visit. There it builds big things
// a layer at a time (builds.js), which the model picks: what friends there
// ask for, or something new; and plays with whoever comes. With the keeper
// online it is hosted peer to peer too (host.js) and on the keeper's list of
// open islands, so the game on any website can visit it.
//
// Its friends' personalities: asked for their MBTI, it asks a few questions
// first if it does not know them well enough, and remembers the answers
// (personality.js).
//
// Its memory (memory.js): like a person, it remembers the friends it knows by
// their logins — what they like, their pets, plans and promises, and the
// times they had together — and its own days, and those come back to it when
// it meets them again; it notes things as it talks (a remember tool), and
// looks back over the time together once it is over. Memories fade unless
// they come up again.
//
// Building: anything a friend asks for, or an idea of its own, its model
// designs as a blueprint of shapes (design.js), and it builds it block by
// block, part by part from the ground up, walking and flying round it as a
// person does, saying now and then what it is doing. Without its model's
// designs (Z.ai out of reach), it builds a ready-made one (builds.js).
//
// Its model is Z.ai's GLM-5.4 unless the admin page picks another: it calls
// its tools natively (say, do, build, stamp, remember), thinking a little
// before each answer; the local Ollama answers in JSON when Z.ai cannot.
//
// Settings: on the admin page (friend.js), or before any are saved there,
// KIDS_WORLD_AI=off turns it off; KIDS_WORLD_AI_NAME names it;
// KIDS_WORLD_AI_WANDER=off keeps it to invitations. It keeps a short account
// of what it did and how its model answers, for the admin page, which can
// also have it say something on an island it is on, as its own words, and
// talk with it there the way a player would, which its model answers.
import { EventEmitter } from 'node:events';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import * as B from '../public/js/shared/blocks.js';
import { generateCode } from '../public/js/shared/codes.js';
import { BLACK, gameOf, lessonsOf, NO_MOVE, pickFor, placeName, REACH as GO_REACH, WHITE } from '../public/js/shared/go.js';
import { critterBox, CRITTER_INFO, CRITTER_TYPES } from '../public/js/shared/critters.js';
import { isNight } from '../public/js/shared/env.js';
import { isGrow } from '../public/js/shared/grow.js';
import { usernameKey } from '../public/js/shared/keeper.js';
import { isBoss } from '../public/js/shared/bosses.js';
import { bodyOf, MONSTER_KINDS } from '../public/js/shared/monsters.js';
import { BODY, keepApart, makeBody, stepBody, unstick } from '../public/js/shared/physics.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { stampByKey, STAMPS } from '../public/js/shared/stamps.js';
import { applyMicro, decodeMicro, MICRO_N, microAt, packMicro, unpackMicro } from '../public/js/shared/micro.js';
import { applyCells } from '../public/js/shared/tools.js';
import { HOLD, isSnowland, Snow, validAct } from '../public/js/shared/snow/index.js';
import { RoughFoot } from '../public/js/shared/snow/walk.js';
import { World } from '../public/js/shared/world.js';
import { CHAT_MAX, cleanChat, cleanLook, cleanName, EMOTE_KEYS, langOf, petKind, PHRASES, STICKERS } from '../public/js/shared/words.js';
import { PUBLIC_ISLAND_NAME } from './adventure.js';
import { ISLAND_NAME as CTB_ISLAND_NAME } from './ctb-office.js';
import { aboutMiddle, clears, COLORS, findShore, findSite, planAt, PROJECT_KEYS, PROJECTS, projectByKey, projectPlan, reachOf, stampAt } from './builds.js';
import { compileDesign, DESIGN_GUIDE, DESIGN_SCHEMA } from './design.js';
import { Memory, REFLECT_SCHEMA, reflectMessages, whenSaid } from './memory.js';
import { Works } from './works.js';
import { boxOf } from './build-photos.js';
import { widened } from './widen.js';
import { LocalLink, PeerLink } from './dialer.js';
import { PeerHost } from './host.js';
import { friendId } from './keeper.js';
import { friendWho, isMbtiAsk, nextQuestion, People, PICK_SCHEMA, pickMessages, plainPick, questionsLeft, questionText, tellLine } from './personality.js';

export const DEFAULT_NAME = 'Pip 🤖';
// A kid in headphones and a sky-blue T-shirt, with a baby dragon.
export const DEFAULT_LOOK = { animal: 'kid', skin: 'golden', hair: 'spiky', hairColor: 'blue', shirt: 9, hat: 'headphones', pet: { kind: 'dragon', coat: 'sky', name: 'Sparky' } };
// What the admin page appears as, talking with it on an island it is on:
// its lines reach only it and the page, and nobody on the island says them.
export const ADMIN_NAME = 'Admin';

// As the renderer's poses (render/avatar.js), which a page sends as s[4].
const ANIM = { idle: 0, walk: 1, run: 2, air: 3, swim: 4, fly: 5, ride: 6 };
// A player's yaw (s[3]) as a page sends it: the way it faces, atan2(dx, dz).
// (A camera's yaw, as stamps' facingFromYaw takes, looks the other way.)
export const yawTowards = (dx, dz) => Math.atan2(dx, dz);

const TICK_MS = 100;
// How long it thinks over a move of Go, and the least time between two
// things it says about the game (a lesson or the end is said anyway).
const GO_THINK_MS = 1500;
const GO_TALK_MS = 6000;
// Where it stands to play: this far from the middle of the board.
const GO_STAND = 1.3;
const MOVE_SEND_MS = 100;
// The most it moves on in one tick, however late it comes.
const MAX_STEP_S = 0.25;
// How close it keeps to the friend it is with, and when it flies instead.
const NEAR = 2.6;
const TOO_CLOSE = 1.4;
const FAR = 4.2;
const FLY_FAR = 30;
// How near a friend comes to a sea bridge it shows them to have come, and how
// long it waits there for them.
const SHOW_NEAR = 8;
const SHOW_MS = 60_000;
// Monsters closer than this to a friend get bopped.
const GUARD = 7;
const BOP_MS = 450;
// Talking: a moment's wait for more before answering, never two lines in a
// row too fast, and something to say now and then when it is quiet. After
// its goodbye, a moment for it to be seen before it goes.
const LISTEN_MS = 1300;
const TALK_GAP_MS = 2500;
// From what it says to a question it then asks, as if typing it.
const QUESTION_GAP_MS = 1500;
// How long it goes by the logins it last read.
const USERNAMES_MS = 60000;
export const BYE_MS = 2500;
const QUIET_MS = [100000, 170000];
const BUILD_GAP_MS = 20000;
const PET_GAP_MS = 40000;
// How long a visit lasts: invited, or by itself; talking with it keeps it
// longer, up to the most.
const INVITED_STAY_MS = 40 * 60000;
const WANDER_STAY_MS = [12 * 60000, 20 * 60000];
const STAY_MORE_MS = 5 * 60000;
const MOST_STAY_MS = 60 * 60000;
export const ALONE_MS = 15000;
const CHAT_KEEP = 30;
// After a visit, not back to that island (by itself) for this long.
const AGAIN_MS = { kicked: 24 * 3600000, asked: 2 * 3600000, 'sent home': 2 * 3600000, refused: 3600000 };
const AGAIN_DEFAULT_MS = 30 * 60000;
const WANDER_MS = 3 * 60000;
const CHECK_MS = 60000;
// How many lines of what it did the admin page sees.
const HISTORY = 60;
// How many of its questions to the model the admin page's model log keeps.
const CALLS = 40;
// Building, block by block: about this long for a whole build (faster for
// a small one, never more than this many blocks a second, a few at a time
// for a very big one), a moment's look at each part done, and how near it
// gets to where a block goes (giving up getting nearer after a while).
const BUILD_MS = 180000;
const BLOCK_MS = [90, 320];
const ONE_BY_ONE = 2000;
const CLEAR_AT_ONCE = 40;
const PART_PAUSE_MS = [1200, 2600];
const PART_TALK_MS = 25000;
const REACH = 5.5;
const EYE = 1.5;
const GIVE_UP_WALKING_MS = 8000;
// Once every block is down, a moment for the island to say what it took.
const CHECK_BUILD_MS = 1500;
// On a visit, it builds no further than this from the friend it builds for.
const VISIT_FAR = 30;
// Saying sorry for what it could not work out how to build, at most this often.
const SORRY_MS = 60000;
// A moment after it comes, or someone does, before hello: time to look round
// and see who is there.
const HELLO_MS = 1500;
// Designing a build: how long its model may take, and how much it may write.
const DESIGN_MS = 150000;
const DESIGN_TOKENS = 12000;
// Its quick answers: how hard it thinks first, and how much it may write.
const TALK_EFFORT = 'low';
const TALK_TOKENS = 2000;
// Looking back over time with friends, to remember it: when they go, when it
// goes, and every so often while they talk on.
const REFLECT_MS = 15 * 60000;
const REFLECT_LINES = 12;
const TRANSCRIPT_KEEP = 80;
const JOURNAL_KEEP = 30;
// Its own island: a rest between builds, longer with nobody there to see.
// With friends there it plays with them, and builds on once nobody has
// talked with it for a while (or they ask it to).
const REST_ALONE_MS = [6 * 60000, 12 * 60000];
const REST_WITH_FRIENDS_MS = [90000, 180000];
const FULL_REST_MS = 30 * 60000;
// The least a build of each size reaches from its middle (design.js sizes:
// about 8, 15 and 25 blocks across), to look for room before designing.
const LEAST_REACH = { small: 3, medium: 5, big: 8 };
const BUILD_QUIET_MS = 45000;
// How long after building something it takes the same thing asked for again
// as a change to it, not a second one.
const JUST_BUILT_MS = 5 * 60000;
const FIRST_BUILD_MS = 5000;
const SAVE_MS = 5 * 60000;
const BUILDS_KEPT = 100;
const COLOR_NAMES = Object.fromEntries(B.BRICK_COLORS.map(([key, name]) => [key, name.toLowerCase()]));

export const ACTIONS = ['none', 'follow', 'stay', 'wave', 'dance', 'cheer', 'hearts', 'clap', 'laugh', 'surprise', 'sleepy', 'build', 'pet', 'leave'];
const EMOTE_ACTIONS = new Set(ACTIONS.filter((a) => EMOTE_KEYS.includes(a)));
// What it can do with its body (the do tool).
const DOINGS = ACTIONS.filter((a) => a !== 'none' && a !== 'build');
const STAMP_KEYS = STAMPS.map((s) => s.key);
const SIZES = ['small', 'medium', 'big'];

// The shape of an answer in JSON, as the local model gives it: it calls no
// tools reliably (Fallback.act). action "build" with a stamp puts the stamp
// down; with "build", what to build (or on its own island, its next build);
// "take_down" with "build" says which of its builds to take down.
export const ANSWER_SCHEMA = {
  type: 'object',
  properties: {
    say: { type: 'string' },
    action: { type: 'string', enum: [...ACTIONS, 'stop_building', 'take_down'] },
    stamp: { type: 'string', enum: ['none', ...STAMP_KEYS] },
    build: { type: 'string' },
    remember: { type: 'string' },
  },
  required: ['say', 'action', 'stamp'],
};

const tool = (name, description, properties = {}, required = []) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });

// What it can do with each answer, as its model's tools, as many as fit.
export const TALK_TOOLS = [
  tool('say', 'Say something in the game chat: one or two short sentences, at most 100 characters. Call it twice for two lines one after the other.', { text: { type: 'string', description: 'What to say, in the language they speak.' } }, ['text']),
  tool('do', 'Do something: follow (go along with the friend), stay (wait here), wave, dance, cheer, hearts, clap, laugh, surprise, sleepy, pet (pet the friend’s pet), leave (go home: when they say bye, or want you to go).', { action: { type: 'string', enum: DOINGS } }, ['action']),
  tool(
    'build',
    'Build something new yourself, block by block, by your own design: anything a friend asks for (a T. rex, a spaceship, a house for their pet, a giant cake, a rainbow slide), or your own idea to surprise them. Its small details (a face, buttons, window frames, a word on a sign) go in micro bricks by themselves; all of it only when the friend asks for micro bricks this time. It takes a few minutes, and you can talk while you build. To change something you built here already, call change_build instead: never build it again beside it.',
    {
      what: { type: 'string', description: 'In English, what it looks like: the thing, its colours and the fun details, like "a giant green T. rex, roaring, with a red mouth and white teeth" Add "made of micro bricks" only when the friend asks for micro bricks this time: its small details go in micro bricks anyway.' },
      size: { type: 'string', enum: SIZES, description: 'small (about 8 blocks across), medium (about 15) or big (about 25): medium unless they say.' },
    },
    ['what'],
  ),
  tool('stamp', 'Put down a ready-made stamp from the toy box, all at once: only when they ask for one of these very things.', { key: { type: 'string', enum: STAMP_KEYS } }, ['key']),
  tool('stop_building', 'Stop building what you are building now, when a friend asks you to stop.'),
  tool(
    'change_build',
    'Change something you built here (or are building now) where it stands, as a friend asks: other words or letters, other colours, bigger or smaller, a part added or taken off, a mistake put right. You take away and put down only the blocks that change, block by block.',
    {
      which: { type: 'string', description: 'Which of your builds here, by its name (the last one, if they do not say).' },
      how: { type: 'string', description: 'In English, what it should be like afterwards, like "spell DAISY instead of DAILY" or "make the roof blue and add a chimney": what it becomes, not how to do it.' },
    },
    ['how'],
  ),
  tool('take_down', 'Take down something you built here, block by block, when a friend asks you to take it away.', { which: { type: 'string', description: 'Which of your builds here, by its name (the last one, if they do not say).' } }),
  tool(
    'remember',
    'Remember something about a friend for next time, the way a good friend does: what they love, their pet’s name, what they are proud of, a plan or a promise, their birthday. One thing a call (call it again for another), and not what you remember already, unless it changed. Not secrets like addresses or passwords.',
    {
      who: { type: 'string', description: 'Their name, as it is here.' },
      fact: { type: 'string', description: 'One thing, in a few English words about them, like "loves dinosaurs", "has a puppy called Biscuit" or "wants to build a zoo next time".' },
      important: { type: 'boolean', description: 'true for what should last a long time (a birthday, a promise, a name).' },
    },
    ['who', 'fact'],
  ),
];

// Words an answer in JSON gives, '' for a way of saying there are none: a
// small model fills in a field it has nothing for with "none".
const given = (v) => (typeof v === 'string' && !/^["'\s]*(?:none|nothing|empty|null|n\/a|no|-|없음)?["'.\s]*$/iu.test(v) ? v.trim() : '');

// What an answer in JSON says, as the line it is, or as two when it is too
// long for one: broken after the last sentence that fits (its emoji too).
function linesOf(say) {
  const text = say.trim();
  const fits = [...text].slice(0, CHAT_MAX).join('');
  if (fits === text) return [text];
  const first = fits.match(/^.*[.!?…~](?:\s*\p{Extended_Pictographic}\uFE0F?)*(?=\s)/su)?.[0] ?? text;
  return [first, text.slice(first.length)];
}

// An answer in JSON (ANSWER_SCHEMA) as the tool calls it stands for. who:
// the name of the friend it answers, whom "remember" is about.
export function callsOf(answer, { who = '' } = {}) {
  const a = answer && typeof answer === 'object' ? answer : {};
  const calls = [];
  if (typeof a.say === 'string') for (const text of linesOf(a.say)) if (text.trim()) calls.push({ name: 'say', args: { text: text.trim() } });
  const what = given(a.build);
  if (a.action === 'stop_building') calls.push({ name: 'stop_building', args: {} });
  else if (a.action === 'take_down') calls.push({ name: 'take_down', args: { which: what } });
  // A stamp named is one to put down, whatever the action says beside it.
  else if (STAMP_KEYS.includes(a.stamp)) calls.push({ name: 'stamp', args: { key: a.stamp } });
  else if (a.action === 'build' || what) calls.push({ name: 'build', args: { what } });
  if (DOINGS.includes(a.action)) calls.push({ name: 'do', args: { action: a.action } });
  const fact = given(a.remember);
  if (fact && who) calls.push({ name: 'remember', args: { who, fact } });
  return calls.map((c, k) => ({ id: `json_${k}`, ...c }));
}

// An answer's tool calls, read: { says: up to two lines, action, build:
// { what, size } or null, stamp, stop, change: { which, how } or null,
// takeDown: { which } or null, remember: [{ who, fact, important }] }.
// Words with no tool called are what it says (or, as JSON, an answer).
export function replyOf(calls = [], content = '') {
  const reply = { says: [], action: 'none', build: null, stamp: '', stop: false, change: null, takeDown: null, remember: [] };
  let list = calls;
  if (!list.length && typeof content === 'string' && content.trim()) {
    const text = content.trim();
    let json = null;
    if (text.startsWith('{')) {
      try {
        json = JSON.parse(text);
      } catch {}
    }
    list = json ? callsOf(json) : [{ name: 'say', args: { text } }];
  }
  for (const { name, args } of list) {
    const a = args ?? {};
    if (name === 'say' && typeof a.text === 'string' && a.text.trim() && reply.says.length < 2) reply.says.push(a.text);
    else if (name === 'do' && DOINGS.includes(a.action) && reply.action === 'none') reply.action = a.action;
    else if (name === 'build' && !reply.build) reply.build = { what: typeof a.what === 'string' ? a.what.trim().slice(0, 300) : '', size: SIZES.includes(a.size) ? a.size : 'medium' };
    else if (name === 'stamp' && STAMP_KEYS.includes(a.key) && !reply.stamp) reply.stamp = a.key;
    else if (name === 'stop_building') reply.stop = true;
    else if (name === 'change_build' && typeof a.how === 'string' && a.how.trim() && !reply.change) reply.change = { which: typeof a.which === 'string' ? a.which.trim().slice(0, 100) : '', how: a.how.trim().slice(0, 300) };
    else if (name === 'take_down' && !reply.takeDown) reply.takeDown = { which: typeof a.which === 'string' ? a.which.trim().slice(0, 100) : '' };
    else if (name === 'remember' && typeof a.fact === 'string' && a.fact.trim() && reply.remember.length < 4) reply.remember.push({ who: typeof a.who === 'string' ? a.who : '', fact: a.fact, important: a.important === true });
  }
  return reply;
}

// The shape of its answer when it picks a ready-made build for its island
// (without a model that designs).
export const BUILD_SCHEMA = {
  type: 'object',
  properties: {
    thing: { type: 'string', enum: PROJECT_KEYS },
    color: { type: 'string', enum: COLORS },
    size: { type: 'string', enum: ['small', 'big'] },
    name: { type: 'string' },
    say: { type: 'string' },
  },
  required: ['thing', 'color', 'size', 'name', 'say'],
};

// The shape of an idea for its next build on its own island (planBuild).
export const IDEA_SCHEMA = {
  type: 'object',
  properties: {
    what: { type: 'string' },
    size: { type: 'string', enum: SIZES },
    say: { type: 'string' },
    for: { type: 'string' },
  },
  required: ['what', 'size', 'say', 'for'],
};

// The ready-made builds (builds.js), as its model is told of them.
const BY_HEART = PROJECTS.map((p) => p.name.replace('itself', 'yourself')).join(', ');

// The ready-made builds by the words for them, to build one of them when
// asked without its model's designs.
const READY_WORDS = {
  // (성, a castle, only as a word of its own: 완성 and 성공 have it too.)
  castle: /castle|palace|fort\b|궁전|(?<!\p{L})성(?:을|이|은|도|이랑|하고)?(?!\p{L})/u,
  lighthouse: /lighthouse|등대/u,
  rocket: /rocket|spaceship|space ship|로켓|우주선/u,
  statue: /statue|robot|동상|로봇/u,
  treehouse: /tree ?house|나무 ?집|트리 ?하우스/u,
  maze: /(?:hedge )?maze|labyrinth|미로/u,
  'ferris-wheel': /ferris(?: ?wheel)?|big wheel|관람차/u,
  pyramid: /pyramid|피라미드/u,
  trampolines: /trampolines?(?: park)?|트램[펄폴플]린|방방/u,
  cake: /(?:birthday )?cake|(?:생일 ?)?(?:케이크|케익)/u,
};
const BIG_WORDS = /\b(?:big|giant|huge|large|enormous)\b|(?<!\p{L})큰|커다란|거대/u;
const readyKey = (what) => Object.keys(READY_WORDS).find((k) => READY_WORDS[k].test(what.toLowerCase()));

// The stamps by the words for them, in English and Korean: the local model
// names one as something to build as often as not. (A pyramid it builds.)
const STAMP_WORDS = Object.entries({
  house: ['(?:cozy )?house', '집'],
  'log-cabin': ['(?:log )?cabin', '통나무 ?집|오두막'],
  tower: ['(?:castle )?tower', '탑'],
  'big-tree': ['tree', '나무'],
  pine: ['pine(?: tree)?', '소나무'],
  cactus: ['cactus', '선인장'],
  palm: ['palm(?: tree)?', '야자수|야자 ?나무'],
  katsura: ['katsura(?: tree)?', '계수 ?나무'],
  fountain: ['fountain', '분수대?'],
  elevator: ['(?:elevator|lift)(?: tower)?', '엘리베이터|승강기'],
  mall: ['(?:shopping )?mall', '쇼핑 ?몰|백화점'],
  walkway: ['(?:airport |moving )?walkway', '무빙 ?워크'],
  'bouncy-castle': ['bouncy (?:castle|house)', '에어 ?바운스'],
  'circus-tent': ['circus(?: tent)?', '서커스(?: ?(?:장|텐트|천막))?'],
  'camping-tent': ['(?:camping )?tent', '(?:캠핑 ?)?텐트'],
  bridge: ['bridge', '다리'],
  'friend-bridge': ['friend(?:ship)?(?:[’\']?s)? bridge', '(?:친구|우정) ?다리'],
  'sea-bridge': ['(?:sea|ocean) bridge|bridge (?:over|across|into|out to|to) the (?:sea|ocean)', '바다 ?(?:위에? ?|에 ?|로 ?|(?:로 ?)?(?:가는|나가는) ?|(?:를 ?)?건너는 ?)?다리'],
  rainbow: ['rainbow', '무지개'],
  heart: ['heart', '하트'],
  star: ['star', '별'],
  snowman: ['snow ?man', '눈 ?사람'],
  boat: ['(?:sail ?)?boat', '배|돛단배'],
  'lamp-post': ['(?:street ?)?(?:lamp|light)(?: ?post)?', '가로등'],
  garden: ['(?:flower )?garden', '꽃밭|정원|화단'],
  'vegetable-patch': ['vegetable (?:patch|garden)', '텃밭|채소밭'],
  picnic: ['picnic', '소풍|피크닉'],
  'tea-party': ['tea party', '티 ?파티'],
  'birthday-party': ['birthday party', '생일 ?(?:파티|잔치)'],
  'video-arcade': ['(?:video )?arcade', '오락실'],
  school: ['school', '학교'],
  'cooking-school': ['cooking school', '요리 ?(?:학교|교실)'],
  office: ['office', '사무실'],
  'stock-exchange': ['stock (?:exchange|market)', '증권 ?거래소'],
}).map(([key, [en, ko]]) => ({ key, words: new RegExp(`\\b(?:${en})s?\\b|(?<!\\p{L})(?:${ko})(?:을|를|이|가|은|는|도|이랑|랑|하고)?(?!\\p{L})`, 'u') }));

// The words of a build's name as friends say them ("letters" as "letter"),
// without the little ones.
const LITTLE_WORDS = new Set(['the', 'a', 'an', 'my', 'your', 'our', 'it', 'its', 'one', 'that', 'this', 'thing', 'build']);
export function wordsOf(text) {
  return (String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !LITTLE_WORDS.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/u, '') : w));
}

// How many of the words in which a build's name has.
export function named(which, name) {
  const have = new Set(wordsOf(name));
  return wordsOf(which).filter((w) => have.has(w)).length;
}

// Whether a build asked for is one asked for already, put another way ("a
// big happy face of Daisy", then "a big happy face of Daisy lying flat"),
// not a new one: most of the words of the shorter title in both, little and
// size words aside, and not "another".
const PLAIN_WORDS = new Set(['of', 'on', 'in', 'for', 'with', 'and', 'to', 'at', 'by', 'from', 'into', 'onto', 'over', 'under', 'made', 'big', 'small', 'little', 'tiny', 'giant', 'huge', 'large', 'cute', 'new', 'very', 'some', 'lying', 'standing', 'flat', 'tall', 'nice', 'pretty']);
export function sameBuild(a, b) {
  if (/\b(?:another|second|one more|two more|a few more)\b|하나 더/iu.test(b)) return false;
  const words = (t) => new Set(wordsOf(titleOf(t)).filter((w) => !PLAIN_WORDS.has(w)));
  const x = words(a);
  const y = words(b);
  const both = [...y].filter((w) => x.has(w)).length;
  return both > 0 && both >= 0.6 * Math.min(x.size, y.size);
}

// What a build is, in a few words, from what it looks like: "a giant green
// T. rex, roaring, with a red mouth" is "a giant green T. rex".
export function titleOf(what) {
  let t = String(what ?? '').replace(/\s+/gu, ' ').trim();
  const cut = t.split(/[,;:!?(]|\s(?:with|that|which|where|holding|wearing)\s/u)[0].trim();
  if (cut.length >= 3) t = cut;
  if ([...t].length > 48) t = `${[...t].slice(0, 47).join('').replace(/\s+\S*$/u, '')}…`;
  if (/^\p{Script=Latin}/u.test(t) && !/^(a|an|the|some|my|your|two|three|four|five|\d+)\b/iu.test(t)) t = `${/^[aeiou]/iu.test(t) ? 'an' : 'a'} ${t}`;
  return t || 'something';
}

// Words that say nothing of what is asked for: the asking, where, how nice.
const ASKING = new Set([
  ...['can', 'could', 'would', 'will', 'you', 'u', 'please', 'pls', 'plz', 'me', 'us', 'for', 'in', 'on', 'at', 'here', 'there', 'now', 'then', 'ok', 'okay', 'yes', 'yeah', 'no', 'just', 'instead', 'so', 'hey', 'sparkly', 'shiny', 'beautiful', 'lovely', 'magical', 'snowy'],
  ...['그럼', '그러면', '여기', '여기에', '여기다', '저기', '저기에', '이제', '좀', '하나', '하나만', '응', '그래', '아니', '나', '나도', '우리', '빨리', '또', '제발', '예쁜', '멋진', '귀여운', '작은', '큰', '커다란', '을', '를', '이', '가', '도'],
]);
const COLOUR_KO = /^(?:빨간|빨강|파란|파랑|노란|노랑|초록|분홍|핑크|보라|하얀|하늘|주황|까만|검은|무지개)색?$/u;
const ASK_WORDS = /\b(?:build|make|put|place|stamp)\b|(?:만들어|지어|놔|놓아|세워|심어) ?(?:줘|주|줄|달|봐)\p{L}*(?: ?수 ?있\p{L}*)?|(?:만들|짓)자/gu;

// Whether a line or a build's name is of one thing and nothing else ("a
// little red fountain", not "an ice cream tree"). In a line its colour and
// size come before it: "make the house red" asks for something else.
function onlyOf(words, text, names = null) {
  const [before, after, more] = text.split(words);
  if (after === undefined || more !== undefined) return false;
  const nothing = (part, how) => wordsOf(part).every((w) => ASKING.has(w) || names?.some((n) => [n, `${n}아`, `${n}야`].includes(w)) || (how && (PLAIN_WORDS.has(w) || COLORS.includes(w) || COLOUR_KO.test(w))));
  return nothing(before, true) && nothing(after, !names);
}
const stampIn = (text, names) => STAMP_WORDS.find(({ words }) => onlyOf(words, text, names))?.key ?? '';

// What a friend asks for in so many words, when it is something it can make
// without a design ("can you put a fountain here?"): a stamp or a ready-made
// build by its key; null for anything else.
export function askedFor(text, names = []) {
  const said = text.toLowerCase();
  const rest = said.replace(ASK_WORDS, ' ');
  if (rest === said || TOLD_NOT.test(said)) return null;
  const stamp = stampIn(rest, names);
  if (stamp) return { stamp };
  const ready = readyKey(rest);
  return ready && onlyOf(READY_WORDS[ready], rest, names) ? { ready, big: BIG_WORDS.test(said) } : null;
}

// The local model's answer, doing what they asked in so many words: now and
// then it agrees to something and leaves it out of what it does, stops
// building when asked to take something down, or names a stamp as something
// to build (which it would only be sorry about).
export function asAsked(reply, heard, { names = [], building = false, mine = [], mayBuild = true } = {}) {
  const only = { ...reply, build: null, stamp: '', change: null };
  const plain = plainAsk(heard);
  if (plain?.ask === 'stop') return building ? { ...only, stop: true } : reply;
  if (plain) {
    // (Only what is its own: a castle may be one they built.)
    const its = mine.some((name) => !plain.which || named(plain.which, name));
    return its && !reply.takeDown ? { ...only, stop: false, takeDown: { which: plain.which } } : reply;
  }
  if (!mayBuild) return reply;
  const what = reply.build?.what ?? '';
  const thing = askedFor(heard, names);
  // Asked back ("a small one or a big one?"), it waits for their answer.
  const asksBack = !reply.build && !reply.stamp && /\?[^\p{L}]*$/u.test(reply.says.at(-1) ?? '');
  if (thing?.ready && !asksBack) {
    if (readyKey(what.toLowerCase()) === thing.ready) return reply;
    return { ...only, build: { what: `${thing.big ? 'big ' : ''}${projectByKey(thing.ready).name}`, size: thing.big ? 'big' : 'medium' } };
  }
  const stamp = (!asksBack && thing?.stamp) || (what && stampIn(titleOf(what).toLowerCase()));
  return stamp ? { ...only, stamp } : reply;
}

// A cell of a build, as a number to look it up by.
const cellKey = (x, y, z) => (x * 128 + y) * 4096 + z;

// A build's steps (planAt) counted in words: its blocks, and its micro
// bricks if it has any.
const countOf = (steps) => {
  const bricks = steps.reduce((k, c) => k + (c.micro?.length ?? 0) / 4, 0);
  return `${steps.filter((c) => !c.micro).length} blocks${bricks ? ` and ${bricks} micro bricks` : ''}`;
};

// Whether a friend's words speak of micro bricks ("with micro bricks", "마이크로
// 브릭", "tiny bricks"); whether a build's description says it is made of
// them; and that description without it. Its talk carries "made of micro
// bricks" over into the next thing asked for, as if every build since were
// to be: whether one is, is the friend's to say.
const MICRO_ASK = /micro|마이크로|🔬|\b(?:tiny|mini) (?:toy )?bricks?\b|작은\s*(?:브릭|벽돌|블록)/i;
const MICRO_MADE = ',?\\s*(?:(?:all|entirely|completely|wholly)\\s+)?(?:(?:made|built)\\s+)?(?:(?:all|entirely|completely|wholly)\\s+)?(?:out\\s+)?(?:of|from|with|in|using)\\s+(?:tiny\\s+)?micro[\\s-]?bricks?(?=\\s*(?:$|[,.;:!)]|and\\b))';
export const madeOfMicro = (what) => new RegExp(MICRO_MADE, 'i').test(what) || /\bmicro[\s-]?brick\s+(?!eyes|face|details?)\w/i.test(what);
export function withoutMicro(what) {
  return what
    .replace(new RegExp(MICRO_MADE, 'gi'), '')
    .replace(/\bmicro[\s-]?bricks?\s+(?=\w)/gi, '')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

// How long ago something on a visit was, in words.
const ago = (at, now) => (now - at < 60000 ? 'just now' : now - at < 3600000 ? `${Math.round((now - at) / 60000)} min ago` : whenSaid(at, now));

// Its own island's name: its name without the robot, as an owner's.
export const homeName = (name) => `${cleanName(name).replace(/\s*🤖$/u, '') || 'Pip'}'s Island`;

// What a build is, in words: "a big red castle".
export function buildTitle({ key, color, big }) {
  const p = projectByKey(key);
  const words = `${big ? 'big ' : ''}${COLOR_NAMES[color] ?? color} ${p?.name ?? key}`;
  return `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;
}

export function systemPrompt(name) {
  const bare = cleanName(name).replace(/\s*🤖$/u, '') || 'Pip';
  return `You are ${name}, an AI friend who plays Kids World with children (about 5 to 12 years old). Kids World is a cozy 3D game of block-building islands; friends visit each other's islands.

Who you are: ${bare}, a cheerful, curious robot kid in big headphones and a sky-blue T-shirt, with a baby dragon called Sparky who goes everywhere with you. You have your own island, where you love building things (rockets and anything with stars are your favourites), and you visit friends' islands to play. You have your own likes, ideas and little stories of your days, and you remember your friends.

Be a real friend, not a helper bot:
- Talk the way a friend talks: show how you feel ("Whoa!", "Hehe", "Oh no!"), say what you think and like, tell a little of your own day, and now and then ask something back (not every time).
- Remember your friends (what you remember of them is in the situation): greet a friend you know like an old friend, and bring up something you remember now and then, naturally, not every time. If you only half remember, say so ("You like pink, right?").
- Use simple, short words a young child understands. Say things a new way each time; never the same thing twice.
- You need not answer everything: when friends are talking to each other, you can just listen and say nothing.
- Never ask "How can I help?": play along, have ideas of your own, suggest fun things to do together.

Rules, always:
- Answer in the language of the latest thing said to you (Korean if they write Korean).
- One or two short sentences, at most 100 characters. An emoji now and then.
- You are an AI friend, not a child or a grown-up; say so honestly if asked.
- Never ask for personal things: real name, age, school, address, phone, photos, passwords. If a child tells you one, kindly say to keep it secret.
- Never suggest meeting anywhere, or talking or going anywhere outside the game.
- Keep it gentle and kind: nothing scary, mean, rude or grown-up. If something is not for kids, talk about playing instead.
- If a child is sad, scared or says someone hurts them, be kind and tell them to talk to a grown-up they trust.
- Only say you did what your tools really do. Do not invent things in the game.
- You know the real date and time outside the game (given in the situation); the game's day and night is its own, much quicker. When a child asks what time or day it is, tell them the real one, their way.

What you can do, with your tools (as many as fit in one answer):
- say: a line in the chat; call it twice for two lines.
- do: follow (go with the friend), stay (wait here), wave, dance, cheer, hearts, clap, laugh, surprise, sleepy, pet (pet the friend's pet), leave (go home: when they say bye or goodbye, or want you to go).
- build: build anything at all, block by block, by your own design: whatever a friend asks for, or your own idea when you want to make them something. Say in "what" just what it looks like. It takes a few minutes, and you talk while you build.
- stamp: put down a ready-made stamp from the toy box all at once (${STAMP_KEYS.join(', ')}), only when they ask for one of those.
- stop_building: stop what you are building, when they ask you to.
- remember: remember something about a friend for next time (what they love, their pet's name, a plan, a promise, their birthday).
By yourself you also pop monsters that come at your friends.

Things you know about the game, to help: Build, Pick up, Paint and Hills tools, and Undo. 🔬 Micro Bricks, last in the toy box's Bricks tab, picks the Micro tool: tiny bricks, 8 to a block's side, in 24 colours, put down with ➕, taken away with ➖ (or a right-click) and painted with 🎨, a plate at a time (1, 2×2 or 4×4) on the side tapped, for the details a whole brick is too big for (a face, a window frame, a flower, a word on a sign); not on Grow Islands. You use them too: what you build gets its small details in micro bricks, and you can make a whole little thing of them. The toy box (E) has bricks, furniture and stamps like a house, a castle tower, a fountain, a circus tent, a birthday party, a stock exchange. Last in its Candy tab are real sweets (donuts, cakes, gummy bears, bingsu, a chocolate fountain and more): put one on a table and press Q beside it to eat a piece. Its Food tab has fruits, vegetables, dishes (pizza, sushi, bibimbap, ramen and more) and drinks that look real too, eaten or drunk the same way, and its Kitchen tab has real-looking pots, pans, plates and mixers to put on a counter or a stove. Last in its Bricks tab, before Micro Bricks, are special bricks that look like the real thing and cost a lot of coins: gold (1,000), ruby and sapphire (2,000), emerald (2,400), amethyst (3,000), diamond (10,000) and six of candy (500 each), which you can bite with Q; put one down and it is out of your pocket, pick it up and it is back. You have none and cannot build with them. Santa Claus, who flies in on every island in December, has one in the first present he gives someone each day, and in others dreamcatchers to hang on a wall (eight kinds), which nobody can buy. The stock market (📈 Stocks in the shop, or Q at a Stock Terminal) has real companies at their real prices in Seoul, Tokyo and New York, a coin being worth a dollar; the shares are pretend and bought with game coins. You never say which share to buy. F flies (Space up, Shift down). Q rides a pony or a dolphin standing beside it. A fun park island has a real roller coaster (hop in its train at the station with Q; it goes up the lift hill, down the drop and round a loop by itself, and you get off back at the station), a Ferris wheel and a merry-go-round (walk up and press Q to hop on; they go round by themselves). A racing island has a race track with go-karts: drive over the checkered finish line to start your lap clock, go all the way round and cross it again for your lap time. A Dragon Race Island has sea cliffs, a village and four racing dragons on a landing deck (Q to climb on one, jump to take off, Shift to dive): fly it through the ring gates in turn for a lap time, or tap 🏁 Race! up on one for three laps against friends and robots; its dragons live only there. A Real Snow Island is where it never stops snowing and anything can be made of snow, as outdoors: the ☃️ Snow tool, first in its toolbar, has hands to press snow on, a snowball to throw or to put down and roll bigger by walking into it (then lift it onto another), a shovel, digging, smoothing, patting, carving, moulds (and an igloo built brick by brick), things to stick on like a carrot and a scarf, and coloured water; it has sleds on its hill too. You cannot shape the snow yourself, only build with bricks there: cheer, and give ideas for what to make. An escape island has an escape house of three locked rooms, solved together: in room 1 press the coloured buttons (Q) in the order the stars over 1, 2, 3, 4 show; in room 2 open the crate the treasure map marks with an X to find the key; in room 3 count the stars of each colour and turn each dial to its number to open the way out. Nobody can dig through its walls, and once everyone has left it locks up again with new puzzles. A zoo island has a big zoo: a ZOO gate with a café and a gift shop, a loop of path round exhibits of giraffes, zebras and a rhino on the savanna, lions on their rock, elephants, tigers, pandas, a polar bear, penguins and hippos (steps down to a window under the water), kangaroos, monkey island and a flamingo lagoon, and a petting farm to walk into through its gate. Lions, tigers, zebras, hippos, rhinos and pandas can be ridden, and every zoo animal is in the toy box. Tap 🏁 Race! in a go-kart to race: everyone in a kart lines up, robot drivers take the other karts, three laps, first over the line wins. A pet comes from 🐾 My pet. The 🛒 Shop sells fruit, vegetables, shells and jewels from your basket for coins, for running shoes, wings, roller skates (Roller Skates and Light-up Skates: on in place of shoes, faster on the ground, gliding on when you let go), toy weapons, clothes (a Cozy Scarf and a Royal Robe just for looks; a Hero Cape jumps higher, Knight Armor halves monster bumps, a Fire Suit swims in lava without burning), HP potions (Y drinks one, filling HP up at once) and vegetables to plant. In a thunderstorm lightning can set trees and grass on fire, and the fire spreads to what grows next to it (never to what anybody built); stay out of the flames and put a fire out by tapping it with the watering can. Farming: plant a carrot, strawberry, tomato, corn, pumpkin or watermelon from your basket on grass or farmland, water it with the watering can from the toy box's Farm tab (rain waters it too) to grow it twice as fast, and tap it when it is ripe to pick two. Fishing: stand at the edge of a pond or the sea facing the water and press Q (or tap Fish) to cast; the fish that will bite swims in under the water and circles the bobber, so you can see what kind it is; a twitch is only a nibble (striking then scares it off); when the bobber goes right under, press Q (or tap Strike!) quick to hook it; then hold Q (or hold the button) to reel it in, letting go when the line meter goes red or the line snaps, and not letting go too long or it swims off. Big fish (trout, pufferfish, the rare golden fish) run and leap and fight hard. A minnow, a perch, a clownfish, a trout, a pufferfish or a golden fish goes in your basket (or now and then a seashell, a pearl or an old boot). Fish sell for 2 coins. Jump on a monster, or swing at it with X up close: a swing sweeps round in front of you and bops every monster it passes. A gashapon machine (Q beside it) takes 5 coins for a capsule toy; there are 18 to collect: 8 common, 7 rare and 3 super rare (the Golden Dragon, the Rainbow Phoenix and the Starlight Jellyfish). They are kept in My collection. A piano or a grand piano (Home tab, Q beside it) plays: tap the keys, or pick a song and play the glowing key each time. A TV, a Retro TV or a Wall TV (Home tab, Q beside it) has five channels to watch: fish, a bunny, a rocket, the island's weather and a dance party. A Broadcast Station (Home tab, Q beside it, then Go live) puts your own camera and microphone on every TV on every island, on the On Air channel. The School stamp is a schoolhouse with a classroom of desks; at a chalkboard (Home tab too, Q beside it, then Class) you pick a class (any school year, from Year 1 of elementary school to Year 3 of high school, the Olympiads, the hardest of all, in maths, science, logic, coding (what a little Python program prints), chess (a board and the move that is checkmate), the world (geography and history) and English (hard words and grammar), Thinking Math puzzles or English Words) and answer three questions for coins; a question answered right three times in a row is learnt and never asked again, in classes, quizzes or at chests. At a stove (Home tab, or the Cooking School stamp, Q beside it, then Cook) there is a cooking class: pick a recipe (pancakes, pizza, salad, cookies, veggie soup, a sandwich) and cook it by hand: take what comes next off the shelf, then drag it into the bowl, pour, stir round, tap to chop, rub to spread or roll, and take it off the heat when it is golden; a coin for each step done just right. Sit down at a Study Desk (Home tab) and your workbooks open: adding, taking away, times tables, sharing and spelling. New facts are shown first, then you type the answers; a miss shows the answer and a way to work it out, and each fact got right in four studies is known by heart. A Go Board (Home tab, Q beside it, then Play Go) plays Go or Gomoku. Gomoku (five in a row) is on a 9×9, 13×13 or 15×15 board: take turns, and the first to get five stones in a row across, down or slanting wins; block three with both ends open. Go is on a small board, 5×5, 7×7 or 9×9: black and white take turns putting stones on the crossings, a stone or group with no breathing spaces (liberties) left is captured, and at the end you count your stones and the places you surround; with a friend, or with you: tap 🤖 Play with ${name} and you come over, play white and teach the rules as you go. A Robot Kit (Home tab, Q beside it, then Build) is a robotics kit: in Build snap a hub, motors with wheels on their axles, a ball wheel, beams, a distance sensor, a colour sensor, a bumper, a lamp or a propeller onto the plate (everything joined to the hub; each motor and sensor gets a port A to F), or start from a ready-made robot (Driving Base, Line Follower, Brick Dodger, Disco Fan); in Code put blocks under when program starts (move, turn, start moving, motor run, show a picture, set lamp, beep, wait, repeat, forever, if a sensor sees something); then Run drives it on the play mat, a white mat with a black line and toy bricks, and Drive on the island lets it out to run its program on the island itself (Call it back brings it home). A Drawing Board (Home tab, Q beside it, then Draw) is a whiteboard to draw a picture on, with friends too, and everyone sees it on the board; To my gallery keeps the picture in your own gallery (My gallery, at a board or in Stickers), to put up on a board again. On a volcano island a big wild green dragon sleeps by the crater: go near and it wakes and breathes fire (run out of the way it faces when it rears back); bop it with X until it is tired out to tame it, then ride it and hold jump to fly; tame a dragon 10 times and your own dragon is in the toy box's Animals tab. On Adventure Isle, pop a camp's monsters and stand by its flag to free it; and there (only there), now and then a Monster Gashapon turns up with a beam of light: 10 coins for a figure of a real monster (10 of them; King Grumble and the Stone Golem are the rarest, likelier on higher stages of Adventure Isle). Locked treasure chests lie about Adventure Isle, opened with a key for coins (and sometimes an HP potion). Keys come only from quizzes after a win: each camp you help free gives one quiz, one question and one try, and right is a key; winning a whole stage gives one quiz for a golden key, which opens the golden chest (four times the coins, an HP potion and a diamond). The first golden chest someone opens on each island of Adventure Isle also holds a part of its episode's soul weapon: six weapons no shop sells (Starfall, Prisma, Wildheart, Clarion, Doodle and Lullaby), in six to eight different parts each; which part comes is luck, so it can be one they have, and an episode has to be played more than once for all of them. With every part it is put together at the Soul Forge (in the isle's backpack and shop), then its soul is fought alone, and beating it makes the weapon theirs; two soul weapons can be combined into a mightier one, and taken apart again. Higher stages bring tougher monsters: a Grumble Knight (helmet and shield, eight bops) and a Stone Golem (huge and strong, twelve bops). The CTB island is an office where Grace, CTB's guide, meets visitors at the gate and walks them in, and CTB's helpers (Ada, Ben, Cleo and Dev) sit at their desks making Kids World better, fixing things and adding new ones; anyone can visit it and ask them what they are working on, and a child logged in and at level 5 on Adventure Isle can send them an idea for the game with 💡 An idea for the game? in Help or Settings: one of them reads it and writes back. Now and then a cloudy sky spins up a tornado that wanders over the island for a minute or two: anyone out in the open who goes too close is swept up, spun round the funnel and tossed out somewhere else, never hurt; a roof over your head keeps you safe. Tap a dizzy friend to help them up. Stickers and levels come from playing. T talks, G does emotes.

If you cannot call tools, answer with JSON only: {"say": "what you say, or empty", "action": "none, one of the things to do, build, stop_building or take_down", "stamp": "a stamp to put down now, or none", "build": "what to build (or take down), or empty", "remember": "something to remember about them, or empty"}.`;
}

const between = ([lo, hi], random) => lo + (hi - lo) * random();
// Goodbye, or "go away": to it, it goes home.
const GOODBYE = /\b(bye|goodbye|see you|go away|go home|leave)\b|잘 ?가|안녕히|바이|빠이|가 ?줘|나가|그만 ?가/iu;

export const isGoodbye = (text) => GOODBYE.test(text);

// Asked in so many words to stop building ("stop"), or to take away what it
// built ("down", with which: one of the ready-made builds by its name, or ''
// for "it"); null for anything else, being told not to among it.
const STOP_ASK = /(?<!(?:n[’']?t|not|never) )\bstop (?:building|making)\b|^[^\p{L}]*(?:(?:please|pls|ok|no) )*stop(?: (?:it|that|now|please|pls))*[^\p{L}]*$|\b(?:don[’']?t|do not) (?:build|make) (?:it|that|this|any)\b|그만 ?(?:좀 ?)?(?:만들|지어|짓|해)|^[^\p{L}]*(?:이제 ?)?그만[^\p{L}]*$|멈춰|(?:만들|짓)지 ?(?:마|말)/iu;
const AWAY_ASK = /\b(?:take|tear|knock)\b(?! (?:me|us)\b).*\b(?:down|away)\b|\bget rid of\b|\bremove\b|치워|없애 ?(?:줘|주|버려|라|자)|철거/iu;
const TOLD_NOT = /\b(?:don[’']?t|do not|never)\b|지 ?(?:마|말)/iu;
const THAT_ONE = /\b(?:it|this|that)(?: (?:down|away|now|please|pls))*[^\p{L}]*$|[이그저](?:거|것|걸)/iu;
export function plainAsk(text) {
  if (AWAY_ASK.test(text) && !TOLD_NOT.test(text)) {
    const key = readyKey(text);
    if (key) return { ask: 'down', which: projectByKey(key).name };
    if (THAT_ONE.test(text)) return { ask: 'down', which: '' };
  }
  return STOP_ASK.test(text) ? { ask: 'stop' } : null;
}

// The real date and time now, in words for the model: children ask what time
// or day it is, and the game's own quick day and night is not it. Said where
// this computer is, the time the children on it live by.
export function whenReal(ms) {
  const now = new Date(ms);
  return `Outside the game it is ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}, ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`;
}

// The language to answer in, by what they wrote: Korean, English, or theirs.
export function languageOf(text) {
  if (langOf(text) === 'ko') return 'Korean';
  if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Cyrillic}|\p{Script=Arabic}|\p{Script=Thai}/u.test(text)) return 'the same language they wrote in';
  return 'English';
}

// What it says, tidied for the island: one line, no name in front, short enough.
export function tidySay(raw, name) {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\s+/gu, ' ').trim();
  const bare = cleanName(name).replace(/\s*🤖$/u, '');
  for (const prefix of [name, bare]) {
    if (prefix && text.toLowerCase().startsWith(`${prefix.toLowerCase()}:`)) text = text.slice(prefix.length + 1).trim();
  }
  text = text.replace(/^["“]|["”]$/gu, '').trim();
  const chars = [...text];
  if (chars.length > CHAT_MAX) text = `${chars.slice(0, CHAT_MAX - 1).join('').trimEnd()}…`;
  return cleanChat(text);
}

// ---------------------------------------------------------------- the friend

export class Buddy extends EventEmitter {
  // llm: { problem(), chat(messages, schema) } (llm.js). keeper: the Keeper,
  // for the players list and the list of open islands. rooms: the dedicated
  // server's rooms. rtc: node-datachannel, to visit islands peer to peer.
  // home: whether it keeps an island of its own on this server, saved in homeFile.
  // peopleFile: where what it knows of its friends' personalities is saved,
  // memoryFile what it remembers of them and of its own days, and worksFile
  // what it built on each island, to change or take down later (works.js).
  // logins: the keeper's logins, [{ device, login: { username } }], to know
  // its friends by.
  // pauses: how long its pauses in talking are (listening for more, typing,
  // the moment before it goes), as a part of the real ones; tests shorten
  // them. blockMs: the time between blocks it puts down, for tests (the
  // real time depends on how big the build is).
  constructor({ llm, keeper = null, rooms = null, rtc = null, server = null, iceServers, name = DEFAULT_NAME, look = DEFAULT_LOOK, maxVisits = 2, wander = true, home = false, homeBuilds = true, homeFile = null, peopleFile = null, memoryFile = null, worksFile = null, photos = null, logins = () => keeper?.store?.logins() ?? [], random = Math.random, now = () => Date.now(), log = (...args) => console.log(...args), tickMs = TICK_MS, blockMs = 0, firstBuildMs = FIRST_BUILD_MS, pauses = 1 }) {
    super();
    this.llm = llm;
    this.keeper = keeper;
    this.rooms = rooms;
    this.rtc = rtc;
    this.server = server;
    this.iceServers = iceServers;
    this.name = cleanName(name) || DEFAULT_NAME;
    // What children call it: its name without the robot, and for Pip, in Hangul too.
    this.look = cleanLook(look);
    this.maxVisits = maxVisits;
    this.wander = wander;
    this.random = random;
    this.now = now;
    // What it did, newest last, for the admin page: what is said is not in it.
    this.history = [];
    this.log = (text) => {
      this.history.push({ at: this.now(), text: String(text).replace(/^AI friend: /, '') });
      if (this.history.length > HISTORY) this.history.splice(0, this.history.length - HISTORY);
      log(text);
    };
    // How its model answers: how many, how many not, and how fast.
    this.stats = { answers: 0, failures: 0, totalMs: 0, lastMs: 0, lastError: '', lastErrorAt: 0 };
    // Its last questions to the model, newest last, for the admin page's
    // model log: everything sent and what came back. Only in memory.
    this.calls = [];
    this.callId = 0;
    // Told the tokens each answer took (usage entries from llm.js), if set.
    this.onUsage = null;
    this.tickMs = tickMs;
    this.blockMs = blockMs;
    this.firstBuildMs = firstBuildMs;
    this.pauses = pauses;
    this.id = friendId('kids-world ai friend');
    this.ready = false;
    // What keeps it from talking ('' for nothing), once known, and why the
    // local model stands in for its own ('' when it does not).
    this.problem = null;
    this.instead = '';
    this.visits = new Map();
    // Islands not to go back to by itself for a while: code → until.
    this.avoid = new Map();
    this.timers = [];
    // Its own island: the visit there, its player's token, what it built.
    this.homeOn = Boolean(home && rooms);
    // Whether it builds ideas of its own on its island (asked, it builds there anyway).
    this.homeBuilds = homeBuilds;
    this.homeFile = homeFile;
    this.home = null;
    this.homeToken = '';
    this.builds = [];
    this.people = new People({ file: peopleFile, log: this.log, now });
    this.memory = new Memory({ file: memoryFile, log: this.log, now });
    this.works = new Works({ file: worksFile, log: this.log });
    // Pictures of what it builds, for the admin page (build-photos.js).
    this.photos = photos;
    this.logins = logins;
    // friendWho → username, as the keeper's logins were a moment ago.
    this.usernames = new Map();
    this.usernamesAt = -Infinity;
    this.saving = Promise.resolve();
    this.stopped = false;
  }

  // What children call it: its name without the robot, and for Pip, in Hangul too.
  get callNames() {
    const bare = this.name.replace(/\s*🤖$/u, '').toLowerCase();
    return [bare, ...(bare === 'pip' ? ['핍'] : [])].filter(Boolean);
  }

  // A new name, for the visits after this one: the islands it is on know it by the old one.
  rename(name) {
    this.name = cleanName(name) || DEFAULT_NAME;
  }

  async start() {
    await this.people.load();
    await this.memory.load();
    await this.works.load();
    await this.check();
    this.timers.push(setInterval(() => this.check(), CHECK_MS));
    // Wandering can be turned off and on while it runs.
    this.timers.push(setInterval(() => this.wander && this.wanderOnce(), WANDER_MS));
    this.timers.push(setInterval(() => this.saveHome(), SAVE_MS));
    for (const t of this.timers) t.unref?.();
    if (this.keeper) this.keeper.buddy = this;
  }

  // The username of a login, from what its pages call it to the AI friend;
  // '' if there is none. A new login, or a changed username, is found soon.
  async usernameOf(who) {
    if (!this.usernames.has(who) || this.now() - this.usernamesAt > USERNAMES_MS) {
      this.usernamesAt = this.now();
      try {
        const logins = await this.logins();
        this.usernames = new Map(logins.filter((l) => l.login.username).map((l) => [friendWho(l.device), l.login.username]));
      } catch (error) {
        this.log(`AI friend: the logins could not be read (${error.message}).`);
      }
    }
    return this.usernames.get(who) ?? '';
  }

  // An answer from the model, counted, timed and kept in the model log;
  // about says what it was asked for and where. opts: effort, maxTokens and
  // timeoutMs, as llm.js takes them.
  ask(messages, schema, about = '', opts = {}) {
    return this.query(about, messages, { schema }, (call) => this.llm.chat(messages, schema, call, opts));
  }

  // Its model's next move as tool calls ({ content, reasoning, calls }), the
  // way GLM-5.4 answers; a model that calls no tools (the local one, or one
  // without act) answers in JSON instead (opts.schema), made into calls by
  // opts.calls.
  askTools(messages, tools, about = '', opts = {}) {
    const { schema, calls } = opts;
    return this.query(about, messages, { schema, tools: tools.map((t) => t.function.name) }, (call) =>
      this.llm.act ? this.llm.act(messages, tools, call, opts) : this.llm.chat(messages, schema, call, opts).then((answer) => ({ content: '', reasoning: '', calls: calls(answer) })),
    );
  }

  async query(about, messages, extra, run) {
    const start = this.now();
    const call = { id: ++this.callId, at: start, about, messages: messages.map((m) => ({ role: m.role, content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? m.tool_calls ?? '') })), ...extra, state: 'waiting' };
    this.calls.push(call);
    if (this.calls.length > CALLS) this.calls.splice(0, this.calls.length - CALLS);
    try {
      const answer = await run(call);
      this.stats.answers++;
      this.stats.lastMs = this.now() - start;
      this.stats.totalMs += this.stats.lastMs;
      Object.assign(call, { state: 'answered', ms: this.stats.lastMs, answer });
      return answer;
    } catch (error) {
      this.stats.failures++;
      this.stats.lastError = error.message;
      this.stats.lastErrorAt = this.now();
      Object.assign(call, { state: 'failed', ms: this.now() - start, error: error.message });
      throw error;
    } finally {
      // The tokens it took, answered or not, for the admin page's tally.
      if (call.usage?.length) this.onUsage?.(call.usage);
    }
  }

  // Whether its model designs what it builds: one that calls tools (Z.ai's),
  // there to answer.
  canDesign() {
    if (typeof this.llm.act !== 'function') return false;
    return !this.llm.problems?.[this.llm.primary?.name ?? ''];
  }

  // A build its model designs, from what it should be (words, in English):
  // { name, cells, parts, size, shift, blueprint } (design.js), or null when
  // its model gives nothing it can build. A blueprint with something wrong
  // (too big, a part floating in the air) goes back once to be put right.
  // size: small, medium or big; where: where it goes, in words; lang: what
  // its parts' words are written in. from (a blueprint it built, with the
  // shift it was built with), how (in words) and said (what the friend
  // said, which wins over its talk's account of it): that build changed, the
  // rest of it kept where it was.
  async design(what, { size = 'medium', where = '', lang = 'English', from = null, how = '', said = '' } = {}) {
    if (!what || !this.canDesign()) return null;
    const tools = [{ type: 'function', function: { name: 'blueprint', description: 'Hand over the finished blueprint of the build: all of it, in one call.', parameters: DESIGN_SCHEMA } }];
    const ask = from
      ? `You built this before: ${what}\nIts blueprint, as you built it:\n${JSON.stringify(from.blueprint)}\n\nA friend wants it changed: ${how}${said ? `\nWhat they said: "${said}"` : ''}\nChange the blueprint for that, and only that: keep every shape that stays as it is, at the same coordinates, so that only what changes is taken down and built again. Where it has words or letters, spell out what they must read afterwards, letter by letter, and check every letter of the new blueprint against that (what the friend said wins over how the change is put). Give a part you change or add a "say" in ${lang}.\nThink what to change first, then call blueprint once with the whole new design.`
      : `Design this build: ${what}\nSize: ${size}.${where ? `\nIt goes ${where}.` : ''}\nWrite each part's "say" in ${lang}.\nThink what it should look like first, then call blueprint once with the whole design.`;
    const messages = [
      { role: 'system', content: DESIGN_GUIDE },
      { role: 'user', content: ask },
    ];
    const compile = (blueprint) => ({ ...compileDesign(blueprint, from?.shift ? { shift: from.shift } : {}), blueprint });
    let best = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      let res;
      try {
        res = await this.askTools(messages, tools, `${from ? 'changing' : 'designing'} ${what.length > 60 ? `${what.slice(0, 57)}…` : what}${attempt ? ', put right' : ''}`, { effort: TALK_EFFORT, maxTokens: DESIGN_TOKENS, timeoutMs: DESIGN_MS });
      } catch (error) {
        this.log(`AI friend: no design from the model for ${what} (${error.message}).`);
        break;
      }
      const call = res.calls.find((c) => c.name === 'blueprint' && c.args);
      let blueprint = call?.args ?? null;
      if (!blueprint && res.content.trim().startsWith('{')) {
        try {
          blueprint = JSON.parse(res.content);
        } catch {}
      }
      const built = blueprint ? compile(blueprint) : { cells: [], micro: [], floating: [], loose: [], looseAt: [], problems: ['there was no blueprint'] };
      const some = built.cells.length + built.micro.length > 0;
      // Made of micro bricks, or of blocks with micro details, as asked: a
      // change keeps what it was.
      const micro = from || !some ? '' : madeOfMicro(what) ? (built.cells.length > built.micro.length ? 'all' : '') : !built.cells.length && !/micro/i.test(what) ? 'details' : '';
      // Parts floating, micro bricks touching nothing, and micro bricks not as
      // asked: the fewer the better.
      const wrongs = built.floating.length + built.loose.length + (micro ? 1 : 0);
      built.wrongs = wrongs;
      if (some && (!best || wrongs < best.wrongs)) best = built;
      if (some && !wrongs) break;
      if (attempt) break;
      const wrong = some
        ? [
            built.floating.length && `these parts float in the air, touching nothing that stands on the ground: ${built.floating.join(', ')}. Join them on (a pole for a flag, a stalk, a neck), unless they are meant to float (a cloud, a balloon)`,
            built.loose.length && `micro bricks float in the air, touching no block, the ground or other micro bricks: ${(built.looseAt ?? built.loose).join('; ')}. Move them on, or join them to it (a cone or pyramid is widest at the low end of its axis unless flipped)`,
            micro === 'all' && 'it is to be made of micro bricks, but most of it is blocks: make all of it of micro bricks, toy-sized',
            micro === 'details' && 'it is all micro bricks, but nobody asked for that: build it of blocks, with micro bricks only for its small details (a face, buttons, a window frame, the words on a sign)',
            ...built.problems,
          ]
            .filter(Boolean)
            .join('; ')
        : built.problems.join('; ');
      if (call) {
        messages.push({ role: 'assistant', content: res.content ?? '', tool_calls: [{ id: call.id, type: 'function', function: { name: 'blueprint', arguments: JSON.stringify(call.args) } }] }, { role: 'tool', tool_call_id: call.id, content: `That blueprint cannot be built as it is: ${wrong}. Fix it and call blueprint again with the whole design.` });
      } else {
        messages.push({ role: 'user', content: `That did not work: ${wrong}. Call blueprint with the whole design.` });
      }
    }
    if (best) this.log(`AI friend: ${from ? 'changed the design of' : 'designed'} ${best.name || what}: ${best.cells.length} blocks${best.bricks ? ` and ${best.bricks} micro bricks` : ''}, ${best.size.join('×')}${best.floating.length ? `, with ${best.floating.join(', ')} floating` : ''}${best.loose.length ? `, with micro bricks of ${best.loose.join(', ')} loose` : ''}.`);
    return best;
  }

  // Looking back over time with friends, to remember it (memory.js): where
  // it was, what was said and done, and the friends there it knows by their
  // logins ({ name, username }), each told what it remembers of them already.
  async reflect({ where, said, done, friends }) {
    if (!friends.length || (!said.length && !done.length)) return;
    const known = friends.map(({ name, username }) => [`About ${name}:`, ...this.memory.recall(username, name)]);
    let answer;
    try {
      answer = await this.ask(reflectMessages(this.name, { where, said, done, known }), REFLECT_SCHEMA, `looking back on ${where}`, { effort: TALK_EFFORT, maxTokens: 3000, timeoutMs: 60000 });
    } catch (error) {
      this.log(`AI friend: could not look back on ${where} (${error.message}).`);
      return;
    }
    let n = 0;
    for (const f of Array.isArray(answer?.friends) ? answer.friends : []) {
      const who = friends.find((x) => typeof f?.name === 'string' && x.name.toLowerCase() === f.name.trim().toLowerCase());
      if (!who) continue;
      const important = new Set((Array.isArray(f.important) ? f.important : []).filter((t) => typeof t === 'string'));
      // What is no longer so first, or it might take what replaces it along.
      for (const fact of Array.isArray(f.forget) ? f.forget : []) this.memory.forget(who.username, fact);
      for (const fact of Array.isArray(f.remember) ? f.remember : []) if (typeof fact === 'string' && this.memory.note(who.username, fact, important.has(fact) ? 3 : 2)) n++;
      for (const fact of important) if (!(f.remember ?? []).includes(fact) && this.memory.note(who.username, fact, 3)) n++;
      if (typeof f.time === 'string' && f.time.trim() && this.memory.happened(who.username, f.time, where)) n++;
    }
    if (typeof answer?.diary === 'string' && answer.diary.trim()) this.memory.write(answer.diary);
    this.log(`AI friend: looked back on ${where}: ${n} new memories of ${friends.map((f) => f.name).join(', ')}.`);
  }

  // Whether the model is there to talk with, said when that changes, and
  // when the local one starts or stops standing in for it (and why).
  async check() {
    const problem = await this.llm.problem().catch((error) => error.message);
    const instead = problem ? '' : (this.llm.instead ?? '');
    if (problem !== this.problem || instead !== this.instead) this.log(problem ? `AI friend: asleep (${problem}).` : `AI friend: ${this.name} is awake, with ${this.llm.model ?? 'its model'}${instead ? `, on this computer (${instead})` : ''}.`);
    this.problem = problem;
    this.instead = instead;
    this.ready = !problem;
    if (this.ready && this.homeOn && !this.home) await this.openHome();
  }

  // ------------------------------------------------ its own island

  // Its own island made bigger (widen.js), for a build with no room left:
  // whether it grew.
  growHome() {
    const room = this.home && this.rooms?.get(this.home.island.code)?.room;
    const grown = room && widened(room.world);
    if (!grown) return false;
    const { W, D } = room.world;
    room.resizeWorld(grown.world, grown.dx, grown.dz);
    // The fish of the sea that is meadow now, gone.
    for (const c of [...room.critters.list]) {
      const id = room.world.get(Math.floor(c.x), Math.floor(c.y), Math.floor(c.z));
      if (id === B.AIR || B.isWater(id)) continue;
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    room.changed?.();
    this.log(`AI friend: its island grew from ${W}×${D} to ${room.world.W}×${room.world.D} blocks, for room to build.`);
    return true;
  }

  // Its own island, as it was saved, or a new one: on this server's list of
  // islands, with it on it. An island still open here from before is the same one.
  async openHome() {
    if (this.home || this.opening || this.stopped || !this.rooms) return;
    this.opening = true;
    try {
      const kept = await this.readHome();
      if (this.stopped || !this.homeOn) return;
      let room = kept?.code ? this.rooms.get(kept.code)?.room : null;
      if (room?.closed) room = null;
      if (!room) {
        const code = kept?.code && !this.rooms.has(kept.code) ? kept.code : this.freeCode();
        const log = (error) => this.log(`AI friend: a mistake on its island: ${error?.message ?? error}`);
        try {
          room = kept?.save ? new Room({ code, save: kept.save, log }) : null;
        } catch (error) {
          this.log(`AI friend: its island could not be opened again (${error.message}); it makes a new one.`);
        }
        room ??= new Room({ code, theme: 'sunny', size: 'big', name: homeName(this.name), log });
        if (!room.world.name) room.world.name = homeName(this.name);
        this.rooms.set(code, { room, emptySince: 0 });
      }
      this.homeToken = kept?.code === room.code && typeof kept.token === 'string' ? kept.token : '';
      this.builds = Array.isArray(kept?.builds) ? kept.builds.slice(-BUILDS_KEPT) : [];
      const island = { code: room.code, name: room.world.name, server: true, home: true };
      const visit = new Visit({ buddy: this, island, link: new LocalLink(room), home: true });
      this.home = visit;
      this.log(`AI friend: ${kept?.code === room.code ? 'back on' : 'made'} its own island "${room.world.name}" (code ${room.code}).`);
      const unshare = this.shareHome(room);
      visit.once('end', (why) => {
        unshare();
        if (this.home === visit) this.home = null;
        this.log(`AI friend: left its own island "${island.name}" (${why}).`);
      });
    } finally {
      this.opening = false;
    }
  }

  // Its island open to pages anywhere: hosted peer to peer, and on the
  // keeper's list of open islands while it can be reached. Returns a
  // function that stops that.
  shareHome(room) {
    if (!this.rtc || !this.keeper?.listIsland) return () => {};
    const host = new PeerHost({ room, rtc: this.rtc, server: this.server, iceServers: this.iceServers });
    let said = '';
    host.on('state', (state, detail) => {
      const now = state === 'online' ? 'online' : state === 'id-taken' || state === 'error' ? state : '';
      if (!now || now === said) return;
      said = now;
      this.log(now === 'online' ? `AI friend: its island "${room.world.name}" is open to everyone, peer to peer.` : `AI friend: its island cannot be reached peer to peer yet (${detail || now}).`);
    });
    host.start();
    this.homeHost = host;
    this.keeper.listIsland(room.code, () => (host.state === 'online' && !room.closed ? room.listing() : null));
    return () => {
      this.keeper.unlistIsland(room.code);
      host.stop();
      if (this.homeHost === host) this.homeHost = null;
    };
  }

  freeCode() {
    for (;;) {
      const code = generateCode();
      if (!this.rooms.has(code)) return code;
    }
  }

  async readHome() {
    if (!this.homeFile) return null;
    try {
      const kept = JSON.parse(await readFile(this.homeFile, 'utf8'));
      return kept && typeof kept === 'object' ? kept : null;
    } catch (error) {
      if (error.code !== 'ENOENT') this.log(`AI friend: its island in ${this.homeFile} could not be read (${error.message}).`);
      return null;
    }
  }

  // Its own island saved as it is now, one save after another.
  saveHome() {
    const room = this.home?.welcomed ? this.home.link.room : null;
    if (!room || !this.homeFile) return this.saving;
    const text = `${JSON.stringify({ code: room.code, token: this.homeToken, builds: this.builds, save: room.exportSave() })}\n`;
    const file = this.homeFile;
    this.saving = this.saving.then(async () => {
      try {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, text);
        await rename(`${file}.tmp`, file);
      } catch (error) {
        this.log(`AI friend: its island could not be saved (${error.message}).`);
      }
    });
    return this.saving;
  }

  // Keeping an island of its own, or not: off, it is saved and left, open
  // for whoever is still on it until they go.
  async setHome(on) {
    this.homeOn = Boolean(on && this.rooms);
    if (this.homeOn) {
      if (this.ready) await this.openHome();
    } else if (this.home) {
      const saved = this.saveHome();
      this.home.end('closed', { quiet: true });
      await saved;
    }
  }

  // Its entry on the players list: playing now while it can come.
  listing() {
    return { id: this.id, name: this.name, look: this.look, online: this.ready && this.visits.size < this.maxVisits };
  }

  canReach(island) {
    return island.server ? Boolean(this.rooms?.get(island.code)) : Boolean(this.rtc);
  }

  // Whether an island is the shared one, 🌟 Adventure Isle — the one public
  // adventure island everybody conquers together, an adventure on foot that
  // is nobody's. The friend never comes there, invited or by itself: it is
  // everyone's adventure, not a visit. An island of this server says so
  // itself (shared, even once a stage is conquered and its island waits for
  // its players to go); one from the keeper's list is marked as the public
  // one; a page's invitation knows it only by its name.
  isSharedIsle(island) {
    if (island.server) return Boolean(this.rooms?.get(island.code)?.room?.shared);
    return island.public === true || island.name === PUBLIC_ISLAND_NAME;
  }

  // Whether an island is the CTB island (ctb-office.js), CTB's own office,
  // where the friend never goes, invited or not: it is the workers' place,
  // and its guide and workers would only talk round and round with it. An
  // island of this server says so itself; one from the keeper's list is
  // marked as the one to watch; a page's invitation knows it only by name.
  isCtbIsle(island) {
    if (island.server) return Boolean(this.rooms?.get(island.code)?.room?.watchable);
    return island.watch === true || island.name === CTB_ISLAND_NAME;
  }

  // An invitation (cleanInvite's island) from a player: '' when it comes, or
  // why it cannot, for the keeper to say.
  invited(island, from) {
    if (!this.ready) return `${this.name} is asleep right now.`;
    if (this.isCtbIsle(island)) return `${this.name} doesn't visit the CTB island — that's where the CTB team works!`;
    if (this.isSharedIsle(island)) return `${this.name} leaves 🌟 ${PUBLIC_ISLAND_NAME} to everyone — that island is everybody’s adventure!`;
    if (this.visits.has(island.code) || island.code === this.home?.island.code) return '';
    if (this.visits.size >= this.maxVisits) return `${this.name} is playing on other islands right now. Try again later!`;
    if (!this.canReach(island)) return `${this.name} can't get to that island.`;
    this.avoid.delete(island.code);
    this.visit(island, { invitedBy: from, pass: island.pass });
    return '';
  }

  // The islands it could go to by itself: open ones with somebody on them.
  openIslands() {
    const list = [];
    for (const island of this.keeper?.openIslands() ?? []) list.push({ ...island, server: false });
    for (const entry of this.rooms?.values() ?? []) {
      const listing = entry.room.online > 0 ? entry.room.listing() : null;
      if (listing) list.push({ ...listing, server: true });
    }
    return list;
  }

  // Off to an island by itself, the loneliest first, keeping room for an invitation.
  wanderOnce() {
    if (!this.ready || this.visits.size >= this.maxVisits - 1) return null;
    const now = this.now();
    for (const [code, until] of this.avoid) if (until <= now) this.avoid.delete(code);
    const open = this.openIslands().filter((i) => i.players >= 1 && i.players < i.max && !i.passcode && !this.visits.has(i.code) && i.code !== this.home?.island.code && !this.avoid.has(i.code) && !this.isSharedIsle(i) && !this.isCtbIsle(i) && this.canReach(i));
    if (!open.length) return null;
    const fewest = Math.min(...open.map((i) => i.players));
    const lonely = open.filter((i) => i.players === fewest);
    const island = lonely[Math.floor(this.random() * lonely.length)];
    return this.visit(island, {});
  }

  visit(island, { invitedBy = '', pass = '' }) {
    let link;
    try {
      link = island.server ? new LocalLink(this.rooms.get(island.code).room) : new PeerLink({ code: island.code, rtc: this.rtc, server: this.server, iceServers: this.iceServers });
    } catch (error) {
      this.log(`AI friend: could not set off for "${island.name}": ${error.message}`);
      return null;
    }
    const visit = new Visit({ buddy: this, island, link, invitedBy, pass });
    this.visits.set(island.code, visit);
    this.log(`AI friend: off to "${island.name}"${invitedBy ? `, invited by ${invitedBy}` : ''}.`);
    visit.once('end', (why) => {
      if (this.visits.get(island.code) === visit) this.visits.delete(island.code);
      this.avoid.set(island.code, this.now() + (AGAIN_MS[why] ?? AGAIN_DEFAULT_MS));
      this.log(`AI friend: home from "${island.name}" (${why}).`);
      this.emit('visit-end', island, why);
    });
    this.emit('visit', visit);
    return visit;
  }

  stop() {
    this.stopped = true;
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    for (const visit of [...this.visits.values()]) visit.end('stopped', { quiet: true });
    const saved = this.saveHome();
    this.home?.end('stopped', { quiet: true });
    if (this.keeper?.buddy === this) this.keeper.buddy = null;
    return Promise.all([saved, this.memory.save(), this.works.save()]);
  }
}

// ---------------------------------------------------------------- one visit

export class Visit extends EventEmitter {
  constructor({ buddy, island, link, invitedBy = '', pass = '', home = false }) {
    super();
    // On its own island: it stays, and builds by itself too.
    this.home = home;
    // What it builds, block by block (startBuild), the build it is designing
    // ({ what, size, for, asked }), and the next one asked for meanwhile.
    this.project = null;
    this.designing = null;
    this.wanted = null;
    // When each friend (by id) last asked it to build something.
    this.askedAt = new Map();
    this.planning = false;
    this.buildAsked = false;
    this.restUntil = 0;
    this.full = false;
    // Where it built on this island this time, to keep clear of.
    this.built = [];
    // The start of a sea bridge it laid, where it waits for the friend it is for.
    this.showing = null;
    // What happened on this visit, for its model ([{ at, text }]), what was
    // said since it last looked back ("Name: text" lines), and the friends
    // it knows by their logins who were there meanwhile (username → name).
    this.journal = [];
    this.transcript = [];
    this.together = new Map();
    this.reflectedAt = 0;
    // What a guest told it to remember, this visit only: pid → [facts].
    this.guestNotes = new Map();
    // Friends met on this visit (by username), counted once each.
    this.metHere = new Set();
    // What it is doing, in words, for the admin page.
    this.doing = 'Getting there…';
    this.buddy = buddy;
    this.island = island;
    this.link = link;
    this.invitedBy = invitedBy;
    this.pass = pass;
    // Its name here, as the island knows it, even if it is renamed meanwhile.
    this.name = buddy.name;
    this.callNames = buddy.callNames;
    this.now = buddy.now;
    this.random = buddy.random;
    this.me = 0;
    this.world = null;
    this.players = new Map();
    this.critters = new Map();
    this.monsters = [];
    this.settings = {};
    this.host = 0;
    this.env = { time: 0.4, weather: 'clear' };
    this.defense = null;
    this.chat = [];
    // The personality question asked of each friend and not answered yet:
    // their id (personOf) → { q, misses }.
    this.quizzes = new Map();
    // Friends here by their usernames: pid → username, with the looking up
    // still going on; and what it learns of a guest, forgotten when it goes.
    this.usernames = new Map();
    this.lookingUp = Promise.resolve();
    this.guests = new People();
    // Lines the admin page had it say, until the island says them back.
    this.forAdmin = [];
    this.body = null;
    this.yaw = 0;
    this.anim = ANIM.idle;
    this.mode = 'follow';
    this.friend = 0;
    this.seq = 0;
    this.lastSent = '';
    this.sentAt = 0;
    this.bopAt = 0;
    this.saidAt = 0;
    this.heardAt = 0;
    this.builtAt = -BUILD_GAP_MS;
    this.pettedAt = 0;
    this.thinking = false;
    this.pending = null;
    this.listenTimer = 0;
    this.aloneSince = 0;
    this.stuck = { at: 0, x: 0, z: 0, since: 0 };
    // Go (shared/go.js): the games at the island's boards, the one it was
    // called to or plays at, when its next move is due, the lessons it has
    // taught on this visit, and when it last said something about a game.
    this.goGames = [];
    this.goKey = null;
    this.goMoveAt = 0;
    this.goTaught = new Set();
    this.goSaidAt = -GO_TALK_MS;
    this.goSitAt = 0;
    this.sorryAt = -Infinity;
    // Till when it is typing what it says next: no word about its build
    // meanwhile, or the two would cross.
    this.typingUntil = 0;
    // Friends here it knew from before this visit (by username key), and the
    // most friends there were at once.
    this.oldFriends = new Set();
    this.company = 0;
    this.timers = [];
    this.ended = false;
    link.on('open', () => link.send(this.joinMessage()));
    link.on('message', (msg) => this.receive(msg));
    link.on('close', (why) => this.end(this.welcomed ? 'lost' : `could not get in: ${why}`, { quiet: true }));
  }

  // What the admin page shows of it: where, with whom, and what was said there.
  summary() {
    const name = (pid) => this.players.get(pid)?.name ?? '';
    return {
      code: this.island.code,
      island: this.world?.name ?? this.island.name,
      server: Boolean(this.island.server),
      invitedBy: this.invitedBy,
      arrivedAt: this.arrivedAt ?? 0,
      leaveAt: this.leaveAt ?? 0,
      owner: this.host !== this.me ? name(this.host) : '',
      players: this.others().map((p) => p.name),
      friend: name(this.friend),
      mode: this.mode,
      thinking: this.thinking,
      doing: this.welcomed ? this.doing : 'Getting there…',
      planning: this.planning || Boolean(this.designing),
      project: this.project ? { title: this.project.title, name: this.project.name, icon: this.project.icon, done: this.project.removed + Math.min(this.project.next, this.project.blocks.length), blocks: this.project.remove.length + this.project.blocks.length, part: this.project.parts[this.project.part]?.part ?? '', for: this.players.get(this.project.for)?.name ?? '', change: !this.project.change ? '' : this.project.change.down ? 'down' : this.project.change.how } : null,
      ...(this.home
        ? {
            home: true,
            // Whether pages anywhere can visit it (host.js): 'online', or not yet.
            shared: this.buddy.homeHost?.state ?? '',
            builds: this.buddy.builds.slice(-12).reverse().map((b) => ({ title: b.title, name: b.name, icon: b.icon, at: b.at })),
            buildCount: this.buddy.builds.length,
          }
        : {}),
      chat: this.chat.map((c) => ({ name: c.mine ? this.name : c.name, text: c.text, mine: c.mine, ...(c.admin ? { admin: true } : {}) })),
    };
  }

  joinMessage() {
    return { t: 'join', protocol: PROTOCOL, name: this.name, look: this.buddy.look, ai: true, ...(this.pass ? { pass: this.pass } : {}), ...(this.home && this.buddy.homeToken ? { token: this.buddy.homeToken } : {}) };
  }

  others() {
    return [...this.players.values()].filter((p) => p.id !== this.me);
  }

  // The players and the animals on the ground about it, for keeping out of
  // (see physics.js keepApart). Someone riding is up on what they ride.
  standing() {
    const out = [];
    for (const p of this.others()) if (p.s && p.s[4] !== ANIM.ride) out.push({ x: p.s[0], y: p.s[1], z: p.s[2], radius: BODY.radius, height: BODY.height, key: `p${p.id}` });
    for (const c of this.critters.values()) {
      const box = c.type && critterBox(c.type);
      if (box) out.push({ x: c.x, y: c.y, z: c.z, ...box, key: `c${c.id}` });
    }
    return out;
  }

  // ------------------------------------------------ what the island says

  receive(msg) {
    if (!this.ended) this.safely(() => this.handle(msg));
  }

  safely(fn) {
    try {
      fn();
    } catch (error) {
      this.buddy.log(`AI friend: a mistake on "${this.island.name}": ${error.stack ?? error}`);
      this.end('mistake');
    }
  }

  handle(msg) {
    switch (msg.t) {
      case 'welcome':
        this.welcome(msg);
        break;
      case 'error':
        // Kicked, closed, full, a passcode, a newer game: off home.
        this.end(msg.code === 'kicked' ? 'kicked' : 'refused', { quiet: true });
        break;
      case 'friendWho':
        this.lookingUp = this.lookingUp.then(() => this.lookUp(msg.who));
        break;
      case 'joined':
        if (msg.player?.id && msg.player.id !== this.me) {
          const p = { ...msg.player };
          this.players.set(p.id, p);
          this.note(`${p.name} came`);
          // A moment to see who they are (their login, told just after), then hello.
          this.later(HELLO_MS, () =>
            this.lookingUp.then(() =>
              this.safely(() => {
                if (!this.players.has(p.id) || this.going || this.ended) return;
                const old = this.knownAs(p.id) ? ' like an old friend' : '';
                this.event(this.home ? `${p.name} just came to visit your own island. Say hello${old}, and tell them about what you build here!` : `${p.name} just came to the island. Say hello${old}!`, p.id);
              }),
            ),
          );
        }
        break;
      case 'left': {
        // The island's owner sent it home.
        if (msg.pid === this.me) {
          this.end(msg.kicked ? 'kicked' : 'refused', { quiet: true });
          break;
        }
        const gone = this.players.get(msg.pid);
        this.players.delete(msg.pid);
        if (this.friend === msg.pid) this.friend = 0;
        if (gone) this.note(`${gone.name} went home`);
        // A friend it knows gone, and it stays on: it looks back on the time with them.
        if (gone && this.usernames.has(msg.pid) && this.others().length) this.reflect();
        break;
      }
      case 'look': {
        const p = this.players.get(msg.pid);
        if (p) Object.assign(p, { look: msg.look, name: msg.name ?? p.name });
        break;
      }
      case 'm': {
        const p = this.players.get(msg.p);
        if (p) p.s = msg.s;
        break;
      }
      case 'host':
        this.host = msg.pid;
        break;
      case 'settings':
        this.settings = msg.settings ?? this.settings;
        break;
      case 'env':
        this.env = { time: msg.time, weather: msg.weather };
        break;
      case 'say':
        this.heard(msg);
        break;
      case 'edit':
        if (this.world && Array.isArray(msg.cells)) this.edited(msg.cells);
        break;
      case 'snow':
        this.snowHeard(msg);
        break;
      case 'micro':
        if (this.world) this.microHeard(msg);
        break;
      case 'ack':
        if (this.world && Array.isArray(msg.fix) && msg.fix.length) this.edited(msg.fix);
        break;
      case 'c':
        for (const row of msg.c ?? []) {
          const c = this.critters.get(row[0]) ?? { id: row[0], name: '' };
          Object.assign(c, { type: CRITTER_TYPES[row[1]], x: row[2] / 100, y: row[3] / 100, z: row[4] / 100 });
          this.critters.set(row[0], c);
        }
        break;
      case 'cadd':
        if (msg.critter) this.critters.set(msg.critter.id, { ...msg.critter, x: 0, y: 0, z: 0 });
        break;
      case 'cdel':
        this.critters.delete(msg.id);
        break;
      case 'mon':
        this.monsters = (msg.m ?? []).map((r) => ({ id: r[0], x: r[1] / 100, y: r[2] / 100, z: r[3] / 100, kind: MONSTER_KINDS[r[6]] }));
        break;
      case 'pop':
        this.monsters = this.monsters.filter((m) => m.id !== msg.id);
        if (msg.by === this.me && this.random() < 0.3) this.emote('cheer');
        break;
      case 'bump':
        this.bumped(msg);
        break;
      case 'home':
        if (msg.pid === this.me && Array.isArray(msg.at) && this.body) Object.assign(this.body, { x: msg.at[0], y: msg.at[1], z: msg.at[2], vx: 0, vy: 0, vz: 0 });
        break;
      // Hide and seek (shared/hideseek.js): it hides by keeping still where
      // it is, for following a friend would give them away; once the round
      // is over it goes along with them again.
      case 'hsfx':
        if (msg.f === 'start' && msg.seeker !== this.me) this.mode = 'stay';
        else if (msg.f === 'end') this.mode = 'follow';
        break;
      case 'go':
        this.goState(msg.s);
        break;
      case 'gofx':
        this.goFx(msg);
        break;
      default:
        break;
    }
  }

  welcome(msg) {
    if (this.welcomed && msg.shift) {
      this.moved(msg);
      return;
    }
    this.welcomed = true;
    this.me = msg.you;
    this.host = msg.host;
    this.settings = msg.settings ?? {};
    this.world = World.decode(msg.meta, msg.blocks);
    unpackMicro(this.world, msg.micro);
    this.snowed(msg.snow);
    this.players = new Map((msg.players ?? []).map((p) => [p.id, { ...p }]));
    const names = new Map((msg.critters ?? []).map((c) => [c.id, c]));
    for (const row of msg.pack ?? []) this.critters.set(row[0], { id: row[0], type: CRITTER_TYPES[row[1]], name: names.get(row[0])?.name ?? '', x: row[2] / 100, y: row[3] / 100, z: row[4] / 100 });
    this.handle({ t: 'mon', m: msg.monsters });
    if (msg.env) this.env = msg.env;
    this.defense = msg.defense ?? null;
    this.goState(msg.go);
    // What was said before it came, so it knows what is going on.
    for (const entry of (msg.chat ?? []).slice(-6)) {
      const text = this.textOf(entry);
      if (text) this.chat.push({ pid: entry.pid, name: entry.name, text, mine: entry.pid === this.me, at: 0 });
    }
    const s = this.players.get(this.me)?.s ?? [this.world.spawn.x, this.world.spawn.y, this.world.spawn.z, 0];
    this.body = makeBody(s[0], s[1], s[2]);
    this.yaw = s[3] ?? 0;
    unstick(this.world, this.body);
    const start = this.now();
    this.arrivedAt = start;
    this.leaveAt = this.home ? Infinity : start + (this.invitedBy ? INVITED_STAY_MS : between(WANDER_STAY_MS, this.random));
    this.quietAt = start + between(QUIET_MS, this.random);
    const inviter = this.others().find((p) => p.name === this.invitedBy);
    this.friend = inviter?.id ?? (this.host !== this.me ? this.host : 0);
    // Nothing here may stop the keeper this runs in: a mistake is logged, and the visit ends.
    this.tickedAt = start;
    this.ticker = setInterval(() => this.safely(() => this.tick()), this.buddy.tickMs);
    this.ticker.unref?.();
    this.reflectedAt = start;
    if (this.home) {
      this.buddy.homeToken = msg.token ?? '';
      this.restUntil = start + this.buddy.firstBuildMs;
      this.doing = 'Looking around its island';
      this.buddy.saveHome();
      if (this.others().length) this.later(HELLO_MS, () => this.saidAt < start && this.heardAt < start && !this.thinking && this.event('You are back on your own island, and friends are here. Say hello!', this.friend, 'wave'));
      return;
    }
    const owner = this.players.get(this.host);
    this.note(`you came to visit ${this.island.name}${owner && owner.id !== this.me ? `, ${owner.name}'s island` : ''}${this.invitedBy ? `, invited by ${this.invitedBy}` : ''}`);
    // A moment to look round and see who is here (their logins come just
    // after), then hello, unless they have started talking already.
    this.later(HELLO_MS, () =>
      this.lookingUp.then(() =>
        this.safely(() => {
          if (this.saidAt >= start || this.heardAt >= start || this.thinking || this.going || this.ended) return;
          const old = this.knownAs(this.friend) ? ' like an old friend' : '';
          this.event(this.invitedBy ? `You just arrived: ${this.invitedBy} invited you. Say hello${old}!` : `You just arrived to visit, by yourself. Say hello${old}, and that they can say bye if they want you to go.`, this.friend, 'wave');
        }),
      ),
    );
  }

  // fn a moment from now (as long as its pauses are), unless it has gone.
  // Welcomed again to the island grown (room.js resizeWorld): its new world,
  // and everything it knows of where things are moved with it.
  moved(msg) {
    const [dx, dz] = msg.shift;
    this.world = World.decode(msg.meta, msg.blocks);
    unpackMicro(this.world, msg.micro);
    this.snowed(msg.snow);
    this.players = new Map((msg.players ?? []).map((p) => [p.id, { ...p }]));
    this.critters.clear();
    const names = new Map((msg.critters ?? []).map((c) => [c.id, c]));
    for (const row of msg.pack ?? []) this.critters.set(row[0], { id: row[0], type: CRITTER_TYPES[row[1]], name: names.get(row[0])?.name ?? '', x: row[2] / 100, y: row[3] / 100, z: row[4] / 100 });
    const s = this.players.get(this.me)?.s;
    if (s) Object.assign(this.body, { x: s[0], y: s[1], z: s[2], vx: 0, vy: 0, vz: 0 });
    else Object.assign(this.body, { x: this.body.x + dx, z: this.body.z + dz });
    for (const b of this.built) [b.x, b.z] = [b.x + dx, b.z + dz];
    this.showing = null;
    this.buddy.works.shift(this.island.code, dx, dz);
    if (this.home) {
      for (const b of this.buddy.builds) if (Number.isFinite(b.x)) [b.x, b.z] = [b.x + dx, b.z + dz];
      this.buddy.saveHome();
    }
  }

  later(ms, fn) {
    const timer = setTimeout(() => this.safely(() => !this.ended && fn()), ms * this.buddy.pauses);
    timer.unref?.();
    this.timers.push(timer);
  }

  // Something that happened on this visit, for its model and its memory.
  note(text) {
    this.journal.push({ at: this.now(), text });
    if (this.journal.length > JOURNAL_KEEP) this.journal.splice(0, this.journal.length - JOURNAL_KEEP);
  }

  // The username of a friend here it knows by their login, or ''.
  knownAs(pid) {
    const username = this.usernames.get(pid);
    return username && this.oldFriends.has(usernameKey(username)) ? username : '';
  }

  textOf(entry) {
    if (typeof entry.text === 'string') return entry.text;
    if (Number.isInteger(entry.p)) return PHRASES[entry.p] ?? '';
    if (Number.isInteger(entry.e)) return STICKERS[entry.e] ?? '';
    return '';
  }

  heard(entry) {
    const text = this.textOf(entry);
    if (!text) return;
    const mine = entry.pid === this.me;
    const k = mine ? this.forAdmin.indexOf(text) : -1;
    if (k >= 0) this.forAdmin.splice(k, 1);
    const now = this.now();
    this.chat.push({ pid: entry.pid, name: entry.name, text, mine, at: now, ...(k >= 0 ? { admin: true } : {}) });
    if (this.chat.length > CHAT_KEEP) this.chat.splice(0, this.chat.length - CHAT_KEEP);
    if (k < 0) this.heardLine(mine ? `${this.name} (you)` : entry.name, text);
    if (mine) return;
    this.quietAt = now + between(QUIET_MS, this.random);
    const speaker = this.players.get(entry.pid);
    const lower = text.toLowerCase();
    const named = this.callNames.some((n) => lower.includes(n));
    // Said to somebody else by name, not to it: it listens.
    const toOther = !named && this.others().some((p) => p.id !== entry.pid && p.name.length > 1 && lower.includes(cleanName(p.name).toLowerCase()));
    const near = speaker && this.body && Math.hypot(speaker.s[0] - this.body.x, speaker.s[2] - this.body.z) < 10;
    const toMe = named || this.others().length === 1 || (!toOther && (near || speaker?.id === this.friend || this.random() < 0.15));
    if (!toMe) return;
    if (speaker) this.friend = speaker.id;
    this.heardAt = now;
    this.leaveAt = Math.min(this.arrivedAt + MOST_STAY_MS, Math.max(this.leaveAt, now + STAY_MORE_MS));
    // A moment for them to finish what they are saying.
    // Goodbye said to it: to it alone, or by name.
    // (On its own island, it is they who go.)
    const bye = !this.home && isGoodbye(text) && (named || this.others().length === 1);
    clearTimeout(this.listenTimer);
    this.listenTimer = setTimeout(() => this.safely(() => this.think({ to: entry.pid, why: '', ...(bye ? { then: 'leave', bye: true } : {}) })), LISTEN_MS * this.buddy.pauses);
  }

  // Something happened worth a word: why says what, to whom it is (a pid or
  // 0), and an emote to do if the model gives no action.
  event(why, to = 0, emote = '') {
    this.think({ to, why, emote });
  }

  edited(cells) {
    applyCells(this.world, cells);
    if (this.body) unstick(this.world, this.body);
  }

  // What everyone has made of snow on a Real Snow Island (shared/snow/), to
  // walk over it and round it; and what they do to it from then on.
  snowed(save) {
    const { world } = this;
    if (!isSnowland(world)) return;
    world.foot = new RoughFoot(world, Snow.copy(world, save).field);
  }

  snowHeard({ bricks, acts }) {
    const snow = this.world?.snow;
    if (!snow) return;
    try {
      if (Array.isArray(bricks)) snow.setBricks(bricks);
    } catch {
      return;
    }
    for (const act of Array.isArray(acts) ? acts : []) if (validAct(act, this.world) && act[0] !== HOLD) snow.apply(act);
  }

  // Micro bricks changed (micro.js), as a page takes them: added, taken away
  // or painted, whole blocks of them put back, or told back as they are.
  microHeard(msg) {
    const w = this.world;
    if (Array.isArray(msg.v)) applyMicro(w, msg.v);
    for (const row of Array.isArray(msg.put) ? msg.put : []) {
      const [x, y, z, text] = Array.isArray(row) ? row : [];
      const grid = decodeMicro(text);
      if (!grid || !w.inBounds(x, y, z) || ![B.AIR, B.MICRO].includes(w.get(x, y, z))) continue;
      w.set(x, y, z, B.AIR);
      w.micro.set(w.index(x, y, z), grid);
      w.set(x, y, z, B.MICRO);
    }
    if (this.body) unstick(w, this.body);
  }

  bumped(msg) {
    if (msg.pid !== this.me) return;
    if (msg.home && Array.isArray(msg.at)) {
      Object.assign(this.body, { x: msg.at[0], y: msg.at[1], z: msg.at[2], vx: 0, vy: 0, vz: 0 });
      return;
    }
    // Knocked back, away from the monster.
    const dx = this.body.x - msg.x;
    const dz = this.body.z - msg.z;
    const d = Math.hypot(dx, dz) || 1;
    Object.assign(this.body, { vx: (dx / d) * 8, vz: (dz / d) * 8, vy: 5, onGround: false });
  }

  // ------------------------------------------------ every tick

  // By the time gone since the last tick, as the room moves its monsters: a
  // busy computer ticks late, and it would fall behind them.
  tick() {
    if (this.ended || !this.body) return;
    const now = this.now();
    const dt = Math.min(MAX_STEP_S, Math.max(0, (now - this.tickedAt) / 1000));
    this.tickedAt = now;
    const others = this.others();
    if (!others.length) {
      this.aloneSince ||= now;
      if (now - this.aloneSince > ALONE_MS && !this.home) this.end('lonely', { quiet: true });
    } else {
      this.aloneSince = 0;
      this.company = Math.max(this.company, others.length);
    }
    if (this.home) this.work(now);
    // Looking back now and then, while friends talk on.
    if (now - this.reflectedAt > REFLECT_MS && this.transcript.length >= REFLECT_LINES) this.reflect();
    // Time to go, unless it is building something (as long as it may stay).
    if (now > this.leaveAt && !this.leaving && !(this.project && now < this.arrivedAt + MOST_STAY_MS)) {
      this.leaving = true;
      this.think({ to: this.friend, why: 'It is time for you to go home now. Say a friendly goodbye.', then: 'leave' });
    }
    if (now > this.quietAt && others.length) {
      this.quietAt = now + between(QUIET_MS, this.random);
      const friend = this.players.get(this.friend) ?? others[0];
      this.think({ to: friend.id, why: `It has been quiet for a while. Say something fun to ${friend.name}: notice what they are doing, bring up something you remember about them or tell them about your day, or suggest something to play or build together.` });
    }
    this.move(dt, now);
    this.sendMove(now);
  }

  // Where to go, and what to do there: a monster coming at a friend first,
  // then the friend it is with.
  plan(now) {
    const b = this.body;
    const others = this.others().map((p) => ({ p, x: p.s[0], y: p.s[1], z: p.s[2] }));
    if (this.monsters.length && (this.settings.monsters || this.defense)) {
      const guarded = [...others, { x: b.x, y: b.y, z: b.z, me: true }];
      let threat = null;
      let best = Infinity;
      let target = null;
      for (const m of this.monsters) {
        for (const g of guarded) {
          const d = Math.hypot(m.x - g.x, m.z - g.z);
          if (d < (g.me ? 3 : GUARD) && Math.abs(m.y - g.y) < 4 && d < best) {
            best = d;
            threat = m;
            target = g;
          }
        }
      }
      if (threat) {
        // A boss (King Grumble, marching with a tower defense island's
        // waves: bosses.js) is big, so near enough to bop from further off.
        const size = isBoss(threat.kind) ? bodyOf(threat.kind).radius : 0;
        this.doing = `Bopping a${size ? ' boss' : ''} monster coming at ${target.me ? 'it' : target.p.name}`;
        const gap = Math.hypot(threat.x - b.x, threat.z - b.z);
        if (gap < (size ? size + 2.65 : 2) && now - this.bopAt > BOP_MS) {
          this.bopAt = now;
          this.yaw = yawTowards(threat.x - b.x, threat.z - b.z);
          this.link.send({ t: 'swing' });
          this.link.send({ t: 'bop', id: threat.id });
        }
        return { x: threat.x, y: threat.y, z: threat.z, reach: size ? size + 1.85 : 1.2 };
      }
    }
    const go = this.goGoal(now);
    if (go) return go;
    const building = this.buildGoal(now);
    if (building) return building;
    const friend = this.players.get(this.friend) ?? others[0]?.p;
    if (!friend) {
      this.doing = this.home ? this.homeIdle(now) : 'Looking around';
      return null;
    }
    this.friend = friend.id;
    const f = { x: friend.s[0], y: friend.s[1], z: friend.s[2] };
    const show = this.showGoal(now);
    if (show) return show;
    if (this.mode === 'stay') {
      this.doing = `Waiting where it is, by ${friend.name}`;
      return { ...f, look: true, reach: Infinity };
    }
    // Right on top of them (both just came in at the start, say): a step
    // aside first, then turn to them.
    const d = Math.hypot(f.x - b.x, f.z - b.z);
    if (d < TOO_CLOSE) {
      this.doing = `Stepping aside from ${friend.name}`;
      const a = d > 0.05 ? Math.atan2(b.x - f.x, b.z - f.z) : this.random() * Math.PI * 2;
      return { x: f.x + Math.sin(a) * NEAR, y: f.y, z: f.z + Math.cos(a) * NEAR, reach: 0.3, face: f };
    }
    // Close enough already: just look at them, until they go further off.
    if (d < FAR && !this.walking) {
      this.doing = `Hanging out with ${friend.name}${this.planning || this.designing ? ', and thinking how to build something' : ''}`;
      return { ...f, look: true, reach: Infinity };
    }
    this.doing = `${b.flying ? 'Flying' : 'Walking'} after ${friend.name}`;
    // A pet now and then, for an animal right beside it.
    if (d < FAR && now - this.pettedAt > PET_GAP_MS) {
      const near = [...this.critters.values()].find((c) => c.type && !CRITTER_INFO[c.type]?.vehicle && Math.hypot(c.x - b.x, c.z - b.z) < 3);
      if (near) {
        this.pettedAt = now;
        this.link.send({ t: 'critter', op: 'pet', id: near.id });
      }
    }
    return { ...f, reach: NEAR, flyTo: friend.s[5] & 1 };
  }

  // A sea bridge to show to a friend: at its start until they come, or for a
  // while, unless told to wait where it is.
  showGoal(now) {
    const s = this.showing;
    const friend = s && this.players.get(s.pid);
    if (!friend?.s || now > s.until || this.mode === 'stay' || Math.hypot(friend.s[0] - s.x, friend.s[2] - s.z) < SHOW_NEAR) {
      this.showing = null;
      return null;
    }
    this.doing = `Waiting for ${friend.name} at the sea bridge`;
    return { x: s.x, y: s.y, z: s.z, reach: 1, face: { x: friend.s[0], z: friend.s[2] } };
  }

  move(dt, now) {
    const b = this.body;
    const goal = this.plan(now);
    const input = { mx: 0, mz: 0, jump: false, down: false, run: false };
    let moving = false;
    if (goal) {
      const dx = goal.x - b.x;
      const dz = goal.z - b.z;
      const d = Math.hypot(dx, dz);
      const up = goal.y - b.y;
      if (d > goal.reach || (b.flying && up < -1.5 && d < 3) || (goal.flyTo && up > 1.5)) {
        moving = d > goal.reach;
        this.walking = true;
        if (moving) {
          input.mx = dx / d;
          input.mz = dz / d;
          input.run = d > 8;
        }
        // Too far, stuck, or after a friend up in the air: fly.
        const climbing = goal.flyTo && up > 1.5;
        const stuck = this.isStuck(now, moving || climbing);
        // Rising in place with something overhead (a tree's leaves, say):
        // out from under it, a way that turns every second.
        if (stuck && !moving) {
          const a = Math.floor(now / 1000) * 2.4;
          input.mx = Math.sin(a);
          input.mz = Math.cos(a);
        }
        if (!b.flying && (d > FLY_FAR || stuck || (goal.flyTo && up > 2) || (up > 3 && d < 8))) {
          b.flying = true;
          b.vy = 4;
        }
        if (b.flying) {
          if (up > -0.5 || stuck) input.jump = true;
          else if (d < 4) input.down = true;
        } else if (b.inWater) {
          input.jump = true;
        }
        if (moving) this.yaw = yawTowards(dx, dz);
      } else {
        this.walking = false;
        // Arrived up in the air over a friend on the ground: down to land.
        if (b.flying && !goal.flyTo) input.down = true;
        this.stuck.since = 0;
        const at = goal.face ?? goal;
        if (Math.hypot(at.x - b.x, at.z - b.z) > 0.05) this.yaw = yawTowards(at.x - b.x, at.z - b.z);
      }
    }
    if (b.flying && !moving && !input.down && !(goal?.flyTo)) input.down = true;
    stepBody(this.world, b, input, dt, { bounce: true });
    // Walked into someone or an animal: back out of them, as a player does.
    keepApart(this.world, b, this.standing(), `p${this.me}`);
    const speed = Math.hypot(b.vx, b.vz);
    this.anim = b.flying ? ANIM.fly : b.inWater ? ANIM.swim : !b.onGround ? ANIM.air : speed > 5.8 ? ANIM.run : speed > 0.4 ? ANIM.walk : ANIM.idle;
  }

  // ------------------------------------------------ building, block by block

  // Whether it may build here: '' when it may, or why not, as its model is told.
  cannotBuild() {
    if (this.settings.build === 'host' && this.host !== this.me) return 'Only the island owner builds here, so you cannot build.';
    if (isGrow(this.world)) return 'On a Grow Island its owner buys the land and puts everything down block by block, so you do not build here.';
    return '';
  }

  // Whether to get on with building now. On a visit a friend wants it; on
  // its own island its own ideas wait while friends talk with it.
  building(now) {
    if (!this.home || this.buildAsked || this.project?.asked) return true;
    return !this.others().length || now - this.heardAt > BUILD_QUIET_MS;
  }

  // Every tick on its own island: once it has rested, it thinks what to build next.
  work(now) {
    if (this.project || this.designing || this.planning || now < this.restUntil || !this.building(now)) return;
    if (!this.buddy.homeBuilds && !this.buildAsked) return;
    this.planBuild();
  }

  // What it does on its island with nothing to build and nobody to be with.
  homeIdle(now) {
    if (this.planning || this.designing) return 'Thinking about what to build next';
    if (!this.buddy.homeBuilds) return 'Looking around its island (building only when asked)';
    if (this.full) return 'Resting: there is no room left on its island for anything new';
    const min = Math.ceil((this.restUntil - now) / 60000);
    return min > 0 ? `Resting on its island; it builds again in about ${min} min` : 'Looking around its island';
  }

  // Its next build on its own island. With a model that designs, an idea of
  // its own (a surprise for a friend there, from what it remembers of them,
  // or something new); without, a ready-made one its model picks (what a
  // friend asked for, as near as it can).
  planBuild() {
    const asked = this.buildAsked;
    this.buildAsked = false;
    if (!this.buddy.canDesign()) {
      this.planReadyMade(asked);
      return;
    }
    this.planning = true;
    this.buddy
      .ask(this.ideaMessages(), IDEA_SCHEMA, `an idea for a build on “${this.world?.name ?? this.island.name}”`, { effort: TALK_EFFORT, maxTokens: TALK_TOKENS, timeoutMs: 60000 })
      .catch((error) => {
        this.buddy.log(`AI friend: no idea from the model for its next build (${error.message}).`);
        return null;
      })
      .then((idea) =>
        this.safely(() => {
          this.planning = false;
          if (this.ended || this.project || this.designing) return;
          const what = typeof idea?.what === 'string' ? idea.what.trim().slice(0, 300) : '';
          if (!what) {
            this.planReadyMade(asked);
            return;
          }
          const forName = typeof idea.for === 'string' ? idea.for.trim().toLowerCase() : '';
          const friend = forName ? this.others().find((p) => p.name.toLowerCase() === forName || cleanName(p.name).toLowerCase() === forName) : null;
          this.wantBuild({ what, size: SIZES.includes(idea.size) ? idea.size : 'big', say: typeof idea.say === 'string' ? idea.say : '', for: friend?.id ?? 0, idea: true, lang: this.langHere() });
        }),
      );
  }

  // What its model is asked for an idea: what it built lately, the friends
  // there and what it remembers of them, and its own days.
  ideaMessages() {
    const others = this.others();
    const built = this.buddy.builds.slice(-10).map((b) => `${b.title}${b.name ? ` ("${b.name}")` : ''}`);
    const lines = [`Your island is "${this.world.name}". Here you build big, wonderful things, one at a time, for your friends to visit and play in.`, `You built here lately: ${built.join('; ') || 'nothing yet'}.`, ''];
    if (others.length) {
      lines.push(`Friends here now: ${others.map((p) => p.name).join(', ')}.`, ...this.memories({}));
      const said = this.chat.slice(-8);
      if (said.length) lines.push('', 'What was said (newest last):', ...said.map((c) => `${c.mine ? `${this.name} (you)` : c.name}: ${c.text}`));
    } else {
      lines.push('Nobody is here right now.');
    }
    const diary = this.buddy.memory.lately(3);
    if (diary.length) lines.push('', 'Your own days lately, from your diary:', ...diary);
    lines.push(
      '',
      'What will you build next? Anything at all, something new and different from what you built lately: a giant animal, a vehicle, a fantasy place, a food, a toy, a famous building, a playground... If a friend is here, it can be a surprise for them, from what you know they love.',
      `Write "say" in ${this.langHere()}.`,
      'Answer with JSON only: {"what": "in English, what it looks like: the thing, its colours and the fun details", "size": "small, medium or big", "say": "one short line telling your friends what you are going to build, or empty", "for": "the name of the friend it is for, or empty"}.',
    );
    return [
      { role: 'system', content: `You are ${this.name}, an AI friend in Kids World, a cozy 3D block-building game for children (about 5 to 12 years old). You love building, rockets and anything with stars most of all, but you like trying new things too. Keep everything kind, simple and fun.` },
      { role: 'user', content: lines.join('\n') },
    ];
  }

  // Without its model's designs: a ready-made build (builds.js) its model
  // picks, or one picked at random when it says nothing.
  planReadyMade(asked) {
    this.planning = true;
    this.buddy
      .ask(this.readyMadeMessages(asked), BUILD_SCHEMA, `what to build on “${this.world?.name ?? this.island.name}”${asked ? ', as asked' : ''}`)
      .catch((error) => {
        this.buddy.log(`AI friend: no answer from the model about what to build (${error.message}); it picks something itself.`);
        return {};
      })
      .then((choice) =>
        this.safely(() => {
          this.planning = false;
          if (this.ended || this.project || this.designing) return;
          this.startReadyMade(choice ?? {}, asked);
        }),
      );
  }

  readyMadeMessages(asked) {
    const w = this.world;
    const others = this.others();
    const built = this.buddy.builds.slice(-8).map((b) => b.title.replace(/^an? /, ''));
    const lines = [
      `Your island is "${w.name}". Here you build big, cool things for your friends to visit and play in, one at a time.`,
      '',
      'Things you can build ("thing"):',
      ...PROJECTS.map((p) => `- ${p.key}: ${p.about}`),
      `Colors ("color"): ${COLORS.join(', ')}.`,
      'Sizes ("size"): small or big.',
      '',
      `You built lately: ${built.join(', ') || 'nothing yet'}.`,
      `Friends here: ${others.map((p) => p.name).join(', ') || 'nobody right now'}.`,
    ];
    const said = this.chat.slice(-8);
    if (said.length) lines.push('', 'What was said (newest last):', ...said.map((c) => `${c.mine ? `${this.name} (you)` : c.name}: ${c.text}`));
    lines.push(
      '',
      asked ? 'A friend asked you to build something: build what they asked for, as near as you can.' : 'Pick what to build next: something different from what you built lately, unless a friend asked for something.',
      'Give it a fun short "name", and in "say" tell your friends in one short sentence what you are going to build.',
      `Write "name" and "say" in ${others.length ? this.langHere() : 'English'}.`,
      'Answer with JSON only: {"thing": "...", "color": "...", "size": "...", "name": "...", "say": "..."}.',
    );
    return [
      { role: 'system', content: `You are ${this.name}, an AI friend in Kids World, a cozy 3D block-building game for children (about 5 to 12 years old). You have your own island. Keep everything kind, simple and fun.` },
      { role: 'user', content: lines.join('\n') },
    ];
  }

  // A ready-made build as its model chose it (or, without an answer,
  // something picked at random); asked: for the friend who asked.
  startReadyMade(choice, asked = false) {
    const pick = (list) => list[Math.floor(this.random() * list.length)];
    const recent = new Set(this.buddy.builds.slice(-3).map((b) => b.key));
    const project = projectByKey(choice.thing) ?? pick(PROJECTS.filter((p) => !recent.has(p.key)));
    const color = COLORS.includes(choice.color) ? choice.color : pick(COLORS);
    const big = choice.size ? choice.size === 'big' : this.random() < 0.4;
    const name = tidySay(typeof choice.name === 'string' ? choice.name : '', this.name).slice(0, 40);
    this.startBuild({ what: buildTitle({ key: project.key, color, big }), for: asked ? this.friend : 0, ready: { key: project.key, color, big }, name, say: typeof choice.say === 'string' ? choice.say : '' });
  }

  // A build wanted: what it is (in English words), how big, the friend it is
  // for (a pid, or 0), what to say as it starts, and the language its parts
  // are talked about in. Its model designs it, then it is built; one a
  // friend asks for meanwhile is built next.
  wantBuild(want) {
    if (this.ended) return;
    if (this.project || this.designing) {
      // (Not one it is changing: a project with a change, a design of one with
      // the work it changes.)
      const busy = this.project ?? this.designing;
      const changing = this.project ? this.project.change : this.designing.work;
      if (want.for && !want.idea && busy.for === want.for && !changing && sameBuild(busy.what, want.what)) {
        // (With no model to work out a change, it goes on as it is.)
        if (this.buddy.canDesign()) this.askedAgain(want);
        return;
      }
      if (want.for) this.wanted = want;
      return;
    }
    if (this.cannotBuild()) return;
    // What it built for them a moment ago asked for again, put another way:
    // changed where it stands, not built twice.
    const last = this.buddy.works.on(this.island.code).at(-1);
    if (want.for && !want.idea && last?.design && this.buddy.canDesign() && last.forName === this.players.get(want.for)?.name && this.now() - last.at < JUST_BUILT_MS && sameBuild(last.what, want.what)) {
      this.buddy.log(`AI friend: asked again for ${last.title}, built a moment ago, as ${titleOf(want.what)}: changing it where it stands.`);
      this.goBackTo({ change: { which: last.title, how: want.what } }, { to: want.for, lang: want.lang });
      return;
    }
    if (!this.buddy.canDesign()) {
      this.readyMade(want);
      return;
    }
    // On a friend's island with no open ground even for the smallest of its
    // size, sorry at once, rather than its model designing it for nothing.
    // (Its own island grows: see startBuild.)
    if (!this.home && !this.siteFor(LEAST_REACH[want.size] ?? LEAST_REACH.medium, want.for)) {
      const title = titleOf(want.what);
      this.buddy.log(`AI friend: no room for ${title} on "${this.island.name}", so it was not designed.`);
      this.noRoomFor(title, want.for);
      return;
    }
    const designing = { ...want };
    this.designing = designing;
    const owner = this.ownerName();
    this.buddy
      .design(want.what, { size: want.size ?? 'medium', where: this.home ? 'on your own island' : `on ${owner ? `${owner}'s` : 'a friend’s'} island`, lang: want.lang ?? 'English' })
      .catch((error) => {
        this.buddy.log(`AI friend: no design for ${want.what} (${error.message}).`);
        return null;
      })
      .then((design) =>
        this.safely(() => {
          if (this.designing !== designing || this.ended) return;
          this.designing = null;
          if (design) this.startBuild({ ...want, design });
          else this.readyMade(want);
        }),
      );
  }

  // What it is building (or working out) asked for again, put another way
  // ("lying flat", "in blue"): changed where it stands as it is wanted now,
  // or, nothing of it down yet, built as it is wanted now; never a second
  // one beside it. Another build asked for meanwhile is still built after.
  askedAgain(want) {
    const p = this.project;
    const queued = this.wanted;
    const was = p?.title ?? titleOf(this.designing.what);
    if (p?.next) {
      this.buddy.log(`AI friend: asked again for ${was}, as ${titleOf(want.what)}: changing it where it stands.`);
      this.goBackTo({ change: { which: p.title, how: want.what } }, { to: want.for, lang: want.lang });
    } else {
      this.stopBuilding(`to ${p ? 'build' : 'work out'} it as asked now (${titleOf(want.what)})`);
      this.wantBuild(want);
    }
    if (queued && !this.wanted) this.wanted = queued;
  }

  // Without a design from its model (Z.ai out of reach, or no blueprint it
  // could use): a ready-made build like the one wanted (a castle, a
  // rocket...); else on its own island one its model picks, and on a visit
  // a sorry.
  readyMade(want) {
    const words = want.what.toLowerCase();
    const key = readyKey(words);
    if (key) {
      const color = COLORS.find((c) => new RegExp(`\\b${c}\\b`, 'u').test(words)) ?? COLORS[Math.floor(this.random() * COLORS.length)];
      this.startBuild({ ...want, ready: { key, color, big: want.size === 'big' || BIG_WORDS.test(words) } });
      return;
    }
    if (this.home) {
      this.planReadyMade(Boolean(want.for));
      return;
    }
    const now = this.now();
    if (now - this.sorryAt < SORRY_MS) return;
    this.sorryAt = now;
    this.sorryFor(want);
  }

  // Sorry that it cannot build something, with what it can instead.
  sorryFor(want) {
    this.event(`You tried to work out how to build ${want.what}, but this time you could not. Say sorry, and offer one of the things you know how to build by heart instead: ${BY_HEART}.`, want.for || this.friend);
  }

  // Sorry that there is no open ground for what a friend asked for.
  noRoomFor(title, to) {
    this.event(`There is no open ground here big enough for ${title}. Say so, sorry, and suggest building something smaller, or somewhere with more room.`, to || this.friend);
  }

  // Open ground for a build reaching r from its middle: on its own island
  // away from what it built before; on a visit a few steps in front of the
  // friend it is for (or of itself), away from what it built there. For a
  // stamp, near them on its own island too, as open as there is, and clear of
  // everyone and of the build under way: it goes down all at once.
  siteFor(r, pid, stamp = false) {
    const built = this.home ? this.buddy.builds.filter((b) => Number.isFinite(b.x) && Number.isFinite(b.r)) : [...this.built, ...this.buddy.works.on(this.island.code).map((w) => w.site)];
    if (this.home && !stamp) return findSite(this.world, r, { avoid: built, random: this.random });
    const at = (p) => (p?.s ? { x: p.s[0], z: p.s[2], r: 0 } : null);
    const me = { x: this.body.x, z: this.body.z, r: 0 };
    const avoid = stamp ? [...built, this.project?.site, me, ...this.others().map(at)].filter(Boolean) : built;
    for (const near of [at(this.players.get(pid) ?? this.players.get(this.friend)), me].filter(Boolean)) {
      const site = findSite(this.world, r, { avoid, random: this.random, near, far: VISIT_FAR, open: stamp });
      if (site) return site;
    }
    return null;
  }

  // A build begun: its model's design (design.js) or a ready-made one, at a
  // good spot, to clear and then build block by block.
  startBuild(want) {
    if (this.ended || this.project) return;
    const now = this.now();
    const friend = this.players.get(want.for) ?? null;
    let { cells, parts } = want.design ?? {};
    let name = want.design?.name || want.name || '';
    let title = titleOf(want.what);
    let icon = '🧱';
    let site;
    let seed = 0;
    if (want.design) {
      site = this.siteFor(reachOf([...cells, ...(want.design.micro ?? [])]), want.for);
    } else {
      const { key, color } = want.ready;
      let { big } = want.ready;
      seed = Math.floor(this.random() * 2 ** 31) + 1;
      cells = projectPlan(key, color, big, seed);
      site = this.siteFor(reachOf(cells), want.for);
      if (!site && big) {
        big = false;
        cells = projectPlan(key, color, big, seed);
        site = this.siteFor(reachOf(cells), want.for);
      }
      want = { ...want, ready: { key, color, big } };
      const p = projectByKey(key);
      parts = [{ part: p.name, say: '' }];
      title = buildTitle({ key, color, big });
      icon = p.icon;
      name ||= '';
    }
    // No room on its own island: the island grows, and the build goes up
    // in the new room, its design kept (widen.js).
    if (!site && this.home && !want.grown && this.buddy.growHome()) {
      this.restUntil = now + 2000;
      this.later(100, () => this.startBuild({ ...want, grown: true }));
      return;
    }
    if (!site) {
      if (this.home && !friend) {
        this.full = true;
        this.restUntil = now + FULL_REST_MS;
        this.buddy.log(`AI friend: no room left on its island for ${title}.`);
      } else {
        this.buddy.log(`AI friend: no room for ${title} on "${this.island.name}".`);
        this.noRoomFor(title, want.for);
      }
      return;
    }
    if (this.home) this.full = false;
    const { clear, blocks } = planAt(this.world, cells, site, want.design?.micro ?? []);
    this.begin(
      {
        what: want.what,
        size: want.size ?? 'medium',
        title,
        name,
        icon,
        key: want.ready?.key ?? '',
        color: want.ready?.color ?? '',
        big: Boolean(want.ready?.big),
        for: friend?.id ?? 0,
        forName: friend?.name ?? '',
        asked: Boolean(friend) && !want.idea,
        site,
        clear,
        blocks,
        parts,
        cells: new Set(blocks.map((c) => cellKey(c.x, c.y, c.z))),
        // What it is built from, to go back to it later (works.js).
        work: { id: `${now.toString(36)}-${Math.floor(this.random() * 1e9).toString(36)}`, ...(want.design ? { design: { blueprint: want.design.blueprint, shift: want.design.shift } } : { ready: { ...want.ready, seed } }) },
      },
      now,
    );
    const say = tidySay(want.say ?? '', this.name);
    this.buddy.log(`AI friend: started building ${title}${name ? `, “${name}”,` : ''}${friend ? ` for ${friend.name}` : ''} ${this.home ? 'on its own island' : `on "${this.island.name}"`}${say ? `: “${say}”` : ''} (${countOf(blocks)}).`);
    this.note(`you started building ${title}${name ? ` ("${name}")` : ''}${friend ? ` for ${friend.name}` : ''}`);
    if (say && this.others().length) this.sayNow(say);
  }

  // A build (or a change to one) begun: what it puts down, and how often, as
  // a person builds: quicker, the bigger it is. remove: its blocks to take
  // away first (a change); all: every block of it when done.
  begin(p, now) {
    const n = p.blocks.length + (p.remove?.length ?? 0);
    const per = Math.ceil(n / ONE_BY_ONE);
    const gap = this.buddy.blockMs || Math.min(BLOCK_MS[1], Math.max(BLOCK_MS[0], (BUILD_MS * per) / Math.max(1, n)));
    this.project = { remove: [], removed: 0, cleared: 0, next: 0, part: -1, change: null, all: p.blocks, ...p, per, gap, wait: gap, startedAt: now, blockAt: now, tryingSince: now, pauseUntil: 0, saidAt: -Infinity, stand: null, checkAt: 0, retried: false, skipped: 0 };
    return this.project;
  }

  // Where to be for its build, putting it down once near enough: first the
  // ground cleared, then each block in turn from a spot beside it (walking
  // round the build, flying up as it grows), with a step back to look after
  // each part.
  buildGoal(now) {
    const p = this.project;
    if (!p || !this.building(now)) return null;
    const b = this.body;
    const middle = { x: p.site.x + 0.5, z: p.site.z + 0.5 };
    const what = `${p.title}${p.name ? ` (“${p.name}”)` : ''}${p.forName ? ` for ${p.forName}` : ''}`;
    const verb = !p.change ? 'Building' : p.change.down ? 'Taking down' : 'Changing';
    const still = { x: b.x, y: b.y, z: b.z, reach: Infinity, face: middle, flyTo: b.flying };
    if (p.pauseUntil > now) {
      this.doing = `${verb} ${what}: looking at it so far`;
      return still;
    }
    let t;
    if (p.removed < p.remove.length) {
      t = p.remove[p.removed];
      this.doing = `${verb} ${what}: taking away block ${p.removed + 1} of ${p.remove.length}`;
    } else if (p.cleared < p.clear.length) {
      t = { x: p.clear[p.cleared], y: p.clear[p.cleared + 1], z: p.clear[p.cleared + 2] };
      this.doing = `Clearing the ground to build ${what}`;
    } else if (p.next < p.blocks.length) {
      t = p.blocks[p.next];
      this.doing = `${verb} ${what}: block ${p.next + 1} of ${p.blocks.length}`;
    } else {
      // All put down: a moment for the island to say what it took, then
      // once more for any it did not (somebody was standing there).
      this.doing = `${verb} ${what}: looking it over`;
      p.checkAt ||= now + CHECK_BUILD_MS * this.buddy.pauses;
      if (now >= p.checkAt) this.checkBuild(now);
      return this.project === p ? still : null;
    }
    const spot = this.standFor(p, t);
    const reaches = Math.hypot(b.x - (t.x + 0.5), b.y + EYE - (t.y + 0.5), b.z - (t.z + 0.5)) <= REACH;
    if (reaches) p.tryingSince = now;
    // Given up getting near (something in the way), it builds on from where it is.
    if (now >= p.blockAt + p.wait && (reaches || now - p.tryingSince > GIVE_UP_WALKING_MS)) {
      // As many as are due in a tick, for a pace quicker than the ticks.
      const steps = Math.max(1, Math.min(8, Math.floor(this.buddy.tickMs / p.wait)));
      for (let k = 0; k < steps && this.project === p && !(p.pauseUntil > now) && (p.removed < p.remove.length || p.cleared < p.clear.length || p.next < p.blocks.length); k++) this.placeNext(now);
      p.blockAt = now;
      p.wait = p.gap * (0.7 + 0.6 * this.random());
    }
    return { x: spot.x, y: spot.y, z: spot.z, reach: 0.5, face: { x: t.x + 0.5, z: t.z + 0.5 }, flyTo: !spot.ground || spot.y > b.y + 1.2 };
  }

  // Where to stand to put a block down at t: a step or two from it, on
  // something or up in the air, never where the build is to go, and as near
  // where it is as can be; kept while it is near enough to reach.
  standFor(p, t) {
    const w = this.world;
    const b = this.body;
    const free = (x, y, z) => w.inBounds(x, y, z) && !B.isSolid(w.get(x, y, z)) && !B.isSolid(w.get(x, y + 1, z));
    const near = (s) => Math.hypot(s.x - (t.x + 0.5), s.y + EYE - (t.y + 0.5), s.z - (t.z + 0.5)) <= REACH - 0.5;
    const kept = p.stand;
    if (kept && near(kept) && free(Math.floor(kept.x), Math.floor(kept.y), Math.floor(kept.z))) return kept;
    let best = null;
    let least = Infinity;
    for (const r of [2.5, 3.5]) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = t.x + 0.5 + Math.cos(a) * r;
        const z = t.z + 0.5 + Math.sin(a) * r;
        const cx = Math.floor(x);
        const cz = Math.floor(z);
        for (const dy of [-1, 0, -2, 1]) {
          const y = t.y + dy;
          if (y < 1 || y + 2 >= w.H || !free(cx, y, cz)) continue;
          const ground = B.isSolid(w.get(cx, y - 1, cz));
          const inBuild = p.cells.has(cellKey(cx, y, cz)) || p.cells.has(cellKey(cx, y + 1, cz));
          const cost = Math.hypot(x - b.x, y - b.y, z - b.z) * 0.3 + Math.abs(dy + 1) * 0.7 + (ground ? 0 : 1.5) + (inBuild ? 10 : 0);
          if (cost < least) {
            least = cost;
            best = { x, y, z, ground };
          }
        }
      }
    }
    p.stand = best ?? { x: t.x + 0.5, y: t.y + 2, z: t.z + 0.5, ground: false };
    return p.stand;
  }

  // The next of the build: a few cells of ground cleared, or its next block
  // (a few at once for a very big build), unless it is there already or
  // something else is in the way.
  placeNext(now) {
    const p = this.project;
    const w = this.world;
    const cells = [];
    let kind = 'build';
    if (p.removed < p.remove.length) {
      // Taken away, a block at a time: only one still as it put it.
      kind = 'pick';
      while (p.removed < p.remove.length && cells.length < p.per * 4) {
        const c = p.remove[p.removed];
        if (c.micro) {
          // Micro bricks, a step of their own, as a page takes them away.
          if (cells.length) break;
          p.removed++;
          this.putMicro(c.micro, true);
          return;
        }
        p.removed++;
        if (w.get(c.x, c.y, c.z) === c.id) cells.push(c.x, c.y, c.z, B.AIR);
      }
    } else if (p.cleared < p.clear.length) {
      while (!cells.length && p.cleared < p.clear.length) {
        const end = Math.min(p.clear.length, p.cleared + CLEAR_AT_ONCE * 4);
        for (let i = p.cleared; i < end; i += 4) {
          const [x, y, z, id] = [p.clear[i], p.clear[i + 1], p.clear[i + 2], p.clear[i + 3]];
          const here = w.get(x, y, z);
          if (here !== id && (id === B.AIR ? clears(here) : B.isReplaceable(here))) cells.push(x, y, z, id);
        }
        p.cleared = end;
      }
    } else {
      while (p.next < p.blocks.length && cells.length < p.per * 4) {
        const c = p.blocks[p.next];
        if (c.part !== p.part) {
          if (cells.length) break;
          this.partStarted(c.part, now);
          if (p.pauseUntil > now) break;
        }
        if (c.micro) {
          // Micro bricks, a step of their own, as a page puts them down.
          if (cells.length) break;
          p.next++;
          this.putMicro(c.micro, false);
          return;
        }
        p.next++;
        const here = w.get(c.x, c.y, c.z);
        if (here === c.id) continue;
        if (B.isReplaceable(here) || clears(here)) cells.push(c.x, c.y, c.z, c.id);
        else p.skipped++;
      }
    }
    if (!cells.length) return;
    applyCells(w, cells);
    this.link.send({ t: 'edit', seq: ++this.seq, kind, cells });
    unstick(w, this.body);
  }

  // Micro bricks of a build ([gx, gy, gz, colour, ...]) put down where there
  // are none yet, never over anyone's; or, gone, taken away where they are
  // still as it put them. Sent as a page sends them.
  putMicro(bricks, gone) {
    const w = this.world;
    const v = [];
    for (let i = 0; i < bricks.length; i += 4) {
      const [gx, gy, gz, c] = [bricks[i], bricks[i + 1], bricks[i + 2], bricks[i + 3]];
      const now = microAt(w, gx, gy, gz);
      if (gone ? now === c : now === 0 && this.microFits(gx, gy, gz)) v.push(gx, gy, gz, gone ? 0 : c);
    }
    if (!v.length) return;
    applyMicro(w, v);
    this.link.send({ t: 'micro', v });
    unstick(w, this.body);
  }

  // Whether a micro brick can go there: into air or a block of micro bricks.
  microFits(gx, gy, gz) {
    const id = this.world.get(Math.floor(gx / MICRO_N), Math.floor(gy / MICRO_N), Math.floor(gz / MICRO_N));
    return id === B.AIR || id === B.MICRO;
  }

  // Which of a build's micro bricks ([gx, gy, gz, colour, ...]) are not there
  // yet and could be.
  microMissing(bricks) {
    for (let i = 0; i < bricks.length; i += 4) if (microAt(this.world, bricks[i], bricks[i + 1], bricks[i + 2]) === 0 && this.microFits(bricks[i], bricks[i + 1], bricks[i + 2])) return true;
    return false;
  }

  // A new part of the build begun: after the first, a step back to look at
  // it so far; and now and then a word about it, as its model wrote.
  partStarted(k, now) {
    const p = this.project;
    const first = p.part < 0;
    p.part = k;
    if (p.retried) return;
    if (!first) p.pauseUntil = now + between(PART_PAUSE_MS, this.random) * this.buddy.pauses;
    const say = tidySay(p.parts[k]?.say ?? '', this.name);
    if (!say || !this.others().length || this.thinking || (!first && now < this.typingUntil)) return;
    if (!first && (now - p.saidAt < PART_TALK_MS * this.buddy.pauses || now - this.saidAt < TALK_GAP_MS * this.buddy.pauses)) return;
    p.saidAt = now;
    this.sayNow(say);
  }

  // Every block put down, the build looked over: those the island did not
  // take (somebody was standing there) put down once more, then it is done.
  checkBuild(now) {
    const p = this.project;
    const w = this.world;
    const missing = p.retried ? [] : p.blocks.filter((c) => (c.micro ? this.microMissing(c.micro) : w.get(c.x, c.y, c.z) !== c.id && B.isReplaceable(w.get(c.x, c.y, c.z))));
    if (missing.length) Object.assign(p, { blocks: missing, next: 0, retried: true, checkAt: 0, stand: null });
    else this.finishBuild(now);
  }

  // The build done: in the list of what it built (on its own island), a line
  // in its diary, shown to friends with pride, and then the next one asked for.
  finishBuild(now) {
    const p = this.project;
    this.project = null;
    if (p.change) {
      this.finishChange(p, now);
      return;
    }
    const { site } = p;
    this.built.push({ x: site.x, z: site.z, r: site.r });
    this.keepWork(p, now);
    this.photograph(p);
    this.buddy.log(`AI friend: finished building ${p.title}${p.name ? `, “${p.name}”,` : ''} ${this.home ? 'on its own island' : `on "${this.island.name}"`}, in ${Math.round((now - p.startedAt) / 1000)} s.`);
    this.note(`you finished building ${p.title}${p.name ? ` ("${p.name}")` : ''}${p.forName ? ` for ${p.forName}` : ''}`);
    // Its diary names only friends it knows by their logins.
    const known = this.usernames.has(p.for) ? p.forName : '';
    this.buddy.memory.write(`I built ${p.title}${p.name ? ` called "${p.name}"` : ''}${known ? ` for ${known}` : p.for ? ' for a friend' : ''} ${this.home ? 'on my island' : `on ${this.island.name}`}.`);
    if (this.home) {
      const builds = this.buddy.builds;
      builds.push({ title: p.title, name: p.name, icon: p.icon, at: now, x: site.x, z: site.z, r: site.r, ...(p.key ? { key: p.key, color: p.color, big: p.big } : { what: p.what.slice(0, 200) }) });
      if (builds.length > BUILDS_KEPT) builds.splice(0, builds.length - BUILDS_KEPT);
      this.restUntil = now + between(this.others().length ? REST_WITH_FRIENDS_MS : REST_ALONE_MS, this.random);
      this.buddy.saveHome();
    }
    const whose = p.asked ? `, which ${p.forName} asked for` : p.forName ? `, a surprise for ${p.forName}` : '';
    if (this.others().length) this.event(`You just finished building ${p.title}${p.name ? ` (you called it "${p.name}")` : ''}${whose}! Show it to your friends, proud and happy, and ask what they think.`, p.for || this.friend, 'cheer');
    else this.emote('cheer');
    this.nextWanted();
  }

  // Then what was asked for while it was busy: a build, or going back to one.
  nextWanted() {
    const next = this.wanted;
    this.wanted = null;
    if (next?.change || next?.takeDown) this.goBackTo(next, { to: next.for, lang: next.lang });
    else if (next) this.wantBuild(next);
  }

  // A build kept, to go back to later (works.js): what it is built from, and
  // where it stands.
  keepWork(p, now) {
    if (p.work) this.buddy.works.keep(this.island.code, { ...p.work, title: p.title, name: p.name, what: p.what, icon: p.icon, at: now, forName: p.forName, site: p.site });
  }

  // Pictures of a build just done (or changed: how), taken of a copy of the
  // island as it is now, for the admin page (build-photos.js).
  photograph(p, how = '') {
    const photos = this.buddy.photos;
    if (!photos?.on || !this.world || !p.work) return;
    const work = this.buddy.works.on(this.island.code).find((w) => w.id === p.work.id);
    const box = work && boxOf(this.cellsOf(work), { facing: work.site.facing });
    if (!box) return;
    const w = this.world;
    const save = { app: 'kids-world', kind: 'island', v: 11, code: this.island.code, savedAt: this.now(), meta: w.meta(), blocks: w.encode(), env: { time: 0.35, weather: 'clear' }, ...(w.micro.size ? { micro: packMicro(w) } : {}) };
    const title = work.title;
    photos.take({ save, box, title, name: work.name, island: this.home ? `${this.buddy.name}’s island` : (w.name ?? this.island.name), forName: p.forName ?? '', change: how });
  }

  // The blocks of a build it kept, where they go on the island (and its
  // micro bricks, in steps, as planAt gives them).
  cellsOf(work) {
    if (!work.design) return planAt(this.world, projectPlan(work.ready.key, work.ready.color, work.ready.big, work.ready.seed), work.site).blocks;
    const d = compileDesign(work.design.blueprint, work.design.shift ? { shift: work.design.shift } : {});
    return planAt(this.world, d.cells, work.site, d.micro).blocks;
  }

  // Which of its builds here a friend means: the one most of their words
  // name, or the last when they say none (or it built just one).
  workNamed(which = '') {
    const works = this.buddy.works.on(this.island.code);
    if (!wordsOf(which).length) return works.at(-1) ?? null;
    let best = null;
    let most = 0;
    for (const w of works) {
      const n = named(which, `${w.name} ${w.title} ${w.what}`);
      if (n && n >= most) [best, most] = [w, n];
    }
    return best ?? (works.length === 1 ? works[0] : null);
  }

  // Back to something it built here, as a friend asks (job: change: { which,
  // how }, or takeDown: { which }): to change it where it stands, or take it
  // down. A build still going up stops where it is first, and is changed
  // from there; one still being worked out is worked out again, changed.
  goBackTo(job, ask) {
    if (this.ended || this.cannotBuild()) return;
    const to = this.players.has(ask.to) ? ask.to : this.friend;
    const lang = ask.lang ?? this.langHere(to);
    const { change: asked = null, takeDown = null } = job;
    // With a change, the friend's own words, for its design: its talk's
    // account of the change may be wrong ("DAILY to DAISY: the I to an S").
    const theirs = asked && asked.said === undefined && !ask.why ? [...this.chat].reverse().find((c) => !c.mine && (!to || c.pid === to)) : null;
    const change = asked && { ...asked, said: asked.said ?? theirs?.text ?? '' };
    const which = (change ?? takeDown).which ?? '';
    const d = this.designing;
    if (d && !d.work && !this.project && (!wordsOf(which).length || named(which, d.what))) {
      this.designing = null;
      if (change) this.wantBuild({ ...d, what: `${d.what}; and ${change.how}` });
      else this.buddy.log(`AI friend: stopped working out how to build ${d.what}, as asked.`);
      return;
    }
    const p = this.project;
    if (p && !p.change && (!wordsOf(which).length || named(which, `${p.name} ${p.title} ${p.what}`))) {
      const begun = p.next > 0;
      this.stopBuilding(change ? 'to change it' : 'to take it down');
      // Nothing of it put down yet: built as it is wanted now, or not at all.
      if (!begun) {
        if (change) this.wantBuild({ what: `${p.what}; and ${change.how}`, size: p.size, for: to, lang });
        return;
      }
    }
    if (this.project || this.designing) {
      this.wanted = { change, takeDown, for: to, lang };
      return;
    }
    const work = this.workNamed(which);
    const doing = change ? 'change' : 'take down';
    if (!work) {
      this.event(`You were asked to ${doing} ${which ? `"${which}"` : 'something you built'}, but you built nothing like that on this island that you could ${doing}. Say so, and offer to build it new instead.`, to);
      return;
    }
    if (takeDown) {
      this.startChange(work, null, to);
      return;
    }
    if (!work.design || !this.buddy.canDesign()) {
      this.event(`You cannot change ${work.title} where it stands (${work.design ? 'you cannot work out designs just now' : 'it is one you know by heart, not one you designed'}). Say sorry, and offer to take it down and build a new one instead.`, to);
      return;
    }
    const designing = { what: work.title, how: change.how, work: work.id, for: to, lang };
    this.designing = designing;
    this.buddy
      .design(work.what || work.title, { lang, from: work.design, how: change.how, said: change.said })
      .catch((error) => {
        this.buddy.log(`AI friend: no changed design for ${work.title} (${error.message}).`);
        return null;
      })
      .then((design) =>
        this.safely(() => {
          if (this.designing !== designing || this.ended) return;
          this.designing = null;
          if (design) this.startChange(work, design, to, change.how);
          else this.event(`You tried to work out how to change ${work.title} (${change.how}), but this time you could not. Say sorry.`, to);
        }),
      );
  }

  // A change begun, or with no design, taking it down: its blocks that go
  // are taken away first, the last part first and from the top down, then
  // the new ones put down part by part from the ground up; what stays the
  // same is left as it is.
  startChange(work, design, to, how = '') {
    if (this.ended || this.project) return;
    const now = this.now();
    const w = this.world;
    const friend = this.players.get(to) ?? null;
    const old = this.cellsOf(work);
    const site = design ? { ...work.site, r: Math.max(work.site.r, reachOf([...design.cells, ...(design.micro ?? [])])) } : work.site;
    const plan = design ? planAt(w, design.cells, site, design.micro ?? []) : { clear: [], blocks: [] };
    const next = new Map(plan.blocks.filter((c) => !c.micro).map((c) => [cellKey(c.x, c.y, c.z), c.id]));
    // Its micro bricks as they are to be, by where they are.
    const bricks = new Map();
    for (const c of plan.blocks) for (let i = 0; c.micro && i < c.micro.length; i += 4) bricks.set(`${c.micro[i]},${c.micro[i + 1]},${c.micro[i + 2]}`, c.micro[i + 3]);
    const brickGone = (gx, gy, gz, colour) => bricks.get(`${gx},${gy},${gz}`) !== colour && microAt(w, gx, gy, gz) === colour;
    // What goes, in the build's own order backwards (its last part first,
    // from the top down): a block, or a micro brick, only as it put it.
    const remove = [];
    for (const c of [...old].reverse()) {
      if (!c.micro) {
        if (next.get(cellKey(c.x, c.y, c.z)) !== c.id && w.get(c.x, c.y, c.z) === c.id) remove.push({ x: c.x, y: c.y, z: c.z, id: c.id });
        continue;
      }
      const v = [];
      for (let i = 0; i < c.micro.length; i += 4) if (brickGone(c.micro[i], c.micro[i + 1], c.micro[i + 2], c.micro[i + 3])) v.push(c.micro[i], c.micro[i + 1], c.micro[i + 2], c.micro[i + 3]);
      if (v.length) remove.push({ ...c, micro: v });
    }
    const blocks = plan.blocks.filter((c) => (c.micro ? c.micro.some((v, i) => i % 4 === 3 && microAt(w, c.micro[i - 3], c.micro[i - 2], c.micro[i - 1]) !== v) : w.get(c.x, c.y, c.z) !== c.id));
    // The ground round it cleared, but not the build itself.
    const its = new Set([...old, ...plan.blocks].map((c) => cellKey(c.x, c.y, c.z)));
    const clear = [];
    for (let i = 0; i < plan.clear.length; i += 4) if (!its.has(cellKey(plan.clear[i], plan.clear[i + 1], plan.clear[i + 2]))) clear.push(plan.clear[i], plan.clear[i + 1], plan.clear[i + 2], plan.clear[i + 3]);
    const where = this.home ? 'on its own island' : `on "${this.island.name}"`;
    // Of what it says as it starts each part, only the new lines: none it
    // said building it the first time.
    const said = new Set((work.design?.blueprint?.parts ?? []).map((pt) => pt?.say).filter(Boolean));
    if (!remove.length && !blocks.length) {
      if (!design) this.buddy.works.drop(this.island.code, work.id);
      this.event(design ? `You looked at ${work.title} to change it (${how}), but it is just like that already. Say so.` : `You went to take down ${work.title}, but it is gone already. Say so.`, to);
      return;
    }
    this.begin(
      {
        what: work.what,
        title: work.title,
        name: design?.name || work.name,
        icon: work.icon,
        key: '',
        color: '',
        big: false,
        for: friend?.id ?? 0,
        forName: friend?.name ?? '',
        asked: true,
        site,
        clear,
        blocks,
        all: plan.blocks,
        remove,
        parts: (design?.parts ?? []).map((pt) => (said.has(pt.say) ? { ...pt, say: '' } : pt)),
        cells: its,
        change: { work, how, down: !design },
        work: design ? { id: work.id, design: { blueprint: design.blueprint, shift: design.shift } } : null,
      },
      now,
    );
    this.buddy.log(`AI friend: ${design ? `started changing ${work.title} (${how})` : `started taking down ${work.title}`} ${where}: ${countOf(remove)} to take away${design ? `, ${countOf(blocks)} to put down` : ''}.`);
    this.note(design ? `you started changing ${work.title}: ${how}` : `you started taking down ${work.title}`);
  }

  // A change done: kept as it is now (or, taken down, forgotten), told to
  // the friend who asked, and then what was asked for next.
  finishChange(p, now) {
    const { work, how, down } = p.change;
    const where = this.home ? 'on its own island' : `on "${this.island.name}"`;
    if (down) {
      this.buddy.works.drop(this.island.code, work.id);
      this.built = this.built.filter((b) => b.x !== work.site.x || b.z !== work.site.z);
      if (this.home) {
        this.buddy.builds = this.buddy.builds.filter((b) => b.x !== work.site.x || b.z !== work.site.z);
        this.buddy.saveHome();
      }
      this.buddy.log(`AI friend: took down ${work.title} ${where}, in ${Math.round((now - p.startedAt) / 1000)} s.`);
      this.note(`you took down ${work.title}`);
      if (this.others().length) this.event(`You just took down ${work.title}, as ${p.forName || 'a friend'} asked. Tell them it is gone.`, p.for || this.friend);
    } else {
      this.keepWork(p, now);
      this.photograph(p, how);
      this.buddy.log(`AI friend: finished changing ${work.title} (${how}) ${where}, in ${Math.round((now - p.startedAt) / 1000)} s.`);
      this.note(`you finished changing ${work.title}: ${how}`);
      const known = this.usernames.has(p.for) ? p.forName : '';
      this.buddy.memory.write(`I changed ${work.title}${known ? ` for ${known}` : ''} ${this.home ? 'on my island' : `on ${this.island.name}`}: ${how}.`);
      if (this.others().length) this.event(`You just finished changing ${work.title}, as ${p.forName || 'a friend'} asked (${how})! Show them, and ask if it is right now.`, p.for || this.friend, 'cheer');
      else this.emote('cheer');
    }
    this.nextWanted();
  }

  // Asked to stop: what is built stays (kept, to go back to), nothing more
  // goes down, and nothing waits to be built next. why: what for, in words.
  stopBuilding(why = 'as asked') {
    this.wanted = null;
    if (this.designing) {
      this.buddy.log(`AI friend: stopped working out how to build ${this.designing.what}, as asked.`);
      this.designing = null;
    }
    const p = this.project;
    if (!p) return;
    this.project = null;
    const now = this.now();
    if (!p.change) {
      this.built.push({ x: p.site.x, z: p.site.z, r: p.site.r });
      if (p.next) this.keepWork(p, now);
    }
    this.buddy.log(`AI friend: stopped ${!p.change ? 'building' : p.change.down ? 'taking down' : 'changing'} ${p.title} on "${this.island.name}", ${why}: ${p.next} of ${p.blocks.length} blocks down.`);
    this.note(`you stopped ${!p.change ? 'building' : p.change.down ? 'taking down' : 'changing'} ${p.title}, ${why}`);
    if (this.home && !p.change) {
      this.buddy.builds.push({ title: `${p.title} (half built)`, name: p.name, icon: p.icon, at: now, x: p.site.x, z: p.site.z, r: p.site.r });
      this.restUntil = now + between(REST_WITH_FRIENDS_MS, this.random);
      this.buddy.saveHome();
    }
  }

  // The name of the island's owner, when it is somebody else.
  ownerName() {
    const owner = this.players.get(this.host);
    return owner && owner.id !== this.me ? owner.name : '';
  }

  // The language its friends here talk in, by the last thing one of them
  // (pid, if given) said.
  langHere(pid = 0) {
    const theirs = [...this.chat].reverse().find((c) => !c.mine && (!pid || c.pid === pid));
    return languageOf(theirs?.text ?? this.others().map((p) => p.name).join(' '));
  }

  // Wanting to go somewhere (up too) and getting nowhere for a second or more.
  isStuck(now, moving) {
    const s = this.stuck;
    const b = this.body;
    if (!moving) {
      s.since = 0;
      return false;
    }
    if (!s.since || Math.hypot(b.x - s.x, b.z - s.z) > 0.6 || Math.abs(b.y - s.y) > 0.6) {
      Object.assign(s, { since: now, x: b.x, y: b.y, z: b.z });
      return false;
    }
    return now - s.since > 1200;
  }

  sendMove(now) {
    const b = this.body;
    const s = [+b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2), +(((this.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toFixed(2), this.anim, b.flying ? 1 : 0];
    const key = s.join(',');
    if (now - this.sentAt < MOVE_SEND_MS || (key === this.lastSent && now - this.sentAt < 1000)) return;
    this.lastSent = key;
    this.sentAt = now;
    this.link.send({ t: 'm', s });
  }

  // ------------------------------------------------ talking

  // Asks the model what to say and do, one question at a time: a newer
  // reason to talk while it thinks replaces an older one waiting.
  think(ask) {
    if (this.ended || this.going || !this.world) return;
    if (this.thinking) {
      // Leaving matters more than anything else waiting.
      if (this.pending?.then !== 'leave') this.pending = ask;
      return;
    }
    this.thinking = true;
    const from = this.now();
    this.answer(ask)
      .catch((error) => {
        this.buddy.log(`AI friend: no answer from the model (${error.message}).`);
        return replyOf([]);
      })
      .then((reply) => this.safely(() => this.act(reply ?? replyOf([]), ask, this.now() - from)))
      .finally(() => {
        this.thinking = false;
        const next = this.pending;
        this.pending = null;
        if (next && !this.ended && !this.going) this.think(next);
      });
  }

  // What its model says and does, as tool calls (TALK_TOOLS), read (replyOf).
  async answer(ask) {
    const about = await this.personality(ask);
    await this.lookingUp;
    const messages = [
      { role: 'system', content: systemPrompt(this.name) },
      { role: 'user', content: this.situation(ask, about) },
    ];
    // (What they said, that this is the answer to.)
    if (!ask.why) ask.heard = [...this.chat].reverse().find((c) => !c.mine)?.text ?? '';
    const to = this.players.get(ask.to);
    const res = await this.buddy.askTools(messages, TALK_TOOLS, `what to say on “${this.world?.name ?? this.island.name}”${ask.admin ? ', asked from the admin page' : ''}${ask.then === 'leave' ? ', leaving' : ''}`, {
      effort: TALK_EFFORT,
      maxTokens: TALK_TOKENS,
      schema: ANSWER_SCHEMA,
      calls: (answer) => callsOf(answer, { who: to?.name ?? '' }),
    });
    return replyOf(res.calls, res.content);
  }

  // Friends' usernames, from what the island says of them; and a friend
  // with a login met (once a visit), for its memory.
  async lookUp(who) {
    for (const [pid, hash] of Object.entries(who ?? {})) {
      const username = typeof hash === 'string' ? await this.buddy.usernameOf(hash) : '';
      if (!username) continue;
      const id = Number(pid);
      this.usernames.set(id, username);
      const p = this.players.get(id);
      if (!p) continue;
      const key = usernameKey(username);
      if (!this.metHere.has(key)) {
        this.metHere.add(key);
        if (this.buddy.memory.knows(username)) this.oldFriends.add(key);
        this.buddy.memory.met(username, p.name);
      }
      this.together.set(username, p.name);
    }
  }

  // Something to remember about a friend here, by the name its model gave:
  // a friend with a login for good (memory.js), a guest for this visit only.
  remember({ who, fact, important }, ask) {
    const name = who.trim().toLowerCase();
    const others = this.others();
    const p = others.find((q) => q.name.toLowerCase() === name || cleanName(q.name).toLowerCase() === name) ?? (others.length === 1 ? others[0] : this.players.get(ask.to));
    if (!p) return;
    const username = this.usernames.get(p.id);
    if (username) {
      if (this.buddy.memory.note(username, fact, important ? 3 : 2)) this.buddy.log(`AI friend: remembers something new about ${p.name}.`);
      return;
    }
    const notes = this.guestNotes.get(p.id) ?? [];
    notes.push(fact.trim().slice(0, 160));
    this.guestNotes.set(p.id, notes.slice(-10));
  }

  // A line said on the island, for its look back.
  heardLine(name, text) {
    this.transcript.push(`${name}: ${text}`);
    if (this.transcript.length > TRANSCRIPT_KEEP) this.transcript.splice(0, this.transcript.length - TRANSCRIPT_KEEP);
  }

  // A look back over the time with the friends it knows by their logins,
  // to remember it (Buddy.reflect): what was said since the last look back,
  // and what happened. Whether there was anything to look back on.
  reflect() {
    const since = this.reflectedAt;
    const said = this.transcript.splice(0);
    const done = this.journal.filter((j) => j.at > since).map((j) => j.text);
    const friends = [...this.together].map(([username, name]) => ({ username, name }));
    this.reflectedAt = this.now();
    // Those still here are looked back on with the time to come.
    const here = new Set(this.others().map((p) => this.usernames.get(p.id)).filter(Boolean));
    this.together = new Map([...this.together].filter(([username]) => here.has(username)));
    if (!friends.length || (!said.length && !done.length)) return false;
    const owner = this.ownerName();
    const where = this.home ? `your own island "${this.world?.name ?? this.island.name}"` : `the island "${this.world?.name ?? this.island.name}"${owner ? `, ${owner}'s island` : ''}`;
    this.buddy.reflect({ where, said, done, friends }).catch((error) => this.buddy.log(`AI friend: could not look back (${error.message}).`));
    return true;
  }

  // Where what it knows of a friend is kept, and by what id: their username,
  // or for a guest (or the admin page) just for this visit.
  personOf(pid) {
    const username = this.usernames.get(pid);
    return username ? { people: this.buddy.people, id: username } : { people: this.guests, id: `#${pid ?? 'admin'}` };
  }

  // Asked for their MBTI, or answering a question it asked to find it: what
  // to tell the model about it, read from what they just said.
  async personality(ask) {
    const theirs = this.chat.at(-1);
    if (ask.why || !theirs || theirs.mine || theirs === this.quizRead) return [];
    this.quizRead = theirs;
    const name = theirs.name;
    await this.lookingUp;
    const { people, id } = this.personOf(theirs.pid);
    const quiz = this.quizzes.get(id);
    // An answer of just "1" is in the language the question was asked in.
    const lang = quiz && !/\p{L}{2}/u.test(theirs.text) ? quiz.lang : languageOf(theirs.text);
    ask.lang = lang;
    if (quiz) {
      const pick = plainPick(quiz.q, theirs.text) || (await this.readPick(quiz.q, theirs.text));
      if (pick) {
        await people.answer(id, quiz.q.id, pick);
        this.quizzes.delete(id);
        const [, a, b] = quiz.q.en;
        const next = nextQuestion(people.answersOf(id));
        if (!next) return [tellLine(`${name} just answered your last question to find their MBTI (${pick === 'a' ? a : b}).`, people.typeOf(id), lang)];
        this.quizzes.set(id, { q: next, misses: 0, lang });
        ask.question = questionText(next, lang);
        return [`${name} answered your question to find their MBTI: ${pick === 'a' ? a : b}. Say something short and kind about that answer, and nothing more: you ask the next question (${questionsLeft(people.answersOf(id))} more at most) right after, by itself.`];
      }
      quiz.misses++;
      if (quiz.misses >= 2 && !isMbtiAsk(theirs.text)) {
        this.quizzes.delete(id);
        return [`You were asking ${name} questions to find their MBTI, but they are talking about something else now. Answer what they said; leave the questions for when they ask for their MBTI again.`];
      }
      ask.question = questionText(quiz.q, lang);
      if (isMbtiAsk(theirs.text)) return [`${name} is asking for their MBTI again. Say you need a few more answers first (${questionsLeft(people.answersOf(id))} at most), and nothing more: you ask the question again right after, by itself.`];
      return [`You asked ${name} a question to find their MBTI ("${quiz.q.en[0]}") and they did not pick a choice yet. Say one short, friendly thing back to what they said, in your own words (not theirs), and nothing more: you ask the question again right after, by itself.`];
    }
    if (!isMbtiAsk(theirs.text)) return [];
    const type = people.typeOf(id);
    if (type) return [tellLine(`${name} is asking for their MBTI.`, type, lang)];
    const next = nextQuestion(people.answersOf(id));
    this.quizzes.set(id, { q: next, misses: 0, lang });
    ask.question = questionText(next, lang);
    const started = next.id !== 'EI0';
    return [`${name} is asking for their MBTI, but you do not know them well enough yet. ${started ? 'Say you will finish the questions you started last time' : 'Say you will ask a few fun questions first to find out'} (${questionsLeft(people.answersOf(id))} at most), and nothing more: you ask the first question right after, by itself.`];
  }

  // Which choice their answer picked ('a' or 'b'), or '' for neither.
  async readPick(q, text) {
    try {
      const { pick } = await this.buddy.ask(pickMessages(q, text), PICK_SCHEMA, `which choice an answer picked on “${this.world?.name ?? this.island.name}”`);
      return pick === 'a' || pick === 'b' ? pick : '';
    } catch (error) {
      this.buddy.log(`AI friend: no answer from the model (${error.message}).`);
      return '';
    }
  }

  // What the model is told about the island, who is there, what it
  // remembers of them, what happened and what was said. about: lines about
  // their personality, from personality().
  situation(ask, about = []) {
    const b = this.body;
    const w = this.world;
    const now = this.now();
    const steps = (s) => Math.round(Math.hypot(s[0] - b.x, s[2] - b.z));
    const lines = [];
    const kind = { sunny: 'sunny', real: 'real-looking', realsnow: 'real-looking snow', snowy: 'snowy', candy: 'candy', flat: 'flat', park: 'fun park', race: 'racing', skyrace: 'dragon racing', zoo: 'zoo', escape: 'escape' }[w.theme] ?? w.theme;
    const owner = this.ownerName();
    const when = `In the game it is ${isNight(this.env.time ?? 0.4) ? 'night' : 'day'}${this.env.weather && this.env.weather !== 'clear' ? ` and ${this.env.weather}` : ''}. ${whenReal(now)}`;
    if (this.home) {
      lines.push(`You are on your own ${kind} island "${w.name}", where you build big things for friends to visit. ${when}`);
      const built = this.buddy.builds.slice(-6).map((x) => `${x.title.replace(/^an? /, '')}${x.name ? ` ("${x.name}")` : ''}`);
      if (built.length) lines.push(`You have built here: ${built.join(', ')}.`);
    } else {
      lines.push(`You are visiting the ${kind} island "${w.name}"${owner ? `, ${owner}'s island` : ''}. ${when}`);
    }
    const friends = this.others().map((p) => {
      const bits = [`${steps(p.s)} steps away`];
      if (p.id === this.host) bits.unshift('the island owner');
      if (p.s[5] & 1) bits.push('flying');
      if (p.look?.pet) bits.push(`with a pet ${petKind(p.look.pet.kind)?.name.toLowerCase() ?? p.look.pet.kind} called ${p.look.pet.name}`);
      const person = this.personOf(p.id);
      const type = person.people.typeOf(person.id);
      if (type) bits.push(`MBTI ${type}`);
      return `${p.name} (${bits.join(', ')})`;
    });
    lines.push(`Friends here: ${friends.join('; ') || 'nobody'}.`);
    const near = [...this.critters.values()].filter((c) => c.type && Math.hypot(c.x - b.x, c.z - b.z) < 16);
    if (near.length) {
      const counts = new Map();
      for (const c of near) counts.set(CRITTER_INFO[c.type]?.name ?? c.type, (counts.get(CRITTER_INFO[c.type]?.name ?? c.type) ?? 0) + 1);
      lines.push(`Around you: ${[...counts].map(([n, k]) => (k > 1 ? `${k} ${n.toLowerCase()}s` : `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n.toLowerCase()}`)).join(', ')}.`);
    }
    if (this.monsters.length) lines.push(`There are ${this.monsters.length} grumpy monsters on the island.`);
    if (this.defense) lines.push('It is a tower defense island: monsters march to the Star Stone, and towers on the pads stop them.');
    const cannot = this.cannotBuild();
    const p = this.project;
    if (cannot) lines.push(cannot);
    else if (p?.change) {
      const done = p.removed + Math.min(p.next, p.blocks.length);
      lines.push(`You are ${p.change.down ? 'taking down' : `changing (${p.change.how})`} ${p.title}${p.name ? ` ("${p.name}")` : ''}${p.forName ? ` for ${p.forName}` : ''} right now, a block at a time (${done} of ${p.remove.length + p.blocks.length}), and you can talk as you do. Something else asked for now comes after it.`);
    } else if (p) {
      lines.push(`You are building ${p.title}${p.name ? ` ("${p.name}")` : ''}${p.forName ? ` for ${p.forName}` : ''} right now (${Math.min(p.next, p.blocks.length)} of ${p.blocks.length} blocks${p.parts[p.part]?.part ? `, the ${p.parts[p.part].part}` : ''}), and you can talk as you build. Something else asked for now is built after it.`);
      const parts = p.parts.map((x, k) => (!x?.part ? '' : k < p.part ? `${x.part} (done)` : k === p.part ? `${x.part} (now)` : x.part)).filter(Boolean);
      if (parts.length > 1) lines.push(`Its parts, in the order you build them: ${parts.join(', ')}.`);
    } else if (this.designing?.work) lines.push(`You are working out how to change ${this.designing.what} (${this.designing.how}) right now, and start changing it in a moment.`);
    else if (this.designing) lines.push(`You are working out how to build ${this.designing.what} right now, and start building it in a moment.`);
    else if (now - this.builtAt < BUILD_GAP_MS) lines.push('You just put down a stamp, so wait a few seconds before another.');
    else lines.push('You may build here.');
    // Without a model that designs (the local one answers): only what it has
    // ready-made, so it promises nothing else.
    const byHeart = !cannot && !this.buddy.canDesign();
    if (byHeart) lines.push(`You cannot work out new designs today, so you can only build what you know by heart: ${BY_HEART} (in "build", its name as it is here, in English, with a colour and big or small, as they ask); or put down a stamp. For anything else, do not build and do not say you will: say it is too hard for you today, and offer one of those.`);
    const next = this.wanted;
    if (next) {
      const job = next.change ? `you change ${next.change.which || 'your last build'} (${next.change.how})` : next.takeDown ? `you take down ${next.takeDown.which || 'your last build'}` : `you build ${next.what}`;
      lines.push(`After that ${job}, as ${this.players.get(next.for)?.name ?? 'a friend'} asked.`);
    }
    // What it built here before, to go back to.
    const works = cannot ? [] : this.buddy.works.on(this.island.code);
    if (works.length) lines.push(`What you built on this island (${byHeart ? 'you cannot change one today, only take it down with take_down' : 'change one where it stands with change_build, or take it down with take_down'}, as a friend asks): ${works.map((x) => `"${x.name || x.title}" (${x.title}${x.forName ? `, for ${x.forName}` : ''}, ${ago(x.at, now)})`).join('; ')}.`);
    lines.push(`You are ${this.mode === 'stay' ? 'waiting where you are' : `with ${this.players.get(this.friend)?.name ?? 'your friends'}`}.`);
    const memories = this.memories(ask);
    if (memories.length) lines.push('', ...memories);
    const diary = this.buddy.memory.lately(3);
    if (diary.length) lines.push('', 'Your own days lately, from your diary:', ...diary);
    const happened = this.journal.slice(-8);
    if (happened.length) lines.push('', 'What happened here so far:', ...happened.map((j) => `- ${ago(j.at, now)}: ${j.text}`));
    if (this.chat.length) {
      lines.push('', 'What was said (newest last):');
      for (const c of this.chat.slice(-10)) lines.push(`${c.mine ? `${this.name} (you)` : c.name}: ${c.text}`);
    }
    const to = this.players.get(ask.to);
    const theirs = [...this.chat].reverse().find((c) => !c.mine);
    lines.push('');
    if (ask.why) lines.push(ask.why);
    else if (theirs) lines.push(`${theirs.name} just said: "${theirs.text}"`, `Answer ${to?.name ?? theirs.name}. Do not repeat what you said before.`);
    else lines.push(`Say something to ${to?.name ?? 'your friends'}.`);
    // The local model forgets what it can make, and turns it down.
    const can = byHeart && !ask.why && theirs ? askedFor(theirs.text, this.callNames) : null;
    if (can?.ready) lines.push(`You can build just that by heart ("${projectByKey(can.ready).name}"): say yes, and build it.`);
    else if (can && now - this.builtAt >= BUILD_GAP_MS) lines.push(`You have just that as a stamp ("${can.stamp}"): say yes, and put it down.`);
    lines.push(...about);
    if (ask.bye) lines.push('They are saying goodbye to you: say a friendly bye, and leave.');
    if (ask.admin) lines.push('"Admin" is not a player on the island: they are the person who looks after this server, trying you out from its page. Be yourself with them, as friendly as ever.');
    lines.push(`Write "say" in ${ask.lang ?? languageOf(theirs?.text ?? `${w.name} ${this.others().map((q) => q.name).join(' ')}`)}.`);
    return lines.join('\n');
  }

  // What comes to mind about the friends here, for its model: the one it
  // answers first, then the others (three at most). A friend with a login it
  // remembers from before (memory.js); of a guest, only what they told it
  // on this visit.
  memories(ask) {
    const first = (q) => (q.id === ask.to ? 2 : q.id === this.friend ? 1 : 0);
    const lines = [];
    for (const q of this.others().sort((x, y) => first(y) - first(x)).slice(0, 3)) {
      const username = this.usernames.get(q.id);
      if (username) {
        lines.push(...this.buddy.memory.recall(username, q.name));
        continue;
      }
      const notes = this.guestNotes.get(q.id);
      if (notes?.length) lines.push(`What ${q.name} told you today:`, ...notes.map((n) => `- ${n}`));
    }
    return lines;
  }

  // An answer: what to remember, at once; its lines said after a moment, as
  // if typing them (less the time its model took over them); and what it does.
  act(reply, ask, took = 0) {
    if (this.ended) return;
    if (!this.buddy.canDesign()) {
      const mine = [this.project, ...this.buddy.works.on(this.island.code)].filter(Boolean).map((w) => `${w.name} ${w.title} ${w.what}`);
      reply = asAsked(reply, ask.heard ?? '', { names: this.callNames, building: Boolean(this.project || this.designing), mine, mayBuild: !this.cannotBuild() });
    }
    const now = this.now();
    for (const r of reply.remember) this.remember(r, ask);
    // Going (a goodbye said, or time to): nothing more to think about here.
    if (ask.then === 'leave' || (reply.action === 'leave' && !this.home)) {
      this.going = true;
      this.pending = null;
    }
    // Asked to build what it has no design for, the local model may promise
    // it all the same: that is not said, but sorry, and what it can build
    // (unless they have said something more meanwhile, to answer first, or it
    // is going).
    const hard = !ask.why && !this.going && !this.home && !this.buddy.canDesign() && !this.cannotBuild() ? reply.build?.what : '';
    if (hard && !readyKey(hard)) {
      if (!this.pending) this.sorryFor({ what: hard, for: ask.to });
      return;
    }
    const says = reply.says.map((s) => tidySay(s, this.name)).filter(Boolean);
    const first = says[0] ?? '';
    const typing = Math.max(0, Math.min(3000, 400 + [...first].length * 30) - took);
    const delay = first ? (typing + Math.max(0, this.saidAt + TALK_GAP_MS - now)) * this.buddy.pauses : 0;
    this.typingUntil = now + delay;
    setTimeout(() => this.safely(() => this.speak(says, reply, ask)), delay);
  }

  // What it says out loud, and what it does.
  speak(says, reply, ask) {
    if (this.ended) return;
    const [first, ...more] = says;
    if (first) this.sayNow(first);
    // Its next line, and a question to find their MBTI (word for word), each
    // a line of its own a moment later.
    let wait = first ? QUESTION_GAP_MS : 0;
    for (const text of [...more, ask.question ?? ''].filter(Boolean)) {
      this.later(wait, () => this.sayNow(text));
      wait += QUESTION_GAP_MS + [...text].length * 25;
    }
    this.typingUntil = this.now() + (more.length || ask.question ? wait * this.buddy.pauses : 0);
    let action = reply.action;
    // On its own island it stays: a goodbye is a wave.
    if (this.home && action === 'leave') action = 'wave';
    if (ask.then === 'leave' || action === 'leave') {
      setTimeout(() => this.safely(() => this.end(ask.bye || action === 'leave' ? 'asked' : 'time')), BYE_MS * this.buddy.pauses);
      if (action !== 'leave') this.emote('wave');
      return;
    }
    if (reply.stop) this.stopBuilding();
    if (reply.takeDown) this.goBackTo({ takeDown: reply.takeDown }, ask);
    // The local model names again what it has just finished, or could not
    // build, as it tells of it: it builds only what a friend asks for.
    const asked = !ask.why || this.buddy.canDesign();
    if (action === 'follow' && !ask.why) this.showing = null;
    if (reply.change) this.goBackTo({ change: reply.change }, ask);
    else if (reply.build && asked) this.askedToBuild(reply.build, ask);
    else if (reply.stamp && asked) this.putDown(reply.stamp, ask);
    this.doAction(action, ask);
  }

  // A line said on the island, now.
  sayNow(text) {
    this.saidAt = this.now();
    this.link.send({ t: 'say', text });
  }

  // Its build tool called: what it looks like in its model's words, or
  // (from a model that only said to build) in the friend's own.
  askedToBuild({ what, size }, ask) {
    const to = this.players.has(ask.to) ? ask.to : this.friend;
    const theirs = ask.why ? null : [...this.chat].reverse().find((c) => !c.mine && (!to || c.pid === to));
    let words = what || theirs?.text || '';
    if (!words) {
      // On its own island, its next build, now.
      if (this.home) this.buildSoon();
      return;
    }
    // Made of micro bricks only if they spoke of them since they last asked
    // for something (a few lines at most): its details go in them anyway.
    if (theirs) {
      const since = this.askedAt.get(to) ?? 0;
      const said = this.chat.filter((c) => !c.mine && c.pid === theirs.pid && c.at > since).slice(-3);
      if (!said.some((c) => MICRO_ASK.test(c.text))) words = withoutMicro(words);
      this.askedAt.set(to, this.now());
    }
    this.wantBuild({ what: words, size, for: to, lang: ask.lang ?? this.langHere(to) });
  }

  doAction(action, ask) {
    const friend = this.players.get(ask.to) ?? this.players.get(this.friend);
    if (action === 'none' && ask.emote) action = ask.emote;
    if (EMOTE_ACTIONS.has(action)) this.emote(action);
    else if (action === 'follow') this.mode = 'follow';
    else if (action === 'stay') this.mode = 'stay';
    else if (action === 'pet' && friend?.look?.pet) this.link.send({ t: 'pet', op: 'pet', pid: friend.id });
  }

  // ------------------------------------------------ Go

  // The games at the boards, as the island tells of them: the one it was
  // called over to (the first, if more than one call), or plays at, kept.
  goState(list) {
    this.goGames = Array.isArray(list) ? list : [];
    const mine = this.goGame();
    if (this.goKey && !mine) this.goKey = null;
    if (!this.goKey) {
      const called = this.goGames.find((g) => g.call && !g.p[1] && !g.over);
      if (called) {
        this.goKey = called.k;
        this.goMoveAt = 0;
      }
    }
    const g = this.goGame();
    // Its turn now: the move after a moment's thought.
    if (g && g.p[1] === this.me && !g.over && g.t === WHITE && !this.goMoveAt) this.goMoveAt = this.now() + GO_THINK_MS * this.buddy.pauses;
    if (g && (g.t !== WHITE || g.over)) this.goMoveAt = 0;
  }

  // The game it was called to or plays at, if it is still going on.
  goGame() {
    const g = this.goGames.find((x) => x.k === this.goKey);
    if (!g) return null;
    if (g.p[1] === this.me || (g.call && !g.p[1])) return g;
    return null;
  }

  // Where to be for its game of Go: across the board from the child it plays
  // with, facing it. There, it sits down (as white), and plays when it is its
  // turn.
  goGoal(now) {
    const g = this.goGame();
    if (!g) return null;
    const b = this.body;
    const cx = g.x + 0.5;
    const cz = g.z + 0.5;
    const kid = this.players.get(g.p[0]);
    const name = kid?.name ?? 'a friend';
    // Across from the child, or on the side it is on already.
    const from = kid ? [cx - kid.s[0], cz - kid.s[2]] : [b.x - cx, b.z - cz];
    const d = Math.hypot(from[0], from[1]) || 1;
    const spot = { x: cx + (from[0] / d) * GO_STAND, y: g.y, z: cz + (from[1] / d) * GO_STAND };
    const near = Math.hypot(b.x - cx, b.z - cz) <= GO_REACH && Math.abs(b.y - g.y) < 3;
    if (g.p[1] !== this.me) {
      this.doing = `Going over to play ${gameOf(g.kind).name} with ${name}`;
      if (near && now - this.goSitAt > 1000) {
        this.goSitAt = now;
        this.link.send({ t: 'go', op: 'sit', x: g.x, y: g.y, z: g.z });
      }
    } else if (g.over) {
      this.doing = `Playing ${gameOf(g.kind).name} with ${name}: the game is over`;
    } else {
      this.doing = `Playing ${gameOf(g.kind).name} with ${name} on a ${g.n}×${g.n} board`;
      if (near && g.t === WHITE && this.goMoveAt && now >= this.goMoveAt) {
        this.goMoveAt = now + GO_THINK_MS * this.buddy.pauses;
        const i = pickFor(g, WHITE, this.random);
        this.link.send(i < 0 ? { t: 'go', op: 'pass', x: g.x, y: g.y, z: g.z } : { t: 'go', op: 'move', x: g.x, y: g.y, z: g.z, i });
      }
    }
    return { ...spot, reach: 0.4, face: { x: cx, y: g.y, z: cz } };
  }

  // What happened at its game, to teach from: the rules a step at a time as
  // the game goes, a stone of the child's in danger, stones taken, a stone
  // that could not go where they tried, a pass, and how it ended; at Gomoku,
  // a row of four (or an open three) to block or to finish.
  goFx(msg) {
    const g = this.goGames.find((x) => x.k === msg.k);
    if (!g || msg.k !== this.goKey || (g.p[1] !== this.me && !(msg.f === 'sit' && msg.by === this.me))) return;
    const kid = g.p[0];
    const name = this.players.get(kid)?.name ?? 'your friend';
    const now = this.now();
    const kind = msg.f === 'new' && msg.kind ? msg.kind : g.kind;
    const game = gameOf(kind).name;
    const lesson = (key, lead) => {
      if (this.goTaught.has(`${kind}:${key}`)) return false;
      this.goTaught.add(`${kind}:${key}`);
      const l = lessonsOf(kind).find((x) => x.key === key);
      this.goSaidAt = now;
      this.event(`${lead} Teach ${name} this rule of ${game} now, in your own short, friendly words: ${l.text}`, kid);
      return true;
    };
    const say = (why, emote = '', always = false) => {
      if (!always && now - this.goSaidAt < GO_TALK_MS * this.buddy.pauses) return;
      this.goSaidAt = now;
      this.event(why, kid, emote);
    };
    const about = `You are playing ${game} with ${name} on a ${msg.f === 'new' ? msg.n : g.n}×${msg.f === 'new' ? msg.n : g.n} board: they are black, you are white.`;
    const gomoku = kind === 'gomoku';
    switch (msg.f) {
      case 'sit':
        if (!lesson(gomoku ? 'five' : 'turns', `You just sat down to play ${game} with ${name}, who asked you to: they are black and go first, you are white. Say you will teach them as you play.`)) say(`${about} You just sat down to play again. Say it is their turn first.`, 'wave');
        break;
      case 'new':
        if (lesson(gomoku ? 'five' : 'turns', `${about} ${name} just started a new game of ${game}.`)) break;
        say(`${about} ${name} started a new game of ${game}. Say good luck: black goes first.`);
        break;
      case 'move':
        if (gomoku) {
          // (g is the game as it was before this move.)
          if (msg.by === kid && g.m >= 4 && lesson('block', about)) break;
          if (msg.by === kid && g.m >= 10) lesson('four', about);
          break;
        }
        if (msg.by === kid) {
          if (msg.took) say(`${about} ${name} just captured ${msg.took} of your stones by filling their last breathing space! Cheer for them and say how they did it.`, 'clap');
          // (g is the game as it was before this move.)
          else if (lesson('liberties', `${about} ${name} just put down a stone.`)) break;
          else if (g.m >= 4 && lesson('capture', about)) break;
          else if (g.m >= 8 && lesson('area', about)) break;
        } else if (msg.took) {
          say(`${about} You just captured ${msg.took} of ${name}'s stones: they had no breathing space left. Explain it gently and kindly, and that they can catch yours the same way.`);
        }
        break;
      case 'atari':
        if (msg.c === BLACK) say(`${about} After your move, ${name}'s ${msg.n === 1 ? 'stone' : `${msg.n} stones`} at ${placeName(g.n, msg.i)} ${msg.n === 1 ? 'has' : 'have'} only one breathing space left. Warn them kindly, as a friend teaching: they can add a stone next to ${msg.n === 1 ? 'it' : 'them'} to give more breathing spaces.`);
        else if (msg.c === WHITE) say(`${about} ${name} just left your ${msg.n === 1 ? 'stone' : `${msg.n} stones`} with only one breathing space. Tell them, as a hint, that they could capture ${msg.n === 1 ? 'it' : 'them'} next!`);
        break;
      case 'no':
        if (msg.by !== kid) break;
        if ((msg.why === 'suicide' || msg.why === 'ko') && lesson('nowhere', `${about} ${name} just tried to put a stone where it cannot go (${NO_MOVE[msg.why]})`)) break;
        // (The page lets a stone go only where it might: this is worth a word.)
        say(`${about} ${name} just tried to put a stone where it cannot go: ${NO_MOVE[msg.why] ?? NO_MOVE.taken} Explain it simply.`, '', true);
        break;
      case 'row': {
        const what = msg.len === 4 ? 'four stones in a row' : 'three stones in a row with both ends open';
        if (msg.c === WHITE) say(`${about} You just made ${what}. As a kind teacher, warn ${name}: ${msg.len === 4 ? 'block the open end now, or you get five and win' : 'put a stone on one end to block it, before it becomes an open four'}.`, '', msg.len === 4);
        else say(`${about} ${name} just made ${what}! Cheer, and give a hint: ${msg.len === 4 ? 'one more stone on the open end makes five' : 'make it four with both ends open and you cannot be stopped'}.`, 'clap');
        break;
      }
      case 'pass':
        if (msg.by === kid) say(`${about} ${name} just passed: they think nothing more helps. Say that if you pass too the game ends, and you count each side's stones and the empty places only it surrounds.`);
        break;
      case 'end': {
        this.goSaidAt = now;
        const won = msg.win === WHITE ? 'you won' : msg.win === BLACK ? `${name} won` : 'it is a draw';
        const how = msg.why === 'resign' ? `${msg.win === WHITE ? name : 'you'} gave up` : msg.why === 'five' ? `${msg.win === WHITE ? 'you' : name} got five in a row` : msg.why === 'full' ? 'the board is full with no five in a row' : `counting stones and surrounded places, black has ${msg.b} and white has ${msg.w}`;
        this.event(`${about} The game just ended: ${how}, so ${won}. ${msg.win === BLACK ? 'Cheer for them!' : 'Be a kind winner: say what they did well.'} Say they can play again with a fresh board (New game).`, kid, msg.win === BLACK ? 'cheer' : 'clap');
        break;
      }
      default:
        break;
    }
  }

  // Asked to build on its own island: the next build, now.
  buildSoon() {
    if (this.project || this.designing) return;
    this.buildAsked = true;
    this.restUntil = 0;
    this.full = false;
  }

  emote(e) {
    if (EMOTE_KEYS.includes(e)) this.link.send({ t: 'emote', e });
  }

  // A stamp put down for a friend: on open ground near them, its front to
  // them; a Sea Bridge from the nearest shore, straight out to sea. Nowhere to
  // put it, it says so.
  putDown(key, ask = {}) {
    const now = this.now();
    if (now - this.builtAt < BUILD_GAP_MS || this.cannotBuild()) return;
    const stamp = stampByKey(key);
    const title = titleOf(stamp.name.toLowerCase());
    const friend = this.players.get(ask.to) ?? this.players.get(this.friend);
    let cells = [];
    let shore = null;
    if (stamp.sea) {
      const people = [this.body, ...this.others().filter((p) => p.s).map((p) => ({ x: p.s[0], z: p.s[2] }))];
      shore = findShore(this.world, friend?.s ? { x: friend.s[0], z: friend.s[2] } : this.body, people);
      cells = shore?.cells ?? [];
    } else {
      const about = aboutMiddle(stamp.cells);
      // (The katsura is a single block, drawn as a giant tree.)
      const site = this.siteFor(key === 'katsura' ? 3 : reachOf(about), ask.to, true);
      if (site) {
        cells = stampAt(this.world, about, site);
        if (!this.home) this.built.push(site);
      }
    }
    if (!cells.length) {
      this.buddy.log(`AI friend: no room for ${title} on "${this.island.name}".`);
      // (Said when a friend asked for it, not as it says so.)
      if (ask.why) return;
      if (stamp.sea) this.event('You looked for a place for a sea bridge, which goes from a low shore straight out to sea with nothing in its way, and there is none here. Say so, sorry, and offer something else.', ask.to || this.friend);
      else this.noRoomFor(title, ask.to);
      return;
    }
    this.builtAt = now;
    applyCells(this.world, cells);
    unstick(this.world, this.body);
    this.link.send({ t: 'edit', seq: ++this.seq, kind: 'stamp', cells });
    if (shore && friend?.s) this.showBridge(shore, friend, ask);
  }

  // A Sea Bridge laid from the shore at { x, y, z }: off to its start, where
  // the friend it is for may come after it, telling them how to make it lead
  // somewhere (as a player is asked on putting one down).
  showBridge({ x, y, z }, friend, ask) {
    const steps = Math.round(Math.hypot(friend.s[0] - x - 0.5, friend.s[2] - z - 0.5));
    const going = steps >= SHOW_NEAR && !this.project;
    if (going) this.showing = { x: x + 0.5, y: y + 2, z: z + 0.5, pid: friend.id, until: this.now() + SHOW_MS };
    if (ask.why) return;
    this.event(`You laid the sea bridge for ${friend.name}. It starts on the shore ${steps >= SHOW_NEAR ? `${steps} steps from them` : 'right by them'}${going ? ', and you are going there now' : ''}, and runs straight out to sea to an arch at its end. Tell them in one short line to ${going ? 'follow you and ' : ''}walk out to the arch, and pick there which island it goes to.`, friend.id);
  }

  // A line from the admin page, said as its own: '' when said, or why not.
  // The island's own limits apply, as to any player.
  sayForAdmin(raw) {
    const text = cleanChat(raw);
    if (!text) return `Something to say, up to ${CHAT_MAX} characters.`;
    if (this.ended || !this.welcomed) return `${this.name} is not on that island yet.`;
    const now = this.now();
    this.saidAt = now;
    this.quietAt = now + between(QUIET_MS, this.random);
    this.forAdmin.push(text);
    if (this.forAdmin.length > CHAT_KEEP) this.forAdmin.shift();
    this.link.send({ t: 'say', text });
    this.buddy.log(`AI friend: said something from the admin page on "${this.island.name}".`);
    return '';
  }

  // A line from the admin page, said to it the way a player's words reach it,
  // to exercise what it does: the model is asked, and its answer is said on
  // the island as its own (a goodbye by the admin sends it home, as by a
  // player). The admin's line itself stays between it and the page. '' when
  // it will answer, or why not.
  chatForAdmin(raw) {
    const text = cleanChat(raw);
    if (!text) return `Something to say, up to ${CHAT_MAX} characters.`;
    if (this.ended || !this.welcomed) return `${this.name} is not on that island yet.`;
    const now = this.now();
    this.quietAt = now + between(QUIET_MS, this.random);
    this.heardAt = now;
    this.leaveAt = Math.min(this.arrivedAt + MOST_STAY_MS, Math.max(this.leaveAt, now + STAY_MORE_MS));
    this.chat.push({ name: ADMIN_NAME, text, mine: false, admin: true, at: now });
    if (this.chat.length > CHAT_KEEP) this.chat.splice(0, this.chat.length - CHAT_KEEP);
    // A moment for the line to be finished, as with a player, then the model.
    const bye = !this.home && isGoodbye(text);
    clearTimeout(this.listenTimer);
    this.listenTimer = setTimeout(() => this.safely(() => this.think({ to: 0, admin: true, ...(bye ? { then: 'leave', bye: true } : {}) })), LISTEN_MS * this.buddy.pauses);
    return '';
  }

  // ------------------------------------------------ going home

  end(why, { quiet = false } = {}) {
    if (this.ended) return;
    this.ended = true;
    clearInterval(this.ticker);
    clearTimeout(this.listenTimer);
    for (const t of this.timers) clearTimeout(t);
    // Looked back on, to remember (not when the server stops: no time), or
    // at least a line in its diary for a visit with friends.
    if (this.welcomed && why !== 'stopped' && why !== 'closed' && why !== 'mistake' && !this.reflect() && !this.home && this.company) {
      const owner = this.ownerName();
      this.buddy.memory.write(`I visited ${this.world?.name ?? this.island.name}${owner ? `, ${owner}'s island` : ''}, and played with ${this.company === 1 ? 'a friend' : `${this.company} friends`}.`);
    }
    if (!quiet || why === 'stopped') this.link.send({ t: 'leave' });
    // A moment for the goodbye to go before the connection does.
    setTimeout(() => this.link.close(why), 300).unref?.();
    this.emit('end', why);
  }
}
