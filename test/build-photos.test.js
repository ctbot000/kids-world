import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { BuildPhotos, boxOf, PHOTOS_DIR } from '../server/build-photos.js';
import { adminHandler } from '../server/admin.js';
import { KeeperStore } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';

async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'build-photos-test-'));
  after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

// A camera that writes a picture of each view asked for, as the browser does.
function camera({ fail = '' } = {}) {
  const asked = [];
  return {
    asked,
    shoot: async (spec, out) => {
      asked.push(spec);
      if (fail) return { error: fail, pictures: [] };
      const pictures = [];
      for (let k = 0; k < spec.views; k++) {
        await writeFile(join(out, `p${k}.jpg`), `picture ${asked.length}.${k}`);
        pictures.push(`p${k}.jpg`);
      }
      return { pictures, errors: [] };
    },
  };
}

test('the box of a build: its blocks and micro bricks, and the way its front faces', () => {
  assert.equal(boxOf([]), null);
  const box = boxOf(
    [
      { x: 4, y: 10, z: -2, id: 5 },
      { x: 6, y: 12, z: 1, id: 5 },
      { x: 9, y: 9, z: 9, id: 0 },
      { micro: [8 * 7 + 3, 8 * 13 + 1, 8 * 0, 4, 8 * 20, 8 * 20, 8 * 20, 0] },
    ],
    { facing: 0 },
  );
  assert.deepEqual(box, { lo: [4, 10, -2], hi: [8, 14, 2], front: [-0, -1] });
});

test('pictures of each build are kept, a few dozen builds’ worth, and found again after a restart', async () => {
  const dir = await tempDir();
  const cam = camera();
  const photos = await new BuildPhotos({ dir, shoot: cam.shoot, log: () => {} }).load();
  assert.ok(photos.on);
  const job = (n) => ({ save: { n }, box: { lo: [0, 0, 0], hi: [1, 1, 1] }, title: `a tower ${n}`, name: 'Tall', island: 'Maple Fields', forName: 'Minji' });
  const first = await photos.take(job(1));
  assert.equal(first.files.length, 3);
  assert.equal(first.title, 'a tower 1');
  assert.deepEqual(cam.asked[0].save, { n: 1 });
  assert.equal(await readFile(photos.file(first.files[2]), 'utf8'), 'picture 1.2');
  assert.equal(photos.file('../photos.json'), null);
  assert.equal(photos.file('zzzz-0.jpg'), null, 'only the pictures it took');
  for (let n = 2; n <= 62; n++) await photos.take(job(n));
  assert.equal(photos.list.length, 60);
  assert.equal(photos.recent(2)[0].title, 'a tower 62');
  assert.equal(photos.file(first.files[0]), null);
  assert.equal((await readdir(join(dir, PHOTOS_DIR))).filter((f) => f.endsWith('.jpg')).length, 180, 'the oldest builds’ pictures gone');
  const again = await new BuildPhotos({ dir, shoot: cam.shoot }).load();
  assert.deepEqual(again.recent(), photos.recent());
});

test('pictures that cannot be taken are left out, and no more than a few wait their turn', async () => {
  const dir = await tempDir();
  const lines = [];
  const failing = await new BuildPhotos({ dir, shoot: camera({ fail: 'no Chrome' }).shoot, log: (t) => lines.push(t) }).load();
  assert.equal(await failing.take({ save: {}, box: {}, title: 'a boat' }), null);
  assert.match(lines.join('\n'), /pictures of a boat could not be taken \(no Chrome\)/);
  assert.deepEqual(failing.list, []);
  let release;
  const slow = new BuildPhotos({ dir, shoot: () => new Promise((r) => (release = r)), log: (t) => lines.push(t) });
  const taking = [1, 2, 3, 4, 5].map((n) => slow.take({ save: {}, box: {}, title: `build ${n}` }));
  assert.equal(await taking[4], null, 'a fifth is not taken: three wait behind the one being taken');
  assert.match(lines.at(-1), /no pictures of build 5/);
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 10));
    release({ pictures: [] });
  }
  assert.deepEqual(await Promise.all(taking.slice(0, 4)), [null, null, null, null]);
  assert.equal(new BuildPhotos({ dir, chrome: '' }).on, false);
});

test('the admin page gets the pictures of the friend’s builds', async () => {
  const dir = await tempDir();
  const store = await new KeeperStore(dir).open();
  const photos = await new BuildPhotos({ dir, shoot: camera().shoot, log: () => {} }).load();
  const entry = await photos.take({ save: {}, box: {}, title: 'a castle' });
  const friend = { photos, status: async () => ({ photos: photos.recent() }) };
  const web = createGameServer({ log: () => {}, admin: adminHandler({ store, friend }) });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  after(() => web.shutdown());
  const base = `http://127.0.0.1:${web.address().port}/admin/api/friend`;
  const state = await (await fetch(base)).json();
  assert.deepEqual(state.photos.map((b) => b.title), ['a castle']);
  const res = await fetch(`${base}/photos/${entry.files[1]}`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'picture 1.1');
  assert.equal((await fetch(`${base}/photos/nope-1.jpg`)).status, 404);
});

test('the process that takes the pictures starts and says how it went, even with no browser to take them with', async () => {
  const dir = await tempDir();
  const lines = [];
  // (A module of it waiting on itself would never start: no result at all.)
  const photos = new BuildPhotos({ dir, chrome: join(dir, 'no-chrome'), log: (t) => lines.push(t) });
  assert.equal(await photos.take({ save: {}, box: { lo: [0, 0, 0], hi: [1, 1, 1] }, title: 'a kite' }), null);
  assert.match(lines.join('\n'), /pictures of a kite could not be taken/);
  assert.doesNotMatch(lines.join('\n'), /process stopped|not taken within/);
});
