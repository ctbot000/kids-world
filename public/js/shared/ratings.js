// Players' stars for the episodes of Adventure Isle's story (isle-story.js).
// Whoever is there as an episode is told to its end is asked, once its ending
// film is over, how they liked it: 1 to 5 stars (ui.js rateDialog). The rating
// waits at the page until the keeper has it (keeper.js rate), and the keeper
// keeps each player's latest for each episode, only from a player whose copy
// of the isle's world of them says they saw that episode told to its end
// (server/keeper.js keepRating). The admin page shows them, an episode at a
// time and the latest first (server/admin/isle.js).
import { EPISODES } from './isle-story.js';

// The most stars an episode gets, and what each number of them says.
export const STARS = 5;
export const STAR_WORDS = ['', 'Not for me', 'It was OK', 'I liked it', 'I loved it!', 'The best ever!'];

// A journey past this is told as this one.
const JOURNEY_MAX = 999;

// A rating as a page sends it, { episode, stars, journey } (journey: which
// time round the isle's story it was, 1 the first), or null: an episode the
// story has, by its number, and a whole number of stars from 1 to STARS.
export function cleanRating(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { episode, stars } = raw;
  if (!Number.isInteger(episode) || !EPISODES.some((e) => e.n === episode)) return null;
  if (!Number.isInteger(stars) || stars < 1 || stars > STARS) return null;
  const journey = Number.isInteger(raw.journey) && raw.journey >= 1 ? Math.min(raw.journey, JOURNEY_MAX) : 1;
  return { episode, stars, journey };
}

// How each episode was liked, from ratings ({ episode, stars }), in the
// story's order: { episode, count, average (0 with none), stars: how many
// gave it each number of stars, one star first }.
export function ratingSummary(ratings) {
  return EPISODES.map((ep) => {
    const stars = Array(STARS).fill(0);
    for (const r of ratings) if (r.episode === ep.n && Number.isInteger(r.stars) && r.stars >= 1 && r.stars <= STARS) stars[r.stars - 1]++;
    const count = stars.reduce((sum, n) => sum + n, 0);
    const total = stars.reduce((sum, n, i) => sum + n * (i + 1), 0);
    return { episode: ep.n, count, average: count ? total / count : 0, stars };
  });
}

// So many stars out of STARS, as text: ★★★★☆.
export const starsText = (n) => '★'.repeat(n) + '☆'.repeat(STARS - n);
