// The ☃️ Snow tool of a Real Snow Island on the screen (snow/play.js does the
// work): what there is to work snow with in the slots along the bottom, in
// the place of the blocks; how big each works; and the windows to choose a
// mould, a thing to stick on, or a colour from.
import { BIT_BY_KEY, BITS, DYES } from './shared/snow/index.js';
import { MOLD_BY_KEY, MOLDS } from './shared/snow/molds.js';
import { KIT } from './snow/kit.js';
import { h } from './ui.js';

// Those with something to choose, and what the button for it says.
const CHOICES = { mold: 'Choose a mould', stick: 'Choose something to stick on', dye: 'Choose a colour' };
// What clothes and buttons there are in (render/life/snow/bits.js CLOTHS).
const CLOTH_NAMES = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Pink'];
const CLOTH_COLOURS = ['#be2228', '#204c9e', '#267a4a', '#e2a022', '#7a3e98', '#e87096'];

const emoji = (icon) => h('span', { class: 'emoji' }, icon);
// The picture of something (render/life/snow/photo.js), or its emoji.
const pic = (ui, what, icon, size = 96) => ui.lookPic(null, { snow: what, size }, emoji(icon));

// What of each kind is chosen now: its picture's [which, more, colour], its
// name and its emoji.
function chosen(play, key) {
  if (key === 'mold') {
    if (play.mold === 'igloo') return { what: ['igloo'], name: 'Igloo', icon: '🛖' };
    const which = MOLD_BY_KEY[play.mold];
    return { what: ['mold', which], name: MOLDS[which].name, icon: '🪣' };
  }
  if (key === 'stick') {
    const kind = BIT_BY_KEY[play.bit];
    return { what: ['stick', kind, play.tints[play.bit] ?? 0], name: BITS[kind].name, icon: BITS[kind].icon };
  }
  return { what: ['dye', play.dye], name: DYES[play.dye].name, icon: '🎨' };
}

// The slots: hands, snowball, shovel…
export function snowSlots(ui, play) {
  return KIT.map((t, i) => {
    const on = CHOICES[t.key] ? chosen(play, t.key) : null;
    const name = on ? `${t.name}: ${on.name}` : t.name;
    return h(
      'button',
      { class: `slot${i === play.kit ? ' on' : ''}`, type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(i === play.kit), 'data-kit': t.key, onclick: () => pickKit(ui, i) },
      pic(ui, on?.what ?? [t.key], on?.icon ?? t.icon),
      h('span', { class: 'num' }, String((i + 1) % 10)),
    );
  });
}

// One is taken out. The one you have out already, or a first time: its
// window, if there is something to choose.
export function pickKit(ui, i) {
  const play = ui.game.snowPlay;
  const { key } = KIT[i];
  const again = play.kit === i;
  const opens = CHOICES[key] && (again || !ui.choseSnow?.has(key));
  ui.sound.play('ui');
  play.pick(i, opens);
  redraw(ui);
  if (opens) snowChooser(ui, key);
}

export function redraw(ui) {
  ui.buildHotbar();
  ui.buildToolOptions();
}

// Beside the toolbar: small, middling or big, and what is chosen.
export function snowOptions(ui, play) {
  const { key } = KIT[play.kit];
  const pill = (on, name, onclick, ...inside) => h('button', { class: `pill${on ? ' on' : ''}`, type: 'button', title: name, 'aria-label': name, onclick }, ...inside);
  const groups = [];
  if (key !== 'ball') {
    groups.push(
      h(
        'div',
        { class: 'opt-group', 'aria-label': 'Size' },
        ...['Small', 'Medium', 'Big'].map((name, i) =>
          pill(
            play.size === i,
            name,
            () => {
              play.size = i;
              play.keep();
              ui.sound.play('ui');
              ui.buildToolOptions();
            },
            h('span', { class: 'dot orb', style: `width:${11 + i * 5}px;height:${11 + i * 5}px` }),
          ),
        ),
      ),
    );
  }
  if (CHOICES[key]) {
    const { what, icon } = chosen(play, key);
    groups.push(h('div', { class: 'opt-group snowy' }, pill(false, CHOICES[key], () => snowChooser(ui, key), pic(ui, what, icon))));
  }
  if (key === 'hands') {
    groups.push(
      h(
        'div',
        { class: 'opt-group' },
        pill(false, 'Make a snow angel', () => {
          if (play.makeAngel()) ui.sound.play('ui');
        }, '👼'),
      ),
    );
  }
  return groups;
}

// The window to choose a mould, a thing or a colour from.
export function snowChooser(ui, key) {
  const play = ui.game?.snowPlay;
  if (!play) return;
  (ui.choseSnow ??= new Set()).add(key);
  const set = (more) => {
    Object.assign(play, more);
    play.keep();
    redraw(ui);
    ui.closeModal();
  };
  // (What it is for is told once the window is out of the way.)
  const onClose = () => ui.game?.snowPlay?.tell();
  const tile = (on, what, icon, name, onclick) => h('button', { class: `choice snowy${on ? ' on' : ''}`, type: 'button', onclick }, pic(ui, what, icon, 128), name);
  ui.openModal((root) => {
    if (key === 'mold') {
      root.append(
        h('h2', {}, '🪣 Moulds'),
        h('p', { class: 'muted' }, 'Packed full of snow, turned over and lifted off. Bricks go in line with those beside them, and on top of them.'),
        h(
          'div',
          { class: 'grid' },
          ...MOLDS.map((m, i) => tile(play.mold === m.key, ['mold', i], '🪣', m.name, () => set({ mold: m.key }))),
          tile(play.mold === 'igloo', ['igloo'], '🛖', 'Igloo', () => {
            play.said.add('mold');
            set({ mold: 'igloo' });
            ui.toast('🛖', `${ui.game.touch ? 'Press and hold' : 'Hold'} on the snow where it is to stand, and you build it brick by brick from inside. Let go to have a rest: it goes on from there.`);
          }),
        ),
      );
      return;
    }
    if (key === 'dye') {
      root.append(
        h('h2', {}, '🎨 Colours'),
        h('p', { class: 'muted' }, 'Coloured water to spray on what you have made. Plain water freezes: spray some on for ice.'),
        h('div', { class: 'grid' }, ...DYES.map((d, i) => tile(play.dye === i, ['dyed', i], '⚪', d.name, () => set({ dye: i })))),
      );
      return;
    }
    // (Clothes and buttons come in colours: one for all of them here.)
    let tint = play.tints[play.bit] ?? 0;
    const grid = h('div', { class: 'grid' });
    const row = h('div', { class: 'cloths', role: 'group', 'aria-label': 'Colour of clothes and buttons' });
    const draw = () => {
      grid.replaceChildren(
        ...BITS.map((b, i) => tile(play.bit === b.key, ['stick', i, b.colours ? tint % b.colours : 0], b.icon, b.name, () => set({ bit: b.key, tints: { ...play.tints, [b.key]: b.colours ? tint % b.colours : 0 } }))),
      );
      row.replaceChildren(
        'Clothes and buttons in',
        ...CLOTH_COLOURS.map((c, i) =>
          h('button', {
            class: `micro-swatch${tint === i ? ' on' : ''}`,
            type: 'button',
            title: CLOTH_NAMES[i],
            'aria-label': CLOTH_NAMES[i],
            style: `background:${c}`,
            onclick: () => {
              tint = i;
              ui.sound.play('ui');
              draw();
            },
          }),
        ),
      );
    };
    draw();
    root.append(h('h2', {}, '🥕 Things to stick on'), row, grid);
  }, { onClose });
}

// What there is to know of what the pointer is on (aim: game.js's of it, or
// null), or ''.
export function snowHint(g, aim) {
  const play = g.snowPlay;
  const tap = g.touch ? 'tap' : 'click';
  if (g.tool !== 'snow') return aim?.kind === 'snow' ? '☃️ Made of snow — take the Snow tool to work on it' : '';
  const key = KIT[play.kit].key;
  if (play.held && !play.held.big && play.throwing(aim) && !play.nigh) return `❄️ ${g.touch ? 'Tap' : 'Click'} to throw it there`;
  if (play.pointed === 'ball' && key === 'ball') return play.held ? '⛄ On top of this one?' : `⚪ Walk into it to roll it bigger — or ${tap} it to lift it`;
  if (play.pointed === 'bit' && key === 'stick') return `🥕 Drag to move it — ${tap} to take it off`;
  return '';
}
