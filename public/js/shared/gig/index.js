// Melody Isle's chapters (the isle's ninth episode, isle-story.js) by their
// keys, as their islands' themes name them: gig<key>, so a page knows from
// the island alone that it is a stage with a band on it.
import { CHAPTER_SONGS } from './songs.js';

export const isGigKey = (key) => typeof key === 'string' && Object.hasOwn(CHAPTER_SONGS, key);
export const gigTheme = (key) => `gig${key}`;
export const gigKey = (theme) => (typeof theme === 'string' && theme.startsWith('gig') && isGigKey(theme.slice(3)) ? theme.slice(3) : null);
