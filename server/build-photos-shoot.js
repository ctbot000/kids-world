// The process that takes the pictures of a build of the AI friend's
// (build-photos.js): node server/build-photos-shoot.js <spec.json> <folder>.
// The spec is { save, box, views, chrome }; the pictures go in the folder as
// p0.jpg, p1.jpg…, with result.json saying which were taken. It imports
// server.js, which imports build-photos.js: that is why it is a file of its
// own (a module waiting on itself at its top level never starts).
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SIZE = { width: 960, height: 640 };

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
      window.kidsWorldSanta = false;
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

const [specFile, out] = process.argv.slice(2);
await run(JSON.parse(await readFile(specFile, 'utf8')), out);
process.exit(0);
