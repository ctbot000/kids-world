// The keeper's store and admin pages: islands filed by device with one copy a
// day, profiles without tokens, problem reports, what it refuses, and admin
// pages only this computer can use. Pages sending copies peer to peer are in e2e.test.js.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { challenge, keptProfile, toBase64Url, verifySignature, KEY_ALGORITHM, SIGN_ALGORITHM } from '../public/js/shared/keeper.js';
import { Room } from '../public/js/shared/room.js';
import { World } from '../public/js/shared/world.js';
import { adminHandler } from '../server/admin.js';
import { candidateAddress, candidateSignal, cleanReport, createIdentity, embeddedIpv4, isLocalIp, isPublicIp, pairAddress, KeepError, KeeperStore, loadIdentity, publicConfig, sameKeeper } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';

const dirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-keeper-'));
  dirs.push(dir);
  return dir;
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))));

const KEY = 'a1'.repeat(16);
const OTHER = 'b2'.repeat(16);
const ISLAND = '0123456789ab';

function island(build = 0) {
  const room = new Room({ code: '482753', theme: 'flat', name: 'Maple Fields', seed: 11 });
  if (build) room.world.set(10, 30, 10, build);
  return room.exportSave();
}

// A clock that can be moved on a day at a time.
function clock() {
  let t = Date.UTC(2026, 9, 1, 3);
  return { now: () => t, dayOf: (at) => new Date(at).toISOString().slice(0, 10), nextDay: () => (t += 24 * 3600 * 1000) };
}

test('an island is kept under its device, one copy a day for the last few days', async () => {
  const time = clock();
  const store = await new KeeperStore(await tempDir(), { keepDays: 3, now: time.now, dayOf: time.dayOf }).open();
  for (let day = 0; day < 4; day++) {
    if (day) time.nextDay();
    await store.keepIsland(KEY, ISLAND, island(B.TOY_BRICKS[day]));
  }
  // Later the same day: that day's copy is replaced, not added to.
  await store.keepIsland(KEY, ISLAND, island(B.GLASS));
  const [device] = await store.devices();
  assert.equal(device.id, KeeperStore.deviceId(KEY));
  assert.equal(device.islands.length, 1);
  const kept = device.islands[0];
  assert.deepEqual(
    { id: kept.id, name: kept.name, theme: kept.theme, code: kept.code, days: kept.days },
    { id: ISLAND, name: 'Maple Fields', theme: 'flat', code: '482753', days: ['2026-10-04', '2026-10-03', '2026-10-02'] },
  );
  const blockOn = async (day) => {
    const save = JSON.parse(await readFile(await store.islandFile(device.id, ISLAND, day), 'utf8'));
    return World.decode(save.meta, save.blocks).get(10, 30, 10);
  };
  assert.equal(await blockOn(null), B.GLASS, 'the latest copy');
  assert.equal(await blockOn('2026-10-02'), B.TOY_BRICKS[1]);
  assert.equal(await store.islandFile(device.id, ISLAND, '2026-10-01'), null, 'older days are let go');
  assert.equal(await store.islandFile(device.id, ISLAND, '../../keeper'), null);
});

test('a device only ever adds to its own copies, and the keeper refuses what is not an island', async () => {
  const store = await new KeeperStore(await tempDir()).open();
  await store.keepIsland(KEY, ISLAND, island(B.GLASS));
  await store.keepIsland(OTHER, ISLAND, island(B.STONE));
  const devices = await store.devices();
  assert.equal(devices.length, 2, 'the same island id from another device is another island');

  const refused = async (key, id, save, code = 'bad') => assert.rejects(store.keepIsland(key, id, save), (e) => e instanceof KeepError && e.code === code);
  await refused(KEY, ISLAND, { ...island(), app: 'other-game' });
  await refused(KEY, ISLAND, { ...island(), blocks: 'AAAA' });
  await refused(KEY, '../../etc', island());
  await refused('not-a-key', ISLAND, island());
  await refused(KEY, ISLAND, { ...island(), padding: 'x'.repeat(5 * 1024 * 1024) });

  const small = await new KeeperStore(await tempDir(), { maxBytes: 20000 }).open();
  await small.keepIsland(KEY, ISLAND, island());
  await assert.rejects(small.keepIsland(KEY, 'ffffffffffff', island()), (e) => e.code === 'full');
});

test('ICE candidates go out the way browsers write them, as the PeerJS server wants', async () => {
  const line = 'candidate:1 1 UDP 2122317823 192.0.2.10 50000 typ host';
  const sent = { type: 'CANDIDATE', dst: 'page', payload: { candidate: { candidate: line, sdpMid: '0', sdpMLineIndex: 0 }, type: 'data', connectionId: 'dc_1' } };
  assert.deepEqual(candidateSignal('page', 'dc_1', `a=${line}`, '0'), sent);
  assert.deepEqual(candidateSignal('page', 'dc_1', line, '0'), sent);
  // Every peer of ours sends them through it.
  for (const file of ['keeper', 'host', 'dialer']) {
    const code = await readFile(new URL(`../server/${file}.js`, import.meta.url), 'utf8');
    assert.match(code, /onLocalCandidate\(\(candidate, mid\) => this\.signaling\.send\(candidateSignal\(/, file);
  }
});

test('a page’s public IP address comes from its ICE candidates, never a private one', () => {
  assert.deepEqual(candidateAddress('candidate:1 1 udp 1677729535 203.0.113.5 54321 typ srflx raddr 0.0.0.0 rport 0 generation 0'), { ip: '203.0.113.5', rank: 3 });
  assert.deepEqual(candidateAddress('a=candidate:2 1 udp 2122260223 2001:db8::7 50000 typ host'), { ip: '2001:db8::7', rank: 2 });
  assert.deepEqual(candidateAddress('candidate:3 1 udp 41885439 198.51.100.9 3478 typ relay raddr 203.0.113.5 rport 61000'), { ip: '203.0.113.5', rank: 1 });
  assert.equal(candidateAddress('candidate:4 1 udp 2122260223 4f1c2d3e-aaaa.local 50000 typ host'), null);
  assert.equal(candidateAddress('candidate:5 1 udp 2122260223 192.168.0.12 50000 typ host'), null);
  assert.equal(candidateAddress('candidate:6 1 udp 41885439 198.51.100.9 3478 typ relay raddr 0.0.0.0 rport 0'), null);
  assert.equal(candidateAddress(''), null);
  for (const ip of ['10.1.2.3', '172.20.0.1', '100.100.1.1', '127.0.0.1', '169.254.1.1', '::1', 'fe80::1', 'fd00::1', '::ffff:8.8.8.8', 'nope']) assert.equal(isPublicIp(ip), false, ip);
  for (const ip of ['10.1.2.3', '192.168.0.12', '127.0.0.1', '::1', 'fd00::1']) assert.equal(isLocalIp(ip), true, ip);
  for (const ip of ['8.8.8.8', '169.254.1.1', 'fe80::1', '0.0.0.0', '::ffff:10.0.0.1']) assert.equal(isLocalIp(ip), false, ip);
});

test('an IPv6 address carries an IPv4 one only under NAT64, 6to4 and Teredo', () => {
  assert.equal(embeddedIpv4('64:ff9b::cb00:7105'), '203.0.113.5');
  assert.equal(embeddedIpv4('2002:cb00:7105::1'), '203.0.113.5');
  assert.equal(embeddedIpv4('2001:0:4136:e378:8000:63bf:34ff:8efa'), '203.0.113.5');
  assert.equal(embeddedIpv4('2406:5900:103c:287d::1'), null);
  assert.equal(embeddedIpv4('64:ff9b::a00:1'), null, 'not a private one');
  assert.equal(embeddedIpv4('203.0.113.5'), null);
});

test('the address a connection really talks to counts most, and a local one only when there is nothing better', () => {
  const pair = (type, address) => ({ local: { type: 'host', address: '192.168.0.2' }, remote: { type, address } });
  // Chrome sometimes sends only mDNS host candidates: the page's address is still the pair's.
  assert.deepEqual(pairAddress(pair('prflx', '203.0.113.5')), { ip: '203.0.113.5', rank: 4 });
  assert.deepEqual(pairAddress(pair('host', '192.168.0.12')), { ip: '192.168.0.12', rank: 0.5 });
  assert.equal(pairAddress(pair('relay', '198.51.100.9')), null);
  assert.equal(pairAddress(pair('host', 'fe80::1')), null);
  assert.equal(pairAddress(null), null);
});

test('where a device was last seen from is kept in its record, once it has one', async () => {
  const time = clock();
  const store = await new KeeperStore(await tempDir(), time).open();
  const device = KeeperStore.deviceId(KEY);
  // Connected before it sent anything: kept with the first thing it sends.
  await store.noteAddress(device, '8.8.8.8');
  assert.deepEqual(await store.devices(), []);
  await store.keepProfile(KEY, { name: 'Sunny Otter' });
  assert.equal((await store.devices())[0].ip, '8.8.8.8');
  // Back from somewhere else; a private address is never kept.
  time.nextDay();
  await store.noteAddress(device, '1.1.1.1');
  await store.noteAddress(device, '169.254.0.5');
  const [seen] = await store.devices();
  assert.equal(seen.ip, '1.1.1.1');
  assert.equal(seen.lastSeen, time.now());
  // With an IPv6 address, the IPv4 one the page offered too, or the one inside it.
  await store.noteAddress(device, '2406:5900:103c:287d::1', '115.138.37.26');
  assert.deepEqual([(await store.devices())[0].ip, (await store.devices())[0].ip4], ['2406:5900:103c:287d::1', '115.138.37.26']);
  await store.noteAddress(device, '2002:cb00:7105::1');
  assert.equal((await store.devices())[0].ip4, '203.0.113.5');
  await store.noteAddress(device, '2406:5900:103c:287d::1', '192.168.0.5');
  assert.equal((await store.devices())[0].ip4, null, 'a private IPv4 one says nothing more');
  await store.noteAddress(device, '1.1.1.1', '8.8.8.8');
  assert.equal((await store.devices())[0].ip4, null);
  // On the keeper's own network, the local address is all there is.
  await store.noteAddress(device, '192.168.0.5');
  assert.equal((await store.devices())[0].ip, '192.168.0.5');
});

test('the visitors’ log: a device with no login, when it came, how often and from where, the latest first, until cleared', async () => {
  const time = clock();
  const dir = await tempDir();
  const store = await new KeeperStore(dir, time).open();
  const tablet = KeeperStore.deviceId(KEY);
  const phone = KeeperStore.deviceId(OTHER);
  // Its address noted before it says it came, and after.
  await store.noteAddress(tablet, '8.8.8.8');
  await store.noteVisit(tablet, { agent: 'Tablet', screen: 'x'.repeat(99), extra: 'dropped' });
  await store.noteVisit(phone, null);
  await store.noteAddress(phone, '2a00:1450:4001::1', '211.234.10.1');
  time.nextDay();
  await store.noteVisit(tablet, { agent: 'Tablet' });
  const list = await store.visitors();
  assert.deepEqual(
    list.map((v) => [v.device, v.visits, v.ip, v.ip4]),
    [
      [tablet, 2, '8.8.8.8', undefined],
      [phone, 1, '2a00:1450:4001::1', '211.234.10.1'],
    ],
  );
  assert.equal(list[0].lastSeen, time.now());
  assert.ok(list[0].firstSeen < list[0].lastSeen);
  assert.deepEqual(list[0].about, { page: '', agent: 'Tablet', screen: '', touch: false, language: '' });
  assert.deepEqual(await store.devices(), [], 'visitors are no players');
  assert.equal(store.bytes, 0, 'nor what is kept');
  // Read back by a keeper started again; then cleared.
  const again = await new KeeperStore(dir, time).open();
  assert.deepEqual((await again.visitors()).map((v) => v.device), [tablet, phone]);
  await again.clearVisitors();
  assert.deepEqual(await new KeeperStore(dir, time).open().then((s) => s.visitors()), []);
  await assert.rejects(store.noteVisit('nope', {}), KeepError);
});

test('a profile is kept without the tokens that let a player back into islands, or their settings', async () => {
  const store = await new KeeperStore(await tempDir()).open();
  const sent = {
    name: 'Sunny Otter',
    look: { animal: 'fox', fur: 'orange', shirt: 3, hat: 'crown' },
    basket: { apple: 4, shell: 1000, bogus: 3 },
    stats: { placed: 12, steps: 300 },
    stickers: { 'first-block': 1790000000000 },
    tokens: { 'island:abc': 'secret' },
    settings: { music: 1 },
  };
  await store.keepProfile(KEY, sent);
  const [device] = await store.devices();
  assert.deepEqual(device.profile, keptProfile(sent));
  assert.equal(device.profile.name, 'Sunny Otter');
  assert.equal(device.profile.basket.shell, 999);
  assert.equal(device.profile.basket.bogus, undefined);
  assert.equal(device.profile.tokens, undefined);
  assert.equal(device.profile.settings, undefined);
  // Any name, but not one with something invisible in it.
  assert.equal(keptProfile({ name: 'Hello there' }).name, 'Hello there');
  assert.equal(keptProfile({ name: 'Hel\u200blo' }).name, '');
});

test('deleting an island or a whole device frees its bytes', async () => {
  const store = await new KeeperStore(await tempDir()).open();
  await store.keepIsland(KEY, ISLAND, island());
  await store.keepIsland(KEY, 'ffffffffffff', island());
  await store.keepProfile(KEY, { name: 'Sunny Otter' });
  const full = store.bytes;
  const device = KeeperStore.deviceId(KEY);
  assert.equal(await store.deleteIsland(device, ISLAND), true);
  assert.ok(store.bytes < full && store.bytes > 0);
  assert.equal(await store.deleteIsland(device, ISLAND), false);
  assert.equal(await store.deleteDevice(device), true);
  assert.equal(store.bytes, 0);
  assert.deepEqual(await store.devices(), []);
  // Counted again from the folder when the keeper starts.
  await store.keepIsland(KEY, ISLAND, island());
  assert.equal((await new KeeperStore(store.dir).open()).bytes, store.bytes);
});

test('the keeper has one identity, and signs what the page checks', async () => {
  const dir = await tempDir();
  const identity = await createIdentity(dir);
  assert.deepEqual(await loadIdentity(dir), identity);
  assert.match(identity.peer, /^kids-world-keeper-[0-9a-f]{16}$/);
  const config = publicConfig(identity, 'http://127.0.0.1:9000/');
  assert.equal(config.key.d, undefined, 'never the private half');
  assert.ok(sameKeeper(config, identity));
  assert.ok(!sameKeeper(publicConfig(await createIdentity(await tempDir())), identity));

  const priv = await crypto.subtle.importKey('jwk', identity.privateKey, KEY_ALGORITHM, false, ['sign']);
  const pub = await crypto.subtle.importKey('jwk', config.key, KEY_ALGORITHM, false, ['verify']);
  const nonce = 'c3'.repeat(16);
  const sig = toBase64Url(await crypto.subtle.sign(SIGN_ALGORITHM, priv, challenge(identity.peer, nonce)));
  assert.equal(await verifySignature(pub, identity.peer, nonce, sig), true);
  assert.equal(await verifySignature(pub, identity.peer, 'd4'.repeat(16), sig), false, 'another nonce');
  assert.equal(await verifySignature(pub, 'kids-world-keeper-0000000000000000', nonce, sig), false, 'another keeper');
  assert.equal(await verifySignature(pub, identity.peer, nonce, 'not base64!'), false);
});

async function listen(server) {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server.address().port;
}

test('/keeper.json names the keeper this server runs, and none by default', async () => {
  const plain = createGameServer({ log: () => {} });
  const config = { peer: 'kids-world-keeper-0123456789abcdef', key: { kty: 'EC', crv: 'P-256', x: 'x', y: 'y' } };
  const keeping = createGameServer({ log: () => {}, keeperConfig: config });
  try {
    assert.equal((await fetch(`http://127.0.0.1:${await listen(plain)}/keeper.json`)).status, 404);
    const res = await fetch(`http://127.0.0.1:${await listen(keeping)}/keeper.json`);
    assert.deepEqual(await res.json(), config);
  } finally {
    await plain.shutdown();
    await keeping.shutdown();
  }
});

// The start of a JPEG, which is all the keeper checks a picture by.
const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 0xff, 0xd9]).toString('base64')}`;

test('a problem report is tidied: words, a JPEG and where they were, nothing else', () => {
  assert.equal(cleanReport(null), null);
  assert.equal(cleanReport({ text: '   ' }), null, 'neither words nor a picture');
  assert.equal(cleanReport({ picture: 'data:image/png;base64,iVBORw0KGgo=' }), null, 'only a JPEG');
  assert.equal(cleanReport({ picture: `data:image/jpeg;base64,${Buffer.from('<svg>').toString('base64')}` }), null, 'one that really is');
  const report = cleanReport({
    text: `  It broke\u0007!\n${'a'.repeat(2000)}`,
    picture: JPEG,
    secret: 'never kept',
    about: { name: 'Sunny Otter', layout: `page 1180×796; ${'x'.repeat(400)}`, island: { name: 'Maple Fields', code: 'nope', players: 1e9, host: true }, errors: Array.from({ length: 20 }, (_, i) => `error ${i}`), token: 'never kept' },
  });
  assert.equal(report.text.length, 1000);
  assert.ok(report.text.startsWith('It broke!\n'), 'what cannot be seen goes, the lines stay');
  assert.equal(report.picture[0], 0xff);
  assert.equal(report.secret, undefined);
  assert.equal(report.about.token, undefined);
  assert.equal(report.about.name, 'Sunny Otter');
  assert.equal(report.about.picture, 'screen', 'unless the page says the player picked it');
  assert.equal(cleanReport({ picture: JPEG, about: { picture: 'chosen' } }).about.picture, 'chosen');
  assert.equal(cleanReport({ text: 'no picture', about: { picture: 'chosen' } }).about.picture, '');
  assert.equal(report.about.layout.length, 300, 'how the page sat on the screen, cut short');
  assert.deepEqual({ ...report.about.island }, { name: 'Maple Fields', code: '', kind: '', theme: '', players: 999, host: true, online: '' });
  assert.deepEqual(report.about.errors, Array.from({ length: 10 }, (_, i) => `error ${i + 10}`), 'the latest ten errors');
});

test('problem reports are kept with their pictures, a few an hour from each device, and the admin pages show, mark and delete them', async () => {
  const time = clock();
  const store = await new KeeperStore(await tempDir(), { now: time.now, dayOf: time.dayOf }).open();
  const device = KeeperStore.deviceId(KEY);
  await store.keepProfile(KEY, { name: 'Sunny Otter' });
  await assert.rejects(store.keepReport(device, { text: '' }), (e) => e instanceof KeepError && e.code === 'bad');
  const before = store.bytes;
  const { id, player } = await store.keepReport(device, { text: 'The pony is stuck', picture: JPEG, about: { name: 'Someone Else', where: 'island' } });
  assert.equal(player, 'Sunny Otter', 'the name the keeper has for them');
  assert.ok(store.bytes > before);
  // Before a first copy, the page's own name.
  assert.equal((await store.keepReport(KeeperStore.deviceId(OTHER), { text: 'Hi', about: { name: 'Lucky Bunny' } })).player, 'Lucky Bunny');
  for (let i = 0; i < 5; i++) await store.keepReport(device, { text: `again ${i}` });
  await assert.rejects(store.keepReport(device, { text: 'one too many' }), (e) => e instanceof KeepError && e.code === 'wait');
  time.nextDay();
  await store.keepReport(device, { text: 'the next day' });
  assert.equal((await store.reports()).length, 8);

  const server = createGameServer({ log: () => {}, admin: adminHandler({ store }) });
  const base = `http://127.0.0.1:${await listen(server)}`;
  const change = (path, method, body) => fetch(`${base}/admin/api/reports/${path}`, { method, headers: { 'X-Kids-World-Admin': '1' }, body: body && JSON.stringify(body) });
  try {
    const { reports } = await (await fetch(`${base}/admin/api/state`)).json();
    assert.equal(reports[0].text, 'the next day', 'the newest first');
    const first = reports.find((r) => r.id === id);
    assert.deepEqual([first.player, first.text, first.picture, first.seen, first.about.where], ['Sunny Otter', 'The pony is stuck', true, false, 'island']);
    const picture = await fetch(`${base}/admin/api/reports/${id}/picture`);
    assert.equal(picture.headers.get('content-type'), 'image/jpeg');
    assert.equal((await picture.arrayBuffer()).byteLength, 14);
    assert.equal((await fetch(`${base}/admin/api/reports/${reports[0].id}/picture`)).status, 404, 'one without a picture');
    assert.equal((await fetch(`${base}/admin/api/reports/../../keeper.json/picture`)).status, 404);
    assert.equal((await fetch(`${base}/admin/api/reports/${id}`, { method: 'DELETE' })).status, 403, 'not without the admin header');
    assert.equal((await change(`${id}/seen`, 'PUT', { on: true })).status, 200);
    assert.equal((await store.reports()).find((r) => r.id === id).seen, true);
    const kept = store.bytes;
    assert.equal((await change(id, 'DELETE')).status, 200);
    assert.ok(store.bytes < kept);
    assert.equal((await change(id, 'DELETE')).status, 404);
    assert.equal((await fetch(`${base}/admin/api/reports/${id}/picture`)).status, 404);
    assert.equal((await store.reports()).length, 7);
  } finally {
    await server.shutdown();
  }
});

test('the admin pages list, download and delete copies, for this computer only', async () => {
  // In a dot-folder, as the real one is (~/.kids-world): downloads still work.
  const store = await new KeeperStore(join(await tempDir(), '.kids-world')).open();
  await store.keepIsland(KEY, ISLAND, island(B.GLASS));
  await store.keepProfile(KEY, { name: 'Sunny Otter' });
  const admin = adminHandler({ store });
  const server = createGameServer({ log: () => {}, admin });
  const base = `http://127.0.0.1:${await listen(server)}`;
  const device = KeeperStore.deviceId(KEY);
  try {
    const page = await fetch(`${base}/admin/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Keeper admin/);
    const state = await (await fetch(`${base}/admin/api/state`)).json();
    assert.equal(state.devices[0].profile.name, 'Sunny Otter');
    assert.equal(state.devices[0].islands[0].name, 'Maple Fields');
    assert.equal(state.devices[0].ip, null);
    assert.equal(state.devices[0].place, null);
    await store.noteAddress(device, '8.8.8.8');
    const located = (await (await fetch(`${base}/admin/api/state`)).json()).devices[0];
    assert.equal(located.ip, '8.8.8.8');
    assert.equal(located.place.country, 'US');
    // An IPv6 address is placed by its IPv4 one, when there is one.
    await store.noteAddress(device, '2a00:1450:4001::1', '211.234.10.1');
    const both = (await (await fetch(`${base}/admin/api/state`)).json()).devices[0];
    assert.equal(both.ip4, '211.234.10.1');
    assert.equal(both.place.country, 'KR');
    await store.noteAddress(device, '192.168.0.5');
    assert.deepEqual((await (await fetch(`${base}/admin/api/state`)).json()).devices[0].place, { local: 'network' });
    // The visitors' log, placed the same way, and cleared.
    await store.noteVisit(KeeperStore.deviceId(OTHER), { agent: 'Phone' });
    await store.noteAddress(KeeperStore.deviceId(OTHER), '8.8.8.8');
    const [visitor] = (await (await fetch(`${base}/admin/api/state`)).json()).visitors;
    assert.equal(visitor.about.agent, 'Phone');
    assert.equal(visitor.place.country, 'US');
    assert.equal((await fetch(`${base}/admin/api/visitors`, { method: 'DELETE' })).status, 403);
    assert.equal((await fetch(`${base}/admin/api/visitors`, { method: 'DELETE', headers: { 'X-Kids-World-Admin': '1' } })).status, 200);
    assert.deepEqual((await (await fetch(`${base}/admin/api/state`)).json()).visitors, []);

    const file = await fetch(`${base}/admin/api/devices/${device}/islands/${ISLAND}?download`);
    assert.match(file.headers.get('content-disposition'), /^attachment; filename="maple-fields-\d{4}-\d{2}-\d{2}\.kidsworld\.json"$/);
    assert.equal((await file.json()).app, 'kids-world');

    // A page from another site in this computer's browser cannot make changes...
    const url = `${base}/admin/api/devices/${device}/islands/${ISLAND}`;
    assert.equal((await fetch(url, { method: 'DELETE' })).status, 403);
    // ...nor read anything under another host name pointing here (DNS rebinding).
    const rebound = await new Promise((done) => {
      import('node:http').then(({ request }) =>
        request(`${base}/admin/api/state`, { headers: { Host: 'evil.example' } }, (res) => {
          res.resume();
          done(res.statusCode);
        }).end(),
      );
    });
    assert.equal(rebound, 403);
    assert.equal((await fetch(url, { method: 'DELETE', headers: { 'X-Kids-World-Admin': '1' } })).status, 200);
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await fetch(`${base}/admin/api/devices/${device}`, { method: 'DELETE', headers: { 'X-Kids-World-Admin': '1' } })).status, 200);
    assert.deepEqual((await (await fetch(`${base}/admin/api/state`)).json()).devices, []);
  } finally {
    await server.shutdown();
  }

  // Another computer on the network gets nothing, whatever it calls itself.
  let status = 0;
  const handled = await admin(
    { socket: { remoteAddress: '192.168.1.20' }, headers: { host: 'localhost:8747' }, method: 'GET', url: '/admin/api/state' },
    {
      writeHead(code) {
        status = code;
        return { end() {} };
      },
    },
    '/admin/api/state',
  );
  assert.equal(handled, true);
  assert.equal(status, 403);
});
