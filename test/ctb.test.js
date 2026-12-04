// CTB: a company whose workers, run by the AI friend's models, do real work
// on this project. A worker's agent reads, edits and tests inside its own
// worktree and nowhere else; a task (a GitHub issue labelled "ctb") becomes a
// branch, a commit and a pull request once all the unit tests pass, or the
// issue is marked stuck with why; with nothing to do a worker proposes a
// task, which the admin page approves or turns down. The workers sit at
// their desks in the office on the CTB island, and answer children who talk
// to them. GitHub and the model are stand-ins here; git is real, on
// repositories made for each test.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import * as B from '../public/js/shared/blocks.js';
import { cleanListing } from '../public/js/shared/listing.js';
import { PROTOCOL } from '../public/js/shared/room.js';
import { placeTemplate } from '../public/js/shared/stamps.js';
import { World } from '../public/js/shared/world.js';
import { adminHandler } from '../server/admin.js';
import { Agent, inside, layoutOf, TOOLS } from '../server/ctb-agent.js';
import { LABELS, repoOf } from '../server/ctb-github.js';
import { deskSpots, GROUNDS, GUIDE, ISLAND_NAME, Office, OFFICE_VERSION, officeCells, workerName } from '../server/ctb-office.js';
import { PICTURES_KEPT, RUNS_DIR, Runs, transcript } from '../server/ctb-runs.js';
import { changeSettings, Company, CtbControl, defaultSettings, islandWho, proposalBody, pullBody, scoreFrom, strayFile } from '../server/ctb.js';
import { KeeperStore } from '../server/keeper.js';
import { createGameServer } from '../server/server.js';

const dirs = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'kids-world-ctb-'));
  dirs.push(dir);
  return dir;
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))));

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' } }).trim();

// A project with a passing test, pushed to a bare "origin", and a checkout of it.
async function project() {
  const dir = await tempDir();
  const origin = join(dir, 'origin.git');
  const repo = join(dir, 'repo');
  git(dir, 'init', '--quiet', '--bare', '-b', 'main', origin);
  git(dir, 'init', '--quiet', '-b', 'main', repo);
  git(repo, 'config', 'user.email', 'ctb@example.com');
  git(repo, 'config', 'user.name', 'Repo');
  await mkdir(join(repo, 'test'));
  await writeFile(join(repo, 'README.md'), '# Toy\n\n## Project layout\n\n```\nadd.js   adds\n```\n');
  await writeFile(join(repo, 'add.js'), 'export const add = (a, b) => a - b;\n');
  await writeFile(join(repo, 'test/add.test.js'), "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { add } from '../add.js';\ntest('adds', () => assert.equal(add(2, 2), 4));\n");
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'start');
  git(repo, 'remote', 'add', 'origin', origin);
  git(repo, 'push', '--quiet', 'origin', 'main');
  return { dir, origin, repo };
}

// A step as llm.act answers it, the tool called natively: a step ({ thought,
// tool, …its arguments, or bad: arguments that are not JSON }), several at
// once as a list, or words with no tool (content, or a handoff's summary).
function answerOf(next, n) {
  const steps = Array.isArray(next) ? next : [next];
  if (!steps[0]?.tool) return { content: String(next?.content ?? next?.summary ?? ''), reasoning: '', calls: [] };
  return { content: '', reasoning: `thinking ${n}`, calls: steps.map(({ tool, bad, ...args }, k) => ({ id: `call_${n}_${k}`, name: tool, args: bad === undefined ? args : null, ...(bad === undefined ? {} : { bad }) })) };
}

// A model that takes its steps from a list, then gives up; it remembers what it was sent.
function scripted(steps) {
  const sent = [];
  const pick = (messages) => (typeof steps === 'function' ? steps(messages) : steps.shift());
  const spent = (trace) => trace && (trace.usage = [{ name: 'Z.ai', model: 'stand-in', promptTokens: 10, tokens: 5 }]);
  return {
    model: 'stand-in',
    sent,
    problem: async () => '',
    models: async () => ['stand-in', 'other'],
    chat: async (messages, schema, trace) => {
      sent.push({ messages: structuredClone(messages), schema });
      spent(trace);
      return pick(messages) ?? { thought: 'out of ideas', tool: 'give_up', summary: 'nothing left to try' };
    },
    act: async (messages, tools, trace) => {
      sent.push({ messages: structuredClone(messages), tools });
      spent(trace);
      return answerOf((await pick(messages)) ?? { thought: 'out of ideas', tool: 'give_up', summary: 'nothing left to try' }, sent.length);
    },
  };
}

// GitHub as the workers see it, in memory.
function hub(issues = []) {
  const made = [];
  const comments = [];
  const pulls = [];
  let next = 100;
  const gh = {
    repo: 'ctbot000/toy',
    me: 'ctbot000',
    issues,
    made,
    comments,
    pullsMade: pulls,
    problem: async () => '',
    tasks: async () => issues.filter((i) => i.open && i.labels.includes(LABELS.task) && i.author === 'ctbot000'),
    proposals: async () => issues.filter((i) => i.open && i.labels.includes(LABELS.proposal)),
    create: async ({ title, body, labels }) => {
      const issue = { number: ++next, title, body, labels: [...labels], author: 'ctbot000', open: true, url: `https://github.com/ctbot000/toy/issues/${next}` };
      issues.push(issue);
      made.push(issue);
      return { number: issue.number, url: issue.url };
    },
    label: async (n, { add = [], remove = [] }) => {
      const i = issues.find((x) => x.number === n);
      i.labels = [...new Set([...i.labels.filter((l) => !remove.includes(l)), ...add])];
    },
    comment: async (n, body) => comments.push({ n, body }),
    close: async (n) => {
      issues.find((x) => x.number === n).open = false;
    },
    pullRequest: async (pr) => {
      pulls.push(pr);
      return `https://github.com/ctbot000/toy/pull/${pulls.length + 500}`;
    },
    pulls: async () => [],
  };
  return gh;
}

const issue = (number, title, body = '', labels = [LABELS.task], author = 'ctbot000') => ({ number, title, body, labels, author, open: true, url: `https://github.com/ctbot000/toy/issues/${number}` });

async function eventually(fn, timeout = 60000) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${fn}`);
    await new Promise((done) => setTimeout(done, 50));
  }
}

test('the agent works only inside its worktree: reading, searching, editing and testing there', async () => {
  const { dir, repo } = await project();
  await writeFile(join(dir, 'secret.txt'), 'not yours');
  await symlink(dir, join(repo, 'escape'));
  for (const bad of ['../secret.txt', '/etc/passwd', 'escape/secret.txt', '.git/config']) assert.ok((await inside(repo, bad)) instanceof Error, bad);
  assert.equal(await inside(repo, 'add.js'), join(repo, 'add.js'));
  assert.equal(await inside(repo, './new/file.js'), join(repo, 'new/file.js'));

  const llm = scripted([
    { thought: 'look', tool: 'list', path: '' },
    { thought: 'escape', tool: 'read', path: '../secret.txt' },
    { thought: 'find it', tool: 'search', query: 'a - b' },
    { thought: 'read it', tool: 'read', path: 'add.js', from: 1, to: 5 },
    { thought: 'not done yet', tool: 'done', title: 'x', summary: 'x' },
    { thought: 'a shell', tool: 'test', path: 'add.js' },
    { thought: 'wrong text', tool: 'edit', path: 'add.js', old: 'a * b', new: 'a + b' },
    { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' },
    { thought: 'vendor', tool: 'write', path: 'public/vendor/three.js', content: 'x' },
    { thought: 'test', tool: 'test', path: 'test/add.test.js' },
    { thought: 'look over', tool: 'diff' },
    { thought: 'done', tool: 'done', title: 'Make add add', summary: 'It added wrongly.' },
  ]);
  const steps = [];
  const usage = [];
  const agent = new Agent({ llm, root: repo, layout: await layoutOf(repo), name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' }, onStep: (s) => steps.push(s.tool), onUsage: (u) => usage.push(...u) });
  const result = await agent.run();
  assert.equal(result.ok, true);
  assert.equal(result.title, 'Make add add');
  assert.deepEqual(result.changed, ['add.js']);
  assert.equal(await readFile(join(repo, 'add.js'), 'utf8'), 'export const add = (a, b) => a + b;\n');
  assert.equal(usage.length, 12, 'every answer counted');
  const last = llm.sent.at(-1).messages;
  const results = last.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.match(llm.sent[0].messages[0].content, /You are Ada, a software engineer at CTB/);
  assert.match(llm.sent[0].messages[0].content, /add\.js {3}adds/, 'the README’s layout');
  assert.match(llm.sent[0].messages[1].content, /issue #7: add subtracts\n\nFix it\./);
  assert.deepEqual(llm.sent[0].tools.map((t) => t.function.name), TOOLS, 'the tools, called natively');
  assert.ok(llm.sent[0].tools.every((t) => t.function.parameters.required[0] === 'thought'), 'each asks why first');
  // Each answer goes back with its call and its thinking, each result naming
  // the call it answers, and none of the agent's own bookkeeping.
  const answers = last.filter((m) => m.role === 'assistant');
  assert.equal(answers.length, 11);
  assert.ok(answers.every((m, k) => m.tool_calls.length === 1 && m.reasoning_content === `thinking ${k + 1}`));
  assert.deepEqual(last.filter((m) => m.role === 'tool').map((m) => m.tool_call_id), answers.map((m) => m.tool_calls[0].id));
  assert.deepEqual(JSON.parse(answers[3].tool_calls[0].function.arguments), { thought: 'read it', path: 'add.js', from: 1, to: 5 });
  assert.ok(last.every((m) => !('result' in m) && !('cut' in m) && !('calls' in m)));
  assert.ok(results.some((r) => /^Result of read:\nError: \.\.\/secret\.txt is not a path inside/.test(r)));
  assert.ok(results.some((r) => /add\.js:1:export const add/.test(r)), 'search found it');
  assert.ok(results.some((r) => /You have changed nothing yet/.test(r)));
  assert.ok(results.some((r) => /test runs one file in test\//.test(r)));
  assert.ok(results.some((r) => /old is not in the file/.test(r)));
  assert.ok(results.some((r) => /that file is not to be changed/.test(r)));
  assert.ok(results.some((r) => /Result of test:\nPASSED/.test(r)));
  assert.ok(results.some((r) => /-export const add = \(a, b\) => a - b;/.test(r)), 'the diff');
});

test('the agent keeps what it read in view, says so when asked again, and is pushed to make the change', async () => {
  const { repo } = await project();
  const read = { thought: 'read it', tool: 'read', path: 'add.js', from: 1, to: 5 };
  const llm = scripted([
    read,
    ...Array.from({ length: 10 }, (_, k) => ({ thought: `look ${k}`, tool: 'list', path: '' })),
    { ...read, thought: 'again' },
    { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' },
    { ...read, thought: 'after the edit' },
    { thought: 'more', tool: 'list', path: '' },
  ]);
  const task = { number: 7, title: 'add subtracts', body: 'Fix it.' };
  const agent = new Agent({ llm, root: repo, name: 'Ada', task, maxSteps: 30 });
  const result = await agent.run();
  assert.equal(result.ok, false);
  const results = agent.messages.filter((m) => m.result).map((m) => m.content);
  assert.match(results[0], /export const add/, 'kept whole past ten newer results');
  assert.match(results[0], /\(Step 1 of 30\.\)$/);
  assert.match(results[10], /\(Step 11 of 30\.\)$/);
  assert.match(results[11], /You read these lines at step 1, and they are still above/);
  assert.match(results[11], /Step 12 of 30, and nothing changed yet: stop looking around and make the change now/);
  assert.match(results[13], /^Result of read:\nadd\.js \(lines 1-2 of 2\)\n1\texport const add = \(a, b\) => a \+ b;/, 'read again once the file changed');
  assert.match(results[14], /\(Step 15 of 30\.\)$/, 'no push once something changed');

  // Still only looking past most of its steps: refused, and told to finish near the end.
  const idle = new Agent({ llm: scripted(Array.from({ length: 8 }, () => ({ thought: 'look', tool: 'list', path: '' }))), root: repo, name: 'Ada', task, maxSteps: 10 });
  await idle.run();
  const said = idle.messages.filter((m) => m.result).map((m) => m.content);
  assert.match(said[5], /^Result of list:\nREADME\.md/);
  assert.match(said[6], /^Result of list:\nNo more looking around until you have changed something/);
  assert.match(said[6], /Step 7 of 10: 3 left\. Finish with done if the change is whole and its tests pass; if not, use them on it: what you have changed is kept/);
});

test('the agent keeps a plan, shown the step of it it is on after each result, and given back after a restart', async () => {
  const { repo } = await project();
  const task = { number: 7, title: 'add subtracts', body: 'Fix it.' };
  const steps = ['Find add', 'Fix add', 'Test it'];
  const llm = scripted([
    [{ thought: 'plan', tool: 'plan', steps, now: 1 }, { thought: 'find', tool: 'search', query: 'a - b' }],
    [{ thought: 'on', tool: 'plan', now: 2 }, { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' }],
    { thought: 'no steps', tool: 'plan', steps: [], now: 1 },
    { thought: 'later', tool: 'plan', steps: ['...'], now: 1 },
    ...Array.from({ length: 14 }, () => ({ thought: 'test', tool: 'test', path: 'test/add.test.js' })),
  ]);
  const agent = new Agent({ llm, root: repo, name: 'Ada', task });
  await agent.run();
  const results = agent.messages.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.equal(results[0], 'Result of plan:\nNoted: step 1 of 3, “Find add”.');
  assert.match(results[1], /^Result of search:\nadd\.js:1:export const add = \(a, b\) => a - b;\n\(Step 1 of 100\. Your plan: step 1 of 3, “Find add”\.\)$/);
  assert.match(results[3], /^Result of edit:\nEdited add\.js at line 1\.\n\(Step 2 of 100\. Your plan: step 2 of 3, “Fix add”\.\)$/);
  assert.equal(results[4], 'Result of plan:\nError: plan needs steps, a short line each.\n(Step 3 of 100. Your plan: step 2 of 3, “Fix add”.)', 'the plan as it was');
  assert.match(results[5], /^Result of plan:\nError: write each step out in words\./);
  assert.match(results[17], /\(Step 16 of 100\. Your plan: step 2 of 3, “Fix add”\.\)$/);
  assert.match(results[18], /\(Step 17 of 100\. Your plan: step 2 of 3, “Fix add” \(since step 2: move it on with plan when you start the next one\)\.\)$/);
  // After a restart: the plan, and how far the steps go after a carry-on.
  const again = new Agent({ llm: scripted([]), root: repo, name: 'Ada', task });
  again.resume([
    { type: 'step', n: 1, step: { thought: 'plan', tool: 'plan', steps: ['Find add', 'Fix add'], now: 2, id: 'c1' }, result: 'Result of plan:\nNoted: step 2 of 2, “Fix add”.' },
    { type: 'step', n: 1, step: { tool: 'carry', until: 101 }, result: 'You get 100 more steps to finish, with everything above.' },
  ]);
  assert.deepEqual([again.plan, again.from, again.maxSteps], [{ steps: ['Find add', 'Fix add'], now: 2, at: 1 }, 1, 101]);
  assert.equal(again.sent().at(-1).content, 'You get 100 more steps to finish, with everything above.');
});

test('a try carrying on from kept work is pushed to make a change of its own, as a first try is', async () => {
  const { repo } = await project();
  const task = { number: 7, title: 'add subtracts', body: 'Fix it.' };
  const look = { thought: 'look', tool: 'list', path: '' };
  const carrying = new Agent({ llm: scripted(Array.from({ length: 8 }, () => look)), root: repo, name: 'Ada', task, maxSteps: 10, changed: ['mul.js'], earlier: 'mul.js is written; add is left.' });
  await carrying.run();
  const said = carrying.messages.filter((m) => m.result).map((m) => m.content);
  assert.match(said[3], /\(Step 4 of 10, and nothing changed in this try yet: stop looking around and make the change now/);
  assert.match(said[6], /^Result of list:\nNo more looking around until you have changed something/);
  // What a try changed before a restart cut it off is its own.
  const resumed = new Agent({ llm: scripted(Array.from({ length: 8 }, () => look)), root: repo, name: 'Ada', task, maxSteps: 10 });
  resumed.changed = new Set(['add.js']);
  resumed.resume([{ type: 'step', n: 1, step: { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' }, result: 'Result of edit:\nEdited add.js at line 1.' }]);
  await resumed.run();
  assert.ok(resumed.messages.filter((m) => m.result).every((m) => !/nothing changed|No more looking around/.test(m.content)));
  // Out of steps and given as many again: where it is in its own words,
  // and the pushes counted from the new steps.
  const more = new Agent({ llm: scripted((messages) => (messages.at(-1).content.startsWith('You are out of steps for now') ? { summary: 'Looked around.' } : look)), root: repo, name: 'Ada', task, maxSteps: 10, changed: ['mul.js'] });
  assert.equal((await more.run()).outOfSteps, true);
  await more.carryOn();
  await more.run();
  const later = more.messages.filter((m) => m.result).map((m) => m.content);
  assert.equal(later[10], 'You get 10 more steps to finish, with everything above. Where you are, as you said just now:\n\nLooked around.\n\nCarry on from there.');
  assert.match(later[13], /\(Step 13 of 20\.\)$/);
  assert.match(later[14], /\(Step 14 of 20, and nothing changed in this try yet: stop looking around/);
  assert.match(later[16], /^Result of list:\nREADME\.md/);
  assert.match(later[17], /^Result of list:\nNo more looking around until you have changed something/);
});

test('the agent takes several tools in one answer, each result answering its own call, and asks again when it calls none', async () => {
  const { repo } = await project();
  const llm = scripted([
    [
      { thought: 'read it', tool: 'read', path: 'add.js' },
      { thought: 'and its test', tool: 'read', path: 'test/add.test.js' },
    ],
    { content: 'I will fix add.' },
    [
      { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' },
      { thought: 'test', tool: 'test', path: 'test/add.test.js' },
      { thought: 'done', tool: 'done', title: 'Make add add', summary: 'Fixed.' },
      { thought: 'one more look', tool: 'list', path: '' },
    ],
  ]);
  const steps = [];
  const agent = new Agent({ llm, root: repo, name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' }, onStep: (s, n) => steps.push(`${n} ${s.tool} ${s.thought}`) });
  const result = await agent.run();
  assert.equal(result.ok, true);
  assert.equal(result.steps, 3, 'an answer is one step, however many tools it calls');
  assert.deepEqual(steps, ['1 read read it', '1 read and its test', '3 edit fix', '3 test test', '3 done done'], 'nothing after done');
  const sent = agent.sent();
  assert.deepEqual(sent.slice(2).map((m) => m.role), ['assistant', 'tool', 'tool', 'assistant', 'user', 'assistant', 'tool', 'tool', 'tool', 'tool']);
  assert.deepEqual(sent.filter((m) => m.role === 'tool').map((m) => m.tool_call_id), ['call_1_0', 'call_1_1', 'call_3_0', 'call_3_1', 'call_3_2', 'call_3_3']);
  assert.match(sent[3].content, /^Result of read:\nadd\.js \(lines 1-2 of 2\)\n1\texport const add/);
  assert.doesNotMatch(sent[3].content, /\(Step 1 of 100\.\)/, 'the step is told once, after the last result');
  assert.match(sent[4].content, /^Result of read:\ntest\/add\.test\.js[\s\S]*\(Step 1 of 100\.\)$/);
  assert.equal(sent[5].content, 'I will fix add.');
  assert.equal(sent[5].tool_calls, undefined);
  assert.match(sent[6].content, /^That is no step: take the next one by calling a tool\.\n\(Step 2 of 100\.\)$/);
  assert.match(sent[8].content, /^Result of edit:\nEdited add\.js at line 1\.$/);
  assert.match(sent[9].content, /^Result of test:\nPASSED/);
  assert.equal(sent[10].content, 'Finished: all the unit tests are run now.');
  assert.match(sent[11].content, /^Not done: you finished with an earlier call in this answer\.\n\(Step 3 of 100\.\)$/);
});

test('the agent looks at the game and sees the pictures after the results, reads a picture as one, keeps the newest, and looks before done at what players see', async () => {
  const { repo } = await project();
  await writeFile(join(repo, 'shot.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  const looked = [];
  // A look as ctb-look.js gives one back, without Chrome.
  const looker = async (root, spec) => {
    looked.push({ root, spec });
    return { text: 'Looked in 9 s: a new Flat Land.\nPictures, in the message after the results: 1. near, 2. far.', pictures: ['near', 'far'].map((name) => ({ name, url: `data:image/jpeg;base64,${name}` })) };
  };
  const twice = 'await shot("near"); await shot("far");';
  const llm = scripted([
    [
      { thought: 'see it', tool: 'look', script: twice, island: 'flat', friend: {} },
      { thought: 'and the old picture', tool: 'read', path: 'shot.png' },
    ],
    { thought: 'draw it', tool: 'write', path: 'public/plate.js', content: 'export const plate = 1;\n' },
    { thought: 'finish', tool: 'done', title: 'Add a plate', summary: 'Added.' },
    { thought: 'look at it', tool: 'look', script: twice },
    { thought: 'again', tool: 'look', script: twice },
    { thought: 'and again', tool: 'look', script: twice },
    { thought: 'finish', tool: 'done', title: 'Add a plate', summary: 'Added.' },
  ]);
  const agent = new Agent({ llm, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker, sees: true });
  const result = await agent.run();
  assert.equal(result.ok, true);
  assert.equal(result.steps, 7);
  assert.equal(looked[0].root, repo);
  assert.deepEqual(looked[0].spec, { script: twice, island: 'flat', monsters: false, clear: true, time: undefined, phone: false, player: undefined, friend: {} });
  // A tool's result is words: the pictures come after the answer's results, in order.
  const second = llm.sent[1].messages.slice(2);
  assert.deepEqual(second.map((m) => m.role), ['assistant', 'tool', 'tool', 'user']);
  assert.match(second[1].content, /^Result of look:\nLooked in 9 s/);
  assert.match(second[2].content, /^Result of read:\nshot\.png is a picture \(1 KB\), in the message after the results\./);
  assert.deepEqual(second[3].content, [
    { type: 'text', text: 'The pictures from step 1, in order: 1. near, 2. far, 3. shot.png.' },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,near' } },
    { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,far' } },
    { type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgo=' } },
  ]);
  // Changed what players see and not looked since: done asks for a look, once.
  assert.match(llm.sent[3].messages.at(-1).content, /^Not done yet: you changed what players see \(public\/plate\.js\) and have not looked at it since\./);
  // Nine pictures in all, past eight: the oldest dropped in one go, down to four.
  const shown = agent.sent().filter((m) => m.role === 'user' && m.content !== agent.sent()[1].content);
  assert.deepEqual(
    shown.map((m) => (Array.isArray(m.content) ? m.content.length - 1 : m.content.match(/No longer shown/) && 0)),
    [0, 0, 2, 2],
  );
  assert.match(shown[0].content, /^The pictures from step 1, in order: 1\. near, 2\. far, 3\. shot\.png\. \(No longer shown, to keep the conversation small: look again to see them\.\)$/);

  // A What’s new entry is no look to ask for, nor is one asked for on the last step.
  for (const [path, maxSteps] of [['public/js/news.js', 100], ['public/plate.js', 2]]) {
    const quick = scripted([{ thought: 'write', tool: 'write', path, content: 'export const NEWS = [];\n' }, { thought: 'finish', tool: 'done', title: 'A line', summary: 'Added.' }]);
    assert.equal((await new Agent({ llm: quick, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker, sees: true, maxSteps }).run()).ok, true, path);
  }

  // A model that sees no pictures still looks, for what the script logs, and is told so.
  const blind = scripted([{ thought: 'see it', tool: 'look', script: twice }]);
  await new Agent({ llm: blind, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker, maxSteps: 1 }).run();
  assert.deepEqual(blind.sent.length, 1);
  const told = new Agent({ llm: blind, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker });
  assert.equal(told.sees, false, 'a stand-in model says nothing of seeing');
  assert.doesNotMatch(told.messages[0].content, /Look at what you changed as players see it/);
  assert.match(new Agent({ llm, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker, sees: true }).messages[0].content, /Look at what you changed as players see it/);
  const lone = scripted([{ thought: 'see it', tool: 'look', script: twice }, { thought: 'stop', tool: 'give_up', summary: 'seen' }]);
  await new Agent({ llm: lone, root: repo, name: 'Ada', task: { number: 7, title: 'A plate', body: 'Add one.' }, looker }).run();
  const after = lone.sent[1].messages.slice(2);
  assert.deepEqual(after.map((m) => m.role), ['assistant', 'tool']);
  assert.match(after[1].content, /\(Your model cannot see pictures, so they are not shown: log what you need to know\.\)/);
});

test('the agent says at once when a file will not load, refuses arguments that are not JSON, searches by pattern (as written when that is no pattern or matches nothing, with the lines after each match), and reads long lines in parts', async () => {
  const { repo } = await project();
  await writeFile(join(repo, 'long.txt'), `${'a'.repeat(30000)}\n${'b'.repeat(30000)}\n${'c'.repeat(50000)}\n`);
  const llm = scripted([
    { thought: 'break it', tool: 'edit', path: 'add.js', old: '(a, b) => a - b', new: "() => 'King's'" },
    { thought: 'mend it', tool: 'edit', path: 'add.js', old: "() => 'King's'", new: '(a, b) => a + b' },
    { thought: 'settings', tool: 'write', path: 'conf.json', content: '{"a": 1,}' },
    { thought: 'half a call', tool: 'read', bad: '{"path": "add.js"' },
    { thought: 'pattern', tool: 'search', query: 'a\\s*\\+\\s*b' },
    { thought: 'any case', tool: 'search', query: 'EXPORT CONST', ignore_case: true },
    { thought: 'exactly', tool: 'search', query: 'a\\s*\\+', exact: true },
    { thought: 'no pattern', tool: 'search', query: 'add(' },
    { thought: 'long', tool: 'read', path: 'long.txt' },
    { thought: 'on', tool: 'read', path: 'long.txt', from: 2 },
    { thought: 'longest', tool: 'read', path: 'long.txt', from: 3 },
    { thought: 'past the end', tool: 'read', path: 'long.txt', from: 9 },
    { thought: 'as written', tool: 'search', query: 'a + b' },
    { thought: 'nowhere', tool: 'search', query: 'nope(' },
    { thought: 'either', tool: 'search', query: 'node:test|strict', path: 'test/add.test.js' },
    { thought: 'and after', tool: 'search', query: 'node:test', path: 'test', after: 2 },
    { thought: 'which file', tool: 'read', from: 1 },
    { thought: 'a folder', tool: 'read', path: 'test' },
  ]);
  const agent = new Agent({ llm, root: repo, name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' } });
  await agent.run();
  const results = agent.messages.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.match(results[0], /^Result of edit:\nEdited add\.js at line 1\.\nIt has a syntax error now, which keeps it from loading at all; fix it:\nadd\.js:1\n[\s\S]*SyntaxError/);
  assert.doesNotMatch(results[0], /\n\s+at |Node\.js v/, 'the error, not the stack');
  assert.match(results[1], /^Result of edit:\nEdited add\.js at line 1\.\n\(Step 2/, 'mended');
  assert.match(results[2], /^Result of write:\nWrote conf\.json \(1 lines\)\.\nIt is not JSON a program can read now; fix it: /);
  assert.match(results[3], /^Error: the arguments were not one JSON object, so nothing was done\. Call read again with them as one\./);
  assert.match(results[4], /^Result of search:\nadd\.js:1:export const add = \(a, b\) => a \+ b;/);
  assert.match(results[5], /add\.js:1:export const add/);
  assert.match(results[6], /^Result of search:\nNo matches\.\n/, 'the text as written when asked so');
  assert.match(results[7], /^Result of search:\n\(That is no pattern, so it was looked for exactly as written\.\)\ntest\/add\.test\.js:4:test\('adds', \(\) => assert\.equal\(add\(2, 2\), 4\)\);/);
  assert.match(results[8], /^Result of read:\nlong\.txt \(lines 1-1 of 4; the rest did not fit, so read on from line 2\)\n1\ta{30000}\n/);
  assert.match(results[9], /^Result of read:\nlong\.txt \(lines 2-2 of 4; the rest did not fit, so read on from line 3\)\n2\tb{30000}\n/);
  assert.match(results[10], /^Result of read:\nlong\.txt \(lines 3-3 of 4; the rest did not fit, so read on from line 4\)\n3\tc{39998} … \(10002 more characters of this line cut\)/);
  assert.match(results[11], /^Result of read:\nError: long\.txt has 4 lines\./);
  assert.match(results[12], /^Result of search:\n\(Nothing matches that as a pattern; these lines have it exactly as written\.\)\nadd\.js:1:export const add = \(a, b\) => a \+ b;\n/);
  assert.match(results[13], /^Result of search:\nNo matches: that is no pattern \(.+\), and nothing has it exactly as written either\.\n/);
  assert.match(results[14], /^Result of search:\ntest\/add\.test\.js:1:import assert from 'node:assert\/strict';\ntest\/add\.test\.js:2:import \{ test \} from 'node:test';\n/);
  assert.match(results[15], /^Result of search:\ntest\/add\.test\.js\n2:import \{ test \} from 'node:test';\n3-import \{ add \} from '\.\.\/add\.js';\n4-test\('adds'.*\n\(Step 16 of 100\.\)$/);
  assert.match(results[16], /^Result of read:\nError: read needs path, the file\.\n/);
  assert.match(results[17], /^Result of read:\nError: test is a folder: list it, or read a file in it\.\n/);
});

test('the agent runs tests by name, the end-to-end ones only so, and says when a name matches none', async () => {
  const { repo } = await project();
  const llm = scripted([
    { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' },
    { thought: 'by name', tool: 'test', path: 'test/add.test.js', name: 'adds' },
    { thought: 'a name that is not there', tool: 'test', path: 'test/add.test.js', name: 'subtracts (a.b)' },
    { thought: 'all of them', tool: 'test', path: 'test/e2e.test.js' },
  ]);
  const agent = new Agent({ llm, root: repo, name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' } });
  await agent.run();
  const results = agent.messages.filter((m) => m.role === 'tool').map((m) => m.content);
  assert.match(results[1], /^Result of test:\nPASSED \(exit 0\)\n[\s\S]*✔ adds/);
  assert.match(results[2], /^Result of test:\nNo test has “subtracts \(a\.b\)” in its title, so none ran\. FAILED \(exit 0\)/);
  assert.match(results[3], /^Result of test:\nError: test\/e2e\.test\.js is far too long to run whole: give name, part of the titles of the tests to run\./);
});

test('a run cut off comes back as it was: the calls of one answer together, its words and the tests failing between, and older logs too', async () => {
  const { repo } = await project();
  const agent = new Agent({ llm: scripted([]), root: repo, name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' } });
  const steps = agent.resume([
    // From before the tools were called natively: one step an answer, no ids.
    { type: 'step', n: 1, step: { thought: 'look', tool: 'list', path: '' }, result: 'Result of list:\nadd.js' },
    { type: 'step', n: 2, step: { thought: 'read it', tool: 'read', path: 'add.js', id: 'call_x' }, result: 'Result of read:\none' },
    { type: 'step', n: 2, step: { thought: 'and the readme', tool: 'read', path: 'README.md', id: 'call_y' }, result: 'Result of read:\ntwo' },
    { type: 'step', n: 3, step: { thought: 'hmm', said: 'Let me think.' }, result: 'That is no step: take the next one by calling a tool.' },
    { type: 'step', n: 3, step: { tool: 'gate' }, result: 'All the unit tests were run, and some fail.' },
    { type: 'step', n: 4, step: { thoughtkseniya: 'garbled' }, result: 'That is not a step: answer with one JSON object.' },
  ]);
  assert.equal(steps, 4);
  const sent = agent.sent();
  assert.deepEqual(sent.slice(2).map((m) => m.role), ['assistant', 'tool', 'assistant', 'tool', 'tool', 'assistant', 'user', 'user', 'assistant', 'user']);
  assert.equal(sent[3].tool_call_id, sent[2].tool_calls[0].id);
  assert.deepEqual(JSON.parse(sent[2].tool_calls[0].function.arguments), { thought: 'look', path: '' });
  assert.deepEqual(sent[4].tool_calls.map((c) => c.id), ['call_x', 'call_y']);
  assert.deepEqual(JSON.parse(sent[4].tool_calls[1].function.arguments), { thought: 'and the readme', path: 'README.md' });
  assert.deepEqual([sent[5].content, sent[6].content], ['Result of read:\none', 'Result of read:\ntwo']);
  assert.equal(sent[7].content, 'Let me think.');
  assert.equal(sent[9].content, 'All the unit tests were run, and some fail.');
  assert.equal(sent[10].content, '{"thoughtkseniya":"garbled"}');
  assert.ok(sent.every((m) => !('reasoning_content' in m)), 'its thinking was not kept in the log');
});

test('older results are cut short, and older thinking left out, in one go past their limits', async () => {
  const { repo } = await project();
  const agent = new Agent({ llm: scripted([]), root: repo, name: 'Ada', task: { number: 7, title: 'add subtracts', body: 'Fix it.' } });
  for (let k = 0; k < 4; k++) {
    agent.messages.push({ role: 'assistant', content: '', reasoning: `${k}`.repeat(30000), calls: [{ id: `c${k}`, name: 'read', args: { path: 'add.js' } }] });
    agent.messages.push({ role: 'tool', id: `c${k}`, content: `${k}`.repeat(100000), result: true });
  }
  agent.shorten();
  // 400,000 characters of results, past 320,000: the oldest are cut until
  // what is left whole is under 60% of that. 120,000 of thinking, past
  // 80,000: the oldest left out until under 48,000.
  const cut = () => agent.messages.filter((m) => m.result).map((m) => Boolean(m.cut));
  const thinking = () => agent.sent().filter((m) => m.role === 'assistant').map((m) => Boolean(m.reasoning_content));
  assert.deepEqual(cut(), [true, true, true, false]);
  assert.match(agent.messages[3].content, /^0{400}\n… \(older result cut short; read it again if you need it\)$/);
  assert.deepEqual(thinking(), [false, false, false, true]);
  // Below the limits again, the next steps change nothing before them, so
  // the start of the prompt stays as the model has it cached.
  const before = JSON.stringify(agent.sent());
  for (let k = 4; k < 6; k++) {
    agent.messages.push({ role: 'assistant', content: '', reasoning: 'r'.repeat(1000), calls: [{ id: `c${k}`, name: 'read', args: {} }] });
    agent.messages.push({ role: 'tool', id: `c${k}`, content: 'x'.repeat(50000), result: true });
    agent.shorten();
  }
  assert.ok(JSON.stringify(agent.sent()).startsWith(before.slice(0, -1)));
  assert.deepEqual(cut(), [true, true, true, false, false, false]);
});

test('a task becomes a branch, a commit and a pull request once all the unit tests pass', async () => {
  const { dir, origin, repo } = await project();
  const github = hub([issue(5, 'add subtracts', 'It should add.'), issue(6, 'by someone else', '', [LABELS.task], 'stranger')]);
  const llm = scripted([
    { thought: 'fix', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' },
    // Two tries at something along the way, left behind: one emptied when
    // done with, one named for debugging.
    { thought: 'try', tool: 'write', path: 'test/scratch-add.test.js', content: "import { test } from 'node:test';\ntest('x', () => {});\n" },
    { thought: 'done with it', tool: 'write', path: 'test/scratch-add.test.js', content: '' },
    { thought: 'try', tool: 'write', path: 'test/_add_debug.test.js', content: "import { test } from 'node:test';\ntest('y', () => {});\n" },
    { thought: 'test', tool: 'test', path: 'test/add.test.js' },
    { thought: 'done', tool: 'done', title: 'Make add add', summary: 'add() subtracted; now it adds. Ran test/add.test.js.' },
  ]);
  const usage = [];
  const said = [];
  const screens = [];
  const company = new Company({ llm, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...defaultSettings({}), workers: 1, propose: false }, log: () => {}, onUsage: (u) => usage.push(...u), office: { say: (k, text) => said.push([k, text]), emote: () => {}, showScreens: (list) => screens.push(list) } });
  await company.start();
  after(() => company.stop());
  await eventually(() => github.pullsMade.length === 1 && !company.workers[0].issue);

  const pr = github.pullsMade[0];
  assert.equal(pr.branch, 'ctb/issue-5');
  assert.equal(pr.title, 'Make add add');
  assert.equal(pr.body, pullBody({ issue: { number: 5 }, summary: 'add() subtracted; now it adds. Ran test/add.test.js.', worker: workerName(0), model: 'stand-in' }));
  assert.match(pr.body, /Closes #5\./);
  assert.deepEqual(github.issues[0].labels, [LABELS.task, LABELS.pr]);
  assert.deepEqual(github.issues[1].labels, [LABELS.task], 'a stranger’s issue is no task');
  assert.match(github.comments[0].body, /Ada 💼 at CTB is on it, with stand-in/);
  assert.match(github.comments[1].body, /opened https:\/\/github\.com\/ctbot000\/toy\/pull\/501/);
  // The branch on origin: one commit by the worker, closing the issue, main untouched.
  assert.equal(git(origin, 'log', '-1', '--format=%an <%ae>|%s|%b', 'ctb/issue-5'), 'Ada (CTB) <ctb@example.com>|Make add add|add() subtracted; now it adds. Ran test/add.test.js.\n\nCloses #5.');
  assert.equal(git(origin, 'show', 'ctb/issue-5:add.js'), 'export const add = (a, b) => a + b;');
  assert.equal(git(origin, 'show', 'main:add.js'), 'export const add = (a, b) => a - b;');
  assert.equal(git(origin, 'diff', '--name-only', 'main', 'ctb/issue-5'), 'add.js', 'node_modules, the scratch and the debugging test left out');
  // The worktree and the local branch are gone; the checkout is as it was.
  assert.equal(await stat(join(dir, 'work', 'issue-5')).catch(() => null), null);
  assert.equal(git(repo, 'branch', '--list', 'ctb/*'), '');
  assert.equal(git(repo, 'status', '--porcelain'), '');
  assert.equal(git(repo, 'worktree', 'list').split('\n').length, 1);
  assert.ok(usage.length >= 3);
  assert.ok(said.some(([k, t]) => k === 0 && t === 'On it: #5 add subtracts'));
  assert.ok(said.some(([k, t]) => k === 0 && /^Done! A pull request for #5/.test(t)));
  const status = company.status();
  assert.equal(status.workers[0].done, 1);
  assert.equal(status.workers[0].last.url, 'https://github.com/ctbot000/toy/pull/501');
  assert.ok(status.workers[0].steps.some((s) => s.what === 'editing add.js'));
  // Ada's computer on the island showed her real work as she went: the
  // task, each step and what she thought, and nothing once she was done.
  const working = screens.find((list) => list[0].steps.some((t) => t.what === 'editing add.js'));
  assert.deepEqual(working[0].issue, { n: 5, title: 'add subtracts' });
  assert.equal(working[0].name, 'Ada 💼');
  assert.equal(working[0].steps.find((t) => t.what === 'editing add.js').thought, 'fix');
  assert.ok(working[0].since > 0);
  assert.equal(screens.at(-1)[0].issue, null);
});

test('a file a worker added is left out of its pull request when empty, or named as a scratch or a debugging try', () => {
  for (const path of ['test/_dog_debug.test.js', 'test/scratch-sled.test.js', 'test/sled.scratch.test.js', 'scratch.mjs', 'debug-pets.mjs', 'test/tmp.test.js', 'test/wip-sled.test.js', 'probe.mjs']) assert.ok(strayFile(path, 'test()'), path);
  for (const path of ['public/js/x.js', 'test/sled.test.js', 'README.md']) assert.ok(strayFile(path, '  \n'), `${path}: empty`);
  // A real file, even one whose name has those words inside it, or one
  // somewhere else (the game might have its own debug panel one day).
  for (const path of ['test/sled.test.js', 'test/debugger-ui.test.js', 'test/temple.test.js', 'public/js/debug.js', 'server/scratchpad.js', 'test/fixtures/debug.json']) assert.ok(!strayFile(path, 'export {};'), path);
});

test('failing unit tests go back to the worker, and a task it cannot finish is marked stuck with why', async () => {
  const { dir, repo } = await project();
  const github = hub([issue(8, 'add a multiply', ''), issue(9, 'impossible', '')]);
  let round = 0;
  // Issue 8: it finishes without fixing add, the gate fails, then it fixes add.
  // Issue 9: it gives up.
  const llm = scripted((messages) => {
    const task = messages[1].content;
    if (task.includes('#9')) return { thought: 'no', tool: 'give_up', summary: 'This cannot be done.' };
    round++;
    if (round === 1) return { thought: 'add mul', tool: 'write', path: 'mul.js', content: 'export const mul = (a, b) => a * b;\n' };
    if (round === 2) return { thought: 'done', tool: 'done', title: 'Add mul', summary: 'mul.' };
    if (round === 3) {
      assert.match(messages.at(-1).content, /All the unit tests were run, and some fail/);
      return { thought: 'fix add', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' };
    }
    return { thought: 'done', tool: 'done', title: 'Add mul', summary: 'mul, and add fixed.' };
  });
  const company = new Company({ llm, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...defaultSettings({}), workers: 2, propose: false }, log: () => {} });
  await company.start();
  after(() => company.stop());
  await eventually(() => github.issues.every((i) => i.labels.includes(LABELS.pr) || i.labels.includes(LABELS.stuck)) && company.workers.every((w) => !w.issue));
  assert.deepEqual(github.issues[0].labels, [LABELS.task, LABELS.pr]);
  assert.deepEqual(github.issues[1].labels, [LABELS.task, LABELS.stuck]);
  assert.ok(github.comments.some((c) => c.n === 9 && /could not finish this:\n\nThis cannot be done\./.test(c.body)));
  assert.equal(github.pullsMade.length, 1);
  assert.equal(round, 4);
  // A stuck task is not taken again until the label comes off.
  await company.poll();
  assert.equal(company.workers.filter((w) => w.issue).length, 0);
});

test('a task not finished keeps its work on its branch, the next try carries on from it, and each try is a run log', async () => {
  const { dir, origin, repo } = await project();
  const github = hub([issue(12, 'add a multiply', 'And fix add.')]);
  const tries = [];
  const llm = scripted((messages) => {
    const task = messages[1].content;
    const again = task.includes('An earlier try at this did not finish');
    const n = messages.filter((m) => m.role === 'assistant').length;
    if (n === 0) tries.push(task);
    if (!again) return n === 0 ? { thought: 'mul first', tool: 'write', path: 'mul.js', content: 'export const mul = (a, b) => a * b;\n' } : { thought: 'out of time', tool: 'give_up', summary: 'mul.js is written; add is still to fix.' };
    if (n === 0) return { thought: 'fix add', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' };
    if (n === 1) return { thought: 'look over', tool: 'diff' };
    return { thought: 'done', tool: 'done', title: 'Add mul and fix add', summary: 'Both.' };
  });
  const runs = await new Runs({ dir: await tempDir() }).load();
  const company = new Company({ llm, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...defaultSettings({}), workers: 1, propose: false }, log: () => {}, runs });
  await company.start();
  after(() => company.stop());
  await eventually(() => github.issues[0].labels.includes(LABELS.stuck) && !company.workers[0].issue);
  assert.ok(github.comments.some((c) => /mul\.js is written; add is still to fix\.\n\nThe work so far is kept on the branch `ctb\/issue-12`, and the next try carries on from it\./.test(c.body)));
  assert.equal(git(origin, 'log', '-1', '--format=%an|%s|%b', 'ctb/issue-12'), 'Ada (CTB)|Work so far on #12|mul.js is written; add is still to fix.');
  assert.equal(git(origin, 'show', 'ctb/issue-12:mul.js'), 'export const mul = (a, b) => a * b;');
  assert.equal(github.pullsMade.length, 0, 'no pull request for unfinished work');

  // Main moves on meanwhile; the label comes off, and the next try starts from the kept work, main merged in.
  await writeFile(join(repo, 'README.md'), '# Toy, moved on\n\n## Project layout\n\n```\nadd.js   adds\n```\n');
  git(repo, 'commit', '--quiet', '-am', 'moved on');
  git(repo, 'push', '--quiet', 'origin', 'main');
  github.issues[0].labels = [LABELS.task];
  await company.poll();
  await eventually(() => github.pullsMade.length === 1 && !company.workers[0].issue);
  assert.match(tries[1], /An earlier try at this did not finish, and its work is already in your working copy \(diff shows it\): mul\.js\. Carry on from it rather than starting over\. What that try said when it stopped:\n\nmul\.js is written; add is still to fix\./);
  assert.equal(git(origin, 'diff', '--name-only', 'main', 'ctb/issue-12'), 'add.js\nmul.js', 'both tries’ work, and main as it is now');
  assert.equal(git(origin, 'show', 'ctb/issue-12:add.js'), 'export const add = (a, b) => a + b;');

  // Both tries in the run logs, newest first, everything the model was given and answered.
  const [second, first] = runs.list(0);
  assert.equal(first.kind, 'task');
  assert.equal(first.ok, false);
  assert.equal(first.why, 'mul.js is written; add is still to fix.');
  assert.equal(second.ok, true);
  assert.equal(second.url, 'https://github.com/ctbot000/toy/pull/501');
  assert.deepEqual([first.steps, second.steps], [2, 3]);
  const run = await runs.read(second.id);
  assert.equal(run.events[0].messages[1].content, tries[1]);
  assert.ok(run.events.some((e) => e.type === 'note' && /Carrying on from work kept from an earlier try: mul\.js\./.test(e.text)));
  const diff = run.events.find((e) => e.type === 'step' && e.step.tool === 'diff');
  assert.match(diff.result, /^Result of diff:\n[\s\S]*mul\.js[\s\S]*\+export const add = \(a, b\) => a \+ b;/, 'the diff counts the kept work too');
  assert.equal(run.events.filter((e) => e.type === 'call').length, 3);
  assert.match(transcript(run), /===== step 2: diff — result given to the model =====/);
  assert.deepEqual(company.status().workers[0].steps.length > 0, true);
});

test('a task out of steps gets as many again, its conversation kept, a couple of times, and is then stuck with a note for the next try', async () => {
  const { dir, origin, repo } = await project();
  const github = hub([issue(16, 'add a multiply', 'And fix add.'), issue(17, 'never ends', '')]);
  const taken = [];
  let given = null;
  const llm = scripted((messages) => {
    const task = messages[1].content;
    const last = messages.at(-1).content;
    if (last.startsWith('You are out of steps for now')) return { summary: task.includes('#16') ? 'Done: mul.js. Left: fix add in add.js.' : 'Still looking.' };
    if (last.startsWith('You are out of steps.')) return { summary: 'Nothing much.' };
    const n = messages.filter((m) => m.role === 'assistant').length;
    if (n === 0) taken.push(Number(task.match(/#(\d+)/)[1]));
    if (task.includes('#17')) return n === 0 ? { thought: 'a file', tool: 'write', path: 'try.txt', content: 'x\n' } : { thought: 'look', tool: 'list', path: '' };
    const more = messages.findLastIndex((m) => m.role === 'user' && m.content.startsWith('You get 100 more steps'));
    if (more < 0) return n === 0 ? { thought: 'mul first', tool: 'write', path: 'mul.js', content: 'export const mul = (a, b) => a * b;\n' } : { thought: 'look', tool: 'list', path: '' };
    if (more === messages.length - 1) {
      given = messages;
      return { thought: 'fix add', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' };
    }
    return { thought: 'done', tool: 'done', title: 'Add mul and fix add', summary: 'Both.' };
  });
  const runs = await new Runs({ dir: await tempDir() }).load();
  const company = new Company({ llm, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...defaultSettings({}), workers: 1, propose: false }, log: () => {}, runs });
  await company.start();
  after(() => company.stop());
  await eventually(() => github.pullsMade.length === 1 && github.issues[1].labels.includes(LABELS.stuck) && !company.workers[0].issue, 120000);
  assert.deepEqual(taken, [16, 17], 'each taken once, and #16 finished before #17');
  const [last, first] = runs.list(0);

  // #16: out of steps once, then 100 more with all it had done still in
  // view and where it got to in its own words, and finished in the same run.
  assert.equal(given.filter((m) => m.role === 'assistant').length, 100);
  assert.equal(given[2].tool_calls[0].function.name, 'write', 'its first step still there');
  assert.equal(given.at(-1).content, 'You get 100 more steps to finish, with everything above. Where you are, as you said just now:\n\nDone: mul.js. Left: fix add in add.js.\n\nCarry on from there.');
  assert.deepEqual([first.issue.number, first.ok, first.steps], [16, true, 102]);
  const run = await runs.read(first.id);
  assert.deepEqual(run.events.filter((e) => e.type === 'step' && e.step.tool === 'carry').map((e) => [e.n, e.step.until]), [[100, 200]]);
  assert.ok(run.events.some((e) => e.type === 'note' && e.text === 'Out of steps at step 100: 100 more given, the conversation kept (1 of 2).'));
  assert.ok(!github.comments.some((c) => c.n === 16 && /out of steps/.test(c.body)), 'nothing for GitHub until it is done');
  assert.equal(git(origin, 'diff', '--name-only', 'main', 'ctb/issue-16'), 'add.js\nmul.js');

  // #17: out of steps three times, then stuck for a person to look at,
  // its work kept with its note for whoever tries next.
  assert.deepEqual([last.issue.number, last.ok, last.steps], [17, false, 300]);
  assert.equal(last.why, 'ran out of steps (300)\n\nNothing much.');
  assert.deepEqual((await runs.read(last.id)).events.filter((e) => e.type === 'step' && e.step.tool === 'carry').map((e) => [e.n, e.step.until]), [[100, 200], [200, 300]]);
  assert.equal(git(origin, 'log', '--format=%s|%b', 'main..ctb/issue-17'), 'Work so far on #17|ran out of steps (300)\n\nNothing much.');
  assert.ok(github.comments.some((c) => c.n === 17 && /could not finish this:\n\nran out of steps \(300\)\n\nNothing much\./.test(c.body)));
});

test('a task a restart cuts off carries on where it was, worktree and conversation and all', async () => {
  const { dir, origin, repo } = await project();
  const github = hub([issue(14, 'add a multiply', 'And fix add.')]);
  const logs = await tempDir();
  const settings = { ...defaultSettings({}), workers: 1, propose: false };
  // Before the restart: mul.js written, then the server stops while the model thinks.
  let thinking = false;
  const before = scripted((messages) => {
    const n = messages.filter((m) => m.role === 'assistant').length;
    if (n === 0) return { thought: 'mul first', tool: 'write', path: 'mul.js', content: 'export const mul = (a, b) => a * b;\n' };
    if (n === 1) return { thought: 'look', tool: 'list', path: '' };
    thinking = true;
    return new Promise(() => {});
  });
  const a = new Company({ llm: before, github, repoDir: repo, workDir: join(dir, 'work'), settings, log: () => {}, runs: await new Runs({ dir: logs }).load() });
  await a.start();
  await eventually(() => thinking);
  await a.stop();

  // After it: a new server, its run logs read again, and the task taken again.
  let given = null;
  const after_ = scripted((messages) => {
    if (messages[1].content.includes('#13')) return { thought: 'no', tool: 'give_up', summary: 'not now' };
    const n = messages.filter((m) => m.role === 'assistant').length;
    if (n === 2) {
      given = messages;
      return { thought: 'now add', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' };
    }
    return { thought: 'done', tool: 'done', title: 'Add mul and fix add', summary: 'Both.' };
  });
  const runs = await new Runs({ dir: logs }).load();
  const [cut] = runs.list(0);
  assert.equal(cut.stopped, true, 'cut off, so ended as stopped');
  // Two at their desks now, and an older task waiting too: #14 is still
  // Ada's to finish, so Ben takes the older one.
  github.issues.unshift(issue(13, 'older', ''));
  const b = new Company({ llm: after_, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...settings, workers: 2 }, log: () => {}, runs });
  await b.start();
  after(() => b.stop());
  await eventually(() => github.pullsMade.length === 1 && github.issues[0].labels.includes(LABELS.stuck) && !b.workers.some((w) => w.issue));
  assert.equal(runs.list(1)[0].issue.number, 13, 'Ben took the older task');
  // The model had its two steps back, as it took them, with their results.
  assert.deepEqual(given.filter((m) => m.role === 'assistant').map((m) => m.tool_calls[0].function.name), ['write', 'list']);
  assert.match(given[3].content, /^Result of write:\nWrote mul\.js/);
  assert.equal(git(origin, 'diff', '--name-only', 'main', 'ctb/issue-14'), 'add.js\nmul.js', 'mul.js from before the restart, add.js after');
  const [resumed] = runs.list(0);
  assert.equal(resumed.resumed, cut.id);
  assert.equal(resumed.ok, true);
  const run = await runs.read(resumed.id);
  assert.ok(run.events.some((e) => e.type === 'note' && /Carrying on from run .*, which the server stopping cut off: its 2 steps are given back to the model, and its working copy is as it left it \(changed: mul\.js\)\./.test(e.text)));
  assert.equal(run.events.find((e) => e.type === 'call').step, 3, 'counting on from where it was');
});

test('run logs: written as they go, read back after a restart, the newest kept, and a transcript of each', async () => {
  const dir = await tempDir();
  let now = 1000;
  const runs = new Runs({ dir, now: () => now, kept: 2 });
  const a = await runs.start({ kind: 'idea', k: 1, worker: 'Ben 💼', model: 'glm', title: 'An idea: a slide', messages: [{ role: 'system', content: 'Be kind.' }, { role: 'user', content: 'A slide!' }] });
  await a.call({ ms: 1500, trace: { model: 'glm', raw: '{"accept":true}', reasoning: 'A slide is fun.', finish: 'stop', zai: { promptTokens: 90, tokens: 20, cachedTokens: 64, reasoningTokens: 12 } } });
  now = 2000;
  await a.end({ ok: true, why: 'Accepted, as #3' });
  const b = await runs.start({ kind: 'task', k: 0, worker: 'Ada 💼', model: 'glm', issue: { number: 4, title: 'Fix it', url: 'u' }, messages: [] });
  await b.call({ step: 1, ms: 10, trace: { raw: '' }, error: new Error('Z.ai said nothing it could read') });
  assert.deepEqual(runs.list().map((r) => r.id), [b.summary.id, a.summary.id], 'newest first');
  assert.equal(runs.list(1).length, 1);
  assert.equal(runs.list(1)[0].endedAt, 2000);
  assert.equal(b.summary.failed, 1);
  assert.equal(b.summary.endedAt, 0, 'still going');

  // After a restart: from the files, an unfinished last line left out.
  await appendFile(join(dir, RUNS_DIR, `${a.summary.id}.jsonl`), '{"type":"no');
  const again = await new Runs({ dir, kept: 2 }).load();
  const read = await again.read(a.summary.id);
  assert.deepEqual(read.events.map((e) => e.type), ['start', 'call', 'end']);
  assert.deepEqual(read.summary, { ...runs.list(1)[0] });
  assert.equal(read.summary.promptTokens, 90);
  assert.equal(await again.read('../keeper'), null, 'only run ids');
  const text = transcript(read);
  assert.match(text, /^CTB run .*: idea by Ben 💼 with glm/);
  assert.match(text, /===== system message =====\nBe kind\./);
  assert.match(text, /1\.5 s, finish: stop, tokens: 90 prompt \(64 cached\), 20 completion \(12 reasoning\) =====\n--- thinking ---\nA slide is fun\.\n--- answer ---\n\{"accept":true\}/);
  assert.match(transcript(await again.read(b.summary.id)), /FAILED: Z\.ai said nothing it could read =====\n--- answer ---\n\(empty\)/);

  // Past the newest two: the oldest goes, file and all; one still going stays.
  now = 3000;
  await b.end({ ok: false, why: 'stopped' });
  await runs.start({ kind: 'proposal', k: 2, worker: 'Cleo 💼', model: 'glm', messages: [] });
  assert.equal(runs.list().length, 2);
  assert.equal(await runs.read(a.summary.id), null);
});

test('run logs keep the pictures a step gave back as files beside the log, up to a limit, named in it, and gone with it', async () => {
  const dir = await tempDir();
  const runs = new Runs({ dir, kept: 1 });
  const run = await runs.start({ kind: 'task', k: 0, worker: 'Ada 💼', model: 'glm', issue: { number: 4, title: 'Fix it', url: 'u' }, messages: [] });
  const { id } = run.summary;
  const jpeg = Buffer.from('ffd8ffe000104a464946', 'hex');
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const url = (type, data) => `data:image/${type};base64,${data.toString('base64')}`;
  await run.pictures(3, { tool: 'look', id: 'call_3_0', script: 'shot("near")' }, [
    { name: 'near', url: url('jpeg', jpeg) },
    { name: 'far', url: url('png', png) },
    // Not a picture it keeps: named only.
    { name: 'odd', url: 'https://example.com/odd.jpg' },
  ]);
  const { at, ...event } = run.events.at(-1);
  assert.deepEqual(event, { type: 'pictures', n: 3, id: 'call_3_0', tool: 'look', pictures: [{ name: 'near', file: 'p1.jpg', bytes: jpeg.length }, { name: 'far', file: 'p2.png', bytes: png.length }, { name: 'odd', file: null, bytes: 0 }] });
  assert.equal(run.summary.pictures, 2);
  assert.deepEqual(await readFile(await runs.picture(id, 'p1.jpg')), jpeg);
  assert.deepEqual(await readFile(await runs.picture(id, 'p2.png')), png);
  for (const [run, file] of [[id, 'p3.jpg'], [id, '../x.jpg'], [id, 'p1.gif'], ['../ctb', 'p1.jpg']]) assert.equal(await runs.picture(run, file), null, `${run}/${file}`);
  assert.match(transcript(await runs.read(id)), /\n===== step 3: pictures from look =====\n1\. near: p1\.jpg, 0 KB\n2\. far: p2\.png, 0 KB\n3\. odd: not kept\n/);

  // Past the limit, a run's pictures are only named.
  await run.pictures(4, { tool: 'read', id: 'call_4_0' }, Array.from({ length: PICTURES_KEPT }, (_, k) => ({ name: `s${k}`, url: url('jpeg', jpeg) })));
  const named = run.events.at(-1).pictures;
  assert.equal(named.filter((p) => p.file).length, PICTURES_KEPT - 2);
  assert.deepEqual(named.slice(-3).map((p) => p.file), [`p${PICTURES_KEPT}.jpg`, null, null]);
  assert.equal(run.summary.pictures, PICTURES_KEPT);

  // After a restart, from the log; and gone, folder and all, with the run.
  await run.end({ ok: true });
  const again = await new Runs({ dir, kept: 1 }).load();
  assert.equal((await again.read(id)).summary.pictures, PICTURES_KEPT);
  assert.ok(await again.picture(id, `p${PICTURES_KEPT}.jpg`));
  await again.start({ kind: 'idea', k: 1, worker: 'Ben 💼', model: 'glm', messages: [] });
  assert.equal(await again.read(id), null);
  assert.equal(await stat(join(dir, RUNS_DIR, id)).catch(() => null), null, 'its pictures too');
});

test('the agent reads a message from the admin page before its next answer, has it again on a resume, hands on pictures it cannot see, and stops at once', async () => {
  const { repo } = await project();
  const task = { number: 7, title: 'add subtracts', body: 'Fix it.' };
  const told = [];
  const handed = [];
  const looker = async () => ({ text: 'Looked in 9 s.', pictures: [{ name: 'near', url: 'data:image/jpeg;base64,/9j/' }] });
  let agent;
  const llm = scripted((messages) => {
    const answered = messages.filter((m) => m.role === 'assistant').length;
    if (answered === 0) {
      // Sent while it thinks over its first answer.
      assert.equal(agent.hear('  Please add a test too.  '), 1);
      assert.equal(agent.hear(' \n '), 1, 'nothing to send');
      agent.hear('And keep it short.');
      return { thought: 'see it', tool: 'look', script: 'shot("near")' };
    }
    if (answered === 1) return { thought: 'answer it', tool: 'read', path: 'add.js' };
    return null;
  });
  agent = new Agent({ llm, root: repo, name: 'Ada', task, looker, sees: false, onResult: (n, step, result) => told.push({ type: 'step', n, step, result }), onPictures: (n, step, pictures) => handed.push({ n, tool: step.tool, names: pictures.map((p) => p.name) }) });
  assert.equal((await agent.run()).why, 'nothing left to try');
  assert.match(llm.sent[0].messages[0].content, /Now and then a message comes between your steps from the person who runs CTB/);
  // Its pictures go on to the run log, though the model is not shown them.
  assert.deepEqual(handed, [{ n: 1, tool: 'look', names: ['near'] }]);
  const second = llm.sent[1].messages;
  assert.match(second.at(-2).content, /^Result of look:\nLooked in 9 s\.\n\(Your model cannot see pictures/);
  const heard = 'A message from the person who runs CTB, sent while you work:\n\nPlease add a test too.\n\nAnd keep it short.\n\nAnswer what it asks in the words of your next answer, alongside its calls, and do what it says as part of this task.';
  assert.deepEqual(second.at(-1), { role: 'user', content: heard });
  assert.deepEqual(agent.inbox, []);
  assert.deepEqual(told.find((e) => e.step.tool === 'message').step, { tool: 'message', text: 'Please add a test too.\n\nAnd keep it short.' });
  // After a restart, given back where it came.
  const again = new Agent({ llm: scripted([]), root: repo, name: 'Ada', task, sees: false });
  again.resume(told);
  assert.deepEqual(again.sent().slice(2, 6).map((m) => m.role), ['assistant', 'tool', 'user', 'assistant']);
  assert.equal(again.sent()[4].content, heard);

  // Stopped while the model thinks: the answer awaited is cut short, and no step comes after.
  let signal = null;
  const thinking = new Agent({ llm: { model: 'stand-in', act: (messages, tools, trace, opts) => new Promise((done, fail) => ((signal = opts.signal), signal.addEventListener('abort', () => fail(signal.reason)))) }, root: repo, name: 'Ada', task });
  const going = thinking.run();
  await eventually(() => signal);
  thinking.stop();
  assert.deepEqual(await going, { ok: false, why: 'stopped from the admin page', halted: true, steps: 0 });
  assert.equal(signal.aborted, true);

  // Stopped while its tests run: they are cut short too.
  await writeFile(join(repo, 'test/slow.test.js'), "import { test } from 'node:test';\ntest('slow', () => new Promise((done) => setTimeout(done, 20000)));\n");
  const results = [];
  const testing = new Agent({ llm: scripted(() => (setTimeout(() => testing.stop(), 1500), { thought: 'test it', tool: 'test', path: 'test/slow.test.js' })), root: repo, name: 'Ada', task, onResult: (n, step, result) => results.push(result) });
  const t0 = Date.now();
  assert.equal((await testing.run()).halted, true);
  assert.ok(Date.now() - t0 < 12000, `stopped after ${Date.now() - t0} ms`);
  assert.match(results[0], /^Result of test:\nStopped from the admin page before it finished\./);
});

test('the admin page follows a task as it goes, from where it last read, sends its worker a message, shows its pictures, and stops it', async () => {
  const { dir, origin, repo } = await project();
  const store = await new KeeperStore(join(dir, 'keep')).open();
  await mkdir(store.dir, { recursive: true });
  await writeFile(join(store.dir, 'ctb.json'), JSON.stringify({ on: true, workers: 1, propose: false }));
  const github = hub([issue(7, 'add subtracts', 'Fix it.')]);
  const jpeg = Buffer.from('ffd8ffe000104a464946', 'hex');
  const looker = async () => ({ text: 'Looked in 9 s.', pictures: [{ name: 'near', url: `data:image/jpeg;base64,${jpeg.toString('base64')}` }] });
  // The model looks and makes the change, then thinks until let go; then
  // it reads the message and thinks for good, until stopped.
  const until = (signal, done = new Promise(() => {})) => new Promise((ok, fail) => (signal.addEventListener('abort', () => fail(signal.reason)), done.then(ok)));
  let letGo;
  const goes = new Promise((done) => (letGo = done));
  let waiting = 0;
  let heard = null;
  const llm = {
    ...scripted([]),
    sees: () => true,
    chat: () => new Promise(() => {}),
    act: async (messages, tools, trace, opts) => {
      const answered = messages.filter((m) => m.role === 'assistant').length;
      if (answered === 0) return answerOf({ thought: 'see it', tool: 'look', script: 'shot("near")' }, 1);
      if (answered === 1) return answerOf({ thought: 'fix it', tool: 'edit', path: 'add.js', old: 'a - b', new: 'a + b' }, 2);
      waiting = answered;
      if (answered === 2) return until(opts.signal, goes.then(() => answerOf({ thought: 'again', tool: 'read', path: 'add.js' }, 3)));
      heard = messages.at(-1);
      return until(opts.signal);
    },
  };
  const ctb = new CtbControl({ dir: store.dir, repoDir: repo, llm, github, env: {}, looker, log: () => {} });
  await ctb.start();
  after(() => ctb.stop());
  const web = createGameServer({ log: () => {}, admin: adminHandler({ store, ctb }) });
  after(() => web.close());
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${web.address().port}/admin/api/ctb/runs`;
  const get = async (path) => (await fetch(`${base}${path}`)).json();
  const post = (path, body) => fetch(`${base}${path}`, { method: 'POST', headers: { 'X-Kids-World-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });

  await eventually(() => waiting === 2);
  const { id } = (await ctb.status()).runs.find((r) => r.kind === 'task');
  // The run whole, with how it goes now; then only what came after a point.
  const whole = await get(`/${id}`);
  assert.equal(whole.from, 0);
  assert.equal(whole.summary.steps, 2);
  assert.match(whole.live.doing, /#7/);
  assert.deepEqual({ ...whole.live, doing: '' }, { doing: '', step: 2, of: 100, queued: [], stopping: false });
  const later = await get(`/${id}?from=3`);
  assert.equal(later.from, 3);
  assert.deepEqual(later.events, whole.events.slice(3));
  assert.deepEqual((await get(`/${id}?from=-5`)).events, whole.events, 'from the start');

  // The look's picture, kept and served.
  assert.deepEqual(whole.events.find((e) => e.type === 'pictures').pictures, [{ name: 'near', file: 'p1.jpg', bytes: jpeg.length }]);
  const picture = await fetch(`${base}/${id}/pictures/p1.jpg`);
  assert.equal(picture.status, 200);
  assert.equal(picture.headers.get('content-type'), 'image/jpeg');
  assert.match(picture.headers.get('cache-control'), /immutable/);
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), jpeg);
  for (const bad of ['p2.jpg', 'p1.gif', '..%2Fctb.json']) assert.equal((await fetch(`${base}/${id}/pictures/${bad}`)).status, 404, bad);

  // A message: checked, waiting, then given to the model before its next answer.
  assert.equal((await post(`/${id}/message`, { text: '  ' })).status, 400);
  assert.equal((await post(`/${id}/message`, { text: 'x'.repeat(4001) })).status, 400);
  assert.equal((await post('/nope/message', { text: 'Hi' })).status, 400, 'no task going on there');
  assert.equal((await fetch(`${base}/${id}/message`, { method: 'POST', body: '{"text":"Hi"}' })).status, 403, 'needs the admin header');
  const sent = await post(`/${id}/message`, { text: ' Please add a test too. ' });
  assert.equal(sent.status, 200);
  assert.deepEqual((await sent.json()).live.queued, ['Please add a test too.']);
  letGo();
  await eventually(() => heard);
  assert.equal(heard.role, 'user');
  assert.match(heard.content, /^A message from the person who runs CTB, sent while you work:\n\nPlease add a test too\.\n\n/);
  const read = await get(`/${id}`);
  assert.deepEqual(read.live.queued, []);
  assert.deepEqual(read.events.find((e) => e.type === 'step' && e.step.tool === 'message').step, { tool: 'message', text: 'Please add a test too.' });

  // Stopped, with a message still waiting: it ends stuck, its work kept on its branch.
  await post(`/${id}/message`, { text: 'One more thing.' });
  const stopping = await post(`/${id}/stop`);
  assert.equal(stopping.status, 200);
  assert.equal((await stopping.json()).live.stopping, true);
  const ended = await eventually(async () => {
    const run = await get(`/${id}`);
    return run.summary.endedAt && run;
  });
  assert.equal(ended.live, null);
  assert.equal(ended.summary.halted, true);
  assert.deepEqual(ended.events.at(-1), { type: 'end', at: ended.summary.endedAt, ok: false, why: 'Stopped from the admin page.', url: '', halted: true });
  assert.ok(ended.events.some((e) => e.type === 'note' && e.text === 'Not given to the model, as the task ended before its next answer: One more thing.'));
  assert.ok(github.issues[0].labels.includes(LABELS.stuck));
  assert.match(github.comments.at(-1).body, /could not finish this:\n\nStopped from the admin page\.\n\nThe work so far is kept on the branch `ctb\/issue-7`/);
  assert.match(git(origin, 'show', 'ctb/issue-7:add.js'), /a \+ b/);
  assert.equal((await post(`/${id}/stop`)).status, 400, 'over');
  assert.equal((await post(`/${id}/message`, { text: 'Hi' })).status, 400, 'over');
});

test('a score is added up from its parts, each kept to its range, and shown with what made it', () => {
  const dog = { already: false, enjoy: 20, small: 12, checks: 5, newParts: ['a big dog model'], risk: 0, bundled: false, polish: false, takesAway: 0 };
  assert.deepEqual(scoreFrom(dog), { score: 79, why: 'enjoy +20 · small +12 · checks +5 · new: a big dog model −8' });
  assert.equal(scoreFrom(dog, { request: true }).score, 84, "a player's idea: 5 more");
  // A model that gives every part its most gets no more than each allows,
  // and new parts and risk together take off 25 at most.
  assert.equal(scoreFrom({ ...dog, enjoy: 90, small: 40, checks: 9, newParts: [] }).score, 95);
  assert.equal(scoreFrom({ ...dog, newParts: ['a model', 'a block', 'a save', 'a window'], risk: 10 }).score, 62);
  // Several in one, a polish, and taking away.
  assert.equal(scoreFrom({ ...dog, bundled: true, polish: true, takesAway: 20 }).score, 39);
  // Already in the game: 15 at most, however it scores otherwise.
  assert.deepEqual(scoreFrom({ ...dog, already: true }), { score: 15, why: 'enjoy +20 · small +12 · checks +5 · new: a big dog model −8 · already in the game' });
  // Parts missing or wrong count as none; no parts, no score.
  assert.equal(scoreFrom({ enjoy: 'lots', small: -5, newParts: 'a model' }).score, 50);
  assert.equal(scoreFrom(null), null);
  // In the issue, on the score's own line; a model that gave a number
  // instead has that number shown.
  const body = proposalBody({ tldr: 'A dog.', what: 'Ride it.', done: ['a', 'b'], scoring: dog }, 'f', { request: true });
  assert.match(body, /\n\*\*Score: 84\/100\*\* \(enjoy \+20 · small \+12 · checks \+5 · a player's idea \+5 · new: a big dog model −8\)\n/);
  assert.match(proposalBody({ tldr: 'A dog.', score: '70' }, 'f'), /\*\*Score: 70\/100\*\*\n/);
  assert.doesNotMatch(proposalBody({ tldr: 'A dog.' }, 'f'), /Score/);
});

test('with nothing to do a worker proposes a task as an issue, which starts once labelled approved, or is turned down', async () => {
  const { dir, repo } = await project();
  const github = hub([]);
  let vague = false;
  const llm = scripted(() => vague ? { title: 'Improve the game', tldr: 'Make things better.', what: 'Many things.', done: ['It is better'] } : ({ title: 'Add a rainbow slide', tldr: 'A rainbow slide stamp, because kids love slides.', what: 'A stamp of a slide in rainbow bricks.\nIt goes in the toy box.', done: ['- It is in the toy box', 'Sliding down it works', '', 'a', 'b', 'c'] }));
  const company = new Company({ llm, github, repoDir: repo, workDir: join(dir, 'work'), settings: { ...defaultSettings({}), workers: 1, proposeHours: 6 }, log: () => {} });
  await company.start();
  after(() => company.stop());
  await eventually(() => github.made.length === 1);
  const p = github.made[0];
  assert.equal(p.title, 'Add a rainbow slide');
  assert.deepEqual(p.labels, [LABELS.proposal]);
  // Short, in one shape, a TL;DR first.
  assert.equal(
    p.body,
    '## TL;DR\n\nA rainbow slide stamp, because kids love slides.\n\n## What\n\nA stamp of a slide in rainbow bricks. It goes in the toy box.\n\n## Done when\n\n- It is in the toy box\n- Sliding down it works\n- a\n- b\n\n_Proposed by Ada 💼, CTB (stand-in). Label it “ctb: approved” to start it (Approve on the admin page does that); close it to turn it down._',
  );
  assert.equal(proposalBody({ title: 'x', what: 'y' }, 'z'), '', 'no TL;DR, no proposal');
  assert.match(llm.sent[0].messages[1].content, /Recent changes:\nstart/);
  // Not again for proposeHours.
  await company.poll();
  assert.equal(github.made.length, 1);
  // Not started until labelled approved.
  await company.poll();
  assert.deepEqual(p.labels, [LABELS.proposal]);
  await company.approve(p.number);
  assert.deepEqual(p.labels, [LABELS.proposal, LABELS.approved]);
  await company.poll();
  assert.ok(p.labels.includes(LABELS.task) && !p.labels.includes(LABELS.proposal), 'approved: a task now');
  // Too vague to file: fewer than two checks for when it is done.
  vague = true;
  assert.equal(await company.propose(company.workers[0]), null);
  assert.equal(github.made.length, 1);
  vague = false;
  const q = await company.propose(company.workers[0]);
  await company.reject(q.number);
  assert.equal(github.issues.find((i) => i.number === q.number).open, false);
});

test('the workers weigh ideas against everything the game has, not only the start of it', async () => {
  const repoDir = await tempDir();
  const far = `- ${'Build with bricks. '.repeat(1500)}\n- **Monsters** to bop with 👊, and a dragon to tame.`;
  await writeFile(join(repoDir, 'README.md'), `# Kids World\n\n## What you can do\n\n${far}\n\n## Controls\n\nKeys.\n`);
  const company = new Company({ llm: {}, github: {}, repoDir, workDir: await tempDir(), settings: defaultSettings({}), log: () => {} });
  const features = await company.features();
  assert.ok(features.length > 20000);
  assert.match(features, /\*\*Monsters\*\* to bop/);
  assert.doesNotMatch(features, /Controls/);
});

test('the office on the CTB island: workers at their desks, answering children, who cannot build there', async () => {
  const dir = await tempDir();
  const rooms = new Map();
  const answers = [];
  const office = new Office({ rooms, file: join(dir, 'ctb-island.json'), log: () => {}, guideSpeed: 40, answer: (k, name, text) => (answers.push([k, name, text]), `Hi ${name}! I'm working on #12: Fix the bus.`), ignores: (name) => name === 'Pip 🤖', random: () => 0.5 });
  await office.open(3);
  after(() => office.close());
  const room = office.room;
  assert.equal(room.world.name, ISLAND_NAME);
  const workers = () => [...room.players.values()].filter((p) => p.online && p.name.endsWith('💼'));
  await eventually(() => workers().length === 3 && workers().every((p) => p.s[4] === 13));
  // With nothing to work on yet, each is on a coffee break (render/avatar.js ANIM.coffee).
  assert.deepEqual(workers().map((p) => p.name), ['Ada 💼', 'Ben 💼', 'Cleo 💼']);
  assert.equal(room.host, 0, 'no worker owns the island: one login does, and it is not here');
  // Each sits on a chair of the office, facing its TV.
  for (const [k, p] of workers().entries()) {
    const seat = office.seats[k];
    assert.ok(Math.hypot(p.s[0] - seat.x, p.s[2] - seat.z) < 0.01);
    const chair = B.BLOCKS[room.world.get(Math.floor(seat.x), Math.floor(seat.y), Math.floor(seat.z))];
    assert.equal(chair.model, 'chair');
  }
  assert.equal(office.seats.length, deskSpots().length);
  // Visitors arrive on the boulevard at the front of the grounds, turned to
  // the doors at its end, with nothing but air between them and the building's top.
  const spawn = room.world.spawn;
  assert.equal(room.world.get(Math.floor(spawn.x), spawn.y - 1, Math.floor(spawn.z)), B.PEBBLES);
  assert.equal(room.world.get(Math.floor(spawn.x), spawn.y, Math.floor(spawn.z)), B.AIR);
  const [[doorX, doorY, doorZ]] = placeTemplate([[0, 1, 0, 0]], office.site.x, office.site.base, office.site.z, office.site.facing);
  assert.equal(room.world.get(doorX, doorY, doorZ), B.AIR, 'the doors are open');
  assert.ok(Math.hypot(doorX + 0.5 - spawn.x, doorZ + 0.5 - spawn.z) > 25, 'far enough back to see it all');
  // A camera's yaw looks along (-sin, -cos): at the doors.
  const look = [-Math.sin(spawn.yaw), -Math.cos(spawn.yaw)];
  const toDoor = [doorX + 0.5 - spawn.x, doorZ + 0.5 - spawn.z];
  assert.ok((look[0] * toDoor[0] + look[1] * toDoor[1]) / Math.hypot(...toDoor) > 0.99);
  // The way to look goes to pages with the island; an island without one has none.
  assert.equal(World.decode(room.world.meta(), room.world.encode()).spawn.yaw, spawn.yaw);
  assert.equal('yaw' in World.decode({ ...room.world.meta(), spawn: { x: 5, y: 30, z: 5 } }, room.world.encode()).spawn, false);
  // No hill rises over the grounds.
  const g = placeTemplate([[GROUNDS.x0, 0, GROUNDS.z0, 0], [GROUNDS.x1, 0, GROUNDS.z1, 0]], office.site.x, office.site.base, office.site.z, office.site.facing);
  for (let x = Math.min(g[0][0], g[1][0]); x <= Math.max(g[0][0], g[1][0]); x++) {
    for (let z = Math.min(g[0][2], g[1][2]); z <= Math.max(g[0][2], g[1][2]); z++) assert.ok(room.world.groundBelow(x, room.world.H - 1, z) < office.site.base + 25);
  }
  assert.ok(officeCells().some(([, , , id]) => id === B.COMPUTER));
  // What the workers' computers show goes to everyone on the island: each
  // on the computer on the table in front of its worker, facing them.
  office.showScreens([{ name: 'Ada 💼', issue: { n: 12, title: 'Fix the bus' }, doing: '#12: reading bus.js', steps: [], since: 1 }, null, { name: 'Cleo 💼', issue: null, doing: 'At their desk', steps: [], since: 0 }, { name: 'Dev 💼' }]);
  assert.deepEqual(room.screens.map((s) => s.name), ['Ada 💼', 'Cleo 💼'], 'only the desks someone sits at');
  for (const s of room.screens) {
    const seat = office.seats[s.name === 'Ada 💼' ? 0 : 2];
    const id = room.world.get(s.x, s.y, s.z);
    assert.equal(B.block(id).model, 'computer');
    assert.ok(Math.hypot(s.x + 0.5 - seat.x, s.z + 0.5 - seat.z) < 1.1, 'right in front of their chair');
    const [fx, fz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][B.block(id).front];
    assert.ok(fx * (seat.x - s.x - 0.5) + fz * (seat.z - s.z - 0.5) > 0.5, 'facing them');
  }

  // Working on an issue, typing away (ANIM.type); the others still on their coffee break.
  await eventually(() => workers()[0].s[4] === 12);
  assert.deepEqual(workers().map((p) => p.s[4]), [12, 13, 13]);
  // Done with it, back to the coffee.
  office.showScreens([{ name: 'Ada 💼', issue: null, doing: 'At their desk', steps: [], since: 0 }]);
  await eventually(() => workers()[0].s[4] === 13);

  // The AI friend talking to them gets no answer: it would answer back, on and on.
  const pip = { send: () => {} };
  room.attach(pip);
  room.receive(pip, { t: 'join', protocol: PROTOCOL, name: 'Pip 🤖', look: { animal: 'kid' } });
  // The workers hear what is said straight after the island passes it on
  // (dialer.js LocalLink), and would answer as they hear it.
  room.receive(pip, { t: 'say', text: 'Hi Ada! What are you making?' });
  assert.ok(room.chat.some((c) => c.name === 'Pip 🤖'), 'said on the island');
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(answers, []);

  // The guide waits by the gate, and took none of CTB's own, nor the AI friend, for a guest.
  const guide = () => [...room.players.values()].find((p) => p.name === GUIDE.name && p.online);
  await eventually(() => guide()?.s);
  assert.equal(office.guide.mode, 'idle');
  assert.ok(room.chat.every((c) => c.name !== GUIDE.name), 'nobody greeted yet');

  // A child comes, asks Ben what he is doing; only Ben answers.
  const heard = [];
  const conn = { send: (text) => heard.push(JSON.parse(text)) };
  room.attach(conn);
  room.receive(conn, { t: 'join', protocol: PROTOCOL, name: 'Minji', look: { animal: 'bunny' } });
  room.receive(conn, { t: 'say', text: 'Ben, what are you doing?' });
  await eventually(() => heard.some((m) => m.t === 'say' && m.name === 'Ben 💼'));
  assert.deepEqual(answers, [[1, 'Minji', 'Ben, what are you doing?']]);
  // Grace greeted her by name, and leads her up the boulevard, waiting while
  // she falls behind; followed, she goes all the way to the lobby.
  assert.ok(heard.some((m) => m.t === 'say' && m.name === GUIDE.name && m.text.startsWith('Welcome to CTB, Minji!')));
  await eventually(() => heard.some((m) => m.t === 'say' && m.name === GUIDE.name && m.text === 'This way! 🌷'));
  const lobby = office.guide.at(GUIDE.route.at(-1));
  for (let i = 0; i < 200 && office.guide.mode !== 'lobby'; i++) {
    const s = guide().s;
    room.receive(conn, { t: 'm', s: [s[0], s[1], s[2], 0, 1, 0] });
    await new Promise((done) => setTimeout(done, 30));
  }
  assert.equal(office.guide.mode, 'lobby');
  await eventually(() => Math.hypot(guide().s[0] - lobby.x, guide().s[2] - lobby.z) < 0.1);
  assert.equal(room.world.get(Math.floor(lobby.x), Math.floor(guide().s[1]), Math.floor(lobby.z)), B.AIR, 'standing in the lobby, not in a wall');
  await eventually(() => heard.some((m) => m.t === 'say' && m.name === GUIDE.name && m.text.startsWith('Here we are, Minji!')));
  // Asked by name, she answers herself; the workers leave it to her, even
  // long enough after Ben's answer for one of them to answer again.
  const answered = answers.length;
  office.answeredAt = 0;
  room.receive(conn, { t: 'say', text: 'Grace, thank you!' });
  // She came after them, so she hears it after them: once she answers, they have heard it too.
  await eventually(() => heard.some((m) => m.t === 'say' && m.name === GUIDE.name && m.text.startsWith('Hi Minji!')));
  assert.equal(answers.length, answered);
  assert.equal(heard.find((m) => m.t === 'say' && m.name === 'Ben 💼').text, "Hi Minji! I'm working on #12: Fix the bus.");
  assert.deepEqual(office.summary().visitors, ['Pip 🤖', 'Minji']);
  assert.equal(office.summary().url, 'https://ctbot000.github.io/kids-world/?ctb');
  // On the list of open islands as the one to come to without logging in (main.js ?ctb).
  assert.equal(room.listing().watch, true);
  assert.equal(cleanListing(room.listing()).watch, true);
  assert.equal('watch' in cleanListing({ ...room.listing(), watch: 'yes' }), false);
  // Building is for the owner only.
  const me = heard.find((m) => m.t === 'welcome');
  assert.equal(me.settings.build, 'host');
  // Its owner is one login: their page, coming, owns it at once; nobody
  // else ever does, and with them gone it has no owner.
  const IZEYE = 'ab'.repeat(32);
  office.setOwner(IZEYE);
  const owner = { send: (text) => heard.push(JSON.parse(text)) };
  room.attach(owner);
  room.receive(owner, { t: 'join', protocol: PROTOCOL, name: 'izeye', look: { animal: 'fox' }, who: IZEYE });
  const izeye = [...room.players.values()].find((p) => p.name === 'izeye');
  assert.equal(room.host, izeye.id);
  assert.ok(heard.some((m) => m.t === 'host' && m.pid === izeye.id), 'the others hear who owns it now');
  const told = [];
  const sneaky = { send: (text) => told.push(JSON.parse(text)) };
  room.attach(sneaky);
  room.receive(sneaky, { t: 'join', protocol: PROTOCOL, name: 'Sneaky', look: { animal: 'cat' }, who: 'cd'.repeat(32) });
  assert.equal(room.host, izeye.id);
  assert.equal(told.find((m) => m.t === 'welcome').settings.owned, true);
  // Nobody else ever changes it: the owner cannot let friends build, nor hand it over.
  room.receive(owner, { t: 'host', cmd: 'settings', settings: { build: 'everyone' } });
  assert.equal(room.settings.build, 'host');
  const sneakyId = [...room.players.values()].find((p) => p.name === 'Sneaky').id;
  room.receive(owner, { t: 'host', cmd: 'handover', pid: sneakyId });
  assert.equal(room.host, izeye.id);
  room.settings.build = 'everyone';
  const [[sx, sy, sz]] = placeTemplate([[0, 10, -20, 0]], office.site.x, office.site.base, office.site.z, office.site.facing);
  room.receive(sneaky, { t: 'edit', seq: 1, cells: [sx, sy, sz, B.STAR_BLOCK] });
  assert.equal(room.world.get(sx, sy, sz), B.AIR, 'a visitor builds nothing, even with the rule changed behind its back');
  assert.ok(told.some((m) => m.t === 'ack' && m.seq === 1 && m.fix.length));
  room.settings.build = 'host';
  // Nor does its owner: the office stays just as it is.
  room.receive(owner, { t: 'edit', seq: 2, cells: [sx, sy, sz, B.STAR_BLOCK] });
  assert.equal(room.world.get(sx, sy, sz), B.AIR, 'the owner builds nothing either');
  assert.ok(heard.some((m) => m.t === 'ack' && m.seq === 2 && m.fix.length));
  room.detach(owner);
  room.leave(izeye.id);
  assert.equal(room.host, 0, 'away, nobody owns it — not a worker, not a visitor');
  room.detach(sneaky);

  // An office of an older kind is taken down and this one put up in its place,
  // the workers at its desks.
  await office.save();
  const file = join(dir, 'ctb-island.json');
  const older = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(older.office, OFFICE_VERSION);
  // Something left over the boulevard, which is open air once the office is up again.
  const [[bx, by, bz]] = placeTemplate([[0, 10, -20, 0]], office.site.x, office.site.base, office.site.z, office.site.facing);
  const before = { x: bx, y: by, z: bz };
  room.world.set(before.x, before.y, before.z, B.STAR_BLOCK);
  await office.save();
  const saved = JSON.parse(await readFile(file, 'utf8'));
  delete saved.office;
  const rebuilt = new Office({ rooms: new Map(), file: join(dir, 'older.json'), log: () => {} });
  await writeFile(join(dir, 'older.json'), JSON.stringify(saved));
  await rebuilt.open(1);
  after(() => rebuilt.close());
  assert.equal(rebuilt.room.world.get(before.x, before.y, before.z), B.AIR, 'the old office is gone');
  assert.equal(JSON.parse(await readFile(join(dir, 'older.json'), 'utf8')).office, OFFICE_VERSION);
  assert.equal(B.BLOCKS[rebuilt.room.world.get(Math.floor(rebuilt.seats[0].x), Math.floor(rebuilt.seats[0].y), Math.floor(rebuilt.seats[0].z))].model, 'chair');
  await rebuilt.close();

  // Fewer workers: the last ones leave; saved, it is the same island again.
  const staffIds = Object.fromEntries([...room.players.values()].filter((p) => p.online && (p.name.endsWith('💼') || p.name === GUIDE.name)).map((p) => [p.name, p.id]));
  office.staff(1);
  await eventually(() => workers().length === 1);
  // Who visits is who is there now, not who the island remembers.
  room.receive(conn, { t: 'leave' });
  await eventually(() => !office.summary().visitors.includes('Minji'));
  await office.close();
  // From before each had a token kept: copies of them left behind, and only Ada's token.
  const kept = JSON.parse(await readFile(join(dir, 'ctb-island.json'), 'utf8'));
  const adaToken = kept.tokens['Ada 💼'];
  const nextPid = kept.save.nextPid;
  kept.save.players.push({ id: nextPid, name: 'Ben 💼', look: {} }, { id: nextPid + 1, name: GUIDE.name, look: {} });
  kept.save.nextPid += 2;
  await writeFile(join(dir, 'ctb-island.json'), JSON.stringify({ ...kept, tokens: undefined, token: adaToken }));
  const again = new Office({ rooms: new Map(), file: join(dir, 'ctb-island.json'), log: () => {} });
  await again.open(2);
  after(() => again.close());
  assert.equal(again.room.code, room.code);
  assert.deepEqual(again.site, office.site);
  const online = () => [...again.room.players.values()].filter((p) => p.online);
  await eventually(() => online().some((p) => p.name === 'Ada 💼') && online().some((p) => p.name === 'Ben 💼') && online().some((p) => p.name === GUIDE.name));
  assert.equal(again.room.host, 0, 'the old island’s owner, a worker, owns it no more');
  // The copies are forgotten; Ada comes back as herself.
  const named = (name) => [...again.room.players.values()].filter((p) => p.name === name);
  assert.deepEqual(named('Ada 💼').map((p) => p.id), [staffIds['Ada 💼']]);
  assert.equal(named('Ben 💼').length, 1);
  assert.equal(named(GUIDE.name).length, 1);
  assert.ok(named('Minji').length === 1 && !named('Minji')[0].online, 'a visitor who left is still remembered');
  assert.deepEqual(again.summary().visitors, []);
  // Every one of them has a token kept now, so the next time each comes back as themselves.
  const ids = Object.fromEntries(online().map((p) => [p.name, p.id]));
  await again.close();
  const third = new Office({ rooms: new Map(), file: join(dir, 'ctb-island.json'), log: () => {} });
  await third.open(2);
  after(() => third.close());
  await eventually(() => [...third.room.players.values()].filter((p) => p.online).length === 3);
  assert.deepEqual(Object.fromEntries([...third.room.players.values()].filter((p) => p.online).map((p) => [p.name, p.id])), ids);
  assert.equal(third.room.players.size, again.room.players.size, 'nobody new for the island to remember');
});

test('a worker answers in Korean when spoken to in Korean, saying the same things as in English', () => {
  const company = new Company({ llm: {}, github: {}, repoDir: '', workDir: '', settings: { ...defaultSettings({}), workers: 2, propose: false }, log: () => {} });
  const say = (text, k = 0) => company.answer(k, 'Minji', text);
  const ada = company.workers[0];
  ada.issue = { number: 12, title: 'Fix the bus.' };

  // What they are working on: the issue's number and title as they are.
  assert.equal(say('Busy with anything?'), "Hi Minji! I'm working on #12: Fix the bus.");
  assert.equal(say('지금 뭐 하는 중이에요?'), '안녕 Minji! 지금 #12번을 하고 있어요: Fix the bus.');
  // What CTB is: Ada, the first worker, answers.
  assert.equal(say('What is CTB?'), "Hi Minji! We're CTB. We make Kids World better: we fix bugs and add new things to this game!");
  assert.equal(say('CTB는 어떤 팀이에요?'), '안녕 Minji! 우리는 CTB예요. 키즈 월드를 더 좋게 만들어요: 버그를 고치고 이 게임에 새로운 것을 더해요!');
  // Between tasks, and the empty board.
  ada.issue = null;
  company.tasks = [issue(1), issue(2), issue(3)];
  assert.equal(say('Any tasks for you?'), "Hi Minji! I'm between tasks. 3 on the board!");
  assert.equal(say('할 일 있어요?'), '안녕 Minji! 지금은 다음 일을 기다리는 중이에요. 할 일 보드에 3개 있어요!');
  company.tasks = [];
  assert.equal(say('Anything to do?'), "Hi Minji! No tasks right now, so I'm thinking up new ideas.");
  assert.equal(say('지금 뭐 해요?'), '안녕 Minji! 지금 할 일이 없어서 새로운 아이디어를 생각하고 있어요.');
  // A desk with no worker on it.
  assert.equal(say('Hello?', 3), "Hi Minji! I'm on a break.");
  assert.equal(say('안녕하세요?', 3), '안녕 Minji! 지금은 쉬는 중이에요.');
  // CTB closed.
  company.settings.on = false;
  assert.equal(say('Hello?'), 'Hi Minji! CTB is closed right now.');
  assert.equal(say('안녕하세요?'), '안녕 Minji! CTB는 지금 문을 닫았어요.');
});

test('settings are checked, and the admin page adds tasks, approves proposals and shows the workers', async () => {
  assert.deepEqual(defaultSettings({}), { on: true, workers: 2, propose: true, proposeHours: 6, model: '', owner: 'izeye' });
  assert.equal(defaultSettings({ KIDS_WORLD_CTB_OWNER: 'otter' }).owner, 'otter');
  assert.throws(() => changeSettings(defaultSettings({}), { owner: 'x'.repeat(40) }), /not a username/);
  assert.equal(defaultSettings({ KIDS_WORLD_CTB: 'off' }).on, false);
  assert.throws(() => changeSettings(defaultSettings({}), { workers: 9 }), /1 to 4 workers/);
  assert.throws(() => changeSettings(defaultSettings({}), { model: 'a b' }), /not a model name/);
  assert.deepEqual(changeSettings(defaultSettings({}), { workers: 3, model: 'glm-5.3' }), { on: true, workers: 3, propose: true, proposeHours: 6, model: 'glm-5.3', owner: 'izeye' });
  assert.equal(repoOf('https://github.com/ctbot000/kids-world.git'), 'ctbot000/kids-world');
  assert.equal(repoOf('git@github.com:ctbot000/kids-world'), 'ctbot000/kids-world');
  assert.equal(repoOf('https://example.com/x/y.git'), '');

  const { dir, repo } = await project();
  const store = await new KeeperStore(join(dir, 'keep')).open();
  // The island's owner, found by their username at the keeper, as their pages tell islands who they are.
  const izeye = KeeperStore.deviceId('f1'.repeat(16));
  await store.makeLogin(izeye, 'rocket-apple7', { name: 'Ize' }, { username: 'IZEYE' });
  const owned = new CtbControl({ dir: store.dir, repoDir: repo, llm: scripted([]), keeper: { store }, env: {}, log: () => {} });
  assert.equal(await owned.ownerWho(), islandWho(izeye));
  owned.settings.owner = 'nobody here';
  assert.equal(await owned.ownerWho(), '');
  const github = hub([issue(3, 'a proposal', 'An idea.', [LABELS.proposal])]);
  // Busy thinking forever, so nothing is done with the tasks (a task's worker acts, ctb-agent.js; a proposal is chatted).
  const llm = { ...scripted([]), chat: () => new Promise(() => {}), act: () => new Promise(() => {}) };
  const rooms = new Map();
  const ctb = new CtbControl({ dir: store.dir, repoDir: repo, llm, rooms, github, env: {}, log: () => {} });
  await ctb.start();
  after(() => ctb.stop());
  const web = createGameServer({ log: () => {}, admin: adminHandler({ store, ctb }) });
  after(() => web.close());
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${web.address().port}/admin/api/ctb`;
  const post = (path, body) => fetch(`${base}${path}`, { method: 'POST', headers: { 'X-Kids-World-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });

  let state = await (await fetch(base)).json();
  assert.equal(state.running, true);
  assert.equal(state.problem, '');
  assert.equal(state.repo, 'ctbot000/toy');
  assert.equal(state.model, 'stand-in', 'the llm’s own model until one is picked');
  assert.equal(state.defaultModel, 'stand-in');
  assert.equal(state.island.name, ISLAND_NAME);
  assert.deepEqual(state.proposals.map((p) => p.number), [3]);
  assert.equal((await post('/tasks', { title: '' })).status, 400);
  assert.equal((await fetch(`${base}/tasks`, { method: 'POST', body: '{"title":"x"}' })).status, 403, 'needs the admin header');
  const made = await (await post('/tasks', { title: 'Make the bus honk', body: 'Beep beep.' })).json();
  assert.equal(made.number, 101);
  assert.deepEqual(github.made[0].labels, [LABELS.task]);
  assert.equal((await post('/proposals/3/approve')).status, 200);
  assert.ok(github.issues[0].labels.includes(LABELS.approved));
  await eventually(() => github.issues[0].labels.includes(LABELS.task) && !github.issues[0].labels.includes(LABELS.proposal));
  await eventually(async () => (await (await fetch(base)).json()).workers.filter((w) => w.issue).length === 2);
  state = await (await fetch(base)).json();
  assert.deepEqual(state.workers.map((w) => w.issue.number).sort((a, b) => a - b), [3, 101]);
  assert.match(state.workers[0].doing, /^#\d+: /);

  // Each worker's talks with the model, as run logs: listed, read whole, and as a transcript to download.
  const live = await eventually(async () => (await (await fetch(base)).json()).runs.find((r) => r.kind === 'task' && r.k === 0));
  assert.equal(live.worker, 'Ada 💼');
  assert.equal(live.endedAt, 0, 'still going');
  const run = await (await fetch(`${base}/runs/${live.id}`)).json();
  assert.equal(run.summary.id, live.id);
  assert.match(run.events[0].messages[0].content, /You are Ada, a software engineer at CTB/);
  const txt = await fetch(`${base}/runs/${live.id}.txt`);
  assert.match(txt.headers.get('content-disposition'), /attachment; filename="ctb-run-.*\.txt"/);
  assert.match(await txt.text(), /===== system message =====\nYou are Ada/);
  assert.equal((await fetch(`${base}/runs/nope`)).status, 404);
  assert.equal((await fetch(`${base}/runs/..%2Fctb`)).status, 404);

  // When a worker last proposed is kept, so a restart does not bring another proposal at once.
  const { proposedAt } = JSON.parse(await readFile(join(store.dir, 'ctb-state.json'), 'utf8'));
  assert.ok(Date.now() - proposedAt < 60000);
  assert.equal(await ctb.readProposedAt(), proposedAt);

  // Settings: saved, and off closes the office.
  const res = await fetch(base, { method: 'PUT', headers: { 'X-Kids-World-Admin': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ on: false }) });
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(await readFile(join(store.dir, 'ctb.json'), 'utf8')).on, false);
  state = await res.json();
  assert.equal(state.running, false);
  assert.equal((await post('/tasks', { title: 'x' })).status, 400, 'CTB is off');
});

test('a worker waits while the model is busy, longer each time, and then carries on', async () => {
  const { repo } = await project();
  const task = { number: 7, title: 'add subtracts', body: 'Fix it.' };
  const busy = (waitMs) => Object.assign(new Error('Z.ai answered 429: overloaded'), { busy: true, status: 429, ...(waitMs ? { waitMs } : {}) });
  // Busy six times (once asking for a minute itself), then answering.
  let calls = 0;
  const llm = {
    model: 'stand-in',
    act: async () => {
      calls++;
      if (calls <= 6) throw busy(calls === 2 ? 60000 : 0);
      return answerOf({ thought: 'no', tool: 'give_up', summary: 'not this one' }, calls);
    },
  };
  const waits = [];
  const agent = new Agent({ llm, root: repo, name: 'Ada', task, pause: async (ms) => waits.push(ms) });
  const result = await agent.run();
  assert.deepEqual(waits, [5000, 60000, 30000, 60000, 120000, 240000]);
  assert.equal(result.why, 'not this one', 'carried on once it answered');

  // Busy for good: after the waits, the usual five failures, and stuck.
  const always = new Agent({ llm: { model: 'stand-in', act: async () => { throw busy(); } }, root: repo, name: 'Ada', task, pause: async (ms) => waits.push(ms) });
  waits.length = 0;
  const stuck = await always.run();
  assert.equal(waits.length, 6);
  assert.match(stuck.why, /^the model failed: Z.ai answered 429: overloaded/);

  // Not busy (out of credit, say): no waiting.
  const broke = new Agent({ llm: { model: 'stand-in', act: async () => { throw new Error('Z.ai answered 429: Insufficient balance'); } }, root: repo, name: 'Ada', task, pause: async (ms) => waits.push(ms) });
  waits.length = 0;
  assert.match((await broke.run()).why, /Insufficient balance/);
  assert.deepEqual(waits, []);
});
