// Every kind of block in the world, as data. The id is what the world stores
// (two bytes per cell, under BLOCK_IDS); everything else — how it looks, sounds, collides and
// lights up — hangs off the definition.
//
// kinds:
//   solid  an opaque cube you can stand on
//   glass  a see-through cube you can stand on
//   water  see-through, and you swim in it
//   lava   see-through and glowing, swum in as water is — but it burns
//          (a volcano island's own, worldgen.js; shared/room.js)
//   plant  drawn as crossed pictures, stands on a solid block (crops stand
//          on farmland, and are drawn crossed in a #)
//   item   a little collectable (fruit, vegetables, shells, star pieces,
//          jewels), drawn facing you
//   furniture  a little model of boxes inside its cell (shared/furniture.js),
//          most of them turned to face whoever put them down
//   tree   a real tree, not made of blocks: its foot is the block a model of
//          it grows from (render/katsura.js, drawn by render/mesher.js), and
//          the cells of its trunk just above are solid but not drawn, to
//          bump into. It lets the light through.

export const AIR = 0;
// How many ids there can be: every table indexed by a block's id is this long.
// The first 256 are all taken (one byte was all an island had before).
export const BLOCK_IDS = 1024;

const defs = [];
const byKey = {};

function def(id, key, props) {
  const d = {
    id,
    key,
    name: key,
    kind: 'solid',
    category: null,
    color: '#ffffff',
    tiles: null,
    studs: false,
    light: 0,
    sound: 'brick',
    under: 0,
    unbreakable: false,
    grows: null,
    collect: null,
    special: null,
    ...props,
  };
  // Two blocks on one id would quietly turn one into the other in every save.
  if (defs[id]) throw new Error(`block id ${id} is taken by ${defs[id].key}, wanted for ${key}`);
  if (typeof d.tiles === 'string') d.tiles = { top: d.tiles, side: d.tiles, bottom: d.tiles };
  else if (d.tiles) d.tiles = { top: d.tiles.top, side: d.tiles.side ?? d.tiles.top, bottom: d.tiles.bottom ?? d.tiles.top };
  d.solid = d.kind === 'solid' || d.kind === 'glass' || d.kind === 'tree' || (d.kind === 'furniture' && d.solid !== false);
  d.opaque = d.kind === 'solid';
  // (What can be painted with: a special brick is one at a time.)
  d.cube = (d.kind === 'solid' || d.kind === 'glass' || d.kind === 'water' || d.kind === 'lava') && !d.special;
  defs[id] = d;
  byKey[key] = d;
  return id;
}

def(0, 'air', { kind: 'air', name: 'Air', sound: 'soft' });
export const MAGIC_FLOOR = def(1, 'magic-floor', { name: 'Magic Floor', tiles: 'magic', unbreakable: true, sound: 'stone' });

// ---------------------------------------------------------------- nature
export const GRASS = def(2, 'grass', { name: 'Grass', category: 'nature', tiles: { top: 'grass-top', side: 'grass-side', bottom: 'dirt' }, studs: true, sound: 'grass', under: 3 });
export const DIRT = def(3, 'dirt', { name: 'Dirt', category: 'nature', tiles: 'dirt', studs: true, sound: 'dirt' });
export const SAND = def(4, 'sand', { name: 'Sand', category: 'nature', tiles: 'sand', studs: true, sound: 'sand' });
export const STONE = def(5, 'stone', { name: 'Stone', category: 'nature', tiles: 'stone', studs: true, sound: 'stone' });
export const SNOW = def(6, 'snow', { name: 'Snow', category: 'nature', tiles: { top: 'snow', side: 'snow-side', bottom: 'dirt' }, studs: true, sound: 'snow', under: 3 });
export const WOOD = def(7, 'wood', { name: 'Tree Trunk', category: 'nature', tiles: { top: 'wood-top', side: 'wood-side' }, sound: 'wood' });
export const LEAVES = def(8, 'leaves', { name: 'Leaves', category: 'nature', tiles: 'leaves', sound: 'leaves' });
export const PINE_LEAVES = def(9, 'pine-leaves', { name: 'Pine Leaves', category: 'nature', tiles: 'pine-leaves', sound: 'leaves' });
// A katsura tree's (Cercidiphyllum): its little round heart-shaped leaves,
// turned for autumn — gold all over, apricot and red in patches where the
// sun reaches, still a little green underneath (`autumn`: the colours
// render/mesher.js gives each corner) — and its grey-brown shaggy bark,
// bark all round, as the trunks lean and climb in steps.
export const KATSURA_LEAVES = def(46, 'katsura-leaves', { name: 'Katsura Leaves', category: 'nature', after: 48, tiles: 'katsura-leaves', sound: 'leaves', autumn: true });
export const KATSURA_WOOD = def(48, 'katsura-wood', { name: 'Katsura Trunk', category: 'nature', after: 9, tiles: 'katsura-bark', sound: 'wood' });
// A real katsura tree: the foot it grows from, a giant's (the stamp's), and
// the inside of a real tree's trunk above its foot (see `tree` above). The
// tiles are only for the map and an icon: none of them is drawn as a block.
export const KATSURA_TREE = def(49, 'katsura-tree', { name: 'Katsura Tree', kind: 'tree', model: 'katsura', tiles: 'katsura-leaves', sound: 'wood' });
export const KATSURA_GIANT = def(67, 'katsura-giant', { name: 'Giant Katsura Tree', kind: 'tree', model: 'katsura', giant: true, tiles: 'katsura-leaves', sound: 'wood' });
export const TREE_CORE = def(68, 'tree-core', { name: 'Tree Trunk', kind: 'tree', tiles: 'katsura-bark', sound: 'wood' });
export const WATER = def(10, 'water', { name: 'Water', kind: 'water', category: 'nature', tiles: 'water', sound: 'water' });
export const ICE = def(11, 'ice', { name: 'Ice', category: 'nature', tiles: 'ice', sound: 'glass' });
// Volcano rock, dark and dusty: the ground of a volcano island
// (worldgen.js), in and round the mountain's crater.
export const BASALT = def(28, 'basalt', { name: 'Basalt', category: 'nature', tiles: 'basalt', studs: true, sound: 'stone', under: 5 });
// Molten rock. You can swim in it as in water (physics.js), but it burns
// hard (room.js, LAVA_HP in monsters.js): a volcano island's sea, lakes and
// crater are made of it, and it glows in the dark.
export const LAVA = def(29, 'lava', { name: 'Lava', kind: 'lava', category: 'nature', tiles: 'lava', light: 12, sound: 'water' });
export const CLOUD = def(18, 'cloud', { name: 'Cloud', category: 'nature', tiles: 'cloud', sound: 'soft' });
// The glowing crystals of Adventure Isle's Crystal Caverns (isle-maps.js),
// purple and blue, lighting up the dark. The isle's own: not in the toy box.
export const CRYSTAL = def(422, 'crystal', { name: 'Glow Crystal', tiles: 'crystal', light: 11, sound: 'glass' });
export const CRYSTAL_BLUE = def(423, 'crystal-blue', { name: 'Blue Glow Crystal', tiles: 'crystal-blue', light: 11, sound: 'glass' });
export const SNOWY_LEAVES = def(24, 'snowy-leaves', { name: 'Snowy Leaves', category: 'nature', tiles: { top: 'snow', side: 'snowy-leaves', bottom: 'pine-leaves' }, sound: 'snow' });
// The grumpy monsters' ground, round their camps on Adventure Isle
// (shared/adventure.js): dark and gloomy until the camp is freed, when it
// turns back into the island's own grass, snow or frosting. Natural ground,
// not something to build with.
export const GLOOM = def(27, 'gloom', { name: 'Gloomy Ground', tiles: { top: 'gloom-top', side: 'gloom-side', bottom: 'dirt' }, studs: true, sound: 'grass', under: 3 });
// Grass the lawn mower has mown (riding.js mowCells): the same grass cut
// short, the pale stripe a mower leaves behind it. Natural ground like the
// grass it was — it is what the mower leaves, not something to build with —
// and mowing it again mows nothing.
export const MOWED = def(303, 'mowed-grass', { name: 'Mowed Grass', tiles: { top: 'mowed-top', side: 'mowed-side', bottom: 'dirt' }, studs: true, sound: 'grass', under: 3 });
// A desert's plants (worldgen.js): a cactus's ribbed green flesh, and the
// fronds of a palm tree's crown. A cactus is built of cactus blocks, a palm
// of a trunk of them with a crown of palm leaves (shared/stamps.js).
export const CACTUS = def(428, 'cactus', { name: 'Cactus', category: 'nature', tiles: { top: 'cactus-top', side: 'cactus' }, sound: 'plant' });
export const PALM_LEAVES = def(429, 'palm-leaves', { name: 'Palm Leaves', category: 'nature', after: 428, tiles: { top: 'palm-top', side: 'palm' }, sound: 'leaves' });

// ---------------------------------------------------------------- building
export const PLANKS = def(12, 'planks', { name: 'Planks', category: 'building', tiles: 'planks', studs: true, sound: 'wood' });
export const PEBBLES = def(13, 'pebbles', { name: 'Pebbles', category: 'building', tiles: 'pebbles', studs: true, sound: 'stone' });
export const BRICK_WALL = def(14, 'brick-wall', { name: 'Brick Wall', category: 'building', tiles: 'brick-wall', studs: true, sound: 'stone' });
// A racing island's track (race.js): smooth dark asphalt, to build roads
// and race tracks of your own with too.
export const RACE_TRACK = def(313, 'race-track', { name: 'Race Track', category: 'building', after: 14, tiles: 'asphalt', sound: 'stone' });
export const GLASS = def(15, 'glass', { name: 'Window Glass', kind: 'glass', category: 'building', tiles: 'glass', sound: 'glass' });
export const LAMP = def(16, 'lamp', { name: 'Lamp', category: 'building', tiles: 'lamp', light: 15, sound: 'glass' });
export const STAR_BLOCK = def(17, 'star-block', { name: 'Star Block', category: 'building', tiles: 'star-block', light: 13, sound: 'glass' });
export const HAY = def(26, 'hay', { name: 'Hay Bale', category: 'building', tiles: { top: 'hay-top', side: 'hay-side' }, sound: 'grass' });
// An elevator pad: stand on it and jump to glide up to the next pad above in
// the same column, or go down to the one below (shared/elevator.js).
export const ELEVATOR = def(91, 'elevator', { name: 'Elevator', category: 'building', tiles: { top: 'elevator-top', side: 'elevator' }, sound: 'stone' });
// A trampoline: land on it and you bounce back up, higher and higher while
// jump is held (shared/physics.js).
export const TRAMPOLINE = def(92, 'trampoline', { name: 'Trampoline', category: 'building', tiles: { top: 'trampoline-top', side: 'trampoline' }, sound: 'soft' });
// Rails lie flat on the ground, like a plant growing on it, for a mine cart
// to roll along: straight, round a corner, or up a step to the next rail
// (render/mesher.js works out which from the rails beside it, and draws a
// corner with the side tile). Every mine has a line of them.
export const RAIL = def(90, 'rail', { name: 'Rails', kind: 'plant', category: 'building', tiles: { top: 'rail', side: 'rail-curve' }, sound: 'stone' });
// Tent cloth: soft, with no studs, in the bright colours of a circus. The
// huge tent stamps are made of it, and anywhere under it is in a tent
// (shared/tents.js).
export const CLOTH_COLORS = [
  ['red', 'Red', '#e8453c'],
  ['orange', 'Orange', '#f59331'],
  ['yellow', 'Yellow', '#fcd535'],
  ['green', 'Green', '#35a852'],
  ['blue', 'Blue', '#3a73d8'],
  ['purple', 'Purple', '#8c5bd6'],
  ['pink', 'Pink', '#f47fb8'],
  ['white', 'White', '#f7f5ef'],
];
export const CLOTHS = CLOTH_COLORS.map(([key, name, color], i) => def(93 + i, `cloth-${key}`, { name: `${name} Tent Cloth`, category: 'building', color, tiles: 'cloth', sound: 'cloth' }));

// ---------------------------------------------------------------- home
// For inside a house: floors and wallpaper (plain blocks), and furniture.
export const CARPET_COLORS = [
  ['red', 'Red', '#d9534f'],
  ['blue', 'Blue', '#5b8fd9'],
  ['pink', 'Pink', '#f29bc4'],
  ['green', 'Green', '#6cbf6a'],
];
export const CARPETS = CARPET_COLORS.map(([key, name, color], i) => def(144 + i, `carpet-${key}`, { name: `${name} Carpet`, category: 'home', color, tiles: 'carpet', sound: 'cloth' }));
export const PARQUET = def(148, 'parquet', { name: 'Wood Floor', category: 'home', tiles: 'parquet', sound: 'wood' });
export const CHECKER_FLOOR = def(149, 'checker-floor', { name: 'Checked Tiles', category: 'home', tiles: 'checker', sound: 'stone' });
export const WALLPAPERS = [
  ['stripes', 'Striped Wallpaper'],
  ['flowers', 'Flower Wallpaper'],
  ['dots', 'Dotty Wallpaper'],
  ['stars', 'Starry Wallpaper'],
].map(([key, name], i) => def(150 + i, `wallpaper-${key}`, { name, category: 'home', tiles: `wallpaper-${key}`, sound: 'wood' }));

// Furniture: a little model in its cell (shared/furniture.js draws it from
// `model`). One that turns is four blocks in a row, one per way its front
// can face (`front`, numbered as RAIL_DIRS: 0 +x, 1 +z, 2 -x, 3 -z); only
// the first, facing -z, is in the toy box, and putting it down turns it to
// face you. `color` is its main colour, for the map. It is solid unless it
// says not, but never opaque: light and the view pass round it. With no
// four free in a row, `faces` gives the four ids of one that turns.
export const FURNITURE = [];
function furniture(id, key, { faces, ...props }) {
  const turns = props.turns !== false;
  faces ??= turns ? [id, id + 1, id + 2, id + 3] : [id];
  const ids = [];
  for (let k = 0; k < faces.length; k++) {
    ids.push(
      def(faces[k], k === 0 ? key : `${key}-${k}`, {
        kind: 'furniture',
        tiles: 'plain',
        model: key,
        turns,
        front: turns ? (3 + k) % 4 : 3,
        base: id,
        faces,
        ...props,
        // category: false keeps it out of the toy box.
        category: k === 0 && props.category !== false ? (props.category ?? 'home') : null,
      }),
    );
  }
  FURNITURE.push(...ids);
  return id;
}
export const CHAIR = furniture(101, 'chair', { name: 'Chair', color: '#c98a52', sound: 'wood' });
// A rocking chair (shared/seats.js): sit in it and it rocks gently back and
// forth on its curved rockers, carrying you with it (render/rocking-model.js).
export const ROCKING_CHAIR = furniture(271, 'rocking-chair', { name: 'Rocking Chair', color: '#8b5a3c', after: 101, sound: 'wood', real: 'rocking-chair' });
// A wheeled desk chair: sit in it and walk, and it rolls gently along the
// floor with you, the way you steer (game.js scootInSeat). After the rocking
// chair.
export const DESK_CHAIR = furniture(309, 'desk-chair', { name: 'Desk Chair', color: '#2f6fe4', after: 271, sound: 'wood' });
// A swing set (render/swing-model.js): two seats on chains under a wooden
// A-frame. Sit on one and you swing gently back and forth; tap jump in time
// as you swing forward and you pump higher, up to almost level with the top
// bar (game.js swingInSeat). After the desk chair.
export const SWING_SET = furniture(438, 'swing-set', { name: 'Swing Set', color: '#e8453c', after: 309, sound: 'wood', real: 'swing-set' });
export const SOFA = furniture(105, 'sofa', { name: 'Sofa', color: '#5b8fd9', sound: 'cloth' });
export const BED = furniture(109, 'bed', { name: 'Bed', color: '#f29bc4', sound: 'cloth' });
export const BOOKSHELF = furniture(113, 'bookshelf', { name: 'Bookshelf', color: '#a8703f', sound: 'wood' });
export const COUNTER = furniture(117, 'counter', { name: 'Kitchen Counter', color: '#f3efe6', sound: 'wood' });
export const STOVE = furniture(121, 'stove', { name: 'Stove', color: '#e7e9ec', sound: 'stone' });
export const FRIDGE = furniture(125, 'fridge', { name: 'Fridge', color: '#cfe7f5', sound: 'stone' });
// TVs (shared/tv.js): walk up, press Q and watch. Their screens glow.
export const TV = furniture(129, 'tv', { name: 'TV', color: '#3a3f4a', light: 5, sound: 'glass' });
export const RETRO_TV = furniture(216, 'retro-tv', { name: 'Retro TV', color: '#a8703f', after: 129, light: 5, sound: 'wood' });
// Hangs on a wall, like a picture.
export const WALL_TV = furniture(220, 'wall-tv', { name: 'Wall TV', color: '#2c2f36', after: 216, solid: false, wall: true, light: 5, sound: 'glass' });
// A broadcast station (shared/station.js): a TV camera on a tripod. Walk
// up, press Q and go live: your camera and microphone on every TV on the island.
export const BROADCAST_STATION = furniture(224, 'broadcast-station', { name: 'Broadcast Station', color: '#4a4f5a', after: 220, sound: 'stone' });
// School things (shared/school.js): a school desk with its chair, to sit
// at, and a chalkboard that hangs on the wall (side by side, one long one):
// walk up to it and press Q for a class. After the broadcast station.
export const SCHOOL_DESK = furniture(228, 'school-desk', { name: 'School Desk', color: '#d9a066', after: 224, sound: 'wood' });
export const CHALKBOARD = furniture(232, 'chalkboard', { name: 'Chalkboard', color: '#2f5d46', after: 228, solid: false, wall: true, sound: 'wood' });
// A drawing board (shared/drawing.js), a whiteboard on a stand: walk up,
// press Q and draw on it, with friends too. After the chalkboard.
export const DRAWING_BOARD = furniture(236, 'drawing-board', { name: 'Drawing Board', color: '#f7f5ef', after: 232, sound: 'wood' });
// A study desk for doing homework at home: drawers, a shelf of books, a
// desk lamp that lights up and a chair to sit at, like the school desk's.
// The last four free ids, none of them in a row. After the drawing board.
export const STUDY_DESK = furniture(69, 'study-desk', { name: 'Study Desk', color: '#c98a52', after: 236, faces: [69, 78, 79, 255], light: 8, sound: 'wood' });
// A Go board (shared/go.js), a thick wooden board on four short feet: walk
// up, press Q and play Go on it, with a friend or the AI friend. The first
// id past one byte. After the study desk.
export const GO_BOARD = furniture(256, 'go-board', { name: 'Go Board', color: '#e2b866', after: 69, turns: false, sound: 'wood' });
// A desk computer: a screen on a stand glowing with code, a keyboard and
// a mouse, as CTB's workers have on their desks. After the Go board.
export const COMPUTER = furniture(257, 'computer', { name: 'Computer', color: '#2c2f36', after: 256, light: 5, sound: 'glass' });
// A robot kit (shared/robokit.js): a box of programmable robot parts, the
// robot built from them standing on a little play mat in front. Walk up,
// press Q, build a robot, program it and run it. It stands on a table too,
// like the computer. After the computer.
export const ROBOT_KIT = furniture(379, 'robot-kit', { name: 'Robot Kit', color: '#ffcf1f', after: 257, sound: 'stone' });
// The stock market (shared/stocks.js), all drawn as real models
// (render/stock-model.js). A Stock Terminal, a kiosk with today's prices on its
// screen: walk up, press Q and buy and sell shares. A Stock Ticker that hangs
// on a wall, the prices scrolling along it and on along the next one beside
// it. And the market's two statues: a Golden Bull and a Bronze Bear. After the
// robot kit.
export const STOCK_TERMINAL = furniture(406, 'stock-terminal', { name: 'Stock Terminal', color: '#2b3a55', after: 379, light: 6, sound: 'glass', real: 'stock-terminal' });
export const STOCK_TICKER = furniture(410, 'stock-ticker', { name: 'Stock Ticker', color: '#1c2230', after: 406, solid: false, wall: true, light: 6, sound: 'glass', real: 'stock-ticker' });
export const BULL_STATUE = furniture(414, 'bull-statue', { name: 'Golden Bull', color: '#e0b04c', after: 410, sound: 'stone', real: 'bull-statue' });
export const BEAR_STATUE = furniture(418, 'bear-statue', { name: 'Bronze Bear', color: '#8f5a34', after: 414, sound: 'stone', real: 'bear-statue' });
// A dish (shared/dish.js): a plate to set food from your basket on, up to
// three pieces, for everyone to see and take from. After the bear statue.
export const DISH = furniture(424, 'dish', { name: 'Dish', color: '#f7f5ef', after: 418, sound: 'glass' });
export const FIREPLACE = furniture(133, 'fireplace', { name: 'Fireplace', color: '#b55d45', light: 12, sound: 'stone' });
// Hangs on a wall: put it against one and it faces out from it.
export const PICTURE = furniture(137, 'picture', { name: 'Picture', color: '#f5c542', solid: false, wall: true, sound: 'wood' });
// A picture frame (shared/drawing.js): hangs on the wall like the picture,
// with one of your own drawings in it. Walk up, press Q and pick one from
// your gallery to hang. After the picture.
export const PICTURE_FRAME = furniture(305, 'picture-frame', { name: 'Picture Frame', color: '#c98a52', after: 137, solid: false, wall: true, sound: 'wood' });
export const TABLE = furniture(141, 'table', { name: 'Table', color: '#c98a52', turns: false, sound: 'wood' });
export const FLOOR_LAMP = furniture(142, 'floor-lamp', { name: 'Floor Lamp', color: '#fbe7a1', turns: false, light: 14, sound: 'glass' });
export const POTTED_PLANT = furniture(143, 'potted-plant', { name: 'Potted Plant', color: '#4caf50', turns: false, sound: 'plant' });
// Fans, their blades going round: an Electric Fan on a stand, its head
// sweeping from side to side, and a Ceiling Fan with a light under it, to
// put up against a ceiling (you walk under it). Both `real`, drawn as real
// models (render/fan-model.js). After the potted plant.
export const ELECTRIC_FAN = furniture(244, 'electric-fan', { name: 'Electric Fan', color: '#7fd8c4', after: 143, sound: 'stone', real: 'electric-fan' });
export const CEILING_FAN = furniture(248, 'ceiling-fan', { name: 'Ceiling Fan', color: '#b9784a', after: 244, turns: false, solid: false, light: 12, sound: 'wood', real: 'ceiling-fan' });
// Fish tanks, their fish swimming round: a Fish Tank on a wooden cabinet,
// with a castle, water plants and bubbles in it and a lamp in its lid, and
// a round Fish Bowl of goldfish on a stand. Both `real`, drawn as real
// models (render/fishtank-model.js). After the fans.
export const FISH_TANK = furniture(249, 'fish-tank', { name: 'Fish Tank', color: '#5fc4f0', after: 248, turns: false, light: 7, sound: 'glass', real: 'fish-tank' });
export const FISH_BOWL = furniture(250, 'fish-bowl', { name: 'Fish Bowl', color: '#ff8a2a', after: 249, turns: false, sound: 'glass', real: 'fish-bowl' });
// Clocks, their hands telling the island's time of day: a Cuckoo Clock that
// hangs on a wall, its pendulum swinging and a bird popping out on the
// hour, and a Tower Clock, a stone block with a lit face on each side for
// the top of a clock tower (77 is a gap never used). Both `real`, drawn as
// real models (render/clock-model.js). After the fish tanks.
export const CUCKOO_CLOCK = furniture(251, 'cuckoo-clock', { name: 'Cuckoo Clock', color: '#9a6238', after: 250, solid: false, wall: true, sound: 'wood', real: 'cuckoo-clock' });
export const TOWER_CLOCK = furniture(77, 'tower-clock', { name: 'Tower Clock', color: '#eadcc0', after: 251, turns: false, light: 6, sound: 'stone', real: 'tower-clock' });
// A little table set for tea: a cloth, a teapot, cups and a plate of cookies
// (shared/furniture.js). Pull chairs up to it and sit down to tea together.
export const TEA_TABLE = furniture(154, 'tea-table', { name: 'Tea Table', color: '#f29bc4', sound: 'wood' });
// A pet's bed, a round basket with a soft cushion in it (shared/pets.js):
// at night your pet walks to the nearest one and curls up in it. Not solid,
// so a pet can get into it and you can step over it. After the tea table.
export const PET_BED = furniture(262, 'pet-bed', { name: 'Pet Bed', color: '#f7b6cf', after: 154, solid: false, sound: 'cloth' });
// A hot tub to soak in (shared/seats.js): a round wooden tub of steaming
// water, its glow lighting the room at night. Press Q beside it to slip in up
// to your shoulders, and two or more friends soaking together show hearts
// over it, like a tea party. After the pet bed.
export const HOT_TUB = furniture(266, 'hot-tub', { name: 'Hot Tub', color: '#8b5a3c', after: 262, light: 8, sound: 'water' });
// Arcade machines, each running a mini-game everyone at it plays together
// (shared/arcade.js): walk up and press Q to play. Their screens glow and
// light the room a little.
export const ARCADE_BLOB = furniture(158, 'arcade-blob', { name: 'Bop-a-Blob Machine', color: '#8c5bd6', light: 7, sound: 'stone' });
export const ARCADE_PAIRS = furniture(162, 'arcade-pairs', { name: 'Picture Pairs Machine', color: '#2fc1b3', light: 7, sound: 'stone' });
export const ARCADE_STICKS = furniture(837, 'arcade-sticks', { name: 'Catching Sticks Machine', color: '#2b2c33', after: 162, light: 7, sound: 'stone' });
// A gashapon, a capsule toy machine (shared/gashapon.js): walk up, press Q
// and turn its handle for a capsule toy. Beside the arcade machines. It is
// `real`: drawn as a real model (render/gashapon-model.js), not its boxes,
// which only make its picture in the toy box.
export const GASHAPON = furniture(204, 'gashapon', { name: 'Gashapon Machine', color: '#e8453c', after: 837, sound: 'stone', real: 'gashapon' });
// The Monster Gashapon: a gashapon of monster figures that turns up on its
// own now and then on Adventure Isle and goes again (adventure.js). Only
// the island puts it down or takes it away (`islandOnly`: nobody picks it
// up or builds over it), and it is not in the toy box.
export const MONSTER_GASHAPON = furniture(240, 'monster-gashapon', { name: 'Monster Gashapon', color: '#5b2a86', category: false, light: 8, sound: 'stone', real: 'monster-gashapon', islandOnly: true });
// Pianos (shared/piano.js): walk up, press Q and play. After the gashapon.
export const PIANO = furniture(208, 'piano', { name: 'Piano', color: '#3b2a24', after: 204, sound: 'wood' });
export const GRAND_PIANO = furniture(212, 'grand-piano', { name: 'Grand Piano', color: '#23252b', after: 208, sound: 'wood' });
// A birthday party (shared/party.js), all drawn as real models
// (render/party-model.js), last in the tab. A Party Table, its cloth joining
// up with the one beside it and its places laid for the party; a Birthday
// Cake, on a table or anywhere, its candles to sing to and blow out and its
// slices to eat; a Present to open; a bunch of Balloons on their strings, to
// walk through, or to pop; and a Birthday Banner that hangs on a wall, piece
// by piece along it spelling HAPPY BIRTHDAY in flags. And wallpaper to go with
// them, after the others.
export const PARTY_WALLPAPER = def(405, 'wallpaper-party', { name: 'Confetti Wallpaper', category: 'home', after: 153, tiles: 'wallpaper-party', sound: 'wood' });
export const PARTY_TABLE = furniture(397, 'party-table', { name: 'Party Table', color: '#f7a8c9', turns: false, sound: 'cloth', real: 'party-table' });
export const BIRTHDAY_CAKE = furniture(398, 'birthday-cake', { name: 'Birthday Cake', color: '#f7a8c9', turns: false, light: 6, sound: 'candy', real: 'birthday-cake' });
export const PRESENT = furniture(399, 'present', { name: 'Present', color: '#ef5b6b', turns: false, sound: 'cloth', real: 'present' });
export const BALLOONS = furniture(400, 'balloons', { name: 'Balloons', color: '#ef6fb0', turns: false, solid: false, sound: 'soft', real: 'balloons' });
export const PARTY_BANNER = furniture(401, 'party-banner', { name: 'Birthday Banner', color: '#ee5fa7', solid: false, wall: true, sound: 'cloth', real: 'party-banner' });

// Dreamcatchers (shared/special.js): a hoop with a web woven in it, beads and
// feathers hanging from it, to hang on a wall, each of its own kind. They come
// from nobody but Santa, and each is there once, as a special brick is. The
// Ojibwe people of North America made the first ones, to hang over a child's
// bed: the web catches the bad dreams, and the good ones slip through down the
// feathers. All `real`, drawn as real models (render/dream-model.js). Last in
// the tab.
export const DREAMCATCHERS = [
  ['moon', 'Moon and Star Dreamcatcher', '#5566c8'],
  ['rainbow', 'Rainbow Dreamcatcher', '#f0803c'],
  ['snow', 'Snowflake Dreamcatcher', '#dff0fb'],
  ['sunset', 'Sunset Dreamcatcher', '#e8683a'],
  ['forest', 'Forest Dreamcatcher', '#5f8f4a'],
  ['ocean', 'Ocean Dreamcatcher', '#2f9fb4'],
  ['heart', 'Heart Dreamcatcher', '#e06a92'],
  ['gold', 'Golden Dreamcatcher', '#dfae45'],
].map(([key, name, color], i) => furniture(561 + i * 4, `dreamcatcher-${key}`, { name, color, solid: false, wall: true, sound: 'cloth', real: 'dreamcatcher' }));

// ---------------------------------------------------------------- candy
export const FROSTING = def(19, 'frosting', { name: 'Frosting', category: 'candy', tiles: { top: 'frosting', side: 'frosting-side', bottom: 'cookie' }, studs: true, sound: 'candy', under: 20 });
export const COOKIE = def(20, 'cookie', { name: 'Cookie', category: 'candy', tiles: 'cookie', studs: true, sound: 'candy' });
export const CANDY_CANE = def(21, 'candy-cane', { name: 'Candy Cane', category: 'candy', tiles: 'candy-cane', studs: true, sound: 'candy' });
export const CHOCOLATE = def(22, 'chocolate', { name: 'Chocolate', category: 'candy', tiles: 'chocolate', studs: true, sound: 'candy' });
export const GUMMY = def(23, 'gummy', { name: 'Gummy', category: 'candy', tiles: 'gummy', sound: 'candy' });
export const COTTON_CANDY = def(25, 'cotton-candy', { name: 'Cotton Candy', category: 'candy', tiles: 'cotton-candy', sound: 'soft' });
// Real sweets (shared/sweets.js), made to look as the real things do
// (render/sweets) and not of boxes, last in the tab: put one on a table, or
// anywhere, and eat it a piece at a time. The round ones look the same from
// every side, and take one id; the rest turn to face whoever puts them down.
const sweet = (id, key, name, color, turns = true) => furniture(id, key, { name, color, turns, category: 'candy', sound: 'candy', real: key });
export const DONUTS = sweet(494, 'donuts', 'Donuts', '#f29ac0', false);
export const CUPCAKES = sweet(495, 'cupcakes', 'Cupcakes', '#f7b7d0', false);
export const MACARONS = sweet(496, 'macarons', 'Macarons', '#b9dca4', false);
export const COOKIES = sweet(497, 'cookies', 'Cookies & Milk', '#c98f52');
export const SHORTCAKE = sweet(501, 'shortcake', 'Strawberry Cake', '#fbf0ea');
export const CHOCOLATE_CAKE = sweet(505, 'chocolate-cake', 'Chocolate Cake', '#4e2c1e');
export const PANCAKES = sweet(509, 'pancakes', 'Pancakes', '#d99a4e', false);
export const GINGERBREAD_HOUSE = sweet(510, 'gingerbread-house', 'Gingerbread House', '#9c5a2b');
export const CHOCOLATES = sweet(514, 'chocolates', 'Box of Chocolates', '#6b3a26');
export const LOLLIPOPS = sweet(518, 'lollipops', 'Lollipops', '#f58fc0');
export const CANDY_JAR = sweet(522, 'candy-jar', 'Candy Jar', '#f0708f');
export const GUMMY_BEARS = sweet(526, 'gummy-bears', 'Gummy Bears', '#f0572e');
export const TANGHULU = sweet(530, 'tanghulu', 'Tanghulu', '#e0434a');
export const CANDY_CANES = sweet(534, 'candy-canes', 'Candy Canes', '#e2545c');
export const ICE_CREAM = sweet(538, 'ice-cream', 'Ice Cream Cones', '#a5e0cf');
export const PARFAITS = sweet(542, 'parfaits', 'Parfaits', '#f7c3cf');
export const PUDDING = sweet(546, 'pudding', 'Caramel Pudding', '#eebf5a', false);
export const BINGSU = sweet(547, 'bingsu', 'Bingsu', '#e6f1f6', false);
export const CHOCOLATE_FOUNTAIN = sweet(548, 'chocolate-fountain', 'Chocolate Fountain', '#5a3423', false);
export const SWEETS = [DONUTS, CUPCAKES, MACARONS, COOKIES, SHORTCAKE, CHOCOLATE_CAKE, PANCAKES, GINGERBREAD_HOUSE, CHOCOLATES, LOLLIPOPS, CANDY_JAR, GUMMY_BEARS, TANGHULU, CANDY_CANES, ICE_CREAM, PARFAITS, PUDDING, BINGSU, CHOCOLATE_FOUNTAIN];

// ---------------------------------------------------------------- food and kitchen
// Real food and drink, and things for a kitchen (shared/food.js), made to look
// as the real things do (render/food), as the sweets are, in tabs of their own:
// put them on a table, a kitchen counter or a stove, or anywhere. The food is
// eaten a piece at a time. The ones that look the same from every side take one
// id; the rest turn to face whoever puts them down.
const realThing = (category, usual) => ([id, key, name, color, turns = true, sound = usual]) => furniture(id, key, { name, color, turns, category, sound, real: key });
export const REAL_FRUITS = [
  [593, 'apples', 'Apples', '#b3202a', false],
  [594, 'bananas', 'Bananas', '#f2c833'],
  [598, 'oranges', 'Oranges', '#ee8420'],
  [602, 'grapes', 'Grapes', '#6b3f86', false],
  [603, 'strawberries', 'Strawberries', '#d8283a', false],
  [604, 'watermelon-slices', 'Watermelon Slices', '#e4434f'],
  [608, 'pineapple', 'Pineapple', '#d9a22e'],
  [612, 'peaches', 'Peaches', '#f0a074', false],
  [613, 'cherries', 'Bowl of Cherries', '#a3132b', false],
  [614, 'lemons', 'Lemons', '#f3d430', false],
  [615, 'kiwis', 'Kiwis', '#86b93a'],
  [619, 'blueberries', 'Blueberries', '#44538f', false],
  [620, 'mangoes', 'Mangoes', '#f2a531'],
  [624, 'dragon-fruit', 'Dragon Fruit', '#d6337a'],
].map(realThing('food', 'plant'));
export const REAL_VEGETABLES = [
  [628, 'carrots', 'Carrots', '#ea7a24'],
  [632, 'tomatoes', 'Tomatoes', '#d8362a', false],
  [633, 'broccoli', 'Broccoli', '#4d7f35'],
  [637, 'corn-cobs', 'Corn on the Cob', '#efc33c'],
  [641, 'potatoes', 'Potatoes', '#b98f55'],
  [645, 'onions', 'Onions', '#c98a3f'],
  [649, 'cucumbers', 'Cucumbers', '#4f8a3a'],
  [653, 'eggplants', 'Eggplants', '#46294f'],
  [657, 'bell-peppers', 'Bell Peppers', '#dc3a2c'],
  [661, 'cabbage', 'Cabbage', '#a5c76b'],
  [665, 'mushrooms', 'Mushrooms', '#d9c6a8', false],
  [666, 'pea-pods', 'Pea Pods', '#74ab3e'],
  [670, 'radishes', 'Radishes', '#c22a55', false],
].map(realThing('food', 'plant'));
export const REAL_DISHES = [
  [671, 'pizza', 'Pizza', '#e0a04a', false],
  [672, 'burger', 'Burger & Fries', '#c17a35'],
  [676, 'steak', 'Steak', '#7a4228'],
  [680, 'fried-chicken', 'Fried Chicken', '#bd7a34'],
  [684, 'breakfast', 'Big Breakfast', '#f0c24a'],
  [688, 'salad', 'Salad', '#7fae45', false],
  [689, 'sandwiches', 'Sandwiches', '#dcb77a'],
  [693, 'tacos', 'Tacos', '#dea648'],
  [697, 'sushi', 'Sushi', '#ee8458'],
  [701, 'bibimbap', 'Bibimbap', '#e2762c', false],
  [702, 'gimbap', 'Gimbap', '#33472f'],
  [706, 'tteokbokki', 'Tteokbokki', '#d2371c', false],
  [707, 'ramen', 'Ramen', '#dd9a48'],
  [711, 'curry-rice', 'Curry Rice', '#b06a22'],
  [715, 'dumplings', 'Dumplings', '#e9dcc3', false],
  [716, 'spaghetti', 'Spaghetti', '#c33a1e', false],
].map(realThing('food', 'glass'));
export const REAL_DRINKS = [
  [717, 'orange-juice', 'Orange Juice', '#f39a24'],
  [721, 'lemonade', 'Lemonade', '#f2e27c'],
  [725, 'cola', 'Cola', '#4a2417'],
  [729, 'milk', 'Milk', '#f4f1ea'],
  [733, 'smoothies', 'Smoothies', '#e8627e'],
  [737, 'bubble-tea', 'Bubble Tea', '#c79b6e', false],
  [738, 'hot-chocolate', 'Hot Chocolate', '#6d4128'],
  [742, 'tea-set', 'Tea Set', '#dfe5ee'],
  [746, 'fruit-punch', 'Fruit Punch', '#dd3b4a'],
  [750, 'coconut-drink', 'Coconut Drink', '#7da945', false],
].map(realThing('food', 'glass'));
export const KITCHEN_TOOLS = [
  [751, 'frying-pan', 'Frying Pan', '#33363a'],
  [755, 'cooking-pot', 'Cooking Pot', '#3f8f93'],
  [759, 'kettle', 'Kettle', '#b4b8bb'],
  [763, 'mixing-bowl', 'Mixing Bowl', '#c2c6ca'],
  [767, 'cutting-board', 'Cutting Board', '#c99a62', true, 'wood'],
  [771, 'knife-block', 'Knife Block', '#8a5a35', true, 'wood'],
  [775, 'grater', 'Grater', '#b9bcbf'],
  [779, 'utensils', 'Cooking Utensils', '#d6cbb2', false, 'wood'],
  [780, 'rolling-pin', 'Rolling Pin', '#d2a56c', true, 'wood'],
  [784, 'colander', 'Colander', '#e9e6de', false],
  [785, 'measuring-cups', 'Measuring Cups', '#d9e2e8'],
  [789, 'kitchen-scale', 'Kitchen Scale', '#8fc3b4'],
  [793, 'mortar', 'Mortar & Pestle', '#8d8b86', false, 'stone'],
  [794, 'salt-and-pepper', 'Salt & Pepper', '#7a4d2c', false, 'wood'],
  [795, 'spice-rack', 'Spice Rack', '#a87343', true, 'wood'],
  [799, 'plates', 'Plates & Bowls', '#e9e6de', false],
  [800, 'place-setting', 'Place Setting', '#9fb1ae'],
  [804, 'toaster', 'Toaster', '#c9ccd0', true, 'stone'],
  [808, 'blender', 'Blender', '#d2d8dc'],
  [812, 'stand-mixer', 'Stand Mixer', '#c8493f', true, 'stone'],
  [816, 'rice-cooker', 'Rice Cooker', '#eceae4', true, 'stone'],
  [820, 'microwave', 'Microwave', '#3b3e43', true, 'stone'],
].map(realThing('kitchen', 'glass'));
export const REAL_FOODS = [...REAL_FRUITS, ...REAL_VEGETABLES, ...REAL_DISHES, ...REAL_DRINKS];

// ---------------------------------------------------------------- toy bricks
export const BRICK_COLORS = [
  ['red', 'Red', '#e8453c'],
  ['orange', 'Orange', '#f59331'],
  ['yellow', 'Yellow', '#fcd535'],
  ['lime', 'Lime', '#9bd44a'],
  ['green', 'Green', '#35a852'],
  ['teal', 'Teal', '#2fc1b3'],
  ['sky', 'Sky Blue', '#62c4f5'],
  ['blue', 'Blue', '#3a73d8'],
  ['purple', 'Purple', '#8c5bd6'],
  ['lavender', 'Lavender', '#c3a9f2'],
  ['pink', 'Pink', '#f47fb8'],
  ['white', 'White', '#f7f5ef'],
  ['gray', 'Gray', '#a3a7ad'],
  ['charcoal', 'Charcoal', '#4a4e57'],
  ['brown', 'Brown', '#8b5a3c'],
  ['tan', 'Tan', '#e2c393'],
];
export const TOY_BRICKS = BRICK_COLORS.map(([key, name, color], i) =>
  def(30 + i, `brick-${key}`, { name: `${name} Brick`, category: 'bricks', color, tiles: 'toy', studs: true, sound: 'brick' }),
);
// (The special bricks, of gold, of jewels and of candy, come after them:
// below, with the jewels.)

// A block of micro bricks (shared/micro.js): tiny bricks, eight to a side,
// for details. What is in it is the world's (world.micro), put there by the
// 🔬 Micro tool, never from the toy box. Solid as furniture is, never opaque.
export const MICRO = def(449, 'micro', { name: 'Micro Bricks', kind: 'furniture', color: '#f47fb8', tiles: 'plain', sound: 'brick' });

// ---------------------------------------------------------------- plants
export const TULIP = def(50, 'tulip', { name: 'Tulip', kind: 'plant', category: 'plants', tiles: 'tulip', sound: 'plant' });
export const DAISY = def(51, 'daisy', { name: 'Daisy', kind: 'plant', category: 'plants', tiles: 'daisy', sound: 'plant' });
export const BLUEBELL = def(52, 'bluebell', { name: 'Bluebell', kind: 'plant', category: 'plants', tiles: 'bluebell', sound: 'plant' });
export const COSMOS = def(53, 'cosmos', { name: 'Pink Flower', kind: 'plant', category: 'plants', tiles: 'cosmos', sound: 'plant' });
export const SUNFLOWER = def(54, 'sunflower', { name: 'Sunflower', kind: 'plant', category: 'plants', tiles: 'sunflower', sound: 'plant' });
export const TALL_GRASS = def(55, 'tall-grass', { name: 'Tall Grass', kind: 'plant', category: 'plants', tiles: 'tall-grass', sound: 'plant' });
export const MUSHROOM = def(56, 'mushroom', { name: 'Mushroom', kind: 'plant', category: 'plants', tiles: 'mushroom', sound: 'plant' });
export const OAK_SPROUT = def(57, 'oak-sprout', { name: 'Tree Sprout', kind: 'plant', category: 'plants', tiles: 'sprout', grows: 'oak', sound: 'plant' });
export const PINE_SPROUT = def(58, 'pine-sprout', { name: 'Pine Sprout', kind: 'plant', category: 'plants', tiles: 'pine-sprout', grows: 'pine', sound: 'plant' });
export const KATSURA_SPROUT = def(47, 'katsura-sprout', { name: 'Katsura Sprout', kind: 'plant', category: 'plants', after: 58, tiles: 'katsura-sprout', grows: 'katsura', sound: 'plant' });
export const GUMDROP = def(64, 'gumdrop', { name: 'Gumdrop', kind: 'plant', category: 'plants', tiles: 'gumdrop', sound: 'candy' });
export const LOLLIPOP = def(65, 'lollipop', { name: 'Lollipop', kind: 'plant', category: 'plants', tiles: 'lollipop', sound: 'candy' });
export const CANDY_SPROUT = def(66, 'candy-sprout', { name: 'Candy Sprout', kind: 'plant', category: 'plants', tiles: 'candy-sprout', grows: 'candy', sound: 'candy' });

// ---------------------------------------------------------------- fruit, shells and stars
// Fruit hangs on fruit trees. Picked fruit goes in your basket; planting one
// grows a tree of that fruit, like the sprouts above.
export const FRUITS = [
  ['apple', 'Apple', 'Apples'],
  ['orange', 'Orange', 'Oranges'],
  ['peach', 'Peach', 'Peaches'],
  ['pear', 'Pear', 'Pears'],
  ['cherry', 'Cherries', 'Cherries'],
];
export const FRUIT_ITEMS = FRUITS.map(([key, name], i) => def(70 + i, key, { name, kind: 'item', tiles: key, collect: key, sound: 'plant' }));
export const FRUIT_SPROUTS = FRUITS.map(([key, name], i) =>
  def(59 + i, `${key}-sprout`, { name: `${name.replace(/ies$/, 'y')} Sprout`, kind: 'plant', tiles: 'sprout', grows: `fruit-${key}`, sound: 'plant' }),
);
export const SHELL = def(75, 'shell', { name: 'Seashell', kind: 'item', tiles: 'shell', collect: 'shell', sound: 'plant' });
// Flowers the lawn mower took off the grass (riding.js mowCells), a bunch in
// the basket: put one down and it stands there to be picked up again. Picked
// by hand, a flower is just taken off, as before; only the mower gathers.
export const FLOWER_BUNCH = def(304, 'flower-bunch', { name: 'Flowers', kind: 'item', tiles: 'flower-bunch', collect: 'flower', sound: 'plant' });
export const STAR_PIECE = def(76, 'star-piece', { name: 'Star Piece', kind: 'item', tiles: 'star-piece', collect: 'star', light: 10, sound: 'glass' });
// A pearl, found now and then in a giant clam (critters.js). It gleams a little.
// The first id past the computer's, which turns and so takes 257-260.
export const PEARL = def(261, 'pearl', { name: 'Pearl', kind: 'item', tiles: 'pearl', collect: 'pearl', light: 4, sound: 'glass' });
// A fish caught on a line (fishing.js), whatever kind it was. The first id
// past the robot kit's, which turns and so takes 379-382.
export const FISH = def(383, 'fish', { name: 'Fish', kind: 'item', tiles: 'fish', collect: 'fish', sound: 'plant' });

// ---------------------------------------------------------------- jewels
// Jewels sit in gem rocks, deep in the stone of the island and in the walls
// of the mines. Tapping a gem rock digs its jewel out into your basket; a
// jewel from the basket can be put down as a little sparkling jewel, and
// picked up again. A gem rock is natural ground, not something to build with.
export const GEMS = [
  ['ruby', 'Ruby', 'Rubies', '#e8344e'],
  ['sapphire', 'Sapphire', 'Sapphires', '#2f6fe4'],
  ['emerald', 'Emerald', 'Emeralds', '#22b45a'],
  ['amethyst', 'Amethyst', 'Amethysts', '#9b4fe0'],
  ['diamond', 'Diamond', 'Diamonds', '#bff3ff'],
];
export const GEM_ROCKS = GEMS.map(([key, name], i) => def(80 + i, `${key}-rock`, { name: `${name} Rock`, tiles: `${key}-rock`, sound: 'stone', collect: key }));
export const GEM_ITEMS = GEMS.map(([key, name], i) => def(85 + i, key, { name, kind: 'item', tiles: key, collect: key, light: 6, sound: 'glass' }));

// ---------------------------------------------------------------- special bricks
// Bricks of the real thing (shared/special.js), drawn as it looks
// (render/special/): a golden one, one cut from each kind of jewel, and candy
// ones to take bites out of. They are bought, one by one and dearly, or come
// from Santa, and each is there once: put down it is gone from your pocket,
// picked up it is back. Light goes through a jewel and a gummy as it does
// through glass.
const special = (id, key, name, color, of, clear = false) => def(id, key, { name, category: 'bricks', color, tiles: 'toy', kind: clear ? 'glass' : 'solid', sound: { gold: 'gold', jewel: 'jewel', candy: 'candy' }[of], special: of });
export const GOLD_BRICK = special(549, 'gold-brick', 'Golden Brick', '#f0b93a', 'gold');
export const JEWEL_BRICKS = GEMS.map(([key, name, , color], i) => special(550 + i, `${key}-brick`, `${name} Brick`, color, 'jewel', true));
export const CHOCOLATE_BRICK = special(555, 'chocolate-brick', 'Chocolate Brick', '#6b3d22', 'candy');
export const GUMMY_BRICK = special(556, 'gummy-brick', 'Strawberry Gummy Brick', '#e8323f', 'candy', true);
export const PEPPERMINT_BRICK = special(557, 'peppermint-brick', 'Peppermint Brick', '#f3dcdc', 'candy');
export const MARSHMALLOW_BRICK = special(558, 'marshmallow-brick', 'Marshmallow Brick', '#fbe3ea', 'candy');
export const CARAMEL_BRICK = special(559, 'caramel-brick', 'Caramel Brick', '#c9822f', 'candy');
export const RAINBOW_BRICK = special(560, 'rainbow-brick', 'Rainbow Candy Brick', '#f6a13c', 'candy');
export const CANDY_BRICKS = [CHOCOLATE_BRICK, GUMMY_BRICK, PEPPERMINT_BRICK, MARSHMALLOW_BRICK, CARAMEL_BRICK, RAINBOW_BRICK];
// (How many bites there are in one, before it is whole again: sweets.js.)
export const BITES = 4;
export const SPECIAL_BRICKS = [GOLD_BRICK, ...JEWEL_BRICKS, ...CANDY_BRICKS];
export const DIAMOND_ROCK = GEM_ROCKS[4];

// A mining bomb: a little cartoon bomb, put down as a block while digging
// for jewels. It sparks for a moment, then pops with a boom that digs a
// round hole in the natural ground — never in anything anyone built, planted
// or furnished — and any gem rocks caught in the blast drop their jewels
// into the blaster's basket (shared/tools.js blastEdit, shared/room.js).
export const BOMB = def(270, 'bomb', { name: 'Mining Bomb', category: 'building', after: 90, tiles: 'bomb', sound: 'stone' });

// A firework: a paper rocket on a stick. Put it down and tap it to light its
// fuse, and it whistles straight up and bursts high over the island in a ball
// of coloured sparks for everyone (shared/room.js stepFireworks). It digs
// nothing and breaks nothing, not even a player's hair: it is all show. Undo
// takes one away that has not been lit; once it has gone up, it is gone.
// Drawn as crossed pictures, as rails are, standing in its cell: its picture
// has no background, which a solid cube showed as a black box round it.
export const FIREWORK = def(493, 'firework', { name: 'Firework', kind: 'plant', category: 'building', after: 270, tiles: 'firework', sound: 'wood' });

// ---------------------------------------------------------------- farm
// Farmland: soil turned over in furrows, for crops to grow in. Watered — by
// the watering can, the rain, or water close by — it turns dark, and what
// grows in it grows twice as fast; it dries out again after a while
// (shared/room.js). Planting a vegetable on grass, dirt, snow, frosting or
// basalt turns the ground over into farmland first (tools.js).
export const FARMLAND = def(166, 'farmland', { name: 'Farmland', category: 'farm', tiles: { top: 'farmland', side: 'dirt', bottom: 'dirt' }, sound: 'dirt', under: 3 });
export const WET_FARMLAND = def(167, 'wet-farmland', { name: 'Watered Farmland', color: '#b49c8c', tiles: { top: 'farmland-wet', side: 'dirt', bottom: 'dirt' }, sound: 'dirt', under: 3 });

// Crops: vegetables to grow on farmland, each in four stages — just
// planted, a sprout, growing and ripe — one block each (plants drawn
// crossed in a #, render/mesher.js). The host moves each on a stage at a
// time (room.js): `stage` is the seconds a stage takes on watered farmland,
// twice that on dry. A ripe one, tapped with any tool, is picked into the
// basket (tools.js harvestEdit), `gives` of it: some grow back (`regrows`,
// back to a sprout), the rest leave the farmland bare to plant again.
// Planting one from the basket starts a new one, as a fruit grows a tree,
// and the shop sells a few of each to start with (shop.js).
export const CROPS = [
  { key: 'carrot', name: 'Carrot', plural: 'Carrots', icon: '🥕', color: '#ff8a1f', stage: 20, gives: 2, regrows: false },
  { key: 'strawberry', name: 'Strawberry', plural: 'Strawberries', icon: '🍓', color: '#ef3b4a', stage: 25, gives: 2, regrows: true },
  { key: 'tomato', name: 'Tomato', plural: 'Tomatoes', icon: '🍅', color: '#e8382c', stage: 30, gives: 2, regrows: true },
  { key: 'corn', name: 'Corn Cob', plural: 'Corn Cobs', icon: '🌽', color: '#ffd23a', stage: 35, gives: 2, regrows: true },
  { key: 'pumpkin', name: 'Pumpkin', plural: 'Pumpkins', icon: '🎃', color: '#ff9420', stage: 45, gives: 2, regrows: false },
  { key: 'watermelon', name: 'Watermelon', plural: 'Watermelons', icon: '🍉', color: '#3fae4a', stage: 50, gives: 2, regrows: false },
];
export const RIPE = 3;
const STAGE_NAMES = ['Planted', 'Sprouting', 'Growing', 'Ripe'];
// [crop][stage]: the block of each stage of each crop.
export const CROP_STAGES = CROPS.map((c, i) =>
  STAGE_NAMES.map((word, s) =>
    def(168 + i * 4 + s, `${c.key}-${word.toLowerCase()}`, {
      name: `${word} ${c.name}`,
      kind: 'plant',
      // Just planted, every crop looks alike: a little mound with shoots.
      tiles: s === 0 ? 'crop-planted' : `crop-${c.key}-${s}`,
      crop: c.key,
      stage: s,
      collect: s === RIPE ? c.key : null,
      sound: 'plant',
    }),
  ),
);
// Vegetables as they go in the basket, and as the basket shows them.
export const CROP_ITEMS = CROPS.map((c, i) => def(192 + i, c.key, { name: c.name, kind: 'item', tiles: c.key, collect: c.key, sound: 'plant' }));
// The watering can: pick it in the toy box and tap farmland (or what grows
// in it) to water it, a patch at a time with a big brush. Never put down
// itself (tools.js waterEdit; the host turns one away).
export const WATERING_CAN = def(198, 'watering-can', { name: 'Watering Can', kind: 'plant', category: 'farm', tiles: 'watering-can', sound: 'water' });
// A scarecrow to stand watch over the crops, with a pumpkin for a head and
// a straw hat, turned to face whoever put it down; and a wooden fence that
// joins up with the fence beside it (shared/furniture.js).
export const SCARECROW = furniture(199, 'scarecrow', { name: 'Scarecrow', color: '#e8453c', category: 'farm', sound: 'wood' });
export const FENCE = furniture(203, 'fence', { name: 'Fence', color: '#c98a52', turns: false, category: 'farm', sound: 'wood' });

// A door (blocks.js): a frame with a panel that swings open when a player
// bops it, and shuts on the next bop. Each colour's shut door is four ids in
// a row (one per way its front can face, as any furniture that turns) and
// its open one the same four, 16 further on: the two ids of one door, either
// way round, are always 16 apart, whichever way it faces. Anyone may bop one
// open, so nobody is ever stuck in or out.
export const DOOR_COLORS = [
  ['oak', 'Oak', '#c98a52'],
  ['walnut', 'Walnut', '#8b5a3c'],
  ['blue', 'Blue', '#5b8fd9'],
];
export const DOOR_STEP = 16;
export const DOORS = DOOR_COLORS.map(([key, name, color], i) => {
  const id = 275 + i * 4;
  const shut = furniture(id, `door-${key}`, { name: `${name} Door`, color, after: 15, category: 'building', sound: 'wood', door: 'shut' });
  furniture(id + DOOR_STEP, `door-${key}-open`, { name: `${name} Door`, color, after: id, category: false, sound: 'wood', door: 'open', solid: false });
  return shut;
});
// A roof's slope: from its foot at its front (turned to face you) up to the
// top of the cell at its back. Put the next one up a step and back from the
// last for as steep a roof as you like, and another row the other way round to
// meet it. Of slates, of red tiles, and of turf with the grass still growing
// on it, as the cottages of a Dragon Race Island have (shared/skyland.js).
// After the brick wall.
export const ROOFS = [
  ['slate', 'Slate Roof', '#5f6875'],
  ['tile', 'Red Tile Roof', '#c2573f'],
  ['turf', 'Turf Roof', '#6aa84a'],
].map(([key, name, color], i) => furniture(824 + i * 4, `roof-${key}`, { name, color, after: i ? 820 + i * 4 : BRICK_WALL, category: 'building', sound: key === 'turf' ? 'grass' : 'stone', roof: key }));
export const [ROOF_SLATE, ROOF_TILE, ROOF_TURF] = ROOFS;
// A wooden tub heaped with fish, as the dragons eat from at the Fish Café of a
// Dragon Race Island (shared/skyinn.js).
export const FISH_TUB = furniture(836, 'fish-tub', { name: 'Tub of Fish', color: '#6f9fc4', category: 'farm', turns: false, sound: 'wood' });
// A campfire (render/campfire-model.js): a ring of stones round logs
// leaning together, flames licking up out of them, sparks and smoke rising
// and a soft crackle beside it. It lights up the camp at night and burns
// nothing. After the tent cloths, to camp by.
export const CAMPFIRE = furniture(384, 'campfire', { name: 'Campfire', color: '#ff8a2a', after: CLOTHS[CLOTHS.length - 1], category: 'building', turns: false, light: 14, sound: 'wood', real: 'campfire' });
// Escalators (shared/escalator.js, render/escalator-model.js): moving
// stairs, a slope of steps across the cell from the floor at its front (its
// foot, turned to face you) up to the floor of the cell above at its back.
// Put the next one up a step and along from the last (a tap on one does)
// for one as long as you like. Stand on one and its steps carry you up it,
// or down a down one. Not solid: you are carried along its steps, not
// stood on a block. After the elevator.
export const ESCALATOR = furniture(385, 'escalator', { name: 'Up Escalator', color: '#aab3bf', after: ELEVATOR, category: 'building', solid: false, sound: 'stone', real: 'escalator', escalator: 1 });
export const ESCALATOR_DOWN = furniture(389, 'escalator-down', { name: 'Down Escalator', color: '#aab3bf', after: 385, category: 'building', solid: false, sound: 'stone', real: 'escalator', escalator: -1 });
// A moving walkway (shared/escalator.js): a flat escalator, its belt along
// the floor carrying you away from its front (turned to face you, so away
// from where you put it down). Pieces in a row the same way round are one
// long one; one alongside the other way round brings you back. After the
// escalators.
export const WALKWAY = furniture(393, 'walkway', { name: 'Moving Walkway', color: '#aab3bf', after: 389, category: 'building', solid: false, sound: 'stone', real: 'escalator', escalator: 1, flat: true });
// A bridge gate (shared/bridges.js, render/gate-model.js): a wooden arch with
// a shimmering mist in it, the way over the sea to another island — a
// friend's, or another of yours — picked as it is put down. Walk up to it
// and cross, and you come out on that island at its gate back here, if it
// has one. Turned to face you, so you cross from where you put it down;
// it glows a little at night. After the moving walkway.
export const BRIDGE_GATE = furniture(450, 'bridge-gate', { name: 'Bridge Gate', color: '#5fc4f0', after: 393, category: 'building', light: 7, sound: 'wood', real: 'bridge-gate' });
// A sea bridge's arch (shared/sea-bridges.js, render/gate-model.js): two
// stone towers either side of a bridge's planks at the island's very edge,
// a beam across them and pennants in the colours of the island it leads
// to. Laid with its planks by the 🌉 Sea Bridge stamp (tools.js
// seaBridgeEdit), not put down on its own (category: false). You walk
// through it, out over the sea. Turned to face back along the planks.
export const SEA_BRIDGE = furniture(454, 'sea-bridge', { name: 'Sea Bridge', color: '#3d8fd6', after: 450, category: false, solid: false, light: 12, sound: 'stone', real: 'sea-bridge' });
// The block of the same door the other way round: swung open, or shut again.
export const turnedDoor = (id) => {
  const d = BLOCKS[id];
  if (!d?.door) return 0;
  return d.base + (d.door === 'shut' ? DOOR_STEP : -DOOR_STEP) + ((d.front + 1) % 4);
};
// Whether two blocks are doors of one kind — the same colour, facing the same
// way — so one stood above the other joins into one tall door: drawn as one
// (shared/furniture.js) and swung as one (tools.js doorEdit).
export const sameDoor = (a, b) => {
  const kind = (id) => BLOCKS[id].model.replace(/-open$/, '');
  return Boolean(DOOR[a] && DOOR[b] && kind(a) === kind(b) && BLOCKS[a].front === BLOCKS[b].front);
};

// Whether a block is a door at all, and whether it is one swung open.
export const DOOR = new Uint8Array(BLOCK_IDS);
export const DOOR_OPEN = new Uint8Array(BLOCK_IDS);
for (const d of defs) {
  if (!d?.door) continue;
  DOOR[d.id] = 1;
  DOOR_OPEN[d.id] = d.door === 'open' ? 1 : 0;
}

// ---------------------------------------------------------------- escape house
// An escape island's escape house (escape.js), all of it island-only:
// nobody digs through its walls or picks its puzzles apart, so the only way
// out is to solve them. None of it is in the toy box.
const ESC = { category: false, islandOnly: true };
export const ESCAPE_WALL = def(314, 'escape-wall', { ...ESC, name: 'Escape House Wall', tiles: 'escape-wall', sound: 'stone' });
export const ESCAPE_FLOOR = def(315, 'escape-floor', { ...ESC, name: 'Escape House Floor', tiles: 'planks', sound: 'wood' });
export const ESCAPE_LAMP = def(316, 'escape-lamp', { ...ESC, name: 'Escape House Lamp', tiles: 'lamp', light: 15, sound: 'glass' });
export const ESCAPE_TRIM = def(317, 'escape-trim', { ...ESC, name: 'Gold Trim', tiles: 'escape-trim', sound: 'stone' });
// A locked door, two blocks high: it opens (and is gone) when the room's
// puzzle is solved, and comes back when the house locks up again.
export const LOCKED_DOOR = def(318, 'locked-door', { ...ESC, name: 'Locked Door', tiles: { top: 'escape-trim', side: 'locked-door' }, sound: 'wood' });
export const LOCKED_DOOR_TOP = def(319, 'locked-door-top', { ...ESC, name: 'Locked Door', tiles: { top: 'escape-trim', side: 'locked-door-top' }, sound: 'wood' });
export const EXIT_SIGN = def(320, 'exit-sign', { ...ESC, name: 'Exit Sign', tiles: 'exit-sign', light: 8, sound: 'glass' });
// The puzzles' colours: red, yellow, green and blue, in that order.
export const ESCAPE_COLORS = [
  ['red', 'Red', '#ef4b3f'],
  ['yellow', 'Yellow', '#ffd23a'],
  ['green', 'Green', '#4cc35a'],
  ['blue', 'Blue', '#3f7ee8'],
];
// Buttons in the wall, one of each colour, lit once pressed.
export const ESCAPE_BUTTONS = ESCAPE_COLORS.map(([key, name, color], i) => def(321 + i, `escape-button-${key}`, { ...ESC, name: `${name} Button`, color, tiles: 'escape-button', sound: 'stone' }));
export const ESCAPE_BUTTONS_ON = ESCAPE_COLORS.map(([key, name, color], i) => def(325 + i, `escape-button-${key}-on`, { ...ESC, name: `${name} Button`, color, tiles: 'escape-button-on', light: 9, sound: 'stone' }));
// A wooden crate, shut or opened (and empty, or not).
export const CRATE = def(329, 'escape-crate', { ...ESC, name: 'Crate', tiles: { top: 'crate-top', side: 'crate' }, sound: 'wood' });
export const CRATE_OPEN = def(330, 'escape-crate-open', { ...ESC, name: 'Open Crate', tiles: { top: 'crate-open', side: 'crate', bottom: 'crate-top' }, sound: 'wood' });
// A treasure map's squares: plain parchment, and the one with the X.
export const MAP_PAPER = def(331, 'map-paper', { ...ESC, name: 'Treasure Map', tiles: 'map-paper', sound: 'cloth' });
export const MAP_X = def(332, 'map-x', { ...ESC, name: 'Treasure Map', tiles: 'map-x', sound: 'cloth' });
// Star tiles set in the walls, one per colour: the clues.
export const STAR_TILES = ESCAPE_COLORS.map(([key, name, color], i) => def(333 + i, `star-tile-${key}`, { ...ESC, name: `${name} Star Tile`, color, tiles: 'star-tile', sound: 'stone' }));
// Number tiles 1 to 4, under room one's clue.
export const NUMBER_TILES = [1, 2, 3, 4].map((n, i) => def(337 + i, `number-tile-${n}`, { ...ESC, name: `Number ${n}`, tiles: `digit-${n}`, sound: 'stone' }));
// Number dials, red, blue and yellow, each showing 0 to 9: a turn shows the
// next number (escape.js), so each is ten ids in a row.
export const DIAL_COLORS = [0, 3, 1];
export const DIALS = DIAL_COLORS.map((c) => {
  const [key, name, color] = ESCAPE_COLORS[c];
  const base = 341 + DIAL_COLORS.indexOf(c) * 10;
  for (let d = 0; d < 10; d++) def(base + d, `dial-${key}-${d}`, { ...ESC, name: `${name} Dial`, color, tiles: `digit-${d}`, light: 4, sound: 'stone' });
  return base;
});

// ---------------------------------------------------------------- treasure chests
// Treasure chests on Adventure Isle (treasure.js): locked, until someone
// with a key opens one, and then open with its gold showing, for a while,
// before it goes. Only the island puts them down or takes them away.
export const CHEST = furniture(371, 'treasure-chest', { name: 'Treasure Chest', color: '#a8692f', category: false, light: 4, sound: 'wood', islandOnly: true, real: 'treasure-chest' });
export const CHEST_OPEN = furniture(375, 'treasure-chest-open', { name: 'Open Treasure Chest', color: '#a8692f', category: false, light: 9, sound: 'wood', islandOnly: true, real: 'treasure-chest-open' });
// A golden chest, the isle's special one: only a golden key (earned by the
// quiz after a whole stage is won) opens it, and it holds far more. Both
// kinds are drawn as real models (render/chest-model.js); their boxes only
// shape them.
export const GOLD_CHEST = furniture(430, 'gold-chest', { name: 'Golden Chest', color: '#e0b04c', category: false, light: 8, sound: 'stone', islandOnly: true, real: 'gold-chest' });
export const GOLD_CHEST_OPEN = furniture(434, 'gold-chest-open', { name: 'Open Golden Chest', color: '#e0b04c', category: false, light: 12, sound: 'stone', islandOnly: true, real: 'gold-chest-open' });

// ---------------------------------------------------------------- the Wild Isle
// The third episode of Adventure Isle's story is told on the Wild Isle, an
// island that is not made of bricks at all (isle-maps.js; render/real.js
// draws it as the real thing). Its trees grow from feet as a katsura's do
// (`tree` above), each of a species of its own (model), their trunks
// TREE_CORE; and what stands about on it is drawn real too: a boulder as a
// rock, logs as a pile of logs, a bramble as a thorny thicket, a fern, a bush
// and reeds as themselves. The isle's own: not in the toy box.
export const WILD_OAK = def(470, 'wild-oak', { name: 'Oak Tree', kind: 'tree', model: 'oak', tiles: 'leaves', sound: 'wood' });
export const WILD_PINE = def(471, 'wild-pine', { name: 'Pine Tree', kind: 'tree', model: 'pine', tiles: 'pine-leaves', sound: 'wood' });
export const WILD_PALM = def(472, 'wild-palm', { name: 'Palm Tree', kind: 'tree', model: 'palm', tiles: 'palm', sound: 'wood' });
export const WILD_BIRCH = def(473, 'wild-birch', { name: 'Birch Tree', kind: 'tree', model: 'birch', tiles: 'leaves', sound: 'wood' });
export const WILD_SNAG = def(474, 'wild-snag', { name: 'Dead Tree', kind: 'tree', model: 'snag', tiles: 'wood-side', sound: 'wood' });
export const BOULDER = def(475, 'boulder', { name: 'Boulder', tiles: 'stone', sound: 'stone' });
export const LOGS = def(476, 'logs', { name: 'Logs', tiles: { top: 'wood-top', side: 'wood-side' }, sound: 'wood' });
export const BRAMBLE = def(477, 'bramble', { name: 'Bramble', tiles: 'leaves', sound: 'leaves' });
export const FERN = def(478, 'fern', { name: 'Fern', kind: 'plant', tiles: 'tall-grass', sound: 'plant' });
export const BUSH = def(479, 'bush', { name: 'Bush', kind: 'plant', tiles: 'leaves', sound: 'leaves' });
export const REEDS = def(480, 'reeds', { name: 'Reeds', kind: 'plant', tiles: 'tall-grass', sound: 'plant' });
export const WILD_TREES = [WILD_OAK, WILD_PINE, WILD_PALM, WILD_BIRCH, WILD_SNAG];
// A landmark of the Wild Isle drawn as a model of its own (a lighthouse):
// the block its model stands on (landmark), and what fills the rest of it,
// solid to bump into but not drawn there.
export const MASS = def(481, 'mass', { name: 'Stone', tiles: 'stone', sound: 'stone' });
export const LIGHTHOUSE = def(482, 'wild-lighthouse', { name: 'Lighthouse', tiles: 'stone', sound: 'stone', landmark: 'lighthouse' });

// ---------------------------------------------------------------- the Golden Bells
// The fourth episode of Adventure Isle's story (isle-quests.js): Jinx the
// Magpie's shinies, dropped all over his Puzzle Isles, each picked up by
// walking into it; and the golden keys at the top of what there is to climb.
// Only the island puts them down or takes them away: nobody picks them up
// with a tap, and they are never in the toy box or a basket.
export const TRINKET = def(490, 'trinket', { name: 'Shiny', kind: 'item', category: false, islandOnly: true, tiles: 'trinket', light: 9, sound: 'glass' });
export const GOLD_KEY = def(491, 'gold-key', { name: 'Golden Key', kind: 'item', category: false, islandOnly: true, tiles: 'gold-key', light: 12, sound: 'glass' });
// (A golden egg is a shiny too, hidden in the hay of Henhouse Hills.)
export const GOLD_EGG = def(492, 'gold-egg', { name: 'Golden Egg', kind: 'item', category: false, islandOnly: true, tiles: 'gold-egg', light: 9, sound: 'glass' });
export const SHINIES = [TRINKET, GOLD_EGG];

// ---------------------------------------------------------------- Toon Isle
// The fifth episode of Adventure Isle's story is told on Toon Isle, drawn as
// a cartoon (render/cartoon.js): its trees are the Wild Isle's species drawn
// another way, and two of its own, a giant toadstool and a cactus, each from
// a foot as a real tree's is (its trunk TREE_CORE); a Lantern Spark, the
// prize an ambush keeps (isle-battles.js); the Sky Lantern where everyone
// lands, drawn as a model of its own (its body MASS), the lamps round it,
// one for each battle, lit as each is won, and the lightning rods of Baron
// Bluster's arena. The isle's own: not in the toy box.
export const TOON_SHROOM = def(442, 'toon-toadstool', { name: 'Giant Toadstool', kind: 'tree', model: 'toadstool', tiles: 'mushroom', sound: 'wood' });
export const TOON_CACTUS = def(443, 'toon-cactus', { name: 'Cactus', kind: 'tree', model: 'cactus', tiles: { top: 'cactus-top', side: 'cactus' }, sound: 'plant' });
export const TOON_TREES = [TOON_SHROOM, TOON_CACTUS];
export const SPARK = def(444, 'lantern-spark', { name: 'Lantern Spark', kind: 'item', category: false, islandOnly: true, tiles: 'trinket', light: 12, sound: 'glass' });
export const SKY_LANTERN = def(445, 'sky-lantern', { name: 'Sky Lantern', tiles: 'lamp', sound: 'glass', landmark: 'sky-lantern' });
export const LANTERN_LAMP = def(446, 'lantern-lamp', { name: 'Lantern Lamp', tiles: 'glass', sound: 'glass' });
export const LANTERN_LAMP_ON = def(447, 'lantern-lamp-on', { name: 'Lantern Lamp', tiles: 'lamp', light: 14, sound: 'glass' });
export const LIGHTNING_ROD = def(448, 'lightning-rod', { name: 'Lightning Rod', tiles: 'stone', light: 6, sound: 'stone' });

// Things that go in the basket, in the order the basket shows them.
export const COLLECTABLES = [
  ...FRUITS.map(([key, name, plural]) => ({ key, name, plural, item: byKey[key].id, sprout: byKey[`${key}-sprout`].id })),
  ...CROPS.map((c, i) => ({ key: c.key, name: c.name, plural: c.plural, item: CROP_ITEMS[i], sprout: CROP_STAGES[i][0], crop: true })),
  { key: 'shell', name: 'Seashell', plural: 'Seashells', item: SHELL, sprout: 0 },
  { key: 'pearl', name: 'Pearl', plural: 'Pearls', item: PEARL, sprout: 0 },
  { key: 'fish', name: 'Fish', plural: 'Fish', item: FISH, sprout: 0 },
  { key: 'star', name: 'Star Piece', plural: 'Star Pieces', item: STAR_PIECE, sprout: 0 },
  { key: 'flower', name: 'Flowers', plural: 'Flowers', item: FLOWER_BUNCH, sprout: 0 },
  ...GEMS.map(([key, name, plural], i) => ({ key, name, plural, item: GEM_ITEMS[i], sprout: 0 })),
];

export const BLOCKS = defs;
export const blockByKey = (key) => byKey[key] ?? null;
export const block = (id) => defs[id] ?? defs[0];
export const isKnown = (id) => Number.isInteger(id) && id >= 0 && id < BLOCK_IDS && defs[id] !== undefined;

// Lookup tables, so hot loops (meshing, physics, light) avoid property access.
export const SOLID = new Uint8Array(BLOCK_IDS);
export const OPAQUE = new Uint8Array(BLOCK_IDS);
export const EMIT = new Uint8Array(BLOCK_IDS);
// Blocks that fill their cell to its very edges, so nothing shows through
// beside them (a special brick is opaque, but its edges are worn round).
export const FILLS = new Uint8Array(BLOCK_IDS);
export const SPECIAL = new Uint8Array(BLOCK_IDS);
export const KIND = new Uint8Array(BLOCK_IDS); // 0 air, 1 solid, 2 glass, 3 water, 4 plant, 5 item, 6 furniture, 7 lava, 8 tree
const KIND_CODE = { air: 0, solid: 1, glass: 2, water: 3, plant: 4, item: 5, furniture: 6, lava: 7, tree: 8 };
for (const d of defs) {
  if (!d) continue;
  SOLID[d.id] = d.solid ? 1 : 0;
  OPAQUE[d.id] = d.opaque ? 1 : 0;
  FILLS[d.id] = d.opaque && !d.special ? 1 : 0;
  SPECIAL[d.id] = d.special ? 1 : 0;
  EMIT[d.id] = d.light;
  KIND[d.id] = KIND_CODE[d.kind];
}
// Natural ground, which the hills tool shapes (farmland is ground too, and
// so is the lawn mower's short grass).
export const TERRAIN = new Uint8Array(BLOCK_IDS);
for (const id of [2, 3, 4, 5, 6, 11, 13, 19, 20, 21, 22, 25, 27, 28, FARMLAND, WET_FARMLAND, MOWED, ...GEM_ROCKS]) TERRAIN[id] = 1;
// Ground the lawn mower cuts short (riding.js mowCells): the grass of a
// meadow, and what it becomes. Snow and frosting it leaves alone, as it leaves
// the sand and the stone. (Ids run past 255 here, so no Uint8Array.)
export const MOWS = new Uint16Array(BLOCK_IDS);
MOWS[GRASS] = MOWED;
// What the mower's blade takes off the grass it mows: the wild flowers and
// plants of the Plants tab, never a sprout (it grows into a tree), a crop,
// rails (a plant to the mesher, but laid by someone) or a watering can.
export const CUTS = new Uint8Array(BLOCK_IDS);
for (const d of defs) if (d?.kind === 'plant' && d.category === 'plants' && !d.grows) CUTS[d.id] = 1;
// The flowers among them, which it gathers into the basket as a bunch.
export const FLOWERS_CUT = new Set([TULIP, DAISY, BLUEBELL, COSMOS, SUNFLOWER]);
// Farmland, dry (1) or watered (2): what crops grow in.
export const SOIL = new Uint8Array(BLOCK_IDS);
SOIL[FARMLAND] = 1;
SOIL[WET_FARMLAND] = 2;
// Ground that planting a vegetable on turns over into farmland.
export const TILLS = new Uint8Array(BLOCK_IDS);
for (const id of [GRASS, DIRT, SNOW, FROSTING, BASALT]) TILLS[id] = 1;
// Which crop a block is a stage of (its index in CROPS, plus one; 0 for
// anything else), and which stage.
export const CROP_OF = new Uint8Array(BLOCK_IDS);
export const STAGE_OF = new Uint8Array(BLOCK_IDS);
CROP_STAGES.forEach((stages, i) => stages.forEach((id, s) => ((CROP_OF[id] = i + 1), (STAGE_OF[id] = s))));
export const isCrop = (id) => CROP_OF[id] > 0;
export const isRipe = (id) => CROP_OF[id] > 0 && STAGE_OF[id] === RIPE;
export const cropOf = (id) => CROPS[CROP_OF[id] - 1] ?? null;
export const cropByKey = (key) => CROPS.find((c) => c.key === key) ?? null;
// What animals and pets will eat from your basket: fruit and vegetables.
export const FOODS = [...FRUITS.map(([key]) => key), ...CROPS.map((c) => c.key)];
export const isFood = (key) => FOODS.includes(key);
// What a dish holds (shared/dish.js): fruit, vegetables or fish from your
// basket.
export const DISH_FOODS = [...FOODS, 'fish'];
export const isDishFood = (key) => DISH_FOODS.includes(key);
// Gem rocks, which a tap digs a jewel out of.
export const GEM_ROCK = new Uint8Array(BLOCK_IDS);
for (const id of GEM_ROCKS) GEM_ROCK[id] = 1;
// Jewels, dug or put down, and gem rocks: what counts as finding a jewel.
export const isJewel = (id) => GEM_ROCK[id] === 1 || GEM_ITEMS.includes(id);
// What fruit can hang from.
export const TREE_PART = new Uint8Array(BLOCK_IDS);
for (const id of [7, 8, 9, 24, 25, 46, 48, 49, 67, 68, ...WILD_TREES, ...TOON_TREES]) TREE_PART[id] = 1;
// Roofs, whichever way they are turned.
export const ROOF = new Uint8Array(BLOCK_IDS);
for (const d of defs) if (d?.roof) ROOF[d.id] = 1;
// Tent cloth, what makes a tent.
export const CLOTH = new Uint8Array(BLOCK_IDS);
for (const id of CLOTHS) CLOTH[id] = 1;

export const K_AIR = 0;
export const K_SOLID = 1;
export const K_GLASS = 2;
export const K_WATER = 3;
export const K_PLANT = 4;
export const K_ITEM = 5;
export const K_FURNITURE = 6;
export const K_LAVA = 7;
export const K_TREE = 8;
// The foot of a real tree, which its model grows from.
export const isTreeFoot = (id) => KIND[id] === K_TREE && id !== TREE_CORE;

// The block in the toy box a turned piece of furniture is one of.
export const baseOf = (id) => defs[id]?.base ?? id;
// A piece of furniture turned so its front faces way `front` (0-3, as
// RAIL_DIRS); anything else stays as it is.
export const turnedTo = (id, front) => {
  const d = defs[id];
  if (!d?.turns) return id;
  return d.faces[(((front - 3) % 4) + 4) % 4];
};

export const isSolid = (id) => SOLID[id] === 1;
export const isWater = (id) => id === WATER;
export const isLava = (id) => id === LAVA;
// Cells a build can go into: empty space, water or lava, and the little
// things that get pushed aside (flowers, grass).
export const isReplaceable = (id) => id === AIR || id === WATER || id === LAVA || KIND[id] === K_PLANT;

// What lies under the top block of a column, for the hills tool.
export const underOf = (id) => defs[id]?.under || id;

// The toy box: what can be picked and placed freely, by tab (groups: a long
// one's blocks under headings, in the order they come in).
export const CATEGORIES = [
  { key: 'bricks', name: 'Toy Bricks', icon: '🧱' },
  { key: 'nature', name: 'Nature', icon: '🌳' },
  { key: 'building', name: 'Building', icon: '🏠' },
  { key: 'candy', name: 'Candy', icon: '🍭' },
  { key: 'food', name: 'Food', icon: '🍎', groups: [['Fruits', REAL_FRUITS], ['Vegetables', REAL_VEGETABLES], ['Dishes', REAL_DISHES], ['Drinks', REAL_DRINKS]] },
  { key: 'plants', name: 'Plants', icon: '🌷' },
  { key: 'farm', name: 'Farm', icon: '🌾' },
  { key: 'home', name: 'Home', icon: '🛋️' },
  { key: 'kitchen', name: 'Kitchen', icon: '🍳' },
];
// A tab's blocks in order of id, except that one with `after` comes right
// after the block it names, to sit with its own kind (a katsura's).
export const blocksIn = (category) => {
  const all = defs.filter((d) => d && d.category === category);
  const ids = all.filter((d) => d.after == null).map((d) => d.id);
  const rest = all.filter((d) => d.after != null);
  // One pass for every one waiting, at most: a long chain of them, each after
  // the one before, takes a pass each.
  for (let pass = 0, passes = rest.length; rest.length && pass <= passes; pass++) {
    for (let i = rest.length - 1; i >= 0; i--) {
      const at = ids.indexOf(rest[i].after);
      if (at < 0) continue;
      ids.splice(at + 1, 0, rest[i].id);
      rest.splice(i, 1);
    }
  }
  return [...ids, ...rest.map((d) => d.id)];
};

export const SAPLING_FOR = Object.fromEntries(COLLECTABLES.filter((c) => c.sprout).map((c) => [c.key, c.sprout]));
