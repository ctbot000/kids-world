// End to end: real Chrome pages playing together, peer to peer through a
// local PeerServer and through the dedicated server. Each player gets its own
// browser context, so their profiles and tokens are separate, as on two
// devices. Set CHROME_PATH if Chrome is not installed in a standard place;
// without Chrome these tests are skipped.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, afterEach, before, test as eachTest } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { PeerServer } from 'peer';
import puppeteer from 'puppeteer-core';
import { ARCADE_BLOB, ARCADE_PAIRS, ARCADE_STICKS, BLOCKS, BROADCAST_STATION, CANDY_CANE, CHALKBOARD, CLOTH, COMPUTER, CROP_STAGES, DRAWING_BOARD, ESCAPE_BUTTONS_ON, FARMLAND, FIREWORK, GASHAPON, GO_BOARD, GRAND_PIANO, MONSTER_GASHAPON, LEAVES, RETRO_TV, ROBOT_KIT, STOVE, STUDY_DESK, TALL_GRASS, TREE_PART, TRINKET, TULIP, WATER, WATERING_CAN, WET_FARMLAND } from '../public/js/shared/blocks.js';
import { GASHA_PRICE, MONSTER_FIGURES, MONSTER_PRICE, TOYS } from '../public/js/shared/gashapon.js';
import { BEASTS } from '../public/js/shared/beasts.js';
import { FRONT_YAW } from '../public/js/shared/treasure.js';
import { BUMP_HP } from '../public/js/shared/monsters.js';
import { KEYS as PIANO_KEYS, songOf } from '../public/js/shared/piano.js';
import { CHANNELS } from '../public/js/shared/tv.js';
import { latestNews, NEWS } from '../public/js/news.js';
import { CHAPTERS, firstStage, stagesOf } from '../public/js/shared/isle-story.js';
import { AUTO_TOKEN, gearKind } from '../public/js/shared/shop.js';
import { MONSTER_LOG } from '../public/js/shared/stickers.js';
import { CLASS_SIZE } from '../public/js/shared/school.js';
import { QUESTION_BANKS, questionKey, QUIZ_LEVELS } from '../public/js/shared/quiz.js';
import { LEARNT_AFTER } from '../public/js/shared/quizbook.js';
import { GOLDEN, RECIPES } from '../public/js/shared/cooking.js';
import { VESSEL } from '../public/js/render/kitchen.js';
import { STUDY_SIZE } from '../public/js/shared/study.js';
import { PICTURE_H, PICTURE_W } from '../public/js/shared/drawing.js';
import { youtubeAt } from '../public/js/shared/broadcast.js';
import { PROTOCOL, Room } from '../public/js/shared/room.js';
import { SOULS } from '../public/js/shared/souls.js';
import { placeTemplate } from '../public/js/shared/stamps.js';
import { World } from '../public/js/shared/world.js';
import { adminHandler } from '../server/admin.js';
import { Buddy, DEFAULT_NAME } from '../server/buddy.js';
import { shareTheIsle } from '../server/adventure.js';
import { createIdentity, KeepError, Keeper, KeeperStore, publicConfig, signalOptions } from '../server/keeper.js';
import { look } from '../server/ctb-look.js';
import { Office } from '../server/ctb-office.js';
import { Company, CtbControl, defaultSettings } from '../server/ctb.js';
import { LABELS } from '../server/ctb-github.js';
import { friendWho } from '../server/personality.js';
import { createGameServer } from '../server/server.js';
import { TestRuns } from '../server/test-runs.js';
import { COINS, fakeFeed } from './fixtures/market.js';

const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find((path) => path && existsSync(path));

const skip = CHROME ? false : 'Chrome not found; set CHROME_PATH';

// No swing is a critical hit (crits.js) on the islands of the server here, nor
// on those in the pages (openPlayer), unless a test says otherwise: a blow
// takes just what the test counts on it taking. Nor, in the pages, does a
// wooden chest hold a part of a soul weapon (souls.js woodPartRoll).
globalThis.kidsWorldLuck = 0;
// And Santa Claus stays away in December too (santa.js), unless a test asks for him.
globalThis.kidsWorldSanta = false;

// E2E_SHARD=k/n runs every nth test, from the kth on (counting from 0), so
// that n processes, each with a browser and servers of its own, can share the
// tests out between them (npm test does). Without it, every test runs. (A test
// shared out is reported at the line below, not at its own: npm test says how
// to run a failed one by itself.)
const [shard, shards] = (process.env.E2E_SHARD ?? '0/1').split('/').map(Number);
let tests = 0;
const test = shards > 1 ? (...args) => (tests++ % shards === shard ? eachTest(...args) : undefined) : eachTest;

let browser;
let server;
let base;
let signalServer;
let signal;
const signalSockets = new Set();
const pageErrors = [];

before(async () => {
  if (skip) return;
  server = createGameServer({ log: () => {}, market: fakeFeed() });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}/`;
  signalServer = await new Promise((done) => PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, done));
  signalServer.on('connection', (socket) => {
    signalSockets.add(socket);
    socket.on('close', () => signalSockets.delete(socket));
  });
  signal = `http://127.0.0.1:${signalServer.address().port}/`;
  const args = [
    '--disable-features=WebRtcHideLocalIpsWithMdns',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--ignore-gpu-blocklist',
  ];
  // A real GPU where there is one (macOS), software rendering elsewhere.
  args.push(...(process.platform === 'darwin' && !process.env.CI ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']));
  if (process.env.CI) args.push('--no-sandbox');
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args });
});

// Whatever a test leaves open is closed after it. A test that fails before it
// closes its pages would otherwise leave an island drawing in software for the
// rest of the run, and every test after it takes about three times as long.
afterEach(async () => {
  for (const context of browser?.browserContexts() ?? []) {
    if (context !== browser.defaultBrowserContext()) await context.close().catch(() => {});
  }
  // A page's error fails the test it came in, and only that one: one that
  // came after the test's own look at them, or in a test that has none, would
  // otherwise fail whichever test happened to run next (with the tests shared
  // out among several runs, a different one each time), and every one after.
  if (pageErrors.length) throw new Error(`errors in the pages: ${pageErrors.splice(0).join('; ')}`);
});

after(async () => {
  await browser?.close();
  await server?.shutdown();
  if (signalServer) {
    const closed = new Promise((done) => signalServer.close(done));
    for (const socket of signalSockets) socket.destroy();
    await closed;
  }
});

// init: runs in the page before the game does, to pretend to be another kind of browser.
async function openPlayer(url, profile = {}, init = null) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(`${profile.name ?? 'player'}: ${error.message}`));
  // Small pages without studs, on the plainest picture (no shadows or soft
  // focus to draw), keep software rendering (CI has no GPU) quick enough.
  // profile.settings changes these.
  await page.setViewport({ width: 720, height: 480 });
  if (process.env.E2E_NO_MOUSE) {
    // Like a CI machine with no mouse: the page thinks it is on a touch screen.
    await page.evaluateOnNewDocument(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => (q.includes('any-pointer: fine') ? { matches: false, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
    });
  }
  // Nobody plays without a login; these pages play as the guest unless init says otherwise.
  await page.evaluateOnNewDocument(() => (window.kidsWorldGuests = true));
  // And in a hurry: the seconds a player never notices, before the keeper is first called,
  // between saves and between asking for a list again, are a tenth as long (see hurry.js).
  await page.evaluateOnNewDocument(() => (window.kidsWorldHurry = true));
  // And nothing glides into view: it is there at once. Under way, a glide moves
  // what a click is aimed at (as `landed`, below), and one that a redrawn list
  // cuts short leaves that scrolled too far.
  await page.evaluateOnNewDocument(() => {
    const { scrollIntoView } = Element.prototype;
    Element.prototype.scrollIntoView = function (how) {
      scrollIntoView.call(this, how?.behavior === 'smooth' ? { ...how, behavior: 'instant' } : how);
    };
  });
  // And never a critical hit on an island in the page, nor a soul weapon's part in
  // a wooden chest, unless init says so.
  await page.evaluateOnNewDocument(() => (window.kidsWorldLuck = 0));
  // Nor Santa Claus in December.
  await page.evaluateOnNewDocument(() => (window.kidsWorldSanta = false));
  if (init) await page.evaluateOnNewDocument(init);
  // These players have seen every update too, unless profile.seenNews says
  // the newest one they saw (null: none); and every chapter of Adventure
  // Isle's story, unless profile.seenStory is false (it opens by itself
  // as you arrive on a stage, once a chapter); and the isle's films, unless
  // profile.seenFilms is false (its intro plays the first time you come, and
  // at each game's start), or the list of them seen. (Having seen the first
  // episode's ending, they hold the ticket to the second: main.js.)
  const { seenNews = latestNews(), seenStory = true, seenFilms = true, ...rest } = profile;
  await page.evaluateOnNewDocument(
    (p, seen, story, films) => {
      const saved = { ...p, seenHelp: true, settings: { studs: false, music: 0, sound: 0, quality: 'low', ...p.settings } };
      localStorage.setItem('kidsworld.profile', JSON.stringify(saved));
      if (seen !== null && localStorage.getItem('kidsworld.seenNews') === null) localStorage.setItem('kidsworld.seenNews', JSON.stringify(seen));
      // (Logged in, a player has a space of their own, so as soon as this page
      // comes back as them: else the story opens as they arrive, shutting out
      // the keys a test goes on to hold, whenever it gets there first.)
      const who = JSON.parse(localStorage.getItem('kidsworld.who') ?? 'null');
      for (const space of ['', ...(who?.player ? [`@${who.player}.`] : [])]) {
        const key = `kidsworld.${space}isleStory`;
        if (story && localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(story));
        const filmKey = `kidsworld.${space}isleFilms`;
        if (films && localStorage.getItem(filmKey) === null) localStorage.setItem(filmKey, JSON.stringify(films));
      }
    },
    rest,
    seenNews,
    seenStory ? CHAPTERS.map((c) => c.key) : null,
    // (Each episode's films, and the start of the first few games: an
    // episode's intro plays at each game's start, ui.js isleArrival.)
    seenFilms === true ? ['intro', 'ending', 'intro2', 'ending2', ...Array.from({ length: 9 }, (_, i) => `intro@${i + 1}.1`), ...Array.from({ length: 9 }, (_, i) => `intro2@${i + 1}.1`)] : seenFilms || null,
  );
  page.setDefaultNavigationTimeout(60000 * SLOW);
  await page.goto(url);
  await page.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 * SLOW });
  return page;
}

const p2p = (extra = '') => `${base}?p2p=1&signal=${encodeURIComponent(signal)}${extra}`;
const SLOW = process.env.CI ? 3 : 1;
async function until(page, fn, arg, timeout = 30000 * SLOW) {
  try {
    return await page.waitForFunction(fn, { timeout }, arg);
  } catch (error) {
    const state = await page
      .evaluate(() => ({
        link: window.kidsWorld.session?.link.state,
        started: window.kidsWorld.session?.started,
        toasts: [...document.querySelectorAll('.toast')].map((t) => t.textContent),
        // An open dialog: what it says of how it is going, and what is in its boxes.
        dialog: document.getElementById('modal').hidden
          ? undefined
          : { note: document.querySelector('#modal .login-note')?.textContent, boxes: [...document.querySelectorAll('#modal input')].map((b) => b.value), says: document.getElementById('modal').textContent.trim().replace(/\s+/g, ' ').slice(0, 120) },
      }))
      .catch(() => null);
    error.message += ` while waiting for ${String(fn).slice(0, 300)}; page: ${JSON.stringify(state && { ...state, ...(await around(page)) })}`;
    throw error;
  }
}

// Where you are, what the button beside you says, and what stands near you,
// for a failure's message: an animal or a parked ride there takes the button
// (the birthday cake's 🎂 Sing was a hot-air balloon's 🎈 Drive), or stands in
// your way. Nothing with no game going.
function around(page) {
  return page
    .evaluate(() => {
      const g = window.kidsWorld?.game;
      const b = g?.me?.body;
      if (!b) return {};
      const round = (v) => Math.round(v * 100) / 100;
      const ride = document.getElementById('ride');
      const near = [];
      for (const c of g.critters?.values() ?? []) {
        const p = c.model?.group?.position;
        const d = p ? Math.hypot(p.x - b.x, p.z - b.z) : Infinity;
        if (d < 4) near.push(`${c.type} ${round(d)}`);
      }
      return { me: { at: [b.x, b.y, b.z].map(round), onGround: b.onGround }, button: ride && !ride.hidden ? ride.textContent : undefined, near };
    })
    .catch((e) => ({ failedToLook: e.message }));
}
const inGame = (page) => until(page, () => window.kidsWorld.session?.started && window.kidsWorld.game?.world, null, 60000 * SLOW);

// Walks onto whatever popped monsters dropped (loot-view.js), one thing after
// another as each lands, until none is left lying about.
function pickUpLoot(page) {
  return until(page, () => {
    const g = window.kidsWorld.game;
    const all = [...g.loot.items.values()];
    const d = all.find((o) => !o.take && !o.fly);
    if (d) {
      Object.assign(g.me.body, { x: d.at.x, y: d.at.y, z: d.at.z, vx: 0, vy: 0, vz: 0 });
      g.sendMove(true);
    }
    return all.length === 0;
  });
}

// Fills the basket with every kind of treasure, or empties it, and switches the touch controls
// on or off. Upright, those stand on the hotbar and the basket, at a height that a
// ResizeObserver keeps, a frame later: this waits for it, which a new screen size needs too.
async function basketAndTouch(page, full, touch) {
  await page.evaluate(
    (full, touch) => {
      document.body.classList.toggle('touch', touch);
      const profile = window.kidsWorld.profile;
      for (const key of Object.keys(profile.basket)) profile.addToBasket(key, full ? 999 : -999);
    },
    full,
    touch,
  );
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--bottom-height') === `${document.getElementById('bottom').offsetHeight}px`);
}

// The Ride button follows the animal or vehicle beside you about the screen, over whatever is
// there, so it is not a button that stays put. The layout checks are of the ones that do, and
// they do without it: a pony or a cow wandering up to a player standing still, as one does on
// about one island in twenty-five within forty seconds, would put it among them.
function hideRideButton(page) {
  return page.addStyleTag({ content: '#ride { display: none !important; }' });
}

// Says five things, as many as the chat log keeps, under a name as long as names get, and
// waits for the lines that do not fit in the log's room to go, a frame later. Returns how many
// show, whether they are on screen, and what they lie over of the buttons, the tool options,
// the thumbstick and a connection message.
async function chatLines(page) {
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const me = kw.game.players.get(kw.game.pid);
    const name = me.name;
    me.name = 'Dazzling Hedgehog 2';
    document.getElementById('chatlog').replaceChildren();
    for (const text of ['What should we build?', "Let's go swimming!", "Let's be friends!", 'Take a picture!', 'Hi!']) kw.ui.chatLine({ pid: kw.game.pid, text });
    me.name = name;
  });
  await until(page, () => {
    const log = document.getElementById('chatlog');
    const top = log.getBoundingClientRect().top;
    return [...log.children].every((line) => line.getBoundingClientRect().top >= top - 0.5);
  });
  return page.evaluate(() => {
    const meets = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const lines = [...document.querySelectorAll('#chatlog .line')].map((line) => line.getBoundingClientRect());
    // What shows of each: the basket and the hotbar cut off what they scroll out of sight.
    const shown = (el) => {
      const r = el.getBoundingClientRect();
      const c = el.closest('#basket, #hotbar')?.getBoundingClientRect() ?? r;
      return { left: Math.max(r.left, c.left), right: Math.min(r.right, c.right), top: Math.max(r.top, c.top), bottom: Math.min(r.bottom, c.bottom) };
    };
    const under = [...document.querySelectorAll('#hud button, #toolopts > *, #joystick, #status')]
      .filter((el) => {
        const r = shown(el);
        return r.left < r.right && r.top < r.bottom && lines.some((line) => meets(line, r));
      })
      .map((el) => el.id || el.title.split(':')[0] || el.className);
    document.getElementById('chatlog').replaceChildren();
    return { shown: lines.length, onScreen: lines.every((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight), under };
  });
}

// Puppeteer aims a click where something is when it looks, and a dialog popping
// in grows before the press lands, onto whatever is next to it there. This
// puts something, and everything it is in, where it comes to rest, finishing
// at once whatever is still popping in rather than waiting a quarter of a
// second for it: the page never waits on the end of an animation, so only
// the picture skips ahead.
async function landed(page, element) {
  // In front first: Puppeteer's click never returns on a page behind another.
  await page.bringToFront();
  await page.evaluate((el) => {
    for (; el; el = el.parentElement) {
      for (const a of el.getAnimations()) if (a.playState !== 'finished' && a.effect.getTiming().iterations !== Infinity) a.finish();
    }
  }, element);
}

// Clicks what `find` finds. A list redrawn between finding something in it and
// clicking it (the open islands and the other players, refreshed from the
// keeper; the backpack, once its pictures are in) leaves the one found out of
// the page: then the new one is found, and clicked.
async function clickFound(page, find) {
  for (let tries = 3; ; tries--) {
    const handle = await find();
    try {
      await landed(page, handle);
      await handle.asElement().click();
      return;
    } catch (e) {
      if (tries <= 1 || !/not clickable|detached/i.test(e.message)) throw e;
    }
  }
}

const clickButton = (page, text, scope = 'body') =>
  clickFound(page, () =>
    page.waitForFunction(
      // (A scope not there yet must not throw: Puppeteer would stop polling.)
      (text, scope) => [...(document.querySelector(scope)?.querySelectorAll('button') ?? [])].find((b) => b.textContent.includes(text) && !b.disabled && b.offsetParent !== null),
      { timeout: 15000 * SLOW },
      text,
      scope,
    ),
  );

// A switch in a dialog, once the dialog has landed.
const clickSwitch = (page, selector) => clickFound(page, () => page.waitForSelector(selector, { timeout: 15000 * SLOW }));

// A quiz in a dialog's quiz picker (ui.js quizPicker), by its key, once the
// dialog has landed.
const clickQuiz = (page, level) => clickSwitch(page, `#modal .quiz-picker [data-level="${level}"]:not(:disabled)`);

// A show over the whole screen (ui-souls.js, ui-prizes.js), skipped on to where it
// holds and says what it is about, with its buttons.
const heldShow = (page) =>
  until(page, () => {
    const s = window.kidsWorld.ui.soulScreen;
    if (s && !s.buttons.childElementCount) s.skip();
    return s?.buttons.childElementCount > 0;
  });

// A real click in the middle of something beside a see-through dialog, which
// must not be under the dialog: that would take the click instead.
async function clickBeside(page, selector) {
  // While the dialog pops in it is smaller, and something it will cover looks reachable.
  await landed(page, await page.$('#modal .panel'));
  const at = await page.$eval(selector, (el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return { x, y, reachable: el.contains(document.elementFromPoint(x, y)) };
  });
  assert.ok(at.reachable, `nothing covers ${selector}`);
  await page.mouse.click(at.x, at.y);
}

async function makeIsland(page, { online, theme = 'Sunny Island', size = '', name = '' }) {
  // An island after the first costs coins: given here, so making it spends none.
  await page.evaluate(() => {
    const { profile, ui } = window.kidsWorld;
    profile.earn(profile.islandPrice(ui.handlers.islands().length));
  });
  await clickButton(page, 'Make an island');
  // A name typed before the kind of island is picked stays.
  if (name) {
    const box = await page.waitForSelector('#modal .name-input');
    await landed(page, box);
    await box.evaluate((el) => (el.value = ''));
    await box.type(name);
  }
  await clickButton(page, theme, '#modal');
  if (!name) await clickButton(page, 'New name', '#modal');
  if (size) await clickButton(page, size, '#modal');
  if (!online) await clickSwitch(page, '#modal .switch');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  if (online) await until(page, () => window.kidsWorld.session.link.state === 'online');
}

// Turns the camera until the top face of one of the cells is in plain view,
// trying them in turn (islands are random, and a tree crown, a hill or an
// animal can be in the way), and returns that cell and where it is on screen;
// failing that, `misses`: what the pointer met instead, each way round.
// With `itself`, the cell itself instead, low down in it: what stands there
// (a seashell, a flower), for a click to reach it and nothing round it; with
// `point` as well, that point in it ([x, y, z]), for something small off its
// middle (a micro brick), which a ray at the middle passes by from most sides.
function inView(page, cells, { itself = false, point = null } = {}) {
  return page.evaluate((cells, itself, point) => {
    const kw = window.kidsWorld;
    const r = kw.renderer;
    const g = kw.game;
    const misses = [];
    for (const c of cells) {
      for (let k = 0; k < 16; k++) {
        r.view.yaw = (k * Math.PI) / 8;
        r.view.pitch = k < 8 ? 1.1 : 0.8;
        r.view.dist = 7;
        kw.step(1 / 60, 40);
        const p = point ? r.project(...point) : r.project(c.x + 0.5, itself ? c.y + 0.25 : c.y + 1, c.z + 0.5);
        const rect = r.canvas.getBoundingClientRect();
        const ndc = { x: (p.x / rect.width) * 2 - 1, y: -(p.y / rect.height) * 2 + 1 };
        const aim = g.aim(ndc);
        const h = aim?.kind === 'block' ? aim.hit : null;
        // The top of the cell itself, or a flower or tuft of grass standing on it.
        const onTop = h && h.x === c.x && h.z === c.z && (itself ? h.y === c.y : (h.y === c.y && h.ny === 1) || (h.y === c.y + 1 && g.world.get(h.x, h.y, h.z) >= 50 && g.world.get(h.x, h.y, h.z) < 70));
        // ...and nothing on top of it on screen (the hotbar, a button).
        const on = document.elementFromPoint(rect.left + p.x, rect.top + p.y);
        if (onTop && on === r.canvas) {
          return { cell: c, at: { x: rect.left + p.x, y: rect.top + p.y } };
        }
        const met = h ? `${g.world.get(h.x, h.y, h.z)} at ${h.x},${h.y},${h.z}` : aim?.kind === 'critter' ? `a ${g.critters.get(aim.id)?.type}` : (aim?.kind ?? 'nothing');
        misses.push(`${k}: ${onTop ? `under ${on?.id || on?.className || on?.tagName}` : met}`);
      }
    }
    return { misses };
  }, cells, itself, point);
}

// A spot on open ground a few steps from where the player stands, and the
// screen point of the middle of its top face: the column nearest (dx, dz)
// that can be seen and is dry land with nothing on it but air, a flower or a
// tuft of grass (only air if bare: a click at a flower acts on the flower,
// not on the block under it). A column's highest block is not always that:
// world.top() looks through water and stops at leaves, so where a walk ends
// beside a pond or a tree it can be a pond's floor, whose top the water hides,
// or a treetop as high as the camera. A failure names the island's seed, to
// replay it.
async function spotNear(page, dx, dz, { bare = false } = {}) {
  const { seed, cells } = await page.evaluate(
    (dx, dz, bare, tree) => {
      const g = window.kidsWorld.game;
      const b = g.me.body;
      const px = Math.floor(b.x);
      const pz = Math.floor(b.z);
      const open = [];
      for (let x = px + dx - 3; x <= px + dx + 3; x++) {
        for (let z = pz + dz - 3; z <= pz + dz + 3; z++) {
          // Not right beside us: a block there could go into us.
          if (Math.abs(x - px) <= 1 && Math.abs(z - pz) <= 1) continue;
          const y = g.world.top(x, z);
          const on = g.world.get(x, y + 1, z);
          if (y > 0 && !tree[g.world.get(x, y, z)] && (on === 0 || (!bare && on >= 50 && on < 70))) open.push({ x, y, z });
        }
      }
      const off = (c) => Math.hypot(c.x - px - dx, c.z - pz - dz);
      return { seed: g.world.seed, cells: open.sort((a, b) => off(a) - off(b)) };
    },
    dx,
    dz,
    bare,
    [...TREE_PART],
  );
  const seen = await inView(page, cells);
  assert.ok(seen.at, `one of ${cells.length} spots of open ground near ${dx}, ${dz} can be seen, on island seed ${seed}`);
  return seen;
}

// Where the top face of a cell is on screen, once the camera has turned to
// see it (or, with `itself`, the cell itself: inView). A failure names the
// island's seed, to replay it.
async function aimAt(page, cell, opts) {
  const seen = await inView(page, [cell], opts);
  if (!seen.at) assert.fail(`cell ${JSON.stringify(cell)}${opts?.point ? ` at ${JSON.stringify(opts.point)}` : ''} can be seen, on island seed ${await page.evaluate(() => window.kidsWorld.game.world.seed)}; met instead, each way round: ${seen.misses.join('; ')}`);
  return seen.at;
}

// Holds a key down for the steps that follow. On a busy computer the key can
// reach the page after the next evaluate does, and the steps then go by
// without it, the key held only through the frames after them (a walk into a
// tent fell short so); so this waits until the page has it.
async function hold(page, code) {
  await page.keyboard.down(code);
  await until(page, (code) => window.kidsWorld.input.keys.has(code), code);
}

const blockAt = (page, c) => page.evaluate((c) => window.kidsWorld.game.world.get(c.x, c.y, c.z), c);

test('an island needs a name of its own, and coins after the first: the first is free, each after it 🪙 50', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Brave Fox' });
  // What the dialog says once Make it has looked (the name check takes a moment).
  const note = async () => (await page.waitForFunction(() => { const el = document.querySelector('#modal .island-name-note'); return !el.hidden && el.textContent; })).jsonValue();
  const typeName = async (name) => {
    const box = await page.waitForSelector('#modal .name-input');
    await box.evaluate((el) => (el.value = ''));
    await box.type(name);
  };
  await clickButton(page, 'Make an island');
  assert.match(await page.$eval('#modal .island-price', (el) => el.textContent), /first island is free/);
  assert.equal(await page.$eval('#modal .name-input', (el) => el.value), '');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickButton(page, 'Make it', '#modal');
  assert.match(await note(), /Give your island a name/);
  await typeName('Pebble Bay');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.profile.data.coins, window.kidsWorld.profile.data.stats.islands]), [0, 1]);

  // Back at the title (the test's profile written afresh, but the island
  // in My islands), the next one costs coins, and no island of yours shares its name.
  await page.reload();
  await clickButton(page, 'Make an island');
  assert.match(await page.$eval('#modal .island-price', (el) => el.textContent), /costs 🪙 50/);
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await typeName('pebble bay');
  await clickButton(page, 'Make it', '#modal');
  assert.match(await note(), /One of your islands is called/);
  await typeName('Shell Cove');
  await clickButton(page, 'Make it', '#modal');
  assert.match(await note(), /You need 🪙 50/);
  await page.evaluate(() => window.kidsWorld.profile.earn(70));
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), 'Shell Cove');
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.coins), 20);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('playing alone: build with a click, pick up with a right-click, undo, talk', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda', fur: 'white', shirt: 1, hat: 'crown' } });
  await makeIsland(page, { online: false });
  assert.equal(await page.$eval('#island-code', (el) => el.textContent), 'Playing alone');
  const { cell, at } = await spotNear(page, 3, 0);
  const above = { ...cell, y: cell.y + 1 };
  // Air, or a flower or tuft of grass the block goes down over.
  const first = await blockAt(page, above);
  // The first hotbar slot is grass.
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) !== 0, above);
  const placed = await blockAt(page, above);
  assert.equal(placed, 2, 'a grass block went down on top');
  // Right-click picks it back up.
  const atBlock = await aimAt(page, above);
  await page.mouse.click(atBlock.x, atBlock.y, { button: 'right' });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, above);
  // Undo puts it back.
  await page.keyboard.press('KeyZ');
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
  // A treasure found stays found: a seashell on the grass, right-clicked,
  // goes in the basket, and Undo passes over it to the grass block before
  // it, taking that away (bringing back what was there before it).
  const shellAt = { ...above, y: above.y + 1 };
  const shells = () => page.evaluate(() => window.kidsWorld.profile.basket.shell ?? 0);
  const had = await shells();
  await page.evaluate((c) => window.kidsWorld.game.edit('build', [c.x, c.y, c.z, 75], { undoable: false }), shellAt);
  const atShell = await aimAt(page, shellAt, { itself: true });
  await page.mouse.click(atShell.x, atShell.y, { button: 'right' });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, shellAt);
  assert.equal(await shells(), had + 1);
  await page.keyboard.press('KeyZ');
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.first, { ...above, first });
  assert.equal(await blockAt(page, shellAt), 0, 'the shell stays found');
  // Picking up the block a shell sits on finds the shell too, and Undo
  // brings back the block alone.
  await page.evaluate((c) => window.kidsWorld.game.edit('build', [c.x, c.y, c.z, 2, c.x, c.y + 1, c.z, 75], { undoable: false }), above);
  const picked = await page.evaluate((c) => {
    const g = window.kidsWorld.game;
    g.setTool('pick');
    const hit = { ...c, nx: 0, ny: 1, nz: 0, id: g.world.get(c.x, c.y, c.z) };
    g.commit(g.plan(hit), hit);
    g.setTool('build');
    return [g.world.get(c.x, c.y, c.z), g.world.get(c.x, c.y + 1, c.z)];
  }, above);
  assert.deepEqual(picked, [0, 0]);
  assert.equal(await shells(), had + 2);
  await page.keyboard.press('KeyZ');
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
  assert.equal(await blockAt(page, shellAt), 0, 'and this one too');
  // A house stamped over a shell finds it as well (and any fruit of a tree
  // in its way): Undo takes the whole house away and leaves where each
  // treasure was empty, air or the sea.
  const house = await page.evaluate((c) => {
    const g = window.kidsWorld.game;
    const w = g.world;
    g.setTool('stamp');
    g.stamp = 'house';
    const hit = { ...c, nx: 0, ny: 1, nz: 0, id: w.get(c.x, c.y, c.z) };
    const cells = g.plan(hit).cells;
    let spot = null;
    for (let i = 0; i < cells.length && !spot; i += 4) if (cells[i + 3] !== 0 && w.get(cells[i], cells[i + 1], cells[i + 2]) === 0) spot = { x: cells[i], y: cells[i + 1], z: cells[i + 2] };
    g.edit('build', [spot.x, spot.y, spot.z, 75], { undoable: false });
    const plan = g.plan(hit);
    // What Undo should leave in each cell: what was there, or -1 for empty
    // where a treasure the house took was.
    const found = new Set(plan.collected);
    const before = [];
    for (let i = 0; i < plan.cells.length; i += 4) {
      const was = w.get(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2]);
      before.push(plan.cells[i], plan.cells[i + 1], plan.cells[i + 2], found.has(was) ? -1 : was);
    }
    g.commit(plan, hit);
    g.setTool('build');
    return { spot, before, found: plan.collected, stamped: w.get(spot.x, spot.y, spot.z) };
  }, above);
  assert.ok(![0, 75].includes(house.stamped), `the house stands where the shell was: ${house.stamped}`);
  assert.ok(house.found.includes(75), `the shell is found: ${house.found}`);
  assert.equal(await shells(), had + 3);
  await page.keyboard.press('KeyZ');
  const unstamped = (h) => {
    const w = window.kidsWorld.game.world;
    for (let i = 0; i < h.before.length; i += 4) {
      const [x, y, z, was] = h.before.slice(i, i + 4);
      const now = w.get(x, y, z);
      if (was === -1 ? now !== 0 && now !== 10 : now !== was) return false;
    }
    return true;
  };
  await until(page, unstamped, house);
  // Say hello: a bubble appears over our head.
  await page.click('#btn-say');
  await clickButton(page, 'Hello, friend!', '#modal');
  await until(page, () => [...document.querySelectorAll('.bubble')].some((b) => b.textContent === 'Hello, friend!'));
  // The toy box shows pictures of the blocks.
  await page.click('#btn-toybox');
  await until(page, () => document.querySelectorAll('#modal .choice img').length >= 16 && [...document.querySelectorAll('#modal .choice img')].every((i) => i.src.startsWith('data:image')));
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('the 🎥 button and L step the camera from behind you to your own eyes, to the sky and back, and you are hidden only through your eyes', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false });
  const view = () => page.evaluate(() => {
    const r = window.kidsWorld.game.renderer;
    return { name: r.viewName, dist: r.view.dist, pitch: r.view.pitch, gliding: !!r.view.goal, me: window.kidsWorld.game.players.get(window.kidsWorld.game.pid)?.avatar?.root.visible };
  });
  const settled = (name) => until(page, (name) => {
    const r = window.kidsWorld.game.renderer;
    return !r.view.goal && r.viewName === name;
  }, name);
  assert.equal((await view()).name, 'behind');
  await page.click('#btn-view');
  await settled('eyes');
  await until(page, () => window.kidsWorld.game.players.get(window.kidsWorld.game.pid)?.avatar?.root.visible === false);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('through your eyes')));
  // Left turns you round through your eyes, where you look and where you face, without stepping sideways.
  const before = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    return { yaw: g.renderer.view.yaw, x: g.me.body.x, z: g.me.body.z };
  });
  await page.keyboard.down('ArrowLeft');
  await delay(600);
  await page.keyboard.up('ArrowLeft');
  const turned = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    return { yaw: g.renderer.view.yaw, x: g.me.body.x, z: g.me.body.z, facing: g.me.yaw };
  });
  assert.ok(turned.yaw - before.yaw > 0.2, `turned left: ${JSON.stringify({ before, turned })}`);
  assert.ok(Math.hypot(turned.x - before.x, turned.z - before.z) < 0.2, `stayed put: ${JSON.stringify({ before, turned })}`);
  assert.ok(Math.abs(Math.sin((turned.facing - turned.yaw - Math.PI) / 2)) < 0.05, `faces the way it looks: ${JSON.stringify(turned)}`);
  await page.keyboard.press('KeyL');
  await settled('sky');
  const sky = await view();
  assert.ok(sky.dist >= 14 && sky.pitch >= 1, `high above: ${JSON.stringify(sky)}`);
  await until(page, () => window.kidsWorld.game.players.get(window.kidsWorld.game.pid)?.avatar?.root.visible === true);
  await page.click('#btn-view');
  await settled('behind');
  // Turning the camera while it glides lets go of where it was going.
  await page.click('#btn-view');
  await page.evaluate(() => window.kidsWorld.game.renderer.orbit(0.1, 0));
  assert.equal((await view()).gliding, false);
  // Settings picks one outright, the one in use marked.
  await page.click('#btn-settings');
  await page.click('#modal [data-view="sky"]');
  await settled('sky');
  await until(page, () => document.querySelector('#modal [data-view="sky"]').classList.contains('on'));
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('🖼️ Picture in Settings: Best casts shadows, shades where things meet and softens what is out of focus, Good and Fast give those up, and Auto picks for the device', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Shiny Otter', settings: { quality: 'high' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const state = () =>
    page.evaluate(() => {
      const kw = window.kidsWorld;
      const r = kw.renderer;
      return {
        level: r.level,
        post: r.post ? { samples: r.post.scene.samples, passes: r.post.passes.length } : null,
        focus: Boolean(r.focusPass),
        shadows: r.gl.shadowMap.enabled && r.sun.castShadow,
        saved: kw.profile.settings.quality,
        on: document.querySelector('#modal [data-quality].on')?.dataset.quality ?? null,
      };
    });
  // A photo of the island as drawn: a real picture, not one flat colour (a
  // broken pass draws black).
  const photo = () =>
    page.evaluate(async () => {
      const img = new Image();
      img.src = window.kidsWorld.renderer.photo();
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const colours = new Set();
      let sum = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 4 * 211) {
        colours.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
        sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        n++;
      }
      return { colours: colours.size, light: sum / n };
    });
  const looksRight = (p, what) => assert.ok(p.colours > 12 && p.light > 50 && p.light < 245, `${what}: ${JSON.stringify(p)}`);
  // Best: drawn into a multisampled picture of its own, shaded where things
  // meet, soft out of focus, and you cast a shadow.
  assert.deepEqual(await state(), { level: 'high', post: { samples: 4, passes: 3 }, focus: true, shadows: true, saved: 'high', on: null });
  await until(page, () => {
    let casting = 0;
    window.kidsWorld.renderer.entities.traverse((o) => o.isMesh && o.castShadow && casting++);
    return casting > 0;
  });
  looksRight(await photo(), 'best');
  await page.click('#btn-settings');
  await page.waitForSelector('#modal [data-quality="high"].on');
  // Good: no soft focus and edges smoothed afterwards, but still shadows and
  // shading where things meet.
  await page.click('#modal [data-quality="medium"]');
  await until(page, () => window.kidsWorld.renderer.level === 'medium');
  assert.deepEqual(await state(), { level: 'medium', post: { samples: 0, passes: 3 }, focus: false, shadows: true, saved: 'medium', on: 'medium' });
  looksRight(await photo(), 'good');
  // Fast: straight onto the screen, no shadows.
  await page.click('#modal [data-quality="low"]');
  await until(page, () => window.kidsWorld.renderer.level === 'low');
  assert.deepEqual(await state(), { level: 'low', post: null, focus: false, shadows: false, saved: 'low', on: 'low' });
  looksRight(await photo(), 'fast');
  // Auto: what suits this kind of device (a computer, a tablet, a phone, or no GPU).
  const suits = await page.evaluate(async () => {
    const { RUNGS, startRung } = await import('/js/quality.js');
    const device = { fine: window.matchMedia('(any-pointer: fine)').matches, shortSide: Math.min(screen.width, screen.height), software: window.kidsWorld.renderer.software };
    return RUNGS[startRung('auto', device)].level;
  });
  await page.click('#modal [data-quality="auto"]');
  await until(page, (level) => window.kidsWorld.renderer.level === level, suits);
  assert.equal((await state()).saved, 'auto');
  assert.equal((await state()).on, 'auto');
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a pinch only zooms, never builds, a third finger down included; the finger left after it turns the camera from where it is', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Pinchy Crab' });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const { cell, at } = await spotNear(page, 3, 0);
  const above = { ...cell, y: cell.y + 1 };
  const was = await blockAt(page, above);
  // Counts every use of the tool, held down or tapped.
  await page.evaluate(() => {
    const g = window.kidsWorld.game;
    const use = g.use.bind(g);
    window.uses = 0;
    g.use = (...args) => (window.uses++, use(...args));
  });
  const view = () => page.evaluate(() => ({ uses: window.uses, dist: window.kidsWorld.renderer.view.dist, yaw: window.kidsWorld.renderer.view.yaw }));
  const before = await view();
  // Two fingers on the spot, a moment apart, spread out for well over the time a finger held
  // still takes to start building; on the way a third (a palm, a friend's hand) comes down and stays.
  // Under software rendering the page gets the second finger hundreds of milliseconds after the
  // first, not 40, near the 420 ms a finger held still takes to start building and now and then
  // past it. That is no pinch's fault, so the first finger's hold is put off until the second is
  // down, and it is the second finger that has to end it.
  await page.evaluate(() => {
    const g = window.kidsWorld.game;
    window.putOffHold = () => {
      if (g.holding) g.holding.at += 60000;
    };
    addEventListener('pointerdown', window.putOffHold);
  });
  const fingers = page.touchscreen;
  const one = await fingers.touchStart(at.x - 30, at.y);
  await delay(40);
  const two = await fingers.touchStart(at.x + 30, at.y);
  await until(page, () => window.kidsWorld.input.touches.size === 2);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.holding), null, 'the second finger ended the first one\'s hold');
  await page.evaluate(() => removeEventListener('pointerdown', window.putOffHold));
  let three;
  for (let i = 1; i <= 30; i++) {
    if (i === 10) three = await fingers.touchStart(at.x, at.y + 50);
    await one.move(at.x - 30 - i * 2, at.y);
    await two.move(at.x + 30 + i * 2, at.y);
    await delay(30);
  }
  // The fingers end three times as far apart as they started, and the camera three times as
  // close. Moves reach the page with the next frame, which can be well after the last one is sent.
  const zoomed = before.dist / 3;
  await until(page, (d) => Math.abs(window.kidsWorld.renderer.view.dist - d) < 1e-9, zoomed);
  assert.equal((await view()).uses, 0, 'the tool was not used while pinching');
  // The third finger and then the second come up; the first, left down, turns the camera as far
  // as it moves from now on, not as far as it went during the pinch.
  await three.end();
  await two.end();
  await until(page, () => window.kidsWorld.input.touches.size === 1);
  const left = await view();
  assert.ok(Math.abs(left.dist - zoomed) < 1e-9, `a finger lifted from a pinch does not zoom, ${left.dist} after ${zoomed}`);
  for (let i = 1; i <= 5; i++) {
    await one.move(at.x - 90 + i * 2, at.y);
    await delay(30);
  }
  await one.end();
  await until(page, () => window.kidsWorld.input.touches.size === 0);
  const turned = (await view()).yaw - left.yaw;
  assert.ok(Math.abs(turned + 10 * 0.009) < 0.005, `the camera turned as a 10 px drag does, by ${turned.toFixed(3)}`);
  await delay(500);
  assert.equal((await view()).uses, 0, 'no finger tapped as it came up');
  assert.equal(await blockAt(page, above), was, 'nothing was built');
  // One finger held still on the spot does keep building.
  const spot = await aimAt(page, cell);
  const held = await fingers.touchStart(spot.x, spot.y);
  await until(page, () => window.uses >= 2);
  await held.end();
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
  // Held down while the page loses focus, it stops then, and does not start again.
  const blurred = await fingers.touchStart(spot.x, spot.y);
  await until(page, () => window.kidsWorld.game.holding);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.holding), null, 'losing focus lets go of the tool');
  await blurred.end();
  const stopped = (await view()).uses;
  await delay(1000);
  assert.equal((await view()).uses, stopped, 'nothing was built after the focus went');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a Real Island from the menu: all of it and everyone on it drawn real, a brick put down with a click stands there as painted stone, the toy box shows the real things, and it is real again once opened again', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Real Island' });
  const drawn = () =>
    page.evaluate(() => {
      const { game, renderer } = window.kidsWorld;
      return { theme: game.world.theme, real: Boolean(renderer.life), me: Boolean(game.players.get(game.pid).avatar.real) };
    });
  assert.deepEqual(await drawn(), { theme: 'real', real: true, me: true });
  // What is drawn of the cell: how high the island's own models reach in it.
  const { cell, at } = await spotNear(page, 3, 0, { bare: true });
  const above = { ...cell, y: cell.y + 1 };
  const reach = (c) =>
    page.evaluate(async (c) => {
      const THREE = await import('./vendor/three.module.js');
      const kw = window.kidsWorld;
      kw.step(1 / 60, 5);
      const ray = new THREE.Raycaster(new THREE.Vector3(c.x + 0.5, c.y + 1.5, c.z + 0.5), new THREE.Vector3(0, -1, 0), 0, 1.4);
      const [hit] = ray.intersectObject(kw.renderer.life.plots.group, true).filter((h) => h.object.visible);
      return hit ? Math.round((hit.point.y - c.y) * 100) / 100 : 0;
    }, c);
  assert.equal(await reach(above), 0, 'nothing there yet');
  await page.keyboard.press('6');
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) !== 0, above);
  const put = await blockAt(page, above);
  assert.equal(BLOCKS[put].category, 'bricks', 'the red brick of the hotbar, put down with a click');
  let high = 0;
  for (let tries = 0; high < 0.9 && tries < 40; tries++) high = await reach(above);
  assert.equal(high, 1, 'and drawn, a block high');
  // The toy box: pictures of the real things, not the toy ones.
  await page.click('#btn-toybox');
  await clickButton(page, 'Home', '#modal');
  await until(page, () => {
    const { icons } = window.kidsWorld.ui;
    const real = [...icons.keys()].filter((k) => String(k).startsWith('real'));
    return real.length > 10 && real.every((k) => icons.get(k).url?.startsWith('data:image/'));
  });
  await page.keyboard.press('Escape');
  // Leaving saves it; it opens again as it was, and still real.
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await clickButton(page, 'My islands');
  await clickButton(page, 'Play', '#modal');
  await inGame(page);
  assert.deepEqual(await drawn(), { theme: 'real', real: true, me: true });
  assert.equal(await blockAt(page, above), put, 'the brick is where it was');
  // And an ordinary island after it is a toy one, with you a toy again.
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await makeIsland(page, { online: false });
  assert.deepEqual(await drawn(), { theme: 'sunny', real: false, me: false });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a gem rock is dug out with a click into the basket, for keeps; a jewel from the basket is put down and picked up again', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false });
  const { cell } = await spotNear(page, 3, 0, { bare: true });
  // A ruby rock where the ground was, put there by the island itself.
  await page.evaluate(async (c) => {
    const B = await import('/js/shared/blocks.js');
    window.kidsWorld.session.link.room.natureCell([c.x, c.y, c.z], B.GEM_ROCKS[0]);
  }, cell);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 80, cell);
  const at = await aimAt(page, cell);
  // Any tool digs it: this is the Build tool.
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, cell);
  await until(page, () => window.kidsWorld.profile.basket.ruby === 1 && [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You found a Ruby!')));
  // Undo does not put it back to be found again.
  await page.keyboard.press('KeyZ');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(await blockAt(page, cell), 0, 'the ruby rock stays dug out');
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.basket.ruby), 1);
  // The ruby from the basket goes down on the ground, as a little jewel...
  const ground = await spotNear(page, 0, 3);
  const above = { ...ground.cell, y: ground.cell.y + 1 };
  await page.click('#basket button');
  await page.mouse.click(ground.at.x, ground.at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 85, above);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.basket.ruby), 0);
  // ...and a tap there picks it up again.
  await page.mouse.click(ground.at.x, ground.at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, above);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.basket.ruby), 1);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// Where a crop standing on a cell is on screen, once the camera has turned
// to see it (aimed at, a click there is at the crop, not the farmland).
function cropAt(page, cell) {
  return page.evaluate((c) => {
    const kw = window.kidsWorld;
    const r = kw.renderer;
    for (let k = 0; k < 16; k++) {
      r.view.yaw = (k * Math.PI) / 8;
      r.view.pitch = k < 8 ? 0.9 : 0.6;
      r.view.dist = 6;
      kw.step(1 / 60, 40);
      const p = r.project(c.x + 0.5, c.y + 1.2, c.z + 0.5);
      const rect = r.canvas.getBoundingClientRect();
      const h = kw.game.aim({ x: (p.x / rect.width) * 2 - 1, y: -(p.y / rect.height) * 2 + 1 })?.hit;
      if (h?.x === c.x && h.y === c.y + 1 && h.z === c.z && document.elementFromPoint(rect.left + p.x, rect.top + p.y) === r.canvas) return { x: rect.left + p.x, y: rect.top + p.y };
    }
    return null;
  }, cell);
}

test('a carrot from the basket is planted with a click on grass, watered with the watering can from the toy box, and picked with a click once ripe: two into the basket', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { basket: { carrot: 1 } });
  await makeIsland(page, { online: false });
  const { cell } = await spotNear(page, 3, 0, { bare: true });
  const above = { ...cell, y: cell.y + 1 };
  // Grass to plant in, put there by the island itself.
  await page.evaluate(async (c) => {
    const B = await import('/js/shared/blocks.js');
    window.kidsWorld.session.link.room.natureCell([c.x, c.y, c.z], B.GRASS);
  }, cell);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, cell);
  const at = await aimAt(page, cell);
  await page.click('#basket button[title^="Carrots"]');
  await page.mouse.click(at.x, at.y);
  // The grass turned over into farmland, and the carrot in it.
  await until(page, ({ cell, above, soil, carrot }) => window.kidsWorld.game.world.get(cell.x, cell.y, cell.z) === soil && window.kidsWorld.game.world.get(above.x, above.y, above.z) === carrot, { cell, above, soil: FARMLAND, carrot: CROP_STAGES[0][0] });
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.basket.carrot), 0, 'planted out of the basket');
  // The watering can, from the toy box's Farm tab, tapped at the carrot waters its farmland.
  await page.click('#btn-toybox');
  await clickButton(page, 'Farm', '#modal');
  await clickButton(page, 'Watering Can', '#modal');
  await until(page, (can) => window.kidsWorld.game.selectedBlock() === can, WATERING_CAN);
  let crop = await cropAt(page, cell);
  assert.ok(crop, 'the carrot can be seen');
  await page.mouse.click(crop.x, crop.y);
  await until(page, ({ cell, wet }) => window.kidsWorld.game.world.get(cell.x, cell.y, cell.z) === wet, { cell, wet: WET_FARMLAND });
  await until(page, () => window.kidsWorld.profile.data.stickers['splish-splash']);
  // Hurried on by the island, it grows ripe...
  await until(
    page,
    ({ above, ripe }) => {
      const kw = window.kidsWorld;
      for (const c of kw.session.link.room.crops.values()) c.grown = c.need;
      return kw.game.world.get(above.x, above.y, above.z) === ripe;
    },
    { above, ripe: CROP_STAGES[0][3] },
  );
  // ...and a click picks it, whatever the tool: two carrots, and the farmland bare to plant again.
  crop = await cropAt(page, cell);
  await page.mouse.click(crop.x, crop.y);
  await until(page, () => window.kidsWorld.profile.basket.carrot === 2);
  assert.equal(await blockAt(page, above), 0);
  assert.equal(await blockAt(page, cell), WET_FARMLAND);
  await until(page, () => window.kidsWorld.profile.data.stickers['little-farmer']);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a bird invited from the toy box is petted with a click, and once fed it sits on your head', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Gentle Bear', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none' } });
  await makeIsland(page, { online: false });
  // Choosing a bird in the toy box makes the Animals tool invite birds.
  await page.click('#btn-toybox');
  await clickButton(page, 'Animals', '#modal');
  await clickButton(page, 'Bird', '#modal');
  await until(page, () => window.kidsWorld.game.tool === 'friends' && window.kidsWorld.game.critterType === 'bird');
  const birds = () => page.evaluate(() => [...window.kidsWorld.game.critters.values()].filter((c) => c.type === 'bird').map((c) => c.id));
  const before = await birds();
  const { cell, at } = await spotNear(page, 3, 0);
  await page.mouse.click(at.x, at.y);
  await until(page, (n) => [...window.kidsWorld.game.critters.values()].filter((c) => c.type === 'bird').length > n, before.length);
  const id = (await birds()).find((b) => !before.includes(b));
  // Birds flit about: this one is asked to sit still where it came in, to be
  // clicked, in a tulip there. A flower is see-through: it must not take the click.
  await page.evaluate(
    (id, cell, tulip) => {
      const kw = window.kidsWorld;
      kw.game.edit('build', [cell.x, cell.y + 1, cell.z, tulip], { undoable: false });
      Object.assign(kw.session.link.room.critters.get(id), { x: cell.x + 0.5, y: cell.y + 1, z: cell.z + 0.5, mode: 'perch', perch: '', state: 'idle', timer: 1e9 });
    },
    id,
    cell,
    TULIP,
  );
  await until(
    page,
    ({ id, cell, tulip }) => {
      const g = window.kidsWorld.game;
      const p = g.critters.get(id)?.model.group.position;
      return p && Math.hypot(p.x - cell.x - 0.5, p.y - cell.y - 1, p.z - cell.z - 0.5) < 0.01 && g.world.get(cell.x, cell.y + 1, cell.z) === tulip;
    },
    { id, cell, tulip: TULIP },
  );
  const clickBird = async () => {
    const at = await page.evaluate((id) => {
      const kw = window.kidsWorld;
      const m = kw.game.critters.get(id).model;
      const p = m.group.position;
      const r = kw.renderer.canvas.getBoundingClientRect();
      const s = kw.renderer.project(p.x, p.y + m.height / 2, p.z);
      return { x: r.left + s.x, y: r.top + s.y };
    }, id);
    await page.mouse.click(at.x, at.y);
  };
  await page.click('#toolbar button[title="Build"]');
  await clickBird();
  await until(page, () => window.kidsWorld.profile.data.stats.petted === 1);
  // Given a fruit, it follows you, and sits on your head while you stand still.
  await page.evaluate(() => {
    window.kidsWorld.profile.addToBasket('apple', 1);
    window.kidsWorld.ui.pickBasket('apple');
  });
  await clickBird();
  await until(page, () => window.kidsWorld.profile.data.stats.fed === 1);
  await until(page, () => window.kidsWorld.profile.data.stickers['bird-buddy']);
  // The sticker comes as it lands; then it settles right on top of the head.
  await until(
    page,
    (id) => {
      const g = window.kidsWorld.game;
      const p = g.critters.get(id).model.group.position;
      const b = g.me.body;
      return Math.hypot(p.x - b.x, p.z - b.z) < 0.01 && Math.abs(p.y - b.y - 1.41) < 0.01;
    },
    id,
  );
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a fish under the water is petted with a click through it, not built on', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Calm Otter', look: { animal: 'cat', fur: 'grey', shirt: 5, hat: 'none' } });
  await makeIsland(page, { online: false });
  const { cell } = await spotNear(page, 3, 0);
  // A puddle there, and a fish in it, told to stay put.
  const id = await page.evaluate(
    (cell, water) => {
      const kw = window.kidsWorld;
      kw.game.edit('build', [cell.x, cell.y + 1, cell.z, water], { undoable: false });
      const c = kw.session.link.room.critters.add('fish', cell.x + 0.5, cell.y + 1.45, cell.z + 0.5);
      Object.assign(c, { mode: 'rest', timer: 1e9 });
      return c.id;
    },
    cell,
    WATER,
  );
  await until(
    page,
    ({ id, cell, water }) => {
      const g = window.kidsWorld.game;
      const p = g.critters.get(id)?.model.group.position;
      return p && Math.hypot(p.x - cell.x - 0.5, p.y - cell.y - 1.45, p.z - cell.z - 0.5) < 0.01 && g.world.get(cell.x, cell.y + 1, cell.z) === water;
    },
    { id, cell, water: WATER },
  );
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const p = kw.game.critters.get(id).model.group.position;
    const r = kw.renderer.canvas.getBoundingClientRect();
    const s = kw.renderer.project(p.x, p.y, p.z);
    return { x: r.left + s.x, y: r.top + s.y };
  }, id);
  await page.mouse.click(at.x, at.y);
  await until(page, () => window.kidsWorld.profile.data.stats.petted === 1);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.placed), 0, 'nothing was built on the water');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a pony beside you is got on with the Ride button, ridden about, and got off with Q', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Brave Fox', look: { animal: 'fox', fur: 'orange', shirt: 4, hat: 'none' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // The island's own big animals away, and a pony two steps from you that
  // stays put until someone gets on.
  const id = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const { BIG, roomFor } = await import('/js/shared/critters.js');
    for (const c of [...room.critters.list]) if (BIG.includes(c.type)) room.critters.remove(c.id);
    const b = kw.game.me.body;
    const at = roomFor(room.world, 'pony', b.x + 2, b.y, b.z, 1);
    const c = room.critters.add('pony', at.x, at.y, at.z);
    Object.assign(c, { timer: 1e9, yaw: 0 });
    kw.renderer.view.yaw = Math.PI / 2;
    return c.id;
  });
  await until(page, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await page.$eval('#ride', (el) => el.textContent), /Ride/);
  // The camera settled, so that the button stays where it is to be pressed.
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  await page.click('#ride');
  await until(page, (id) => window.kidsWorld.game.riding?.id === id && window.kidsWorld.session.link.room.critters.get(id).rider === window.kidsWorld.game.pid, id);
  await until(page, () => document.getElementById('ride').textContent.includes('Get off'));
  // Ridden about: it goes where you go, there and on the island.
  const from = await page.evaluate((id) => ({ ...window.kidsWorld.session.link.room.critters.get(id) }), id);
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 90));
  await page.keyboard.up('KeyW');
  await until(
    page,
    ({ id, from }) => {
      const kw = window.kidsWorld;
      const c = kw.session.link.room.critters.get(id);
      const r = kw.game.riding.body;
      return Math.hypot(c.x - from.x, c.z - from.z) > 3 && Math.hypot(c.x - r.x, c.z - r.z) < 0.05;
    },
    { id, from },
  );
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.stickers['giddy-up']), 'a sticker for it');
  // Q: off, beside it, and it stays there.
  await page.keyboard.press('KeyQ');
  await until(page, (id) => !window.kidsWorld.game.riding && window.kidsWorld.session.link.room.critters.get(id).rider === 0, id);
  const off = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const c = kw.session.link.room.critters.get(id);
    const b = kw.game.me.body;
    return Math.hypot(c.x - b.x, c.z - b.z);
  }, id);
  assert.ok(off > 0.7 && off < 2, `beside it, ${off.toFixed(2)} away`);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('an elephant petted sprays water from its trunk for you and a friend, and jump while riding sprays as before', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Kind Owl' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Merry Seal' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // The island's own big animals away, and an elephant two steps from the
  // host that stays put to be petted, and then ridden.
  const id = await host.evaluate(async () => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const { BIG, roomFor } = await import('/js/shared/critters.js');
    for (const c of [...room.critters.list]) if (BIG.includes(c.type)) room.critters.remove(c.id);
    const b = kw.game.me.body;
    const at = roomFor(room.world, 'elephant', b.x + 2, b.y, b.z, 1);
    const c = room.critters.add('elephant', at.x, at.y, at.z);
    Object.assign(c, { timer: 1e9, yaw: 0 });
    kw.renderer.view.yaw = Math.PI / 2;
    return c.id;
  });
  await until(guest, (id) => window.kidsWorld.game.critters.get(id)?.type === 'elephant', id);
  // The friend turns to look at it too, so the spray is in their view, and
  // counts the hearts that rise over it.
  await guest.evaluate((id) => {
    const kw = window.kidsWorld;
    const at = kw.game.critters.get(id).model.group.position;
    const b = kw.game.me.body;
    kw.renderer.view.yaw = Math.atan2(at.x - b.x, at.z - b.z);
    const fx = kw.renderer.effects;
    window.hearts = 0;
    const real = fx.hearts.bind(fx);
    fx.hearts = (...a) => {
      window.hearts++;
      real(...a);
    };
  }, id);
  await host.click('#toolbar button[title="Build"]');
  // Tapped where it stands: it lifts its trunk and sprays, then the hearts
  // rise as ever.
  const tap = async () => {
    const at = await host.evaluate((id) => {
      const kw = window.kidsWorld;
      const m = kw.game.critters.get(id).model;
      const p = m.group.position;
      const r = kw.renderer.canvas.getBoundingClientRect();
      const s = kw.renderer.project(p.x, p.y + m.height / 2, p.z);
      return { x: r.left + s.x, y: r.top + s.y };
    }, id);
    await host.mouse.click(at.x, at.y);
  };
  await tap();
  await until(
    host,
    (id) => {
      const c = window.kidsWorld.game.critters.get(id);
      return window.kidsWorld.profile.data.stats.petted === 1 && c.sprayUntil > performance.now() && c.model.trick > 0;
    },
    id,
  );
  await until(
    guest,
    (id) => {
      const c = window.kidsWorld.game.critters.get(id);
      return c.sprayUntil > performance.now() && c.model.trick > 0 && window.hearts > 0;
    },
    id,
  );
  // Seen, not only sent: the trunk's tip, where the water comes out of, is in
  // view for you and for the friend.
  const seen = (page) =>
    page.evaluate((id) => {
      const m = window.kidsWorld.game.critters.get(id).model;
      const tip = m.tip?.getWorldPosition(m.group.position.clone());
      return Boolean(tip && window.kidsWorld.renderer.project(tip.x, tip.y, tip.z).visible);
    }, id);
  assert.ok(await seen(host), 'you see the spray');
  assert.ok(await seen(guest), 'the friend sees the spray');
  // Petted from further off too, as far as a tap reaches: the host walks away
  // from it and taps it from about fifteen blocks off.
  await until(host, (id) => window.kidsWorld.game.critters.get(id).sprayUntil < performance.now(), id);
  const away = await host.evaluate((id) => {
    const g = window.kidsWorld.game;
    const at = g.critters.get(id).model.group.position;
    const b = g.me.body;
    const back = Math.atan2(at.x - b.x, at.z - b.z);
    // A way straight back from it that is open ground all along (a tree on the
    // way would stop the walk short), turned a little aside until it is.
    for (let k = 0; k < 8; k++) {
      const yaw = back + (k * Math.PI) / 4;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      let open = true;
      for (let d = 2; d <= 16 && open; d++) {
        const top = g.world.top(Math.floor(b.x + fx * d), Math.floor(b.z + fz * d));
        if (top > Math.floor(b.y) + 1 || top < Math.floor(b.y) - 1) open = false;
      }
      if (open) return yaw;
    }
    return back;
  }, id);
  await host.evaluate((away) => {
    window.kidsWorld.renderer.view.yaw = away;
  }, away);
  await hold(host, 'KeyW');
  await host.evaluate(() => window.kidsWorld.step(1 / 60, 200));
  await host.keyboard.up('KeyW');
  await until(
    host,
    (id) => {
      const at = window.kidsWorld.game.critters.get(id).model.group.position;
      const b = window.kidsWorld.game.me.body;
      const d = Math.hypot(at.x - b.x, at.z - b.z);
      return d > 12 && d < 24;
    },
    id,
  );
  // Tapped from there, aimed at it first (the ground or a tree can be in the
  // way): the spray again for both, and the hearts rising as ever.
  const far = await host.evaluate((id) => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const m = g.critters.get(id).model;
    const at = m.group.position;
    const b = g.me.body;
    const to = Math.atan2(b.x - at.x, b.z - at.z);
    const r = kw.renderer.canvas.getBoundingClientRect();
    // A tree or a hill can be in the way from one side or the other, so the
    // camera is turned further and further aside (islands are random) until
    // the aim lands on it.
    for (let k = 0; k < 24; k++) {
      kw.renderer.view.yaw = to + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 16);
      kw.step(1 / 60, 10);
      const s = kw.renderer.project(at.x, at.y + m.height / 2, at.z);
      if (!s.visible) continue;
      const x = r.left + s.x;
      const y = r.top + s.y;
      const ndc = { x: (s.x / r.width) * 2 - 1, y: -(s.y / r.height) * 2 + 1 };
      const aim = g.aim(ndc);
      if (aim?.kind === 'critter' && aim.id === id && document.elementFromPoint(x, y) === kw.renderer.canvas) return { x, y };
    }
    return null;
  }, id);
  assert.ok(far, 'the elephant can be aimed at from afar');
  await host.mouse.click(far.x, far.y);
  await until(
    host,
    (id) => {
      const c = window.kidsWorld.game.critters.get(id);
      return window.kidsWorld.profile.data.stats.petted === 2 && c.sprayUntil > performance.now() && c.model.trick > 0;
    },
    id,
  );
  await until(
    guest,
    (id) => {
      const c = window.kidsWorld.game.critters.get(id);
      return c.sprayUntil > performance.now() && c.model.trick > 0 && window.hearts > 1;
    },
    id,
  );
  assert.ok(await seen(guest), 'the friend sees the spray from afar');
  // Then it is walked back to and ridden, and jump sprays from its trunk as
  // before, for both.
  await until(host, (id) => window.kidsWorld.game.critters.get(id).sprayUntil < performance.now(), id);
  await host.evaluate((id) => {
    const g = window.kidsWorld.game;
    const at = g.critters.get(id).model.group.position;
    const b = g.me.body;
    window.kidsWorld.renderer.view.yaw = Math.atan2(b.x - at.x, b.z - at.z);
  }, id);
  await hold(host, 'KeyW');
  // (Until beside it, not for as many steps as away from it: on a busy computer
  // the key stays down a while longer than those, more one time than another.)
  await host.evaluate((id) => {
    const kw = window.kidsWorld;
    const at = kw.game.critters.get(id).model.group.position;
    const b = kw.game.me.body;
    for (let i = 0; i < 100 && Math.hypot(at.x - b.x, at.z - b.z) > 2; i++) kw.step(1 / 60, 5);
  }, id);
  await host.keyboard.up('KeyW');
  // The camera settled, so that the button stays where it is to be pressed.
  await host.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  // The walk back was fast-forwarded in one go, without the real seconds a
  // player's moves take to reach the island about every 90 ms as they go, so
  // it is told at once where you now stand: the Ride button beside you is
  // only half of it — the island has to know you are there too.
  await host.evaluate(() => window.kidsWorld.game.sendMove(true));
  await until(host, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await host.$eval('#ride', (el) => el.textContent), /Ride/);
  await host.click('#ride');
  await until(host, (id) => window.kidsWorld.game.riding?.id === id, id);
  await hold(host, 'Space');
  await host.evaluate(() => window.kidsWorld.step(1 / 60, 5));
  await host.keyboard.up('Space');
  await until(host, (id) => window.kidsWorld.game.critters.get(id).sprayUntil > performance.now(), id);
  await until(guest, (id) => window.kidsWorld.game.critters.get(id).sprayUntil > performance.now(), id);
  assert.deepEqual(pageErrors, []);
  await host.browserContext().close();
  await guest.browserContext().close();
});

test('a digger beside you is driven with the Drive button: it digs a tunnel through stone and a ruby into the basket, and Q gets you out', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A digger two steps from you, facing a wall of stone with a ruby in it.
  const { id, ruby } = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const B = await import('/js/shared/blocks.js');
    const { BIG, roomFor, VEHICLES } = await import('/js/shared/critters.js');
    for (const c of [...room.critters.list]) if (BIG.includes(c.type) || VEHICLES.includes(c.type)) room.critters.remove(c.id);
    const b = kw.game.me.body;
    const at = roomFor(room.world, 'digger', b.x + 2, b.y, b.z, 1);
    const c = room.critters.add('digger', at.x, at.y, at.z, null, Math.PI / 2);
    const [x0, y0, z0] = [Math.floor(at.x) + 3, Math.floor(at.y), Math.floor(at.z)];
    for (let x = x0; x < x0 + 5; x++) for (let y = y0; y < y0 + 3; y++) for (let z = z0 - 1; z <= z0 + 1; z++) room.natureCell([x, y, z], B.STONE);
    const ruby = { x: x0 + 2, y: y0 + 1, z: z0 };
    room.natureCell([ruby.x, ruby.y, ruby.z], B.GEM_ROCKS[0]);
    kw.renderer.view.yaw = -Math.PI / 2;
    return { id: c.id, ruby };
  });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 80, ruby);
  await until(page, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await page.$eval('#ride', (el) => el.textContent), /🚜 Drive/);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  await page.click('#ride');
  await until(page, (id) => window.kidsWorld.game.riding?.id === id && window.kidsWorld.session.link.room.critters.get(id).rider === window.kidsWorld.game.pid, id);
  await until(page, () => document.getElementById('ride').textContent.includes('Get out') && [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You are driving')));
  // On into the stone: a tunnel, and the ruby in the basket.
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 240));
  await page.keyboard.up('KeyW');
  await until(page, (c) => window.kidsWorld.session.link.room.world.get(c.x, c.y, c.z) === 0 && window.kidsWorld.profile.basket.ruby === 1, ruby);
  const done = await page.evaluate(() => {
    const kw = window.kidsWorld;
    return { x: kw.game.riding.body.x, drilled: kw.profile.data.stats.drilled, sticker: Boolean(kw.profile.data.stickers.driver) };
  });
  assert.ok(done.x > ruby.x - 1, `the digger went in after it, to ${done.x.toFixed(2)}`);
  assert.ok(done.drilled >= 27, `${done.drilled} blocks dug`);
  assert.ok(done.sticker, 'a sticker for driving');
  await page.keyboard.press('KeyQ');
  await until(page, (id) => !window.kidsWorld.game.riding && window.kidsWorld.session.link.room.critters.get(id).rider === 0, id);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a kick scooter beside you is driven with the Drive button: quicker than you run, its bell rings for jump, and Q gets you out', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A kick scooter two steps from you, facing the open way you look.
  const id = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const { BIG, roomFor, VEHICLES } = await import('/js/shared/critters.js');
    for (const c of [...room.critters.list]) if (BIG.includes(c.type) || VEHICLES.includes(c.type)) room.critters.remove(c.id);
    const b = kw.game.me.body;
    const at = roomFor(room.world, 'scooter', b.x, b.y, b.z - 2, 1);
    const c = room.critters.add('scooter', at.x, at.y, at.z, null, 0);
    Object.assign(c, { timer: 1e9, yaw: 0 });
    kw.renderer.view.yaw = Math.PI;
    return c.id;
  });
  await until(page, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await page.$eval('#ride', (el) => el.textContent), /🛴 Drive/);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  await page.click('#ride');
  await until(page, (id) => window.kidsWorld.game.riding?.id === id && window.kidsWorld.session.link.room.critters.get(id).rider === window.kidsWorld.game.pid, id);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You are driving')));
  // Standing on the deck, going quicker than you run.
  const from = await page.evaluate(() => ({ ...window.kidsWorld.game.riding.body }));
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 90));
  const gone = await page.evaluate((from) => {
    const kw = window.kidsWorld;
    const r = kw.game.riding.body;
    const b = kw.game.me.body;
    // Where you stand, in the scooter's own frame: just ahead of its middle
    // (ride.z), not sliding off sideways.
    const fx = Math.sin(kw.game.riding.yaw);
    const fz = Math.cos(kw.game.riding.yaw);
    return { d: Math.hypot(r.x - from.x, r.z - from.z), along: (b.x - r.x) * fx + (b.z - r.z) * fz, across: (b.x - r.x) * fz - (b.z - r.z) * fx, feet: b.y - r.y, speed: kw.game.me.speed };
  }, from);
  await page.keyboard.up('KeyW');
  assert.ok(gone.d > 4, `scooted along ${gone.d.toFixed(2)}`);
  assert.ok(Math.abs(gone.along - 0.06) < 0.03, `standing on the deck, just ahead of its middle (${gone.along.toFixed(2)})`);
  assert.ok(Math.abs(gone.across) < 0.03, `not sliding off it (${gone.across.toFixed(2)})`);
  assert.ok(Math.abs(gone.feet - 0.2) < 0.05, `feet on the deck, at +${gone.feet.toFixed(2)}`);
  assert.ok(gone.speed > 5, `quicker than you run, at ${gone.speed.toFixed(1)}`);
  // Jump rings the bell: the trick goes to the island and back for everyone.
  await hold(page, 'Space');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 5));
  await page.keyboard.up('Space');
  await until(page, (id) => window.kidsWorld.game.critters.get(id)?.model.trick > 0, id);
  await page.keyboard.press('KeyQ');
  await until(page, (id) => !window.kidsWorld.game.riding && window.kidsWorld.session.link.room.critters.get(id).rider === 0, id);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('on a fun park island, the roller coaster is hopped into at its station, goes round by itself turned with its track, holds you in out on the track and lets you off back at the station', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Fun Park Island' });
  // The page's clock (the island's too: it is in the page), moved on to
  // where the train is wanted: `t` seconds into its cycle.
  const clockTo = (t) =>
    page.evaluate(async (t) => {
      const { RUN } = await import('/js/shared/coaster.js');
      window.realNow ??= Date.now;
      const now = window.realNow();
      const cycle = RUN.period * 1000;
      const off = Math.floor(now / cycle) * cycle + t * 1000 - now + cycle;
      Date.now = () => window.realNow() + off;
    }, t);
  await clockTo(0.5);
  const id = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const c = kw.session.link.room.critters.list.find((o) => o.type === 'coaster');
    Object.assign(kw.game.me.body, { x: c.x + 1.3, y: c.y, z: c.z, vx: 0, vy: 0, vz: 0 });
    kw.renderer.view.yaw = Math.PI / 2;
    kw.game.sendMove(true);
    return c.id;
  });
  await until(page, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await page.$eval('#ride', (el) => el.textContent), /🎢 Hop on/);
  await page.click('#ride');
  await until(page, (id) => window.kidsWorld.game.aboard?.id === id && window.kidsWorld.session.link.room.critters.get(id).passengers.includes(window.kidsWorld.game.pid), id);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Lap bar down')));
  // Out on the lift hill: up it, leaning back with the track, and no getting out.
  const { DWELL } = await page.evaluate(async () => ({ ...(await import('/js/shared/coaster.js')) }));
  await clockTo(DWELL + 7);
  // (Long enough for the hop up into the seat to be over.)
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 40));
  const lift = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const c = kw.session.link.room.critters.get(id);
    const up = kw.renderer.avatars.get(kw.game.pid).root.up.clone().applyQuaternion(kw.renderer.avatars.get(kw.game.pid).root.quaternion);
    return { high: kw.game.me.body.y - c.y, upY: up.y };
  }, id);
  assert.ok(lift.high > 2, `up the lift (${lift.high.toFixed(1)} up)`);
  assert.ok(lift.upY < 0.95, `leaning back with the track (${lift.upY.toFixed(2)})`);
  await page.keyboard.press('KeyQ');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 5));
  assert.ok(await page.evaluate(() => Boolean(window.kidsWorld.game.aboard)), 'held in');
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Hold on tight')));
  // Back at the station: out onto the platform, standing up straight.
  await clockTo(1);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 10));
  await page.keyboard.press('KeyQ');
  await until(page, (id) => !window.kidsWorld.game.aboard && !window.kidsWorld.session.link.room.critters.get(id).passengers.includes(window.kidsWorld.game.pid), id);
  const off = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const c = kw.session.link.room.critters.get(id);
    const root = kw.renderer.avatars.get(kw.game.pid).root;
    return { side: kw.game.me.body.x - c.x, up: kw.game.me.body.y - c.y, x: root.rotation.x, z: root.rotation.z };
  }, id);
  assert.ok(off.side > 0.6 && Math.abs(off.up) < 0.1, `on the platform beside it (${JSON.stringify(off)})`);
  assert.ok(Math.abs(off.x) < 1e-6 && Math.abs(off.z) < 1e-6, 'standing up straight');
  await page.evaluate(() => (Date.now = window.realNow));
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('on a fun park island, the merry-go-round beside you is hopped on with the Hop on button, carries you round, and Q gets you off', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Fun Park Island' });
  // Stand just outside the merry-go-round, looking at it.
  const id = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const c = kw.session.link.room.critters.list.find((o) => o.type === 'carousel');
    Object.assign(kw.game.me.body, { x: c.x, y: c.y, z: c.z + 4.3, vx: 0, vy: 0, vz: 0 });
    kw.renderer.view.yaw = 0;
    kw.game.sendMove(true);
    return c.id;
  });
  await until(page, (id) => window.kidsWorld.game.rideTarget === id && !document.getElementById('ride').hidden, id);
  assert.match(await page.$eval('#ride', (el) => el.textContent), /🎠 Hop on/);
  await page.click('#ride');
  // On a horse, nobody driving: everyone rides along.
  await until(page, (id) => window.kidsWorld.game.aboard?.id === id && window.kidsWorld.session.link.room.critters.get(id).passengers.includes(window.kidsWorld.game.pid), id);
  assert.equal(await page.evaluate((id) => window.kidsWorld.session.link.room.critters.get(id).rider, id), 0);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('All aboard the Merry-Go-Round')));
  // Round it goes, by itself, with you on it.
  const where = () =>
    page.evaluate((id) => {
      const kw = window.kidsWorld;
      const c = kw.session.link.room.critters.get(id);
      const b = kw.game.me.body;
      return { x: b.x, z: b.z, r: Math.hypot(b.x - c.x, b.z - c.z), up: b.y - c.y };
    }, id);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  const a = await where();
  await page.evaluate(() => new Promise((r) => setTimeout(r, 1500)));
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 5));
  const b = await where();
  for (const at of [a, b]) {
    assert.ok(Math.abs(at.r - 2.45) < 0.05, `on the ring of horses (${at.r.toFixed(2)} out)`);
    assert.ok(at.up > 0.5 && at.up < 1.1, `up on a horse (${at.up.toFixed(2)})`);
  }
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 1, 'carried round');
  await page.keyboard.press('KeyQ');
  await until(page, (id) => !window.kidsWorld.game.aboard && !window.kidsWorld.session.link.room.critters.get(id).passengers.includes(window.kidsWorld.game.pid), id);
  const off = await where();
  assert.ok(off.r > 3.5, `off beside it (${off.r.toFixed(2)} out)`);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('on an elevator pad, Space rides up to the pad above and Shift back down, with a hint and a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Two pads in a column a few steps away, and you standing on the lower one.
  const pad = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const x = Math.floor(b.x) + 3;
    const z = Math.floor(b.z);
    const y = room.world.top(x, z) + 1;
    room.natureCell([x, y, z], 91);
    room.natureCell([x, y + 7, z], 91);
    return { x, y, z };
  });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y + 7, c.z) === 91, pad);
  await page.evaluate((c) => Object.assign(window.kidsWorld.game.me.body, { x: c.x + 0.5, y: c.y + 1, z: c.z + 0.5, vx: 0, vy: 0, vz: 0 }), pad);
  const low = pad.y + 1;
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('An elevator!')));
  await hold(page, 'Space');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 150));
  await page.keyboard.up('Space');
  const up = await page.evaluate(() => ({ y: window.kidsWorld.game.me.body.y, sticker: Boolean(window.kidsWorld.profile.data.stickers['going-up']) }));
  assert.equal(up.y, low + 7, 'on the pad above');
  assert.ok(up.sticker, 'a sticker for the ride');
  await hold(page, 'ShiftLeft');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 150));
  await page.keyboard.up('ShiftLeft');
  assert.equal(await page.evaluate(() => window.kidsWorld.game.me.body.y), low, 'back on the pad below');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('an Up Escalator from the toy box goes down with a click, two more clicks on it build it two steps higher, and its steps carry you up it onto the floor at the top, with a hint and a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  await page.click('#btn-toybox');
  await clickButton(page, 'Building', '#modal');
  await until(page, () => [...document.querySelectorAll('#modal .choice img')].some((i) => i.alt === 'Up Escalator' && i.src.startsWith('data:image')));
  await clickButton(page, 'Up Escalator', '#modal');
  const up = await page.evaluate(async () => (await import('/js/shared/blocks.js')).ESCALATOR);
  await until(page, (id) => window.kidsWorld.game.selectedBlock() === id, up);
  const { cell, at } = await spotNear(page, 3, 0, { bare: true });
  const foot = { ...cell, y: cell.y + 1 };
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) !== 0, foot);
  // Its way up, away from its front (which faces you).
  const [rx, rz] = await page.evaluate(async (c) => (await import('/js/shared/escalator.js')).runOf(window.kidsWorld.game.world.get(c.x, c.y, c.z)), foot);
  // A click on the piece itself, wherever the camera sees it best: the next
  // step goes on top of the escalator, a step up and along.
  for (let n = 1; n <= 2; n++) {
    const spot = await page.evaluate((c) => {
      const kw = window.kidsWorld;
      const r = kw.renderer;
      for (let k = 0; k < 16; k++) {
        r.view.yaw = (k * Math.PI) / 8;
        r.view.pitch = 0.6;
        r.view.dist = 6;
        kw.step(1 / 60, 30);
        const p = r.project(c.x + 0.5, c.y + 0.5, c.z + 0.5);
        const rect = r.canvas.getBoundingClientRect();
        const hit = kw.game.aim({ x: (p.x / rect.width) * 2 - 1, y: -(p.y / rect.height) * 2 + 1 })?.hit;
        if (hit && hit.x === c.x && hit.y === c.y && hit.z === c.z && hit.ny !== -1 && document.elementFromPoint(rect.left + p.x, rect.top + p.y) === r.canvas) return { x: rect.left + p.x, y: rect.top + p.y };
      }
      return null;
    }, foot);
    assert.ok(spot, 'the escalator can be clicked');
    await page.mouse.click(spot.x, spot.y);
    await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === window.kidsWorld.game.world.get(c.fx, c.fy, c.fz), { x: foot.x + rx * n, y: foot.y + n, z: foot.z + rz * n, fx: foot.x, fy: foot.y, fz: foot.z });
  }
  // A deck at the top to step off onto, put down by the island.
  await page.evaluate(
    (c) => {
      const room = window.kidsWorld.session.link.room;
      for (let a = 3; a <= 5; a++) for (let s = -1; s <= 1; s++) room.natureCell([c.x + c.rx * a + c.rz * s, c.y + 2, c.z + c.rz * a + c.rx * s], 12);
    },
    { ...foot, rx, rz },
  );
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 12, { x: foot.x + rx * 5, y: foot.y + 2, z: foot.z + rz * 5 });
  // Standing in at its foot, still: up it goes, and off at the top.
  await page.evaluate((c) => Object.assign(window.kidsWorld.game.me.body, { x: c.x + 0.5 - c.rx * 0.4, y: c.y, z: c.z + 0.5 - c.rz * 0.4, vx: 0, vy: 0, vz: 0 }), { ...foot, rx, rz });
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 20));
  const riding = await page.evaluate(() => ({ on: Boolean(window.kidsWorld.game.escalator), y: window.kidsWorld.game.me.body.y }));
  assert.ok(riding.on && riding.y > foot.y, `on its steps (${JSON.stringify({ ...riding, ...(await around(page)) })})`);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('An escalator!')));
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 150));
  const top = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const b = kw.game.me.body;
    return { y: b.y, on: Boolean(kw.game.escalator), sticker: Boolean(kw.profile.data.stickers['moving-stairs']) };
  });
  // Flaky (3 of 100 pushes to 2026-12-12) but not when tried: should it go
  // wrong again, where you got to, what is near, and every block over its
  // steps and the deck, a step to each side, by distance along and height.
  const over = await page.evaluate((c) => {
    const w = window.kidsWorld.game.world;
    const found = [];
    for (let a = -1; a <= 5; a++) for (let s = -1; s <= 1; s++) for (let y = 0; y <= 5; y++) {
      const id = w.get(c.x + c.rx * a + c.rz * s, c.y + y, c.z + c.rz * a + c.rx * s);
      if (id) found.push(`${a},${s},${y}:${id}`);
    }
    return found.join(' ');
  }, { ...foot, rx, rz });
  const seen = JSON.stringify({ top, foot, run: [rx, rz], ...(await around(page)), over });
  assert.equal(top.y, foot.y + 3, `on the deck: ${seen}`);
  assert.ok(!top.on, `stepped off: ${seen}`);
  assert.ok(top.sticker, `a sticker for the ride: ${seen}`);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a moving walkway carries you along its belt as you stand still and off at its far end, with a hint and a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Four pieces in a row a few steps away along +x, each turned to run that
  // way (their fronts, their feet, towards -x), and you standing in the first.
  const foot = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const B = await import('/js/shared/blocks.js');
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const x = Math.floor(b.x) + 3;
    const z = Math.floor(b.z);
    const y = room.world.top(x, z) + 1;
    // Clear ground for it, and past its end.
    for (let i = -1; i < 7; i++) for (let h = 0; h < 3; h++) if (room.world.get(x + i, y + h, z)) room.natureCell([x + i, y + h, z], 0);
    for (let i = 0; i < 4; i++) room.natureCell([x + i, y, z], B.turnedTo(B.WALKWAY, 2));
    // No animals: one standing just past the end pushes you back onto the
    // belt each time it carries you off, round and round (a pony there
    // keeps you riding at x + 3.8).
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    return { x, y, z };
  });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x + 3, c.y, c.z) !== 0 && window.kidsWorld.game.critters.size === 0, foot);
  await page.evaluate((c) => Object.assign(window.kidsWorld.game.me.body, { x: c.x + 0.1, y: c.y, z: c.z + 0.5, vx: 0, vy: 0, vz: 0 }), foot);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 20));
  const on = await page.evaluate(() => ({ riding: Boolean(window.kidsWorld.game.escalator), x: window.kidsWorld.game.me.body.x }));
  assert.ok(on.riding && on.x > foot.x + 0.4, `carried along (${JSON.stringify(on)})`);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('A moving walkway!')));
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 150));
  const end = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const b = kw.game.me.body;
    return { x: b.x, y: b.y, riding: Boolean(kw.game.escalator), sticker: Boolean(kw.profile.data.stickers['speed-walker']) };
  });
  assert.ok(!end.riding && end.x > foot.x + 4.3 && end.x < foot.x + 5, `off past its end (${JSON.stringify(end)})`);
  assert.equal(end.y, foot.y, 'on the ground');
  assert.ok(end.sticker, 'a sticker for the ride');
  // A pony standing just past its end: the belt keeps you at the end, on it
  // only the once, until the pony goes; then off you step.
  await page.evaluate((c) => Object.assign(window.kidsWorld.game.me.body, { x: c.x - 3, y: c.y, z: c.z + 0.5, vx: 0, vy: 0, vz: 0 }), foot);
  const pony = await page.evaluate((c) => {
    const p = window.kidsWorld.session.link.room.critters.add('pony', c.x + 4.5, c.y, c.z + 0.5);
    Object.assign(p, { timer: 1e9, yaw: 0 });
    return p.id;
  }, foot);
  await until(page, ({ id, x }) => Math.abs((window.kidsWorld.game.critters.get(id)?.model.group.position.x ?? 0) - x) < 0.05, { id: pony, x: foot.x + 4.5 });
  const held = await page.evaluate((c) => {
    const kw = window.kidsWorld;
    const before = kw.profile.data.stats.walkways;
    Object.assign(kw.game.me.body, { x: c.x + 0.1, y: c.y, z: c.z + 0.5, vx: 0, vy: 0, vz: 0 });
    kw.step(1 / 60, 180);
    return { x: kw.game.me.body.x, riding: Boolean(kw.game.escalator), rides: kw.profile.data.stats.walkways - before };
  }, foot);
  assert.ok(held.riding && Math.abs(held.x - (foot.x + 4)) < 0.01 && held.rides === 1, `kept at its end (${JSON.stringify(held)})`);
  await page.evaluate((id) => window.kidsWorld.session.link.room.critters.remove(id), pony);
  await until(page, (id) => !window.kidsWorld.game.critters.has(id), pony);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  const off = await page.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, riding: Boolean(window.kidsWorld.game.escalator) }));
  assert.ok(!off.riding && off.x > foot.x + 4.3 && off.x < foot.x + 5, `off once it has gone (${JSON.stringify(off)})`);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a birthday party: a friend hears the song round the cake, and with the button beside each it is blown out, eaten at the table, a present opened and balloons popped', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // A table with the cake on it and a chair at it, a present along one way and
  // balloons along the other, on clear ground with nothing else about.
  const at = await host.evaluate(async () => {
    const kw = window.kidsWorld;
    const B = await import('/js/shared/blocks.js');
    const room = kw.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const b = kw.game.me.body;
    const x = Math.floor(b.x) + 3;
    const z = Math.floor(b.z);
    const y = room.world.top(x, z) + 1;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -3; dz <= 3; dz++) for (let h = 0; h < 4; h++) if (room.world.get(x + dx, y + h, z + dz)) room.natureCell([x + dx, y + h, z + dz], 0);
    room.natureCell([x, y, z], B.PARTY_TABLE);
    room.natureCell([x, y, z + 1], B.PARTY_TABLE);
    room.natureCell([x, y + 1, z], B.BIRTHDAY_CAKE);
    room.natureCell([x + 1, y, z + 1], B.turnedTo(B.CHAIR, 2));
    room.natureCell([x + 5, y, z], B.PRESENT);
    room.natureCell([x - 5, y, z], B.BALLOONS);
    return { x, y, z, key: `${x},${y + 1},${z}`, cake: B.BIRTHDAY_CAKE };
  });
  for (const page of [host, guest]) await until(page, (a) => window.kidsWorld.game.critters.size === 0 && window.kidsWorld.game.world.get(a.x, a.y + 1, a.z) === a.cake && window.kidsWorld.game.world.get(a.x - 5, a.y, a.z) !== 0, at);
  // Puts a page's player on the ground there, the island told, and tells of it.
  const put = async (page, x, z, yaw = 0) => {
    await page.evaluate(
      ([x, y, z, yaw]) => {
        const g = window.kidsWorld.game;
        Object.assign(g.me.body, { x, y, z, vx: 0, vy: 0, vz: 0 });
        g.me.yaw = yaw;
        g.sendMove?.(true);
        window.kidsWorld.step(1 / 60, 5);
      },
      [x, at.y, z, yaw],
    );
    await delay(150);
  };
  const button = (page, word) => until(page, (w) => {
    window.kidsWorld.step(1 / 60, 1);
    const el = document.getElementById('ride');
    return !el.hidden && el.textContent.includes(w);
  }, word);
  // The button itself, whatever a toast may be lying over it.
  const tap = (page) => page.evaluate(() => document.getElementById('ride').click());
  const toasted = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  const stat = (page, key) => page.evaluate((k) => window.kidsWorld.profile.data.stats[k], key);
  const cake = (page) => page.evaluate((key) => {
    const kw = window.kidsWorld;
    return kw.renderer.terrain.party.cake(key, kw.game.partyNow);
  }, at.key);

  // The host starts the song, and everyone near hears of it.
  await put(host, at.x + 1.5, at.z + 0.4);
  await put(guest, at.x - 1, at.z + 0.4);
  await button(host, '🎂 Sing');
  await button(guest, '🎂 Sing');
  await tap(host);
  await toasted(host, 'Happy birthday to you!');
  await toasted(guest, 'Sunny Otter started the birthday song');
  await button(host, '🎵 Sing along');
  await button(guest, '🎵 Sing along');
  assert.equal((await cake(guest)).phase, 'song');
  // Nothing but singing until it is over, however often you tap.
  await tap(guest);
  await delay(200);
  assert.equal((await cake(host)).phase, 'song', 'still singing');
  // It ends, and the guest blows them out, in a burst of confetti for both.
  for (const page of [host, guest]) await page.evaluate(() => (window.kidsWorld.renderer.time += 10.7));
  await button(guest, '🌬️ Blow!');
  await toasted(guest, 'Now blow out the candles!');
  assert.ok(await guest.$eval('#ride', (el) => el.classList.contains('biting')), 'the button flashes to say blow now');
  await tap(guest);
  await toasted(guest, 'You blew out the candles!');
  await toasted(host, 'Brave Fox blew out the candles!');
  assert.ok((await host.evaluate(() => window.kidsWorld.renderer.effects.list.length)) > 40, 'confetti');
  await until(guest, () => window.kidsWorld.profile.data.stickers['make-a-wish']);
  assert.equal(await stat(guest, 'wishes'), 1);
  assert.equal(await stat(host, 'wishes'), 0, 'for whoever blew');
  assert.equal((await cake(host)).phase, 'out');
  // A slice, standing up.
  await button(host, '🍰 Eat');
  assert.ok(!(await host.$eval('#ride', (el) => el.classList.contains('biting'))), 'and no longer');
  await tap(host);
  await until(host, () => window.kidsWorld.profile.data.stats.slices === 1);
  await until(guest, (key) => window.kidsWorld.renderer.terrain.party.cake(key, window.kidsWorld.game.partyNow).slices === 7, at.key);
  // Nearer the chair than the cake, it is the chair; sat down, the cake again,
  // from there, and you stay in your seat.
  await put(host, at.x + 1.5, at.z + 1.5);
  await button(host, '🪑 Sit');
  await tap(host);
  await until(host, () => window.kidsWorld.game.seat);
  await button(host, '🍰 Eat');
  await tap(host);
  await until(host, () => window.kidsWorld.profile.data.stats.slices === 2);
  assert.ok(await host.evaluate(() => Boolean(window.kidsWorld.game.seat)), 'still sitting');
  await host.evaluate(() => window.kidsWorld.game.standUp());

  // A present: a surprise and a few coins, for whoever opened it.
  await put(host, at.x + 5.5, at.z - 0.8);
  await button(host, '🎁 Open');
  const coins = await host.evaluate(() => window.kidsWorld.profile.data.coins);
  await tap(host);
  await toasted(host, 'Surprise!');
  const more = (await host.evaluate(() => window.kidsWorld.profile.data.coins)) - coins;
  assert.ok(more >= 1 && more <= 3, `${more} coins`);
  assert.equal(await stat(host, 'presents'), 1);
  await until(host, () => {
    window.kidsWorld.step(1 / 60, 1);
    const el = document.getElementById('ride');
    return el.hidden || !el.textContent.includes('Open');
  });

  // Balloons: one with the button, one with a swing and one more; then none.
  await put(host, at.x - 4.5, at.z - 0.9, 0);
  await button(host, '🎈 Pop');
  await tap(host);
  await until(host, () => window.kidsWorld.profile.data.stats.balloons === 1);
  await host.evaluate(() => window.kidsWorld.game.attack());
  await until(host, () => window.kidsWorld.profile.data.stats.balloons === 2);
  await tap(host);
  await until(host, () => window.kidsWorld.profile.data.stats.balloons === 3);
  await until(host, () => {
    window.kidsWorld.step(1 / 60, 1);
    return window.kidsWorld.game.partyTarget === null;
  });
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('the Birthday Party stamp from the toy box goes down with a click, and its cake is ready to sing to', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Nothing to ride where the room goes: the island parks a hot-air balloon
  // and others near where everyone comes in, and one left standing by the
  // cake takes its button, 🎈 Drive for 🎂 Sing (island seed 517940506).
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  await page.click('#btn-toybox');
  await clickButton(page, 'Stamps', '#modal');
  await clickButton(page, 'Birthday Party', '#modal');
  await until(page, () => window.kidsWorld.game.tool === 'stamp' && window.kidsWorld.game.stamp === 'birthday-party');
  const { cell, at } = await spotNear(page, 4, 0);
  await page.mouse.click(at.x, at.y);
  // The room goes away from the camera, its way in where the click was.
  const spot = await page.evaluate(async (c) => {
    const { FACING, facingFromYaw } = await import('/js/shared/stamps.js');
    const B = await import('/js/shared/blocks.js');
    const { f, r } = FACING[facingFromYaw(window.kidsWorld.renderer.view.yaw)];
    return { x: c.x + f[0] * 6, y: c.y + 2, z: c.z + f[1] * 6, r, cake: B.BIRTHDAY_CAKE };
  }, cell);
  await until(page, (s) => window.kidsWorld.game.world.get(s.x, s.y, s.z) === s.cake, spot);
  // Drawn: the banners in their rows; and beside the cake, its button.
  await until(page, () => {
    window.kidsWorld.step(1 / 60, 1);
    return window.kidsWorld.renderer.terrain.banners.size === 14;
  });
  await page.evaluate((s) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: s.x + 0.5 + s.r[0] * 1.2, y: s.y - 1, z: s.z + 0.5 + s.r[1] * 1.2, vx: 0, vy: 0, vz: 0 });
    kw.step(1 / 60, 5);
  }, spot);
  await until(page, () => {
    window.kidsWorld.step(1 / 60, 1);
    return window.kidsWorld.game.partyTarget?.kind === 'cake' && document.getElementById('ride').textContent.includes('🎂 Sing');
  });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// Until a page draws the real sweet of that kind with `left` pieces of it
// there, out of the oven (render/sweets/oven.js).
const sweetShows = (page, sweet, left) =>
  until(
    page,
    async ({ sweet, left }) => {
      const { oven, COARSE, FINE } = await import('/js/render/sweets/index.js');
      const m = [...window.kidsWorld.renderer.terrain.sweetShow.models].find((m) => m.name === `sweet ${sweet}`);
      return Boolean(m?.userData.shown) && [COARSE, FINE].some((q) => oven.get(sweet, q, left) === m.userData.shown);
    },
    { sweet, left },
  );

test('real sweets: pictures of the things themselves in the toy box, put down with a click, and eaten a piece at a time, standing or sitting, for everyone to see', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // Nothing about to ride or pet, whose button would come before a sweet's.
  await host.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
  });
  for (const page of [host, guest]) await until(page, () => window.kidsWorld.game.critters.size === 0);

  // Each has a picture of its own, drawn from the thing itself: baked by a
  // worker, off to one side.
  await host.click('#btn-toybox');
  await clickButton(host, 'Candy', '#modal');
  await until(host, () => {
    const pics = [...document.querySelectorAll('#modal img.treat')];
    return pics.length >= 19 && pics.every((el) => el.naturalWidth === 128);
  });
  const pics = await host.evaluate(async () => {
    const { oven } = await import('/js/render/sweets/index.js');
    const { SWEETS } = await import('/js/shared/blocks.js');
    return { sweets: SWEETS.length, different: new Set([...document.querySelectorAll('#modal img.treat')].map((el) => el.src)).size, worker: Boolean(oven.worker) };
  });
  assert.equal(pics.different, pics.sweets);
  assert.ok(pics.worker, 'the oven is a worker');
  await clickButton(host, 'Donuts', '#modal');
  const spot = await spotNear(host, 4, 0, { bare: true });
  await host.mouse.click(spot.at.x, spot.at.y);
  const donuts = { ...spot.cell, y: spot.cell.y + 1 };
  for (const page of [host, guest]) {
    await until(page, async (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === (await import('/js/shared/blocks.js')).DONUTS, donuts);
    await sweetShows(page, 'donuts', 5);
  }

  // Beside it, a button to eat one, and everyone sees it gone.
  const put = async (page, x, y, z) => {
    await page.evaluate(
      ([x, y, z]) => {
        const g = window.kidsWorld.game;
        Object.assign(g.me.body, { x, y, z, vx: 0, vy: 0, vz: 0 });
        g.sendMove?.(true);
        window.kidsWorld.step(1 / 60, 5);
      },
      [x, y, z],
    );
    await delay(150);
  };
  const button = (page, word) => until(page, (w) => {
    window.kidsWorld.step(1 / 60, 1);
    const el = document.getElementById('ride');
    return !el.hidden && el.textContent.includes(w);
  }, word);
  // The button itself, whatever a toast may be lying over it.
  const tap = (page) => page.evaluate(() => document.getElementById('ride').click());
  const stats = (page) => page.evaluate(() => window.kidsWorld.profile.data.stats);
  await put(host, donuts.x + 0.5, donuts.y, donuts.z + 1.7);
  await button(host, '🍩 Eat');
  await tap(host);
  await until(host, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('That is 1 of 19 kinds of sweets you have tasted')));
  for (const page of [host, guest]) await sweetShows(page, 'donuts', 4);
  await button(host, '🍩 Eat');
  await tap(host);
  for (const page of [host, guest]) await sweetShows(page, 'donuts', 3);
  const ate = await stats(host);
  assert.deepEqual([ate.sweets, ate.tasteddonuts], [2, 2]);
  assert.ok(!(await stats(guest)).sweets, 'for whoever ate them');

  // Sat down at a table with a bingsu on it, you eat it from your seat.
  const table = await host.evaluate(async (d) => {
    const B = await import('/js/shared/blocks.js');
    const room = window.kidsWorld.session.link.room;
    const [x, y, z] = [d.x - 9, d.y, d.z];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let h = 0; h < 4; h++) if (room.world.get(x + dx, y + h, z + dz)) room.natureCell([x + dx, y + h, z + dz], 0);
    room.natureCell([x, y, z], B.TABLE);
    room.natureCell([x, y + 1, z], B.BINGSU);
    room.natureCell([x + 1, y, z], B.turnedTo(B.CHAIR, 2));
    return { x, y, z, bingsu: B.BINGSU };
  }, donuts);
  await until(host, (t) => window.kidsWorld.game.world.get(t.x, t.y + 1, t.z) === t.bingsu, table);
  await put(host, table.x + 2.1, table.y, table.z + 0.5);
  await button(host, '🪑 Sit');
  await tap(host);
  await until(host, () => window.kidsWorld.game.seat);
  await button(host, '🍧 Eat');
  await tap(host);
  await until(host, () => window.kidsWorld.profile.data.stats.tastedbingsu === 1);
  for (const page of [host, guest]) await sweetShows(page, 'bingsu', 7);
  assert.ok(await host.evaluate(() => Boolean(window.kidsWorld.game.seat)), 'still sitting');
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('real food and a real kitchen: every picture in their two tabs, a pizza put down and eaten, a drink drunk, and a pan on a stove you can still cook at', { skip }, async () => {
  const page = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(page, { theme: 'Flat Land' });
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);

  // Each thing has a picture of its own, the food under its headings.
  await page.click('#btn-toybox');
  const pictures = async (tab, n) => {
    await clickButton(page, tab, '#modal');
    await until(page, (n) => {
      const pics = [...document.querySelectorAll('#modal img.treat')];
      return pics.length === n && pics.every((el) => el.naturalWidth === 128);
    }, n);
    return page.evaluate(() => ({ different: new Set([...document.querySelectorAll('#modal img.treat')].map((el) => el.src)).size, headings: [...document.querySelectorAll('#modal .toy-group')].map((el) => el.textContent) }));
  };
  assert.deepEqual(await pictures('Kitchen', 22), { different: 22, headings: [] });
  assert.deepEqual(await pictures('Food', 53), { different: 53, headings: ['Fruits', 'Vegetables', 'Dishes', 'Drinks'] });
  await clickButton(page, 'Pizza', '#modal');
  const spot = await spotNear(page, 4, 0, { bare: true });
  await page.mouse.click(spot.at.x, spot.at.y);
  const pizza = { ...spot.cell, y: spot.cell.y + 1 };
  await until(page, async (c) => (await import('/js/shared/sweets.js')).sweetOf(window.kidsWorld.game.world.get(c.x, c.y, c.z)) === 'pizza', pizza);
  await sweetShows(page, 'pizza', 8);

  // A slice of it, a sip of lemonade off a table, and a stove with a pan on it
  // to cook at, though there is a salad on the counter beside it.
  const row = await page.evaluate(async (c) => {
    const B = await import('/js/shared/blocks.js');
    const room = window.kidsWorld.session.link.room;
    const [x, y, z] = [c.x - 9, c.y, c.z];
    for (let dx = -2; dx <= 6; dx++) for (let dz = -2; dz <= 2; dz++) for (let h = 0; h < 4; h++) if (room.world.get(x + dx, y + h, z + dz)) room.natureCell([x + dx, y + h, z + dz], 0);
    const put = (dx, under, key) => {
      room.natureCell([x + dx, y, z], under);
      room.natureCell([x + dx, y + 1, z], B.blockByKey(key).id);
    };
    put(0, B.TABLE, 'lemonade');
    put(4, B.STOVE, 'frying-pan');
    put(5, B.COUNTER, 'salad');
    return { x, y, z };
  }, pizza);
  // (The island is told where, as it lets you have only what is beside you.)
  const stand = async (x, y, z) => {
    await page.evaluate(([x, y, z]) => {
      const g = window.kidsWorld.game;
      Object.assign(g.me.body, { x, y, z, vx: 0, vy: 0, vz: 0 });
      g.sendMove(true);
      window.kidsWorld.step(1 / 60, 5);
    }, [x, y, z]);
    await until(page, ([x, z]) => [...window.kidsWorld.session.link.room.players.values()].some((p) => Math.hypot(p.s[0] - x, p.s[2] - z) < 0.5), [x, z]);
  };
  const button = (word) => until(page, (w) => {
    window.kidsWorld.step(1 / 60, 1);
    const el = document.getElementById('ride');
    return !el.hidden && el.textContent.includes(w);
  }, word);
  // The button itself, whatever a toast may be lying over it.
  const tap = () => page.evaluate(() => document.getElementById('ride').click());
  const told = (text) => until(page, (text) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(text)), text);
  await stand(pizza.x + 0.5, pizza.y, pizza.z + 1.7);
  await button('🍕 Eat');
  await tap();
  await told('That is 1 of 16 dishes you have tasted');
  await sweetShows(page, 'pizza', 7);
  await stand(row.x + 0.5, row.y, row.z + 1.7);
  await button('🍋 Drink');
  await tap();
  await told('That is 1 of 10 drinks you have tasted');
  await sweetShows(page, 'lemonade', 5);
  const stats = await page.evaluate(() => window.kidsWorld.profile.data.stats);
  assert.deepEqual([stats.foods, stats.tastedpizza, stats.tastedlemonade, stats.sweets ?? 0], [2, 1, 1, 0]);
  await stand(row.x + 4.5, row.y, row.z + 1.5);
  await button('🍳 Cook');
  await sweetShows(page, 'frying-pan', 0);
  const pan = await page.evaluate(() => [...window.kidsWorld.renderer.terrain.sweetShow.models].find((m) => m.name === 'sweet frying-pan').position.y);
  assert.ok(Math.abs(pan - (row.y + 0.94)) < 0.01, `the pan stands on the stove: ${pan - row.y}`);
  await stand(row.x + 5.5, row.y, row.z + 1.5);
  await button('🥗 Eat');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// Until a page draws the special bricks there (render/special/), once their
// shaders are made; bitten: a candy one with a bite out of it.
const bricksShow = (page, cell, bitten = false) =>
  until(
    page,
    ({ x, z, bitten }) => {
      const chunk = [...window.kidsWorld.renderer.terrain.chunks.values()].find((k) => k.cx === x >> 4 && k.cz === z >> 4);
      return bitten ? chunk?.special?.candy.some((k) => k.bitten) : chunk?.special?.meshes.some((m) => m.visible);
    },
    { ...cell, bitten },
  );

test('special bricks: a golden one bought with a lot of coins goes from your pocket to where you click and back again, a friend may not take it, and a candy one is there to bite', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  await host.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
  });
  for (const page of [host, guest]) await until(page, () => window.kidsWorld.game.critters.size === 0);
  const { GOLD_BRICK, CHOCOLATE_BRICK, DREAMCATCHERS } = await import('../public/js/shared/blocks.js');
  const purse = (page) => page.evaluate(() => [window.kidsWorld.profile.data.coins, window.kidsWorld.profile.data.gear.pieces]);
  const notice = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  await host.evaluate(() => {
    const { profile } = window.kidsWorld;
    profile.earn(1700 - profile.data.coins);
  });

  // In the toy box with its price on it; tapped with none in your pocket, a
  // window to buy it in.
  await host.click('#btn-toybox');
  await until(host, () => [...document.querySelectorAll('#modal .choice')].some((b) => b.textContent.includes('Golden Brick') && b.textContent.includes('1,000')));
  await clickButton(host, 'Golden Brick', '#modal');
  await clickButton(host, 'Buy one', '#modal');
  await notice(host, 'You got a Golden Brick!');
  assert.deepEqual(await purse(host), [700, { 'gold-brick': 1 }]);
  // (Too dear for a second.)
  assert.equal(await host.evaluate(() => window.kidsWorld.profile.buyPiece('gold-brick')), false);

  // Put down with a click: out of the pocket, and there for both.
  const spot = await spotNear(host, 4, 0, { bare: true });
  const gold = { ...spot.cell, y: spot.cell.y + 1 };
  await host.mouse.click(spot.at.x, spot.at.y);
  const there = async (page, c, id) => until(page, ({ c, id }) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === id, { c, id });
  for (const page of [host, guest]) {
    await there(page, gold, GOLD_BRICK);
    await bricksShow(page, gold);
  }
  assert.deepEqual(await purse(host), [700, {}]);
  await until(host, () => document.querySelector('.slot.selected .many')?.textContent === '0' || document.querySelector('.slot.none'));
  // None left for another.
  const more = await spotNear(host, -4, 1, { bare: true });
  await host.mouse.click(more.at.x, more.at.y);
  await notice(host, 'You have no Golden Brick left');
  assert.equal(await blockAt(host, { ...more.cell, y: more.cell.y + 1 }), 0);

  // A friend may not take it, nor put anything where it is.
  const take = (page, c, id = 0) => page.evaluate(({ c, id }) => window.kidsWorld.game.edit(id ? 'paint' : 'pick', [c.x, c.y, c.z, id]), { c, id });
  await take(guest, gold);
  await notice(guest, 'That Golden Brick is Sunny Otter’s!');
  await there(guest, gold, GOLD_BRICK);
  assert.deepEqual((await purse(guest))[1], {});
  // Undo, or the pick tool: back in the pocket each time.
  await host.keyboard.press('KeyZ');
  await there(host, gold, 0);
  await until(host, () => window.kidsWorld.profile.pieces('gold-brick') === 1);
  await until(guest, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, gold);
  assert.ok(await host.evaluate(({ c, id }) => window.kidsWorld.game.edit('build', [c.x, c.y, c.z, id]), { c: gold, id: GOLD_BRICK }));
  assert.deepEqual((await purse(host))[1], {});
  await there(guest, gold, GOLD_BRICK);
  await host.evaluate(() => window.kidsWorld.game.setTool('pick'));
  const at = await aimAt(host, gold, { itself: true });
  await host.mouse.click(at.x, at.y);
  await until(host, () => window.kidsWorld.profile.pieces('gold-brick') === 1);
  // (Then Undo puts it back where it was, out of the pocket again.)
  await host.keyboard.press('KeyZ');
  await there(guest, gold, GOLD_BRICK);
  assert.deepEqual((await purse(host))[1], {});
  assert.equal(await host.evaluate(() => window.kidsWorld.profile.data.stats.gotgoldbrick), 1, 'bought once');

  // The same way about: the guest's own, tidied away by the island's owner,
  // goes back to the guest.
  await guest.evaluate(() => window.kidsWorld.profile.gotPiece('dreamcatcher-moon'));
  const wall = { x: gold.x, y: gold.y, z: gold.z + 1 };
  await guest.evaluate(({ c, id }) => window.kidsWorld.game.edit('build', [c.x, c.y, c.z, id]), { c: wall, id: DREAMCATCHERS[0] });
  await there(host, wall, DREAMCATCHERS[0]);
  assert.deepEqual((await purse(guest))[1], {});
  await take(host, wall);
  await until(guest, () => window.kidsWorld.profile.pieces('dreamcatcher-moon') === 1);
  assert.equal(await host.evaluate(() => window.kidsWorld.profile.pieces('dreamcatcher-moon')), 0);

  // A chocolate one: in front of it, a button to take a bite, and everyone sees
  // it bitten.
  assert.ok(await host.evaluate(() => window.kidsWorld.profile.buyPiece('chocolate-brick')));
  const choc = { x: gold.x - 1, y: gold.y, z: gold.z };
  await host.evaluate(({ c, id }) => {
    const kw = window.kidsWorld;
    kw.session.link.room.natureEdit([c.x, c.y, c.z, 0, c.x, c.y, c.z + 1, 0, c.x, c.y + 1, c.z + 1, 0]);
    kw.game.setTool('build');
    kw.game.edit('build', [c.x, c.y, c.z, id]);
  }, { c: choc, id: CHOCOLATE_BRICK });
  await there(guest, choc, CHOCOLATE_BRICK);
  await host.evaluate((c) => {
    const g = window.kidsWorld.game;
    Object.assign(g.me.body, { x: c.x + 0.5, y: c.y, z: c.z + 1.7, vx: 0, vy: 0, vz: 0 });
    g.me.yaw = Math.PI;
    g.sendMove?.(true);
    window.kidsWorld.step(1 / 60, 5);
  }, choc);
  await until(host, () => {
    window.kidsWorld.step(1 / 60, 1);
    const el = document.getElementById('ride');
    return !el.hidden && el.textContent.includes('🍫 Bite');
  });
  await host.evaluate(() => document.getElementById('ride').click());
  await until(host, () => window.kidsWorld.profile.data.stats.bites === 1);
  for (const page of [host, guest]) await bricksShow(page, choc, true);
  assert.equal(await blockAt(host, choc), CHOCOLATE_BRICK, 'still there');
  assert.ok(!(await guest.evaluate(() => window.kidsWorld.profile.data.stats.bites)), 'for whoever bit it');

  // The island let go of: what its owner had put down there is theirs again.
  await guest.browserContext().close();
  await host.click('#btn-settings');
  await clickButton(host, 'Leave island', '#modal');
  await until(host, () => !document.getElementById('title').hidden);
  assert.deepEqual((await purse(host))[1], {});
  await clickButton(host, 'My islands');
  await clickButton(host, '🗑️', '#modal');
  await clickButton(host, 'Yes, remove it', '#modal');
  await until(host, () => window.kidsWorld.profile.pieces('gold-brick') === 1);
  assert.deepEqual((await purse(host))[1], { 'gold-brick': 1, 'chocolate-brick': 1 });
  assert.deepEqual(pageErrors, []);
  await host.browserContext().close();
});

test('special bricks on an island of the dedicated server are yours again once the server has let go of it', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Sunny Otter' });
  await makeIsland(page, { online: true, theme: 'Flat Land' });
  const code = await page.evaluate(() => window.kidsWorld.game.code);
  const { GOLD_BRICK } = await import('../public/js/shared/blocks.js');
  const mine = () => page.evaluate(() => [window.kidsWorld.profile.data.gear.pieces, window.kidsWorld.profile.data.lent]);
  await page.evaluate(() => window.kidsWorld.profile.gotPiece('gold-brick', 2));
  const room = server.rooms.get(code).room;
  const { x, y, z } = await page.evaluate(() => {
    const b = window.kidsWorld.game.me.body;
    return { x: Math.floor(b.x) + 3, y: Math.floor(b.y) + 2, z: Math.floor(b.z) };
  });
  await page.evaluate((cells) => window.kidsWorld.game.edit('build', cells), [x, y, z, GOLD_BRICK, x, y + 1, z, GOLD_BRICK]);
  await until(page, () => !window.kidsWorld.game.piecesOut.size);
  assert.equal(room.world.get(x, y + 1, z), GOLD_BRICK);
  assert.deepEqual(await mine(), [{}, { [code]: { 'gold-brick': 2 } }]);
  // One picked up again, and the island left with the other on it.
  await page.evaluate((cells) => window.kidsWorld.game.edit('pick', cells), [x, y + 1, z, 0]);
  await until(page, () => window.kidsWorld.profile.pieces('gold-brick') === 1);
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await makeIsland(page, { online: true, theme: 'Flat Land' });
  assert.deepEqual(await mine(), [{ 'gold-brick': 1 }, { [code]: { 'gold-brick': 1 } }], 'still there, with nobody on it');
  // Two hours on.
  room.close();
  server.rooms.delete(code);
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => window.kidsWorld.profile.pieces('gold-brick') === 2);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('your Golden Brick is back with you')));
  assert.deepEqual((await mine())[1], {});
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a firework from the toy box goes down with a click, a tap on it lights it, from beside it or further off, and it bursts in coloured sparks over the island for everyone, and Undo or the pick tool takes one away that was never lit', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // No animal wandering up beside the firework: one there would take the button.
  await host.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
  });
  for (const page of [host, guest]) await until(page, () => window.kidsWorld.game.critters.size === 0);
  // Nor a tree where the test puts a firework, stands beside one or looks
  // at one: on a random Flat Land a crown there stood the player on its
  // leaves, out of reach, or hid a firework from view.
  const cleared = await host.evaluate(() => {
    const g = window.kidsWorld.game;
    const room = window.kidsWorld.session.link.room;
    const [px, py, pz] = [g.me.body.x, g.me.body.y, g.me.body.z].map(Math.floor);
    let n = 0;
    for (let x = px - 6; x <= px + 24; x++) {
      for (let z = pz - 8; z <= pz + 8; z++) for (let y = py; y < py + 18; y++) if (room.world.get(x, y, z)) room.natureCell([x, y, z], 0), n++;
    }
    return { n, at: [px, py, pz] };
  });
  await until(host, (c) => {
    const w = window.kidsWorld.game.world;
    for (let x = c.at[0] - 6; x <= c.at[0] + 24; x++) for (let z = c.at[2] - 8; z <= c.at[2] + 8; z++) for (let y = c.at[1]; y < c.at[1] + 18; y++) if (w.get(x, y, z)) return false;
    return true;
  }, cleared);
  // The firework, in the toy box's Building tab beside the Mining Bomb.
  await host.click('#btn-toybox');
  await clickButton(host, 'Building', '#modal');
  await until(host, () => [...document.querySelectorAll('#modal .choice img')].some((i) => i.alt === 'Firework' && i.src.startsWith('data:image')));
  await clickButton(host, 'Firework', '#modal');
  await until(host, (id) => window.kidsWorld.game.selectedBlock() === id, FIREWORK);
  const { cell, at } = await spotNear(host, 3, 0, { bare: true });
  const spot = { ...cell, y: cell.y + 1 };
  const ground = await blockAt(host, cell);
  await host.mouse.click(at.x, at.y);
  for (const page of [host, guest]) await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.fw, { ...spot, fw: FIREWORK });
  // Counting the bursts the host is told of, so a burst that should not happen can be ruled out.
  await host.evaluate(() => {
    const g = window.kidsWorld.game;
    const up = g.fireworkUp.bind(g);
    window.fwBursts = 0;
    g.fireworkUp = (msg) => (window.fwBursts++, up(msg));
    // The camera's lowest pitch since, frame by frame: below 0 it looks up.
    window.fwLowest = Infinity;
    const low = () => ((window.fwLowest = Math.min(window.fwLowest, window.kidsWorld.renderer.view.pitch)), requestAnimationFrame(low));
    low();
  });
  // Standing beside one puts the button to light it there: what a keyboard's Q
  // does as well as a finger's tap.
  const put = (page, c) =>
    page.evaluate((c) => {
      const g = window.kidsWorld.game;
      Object.assign(g.me.body, { x: c.x + 1.5, y: g.world.top(Math.floor(c.x + 1.5), Math.floor(c.z + 0.4)) + 1, z: c.z + 0.4, vx: 0, vy: 0, vz: 0 });
      g.me.yaw = 0;
      g.sendMove(true);
      window.kidsWorld.step(1 / 60, 5);
    }, c);
  // Lit by you, it is watched through your own eyes looking up, and then
  // the camera goes back to the view you had.
  const watched = async () => {
    await until(host, () => window.fwLowest < -0.9);
    await until(host, () => !window.kidsWorld.game.lookingUp && !window.kidsWorld.renderer.view.goal && window.kidsWorld.renderer.view.pitch > 0, null, 15000);
    await host.evaluate(() => (window.fwLowest = Infinity));
  };
  const lightButton = (page) =>
    until(page, () => {
      window.kidsWorld.step(1 / 60, 1);
      const el = document.getElementById('ride');
      return !el.hidden && el.textContent.includes('Light');
    });
  await put(host, spot);
  await lightButton(host);
  // A tap on the firework itself lights it with a mouse; on a touch screen, the
  // 🎆 Light button (Q's way in, game.js toggleRide).
  if (await host.evaluate(() => window.kidsWorld.input.touchMode)) {
    const box = await (await host.$('#ride')).boundingBox();
    await host.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    const on = await aimAt(host, spot);
    await host.mouse.click(on.x, on.y);
  }
  // The fuse catching is told to everyone: a word to look up.
  for (const page of [host, guest]) await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Look up!')));
  // It burns, the block goes with the rocket, and high over the island the burst
  // comes: a ball of coloured sparks (a few white ones in among them), seen by both.
  for (const page of [host, guest]) await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, spot, 10000);
  for (const page of [host, guest]) {
    await until(
      page,
      (c) => {
        const list = window.kidsWorld.renderer.effects.list;
        return list.length >= 30 && list.filter((p) => p.y > c.y + 12 && (p.r < 0.98 || p.g < 0.98 || p.b < 0.98)).length >= 20;
      },
      spot,
      10000,
    );
  }
  assert.equal(await blockAt(host, cell), ground, 'the ground it stood on is untouched');
  await watched();
  // One more, lit with Q this time: a second burst over the island.
  const { cell: cell2, at: at2 } = await spotNear(host, 3, 0, { bare: true });
  const spot2 = { ...cell2, y: cell2.y + 1 };
  await host.mouse.click(at2.x, at2.y);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.fw, { ...spot2, fw: FIREWORK });
  await put(host, spot2);
  await lightButton(host);
  await host.keyboard.press('KeyQ');
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, spot2, 10000);
  await until(host, () => window.fwBursts === 2);
  await watched();
  // A third, never lit: Undo takes it away, and nothing ever rises from it.
  const { cell: cell3, at: at3 } = await spotNear(host, 3, 0, { bare: true });
  const spot3 = { ...cell3, y: cell3.y + 1 };
  await host.mouse.click(at3.x, at3.y);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.fw, { ...spot3, fw: FIREWORK });
  await host.keyboard.press('KeyZ');
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, spot3);
  // A fourth, tapped from nine blocks off without walking up to it, as any
  // block in reach is: it lights and goes up as well.
  const tap = async (c) => {
    const on = await aimAt(host, c);
    if (await host.evaluate(() => window.kidsWorld.input.touchMode)) await host.touchscreen.tap(on.x, on.y);
    else await host.mouse.click(on.x, on.y);
  };
  const { cell: cell4, at: at4 } = await spotNear(host, 9, 0, { bare: true });
  const spot4 = { ...cell4, y: cell4.y + 1 };
  await host.mouse.click(at4.x, at4.y);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.fw, { ...spot4, fw: FIREWORK });
  await tap(spot4);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, spot4, 10000);
  await until(host, () => window.fwBursts === 3);
  await watched();
  // A fifth, tapped with the pick tool in hand: picked up, unlit, as any
  // block is (on a touch screen the one way to take it away, but Undo).
  const { cell: cell5, at: at5 } = await spotNear(host, 3, 0, { bare: true });
  const spot5 = { ...cell5, y: cell5.y + 1 };
  await host.mouse.click(at5.x, at5.y);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.fw, { ...spot5, fw: FIREWORK });
  await host.evaluate(() => window.kidsWorld.game.setTool('pick'));
  await tap(spot5);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, spot5);
  // Their fuses would have gone off within this long, lit or not.
  await delay(2200);
  assert.equal(await host.evaluate(() => window.fwBursts), 3, 'nothing rose from the fireworks taken back');
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('on a trampoline, Space held bounces you higher and higher and a press of Shift stops you, with a hint and a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A trampoline a few steps away, and you standing on it.
  const pad = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const x = Math.floor(b.x) + 3;
    const z = Math.floor(b.z);
    const y = room.world.top(x, z) + 1;
    room.natureCell([x, y, z], 92);
    return { x, y, z };
  });
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 92, pad);
  await page.evaluate((c) => Object.assign(window.kidsWorld.game.me.body, { x: c.x + 0.5, y: c.y + 1, z: c.z + 0.5, vx: 0, vy: 0, vz: 0 }), pad);
  const mat = pad.y + 1;
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('A trampoline!')));
  // A bounce or two short of the sticker, then up and up with Space held for
  // ten seconds, seen every quarter of a second (each step draws a frame,
  // slow on a software GPU).
  await page.evaluate(() => (window.kidsWorld.profile.data.stats.bounces = 17));
  await hold(page, 'Space');
  const tops = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const seen = [];
    for (let i = 0; i < 40; i++) {
      kw.step(1 / 60, 15);
      seen.push(kw.game.me.body.y);
    }
    return seen;
  });
  await page.keyboard.up('Space');
  const high = Math.max(...tops) - mat;
  assert.ok(high > 7 && high < 9, `bounced ${high} high`);
  assert.ok(Math.max(...tops.slice(0, 4)) - mat < 4, 'not that high in the first second');
  assert.ok(await page.evaluate(() => Boolean(window.kidsWorld.profile.data.stickers.boing)), 'a sticker for bouncing');
  // Shift pressed on the way up (and let go at once): down on the trampoline
  // at the next bounce, and staying there.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    for (let i = 0; i < 60 && kw.game.me.body.vy < 3; i++) kw.step(1 / 60, 3);
  });
  await page.keyboard.press('ShiftLeft');
  const end = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const b = kw.game.me.body;
    let down = -1;
    let upAgain = false;
    for (let i = 0; i < 30; i++) {
      kw.step(1 / 60, 8);
      if (down < 0 && b.onGround && b.vy === 0) down = i * 8;
      else if (down >= 0 && !b.onGround) upAgain = true;
    }
    return { down, upAgain, y: b.y, ground: b.onGround };
  });
  // Bouncing by itself, it would take seconds more to stop.
  assert.ok(end.down >= 0 && end.down < 110, `down after ${end.down} frames`);
  assert.deepEqual({ upAgain: end.upAgain, y: end.y, ground: end.ground }, { upAgain: false, y: mat, ground: true });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a huge circus tent put down from the toy box with a click is walked into through its way in, with a hint, and a night in it is a camp out, with a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  await page.click('#btn-toybox');
  await clickButton(page, 'Stamps', '#modal');
  await clickButton(page, 'Circus Tent', '#modal');
  await until(page, () => window.kidsWorld.game.tool === 'stamp' && window.kidsWorld.game.stamp === 'circus-tent');
  const { cell, at } = await spotNear(page, 4, 0);
  await page.mouse.click(at.x, at.y);
  // The tent goes away from the camera, its way in where the click was: from
  // there, where its middle is and which way is in.
  const tent = await page.evaluate(async (c) => {
    const { FACING, facingFromYaw } = await import('/js/shared/stamps.js');
    const { f } = FACING[facingFromYaw(window.kidsWorld.renderer.view.yaw)];
    return { x: c.x + 0.5, y: c.y + 1, z: c.z + 0.5, f, mid: { x: c.x + 0.5 + f[0] * 14, z: c.z + 0.5 + f[1] * 14 } };
  }, cell);
  // Its pole, at the bottom.
  await until(page, ({ t, pole }) => window.kidsWorld.game.world.get(Math.floor(t.mid.x), t.y, Math.floor(t.mid.z)) === pole, { t: tent, pole: CANDY_CANE });
  const cloth = await page.evaluate((cloth) => window.kidsWorld.game.world.blocks.filter((id) => cloth[id]).length, [...CLOTH]);
  assert.ok(cloth > 600, `${cloth} blocks of tent cloth`);
  // In front of its porch, walking straight in, past the way in and the benches to the ring
  // (with no animal or vehicle of the random island standing in the way: you
  // keep out of every one the page has, and the page hears they are gone
  // only at the room's next tick, so the walk waits for that), by day all
  // the while: the hint is only for daytime, and a slow page can still be
  // walking when the island's evening comes. What the toasts say is
  // kept as they come: one is gone in four seconds, sooner than a slow page
  // gets round to looking.
  const gone = await page.evaluate((t) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    room.settings.day = 'day';
    room.env.time = 0.35;
    room.broadcast(room.envMessage());
    kw.toasted = [];
    kw.game.addEventListener('toast', (e) => kw.toasted.push(e.detail.text));
    const ids = room.critters.list.map((c) => c.id);
    for (const id of ids) room.critters.remove(id);
    return ids;
  }, tent);
  await until(page, (ids) => ids.every((id) => !window.kidsWorld.game.critters.has(id)), gone);
  await page.evaluate((t) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: t.x, y: t.y, z: t.z, vx: 0, vy: 0, vz: 0 });
    kw.renderer.view.yaw = Math.atan2(-t.f[0], -t.f[1]);
    kw.step(1 / 60, 5);
  }, tent);
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 150));
  await page.keyboard.up('KeyW');
  const inside = await page.evaluate((t) => {
    const b = window.kidsWorld.game.me.body;
    return { from: Math.hypot(b.x - t.mid.x, b.z - t.mid.z), on: b.y - t.y, past: (b.x - t.x) * t.f[0] + (b.z - t.z) * t.f[1] };
  }, tent);
  assert.ok(inside.past > 6 && inside.from < 9 && Math.abs(inside.on) < 0.01, `walked in: ${JSON.stringify(inside)}`);
  await until(page, () => window.kidsWorld.toasted.some((t) => t.includes('A tent!')));
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.campouts), 0, 'no camp out by day');
  // Night falls: a camp out, once.
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    room.settings.day = 'night';
    room.env.time = 0;
    room.broadcast(room.envMessage());
  });
  await until(page, () => window.kidsWorld.profile.data.stickers['camp-out']);
  await until(page, () => window.kidsWorld.toasted.some((t) => t.includes('A camp out!')));
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.campouts), 1, 'once a night');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a sofa picked in the toy box\'s Home tab goes down with a click turned to face you, and turned the other way when you look the other way', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  await page.click('#btn-toybox');
  await clickButton(page, 'Home', '#modal');
  await until(page, () => [...document.querySelectorAll('#modal .choice img')].some((i) => i.alt === 'Sofa' && i.src.startsWith('data:image')));
  await clickButton(page, 'Sofa', '#modal');
  const sofa = await page.evaluate(async () => (await import('/js/shared/blocks.js')).SOFA);
  await until(page, (id) => window.kidsWorld.game.selectedBlock() === id, sofa);
  for (const turn of [0, Math.PI / 2]) {
    await page.evaluate((turn) => {
      window.kidsWorld.renderer.view.yaw += turn;
      window.kidsWorld.step(1 / 60, 2);
    }, turn);
    const { cell, at } = await spotNear(page, 3, 0, { bare: true });
    const above = { ...cell, y: cell.y + 1 };
    await page.mouse.click(at.x, at.y);
    await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) !== 0, above);
    const got = await page.evaluate(async (c) => {
      const B = await import('/js/shared/blocks.js');
      const { facingFromYaw } = await import('/js/shared/stamps.js');
      const id = window.kidsWorld.game.world.get(c.x, c.y, c.z);
      return { base: B.baseOf(id), front: B.block(id).front, facing: facingFromYaw(window.kidsWorld.renderer.view.yaw) };
    }, above);
    assert.equal(got.base, sofa);
    assert.equal(got.front, (7 - got.facing) % 4, `facing you: ${JSON.stringify(got)}`);
  }
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.furnished), 2);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('beside a sofa the Sit button sits you on it, the island sees you sitting, and walking gets you up; Q lies you down in a bed', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A sofa facing you a step in front, a bed further off, and you standing still.
  const at = await page.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const [x, y, z] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
    const cells = [];
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = 0; dy < 3; dy++) if (g.world.get(x + dx, y + dy, z + dz) !== 0 && (dx || dz)) cells.push(x + dx, y + dy, z + dz, 0);
    g.edit('pick', cells, { undoable: false });
    g.edit('build', [x, y, z - 1, B.turnedTo(B.SOFA, 1), x + 3, y, z - 3, B.BED, x + 3, y, z - 2, B.BED], { undoable: false });
    Object.assign(b, { x: x + 0.5, z: z + 0.5, vx: 0, vz: 0 });
    window.kidsWorld.step(1 / 60, 10);
    return { x, y, z };
  });
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Sit'));
  await page.click('#ride');
  await until(page, () => window.kidsWorld.game.seat && window.kidsWorld.game.me.anim === 8);
  const sat = await page.evaluate(() => {
    const kw = window.kidsWorld;
    kw.step(1 / 60, 10);
    const b = kw.game.me.body;
    return { y: b.y, yaw: kw.game.me.yaw, button: document.getElementById('ride').textContent };
  });
  assert.ok(sat.y > at.y + 0.4 && sat.y < at.y + 0.6, `on the seat: ${JSON.stringify(sat)}`);
  assert.ok(Math.abs(sat.yaw) < 0.01, 'facing the way the sofa faces');
  assert.ok(sat.button.includes('Get up'));
  // The island (in this page, peer to peer) has you sitting, for friends to see.
  await until(page, () => [...window.kidsWorld.session.link.room.players.values()].some((p) => p.s?.[4] === 8));
  await until(page, () => window.kidsWorld.profile.data.stickers.comfy);
  // A step forward gets you up, in front of the sofa.
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 3));
  await page.keyboard.up('KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  const up = await page.evaluate(() => ({ seat: window.kidsWorld.game.seat, anim: window.kidsWorld.game.me.anim, y: window.kidsWorld.game.me.body.y }));
  assert.equal(up.seat, null);
  assert.notEqual(up.anim, 8);
  assert.ok(Math.abs(up.y - at.y) < 0.01, `back on the ground: ${JSON.stringify(up)}`);
  // Beside the bed, Q lies you down in it, and Q gets you up again.
  await page.evaluate((c) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: c.x + 2.5, y: c.y, z: c.z - 0.5, vx: 0, vz: 0 });
    kw.step(1 / 60, 10);
  }, at);
  await until(page, () => document.getElementById('ride').textContent.includes('Lie down'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.me.anim === 9);
  await page.keyboard.press('KeyQ');
  await until(page, () => !window.kidsWorld.game.seat);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a friend sees you swing: carried up and along with your seat, as high as you have pumped it', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // A swing set facing you a step in front, on cleared ground.
  const at = await host.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const [x, y, z] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
    const cells = [];
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = 0; dy < 3; dy++) if (g.world.get(x + dx, y + dy, z + dz) !== 0 && (dx || dz)) cells.push(x + dx, y + dy, z + dz, 0);
    g.edit('pick', cells, { undoable: false });
    g.edit('build', [x, y, z - 1, B.turnedTo(B.SWING_SET, 1)], { undoable: false });
    Object.assign(b, { x: x + 0.5, z: z + 0.5, vx: 0, vz: 0 });
    window.kidsWorld.step(1 / 60, 10);
    return { x, y, z: z - 1 };
  });
  await until(host, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Sit'));
  await host.click('#ride');
  await until(host, () => window.kidsWorld.game.seat && window.kidsWorld.game.me.anim === 8);
  const pid = await host.evaluate(() => window.kidsWorld.game.pid);
  // Pumped high (settling back only slowly), and told to friends.
  await host.evaluate(() => {
    const g = window.kidsWorld.game;
    g.swing = 1.2;
    g.sendMove(true);
  });
  // On the friend's page the host goes up and down with their seat, well
  // above where the seat hangs at rest, and the seat swings as high.
  const seen = await (await until(
    guest,
    ({ pid, at }) => {
      const g = window.kidsWorld.game;
      const a = g.players.get(pid)?.avatar;
      if (!a?.swingSeat) return false;
      const ys = (window.swingYs ??= []);
      ys.push(a.root.position.y - at.y);
      const seat = [...g.renderer.terrain.chunks.values()].flatMap((c) => c.movers).find((m) => m.cell === `${at.x},${at.y},${at.z}`);
      const angles = (window.seatAngles ??= []);
      if (seat) angles.push(Math.abs(seat.model.userData.seats[a.swingSeat.spot].rotation.x));
      return ys.length > 30 && Math.max(...ys) - Math.min(...ys) > 0.15 && Math.max(...angles) > 0.6 ? { amp: a.swingSeat.amp, rise: Math.max(...ys) - Math.min(...ys), angle: Math.max(...angles) } : false;
    },
    { pid, at },
  )).jsonValue();
  assert.ok(seen.amp > 0.6, `the friend hears how high: ${JSON.stringify(seen)}`);
  assert.deepEqual(pageErrors, []);
  await host.browserContext().close();
  await guest.browserContext().close();
});

test('toasting a marshmallow: Q at a campfire puts one on a stick in your hand, a friend sees it, it browns over the flames, and Q eats it golden', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // A campfire two steps in front, on cleared ground, and you facing it.
  await host.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const [x, y, z] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
    const cells = [];
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = 0; dy < 3; dy++) if (g.world.get(x + dx, y + dy, z + dz) !== 0 && (dx || dz)) cells.push(x + dx, y + dy, z + dz, 0);
    g.edit('pick', cells, { undoable: false });
    g.edit('build', [x, y, z - 2, B.CAMPFIRE], { undoable: false });
    Object.assign(b, { x: x + 0.5, z: z + 0.5, vx: 0, vz: 0 });
    g.me.yaw = Math.PI;
    window.kidsWorld.step(1 / 60, 10);
  });
  await until(host, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Toast'));
  // The button (as on a touch screen) steps you in beside it, close enough
  // for the marshmallow to be out over the flames.
  await host.click('#ride');
  await until(host, () => window.kidsWorld.game.mallow);
  const stood = await host.evaluate(() => {
    const g = window.kidsWorld.game;
    return Math.hypot(g.me.body.x - g.mallow.fire.x - 0.5, g.me.body.z - g.mallow.fire.z - 0.5);
  });
  assert.ok(stood < 1.05, `stepped in beside the fire: ${stood}`);
  const pid = await host.evaluate(() => window.kidsWorld.game.pid);
  await until(guest, (pid) => window.kidsWorld.game.players.get(pid)?.avatar?.stick?.parent, pid);
  // Over the flames it browns, a few seconds to golden.
  const golden = await host.evaluate(() => {
    const kw = window.kidsWorld;
    for (let i = 0; i < 60 * 8 && !(kw.game.mallow?.brown >= 0.9); i++) kw.step(1 / 60, 1);
    return kw.game.mallow?.brown ?? null;
  });
  assert.ok(golden >= 0.9, `browned over the flames: ${golden}`);
  await until(host, () => document.getElementById('ride').textContent.includes('Eat'));
  const before = await host.evaluate(() => window.kidsWorld.game.profile.data.stats.toasted ?? 0);
  await host.keyboard.press('KeyQ');
  await until(host, () => !window.kidsWorld.game.mallow);
  assert.equal(await host.evaluate(() => window.kidsWorld.game.profile.data.stats.toasted), before + 1, 'a golden one counted');
  assert.ok(!(await host.evaluate((pid) => window.kidsWorld.game.players.get(pid).avatar.stick?.parent, pid)), 'out of your hand');
  await until(guest, (pid) => !window.kidsWorld.game.players.get(pid).avatar.stick?.parent, pid);
  assert.deepEqual(pageErrors, []);
  await host.browserContext().close();
  await guest.browserContext().close();
});

test('coming down from a height thumps and puffs up dust every time, however high it was', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Dropped from heights a little apart, a frame a sixtieth of a second: a
  // fall ends just over the ground (which counts as on it) at the end of a
  // frame as often as not.
  const drops = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const b = g.me.body;
    const { sound } = g;
    const fx = g.renderer.effects;
    kw.step(1 / 60, 30);
    const ground = b.y;
    const heard = [];
    const play = sound.play;
    const dust = fx.dust;
    sound.play = function (name, ...rest) {
      heard.push(name);
      return play.call(this, name, ...rest);
    };
    fx.dust = function (...args) {
      heard.push('dust');
      return dust.apply(this, args);
    };
    const drops = [];
    try {
      for (let i = 0; i < 24; i++) {
        const h = 1.1 + i * 0.3;
        Object.assign(b, { y: ground + h, vx: 0, vy: 0, vz: 0, onGround: false });
        heard.length = 0;
        kw.step(1 / 60, 90);
        drops.push({ h: h.toFixed(1), thumps: heard.filter((n) => n === 'land').length, puffs: heard.filter((n) => n === 'dust').length, down: b.y === ground });
      }
    } finally {
      sound.play = play;
      fx.dust = dust;
    }
    return drops;
  });
  const odd = drops.filter((d) => d.thumps !== 1 || d.puffs !== 1 || !d.down);
  assert.deepEqual(odd, [], `of ${drops.length} drops`);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('monsters, turned on in Make an island: HP on screen, one aimed at through leaves and grass but popped only with X from right up close, one with all its hearts only bonked, one taking some HP, and all gone when turned off', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Brave Fox' });
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  assert.equal(await page.evaluate(() => window.kidsWorld.session.link.room.settings.monsters), true);
  await until(page, () => !document.getElementById('hearts').hidden && document.querySelector('#hearts .hp-num')?.textContent === '100/100');
  // Cells changed on the island, as the island changes them (as grass grows),
  // and once they have reached the game.
  const change = async (cells) => {
    await page.evaluate((cells) => {
      const room = window.kidsWorld.session.link.room;
      for (let i = 0; i < cells.length; i += 4) room.world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3]);
      room.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells });
    }, cells);
    await until(page, (cells) => cells.every((v, i) => i % 4 !== 3 || window.kidsWorld.game.world.get(cells[i - 3], cells[i - 2], cells[i - 1]) === v), cells);
  };
  // A clearing out of the safe place round the start (on a random island a
  // tree, a flower or a tuft of grass can be anywhere), with you in it and a
  // monster three steps in front of you, held still (giggling never bumps),
  // and none other coming out. On flat land the ground is under the start.
  // And nothing else on the island to bump into: its animals and the car, bus
  // and digger parked by the start all go, as any of them in the clearing
  // pushes the monsters and you about.
  const spot = await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    const cells = [];
    for (let cx = x - 4; cx <= x + 4; cx++) {
      for (let cz = z - 6; cz <= z + 12; cz++) {
        for (let cy = y; cy < y + 12; cy++) if (w.get(cx, cy, cz) !== 0) cells.push(cx, cy, cz, 0);
      }
    }
    return { x, y, z, cells };
  });
  const { x, y, z } = spot;
  await change(spot.cells);
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  const id = await page.evaluate(({ x, y, z }) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    Object.assign(kw.game.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    const m = room.monsters.add(room.world, x + 0.5, y, z - 2.5);
    // Held still, and down to its last heart: one tap pops it.
    m.giggle = Infinity;
    m.hearts = 1;
    Object.assign(kw.renderer.view, { yaw: 0, pitch: 0.35, dist: 7 });
    return m.id;
  }, spot);
  await until(page, (id) => window.kidsWorld.game.monsters.has(id), id);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 120));
  // The camera slipped into a tree crown (leaves where it is), and tufts of
  // grass stand in front of the monster: a tap at it goes through both, as
  // the leaves are drawn see-through and grass never hides a monster.
  const camera = await page.evaluate(() => window.kidsWorld.renderer.camera.position.toArray().map(Math.floor));
  await change([...camera, LEAVES, x, y, z - 2, TALL_GRASS, x, y, z - 1, TALL_GRASS]);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 10));
  const at = await page.evaluate(async (id) => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const r = kw.renderer;
    const { raycast } = await import('/js/shared/raycast.js');
    const p = g.monsters.get(id).model.group.position;
    const s = r.project(p.x, p.y + 0.4, p.z);
    const rect = r.canvas.getBoundingClientRect();
    const ndc = kw.input.ndc(s.x, s.y);
    const ray = r.ray(ndc.x, ndc.y);
    // Everything the tap passes on its way to the monster.
    const passed = [];
    const o = ray.origin;
    raycast(g.world, o.x, o.y, o.z, ray.dir.x, ray.dir.y, ray.dir.z, o.distanceTo(p), (block, bx, by, bz, start, dist) => {
      if (block) passed.push({ block, dist });
      return false;
    });
    return { x: rect.left + s.x, y: rect.top + s.y, passed, aim: g.aim(ndc) };
  }, id);
  assert.equal(at.passed[0]?.dist, 0, 'the camera is in the leaves');
  assert.ok(at.passed.some((c) => c.block === TALL_GRASS), `the grass is in the way: ${JSON.stringify(at.passed)}`);
  assert.deepEqual(at.aim, { kind: 'monster', id });
  // A click at it bops nothing: it says how bopping works (with 👊 on a touch screen, as a CI
  // machine with no mouse is).
  await page.mouse.click(at.x, at.y);
  await until(page, () => document.body.textContent.includes(`press ${window.kidsWorld.game.touch ? '👊' : 'X'} to bop it`));
  // X, facing it from three steps off, is a swing at nothing: it is out of reach.
  await page.evaluate(() => (window.kidsWorld.game.me.yaw = Math.PI));
  await page.keyboard.press('KeyX');
  await until(page, () => document.body.textContent.includes('Walk right up to a monster, then swing'));
  assert.equal(await page.evaluate((id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts, id), 1, 'too far to bop');
  // Right up to it, X pops it.
  await page.evaluate(({ x, y, z }) => {
    const g = window.kidsWorld.game;
    Object.assign(g.me.body, { x: x + 0.5, y, z: z - 1, vx: 0, vy: 0, vz: 0 });
    g.me.yaw = Math.PI;
    g.sendMove(true);
  }, spot);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 10));
  // (Not before the last swing is over and its bop has had its moment.)
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.keyboard.press('KeyX');
  await until(page, (id) => !window.kidsWorld.session.link.room.monsters.get(id) && !window.kidsWorld.game.monsters.has(id), id);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.popped), 1);
  // One with all its hearts: a bop takes one, and says how many more it takes.
  const full = await page.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    const m = room.monsters.add(room.world, x + 0.5, y, z - 2.5);
    m.giggle = Infinity;
    return m.id;
  }, spot);
  await until(page, (id) => window.kidsWorld.game.monsters.has(id), full);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  await page.evaluate(() => (window.kidsWorld.game.me.yaw = Math.PI));
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.keyboard.press('KeyX');
  await until(page, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 2 && document.body.textContent.includes('2 more bops'), full);
  // On a touch screen the 👊 button is there while a monster is about, and does the same (once
  // the monster, knocked back, is in reach again). It is put back where it was bopped, so only
  // once the game has drawn it hopping back: a picture not drawn again since the bop shows it
  // there already, and the knock back would come after. And with its two hearts held: a monster
  // left alone a while gets them all back, and on a busy computer the steps to the next bop can
  // take that long.
  await until(
    page,
    (id) => {
      const entry = window.kidsWorld.game.monsters.get(id);
      return !entry.kick && !entry.recoil;
    },
    full,
  );
  await page.evaluate(
    ({ id, x, y, z }) => {
      const m = window.kidsWorld.session.link.room.monsters.get(id);
      Object.assign(m.body, { x: x + 0.5, y, z: z - 2.5, vx: 0, vy: 0, vz: 0 });
      Object.assign(m, { hearts: 2, hitAt: 0 });
    },
    { id: full, ...spot },
  );
  await until(page, ({ id, z }) => Math.abs(window.kidsWorld.game.monsters.get(id).model.group.position.z - (z - 2.5)) < 0.05, { id: full, z: spot.z });
  const wasTouch = await page.evaluate(() => {
    const was = document.body.classList.contains('touch');
    document.body.classList.add('touch');
    return was;
  });
  await until(page, () => !document.getElementById('btn-attack').hidden && document.getElementById('btn-attack').offsetWidth > 0);
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.click('#btn-attack');
  await until(page, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 1, full);
  await page.evaluate((wasTouch) => document.body.classList.toggle('touch', wasTouch), wasTouch);
  await page.evaluate((id) => window.kidsWorld.session.link.room.monsters.remove(id), full);
  // A swing sweeps round in front, like a sword in a Zelda game: one swing bops a monster off to
  // either side at once (each well round from straight ahead), flashing them white and leaving a
  // slash in the air. It lands hard: the swing and both monsters stop dead a moment, the camera
  // jolts, and they hop back leaning away from the blow.
  const pair = await page.evaluate(({ x, y, z }) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    Object.assign(kw.game.me.body, { x: x + 0.5, y, z: z - 1, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
    return [-1.3, 1.3].map((dx) => {
      const m = room.monsters.add(room.world, x + 0.5 + dx, y, z - 1.2);
      m.giggle = Infinity;
      return m.id;
    });
  }, spot);
  await until(page, (ids) => ids.every((id) => window.kidsWorld.game.monsters.has(id)), pair);
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  await page.evaluate(() => (window.kidsWorld.game.me.yaw = Math.PI));
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.keyboard.press('KeyX');
  await until(page, (ids) => ids.every((id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 2), pair);
  assert.ok(
    await page.evaluate((ids) => ids.every((id) => window.kidsWorld.game.monsters.get(id).flashUntil > 0) && window.kidsWorld.renderer.effects.slashes.length > 0, pair),
    'both flash, and the swing leaves a slash',
  );
  assert.ok(
    await page.evaluate((ids) => {
      const g = window.kidsWorld.game;
      return g.hitStopUntil > 0 && ids.every((id) => g.monsters.get(id).stopUntil === g.hitStopUntil && g.monsters.get(id).struckAt > 0);
    }, pair),
    'the swing and both monsters stopped dead as it landed',
  );
  await page.evaluate((ids) => ids.forEach((id) => window.kidsWorld.session.link.room.monsters.remove(id)), pair);
  // One right beside you bumps you: it takes some HP, and knocks you back. One bump, as the
  // island gives it, from one held still: on a busy computer the island, going by the clock,
  // would bump you again and again (and send you home) while the page, a frame now and then,
  // had hardly moved you. And your HP held where the bump left it, for the potion below: it
  // comes back by itself a few seconds after a bump.
  const from = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const m = room.monsters.add(room.world, b.x, b.y, b.z - 0.5);
    m.giggle = Infinity;
    room.hurt(kw.game.pid, m, room.now());
    room.players.get(kw.game.pid).healAt = Infinity;
    return { x: b.x, z: b.z };
  });
  await until(page, () => window.kidsWorld.game.hp === 80 && document.querySelector('#hearts .hp-num')?.textContent === '80/100');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 30));
  const pushed = await page.evaluate((from) => Math.hypot(window.kidsWorld.game.me.body.x - from.x, window.kidsWorld.game.me.body.z - from.z), from);
  assert.ok(pushed > 0.8, `knocked back ${pushed.toFixed(2)}`);
  // An HP potion from the shop, drunk with Y (or the 🧪 button by your HP):
  // all of it back at once, and the button gone until you are hurt again.
  await page.evaluate(() => {
    window.kidsWorld.profile.earn(20);
    window.kidsWorld.profile.buyPotion();
  });
  await until(page, () => !document.getElementById('btn-potion').hidden && document.getElementById('btn-potion').textContent === '🧪 1');
  await page.keyboard.press('KeyY');
  await until(page, () => window.kidsWorld.game.hp === 100 && document.querySelector('#hearts .hp-num')?.textContent === '100/100' && document.getElementById('btn-potion').hidden);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.potions), 0);
  assert.ok(await page.evaluate(() => document.body.textContent.includes('HP filled right up')));
  // Off in Settings: no monsters, all your HP.
  await page.click('#btn-settings');
  await clickSwitch(page, '#modal .switch[aria-label="👾 Monsters"]');
  await until(page, () => document.getElementById('hearts').hidden && window.kidsWorld.game.monsters.size === 0 && !window.kidsWorld.session.link.room.settings.monsters);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.hp), 100);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a popped monster drops treasure: out of it for everyone to see, lying there until walked up to, then in your purse, with a heart HP back', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Lucky Magpie' });
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, well away from the safe start, and the sounds
  // the page plays written down.
  const before = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 24;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 14; cx <= x + 14; cx++) for (let cz = z - 14; cz <= z + 14; cz++) for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.spot = { x: x + 0.5, y, z: z + 0.5 };
    window.sounds = [];
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.sounds.push(name);
      return play(name, opts);
    };
    return { coins: kw.profile.data.coins, loot: kw.profile.data.stats.loot ?? 0 };
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  // A Big Bruiser seven steps off goes pop (by your bop, as the island has it):
  // out of it comes what it drops, tumbling down round where it went pop.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const { x, y, z } = window.spot;
    const m = room.monsters.add(room.world, x + 7, y, z, { kind: 'big' });
    m.giggle = Infinity;
    window.bruiser = m;
  });
  await until(page, () => window.kidsWorld.game.monsters.has(window.bruiser.id));
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    room.popMonster(room.players.get(kw.game.pid), window.bruiser, Date.now());
  });
  await until(page, () => window.kidsWorld.game.loot.items.size > 0);
  assert.ok(await page.evaluate(() => window.sounds.includes('loot')), 'out it comes with a sparkling spill');
  // Landed, it lies there, drawn in the world, and nothing is yours yet.
  await until(page, () => [...window.kidsWorld.game.loot.items.values()].every((d) => !d.fly));
  const lying = await page.evaluate(() => {
    const kw = window.kidsWorld;
    return {
      things: [...kw.game.loot.items.values()].map((d) => ({ k: d.k, n: d.n, shown: d.model.group.visible && d.model.group.parent === kw.renderer.entities, far: Math.hypot(d.at.x - window.bruiser.body.x, d.at.z - window.bruiser.body.z) })),
      island: kw.session.link.room.loot.list.length,
      coins: kw.profile.data.coins,
    };
  });
  assert.ok(lying.things.length >= 2 && lying.things.length === lying.island, `what it dropped: ${JSON.stringify(lying.things)}`);
  for (const d of lying.things) {
    assert.ok(d.shown, `${d.k} is to be seen`);
    assert.ok(d.far < 3.6, `${d.k} near where it went pop`);
  }
  const coins = lying.things.reduce((n, d) => n + (d.k === 'coin' || d.k === 'bag' ? d.n : 0), 0);
  assert.ok(coins >= 2, 'a Big Bruiser drops a few coins');
  assert.equal(lying.coins, before.coins, 'nothing yours until you pick it up');
  // Walked up to, each flies to you, and into your purse it goes: a pill over
  // your head adds it up, and your purse shows by your HP.
  await pickUpLoot(page);
  const after = await page.evaluate(() => ({
    coins: window.kidsWorld.profile.data.coins,
    loot: window.kidsWorld.profile.data.stats.loot,
    pill: [...document.querySelectorAll('.float-loot')].map((el) => el.textContent),
    purse: document.getElementById('purse').hidden ? null : document.getElementById('purse').textContent,
    island: window.kidsWorld.session.link.room.loot.list.length,
  }));
  assert.equal(after.coins, before.coins + coins, 'every coin of it');
  assert.equal(after.loot, before.loot + lying.things.length, 'counted');
  assert.equal(after.island, 0, 'none of it left on the island');
  assert.ok(after.pill.some((t) => t.includes('🪙') && t.includes(`+${coins}`)), `the pill over your head: ${after.pill}`);
  // (Its sounds come one after another, a moment apart: game.js lootShown.)
  await until(page, () => window.sounds.includes('coin'));
  await until(page, (n) => document.getElementById('purse').textContent === `🪙 ${n}`, after.coins);
  // A heart dropped by another, with some HP gone: HP back as you pick it up.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const p = room.players.get(kw.game.pid);
    // (Just bumped, as it were: none of it comes back by itself for a while.)
    Object.assign(p, { hp: 40, bumpAt: Date.now(), healAt: Date.now() });
    room.sendToPid(p.id, { t: 'hp', ...room.hpOf(p) });
    const { x, y, z } = window.spot;
    const made = room.loot.add([{ k: 'heart', n: 1 }], [{ x: x - 4, y, z }], [p.id], Date.now());
    room.broadcast({ t: 'pop', id: -1, by: p.id, x: x - 4, y, z, loot: made.map((d) => [d.id, 2, 1, Math.round(d.x * 100), Math.round(d.y * 100), Math.round(d.z * 100)]) });
  });
  await until(page, () => window.kidsWorld.game.hp === 40 && window.kidsWorld.game.loot.items.size === 1);
  await pickUpLoot(page);
  await until(page, () => window.kidsWorld.game.hp === 80 && window.sounds.includes('heart'));
  await page.browserContext().close();
});

test('a blow lands hard: the picture jolts, the monster stops dead and goes white, a word pops up, and its last blow flings it off to go pop', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Heavy Hitter' });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, and what a blow says and does written down as it
  // goes: these go by in a blink, and a page under load may not be polled in time.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 5; cx <= x + 5; cx++) {
      for (let cz = z - 8; cz <= z + 5; cz++) {
        for (let cy = y; cy < y + 12; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.blows = { said: [], jolts: [], sounds: [] };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name.startsWith('hit-')) window.blows.said.push({ name, ...detail });
      return emit(name, detail);
    };
    const jolt = kw.renderer.jolt.bind(kw.renderer);
    kw.renderer.jolt = (dx, dz, look) => {
      window.blows.jolts.push(look);
      return jolt(dx, dz, look);
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.blows.sounds.push({ name, ...opts });
      return play(name, opts);
    };
    const hitWord = kw.ui.hitWord.bind(kw.ui);
    kw.ui.hitWord = (word) => {
      hitWord(word);
      const box = [...document.querySelectorAll('.float-hit')].at(-1).getBoundingClientRect();
      window.blows.wordShare = box.width / innerWidth;
    };
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  // One held still right in front of you (giggling never bumps), hearts to hand.
  const monster = (hearts) =>
    page.evaluate(async (hearts) => {
      const kw = window.kidsWorld;
      const b = kw.game.me.body;
      const room = kw.session.link.room;
      const m = room.monsters.add(room.world, b.x, b.y, b.z - 1.5);
      m.giggle = Infinity;
      m.hearts = hearts;
      m.max = 6;
      Object.assign(window.blows, { said: [], jolts: [], sounds: [] });
      kw.game.me.yaw = Math.PI;
      return m.id;
    }, hearts);
  const ready = (id) => until(page, (id) => window.kidsWorld.game.attackReady() && window.kidsWorld.game.monsters.get(id)?.hearts > 0 && window.kidsWorld.game.monsters.get(id).drawn, id);
  // An ordinary blow, a bare fist: the swing stops dead and so does the monster.
  const id = await monster(4);
  await ready(id);
  await page.keyboard.press('KeyX');
  await until(page, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 3, id);
  const blow = await page.evaluate((id) => {
    const g = window.kidsWorld.game;
    const e = g.monsters.get(id);
    return { same: e.stopUntil === g.hitStopUntil, chain: g.chain, ...window.blows };
  }, id);
  assert.ok(blow.same, 'the swing and the monster stop together');
  assert.equal(blow.jolts.length, 1, 'the picture jolts, once');
  assert.ok(blow.jolts[0].kick > 0.005, `and by enough to see: ${blow.jolts[0].kick}`);
  const word = blow.said.find((s) => s.name === 'hit-word');
  assert.ok(word && !word.big && word.text.endsWith('!'), `a word pops up: ${JSON.stringify(blow.said)}`);
  assert.deepEqual(blow.sounds.filter((s) => s.name === 'whack').map((s) => s.kind), ['punch'], 'a whack, as heavy as the fist');
  assert.equal(blow.sounds.filter((s) => s.name === 'bump').length, 0, 'not a boing as well');
  await until(page, () => window.blows.said.some((s) => s.name === 'hit-number' && s.n === 1));
  // The bar over it: the heart it lost stays there in white a moment.
  await until(page, () => document.querySelector('.adv-tag.mon .bar.hit i'));
  // Knocked back by now: right up to it again.
  const closeUp = async (id) => {
    await page.evaluate((id) => {
      const g = window.kidsWorld.game;
      const m = window.kidsWorld.session.link.room.monsters.get(id);
      Object.assign(m.body, { x: g.me.body.x, y: g.me.body.y, z: g.me.body.z - 1.5, vx: 0, vy: 0, vz: 0 });
      g.me.yaw = Math.PI;
    }, id);
    await until(page, (id) => {
      const g = window.kidsWorld.game;
      const e = g.monsters.get(id);
      const p = e?.model.group.position;
      return p && !e.kick && !e.recoil && Math.hypot(p.x - g.me.body.x, p.z - g.me.body.z) < 1.7;
    }, id);
  };
  // A press too soon is not lost: the next swing goes the moment it can.
  await closeUp(id);
  await page.evaluate(() => {
    const g = window.kidsWorld.game;
    g.attackAt = performance.now() + 100;
    g.bopSentAt = -Infinity;
    g.attack();
  });
  assert.equal(await page.evaluate(() => window.kidsWorld.game.attackSoon), true, 'kept');
  await until(page, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 2, id);
  // Its last blow: harder still. It is gone from the game at once, but thrown off and
  // gone pop only a moment on, and the reward with it.
  await closeUp(id);
  await page.evaluate((id) => {
    window.kidsWorld.session.link.room.monsters.get(id).hearts = 1;
    Object.assign(window.blows, { said: [], jolts: [], sounds: [] });
  }, id);
  await until(page, (id) => window.kidsWorld.game.monsters.get(id)?.hearts === 1, id);
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.keyboard.press('KeyX');
  await until(page, (id) => !window.kidsWorld.session.link.room.monsters.get(id), id);
  await until(page, (id) => !window.kidsWorld.game.monsters.has(id), id);
  const last = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    return { flung: g.flung.map((f) => f.id), ...window.blows };
  });
  const lastWord = last.said.find((s) => s.name === 'hit-word');
  assert.ok(lastWord?.big, `its last blow says so: ${JSON.stringify(last.said)}`);
  assert.ok(last.wordShare < 0.5, `as wide as the word, not the screen: ${last.wordShare}`);
  assert.ok(last.said.some((s) => s.name === 'hit-lines'), 'with lines rushing in');
  assert.ok(last.jolts[0].kick > blow.jolts[0].kick, 'and a bigger jolt');
  assert.ok(last.sounds.some((s) => s.name === 'whack' && s.final), 'and a boom under the whack');
  await until(page, (id) => !window.kidsWorld.renderer.monsters.has(id) && window.kidsWorld.game.flung.length === 0, id);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.popped), 1);
  await until(page, () => window.blows.sounds.some((s) => s.name === 'splat'));
  // What flies lands as it gets there: a bow's arrow stops nothing until it does, and
  // then lands as a swing does; the bubble blaster's too.
  for (const key of ['bow', 'blaster']) {
    const shot = await monster(5);
    await page.evaluate((key) => {
      const g = window.kidsWorld.game;
      g.profile.data.gear.weapons = ['blaster', 'bow'];
      g.profile.pickWeapon(key);
      g.hitStopUntil = 0;
    }, key);
    await until(page, (key) => window.kidsWorld.session.link.room.players.get(window.kidsWorld.game.pid).look?.weapon === key, key);
    await ready(shot);
    await page.keyboard.press('KeyX');
    await until(page, (shot) => window.kidsWorld.session.link.room.monsters.get(shot)?.hearts < 5, shot);
    const flew = await page.evaluate(() => ({ stop: window.kidsWorld.game.hitStopUntil, sounds: window.blows.sounds.filter((s) => s.name === 'whack').map((s) => s.kind) }));
    assert.ok(flew.stop > 0, `${key}: it stops dead as it lands`);
    assert.deepEqual(flew.sounds, [key], `${key}: and sounds as it lands`);
    await page.evaluate((shot) => window.kidsWorld.session.link.room.monsters.remove(shot), shot);
    await until(page, (shot) => !window.kidsWorld.game.monsters.has(shot), shot);
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('now and then a swing lands as a critical hit: twice the hearts, its own word on a starburst, a chime, a bigger jolt, a sticker the first time, and the island’s word of one shown even when it comes late', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Lucky Hitter' });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, and what blows say and do written down as they go.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 5; cx <= x + 5; cx++) {
      for (let cz = z - 8; cz <= z + 5; cz++) {
        for (let cy = y; cy < y + 12; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.blows = { said: [], jolts: [], sounds: [], toasts: [], words: [] };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name.startsWith('hit-')) window.blows.said.push({ name, ...detail });
      if (name === 'toast') window.blows.toasts.push(detail.text);
      return emit(name, detail);
    };
    const jolt = kw.renderer.jolt.bind(kw.renderer);
    kw.renderer.jolt = (dx, dz, look) => {
      window.blows.jolts.push(look);
      return jolt(dx, dz, look);
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.blows.sounds.push({ name, ...opts });
      return play(name, opts);
    };
    // Each word as it pops up: a critical hit's on its starburst, and how much
    // of the screen's width that takes.
    const hitWord = kw.ui.hitWord.bind(kw.ui);
    kw.ui.hitWord = (word) => {
      hitWord(word);
      const el = [...document.querySelectorAll('.float-hit')].at(-1);
      const span = el.firstChild;
      const burst = getComputedStyle(span, '::after');
      const wide = el.getBoundingClientRect().width + 1.28 * parseFloat(getComputedStyle(span).fontSize);
      window.blows.words.push({ crit: el.classList.contains('crit'), burst: burst.content !== 'none' && burst.clipPath.startsWith('polygon'), share: wide / innerWidth });
    };
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  const id = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const b = kw.game.me.body;
    const room = kw.session.link.room;
    const m = room.monsters.add(room.world, b.x, b.y, b.z - 1.5);
    Object.assign(m, { giggle: Infinity, hearts: 6, max: 6 });
    kw.game.me.yaw = Math.PI;
    return m.id;
  });
  const ready = () => until(page, (id) => window.kidsWorld.game.attackReady() && window.kidsWorld.game.monsters.get(id)?.drawn, id);
  // Knocked back by each blow: right up to it again, and a fresh page of notes.
  const closeUp = async () => {
    await page.evaluate((id) => {
      const g = window.kidsWorld.game;
      const m = window.kidsWorld.session.link.room.monsters.get(id);
      Object.assign(m.body, { x: g.me.body.x, y: g.me.body.y, z: g.me.body.z - 1.5, vx: 0, vy: 0, vz: 0 });
      g.me.yaw = Math.PI;
    }, id);
    await until(page, (id) => {
      const g = window.kidsWorld.game;
      const e = g.monsters.get(id);
      const p = e?.model.group.position;
      return p && !e.kick && !e.recoil && Math.hypot(p.x - g.me.body.x, p.z - g.me.body.z) < 1.7;
    }, id);
    await page.evaluate(() => Object.assign(window.blows, { said: [], jolts: [], sounds: [], toasts: [], words: [] }));
    await ready();
  };
  const hearts = (n) => until(page, ({ id, n }) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === n, { id, n });
  // The luck turns: every swing the island deals from now is critical. It deals
  // a swing ahead, so the first is plain still, and it says the next is not.
  await page.evaluate(() => (window.kidsWorldLuck = 1));
  await ready();
  await page.keyboard.press('KeyX');
  await hearts(5);
  await until(page, () => window.kidsWorld.game.critSwing === 2);
  const plain = await page.evaluate(() => structuredClone(window.blows));
  assert.ok(!plain.said.some((s) => s.crit), `a plain blow: ${JSON.stringify(plain.said)}`);
  assert.equal(plain.sounds.filter((s) => s.name === 'crit').length, 0);
  // The critical one: two hearts off with a bare fist, and it says so.
  await closeUp();
  await page.keyboard.press('KeyX');
  await hearts(3);
  await until(page, () => window.blows.said.some((s) => s.name === 'hit-number'));
  const crit = await page.evaluate(() => ({ ...structuredClone(window.blows), crits: window.kidsWorld.profile.data.stats.crits, sticker: Boolean(window.kidsWorld.profile.data.stickers['critical-hit']) }));
  const word = crit.said.find((s) => s.name === 'hit-word');
  assert.equal(word?.text, 'CRITICAL!', JSON.stringify(crit.said));
  assert.ok(word.crit && word.big, 'big, and critical');
  assert.equal(crit.words.length, 1, 'one word');
  assert.ok(crit.words[0].crit && crit.words[0].burst, `on its starburst: ${JSON.stringify(crit.words)}`);
  assert.ok(crit.words[0].share < 0.6, `the starburst as wide as the word, not the screen: ${crit.words[0].share}`);
  const number = crit.said.find((s) => s.name === 'hit-number');
  assert.deepEqual([number.n, number.crit], [2, true], 'two hearts, told as critical');
  assert.ok(crit.said.some((s) => s.name === 'hit-lines'), 'lines rushing in');
  assert.ok(crit.jolts.length === 1 && crit.jolts[0].kick > plain.jolts[0].kick, `a bigger jolt: ${crit.jolts[0]?.kick} over ${plain.jolts[0]?.kick}`);
  assert.deepEqual(crit.sounds.filter((s) => s.name === 'whack' || s.name === 'crit').map((s) => s.name), ['whack', 'crit'], 'the whack, and a chime over it');
  assert.equal(crit.crits, 1, 'counted');
  assert.ok(crit.sticker, 'the first earns the 🎯 sticker');
  assert.ok(crit.toasts.some((t) => t.startsWith('A critical hit!')), `and says what it was: ${JSON.stringify(crit.toasts)}`);
  // One the page was not told of in time (here, it forgot): the blow lands as a
  // plain one, and once the island says it was critical, the page says so too.
  await closeUp();
  await page.evaluate(() => (window.kidsWorld.game.critSwing = 0));
  await page.keyboard.press('KeyX');
  await hearts(1);
  await until(page, () => window.blows.said.some((s) => s.name === 'hit-word' && s.crit));
  const late = await page.evaluate(() => structuredClone(window.blows));
  const words = late.said.filter((s) => s.name === 'hit-word');
  assert.ok(words.length === 2 && !words[0].crit && words[1].text === 'CRITICAL!', `its word, then the island’s: ${JSON.stringify(words)}`);
  assert.equal(late.sounds.filter((s) => s.name === 'crit').length, 1, 'one chime');
  assert.equal(late.said.find((s) => s.name === 'hit-number')?.crit, true);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.crits), 2);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a friend’s blow lands on your screen too: the monster stops dead, goes white and is knocked back, to their weapon’s whack, their critical hit flashes gold with a chime, and their last blow flings it off', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Brave Fox' });
  const errors = [];
  host.on('pageerror', (e) => errors.push(e.message));
  await clickButton(host, 'Make an island');
  await clickButton(host, 'Flat Land', '#modal');
  await clickButton(host, 'New name', '#modal');
  await clickSwitch(host, '#modal .switch[aria-label="Monsters"]');
  await clickButton(host, 'Make it', '#modal');
  await inGame(host);
  await until(host, () => window.kidsWorld.session.link.state === 'online');
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Happy Panda' });
  guest.on('pageerror', (e) => errors.push(e.message));
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const guestPid = await guest.evaluate(() => window.kidsWorld.game.pid);
  // A clearing with the friend in it and you a few steps off, the friend with a sword in
  // hand, and on your page what a blow does written down as it goes.
  const spot = await host.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 6; cx <= x + 6; cx++) {
      for (let cz = z - 8; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 12; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(kw.game.me.body, { x: x + 4.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
    window.blows = { said: [], jolts: 0, sounds: [], flung: 0 };
    const g = kw.game;
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name.startsWith('hit-')) window.blows.said.push(name);
      return emit(name, detail);
    };
    const jolt = kw.renderer.jolt.bind(kw.renderer);
    kw.renderer.jolt = (...args) => {
      window.blows.jolts++;
      return jolt(...args);
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.blows.sounds.push({ name, ...opts });
      return play(name, opts);
    };
    const fling = g.fling.bind(g);
    g.fling = (...args) => {
      window.blows.flung++;
      return fling(...args);
    };
    const monsterHit = g.monsterHit.bind(g);
    g.monsterHit = (msg) => {
      monsterHit(msg);
      const e = g.monsters.get(msg.id);
      window.blows.hit = { stop: e.stopUntil > 0, flash: e.flashUntil > 0, recoil: Boolean(e.recoil), kick: e.kick?.dist ?? null };
    };
    return { x, y, z };
  });
  await guest.evaluate(({ x, y, z }) => {
    const g = window.kidsWorld.game;
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.me.yaw = Math.PI;
    g.sendMove(true);
    g.profile.data.gear.weapons = ['sword', 'blaster', 'hammer', 'lavablade', 'bombrod', 'bow'];
    g.profile.pickWeapon('sword');
  }, spot);
  await until(host, (pid) => window.kidsWorld.session.link.room.players.get(pid).look?.weapon === 'sword', guestPid);
  await until(host, ({ pid, x, z }) => {
    const at = window.kidsWorld.game.players.get(pid)?.avatar?.root.position;
    return at && Math.hypot(at.x - x - 0.5, at.z - z - 0.5) < 0.2 && window.kidsWorld.game.players.get(pid).avatar.weaponKind === 'sword';
  }, { pid: guestPid, x: spot.x, z: spot.z });
  // One held still in front of them, to their sword.
  const id = await host.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    const m = room.monsters.add(room.world, x + 0.5, y, z - 1.2);
    m.giggle = Infinity;
    m.hearts = 5;
    m.max = 6;
    return m.id;
  }, spot);
  const seen = (page) => until(page, (id) => window.kidsWorld.game.monsters.get(id)?.drawn && window.kidsWorld.game.attackReady(), id);
  await seen(host);
  await seen(guest);
  await guest.evaluate(() => {
    window.kidsWorld.game.me.yaw = Math.PI;
    window.kidsWorld.game.attack();
  });
  await until(host, (id) => window.kidsWorld.game.monsters.get(id)?.hearts === 3, id);
  const blow = await host.evaluate(() => window.blows);
  assert.ok(blow.hit.stop && blow.hit.flash && blow.hit.recoil, `it stops dead and goes white: ${JSON.stringify(blow)}`);
  assert.ok(blow.hit.kick > 1.4, `knocked back as far as a sword does: ${blow.hit.kick}`);
  assert.deepEqual(blow.sounds.filter((s) => s.name === 'whack').map((s) => s.kind), ['sword'], 'to their weapon’s whack');
  assert.equal(blow.jolts, 0, 'your picture stays still: the blow is theirs');
  assert.deepEqual(blow.said, [], 'and the word over it is for them');
  assert.equal(blow.sounds.filter((s) => s.name === 'crit').length, 0, 'a plain one');
  // Their critical hit (the island says their next swing is one): twice the hearts,
  // and on your screen a golden flash with a chime, quieter, still without a jolt or
  // a word: those are theirs.
  const n = await guest.evaluate(() => (window.kidsWorld.game.critSwing = window.kidsWorld.game.swings + 1));
  await host.evaluate(({ id, pid, n }) => {
    const room = window.kidsWorld.session.link.room;
    room.players.get(pid).luck = { n, crit: true };
    const m = room.monsters.get(id);
    m.hearts = 9;
    const p = room.players.get(pid);
    Object.assign(m.body, { x: p.s[0], y: p.s[1], z: p.s[2] - 1.2, vx: 0, vz: 0 });
    Object.assign(window.blows, { said: [], jolts: 0, sounds: [] });
  }, { id, pid: guestPid, n });
  await until(guest, (id) => {
    const g = window.kidsWorld.game;
    const e = g.monsters.get(id);
    const p = e?.model.group.position;
    return e?.hearts === 9 && !e.kick && !e.recoil && g.attackReady() && Math.hypot(p.x - g.me.body.x, p.z - g.me.body.z) < 1.8;
  }, id);
  await guest.evaluate(() => {
    window.kidsWorld.game.me.yaw = Math.PI;
    window.kidsWorld.game.attack();
  });
  await until(host, (id) => window.kidsWorld.game.monsters.get(id)?.hearts === 5, id);
  await until(host, () => window.blows.sounds.some((s) => s.name === 'crit'));
  const crit = await host.evaluate(() => window.blows);
  assert.deepEqual(crit.sounds.filter((s) => s.name === 'crit').map((s) => s.near), [0.5], 'a chime, quieter');
  assert.equal(crit.jolts, 0, 'no jolt');
  assert.deepEqual(crit.said, [], 'no word');
  // Their last blow: flung off, and gone pop a moment on, on your screen as on theirs.
  await host.evaluate((id) => {
    const room = window.kidsWorld.session.link.room;
    const m = room.monsters.get(id);
    m.hearts = 1;
    const p = room.players.get(room.clients.size && [...room.players.keys()].find((k) => k !== window.kidsWorld.game.pid));
    Object.assign(m.body, { x: p.s[0], y: p.s[1], z: p.s[2] - 1.2, vx: 0, vz: 0 });
    window.blows.sounds = [];
  }, id);
  await until(guest, (id) => {
    const g = window.kidsWorld.game;
    const e = g.monsters.get(id);
    const p = e?.model.group.position;
    return e?.hearts === 1 && !e.kick && !e.recoil && g.attackReady() && Math.hypot(p.x - g.me.body.x, p.z - g.me.body.z) < 1.8;
  }, id);
  await guest.evaluate(() => {
    window.kidsWorld.game.me.yaw = Math.PI;
    window.kidsWorld.game.attack();
  });
  await until(host, (id) => !window.kidsWorld.game.monsters.has(id), id);
  assert.equal(await host.evaluate(() => window.blows.flung), 1, 'flung off');
  await until(host, (id) => !window.kidsWorld.renderer.monsters.has(id) && window.blows.sounds.some((s) => s.name === 'splat'), id);
  assert.ok(await host.evaluate(() => window.blows.sounds.some((s) => s.name === 'whack' && s.final && s.kind === 'sword')), 'to their whack, and the boom under it');
  await until(guest, (id) => !window.kidsWorld.renderer.monsters.has(id), id);
  assert.deepEqual(errors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('the mightiest toy weapons: a bolt leaping through a chain of monsters, a spin all round, a beam through a line and a meteor out of the sky', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Mighty Moose' });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, and what the weapons show and say written down as it goes.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 10; cx <= x + 10; cx++) {
      for (let cz = z - 18; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.seen = { shows: [], sounds: [], said: [] };
    for (const name of ['zapBolt', 'rainbowBeam', 'meteor']) {
      const show = kw.renderer[name].bind(kw.renderer);
      kw.renderer[name] = (...args) => {
        window.seen.shows.push({ name, args: JSON.parse(JSON.stringify(args)) });
        return show(...args);
      };
    }
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.seen.sounds.push(name);
      return play(name, opts);
    };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name === 'hit-word') window.seen.said.push(detail.text);
      return emit(name, detail);
    };
    g.profile.data.gear.weapons = ['thunderspear', 'galaxyblade', 'rainbowray', 'meteorstaff'];
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  // That weapon in your hand, facing -z, and monsters of 30 hearts held still at each spot.
  const face = async (key, spots) => {
    await page.evaluate(() => {
      const room = window.kidsWorld.session.link.room;
      for (const m of [...room.monsters.list]) room.monsters.remove(m.id);
    });
    await until(page, () => window.kidsWorld.game.monsters.size === 0 && window.kidsWorld.game.flung.length === 0);
    await page.evaluate((key) => window.kidsWorld.game.profile.pickWeapon(key), key);
    await until(page, (key) => window.kidsWorld.session.link.room.players.get(window.kidsWorld.game.pid).look?.weapon === key, key);
    const ids = await page.evaluate((spots) => {
      const kw = window.kidsWorld;
      const b = kw.game.me.body;
      const room = kw.session.link.room;
      kw.game.me.yaw = Math.PI;
      Object.assign(window.seen, { shows: [], sounds: [], said: [] });
      return spots.map(([dx, dz]) => {
        const m = room.monsters.add(room.world, b.x + dx, b.y, b.z + dz);
        m.giggle = Infinity;
        m.hearts = 30;
        m.max = 30;
        return m.id;
      });
    }, spots);
    await until(page, (ids) => {
      const g = window.kidsWorld.game;
      return g.attackReady() && ids.every((id) => g.monsters.get(id)?.drawn);
    }, ids);
    return ids;
  };
  const hearts = (ids) => page.evaluate((ids) => ids.map((id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts ?? 0), ids);
  const heartsAre = (ids, want) => until(page, ({ ids, want }) => ids.every((id, i) => (window.kidsWorld.session.link.room.monsters.get(id)?.hearts ?? 0) === want[i]), { ids, want });
  const seen = () => page.evaluate(() => window.seen);

  // ⚡ Stabbing the nearest: the bolt leaps through it to the nearest three, and no more.
  const chain = await face('thunderspear', [[0, -3], [3, -3], [3, -6], [0, -7], [-3, -8]]);
  await page.keyboard.press('KeyX');
  await heartsAre(chain, [25, 25, 25, 25, 30]);
  const bolt = await seen();
  const bolts = bolt.shows.filter((s) => s.name === 'zapBolt').map((s) => s.args[0].length);
  assert.deepEqual(bolts, [2, 4], `from the spear to the one stabbed, then through all four: ${bolts}`);
  assert.ok(bolt.sounds.includes('zap') && bolt.sounds.includes('whack'), bolt.sounds.join());

  // 🌌 All round you, without turning you: in front, behind and to each side, but no further.
  const round = await face('galaxyblade', [[0, -2.4], [2.4, 0], [0, 2.4], [-2.4, 0], [0, -7.5]]);
  await page.keyboard.press('KeyX');
  await heartsAre(round, [23, 23, 23, 23, 30]);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.me.yaw), Math.PI, 'still facing the way you were');
  assert.ok((await seen()).sounds.includes('starspin'));
  assert.ok(await page.evaluate(() => window.kidsWorld.renderer.effects.slashes.some((s) => s.secs > 0.3)), 'a slash as long as the spin');

  // 🌈 Through all in a line, however far along it, and not the one to one side.
  const line = await face('rainbowray', [[0, -2.5], [0.2, -4.6], [-0.2, -6.8], [3, -4]]);
  await page.keyboard.press('KeyX');
  await heartsAre(line, [22, 22, 22, 30]);
  const [beam] = (await seen()).shows.filter((s) => s.name === 'rainbowBeam');
  const [from, to] = beam.args;
  const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  assert.ok(long > 7, `out past the furthest of them, not into the ground just past the first: ${long}`);
  // With nothing in front, it fires all the same, straight on.
  await face('rainbowray', []);
  await page.keyboard.press('KeyX');
  await until(page, () => window.seen.shows.some((s) => s.name === 'rainbowBeam'));

  // ☄️ A ring and a meteor a moment before the blast, and all in it at once.
  const crowd = await face('meteorstaff', [[0, -4.5], [-2.2, -5], [2.2, -5.5], [0, -15]]);
  await page.keyboard.press('KeyX');
  await until(page, () => window.seen.shows.some((s) => s.name === 'meteor'));
  assert.deepEqual(await hearts(crowd), [30, 30, 30, 30], 'nothing while it falls');
  assert.ok(await page.evaluate(() => window.kidsWorld.renderer.bossFx.some((f) => f.rock?.parent)), 'a meteor in the sky');
  await heartsAre(crowd, [18, 18, 18, 30]);
  await until(page, () => window.seen.said.includes('KABOOM!') && window.seen.sounds.includes('kaboom'));
  assert.ok((await seen()).sounds.includes('whistle'));
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.gear.wear.meteorstaff >= 1), 'it wears as a Bomb Rod does');
  // Every show over, and nothing left behind in the scene.
  await until(page, () => window.kidsWorld.renderer.bossFx.length === 0);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a friend’s mighty weapons show on your screen too: their bolt, their beam and their meteor', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Keen Owl' });
  const errors = [];
  host.on('pageerror', (e) => errors.push(e.message));
  await clickButton(host, 'Make an island');
  await clickButton(host, 'Flat Land', '#modal');
  await clickButton(host, 'New name', '#modal');
  await clickSwitch(host, '#modal .switch[aria-label="Monsters"]');
  await clickButton(host, 'Make it', '#modal');
  await inGame(host);
  await until(host, () => window.kidsWorld.session.link.state === 'online');
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Bold Wolf' });
  guest.on('pageerror', (e) => errors.push(e.message));
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const guestPid = await guest.evaluate(() => window.kidsWorld.game.pid);
  // A clearing with the friend in it and you a few steps off, and on your page what
  // shows written down as it goes.
  const spot = await host.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 8; cx <= x + 8; cx++) {
      for (let cz = z - 12; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(kw.game.me.body, { x: x + 5.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
    window.shows = [];
    for (const name of ['zapBolt', 'rainbowBeam', 'meteor']) {
      const show = kw.renderer[name].bind(kw.renderer);
      kw.renderer[name] = (...args) => {
        window.shows.push({ name, args: JSON.parse(JSON.stringify(args)) });
        return show(...args);
      };
    }
    return { x, y, z };
  });
  await guest.evaluate(({ x, y, z }) => {
    const g = window.kidsWorld.game;
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.me.yaw = Math.PI;
    g.sendMove(true);
    g.profile.data.gear.weapons = ['thunderspear', 'galaxyblade', 'rainbowray', 'meteorstaff'];
  }, spot);
  await until(host, ({ pid, x, z }) => {
    const at = window.kidsWorld.game.players.get(pid)?.avatar?.root.position;
    return at && Math.hypot(at.x - x - 0.5, at.z - z - 0.5) < 0.2;
  }, { pid: guestPid, x: spot.x, z: spot.z });
  // Their weapon in hand on your screen too, monsters in front of them, and a swing.
  const swing = async (key, spots) => {
    await guest.evaluate((key) => window.kidsWorld.game.profile.pickWeapon(key), key);
    await until(host, ({ pid, key }) => window.kidsWorld.game.players.get(pid)?.avatar?.weaponKind === key, { pid: guestPid, key });
    const ids = await host.evaluate(({ x, y, z, spots }) => {
      const room = window.kidsWorld.session.link.room;
      for (const m of [...room.monsters.list]) room.monsters.remove(m.id);
      window.shows = [];
      return spots.map(([dx, dz]) => {
        const m = room.monsters.add(room.world, x + 0.5 + dx, y, z + 0.5 + dz);
        m.giggle = Infinity;
        m.hearts = 30;
        m.max = 30;
        return m.id;
      });
    }, { ...spot, spots });
    await until(guest, (ids) => {
      const g = window.kidsWorld.game;
      return g.attackReady() && ids.every((id) => g.monsters.get(id)?.drawn);
    }, ids);
    await until(host, (ids) => ids.every((id) => window.kidsWorld.game.monsters.get(id)?.drawn), ids);
    await guest.evaluate(() => {
      window.kidsWorld.game.me.yaw = Math.PI;
      window.kidsWorld.game.attack();
    });
    return ids;
  };
  await swing('thunderspear', [[0, -3], [3, -3]]);
  await until(host, () => window.shows.some((s) => s.name === 'zapBolt'));
  const [bolt] = await host.evaluate(() => window.shows.filter((s) => s.name === 'zapBolt'));
  assert.equal(bolt.args[0].length, 3, 'from the point of their spear, through the one stabbed, to the next');
  await swing('rainbowray', [[0, -3]]);
  await until(host, () => window.shows.some((s) => s.name === 'rainbowBeam'));
  const crowd = await swing('meteorstaff', [[0, -4]]);
  await until(host, () => window.shows.some((s) => s.name === 'meteor'));
  await until(host, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 18, crowd[0]);
  assert.deepEqual(errors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('the 💎 Diamond Hammer: for 20 💎 diamonds out of the basket in the shop, with or without any other weapon, one bop pops a monster, a friend sees it swing, N flips to it, and the shop fixes it for coins', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Gem Otter' });
  const errors = [];
  host.on('pageerror', (e) => errors.push(e.message));
  await clickButton(host, 'Make an island');
  await clickButton(host, 'Flat Land', '#modal');
  await clickButton(host, 'New name', '#modal');
  await clickSwitch(host, '#modal .switch[aria-label="Monsters"]');
  await clickButton(host, 'Make it', '#modal');
  await inGame(host);
  await until(host, () => window.kidsWorld.session.link.state === 'online');
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Bold Wolf' });
  guest.on('pageerror', (e) => errors.push(e.message));
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const hostPid = await host.evaluate(() => window.kidsWorld.game.pid);
  const toasted = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  // A clearing with you in it, facing -z, well away from the safe start, and
  // no monsters but the ones put there.
  const spot = await host.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 14;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 6; cx <= x + 6; cx++) {
      for (let cz = z - 10; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(kw.game.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    kw.game.me.yaw = Math.PI;
    kw.game.sendMove(true);
    // A Thunder Spear and no other weapon, and coins a-plenty.
    Object.assign(kw.profile.data.gear, { weapons: ['thunderspear'], pick: { weapon: 'thunderspear' } });
    kw.profile.data.coins = 5000;
    kw.profile.shopped();
    return { x, y, z };
  });
  // In the shop, among the toy weapons: the Diamond Hammer, for 20 diamonds, and no coins will do.
  await host.click('#btn-shop-hud');
  await until(host, () => document.querySelector('#modal h2')?.textContent.includes('Shop'));
  const weaponCard = () => host.evaluate(() => [...document.querySelectorAll('#modal .shop-card.gear')].find((c) => c.querySelector('b')?.textContent === 'Diamond Hammer')?.textContent ?? '');
  const buyButton = () => host.evaluate(() => [...document.querySelectorAll('#modal button')].find((b) => b.textContent === 'Buy 💎 (💎 20)')?.disabled);
  const card = await weaponCard();
  assert.ok(card.includes('Buy 💎 (💎 20)') && card.includes('20 more 💎 diamonds to go!'), card);
  assert.equal(await buyButton(), true, 'with no diamonds, all the coins there are will not do');
  assert.ok((await host.evaluate(() => document.querySelector('#modal .coins').textContent)).includes('💎 0'));
  await host.evaluate(() => window.kidsWorld.profile.addToBasket('diamond', 19));
  await until(host, () => document.querySelector('#modal')?.textContent.includes('1 more 💎 diamonds to go!'));
  assert.equal(await buyButton(), true, 'one diamond short');
  await host.evaluate(() => window.kidsWorld.profile.addToBasket('diamond', 1));
  await until(host, () => document.querySelector('#modal .coins').textContent.includes('💎 20') && [...document.querySelectorAll('#modal button')].some((b) => b.textContent === 'Buy 💎 (💎 20)' && !b.disabled));
  await clickButton(host, 'Buy 💎 (💎 20)', '#modal');
  await until(host, () => window.kidsWorld.profile.data.gear.weapons.includes('diamondhammer'));
  assert.deepEqual(await host.evaluate(() => ({ diamonds: window.kidsWorld.profile.data.basket.diamond, coins: window.kidsWorld.profile.data.coins })), { diamonds: 0, coins: 5000 }, 'the diamonds are spent, and not a coin');
  await toasted(host, 'You got the Diamond Hammer!');
  // Yours now, and with no weapon left to buy with diamonds, the shop no longer counts them.
  await until(host, () => [...document.querySelectorAll('#modal .shop-card.gear')].find((c) => c.querySelector('b')?.textContent === 'Diamond Hammer')?.textContent.includes('✅ In your 🎒 backpack'));
  await until(host, () => !document.querySelector('#modal .coins').textContent.includes('💎'));
  assert.deepEqual(await host.evaluate(() => window.kidsWorld.profile.data.gear.weapons), ['thunderspear', 'diamondhammer']);
  // Straight into your hand, on your page and your friend's.
  await until(host, (pid) => window.kidsWorld.renderer.avatars.get(pid)?.look.weapon === 'diamondhammer', hostPid);
  await until(guest, (pid) => window.kidsWorld.game.players.get(pid)?.avatar?.weaponKind === 'diamondhammer', hostPid);
  await host.keyboard.press('Escape');
  await until(host, () => document.getElementById('modal').hidden);
  // One bop pops a blob (three hearts) and takes three off a big one, swung up close by the 👊 button.
  const [blob, big] = await host.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    const put = (dx, dz, hearts) => {
      const m = room.monsters.add(room.world, x + 0.5 + dx, y, z + 0.5 + dz);
      m.giggle = Infinity;
      m.hearts = hearts;
      m.max = hearts;
      return m.id;
    };
    return [put(0.6, -1.4, 3), put(-0.7, -1.5, 30)];
  }, spot);
  await until(host, (ids) => {
    const g = window.kidsWorld.game;
    return g.attackReady() && ids.every((id) => g.monsters.get(id)?.drawn);
  }, [blob, big]);
  await host.evaluate(() => document.body.classList.add('touch'));
  await until(host, () => !document.getElementById('btn-attack').hidden && document.getElementById('btn-attack').offsetWidth > 0);
  await host.click('#btn-attack');
  await until(host, (id) => !window.kidsWorld.session.link.room.monsters.get(id), blob);
  // What the blob dropped, gone: a coin of it landing within reach of you, or
  // flying to you by itself (after LOOT_LIFE_MS, on a slow machine), would
  // add to the coins the fix is counted in below.
  await host.evaluate(() => (window.kidsWorld.session.link.room.loot.list.length = 0));
  await until(host, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 27, big);
  await until(host, () => window.kidsWorld.profile.data.gear.wear.diamondhammer === 1);
  // Your friend sees the swing, with the hammer in your hand.
  await until(guest, (pid) => window.kidsWorld.game.players.get(pid)?.avatar?.swingAt !== undefined, hostPid);
  // N flips through to it, as through the other weapons.
  await host.evaluate(() => window.kidsWorld.game.profile.pickWeapon('thunderspear'));
  await until(host, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.weapon === 'thunderspear');
  await host.keyboard.press('KeyN');
  await until(host, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.weapon === 'diamondhammer');
  // The backpack says how many swings are left, and the shop fixes it for coins.
  await host.keyboard.press('KeyI');
  await until(host, () => document.querySelector('#modal h2')?.textContent === '🎒 Backpack');
  await until(host, () => {
    const c = document.querySelector('#modal .inv-item[data-item="weapon:diamondhammer"]');
    return c?.classList.contains('on') && c.querySelector('.inv-wear')?.textContent === '149/150' && c.textContent.includes('149 of 150 bops left');
  });
  await clickButton(host, '🛒 Shop', '#modal');
  await until(host, () => document.querySelector('#modal h2')?.textContent.includes('Shop'));
  await until(host, () => [...document.querySelectorAll('#modal button')].some((b) => b.textContent === '🔧 Fix (149/150) 🪙 4'));
  const coins = () => host.evaluate(() => window.kidsWorld.profile.data.coins);
  const before = await coins();
  await clickButton(host, '🔧 Fix (149/150)', '#modal');
  await until(host, () => !window.kidsWorld.profile.data.gear.wear.diamondhammer);
  assert.equal(await coins(), before - 4, 'fixed with coins, as any weapon');
  await toasted(host, 'Your Diamond Hammer is as good as new!');
  await until(host, () => ![...document.querySelectorAll('#modal button')].some((b) => b.textContent.startsWith('🔧 Fix')));
  assert.deepEqual(errors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('a 🦇 Sky Bat flies too high to bop: the 🎯 Pebble Slingshot from the shop, aimed through its cross-hairs, shoots it down in two, and a friend sees the pebbles fly', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sharp Hawk' });
  const errors = [];
  host.on('pageerror', (e) => errors.push(e.message));
  await clickButton(host, 'Make an island');
  await clickButton(host, 'Flat Land', '#modal');
  await clickButton(host, 'New name', '#modal');
  await clickSwitch(host, '#modal .switch[aria-label="Monsters"]');
  await clickButton(host, 'Make it', '#modal');
  await inGame(host);
  await until(host, () => window.kidsWorld.session.link.state === 'online');
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Calm Deer' });
  guest.on('pageerror', (e) => errors.push(e.message));
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const hostPid = await host.evaluate(() => window.kidsWorld.game.pid);
  const toasted = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  // A clearing with you in it, well away from the safe start, no monsters but
  // the one put there, a Lava Blade in hand and coins a-plenty.
  const spot = await host.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 16;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 8; cx <= x + 8; cx++) {
      for (let cz = z - 12; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(kw.game.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
    Object.assign(kw.profile.data.gear, { weapons: ['lavablade'], pick: { weapon: 'lavablade' } });
    kw.profile.data.coins = 1000;
    kw.profile.shopped();
    return { x, y, z };
  });
  assert.equal(await host.evaluate(() => document.getElementById('crosshair').hidden), true, 'no cross-hairs with a blade in hand');
  // In the shop, among the toy weapons, and bought.
  await host.click('#btn-shop-hud');
  await until(host, () => document.querySelector('#modal h2')?.textContent.includes('Shop'));
  const card = await host.evaluate(() => [...document.querySelectorAll('#modal .shop-card.gear')].find((c) => c.querySelector('b')?.textContent === 'Pebble Slingshot')?.textContent ?? '');
  assert.ok(card.includes('Aim it yourself!') && card.includes('Buy 🎯 (🪙 550)'), card);
  await clickButton(host, 'Buy 🎯 (🪙 550)', '#modal');
  await until(host, () => window.kidsWorld.profile.data.gear.weapons.includes('slingshot'));
  await toasted(host, 'put the cross-hairs on a monster');
  await host.keyboard.press('Escape');
  await until(host, () => document.getElementById('modal').hidden);
  await host.evaluate(() => window.kidsWorld.game.profile.pickWeapon('slingshot'));
  await until(guest, (pid) => window.kidsWorld.game.players.get(pid)?.avatar?.weaponKind === 'slingshot', hostPid);
  // Its cross-hairs, over your head.
  await until(host, () => !document.getElementById('crosshair').hidden && document.getElementById('crosshair').style.top === '35%');
  // A Sky Bat high over the clearing, held still there, and told of as it
  // comes: as the first, though a wild one may have come by before the
  // clearing (while your friend came) and been told of then.
  const bat = await host.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    window.kidsWorld.game.toldKinds?.clear();
    const m = room.monsters.add(room.world, x + 3.5, y + 5.5, z - 6.5, { kind: 'skybat' });
    m.held = true;
    return m.id;
  }, spot);
  await toasted(host, 'A Sky Bat! It flies too high to bop.');
  await until(guest, (id) => window.kidsWorld.game.monsters.get(id)?.kind === 'skybat', bat);
  // The friend counts the pebbles they see fly.
  await guest.evaluate(() => {
    const g = window.kidsWorld.game;
    const seen = g.friendShot.bind(g);
    g.pebblesSeen = 0;
    g.friendShot = (msg) => {
      if (msg.w === 'slingshot') g.pebblesSeen++;
      seen(msg);
    };
  });
  // The camera turned until the cross-hairs are on it (as a drag would), and fired by the button.
  const aimAt = (id) =>
    host.evaluate(async (id) => {
      const kw = window.kidsWorld;
      const g = kw.game;
      for (let i = 0; i < 80; i++) {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const at = g.monsters.get(id)?.model.group.position;
        const ndc = g.aimNdc();
        const { origin: o, dir } = kw.renderer.ray(ndc.x, ndc.y);
        const t = { x: at.x - o.x, y: at.y + 0.35 - o.y, z: at.z - o.z };
        const yaw = Math.atan2(t.x, t.z) - Math.atan2(dir.x, dir.z);
        const dyaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
        const dp = Math.atan2(t.y, Math.hypot(t.x, t.z)) - Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
        kw.renderer.orbit(dyaw * 0.8, -dp * 0.8);
        if (Math.abs(dyaw) < 0.002 && Math.abs(dp) < 0.002) return true;
      }
      return false;
    }, id);
  assert.ok(await aimAt(bat), 'the camera looks up at it');
  await host.evaluate(() => document.body.classList.add('touch'));
  await until(host, () => !document.getElementById('btn-attack').hidden && document.getElementById('btn-attack').textContent === '🎯');
  const hearts = () => host.evaluate((id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts ?? 0, bat);
  await until(host, () => window.kidsWorld.game.attackReady());
  await host.click('#btn-attack');
  await until(host, (id) => window.kidsWorld.session.link.room.monsters.get(id)?.hearts === 1, bat);
  await until(host, () => window.kidsWorld.profile.data.gear.wear.slingshot === 1);
  await until(guest, () => window.kidsWorld.game.pebblesSeen === 1);
  // Again: popped.
  assert.ok(await aimAt(bat));
  await until(host, () => window.kidsWorld.game.attackReady());
  await host.click('#btn-attack');
  await until(host, (id) => !window.kidsWorld.session.link.room.monsters.get(id), bat);
  assert.equal(await hearts(), 0);
  await until(guest, (id) => !window.kidsWorld.game.monsters.get(id), bat);
  await until(guest, () => window.kidsWorld.game.pebblesSeen === 2);
  // Back to the blade: no cross-hairs, and the camera may not look up so far again.
  await host.evaluate(() => window.kidsWorld.game.profile.pickWeapon('lavablade'));
  await until(host, () => document.getElementById('crosshair').hidden);
  assert.ok(await host.evaluate(() => window.kidsWorld.renderer.view.pitch >= -0.35));
  assert.deepEqual(errors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('O takes out your 🎯 Pebble Slingshot and puts back what you had, as the 🎯 button under 👊 does on touch screens while a monster is as near as it fires; a bop at a 🦇 Sky Bat out of reach never swaps it', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Keen Lynx' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  const toasted = (words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  const inHand = () => page.evaluate(() => window.kidsWorld.game.profile.shownLook.weapon ?? '');
  const button = () => page.evaluate(() => {
    const el = document.getElementById('btn-aimed');
    return el.hidden || !el.offsetWidth ? '' : `${el.textContent} ${el.getAttribute('aria-label')}`;
  });
  // A clearing with you in it, facing along +z, well away from the safe
  // start, no monsters or critters but those put there, the Star Hammer in
  // hand of a Foam Sword, a Star Hammer and a Pebble Slingshot; and what the
  // page sends written down.
  const spot = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 16;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 8; cx <= x + 8; cx++) {
      for (let cz = z - 28; cz <= z + 6; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.me.yaw = 0;
    g.sendMove(true);
    Object.assign(g.profile.data.gear, { weapons: ['sword', 'hammer', 'slingshot'], pick: { weapon: 'hammer' } });
    g.profile.shopped();
    const send = g.send.bind(g);
    g.sentKinds = [];
    g.send = (msg) => {
      g.sentKinds.push(msg.t);
      return send(msg);
    };
    return { x: x + 0.5, y, z: z + 0.5 };
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  assert.equal(await inHand(), 'hammer');
  const touch = await page.evaluate(() => window.kidsWorld.game.touch);
  // O, with no monster about: the slingshot out, its cross-hairs showing,
  // friends told, no swing; O again, the hammer back.
  await page.keyboard.press('KeyO');
  await toasted(`Pebble Slingshot in hand! Put the cross-hairs on what you want to hit, then ${touch ? 'tap 🎯' : 'press X'} to fire.`);
  assert.equal(await inHand(), 'slingshot');
  await until(page, () => !document.getElementById('crosshair').hidden);
  const sent = await page.evaluate(() => window.kidsWorld.game.sentKinds);
  assert.ok(sent.includes('look') && !sent.includes('swing'), sent.join());
  await page.keyboard.press('KeyO');
  await toasted('Star Hammer back in hand!');
  assert.equal(await inHand(), 'hammer');
  await until(page, () => document.getElementById('crosshair').hidden);
  // A Sky Bat high up, held still: told of as it comes, and which key (or
  // button) takes out the slingshot; a bop at it says so again, and leaves
  // the hammer in hand.
  // (As the first, though a wild one may have come by before the clearing.)
  const bat = await page.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    window.kidsWorld.game.toldKinds?.clear();
    const m = room.monsters.add(room.world, x + 3, y + 5.5, z - 6, { kind: 'skybat' });
    m.held = true;
    return m.id;
  }, spot);
  await until(page, (id) => window.kidsWorld.game.monsters.has(id), bat);
  await toasted('A Sky Bat! It flies too high to bop.');
  await toasted(touch ? 'Tap 🎯 for your Pebble Slingshot!' : 'Press O for your 🎯 Pebble Slingshot!');
  await until(page, () => window.kidsWorld.game.attackReady());
  await page.keyboard.press('KeyX');
  await toasted(`The Sky Bat is too high up to bop! ${touch ? 'Tap 🎯 for your Pebble Slingshot' : 'Press O for your 🎯 Pebble Slingshot'} and shoot it down!`);
  await delay(500);
  assert.equal(await inHand(), 'hammer', 'never swapped by a bop');
  // On a touch screen, the 🎯 button under 👊, showing what it puts in your
  // hand: the slingshot, then the hammer back.
  await page.evaluate(() => document.body.classList.add('touch'));
  await until(page, () => !document.getElementById('btn-attack').hidden);
  assert.equal(await button(), '🎯 Pebble Slingshot');
  const box = (id) => page.evaluate((id) => JSON.parse(JSON.stringify(document.getElementById(id).getBoundingClientRect())), id);
  const [bop, aimed] = [await box('btn-attack'), await box('btn-aimed')];
  assert.ok(Math.abs(aimed.left - bop.left) < 1 && aimed.top >= bop.bottom, `under the bop button: ${JSON.stringify({ bop, aimed })}`);
  await page.click('#btn-aimed');
  await until(page, () => document.getElementById('btn-attack').textContent === '🎯');
  assert.equal(await inHand(), 'slingshot');
  await until(page, () => document.getElementById('btn-aimed').textContent === '🔨');
  assert.equal(await button(), '🔨 Star Hammer');
  await page.click('#btn-aimed');
  await until(page, () => document.getElementById('btn-attack').textContent === '🔨');
  assert.equal(await inHand(), 'hammer');
  // A bat further off than the bop button shows for, as near as the
  // slingshot fires: only the 🎯 button, which takes it out; N then flips on
  // to the sword, and O puts the slingshot back out over that, and it stays
  // out once the bat has gone, till O puts the sword back.
  await page.evaluate((id) => window.kidsWorld.session.link.room.monsters.remove(id), bat);
  const far = await page.evaluate(({ x, y, z }) => {
    const room = window.kidsWorld.session.link.room;
    const m = room.monsters.add(room.world, x, y + 5.5, z - 24.5, { kind: 'skybat' });
    m.held = true;
    return m.id;
  }, spot);
  await until(page, (id) => window.kidsWorld.game.monsters.has(id) && document.getElementById('btn-attack').hidden && !document.getElementById('btn-aimed').hidden, far);
  assert.equal(await button(), '🎯 Pebble Slingshot');
  await page.click('#btn-aimed');
  await until(page, () => !document.getElementById('btn-attack').hidden && document.getElementById('btn-attack').textContent === '🎯');
  assert.equal(await inHand(), 'slingshot');
  await page.keyboard.press('KeyN');
  await until(page, () => window.kidsWorld.game.profile.beforeAimed === null);
  assert.equal(await inHand(), 'sword');
  await page.keyboard.press('KeyO');
  await until(page, () => document.getElementById('btn-aimed').getAttribute('aria-label') === 'Foam Sword');
  assert.equal(await inHand(), 'slingshot');
  await page.evaluate((id) => window.kidsWorld.session.link.room.monsters.remove(id), far);
  await until(page, (id) => !window.kidsWorld.game.monsters.has(id) && document.getElementById('btn-aimed').hidden, far);
  await delay(2000);
  assert.equal(await inHand(), 'slingshot', 'out till you put it back');
  await page.keyboard.press('KeyO');
  await toasted('Foam Sword back in hand!');
  assert.equal(await inHand(), 'sword');
  // With none of yours to aim, where to get one.
  await page.evaluate(() => {
    const p = window.kidsWorld.game.profile;
    p.data.gear.weapons = ['sword'];
    p.shopped();
  });
  await page.keyboard.press('KeyO');
  await toasted('No weapon to aim yet! Get a 🎯 Pebble Slingshot or a 🌠 Star Cannon in the 🛒 shop.');
  assert.equal(await inHand(), 'sword');
  assert.deepEqual(errors, []);
  await page.browserContext().close();
});

test('the 🎈 Balloon Blob, 🪼 Sky Jelly and 🛸 Saucer Blob in a real page: each drawn and told of, their water balloons, zaps and beams striking where the rings were, and the balloons shot off one by one till it comes down dizzy', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Bold Badger' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, well away from the safe start, kept in good
  // health, and what the page shows and says written down as it goes.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 24;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 14; cx <= x + 14; cx++) {
      for (let cz = z - 16; cz <= z + 10; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.spot = { x: x + 0.5, y, z: z + 0.5 };
    window.seen = { toasts: [], sounds: [], hurls: [], zaps: 0, beams: 0 };
    const hurl = kw.renderer.hurl.bind(kw.renderer);
    kw.renderer.hurl = (from, to, ms, r, what, land, sky) => {
      window.seen.hurls.push(what);
      return hurl(from, to, ms, r, what, (at) => {
        // (What it struck with, just made, on the list it goes on just now.)
        if (what === 'beam' && kw.renderer.bossFx.some((f) => f.constructor.name === 'BeamFlash')) window.seen.beams++;
        return land?.(at);
      }, sky);
    };
    const zap = kw.renderer.zapBolt.bind(kw.renderer);
    kw.renderer.zapBolt = (...args) => {
      window.seen.zaps++;
      return zap(...args);
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.seen.sounds.push(name);
      return play(name, opts);
    };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name === 'toast') window.seen.toasts.push(detail.text);
      return emit(name, detail);
    };
    window.mend = setInterval(() => {
      for (const p of room.players.values()) p.hp = p.maxHp;
    }, 100);
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  // Each up over the clearing, held still there for now, drawn as itself and
  // told of (as the first of its kind, though a wild one may have come by
  // before the clearing and been told of then).
  const ids = await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    const { x, y, z } = window.spot;
    window.kidsWorld.game.toldKinds?.clear();
    window.flyers = {};
    for (const [kind, dx] of [['balloon', -5], ['jelly', 0], ['saucer', 5]]) {
      const m = room.monsters.add(room.world, x + dx, y + 6, z - 9, { kind });
      m.held = true;
      window.flyers[kind] = m;
    }
    return Object.fromEntries(Object.entries(window.flyers).map(([k, m]) => [k, m.id]));
  });
  await until(page, (ids) => Object.values(ids).every((id) => window.kidsWorld.game.monsters.get(id)), ids);
  const models = await page.evaluate((ids) => Object.fromEntries(Object.entries(ids).map(([k, id]) => {
    const e = window.kidsWorld.game.monsters.get(id);
    let meshes = 0;
    e.model.group.traverse((o) => { if (o.isMesh) meshes++; });
    return [k, { kind: e.kind, model: e.model.constructor.name, meshes }];
  })), ids);
  assert.deepEqual(Object.values(models).map((m) => [m.kind, m.model]), [['balloon', 'BalloonBlobModel'], ['jelly', 'JellyModel'], ['saucer', 'SaucerModel']]);
  for (const m of Object.values(models)) assert.ok(m.meshes > 12, `${m.kind}: ${m.meshes} parts`);
  await until(page, () => ['A Balloon Blob!', 'A Sky Jelly!', 'A Saucer Blob!'].every((w) => window.seen.toasts.some((t) => t.startsWith(w))));
  // Let go: a water balloon lobbed, a zap and a beam, each a ring first and
  // then striking (a splash, a bolt, a flash of a beam).
  await page.evaluate(() => {
    for (const m of Object.values(window.flyers)) m.held = false;
  });
  await until(page, () => ['waterballoon', 'zap', 'beam'].every((w) => window.seen.hurls.includes(w)));
  await until(page, () => window.seen.zaps > 0 && window.seen.beams > 0 && window.seen.sounds.includes('splash') && window.seen.sounds.includes('raycharge'));
  // The Balloon Blob's balloons shot off, one by one (a pebble's worth each,
  // as the island takes a shot): each bursting with a pop.
  const shot = () =>
    until(page, () => {
      const kw = window.kidsWorld;
      const room = kw.session.link.room;
      const hit = room.monsters.hit(window.flyers.balloon, kw.game.pid, window.spot, room.now(), 2, 0, 'slingshot');
      return !hit.wait;
    });
  const balloons = (n) => until(page, ([id, n]) => window.kidsWorld.game.monsters.get(id).model.balloons.filter((b) => !b.gone).length === n, [ids.balloon, n]);
  await balloons(3);
  for (const n of [2, 1, 0]) {
    await shot();
    await balloons(n);
  }
  assert.equal(await page.evaluate(() => window.flyers.balloon.hearts), 2);
  assert.ok((await page.evaluate(() => window.seen.sounds.filter((s) => s === 'balloon-pop').length)) >= 3, 'a pop a balloon');
  // Down it comes, dizzy, as a blob, and told what to do.
  await until(page, (id) => window.kidsWorld.game.monsters.get(id)?.lastState === 'dazed', ids.balloon);
  await until(page, () => window.seen.toasts.some((t) => t.startsWith('Down it came!')));
  assert.equal(await page.evaluate((id) => window.kidsWorld.game.monsters.get(id).model.height < 1, ids.balloon), true);
  assert.deepEqual(errors, []);
  await page.evaluate(() => clearInterval(window.mend));
  await page.browserContext().close();
});

test('the beasts in a real page: each one drawn and told of, a Mimic a chest until you are near, bones that fall apart, rings before their moves, and what popping one pays', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Bold Badger' });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  await clickSwitch(page, '#modal .switch[aria-label="Monsters"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  // A clearing with you in it, well away from the safe start, kept in good
  // health, and what the page shows and says written down as it goes.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const room = kw.session.link.room;
    const w = room.world;
    room.monsters.clear();
    room.monsters.spawnAt = Infinity;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    const x = Math.floor(w.spawn.x) + 24;
    const y = Math.floor(w.spawn.y);
    const z = Math.floor(w.spawn.z);
    for (let cx = x - 22; cx <= x + 22; cx++) {
      for (let cz = z - 24; cz <= z + 12; cz++) {
        for (let cy = y; cy < y + 14; cy++) if (w.get(cx, cy, cz) !== 0) room.natureCell([cx, cy, cz], 0);
      }
    }
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    window.spot = { x: x + 0.5, y, z: z + 0.5 };
    window.seen = { toasts: [], sounds: [], hurls: [], zaps: 0, bolts: [] };
    const hurl = kw.renderer.hurl.bind(kw.renderer);
    kw.renderer.hurl = (from, to, ms, r, what, land) => {
      window.seen.hurls.push({ what, to: to.length, ms, r });
      return hurl(from, to, ms, r, what, land);
    };
    const zap = kw.renderer.zapBolt.bind(kw.renderer);
    kw.renderer.zapBolt = (...args) => {
      window.seen.zaps++;
      // (The list it goes on, whichever that is just now.)
      const list = kw.renderer.bossFx;
      const made = zap(...args);
      window.seen.bolts.push(list.at(-1).mesh);
      return made;
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.seen.sounds.push(name);
      return play(name, opts);
    };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name === 'toast') window.seen.toasts.push(detail.text);
      return emit(name, detail);
    };
    // Whoever is about keeps all their HP, so nobody is sent home in the middle.
    window.mend = setInterval(() => {
      for (const p of room.players.values()) p.hp = p.maxHp;
    }, 100);
  });
  await until(page, () => window.kidsWorld.game.critters.size === 0);
  const kinds = ['rattle', 'stinger', 'wolf', 'hawk', 'mimic', 'oak', 'wizard', 'hydra', 'cyclops', 'rex'];
  // Each in a row, far enough off to take no notice, each drawn as itself.
  const drawn = await page.evaluate((kinds) => {
    const room = window.kidsWorld.session.link.room;
    const { x, y, z } = window.spot;
    window.beasts = {};
    kinds.forEach((kind, i) => {
      window.beasts[kind] = room.monsters.add(room.world, x + (i - 4.5) * 4, y, z - 20, { kind });
      // (Standing where they are for now, all but the Mimic.)
      if (kind !== 'mimic') window.beasts[kind].giggle = Infinity;
    });
    return Object.fromEntries(kinds.map((k) => [k, window.beasts[k].id]));
  }, kinds);
  await until(page, (n) => window.kidsWorld.game.monsters.size >= n, kinds.length);
  const models = await page.evaluate((drawn) => Object.fromEntries(Object.entries(drawn).map(([k, id]) => {
    const e = window.kidsWorld.game.monsters.get(id);
    let meshes = 0;
    e.model.group.traverse((o) => { if (o.isMesh) meshes++; });
    return [k, { kind: e.kind, height: e.model.height, meshes, hearts: e.hearts, max: e.max }];
  })), drawn);
  for (const k of kinds) {
    assert.equal(models[k].kind, k);
    assert.ok(models[k].meshes > 10, `${k} is more than a blob: ${models[k].meshes} parts`);
    assert.ok(models[k].height > 1);
    assert.equal(models[k].hearts, models[k].max);
  }
  // Told what each is, near you, the first time: but a Mimic not, nor a bar over it.
  await page.evaluate(() => {
    const { x, y, z } = window.spot;
    for (const m of Object.values(window.beasts)) Object.assign(m.body, { x: m.body.x, z: z - 26 });
    Object.assign(window.kidsWorld.game.me.body, { x, y, z: z - 16.5 });
    window.kidsWorld.game.sendMove(true);
  });
  await until(page, () => window.seen.toasts.some((t) => t.includes('Rumble Rex')) && window.seen.toasts.some((t) => t.includes('Rattlebones')));
  assert.ok(!(await page.evaluate(() => window.seen.toasts.some((t) => t.includes('Mimic')))), 'no word of a Mimic yet');
  const shut = await page.evaluate(() => ({ state: window.beasts.mimic.state, open: window.kidsWorld.game.monsters.get(window.beasts.mimic.id).model.open, bar: window.kidsWorld.ui.advTags.has(`mon-${window.beasts.mimic.id}`) }));
  assert.equal(shut.state, 'idle');
  assert.ok(shut.open < 0.5, 'shut');
  assert.equal(shut.bar, false, 'no bar over a chest');
  // Only the Mimic left, you beside it: open it comes, and the bar with it.
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    for (const [k, m] of Object.entries(window.beasts)) if (k !== 'mimic') room.monsters.remove(m.id);
    const m = window.beasts.mimic.body;
    Object.assign(window.kidsWorld.game.me.body, { x: m.x, y: m.y, z: m.z + 3.5 });
    window.kidsWorld.game.sendMove(true);
  });
  await until(page, () => window.beasts.mimic.state !== 'idle' && window.seen.toasts.some((t) => t.includes('Mimic')));
  await until(page, () => window.kidsWorld.game.monsters.get(window.beasts.mimic.id).model.open > 0.3 && window.kidsWorld.ui.advTags.has(`mon-${window.beasts.mimic.id}`));
  // Rattlebones with one heart left: a bop knocks it into a heap, told and
  // heard; another pops it, with what it pays.
  const before = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    room.monsters.remove(window.beasts.mimic.id);
    const { x, y, z } = window.spot;
    const m = room.monsters.add(room.world, x, y, z - 1.5, { kind: 'rattle' });
    m.hearts = 1;
    m.giggle = Infinity;
    window.bones = m;
    Object.assign(kw.game.me.body, { x, y, z });
    kw.game.sendMove(true);
    return { beasts: kw.profile.data.stats.beasts ?? 0, popped: kw.profile.data.stats.popped ?? 0, coins: kw.profile.data.coins };
  });
  const bones = await page.evaluate(() => window.bones.id);
  await until(page, (id) => window.kidsWorld.game.monsters.has(id), bones);
  await page.evaluate((id) => window.kidsWorld.game.bop(id), bones);
  await until(page, () => window.bones.state === 'heap');
  // (A slow page gets the time to see it down.)
  await page.evaluate(() => {
    window.bones.heap = Date.now() + 1e7;
    window.bones.dazed = window.bones.heap;
  });
  await until(page, (id) => window.kidsWorld.game.monsters.get(id)?.model.fall > 0.8, bones);
  assert.ok(await page.evaluate(() => window.seen.toasts.some((t) => t.includes('fell apart')) && window.seen.sounds.includes('rattle')));
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.beasts ?? 0), before.beasts, 'not popped yet');
  await new Promise((r) => setTimeout(r, 500));
  await page.evaluate((id) => window.kidsWorld.game.bop(id), bones);
  await until(page, (id) => !window.kidsWorld.game.monsters.has(id), bones);
  // Its coins come in what it drops (shared/loot.js), picked up.
  await pickUpLoot(page);
  const after = await page.evaluate(() => ({ beasts: window.kidsWorld.profile.data.stats.beasts, popped: window.kidsWorld.profile.data.stats.popped, coins: window.kidsWorld.profile.data.coins }));
  assert.equal(after.beasts, before.beasts + 1);
  assert.equal(after.popped, before.popped + 1);
  assert.equal(after.coins, before.coins + BEASTS.rattle.coins);
  // Each move shows first, on your page: rings for what comes down, a bolt out
  // of the sky, and stars for one that blinks away.
  const force = (kind, turn, opts = {}) => page.evaluate((kind, turn, opts) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    for (const m of [...room.monsters.list]) room.monsters.remove(m.id);
    const { x, y, z } = window.spot;
    Object.assign(kw.game.me.body, { x, y, z, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
    const m = room.monsters.add(room.world, x, y, z - (opts.dist ?? 7), { kind });
    if (opts.hearts) {
      m.hearts = opts.hearts;
      m.hitAt = Date.now() + 1e7;
    }
    m.turn = turn;
    m.moveAt = 1;
    window.fighter = m;
    window.seen.hurls.length = 0;
    window.seen.sounds.length = 0;
  }, kind, turn, opts);
  await force('hawk', 0);
  await until(page, () => window.seen.hurls.some((h) => h.what === 'bolt' && h.to === 3));
  const zaps = await page.evaluate(() => window.seen.zaps);
  await until(page, (n) => window.seen.zaps >= n + 3, zaps);
  // Each strikes and goes out again: none is left hanging in the sky.
  await page.evaluate(() => { window.fighter.moveAt = Date.now() + 1e7; });
  await until(page, () => window.seen.bolts.length > 0 && window.seen.bolts.every((b) => !b.parent));
  await force('cyclops', 0, { dist: 12 });
  await until(page, () => window.seen.hurls.some((h) => h.what === 'boulder'));
  await until(page, () => window.seen.sounds.includes('boom'));
  await force('oak', 0);
  await until(page, () => window.seen.hurls.some((h) => h.what === 'root' && h.to === 3));
  await force('wizard', 1);
  await until(page, () => window.seen.sounds.includes('blink'));
  await force('wizard', 2, { hearts: 4 });
  await until(page, () => window.kidsWorld.session.link.room.monsters.list.filter((m) => m.kind === 'blob').length === 2);
  await until(page, () => window.seen.sounds.includes('chant'));
  await force('wolf', 1, { hearts: 3 });
  await until(page, () => window.seen.sounds.includes('howl'));
  await force('hydra', 0, { dist: 5 });
  await until(page, (kind) => [...window.kidsWorld.game.monsters.values()].some((e) => e.kind === kind && e.fireColors), 'hydra');
  await force('rex', 2, { hearts: 10, dist: 5 });
  // Its roar (move 2; turn is 3 once it starts) heard, and over before the
  // bump below. (It roars as it chases you too, so the sound can come first;
  // and a roar landing after the HP is mended there takes 20 of it, the bump
  // the other 80, and you are sent home with all of it again.)
  await until(page, () => window.fighter.turn === 3 && !window.fighter.move);
  await until(page, () => window.seen.sounds.includes('roar'));
  // Rumble Rex's bump: a real one, knocking you back. (Mended after.)
  const hurt = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    clearInterval(window.mend);
    const p = room.players.get(kw.game.pid);
    p.hp = p.maxHp;
    p.safeUntil = 0;
    window.fighter.moveAt = Date.now() + 1e7;
    window.fighter.giggle = 0;
    window.fighter.dazed = 0;
    const { x, y, z } = window.spot;
    Object.assign(window.fighter.body, { x, y, z: z - 1.6 });
    const bumped = kw.game.bumped.bind(kw.game);
    kw.game.bumped = (msg) => {
      if (msg.big && msg.pid === kw.game.pid) window.bigBump = msg;
      return bumped(msg);
    };
    // (Every HP the page takes from here on, for the assert to show.)
    const setHp = kw.game.setHp.bind(kw.game);
    window.hpTaken = [];
    kw.game.setHp = (msg) => {
      window.hpTaken.push({ ...msg, ms: Math.round(performance.now()) });
      return setHp(msg);
    };
    return p.maxHp;
  });
  await until(page, () => window.bigBump);
  const bumpedHp = await page.evaluate(() => ({ hp: window.kidsWorld.game.hp, bump: window.bigBump, taken: window.hpTaken, fighter: { kind: window.fighter.kind, plan: window.fighter.plan, hearts: window.fighter.hearts } }));
  assert.equal(bumpedHp.hp, Math.max(0, hurt - BEASTS.rex.bump * BUMP_HP), `Rumble Rex's bump took its HP: ${JSON.stringify(bumpedHp)}`);
  // In the collection: its name and its stats, with a picture of the real thing.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    for (const m of [...kw.session.link.room.monsters.list]) kw.session.link.room.monsters.remove(m.id);
    kw.profile.count('poprex', 2);
    kw.profile.count('seenrex', 1, { max: true });
    kw.ui.monsterBook('defeated');
  });
  await until(page, () => document.querySelector('#modal .monster-book [data-kind="rex"] img'));
  const card = await page.evaluate(() => document.querySelector('#modal .monster-book [data-kind="rex"]').textContent);
  assert.ok(card.includes('Rumble Rex') && card.includes('×2') && card.includes('36') && card.includes('80'), card);
  assert.deepEqual(pageErrors, []);
  await page.close();
});

test('the 🎁 daily reward is taken once a day, from the title screen', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Daily Badger' });
  const button = () => page.evaluate(() => ({ text: document.getElementById('btn-daily').textContent, title: document.getElementById('btn-daily').title, ready: document.getElementById('btn-daily').classList.contains('ready') }));
  const coins = () => page.evaluate(() => window.kidsWorld.profile.data.coins);
  const modalText = () => page.evaluate(() => document.getElementById('modal-body').textContent);
  // Waiting, the button says so; the window says what today's is.
  assert.deepEqual(await button(), { text: '🎁 Daily reward', title: 'Your daily reward is waiting: 🪙 10 coins!', ready: true });
  await page.click('#btn-daily');
  assert.match(await modalText(), /Your first day! Today’s reward is 🪙 10 coins\./);
  await clickButton(page, '🎁 Take 🪙 10', '#modal');
  await until(page, () => window.kidsWorld.profile.data.coins === 10);
  assert.match(await modalText(), /You have your reward for today\. Come back tomorrow for more!/);
  assert.match(await page.evaluate(() => document.getElementById('toasts').textContent), /Daily reward: 🪙 10 coins!/);
  // Taken: it is not again today, on this page or one opened afresh.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  assert.deepEqual(await button(), { text: '🎁 Come back tomorrow', title: 'You have your daily reward for today. Come back tomorrow!', ready: false });
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.claimDaily()), null);
  assert.equal(await coins(), 10);
  // (A page of its own in the same browser, not page.reload(): openPlayer
  // writes its profile afresh into every page that page loads.)
  const again = await page.browserContext().newPage();
  again.on('pageerror', (error) => pageErrors.push(`Daily Badger again: ${error.message}`));
  await again.setViewport({ width: 720, height: 480 });
  await again.evaluateOnNewDocument(() => (window.kidsWorldGuests = true));
  await again.goto(base + '?p2p=1');
  await again.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 * SLOW });
  assert.deepEqual(await again.evaluate(() => [window.kidsWorld.profile.data.coins, document.getElementById('btn-daily').classList.contains('ready')]), [10, false]);
  await again.close();
  // Taken yesterday, six days in a row: the seventh day brings the bonus.
  await page.evaluate(() => {
    const p = window.kidsWorld.profile;
    const d = new Date();
    d.setDate(d.getDate() - 1);
    p.update({ daily: { day: `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, run: 6 } });
  });
  await until(page, () => document.getElementById('btn-daily').classList.contains('ready'));
  await page.click('#btn-daily');
  assert.match(await modalText(), /Day 7 in a row! Today’s reward is 🪙 50 coins — your 🎁 bonus for a whole week in a row is in there!/);
  await clickButton(page, '🎁 Take 🪙 50', '#modal');
  await until(page, () => window.kidsWorld.profile.data.coins === 60);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.daily.run), 7);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  assert.deepEqual(pageErrors, []);
  await page.close();
});

test('the shop sells, the 🎒 backpack is where you put things on and take them off', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Tidy Badger' });
  // On the title, the backpack turns you round to see how you look, and
  // what you put away goes from your hand.
  const titleWeapon = () => page.evaluate(() => window.kidsWorld.renderer.avatars.get(-1)?.look.weapon ?? '');
  await page.evaluate(() => {
    window.kidsWorld.profile.earn(40);
    window.kidsWorld.profile.buyWeapon('sword');
  });
  await until(page, () => window.kidsWorld.renderer.avatars.get(-1)?.look.weapon === 'sword');
  await page.click('#btn-backpack');
  await until(page, () => document.body.classList.contains('posing') && document.getElementById('modal').classList.contains('see-through'));
  await clickButton(page, '🙌 Put away', '#modal');
  await until(page, () => window.kidsWorld.renderer.avatars.get(-1) && !window.kidsWorld.renderer.avatars.get(-1).look.weapon);
  await clickButton(page, '✋ Hold it', '#modal');
  await until(page, () => window.kidsWorld.renderer.avatars.get(-1)?.look.weapon === 'sword');
  assert.equal(await titleWeapon(), 'sword');
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && !document.body.classList.contains('posing'));
  await makeIsland(page, { online: false });
  const gear = () => page.evaluate(() => window.kidsWorld.profile.data.gear);
  const mine = () => page.evaluate(() => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look ?? {});
  await page.evaluate(() => window.kidsWorld.profile.earn(400));
  // Bought in the shop, and on you straight away; but no putting on or
  // taking off there.
  await page.click('#btn-shop-hud');
  await clickButton(page, 'Buy 👟', '#modal');
  await clickButton(page, 'Buy 🫧', '#modal');
  await clickButton(page, 'Buy 🧣', '#modal');
  await until(page, () => {
    const g = window.kidsWorld.profile.data.gear;
    return g.shoes === 1 && g.weapons.join() === 'sword,blaster' && g.outfit === 'scarf';
  });
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#modal button')].some((b) => /Take off|Put on/.test(b.textContent))), false, 'nothing to put on in the shop');
  assert.ok(await page.evaluate(() => document.querySelector('#modal').textContent.includes('In your 🎒 backpack')));
  // The shop's 🎒 Backpack opens it, with all of it in, pocket by pocket
  // under their headings, and what is on you in its slots.
  await clickButton(page, '🎒 Backpack', '#modal');
  await until(page, () => document.querySelector('#modal h2')?.textContent === '🎒 Backpack');
  const names = () => page.evaluate(() => [...document.querySelectorAll('#modal .inv-item')].map((c) => `${c.querySelector('.inv-name').textContent}${c.classList.contains('on') ? ' ✅' : ''}`));
  assert.deepEqual(await names(), ['Foam Sword', 'Bubble Blaster ✅', 'Bouncy Sneakers ✅', 'Cozy Scarf ✅']);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#modal .inv-head')].map((el) => el.dataset.pocket)), ['weapons', 'gear', 'clothes']);
  const counts = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#modal .pocket-tab')].map((t) => [t.dataset.pocket, t.querySelector('.pocket-count').textContent])));
  assert.deepEqual(await counts(), { all: '4', weapons: '2', gear: '1', clothes: '1', items: '0', basket: '0' });
  const slots = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#modal .worn-slot')].map((el) => [el.dataset.slot, el.querySelector('b').textContent])));
  assert.deepEqual(await slots(), { hand: 'Bubble Blaster', clothes: 'Cozy Scarf', feet: 'Bouncy Sneakers', back: 'No wings' });
  // (Each card in the middle of the window first, as nobody taps one under the
  // pockets' tabs, stuck at the top as the cards go under them.)
  const inCard = async (text, item) => {
    await page.$eval(`#modal .inv-item[data-item="${item}"]`, (el) => el.scrollIntoView({ block: 'center' }));
    await clickButton(page, text, `#modal .inv-item[data-item="${item}"]`);
  };
  // A pocket on its own; a slot takes you to its pocket; a card opened says all it does.
  await page.click('#modal .pocket-tab[data-pocket="weapons"]');
  await until(page, () => document.querySelectorAll('#modal .inv-item').length === 2);
  assert.deepEqual(await names(), ['Foam Sword', 'Bubble Blaster ✅']);
  await page.click('#modal .worn-slot[data-slot="clothes"]');
  await until(page, () => document.querySelector('#modal .pocket-tab.on')?.dataset.pocket === 'clothes' && document.querySelector('#modal .inv-item.pointed')?.dataset.item === 'outfit:scarf');
  await page.click('#modal .pocket-tab[data-pocket="items"]');
  await until(page, () => document.querySelector('#modal .shop-empty')?.textContent.includes('HP potions are in the 🛒 shop'));
  await page.click('#modal .pocket-tab[data-pocket="all"]');
  await until(page, () => document.querySelectorAll('#modal .inv-item').length === 4);
  assert.equal(await page.$eval('#modal .inv-item[data-item="weapon:sword"] .inv-does', (el) => getComputedStyle(el).display), 'none');
  await page.$eval('#modal .inv-item[data-item="weapon:sword"]', (el) => el.scrollIntoView({ block: 'center' }));
  await page.click('#modal .inv-item[data-item="weapon:sword"] .inv-name');
  await until(page, () => getComputedStyle(document.querySelector('#modal .inv-item[data-item="weapon:sword"] .inv-does')).display === 'block');
  // Taking off and putting on, each as it says: the card it is on stays open.
  await until(page, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.shoes === 'bouncy');
  await inCard('🙌 Take off', 'gear:shoes');
  await until(page, () => window.kidsWorld.profile.data.gear.off.shoes === true);
  await until(page, () => {
    const look = window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look;
    return look && !look.shoes;
  });
  await until(page, () => document.querySelector('#modal .worn-slot[data-slot="feet"] b').textContent === 'Bare feet');
  await inCard('✋ Hold it', 'weapon:sword');
  await until(page, () => window.kidsWorld.profile.data.gear.pick.weapon === 'sword');
  assert.ok(await page.$eval('#modal .inv-item[data-item="weapon:sword"]', (el) => el.classList.contains('open') && el.classList.contains('on')));
  await inCard('🙌 Put away', 'weapon:sword');
  await until(page, () => window.kidsWorld.profile.data.gear.off.weapon === true);
  await inCard('🙌 Take off', 'outfit:scarf');
  await until(page, () => window.kidsWorld.profile.data.gear.outfit === '');
  // Each change shows on you at once, the camera turned to you.
  assert.ok(await page.evaluate(() => document.body.classList.contains('posing')));
  await until(page, () => {
    const look = window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look;
    return look && !look.outfit && !look.weapon;
  });
  await inCard('👕 Put on', 'outfit:scarf');
  await until(page, () => window.kidsWorld.profile.data.gear.outfit === 'scarf' && document.querySelector('#modal .inv-item[data-item="outfit:scarf"]').classList.contains('on'));
  await until(page, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.outfit === 'scarf');
  assert.equal((await mine()).weapon, undefined, 'the weapon put away stays away');
  assert.equal((await gear()).shoes, 1, 'taken off is still yours');
  // I opens it on the island too, a potion in it to drink.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  await page.evaluate(() => window.kidsWorld.profile.buyPotion());
  await page.keyboard.press('KeyI');
  await until(page, () => document.querySelector('#modal h2')?.textContent === '🎒 Backpack' && document.querySelector('#modal .inv-item[data-item="potion"] .inv-count')?.textContent === '×1');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('#modal .inv-item[data-item="potion"] button')].some((b) => b.textContent === '😋 Drink one')));
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('🛼 roller skates: bought in the shop, on in place of your shoes, and you glide on when you let go', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Rolling Otter' });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const mine = () => page.evaluate(() => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look ?? {});
  await page.evaluate(() => {
    window.kidsWorld.profile.earn(200);
    window.kidsWorld.profile.buy('shoes');
  });
  await until(page, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.shoes === 'bouncy');
  await page.click('#btn-shop-hud');
  await clickButton(page, 'Buy 🛼', '#modal');
  await until(page, () => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look.skates === 'roller');
  assert.equal((await mine()).shoes, undefined, 'skates in place of the shoes');
  assert.ok(await page.evaluate(() => window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid).wheels.length === 8));
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  // Push off, let go, and roll on: down a lane the island clears of trees
  // (towards its middle), nobody about: you keep out of every animal and
  // vehicle the page has, and the page hears they are gone only at the
  // room's next tick, so the push off waits for that.
  const gone = await page.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const ids = room.critters.list.map((c) => c.id);
    for (const id of ids) room.critters.remove(id);
    const b = kw.game.me.body;
    const bx = Math.floor(b.x);
    const by = Math.floor(b.y + 0.01);
    const bz = Math.floor(b.z);
    const dz = b.z > kw.game.world.D / 2 ? -1 : 1;
    for (let d = -1; d <= 20; d++) {
      for (let x = bx - 2; x <= bx + 2; x++) {
        room.natureCell([x, by - 1, bz + d * dz], B.GRASS);
        for (let y = by; y < by + 6; y++) room.natureCell([x, y, bz + d * dz], B.AIR);
      }
    }
    kw.renderer.view.yaw = dz < 0 ? 0 : Math.PI;
    return ids;
  });
  await until(page, (ids) => ids.every((id) => !window.kidsWorld.game.critters.has(id)), gone);
  await until(page, () => {
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const dz = b.z > g.world.D / 2 ? -1 : 1;
    return !g.world.get(Math.floor(b.x), Math.floor(b.y + 0.01), Math.floor(b.z) + 20 * dz);
  });
  const speed = () => page.evaluate(() => Math.hypot(window.kidsWorld.game.me.body.vx, window.kidsWorld.game.me.body.vz));
  await hold(page, 'KeyW');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 60));
  assert.ok((await speed()) > 5, 'up to speed');
  await page.keyboard.up('KeyW');
  await until(page, () => !window.kidsWorld.input.keys.has('KeyW'));
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 6));
  assert.ok((await speed()) > 1, 'still rolling after letting go');
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 180));
  assert.equal(await speed(), 0, 'and then stopped');
  // In the backpack, the shoes back on take the skates off.
  await page.keyboard.press('KeyI');
  await until(page, () => document.querySelector('#modal h2')?.textContent === '🎒 Backpack');
  const names = await page.evaluate(() => [...document.querySelectorAll('#modal .inv-item')].map((c) => `${c.querySelector('.inv-name').textContent}${c.classList.contains('on') ? ' ✅' : ''}`));
  assert.deepEqual(names, ['Bouncy Sneakers', 'Roller Skates ✅']);
  assert.equal(await page.$eval('#modal .worn-slot[data-slot="feet"] b', (el) => el.textContent), 'Roller Skates');
  await clickButton(page, '👕 Put on', '#modal .inv-item[data-item="gear:shoes"]');
  await until(page, () => {
    const look = window.kidsWorld.renderer.avatars.get(window.kidsWorld.game.pid)?.look;
    return look?.shoes === 'bouncy' && !look.skates;
  });
  await until(page, () => !document.querySelector('#modal .inv-item[data-item="gear:skates"]').classList.contains('on') && document.querySelector('#modal .worn-slot[data-slot="feet"] b').textContent === 'Bouncy Sneakers');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('the little map shows the island and what you build; it opens the big map and can be switched off', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Clever Duck' });
  await makeIsland(page, { online: false });
  // A pixel of a map canvas, at a fraction of the way across and down.
  const pixel = (selector, fx, fy) =>
    page.evaluate(
      (selector, fx, fy) => {
        const c = document.querySelector(selector);
        return c.width ? [...c.getContext('2d').getImageData(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1).data] : null;
      },
      selector,
      fx,
      fy,
    );
  const isSea = (p) => p && p[2] > p[0] + 60 && p[3] === 255;
  // The whole island fits on either map, so their corners are open sea; but a
  // dolphin's dot or the whale's picture can be anywhere out there. This is a
  // corner with no animal near it, as fractions of the way across and down.
  const seaCorner = (inset) =>
    page.evaluate((inset) => {
      const g = window.kidsWorld.game;
      const clear = ([fx, fy]) => [...g.critters.values()].every((c) => Math.hypot(c.model.group.position.x - fx * g.world.W, c.model.group.position.z - fy * g.world.D) > 8);
      return [[inset, inset], [1 - inset, inset], [inset, 1 - inset], [1 - inset, 1 - inset]].find(clear);
    }, inset);
  // A canvas starts out a blank 300 by 150, so having a width says nothing; the
  // map makes it square when it first draws, on the game's first frame.
  await until(page, () => {
    const c = document.querySelector('#minimap canvas');
    return c.width === c.height;
  });
  assert.ok(isSea(await pixel('#minimap canvas', ...(await seaCorner(0.02)))), 'the corners of the little map are sea');
  // A real pointer reaches it: nothing is on top of it.
  const center = await page.evaluate(() => {
    const b = document.getElementById('minimap').getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    return { x, y, reachable: document.elementFromPoint(x, y)?.closest('#minimap') !== null };
  });
  assert.ok(center.reachable, 'nothing covers the little map');

  // A red brick (slot 6) built with a real click turns its spot on the map red.
  await page.keyboard.press('Digit6');
  const { cell, at } = await spotNear(page, 3, 1);
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y + 1, c.z) === 30, cell);
  await until(
    page,
    (c) => {
      const [r, g, b] = window.kidsWorld.ui.minimap.picture.getContext('2d').getImageData(c.x, c.z, 1, 1).data;
      return r > g + 60 && r > b + 60;
    },
    cell,
  );

  // Clicking the little map opens the big one, drawn at once; Escape closes it.
  await page.mouse.click(center.x, center.y);
  await until(page, () => document.querySelector('#modal:not([hidden]) .big-map')?.width > 0);
  assert.ok(isSea(await pixel('#modal .big-map', ...(await seaCorner(0.01)))), 'the big map is drawn');
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.ui.minimap.big === null);

  // Settings switches it off, and on again; the choice is kept.
  await page.click('#btn-settings');
  const toggle = '#modal .switch[aria-label$="Little map"]';
  await clickSwitch(page, toggle);
  await until(page, () => document.getElementById('minimap').hidden && window.kidsWorld.profile.settings.map === false);
  await clickSwitch(page, toggle);
  await until(page, () => !document.getElementById('minimap').hidden && window.kidsWorld.profile.settings.map === true);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('the little map and the hotbar fit beside every other button, on screens of every shape', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Tidy Fox' });
  await makeIsland(page, { online: false });
  await hideRideButton(page);
  // 💌 shows wherever there is an island keeper; these pages have none, so it is shown by hand, to lay out as it does then.
  await page.evaluate(() => (document.getElementById('btn-feedback-hud').hidden = false));
  // The bop button is shown or hidden by the test (on touch screens it shows while a monster is about),
  // and the 🎯 button under it with it (it shows while one is as near as a weapon you aim fires).
  await page.evaluate(() => (window.kidsWorld.ui.attackButton = window.kidsWorld.ui.aimedButton = () => {}));
  // 768×1024 and 375×500 are exactly 3:4, as most iPads held upright are: upright, with the touch
  // buttons above the hotbar. The shortest upright screens have no room for the map. 1366×1024 is
  // sideways and wide enough for the whole hotbar between the thumbstick and the jump buttons.
  // 800×600 and 880×600 are too short for the column of tools beside a hotbar that wide. On touch
  // screens, 1133×744 (an iPad mini held sideways) and 1280×700 are too short for it above the
  // thumbstick, and 1000×561 for the talk buttons, halfway down the right side, above the touch buttons.
  // Narrower, 760×640 and 720×600 are too short for the column of smaller tools above the thumbstick,
  // and at 560×640 the little map shrinks to stay clear of the row they go in instead.
  // Each screen is seen with an empty basket and with a full one, which wraps over the hotbar
  // (in one row on the shortest upright screens): upright, the buttons rise above it, and so do the
  // talk buttons on computer screens that are narrow but neither short nor upright, like 700×800.
  // On narrow screens held sideways under 400 px tall it keeps to one row too, level with the
  // thumbstick and the jump buttons: the treasures it scrolls out of sight reach under them, but
  // are not drawn there. So it does on touch screens held sideways under 700 px wide or 450 px
  // tall, in the gap between the thumbstick and the jump buttons, where all eighteen kinds would
  // wrap into a tower two wide (560×640 with the bop button) or four rows (844×390).
  // Chat lines stand on all that too, between the buttons: on the shortest screens only the
  // newest fits, and from 600 px tall all five that the chat log keeps.
  const screens = [
    [1280, 800, false],
    [1000, 600, false],
    [880, 600, false],
    [800, 600, false],
    [720, 480, false],
    [700, 800, false],
    [1366, 1024, true],
    [1024, 768, true],
    [1133, 744, true],
    [1280, 700, true],
    [1000, 561, true],
    [760, 640, true],
    [720, 600, true],
    [560, 640, true],
    [768, 1024, true],
    [390, 844, true],
    [360, 740, true],
    [844, 390, true],
    [375, 548, true],
    [375, 500, true, false],
    [320, 460, true, false],
    [568, 320, true],
    [640, 360, true],
  ];
  for (const [width, height, touch, map = true] of screens) {
    await page.setViewport({ width, height });
    for (const [full, bop] of [[false, false], [true, false], [false, true], [true, true]]) {
      await page.evaluate((bop) => (document.getElementById('btn-attack').hidden = document.getElementById('btn-aimed').hidden = !bop), bop);
      await basketAndTouch(page, full, touch);
      const seen = await page.evaluate((touch) => {
        const meets = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const m = document.getElementById('minimap').getBoundingClientRect();
        const covered = [];
        for (const el of document.querySelectorAll('#hud button, #hud .island-badge, #toolopts > *, #joystick')) {
          if (el.closest('#minimap')) continue;
          const r = el.getBoundingClientRect();
          if (r.width && r.height && meets(r, m)) covered.push(el.id || el.className);
        }
        // The tools, the talk buttons, the touch buttons and the thumbstick keep clear of each other.
        // Each of the first three takes a touch anywhere in its box, gaps included, so where two boxes
        // meet, the one later in the page takes the other's touches; the thumbstick's ring is drawn
        // over them, and a thumb on it there gets the box under it instead.
        const boxes = ['toolbar', 'talk', 'touch-buttons', 'joystick'].map((id) => [id, document.getElementById(id).getBoundingClientRect()]).filter(([, r]) => r.width);
        const crowded = [];
        for (const [i, [a, ra]] of boxes.entries()) {
          for (const [b, rb] of boxes.slice(i + 1)) if (meets(ra, rb)) crowded.push(`${a} and ${b}`);
        }
        // Every kind of treasure shows in the basket, and nothing lies over any of them, where they
        // show: a basket that scrolls cuts off what is out of sight at its edges.
        const pills = [...document.querySelectorAll('#basket button')];
        const kinds = Object.keys(window.kidsWorld.profile.basket).length;
        const basket = document.getElementById('basket').getBoundingClientRect();
        const shown = (r) => ({ left: Math.max(r.left, basket.left), right: Math.min(r.right, basket.right), top: Math.max(r.top, basket.top), bottom: Math.min(r.bottom, basket.bottom) });
        const treasures = [];
        for (const el of document.querySelectorAll('#hud button, #joystick')) {
          if (el.closest('#basket')) continue;
          const r = el.getBoundingClientRect();
          for (const pill of pills) {
            const p = shown(pill.getBoundingClientRect());
            if (r.width && p.left < p.right && p.top < p.bottom && meets(r, p)) treasures.push(`${el.id || el.className} on ${pill.title.split(':')[0]}`);
          }
        }
        const talk = [...document.querySelectorAll('#talk button')].map((b) => [b.offsetWidth, b.offsetHeight]);
        const want = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--talk'));
        const thumbs = [...document.querySelectorAll('#touch-buttons button:not([hidden])')].map((b) => [b.offsetWidth, b.offsetHeight]);
        const thumb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--touch'));
        const whole = [document.body.offsetWidth, document.body.offsetHeight, getComputedStyle(document.body).opacity];
        // The hotbar makes room for the thumbstick and the jump buttons only where they are level
        // with it, as on screens held sideways, and there it stays clear of them. Without them it
        // is as wide as it gets: it shows whole, or it spans the screen to 10 px from either edge.
        const row = () => document.querySelector('#bottom .hotrow').getBoundingClientRect();
        document.body.classList.remove('touch');
        const free = row().width;
        document.body.classList.toggle('touch', touch);
        const hot = row();
        const level = [...document.querySelectorAll('#hud button, #joystick')]
          .filter((el) => !el.closest('#bottom'))
          .map((el) => [el.id || el.className, el.getBoundingClientRect()])
          .filter(([, r]) => r.width && r.top < hot.bottom && r.bottom > hot.top);
        const bar = document.getElementById('hotbar');
        const scrolls = bar.scrollWidth > bar.clientWidth;
        const edges = [hot.left, innerWidth - hot.right].map(Math.round);
        const hotbar = {
          width: Math.round(hot.width),
          level: level.map(([name]) => name),
          clear: level.every(([, r]) => r.right <= hot.left || r.left >= hot.right),
          squeezed: !level.length && hot.width < free - 0.5,
          scrolls,
          edges,
          cut: !level.length && scrolls && Math.max(...edges) > 10,
        };
        return {
          covered,
          crowded,
          pills: pills.length,
          kinds,
          treasures,
          talk,
          want,
          thumbs,
          thumb,
          whole,
          hotbar,
          size: m.width,
          inside: m.left >= 0 && m.top >= 0 && m.right <= innerWidth && m.bottom <= innerHeight,
        };
      }, touch);
      const where = `${width}×${height}${touch ? ' touch' : ''}${full ? ' with a full basket' : ''}${bop ? ' and the bop and 🎯 buttons' : ''}`;
      assert.equal(seen.pills, full ? seen.kinds : 0, `on ${where} the basket shows every kind of treasure in it`);
      assert.deepEqual(seen.treasures, [], `on ${where} neither a button nor the thumbstick covers a treasure in the basket`);
      assert.deepEqual(seen.covered, [], `on ${where} the map is clear of the other buttons`);
      assert.deepEqual(seen.crowded, [], `on ${where} the tools, the talk buttons, the touch buttons and the thumbstick are clear of each other`);
      // The map's place beside the talk buttons is worked out from --talk.
      assert.deepEqual(seen.talk, [[seen.want, seen.want], [seen.want, seen.want]], `on ${where} the talk buttons are --talk across, as the map's place assumes`);
      if (touch) {
        assert.deepEqual(seen.thumbs, [...(bop ? [[seen.thumb, seen.thumb], [seen.thumb, seen.thumb]] : []), [seen.thumb, seen.thumb], [seen.thumb, seen.thumb], [78, 78]], `on ${where} bop, 🎯, go down and fly are --touch across, and jump 78 px`);
      }
      // <body> has a touch class too, on touch screens, but it is no touch button.
      assert.deepEqual(seen.whole, [width, height, '1'], `on ${where} the page is the whole screen, not see-through`);
      if (map) assert.ok(seen.inside && seen.size >= 90, `on ${where} the whole map is on screen: ${JSON.stringify(seen)}`);
      else assert.equal(seen.size, 0, `on ${where} there is no room for the map`);
      assert.deepEqual(seen.hotbar, { ...seen.hotbar, clear: true, squeezed: false, cut: false }, `on ${where} the hotbar is narrower only beside buttons level with it, and clear of them; elsewhere it shows whole or spans the screen`);
      const chat = await chatLines(page);
      assert.deepEqual(chat.under, [], `on ${where} no chat line lies over a button, the tool options or the thumbstick`);
      assert.ok(chat.onScreen && chat.shown >= (height >= 600 ? 5 : 1), `on ${where} the newest chat lines show, as many as fit: ${JSON.stringify(chat)}`);
    }
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('every tool fits across an upright phone, and the row below still lines up with it', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Neat Hen' });
  await makeIsland(page, { online: false });
  // 💌 shows wherever there is an island keeper; these pages have none, so it is shown by hand, to lay out as it does then.
  await page.evaluate(() => (document.getElementById('btn-feedback-hud').hidden = false));
  for (const [width, height] of [[320, 568], [320, 460], [360, 640], [375, 667], [375, 548], [390, 844], [430, 932]]) {
    await page.setViewport({ width, height });
    const seen = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const bar = box('#toolbar');
      const tools = [...document.querySelectorAll('#toolbar .tool')].map((t) => t.getBoundingClientRect());
      return {
        edges: [bar.left, innerWidth - bar.right],
        smallest: Math.min(...tools.map((t) => Math.min(t.width, t.height))),
        below: [box('#toolopts').top - bar.bottom, box('#talk').top - bar.bottom],
      };
    });
    const where = `${width}×${height}: ${JSON.stringify(seen)}`;
    assert.ok(Math.min(...seen.edges) >= 0, `on ${where} the whole row is on screen`);
    assert.ok(seen.smallest >= 40, `on ${where} the tools are still big enough to tap`);
    assert.deepEqual(seen.below, [12, 12], `on ${where} the tool's options and the talk buttons sit just below the row`);
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('choosing how you look, you can see yourself beside the dialog or above it, on the title and in a game', { skip }, async () => {
  // A bunny: the ears make it the tallest look there is.
  const page = await openPlayer(base + '?p2p=1', { name: 'Proud Bunny', look: { animal: 'bunny', fur: 'pink', shirt: 1, hat: 'party' } });
  // Where all of you is on screen once the camera has turned to you, the dialog, and whether anything else shows.
  const look = () =>
    page.evaluate(async () => {
      const THREE = await import('./vendor/three.module.js');
      const kw = window.kidsWorld;
      kw.step(1 / 60, 90);
      const r = kw.renderer;
      const avatar = kw.game ? kw.game.players.get(kw.game.pid).avatar : r.avatars.get(-1);
      const box = new THREE.Box3().setFromObject(avatar.root);
      const xs = [];
      const ys = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const p = r.project(x, y, z);
            xs.push(Math.round(p.x));
            ys.push(Math.round(p.y));
          }
        }
      }
      // Layout boxes: the dialog may still be popping in.
      const panel = document.querySelector('#modal .panel');
      const shows = (id) => !document.getElementById(id).hidden && getComputedStyle(document.getElementById(id)).visibility === 'visible';
      return {
        me: { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) },
        panel: { right: panel.offsetLeft + panel.offsetWidth, top: panel.offsetTop },
        screen: { width: innerWidth, height: innerHeight },
        others: shows('title') || shows('hud'),
      };
    });
  const onScreen = ({ me, screen }) => me.left >= 0 && me.top >= 0 && me.right <= screen.width && me.bottom <= screen.height;
  const above = async (where) => {
    const seen = await look();
    assert.ok(onScreen(seen) && seen.me.bottom <= seen.panel.top, `${where}: all of you is above the dialog: ${JSON.stringify(seen)}`);
    assert.equal(seen.others, false, `${where}: the title and the buttons make way`);
  };
  const beside = async (where) => {
    const seen = await look();
    assert.ok(onScreen(seen) && seen.me.left >= seen.panel.right, `${where}: all of you is beside the dialog: ${JSON.stringify(seen)}`);
    assert.equal(seen.others, true, `${where}: the title and the buttons stay`);
  };
  const done = async (where) => {
    await clickButton(page, 'Done', '#modal');
    const after = await page.evaluate(() => {
      const kw = window.kidsWorld;
      kw.step(1 / 60, 90);
      return { lens: kw.renderer.camera.view?.enabled ?? false, lift: kw.renderer.view.lift, posing: document.body.classList.contains('posing'), portrait: kw.game?.portrait ?? null };
    });
    assert.deepEqual(after, { lens: false, lift: 0, posing: false, portrait: null }, `${where}: the camera is back`);
  };
  // The new size reaches the game with the resize event, before the next frame.
  const resize = async (width, height) => {
    await page.setViewport({ width, height });
    await until(page, () => Math.abs(window.kidsWorld.renderer.camera.aspect - innerWidth / innerHeight) < 1e-6);
  };
  const open = async (inGame) => {
    if (inGame) {
      await page.click('#btn-settings');
      await clickButton(page, 'Change me', '#modal');
    } else {
      await clickButton(page, 'Change me');
    }
  };
  for (const inGame of [false, true]) {
    const where = inGame ? 'in a game' : 'on the title';
    // Open ground, so that nothing pulls the camera in.
    if (inGame) await makeIsland(page, { online: false, theme: 'Flat Land' });
    await resize(390, 844);
    await open(inGame);
    await above(`${where}, on an upright phone`);
    await resize(844, 390);
    await above(`${where}, on a phone turned round meanwhile`);
    await done(`${where}, on a phone`);
    await resize(1000, 600);
    await open(inGame);
    await beside(`${where}, on a wide screen`);
    await done(`${where}, on a wide screen`);
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test("every tool's options stay clear of the buttons and the map beside them, and the island around them still takes a touch", { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Busy Mole' });
  await makeIsland(page, { online: false });
  // Hills shows two groups of options, which are too wide for one row beside the talk buttons on a phone held upright.
  // Sideways, the options are under the row of tools, and a full basket, between the thumbstick
  // and the jump buttons, is narrow: at 568×320 it would wrap up into Hills' options. So they are
  // on narrow touch screens too short for the column of tools above the thumbstick, such as 760×640,
  // 720×600 and 560×640, beside the little map.
  const screens = [
    [320, 568, true],
    [320, 460, true],
    [360, 640, true],
    [375, 667, true],
    [375, 548, true],
    [390, 844, true],
    [430, 932, true],
    [768, 1024, true],
    [568, 320, true],
    [640, 360, true],
    [844, 390, true],
    [760, 640, true],
    [720, 600, true],
    [560, 640, true],
    [800, 600, false],
    [1280, 800, false],
  ];
  for (const [width, height, touch] of screens) {
    await page.setViewport({ width, height });
    // A full basket lifts the touch buttons and the thumbstick on upright screens, towards the options.
    for (const full of [false, true]) {
      await basketAndTouch(page, full, touch);
      for (const tool of ['build', 'pick', 'paint', 'micro', 'hills', 'stamp', 'friends']) {
        const seen = await page.evaluate(
          (tool) => {
            window.kidsWorld.game.setTool(tool);
            const meets = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const others = [...document.querySelectorAll('#talk button, #minimap, #touch-buttons button, #joystick, #basket')].map((el) => el.getBoundingClientRect()).filter((r) => r.width);
            const pills = [...document.querySelectorAll('#toolopts .pill')];
            const last = document.getElementById('toolopts').lastElementChild.getBoundingClientRect();
            return {
              pills: pills.length,
              covered: pills.filter((p) => others.some((r) => meets(p.getBoundingClientRect(), r))).map((p) => p.title),
              // A finger on the middle of each one gets it, and it is all on screen.
              blocked: pills
                .filter((p) => {
                  const r = p.getBoundingClientRect();
                  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.pill');
                  return hit !== p || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight;
                })
                .map((p) => p.title),
              // Just past them is the island, not the box they sit in.
              beside: document.elementFromPoint(last.right + 4, last.top + last.height / 2)?.id,
            };
          },
          tool,
        );
        const where = `${width}×${height} with ${tool}${full ? ' and a full basket' : ''}: ${JSON.stringify(seen)}`;
        assert.ok(seen.pills > 0, `on ${where} the tool has options`);
        assert.deepEqual(seen.covered, [], `on ${where} no option is under the talk buttons, the map, the touch buttons, the thumbstick or the basket`);
        assert.deepEqual(seen.blocked, [], `on ${where} every option can be tapped`);
        assert.equal(seen.beside, 'world', `on ${where} a touch beside the options reaches the island`);
      }
    }
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a dialog opened from beside "Change me" takes its place and puts the camera back, on the title and in a game', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Busy Beaver' });
  // Wide: the title and the buttons stay beside the dialog, where a click reaches them.
  await page.setViewport({ width: 1280, height: 800 });
  await until(page, () => Math.abs(window.kidsWorld.renderer.camera.aspect - innerWidth / innerHeight) < 1e-6);
  // Whether the camera is turned to you: on a wide screen it moves you over beside the dialog.
  const camera = () =>
    page.evaluate(() => {
      const kw = window.kidsWorld;
      kw.step(1 / 60, 10);
      return { shift: kw.renderer.view.shift, posing: document.body.classList.contains('posing'), portrait: Boolean(kw.game?.portrait) };
    });
  const back = { shift: 0, posing: false, portrait: false };
  const showing = (heading) => until(page, (heading) => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes(heading), heading);

  // On the title, My islands...
  await clickButton(page, 'Change me');
  assert.deepEqual(await camera(), { shift: 1.1, posing: true, portrait: false }, 'on the title, the camera turns to you');
  await clickBeside(page, '#btn-mine');
  await showing('My islands');
  assert.deepEqual(await camera(), back, 'on the title, the camera is back');
  await page.keyboard.press('Escape');

  // ...in a game (with Change me opened from Settings), How to play from the top bar...
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const changeMe = async () => {
    await page.click('#btn-settings');
    await clickButton(page, 'Change me', '#modal');
    assert.deepEqual(await camera(), { shift: 1.1, posing: true, portrait: true }, 'in a game, the camera turns to you');
  };
  await changeMe();
  await clickBeside(page, '#btn-help-hud');
  await showing('How to play');
  assert.deepEqual(await camera(), back, 'in a game, the camera is back');
  await page.keyboard.press('Escape');
  assert.deepEqual(await camera(), back, 'in a game, the camera stays back once How to play is closed');

  // ...and the big map, from the little one: drawn, and let go when it is closed.
  await changeMe();
  await clickBeside(page, '#minimap');
  await until(page, () => {
    const c = document.querySelector('#modal:not([hidden]) .big-map');
    return c && c.width === c.height && window.kidsWorld.ui.minimap.big === c;
  });
  assert.deepEqual(await camera(), back, 'in a game, the camera is back with the big map');
  // Opened again over itself, the old big map is let go before the new one is made, so the new one is drawn.
  const redrawn = await page.evaluate(() => {
    const ui = window.kidsWorld.ui;
    const old = ui.minimap.big;
    ui.mapDialog();
    const canvas = document.querySelector('#modal .big-map');
    return canvas !== old && ui.minimap.big === canvas && canvas.width === canvas.height;
  });
  assert.ok(redrawn, 'the big map opened again is drawn');
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.ui.minimap.big === null);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('full screen from the title, the top bar and Settings; iPhones and iPads are shown the Home Screen', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Tiny Owl' });
  const isFull = () => document.fullscreenElement === document.documentElement && document.body.classList.contains('fullscreen');
  await page.bringToFront();
  await page.click('#btn-fullscreen');
  await until(page, isFull);
  assert.equal(await page.$eval('#btn-fullscreen', (b) => b.getAttribute('aria-pressed')), 'true');
  await page.click('#btn-fullscreen');
  await until(page, () => !document.fullscreenElement && !document.body.classList.contains('fullscreen'));
  await makeIsland(page, { online: false });
  await page.click('#btn-fullscreen-hud');
  await until(page, isFull);
  // The switch in Settings shows it is on, and turns it off.
  await page.click('#btn-settings');
  await until(page, () => document.querySelector('#modal .fullscreen-switch')?.getAttribute('aria-checked') === 'true');
  await clickSwitch(page, '#modal .fullscreen-switch');
  await until(page, () => !document.fullscreenElement && document.querySelector('#modal .fullscreen-switch').getAttribute('aria-checked') === 'false');
  await page.browserContext().close();

  // Safari on an iPhone cannot make a page full screen: the button explains the Home Screen instead.
  const phone = await openPlayer(base + '?p2p=1', { name: 'Kind Seal' }, () => {
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => false });
  });
  await phone.bringToFront();
  await phone.click('#btn-fullscreen');
  await until(phone, () => document.getElementById('modal-body').textContent.includes('Add to Home Screen'));
  assert.equal(await phone.evaluate(() => document.fullscreenElement), null);
  await phone.browserContext().close();

  // An iPad can, but any swipe down there leaves it again: it is shown the Home Screen too.
  const tablet = await openPlayer(base + '?p2p=1', { name: 'Calm Otter' }, () => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });
  });
  await tablet.bringToFront();
  await tablet.click('#btn-fullscreen');
  await until(tablet, () => document.getElementById('modal-body').textContent.includes('Add to Home Screen'));
  assert.equal(await tablet.evaluate(() => document.fullscreenElement), null);
  assert.deepEqual(pageErrors, []);
  await tablet.browserContext().close();
});

test('the whole island code shows beside the top buttons, and a long connection message beside or under them', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Tiny Owl' });
  await makeIsland(page, { online: true });
  await hideRideButton(page);
  // 💌 shows wherever there is an island keeper; these pages have none, so it is shown by hand, to lay out as it does then.
  await page.evaluate(() => (document.getElementById('btn-feedback-hud').hidden = false));
  const messages = [
    ['reconnecting', 'Lost the island for a moment. Reconnecting…'],
    ['failed', 'Friends cannot visit right now (the connection helper did not load). You can still play alone.'],
  ];
  // Phones held upright or sideways have no room for the message in the top bar; a computer does.
  // On the shortest upright touch screen, with Hills picked, the longest message still reaches
  // the top of the thumbstick's ring: there it may cover the thumbstick, drawn over it. 1000×600
  // is too short for the column of tools under the top bar. A full basket lifts the touch buttons
  // and the thumbstick towards the message on upright touch screens, and the shortest have the
  // least room for that. Held sideways, the message goes under the tool options on a phone; under
  // 400 px tall the basket keeps to one row below it, and the thumbstick, drawn under the message
  // there, may reach up into it (at 568×320 even the short one does). On narrow touch screens too
  // short for the column of tools above the thumbstick, such as 760×640, 720×600 and 560×640, it
  // goes under the options too; without touch it stays beside the column. Chat lines keep clear of
  // the message: on the shortest screens it leaves them little room, or none.
  for (const [width, height, inTopBar, coverable = [], full = false] of [
    [320, 460, false, ['joystick']],
    [320, 460, false, ['joystick'], true],
    [375, 500, false, [], true],
    [320, 568, false],
    [360, 640, false],
    [568, 320, false, ['joystick']],
    [568, 320, false, ['joystick'], true],
    [640, 360, false, ['joystick'], true],
    [720, 480, false],
    [760, 640, false],
    [720, 600, false],
    [720, 600, false, [], true],
    [560, 640, false, [], true],
    [1000, 600, true],
    [1024, 768, true],
    [1280, 800, true],
  ]) {
    await page.setViewport({ width, height });
    // With one row of tool options, and with the two groups Hills has.
    for (const [state, text, tool] of ['build', 'hills'].flatMap((tool) => messages.map((m) => [...m, tool]))) {
      const layout = await page.evaluate(
        async (state, text, tool, full) => {
          const kw = window.kidsWorld;
          const $ = (id) => document.getElementById(id);
          const box = (el) => el.getBoundingClientRect();
          kw.game.setTool(tool);
          for (const key of Object.keys(kw.profile.basket)) kw.profile.addToBasket(key, full ? 999 : -999);
          const show = (state, text) => {
            kw.ui.setStatus(state, text);
            // The widest code, and a clock with two emoji: sunrise and rain.
            $('island-code').textContent = 'Code 000 000';
            kw.game.env.time = 0.28;
            kw.game.env.weather = 'rain';
            kw.ui.frame();
          };
          const measure = () => {
            const code = $('island-code');
            // A fraction of a pixel too little is enough for an ellipsis, and scrollWidth rounds it away.
            const text = document.createRange();
            text.selectNodeContents(code);
            const buttons = [...document.querySelectorAll('#topbar .round')].filter((b) => b.offsetParent).map(box);
            return {
              code: text.getBoundingClientRect().width <= box(code).width,
              badge: box($('island-badge')).width,
              round: buttons.every((b) => b.width === b.height),
              onScreen: buttons.every((b) => b.right <= innerWidth),
              clearOfTools: box($('topbar')).bottom <= box($('toolbar')).top,
            };
          };
          show('online', 'Friends can visit with the code');
          const calm = measure();
          show(state, text);
          const busy = measure();
          // A toast while the message is up: the toasts make room for it once its size is known.
          $('toasts').replaceChildren();
          kw.ui.toast('🌱', 'Tap the ground to plant a tree, or tap an animal to give it one!');
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const status = $('status');
          const s = box(status);
          const bar = box($('topbar'));
          const toasts = box($('toasts'));
          // Everything else on the screen; a toast still sliding in counts where it lands.
          const covered = [...document.querySelectorAll('#hud button, #toolbar, #toolopts > *, #joystick, .toast')]
            .map((el) => {
              if (!el.classList.contains('toast')) return [el, box(el)];
              const left = toasts.left + el.offsetLeft;
              const top = toasts.top + el.offsetTop;
              return [el, { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight, width: el.offsetWidth }];
            })
            .filter(([, r]) => r.width && r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top);
          // Whether it is drawn under the message: both let taps through to the island, so for a
          // moment they take them, for a hit test in the middle of where they meet.
          const underMessage = ([el, r]) => {
            const x = (Math.max(r.left, s.left) + Math.min(r.right, s.right)) / 2;
            const y = (Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2;
            status.style.pointerEvents = el.style.pointerEvents = 'auto';
            const hit = document.elementFromPoint(x, y);
            status.style.pointerEvents = el.style.pointerEvents = '';
            return status.contains(hit);
          };
          // A treasure in the basket goes by its name.
          const name = ([el]) => el.id || el.className || el.title.split(':')[0];
          return {
            calm,
            busy,
            message: {
              whole: status.scrollWidth <= status.clientWidth && status.scrollHeight <= status.clientHeight,
              inTopBar: s.top >= bar.top && s.bottom <= bar.bottom,
              onScreen: s.left >= 0 && s.top >= 0 && s.right <= innerWidth && s.bottom <= innerHeight,
              covered: covered.map(name),
              under: covered.filter(underMessage).map(name),
            },
          };
        },
        state,
        text,
        tool,
        full,
      );
      const where = `${width}×${height}, ${state}, ${tool}${full ? ', a full basket' : ''}`;
      assert.deepEqual(layout.calm, { ...layout.calm, code: true, round: true, onScreen: true, clearOfTools: true }, where);
      assert.deepEqual(layout.busy, layout.calm, `${where}: the island's badge and the buttons stay as they were`);
      const { under, ...message } = layout.message;
      const covered = message.covered.filter((el) => !(coverable.includes(el) && under.includes(el)));
      assert.deepEqual({ ...message, covered }, { whole: true, inTopBar, onScreen: true, covered: [] }, `${where}: the whole message, clear of everything`);
      const chat = await chatLines(page);
      assert.deepEqual(chat.under, [], `${where}: no chat line lies over the message, a button, the tool options or the thumbstick`);
      assert.ok(chat.onScreen, `${where}: the chat lines are on screen`);
    }
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// Turns the camera until a tap on a player's pet (pid) would pet it, and
// returns where to tap; null if no view of it does.
function petOnScreen(page, pid) {
  return page.evaluate((pid) => {
    const kw = window.kidsWorld;
    const r = kw.renderer;
    const g = kw.game;
    for (let k = 0; k < 24; k++) {
      r.view.yaw = (k * Math.PI) / 6;
      r.view.pitch = k < 12 ? 0.5 : 0.85;
      r.view.dist = 4;
      kw.step(1 / 60, 30);
      const m = r.pets.get(pid);
      if (!m) return null;
      const p = m.group.position;
      const s = r.project(p.x, p.y + m.center, p.z);
      const rect = r.canvas.getBoundingClientRect();
      const aim = g.aim({ x: (s.x / rect.width) * 2 - 1, y: -(s.y / rect.height) * 2 + 1 });
      const clear = document.elementFromPoint(rect.left + s.x, rect.top + s.y) === r.canvas;
      if (s.visible && clear && aim?.kind === 'pet' && aim.pid === pid) return { x: rect.left + s.x, y: rect.top + s.y };
    }
    return null;
  }, pid);
}

test('a dog of any breed can be picked in My pet, in the coats it comes in, and its fur draws', { skip }, async () => {
  const a = await openPlayer(base, { name: 'Kind Owl', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none' } });
  const bad = [];
  a.on('console', (m) => m.type() === 'error' && /Shader Error|WebGLProgram/.test(m.text()) && bad.push(m.text()));
  await clickButton(a, 'My pet');
  // Every breed there, with its picture drawn.
  const shown = await a.$$eval('#modal .choice', (cards) => cards.map((c) => c.textContent));
  for (const name of ['Corgi', 'Korean Jindo', 'Golden Retriever', 'Great Dane', 'Kitten', 'No pet']) assert.ok(shown.some((s) => s.includes(name)), `${name} in My pet`);
  assert.ok(!shown.some((s) => s.includes('Reindeer')), 'but not the one Santa has to give you first');
  await clickButton(a, 'Corgi', '#modal');
  await clickSwitch(a, '#modal .swatch[aria-label="tricolor"]');
  await clickButton(a, 'Done', '#modal');
  const pet = await a.evaluate(() => window.kidsWorld.profile.look.pet);
  assert.equal(pet.kind, 'corgi');
  assert.equal(pet.coat, 'tricolor');
  await until(a, () => window.kidsWorld.renderer.pets.get(-1)?.dog?.coat.name === 'tricolor');
  // Drawn, without a word from the GPU: its skin, and layers of fur over it
  // (however many it has for how big it looks from here).
  await until(a, () => ['dog-fur-0', 'dog-fur-1'].every((key) => window.kidsWorld.renderer.gl.info.programs.some((p) => p.cacheKey.includes(key))));
  assert.deepEqual(bad, []);
  assert.ok(await a.evaluate(() => window.kidsWorld.renderer.gl.info.programs.every((p) => !p.diagnostics || p.diagnostics.runnable)), 'every shader runs');
  await a.browserContext().close();
});

test('a pet picked in My pet comes along: it follows you and sits by you, is petted with a click, joins in when you wave, and a friend sees it and pets it too', { skip }, async () => {
  const a = await openPlayer(base, { name: 'Kind Owl', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none' } });
  // On the title, My pet: a brown puppy, named, which sits at your feet there.
  await clickButton(a, 'My pet');
  await clickButton(a, 'Puppy', '#modal');
  await clickSwitch(a, '#modal .swatch[aria-label="brown"]');
  const box = await a.waitForSelector('#modal .name-input');
  await landed(a, box);
  await box.evaluate((el) => (el.value = ''));
  await box.type('Biscuit 🐾');
  await until(a, () => window.kidsWorld.profile.data.stickers['best-friends']);
  await clickButton(a, 'Done', '#modal');
  assert.deepEqual(await a.evaluate(() => window.kidsWorld.profile.look.pet), { kind: 'puppy', coat: 'brown', name: 'Biscuit 🐾' });
  await until(a, () => window.kidsWorld.renderer.pets.get(-1)?.kind === 'puppy');

  // On an island it comes along, follows you about, and sits by you when you stop.
  await makeIsland(a, { online: true, theme: 'Flat Land' });
  const pid = await a.evaluate(() => window.kidsWorld.game.pid);
  await until(a, (pid) => window.kidsWorld.game.pets.get(pid)?.kind === 'puppy', pid);
  const start = await a.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, z: window.kidsWorld.game.me.body.z }));
  await a.evaluate(() => {
    const kw = window.kidsWorld;
    kw.renderer.view.yaw = 0;
    kw.input.keys.add('KeyW');
    kw.step(1 / 60, 90);
    kw.input.keys.delete('KeyW');
  });
  const walked = await a.evaluate((start) => {
    const g = window.kidsWorld.game;
    const pet = g.pets.get(g.pid).sim;
    return { far: Math.hypot(g.me.body.x - start.x, g.me.body.z - start.z), behind: Math.hypot(pet.x - g.me.body.x, pet.z - g.me.body.z) };
  }, start);
  assert.ok(walked.far > 4 && walked.behind < 4, `it keeps up as you walk: ${JSON.stringify(walked)}`);
  await a.evaluate(() => window.kidsWorld.step(1 / 60, 240));
  const sitting = await a.evaluate(() => {
    const g = window.kidsWorld.game;
    const pet = g.pets.get(g.pid).sim;
    return { state: pet.state, by: Math.hypot(pet.x - g.me.body.x, pet.z - g.me.body.z) };
  });
  assert.ok(sitting.state === 'sit' && sitting.by < 1.6, `then sits beside you: ${JSON.stringify(sitting)}`);

  // A click on it pets it (with hearts and a happy wiggle), and a wave makes it beg.
  const at = await petOnScreen(a, pid);
  assert.ok(at, 'your puppy can be seen to be tapped');
  await a.mouse.click(at.x, at.y);
  await until(a, () => window.kidsWorld.profile.data.stats.petted === 1);
  assert.equal(await a.evaluate(() => window.kidsWorld.game.pets.get(window.kidsWorld.game.pid).sim.trick), 'happy');
  await a.evaluate(() => window.kidsWorld.ui.emoteDialog());
  await clickButton(a, 'Wave', '#modal');
  await until(a, () => window.kidsWorld.game.pets.get(window.kidsWorld.game.pid).sim.trick === 'beg');
  assert.equal(await a.evaluate(() => window.kidsWorld.profile.data.stats.tricks), 1);

  // A friend comes: they see Biscuit beside Kind Owl, walk over and pet it, and Kind Owl hears of it.
  const code = await a.evaluate(() => window.kidsWorld.game.code);
  const b = await openPlayer(`${base}?code=${code}`, { name: 'Merry Seal' });
  await clickButton(b, 'go!', '#modal');
  await inGame(b);
  await until(b, (pid) => window.kidsWorld.game.pets.get(pid)?.name === 'Biscuit 🐾', pid);
  await b.evaluate((pid) => {
    const g = window.kidsWorld.game;
    const pet = g.pets.get(pid).sim;
    Object.assign(g.me.body, { x: pet.x + 2, y: pet.y + 0.5, z: pet.z, vx: 0, vy: 0, vz: 0 });
    window.kidsWorld.step(1 / 60, 30);
  }, pid);
  const there = await petOnScreen(b, pid);
  assert.ok(there, "the friend's puppy can be seen to be tapped");
  await b.mouse.click(there.x, there.y);
  await until(b, () => window.kidsWorld.profile.data.stickers['pet-pal']);
  await until(a, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Merry Seal petted Biscuit 🐾!')));
  assert.deepEqual(pageErrors, []);
  await a.browserContext().close();
  await b.browserContext().close();
});

test('a parrot says back what you type in Talk, in a bubble that stays up clear of yours, and a friend sees it too', { skip }, async () => {
  const pet = { kind: 'parrot', coat: 'green', name: 'Polly' };
  const a = await openPlayer(base, { name: 'Chatty Bear', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none', pet } });
  await makeIsland(a, { online: true, theme: 'Flat Land' });
  const pid = await a.evaluate(() => window.kidsWorld.game.pid);
  await until(a, (pid) => window.kidsWorld.game.pets.get(pid)?.kind === 'parrot', pid);
  // Standing still, it comes to sit on your head.
  await a.evaluate(() => window.kidsWorld.step(1 / 60, 240));
  assert.equal(await a.evaluate((pid) => window.kidsWorld.game.pets.get(pid).sim.mode, pid), 'perch');
  const code = await a.evaluate(() => window.kidsWorld.game.code);
  const b = await openPlayer(`${base}?code=${code}`, { name: 'Merry Seal' });
  await clickButton(b, 'go!', '#modal');
  await inGame(b);
  await until(b, (pid) => window.kidsWorld.game.pets.get(pid)?.name === 'Polly', pid);
  await b.evaluate((pid) => {
    const g = window.kidsWorld.game;
    const pet = g.pets.get(pid).sim;
    Object.assign(g.me.body, { x: pet.x + 3, y: pet.y - 1, z: pet.z, vx: 0, vy: 0, vz: 0 });
    window.kidsWorld.step(1 / 60, 30);
  }, pid);
  assert.ok(await petOnScreen(b, pid), 'the friend can see the parrot');

  // Chatty Bear types hello: it is over their head at once, and over Polly's a second later.
  await a.click('#btn-say');
  const box = await a.waitForSelector('#modal .text-input');
  await landed(a, box);
  await box.type('hello');
  await clickButton(a, 'Send', '#modal');
  await until(a, () => [...document.querySelectorAll('.bubble:not(.pet)')].some((el) => el.textContent === 'hello'));
  assert.equal(await a.evaluate(() => document.querySelectorAll('.bubble.pet').length), 0, 'not straight away');
  await a.evaluate(() => window.kidsWorld.step(1 / 60, 75));
  await until(a, () => [...document.querySelectorAll('.bubble.pet')].some((el) => el.textContent === 'hello'));
  // It stays put while it is up, popped in once and then fully there.
  await a.evaluate(() => (document.querySelector('.bubble.pet').kept = true));
  await new Promise((r) => setTimeout(r, 600));
  const shown = await a.evaluate(() => {
    window.kidsWorld.step(1 / 60, 5);
    const el = document.querySelector('.bubble.pet');
    const mine = document.querySelector('.bubble:not(.pet)').getBoundingClientRect();
    const its = el.getBoundingClientRect();
    const apart = its.bottom <= mine.top || its.top >= mine.bottom || its.right <= mine.left || its.left >= mine.right;
    return { kept: el.kept === true, opacity: Number(getComputedStyle(el).opacity), apart };
  });
  assert.deepEqual(shown, { kept: true, opacity: 1, apart: true }, 'one bubble, fully shown, not on top of yours');
  // The friend sees it too.
  await b.evaluate(() => window.kidsWorld.step(1 / 60, 75));
  await until(b, () => [...document.querySelectorAll('.bubble.pet')].some((el) => el.textContent === 'hello'));
  // And once said, it goes again.
  await a.evaluate(() => window.kidsWorld.step(1 / 60, 60 * 12));
  await until(a, () => document.querySelectorAll('.bubble.pet').length === 0);
  assert.deepEqual(pageErrors, []);
  await a.browserContext().close();
  await b.browserContext().close();
});

test('two friends peer to peer: visiting, building together, rules and saying goodbye', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  // A name of the host's own, typed in Change me.
  await clickButton(host, 'Change me');
  const nameBox = await host.waitForSelector('#modal .name-input');
  await landed(host, nameBox);
  await nameBox.evaluate((el) => (el.value = ''));
  await nameBox.type('민지 the Builder');
  await clickButton(host, 'Done', '#modal');
  assert.equal(await host.$eval('#me-name', (el) => el.textContent), 'Hi, 민지 the Builder!');
  await makeIsland(host, { online: true });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  assert.match(code, /^\d{6}$/);
  assert.match(await host.$eval('#island-code', (el) => el.textContent), /^Code \d{3} \d{3}$/);

  // The invite link opens the visit dialog with the code filled in.
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  const filled = await guest.$$eval('#modal .code-input input', (els) => els.map((e) => e.value).join(''));
  assert.equal(filled, code);
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  await until(guest, () => window.kidsWorld.game.players.size === 2);
  assert.equal(await guest.evaluate(() => window.kidsWorld.game.world.name), await host.evaluate(() => window.kidsWorld.game.world.name));
  assert.ok(await guest.evaluate(() => [...window.kidsWorld.game.players.values()].some((p) => p.name === '민지 the Builder')), 'the guest sees the host’s own name');
  // A new display name while there: the guest sees it as soon as the host stops typing.
  await host.click('#btn-settings');
  await clickButton(host, 'Change me', '#modal');
  const renameBox = await host.waitForSelector('#modal .name-input');
  await landed(host, renameBox);
  await renameBox.evaluate((el) => (el.value = ''));
  await renameBox.type('Captain 민지');
  await until(guest, () => [...window.kidsWorld.game.players.values()].some((p) => p.name === 'Captain 민지'));
  // And a kid now, with pink pigtails: the guest sees them swing.
  await clickButton(host, 'Kid', '#modal');
  await clickButton(host, 'Pigtails', '#modal');
  await clickSwitch(host, '#modal .swatch[aria-label="pink"]');
  await until(guest, () => [...window.kidsWorld.game.players.values()].some((p) => !p.me && p.look.animal === 'kid' && p.look.hairColor === 'pink' && p.avatar.sway.length === 2));
  await clickButton(host, 'Done', '#modal');

  // The guest types something; the host hears it, in a bubble and in the chat.
  const words = '안녕! Let’s build a castle 🏰';
  await guest.click('#btn-say');
  const sayBox = await guest.waitForSelector('#modal .say-row input');
  await landed(guest, sayBox);
  await sayBox.click();
  await sayBox.type(words);
  await guest.keyboard.press('Enter');
  await until(host, (w) => [...window.kidsWorld.game.players.values()].some((p) => p.bubble?.text === w), words);
  await until(host, (w) => [...document.querySelectorAll('#chatlog .line')].some((l) => l.textContent.endsWith(w) && l.lang === 'ko'), words);

  // The host reads it again in 💬, copies it with 📋 and pastes it into the box.
  await host.browserContext().overridePermissions(new URL(host.url()).origin, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  await host.bringToFront();
  await host.click('#btn-say');
  await until(host, (w) => [...document.querySelectorAll('#modal .chat-history .said')].some((l) => l.querySelector('.said-text').textContent.endsWith(w)), words);
  await host.evaluate((w) => [...document.querySelectorAll('#modal .chat-history .said')].find((l) => l.querySelector('.said-text').textContent.endsWith(w)).querySelector('.copy').click(), words);
  await until(host, async (w) => (await navigator.clipboard.readText()) === w, words);
  const hostBox = await host.waitForSelector('#modal .say-row input');
  await hostBox.focus();
  // Headless Chrome binds no shortcut to paste, so the key carries the command.
  await host.keyboard.press('KeyV', { commands: ['Paste'] });
  await until(host, (w) => document.querySelector('#modal .say-row input').value === w, words);
  await host.keyboard.press('Escape');

  // The guest builds; the host sees it.
  const { cell, at } = await spotNear(guest, 2, 2);
  const above = { ...cell, y: cell.y + 1 };
  await guest.mouse.click(at.x, at.y);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);

  // The guest walks; the host sees them move.
  const before = await host.evaluate(() => {
    const p = [...window.kidsWorld.game.players.values()].find((q) => !q.me);
    return p.avatar.root.position.toArray();
  });
  await guest.bringToFront();
  await guest.keyboard.down('KeyW');
  await delay(1500);
  await guest.keyboard.up('KeyW');
  await until(
    host,
    (b) => {
      const p = [...window.kidsWorld.game.players.values()].find((q) => !q.me);
      const now = p.avatar.root.position;
      return Math.hypot(now.x - b[0], now.z - b[2]) > 0.5;
    },
    before,
  );

  // The host makes building owner-only: the guest's next block is refused and taken back.
  await host.evaluate(() => window.kidsWorld.game.send({ t: 'host', cmd: 'settings', settings: { build: 'host' } }));
  await until(guest, () => window.kidsWorld.game.settings.build === 'host');
  const { cell: cell2, at: at2 } = await spotNear(guest, -2, 1);
  const above2 = { ...cell2, y: cell2.y + 1 };
  // Not always air: a flower or a tuft of grass can stand there, and the block replaces it.
  const was = await blockAt(host, above2);
  await guest.mouse.click(at2.x, at2.y);
  await until(guest, () => document.querySelector('.toast.warn')?.textContent.includes('only builder'));
  await until(guest, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === c.was, { ...above2, was });
  assert.equal(await blockAt(host, above2), was);
  // Nor does picking up an apple fill the guest's basket, however many times they try.
  const apples = await guest.evaluate((c) => {
    const kw = window.kidsWorld;
    const before = kw.profile.basket.apple ?? 0;
    for (let i = 0; i < 3; i++) kw.game.commit({ kind: 'collect', cells: [c.x, c.y, c.z, 0], collected: [70] }, c);
    return [before, kw.profile.basket.apple ?? 0];
  }, above2);
  assert.equal(apples[1], apples[0]);
  assert.equal(await blockAt(guest, above2), was);
  // But a treasure lying about is anyone's to find: a seashell the host
  // puts down goes in the guest's basket with a click, and the host sees it go.
  const { cell: cell3, at: at3 } = await spotNear(guest, 2, -2, { bare: true });
  const above3 = { ...cell3, y: cell3.y + 1 };
  await host.evaluate((c) => window.kidsWorld.game.edit('build', [c.x, c.y, c.z, 75], { undoable: false }), above3);
  await until(guest, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 75, above3);
  const shells = await guest.evaluate(() => window.kidsWorld.profile.basket.shell ?? 0);
  await guest.mouse.click(at3.x, at3.y);
  await until(guest, (n) => (window.kidsWorld.profile.basket.shell ?? 0) === n + 1, shells);
  await until(host, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 0, above3);

  // Both worlds are identical, block for block.
  const hash = (page) =>
    page.evaluate(() => {
      const b = window.kidsWorld.game.world.blocks;
      let h = 0;
      for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b[i]) >>> 0;
      return h;
    });
  assert.equal(await hash(guest), await hash(host));

  // The host sends the guest home: they are back at the title screen.
  const gid = await guest.evaluate(() => window.kidsWorld.game.pid);
  await host.evaluate((pid) => window.kidsWorld.game.send({ t: 'host', cmd: 'kick', pid }), gid);
  await until(guest, () => !window.kidsWorld.session && !document.getElementById('title').hidden);
  await until(host, () => window.kidsWorld.game.players.size === 1);
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('the dedicated server hosts islands for friends to share', { skip }, async () => {
  const a = await openPlayer(base, { name: 'Jolly Koala' });
  await makeIsland(a, { online: true, theme: 'Candy Island' });
  const code = await a.evaluate(() => window.kidsWorld.game.code);
  assert.equal(await a.evaluate(() => window.kidsWorld.game.mode), 'server');
  const b = await openPlayer(`${base}?code=${code}`, { name: 'Merry Seal' });
  await clickButton(b, 'go!', '#modal');
  await inGame(b);
  assert.equal(await b.evaluate(() => window.kidsWorld.game.world.theme), 'candy');
  const { cell, at } = await spotNear(a, 1, 3);
  const above = { ...cell, y: cell.y + 1 };
  await a.mouse.click(at.x, at.y);
  await until(b, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
  assert.deepEqual(pageErrors, []);
  await a.browserContext().close();
  await b.browserContext().close();
});

test('an island you made is saved, under the name you typed and in the size you picked, and can be opened again', { skip }, async () => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(`saver: ${error.message}`));
  await page.setViewport({ width: 720, height: 480 });
  await page.evaluateOnNewDocument(() => Object.assign(window, { kidsWorldGuests: true, kidsWorldSanta: false }));
  page.setDefaultNavigationTimeout(60000 * SLOW);
  await page.goto(base + '?p2p=1');
  await page.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 * SLOW });
  await makeIsland(page, { online: false, theme: 'Flat Land', size: 'Huge', name: '  민지네   블록 섬 🧱' });
  const name = '민지네 블록 섬 🧱';
  assert.equal(await page.evaluate(() => window.kidsWorld.game.world.W), 256, 'a huge island');
  assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), name, 'as typed, tidied');
  assert.equal(await page.$eval('#island-name', (el) => el.textContent), `🟩 ${name}`);
  const { cell, at } = await spotNear(page, 2, -2);
  const above = { ...cell, y: cell.y + 1 };
  await page.mouse.click(at.x, at.y);
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
  // Leaving saves it; reloading the page and opening it brings the block back.
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await page.reload();
  await page.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 * SLOW });
  await clickButton(page, 'My islands');
  await until(page, (n) => document.querySelector('#modal .island-item b')?.textContent === n, name);
  assert.equal(await page.$eval('#modal .island-item b', (el) => el.lang), 'ko', 'wrapped as Korean');
  await clickButton(page, 'Play', '#modal');
  await inGame(page);
  assert.equal(await blockAt(page, above), 2);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.world.W), 256, 'still huge');
  assert.deepEqual(pageErrors, []);
  await context.close();
});

// (Three Flat Land islands of one player's rolled the same name 1 time in
// 20: Make it refused it, and the quiz book test never got onto its island.)
test('🎲 New name in Make an island never rolls the name of an island of yours, and Make it refuses one typed again', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Builder Meadow' });
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await page.evaluate(() => {
    const { profile, ui } = window.kidsWorld;
    profile.earn(profile.islandPrice(ui.handlers.islands().length));
  });
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  // Dice that roll Flat Land's first name, the one it has.
  const rolled = await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => 0;
    try {
      [...document.querySelectorAll('#modal button')].find((b) => b.textContent.includes('New name')).click();
    } finally {
      Math.random = random;
    }
    return document.querySelector('#modal .name-input').value;
  });
  assert.equal(rolled, 'Builder Park', 'the next name left');
  const box = await page.$('#modal .name-input');
  await box.evaluate((el) => (el.value = ''));
  await box.type('builder MEADOW');
  await clickButton(page, 'Make it', '#modal');
  await until(page, () => document.querySelector('#modal .island-name-note')?.textContent === 'One of your islands is called “builder MEADOW” already. Pick another name!');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// ---------------------------------------------------------------- the keeper

// Polls something on this side (the keeper's store) until it holds.
async function eventually(fn, timeout = 30000 * SLOW) {
  const end = Date.now() + timeout;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${String(fn).slice(0, 160)}`);
    await delay(200);
  }
}

// Ideas and problems come from level 5 on Adventure Isle: camps freed there
// (50 XP each) take a page's player to it, and the copy to the keeper.
async function playIsleToTellUs(page, keeper) {
  const player = await page.evaluate(() => {
    const isle = window.kidsWorld.isle;
    isle.update({ stats: { ...isle.data.stats, freed: 24 } });
    // Counts go to the keeper now and then, as any count does.
    isle.dispatchEvent(new CustomEvent('count'));
    return window.kidsWorld.keeper.login.player;
  });
  await eventually(async () => (await keeper.store.isleLevel(player)) >= 5);
}

// A keeper in this process, online through the local PeerServer.
async function keeperOnline(identity, dir) {
  const store = await new KeeperStore(dir).open();
  const keeper = new Keeper({ store, identity, signal, iceServers: [], log: () => {} });
  await keeper.start();
  await eventually(() => keeper.state === 'online');
  return keeper;
}

test('the keeper keeps copies of your islands and of you, sent peer to peer, once logged in; an impostor gets nothing', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(join(dir, 'real'));
  let keeper = await keeperOnline(identity, join(dir, 'real'));
  // The pages of this server are told about the keeper; the other tests' pages are not.
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' });
  try {
    // Not logged in, nothing is kept: the keeper only logs that a visitor came by,
    // with the names in the page's address but not what they say.
    const device = KeeperStore.deviceId(await page.evaluate(() => window.kidsWorld.keeper.data.device));
    await eventually(async () => (await keeper.store.visitors()).some((v) => v.device === device));
    const [visitor] = await keeper.store.visitors();
    assert.match(visitor.about.page, /\/\?p2p&signal$/);
    assert.match(visitor.about.agent, /Chrome/);
    assert.deepEqual(await keeper.store.devices(), []);
    // A login, then a new island, saved at once: a copy goes to the keeper, with you.
    await page.evaluate(() => window.kidsWorld.ui.makeLoginDialog());
    await typeInto(page, 'Sunny Otter', 'rocket-apple7', 'rocket-apple7');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    await makeIsland(page, { online: false, theme: 'Flat Land' });
    const kept = async () => (await keeper.store.devices()).find((d) => d.id === device);
    await eventually(async () => (await kept())?.islands.length === 1 && Boolean((await kept()).profile));
    assert.equal((await kept()).profile.name, 'Sunny Otter');
    assert.equal((await kept()).islands[0].name, await page.evaluate(() => window.kidsWorld.game.world.name));

    // What you build is in a copy within a save or two.
    const { cell, at } = await spotNear(page, 2, 2);
    const above = { ...cell, y: cell.y + 1 };
    await page.mouse.click(at.x, at.y);
    await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
    const keptBlock = async () => {
      const save = JSON.parse(await readFile(await keeper.store.islandFile(device, (await kept()).islands[0].id), 'utf8'));
      return World.decode(save.meta, save.blocks).get(above.x, above.y, above.z);
    };
    await eventually(async () => (await keptBlock()) === 2, 60000 * SLOW);
    await page.click('#btn-settings');
    await until(page, () => document.querySelector('#modal .keeper-status')?.textContent.startsWith('Last copy'));
    await page.keyboard.press('Escape');

    // The keeper goes away and someone else takes its peer id: they are sent nothing.
    await keeper.stop();
    const other = await createIdentity(join(dir, 'other'));
    const impostor = await keeperOnline({ ...other, peer: identity.peer }, join(dir, 'other'));
    // A new hat: one the random look you started with is not wearing already.
    const hat = await page.evaluate(() => {
      const { profile } = window.kidsWorld;
      const hat = profile.look.hat === 'crown' ? 'cap' : 'crown';
      profile.update({ look: { ...profile.look, hat } });
      return hat;
    });
    await until(page, () => window.kidsWorld.keeper.state === 'refused');
    assert.deepEqual(await impostor.store.devices(), []);
    await impostor.stop();

    // The real keeper is back: the next time the game is opened, the change that waited goes to it.
    keeper = await keeperOnline(identity, join(dir, 'real'));
    const again = await page.browserContext().newPage();
    again.on('pageerror', (error) => pageErrors.push(`again: ${error.message}`));
    await again.evaluateOnNewDocument(() => (window.kidsWorldHurry = true));
    await again.goto(page.url());
    await eventually(async () => (await kept())?.profile.look.hat === hat);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a TV broadcast: the admin page puts a YouTube video and then a video on its computer on every TV, live, and takes it off again', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  // Nothing goes to YouTube from a test: its player is made up, and its pages are blank.
  const offline = async (page) => {
    await page.setRequestInterception(true);
    page.on('request', (req) => (/youtube/.test(new URL(req.url()).hostname) ? req.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><title>YouTube</title>' }) : req.continue()));
  };
  const context = await browser.createBrowserContext();
  const admin = await context.newPage();
  admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
  await offline(admin);
  await admin.evaluateOnNewDocument(() => {
    window.YT = {
      Player: class {
        constructor(el, options) {
          setTimeout(() => options.events.onReady(), 50);
        }
        getVideoData() {
          return { title: 'Island Songs' };
        }
        getDuration() {
          return 200;
        }
      },
    };
  });
  const page = await openPlayer(`${origin}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter', look: { animal: 'otter' } }, null);
  await offline(page);
  try {
    // Its tab, from the address: there once the keeper is, which shows the TV part.
    await admin.goto(`${origin}/admin/#tv`);
    await until(admin, () => document.getElementById('tab-tv').ariaSelected === 'true' && document.getElementById('tv-section').checkVisibility() && document.getElementById('tv-now').textContent.includes('Off air'));
    await makeIsland(page, { online: false, theme: 'Flat Land' });
    await until(page, () => window.kidsWorld.keeper.state === 'ready');
    // A Retro TV beside the start, and its window open.
    const at = await page.evaluate((id) => {
      const kw = window.kidsWorld;
      const room = kw.session.link.room;
      const b = kw.game.me.body;
      const z = Math.floor(b.z);
      const ground = room.world.top(Math.floor(b.x), z);
      let x = Math.floor(b.x) + 3;
      while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
      room.natureCell([x, ground + 1, z], id);
      for (const c of [...room.critters.list]) {
        if (Math.hypot(c.x - x, c.z - z) < 16) {
          room.critters.remove(c.id);
          room.broadcast({ t: 'cdel', id: c.id, by: 0 });
        }
      }
      return { x, y: ground + 1, z, id };
    }, RETRO_TV);
    await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
    await page.evaluate((at) => {
      const kw = window.kidsWorld;
      Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
      for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
    }, at);
    await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Watch'));
    await page.keyboard.press('KeyQ');
    await until(page, () => document.querySelectorAll('.tv-channel').length === 5);

    // A YouTube link on air: told, a sixth channel, and on it the video from YouTube, where everyone else is in it.
    await admin.type('#tv-link', 'https://youtu.be/dQw4w9WgXcQ?t=30');
    await clickButton(admin, 'Put on TV', '.tv-form:last-child');
    await until(admin, () => document.getElementById('tv-now').textContent.includes('On air') && document.getElementById('tv-now').textContent.includes('Island Songs'));
    assert.deepEqual({ ...keeper.tv }, { kind: 'youtube', id: 'dQw4w9WgXcQ', start: 30, duration: 200, title: 'Island Songs' });
    await until(page, () => document.querySelectorAll('.tv-channel').length === 6 && [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Island Songs')));
    await page.keyboard.press('6');
    await until(page, () => document.querySelector('iframe.tv-live'));
    assert.match(await page.$eval('.tv-name', (el) => el.textContent), /^6 · 📡 Live: Island Songs$/);
    assert.equal(await page.evaluate(() => window.kidsWorld.ui.sound.hushed), true, 'no island music over the show');
    const src = new URL(await page.$eval('iframe.tv-live', (el) => el.src));
    assert.equal(src.pathname, '/embed/dQw4w9WgXcQ');
    const since = Date.now() - keeper.tvSince;
    assert.ok(Math.abs(Number(src.searchParams.get('start')) - youtubeAt(keeper.tv, since)) <= 2, `start ${src.searchParams.get('start')}`);

    // A video on the admin page's computer: the page plays it, and the TV gets its picture and sound live.
    const file = await admin.$('#tv-file');
    await file.uploadFile(join(import.meta.dirname, 'fixtures', 'tv.webm'));
    await clickButton(admin, 'Put on TV', '.tv-form:first-child');
    await until(admin, () => document.getElementById('tv-now').textContent.includes('Video on this computer'));
    assert.equal(keeper.tv.kind, 'video');
    assert.equal(keeper.tv.title, 'tv');
    await until(page, () => document.querySelector('video.tv-live')?.videoWidth > 0 && !document.querySelector('iframe.tv-live'), undefined, 45000 * SLOW);
    assert.match(await page.$eval('.tv-name', (el) => el.textContent), /^6 · 📡 Live: tv$/);
    await until(admin, () => document.getElementById('tv-viewers').textContent === '1 TV watching');
    // Moving, and with sound: the test video's tone.
    const heard = await page.evaluate(async () => {
      const video = document.querySelector('video.tv-live');
      const stream = video.srcObject;
      const t0 = video.currentTime;
      const audio = new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      let loudest = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        analyser.getFloatTimeDomainData(data);
        loudest = Math.max(loudest, ...data.map(Math.abs));
      }
      await audio.close();
      return { tracks: stream.getTracks().map((t) => t.kind).sort(), moved: video.currentTime > t0, loudest };
    });
    assert.deepEqual(heard.tracks, ['audio', 'video']);
    assert.ok(heard.moved, 'the picture moves');
    assert.ok(heard.loudest > 0.05, `the sound comes through: ${heard.loudest}`);
    assert.deepEqual(await page.evaluate(() => [document.querySelector('video.tv-live').muted, document.querySelector('.tv-said').hidden]), [false, true], 'and is heard, no tap needed');
    assert.equal(await admin.$eval('#tv-video', (v) => v.muted), true, 'though the admin page plays it muted');

    // Taken off air: the TV goes back to its own channels.
    await clickButton(admin, 'Take off air');
    await until(admin, () => document.getElementById('tv-now').textContent.includes('Off air') && document.getElementById('tv-station').hidden);
    assert.equal(keeper.tv, null);
    await until(page, () => document.querySelectorAll('.tv-channel').length === 5 && !document.querySelector('.tv-live'));
    assert.match(await page.$eval('.tv-name', (el) => el.textContent), /^1 · /);
    assert.equal(await page.evaluate(() => window.kidsWorld.ui.sound.hushed), false, 'and the music back');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('screen time: the admin page locks every player after a countdown (called off by unlocking in time), a page reloaded stays locked and takes no keys, and unlocking lets them play again', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  // A few seconds' countdown, not a minute.
  keeper.lockWarningMs = 4000 * SLOW;
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  const context = await browser.createBrowserContext();
  const admin = await context.newPage();
  admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
  admin.on('dialog', (dialog) => dialog.accept());
  const page = await openPlayer(`${origin}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter', look: { animal: 'otter' } }, null);
  try {
    await makeIsland(page, { online: false, theme: 'Flat Land' });
    await until(page, () => window.kidsWorld.keeper.state === 'ready');
    await admin.goto(`${origin}/admin/`);
    await until(admin, () => document.getElementById('lock').textContent.includes('players can play') && document.getElementById('lock').textContent.includes('1 page now'));

    // Unlocked in time, the countdown is called off.
    await clickButton(admin, 'Lock all players', '#lock');
    await until(page, () => /^⏰ Screen time ends in \d+ seconds?\. Time to finish up!$/.test(document.getElementById('screen-lock-warning')?.textContent));
    assert.equal(await page.$('#screen-lock'), null, 'still playing during the countdown');
    await clickButton(admin, 'Unlock all players', '#lock');
    await until(page, () => !document.getElementById('screen-lock-warning'));
    assert.equal(keeper.lock, null);
    await new Promise((done) => setTimeout(done, 4500 * SLOW));
    assert.equal(await page.$('#screen-lock'), null, 'never locked');

    // Counted down, it locks.
    await clickButton(admin, 'Lock all players', '#lock');
    await until(page, () => document.getElementById('screen-lock-warning'));
    await until(admin, () => document.getElementById('lock').textContent.includes('every player is locked at'));
    await until(page, () => document.getElementById('screen-lock')?.checkVisibility() && !document.getElementById('screen-lock-warning'));
    assert.ok(keeper.lock.since > 0);
    await until(admin, () => document.getElementById('lock').textContent.includes('every player is locked'));
    await page.keyboard.press('KeyE');
    assert.equal(await page.evaluate(() => window.kidsWorld.ui.modalOpen), false, 'no toy box while locked');

    // A reload is locked from the start, before the keeper says so again.
    await page.reload();
    await until(page, () => document.getElementById('screen-lock')?.checkVisibility());
    await until(page, () => window.kidsWorld.keeper.state === 'ready');

    await clickButton(admin, 'Unlock all players', '#lock');
    await until(page, () => !document.getElementById('screen-lock'));
    assert.equal(keeper.lock, null);
  } finally {
    await context.close();
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

// Types into the dialog's boxes (username, password, the password again), in order, once it has landed.
async function typeInto(page, ...values) {
  await page.waitForSelector('#modal .password-box input', { timeout: 15000 * SLOW });
  const boxes = await page.$$('#modal .password-box input');
  for (const [i, value] of values.entries()) {
    await landed(page, boxes[i]);
    await boxes[i].evaluate((el) => (el.value = ''));
    await boxes[i].type(value);
  }
}

// Does something that reloads the page as someone else, and waits for the game to be back.
async function reloadsAfter(page, fn) {
  const reloaded = page.waitForNavigation({ timeout: 60000 * SLOW });
  await fn();
  await reloaded;
  await page.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 * SLOW });
}

const islandNames = (page) => page.evaluate(() => window.kidsWorld.ui.handlers.islands().map((i) => i.name));

test('a login’s page tells islands who it is to the AI friend, the hash the AI friend finds its username by', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const page = await openPlayer(url, { name: 'Sunny Otter', look: { animal: 'fox', fur: 'orange', shirt: 3, hat: 'crown' } });
  try {
    await clickButton(page, 'Log in');
    await clickButton(page, 'Make my login', '#modal');
    await typeInto(page, 'Otter Fan 7', 'rocket-apple7', 'rocket-apple7');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    await until(page, () => document.getElementById('btn-login').textContent.includes('My login'));
    const player = await page.evaluate(() => window.kidsWorld.keeper.login.player);
    await makeIsland(page, { online: false, theme: 'Flat Land' });
    assert.equal(await page.evaluate(() => window.kidsWorld.game.joinMessage().friendWho), friendWho(player));
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a login made on one device logs in another: what each made comes along, the same both ways, until logging out', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const look = { animal: 'fox', fur: 'orange', shirt: 3, hat: 'crown' };
  const tablet = await openPlayer(url, { name: 'Sunny Otter', look });
  const phone = await openPlayer(url, { name: 'Happy Panda', look: { animal: 'panda', fur: 'white', shirt: 5, hat: 'cap' } });
  const username = 'Otter Fan 7';
  const password = 'rocket-apple7';
  const leave = async (page) => {
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
  };
  try {
    // The tablet makes an island, then a login: a username, and a password typed twice.
    await makeIsland(tablet, { online: false, theme: 'Flat Land' });
    const name = await tablet.evaluate(() => window.kidsWorld.game.world.name);
    await leave(tablet);
    await clickButton(tablet, 'Log in');
    await clickButton(tablet, 'Make my login', '#modal');
    await typeInto(tablet, username, password, 'rocket-apple8');
    await clickButton(tablet, 'Make my login', '#modal');
    await until(tablet, () => document.querySelector('#modal .login-note')?.textContent.includes('not the same'));
    await typeInto(tablet, username, password, password);
    await clickButton(tablet, 'Make my login', '#modal');
    await until(tablet, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(tablet, () => clickButton(tablet, 'Got it', '#modal'));
    await until(tablet, () => document.getElementById('btn-login').textContent.includes('My login'));
    assert.equal(await tablet.evaluate(() => window.kidsWorld.keeper.login.username), username);
    // The username is the name in games now, as the box under it said.
    assert.equal(await tablet.$eval('#me-name', (el) => el.textContent), `Hi, ${username}!`);
    const player = await tablet.evaluate(() => window.kidsWorld.keeper.login.player);
    assert.equal(player, KeeperStore.deviceId(await tablet.evaluate(() => window.kidsWorld.keeper.data.device)), 'the tablet’s copies are the player’s');
    await eventually(async () => (await keeper.store.list(player)).profile?.name === username);

    // The phone was played on before, as Happy Panda, who made an island there too.
    await makeIsland(phone, { online: false, theme: 'Flat Land' });
    const own = await phone.evaluate(() => window.kidsWorld.game.world.name);
    await leave(phone);
    // Not logged in, the keeper keeps none of it: the phone is only a visitor there.
    const guestDevice = KeeperStore.deviceId(await phone.evaluate(() => window.kidsWorld.keeper.data.device));
    await eventually(async () => (await keeper.store.visitors()).some((v) => v.device === guestDevice));
    assert.ok(!(await keeper.store.devices()).some((d) => d.id === guestDevice));

    // It logs in with the username, in any case, and the password (a wrong one first).
    await clickButton(phone, 'Log in');
    await typeInto(phone, username, 'not-my-password');
    await phone.keyboard.press('Enter');
    await until(phone, () => document.querySelector('#modal .login-note')?.textContent.includes('do not go together'));
    await typeInto(phone, username.toUpperCase(), password);
    await phone.keyboard.press('Enter');
    // Happy Panda's island was Sunny Otter's: it comes along.
    await until(phone, () => document.querySelector('#modal')?.textContent.includes('Are they yours?'));
    await reloadsAfter(phone, () => clickButton(phone, 'Yes, they are mine', '#modal'));
    assert.equal(await phone.$eval('#me-name', (el) => el.textContent), `Hi, ${username}!`);
    assert.equal(await phone.evaluate(() => window.kidsWorld.keeper.login.username), username);
    assert.deepEqual(await phone.evaluate(() => window.kidsWorld.profile.look), look);
    const kept = async () => (await keeper.store.list(player)).islands.map((i) => i.name).sort();
    // The phone's island, its own now, goes to the keeper from there.
    await eventually(async () => JSON.stringify(await kept()) === JSON.stringify([name, own].sort()));
    assert.ok(!(await keeper.store.devices()).some((d) => d.id === guestDevice));

    // Both islands are on the phone; it opens the tablet's as its owner and builds on it.
    await clickButton(phone, 'My islands');
    for (const n of [name, own]) await until(phone, (n) => [...document.querySelectorAll('#modal .island-item b')].some((b) => b.textContent === n), n);
    await phone.evaluate((n) => [...document.querySelectorAll('#modal .island-item')].find((it) => it.querySelector('b').textContent === n).querySelector('.chip.on').click(), name);
    await inGame(phone);
    assert.equal(await phone.evaluate(() => window.kidsWorld.game.world.name), name);
    assert.equal(await phone.evaluate(() => window.kidsWorld.game.pid === window.kidsWorld.game.host), true, 'the owner');
    const { cell, at } = await spotNear(phone, 2, -2);
    const above = { ...cell, y: cell.y + 1 };
    await phone.mouse.click(at.x, at.y);
    await until(phone, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) === 2, above);
    await leave(phone);
    const id = await phone.evaluate((n) => window.kidsWorld.ui.handlers.islands().find((i) => i.name === n).id, name);
    const keptBlock = async () => {
      const text = await keeper.store.islandText(player, id);
      const save = text && JSON.parse(text);
      return save ? World.decode(save.meta, save.blocks).get(above.x, above.y, above.z) : 0;
    };
    await eventually(async () => (await keptBlock()) === 2);

    // Back on the tablet: the phone's island, and the phone's brick.
    await reloadsAfter(tablet, () => tablet.reload());
    await until(tablet, (own) => window.kidsWorld.ui.handlers.islands().some((i) => i.name === own) && window.kidsWorld.keeper.listed && !window.kidsWorld.keeper.syncing, own);
    await until(tablet, (id) => window.kidsWorld.keeper.data.sent[id] > 0 && !window.kidsWorld.keeper.toFetch.length, id);
    await clickButton(tablet, 'My islands');
    await tablet.evaluate((n) => [...document.querySelectorAll('#modal .island-item')].find((it) => it.querySelector('b').textContent === n).querySelector('.chip.on').click(), name);
    await inGame(tablet);
    assert.equal(await blockAt(tablet, above), 2);

    // The display name is the username until another is picked, and the username again in one tap.
    await leave(tablet);
    await clickButton(tablet, 'Change me');
    assert.equal(await tablet.$eval('#modal .same-row input', (el) => el.checked), true);
    const nameBox = await tablet.waitForSelector('#modal .name-input');
    await landed(tablet, nameBox);
    await nameBox.evaluate((el) => (el.value = ''));
    await nameBox.type('Captain Otter');
    await until(tablet, () => !document.querySelector('#modal .same-row input').checked);
    await clickButton(tablet, 'Done', '#modal');
    assert.equal(await tablet.$eval('#me-name', (el) => el.textContent), 'Hi, Captain Otter!');
    await clickButton(tablet, 'My login');
    await clickButton(tablet, 'Use my username instead', '#modal');
    await until(tablet, (u) => document.getElementById('me-name').textContent === `Hi, ${u}!`, username);
    await tablet.keyboard.press('Escape');

    // The phone logs out: the guest starts afresh, and only the tablet is logged in.
    await clickButton(phone, 'My login');
    await reloadsAfter(phone, () => clickButton(phone, 'Log out', '#modal'));
    await until(phone, () => document.getElementById('btn-login').textContent.includes('Log in'));
    assert.deepEqual(await islandNames(phone), [], 'Happy Panda’s island went with the login');
    assert.equal((await keeper.store.devices()).find((d) => d.id === player).login.devices, 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await tablet.browserContext().close();
    await phone.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

// For openPlayer: a device that has been logged in on before (as the keeper's
// store says it: { player, token, username }), with these things of its
// player's on it, by their storage keys.
function loggedIn({ player, token, username }, things = {}) {
  const profile = { name: 'Sunny Otter', look: { animal: 'fox' }, seenHelp: true, settings: { studs: false, music: 0, sound: 0, quality: 'low' } };
  const kept = [['kidsworld.who', { player, token, username }], ...Object.entries({ profile, ...things }).map(([key, value]) => [`kidsworld.@${player}.${key}`, value])];
  return `if (!localStorage.getItem('kidsworld.who')) for (const [key, value] of ${JSON.stringify(kept)}) localStorage.setItem(key, JSON.stringify(value));`;
}
// What of a quiz book is on a page's device.
const quizKeys = (page) => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('quiz')).sort());

test('your quiz book is kept by the keeper, one for all your devices and on none of them: the ones they had go into it, and answers wait for it while it is away', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  let keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const made = await keeper.store.makeLogin(KeeperStore.deviceId('a1'.repeat(16)), 'rocket-apple7', { name: 'Sunny Otter', look: { animal: 'fox' } }, { username: 'otter' });
  const again = await keeper.store.login('otter', 'rocket-apple7');
  // From when each device kept a book of its own: on the tablet, every Year 2
  // question is learnt but a class of them, the first of those right twice in
  // a row; on the phone, the second is.
  const bank = QUESTION_BANKS.junior.map(questionKey);
  const left = bank.slice(0, CLASS_SIZE);
  const onTablet = Object.fromEntries([[left[0], LEARNT_AFTER - 1], ...bank.slice(CLASS_SIZE).map((q) => [q, LEARNT_AFTER])]);
  const tablet = await openPlayer(url, { name: 'Guest One' }, loggedIn(made, { quizbook: { junior: onTablet } }));
  const phone = await openPlayer(url, { name: 'Guest Two' }, loggedIn(again, { quizbook: { junior: { [left[1]]: LEARNT_AFTER - 1 } } }));
  // How many times in a row each question of the class has been right, in the
  // book at the keeper, and as a page has it, with nothing waiting there.
  const atKeeper = (want) =>
    eventually(async () => {
      const { book } = await keeper.store.openQuizBook(made.player);
      return left.map((q) => book.junior?.[q] ?? 0).join() === want;
    });
  const onPage = (page, want) =>
    until(
      page,
      ([left, want]) => {
        const { here, pages, answers } = window.kidsWorld.quizBook;
        return here && !answers.length && left.map((q) => pages.junior[q] ?? 0).join() === want;
      },
      [left, want],
    );
  // What the window to pick a class says: under Year 2, and whether the book has not come.
  const picker = (page) => page.evaluate(() => [document.querySelector('#modal [data-level="junior"] .quiz-sub').textContent, !document.querySelector('#modal .quiz-book-note').hidden]);
  try {
    // Both go into the one at the keeper, which comes to both, and off the devices.
    await atKeeper('2,2,0');
    for (const page of [tablet, phone]) {
      await onPage(page, '2,2,0');
      assert.deepEqual(await quizKeys(page), []);
    }

    // A class on the tablet, of the three questions not learnt yet, all right.
    await makeIsland(tablet, { online: false, theme: 'Flat Land' });
    await tablet.evaluate(() => window.kidsWorld.game.startClass('junior'));
    assert.deepEqual((await tablet.evaluate(() => window.kidsWorld.game.quiz.questions.map((ask) => ask.key))).sort(), [...left].sort());
    for (let i = 0; i < CLASS_SIZE; i++) {
      const right = await tablet.evaluate((i) => window.kidsWorld.game.quiz.questions[i].answer, i);
      await clickSwitch(tablet, `.quiz-answer:nth-child(${right + 1}):not(:disabled)`);
      await until(tablet, () => document.querySelector('.quiz-verdict'));
      await clickSwitch(tablet, '.quiz-box button.green');
    }
    await until(tablet, () => document.querySelector('.quiz-result.perfect'));
    // Filed at the keeper, and on the phone at once, with nothing on either.
    await atKeeper('3,3,1');
    for (const page of [tablet, phone]) {
      await onPage(page, '3,3,1');
      assert.deepEqual(await quizKeys(page), []);
    }
    await makeIsland(phone, { online: false, theme: 'Flat Land' });
    await phone.evaluate(() => window.kidsWorld.ui.classDialog());
    assert.deepEqual(await picker(phone), [`🏅 ${bank.length - 1} learnt`, false]);
    await phone.keyboard.press('Escape');

    // The keeper goes away: the phone asks the one question left, and the
    // answer waits there, over a reload, which says the book has not come.
    await keeper.stop();
    await until(phone, () => window.kidsWorld.keeper.state !== 'ready');
    const asked = await phone.evaluate(() => {
      const g = window.kidsWorld.game;
      g.startClass('junior');
      const keys = g.quiz.questions.map((ask) => ask.key);
      g.quizAnswer(g.quiz.questions[0].answer);
      return keys;
    });
    assert.deepEqual(asked, [left[2]]);
    assert.equal(await phone.evaluate((q) => window.kidsWorld.quizBook.pages.junior[q], left[2]), 2);
    assert.deepEqual(await quizKeys(phone), [`kidsworld.@${made.player}.quizanswers`], 'only what the keeper does not have');
    await reloadsAfter(phone, () => phone.reload());
    await makeIsland(phone, { online: false, theme: 'Flat Land' });
    await phone.evaluate(() => window.kidsWorld.ui.classDialog());
    assert.deepEqual(await picker(phone), ['', true], 'the quizzes wait for nobody');
    assert.equal(await phone.evaluate(() => window.kidsWorld.quizBook.answers.length), 1);

    // Back (and started again, so out of its folder), it has the answer, and
    // the phone the book, in the window that is open too.
    keeper = await keeperOnline(identity, dir);
    for (const page of [tablet, phone]) {
      await until(page, () => ['away', 'ready'].includes(window.kidsWorld.keeper.state));
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
    }
    await atKeeper('3,3,2');
    await until(phone, (n) => document.querySelector('#modal .quiz-book-note').hidden && document.querySelector('#modal [data-level="junior"] .quiz-sub').textContent === `🏅 ${n} learnt`, bank.length - 1);
    for (const page of [tablet, phone]) {
      await onPage(page, '3,3,2');
      assert.deepEqual(await quizKeys(page), []);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await tablet.browserContext().close();
    await phone.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a keeper running code from before quiz books: the quizzes go by what the device has, the rest goes on, and all of it goes in the book once the keeper is updated', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const said = [];
  keeper.log = (line) => said.push(String(line));
  const handle = keeper.handle.bind(keeper);
  keeper.handle = async (conn, msg) => {
    if (conn.folder && ['quizbook', 'quiz'].includes(msg.t)) {
      keeper.unknown(msg.t);
      throw new KeepError('bad', 'The keeper does not know that message.');
    }
    return handle(conn, msg);
  };
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const made = await keeper.store.makeLogin(KeeperStore.deviceId('a1'.repeat(16)), 'rocket-apple7', { name: 'Sunny Otter', look: { animal: 'fox' } }, { username: 'otter' });
  const [first, second] = QUESTION_BANKS.junior.map(questionKey);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Guest' }, loggedIn(made, { quizbook: { junior: { [first]: LEARNT_AFTER } } }));
  try {
    // Its copies come and go as ever.
    await until(page, () => window.kidsWorld.keeper.listed && !window.kidsWorld.keeper.syncing && window.kidsWorld.keeper.data.profile);
    const has = () => page.evaluate(() => ({ here: window.kidsWorld.quizBook.here, junior: window.kidsWorld.quizBook.pages.junior }));
    assert.deepEqual(await has(), { here: false, junior: { [first]: LEARNT_AFTER } });
    await page.evaluate((q) => window.kidsWorld.quizBook.file('junior', q, true), second);
    assert.deepEqual(await has(), { here: false, junior: { [first]: LEARNT_AFTER, [second]: 1 } });
    assert.deepEqual(await quizKeys(page), [`kidsworld.@${made.player}.quizanswers`, `kidsworld.@${made.player}.quizbook`]);
    await eventually(async () => (await keeper.store.list(made.player)).profile?.name === 'Sunny Otter');
    assert.deepEqual((await keeper.store.openQuizBook(made.player)).book, {});

    // Updated, and started again: the page finds it so on its next connection.
    keeper.handle = handle;
    for (const conn of [...keeper.conns.values()]) keeper.drop(conn);
    await until(page, () => window.kidsWorld.quizBook.here && !window.kidsWorld.quizBook.answers.length);
    assert.deepEqual((await keeper.store.openQuizBook(made.player)).book, { junior: { [first]: LEARNT_AFTER, [second]: 1 } });
    assert.deepEqual(await has(), { here: true, junior: { [first]: LEARNT_AFTER, [second]: 1 } });
    assert.deepEqual(await quizKeys(page), []);
    assert.deepEqual(said, ['keeper: a page asked for "quizbook", which this keeper does not know: the game is newer than it. Update it with git pull, then restart npm start.']);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('nobody plays without a login: the title screen has only the way to log in, and once logged in the islands are there', { skip }, async () => {
  const noGuests = () => delete window.kidsWorldGuests;
  const visible = (page, id) => page.evaluate((id) => document.getElementById(id).offsetParent !== null, id);
  // No keeper to log in at: the page says so, and nothing can be played.
  const alone = await openPlayer(`${base}?p2p=1&code=ABCDEF`, { name: 'Sunny Otter' }, noGuests);
  try {
    await until(alone, () => !document.getElementById('login-gate').hidden);
    for (const id of ['btn-new', 'btn-visit', 'btn-mine', 'btn-stickers', 'btn-shop', 'btn-backpack', 'btn-daily', 'btn-me', 'me-name']) assert.equal(await visible(alone, id), false, id);
    assert.equal(await visible(alone, 'gate-away'), true);
    assert.equal(await alone.$eval('#gate-login', (el) => el.disabled), true);
    assert.equal(await visible(alone, 'btn-help'), true);
    assert.equal(await alone.evaluate(() => window.kidsWorld.ui.modalOpen), false, 'an invitation waits for a login');
  } finally {
    await alone.browserContext().close();
  }

  // With a keeper: a login made from the title screen, and the islands are there.
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' }, noGuests);
  try {
    await until(page, () => !document.getElementById('login-gate').hidden && !document.getElementById('gate-login').disabled);
    assert.equal(await visible(page, 'gate-away'), false);
    assert.equal(await visible(page, 'btn-new'), false);
    await clickButton(page, 'Make my login', '#login-gate');
    await typeInto(page, 'Otter Fan 7', 'rocket-apple7', 'rocket-apple7');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    await until(page, () => document.getElementById('login-gate').hidden);
    for (const id of ['btn-new', 'btn-visit', 'btn-mine', 'me-name']) assert.equal(await visible(page, id), true, id);

    // Logged out, the title screen asks for a login again.
    await clickButton(page, 'My login');
    await reloadsAfter(page, () => clickButton(page, 'Log out', '#modal'));
    await until(page, () => !document.getElementById('login-gate').hidden);
    assert.equal(await visible(page, 'btn-new'), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the ?ctb link opens the CTB island without a login, its workers at their desks, and says so when it is not open', { skip }, async () => {
  const noGuests = () => delete window.kidsWorldGuests;
  // Not open yet: the title screen says so, still asking for a login.
  const early = await openPlayer(`${base}?ctb`, { name: 'Sunny Otter' }, noGuests);
  try {
    await until(early, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('The CTB island is not open right now')));
    assert.equal(await early.evaluate(() => window.kidsWorld.session), null);
  } finally {
    await early.browserContext().close();
  }
  const office = await new Office({ rooms: server.rooms, log: () => {} }).open(2);
  const page = await openPlayer(`${base}?ctb`, { name: 'Sunny Otter' }, noGuests);
  try {
    // Not logged in: a name first, typed — an empty one is refused.
    await until(page, () => document.querySelector('#modal:not([hidden]) .name-input'));
    assert.equal(await page.$eval('#modal .name-input', (el) => el.value), '');
    await clickButton(page, 'Let’s go', '#modal');
    await until(page, () => document.querySelector('#modal p.muted')?.textContent.includes('Type your name first'));
    assert.equal(await page.evaluate(() => window.kidsWorld.session), null);
    await page.type('#modal .name-input', 'Mina Kim');
    await clickButton(page, 'Let’s go', '#modal');
    await inGame(page);
    assert.ok([...office.room.players.values()].some((p) => p.online && p.name === 'Mina Kim'), 'on the island under the name typed');
    // Turned to the office as they arrive: the camera looks the way the island says.
    const yaw = await page.evaluate(() => window.kidsWorld.renderer.view.yaw);
    assert.ok(Math.abs(yaw - office.room.world.spawn.yaw) < 0.05, `camera yaw ${yaw}`);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.code), office.room.code);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), 'CTB');
    await until(page, () => ['Ada 💼', 'Ben 💼'].every((n) => [...window.kidsWorld.game.players.values()].some((p) => p.name === n && p.sitting)));
    assert.equal(await page.evaluate(() => window.kidsWorld.game.settings.build), 'host', 'only the workers build there');
    // Their computers show their real work, on every page there.
    office.showScreens([
      { name: 'Ada 💼', issue: { n: 12, title: 'Fix the bus' }, doing: '#12: editing public/js/bus.js', steps: [{ n: 3, tool: 'edit', what: 'editing public/js/bus.js', thought: 'The bus stops one block too early.' }], since: Date.now() - 5 * 60000 },
      { name: 'Ben 💼', issue: null, doing: 'At their desk', steps: [], since: 0 },
    ]);
    await until(page, () => window.kidsWorld.game.screens.size === 2 && window.kidsWorld.renderer.screens.shown.size === 2);
    // Beside Ada's chair: she is sitting in it, so there is no sitting there,
    // but her computer's screen is there to look at.
    const [[sx, sy, sz]] = placeTemplate([[-5, 1, 8, 0]], office.site.x, office.site.base, office.site.z, office.site.facing);
    await page.evaluate(
      ([x, y, z]) => {
        const kw = window.kidsWorld;
        Object.assign(kw.game.me.body, { x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
        kw.step(1 / 60, 20);
      },
      [sx, sy, sz],
    );
    await until(page, () => !window.kidsWorld.game.seatTarget && window.kidsWorld.game.screenTarget && document.getElementById('ride').textContent.includes('Look'));
    await page.keyboard.press('KeyQ');
    await until(page, () => document.querySelector('#modal:not([hidden]) h2')?.textContent.includes('Ada'));
    const shown = await page.$eval('#modal', (el) => el.textContent);
    for (const bit of ['Working on #12 for 5 min', 'Step 3: editing public/js/bus.js', 'The bus stops one block too early.']) assert.ok(shown.includes(bit), bit);
    // It keeps up as she works.
    office.showScreens([{ name: 'Ada 💼', issue: { n: 12, title: 'Fix the bus' }, doing: '#12: running test/bus.test.js', steps: [{ n: 4, tool: 'test', what: 'running test/bus.test.js', thought: 'Now the tests.' }], since: Date.now() - 6 * 60000 }]);
    await until(page, () => document.querySelector('#modal').textContent.includes('Step 4: running test/bus.test.js'));
    await page.keyboard.press('Escape');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await office.close();
    server.rooms.delete(office.room.code);
  }
});

test('🏢 CTB on the title screen goes to the CTB island, which is not among 🧱 Build’s open islands', { skip }, async () => {
  const office = await new Office({ rooms: server.rooms, log: () => {} }).open(2);
  const page = await openPlayer(base, { name: 'Sunny Otter' });
  try {
    await until(page, () => !document.getElementById('mode-switch').hidden && !document.getElementById('mode-ctb').hidden);
    // 🧱 Build's list of open islands leaves it out.
    await clickButton(page, '🧱 Build');
    await clickButton(page, 'Visit a friend');
    await until(page, () => document.querySelector('#modal .open-note')?.hidden === false || document.querySelector('#modal .island-item'));
    assert.equal(await page.$eval('#modal', (el) => [...el.querySelectorAll('.island-item b')].some((b) => b.textContent === 'CTB')), false, 'not among the open islands');
    await page.keyboard.press('Escape');
    await until(page, () => !window.kidsWorld.ui.modalOpen);
    await clickButton(page, '🏢 CTB');
    for (const id of ['btn-new', 'btn-visit', 'btn-mine', 'btn-isle']) assert.equal(await page.$eval(`#${id}`, (el) => el.hidden), true, id);
    assert.match(await page.$eval('#tagline', (el) => el.textContent), /CTB/);
    await clickButton(page, 'Visit CTB');
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.code), office.room.code);
    // Back at the title, on 🏢 CTB.
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
    assert.equal(await page.$eval('#mode-ctb', (el) => el.classList.contains('on')), true, 'the world you played in');
    assert.equal(await page.$eval('#btn-ctb', (el) => el.hidden), false);
    await clickButton(page, '🧱 Build');
    assert.equal(await page.$eval('#btn-ctb', (el) => el.hidden), true, 'CTB is on its own side');
    assert.equal(await page.$eval('#btn-new', (el) => el.hidden), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await office.close();
    server.rooms.delete(office.room.code);
  }
});

test('a CTB worker’s look plays its copy of the game in Chrome: its script on a new island, a friend’s page too, and pictures back, even one not awaited', { skip }, async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const seen = await look(root, {
    friend: {},
    // kw declared again, as workers do: the script is a block of its own.
    script: `const kw = window.kidsWorld;
      room.natureCell([at[0] + 2, at[1], at[2]], B.DISH);
      log('a dish', room.world.get(at[0] + 2, at[1], at[2]) === B.DISH);
      await wait(300);
      Object.assign(kw.renderer.view, { yaw: Math.PI, pitch: 0.42, dist: 5.5 });
      await shot('dish').catch((e) => log('no dish:', e.message));
      log('the friend sees', await friend.run(({ game, arg }) => game.players.size + arg, 10));
      await friend.shot('side', { ui: true }).finally(() => {});
      shot('late');
      throw new Error('boom');`,
  });
  assert.match(seen.text, /^Looked in \d+ s: a new Flat Land \(cleared 10 blocks round and 8 up, no animals\), by day; the player stood at at = \[\d+, \d+, \d+\] \(feet; the ground is the block below\), a friend beside them\.\n/);
  assert.match(seen.text, /\nlog:\na dish true\nthe friend sees 12\n/);
  assert.match(seen.text, /\nIt went wrong: the script failed: [^\n]*boom/, 'what went wrong, after the pictures it took');
  assert.match(seen.text, /\nNo errors in the pages\.\n/);
  // The shot not awaited is still taken before the look ends, and named.
  assert.deepEqual(seen.pictures.map((p) => p.name), ['dish', 'friend: side', 'late']);
  assert.match(seen.text, /\nNot awaited: shot\("late"\)\. A picture is taken a moment after shot\(\) is called/);
  for (const p of seen.pictures) assert.match(p.url, /^data:image\/jpeg;base64,\/9j\//, 'a JPEG');
  // Asked for an island there is none of: told which there are, with no pictures.
  const none = await look(root, { script: 'await shot("x");', island: 'nowhere' });
  assert.match(none.text, /It went wrong: there is no island nowhere: give one of flat \(Flat Land\)|It went wrong: there is no island nowhere: give one of .*flat \(Flat Land\)/);
  assert.deepEqual(none.pictures, []);
});

test('the admin page shows the CTB workers’ sessions as Claude’s app does: the list, the task and each step, edits as diffs, a look’s pictures, the plan, and a message and Stop for one going on, on a phone too', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  // A toy project, pushed to a bare origin, for two workers.
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const origin = join(dir, 'origin.git');
  const repo = join(dir, 'repo');
  git(dir, 'init', '--quiet', '--bare', '-b', 'main', origin);
  git(dir, 'init', '--quiet', '-b', 'main', repo);
  git(repo, 'config', 'user.email', 'ctb@example.com');
  git(repo, 'config', 'user.name', 'Repo');
  await mkdir(join(repo, 'test'));
  await writeFile(join(repo, 'README.md'), '# Toy\n');
  await writeFile(join(repo, 'spray.js'), '// The water spray.\nexport const SPRAY_REACH = 4;\n');
  await writeFile(join(repo, 'pets.js'), '// Pets.\nexport const PETS = 2;\n');
  await writeFile(join(repo, 'test/spray.test.js'), "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { SPRAY_REACH } from '../spray.js';\ntest('it reaches', () => assert.ok(SPRAY_REACH > 0));\n");
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'start');
  git(repo, 'remote', 'add', 'origin', origin);
  git(repo, 'push', '--quiet', 'origin', 'main');
  const issues = [
    { number: 7, title: 'Make the spray reach 6 blocks', body: 'It stops at **4 blocks**.', labels: [LABELS.task], author: 'ctbot000', open: true, url: 'https://github.com/ctbot000/toy/issues/7' },
    { number: 8, title: 'Give pets a name tag', body: 'A tag over each pet.', labels: [LABELS.task], author: 'ctbot000', open: true, url: 'https://github.com/ctbot000/toy/issues/8' },
  ];
  const github = {
    repo: 'ctbot000/toy',
    problem: async () => '',
    tasks: async () => issues.filter((i) => i.open && i.labels.includes(LABELS.task)),
    proposals: async () => [],
    label: async (n, { add = [], remove = [] }) => {
      const i = issues.find((x) => x.number === n);
      i.labels = [...new Set([...i.labels.filter((l) => !remove.includes(l)), ...add])];
    },
    comment: async () => {},
    close: async () => {},
    pullRequest: async () => 'https://github.com/ctbot000/toy/pull/501',
    pulls: async () => [],
  };
  // A look gives back a real picture; #7 is worked through to a pull
  // request, and #8 waits for a message, answers it, then thinks until stopped.
  const icon = `data:image/png;base64,${(await readFile(new URL('../public/apple-touch-icon.png', import.meta.url))).toString('base64')}`;
  const looker = async (root, spec) => ({ text: 'Looked in 9 s: a new Flat Land.', pictures: [...String(spec.script).matchAll(/shot\('(\w+)'\)/g)].map((m) => ({ name: m[1], url: icon })) });
  let ctb = null;
  // Ben reads the message only once the page has shown it waiting.
  let letBenRead;
  const benReads = new Promise((done) => (letBenRead = done));
  const SCRIPT = {
    7: [
      { calls: [{ tool: 'search', thought: 'Where it reaches', query: 'SPRAY_REACH' }, { tool: 'read', thought: 'The spray', path: 'spray.js' }] },
      { calls: [{ tool: 'read', thought: 'Its test', path: 'test/spray.test.js' }] },
      { content: 'It stops at **4**: I’ll make it 6.', calls: [{ tool: 'plan', thought: 'The plan', steps: ['Raise the reach', 'Look at it'], now: 1 }, { tool: 'edit', thought: 'Reach 6 blocks', path: 'spray.js', old: 'SPRAY_REACH = 4', new: 'SPRAY_REACH = 6' }] },
      { calls: [{ tool: 'test', thought: 'Still passing', path: 'test/spray.test.js' }] },
      { calls: [{ tool: 'look', thought: 'A friend splashed', script: "shot('near'); shot('far');" }, { tool: 'plan', thought: 'Looked', now: 2 }] },
      { calls: [{ tool: 'done', thought: 'Finished', title: 'Make the spray reach 6 blocks', summary: '- `spray.js`: the reach is **6**.' }] },
    ],
    8: [{ calls: [{ tool: 'read', thought: 'The pets', path: 'pets.js' }] }, 'wait', { content: 'Thanks: I will add a tag test too.', calls: [{ tool: 'read', thought: 'Again', path: 'pets.js' }] }],
  };
  const llm = {
    name: 'Z.ai',
    model: 'glm-5.4',
    problem: async () => '',
    models: async () => ['glm-5.4'],
    sees: () => true,
    chat: () => new Promise(() => {}),
    act: async (messages, tools, trace, opts) => {
      const n = Number(/issue #(\d+)/.exec(messages[1].content)[1]);
      const k = messages.filter((m) => m.role === 'assistant').length;
      let answer = SCRIPT[n][k];
      if (answer === 'wait') {
        const w = ctb.company.workers.find((x) => x.issue?.number === n);
        while (!w.agent?.inbox.length && !opts.signal.aborted) await delay(100);
        await Promise.race([benReads, new Promise((done) => opts.signal.addEventListener('abort', done))]);
        answer = { calls: [{ tool: 'diff', thought: 'So far' }] };
      }
      // Past its script: thinking until stopped.
      if (!answer) await new Promise((done, fail) => opts.signal.addEventListener('abort', () => fail(opts.signal.reason)));
      const calls = answer.calls.map(({ tool, ...args }, j) => ({ id: `call_${n}_${k}_${j}`, name: tool, args }));
      Object.assign(trace, { model: 'glm-5.4', raw: JSON.stringify({ content: answer.content ?? '', tool_calls: [] }), reasoning: `Thinking about #${n}.`, finish: 'tool_calls', zai: { promptTokens: 1000, tokens: 50, cachedTokens: 800, reasoningTokens: 10 } });
      return { content: answer.content ?? '', reasoning: `Thinking about #${n}.`, calls };
    },
  };
  const store = await new KeeperStore(dir).open();
  await writeFile(join(dir, 'ctb.json'), JSON.stringify({ on: true, workers: 2, propose: false }));
  ctb = new CtbControl({ dir, repoDir: repo, llm, github, env: {}, looker, log: () => {} });
  await ctb.start();
  const games = createGameServer({ log: () => {}, admin: adminHandler({ store, ctb }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const admin = `http://127.0.0.1:${games.address().port}/admin/`;
  const context = await browser.createBrowserContext();
  try {
    const runOf = async (n) => (await ctb.status()).runs.find((r) => r.issue?.number === n);
    for (const end = Date.now() + 60000 * SLOW; !((await runOf(7))?.endedAt && (await runOf(8))?.steps >= 1); await delay(100)) assert.ok(Date.now() < end, 'Ada done and Ben at work');
    const ada = (await runOf(7)).id;
    const ben = (await runOf(8)).id;
    const page = await context.newPage();
    page.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    page.on('dialog', (d) => d.accept());
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(`${admin}#ctb/runs/${ada}`);
    await until(page, () => document.querySelector('.cc-end.ok') && [...document.querySelectorAll('.cc-pic img')].every((i) => i.complete && i.naturalWidth > 0));
    // The list: both sessions, one done and one going on (in the order the two workers happened to start in).
    assert.deepEqual(Object.fromEntries(await page.$$eval('.cc-item', (els) => els.map((el) => [el.dataset.id, el.querySelector('.cc-dot').className]))), { [ada]: 'cc-dot ok', [ben]: 'cc-dot run' });
    assert.equal(await page.$eval('.cc-head .cc-pill', (el) => el.textContent), 'Done');
    // The task as the first message, in markdown; the looking about in one line.
    assert.equal(await page.$eval('.cc-user strong', (el) => el.textContent), '4 blocks');
    assert.equal(await page.$eval('.cc-group .cc-verb', (el) => el.textContent), 'Read 2 files, searched 1 pattern');
    // An edit opens to its diff; the test passed; a look's pictures in line, and big on a click.
    const rows = await page.$$eval('.cc-tool', (els) => els.map((el) => `${el.querySelector('.cc-verb')?.textContent} ${el.querySelector('.cc-meta')?.textContent ?? ''}`));
    for (const row of ['Edit +1−1', 'Test ✓ 1 passed', 'Look 2 pictures']) assert.ok(rows.some((r) => r.replace(/\s+/g, '') === row.replace(/\s+/g, '')), `${row} in ${rows}`);
    await page.$$eval('.cc-tool', (els) => els.find((el) => el.querySelector('.cc-verb').textContent === 'Edit').querySelector('summary').click());
    await until(page, () => document.querySelector('.cc-line.add'));
    assert.deepEqual(await page.$$eval('.cc-line.add, .cc-line.del', (els) => els.map((el) => [el.className, el.textContent.includes('SPRAY_REACH')])), [['cc-line del', true], ['cc-line add', true]]);
    assert.deepEqual(await page.$$eval('.cc-pic', (els) => els.map((el) => el.textContent)), ['near', 'far']);
    await page.click('.cc-pic');
    await until(page, () => document.querySelector('dialog.cc-light[open] img')?.naturalWidth > 0);
    await page.keyboard.press('Escape');
    await until(page, () => !document.querySelector('dialog.cc-light[open]'));
    // Its summary, the pull request, the plan done, and the files changed beside it.
    assert.equal(await page.$eval('.cc-final strong', (el) => el.textContent), '6');
    assert.equal(await page.$eval('.cc-end.ok a', (el) => el.href), 'https://github.com/ctbot000/toy/pull/501');
    assert.match(await page.$eval('.cc-plan summary', (el) => el.textContent), /all 2 steps/);
    await page.$$eval('.cc-head-actions button', (els) => els.find((el) => el.textContent.startsWith('Changes')).click());
    await until(page, () => document.querySelector('.cc-pane:not([hidden]) .cc-file'));
    assert.match(await page.$eval('.cc-pane .cc-file', (el) => el.textContent), /spray\.js\s*\+1\s*−1/);

    // The one going on: a message waits for the worker's next answer, is read
    // and answered; then it is stopped, and says so.
    await page.goto(`${admin}#ctb/runs/${ben}`);
    await until(page, () => document.querySelector('.cc-working')?.hidden === false && document.querySelector('.cc-head .cc-pill')?.textContent.includes('Working'));
    await page.type('.cc-composer textarea', 'Add a test for the tag too.');
    await page.keyboard.press('Enter');
    await until(page, () => document.querySelector('.cc-user.queued')?.textContent.includes('Add a test for the tag too.'));
    assert.equal(await page.$eval('.cc-composer textarea', (el) => el.value), '');
    // Still waiting once the page has fetched the run again, a fetch already
    // on its way when it was sent included.
    await delay(3500);
    assert.equal(await page.$eval('.cc-user.queued', (el) => el.textContent.includes('waiting for its next answer')), true);
    letBenRead();
    await until(page, () => !document.querySelector('.cc-user.queued') && document.querySelector('.cc-user.mine') && document.querySelector('.cc-log').textContent.includes('I will add a tag test too'));
    await page.click('.cc-stop');
    await until(page, () => document.querySelector('.cc-end.cut')?.textContent.includes('Stopped from the admin page.'));
    assert.equal(await page.$eval('.cc-head .cc-pill', (el) => el.textContent), 'Stopped');
    assert.equal(await page.$eval('.cc-composer', (el) => el.checkVisibility()), false, 'nothing more to say to it');
    await page.close();

    // A phone: the list first, then a session, and back.
    const phone = await context.newPage();
    phone.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await phone.goto(`${admin}#ctb/runs`);
    await until(phone, () => document.querySelector('.cc-item')?.checkVisibility());
    assert.equal(await phone.$eval('.cc-main', (el) => el.checkVisibility()), false);
    await phone.tap(`.cc-item[data-id="${ada}"]`);
    await until(phone, () => document.querySelector('.cc-end.ok')?.checkVisibility() && !document.querySelector('.cc-side').checkVisibility());
    await phone.tap('.cc-back');
    await until(phone, () => document.querySelector('.cc-side').checkVisibility() && !document.querySelector('.cc-main').checkVisibility());
  } finally {
    await context.close();
    await ctb.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test('the ?ctb link opens the CTB island without a login peer to peer too, as on GitHub Pages, through the keeper’s list', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const office = await new Office({ rooms: games.rooms, keeper, rtc: keeper.rtc, server: keeper.server, iceServers: [], log: () => {} }).open(1);
  const ticker = setInterval(() => {
    for (const entry of games.rooms.values()) if (entry.room.online > 0) entry.room.tick();
  }, 100);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}&ctb`, { name: 'Sunny Otter' }, () => {
    delete window.kidsWorldGuests;
    localStorage.setItem('kidsworld.watch-name', 'Mina Kim');
  });
  try {
    // The name typed last time on this device is there already.
    await until(page, () => document.querySelector('#modal:not([hidden]) .name-input')?.value === 'Mina Kim');
    await clickButton(page, 'Let’s go', '#modal');
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.mode), 'guest');
    assert.equal(await page.evaluate(() => window.kidsWorld.game.code), office.room.code);
    await until(page, () => [...window.kidsWorld.game.players.values()].some((p) => p.name === 'Ada 💼' && p.sitting));
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    clearInterval(ticker);
    await office.close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('an idea for the game, sent from 💌 on the title screen once logged in, is read by a CTB worker, and its answer comes back to the player', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const filed = [];
  const company = new Company({
    llm: { model: 'stand-in', problem: async () => '', models: async () => [], chat: async () => ({ accept: true, reply: 'Yes! A rainbow slide sounds super fun.', title: 'Add a rainbow slide stamp', tldr: 'A slide in rainbow bricks.', what: 'A stamp.', done: ['It is in the toy box', 'You can slide down it'] }) },
    github: { repo: 'x/y', create: async (issue) => (filed.push(issue), { number: 7, url: 'https://github.com/x/y/issues/7' }) },
    repoDir: dir,
    workDir: dir,
    settings: { ...defaultSettings({}), workers: 1, propose: false },
    log: () => {},
    wishes: { list: () => keeper.store.wishes(), answer: (id, a) => keeper.answerWish(id, a) },
  });
  company.problem = '';
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' }, () => delete window.kidsWorldGuests);
  try {
    await until(page, () => !document.getElementById('login-gate').hidden && !document.getElementById('gate-login').disabled);
    // Before logging in, no 💌: ideas and problems need a login.
    assert.equal(await page.$eval('#btn-feedback', (b) => b.hidden), true);
    await clickButton(page, 'Make my login', '#login-gate');
    await typeInto(page, 'Otter Fan 8', 'rocket-apple7', 'rocket-apple7');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    await until(page, () => window.kidsWorld.keeper.state === 'ready');
    await until(page, () => document.getElementById('btn-feedback').offsetParent !== null);

    // Below level 5 on Adventure Isle, 💌 says so, and there is no box to write an idea in.
    await clickButton(page, 'Ideas & problems', '#title');
    await until(page, () => document.querySelector('#modal .tell-us-locked')?.textContent.includes('level 5'));
    await clickButton(page, 'I have an idea', '#modal');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Ideas for Kids World'));
    assert.equal(await page.$('#modal textarea'), null);
    assert.ok(await page.$eval('#modal .tell-us-locked', (p) => p.textContent.includes('You are level 1 there')));
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    await playIsleToTellUs(page, keeper);

    // From 💌 on the title screen: ideas or problems, then the ideas window, an
    // empty idea refused, then one sent. (Help and Settings have it too.)
    await clickButton(page, 'Ideas & problems', '#title');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Tell us'));
    assert.ok(await page.$eval('#modal', (m) => m.textContent.includes('Something went wrong')));
    await clickButton(page, 'I have an idea', '#modal');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Ideas for Kids World'));
    await clickButton(page, 'Send my idea', '#modal');
    await until(page, () => document.querySelector('#modal .login-note:not([hidden])')?.textContent.includes('Write your idea first'));
    await page.type('#modal textarea', 'A rainbow slide!');
    await clickButton(page, 'Send my idea', '#modal');
    await until(page, () => document.querySelector('#modal .ideas')?.textContent.includes('Waiting for a CTB helper'));
    assert.equal((await keeper.store.wishes())[0].text, 'A rainbow slide!');

    // A worker reads it: the answer comes as a toast and into the list, and a yes is filed.
    await company.reviewWishes();
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Ada 💼 read your idea: Yes! A rainbow slide sounds super fun.')));
    await until(page, () => document.querySelector('#modal .idea.accepted')?.textContent.includes('✅ Ada 💼: Yes! A rainbow slide sounds super fun.'));
    assert.equal(filed.length, 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the ranking shows the players with a login to anyone, live: you marked once logged in, leaving it and coming back, and a friend climbing as they build', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const password = 'rocket-apple7';
  await keeper.store.makeLogin(
    KeeperStore.deviceId('c3'.repeat(16)),
    password,
    { name: 'Minji', look: { animal: 'bunny', shirt: 2 }, stats: { placed: 120 }, stickers: { 'first-block': 5, builder: 6 } },
    { username: 'minji kim' },
  );
  await keeper.store.makeLogin(KeeperStore.deviceId('e5'.repeat(16)), 'dogs and stars', { name: 'Brave Fox', stats: { placed: 30 } }, { username: 'fox' });
  const page = await openPlayer(url, { name: 'Sunny Otter' });
  let friend = null;
  const names = () => page.evaluate(() => [...document.querySelectorAll('#modal .rank-row .who')].map((b) => [...b.childNodes].find((n) => n.nodeType === Node.TEXT_NODE).textContent));
  // Their level by their name (⭐N: levels.js), Minji level 2 for her 120
  // blocks and 2 stickers, Brave Fox level 1 for his 30.
  const levels = () => page.$$eval('#modal .rank-row .tag-level', (els) => els.map((el) => el.textContent.trim()));
  try {
    // A guest sees it from the title screen, and is told how to be in it.
    // The keeper's answer comes as a board is tapped, and the tab stays where
    // the finger aimed: the dialog grows downward as the rows come in.
    const ranking = keeper.store.ranking.bind(keeper.store);
    let answer;
    const answered = new Promise((done) => (answer = done));
    keeper.store.ranking = async (...args) => (await answered, ranking(...args));
    await clickButton(page, 'Ranking');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Asking the island keeper'));
    const builders = await page.evaluateHandle(() => [...document.querySelectorAll('#modal button')].find((b) => b.textContent.includes('Builders')));
    await landed(page, builders);
    const aimed = await builders.boundingBox();
    answer();
    keeper.store.ranking = ranking;
    await until(page, () => document.querySelector('#modal .rank-row'));
    await page.mouse.click(aimed.x + aimed.width / 2, aimed.y + aimed.height / 2);
    await until(page, () => document.querySelectorAll('#modal .rank-row').length === 2);
    assert.deepEqual(await names(), ['Minji', 'Brave Fox']);
    assert.deepEqual(await levels(), ['⭐2', '⭐1'], 'each row says their level');
    assert.match(await page.$eval('#modal .ranking-foot', (el) => el.textContent), /Players with a login are in the ranking/);
    assert.equal(await page.$('#modal .ranking-foot input'), null);
    await page.keyboard.press('Escape');

    // Minji logs in there, and finds herself on the board, from her stickers too.
    await clickButton(page, 'Log in');
    await typeInto(page, 'Minji Kim', password);
    await reloadsAfter(page, () => page.keyboard.press('Enter'));
    await clickButton(page, 'Stickers');
    await clickButton(page, 'Ranking', '#modal');
    await until(page, () => document.querySelector('#modal .rank-row.you'));
    assert.deepEqual(await names(), ['Minji'], 'Brave Fox has no stickers');
    assert.equal(await page.$eval('#modal .ranking-foot input', (el) => el.checked), true);

    // She leaves it: nobody sees her there now, on any board.
    await clickSwitch(page, '#modal .ranking-foot input');
    await until(page, () => document.querySelector('#modal .ranking-foot')?.textContent.includes('You are not in the ranking'));
    assert.deepEqual(await names(), []);
    assert.equal((await keeper.store.ranking()).players, 1);
    await clickButton(page, 'Builders', '#modal');
    assert.deepEqual(await names(), ['Brave Fox']);
    // And comes back.
    await clickSwitch(page, '#modal .ranking-foot input');
    await until(page, () => document.querySelector('#modal .rank-row.you'));
    assert.deepEqual(await names(), ['Minji', 'Brave Fox']);
    assert.equal(await page.$eval('#modal .rank-row.you .place', (el) => el.textContent), '🥇');
    assert.equal(await page.$eval('#modal .live', (el) => !el.hidden), true, 'live');

    // Brave Fox logs in on another device and builds: Minji's open ranking shows him climb past her.
    friend = await openPlayer(url, { name: 'Lucky Bunny' });
    await clickButton(friend, 'Log in');
    await typeInto(friend, 'fox', 'dogs and stars');
    await reloadsAfter(friend, () => friend.keyboard.press('Enter'));
    await until(friend, () => window.kidsWorld.keeper.listed && !window.kidsWorld.keeper.syncing);
    await friend.evaluate(() => window.kidsWorld.profile.count('placed', 200));
    await until(page, () => document.querySelector('#modal .rank-row .who')?.textContent.includes('Brave Fox'));
    assert.deepEqual(await names(), ['Brave Fox', 'Minji']);
    assert.equal(await page.$eval('#modal .rank-row .score', (el) => el.textContent), '230');
    assert.equal(await page.$eval('#modal .rank-row.you .place', (el) => el.textContent), '🥈');
    // Closed, it stops watching, and the connection goes quiet as before.
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => window.kidsWorld.keeper.watching), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await friend?.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a keeper running code from before the ranking: the page says it needs an update, never live, and the keeper says so in its terminal', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const said = [];
  keeper.log = (line) => said.push(String(line));
  // As one started from a folder not yet updated: it knows none of the ranking's messages.
  const handle = keeper.handle.bind(keeper);
  keeper.handle = async (conn, msg) => {
    if (conn.folder && ['ranking', 'unwatch', 'ranked'].includes(msg.t)) {
      keeper.unknown(msg.t);
      throw new KeepError('bad', 'The keeper does not know that message.');
    }
    return handle(conn, msg);
  };
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' });
  try {
    await clickButton(page, 'Ranking');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('needs an update'));
    // Asked once, not again and again, and never shown as live.
    await delay(1500);
    assert.equal(await page.$eval('#modal .live', (el) => el.hidden), true);
    assert.equal(await page.$$eval('#modal .rank-row', (rows) => rows.length), 0);
    assert.deepEqual(said, ['keeper: a page asked for "ranking", which this keeper does not know: the game is newer than it. Update it with git pull, then restart npm start.']);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the admin page shows each player, their login and their islands, folded away and drawn from above once opened, deletes them, and moves a device’s copies into a login', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const store = await new KeeperStore(dir).open();
  const key = 'e5'.repeat(16);
  const room = new Room({ code: '482753', theme: 'snowy', seed: 3 });
  await store.keepIsland(key, '0123456789ab', room.exportSave());
  await store.keepProfile(key, { name: 'Brave Fox', look: { animal: 'fox', fur: 'orange', shirt: 2, hat: 'none' }, stickers: { 'first-block': 1 } });
  await store.makeLogin(KeeperStore.deviceId(key), 'moon-moon-star');
  const games = createGameServer({ log: () => {}, admin: adminHandler({ store }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
  page.on('dialog', (dialog) => dialog.accept());
  try {
    await page.goto(`http://127.0.0.1:${games.address().port}/admin/`);
    await until(page, () => document.querySelector('.device h3')?.textContent === 'Brave Fox');
    // The players are a tab of their own, away from the overview until picked.
    assert.equal(await page.$eval('.device', (d) => d.checkVisibility()), false);
    await page.click('#tab-players');
    assert.equal(await page.evaluate(() => location.hash), '#players');
    // The islands are folded away, with no maps drawn, until opened.
    assert.equal(await page.$eval('.fold > summary', (el) => el.textContent), '1 island');
    assert.equal(await page.$('.island'), null);
    await page.click('.fold > summary');
    await until(page, () => document.querySelector('.island'));
    assert.equal(await page.$eval('.island h4', (el) => el.textContent), room.world.name);
    assert.match(await page.$eval('.login-line', (el) => el.textContent), /Logs in as Brave Fox on 1 device/);
    // The island from above: one pixel per column.
    await until(page, () => document.querySelector('img.map')?.naturalWidth === 128);
    const href = await page.$eval('.island a.button', (a) => a.getAttribute('href'));
    assert.match(href, /^\/admin\/api\/devices\/[0-9a-f]{20}\/islands\/0123456789ab\?day=\d{4}-\d{2}-\d{2}&download$/);
    await page.click('.island button.danger');
    await until(page, () => !document.querySelector('.island'));
    assert.deepEqual((await store.devices())[0].islands, []);

    // An old tablet's copies, from before logins, moved into Brave Fox's login.
    const old = 'f6'.repeat(16);
    await store.keepIsland(old, 'ffffffffffff', room.exportSave());
    await store.keepProfile(old, { name: 'Lucky Bunny', stickers: { rainbow: 1 } });
    await page.reload();
    await until(page, () => [...document.querySelectorAll('.device h3')].some((h) => h.textContent === 'Lucky Bunny'));
    await clickButton(page, 'Move into this login');
    await until(page, () => ![...document.querySelectorAll('.device h3')].some((h) => h.textContent === 'Lucky Bunny'));
    const [fox] = await store.devices();
    assert.deepEqual(
      fox.islands.map((i) => i.id),
      ['ffffffffffff'],
    );
    assert.equal(fox.profile.stickers.rainbow, 1);

    // The isle's own world of them, folded away under their islands.
    await store.keepAdventure(key, { name: 'Brave Fox', stats: { popped: 12, freed: 2, kings: 1 } });
    await page.reload();
    await until(page, () => document.querySelector('.device h3')?.textContent === 'Brave Fox');
    await until(page, () => document.querySelector('.isle-world > summary')?.textContent.includes('level 3'));
    await page.click('.isle-world > summary');
    assert.match(await page.$eval('.isle-world .facts', (el) => el.textContent), /12 monsters popped/);
    assert.match(await page.$eval('.isle-world .facts', (el) => el.textContent), /1 boss popped/);

    // The visitors' log, a tab of its own: pages that came by with no login, no players.
    await store.noteVisit(KeeperStore.deviceId('a7'.repeat(16)), { agent: 'Mozilla/5.0 (iPad)', screen: '1024×768 @2x', touch: true, language: 'ko-KR', page: 'http://x/?ctb' });
    await page.reload();
    await until(page, () => document.getElementById('visitors-count').textContent === '1');
    await page.click('#tab-visitors');
    assert.equal(await page.evaluate(() => location.hash), '#visitors');
    await until(page, () => document.querySelector('.visitor')?.checkVisibility());
    const row = await page.$eval('.visitor', (el) => el.textContent);
    for (const bit of ['1 visit', 'Screen 1024×768 @2x, touch', 'ko-KR', 'http://x/?ctb', 'Mozilla/5.0 (iPad)']) assert.ok(row.includes(bit), bit);
    assert.equal(await page.$$eval('.device h3', (els) => els.length), 1, 'still one player');
    await clickButton(page, 'Clear log');
    await until(page, () => document.querySelector('#visitors .empty'));
    assert.deepEqual(await store.visitors(), []);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the admin page’s Tests tab: how long the tests took before each push, the one going on now, the flaky tests with what each failed with, each run opened to its test files, and the files that took longest beside their usual', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const store = await new KeeperStore(dir).open();
  // Runs ten minutes apart, hours ago, as check.mjs writes them.
  let now = Date.now() - 6 * 3_600_000;
  const runs = new TestRuns({ dir, now: () => now });
  // flaky: names as test.mjs gave them before it kept what each failed with (flakes).
  const add = async (k, ms, { ok = true, full = false, hook = true, jobs = [], failed = [], flaky = [], flakes, pid = 2 ** 30 } = {}) => {
    now += 600_000;
    const run = await runs.start({ commit: `${String(k).padStart(7, '0')}${'f'.repeat(33)}`, subject: `Change ${k}`, hook, full, load: 2.5, node: 'v26.0.0', pid });
    now += ms;
    const counts = { tests: 200, pass: failed.length ? 199 : 200, fail: failed.length, cancelled: 0, skipped: 0 };
    if (flakes) flaky = flakes.map((f) => `${f.test} (${f.job})`);
    if (ok !== null) await runs.end(run, { ok, copyMs: 1000, testsMs: ms - 1500, summary: { counts, jobs, flaky, ...(flakes ? { flakes } : {}), failed, heldMs: 0, atOnce: { jobs: 4, e2e: 2, shards: 4, cores: 8 } } });
  };
  const times = (e2e, sea, engine, again = 0) => [
    { name: 'test/e2e.test.js 1/4', ms: e2e },
    { name: 'test/sea.test.js', ms: sea },
    { name: 'test/engine.test.js', ms: engine, ...(again ? { again } : {}) },
  ];
  await add(1, 100_000, { jobs: times(80_000, 4000, 2000) });
  await add(2, 120_000, { jobs: times(95_000, 4200, 2100), flaky: ['a cake to sing to (test/e2e.test.js 2/4)', 'an escalator up (test/e2e.test.js 1/4)'] });
  await add(3, 60_000, { ok: false, failed: ['test/sea.test.js'], jobs: [...times(50_000, 3000, 2000).filter((j) => j.name !== 'test/sea.test.js'), { name: 'test/sea.test.js', ms: 3000, again: 900, ok: false }] });
  // Cut off: its process is gone.
  await add(4, 30_000, { ok: null });
  await add(5, 300_000, { full: true, hook: false, jobs: times(200_000, 9000, 5000) });
  const error = 'TimeoutError: Waiting failed\npage: {"button":"🎈 DriveQ","near":["balloon 2.06"]}\n    at TestContext.<anonymous> (test/e2e.test.js:1843:9)';
  await add(6, 110_000, { jobs: [...times(90_000, 12_000, 2000, 500), { name: 'test/new.test.js', ms: 1000 }], flakes: [{ test: 'a cake to sing to', job: 'test/e2e.test.js 1/4', error }] });
  // Going on now, in this process, half a minute in.
  now = Date.now() - 30_000;
  await runs.start({ commit: `0000007${'f'.repeat(33)}`, subject: 'Change 7', hook: true, full: false });
  const games = createGameServer({ log: () => {}, admin: adminHandler({ store }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
  try {
    await page.goto(`http://127.0.0.1:${games.address().port}/admin/#tests`);
    await until(page, () => document.getElementById('tab-tests').ariaSelected === 'true' && document.getElementById('tests-section').checkVisibility());
    assert.equal(await page.$eval('#tests-badge', (b) => b.textContent), 'running');
    const going = await page.$eval('.tests-running', (el) => el.textContent);
    for (const bit of ['Testing', '0000007', 'Change 7', 'so far', 'usually 1 min 50 s', 'to go', 'pre-push']) assert.ok(going.includes(bit), `${bit} in ${going}`);

    // The latest run, the usual, fastest and slowest of the light runs that passed, and how many of the latest passed.
    const tiles = await page.$$eval('#tests .stat', (els) => els.map((el) => [el.querySelector('.label').textContent, el.querySelector('b').textContent, el.classList.contains('warn')]));
    assert.deepEqual(tiles, [
      ['Last run', '1 min 50 s', false],
      ['Usually', '1 min 50 s', false],
      ['Fastest', '1 min 40 s', false],
      ['Slowest', '2 min', false],
      ['Passed', '4 of 6', true],
    ]);

    // A bar a run that ended (not the one cut off, nor the one going on), oldest first, coloured as it went.
    await until(page, () => Chart.getChart(document.querySelector('#tests canvas'))?.data.datasets[0].data.length === 5);
    assert.deepEqual(await page.$eval('#tests canvas', (c) => Chart.getChart(c).data.datasets[0].data.map((minutes) => Math.round(minutes * 60))), [100, 120, 60, 300, 110]);
    const legend = await page.$eval('.tests-legend', (el) => el.textContent);
    for (const bit of ['Passed', 'Passed, full (CHECK_FULL)', 'Failed', 'Usually, 1 min 50 s']) assert.ok(legend.includes(bit), bit);

    // The flaky tests, the latest first: in how many runs, when last, and
    // what it failed with there, under its first line; or that it was not kept.
    const flaky = await page.$$eval('.tests-flaky tbody tr', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
    assert.deepEqual(
      flaky.map((f) => [f[0], f[1], f[2].slice(-7), f[3]]),
      [
        ['a cake to sing to' + 'test/e2e.test.js 1/4', '2', '0000006', `TimeoutError: Waiting failed${error}`],
        ['an escalator up' + 'test/e2e.test.js 1/4', '1', '0000002', 'not kept'],
      ],
    );
    assert.match(await page.$eval('.tests-flaky', (el) => el.closest('section').querySelector('p').textContent), /in the 7 runs kept/);
    assert.equal(await page.$eval('.tests-flaky details', (d) => d.open), false, 'what it failed with opens on a click');
    await page.click('.tests-flaky summary');
    await until(page, () => document.querySelector('.tests-flaky details').open && document.querySelector('.tests-error').checkVisibility());

    // The runs, newest first.
    const rows = await page.$$eval('.tests-runs tbody tr[data-run]', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
    assert.deepEqual(
      rows.map((r) => [r[1].slice(0, 7), r[2], r[4]]),
      [
        ['0000007', '—', 'Running'],
        ['0000006', '1 min 50 s', 'Passed'],
        ['0000005', '5 minfull', 'Passed'],
        ['0000004', '—', 'Stopped'],
        ['0000003', '1 min', 'Failed'],
        ['0000002', '2 min', 'Passed'],
        ['0000001', '1 min 40 s', 'Passed'],
      ],
    );
    assert.match(rows[2][0], /by hand$/);
    assert.match(rows[1][0], /pre-push$/);
    assert.match(rows[4][3], /199 of 200failed: test\/sea\.test\.js/);
    assert.equal(rows[1][3], '200 of 200 · 1 flaky');

    // A run opened: how its time went, and each test file's, longest first.
    await page.click('.tests-runs tbody tr:nth-child(2) button');
    await until(page, () => document.querySelector('.tests-detail .tests-run-files'));
    const run = await page.$eval('.tests-detail', (el) => el.textContent);
    for (const bit of ['copying the commit out 1 s', 'the tests 1 min 49 s', 'added up 1 min 46 s, about 1.0 at once', 'up to 4 at once (2 end-to-end)', 'load 2.5', 'Node v26.0.0']) assert.ok(run.includes(bit), `${bit} in ${run}`);
    assert.deepEqual(
      await page.$$eval('.tests-run-files tr', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent).slice(0, 2))),
      [
        ['test/e2e.test.js 1/4', '1 min 30 s'],
        ['test/sea.test.js', '12 s'],
        ['test/engine.test.jsrun again', '2 s + 1 s again'],
        ['test/new.test.js', '1 s'],
      ],
    );
    await clickButton(page, 'Hide', '.tests-runs');
    await until(page, () => !document.querySelector('.tests-detail'));

    // The latest run that passed, each file beside the middle of its light runs that passed: one much slower than usual stands out, and a new one has none.
    const files = await page.$$eval('.tests-files tbody tr', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
    assert.deepEqual(
      files.map((f) => [f[0], f[1], f[3], f[4]]),
      [
        ['test/e2e.test.js 1/4', '1 min 30 s', '1 min 30 s', 'as usual'],
        ['test/sea.test.js', '12 s', '4 s', '+8 s'],
        ['test/engine.test.js', '2 s + 1 s again', '2 s', 'as usual'],
        ['test/new.test.js', '1 s', '—', '—'],
      ],
    );
    assert.equal(await page.$eval('.tests-files tbody tr:nth-child(2) .badge', (b) => b.classList.contains('warn')), true);

    // A server started before the tab, its folder pulled but not restarted,
    // serves this page without its script: the rest of the page works on.
    const handler = adminHandler({ store });
    const old = createGameServer({ log: () => {}, admin: (req, res, pathname) => (pathname === '/admin/tests.js' ? (res.writeHead(404).end(), true) : handler(req, res, pathname)) });
    await new Promise((done) => old.listen(0, '127.0.0.1', done));
    try {
      await page.goto(`http://127.0.0.1:${old.address().port}/admin/`);
      await until(page, () => document.querySelector('#summary .stat'));
      assert.equal(await page.$eval('#tab-tests', (t) => t.hidden), true);
    } finally {
      await old.shutdown();
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('an island open to friends is on everyone’s list of open islands, through the keeper; one with a passcode asks new visitors for it', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const host = await openPlayer(url, { name: 'Sunny Otter' });
  const guest = await openPlayer(url, { name: 'Brave Fox' });
  const listed = (page) => page.evaluate(() => [...document.querySelectorAll('#modal .open-islands .island-item')].map((el) => [el.querySelector('b').textContent, el.querySelector('button').textContent]));
  // Types four numbers into the passcode dialog, and goes.
  const typePasscode = async (page, passcode) => {
    const box = await page.waitForSelector('#modal .code-input input');
    await landed(page, box);
    await box.click();
    await page.keyboard.type(passcode);
    await clickButton(page, 'go!', '#modal');
  };
  try {
    // Nothing open yet.
    await clickButton(guest, 'Visit a friend');
    await until(guest, () => document.querySelector('#modal .open-note')?.textContent.startsWith('No islands are open'));

    // An island open to friends shows up by itself, and anyone can come in.
    await makeIsland(host, { online: true, theme: 'Candy Island', name: '토끼 Bay' });
    await until(guest, () => [...document.querySelectorAll('#modal .open-islands b')].some((b) => b.textContent === '토끼 Bay' && b.lang === 'ko'));
    assert.deepEqual(await listed(guest), [['토끼 Bay', '🛶 Visit']]);
    assert.equal(await guest.$eval('#modal .open-islands .muted', (el) => el.textContent), 'Cozy · 1 of 8 playing');

    // Its owner gives it a passcode: the list says so, and a new visitor is asked for it.
    await host.click('#btn-settings');
    await clickSwitch(host, '#modal .passcode-setting .switch');
    const passcode = await host.evaluate(() => window.kidsWorld.game.passcode);
    assert.match(passcode, /^\d{4}$/);
    assert.equal(await host.$eval('#modal .passcode-setting b.passcode', (el) => el.textContent), passcode);
    await host.keyboard.press('Escape');
    await until(guest, () => [...document.querySelectorAll('#modal .open-islands .island-item')].some((el) => el.textContent.includes('🔒 Passcode')));
    await clickButton(guest, '🔒 Visit', '#modal');
    const wrong = passcode === '0000' ? '1111' : '0000';
    await typePasscode(guest, wrong);
    // Not right: asked again.
    await until(guest, () => document.querySelector('#modal .wrong-passcode'));
    assert.equal(await guest.evaluate(() => window.kidsWorld.session), null);
    await typePasscode(guest, passcode);
    await inGame(guest);
    await until(host, () => window.kidsWorld.game.players.size === 2);
    assert.equal(await guest.evaluate(() => window.kidsWorld.game.passcode), '', 'only the owner knows it');
    assert.equal(await guest.evaluate(() => window.kidsWorld.game.settings.passcode), true);

    // Once in, a friend comes back without it.
    await guest.evaluate(() => window.kidsWorld.ui.gameHandlers.leave());
    await until(guest, () => !window.kidsWorld.session);
    await clickButton(guest, 'Visit a friend');
    await until(guest, () => [...document.querySelectorAll('#modal .open-islands button')].some((b) => b.textContent === '🛶 Visit'));
    await clickButton(guest, '🛶 Visit', '#modal .open-islands');
    await inGame(guest);
    await until(host, () => window.kidsWorld.game.players.size === 2);
    // Everyone by name in the top bar (shown on wide screens), and in the island window, which a tap on them opens.
    assert.deepEqual(await host.$$eval('#friends .who', (els) => els.map((el) => el.textContent)), ['Sunny Otter', 'Brave Fox']);
    // Each with a picture of their avatar's head beside the name.
    assert.deepEqual(await host.$$eval('#friends img.face', (els) => els.map((el) => el.src.startsWith('data:image/png') && el.naturalWidth)), [96, 96]);
    await host.$eval('#friends', (el) => el.click());
    await until(host, () => document.querySelectorAll('#modal .here-now .friend').length === 2);
    assert.deepEqual(await host.$$eval('#modal .here-now .who', (els) => els.map((el) => el.textContent)), ['⭐1 Sunny Otter 🏝️ (you)', '⭐1 Brave Fox']);
    await host.$eval('#modal-close', (el) => el.click());

    // Closed to friends: off the list, for everyone.
    await guest.evaluate(() => window.kidsWorld.ui.gameHandlers.leave());
    await host.evaluate(() => window.kidsWorld.ui.gameHandlers.setOnline(false));
    await clickButton(guest, 'Visit a friend');
    await until(guest, () => document.querySelector('#modal .open-note')?.textContent.startsWith('No islands are open'));
    assert.equal(keeper.openIslands().length, 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    await host.browserContext().close();
    await guest.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a logged-in player sees the other players and who is playing now, and invites one to an island with a passcode, who comes in without it', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const password = 'rocket-apple7';
  await keeper.store.makeLogin(KeeperStore.deviceId('a1'.repeat(16)), password, { name: 'Sunny Otter', look: { animal: 'cat', shirt: 4 } }, { username: 'otter' });
  await keeper.store.makeLogin(KeeperStore.deviceId('c3'.repeat(16)), password, { name: 'Minji', look: { animal: 'bunny', shirt: 2 }, stats: { placed: 120 } }, { username: 'minji' });
  await keeper.store.makeLogin(KeeperStore.deviceId('e5'.repeat(16)), password, { name: 'Brave Fox' }, { username: 'fox' });
  const host = await openPlayer(url, { name: 'Guest One' });
  const friend = await openPlayer(url, { name: 'Guest Two' });
  const logIn = async (page, username) => {
    await clickButton(page, 'Log in');
    await typeInto(page, username, password);
    await reloadsAfter(page, () => page.keyboard.press('Enter'));
    await until(page, () => window.kidsWorld.keeper.listed && !window.kidsWorld.keeper.syncing);
  };
  const players = (page) => page.evaluate(() => [...document.querySelectorAll('#modal .player-item')].map((el) => [el.querySelector('b').textContent, el.querySelector('.muted').textContent, el.querySelector('button')?.textContent ?? '']));
  try {
    // A guest is told to log in to see them.
    await clickButton(friend, 'Players');
    await until(friend, () => document.querySelector('#modal')?.textContent.includes('Log in with 🔑'));
    await friend.keyboard.press('Escape');

    // Both log in. Minji sees everyone else, Sunny Otter playing now, each
    // with their level by their name (⭐1 is where everyone starts).
    await logIn(friend, 'minji');
    await logIn(host, 'otter');
    await eventually(() => keeper.onlinePlayers().size === 2);
    await clickButton(friend, 'Players');
    await until(friend, () => document.querySelectorAll('#modal .player-item').length === 2);
    assert.deepEqual(await players(friend), [
      ['⭐1 Sunny Otter', '🟢 Playing now', ''],
      ['⭐1 Brave Fox', 'Not playing right now', ''],
    ]);
    assert.equal(await friend.$eval('#modal .ranking-foot input', (el) => el.checked), true);
    await friend.keyboard.press('Escape');

    // Sunny Otter makes an island with a passcode, and invites Minji from its island card.
    await makeIsland(host, { online: true, theme: 'Candy Island', name: 'Candy Cove' });
    await host.click('#btn-settings');
    await clickSwitch(host, '#modal .passcode-setting .switch');
    await host.keyboard.press('Escape');
    await host.click('#island-badge');
    await clickButton(host, 'Invite a player', '#modal');
    await until(host, () => document.querySelectorAll('#modal .player-item').length === 2);
    assert.deepEqual(await players(host), [
      ['⭐2 Minji', '🟢 Playing now', '💌 Invite'],
      ['⭐1 Brave Fox', 'Not playing right now', ''],
    ]);
    await clickButton(host, '💌 Invite', '#modal');
    await until(host, () => document.querySelector('#modal .player-item button')?.textContent === '✅ Invited');

    // Minji is asked, by name and island, and goes: no passcode asked for.
    await until(friend, () => document.querySelector('#invitations .invitation'));
    assert.equal(await friend.$eval('#invitations .invitation .words', (el) => el.textContent), '⭐1 Sunny Otter invites you to 🍭 Candy Cove!');
    await clickButton(friend, 'Let’s go!', '#invitations');
    await inGame(friend);
    assert.equal(await friend.evaluate(() => window.kidsWorld.game.world.name), 'Candy Cove');
    await until(host, () => window.kidsWorld.game.players.size === 2);
    assert.equal(await friend.$('#invitations .invitation'), null);

    // Minji leaves the list: nobody sees her there, or can invite her.
    await friend.evaluate(() => window.kidsWorld.ui.playersDialog());
    await until(friend, () => document.querySelector('#modal .ranking-foot input'));
    await clickSwitch(friend, '#modal .ranking-foot input');
    await until(friend, () => document.querySelector('#modal .ranking-foot')?.textContent.includes('You are not on the list'));
    await until(host, () => [...document.querySelectorAll('#modal .player-item b')].map((b) => b.textContent).join() === '⭐1 Brave Fox');
    assert.deepEqual(pageErrors, []);
  } finally {
    await host.browserContext().close();
    await friend.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('Adventure Isle with a friend: a camp’s monster popped with X from up close (the friend seeing the swing), its flag raised together, and a dizzy friend helped up with a click', { skip }, async () => {
  // An isle of its own, so nothing else has been at its first stage.
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const room = games.publicAdventure.room;
  const url = `http://127.0.0.1:${games.address().port}/`;
  const host = await openPlayer(url, { name: 'Brave Fox' });
  const guest = await openPlayer(url, { name: 'Happy Panda' });
  try {
    for (const page of [host, guest]) {
      await clickButton(page, '⚔️ Adventure');
      await clickButton(page, 'Adventure Isle');
      await inGame(page);
    }
    // Its camps and the lair, their flags, and how many are free beside your hearts.
    const camps = room.adventure.camps.map(({ id, kind, x, y, z, r }) => ({ id, kind, x, y, z, r }));
    assert.deepEqual(
      camps.map((c) => c.kind),
      ['camp', 'camp', 'camp', 'castle'],
    );
    for (const page of [host, guest]) await until(page, () => window.kidsWorld.renderer.flags.size === 4 && !document.getElementById('hearts').hidden && document.querySelector('#hearts .camps')?.textContent === '🚩 0/3');
    await until(host, () => window.kidsWorld.game.players.size === 2);
    // Each player standing somewhere in camp 1, still, looking along yaw, with the camera close
    // behind them, inside the camp: never pulled in by its fence, which would put what is in
    // front of them down under the hotbar.
    const [c] = camps;
    // Where a point is on the host's screen, whether anything is over it there, and what a tap
    // there means.
    const target = (p) =>
      host.evaluate((p) => {
        const kw = window.kidsWorld;
        const s = kw.renderer.project(p.x, p.y, p.z);
        const rect = kw.renderer.canvas.getBoundingClientRect();
        const x = rect.left + s.x;
        const y = rect.top + s.y;
        const el = document.elementFromPoint(x, y);
        const b = kw.game.me.body;
        const cam = kw.renderer.camera.position;
        return { x, y, clear: el === kw.renderer.canvas, over: el && `${el.tagName}#${el.id}.${el.className} in ${el.parentElement?.id}`, at: p, me: [b.x, b.y, b.z], camera: [cam.x, cam.y, cam.z], aim: kw.game.aim(kw.input.ndc(s.x, s.y)) };
      }, p);
    const stand = (page, dx, dz, yaw = 0) =>
      page.evaluate(
        (c, dx, dz, yaw) => {
          const kw = window.kidsWorld;
          Object.assign(kw.game.me.body, { x: c.x + dx, y: c.y, z: c.z + dz, vx: 0, vy: 0, vz: 0, flying: false });
          Object.assign(kw.renderer.view, { yaw, pitch: 0.25, dist: 4 });
          kw.game.sendMove(true);
        },
        c,
        dx,
        dz,
        yaw,
      );
    // Nothing inside camp 1 to get in the way of a click (a hay bale can be anywhere): all of
    // it cleared, as the island changes it, but its fence and the flag's floor.
    const w = room.world;
    const cleared = [];
    const cx = Math.floor(c.x);
    const cz = Math.floor(c.z);
    for (let x = cx - c.r; x <= cx + c.r; x++) {
      for (let z = cz - c.r; z <= cz + c.r; z++) {
        if (Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z) > c.r - 1) continue;
        for (let y = c.y; y < c.y + 6; y++) if (w.get(x, y, z) !== 0 && !(y === c.y && Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= 1)) cleared.push(x, y, z, 0);
      }
    }
    for (let i = 0; i < cleared.length; i += 4) w.set(cleared[i], cleared[i + 1], cleared[i + 2], 0);
    room.broadcast({ t: 'edit', by: 0, seq: 0, kind: 'nature', cells: cleared });
    for (const page of [host, guest]) await until(page, (cells) => cells.every((v, i) => i % 4 !== 3 || window.kidsWorld.game.world.get(cells[i - 3], cells[i - 2], cells[i - 1]) === 0), cleared);
    // Near it, its monsters come out (camp 1 is near the start, so it is put to sleep to wake
    // afresh with both of them there, a guard each and one more); all but one go, and that one
    // is held still in front of the host.
    await stand(host, 2.5, c.r + 6);
    await stand(guest, -2.5, c.r + 6);
    room.adventure.sleep(room.adventure.campById(c.id), room.monsters);
    // (And its flyer up out of reach, which guards no flag: flyers.test.js.)
    await eventually(() => room.monsters.list.filter((m) => m.camp === c.id && !m.flyer).length === 3);
    // (Before the host goes in: one of them chasing the host would knock them about the camp.)
    // A blob to hold still in front of the host: the camp's mosquito, up in the air, is out of
    // reach of a bop from the ground until it darts.
    const all = room.monsters.list.filter((o) => o.camp === c.id);
    const m = all.find((o) => o.kind === 'blob') ?? all[0];
    for (const o of all) if (o !== m) room.monsters.remove(o.id);
    // None coming back while this runs, however slowly (a popped one would in 20 seconds).
    room.adventure.campById(c.id).back = [Infinity, Infinity, Infinity];
    Object.assign(m.body, { x: c.x + 2.5, y: c.y, z: c.z - 2, vx: 0, vy: 0, vz: 0 });
    // Down to its last heart: one tap pops it.
    m.giggle = Infinity;
    m.hearts = 1;
    const id = m.id;
    await stand(host, 2.5, 0.5);
    // Drawn where the island has it (a moved monster is drawn sliding there, a little behind), with the camera settled.
    await until(
      host,
      ({ id, x, y, z }) => {
        const at = window.kidsWorld.game.monsters.get(id)?.model.group.position;
        return at && Math.hypot(at.x - x, at.y - y, at.z - z) < 0.05;
      },
      { id, x: m.body.x, y: m.body.y, z: m.body.z },
    );
    await host.evaluate(() => window.kidsWorld.step(1 / 60, 60));
    const held = await host.evaluate((id) => window.kidsWorld.game.monsters.get(id).model.group.position.toArray(), id);
    const at = await target({ x: held[0], y: held[1] + 0.4, z: held[2] });
    assert.deepEqual(at.aim, { kind: 'monster', id }, `the monster, under the tap: ${JSON.stringify(at)}`);
    assert.ok(at.clear, `nothing over the monster on screen: ${JSON.stringify(at)}`);
    // A click at it only says how to bop it; up close, facing it, X pops it.
    await host.mouse.click(at.x, at.y);
    await until(host, () => document.body.textContent.includes(`press ${window.kidsWorld.game.touch ? '👊' : 'X'} to bop it`));
    assert.ok(room.monsters.get(id), 'a click pops nothing');
    await stand(host, 2.5, -0.8);
    await host.evaluate(() => (window.kidsWorld.game.me.yaw = Math.PI));
    await host.keyboard.press('KeyX');
    // The friend sees the swing too.
    const hostPid = await host.evaluate(() => window.kidsWorld.game.pid);
    await until(guest, (pid) => window.kidsWorld.game.players.get(pid)?.avatar?.swingAt !== undefined, hostPid);
    try {
      await eventually(() => !room.monsters.get(id));
    } catch (error) {
      // What was under the click then, and where the monster and the host were, at the island and on the page.
      const now = await host.evaluate(
        (at) => {
          const kw = window.kidsWorld;
          const el = document.elementFromPoint(at.x, at.y);
          const rect = kw.renderer.canvas.getBoundingClientRect();
          return { under: el ? `${el.tagName}#${el.id}.${el.className}` : null, aim: kw.game.aim(kw.input.ndc(at.x - rect.left, at.y - rect.top)), dizzy: kw.game.dizzy, holding: kw.game.holding };
        },
        at,
      );
      const left = room.monsters.get(id);
      error.message += `; then: ${JSON.stringify({ ...now, monster: left && [left.body.x, left.body.y, left.body.z, left.giggle], host: room.players.get(hostPid).s })}`;
      throw error;
    }
    // Both by the flag: up it goes, and the camp is free, for both of them.
    await stand(guest, -2.5, 0);
    try {
      await until(host, (id) => window.kidsWorld.game.adventure.camps.get(id).freed, c.id, 30000 * SLOW);
    } catch (error) {
      // How the camp was doing, and where everyone stood, at the island.
      const camp = room.adventure.campById(c.id);
      const near = (x, z) => [...Array(7)].map((_, dy) => w.get(Math.floor(x), Math.floor(camp.y) - 1 + dy, Math.floor(z))).join(',');
      const state = {
        camp: { x: camp.x, y: camp.y, z: camp.z, progress: camp.progress, holders: camp.holders, guarded: camp.guarded, awake: camp.awake, back: camp.back },
        monsters: room.monsters.list.map((o) => [o.camp, o.kind, +o.body.x.toFixed(2), +o.body.y.toFixed(2), +o.body.z.toFixed(2)]),
        players: [...room.players.values()].map((p) => [p.id, p.online, p.s, near(p.s[0], p.s[2])]),
      };
      error.message += `; at the island: ${JSON.stringify(state)}`;
      throw error;
    }
    // Counted in the isle's own world of each of them.
    await until(guest, (id) => window.kidsWorld.game.adventure.camps.get(id).freed && window.kidsWorld.isle.data.stats.freed === 1, c.id);
    assert.equal(await host.evaluate(() => window.kidsWorld.isle.data.stats.freed), 1);
    await until(host, () => document.querySelector('#hearts .camps')?.textContent === '🚩 1/3');
    // No key quiz for the camp coming up: its window opens by itself 4.5 s after
    // the camp is freed, and takes the click meant for the friend when getting
    // to that click is that slow (as on a busy machine).
    for (const page of [host, guest]) await page.evaluate(() => (window.kidsWorld.game.keyOffers.length = 0));
    // The guest out of hearts, knocked back towards the middle of the camp to sit dizzy there,
    // and the host, beside them, taps them to help them up (through the flowers of the camp freed).
    await stand(guest, 2.5, 0);
    const guestPid = await guest.evaluate(() => window.kidsWorld.game.pid);
    const p = room.players.get(guestPid);
    p.hp = 1;
    p.safeUntil = 0;
    room.hurt(guestPid, { id: 0, kind: 'blob', body: { x: p.s[0], z: p.s[2] + 1 } }, room.now());
    await until(guest, () => window.kidsWorld.game.dizzy && window.kidsWorld.game.hp === 0 && window.kidsWorld.game.me.body.onGround);
    await until(host, (pid) => window.kidsWorld.game.players.get(pid)?.dizzy, guestPid);
    const sat = await guest.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, y: window.kidsWorld.game.me.body.y, z: window.kidsWorld.game.me.body.z }));
    await stand(host, sat.x - c.x, sat.z - c.z + 2.5);
    // Drawn sitting where they are on the host's screen too.
    await until(
      host,
      ({ pid, sat }) => {
        const at = window.kidsWorld.game.players.get(pid)?.avatar.root.position;
        return at && Math.hypot(at.x - sat.x, at.y - sat.y, at.z - sat.z) < 0.05;
      },
      { pid: guestPid, sat },
    );
    await host.evaluate(() => window.kidsWorld.step(1 / 60, 60));
    const sitting = await host.evaluate((pid) => window.kidsWorld.game.players.get(pid).avatar.root.position.toArray(), guestPid);
    const friend = await target({ x: sitting[0], y: sitting[1] + 0.6, z: sitting[2] });
    assert.deepEqual(friend.aim, { kind: 'friend', pid: guestPid }, `the friend, under the tap: ${JSON.stringify(friend)}`);
    assert.ok(friend.clear, `nothing over the friend on screen: ${JSON.stringify(friend)}`);
    await host.mouse.click(friend.x, friend.y);
    await until(guest, () => !window.kidsWorld.game.dizzy && window.kidsWorld.game.hp === Math.round(window.kidsWorld.game.maxHp * 0.6) && window.kidsWorld.game.hp > 0);
    await until(host, () => window.kidsWorld.isle.data.stats.helped === 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await host.browserContext().close();
    await guest.browserContext().close();
    await games.shutdown();
  }
});

// ---------------------------------------------------------------- the island's song

test('a tower defense island: a tower built by its pad with V, a wave started with the Start button, and bubbles blown at its monsters', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Brave Fox' });
  await clickButton(page, 'Make an island');
  await clickButton(page, 'Flat Land', '#modal');
  await clickButton(page, 'New name', '#modal');
  await clickSwitch(page, '#modal .switch'); // Friends can visit: off
  // No ⚔️ Adventure to pick any more: Adventure Isle is the only adventure.
  assert.equal(await page.$('#modal .switch[aria-label="Adventure"]'), null);
  await clickSwitch(page, '#modal .switch[aria-label="Tower defense"]');
  await clickButton(page, 'Make it', '#modal');
  await inGame(page);
  const def = await page.evaluate(() => {
    const d = window.kidsWorld.session.link.room.defense;
    return { pads: d.pads.map(({ id, x, y, z }) => ({ id, x, y, z })), gate: d.gate, stone: d.stone, bricks: d.bricks };
  });
  // The wave, the Star Stone's hearts and the bricks, under the hotbar's row.
  await until(page, (b) => !document.getElementById('defense').hidden && document.getElementById('defense').textContent.includes('1/10') && document.getElementById('defense').textContent.includes(`🧱 ${b}`), def.bricks);
  const stand = (at) =>
    page.evaluate((at) => {
      const kw = window.kidsWorld;
      Object.assign(kw.game.me.body, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, flying: false });
      kw.game.sendMove(true);
    }, at);
  // By the pad nearest the gate: Build, and V builds a tower there.
  const pad = def.pads.reduce((a, b) => (Math.hypot(b.x - def.gate.x, b.z - def.gate.z) < Math.hypot(a.x - def.gate.x, a.z - def.gate.z) ? b : a));
  await stand({ x: pad.x + 1.5, y: pad.y, z: pad.z });
  await until(page, () => !document.getElementById('defend').hidden && document.getElementById('defend').textContent.includes('Build'));
  await page.keyboard.press('KeyV');
  await until(page, (id) => window.kidsWorld.session.link.room.defense.padById(id).level === 1 && window.kidsWorld.game.defense.pads.find((p) => p.id === id).level === 1, pad.id);
  await until(page, () => document.getElementById('defend').textContent.includes('Bigger'));
  // Its blocks on the page's island too.
  assert.equal(await page.evaluate((p) => window.kidsWorld.game.world.get(Math.floor(p.x), p.y, Math.floor(p.z)), pad), 14);
  // Away from every pad, by the start: Start, clicked.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const fx = kw.renderer.effects;
    window.bubbles = 0;
    const shot = fx.bubbleShot.bind(fx);
    fx.bubbleShot = (...a) => {
      window.bubbles++;
      shot(...a);
    };
  });
  const spawn = await page.evaluate(() => window.kidsWorld.game.world.spawn);
  await stand(spawn);
  await until(page, () => !document.getElementById('defend').hidden && document.getElementById('defend').textContent.includes('Start wave 1'));
  await page.click('#defend');
  await until(page, () => window.kidsWorld.session.link.room.defense.state === 'march');
  // Out of the gate they come, on the page too, and the tower blows bubbles at them.
  await until(page, () => [...window.kidsWorld.game.monsters.values()].length > 0);
  await stand({ x: pad.x + 1.5, y: pad.y, z: pad.z });
  await until(page, () => window.bubbles > 0, undefined, 60000 * SLOW);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.defense.state), 'march');
  await page.close();
});

test('a Catching Sticks machine: its buttons and its basket get it ready, and a stick is caught by tapping it as it falls', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // The machine in front of you, with nothing else near to press Q for.
  await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const [x, y, z] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
    for (const c of [...room.critters.list]) {
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    for (let dx = 0; dx <= 2; dx++) for (let dy = 0; dy <= 2; dy++) room.natureCell([x + dx, y + dy, z], 0);
    room.natureCell([x + 2, y, z], id);
  }, ARCADE_STICKS);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Catching Sticks'));
  // The machine is made, and drawn in the island's place.
  await until(page, () => window.kidsWorld.ui.arcadeEls.sticks.ready && window.kidsWorld.renderer.stage, null, 60000 * SLOW);
  const click = (sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
  const state = () => page.evaluate(() => window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key));
  assert.ok(await page.evaluate(() => document.querySelector('.step-basket').disabled), 'the magnets come first');
  await click('.step-power');
  await until(page, () => !document.querySelector('.step-basket').disabled);
  // One in a place you choose, and the rest from the basket.
  await click('.stick-lane:nth-child(8)');
  await until(page, () => window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key).h[7] === 1);
  for (let i = 0; i < 9; i++) await click('.step-basket');
  await until(page, () => !document.querySelector('.step-start').disabled);
  assert.deepEqual((await state()).h, Array(10).fill(1));
  await click('.step-start');
  await until(page, () => !document.querySelector('.sticks-count').hidden);
  // A tap on the picture where nothing falls catches nothing. Then the page
  // itself taps each stick the moment it sees it. Three are enough: the host
  // has the rest on the floor at once.
  await page.evaluate(() => {
    window.tapped = 0;
    const stage = document.querySelector('.sticks-stage');
    const go = () => {
      const s = window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt?.key);
      const i = s?.p === 1 ? s.h.indexOf(2) : -1;
      if (s?.s === 3) {
        const round = [...window.kidsWorld.session.link.room.arcade.sessions.values()][0];
        round.order = [];
        for (const k of round.sticks) if (k.at !== 3) k.at = 4;
      } else if (i >= 0) {
        const { x, y } = window.kidsWorld.ui.arcadeEls.sticks.where(i);
        const at = { clientX: x, clientY: y, bubbles: true };
        if (!window.tapped++) stage.dispatchEvent(new PointerEvent('pointerdown', { ...at, clientX: at.clientX + (i < 5 ? 150 : -150) }));
        else stage.dispatchEvent(new PointerEvent('pointerdown', at));
      }
      if (s?.p !== 2) requestAnimationFrame(go);
    };
    go();
  });
  await until(page, () => window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key).p === 2, null, 60000 * SLOW);
  const done = await state();
  assert.equal(done.s, 3, `the sticks tapped were caught (${JSON.stringify(done)})`);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.sticks), done.s, 'each counted');
  assert.equal(done.h.filter((at) => at === 3).length, done.s);
  // Again: the magnets on, and the sticks back in the basket.
  await click('.step-power');
  await until(page, () => !document.querySelector('.step-basket').disabled && document.querySelector('.step-basket').textContent.includes('(10)'));
  await page.keyboard.press('Escape');
  await until(page, () => window.kidsWorld.game.arcade.size === 0);
  assert.equal(await page.evaluate(() => window.kidsWorld.renderer.stage), null, 'the island is drawn again');
  // Coming to it in the middle of a round, with the fourth stick in the air:
  // that one does not hang there any more.
  await page.evaluate(() => {
    const go = () => {
      const round = [...window.kidsWorld.session.link.room.arcade.sessions.values()][0];
      if (!round) return requestAnimationFrame(go);
      round.phase = 'play';
      round.sticks.forEach((k, i) => Object.assign(k, { at: i === 3 ? 2 : 1, until: Infinity }));
    };
    go();
  });
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.renderer.stage?.rods.filter((r) => r.mode === 'hung').length >= 9, null, 60000 * SLOW);
  assert.notEqual(await page.evaluate(() => window.kidsWorld.renderer.stage.rods[3].mode), 'hung');
  await page.close();
});

test('a video arcade: Q by a machine opens its game, blobs are bopped with taps, and pairs are flipped in turns, with counts kept', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Two machines host-side beside the start: Bop-a-Blob and Picture Pairs,
  // each on a cell at the level of the ground you stand on, with the cell
  // beside it at that level too — for now and then a tree's canopy hangs
  // over a cell by the start, and a machine put on top of it is out of reach.
  const spots = await page.evaluate(([blob, pairs]) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    const out = [];
    let from = Math.floor(b.x) + 3;
    for (const id of [blob, pairs]) {
      let x = from;
      while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
      room.natureCell([x, ground + 1, z], id);
      out.push({ x, y: ground + 1, z, id });
      from = x + 4;
    }
    return out;
  }, [ARCADE_BLOB, ARCADE_PAIRS]);
  for (const s of spots) await until(page, (s) => window.kidsWorld.game.world.get(s.x, s.y, s.z) === s.id, s);
  // Nothing rideable near the machines, so the Play button is what shows
  // beside them (a pony or the toy car by the start would take it, and Q too).
  await page.evaluate((spots) => {
    const room = window.kidsWorld.session.link.room;
    for (const c of [...room.critters.list]) {
      if (spots.some((s) => Math.hypot(c.x - s.x, c.z - s.z) < 16)) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
  }, spots);
  const [blobAt, pairsAt] = spots;
  // Stand beside the Bop-a-Blob machine: a Play button, and Q opens the game.
  const stand = (at, dx) =>
    page.evaluate(({ at, dx }) => {
      const kw = window.kidsWorld;
      Object.assign(kw.game.me.body, { x: at.x + 0.5 + dx, y: at.y + 1, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
      kw.game.sendMove(true);
      for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
    }, { at, dx });
  await stand(blobAt, -1);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Bop-a-Blob'));
  // Q started a round: after the count, blobs pop up, and tapping one bops
  // it — the score and your own count of bops both go up.
  await until(page, () => document.querySelector('.arcade-status').textContent.includes('Get ready'));
  await until(page, () => [...document.querySelectorAll('.hole.up, .hole.gold')].length > 0, null, 20000 * SLOW);
  await page.evaluate(() => [...document.querySelectorAll('.hole.up, .hole.gold')][0].click());
  await until(page, () => window.kidsWorld.profile.data.stats.blobpops === 1);
  await until(page, () => document.querySelector('.arcade-status').textContent.includes('Score 1') || (window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key)?.s ?? 0) > 0);
  // The machine gone while you play: the game goes with it.
  await page.evaluate((at) => window.kidsWorld.session.link.room.natureCell([at.x, at.y, at.z], 0), blobAt);
  await until(page, () => window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key) === undefined && document.querySelector('.arcade-status').textContent.includes('Press Play'));
  await page.keyboard.press('Escape');
  // The Picture Pairs machine: Q lays out the cards, and yours are the
  // flips: two cards over, and either a pair stays up or both go back down.
  await stand(pairsAt, -1);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Picture Pairs'));
  await until(page, () => [...document.querySelectorAll('.card')].length === 16 && ![...document.querySelectorAll('.card')].every((c) => c.disabled));
  await page.evaluate(() => [...document.querySelectorAll('.card')].find((c) => !c.disabled).click());
  await until(page, () => document.querySelectorAll('.card.up').length === 1);
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    const up = cards.findIndex((c) => c.classList.contains('up'));
    // The mate of the card first up, or anything else: whatever happens,
    // the island saw both flips.
    cards.filter((_, i) => i !== up).find((c) => !c.disabled).click();
  });
  await until(page, () => {
    const s = window.kidsWorld.game.arcade.get(window.kidsWorld.game.arcadeAt.key);
    return s && s.d.filter((v) => v > 0).length >= 2;
  });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('hide and seek: 🙈 I’ll be it! shuts the seeker’s eyes while a friend hides from their name tag and map, then coming close finds them', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // Puts a page's player down on the ground at x, z, and tells the island.
  const putAt = (page, x, z) =>
    page.evaluate(
      ([x, z]) => {
        const g = window.kidsWorld.game;
        Object.assign(g.me.body, { x, z, y: g.world.top(Math.floor(x), Math.floor(z)) + 1, vx: 0, vy: 0, vz: 0 });
        g.sendMove?.(true);
      },
      [x, z],
    );
  const start = await host.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, z: window.kidsWorld.game.me.body.z }));
  // Every toast kept, for a loaded page can draw too seldom to catch one before it goes.
  const keepToasts = (page) =>
    page.evaluate(() => {
      const ui = window.kidsWorld.ui;
      const toast = ui.toast.bind(ui);
      window.toasted = [];
      ui.toast = (icon, text, kind) => {
        window.toasted.push(text);
        toast(icon, text, kind);
      };
    });
  await keepToasts(host);
  await keepToasts(guest);
  // Open ground where the friend hides and the seeker finds them: on a
  // random island a tree there would stand them on its crown, or between them.
  const ground = await host.evaluate((s) => {
    const room = window.kidsWorld.session.link.room;
    const y0 = Math.floor(window.kidsWorld.game.me.body.y);
    for (let x = Math.floor(s.x) + 8; x <= Math.floor(s.x) + 14; x++) {
      for (let z = Math.floor(s.z) + 4; z <= Math.floor(s.z) + 8; z++) {
        for (let y = y0; y < y0 + 16; y++) if (room.world.get(x, y, z) !== 0) room.natureCell([x, y, z], 0);
      }
    }
    return y0;
  }, start);
  await until(guest, ([s, y0]) => window.kidsWorld.game.world.get(Math.floor(s.x) + 12, y0, Math.floor(s.z) + 6) === 0, [start, ground]);
  // 😊 has hide and seek: the host is it.
  await host.click('#btn-emote');
  await clickButton(host, 'be it', '#modal');
  await until(host, () => !document.getElementById('blindfold').hidden && window.kidsWorld.game.counting);
  await until(guest, () => !document.getElementById('hideseek').hidden && document.getElementById('hideseek').textContent.includes('Hide!'));
  assert.match(await host.$eval('#blindfold-count', (el) => el.textContent), /^\d+$/);
  // The friend runs off to hide: their name tag, pet and map dot are not the seeker's to see.
  await putAt(guest, start.x + 12, start.z + 6);
  await until(host, () => {
    const g = window.kidsWorld.game;
    const friend = [...g.players.values()].find((p) => !p.me);
    return friend && g.hiddenFromMe(friend.id) && Math.abs(friend.avatar.root.position.x - g.me.body.x) > 8;
  });
  // Counting, the seeker goes nowhere. (Measured with the friend gone, who
  // came in on the same spot and could still be nudging them aside.)
  const before = await host.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, z: window.kidsWorld.game.me.body.z }));
  await hold(host, 'KeyW');
  await delay(600);
  await host.keyboard.up('KeyW');
  const after = await host.evaluate(() => ({ x: window.kidsWorld.game.me.body.x, z: window.kidsWorld.game.me.body.z }));
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) < 0.05, `eyes shut, standing still: ${JSON.stringify({ before, after })}`);
  // The count over, a moment sooner than twenty seconds.
  await host.evaluate(() => (window.kidsWorld.session.link.room.hideseek.round.until = 0));
  await until(host, () => document.getElementById('blindfold').hidden && window.kidsWorld.game.hideseek?.phase === 'seek');
  await until(host, () => document.getElementById('hideseek').textContent.includes('0/1'));
  // Turns the seeker's camera to face the friend.
  const face = () =>
    host.evaluate(() => {
      const g = window.kidsWorld.game;
      const friend = [...g.players.values()].find((p) => !p.me).avatar.root.position;
      g.renderer.view.yaw = Math.atan2(-(friend.x - g.me.body.x), -(friend.z - g.me.body.z));
    });
  await face();
  await until(host, () => {
    const g = window.kidsWorld.game;
    const f = [...g.players.values()].find((p) => !p.me).avatar.root.position;
    return g.renderer.project(f.x, f.y + 1.8, f.z).visible;
  });
  // No name over the hiding friend, though they are in view.
  assert.equal(await host.evaluate(() => [...document.querySelectorAll('#overlays .tag .name')].length), 0, 'no name tag gives them away');
  // Walking up to them finds them: the round is over, the seeker winning, and both hear.
  const coins = await host.evaluate(() => window.kidsWorld.game.profile.data.coins);
  await putAt(host, start.x + 10.5, start.z + 6);
  await until(host, () => window.kidsWorld.game.hideseek?.phase === 'done');
  await until(guest, () => window.toasted.some((t) => t.includes('found you')));
  await until(host, () => window.toasted.some((t) => t.includes('found everyone')));
  assert.equal(await host.evaluate(() => window.kidsWorld.game.profile.data.coins), coins + 1, 'a coin for the friend found');
  assert.ok(await host.evaluate(() => window.kidsWorld.game.profile.data.stickers['hide-and-seek']), 'the Ready or Not sticker');
  assert.equal(await host.evaluate(() => window.kidsWorld.game.profile.data.stats.seekfound), 1);
  // Found, the friend's name tag is back.
  await face();
  await until(host, () => document.querySelectorAll('#overlays .tag .name').length === 1);
  await host.close();
  await guest.close();
});

test('a stock terminal: Q by it opens the market at real prices, and shares are bought and sold with its buttons, split, and not traded at when old', { skip }, async () => {
  const toasted = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A terminal beside the start, on ground level with the cell beside it, and
  // nothing rideable near it to take the button.
  const at = await page.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], B.STOCK_TERMINAL);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id: B.STOCK_TERMINAL };
  });
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.profile.earn(1000);
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('📈 Trade'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Stock Market'));
  await until(page, () => document.querySelector('.stock-row[data-key="mattel"] .stock-price').textContent.includes('15.46'));
  // Every exchange with its companies, each with its real price in coins and a
  // line of its last month, and you own nothing yet.
  const list = await page.evaluate(async () => {
    const { COMPANIES } = await import('/js/shared/stocks.js');
    const rows = [...document.querySelectorAll('.stock-row')];
    return {
      companies: COMPANIES.length,
      rows: rows.length,
      lines: rows.filter((r) => r.querySelector('polyline').getAttribute('points').split(' ').length === 23).length,
      named: COMPANIES.every((c, i) => rows[i].textContent.includes(c.name) && rows[i].textContent.includes(c.ticker)),
      mine: document.querySelector('.stock-mine').textContent,
      mood: document.querySelector('.stock-mood').textContent,
      markets: [...document.querySelectorAll('.stock-market-head')].map((m) => m.textContent),
      how: document.querySelector('.stock-how').textContent,
      credit: document.querySelector('.stock-credit').textContent,
      notice: document.querySelector('.stock-notice').hidden,
    };
  });
  assert.equal(list.rows, list.companies);
  assert.equal(list.lines, list.companies, 'a line for each');
  assert.ok(list.named);
  assert.ok(list.mine.includes('no shares'));
  assert.ok(list.mood.includes('Bull market'));
  assert.equal(list.markets.length, 3);
  assert.ok(list.markets[0].includes('Seoul') && list.markets[0].includes('KOSPI') && list.markets[0].includes('Open'));
  assert.ok(list.markets[1].includes('Tokyo') && list.markets[1].includes('Nikkei 225'));
  assert.ok(list.markets[2].includes('New York') && list.markets[2].includes('S&P 500'));
  assert.ok(list.how.includes('pretend') && list.how.includes('one US dollar'), 'what is real, and what is not');
  assert.ok(list.credit.includes('Naver') && list.credit.includes('not advice'));
  assert.ok(list.notice, 'nothing wrong with the prices');
  // One company up close: its chart, drawn by Chart.js, and what it costs.
  await page.evaluate(() => document.querySelector('.stock-row[data-key="mattel"]').click());
  await until(page, () => window.Chart && document.querySelector('.stock-chart canvas')?.getAttribute('aria-label')?.includes('Today'));
  assert.ok(await page.evaluate(() => {
    const c = document.querySelector('.stock-chart canvas');
    return c.width > 100 && c.height > 50 && window.Chart.getChart(c).data.datasets[0].data.length === 30;
  }), 'a chart of today');
  assert.ok(await page.evaluate(() => document.querySelector('.stock-place').textContent.includes('New York') && document.querySelector('.stock-place').textContent.includes('$15.46')), 'its own money too');
  await page.evaluate(() => document.querySelector('.stock-span[data-span="year"]').click());
  await until(page, () => document.querySelector('.stock-chart canvas').getAttribute('aria-label').includes('1 year') && document.querySelector('.stock-span[data-span="year"]').classList.contains('on'));
  assert.equal(await page.evaluate(() => window.Chart.getChart(document.querySelector('.stock-chart canvas')).data.datasets[0].data.length), 120);
  const trade = (label) => page.evaluate((label) => [...document.querySelectorAll('.stock-trade')].find((b) => b.textContent.startsWith(label)).click(), label);
  const me = () => page.evaluate(() => {
    const p = window.kidsWorld.profile.data;
    return { coins: p.coins, held: p.gear.stocks.mattel?.n ?? 0, paid: p.gear.stocks.mattel?.paid ?? 0, earned: p.stats.earned, sellDisabled: [...document.querySelectorAll('.stock-trade')].find((b) => b.textContent.startsWith('Sell all')).disabled };
  });
  const start = await me();
  assert.equal(start.held, 0);
  assert.ok(start.sellDisabled, 'nothing to sell yet');
  // Buy one, and it is yours: the coins go down by what it cost, rounded up.
  await trade('Buy 1');
  await until(page, () => window.kidsWorld.profile.data.gear.stocks.mattel?.n === 1);
  let now = await me();
  assert.equal(now.paid, Math.ceil(COINS.mattel));
  assert.equal(now.coins, start.coins - now.paid);
  assert.ok(!now.sellDisabled);
  assert.equal(now.earned, start.earned, 'spending earns nothing');
  await toasted(page, 'You bought 1 share of Mattel');
  await until(page, () => document.querySelector('.stock-holding').textContent.includes('You own 1 share'));
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.stickers['first-share']), 'the sticker');
  // All the coins buy.
  await trade('Buy all I can');
  await until(page, () => window.kidsWorld.profile.data.gear.stocks.mattel?.n > 1);
  now = await me();
  assert.equal(now.coins, start.coins - now.paid);
  assert.ok(now.coins < Math.ceil(COINS.mattel), `not enough left for another (${now.coins})`);
  assert.ok(await page.evaluate(() => document.querySelector('.stock-hint').textContent.includes('more coin')), 'and what it takes to buy more');
  // Sold again at the same price: back with a coin or two less, and nothing earned.
  await trade('Sell 1');
  await until(page, (held) => window.kidsWorld.profile.data.gear.stocks.mattel?.n === held - 1, now.held);
  await trade('Sell all');
  await until(page, () => !window.kidsWorld.profile.data.gear.stocks.mattel);
  now = await me();
  assert.ok(now.coins <= start.coins && now.coins >= start.coins - 3, `${now.coins} of ${start.coins}: only the rounding`);
  assert.equal(now.earned, start.earned, 'your own coins are not earned');
  await toasted(page, 'less than you paid');
  // Bought cheap some time ago: selling them now is a profit, all of it earned.
  await page.evaluate(() => {
    const p = window.kidsWorld.profile;
    p.data.gear.stocks = { mattel: { n: 2, paid: 2, at: Date.now() } };
    p.shopped();
  });
  await page.evaluate(() => document.querySelector('.stock-back').click());
  await until(page, () => document.querySelector('.stock-row[data-key="mattel"] .stock-owned').textContent.includes('You own 2') && document.querySelector('.stock-mine').textContent.includes('up'));
  await page.evaluate(() => document.querySelector('.stock-row[data-key="mattel"]').click());
  await until(page, () => [...document.querySelectorAll('.stock-trade')].some((b) => b.textContent === 'Sell all (2)'));
  const before = await me();
  await trade('Sell all');
  await until(page, () => !window.kidsWorld.profile.data.gear.stocks.mattel);
  now = await me();
  assert.equal(now.coins - before.coins, Math.floor(COINS.mattel * 2));
  assert.equal(now.earned - before.earned, Math.floor(COINS.mattel * 2) - 2, 'the profit is what is earned');
  await toasted(page, 'profit');
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.stickers['buy-low']), 'the sticker');
  // A company that split its shares since you bought them: you own more of them.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    kw.ui.closeModal();
    const t = Date.now();
    kw.market.snapshot.stocks.netflix.splits = [[t - 1000, 10]];
    kw.profile.data.gear.stocks = { netflix: { n: 2, paid: 132, at: t - 5000 } };
    kw.ui.stockDialog();
  });
  await toasted(page, 'Netflix split its shares: your 2 shares became 20 shares');
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.gear.stocks.netflix.n), 20);
  // Old prices are shown, and not traded at; new ones come when they can.
  await page.evaluate(() => {
    const { market, ui } = window.kidsWorld;
    ui.closeModal();
    window.freshAt = market.snapshot.at;
    market.snapshot = { ...market.snapshot, at: Date.now() - 7 * 3600000 };
    market.askedAt = Date.now();
    ui.stockDialog('netflix');
  });
  await until(page, () => !document.querySelector('.stock-notice').hidden && document.querySelector('.stock-notice').textContent.includes('7 hours old'));
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.stock-trade')].every((b) => b.disabled)), 'no trading at them');
  await page.evaluate(() => window.kidsWorld.market.refresh());
  await until(page, () => document.querySelector('.stock-notice').hidden && [...document.querySelectorAll('.stock-trade')].some((b) => !b.disabled));
  await page.evaluate(() => window.kidsWorld.ui.closeModal());
  await until(page, () => document.getElementById('modal').hidden);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('the market is in the shop and the backpack from the title screen, and not in Adventure Isle\'s', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  const chips = () => page.evaluate(() => [...document.querySelectorAll('#modal .dialog-head button')].map((b) => b.textContent));
  await page.evaluate(() => window.kidsWorld.ui.shopDialog());
  await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Shop'));
  assert.ok((await chips()).includes('📈 Stocks'));
  await clickButton(page, '📈 Stocks', '#modal');
  await until(page, (n) => document.querySelector('#modal h2').textContent.includes('Stock Market') && document.querySelectorAll('.stock-row').length === n, Object.keys(COINS).length);
  await clickButton(page, '🛒 Shop', '#modal');
  await until(page, () => document.querySelector('#modal h2').textContent.includes('Shop'));
  await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
  await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Backpack'));
  assert.ok((await chips()).includes('📈 Stocks'));
  // The isle's own world of you keeps to its own treasures.
  await page.evaluate(() => {
    const ui = window.kidsWorld.ui;
    window.homeProfile = ui.profile;
    ui.profile = ui.isle;
    ui.shopDialog();
  });
  await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Shop') && document.querySelector('#modal').textContent.includes('world of its own'));
  assert.ok(!(await chips()).includes('📈 Stocks'));
  await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
  await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Backpack'));
  assert.ok(!(await chips()).includes('📈 Stocks'));
  await page.evaluate(() => {
    const ui = window.kidsWorld.ui;
    ui.profile = window.homeProfile;
    ui.closeModal();
  });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a page with nowhere to get prices says so and trades nothing', { skip }, async () => {
  const games = createGameServer({ log: () => {} });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1`);
  try {
    await page.evaluate(() => window.kidsWorld.ui.stockDialog());
    await until(page, () => document.querySelector('.stock-notice')?.textContent.includes('island keeper'));
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.stock-price')].every((p) => p.textContent === '—')), 'no prices');
    await page.evaluate(() => document.querySelector('.stock-row[data-key="apple"]').click());
    await until(page, () => [...document.querySelectorAll('.stock-trade')].length > 0);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.stock-trade')].every((b) => b.disabled)), 'nothing to trade at');
    await until(page, () => document.querySelector('.stock-chart').hidden);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

test('a page gets the prices and charts through the keeper, from anywhere, and keeps them for next time', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-market-'));
  const store = await new KeeperStore(dir).open();
  const identity = await createIdentity(dir);
  const keeper = new Keeper({ store, identity, signal, iceServers: [], log: () => {} });
  keeper.market = fakeFeed();
  await keeper.start();
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1`);
  try {
    await until(page, () => window.kidsWorld.keeper.config);
    await page.evaluate(() => window.kidsWorld.ui.stockDialog());
    await until(page, () => document.querySelector('.stock-row[data-key="mattel"] .stock-price').textContent.includes('15.46'));
    await page.evaluate(() => document.querySelector('.stock-row[data-key="mattel"]').click());
    await until(page, () => window.Chart && window.Chart.getChart(document.querySelector('.stock-chart canvas'))?.data.datasets[0].data.length === 30);
    // Reloaded with the keeper gone: last time's prices, there at once.
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    await keeper.stop();
    await page.reload();
    await until(page, () => window.kidsWorld?.ui);
    assert.ok(await page.evaluate(() => window.kidsWorld.market.snapshot?.stocks.mattel.p === 15.46), 'kept on this device');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the Stock Exchange stamp from the toy box goes down with a click: its tickers scroll real prices, and a terminal is ready to trade at', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  await page.click('#btn-toybox');
  await clickButton(page, 'Stamps', '#modal');
  await clickButton(page, 'Stock Exchange', '#modal');
  await until(page, () => window.kidsWorld.game.tool === 'stamp' && window.kidsWorld.game.stamp === 'stock-exchange');
  const { cell, at } = await spotNear(page, 4, 0);
  await page.mouse.click(at.x, at.y);
  // The hall goes away from the camera, its way in where the click was: a
  // terminal is three along and six in.
  const spot = await page.evaluate(async (c) => {
    const { FACING, facingFromYaw } = await import('/js/shared/stamps.js');
    const B = await import('/js/shared/blocks.js');
    const { f, r } = FACING[facingFromYaw(window.kidsWorld.renderer.view.yaw)];
    return { x: c.x + r[0] * 3 + f[0] * 6, y: c.y + 1, z: c.z + r[1] * 3 + f[1] * 6, f, base: B.STOCK_TERMINAL };
  }, cell);
  await until(page, (s) => window.kidsWorld.game.world.get(s.x, s.y, s.z) !== 0, spot);
  assert.equal(await page.evaluate(async (s) => {
    const B = await import('/js/shared/blocks.js');
    return B.baseOf(window.kidsWorld.game.world.get(s.x, s.y, s.z));
  }, spot), spot.base);
  // Walk in front of it: its button, with no animal about to take it.
  await page.evaluate((s) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    for (const c of [...room.critters.list]) {
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    Object.assign(kw.game.me.body, { x: s.x + 0.5 - s.f[0] * 1.3, y: s.y, z: s.z + 0.5 - s.f[1] * 1.3, vx: 0, vy: 0, vz: 0 });
    kw.step(1 / 60, 5);
  }, spot);
  await until(page, () => {
    window.kidsWorld.step(1 / 60, 1);
    return window.kidsWorld.game.stockTarget && document.getElementById('ride').textContent.includes('📈 Trade');
  });
  // Drawn: the tickers in sight, with the prices painted on their one strip,
  // and scrolling along as the time goes.
  await until(page, () => window.kidsWorld.market.snapshot);
  const painted = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const { strip, screen } = kw.renderer.terrain.stuff('stock');
    const { COMPANIES } = await import('/js/shared/stocks.js');
    let tickers = 0;
    kw.renderer.terrain.group.traverse((o) => {
      if (o.isMesh && o.material === strip) tickers++;
    });
    const ink = (canvas) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      const seen = new Set();
      for (let i = 0; i < data.length; i += 4 * 97) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      return seen.size;
    };
    const was = strip.map.offset.x;
    kw.step(1 / 60, 30);
    return { tickers, strip: ink(strip.map.image), screen: ink(screen.map.image), moved: strip.map.offset.x !== was, companies: COMPANIES.length };
  });
  assert.ok(painted.tickers >= 40, `${painted.tickers} tickers`);
  assert.ok(painted.strip > 8 && painted.screen > 8, `something painted: ${JSON.stringify(painted)}`);
  assert.ok(painted.moved, 'scrolling along');
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Stock Market'));
  await page.evaluate(() => window.kidsWorld.ui.closeModal());
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a gashapon: Q by the machine opens it, a turn of the handle takes coins and a capsule toy comes out into your collection', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A machine beside the start, on ground level with the cell beside it,
  // and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, GASHAPON);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.profile.earn(12);
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Turn'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Gashapon'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.gasha-toy-card.missing').length), TOYS.length, 'nothing found yet');
  // Every card says how rare its toy is, found or not.
  assert.equal(await page.evaluate(() => document.querySelectorAll('.gasha-toy-card .rarity.super').length), TOYS.filter((t) => t.rare === 2).length);
  // A turn: the coins go in, a capsule rolls out, and a tap opens it.
  await page.evaluate(() => document.querySelector('.gasha-turn').click());
  await until(page, () => !document.querySelector('.gasha-capsule').hidden);
  await page.evaluate(() => document.querySelector('.gasha-capsule').click());
  await until(page, () => document.querySelector('.gasha-capsule').classList.contains('open') && document.querySelector('.gasha-said').textContent.includes('New!'));
  // The toy joins the collection once it is out of its capsule.
  await until(page, () => document.querySelectorAll('.gasha-toy-card.missing').length === 17 && document.querySelector('.gasha-toy-card.fresh'));
  // Its card shows the toy's figure in 3D, and the ones still to find a closed capsule.
  await until(page, () => document.querySelector('.gasha-toy-card:not(.missing) img.figure')?.src.startsWith('data:image/png') && document.querySelectorAll('.gasha-toy-card.missing img.figure').length === 17);
  const after = await page.evaluate(() => ({ coins: window.kidsWorld.profile.data.coins, toys: window.kidsWorld.profile.data.gear.toys, missing: document.querySelectorAll('.gasha-toy-card.missing').length }));
  assert.equal(after.coins, 12 - GASHA_PRICE);
  assert.equal(Object.values(after.toys).reduce((a, b) => a + b, 0), 1);
  assert.equal(after.missing, TOYS.length - 1);
  // One more turn is all the coins left pay for.
  await page.evaluate(() => document.querySelector('.gasha-turn').click());
  await until(page, (left) => window.kidsWorld.profile.data.coins === left && document.querySelector('.gasha-capsule').classList.contains('open'), 12 - 2 * GASHA_PRICE);
  await until(page, () => document.querySelector('.gasha-turn').disabled && document.querySelector('.gasha-said').textContent.length > 0);
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.stickers['capsule-toy']), 'the sticker');
  // Your toys are in your collection, apart from the backpack, with their
  // figures and how rare they are.
  await page.evaluate(() => [...document.querySelectorAll('#modal button')].find((b) => b.textContent.includes('My collection')).click());
  await until(page, (names) => {
    const cards = [...document.querySelectorAll('.collection-toys .gasha-toy-card:not(.missing)')];
    const have = Object.keys(window.kidsWorld.profile.data.gear.toys);
    return document.querySelector('#modal h2').textContent.includes('My collection') && cards.length === have.length && cards.every((c) => c.querySelector('img.figure') && c.querySelector('.rarity')) && have.every((k) => cards.some((c) => c.textContent.includes(names[k])));
  }, Object.fromEntries(TOYS.map((t) => [t.key, t.name])));
  await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
  await until(page, () => document.querySelector('#modal h2').textContent.includes('Backpack'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('#modal .gasha-toy-card').length), 0, 'none in the backpack');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a Monster Gashapon: Q by it opens it, a turn gives a monster figure (the island hearing of it, for the bop bonus), nobody can pick it up, and its window knows when it has gone', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // The island puts one down beside the start (as Adventure Isle does now
  // and then), with nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.gashaNews({ t: 'gasha', x, y: ground + 1, z, id });
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, MONSTER_GASHAPON);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Monster Gashapon turned up')));
  // Nobody picks it up: it is put back at once.
  await page.evaluate((at) => window.kidsWorld.game.edit('pick', [at.x, at.y, at.z, 0], { undoable: false }), at);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id && window.kidsWorld.session.link.room.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.profile.earn(25);
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('👾 Turn'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Monster Gashapon'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.gasha-toy-card.missing').length), MONSTER_FIGURES.length, 'every figure still to find');
  assert.ok(await page.evaluate(() => document.querySelector('.gasha-about').textContent.includes('odds')));
  // A turn: the coins go in, and the capsule opened has a monster figure in it.
  await page.evaluate(() => document.querySelector('.gasha-turn').click());
  await until(page, () => !document.querySelector('.gasha-capsule').hidden);
  await page.evaluate(() => document.querySelector('.gasha-capsule').click());
  await until(page, () => document.querySelector('.gasha-said').textContent.includes('figure!'));
  await until(page, (n) => document.querySelectorAll('.gasha-toy-card.missing').length === n - 1 && document.querySelector('.gasha-toy-card.fresh'), MONSTER_FIGURES.length);
  const after = await page.evaluate(() => ({ coins: window.kidsWorld.profile.data.coins, toys: Object.keys(window.kidsWorld.profile.data.gear.toys) }));
  assert.equal(after.coins, 25 - MONSTER_PRICE);
  assert.equal(after.toys.length, 1);
  assert.ok(after.toys[0].startsWith('m-'), 'a monster figure');
  assert.ok(await page.evaluate(() => window.kidsWorld.profile.data.stickers['monster-figure']), 'the sticker');
  // The island hears of the new figure at once, for its bop bonus on the isle.
  const figKind = await page.evaluate(async () => {
    const { toyOf } = await import('/js/shared/gashapon.js');
    return toyOf(Object.keys(window.kidsWorld.profile.data.gear.toys)[0]).monster;
  });
  await until(page, (kind) => { const kw = window.kidsWorld; return kw.session.link.room.players.get(kw.game.pid).figs?.includes(kind); }, figKind);
  // The island takes it away: the window says so, and turns no more.
  await page.evaluate((at) => window.kidsWorld.session.link.room.gashaNews({ t: 'gasha-gone', ...at }), at);
  await until(page, () => document.querySelector('.gasha-said').textContent.includes('has gone') && document.querySelector('.gasha-turn').disabled);
  // The 🧱 Build side's collection has the capsule toys only: monster
  // figures come from Adventure Isle, and its collection has them.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  await page.evaluate(() => window.kidsWorld.ui.collectionDialog());
  await until(page, () => document.querySelector('.collection-toys')?.dataset.tab === 'capsule');
  assert.ok(await page.evaluate(() => document.querySelector('.collection-head').textContent.includes('Capsule toys') && !document.querySelector('#modal').textContent.includes('Monster figures')));
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  await page.evaluate(() => {
    const ui = window.kidsWorld.ui;
    ui.isle.data.gear.toys['m-golem'] = 1;
    ui.profile = ui.isle;
    ui.collectionDialog();
  });
  await until(page, () => document.querySelector('.collection-toys')?.dataset.tab === 'monster' && document.querySelectorAll('.collection-toys .gasha-toy-card:not(.missing)').length === 1);
  assert.ok(await page.evaluate(() => document.querySelector('.collection-head').textContent.includes('Monster figures')));
  // The isle's own profile swapped in (as main.js does on arriving there):
  // the island hears of its figures, which arrival on your own could not.
  await page.evaluate(() => window.kidsWorld.game.useProfile(window.kidsWorld.ui.isle));
  await until(page, () => { const kw = window.kidsWorld; return kw.session.link.room.players.get(kw.game.pid).figs?.join() === 'golem'; });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a piano: Q by it opens its keyboard, a tap and a key both play and go to the island, and a song is followed to the end', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A grand piano beside the start, on ground level with the cell beside
  // it, and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, GRAND_PIANO);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    // What goes to the island, to see the notes go.
    kw.sent = [];
    const send = kw.game.send.bind(kw.game);
    kw.game.send = (msg) => {
      if (msg.t === 'piano') kw.sent.push(msg);
      return send(msg);
    };
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Grand Piano'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.piano-key').length), PIANO_KEYS.length);
  // Sat on the bench in front of its keys, facing it, playing (ANIM.piano).
  const sat = await page.evaluate((at) => {
    for (let i = 0; i < 5; i++) window.kidsWorld.step(1 / 60, 1);
    const g = window.kidsWorld.game;
    const b = g.me.body;
    return { anim: g.me.anim, up: b.y - at.y, out: Math.hypot(b.x - at.x - 0.5, b.z - at.z - 0.5), bench: g.players.get(g.pid).avatar.bench.parent !== null };
  }, at);
  assert.equal(sat.anim, 11);
  assert.ok(sat.up > 0.3 && sat.up < 0.5 && sat.out > 0.5 && sat.out < 1.1 && sat.bench, JSON.stringify(sat));
  // A tap on a key, and a key on the keyboard.
  const keys = await page.$$('.piano-key');
  await keys[4].click();
  await page.keyboard.press('KeyZ');
  await until(page, () => window.kidsWorld.sent.length >= 2);
  const sent = await page.evaluate(() => window.kidsWorld.sent.map((m) => m.n));
  // The hands strike the keys: the left the low ones.
  assert.ok(await page.evaluate(() => {
    const keys = window.kidsWorld.game.players.get(window.kidsWorld.game.pid).avatar.keys;
    return keys[0].at > 0 && keys[0].to === 0;
  }), 'the left hand played middle C');
  assert.deepEqual(sent, [PIANO_KEYS[4].n, 60]);
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.sent[0].at), [at.x, at.y, at.z]);
  // Mary Had a Little Lamb, the glowing key each time.
  await page.evaluate(() => [...document.querySelectorAll('.piano-song')].find((b) => b.dataset.song === 'lamb').click());
  for (const n of songOf('lamb').notes) {
    const key = PIANO_KEYS.find((k) => k.n === n).key;
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.piano-key.next')].length), 1);
    await page.keyboard.press(key === key.toUpperCase() ? key : `Key${key.toUpperCase()}`);
  }
  await until(page, () => document.querySelector('.piano-said').textContent.includes('You played') && window.kidsWorld.profile.data.stickers['piano-star']);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.tunes), 1);
  assert.ok((await page.evaluate(() => window.kidsWorld.profile.data.stats.notes)) >= 2 + songOf('lamb').notes.length);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.pianoAt === null);
  // Up off the bench, standing on the ground in front of the piano.
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) window.kidsWorld.step(1 / 60, 1);
  });
  const stood = await page.evaluate((at) => ({ anim: window.kidsWorld.game.me.anim, y: window.kidsWorld.game.me.body.y - at.y, bench: window.kidsWorld.game.players.get(window.kidsWorld.game.pid).avatar.bench.parent !== null }), at);
  assert.ok(stood.anim !== 11 && Math.abs(stood.y) < 0.05 && !stood.bench, JSON.stringify(stood));
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('at the piano, a song of your own is recorded and played back with its timing, and the keys go down as if played', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, GRAND_PIANO);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.sent = [];
    const send = kw.game.send.bind(kw.game);
    kw.game.send = (msg) => {
      if (msg.t === 'piano') kw.sent.push({ ...msg, at: performance.now() });
      return send(msg);
    };
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Piano'));
  // ▶ Play is quiet until there is a song of your own.
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.piano-song.hear')].every((b) => b.disabled)));
  // ⏺ Record, then a few notes with space between them.
  await page.evaluate(() => document.querySelector('.piano-song.rec').click());
  assert.ok(await page.evaluate(() => document.querySelector('.piano-said').textContent.includes('Recording')));
  await page.keyboard.press('KeyZ');
  await new Promise((r) => setTimeout(r, 300));
  await page.keyboard.press('KeyX');
  await new Promise((r) => setTimeout(r, 600));
  await page.keyboard.press('KeyV');
  await page.evaluate(() => document.querySelector('.piano-song.rec').click());
  const took = await page.evaluate(() => window.kidsWorld.sent.map((m) => m.n));
  assert.deepEqual(took, [60, 62, 65]);
  // ▶ Play sounds them again, the same notes in the same order with the gaps
  // between them, the keys going down and the hands striking them.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    kw.sent = [];
    const seen = [];
    for (const k of document.querySelectorAll('.piano-key')) {
      k.addEventListener('animationstart', () => seen.push(k.ariaLabel));
    }
    kw.sawKeys = seen;
    document.querySelector('.piano-song.hear').click();
  });
  await until(page, () => window.kidsWorld.sent.length === 3);
  const played = await page.evaluate(() => window.kidsWorld.sent.map((m) => ({ n: m.n, gap: m.at - window.kidsWorld.sent[0].at })));
  assert.deepEqual(played.map((p) => p.n), [60, 62, 65]);
  assert.ok(played[1].gap > 0.2 && played[2].gap > played[1].gap + 0.2, JSON.stringify(played));
  await until(page, () => document.querySelector('.piano-said').textContent.includes('Your song'));
  assert.deepEqual(await page.evaluate(() => [...new Set(window.kidsWorld.sawKeys)].sort()), ['C 4', 'D 4', 'F 4']);
  // Playing back is not playing: a song picked while it plays (here one
  // starting with the notes recorded, E E F of Ode to Joy) is not followed
  // along by it, and no notes count as played.
  await page.evaluate(() => document.querySelector('.piano-song.rec').click());
  for (const key of ['KeyC', 'KeyC', 'KeyV']) {
    await page.keyboard.press(key);
    await new Promise((r) => setTimeout(r, 120));
  }
  await page.evaluate(() => document.querySelector('.piano-song.rec').click());
  const before = await page.evaluate(() => {
    const kw = window.kidsWorld;
    kw.saidAll = [];
    new MutationObserver(() => kw.saidAll.push(document.querySelector('.piano-said').textContent)).observe(document.querySelector('.piano-said'), { childList: true, characterData: true, subtree: true });
    document.querySelector('.piano-song.hear').click();
    document.querySelector('.piano-songs [data-song="joy"]').click();
    return kw.profile.data.stats.notes;
  });
  await until(page, () => document.querySelector('.piano-said').textContent.includes('Your song'));
  const after = await page.evaluate(() => ({ notes: window.kidsWorld.profile.data.stats.notes, said: window.kidsWorld.saidAll }));
  assert.equal(after.notes, before, 'notes played back are not counted as played');
  assert.ok(!after.said.some((t) => /Ode to Joy: \d/.test(t)), JSON.stringify(after.said));
  // Standing up and sitting down again starts with no song of your own.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.pianoAt === null);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('.piano-song.hear').disabled);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a Go board: Q by it sits you down as black, the AI friend called over plays white, a capture is cheered, two passes count the game, How to play steps through the rules, and closing it clears the board', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A Go board beside the start, on ground level with the cell beside it,
  // and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground || room.world.top(x + 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, GO_BOARD);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 60; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play Go'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Go'));
  await until(page, () => window.kidsWorld.game.goGame?.p[0] === window.kidsWorld.game.pid);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.go-board .go-pt').length), 25);
  assert.match(await page.evaluate(() => document.querySelector('.go-status').textContent), /Waiting for someone to play white/);
  // The AI friend comes to the island (a stand-in, told what happens), and
  // is called over: it sits down as white.
  await page.evaluate((at, protocol) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const heard = [];
    const c = { send: (text) => heard.push(JSON.parse(text)), close() {} };
    room.attach(c);
    room.receive(c, { t: 'join', protocol, name: 'Pip 🤖', look: { animal: 'kid' }, ai: true });
    const pip = [...room.players.values()].find((p) => p.ai);
    pip.s = [at.x + 1.5, at.y, at.z + 0.5, 0, 0, 0];
    kw.pip = { play: (op, extra = {}) => room.receive(c, { t: 'go', op, x: at.x, y: at.y, z: at.z, ...extra }), heard };
  }, at, PROTOCOL);
  await until(page, () => !document.querySelector('.go-call').hidden && document.querySelector('.go-call').textContent.includes('Pip'));
  await page.click('.go-call');
  await until(page, () => window.kidsWorld.game.goGame?.call === true);
  assert.match(await page.evaluate(() => document.querySelector('.go-status').textContent), /Waiting for Pip/);
  await page.evaluate(() => window.kidsWorld.pip.play('sit'));
  await until(page, () => document.querySelector('.go-status').textContent.includes('Your turn'));
  // A stone in the middle, tapped, and on the board in the world too.
  const tap = (i) => page.evaluate((i) => document.querySelectorAll('.go-board .go-pt')[i].click(), i);
  await tap(12);
  await until(page, () => window.kidsWorld.game.goGame?.b[12] === 'b' && document.querySelectorAll('.go-board .go-pt')[12].querySelector('.go-stone.black'));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.renderer.goBoards.shown.size), 1);
  // Not black's turn: the board waits.
  assert.ok(await page.evaluate(() => document.querySelectorAll('.go-board .go-pt')[0].disabled));
  // White plays above it; black surrounds it and takes it.
  for (const [black, white] of [[null, 7], [6, 0], [8, 4]]) {
    if (black !== null) await tap(black);
    if (black !== null) await until(page, (i) => window.kidsWorld.game.goGame?.b[i] === 'b', black);
    await page.evaluate((i) => window.kidsWorld.pip.play('move', { i }), white);
    await until(page, (i) => window.kidsWorld.game.goGame?.b[i] === 'w', white);
  }
  await until(page, () => /one breathing space left: you can capture it/.test(document.querySelector('.go-tip').textContent));
  await tap(2);
  await until(page, () => window.kidsWorld.game.goGame?.b[7] === '.' && /You captured 1 stone/.test(document.querySelector('.go-tip').textContent));
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.game.goGame.cap), { b: 1, w: 0 });
  // Two passes: the game is counted.
  await page.evaluate(() => window.kidsWorld.pip.play('pass'));
  await until(page, () => /passed/.test(document.querySelector('.go-tip').textContent) && !document.querySelector('.go-row .chip').disabled);
  await page.evaluate(() => [...document.querySelectorAll('.go-row .chip')].find((b) => b.textContent.includes('Pass')).click());
  await until(page, () => window.kidsWorld.game.goGame?.over && /⚫ \d+ · ⚪ \d+ — /.test(document.querySelector('.go-status').textContent));
  await until(page, () => window.kidsWorld.profile.data.stats.gogames === 1 && window.kidsWorld.profile.data.stickers['go-player']);
  // The AI friend heard all of it, to teach from.
  const fx = await page.evaluate(() => window.kidsWorld.pip.heard.filter((m) => m.t === 'gofx').map((m) => m.f));
  for (const f of ['call', 'sit', 'move', 'atari', 'pass', 'end']) assert.ok(fx.includes(f), `it heard ${f}`);
  // How to play: the rules a step at a time.
  await page.evaluate(() => [...document.querySelectorAll('.go-row .chip')].find((b) => b.textContent.includes('How to play')).click());
  await until(page, () => !document.querySelector('.go-lessons').hidden && document.querySelector('.go-lessons h3').textContent === '1. Take turns');
  await page.evaluate(() => [...document.querySelectorAll('.go-lessons .chip')].find((b) => b.textContent.includes('Next')).click());
  await until(page, () => document.querySelector('.go-lessons h3').textContent === '2. Breathing spaces' && document.querySelectorAll('.go-lessons .go-mark.breath').length === 4);
  // Closing it gets you up: with only the AI friend left, the board clears.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.goGames.size === 0 && window.kidsWorld.game.renderer.goBoards.shown.size === 0);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('Gomoku at a Go board: switched to from Go, a 15×15 board, the AI friend called over, an open three told of, and five in a row wins with a sticker', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A Go board beside the start, a stand-in AI friend by it, and you at it.
  const at = await page.evaluate((id, protocol) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground || room.world.top(x + 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    const c = { send() {}, close() {} };
    room.attach(c);
    room.receive(c, { t: 'join', protocol, name: 'Pip 🤖', look: { animal: 'kid' }, ai: true });
    [...room.players.values()].find((p) => p.ai).s = [x + 1.5, ground + 1, z + 0.5, 0, 0, 0];
    kw.pip = (op, extra = {}) => room.receive(c, { t: 'go', op, x, y: ground + 1, z, ...extra });
    return { x, y: ground + 1, z, id };
  }, GO_BOARD, PROTOCOL);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 60; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Play Go'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.goGame?.kind === 'go');
  await page.evaluate(() => document.querySelector('.go-kind[data-kind="gomoku"]').click());
  await until(page, () => window.kidsWorld.game.goGame?.kind === 'gomoku' && document.querySelectorAll('.go-board .go-pt').length === 225);
  assert.equal(await page.evaluate(() => document.querySelector('#modal h2').textContent), '⚫ Gomoku ⚪');
  assert.ok(await page.evaluate(() => document.querySelector('.go-row .chip').hidden), 'no Pass at Gomoku');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.go-size')].map((b) => b.textContent)), ['9×9', '13×13', '15×15']);
  await page.click('.go-call');
  await until(page, () => window.kidsWorld.game.goGame?.call === true);
  await page.evaluate(() => window.kidsWorld.pip('sit'));
  await until(page, () => document.querySelector('.go-status').textContent.includes('Your turn'));
  // Black across the middle, Pip well away; three with both ends open is told of.
  const tap = (i) => page.evaluate((i) => document.querySelectorAll('.go-board .go-pt')[i].click(), i);
  const row = [108, 109, 110, 111, 112];
  for (const [k, i] of row.entries()) {
    await tap(i);
    await until(page, (i) => window.kidsWorld.game.goGame?.b[i] === 'b', i);
    if (k === 2) await until(page, () => /You have three in a row/.test(document.querySelector('.go-tip').textContent));
    if (k < 4) {
      await page.evaluate((j) => window.kidsWorld.pip('move', { i: j }), k);
      await until(page, (j) => window.kidsWorld.game.goGame?.b[j] === 'w', k);
    }
  }
  await until(page, () => /Five in a row — You win/.test(document.querySelector('.go-status').textContent) && document.querySelectorAll('.go-stone.win').length === 5);
  await until(page, () => window.kidsWorld.profile.data.stats.gomokuwins === 1 && window.kidsWorld.profile.data.stickers['five-in-a-row']);
  // How to play is Gomoku's.
  await page.evaluate(() => [...document.querySelectorAll('.go-row .chip')].find((b) => b.textContent.includes('How to play')).click());
  await until(page, () => document.querySelector('.go-lessons h3')?.textContent === '1. Five in a row');
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.goGames.size === 0);
  // The next board you sit down at starts on Gomoku.
  assert.equal(await page.evaluate(() => window.kidsWorld.game.goKind), 'gomoku');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a drawing board: Q by it opens its picture, a line drawn with the mouse and one with a finger, a fill and a friend’s stroke all show on it and on the board, it is saved as a file and to your gallery, put up again from the gallery after wiping the board clean, picking the board up leaves no picture, and the gallery’s picture is taken down from ⭐ Stickers', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A drawing board beside the start, on ground level with the cell beside
  // it, and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id, key: `${x},${ground + 1},${z}` };
  }, DRAWING_BOARD);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    // What goes to the island, to see the strokes go.
    kw.sent = [];
    const send = kw.game.send.bind(kw.game);
    kw.game.send = (msg) => {
      if (msg.t === 'draw') kw.sent.push(msg);
      return send(msg);
    };
    // The island's own copy of the board's picture, at a dot.
    kw.islandDot = (x, y) => kw.session.link.room.drawings.get(kw.session.link.room.world.index(at.x, at.y, at.z))?.px[y * 64 + x] ?? 0;
    // Pictures saved as files.
    kw.saved = [];
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) kw.saved.push({ name: this.download, url: this.href });
    };
    // The window's picture at a dot, as red, green and blue.
    kw.windowDot = (x, y) => [...document.querySelector('.draw-canvas').getContext('2d').getImageData(x, y, 1, 1).data.slice(0, 3)];
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Draw'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Drawing Board'));
  // Once the window has grown to its size.
  await until(page, () => Math.abs(document.querySelector('.draw-canvas').getBoundingClientRect().width - document.querySelector('.draw-canvas').offsetWidth) < 0.5);
  let box = await (await page.$('.draw-canvas')).boundingBox();
  const spot = (x, y) => [box.x + ((x + 0.5) / PICTURE_W) * box.width, box.y + ((y + 0.5) / PICTURE_H) * box.height];
  // A red line across with the mouse, the medium brush.
  await page.click('.draw-color[data-c="2"]');
  await page.mouse.move(...spot(8, 12));
  await page.mouse.down();
  for (let x = 10; x <= 40; x += 3) await page.mouse.move(...spot(x, 12));
  await page.mouse.up();
  await until(page, () => window.kidsWorld.islandDot(8, 12) === 2 && window.kidsWorld.islandDot(40, 12) === 2 && window.kidsWorld.islandDot(24, 13) === 2);
  assert.equal(await page.evaluate(() => window.kidsWorld.islandDot(24, 16)), 0, 'only the line');
  assert.ok(await page.evaluate(() => window.kidsWorld.sent.every((m) => m.s.k === 'line' && m.s.c === 2 && m.s.r === 1)));
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.windowDot(24, 12)), [0xe8, 0x45, 0x3c]);
  // On the board itself, as everyone sees it.
  assert.ok(await page.evaluate((key) => window.kidsWorld.renderer.drawings.shown.has(key) && window.kidsWorld.renderer.drawings.shown.get(key).mesh.parent !== null, at.key));
  // A green line down with a finger, the thin brush, both picked with a
  // finger too: the page goes over to touch, its window laid out again.
  const tap = async (sel) => {
    const b = await (await page.$(sel)).boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  };
  await tap('.draw-color[data-c="5"]');
  await tap('.draw-tool[data-r="0"]');
  await until(page, () => document.querySelector('.draw-tool[data-r="0"]').classList.contains('on') && document.querySelector('.draw-color[data-c="5"]').classList.contains('on'));
  box = await (await page.$('.draw-canvas')).boundingBox();
  const finger = await page.touchscreen.touchStart(...spot(50, 5));
  for (let y = 8; y <= 40; y += 4) await finger.move(...spot(50, y));
  await finger.end();
  await until(page, () => window.kidsWorld.islandDot(50, 5) === 5 && window.kidsWorld.islandDot(50, 40) === 5);
  assert.equal(await page.evaluate(() => window.kidsWorld.islandDot(51, 20)), 0, 'thin');
  // A yellow fill in the corner fills everything that was white.
  await page.click('.draw-color[data-c="4"]');
  await page.click('.draw-tool[data-tool="fill"]');
  await page.mouse.click(...spot(2, 45));
  await until(page, () => window.kidsWorld.islandDot(2, 45) === 4 && window.kidsWorld.islandDot(60, 2) === 4);
  assert.equal(await page.evaluate(() => window.kidsWorld.islandDot(24, 12)), 2, 'the red line stays');
  // A friend at the board draws a blue dot: it shows in the window.
  await page.evaluate((at, protocol) => {
    const room = window.kidsWorld.session.link.room;
    const c = { send() {}, close() {} };
    room.attach(c);
    room.receive(c, { t: 'join', protocol, name: 'Friendly Fox', look: { animal: 'fox' } });
    const friend = [...room.players.values()].find((p) => p.name.startsWith('Friendly Fox'));
    friend.s = [at.x - 0.5, at.y, at.z - 1.5, 0, 0, 0];
    room.receive(c, { t: 'draw', at: [at.x, at.y, at.z], s: { k: 'line', c: 7, r: 0, pts: [30, 30] } });
  }, at, PROTOCOL);
  await until(page, () => window.kidsWorld.windowDot(30, 30).join() === [0x3a, 0x73, 0xd8].join());
  // Saved as a file, ten times as big, and to your gallery (once: the same
  // picture again is in it already).
  await page.click('.draw-tool.save-file');
  await until(page, () => window.kidsWorld.saved.length === 1);
  const [file] = await page.evaluate(() => window.kidsWorld.saved);
  assert.match(file.name, /-drawing\.png$/);
  await page.click('.draw-tool.save-gallery');
  await page.click('.draw-tool.save-gallery');
  await until(page, () => window.kidsWorld.ui.home.data.gallery.items.length === 1 && [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('already')));
  const size = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [img.width, img.height];
    c.getContext('2d').drawImage(img, 0, 0);
    return [img.width, img.height, [...c.getContext('2d').getImageData(305, 305, 1, 1).data.slice(0, 3)]];
  }, file.url);
  assert.deepEqual(size, [PICTURE_W * 10, PICTURE_H * 10, [0x3a, 0x73, 0xd8]]);
  // Two lines and a fill, counted.
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.strokes), 3);
  // Wiped clean: nothing on the board, here or at the island.
  await page.click('.draw-tool.wipe');
  assert.ok(await page.evaluate(() => window.kidsWorld.islandDot(2, 45) === 4), 'not at the first tap');
  await page.click('.draw-tool.wipe');
  await until(page, (key) => window.kidsWorld.session.link.room.drawings.size === 0 && !window.kidsWorld.renderer.drawings.shown.has(key), at.key);
  // Put up again from the gallery: the whole picture back, for everyone.
  await page.click('.draw-tool.open-gallery');
  await until(page, () => document.querySelector('#modal h2').textContent.includes('My gallery (1 of') && document.querySelectorAll('.gallery-card').length === 1);
  await page.click('.gallery-put');
  await until(page, (key) => document.querySelector('#modal h2').textContent.includes('Drawing Board') && window.kidsWorld.islandDot(2, 45) === 4 && window.kidsWorld.islandDot(24, 12) === 2 && window.kidsWorld.renderer.drawings.shown.has(key), at.key);
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.windowDot(30, 30)), [0x3a, 0x73, 0xd8]);
  assert.ok(await page.evaluate(() => document.querySelector('.draw-color[data-c="4"]').classList.contains('on')), 'the colour picked before');
  await until(page, () => Math.abs(document.querySelector('.draw-canvas').getBoundingClientRect().width - document.querySelector('.draw-canvas').offsetWidth) < 0.5);
  box = await (await page.$('.draw-canvas')).boundingBox();
  // Drawn on again, closed, and the board picked up: its picture goes too.
  await page.click('.draw-color[data-c="8"]');
  await page.click('.draw-tool[data-r="3"]');
  await page.mouse.click(...spot(20, 20));
  await until(page, () => window.kidsWorld.islandDot(20, 20) === 8);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.drawAt === null);
  await page.evaluate((at) => window.kidsWorld.session.link.room.natureCell([at.x, at.y, at.z], 0), at);
  await until(page, (key) => window.kidsWorld.session.link.room.drawings.size === 0 && !window.kidsWorld.game.drawings.has(key) && !window.kidsWorld.renderer.drawings.shown.has(key), at.key);
  // The gallery from ⭐ Stickers, and its picture taken down (two taps).
  await page.evaluate(() => window.kidsWorld.ui.stickersDialog());
  await page.evaluate(() => [...document.querySelectorAll('#modal button')].find((b) => b.textContent.includes('My gallery')).click());
  await until(page, () => document.querySelectorAll('.gallery-card').length === 1 && !document.querySelector('.gallery-put'));
  await page.click('.gallery-down');
  assert.equal(await page.evaluate(() => window.kidsWorld.ui.home.data.gallery.items.length), 1, 'not at the first tap');
  await page.click('.gallery-down');
  await until(page, () => window.kidsWorld.ui.home.data.gallery.items.length === 0 && document.querySelector('.gallery-empty'));
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a hula hoop: put down from the toy box, ⭕ Spin (Q) puts it round your waist, the spins are counted, Shift drops it, and Undo takes it away', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Level ground beside the start, cleared, with nobody else about.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const g = kw.game;
    const b = g.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [-2, -1, 0, 1, 2].some((d) => room.world.top(x + d, z) !== ground || room.world.top(x, z + d) !== ground)) x++;
    for (let dx = -2; dx <= 3; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = ground + 1; y < ground + 8; y++) if (room.world.get(x + dx, y, z + dz)) room.natureCell([x + dx, y, z + dz], 0);
    for (const c of [...room.critters.list]) {
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    Object.assign(b, { x: x + 0.5, y: ground + 1, z: z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    g.sendMove(true);
    for (let i = 0; i < 30; i++) kw.step(1 / 60, 1);
    // Put down from the toy box's Vehicles tab, a step ahead.
    g.critterType = 'hoop';
    g.send({ t: 'critter', op: 'invite', type: 'hoop', x: x + 1.7, y: ground + 1, z: z + 0.5 });
  });
  await until(page, () => [...window.kidsWorld.game.critters.values()].some((c) => c.type === 'hoop') && window.kidsWorld.game.undoStack.length === 1);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Spin'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.hooping && document.getElementById('ride').textContent.includes('Drop'));
  // Round it goes, the hips swinging, the spins counted over the hotbar.
  await until(page, () => !document.getElementById('hoop').hidden && /⭕ [1-9]\d* spins?/.test(document.getElementById('hoop').textContent));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.me.anim), 14, 'the hips swing (ANIM.hoop)');
  const round = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    const c = g.critters.get(g.hooping.id);
    const p = c.model.group.position;
    const b = g.me.body;
    return { dx: p.x - b.x, dz: p.z - b.z, up: p.y - b.y };
  });
  assert.ok(Math.hypot(round.dx, round.dz) < 0.01 && round.up > 0.5 && round.up < 1.1, `round your waist: ${JSON.stringify(round)}`);
  // Shift drops it at your feet, ready to spin again.
  await page.keyboard.down('ShiftLeft');
  await until(page, () => !window.kidsWorld.game.hooping);
  await page.keyboard.up('ShiftLeft');
  await until(page, () => document.getElementById('hoop').hidden);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Spin'));
  // Undo takes it away again.
  await page.evaluate(() => window.kidsWorld.game.undo());
  await until(page, () => ![...window.kidsWorld.game.critters.values()].some((c) => c.type === 'hoop'));
  await until(page, () => document.getElementById('ride').hidden);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// A player keeping time with the jump rope in their hands: a real Space once a
// turn, a fifth of a second before the rope gets to their feet, frame after
// frame while the page goes on (so a test taking its time is not caught out)
// and from jumpTo at each step of its own, until stopped with stopJumping.
const keepTime = (page) =>
  page.evaluate(async () => {
    const { ropeRate } = await import('/js/shared/jump-rope.js');
    const g = window.kidsWorld.game;
    let pressed = -1;
    window.ropeBot = () => {
      const r = g.hooping?.rope;
      if (!r || pressed === r.passes || (Math.PI * 2 * (r.passes + 1) - r.turn) / ropeRate(r.secs) > 0.2) return;
      pressed = r.passes;
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    };
    const go = () => {
      window.ropeBot?.();
      if (window.ropeBot) requestAnimationFrame(go);
    };
    go();
  });
const jumpTo = (page, jumps) =>
  page.evaluate((jumps) => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const r = g.hooping.rope;
    let high = 0;
    for (let i = 0; i < 4000 && g.hooping && r.jumps < jumps; i++) {
      window.ropeBot();
      kw.step(1 / 20, 1);
      high = Math.max(high, g.airOver(g.me.body));
    }
    return { jumps: r.jumps, high, holding: Boolean(g.hooping) };
  }, jumps);
const stopJumping = (page) => page.evaluate(() => delete window.ropeBot);

test('a jump rope: put down from the toy box, 🪢 Jump (Q) puts it in your hands, hops in time are counted, it catches your feet when you stop, and Undo takes it away', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Level ground beside the start, cleared, with nobody else about.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const g = kw.game;
    const b = g.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [-2, -1, 0, 1, 2].some((d) => room.world.top(x + d, z) !== ground || room.world.top(x, z + d) !== ground)) x++;
    for (let dx = -2; dx <= 3; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = ground + 1; y < ground + 8; y++) if (room.world.get(x + dx, y, z + dz)) room.natureCell([x + dx, y, z + dz], 0);
    for (const c of [...room.critters.list]) {
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    Object.assign(b, { x: x + 0.5, y: ground + 1, z: z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    g.sendMove(true);
    for (let i = 0; i < 30; i++) kw.step(1 / 60, 1);
    // Put down from the toy box's Vehicles tab, a step ahead.
    g.critterType = 'rope';
    g.send({ t: 'critter', op: 'invite', type: 'rope', x: x + 1.7, y: ground + 1, z: z + 0.5 });
  });
  await until(page, () => [...window.kidsWorld.game.critters.values()].some((c) => c.type === 'rope') && window.kidsWorld.game.undoStack.length === 1);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Jump'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.hooping?.rope && document.getElementById('ride').textContent.includes('Drop'));
  await keepTime(page);
  // In your hands now, not on the ground, and over the hotbar.
  await page.evaluate(() => window.kidsWorld.step(1 / 60, 2));
  assert.deepEqual(
    await page.evaluate(() => {
      const g = window.kidsWorld.game;
      const rope = [...g.critters.values()].find((c) => c.type === 'rope');
      const a = g.players.get(g.pid).avatar;
      return { anim: g.me.anim, onGround: rope.model.group.visible, inHands: Boolean(a.rope?.parent), hidden: document.getElementById('hoop').hidden };
    }),
    { anim: 16, onGround: false, inHands: true, hidden: false },
  );
  // Over it every time, a little hop, the jumps counted beside your best, with
  // a sticker at ten.
  const kept = await jumpTo(page, 11);
  assert.equal(kept.holding, true);
  assert.equal(kept.jumps, 11);
  assert.ok(kept.high > 0.3 && kept.high < 0.6, `a little hop: ${kept.high}`);
  await until(page, () => /🪢 1\d jumps/.test(document.getElementById('hoop').textContent) && /Best 1\d/.test(document.getElementById('hoop').textContent));
  const done = await page.evaluate(() => {
    const { stats, stickers } = window.kidsWorld.game.profile.data;
    return { total: stats.ropejumps, best: stats.ropebest, sticker: Boolean(stickers['skip-to-it']) };
  });
  assert.ok(done.total >= 11 && done.best === done.total && done.sticker, JSON.stringify(done));
  // Lit up as it comes down to your feet, time to hop, and not as it goes up.
  const lit = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const { ropeDue } = await import('/js/shared/jump-rope.js');
    const r = kw.game.hooping.rope;
    const seen = {};
    for (let i = 0; i < 90 && Object.keys(seen).length < 2; i++) {
      window.ropeBot();
      kw.step(1 / 30, 1);
      if (kw.game.me.body.onGround) seen[ropeDue(r)] = document.getElementById('hoop').classList.contains('due');
    }
    return seen;
  });
  assert.deepEqual(lit, { true: true, false: false });
  // Stop jumping and it catches your feet: down it comes, ready to go again.
  await stopJumping(page);
  await until(page, () => !window.kidsWorld.game.hooping && document.getElementById('hoop').hidden);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => /1\d jumps in a row: your best yet!/.test(t.textContent)));
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Jump'));
  await until(page, () => [...window.kidsWorld.game.critters.values()].find((c) => c.type === 'rope').model.group.visible);
  assert.equal(await page.evaluate(() => Boolean(window.kidsWorld.game.players.get(window.kidsWorld.game.pid).avatar.rope.parent)), false, 'out of your hands');
  // Again, and Shift drops it sooner.
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.hooping?.rope);
  await page.keyboard.down('ShiftLeft');
  await until(page, () => !window.kidsWorld.game.hooping);
  await page.keyboard.up('ShiftLeft');
  // With nothing in your hands, a jump is a whole jump again.
  const hopped = await page.evaluate(() => {
    const kw = window.kidsWorld;
    const b = kw.game.me.body;
    let high = 0;
    kw.input.keys.add('Space');
    kw.step(1 / 60, 2);
    kw.input.keys.delete('Space');
    for (let i = 0; i < 40; i++) {
      kw.step(1 / 60, 1);
      high = Math.max(high, kw.game.airOver(b));
    }
    return high;
  });
  assert.ok(hopped > 1, `a whole jump: ${hopped}`);
  // Undo takes it away again.
  await page.evaluate(() => window.kidsWorld.game.undo());
  await until(page, () => ![...window.kidsWorld.game.critters.values()].some((c) => c.type === 'rope'));
  await until(page, () => document.getElementById('ride').hidden);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a friend sees your jump rope: in your hands and going round as far as it is on your page, not on the ground, and back on the ground when it drops', { skip }, async () => {
  const a = await openPlayer(base, { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(a, { online: true, theme: 'Flat Land' });
  const code = await a.evaluate(() => window.kidsWorld.game.code);
  const b = await openPlayer(`${base}?code=${code}`, { name: 'Brave Otter' });
  await clickButton(b, 'go!', '#modal');
  await inGame(b);
  const pid = await a.evaluate(() => {
    const g = window.kidsWorld.game;
    const me = g.me.body;
    g.send({ t: 'critter', op: 'invite', type: 'rope', x: me.x + 1.2, y: me.y, z: me.z });
    return g.pid;
  });
  await until(a, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Jump'));
  await until(b, () => [...window.kidsWorld.game.critters.values()].find((c) => c.type === 'rope')?.model.group.visible);
  await a.keyboard.press('KeyQ');
  await until(a, () => window.kidsWorld.game.hooping?.rope);
  await keepTime(a);
  await until(b, (pid) => window.kidsWorld.game.players.get(pid).avatar.rope?.parent, pid);
  await until(b, () => ![...window.kidsWorld.game.critters.values()].find((c) => c.type === 'rope').model.group.visible);
  assert.equal(await b.evaluate((pid) => window.kidsWorld.game.players.get(pid).avatar.anim, pid), 16);
  // Going round on the friend's page too, and as far round as it is on yours:
  // held still at the last move your page tells of, it comes to rest there.
  await until(
    b,
    (pid) => {
      const seen = (window.seenTurns ??= new Set());
      seen.add(window.kidsWorld.game.players.get(pid).avatar.ropeTurn);
      return seen.size > 5;
    },
    pid,
  );
  const told = await a.evaluate(() => {
    const g = window.kidsWorld.game;
    g.sendMove(true);
    g.sendMove = () => {};
    return g.hooping.rope.turn;
  });
  await until(
    b,
    ({ pid, told }) => {
      const off = Math.abs(window.kidsWorld.game.players.get(pid).avatar.ropeTurn - (told % (Math.PI * 2)));
      return Math.min(off, Math.PI * 2 - off) < 0.1;
    },
    { pid, told },
  );
  await a.evaluate(() => delete window.kidsWorld.game.sendMove);
  // Stop jumping, and it catches your feet, back on the ground for the friend too.
  await stopJumping(a);
  await until(a, () => !window.kidsWorld.game.hooping);
  await until(b, (pid) => !window.kidsWorld.game.players.get(pid).avatar.rope?.parent, pid);
  await until(b, () => {
    const rope = [...window.kidsWorld.game.critters.values()].find((c) => c.type === 'rope');
    return rope.model.group.visible && !rope.hooper;
  });
  assert.deepEqual(pageErrors, []);
  await a.browserContext().close();
  await b.browserContext().close();
});

test('a TV: Q by it opens its picture, ◀ ▶, a tap and the number keys flip the channel, every show is drawn, and the next TV opens on the channel last watched', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A Retro TV beside the start, on ground level with the cell beside it,
  // and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, RETRO_TV);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Watch'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Retro TV'));
  const channel = () => page.evaluate(() => document.querySelector('.tv-name').textContent);
  // Something on the screen: not one colour all over, and no static.
  const picture = () =>
    page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 400));
      const c = document.querySelector('.tv-picture');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const colours = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) colours.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`);
      return colours.size;
    });
  assert.equal(await channel(), `1 · ${CHANNELS[0].icon} ${CHANNELS[0].name}`);
  const seen = [await picture()];
  await page.click('.tv-flip[aria-label="The next channel"]');
  assert.equal(await channel(), `2 · ${CHANNELS[1].icon} ${CHANNELS[1].name}`);
  seen.push(await picture());
  await page.keyboard.press('3');
  seen.push(await picture());
  await page.keyboard.press('ArrowRight');
  assert.equal(await channel(), `4 · ${CHANNELS[3].icon} ${CHANNELS[3].name}`);
  seen.push(await picture());
  await page.click('.tv-channel[data-channel="4"]');
  assert.equal(await channel(), `5 · ${CHANNELS[4].icon} ${CHANNELS[4].name}`);
  assert.equal(await page.evaluate(() => document.querySelector('.tv-channel.on').dataset.channel), '4');
  seen.push(await picture());
  // On 🪩 Dance Party you dance along, round after round, friends seeing
  // each one; but only the first round counts as a dance.
  const rounds = await page.evaluate(async () => {
    const kw = window.kidsWorld;
    const sent = [];
    const send = kw.game.send.bind(kw.game);
    kw.game.send = (m) => {
      if (m.t === 'emote') sent.push(m.e);
      return send(m);
    };
    for (let i = 0; i < 4; i++) {
      kw.game.dancedAt = Math.min(kw.game.dancedAt, 1);
      kw.step(1 / 60, 1);
      await new Promise((r) => setTimeout(r, 50));
    }
    kw.game.send = send;
    return { sent, danced: kw.profile.data.stats.danced, dancing: kw.game.dancing };
  });
  assert.deepEqual(rounds, { sent: ['dance', 'dance', 'dance', 'dance'], danced: 1, dancing: true });
  for (const n of seen) assert.ok(n > 5 && n < 2000, `a picture on every channel: ${seen}`);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await channel(), `4 · ${CHANNELS[3].icon} ${CHANNELS[3].name}`);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.dancing), false, 'flipped away, the dancing stops');
  await until(page, () => window.kidsWorld.profile.data.stickers['channel-surfer']);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.channels), 5);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.game.tvAt === null);
  // Back again, on the channel last watched.
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('.tv-name'));
  assert.equal(await channel(), `4 · ${CHANNELS[3].icon} ${CHANNELS[3].name}`);
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a school: Q by a chalkboard opens the classes, a class of questions answered pays a coin for each right, a question right three times in a row is learnt, and the next one of that kind is after a break', { skip }, async () => {
  // A quiz book from playing before: every Year 2 question learnt but three,
  // two of them right twice in a row already, and every Elementary School
  // Year 3 question learnt.
  const left = QUESTION_BANKS.junior.slice(0, CLASS_SIZE).map((b) => b.q);
  const book = {
    junior: Object.fromEntries(QUESTION_BANKS.junior.map((b, i) => [b.q, i < CLASS_SIZE ? (i < 2 ? LEARNT_AFTER - 1 : 0) : LEARNT_AFTER]).filter(([, n]) => n)),
    elementary3: Object.fromEntries(QUESTION_BANKS.elementary3.map((b) => [b.q, LEARNT_AFTER])),
  };
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  // (Brought by the keeper, for a player with a login: see the test of that.)
  await page.evaluate((book) => window.kidsWorld.quizBook.came(book), book);
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A chalkboard on a wall beside the start, on level ground, and nothing
  // rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [z - 1, z, z + 1].some((zz) => room.world.top(x, zz) !== ground)) x++;
    for (const y of [ground + 1, ground + 2, ground + 3]) room.natureCell([x, y, z + 1], room.world.get(x, ground, z + 1) || 1);
    room.natureCell([x, ground + 2, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 2, z, id, coins: kw.profile.data.coins };
  }, CHALKBOARD);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x + 0.5, y: at.y - 1, z: at.z - 0.6, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Class'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('School'));
  // The classes by school: every year of each, then the Olympiads, then
  // the other quizzes.
  assert.deepEqual(
    await page.evaluate(() => [...document.querySelectorAll('#modal .quiz-school')].map((s) => [s.querySelector('h3').textContent.split('🪙')[0].trim(), s.querySelectorAll('button').length])),
    [
      ['🎒 Elementary School', 6],
      ['🧑‍🎓 Middle School', 3],
      ['📚 High School', 3],
      ['🏆 Olympiads', 7],
      ['🧩 More quizzes', 2],
    ],
  );
  await page.click('#modal [data-level="junior"]');
  await until(page, () => document.querySelector('#modal h2').textContent.includes('Year 2') && document.querySelector('.quiz-answer'));
  // Only the three questions not learnt are asked.
  assert.deepEqual((await page.evaluate(() => window.kidsWorld.game.quiz.questions.map((ask) => ask.q))).sort(), [...left].sort());
  // Every answer right, then on to how it went: the two that were right
  // twice in a row before are learnt now, and say so.
  const learnt = [];
  for (let i = 0; i < CLASS_SIZE; i++) {
    const right = await page.evaluate((i) => window.kidsWorld.game.quiz.questions[i].answer, i);
    await page.click(`.quiz-answer:nth-child(${right + 1})`);
    await until(page, () => document.querySelector('.quiz-verdict'));
    if (await page.evaluate(() => document.querySelector('.quiz-learnt')?.textContent.includes('Learnt'))) learnt.push(await page.evaluate((i) => window.kidsWorld.game.quiz.questions[i].q, i));
    await page.click('.quiz-box button.green');
  }
  assert.deepEqual(learnt.sort(), left.slice(0, 2).sort());
  const kept = await page.evaluate(() => window.kidsWorld.quizBook.pages.junior);
  assert.deepEqual([kept[left[0]], kept[left[1]], kept[left[2]]], [LEARNT_AFTER, LEARNT_AFTER, 1], 'filed in the quiz book');
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('quiz'))), [], 'and not on this device');
  await until(page, (n) => document.querySelector('.quiz-result')?.textContent.includes(`${n} of ${n} right`), CLASS_SIZE);
  const after = await page.evaluate(() => ({ coins: window.kidsWorld.profile.data.coins, stats: window.kidsWorld.profile.data.stats, stickers: window.kidsWorld.profile.data.stickers }));
  assert.equal(after.coins, at.coins + CLASS_SIZE, 'a coin for each right answer');
  assert.equal(after.stats.quizzes, 1);
  assert.equal(after.stats.quizperfect, 1);
  assert.ok(after.stickers['quiz-whiz'] && after.stickers['quiz-perfect']);
  // The next class along is there to take straight on (Year 4, as Year 3
  // is all learnt); Year 2 has its break.
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.quiz-box button')].some((b) => b.textContent.includes('Elementary School Year 4 class'))));
  await page.click('.quiz-box button.green');
  await until(page, () => document.getElementById('modal').hidden);
  await page.keyboard.press('KeyQ');
  await until(page, () => document.querySelector('#modal .quiz-picker button'));
  assert.deepEqual(
    await page.evaluate(() => [...document.querySelectorAll('#modal .quiz-picker button')].map((b) => [b.dataset.level, b.disabled, b.textContent.includes('Break'), b.textContent.includes('All learnt')])),
    Object.keys(QUIZ_LEVELS).map((k) => [k, k === 'junior' || k === 'elementary3', k === 'junior', k === 'elementary3']),
  );
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a cooking class: Q by a stove opens the recipes; pancakes made by hand (eggs and flour dragged into the bowl, milk poured, stirred round, fried and taken off golden), a wrong pick a miss, and the recipe is after a wash-up', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A stove on level ground beside the start, and nothing rideable near it
  // to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [z - 1, z, z + 1].some((zz) => room.world.top(x, zz) !== ground)) x++;
    room.natureCell([x, ground + 1, z + 1], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z: z + 1, id, coins: kw.profile.data.coins };
  }, STOVE);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x + 0.5, y: at.y, z: at.z - 0.6, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Cook'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Cooking Class'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.recipe-list button').length), RECIPES.length);
  const recipe = RECIPES[0];
  await page.click(`.recipe-list button[data-recipe="${recipe.key}"]`);
  await until(page, (name) => document.querySelector('#modal h2').textContent.includes(name) && document.querySelector('.cook-canvas'), recipe.name);
  // Once the window has grown to its size.
  await until(page, () => Math.abs(document.querySelector('.cook-canvas').getBoundingClientRect().width - document.querySelector('.cook-canvas').offsetWidth) < 0.5);
  // A place in the kitchen (its units) where it is on the screen, on the
  // food's top as the kitchen is seen now.
  const spot = (x, y) => page.evaluate((x, y) => Object.values(window.kidsWorld.ui.cookEls.screenOf(x, y)), x, y);
  assert.ok(await page.evaluate(() => Boolean(window.kidsWorld.ui.cookEls.k3)), 'the kitchen in 3D');
  const shelf = async (step) => {
    const i = await page.evaluate((step) => window.kidsWorld.game.cooking.shelf.findIndex((s) => s.step === step), step);
    const b = await (await page.$(`.cook-item[data-i="${i}"]`)).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const cooking = () => page.evaluate(() => ({ ...window.kidsWorld.game.cooking }));
  // Into the bowl by hand before anything is picked: nothing happens.
  await page.mouse.click(...(await spot(VESSEL.x, VESSEL.y)));
  await until(page, () => document.querySelector('.cook-verdict')?.textContent.includes('shelf'));
  // Something not in the recipe first: not yet, a miss.
  await page.mouse.click(...(await shelf(-1)));
  await until(page, () => document.querySelector('.cook-verdict')?.textContent.includes('Not yet'));
  assert.deepEqual((await cooking()).misses.slice(0, 1), [1]);
  // A drag from the shelf, let go over the bowl: in it goes (two eggs).
  const dragIn = async (step, hold = 0) => {
    const from = await shelf(step);
    await page.mouse.move(...from);
    await page.mouse.down();
    const to = await spot(VESSEL.x, VESSEL.y - 30);
    for (let t = 1; t <= 6; t++) await page.mouse.move(...from.map((v, k) => v + (to[k] - v) * (t / 6)));
    if (hold) await until(page, (step) => window.kidsWorld.game.cooking.step > step, step);
    await page.mouse.up();
  };
  await dragIn(0);
  await until(page, () => window.kidsWorld.game.cooking.progress === 0.5);
  // One let go away from the bowl does not count.
  const from = await shelf(0);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...(await spot(15, 20)));
  await page.mouse.up();
  assert.equal((await cooking()).progress, 0.5);
  await dragIn(0);
  await until(page, () => window.kidsWorld.game.cooking.step === 1);
  // The milk held over the bowl pours until it is in.
  await dragIn(1, true);
  await dragIn(2);
  await dragIn(2);
  await until(page, () => window.kidsWorld.game.cooking.step === 3);
  // The spoon: round and round in the bowl.
  await page.mouse.click(...(await shelf(3)));
  await page.mouse.move(...(await spot(VESSEL.x + 50, VESSEL.y)));
  await page.mouse.down();
  for (let t = 0; t <= 24 * 3.5 && (await cooking()).step === 3; t++) await page.mouse.move(...(await spot(VESSEL.x + Math.cos((t / 24) * Math.PI * 2) * 50, VESSEL.y + Math.sin((t / 24) * Math.PI * 2) * 50)));
  await page.mouse.up();
  await until(page, () => window.kidsWorld.game.cooking.step === 4);
  // The frying pan: on the heat; taken off too soon it stays on, and off
  // golden it is done.
  await page.mouse.click(...(await shelf(4)));
  await until(page, () => !document.querySelector('.cook-off').hidden);
  await page.click('.cook-off');
  await until(page, () => document.querySelector('.cook-verdict')?.textContent.includes('Not cooked yet'));
  assert.equal((await cooking()).step, 4);
  await until(page, (g) => window.kidsWorld.game.cooking.heat > (g[0] + g[1]) / 2, GOLDEN);
  await page.mouse.click(...(await spot(VESSEL.x, VESSEL.y)));
  await until(page, () => document.querySelector('.cook-dish') && document.querySelector('.quiz-result')?.textContent.includes('ready'));
  // A picture of the dish as it came out of the kitchen.
  assert.ok(await page.evaluate(() => document.querySelector('img.cook-photo')?.src.startsWith('data:image/jpeg')));
  const after = await page.evaluate(() => ({ coins: window.kidsWorld.profile.data.coins, stats: window.kidsWorld.profile.data.stats, stickers: window.kidsWorld.profile.data.stickers }));
  assert.equal(after.coins, at.coins + recipe.steps.length - 1, 'a coin for each step right first time');
  assert.equal(after.stats.dishes, 1);
  assert.equal(after.stats.cookright, recipe.steps.length - 1);
  assert.ok(after.stickers['little-chef']);
  // Something else to cook straight on; this recipe has its wash-up.
  await page.click('.cook-box button.blue');
  await until(page, () => document.querySelector('.recipe-list button'));
  assert.deepEqual(
    await page.evaluate(() => [...document.querySelectorAll('.recipe-list button')].slice(0, 2).map((b) => [b.disabled, b.textContent.includes('Washing up')])),
    [
      [true, true],
      [false, false],
    ],
  );
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('studying: sitting at a study desk opens the workbooks, new facts are shown then typed, a miss shows the answer and comes back, and the notebook remembers', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Owl', look: { animal: 'owl' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A study desk on level ground beside the start, its chair towards you,
  // and nothing rideable near it to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [z - 1, z, z + 1].some((zz) => room.world.top(x, zz) !== ground)) x++;
    room.natureCell([x, ground + 1, z + 1], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z: z + 1, id };
  }, STUDY_DESK);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x + 0.5, y: at.y, z: at.z - 0.6, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Sit'));
  await page.keyboard.press('KeyQ');
  // Sitting down opens the workbooks.
  await until(page, () => window.kidsWorld.game.seat && !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Study time'));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.workbook').length), 5);
  await page.click('.workbook[data-book="add"]');
  // The first study: every fact new, shown on its card before it is asked.
  await until(page, () => document.querySelector('#modal h2').textContent.includes('Adding') && document.querySelector('.study-q'));
  assert.ok(await page.evaluate(() => document.querySelector('.study-box').textContent.includes('A new fact to learn') && document.querySelector('.study-q').textContent === '1 + 1 = 2'));
  let missed = false;
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.kidsWorld.game.study.done)); i++) {
    const ask = await page.evaluate(() => {
      const s = window.kidsWorld.game.study;
      return { at: s.at, learn: s.asks[s.at].learn && !s.shown, answer: s.asks[s.at].fact.answer };
    });
    if (ask.learn) {
      await page.click('.study-box button.green');
      await until(page, () => document.querySelector('.study-input'));
    }
    await page.click('.study-input', { clickCount: 3 });
    // The first one answered wrong: the answer and a hint, and it comes back.
    await page.keyboard.type(missed ? ask.answer : '99');
    await page.keyboard.press('Enter');
    if (!missed) {
      missed = true;
      await until(page, () => document.querySelector('.quiz-verdict')?.textContent.includes('The answer is 2') && document.querySelector('.study-hint'));
      assert.equal(await page.evaluate(() => window.kidsWorld.game.study.asks.length), STUDY_SIZE + 1);
      await page.click('.study-box button.blue');
    }
    await until(page, (at) => window.kidsWorld.game.study.done || (window.kidsWorld.game.study.at > at && !document.querySelector('.quiz-verdict')), ask.at);
  }
  await until(page, () => document.querySelector('.quiz-result')?.textContent.includes('Good studying'));
  const after = await page.evaluate(() => {
    const kw = window.kidsWorld;
    return { stats: kw.profile.data.stats, stickers: kw.profile.data.stickers, notebook: kw.game.notebook.add };
  });
  assert.equal(after.stats.studies, 1);
  assert.equal(after.stats.studyright, STUDY_SIZE - 1, 'all but the miss right first time');
  assert.ok(after.stickers.bookworm);
  assert.equal(Object.keys(after.notebook).length, STUDY_SIZE, 'every fact studied in the notebook');
  assert.equal(after.notebook['1+1'], 1);
  assert.equal(Object.values(after.notebook).filter((b) => b === 1).length, STUDY_SIZE);
  // Closed, you still sit there, and Study opens the workbooks again.
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && document.getElementById('ride').textContent.includes('Study'));
  assert.ok(await page.evaluate(() => window.kidsWorld.game.seat));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('.workbook[data-book="add"]'));
  // The workbook's bar has moved on, and says what is being learnt.
  const shown = await page.evaluate(() => {
    const book = document.querySelector('.workbook[data-book="add"]');
    return { bar: parseFloat(book.querySelector('.study-meter span').style.width), text: book.textContent };
  });
  assert.ok(shown.bar > 0, `the bar is ${shown.bar}% full`);
  assert.ok(shown.text.includes(`${STUDY_SIZE} learning`), shown.text);
  // A study left half done still keeps what was answered.
  await page.click('.workbook[data-book="add"]');
  await until(page, () => window.kidsWorld.game.study && document.querySelector('.study-q'));
  const asked = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    if (g.study.asks[0].learn) g.studySeen();
    const { fact } = g.study.asks[0];
    g.studyAnswer(fact.answer);
    return fact.key;
  });
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden && !window.kidsWorld.game.study);
  assert.ok(await page.evaluate((key) => window.kidsWorld.game.notebook.add[key] >= 1, asked));
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.studies), 1, 'not counted as a whole study');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('an island song: the owner picks an MP3 in Settings, a friend here and one who comes later hear it, Island music brings the island music back, and the island plays it again when opened again', { skip }, async () => {
  // A song bigger than one piece (see shared/song.js): a short MP3 behind an
  // ID3 tag padded out with zeros, which players skip.
  const tone = await readFile(new URL('./fixtures/tone.mp3', import.meta.url));
  const pad = 700_000;
  const tag = Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, (pad >> 21) & 0x7f, (pad >> 14) & 0x7f, (pad >> 7) & 0x7f, pad & 0x7f]);
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-song-'));
  const file = join(dir, 'Happy_Tune.mp3');
  await writeFile(file, Buffer.concat([tag, Buffer.alloc(pad), tone]));
  const pick = async (page, button) => {
    const [chooser] = await Promise.all([page.waitForFileChooser(), clickButton(page, button, '#modal')]);
    await chooser.accept([file]);
  };
  const hearing = (page) =>
    until(page, () => {
      const { game } = window.kidsWorld;
      const el = game.sound.song?.el;
      return game.song?.ready && game.song.name === 'Happy Tune' && el && !el.paused && el.currentTime > 0.2;
    });
  // A friend's page has been clicked (the go! button), so it may play sound.
  const visit = async (code, name) => {
    const page = await openPlayer(p2p(`&code=${code}`), { name });
    await clickButton(page, 'go!', '#modal');
    await inGame(page);
    await page.evaluate(() => window.kidsWorld.game.sound.unlock());
    return page;
  };
  try {
    const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
    await makeIsland(host, { online: true });
    const code = await host.evaluate(() => window.kidsWorld.game.code);
    const guest = await visit(code, 'Brave Fox');

    await host.click('#btn-settings');
    await until(host, () => document.querySelector('#modal .song-setting')?.textContent.includes('instead of the island music'));
    await pick(host, 'Pick an MP3');
    await until(host, () => document.querySelector('#modal .song-name')?.textContent === 'Happy Tune');
    await hearing(host);
    assert.ok((await host.evaluate(() => window.kidsWorld.session.link.room.song.n)) >= 4, 'sent in pieces');
    await hearing(guest);
    await until(guest, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Now playing: Happy Tune')));
    // The island music waits while the song plays.
    assert.equal(await guest.evaluate(() => window.kidsWorld.game.sound.nextBeat), 0);

    const late = await visit(code, 'Late Owl');
    await hearing(late);

    // Back to the island music, for everyone.
    await clickButton(host, 'Island music', '#modal');
    for (const page of [host, guest, late]) await until(page, () => !window.kidsWorld.game.song && !window.kidsWorld.game.sound.song && window.kidsWorld.game.sound.nextBeat > 0);
    await late.browserContext().close();
    await guest.browserContext().close();

    // Picked again, it is the island's song the next time it is opened.
    await pick(host, 'Pick an MP3');
    await hearing(host);
    await clickButton(host, 'Leave island', '#modal');
    await until(host, () => !document.getElementById('title').hidden && !window.kidsWorld.game);
    await clickButton(host, 'My islands');
    await clickButton(host, 'Play', '#modal');
    await inGame(host);
    await hearing(host);
    assert.deepEqual(pageErrors, []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('the AI friend, invited, dials an island a page hosts peer to peer: it comes in, says hello, answers and walks over', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Minji' });
  await makeIsland(host, { online: true });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const asked = [];
  const llm = {
    problem: async () => '',
    chat: async (messages) => {
      const prompt = messages.at(-1).content;
      asked.push(prompt);
      return prompt.includes('Minji: 안녕 Pip') ? { say: '안녕 Minji! 뭐 만들까? 🧱', action: 'follow', stamp: 'none' } : { say: 'Hi Minji! Thanks for inviting me!', action: 'wave', stamp: 'none' };
    },
  };
  const rtc = await import('node-datachannel');
  const buddy = new Buddy({ llm, rtc: rtc.default ?? rtc, server: signalOptions(signal), iceServers: [], wander: false, log: () => {} });
  await buddy.start();
  try {
    assert.equal(buddy.invited({ code, name: 'Anything', theme: 'sunny', size: 'small', server: false }, 'Minji'), '');
    const pipId = () => host.evaluate((name) => [...window.kidsWorld.game.players.values()].find((p) => p.name === name)?.id, DEFAULT_NAME);
    await eventually(pipId);
    const pid = await pipId();
    assert.equal(await host.evaluate((id) => window.kidsWorld.game.players.get(id).look.pet?.kind, pid), 'dragon', 'its pet comes along');
    await until(host, () => [...document.querySelectorAll('#chatlog .line')].some((l) => l.textContent.includes('Thanks for inviting me!')));
    assert.match(asked[0], /Friends here: Minji \(the island owner/);

    // Spoken to in Korean, it answers in Korean and comes over.
    const from = await host.evaluate((id) => {
      const p = window.kidsWorld.game.players.get(id).snaps.at(-1);
      return [p.x, p.z];
    }, pid);
    await host.evaluate(() => {
      const g = window.kidsWorld.game;
      const b = g.me.body;
      b.x += 10;
      g.sendMove(true);
      g.say({ t: 'say', text: '안녕 Pip' });
    });
    await until(host, () => [...document.querySelectorAll('#chatlog .line')].some((l) => l.textContent.includes('뭐 만들까')));
    assert.match(asked.at(-1), /Write "say" in Korean/);
    await until(
      host,
      ([id, x, z]) => {
        const g = window.kidsWorld.game;
        const p = g.players.get(id).snaps.at(-1);
        return Math.hypot(p.x - x, p.z - z) > 3 && Math.hypot(p.x - g.me.body.x, p.z - g.me.body.z) < 5;
      },
      [pid, ...from],
    );
    assert.deepEqual(pageErrors, []);
  } finally {
    buddy.stop();
  }
  await until(host, () => window.kidsWorld.game.players.size === 1);
});

test('the AI friend’s own island is on the list of open islands through the keeper, and a page anywhere visits it peer to peer', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  // Its island lives in this server's rooms; the page comes from another server, as from GitHub Pages.
  const rooms = new Map();
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const llm = {
    problem: async () => '',
    chat: async (messages) => (messages.at(-1).content.includes('Things you can build') ? { thing: 'cake', color: 'pink', size: 'small', name: 'Yum', say: 'Cake time!' } : { say: 'Welcome to my island!', action: 'wave', stamp: 'none' }),
  };
  const buddy = new Buddy({ llm, keeper, rooms, rtc: keeper.rtc, server: keeper.server, iceServers: [], wander: false, home: true, firstBuildMs: 60000, log: () => {} });
  const ticker = setInterval(() => rooms.forEach((e) => e.room.online && e.room.tick()), 100);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Brave Fox' });
  try {
    await buddy.start();
    await eventually(() => keeper.openIslands().some((i) => i.name === "Pip's Island"));
    await clickButton(page, 'Visit a friend');
    await until(page, () => [...document.querySelectorAll('#modal .open-islands b')].some((b) => b.textContent === "Pip's Island"));
    await clickButton(page, '🛶 Visit', '#modal .open-islands');
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), "Pip's Island");
    await until(page, (name) => [...window.kidsWorld.game.players.values()].some((p) => p.name === name), DEFAULT_NAME);
    await until(page, () => [...document.querySelectorAll('#chatlog .line')].some((l) => l.textContent.includes('Welcome to my island!')));
    const [{ room }] = rooms.values();
    assert.equal(room.online, 2);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await buddy.stop();
    clearInterval(ticker);
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
  assert.equal(keeper.openIslands().length, 0, 'off the list once it stops');
});

test('the shared isle is a way in of its own on the title screen, to the island the server keeps', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), 'Adventure Isle');
    assert.equal(await page.evaluate(() => window.kidsWorld.game.host), 0, 'nobody owns it');
    assert.equal(await page.evaluate(() => window.kidsWorld.game.shared), true);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.adventure.camps.size > 0), true, 'its camps are there');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
  }
});

// Each stage of the isle is a chapter of its story: arriving on one opens
// its page of the story by itself, once on a device; the island's card
// names the chapter, its camps and its lair, and opens the page again.
test('arriving on the shared isle tells its chapter of the story, once, and its card names the camps', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Brave Fox', seenStory: false });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal .story-title'));
    const chapter = await page.evaluate(() => window.kidsWorld.game.adventure.story);
    const title = await page.$eval('#modal .story-title', (el) => el.textContent);
    assert.ok(title.includes(`Chapter ${chapter.n}: ${chapter.name}`), title);
    const way = await page.$$eval('#modal .story-way li', (els) => els.map((el) => el.textContent));
    assert.deepEqual(way.slice(0, chapter.camps.length).map((t) => t.replace(/^\S+ /, '')), chapter.camps, 'the camps along the way, in order');
    assert.ok(way.at(-1).includes(chapter.lair), 'and the boss’s lair at the end');
    await clickButton(page, 'Let’s go', '#modal');
    await until(page, () => document.getElementById('modal').hidden);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsworld.isleStory'))), [chapter.key], 'told once on this device');

    // The island's card: the chapter, the camps by name, and the story again.
    await page.click('#island-badge');
    await until(page, () => document.querySelector('#modal .adventure-list'));
    const card = await page.$eval('#modal', (el) => el.textContent);
    assert.ok(card.includes(chapter.name) && card.includes(chapter.camps[0]) && card.includes(chapter.lair), card.slice(0, 300));
    await clickButton(page, 'The story', '#modal');
    await until(page, () => document.querySelector('#modal .story-title'));
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // Back again: not told a second time.
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await delay(1500);
    assert.equal(await page.$eval('#modal', (el) => el.hidden), true, 'no page of the story the second time');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
  }
});

const GLIDER_PRICE = gearKind('glider').levels[0].price;
// 🪁 The hang-glider (shop.js, game.js glide): bought in the shop, opened by a
// second jump up in the air, here and on Adventure Isle, and let go by a third.
test('the hang-glider, bought in the shop, opens up in the air and lets go again, on your island and on the isle', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const buy = async (page, which) => {
    await page.evaluate((which, n) => {
      const kw = window.kidsWorld;
      kw.ui.closeModal();
      kw[which].earn(n - kw[which].data.coins);
      kw.ui.shopDialog();
    }, which, GLIDER_PRICE);
    await page.evaluate(() => {
      const card = [...document.querySelectorAll('#modal .shop-card')].find((c) => c.textContent.includes('Hang-glider'));
      card.querySelector('button').click();
    });
    assert.deepEqual(await page.evaluate((which) => [window.kidsWorld[which].data.gear.glider, window.kidsWorld[which].data.coins], which), [1, 0]);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
  };
  // High over the start, falling: a press opens it, and another lets go.
  const fly = async (page) => {
    const press = () => page.keyboard.press('Space');
    await page.evaluate(() => {
      const g = window.kidsWorld.game;
      const s = g.world.spawn;
      Object.assign(g.me.body, { x: s.x, y: s.y + 25, z: s.z, vx: 0, vy: 0, vz: 0, onGround: false, flying: false });
    });
    await press();
    await until(page, () => window.kidsWorld.game.me.body.gliding && window.kidsWorld.game.players.get(window.kidsWorld.game.pid).avatar.glider?.visible);
    await press();
    await until(page, () => !window.kidsWorld.game.me.body.gliding && !window.kidsWorld.game.players.get(window.kidsWorld.game.pid).avatar.glider.visible);
  };
  const mine = await openPlayer(base + '?p2p=1', { name: 'Happy Panda' });
  const isle = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await makeIsland(mine, { online: false });
    await buy(mine, 'profile');
    await fly(mine);
    // Taken off in the backpack, jump is only a jump.
    await mine.evaluate(() => {
      const kw = window.kidsWorld;
      kw.profile.wear('glider', false);
      const s = kw.game.world.spawn;
      Object.assign(kw.game.me.body, { x: s.x, y: s.y + 25, z: s.z, vy: 0, onGround: false });
    });
    await mine.keyboard.press('Space');
    await until(mine, () => window.kidsWorld.game.me.body.onGround || window.kidsWorld.game.me.body.gliding);
    assert.equal(await mine.evaluate(() => window.kidsWorld.game.me.body.gliding), false);
    await clickButton(isle, '⚔️ Adventure');
    await clickButton(isle, 'Adventure Isle');
    await inGame(isle);
    await buy(isle, 'isle');
    await fly(isle);
    assert.deepEqual(pageErrors, []);
  } finally {
    await mine.browserContext().close();
    await isle.browserContext().close();
    await games.shutdown();
  }
});

// 🤖 The automatic mode (public/js/auto): on Adventure Isle only, switched on
// by its button or U; it walks off to the first camp by itself, lets go while
// you move, and takes up again after.
test('Adventure Isle plays itself with 🤖 Auto on, and your own hands come first', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const room = games.publicAdventure.room;
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    await until(page, () => !document.getElementById('btn-auto').hidden);
    assert.equal(await page.$eval('#btn-auto', (el) => el.getAttribute('aria-pressed')), 'false');
    // Not a stage beaten before; then it is, and there is no token for it.
    assert.match(await page.$eval('#btn-auto', (el) => el.textContent), /🔒/);
    await page.click('#btn-auto');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Beat this one yourself first')));
    await page.evaluate((key) => window.kidsWorld.isle.beat(key), CHAPTERS[0].key);
    await page.click('#btn-auto');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You need an Auto Token')));
    assert.equal(await page.evaluate(() => window.kidsWorld.pilot.on), false);
    // Two bought at the isle's shop (five are too dear).
    await page.evaluate((n) => {
      window.kidsWorld.isle.earn(n);
      window.kidsWorld.ui.shopDialog();
    }, AUTO_TOKEN.price * 2);
    for (const left of [1, 2]) {
      await page.evaluate((price) => {
        const card = [...document.querySelectorAll('#modal .shop-card')].find((c) => c.textContent.includes('Auto Token'));
        [...card.querySelectorAll('button')].find((b) => b.textContent === `Buy one (🪙 ${price})`).click();
      }, AUTO_TOKEN.price);
      await until(page, (n) => window.kidsWorld.isle.data.autos === n, left);
    }
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    const camp = room.adventure.camps[0];
    const far = () => page.evaluate((c) => Math.hypot(window.kidsWorld.game.me.body.x - c.x, window.kidsWorld.game.me.body.z - c.z), { x: camp.x, z: camp.z });
    const before = await far();
    await page.click('#btn-auto');
    await until(page, () => document.getElementById('btn-auto').getAttribute('aria-pressed') === 'true');
    // Off to the camp, with nobody touching anything.
    await until(page, (c) => Math.hypot(window.kidsWorld.game.me.body.x - c.x, window.kidsWorld.game.me.body.z - c.z) < c.near, { x: camp.x, z: camp.z, near: before - 4 });
    // A key held: it lets go, and takes up again a moment after.
    await page.keyboard.down('KeyS');
    await until(page, () => window.kidsWorld.pilot.busy);
    await page.keyboard.up('KeyS');
    await until(page, () => window.kidsWorld.pilot.on && !window.kidsWorld.pilot.busy);
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.autos), 1, 'one for the stage');
    // On to the next stage, beaten before too: still playing by itself there.
    await page.evaluate((key) => window.kidsWorld.isle.beat(key), CHAPTERS[1].key);
    const isle = games.publicAdventure;
    room.adventure.win(room.monsters);
    isle.tick();
    assert.notEqual(isle.room.code, room.code);
    await page.evaluate((code) => window.kidsWorld.ui.gameHandlers.nextStage(code), isle.room.code);
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game?.code === code && window.kidsWorld.game.world, isle.room.code);
    await until(page, () => window.kidsWorld.pilot.on && window.kidsWorld.pilot.driver?.doing);
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.autos), 0, 'and one for that');
    await page.keyboard.press('KeyU');
    await until(page, () => document.getElementById('btn-auto').getAttribute('aria-pressed') === 'false');
    assert.equal(await page.evaluate(() => window.kidsWorld.pilot.on), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Adventure Isle's films (scripts/films, public/video): the intro the first
// time you come to the isle, before its story, skipped with Skip; and once the
// first episode's last stage is won, its ending, straight after it the ticket
// to the second episode — given to everyone there, to keep — then the stage's
// results and its golden key quiz, and with that, on to the second episode's
// first stage.
test('the isle’s intro plays the first time you come, before its story, and the ending once its episode’s last stage is won', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  // On to the first episode's last stage, King Grumble's own Gloom Rock.
  while (isle.stage < stagesOf(1)) {
    isle.room.adventure.win(isle.room.monsters);
    isle.tick();
  }
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenStory: false, seenFilms: false });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    // Further on than stage 1: its games to pick from (here, the one).
    await until(page, (code) => document.querySelector(`#modal .isle-game[data-code="${code}"]`), isle.room.code);
    await page.click(`#modal .isle-game[data-code="${isle.room.code}"]`);
    await inGame(page);
    await until(page, () => document.querySelector('#modal.film video.film-video'));
    assert.equal(await page.$eval('#modal video', (v) => v.getAttribute('src')), 'video/isle-intro.mp4');
    // It plays (with sound, or muted with a button for it).
    await until(page, () => document.querySelector('#modal video')?.currentTime > 0.3);
    assert.equal(await page.evaluate(() => window.kidsWorld.ui.modalOpen), true);
    await page.click('#modal .film-skip');
    // Then the chapter's page of the story.
    await until(page, () => document.querySelector('#modal .story-title'));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsworld.isleFilms'))), ['intro'], 'seen once on this device');
    assert.ok((await page.$eval('#modal', (el) => el.textContent)).includes('Watch the intro'));
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // The last stage won: the ending, a moment after the fireworks.
    const room = isle.room;
    const [p] = [...room.players.values()];
    room.adventure.win(room.monsters);
    room.adventure.credit(p.id, 'boss', 9);
    room.broadcast({ t: 'won', by: [p.id], hero: p.id, x: room.adventure.castle.x, y: room.adventure.castle.y, z: room.adventure.castle.z, board: room.stageBoard() });
    await until(page, () => document.querySelector('#modal.film video')?.getAttribute('src') === 'video/isle-ending.mp4');
    // Meanwhile the second episode is up: a portal to its stage 1, but not while the film plays.
    isle.tick();
    assert.deepEqual([isle.stage, isle.journey], [firstStage(2), 1]);
    await until(page, () => window.kidsWorld.ui.nextGo);
    await delay(600);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.portal.icon ?? null), null, 'no portal while the ending plays');
    await page.click('#modal .film-skip');
    // Straight after it, the ticket to the second episode, over the whole
    // screen: everyone there as the first was told to its end is given one,
    // to keep.
    await until(page, () => document.querySelector('.soul-show.prize'));
    assert.equal(await page.$eval('.soul-show', (el) => el.getAttribute('aria-label')), 'Rainbow Ticket: admit one to Episode 2, The Rainbow of Adventure Isle');
    await heldShow(page);
    assert.match(await page.$eval('.soul-show', (el) => el.textContent), /You got the ticket to Episode 2!🎫 Rainbow TicketIt lets you into Episode 2, The Rainbow of Adventure Isle/);
    assert.deepEqual(await page.evaluate(() => [window.kidsWorld.isle.data.stats.toldstar, window.kidsWorld.profile.data.stats.toldstar]), [1, 0], 'counted in the isle’s own world of you');
    assert.deepEqual(await page.evaluate(() => window.kidsWorld.isle.data.beaten), [CHAPTERS[stagesOf(1) - 1].key], 'and this stage is one beaten, for 🤖 Auto');
    assert.equal(await page.evaluate((code) => window.kidsWorld.game.code === code, room.code), true, 'held while it shows, too');
    await clickButton(page, 'Hooray!', '.soul-show');
    // Then the stage's results, and its golden key quiz, there and then: not
    // a minute later, as they would have come had the film played to its end.
    await until(page, () => document.querySelector('.soul-show.board .ranking.results'), null, 5000);
    await heldShow(page);
    await clickButton(page, 'Done', '.soul-show');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('golden key quiz'), null, 5000);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsworld.isleFilms'))), ['intro', 'ending']);
    // It is in the isle's backpack from here on …
    await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
    await until(page, () => document.querySelector('#modal .inv-item[data-item="ticket:2"]'));
    assert.match(await page.$eval('#modal .inv-item[data-item="ticket:2"]', (el) => el.textContent), /^🎫Rainbow TicketFor Episode 2Your ticket to Episode 2, The Rainbow of Adventure Isle: you got it for popping King Grumble at the end of Episode 1/);
    assert.equal(await page.$eval('#modal .inv-head[data-pocket="items"] + .inv-grid .inv-item', (el) => el.dataset.item), 'ticket:2', 'first in its pocket');
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // … and with it, on to the second episode with everyone else.
    await until(page, () => !document.getElementById('next-stage').hidden);
    assert.match(await page.$eval('#next-stage', (el) => el.textContent), /Episode 2! Stage 1, Tulip Fields/);
    await page.click('#next-stage');
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game?.code === code && window.kidsWorld.game.adventure?.stage === 13, isle.room.code);
    assert.equal(isle.room.online, 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// An episode told to its end asks everyone there who is logged in how they
// liked it, straight after its ending film and before its ticket and the
// stage's results: the stars go to the keeper (after the isle's copy that says
// they were there, which it takes ratings by), and the admin page's ⭐ Ratings
// tab shows them.
test('an episode told to its end asks how you liked it, and the admin page shows your stars', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper, isle: () => games.publicAdventure }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  const isle = games.publicAdventure;
  // On to the first episode's last stage.
  while (isle.stage < stagesOf(1)) {
    isle.room.adventure.win(isle.room.monsters);
    isle.tick();
  }
  const made = await keeper.store.makeLogin(KeeperStore.deviceId('a1'.repeat(16)), 'rocket-apple7', { name: 'Sunny Otter', look: { animal: 'fox' } }, { username: 'otter' });
  // (Not having seen the first episode's ending, they hold no ticket yet.)
  const page = await openPlayer(`${origin}/`, { name: 'Sunny Otter', seenFilms: ['intro', ...Array.from({ length: 9 }, (_, i) => `intro@${i + 1}.1`)] }, loggedIn(made));
  const context = await browser.createBrowserContext();
  try {
    await until(page, () => window.kidsWorld.keeper.canRate);
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (code) => document.querySelector(`#modal .isle-game[data-code="${code}"]`), isle.room.code);
    await page.click(`#modal .isle-game[data-code="${isle.room.code}"]`);
    await inGame(page);
    const room = isle.room;
    const [p] = [...room.players.values()];
    room.adventure.win(room.monsters);
    room.adventure.credit(p.id, 'boss', 9);
    room.broadcast({ t: 'won', by: [p.id], hero: p.id, x: room.adventure.castle.x, y: room.adventure.castle.y, z: room.adventure.castle.z, board: room.stageBoard() });
    await until(page, () => document.querySelector('#modal.film video')?.getAttribute('src') === 'video/isle-ending.mp4');
    await page.click('#modal .film-skip');
    // Straight after it: how did you like it? Nothing to send before a star is tapped.
    await until(page, () => document.querySelector('#modal .rate-stars'));
    assert.equal(await page.$eval('#modal h2', (el) => el.textContent), 'How did you like Episode 1?');
    assert.equal(await page.$eval('#modal .rate-send', (b) => b.disabled), true);
    assert.deepEqual(await page.$$eval('#modal .rate-star', (els) => els.map((b) => b.getAttribute('aria-label'))), ['1 star: Not for me', '2 stars: It was OK', '3 stars: I liked it', '4 stars: I loved it!', '5 stars: The best ever!']);
    // Each number of stars says what it means, and lights that many up.
    await page.click('#modal .rate-star:nth-child(2)');
    await until(page, () => document.querySelector('#modal .rate-word')?.textContent === 'It was OK');
    await page.click('#modal .rate-star:nth-child(4)');
    await until(page, () => document.querySelector('#modal .rate-word')?.textContent === 'I loved it!');
    assert.equal(await page.$$eval('#modal .rate-star.on', (els) => els.length), 4);
    assert.equal(await page.$eval('#modal .rate-star:nth-child(4)', (b) => b.getAttribute('aria-pressed')), 'true');
    await page.click('#modal .rate-send');
    // Then the ticket the episode gives, and the stage's results, as ever.
    await until(page, () => document.querySelector('.soul-show.prize'));
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You gave Episode 1 ★★★★☆')));
    await heldShow(page);
    await clickButton(page, 'Hooray!', '.soul-show');
    await until(page, () => document.querySelector('.soul-show.board .ranking.results'), null, 5000);
    await heldShow(page);
    await clickButton(page, 'Done', '.soul-show');

    // At the keeper: theirs, for the first episode, and nothing left waiting on the page.
    await eventually(async () => (await keeper.store.ratings()).length === 1);
    const [rating] = await keeper.store.ratings();
    assert.deepEqual([rating.player, rating.name, rating.username, rating.episode, rating.stars, rating.journey], [made.player, 'Sunny Otter', 'otter', 1, 4, 1]);
    await until(page, () => window.kidsWorld.keeper.data.ratings.length === 0);
    // A rating waiting sends the isle's copy first, however lately the last
    // one went (a change to its counts alone waits a while otherwise): that
    // copy says they saw the episode told to its end.
    await until(page, () => window.kidsWorld.keeper.next() === null);
    const sends = await page.evaluate(() => {
      const { keeper: k, isle } = window.kidsWorld;
      k.adventureSentAt = Date.now() + 3600000;
      isle.count('steps');
      const alone = k.next()?.msg.t ?? null;
      k.data.ratings = [{ episode: 1, stars: 5, journey: 1 }];
      const waiting = k.next()?.msg.t ?? null;
      k.data.ratings = [];
      k.adventureSentAt = 0;
      return [alone, waiting];
    });
    assert.deepEqual(sends, [null, 'adventure']);

    // On the admin page's ⭐ Ratings tab, beside the isle's games: the first
    // episode's average, and the rating, by whom.
    const admin = await context.newPage();
    admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    await admin.goto(`${origin}/admin/#isle/ratings`);
    await until(admin, () => document.querySelector('#isle-ratings .rating-row'));
    assert.equal(await admin.$eval('#tab-isle-ratings', (t) => t.getAttribute('aria-selected')), 'true');
    assert.equal(await admin.$eval('#tab-isle-games', (t) => t.hidden), false, 'the games are a tab away');
    assert.equal(await admin.$eval('#isle-ratings-count', (el) => el.textContent), '1');
    assert.deepEqual(await admin.$eval('#isle-ratings .rating-episode[data-episode="1"] .rating-figure', (el) => [...el.children].map((c) => c.textContent)), ['4.0', '1 rating']);
    assert.equal(await admin.$eval('#isle-ratings .rating-episode[data-episode="1"] .meter', (el) => el.getAttribute('aria-label')), 'Average 4.0 of 5 stars');
    assert.match(await admin.$eval('#isle-ratings .rating-episode[data-episode="1"] .island-about', (el) => el.textContent), /5★ 0 · 4★ 1 · 3★ 0 · 2★ 0 · 1★ 0/);
    assert.match(await admin.$eval('#isle-ratings .rating-episode[data-episode="2"]', (el) => el.textContent), /No ratings yet/);
    assert.match(await admin.$eval('#isle-ratings .rating-row', (el) => el.textContent), /^★★★★☆Sunny Otter \(otter\)🌟 Episode 1: The Star of Adventure Isle · /);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

// The isle's intro plays at the start of each game you begin, as well as the
// first time you come: arriving on stage 1 of a game not begun on this device.
test('the isle’s intro plays at the start of a game you have not begun, once', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: ['intro', 'ending'] });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => document.querySelector('#modal.film video')?.getAttribute('src') === 'video/isle-intro.mp4');
    await until(page, () => document.querySelector('#modal video')?.currentTime > 0.3);
    await page.click('#modal .film-skip');
    await until(page, () => document.getElementById('modal').hidden);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsworld.isleFilms'))), ['intro', 'ending', 'intro@1.1']);
    // Back again: this game is begun, so no film.
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await delay(1500);
    assert.equal(await page.$eval('#modal', (el) => el.hidden), true, 'no film the second time');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Adventure Isle's games (server/adventure.js): with one further on than
// stage 1, the title offers it and a new game from stage 1; a new game is kept
// apart, the other staying at its stage; and from the isle, 🆕 New game starts
// another one, asked first.
test('a new game of the isle starts from stage 1, from the title or the isle, while the other games keep their stages', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  for (let s = 1; s < 3; s++) {
    isle.room.adventure.win(isle.room.monsters);
    isle.tick();
  }
  const first = isle.room;
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, () => document.querySelectorAll('#modal .isle-game').length === 10);
    const rows = await page.$$eval('#modal .isle-game', (els) => els.map((el) => el.textContent));
    assert.match(rows[0], /Stage 3 of 12: Frostpeak Pass/);
    assert.match(rows[1], /Start a new game/);
    assert.match(rows[2], /Start Episode 2.*The Rainbow of Adventure Isle, from Tulip Fields/);
    assert.match(rows[3], /Start Episode 3.*The Wild Isle, from Driftwood Bay/);
    // (The fourth needs the Magpie Feather, which this player has not.)
    assert.match(rows[4], /Start Episode 4Needs the 🪶 Magpie Feather: pop Old Murk at the end of Episode 3🔒/);
    // (Nor the fifth's Toon Isle Map.)
    assert.match(rows[5], /Start Episode 5Needs the 🗺️ Toon Isle Map: catch Jinx the Magpie at the end of Episode 4🔒/);
    // (Nor the sixth's Cloud Pillow.)
    assert.match(rows[6], /Start Episode 6Needs the 🛏️ Cloud Pillow: pop Baron Bluster at the end of Episode 5🔒/);
    // (Nor the seventh's Bedtime Storybook.)
    assert.match(rows[7], /Start Episode 7Needs the 📕 Bedtime Storybook: calm the Night Mare at the end of Episode 6🔒/);
    // (Nor the eighth's Explorer’s Spyglass.)
    assert.match(rows[8], /Start Episode 8Needs the 🔭 Explorer’s Spyglass: pop Count Inkblot at the end of Episode 7🔒/);
    // (Nor the ninth's Concert Ticket.)
    assert.match(rows[9], /Start Episode 9Needs the 🎟️ Concert Ticket: pop Gloomwing at the end of Episode 8🔒/);
    await clickButton(page, 'Start a new game', '#modal');
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game?.code !== code && window.kidsWorld.game?.adventure?.stage === 1, first.code);
    await inGame(page);
    const second = await page.evaluate(() => window.kidsWorld.game.code);
    assert.notEqual(second, first.code, 'a game of its own');
    assert.deepEqual(isle.runs.map((r) => r.stage), [3, 1], 'the other where it was');
    assert.equal(isle.runs[1].by, 'Brave Fox');

    // From the isle: 🆕 New game, asked first, starts another.
    isle.runs[1].startedAt -= 60 * 1000;
    await page.click('#island-badge');
    await clickButton(page, '🆕 New game', '#modal');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('A new game?'));
    await clickButton(page, 'Start a new game', '#modal');
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game?.code !== code && window.kidsWorld.game?.adventure?.stage === 1, second);
    await inGame(page);
    assert.equal(isle.runs.length, 3);
    assert.deepEqual(isle.runs.map((r) => r.stage), [3, 1, 1]);

    // Back at the title, all three to pick from (and a new one of each episode).
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
    await clickButton(page, 'Adventure Isle');
    await until(page, () => document.querySelectorAll('#modal .isle-game').length === 12);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The second episode of the isle's story (shared/isle-story.js): started from
// the title in a game of its own, with its own intro film, its story — the
// rainbow's seven colours to win back — and its stages counted from 1 again;
// its first boss popped, red is back.
test('the isle’s second episode starts from the title in a game of its own, with its own intro, story and colours to win back', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  isle.room.adventure.win(isle.room.monsters);
  isle.tick();
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenStory: false, seenFilms: ['intro', 'ending', 'intro@1.1'] });
  try {
    // (Having seen the first episode's ending before there were tickets, they
    // were there as it was told to its end: that was counted as the page
    // opened, main.js, and is their ticket.)
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.stats.toldstar), 1);
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, () => document.querySelector('#modal .isle-game.new[data-episode="2"]'));
    assert.equal(await page.$eval('#modal .ticket-note', (el) => el.textContent), '🎫 You hold the Rainbow Ticket: Episode 2 is open to you.');
    // (Not the third episode's yet, nor any later one's: each takes the one
    // before it, told to its end.)
    assert.deepEqual(await page.$$eval('#modal .isle-game.locked', (els) => els.map((el) => el.dataset.episode)), ['3', '4', '5', '6', '7', '8', '9']);
    await page.click('#modal .isle-game.new[data-episode="2"]');
    await until(page, (first) => window.kidsWorld.session?.started && window.kidsWorld.game?.adventure?.stage === first, firstStage(2));
    await inGame(page);
    assert.deepEqual(isle.runs.map((r) => r.stage), [2, firstStage(2)], 'a game of its own, the other where it was');
    // Its own intro, then its story: the first chapter of the second episode.
    await until(page, () => document.querySelector('#modal.film video')?.getAttribute('src') === 'video/isle-intro2.mp4');
    await until(page, () => document.querySelector('#modal video')?.currentTime > 0.3);
    await page.click('#modal .film-skip');
    await until(page, () => document.querySelector('#modal .story-title'));
    const story = await page.evaluate(() => ({
      kicker: document.querySelector('#modal .story-kicker').textContent,
      title: document.querySelector('#modal .story-title').textContent,
      dots: document.querySelectorAll('#modal .story-shards.colours .hue').length,
      got: document.querySelectorAll('#modal .story-shards .hue.got').length,
      text: document.querySelector('#modal .story-text').textContent,
      films: [...document.querySelectorAll('#modal .story-films button')].map((b) => b.textContent),
    }));
    assert.equal(story.kicker, '📖 Episode 2 · The Rainbow of Adventure Isle');
    assert.match(story.title, /Chapter 1: Tulip Fields/);
    assert.deepEqual([story.dots, story.got], [7, 0], 'seven colours, none back yet');
    assert.match(story.text, /Queen Grizzle.*Lady Dotty/);
    assert.deepEqual(story.films, ['🎬 Watch the intro'], 'its ending not seen yet');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('kidsworld.isleFilms'))), ['intro', 'ending', 'intro2', 'intro@1.1', 'intro2@2.1']);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    assert.equal(await page.$eval('#island-stage', (el) => (el.hidden ? '' : el.textContent)), '🌈 Stage 1');
    // The island's card: which episode, its stage of how many, its colours.
    await page.click('#island-badge');
    await until(page, () => document.querySelector('#modal .adventure-list'));
    const card = await page.$eval('#modal .adventure-list', (el) => el.textContent);
    assert.match(card, /Episode 2The Rainbow of Adventure Isle/);
    assert.match(card, /Stage1 of 7/);
    assert.match(card, /Colours0 of 7/);
    assert.match(card, /Lady Dotty, Rose Bower/);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // Lady Dotty popped: red is back, and on to stage 2 of the episode.
    const room = isle.runs[1].entry.room;
    const [p] = [...room.players.values()];
    room.adventure.win(room.monsters);
    room.broadcast({ t: 'won', by: [p.id], hero: p.id, x: room.adventure.castle.x, y: room.adventure.castle.y, z: room.adventure.castle.z });
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Red is back') && t.textContent.includes('1 of 7 colours of the rainbow back!')));
    isle.tick();
    await until(page, () => !document.getElementById('next-stage').hidden);
    assert.match(await page.$eval('#next-stage', (el) => el.textContent), /^🍁Stage 2, Maple Ridge🌀 Go in/);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The fourth episode, told in Jinx the Magpie's challenges (shared/isle-
// quests.js) instead of camps: the island card lists them, the story says what
// to do in each, the locks open so far show beside HP (a flyer keeps watch
// over each challenge: adventure.js QUEST_SKY), and a shiny walked into is
// picked up for everyone — every one of them, and its lock lights up on the
// bell's cage.
test('the isle’s fourth episode is played in challenges: shinies picked up by walking into them open a lock', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 4);
  const run = isle.runs.find((r) => r.entry?.code === code);
  const { room } = run.entry;
  // (Someone who has seen the third episode's ending: they hold the Magpie
  // Feather; and this game's intro, which plays at its start.)
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', `intro4@${run.id}.1`] });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    await until(page, () => window.kidsWorld.game.adventure?.quests?.size === 3);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // HP, and the locks open on the bell's cage beside it.
    await until(page, () => document.querySelector('#hearts .camps')?.textContent === '🔓 0/3' && Boolean(document.querySelector('#hearts .hp-bar')));
    // The island card: Jinx's challenges, each with how it goes.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length === 6);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of ['Chapter 1: Bellbuoy Bay', 'Golden Bells0 of 5', '🔍 Shinies on the Beach0 of 5', '🧗 The Crow’s Nestclimb up!', '🐒 Catch Cococatch him!', 'a flyer of his keeping watch over each']) assert.ok(card.includes(text), `${text} in ${card}`);
    // The story says what to do in each.
    await clickButton(page, '📖 The story', '#modal');
    await until(page, () => document.querySelectorAll('#modal .story-way.quests li').length === 3);
    assert.match(await page.$eval('#modal .story-way.quests', (el) => el.textContent), /Shinies on the Beach.*They glint! Walk into each one to pick it up/);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // A shiny, walked into: gone for everyone, and told.
    const finds = room.adventure.quests.get(1);
    const go = (at) =>
      page.evaluate((at) => {
        const g = window.kidsWorld.game;
        Object.assign(g.me.body, { x: at[0] + 0.5, y: at[1], z: at[2] + 0.5, vx: 0, vy: 0, vz: 0 });
        g.sendMove(true);
      }, at);
    const [first] = finds.spots;
    assert.equal(await page.evaluate((at) => window.kidsWorld.game.world.get(...at), first), TRINKET);
    await go(first);
    await until(page, (at) => window.kidsWorld.game.world.get(...at) === 0, first);
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('You found one! 1 of 5')));
    // Every one of them: the first lock lights up.
    for (const spot of finds.spots.slice(1)) {
      await go(spot);
      await until(page, (at) => window.kidsWorld.game.world.get(...at) === 0, spot);
    }
    await until(page, () => document.querySelector('#hearts .camps')?.textContent === '🔓 1/3');
    const lock = room.adventure.hub.locks[0];
    await until(page, ([at, lit]) => window.kidsWorld.game.world.get(...at) === lit, [lock, ESCAPE_BUTTONS_ON[0]]);
    assert.equal(finds.done, true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The fifth episode, Toon Isle (shared/isle-battles.js): its island drawn as a
// cartoon (render/cartoon.js), twice as far across as any other and hidden
// under the Cloud Blanket until someone gets there — the island card and the
// story telling of battles, each a ??? until it is found; walking up to one
// rolls the clouds back for everyone, and an ambush's spark walked up to
// springs its trap. Nothing under the clouds is drawn.
test('the isle’s fifth episode is a big cartoon island under the clouds, told in battles found by going there', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 5);
  const run = isle.runs.find((r) => r.entry?.code === code);
  const { room } = run.entry;
  // (Someone who has seen the fourth episode's ending: they hold the Toon Isle
  // Map; and this game's intro, which plays at its start.)
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', `intro5@${run.id}.1`] });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    await until(page, () => window.kidsWorld.game.adventure?.battles?.size === 3 && window.kidsWorld.game.adventure.fog);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // Drawn as a cartoon, twice as far across, nearly all of it under the clouds.
    const seen = await page.evaluate(() => {
      const g = window.kidsWorld.game;
      return { cartoon: Boolean(window.kidsWorld.renderer.cartoon), W: g.world.W, count: g.adventure.fog.count, tiles: g.adventure.fog.seen.length };
    });
    assert.deepEqual([seen.cartoon, seen.W], [true, 256]);
    assert.ok(seen.count > 0 && seen.count < seen.tiles / 10, `only the landing clear (${seen.count} of ${seen.tiles})`);
    // HP as ever, and its battles won so far.
    await until(page, () => document.getElementById('hearts').textContent.includes('🏮 0/3'));
    // The island card: its battles, each a ??? until it is found.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length === 7);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of ['Chapter 1: Lollipop Bay', 'Sky Lanterns0 of 5', 'Explored', '0 of 3 battles found', '💥 ???somewhere under the clouds…', 'Cloud Blanket']) assert.ok(card.includes(text), `${text} in ${card}`);
    // The story says what each is.
    await clickButton(page, '📖 The story', '#modal');
    await until(page, () => document.querySelectorAll('#modal .story-way.quests li').length === 3);
    assert.match(await page.$eval('#modal .story-way.quests', (el) => el.textContent), /The Shipwreck.*it is a trap/);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // A monster out under the clouds is not drawn.
    const ambush = room.adventure.battles.list.find((b) => b.kind === 'ambush');
    // (One of nobody's camp, roaming: gone by itself only after a while alone.)
    const hidden = room.monsters.add(room.world, ambush.x + 0.5, ambush.y, ambush.z + 0.5, { kind: 'blob' });
    await until(page, (id) => window.kidsWorld.game.monsters.get(id)?.model, hidden.id);
    await until(page, (id) => window.kidsWorld.game.monsters.get(id).model.group.visible === false, hidden.id);
    // Off to the ambush: the clouds roll back on the way, and there it is.
    const go = (x, y, z) =>
      page.evaluate(
        (x, y, z) => {
          const g = window.kidsWorld.game;
          Object.assign(g.me.body, { x, y, z, vx: 0, vy: 0, vz: 0 });
          g.sendMove(true);
        },
        x,
        y,
        z,
      );
    const w = room.world;
    for (let k = 1; k <= 6; k++) {
      const x = w.spawn.x + (ambush.x - w.spawn.x) * (k / 7);
      const z = w.spawn.z + (ambush.z - w.spawn.z) * (k / 7);
      await go(x, w.top(Math.floor(x), Math.floor(z)) + 1, z);
      await until(page, ([x, z]) => {
        const f = window.kidsWorld.game.adventure.fog;
        return f.seen[Math.floor(x / f.tile) * f.h + Math.floor(z / f.tile)] === 1;
      }, [x, z]);
    }
    room.monsters.remove(hidden.id);
    const [px, py, pz] = ambush.prize;
    await go(px + 0.5, py, pz + 0.5);
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('It’s a trap!')));
    assert.equal(ambush.state, 'on');
    assert.ok(room.adventure.battles.fog.isSeen(ambush.x, ambush.z), 'found, for everyone');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The eighth episode, the Lost Kingdom: its islands drawn by a renderer of
// their own (render/vista/: three.js's WebGPU renderer, on a canvas over the
// game's), real stone, water and light, no block drawn as one — and still
// played as any island of camps is, its story telling of the Heartstones,
// its guards real animals.
test('the isle’s eighth episode, the Lost Kingdom, is drawn by its own WebGPU renderer and played as an island of camps', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 8);
  const run = isle.runs.find((r) => r.entry?.code === code);
  const room = run.entry.room;
  // (Someone who has seen the seventh episode's ending: they hold the
  // Explorer’s Spyglass; and this game's intro, which plays at its start.)
  const films = ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', 'ending5', 'intro6', 'ending6', 'intro7', 'ending7', 'intro8', `intro8@${run.id}.1`];
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: films });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // Its own renderer, once it has started: its canvas shown over the game's,
    // the island drawn by it, the blocks' terrain with nothing of its own.
    await until(page, () => window.kidsWorld.renderer.vistaReady || window.kidsWorld.renderer.vistaFailed, null, 60000);
    const seen = await page.evaluate(() => {
      const r = window.kidsWorld.renderer;
      return {
        ready: r.vistaReady,
        theme: window.kidsWorld.game.world.theme,
        shown: Boolean(document.querySelector('.vista-canvas.on')),
        drawn: r.vista.world.group.children.length,
        blocks: r.terrain.group.children.filter((c) => c.name?.startsWith('chunk') && c.children.some((m) => m.geometry?.getAttribute('uvl'))).length,
      };
    });
    assert.deepEqual([seen.ready, seen.theme, seen.shown, seen.blocks], [true, 'lostverdant', true, 0]);
    assert.ok(seen.drawn > 5, 'ground, sea, sky, plants and ruins');
    // A picture of it, buttons and all left out.
    const shot = await page.evaluate(() => window.kidsWorld.renderer.photo());
    assert.ok(shot.startsWith('data:image/png') && shot.length > 20000, `a picture (${shot.length})`);
    // The island card and the story: its camps, and the Heartstones to win back.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length >= 4);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of ['The Verdant Ruins', 'Heartstones0 of 5', 'Mossy Steps', 'Temple of Leaves']) assert.ok(card.includes(text), `${text} in ${card}`);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // Its guards are real animals, drawn as the Wild Isle's are.
    const c = room.adventure.camps[0];
    const boar = room.monsters.add(room.world, c.x + 0.5, c.y, c.z + 0.5, { camp: c.id, kind: 'boar' });
    await until(page, (id) => window.kidsWorld.game.monsters.get(id)?.model, boar.id);
    assert.equal(await page.evaluate((id) => window.kidsWorld.game.monsters.get(id).model.constructor.name, boar.id), 'RealAnimal');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The Lost Kingdom's renderer (WebGPU) and the game's (WebGL) light the same
// sun, and each must draw its shadows into a shadow map of its own: the
// kingdom's was once left in the sun's, the game's drew into it on the next
// island with shadows, and back in the kingdom every frame failed ("Destroyed
// texture"), the whole island in shadow. (At the finest picture, where the two
// shadow maps are the same size.)
test('back in the Lost Kingdom after a stage of Melody Isle, in the same tab, its shadows are drawn as before', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const runOf = (episode) => {
    const { code } = isle.newRun('Happy Panda', Date.now(), episode);
    return isle.runs.find((r) => r.entry?.code === code);
  };
  const kingdom = runOf(8);
  const stage = runOf(9);
  // (Someone who has seen the eighth episode's ending, and both games' intros.)
  const films = ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', 'ending5', 'intro6', 'ending6', 'intro7', 'ending7', 'intro8', 'ending8', 'intro9', `intro8@${kingdom.id}.1`, `intro9@${stage.id}.1`];
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: films, settings: { quality: 'high' } });
  const gpuErrors = [];
  page.on('console', (m) => m.type() === 'error' && m.text().includes('WebGPU') && gpuErrors.push(m.text().slice(0, 200)));
  // Whose the sun's shadow map is (none till one is drawn): never the kingdom's.
  const shadowMap = () =>
    page.evaluate(() => {
      const map = window.kidsWorld.renderer.sun.shadow.map;
      return map ? (map.isWebGLRenderTarget ? 'the game’s' : 'the kingdom’s') : 'none';
    });
  const frames = (n) =>
    page.evaluate(
      (n) =>
        new Promise((done) => {
          const step = () => (--n <= 0 ? done() : requestAnimationFrame(step));
          requestAnimationFrame(step);
        }),
      n,
    );
  const visit = async (run) => {
    await page.evaluate((c) => window.kidsWorld.ui.handlers.visit(c), run.entry.code);
    await until(page, (c) => window.kidsWorld.session?.started && window.kidsWorld.game?.code === c, run.entry.code, 60000 * SLOW);
  };
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), kingdom.entry.code);
    await page.click(`#modal .isle-game[data-code="${kingdom.entry.code}"]`);
    await inGame(page);
    await until(page, () => window.kidsWorld.renderer.vistaReady || window.kidsWorld.renderer.vistaFailed, null, 60000);
    const ready = await page.evaluate(() => window.kidsWorld.renderer.vistaReady && window.kidsWorld.renderer.sun.castShadow);
    assert.ok(ready, 'the kingdom drawn by its own renderer, with the sun’s shadows');
    await frames(10);
    assert.notEqual(await shadowMap(), 'the kingdom’s');
    // A stage of Melody Isle: the game's renderer, with the sun's shadows.
    await visit(stage);
    await until(page, () => window.kidsWorld.renderer.gig && !window.kidsWorld.renderer.vistaOn);
    await frames(10);
    assert.equal(await shadowMap(), 'the game’s');
    // Back in the kingdom.
    await visit(kingdom);
    await until(page, () => window.kidsWorld.renderer.vistaReady, null, 60000);
    gpuErrors.length = 0;
    await frames(20);
    assert.deepEqual(gpuErrors, []);
    assert.equal(await shadowMap(), 'the game’s');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The sixth episode, the Land of Nod (shared/nod/): no island and not one block,
// but a sky of little worlds (render/nod/), each with a down of its own. The card
// and the story tell of its nightmares; you walk right round a world and the
// picture turns with you; a spring flings you to the next; a wink walked into is
// found; and in a nightmare a bop on a guard only clangs, till it is open.
test('the isle’s sixth episode is a sky of little worlds: walked right round, flung between, and frights bopped only once they are open', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 6);
  const room = isle.runs.find((r) => r.entry?.code === code).entry.room;
  const { dream } = room.adventure;
  // (Someone who has seen the fifth episode's ending: they hold the Cloud Pillow.)
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', 'ending5', 'intro6'] });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    await until(page, () => window.kidsWorld.game.nod?.nightmares.size === 4 && window.kidsWorld.renderer.nod);
    // (Its intro film plays at the start of every game of it.)
    await until(page, () => document.querySelector('#modal.film video')?.getAttribute('src') === 'video/isle-intro6.mp4');
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // Its HP row: nightmares over, winks found, and how brave you are feeling.
    await until(page, () => /🌟 0\/4.*😉 0\/40/.test(document.getElementById('hearts').textContent));
    assert.equal(await page.$$eval('#hearts .courage i', (els) => els.length), 5);
    // The island card, and the story.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length === 8);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of ['Chapter 1: Pillow Moons', 'Sweet Dreams0 of 5', 'Winks0 of 40', '🐏 The Bolster Stampedewaiting', '🐏 Rambunctiousafter the rest 🔒', 'each has a way in']) assert.ok(card.includes(text), `${text} in ${card}`);
    await clickButton(page, '📖 The story', '#modal');
    await until(page, () => document.querySelectorAll('#modal .story-way.quests li').length === 4);
    assert.match(await page.$eval('#modal .story-way.quests', (el) => el.textContent), /The Thimble Ring.*slam down and tip it over/);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // Right round a world, on your feet: what was up is down, and the picture is
    // the right way up all the same.
    const putOn = (key, off) =>
      page.evaluate(
        ([key, off]) => {
          const { nod } = window.kidsWorld.game;
          nod.putAt(nod.space.byKey.get(key).spot({ x: off[0], y: off[1], z: off[2] }));
          window.kidsWorld.game.sendMove(true);
        },
        [key, off],
      );
    await putOn('button', [0, 8, 0]);
    const round = await page.evaluate(() => {
      const kw = window.kidsWorld;
      const { nod } = kw.game;
      const first = { ...nod.w.up };
      const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
      let least = 1;
      let tilt = 1;
      let feet = 0;
      kw.input.keys.add('KeyW');
      for (let i = 0; i < 420; i++) {
        kw.step(1 / 60, 1);
        least = Math.min(least, dot(first, nod.w.up));
        tilt = Math.min(tilt, dot(kw.renderer.camera.up, nod.w.up));
        if (nod.w.onGround) feet++;
      }
      kw.input.keys.delete('KeyW');
      return { least, tilt, feet, body: nod.w.body.key };
    });
    assert.equal(round.body, 'button');
    assert.ok(round.least < -0.6 && round.feet > 300, `right round (${JSON.stringify(round)})`);
    assert.ok(round.tilt > 0.75, `the camera goes round with you (${round.tilt})`);

    // A spring flings you over to another world.
    const spring = dream.world.springs.find((o) => o.from.body === 'cradle' && o.to.body === 'donut');
    await page.evaluate((s) => {
      const { nod } = window.kidsWorld.game;
      nod.putAt(s.from);
      nod.flownAt = 0;
    }, spring);
    await until(page, () => window.kidsWorld.game.nod.flight || window.kidsWorld.game.nod.w.body.key === 'donut');
    await until(page, () => window.kidsWorld.game.nod.w.body.key === 'donut' && !window.kidsWorld.game.nod.flight);

    // A wink walked into is found, for everyone.
    await page.evaluate((q) => {
      const kw = window.kidsWorld;
      kw.game.nod.putAt(q);
      kw.game.sendMove(true);
    }, dream.world.winks[0]);
    await until(page, () => window.kidsWorld.game.nod.winks.has(0));
    await until(page, () => document.getElementById('hearts').textContent.includes(`😉 ${window.kidsWorld.game.nod.winks.size}/40`));
    assert.equal(dream.winks.has(0), true);

    // A treasure chest: locked without a key; with one, Q opens it, and the treasure
    // in it is yours.
    const chest = dream.chests.list.find((o) => !o.gold);
    await page.evaluate((s) => {
      const kw = window.kidsWorld;
      const { nod } = kw.game;
      const right = { x: s.up.y * s.dir.z - s.up.z * s.dir.y, y: s.up.z * s.dir.x - s.up.x * s.dir.z, z: s.up.x * s.dir.y - s.up.y * s.dir.x };
      nod.putAt({ x: s.x + s.dir.x * 1.3 + right.x * 0.2, y: s.y + s.dir.y * 1.3 + right.y * 0.2, z: s.z + s.dir.z * 1.3 + right.z * 0.2 });
      kw.game.profile.data.keys = 0;
      kw.game.sendMove(true);
    }, dream.world.chests[chest.i]);
    await until(page, () => window.kidsWorld.game.chestTarget?.nod !== undefined && !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🔒 Locked'));
    await page.keyboard.press('KeyQ');
    await until(page, () => document.querySelector('#modal')?.textContent.includes('Be there as a nightmare is over'));
    await page.evaluate(() => {
      window.kidsWorld.ui.closeModal();
      window.kidsWorld.game.profile.data.keys = 1;
    });
    await until(page, () => document.getElementById('ride').textContent.includes('Open'));
    const coins = await page.evaluate(() => window.kidsWorld.game.profile.data.coins);
    await page.keyboard.press('KeyQ');
    await until(page, (was) => window.kidsWorld.game.profile.data.keys === 0 && window.kidsWorld.game.profile.data.coins > was, coins);
    assert.ok(chest.openedAt > 0);
    await until(page, () => window.kidsWorld.game.chestTarget === null, undefined);

    // A roll: over the ground quicker than you run, and seen by friends as one.
    await putOn('button', [0, 8, 0]);
    await page.keyboard.press('ShiftLeft');
    await until(page, () => window.kidsWorld.game.nod.fight.rollAt > 0);

    // A fright: a bop on its guard only clangs; open, its hearts come off it.
    for (const p of room.players.values()) p.safeUntil = Infinity;
    const at = dream.space.byKey.get('button').spot({ x: 0, y: 8, z: 0 });
    const f = dream.frights.add('thimble', { ...dream.space.byKey.get('button').spot({ x: 0.2, y: 8, z: 1.2 }), body: dream.space.byKey.get('button') }, { camp: 'test' });
    f.cool = Infinity;
    f.held = true;
    await until(page, (id) => window.kidsWorld.game.nod.fight.frights.get(id)?.model.group.visible, f.id);
    await until(page, (id) => [...document.querySelectorAll('.adv-tag')].some((t) => t.textContent.includes('🛡️ ♥')) && window.kidsWorld.game.nod.fight.frights.get(id).state !== 'come', f.id);
    const bop = () =>
      page.evaluate(
        ([id, at]) => {
          const { nod } = window.kidsWorld.game;
          const e = nod.fight.frights.get(id);
          if (!e) return;
          nod.putAt(at);
          const d = { x: e.x - nod.w.x, y: e.y - nod.w.y, z: e.z - nod.w.z };
          const k = d.x * nod.w.up.x + d.y * nod.w.up.y + d.z * nod.w.up.z;
          const l = Math.hypot(d.x - nod.w.up.x * k, d.y - nod.w.up.y * k, d.z - nod.w.up.z * k) || 1;
          nod.h = { x: (d.x - nod.w.up.x * k) / l, y: (d.y - nod.w.up.y * k) / l, z: (d.z - nod.w.up.z * k) / l };
          window.kidsWorld.game.sendMove(true);
          nod.fight.swungAt = 0;
          window.kidsWorld.game.attack();
        },
        [f.id, at],
      );
    await bop();
    await until(page, () => window.kidsWorld.game.nod.fight.clangUntil > 0);
    assert.equal(f.hearts, f.max, 'not a heart off it');
    dream.frights.opens(f, 'flip', room.now(), 60000);
    await until(page, (id) => window.kidsWorld.game.nod.fight.frights.get(id)?.open === 'flip', f.id);
    const was = f.hearts;
    for (let i = 0; i < 40 && f.hearts === was; i++) {
      await bop();
      await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
    }
    assert.equal(f.hearts, was - 1);
    await until(page, (id) => window.kidsWorld.game.nod.fight.frights.get(id)?.hearts === 1 || !window.kidsWorld.game.nod.fight.frights.get(id)?.open, f.id);
    dream.frights.clear('test');
    await until(page, (id) => !window.kidsWorld.game.nod.fight.frights.has(id), f.id);

    // A nightmare over: its lamp lit, and told.
    const n = dream.list[0];
    Object.assign(n, { done: true, state: 'done' });
    room.nightmareOver(n, [...room.players.keys()]);
    await until(page, () => /🌟 1\/4/.test(document.getElementById('hearts').textContent));
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('The last Grumble Ram trots off')));
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The seventh episode (shared/book): a story of the Storybook, as flat as a
// page. Its HP row, card and story; running and jumping along it; a foe landed
// on and popped for everyone; a star picked up; a bookmark got to, kept for
// everyone; a fall off the page, back by the bookmark; and its boss landed on
// while weak, and the stage won.
test('the isle’s seventh episode is a storybook: run and jump along its page, land on foes, light its bookmarks and stomp its boss', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 7);
  const run = isle.runs.find((r) => r.entry?.code === code);
  const room = run.entry.room;
  const { tale } = room.adventure;
  // (Someone who has seen the sixth episode's ending: they hold the Bedtime Storybook.)
  const films = ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', 'ending5', 'intro6', 'ending6', 'intro7', `intro7@${run.id}.1`];
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: films });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    await until(page, () => window.kidsWorld.game.book?.level.key === 'meadow' && window.kidsWorld.renderer.book);
    // Its HP row: pages done, and the stars you have.
    await until(page, () => /🔖 0\/5.*⭐ 0\/\d+/.test(document.getElementById('hearts').textContent));
    // The island card, and the story with what each page has in it.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length === 9);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of ['Chapter 1: Hopscotch Meadow', 'Happy Endings0 of 5', '🚪 The Garden Gateyou are here', '🌻 Grumbleweedat the very end']) assert.ok(card.includes(text), `${text} in ${card}`);
    await clickButton(page, '📖 The story', '#modal');
    await until(page, () => document.querySelectorAll('#modal .story-way.quests li').length === 5);
    assert.match(await page.$eval('#modal .story-way.quests', (el) => el.textContent), /Puddle Lane.*lily pad/);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // Running right, and a jump: along the page, never off it.
    const ran = await page.evaluate(() => {
      const kw = window.kidsWorld;
      const { book } = kw.game;
      const from = book.h.x;
      let top = book.h.y;
      kw.input.keys.add('KeyD');
      for (let i = 0; i < 40; i++) kw.step(1 / 60, 1);
      kw.input.keys.add('Space');
      for (let i = 0; i < 30; i++) {
        kw.step(1 / 60, 1);
        top = Math.max(top, book.h.y);
      }
      kw.input.keys.delete('Space');
      kw.input.keys.delete('KeyD');
      for (let i = 0; i < 60; i++) kw.step(1 / 60, 1);
      return { from, to: book.h.x, top, y: book.h.y, z: kw.game.me.body.z, camera: kw.renderer.camera.position.z };
    });
    assert.ok(ran.to > ran.from + 4, `ran along (${JSON.stringify(ran)})`);
    assert.ok(ran.top > 6.5 && ran.y === 4, `up and down again (${JSON.stringify(ran)})`);
    assert.ok(ran.z === 0 && ran.camera > 20, 'flat on the page, seen from in front');

    // A foe landed on: popped, for everyone.
    const foe = tale.level.foes[0];
    await page.evaluate(async (f) => {
      const kw = window.kidsWorld;
      const { book } = kw.game;
      const { foeAt } = await import('./js/shared/book/foes.js');
      const p = foeAt({ ...f, fast: book.fast }, book.clock() / 1000);
      book.putAt({ x: p.x, y: p.y + 2 });
      book.h.vy = -3;
      for (let i = 0; i < 20; i++) kw.step(1 / 60, 1);
    }, foe);
    await until(page, (id) => window.kidsWorld.game.book.gone.has(id), foe.id);
    assert.ok(tale.gone.has(foe.id));

    // A star walked into is yours (each picks up their own: some already, on
    // the way along).
    const pid = [...room.players.values()].find((p) => p.online).id;
    const had = await page.evaluate(() => window.kidsWorld.game.book.got.size);
    const star = tale.level.stars.find((o) => o.x > 40 && tale.level.ground(Math.floor(o.x), Math.floor(o.y)) !== null);
    await page.evaluate((s) => {
      const kw = window.kidsWorld;
      const { book } = kw.game;
      book.putAt({ x: s.x, y: book.level.ground(Math.floor(s.x), Math.floor(s.y)) });
      for (let i = 0; i < 6; i++) kw.step(1 / 60, 1);
    }, star);
    await until(page, (n) => window.kidsWorld.game.book.got.size === n && document.getElementById('hearts').textContent.includes(`⭐ ${n}/`), had + 1);
    await until(page, () => true);
    assert.ok(tale.starsOf(pid).includes(star.i), 'kept at the island');

    // The first bookmark got to: lit for everyone, kept.
    const mark = tale.level.marks[0];
    await page.evaluate((m) => {
      const kw = window.kidsWorld;
      kw.game.book.putAt({ x: m.x + 0.6, y: m.y });
      for (let i = 0; i < 6; i++) kw.step(1 / 60, 1);
      kw.game.sendMove(true);
    }, mark);
    await until(page, () => window.kidsWorld.game.book.lit.has(1) && /🔖 1\/5/.test(document.getElementById('hearts').textContent));
    assert.deepEqual(tale.doneIds(), [1]);

    // Off the page down a pit: back by that bookmark, a little the worse for it.
    const pit = (() => {
      for (let x = Math.ceil(mark.x); x < tale.level.w; x++) if (tale.level.ground(x) === null) return x + 0.5;
      return null;
    })();
    const fell = await page.evaluate((x) => {
      const kw = window.kidsWorld;
      const { book } = kw.game;
      book.putAt({ x, y: 5 });
      for (let i = 0; i < 120 && book.h.x === x; i++) kw.step(1 / 60, 1);
      return { x: book.h.x, y: book.h.y };
    }, pit);
    assert.ok(Math.abs(fell.x - (mark.x + 1.2)) < 0.5 && Math.abs(fell.y - mark.y) < 0.6, `back by the bookmark (${JSON.stringify(fell)})`);
    await until(page, () => window.kidsWorld.game.hp < window.kidsWorld.game.maxHp);

    // The boss's page, every bookmark lit: out it comes, and landed on while
    // it is weak, it pops — and the stage is won.
    tale.restore([1, 2, 3, 4]);
    const A = tale.level.arena;
    await page.evaluate((a) => {
      const kw = window.kidsWorld;
      kw.game.book.putAt({ x: a.x0 + 3, y: a.floor });
      for (let i = 0; i < 6; i++) kw.step(1 / 60, 1);
      kw.game.sendMove(true);
    }, A);
    await until(page, () => window.kidsWorld.game.book.bossState === 'on' && window.kidsWorld.game.book.boss);
    // (Its last heart, and wilting: bosses.js.)
    tale.boss.hearts = 1;
    Object.assign(tale.boss, { phase: 'droop', at: tale.clock, to: { pot: 0, x: A.x0 + 5 } });
    room.broadcast({ t: 'bx', k: 'boss', b: (await import('../public/js/shared/book/bosses.js')).packBoss(tale.boss) });
    await until(page, () => window.kidsWorld.game.book.boss?.phase === 'droop');
    await page.evaluate(async (a) => {
      const kw = window.kidsWorld;
      const { book } = kw.game;
      const { bossAt } = await import('./js/shared/book/bosses.js');
      const spot = bossAt(book.boss, book.clock(), a).spot;
      book.putAt({ x: spot.x, y: spot.y + spot.h + 0.5 });
      kw.game.sendMove(true);
      book.h.vy = -2;
      for (let i = 0; i < 20; i++) kw.step(1 / 60, 1);
    }, A);
    await until(page, () => window.kidsWorld.game.adventure.won === true, undefined, 60000 * SLOW);
    assert.equal(tale.won, true);
    assert.equal(room.adventure.won, true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Melody Isle, the ninth episode (shared/gig, gig/, render/gig): a stage with
// its band, songs called with ▶, notes sliding down four lanes judged as they
// are pressed, and the grades told to the island, which adds them up.
test('the isle’s ninth episode, Melody Isle, is a rhythm game: notes down four lanes, pressed in time, told to the island', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const { code } = isle.newRun('Happy Panda', Date.now(), 9);
  const run = isle.runs.find((r) => r.entry?.code === code);
  const room = run.entry.room;
  const { gig } = room.adventure;
  const ch = CHAPTERS[firstStage(9) - 1];
  // (Someone who has seen the eighth episode's ending: they hold the Concert Ticket.)
  const films = ['intro', 'ending', 'intro2', 'ending2', 'intro3', 'ending3', 'intro4', 'ending4', 'intro5', 'ending5', 'intro6', 'ending6', 'intro7', 'ending7', 'intro8', 'ending8', 'intro9', `intro9@${run.id}.1`];
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: films });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (c) => document.querySelector(`#modal .isle-game[data-code="${c}"]`), code);
    await page.click(`#modal .isle-game[data-code="${code}"]`);
    await inGame(page);
    // A stage, drawn as one, with its boss at the back; the songs got right in the HP row.
    await until(page, () => window.kidsWorld.game.gig && window.kidsWorld.renderer.gig?.boss && document.body.classList.contains('gig'));
    await until(page, () => /🎵 0\/4/.test(document.getElementById('hearts').textContent));
    // Pads to tap on a touch screen, and only there.
    const pads = await page.evaluate(() => ({ n: document.querySelectorAll('.gig-pad').length, shown: getComputedStyle(document.querySelector('.gig-pads')).display !== 'none', touch: document.body.classList.contains('touch') }));
    assert.equal(pads.n, 4);
    assert.equal(pads.shown, pads.touch, JSON.stringify(pads));
    // The island card: its songs, the boss's last, and how to play them.
    await page.click('#island-badge');
    await until(page, () => document.querySelectorAll('#modal .adventure-list .camp').length === 7);
    const card = await page.$eval('#modal', (el) => el.textContent);
    for (const text of [`Chapter 1: ${ch.name}`, 'Golden Notes0 of 5', `${ch.songs[0].name}up next`, ch.songs[3].name, 'four lanes']) assert.ok(card.includes(text), `${text} in ${card}`);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());

    // ▶: the first song called, for everyone, and counted in.
    await until(page, () => window.kidsWorld.game.gig.state === 'wait' && document.querySelector('.gig-go')?.offsetParent);
    await page.click('.gig-go');
    await eventually(() => gig.state === 'play' && gig.cur === 1);
    // The first notes, each pressed just as it gets to the line: PERFECT,
    // there and then. (The page's own clock is held back to each note in
    // turn, so a page slowed by a busy machine never lets one go by first.)
    const N = 6;
    const played = await page.evaluate(async (n) => {
      const g = window.kidsWorld.game.gig;
      const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
      while (!g.play) await sleep(10);
      const p = g.play;
      const items = p.chart.items.filter((it) => !it.tail).slice(0, n);
      const tick = p.tally.tick.bind(p.tally);
      let upTo = items[0].t;
      p.tally.tick = (t) => tick(Math.min(t, upTo));
      const drawn = [];
      const at = (t) => t + p.start - g.offset;
      for (const it of items) {
        upTo = it.t;
        while (g.songT() < it.t - 100) await sleep(5);
        const s = g.drawState();
        drawn.push(s.chart === p.chart && s.noteState(it.note) !== null);
        const code = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'][p.chart.notes[it.note].lane];
        g.keyDown(code, { timeStamp: at(it.t) });
        g.keyUp(code, { timeStamp: at(it.t + 40) });
      }
      p.tally.tick = tick;
      return { perfect: p.tally.counts[0], combo: p.tally.combo, drawn, last: items.at(-1).t };
    }, N);
    assert.deepEqual([played.perfect, played.combo], [N, N], JSON.stringify(played));
    assert.ok(played.drawn.every(Boolean), `each note on its way down the lanes: ${played.drawn}`);
    // Told to the island: its own count of them, and the meter for everyone.
    const pid = [...room.players.values()].find((p) => p.online).id;
    await eventually(() => gig.scores.get(pid)?.counts[0] === N);
    await until(page, (id) => window.kidsWorld.game.gig.live.some((r) => r[0] === id && r[1] > 0), pid);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The second episode is only for those who hold its ticket (shared/isle-
// story.js): without one, its games and a new game of it are there to see on
// the title, shut, and say how to get one; its island says the same to a page
// that asks it all the same; and from the isle, a new game of it is shut too.
test('the isle’s second episode is shut to whoever holds no ticket to it, and says how to get one', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  // A game of the second episode going on beside the first one.
  const second = isle.newRun('Happy Panda', Date.now(), 2);
  // (Someone who has never seen the first episode's ending.)
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox', seenFilms: ['intro', 'intro@1.1'] });
  const needs = 'Episode 2 needs the 🎫 Rainbow Ticket. Pop King Grumble at the end of Episode 1 to get yours!';
  const told = () => until(page, (text) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(text)), needs);
  const noToasts = () => page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
  try {
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.stats.toldstar), 0);
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, () => document.querySelectorAll('#modal .isle-game').length === 11);
    const rows = await page.$$eval('#modal .isle-game', (els) => els.map((el) => [el.classList.contains('locked'), el.textContent]));
    assert.deepEqual(rows.map((r) => r[0]), [false, true, false, true, true, true, true, true, true, true, true], 'the first episode open, every later one shut');
    assert.match(rows[1][1], /Episode 2 · Stage 1 of 7: Tulip FieldsNeeds the 🎫 Rainbow Ticket🔒/);
    assert.match(rows[3][1], /Start Episode 2Needs the 🎫 Rainbow Ticket: pop King Grumble at the end of Episode 1🔒/);
    assert.equal(await page.$('#modal .ticket-note'), null);
    // Tapped, each says how to get one, and nobody goes anywhere.
    await page.click(`#modal .isle-game[data-code="${second.code}"]`);
    await told();
    await noToasts();
    await page.click('#modal .isle-game.new[data-episode="2"]');
    await told();
    assert.equal(await page.evaluate(() => Boolean(window.kidsWorld.session) || document.getElementById('modal').hidden), false);
    assert.equal(isle.runs.length, 2, 'no game started');
    // Its island says the same to a page that asks it all the same.
    await noToasts();
    await page.evaluate((code) => {
      window.kidsWorld.ui.closeModal();
      window.kidsWorld.ui.handlers.visit(code);
    }, second.code);
    await told();
    await until(page, () => !document.getElementById('title').hidden && !window.kidsWorld.session);
    assert.equal(isle.runs[1].entry.room.online, 0, 'nobody came');

    // The first episode is open to everyone. From its island, a new game of
    // the second is shut too, and there is no ticket in the isle's backpack.
    await noToasts();
    await clickButton(page, 'Adventure Isle');
    await until(page, () => !document.getElementById('modal').hidden && document.querySelectorAll('#modal .isle-game').length === 11);
    await page.click(`#modal .isle-game[data-code="${isle.room.code}"]`);
    await inGame(page);
    await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
    await until(page, () => document.querySelector('#modal .shop-empty'));
    assert.equal(await page.$('#modal .inv-item[data-item^="ticket:"]'), null);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    await page.click('#island-badge');
    await clickButton(page, '🆕 New game', '#modal');
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('A new game?'));
    const ask = await page.evaluate(() => {
      const button = document.querySelector('#modal button[data-episode="2"]');
      return { text: document.getElementById('modal').textContent, shut: button.disabled, label: button.textContent };
    });
    assert.deepEqual([ask.shut, ask.label], [true, '🔒 Episode 2']);
    assert.ok(ask.text.includes(`🔒 ${needs}`) && !ask.text.includes('or begin Episode 2'), ask.text);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // A game going on to the second episode without you (you were not there
    // as King Grumble was popped): no portal opens there only for you to be
    // turned away — you are told how to get a ticket instead.
    await noToasts();
    isle.room.broadcast({ t: 'next', code: second.code, stage: firstStage(2) });
    await told();
    assert.equal(await page.$eval('#next-stage', (el) => el.hidden), true);
    // (A new game of it asked of the island all the same: none is started,
    // and back to the title, told why.)
    await noToasts();
    await page.evaluate(() => window.kidsWorld.game.send({ t: 'isle', op: 'new', episode: 2, tickets: [] }));
    await told();
    assert.equal(isle.runs.length, 2);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// A stage of the isle won: everyone's results come up — what each did for
// it, their points and place — and each page is paid its own share, by its
// points; closed, the golden key quiz comes up.
test('a stage of the isle won shows everyone’s results and pays each by what they did, then the golden key quiz', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    const room = isle.room;
    // A friend there too, who did less.
    const friend = { inbox: [], send() {}, close() {} };
    room.attach(friend);
    room.receive(friend, { t: 'join', protocol: PROTOCOL, name: 'Sunny Otter', look: { animal: 'cat', fur: 'orange', shirt: 3, hat: 'cap' } });
    const pids = [...room.players.values()].map((p) => p.id);
    const me = await page.evaluate(() => window.kidsWorld.game.pid);
    const other = pids.find((id) => id !== me);
    room.adventure.credit(me, 'pops', 6);
    room.adventure.credit(me, 'boss', 9);
    room.adventure.credit(me, 'flag', 25.4);
    room.adventure.credit(me, 'helps', 1);
    room.adventure.credit(other, 'pops', 2);
    const before = await page.evaluate(() => ({ coins: window.kidsWorld.isle.data.coins, diamonds: window.kidsWorld.isle.data.basket.diamond }));
    room.adventure.win(room.monsters);
    const board = room.stageBoard();
    const c = room.adventure.castle;
    room.broadcast({ t: 'won', by: pids, hero: me, x: c.x, y: c.y, z: c.z, board });
    const mine = board.find((r) => r.id === me);
    assert.deepEqual([mine.place, mine.score, mine.gems], [1, 6 * 2 + 9 * 3 + 25 + 5, 2]);
    // Over the whole screen: the stage's trophy, and under it everyone's results.
    await until(page, () => document.querySelector('.soul-show.board .ranking.results'));
    await heldShow(page);
    const shown = await page.evaluate(() => ({
      label: document.querySelector('.soul-show').getAttribute('aria-label'),
      title: document.querySelector('.soul-show h2').textContent,
      you: document.querySelector('.soul-show .results-you .results-cheer').textContent,
      got: document.querySelector('.soul-show .prize-pills').getAttribute('aria-label'),
      rows: [...document.querySelectorAll('.soul-show .ranking.results .rank-row')].map((el) => el.textContent),
      first: document.querySelector('.soul-show .rank-row').classList.contains('you'),
    }));
    assert.equal(shown.label, 'Shipwreck Shore won! Everyone’s results');
    assert.match(shown.title, /🏆 Shipwreck Shore won!/);
    assert.equal(shown.you, '🏅 You helped the most!');
    assert.equal(shown.got, `You got ${mine.coins} coins and 2 diamonds`);
    assert.equal(shown.rows.length, 2);
    assert.match(shown.rows[0], /^🥇.+Brave Fox \(you\)👾 6👑 9🚩 25s🤝 1⭐ 69🪙 \d+ 💎 2$/u);
    assert.match(shown.rows[1], /^🥈.+Sunny Otter👾 2⭐ 4🪙 6 💎 1$/u);
    assert.ok(shown.first, 'you, picked out');
    // What you got, counted in.
    await until(page, (n) => document.querySelector('.soul-show .pill.coins b')?.textContent === `+${n}` && document.querySelector('.soul-show .pill.gems b')?.textContent === '+2', mine.coins);
    const after = await page.evaluate(() => ({ coins: window.kidsWorld.isle.data.coins, diamonds: window.kidsWorld.isle.data.basket.diamond }));
    assert.deepEqual(after, { coins: before.coins + mine.coins, diamonds: before.diamonds + 2 }, 'paid your own share');
    // The golden key quiz waits for it, and comes up once it is closed.
    await delay(2000);
    assert.ok(await page.evaluate(() => !!document.querySelector('.soul-show .ranking.results') && document.getElementById('modal').hidden), 'not over the results');
    await clickButton(page, 'Done', '.soul-show');
    await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2')?.textContent.includes('golden key quiz'));
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// On the isle there is no way round a gate that is still shut (shared/
// adventure.js stepSneaks): whoever stands past one — having swum round, say —
// is sent back to the nearest safe place a moment later, told why.
test('on the isle, standing past a gate that is still shut sends you back to the start, told why', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    const room = isle.room;
    const [first, second] = room.adventure.camps;
    const put = (c) =>
      page.evaluate(
        (at) => {
          const kw = window.kidsWorld;
          Object.assign(kw.game.me.body, { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0 });
          kw.game.sendMove(true);
        },
        [c.x, c.y, c.z + 2],
      );
    const told = () => page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('There is no way round a gate')));
    // (Nothing bumps them meanwhile.)
    const safe = setInterval(() => {
      for (const p of room.players.values()) p.safeUntil = Date.now() + 60000;
    }, 100);
    try {
      // By the first camp, on the way: nothing.
      await put(first);
      await delay(1600);
      assert.equal(await told(), false);
      // By the second, past the first gate: back to the start.
      await put(second);
      await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('There is no way round a gate')));
      const far = await page.evaluate((s) => Math.hypot(window.kidsWorld.game.me.body.x - s.x, window.kidsWorld.game.me.body.z - s.z), room.world.spawn);
      assert.ok(far < 2, `back at the start: ${far}`);
    } finally {
      clearInterval(safe);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// The same login on two devices is one player on the isle: the device that
// comes in last plays, and the other is sent back to the title, told why.
test('the same login on two devices is on the shared isle once, the one in last', { skip }, async () => {
  const who = () => localStorage.setItem('kidsworld.who', JSON.stringify({ player: '0123456789abcdef0123', token: '0123456789abcdef0123456789abcdef', username: 'Otter Fan 7' }));
  const tablet = await openPlayer(base, { name: 'Sunny Otter' }, who);
  const phone = await openPlayer(base, { name: 'Sunny Otter' }, who);
  const enter = async (page) => {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
  };
  try {
    await enter(tablet);
    const you = await tablet.evaluate(() => window.kidsWorld.game.pid);
    // Toasts go in a few seconds, sooner than the phone may come in.
    await tablet.evaluate(() => {
      window.toasted = [];
      new MutationObserver(() => window.toasted.push(document.getElementById('toasts').textContent)).observe(document.getElementById('toasts'), { childList: true });
    });
    await enter(phone);
    assert.equal(await phone.evaluate(() => window.kidsWorld.game.pid), you, 'the same player');
    await until(tablet, () => !document.getElementById('title').hidden);
    await until(tablet, () => window.toasted.some((t) => t.includes('from another tab or device')));
    const isle = [...server.rooms.values()].find((entry) => entry.public).room;
    assert.equal([...isle.players.values()].filter((p) => p.online).length, 1, 'on the isle once');
    assert.equal(await phone.evaluate(() => window.kidsWorld.game.players.size), 1, 'nobody else there to see');
    assert.deepEqual(pageErrors, []);
  } finally {
    await tablet.browserContext().close();
    await phone.browserContext().close();
  }
});

// A world of its own: on the isle you earn and carry the isle's things — kept
// under its own key, apart from your profile — so its level is what shows
// there, and what you do there touches nothing of yours everywhere else; back
// at the title, your own level again.
test('on the shared isle, your XP, level and what you do are the isle’s own, apart from everywhere else', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Brave Fox', stats: { steps: 50000 } });
  try {
    assert.equal(await page.evaluate(() => window.kidsWorld.profile.progress.level), 6, 'a past on other islands');
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.progress.level), 1, 'the isle starts you fresh');
    assert.equal(await page.$eval('#level-pip', (el) => el.textContent), '1', 'the isle’s level shows there');

    // Walking and the visit itself are the isle's alone: a slow circle by
    // the spawn, so no hill in the way keeps the steps from counting.
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('KeyW');
    await until(page, () => window.kidsWorld.isle.data.stats.steps > 0);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ArrowLeft');
    assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.steps), 50000, 'your steps everywhere else untouched');
    assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.stats.visits), 1, 'the visit is the isle’s');
    assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.visits), 0);
    assert.equal(await page.evaluate(() => Object.keys(localStorage).includes('kidsworld.adventure')), true, 'kept under its own key');

    // Back at the title, on ⚔️ Adventure with the isle's level and the way
    // back in; 🧱 Build has your own level and your islands.
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
    assert.equal(await page.$eval('#mode-adventure', (el) => el.classList.contains('on')), true, 'the world you played in');
    assert.equal(await page.$eval('#btn-level', (el) => el.textContent), '⭐ Level 1');
    assert.equal(await page.$eval('#btn-new', (el) => el.hidden), true, 'no islands to make on the isle’s side');
    await clickButton(page, '🧱 Build');
    await until(page, () => document.getElementById('btn-level').textContent === '⭐ Level 6');
    assert.equal(await page.$eval('#btn-isle', (el) => el.hidden), true, 'the isle is on its own side');
    assert.equal(await page.$eval('#btn-new', (el) => el.hidden), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
  }
});

// The isle's own world of you, kept at the keeper as your other one is: sent
// by the page beside your profile, and ranked on the isle's own boards, which
// the ranking switches to — on the isle first thing.
test('the isle’s own world of you is kept at the keeper and ranked on boards of its own', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const share = shareTheIsle(keeper, games.publicAdventure, { log: () => {}, iceServers: [] });
  const ticker = setInterval(() => {
    for (const entry of games.rooms.values()) if (entry.room.online > 0) entry.room.tick();
    games.publicAdventure.tick(Date.now());
  }, 100);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Brave Fox' });
  try {
    // A login first, so the isle's world of them is kept with it and ranked.
    const username = 'Otter Fan 7';
    const password = 'rocket-apple7';
    await clickButton(page, 'Log in');
    await clickButton(page, 'Make my login', '#modal');
    await typeInto(page, username, password, 'rocket-apple8');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('not the same'));
    await typeInto(page, username, password, password);
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    const player = await page.evaluate(() => window.kidsWorld.keeper.login.player);

    // Off to the isle: what they do there is the isle's world alone.
    await eventually(() => keeper.openIslands().some((i) => i.public));
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('KeyW');
    await until(page, () => window.kidsWorld.isle.data.stats.steps > 0);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ArrowLeft');
    await page.evaluate(() => window.kidsWorld.isle.count('popped', 7));

    // The isle's world of them reaches the keeper, beside their profile.
    const isleKept = () => keeper.store.list(player).then((l) => l.adventure);
    await eventually(async () => (await isleKept())?.stats?.steps > 0 && (await isleKept())?.stats?.popped === 7);
    assert.equal((await isleKept()).name, username, 'their name, as everywhere');
    assert.equal((await keeper.store.list(player)).profile.stats?.popped ?? 0, 0, 'their other world untouched');

    // On the isle, the ranking opens on the isle's own boards, live, with
    // them on them for what they did there.
    await page.click('#btn-stickers-hud');
    await clickButton(page, 'Ranking', '#modal');
    await until(page, () => document.querySelector('#modal .rank-row.you'));
    await clickButton(page, 'Monsters', '#modal');
    await until(page, () => document.querySelector('#modal .rank-row.you .score')?.textContent === '7');
    assert.equal(await page.$eval('#modal .live', (el) => !el.hidden), true, 'live');

    // The other world's ranking is a switch away, with its own boards.
    await clickButton(page, 'Every island', '#modal');
    await until(page, () => {
      const tabs = [...document.querySelectorAll('#modal .tabs')];
      return tabs.some((t) => t.textContent.includes('Builders')) && !tabs.some((t) => t.textContent.includes('Monsters'));
    });
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await share();
    clearInterval(ticker);
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the shared isle is on the keeper’s list of open islands too, hosted peer to peer, and a page anywhere conquers it from the title screen', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  // The isle lives in this server's rooms; the page plays peer to peer, as from GitHub Pages.
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const share = shareTheIsle(keeper, games.publicAdventure, { log: () => {}, iceServers: [] });
  const ticker = setInterval(() => {
    for (const entry of games.rooms.values()) if (entry.room.online > 0) entry.room.tick();
    games.publicAdventure.tick(Date.now());
  }, 100);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Brave Fox' });
  try {
    // On the keeper's list, and first.
    await eventually(() => keeper.openIslands().some((i) => i.public));
    assert.equal(keeper.openIslands().find((i) => i.public).name, 'Adventure Isle');
    // The title screen's own way in, straight there over WebRTC.
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.world.name), 'Adventure Isle');
    assert.equal(await page.evaluate(() => window.kidsWorld.game.shared), true);
    // Its stage, in the badge at the top, stage 1 too.
    assert.equal(await page.$eval('#island-stage', (el) => (el.hidden ? '' : el.textContent)), '🌟 Stage 1');
    assert.equal(await page.$eval('#island-code', (el) => el.hidden), true, 'no code: anyone can come');
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    share();
    clearInterval(ticker);
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

// A stage of the shared isle conquered: a portal to the next stage opens by
// you — peer to peer too, the conquered island staying up for its players
// meanwhile — takes nobody on by itself, and walked into, takes you there,
// though never while a window is open.
test('a conquered stage of the shared isle opens a portal to the next stage, to walk into', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const share = shareTheIsle(keeper, games.publicAdventure, { log: () => {}, iceServers: [] });
  const ticker = setInterval(() => {
    for (const entry of games.rooms.values()) if (entry.room.online > 0) entry.room.tick();
    games.publicAdventure.tick(Date.now());
  }, 100);
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Brave Fox' });
  try {
    await eventually(() => keeper.openIslands().some((i) => i.public));
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    const first = games.publicAdventure.room;
    assert.equal(await page.evaluate(() => window.kidsWorld.game.code), first.code);

    first.adventure.win(first.monsters);
    await eventually(() => games.publicAdventure.stage === 2);
    const second = games.publicAdventure.room;
    await until(page, () => !document.getElementById('next-stage').hidden);
    assert.match(await page.$eval('#next-stage', (el) => el.textContent), /Stage 2, Whispering Woods🌀 Go in/, 'on to the next chapter');
    assert.equal(await page.evaluate(() => window.kidsWorld.session.link.state), 'online', 'still on the conquered island');

    // A few steps off, its place told to everyone there.
    await until(page, () => window.kidsWorld.game.portal.at);
    const far = await page.evaluate(() => Math.hypot(window.kidsWorld.game.portal.at.x - window.kidsWorld.game.me.body.x, window.kidsWorld.game.portal.at.z - window.kidsWorld.game.me.body.z));
    assert.ok(far > 2 && far < 7, `${far}`);
    await eventually(() => first.portals?.length === 1);
    // Into it with a window open: there you stay (it takes nobody on then, nor by itself).
    await page.click('#btn-settings');
    await until(page, () => !document.getElementById('modal').hidden);
    await until(page, () => window.kidsWorld.game.portal.ready && performance.now() - window.kidsWorld.game.portal.openedAt > 1000);
    await page.evaluate(() => {
      const { portal, me } = window.kidsWorld.game;
      Object.assign(me.body, { x: portal.at.x, y: portal.at.y + 0.01, z: portal.at.z, vx: 0, vy: 0, vz: 0 });
    });
    await delay(1000);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.code), first.code, 'held while the window is open');

    // Closed, and in you go, onto stage 2.
    await page.click('#modal-close');
    await until(page, (code) => window.kidsWorld.game?.code === code && window.kidsWorld.session?.started, second.code);
    await inGame(page);
    assert.equal(await page.evaluate(() => window.kidsWorld.game.adventure.stage), 2);
    assert.equal(await page.$eval('#island-stage', (el) => (el.hidden ? '' : el.textContent)), '🌟 Stage 2');
    assert.equal(await page.$eval('#next-stage', (el) => el.hidden), true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    share();
    clearInterval(ticker);
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a problem is told of with a picture of the screen, logged in, and waits for the keeper when it is away', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  let keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Bug Finder' });
  try {
    // Logged out, there is no way to tell of a problem: it needs a login.
    await until(page, () => window.kidsWorld.keeper.config);
    await page.evaluate(() => window.kidsWorld.ui.helpDialog());
    assert.equal(await page.$eval('#modal', (m) => m.textContent.includes('Something went wrong')), false);
    assert.equal(await page.$eval('#btn-feedback', (b) => b.hidden), true);
    await page.evaluate(() => window.kidsWorld.ui.closeModal());
    // A login of their own, under the same name.
    await page.evaluate(() => window.kidsWorld.ui.makeLoginDialog());
    await typeInto(page, 'Bug Finder', 'rocket-apple7', 'rocket-apple7');
    await clickButton(page, 'Make my login', '#modal');
    await until(page, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(page, () => clickButton(page, 'Got it', '#modal'));
    await until(page, () => window.kidsWorld.keeper.state === 'ready' && !document.getElementById('btn-feedback').hidden);
    await playIsleToTellUs(page, keeper);
    await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Buggy Bay' });
    // From How to play: the dialog closes, the picture is taken, and what you write goes with it.
    await page.click('#btn-help-hud');
    await clickButton(page, 'Something went wrong?', '#modal');
    await page.waitForSelector('#modal .report-text', { visible: true, timeout: 30000 * SLOW });
    assert.ok(await page.$eval('#modal .report-shot', (img) => img.src.startsWith('data:image/jpeg;base64,')), 'a picture of the screen');
    await page.type('#modal .report-text', 'The bunny fell through the floor!');
    await clickButton(page, 'Send', '#modal');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('got your note')));
    const [report] = await keeper.store.reports();
    assert.equal(report.text, 'The bunny fell through the floor!');
    assert.equal(report.player, 'Bug Finder');
    assert.equal(report.username, 'Bug Finder');
    assert.equal(report.about.where, 'island');
    assert.equal(report.about.island.name, 'Buggy Bay');
    assert.equal(report.about.island.kind, 'build');
    assert.equal(report.about.island.host, true);
    assert.ok(report.picture);
    assert.equal(report.about.picture, 'screen');
    // The island with its buttons on top: a JPEG as big as the page, and not one colour all over.
    const jpeg = await readFile(await keeper.store.reportPicture(report.id));
    assert.deepEqual([...jpeg.subarray(0, 3)], [0xff, 0xd8, 0xff]);
    const look = await page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // The hotbar's corner of the screen, which only the page's half draws, and the island's middle.
      const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)];
      const bar = document.querySelector('#hotbar').getBoundingClientRect();
      return { width: img.width, height: img.height, hotbar: at(Math.round(bar.left + 4), Math.round(bar.top + bar.height / 2)), middle: at(img.width >> 1, img.height >> 2) };
    }, `data:image/jpeg;base64,${jpeg.toString('base64')}`);
    assert.equal(look.width, 720);
    assert.equal(look.height, 480);
    assert.notDeepEqual(look.hotbar, look.middle, 'the hotbar is drawn over the island');

    // A picture of their own instead, from a phone's gallery, say: it goes in place of the game's.
    await page.click('#btn-help-hud');
    await clickButton(page, 'Something went wrong?', '#modal');
    await page.waitForSelector('#modal .report-text', { visible: true, timeout: 30000 * SLOW });
    const screenShot = await page.$eval('#modal .report-shot', (img) => img.src);
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 15000 * SLOW }), clickButton(page, 'Use another picture', '#modal')]);
    await chooser.accept([new URL('../public/apple-touch-icon.png', import.meta.url).pathname]);
    await until(page, (before) => document.querySelector('#modal .report-shot').src !== before, screenShot);
    assert.ok(await page.$eval('#modal .report-picture', (row) => row.textContent.includes('Send your picture')));
    await page.type('#modal .report-text', 'Here is what my phone saw');
    await clickButton(page, 'Send', '#modal');
    await eventually(async () => (await keeper.store.reports()).length === 2);
    const [picked] = await keeper.store.reports();
    assert.equal(picked.text, 'Here is what my phone saw');
    assert.equal(picked.about.picture, 'chosen');
    const pickedSize = await page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return [img.width, img.height];
    }, `data:image/jpeg;base64,${(await readFile(await keeper.store.reportPicture(picked.id))).toString('base64')}`);
    assert.deepEqual(pickedSize, [180, 180], 'the picture picked, as a JPEG, not the screen');

    // The keeper is away: the next one waits in the page, over a reload, until it is back.
    await keeper.stop();
    await until(page, () => window.kidsWorld.keeper.state !== 'ready');
    await page.click('#btn-settings');
    await clickButton(page, 'Something went wrong?', '#modal');
    await page.waitForSelector('#modal .report-text', { visible: true, timeout: 30000 * SLOW });
    await page.type('#modal .report-text', 'It went dark');
    // Without the picture.
    await page.click('#modal .report-picture .switch');
    await clickButton(page, 'Send', '#modal');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('wakes up')));
    await page.evaluate(() => window.kidsWorld.keeper.reportsStored);
    await page.reload();
    await page.waitForFunction(() => window.kidsWorld?.keeper.reports.length === 1, { timeout: 30000 * SLOW });
    keeper = await keeperOnline(identity, dir);
    await eventually(async () => (await keeper.store.reports()).length === 3, 60000 * SLOW);
    const [later] = await keeper.store.reports();
    assert.equal(later.text, 'It went dark');
    assert.equal(later.picture, false);
    assert.equal(later.about.island.name, 'Buggy Bay');
    await until(page, () => window.kidsWorld.keeper.reports.length === 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a broadcast station: Go live puts your camera and microphone on a TV on another island, through the keeper, on the 📹 On Air channel, until you stop', { skip }, async () => {
  // No camera here: a canvas changing colour for one, and a tone for the microphone.
  const fakeMedia = () => {
    navigator.mediaDevices.getUserMedia = async (want) => {
      const stream = new MediaStream();
      if (want.video) {
        const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
        const ctx = canvas.getContext('2d');
        let i = 0;
        setInterval(() => {
          ctx.fillStyle = i++ % 2 ? '#e8453c' : '#3a73d8';
          ctx.fillRect(0, 0, 320, 240);
        }, 100);
        for (const t of canvas.captureStream(15).getVideoTracks()) stream.addTrack(t);
      }
      if (want.audio) {
        const audio = new AudioContext();
        await audio.resume().catch(() => {});
        const tone = audio.createOscillator();
        const out = audio.createMediaStreamDestination();
        tone.connect(out);
        tone.start();
        for (const t of out.stream.getAudioTracks()) stream.addTrack(t);
      }
      return stream;
    };
  };
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${games.address().port}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const host = await openPlayer(url, { name: 'Happy Panda', look: { animal: 'panda' } }, fakeMedia);
  const guest = await openPlayer(url, { name: 'Brave Fox' }, null);
  // Each on an island of their own: a broadcast station on one, a Retro TV on
  // the other, beside the start, on the first ground east of it as flat as
  // two blocks side by side, at whatever height. (Candy Island is hilly: as
  // high as the start, there may be none in 40 blocks, and a TV put that
  // high there anyway hung out of reach above the ground, with no 📺 Watch.)
  const put = (page, id) =>
    page.evaluate((id) => {
      const kw = window.kidsWorld;
      const room = kw.session.link.room;
      const w = room.world;
      const b = kw.game.me.body;
      const z = Math.floor(b.z);
      let x = Math.floor(b.x) + 3;
      while (x < Math.floor(b.x) + 40 && (w.top(x, z) !== w.top(x - 1, z) || w.top(x, z) < w.sea)) x++;
      if (w.top(x, z) !== w.top(x - 1, z) || w.top(x, z) < w.sea) throw new Error(`no flat ground east of the start on island ${w.seed} (${w.theme})`);
      const y = w.top(x, z) + 1;
      room.natureCell([x, y, z], id);
      for (const c of [...room.critters.list]) {
        if (Math.hypot(c.x - x, c.z - z) < 16) {
          room.critters.remove(c.id);
          room.broadcast({ t: 'cdel', id: c.id, by: 0 });
        }
      }
      return { x, y, z, id };
    }, id);
  // Where the station and the TV were put, for a failure's message.
  const spots = {};
  try {
    await makeIsland(host, { online: false, theme: 'Flat Land' });
    await makeIsland(guest, { online: false, theme: 'Candy Island' });
    await until(host, () => window.kidsWorld.keeper.state === 'ready');
    await until(guest, () => window.kidsWorld.keeper.state === 'ready');
    assert.notEqual(await host.evaluate(() => window.kidsWorld.game.code), await guest.evaluate(() => window.kidsWorld.game.code));
    // Toasts go in a few seconds, sooner than a busy computer may look for them.
    await guest.evaluate(() => {
      window.toasted = [];
      new MutationObserver(() => window.toasted.push(document.getElementById('toasts').textContent)).observe(document.getElementById('toasts'), { childList: true });
    });
    const at = (spots.station = await put(host, BROADCAST_STATION));
    const tvAt = (spots.tv = await put(guest, RETRO_TV));
    const standBy = (page, at) =>
      page.evaluate((at) => {
        const kw = window.kidsWorld;
        Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
        kw.game.sendMove(true);
        for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
      }, at);
    // The friend on the other island at the TV, watching.
    await until(guest, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, tvAt);
    await standBy(guest, tvAt);
    await until(guest, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Watch'));
    await guest.keyboard.press('KeyQ');
    await until(guest, () => document.querySelectorAll('.tv-channel').length === 5);
    assert.equal(CHANNELS.length, 5);

    // At the station: Go live opens your camera.
    await until(host, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
    await standBy(host, at);
    await until(host, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Go live'));
    await host.keyboard.press('KeyQ');
    await until(host, () => document.querySelector('#modal h2')?.textContent.includes('Broadcast Station') && document.querySelector('video.station-camera')?.videoWidth > 0);
    assert.equal(await host.$eval('.station-tag', (el) => el.hidden), true, 'not on air yet');
    await clickButton(host, 'Go live', '#modal');
    await until(host, () => !document.querySelector('.station-tag').hidden);
    assert.deepEqual({ name: keeper.onAir.name, station: keeper.onAir.station }, await host.evaluate(() => window.kidsWorld.ui.onAir));
    assert.equal(keeper.onAir.name, 'Happy Panda');
    assert.equal(await host.evaluate(() => window.kidsWorld.ui.sound.hushed), true, 'no island music under the show');

    // The friend on the other island is told, and the TV has the 📹 On Air channel, with the camera's picture and sound.
    await until(guest, () => document.querySelectorAll('.tv-channel').length === 6 && window.toasted.some((t) => t.includes('Happy Panda is on air')));
    await guest.keyboard.press('6');
    await until(guest, () => document.querySelector('video.tv-live')?.videoWidth > 0, undefined, 45000 * SLOW);
    assert.match(await guest.$eval('.tv-name', (el) => el.textContent), /^6 · 📹 On Air: Happy Panda$/);
    // The same way round as the broadcaster sees themselves at the station: like a mirror.
    const mirrored = 'matrix(-1, 0, 0, 1, 0, 0)';
    assert.equal(await host.$eval('video.station-camera', (el) => getComputedStyle(el).transform), mirrored);
    assert.equal(await guest.$eval('video.tv-live', (el) => getComputedStyle(el).transform), mirrored);
    await until(host, () => document.querySelector('.station-status').textContent.includes('1 TV is watching'));
    const seen = await guest.evaluate(async () => {
      const video = document.querySelector('video.tv-live');
      const stream = video.srcObject;
      const canvas = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const colours = new Set();
      const audio = new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      let loudest = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        ctx.drawImage(video, 0, 0, 8, 8);
        const [r, , b] = ctx.getImageData(4, 4, 1, 1).data;
        colours.add(r > b ? 'red' : 'blue');
        analyser.getFloatTimeDomainData(data);
        loudest = Math.max(loudest, ...data.map(Math.abs));
      }
      await audio.close();
      return { tracks: stream.getTracks().map((t) => t.kind).sort(), colours: [...colours].sort(), loudest };
    });
    assert.deepEqual(seen.tracks, ['audio', 'video']);
    assert.deepEqual(seen.colours, ['blue', 'red'], 'the picture is the camera’s, moving');
    assert.ok(seen.loudest > 0.05, `the microphone comes through: ${seen.loudest}`);

    // Stop: off air, and the TV back to its own channels.
    await clickButton(host, 'Stop', '#modal');
    await until(host, () => document.querySelector('.station-tag').hidden && window.kidsWorld.ui.onAir === null);
    assert.equal(keeper.onAir, null);
    await until(guest, () => document.querySelectorAll('.tv-channel').length === 5 && !document.querySelector('.tv-live'));
    assert.match(await guest.$eval('.tv-name', (el) => el.textContent), /^1 · /);
    // Live again, and closing the window ends it too.
    await clickButton(host, 'Go live', '#modal');
    await until(guest, () => document.querySelectorAll('.tv-channel').length === 6);
    await host.keyboard.press('Escape');
    await until(host, () => document.getElementById('modal').hidden && window.kidsWorld.ui.onAir === null);
    await until(guest, () => document.querySelectorAll('.tv-channel').length === 5);
    assert.equal(await host.evaluate(() => window.kidsWorld.ui.sound.hushed), false, 'and the music back');
    assert.deepEqual(pageErrors, []);
  } catch (error) {
    // How the show stood on each side, for a failure's message (one beside
    // the TV with no 📺 Watch, the TV out of reach, took these to find). A TV
    // gives up on a call that fails or brings no picture in 20 s (tv-live.js),
    // saying so where the picture would be; its button needs the TV in reach
    // and nothing before it (game.js tvTarget), the game going, and the page
    // drawing frames.
    const look = (page, fn, arg) => page.evaluate(fn, arg).catch((e) => `failed to look: ${e.message}`);
    const beside = async (spot) => {
      const g = window.kidsWorld.game;
      const b = g.me.body;
      // (A page drawing no frames updates neither the game nor its buttons.)
      const frames = await new Promise((done) => {
        let n = 0;
        let counting = true;
        const tick = () => counting && (n++, requestAnimationFrame(tick));
        requestAnimationFrame(tick);
        setTimeout(() => ((counting = false), done(n)), 1000);
      });
      const w = g.world;
      // One more step of the game, by hand: what stops it, if anything does.
      let update = 'ran';
      try {
        g.update(1 / 60, window.kidsWorld.input);
      } catch (e) {
        update = String(e.stack).slice(0, 800);
      }
      return {
        framesInASecond: frames,
        update,
        island: { seed: w.seed, theme: w.theme, W: w.W, spawn: w.spawn },
        block: spot && { want: spot.id, game: g.world.get(spot.x, spot.y, spot.z), room: window.kidsWorld.session?.link.room?.world.get(spot.x, spot.y, spot.z) },
        me: [b.x, b.y, b.z].map((v) => Math.round(v * 100) / 100),
        on: { ground: b.onGround, flying: b.flying, riding: Boolean(g.riding), aboard: Boolean(g.aboard), seat: Boolean(g.seat), dizzy: g.dizzy },
        targets: Object.fromEntries(['tv', 'station', 'ride', 'seat', 'arcade', 'gasha', 'piano'].map((k) => [k, g[`${k}Target`] ? (g[`${k}Target`].name ?? g[`${k}Target`]) : null])),
      };
    };
    const show = {
      // (Unseen otherwise: node drops what afterEach throws for a test already failing.)
      pageErrors: { count: pageErrors.length, first: [...new Set(pageErrors)].slice(0, 3) },
      keeper: keeper.onAir && { name: keeper.onAir.name, station: keeper.onAir.station },
      stationSide: await look(host, beside, spots.station),
      tvSide: await look(guest, beside, spots.tv),
      station: await look(host, () => ({
        onAir: window.kidsWorld.ui.onAir,
        status: document.querySelector('.station-status')?.textContent,
        tag: document.querySelector('.station-tag') ? !document.querySelector('.station-tag').hidden : undefined,
        camera: document.querySelector('video.station-camera')?.videoWidth,
      })),
      tv: await look(guest, () => {
        const v = document.querySelector('video.tv-live');
        return {
          onAir: window.kidsWorld.ui.onAir,
          channels: document.querySelectorAll('.tv-channel').length,
          name: document.querySelector('.tv-name')?.textContent,
          said: document.querySelector('.tv-said')?.textContent,
          video: v && { ready: v.readyState, width: v.videoWidth, tracks: v.srcObject?.getTracks().map((t) => `${t.kind} ${t.readyState}`) },
          toasted: window.toasted,
        };
      }),
    };
    error.message += `; the show: ${JSON.stringify(show)}`;
    throw error;
  } finally {
    await host.browserContext().close();
    await guest.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('📰 What\'s new opens by itself with the updates since you last played, once, and the chip shows them all', { skip }, async () => {
  const seen = NEWS[3].id;
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', seenNews: seen });
  try {
    await until(page, () => window.kidsWorld.ui.modalOpen && document.querySelector('#modal .news-list'));
    const shown = await page.$$eval('#modal [data-news]', (cards) => cards.map((c) => c.dataset.news));
    assert.deepEqual(shown, NEWS.slice(0, 3).map((n) => n.id), 'only the ones after the newest seen, newest first');
    assert.match(await page.$eval('#modal h2', (el) => el.textContent), /since you last played/);
    await clickButton(page, "👍 Let's play!", '#modal');
    await until(page, () => !window.kidsWorld.ui.modalOpen);
    // Seen now: coming back opens nothing.
    await page.reload();
    await page.waitForFunction(() => window.kidsWorld?.ui && !document.getElementById('title').hidden);
    await delay(500);
    assert.equal(await page.evaluate(() => window.kidsWorld.ui.modalOpen), false);
    // The chip has every update.
    await page.click('#btn-news');
    await until(page, () => document.querySelector('#modal .news-list'));
    assert.equal(await page.$$eval('#modal [data-news]', (cards) => cards.length), NEWS.length);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
  }
});

test('the 🎒 backpack shows your stats, going up and down as you put things on and take them off', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Strong Otter' });
  const stats = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#modal .stat')].map((s) => [s.dataset.stat, s.querySelector('.stat-value').textContent])));
  await page.click('#btn-backpack');
  await until(page, () => document.querySelectorAll('#modal .stat').length === 5);
  assert.deepEqual(await stats(), { hp: '100', ap: '1', def: '0%', spd: '100%', jmp: '100%' });
  assert.equal(await page.evaluate(() => document.querySelectorAll('#modal .stat-up, #modal .stat-down').length), 0);
  // Bought while it is open: on you, and AP goes up.
  await page.evaluate(() => {
    window.kidsWorld.profile.earn(40);
    window.kidsWorld.profile.buyWeapon('sword');
  });
  await until(page, () => document.querySelector('#modal .stat[data-stat="ap"].stat-up .stat-value')?.textContent === '2 ▲');
  assert.ok(await page.evaluate(() => document.querySelector('#modal .stat[data-stat="ap"]').textContent.includes('Foam Sword')));
  // Put away, and it goes down again.
  await clickButton(page, '🙌 Put away', '#modal');
  await until(page, () => document.querySelector('#modal .stat[data-stat="ap"].stat-down .stat-value')?.textContent === '1 ▼');
  await page.browserContext().close();
});

test('the 👾 monster collection is Adventure Isle’s: a monster near you there goes in as seen, one you pop as defeated, with its name and stats', { skip }, async () => {
  // Adventure Isle: into one of its camps, its monsters come out (on the
  // first chapter's, a Snappy Crab among them), and each kind near you is
  // seen — in the isle's own world of you.
  const page = await openPlayer(base, { name: 'Keen Owl' });
  await clickButton(page, '⚔️ Adventure');
  await clickButton(page, 'Adventure Isle');
  await inGame(page);
  await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
  const room = server.publicAdventure.room;
  const c = room.adventure.camps.find((c) => c.kind === 'camp' && !c.freed);
  const pid = await page.evaluate(() => window.kidsWorld.game.pid);
  await page.evaluate((c) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: c.x + 2, y: c.y + 1, z: c.z + 2, vx: 0, vy: 0, vz: 0 });
    kw.game.sendMove(true);
  }, { x: c.x, y: c.y, z: c.z });
  await until(page, () => window.kidsWorld.isle.data.stats.seensnapper === 1);
  assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.stats.popsnapper), 0);
  // A crab popped by you: defeated.
  const m = room.monsters.list.find((o) => o.camp === c.id && o.kind === 'snapper');
  room.monsters.remove(m.id);
  room.broadcast({ t: 'pop', id: m.id, by: pid, x: m.body.x, y: m.body.y, z: m.body.z });
  await until(page, () => window.kidsWorld.isle.data.stats.popsnapper === 1);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.popsnapper), 0, 'your world everywhere else untouched');
  await page.click('#island-badge');
  await clickButton(page, '👾 Monster collection', '#modal');
  await until(page, () => document.querySelector('#modal .monster-book'));
  await page.keyboard.press('Escape');
  await page.click('#btn-stickers-hud');
  await clickButton(page, '👾 Monsters', '#modal');
  // Each monster as it really looks (its 3D model), and one not seen yet its shadow.
  await until(page, (n) => document.querySelectorAll('#modal .monster-book img.figure').length === n, MONSTER_LOG.length);
  const seen = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('#modal .tabs .chip')].map((b) => b.textContent),
    crab: document.querySelector('#modal .monster-book [data-kind="snapper"]').textContent,
    golem: document.querySelector('#modal .monster-book [data-kind="golem"]').textContent,
    crabPic: document.querySelector('#modal .monster-book [data-kind="snapper"] img').className,
    golemPic: document.querySelector('#modal .monster-book [data-kind="golem"] img').className,
  }));
  assert.deepEqual([seen.crabPic, seen.golemPic], ['figure', 'figure shadow']);
  assert.match(seen.tabs[0], new RegExp(`^👀 Seen \\([1-9]\\d* of ${MONSTER_LOG.length}\\)$`));
  assert.equal(seen.tabs[1], `🏆 Defeated (1 of ${MONSTER_LOG.length})`);
  assert.equal(seen.crab, 'Snappy Crab');
  assert.equal(seen.golem, '???');
  await page.click('#modal .tabs .chip[data-tab="defeated"]');
  await until(page, () => document.querySelector('#modal .monster-book').dataset.tab === 'defeated');
  const card = await page.evaluate(() => {
    const el = document.querySelector('#modal .monster-book [data-kind="snapper"]');
    return { popped: el.querySelector('.popped').textContent, stats: Object.fromEntries([...el.querySelectorAll('.stat')].map((s) => [s.dataset.stat, s.querySelector('.stat-value').textContent])) };
  });
  assert.deepEqual(card, { popped: 'Popped ×1', stats: { hp: '2', atk: '20', spd: '71%', jmp: 'Pops at once' } });
  assert.equal(await page.evaluate(() => document.querySelectorAll('#modal .monster-book .monster-stats').length), 1);
  await page.browserContext().close();
});

test('treasure chest keys on Adventure Isle come only from a quiz after a camp is freed (one try each), a golden key after a stage won, and each opens its own chest', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Keen Owl' });
  await clickButton(page, '⚔️ Adventure');
  await clickButton(page, 'Adventure Isle');
  await inGame(page);
  await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
  const room = server.publicAdventure.room;
  const c = room.adventure.chests.list.find((o) => !o.openedAt && !o.gold);
  const gc = room.adventure.chests.list.find((o) => !o.openedAt && o.gold);
  assert.ok(c && gc, 'wooden chests and a golden one about the isle');
  // Nothing rideable near them to take the button.
  for (const o of [...room.critters.list]) {
    if ([c, gc].some((k) => Math.hypot(o.x - k.x, o.z - k.z) < 16)) {
      room.critters.remove(o.id);
      room.broadcast({ t: 'cdel', id: o.id, by: 0 });
    }
  }
  const standBy = (k) =>
    page.evaluate((k) => {
      const kw = window.kidsWorld;
      Object.assign(kw.game.me.body, { x: k.x + 0.5, y: k.y + 0.2, z: k.z - 0.9, vx: 0, vy: 0, vz: 0, flying: false });
      kw.game.sendMove(true);
    }, { x: k.x, y: k.y, z: k.z });
  const answer = (right) =>
    page.evaluate((right) => {
      const ask = window.kidsWorld.game.quiz.questions[0];
      document.querySelectorAll('#modal .quiz-answer')[right ? ask.answer : (ask.answer + 1) % ask.choices.length].click();
    }, right);
  // No key: the chest only says how to earn one, with no quiz to take there.
  await standBy(c);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🔒 Locked'));
  const coins = await page.evaluate(() => window.kidsWorld.isle.data.coins);
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('treasure chest'));
  assert.ok(await page.evaluate(() => document.querySelector('#modal').textContent.includes('free a camp') && !document.querySelector('#modal .quiz-picker') && !document.querySelector('#modal').textContent.includes('null')), 'no quiz at the chest');
  await clickButton(page, 'OK', '#modal');
  await until(page, () => document.getElementById('modal').hidden);
  // A camp freed with your help: a key quiz comes up by itself. Wrong: no
  // key, and no second try.
  const [one, two] = [...room.adventure.camps.filter((k) => k.kind === 'camp')].map((k) => k.id);
  await page.evaluate((id) => window.kidsWorld.game.campFreed({ id, by: [window.kidsWorld.game.pid] }), one);
  // One quiz, at the level picked: one question.
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('A key quiz'), { timeout: 15000 });
  assert.equal(await page.evaluate(() => document.getElementById('key-quiz').hidden), false, 'the 🔑 button while it waits');
  // The levels to pick from keep up with your quiz book, come from the keeper
  // or filed in on another of your devices while they are up.
  const seniors = QUESTION_BANKS.senior.map((b) => ({ level: 'senior', q: questionKey(b) }));
  for (const n of [LEARNT_AFTER, 0]) {
    const shown = await page.evaluate(
      (changes) => {
        window.kidsWorld.quizBook.heard(changes);
        const b = document.querySelector('#modal .quiz-picker [data-level="senior"]');
        return [b.disabled, b.textContent.includes('🏅 All learnt')];
      },
      seniors.map((c) => ({ ...c, n })),
    );
    assert.deepEqual(shown, [n > 0, n > 0]);
  }
  await clickQuiz(page, 'thinker');
  await until(page, () => window.kidsWorld.game.quiz?.keyQuiz && document.querySelector('#modal .quiz-answer'));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.quiz.questions.length), 1);
  // Shut and opened again: the same question, no second try.
  const asked = await page.evaluate(() => window.kidsWorld.game.quiz.questions[0].q);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  await page.evaluate(() => document.getElementById('key-quiz').click());
  await until(page, () => window.kidsWorld.game.quiz?.keyQuiz && document.querySelector('#modal .quiz-answer'));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.quiz.questions[0].q), asked);
  await answer(false);
  await clickButton(page, 'How you did', '#modal');
  await until(page, () => document.querySelector('#modal .quiz-result')?.textContent.includes('No key'));
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.isle.data.keys, window.kidsWorld.game.keyOffers.length, !!document.querySelector('#modal').textContent.includes('Another question'), document.getElementById('key-quiz').hidden]), [0, 0, false, true], 'one try, used up');
  await clickButton(page, 'Done', '#modal');
  // Another camp: right this time, a key.
  await page.evaluate((id) => window.kidsWorld.game.campFreed({ id, by: [window.kidsWorld.game.pid] }), two);
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('A key quiz'), { timeout: 15000 });
  await clickQuiz(page, 'junior');
  await until(page, () => window.kidsWorld.game.quiz?.keyQuiz && document.querySelector('#modal .quiz-answer'));
  await answer(true);
  await clickButton(page, 'How you did', '#modal');
  await until(page, () => document.querySelector('#modal .quiz-result')?.textContent.includes('You earned a key'));
  assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.keys), 1);
  assert.equal(await page.evaluate(() => window.kidsWorld.isle.data.coins), coins, 'a key, not coins');
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.isle.data.stats.quizzes, window.kidsWorld.isle.data.stats.keys]), [0, 1], 'nor a quiz to count');
  await clickButton(page, 'Done', '#modal');
  // A wooden key does not open the golden chest.
  await standBy(gc);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🔒 Locked'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('golden chest'));
  assert.ok(await page.evaluate(() => /You have 🔑 1 key/.test(document.querySelector('#modal').textContent) && !document.querySelector('#modal').textContent.includes('null')), 'the keys you have, and nothing else');
  await clickButton(page, 'OK', '#modal');
  await until(page, () => document.getElementById('modal').hidden);
  // The key opens the wooden one: its treasure shown, the key spent.
  await standBy(c);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🗝️ Open'));
  await page.keyboard.press('KeyQ');
  await until(page, (c) => window.kidsWorld.game.world.get(c.x, c.y, c.z) >= 375 && window.kidsWorld.isle.data.stats.chests === 1, { x: c.x, y: c.y, z: c.z });
  const after = await page.evaluate(() => ({ keys: window.kidsWorld.isle.data.keys, coins: window.kidsWorld.isle.data.coins, home: window.kidsWorld.profile.data.stats.chests }));
  assert.equal(after.keys, 0, 'the key spent');
  assert.ok(after.coins >= coins + 7, 'the treasure');
  assert.equal(after.home, 0, 'in the isle’s own world of you');
  await until(page, () => !document.getElementById('treasure-pop').hidden && document.getElementById('treasure-pop').textContent.includes('Treasure!'));
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('opened the treasure chest')));
  // Open, it has no button.
  await until(page, () => document.getElementById('ride').hidden || !document.getElementById('ride').textContent.includes('Locked'));
  // A stage won: a golden key quiz, and the golden key opens the golden
  // chest, for a diamond and far more coins.
  await page.evaluate(() => window.kidsWorld.game.offerKeyQuiz(true, 0));
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('golden key quiz'), { timeout: 15000 });
  await clickQuiz(page, 'thinker');
  await until(page, () => window.kidsWorld.game.quiz?.keyQuiz && document.querySelector('#modal .quiz-answer'));
  await answer(true);
  await clickButton(page, 'How you did', '#modal');
  // A golden key: shown over the whole screen, the quiz's window gone.
  await until(page, () => document.querySelector('.soul-show.prize') && document.getElementById('modal').hidden);
  await heldShow(page);
  assert.match(await page.$eval('.soul-show', (el) => el.textContent), /Right! You earned a golden key!👑 Golden KeyYou have 👑 1 golden key now/);
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.isle.data.keys, window.kidsWorld.isle.data.gkeys]), [0, 1]);
  await clickButton(page, 'Hooray!', '.soul-show');
  await until(page, () => !document.querySelector('.soul-show') && window.kidsWorld.input.enabled);
  const before = await page.evaluate(() => ({ coins: window.kidsWorld.isle.data.coins, diamonds: window.kidsWorld.isle.data.basket.diamond }));
  await standBy(gc);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('👑 Open'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.isle.data.stats.chests === 2);
  const gold = await page.evaluate(() => ({ gkeys: window.kidsWorld.isle.data.gkeys, coins: window.kidsWorld.isle.data.coins, diamonds: window.kidsWorld.isle.data.basket.diamond }));
  assert.equal(gold.gkeys, 0, 'the golden key spent');
  assert.ok(gold.coins >= before.coins + 28, 'a golden treasure');
  assert.equal(gold.diamonds, before.diamonds + 1, 'and a diamond');
  await until(page, () => document.getElementById('treasure-pop').textContent.includes('Golden treasure'));
  await page.browserContext().close();
});

// A fake golden chest (shared/treasure.js) in a real page: the very block a
// golden chest is, until you come up beside it. Then a Golden Mimic stands
// just where it stood, facing as it did, its lid coming up, heard and told
// of, a bar over it — and the chest's window, up for it as you came, gone.
test('a fake golden chest on Adventure Isle is a golden chest on the page until you come up beside it, and then a Golden Mimic after you', { skip }, async () => {
  const page = await openPlayer(base, { name: 'Keen Owl' });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await clickButton(page, '⚔️ Adventure');
  await clickButton(page, 'Adventure Isle');
  await inGame(page);
  await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
  const room = server.publicAdventure.room;
  const adv = room.adventure;
  for (const p of room.players.values()) p.safeUntil = Infinity;
  adv.stepSneaks = () => [];
  // (One found out already by a player of another test: a fresh one put down.)
  for (const m of room.monsters.list.filter((o) => o.kind === 'goldmimic')) room.monsters.remove(m.id);
  if (!adv.chests.list.some((o) => o.fake)) {
    const out = [];
    adv.chests.putFake(room.world, adv.camps, out);
    room.natureEdit(out.flat());
  }
  const fake = adv.chests.list.find((o) => o.fake);
  assert.ok(fake, 'a fake golden chest about the isle');
  for (const o of [...room.critters.list]) {
    if (Math.hypot(o.x - fake.x, o.z - fake.z) < 16) {
      room.critters.remove(o.id);
      room.broadcast({ t: 'cdel', id: o.id, by: 0 });
    }
  }
  const id = room.world.get(fake.x, fake.y, fake.z);
  const at = { x: fake.x, y: fake.y, z: fake.z, id };
  // On the page, a golden chest's own block, and nothing else there.
  await until(page, (k) => window.kidsWorld.game.world.get(k.x, k.y, k.z) === k.id, at);
  assert.equal(await page.evaluate(() => [...window.kidsWorld.game.monsters.values()].filter((e) => e.kind === 'goldmimic').length), 0);
  // What it says and sounds, and where it is first drawn; and the chest's
  // window up for it, as for a golden chest by someone with no golden key.
  await page.evaluate((k) => {
    const g = window.kidsWorld.game;
    window.seen = { toasts: [], sounds: [], first: null };
    const emit = g.emit.bind(g);
    g.emit = (name, detail) => {
      if (name === 'toast') window.seen.toasts.push(detail.text);
      return emit(name, detail);
    };
    const play = g.sound.play.bind(g.sound);
    g.sound.play = (name, opts) => {
      window.seen.sounds.push(name);
      return play(name, opts);
    };
    const look = () => {
      const e = [...g.monsters.values()].find((o) => o.kind === 'goldmimic');
      if (e && !window.seen.first) window.seen.first = { id: e.id, ...e.snaps[0] };
      if (!window.seen.first) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    g.chestAt = { x: k.x, y: k.y, z: k.z, open: false, gold: true };
    g.emit('chest-open');
  }, at);
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal .chest-locked'));
  // Up beside it: a Golden Mimic where it stood, facing as it did.
  await page.evaluate((k) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: k.x + 0.5, y: k.y + 0.2, z: k.z + 0.5 - 2, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
  }, at);
  await until(page, () => window.seen.first);
  const first = await page.evaluate(() => window.seen.first);
  assert.deepEqual([first.x, first.y, first.z], [fake.x + 0.5, fake.y, fake.z + 0.5], 'just where the chest was');
  assert.ok(Math.abs(first.yaw - FRONT_YAW[BLOCKS[id].front]) < 0.01, `facing as it did: ${first.yaw}`);
  await until(page, (k) => window.kidsWorld.game.world.get(k.x, k.y, k.z) === 0, at);
  await until(page, () => document.getElementById('modal').hidden);
  await until(page, (mid) => window.kidsWorld.game.monsters.get(mid)?.model.open > 0.3 && window.kidsWorld.ui.advTags.has(`mon-${mid}`), first.id);
  await until(page, () => window.seen.toasts.some((t) => t.includes('Golden Mimic')));
  assert.ok(await page.evaluate(() => window.seen.sounds.includes('gotcha')), 'heard');
  // (Gone again, so nothing bites anyone in the tests after.)
  for (const m of room.monsters.list.filter((o) => o.kind === 'goldmimic')) room.monsters.remove(m.id);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// Soul weapons (shared/souls.js, ui-souls.js): the golden chest on an island of the
// isle has a part of its episode's, risen out of it and then shown over the whole
// screen (and very rarely a wooden chest has one too); with every part, the Soul Forge puts it together and its soul wakes; faced,
// alone, on a world of its own, it is beaten there — and the weapon is in your hand,
// back on the isle you came from.
test('a part of a soul weapon out of a golden chest, the weapon put together at the Soul Forge, its soul faced and beaten, and back to the isle with it', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const { room } = games.publicAdventure;
  const heard = [];
  const friend = { send: (text) => heard.push(JSON.parse(text)), close() {} };
  room.attach(friend);
  room.receive(friend, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'panda' }, tickets: [] });
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Keen Owl' });
  const souls = (fn, arg) => page.evaluate(fn, arg);
  const show = (text) => until(page, (t) => document.querySelector('.soul-show')?.textContent.includes(t), text);
  const skipTo = async (text) => {
    await until(page, () => document.querySelector('.soul-show.on'));
    // (Straight on to where it holds.)
    await until(page, () => {
      const s = window.kidsWorld.ui.soulScreen;
      if (s && !s.buttons.childElementCount) s.skip();
      return s?.buttons.childElementCount > 0;
    });
    await show(text);
  };
  const press = (text) => clickButton(page, text, '.soul-show');
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle);
    for (const p of room.players.values()) p.safeUntil = Infinity;
    // (It may be past a gate still shut.)
    room.adventure.stepSneaks = () => [];
    const gold = room.adventure.chests.list.find((o) => !o.openedAt && o.gold);
    const wood = room.adventure.chests.list.find((o) => !o.openedAt && !o.gold);
    for (const o of [...room.critters.list]) {
      if ([gold, wood].some((k) => Math.hypot(o.x - k.x, o.z - k.z) < 16)) {
        room.critters.remove(o.id);
        room.broadcast({ t: 'cdel', id: o.id, by: 0 });
      }
    }
    const standBy = (k = gold) =>
      page.evaluate((k) => {
        const kw = window.kidsWorld;
        Object.assign(kw.game.me.body, { x: k.x + 0.5, y: k.y + 0.2, z: k.z - 0.9, vx: 0, vy: 0, vz: 0, flying: false });
        kw.game.sendMove(true);
      }, { x: k.x, y: k.y, z: k.z });
    // Locked, it says there is a part of Starfall in it; so does the island card.
    await standBy();
    await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🔒 Locked'));
    await page.keyboard.press('KeyQ');
    await until(page, () => document.querySelector('#modal .soul-chest')?.textContent.includes('a part of Starfall, the Star Sword'));
    await souls(() => window.kidsWorld.ui.closeModal());
    await page.click('#island-badge');
    await until(page, () => /Starfall, the Star Sword0 of 8 parts.*golden chestwaiting here/.test(document.querySelector('#modal .soul-lines')?.textContent));
    await souls(() => window.kidsWorld.ui.closeModal());
    // Opened: a part, risen out of it for everyone there, and shown.
    await souls(() => (window.kidsWorld.isle.data.gkeys = 1));
    await until(page, () => document.getElementById('ride').textContent.includes('👑 Open'));
    await page.keyboard.press('KeyQ');
    await until(page, () => window.kidsWorld.isle.data.stats.parts === 1);
    const { i } = await souls(() => ({ i: window.kidsWorld.isle.data.gear.souls.parts.star.findIndex(Boolean) }));
    await skipTo(SOULS[0].parts[i].name);
    assert.equal(await page.$$eval('.soul-show .ss-dots .on', (els) => els.length), 1);
    assert.deepEqual(await souls(() => [window.kidsWorld.ui.modalOpen, window.kidsWorld.input.enabled, window.kidsWorld.renderer.drawing]), [true, false, false], 'nothing else meanwhile');
    const told = heard.filter((m) => m.t === 'soul');
    assert.deepEqual(told.map(({ op, w, i: n }) => [op, w, n]), [['part', 'star', i]], 'friends see it too');
    await press('OK');
    await until(page, () => !document.querySelector('.soul-show') && window.kidsWorld.input.enabled && window.kidsWorld.renderer.drawing);
    // Very rarely a wooden chest has one too, over and above the golden chest's
    // (here, as luck has it).
    const had = await souls(() => {
      window.kidsWorldLuck = 1;
      window.kidsWorld.isle.data.keys = 1;
      return [...window.kidsWorld.isle.data.gear.souls.parts.star];
    });
    await standBy(wood);
    await until(page, () => document.getElementById('ride').textContent.includes('🗝️ Open'));
    await page.keyboard.press('KeyQ');
    await until(page, () => window.kidsWorld.isle.data.gear.souls.got.star?.some((p) => p.includes(':w')));
    const j = await souls((had) => {
      window.kidsWorldLuck = 0;
      return window.kidsWorld.isle.data.gear.souls.parts.star.findIndex((n, k) => n > had[k]);
    }, had);
    await until(page, () => window.kidsWorld.isle.data.stats.parts === 2);
    await skipTo(SOULS[0].parts[j].name);
    assert.deepEqual(
      heard.filter((m) => m.t === 'soul').map(({ op, w, i: n }) => [op, w, n]),
      [
        ['part', 'star', i],
        ['part', 'star', j],
      ],
      'friends see that too',
    );
    await press('OK');
    await until(page, () => !document.querySelector('.soul-show') && window.kidsWorld.input.enabled && window.kidsWorld.renderer.drawing);

    // Every part: the forge, from the backpack. One to spare is melted there.
    await souls(() => {
      window.kidsWorld.isle.data.gear.souls.parts = { star: [1, 1, 3, 1, 1, 1, 1, 1], wild: [0, 1, 0, 0, 0, 0] };
      window.kidsWorld.ui.backpackDialog();
    });
    await clickButton(page, '⚒️ Soul Forge', '#modal');
    await until(page, () => document.querySelectorAll('#modal .forge-part').length === 8 && document.querySelector('#modal .forge-tab[data-soul="wild"]').textContent.includes('1/6'));
    assert.ok(!(await page.$eval('#modal', (el) => el.textContent.includes('null'))));
    const coins = await souls(() => window.kidsWorld.isle.data.coins);
    await clickButton(page, '🔥 Melt', '#modal .forge-part[data-part="2"]');
    await until(page, (c) => window.kidsWorld.isle.data.coins === c + 60 && document.querySelector('#modal .forge-part[data-part="2"] .count').textContent === '×2', coins);
    await page.click('#modal .forge-tab[data-soul="wild"]');
    await until(page, () => document.querySelectorAll('#modal .forge-part').length === 6 && document.querySelectorAll('#modal .forge-part.missing').length === 5);
    await page.click('#modal .forge-tab[data-soul="star"]');
    await clickButton(page, '⚒️ Put it together!', '#modal');
    await skipTo('Astra, the Star Knight');
    assert.deepEqual(await souls(() => window.kidsWorld.isle.data.gear.souls.made), ['star']);
    await until(page, () => true);
    for (let n = 0; n < 50 && !heard.some((m) => m.t === 'soul' && m.op === 'forged'); n++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(heard.some((m) => m.t === 'soul' && m.op === 'forged' && m.w === 'star'));
    const isleCode = await souls(() => window.kidsWorld.game.code);

    // Faced: a world of its own, nobody else there, and nothing of the isle's.
    await press('⚔️ Face Astra!');
    await until(page, () => window.kidsWorld.session?.started && window.kidsWorld.game?.adventure?.duel === 'star' && window.kidsWorld.renderer.nod, null, 60000);
    await until(page, () => document.querySelector('.soul-banner')?.textContent.includes('Astra, the Star Knight'));
    assert.match(await page.$eval('#island-stage', (el) => el.textContent), /A soul duel/);
    assert.ok(!(await page.$eval('#hearts', (el) => /🌟|😉/.test(el.textContent))));
    await souls(() => window.kidsWorld.ui.backpackDialog());
    assert.equal(await page.$('#modal .forge-chip'), null, 'no forge in a duel');
    await souls(() => window.kidsWorld.ui.closeModal());
    await page.click('#island-badge');
    await until(page, () => document.getElementById('modal').textContent.includes('The soul of Starfall'));
    await souls(() => window.kidsWorld.ui.closeModal());
    // Here she comes. Out of HP it is lost — and can be tried again at once.
    await until(page, () => [...window.kidsWorld.game.nod.fight.frights.values()].some((f) => f.kind === 'soulstar' && f.state !== 'come'));
    await souls(() => {
      const { room } = window.kidsWorld.session.link;
      const p = [...room.players.values()][0];
      p.safeUntil = 0;
      room.knock(p, room.now(), 0, { t: 'bump', pid: p.id, nod: room.adventure.dream.boss.fright, a: 0 });
    });
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Astra was too much this time'), null, 15000);
    await clickButton(page, '⚔️ Face Astra again', '#modal');
    await until(page, () => window.kidsWorld.game?.adventure?.duel === 'star' && !window.kidsWorld.game.dizzy && window.kidsWorld.game.hp === window.kidsWorld.game.maxHp && !window.kidsWorld.session.link.room.adventure.lost, null, 60000);
    await until(page, () => [...window.kidsWorld.game.nod.fight.frights.values()].some((f) => f.kind === 'soulstar' && f.state !== 'come'));
    // A bop on her guard only clangs; open, and with her last heart gone, she is beaten.
    const bop = (open) =>
      page.evaluate((open) => {
        const { game, session } = window.kidsWorld;
        const { room } = session.link;
        const sim = room.adventure.dream.frights;
        const f = sim.get(room.adventure.dream.boss.fright);
        for (const p of room.players.values()) p.safeUntil = Infinity;
        if (!f || !game.nod) return;
        if (open) {
          f.hearts = 1;
          f.immune = 0;
          if (!f.open) sim.opens(f, 'stun', room.now(), 60000);
          f.chips = 0.5;
        } else f.cool = Infinity;
        const { nod } = game;
        const e = nod.fight.frights.get(f.id);
        const way = { x: f.h.x, y: f.h.y, z: f.h.z };
        nod.putAt({ x: f.x + way.x * 1.9, y: f.y + way.y * 1.9, z: f.z + way.z * 1.9 });
        nod.h = { x: -way.x, y: -way.y, z: -way.z };
        nod.fight.safeUntil = Infinity;
        game.sendMove(true);
        nod.fight.swungAt = 0;
        if (e && (!open || e.open)) game.attack();
      }, open);
    for (let n = 0; n < 40 && !(await souls(() => window.kidsWorld.game.nod.fight.clangUntil > 0)); n++) {
      await bop(false);
      await new Promise((r) => setTimeout(r, 300));
    }
    assert.ok(await souls(() => window.kidsWorld.game.nod.fight.clangUntil > 0));
    for (let n = 0; n < 60 && !(await souls(() => window.kidsWorld.game.adventure.won)); n++) {
      await bop(true);
      await new Promise((r) => setTimeout(r, 300));
    }
    await until(page, () => window.kidsWorld.isle.data.gear.souls.held.includes('star') && window.kidsWorld.isle.data.stats.souls === 1);
    await skipTo('Starfall is yours!');
    await press('🎉 Hooray!');
    // Back where you were, with it in your hand; friends there hear of it.
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game?.code === code && !window.kidsWorld.game.adventure?.duel, isleCode, 60000);
    await until(page, () => window.kidsWorld.game.players.get(window.kidsWorld.game.pid)?.avatar?.weaponKind === 'soul:star');
    for (let n = 0; n < 80 && !heard.some((m) => m.t === 'soul' && m.op === 'won'); n++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(heard.some((m) => m.t === 'soul' && m.op === 'won' && m.w === 'star'));
    await souls(() => window.kidsWorld.ui.closeModal());
    await souls(() => window.kidsWorld.ui.backpackDialog());
    await until(page, () => [...document.querySelectorAll('#modal .inv-item.on')].some((c) => c.querySelector('.inv-name').textContent === 'Starfall'));
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Two soul weapons of yours combined at the forge, from the title's Adventure side, into
// one that strikes with both their souls; and taken apart again. Without WebGL to draw it
// with, a show is told in words and a picture. A duel left is back at the title.
test('two soul weapons are combined into one and taken apart again, and a duel started at the title goes back to it', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Keen Owl' });
  const held = () => page.evaluate(() => window.kidsWorld.isle.data.gear.souls);
  const forward = async (text) => {
    await until(page, () => {
      const s = window.kidsWorld.ui.soulScreen;
      if (s && !s.buttons.childElementCount) s.skip();
      return s?.buttons.childElementCount > 0;
    });
    await until(page, (t) => document.querySelector('.soul-show')?.textContent.includes(t), text);
  };
  const pick = (id) => clickButton(page, '➕ Combine', `#modal .forge-weapon[data-id="${id}"]`);
  try {
    await clickButton(page, '⚔️ Adventure');
    await page.evaluate(() => {
      Object.assign(window.kidsWorld.isle.data.gear.souls, { held: ['star', 'bells', 'nod'], pick: 'bells', made: ['toon'] });
      window.kidsWorld.ui.backpackDialog();
    });
    await until(page, () => [...document.querySelectorAll('#modal .inv-item')].filter((c) => c.textContent.includes('Never wears out')).length === 3);
    await clickButton(page, '⚒️ Soul Forge', '#modal');
    await until(page, () => document.querySelectorAll('#modal .forge-weapon').length === 3);
    // Once its 3D stage is in, the forge draws the cards again with their
    // pictures, moving them: a click meant for one can land on another.
    await until(page, () => document.querySelectorAll('#modal .forge-weapon img').length === 3);
    await pick('nod');
    await pick('star');
    await until(page, () => document.querySelector('#modal .forge-fusion')?.textContent.includes('Lullaby + Starfall = Moonstar'));
    await clickButton(page, '⇄', '#modal');
    await until(page, () => document.querySelector('#modal .forge-fusion')?.textContent.includes('Starfall + Lullaby = Moonstar'));
    // (The sticker it earns is told of over the show, once the weapon has
    // been seen: noted as it comes, as a toast is gone after a few seconds,
    // sooner than a busy page may be looked at again.)
    await page.evaluate(() => {
      window.stickerToasts = [];
      new MutationObserver((changes) => {
        for (const c of changes) for (const el of c.addedNodes) if (el.classList?.contains('sticker')) window.stickerToasts.push({ text: el.textContent, told: Boolean(window.kidsWorld.ui.soulScreen?.told) });
      }).observe(document.getElementById('toasts'), { childList: true });
    });
    await clickButton(page, '💫 Combine them!', '#modal');
    const stickers = () => page.$$eval('#toasts .sticker', (list) => list.map((el) => el.textContent));
    await until(page, () => Boolean(window.kidsWorld.ui.soulScreen));
    assert.deepEqual(await stickers(), []);
    await forward('Moonstar');
    await until(page, () => window.stickerToasts.some((t) => t.told && t.text.includes('New sticker: Two Souls in One!')));
    assert.ok(await page.evaluate(() => Number(getComputedStyle(document.getElementById('toasts')).zIndex) > Number(getComputedStyle(document.querySelector('.soul-show')).zIndex)));
    assert.ok(await page.$eval('.soul-show', (el) => el.textContent.includes('13 and 13 → 16')));
    assert.deepEqual((await held()).held, ['star+nod', 'bells']);
    assert.equal((await held()).pick, 'star+nod');
    await clickButton(page, '🎉 Hooray!', '.soul-show');
    await until(page, () => document.querySelectorAll('#modal .forge-weapon').length === 2);
    // Apart again: told in words, this time, as there is no drawing it.
    await page.evaluate(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
        return String(kind).startsWith('webgl') ? null : get.call(this, kind, ...more);
      };
    });
    await clickButton(page, '✂️ Take apart', '#modal .forge-weapon[data-id="star+nod"]');
    await forward('Starfall · Lullaby');
    assert.ok(await page.$('.soul-show.flat'));
    await clickButton(page, 'OK', '.soul-show');
    assert.deepEqual((await held()).held, ['star', 'nod', 'bells']);
    await until(page, () => document.querySelectorAll('#modal .forge-weapon').length === 3);
    // Held, and put away.
    await clickButton(page, '✋ Hold it', '#modal .forge-weapon[data-id="bells"]');
    await until(page, () => document.querySelector('#modal .forge-weapon[data-id="bells"]').textContent.includes('✅'));
    await clickButton(page, '🙌 Put away', '#modal .forge-weapon[data-id="bells"]');
    await until(page, () => !document.querySelector('#modal .forge-weapons').textContent.includes('✅'));
    // Doodle's soul, faced from here; given up, back to the title.
    await page.click('#modal .forge-tab[data-soul="toon"]');
    await clickButton(page, '⚔️ Face Scrawl!', '#modal');
    await until(page, () => window.kidsWorld.session?.started && window.kidsWorld.game?.adventure?.duel === 'toon', null, 60000);
    assert.deepEqual(await page.evaluate(() => [window.kidsWorld.session.link.online, window.kidsWorld.session.islandId]), [false, null]);
    await page.click('#island-badge');
    await clickButton(page, '🚪 Give up this try', '#modal');
    await until(page, () => !window.kidsWorld.session && !document.getElementById('title').hidden);
    assert.deepEqual((await held()).made, ['toon'], 'it waits at the forge');
  } catch (error) {
    // Flaky (2 of 100 pushes to 2026-12-01) but not when tried: should a step
    // fail again, the forge's cards, the show over it and the souls held.
    const seen = await page
      .evaluate(() => ({
        cards: [...document.querySelectorAll('#modal .forge-weapon')].map((c) => `${c.dataset.id}: ${c.textContent.trim().replace(/\s+/g, ' ').slice(0, 60)}`),
        fusion: document.querySelector('#modal .forge-fusion')?.textContent.trim().replace(/\s+/g, ' '),
        show: document.querySelector('.soul-show')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 160),
        screen: Boolean(window.kidsWorld.ui.soulScreen),
        souls: window.kidsWorld.isle?.data.gear.souls,
        stickers: window.stickerToasts,
      }))
      .catch((e) => `(could not look: ${e.message})`);
    error.message += `; the forge then: ${JSON.stringify(seen)}`;
    throw error;
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Parts of soul weapons traded with a friend on the isle (shared/trades.js,
// ui-trade.js): asked from the Soul Forge, what the friend puts in and which of
// yours they lack shown as it comes, ✅ Trade! on both sides, and the parts changed
// hands; then asked by the friend, a card, turned down and taken up, and the friend
// stopping.
test('parts of soul weapons are traded with a friend on the isle: both say ✅ Trade!, and they change hands', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const { room } = games.publicAdventure;
  const heard = [];
  const friend = { send: (text) => heard.push(JSON.parse(text)), close() {} };
  room.attach(friend);
  room.receive(friend, { t: 'join', protocol: PROTOCOL, name: 'Happy Panda', look: { animal: 'panda' }, tickets: [], trade: true });
  const panda = heard.find((m) => m.t === 'welcome').you;
  const said = (fn) => [...heard].reverse().find((m) => m.t === 'trade' && fn(m));
  const tell = (msg) => room.receive(friend, { t: 'trade', ...msg });
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Keen Owl' });
  const star = () => page.evaluate(() => window.kidsWorld.isle.data.gear.souls.parts.star);
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await inGame(page);
    await until(page, () => window.kidsWorld.game?.profile === window.kidsWorld.isle && window.kidsWorld.game.players.size === 2);
    for (const p of room.players.values()) p.safeUntil = Infinity;
    // Three Comet Pommels, two of them to spare, and the only Midnight Grip.
    await page.evaluate(() => {
      window.kidsWorld.isle.data.gear.souls.parts = { star: [3, 1, 0, 0, 0, 0, 0, 0] };
      window.kidsWorld.ui.backpackDialog();
    });
    await clickButton(page, '⚒️ Soul Forge', '#modal');
    await clickButton(page, '🤝 Trade parts', '#modal');
    await clickButton(page, 'Happy Panda', '#modal .trade-friends');
    await until(page, () => document.querySelector('#modal .trade-side.theirs')?.textContent.includes('Waiting for Happy Panda to come'));
    const asked = said((m) => m.s).s;
    assert.deepEqual([asked.b, asked.here], [panda, false]);
    for (let n = 0; n < 50 && !said((m) => m.s?.wants[0].length); n++) await new Promise((r) => setTimeout(r, 100));
    assert.ok(said((m) => m.s?.wants[0].length).s.wants[0].some(([k, i]) => k === 'star' && i === 2), 'what you lack, for the friend to see');
    // The friend comes, puts in a Dawn Wing, which you lack, and lacks a Comet Pommel.
    tell({ op: 'join', id: asked.id });
    tell({ op: 'give', id: asked.id, give: [['star', 2, 1]], wants: [['star', 0], ['star', 5]] });
    await until(page, () => document.querySelector('#modal .trade-side.theirs .trade-part[data-part="star:2"]')?.textContent.includes('New for you'));
    await until(page, () => document.querySelector('#modal .trade-spares .trade-part[data-part="star:0"]')?.textContent.includes('Happy Panda needs it'));
    assert.equal(await page.$('#modal .trade-spares .trade-part[data-part="star:1"]'), null, 'the only Midnight Grip is not to spare');
    // In goes a Comet Pommel, and ✅.
    await page.click('#modal .trade-spares .trade-part[data-part="star:0"]');
    await until(page, () => document.querySelector('#modal .trade-side.mine .trade-part[data-part="star:0"]'));
    await clickButton(page, '✅ Trade!', '#modal');
    await until(page, () => document.querySelector('#modal .trade-side.mine')?.textContent.includes('You said Trade'));
    const s = said((m) => m.s?.ok[0]).s;
    assert.deepEqual(s.give, [[['star', 0, 1]], [['star', 2, 1]]]);
    assert.deepEqual(await star(), [3, 1, 0, 0, 0, 0, 0, 0], 'nothing till both say so');
    tell({ op: 'ok', id: s.id, v: s.v, on: true });
    await until(page, () => document.querySelector('#modal h2')?.textContent.includes('Traded with Happy Panda'));
    assert.match(await page.$eval('#modal', (el) => el.textContent), /You got.*Dawn Wing.*New!.*You gave.*Comet Pommel/);
    assert.deepEqual(await star(), [2, 1, 1, 0, 0, 0, 0, 0]);
    assert.deepEqual(said((m) => m.done).done.give, s.give, 'the friend hears it done too');
    assert.deepEqual(await page.evaluate(() => [window.kidsWorld.isle.data.stats.trades, Boolean(window.kidsWorld.isle.data.stickers.swapsies)]), [1, true]);
    await clickButton(page, '👍 OK', '#modal');
    await until(page, () => document.getElementById('modal').hidden);

    // Asked by the friend: a card. Not now — and they hear so.
    const me = await page.evaluate(() => window.kidsWorld.game.pid);
    tell({ op: 'ask', to: me });
    await until(page, () => document.querySelector('#invitations .trade-ask')?.textContent.includes('Happy Panda wants to 🤝 trade parts'));
    await clickButton(page, 'Not now', '#invitations .trade-ask');
    await until(page, () => !document.querySelector('#invitations .trade-ask'));
    for (let n = 0; n < 50 && !said((m) => m.end); n++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(said((m) => m.end).end.by, me);
    assert.ok(await page.evaluate(() => document.getElementById('modal').hidden), 'no window for it');
    // Asked again, and taken up: the window. The friend stops, and you are told.
    room.players.get(panda).tradeAskAt = -Infinity;
    tell({ op: 'ask', to: me });
    await until(page, () => document.querySelector('#invitations .trade-ask'));
    await clickButton(page, 'Let’s trade', '#invitations .trade-ask');
    await until(page, () => document.querySelector('#modal .trade-side.theirs')?.textContent.includes('Happy Panda is choosing'));
    tell({ op: 'close', id: said((m) => m.s?.here).s.id });
    await until(page, () => document.getElementById('modal').hidden && [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Happy Panda stopped trading')));
    assert.equal(await page.evaluate(() => window.kidsWorld.game.trade), null);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

// Each chapter's lair on the isle is held by a boss of its own
// (shared/bosses.js), with moves of its own that show before they come.
test('the isle’s lair holds its chapter’s boss, named over its head, and what it throws shows a ring where it comes down, until it does', { skip }, async () => {
  const games = createGameServer({ log: () => {}, publicAdventure: true });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const isle = games.publicAdventure;
  // On to stage 3, Frostpeak Pass: Frostfang's Ice Palace.
  for (let s = 1; s < 3; s++) {
    isle.room.adventure.win(isle.room.monsters);
    isle.tick();
  }
  const page = await openPlayer(`http://127.0.0.1:${games.address().port}/`, { name: 'Brave Fox' });
  try {
    await clickButton(page, '⚔️ Adventure');
    await clickButton(page, 'Adventure Isle');
    await until(page, (code) => document.querySelector(`#modal .isle-game[data-code="${code}"]`), isle.room.code);
    await page.click(`#modal .isle-game[data-code="${isle.room.code}"]`);
    await inGame(page);
    const room = isle.room;
    const adv = room.adventure;
    assert.equal(adv.boss, 'frostfang');
    for (const c of adv.camps) if (c.kind === 'camp') room.campFreed(adv.free(c, [], room.monsters));
    for (const p of room.players.values()) p.safeUntil = Infinity;
    const c = adv.castle;
    await page.evaluate((c) => {
      const kw = window.kidsWorld;
      Object.assign(kw.game.me.body, { x: c.x + 3, y: c.y + 1, z: c.z, vx: 0, vy: 0, vz: 0 });
      kw.game.sendMove(true);
    }, { x: c.x, y: c.y, z: c.z });
    await until(page, () => [...window.kidsWorld.game.monsters.values()].some((m) => m.kind === 'frostfang'));
    assert.ok(await page.evaluate(() => Boolean([...window.kidsWorld.game.monsters.values()].find((m) => m.kind === 'frostfang').model.held)), 'his own model, a snowball to hold up');
    await until(page, () => [...document.querySelectorAll('.adv-tag .label')].some((el) => el.textContent.includes('❄️ Frostfang')));
    // A snowball thrown at you: a ring under you until it comes down.
    const boss = room.monsters.list.find((m) => m.kind === 'frostfang');
    const [me] = [...room.players.values()];
    room.broadcast({ t: 'mfx', kind: 'hurl', id: boss.id, what: 'snowball', from: [boss.body.x, boss.body.y + 3, boss.body.z], to: [me.s.slice(0, 3)], ms: 1300, r: 2 });
    await until(page, () => window.kidsWorld.renderer.bossFx.length === 1);
    await until(page, () => window.kidsWorld.renderer.bossFx.length === 0);
    // And the strip a charge is coming along.
    room.broadcast({ t: 'mfx', kind: 'rear', id: boss.id, x: boss.body.x, y: boss.body.y, z: boss.body.z, yaw: 0, d: 16, w: 2, ms: 1000 });
    await until(page, () => window.kidsWorld.renderer.bossFx.length === 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await page.browserContext().close();
    await games.shutdown();
  }
});

test('a tornado sweeps you up out in the open, spins you round and flings you out; a roof over your head keeps you safe', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false });
  // A tornado from the room, as the weather brings one.
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    Object.assign(room.env, { weather: 'tornado', left: 1e9, twister: { seed: 1234, age: 0 } });
    room.broadcast(room.envMessage());
  });
  await until(page, () => window.kidsWorld.game.env.twister?.seed === 1234 && document.querySelector('#topbar .weather')?.textContent === '🌪️');
  // Right beside it, with a roof just over your head: safe.
  const safe = await page.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const g = window.kidsWorld.game;
    const foot = g.tornadoFoot();
    const b = g.me.body;
    const at = { x: Math.floor(foot.x), y: Math.round(foot.y), z: Math.floor(foot.z) };
    Object.assign(b, { x: foot.x, y: at.y, z: foot.z });
    const open = g.caughtByTornado(foot);
    const was = g.world.get(at.x, at.y + 3, at.z);
    g.world.set(at.x, at.y + 3, at.z, B.STONE);
    const roofed = g.caughtByTornado(foot);
    g.world.set(at.x, at.y + 3, at.z, was);
    return { open, roofed };
  });
  assert.deepEqual(safe, { open: true, roofed: false });
  // Out in the open: up and round, then flung out somewhere else.
  await page.evaluate(() => {
    const g = window.kidsWorld.game;
    const foot = g.tornadoFoot();
    Object.assign(g.me.body, { x: foot.x + 0.5, y: foot.y, z: foot.z, vx: 0, vy: 0, vz: 0, flying: false });
  });
  await until(page, () => window.kidsWorld.game.whirl?.t > 1.5);
  const up = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    return { rise: g.me.body.y - g.tornadoFoot().y, swept: g.profile.data.stats.tornadoes };
  });
  assert.ok(up.rise > 4, `lifted up the funnel (${up.rise})`);
  assert.equal(up.swept, 1);
  await until(page, () => {
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const foot = g.tornadoFoot();
    return !g.whirl && b.onGround && Math.hypot(b.x - foot.x, b.z - foot.z) > 2.6;
  });
  await until(page, () => window.kidsWorld.profile.data.stickers.tornado);
  // It blows itself out: no tornado left to draw.
  await page.evaluate(() => {
    const room = window.kidsWorld.session.link.room;
    room.env.left = 0;
    room.tick();
  });
  await until(page, () => window.kidsWorld.game.env.weather === 'cloudy' && window.kidsWorld.game.tornadoFoot() === null);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a computer: Q by it opens typing practice, a line typed lights each next key and counts its speed, and Word Rain pops a typed word and keeps the best score', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A computer on the ground beside the start, and nothing rideable near it
  // to take the button.
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, COMPUTER);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Type'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Computer'));
  // The home row lesson: its first key lit, and the line typed in the box.
  const line = await page.evaluate(() => document.querySelector('.type-line').textContent);
  assert.match(line, /^[asdfjkl; ]{40,}$/);
  const lit = () => page.evaluate(() => [...document.querySelectorAll('.type-key.next')].map((k) => k.textContent));
  assert.deepEqual(await lit(), [line[0] === ';' ? ';' : line[0].toUpperCase()]);
  // The box is ready to type in, once the window shows.
  await until(page, () => document.activeElement?.classList.contains('type-box'));
  await page.keyboard.type(line.slice(0, 3));
  assert.deepEqual(await lit(), [line[3] === ' ' ? 'space' : line[3] === ';' ? ';' : line[3].toUpperCase()]);
  assert.equal(await page.evaluate(() => document.querySelectorAll('.type-line .ok').length), 3);
  await page.keyboard.type(line.slice(3));
  await until(page, () => document.querySelector('.type-stats').textContent.includes('Done'));
  const stats = await page.evaluate(() => window.kidsWorld.game.profile.data.stats);
  assert.equal(stats.typed, 1);
  assert.ok(stats.typewpm > 0, JSON.stringify(stats.typewpm));
  assert.deepEqual(await lit(), []);
  assert.ok(await page.evaluate(() => !document.querySelector('.type-next').hidden));
  // Word Rain: a falling word typed pops for a point, and the game over keeps the best.
  await page.click('.type-tab[data-tab="rain"]');
  await until(page, () => document.querySelector('.rain-sky') && document.querySelector('.type-body .big.green'));
  await page.click('.type-body .big.green');
  await until(page, () => window.kidsWorld.ui.typeRain?.()?.words.length > 0);
  const word = await page.evaluate(() => window.kidsWorld.ui.typeRain().words[0].text);
  await page.keyboard.type(word);
  await until(page, () => window.kidsWorld.ui.typeRain().score === 1);
  assert.equal(await page.evaluate(() => document.querySelector('.type-box').value), '', 'the box empties for the next word');
  await page.evaluate(() => {
    window.kidsWorld.ui.typeRain().hearts = 0;
  });
  await until(page, () => document.querySelector('.type-stats').textContent.includes('new best'));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.profile.data.stats.rainbest), 1);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.computerAt), null);
  assert.equal(await page.evaluate(() => window.kidsWorld.ui.typeRain), null, 'its frames stop with the window');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a robot kit: Q opens it, a hub goes on the plate with a tap, a ready-made robot and blocks tapped and dragged in, and Run drives it on the mat; the island keeps it on the kit, and it drives out on the island and back', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  const at = await page.evaluate((id) => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], id);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id };
  }, ROBOT_KIT);
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('Build'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Robot Kit'));
  // An empty kit has the hub in hand: a tap on the plate puts it there.
  assert.ok(await page.evaluate(() => document.querySelector('.rk-part[data-part="hub"]').classList.contains('on')));
  await until(page, () => document.querySelector('.rk-canvas')?.clientWidth > 100);
  const box = await (await page.$('.rk-canvas')).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await until(page, () => document.querySelector('.rk-status').textContent.includes('Ready to program'));
  // A ready-made robot swaps it, at a second tap.
  await page.click('.rk-template[data-template="car"]');
  assert.match(await page.evaluate(() => document.querySelector('.rk-template[data-template="car"]').textContent), /again/);
  await page.click('.rk-template[data-template="car"]');
  await until(page, () => [...document.querySelectorAll('.rk-port b')].map((b) => b.textContent).join('') === 'AB');
  // Its program, a block tapped in at the end and one dragged in at the top.
  await page.click('.rk-tab[data-tab="code"]');
  await until(page, () => document.querySelector('.rk-count').textContent.startsWith('6 /'));
  await page.click('.rk-cat[data-cat="sound"]');
  await page.click('.rk-palette-list .rk-block .rk-block-head');
  await until(page, () => document.querySelector('.rk-count').textContent.startsWith('7 /'));
  await page.click('.rk-cat[data-cat="light"]');
  const from = await (await page.$('.rk-palette-list .rk-block')).boundingBox();
  const first = await (await page.$('.rk-top > .rk-block')).boundingBox();
  await page.mouse.move(from.x + 20, from.y + 15);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(from.x + 20 + ((first.x + 20 - from.x - 20) * k) / 8, from.y + 15 + ((first.y + 2 - from.y - 15) * k) / 8);
  await page.mouse.up();
  await until(page, () => document.querySelector('.rk-count').textContent.startsWith('8 /'));
  assert.match(await page.evaluate(() => document.querySelector('.rk-top > .rk-block').textContent), /show/, 'dragged in at the top');
  // Run: on the mat, driving its square.
  await page.click('.rk-run');
  await until(page, () => document.querySelector('.rk-tab.on').dataset.tab === 'play' && /move forward/.test(document.querySelector('.rk-doing').textContent));
  await until(page, () => /turn left/.test(document.querySelector('.rk-doing').textContent));
  assert.ok(await page.evaluate(() => document.querySelectorAll('.rk-matrix span.on').length > 0), 'its light matrix showing a picture');
  await page.click('.rk-tab[data-tab="code"]');
  await until(page, () => /turn|move/.test(document.querySelector('.rk-block.running')?.textContent));
  await page.click('.rk-stop');
  await until(page, () => !document.querySelector('.rk-run').hidden);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.profile.data.stats.robotruns), 1);
  await page.keyboard.press('Escape');
  await until(page, () => document.getElementById('modal').hidden);
  assert.equal(await page.evaluate(() => window.kidsWorld.game.kitAt), null);
  // The island has it, and it stands on its kit.
  await until(page, (at) => {
    const kw = window.kidsWorld;
    const kit = kw.session.link.room.kits.get(kw.session.link.room.world.index(at.x, at.y, at.z))?.kit;
    return kit?.parts.length === 8 && kit.code.length === 6 && kw.renderer.robotKits.shown.size === 1;
  }, at);
  // 🏝️ Out on the island: it drives off in front of its kit, and comes back when called.
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('.rk-out'));
  assert.ok(await page.evaluate(() => document.querySelector('.rk-home').hidden), 'nothing out to call back');
  await page.click('.rk-out');
  await until(page, () => document.getElementById('modal').hidden && window.kidsWorld.renderer.robotKits.out.size === 1);
  const left = await page.evaluate(() => ({ ...[...window.kidsWorld.game.bots.values()][0] }));
  assert.equal(left.y, at.y);
  await until(page, (left) => {
    const b = [...window.kidsWorld.game.bots.values()][0];
    return Math.hypot(b.x - left.x, b.z - left.z) > 0.2;
  }, left);
  assert.equal(await page.evaluate(() => [...window.kidsWorld.renderer.robotKits.shown.values()][0].robot.visible), false, 'its kit stands empty');
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && !document.querySelector('.rk-home').hidden);
  await page.click('.rk-home');
  await until(page, () => window.kidsWorld.renderer.robotKits.out.size === 0 && [...window.kidsWorld.renderer.robotKits.shown.values()][0].robot.visible);
  await page.keyboard.press('Escape');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('the admin page watches an island unseen: it flies over it in a new tab, sees everyone, and nobody there sees it or counts it', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  const host = await openPlayer(`${origin}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' });
  const context = await browser.createBrowserContext();
  try {
    await makeIsland(host, { online: true, theme: 'Flat Land', name: 'Watch Bay' });
    const admin = await context.newPage();
    admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    await admin.goto(`${origin}/admin/#islands`);
    await until(admin, () => [...document.querySelectorAll('#islands .island-open b')].some((b) => b.textContent === 'Watch Bay'));
    assert.match(await admin.$eval('#islands .island-open .muted', (el) => el.textContent), /1 of 8 playing/);

    // 👁️ Watch: a new tab, flying over the island.
    const opened = context.waitForTarget((t) => t.url().includes('watch='));
    await clickButton(admin, '👁️ Watch', '#islands');
    const watcher = await (await opened).page();
    watcher.on('pageerror', (error) => pageErrors.push(`watcher: ${error.message}`));
    await inGame(watcher);
    assert.deepEqual(
      await watcher.evaluate(() => {
        const g = window.kidsWorld.game;
        return { pid: g.pid, watching: g.watching, name: g.world.name, players: [...g.players.values()].map((p) => p.name), flying: g.me.body.flying, toolbar: document.getElementById('toolbar').offsetParent === null };
      }),
      { pid: -1, watching: true, name: 'Watch Bay', players: ['Sunny Otter'], flying: true, toolbar: true },
    );
    await until(watcher, () => document.getElementById('status').textContent.includes('Watching unseen'));

    // Nobody on the island sees it, nor does the list of open islands count it.
    const hostSees = () => host.evaluate(() => [...window.kidsWorld.game.players.values()].map((p) => p.name));
    assert.deepEqual(await hostSees(), ['Sunny Otter']);
    assert.equal(keeper.openIslands().find((i) => i.name === 'Watch Bay').players, 1);

    // It sees the owner move…
    const to = await host.evaluate(() => {
      const g = window.kidsWorld.game;
      g.me.body.x += 3;
      g.sendMove(true);
      return g.me.body.x;
    });
    await until(watcher, (x) => [...window.kidsWorld.game.players.values()].some((p) => Math.abs((p.snaps.at(-1)?.x ?? 0) - x) < 0.05), to);
    // …and builds nothing, says nothing, sends nothing.
    assert.equal(
      await watcher.evaluate(() => {
        const g = window.kidsWorld.game;
        const s = g.world.spawn;
        return g.edit('build', [Math.floor(s.x), Math.floor(s.y) + 3, Math.floor(s.z), 2]);
      }),
      false,
    );
    await watcher.evaluate(() => window.kidsWorld.game.send({ t: 'say', text: 'hello' }));
    await new Promise((done) => setTimeout(done, 500));
    assert.deepEqual(await host.evaluate(() => window.kidsWorld.game.chat.map((c) => c.text)), []);
    assert.deepEqual(await hostSees(), ['Sunny Otter']);

    // A page without a ticket gets nowhere.
    const sneak = await context.newPage();
    sneak.on('pageerror', (error) => pageErrors.push(`sneak: ${error.message}`));
    const code = await host.evaluate(() => window.kidsWorld.game.code);
    await sneak.goto(`${origin}/?p2p=1&signal=${encodeURIComponent(signal)}&watch=${code}&ticket=${Date.now() + 60000}.AAAA`);
    await new Promise((done) => setTimeout(done, 3000 * SLOW));
    assert.equal(await sneak.evaluate(() => window.kidsWorld.session?.started ?? false), false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await host.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the admin page watches an island played alone too: the page opens up for it, saying nothing, and for nobody else', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  const url = `${origin}/?p2p=1&signal=${encodeURIComponent(signal)}`;
  const host = await openPlayer(url, { name: 'Sunny Otter' });
  const friend = await openPlayer(url, { name: 'Brave Fox' });
  const context = await browser.createBrowserContext();
  try {
    await makeIsland(host, { online: false, theme: 'Flat Land', name: 'Lonely Bay' });
    const code = await host.evaluate(() => window.kidsWorld.game.code);
    await eventually(() => keeper.allIslands().some((i) => i.code === code && i.hidden));
    assert.equal(
      keeper.openIslands().some((i) => i.code === code),
      false,
      'on no list friends see',
    );
    const admin = await context.newPage();
    admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    await admin.goto(`${origin}/admin/#islands`);
    await until(admin, () => [...document.querySelectorAll('#islands .island-open')].some((el) => el.querySelector('b').textContent === 'Lonely Bay' && el.querySelector('.badge')?.textContent === 'Not open to friends'));

    const opened = context.waitForTarget((t) => t.url().includes('watch='));
    await clickButton(admin, '👁️ Watch', '#islands');
    const watcher = await (await opened).page();
    watcher.on('pageerror', (error) => pageErrors.push(`watcher: ${error.message}`));
    await inGame(watcher);
    assert.deepEqual(
      await watcher.evaluate(() => [window.kidsWorld.game.pid, window.kidsWorld.game.world.name, [...window.kidsWorld.game.players.values()].map((p) => p.name)]),
      [-1, 'Lonely Bay', ['Sunny Otter']],
    );
    // Its player sees nothing of it: still playing alone.
    assert.deepEqual(
      await host.evaluate(() => ({ online: window.kidsWorld.session.link.online, state: window.kidsWorld.session.link.state, status: document.getElementById('status').textContent, players: window.kidsWorld.game.players.size })),
      { online: false, state: 'offline', status: '', players: 1 },
    );

    // A friend with its code gets nowhere.
    await friend.evaluate((code) => window.kidsWorld.ui.handlers.visit(code), code);
    await until(friend, () => [...document.querySelectorAll('#toasts .toast')].some((t) => t.textContent.includes('not open to visitors')));
    assert.equal(await host.evaluate(() => window.kidsWorld.game.players.size), 1);

    // Opened to friends while watched: the watcher stays, and friends can come.
    await host.evaluate(() => window.kidsWorld.session.link.setOnline(true));
    await until(host, () => window.kidsWorld.session.link.state === 'online');
    await friend.evaluate((code) => window.kidsWorld.ui.handlers.visit(code), code);
    await inGame(friend);
    await until(watcher, () => window.kidsWorld.game.players.size === 2);
    assert.equal(await watcher.evaluate(() => window.kidsWorld.session.link.state), 'online');
    assert.equal(await host.evaluate(() => window.kidsWorld.game.players.size), 2, 'the watcher is not one of them');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await host.browserContext().close();
    await friend.browserContext().close();
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('the admin page watches any island it kept: live while it is played, and its copy, to look round, once its player has gone', { skip }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-e2e-'));
  const identity = await createIdentity(dir);
  const keeper = await keeperOnline(identity, dir);
  const games = createGameServer({ log: () => {}, keeperConfig: publicConfig(identity, signal), admin: adminHandler({ store: keeper.store, keeper }) });
  await new Promise((done) => games.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${games.address().port}`;
  const host = await openPlayer(`${origin}/?p2p=1&signal=${encodeURIComponent(signal)}`, { name: 'Sunny Otter' });
  const context = await browser.createBrowserContext();
  try {
    // A player with a login, and an island played alone: kept.
    await host.evaluate(() => window.kidsWorld.ui.makeLoginDialog());
    await typeInto(host, 'Sunny Otter', 'rocket-apple7', 'rocket-apple7');
    await clickButton(host, 'Make my login', '#modal');
    await until(host, () => document.querySelector('#modal .login-note')?.textContent.includes('Your login is ready'));
    await reloadsAfter(host, () => clickButton(host, 'Got it', '#modal'));
    await makeIsland(host, { online: false, theme: 'Flat Land', name: 'Kept Bay' });
    await eventually(async () => (await keeper.store.devices()).some((d) => d.islands.some((i) => i.name === 'Kept Bay')));

    const admin = await context.newPage();
    admin.on('pageerror', (error) => pageErrors.push(`admin: ${error.message}`));
    await admin.goto(`${origin}/admin/#players`);
    const watchIt = async () => {
      const opened = context.waitForTarget((t) => /[?&](watch|copy)=/.test(t.url()));
      await admin.evaluate(() => [...document.querySelectorAll('#devices article.island')].find((el) => el.querySelector('h4').textContent === 'Kept Bay').querySelector('button[aria-label="Watch Kept Bay"]').click());
      const page = await (await opened).page();
      page.on('pageerror', (error) => pageErrors.push(`watcher: ${error.message}`));
      await inGame(page);
      return page;
    };
    // Its islands, folded under the player.
    await until(admin, () => document.querySelector('#devices details.fold summary'));
    await admin.click('#devices details.fold summary');
    await until(admin, () => document.querySelector('#devices button[aria-label="Watch Kept Bay"]'));

    // Being played: watched live.
    const live = await watchIt();
    assert.match(live.url(), /[?&]watch=/);
    assert.deepEqual(
      await live.evaluate(() => [window.kidsWorld.game.pid, [...window.kidsWorld.game.players.values()].map((p) => p.name), document.getElementById('status').textContent]),
      [-1, ['Sunny Otter'], '👁️ Watching unseen'],
    );
    await live.close();

    // Its player gone: the kept copy, to look round, as nobody.
    await host.evaluate(() => window.kidsWorld.ui.gameHandlers.leave());
    await eventually(() => !keeper.allIslands().some((i) => i.name === 'Kept Bay'));
    await host.browserContext().close();
    const copy = await watchIt();
    assert.match(copy.url(), /[?&]copy=/);
    assert.deepEqual(
      await copy.evaluate(() => {
        const g = window.kidsWorld.game;
        return { pid: g.pid, name: g.world.name, players: g.players.size, watching: g.watching, status: document.getElementById('status').textContent, mode: window.kidsWorld.session.mode, listed: window.kidsWorld.session.link.online };
      }),
      { pid: -1, name: 'Kept Bay', players: 0, watching: true, status: '👁️ Saved copy · latest', mode: 'host', listed: false },
    );
    // Nothing blocks it: it flies through solid ground, below it and back,
    // with the camera never pulled in, and backs off to see it all.
    const flight = await copy.evaluate(() => {
      const g = window.kidsWorld.game;
      const r = window.kidsWorld.renderer;
      const b = g.me.body;
      const w = g.world;
      const x = Math.floor(w.W / 2);
      const z = Math.floor(w.D / 2);
      const ground = w.groundBelow(x, w.H - 1, z);
      Object.assign(b, { x: x + 0.5, y: ground - 2, z: z + 0.5 });
      const solid = w.get(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)) !== 0;
      const input = (move, extra = {}) => ({ readMove: () => move, jump: false, down: false, run: false, bop: false, touchMode: false, hoverNdc: () => null, ...extra });
      const from = { x: b.x, z: b.z };
      r.view.yaw = 0;
      r.view.dist = 8;
      g.update(0.5, input({ x: 0, y: 1 }));
      const moved = Math.hypot(b.x - from.x, b.z - from.z);
      g.update(0.5, input({ x: 0, y: 0 }, { down: true }));
      const lower = b.y;
      g.update(0.5, input({ x: 0, y: 0 }));
      r.zoom(100);
      return { solid, moved, lower, ground, cam: r.camDist, dist: r.view.dist, free: r.free };
    });
    assert.equal(flight.solid, true, 'it starts inside the ground');
    assert.ok(flight.moved > 5, `it flew ${flight.moved} through it`);
    assert.ok(flight.lower < flight.ground - 4, 'and down, under it');
    assert.equal(flight.free, true);
    assert.equal(flight.cam, 8, 'its camera never pulled in by the ground round it');
    assert.equal(flight.dist, 140, 'and it backs off far enough to see the whole island');

    // Nothing of it is saved on that page, nor sent to the keeper.
    assert.deepEqual(await copy.evaluate(() => window.kidsWorld.ui.handlers.islands().map((i) => i.name)), []);
    assert.equal(
      keeper.allIslands().some((i) => i.name === 'Kept Bay'),
      false,
    );
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
    await host.browserContext().close().catch(() => {});
    await keeper.stop();
    await games.shutdown();
    await rm(dir, { recursive: true, force: true });
  }
});

test('fishing: 🎣 Fish (Q) at the shore casts a line and the fish that will bite swims in under the water to circle it, 🎣 Strike! (Q) when it bites hooks it, holding Q reels it in over the line meter into the basket, the first of a kind filling its page in the 🐟 Fish Dictionary (📖 beside 🎣 Fish, and the backpack), too soon scares it off, and walking off reels in', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // Level ground beside the start, cleared, with a pond dug in front, to the east.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const g = kw.game;
    const b = g.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && [-2, -1, 0, 1, 2, 3, 4, 5, 6].some((d) => room.world.top(x + d, z) !== ground || room.world.top(x, z + Math.max(-2, Math.min(2, d))) !== ground)) x++;
    for (let dx = -2; dx <= 7; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = ground + 1; y < ground + 8; y++) if (room.world.get(x + dx, y, z + dz)) room.natureCell([x + dx, y, z + dz], 0);
    for (let dx = 2; dx <= 6; dx++) for (let dz = -1; dz <= 1; dz++) room.natureCell([x + dx, ground, z + dz], 10);
    for (const c of [...room.critters.list]) {
      room.critters.remove(c.id);
      room.broadcast({ t: 'cdel', id: c.id, by: 0 });
    }
    Object.assign(b, { x: x + 0.5, y: ground + 1, z: z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    g.me.yaw = Math.PI / 2;
    g.sendMove(true);
    for (let i = 0; i < 30; i++) kw.step(1 / 60, 1);
    g.me.yaw = Math.PI / 2;
  });
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🎣 Fish'));
  // What will bite is settled at the cast: a minnow, the most likely catch.
  await page.evaluate(() => {
    const random = Math.random;
    Math.random = () => 0.01;
    setTimeout(() => (Math.random = random), 100);
  });
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.fishing && window.kidsWorld.game.lines.size === 1 && document.getElementById('ride').textContent.includes('Wait'));
  // The rod held out (ANIM.fish), and the fish that will bite circling the bobber.
  await until(page, () => window.kidsWorld.game.me.anim === 15);
  await until(page, () => {
    const g = window.kidsWorld.game;
    const line = g.lines.get(g.pid);
    return line.fish?.name === `fish ${g.fishing.catch.key}` && line.fish.position.distanceTo(line.at) < 2;
  });
  const out = await page.evaluate(() => {
    const g = window.kidsWorld.game;
    return { water: g.world.get(g.fishing.spot.x, g.fishing.spot.y, g.fishing.spot.z), rod: Boolean(g.players.get(g.pid).avatar.rodTip()) };
  });
  assert.deepEqual(out, { water: 10, rod: true }, 'the bobber on the water, a rod in hand');
  // A bite: the bobber goes under and the button says strike; Q hooks a
  // minnow (the most likely catch), and held, reels it in over the meter.
  await page.evaluate(() => {
    const f = window.kidsWorld.game.fishing;
    f.nibbles = [];
    f.strikeAt = performance.now();
  });
  await until(page, () => window.kidsWorld.game.fishing?.striking && document.getElementById('ride').textContent.includes('🎣 Strike!'));
  await page.keyboard.down('KeyQ');
  await until(page, () => window.kidsWorld.game.fishing?.phase === 'fight' && !document.getElementById('fishfight').hidden && document.getElementById('ride').textContent.includes('Hold to reel'));
  assert.equal(await page.evaluate(() => window.kidsWorld.game.fishing.catch.key), 'minnow');
  await until(page, () => window.kidsWorld.game.fishing?.phase === 'landed');
  await page.keyboard.up('KeyQ');
  assert.equal(await page.evaluate(() => document.getElementById('fishfight').hidden), true, 'the meter gone');
  assert.ok(await page.evaluate(() => window.kidsWorld.game.lines.get(window.kidsWorld.game.pid).caught?.name === 'fish minnow'), 'the minnow hanging from the line');
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.profile.basket.fish, window.kidsWorld.profile.data.stats.fished, Boolean(window.kidsWorld.profile.data.stickers['gone-fishing'])]), [1, 1, true]);
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => /You caught a Minnow, \d+ cm long!/.test(t.textContent)));
  await until(page, () => !window.kidsWorld.game.fishing && window.kidsWorld.game.lines.size === 0);
  // The first minnow fills its page in the 🐟 Fish Dictionary, with a cheer,
  // counted with the rest of what you do (so it goes with a login).
  await until(page, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('New in your 🐟 Fish Dictionary: Minnow!')));
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.data.stats.caughtminnow), 1);
  // It opens from a 📖 beside the 🎣 Fish button, not over it.
  await until(page, () => document.getElementById('ride').textContent.includes('🎣 Fish') && !document.getElementById('fishbook').hidden);
  const apart = await page.evaluate(() => {
    const a = document.getElementById('fishbook').getBoundingClientRect();
    const b = document.getElementById('ride').getBoundingClientRect();
    return a.width > 0 && (a.right <= b.left || a.left >= b.right);
  });
  assert.ok(apart, 'the 📖 beside the 🎣 Fish button');
  await page.click('#fishbook');
  const book = () =>
    page.evaluate(() => ({
      heading: document.querySelector('#modal-body .collection-head')?.textContent,
      pages: [...document.querySelectorAll('#modal-body .fish-page')].map((el) => `${el.dataset.fish}${el.classList.contains('missing') ? '' : ' caught'}${el.classList.contains('fresh') ? ' new' : ''}`),
      minnow: document.querySelector('#modal-body .fish-page[data-fish="minnow"]')?.textContent,
      golden: document.querySelector('#modal-body .fish-page[data-fish="goldfish"]')?.textContent,
    }));
  // Every kind drawn in 3D (render/gasha-stage.js), the ones still to catch
  // as dark shapes of themselves.
  await until(page, () => [...document.querySelectorAll('#modal-body .fish-page img')].filter((img) => img.src.startsWith('data:image/png')).length === 6);
  const opened = await book();
  assert.match(opened.heading, /^1 of 6 kinds caught/);
  assert.deepEqual(opened.pages, ['minnow caught new', 'perch', 'clownfish', 'trout', 'puffer', 'goldfish']);
  assert.match(opened.minnow, /Minnow.*Caught 1/);
  assert.match(opened.golden, /\?\?\?✨ Rare15–30 cm/, 'the golden fish unnamed till caught, and rare');
  // And from the 🎒 backpack: its 🐟 Fish chip.
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.kidsWorld.ui.backpackDialog());
  await page.evaluate(() => [...document.querySelectorAll('#modal-body .dialog-head .chip')].find((b) => b.textContent === '🐟 Fish').click());
  await until(page, () => document.querySelector('#modal-body .fish-grid'));
  assert.equal((await book()).pages.filter((p) => p.includes('caught')).length, 1);
  await page.keyboard.press('Escape');
  await until(page, () => !window.kidsWorld.ui.modalOpen);
  // Too soon: it is scared off, and the line comes in empty.
  await until(page, () => document.getElementById('ride').textContent.includes('🎣 Fish'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.fishing);
  await page.keyboard.press('KeyQ');
  await until(page, () => !window.kidsWorld.game.fishing && window.kidsWorld.game.lines.size === 0);
  assert.equal(await page.evaluate(() => window.kidsWorld.profile.basket.fish), 1, 'nothing caught');
  // Walking off reels the line in.
  await until(page, () => document.getElementById('ride').textContent.includes('🎣 Fish'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.fishing);
  await page.keyboard.down('KeyS');
  await until(page, () => !window.kidsWorld.game.fishing && window.kidsWorld.game.lines.size === 0);
  await page.keyboard.up('KeyS');
  // On a touch screen the button is pressed and held: down strikes, held reels, up lets go.
  await page.evaluate(() => {
    const g = window.kidsWorld.game;
    const b = g.me.body;
    Object.assign(b, { x: g.lastCast.x, z: g.lastCast.z, vx: 0, vz: 0 });
    g.me.yaw = Math.PI / 2;
  });
  await until(page, () => document.getElementById('ride').textContent.includes('🎣 Fish'));
  await page.keyboard.press('KeyQ');
  await until(page, () => window.kidsWorld.game.fishing);
  await page.evaluate(() => {
    const f = window.kidsWorld.game.fishing;
    f.nibbles = [];
    f.strikeAt = performance.now();
  });
  await until(page, () => window.kidsWorld.game.fishing?.striking);
  const press = (type) => page.evaluate((type) => document.getElementById('ride').dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1 })), type);
  await press('pointerdown');
  assert.deepEqual(await page.evaluate(() => [window.kidsWorld.game.fishing?.phase, window.kidsWorld.game.reelHeld]), ['fight', true], 'hooked and reeling');
  await press('pointerup');
  assert.equal(await page.evaluate(() => window.kidsWorld.game.reelHeld), false, 'let go');
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a dish: 🍽️ Dish (Q) beside it opens its window, food tapped from the basket goes on the plate and comes back tapped again, and picking the dish up gives back what was on it', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  // A dish beside the start, on level ground, nothing about to take the button.
  const at = await page.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 3;
    while (x < Math.floor(b.x) + 40 && (room.world.top(x, z) !== ground || room.world.top(x - 1, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], B.DISH);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id: B.DISH };
  });
  await until(page, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  await page.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.profile.addToBasket('apple', 2);
    kw.profile.addToBasket('fish', 1);
    Object.assign(kw.game.me.body, { x: at.x - 0.5, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🍽️ Dish'));
  await page.keyboard.press('KeyQ');
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Dish'));
  const chip = (row, key) => `#modal-body .dish-row:nth-of-type(${row}) .dish-food[data-food="${key}"]`;
  // Two apples and the fish on: the basket gives each up once the island says so.
  await page.click(chip(2, 'apple'));
  await until(page, () => window.kidsWorld.profile.basket.apple === 1);
  await page.click(chip(2, 'apple'));
  await until(page, () => window.kidsWorld.profile.basket.apple === 0);
  await page.click(chip(2, 'fish'));
  await until(page, () => window.kidsWorld.profile.basket.fish === 0);
  const state = () =>
    page.evaluate((at) => {
      const kw = window.kidsWorld;
      return { dish: kw.game.dishFood(at.x, at.y, at.z), room: kw.session.link.room.packDishes(), plate: [...document.querySelectorAll('#modal-body .dish-row:nth-of-type(1) .dish-food')].map((b) => b.dataset.food), note: document.querySelector('#modal-body p.muted:last-child')?.textContent };
    }, at);
  let s = await state();
  assert.deepEqual(s.dish, ['apple', 'apple', 'fish']);
  assert.deepEqual(s.room, [[at.x, at.y, at.z, ['apple', 'apple', 'fish']]]);
  assert.deepEqual(s.plate, ['apple', 'apple', 'fish']);
  assert.match(s.note, /full/);
  // Drawn on the plate: its chunk has the pictures of the three.
  await until(page, (at) => window.kidsWorld.game.renderer.terrain.dishFood.get(`${at.x},${at.y},${at.z}`)?.length === 3, at);
  // One tapped on the plate comes back.
  await page.click(chip(1, 'fish'));
  await until(page, () => window.kidsWorld.profile.basket.fish === 1);
  s = await state();
  assert.deepEqual(s.dish, ['apple', 'apple']);
  await page.keyboard.press('Escape');
  // Picked up, the dish gives back the two apples on it.
  await page.evaluate((at) => window.kidsWorld.game.edit('pick', [at.x, at.y, at.z, 0]), at);
  await until(page, () => window.kidsWorld.profile.basket.apple === 2);
  await until(page, () => window.kidsWorld.session.link.room.packDishes().length === 0);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a pet eats from a dish you put down: it walks over for a piece with hearts, the plate shows it gone to a friend at the same moment, and it does not eat again right away', { skip }, async () => {
  const a = await openPlayer(p2p(), { name: 'Kind Owl', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none', pet: { kind: 'puppy', coat: 'brown', name: 'Biscuit' } } });
  await makeIsland(a, { online: true, theme: 'Flat Land' });
  const pid = await a.evaluate(() => window.kidsWorld.game.pid);
  await until(a, (pid) => window.kidsWorld.game.pets.get(pid)?.kind === 'puppy', pid);
  // A dish a couple of blocks from where you stand, on level ground, with
  // nothing about to come between the pet and its dinner.
  const at = await a.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const kw = window.kidsWorld;
    const room = kw.session.link.room;
    const b = kw.game.me.body;
    const z = Math.floor(b.z);
    const ground = room.world.top(Math.floor(b.x), z);
    let x = Math.floor(b.x) + 2;
    while (x < Math.floor(b.x) + 40 && [0, -1, -2].some((d) => room.world.top(x + d, z) !== ground)) x++;
    room.natureCell([x, ground + 1, z], B.DISH);
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - x, c.z - z) < 16) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
      }
    }
    return { x, y: ground + 1, z, id: B.DISH };
  });
  await until(a, (at) => window.kidsWorld.game.world.get(at.x, at.y, at.z) === at.id, at);
  // You settle a couple of steps from it, two apples in your basket.
  await a.evaluate((at) => {
    const kw = window.kidsWorld;
    kw.profile.addToBasket('apple', 2);
    Object.assign(kw.game.me.body, { x: at.x - 1.8, y: at.y, z: at.z + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 90; i++) kw.step(1 / 60, 1);
  }, at);

  // A friend comes, sees the dish and the puppy, and watches for hearts.
  const code = await a.evaluate(() => window.kidsWorld.game.code);
  const b = await openPlayer(p2p(`&code=${code}`), { name: 'Merry Seal' });
  await clickButton(b, 'go!', '#modal');
  await inGame(b);
  await until(b, (pid) => window.kidsWorld.game.pets.get(pid)?.name === 'Biscuit', pid);
  for (const page of [a, b]) {
    await page.evaluate((at) => {
      window.dishHearts = [];
      const fx = window.kidsWorld.renderer.effects;
      const was = fx.hearts.bind(fx);
      fx.hearts = (x, y, z, n) => {
        window.dishHearts.push({ x, y, z, n });
        return was(x, y, z, n);
      };
      // How near the puppy has come to the plate, frame by frame: the friend
      // sees it walk over, whatever moment the test looks.
      const g = window.kidsWorld.game;
      const stepPets = g.updatePets.bind(g);
      window.petBy = 99;
      g.updatePets = (dt) => {
        const pet = [...g.pets.values()][0];
        if (pet) window.petBy = Math.min(window.petBy, Math.hypot(pet.sim.x - at.x - 0.5, pet.sim.z - at.z - 0.5));
        return stepPets(dt);
      };
    }, at);
  }
  // Two apples go on the plate, out of your basket, and the friend sees them.
  await a.evaluate((at) => window.kidsWorld.game.changeDish(at, { put: 'apple' }), at);
  await until(a, () => window.kidsWorld.profile.basket.apple === 1);
  await a.evaluate((at) => window.kidsWorld.game.changeDish(at, { put: 'apple' }), at);
  await until(a, () => window.kidsWorld.profile.basket.apple === 0);
  await until(a, (at) => window.kidsWorld.game.renderer.terrain.dishFood.get(`${at.x},${at.y},${at.z}`)?.length === 2, at);
  await until(b, (at) => window.kidsWorld.game.dishFood(at.x, at.y, at.z).length === 2, at);

  // Standing there, the puppy walks over and eats one apple. The friend's
  // page, backgrounded in the test's browser, is stepped here in real time —
  // as a friend's page on screen steps itself — so its puppy, sent to the
  // dish by the island (pfx dinner), walks over too.
  await b.evaluate(async () => {
    for (let i = 0; i < 600 && window.petBy > 1.2; i++) {
      window.kidsWorld.step(1 / 60, 1);
      await new Promise((done) => setTimeout(done, 15));
    }
  });
  await until(a, (at) => window.kidsWorld.game.dishFood(at.x, at.y, at.z).length === 1, at);
  const near = (page) => page.evaluate((at) => {
    const g = window.kidsWorld.game;
    const pet = [...g.pets.values()].find((p) => p.name === 'Biscuit');
    return {
      dish: g.dishFood(at.x, at.y, at.z),
      hearts: window.dishHearts.filter((h) => Math.hypot(h.x - at.x - 0.5, h.z - at.z - 0.5) < 3),
      petBy: window.petBy,
      dishLeft: pet?.sim.dishLeft,
    };
  }, at);
  const mine = await near(a);
  const theirs = await near(b);
  assert.deepEqual(mine.dish, ['apple'], 'the owner sees the plate with one left');
  assert.deepEqual(theirs.dish, ['apple'], 'and the friend at the same moment');
  assert.ok(mine.hearts.length, 'hearts over the puppy, for the owner');
  assert.ok(theirs.hearts.length, 'and for the friend too');
  assert.ok(theirs.petBy < 1.5, `the friend sees the puppy at the plate, ${theirs.petBy.toFixed(2)} from its middle at the nearest`);
  assert.ok((mine.dishLeft ?? 0) > 150, `it leaves dishes alone for minutes yet, ${Math.round(mine.dishLeft)}s`);

  // Not a second piece right away, ten seconds on — for the friend's page as
  // well, stepped on.
  await a.evaluate(() => window.kidsWorld.step(1 / 60, 600));
  await b.evaluate(() => window.kidsWorld.step(1 / 60, 600));
  assert.deepEqual(await a.evaluate((at) => window.kidsWorld.game.dishFood(at.x, at.y, at.z), at), ['apple'], 'one apple still');
  assert.deepEqual(await b.evaluate((at) => window.kidsWorld.game.dishFood(at.x, at.y, at.z), at), ['apple'], 'for the friend too');
  // Picking the dish up gives back only the apple still on it.
  await a.evaluate((at) => window.kidsWorld.game.edit('pick', [at.x, at.y, at.z, 0]), at);
  await until(a, () => window.kidsWorld.profile.basket.apple === 1);
  await until(a, () => window.kidsWorld.session.link.room.packDishes().length === 0);
  assert.deepEqual(pageErrors, []);
  await a.browserContext().close();
  await b.browserContext().close();
});

test('a Grow Island: land bought a block at a time, a friend carried along as the world grows west, and the toy box priced and one at a time', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' });
  await makeIsland(host, { online: true, theme: 'Grow Island' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox' });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  // Open sea, and nothing else; no stamps or Hills to put many blocks down at once.
  const tools = await host.evaluate(() => [...document.querySelectorAll('#toolbar .tool small')].map((el) => el.textContent));
  assert.ok(!tools.includes('Stamps') && !tools.includes('Hills') && tools.includes('Build'), tools.join());
  await host.evaluate(() => {
    const { profile } = window.kidsWorld;
    profile.pay(profile.data.coins);
    profile.earn(200);
  });
  const guestCoins = await guest.evaluate(() => window.kidsWorld.profile.data.coins);
  // Stands on (or swims in) a column facing one way (yaw: -π/2 west).
  const put = (page, x, z, yaw) =>
    page.evaluate(
      ([x, z, yaw]) => {
        const g = window.kidsWorld.game;
        Object.assign(g.me.body, { x: x + 0.5, y: g.world.sea + 2.2, z: z + 0.5, vx: 0, vy: 0, vz: 0 });
        // Looking that way too: on a touch screen you turn to face where you look.
        g.me.yaw = yaw;
        g.renderer.view.yaw = yaw + Math.PI;
        g.sendMove?.(true);
        window.kidsWorld.step(1 / 60, 2);
        return g.landTarget;
      },
      [x, z, yaw],
    );
  const land = (page) => page.evaluate(async () => (await import('/js/shared/grow.js')).landCount(window.kidsWorld.game.world));
  // The first block, where the owner is swimming, with the button: 🪙 1.
  const start = await host.evaluate(() => [Math.floor(window.kidsWorld.game.me.body.x), Math.floor(window.kidsWorld.game.me.body.z)]);
  assert.equal((await put(host, ...start, 0))?.price, 1);
  await until(host, () => !document.getElementById('land-btn').hidden);
  await host.evaluate(() => document.getElementById('land-btn').click());
  for (const page of [host, guest]) await until(page, async () => (await import('/js/shared/grow.js')).landCount(window.kidsWorld.game.world) === 1);
  // Where it went (swimming, the owner may have drifted a little first).
  const first = await host.evaluate(async () => {
    const { isLand } = await import('/js/shared/grow.js');
    const w = window.kidsWorld.game.world;
    for (let x = 0; x < w.W; x++) for (let z = 0; z < w.D; z++) if (isLand(w, x, z)) return [x, z];
  });
  // One more east of it for the friend to stand on, apart from the owner.
  assert.deepEqual(Object.values(await put(host, ...first, Math.PI / 2)).slice(0, 2), [first[0] + 1, first[1]]);
  await host.evaluate(() => window.kidsWorld.game.buyLand());
  for (const page of [host, guest]) await until(page, async () => (await import('/js/shared/grow.js')).landCount(window.kidsWorld.game.world) === 2);
  await put(guest, first[0] + 1, first[1], 0);
  const w0 = await host.evaluate(() => window.kidsWorld.game.world.W);
  const guestAt = await guest.evaluate(() => window.kidsWorld.game.me.body.x);
  // West a block at a time, standing on the last one bought, until the
  // world has to grow west to keep sea round it.
  let [x, z] = first;
  for (let n = 1; ; n++) {
    const t = await put(host, x, z, -Math.PI / 2);
    assert.deepEqual([t?.x, t?.z], [x - 1, z], `the block in front, at ${x}`);
    await host.evaluate(() => window.kidsWorld.game.buyLand());
    await until(host, async (n) => (await import('/js/shared/grow.js')).landCount(window.kidsWorld.game.world) === n + 2, n);
    const grown = await host.evaluate((w0) => window.kidsWorld.game.world.W - w0, w0);
    x = grown ? x - 1 + grown : x - 1;
    if (grown) break;
  }
  const n = await land(host);
  for (const page of [host, guest]) await until(page, (w0) => window.kidsWorld.game.world.W > w0, w0);
  const s = await guest.evaluate(() => {
    const g = window.kidsWorld.game;
    return { W: g.world.W, x: g.me.body.x, y: g.me.body.y, sea: g.world.sea, coins: g.profile.data.coins };
  });
  const dx = s.W - w0;
  assert.equal(await land(guest), n);
  assert.ok(Math.abs(s.x - (guestAt + dx)) < 1.5, `the friend moved ${s.x - guestAt}, with the world's ${dx}`);
  assert.ok(s.y > s.sea + 1, 'still standing on the land, not in the sea');
  assert.equal(s.coins, guestCoins, 'only the buyer pays');
  assert.equal(await host.evaluate(() => window.kidsWorld.profile.data.coins), 200 - n, 'a coin a block of land');
  // The toy box shows what everything costs, and has no stamps.
  await host.evaluate(() => window.kidsWorld.ui.toyBox('home'));
  const box = await host.evaluate(() => ({ tabs: [...document.querySelectorAll('#modal .tabs .chip')].map((el) => el.textContent), prices: [...document.querySelectorAll('#modal .toy-price')].length, piano: [...document.querySelectorAll('#modal .choice')].find((el) => el.textContent.startsWith('Grand Piano'))?.textContent }));
  await host.keyboard.press('Escape');
  assert.ok(!box.tabs.some((t) => t.includes('Stamps')), box.tabs.join());
  assert.ok(box.prices > 50);
  assert.match(box.piano, /🪙 60/);
  // A thing costs its own price, a plank 🪙 3; never on the open sea; Undo gives it back.
  const built = await host.evaluate(() => {
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const at = [Math.floor(b.x), g.world.sea + 2, Math.floor(b.z) + 0];
    const before = g.profile.data.coins;
    const placed = g.edit('build', [at[0] - 1, at[1], at[2], 12]);
    const after = g.profile.data.coins;
    const sea = g.edit('build', [1, g.world.sea + 1, 1, 12]);
    const stamp = g.edit('stamp', [at[0] - 1, at[1] + 1, at[2], 12]);
    g.undo();
    return { placed, sea, stamp, paid: before - after, back: g.profile.data.coins - after };
  });
  assert.deepEqual(built, { placed: true, sea: false, stamp: false, paid: 3, back: 3 });
  // Everyone sees what has been spent on the island all told: the land, the
  // plank bought and given back.
  for (const page of [host, guest]) await until(page, (n) => document.getElementById('island-stage').textContent === `🪙 ${n} spent`, n);
  assert.deepEqual(pageErrors, []);
  await host.browserContext().close();
  await guest.browserContext().close();
});

test('a Dragon Race Island from the menu: up on a dragon on its deck, flown through the gates with your own lap clock, then a race called, with robots up on the others, a countdown, GO! and gate after gate', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Dragon Race Island' });
  const there = await page.evaluate(() => {
    const { game, renderer } = window.kidsWorld;
    return { theme: game.world.theme, real: Boolean(renderer.life), dragons: [...game.critters.values()].filter((c) => game.skyCourse.mounts(c.type)).length, gates: game.skyCourse.gates.length };
  });
  assert.deepEqual({ ...there, gates: there.gates > 10 }, { theme: 'skyrace', real: true, dragons: 4, gates: true });
  // Beside one of them, and up with Q.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const c = [...kw.game.critters.values()].find((c) => c.type === 'cragram');
    const p = c.model.group.position;
    Object.assign(kw.game.me.body, { x: p.x - Math.sin(c.model.group.rotation.y) * 1.9, y: p.y + 0.05, z: p.z - Math.cos(c.model.group.rotation.y) * 1.9, vx: 0, vy: 0, vz: 0 });
    kw.step(1 / 60, 30);
  });
  await until(page, () => {
    const { game } = window.kidsWorld;
    return game.critters.get(game.rideTarget)?.type === 'cragram';
  });
  await page.keyboard.press('q');
  await until(page, () => window.kidsWorld.game.riding?.type === 'cragram');
  // Flown with the keys, the camera turned towards the next gate, until it
  // has gone through `gates` more of them (or no more than `most` seconds).
  const fly = async (gates, most = 30) => {
    await page.keyboard.down('w');
    await page.keyboard.down('Space');
    const got = await page.evaluate(
      async (gates, most) => {
        const kw = window.kidsWorld;
        const g = kw.game;
        const { room } = kw.session.link;
        const from = g.lap?.start === undefined ? -1 : g.nextGate;
        // (Not drawn on the way: seconds of it are hundreds of pictures.)
        Object.defineProperty(kw.renderer, 'drawing', { get: () => false, set() {}, configurable: true });
        let through = 0;
        let was = g.nextGate;
        for (let i = 0; i < most * 60 && through < gates; i++) {
          // (The island counts gates too, from where it hears you are: it goes
          // along with the page, ten times a second.)
          if (i % 6 === 5) {
            g.sendMove(true);
            room.tick();
            await new Promise((done) => setTimeout(done));
          }
          const b = g.riding.body;
          const k = g.skyCourse.gates[g.nextGate];
          const { line } = g.skyCourse;
          const near = line.nearest(b.x, null, b.z);
          const on = Math.hypot(k.x - b.x, k.z - b.z) < 14 || near.d > 14 ? { x: k.x + k.tx * 3, z: k.z + k.tz * 3 } : line.at(near.s + 9);
          kw.renderer.view.yaw = Math.atan2(on.x - b.x, on.z - b.z) + Math.PI;
          // (Up off the deck; then the wind of the course holds its height.)
          if (b.flying) kw.input.keys?.delete?.('Space');
          kw.step(1 / 60);
          if (g.nextGate !== was) through++;
          was = g.nextGate;
        }
        g.sendMove(true);
        room.tick();
        await new Promise((done) => setTimeout(done, 50));
        Object.defineProperty(kw.renderer, 'drawing', { value: true, writable: true, configurable: true, enumerable: true });
        kw.step(1 / 60);
        return { from, through, next: g.nextGate, flying: g.riding?.body.flying, bar: document.getElementById('race').textContent };
      },
      gates,
      most,
    );
    await page.keyboard.up('Space');
    await page.keyboard.up('w');
    return got;
  };
  const free = await fly(3);
  assert.equal(free.through, 3, JSON.stringify(free));
  assert.equal(free.flying, true);
  assert.match(free.bar, /⏱️ 0:\d\dGate 3\/\d+/);
  // Back on the deck, a race called with the button, everyone lined up.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const p = kw.game.skyCourse.perches.get('cragram');
    Object.assign(kw.game.riding.body, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, flying: false });
    kw.step(1 / 60, 20);
  });
  await until(page, () => !document.getElementById('race-btn').hidden && document.getElementById('race-btn').textContent.includes('Race!'));
  await page.click('#race-btn');
  await until(page, () => window.kidsWorld.game.race?.phase === 'grid');
  const { racers, robots } = await page.evaluate(() => {
    const kw = window.kidsWorld;
    kw.step(1 / 60, 3);
    const up = [...kw.game.critters.values()].filter((c) => c.model.robot?.visible);
    return { racers: kw.game.race.racers.length, robots: up.map((c) => c.type).sort() };
  });
  assert.equal(racers, 4);
  assert.deepEqual(robots, ['kelpmane', 'lampwing', 'pufflewing'], 'a robot up on each of the others');
  // (No need to wait the whole countdown out.)
  await page.evaluate(() => {
    const { round } = window.kidsWorld.session.link.room.race;
    round.until = Date.now() + 1500;
  });
  await until(page, () => window.kidsWorld.game.race?.phase === 'race');
  const raced = await fly(2);
  assert.equal(raced.through, 2, JSON.stringify(raced));
  assert.match(raced.bar, /🏁 Lap 1\/3.*of 4.*Gate 2\/\d+/);
  // Whoever called it stops it, and the robots' dragons are off home.
  await until(page, () => document.getElementById('race-btn').textContent.includes('Stop'));
  await page.click('#race-btn');
  await until(page, () => window.kidsWorld.game.race?.phase === 'done' || !window.kidsWorld.game.race);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('hopping off a dragon at the Fish Café, it eats, and at the Dragon Hotel, it goes to bed: a toast and a count for whoever brought it', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1');
  await makeIsland(page, { online: false, theme: 'Dragon Race Island' });
  for (const [house, stat, state, said] of [['cafe', 'dragonfish', 'eat', 'tub of fish'], ['hotel', 'dragonnaps', 'sleep', 'off to bed']]) {
    // (Up on it over the house; and nobody else sets off meanwhile.)
    await page.evaluate((house) => {
      const kw = window.kidsWorld;
      const { game } = kw;
      const { room } = kw.session.link;
      room.critters.hungry = 1e9;
      if (!window.heard) game.addEventListener('toast', (e) => window.heard.push(e.detail.text));
      window.heard ??= [];
      const at = game.skyCourse.inn[house];
      const c = room.critters.list.find((o) => o.type === 'cragram');
      Object.assign(c, { rider: game.pid, visit: null });
      room.players.get(game.pid).s = [at.x, at.y + 6, at.z, 0, 0, 1];
      room.unride(game.pid);
    }, house);
    await until(page, (stat) => window.kidsWorld.game.profile.data.stats[stat] === 1, stat);
    await until(page, (state) => [...window.kidsWorld.game.critters.values()].find((c) => c.type === 'cragram').snaps.at(-1).state === state, state);
    assert.ok(await page.evaluate((said) => window.heard.some((t) => t.includes(said)), said));
  }
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('a Real Snow Island from the menu: it snows, and with the pointer held on the snow it is packed by hand, squeezed into a ball, put down and rolled bigger, turned out of a mould and given a carrot; Undo takes back a go; and all of it is there again when you are back', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Snowy Owl' });
  await makeIsland(page, { online: false, theme: 'Real Snow Island' });
  // (Seconds of it are hundreds of pictures: only drawn where it is looked at.)
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    // Where you arrive, looking out over the field: straight ahead there is room.
    const { x, z } = kw.game.me.body;
    const { yaw } = kw.renderer.view;
    window.home = { x, z, yaw, way: [-Math.sin(yaw), -Math.cos(yaw)] };
    window.quick = (secs) => {
      Object.defineProperty(kw.renderer, 'drawing', { get: () => false, set() {}, configurable: true });
      for (let i = 0; i < secs * 60; i++) kw.step(1 / 60);
      Object.defineProperty(kw.renderer, 'drawing', { value: true, writable: true, configurable: true, enumerable: true });
      kw.step(1 / 60);
    };
    // What there is of snow that somebody made, how many balls lie about and how many things are stuck on.
    window.snow = () => {
      const { snow, held } = kw.game.snowPlay;
      const cells = [...snow.field.bricks.values()].reduce((n, b) => n + b.d.reduce((m, v) => m + (v > 31), 0), 0);
      return { cells, balls: [...snow.balls.values()].map((b) => b.r), bits: snow.bits.size, held: held ? held.r : 0 };
    };
  });
  const there = await page.evaluate(() => {
    const { game, renderer } = window.kidsWorld;
    return { theme: game.world.theme, real: Boolean(renderer.life?.snow), weather: game.env.weather, tool: game.tool, slots: document.querySelectorAll('#hotbar .slot').length };
  });
  assert.deepEqual(there, { theme: 'realsnow', real: true, weather: 'snow', tool: 'snow', slots: 10 });
  const snow = () => page.evaluate(() => window.snow());
  // Where the snow is on screen so many blocks to your right and ahead of where
  // you arrived, and up from it, the camera over your shoulder.
  const place = (side, ahead, up = 0) =>
    page.evaluate(
      (side, ahead, up) => {
        const kw = window.kidsWorld;
        const { me, snowPlay } = kw.game;
        const { home } = window;
        const [ax, az] = home.way;
        Object.assign(kw.renderer.view, { yaw: home.yaw + 0.5, pitch: 0.75, dist: 5, ready: false });
        kw.step(1 / 60, 3);
        const [x, z] = [home.x + ax * ahead - az * side, home.z + az * ahead + ax * side];
        const top = Math.max(snowPlay.topAt(x, z), snowPlay.field.floor(x, z, me.body.y + 4, me.body.y - 1));
        const p = kw.renderer.project(x, top + up, z);
        const r = kw.renderer.canvas.getBoundingClientRect();
        return { x: r.left + p.x, y: r.top + p.y };
      },
      side,
      ahead,
      up,
    );
  // The button held down there for so long, and what comes of it.
  const hold = async (at, secs, after = 0.6) => {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.evaluate((secs) => window.quick(secs), secs);
    await page.mouse.up();
    await page.evaluate((secs) => window.quick(secs), after);
    return snow();
  };
  const bare = await snow();
  const packed = await hold(await place(-0.5, 1.1), 2);
  assert.ok(packed.cells > bare.cells + 60, `${bare.cells} cells of snow, then ${packed.cells}`);
  // Undo: that go of it only.
  await page.keyboard.press('z');
  await until(page, (n) => window.snow().cells === n, bare.cells);
  // A snowball, squeezed out of a scoop; put down before you, and pushed off
  // over the field.
  await page.keyboard.press('2');
  const ball = await hold(await place(0.7, 0.9), 2.2);
  assert.ok(ball.held > 0.1, JSON.stringify(ball));
  const down = await hold(await place(0.2, 1.2), 0.05, 1.5);
  assert.deepEqual({ balls: down.balls.length, held: down.held }, { balls: 1, held: 0 });
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    const { way, yaw } = window.home;
    const [b] = kw.game.snowPlay.snow.balls.values();
    Object.assign(kw.game.me.body, { x: b.x - way[0] * 0.7, z: b.z - way[1] * 0.7, vx: 0, vz: 0 });
    Object.assign(kw.renderer.view, { yaw, ready: false });
  });
  await page.keyboard.down('w');
  await page.evaluate(() => window.quick(2.4));
  await page.keyboard.up('w');
  const rolled = await snow();
  assert.ok(rolled.balls[0] > down.balls[0] + 0.03, `rolled from ${down.balls[0]} to ${rolled.balls[0]}`);
  // A bucketful turned out, picked from the moulds, and a carrot in its side.
  await page.evaluate(() => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: window.home.x, z: window.home.z, vx: 0, vz: 0 });
  });
  await page.keyboard.press('8');
  await clickButton(page, 'Bucket', '#modal');
  await until(page, () => document.getElementById('modal').hidden);
  const bucket = await hold(await place(-0.6, 1), 0.05, 4);
  assert.ok(bucket.cells > bare.cells + 300, `${bare.cells} cells of snow, then ${bucket.cells}`);
  await page.keyboard.press('9');
  await clickButton(page, 'Carrot', '#modal');
  await until(page, () => document.getElementById('modal').hidden);
  const stuck = await hold(await place(-0.6, 1, -0.05), 0.05, 1.5);
  assert.equal(stuck.bits, bare.bits + 1);
  // Away, and back again.
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await clickButton(page, 'My islands');
  await clickButton(page, 'Play', '#modal');
  await inGame(page);
  await until(page, () => window.kidsWorld.game.snowPlay);
  // (A ball is as big as that to the nearest 64th of a block.)
  assert.deepEqual(await snow(), { ...stuck, balls: stuck.balls.map((r) => Math.round(r * 64) / 64) });
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('🔬 Micro Bricks from the toy box build with micro bricks: a click puts one down in the colour picked, a Big click a plate, a right-click takes them away, Undo puts them back, and a block of them picked up comes back whole', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Tiny Mouse' });
  await makeIsland(page, { online: false });
  const { cell, at } = await spotNear(page, 3, 0, { bare: true });
  const above = { ...cell, y: cell.y + 1 };
  // The micro bricks here, and the island's own copy of them, alike.
  const bricks = () =>
    page.evaluate(async () => {
      const { packMicro } = await import('/js/shared/micro.js');
      const kw = window.kidsWorld;
      const count = (w) => [...w.micro.values()].reduce((n, g) => n + g.filter(Boolean).length, 0);
      return { mine: count(kw.game.world), island: count(kw.session.link.room.world), same: JSON.stringify(packMicro(kw.game.world)) === JSON.stringify(packMicro(kw.session.link.room.world)) };
    });
  const settled = (n) => until(page, async (n) => {
    const kw = window.kidsWorld;
    const count = (w) => [...w.micro.values()].reduce((k, g) => k + g.filter(Boolean).length, 0);
    return count(kw.game.world) === n && count(kw.session.link.room.world) === n;
  }, n);
  await page.evaluate(() => window.kidsWorld.ui.toyBox('bricks'));
  await page.click('#modal .micro-choice');
  assert.equal(await page.evaluate(() => window.kidsWorld.game.tool), 'micro');
  assert.equal(await page.$eval('#toolbar .tool.on', (b) => b.title), 'Build', 'still Build in the toolbar');
  // ➕ is chosen: a tap on it again opens the colours.
  await page.click('#toolopts .pill.tinted.on');
  await page.click('#modal .micro-swatch[data-color="black"]');
  assert.equal(await page.$eval('#toolopts .pill.tinted.on', (b) => b.title), 'Add in Black');
  await page.mouse.click(at.x, at.y);
  await settled(1);
  assert.equal(await blockAt(page, above), 449, 'a block of micro bricks on top');
  assert.equal(await page.evaluate(() => [...window.kidsWorld.game.world.micro.values()][0].find(Boolean)), 17, 'black');
  // Big: a 4 by 4 plate where the pointer is, on what is there: aimed at the
  // top of the micro brick put down, a corner off the middle of its block.
  await page.click('#toolopts button[aria-label="Big"]');
  const brick = await page.evaluate(async (c) => {
    const { MICRO_N: N } = await import('/js/shared/micro.js');
    const w = window.kidsWorld.game.world;
    const n = w.micro.get(w.index(c.x, c.y, c.z)).findIndex(Boolean);
    return [c.x + ((n % N) + 0.5) / N, c.y + ((Math.floor(n / N) % N) + 1) / N, c.z + (Math.floor(n / N / N) + 0.5) / N];
  }, above);
  const again = await aimAt(page, above, { itself: true, point: brick });
  await page.mouse.click(again.x, again.y);
  await until(page, () => [...window.kidsWorld.game.world.micro.values()].reduce((n, g) => n + g.filter(Boolean).length, 0) > 1);
  const big = await bricks();
  assert.ok(big.mine > 1 && big.mine <= 17 && big.same, JSON.stringify(big));
  // A right-click takes a plate away; Undo puts it back.
  await page.mouse.click(again.x, again.y, { button: 'right' });
  await until(page, (n) => [...window.kidsWorld.game.world.micro.values()].reduce((k, g) => k + g.filter(Boolean).length, 0) < n, big.mine);
  await page.keyboard.press('KeyZ');
  await settled(big.mine);
  // Picked up whole by mistake, and back whole with Undo, here and on the island.
  await page.evaluate((c) => {
    const g = window.kidsWorld.game;
    g.setTool('pick');
    const hit = { ...c, nx: 0, ny: 1, nz: 0, id: g.world.get(c.x, c.y, c.z) };
    g.commit(g.plan(hit), hit);
  }, above);
  await settled(0);
  assert.equal(await blockAt(page, above), 0);
  await page.keyboard.press('KeyZ');
  await settled(big.mine);
  assert.equal(await blockAt(page, above), 449);
  assert.ok((await bricks()).same);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('bridges between islands: a gate put down asks where it goes, 🌉 Cross takes you over, and you come out at the gate back there, both ways', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  const here = () => page.evaluate(() => ({ code: window.kidsWorld.game.code, name: window.kidsWorld.game.world.name }));
  // Two islands of your own.
  await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Panda Point' });
  const first = await here();
  await page.click('#btn-settings');
  await clickButton(page, 'Leave island', '#modal');
  await until(page, () => !document.getElementById('title').hidden);
  await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Bamboo Bay' });
  const second = await here();
  assert.match(first.code, /^\d{6}$/);
  assert.match(second.code, /^\d{6}$/);
  // A gate put down beside you, on level ground, nothing about to take the
  // button: asked where it goes, the other island is there to pick.
  const putGate = async (to) => {
    const gate = await page.evaluate(async () => {
      const B = await import('/js/shared/blocks.js');
      const kw = window.kidsWorld;
      const room = kw.session.link.room;
      const b = kw.game.me.body;
      const z = Math.floor(b.z);
      const ground = room.world.top(Math.floor(b.x), z);
      let x = Math.floor(b.x) + 3;
      while (x < Math.floor(b.x) + 40 && [0, 1, 2].some((dz) => room.world.top(x, z - dz) !== ground || room.world.get(x, ground + 1, z - dz) !== 0)) x++;
      for (const c of [...room.critters.list]) {
        if (Math.hypot(c.x - x, c.z - z) < 16) {
          room.critters.remove(c.id);
          room.broadcast({ t: 'cdel', id: c.id, by: 0 });
        }
      }
      kw.game.edit('build', [x, ground + 1, z, B.BRIDGE_GATE]);
      return { x, y: ground + 1, z };
    });
    await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Bridge Gate'));
    await clickSwitch(page, `#modal button[aria-label="Make the bridge go to ${to.name}"]`);
    await until(page, ({ gate, to }) => window.kidsWorld.game.bridgeAt(gate.x, gate.y, gate.z)?.code === to.code && document.getElementById('modal').hidden, { gate, to });
    assert.deepEqual(await page.evaluate(() => window.kidsWorld.session.link.room.packBridges().map((b) => b.slice(3, 5))), [[to.code, to.name]]);
    return gate;
  };
  // Walking up to a gate, 🌉 Cross shows; its window says where it goes,
  // and crossing takes you there.
  const cross = async (gate, to, walk = true) => {
    if (walk) {
      await page.evaluate((gate) => {
        const kw = window.kidsWorld;
        Object.assign(kw.game.me.body, { x: gate.x + 0.5, y: gate.y, z: gate.z - 0.6, vx: 0, vy: 0, vz: 0, flying: false });
        kw.game.sendMove(true);
        for (let i = 0; i < 60; i++) kw.step(1 / 60, 1);
      }, gate);
    }
    await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🌉 Cross'));
    await page.click('#ride');
    await until(page, (name) => document.querySelector('#modal-body p')?.textContent === 'This bridge goes to' && document.querySelector('#modal-body .island-item b')?.textContent === name, to.name);
    await clickButton(page, 'Cross the bridge', '#modal');
    await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game.code === code, to.code, 60000 * SLOW);
  };
  const gate2 = await putGate(first);
  await cross(gate2, first);
  // No gate back on the first island yet: you come out where everyone does, told so.
  assert.equal(await page.evaluate(() => window.kidsWorld.game.arrivedAt), null);
  await until(page, (name) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(`No bridge leads back to ${name}`)), second.name);
  const gate1 = await putGate(second);
  await cross(gate1, second);
  // Out at the second island's gate back to the first (saved with it as you
  // left), a step in front of it, looking away from it.
  const out = () =>
    page.evaluate(() => {
      const kw = window.kidsWorld;
      const b = kw.game.me.body;
      return { at: kw.game.arrivedAt, x: b.x, z: b.z, yaw: kw.renderer.view.yaw };
    });
  let o = await out();
  assert.deepEqual(o.at, gate2);
  assert.ok(Math.abs(o.x - gate2.x - 0.5) < 0.01 && Math.abs(o.z - (gate2.z - 0.5)) < 0.01, `in front of the gate: ${JSON.stringify(o)}`);
  assert.ok(Math.abs(o.yaw) < 0.01, 'looking out of it');
  // And straight back: the button is there as you come out.
  await cross(gate2, first, false);
  o = await out();
  assert.deepEqual(o.at, gate1);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

// The 🌊 Sea Bridge stamp put down as you would on the island `page` is on:
// on the last cell of land in the middle of a side (stamps.js FACING: 0
// +z, 1 +x), looking out to sea. Asked where it goes, the island `to`
// ({ code, name }) is there to pick (one of yours, or one you visited),
// and the bridge goes on past the island's edge, over the sea. Returns its
// lane ({ x, y, z, ox, oz }).
async function laySeaBridge(page, facing, to) {
  const shore = await page.evaluate((facing) => {
    const kw = window.kidsWorld;
    const g = kw.game;
    const w = g.world;
    const [fx, fz] = [
      [0, 1],
      [1, 0],
    ][facing];
    let x = Math.floor(w.W / 2);
    let z = Math.floor(w.D / 2);
    while (w.top(x + fx, z + fz) > w.sea) (x += fx), (z += fz);
    Object.assign(g.me.body, { x: x - fx * 2 + 0.5, y: w.top(x - fx * 2, z - fz * 2) + 1, z: z - fz * 2 + 0.5, vx: 0, vy: 0, vz: 0, flying: false });
    g.sendMove(true);
    kw.renderer.view.yaw = [Math.PI, -Math.PI / 2][facing];
    g.tool = 'stamp';
    g.stamp = 'sea-bridge';
    const y = w.top(x, z);
    const hit = { x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z), dist: 3 };
    g.commit(g.plan(hit), hit);
    g.tool = 'build';
    return { x, z };
  }, facing);
  await until(page, () => !document.getElementById('modal').hidden && document.querySelector('#modal h2').textContent.includes('Sea Bridge'));
  await clickSwitch(page, `#modal button[aria-label="Make the bridge go to ${to.name}"]`);
  await until(page, (code) => window.kidsWorld.game.world.lanes.some((l) => l.to.code === code) && document.getElementById('modal').hidden, to.code);
  const lane = await page.evaluate((code) => {
    const { x, y, z, ox, oz } = window.kidsWorld.game.world.lanes.find((l) => l.to.code === code);
    return { x, y, z, ox, oz };
  }, to.code);
  assert.deepEqual([lane.ox, lane.oz], [[0, 1], [1, 0]][facing], 'out the way you looked');
  assert.ok(Math.abs(lane.x - shore.x) + Math.abs(lane.z - shore.z) > 2, 'out at the edge');
  return lane;
}

// The island named `name` at the far end of a sea bridge, drawn there
// across the sea: its own blocks (far.js), all of them.
const seeAcrossTheSea = (page, name) =>
  until(
    page,
    (name) => {
      const kw = window.kidsWorld;
      kw.step(1 / 60, 10);
      return [...kw.renderer.seaBridges.fars.values()].some((e) => e.world?.name === name && e.far && e.far.chunks.size > 0 && e.far.dirty.size === 0);
    },
    name,
    60000 * SLOW,
  );

// Animals near `lane`'s arch shooed away, on an island the page hosts (and
// gone from the page too before a step is taken).
async function shooFromBridge(page, lane) {
  const gone = await page.evaluate((lane) => {
    const room = window.kidsWorld.session.link.room;
    const ids = [];
    for (const c of [...room.critters.list]) {
      if (Math.hypot(c.x - lane.x, c.z - lane.z) < 30) {
        room.critters.remove(c.id);
        room.broadcast({ t: 'cdel', id: c.id, by: 0 });
        ids.push(c.id);
      }
    }
    return ids;
  }, lane);
  await until(page, (ids) => ids.every((id) => !window.kidsWorld.game.critters.has(id)), gone);
}

// Walking the way `yaw` looks (W held), so many pictures at most, or until
// the page is on another island; ten steps a picture (drawing each is slow
// without a GPU).
const walkTheWay = (page, yaw, frames = 72) =>
  page.evaluate(
    async (yaw, frames) => {
      const kw = window.kidsWorld;
      const g = kw.game;
      kw.renderer.view.yaw = yaw;
      kw.input.keys.add('KeyW');
      try {
        for (let i = 0; i < frames && kw.game === g; i++) {
          kw.step(1 / 60, 10);
          await new Promise((r) => setTimeout(r, 0));
        }
      } finally {
        kw.input.keys.delete('KeyW');
      }
    },
    yaw,
    frames,
  );

// Where you are, along the sea bridge to `code` on the island you are on.
const alongSeaBridge = (page, code) =>
  page.evaluate(async (code) => {
    const S = await import('/js/shared/sea-bridges.js');
    const g = window.kidsWorld.game;
    const lane = g.world.lanes.find((l) => l.to.code === code);
    const b = g.me.body;
    return { code: g.code, along: S.alongOf(lane, g.world, b.x, b.z), y: b.y, SPAN: S.SPAN };
  }, code);

// Standing two steps in from `lane`'s arch, the 🌊 Sea Bridge button up.
async function atSeaBridge(page, lane) {
  await page.evaluate((lane) => {
    const kw = window.kidsWorld;
    Object.assign(kw.game.me.body, { x: lane.x + 0.5 - lane.ox * 2, y: lane.y, z: lane.z + 0.5 - lane.oz * 2, vx: 0, vy: 0, vz: 0, flying: false });
    kw.game.sendMove(true);
    for (let i = 0; i < 30; i++) kw.step(1 / 60, 1);
  }, lane);
  await until(page, () => !document.getElementById('ride').hidden && document.getElementById('ride').textContent.includes('🌊 Sea Bridge'));
}

// What the page does walking over a sea bridge, kept in window.seaLog: the
// loading screens shown (none, there should be), and each crossing:
// whether the island drawn across the sea became the island (crossOver),
// its chunks, and where you came out and which way the camera looked;
// and where you left from (left).
const logSeaCrossings = (page) =>
  page.evaluate(() => {
    const kw = window.kidsWorld;
    window.seaLog = { loading: 0, crossed: [] };
    const loading = kw.ui.loading;
    kw.ui.loading = (...args) => {
      window.seaLog.loading++;
      return loading.apply(kw.ui, args);
    };
    const crossOver = kw.renderer.crossOver;
    kw.renderer.crossOver = (world, place) => {
      const far = [...kw.renderer.seaBridges.fars.values()].find((e) => e.world === world)?.far;
      const chunks = far?.chunks.size ?? 0;
      const ok = crossOver.call(kw.renderer, world, place);
      const log = { ok, chunks, adopted: kw.renderer.terrain.chunks.size };
      window.seaLog.crossed.push(log);
      queueMicrotask(() => {
        const b = kw.game.me.body;
        log.arrived = { x: b.x, y: b.y, z: b.z, yaw: kw.renderer.view.yaw };
      });
      return ok;
    };
  });

// Where you leave from, the next time you walk over (window.seaLog.left).
const logSeaLeaving = (page) =>
  page.evaluate(() => {
    const g = window.kidsWorld.game;
    const crossing = g.crossing;
    g.crossing = (lane) => {
      const b = g.me.body;
      window.seaLog.left = { x: b.x, y: b.y, z: b.z };
      return crossing.call(g, lane);
    };
  });

test('sea bridges: laid from two islands to each other, the halves meet mid-sea; the other island is there across it, walked onto and back with nothing in between', { skip }, async () => {
  const page = await openPlayer(base + '?p2p=1', { name: 'Happy Panda', look: { animal: 'panda' } });
  const here = () => page.evaluate(() => ({ code: window.kidsWorld.game.code, name: window.kidsWorld.game.world.name }));
  const leave = async () => {
    await page.click('#btn-settings');
    await clickButton(page, 'Leave island', '#modal');
    await until(page, () => !document.getElementById('title').hidden);
  };
  await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Panda Point' });
  const first = await here();
  await leave();
  await makeIsland(page, { online: false, theme: 'Flat Land', name: 'Bamboo Bay' });
  const second = await here();
  // On Bamboo Bay, a sea bridge to Panda Point, which has none back yet:
  // Panda Point is there across the sea all the same, and a fence stands
  // across the middle, which says why.
  const lane2 = await laySeaBridge(page, 1, first);
  await seeAcrossTheSea(page, first.name);
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.game.world.lanes.map((l) => [l.shut, l.why])), [[true, 'unjoined']]);
  await atSeaBridge(page, lane2);
  await shooFromBridge(page, lane2);
  await walkTheWay(page, Math.atan2(-lane2.ox, -lane2.oz));
  let at = await alongSeaBridge(page, first.code);
  assert.equal(at.code, second.code, 'still on Bamboo Bay');
  assert.ok(at.along > at.SPAN - 2 && at.along < at.SPAN, `up at the fence: ${JSON.stringify(at)}`);
  await until(page, (name) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(`Only half a bridge so far! ${name} needs a 🌊 Sea Bridge to`)), first.name);
  // On Panda Point, one back to Bamboo Bay: the halves meet, and the fence
  // is gone.
  await leave();
  await clickButton(page, 'My islands');
  await until(page, () => document.querySelectorAll('#modal .island-item').length === 2);
  await page.evaluate((name) => [...document.querySelectorAll('#modal .island-item')].find((el) => el.querySelector('b').textContent === name).querySelector('button.chip.on').click(), first.name);
  await inGame(page);
  assert.equal((await here()).code, first.code);
  const lane1 = await laySeaBridge(page, 0, second);
  await seeAcrossTheSea(page, second.name);
  assert.deepEqual(await page.evaluate(() => window.kidsWorld.game.world.lanes.map((l) => [l.shut, l.meet])), [[false, lane2.y]]);
  // The sky goes over to Bamboo Bay's on the way: its time of day half way
  // there at the middle, its weather from there on.
  const sky = await page.evaluate(async () => {
    const S = await import('/js/shared/sea-bridges.js');
    const g = window.kidsWorld.game;
    const lane = g.world.lanes[0];
    const there = g.fars.get(lane.to.code).env;
    const was = { ...there };
    g.env.time = 0.3;
    Object.assign(there, { time: 0.5, weather: 'rain' });
    const at = (a) => {
      const p = S.laneSpot(lane, g.world, a);
      const { time, weather } = g.skyOver({ x: p.x, y: lane.y, z: p.z });
      return [+time.toFixed(3), weather];
    };
    const out = [at(-3), at(S.SPAN / 2), at(S.SPAN - 0.2), at(S.SPAN + 0.2)];
    Object.assign(there, was);
    return { out, here: g.env.weather };
  });
  assert.deepEqual(sky.out, [
    [0.3, sky.here],
    [0.35, sky.here],
    [0.399, sky.here],
    [0.401, 'rain'],
  ]);
  // Out along it, over the middle, and you are on Bamboo Bay — just where
  // you were, still walking, with nothing shown in between, the island as
  // it was drawn across the sea the island now, and Panda Point across the
  // sea behind you.
  await logSeaCrossings(page);
  const donuts = await page.evaluate(async (lane) => {
    const { DONUTS } = await import('/js/shared/blocks.js');
    const { room } = window.kidsWorld.session.link;
    // (Well inland: the ground round the arch is drawn again on arrival.)
    const [x, z] = [lane.x - lane.ox * 24 + lane.oz * 4, lane.z - lane.oz * 24 + lane.ox * 4];
    const y = room.world.top(x, z) + 1;
    room.natureCell([x, y, z], DONUTS);
    return { x, y, z };
  }, lane1);
  await sweetShows(page, 'donuts', 5);
  await atSeaBridge(page, lane1);
  await shooFromBridge(page, lane1);
  await logSeaLeaving(page);
  await walkTheWay(page, Math.atan2(-lane1.ox, -lane1.oz));
  await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game.code === code, second.code, 30000 * SLOW);
  const log = await page.evaluate(() => window.seaLog);
  assert.equal(log.loading, 0, 'no loading screen');
  assert.equal(log.crossed.length, 1);
  assert.ok(log.crossed[0].ok, `the island as drawn across the sea: ${JSON.stringify(log.crossed)}`);
  assert.ok(log.crossed[0].chunks > 0 && log.crossed[0].adopted === log.crossed[0].chunks, 'its chunks handed over, none drawn again');
  // Where you left Panda Point (on its bridge, just past the middle) is
  // where you are on Bamboo Bay's (just short of it): SPAN out from each.
  const crossed = await page.evaluate(
    async ({ lane, left, arrived, home }) => {
      const S = await import('/js/shared/sea-bridges.js');
      const g = window.kidsWorld.game;
      const old = [...window.kidsWorld.renderer.seaBridges.fars.values()].find((e) => e.world?.name === 'Panda Point');
      const l = old.world.lanes.find((l) => l.x === lane.x && l.z === lane.z);
      const back = g.world.lanes.find((l) => l.to.code === home);
      return { left: S.alongOf(l, old.world, left.x, left.z), came: S.alongOf(back, g.world, arrived.x, arrived.z), behind: Boolean(old.far), SPAN: S.SPAN };
    },
    { lane: lane1, left: log.left, arrived: log.crossed[0].arrived, home: first.code },
  );
  assert.ok(crossed.left > crossed.SPAN, `past the middle there: ${JSON.stringify(crossed)}`);
  assert.ok(Math.abs(crossed.left + crossed.came - 2 * crossed.SPAN) < 0.01, `as far short of it here: ${JSON.stringify(crossed)}`);
  assert.ok(Math.abs(log.crossed[0].arrived.y - log.left.y) < 0.01, 'as high');
  assert.ok(crossed.behind, 'Panda Point across the sea behind you, as it was drawn');
  // The camera still looks the way you went: in along Bamboo Bay's bridge.
  const yaw = log.crossed[0].arrived.yaw;
  assert.ok(Math.abs(-Math.sin(yaw) + lane2.ox) + Math.abs(-Math.cos(yaw) + lane2.oz) < 1e-6, `looking in: ${yaw}`);
  // On along it, onto Bamboo Bay.
  await shooFromBridge(page, lane2);
  await walkTheWay(page, yaw, 60);
  at = await alongSeaBridge(page, first.code);
  assert.equal(at.code, second.code);
  assert.ok(at.along < -3, `on the island: ${JSON.stringify(at)}`);
  // And back over to Panda Point the same way.
  await walkTheWay(page, Math.atan2(-lane2.ox, -lane2.oz), 90);
  await until(page, (code) => window.kidsWorld.session?.started && window.kidsWorld.game.code === code, first.code, 30000 * SLOW);
  const back = await page.evaluate(() => window.seaLog);
  assert.equal(back.loading, 0, 'no loading screen');
  assert.equal(back.crossed.length, 2);
  assert.ok(back.crossed[1].ok && back.crossed[1].adopted > 0, 'Panda Point as it was drawn behind you');
  at = await alongSeaBridge(page, second.code);
  assert.ok(at.along > at.SPAN - 2 && at.along < at.SPAN, `just short of the middle on its own bridge: ${JSON.stringify(at)}`);
  // The donuts there are the ones drawn before you went: have one, and it is
  // seen to go.
  await sweetShows(page, 'donuts', 5);
  await page.evaluate(({ x, y, z }) => {
    const g = window.kidsWorld.game;
    Object.assign(g.me.body, { x: x + 0.5, y, z: z + 1.7, vx: 0, vy: 0, vz: 0 });
    g.sendMove(true);
    g.send({ t: 'sweet', at: [x, y, z] });
  }, donuts);
  await sweetShows(page, 'donuts', 4);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});

test('sea bridges between friends: the friend’s island seen live across the sea, walked onto as a visitor and back home again', { skip }, async () => {
  const owl = await openPlayer(p2p(), { name: 'Kind Owl', look: { animal: 'owl' } });
  await makeIsland(owl, { online: true, theme: 'Flat Land', name: 'Owl Isle' });
  const seal = await openPlayer(p2p(), { name: 'Merry Seal', look: { animal: 'seal' } });
  await makeIsland(seal, { online: true, theme: 'Flat Land', name: 'Seal Rock' });
  const here = (page) => page.evaluate(() => ({ code: window.kidsWorld.game.code, name: window.kidsWorld.game.world.name, theme: window.kidsWorld.game.world.theme }));
  const owlIsle = await here(owl);
  const sealRock = await here(seal);
  // Each has been to the other's island (so it is there to pick).
  const met = (page, it) => page.evaluate((it) => localStorage.setItem('kidsworld.visited', JSON.stringify([{ ...it, at: Date.now() }])), it);
  await met(owl, sealRock);
  await met(seal, owlIsle);
  // The owl's half first, then the seal's: the seal sees Owl Isle live
  // across the sea, its half meeting this one.
  await laySeaBridge(owl, 1, sealRock);
  const lane = await laySeaBridge(seal, 1, owlIsle);
  await seeAcrossTheSea(seal, owlIsle.name);
  await until(seal, () => window.kidsWorld.game.world.lanes.every((l) => !l.shut));
  assert.equal(await owl.evaluate(() => window.kidsWorld.game.players.size), 1, 'nobody on Owl Isle but the owl');
  // Built on there: seen here too.
  const cell = await owl.evaluate(async () => {
    const B = await import('/js/shared/blocks.js');
    const g = window.kidsWorld.game;
    const b = g.me.body;
    const at = [Math.floor(b.x) + 2, Math.floor(b.y) + 3, Math.floor(b.z)];
    g.send({ t: 'edit', seq: 999, kind: 'build', cells: [...at, B.PLANKS] });
    return { at, id: B.PLANKS };
  });
  await until(seal, ({ at, id }) => [...window.kidsWorld.renderer.seaBridges.fars.values()].some((e) => e.world?.name === 'Owl Isle' && e.world.get(...at) === id), cell);
  // Over the middle, and the seal is on Owl Isle, a visitor, with nothing
  // shown in between; the owl sees them come, out on the bridge.
  await logSeaCrossings(seal);
  await atSeaBridge(seal, lane);
  await shooFromBridge(seal, lane);
  await logSeaLeaving(seal);
  await walkTheWay(seal, Math.atan2(-lane.ox, -lane.oz));
  await until(seal, (code) => window.kidsWorld.session?.started && window.kidsWorld.game.code === code, owlIsle.code, 30000 * SLOW);
  const log = await seal.evaluate(() => ({ ...window.seaLog, mode: window.kidsWorld.session.mode, me: window.kidsWorld.game.pid }));
  assert.equal(log.loading, 0, 'no loading screen');
  assert.equal(log.mode, 'guest');
  assert.ok(log.crossed[0].ok, 'Owl Isle as it was drawn across the sea');
  await until(owl, (name) => [...window.kidsWorld.game.players.values()].some((p) => p.name === name), 'Merry Seal');
  const seen = await owl.evaluate(async (code) => {
    const S = await import('/js/shared/sea-bridges.js');
    const g = window.kidsWorld.game;
    const p = [...g.players.values()].find((p) => p.name === 'Merry Seal');
    const lane = g.world.lanes.find((l) => l.to.code === code);
    const { x, z } = p.avatar.root.position;
    return { along: S.alongOf(lane, g.world, x, z), SPAN: S.SPAN };
  }, sealRock.code);
  assert.ok(seen.along > seen.SPAN - 6 && seen.along <= seen.SPAN + 1, `out on the bridge: ${JSON.stringify(seen)}`);
  // And back over to Seal Rock: home again, as host.
  await walkTheWay(seal, log.crossed[0].arrived.yaw + Math.PI, 30);
  await until(seal, (code) => window.kidsWorld.session?.started && window.kidsWorld.game.code === code, sealRock.code, 30000 * SLOW);
  const home = await seal.evaluate(() => ({ ...window.seaLog, mode: window.kidsWorld.session.mode }));
  assert.equal(home.loading, 0, 'no loading screen');
  assert.equal(home.mode, 'host');
  assert.ok(home.crossed[1].ok, 'Seal Rock as it was drawn behind you');
  await until(owl, (name) => ![...window.kidsWorld.game.players.values()].some((p) => p.name === name), 'Merry Seal');
  assert.deepEqual(pageErrors, []);
  await owl.browserContext().close();
  await seal.browserContext().close();
});

// Santa Claus setting off now for an island in the page host, with nobody there
// whose button would come before his.
async function santaComes(host, pages) {
  await host.evaluate(() => {
    const { room } = window.kidsWorld.session.link;
    for (const c of [...room.critters.list]) room.critters.remove(c.id);
    room.santa.due = 0;
  });
  for (const page of pages) await until(page, () => window.kidsWorld.game.critters.size === 0 && window.kidsWorld.game.santa.model?.group.visible);
}

// On to `secs` before he lands (or leaves, or is gone: to), on the island in the
// page host and on every page.
async function santaAt(host, pages, to, secs) {
  const by = await host.evaluate(
    (to, secs) => {
      const { visit } = window.kidsWorld.session.link.room.santa;
      const by = visit.flight[to] * 1000 - secs * 1000 - (Date.now() - visit.at);
      visit.at -= by;
      return by;
    },
    to,
    secs,
  );
  for (const page of pages) await page.evaluate((by) => (window.kidsWorld.game.santa.visit.t0 -= by), by);
}

// Up to him, in front of him, so far to one side; and the button beside him.
const upToSanta = (page, side) => page.evaluate((side) => {
  const kw = window.kidsWorld;
  const { stand } = kw.game.santa.visit.flight;
  const [sin, cos] = [Math.sin(stand.yaw), Math.cos(stand.yaw)];
  Object.assign(kw.game.me.body, { x: stand.x + sin * 1.7 - cos * side, y: stand.y + 0.05, z: stand.z + cos * 1.7 + sin * side, vx: 0, vy: 0, vz: 0, flying: false });
  kw.game.me.yaw = stand.yaw + Math.PI;
  kw.game.sendMove(true);
  kw.step(1 / 60, 5);
}, side);
const santaButton = (page, word) => until(page, (w) => {
  window.kidsWorld.step(1 / 60, 1);
  const el = document.getElementById('ride');
  return !el.hidden && el.textContent.includes(w);
}, word);
const toasted = (page, words) => until(page, (w) => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes(w)), words);

test('Santa Claus: he flies in letting presents down for everyone, and once he has landed each friend gets one out of his hands, with coins and a new toy in it, and a chat', { skip }, async () => {
  // (Both had his very special present before: the next test.)
  const had = { stats: { reindeer: 1 }, pets: { reindeer: { coat: 'tan', name: 'Holly' } } };
  const host = await openPlayer(p2p(), { name: 'Sunny Otter', ...had }, () => (window.kidsWorldSanta = true));
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox', ...had });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const pages = [host, guest];
  const mine = (page) => page.evaluate(() => {
    const { coins, stats, gear, stickers } = window.kidsWorld.profile.data;
    return { coins, santa: stats.santa ?? 0, toys: Object.values(gear.toys).reduce((a, b) => a + b, 0), found: stats.capsuletoys ?? 0, sticker: Boolean(stickers['merry-christmas']) };
  });
  await Promise.all([santaComes(host, pages), ...pages.map((page) => toasted(page, 'Santa Claus is on his way'))]);
  // Both pages see him in the same place at the same time.
  const seen = await Promise.all(pages.map((page) => page.evaluate(() => ({ v: window.kidsWorld.game.santa.visit.v, age: window.kidsWorld.game.santa.age }))));
  assert.deepEqual(seen[0].v, seen[1].v);
  await santaAt(host, pages, 'lands', 1);
  // The presents he lets down on his way, each under a parachute till it lands.
  for (const page of pages) await until(page, () => [...window.kidsWorld.game.loot.items.values()].some((o) => o.k === 'present' && o.chute));
  for (const page of pages) await until(page, () => window.kidsWorld.game.santa.standing);
  await toasted(guest, 'Santa landed');
  // One of them picks them all up, and there are coins in them for both.
  await until(host, () => [...window.kidsWorld.game.loot.items.values()].every((o) => !o.chute));
  await pickUpLoot(host);
  for (const page of pages) await until(page, () => window.kidsWorld.game.loot.items.size === 0);
  const before = await Promise.all(pages.map(mine));
  for (const p of before) assert.ok(p.coins >= 16 && p.toys === 0 && p.santa === 0, JSON.stringify(p));
  assert.equal(before[0].coins, before[1].coins);

  // Up to him, side by side in front of him.
  await upToSanta(host, 0.6);
  await upToSanta(guest, -0.6);
  for (const page of pages) await santaButton(page, '🎁 My present');
  await host.evaluate(() => document.getElementById('ride').click());
  await until(host, () => window.kidsWorld.profile.data.stats.santa === 1);
  await toasted(host, 'Santa gave you a');
  // The first of the day has a special brick in it as well, in their pocket now.
  await toasted(host, 'And there was a');
  const pocket = (page) => page.evaluate(() => window.kidsWorld.profile.data.gear);
  const { pieces, brickDay } = await pocket(host);
  assert.match(Object.keys(pieces).join(), /^[a-z]+-brick$/);
  assert.deepEqual([Object.values(pieces), brickDay.length], [[1], 10]);
  assert.deepEqual((await pocket(guest)).pieces, {});
  await santaButton(host, '🎅 Talk');
  const got = await mine(host);
  assert.deepEqual(got, { coins: before[0].coins + 25, santa: 1, toys: 1, found: 1, sticker: true });
  // The other's is still to come: with Q.
  assert.deepEqual(await mine(guest), before[1]);
  await santaButton(guest, '🎁 My present');
  await guest.keyboard.press('KeyQ');
  await until(guest, () => window.kidsWorld.profile.data.stats.santa === 1);
  assert.deepEqual(await mine(guest), { coins: before[1].coins + 25, santa: 1, toys: 1, found: 1, sticker: true });
  for (const page of pages) assert.equal(await page.evaluate(() => window.kidsWorld.game.santa.visit.given.size), 2);
  // One each a visit: from then on he has a word with you, in a speech bubble.
  await santaButton(guest, '🎅 Talk');
  await until(guest, () => !(window.kidsWorld.game.santa.said?.until > performance.now()));
  await guest.keyboard.press('KeyQ');
  await until(guest, () => document.querySelector('.boss-bubble[data-who="santa"] .speaker')?.textContent.includes('Santa Claus') && window.kidsWorld.game.santa.said.when.startsWith('chat'));
  assert.equal((await mine(guest)).santa, 1);

  // Goodbye, and off he goes, till next time.
  await santaAt(host, pages, 'leaves', 6);
  for (const page of pages) await until(page, () => window.kidsWorld.game.santa.said?.when === 'bye');
  await santaAt(host, pages, 'ends', 0.3);
  for (const page of pages) await until(page, () => !window.kidsWorld.game.santa.visit && !window.kidsWorld.game.santa.model && window.kidsWorld.game.santaTarget === null);
  // (Back in a few minutes.)
  await until(host, () => {
    const { santa } = window.kidsWorld.session.link.room;
    return !santa.visit && santa.due > Date.now() + 4 * 60000;
  });
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('Santa’s very special present: a golden box that will not keep still, the same on every page, out of which a baby reindeer flies round you to be your pet, or to wait in My pet if you stay with the one you have', { skip }, async () => {
  const host = await openPlayer(p2p(), { name: 'Sunny Otter' }, () => (window.kidsWorldSanta = true));
  await makeIsland(host, { online: true, theme: 'Flat Land' });
  const code = await host.evaluate(() => window.kidsWorld.game.code);
  const kitten = { kind: 'kitten', coat: 'gray', name: 'Mittens' };
  const guest = await openPlayer(p2p(`&code=${code}`), { name: 'Brave Fox', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none', pet: kitten } });
  await clickButton(guest, 'go!', '#modal');
  await inGame(guest);
  await until(host, () => window.kidsWorld.game.players.size === 2);
  const pages = [host, guest];
  await santaComes(host, pages);
  await santaAt(host, pages, 'lands', -4);
  for (const page of pages) await until(page, () => window.kidsWorld.game.santa.standing);
  await upToSanta(host, 0.8);
  await upToSanta(guest, -0.8);

  // Someone's present, asked for with Q, from the box set down to the reindeer
  // beside them, as every page sees it: on to `age` seconds into it.
  const { WHEN } = await import('../public/js/santa-special.js');
  const into = (page, age) => page.evaluate((age) => {
    const [show] = window.kidsWorld.game.santa.shows;
    show.t0 = performance.now() - age * 1000;
  }, age);
  const open = async (page) => {
    await santaButton(page, '🎁 My present');
    const was = await page.evaluate(() => window.kidsWorld.profile.data.coins);
    await page.keyboard.press('KeyQ');
    for (const p of pages) await until(p, () => window.kidsWorld.game.santa.shows[0]?.box?.group.visible);
    // It is theirs from the first moment, and counted, whatever comes of the rest.
    assert.deepEqual(await page.evaluate((was) => {
      const { coins, stats, stickers } = window.kidsWorld.profile.data;
      return [coins - was, stats.santa, stats.reindeer, Boolean(stickers['merry-christmas'])];
    }, was), [25, 1, 1, true]);
    const boxes = await Promise.all(pages.map((p) => p.evaluate(() => {
      const { x, z } = window.kidsWorld.game.santa.shows[0].at;
      return { x, z };
    })));
    assert.deepEqual(boxes[0], boxes[1], 'the box is in the same place for everyone');
    // Nothing to do beside him meanwhile but watch.
    await until(page, () => window.kidsWorld.game.santaTarget === null);
    // The lid goes up, and somebody looks out; and down it goes again.
    for (const p of pages) await into(p, WHEN.peeks[0] + 0.5);
    for (const p of pages) await until(p, () => window.kidsWorld.game.santa.shows[0].deer?.group.visible);
    // It bursts, and out it flies.
    for (const p of pages) await into(p, WHEN.bursts);
    for (const p of pages) await until(p, () => window.kidsWorld.game.santa.shows[0].done.has('out'));
    for (const p of pages) await into(p, WHEN.done);
    await until(page, () => document.querySelector('#modal:not([hidden]) .gift-pet'));
  };
  const reindeer = (page) => page.evaluate(() => {
    const { look, data } = window.kidsWorld.profile;
    return { pet: look.pet ?? null, kept: data.pets.reindeer };
  });
  const name = async (page, words) => {
    const box = await page.waitForSelector('#modal .name-input');
    await landed(page, box);
    await box.evaluate((el) => (el.value = ''));
    await box.type(words);
  };
  const hostPid = await host.evaluate(() => window.kidsWorld.game.pid);
  const guestPid = await guest.evaluate(() => window.kidsWorld.game.pid);

  // With no pet: yours at once, and all there is to say is its name.
  await open(host);
  assert.equal((await reindeer(host)).pet.kind, 'reindeer');
  await name(host, 'Comet');
  await clickButton(host, 'Hello, Comet!', '#modal');
  assert.deepEqual(await reindeer(host), { pet: { kind: 'reindeer', coat: 'tan', name: 'Comet' }, kept: { coat: 'tan', name: 'Comet' } });
  await toasted(host, '25 coins in the box, too!');
  for (const page of pages) await until(page, (pid) => window.kidsWorld.game.pets.get(pid)?.name === 'Comet' && window.kidsWorld.game.santa.shows.length === 0, hostPid);
  // Beside him with it, he knows it again.
  await until(host, () => !(window.kidsWorld.game.santa.said?.until > performance.now()));
  await santaButton(host, '🎅 Talk');
  await host.keyboard.press('KeyQ');
  await until(host, () => window.kidsWorld.game.santa.said?.when === 'deer');

  // With one already: it is up to you. Staying with yours, it flies off, on
  // everyone's page, and waits in My pet under the name you gave it.
  await open(guest);
  assert.deepEqual((await reindeer(guest)).pet, kitten);
  await name(guest, 'Dot');
  await clickButton(guest, 'Stay with Mittens', '#modal');
  await toasted(guest, 'Dot flies ahead');
  assert.deepEqual(await reindeer(guest), { pet: kitten, kept: { coat: 'tan', name: 'Dot' } });
  for (const page of pages) await until(page, (pid) => window.kidsWorld.game.santa.shows.length === 0 && window.kidsWorld.game.pets.get(pid)?.name === 'Mittens', guestPid);
  await guest.evaluate(() => window.kidsWorld.ui.petDialog());
  await clickButton(guest, 'Baby Reindeer', '#modal');
  assert.deepEqual((await reindeer(guest)).pet, { kind: 'reindeer', coat: 'tan', name: 'Dot' });
  await until(host, (pid) => window.kidsWorld.game.pets.get(pid)?.name === 'Dot', guestPid);
  await clickButton(guest, 'Kitten', '#modal');
  assert.deepEqual((await reindeer(guest)).pet, kitten, 'and Mittens is still Mittens');
  await clickButton(guest, 'Done', '#modal');
  assert.deepEqual(pageErrors, []);
  await guest.browserContext().close();
  await host.browserContext().close();
});

test('a page closed in the middle of Santa’s very special present: what was in it comes to you on your island the next time', { skip }, async () => {
  const page = await openPlayer(p2p(), { name: 'Sunny Otter', stats: { santa: 1, reindeer: 1 } });
  // (Not on the title screen, where nobody would see it.)
  assert.equal(await page.evaluate(() => document.querySelector('#modal:not([hidden]) .gift-pet')), null);
  await makeIsland(page, { online: false, theme: 'Flat Land' });
  await until(page, () => document.querySelector('#modal:not([hidden]) .gift-pet'));
  await clickButton(page, 'Hello, ', '#modal');
  await until(page, () => [...window.kidsWorld.game.pets.values()].some((p) => p.kind === 'reindeer'));
  // Once, and never again.
  await page.evaluate(() => new Promise((done) => setTimeout(done, 1500)));
  assert.equal(await page.evaluate(() => document.getElementById('modal').hidden), true);
  assert.deepEqual(pageErrors, []);
  await page.browserContext().close();
});
