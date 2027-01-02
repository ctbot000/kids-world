// You: your name and look, your settings, your basket of treasures, and the
// stickers you have earned. Kept on this device, and copied to the keeper
// (see keeper.js) unless that is switched off. Logged in, you are the same on
// every device: what another one sent the keeper is merged in here.
//
// The shared isle keeps a profile of its own under its own key (see main.js):
// a world of its own, so what you earn and carry there stays apart from all
// this, and never goes to the keeper.
import { COLLECTABLES, TOY_BRICKS, GRASS, DIRT, STONE, PLANKS, GLASS, TULIP, LAMP } from './shared/blocks.js';
import { claimDaily, cleanDaily, dailyReward, dayKey } from './shared/daily.js';
import { addToGallery, cleanGallery, removeFromGallery } from './shared/drawing.js';
import { drawToy, GASHA_PRICE, MONSTER_FIGURES, MONSTER_PRICE, TOY_MAX, TOYS, toysFound } from './shared/gashapon.js';
import { mergeProfiles } from './shared/keeper.js';
import { progressOf } from './shared/levels.js';
import { cleanBeaten } from './shared/isle-story.js';
import { AUTO_TOKEN, AUTO_TOKENS_MAX, cleanAutoTokens, CLOTHES, canPay, cleanCoins, cleanGear, cleanTames, cleanKeys, cleanPotions, COINS_MAX, KEYS_MAX, fixPrice, ISLAND_PRICE, isAimed, isBroken, ladderOf, lookWithGear, nextLevel, ownedAimed, ownedWeapons, ownsWeapon, POTION, sale, SEED_PACK, seedPrice, usesLeft, WEAPONS, weaponOf, wornWeapon } from './shared/shop.js';
import { buying, companiesHeld, marketsHeld, oldSharesPaid, selling, splitting } from './shared/stocks.js';
import { addPieces, cleanLent, PIECE_MAX, pieceInfo } from './shared/special.js';
import { canForge, drawPart, forge, fuse, MELT_COINS, meltPart, partsFound, pickedSoul, SOUL_KEY, soulsIn, soulWeapon, split, takePart, tradeParts, winSoul } from './shared/souls.js';
import { cleanGive } from './shared/trades.js';
import { gotKey, STAT_KEYS, STICKERS } from './shared/stickers.js';
import { cleanLook, cleanPets, isValidName, randomLook, randomName } from './shared/words.js';
import { load, save } from './storage.js';

export { STICKERS };

export const DEFAULT_HOTBAR = [GRASS, DIRT, STONE, PLANKS, GLASS, TOY_BRICKS[0], TOY_BRICKS[2], TOY_BRICKS[7], TULIP, LAMP];

export const DEFAULT_SETTINGS = { music: 0.5, sound: 0.8, studs: true, autoJump: true, map: true, readAloud: false, quality: 'auto', keeper: true };

function clean(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const settings = { ...DEFAULT_SETTINGS, ...(p.settings && typeof p.settings === 'object' ? p.settings : {}) };
  const basket = {};
  for (const c of COLLECTABLES) basket[c.key] = Number.isInteger(p.basket?.[c.key]) && p.basket[c.key] > 0 ? Math.min(999, p.basket[c.key]) : 0;
  const stats = {};
  for (const k of STAT_KEYS) stats[k] = Number.isFinite(p.stats?.[k]) ? p.stats[k] : 0;
  const hotbar = Array.isArray(p.hotbar) && p.hotbar.length === DEFAULT_HOTBAR.length && p.hotbar.every(Number.isInteger) ? p.hotbar : [...DEFAULT_HOTBAR];
  const look = p.look ? cleanLook(p.look) : randomLook();
  return {
    name: isValidName(p.name) ? p.name : randomName(),
    look,
    // The pets you have had, each as you left it (the one with you too, from
    // before they were kept).
    pets: withPet(cleanPets(p.pets), look.pet),
    settings,
    basket,
    // With what any shares of the market's first, make-believe companies cost:
    // they are gone, and nobody loses by it.
    coins: cleanCoins((Number.isInteger(p.coins) ? p.coins : 0) + oldSharesPaid(p.gear?.stocks)),
    potions: cleanPotions(p.potions),
    // Keys for Adventure Isle's treasure chests (treasure.js), earned by
    // solving quizzes there: only ever in the isle's own world of you.
    keys: cleanKeys(p.keys),
    // Golden keys, for the isle's golden chests: earned only by the quiz
    // after a whole stage is won.
    gkeys: cleanKeys(p.gkeys),
    // 🤖 Auto Tokens (shop.js AUTO_TOKEN), and the chapters of the isle's
    // story you have beaten, where they can be used: the isle's too.
    autos: cleanAutoTokens(p.autos),
    beaten: cleanBeaten(p.beaten, p.stats),
    // The stage the last token went on (useAuto). Kept on this device only.
    autoAt: typeof p.autoAt === 'string' ? p.autoAt.slice(0, 60) : '',
    gear: cleanGear(p.gear),
    stats,
    stickers: p.stickers && typeof p.stickers === 'object' ? p.stickers : {},
    // Your 🎁 daily reward: the day you last took it and how many days in a
    // row (shared/daily.js).
    daily: cleanDaily(p.daily),
    gallery: cleanGallery(p.gallery),
    tokens: p.tokens && typeof p.tokens === 'object' ? p.tokens : {},
    // Special bricks of yours on the dedicated server's islands (special.js
    // cleanLent). Kept on this device only, as the tokens are.
    lent: cleanLent(p.lent),
    hotbar,
    seenHelp: p.seenHelp === true,
    made: p.made === true,
    // When your name, look, basket, coins, potions, keys or gear last changed: 0 for a profile nobody has
    // touched yet, which loses to any other when two are merged.
    changedAt: oldSharesPaid(p.gear?.stocks) ? Date.now() : Number.isFinite(p.changedAt) && p.changedAt > 0 ? p.changedAt : 0,
  };
}

// Your pets (words.js cleanPets), with this one as it is now.
const withPet = (pets, pet) => (pet ? { ...pets, [pet.kind]: { coat: pet.coat, name: pet.name } } : pets);

// What a weapon taken out with 🎯 goes back to (Profile.handBack): the
// choice from before it (was, aimedOut's), so far as it is still yours —
// the toy weapon picked, the soul weapon picked, and whether it was put away.
const backTo = (g, was) => ({ pick: ownsWeapon(g, was.pick) ? was.pick : '', soul: g.souls.held.includes(was.soul) ? was.soul : '', off: was.off });

export class Profile extends EventTarget {
  // key: what this one is kept under on this device (storage.js) — 'profile'
  // for you, 'adventure' for the shared isle's own world of you.
  constructor(key = 'profile') {
    super();
    this.key = key;
    this.data = clean(load(key, null));
    // A weapon you aim yourself taken out with 🎯 (aimedOut), and what was in
    // your hand before it, for 🎯 again to put back (handBack); or null. On
    // this page only, never saved, and forgotten once you pick another.
    this.beforeAimed = null;
    this.store();
  }

  get name() {
    return this.data.name;
  }

  get look() {
    return this.data.look;
  }

  get settings() {
    return this.data.settings;
  }

  get basket() {
    return this.data.basket;
  }

  // Your XP and level (levels.js), from what you have done.
  get progress() {
    return progressOf(this.data.stats, this.data.stickers);
  }

  // Your look as the island sees it: with your toy weapon and your level.
  get shownLook() {
    return lookWithGear(this.data.look, this.data.gear, this.progress.level);
  }

  update(changes) {
    Object.assign(this.data, changes);
    if ('look' in changes) this.data.pets = withPet(this.data.pets, changes.look?.pet);
    if ('name' in changes || 'look' in changes) this.data.changedAt = Date.now();
    this.store();
    this.dispatchEvent(new CustomEvent('change'));
  }

  // You, as another device of yours left you with the keeper (see
  // mergeProfiles). Returns whether anything here changed.
  merge(kept) {
    if (!kept || typeof kept !== 'object') return false;
    const merged = mergeProfiles(this.data, kept);
    const before = JSON.stringify(this.data);
    Object.assign(this.data, merged);
    if (JSON.stringify(this.data) === before) return false;
    this.store();
    this.dispatchEvent(new CustomEvent('change'));
    this.dispatchEvent(new CustomEvent('basket'));
    this.dispatchEvent(new CustomEvent('gallery'));
    return true;
  }

  // Your gallery of drawings (shared/drawing.js). A picture saved: the
  // picture in it, or { why } it is not ('same', 'full', 'blank').
  saveDrawing(px, island) {
    const { gallery, why } = addToGallery(this.data.gallery, { px, island });
    if (!gallery) return { why };
    this.data.gallery = gallery;
    this.store();
    this.dispatchEvent(new CustomEvent('gallery'));
    return { picture: gallery.items[0] };
  }

  takeDownDrawing(id) {
    this.data.gallery = removeFromGallery(this.data.gallery, id);
    this.store();
    this.dispatchEvent(new CustomEvent('gallery'));
  }

  setting(key, value) {
    this.data.settings[key] = value;
    this.store();
    this.dispatchEvent(new CustomEvent('change'));
  }

  addToBasket(key, n = 1) {
    if (!(key in this.data.basket)) return;
    this.data.basket[key] = Math.max(0, Math.min(999, this.data.basket[key] + n));
    this.data.changedAt = Date.now();
    this.store();
    this.dispatchEvent(new CustomEvent('basket'));
  }

  // The shop (shop.js). Each says whether it happened.
  // Coins that came from somewhere other than selling: the prizes a round
  // at the arcade pays out (see shared/arcade.js).
  // Every coin that comes in counts into a lifetime total (the 💰 Millionaire
  // sticker at a million), which spending never lowers.
  earn(n = 0) {
    if (n <= 0) return;
    this.data.coins = Math.min(COINS_MAX, this.data.coins + n);
    this.count('earned', n);
    this.shopped();
  }

  // Your 🎁 daily reward (shared/daily.js) as it waits: { run, coins,
  // bonus }, or null when today's is taken.
  get dailyReward() {
    return dailyReward(this.data.daily);
  }

  // Takes your 🎁 daily reward: { run, coins, bonus }, or null when today's
  // is taken already. The coins are earned, and this is the you changed
  // last (mergeProfiles), so no other device of yours takes it again.
  claimDaily() {
    const got = claimDaily(this.data.daily);
    if (!got) return null;
    this.data.daily = got.daily;
    this.earn(got.coins);
    return got;
  }

  // Coins spent on a Grow Island (grow.js): its land, its blocks and the
  // friends brought to it. Says whether there were enough; force: take what
  // there is anyway (the island said yes to what had been checked before).
  pay(n, { force = false } = {}) {
    if (!(n > 0)) return true;
    if (this.data.coins < n && !force) return false;
    this.data.coins = Math.max(0, this.data.coins - n);
    this.shopped();
    return true;
  }

  // Coins back for what was taken back (Undo on a Grow Island): your own,
  // so not counted as earned.
  refund(n) {
    if (!(n > 0)) return;
    this.data.coins = Math.min(COINS_MAX, this.data.coins + n);
    this.shopped();
  }

  sell(key, n = 1) {
    const coins = sale(this.data.basket, key, n);
    if (!coins) return false;
    this.data.basket[key] -= n;
    this.data.coins = Math.min(COINS_MAX, this.data.coins + coins);
    this.count('earned', coins);
    this.shopped();
    return true;
  }

  buy(kind) {
    const next = nextLevel(this.data.gear, kind);
    if (!next || this.data.coins < next.price) return false;
    this.data.coins -= next.price;
    this.data.gear[kind] = next.level;
    delete this.data.gear.off[kind];
    // New skates go on in place of your shoes, and new shoes of your skates.
    const other = { shoes: 'skates', skates: 'shoes' }[kind];
    if (other && this.data.gear[other]) this.data.gear.off[other] = true;
    this.shopped();
    return true;
  }

  // A toy weapon (shop.js WEAPONS), any you do not have yet: paid for in
  // coins, or the Diamond Hammer in diamonds out of the basket, and straight
  // into your hand (choose another any time).
  buyWeapon(key) {
    const w = WEAPONS.find((x) => x.key === key);
    const g = this.data.gear;
    if (!w || ownsWeapon(g, key) || !canPay(this.data, w)) return false;
    if (w.diamonds) this.data.basket.diamond -= w.diamonds;
    else this.data.coins -= w.price;
    g.weapons = WEAPONS.filter((x) => x === w || ownsWeapon(g, x.key)).map((x) => x.key);
    g.weapon = ladderOf(g.weapons);
    delete g.wear[key];
    g.pick.weapon = key;
    g.souls.pick = '';
    delete g.off.weapon;
    this.shopped();
    return true;
  }

  // Clothes (shop.js CLOTHES): bought once, and put straight on.
  buyClothes(key) {
    const c = CLOTHES.find((x) => x.key === key);
    const g = this.data.gear;
    if (!c || g.clothes.includes(key) || this.data.coins < c.price) return false;
    this.data.coins -= c.price;
    g.clothes = CLOTHES.filter((x) => x.key === key || g.clothes.includes(x.key)).map((x) => x.key);
    g.outfit = key;
    this.shopped();
    return true;
  }

  // Put on clothes you have (friends see them at once), or take them off
  // (none: '' or null).
  putOn(key) {
    const g = this.data.gear;
    const outfit = key && g.clothes.includes(key) ? key : '';
    if (key && !outfit) return false;
    g.outfit = outfit;
    this.shopped();
    return true;
  }

  // An HP potion (shop.js POTION): each says whether it happened.
  buyPotion(n = 1) {
    const count = Number.isInteger(n) && n > 0 ? Math.min(n, 999 - this.data.potions) : 0;
    const price = POTION.price * count;
    if (!count || this.data.coins < price) return false;
    this.data.coins -= price;
    this.data.potions += count;
    this.shopped();
    return true;
  }

  // 🤖 Auto Tokens (shop.js AUTO_TOKEN): whether it happened.
  buyAutos(n = 1) {
    const count = Number.isInteger(n) && n > 0 ? n : 0;
    const price = AUTO_TOKEN.price * count;
    if (!count || this.data.autos + count > AUTO_TOKENS_MAX || this.data.coins < price) return false;
    this.data.coins -= price;
    this.data.autos += count;
    this.shopped();
    return true;
  }

  // One spent on a stage (at: which, on which island), unless the last one
  // went on that very stage: whether it may be played by itself now.
  useAuto(at) {
    if (this.data.autoAt === at) return true;
    if (this.data.autos < 1) return false;
    this.data.autos--;
    this.data.autoAt = at;
    this.shopped();
    return true;
  }

  // A chapter of the isle's story beaten (its key).
  beat(key) {
    if (this.data.beaten.includes(key)) return;
    this.data.beaten = cleanBeaten([...this.data.beaten, key]);
    this.shopped();
  }

  // A pack of a vegetable to plant (shop.js SEED_PACK), into the basket.
  buySeeds(key) {
    const price = seedPrice(key);
    if (!price || this.data.coins < price || !(key in this.data.basket) || this.data.basket[key] > 999 - SEED_PACK) return false;
    this.data.coins -= price;
    this.data.basket[key] += SEED_PACK;
    this.shopped();
    return true;
  }

  // A turn of a gashapon machine's handle (shared/gashapon.js): the coins
  // go in and a capsule toy comes out, into your collection. Returns { toy,
  // shell, have } (have: how many of it you have now, 1 for a new one), or
  // null without the coins. rand: for drawToy. later: counted (and its
  // stickers handed out) only once the capsule is opened, openCapsule, so
  // no sticker gives away what is inside. monster: the Monster Gashapon's
  // turn, for one of its figures (MONSTER_FIGURES, at its own price), the
  // rare ones likelier the higher Adventure Isle's stage.
  turnGashapon(rand = Math.random, { later = false, monster = false, stage = 1 } = {}) {
    const price = monster ? MONSTER_PRICE : GASHA_PRICE;
    if (this.data.coins < price) return null;
    const { toy, shell } = drawToy(rand, { list: monster ? MONSTER_FIGURES : TOYS, stage });
    const toys = this.data.gear.toys;
    this.data.coins -= price;
    toys[toy.key] = Math.min(TOY_MAX, (toys[toy.key] ?? 0) + 1);
    this.shopped();
    if (!later) this.openCapsule(monster);
    return { toy, shell, have: toys[toy.key] };
  }

  // A capsule opened: one more turned, and the toys (or monster figures)
  // you have counted.
  openCapsule(monster = false) {
    if (monster) {
      this.count('monsterfigs');
      this.count('monstertoys', toysFound(this.data.gear.toys, MONSTER_FIGURES), { max: true });
      return;
    }
    this.count('capsules');
    this.countToys();
  }

  countToys() {
    this.count('capsuletoys', toysFound(this.data.gear.toys), { max: true });
  }

  // A capsule toy given to you (Santa Claus's, shared/santa.js), into your
  // collection at once, counted (countToys) once you see what it is. Returns how
  // many of it you have now.
  giveToy(key) {
    const toys = this.data.gear.toys;
    toys[key] = Math.min(TOY_MAX, (toys[key] ?? 0) + 1);
    this.shopped();
    return toys[key];
  }

  // Special bricks (shared/special.js), n of a kind, into your pocket: false,
  // with nothing changed, without the coins for them.
  buyPiece(key, n = 1) {
    const info = pieceInfo(key);
    const have = this.pieces(key);
    if (!info?.price || !(n > 0) || have + n > PIECE_MAX || this.data.coins < info.price * n) return false;
    this.data.coins -= info.price * n;
    this.gotPiece(key, n);
    return true;
  }

  // A special piece got for good, bought or from Santa: into your pocket, and
  // counted (stickers.js gotKey).
  gotPiece(key, n = 1) {
    this.givePieces({ [key]: n });
    this.count(gotKey(key), n);
  }

  // One from Santa Claus (special.js giftPiece, which goes by the day of the last
  // brick from him).
  pieceFromSanta(key) {
    if (pieceInfo(key).price) this.data.gear.brickDay = dayKey(Date.now());
    this.gotPiece(key);
  }

  // How many of a special piece you have in your pocket.
  pieces(key) {
    return this.data.gear.pieces[key] ?? 0;
  }

  // Special pieces ({ key: n, ... }) into your pocket: bought, given, or back
  // from where they were put down (island: the code of the one they were on, if
  // it is one its server keeps for a while only).
  givePieces(more, island = '') {
    this.data.gear.pieces = addPieces(this.data.gear.pieces, more);
    if (island) this.lend(island, more, -1);
    this.shopped();
  }

  // And out of it, to put down: false, with nothing changed, without them all.
  usePieces(some, island = '') {
    const all = Object.entries(some);
    if (all.some(([key, n]) => this.pieces(key) < n)) return false;
    const left = { ...this.data.gear.pieces };
    for (const [key, n] of all) {
      left[key] -= n;
      if (!left[key]) delete left[key];
    }
    this.data.gear.pieces = left;
    if (island) this.lend(island, some, 1);
    this.shopped();
    return true;
  }

  // So many more, or fewer, of your pieces on an island that will be gone
  // before long.
  lend(island, some, by) {
    const on = { ...this.data.lent[island] };
    for (const [key, n] of Object.entries(some)) on[key] = (on[key] ?? 0) + n * by;
    const { [island]: was, ...rest } = this.data.lent;
    this.data.lent = cleanLent({ ...rest, [island]: on });
  }

  // It is gone: whatever of yours was still on it is back in your pocket
  // ({ key: n, ... }, or null for nothing).
  islandGone(island) {
    const back = this.data.lent[island];
    if (!back) return null;
    this.givePieces(back, island);
    return back;
  }

  // The stock market (shared/stocks.js), at the prices in `snapshot`, at time t.
  // Buying n shares of a company: { n, cost }, or null without the coins, the room
  // or a recent price.
  buyShares(key, n, snapshot, t = Date.now()) {
    this.settleShares(snapshot);
    const g = this.data.gear;
    const got = buying(g.stocks, key, n, this.data.coins, snapshot, t);
    if (!got) return null;
    this.data.coins -= got.cost;
    g.stocks = got.stocks;
    this.shopped();
    this.count('stockbuys');
    this.count('stocksheld', companiesHeld(g.stocks), { max: true });
    this.count('stockworld', marketsHeld(g.stocks), { max: true });
    return { n: got.n, cost: got.cost };
  }

  // Selling n shares of a company: { n, coins, profit } (a loss, below 0), or null
  // without them or a recent price. Only the profit counts as coins earned: the
  // rest is your own coins coming back. The coins never go past what your purse
  // holds, so what will not fit stays as shares: fewer are sold, or none, and
  // { full } says so (a test player's coins are always full, so it sells anyway).
  sellShares(key, n, snapshot, t = Date.now()) {
    this.settleShares(snapshot);
    const g = this.data.gear;
    let got = selling(g.stocks, key, n, snapshot, t);
    if (!got) return null;
    if (!this.unlimited && this.data.coins + got.coins > COINS_MAX) {
      const fits = Math.floor(((COINS_MAX - this.data.coins) * n) / got.coins);
      got = fits > 0 ? selling(g.stocks, key, fits, snapshot, t) : null;
      if (!got) return { full: true };
    }
    this.data.coins = Math.min(COINS_MAX, this.data.coins + got.coins);
    g.stocks = got.stocks;
    this.shopped();
    if (got.profit > 0) {
      this.count('earned', got.profit);
      this.count('stockwins');
      this.count('stockgain', got.profit);
    }
    return { n: got.n, coins: got.coins, profit: got.profit };
  }

  // Companies that split their shares since you got yours: you own more of them,
  // each worth that much less. The ones it happened to: [{ key, from, to }].
  settleShares(snapshot) {
    const g = this.data.gear;
    const { stocks, done } = splitting(g.stocks, snapshot);
    if (done.length) {
      g.stocks = stocks;
      this.shopped();
    }
    return done;
  }

  // A key for a treasure chest (treasure.js): one more earned, or one used
  // up opening a chest. Each says whether it happened. gold: a golden key,
  // for a golden chest.
  addKey(gold = false) {
    const k = gold ? 'gkeys' : 'keys';
    if (this.data[k] >= KEYS_MAX) return false;
    this.data[k]++;
    this.shopped();
    return true;
  }

  // ------------------------------------------------ soul weapons (souls.js)

  // A golden chest opened on an island of the isle (place: souls.js placeOf), or
  // one of its wooden ones (souls.js woodOf): the part it holds for you, of its
  // episode's weapon (key), now yours —
  // { key, i, fresh, spare, have (how many of it you have now), found (how many
  // of its parts) } — or null when it holds none for you. (Counted once it is seen,
  // partSeen: its sticker would give it away.)
  findPart(key, place, rand = Math.random) {
    const s = this.data.gear.souls;
    const got = drawPart(s, key, place, rand);
    if (!got) return null;
    const have = takePart(s, key, got.i, place);
    this.shopped();
    return { key, ...got, have, found: partsFound(s, key) };
  }

  partSeen() {
    this.count('parts');
  }

  // A trade with a friend on the isle done (trades.js): the parts you gave out of
  // yours (only ever those to spare), those you got into them. Counted once
  // anything changed hands. Returns { gave, got, fresh }, as souls.js tradeParts.
  tradeParts(give, get) {
    const done = tradeParts(this.data.gear.souls, cleanGive(give), cleanGive(get));
    if (!done.gave.length && !done.got.length) return done;
    this.shopped();
    this.count('trades');
    return done;
  }

  // A part you have to spare melted down into coins: whether it was.
  meltPart(key, i) {
    if (!meltPart(this.data.gear.souls, key, i)) return false;
    this.earn(MELT_COINS);
    return true;
  }

  // A weapon put together out of all its parts: its soul is awake, and has
  // still to be beaten (nod/duel.js). Whether it was.
  forgeSoul(key) {
    if (!canForge(this.data.gear.souls, key)) return false;
    forge(this.data.gear.souls, key);
    this.shopped();
    this.count('forged');
    return true;
  }

  // Its soul beaten: the weapon is yours, and in your hand. Whether it is.
  beatSoul(key) {
    const g = this.data.gear;
    if (!winSoul(g.souls, key)) return false;
    delete g.off.weapon;
    this.shopped();
    this.count('souls');
    this.count('soulmax', 1, { max: true });
    return true;
  }

  // Two of yours combined into one (in the form of the first), and in your
  // hand: it (its spec), or null.
  fuseSouls(a, b) {
    const g = this.data.gear;
    const id = fuse(g.souls, a, b);
    if (!id) return null;
    delete g.off.weapon;
    this.shopped();
    this.count('fused');
    this.count('soulmax', soulsIn(id).length, { max: true });
    return soulWeapon(`${SOUL_KEY}${id}`);
  }

  // One of them taken apart again into the weapons it was made of: their ids,
  // or null.
  splitSoul(id) {
    const list = split(this.data.gear.souls, id);
    if (list) this.shopped();
    return list;
  }

  // Which of your soul weapons is in your hand, by its id (friends see it there
  // at once): the weapon, or null.
  pickSoul(id) {
    const g = this.data.gear;
    if (!g.souls.held.includes(id)) return null;
    g.souls.pick = id;
    delete g.off.weapon;
    this.shopped();
    return pickedSoul(g.souls);
  }

  // An HP potion found (in a treasure chest): into your pocket for free.
  findPotion() {
    if (this.data.potions >= 999) return false;
    this.data.potions++;
    this.shopped();
    return true;
  }

  useKey(gold = false) {
    const k = gold ? 'gkeys' : 'keys';
    if (this.data[k] < 1) return false;
    this.data[k]--;
    this.shopped();
    return true;
  }

  // One drunk (the island's half of it is game.js drink): out of your pocket.
  drinkPotion() {
    if (this.data.potions < 1) return false;
    this.data.potions--;
    this.shopped();
    return true;
  }

  // Skates go on your feet in place of running shoes: putting one on takes
  // the other off.
  wear(kind, on) {
    if (kind === 'weapon' ? !this.weapons.length : !this.data.gear[kind]) return;
    if (on) delete this.data.gear.off[kind];
    else this.data.gear.off[kind] = true;
    const other = { shoes: 'skates', skates: 'shoes' }[kind];
    if (on && other && this.data.gear[other]) this.data.gear.off[other] = true;
    this.shopped();
  }

  // Which of the weapons you own is in your hand (key: 'sword' for the Foam
  // Sword). Any you like — a long reach or a hard hit — and friends see it
  // in your hand at once. Returns the weapon, or null.
  // A broken one cannot be picked until it is fixed.
  pickWeapon(key) {
    const w = ownedWeapons(this.data.gear).find((x) => x.key === key);
    if (!w || isBroken(this.data.gear, w)) return null;
    this.beforeAimed = null;
    this.data.gear.pick.weapon = key;
    this.data.gear.souls.pick = '';
    delete this.data.gear.off.weapon;
    this.shopped();
    return w;
  }

  // The weapon you aim yourself that aimedOut takes out: the dearest of yours
  // not broken; null with none, or with one in your hand already.
  get aimedSpare() {
    const g = this.data.gear;
    if (isAimed(wornWeapon(g))) return null;
    return ownedAimed(g).filter((x) => !isBroken(g, x)).at(-1) ?? null;
  }

  // A weapon you aim yourself into your hand (aimedSpare). What was in your
  // hand is kept (beforeAimed) for handBack to put back: the choice, not the
  // weapon it came to (a pick of '' is the dearest you have, whichever that
  // is by then). Returns the weapon, or null with none to take out.
  aimedOut() {
    const g = this.data.gear;
    const w = this.aimedSpare;
    if (!w) return null;
    const before = { pick: g.pick.weapon, soul: g.souls.pick, off: Boolean(g.off.weapon) };
    this.pickWeapon(w.key);
    this.beforeAimed = { key: w.key, before };
    return w;
  }

  // What was in your hand before aimedOut, back in it as it was: the toy
  // weapon you carried (or the dearest you have), your soul weapon, or
  // nothing at all. Returns what is in your hand now, or null.
  handBack() {
    const g = this.data.gear;
    const was = this.beforeAimed?.before;
    this.beforeAimed = null;
    if (!was) return wornWeapon(g);
    const to = backTo(g, was);
    g.pick.weapon = to.pick;
    g.souls.pick = to.soul;
    if (to.off) g.off.weapon = true;
    else delete g.off.weapon;
    this.shopped();
    return wornWeapon(g);
  }

  // What 🎯 puts in your hand in place of a weapon you aim yourself
  // (swapAimed): what was in it before 🎯 took that out (handBack); or else
  // the dearest of yours you do not aim, not broken, or one of your soul
  // weapons. Null for your fist.
  get aimedBack() {
    const g = this.data.gear;
    const held = wornWeapon(g);
    const was = this.beforeAimed?.key === held?.key ? this.beforeAimed.before : null;
    if (was) {
      const to = backTo(g, was);
      return to.off ? null : wornWeapon({ ...g, pick: { ...g.pick, weapon: to.pick }, souls: { ...g.souls, pick: to.soul }, off: {} });
    }
    const close = ownedWeapons(g).filter((w) => !isAimed(w) && !isBroken(g, w)).at(-1);
    const soul = g.souls.held.at(-1);
    return close ?? (soul ? soulWeapon(`${SOUL_KEY}${soul}`) : null);
  }

  // 🎯 (O, or its button on touch screens): a weapon you aim yourself into
  // your hand (aimedOut); or, with one in it, the one before it back
  // (aimedBack). Returns { out } (the one taken out) or { back } (what is in
  // your hand now, null for your fist); or null with none of yours to aim
  // that is not broken.
  swapAimed() {
    const g = this.data.gear;
    const held = wornWeapon(g);
    if (!isAimed(held)) {
      const out = this.aimedOut();
      return out ? { out } : null;
    }
    if (this.beforeAimed?.key === held.key) return { back: this.handBack() };
    const back = this.aimedBack;
    if (!back) this.wear('weapon', false);
    else if (back.soul) this.pickSoul(back.id);
    else this.pickWeapon(back.key);
    return { back: wornWeapon(g) };
  }

  // The next of your weapons round: for N, flipping through them as it is
  // pressed. With one put away in the backpack, it is that one back into
  // your hand.
  // Broken ones are skipped, and your soul weapons come after the rest.
  nextWeapon() {
    const g = this.data.gear;
    const all = this.weapons;
    if (all.length < 2) return null;
    const worn = wornWeapon(g);
    if (!worn) {
      // Put away: back into your hand (the pick, or the best not broken).
      if (!g.off.weapon) return null;
      this.wear('weapon', true);
      return wornWeapon(g);
    }
    const from = all.indexOf(worn);
    for (let i = 1; i < all.length; i++) {
      const w = all[(from + i) % all.length];
      if (w.soul) return this.pickSoul(w.id);
      if (!isBroken(g, w)) return this.pickWeapon(w.key);
    }
    return null;
  }

  // Every weapon you have to carry, the shop's first and then your soul weapons.
  get weapons() {
    const g = this.data.gear;
    return [...ownedWeapons(g), ...g.souls.held.map((id) => soulWeapon(`${SOUL_KEY}${id}`))];
  }

  // A swing that landed, with the weapon in your hand: it wears a little.
  // Returns { weapon, left } (left: swings it has left; 0, it just broke),
  // or null with no weapon in hand (or a soul weapon, which never wears).
  useWeapon() {
    const g = this.data.gear;
    const weapon = wornWeapon(g);
    if (!weapon || weapon.soul) return null;
    g.wear[weapon.key] = (g.wear[weapon.key] ?? 0) + 1;
    this.shopped();
    return { weapon, left: usesLeft(g, weapon) };
  }

  // What a new island costs (ui.js newIslandDialog): nothing for your
  // first, ISLAND_PRICE once you have made one or have one (had: how many
  // are in My islands).
  islandPrice(had = 0) {
    return had > 0 || this.data.stats.islands > 0 ? ISLAND_PRICE : 0;
  }

  // Pays for a new island and counts it. Says whether it happened.
  payForIsland(had = 0) {
    const price = this.islandPrice(had);
    if (this.data.coins < price) return false;
    this.data.coins -= price;
    this.data.stats.islands++;
    this.shopped();
    return true;
  }

  // A worn or broken weapon fixed in the shop (shop.js fixPrice): as good
  // as new. A broken one you had picked is back in your hand.
  fixWeapon(key) {
    const w = weaponOf(key);
    const g = this.data.gear;
    if (!w || !ownsWeapon(g, key)) return false;
    const price = fixPrice(g, w);
    if (!price || this.data.coins < price) return false;
    this.data.coins -= price;
    delete g.wear[key];
    this.shopped();
    return true;
  }

  shopped() {
    this.data.changedAt = Date.now();
    this.store();
    this.dispatchEvent(new CustomEvent('basket'));
  }

  // How many stickers you have earned, for the one sticker that asks for a
  // number of them (stickers.js Sticker Collector).
  stickerCount() {
    return STICKERS.filter((s) => this.data.stickers[s.key]).length;
  }

  // Hands out any sticker earned by the stickers themselves, however many you
  // have: called when one is earned and when you come to play, so a player who
  // was already at 99 or more gets it the next time they play. Says which it
  // gave, and 'level' if its XP took you up one — unless a count says the level
  // itself (count), so it is not said twice.
  checkStickers({ level = true } = {}) {
    const got = [];
    const s = this.data.stats;
    const before = this.progress.level;
    for (const sticker of STICKERS) {
      if (!sticker.readsStickers || this.data.stickers[sticker.key] || !sticker.test(s, this.stickerCount())) continue;
      this.data.stickers[sticker.key] = Date.now();
      got.push(sticker);
      this.dispatchEvent(new CustomEvent('sticker', { detail: sticker }));
    }
    if (!got.length) return got;
    this.storeSoon();
    this.dispatchEvent(new CustomEvent('count'));
    if (level) {
      const now = this.progress.level;
      if (now > before) this.dispatchEvent(new CustomEvent('level', { detail: { level: now } }));
    }
    return got;
  }

  // Counts something you did, and hands out any sticker it earned. Says
  // 'count', for the ranking, and 'level' when it took you up a level.
  count(stat, n = 1, { max = false } = {}) {
    const s = this.data.stats;
    if (!(stat in s)) return;
    const before = this.progress.level;
    s[stat] = max ? Math.max(s[stat], n) : s[stat] + n;
    const mine = this.data.stickers;
    for (const sticker of STICKERS) {
      if (mine[sticker.key] || sticker.readsStickers || !sticker.test(s)) continue;
      mine[sticker.key] = Date.now();
      this.dispatchEvent(new CustomEvent('sticker', { detail: sticker }));
    }
    // The one that counts your stickers may have been earned by the stickers
    // this very count handed out; the count says the level itself.
    this.checkStickers({ level: false });
    this.storeSoon();
    this.dispatchEvent(new CustomEvent('count'));
    const level = this.progress.level;
    if (level > before) this.dispatchEvent(new CustomEvent('level', { detail: { level } }));
  }

  token(key) {
    return this.data.tokens[key] ?? '';
  }

  setToken(key, token) {
    this.data.tokens[key] = token;
    const keys = Object.keys(this.data.tokens);
    for (const old of keys.slice(0, Math.max(0, keys.length - 40))) delete this.data.tokens[old];
    this.store();
  }

  storeSoon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.store(), 1500);
  }

  // A test player (the keeper says so, see keeper.js): coins that never run
  // out, kept topped up whatever is bought.
  setUnlimited(on) {
    this.unlimited = on;
    if (on) this.shopped();
  }

  store() {
    clearTimeout(this.timer);
    if (this.unlimited) this.data.coins = COINS_MAX;
    if (!this.frozen) save(this.key, this.data);
  }

  // Writes no more: the page is about to reload as a player these things
  // went to, and must not write them back here.
  freeze() {
    this.store();
    this.frozen = true;
  }
}
