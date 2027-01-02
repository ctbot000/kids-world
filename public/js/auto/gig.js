// The automatic mode (pilot.js) on a stage of Melody Isle (episode 9): the
// next song started as soon as it can be, and its notes played as they come
// down the lanes — as a good player does, a little early or late, and now and
// then not at all.

// How far off a note is played at most (ms either side), and how many of a
// hundred are missed.
const OFF_MS = 55;
const MISSED = 2;
// The song is called this long after there is one to call (ms).
const CALL_MS = 2500;
// How long a key is down for a note not held.
const TAP_MS = 70;

export class GigDriver {
  constructor(g) {
    this.g = g;
    this.gig = g.gig;
    this.song = null;
    this.down = new Map();
    this.waitAt = 0;
  }

  fits(g) {
    return g === this.g && g.gig === this.gig;
  }

  // A lane pressed by somebody's own hand.
  hands() {
    return this.gig.held.some((n, lane) => n > (this.down.has(lane) ? 1 : 0));
  }

  rest() {
    for (const lane of [...this.down.keys()]) this.up(lane);
  }

  stop() {
    this.rest();
  }

  up(lane, ts = performance.now()) {
    if (!this.down.delete(lane)) return;
    this.gig.release(lane, ts);
  }

  step(now) {
    const { gig } = this;
    this.doing = gig.state;
    if (gig.state === 'wait') {
      this.waitAt ||= now;
      if (now - this.waitAt > CALL_MS) {
        this.waitAt = now;
        gig.go();
      }
    } else this.waitAt = 0;
    const p = gig.play;
    if (!p || p.ended) {
      this.rest();
      return {};
    }
    if (this.song !== p) {
      this.rest();
      this.song = p;
      const holds = new Map();
      for (const it of p.chart.items) if (it.tail) holds.set(it.note, it.t);
      this.todo = p.chart.items.filter((it) => !it.tail && Math.random() * 100 >= MISSED).map((it) => ({ lane: p.chart.notes[it.note].lane, t: it.t + (Math.random() * 2 - 1) * OFF_MS, until: holds.get(it.note) ?? null })).sort((a, b) => a.t - b.t);
      this.next = 0;
    }
    const t = gig.songT(now);
    for (const [lane, until] of [...this.down]) if (t >= until) this.up(lane, now);
    while (this.next < this.todo.length && this.todo[this.next].t <= t) {
      const n = this.todo[this.next++];
      // (One gone by while your own hands were at it, or the page was away.)
      if (t - n.t > 120) continue;
      this.up(n.lane, now);
      gig.press(n.lane, now - (t - n.t));
      this.down.set(n.lane, n.until === null ? t + TAP_MS : n.until + 20);
    }
    return {};
  }
}
