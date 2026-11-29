// Trading parts of soul weapons (souls.js) with a friend on Adventure Isle, the way
// friends swap their doubles: each of the two puts in parts they have to spare,
// sees what the other puts in (and which of their own the other still lacks), and
// once both have said ✅ Trade! to the very same, the parts change hands.
//
// The island's host runs it (Trades, from room.js), as it runs hide and seek: who
// asked whom, whether they came, what each side puts in and lacks, and who has said
// yes to it as it is now (v, its version, one more with every change to what is in
// it). The parts themselves are in each player's own world of the isle
// (profile.js): each page takes out what it gave and puts in what it got as it hears
// that the trade is done. Nothing of it is saved.
import { PART_MAX, SOUL_KEYS, soulOf } from './souls.js';

// How many different parts one side may put in at once.
export const TRADE_KINDS = 12;
// How long someone asked has to come and trade (ms), and how soon one may ask
// again after asking.
export const ASK_MS = 90000;
export const ASK_EVERY_MS = 2000;

const isPart = (key, i) => Number.isInteger(i) && i >= 0 && Boolean(soulOf(key)?.parts[i]);
const order = (list) => list.sort((x, y) => SOUL_KEYS.indexOf(x[0]) - SOUL_KEYS.indexOf(y[0]) || x[1] - y[1]);

// What one side puts in, as sent: [[weapon key, which part, how many], ...], each
// part once, in the order of the weapons and their parts, at most TRADE_KINDS of
// them. Nonsense is left out.
export function cleanGive(raw) {
  const out = new Map();
  for (const e of Array.isArray(raw) ? raw.slice(0, 64) : []) {
    if (!Array.isArray(e)) continue;
    const [key, i, n] = e;
    if (isPart(key, i) && Number.isInteger(n) && n > 0) out.set(`${key}|${i}`, [key, i, Math.min(PART_MAX, n)]);
  }
  return order([...out.values()]).slice(0, TRADE_KINDS);
}

// Which parts one side still lacks, as sent: [[weapon key, which part], ...].
export function cleanWants(raw) {
  const out = new Map();
  for (const e of Array.isArray(raw) ? raw.slice(0, 128) : []) {
    if (Array.isArray(e) && isPart(e[0], e[1])) out.set(`${e[0]}|${e[1]}`, [e[0], e[1]]);
  }
  return order([...out.values()]);
}

// How many parts in all one side puts in.
export const partsIn = (give) => give.reduce((n, [, , k]) => n + k, 0);

export class Trades {
  constructor() {
    // The trades going, by id: { id, a (who asked), b (who was asked), here (b
    // came), give: [a's, b's] (cleanGive), wants: [a's, b's] (cleanWants), ok:
    // [a's yes, b's yes], v, at (when b was asked) }.
    this.list = new Map();
    this.next = 1;
  }

  // The trade someone is in, asking or asked, or null.
  of(pid) {
    for (const t of this.list.values()) if (t.a === pid || t.b === pid) return t;
    return null;
  }

  // a asking b to trade: { trade }, with joined when b had asked a just before (a
  // has come to that one); or { why }: 'self', 'mine' (a is in one with someone
  // else), 'busy' (b is).
  ask(a, b, now) {
    if (a === b) return { why: 'self' };
    const mine = this.of(a);
    const theirs = this.of(b);
    if (mine && mine === theirs) {
      if (mine.b !== a || mine.here) return { trade: mine };
      mine.here = true;
      return { trade: mine, joined: true };
    }
    if (mine) return { why: 'mine', with: mine.a === a ? mine.b : mine.a };
    if (theirs) return { why: 'busy' };
    const t = { id: this.next++, a, b, here: false, give: [[], []], wants: [[], []], ok: [false, false], v: 1, at: now };
    this.list.set(t.id, t);
    return { trade: t };
  }

  // Which side of a trade someone is on: 0 for a, 1 for b, -1 for neither.
  static side(t, pid) {
    return t.a === pid ? 0 : t.b === pid ? 1 : -1;
  }

  // b coming to the trade a asked them to: it, or null.
  join(pid, id) {
    const t = this.list.get(id);
    if (!t || t.b !== pid || t.here) return null;
    t.here = true;
    return t;
  }

  // What someone puts in, and which parts they still lack: the trade, or null when
  // nothing changed. A change to what is in it is a new version, which neither has
  // said yes to yet.
  give(pid, id, give, wants) {
    const t = this.list.get(id);
    const s = t ? Trades.side(t, pid) : -1;
    if (s < 0) return null;
    const g = cleanGive(give);
    const w = wants === undefined ? t.wants[s] : cleanWants(wants);
    const newGive = JSON.stringify(g) !== JSON.stringify(t.give[s]);
    if (!newGive && JSON.stringify(w) === JSON.stringify(t.wants[s])) return null;
    t.wants[s] = w;
    if (newGive) {
      t.give[s] = g;
      t.v++;
      t.ok = [false, false];
    }
    return t;
  }

  // ✅ Trade! (on) or not yet, from someone, to the trade as it was when they saw it
  // (v): { trade, done }, done once both said yes to the same and there is anything
  // in it (then it is over); or null when that was to one changed since, or nothing
  // came of it.
  ok(pid, id, v, on) {
    const t = this.list.get(id);
    const s = t ? Trades.side(t, pid) : -1;
    if (s < 0 || !t.here || (on && (v !== t.v || !(t.give[0].length + t.give[1].length)))) return null;
    if (t.ok[s] === on) return null;
    t.ok[s] = on;
    if (!t.ok[0] || !t.ok[1]) return { trade: t, done: false };
    this.list.delete(t.id);
    return { trade: t, done: true };
  }

  // Stopped by either of them (or, asked, not now): the trade, gone, or null.
  close(pid, id) {
    const t = this.list.get(id);
    if (!t || Trades.side(t, pid) < 0) return null;
    this.list.delete(t.id);
    return t;
  }

  // Someone gone from the island: the trade they were in, gone, or null.
  left(pid) {
    const t = this.of(pid);
    if (t) this.list.delete(t.id);
    return t;
  }

  // Those whose one asked never came, after ASK_MS: gone.
  expire(now) {
    const gone = [...this.list.values()].filter((t) => !t.here && now - t.at >= ASK_MS);
    for (const t of gone) this.list.delete(t.id);
    return gone;
  }

  // A trade as both of them are told of it.
  static pack(t) {
    return { id: t.id, a: t.a, b: t.b, here: t.here, give: t.give, wants: t.wants, ok: t.ok, v: t.v };
  }
}
