// The isle's big moments shown over the whole screen (ui-prizes.js): the golden key
// and the trophy as they are made, the ticket every episode after the first gives,
// and the sounds each is played to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EPISODES } from '../public/js/shared/isle-story.js';
import { soulOf } from '../public/js/shared/souls.js';
import { PRIZE_SOUNDS } from '../public/js/prize-sounds.js';

const THREE = await import('../public/vendor/three.module.js');
const { goldKeyModel, trophyModel } = await import('../public/js/render/prize-models.js');
const { FINISHES } = await import('../public/js/render/soul-models.js');

// Materials that say which finishes were wanted.
function kit() {
  const wanted = new Set();
  return { wanted, material: (finish) => (wanted.add(finish), new THREE.MeshBasicMaterial()) };
}

test('the golden key and the trophy are made of the finishes there are, about as big as the stage wants them', () => {
  for (const [make, tall, wide] of [[goldKeyModel, [1.85, 2.1], [0.5, 0.8]], [trophyModel, [2.05, 2.3], [1.4, 1.8]]]) {
    const k = kit();
    const model = make(k);
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    assert.ok(size.y >= tall[0] && size.y <= tall[1], `${model.name}: ${size.y.toFixed(2)} tall`);
    assert.ok(size.x >= wide[0] && size.x <= wide[1], `${model.name}: ${size.x.toFixed(2)} wide`);
    for (const finish of k.wanted) assert.ok(finish === 'glow' || FINISHES[finish], `${model.name}: ${finish}`);
    // Made once, whoever draws it.
    assert.equal(make(kit()).children[0].geometry, model.children[0].geometry);
  }
});

test('every episode after the first has a ticket, in its own colours', () => {
  for (const ep of EPISODES.slice(1)) {
    assert.ok(ep.ticket?.icon && ep.ticket.name, `episode ${ep.n}`);
    // (Its soul weapon's, or its own, for an episode with none yet.)
    const w = soulOf(ep.key);
    assert.match(ep.ticket.color ?? w?.color ?? '', /^#[0-9a-f]{6}$/i, `episode ${ep.n}'s colour`);
    assert.match(ep.ticket.glow ?? w?.glow ?? '', /^#[0-9a-f]{6}$/i, `episode ${ep.n}'s glow`);
  }
});

test('each prize is heard: real notes, at the moment they are due', () => {
  for (const [name, play] of Object.entries(PRIZE_SOUNDS)) {
    const notes = [];
    const s = {
      tone: (freq, o = {}) => notes.push({ freq, at: o.at ?? 0, gain: o.gain ?? 0.3 }),
      noise: (secs, o = {}) => notes.push({ freq: o.freq ?? 1200, at: o.at ?? 0, gain: o.gain ?? 0.2, secs }),
    };
    play(s, { secs: 1.3, n: 3 });
    assert.ok(notes.length > 0, name);
    for (const n of notes) {
      assert.ok(Number.isFinite(n.freq) && n.freq > 20 && n.freq < 20000, `${name}: ${n.freq} Hz`);
      assert.ok(n.at >= 0 && n.at < 3, `${name}: at ${n.at}`);
      assert.ok(n.gain > 0 && n.gain <= 0.5, `${name}: gain ${n.gain}`);
    }
  }
});
