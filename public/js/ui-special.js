// The special bricks and the dreamcatchers (shared/special.js) in the windows:
// how many you have of one, wherever it is shown; the 🛒 shop's shelf of
// bricks; the little window the 🧸 toy box opens for one you have none of,
// which sells it, or says who brings it; and those you have, in the 🎒
// backpack.
import { BLOCKS } from './shared/blocks.js';
import { aPiece, BRICKS, DREAMS, PIECE_MAX, pieceInfo, pieceOf, PIECES } from './shared/special.js';
import { h } from './ui.js';

const coins = (n) => `🪙 ${n.toLocaleString()}`;
const isCandy = (info) => BLOCKS[info.id].special === 'candy';
// How a picture of one is taken (Renderer.portrait).
export const pieceLook = (id) => ({ piece: id, turn: BLOCKS[id].special ? 0.62 : 0.3 });

// On its tile in the toy box: how many you have, or else what one costs.
export function pieceTag(ui, id) {
  const key = pieceOf(id);
  if (!key) return '';
  const [n, { price }] = [ui.profile.pieces(key), pieceInfo(key)];
  if (n) return h('small', { class: 'piece-count' }, `×${n}`);
  return h('small', price ? { class: 'toy-price' } : {}, price ? coins(price) : '🎅 From Santa');
}

// How many are left in the pocket of each that is in the hotbar.
export function countPieces(ui, bar) {
  for (const el of bar.querySelectorAll('[data-piece]')) {
    const n = ui.profile.pieces(el.dataset.piece);
    el.textContent = String(n);
    el.parentElement.classList.toggle('none', !n);
  }
}

// The buttons that sell one, or ten at once; then() is called after.
function buyButtons(ui, info, then) {
  const { id, key, name, price } = info;
  const p = ui.profile;
  return [1, 10].map((n) =>
    h(
      'button',
      {
        class: 'chip',
        type: 'button',
        disabled: p.data.coins < price * n || p.pieces(key) + n > PIECE_MAX,
        onclick: () => {
          if (!p.buyPiece(key, n)) {
            ui.sound.play('no');
            return;
          }
          ui.sound.play('fanfare');
          then(n, `You got ${n > 1 ? `ten ${name}s` : aPiece(info)}!`, id);
        },
      },
      `Buy ${n > 1 ? n : 'one'} (${coins(price * n)})`,
    ),
  );
}
const toGo = (p, price) => (p.data.coins < price ? h('span', { class: 'muted' }, `${(price - p.data.coins).toLocaleString()} more coins to go!`) : null);

// The shop's shelf of them.
export const SHELF_ABOUT = 'The real thing: solid gold, great cut jewels, and candy to take bites out of. Put one down and it is out of your pocket; pick it up again and it is back. 🎅 Santa brings one now and then — and dreamcatchers, which no shop sells.';
export function pieceCards(ui) {
  const p = ui.profile;
  return BRICKS.map((info) => {
    const n = p.pieces(info.key);
    return h(
      'div',
      { class: 'shop-card gear', 'data-piece-card': info.key },
      ui.img(info.id, info.name),
      h('b', {}, `${info.name}${n ? ` × ${n}` : ''}`),
      h('span', { class: 'muted' }, info.about),
      h('div', { class: 'shop-buttons' }, ...buyButtons(ui, info, (_, got) => ui.toast('✨', `${got} Build with ${n > 1 ? 'them' : 'it'} from the 🧸 toy box.`))),
      toGo(p, info.price),
    );
  });
}

// One you have none of, tapped in the toy box.
export function pieceDialog(ui, key) {
  const p = ui.profile;
  const info = pieceInfo(key);
  const draw = (root) => {
    root.append(
      h(
        'div',
        { class: `piece-card${info.price ? '' : ' dream'}` },
        ui.lookPic(null, { ...pieceLook(info.id), size: 320 }, ui.img(info.id, info.name)),
        h('h2', {}, info.name),
        h('p', {}, info.about),
        ...(info.price
          ? [
              h('span', { class: 'coins', 'aria-label': 'Your coins' }, coins(p.data.coins)),
              h(
                'div',
                { class: 'shop-buttons' },
                ...buyButtons(ui, info, (_, got, id) => {
                  ui.pickBlock(id);
                  ui.toast('✨', `${got} Tap to put ${isCandy(info) ? 'it down, then stand in front of it and take a bite' : 'it down'}!`);
                }),
              ),
              toGo(p, info.price),
              h('p', { class: 'muted' }, 'Yours to keep: put it down and it is out of your pocket, pick it up again and it is back.'),
            ]
          : [h('p', { class: 'muted' }, '🎅 No shop sells dreamcatchers. Santa Claus has them in his bag: be there when he comes by in December, and ask him for a present!')]),
        h('button', { class: 'chip', type: 'button', onclick: () => ui.toyBox() }, '🧸 Back to the toy box'),
      ),
    );
  };
  ui.openModal(draw, { narrow: true });
}

// Those in your pocket, as cards in the backpack (ui-backpack.js contents).
export function piecesHeld(ui, p) {
  const game = ui.game?.world && !ui.game.staysAsMade ? ui.game : null;
  return PIECES.filter(({ key }) => p.pieces(key)).map((info) => ({
    item: `piece:${info.key}`,
    pic: ui.img(info.id, info.name),
    name: info.name,
    count: p.pieces(info.key),
    facts: [DREAMS.includes(info) ? 'Hang it on a wall' : isCandy(info) ? 'Build with it, bite it' : 'Build with it'],
    does: info.about,
    act: game ? h('button', { class: 'chip', type: 'button', onclick: () => ui.pickBlock(info.id) }, '🧱 Put it down') : null,
  }));
}
