// Starts everything: the title screen with its little demo island, making,
// visiting and reopening islands, saving the islands you host, logging in and
// out, and the frame loop.
import { buildAtlas } from './render/atlas.js';
import { shirtColor } from './render/avatar.js';
import { Renderer } from './render/renderer.js';
import { Game } from './game.js';
import { fitHomeScreenApp } from './fullscreen.js';
import { hurried } from './hurry.js';
import { Input } from './input.js';
import { KeeperClient, KeeperProblem } from './keeper.js';
import { market } from './market.js';
import { LockScreen } from './lock-screen.js';
import { GuestLink, HostLink, signalingOptions, WsLink } from './net.js';
import { latestNews, newsSince } from './news.js';
import { Profile } from './profile.js';
import { QuizBook } from './quizbook.js';
import { canStepDown, RUNGS, startRung } from './quality.js';
import { watchErrors } from './report.js';
import { Sound } from './sound.js';
import { forgetSong as forgetSongOf, keepSong, loadSong } from './songs.js';
import * as storage from './storage.js';
import { UI, wishKey } from './ui.js';
import { Pilot } from './auto/pilot.js';
import { isValidCode, normalizeCode } from './shared/codes.js';
import { EPISODES, ticketsHeld, toldKey } from './shared/isle-story.js';
import { cleanListing } from './shared/listing.js';
import { headTop } from './shared/critters.js';
import { addProgress, mergeProfiles } from './shared/keeper.js';
import { makePet, placePet, petPose, stepPet } from './shared/pets.js';
import { lookWithGear } from './shared/shop.js';
import { soulOf } from './shared/souls.js';
import { addLent, piecesIn, withoutPieces, yourPieces } from './shared/special.js';
import { lookOf, placeFar, SPAN } from './shared/sea-bridges.js';
import { FarIslands } from './far.js';
import { lookHair, lookTall } from './shared/words.js';
import { generate, SIZES } from './shared/worldgen.js';

// What goes wrong in the page from here on goes along with a problem report.
watchErrors();
fitHomeScreenApp();

const params = new URLSearchParams(location.search);
// Who is playing: the player logged in on this device, with their own things
// here, or the guest. Logging in or out reloads the page as the other.
const who = storage.loadWho();
storage.useSpace(who?.player ?? null);
// Who you are to the islands you join when logged in: the same on every
// device you log in on, so an island knows you are already there instead of
// letting you in twice. A hash of the login's folder, which stays a secret
// (the island's owner hears this, and peer to peer that is someone's page).
const sha256 = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');
const islandWho = who && crypto.subtle ? await sha256(`kids-world island player ${who.player}`) : '';
// Who you are to the AI friend, which finds your username from it at the
// keeper; only it is told (server/personality.js friendWho).
const friendWho = who && crypto.subtle ? await sha256(`kids-world ai friend player ${who.player}`) : '';
const profile = new Profile();
// The shared isle is a world of its own, so it keeps a world of you: the ⭐
// experience, level and stickers, the 🪙 coins, the basket's treasures and
// the gear you have there are the isle's own, kept under their own key and
// never sent to the keeper or its ranking. You are still you there: your
// name, look, pet and settings come from your profile, and changing them
// there changes them everywhere (the isle's page hears of it at once).
const isle = new Profile('adventure');
for (const [key, get] of Object.entries({
  name: () => profile.name,
  look: () => profile.look,
  settings: () => profile.settings,
  // Your look as the isle sees it: yours, with the isle's own gear and level.
  shownLook: () => lookWithGear(profile.look, isle.data.gear, isle.progress.level),
})) Object.defineProperty(isle, key, { get });
const isleUpdate = isle.update.bind(isle);
isle.update = (changes) => {
  // Your name and look are yours everywhere: they go to your profile.
  const yours = {};
  if ('name' in changes) yours.name = changes.name;
  if ('look' in changes) yours.look = changes.look;
  if (Object.keys(yours).length) profile.update(yours);
  const own = { ...changes };
  delete own.name;
  delete own.look;
  if (Object.keys(own).length) isleUpdate(own);
};
isle.setting = (key, value) => profile.setting(key, value);
// You are you on the isle too: its copy of you knows your name and look
// (they go to the keeper beside its own world of you).
const mirrorYou = () => {
  if (isle.data.name !== profile.data.name || isle.data.look !== profile.data.look) {
    isle.data.name = profile.data.name;
    isle.data.look = profile.data.look;
    isle.storeSoon();
  }
  isle.dispatchEvent(new CustomEvent('change'));
};
profile.addEventListener('change', mirrorYou);
mirrorYou();
// The tickets to the isle's later episodes (shared/isle-story.js) are what
// being there as the episode before is told to its end gives. From before
// there were any: whoever has seen an episode's ending on this device was
// there, so that is counted for them now — once, for each player here.
if (!storage.load('isleTold', false)) {
  const seen = storage.load('isleFilms', []);
  for (const ep of EPISODES) if (Array.isArray(seen) && seen.includes(ep.films.ending)) isle.count(toldKey(ep.n), 1, { max: true });
  storage.save('isleTold', true);
}
// The tickets you hold, as an island of the isle is told when you come (none
// is said too: shared/room.js).
const isleTickets = () => ({ tickets: ticketsHeld(isle.data.stats) });
const sound = new Sound();
sound.setLevels(profile.settings);
const atlas = buildAtlas();
const canvas = document.getElementById('world');
let renderer;
try {
  renderer = new Renderer(canvas, atlas);
} catch (error) {
  // Without WebGL 2 there is no island to show; say so kindly and stop.
  document.getElementById('loading').hidden = false;
  document.getElementById('loading-text').textContent = 'Kids World needs a browser that can draw 3D pictures (WebGL 2). Try another browser or device.';
  throw error;
}
const input = new Input(canvas, document.getElementById('joystick'));
const ui = new UI({ profile, isle, sound, atlas, input });
// 🤖 Adventure Isle played by itself, while it is switched on.
const pilot = new Pilot({ ui, input, renderer });
pilot.changed = (on, why) => ui.autoNews(on, why);
pilot.refused = (why) => ui.autoRefused(why);
pilot.spent = (left) => ui.autoSpent(left);
ui.pilot = pilot;
// Copies of your islands and of you go to the keeper whenever it is online,
// and logged in, what your other devices sent comes back — the isle's own
// world of you among them, kept and brought back the same way. Your quiz
// book is there and nowhere else (quizbook.js).
const quizBook = new QuizBook({ kept: Boolean(who) });
quizBook.addEventListener('change', () => ui.quizBookChanged?.());
const keeper = new KeeperClient({ profile, isle, quizBook, login: who });
keeper.addEventListener('unlimited', () => {
  for (const p of [profile, isle]) p.setUnlimited(keeper.unlimited);
});
market.useKeeper(keeper);
keeper.addEventListener('status', () => ui.renderKeeper());
keeper.addEventListener('kept', () => ui.renderKeeper());
keeper.addEventListener('config', () => {
  ui.renderLogin();
  ui.renderIsle();
});
keeper.addEventListener('islands', () => ui.renderIslandList());
keeper.addEventListener('synced', () => ui.renderKeeper());
keeper.addEventListener('gone', () => loginGone());
keeper.addEventListener('needs-password', () => {
  if (!session && !ui.modalOpen) ui.makeLoginDialog({ why: 'Logins have passwords now, instead of secret pictures. Pick one for yours!' });
  else ui.toast('🔑', 'Your login needs a password now: pick one in 🔑 My login on the title screen.');
});
// A problem you told of reached the keeper (or was one too many lately).
keeper.addEventListener('reported', (e) => {
  if (e.detail.t === 'kept') ui.toast('🐞', 'The grown-ups got your note. Thank you!');
  else if (e.detail.code === 'wait') ui.toast('🐞', 'The grown-ups have lots of your notes already. They will look soon!');
});
// A CTB helper's answer to an idea you sent (see ui.ideasDialog), as it
// comes; and once you are back, the answers that came while you were away.
keeper.addEventListener('wish', (e) => ui.wishAnswered(e.detail));
let wishesChecked = false;
keeper.addEventListener('status', async (e) => {
  if (wishesChecked || e.detail.state !== 'ready' || !who) return;
  wishesChecked = true;
  try {
    const seen = ui.wishesSeen();
    const fresh = (await keeper.wishes()).filter((w) => w.state !== 'waiting' && !seen.has(wishKey(w)));
    for (const w of fresh.slice(0, 2)) ui.wishAnswered(w);
    ui.markWishesSeen(fresh);
  } catch {
    // A keeper from before ideas, or away again: next time.
  }
});
// An invitation to a friend's island, while you are playing (see invited()).
keeper.addEventListener('invite', (e) => invited(e.detail));
// Something new on every TV, or nothing any more (see shared/broadcast.js).
keeper.addEventListener('tv', (e) => ui.tvNews(e.detail.tv, keeper.peerOptions));
// Screen time: every player locked from the keeper's admin page, or not any
// more (see shared/lock.js). Locked when the page last heard, locked it opens.
const lockScreen = new LockScreen(sound);
lockScreen.show(keeper.lock);
keeper.addEventListener('lock', (e) => lockScreen.show(e.detail.lock));
// Someone on air from a broadcast station, or nobody any more; and going
// live yourself, through the keeper (see shared/station.js).
ui.keeper = keeper;
keeper.addEventListener('onair', (e) => ui.onAirNews(e.detail.onAir));
keeper.addEventListener('live-refused', (e) => ui.liveRefused?.(e.detail.code));
for (const p of [profile, isle]) {
  for (const type of ['change', 'basket', 'sticker']) p.addEventListener(type, () => keeper.nudge());
  p.addEventListener('count', () => keeper.counted());
  // Whatever stickers you came back with may already have earned one more
  // (stickers.js Sticker Collector), so it is yours before you do anything.
  p.checkStickers();
}
// A toy weapon (or clothes) bought in the shop, put on or taken off in the
// backpack: friends on the island see it in your hand, and the island lets
// it reach further; on the title, you are dressed in it there. A new level
// (here, or from another device of yours) shows on your name tag. On the
// shared isle, the weapon and the level are the isle's own.
let gearSent = '';
const sendGear = () => {
  const p = session?.game?.profile ?? ui.profile;
  // What shows of it: weapon, clothes, shoes or skates, wings and level.
  const { weapon = '', outfit = '', shoes = '', skates = '', wings = '', level = 0 } = p.shownLook;
  const shown = [weapon, outfit, shoes, skates, wings, level].join('|');
  if (shown === gearSent) return;
  gearSent = shown;
  if (session?.game) session.game.send({ t: 'look', look: p.shownLook, name: profile.name });
  else if (demo.world) showDemoAvatar();
};
for (const p of [profile, isle]) {
  for (const type of ['basket', 'level', 'change']) p.addEventListener(type, sendGear);
}
if (who) {
  const note = () => storage.notePlayer({ player: who.player, username: keeper.login.username, name: profile.name, look: profile.look });
  note();
  // A login from before usernames learns its own from the keeper.
  keeper.addEventListener('username', () => {
    storage.saveWho(keeper.login);
    note();
  });
  profile.addEventListener('change', () => {
    note();
    if (!session && demo.world) showDemoAvatar();
    ui.renderMe();
  });
}

let peerOptions = {};
let signalError = '';
try {
  peerOptions = signalingOptions(params);
} catch (error) {
  signalError = error.message;
}

let serverMode = false;
let session = null;
const demo = { world: null, avatar: null, pet: null, t: 0, pose: null };

// How finished the picture is (quality.js): the rung of its ladder it is on,
// for the choice in Settings it started from. On a device that struggles it
// steps down by itself, a rung at a time. settle: the next few seconds (a
// change being made, an island starting) do not count.
const perf = { frames: 0, since: performance.now(), choice: null, rung: 0, settle: true };

// What kind of device this is, to start it on the right rung.
function device() {
  return {
    fine: window.matchMedia?.('(any-pointer: fine)').matches ?? true,
    shortSide: Math.min(screen.width, screen.height),
    software: renderer.software,
  };
}

function applySettings() {
  const choice = profile.settings.quality;
  if (choice !== perf.choice) {
    perf.choice = choice;
    perf.rung = startRung(choice, device());
  }
  perf.settle = true;
  const rung = RUNGS[perf.rung];
  const touch = input.touchMode;
  const dpr = window.devicePixelRatio || 1;
  renderer.setQuality({
    level: rung.level,
    studs: profile.settings.studs && rung.studs,
    pixelRatio: rung.sharp ? Math.min(dpr, touch ? 1.5 : 2) : 1,
    far: rung.studs ? 150 : 110,
  });
}

function watchPerformance(now) {
  if (document.hidden || !session?.started || !canStepDown(perf.choice, perf.rung)) {
    perf.frames = 0;
    perf.since = now;
    perf.settle = true;
    return;
  }
  perf.frames++;
  const secs = (now - perf.since) / 1000;
  if (secs < 5) return;
  const fps = perf.frames / secs;
  perf.frames = 0;
  perf.since = now;
  if (perf.settle) perf.settle = false;
  else if (fps < 26) {
    perf.rung++;
    applySettings();
  }
}
applySettings();
window.addEventListener('resize', () => {
  renderer.resize();
  // Turning the screen round moves the dialog, and you with it.
  if (demo.pose || session?.game.portrait) lookAtMe(true);
});
document.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
document.addEventListener('keydown', () => sound.unlock(), { capture: true });

// ------------------------------------------------ the title screen's island

function startDemo() {
  const seed = 20261001 + (new Date().getDate() % 7);
  const { world } = generate({ seed, theme: 'sunny', name: 'Kids World' });
  demo.world = world;
  renderer.setWorld(world);
  renderer.terrain.buildAll();
  showDemoAvatar();
  renderer.view.dist = 7.5;
  renderer.view.pitch = 0.22;
}

// You as you are dressed, with the toy weapon and clothes of the world the
// title shows (your own, or Adventure Isle's).
function showDemoAvatar() {
  if (!demo.world) return;
  renderer.removeAvatar(-1);
  const s = demo.world.spawn;
  const a = renderer.addAvatar(-1, lookWithGear(profile.look, ui.profile.data.gear), profile.name);
  a.root.position.set(s.x, s.y, s.z);
  a.playEmote('wave');
  demo.avatar = a;
  showDemoPet();
}

// Your pet, sitting at your feet on the title for a picture with you.
function showDemoPet() {
  const pet = profile.look.pet;
  const have = demo.pet;
  if (have && pet && have.kind === pet.kind && have.coat === pet.coat) {
    have.model.setCollar(shirtColor(profile.look.shirt));
    return;
  }
  renderer.removePet(-1);
  demo.pet = null;
  if (!pet || !demo.world) return;
  const sim = makePet(pet.kind, demo.world.spawn.x, demo.world.spawn.y, demo.world.spawn.z, { seed: 7 });
  placePet(demo.world, sim, demoOwner());
  demo.pet = { kind: pet.kind, coat: pet.coat, sim, model: renderer.addPet(-1, pet, shirtColor(profile.look.shirt)) };
}

// You on the title, standing still and facing the camera, as your pet sees you.
function demoOwner() {
  const s = demo.world.spawn;
  const look = profile.look;
  return { x: s.x, y: s.y, z: s.z, yaw: renderer.view.yaw, speed: 0, moving: false, flying: false, swimming: false, riding: '', head: headTop(look.hat, lookHair(look), lookTall(look)), headTaken: false, pose: true };
}

function demoFrame(dt) {
  if (!demo.world) return;
  demo.t += dt;
  const s = demo.world.spawn;
  const a = demo.avatar;
  const v = renderer.view;
  if (demo.pose) {
    // Close up, facing the camera, while you choose how you look.
    v.dist += (demo.pose.dist - v.dist) * Math.min(1, dt * 4);
    v.pitch += (0.12 - v.pitch) * Math.min(1, dt * 4);
    v.yaw += dt * 0.12;
    v.shift = demo.pose.shift;
    v.lift = demo.pose.lift;
    if (a) a.root.rotation.y = v.yaw;
  } else {
    v.shift = 0;
    v.lift = 0;
    v.dist += (7.5 - v.dist) * Math.min(1, dt * 2);
    v.pitch += (0.22 - v.pitch) * Math.min(1, dt * 2);
    v.yaw += dt * 0.06;
    if (a) a.root.rotation.y = v.yaw;
    if (a && demo.t % 7 < dt) {
      // With a toy weapon, a practice swing to show it off instead of hands
      // on the heart.
      const show = ['wave', 'dance', 'cheer', a.weapon ? 'swing' : 'hearts'][Math.floor(demo.t / 7) % 4];
      if (show === 'swing') a.swing();
      else a.playEmote(show);
    }
  }
  if (a) {
    a.update(dt, 0, 0);
    renderer.placeShadow(a.shadow, s.x, s.y, s.z);
  }
  if (demo.pet) {
    const { sim, model } = demo.pet;
    stepPet(demo.world, sim, demoOwner(), dt);
    model.group.position.set(sim.x, sim.y, sim.z);
    model.group.rotation.y = sim.yaw;
    model.update(dt, petPose(sim));
    renderer.placeShadow(model.shadow, sim.x, sim.y, sim.z);
  }
  // On a tall screen the buttons fill the bottom half, so look a little lower to lift the avatar.
  const tall = renderer.camera.aspect < 0.8 && !demo.pose;
  renderer.updateCamera(dt, { x: s.x, y: s.y - (tall ? 1.3 : 0.35), z: s.z }, false);
  renderer.frame(dt, { time: 0.36, weather: 'clear', focus: s });
}

// Where your character shows while the see-through "Change me" dialog covers
// part of the screen: beside it on a wide screen, and above it where it is a
// sheet along the bottom, far enough away to fit. aim: how high above your
// feet the camera looks.
function portraitView(aim) {
  if (window.innerWidth >= 900) return { shift: 1.1, lift: 0, dist: 3.4 };
  const modal = document.getElementById('modal');
  const h = window.innerHeight;
  // The room between the notch and the sheet, in shares of the screen's height.
  const top = parseFloat(getComputedStyle(modal).paddingTop) / h;
  const bottom = Math.max(top + 0.2, modal.querySelector('.panel').offsetTop / h);
  const t = Math.tan((renderer.camera.fov * Math.PI) / 360);
  // All of you (a bunny's ears are 1.9 up) fills 4/5 of the room...
  const dist = Math.max(3.4, 1.9 / (0.8 * (bottom - top) * 2 * t));
  // ...with your middle in the middle of it.
  const lift = 0.5 + (aim - 0.95) / (2 * dist * t) - (top + bottom) / 2;
  return { shift: 0, lift, dist };
}

// Turns the camera to you while you choose how you look, or back (on: false).
// The title looks at your middle; a game looks 1.25 above your feet.
function lookAtMe(on) {
  demo.pose = on && !session ? portraitView(0.9) : null;
  session?.game.setPortrait(on, on ? portraitView(1.25) : undefined);
}

// ------------------------------------------------ sessions

function tokenKey(kind, id) {
  return `${kind}:${id}`;
}

// first(game): the message that opens the connection (a join, or making an island on the server).
// visit: the code of a friend's island you are visiting, and passcode: the
// one you typed for it.
// pass: from an invitation to it, which lets you in without its passcode.
// watching: what the top bar says while the keeper's admin page watches the
// island unseen (watchIsland), or looks round a copy of it (lookAtCopy).
// via: the island you are coming over a bridge from, { code, name, theme } (you
// come out at the gate back to it: shared/bridges.js), and bridge: that
// crossing, { back, to }, to go back over it should this island not be
// reached (bounceBack).
// over: walked over a sea bridge from the island you were on (crossSea):
// { code, place, carry, world, old }, this island as it was seen across the
// sea and the old one as it was, with nothing shown in between; welcome:
// the island's welcome already come on `link`, a link going already
// (taken from far.js).
function startSession({ link, mode, islandId = null, key, loadingText, first = (game) => game.joinMessage(), visit = '', passcode = '', pass = '', watching = false, via = null, bridge = null, over = null, welcome = null }) {
  endSession(false);
  const game = new Game({ link, renderer, sound, profile, quizBook, mode });
  game.over = over;
  game.watching = Boolean(watching);
  game.watchLabel = watching || '';
  game.token = profile.token(key);
  game.who = islandWho;
  game.friendWho = friendWho;
  game.typedPasscode = passcode;
  game.invitePass = pass;
  game.arriveVia = via?.code ?? '';
  game.arriveFrom = via;
  renderer.removeAvatar(-1);
  renderer.removePet(-1);
  demo.avatar = null;
  demo.pet = null;
  session = { link, game, mode, islandId, key, visit, bridge, started: false, dirty: false };
  // Walked over a sea bridge: the island you came from is across the sea
  // behind you, as it was (far.js seed).
  if (over) {
    session.fars = farIslands(over.code);
    session.fars.seed(over.old.code, over.old);
    game.fars = session.fars;
  }
  // Giving up on the way over a bridge goes back over it.
  const cancel = () => (bridge && session?.link === link && !session.started ? bounceBack(bridge) : backToTitle());
  ui.hideTitle();
  if (!over) ui.loading(loadingText, cancel);
  link.addEventListener('status', (e) => {
    const { state, text } = e.detail;
    if (!session || session.link !== link) return;
    ui.setStatus(state, text);
    if (!session.started) {
      // Over a bridge to an island that is not open (or cannot be reached):
      // back over it, at once.
      if (bridge && (state === 'failed' || state === 'offline')) {
        bounceBack(bridge, { text: `${bridge.to.name} is not open right now. When its owner is on it, cross the bridge again!` });
        return;
      }
      // (Walked over a sea bridge: nothing shown in between.)
      if (over) return;
      if (state === 'failed') ui.loading(`😕 ${text}`, cancel);
      else if (state !== 'online') ui.loading(text, cancel);
      return;
    }
    // A visitor whose friend's island went away: after a little while, ask what to do.
    clearTimeout(session.goneTimer);
    if (mode !== 'host' && (state === 'offline' || state === 'reconnecting' || state === 'failed')) {
      // Its owner went over a bridge, and it went with them (peer to peer):
      // follow them over? (Asked once: that window shut, it is as above.)
      const crossed = game.hostCrossed;
      if (crossed && !session.followAsked) {
        session.followAsked = true;
        ui.followDialog(crossed, () => followOver(crossed.to, { code: game.code, name: game.world.name, theme: game.world.theme, look: noteLook(game, crossed.to.code) }), () => backToTitle());
        return;
      }
      session.goneTimer = setTimeout(() => {
        if (session?.link === link && link.state !== 'online') ui.islandGone(() => backToTitle());
      }, state === 'failed' ? 0 : 12000);
    }
  });
  link.addEventListener('code', () => {
    if (session?.link !== link) return;
    game.code = link.code;
    ui.renderIsland();
  });
  game.addEventListener('welcome', (e) => {
    if (session?.game !== game) return;
    profile.setToken(key, game.token);
    // The shared isle is a world of its own: from here you earn and carry
    // the isle's things, not yours (see useProfile) — and the island hears
    // your look as the isle has it, its own level and gear in your hands.
    game.useProfile(game.shared ? isle : profile);
    gearSent = '';
    sendGear();
    if (!session.started) {
      session.started = true;
      ui.hideLoading();
      ui.attach(game, gameHandlers);
      sound.startMusic();
      piecesHome();
      if (mode !== 'host' && !watching) game.profile.count('visits');
      // A friend's island, remembered to put a bridge to (ui.js bridgeDialog).
      if (mode !== 'host' && !watching && !game.staysAsMade) storage.noteVisited({ code: game.code, name: game.world.name, theme: game.world.theme });
      // Over a bridge: a chime as you come out of the gate's mist, and, with
      // no gate back here, a word on putting one down. (Walked over a sea
      // bridge: where you are now.)
      if (over) ui.toast('🌊', `On ${game.world.name} now!`);
      else if (via) {
        sound.play('bridge');
        if (!game.arrivedAt && game.mayBuild) setTimeout(() => ui.toast('🌉', `No bridge leads back to ${via.name} from here yet. Put down a 🌉 Bridge Gate or a 🌊 Sea Bridge to it!`), 900);
      }
      // What is known of the islands its sea bridges lead to (far.js).
      if (!session.fars && !watching && !game.shared && isValidCode(game.code)) {
        session.fars = farIslands(game.code);
        game.fars = session.fars;
      }
      session.fars?.set(game.world.lanes.map((l) => l.to.code));
      session.onStarted?.();
      if (!profile.data.seenHelp && !watching) {
        profile.update({ seenHelp: true });
        setTimeout(() => ui.toast('👋', 'Welcome! Walk with WASD or your thumb, and tap to build. ❓ shows how to play.'), 600);
      }
    }
    ui.renderIsland();
    if (mode === 'host') saveIsland();
    // Your island plays the song you picked for it, again.
    if (mode === 'host' && islandId && !game.song && game.pid === game.host) {
      loadSong(islandId).then((kept) => {
        if (kept && session?.game === game && !game.song) game.playSong(kept.blob, kept.name).catch(() => {});
      });
    }
  });
  // Walked over the middle of a sea bridge (game.js seaCross): onto the
  // island at its far end, once the frame it was walked in is done (crossing
  // ends this game); or up to the fence across it, told why it is there.
  game.addEventListener('sea-cross', (e) => {
    queueMicrotask(() => session?.game === game && crossSea(e.detail));
  });
  game.addEventListener('sea-fence', (e) => session?.game === game && fenced(e.detail));
  // Its sea bridges lead somewhere else now: those islands looked for.
  game.addEventListener('bridges', () => session?.game === game && session.started && session.fars?.set(game.world.lanes.map((l) => l.to.code)));
  game.addEventListener('fatal', (e) => {
    if (session?.game !== game) return;
    const { code, text, wrong, wait } = e.detail;
    // Over a bridge to an island that will not have you: back over it,
    // told why — and with a passcode to type, it is asked for there, to
    // cross again with it.
    if (bridge && !session.started) {
      const to = bridge.to;
      if (code === 'passcode' && !wait) bounceBack(bridge, { then: () => ui.passcodeDialog({ wrong, name: to.name }, (typed) => crossAgain(to, typed)) });
      else bounceBack(bridge, { text, icon: wait ? '⏳' : '🙈' });
      return;
    }
    backToTitle();
    // An island with a passcode: type it, and off you go again.
    if (code === 'passcode' && visit && !wait) {
      ui.passcodeDialog({ wrong }, (typed) => visitIsland(visit, typed));
      return;
    }
    ui.toast(wait ? '⏳' : code === 'ticket' ? '🎫' : '🙈', text, 'warn');
  });
  // A new game of the isle started (from the title, or from the isle): off
  // to its island, or back to the title, told why not.
  game.addEventListener('isle-run', (e) => {
    if (session?.game !== game) return;
    const { code, error } = e.detail;
    backToTitle();
    if (code) visitIsland(code);
    else ui.toast('🙈', error || 'A new game could not be started just now.', 'warn');
  });
  if (mode === 'host') {
    let known = link.room.pieces.changes;
    link.room.onUpdate = () => {
      if (!session) return;
      session.dirty = true;
      // (A special piece put down is out of a pocket for good, so the island
      // is saved with it on soon after: shared/special.js.)
      if (link.room.pieces.changes === known) return;
      known = link.room.pieces.changes;
      setTimeout(() => session?.link === link && session.dirty && saveIsland(), 1000);
    };
  }
  if (welcome) {
    link.rejoinWith(() => first(game));
    ui.setStatus(link.state, link.statusText);
    game.receive(welcome);
  } else link.start(() => first(game));
  updateListing();
  return session;
}

// linger: how long your island, peer to peer, stays open after you go (for
// your friends on it to hear where you went).
function endSession(save = true, { linger = 0 } = {}) {
  if (!session) return;
  const s = session;
  clearTimeout(s.goneTimer);
  if (save) saveIsland();
  // How the island looks, to see it across the sea from a sea bridge to it.
  if (s.started && !s.lookNoted) noteLook(s.game);
  session = null;
  updateListing();
  s.fars?.close();
  s.game.close();
  if (linger) setTimeout(() => s.link.close(), linger);
  else s.link.close();
  ui.detach();
  sound.stopMusic();
}

// on: straight on to another island of Adventure Isle (its next stage), still
// playing by itself if it was.
function backToTitle({ on = false } = {}) {
  endSession();
  if (reloadAtTitle) {
    reloadAs(reloadAtTitle);
    return;
  }
  piecesHome();
  if (!on) pilot.set(false);
  ui.hideLoading();
  if (demo.world) {
    renderer.setWorld(demo.world);
    renderer.terrain.buildAll();
    showDemoAvatar();
  }
  ui.showTitle(titleHandlers);
}

// The dedicated server lets go of an island two hours after everyone has left
// it, and of them all when it is started again: special pieces of yours that
// were on one are yours again (profile.js lend). Asked once you are on an
// island, by when what your other devices did has come in (keeper.js), and
// back at the title screen.
async function piecesHome() {
  if (!serverMode) return;
  for (const code of Object.keys(profile.data.lent)) {
    try {
      const res = await fetch(`api/island?code=${code}`, { cache: 'no-store' });
      if (!res.ok || (await res.json()).there !== false) continue;
    } catch {
      return;
    }
    const back = profile.islandGone(code);
    if (back) ui.toast('✨', `An island you were on is gone, so ${yourPieces(back)} ${Object.values(back).reduce((a, b) => a + b, 0) > 1 ? 'are' : 'is'} back with you!`);
  }
}

// Hosted islands are saved in this browser, often, and whenever the page goes away.
function saveIsland() {
  if (!session?.started || session.mode !== 'host' || !session.islandId) return;
  session.dirty = false;
  // (A guest's oldest island let go of is gone: the special pieces they had
  // there are theirs again. A player's is still at the keeper.)
  const ok = storage.storeIsland(session.islandId, session.link.exportSave(), who ? null : (old) => profile.givePieces(piecesIn(old)));
  if (!ok && !session.warnedFull) {
    session.warnedFull = true;
    ui.toast('💾', 'This browser is out of room to save islands. Use ⚙️ → Save island to a file.', 'warn');
  }
  keeper.nudge();
}
setInterval(() => {
  if (session?.dirty) saveIsland();
}, hurried(15000));

// The island you host peer to peer is on the keeper's list of open islands
// while friends can visit it: how many are on it, whether it has a passcode
// and so on, as they change. (On the dedicated server, the server lists it.)
// Played alone, or closed to new visitors, it is on it hidden, for the
// keeper's admin page alone, which can watch it unseen (shared/watch.js).
function updateListing() {
  const link = session?.mode === 'host' && session.started && !session.game.watching && !session.duel ? session.link : null;
  const open = link?.online && link.state === 'online' ? link.room.listing() : null;
  keeper.setListing(open ?? (link ? { ...link.room.listing({ anyway: true }), hidden: true } : null));
}
keeper.addEventListener('watch', (e) => {
  if (session?.mode === 'host' && session.started && session.game.code === e.detail.code) session.link.openToWatch();
});
setInterval(updateListing, hurried(3000));
window.addEventListener('pagehide', () => saveIsland());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveIsland();
});

// defense: a road for monsters to march along, and towers to build beside it (shared/defense.js).
function makeIsland({ theme, size, name, online, settings = null, defense = false }) {
  if (serverMode && online) {
    const link = new WsLink({ url: wsUrl() });
    // The first message makes the island; reconnecting later is an ordinary visit.
    startSession({
      link,
      mode: 'server',
      key: tokenKey('server', 'new'),
      loadingText: 'Making your island…',
      first: (game) => (game.code ? { ...game.joinMessage(), code: game.code } : { ...game.joinMessage(), t: 'create', theme, size, name, defense, ...(settings ? { settings } : {}) }),
    });
    return;
  }
  const islandId = storage.newIslandId();
  const link = new HostLink({ island: { theme, size, name, settings, defense }, online: online && !signalError, peerOptions });
  startSession({ link, mode: 'host', islandId, key: tokenKey('island', islandId), loadingText: 'Making your island…' });
  if (online && signalError) ui.toast('🙈', signalError, 'warn');
}

// via: over a bridge from the island with that code (you come out at the
// gate back to it). over and first: walked over a sea bridge onto it
// (crossSea).
function openIsland(id, save = null, { via = null, loadingText = 'Opening your island…', over = null, first = undefined } = {}) {
  const snapshot = save ?? storage.loadIsland(id);
  if (!snapshot) {
    ui.toast('😕', 'That island could not be found.', 'warn');
    return null;
  }
  let link;
  try {
    link = new HostLink({ island: { save: snapshot }, online: !signalError, peerOptions });
  } catch (error) {
    ui.toast('😕', `That island could not be opened: ${error.message}`, 'warn');
    return null;
  }
  return startSession({ link, mode: 'host', islandId: id, key: tokenKey('island', id), loadingText, via, over, ...(first ? { first } : {}) });
}

// passcode: the one you typed for an island that has one. pass: from an
// invitation, which lets you in without it. via and bridge: over a bridge
// (startSession).
function visitIsland(raw, passcode = '', pass = '', { isleNew = false, episode = 1, via = null, bridge = null, loadingText: text = '' } = {}) {
  const code = normalizeCode(raw);
  if (!isValidCode(code)) {
    ui.toast('🙈', 'An island code has 6 numbers.', 'warn');
    return null;
  }
  // (Asking one of the isle's games for a new one: game.js 'isle-run'.)
  // (And any island of the isle is told the tickets you hold: room.js join.)
  const extra = { ...isleTickets(), ...(isleNew ? { isle: 'new', ...(episode > 1 ? { episode } : {}) } : {}) };
  const loadingText = text || (isleNew ? '🌟 Starting a new game of Adventure Isle…' : 'Flying to your friend’s island…');
  if (serverMode) {
    const link = new WsLink({ url: wsUrl() });
    return startSession({ link, mode: 'server', key: tokenKey('server', code), loadingText, first: (game) => ({ ...game.joinMessage(), code, ...extra }), visit: code, passcode, pass, via, bridge });
  }
  if (signalError) {
    ui.toast('🙈', signalError, 'warn');
    return null;
  }
  const link = new GuestLink({ code, peerOptions });
  return startSession({ link, mode: 'guest', key: tokenKey('visit', code), loadingText, first: (game) => ({ ...game.joinMessage(), ...extra }), visit: code, passcode, pass, via, bridge });
}

// ------------------------------------------------ bridges

// The list of open islands, when there is one to ask and it answers soon;
// null when there is none, or it is slow.
async function openIslandsSoon(ms = 2500) {
  if (!titleHandlers.listAvailable()) return null;
  let timer = 0;
  try {
    return await Promise.race([openIslands(), new Promise((done) => (timer = setTimeout(() => done(null), hurried(ms))))]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// 🌉 Over the bridge at the gate `t` to the island `to` ({ code, name,
// theme }: shared/bridges.js). One of your own islands opens (you keep it,
// as from My islands); anyone else's is visited, as Visit a friend does.
// Either way you come out at its gate back here, if it has one. With a
// keeper's list of open islands to ask, an island not open is not crossed to
// at all (you stay); one that cannot be reached all the same sends you back
// over the bridge (bounceBack). passcode: typed for an island that has one.
async function crossBridge(t, to, passcode = '') {
  const s = session;
  if (!s?.started || s.crossing || s.duel || !isValidCode(to?.code)) return;
  const game = s.game;
  const from = { code: game.code, name: game.world.name, theme: game.world.theme, islandId: s.mode === 'host' ? s.islandId : null };
  if (to.code === from.code) return;
  const own = storage.listIslands().find((i) => i.code === to.code);
  if (!own) {
    s.crossing = true;
    const open = await openIslandsSoon();
    s.crossing = false;
    if (session !== s) return;
    const it = open?.find((i) => i.code === to.code);
    // (The dedicated server lists only islands someone is on, but keeps
    // the others a while: one not on its list may be there all the same,
    // and if not, it says so, and you come back over the bridge.)
    if (open && !it && !serverMode) {
      ui.toast('😴', `${to.name} is not open right now. When its owner is on it, cross the bridge again!`, 'warn');
      return;
    }
    if (it && it.players >= it.max) {
      ui.toast('🙈', `${to.name} is full right now. Try again soon!`, 'warn');
      return;
    }
    if (it?.passcode && !passcode && !visitedBefore(to.code)) {
      ui.passcodeDialog({ name: to.name }, (typed) => crossBridge(t, to, typed));
      return;
    }
  }
  s.crossing = true;
  game.crossing(t);
  // How this island looks, taken over the bridge: for that one's sea bridge
  // back here to show it across the sea (game.js welcome).
  const look = noteLook(game, to.code);
  s.lookNoted = true;
  const go = () => {
    if (session !== s) return;
    endSession(true);
    const bridge = { back: from, to };
    const loadingText = `🌉 Over the bridge to ${to.name}…`;
    const via = { code: from.code, name: from.name, theme: from.theme, ...(look ? { look } : {}) };
    if (own) openIsland(own.id, null, { via, loadingText });
    else visitIsland(to.code, passcode, '', { via, bridge, loadingText });
  };
  // Your own island, peer to peer, closes as you go: a moment first, for
  // your friends on it to hear where you went (they can follow you over).
  if (s.mode === 'host' && s.link.guestCount > 0) {
    ui.loading(`🌉 Over the bridge to ${to.name}…`);
    setTimeout(go, 700);
  } else go();
}

// How the island `game` is on looks from far off (shared/sea-bridges.js
// lookOf), mapped round its sea bridge to the island with code `toward`, if
// it has one, and remembered by its code (storage.js noteLook). Or '' for
// one never seen from a bridge (the isle, watched unseen, or unknown).
function noteLook(game, toward = '') {
  if (!game?.world || !game.me || game.watching || game.shared || !isValidCode(game.code) || !game.renderer.terrain.sea) return '';
  const lane = game.world.lanes.find((l) => l.to.code === toward);
  const look = lookOf(game.world, { lanes: game.world.lanes, around: lane ? { x: lane.x, z: lane.z } : null });
  if (look) storage.noteLook(game.code, look);
  return look;
}

// The island a bridge was crossed to could not be reached: back over it to
// the island you came from (bridge.back: yours to open again, or a
// friend's to visit), at the gate you left by. text: why, told there.
// then(): once back.
function bounceBack({ back, to }, { text = '', icon = '😴', then = null } = {}) {
  endSession(false);
  const via = { code: to.code, name: to.name, theme: to.theme };
  const loadingText = '🌉 Back over the bridge…';
  const s = back.islandId ? openIsland(back.islandId, null, { via, loadingText }) : visitIsland(back.code, '', '', { via, loadingText });
  if (!s) {
    backToTitle();
    if (text) ui.toast(icon, text, 'warn');
    return;
  }
  s.onStarted = () => {
    if (text) ui.toast(icon, text, 'warn');
    then?.();
  };
}

// Over the bridge to `to` again, with a passcode now: from its gate here.
function crossAgain(to, passcode) {
  const gate = session?.game.bridges.find((b) => b.to.code === to.code);
  if (gate) crossBridge(gate, gate.to, passcode);
}

// After the island's owner, over the bridge they went over to `to`, from
// the island `via` ({ code, name }), which went with them.
function followOver(to, via) {
  endSession(false);
  visitIsland(to.code, '', '', { via, loadingText: `🌉 Over the bridge to ${to.name}…` });
}

// ------------------------------------------------ sea bridges

// What this page knows of the islands the sea bridges of the island with
// code `code` lead to (far.js): your own from their saves, anyone else's
// seen live from its own page (or the server), unseen.
function farIslands(code) {
  const fars = new FarIslands({
    here: code,
    own: (c) => {
      const it = storage.listIslands().find((i) => i.code === c);
      const save = it ? storage.loadIsland(it.id) : null;
      return save?.meta && save.blocks ? save : null;
    },
    connect: (c) => (serverMode ? new WsLink({ url: wsUrl() }) : signalError ? null : new GuestLink({ code: c, peerOptions })),
  });
  const mine = () => session?.fars === fars;
  fars.addEventListener('change', () => mine() && session.game.seaBridgesChanged());
  fars.addEventListener('cells', (e) => mine() && renderer.farCells(e.detail.far.code, e.detail.far.world, e.detail.cells));
  fars.addEventListener('joined', (e) => mine() && overThere(e.detail.far, e.detail.msg));
  fars.addEventListener('refused', (e) => mine() && notLetOver(e.detail.far, e.detail.msg));
  return fars;
}

// You, as you are this moment, to take over a sea bridge.
function carried(game) {
  const b = game.me.body;
  return { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, onGround: b.onGround, flying: b.flying, yaw: game.me.yaw, anim: game.me.anim, speed: game.me.speed };
}

// The island `game` is on as you leave it over a sea bridge, to be seen
// across the sea from the one you walk onto (far.js seed); and where you
// came from, for that island (via: game.js welcome).
function leaving(game, to) {
  const look = noteLook(game, to);
  return {
    old: { code: game.code, world: game.world, bridges: game.bridges, env: { time: game.env.time, weather: game.env.weather, mode: game.env.mode } },
    via: { code: game.code, name: game.world.name, theme: game.world.theme, ...(look ? { look } : {}) },
  };
}

// Walked over the middle of the sea bridge `lane` (game.js seaCross): on
// the island at its far end now, its half of the bridge under you — just
// where you were, as you were, nothing shown in between (game.js welcome,
// renderer.js crossOver). One of your own islands opens (this one, peer to
// peer, closes as you go, a moment after, for your friends on it to hear
// where you went and come after you); anyone else's, seen from here all
// along (far.js), lets you in, or not, and you stay, told why (notLetOver).
// passcode: typed for one that has one.
function crossSea(lane, passcode = '') {
  const s = session;
  if (!s?.started || s.crossing || s.duel || !s.fars) return;
  const game = s.game;
  const far = s.fars.get(lane.to.code);
  if (!far?.world || !far.ready || !game.world.lanes.includes(lane)) return;
  const place = placeFar(lane, game.world, far.world, far.lanes, game.code);
  // (Walked away from the middle meanwhile: not over it after all.)
  const b = game.me.body;
  const along = lane.ox > 0 ? b.x - game.world.W : lane.ox < 0 ? -b.x : lane.oz > 0 ? b.z - game.world.D : -b.z;
  if (!place.back || along < SPAN - 1) return;
  const linger = s.mode === 'host' && s.link.guestCount > 0 ? 700 : 0;
  if (far.own) {
    const own = storage.listIslands().find((i) => i.code === far.code);
    if (!own) return;
    game.crossing(lane);
    s.lookNoted = true;
    const carry = carried(game);
    const at = place.fromHome(carry.x, carry.y, carry.z);
    const arrive = { x: at.x, y: at.y, z: at.z, yaw: place.yawFromHome(carry.yaw) };
    const { old, via } = leaving(game, far.code);
    endSession(true, { linger });
    openIsland(own.id, null, { via, over: { code: far.code, place, carry, world: far.world, old }, first: (g) => ({ ...g.joinMessage(), from: old.code, arrive }) });
    return;
  }
  const at = place.fromHome(b.x, b.y, b.z);
  const { passcode: _typed, pass: _pass, ...join } = game.joinMessage();
  const token = profile.token(tokenKey(serverMode ? 'server' : 'visit', far.code));
  const arrive = { x: at.x, y: at.y, z: at.z, yaw: place.yawFromHome(game.me.yaw) };
  if (!s.fars.join(far, { ...join, token, ...isleTickets(), ...(passcode ? { passcode } : {}), arrive })) return;
  const crossing = { far, lane, place, linger };
  s.crossing = crossing;
  // (No answer: you stay, and may walk over again.)
  crossing.timer = setTimeout(() => {
    if (session !== s || s.crossing !== crossing) return;
    s.crossing = null;
    ui.toast('😕', `${far.world.name} did not answer. Walk over again!`, 'warn');
  }, 10000);
}

// Let in over there (far.js joined): onto it, its welcome `msg` come on the
// very link it was seen by, which is the island's link now.
function overThere(far, msg) {
  const s = session;
  const c = s?.crossing;
  if (!c || c.far !== far) return;
  clearTimeout(c.timer);
  const game = s.game;
  // Where you are now: you went on walking while it answered.
  const carry = carried(game);
  game.crossing(c.lane);
  s.lookNoted = true;
  const { old, via } = leaving(game, far.code);
  const link = s.fars.take(far);
  endSession(true, { linger: c.linger });
  const code = far.code;
  const first = (g) => ({ ...g.joinMessage(), ...(serverMode ? { code } : {}), ...isleTickets() });
  startSession({ link, mode: serverMode ? 'server' : 'guest', key: tokenKey(serverMode ? 'server' : 'visit', code), loadingText: '', first, visit: code, via, over: { code, place: c.place, carry, world: far.world, old }, welcome: msg });
}

// Not let in over there (far.js refused): you stay on the bridge, told why;
// with a passcode to type, it is asked for, to walk over with it.
function notLetOver(far, msg) {
  const s = session;
  const c = s?.crossing;
  if (!c || c.far !== far) return;
  clearTimeout(c.timer);
  s.crossing = null;
  const name = far.world?.name ?? c.lane.to.name;
  if (msg.code === 'passcode' && !msg.wait) {
    ui.passcodeDialog({ wrong: msg.wrong === true, name }, (typed) => crossSea(c.lane, typed));
    return;
  }
  sound.play('no');
  ui.toast(msg.wait ? '⏳' : '🙈', msg.text || `${name} would not let you over just now.`, 'warn');
}

// Up at the fence across the middle of the sea bridge `lane` (game.js
// seaCross): why it cannot be walked over.
function fenced(lane) {
  const here = session.game.world.name;
  const there = lane.to.name;
  const text =
    lane.why === 'unjoined'
      ? `Only half a bridge so far! ${there} needs a 🌊 Sea Bridge to ${here} too: where the two halves meet, you can walk over.`
      : lane.why === 'busy'
        ? `Lots of friends are looking at ${there} right now. Try again soon!`
        : lane.why === 'steep'
          ? `The two halves are too far apart in height to meet. Move this bridge’s arch, or ${there}’s, up or down!`
          : `${there} is not open right now. When someone is on it, the fence opens!`;
  ui.toast('🌊', text, 'warn');
}

// The keeper's admin page watching an island unseen (shared/watch.js): its
// ticket, signed by the keeper, lets this page in without a player, so
// nobody there sees it, and it flies about, touching nothing.
function watchIsland(raw, ticket) {
  const code = normalizeCode(raw);
  if (!isValidCode(code) || serverMode || signalError) {
    ui.toast('🙈', signalError || 'That island cannot be watched from here.', 'warn');
    return;
  }
  const link = new GuestLink({ code, peerOptions });
  startSession({ link, mode: 'guest', key: tokenKey('watch', code), loadingText: '👁️ Flying over the island, unseen…', first: () => ({ t: 'watch', ticket }), watching: '👁️ Watching unseen' });
}

// A copy of a player's island the keeper kept, from its admin page (same
// computer): opened here to look round as nobody, its animals and weather
// going on, but never saved, listed or open to anyone. copy: "device/island".
async function lookAtCopy(copy, day) {
  const [device, id] = copy.split('/');
  let save = null;
  try {
    const res = await fetch(`/admin/api/devices/${encodeURIComponent(device)}/islands/${encodeURIComponent(id)}${day ? `?day=${encodeURIComponent(day)}` : ''}`, { cache: 'no-store' });
    if (res.ok) save = await res.json();
  } catch {}
  let link = null;
  try {
    link = save && new HostLink({ island: { save }, online: false, watch: true });
  } catch {}
  if (!link) {
    ui.toast('😕', 'That copy could not be opened. Open it from the keeper’s admin page, on its computer.', 'warn');
    return;
  }
  startSession({ link, mode: 'host', key: tokenKey('copy', id), loadingText: '👁️ Opening the kept copy…', watching: `👁️ Saved copy · ${day || 'latest'}` });
}

// A duel with the soul of a soul weapon of yours (shared/nod/duel.js), put together at
// the Soul Forge (ui-souls.js): on a little world of its own, in this page alone, and
// after it back to the island you were on (or the title). Once more: the same again.
function soulDuel(key) {
  const w = soulOf(key);
  if (!w) return;
  const back = session?.duel ? session.back : session?.game.shared ? session.visit || '' : '';
  const link = new HostLink({ island: { soul: key }, online: false });
  startSession({ link, mode: 'host', key: tokenKey('duel', key), loadingText: `${w.icon} ${w.soul.name} is waiting…` });
  Object.assign(session, { duel: key, back });
}

function leaveDuel() {
  const back = session?.back;
  const won = ui.duelWon;
  ui.duelWon = '';
  backToTitle();
  if (!back) return;
  visitIsland(back);
  // (Friends there hear whose weapon is yours now.)
  if (won) session?.game.addEventListener('welcome', () => session?.game.send({ t: 'soul', op: 'won', w: won }), { once: true });
}

// Whether you have been on this island before, and so come back without its passcode.
function visitedBefore(code) {
  return Boolean(profile.token(tokenKey(serverMode ? 'server' : 'visit', code)));
}

// The list of open islands: the dedicated server's own, or peer to peer,
// the keeper's. Resolves with the listings; rejects with a KeeperProblem
// (none: there is no keeper to ask).
async function openIslands() {
  if (!serverMode) return keeper.openIslands();
  const res = await fetch('api/islands', { cache: 'no-store' });
  if (!res.ok) throw new KeeperProblem('bad');
  const reply = await res.json();
  return (Array.isArray(reply.islands) ? reply.islands : []).map(cleanListing).filter(Boolean);
}

const CTB_TRIES = 4;
// keeper.start()'s promise, once boot has called it.
let keeperStarted = Promise.resolve();
// The name someone not logged in last gave on the CTB island, on this device.
const WATCH_NAME_KEY = 'kidsworld.watch-name';
const CTB_RETRY_MS = hurried(3000);

// The CTB island (server/ctb-office.js), straight from the link ?ctb: the
// one island anyone can come to without logging in, to watch CTB's workers
// at work, under a name they type (logged in, their own). It is the open
// island marked watch; leaving it is the title screen.
// Peer to peer (as on GitHub Pages), the list is the keeper's: it waits for
// the keeper client to have started (a request sent sooner is lost when its
// start sets it idle), and asks again a few times while the keeper is still
// being reached. started: keeper.start()'s promise.
async function watchCtb(started) {
  if (!serverMode) await started;
  let island = null;
  for (let tries = 0; tries < CTB_TRIES && !island; tries++) {
    if (tries) await new Promise((done) => setTimeout(done, CTB_RETRY_MS));
    try {
      island = (await openIslands()).find((i) => i.watch) ?? null;
    } catch (error) {
      if (error?.code === 'none') break;
    }
  }
  if (!island) {
    ui.toast('🏢', 'The CTB island is not open right now. Try again later!', 'warn');
    return;
  }
  // Back at the title, 🏢 CTB.
  ui.ctbCode = island.code;
  if (!loginHandlers.required()) {
    visitIsland(island.code);
    return;
  }
  // Not logged in: a name of their own first, which this device remembers.
  let typed = '';
  try {
    typed = localStorage.getItem(WATCH_NAME_KEY) ?? '';
  } catch {}
  ui.watchNameDialog(typed, (name) => {
    try {
      localStorage.setItem(WATCH_NAME_KEY, name);
    } catch {}
    profile.update({ name });
    visitIsland(island.code);
  });
}

// ------------------------------------------------ inviting players

// Inviting a player from the players list to the island you are on: its
// code, name and kind, and as its owner, a pass that lets them in without
// its passcode. Rejects with a KeeperProblem (see KeeperClient.invite).
async function invitePlayer(id) {
  const g = session?.game;
  if (!g?.code || !g.world) throw new KeeperProblem('bad');
  const island = {
    code: g.code,
    name: g.world.name,
    theme: g.world.theme,
    size: SIZES.find((s) => s.side === g.world.W)?.key ?? SIZES[0].key,
    server: serverMode,
  };
  if (g.settings.passcode && g.pid === g.host) {
    const pass = await g.askPass();
    if (pass) island.pass = pass;
  }
  return keeper.invite(id, island);
}

// Someone invited you to their island: a card says who and where, unless you
// are there already, or it is on a dedicated server and you are playing peer
// to peer (or the other way round), where its code means nothing.
function invited({ from, island }) {
  if (island.server !== serverMode || (session?.game.code === island.code && session.started)) return;
  ui.invitation({ from, island }, () => {
    // Off the island you are on first, saving it if it is yours.
    if (session) backToTitle();
    visitIsland(island.code, '', island.pass ?? '');
  });
}

// Logged in, you are playing now while the page is on screen.
function present() {
  keeper.setPresent(Boolean(who) && !document.hidden);
}
document.addEventListener('visibilitychange', present);

function wsUrl() {
  const u = new URL('ws', location.href);
  u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  u.search = '';
  return u.href;
}

function inviteLink() {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('code', session?.game.code ?? '');
  if (params.get('signal')) u.searchParams.set('signal', params.get('signal'));
  return u.href;
}

function downloadIsland() {
  if (!session || session.mode !== 'host') return;
  const snap = session.link.exportSave();
  const blob = new Blob([JSON.stringify(snap)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  // Named after the island, in letters and numbers of any language.
  const base = (snap.meta?.name ?? '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase();
  a.download = `${base || 'island'}.kidsworld.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ------------------------------------------------ logging in and out

// What the page says once it has reloaded as someone else.
const GREETINGS = {
  login: ['🔑', (name) => `Hi, ${name}! You are logged in. Your islands are on their way from the island keeper.`],
  adopted: ['🧳', (name) => `Hi, ${name}! What you made on this device is yours now, on all your devices.`],
  made: ['🔑', () => 'Your login is ready! Log in on your other devices with your username and password.'],
  logout: ['👋', () => 'Logged out. See you soon!'],
  gone: ['🔑', () => 'Your login was taken away at the island keeper. Log in again, or make a new one, to play.'],
};
let reloadAtTitle = '';
let lookTimer = 0;

function reloadAs(greeting) {
  try {
    sessionStorage.setItem('kidsworld.greeting', greeting);
  } catch {
    // no greeting, then
  }
  location.reload();
}

function greet() {
  let greeting = '';
  try {
    greeting = sessionStorage.getItem('kidsworld.greeting') ?? '';
    sessionStorage.removeItem('kidsworld.greeting');
  } catch {
    return;
  }
  const [icon, text] = GREETINGS[greeting] ?? [];
  if (icon) setTimeout(() => ui.toast(icon, text(profile.name)), 400);
}

// The most updates the window opens with by itself.
const NEWS_MAX = 10;

// 📰 What's new since you last played on this device, by itself once a page.
// Someone who has never played has nothing to catch up on: it is all new. A
// player new to this device goes by what was seen here before they logged
// in, which was most likely them.
function showNews() {
  if (loginHandlers.required() || ui.modalOpen) return;
  const seen = storage.load('seenNews', null) ?? storage.loadFor(null, 'seenNews', null);
  storage.save('seenNews', latestNews());
  if (seen === null && !profile.data.seenHelp) return;
  const news = newsSince(seen).slice(0, NEWS_MAX);
  if (news.length) ui.newsDialog(news);
}

// Logged in somewhere else: this device plays as them from now on, with
// their own things here if they played here before, else what the keeper
// has of them (keeping this device's settings). adopt: the guest's things
// here are theirs, and come along (the keeper has moved its copies of them
// already); the guest starts afresh.
function playAs({ player, token, username = '', profile: kept }, { adopt = false } = {}) {
  const d = profile.data;
  const here = storage.loadFor(player, 'profile', null);
  let mine = here ?? (kept ? { ...kept, settings: d.settings, hotbar: d.hotbar, seenHelp: d.seenHelp } : null);
  if (adopt) profile.freeze();
  if (adopt && storage.moveGuestIslandsTo(player)) {
    const base = here && kept ? { ...here, ...mergeProfiles(here, kept) } : (mine ?? {});
    mine = { ...base, ...addProgress(base, d), changedAt: Date.now(), tokens: { ...d.tokens, ...base.tokens }, lent: addLent(d.lent, base.lent) };
    // The isle's own world of the guest joins the player's here, too.
    const isleHere = storage.loadFor(player, 'adventure', null);
    const guestIsle = storage.load('adventure', null);
    if (guestIsle) storage.saveFor(player, 'adventure', isleHere ? { ...isleHere, ...addProgress(isleHere, guestIsle) } : guestIsle);
    storage.resetGuest();
  }
  if (mine && mine !== here) storage.saveFor(player, 'profile', mine);
  storage.saveWho({ player, token, username });
  storage.notePlayer({ player, username, name: mine?.name ?? kept?.name ?? '', look: mine?.look ?? kept?.look ?? null });
  reloadAs(adopt ? 'adopted' : 'login');
}

// The guest made a login: their things here become the player's.
function becamePlayer({ player, token, username = '' }) {
  profile.store();
  keeper.store();
  if (!storage.moveGuestTo(player)) throw new KeeperProblem('room');
  storage.useSpace(player);
  storage.saveWho({ player, token, username });
  storage.notePlayer({ player, username, name: profile.name, look: profile.look });
}

// The keeper says the login this page used is gone (taken away in its
// admin pages): this device plays as the guest again, as soon as it can.
function loginGone() {
  storage.saveWho(null);
  if (who) storage.forgetPlayer(who.player);
  if (session) reloadAtTitle = 'gone';
  else reloadAs('gone');
}

const loginHandlers = {
  available: () => Boolean(keeper.config),
  who: () => who,
  // Nobody plays without logging in. Automated tests of everything else
  // play as the guest, saying so before the page starts.
  required: () => !who && window.kidsWorldGuests !== true,
  // The login's username, which only you see (in games you are your made-up name).
  username: () => keeper.login?.username || '',
  // Players who logged in on this device before, to pick from.
  known: () => storage.knownPlayers().filter((p) => p.player !== who?.player && (p.username || p.name)),
  // What the guest has on this device, for a player logging in to bring
  // along if it is theirs: { name, islands, stickers, treasures }, or null.
  guest: () => {
    if (who) return null;
    const d = profile.data;
    const things = {
      name: profile.name,
      islands: storage.listIslands().length,
      stickers: Object.keys(d.stickers).length,
      treasures: Object.values(d.basket).reduce((a, b) => a + b, 0),
    };
    return things.islands || things.stickers || things.treasures ? things : null;
  },
  // Resolves with the keeper's answer, for enter() once you say whether the
  // guest's things here are yours.
  logIn: (username, password) => keeper.logIn(username, password),
  enter: async (reply, adopt) => {
    if (adopt) await keeper.adopt(reply.player, reply.token);
    playAs(reply, { adopt });
  },
  // Logged in: a new password. As the guest: a login with this username
  // (asName: as your name in games too), after which the page reloads as the
  // player once the dialog saying so is closed.
  make: async (password, username = null, { asName = false } = {}) => {
    const reply = await keeper.makeLogin(password, who ? null : username);
    if (!who && asName && reply.username !== profile.name) profile.update({ name: reply.username });
    if (!who) becamePlayer(reply);
    return reply;
  },
  made: () => reloadAs('made'),
  logOut: async () => {
    await keeper.logOut();
    storage.saveWho(null);
    reloadAs('logout');
  },
  keeper,
};

const titleHandlers = {
  make: (opts) => makeIsland(opts),
  visit: (code, passcode = '') => visitIsland(code, passcode),
  // The list of open islands is there with the dedicated server, or a keeper.
  listAvailable: () => serverMode || Boolean(keeper.config),
  openIslands,
  // 🌟 The shared isle, from the title screen: its games going on (server/
  // adventure.js), off whichever list there is. Just one, at stage 1: straight
  // there; more, or one further on: the games to pick from, or a new one.
  sharedIsle: async () => {
    let games = [];
    try {
      games = (await openIslands()).filter((i) => i.public);
    } catch {
      // no list to ask
    }
    if (games.length === 1 && (games[0].adventure?.stage ?? 1) === 1) {
      visitIsland(games[0].code);
      return;
    }
    if (games.length) {
      ui.isleGamesDialog(games);
      return;
    }
    ui.visitDialog();
    ui.toast('😴', 'The shared isle is not on the list right now. Try again in a moment!', 'warn');
  },
  // A new game of the isle, from stage 1 (of the episode of its story asked
  // for, the first unless said), kept apart from the others: asked of one of
  // its games (viaCode), which says where the new one is.
  newIsleGame: (viaCode, episode = 1) => visitIsland(viaCode, '', '', { isleNew: true, episode }),
  // A duel with the soul of a soul weapon, from the Soul Forge there.
  soulDuel,
  // 🏢 The CTB island, straight from the title screen.
  ctb: () => watchCtb(keeperStarted),
  visitedBefore,
  islands: () => storage.listIslands(),
  // Friends' islands you have been on, the latest first, to put a bridge to.
  visitedIslands: () => storage.visitedIslands(),
  // How an island you have been on looks, for a sea bridge to it ('' if not known).
  islandLook: (code) => storage.islandLook(code),
  open: (id) => openIsland(id),
  forget: (id) => {
    // (The special pieces you had there are yours again.)
    profile.givePieces(piecesIn(storage.loadIsland(id)));
    storage.forgetIsland(id);
    keeper.forget(id);
  },
  login: loginHandlers,
  openFile: (save) => {
    const id = storage.newIslandId();
    openIsland(id, withoutPieces(save));
  },
  // In a game, friends see the new look, and the new display name, once
  // you stop typing it for a moment.
  lookChanged: () => {
    clearTimeout(lookTimer);
    if (session?.game) lookTimer = setTimeout(() => session?.game?.send({ t: 'look', look: (session?.game?.profile ?? profile).shownLook, name: profile.name }), 400);
    else showDemoAvatar();
  },
  portrait: (look, options) => renderer.portrait(look, options),
  theme: () => renderer.world?.theme,
  lookOpen: () => lookAtMe(true),
  lookDone: () => lookAtMe(false),
};

const gameHandlers = {
  // 🌉 Over a bridge (crossBridge), from its gate's window (ui.js bridgeDialog).
  crossBridge: (t, to) => crossBridge(t, to),
  canInvite: () => session && (session.mode !== 'host' || session.link.online),
  inviteLink,
  invitePlayer,
  canToggleOnline: () => session?.mode === 'host' && !session.duel && !signalError,
  isOnline: () => session?.link.online ?? false,
  setOnline: (on) => {
    session?.link.setOnline(on);
    ui.renderIsland();
    updateListing();
  },
  // A passcode for the island ('' for none), as its owner.
  setPasscode: (passcode) => session?.game.send({ t: 'host', cmd: 'passcode', passcode }),
  // The owner's song for the island (an MP3 File), or null for the island
  // music. Resolves to '' or what is wrong with it.
  playSong: async (file) => {
    const s = session;
    if (!s) return '';
    if (!file) {
      s.game.stopSong();
      if (s.islandId) forgetSongOf(s.islandId);
      return '';
    }
    const problem = await s.game.playSong(file).catch(() => 'That song could not be read.');
    if (!problem && s.mode === 'host' && s.islandId) keepSong(s.islandId, file, file.name);
    return problem;
  },
  // On to the shared isle's next stage, its island's code (ui.js nextStageNews).
  nextStage: (code) => {
    if (!session) return;
    backToTitle({ on: true });
    visitIsland(code);
  },
  canSave: () => session?.mode === 'host' && !session.duel,
  saveFile: () => downloadIsland(),
  keeper,
  login: loginHandlers,
  applySettings: () => applySettings(),
  soulDuel,
  leaveDuel,
  leave: () => (session?.duel ? leaveDuel() : backToTitle()),
};
Object.assign(ui, { handlers: titleHandlers });

// ------------------------------------------------ keys and pointer

input
  .on('unlock', () => sound.unlock())
  .on('tap', (ndc, button) => {
    const g = session?.game;
    if (!g || ui.modalOpen || g.watching) return;
    if (g.holdActed) {
      g.holdActed = false;
      return;
    }
    g.use(ndc, button === 2);
  })
  // (Snow to work on a Real Snow Island: snow/play.js.)
  .on('grabs', () => session?.game?.snowPlay?.can() === true)
  .on('grab', (ndc, type) => Boolean(session?.game?.snowPlay) && !ui.modalOpen && !session.game.watching && session.game.snowPlay.press(ndc, type))
  .on('drag', (ndc) => session?.game?.snowPlay?.drag(ndc))
  .on('drop', (cancelled) => session?.game?.snowPlay?.release(cancelled))
  .on('hold', (down, ndc) => {
    const g = session?.game;
    if (!g || g.watching) return;
    if (down) {
      g.holding = { at: performance.now() + 420, ndc };
      g.holdActed = false;
    } else if (g.holding) {
      g.holdActed = g.holding.acted === true;
      g.holding = null;
    }
  })
  .on('orbit', (dx, dy, type) => {
    const k = type === 'touch' ? 0.009 : 0.006;
    renderer.orbit(-dx * k, dy * k);
    pilot.looked();
  })
  .on('zoom', (f) => renderer.zoom(f))
  .on('pickBlock', (ndc) => {
    if (session?.game && !ui.modalOpen && !session.game.watching) session.game.pickBlock(ndc);
  })
  .on('keyup', (code, e) => session?.game?.gig?.keyUp(code, e))
  .on('key', (code, e) => {
    const g = session?.game;
    if (!g || ui.modalOpen) return false;
    // On a stage of Melody Isle, the lanes' keys play notes (gig/gig-game.js).
    if (g.gig && !g.watching && g.gig.keyDown(code, e)) return true;
    // Watching unseen: only the camera, photos and music (flying about, up
    // and down, needs no key of its own: see Game.ghostMove).
    if (g.watching && !['KeyL', 'KeyP', 'KeyM'].includes(code)) return false;
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      ui.selectSlot(n === 0 ? 9 : n - 1);
      return true;
    }
    switch (code) {
      case 'KeyE':
      case 'KeyB':
      case 'Tab':
        ui.toyBox();
        return true;
      case 'KeyT':
      case 'Enter':
        ui.sayDialog();
        return true;
      case 'KeyG':
        ui.emoteDialog();
        return true;
      case 'KeyF':
        g.toggleFly();
        return true;
      case 'KeyQ':
        g.toggleRide();
        return true;
      case 'KeyX':
        g.attack();
        return true;
      case 'KeyN':
        if (!g.cycleWeapon()) return false;
        return true;
      // 🎯 A weapon you aim yourself into your hand, or the one before it back.
      case 'KeyO':
        g.swapAimed();
        return true;
      // 🤖 Playing by itself, on Adventure Isle (auto/pilot.js).
      case 'KeyU':
        return pilot.toggle();
      case 'KeyY':
        if (!g.world) return false;
        g.drink();
        return true;
      // 🌱 Buy land on a Grow Island: the block of land in front of you.
      case 'KeyK':
        if (!g.landTarget) return false;
        g.buyLand();
        return true;
      case 'KeyV':
        if (g.nod) {
          g.nod.fight.burst();
          return true;
        }
        if (!g.defense) return false;
        g.defend();
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyC':
        // Down, as ever, and off an animal on land.
        g.pressDown();
        return false;
      case 'KeyZ':
        g.undo();
        return true;
      case 'KeyI':
        ui.backpackDialog();
        return true;
      case 'KeyH':
        ui.helpDialog();
        return true;
      case 'KeyL':
        ui.nextView();
        return true;
      case 'KeyP':
        ui.takePhoto();
        return true;
      case 'KeyM':
        profile.setting('music', profile.settings.music > 0 ? 0 : 0.5);
        sound.setLevels(profile.settings);
        ui.toast(profile.settings.music > 0 ? '🎵' : '🔇', profile.settings.music > 0 ? 'Music on' : 'Music off');
        return true;
      default:
        return false;
    }
  });

// ------------------------------------------------ the frame loop

let last = performance.now();
function step(dt) {
  const g = session?.game;
  if (g?.world && session.started) {
    // (Playing by itself, on Adventure Isle: its moves in place of the keys'.)
    g.update(dt, pilot.drive(g, input, dt));
    pilot.tidy();
    ui.frame(dt);
  } else if (!session) {
    demoFrame(dt);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  step(dt);
  watchPerformance(now);
}

// For automated tests: the running pieces, and a way to step time without frames.
window.kidsWorld = {
  market,
  profile,
  isle,
  quizBook,
  renderer,
  ui,
  input,
  pilot,
  keeper,
  get session() {
    return session;
  },
  get game() {
    return session?.game ?? null;
  },
  // Only the last step is drawn. Drawing them all would hand a software GPU
  // (all a CI machine has) seconds of frames to work through, and nothing new
  // reaches the screen until it is done: not a speech bubble, not a toast.
  step(seconds = 1 / 60, times = 1) {
    try {
      for (let i = 0; i < times; i++) {
        renderer.drawing = i === times - 1;
        step(seconds);
      }
    } finally {
      renderer.drawing = true;
    }
  },
};

async function boot() {
  try {
    const res = await fetch('api/info', { cache: 'no-store' });
    if (res.ok) {
      const info = await res.json();
      serverMode = info.app === 'kids-world' && info.mode === 'server' && params.get('p2p') !== '1';
    }
  } catch {
    serverMode = false;
  }
  startDemo();
  ui.showTitle(titleHandlers);
  greet();
  // From the keeper's admin page: watching an island unseen, straight away.
  if (params.has('watch') || params.has('copy')) {
    // (Never at the keeper itself, so not on its list of players playing.)
    if (params.has('copy')) lookAtCopy(params.get('copy'), params.get('day') ?? '');
    else watchIsland(params.get('watch'), params.get('ticket') ?? '');
    requestAnimationFrame(frame);
    return;
  }
  const code = normalizeCode(params.get('code'));
  // An invitation's link waits until you have logged in (it is still in the address).
  if (isValidCode(code) && !loginHandlers.required() && !params.has('ctb')) ui.visitDialog(code);
  else if (!params.has('ctb')) showNews();
  requestAnimationFrame(frame);
  present();
  keeperStarted = keeper.start();
  if (params.has('ctb')) watchCtb(keeperStarted);
}

boot();
