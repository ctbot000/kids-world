// The 🎒 backpack (ui.js backpackDialog): everything you have, sorted into
// pockets, each a tab of its own — weapons, shoes and wings, clothes, potions
// and keys (and on Adventure Isle its tickets), and the treasures in your
// basket — and all of them together under 🎒 All, a heading over each pocket.
// Over them, what you have on now, a slot for each place it goes (hand,
// clothes, feet, back), each one taking you to its pocket; and your stats.
//
// Each thing is a little card: its picture, its name, a few words of what it
// does or how much of it is left, and a button to put it on or take it off,
// hold it or put it away, or drink one. Tapping the card says all it does.
// Redrawn as what you have changes (N on the island, a potion drunk, the
// shop), keeping the pocket, the cards opened and where you were in it.
//
// See-through, the camera turned to you as in "Change me", so each thing put
// on or taken off shows on you (main.js sendGear).
import { COLLECTABLES } from './shared/blocks.js';
import { beatenOf, episodeOf, ticketsHeld } from './shared/isle-story.js';
import { AUTO_TOKEN, CLOTHES, GEAR, ownedWeapons, POTION, sellPrice, usesLeft, wearing, wornOutfit, wornWeapon } from './shared/shop.js';
import { SOUL_KEY, soulWeapon } from './shared/souls.js';
import { piecesHeld } from './ui-special.js';
import { forgeChip } from './ui-souls.js';
import { h } from './ui.js';

// tab: its name on the tab, short to fit six across a phone; name: over it
// under 🎒 All.
export const POCKETS = [
  { key: 'all', icon: '🎒', tab: 'All', name: 'All' },
  { key: 'weapons', icon: '🗡️', tab: 'Weapons', name: 'Weapons' },
  { key: 'gear', icon: '👟', tab: 'Gear', name: 'Shoes, skates, wings and gliders' },
  { key: 'clothes', icon: '👕', tab: 'Clothes', name: 'Clothes' },
  { key: 'items', icon: '🧪', tab: 'Items', name: 'Potions, keys and special bricks' },
  { key: 'basket', icon: '🧺', tab: 'Basket', name: 'Basket' },
];

// What each pocket says with nothing in it.
const EMPTY = {
  weapons: 'No weapons yet: the 🛒 shop has toy weapons to bop monsters with.',
  gear: 'No shoes, skates or wings yet: the 🛒 shop has them, to go faster.',
  clothes: 'No clothes yet: the 🛒 shop has capes, armor, dresses and more.',
  items: 'No potions or keys yet. HP potions are in the 🛒 shop, and chest keys come from quizzes on Adventure Isle.',
  basket: 'Your basket is empty: pick up fruit, shells and gems on an island!',
};

// How each kind of gear makes you faster, in a word.
const FASTER = { shoes: 'Run', wings: 'Fly', skates: 'Glide' };

// What clothes with a power do, in a few words (shop.js CLOTHES).
const POWER = { jump: 'Jump higher', armor: 'Bumps take half', fireproof: 'Lava never burns' };

const specOf = (id) => soulWeapon(`${SOUL_KEY}${id}`);

// Everything in the backpack, pocket by pocket, as cards to draw: item (what
// it is, kept as the card is drawn again), pic, name, facts (a few words),
// does (all of it), on (worn or in your hand: what the badge says), count,
// broken, wear ([left, of]) and act (its button).
function contents(ui, p) {
  const gear = p.data.gear;
  const button = (text, onclick, title) => h('button', { class: 'chip', type: 'button', onclick, title }, text);
  const tap = (text, change) =>
    button(text, () => {
      change();
      ui.sound.play('ui');
    });
  const out = { weapons: [], gear: [], clothes: [], items: [], basket: [] };
  // Soul weapons first, which no shop sells (ui-souls.js); then the toy ones.
  // Any can be the one in your hand; on the island, N flips through them too.
  // A broken one waits for the shop to fix it.
  const held = wornWeapon(gear);
  for (const id of gear.souls.held) {
    const w = specOf(id);
    const on = held?.id === id;
    out.weapons.push({
      item: `soul:${id}`,
      pic: ui.gearPic('weapon', w.key, w.icon),
      name: w.name,
      facts: [`⚔️ AP ${w.power}`, '✨ Never wears out'],
      does: `${w.does} Never wears out.`,
      on: on && '✋ In hand',
      act: on ? tap('🙌 Put away', () => p.wear('weapon', false)) : tap('✋ Hold it', () => p.pickSoul(id)),
    });
  }
  for (const w of ownedWeapons(gear)) {
    const on = held?.key === w.key;
    const left = usesLeft(gear, w);
    out.weapons.push({
      item: `weapon:${w.key}`,
      pic: ui.gearPic('weapon', w.key, w.icon),
      name: w.name,
      facts: [left ? `⚔️ AP ${w.power}` : '💔 Broken!'],
      does: left ? `${w.does} 💪 ${left} of ${w.uses} bops left.` : `${w.does} 💔 Broken! Fix it in the 🛒 shop.`,
      on: on && '✋ In hand',
      broken: !left,
      wear: [left, w.uses],
      act: !left ? button('🔧 Fix it', () => ui.shopDialog(), 'In the 🛒 shop') : on ? tap('🙌 Put away', () => p.wear('weapon', false)) : tap('✋ Hold it', () => p.pickWeapon(w.key)),
    });
  }
  for (const g of GEAR) {
    const level = gear[g.key];
    if (!level) continue;
    const owned = g.levels[level - 1];
    const on = wearing(gear, g.key) > 0;
    out.gear.push({
      item: `gear:${g.key}`,
      pic: ui.gearPic(g.key, owned.key, owned.icon),
      name: owned.name,
      facts: [owned.boost ? `${FASTER[g.key]} ${Math.round((owned.boost - 1) * 100)}% faster` : 'Jump twice to glide'],
      does: owned.does ?? `${g.name}: ${g.about}`,
      on: on && '✅ On',
      act: tap(on ? '🙌 Take off' : '👕 Put on', () => p.wear(g.key, !on)),
    });
  }
  for (const c of CLOTHES) {
    if (!gear.clothes.includes(c.key)) continue;
    const on = gear.outfit === c.key;
    out.clothes.push({
      item: `outfit:${c.key}`,
      pic: ui.gearPic('outfit', c.key, c.icon),
      name: c.name,
      facts: [c.power ? `✨ ${POWER[c.power]}` : 'Just for looks'],
      does: c.does,
      on: on && '✅ On',
      act: tap(on ? '🙌 Take off' : '👕 Put on', () => p.putOn(on ? '' : c.key)),
    });
  }
  // On the isle, the tickets you hold to its story's later episodes
  // (shared/isle-story.js): yours to keep, first in their pocket.
  if (p === ui.isle) {
    for (const n of ticketsHeld(p.data.stats)) {
      const ep = episodeOf(n);
      out.items.push({
        item: `ticket:${n}`,
        pic: ep.ticket.icon,
        name: ep.ticket.name,
        facts: [`For Episode ${n}`],
        does: `Your ticket to Episode ${n}, ${ep.title}: you got it for ${beatenOf(n - 1).ing} ${episodeOf(n - 1).villain} at the end of Episode ${n - 1}. Yours to keep!`,
      });
    }
  }
  if (p.data.potions > 0) {
    const game = ui.game?.world ? ui.game : null;
    out.items.push({
      item: 'potion',
      pic: POTION.icon,
      name: POTION.name,
      count: p.data.potions,
      facts: [game ? 'Fills your HP' : 'Drink one on an island'],
      does: POTION.does,
      act: game ? button('😋 Drink one', () => game.drink()) : null,
    });
  }
  // Keys for the isle's treasure chests (treasure.js).
  if (p.data.keys > 0) out.items.push({ item: 'keys', pic: '🔑', name: 'Chest Key', count: p.data.keys, facts: ['Opens a wooden chest'], does: 'Opens a wooden treasure chest on Adventure Isle.' });
  if (p.data.gkeys > 0) out.items.push({ item: 'gkeys', pic: '👑', name: 'Golden Key', count: p.data.gkeys, facts: ['Opens a golden chest'], does: 'Opens the golden chest on Adventure Isle, full of coins, with a diamond and a potion — and the first on each island has a part of a soul weapon in it!' });
  // For the isle to play itself (auto/pilot.js).
  if (p.data.autos > 0) out.items.push({ item: 'autos', pic: AUTO_TOKEN.icon, name: AUTO_TOKEN.name, count: p.data.autos, facts: ['Plays one stage'], does: AUTO_TOKEN.does });
  // Special bricks and dreamcatchers, to build with.
  out.items.push(...piecesHeld(ui, p));
  // The basket's treasures, as the island's basket shows them (ui.js
  // renderBasket), and what the shop gives for each.
  const basket = p.basket;
  for (const c of COLLECTABLES) {
    const n = basket[c.key] ?? 0;
    if (n <= 0) continue;
    const price = sellPrice(c.key);
    const use = c.crop ? 'plant one on farmland or grass, or give one to an animal' : c.sprout ? 'plant one, or give one to an animal' : 'put one down on an island';
    out.basket.push({
      item: `basket:${c.key}`,
      pic: ui.img(c.item, c.name),
      name: c.name,
      count: n,
      facts: [price ? `🪙 ${price} each` : ''],
      does: `${c.plural}: ${use}.${price ? ` The 🛒 shop gives 🪙 ${price} for each.` : ''}`,
    });
  }
  return out;
}

export function backpackDialog(ui) {
  const p = ui.profile;
  let onChange = null;
  // The pocket shown; the cards opened to say all they do; the card to point
  // out, once drawn (a slot of what you have on was tapped).
  let on = 'all';
  const open = new Set();
  let point = '';
  ui.openModal(
    (root) => {
      const isle = p === ui.isle;
      const slots = h('div', { class: 'worn-row', role: 'group', 'aria-label': 'What I have on' });
      const tabs = h('div', { class: 'tabs pocket-tabs', role: 'tablist', 'aria-label': 'Pockets' });
      const list = h('div', { class: 'pockets' });
      let stats = null;
      const pick = (key, item = '') => {
        on = key;
        point = item;
        ui.sound.play('ui');
        draw();
      };
      const card = (t) => {
        const el = h(
          'div',
          {
            class: `inv-item${t.on ? ' on' : ''}${t.broken ? ' broken' : ''}${open.has(t.item) ? ' open' : ''}`,
            'data-item': t.item,
            title: t.does,
            tabindex: '0',
            'aria-expanded': String(open.has(t.item)),
            onclick: (e) => {
              if (e.target.closest('button')) return;
              if (open.has(t.item)) open.delete(t.item);
              else open.add(t.item);
              el.classList.toggle('open', open.has(t.item));
              el.setAttribute('aria-expanded', String(open.has(t.item)));
            },
            onkeydown: (e) => {
              if ((e.key === 'Enter' || e.key === ' ') && e.target === el) {
                e.preventDefault();
                el.click();
              }
            },
          },
          t.on ? h('span', { class: 'inv-badge' }, t.on) : null,
          t.count ? h('span', { class: 'inv-count' }, `×${t.count}`) : null,
          h('span', { class: 'inv-pic' }, typeof t.pic === 'string' ? h('span', { class: 'emoji' }, t.pic) : t.pic),
          h('b', { class: 'inv-name' }, t.name),
          ...t.facts.filter(Boolean).map((f) => h('span', { class: 'inv-facts' }, f)),
          t.wear && !t.broken
            ? h(
                'span',
                { class: `inv-wear${t.wear[0] * 4 <= t.wear[1] ? ' low' : ''}`, role: 'meter', 'aria-label': 'Bops left', 'aria-valuemin': '0', 'aria-valuemax': String(t.wear[1]), 'aria-valuenow': String(t.wear[0]) },
                h('span', { class: 'inv-bar' }, h('i', { style: `width:${Math.round((100 * t.wear[0]) / t.wear[1])}%` })),
                `${t.wear[0]}/${t.wear[1]}`,
              )
            : null,
          h('p', { class: 'inv-does' }, t.does),
          t.act ? h('div', { class: 'inv-act' }, t.act) : null,
        );
        return el;
      };
      const draw = () => {
        const gear = p.data.gear;
        const fresh = ui.statsCard(stats?.stats);
        if (stats) stats.replaceWith(fresh);
        stats = fresh;
        const all = contents(ui, p);
        // What you have on, a slot for each place it goes.
        const held = wornWeapon(gear);
        const outfit = wornOutfit(gear);
        const feet = ['skates', 'shoes'].find((k) => wearing(gear, k) > 0);
        const wings = wearing(gear, 'wings') > 0;
        const level = (k) => GEAR.find((g) => g.key === k).levels[gear[k] - 1];
        const slot = (place, label, pocket, thing, none) =>
          h(
            'button',
            { class: `worn-slot${thing ? '' : ' empty'}`, type: 'button', 'data-slot': place, title: thing ? `${label}: ${thing.name}` : label, onclick: () => pick(pocket, thing?.item ?? '') },
            h('span', { class: 'worn-label' }, label),
            h('span', { class: 'worn-pic' }, thing ? thing.pic : h('span', { class: 'emoji' }, none[0])),
            h('b', {}, thing ? thing.name : none[1]),
          );
        slots.replaceChildren(
          slot('hand', '✋ Hand', 'weapons', held && { item: held.soul ? `soul:${held.id}` : `weapon:${held.key}`, pic: ui.gearPic('weapon', held.key, held.icon), name: held.name }, ['👊', 'Bare paws']),
          slot('clothes', '👕 Clothes', 'clothes', outfit && { item: `outfit:${outfit.key}`, pic: ui.gearPic('outfit', outfit.key, outfit.icon), name: outfit.name }, ['👕', 'T-shirt']),
          slot('feet', '👟 Feet', 'gear', feet && { item: `gear:${feet}`, pic: ui.gearPic(feet, level(feet).key, level(feet).icon), name: level(feet).name }, ['🦶', 'Bare feet']),
          slot('back', '🪶 Back', 'gear', wings && { item: 'gear:wings', pic: ui.gearPic('wings', level('wings').key, level('wings').icon), name: level('wings').name }, ['🪶', 'No wings']),
        );
        // A tab for each pocket, saying how much is in it.
        const counts = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.length]));
        counts.all = Object.values(counts).reduce((a, b) => a + b, 0);
        tabs.replaceChildren(
          ...POCKETS.map((k) =>
            h(
              'button',
              { class: `chip pocket-tab${k.key === on ? ' on' : ''}${counts[k.key] ? '' : ' empty'}`, type: 'button', role: 'tab', 'aria-selected': String(k.key === on), 'data-pocket': k.key, title: k.name, onclick: () => pick(k.key) },
              h('span', { class: 'emoji' }, k.icon),
              h('span', { class: 'pocket-name' }, k.tab),
              h('span', { class: 'pocket-count' }, String(counts[k.key])),
            ),
          ),
        );
        // The pocket picked, or all of them, each under its name.
        const grid = (items) => h('div', { class: 'inv-grid' }, ...items.map(card));
        const nameOf = (k) => (k.key === 'items' && isle ? (all.items.some((t) => t.item.startsWith('ticket:')) ? 'Tickets, potions and keys' : 'Potions and keys') : k.name);
        const bought = counts.all - counts.basket;
        if (on === 'all') {
          list.replaceChildren(
            ...(bought ? [] : [h('p', { class: 'muted shop-empty' }, 'Your backpack is empty. Sell treasures from your basket in the 🛒 shop, and buy shoes, wings, toy weapons, clothes and potions: they all go in here!')]),
            ...POCKETS.filter((k) => k.key !== 'all' && counts[k.key]).flatMap((k) => [
              h('h3', { class: 'inv-head', 'data-pocket': k.key }, h('span', {}, `${k.icon} ${nameOf(k)}`), h('span', { class: 'pocket-count' }, String(counts[k.key]))),
              grid(all[k.key]),
            ]),
          );
        } else {
          const k = POCKETS.find((x) => x.key === on);
          list.replaceChildren(
            h('h3', { class: 'inv-head', 'data-pocket': k.key }, h('span', {}, `${k.icon} ${nameOf(k)}`), h('span', { class: 'pocket-count' }, String(counts[k.key]))),
            counts[k.key] ? grid(all[k.key]) : h('p', { class: 'muted shop-empty' }, isle && k.key === 'weapons' ? `${EMPTY.weapons} And soul weapons are put together at the ⚒️ Soul Forge.` : !isle && k.key === 'items' ? `${EMPTY.items} No special bricks either: the shop has those too.` : EMPTY[k.key]),
          );
        }
        if (point) {
          const el = list.querySelector(`.inv-item[data-item="${point}"]`);
          point = '';
          if (el) {
            el.classList.add('pointed');
            el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          }
        }
      };
      draw();
      root.append(
        h(
          'div',
          { class: 'backpack' },
          h(
            'div',
            { class: 'dialog-head' },
            h('h2', {}, '🎒 Backpack'),
            h('button', { class: 'chip', type: 'button', onclick: () => ui.shopDialog() }, '🛒 Shop'),
            h('button', { class: 'chip', type: 'button', onclick: () => ui.collectionDialog() }, '🧸 Collection'),
            h('button', { class: 'chip', type: 'button', onclick: () => ui.fishDialog() }, '🐟 Fish'),
            forgeChip(ui) ?? '',
            isle ? null : h('button', { class: 'chip', type: 'button', onclick: () => ui.stockDialog() }, '📈 Stocks'),
          ),
          isle ? h('p', { class: 'muted' }, 'This is Adventure Isle’s backpack: what you got on the isle, apart from your things everywhere else.') : null,
          stats,
          slots,
          tabs,
          list,
        ),
      );
      onChange = draw;
      p.addEventListener('basket', onChange);
    },
    {
      seeThrough: true,
      pose: true,
      onClose: () => {
        p.removeEventListener('basket', onChange);
        ui.handlers.lookDone?.();
      },
    },
  );
  ui.handlers.lookOpen?.();
}
