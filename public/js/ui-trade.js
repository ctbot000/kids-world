// Trading parts of soul weapons with a friend on Adventure Isle (shared/trades.js),
// opened from the Soul Forge (ui-souls.js): who to trade with; being asked, a card
// like an invitation to an island; and the trade itself — what each of you puts in,
// which of yours the other still lacks and which of theirs you do, ✅ Trade! — and
// then what changed hands.
import { h, levelTag } from './ui.js';
import { loadStage, soulForge } from './ui-souls.js';
import { shirtColor } from './render/avatar.js';
import { canForge, partsWanted, soulOf, SOUL_KEYS, spareOf, spareParts, SOULS } from './shared/souls.js';
import { cleanGive, partsIn, TRADE_KINDS } from './shared/trades.js';
import { langOf, lookIcon } from './shared/words.js';

const $ = (id) => document.getElementById(id);
const keyOf = (key, i) => `${key}|${i}`;
const nameOf = (ui, pid) => ui.game?.players.get(pid)?.name ?? 'Your friend';

// Whether there is trading here: on the isle, out of a duel, as the isle's you.
export const canTrade = (ui) => Boolean(ui.game?.shared && !ui.game.adventure?.duel && ui.profile === ui.isle);

// The button to it, for the head of the Soul Forge.
export function tradeChip(ui) {
  if (!canTrade(ui)) return null;
  return h('button', { class: 'chip trade-chip', type: 'button', onclick: () => tradePicker(ui) }, '🤝 Trade parts');
}

// Who to trade with: everyone else here (not the AI friend, who has no parts).
export function tradePicker(ui) {
  const g = ui.game;
  if (!canTrade(ui)) return;
  const friends = [...g.players.values()].filter((q) => q.id !== g.pid && !q.ai);
  ui.openModal(
    (root) => {
      root.append(
        h('h2', {}, '🤝 Trade parts'),
        h('p', {}, 'Swap the parts of soul weapons you have to spare with a friend on this island: the ones you have two of, and any of a weapon already put together. Who with?'),
        friends.length
          ? h(
              'div',
              { class: 'trade-friends' },
              ...friends.map((q) =>
                h(
                  'button',
                  {
                    class: 'friend trade-friend',
                    type: 'button',
                    style: `--c:${shirtColor(q.look?.shirt)}`,
                    'data-pid': String(q.id),
                    onclick: (e) => {
                      ui.sound.play('ui');
                      const el = e.currentTarget;
                      el.classList.add('asking');
                      setTimeout(() => el.classList.remove('asking'), 2500);
                      g.tradeAsk(q.id);
                    },
                  },
                  ui.faceOf(q.look),
                  h('span', { class: 'who', lang: langOf(q.name) || undefined }, levelTag(q.look), q.name),
                ),
              ),
            )
          : h('p', { class: 'muted trade-alone' }, 'Nobody else is on this island just now. When a friend is here, you can trade with them!'),
        h('div', { class: 'row', style: 'justify-content:center' }, h('button', { class: 'chip', type: 'button', onclick: () => soulForge(ui) }, '⚒️ Back to the Soul Forge')),
      );
    },
    { narrow: true },
  );
}

// ---------------------------------------------------------------- as it changes

// How the trade you are in or asked to stands now (game.js trade): a card while you
// are asked, the window while you are in it.
export function tradeNews(ui) {
  const g = ui.game;
  const t = g?.trade ?? null;
  const asked = t && !t.here && t.b === g.pid ? t : null;
  for (const el of $('invitations').querySelectorAll('.trade-ask')) if (el.dataset.trade !== String(asked?.id)) el.remove();
  if (!t) return;
  if (asked) {
    if (!$('invitations').querySelector(`.trade-ask[data-trade="${t.id}"]`)) askCard(ui, t);
  } else if (ui.tradeView?.id === t.id) ui.tradeView.draw();
  else tradeWindow(ui);
}

// Asked by a friend: a card till you answer (or they stop asking).
function askCard(ui, t) {
  const g = ui.game;
  const from = g.players.get(t.a);
  const card = h(
    'div',
    { class: 'invitation trade-ask', role: 'alertdialog', 'aria-label': `${from?.name ?? 'A friend'} wants to trade`, 'data-trade': String(t.id) },
    h('span', { class: 'avatar', style: `--c:${shirtColor(from?.look?.shirt)}`, 'aria-hidden': 'true' }, lookIcon(from?.look)),
    h('p', { class: 'words' }, h('b', { lang: langOf(from?.name ?? '') || undefined }, levelTag(from?.look), from?.name ?? 'A friend'), ' wants to 🤝 trade parts of soul weapons with you!'),
    h(
      'div',
      { class: 'row' },
      h('button', { class: 'chip on', type: 'button', onclick: () => { card.remove(); ui.sound.play('ui'); g.tradeJoin(); } }, '🤝 Let’s trade!'),
      h('button', { class: 'chip', type: 'button', onclick: () => { card.remove(); ui.sound.play('ui'); g.tradeClose(); } }, 'Not now'),
    ),
  );
  const box = $('invitations');
  box.append(card);
  while (box.children.length > 3) box.firstElementChild.remove();
  ui.sound.play('sticker');
}

// ---------------------------------------------------------------- the trade

// The pictures of a weapon's parts, once there are any (loadStage), else none.
function pictures(S, key) {
  try {
    return S?.partPictures?.(key, soulOf(key).parts.map(() => true)) ?? [];
  } catch {
    return [];
  }
}

// A part as a tile: its picture, its name and weapon, how many, and a word on it.
function tile(S, [key, i, n], { note = '', look = '', go = null, disabled = false, label = '' } = {}) {
  const w = soulOf(key);
  const part = w.parts[i];
  const pic = pictures(S, key)[i];
  return h(
    go ? 'button' : 'div',
    {
      class: `trade-part${look ? ` ${look}` : ''}`,
      type: go ? 'button' : undefined,
      disabled: go ? disabled : undefined,
      'data-part': `${key}:${i}`,
      style: `--soul: ${w.color}; --glow: ${w.glow}`,
      title: label || undefined,
      'aria-label': label || undefined,
      onclick: go ?? undefined,
    },
    pic ? h('img', { src: pic, alt: '', draggable: false }) : h('span', { class: 'emoji' }, part.icon),
    h('b', {}, part.name),
    h('span', { class: 'trade-of' }, `${w.icon} ${w.name}`),
    n > 1 ? h('span', { class: 'count' }, `×${n}`) : null,
    note ? h('span', { class: 'trade-note' }, note) : null,
  );
}

const grid = (tiles) => h('div', { class: 'trade-grid' }, ...tiles);

// The trade you are in, as it is now (game.js trade), redrawn as it changes.
export function tradeWindow(ui) {
  const g = ui.game;
  const first = g?.trade;
  if (!first) return;
  const me = first.a === g.pid ? 0 : 1;
  const other = me ? first.a : first.b;
  const p = ui.isle;
  // What you put in, as you chose it last (what the island says may lag behind).
  let mine = cleanGive(first.give[me]);
  let S = null;
  let theirsWas = JSON.stringify(first.give[1 - me]);
  let okWas = first.ok[1 - me];
  const view = { id: first.id, over: false, draw: () => {} };
  const send = () => g.tradeGive(mine, partsWanted(p.data.gear.souls));
  ui.openModal(
    (root) => {
      const sides = h('div', { class: 'trade-sides' });
      const spares = h('div', { class: 'trade-spares' });
      const foot = h('div', { class: 'trade-foot' });
      const friend = g.players.get(other);
      root.append(
        h('div', { class: 'dialog-head' }, h('h2', {}, '🤝 Trading parts with ', h('span', { class: 'trade-who', lang: langOf(friend?.name ?? '') || undefined }, friend?.name ?? 'your friend'))),
        h('p', { class: 'muted' }, 'Put in the parts you have to spare, and see what your friend puts in. Once you both press ✅ Trade!, they change hands.'),
        sides,
        foot,
        h('h3', {}, '🧩 Your parts to spare'),
        spares,
      );
      const draw = () => {
        const t = g.trade;
        if (!t || t.id !== view.id) return;
        const souls = p.data.gear.souls;
        const name = nameOf(ui, other);
        // (Never more than you have to spare: one may have gone since.)
        const fits = cleanGive(mine.map(([k, i, n]) => [k, i, Math.min(n, spareOf(souls, k, i))]));
        if (JSON.stringify(fits) !== JSON.stringify(mine)) {
          mine = fits;
          send();
        }
        const theirs = t.give[1 - me];
        const needs = new Set(t.wants[1 - me].map(([k, i]) => keyOf(k, i)));
        const lack = new Set(partsWanted(souls).map(([k, i]) => keyOf(k, i)));
        const offered = (k, i) => mine.find((e) => e[0] === k && e[1] === i)?.[2] ?? 0;
        const pending = JSON.stringify(mine) !== JSON.stringify(t.give[me]);
        const change = (k, i, by) => {
          const n = offered(k, i) + by;
          mine = cleanGive([...mine.filter((e) => e[0] !== k || e[1] !== i), ...(n > 0 ? [[k, i, n]] : [])]);
          ui.sound.play(by > 0 ? 'tink' : 'ui');
          send();
          draw();
        };
        // Their side changed, or they said ✅: a little flash of it.
        const theirsNow = JSON.stringify(theirs);
        const flash = theirsNow !== theirsWas;
        if (t.ok[1 - me] && !okWas) ui.sound.play('ding');
        theirsWas = theirsNow;
        okWas = t.ok[1 - me];
        const side = (whose, title, list, empty, state, ok) =>
          h(
            'section',
            { class: `trade-side ${whose}${ok ? ' ok' : ''}${whose === 'theirs' && flash ? ' changed' : ''}` },
            h('h3', {}, title),
            list.length ? grid(list) : h('p', { class: 'trade-empty' }, empty),
            state ? h('p', { class: 'trade-state' }, state) : null,
          );
        sides.replaceChildren(
          side(
            'mine',
            `🎁 You give${mine.length ? ` (${partsIn(mine)})` : ''}`,
            mine.map((e) => tile(S, e, { go: () => change(e[0], e[1], -1), label: `Take one ${soulOf(e[0]).parts[e[1]].name} back` })),
            'Tap a part of yours below to put it in.',
            t.ok[me] ? '✅ You said Trade!' : '',
            t.ok[me],
          ),
          h('div', { class: 'trade-arrows', 'aria-hidden': 'true' }, '⇄'),
          side(
            'theirs',
            `🎁 ${name} gives${theirs.length ? ` (${partsIn(theirs)})` : ''}`,
            theirs.map((e) => tile(S, e, lack.has(keyOf(e[0], e[1])) ? { note: '✨ New for you!', look: 'fresh' } : {})),
            t.here ? 'Nothing yet.' : `⏳ Waiting for ${name} to come…`,
            t.here ? (t.ok[1 - me] ? `✅ ${name} said Trade!` : `🤔 ${name} is choosing…`) : '',
            t.ok[1 - me],
          ),
        );
        // Yours to spare, in the order of the weapons (each tile says whose).
        const spare = spareParts(souls);
        spares.replaceChildren(
          spare.length
            ? grid(
                spare.map(([k, i, n]) => {
                  const left = n - offered(k, i);
                  const full = !offered(k, i) && mine.length >= TRADE_KINDS;
                  const wanted = needs.has(keyOf(k, i));
                  return tile(S, [k, i, left], {
                    go: () => change(k, i, 1),
                    disabled: left <= 0 || full,
                    note: wanted ? `⭐ ${name} needs it!` : '',
                    look: wanted ? 'wanted' : '',
                    label: `Put in a ${soulOf(k).parts[i].name}`,
                  });
                }),
              )
            : h('p', { class: 'muted trade-none' }, `You have no parts to spare yet: a part you find twice is one to trade. You can still take what ${name} gives!`),
        );
        const nothing = !mine.length && !theirs.length;
        foot.replaceChildren(
          ...(t.ok[me]
            ? [h('p', { class: 'trade-wait' }, `Waiting for ${name} to say ✅ Trade!…`), h('button', { class: 'big blue', type: 'button', onclick: () => { ui.sound.play('ui'); g.tradeOk(false); } }, '✋ Not yet')]
            : [h('button', { class: 'big yellow trade-go', type: 'button', disabled: !t.here || pending || nothing, onclick: () => { ui.sound.play('ui'); g.tradeOk(true); } }, '✅ Trade!')]),
          h('button', { class: 'chip', type: 'button', onclick: () => ui.closeModal() }, '✖ Stop trading'),
        );
      };
      view.draw = draw;
      draw();
      loadStage().then((got) => {
        if (view.over || !got) return;
        S = got;
        draw();
      });
    },
    {
      onClose: () => {
        if (ui.tradeView === view) ui.tradeView = null;
        if (!view.over) g.tradeClose();
        view.over = true;
      },
    },
  );
  ui.tradeView = view;
  // What you lack, for your friend to see — and with it that you are here.
  send();
}

// Done: what changed hands, in the window it was traded in (game.js 'trade-done').
export function tradeDone(ui, d) {
  const name = nameOf(ui, d.with);
  const souls = ui.isle.data.gear.souls;
  const ready = SOULS.filter((w) => d.got.some(([k]) => k === w.key) && canForge(souls, w.key));
  const view = ui.tradeView;
  if (view?.id !== d.id) {
    ui.toast('🤝', ready.length ? `Traded with ${name}: that is every part of ${ready[0].name}! Put it together at the ⚒️ Soul Forge.` : `Traded parts with ${name}!`);
    return;
  }
  view.over = true;
  const fresh = new Set(d.fresh.map(([k, i]) => keyOf(k, i)));
  const sorted = (list) => [...list].sort((x, y) => SOUL_KEYS.indexOf(x[0]) - SOUL_KEYS.indexOf(y[0]) || x[1] - y[1]);
  ui.openModal(
    (root) => {
      const shown = (S) => {
        root.replaceChildren(
          h('div', { class: 'trade-burst', 'aria-hidden': 'true' }, '🤝'),
          h('h2', { class: 'trade-done' }, `Traded with ${name}!`),
          ...(d.got.length ? [h('h3', {}, '🎁 You got'), grid(sorted(d.got).map((e) => tile(S, e, fresh.has(keyOf(e[0], e[1])) ? { note: '✨ New!', look: 'fresh' } : {})))] : []),
          ...(d.gave.length ? [h('h3', {}, '👋 You gave'), grid(sorted(d.gave).map((e) => tile(S, e)))] : []),
          ...ready.map((w) => h('p', { class: 'forge-hint' }, `That is every part of ${w.icon} ${w.name}! Put it together at the ⚒️ Soul Forge.`)),
          h(
            'div',
            { class: 'trade-foot' },
            ready.length ? h('button', { class: 'big yellow', type: 'button', onclick: () => soulForge(ui, ready[0].key) }, '⚒️ To the Soul Forge!') : null,
            h('button', { class: `big ${ready.length ? 'blue' : 'green'}`, type: 'button', onclick: () => ui.closeModal() }, '👍 OK'),
          ),
        );
      };
      shown(null);
      loadStage().then((S) => S && root.isConnected && root.querySelector('.trade-done') && shown(S));
    },
    { narrow: true },
  );
}

// Over with nothing traded (game.js 'trade-end'): its window shut, and why said —
// unless you stopped it yourself.
export function tradeEnd(ui, d) {
  const g = ui.game;
  const view = ui.tradeView;
  if (view?.id === d.id) {
    view.over = true;
    ui.closeModal();
  }
  if (d.by === g?.pid || !g) return;
  const asked = d.b === g.pid && !d.here;
  if (asked) return;
  const name = nameOf(ui, d.with);
  ui.toast('🤝', d.late ? `${name} did not come to trade this time.` : d.gone !== undefined ? `${name} has left the island, so there is no trade.` : !d.here ? `${name} said not now.` : `${name} stopped trading.`);
}
