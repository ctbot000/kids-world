// The dedicated server: static files (and nothing outside public/), what it
// accepts over WebSocket (ws does the protocol itself), and islands shared by
// real WebSocket clients.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import { connect } from 'node:net';
import { after, before, test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { PROTOCOL } from '../public/js/shared/room.js';
import { SPAN } from '../public/js/shared/sea-bridges.js';
import { World } from '../public/js/shared/world.js';
import { applyCells } from '../public/js/shared/tools.js';
import { createGameServer } from '../server/server.js';

let server;
let port;

before(async () => {
  server = createGameServer({ log: () => {} });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  port = server.address().port;
});

after(async () => {
  await server.shutdown();
});

// How long a test waits for the server before it gives up: only a failing
// test waits that long. A computer busy with the whole suite at once can take
// seconds to make a huge island, or to answer at all.
const PATIENCE_MS = 30000;

async function eventually(fn, timeout = PATIENCE_MS) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${fn}`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

// A WebSocket client that keeps a copy of the world, like the browser does.
class Client {
  constructor() {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.inbox = [];
    this.waiters = [];
    this.world = null;
    this.closed = new Promise((done) => this.ws.addEventListener('close', done));
    this.opened = new Promise((done, fail) => {
      this.ws.addEventListener('open', done);
      this.ws.addEventListener('error', fail);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.t === 'welcome') {
        this.world = World.decode(msg.meta, msg.blocks);
        this.you = msg.you;
        this.token = msg.token;
        this.code = msg.code;
        this.host = msg.host;
        this.fleeting = msg.fleeting;
      } else if (msg.t === 'edit' && this.world) {
        applyCells(this.world, msg.cells);
      }
      this.inbox.push(msg);
      for (const w of [...this.waiters]) w();
    });
  }

  send(msg) {
    this.ws.send(JSON.stringify(msg));
  }

  // Resolves with the first message (old or new) matching pred, and consumes it.
  next(pred, timeout = PATIENCE_MS) {
    return new Promise((done, fail) => {
      const check = () => {
        const index = this.inbox.findIndex(pred);
        if (index < 0) return false;
        const [msg] = this.inbox.splice(index, 1);
        this.waiters = this.waiters.filter((w) => w !== check);
        clearTimeout(timer);
        done(msg);
        return true;
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== check);
        fail(new Error(`timed out; inbox: ${this.inbox.map((m) => m.t).join(',')}`));
      }, timeout);
      if (!check()) this.waiters.push(check);
    });
  }

  close() {
    this.ws.close();
    return this.closed;
  }
}

async function create(name, extra = {}) {
  const c = new Client();
  await c.opened;
  c.send({ t: 'create', protocol: PROTOCOL, name, look: { animal: 'bear' }, theme: 'sunny', ...extra });
  await c.next((m) => m.t === 'welcome');
  return c;
}

async function join(code, name, extra = {}) {
  const c = new Client();
  await c.opened;
  c.send({ t: 'join', protocol: PROTOCOL, code, name, look: { animal: 'frog' }, ...extra });
  c.first = await c.next((m) => m.t === 'welcome' || m.t === 'error');
  return c;
}

const get = (path) => fetch(`http://127.0.0.1:${port}${path}`);

// fetch() normalises dot segments away; this sends the path exactly as written.
const statusOf = (path) =>
  new Promise((done, fail) => {
    request({ host: '127.0.0.1', port, path }, (res) => {
      res.resume();
      done(res.statusCode);
    })
      .on('error', fail)
      .end();
  });

test('serves the game and its info endpoint, and nothing outside public/', async () => {
  const info = await (await get('/api/info')).json();
  assert.equal(info.app, 'kids-world');
  assert.equal(info.protocol, PROTOCOL);
  const page = await get('/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>Kids World<\/title>/);
  const js = await get('/js/shared/blocks.js');
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.equal(js.headers.get('cache-control'), 'no-store');
  assert.equal(js.headers.get('x-content-type-options'), 'nosniff');
  const font = await get('/vendor/fonts/fredoka-latin-700-normal.woff2');
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.equal((await get('/nope.js')).status, 404);
  assert.equal(await statusOf('/%2e%2e%2fpackage.json'), 403);
  assert.equal(await statusOf('/..%2f..%2fpackage.json'), 403);
  assert.equal(await statusOf('/js/../../package.json'), 403);
  assert.equal(await statusOf('/js/../index.html'), 200, 'dot segments that stay inside are fine');
});

test('two friends make and visit an island and build together', async () => {
  const a = await create('Happy Panda');
  assert.match(a.code, /^\d{6}$/);
  assert.equal(a.host, a.you);
  const b = await join(a.code, 'Brave Otter');
  assert.equal(b.first.t, 'welcome');
  assert.deepEqual(b.world.blocks, a.world.blocks);
  const arrived = await a.next((m) => m.t === 'joined');
  assert.equal(arrived.player.name, 'Brave Otter');

  // A block from one appears for the other.
  const s = a.world.spawn;
  const x = Math.floor(s.x) + 2;
  const z = Math.floor(s.z) + 2;
  const y = a.world.top(x, z) + 1;
  a.send({ t: 'edit', seq: 1, kind: 'build', cells: [x, y, z, B.TOY_BRICKS[4]] });
  await a.next((m) => m.t === 'ack' && m.seq === 1);
  await b.next((m) => m.t === 'edit');
  assert.equal(b.world.get(x, y, z), B.TOY_BRICKS[4]);

  // Talking and moving reach the other one.
  b.send({ t: 'say', p: 0 });
  assert.equal((await a.next((m) => m.t === 'say')).p, 0);
  b.send({ t: 'm', s: [s.x + 1, s.y, s.z, 0.5, 1, 0] });
  const moved = await a.next((m) => m.t === 'm');
  assert.equal(moved.p, b.you);
  // The animals are on the move.
  assert.ok((await b.next((m) => m.t === 'c')).c.length > 0);

  await a.close();
  await b.close();
});

test('a friend who drops can come back with their token', async () => {
  const a = await create('Happy Panda');
  const b = await join(a.code, 'Brave Otter');
  const { you, token } = b;
  await b.close();
  await a.next((m) => m.t === 'left' && m.pid === you);
  const again = await join(a.code, 'Brave Otter', { token });
  assert.equal(again.you, you);
  await again.close();
  await a.close();
});

test('an island is made in the size asked for, and a cozy one for a size there is not', async () => {
  const huge = await create('Happy Panda', { size: 'huge' });
  assert.equal(huge.world.W, 256);
  assert.equal(huge.world.D, 256);
  const b = await join(huge.code, 'Brave Otter');
  assert.equal(b.world.W, 256, 'a friend gets the whole huge island');
  assert.deepEqual(b.world.blocks, huge.world.blocks);
  const odd = await create('Clever Fox', { size: 'galactic' });
  assert.equal(odd.world.W, 128);
  await huge.close();
  await b.close();
  await odd.close();
});

test('the owner role passes on when the owner leaves', async () => {
  const a = await create('Happy Panda');
  const b = await join(a.code, 'Brave Otter');
  await a.close();
  const handed = await b.next((m) => m.t === 'host');
  assert.equal(handed.pid, b.you);
  await b.close();
});

test('visiting a code that does not exist is refused, kindly', async () => {
  const c = await join('000000', 'Happy Panda');
  assert.equal(c.first.t, 'error');
  assert.equal(c.first.code, 'missing');
  await c.closed;
});

test('an island file can be opened on the server', async () => {
  const a = await create('Happy Panda');
  const x = Math.floor(a.world.spawn.x);
  const z = Math.floor(a.world.spawn.z) + 3;
  const y = a.world.top(x, z) + 1;
  a.send({ t: 'edit', seq: 1, kind: 'build', cells: [x, y, z, B.LAMP] });
  await a.next((m) => m.t === 'ack');
  const room = server.rooms.get(a.code).room;
  const save = JSON.parse(JSON.stringify(room.exportSave()));
  const c = await create('Clever Fox', { save });
  assert.notEqual(c.code, a.code);
  assert.equal(c.world.get(x, y, z), B.LAMP);
  const broken = new Client();
  await broken.opened;
  broken.send({ t: 'create', protocol: PROTOCOL, name: 'Clever Fox', save: { app: 'nope' } });
  assert.equal((await broken.next((m) => m.t === 'error')).code, 'load');
  await a.close();
  await c.close();
});

test('an island is seen from the far end of a sea bridge to it, and walked onto from there, over the same connection', async () => {
  const a = await create('Happy Panda');
  const room = server.rooms.get(a.code).room;
  const w = room.world;
  const z = Math.floor(w.D / 2);
  const y = w.sea + 2;
  for (let q = -2; q <= 2; q++) w.set(w.W - 1, y - 1, z + q, B.PLANKS);
  w.set(w.W - 1, y, z, B.turnedTo(B.SEA_BRIDGE, 2));
  a.send({ t: 'bridge', at: [w.W - 1, y, z], to: { code: '654321', name: 'Candy Bay', theme: 'candy' } });
  await a.next((m) => m.t === 'bridge');
  const peek = async (code, from) => {
    const c = new Client();
    await c.opened;
    c.send({ t: 'peek', protocol: PROTOCOL, code, from });
    c.first = await c.next((m) => m.t === 'welcome' || m.t === 'error');
    return c;
  };
  const nowhere = await peek('999999', '654321');
  assert.equal(nowhere.first.code, 'missing');
  const stranger = await peek(a.code, '111111');
  assert.equal(stranger.first.code, 'unjoined');
  const c = await peek(a.code, '654321');
  assert.equal(c.first.you, -1);
  assert.equal(room.players.size, 1, 'nobody new');
  c.send({ t: 'join', protocol: PROTOCOL, name: 'Clever Fox', look: { animal: 'fox' }, arrive: { x: w.W + SPAN - 0.5, y, z: z + 0.5, yaw: 0 } });
  const welcome = await c.next((m) => m.t === 'welcome');
  assert.ok(welcome.you > 0);
  const came = await a.next((m) => m.t === 'joined');
  assert.deepEqual(came.player.s.slice(0, 3), [w.W + SPAN - 0.5, y, z + 0.5]);
  await a.close();
  await c.close();
  await stranger.close();
});

// ---------------------------------------------------------------- raw frames

function rawSocket() {
  return new Promise((done) => {
    const socket = connect(port, '127.0.0.1', () => done(socket));
  });
}

function handshake(key = randomBytes(16).toString('base64')) {
  return [
    'GET /ws HTTP/1.1',
    `Host: 127.0.0.1:${port}`,
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Key: ${key}`,
    'Sec-WebSocket-Version: 13',
    '',
    '',
  ].join('\r\n');
}

function maskedFrame(text, { fin = true, opcode = 1, mask = true } = {}) {
  const payload = Buffer.from(text);
  const key = randomBytes(4);
  const header = [];
  header.push((fin ? 0x80 : 0) | opcode);
  if (payload.length < 126) header.push((mask ? 0x80 : 0) | payload.length);
  else header.push((mask ? 0x80 : 0) | 126, payload.length >> 8, payload.length & 255);
  const body = Buffer.from(payload);
  if (mask) for (let i = 0; i < body.length; i++) body[i] ^= key[i & 3];
  return Buffer.concat([Buffer.from(header), mask ? key : Buffer.alloc(0), body]);
}

function readAll(socket, until, timeout = PATIENCE_MS) {
  return new Promise((done, fail) => {
    let data = Buffer.alloc(0);
    const timer = setTimeout(() => fail(new Error(`timed out with ${data.length} bytes`)), timeout);
    const onData = (chunk) => {
      data = Buffer.concat([data, chunk]);
      if (until(data)) {
        clearTimeout(timer);
        socket.off('data', onData);
        done(data);
      }
    };
    socket.on('data', onData);
  });
}

test('frames sent in the same packet as the handshake are not lost', async () => {
  const socket = await rawSocket();
  const hello = JSON.stringify({ t: 'ping' });
  socket.write(Buffer.concat([Buffer.from(handshake()), maskedFrame(hello)]));
  const data = await readAll(socket, (d) => d.includes('pong'));
  assert.match(data.toString('latin1'), /101 Switching Protocols/);
  socket.destroy();
});

// Opens a connection and returns the code of the close frame the server
// answers `frame` with.
async function closeCodeFor(frame) {
  const socket = await rawSocket();
  socket.write(handshake());
  await readAll(socket, (d) => d.includes('\r\n\r\n'));
  socket.write(frame);
  const closing = await readAll(socket, (d) => d.length >= 4 && d[0] === 0x88);
  socket.destroy();
  return closing.readUInt16BE(2);
}

test('binary messages, and messages over 4 MB, close the connection', async () => {
  assert.equal(await closeCodeFor(maskedFrame('{"t":"ping"}', { opcode: 2 })), 1003);
  // Only the header of a 5 MB message: it is refused before the rest is sent.
  const header = Buffer.from([0x81, 0x80 | 127, 0, 0, 0, 0, 0, 0x50, 0, 0]);
  assert.equal(await closeCodeFor(Buffer.concat([header, randomBytes(4)])), 1009);
  // And the server is still there for everyone else.
  const a = await create('Happy Panda');
  await a.close();
});

test('a malformed handshake gets a 400, and anywhere but /ws a 404', async () => {
  const answer = async (request) => {
    const socket = await rawSocket();
    socket.write(request);
    const data = await readAll(socket, (d) => d.includes('\r\n\r\n'));
    socket.destroy();
    return data.toString().split('\r\n')[0];
  };
  assert.match(await answer(handshake().replace(/Sec-WebSocket-Key: .*\r\n/, '')), /400 Bad Request/);
  assert.match(await answer(handshake().replace('GET /ws', 'GET /nope')), /404 Not Found/);
  // A path URL cannot parse used to throw in the upgrade handler and end the process.
  assert.match(await answer(handshake().replace('GET /ws', 'GET //[')), /404 Not Found/);
});

test('an island made here says it is kept for a while only, and whether one is here still is there for the asking', async () => {
  const a = await create('Happy Panda');
  assert.equal(a.fleeting, true);
  const there = async (code) => (await (await get(`/api/island?code=${code}`)).json()).there;
  await a.close();
  assert.equal(await there(a.code), true, 'with nobody on it');
  server.rooms.get(a.code).room.close();
  server.rooms.delete(a.code);
  assert.equal(await there(a.code), false);
  assert.equal(await there(''), false);
});

test('the open islands are listed, those with a passcode marked, and only the right passcode lets a new visitor in', async () => {
  const a = await create('Happy Panda', { name: 'Bunny Bay', size: 'big' });
  const b = await create('Brave Otter', { name: 'Candy Cove', theme: 'candy' });
  const c = await create('Clever Fox', { name: 'Shut Shore' });
  b.send({ t: 'host', cmd: 'passcode', passcode: '4821' });
  assert.equal((await b.next((m) => m.t === 'passcode')).passcode, '4821');
  c.send({ t: 'host', cmd: 'settings', settings: { locked: true } });
  await c.next((m) => m.t === 'settings');
  const listed = async () => (await (await get('/api/islands')).json()).islands.filter((i) => [a.code, b.code, c.code].includes(i.code));
  assert.deepEqual(
    (await listed()).map((i) => [i.name, i.theme, i.size, i.players, i.passcode]).sort(),
    [
      ['Bunny Bay', 'sunny', 'big', 1, false],
      ['Candy Cove', 'candy', 'small', 1, true],
    ],
  );

  const stranger = await join(b.code, 'Sleepy Owl');
  assert.equal(stranger.first.code, 'passcode');
  await stranger.close();
  const wrong = await join(b.code, 'Sleepy Owl', { passcode: '1111' });
  assert.equal(wrong.first.wrong, true);
  await wrong.close();
  const friend = await join(b.code, 'Sleepy Owl', { passcode: '4821' });
  assert.equal(friend.first.t, 'welcome');
  assert.equal(friend.first.settings.passcode, true);
  assert.equal(friend.first.passcode, undefined, 'only the owner hears it');
  assert.equal((await listed()).find((i) => i.code === b.code).players, 2);

  // Nobody on an island: off the list once the server hears they have gone
  // (it is kept a while, for them to come back).
  await a.close();
  await eventually(async () => !(await listed()).some((i) => i.code === a.code));
  await friend.close();
  await b.close();
  await c.close();
});
