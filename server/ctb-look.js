// A CTB worker's eyes (ctb-agent.js, its look tool): the game from the
// worker's working copy, played in real Chrome pages the way a person checks
// a change: a scene set up, played, and screenshots taken. It runs as a
// process of its own (node server/ctb-look.js <spec.json> <folder>), so the
// copy's code, which the worker may have broken, never runs inside the
// server: the process serves the copy's game (its server/server.js and
// public/) on a port of its own, with a signal server for a friend to join
// over p2p, makes a new island in a page as a player, runs the worker's
// script there, and writes what came of it (result.json) and the pictures
// (JPEG) to the folder. look() runs it and reads that back.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// How long a look may take in all, and the worker's script in it.
export const LOOK_MS = 4 * 60000;
export const SCRIPT_MS = 2 * 60000;
// The most pictures one look takes, and lines its script logs.
export const PICTURES_MAX = 8;
const LOG_MAX = 200;
const LINE_MAX = 500;
// How far round the player the ground is cleared (blocks), and how high.
const CLEAR = 10;
const CLEAR_UP = 8;
const SIZE = { width: 1200, height: 700 };
const PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true };
const PLAYER = { name: 'Kind Owl', look: { animal: 'bear', fur: 'brown', shirt: 2, hat: 'none' } };
const FRIEND = { name: 'Merry Seal', look: { animal: 'seal', shirt: 4, hat: 'none' } };
const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((path) => path && existsSync(path));
// On a Mac, kept awake (caffeinate): with the display asleep, pages draw nothing.
const CAFFEINATE = '/usr/bin/caffeinate';
const ME = fileURLToPath(import.meta.url);

const tail = (text, max) => (text.length <= max ? text : `… ${text.slice(-max)}`);
const delay = (ms) => new Promise((done) => setTimeout(done, ms));

// A look at the game in the working copy root: spec as the look tool takes
// it ({ script, island, monsters, clear, time, phone, player, friend }).
// Resolves to { text, pictures: [{ name, url }] }: what came of it in words,
// and the pictures as data: URLs, in the order taken. signal stops it.
export async function look(root, spec, { node = process.execPath, timeout = LOOK_MS, env = process.env, signal } = {}) {
  if (!CHROME) return { text: 'Error: there is no Chrome here to look with.', pictures: [] };
  const dir = await mkdtemp(join(tmpdir(), 'ctb-look-'));
  try {
    await writeFile(join(dir, 'spec.json'), JSON.stringify({ ...spec, root }));
    const awake = process.platform === 'darwin' && existsSync(CAFFEINATE);
    const args = [ME, join(dir, 'spec.json'), dir];
    // Never as a test runner's child (NODE_TEST_CONTEXT), and drawn on the GPU (no CI).
    const { NODE_TEST_CONTEXT, CI, ...rest } = env;
    const out = await new Promise((done) => {
      execFile(awake ? CAFFEINATE : node, awake ? ['-d', '-u', '-i', node, ...args] : args, { cwd: root, timeout, env: rest, signal, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => done({ killed: Boolean(error?.killed), stopped: error?.name === 'AbortError', said: `${stdout}${stderr}` }));
    });
    if (out.stopped) return { text: 'Stopped from the admin page before it finished.', pictures: [] };
    let result = null;
    try {
      result = JSON.parse(await readFile(join(dir, 'result.json'), 'utf8'));
    } catch {}
    if (!result) return { text: `Error: the look ${out.killed ? `was stopped after ${timeout / 60000} minutes` : 'failed'} before it could say what it saw.\n${tail(out.said.trim(), 3000)}`, pictures: [] };
    const pictures = [];
    for (const p of result.pictures ?? []) {
      const data = await readFile(join(dir, p.file)).catch(() => null);
      if (data) pictures.push({ name: p.name, url: `data:image/jpeg;base64,${data.toString('base64')}` });
    }
    return { text: told(result, spec), pictures };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// What came of a look, in words for the worker.
export function told(result, spec = {}) {
  const lines = [];
  const where = result.island ? `a new ${result.island}${result.cleared ? ` (cleared ${CLEAR} blocks round and ${CLEAR_UP} up, no animals)` : ''}` : 'no island';
  lines.push(`Looked in ${Math.round((result.ms ?? 0) / 1000)} s: ${where}${result.night ? ', at night' : ', by day'}${spec.phone ? ', on a phone held upright (touch, no mouse)' : ''}${result.at ? `; the player stood at at = [${result.at.join(', ')}] (feet; the ground is the block below)` : ''}${result.friend ? ', a friend beside them' : ''}.`);
  if (result.error) lines.push(`It went wrong: ${result.error}`);
  if (result.log?.length) lines.push(`log:\n${result.log.join('\n')}`);
  if (result.returned !== undefined && result.returned !== null) lines.push(`The script returned: ${result.returned}`);
  lines.push(result.errors?.length ? `Errors in the pages:\n${result.errors.join('\n')}` : 'No errors in the pages.');
  if (result.pictures?.length) lines.push(`Pictures, in the message after the results: ${result.pictures.map((p, k) => `${k + 1}. ${p.name}${p.ui ? ' (the whole screen)' : ''}`).join(', ')}.`);
  else lines.push('No pictures taken: await shot(name) in the script to take one.');
  if (result.late?.length) lines.push(`Not awaited: ${result.late.map((name) => `shot(${JSON.stringify(name)})`).join(', ')}. A picture is taken a moment after shot() is called, so the script had gone on and it may show what came after (a window shut, the camera turned): await shot(...) to have the page as it is then.`);
  return lines.join('\n');
}

// The look itself, in its own process: run(spec, folder).
async function run(spec, out) {
  const result = { island: '', cleared: false, night: false, at: null, friend: false, log: [], returned: null, error: '', errors: [], pictures: [], late: [], ms: 0 };
  const t0 = Date.now();
  const save = () => writeFile(join(out, 'result.json'), JSON.stringify({ ...result, pictures: result.pictures.filter(Boolean), ms: Date.now() - t0 }));
  const browsers = [];
  let server = null;
  let signalServer = null;
  const errors = (who) => (e) => result.errors.length < 30 && result.errors.push(`${who}: ${String(e.message ?? e).slice(0, LINE_MAX)}`);
  // Out of time before it is over: what there is so far.
  const late = setTimeout(async () => {
    result.error ||= `the look took longer than ${(LOOK_MS - 30000) / 1000} s and was stopped`;
    await save().catch(() => {});
    for (const b of browsers) b.process()?.kill('SIGKILL');
    process.exit(0);
  }, LOOK_MS - 30000);
  try {
    const root = spec.root;
    const { createGameServer } = await import(pathToFileURL(join(root, 'server/server.js')).href);
    const { NEWS } = await import(pathToFileURL(join(root, 'public/js/news.js')).href);
    const { THEMES } = await import(pathToFileURL(join(root, 'public/js/shared/worldgen.js')).href);
    const { PeerServer } = await import('peer');
    const { default: puppeteer } = await import('puppeteer-core');
    server = createGameServer({ log: () => {} });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    signalServer = await new Promise((done) => PeerServer({ port: 0, host: '127.0.0.1', path: '/' }, done));
    const base = `http://127.0.0.1:${server.address().port}/?p2p=1&signal=${encodeURIComponent(`http://127.0.0.1:${signalServer.address().port}/`)}`;
    const want = String(spec.island ?? 'flat').trim().toLowerCase();
    const theme = THEMES.find((t) => t.key === want || t.name.toLowerCase() === want || t.name.toLowerCase() === `${want} island`);
    if (!theme) throw new Error(`there is no island ${spec.island}: give one of ${THEMES.map((t) => `${t.key} (${t.name})`).join(', ')}`);
    const time = Number.isFinite(spec.time) ? Math.min(Math.max(spec.time, 0), 1) : 0.35;
    result.night = time < 0.2 || time > 0.8;

    // A player in a browser of their own, so each page draws by itself.
    const open = async (url, profile, who, phone = false) => {
      const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: true,
        args: ['--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
      });
      browsers.push(browser);
      const page = await browser.newPage();
      page.on('pageerror', errors(who));
      // (Less the keeper's settings, which this server has none of.)
      page.on('console', (m) => {
        const url = (m.location()?.url ?? '').replace(/^https?:\/\/[^/]+/, '');
        if (m.type() === 'error' && url !== '/keeper.json') errors(`${who} (console)`)({ message: `${m.text()}${url ? ` (${url})` : ''}` });
      });
      await page.setViewport(phone ? PHONE : SIZE);
      // A phone: the page thinks it is on a touch screen, with no mouse.
      if (phone) {
        await page.evaluateOnNewDocument(() => {
          const real = window.matchMedia.bind(window);
          window.matchMedia = (q) => (q.includes('any-pointer: fine') ? { matches: false, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
        });
      }
      await page.evaluateOnNewDocument(
        (p, seen) => {
          window.kidsWorldGuests = true;
          // (No Santa Claus in December, shared/santa.js, unless the script wants him.)
          window.kidsWorldSanta = false;
          localStorage.setItem('kidsworld.profile', JSON.stringify({ ...p, seenHelp: true, settings: { music: 0, sound: 0, ...p.settings } }));
          localStorage.setItem('kidsworld.seenNews', JSON.stringify(seen));
        },
        profile,
        NEWS[0]?.id ?? null,
      );
      await page.goto(url);
      // Up, or an error that keeps it from coming up (a syntax error, say).
      for (const end = Date.now() + 60000; ; await delay(200)) {
        if (await page.evaluate(() => Boolean(window.kidsWorld?.ui)).catch(() => false)) break;
        if (result.errors.some((e) => e.startsWith(who)) || Date.now() > end) throw new Error(`the game did not come up in the ${who}’s page`);
      }
      return page;
    };
    const inGame = (page, who) =>
      page.waitForFunction(() => window.kidsWorld.session?.started && window.kidsWorld.game?.world, { timeout: 60000 }).catch(() => {
        throw new Error(`the ${who} never got onto the island`);
      });
    const profileOf = (given, fallback) => (given && typeof given === 'object' ? { ...fallback, ...given, look: { ...fallback.look, ...given.look } } : fallback);

    const owner = await open(base, profileOf(spec.player, PLAYER), 'player', spec.phone === true);
    await owner.evaluate(({ theme, monsters }) => window.kidsWorld.ui.handlers.make({ theme, size: 'small', name: 'Look Island', online: true, defense: false, settings: monsters ? { monsters: true } : null }), { theme: theme.key, monsters: spec.monsters === true });
    await inGame(owner, 'player');
    await owner.waitForFunction(() => window.kidsWorld.session.link.state === 'online', { timeout: 60000 });
    result.island = theme.name;
    // The weather clear, the time set, and (unless clear is false) the ground
    // round the player cleared of trees and the like and no animals about.
    const clear = spec.clear !== false;
    result.at = await owner.evaluate(
      async ({ time, clear, reach, up }) => {
        const B = await import('/js/shared/blocks.js');
        const kw = window.kidsWorld;
        const g = kw.game;
        const room = kw.session.link.room;
        room.env.time = g.env.time = time;
        room.env.weather = g.env.weather = 'clear';
        const b = g.me.body;
        const [x0, y0, z0] = [Math.floor(b.x), Math.floor(b.y), Math.floor(b.z)];
        if (clear) {
          const cells = [];
          for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) for (let dy = 0; dy < up; dy++) if (g.world.get(x0 + dx, y0 + dy, z0 + dz) !== B.AIR) cells.push(x0 + dx, y0 + dy, z0 + dz, B.AIR);
          if (cells.length) g.edit('build', cells, { undoable: false });
          for (const c of [...room.critters.list]) {
            room.critters.remove(c.id);
            room.broadcast({ t: 'cdel', id: c.id, by: 0 });
          }
          // Through the island too, before the script builds there.
          for (const end = Date.now() + 3000; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) {
            let left = 0;
            for (let k = 0; k < cells.length; k += 4) if (room.world.get(cells[k], cells[k + 1], cells[k + 2]) !== B.AIR) left++;
            if (!left) break;
          }
        }
        Object.assign(b, { x: x0 + 0.5, z: z0 + 0.5, vx: 0, vz: 0 });
        g.sendMove(true);
        return [x0, y0, z0];
      },
      { time, clear, reach: CLEAR, up: CLEAR_UP },
    );
    result.cleared = clear;

    // A friend, joined and standing three and a half blocks off the player's
    // -z side, looking toward them (yaw π looks toward +z, 0 toward -z).
    let friend = null;
    if (spec.friend) {
      const code = await owner.evaluate(() => window.kidsWorld.game.code);
      friend = await open(`${base}&code=${code}`, profileOf(spec.friend, FRIEND), 'friend');
      await friend.waitForFunction(() => [...document.querySelectorAll('#modal button')].some((x) => /go!/i.test(x.textContent)), { timeout: 60000 });
      await friend.evaluate(() => [...document.querySelectorAll('#modal button')].find((x) => /go!/i.test(x.textContent)).click());
      await inGame(friend, 'friend');
      await delay(1500);
      await friend.evaluate((at) => {
        const kw = window.kidsWorld;
        const me = kw.game.me.body;
        Object.assign(me, { x: at[0] + 0.5, y: at[1], z: at[2] - 3.5, vx: 0, vy: 0, vz: 0, flying: false });
        Object.assign(kw.renderer.view, { yaw: Math.PI, pitch: 0.4, dist: 5 });
        kw.game.sendMove(true);
      }, result.at);
      await delay(1000);
      result.friend = true;
    }

    // The pictures: what the player sees (the 3D view without the buttons), or
    // with ui the whole screen. Numbered as they are asked for, as several may
    // be on their way at once (shots not awaited).
    let taken = 0;
    const shoot = async (page, name, opts, who) => {
      const k = ++taken;
      if (k > PICTURES_MAX) throw new Error(`at most ${PICTURES_MAX} pictures a look`);
      const file = `${k}.jpg`;
      const ui = opts?.ui === true;
      let data;
      if (ui) data = await page.screenshot({ type: 'jpeg', quality: 80 });
      else {
        const url = await page.evaluate(async () => {
          const img = new Image();
          img.src = window.kidsWorld.renderer.photo();
          await img.decode();
          const c = document.createElement('canvas');
          [c.width, c.height] = [img.width, img.height];
          c.getContext('2d').drawImage(img, 0, 0);
          return c.toDataURL('image/jpeg', 0.8);
        });
        data = Buffer.from(url.split(',')[1], 'base64');
      }
      await writeFile(join(out, file), data);
      result.pictures[k - 1] = { name: `${who === 'friend' ? 'friend: ' : ''}${String(name).slice(0, 60)}`, file, ui };
      return name;
    };
    await owner.exposeFunction('__lookLate', (names) => {
      result.late = names.map((name) => String(name).slice(0, 60)).slice(0, PICTURES_MAX);
    });
    await owner.exposeFunction('__lookLog', (line) => {
      if (result.log.length < LOG_MAX) result.log.push(String(line).slice(0, LINE_MAX));
    });
    await owner.exposeFunction('__lookShot', (name, opts, who) => shoot(who === 'friend' ? friend : owner, name, opts, who));
    await owner.exposeFunction('__lookFriend', (src, arg) =>
      friend.evaluate(
        async (src, arg, at) => {
          const kw = window.kidsWorld;
          const B = await import('/js/shared/blocks.js');
          const fn = (0, eval)(`(${src})`);
          const value = await fn({ kw, game: kw.game, me: kw.game.me.body, at, B, wait: (ms) => new Promise((r) => setTimeout(r, ms)), arg });
          return value === undefined ? null : JSON.parse(JSON.stringify(value));
        },
        src,
        arg,
        result.at,
      ),
    );
    const script = String(spec.script ?? '');
    const ran = owner.evaluate(
      async (src, at, hasFriend) => {
        const kw = window.kidsWorld;
        const B = await import('/js/shared/blocks.js');
        const show = (v) => {
          if (typeof v === 'string') return v;
          try {
            return JSON.stringify(v) ?? String(v);
          } catch {
            return String(v);
          }
        };
        const log = (...values) => window.__lookLog(values.map(show).join(' '));
        // A picture is taken by the look's process a moment after shot() is
        // called. Awaited, it is the page as it was then; not awaited, the
        // script goes on and it shows whatever came next (a window shut, the
        // camera turned). Each is waited for before the look ends, so none is
        // lost, and the ones not awaited are named to the worker (__lookLate).
        const taking = [];
        const shooter = (who) => (name, opts = {}) => {
          const it = { name: String(name ?? 'picture'), awaited: false, done: window.__lookShot(String(name ?? 'picture'), opts, who) };
          it.done.catch(() => {});
          taking.push(it);
          // Not the promise itself but a thenable, as await calls its then
          // (marking the shot awaited), with catch and finally as a promise has.
          const shooting = { then: (ok, bad) => ((it.awaited = true), it.done.then(ok, bad)) };
          shooting.catch = (bad) => shooting.then(undefined, bad);
          shooting.finally = (then) => shooting.then().finally(then);
          return shooting;
        };
        const shot = shooter('player');
        const friend = hasFriend ? { run: (fn, arg = null) => window.__lookFriend(String(fn), arg), shot: shooter('friend') } : null;
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const AsyncFunction = (async () => {}).constructor;
        // In a block of its own, so the script may declare kw and the rest again.
        const fn = new AsyncFunction('kw', 'game', 'room', 'me', 'at', 'B', 'wait', 'log', 'shot', 'friend', `{\n${src}\n}`);
        try {
          const value = await fn(kw, kw.game, kw.session.link.room, kw.game.me.body, at, B, wait, log, shot, friend);
          return value === undefined ? null : show(value);
        } finally {
          await Promise.allSettled(taking.map((it) => it.done));
          const late = taking.filter((it) => !it.awaited).map((it) => it.name);
          if (late.length) await window.__lookLate(late);
        }
      },
      script,
      result.at,
      Boolean(friend),
    );
    const value = await Promise.race([ran, delay(SCRIPT_MS).then(() => Promise.reject(new Error(`the script ran longer than ${SCRIPT_MS / 1000} s and was stopped`)))]).catch((error) => {
      result.error = `the script failed: ${String(error.message).split('\n').slice(0, 6).join('\n').slice(0, 1500)}`;
      return null;
    });
    if (value !== null) result.returned = String(value).slice(0, 4000);
  } catch (error) {
    result.error ||= String(error.message ?? error).split('\n').slice(0, 6).join('\n').slice(0, 1500);
  } finally {
    clearTimeout(late);
    await save().catch(() => {});
    for (const b of browsers) await b.close().catch(() => {});
    await server?.shutdown?.().catch(() => {});
  }
  process.exit(0);
}

// Run as a process of its own. Not awaited: the game server it imports
// imports this module too (server.js, ctb.js, ctb-agent.js), and would wait
// for it to finish loading, which an await here never lets it do.
if (process.argv[1] === ME) {
  const [specFile, out] = process.argv.slice(2);
  readFile(specFile, 'utf8').then((text) => run(JSON.parse(text), out));
}
