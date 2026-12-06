// Pictures of what the AI friend builds (buddy.js), for the admin page: once
// a build is done (or changed), a copy of the island as it is then is opened
// in a headless Chrome of its own, the build is looked at from three sides
// with the fewest things in the way, and a picture is taken from each, as
// the 📷 camera takes one (no buttons on it). They are kept in the keeper's
// data folder (ai-friend-photos/, with photos.json saying which build each
// is of), the last few dozen builds' worth.
//
// The pictures are taken in a process of their own (node
// server/build-photos.js <spec.json> <folder>), so a browser that hangs or
// crashes takes nothing else with it, one build at a time.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FACING } from '../public/js/shared/stamps.js';

export const PHOTOS_DIR = 'ai-friend-photos';
const INDEX = 'photos.json';
// The builds whose pictures are kept, and the most waiting to be taken.
const KEEP = 60;
const WAITING = 3;
// How long the pictures of one build may take, all in.
const SHOOT_MS = 3 * 60000;
const VIEWS = 3;
const SIZE = { width: 960, height: 640 };

export const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILE_NAME = /^[a-z0-9]+-\d\.jpg$/;

// The box a build's blocks and micro bricks fill (steps as planAt gives
// them: { x, y, z, id } or { micro: [x, y, z, colour, …] } in micro bricks),
// and the way its front faces ([x, z]) when facing (stamps.js FACING) is given.
export function boxOf(steps, { microN = 8, facing = null } = {}) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const take = (x, y, z) => {
    [x, y, z].forEach((v, k) => {
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v + 1);
    });
  };
  for (const s of steps) {
    if (s.micro) {
      for (let i = 0; i < s.micro.length; i += 4) if (s.micro[i + 3]) take(...[0, 1, 2].map((k) => Math.floor(s.micro[i + k] / microN)));
    } else if (s.id) take(s.x, s.y, s.z);
  }
  // (A design's front is its small z, which placeTemplate turns away from f.)
  const f = Number.isInteger(facing) ? FACING[((facing % 4) + 4) % 4].f : null;
  return Number.isFinite(lo[0]) ? { lo, hi, ...(f ? { front: [-f[0], -f[1]] } : {}) } : null;
}

export class BuildPhotos {
  // dir: the keeper's data folder. shoot(spec, folder): takes the pictures
  // (another process, as here, unless tests give their own).
  constructor({ dir, chrome = CHROME, log = (t) => console.log(t), shoot = null, now = Date.now } = {}) {
    this.dir = join(dir, PHOTOS_DIR);
    this.chrome = chrome;
    this.log = log;
    this.custom = Boolean(shoot);
    this.shoot = shoot ?? ((spec, out) => shootApart(spec, out, chrome));
    this.now = now;
    this.list = [];
    this.waiting = [];
    this.busy = null;
  }

  // Whether pictures can be taken here at all.
  get on() {
    return Boolean(this.chrome || this.custom);
  }

  async load() {
    try {
      const kept = JSON.parse(await readFile(join(this.dir, INDEX), 'utf8'));
      this.list = Array.isArray(kept?.builds) ? kept.builds.filter((b) => b && typeof b.id === 'string' && Array.isArray(b.files)) : [];
    } catch (error) {
      if (error.code !== 'ENOENT') this.log(`AI friend: its pictures list could not be read (${error.message}).`);
    }
    return this;
  }

  // The newest first, as the admin page shows them.
  recent(n = 30) {
    return this.list.slice(-n).reverse();
  }

  // The file of a picture, by its name, if there is one.
  file(name) {
    return FILE_NAME.test(name) && this.list.some((b) => b.files.includes(name)) ? join(this.dir, name) : null;
  }

  // Pictures of a build to take, after those waiting: job is { save, box,
  // title, name, island, forName, change }. Resolves when they are taken
  // (or could not be).
  take(job) {
    if (!this.on) return Promise.resolve(null);
    if (this.waiting.length >= WAITING) {
      this.log(`AI friend: no pictures of ${job.title}: ${this.waiting.length} builds are waiting for theirs already.`);
      return Promise.resolve(null);
    }
    return new Promise((done) => {
      this.waiting.push({ job, done });
      this.next();
    });
  }

  async next() {
    if (this.busy || !this.waiting.length) return;
    const { job, done } = this.waiting.shift();
    this.busy = this.takeNow(job)
      .catch((error) => {
        this.log(`AI friend: the pictures of ${job.title} could not be taken (${error.message}).`);
        return null;
      })
      .then((entry) => {
        this.busy = null;
        done(entry);
        this.next();
      });
  }

  async takeNow(job) {
    const t0 = this.now();
    const id = `${t0.toString(36)}${Math.floor(Math.random() * 36 ** 4).toString(36)}`;
    await mkdir(this.dir, { recursive: true });
    const work = await mkdtemp(join(tmpdir(), 'build-photos-'));
    try {
      const result = await this.shoot({ save: job.save, box: job.box, views: VIEWS }, work);
      if (result?.error && !result.pictures?.length) throw new Error(result.error);
      const files = [];
      for (const [k, pic] of (result?.pictures ?? []).entries()) {
        const name = `${id}-${k}.jpg`;
        await rename(join(work, pic), join(this.dir, name)).catch(async () => writeFile(join(this.dir, name), await readFile(join(work, pic))));
        files.push(name);
      }
      if (!files.length) throw new Error('no pictures came of it');
      const entry = { id, title: job.title, name: job.name ?? '', island: job.island ?? '', forName: job.forName ?? '', change: job.change ?? '', at: t0, files };
      this.list.push(entry);
      const gone = this.list.length > KEEP ? this.list.splice(0, this.list.length - KEEP) : [];
      await this.save();
      for (const old of gone) for (const f of old.files) await unlink(join(this.dir, f)).catch(() => {});
      this.log(`AI friend: ${files.length} pictures taken of ${job.title}, in ${Math.round((this.now() - t0) / 1000)} s.`);
      return entry;
    } finally {
      await rm(work, { recursive: true, force: true });
    }
  }

  async save() {
    const file = join(this.dir, INDEX);
    await writeFile(`${file}.tmp`, `${JSON.stringify({ builds: this.list })}\n`);
    await rename(`${file}.tmp`, file);
  }
}

// The pictures, taken by another process (this file run by itself).
async function shootApart(spec, out, chrome) {
  if (!chrome) return { error: 'there is no Chrome here', pictures: [] };
  const specFile = join(out, 'spec.json');
  await writeFile(specFile, JSON.stringify({ ...spec, chrome }));
  await new Promise((done) => {
    execFile(process.execPath, [fileURLToPath(import.meta.url), specFile, out], { timeout: SHOOT_MS, killSignal: 'SIGKILL', maxBuffer: 1 << 20 }, () => done());
  });
  try {
    return JSON.parse(await readFile(join(out, 'result.json'), 'utf8'));
  } catch {
    return { error: `the pictures were not taken within ${SHOOT_MS / 60000} minutes`, pictures: [] };
  }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// In the process of its own: the island opened from its save in a page of
// this game served here, the build looked at, and its pictures written.
async function run(spec, out) {
  const result = { pictures: [], error: '', errors: [] };
  let browser = null;
  let server = null;
  try {
    const { createGameServer } = await import(pathToFileURL(join(ROOT, 'server/server.js')).href);
    const { default: puppeteer } = await import('puppeteer-core');
    server = createGameServer({ log: () => {} });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    browser = await puppeteer.launch({
      executablePath: spec.chrome,
      headless: true,
      args: ['--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
    });
    const page = await browser.newPage();
    page.on('pageerror', (e) => result.errors.length < 10 && result.errors.push(String(e.message).slice(0, 300)));
    await page.setViewport(SIZE);
    await page.evaluateOnNewDocument(() => {
      window.kidsWorldGuests = true;
      localStorage.setItem('kidsworld.profile', JSON.stringify({ name: 'Camera', look: { animal: 'bunny' }, seenHelp: true, settings: { music: 0, sound: 0 } }));
    });
    // No signalling server: the island is opened on this page alone.
    await page.goto(`http://127.0.0.1:${server.address().port}/?p2p=1&signal=none`);
    await page.waitForFunction(() => window.kidsWorld?.ui, { timeout: 60000 });
    await page.evaluate((save) => window.kidsWorld.ui.handlers.openFile(save), spec.save);
    await page.waitForFunction(() => window.kidsWorld.session?.started && window.kidsWorld.game?.world, { timeout: 60000 });
    // Bright day, no rain, nobody about.
    await page.evaluate(() => {
      const kw = window.kidsWorld;
      const room = kw.session.link.room;
      room.env.time = kw.game.env.time = 0.35;
      room.env.weather = kw.game.env.weather = 'clear';
      room.env.left = 99999;
      for (const c of [...room.critters.list]) room.critters.remove(c.id);
    });
    const views = await page.evaluate(pickViews, spec.box, spec.views);
    for (const [k, v] of views.entries()) {
      await page.evaluate(placeCamera, spec.box, v);
      // The island round about drawn (it is drawn a bit at a time).
      for (let i = 0; i < 6; i++) {
        await page.evaluate(placeCamera, spec.box, v);
        await delay(250);
      }
      const jpeg = await page.evaluate(async () => {
        const img = new Image();
        img.src = window.kidsWorld.renderer.photo();
        await img.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [img.width, img.height];
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/jpeg', 0.85);
      });
      const name = `p${k}.jpg`;
      await writeFile(join(out, name), Buffer.from(jpeg.split(',')[1], 'base64'));
      result.pictures.push(name);
    }
  } catch (error) {
    result.error = String(error.message ?? error).slice(0, 500);
  } finally {
    await writeFile(join(out, 'result.json'), JSON.stringify(result)).catch(() => {});
    await browser?.close().catch(() => {});
    browser?.process()?.kill('SIGKILL');
    await server?.shutdown?.().catch(() => {});
  }
}

// (In the page.) Where to look from: of eight ways round, the ones with the
// fewest blocks between the camera and the build, its front first, kept
// apart so that the pictures show it from different sides.
function pickViews(box, n) {
  const w = window.kidsWorld.game.world;
  const c = [0, 1, 2].map((k) => (box.lo[k] + box.hi[k]) / 2);
  const size = [0, 1, 2].map((k) => box.hi[k] - box.lo[k]);
  const D = Math.max(size[0], size[1], size[2]) * 1.3 + 7;
  const inBox = (x, y, z) => x >= box.lo[0] && x < box.hi[0] && y >= box.lo[1] && y < box.hi[1] && z >= box.lo[2] && z < box.hi[2];
  const targets = [c];
  for (const a of [0.2, 0.8]) for (const b of [0.2, 0.8]) for (const d of [0.2, 0.8]) targets.push([box.lo[0] + size[0] * a, box.lo[1] + size[1] * b, box.lo[2] + size[2] * d]);
  const ways = [];
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2 + 0.4;
    const pitch = 0.32;
    const eye = [c[0] + Math.sin(yaw) * D * Math.cos(pitch), c[1] + D * Math.sin(pitch), c[2] + Math.cos(yaw) * D * Math.cos(pitch)];
    // Lines to its middle and to eight points near its corners: how many
    // of them something is in the way of.
    let blocked = 0;
    for (const to of targets) {
      for (let t = 0; t <= 1; t += 0.01) {
        const p = [0, 1, 2].map((k) => eye[k] + (to[k] - eye[k]) * t);
        if (inBox(...p)) break;
        if (w.get(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])) !== 0) {
          blocked++;
          break;
        }
      }
    }
    // Its front (box.front, [x, z] the way it faces) is the side to see.
    const front = box.front ? Math.sin(yaw) * box.front[0] + Math.cos(yaw) * box.front[1] : 0;
    ways.push({ i, yaw, pitch, D, blocked, score: 2 * blocked + 3 * (1 - front) });
  }
  const picked = [];
  for (const way of [...ways].sort((a, b) => a.score - b.score || a.i - b.i)) {
    if (picked.length >= n) break;
    if (picked.every((p) => Math.min((p.i - way.i + 8) % 8, (way.i - p.i + 8) % 8) >= 2)) picked.push(way);
  }
  return picked;
}

// (In the page.) The camera put there, looking at the build, through the
// eyes of a player flying there.
function placeCamera(box, v) {
  const kw = window.kidsWorld;
  const b = kw.game.me.body;
  const c = [0, 1, 2].map((k) => (box.lo[k] + box.hi[k]) / 2);
  const put = () => Object.assign(b, { flying: true, x: c[0] + Math.sin(v.yaw) * v.D * Math.cos(v.pitch), y: c[1] + v.D * Math.sin(v.pitch) - 1.5, z: c[2] + Math.cos(v.yaw) * v.D * Math.cos(v.pitch), vx: 0, vy: 0, vz: 0 });
  put();
  Object.assign(kw.renderer.view, { yaw: v.yaw, pitch: v.pitch, dist: 0.35 });
  for (let i = 0; i < 3; i++) {
    kw.step(1 / 60);
    put();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [specFile, out] = process.argv.slice(2);
  await run(JSON.parse(await readFile(specFile, 'utf8')), out);
  process.exit(0);
}
