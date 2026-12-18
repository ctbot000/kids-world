// Your 🎁 daily reward: 🪙 coins for coming back each day (the title screen's
// 🎁 Daily reward button, ui.js dailyDialog). All of it is your profile's
// 'daily': the day you last took it, as the device's own calendar writes it,
// and how many days in a row that made:
//   { day: '2026-12-16', run: 7 }
// or {} before the first one. It is kept with your coins and gear, on the
// device and at the island keeper (keeper.js), so one day's reward is taken
// once on all your devices: the profile changed last is the one kept.
//
// The reward is 10 coins, 2 more for each day in a row before it (up to 20),
// and every seventh day in a row a bonus of 30 more (50 in all).

export const DAILY_BASE = 10;
export const DAILY_STEP = 2;
// The most days in a row that each add their step.
export const DAILY_STEP_DAYS = 5;
export const DAILY_BONUS_EVERY = 7;
export const DAILY_BONUS = 30;
export const DAILY_MAX = DAILY_BASE + DAILY_STEP * DAILY_STEP_DAYS + DAILY_BONUS;
// Plenty for a run of years, while a made-up one stays small.
export const RUN_MAX = 99999;

const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(dayNumber(v));

// The day, as the device's calendar has it: 'YYYY-MM-DD'.
export function dayKey(t = Date.now()) {
  const d = new Date(t);
  return `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// How many days a day is after 1 January, year 1: neighbouring days differ
// by one. NaN for anything but a day of the calendar.
export function dayNumber(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  // A day of the calendar, not the 32nd or the 30th of February (which
  // Date.UTC rolls over): what went in is what came out.
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return real ? Date.UTC(y, m - 1, d) / 86400000 : NaN;
}

// A daily as it was kept or sent, made safe (and a copy of it).
export function cleanDaily(raw) {
  if (!raw || typeof raw !== 'object') return {};
  if (!isDay(raw.day) || !Number.isInteger(raw.run) || raw.run < 1) return {};
  return { day: raw.day, run: Math.min(raw.run, RUN_MAX) };
}

// The run a reward taken now would be on: one more than the last, if that
// was yesterday; otherwise the first.
export function runNow(daily, now = Date.now()) {
  const last = daily?.day ? dayNumber(daily.day) : NaN;
  const today = dayNumber(dayKey(now));
  if (!Number.isFinite(last)) return 1;
  return last === today - 1 ? Math.min((daily.run ?? 0) + 1, RUN_MAX) : 1;
}

// Whether today's reward is waiting.
export function dailyDue(daily, now = Date.now()) {
  const last = daily?.day ? dayNumber(daily.day) : NaN;
  return !Number.isFinite(last) || last < dayNumber(dayKey(now));
}

// What taking it now gives: { run, coins, bonus } (bonus: 0, or the extra on
// every seventh day in a row), or null when it is not waiting.
export function dailyReward(daily, now = Date.now()) {
  if (!dailyDue(daily, now)) return null;
  const run = runNow(daily, now);
  const bonus = run % DAILY_BONUS_EVERY === 0 ? DAILY_BONUS : 0;
  return { run, bonus, coins: DAILY_BASE + DAILY_STEP * Math.min(run - 1, DAILY_STEP_DAYS) + bonus };
}

// Takes it: { daily, run, coins, bonus }, or null when it is not waiting.
export function claimDaily(daily, now = Date.now()) {
  const got = dailyReward(daily, now);
  if (!got) return null;
  return { ...got, daily: { day: dayKey(now), run: got.run } };
}

// The two dailies as one (a guest's joining a login's): the later day, and
// the days in a row up to it that either of them took it. A run that
// reaches the day before the other's began is the same run, so a guest
// taking today's reward does not end the run a login has kept up.
export function laterDaily(a, b) {
  const x = cleanDaily(a);
  const y = cleanDaily(b);
  if (!y.day) return x;
  if (!x.day) return y;
  const [early, late] = dayNumber(y.day) >= dayNumber(x.day) ? [x, y] : [y, x];
  const gap = dayNumber(late.day) - dayNumber(early.day);
  const run = gap <= late.run ? Math.max(late.run, gap + early.run) : late.run;
  return { day: late.day, run: Math.min(run, RUN_MAX) };
}
