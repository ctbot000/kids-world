// The admin page's Adventure Isle tab: the isle's games going on (server/
// adventure.js), each kept apart at its own stage, with its chapter, journey,
// who started it and when, when it was last played, how many are on it now
// and its camps freed. Each can be started over from stage 1 (↺ Start over)
// or removed (🗑 Remove), asked first: whoever is on it is sent on, to its new
// stage 1 or to another game. 🆕 New game starts one from stage 1, of the
// story's first episode or of a later one. And a tab of its own (#isle/ratings)
// for how players liked each episode of the story (shared/ratings.js): each
// episode's average stars as a meter, with how many gave it each number of
// them, then every rating, the latest first.
import { prettyCode } from '/js/shared/codes.js';
import { chapterOf, episodeOf, EPISODES, stageName } from '/js/shared/isle-story.js';
import { ratingSummary, STARS, starsText } from '/js/shared/ratings.js';

const $ = (id) => document.getElementById(id);
const HEADERS = { 'X-Kids-World-Admin': '1' };
// The latest ratings listed, at most.
const LATEST = 100;

async function read(path) {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// Returns { refresh() }: refresh shows the games and the ratings again (each
// tab goes where there is nothing of it: no Adventure Isle, or a keeper from
// before ratings; the section too, with neither).
export function setUpIsle({ h, ago }) {
  const section = $('isle-section');
  const gamesPanel = $('isle');
  const ratingsPanel = $('isle-ratings');
  let shown = '';
  let ratingsShown = '';
  let note = '';

  async function call(path, method) {
    try {
      const res = await fetch(`/admin/api/isle${path}`, { method, cache: 'no-store', headers: HEADERS });
      const reply = await res.json().catch(() => ({}));
      note = res.ok ? '' : reply.error || 'That did not work.';
    } catch {
      note = 'The keeper did not answer.';
    }
    shown = '';
    await refresh();
  }

  function row(game, count) {
    const ch = chapterOf(game.stage);
    const who = game.by ? `started by ${game.by}` : 'the first game';
    // (A chapter of the fourth episode has challenges, each a lock, not camps.)
    const about = [`${stageName(game.stage)}: ${ch.name}`, game.journey > 1 ? `journey ${game.journey}` : '', `${game.freed} of ${game.camps} ${ch.quests ? 'locks open' : 'camps free'}`].filter(Boolean).join(' · ');
    const when = [`${who}, ${ago(game.startedAt)}`, `last played ${ago(game.playedAt)}`, game.code ? `code ${prettyCode(game.code)}` : ''].filter(Boolean).join(' · ');
    return h(
      'li',
      { class: 'island-open isle-game-row', 'data-game': String(game.id) },
      h('span', { class: 'island-icon', 'aria-hidden': 'true' }, ch.icon),
      h('div', { class: 'island-about' }, h('b', {}, `Game ${game.id}`, game.first ? h('span', { class: 'badge accent' }, 'first on the list') : ''), h('span', {}, about), h('span', { class: 'muted' }, when)),
      game.players ? h('span', { class: 'badge ok' }, `${game.players} playing`) : null,
      h(
        'button',
        {
          type: 'button',
          title: 'Back to stage 1, the camps to free again; whoever is on it goes on there',
          onclick: () => confirm(`Start game ${game.id} over from stage 1?${game.players ? ` The ${game.players} playing it go on to its stage 1.` : ''}`) && call(`/games/${game.id}/reset`, 'POST'),
        },
        '↺ Start over',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'danger',
          title: count === 1 ? 'The only game: a new one from stage 1 takes its place' : 'Gone for good; whoever is on it goes on to another game',
          onclick: () => confirm(`Remove game ${game.id} (${stageName(game.stage, true)}) for good?${game.players ? ` The ${game.players} playing it go on to another game.` : ''}${count === 1 ? ' A new game from stage 1 takes its place.' : ''}`) && call(`/games/${game.id}`, 'DELETE'),
        },
        '🗑 Remove',
      ),
    );
  }

  // An episode's row: its average as a meter of STARS, with the figure, how
  // many rated it and how many gave it each number of stars.
  function episodeRow(sum) {
    const ep = episodeOf(sum.episode);
    const average = sum.count ? sum.average.toFixed(1) : '';
    const spread = sum.stars.map((n, i) => `${i + 1}★ ${n}`).reverse().join(' · ');
    return h(
      'li',
      { class: `rating-episode${sum.count ? '' : ' none'}`, 'data-episode': String(ep.n) },
      h('span', { class: 'island-icon', 'aria-hidden': 'true' }, ep.icon),
      h('div', { class: 'island-about' }, h('b', {}, `Episode ${ep.n}: ${ep.title}`), h('span', { class: 'muted' }, sum.count ? spread : 'No ratings yet')),
      h('span', { class: 'meter', role: 'img', 'aria-label': sum.count ? `Average ${average} of ${STARS} stars` : 'No ratings yet', title: sum.count ? spread : null }, h('span', { class: 'meter-fill', style: `width:${(sum.average / STARS) * 100}%` })),
      h('span', { class: 'rating-figure' }, h('b', {}, sum.count ? average : '–'), h('span', { class: 'muted' }, sum.count ? `${sum.count} ${sum.count === 1 ? 'rating' : 'ratings'}` : '')),
    );
  }

  // A player's rating: their stars, who, for which episode and when.
  function ratingRow(r) {
    const ep = episodeOf(r.episode);
    const who = r.username ? `${r.name || 'A player'} (${r.username})` : r.name || 'A player';
    return h(
      'li',
      { class: 'rating-row', 'data-episode': String(ep.n) },
      h('span', { class: 'rating-stars', role: 'img', 'aria-label': `${r.stars} of ${STARS} stars` }, starsText(r.stars)),
      h('div', { class: 'island-about' }, h('b', {}, who), h('span', { class: 'muted' }, [`${ep.icon} Episode ${ep.n}: ${ep.title}`, r.journey > 1 ? `journey ${r.journey}` : '', ago(r.at)].filter(Boolean).join(' · '))),
    );
  }

  function renderRatings(ratings) {
    $('isle-ratings-count').textContent = ratings.length || '';
    // (The times shown move on: drawn again every minute at least.)
    const key = JSON.stringify([ratings, Math.floor(Date.now() / 60000)]);
    if (key === ratingsShown) return;
    ratingsShown = key;
    ratingsPanel.replaceChildren(
      h('p', { class: 'muted' }, 'How players liked each episode of Adventure Isle’s story. Everyone there as an episode’s last stage is won is asked, once its ending film is over, for one to five stars; each player’s latest rating of an episode counts.'),
      h('ol', { class: 'rating-list card' }, ...ratingSummary(ratings).map(episodeRow)),
      h('h3', {}, 'Latest ratings'),
      ratings.length ? h('ol', { class: 'recent rating-latest card' }, ...ratings.slice(0, LATEST).map(ratingRow)) : h('p', { class: 'empty' }, 'No ratings yet. They come in as players finish an episode while the keeper is online.'),
    );
  }

  async function refresh() {
    const [reply, rated] = await Promise.all([read('/admin/api/isle'), read('/admin/api/ratings')]);
    const ratings = Array.isArray(rated?.ratings) ? rated.ratings : null;
    gamesPanel.hidden = !Array.isArray(reply?.games);
    ratingsPanel.hidden = !ratings;
    section.hidden = gamesPanel.hidden && ratingsPanel.hidden;
    if (ratings) renderRatings(ratings);
    if (gamesPanel.hidden) return;
    const { games, each } = reply;
    $('isle-count').textContent = games.length || '';
    // (The times shown move on: drawn again every minute at least.)
    const key = JSON.stringify([games, note, Math.floor(Date.now() / 60000)]);
    if (key === shown) return;
    shown = key;
    $('isle').replaceChildren(
      h('p', { class: 'muted' }, `Adventure Isle’s games, each kept apart at its own stage. ↺ Start over sends a game back to stage 1; 🗑 Remove ends it for good. Whoever is playing goes on by themselves: to the new stage 1, or to another game. Each player can have at most ${each} games of their own going at once; those started here count for nobody.`),
      note ? h('p', { class: 'error', role: 'alert' }, note) : '',
      h('ol', { class: 'recent island-list card' }, ...games.map((g) => row(g, games.length))),
      h(
        'p',
        { class: 'isle-new' },
        ...EPISODES.map((ep) => h('button', { type: 'button', class: ep.n === 1 ? 'primary' : '', title: ep.title, onclick: () => call(ep.n === 1 ? '/games' : `/episodes/${ep.n}/games`, 'POST') }, ep.n === 1 ? '🆕 New game' : `${ep.icon} New game: Episode ${ep.n}`)),
      ),
    );
  }

  return { refresh };
}
