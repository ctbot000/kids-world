// How well a note is played (Melody Isle, gig.js): pressed how near its
// time, and what that is worth. A player's page judges its own presses (only
// it knows when a key went down) and tells the island the grades; the
// island adds them up.

// How near a press must be (ms either side) for each grade, and how early
// one still counts as this note's: a press that early spends the note as a
// miss, so pressing every key all the time gets nobody anywhere.
export const WINDOWS = { perfect: 45, great: 90, good: 140, early: 200 };
export const GRADES = ['perfect', 'great', 'good', 'miss'];
export const MISS = 3;
// What each grade is worth: a note played perfectly counts 1.
export const WORTH = [1, 0.8, 0.5, 0];
// A held note let go this near its end still counts as held to the end.
export const TAIL_SLACK = 120;

// The grade of a press dt ms after its note (0 perfect … 3 miss), or -1 for
// too far off to be that note's press at all.
export function gradeOf(dt) {
  const a = Math.abs(dt);
  if (a <= WINDOWS.perfect) return 0;
  if (a <= WINDOWS.great) return 1;
  if (a <= WINDOWS.good) return 2;
  if (dt < 0 && a <= WINDOWS.early) return MISS;
  return -1;
}

// One player's go at a chart (chart.js), judged press by press: press and
// release a lane at a time (ms, on the song's clock), and tick now and then
// to let the notes nobody played go by. Each returns what it judged, as
// [{ item, grade, dt }] (items: the chart's), and everything judged waits in
// `fresh` until taken to be sent.
export class Tally {
  constructor(chart) {
    this.chart = chart;
    this.grades = new Int8Array(chart.items.length).fill(-1);
    this.counts = [0, 0, 0, 0];
    this.points = 0;
    this.combo = 0;
    this.best = 0;
    this.fresh = [];
    // Each lane's notes to press, in time: their items, and the first not
    // yet judged.
    this.lanes = Array.from({ length: 4 }, () => []);
    this.at = [0, 0, 0, 0];
    // The end of the note held down in each lane (its item), if any.
    this.held = [-1, -1, -1, -1];
    this.tailOf = new Map();
    chart.items.forEach((it, i) => {
      if (it.tail) this.tailOf.set(it.note, i);
      else this.lanes[chart.notes[it.note].lane].push(i);
    });
  }

  // How much of the song is played so far, and how well: 0-1 of all of it.
  get meter() {
    return this.chart.items.length ? this.points / this.chart.items.length : 0;
  }

  judge(item, grade, dt = 0) {
    if (this.grades[item] !== -1) return null;
    this.grades[item] = grade;
    this.counts[grade]++;
    this.points += WORTH[grade];
    this.combo = grade === MISS ? 0 : this.combo + 1;
    this.best = Math.max(this.best, this.combo);
    const out = { item, grade, dt };
    this.fresh.push([item, grade]);
    return out;
  }

  press(lane, t) {
    const list = this.lanes[lane];
    if (!list) return [];
    for (let k = this.at[lane]; k < list.length; k++) {
      const item = list[k];
      if (this.grades[item] !== -1) continue;
      const note = this.chart.items[item];
      if (note.t - t > WINDOWS.early) break;
      const grade = gradeOf(t - note.t);
      if (grade === -1) continue;
      const out = [this.judge(item, grade, t - note.t)];
      const tail = this.tailOf.get(note.note);
      if (tail !== undefined) {
        if (grade === MISS) out.push(this.judge(tail, MISS));
        else this.held[lane] = tail;
      }
      this.advance(lane);
      return out;
    }
    return [];
  }

  release(lane, t) {
    const tail = this.held[lane];
    if (tail === -1 || tail === undefined) return [];
    this.held[lane] = -1;
    const end = this.chart.items[tail].t;
    return [this.judge(tail, t >= end - TAIL_SLACK ? 0 : MISS, t - end)].filter(Boolean);
  }

  tick(t) {
    const out = [];
    for (let lane = 0; lane < 4; lane++) {
      const tail = this.held[lane];
      if (tail !== -1 && t >= this.chart.items[tail].t) {
        this.held[lane] = -1;
        const got = this.judge(tail, 0);
        if (got) out.push(got);
      }
      const list = this.lanes[lane];
      for (let k = this.at[lane]; k < list.length; k++) {
        const item = list[k];
        const note = this.chart.items[item];
        if (t - note.t <= WINDOWS.good) break;
        if (this.grades[item] !== -1) continue;
        out.push(this.judge(item, MISS, t - note.t));
        const tail2 = this.tailOf.get(note.note);
        if (tail2 !== undefined) out.push(this.judge(tail2, MISS));
      }
      this.advance(lane);
    }
    return out.filter(Boolean);
  }

  advance(lane) {
    const list = this.lanes[lane];
    while (this.at[lane] < list.length && this.grades[list[this.at[lane]]] !== -1) this.at[lane]++;
  }

  take() {
    const out = this.fresh;
    this.fresh = [];
    return out;
  }
}
