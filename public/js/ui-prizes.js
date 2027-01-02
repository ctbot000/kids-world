// The big moments of Adventure Isle, shown over the whole screen on the soul weapons'
// stage (ui-souls.js screen, render/prize-shows.js) as they come, one after another:
// the ticket to the next episode (game.js islandWon, once the ending has played), a
// golden key out of its quiz, and a stage won — its trophy rising, and under it
// everyone's results: what each did for the stage, most points first, and what it
// paid them, yours counted in coin by coin. Without WebGL they are told in words and
// pictures alone, and nothing else is any different.
import { h } from './ui.js';
import { screen, soulChestLine } from './ui-souls.js';
import { shirtColor } from './render/avatar.js';
import { DEEDS } from './shared/adventure.js';
import { beatenOf, episodeOf } from './shared/isle-story.js';
import { soulOf } from './shared/souls.js';
import { langOf, lookIcon } from './shared/words.js';

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };
const gently = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

// ---------------------------------------------------------------- the ticket

// The ticket to an episode of the isle's story as a card: what it is called, where
// it lets you in, and its stub (shown where the stage cannot be drawn).
export function ticketCard(n) {
  const ep = episodeOf(n);
  return h(
    'div',
    { class: 'isle-ticket', role: 'img', 'aria-label': `${ep.ticket.name}: admit one to Episode ${n}, ${ep.title}` },
    h('span', { class: 'emoji' }, ep.icon),
    h('span', { class: 'what' }, h('b', {}, ep.ticket.name), h('span', { class: 'muted' }, `Episode ${n} · ${ep.title}`)),
    h('span', { class: 'stub' }, 'ADMIT', h('b', {}, 'ONE')),
  );
}

// Your ticket to episode n, just given; then(): Hooray! pressed.
export function ticketShow(ui, n, then) {
  const ep = episodeOf(n);
  const w = soulOf(ep.key);
  const look = { n, name: ep.ticket.name, icon: ep.ticket.icon, title: ep.title, epIcon: ep.icon, color: w?.color ?? '#ffd84d', glow: w?.glow ?? '#8fd8ff', prism: ep.key === 'rainbow' };
  screen(ui, `${ep.ticket.name}: admit one to Episode ${n}, ${ep.title}`, {
    kind: 'prize',
    passing: true,
    spot: true,
    flat: ticketCard(n),
    last: 'ticket',
    make: (S, stage, o) => new S.TicketShow(stage, look, o),
    said: (what, s) => {
      if (what !== 'ticket') return;
      s.write({
        kicker: `🎉 You got the ticket to Episode ${n}!`,
        icon: ep.ticket.icon,
        title: ep.ticket.name,
        sub: `It lets you into Episode ${n}, ${ep.title} — and it is yours to keep, in your 🎒 backpack on the isle. Friends need one of their own to come along: they get it the way you did, by ${beatenOf(n - 1).ing} ${episodeOf(n - 1).villain} at the end of Episode ${n - 1}.`,
        buttons: [[`${ep.icon} Hooray!`, then, 'yellow']],
      });
    },
  });
}

// ---------------------------------------------------------------- a golden key

// A golden key earned with its quiz: have, how many you have now; next(), the next
// key quiz waiting, if there is one.
export function goldKeyShow(ui, { have, next = null, nextGold = false }) {
  const g = ui.game;
  screen(ui, 'You earned a golden key', {
    kind: 'prize',
    spot: true,
    flat: '🔑',
    last: 'key',
    make: (S, stage, o) => new S.KeyShow(stage, o),
    said: (what, s) => {
      if (what !== 'key') return;
      s.write({
        kicker: '💯 Right! You earned a golden key!',
        icon: '👑',
        title: 'Golden Key',
        sub: `You have 👑 ${have} golden ${have === 1 ? 'key' : 'keys'} now. Find the golden chest ${g?.nod ? 'in the dream' : g?.book ? 'in the story' : g?.gig ? 'on another stage of the isle' : 'on the isle'} and open it!`,
        more: (g && soulChestLine(ui, g)) || null,
        buttons: [...(next ? [[`${nextGold ? '👑' : '🔑'} Next key quiz`, next, 'yellow']] : []), ['🎉 Hooray!', null, next ? 'blue' : 'yellow']],
      });
    },
  });
}

// ---------------------------------------------------------------- a stage won

// What it counts points for, on the kind of chapter it is.
function pointsSaid(res, { battles, nod, book }) {
  const coins = 'The more points, the more coins; a 💎 for everyone who helped, and one more for whoever helped the most.';
  if (book) return `Points: 👾 a foe popped ${DEEDS.pops}, 👑 a heart off the boss ${5 * DEEDS.boss}, 🤝 a friend helped up ${DEEDS.helps}, ✨ getting to a bookmark first ${10 * DEEDS.play}, a star picked up ${DEEDS.play}, being there as the boss goes pop ${20 * DEEDS.play}. ${coins}`;
  if (nod) return `Points: 👾 a fright popped ${3 * DEEDS.pops} (one with no guard ${DEEDS.pops}), 👑 a heart off the boss ${5 * DEEDS.boss}, 🤝 a friend helped up ${DEEDS.helps}, ✨ being there as a nightmare is over, a wink found, something bopped right back. ${coins}`;
  if (battles) return `Points: 👾 a monster popped ${DEEDS.pops}, 👑 a bop on Baron Bluster ${DEEDS.boss}, 🔥 a second lighting a beacon or charging a lightning rod ${DEEDS.flag}, 🤝 a friend helped up ${DEEDS.helps}, ⚔️ being there as a battle is won. ${coins}`;
  if (res.rows.some((r) => r.play)) return `Points: 🧩 for each thing done at Jinx’s challenges — a shiny found, a key reached, a catch, an animal home, a bonfire lit, a note sung. ${coins}`;
  return `Points: 👾 a monster popped ${DEEDS.pops}, 👑 a bop on the boss ${DEEDS.boss}, 🚩 a second raising a flag ${DEEDS.flag}, 🤝 a friend helped up ${DEEDS.helps}. ${coins}`;
}

// A number counted up from nothing into el, after a while, ticking as it goes.
function countUp(ui, el, to, { after = 0, ms = 900, sound = true } = {}) {
  if (gently() || to <= 1) {
    setTimeout(() => (el.textContent = `+${to.toLocaleString()}`), after);
    return;
  }
  const start = performance.now() + after;
  let shown = -1;
  let ticks = 0;
  let ticked = 0;
  const step = () => {
    if (!el.isConnected && performance.now() > start + 200) return;
    const k = Math.max(0, Math.min(1, (performance.now() - start) / ms));
    const n = Math.round(to * (1 - (1 - k) ** 3));
    if (n !== shown) {
      shown = n;
      el.textContent = `+${n.toLocaleString()}`;
      if (sound && k > 0 && performance.now() - ticked > 70) {
        ticked = performance.now();
        ui.sound.play('prize-count', { n: ticks++ });
      }
    }
    if (k < 1) requestAnimationFrame(step);
    else el.parentElement?.classList.add('done');
  };
  requestAnimationFrame(step);
}

// res: { rows, mine, name } (game.js islandWon); then(): Done pressed.
export function resultsShow(ui, res, then) {
  const g = ui.game;
  const battles = Boolean(g?.adventure?.battles);
  // (Toon Isle's battles count their points another way: isle-battles.js.)
  // (So does the Land of Nod: shared/nod/dream.js, by way of room.js.)
  const nod = Boolean(g?.nod);
  // (And a story of the Storybook: shared/book/tale.js.)
  const book = Boolean(g?.book);
  // (And a stage of Melody Isle: shared/gig/gig.js.)
  const gig = Boolean(g?.gig);
  const story = g?.adventure?.story;
  const you = res.mine;
  const best = Boolean(you && you.place === 1 && res.rows.length > 1);
  const deed = (icon, n, what) => (n ? h('span', { class: 'deed', title: what }, icon, ' ', String(n)) : null);
  const row = (r, i) => {
    const look = g?.players.get(r.id)?.look;
    return h(
      'li',
      { class: `rank-row${r.id === g?.pid ? ' you' : ''}${r.here ? '' : ' gone'}${r.place <= 3 ? ` top${r.place}` : ''}`, style: `--i:${Math.min(i, 12)}` },
      h('span', { class: 'place', 'aria-label': `Number ${r.place}` }, MEDALS[r.place] ?? String(r.place)),
      h('span', { class: 'avatar', style: `--c:${shirtColor(look?.shirt)}`, 'aria-hidden': 'true' }, lookIcon(look)),
      h(
        'span',
        { class: 'who' },
        h('b', { lang: langOf(r.name) || undefined }, r.name, r.id === g?.pid ? h('span', { class: 'muted' }, ' (you)') : r.here ? null : h('span', { class: 'muted' }, ' (left)')),
        h('span', { class: 'deeds' }, deed('👾', r.pops, nod ? 'Points for frights popped' : 'Monsters popped'), deed('👑', r.boss, nod || gig ? 'Points for hearts off the boss' : 'Bops on the boss'), deed('🚩', r.flag ? `${r.flag}s` : 0, 'Seconds raising flags'), deed('🤝', r.helps, 'Friends helped up'), gig ? deed('🎵', r.play, 'Points for notes played in time') : book ? deed('✨', r.play, 'Points for bookmarks got to, stars picked up and the boss popped') : nod ? deed('✨', r.play, 'Points for nightmares over, winks found and things bopped right back') : battles ? deed('⚔️', r.play, 'Points for battles won') : deed('🧩', r.play, 'Points at Jinx’s challenges'), r.score ? null : h('span', { class: 'muted' }, 'Came to cheer!')),
      ),
      h('span', { class: 'score' }, `⭐ ${r.score.toLocaleString()}`),
      h('span', { class: 'prize' }, r.here ? [`🪙 ${r.coins}`, r.gems ? ` 💎 ${r.gems}` : ''] : ''),
    );
  };
  const coins = h('b', {}, '+0');
  const gems = h('b', {}, '+0');
  const rows = res.rows.length;
  // (Yours counted in once the rows are in.)
  const after = 450 + Math.min(rows, 12) * 110;
  const mine = you
    ? h(
        'div',
        { class: `results-you${best ? ' best' : ''}` },
        h('p', { class: 'results-cheer' }, best ? '🏅 You helped the most!' : 'Thank you for helping!'),
        h(
          'div',
          { class: 'prize-pills', role: 'img', 'aria-label': `You got ${you.coins} coins${you.gems ? ` and ${you.gems} diamond${you.gems > 1 ? 's' : ''}` : ''}` },
          h('span', { class: 'pill coins' }, h('span', { class: 'emoji' }, '🪙'), coins),
          you.gems ? h('span', { class: 'pill gems' }, h('span', { class: 'emoji' }, '💎'), gems) : null,
        ),
      )
    : h('div', { class: 'results-you' }, h('p', { class: 'results-cheer' }, 'Well done, everyone!'));
  const board = h(
    'div',
    { class: 'results-board' },
    mine,
    h('ol', { class: 'ranking results' }, res.rows.map(row)),
    h('details', { class: 'points-how' }, h('summary', {}, '❓ How points are counted'), h('p', {}, pointsSaid(res, { battles, nod, book }))),
  );
  screen(ui, res.name ? `${res.name} won! Everyone’s results` : 'Stage won! Everyone’s results', {
    kind: 'prize board',
    passing: true,
    spot: true,
    flat: '🏆',
    last: 'won',
    make: (S, stage, o) => new S.TrophyShow(stage, { best }, o),
    said: (what, s) => {
      if (what !== 'won') return;
      s.write({
        kicker: story ? `${story.icon} ${story.episode.n > 1 ? `Episode ${story.episode.n} · ` : ''}Stage ${story.n} of ${story.of}` : '',
        icon: '🏆',
        title: res.name ? `${res.name} won!` : 'Stage won!',
        more: board,
        buttons: [['🎉 Done', then, 'green']],
      });
      if (!you) return;
      countUp(ui, coins, you.coins, { after });
      if (you.gems) countUp(ui, gems, you.gems, { after: after + 500, ms: 400, sound: false });
    },
  });
}
