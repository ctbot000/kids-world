// Pictures of what the AI friend builds (buddy.js), for the admin page: once
// a build is done (or changed), a copy of the island as it is then is opened
// in a headless Chrome of its own, the build is looked at from three sides
// with the fewest things in the way, and a picture is taken from each, as
// the 📷 camera takes one (no buttons on it). They are kept in the keeper's
// data folder (ai-friend-photos/, with photos.json saying which build each
// is of), the last few dozen builds' worth.
//
// The pictures are taken in a process of their own (node
// server/build-photos-shoot.js <spec.json> <folder>), so a browser that
// hangs or crashes takes nothing else with it, one build at a time.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACING } from '../public/js/shared/stamps.js';

export const PHOTOS_DIR = 'ai-friend-photos';
const INDEX = 'photos.json';
// The builds whose pictures are kept, and the most waiting to be taken.
const KEEP = 60;
const WAITING = 3;
// How long the pictures of one build may take, all in.
const SHOOT_MS = 3 * 60000;
const VIEWS = 3;

export const CHROME = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));

// The process that takes them (build-photos-shoot.js).
const SHOOTER = fileURLToPath(new URL('./build-photos-shoot.js', import.meta.url));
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

// The pictures, taken by another process (build-photos-shoot.js).
async function shootApart(spec, out, chrome) {
  if (!chrome) return { error: 'there is no Chrome here', pictures: [] };
  const specFile = join(out, 'spec.json');
  await writeFile(specFile, JSON.stringify({ ...spec, chrome }));
  const t0 = Date.now();
  const said = await new Promise((done) => {
    execFile(process.execPath, [SHOOTER, specFile, out], { timeout: SHOOT_MS, killSignal: 'SIGKILL', maxBuffer: 1 << 20 }, (error, stdout, stderr) => done(`${stderr}`.trim() || error?.message || ''));
  });
  try {
    return JSON.parse(await readFile(join(out, 'result.json'), 'utf8'));
  } catch {
    const why = Date.now() - t0 >= SHOOT_MS - 1000 ? `they were not taken within ${SHOOT_MS / 60000} minutes` : `its process stopped: ${said.split('\n').slice(-4).join(' ').slice(-500)}`;
    return { error: why, pictures: [] };
  }
}
