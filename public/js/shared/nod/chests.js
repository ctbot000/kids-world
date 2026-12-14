// Treasure chests in the Land of Nod, as on any island of Adventure Isle
// (treasure.js): each locked, one of them golden, and a key from a quiz opens
// one. They stand about a dream's bodies, at spots of its own (maker.js
// hideChests), away from where its nightmares are; opened, one shows its gold a
// while and goes, and another turns up at another spot later. The host keeps
// them; a page is told where they are, and draws them (nod/chests-view.js).
// (A story of the Storybook keeps its chests with these too: book/tale.js; and
// a stage of Melody Isle, fewer of them, on its boards: gig/gig.js.)
//
// And, until the dream (or the story) is over, one golden chest more that is
// no such thing, and one wooden chest more: a Golden Mimic and a Wooden Mimic
// shut up as them (fakes). Each told to the pages just as a chest of its kind
// is, so nothing on any of them tells it apart; only the host knows. Found
// out (fakesWoken, or a key tried in it), one is a chest no more (unmask): the
// dream or the story has a Mimic of its kind there instead, and another fake
// of that kind turns up at another spot a while after that one is gone.
import { Rng } from '../rng.js';
import { CHEST_AGAIN_MS, CHEST_OPEN_MS, CHEST_REACH } from '../treasure.js';
import { dist3 } from './shape.js';

// How many are out at once (and the fake ones over and above them).
export const CHESTS_OUT = 5;

export class DreamChests {
  // spots: where one may stand, { x, y, z, up } each. fakes: whether a fake
  // golden one and a fake wooden one are among them (till dropFakes). out:
  // how many are out at once, if not CHESTS_OUT.
  constructor(spots, seed = 1, { fakes = false, out = CHESTS_OUT } = {}) {
    this.spots = spots;
    this.out = Math.min(out, spots.length);
    this.rng = new Rng(seed);
    // { i (which spot), gold, fake, openedAt (0: still locked) } each.
    this.list = [];
    // When the next one turns up (0: not counting yet).
    this.next = 0;
    for (let k = 0; k < this.out; k++) this.put();
    // The fake ones, golden then wooden: each kind from randomness of its own,
    // after the rest, so they are where they always were (and the golden one
    // where it was before there were wooden ones); when the next of each turns
    // up once one is gone.
    this.fakes = fakes;
    this.decoys = [
      { gold: true, rng: new Rng((seed ^ 0x27d4eb2f) >>> 0), next: 0 },
      { gold: false, rng: new Rng((seed ^ 0x165667b1) >>> 0), next: 0 },
    ];
    if (fakes) for (const d of this.decoys) this.putFake(d);
  }

  // The spots with nothing at them.
  free() {
    return this.spots.map((_, i) => i).filter((i) => !this.list.some((c) => c.i === i));
  }

  // A new one at a spot with none: a golden one whenever there is none (a
  // fake one does not count).
  put() {
    const free = this.free();
    if (!free.length) return;
    this.list.push({ i: this.rng.pick(free), gold: !this.list.some((c) => c.gold && !c.fake), openedAt: 0 });
  }

  putFake(d = this.decoys[0]) {
    const free = this.free();
    if (!free.length) return;
    this.list.push({ i: d.rng.pick(free), gold: d.gold, fake: true, openedAt: 0 });
  }

  // Now and then: whether anything changed. lurking: { gold, wood }, which
  // kinds found out are still about, so no other of those yet (true: both).
  step(now, { lurking = false } = {}) {
    const was = this.list.length;
    this.list = this.list.filter((c) => !c.openedAt || now - c.openedAt < CHEST_OPEN_MS);
    let changed = this.list.length !== was;
    const real = this.list.filter((c) => !c.fake).length;
    if (real >= this.out) this.next = 0;
    else if (!this.next) this.next = now + this.rng.range(...CHEST_AGAIN_MS);
    else if (now >= this.next) {
      this.put();
      this.next = 0;
      changed = true;
    }
    for (const d of this.decoys) {
      const lurks = lurking === true || Boolean(lurking?.[d.gold ? 'gold' : 'wood']);
      if (!this.fakes || lurks || this.list.some((c) => c.fake && c.gold === d.gold)) d.next = 0;
      else if (!d.next) d.next = now + d.rng.range(...CHEST_AGAIN_MS);
      else if (now >= d.next) {
        const n = this.list.length;
        this.putFake(d);
        d.next = 0;
        changed ||= this.list.length !== n;
      }
    }
    return changed;
  }

  // Somebody at p opening the one at spot i: it, or null when there is none
  // there to be opened (nor a fake one: fakeAt), or they are nowhere near it.
  open(p, i, now) {
    const c = this.list.find((o) => o.i === i);
    if (!c || c.fake || c.openedAt || dist3(this.spots[i], p) > CHEST_REACH) return null;
    c.openedAt = now;
    return c;
  }

  // The fake one at spot i, still shut up as a chest, or null.
  fakeAt(i) {
    return this.list.find((c) => c.fake && c.i === i) ?? null;
  }

  // Each fake one somebody has come this near (near: how near, from them to
  // its spot), with the nearest of them who has: [{ chest, spot, person }].
  // people: { id, x, y, z, dizzy }, none dizzy counting.
  fakesWoken(people, near) {
    const out = [];
    for (const c of this.list) {
      if (!c.fake) continue;
      const spot = this.spots[c.i];
      let person = null;
      let best = near;
      for (const p of people) {
        if (p.dizzy) continue;
        const d = dist3(spot, p);
        if (d <= best) {
          best = d;
          person = p;
        }
      }
      if (person) out.push({ chest: c, spot, person });
    }
    return out;
  }

  // A fake one found out: a chest no more. Its spot.
  unmask(c) {
    this.list = this.list.filter((o) => o !== c);
    return this.spots[c.i];
  }

  // No more fake ones (the dream or the story over): the spots of any still
  // shut, which are chests no more.
  dropFakes() {
    this.fakes = false;
    const out = this.list.filter((c) => c.fake).map((c) => this.spots[c.i]);
    this.list = this.list.filter((c) => !c.fake);
    return out;
  }

  // Each for the wire: [spot, golden, open] (a fake one as any of its kind).
  pack() {
    return this.list.map((c) => [c.i, c.gold ? 1 : 0, c.openedAt ? 1 : 0]);
  }
}
