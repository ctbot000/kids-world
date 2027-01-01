// The stickers you earn for what you do, and the things the game counts
// that earn them. Shared, so the keeper can tell real stickers from made-up
// ones when it ranks players (see ranking.js).
import { FISH_KINDS } from './fishing.js';
import { FOOD_GROUPS, FOOD_KINDS } from './food.js';
import { SWEET_KINDS } from './sweets.js';
import { DREAMS, PIECES } from './special.js';
import { BLOCKS, GOLD_BRICK, JEWEL_BRICKS } from './blocks.js';
import { MONSTER_FIGURES, TOYS } from './gashapon.js';
import { EPISODES, toldKey } from './isle-story.js';
import { CHANNELS } from './tv.js';

export const STICKERS = [
  { key: 'first-block', icon: '🧱', name: 'First Brick', text: 'Put your first block down', test: (s) => s.placed >= 1 },
  { key: 'builder', icon: '🏗️', name: 'Builder', text: 'Put down 100 blocks', test: (s) => s.placed >= 100 },
  { key: 'master-builder', icon: '🏰', name: 'Master Builder', text: 'Put down 1,000 blocks', test: (s) => s.placed >= 1000 },
  { key: 'mega-builder', icon: '🏙️', name: 'Mega Builder', text: 'Put down 10,000 blocks', test: (s) => s.placed >= 10000 },
  { key: 'legendary-builder', icon: '🌆', name: 'Legendary Builder', text: 'Put down 100,000 blocks', test: (s) => s.placed >= 100000 },
  { key: 'tidy', icon: '✋', name: 'Tidy Up', text: 'Pick up 50 blocks', test: (s) => s.picked >= 50 },
  { key: 'painter', icon: '🎨', name: 'Painter', text: 'Paint 30 blocks', test: (s) => s.painted >= 30 },
  { key: 'master-painter', icon: '🖌️', name: 'Master Painter', text: 'Paint 500 blocks', test: (s) => s.painted >= 500 },
  { key: 'paint-legend', icon: '🖼️', name: 'Paint Legend', text: 'Paint 5,000 blocks', test: (s) => s.painted >= 5000 },
  { key: 'hill-maker', icon: '⛰️', name: 'Hill Maker', text: 'Shape the land 10 times', test: (s) => s.hills >= 10 },
  { key: 'stamp', icon: '🏠', name: 'Quick Builder', text: 'Use a stamp', test: (s) => s.stamps >= 1 },
  { key: 'green-thumb', icon: '🌷', name: 'Green Thumb', text: 'Plant 10 flowers', test: (s) => s.planted >= 10 },
  { key: 'gardener', icon: '🌳', name: 'Gardener', text: 'Plant a tree sprout', test: (s) => s.sprouts >= 1 },
  { key: 'fruit-picker', icon: '🍎', name: 'Fruit Picker', text: 'Collect 10 fruit', test: (s) => s.fruit >= 10 },
  { key: 'orchard-keeper', icon: '🧺', name: 'Orchard Keeper', text: 'Collect 500 fruit', test: (s) => s.fruit >= 500 },
  { key: 'fruit-legend', icon: '🍍', name: 'Fruit Legend', text: 'Collect 5,000 fruit', test: (s) => s.fruit >= 5000 },
  { key: 'beachcomber', icon: '🐚', name: 'Beachcomber', text: 'Find 5 seashells', test: (s) => s.shells >= 5 },
  { key: 'star-catcher', icon: '⭐', name: 'Star Catcher', text: 'Catch a star piece', test: (s) => s.stars >= 1 },
  { key: 'gem-miner', icon: '⛏️', name: 'Gem Miner', text: 'Dig up 10 jewels', test: (s) => s.gems >= 10 },
  { key: 'treasure-hunter', icon: '💰', name: 'Treasure Hunter', text: 'Dig up 100 jewels', test: (s) => s.gems >= 100 },
  { key: 'jewel-legend', icon: '🪙', name: 'Jewel Legend', text: 'Dig up 1,000 jewels', test: (s) => s.gems >= 1000 },
  { key: 'diamond', icon: '💎', name: 'Diamond Finder', text: 'Find a diamond', test: (s) => s.diamonds >= 1 },
  { key: 'diamond-hoard', icon: '💍', name: 'Diamond Hoard', text: 'Find 10 diamonds', test: (s) => s.diamonds >= 10 },
  { key: 'diamond-mountain', icon: '🏔️', name: 'Diamond Mountain', text: 'Find 100 diamonds', test: (s) => s.diamonds >= 100 },
  { key: 'animal-friend', icon: '🐰', name: 'Animal Friend', text: 'Pet 10 animals', test: (s) => s.petted >= 10 },
  { key: 'animal-whisperer', icon: '🦄', name: 'Animal Whisperer', text: 'Pet 500 animals', test: (s) => s.petted >= 500 },
  { key: 'creature-keeper', icon: '🐾', name: 'Friend of Every Creature', text: 'Pet 5,000 animals', test: (s) => s.petted >= 5000 },
  { key: 'snack-time', icon: '🍑', name: 'Snack Time', text: 'Feed an animal some fruit', test: (s) => s.fed >= 1 },
  { key: 'welcome', icon: '🐣', name: 'Welcome Party', text: 'Invite an animal friend', test: (s) => s.invited >= 1 },
  { key: 'bird-buddy', icon: '🐦', name: 'Bird Buddy', text: 'Have a flying friend sit on your head', test: (s) => s.perched >= 1 },
  { key: 'best-friends', icon: '🐶', name: 'Best Friends', text: 'Get a pet of your own', test: (s) => s.adopted >= 1 },
  { key: 'clever-pet', icon: '🎪', name: 'Clever Pet', text: 'See your pet do 10 tricks', test: (s) => s.tricks >= 10 },
  { key: 'pet-pal', icon: '💞', name: 'Pet Pal', text: "Pet a friend's pet", test: (s) => s.petpals >= 1 },
  { key: 'whale-watcher', icon: '🐳', name: 'Whale Watcher', text: 'See a whale blow water', test: (s) => s.spouts >= 1 },
  { key: 'belly-slide', icon: '🐧', name: 'Belly Slide', text: 'See a penguin slide on its tummy', test: (s) => s.slides >= 1 },
  { key: 'giddy-up', icon: '🏇', name: 'Giddy-Up!', text: 'Ride a big animal', test: (s) => s.rides >= 1 },
  { key: 'sea-rider', icon: '🌊', name: 'Sea Rider', text: 'Ride a dolphin or the whale', test: (s) => s.searides >= 1 },
  { key: 'chatty', icon: '💬', name: 'Chatty', text: 'Say 10 things to friends', test: (s) => s.said >= 10 },
  { key: 'dancer', icon: '💃', name: 'Dancer', text: 'Dance 5 times', test: (s) => s.danced >= 5 },
  { key: 'visitor', icon: '✈️', name: 'Visitor', text: "Visit a friend's island", test: (s) => s.visits >= 1 },
  { key: 'party-host', icon: '🏝️', name: 'Party Host', text: 'Have a friend visit your island', test: (s) => s.guests >= 1 },
  { key: 'swimmer', icon: '🏊', name: 'Swimmer', text: 'Go for a swim', test: (s) => s.swims >= 1 },
  { key: 'high-flyer', icon: '🎈', name: 'High Flyer', text: 'Fly way up high', test: (s) => s.highest >= 60 },
  { key: 'night-owl', icon: '🦉', name: 'Night Owl', text: 'Stay up to see the stars', test: (s) => s.nights >= 1 },
  { key: 'rainbow', icon: '🌈', name: 'Rainbow Watcher', text: 'See a rainbow', test: (s) => s.rainbows >= 1 },
  { key: 'explorer', icon: '🧭', name: 'Explorer', text: 'Walk 1,000 steps', test: (s) => s.steps >= 1000 },
  { key: 'globetrotter', icon: '🌍', name: 'Globetrotter', text: 'Walk 50,000 steps', test: (s) => s.steps >= 50000 },
  { key: 'world-walker', icon: '🗺️', name: 'World Walker', text: 'Walk 500,000 steps', test: (s) => s.steps >= 500000 },
  { key: 'monster-popper', icon: '👾', name: 'Monster Popper', text: 'Pop 10 monsters', test: (s) => s.popped >= 10 },
  { key: 'monster-master', icon: '🥊', name: 'Monster Master', text: 'Pop 500 monsters', test: (s) => s.popped >= 500 },
  { key: 'king-bop', icon: '👑', name: 'King Bop', text: 'Pop 777 monsters', test: (s) => s.popped >= 777 },
  { key: 'monster-legend', icon: '🦖', name: 'Monster Legend', text: 'Pop 5,000 monsters', test: (s) => s.popped >= 5000 },
  { key: 'critical-hit', icon: '🎯', name: 'Critical Hit!', text: 'Land a critical hit', test: (s) => s.crits >= 1 },
  { key: 'lucky-swings', icon: '🍀', name: 'Lucky Swings', text: 'Land 100 critical hits', test: (s) => s.crits >= 100 },
  { key: 'beast-hunter', icon: '🏹', name: 'Beast Hunter', text: 'Pop 10 beasts: a Shadow Wolf, a Cyclops, a Rumble Rex and the like', test: (s) => s.beasts >= 10, goal: 10, of: 'beasts' },
  { key: 'beast-legend', icon: '🐲', name: 'Beast Legend', text: 'Pop 200 beasts', test: (s) => s.beasts >= 200, goal: 200, of: 'beasts' },
  // What popped monsters dropped, picked up (or come to you by itself: loot.js).
  { key: 'finders-keepers', icon: '🪙', name: 'Finders Keepers', text: 'Pick up 25 things monsters dropped', test: (s) => s.loot >= 25, goal: 25, of: 'loot' },
  { key: 'treasure-magnet', icon: '🧲', name: 'Treasure Magnet', text: 'Pick up 1,000 things monsters dropped', test: (s) => s.loot >= 1000, goal: 1000, of: 'loot' },
  { key: 'driver', icon: '🚗', name: 'Beep Beep!', text: 'Drive a car, a boat, a digger or a mine cart', test: (s) => s.drives >= 1 },
  { key: 'tunneler', icon: '🚜', name: 'Tunnel Digger', text: 'Dig 100 blocks with the digger', test: (s) => s.drilled >= 100 },
  { key: 'mine-train', icon: '🚃', name: 'Mine Train', text: 'Roll 100 blocks along the rails in a mine cart', test: (s) => s.railed >= 100 },
  { key: 'loop-the-loop', icon: '🎢', name: 'Loop the Loop', text: 'Ride the roller coaster all the way round 5 times', test: (s) => s.coasters >= 5 },
  { key: 'going-up', icon: '🛗', name: 'Going Up!', text: 'Ride an elevator', test: (s) => s.lifts >= 1 },
  { key: 'moving-stairs', icon: '↗️', name: 'Moving Stairs', text: 'Ride an escalator', test: (s) => s.escalators >= 1 },
  { key: 'speed-walker', icon: '➡️', name: 'Speed Walker', text: 'Ride a moving walkway', test: (s) => s.walkways >= 1 },
  { key: 'boing', icon: '🦘', name: 'Boing Boing!', text: 'Bounce 20 times on a trampoline', test: (s) => s.bounces >= 20 },
  { key: 'camp-out', icon: '⛺', name: 'Camp Out', text: 'Be in a tent at night', test: (s) => s.campouts >= 1 },
  { key: 'flag-raiser', icon: '🚩', name: 'Flag Raiser', text: 'Free a monster camp on Adventure Isle', test: (s) => s.freed >= 1 },
  { key: 'camp-liberator', icon: '🎖️', name: 'Camp Liberator', text: 'Free 50 monster camps on Adventure Isle', test: (s) => s.freed >= 50 },
  { key: 'freedom-legend', icon: '🕊️', name: 'Freedom Legend', text: 'Free 500 monster camps on Adventure Isle', test: (s) => s.freed >= 500 },
  { key: 'helping-hand', icon: '🤝', name: 'Helping Hand', text: 'Help a dizzy friend up', test: (s) => s.helped >= 1 },
  { key: 'island-hero', icon: '👑', name: 'Island Hero', text: 'Pop the boss and win a stage of Adventure Isle', test: (s) => s.kings >= 1 },
  { key: 'grumble-buster', icon: '🏆', name: 'Grumble Buster', text: 'Pop the boss and win 10 stages of Adventure Isle', test: (s) => s.kings >= 10 },
  { key: 'king-of-kings', icon: '🫅', name: 'King of Kings', text: 'Pop the boss and win 100 stages of Adventure Isle', test: (s) => s.kings >= 100 },
  { key: 'tower-builder', icon: '🗼', name: 'Tower Builder', text: 'Build a tower on a tower defense island', test: (s) => s.towers >= 1 },
  { key: 'star-keeper', icon: '🌟', name: 'Star Keeper', text: 'See off every wave on a tower defense island', test: (s) => s.defended >= 1 },
  { key: 'fortress-guard', icon: '🛡️', name: 'Fortress Guard', text: 'See off every wave on 5 tower defense islands', test: (s) => s.defended >= 5 },
  { key: 'unbreakable', icon: '🪨', name: 'Unbreakable', text: 'See off every wave on 50 tower defense islands', test: (s) => s.defended >= 50 },
  { key: 'home-sweet-home', icon: '🛋️', name: 'Home Sweet Home', text: 'Put down 10 pieces of furniture', test: (s) => s.furnished >= 10 },
  { key: 'pompeii', icon: '🌋', name: 'Pompeii', text: 'Stamp 10 cozy houses on a volcano island', test: (s) => s.volcanohouses >= 10, goal: 10, of: 'volcanohouses' },
  { key: 'comfy', icon: '🪑', name: 'Comfy Spot', text: 'Sit on a chair or a sofa, or lie down in a bed', test: (s) => s.sat >= 1 },
  { key: 'tea-party', icon: '🫖', name: 'Tea Party', text: 'Sit down to tea with a friend', test: (s) => s.teas >= 1 },
  { key: 'make-a-wish', icon: '🎂', name: 'Make a Wish', text: 'Blow out the candles on a birthday cake', test: (s) => s.wishes >= 1 },
  { key: 'piece-of-cake', icon: '🍰', name: 'Piece of Cake', text: 'Eat 8 slices of birthday cake', test: (s) => s.slices >= 8 },
  { key: 'sweet-tooth', icon: '🍩', name: 'Sweet Tooth', text: 'Eat 10 real sweets', test: (s) => s.sweets >= 10 },
  { key: 'taste-tester', icon: '🍰', name: 'Taste Tester', text: `Taste all ${SWEET_KINDS.length} kinds of real sweets`, test: (s) => SWEET_KINDS.every((k) => s[tastedKey(k)] > 0) },
  { key: 'good-appetite', icon: '🍽️', name: 'Good Appetite', text: 'Eat or drink 10 real things from the Food tab', test: (s) => s.foods >= 10 },
  ...[
    ['fruit-basket', '🍓', 'Fruit Basket', 'kinds of real fruit'],
    ['eat-your-greens', '🥦', 'Eat Your Greens', 'kinds of real vegetables'],
    ['head-chef', '🍜', 'Head Chef', 'real dishes'],
    ['cheers', '🧋', 'Cheers!', 'real drinks'],
  ].map(([key, icon, name, what], i) => ({ key, icon, name, text: `Taste all ${FOOD_GROUPS[i].kinds.length} ${what}`, test: (s) => FOOD_GROUPS[i].kinds.every((k) => s[tastedKey(k)] > 0) })),
  { key: 'golden-touch', icon: '🧈', name: 'Golden Touch', text: 'Get a Golden Brick', test: (s) => s[gotKey(BLOCKS[GOLD_BRICK].key)] >= 1 },
  { key: 'crown-jewels', icon: '👑', name: 'Crown Jewels', text: 'Get a brick of every jewel, the diamond one too', test: (s) => JEWEL_BRICKS.every((id) => s[gotKey(BLOCKS[id].key)] >= 1) },
  { key: 'house-nibbler', icon: '🍫', name: 'House Nibbler', text: 'Take 20 bites out of candy bricks', test: (s) => s.bites >= 20 },
  { key: 'surprise', icon: '🎁', name: 'Surprise!', text: 'Open 5 presents', test: (s) => s.presents >= 5 },
  { key: 'merry-christmas', icon: '🎅', name: 'Merry Christmas', text: 'Get a present from Santa Claus in December', test: (s) => s.santa >= 1 },
  { key: 'nice-list', icon: '📜', name: 'On the Nice List', text: 'Get 10 presents from Santa Claus', test: (s) => s.santa >= 10 },
  { key: 'sweet-dreams', icon: '🪶', name: 'Sweet Dreams', text: 'Get a dreamcatcher from Santa Claus', test: (s) => DREAMS.some((p) => s[gotKey(p.key)] >= 1) },
  { key: 'pop-pop-pop', icon: '🎈', name: 'Pop Pop Pop!', text: 'Pop 20 balloons', test: (s) => s.balloons >= 20 },
  { key: 'all-aboard', icon: '🚌', name: 'All Aboard!', text: 'Ride along in a bus or a ferry a friend is driving', test: (s) => s.along >= 1 },
  { key: 'up-up-away', icon: '🚁', name: 'Up, Up and Away!', text: 'Fly a helicopter, a hot-air balloon or a dragon', test: (s) => s.flights >= 1 },
  { key: 'game-on', icon: '🕹️', name: 'Game On', text: 'Play a mini-game at an arcade machine', test: (s) => s.arcade >= 1 },
  { key: 'blob-bopper', icon: '👾', name: 'Blob Bopper', text: 'Bop 50 blobs on Bop-a-Blob', test: (s) => s.blobpops >= 50 },
  { key: 'blob-champion', icon: '🥇', name: 'Blob Champion', text: 'Bop 1,000 blobs on Bop-a-Blob', test: (s) => s.blobpops >= 1000 },
  { key: 'blob-legend', icon: '💥', name: 'Blob Legend', text: 'Bop 10,000 blobs on Bop-a-Blob', test: (s) => s.blobpops >= 10000 },
  { key: 'quick-hands', icon: '🙌', name: 'Quick Hands', text: 'Catch 50 sticks on Catching Sticks', test: (s) => s.sticks >= 50 },
  { key: 'lightning-hands', icon: '⚡', name: 'Lightning Hands', text: 'Catch 1,000 sticks on Catching Sticks', test: (s) => s.sticks >= 1000 },
  { key: 'all-ten', icon: '🔟', name: 'All Ten!', text: 'Catch all ten sticks in a round of Catching Sticks', test: (s) => s.tensticks >= 1 },
  { key: 'hide-and-seek', icon: '🙈', name: 'Ready or Not', text: 'Play a round of hide and seek', test: (s) => s.hideseek >= 1 },
  { key: 'super-hider', icon: '🫣', name: 'Super Hider', text: 'Stay hidden until the end of a round of hide and seek', test: (s) => s.hidden >= 1 },
  { key: 'sharp-eyes', icon: '🔍', name: 'Sharp Eyes', text: 'Find 10 friends playing hide and seek', test: (s) => s.seekfound >= 10 },
  { key: 'capsule-toy', icon: '🎁', name: 'Capsule Surprise', text: 'Turn a gashapon machine for a capsule toy', test: (s) => s.capsules >= 1 },
  { key: 'full-set', icon: '🐉', name: 'Full Set', text: 'Collect every capsule toy, the super rare ones too', test: (s) => s.capsuletoys >= TOYS.length },
  { key: 'monster-figure', icon: '👾', name: 'Monster Catcher', text: 'Get a monster figure out of a Monster Gashapon on Adventure Isle', test: (s) => s.monsterfigs >= 1 },
  { key: 'chest-hunter', icon: '🗝️', name: 'Chest Hunter', text: 'Open 10 treasure chests on Adventure Isle', test: (s) => s.chests >= 10, goal: 10, of: 'chests' },
  { key: 'great-thief', icon: '👑', name: 'Great Thief', text: 'Open 1,000 treasure chests on Adventure Isle', test: (s) => s.chests >= 1000, goal: 1000, of: 'chests' },
  { key: 'soul-part', icon: '🧩', name: 'A Piece of Legend', text: 'Find a part of a soul weapon in a treasure chest on Adventure Isle', test: (s) => s.parts >= 1 },
  { key: 'soul-smith', icon: '⚒️', name: 'Soul Smith', text: 'Put a soul weapon together at the Soul Forge', test: (s) => s.forged >= 1 },
  { key: 'soul-keeper', icon: '👻', name: 'Soul Keeper', text: 'Beat the soul of a weapon to make it yours', test: (s) => s.souls >= 1 },
  { key: 'soul-fusion', icon: '💫', name: 'Two Souls in One', text: 'Combine two soul weapons into one', test: (s) => s.soulmax >= 2 },
  { key: 'six-souls', icon: '💞', name: 'Six Souls in One', text: 'Combine six soul weapons into one', test: (s) => s.soulmax >= 6, goal: 6, of: 'soulmax' },
  { key: 'seven-souls', icon: '💗', name: 'Seven Souls in One', text: 'Combine seven soul weapons into one', test: (s) => s.soulmax >= 7, goal: 7, of: 'soulmax' },
  { key: 'eight-souls', icon: '💓', name: 'Eight Souls in One', text: 'Combine eight soul weapons into one', test: (s) => s.soulmax >= 8, goal: 8, of: 'soulmax' },
  { key: 'everheart', icon: '💖', name: 'Everheart', text: 'Combine all nine soul weapons into one', test: (s) => s.soulmax >= 9, goal: 9, of: 'soulmax' },
  { key: 'swapsies', icon: '🤝', name: 'Swapsies', text: 'Trade parts of soul weapons with a friend on Adventure Isle', test: (s) => s.trades >= 1 },
  { key: 'monster-collector', icon: '👑', name: 'Monster Collector', text: 'Collect every monster figure, King Grumble too', test: (s) => s.monstertoys >= MONSTER_FIGURES.length },
  { key: 'channel-surfer', icon: '📺', name: 'Channel Surfer', text: `Flip through ${CHANNELS.length} channels on a TV`, test: (s) => s.channels >= CHANNELS.length },
  { key: 'little-artist', icon: '🎨', name: 'Little Artist', text: 'Draw 25 strokes on a drawing board', test: (s) => s.strokes >= 25 },
  { key: 'go-player', icon: '⚫', name: 'Go Player', text: 'Play a whole game of Go at a Go board', test: (s) => s.gogames >= 1 },
  { key: 'go-winner', icon: '⚪', name: 'Go Winner', text: 'Win a game of Go', test: (s) => s.gowins >= 1 },
  { key: 'go-master', icon: '🏯', name: 'Go Master', text: 'Win 10 games of Go', test: (s) => s.gowins >= 10 },
  { key: 'five-in-a-row', icon: '⭕', name: 'Five in a Row', text: 'Win a game of Gomoku at a Go board', test: (s) => s.gomokuwins >= 1 },
  { key: 'gomoku-champ', icon: '🎖️', name: 'Gomoku Champ', text: 'Win 10 games of Gomoku', test: (s) => s.gomokuwins >= 10 },
  { key: 'piano-star', icon: '🎹', name: 'Piano Star', text: 'Play a whole song on a piano', test: (s) => s.tunes >= 1 },
  { key: 'concert-pianist', icon: '🎼', name: 'Concert Pianist', text: 'Play 25 whole songs on a piano', test: (s) => s.tunes >= 25 },
  { key: 'maestro', icon: '🎻', name: 'Maestro', text: 'Play 200 whole songs on a piano', test: (s) => s.tunes >= 200 },
  { key: 'sharp-memory', icon: '🃏', name: 'Sharp Memory', text: 'Find 25 pairs on Picture Pairs', test: (s) => s.pairsfound >= 25 },
  { key: 'memory-master', icon: '🧩', name: 'Memory Master', text: 'Find 500 pairs on Picture Pairs', test: (s) => s.pairsfound >= 500 },
  { key: 'perfect-recall', icon: '🔮', name: 'Perfect Recall', text: 'Find 5,000 pairs on Picture Pairs', test: (s) => s.pairsfound >= 5000 },
  { key: 'quiz-whiz', icon: '🧠', name: 'Quiz Whiz', text: 'Finish a class at school', test: (s) => s.quizzes >= 1 },
  { key: 'quiz-perfect', icon: '💯', name: 'Perfect Score', text: 'Get every answer right in a class at school', test: (s) => s.quizperfect >= 1 },
  { key: 'brainiac', icon: '🎓', name: 'Brainiac', text: 'Get every answer right in 10 classes at school', test: (s) => s.quizperfect >= 10 },
  { key: 'genius', icon: '🧑‍🎓', name: 'Genius', text: 'Get every answer right in 100 classes at school', test: (s) => s.quizperfect >= 100 },
  { key: 'little-chef', icon: '🧑‍🍳', name: 'Little Chef', text: 'Cook a dish in a cooking class at a stove', test: (s) => s.dishes >= 1 },
  { key: 'master-chef', icon: '🎂', name: 'Master Chef', text: 'Cook 25 dishes in cooking classes', test: (s) => s.dishes >= 25 },
  { key: 'bookworm', icon: '📚', name: 'Bookworm', text: 'Finish studying a workbook at a study desk', test: (s) => s.studies >= 1 },
  { key: 'by-heart', icon: '💡', name: 'Know It by Heart', text: 'Know 25 facts or words by heart from studying', test: (s) => s.byheart >= 25 },
  { key: 'star-student', icon: '📝', name: 'Star Student', text: 'Know 100 facts or words by heart from studying', test: (s) => s.byheart >= 100 },
  { key: 'photographer', icon: '📸', name: 'Photographer', text: 'Take 5 photos', test: (s) => s.photos >= 5 },
  { key: 'little-farmer', icon: '🧑‍🌾', name: 'Little Farmer', text: 'Pick a vegetable you grew', test: (s) => s.harvested >= 1 },
  { key: 'splish-splash', icon: '🚿', name: 'Splish Splash', text: 'Water farmland with the watering can', test: (s) => s.watered >= 1 },
  { key: 'bumper-crop', icon: '🌾', name: 'Bumper Crop', text: 'Pick 100 vegetables', test: (s) => s.harvested >= 100 },
  { key: 'harvest-champion', icon: '🏅', name: 'Harvest Champion', text: 'Pick 1,000 vegetables', test: (s) => s.harvested >= 1000 },
  { key: 'farm-tycoon', icon: '🌽', name: 'Farm Tycoon', text: 'Pick 10,000 vegetables', test: (s) => s.harvested >= 10000 },
  { key: 'gone-fishing', icon: '🎣', name: 'Gone Fishing', text: 'Catch a fish', test: (s) => s.fished >= 1 },
  { key: 'angler', icon: '🐟', name: 'Angler', text: 'Catch 25 fish', test: (s) => s.fished >= 25 },
  { key: 'big-one', icon: '🎏', name: 'The Big One', text: 'Catch a fish 40 cm long', test: (s) => s.fishcm >= 40 },
  { key: 'master-angler', icon: '🐳', name: 'Master Angler', text: 'Catch 250 fish', test: (s) => s.fished >= 250 },
  { key: 'escape-artist', icon: '🔐', name: 'Escape Artist', text: 'Escape from an escape house 3 times', test: (s) => s.escapes >= 3, goal: 3, of: 'escapes' },
  { key: 'speed-racer', icon: '🏎️', name: 'Speed Racer', text: 'Drive 10 laps round a race track', test: (s) => s.laps >= 10, goal: 10, of: 'laps' },
  { key: 'sky-racer', icon: '🐉', name: 'Sky Racer', text: 'Fly 10 laps round a dragon race course', test: (s) => s.skylaps >= 10, goal: 10, of: 'skylaps' },
  { key: 'fish-treat', icon: '🐟', name: 'Fish for Dragons', text: 'Bring a racing dragon to the Fish Café 5 times', test: (s) => s.dragonfish >= 5, goal: 5, of: 'dragonfish' },
  { key: 'good-night-dragon', icon: '🏨', name: 'Sleep Tight, Dragon', text: 'Bring a racing dragon to the Dragon Hotel 3 times', test: (s) => s.dragonnaps >= 3, goal: 3, of: 'dragonnaps' },
  // On a Real Snow Island (shared/snow/).
  { key: 'snowman-builder', icon: '⛄', name: 'A Friend Made of Snow', text: 'Stack snowballs into a snowman, and give it a carrot for a nose', test: (s) => s.snowmen >= 1 },
  { key: 'snow-angel', icon: '👼', name: 'Snow Angel', text: 'Make a snow angel in deep snow', test: (s) => s.angels >= 1 },
  { key: 'igloo-builder', icon: '🛖', name: 'Igloo Builder', text: 'Build a whole igloo of snow bricks', test: (s) => s.igloos >= 1 },
  { key: 'snowball-fight', icon: '❄️', name: 'Snowball Fight', text: 'Throw 25 snowballs', test: (s) => s.snowballs >= 25, goal: 25, of: 'snowballs' },
  { key: 'snow-sculptor', icon: '🧊', name: 'Snow Sculptor', text: 'Shape snow 200 times', test: (s) => s.snowwork >= 200, goal: 200, of: 'snowwork' },
  { key: 'race-champion', icon: '🏆', name: 'Race Champion', text: 'Win a race on a racing island, or a dragon race', test: (s) => s.racewins >= 1 },
  { key: 'tornado', icon: '🌪️', name: 'Storm Chaser', text: 'Get swept up by a tornado', test: (s) => s.tornadoes >= 1 },
  { key: 'typist', icon: '⌨️', name: 'Little Typist', text: 'Finish 10 typing lessons at a computer', test: (s) => s.typed >= 10, goal: 10, of: 'typed' },
  { key: 'speedy-fingers', icon: '⚡', name: 'Speedy Fingers', text: 'Type 20 words a minute in a typing lesson', test: (s) => s.typewpm >= 20 },
  { key: 'word-rain', icon: '🌧️', name: 'Word Catcher', text: 'Pop 25 words in one game of Word Rain', test: (s) => s.rainbest >= 25 },
  { key: 'robot-maker', icon: '🤖', name: 'Robot Maker', text: 'Run 10 programs on a robot you built at a robot kit', test: (s) => s.robotruns >= 10, goal: 10, of: 'robotruns' },
  { key: 'first-share', icon: '📈', name: 'First Share', text: 'Buy a share of a company at the stock market', test: (s) => s.stockbuys >= 1 },
  { key: 'buy-low', icon: '💹', name: 'Buy Low, Sell High', text: 'Sell shares for more than you paid', test: (s) => s.stockwins >= 1 },
  { key: 'every-basket', icon: '🧺', name: 'Every Basket', text: 'Own shares of 8 different companies at once', test: (s) => s.stocksheld >= 8, goal: 8, of: 'stocksheld' },
  { key: 'around-the-world', icon: '🌏', name: 'Around the World', text: 'Own shares in Seoul, Tokyo and New York at once', test: (s) => s.stockworld >= 3 },
  { key: 'bull-run', icon: '🐂', name: 'Bull Run', text: 'Make 1,000 coins of profit selling shares', test: (s) => s.stockgain >= 1000, goal: 1000, of: 'stockgain' },
  { key: 'stock-tycoon', icon: '🏦', name: 'Stock Tycoon', text: 'Make 25,000 coins of profit selling shares', test: (s) => s.stockgain >= 25000, goal: 25000, of: 'stockgain' },
  { key: 'skip-to-it', icon: '🪢', name: 'Skip to It', text: 'Jump over a jump rope 10 times in a row', test: (s) => s.ropebest >= 10, goal: 10, of: 'ropebest' },
  { key: 'rope-champ', icon: '🏅', name: 'Rope Champ', text: 'Jump over a jump rope 100 times in a row', test: (s) => s.ropebest >= 100, goal: 100, of: 'ropebest' },
  // A legend of its own: every coin you have ever earned, from anywhere.
  { key: 'millionaire', icon: '💰', name: 'Millionaire', text: 'Earn 1,000,000 coins in all', test: (s) => s.earned >= 1000000, goal: 1000000, of: 'earned' },
  // The only sticker that asks how many you have, rather than what you have
  // done: how far there is to go is your stickers, not a count (stickers of
  // yours). Awarded by the profile itself, so it is there whatever else you
  // did — and one who was already at 99 gets it the next time they play.
  { key: 'sticker-collector', icon: '🌟', name: 'Sticker Collector', text: 'Earn 99 stickers', test: (s, stickers) => stickers >= 99, goal: 99, of: 'stickers', readsStickers: true },
];

// The monster collection of Adventure Isle (adventure.js MONSTER_BOOK):
// every kind of monster, the easiest first (the bosses last, in the order
// of the chapters they hold: bosses.js), each counted twice, as seen
// (seen<kind>, 1 once you have) and as popped (pop<kind>, how many).
export const MONSTER_LOG = ['blob', 'snapper', 'cub', 'mosquito', 'skybat', 'balloon', 'jelly', 'saucer', 'spiky', 'mole', 'shroom', 'gummy', 'spider', 'big', 'yeti', 'knight', 'ghost', 'mummy', 'rattle', 'wolf', 'hawk', 'golem', 'stinger', 'mimic', 'woodmimic', 'goldmimic', 'queen', 'wizard', 'oak', 'cyclops', 'hydra', 'rex', 'clawbeard', 'puffcap', 'frostfang', 'gumbo', 'scarabold', 'bogmaw', 'glimmershell', 'baronboo', 'moltok', 'sprocket', 'nimbus', 'king', 'dotty', 'bushytail', 'bumble', 'blendalot', 'inkwell', 'mochi', 'grizzle', 'fox', 'boar', 'raven', 'falcon', 'wisp', 'ironclaw', 'bramblepaw', 'gnasher', 'curlhorn', 'murk', 'nest', 'bluster', 'shadowpaw', 'coralclaw', 'embermane', 'frostantler', 'gloomwing'];
export const seenKey = (kind) => `seen${kind}`;
export const popKey = (kind) => `pop${kind}`;
// The 🐟 Fish Dictionary (ui.js fishDialog): every kind of fish there is
// to catch (fishing.js FISH_KINDS), counted as caught<kind>. Kept with
// the other counts, so a kind caught on one device is caught on them all.
export const caughtKey = (kind) => `caught${kind}`;
// Every kind of real sweet eaten (sweets.js SWEET_KINDS), and of real food and
// drink (food.js FOOD_KINDS), counted as
// tasted<kind>, its dashes left out: a count's name is letters only.
export const tastedKey = (kind) => `tasted${kind.replaceAll('-', '')}`;
// Every special brick and dreamcatcher ever yours (special.js PIECES), bought or
// from Santa, counted as got<key>, its dashes left out too.
export const gotKey = (key) => `got${key.replaceAll('-', '')}`;

// The episodes of the isle's story told to their end with you there
// (isle-story.js toldKey: toldstar, toldrainbow) are counted too: the first
// one told is the ticket to the second.
export const TOLD_KEYS = EPISODES.map((e) => toldKey(e.n));

export const STAT_KEYS = ['placed', 'picked', 'painted', 'hills', 'stamps', 'planted', 'sprouts', 'fruit', 'shells', 'stars', 'gems', 'diamonds', 'petted', 'fed', 'invited', 'perched', 'adopted', 'tricks', 'petpals', 'spouts', 'slides', 'rides', 'searides', 'drives', 'drilled', 'railed', 'lifts', 'escalators', 'walkways', 'stockbuys', 'stockwins', 'stockgain', 'stocksheld', 'stockworld', 'wishes', 'slices', 'presents', 'balloons', 'sweets', 'foods', 'bites', 'santa', 'reindeer', 'bounces', 'ropejumps', 'ropebest', 'campouts', 'toasted', 'freed', 'helped', 'kings', 'queens', 'beasts', 'towers', 'defended', 'said', 'danced', 'visits', 'guests', 'swims', 'highest', 'nights', 'rainbows', 'steps', 'popped', 'loot', 'crits', 'furnished', 'volcanohouses', 'sat', 'along', 'flights', 'teas', 'arcade', 'blobpops', 'pairsfound', 'sticks', 'tensticks', 'hideseek', 'hidden', 'seekfound', 'capsules', 'capsuletoys', 'monsterfigs', 'monstertoys', 'chests', 'keys', 'parts', 'forged', 'souls', 'fused', 'soulmax', 'trades', 'notes', 'tunes', 'channels', 'strokes', 'gogames', 'gowins', 'gomokugames', 'gomokuwins', 'quizzes', 'quizright', 'quizperfect', 'dishes', 'cookright', 'studies', 'studyright', 'byheart', 'photos', 'sown', 'harvested', 'watered', 'pearls', 'islands', 'laps', 'skylaps', 'dragonfish', 'dragonnaps', 'snowwork', 'snowballs', 'snowmen', 'angels', 'igloos', 'races', 'racewins', 'escapes', 'tornadoes', 'coasters', 'typed', 'typewpm', 'rainbest', 'robotruns', 'fished', 'fishcm', 'earned', ...TOLD_KEYS, ...MONSTER_LOG.flatMap((k) => [seenKey(k), popKey(k)]), ...FISH_KINDS.map((c) => caughtKey(c.key)), ...[...SWEET_KINDS, ...FOOD_KINDS].map(tastedKey), ...PIECES.map((p) => gotKey(p.key))];
