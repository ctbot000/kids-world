// Stamina: what a swing of a soul weapon takes out of you (souls.js). Each
// swing spends some; a moment after the last, it comes back by itself. With
// too little left, the weapon will not swing till it has. Kept by time, not
// by frames: how much there is is worked out whenever it is asked for.

export const STAMINA = {
  max: 100,
  // A swing's worth: five in a row from full.
  cost: 20,
  // How long after a swing before it starts to come back (ms), and how fast
  // it does then (a second).
  rest: 700,
  refill: 30,
};

export class Stamina {
  constructor(now = 0) {
    this.left = STAMINA.max;
    this.at = now;
  }

  // How much there is now.
  // (Rounded a little, so that a wait() later there is the swing's worth it said.)
  level(now) {
    const back = Math.max(0, now - this.at - STAMINA.rest) / 1000;
    return Math.min(STAMINA.max, Math.round((this.left + back * STAMINA.refill) * 1e6) / 1e6);
  }

  // Of all there can be, 0 to 1.
  share(now) {
    return this.level(now) / STAMINA.max;
  }

  // A swing's worth spent, if there is that much (true); none at all spent if
  // there is not (false).
  spend(now, cost = STAMINA.cost) {
    const level = this.level(now);
    if (level < cost) return false;
    this.left = level - cost;
    this.at = now;
    return true;
  }

  // How long until a swing's worth is there (ms; 0: now).
  wait(now, cost = STAMINA.cost) {
    const level = this.level(now);
    if (level >= cost) return 0;
    const resting = Math.max(0, this.at + STAMINA.rest - now);
    return resting + ((cost - level) / STAMINA.refill) * 1000;
  }

  // All back, as on coming to a new island.
  fill(now) {
    this.left = STAMINA.max;
    this.at = now;
  }
}
