// The window of Santa Claus's very special present (santa-special.js): what came
// out of it is waiting beside you, to be given a name, and to come along with
// you. With a pet already, whether it does is up to you: the one you do not take
// waits in 🐾 My pet. It opens by itself, once, as soon as nothing else is open;
// left before then (the page closed in the middle of it all), on an island of
// yours the next time.
import { DEER } from './santa-special.js';
import { h } from './ui.js';
import { GIFT_COINS } from './shared/santa.js';
import { petKind, randomPetName } from './shared/words.js';

// How long nothing else has to have been going on for it to open.
const QUIET_MS = 900;

// Each frame: whether one is waiting to be met, and it is a good time to.
export function reindeerNews(ui) {
  const g = ui.game;
  const { stats, pets } = ui.home.data;
  if (!(stats.reindeer > 0) || pets.reindeer || g.shared || g.watching) return;
  const show = g.santa.special;
  const now = performance.now();
  // (Nor in the middle of typing something, or while he is still talking.)
  if (!g.me || ui.modalOpen || g.dizzy || g.riding || (show && !show.waiting) || g.santa.said?.until > now || document.activeElement?.matches('input, textarea')) ui.quietSince = now;
  ui.quietSince ??= now + 2500;
  if (now - ui.quietSince < QUIET_MS) return;
  ui.quietSince = null;
  reindeerDialog(ui);
}

export function reindeerDialog(ui) {
  const p = ui.home;
  const show = ui.game.santa.special;
  const old = p.look.pet ?? null;
  const deer = { ...DEER, name: randomPetName(DEER.kind) };
  let along = !old;
  // Yours from now on, whatever you choose: as your pet, or among those you had.
  const keep = () => {
    if (!along) {
      p.update({ pets: { ...p.data.pets, reindeer: { coat: deer.coat, name: deer.name } } });
      return;
    }
    p.update({ look: { ...p.look, pet: { ...deer } } });
    ui.handlers.lookChanged?.();
  };
  keep();
  ui.openModal(
    (root) => {
      const yes = h('button', { class: 'big green', type: 'button', onclick: () => {
        if (!along) {
          along = true;
          keep();
        }
        ui.closeModal();
      } });
      const draw = () => yes.replaceChildren(old ? `✨ Come along, ${deer.name}!` : `💛 Hello, ${deer.name}!`);
      const naming = ui.petNaming(() => deer, () => {
        keep();
        draw();
      });
      naming.show();
      draw();
      root.append(
        h(
          'div',
          { class: 'gift-pet' },
          ui.lookPic({ shirt: p.look.shirt, pet: { kind: deer.kind, coat: deer.coat } }, { pet: true, turn: 0.5, size: 320 }, h('span', { class: 'emoji' }, petKind(DEER.kind).icon)),
          h('div', {}, h('h2', {}, 'A baby reindeer!'), h('p', {}, old ? 'Santa’s littlest reindeer wants to come with you. What will you call it?' : 'Santa’s littlest reindeer is yours now! It flies along with you, to every island. What will you call it?')),
        ),
        naming.row,
        old ? h('p', { class: 'muted gift-pet-more' }, 'One pet comes along at a time. Swap them whenever you like in 🐾 My pet.') : '',
        h('div', { class: 'gift-pet-buttons' }, yes, old ? h('button', { class: 'big blue', type: 'button', onclick: () => ui.closeModal() }, `${petKind(old.kind).icon} Stay with ${old.name}`) : ''),
      );
    },
    {
      narrow: true,
      seeThrough: true,
      onClose: () => {
        if (along) p.count('adopted', 1, { max: true });
        else {
          // (Friends hear that you stay as you are, and see it go too.)
          ui.handlers.lookChanged?.();
          show?.leave();
          ui.toast('🦌', `${deer.name} flies ahead, and waits for you in 🐾 My pet.`);
        }
        ui.toast('🪙', `There were ${GIFT_COINS} coins in the box, too!`);
      },
    },
  );
}
