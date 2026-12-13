// The islands at the far ends of the sea bridges of the island you are on
// (shared/sea-bridges.js), as this page knows them: for the bridges to be
// drawn whole, the islands across the sea as they are, and walked across.
//
// One of your own islands, kept in this browser, is as it was saved (it is
// not open: you open it as you walk onto it). Anyone else's is seen live,
// from its own page or the server, unseen (room.js peek) — so long as one
// of its own sea bridges leads back here, its owner having joined the two —
// and kept up as it changes, ready for you to walk onto it (join). While it
// cannot be seen, it is only as it looked (its look, which the sea bridge's
// arch keeps).
import { unpackBridges } from './shared/bridges.js';
import { advanceTime } from './shared/env.js';
import { raiseColumn, isGrow } from './shared/grow.js';
import { unpackMicro } from './shared/micro.js';
import { PROTOCOL } from './shared/room.js';
import { lanesOf, setLanes } from './shared/sea-bridges.js';
import { applyCells } from './shared/tools.js';
import { World } from './shared/world.js';

// How long before looking again at an island that could not be seen.
const RETRY_MS = 20000;

// The cells whose blocks differ between two worlds the same size, as
// [x, y, z, id] runs of `b`'s blocks.
export function diffCells(a, b) {
  const out = [];
  const { H, D } = b;
  const x = a.blocks;
  const y = b.blocks;
  for (let i = 0; i < y.length; i++) {
    if (x[i] === y[i]) continue;
    out.push(Math.floor(i / (D * H)), i % H, Math.floor(i / H) % D, y[i]);
  }
  return out;
}

// A world from what an island says of itself (its save, or its welcome),
// with its sea bridges' lanes: { world, bridges }.
function worldOf(said, code) {
  const world = World.decode(said.meta, said.blocks);
  unpackMicro(world, said.micro);
  const bridges = unpackBridges(said.bridges, { world, here: code });
  setLanes(world, lanesOf(world, bridges));
  return { world, bridges };
}

const sameSize = (a, b) => a.W === b.W && a.H === b.H && a.D === b.D && a.sea === b.sea;

// An island's time of day and weather from what it says of them, or null.
const envOf = (e) => (e && Number.isFinite(e.time) ? { time: e.time, weather: typeof e.weather === 'string' ? e.weather : 'clear', mode: typeof e.mode === 'string' ? e.mode : 'cycle' } : null);

// Each far island is { code, own, world, bridges, lanes, env, settings,
// ready, why, link, joining, version }: own, one of yours; world, its
// world (null while not known) and lanes its sea bridges' (world.lanes);
// env its time of day and weather ({ time, weather, mode }: room.js
// envMessage) when known, going on as it does there; ready,
// whether it can be walked onto now, and why not ('closed': not open;
// 'unjoined': none of its sea bridges leads back here; 'busy'); version,
// counting the worlds it has had (one replaced, not changed, is new).
//
// Events: change ({ far }: anything of it), cells ({ far, cells }: its
// blocks), joined ({ far, msg }: the island let you in, msg its welcome)
// and refused ({ far, msg }: it would not, msg its error).
export class FarIslands extends EventTarget {
  // here: the island you are on, its code. own(code): the save of one of
  // your islands by its code, or null. connect(code): a link to see any
  // other with (net.js), not started.
  constructor({ here, own, connect }) {
    super();
    this.here = here;
    this.own = own;
    this.connect = connect;
    this.islands = new Map();
    this.closed = false;
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  get(code) {
    return this.islands.get(code) ?? null;
  }

  // The islands the sea bridges here lead to now, by their codes: one not
  // known yet is looked for; one no longer led to is let go.
  set(codes) {
    if (this.closed) return;
    const keep = new Set(codes);
    for (const code of keep) if (!this.islands.has(code)) this.add(code);
    for (const [code, far] of this.islands) if (!keep.has(code)) this.drop(far);
  }

  // One known already (the island you just walked over from), as it was
  // then: { world, bridges, env }. Yours stays so; anyone else's is seen
  // live from now on, as any is.
  seed(code, { world, bridges, env = null }) {
    env = envOf(env);
    if (this.closed) return;
    const old = this.islands.get(code);
    if (old) this.drop(old);
    const own = Boolean(this.own(code));
    const far = { code, own, world, bridges, lanes: world.lanes, env, settings: null, ready: own, why: own ? '' : 'closed', link: null, joining: false, version: 1, timer: 0 };
    this.islands.set(code, far);
    if (!own) this.look(far);
    this.emit('change', { far });
  }

  add(code) {
    const save = this.own(code);
    const far = { code, own: Boolean(save), world: null, bridges: [], lanes: [], env: null, settings: null, ready: false, why: 'closed', link: null, joining: false, version: 0, timer: 0 };
    this.islands.set(code, far);
    if (!save) {
      this.look(far);
      return;
    }
    try {
      const { world, bridges } = worldOf(save, code);
      Object.assign(far, { world, bridges, lanes: world.lanes, ready: true, why: '', version: 1 });
      if (save.env) far.env = envOf({ ...save.env, mode: save.settings?.day });
    } catch {
      far.why = 'closed';
    }
    this.emit('change', { far });
  }

  // Seeing it, unseen, from its own page (or the server).
  look(far) {
    if (this.closed || this.islands.get(far.code) !== far) return;
    clearTimeout(far.timer);
    const link = this.connect(far.code);
    if (!link) return;
    far.link = link;
    link.addEventListener('message', (e) => far.link === link && this.heard(far, e.detail));
    link.addEventListener('status', (e) => {
      if (far.link !== link || e.detail.state === 'online' || !far.ready) return;
      far.ready = false;
      far.why = 'closed';
      this.emit('change', { far });
    });
    link.start(() => ({ t: 'peek', protocol: PROTOCOL, from: this.here, code: far.code }));
  }

  // Again a little later.
  retry(far) {
    const link = far.link;
    far.link = null;
    link?.close();
    clearTimeout(far.timer);
    far.timer = setTimeout(() => this.look(far), RETRY_MS);
  }

  heard(far, msg) {
    switch (msg.t) {
      case 'welcome':
        // Let in, walking over (join): off over there.
        if (msg.you !== -1) {
          far.joining = false;
          this.emit('joined', { far, msg });
        } else this.welcomed(far, msg);
        break;
      case 'edit':
        this.edited(far, msg.cells);
        break;
      case 'land':
        if (far.world && isGrow(far.world) && Number.isInteger(msg.x) && Number.isInteger(msg.z) && far.world.inBounds(msg.x, 0, msg.z)) this.emit('cells', { far, cells: raiseColumn(far.world, msg.x, msg.z) });
        break;
      case 'bridge':
        this.bridgeHeard(far, msg);
        break;
      case 'env':
        far.env = envOf(msg) ?? far.env;
        break;
      case 'settings':
        far.settings = msg.settings ?? null;
        break;
      case 'error':
        if (far.joining) {
          far.joining = false;
          this.emit('refused', { far, msg });
          return;
        }
        // Not to be seen from here (none of its sea bridges leads back
        // here, say): looked at again later.
        far.ready = false;
        far.why = msg.code === 'unjoined' ? 'unjoined' : msg.code === 'busy' ? 'busy' : 'closed';
        this.retry(far);
        this.emit('change', { far });
        break;
      default:
        break;
    }
  }

  // Seen: as it is now. The same island as before (seen again, or as you
  // left it) changes only where it changed.
  welcomed(far, msg) {
    let fresh;
    try {
      fresh = worldOf(msg, far.code);
    } catch {
      return;
    }
    const old = far.world;
    if (old && sameSize(old, fresh.world)) {
      const cells = diffCells(old, fresh.world);
      old.blocks.set(fresh.world.blocks);
      old.micro = fresh.world.micro;
      Object.assign(old, { name: fresh.world.name, theme: fresh.world.theme, spawn: fresh.world.spawn, seed: fresh.world.seed });
      setLanes(old, lanesOf(old, fresh.bridges));
      far.bridges = fresh.bridges;
      far.lanes = old.lanes;
      if (cells.length) this.emit('cells', { far, cells });
    } else {
      far.world = fresh.world;
      far.bridges = fresh.bridges;
      far.lanes = fresh.world.lanes;
      far.version++;
    }
    far.env = envOf(msg.env) ?? far.env;
    far.settings = msg.settings ?? null;
    far.ready = true;
    far.why = '';
    this.emit('change', { far });
  }

  edited(far, cells) {
    const w = far.world;
    if (!w || !Array.isArray(cells)) return;
    const apply = [];
    for (let i = 0; i + 3 < cells.length; i += 4) {
      const [x, y, z, id] = [cells[i], cells[i + 1], cells[i + 2], cells[i + 3]];
      if (w.inBounds(x, y, z) && w.get(x, y, z) !== id) apply.push(x, y, z, id);
    }
    if (!apply.length) return;
    applyCells(w, apply);
    this.emit('cells', { far, cells: apply });
  }

  // One of its bridges leads somewhere else now (or nowhere): its lanes,
  // and so whether its half meets this one.
  bridgeHeard(far, msg) {
    const w = far.world;
    if (!w || !Array.isArray(msg.at)) return;
    const [x, y, z] = msg.at;
    const kept = far.bridges.filter((b) => !(b.x === x && b.y === y && b.z === z));
    const to = msg.to ? unpackBridges([[x, y, z, msg.to.code, msg.to.name, msg.to.theme, msg.look]], { world: w, here: far.code })[0] : null;
    far.bridges = to ? [...kept, to] : kept;
    setLanes(w, lanesOf(w, far.bridges));
    far.lanes = w.lanes;
    this.emit('change', { far });
  }

  // Each frame: the time of day goes on over there as it does here (but on
  // one of yours, not open, it stands still until you open it).
  tick(dt) {
    for (const far of this.islands.values()) if (far.env && far.link) far.env.time = advanceTime(far.env.time, dt, far.env.mode);
  }

  // Walking over onto it: let in with `message` (a join), the answer
  // coming as joined or refused.
  join(far, message) {
    if (!far.link) return false;
    far.joining = true;
    far.link.send(message);
    return true;
  }

  // Its link, taken away to be the island's link now (main.js): it is not
  // seen from here any more.
  take(far) {
    const link = far.link;
    far.link = null;
    clearTimeout(far.timer);
    if (this.islands.get(far.code) === far) this.islands.delete(far.code);
    return link;
  }

  drop(far) {
    clearTimeout(far.timer);
    const link = far.link;
    far.link = null;
    link?.close();
    if (this.islands.get(far.code) === far) this.islands.delete(far.code);
  }

  close() {
    this.closed = true;
    for (const far of [...this.islands.values()]) this.drop(far);
  }
}
