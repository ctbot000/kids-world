// What the AI friend built on each island (server/works.js), kept so that it
// can go back to a build to change it or take it down: the last few builds
// on an island, kept as they are now, dropped when taken down, saved and read
// again.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Works } from '../server/works.js';

const dirs = [];
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))));

const sign = (id, more = {}) => ({
  id,
  title: 'a sign spelling "Daily"',
  name: 'Daily Sign',
  what: 'big block letters spelling "Daily"',
  icon: '🧱',
  at: 1000,
  forName: 'Minji',
  site: { x: 10, base: 4, z: -3, r: 6, facing: 0 },
  design: { blueprint: { name: 'Daily Sign', parts: [] }, shift: [0, 0, 0] },
  ...more,
});

test('keeps the last few builds on an island, a build changed in its place, and drops one taken down', () => {
  const works = new Works();
  for (const id of ['a', 'b', 'c', 'd', 'e']) works.keep('123456', sign(id));
  assert.deepEqual(
    works.on('123456').map((w) => w.id),
    ['b', 'c', 'd', 'e'],
    'the oldest let go',
  );
  works.keep(123456, sign('c', { name: 'Daisy Sign' }));
  assert.deepEqual(
    works.on('123456').map((w) => [w.id, w.name]),
    [
      ['b', 'Daily Sign'],
      ['d', 'Daily Sign'],
      ['e', 'Daily Sign'],
      ['c', 'Daisy Sign'],
    ],
  );
  works.drop('123456', 'd');
  assert.deepEqual(
    works.on('123456').map((w) => w.id),
    ['b', 'e', 'c'],
  );
  for (const id of ['b', 'e', 'c']) works.drop('123456', id);
  assert.deepEqual(works.on('123456'), []);
  assert.equal(works.islands.size, 0);
  assert.deepEqual(works.on('654321'), [], 'nothing built there');
});

test('keeps no build it could not go back to', () => {
  const works = new Works();
  works.keep('1', { id: 'x', title: 'a thing' });
  works.keep('1', sign('y', { site: null }));
  works.keep('1', sign('z', { design: undefined }));
  works.keep('1', sign('r', { design: undefined, ready: { key: 'castle', color: 'red', big: false, seed: 7 } }));
  assert.deepEqual(
    works.on('1').map((w) => [w.id, w.ready?.key]),
    [['r', 'castle']],
  );
});

test('remembers the islands it built on lately', () => {
  const works = new Works();
  for (let i = 0; i < 100; i++) works.keep(String(100000 + i), sign('a'));
  works.keep('100000', sign('b'));
  works.keep('200000', sign('a'));
  assert.equal(works.islands.size, 100);
  assert.deepEqual(works.on('100001'), [], 'the one built on longest ago forgotten');
  assert.deepEqual(
    works.on('100000').map((w) => w.id),
    ['a', 'b'],
    'built on again lately',
  );
});

test('saved and read again', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-works-'));
  dirs.push(dir);
  const file = join(dir, 'ai-friend-builds.json');
  const works = new Works({ file });
  works.keep('123456', sign('a'));
  works.keep('123456', sign('b', { design: undefined, ready: { key: 'castle', color: 'red', big: true, seed: 42 } }));
  await works.save();
  const again = await new Works({ file }).load();
  assert.deepEqual(again.on('123456'), works.on('123456'));
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')).islands['123456'][1].ready, { key: 'castle', color: 'red', big: true, seed: 42 });

  await writeFile(file, 'not json');
  const logged = [];
  const broken = await new Works({ file, log: (t) => logged.push(t) }).load();
  assert.deepEqual(broken.on('123456'), []);
  assert.match(logged[0], /could not be read/);
  assert.deepEqual((await new Works({ file: join(dir, 'none.json') }).load()).islands.size, 0, 'no file yet');
});
