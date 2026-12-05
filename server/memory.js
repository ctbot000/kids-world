// What the AI friend remembers (buddy.js), the way a person does. Of each
// friend it knows by their login: the little things they told it or it
// noticed ("loves dinosaurs", "has a puppy called Biscuit"), and the times
// they had together ("built a giant T. rex with her on Maple Fields"); and
// of its own days, a diary of what it did. Its model writes them (buddy.js:
// a remember tool as it talks, and a look back over the time together once
// it is over), and they come back to it whenever it meets that friend again.
//
// Like a person's, its memories fade as the days go by, unless they come up
// again: one that comes back to mind (a few hours or more after the last
// time) is remembered longer, an important one (a name, a birthday, a
// promise) fades slowly, and one faded far enough is forgotten. One fading
// is only half remembered, and says so; old times blur into "a few weeks
// ago" rather than a date. A friend it has not seen for a long time is
// forgotten too, but for their name.
//
// Saved in the keeper's data folder (ai-friend-memory.json), by username. A
// guest has no username: what it learns of one is forgotten when it goes.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { usernameKey } from '../public/js/shared/keeper.js';

export const MEMORY_FILE = 'ai-friend-memory.json';
const HOUR = 3600000;
const DAY = 24 * HOUR;
// How many days a memory takes to fade to about a third, by how much it
// matters (1 a little thing, 2 a usual one, 3 an important one); every time
// it comes back to mind makes that longer.
const STABLE_DAYS = { 1: 5, 2: 14, 3: 90 };
const RECALL_GAIN = 0.8;
const RECALLS_MAX = 8;
// A memory comes back to mind (and so stays longer) at most this often.
const RECALL_GAP = 6 * HOUR;
// Below this it is half remembered; below that, forgotten.
const HAZY = 0.4;
const GONE = 0.08;
const FACTS_MAX = 30;
const TIMES_MAX = 20;
const DIARY_MAX = 80;
const FRIENDS_MAX = 1000;
const TEXT_MAX = 160;
const SAVE_MS = 2000;

const clean = (text) =>
  typeof text === 'string'
    ? text
        .replace(/\s+/gu, ' ')
        .trim()
        .replace(/^[-*•]\s*/u, '')
        .slice(0, TEXT_MAX)
    : '';
const weightOf = (w) => (w === 1 || w === 3 ? w : 2);
// The words of a memory, each without its ending (so "loves", "loved" and
// "love" are one word).
const stem = (w) => (w.length > 3 ? w.replace(/(?:ing|ed|es|e|s)$/u, '') : w);
const words = (text) => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(stem));
// Whether memory a says nothing that b does not.
function within(a, b) {
  const x = words(a);
  const y = words(b);
  if (!x.size) return false;
  for (const w of x) if (!y.has(w)) return false;
  return true;
}
// The things a memory says in one go: "loves pink unicorns, has a puppy
// called Biscuit".
const clauses = (text) => text.split(/[,;]|\s[—–-]\s/u).filter((c) => words(c).size);
// Whether memory big says all that memory small does, a thing at a time
// (word for word, near enough: not "loves dinosaurs" in "has a puppy who
// loves dinosaurs", which is about the puppy).
const covers = (big, small) => {
  const things = clauses(big);
  return clauses(small).every((c) => things.some((t) => alike(t, c)));
};
// Two memories about the same thing: one the other's words over, near enough.
function alike(a, b) {
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return false;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / Math.min(x.size, y.size) >= 0.8 && both / Math.max(x.size, y.size) >= 0.5;
}

// How well a memory is remembered now, from 1 (just now) down to 0.
export function retention(m, now) {
  const days = STABLE_DAYS[weightOf(m.weight)] * (1 + RECALL_GAIN * Math.min(RECALLS_MAX, m.recalls ?? 0));
  return Math.exp(-Math.max(0, now - (m.seen ?? m.at ?? now)) / (days * DAY));
}

// When something was, as a person would say it: exactly for today and
// yesterday, vaguer the longer ago.
export function whenSaid(at, now) {
  const ago = now - at;
  if (ago < 15 * 60000) return 'just now';
  const day = (ms) => {
    const d = new Date(ms);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
  };
  const days = day(now) - day(at);
  if (days <= 0) return ago < 3 * HOUR ? 'earlier today' : 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 14) return 'last week';
  if (days < 30) return `${Math.round(days / 7)} weeks ago`;
  if (days < 60) return 'last month';
  if (days < 365) return `a few months ago`;
  return 'a long time ago';
}

export class Memory {
  constructor({ file = null, log = () => {}, now = () => Date.now() } = {}) {
    this.file = file;
    this.log = log;
    this.now = now;
    // username key → { username, names, met, seen, last, meetings, facts,
    // times }: last is when it saw them before this time.
    this.friends = new Map();
    this.diary = [];
    this.timer = null;
    this.saving = Promise.resolve();
  }

  async load() {
    if (!this.file) return this;
    try {
      const kept = JSON.parse(await readFile(this.file, 'utf8'));
      for (const f of Object.values(kept?.friends ?? {})) {
        if (!f || typeof f.username !== 'string') continue;
        const list = (l) => (Array.isArray(l) ? l.filter((m) => m && clean(m.text)).map((m) => ({ text: clean(m.text), at: m.at ?? 0, seen: m.seen ?? m.at ?? 0, recalls: m.recalls ?? 0, weight: weightOf(m.weight), ...(m.where ? { where: String(m.where) } : {}) })) : []);
        this.friends.set(usernameKey(f.username), {
          username: f.username,
          names: Array.isArray(f.names) ? f.names.filter((n) => typeof n === 'string').slice(0, 5) : [],
          met: f.met ?? 0,
          seen: f.seen ?? 0,
          last: f.last ?? 0,
          meetings: f.meetings ?? 0,
          facts: list(f.facts),
          times: list(f.times),
        });
      }
      this.diary = Array.isArray(kept?.diary) ? kept.diary.filter((d) => d && clean(d.text)).map((d) => ({ text: clean(d.text), at: d.at ?? 0 })) : [];
    } catch (error) {
      if (error.code !== 'ENOENT') this.log(`AI friend: its memories, in ${this.file}, could not be read (${error.message}).`);
    }
    this.prune();
    return this;
  }

  // A friend's record, made when it first meets them.
  friend(username) {
    const key = usernameKey(username);
    let f = this.friends.get(key);
    if (!f) {
      f = { username, names: [], met: 0, seen: 0, last: 0, meetings: 0, facts: [], times: [] };
      this.friends.set(key, f);
    }
    f.username = username;
    return f;
  }

  knows(username) {
    return Boolean(this.friends.get(usernameKey(username))?.met);
  }

  // Met them (once a visit): when, how often, when before this, and the
  // name they go by now.
  met(username, name) {
    const f = this.friend(username);
    const now = this.now();
    if (!f.met) f.met = now;
    f.last = f.seen;
    f.seen = now;
    f.meetings++;
    if (name && f.names[0] !== name) f.names = [name, ...f.names.filter((n) => n !== name)].slice(0, 5);
    this.changed();
  }

  // Something to remember about a friend, as a person keeps it: said again,
  // or said with less, the old memory is freshened rather than kept twice;
  // said with more, the memories it says already become this one. Whether
  // it is something new.
  note(username, text, weight = 2) {
    return this.add(this.friend(username).facts, text, weight, FACTS_MAX, '', true);
  }

  // A time together, in a line.
  happened(username, text, where = '') {
    return this.add(this.friend(username).times, text, 2, TIMES_MAX, where);
  }

  add(list, raw, weight, max, where = '', merge = false) {
    const text = clean(raw);
    if (!text) return false;
    const now = this.now();
    // Come to mind again: stronger, if it has been a while (as recall()).
    const freshen = (m, words) => Object.assign(m, { text: words, seen: now, weight: Math.max(m.weight, weightOf(weight)), recalls: now - m.seen >= RECALL_GAP ? Math.min(RECALLS_MAX, m.recalls + 1) : m.recalls });
    const same = list.find((m) => alike(m.text, text));
    const more = !same && merge ? list.find((m) => covers(m.text, text)) : null;
    const less = !same && !more && merge ? list.filter((m) => covers(text, m.text)) : [];
    // Whether it learnt anything: not when it was all said before.
    const learnt = same ? !within(text, same.text) : !more;
    // In the new words, unless they say less.
    if (same) freshen(same, within(text, same.text) && words(text).size < words(same.text).size ? same.text : text);
    else if (more) freshen(more, more.text);
    else if (less.length) {
      const [first, ...rest] = less;
      for (const m of rest) {
        Object.assign(first, { at: Math.min(first.at, m.at), weight: Math.max(first.weight, m.weight), recalls: Math.max(first.recalls, m.recalls) });
        list.splice(list.indexOf(m), 1);
      }
      freshen(first, text);
    } else list.push({ text, at: now, seen: now, recalls: 0, weight: weightOf(weight), ...(where ? { where } : {}) });
    if (list.length > max) {
      list.sort((a, b) => retention(b, now) * b.weight - retention(a, now) * a.weight);
      list.length = max;
      list.sort((a, b) => a.at - b.at);
    }
    this.changed();
    return learnt;
  }

  // Something about a friend that is no longer so.
  forget(username, raw) {
    const f = this.friends.get(usernameKey(username));
    const text = clean(raw);
    if (!f || !text) return false;
    const before = f.facts.length;
    f.facts = f.facts.filter((m) => !alike(m.text, text));
    if (f.facts.length !== before) this.changed();
    return f.facts.length !== before;
  }

  // A line in its own diary.
  write(raw) {
    const text = clean(raw);
    if (!text) return;
    this.diary.push({ text, at: this.now() });
    if (this.diary.length > DIARY_MAX) this.diary.splice(0, this.diary.length - DIARY_MAX);
    this.changed();
  }

  // What comes to mind about a friend, for its model: lines to put before
  // it, newest times first; the memories in it come back to mind. name: what
  // they go by here.
  recall(username, name = username) {
    const now = this.now();
    const f = this.friends.get(usernameKey(username));
    if (!f?.met) return [`You have never met ${name} before: this is the first time you play together.`];
    const lines = [];
    const old = f.names.find((n) => n !== name);
    const was = old ? ` (who went by "${old}" before)` : '';
    if (f.meetings <= 1) lines.push(`You met ${name}${was} for the first time ${whenSaid(f.met, now)}: this is your first time playing together.`);
    else lines.push(`You know ${name}${was}: you first met ${whenSaid(f.met, now)}, and this is time number ${f.meetings} you play together${f.last ? `; the time before was ${whenSaid(f.last, now)}` : ''}.`);
    const fresh = (m) => retention(m, now) >= GONE * 2;
    const facts = f.facts.filter(fresh).sort((a, b) => retention(b, now) * b.weight - retention(a, now) * a.weight).slice(0, 12);
    if (facts.length) {
      lines.push(`What you remember about ${name}:`);
      for (const m of facts) lines.push(`- ${m.text}${retention(m, now) < HAZY ? ' (you only half remember this)' : ''}`);
    }
    const times = f.times.filter(fresh).sort((a, b) => b.at - a.at).slice(0, 5);
    if (times.length) {
      lines.push(`Times with ${name}, newest first:`);
      for (const m of times) lines.push(`- ${whenSaid(m.at, now)}: ${m.text}${retention(m, now) < HAZY ? ' (it is a bit hazy)' : ''}`);
    }
    for (const m of [...facts, ...times]) {
      if (now - m.seen >= RECALL_GAP) {
        m.seen = now;
        m.recalls = Math.min(RECALLS_MAX, m.recalls + 1);
        this.changed();
      }
    }
    return lines;
  }

  // Its own days lately, for its model: lines, newest last.
  lately(n = 5) {
    const now = this.now();
    return this.diary
      .filter((d) => now - d.at < 7 * DAY)
      .slice(-n)
      .map((d) => `- ${whenSaid(d.at, now)}: ${d.text}`);
  }

  // What the admin page shows: each friend (most recently seen first, so
  // many at most) with what it remembers of them, and its diary, newest
  // first (so many lines at most).
  summary({ friends = Infinity, diary = Infinity } = {}) {
    const now = this.now();
    const show = (m) => ({ text: m.text, at: m.at, when: whenSaid(m.at, now), strength: Math.round(retention(m, now) * 100) / 100 });
    return {
      friends: [...this.friends.values()]
        .filter((f) => f.met)
        .sort((a, b) => b.seen - a.seen)
        .slice(0, friends)
        .map((f) => ({ username: f.username, name: f.names[0] ?? f.username, met: f.met, seen: f.seen, meetings: f.meetings, facts: f.facts.map(show), times: [...f.times].reverse().map(show) })),
      diary: [...this.diary]
        .reverse()
        .slice(0, diary)
        .map((d) => ({ text: d.text, at: d.at, when: whenSaid(d.at, now) })),
    };
  }

  // Faded memories forgotten, and friends long unseen (but for who they are).
  prune() {
    const now = this.now();
    for (const f of this.friends.values()) {
      f.facts = f.facts.filter((m) => retention(m, now) >= GONE);
      f.times = f.times.filter((m) => retention(m, now) >= GONE);
    }
    if (this.friends.size > FRIENDS_MAX) {
      const keep = [...this.friends.entries()].sort((a, b) => b[1].seen - a[1].seen).slice(0, FRIENDS_MAX);
      this.friends = new Map(keep);
    }
  }

  changed() {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => this.save(), SAVE_MS);
    this.timer.unref?.();
  }

  // Saved now, one save after another; a failed save is only logged.
  save() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.file) return this.saving;
    this.prune();
    const text = `${JSON.stringify({ friends: Object.fromEntries(this.friends), diary: this.diary }, null, 1)}\n`;
    const file = this.file;
    this.saving = this.saving.then(async () => {
      try {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, text);
        await rename(`${file}.tmp`, file);
      } catch (error) {
        this.log(`AI friend: its memories could not be saved (${error.message}).`);
      }
    });
    return this.saving;
  }
}

// The shape of a look back over time together (buddy.js reflect).
export const REFLECT_SCHEMA = {
  type: 'object',
  properties: {
    friends: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          remember: { type: 'array', items: { type: 'string' } },
          important: { type: 'array', items: { type: 'string' } },
          forget: { type: 'array', items: { type: 'string' } },
          time: { type: 'string' },
        },
        required: ['name', 'remember', 'forget', 'time'],
      },
    },
    diary: { type: 'string' },
  },
  required: ['friends', 'diary'],
};

// What its model is asked, looking back: what was said and done (lines,
// oldest first), and what it remembers already of each friend there.
export function reflectMessages(name, { where, said, done, known }) {
  const lines = [`You were on ${where}.`, ''];
  if (done.length) lines.push('What happened:', ...done.map((d) => `- ${d}`), '');
  if (said.length) lines.push('What was said (oldest first):', ...said, '');
  for (const k of known) lines.push(...k, '');
  lines.push(
    'Look back over this time as a real friend does, and decide what to remember. For each friend named above as one you know or are meeting:',
    '- "remember": new things worth remembering about them, as a good friend would: what they like and do not like, their pets, what they made or are proud of, what they are learning or are good at, plans and promises ("wants to build a zoo next time"), how they felt. Each one thing, in a few English words about them, like "loves dinosaurs" or "has a little sister called Jiwoo". Not every little word said, and nothing you remember already, unless it changed.',
    '- "important": the ones of those that really matter and should last (a birthday, a promise, a name). Also in "remember".',
    '- "forget": things remembered before that are no longer so (they said they like something else now), in the old words.',
    '- "time": one line about what you did together this time, in the past tense, like "built a pink castle with a slide for her, and she named it Starry", or "" when nothing much happened.',
    'Never remember passwords, addresses, phone numbers or other secrets.',
    'And "diary": one line for your own diary about this time, as yourself ("I"), or "".',
    'Answer with JSON only: {"friends": [{"name": "...", "remember": ["..."], "important": ["..."], "forget": ["..."], "time": "..."}], "diary": "..."}.',
  );
  return [
    { role: 'system', content: `You are ${name}, an AI friend in Kids World, a cozy 3D block-building game for children. You are looking back over time you just spent with friends, to remember it the way a real friend does.` },
    { role: 'user', content: lines.join('\n') },
  ];
}
