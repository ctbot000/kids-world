// The keeper's admin pages, at /admin/: what it has kept and from whom, with
// downloads of any day's copy and deletes, and players' logins: a new
// password for a player who forgot theirs, no login at all, or the copies of
// a device that is gone moved into a player's login, and a player taken out
// of the ranking, or put back, and where each player was last seen from: the
// IP address (a local one for a player on this computer's own network, and
// an IPv6 one's IPv4 address too, when known) and,
// from geoip-lite's offline database (no address leaves this computer),
// roughly where that is; the isle's own world of each player, beside their
// profile; and the AI friend's settings, the islands it is on
// and what is said there, how its model answers and what it did lately
// (friend.js), with a line to say there as its own, a line to say to it that
// its model answers, and a button to send it home from an island, and its
// model log: what it asked the model lately, word for word, and what came
// back, and the tokens its models took a day at a time; and the problems
// players told of, each with a picture of their screen, to look into, mark
// done and delete; the visitors' log, of the pages that came by with no
// login (when, how often, from where and on what), to clear; and what is on every TV in the game (a YouTube video, or
// a video on this computer, which the admin page itself plays to them: see
// shared/broadcast.js); screen time, every player locked at once (see
// shared/lock.js); the islands being played now, each to watch unseen (see
// shared/watch.js); and CTB, the company whose workers do real work on
// this project (ctb.js): its settings, its workers and what they are doing,
// its task board (GitHub issues) with a form for a new task, the workers'
// proposals to approve or turn down, and their pull requests; and Adventure
// Isle's games (server/adventure.js), each to start over from stage 1 or remove,
// and a new one to start, and how players liked each episode of its story
// (shared/ratings.js); and how long the tests took before each push to
// main, and each test file in them (test-runs.js). Only for this computer: requests from other
// machines, or under any other host name (a DNS rebinding page), are
// refused, and changes need a header no other site's page can send.
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import send from 'send';
import { RUNS_EACH } from './adventure.js';
import { isLoopbackIp, isPublicIp, KeepError } from './keeper.js';
import { TestRuns } from './test-runs.js';

const ADMIN_DIR = fileURLToPath(new URL('./admin/', import.meta.url));
const PAGES = {
  '/admin/': 'index.html',
  '/admin/admin.js': 'admin.js',
  '/admin/admin.css': 'admin.css',
  '/admin/tv.js': 'tv.js',
  '/admin/ctb.js': 'ctb.js',
  '/admin/ctb-sessions.js': 'ctb-sessions.js',
  '/admin/tabs.js': 'tabs.js',
  '/admin/islands.js': 'islands.js',
  '/admin/isle.js': 'isle.js',
  '/admin/tests.js': 'tests.js',
};
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_NAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

// geoip-lite holds its database in memory (about 100 MB): loaded only once
// there is an address to look up.
let geoip = null;
async function place(ip) {
  if (!ip) return null;
  if (!isPublicIp(ip)) return { local: isLoopbackIp(ip) ? 'computer' : 'network' };
  geoip ??= import('geoip-lite').then((m) => m.default);
  const found = (await geoip).lookup(ip);
  return found ? { country: found.country, region: found.region, city: found.city, timezone: found.timezone } : null;
}

const isLocal = (req) => LOOPBACK.has(req.socket.remoteAddress) && LOCAL_NAMES.has(String(req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase());

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
}

// A small JSON body, or null.
async function readJson(req, limit = 4096) {
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) return null;
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    return null;
  }
}

// A file, never cached, with any extra headers (a download's file name).
// Its folder is send's root: as a path, ~/.kids-world would be a dotfile.
function sendFile(req, res, file, extra = {}) {
  send(req, `/${encodeURIComponent(basename(file))}`, { root: dirname(file), cacheControl: false })
    .on('headers', (res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      for (const [name, value] of Object.entries(extra)) res.setHeader(name, value);
    })
    .on('error', (error) => {
      if (res.headersSent) res.destroy();
      else json(res, error.statusCode === 404 ? 404 : 500, { error: error.statusCode === 404 ? 'Not found' : error.message });
    })
    .pipe(res);
}

// The AI friend: GET what it is up to, GET /llm for its model log, GET
// /photos/<file> a picture of something it built, PUT settings, POST /check
// to see whether its model is there now, POST /visits/<code>/home to send it home,
// POST /visits/<code>/say { text } to have it say something there, and
// POST /visits/<code>/chat { text } to say something to it there, which its
// model answers.
async function friendApiFor(friend, req, res, rest) {
  if (!friend) return json(res, 404, { error: 'The AI friend does not run here.' });
  if (rest === '') {
    if (req.method === 'GET') return json(res, 200, await friend.status());
    if (req.method !== 'PUT') return res.writeHead(405, { Allow: 'GET, PUT' }).end();
    try {
      await friend.change(await readJson(req));
      return json(res, 200, await friend.status());
    } catch (error) {
      return json(res, error instanceof KeepError ? 400 : 500, { error: error.message });
    }
  }
  if (rest === '/llm') {
    if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
    return json(res, 200, { calls: friend.calls() });
  }
  const photo = /^\/photos\/([\w-]+\.jpg)$/.exec(rest);
  if (photo) {
    if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
    const file = friend.photos?.file(photo[1]);
    return file ? sendFile(req, res, file, { 'Cache-Control': 'private, max-age=31536000, immutable' }) : json(res, 404, { error: 'No such picture.' });
  }
  if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
  if (rest === '/check') {
    await friend.check();
    return json(res, 200, await friend.status());
  }
  const visit = /^\/visits\/([^/]+)\/(home|say|chat)$/.exec(rest);
  if (!visit) return json(res, 404, { error: 'Not found' });
  if (visit[2] === 'home') {
    const ok = friend.sendHome(visit[1]);
    return json(res, ok ? 200 : 404, { ok });
  }
  // A line for it to say there, as its own words; or a line said to it, as a
  // player's, which its model answers.
  const spoken = (await readJson(req))?.text;
  const problem = visit[2] === 'say' ? friend.say(visit[1], spoken) : friend.chat(visit[1], spoken);
  if (problem === null) return json(res, 404, { error: 'It is not on that island.' });
  return problem ? json(res, 400, { error: problem }) : json(res, 200, { ok: true });
}

// CTB (ctb.js): GET what its workers are doing, PUT settings, POST /tasks
// { title, body } for a new task (a GitHub issue), POST /proposals/<n>/approve
// or /reject, POST /propose for a worker to propose a task now, and POST
// /check to look at GitHub and the model again. GET /runs/<id> is one of
// the workers' run logs (ctb-runs.js), whole or (?from=n) its events from
// the n-th on, with how it goes now while a worker is on it; /runs/<id>.txt
// the same as a plain-text transcript, to download; and
// /runs/<id>/pictures/<file> a picture kept with it. POST /runs/<id>/message
// { text } sends the worker on that task a word, and /runs/<id>/stop stops it.
async function ctbApiFor(ctb, req, res, rest) {
  if (!ctb) return json(res, 404, { error: 'CTB does not run here.' });
  try {
    const picture = /^\/runs\/([\w-]+)\/pictures\/(p\d+\.(?:jpg|png))$/.exec(rest);
    if (picture) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      const file = await ctb.picture(picture[1], picture[2]);
      // Never changed once saved.
      return file ? sendFile(req, res, file, { 'Cache-Control': 'private, max-age=31536000, immutable' }) : json(res, 404, { error: 'No such picture.' });
    }
    const act = /^\/runs\/([\w-]+)\/(message|stop)$/.exec(rest);
    if (act) {
      if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
      if (act[2] === 'stop') return json(res, 200, { live: ctb.halt(act[1]) });
      const body = await readJson(req, 64 * 1024);
      return json(res, 200, { live: ctb.say(act[1], body?.text) });
    }
    if (rest.startsWith('/runs/')) {
      if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
      const run = /^\/runs\/([\w-]+?)(\.txt)?$/.exec(rest);
      const from = Math.max(0, Number.parseInt(new URL(req.url, 'http://localhost').searchParams.get('from') ?? '0', 10) || 0);
      const found = run && (await ctb.run(run[1], { text: Boolean(run[2]), from }));
      if (!found) return json(res, 404, { error: 'No such run.' });
      if (!run[2]) return json(res, 200, found);
      return res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="ctb-run-${run[1]}.txt"` }).end(found);
    }
    if (rest === '') {
      if (req.method === 'GET') return json(res, 200, await ctb.status());
      if (req.method !== 'PUT') return res.writeHead(405, { Allow: 'GET, PUT' }).end();
      await ctb.change(await readJson(req));
      return json(res, 200, await ctb.status());
    }
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    if (rest === '/tasks') {
      const body = await readJson(req, 64 * 1024);
      return json(res, 200, await ctb.addTask(body?.title, body?.body));
    }
    if (rest === '/propose') return json(res, 200, await ctb.propose());
    if (rest === '/check') {
      await ctb.check();
      return json(res, 200, await ctb.status());
    }
    const proposal = /^\/proposals\/(\d+)\/(approve|reject)$/.exec(rest);
    if (!proposal) return json(res, 404, { error: 'Not found' });
    await (proposal[2] === 'approve' ? ctb.approve(Number(proposal[1])) : ctb.reject(Number(proposal[1])));
    return json(res, 200, { ok: true });
  } catch (error) {
    return json(res, error instanceof KeepError ? 400 : 500, { error: error.message });
  }
}

// Adventure Isle's games (server/adventure.js), under /admin/api/isle: GET
// them; POST /games starts a new one from stage 1 (POST /episodes/<n>/games
// from the first stage of that episode); POST /games/<id>/reset starts one
// over from stage 1 of its episode, and DELETE /games/<id> removes it, whoever
// is on it sent on (to its stage 1, or to another game). Each answers with
// the games as they are now.
async function isleApiFor(isle, req, res, rest) {
  if (!isle) return json(res, 404, { error: 'Adventure Isle is not kept here.' });
  const games = () => ({ games: isle.adminList(), each: RUNS_EACH });
  if (rest === '') {
    if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
    return json(res, 200, games());
  }
  if (rest === '/games') {
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    const started = isle.newRun('');
    return json(res, started.error ? 409 : 200, { ...games(), ...started });
  }
  const fresh = /^\/episodes\/(\d+)\/games$/.exec(rest);
  if (fresh) {
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    const started = isle.newRun('', undefined, Number(fresh[1]));
    return json(res, started.error ? 409 : 200, { ...games(), ...started });
  }
  const one = /^\/games\/(\d+)(\/reset)?$/.exec(rest);
  if (!one) return json(res, 404, { error: 'Not found' });
  const id = Number(one[1]);
  if (one[2]) {
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    const to = isle.resetRun(id);
    return json(res, to ? 200 : 404, to ? { ...games(), to } : { error: 'No such game.' });
  }
  if (req.method !== 'DELETE') return res.writeHead(405, { Allow: 'DELETE' }).end();
  const to = isle.removeRun(id);
  return json(res, to ? 200 : 404, to ? { ...games(), to } : { error: 'No such game.' });
}

// The tests' runs before each push to main (test-runs.js), under
// /admin/api/tests: GET them in brief, with how long one usually takes and
// each test file's time in the latest that passed; GET /<id> one run whole,
// with the time of each of its test files.
async function testsApiFor(tests, req, res, rest) {
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();
  if (rest === '') return json(res, 200, await tests.summary());
  const one = /^\/([\w-]+)$/.exec(rest);
  const run = one && (await tests.run(one[1]));
  return run ? json(res, 200, run) : json(res, 404, { error: 'No such run.' });
}

// Returns a handler: (req, res, pathname) => true when it answered. isle: the
// server's Adventure Isle (server/adventure.js PublicAdventure), when asked.
// tests: the tests' runs before each push, from the data folder's test-runs/.
export function adminHandler({ store, keeper = null, friend = null, ctb = null, isle = () => null, dataDir = store.dir, tests = new TestRuns({ dir: dataDir }) }) {
  const friendApi = (req, res, rest) => friendApiFor(friend, req, res, rest);
  return async function admin(req, res, pathname) {
    if (pathname !== '/admin' && !pathname.startsWith('/admin/')) return false;
    if (!isLocal(req)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('The keeper’s pages are only for the computer it runs on.');
      return true;
    }
    if (pathname === '/admin') {
      res.writeHead(301, { Location: '/admin/' }).end();
      return true;
    }
    const page = PAGES[pathname];
    if (page) {
      if (req.method !== 'GET' && req.method !== 'HEAD') res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      else sendFile(req, res, join(ADMIN_DIR, page));
      return true;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers['x-kids-world-admin'] !== '1') {
      json(res, 403, { error: 'Missing the admin header.' });
      return true;
    }
    const url = new URL(req.url, 'http://localhost');
    if (pathname === '/admin/api/state' && req.method === 'GET') {
      json(res, 200, {
        keeper: keeper?.status() ?? null,
        dataDir,
        bytes: store.bytes,
        maxBytes: store.maxBytes,
        keepDays: store.keepDays,
        // An IPv6 address's IPv4 one, where there is one, places it better.
        devices: await Promise.all((await store.devices()).map(async (d) => ({ ...d, place: await place(d.ip4 && isPublicIp(d.ip4) ? d.ip4 : d.ip) }))),
        reports: await store.reports(),
        visitors: await Promise.all((await store.visitors()).map(async (v) => ({ ...v, place: await place(v.ip4 && isPublicIp(v.ip4) ? v.ip4 : v.ip) }))),
      });
      return true;
    }
    if (pathname === '/admin/api/ratings') {
      // GET every player's stars for the isle's episodes, the latest first.
      if (req.method !== 'GET') res.writeHead(405, { Allow: 'GET' }).end();
      else json(res, 200, { ratings: await store.ratings() });
      return true;
    }
    if (pathname === '/admin/api/visitors') {
      // DELETE empties the visitors' log.
      if (req.method !== 'DELETE') res.writeHead(405, { Allow: 'DELETE' }).end();
      else {
        await store.clearVisitors();
        json(res, 200, { ok: true });
      }
      return true;
    }
    if (pathname === '/admin/api/tv' || pathname === '/admin/api/tv/alive') {
      // PUT a broadcast on every TV, DELETE it, and POST /alive from the
      // admin page playing a video to them, every few seconds while it does.
      if (!keeper) json(res, 404, { error: 'The keeper does not run here.' });
      else if (pathname === '/admin/api/tv/alive') {
        if (req.method !== 'POST') res.writeHead(405, { Allow: 'POST' }).end();
        else json(res, 200, { on: keeper.tvAlive() });
      } else if (req.method === 'PUT') {
        try {
          json(res, 200, { tv: keeper.setTv(await readJson(req)) });
        } catch (error) {
          json(res, error instanceof KeepError ? 400 : 500, { error: error.message });
        }
      } else if (req.method === 'DELETE') {
        keeper.setTv(null);
        json(res, 200, { tv: null });
      } else res.writeHead(405, { Allow: 'PUT, DELETE' }).end();
      return true;
    }
    if (pathname === '/admin/api/islands') {
      // The islands being played now, open to friends or not (hidden), each
      // with a ticket to watch it unseen (POST).
      if (!keeper) json(res, 404, { error: 'The keeper does not run here.' });
      else if (req.method === 'GET') json(res, 200, { islands: keeper.allIslands() });
      else res.writeHead(405, { Allow: 'GET' }).end();
      return true;
    }
    const watch = /^\/admin\/api\/islands\/([^/]+)\/watch$/.exec(pathname);
    if (watch) {
      if (!keeper) json(res, 404, { error: 'The keeper does not run here.' });
      else if (req.method !== 'POST') res.writeHead(405, { Allow: 'POST' }).end();
      else {
        const ticket = await keeper.watchTicket(watch[1]);
        // The islands are peer to peer, through the keeper's signaling server.
        if (ticket) json(res, 200, { code: watch[1], ticket, ...(keeper.signal ? { signal: keeper.signal } : {}) });
        else json(res, 404, { error: 'That island is not being played now.' });
      }
      return true;
    }
    if (pathname === '/admin/api/lock') {
      // Screen time: PUT locks every player, DELETE unlocks them.
      if (!keeper) json(res, 404, { error: 'The keeper does not run here.' });
      else if (req.method === 'PUT' || req.method === 'DELETE') json(res, 200, { lock: await keeper.setLock(req.method === 'PUT') });
      else res.writeHead(405, { Allow: 'PUT, DELETE' }).end();
      return true;
    }
    if (pathname === '/admin/api/isle' || pathname.startsWith('/admin/api/isle/')) {
      await isleApiFor(isle(), req, res, pathname.slice('/admin/api/isle'.length));
      return true;
    }
    if (pathname === '/admin/api/ctb' || pathname.startsWith('/admin/api/ctb/')) {
      await ctbApiFor(ctb, req, res, pathname.slice('/admin/api/ctb'.length));
      return true;
    }
    if (pathname === '/admin/api/friend' || pathname.startsWith('/admin/api/friend/')) {
      await friendApi(req, res, pathname.slice('/admin/api/friend'.length));
      return true;
    }
    if (pathname === '/admin/api/tests' || pathname.startsWith('/admin/api/tests/')) {
      await testsApiFor(tests, req, res, pathname.slice('/admin/api/tests'.length));
      return true;
    }
    const report = /^\/admin\/api\/reports\/([^/]+)(?:\/(picture|seen))?$/.exec(pathname);
    if (report) {
      // A problem a player told of: the picture of their screen, marked
      // looked into (or not), or deleted.
      const [, id, part] = report;
      if (part === 'picture') {
        const file = req.method === 'GET' || req.method === 'HEAD' ? await store.reportPicture(id) : null;
        if (file) sendFile(req, res, file);
        else if (req.method !== 'GET' && req.method !== 'HEAD') res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        else json(res, 404, { error: 'No such picture' });
      } else if (part === 'seen') {
        if (req.method !== 'PUT') res.writeHead(405, { Allow: 'PUT' }).end();
        else {
          const ok = await store.setReportSeen(id, (await readJson(req))?.on !== false);
          json(res, ok ? 200 : 404, { ok });
        }
      } else if (req.method === 'DELETE') {
        const ok = await store.deleteReport(id);
        json(res, ok ? 200 : 404, { ok });
      } else res.writeHead(405, { Allow: 'DELETE' }).end();
      return true;
    }
    const move = /^\/admin\/api\/devices\/([^/]+)\/move$/.exec(pathname);
    if (move) {
      // A device's copies (one that is gone, say) into a player's login.
      if (req.method !== 'POST') res.writeHead(405, { Allow: 'POST' }).end();
      else {
        const body = await readJson(req);
        try {
          json(res, 200, { ok: true, islands: await store.adoptDevice(move[1], body?.to) });
        } catch (error) {
          json(res, error instanceof KeepError ? 400 : 500, { error: error.message });
        }
      }
      return true;
    }
    const ranked = /^\/admin\/api\/devices\/([^/]+)\/ranked$/.exec(pathname);
    if (ranked) {
      // A player out of the ranking (a name that should not be there, say), or back in.
      if (req.method !== 'PUT') res.writeHead(405, { Allow: 'PUT' }).end();
      else {
        const body = await readJson(req);
        const ok = await store.setRanked(ranked[1], body?.on !== false);
        json(res, ok ? 200 : 404, { ok });
      }
      return true;
    }
    const unlimited = /^\/admin\/api\/devices\/([^/]+)\/unlimited$/.exec(pathname);
    if (unlimited) {
      // A test player whose coins never run out, or an ordinary one again.
      if (req.method !== 'PUT') res.writeHead(405, { Allow: 'PUT' }).end();
      else {
        const body = await readJson(req);
        const ok = await store.setUnlimited(unlimited[1], body?.on === true);
        json(res, ok ? 200 : 404, { ok });
      }
      return true;
    }
    const login = /^\/admin\/api\/devices\/([^/]+)\/login$/.exec(pathname);
    if (login) {
      const [, device] = login;
      if (req.method === 'PUT') {
        // A new password, or a login with a username, if there was none; the devices logged in stay so.
        const body = await readJson(req);
        try {
          const username = typeof body?.username === 'string' ? body.username : null;
          await store.makeLogin(device, body?.password, null, { session: false, username });
          json(res, 200, { ok: true });
        } catch (error) {
          json(res, error instanceof KeepError ? 400 : 500, { error: error.message });
        }
      } else if (req.method === 'DELETE') {
        // Every device logged in to it is logged out.
        const ok = await store.removeLogin(device);
        json(res, ok ? 200 : 404, { ok });
      } else res.writeHead(405, { Allow: 'PUT, DELETE' }).end();
      return true;
    }
    const m = /^\/admin\/api\/devices\/([^/]+)(?:\/islands\/([^/]+))?$/.exec(pathname);
    if (!m) {
      json(res, 404, { error: 'Not found' });
      return true;
    }
    const [, device, island] = m;
    if (island && (req.method === 'GET' || req.method === 'HEAD')) {
      const file = await store.islandFile(device, island, url.searchParams.get('day'));
      if (!file) {
        json(res, 404, { error: 'No such copy' });
        return true;
      }
      const extra = {};
      if (url.searchParams.has('download')) {
        const info = await store.islandInfo(device, island);
        const name = String(info?.name ?? 'island').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'island';
        const day = file.slice(-15, -5);
        extra['Content-Disposition'] = `attachment; filename="${name}-${day}.kidsworld.json"`;
      }
      sendFile(req, res, file, extra);
      return true;
    }
    if (req.method === 'DELETE') {
      const ok = island ? await store.deleteIsland(device, island) : await store.deleteDevice(device);
      json(res, ok ? 200 : 404, { ok });
      return true;
    }
    res.writeHead(405, { Allow: island ? 'GET, HEAD, DELETE' : 'DELETE' }).end();
    return true;
  };
}
