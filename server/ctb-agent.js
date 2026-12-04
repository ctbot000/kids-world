// A CTB worker's hands (ctb.js): one task done on a copy of this project,
// a git worktree of its own, by a language model — one of Z.ai's GLM models
// (llm.js), with no local standby — that looks around, edits and runs tests
// a step at a time. It calls its tools natively (llm.act): each answer, a
// step, is its thinking and one tool call or several, and its thinking goes
// back to it with the results, so it keeps its plan from one step to the
// next. The tools: plan, list, read, search, write, edit, test, look, diff,
// and done or give_up at the end. Every path stays inside the worktree, the
// only commands it can run are node's test runner on a test file there (the
// end-to-end tests a name at a time) and a look at the game (ctb-look.js:
// its script in a real page, screenshots back), and a JavaScript or JSON
// file it writes or edits is checked for syntax errors at once. A model that
// sees pictures (llm.sees) gets the screenshots, and any picture it reads,
// as pictures, the way a person checking a change looks at it.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstat, mkdir, readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { THEMES } from '../public/js/shared/worldgen.js';
import { look as lookAt, PICTURES_MAX } from './ctb-look.js';

export const TOOLS = ['plan', 'list', 'read', 'search', 'write', 'edit', 'test', 'look', 'diff', 'done', 'give_up'];

// Steps for one task, a step being one answer from the model, however many
// tools it calls in it. A change across a few big files took a worker more
// than 60 just to read its way round them.
export const MAX_STEPS = 100;
// With nothing changed yet, the share of the steps after which a worker is
// told to make the change, and after which looking around (list, read,
// search) is refused until it does: told to, a worker still went on with
// "a few final reads" for twenty steps.
const NUDGE_AT = 0.4;
const LOOK_UNTIL = 0.6;
const LOOKING = new Set(['list', 'read', 'search', 'look']);
// What a worker out of steps is asked for, for the next try to carry on from.
const HANDOFF = 'You are out of steps. What you have changed is kept, and the next try carries on from it, starting with only the task and what you write now. Write that note: what is done (files and what each change does), what is left to do, and anything to check or fix first (a test not yet run, an edit that may be wrong). Plain, short lines, at most 15, as your answer in words: call no tool.';
// What a worker out of steps that gets more (carryOn) is asked for first:
// where it is, in its own words, near the end of the conversation, as the
// older results in it are cut short.
const TAKE_STOCK = 'You are out of steps for now, and get as many again to finish, with everything above kept. First take stock, to keep your bearings: what is done (files and what each change does), what is left to do, and anything to check or fix first (a test not yet run, an edit that may be wrong). Plain, short lines, at most 15, as your answer in words: call no tool.';
const HANDOFF_MAX = 3000;
// A message from the admin page while a worker works (Company.say): how it
// is put to the model, before its next answer.
export const MESSAGE_MAX = 4000;
const heardFrom = (text) => `A message from the person who runs CTB, sent while you work:\n\n${text}\n\nAnswer what it asks in the words of your next answer, alongside its calls, and do what it says as part of this task.`;
// The model's failures in a row (an empty answer now and then) a task survives.
const FAILURES = 5;
// How long to wait before asking again while the model is busy (overloaded,
// or down for a moment: llm.js marks those errors busy), longer each time,
// about eight minutes in all; those tries are not among the failures above.
// Five tries at once gave up on an overload that was over a minute later.
const BUSY_WAITS = [5, 15, 30, 60, 120, 240].map((s) => s * 1000);
// The longest wait the model may ask for itself (Retry-After).
const WAIT_MAX = 10 * 60 * 1000;
// How much of a read the model sees (up to READ_LINES lines, as many as fit
// in READ_MAX characters: the big files run to 9,000 lines of about 50
// characters), of any other result, and of the older ones.
const READ_LINES = 600;
const READ_MAX = 40000;
const RESULT_MAX = 16000;
const OLD_RESULT_MAX = 400;
// The newest results kept whole, up to KEEP_CHARS in all (about 90,000
// tokens of GLM's million). Past it the oldest are cut short until the rest
// is down to KEEP_TO of that, all at once, so the start of the prompt, which
// Z.ai keeps cached at a lower price, stays the same for many steps instead
// of changing at every one. Keeping only the newest ten whole, a worker on a
// change across a few big files forgot what it had read, read it again, and
// ran out of steps without one edit.
const KEEP_CHARS = 320000;
const KEEP_TO = 0.6;
// The model's thinking given back with its answers, the newest first, up to
// this many characters; older thinking is left out, whole, in the same way
// (what is given back must be as it came).
const THINK_CHARS = 80000;
const SEARCH_HITS = 100;
// The most lines a search shows after each match.
const AFTER_MAX = 30;
// A query with these in means something else as a pattern than as text.
const PATTERN_CHARS = /[\\^$.|?*+()[\]{}]/;
// The most steps in a plan, and characters in one; and how many steps the
// plan may stay where it is before the model is reminded to move it on (a
// worker planned five and did them all on the first).
const PLAN_STEPS = 20;
const PLAN_STEP_MAX = 200;
const PLAN_STALE = 15;
const TEST_MS = 6 * 60000;
// The end-to-end tests: real Chrome pages playing the game, far too many to
// run at once, so a name at a time, given longer. On a Mac they run kept
// awake (caffeinate), as with the display asleep their pages draw nothing.
const E2E = 'test/e2e.test.js';
const E2E_MS = 12 * 60000;
const CAFFEINATE = '/usr/bin/caffeinate';
const SKIP = new Set(['.git', 'node_modules']);
// Pictures: the kinds a model reads (and how big), how many stay in the
// conversation, and how many are kept of those once there are more, the
// oldest dropped all at once, as older results are, so the start of the
// prompt stays the same for a while.
const PICTURE = /\.(png|jpe?g)$/i;
const PICTURE_BYTES = 5 * 1024 * 1024;
const PICTURES_KEPT = 8;
const PICTURES_KEPT_TO = 4;
// What a player sees is drawn from here: a change in it is looked at before
// done (not a What’s new entry, written last).
const SHOWN = /^public\/(?!js\/news\.js$)/;
// The model's answers: long enough for its thinking and a whole file, given
// time to write them.
// The temperature is what Z.ai advises for GLM-5.4 and its thinking (1, its
// default): lower, a thinking model goes round in circles more.
export const LLM_OPTS = { maxTokens: 32000, timeoutMs: 8 * 60000, temperature: 1 };

// A tool as the model is told of it. Each asks for a thought first, which
// shows on the worker's computer on the island and stays in the
// conversation as what each step was for.
const tool = (name, description, properties = {}, required = []) => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: {
      type: 'object',
      properties: { thought: { type: 'string', description: 'Why this step, in one short sentence (it shows on your computer on the CTB island).' }, ...properties },
      required: ['thought', ...required],
    },
  },
});
const str = (description) => ({ type: 'string', description });
const yes = (description) => ({ type: 'boolean', description });

export const TOOL_DEFS = [
  tool('plan', `Your plan for the task: its steps in order, a short line each, and the one you are on, which is shown after every result. Make it once you know where the change goes; as you start each next step, call it again with now alone (the steps are kept). Call it in the same answer as other calls, never on its own.`, { steps: { type: 'array', items: { type: 'string' }, description: `The steps, in order, each written out (at most ${PLAN_STEPS}); leave them out to keep the ones you have.` }, now: { type: 'integer', description: 'The step you are on now, counting from 1.' } }, ['now']),
  tool('list', 'The files and folders in a folder of the project.', { path: str('The folder; "" for the top.') }),
  tool('read', `A file's lines, numbered: up to ${READ_LINES} at a time, fewer when they are long (about ${READ_MAX / 1000},000 characters). What you read stays above: read each part once and go back to it there.`, { path: str('The file.'), from: { type: 'integer', description: 'The first line, counting from 1.' }, to: { type: 'integer', description: 'The last line.' } }, ['path']),
  tool('search', `Lines matching a Perl regular expression, in a file or a folder or everywhere (up to ${SEARCH_HITS} shown): "spray|splash" finds either word, "stepBombs\\s*\\(" a call. Escape . ( ) [ ] { } + * ? | ^ $ \\ to find them as written, or give exact. A query that is no pattern, or that matches nothing as one, is looked for exactly as written.`, { query: str('What to find: a regular expression, or with exact the text as written.'), path: str('A file or folder to look in; leave it out for everywhere.'), after: { type: 'integer', description: `Lines to show after each match too (up to ${AFTER_MAX}): enough to see a function or a block whole without reading the file.` }, exact: { type: 'boolean', description: 'Look for query exactly as written, not as a pattern.' }, ignore_case: { type: 'boolean', description: 'Capital and small letters alike.' } }, ['query']),
  tool('write', 'A new file, or a whole file replaced; prefer edit for an existing file. A JavaScript or JSON file is checked as it is written, and you are told of a syntax error.', { path: str('The file.'), content: str('All of it.') }, ['path', 'content']),
  tool('edit', 'Replace the text old, which must appear exactly once in the file (copy it exactly, with its indentation), with new. A JavaScript or JSON file is checked after the edit, and you are told of a syntax error.', { path: str('The file.'), old: str('The text there now.'), new: str('The text to put there instead.') }, ['path', 'old', 'new']),
  tool('test', `Run one test file in test/ with node --test, such as test/school.test.js: run the tests for what you changed. ${E2E} plays the game in real Chrome pages and is far too long to run whole: give name to run only the tests whose titles contain it, and touch to play them as on a touch screen.`, { path: str('The test file.'), name: str(`Part of the titles of the tests to run (for ${E2E}, needed).`), touch: { type: 'boolean', description: `For ${E2E}: as on a touch screen, with no mouse.` } }, ['path']),
  tool(
    'look',
    `See the game as a player does, from your working copy, in real Chrome pages: a new island is made (Flat Land unless island says), the ground round the player cleared, and script run in the player’s page, as the body of an async function with these in scope: kw (window.kidsWorld), game (kw.game), room (the island’s room, run in this page: room.natureCell([x, y, z], B.DISH) puts a block, which reaches game’s own world a moment later, so wait(300) before a shot), me (the player’s body: x, y, z), at ([x, y, z], the block the player’s feet are in), B (the blocks module: B.AIR, B.DISH, …), wait(ms), log(...values), and await shot(name, { ui }), a picture of what the player sees at that moment (with ui true, the whole screen with its buttons and windows; at most ${PICTURES_MAX} a look; not awaited, it is taken a moment later, after the script has gone on). The camera is kw.renderer.view, behind the player: yaw (Math.PI * 0.85 at first; 0 looks toward -z, Math.PI toward +z), pitch (0.45, looking down a little) and dist (8, how far back): turn it to what you look at and bring it in (3 to 5), or the player may hide it. With friend, a second player joins and stands 3.5 blocks off on the -z side, looking at the player: friend.run(async ({ kw, game, me, at, B, wait, arg }) => …, arg) runs in their page and resolves to what it returns, and await friend.shot(name, { ui }) is a picture of what they see. What the script logs and returns comes back with any errors in the pages, and the pictures follow. Look whenever you change what a player sees, and look to find out what the game does (where a thing is drawn, how it moves, what a value is) rather than guessing or rerunning a test to find out.`,
    {
      script: str('JavaScript: the body of an async function, run in the player’s page once they stand on the new island.'),
      island: str(`The island to make: ${THEMES.map((t) => `${t.key} (${t.name})`).join(', ')}.`),
      monsters: yes('Monsters on the island.'),
      clear: yes('false: the island as made, nothing cleared, animals about.'),
      time: { type: 'number', description: 'The time of day, 0 to 1: 0.35 unless given, 0.5 noon, night below 0.2 or above 0.8.' },
      phone: yes('On a phone held upright (390 by 844 pixels): touch, no mouse.'),
      player: { type: 'object', description: 'The player’s profile, over the default one: { look: { animal: "bear", pet: { kind: "puppy", coat: "brown", name: "Biscuit" } } }.' },
      friend: { type: 'object', description: 'A friend who joins: their profile, like player ({} for the default one).' },
    },
    ['script'],
  ),
  tool('diff', 'What you have changed so far.'),
  tool('done', 'Finished: the change is whole and the tests you ran pass. All the unit tests are run then, and any that fail come back to you.', { title: str('The pull request title: short, imperative.'), summary: str('What you changed and how you tested it, in Markdown.') }, ['title', 'summary']),
  tool('give_up', 'The task cannot be done at all (unclear, or impossible). Not for running short of steps: when they run out, what you have changed is kept, and the work carries on from it.', { summary: str('Why it cannot be done.') }, ['summary']),
];

// Today's date in Korea, where the game's news is dated.
export const today = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);

// The project's rules for whoever works on it, as the system prompt says
// them, with what reviews of the workers' earlier pull requests found
// missing most often (the merge-pr skill fixed those before merging).
export function systemPrompt({ name, company = 'CTB', project = 'kids-world', layout = '', date = today(), sees = true }) {
  return [
    `You are ${name}, a software engineer at ${company}, a company that builds ${project}: a 3D block-building island game for kids, played together in the browser, with pets and animals to ride and adventures with monsters to bop (three.js, plain ES modules, no build step; a Node server in server/; tests with node:test in test/).`,
    'You are given one task, a GitHub issue. Do it by changing the code in your working copy with your tools, then call done. Each answer of yours is a step, and steps run out: put every call that does not wait on the result of another into one answer (three searches at once, or a search and two reads).',
    `Work in this order. Find where the change goes, and how the game already does something like it, to do it the same way: search before you read, several names at once (a pattern such as "spray|splash"), with after to see the lines below each match, then read only the parts you need. Make a plan with plan, a short line a step. Make the change as soon as you know where it goes (a small first version if need be, then build on it), run its tests, ${sees ? 'look at it with look as a player sees it, fix what fails or looks wrong,' : 'fix what fails,'} and call done. What you have read stays above: go back to it there rather than reading it again.`,
    'Rules: match the style, naming and comment density of the code around a change (comments in plain words saying what and why). Keep the change focused on the task, and leave alone what it does not ask to change. Never edit package-lock.json, public/vendor/ or public/keeper.json. A file you add only to try something out (a scratch test) is no part of the change: when you are done with it, write it empty, and it is left out; any file named with scratch or debug in test/ is left out too. Do not finish before the tests you ran pass.',
    'Now and then a message comes between your steps from the person who runs CTB (it says so): answer it in the words of your next answer, alongside its calls, and do what it asks as part of the task.',
    'What reviews of earlier pull requests found missing most often, so check each one:',
    '- A player must get to it in play. Follow the path from the key or button (ui.js, main.js) through game.js and the message to room.js and the sims, and look for guards that already rule the case out (riding, say). A unit test that sets a state up by hand, or calls a room method directly, proves that method, not that a player gets there: test the way play goes, at its pace (a player’s moves reach the room about every 100 ms, out of step with its ticks).',
    '- Test from where players really stand, not only where your test put them: from as far off as play lets them (a tap reaches a block 24 blocks away, tools.js REACH) as well as right beside it, and on a touch screen, which has no right-click, so whatever a right-click does needs another way there.',
    '- Every way to play: a button for touch screens as well as a key, and it fits on a phone.',
    '- Friends: what one player does, the others on the island see, sent through the room and drawn on their pages. New fields go at the end of what is packed (pack and unpack), and older saves and messages still read.',
    '- Seen means in view, not only sent: the camera behind a player looks up only a little (render/renderer.js), so anything high overhead or far off is not seen unless the view turns to it. A firework once burst where the player who lit it never saw it.',
    '- Adventure Isle, the shared story island (game.shared), has rules of its own: a change meant for islands must not reach it unless the task says so.',
    '- What a player keeps (stats, profile) is merged across their devices by the keeper: anything new that is kept must merge without losing what either device had.',
    '- Never catch an error and carry on as if nothing happened: a swallowed error once hid a window that never drew its pictures.',
    sees
      ? '- Look at what you changed as players see it, with look: up close and from where a player would stand, from a friend’s page when friends see it, on a phone when it puts something on the screen, and by night when it lights up. Tests pass on looks that are wrong: a pet once ate a block short of its plate, and only a picture showed it. Check each picture against the task’s words: parts floating, sunk or facing the wrong way, the wrong size beside a player, hidden behind something, text cut off or covered.'
      : '',
    '- To find out what the game does (where a thing is, how it moves, what a value is, how long something takes), play it with look and log it, rather than guessing, or editing a test and running it again to see.',
    '- Read a fact before you build on it; never guess it. When you wonder what a value is or what the code does (a constant, a default, how a block is drawn), read the code that says so. Read a name through the import in the file you are changing: several modules export the same name (REACH is 24 in tools.js but 3.5 in arcade.js and go.js), and a firework once took the wrong one, so it could not be lit from a few steps back.',
    '- Search a new name before using it: a field named like a method of the same object (avatar.swing, the weapon swing) breaks that method.',
    '- In a single-quoted string, write an apostrophe as ’ (King’s), as the code does: a straight one ends the string, and a syntax error in a page script stops the whole game.',
    `- Anything a player sees or does gets an end-to-end test in ${E2E} that plays it in a real page: put it beside a test of something like it, start it the way that one does, and run it with test and its name three times in all, on touch for one of them when it has a button: islands are made at random, so one pass can be luck (a tree once hid the block a test tapped).`,
    `- README.md: under "What you can do", what a player can do now, and under "Tests", what the tests cover. Anything players will notice also gets a What’s new entry at the top of NEWS in public/js/news.js: a new id, today’s date (${date}), an icon, a title and a few lines for kids.`,
    layout ? `The project's layout, from its README:\n${layout}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// A path the model gave, inside the worktree (resolved through symlinks
// that already exist), or an Error saying why not.
export async function inside(root, path) {
  const rel = String(path ?? '').trim().replace(/^(\.\/)+/, '');
  if (isAbsolute(rel) || rel.split(/[\\/]/).includes('..')) return new Error(`${path} is not a path inside the project.`);
  if (rel.split(/[\\/]/)[0] === '.git') return new Error('.git is off limits.');
  const full = resolve(root, rel);
  const realRoot = await realpath(root);
  // The deepest part of the path that exists, resolved, must stay inside.
  let probe = full;
  for (;;) {
    try {
      const real = await realpath(probe);
      if (real !== realRoot && !real.startsWith(realRoot + sep)) return new Error(`${path} leads outside the project.`);
      break;
    } catch {
      const up = dirname(probe);
      if (up === probe) break;
      probe = up;
    }
  }
  return full;
}

function run(file, args, { cwd, timeout = 60000, env = process.env, signal } = {}) {
  return new Promise((done) => {
    execFile(file, args, { cwd, timeout, env, signal, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      done({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, out: `${stdout}${stderr}`, killed: Boolean(error?.killed), stopped: error?.name === 'AbortError' });
    });
  });
}

// The environment for running tests: as this process's, but never as a
// test runner's child (NODE_TEST_CONTEXT), which would report to a parent
// that is not there and exit 0 whatever the tests do.
export function testEnv(env = process.env) {
  const { NODE_TEST_CONTEXT, ...rest } = env;
  return { ...rest, CI: '1' };
}

const cut = (text, max) => (text.length <= max ? text : `${text.slice(0, max)}\n… (${text.length - max} more characters cut)`);
// The end of a long output, where test failures and totals are.
const tail = (text, max) => (text.length <= max ? text : `… (${text.length - max} characters cut)\n${text.slice(-max)}`);
// A test's name as a pattern matching just that text.
const literally = (text) => text.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
// A read's first line, which says what it holds (and how far a read cut
// short by its size got).
const READ_HEAD = /^.* \(lines (\d+)-(\d+) of (\d+)[^)\n]*\)\n/;

// One task, worked through: run() resolves to { ok, title, summary, steps }
// (ok false with why on giving up, running out of steps, or the model
// failing). onStep is told of each tool call ({ thought, tool, its
// arguments, id }, and the step), for the island and the admin page; onCall
// of each answer from the model ({ step, ms, trace, error }) and onResult of
// each result it is given (n, the call, the words), for the run log
// (ctb-runs.js), and onPictures of the pictures a call gives back (n, the
// call, [{ name, url }]), whether or not the model sees them. Work kept
// from an earlier try: base, the commit the changes are counted from (main
// as it was), changed, the files changed since, and earlier, what that try
// said of it. hear() takes a message from the admin page for the model, and
// stop() stops the task at once, a model's answer or a test cut short.
export class Agent {
  constructor({ llm, root, name, task, layout = '', maxSteps = MAX_STEPS, onStep = () => {}, onUsage = () => {}, onCall = () => {}, onResult = () => {}, onPictures = () => {}, node = process.execPath, stopped = () => false, pause = null, base = 'HEAD', changed = [], earlier = '', date = today(), looker = lookAt, sees = null }) {
    this.llm = llm;
    // A look at the game (ctb-look.js look, tests pass their own), and
    // whether the model sees the pictures it takes.
    this.looker = looker;
    this.sees = sees ?? (typeof llm.sees === 'function' && llm.sees() === true);
    this.root = root;
    this.name = name;
    this.task = task;
    this.maxSteps = maxSteps;
    // The steps a try gets, and where this stretch of them started: as many
    // again come after the first when a big task carries on (carryOn), and
    // a few more when the unit tests fail after done (extend). The pushes
    // to get on with the change go by the stretch.
    this.budget = maxSteps;
    this.from = 0;
    this.onStep = onStep;
    this.onUsage = onUsage;
    this.onCall = onCall;
    this.onResult = onResult;
    this.onPictures = onPictures;
    this.base = base;
    this.node = node;
    // Stopped from the admin page (stop), or with the server.
    this.halt = new AbortController();
    this.stopped = () => stopped() || this.halt.signal.aborted;
    // Messages from the admin page not yet given to the model.
    this.inbox = [];
    // How a wait is spent (tests pass their own): in short sleeps, cut off
    // when the server stops.
    this.pause =
      pause ??
      (async (ms) => {
        for (const end = Date.now() + ms; !this.stopped() && Date.now() < end; ) await new Promise((done) => setTimeout(done, Math.min(1000, end - Date.now())));
      });
    // The conversation: the system prompt and the task, then each answer
    // ({ role: 'assistant', content, reasoning, calls }) followed by a
    // result for each of its calls ({ role: 'tool', id, content }), and now
    // and then a word from outside (the unit tests failing) as a user turn.
    this.messages = [
      { role: 'system', content: systemPrompt({ name, layout, date, sees: this.sees }) },
      { role: 'user', content: `Your task, GitHub issue #${task.number}: ${task.title}\n\n${task.body || '(no description)'}${changed.length ? `\n\nAn earlier try at this did not finish, and its work is already in your working copy (diff shows it): ${changed.join(', ')}. Carry on from it rather than starting over.${earlier ? ` What that try said when it stopped:\n\n${earlier}` : ''}` : ''}` },
    ];
    this.steps = 0;
    this.changed = new Set(changed);
    // What this try changed itself. The push to make a change goes by it,
    // not by changed: carrying on from kept work, a try counts as having
    // changed every file that work touched, and one read for 48 steps so.
    this.made = new Set();
    // Reads whose lines are still in view: { path, start, end, step, message }.
    this.reads = [];
    // The model's plan ({ steps, now, at: the step it was last set }), or null.
    this.plan = null;
    // Files players see changed since the model last looked at the game,
    // and whether done has asked for a look at them yet.
    this.unseen = new Set();
    this.askedLook = false;
  }

  // The conversation as the model is sent it, in the API's own shape: the
  // answers with their tool calls (and their thinking while it is kept),
  // and each result naming the call it answers.
  sent() {
    return this.messages.map((m) => {
      if (m.role === 'tool') return { role: 'tool', tool_call_id: m.id, content: m.content };
      if (m.role !== 'assistant') return { role: m.role, content: m.content };
      return {
        role: 'assistant',
        content: m.content ?? '',
        ...(m.reasoning ? { reasoning_content: m.reasoning } : {}),
        ...(m.calls?.length ? { tool_calls: m.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.bad ?? JSON.stringify(c.args ?? {}) } })) } : {}),
      };
    });
  }

  // The model's next answer, the tokens it took counted.
  async next() {
    const trace = {};
    const t0 = Date.now();
    let error = null;
    try {
      return await this.llm.act(this.sent(), TOOL_DEFS, trace, { ...LLM_OPTS, signal: this.halt.signal });
    } catch (e) {
      error = e;
      throw e;
    } finally {
      if (trace.usage?.length) this.onUsage(trace.usage);
      this.onCall({ step: this.steps + 1, ms: Date.now() - t0, trace, error });
    }
  }

  // Carries on where a run a restart stopped left off: its steps and their
  // results (its run log's step events, ctb-runs.js), back in the
  // conversation, as if it had never stopped, the calls of one answer
  // together (their thinking is not kept there, so it is left out). A log
  // from before the tools were called natively has one call a step, and an
  // answer that was no step at all comes back as words. How many steps
  // that was.
  resume(steps) {
    let answer = null;
    let at = null;
    for (const e of steps) {
      const step = e.step && typeof e.step === 'object' ? e.step : {};
      // The steps given after the unit tests failed, or to carry on with,
      // and messages from the admin page: given again as they were.
      if (step.tool === 'gate' || step.tool === 'carry' || step.tool === 'message') {
        this.messages.push({ role: 'user', content: e.result, result: true });
        if (Number.isInteger(step.until)) [this.from, this.maxSteps] = [this.steps, step.until];
        answer = null;
        continue;
      }
      if (!TOOLS.includes(step.tool)) {
        this.messages.push({ role: 'assistant', content: typeof step.said === 'string' ? step.said : JSON.stringify(e.step ?? null), reasoning: '', calls: [] });
        this.steps++;
        this.messages.push({ role: 'user', content: e.result, result: true });
        answer = null;
        continue;
      }
      if (!answer || e.n !== at) {
        answer = { role: 'assistant', content: '', reasoning: '', calls: [] };
        this.messages.push(answer);
        this.steps++;
        at = e.n;
      }
      const { tool: name, id, ...args } = step;
      const call = { id: typeof id === 'string' && id ? id : `call_${this.steps}_${answer.calls.length}`, name, args };
      // What it changed before the restart is this try's own, and its plan still its plan.
      if (/^Result of (write:\nWrote|edit:\nEdited) /.test(e.result)) {
        const path = this.span(step.path).path;
        this.made.add(path);
        if (SHOWN.test(path)) this.unseen.add(path);
      }
      if (name === 'look' && /\nPictures, in the message after/.test(e.result)) this.unseen.clear();
      if (name === 'plan' && /^Result of plan:\nNoted/.test(e.result)) this.planned(args.steps, args.now);
      answer.calls.push(call);
      this.messages.push({ role: 'tool', id: call.id, content: e.result, result: true });
    }
    this.shorten();
    return this.steps;
  }

  // A word for the model from outside its tools (the unit tests failing,
  // or an answer that called none), as a user turn, also told to onResult.
  tell(step, content, extra = {}) {
    const message = { role: 'user', content, result: true, ...extra };
    this.messages.push(message);
    this.onResult(this.steps, step, content);
    return message;
  }

  // A tool call's result, also told to onResult.
  answer(call, step, content) {
    const message = { role: 'tool', id: call.id, content, result: true };
    this.messages.push(message);
    this.onResult(this.steps, step, content);
    return message;
  }

  // Older results cut short, and older thinking left out, so the prompt
  // stays a manageable size: each in one go once over its limit, down to
  // KEEP_TO of it.
  shorten() {
    const results = this.messages.filter((m) => m.result && !m.cut);
    let kept = results.reduce((sum, m) => sum + m.content.length, 0);
    if (kept > KEEP_CHARS) {
      for (const m of results) {
        if (kept <= KEEP_CHARS * KEEP_TO) break;
        if (m.content.length <= OLD_RESULT_MAX) continue;
        kept -= m.content.length;
        m.content = `${m.content.slice(0, OLD_RESULT_MAX)}\n… (older result cut short; read it again if you need it)`;
        m.cut = true;
      }
    }
    const shown = this.messages.filter((m) => m.pictures);
    let pictures = shown.reduce((sum, m) => sum + m.pictures, 0);
    if (pictures > PICTURES_KEPT) {
      for (const m of shown) {
        if (pictures <= PICTURES_KEPT_TO) break;
        pictures -= m.pictures;
        m.content = `${m.content[0].text} (No longer shown, to keep the conversation small: look again to see them.)`;
        m.pictures = 0;
      }
    }
    const thoughts = this.messages.filter((m) => m.role === 'assistant' && m.reasoning);
    let thinking = thoughts.reduce((sum, m) => sum + m.reasoning.length, 0);
    if (thinking > THINK_CHARS) {
      for (const m of thoughts) {
        if (thinking <= THINK_CHARS * KEEP_TO) break;
        thinking -= m.reasoning.length;
        m.reasoning = '';
      }
    }
  }

  // A read of lines still in view, whole, from an earlier read (and the file
  // not changed since): which step that was, or 0.
  seenAt(path, from, to) {
    const want = this.span(path, from, to);
    return this.reads.find((r) => !r.message.cut && r.path === want.path && r.start <= want.start && r.end >= want.end)?.step ?? 0;
  }

  // The file and lines a read asks for, as read() takes them (the end
  // unknown until it is read: what it asks for at most).
  span(path, from, to) {
    const rel = String(path ?? '').trim().replace(/^(\.\/)+/, '');
    const start = Math.max(1, Number.isInteger(from) ? from : 1);
    return { path: rel, start, end: Math.min(Number.isInteger(to) && to >= start ? to : start + READ_LINES - 1, start + READ_LINES - 1) };
  }

  // What a result says after it: the step, the step of the plan it is on,
  // and a push to get on with it once NUDGE_AT of this stretch's steps are
  // gone with nothing changed, or to finish near the end.
  footer() {
    const left = this.maxSteps - this.steps;
    const p = this.plan;
    const plan = p ? ` Your plan: step ${p.now} of ${p.steps.length}, “${p.steps[p.now - 1]}”${this.steps - p.at >= PLAN_STALE ? ` (since step ${p.at}: move it on with plan when you start the next one)` : ''}.` : '';
    if (left <= 5) return `\n(Step ${this.steps} of ${this.maxSteps}: ${left} left. Finish with done if the change is whole and its tests pass; if not, use them on it: what you have changed is kept, and the work carries on from it.${plan})`;
    if (!this.made.size && this.steps - this.from >= (this.maxSteps - this.from) * NUDGE_AT) return `\n(Step ${this.steps} of ${this.maxSteps}, and nothing changed${this.changed.size ? ' in this try' : ''} yet: stop looking around and make the change now, a small first version if need be.${plan})`;
    return `\n(Step ${this.steps} of ${this.maxSteps}.${plan})`;
  }

  // More steps for the conversation to go on with, told to the model as a
  // word from outside, the step they now go to kept with it in the run log
  // (so a restart gives them back as they were): why, 'gate' (the unit
  // tests failing after done) or 'carry' (carryOn).
  extend(steps, why, content) {
    [this.from, this.maxSteps] = [this.steps, this.steps + steps];
    return this.tell({ tool: why, until: this.maxSteps }, content);
  }

  // Out of steps on a big task, as many again, the conversation and all
  // kept, as a person keeps going on a big change rather than starting over:
  // first where it is, in its own words, as older results above are cut
  // short.
  async carryOn(steps = this.budget) {
    const note = await this.handoff(TAKE_STOCK);
    return this.extend(steps, 'carry', `You get ${steps} more steps to finish, with everything above.${note ? ` Where you are, as you said just now:\n\n${note}\n\nCarry on from there.` : ' Carry on from where you are.'}`);
  }

  // A message from the admin page, for the model before its next answer.
  hear(text) {
    const words = String(text ?? '').trim().slice(0, MESSAGE_MAX);
    if (words) this.inbox.push(words);
    return this.inbox.length;
  }

  // Stopped from the admin page: its answer awaited, or a test or a look
  // going on, cut short, and no step after.
  stop() {
    this.halt.abort(new Error('Stopped from the admin page.'));
  }

  async run() {
    let failures = 0;
    let waits = 0;
    while (this.steps < this.maxSteps) {
      if (this.halt.signal.aborted) return { ok: false, why: 'stopped from the admin page', halted: true, steps: this.steps };
      if (this.stopped()) return { ok: false, why: 'stopped', steps: this.steps };
      // Messages sent while it worked: read before its next answer, as a
      // person reads one between steps.
      if (this.inbox.length) {
        const text = this.inbox.splice(0).join('\n\n');
        this.tell({ tool: 'message', text }, heardFrom(text));
      }
      let answer;
      try {
        answer = await this.next();
      } catch (error) {
        if (error.busy && waits < BUSY_WAITS.length) {
          await this.pause(Math.min(Math.max(BUSY_WAITS[waits++], error.waitMs ?? 0), WAIT_MAX));
          continue;
        }
        if (++failures >= FAILURES) return { ok: false, why: `the model failed: ${error.message}`, steps: this.steps };
        continue;
      }
      failures = 0;
      waits = 0;
      this.steps++;
      const said = String(answer?.content ?? '').trim();
      const calls = Array.isArray(answer?.calls) ? answer.calls : [];
      this.messages.push({ role: 'assistant', content: answer?.content ?? '', reasoning: answer?.reasoning ?? '', calls });
      if (!calls.length) {
        this.tell({ thought: said.slice(0, 400), said: said.slice(0, 4000) }, `That is no step: take the next one by calling a tool${this.changed.size ? ', or done if the change is whole and its tests pass' : ''}.${this.footer()}`);
        this.shorten();
        continue;
      }
      let finished = null;
      // The pictures this answer's calls give back, shown after its results.
      const pictures = [];
      for (const [k, call] of calls.entries()) {
        const { thought = '', ...args } = call.args ?? {};
        const step = { ...args, thought: String(thought).trim() || said.slice(0, 400) || String(answer?.reasoning ?? '').trim().split('\n')[0].slice(0, 200), tool: call.name, id: call.id };
        // The step's count, and a push when it is time, after the last
        // result of an answer.
        const give = (content) => this.answer(call, step, k === calls.length - 1 ? `${content}${this.footer()}` : content);
        if (finished) {
          give('Not done: you finished with an earlier call in this answer.');
          continue;
        }
        if (call.bad !== undefined) {
          give(`Error: the arguments were not one JSON object, so nothing was done. Call ${call.name} again with them as one.`);
          continue;
        }
        if (!TOOLS.includes(call.name)) {
          give(`Error: there is no tool ${call.name}. The tools are ${TOOLS.join(', ')}.`);
          continue;
        }
        this.onStep(step, this.steps);
        if (call.name === 'done') {
          if (!this.changed.size) {
            give('You have changed nothing yet. Make the change first, or give_up if it cannot be done.');
            continue;
          }
          // Once, as a person checking a change looks at it before calling it
          // done (not on the last step, which leaves no step to look in).
          if (this.unseen.size && this.sees && !this.askedLook && this.steps < this.maxSteps) {
            this.askedLook = true;
            give(`Not done yet: you changed what players see (${[...this.unseen].slice(0, 6).join(', ')}) and have not looked at it since. Look at it with look, as players see it (and friends, when they see it too), and fix what looks wrong; then call done again. If a player sees no difference, call done again now.`);
            continue;
          }
          finished = { ok: true, title: String(step.title || this.task.title).slice(0, 120), summary: String(step.summary || ''), steps: this.steps, changed: [...this.changed] };
          give('Finished: all the unit tests are run now.');
          continue;
        }
        if (call.name === 'give_up') {
          finished = { ok: false, why: String(step.summary || 'gave up'), steps: this.steps };
          give('Given up.');
          continue;
        }
        let result;
        const seen = step.tool === 'read' ? this.seenAt(step.path, step.from, step.to) : 0;
        const enough = LOOKING.has(step.tool) && !this.made.size && this.steps - this.from > (this.maxSteps - this.from) * LOOK_UNTIL;
        this.cutRead = false;
        try {
          if (enough) result = 'No more looking around until you have changed something: you have read enough. Make the change now with edit or write, a small first version if need be, from what is above; or give_up and say why.';
          else if (seen) result = `You read these lines at step ${seen}, and they are still above, whole and unchanged: use them there instead of reading them again.`;
          else result = await this.use(step);
        } catch (error) {
          result = `Error: ${error.message}`;
        }
        // A result with pictures (a look, or a picture read): its words here, and the pictures after.
        if (result && typeof result === 'object') {
          if (result.pictures?.length) this.onPictures(this.steps, step, result.pictures);
          const got = this.sees ? (result.pictures ?? []) : [];
          pictures.push(...got);
          if (step.tool === 'look' && got.length) this.unseen.clear();
          result = `${result.text}${result.pictures?.length && !this.sees ? '\n(Your model cannot see pictures, so they are not shown: log what you need to know.)' : ''}`;
        }
        const message = give(`Result of ${step.tool}:\n${cut(result, step.tool === 'read' ? READ_MAX + 1000 : RESULT_MAX)}`);
        if (['write', 'edit'].includes(step.tool)) {
          const rel = this.span(step.path).path;
          this.reads = this.reads.filter((r) => r.path !== rel);
          if (SHOWN.test(rel) && /^(Wrote|Edited) /.test(result)) this.unseen.add(rel);
        }
        // Lines read up to the file's end cover any read further down it too.
        const lines = !seen && !enough && step.tool === 'read' && !this.cutRead && READ_HEAD.exec(result);
        if (lines) this.reads.push({ ...this.span(step.path), start: Number(lines[1]), end: lines[2] === lines[3] ? Infinity : Number(lines[2]), step: this.steps, message });
      }
      if (pictures.length) this.show(pictures);
      this.shorten();
      if (finished) return finished;
    }
    return { ok: false, why: `ran out of steps (${this.maxSteps})`, outOfSteps: true, steps: this.steps };
  }

  // Pictures for the model, after an answer's results (a tool's result is
  // words only): a word from outside, as a person looks at screenshots.
  show(pictures) {
    const said = `The pictures from step ${this.steps}, in order: ${pictures.map((p, k) => `${k + 1}. ${p.name}`).join(', ')}.`;
    this.messages.push({ role: 'user', content: [{ type: 'text', text: said }, ...pictures.map((p) => ({ type: 'image_url', image_url: { url: p.url } }))], pictures: pictures.length });
  }

  // Out of steps: a note from the model for whoever carries on — what is
  // done, what is left, what to check first — or, asked so, for itself
  // (carryOn). '' when it gives none.
  async handoff(ask = HANDOFF) {
    const trace = {};
    const t0 = Date.now();
    let error = null;
    try {
      const answer = await this.llm.act([...this.sent(), { role: 'user', content: ask }], TOOL_DEFS, trace, LLM_OPTS);
      // Words, as asked; or, calling a tool all the same, what it summed up there.
      const note = String(answer?.content ?? '').trim() || String(answer?.calls?.find((c) => typeof c.args?.summary === 'string')?.args.summary ?? '').trim();
      return note.slice(0, HANDOFF_MAX);
    } catch (e) {
      error = e;
      return '';
    } finally {
      if (trace.usage?.length) this.onUsage(trace.usage);
      this.onCall({ step: 0, ms: Date.now() - t0, trace, error });
    }
  }

  // What a tool gives back, in words for the model.
  async use(step) {
    // A worker once read three files with no path, and was told only that
    // the top folder cannot be read.
    if (['read', 'write', 'edit'].includes(step.tool) && !String(step.path ?? '').trim()) return `Error: ${step.tool} needs path, the file.`;
    switch (step.tool) {
      case 'plan':
        return this.planned(step.steps, step.now);
      case 'list':
        return this.list(step.path);
      case 'read':
        return this.read(step.path, step.from, step.to);
      case 'search':
        return this.search(step.query, step.path, { exact: step.exact === true || step.regex === false, after: step.after, ignoreCase: step.ignore_case === true });
      case 'write':
        return this.write(step.path, step.content);
      case 'edit':
        return this.edit(step.path, step.old, step.new);
      case 'test':
        return this.test(step.path, { name: step.name, touch: step.touch === true });
      case 'look':
        if (!String(step.script ?? '').trim()) return 'Error: look needs script, what to do in the player’s page (await shot(name) takes a picture).';
        return this.looker(this.root, { script: String(step.script), island: step.island, monsters: step.monsters === true, clear: step.clear !== false, time: step.time, phone: step.phone === true, player: step.player, friend: step.friend }, { signal: this.halt.signal });
      case 'diff':
        return this.diff();
    }
    return 'Unknown tool.';
  }

  async file(path) {
    const full = await inside(this.root, path);
    if (full instanceof Error) throw full;
    return full;
  }

  async list(path = '') {
    const full = await this.file(path || '.');
    const entries = await readdir(full, { withFileTypes: true });
    const names = entries.filter((e) => !SKIP.has(e.name)).map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
    return names.sort().join('\n') || '(empty)';
  }

  // Lines from..to, as many as fit in READ_MAX characters: the first line
  // says which, and where to read on from when they did not all fit. A
  // single line longer than all of that is cut, and the read marked so
  // (cutRead), as it is not all in view.
  async read(path, from, to) {
    const full = await this.file(path);
    if ((await stat(full)).isDirectory()) return `Error: ${path} is a folder: list it, or read a file in it.`;
    // A picture, seen as one (as a person opens a screenshot) by a model that sees.
    if (PICTURE.test(full)) {
      const data = await readFile(full);
      const size = `${Math.max(1, Math.round(data.length / 1024))} KB`;
      if (data.length > PICTURE_BYTES) return `Error: ${path} is a picture of ${size}, too big to see (at most ${PICTURE_BYTES / 1024 / 1024} MB).`;
      return { text: `${path} is a picture (${size}), in the message after the results.`, pictures: [{ name: path, url: `data:image/${/\.png$/i.test(full) ? 'png' : 'jpeg'};base64,${data.toString('base64')}` }] };
    }
    const lines = (await readFile(full, 'utf8')).split('\n');
    const start = Math.max(1, Number.isInteger(from) ? from : 1);
    if (start > lines.length) return `Error: ${path} has ${lines.length} lines.`;
    const last = Math.min(lines.length, Number.isInteger(to) && to >= start ? to : start + READ_LINES - 1, start + READ_LINES - 1);
    const out = [];
    let size = 0;
    let end = start - 1;
    for (let n = start; n <= last; n++) {
      let line = `${n}\t${lines[n - 1]}`;
      if (size + line.length + 1 > READ_MAX) {
        if (out.length) break;
        line = `${line.slice(0, READ_MAX)} … (${line.length - READ_MAX} more characters of this line cut)`;
        this.cutRead = true;
      }
      out.push(line);
      size += line.length + 1;
      end = n;
    }
    const more = end < last ? `; the rest did not fit, so read on from line ${end + 1}` : '';
    return `${path} (lines ${start}-${end} of ${lines.length}${more})\n${out.join('\n')}`;
  }

  // The plan as the model gave it, kept for the footer, or why not: steps
  // left out move the plan on, the steps kept.
  planned(steps, now) {
    const list = steps === undefined && this.plan ? this.plan.steps : Array.isArray(steps) ? steps.map((s) => String(s ?? '').trim()).filter(Boolean) : [];
    if (!list.length) return 'Error: plan needs steps, a short line each.';
    if (list.length > PLAN_STEPS) return `Error: at most ${PLAN_STEPS} steps; put small ones together.`;
    // A worker's first plan once was ["..."].
    if (list.some((s) => !/\p{L}/u.test(s))) return 'Error: write each step out in words.';
    const on = Number.isInteger(now) ? Math.min(Math.max(now, 1), list.length) : 1;
    this.plan = { steps: list.map((s) => (s.length > PLAN_STEP_MAX ? `${s.slice(0, PLAN_STEP_MAX)}…` : s)), now: on, at: this.steps };
    return `Noted: step ${on} of ${list.length}, “${this.plan.steps[on - 1]}”.`;
  }

  // Lines matching a pattern (Perl's), or the text as written: as written
  // too when it is no pattern git can read, or matches nothing as one (a
  // worker meaning a call wrote toast\( so, and one meaning either name
  // a|b, when the search took the text as written unless told otherwise).
  // With after, the lines below each match, under each file's name.
  async search(query, path = '', { exact = false, after = 0, ignoreCase = false } = {}) {
    if (!query) return 'Error: search needs a query.';
    const where = relative(this.root, path ? await this.file(path) : this.root) || '.';
    const below = Number.isInteger(after) ? Math.min(Math.max(after, 0), AFTER_MAX) : 0;
    const grep = (plain) => run('git', ['grep', '-n', '-I', plain ? '-F' : '-P', ...(ignoreCase ? ['-i'] : []), ...(below ? ['--heading', '-A', String(below)] : []), '--untracked', '-e', query, '--', where], { cwd: this.root });
    let { code, out } = await grep(exact);
    let said = '';
    // git grep says 1 for no matches, more for a mistake (a bad pattern, say).
    if (!exact && code !== 0 && PATTERN_CHARS.test(query)) {
      const plain = await grep(true);
      if (plain.code === 0) {
        said = code === 1 ? '(Nothing matches that as a pattern; these lines have it exactly as written.)\n' : '(That is no pattern, so it was looked for exactly as written.)\n';
        ({ code, out } = plain);
      } else if (code > 1) return `No matches: that is no pattern (${out.trim().split('\n')[0].replace(/^fatal: /, '')}), and nothing has it exactly as written either.`;
    }
    if (code > 1) return `Error: ${out.trim().split('\n').slice(0, 3).join(' ')}`;
    const lines = out.split('\n').filter(Boolean);
    if (!lines.length) return 'No matches.';
    // A match is a line of its own, or, with after, one numbered n: (the
    // lines after it n-, files' names and -- between).
    const isMatch = below ? (l) => /^\d+:/.test(l) : () => true;
    const shown = [];
    let matches = 0;
    for (const l of lines) {
      if (isMatch(l) && ++matches > SEARCH_HITS) continue;
      if (matches <= SEARCH_HITS) shown.push(cut(l, 300));
    }
    while (below && shown.length && !/^\d+[:-]/.test(shown.at(-1))) shown.pop();
    return `${said}${shown.join('\n')}${matches > SEARCH_HITS ? `\n… and ${matches - SEARCH_HITS} more matches` : ''}`;
  }

  // What is wrong with a JavaScript or JSON file just written: '' when
  // nothing is (or it is another kind of file), or a line to add to the
  // result, so a syntax error is fixed before it stops a page loading.
  async checked(full) {
    if (/\.m?js$/.test(full)) {
      const { code, out } = await run(this.node, ['--check', full], { cwd: this.root, timeout: 30000 });
      if (code !== 0) {
        // Node's words without its stack, and the file named as the model knows it.
        let said = out.replace(/\n\s*at [\s\S]*$/, '');
        const roots = [...new Set([await realpath(this.root).catch(() => this.root), this.root])].sort((x, y) => y.length - x.length);
        for (const root of roots) said = said.split(root + sep).join('');
        return `\nIt has a syntax error now, which keeps it from loading at all; fix it:\n${cut(said.trim(), 2000)}`;
      }
    } else if (full.endsWith('.json')) {
      try {
        JSON.parse(await readFile(full, 'utf8'));
      } catch (error) {
        return `\nIt is not JSON a program can read now; fix it: ${error.message}`;
      }
    }
    return '';
  }

  async write(path, content) {
    if (typeof content !== 'string') return 'Error: write needs content.';
    const full = await this.file(path);
    if (/(^|\/)(package-lock\.json|public\/vendor\/|public\/keeper\.json)/.test(relative(this.root, full))) return 'Error: that file is not to be changed.';
    await mkdir(dirname(full), { recursive: true });
    const old = await lstat(full).catch(() => null);
    if (old?.isSymbolicLink()) return 'Error: that is a symbolic link.';
    await writeFile(full, content);
    this.changed.add(relative(this.root, full));
    this.made.add(relative(this.root, full));
    return `Wrote ${path} (${content.split('\n').length} lines).${content.trim() ? await this.checked(full) : ''}`;
  }

  async edit(path, old, now) {
    if (typeof old !== 'string' || !old || typeof now !== 'string') return 'Error: edit needs old (not empty) and new.';
    const full = await this.file(path);
    if (/(^|\/)(package-lock\.json|public\/vendor\/|public\/keeper\.json)/.test(relative(this.root, full))) return 'Error: that file is not to be changed.';
    const text = await readFile(full, 'utf8');
    const at = text.indexOf(old);
    if (at < 0) return 'Error: old is not in the file. Read the file again and copy the text exactly.';
    if (text.indexOf(old, at + 1) >= 0) return 'Error: old appears more than once. Include more of the lines around it.';
    await writeFile(full, text.slice(0, at) + now + text.slice(at + old.length));
    this.changed.add(relative(this.root, full));
    this.made.add(relative(this.root, full));
    const line = text.slice(0, at).split('\n').length;
    return `Edited ${path} at line ${line}.${await this.checked(full)}`;
  }

  // One test file, or with name only the tests whose titles contain it (run
  // in this process, so a name that matches nothing says so). The
  // end-to-end tests only so, touch running them as on a touch screen.
  async test(path, { name = '', touch = false } = {}) {
    const full = await this.file(path);
    const rel = relative(this.root, full).split(sep).join('/');
    if (!/^test\/[\w.-]+\.test\.js$/.test(rel)) return 'Error: test runs one file in test/, named *.test.js.';
    const named = typeof name === 'string' ? name.trim() : '';
    const e2e = rel === E2E;
    if (e2e && !named) return `Error: ${E2E} is far too long to run whole: give name, part of the titles of the tests to run.`;
    const args = ['--test', '--test-force-exit', '--test-timeout=180000', ...(named ? ['--test-isolation=none', `--test-name-pattern=${literally(named)}`] : []), rel];
    // The end-to-end pages drawn on the GPU (not CI's software rendering), kept awake.
    const { CI, ...env } = { ...testEnv(), ...(e2e && touch ? { E2E_NO_MOUSE: '1' } : {}) };
    const awake = e2e && process.platform === 'darwin' && existsSync(CAFFEINATE);
    const { code, out, killed, stopped } = await run(awake ? CAFFEINATE : this.node, awake ? ['-d', '-u', '-i', this.node, ...args] : args, { cwd: this.root, timeout: e2e ? E2E_MS : TEST_MS, env: e2e ? env : { ...env, CI }, signal: this.halt.signal });
    if (stopped) return 'Stopped from the admin page before it finished.';
    // How the runner counts them: ℹ in its spec report, # in TAP.
    const none = named && /^(ℹ|#) tests 0$/m.test(out);
    return `${killed ? 'Timed out. ' : ''}${none ? `No test has “${named}” in its title, so none ran. ` : ''}${code === 0 && !none ? 'PASSED' : 'FAILED'} (exit ${code})\n${tail(out, RESULT_MAX - 200)}`;
  }

  async diff() {
    const { out } = await run('git', ['diff', '--stat', this.base], { cwd: this.root });
    const { out: full } = await run('git', ['diff', this.base], { cwd: this.root });
    const { out: added } = await run('git', ['ls-files', '--others', '--exclude-standard'], { cwd: this.root });
    const said = `${out}${added.trim() ? `New files:\n${added}` : ''}\n${full}`;
    return said.trim() ? said : 'No changes.';
  }
}

// What the README says the project's files are, for the system prompt.
export async function layoutOf(root) {
  try {
    const text = await readFile(join(root, 'README.md'), 'utf8');
    const m = /## Project layout\s*\n+```\n([\s\S]*?)```/.exec(text);
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}
