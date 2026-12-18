// Your 🎁 daily reward (shared/daily.js): the day as the device's calendar
// has it, the coins for a run of days, taking it once a day, and it kept
// with your profile — on the device, and at the keeper, where the profile
// changed last is the one kept and a guest's joins a login's. The button
// and window on the title screen (ui.js dailyDialog) are in e2e.test.js.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claimDaily, cleanDaily, dailyDue, dailyReward, DAILY_BONUS, DAILY_BONUS_EVERY, DAILY_BASE, DAILY_MAX, DAILY_STEP, DAILY_STEP_DAYS, dayKey, dayNumber, laterDaily, runNow } from '../public/js/shared/daily.js';
import { addProgress, keptProfile, mergeProfiles } from '../public/js/shared/keeper.js';

// A moment on a day, noon by the device's clock (the tests say nothing of
// the time zone: the day is whatever the device calls it).
const noon = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const on = (y, m, d) => ({ day: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, run: 1 });
const dailyOf = (run, y = 2026, m = 12, d = 16) => ({ ...on(y, m, d), run });

test('a day is written as the device has it, and a day is one more than the day before', () => {
  assert.equal(dayKey(noon(2026, 12, 16)), '2026-12-16');
  assert.equal(dayKey(noon(2027, 1, 1)), '2027-01-01');
  assert.equal(dayNumber('2026-12-17') - dayNumber('2026-12-16'), 1);
  // Across the end of a year, and of a month.
  assert.equal(dayNumber('2027-01-01') - dayNumber('2026-12-31'), 1);
  assert.equal(dayNumber('2026-03-01') - dayNumber('2026-02-28'), 1);
  assert.ok(Number.isNaN(dayNumber('2026-02-30')), 'no such day');
  assert.ok(Number.isNaN(dayNumber('2026-13-01')), 'no such month');
  assert.ok(Number.isNaN(dayNumber('tomorrow')), 'only a day');
});

test('a daily is kept only as a day of the calendar and a whole run', () => {
  assert.deepEqual(cleanDaily(null), {});
  assert.deepEqual(cleanDaily('2026-12-16'), {});
  assert.deepEqual(cleanDaily({ day: '2026-02-30', run: 1 }), {});
  assert.deepEqual(cleanDaily({ day: '2026-12-16', run: 0 }), {});
  assert.deepEqual(cleanDaily({ day: '2026-12-16', run: 1.5 }), {});
  assert.deepEqual(cleanDaily({ day: '2026-12-16', run: 'three' }), {});
  assert.deepEqual(cleanDaily({ day: '2026-12-16', run: 5, more: true }), { day: '2026-12-16', run: 5 });
});

test('the reward grows with the days in a row, with a bonus every seventh day', () => {
  // Taken yesterday (the 15th), for as many days as that made.
  const yesterday = (run) => dailyOf(run, 2026, 12, 15);
  assert.equal(dailyReward({}, noon(2026, 12, 16)).coins, DAILY_BASE, 'the first day');
  assert.equal(dailyReward(yesterday(1), noon(2026, 12, 16)).coins, DAILY_BASE + DAILY_STEP, 'the second');
  assert.equal(dailyReward(yesterday(5), noon(2026, 12, 16)).coins, DAILY_BASE + DAILY_STEP * DAILY_STEP_DAYS, 'no more than five steps');
  assert.equal(dailyReward(yesterday(8), noon(2026, 12, 16)).coins, DAILY_BASE + DAILY_STEP * DAILY_STEP_DAYS, 'however long the run');
  const week = dailyReward(yesterday(DAILY_BONUS_EVERY - 1), noon(2026, 12, 16));
  assert.equal(week.run, DAILY_BONUS_EVERY);
  assert.equal(week.bonus, DAILY_BONUS);
  assert.equal(week.coins, DAILY_MAX);
  assert.equal(dailyReward(yesterday(7), noon(2026, 12, 16)).bonus, 0, 'the eighth day has no bonus');
  assert.equal(dailyReward(yesterday(13), noon(2026, 12, 16)).coins, DAILY_MAX, 'and the second week ends the same');
});

test('a day missed starts the run again; a clock turned back waits', () => {
  assert.equal(runNow(dailyOf(9), noon(2026, 12, 18)), 1, 'a day between');
  assert.equal(runNow(on(2026, 12, 31), noon(2027, 1, 1)), 2, 'over new year');
  // The day kept is after today: nothing is due until the clock catches up.
  assert.equal(dailyDue(on(2026, 12, 20), noon(2026, 12, 16)), false);
  assert.equal(dailyReward(on(2026, 12, 20), noon(2026, 12, 16)), null);
});

test('the reward is taken once a day, and not again that day', () => {
  let daily = {};
  const taken = claimDaily(daily, noon(2026, 12, 16));
  assert.deepEqual(taken.daily, { day: '2026-12-16', run: 1 });
  assert.equal(taken.coins, DAILY_BASE);
  daily = taken.daily;
  assert.equal(dailyDue(daily, noon(2026, 12, 16)), false, 'that evening');
  assert.equal(dailyDue(daily, new Date(2026, 11, 16, 23, 59)), false, 'and at midnight less a minute');
  assert.equal(claimDaily(daily, noon(2026, 12, 16)), null);
  const next = claimDaily(daily, new Date(2026, 11, 17, 0, 5));
  assert.equal(next.run, 2, 'after midnight, the next day');
  assert.equal(next.coins, DAILY_BASE + DAILY_STEP);
});

test('a daily is kept with your profile, and comes back from the keeper', () => {
  const mine = { name: 'Zibby Fox', coins: 50, daily: dailyOf(3), changedAt: 20 };
  assert.deepEqual(keptProfile(mine).daily, dailyOf(3));
  // The profile changed last is the one kept, daily and all: a device that
  // took the reward is newer than one that has not, so neither takes it twice.
  const older = { name: 'Zibby Fox', coins: 40, daily: dailyOf(3, 2026, 12, 15), changedAt: 10 };
  assert.deepEqual(mergeProfiles(older, mine).daily, dailyOf(3), 'taken on the newer');
  assert.deepEqual(mergeProfiles(mine, older).daily, dailyOf(3), 'whichever way round');
  // Yours, that has not taken it, changed after: it is the one kept, and the
  // reward waits there. (So do the coins go, whichever changed last.)
  const newer = { name: 'Zibby Fox', coins: 60, daily: dailyOf(3, 2026, 12, 15), changedAt: 30 };
  const merged = mergeProfiles(mine, newer);
  assert.deepEqual(merged.daily, dailyOf(3, 2026, 12, 15));
  assert.equal(merged.coins, 60);
  // A guest's progress joining a login's: the daily that says the most.
  assert.deepEqual(addProgress({ coins: 1, daily: dailyOf(2) }, { coins: 2, daily: dailyOf(5, 2026, 12, 15) }).daily, dailyOf(6), 'the later day, the runs as one');
  assert.deepEqual(addProgress({ coins: 1, daily: { day: '2026-12-16', run: 2 } }, { coins: 2, daily: dailyOf(5) }).daily, dailyOf(5), 'the longer run on the same day');
  assert.deepEqual(addProgress({ coins: 1 }, { coins: 2, daily: dailyOf(5) }).daily, dailyOf(5), 'from the guest alone');
  assert.deepEqual(laterDaily(dailyOf(9), {}), dailyOf(9));
});

test('a guest taking today’s reward keeps the run a login took up to yesterday', () => {
  // The login's six days in a row, up to the 15th; the guest's first, on the 16th.
  const login = dailyOf(6, 2026, 12, 15);
  const guest = dailyOf(1);
  assert.deepEqual(laterDaily(login, guest), dailyOf(7));
  assert.deepEqual(laterDaily(guest, login), dailyOf(7), 'whichever way round');
  assert.deepEqual(addProgress({ coins: 1, daily: login }, { coins: 2, daily: guest }).daily, dailyOf(7), 'joined at the keeper');
  // A run of its own that is longer still is kept.
  assert.deepEqual(laterDaily(dailyOf(2, 2026, 12, 15), dailyOf(5)), dailyOf(5));
  // A day between: the login's run ended, and the later one is all there is.
  assert.deepEqual(laterDaily(dailyOf(6, 2026, 12, 14), guest), guest);
  // Unless the later run goes back past it: its days and the other's are one run.
  assert.deepEqual(laterDaily(dailyOf(4, 2026, 12, 12), dailyOf(4)), dailyOf(8));
  assert.deepEqual(laterDaily(dailyOf(4, 2026, 12, 12), dailyOf(3)), dailyOf(3), 'but not with a day between');
  // So tomorrow's is the eighth day in a row.
  assert.equal(dailyReward(laterDaily(login, guest), noon(2026, 12, 17)).run, 8);
});

test('taking it through your profile earns the coins and keeps the day', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
  try {
    const { Profile } = await import('../public/js/profile.js');
    const p = new Profile();
    assert.deepEqual(p.data.daily, {}, 'nothing yet');
    assert.equal(p.dailyReward.coins, DAILY_BASE, 'waiting');
    const got = p.claimDaily();
    assert.ok(got, 'taken');
    assert.equal(p.data.coins, got.coins, 'earned');
    assert.equal(p.data.stats.earned, got.coins, 'and counted as earned');
    assert.equal(p.data.daily.day, dayKey(), 'today');
    assert.equal(p.dailyReward, null, 'not waiting any more');
    assert.equal(p.claimDaily(), null, 'and not twice');
    assert.equal(p.data.coins, got.coins, 'no more coins');
    assert.deepEqual(new Profile().data.daily, p.data.daily, 'kept on the device');
    assert.deepEqual(new Profile().data.daily.run, 1);
  } finally {
    delete globalThis.localStorage;
  }
});
