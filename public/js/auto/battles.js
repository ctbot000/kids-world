// The automatic mode (pilot.js) on a chapter told in battles (episode 5, Toon
// Isle): the nearest first and Baron Bluster's last, each fought as it goes
// (shared/isle-battles.js): an ambush sprung and seen through, a beacon lit
// and held, nests popped, a Big Bad followed round its range, and the Baron
// brought down with his own lightning.
import { battleLocked } from '../isle-battles-view.js';
import { clearWay } from './camps.js';

const LEAVE_MS = 20000;
// Within this of a beacon, whoever comes at it is seen to.
const GUARD = 13;

const mid = ([x, y, z]) => ({ x: x + 0.5, y, z: z + 0.5 });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Knocked out at one this many times running: another first, if there is one.
const DOWNS = 3;

battles.down = (foot, now, memo) => {
  memo.downs = (memo.downs ?? 0) + 1;
  if (memo.downs < DOWNS || !memo.id) return;
  memo.left?.set(memo.id, now + LEAVE_MS * 6);
  memo.id = 0;
};

export function battles(foot, now, memo) {
  const { g } = foot;
  const adv = g.adventure;
  if (adv.won) return 'won';
  memo.left ??= new Map();
  const open = [...adv.battles.values()].filter((b) => !b.done && b.state !== 'locked' && !battleLocked(adv, b));
  // (One that is on already comes first.)
  const can = open.filter((b) => now >= (memo.left.get(b.id) ?? 0));
  if (!can.length) {
    memo.left.clear();
    return 'wait';
  }
  let b = can.find((o) => o.id === memo.id);
  if (!b) {
    b = can.reduce((p, o) => (flat(p, foot.body) <= flat(o, foot.body) ? p : o));
    Object.assign(memo, { id: b.id, noWay: 0, at: null, downs: 0 });
  }
  const went = PLAY[b.kind]?.(foot, b, now, memo) ?? 'none';
  if (went !== 'none') memo.noWay = 0;
  else if (!memo.noWay) memo.noWay = now;
  else if (now - memo.noWay > 4000) {
    memo.left.set(b.id, now + LEAVE_MS);
    memo.id = 0;
  }
  return b.kind;
}

// Whoever is nearest to fight within far of p, if anyone: fought.
function fightBy(foot, p, far, now, fits = null) {
  const foe = foot.nearest(now, { from: p, far, tall: 8, fits });
  if (!foe) return false;
  foot.fight(foe[0], foe[1], now);
  return true;
}

const standing = (foot, x, z) => foot.world.top(Math.floor(x), Math.floor(z)) + 1;

const PLAY = {
  ambush(foot, b, now) {
    const prize = b.prize ? mid(b.prize) : b;
    if (b.state === 'on') {
      if (fightBy(foot, b, b.r + 4, now)) return 'there';
      return foot.go({ ...prize, near: 2.5, tall: 3 }, now);
    }
    if (clearWay(foot, now)) return 'there';
    return foot.go({ ...prize, near: 1.4, tall: 2.5 }, now);
  },

  siege(foot, b, now) {
    const beacon = mid(b.beacon);
    if (b.state === 'on') {
      // (Nearest the beacon first: it is what they are after.)
      let worst = null;
      for (const [id, e] of foot.g.monsters) {
        if (!foot.foe(id, e, now)) continue;
        const d = flat(e.model.group.position, beacon) - (foot.target?.id === id ? 1.5 : 0);
        if (d < GUARD && (!worst || d < worst[2])) worst = [id, e, d];
      }
      if (worst) {
        foot.fight(worst[0], worst[1], now);
        return 'there';
      }
    } else if (clearWay(foot, now)) return 'there';
    return foot.go({ ...beacon, near: 2.3, tall: 2.5 }, now);
  },

  nest(foot, b, now) {
    // Whoever is right up against you, then the nearest nest.
    if (clearWay(foot, now, { near: 2.5, after: 3.5 })) return 'there';
    let nest = null;
    for (const [id, e] of foot.g.monsters) {
      if (e.kind !== 'nest' || !e.model.group.visible) continue;
      const d = flat(e.model.group.position, foot.body);
      if (flat(e.model.group.position, b) < b.r + 12 && (!nest || d < nest[2])) nest = [id, e, d];
    }
    if (nest && nest[2] < 20) {
      foot.fight(nest[0], nest[1], now);
      return 'there';
    }
    const spots = (b.spots ?? []).map((s) => ({ ...mid(s), near: 3, tall: 3 }));
    if (spots.some((s) => flat(s, foot.body) < 14) && nest) {
      foot.fight(nest[0], nest[1], now);
      return 'there';
    }
    return foot.go(spots.length ? spots : [{ x: b.x, y: b.y, z: b.z, near: 3, tall: 4 }], now);
  },

  hunt(foot, b, now, memo) {
    for (const [id, e] of foot.g.monsters) {
      if (e.kind !== b.beast || !e.model.group.visible) continue;
      const p = e.model.group.position;
      if (flat(p, foot.body) > 55) continue;
      if (flat(p, foot.body) > 9 && clearWay(foot, now, { near: 3, after: 4 })) return 'there';
      foot.fight(id, e, now);
      return 'there';
    }
    if (clearWay(foot, now)) return 'there';
    // Round its range till it is seen.
    const range = b.range ?? [];
    if (!range.length) return foot.go({ x: b.x, y: b.y, z: b.z, near: 3, tall: 5 }, now);
    memo.at ??= range.reduce((best, p, i) => (Math.hypot(p[0] - foot.body.x, p[1] - foot.body.z) < Math.hypot(range[best][0] - foot.body.x, range[best][1] - foot.body.z) ? i : best), 0);
    const [x, z] = range[memo.at % range.length];
    const went = foot.go({ x: x + 0.5, y: standing(foot, x, z), z: z + 0.5, near: 3, tall: 4 }, now);
    if (went !== 'going') memo.at = (memo.at + Math.max(1, Math.ceil(range.length / 24))) % range.length;
    return 'there';
  },

  showdown(foot, b, now, memo) {
    if (b.c === 1) {
      for (const [id, e] of foot.g.monsters) {
        if (e.kind !== 'bluster') continue;
        foot.fight(id, e, now);
        return 'there';
      }
    }
    // Rods to charge: the nearest that is not, and a while stood by it.
    const rods = (b.rods ?? []).map((r, i) => ({ ...mid(r), i, near: 1.3, tall: 2.5 })).filter((r) => !(b.b & (1 << r.i)));
    if (clearWay(foot, now, { near: 1.8, after: 2.4 })) return 'there';
    if (!rods.length) return foot.go({ x: b.x, y: b.y, z: b.z, near: 5, tall: 5 }, now);
    const here = rods.find((r) => r.i === memo.rod) ?? rods.reduce((p, r) => (flat(p, foot.body) <= flat(r, foot.body) ? p : r));
    memo.rod = here.i;
    return foot.go(here, now);
  },
};
