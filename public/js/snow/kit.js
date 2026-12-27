// What there is to work snow with on a Real Snow Island (play.js), in the
// order of the slots along the bottom of the screen (keys 1 to 0), and what
// each says about itself.
export const KIT = [
  { key: 'hands', name: 'Hands', icon: '🧤', say: ['Hold on the snow: you scoop some up and press it on, handful by handful.', 'Press and hold on the snow: you scoop some up and press it on, handful by handful.'] },
  { key: 'ball', name: 'Snowball', icon: '⚪', say: ['Hold to squeeze a snowball. Click far off to throw it, close by to put it down — then walk into it to roll it bigger!', 'Hold to squeeze a snowball. Tap far off to throw it, close by to put it down — then walk into it to roll it bigger!'] },
  { key: 'shovel', name: 'Shovel', icon: '🥄', say: ['Hold to shovel snow into a heap, as high as you like.', 'Press and hold to shovel snow into a heap, as high as you like.'] },
  { key: 'dig', name: 'Dig', icon: '⛏️', say: ['Hold to dig into the snow: hollow out a big heap for a den!', 'Press and hold to dig into the snow: hollow out a big heap for a den!'] },
  { key: 'smooth', name: 'Smooth', icon: '🖐️', say: ['Rub over snow you have made to make it smooth and round.', 'Rub over snow you have made to make it smooth and round.'] },
  { key: 'pat', name: 'Pat flat', icon: '🏓', say: ['Pat snow flat: a table top, a wall, a slide.', 'Pat snow flat: a table top, a wall, a slide.'] },
  { key: 'carve', name: 'Carve', icon: '🔪', say: ['Draw on the snow to cut into it: a smile, letters, a window — or slice a piece right off.', 'Draw on the snow to cut into it: a smile, letters, a window — or slice a piece right off.'] },
  { key: 'mold', name: 'Moulds', icon: '🪣', say: ['Click on the snow to pack a mould full and turn it out there. Click the mould again for others, or an igloo!', 'Tap on the snow to pack a mould full and turn it out there. Tap the mould again for others, or an igloo!'] },
  { key: 'stick', name: 'Things', icon: '🥕', say: ['Stick things on: a carrot for a nose, coal for eyes, a hat. Drag one to move it, click it to take it off.', 'Stick things on: a carrot for a nose, coal for eyes, a hat. Drag one to move it, tap it to take it off.'] },
  { key: 'dye', name: 'Colour', icon: '🎨', say: ['Spray snow you have made with coloured water — or plain water, that freezes to ice!', 'Spray snow you have made with coloured water — or plain water, that freezes to ice!'] },
];
export const KIT_BY_KEY = Object.fromEntries(KIT.map((t, i) => [t.key, i]));

// How wide each works, small, middling and big, in 64ths of a block.
export const SIZES = {
  hands: [6, 10, 16],
  shovel: [70, 140, 260], // (thousandths of a block of snow, on the blade)
  dig: [11, 17, 26],
  smooth: [12, 18, 28],
  pat: [13, 20, 31],
  carve: [3, 5, 9],
  mold: [70, 100, 150], // (hundredths of its own size)
  stick: [70, 100, 145],
  dye: [8, 13, 22],
};
