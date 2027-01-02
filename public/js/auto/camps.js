// The automatic mode (pilot.js) on a chapter told in camps (episodes 1, 2, 3
// and 8): to the nearest camp there is a way to, whoever guards it popped, its
// flag raised, and on to the next through the gate it opened; and with every
// camp free, to the lair and its boss.
import { FLAG_REACH } from '../shared/adventure.js';
import { isBoss } from '../shared/bosses.js';

// One on the way is fought if it is this near, and one after you from a bit
// further.
const NEAR = 5;
const AFTER = 8;
const ANGRY = new Set(['chase', 'crouch', 'pounce', 'rear', 'stomp', 'hurl', 'breathe', 'puff', 'charge', 'dazed', 'giggle', 'leap', 'blink', 'howl', 'heap']);

// Whoever is in the way just here: fought before going on.
export function clearWay(foot, now, { near = NEAR, after = AFTER } = {}) {
  const foe = foot.nearest(now, { far: after, tall: 3, fits: (e) => {
    if (isBoss(e.kind) && foot.g.adventure?.shield) return false;
    const p = e.model.group.position;
    const d = Math.hypot(p.x - foot.body.x, p.z - foot.body.z);
    return d < near || ANGRY.has(foot.state(e));
  } });
  if (!foe) return false;
  foot.fight(foe[0], foe[1], now);
  return true;
}

export function camps(foot, now) {
  const { g } = foot;
  const adv = g.adventure;
  const all = [...adv.camps.values()];
  const open = all.filter((c) => c.kind === 'camp' && !c.freed);
  const lair = all.find((c) => c.kind === 'castle');
  if (adv.won) return 'won';
  const b = foot.body;
  const goals = (open.length ? open : lair ? [lair] : []).map((c) => ({ x: c.x, y: c.y, z: c.z, near: open.length ? FLAG_REACH - 1.5 : 2.5, tall: 2.5, camp: c }));
  if (!goals.length) return 'won';
  // In one: whoever is in it first, then its flag.
  const here = goals.find((t) => Math.hypot(t.x - b.x, t.z - b.z) <= t.camp.r + 1 && Math.abs(t.y - b.y) < 6)?.camp;
  if (here) {
    const foe = foot.nearest(now, { from: here, far: here.r + 3, tall: 6, fits: (e) => !isBoss(e.kind) || !adv.shield });
    if (foe) {
      foot.fight(foe[0], foe[1], now);
      return 'fight';
    }
    const way = foot.go(goals.find((t) => t.camp === here), now);
    return way === 'there' ? 'flag' : 'walk';
  }
  if (clearWay(foot, now)) return 'fight';
  foot.go(goals, now);
  return 'walk';
}
