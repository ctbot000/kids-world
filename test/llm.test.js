// The AI friend's two models: Z.ai over the internet, and the local Ollama
// for when it cannot answer. The Z.ai client looks for the endpoint its key
// can chat on with one tiny question (a GLM Coding Plan key works only on
// its own, while both list models for any good key), asks with the answer's
// shape in words (Z.ai has no schema parameter to send along), and reads the
// JSON out of what comes back even when words come around it; for CTB's
// workers it calls tools natively instead, their thinking kept. The fallback
// answers with the local model when the first cannot, and says it can
// answer — problem() — when either one is there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_NAME, systemPrompt } from '../server/buddy.js';
import { costOf, DEFAULT_CTB_MODEL, Fallback, LOCAL_WINDOW, Ollama, Zai, ZAI_VISION_MODEL } from '../server/llm.js';

const SCHEMA = { type: 'object', properties: { say: { type: 'string' } }, required: ['say'] };

test('the Z.ai client reads an answer GLM left in its thinking', async () => {
  const answers = [
    { content: '', reasoning_content: 'They said hi, so I say {"say":"hi"} back. {"say":"Hi!","mood":{"happy":true}}' },
    { content: '  ', reasoning_content: '{"say":"Hey!"}' },
    { content: '', reasoning_content: '{"say":"Yo!"} }' },
    { content: '', reasoning_content: 'I should say hi.' },
  ];
  const fetch = async (url, init = {}) => {
    const body = init.body && JSON.parse(init.body);
    const message = body?.max_tokens === 1 ? { content: 'ok' } : answers.shift();
    return new Response(JSON.stringify({ choices: [{ message, finish_reason: 'stop' }], usage: {} }));
  };
  const llm = new Zai({ urls: ['https://z.test/v4'], model: 'glm-5.3-flash', key: 'a key', fetch });
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), { say: 'Hi!', mood: { happy: true } }, 'the last JSON object in its thinking');
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), { say: 'Hey!' });
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), { say: 'Yo!' }, 'with a stray brace after it');
  await assert.rejects(llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), /said nothing it could read/, 'thinking with no JSON is still no answer');
});

test('the Z.ai client asks with the answer shape in words, and reads its JSON', async () => {
  const sent = [];
  const fetch = async (url, init = {}) => {
    if (init.body) sent.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Sure! {"say":"Hi!"}', reasoning_content: 'They said hi.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 90, completion_tokens: 8, prompt_tokens_details: { cached_tokens: 64 }, completion_tokens_details: { reasoning_tokens: 3 } } }));
  };
  const llm = new Zai({ urls: ['https://z.test/v4'], model: 'glm-5.3-flash', key: 'a key', fetch });
  const trace = {};
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA, trace), { say: 'Hi!' });
  assert.equal(trace.model, 'glm-5.3-flash');
  assert.equal(trace.raw, 'Sure! {"say":"Hi!"}');
  assert.deepEqual(trace.zai, { promptTokens: 90, tokens: 8, cachedTokens: 64, reasoningTokens: 3 });
  assert.equal(trace.reasoning, 'They said hi.', 'its thinking, for CTB’s run logs');
  assert.equal(trace.finish, 'stop');
  assert.deepEqual(trace.usage, [{ name: 'Z.ai', model: 'glm-5.3-flash', promptTokens: 90, cachedTokens: 64, tokens: 8 }], 'its tokens, for the tally');
  assert.ok(trace.sentAt > 0);
  assert.equal(sent[0].body.max_tokens, 1, 'one tiny question looks for its endpoint first');
  const asked = sent.at(-1);
  assert.equal(asked.headers.Authorization, 'Bearer a key');
  assert.equal(asked.body.response_format.type, 'json_object');
  assert.equal(asked.body.model, 'glm-5.3-flash');
  assert.deepEqual(asked.body.messages[0], { role: 'user', content: 'hi' });
  assert.match(asked.body.messages.at(-1).content, /one JSON object only/);
  assert.match(asked.body.messages.at(-1).content, /"say"/);
  // Without a trace, as before.
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), { say: 'Hi!' });
});

test('the Z.ai client has a picture described by its vision model, whatever model it chats with', async () => {
  const sent = [];
  const fetch = async (url, init = {}) => {
    if (init.body) sent.push(JSON.parse(init.body));
    return Response.json({ choices: [{ message: { content: '  A pony in water.\n' }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 6 } });
  };
  const llm = new Zai({ urls: ['https://z.test/v4'], model: 'glm-5.3', key: 'a key', fetch });
  const trace = {};
  assert.equal(await llm.see('data:image/jpeg;base64,/9j/', 'What is wrong?', trace), 'A pony in water.');
  const asked = sent.at(-1);
  assert.equal(asked.model, ZAI_VISION_MODEL);
  // GLM-5.4 always thinks, and refuses to be asked not to: a little, with room to.
  assert.equal(asked.thinking, undefined);
  assert.equal(asked.reasoning_effort, 'low');
  assert.ok(asked.max_tokens >= 8000, 'room to think and then say it');
  assert.deepEqual(asked.messages[0].content, [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/' } }, { type: 'text', text: 'What is wrong?' }]);
  assert.deepEqual(trace.usage, [{ name: 'Z.ai', model: ZAI_VISION_MODEL, promptTokens: 900, cachedTokens: 0, tokens: 6 }]);
  assert.ok(costOf('Z.ai', ZAI_VISION_MODEL, 1e6, 1e6) > 0, 'priced');
  assert.equal(llm.model, 'glm-5.3', 'its own model stays as it was');
  // A vision model that may be asked not to think is asked so, or it may think away every token and say nothing.
  await llm.see('data:image/jpeg;base64,/9j/', 'What is wrong?', null, { model: 'glm-4.6v' });
  assert.deepEqual(sent.at(-1).thinking, { type: 'disabled' });
  assert.equal(sent.at(-1).reasoning_effort, undefined);
  assert.equal(sent.at(-1).max_tokens, 1500);
});

test('a Z.ai model says whether it sees pictures, and acts as hard as it is told to think', async () => {
  const sent = [];
  const fetch = async (url, init = {}) => {
    if (init.body) sent.push(JSON.parse(init.body));
    return Response.json({ choices: [{ message: { content: '', tool_calls: [] }, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 1 } });
  };
  const zai = (model) => new Zai({ urls: ['https://z.test/v4'], model, key: 'a key', fetch });
  assert.equal(zai('glm-5.4').sees(), true);
  assert.equal(zai('glm-4.6v').sees(), true);
  assert.equal(zai('glm-5.3').sees(), false);
  assert.equal(zai('glm-5.3-flash').sees(), false);
  assert.equal(DEFAULT_CTB_MODEL, 'glm-5.4', 'CTB’s workers work with one that sees');
  assert.ok(costOf('Z.ai', 'glm-5.4', 1e6, 1e6) > 0, 'priced');
  assert.equal(costOf('Z.ai', 'glm-5.4', 1e6, 0, 1e6), 0.26, 'a cached prompt at the cached price');
  assert.equal(costOf('Z.ai', 'glm-5.4', 1e6, 1e6, 2e6), costOf('Z.ai', 'glm-5.4', 1e6, 1e6, 1e6), 'never more cached than sent');
  await zai('glm-5.4').act([{ role: 'user', content: 'hi' }], [], null, { effort: 'high' });
  assert.equal(sent.at(-1).reasoning_effort, 'high');
  await zai('glm-5.4').act([{ role: 'user', content: 'hi' }], []);
  assert.equal(sent.at(-1).reasoning_effort, undefined, 'its own default (max) unless told');
});

test('a Z.ai answer awaited is given up when its signal aborts, as a CTB worker stopped from the admin page', async () => {
  // Asked to act, it never answers; the probe for the endpoint it answers at once.
  const fetch = (url, init = {}) => (JSON.parse(init.body ?? '{}').tools ? new Promise((done, fail) => init.signal.addEventListener('abort', () => fail(init.signal.reason))) : Response.json({ choices: [{ message: { content: 'hi' } }] }));
  const zai = new Zai({ urls: ['https://z.test/v4'], model: 'glm-5.4', key: 'a key', fetch });
  const stop = new AbortController();
  const asked = zai.act([{ role: 'user', content: 'hi' }], [], null, { signal: stop.signal });
  setTimeout(() => stop.abort(new Error('Stopped from the admin page.')), 50);
  await assert.rejects(asked, /Stopped from the admin page/);
});

test('the Z.ai client chats on the endpoint its key works on, and remembers it', async () => {
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    if (url === 'https://one.test/v4/chat/completions') return new Response('{}', { status: 429 });
    if (url === 'https://two.test/v4/chat/completions') return Response.json({ choices: [{ message: { content: '{}' } }] });
    if (url === 'https://two.test/v4/models') return Response.json({ data: [{ id: 'glm-4.6' }, { id: 'glm-5.3-flash' }] });
    throw new Error(`should not ask ${url}`);
  };
  const llm = new Zai({ urls: ['https://one.test/v4', 'https://two.test/v4'], model: 'glm-4.6', key: 'a key', fetch });
  assert.equal(await llm.problem(), '');
  assert.deepEqual(await llm.models(), ['glm-4.6', 'glm-5.3-flash']);
  assert.equal(llm.url, 'https://two.test/v4');
  await llm.problem();
  assert.equal(asked.filter((url) => url.includes('one.test')).length, 1, 'the endpoint is remembered');
  llm.model = 'glm-9';
  assert.equal(await llm.problem(), 'Z.ai has no model glm-9');
});

test('the Z.ai client without a key, or when it is not answering', async () => {
  const keyless = new Zai({ urls: ['https://z.test/v4'], key: '', fetch: async () => {} });
  assert.equal(await keyless.problem(), 'Z.ai has no API key (ZAI_API_KEY)');
  await assert.rejects(() => keyless.chat([{ role: 'user', content: 'hi' }], SCHEMA), /no API key/);
  const down = new Zai({ urls: ['https://z.test/v4'], key: 'a key', fetch: async () => { throw new Error('off'); } });
  assert.equal(await down.problem(), 'Z.ai is not answering (or the API key is no good)');
  await assert.rejects(() => down.chat([{ role: 'user', content: 'hi' }], SCHEMA), /not answering/);
});

test('the Z.ai client says why Z.ai would not answer, and when it says nothing it can read', async () => {
  const fetch = async (url, init = {}) => {
    if (init.body && JSON.parse(init.body).max_tokens === 1) return Response.json({ choices: [{ message: { content: '' } }] });
    return new Response(JSON.stringify({ error: { code: '1113', message: 'Insufficient balance' } }), { status: 429 });
  };
  const llm = new Zai({ urls: ['https://z.test/v4'], key: 'a key', fetch });
  await assert.rejects(() => llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), /Z.ai answered 429: Insufficient balance/);
  const blank = new Zai({ urls: ['https://z.test/v4'], key: 'a key', fetch: async () => Response.json({ choices: [{ message: { content: 'let me think' } }] }) });
  await assert.rejects(() => blank.chat([{ role: 'user', content: 'hi' }], SCHEMA), /nothing it could read/);
});

test('the Z.ai client says in Z.ai’s own words why the key can chat nowhere, as when it is out of credit', async () => {
  const words = 'Insufficient balance or no resource package. Please recharge.';
  const broke = new Zai({ urls: ['https://z.test/v4', 'https://z.test/coding/v4'], key: 'a key', fetch: async () => new Response(JSON.stringify({ error: { code: '1113', message: words } }), { status: 429 }) });
  const why = 'Z.ai answered 429: Insufficient balance or no resource package. Please recharge';
  assert.equal(await broke.problem(), why);
  await assert.rejects(() => broke.chat([{ role: 'user', content: 'hi' }], SCHEMA), (e) => e.message === why && e.busy === false);
  await assert.rejects(() => broke.act([{ role: 'user', content: 'hi' }], []), /Please recharge/);
  // Topped up, the next question finds an endpoint again.
  broke.fetch = async () => Response.json({ choices: [{ message: { content: '{"say":"Hi!"}' } }] });
  assert.deepEqual(await broke.chat([{ role: 'user', content: 'hi' }], SCHEMA), { say: 'Hi!' });
});

test('the local model is asked with room for what the AI friend asks and the answer, always the same, and without thinking first', async () => {
  const sent = [];
  const fetch = async (url, init) => {
    sent.push(JSON.parse(init.body));
    return Response.json({ message: { content: '{"say":"Hi!"}' }, done_reason: 'stop' });
  };
  const llm = new Ollama({ url: 'http://ollama.test/', model: 'tiny', fetch });
  await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA);
  await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA, null, { maxTokens: 3000, effort: 'low' });
  // Another window would have Ollama load the model again, and its own (4,096
  // tokens on a small GPU) does not hold the AI friend's questions.
  assert.deepEqual(sent.map((b) => b.options.num_ctx), [LOCAL_WINDOW, LOCAL_WINDOW]);
  assert.ok(sent.every((b) => b.think === false && b.model === 'tiny' && b.format.type === 'object'));
  assert.ok(sent.every((b) => b.options.use_mmap === true), 'read from its file, for the system to have back what is not needed');
  assert.ok(sent[1].options.num_predict < 1000, 'what a model that thinks may write is no measure for one that does not');
  // What it is told of itself and the game grows with the game: at 3
  // characters a token (it takes some 3.8), at most half the window, with
  // the rest for the island, its friends and the answer.
  assert.ok(systemPrompt(DEFAULT_NAME).length / 3 < LOCAL_WINDOW / 2, 'a wider LOCAL_WINDOW (server/llm.js) is due');
});

test('the local model is asked under a copy without its eyes and ears, or as it is when there is none to be had', async () => {
  const [weights, eyes] = ['a', 'b'].map((c) => c.repeat(64));
  // A stand-in for Ollama with one model, that makes copies (or refuses).
  const ollama = ({ files = [weights, eyes], renderer = 'gemma4', refuses = false } = {}) => {
    const it = { names: ['gemma:4b'], made: [], asked: [] };
    it.fetch = async (url, init) => {
      const body = init.body ? JSON.parse(init.body) : null;
      if (url.endsWith('/api/tags')) return Response.json({ models: it.names.map((name) => ({ name })) });
      if (url.endsWith('/api/show')) return Response.json({ modelfile: `# FROM gemma:4b\n${files.map((f) => `FROM /models/blobs/sha256-${f}`).join('\n')}\nTEMPLATE {{ .Prompt }}\n`, template: '{{ .Prompt }}', renderer, parser: renderer, parameters: 'top_k                          64\ntop_p                          0.95\nstop                           "<end>"' });
      if (url.endsWith('/api/create')) {
        if (refuses) return Response.json({ error: 'no space left' }, { status: 500 });
        it.made.push(body);
        it.names.push(body.model);
        return Response.json({ status: 'success' });
      }
      it.asked.push(body.model);
      return Response.json({ message: { content: '{"say":"Hi!"}' }, done_reason: 'stop' });
    };
    it.llm = new Ollama({ url: 'http://ollama.test/', model: 'gemma:4b', fetch: it.fetch });
    return it;
  };
  const hi = [{ role: 'user', content: 'hi' }];
  const it = ollama();
  assert.equal(await it.llm.problem(), '');
  assert.deepEqual(it.made, [{ model: 'kids-world/gemma:4b', files: { 'model.gguf': `sha256:${weights}` }, template: '{{ .Prompt }}', renderer: 'gemma4', parser: 'gemma4', parameters: { top_k: 64, top_p: 0.95 }, stream: false }]);
  const trace = {};
  await it.llm.chat(hi, SCHEMA, trace);
  assert.deepEqual(it.asked, ['kids-world/gemma:4b']);
  assert.equal(trace.model, 'gemma:4b', 'told of by its own name');
  // Made once, and again only when it is gone.
  await it.llm.problem();
  assert.equal(it.made.length, 1);
  it.names.pop();
  await it.llm.problem();
  assert.equal(it.made.length, 2);
  // None to leave out, a model that keeps to itself how to talk with it, and
  // a copy that cannot be made: the model as it is.
  for (const other of [ollama({ files: [weights] }), ollama({ renderer: '' }), ollama({ refuses: true })]) {
    assert.equal(await other.llm.problem(), '');
    await other.llm.chat(hi, SCHEMA);
    assert.deepEqual([other.made, other.asked], [[], ['gemma:4b']]);
  }
});

test('the local model’s failures say why: in Ollama’s words, or that the answer was cut off', async () => {
  const replies = [
    () => new Response(JSON.stringify({ error: 'request (4130 tokens) exceeds the available context size (4096 tokens), try increasing it' }), { status: 400 }),
    () => new Response('oops', { status: 500 }),
    () => Response.json({ message: { content: '{"say": "I am bui' }, eval_count: 11, done_reason: 'length' }),
    () => Response.json({ message: { content: 'Hello!' }, eval_count: 2, done_reason: 'stop' }),
    () => Response.json({ message: { content: '{"say":"Hi!"}' }, done_reason: 'stop' }),
  ];
  const llm = new Ollama({ url: 'http://ollama.test/', model: 'tiny', fetch: async () => replies.shift()() });
  const ask = () => llm.chat([{ role: 'user', content: 'hi' }], SCHEMA);
  await assert.rejects(ask, /^Error: Ollama answered 400: request \(4130 tokens\) exceeds the available context size/);
  await assert.rejects(ask, /^Error: Ollama answered 500$/);
  await assert.rejects(ask, /cut off after 11 tokens/);
  await assert.rejects(ask, SyntaxError);
  assert.deepEqual(await ask(), { say: 'Hi!' }, 'and the next question is answered');
});

// A stand-in model: a name, what it says, and whether it is there.
function standIn(name, { problem = '', answer = async () => ({ say: 'Hi!' }) } = {}) {
  return { name, model: `${name}-model`, url: `http://${name}.test/`, problem: async () => problem, chat: answer, models: async () => [] };
}

test('the fallback answers with the local model when the first cannot', async () => {
  const asked = [];
  const zai = standIn('Z.ai', {
    problem: 'Z.ai answered 429: Insufficient balance',
    answer: async () => { throw new Error('Z.ai answered 429: Insufficient balance'); },
  });
  const ollama = standIn('Ollama', { answer: async (messages, schema, trace) => { asked.push(messages); trace.model = 'gemma3:4b'; return { say: 'Hi!' }; } });
  const llm = new Fallback(zai, ollama);
  const trace = {};
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA, trace), { say: 'Hi!' });
  assert.equal(trace.fellBack, 'Z.ai answered 429: Insufficient balance');
  assert.equal(trace.model, 'gemma3:4b', "the local one's trace is what remains");
  assert.equal(llm.model, 'Ollama-model', 'the local one is in use now');
  assert.deepEqual(asked, [[{ role: 'user', content: 'hi' }]]);
  // Still no problem: either one answering is enough, but each one's own is kept.
  assert.equal(await llm.problem(), '');
  assert.deepEqual(llm.states(), [
    { name: 'Z.ai', url: 'http://Z.ai.test/', model: 'Z.ai-model', problem: 'Z.ai answered 429: Insufficient balance' },
    { name: 'Ollama', url: 'http://Ollama.test/', model: 'Ollama-model', problem: '' },
  ]);
});

test('the fallback knows which one is to answer, and why, before it has asked either', async () => {
  let broke = '';
  let off = '';
  const llm = new Fallback({ ...standIn('Z.ai'), problem: async () => broke }, { ...standIn('Ollama'), problem: async () => off });
  assert.deepEqual([llm.instead, llm.model], ['', 'Z.ai-model'], 'not looked yet');
  await llm.problem();
  assert.deepEqual([llm.instead, llm.model], ['', 'Z.ai-model']);
  broke = 'Z.ai answered 429: Insufficient balance';
  assert.equal(await llm.problem(), '');
  assert.deepEqual([llm.instead, llm.model], [broke, 'Ollama-model']);
  off = 'Ollama is not running';
  assert.equal(await llm.problem(), `${broke}; ${off}`);
  assert.equal(llm.instead, '', 'nobody stands in');
  [broke, off] = ['', ''];
  await llm.problem();
  assert.deepEqual([llm.instead, llm.model], ['', 'Z.ai-model'], 'topped up, the first one answers again');
});

test('the fallback sleeps only when neither model can answer', async () => {
  const zai = standIn('Z.ai', { problem: 'Z.ai is not answering', answer: async () => { throw new Error('Z.ai is not answering'); } });
  const ollama = standIn('Ollama', { problem: 'Ollama is not running at http://127.0.0.1:11434', answer: async () => { throw new Error('Ollama answered 500'); } });
  const llm = new Fallback(zai, ollama);
  assert.equal(await llm.problem(), 'Z.ai is not answering; Ollama is not running at http://127.0.0.1:11434');
  await assert.rejects(() => llm.chat([{ role: 'user', content: 'hi' }], SCHEMA), /Ollama answered 500/);
});

test('the fallback asks the first model while it can answer', async () => {
  const asked = [];
  const zai = standIn('Z.ai', { answer: async (messages, schema, trace) => { asked.push('Z.ai'); trace.model = 'glm-5.3-flash'; return { say: 'Hello!' }; } });
  const ollama = standIn('Ollama', { answer: async () => { asked.push('Ollama'); return { say: 'Hi!' }; } });
  const llm = new Fallback(zai, ollama);
  const trace = {};
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA, trace), { say: 'Hello!' });
  assert.equal(trace.fellBack, undefined);
  assert.deepEqual(asked, ['Z.ai']);
  // Its model setting is the first one's.
  llm.model = 'glm-4.6';
  assert.equal(zai.model, 'glm-4.6');
  assert.equal(llm.model, 'glm-4.6');
});

test('a fallback around the real Ollama client still talks to it the same way', async () => {
  const sent = [];
  const fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ message: { content: '{"say":"Hi!"}' }, eval_count: 9 }));
  };
  const zai = new Zai({ urls: ['https://z.test/v4'], key: '', fetch });
  const ollama = new Ollama({ url: 'http://ollama.test/', model: 'tiny', fetch });
  const llm = new Fallback(zai, ollama);
  const trace = {};
  assert.deepEqual(await llm.chat([{ role: 'user', content: 'hi' }], SCHEMA, trace), { say: 'Hi!' });
  assert.equal(trace.fellBack, 'Z.ai has no API key (ZAI_API_KEY)');
  assert.deepEqual(trace.usage?.map((u) => u.name), ['Ollama'], 'only the one that answered took tokens');
  assert.equal(trace.model, 'tiny');
  assert.equal(sent[0].url, 'http://ollama.test/api/chat');
});

test('the Z.ai client tells a busy Z.ai (try again later) from one that will not answer', async () => {
  const answering = (res) => async (url, init = {}) => (init.body && JSON.parse(init.body).max_tokens === 1 ? Response.json({ choices: [{ message: { content: '' } }] }) : res());
  const overloaded = () => new Response(JSON.stringify({ error: { code: '1305', message: 'The service may be temporarily overloaded, please try again later' } }), { status: 429, headers: { 'Retry-After': '20' } });
  const ask = (fetch) => new Zai({ urls: ['https://z.test/v4'], key: 'a key', fetch }).chat([{ role: 'user', content: 'hi' }], SCHEMA);
  await assert.rejects(() => ask(answering(overloaded)), (e) => e.busy === true && e.status === 429 && e.waitMs === 20000);
  await assert.rejects(() => ask(answering(() => new Response('', { status: 503 }))), (e) => e.busy === true && e.waitMs === undefined);
  const broke = () => new Response(JSON.stringify({ error: { code: '1113', message: 'Insufficient balance' } }), { status: 429 });
  await assert.rejects(() => ask(answering(broke)), (e) => e.busy === false);
  await assert.rejects(() => ask(answering(() => new Response('', { status: 401 }))), (e) => e.busy === false);

  // Looking for its endpoint: out of credit on one and overloaded on the
  // other is busy; a key no good on either is not.
  const both = new Zai({ urls: ['https://z.test/v4', 'https://z.test/coding/v4'], key: 'a key', fetch: async (url) => (url.includes('coding') ? overloaded() : broke()) });
  await assert.rejects(() => both.chat([{ role: 'user', content: 'hi' }], SCHEMA), (e) => e.busy === true && /overloaded/.test(e.message));
  const nowhere = new Zai({ urls: ['https://z.test/v4'], key: 'a key', fetch: async () => new Response('', { status: 401 }) });
  await assert.rejects(() => nowhere.chat([{ role: 'user', content: 'hi' }], SCHEMA), (e) => !e.busy && /not answering/.test(e.message));
});

test('the Z.ai client calls tools natively, its thinking kept, and reads each call it makes', async () => {
  const sent = [];
  const replies = [
    {
      choices: [
        {
          message: {
            content: '',
            reasoning_content: 'Read all three.',
            tool_calls: [
              { id: 'c1', type: 'function', function: { name: 'read', arguments: '{"path":"a.js"}' } },
              // An object, as Z.ai's reference says it may send them.
              { id: 'c2', type: 'function', function: { name: 'read', arguments: { path: 'b.js' } } },
              // Cut short: refused, not guessed at.
              { id: 'c3', type: 'function', function: { name: 'read', arguments: '{"path": "c.js"' } },
              { id: 'c4', type: 'function', function: { name: 'diff', arguments: '' } },
              { id: 'c5', type: 'function', function: { name: 'read', arguments: '["a.js"]' } },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
      usage: { prompt_tokens: 900, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 640 }, completion_tokens_details: { reasoning_tokens: 12 } },
    },
    { choices: [{ message: { content: 'All done here.', reasoning_content: '' }, finish_reason: 'stop' }], usage: {} },
    { choices: [] },
  ];
  const fetch = async (url, init = {}) => {
    const body = init.body && JSON.parse(init.body);
    if (body?.max_tokens === 1) return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
    sent.push(body);
    return new Response(JSON.stringify(replies.shift()));
  };
  const llm = new Zai({ urls: ['https://z.test/v4'], model: 'glm-5.3', key: 'a key', fetch });
  const tools = [{ type: 'function', function: { name: 'read', description: 'A file.', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } } }];
  const messages = [
    { role: 'user', content: 'Go.' },
    { role: 'assistant', content: '', reasoning_content: 'First a look.', tool_calls: [{ id: 'c0', type: 'function', function: { name: 'read', arguments: '{"path":"x.js"}' } }] },
    { role: 'tool', tool_call_id: 'c0', content: 'x' },
  ];
  const trace = {};
  const answer = await llm.act(messages, tools, trace, { maxTokens: 32000, temperature: 0.2 });
  assert.deepEqual(answer, {
    content: '',
    reasoning: 'Read all three.',
    calls: [
      { id: 'c1', name: 'read', args: { path: 'a.js' } },
      { id: 'c2', name: 'read', args: { path: 'b.js' } },
      { id: 'c3', name: 'read', args: null, bad: '{"path": "c.js"' },
      { id: 'c4', name: 'diff', args: {} },
      { id: 'c5', name: 'read', args: null, bad: '["a.js"]' },
    ],
  });
  const asked = sent[0];
  assert.deepEqual(asked.messages, messages, 'the conversation as given, earlier thinking and all');
  assert.deepEqual(asked.tools, tools);
  assert.equal(asked.tool_choice, 'auto');
  assert.deepEqual(asked.thinking, { type: 'enabled', clear_thinking: false }, 'its thinking kept from step to step');
  assert.equal(asked.response_format, undefined, 'no JSON mode');
  assert.deepEqual([asked.model, asked.max_tokens, asked.temperature], ['glm-5.3', 32000, 0.2]);
  assert.equal(trace.finish, 'tool_calls');
  assert.equal(trace.reasoning, 'Read all three.');
  assert.deepEqual(JSON.parse(trace.raw).tool_calls.map((c) => c.id), ['c1', 'c2', 'c3', 'c4', 'c5'], 'the answer as it came, for the run log');
  assert.deepEqual(trace.zai, { promptTokens: 900, tokens: 40, cachedTokens: 640, reasoningTokens: 12 });
  assert.deepEqual(trace.usage, [{ name: 'Z.ai', model: 'glm-5.3', promptTokens: 900, cachedTokens: 640, tokens: 40 }]);
  // Words with no tool called, and an answer with nothing in it.
  assert.deepEqual(await llm.act(messages, tools), { content: 'All done here.', reasoning: '', calls: [] });
  await assert.rejects(llm.act(messages, tools), /said nothing it could read/);
});
