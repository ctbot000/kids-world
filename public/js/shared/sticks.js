// Catching Sticks (🙌), the arcade's third machine (shared/arcade.js): two
// wings overhead hold ten sticks by magnets, and let go of them one by one,
// nobody knows which or when. Catch them before they reach the floor!
//
// It is got ready as a real one is: the bottom button turns the magnets on,
// five sticks from the basket go on each wing, and the top button starts
// the count. Everyone at the machine gets it ready and catches together.
// Catch all ten and the next round is a level up, its sticks falling faster
// and closer together; catch only a few and it is a level down.
//
// These are the rules, run by the island's ArcadeSim on a session of it.

export const STICKS = 10;
export const PER_WING = STICKS / 2;
export const TOP_LEVEL = 5;
// What each stick is doing.
export const BASKET = 0;
export const HUNG = 1;
export const FALLING = 2;
export const CAUGHT = 3;
export const DROPPED = 4;

export const STICKS_COUNT_MS = 3000;
export const STICKS_DONE_MS = 8000;
// How long a stick takes to fall, and the least and the most time from one
// letting go to the next, by level. Nothing tells beforehand which will be
// next: all there is to go by is the fall itself, and at the top level that is
// as fast as anything falls from so high up.
export const FALL_MS = [1000, 900, 800, 700, 600];
export const GAP_MS = [[900, 1900], [700, 1700], [500, 1500], [350, 1300], [250, 1100]];
// A page hears of a stick letting go a moment after it did, and its catch
// takes a moment to come back: a catch this late still counts.
export const GRACE_MS = 450;

const basketful = () => Array.from({ length: STICKS }, () => ({ at: BASKET, until: 0 }));

export const freshSticks = () => ({ phase: 'off', sticks: basketful(), order: [], nextAt: 0, level: 1, next: 1, score: 0, caught: new Map() });

// Every stick back in the basket for another round, at the level the last
// one earned, with the magnets on or off.
export function resetSticks(s, phase) {
  s.phase = phase;
  s.sticks = basketful();
  s.level = s.next;
  s.score = 0;
  for (const pid of s.caught.keys()) s.caught.set(pid, 0);
}

// The bottom button: the magnets on. Returns whether anything changed, as
// the next two do.
export function powerOn(s) {
  if (s.phase !== 'off' && s.phase !== 'done') return false;
  resetSticks(s, 'hang');
  return true;
}

// A stick from the basket put up at place i (the left wing's are the first
// five), or at the first free one for -1.
export function hangStick(s, i) {
  if (s.phase !== 'hang') return false;
  const stick = i === -1 ? s.sticks.find((k) => k.at === BASKET) : s.sticks[i];
  if (stick?.at !== BASKET) return false;
  stick.at = HUNG;
  return true;
}

// The top button, once all ten are up: the count begins.
export function startSticks(s, now, rng) {
  if (s.phase !== 'hang' || s.sticks.some((k) => k.at !== HUNG)) return false;
  s.phase = 'count';
  s.at = now;
  s.order = s.sticks.map((_, i) => i);
  for (let i = s.order.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
  }
  return true;
}

// A hand closed round stick i. Returns the catch for everyone to see, or
// null when it was not falling.
export function catchStick(s, i, pid, now) {
  const stick = s.sticks[i];
  if (s.phase !== 'play' || stick?.at !== FALLING || now >= stick.until) return null;
  stick.at = CAUGHT;
  s.score++;
  s.caught.set(pid, (s.caught.get(pid) ?? 0) + 1);
  return { f: 'catch', k: s.key, i, by: pid, s: s.score };
}

const wait = (s, rng) => {
  const [least, most] = GAP_MS[s.level - 1];
  return least + (most - least) * rng.next();
};

// Moves a session on to now. Returns what happened for everyone to hear:
// the end of a round.
export function stepSticks(s, now, rng) {
  if (s.phase === 'count' && now >= s.at + STICKS_COUNT_MS) {
    s.phase = 'play';
    s.at = now;
    s.nextAt = now + wait(s, rng);
  }
  if (s.phase === 'play') {
    for (const k of s.sticks) if (k.at === FALLING && now >= k.until) k.at = DROPPED;
    if (s.order.length && now >= s.nextAt) {
      const k = s.sticks[s.order.shift()];
      k.at = FALLING;
      k.until = now + FALL_MS[s.level - 1] + GRACE_MS;
      s.nextAt = now + wait(s, rng);
    }
    if (s.sticks.every((k) => k.at === CAUGHT || k.at === DROPPED)) {
      s.phase = 'done';
      s.at = now;
      s.next = s.score === STICKS ? Math.min(TOP_LEVEL, s.level + 1) : s.score < 4 ? Math.max(1, s.level - 1) : s.level;
      return [{ f: 'sticks', k: s.key, s: s.score, l: s.level, ps: [...s.caught] }];
    }
  } else if (s.phase === 'done' && now >= s.at + STICKS_DONE_MS) resetSticks(s, 'off');
  return [];
}

// What a page needs of it: t, the seconds left of the count; s, the sticks
// caught; l, the level, and n, the next round's; h, what each stick is doing.
export const packSticks = (s, now) => ({
  t: s.phase === 'count' ? Math.max(0, Math.ceil((s.at + STICKS_COUNT_MS - now) / 1000)) : 0,
  s: s.score,
  l: s.level,
  n: s.next,
  h: s.sticks.map((k) => k.at),
});
