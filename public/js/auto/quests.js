// The automatic mode (pilot.js) on a chapter told in challenges (episode 4,
// The Golden Bells): each of Jinx the Magpie's in turn, the nearest first and
// catching him last, played as it asks to be (shared/isle-quests.js): shinies
// found, towers climbed, monkeys run down, the lost led home no faster than
// they can follow, bonfires all alight at once, and tunes stepped back as they
// were sung.
import * as B from '../shared/blocks.js';
import { questLocked } from '../isle-quests-view.js';
import { clearWay } from './camps.js';

// A challenge there is no getting to is left alone for this long.
const LEAVE_MS = 20000;
// Leading: on home with this many behind you, or all there are; and a wait for
// the last of them if it is further behind than this.
const FLOCK = 4;
const BEHIND = 9;
// Stood on the middle stone this long with nothing sung: off it and on again.
const DUMB_MS = 5000;

const mid = ([x, y, z]) => ({ x: x + 0.5, y, z: z + 0.5 });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function quests(foot, now, memo) {
  const { g } = foot;
  const adv = g.adventure;
  if (adv.won) return 'won';
  memo.left ??= new Map();
  const open = [...adv.quests.values()].filter((q) => !q.done && !questLocked(adv, q));
  const can = open.filter((q) => now >= (memo.left.get(q.id) ?? 0));
  if (!can.length) {
    memo.left.clear();
    return 'wait';
  }
  let q = can.find((o) => o.id === memo.id);
  if (!q) {
    q = can.reduce((a, b) => (flat(a, foot.body) <= flat(b, foot.body) ? a : b));
    memo.id = q.id;
    memo.noWay = 0;
  }
  if (clearWay(foot, now, { near: 3, after: 4 })) return 'fight';
  const went = PLAY[q.kind]?.(foot, q, now, memo) ?? 'none';
  if (went !== 'none') memo.noWay = 0;
  else if (!memo.noWay) memo.noWay = now;
  else if (now - memo.noWay > 4000) {
    memo.left.set(q.id, now + LEAVE_MS);
    memo.id = 0;
  }
  return q.kind;
}

// What the island says of them as they go: who follows you, and the tune sung.
quests.hear = (foot, msg, now, memo) => {
  if (msg.t !== 'qfx') return;
  memo.mine ??= new Set();
  if (msg.k === 'follow' && msg.by === foot.g.pid) memo.mine.add(msg.cid);
  else if (msg.k === 'lost' || msg.k === 'home' || (msg.k === 'follow' && msg.by !== foot.g.pid)) memo.mine.delete(msg.cid);
  if (msg.k === 'home') (memo.homed ??= new Set()).add(msg.cid);
  if (msg.k === 'tune') Object.assign(memo, { tune: msg.tune, step: 0 });
  else if (msg.k === 'note') memo.step = msg.n;
  else if (msg.k === 'oops' || msg.k === 'round') memo.tune = null;
};

const at = (foot, cid) => foot.g.critters.get(cid)?.model?.group.position ?? null;

// The order to go round places in, from where you are, for the least walking.
function tour(from, list) {
  let best = null;
  let least = Infinity;
  const go = (here, left, way, far) => {
    if (far >= least) return;
    if (!left.length) {
      least = far;
      best = way;
      return;
    }
    for (const p of left) go(p, left.filter((o) => o !== p), [...way, p], far + flat(here, p) + Math.abs(here.y - p.y));
  };
  go(from, list, [], 0);
  return best ?? list;
}

// Every one of its fires alight at once.
function light(foot, q, now, memo) {
  const fires = q.fires.map((f, i) => ({ ...mid(f), i, near: 2.1, tall: 2.4 }));
  const out = fires.filter((f) => !(q.left[f.i] > 0));
  if (!out.length) return 'there';
  if (!memo.tour || memo.tour.id !== q.id || !out.some((f) => memo.tour.list.includes(f.i))) memo.tour = { id: q.id, list: tour(foot.body, fires).map((f) => f.i) };
  // The next of the round that is out.
  const next = memo.tour.list.map((i) => out.find((f) => f.i === i)).find(Boolean) ?? out[0];
  return foot.go(next, now);
}

// The ones behind are waited for this long (ms).
const WAIT_MS = 6000;

const PLAY = {
  finds(foot, q, now) {
    const left = (q.spots ?? []).filter(([x, y, z]) => B.SHINIES.includes(foot.world.get(x, y, z)));
    return foot.go(left.map((s) => ({ ...mid(s), near: 1, tall: 1.5 })), now);
  },

  climb: (foot, q, now) => foot.go({ ...mid(q.at), near: 1, tall: 1.5 }, now),

  // Straight after it, and a little ahead of it: at where it is going.
  chase(foot, q, now, memo) {
    const p = at(foot, q.cid);
    if (!p) return foot.go({ x: q.x, y: q.y, z: q.z, near: 3, tall: 4 }, now);
    const last = memo.prey;
    if (!last || now - last.at > 120) memo.prey = { x: p.x, z: p.z, at: now, vx: last ? ((p.x - last.x) * 1000) / (now - last.at) : 0, vz: last ? ((p.z - last.z) * 1000) / (now - last.at) : 0 };
    const { vx, vz } = memo.prey;
    const b = foot.body;
    const ahead = Math.min(0.5, flat(p, b) / 10);
    const level = { x: b.x, y: Math.round(b.y), z: b.z };
    for (const k of [ahead, 0]) {
      const to = { x: p.x + vx * k, z: p.z + vz * k };
      if (flat(p, b) > 9 || Math.abs(p.y - b.y) > 0.6 || !foot.paths.straight(level, to)) continue;
      foot.toward(to);
      foot.heading = null;
      return 'going';
    }
    return foot.go({ x: p.x, y: Math.round(p.y), z: p.z, near: 0.9, tall: 1.6 }, now);
  },

  // Each of the lost fetched, a few at a time, and walked home.
  lead(foot, q, now, memo) {
    const b = foot.body;
    memo.mine ??= new Set();
    const lost = [];
    const mine = [];
    for (const cid of q.flock ?? []) {
      const p = at(foot, cid);
      if (!p || memo.homed?.has(cid) || flat(p, q.home) <= q.home.r) continue;
      (memo.mine.has(cid) ? mine : lost).push({ cid, x: p.x, y: Math.round(p.y), z: p.z, near: 1.6, tall: 1.6 });
    }
    if (mine.length && (mine.length >= FLOCK || !lost.length || memo.homeward)) {
      memo.homeward = true;
      const behind = Math.max(...mine.map((m) => flat(m, b)));
      if (behind > BEHIND || (memo.waiting && behind > 4)) {
        memo.waiting ||= now;
        // (One that cannot get here is fetched again.)
        if (now - memo.waiting > WAIT_MS) {
          for (const m of mine) if (flat(m, b) > 4) memo.mine.delete(m.cid);
          memo.waiting = 0;
          memo.homeward = memo.mine.size > 0;
        }
        return 'there';
      }
      memo.waiting = 0;
      return foot.go({ x: q.home.x, y: q.home.y, z: q.home.z, near: 0.8, tall: 2 }, now, { run: false });
    }
    memo.homeward = false;
    if (!lost.length) return foot.go({ x: q.home.x, y: q.home.y, z: q.home.z, near: 2, tall: 2 }, now);
    return foot.go(lost, now, { run: !mine.length });
  },

  fires: light,

  // Onto the middle stone to hear the tune, then each of its stones in turn,
  // by way of the middle.
  stones(foot, q, now, memo) {
    const b = foot.body;
    const middle = { ...mid(q.start), near: 0.7, tall: 1.5 };
    const on = (c) => Math.abs(Math.floor(b.x) - c[0]) <= 1 && Math.abs(Math.floor(b.z) - c[2]) <= 1 && Math.abs(b.y - c[1]) < 1.6;
    if (flat(middle, b) > 9) return foot.go(middle, now);
    const pad = q.phase === 2 && memo.tune ? q.pads[memo.tune[memo.step]] : null;
    if (!pad) {
      if (!on(q.start)) memo.dumb = 0;
      else if (q.phase === 0) memo.dumb ||= now;
      else memo.dumb = 0;
      if (memo.dumb && now - memo.dumb > DUMB_MS) memo.off = now + 1200;
      if (now < (memo.off ?? 0)) {
        foot.toward(mid(q.pads[0]), false);
        return 'going';
      }
      if (flat(middle, b) > 0.5) foot.toward(middle, false);
      return 'there';
    }
    const standing = q.pads.findIndex(on);
    const to = mid(pad);
    // (Off the stone just sung first, over the middle: never across another.)
    const over = standing >= 0 && q.pads[standing] !== pad ? middle : flat(to, b) > flat(to, middle) + 0.3 ? middle : to;
    if (on(q.start) && over === middle) foot.toward(to, false);
    else if (flat(over, b) > 0.3) foot.toward(over, false);
    return 'there';
  },

  // Every beacon lit, down he tumbles: to where he lands, and a touch.
  jinx(foot, q, now, memo) {
    if (q.phase === 1 || q.phase === 2) {
      const p = q.phase === 2 ? at(foot, q.cid) : null;
      return foot.go(p ? { x: p.x, y: Math.round(p.y), z: p.z, near: 1, tall: 1.6 } : { ...mid(q.land), near: 1, tall: 1.6 }, now);
    }
    return light(foot, q, now, memo);
  },
};
