// Puts the island on screen: the terrain, the sky, players and their pets, animals and monsters,
// the pictures on drawing boards,
// Adventure Isle's flags (and the stomps of its bosses), the preview
// of what a tool is about to do, and a camera that follows you around (and
// never ends up inside a hill). Everything that moves is a glossy toy under a
// studio's light (render/toon.js); at the better picture qualities it casts
// shadows on the ground, everything is shaded where it meets something, and
// what the camera is not looking at goes soft, as in a photo of a toy (see
// QUALITY).
import { MAX_MICRO_EDIT, MICRO_N, MICRO_RGB } from '../shared/micro.js';
import * as THREE from '../../vendor/three.module.js';
import { RoomEnvironment } from '../../vendor/three-addons/environments/RoomEnvironment.js';
import { FXAAPass } from '../../vendor/three-addons/postprocessing/FXAAPass.js';
import { GTAOPass } from '../../vendor/three-addons/postprocessing/GTAOPass.js';
import { OutputPass } from '../../vendor/three-addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../../vendor/three-addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from '../../vendor/three-addons/postprocessing/UnrealBloomPass.js';
import { BLOCKS, DIRT, GRASS, OPAQUE, SOLID, TREE_PART } from '../shared/blocks.js';
import { CRITTER_INFO, headTop } from '../shared/critters.js';
import { LightMap } from '../shared/light.js';
import { STOMP } from '../shared/monsters.js';
import { raycast } from '../shared/raycast.js';
import { stampByKey } from '../shared/stamps.js';
import { MAX_EDIT_CELLS } from '../shared/tools.js';
import { lookHair, lookTall } from '../shared/words.js';
import { World } from '../shared/world.js';
import { FlagModel, KingModel, Shockwave } from './adventure-models.js';
import { makeBoss } from './boss-models.js';
import { BeamFlash, Thrown, WarnRing, WarnStrip } from './boss-fx.js';
import { PartBeam, soulShows, SpiritWolf } from './soul-fx.js';
import { Meteor, RainbowBeam, ZapBolt } from './weapon-fx.js';
import { isBoss } from '../shared/bosses.js';
import { ANIM, Avatar, shirtHex, weapon } from './avatar.js';
import { coarsely } from './grain.js';
import { realArm } from './life/arms.js';
import { CritterModel } from './critter-models.js';
import { Drawings } from './drawings.js';
import { RoboKits } from './robokits.js';
import { GoBoards } from './go-boards.js';
import { Screens } from './screens.js';
import { Tornado } from './tornado-model.js';
import { Effects } from './effects.js';
import { Jolt } from './jolt.js';
import { FireView } from './fire.js';
import { shownBox } from './monster-figures.js';
import { setFurLayers } from './dog-fur.js';
import { MonsterModel } from './monster-model.js';
import { MosquitoModel, QueenMosquitoModel } from './mosquito-model.js';
import { SkyBatModel } from './skybat-model.js';
import { BalloonBlobModel } from './balloon-model.js';
import { gliderModel } from './glider-model.js';
import { FalconModel, RavenModel, WispModel } from './real-flyers.js';
import { JellyModel } from './jelly-model.js';
import { SaucerModel } from './saucer-model.js';
import { Shots } from './shot-fx.js';
import { PetModel, petSeat } from './pet-models.js';
import { SpiderModel } from './spider-model.js';
import { MoleModel } from './mole-model.js';
import { MummyModel } from './mummy-model.js';
import { ShroomModel, SnapperModel } from './isle-monsters.js';
import { makeBeast } from './beasts.js';
import { isBeast } from '../shared/beasts.js';
import { environment, Sky } from './sky.js';
import { RealFlagModel } from './real-models.js';
import { isRealAnimal, RealAnimal } from './real-animals.js';
import { NEAR_FADE } from './block-light.js';
import { Terrain } from './terrain.js';
import { brickModel, brickReady, brickStudio, gemTurns } from './special/index.js';
import { frameSweet, SWEET_DETAIL, sweetModel } from './sweets/index.js';
import { SeaBridges } from './sea-bridges.js';
import { setStudio, toyLight } from './toon.js';
import { cartoonLight } from './cartoon-light.js';
import { NestModel } from './bluster-models.js';
import { NodView } from './nod/view.js';
import { nodLight } from './nod/light.js';
import { nodKey, nodWorld } from '../shared/nod/worlds/index.js';
import { BookView } from './book/view.js';
import { AvatarCards } from './book/cards.js';
import { BOOK_D, BOOK_VIEW_H } from './book/themes.js';
import { bookKey, bookLevel } from '../shared/book/stories/index.js';
import { GigView, GIG_THEMES } from './gig/view.js';
import { gigKey } from '../shared/gig/index.js';
import { isVista } from './vista/themes.js';
import { isReal } from './real.js';
import { isLife } from './life/index.js';
import { SkyCourseView } from './sky-course.js';
import { realCreature } from './life/monsters.js';
import { sendAhead } from './life/paint.js';
import { isCartoon } from './cartoon.js';

// All of the biggest edit there can be, a huge tent on a hillside say.
const MAX_PREVIEW = MAX_EDIT_CELLS;
// Nearer than this along the view, more than half of a block is dissolved.
const SEE_THROUGH = (NEAR_FADE[0] + NEAR_FADE[1]) / 2;
// How far up the camera looks with an aimed weapon in hand (orbit): high
// enough to shoot at a Sky Bat right over you.
const AIM_UP = -1.15;
// The ways of looking the camera button steps through, in order.
export const VIEWS = {
  behind: { dist: 8, pitch: 0.45 },
  eyes: { dist: 0.35, pitch: 0.12 },
  sky: { dist: 18, pitch: 1.25 },
};
const tmpV = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();
const tmpX = new THREE.Vector3();
const tmpY = new THREE.Vector3();
const tmpZ = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const FLASH = new THREE.Color('#e8ecff');

// How finished each picture is, best first: drawn into a picture of its own
// (post) of at most this many pixels (fewer pixels per CSS pixel on a big,
// sharp screen), multisampled this many times for smooth edges (or smoothed
// afterwards, FXAA); shaded where things meet (ambient occlusion, worked out
// on at most this many pixels and spread over the picture, with this many
// samples); soft out of focus (dof); with the shadows of what moves on a map
// this many texels across; and with a dog's fur in at most this many layers
// (dog-fur.js). The lowest draws straight to the screen with none of the
// rest: still glossy toys.
export const QUALITY = {
  high: { post: true, pixels: 4.2e6, samples: 4, ao: 1.2e6, aoSamples: 12, dof: true, shadows: 2048, fur: 18 },
  medium: { post: true, pixels: 2.6e6, samples: 0, ao: 0.4e6, aoSamples: 8, dof: false, shadows: 1024, fur: 10 },
  low: { post: false, pixels: Infinity, samples: 0, ao: 0, aoSamples: 0, dof: false, shadows: 0, fur: 5 },
};
// And of at most this many on a Real Island.
const plainDepth = new THREE.MeshDepthMaterial();
const LIFE_PIXELS = { high: 2.6e6, medium: 1.9e6, low: 2.6e6 };
// Watching an island unseen (free), the camera backs off this far at most,
// and sees at least this far, so a whole island is in sight.
const FREE_DIST = 140;
const FREE_FOG = 320;
// Shadows are drawn this far round you, either way, fading out before the
// edge; on an island drawn as the real thing (real.js), where everything
// casts them, the land and the trees too, further.
const SHADOW_EXTENT = 13;
const REAL_SHADOW_EXTENT = 44;
const NOD_SHADOW_EXTENT = 24;
// A storybook's colours over Toon Isle (cartoon.js), once the picture is in
// the screen's colours: dull colours a little richer (vibrance), a gentle S
// of contrast, the shade a touch cooler and the light a touch warmer, and
// the corners a little darker, as a page's are.
function gradePass(how = {}) {
  const pass = new ShaderPass(
    new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        vibrance: { value: 0.25 },
        contrast: { value: 0.12 },
        vignette: { value: 0.2 },
        lift: { value: 1 },
        cool: { value: new THREE.Color(0.95, 0.98, 1.06) },
        warm: { value: new THREE.Color(1.04, 1.01, 0.95) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float vibrance;
        uniform float contrast;
        uniform float vignette;
        uniform float lift;
        uniform vec3 cool;
        uniform vec3 warm;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 col = c.rgb;
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
          col = mix(vec3(l), col, 1.0 + vibrance * (1.0 - sat));
          col = pow(clamp(col, 0.0, 1.0), vec3(lift));
          col = mix(col, col * col * (3.0 - 2.0 * col), contrast);
          col *= mix(cool, warm, smoothstep(0.15, 0.85, l));
          vec2 d = (vUv - 0.5) * vec2(1.0, 0.8);
          col *= 1.0 - vignette * smoothstep(0.32, 0.78, length(d));
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
        }`,
    }),
  );
  for (const [k, v] of Object.entries(how)) pass.uniforms[k].value = v;
  return pass;
}
// On a Real Island, as a good lens and film have it: a little softer in the
// shade, a little less gaudy, a shade darker in the corners.
const PHOTO = { vibrance: -0.14, contrast: 0.1, vignette: 0.13, lift: 0.93, cool: new THREE.Color(0.985, 0.995, 1.015), warm: new THREE.Color(1.012, 1.002, 0.985) };

// A stamp's blocks standing on a clod of turf a block wider all round than
// they are.
function stampOnTurf(key) {
  const cells = stampByKey(key)?.cells ?? [];
  const xs = cells.map((c) => c[0]);
  const zs = cells.map((c) => c[2]);
  const foot = Math.min(0, ...cells.map((c) => c[1]));
  const out = [];
  for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++) {
    for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z++) {
      for (let y = foot - 1; y < 0; y++) out.push([x, y, z, y === -1 ? GRASS : DIRT]);
    }
  }
  return [...out, ...cells.map(([x, y, z, id]) => [x, y, z, id])];
}

// What each animal and vehicle leaves in deep snow, but for those with small
// paws or two rows of wheels (life/snow/ FEET).
const STEPS = Object.fromEntries(
  Object.entries({
    hooves: ['sheep', 'pony', 'cow', 'giraffe', 'reindeer', 'unicorn', 'zebra', 'camel'],
    bigpaws: ['dog', 'lion', 'tiger', 'panda', 'kangaroo', 'dragon'],
    polarbear: ['polarbear', 'elephant', 'hippo', 'rhino'],
    bird: ['chick', 'bird', 'owl', 'magpie', 'seagull', 'flamingo'],
    penguin: ['penguin', 'duck'],
    seal: ['seal', 'turtle'],
    sled: ['sled'],
    scooter: ['scooter'],
  }).flatMap(([feet, types]) => types.map((type) => [type, feet])),
);

// Snow lying about: all the way from none to thick in 150 seconds of snow
// (block tops all white by 100), and melted in 120 once it stops.
const SNOW_RATE = 1 / 150;
const MELT_RATE = 1 / 120;

// A camera's shallow focus, as in a photo of a toy up close: what is well
// nearer or further than `focus` (along the view) goes soft, the more so the
// further off it is. From the depth of the scene as drawn, so the studs
// (placed in their own shader) blur where they are. A sample counts where its
// own blur reaches this pixel, so nothing sharp bleeds into the soft behind it.
function focusPass(depth) {
  return new ShaderPass(
    new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: depth },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 1000 },
        focus: { value: 8 },
        maxBlur: { value: 6 },
        strength: { value: 1.1 },
        resolution: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform float focus;
        uniform float maxBlur;
        uniform float strength;
        uniform vec2 resolution;
        varying vec2 vUv;
        float zAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
        float blurAt(float z) { return maxBlur * clamp((abs(z - focus) / z - 0.12) * strength, 0.0, 1.0); }
        void main() {
          float zc = zAt(vUv);
          float cc = blurAt(zc);
          vec3 sum = texture2D(tDiffuse, vUv).rgb;
          // In focus: as it is (what is just in front of it hardly ever blurs over it).
          if (cc < 0.5) {
            gl_FragColor = vec4(sum, 1.0);
            return;
          }
          float weights = 1.0;
          for (int i = 0; i < 24; i++) {
            float r = sqrt((float(i) + 0.5) / 24.0) * maxBlur;
            float a = float(i) * 2.39996323;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r / resolution;
            float zs = zAt(uv);
            float reach = zs < zc ? blurAt(zs) : min(blurAt(zs), cc);
            float w = smoothstep(r - 1.0, r + 0.5, reach);
            sum += texture2D(tDiffuse, uv).rgb * w;
            weights += w;
          }
          gl_FragColor = vec4(sum / weights, 1.0);
        }`,
    }),
  );
}

// Whether the shaders that draw a thing in a scene are made. The first time it
// is asked of one they are sent to be, away from the page's own work where the
// browser can (KHR_parallel_shader_compile).
function shadersMade(gl, thing, camera, scene) {
  const materials = gl.compile({ traverse: (each) => thing.traverse(each), traverseVisible() {} }, camera, scene);
  return [...materials].every((m) => gl.properties.get(m).currentProgram?.isReady() ?? true);
}

export class Renderer {
  constructor(canvas, atlas) {
    this.canvas = canvas;
    this.atlas = atlas;
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.NoToneMapping;
    this.gl = gl;
    // Whether this browser draws without a GPU (a software renderer): it
    // starts on the plainest picture (see quality.js). Chrome names the GPU
    // only through the debug extension, which Firefox no longer needs.
    const ctx = gl.getContext();
    const name = String(ctx.getParameter(ctx.RENDERER));
    const debug = /^(webkit webgl|mozilla)$/i.test(name) ? ctx.getExtension('WEBGL_debug_renderer_info') : null;
    this.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(`${name} ${debug ? ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL) : ''}`);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.08, 1500);
    this.stage = null;
    this.camera.position.set(0, 40, 40);
    this.terrain = new Terrain(this.scene, atlas);
    this.terrain.made = (mesh) => this.compiled(mesh);
    // The island's sea bridges past its edge, and the islands at their ends.
    this.seaBridges = new SeaBridges(this.scene, this.terrain);
    // (Blocks changed on an island of the Lost Kingdom: shown by its renderer.)
    this.terrain.onCells = (cells) => {
      if (this.vistaReady) this.vista.world?.cellsChanged(cells);
    };
    this.sky = new Sky(this.scene);
    this.effects = new Effects(this.scene, this.camera);
    // What aimed weapons fire, in flight (shot-fx.js).
    this.shots = new Shots(this.scene, this.effects);
    this.jolted = new Jolt();
    // Anyone who asks their device for less motion gets a nudge, not a jolt.
    this.joltScale = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
    // Blocks lightning has set alight (shared/fire.js).
    this.fires = new FireView(this.scene, this.effects);
    this.tornado = new Tornado(this.scene);
    this.drawings = new Drawings(this.scene, this.terrain);
    this.goBoards = new GoBoards(this.scene, this.terrain);
    // The robots built at robot kits (shared/robokit.js).
    this.robotKits = new RoboKits(this.scene);
    this.screens = new Screens(this.scene, this.terrain);
    this.env = {};

    this.hemi = new THREE.HemisphereLight(0xdff2ff, 0x9fcf7f, 1.6);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    // The soft studio light the toys reflect (render/toon.js).
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    this.studio = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    setStudio(this.studio);
    gl.shadowMap.type = THREE.PCFShadowMap;
    this.finish = QUALITY.low;
    // The pixel ratio asked for (setQuality), before a quality's own limit.
    this.ratio = gl.getPixelRatio();
    // How dark the round blob under each foot is (fainter under a real shadow),
    // and when to look again for parts that cast shadows.
    this.blob = 1;
    this.sweepIn = 0;

    this.entities = new THREE.Group();
    this.entities.name = 'entities';
    this.scene.add(this.entities);
    this.avatars = new Map();
    this.critters = new Map();
    // Everyone's pets, by their owner.
    this.pets = new Map();
    this.monsters = new Map();
    // Adventure Isle's flags, by camp, and stomps rushing out over the ground.
    this.flags = new Map();
    this.shockwaves = [];
    // What shows of the bosses' moves before they come (boss-fx.js).
    this.bossFx = [];

    // What a tool is about to do: see-through blocks, or outlines for removal.
    const box = new THREE.BoxGeometry(1.02, 1.02, 1.02);
    box.translate(0.5, 0.5, 0.5);
    this.previewMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
    this.preview = new THREE.InstancedMesh(box, this.previewMat, MAX_PREVIEW);
    this.preview.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.preview.count = 0;
    this.preview.frustumCulled = false;
    this.preview.renderOrder = 4;
    this.scene.add(this.preview);
    // The 🔬 Micro tool's plate of micro bricks, about to go down, be painted
    // or be taken away (shared/micro.js).
    const micro = new THREE.BoxGeometry(1.1 / MICRO_N, 1.1 / MICRO_N, 1.1 / MICRO_N);
    micro.translate(0.5 / MICRO_N, 0.5 / MICRO_N, 0.5 / MICRO_N);
    this.microMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
    this.microPreview = new THREE.InstancedMesh(micro, this.microMat, MAX_MICRO_EDIT);
    this.microPreview.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.microPreview.count = 0;
    this.microPreview.frustumCulled = false;
    this.microPreview.renderOrder = 4;
    this.scene.add(this.microPreview);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03));
    edges.translate(0.5, 0.5, 0.5);
    this.outline = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: true }));
    this.outline.visible = false;
    this.outline.renderOrder = 6;
    this.scene.add(this.outline);
    // On a Grow Island, the plot 🌱 Buy land would buy (showPlot): a
    // see-through slab of the land to come, and its edges.
    const slab = new THREE.BoxGeometry(1, 1, 1);
    slab.translate(0.5, 0.5, 0.5);
    this.plotMark = new THREE.Group();
    this.plotFill = new THREE.Mesh(slab, new THREE.MeshBasicMaterial({ color: 0x7ed957, transparent: true, opacity: 0.28, depthWrite: false }));
    this.plotEdges = new THREE.LineSegments(new THREE.EdgesGeometry(slab), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
    this.plotMark.add(this.plotFill, this.plotEdges);
    this.plotMark.renderOrder = 5;
    this.plotMark.visible = false;
    this.scene.add(this.plotMark);

    this.view = { yaw: Math.PI * 0.85, pitch: 0.45, dist: 8, target: new THREE.Vector3(), smooth: new THREE.Vector3(), ready: false };
    // Watching an island unseen (game.js): no walls for the camera, and it
    // backs off and sees further.
    this.free = false;
    this.focus = { x: 0, y: 0, z: 0, cloudY: 90 };
    this.time = 0;
    // How much snow lies on the island, from none to a thick white blanket
    // (render/terrain.js SNOW_GLSL): it piles up while it snows and melts
    // away slower once it stops.
    this.snow = 0;
    this.world = null;
    this.selfHidden = false;
    // False while time is stepped without frames (see main.js): it moves on, nothing is drawn.
    this.drawing = true;
    // The Lost Kingdom's own renderer (vista/host.js: three.js's WebGPU one,
    // on a canvas over this one), made the first time it is needed; whether
    // the island now is one of the kingdom's (vistaOn) and drawn by it yet
    // (vistaReady); and whether it could not be made (the kingdom is then
    // drawn as the Wild Isle is, real.js).
    this.vista = null;
    this.vistaOn = false;
    this.vistaReady = false;
    this.vistaFailed = false;
    this.resize();
  }

  setWorld(world) {
    this.world = world;
    const wasReal = Boolean(this.real);
    const wasCartoon = Boolean(this.cartoon);
    const wasNod = Boolean(this.nod);
    const wasBook = Boolean(this.book);
    const wasGig = Boolean(this.gig);
    const wasVista = this.vistaOn;
    // An island of the Lost Kingdom (vista/): drawn by its own renderer; the
    // blocks' terrain only has its furniture (a treasure chest) to draw.
    this.vistaOn = isVista(world.theme) && !this.vistaFailed;
    this.terrain.setWorld(world, this.gl, this.level ?? 'low', { vista: this.vistaOn, asReal: isVista(world.theme) && this.vistaFailed });
    this.seaBridges.clear();
    // A dream of the Land of Nod (nod/view.js): no island and no blocks at
    // all, but bodies of any shape hung in a sky of its own, with its own
    // light, and up wherever you are.
    this.nod?.dispose();
    const dream = nodKey(world.theme);
    this.nod = dream ? new NodView(this.scene, nodWorld(dream), { quality: this.level ?? 'low' }) : null;
    // A story of the Storybook (book/view.js): no island either, but a flat
    // page, seen from straight in front, as a picture book is.
    this.book?.dispose();
    const story = bookKey(world.theme);
    this.book = story ? new BookView(this.scene, bookLevel(story), { quality: this.level ?? 'low' }) : null;
    // (Everyone stuck on the page as a cut-out: book/cards.js.)
    if (!this.book) {
      this.cards?.dispose();
      this.cards = null;
    }
    // A stage of Melody Isle (gig/view.js): a concert of its own, no island.
    this.gig?.dispose();
    const gig = gigKey(world.theme);
    this.gig = gig ? new GigView(this.scene, gig, { quality: this.level ?? 'low' }) : null;
    this.sky.group.visible = !this.nod && !this.book && !this.gig && !this.vistaOn;
    this.terrain.group.visible = !this.nod && !this.book && !this.gig;
    if (this.vistaOn) this.openVista(world);
    else this.closeVista();
    this.effects.setUp(null);
    this.hemi.position.set(0, 1, 0);
    this.camera.up.set(0, 1, 0);
    // Toon Isle, drawn as a cartoon (cartoon.js): the toy sky, its own soft
    // storybook light (cartoon-light.js) in its own bright colours (no toning
    // down), the haze far off, a glow round what shines and a storybook's
    // colours (buildFinish).
    this.cartoon = this.terrain.cartoon;
    this.cartoonFog = this.cartoon ? new THREE.Fog(0xbfe2ff, 60, 220) : null;
    if (this.cartoon) this.cartoon.setFog(this.fogState ?? null);
    // The Wild Isle, drawn as the real thing (real.js): its light as real
    // light is, a film's, toned down into the screen's range, and the haze
    // far off.
    this.real = this.terrain.real;
    // (A Real Island, life/: its own light, and a camera's eye for it.)
    const wasLife = Boolean(this.life);
    const wasSnowy = Boolean(this.life?.snow);
    this.life = this.real?.life ? this.real : null;
    // (Where it never stops snowing, all is white already, but nowhere else
    // because you were there.)
    if (this.life?.snow) this.snow = 1;
    else if (wasSnowy) this.snow = 0;
    this.effects.setToned(Boolean(this.life));
    this.scene.environment = null;
    this.gl.toneMapping = this.life ? THREE.CustomToneMapping : this.real ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.gl.toneMappingExposure = 1;
    this.realFog = this.real ? new THREE.FogExp2(0xbfd8ee, 0.004) : null;
    if ((wasReal !== Boolean(this.real) || wasLife !== Boolean(this.life) || wasCartoon !== Boolean(this.cartoon) || wasNod !== Boolean(this.nod) || wasBook !== Boolean(this.book) || wasGig !== Boolean(this.gig) || wasVista !== this.vistaOn) && this.level) {
      this.buildFinish();
      this.resize();
    }
    this.focus.cloudY = world.H + 22;
    this.view.ready = false;
    this.plotMark.visible = false;
    if (this.life) {
      this.sendAhead();
      this.life.paint();
      this.unseen = true;
    }
  }

  // An island of the Lost Kingdom shown: its renderer made (once) and given
  // the island; until it is ready the picture is only the sky's colour.
  openVista(world) {
    this.vistaReady = false;
    const go = (host) => {
      if (this.world !== world || !this.vistaOn) return;
      host.setWorld(world, this.terrain.light, this.level ?? 'low', this.scene);
      host.setQuality(this.level ?? 'low');
      this.vistaReady = true;
      host.show(true);
      this.resize();
    };
    if (this.vista) {
      go(this.vista);
      return;
    }
    this.vistaLoading ??= import('./vista/host.js')
      .then((m) => m.VistaHost.create(this.canvas))
      .then((host) => {
        this.vista = host;
        this.vistaLoading = null;
        if (this.world) go(host);
      })
      .catch((error) => {
        // No WebGPU and no WebGL 2 for it: the kingdom drawn as the Wild Isle is.
        console.warn('The Lost Kingdom’s renderer could not start:', error);
        this.vistaFailed = true;
        this.vistaLoading = null;
        if (this.world && isVista(this.world.theme)) this.setWorld(this.world);
      });
  }

  closeVista() {
    this.vistaReady = false;
    if (!this.vista) return;
    this.vista.clearWorld(this.scene);
    this.vista.show(false);
  }

  // How far round you shadows are drawn, either way.
  get shadowExtent() {
    return this.nod ? NOD_SHADOW_EXTENT : this.real || this.cartoon || this.vistaOn ? REAL_SHADOW_EXTENT : SHADOW_EXTENT;
  }

  // What stands on the ground is drawn standing on its skin, where there is
  // one (real.js, cartoon.js).
  get skin() {
    return this.real ?? this.cartoon ?? (this.vistaReady ? this.vista.world : null) ?? null;
  }

  // Toon Isle's Cloud Blanket (isle-battles-view.js readFog), or null: kept
  // for an island not drawn yet, and shown on the one that is.
  setFog(fog) {
    this.fogState = fog;
    this.cartoon?.setFog(fog);
  }

  fogChanged(fog, tiles) {
    this.fogState = fog;
    this.cartoon?.fogChanged(fog, tiles);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    // (Every dot of a Real Island costs more than twice as much to draw.)
    const most = this.life ? Math.min(this.finish.pixels, LIFE_PIXELS[this.level] ?? Infinity) : this.finish.pixels;
    const ratio = Math.max(1, Math.min(this.ratio, Math.sqrt(most / (w * h))));
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(w, h, false);
    if (this.vistaReady) this.vista.resize(w, h, ratio);
    this.camera.aspect = w / h;
    // Keep a sensible sideways view on tall, narrow screens.
    const wide = 2 * Math.atan(Math.tan((62 * Math.PI) / 360) / this.camera.aspect) * (180 / Math.PI);
    this.camera.fov = this.book ? this.bookFov() : Math.min(80, Math.max(58, wide));
    this.baseFov = this.camera.fov;
    this.camera.updateProjectionMatrix();
    const post = this.post;
    if (post) {
      const { width, height } = this.canvas;
      for (const target of [post.scene, post.ping, post.pong]) target.setSize(width, height);
      for (const pass of post.passes) pass.setSize(width, height);
    }
  }

  // level: how finished the picture is (a key of QUALITY); then the cheaper
  // things to give up after that: the studs, sharpness, how far you see.
  setQuality({ level = 'low', studs = true, pixelRatio = null, far = null } = {}) {
    this.terrain.studsOn = studs;
    if (pixelRatio) this.ratio = pixelRatio;
    if (far) this.fogFar = far;
    if (level !== this.level && QUALITY[level]) {
      this.level = level;
      this.finish = QUALITY[level];
      this.terrain.sweetDetail = SWEET_DETAIL[level] ?? SWEET_DETAIL.low;
      gemTurns.value = { high: 5, medium: 4 }[level] ?? 3;
      this.buildFinish();
      this.real?.setQuality(level);
      this.cartoon?.setQuality(level);
      if (this.vistaReady) this.vista.setQuality(level);
    }
    this.resize();
  }

  // The passes each picture goes through at this quality.
  buildFinish() {
    // (A cartoon is never soft: everything in it is in focus; and its
    // shading where things meet is painted on, cartoon-plants.js.)
    // (Nor is a page of a storybook, which has no shadows either: it is paper.)
    const q = this.book ? { ...this.finish, ao: 0, dof: false, shadows: 0 } : this.cartoon || this.nod || this.gig ? { ...this.finish, ao: 0, dof: false } : this.finish;
    const gl = this.gl;
    this.disposePost();
    setFurLayers(q.fur);
    // The sun's shadows, cast by what moves (castShadows) onto the ground
    // (render/terrain.js) and onto each other.
    gl.shadowMap.enabled = q.shadows > 0;
    this.sun.castShadow = q.shadows > 0;
    this.blob = q.shadows ? 0.6 : 1;
    this.sweepIn = 0;
    if (q.shadows) {
      const shadow = this.sun.shadow;
      if (shadow.mapSize.x !== q.shadows) {
        shadow.mapSize.set(q.shadows, q.shadows);
        shadow.map?.dispose();
        shadow.map = null;
      }
      const extent = this.shadowExtent;
      Object.assign(shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: this.real || this.cartoon || this.vistaOn ? 320 : 120 });
      shadow.camera.updateProjectionMatrix();
      const texel = (2 * extent) / q.shadows;
      // (On a Real Island a shadow starts right at the foot of what casts it.)
      shadow.bias = this.life ? -0.0001 : -0.0005;
      shadow.normalBias = (this.life ? 0.8 : 1.5) * texel;
      shadow.radius = 2;
    }
    // (The Lost Kingdom's picture is finished by its own renderer: vista/post.js.)
    if (!q.post || this.vistaOn) return;
    // The scene is drawn into a picture of its own, with its depth for the
    // passes after it, and room for the bright glints of glossy toys where
    // the GPU can; then each pass draws into one of two plain pictures by
    // turns, and the last onto the screen. Only the scene's picture is
    // multisampled: they take a lot of the GPU's memory.
    const ext = gl.extensions;
    const type = ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const scene = new THREE.WebGLRenderTarget(1, 1, { type, samples: q.samples, depthTexture: new THREE.DepthTexture(1, 1) });
    const ping = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    const post = { scene, ping, pong: ping.clone(), passes: [] };
    if (q.ao) {
      // Made without a depth texture, then given the scene's: its own
      // normal pass would redraw the terrain without its shaders (black), and
      // three r186's constructor throws when handed one (fixed in r187).
      const ao = new GTAOPass(this.scene, this.camera, 1, 1);
      ao.setGBuffer(scene.depthTexture);
      const sizeAo = ao.setSize.bind(ao);
      ao.setSize = (w, h) => {
        const k = Math.min(1, Math.sqrt((this.life ? q.ao * 0.65 : q.ao) / (w * h)));
        sizeAo(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
      };
      // (On a Real Island only close by, where things touch: how much sky each
      // block sees is known already, life/light.js.)
      ao.updateGtaoMaterial({ radius: this.life ? 0.42 : 0.8, distanceExponent: 1.6, thickness: this.life ? 0.3 : 1.5, scale: this.life ? 1.25 : 1.6, samples: this.life ? Math.min(8, q.aoSamples) : q.aoSamples, distanceFallOff: 1 });
      if (this.life) {
        // (Nor far off, where there is too little depth left to tell by.)
        const m = ao.gtaoMaterial;
        m.fragmentShader = m.fragmentShader.replace('vec3 viewNormal = getViewNormal(vUv);', 'if (-viewPos.z > 90.0) { gl_FragColor = vec4(1.0); return; }\n$&').replace('ao = pow(ao, scale);', 'ao = mix(pow(ao, scale), 1.0, smoothstep(45.0, 90.0, -viewPos.z));');
      }
      // (Snow is so white that the light gets into every fold of it.)
      if (this.life?.snow) ao.blendIntensity = 0.5;
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
      post.passes.push(ao);
    }
    if (q.dof) {
      this.focusPass = focusPass(scene.depthTexture);
      post.passes.push(this.focusPass);
    }
    // On Toon Isle, a soft glow round whatever shines (lamps, sparkles, the
    // sun on the sea), and after the screen's colours, a storybook's.
    // (And in the Land of Nod, where lamps and stars and waves of light do.)
    if (this.life) {
      // (On a Real Island, the glare a lens has round the sun, its glints on
      // the sea, fire and lamps: what counts as bright goes by its exposure.)
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.14, 0.7, 2);
      // (One dot that came to nothing would be spread over the whole picture.)
      const m = this.bloomPass.materialHighPassFilter;
      m.fragmentShader = m.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = clamp(texture2D(tDiffuse, vUv), 0.0, 400.0);');
      post.passes.push(this.bloomPass);
    }
    if (this.cartoon || this.nod || this.gig) {
      // (On a stage of Melody Isle, only its lights: gig/view.js glow.)
      this.bloomPass = this.gig ? new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 2.0) : this.nod ? new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.65, 1.25) : new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 1.8);
      post.passes.push(this.bloomPass);
    }
    // Into the screen's colours; edges not multisampled are smoothed after
    // that, where FXAA expects them.
    post.passes.push(new OutputPass());
    if (this.cartoon || this.nod) post.passes.push(gradePass());
    if (this.life) post.passes.push(gradePass(PHOTO));
    if (!q.samples) post.passes.push(new FXAAPass());
    this.post = post;
  }

  disposePost() {
    const post = this.post;
    if (!post) return;
    for (const pass of post.passes) pass.dispose();
    for (const target of [post.scene, post.ping, post.pong]) target.dispose();
    post.scene.depthTexture.dispose();
    this.post = null;
    this.focusPass = null;
    this.bloomPass = null;
  }

  // Draws the picture as it is now, at the quality there is.
  draw() {
    // On an island drawn as the real thing, everyone and everything standing
    // about is drawn standing on its ground as it is drawn (real.js), which
    // is not quite the top of the block they stand on.
    const lifted = this.skin ? this.liftEntities() : null;
    this.render();
    if (lifted) for (const [o, dy] of lifted) o.position.y -= dy;
  }

  // (As wide as its feet are apart; and whoever rides as high as what they
  // ride: userData, addCritter and game.js.)
  liftEntities() {
    const out = [];
    for (const o of this.entities.children) {
      if (!o.visible) continue;
      const { position: p, userData } = o.userData.on ?? o;
      const dy = this.skin.lift(p.x, p.y, p.z, userData.wide ?? 0.3);
      if (dy) out.push([o, dy]);
    }
    for (const [o, dy] of out) o.position.y += dy;
    return out;
  }

  render() {
    const gl = this.gl;
    if (this.vistaOn) {
      if (this.vistaReady) this.vista.render(this.scene, this.camera, this.sun);
      else {
        gl.setRenderTarget(null);
        gl.setClearColor(0x9fc4e8, 1);
        gl.clear();
      }
      return;
    }
    const post = this.post;
    if (this.unseen) {
      this.unseen = false;
      this.sendAhead();
    }
    if (!post) {
      gl.render(this.scene, this.camera);
      return;
    }
    gl.setRenderTarget(post.scene);
    gl.render(this.scene, this.camera);
    const passes = post.passes.filter((pass) => pass.enabled);
    let read = post.scene;
    passes.forEach((pass, i) => {
      pass.renderToScreen = i === passes.length - 1;
      const write = read === post.ping ? post.pong : post.ping;
      pass.render(gl, write, read, 0, false);
      if (pass.needsSwap) read = write;
    });
    gl.setRenderTarget(null);
  }

  // The shaders of all there is to draw on a Real Island, of the shadows it
  // casts and of the passes after it, sent to be compiled together
  // (life/paint.js), not one after another as each is met: as soon as the
  // land is there, for each who comes (model) before it is first drawn, and
  // for all there is just before that.
  sendAhead(model = null) {
    const { gl, scene, camera, post, life } = this;
    scene.fog = this.realFog;
    scene.environment = life.env ?? life.sky.standIn;
    const samples = life.samples();
    const seen = model ? [] : [...samples];
    (model ?? scene).traverseVisible((o) => {
      if (o.material) seen.push(o);
    });
    const send = (each) => gl.compile({ traverse: each, traverseVisible() {} }, camera, scene);
    gl.setRenderTarget(post?.scene ?? null);
    send((f) => seen.forEach(f));
    if (this.finish.shadows) {
      // (As three draws them: in no haze, in a thing's own depth material or
      // a plain one, of its far side, with its see-through parts left out.)
      scene.fog = null;
      send((f) => {
        for (const o of seen) {
          if (!o.castShadow) continue;
          const m = Array.isArray(o.material) ? o.material[0] : o.material;
          const depth = o.customDepthMaterial ?? plainDepth;
          Object.assign(depth, { side: m.shadowSide ?? [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side], map: m.map, alphaMap: m.alphaMap, alphaTest: m.alphaToCoverage ? 0.5 : m.alphaTest });
          f(Object.create(o, { material: { value: depth } }));
        }
      });
      scene.fog = this.realFog;
    }
    if (model) {
      gl.setRenderTarget(null);
      return;
    }
    life.far.sendAhead(samples);
    const passes = (post?.passes ?? []).filter((pass) => pass.enabled);
    for (const pass of passes) {
      if (!(pass instanceof OutputPass)) sendAhead(gl, Object.values(pass).flat().filter((m) => m?.isMaterial), pass === passes.at(-1));
    }
    gl.setRenderTarget(null);
  }

  // Every part of what moves casts a shadow at the qualities that draw them,
  // but the see-through ones and the round blobs under feet. Parts come and
  // go (a hat, a sword, a model swapped), so frame() looks again now and then.
  castShadows() {
    const on = this.finish.shadows > 0;
    this.entities.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.userData.unflash ?? o.material;
      const solid = !m.isMeshBasicMaterial && !(m.transparent && m.opacity < 0.6) && !o.userData.noShadow;
      o.castShadow = on && solid;
      o.receiveShadow = on && !m.isMeshBasicMaterial;
    });
  }

  // ------------------------------------------------ players and animals

  addAvatar(pid, look, name) {
    this.removeAvatar(pid);
    const a = new Avatar(look, { name, real: Boolean(this.life) });
    a.pos = new THREE.Vector3();
    a.yaw = 0;
    this.entities.add(a.root, a.shadow);
    if (this.unseen) this.sendAhead(a.root);
    this.avatars.set(pid, a);
    return a;
  }

  // A little picture of someone's head as their avatar has it (fur, skin,
  // hair, hat and all), for the lists of players: a PNG data URL, lit as by
  // day whatever the time on the island, made once for each look.
  face(look) {
    return this.portrait(look);
  }

  // The same, or (body) the whole of them from their feet to over the hat,
  // in a frame as tall as wide (aspect), turned (radians) a little away from
  // straight on, for 🎨 Change me to show each choice on you; near: how close
  // to a head, and aim: how far under the top of it to look (in metres); top:
  // as high as a frame to fit, for heights side by side; size: how many
  // pixels wide. held: just the toy weapon in their hand, on its own,
  // tipped up to be seen whole; pet: just their pet (look.pet), sitting, in
  // a collar the colour of their T-shirt. critter: no one at all, but an
  // animal or vehicle of that type, for the toy box; stamp: the blocks of
  // that stamp, built on a patch of grass and seen from above; sweet: a real
  // sweet of that kind (shared/sweets.js); piece: that block, a special brick
  // or a dreamcatcher (shared/special.js); block: that block, as a Real
  // Island draws it (null on any other, or for one it cannot draw on its
  // own: ui.js has the toy's picture); snow: something of the ☃️ Snow tool's
  // (render/life/snow/photo.js; null but on a Real Snow Island). undefined
  // while something in it is still being made (render/sweets/oven.js): ask
  // again next frame.
  portrait(look, { body = false, turn = body ? 0.45 : 0, top = 0, near = 1.05, aim = null, size = 96, held = false, glider = false, pet = false, critter = null, stamp = null, sweet = null, piece = 0, block = null, snow = null } = {}) {
    const aspect = body ? 0.6 : 1;
    const what = glider ? { glider } : held ? look?.weapon : pet ? [look?.pet?.kind, look?.pet?.coat, look?.shirt] : critter || stamp || block ? [critter, stamp, block, this.world?.theme] : sweet || piece ? { sweet, piece } : snow ? { snow } : (look ?? {});
    // (On a Real Island everyone, and all they have, is drawn as real.)
    const real = Boolean(this.life);
    const key = `${JSON.stringify([body, turn, top, near, aim, size, held, pet, real])}|${JSON.stringify(what)}`;
    let url = this.faces?.get(key);
    if (url) return url;
    this.stage?.aside();
    const treat = sweet ? sweetModel(sweet) : null;
    if ((sweet && !treat) || (BLOCKS[piece]?.special && !brickReady(piece))) return undefined;
    const special = piece ? this.pieceModel(piece) : null;
    // (Stood up as they are and seen from the side: the grain of their
    // stuff goes by where they are.)
    const built = snow ? (this.life?.snow?.photo(snow) ?? null) : real && (block || stamp) ? this.life.photo(block ? [[0, 0, 0, block]] : stampOnTurf(stamp)) ?? (block ? this.terrain.modelPhoto(block) : null) : null;
    if ((block || snow) && !built) return null;
    this.faces ??= new Map();
    // Every pick in Change me makes a new set; keep only so many.
    if (this.faces.size > 600) this.faces.clear();
    const W = size;
    const H = Math.round(size / aspect);
    if (!this.faceKit) {
      const scene = new THREE.Scene();
      const sun = new THREE.DirectionalLight(0xffffff, 2.2);
      sun.position.set(1.5, 3, 4);
      const sky = new THREE.HemisphereLight(0xdff2ff, 0x9fcf7f, 1.6);
      scene.add(sky, sun);
      this.faceKit = { scene, sun, sky, camera: new THREE.PerspectiveCamera(30, 1, 0.05, 20), sizes: new Map() };
    }
    const { scene, sun, sky, camera } = this.faceKit;
    // (Real cloth and skin, brighter than toys' colours are, in less light;
    // real things in the round light of the studio.)
    // (A dreamcatcher is mostly white thread and feathers, seen on white: its
    // picture is a shade darker.)
    const pale = piece && !BLOCKS[piece].special;
    sun.intensity = pale ? 1.05 : built ? 1.7 : real ? 1.5 : 2.2;
    sky.intensity = pale ? 0.5 : built ? 0 : real ? 0.75 : 1.6;
    let frame = this.faceKit.sizes.get(`${W}x${H}`);
    if (!frame) {
      const target = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
      target.texture.colorSpace = THREE.SRGBColorSpace;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      frame = { target, canvas, pixels: new Uint8Array(W * H * 4) };
      this.faceKit.sizes.set(`${W}x${H}`, frame);
    }
    const { target, canvas, pixels } = frame;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // The light turns with them, to light whichever side is seen.
    sun.position.set(1.5, 3, 4).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn > Math.PI / 2 ? Math.PI : 0);
    const [a, animal, beast, thing] = coarsely(real ? (size > 200 ? 1.25 : 1.8) : 1, () => {
      const animal = pet ? new PetModel(look.pet, shirtHex(look.shirt), { real }) : null;
      const beast = critter ? new CritterModel(critter, 1, this.world?.theme) : null;
      const thing = glider ? gliderModel(real) : held ? ((real && realArm(look.weapon)) || weapon(look.weapon)) : (animal?.group ?? beast?.group ?? treat ?? special ?? built?.group ?? (stamp ? this.stampModel(stamp) : null));
      return [thing ? null : new Avatar(look, { real }), animal, beast, thing];
    });
    a?.update(0, ANIM.idle, 0);
    animal?.update(0, 'sit');
    beast?.update(0, 'idle', false);
    if (a) a.root.rotation.y = turn;
    scene.add(a?.root ?? thing);
    const head = headTop(look?.hat, lookHair(look), lookTall(look));
    if (treat) frameSweet(treat, camera, turn);
    else if (special) frameSweet(special, camera, turn, BLOCKS[piece].special ? 0.5 : 0.06);
    else if (thing) {
      // A weapon pointing up and to the right, turned a little to show its
      // sides; a pet turned as asked: framed to fit whatever its shape.
      if (held) thing.rotation.set(0.35, 0.5, -0.8);
      else if (!built) thing.rotation.y = turn;
      // A critter's hidden parts (what it carries, a splash) left out, and the
      // glow of a soul weapon, or of a reindeer's nose.
      const box = built?.box ?? (critter || stamp || held || animal?.glow) ? (built?.box ?? shownBox(thing)) : new THREE.Box3().setFromObject(thing);
      const mid = box.getCenter(new THREE.Vector3());
      const far = (box.getSize(new THREE.Vector3()).length() / 2 / Math.sin(THREE.MathUtils.degToRad(15))) * (built ? 0.9 : stamp ? 0.78 : animal?.dog ? 0.68 : glider ? 0.6 : 0.82);
      const round = built ? -turn : 0;
      camera.position.set(mid.x + Math.sin(round) * far, mid.y + far * (stamp || block ? 0.55 : glider ? 0.35 : 0.15), mid.z + Math.cos(round) * far);
      if (built) sun.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), round);
      camera.lookAt(mid);
      camera.far = Math.max(20, far * 3);
      camera.updateProjectionMatrix();
    } else if (body) {
      // Framed from the feet to over the hat, seen a little from above.
      const high = Math.max(top, head) + 0.06;
      const far = (high / 2 / Math.tan(THREE.MathUtils.degToRad(15))) * 1.02;
      camera.position.set(0, high / 2 + far * 0.1, far);
      camera.lookAt(0, high / 2 - 0.01, 0);
    } else {
      // Framed from the chin to just over the hat, seen a little from above.
      let far = near;
      let mid = head - (aim ?? 0.16 * near);
      if (real && aim === null) {
        // (A real head is smaller, and as high up as it is.)
        const at = a.head.getWorldPosition(new THREE.Vector3()).y;
        const box = shownBox(a.head);
        const low = Math.max(box.min.y, at - (look.animal === 'kid' || look.animal === 'grownup' ? 0.26 : 0.2));
        far = Math.max(0.62, ((box.max.y - low) / 2 + 0.03) / Math.tan(THREE.MathUtils.degToRad(15)) + 0.14) * (near / 1.05);
        mid = (box.max.y + low) / 2;
      }
      camera.position.set(0, mid + 0.06 * far, far);
      camera.lookAt(0, mid, 0);
    }
    this.life?.portrait(true);
    const day0 = special ? brickStudio() : null;
    scene.environment = built ? this.life.studio : null;
    scene.environmentIntensity = 0.62;
    const day = [toyLight.studio.value, toyLight.rim.value, toyLight.rimColor.value.clone()];
    toyLight.studio.value = pale ? 0.4 : real ? 0.55 : 1;
    toyLight.rim.value = 0.25;
    toyLight.rimColor.value.set(1, 0.97, 0.9);
    const gl = this.gl;
    const was = { target: gl.getRenderTarget(), color: gl.getClearColor(new THREE.Color()), alpha: gl.getClearAlpha() };
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    if (real) gl.compile(scene, camera);
    // (A special piece's picture is taken once its shaders are made: they are
    // long ones.)
    const ready = !special || shadersMade(gl, special, camera, scene);
    if (ready) {
      gl.render(scene, camera);
      gl.readRenderTargetPixels(target, 0, 0, W, H, pixels);
    }
    gl.setRenderTarget(was.target);
    gl.setClearColor(was.color, was.alpha);
    [toyLight.studio.value, toyLight.rim.value] = day;
    toyLight.rimColor.value.copy(day[2]);
    this.life?.portrait(false);
    day0?.();
    special?.userData.dispose?.();
    a?.dispose();
    thing?.removeFromParent();
    built?.dispose();
    animal?.dispose();
    beast?.dispose();
    if (stamp) this.faceKit?.stamps?.clear();
    camera.far = 20;
    if (!ready) return undefined;
    // Read back bottom row first: turned the right way up.
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) image.data.set(pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx.putImageData(image, 0, 0);
    url = canvas.toDataURL('image/png');
    this.faces.set(key, url);
    return url;
  }

  // A special brick, or a dreamcatcher, on its own (shared/special.js).
  pieceModel(id) {
    return BLOCKS[id].special ? brickModel(id, { stud: !this.life }) : this.terrain.realModel(BLOCKS[id].real, [0, 0, 0, id]);
  }

  // One is in hand, about to be put down: the shaders it takes are made ahead.
  expect(id) {
    const key = `${id} ${this.level} ${Boolean(this.life)}`;
    this.expected ??= new Set();
    if (this.expected.has(key) || (BLOCKS[id].special && !brickReady(id))) return;
    this.expected.add(key);
    const model = this.pieceModel(id);
    this.compiled(model);
    model.userData.dispose?.();
  }

  // Whether the shaders that something on the island is drawn with are made.
  // (Asked of one for the first time, they are sent to be made.)
  compiled(thing) {
    const { camera, gl, life, post, scene } = this;
    if (this.vistaOn) return true;
    if (life) {
      scene.fog = this.realFog;
      scene.environment = life.env ?? life.sky.standIn;
    }
    const was = gl.getRenderTarget();
    gl.setRenderTarget(post?.scene ?? null);
    const made = shadersMade(gl, thing, camera, scene);
    gl.setRenderTarget(was);
    return made;
  }

  // A stamp's blocks as the island would draw them, standing on a patch of
  // grass with a little dirt under it, turned round the middle of the
  // patch: for portrait to take a picture of.
  stampModel(key) {
    const cells = stampByKey(key)?.cells;
    if (!cells?.length) return null;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const c of cells) for (let i = 0; i < 3; i++) [lo[i], hi[i]] = [Math.min(lo[i], c[i]), Math.max(hi[i], c[i])];
    const ground = 1 - Math.min(0, lo[1]);
    const W = hi[0] - lo[0] + 3;
    const D = hi[2] - lo[2] + 3;
    // Past its sides is air all the way down: no sea.
    const world = new World({ W, D, H: ground + hi[1] + 2, sea: -1, theme: this.world?.theme ?? 'sunny' });
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      for (let y = 0; y < ground - 1; y++) world.set(x, y, z, DIRT);
      world.set(x, ground - 1, z, GRASS);
    }
    for (const [x, y, z, id] of cells) world.set(x - lo[0] + 1, y + ground, z - lo[2] + 1, id);
    this.faceKit.stamps ??= new Terrain(new THREE.Scene(), this.terrain.atlas);
    const t = this.faceKit.stamps;
    t.clear();
    t.world = world;
    t.light = new LightMap(world);
    t.light.computeAll();
    for (let cx = 0; cx < world.chunksX; cx++) for (let cz = 0; cz < world.chunksZ; cz++) t.dirty.add(`${cx},${cz}`);
    t.buildAll();
    t.setLighting({ daylight: 1, sun: new THREE.Color(1, 0.98, 0.94), ambient: new THREE.Color(0.32, 0.34, 0.4), fog: new THREE.Color(1, 1, 1), fogNear: 1e4, fogFar: 2e4, time: 0, nearFade: false });
    const pivot = new THREE.Group();
    t.group.position.set(-W / 2, 0, -D / 2);
    pivot.add(t.group);
    return pivot;
  }

  // The island's sea bridges out past its edge (shared/sea-bridges.js
  // lanesOf: `lanes` on `world`, the island with code `here`), drawn on out
  // over the sea to the islands they lead to (fars, by code: what far.js
  // knows of them) — on an island of blocks, or a Real one.
  setSeaBridges(world, lanes, here = '', fars = new Map()) {
    this.seaBridges.set(world, this.plainBlocks(world) || (this.life && world === this.world) ? lanes : [], here, fars);
  }

  plainBlocks(world) {
    return world === this.world && !this.real && !this.cartoon && !this.vistaOn && !this.nod && !this.book && !this.gig;
  }

  // Walked over a sea bridge onto the island at its far end (game.js
  // welcome): that island, drawn already across the sea, is the island now,
  // and the one you came from is across the sea behind you, as it was drawn
  // — nothing is drawn again, nor does anything move on the screen. world:
  // the island now, the very world drawn across the sea (far.js); place:
  // where it was (sea-bridges.js placeFar, from the island you left).
  // Whether it could; if not, setWorld (and build it) as ever.
  crossOver(world, place) {
    const plain = (theme) => !isReal(theme) && !isLife(theme) && !isCartoon(theme) && !isVista(theme) && !nodKey(theme) && !bookKey(theme) && !gigKey(theme);
    if (!this.plainBlocks(this.world) || !plain(world.theme)) return false;
    const far = this.seaBridges.takeFar(world);
    if (!far) return false;
    this.seaBridges.clear();
    // The island you left, as drawn, to be seen across the sea behind you
    // (sea-bridges.js keep); this one, as drawn, is the island now.
    const old = this.terrain.handOff(this.seaBridges.group);
    this.seaBridges.keep(old);
    this.terrain.adopt(far);
    far.dispose();
    this.world = world;
    this.effects.setUp(null);
    this.focus.cloudY = world.H + 22;
    this.plotMark.visible = false;
    // The camera where it was, in this island's cells.
    const v = this.view;
    const at = place.fromHome(v.smooth.x, v.smooth.y, v.smooth.z);
    v.smooth.set(at.x, at.y, at.z);
    v.yaw = place.yawFromHome(v.yaw);
    return true;
  }

  // Blocks of the island with code `code` across the sea (its world
  // `world`, far.js) changed: drawn again.
  farCells(code, world, cells) {
    this.seaBridges.cells(code, world, cells);
  }

  removeAvatar(pid) {
    const a = this.avatars.get(pid);
    if (!a) return;
    a.dispose();
    this.avatars.delete(pid);
  }

  addCritter(id, type) {
    this.removeCritter(id);
    const m = new CritterModel(type, id, this.world?.theme);
    if (this.life) m.group.userData.wide = CRITTER_INFO[type].ride?.radius;
    this.entities.add(m.group, m.shadow);
    if (this.unseen) this.sendAhead(m.group);
    this.critters.set(id, m);
    return m;
  }

  removeCritter(id) {
    const m = this.critters.get(id);
    if (!m) return;
    m.dispose();
    this.critters.delete(id);
  }

  // A player's pet ({ kind, coat }), in a collar of this colour.
  addPet(pid, pet, collar) {
    this.removePet(pid);
    const m = new PetModel(pet, collar, { real: Boolean(this.life) });
    this.entities.add(m.group, m.shadow);
    this.pets.set(pid, m);
    return m;
  }

  removePet(pid) {
    const m = this.pets.get(pid);
    if (!m) return;
    m.dispose();
    this.pets.delete(pid);
  }

  // Where a pet riding along sits on the animal or in the vehicle (a critter
  // model) its owner rides: { x, y, z, yaw }.
  petSeat(mount) {
    return petSeat(mount);
  }

  // kind: 'blob', 'big' or 'spiky', 'king' for King Grumble, 'mosquito' for
  // the giant mosquito, 'queen' for the Queen Mosquito, 'spider' for the
  // giant spider, 'mole' for Mr. Mole, 'snapper' for a Snappy Crab,
  // 'shroom' for a Puffshroom (isle-monsters.js), 'mummy' for a Mummy
  // (mummy-model.js), 'skybat' for a Sky Bat (skybat-model.js), 'balloon',
  // 'jelly' and 'saucer' for the other flyers (balloon-model.js, jelly-model.js,
  // saucer-model.js), 'raven', 'falcon' and 'wisp' for the real ones
  // (real-flyers.js), the other bosses' (boss-models.js) and the beasts'
  // (beasts.js).
  addMonster(id, kind = 'blob') {
    this.removeMonster(id);
    // The Wild Isle's animals as real ones (real-animals.js), and a Real
    // Island's (life/monsters.js).
    const m = (this.life && realCreature(kind, id)) || (isRealAnimal(kind, Boolean(this.real) || this.vistaOn) ? new RealAnimal(kind, this.world?.theme) : kind === 'nest' ? new NestModel() : kind === 'king' ? new KingModel(this.world?.theme, STOMP.reach) : isBoss(kind) ? makeBoss(kind, this.world?.theme) : isBeast(kind) ? makeBeast(kind, this.world?.theme) : kind === 'mosquito' ? new MosquitoModel(this.world?.theme, id) : kind === 'queen' ? new QueenMosquitoModel(this.world?.theme, id) : kind === 'spider' ? new SpiderModel(this.world?.theme, id) : kind === 'mole' ? new MoleModel(this.world?.theme, id) : kind === 'snapper' ? new SnapperModel(this.world?.theme, id) : kind === 'shroom' ? new ShroomModel(this.world?.theme, id) : kind === 'mummy' ? new MummyModel(this.world?.theme, id) : kind === 'skybat' ? new SkyBatModel(this.world?.theme, id) : kind === 'balloon' ? new BalloonBlobModel(this.world?.theme, id) : kind === 'jelly' ? new JellyModel(this.world?.theme, id) : kind === 'saucer' ? new SaucerModel(this.world?.theme, id) : kind === 'raven' ? new RavenModel() : kind === 'falcon' ? new FalconModel() : kind === 'wisp' ? new WispModel() : new MonsterModel(this.world?.theme, kind, id));
    this.entities.add(m.group, m.shadow);
    this.monsters.set(id, m);
    return m;
  }

  removeMonster(id) {
    const m = this.monsters.get(id);
    if (!m) return;
    m.dispose();
    this.monsters.delete(id);
  }

  // A camp's flag pole (see adventure-models.js), by the camp's id.
  addFlag(id, kind) {
    this.removeFlag(id);
    // (Cloth on a wooden pole on an island drawn as the real thing.)
    const f = this.real ? new RealFlagModel(this.gl, kind) : new FlagModel(kind);
    this.entities.add(f.group);
    this.flags.set(id, f);
    return f;
  }

  removeFlag(id) {
    this.flags.get(id)?.dispose();
    this.flags.delete(id);
  }

  clearFlags() {
    for (const id of [...this.flags.keys()]) this.removeFlag(id);
  }

  // Shakes the picture for a moment, by about this much (render/jolt.js).
  shake(amount) {
    this.jolted.shake(amount * this.joltScale);
  }

  // A blow landing, going the way (dx, dz) along the ground: the picture
  // kicked that way across the screen by kick (a share of its height) and down
  // by down, tipped by roll either way and pushed in by zoom.
  jolt(dx, dz, { kick = 0, down = 0, roll = 0, zoom = 0 } = {}) {
    const e = this.camera.matrixWorld.elements;
    const across = dx * e[0] + dz * e[2];
    const up = dx * e[4] + dz * e[6];
    const d = Math.hypot(across, up) || 1;
    const k = this.joltScale;
    this.jolted.hit({
      x: (across / d) * kick * k,
      y: (-(up / d) * kick + down) * k,
      roll: (Math.random() < 0.5 ? -roll : roll) * k,
      zoom: zoom * k,
    });
  }

  // King Grumble landing: a ring rushing out over the ground, as far as his stomp reaches.
  shockwave(x, y, z, reach = STOMP.reach) {
    this.shockwaves.push(new Shockwave(this.scene, x, y, z, reach));
  }

  // A boss's moves coming (boss-fx.js): a red ring as wide as r on the
  // ground at (x, y, z) for ms, where it will come down from a leap; a strip
  // from there the way yaw faces, d long and w wide, where it will charge;
  // and what it threw (what) flying from `from` to each of `to` in ms, with a
  // ring where each comes down, land(at) told as each lands.
  warnRing(x, y, z, r, ms) {
    this.bossFx.push(new WarnRing(this.scene, x, y, z, r, ms));
  }

  warnStrip(x, y, z, yaw, d, w, ms) {
    this.bossFx.push(new WarnStrip(this.scene, x, y, z, yaw, d, w, ms));
  }

  hurl(from, to, ms, r, what, land, sky = false) {
    // A bolt comes down out of the sky as it lands, on the ring it was aimed
    // at; a Sky Jelly's zap from the jelly, and a Saucer Blob's beam from the
    // saucer, straight down onto it.
    const point = ([x, y, z]) => ({ x, y, z });
    // (A wisp's ghost fire is a beam of green flame, and a falcon's dive a
    // streak of it down to where it hits.)
    const strike =
      what === 'bolt'
        ? (at) => this.zapBolt([{ x: at[0], y: at[1] + 26, z: at[2] }, point(at)])
        : what === 'zap'
          ? (at) => this.zapBolt([point(from), point(at)])
          : what === 'beam'
            ? (at) => this.bossFx.push(new BeamFlash(this.scene, from, at, r))
            : what === 'wispfire'
              ? (at) => this.bossFx.push(new BeamFlash(this.scene, from, at, r * 0.8, { color: '#8affdf', top: 0.3, life: 0.6 }))
              : what === 'stoop'
                ? (at) => this.bossFx.push(new BeamFlash(this.scene, from, at, 0.45, { color: '#f2e6cf', top: 0.12, life: 0.25 }))
                : null;
    this.bossFx.push(new Thrown(this.scene, this.effects, from, to, ms, r, what, (at) => {
      strike?.(at);
      land?.(at);
    }, sky));
  }

  // The shows of the mightiest toy weapons (weapon-fx.js): a bolt of lightning
  // through points, a rainbow beam, and a meteor falling from `from` to `to` in
  // ms, with a ring as wide as r where it will land.
  zapBolt(points, delay = 0) {
    this.bossFx.push(new ZapBolt(this.scene, points, delay));
  }

  rainbowBeam(from, to) {
    this.bossFx.push(new RainbowBeam(this.scene, from, to));
  }

  meteor(from, to, ms, r) {
    this.bossFx.push(new Meteor(this.scene, this.effects, from, to, ms, r));
  }

  // The shows of a soul weapon's swing (soul-fx.js), one for every soul in it:
  // spec (shared/souls.js soulWeapon), root: whoever swung it, as they stand.
  soulSwing(spec, root, opts) {
    const up = tmpUp.set(0, 1, 0).applyQuaternion(root.quaternion);
    const frame = { p: root.position.clone().addScaledVector(up, 0.9 * root.scale.y), q: root.quaternion.clone() };
    this.bossFx.push(...soulShows(this.scene, this.effects, spec, frame, opts));
  }

  // Wildheart's spirit wolf, leaping through points, up being up there.
  spiritWolf(points, up, opts) {
    if (points.length > 1) this.bossFx.push(new SpiritWolf(this.scene, this.effects, points, tmpUp.set(up.x, up.y, up.z), opts));
  }

  // A part of a soul weapon (key, its i-th) rising out of a golden chest at p
  // in a pillar of light, and then off to whoever found it: to(), where they are.
  partBeam(p, up, key, i, to) {
    this.bossFx.push(new PartBeam(this.scene, this.effects, p, up, key, i, to));
  }

  // Where the ground is under something, for its round shadow.
  groundUnder(x, y, z) {
    const w = this.world;
    if (!w) return y;
    const gx = Math.floor(x);
    const gz = Math.floor(z);
    for (let yy = Math.floor(y + 0.1); yy >= Math.max(0, Math.floor(y) - 6); yy--) if (SOLID[w.get(gx, yy - 1, gz)]) return yy;
    return null;
  }

  placeShadow(shadow, x, y, z, scale = 1) {
    const g = this.groundUnder(x, y, z);
    if (g === null) {
      shadow.visible = false;
      return;
    }
    shadow.visible = true;
    const h = Math.max(0, y - g);
    shadow.position.set(x, g + 0.03, z);
    // The blob leans away from the sun, a little longer when the sun is low.
    const sun = this.env.sunDir;
    if (sun) shadow.rotation.z = Math.atan2(-sun.z, sun.x);
    const low = sun ? (1 - Math.min(1, Math.abs(sun.y))) * Math.min(1, Math.hypot(sun.x, sun.z) * 2) : 0;
    const fade = scale * Math.max(0.4, 1 - h * 0.18);
    shadow.scale.set(fade * (1 + 0.3 * low), fade, 1);
    shadow.material.opacity = 0.22 * this.blob * Math.max(0.2, 1 - h * 0.25) * (0.35 + 0.65 * (this.env.daylight ?? 1));
  }

  // ------------------------------------------------ camera

  orbit(dyaw, dpitch) {
    const v = this.view;
    v.goal = null;
    v.yaw += dyaw;
    // Free (watching unseen), it looks up from under things too.
    // (An aimed weapon in hand, game.js aiming, it looks up high too, for
    // what flies.)
    v.pitch = Math.min(this.free ? 1.55 : 1.35, Math.max(this.free ? -1.2 : this.aiming ? AIM_UP : -0.35, v.pitch + dpitch));
  }

  // Zooming all the way in looks out through your own eyes.
  zoom(factor) {
    const v = this.view;
    v.goal = null;
    // Free (watching unseen), it backs off far enough to see a whole island.
    v.dist = Math.min(this.free ? FREE_DIST : 18, Math.max(0.35, v.dist * factor));
  }

  // Which of VIEWS the camera is nearest to now, after any zooming and turning.
  get viewName() {
    const v = this.view.goal ?? this.view;
    if (v.dist <= 1.3) return 'eyes';
    if (v.dist >= 14 && v.pitch >= 1) return 'sky';
    return 'behind';
  }

  // Glides the camera to the next way of looking: from behind you, through
  // your own eyes, from high in the sky. Returns the one it goes to.
  nextView() {
    const names = Object.keys(VIEWS);
    return this.setView(names[(names.indexOf(this.viewName) + 1) % names.length]);
  }

  setView(name) {
    this.view.goal = { ...VIEWS[name] };
    return name;
  }

  // A picture of the island as it is now, without the buttons on top.
  photo() {
    const shown = [this.preview.visible, this.outline.visible, this.plotMark.visible];
    this.preview.visible = false;
    this.outline.visible = false;
    this.plotMark.visible = false;
    this.draw();
    // Read it back in the same task, before the frame is handed to the screen and cleared.
    const url = (this.vistaOn && this.vistaReady ? this.vista.canvas : this.canvas).toDataURL('image/png');
    [this.preview.visible, this.outline.visible, this.plotMark.visible] = shown;
    return url;
  }

  // Follows the target, pulling in if a hill or a wall is in the way. Leaves
  // do not count: the camera slips inside a tree crown and sees through it.
  updateCamera(dt, target, collide = true) {
    const v = this.view;
    const on = target.on ?? target;
    const lift = this.skin ? this.skin.lift(on.x, on.y, on.z, target.on?.radius ?? 0.3) : 0;
    // (Your head lower, in under a low roof of snow.)
    v.target.set(target.x, target.y + 1.25 + lift - 0.5 * (target.duck ?? 0), target.z);
    if (!v.ready) {
      v.smooth.copy(v.target);
      v.ready = true;
      this.camDist = v.dist;
    }
    // Held still (v.still) while you are at some work the pointer is on, but
    // never left behind; and after you again after that, gently at first.
    const behind = v.smooth.distanceTo(v.target);
    v.eager = v.still && behind < 2.6 ? 0 : Math.min(12, (v.eager ?? 12) + dt * 9);
    v.smooth.lerp(v.target, 1 - Math.exp(-dt * v.eager));
    if (v.goal) {
      const k = 1 - Math.exp(-dt * 6);
      v.dist += (v.goal.dist - v.dist) * k;
      v.pitch += (v.goal.pitch - v.pitch) * k;
      if (Math.abs(v.goal.dist - v.dist) < 0.02 && Math.abs(v.goal.pitch - v.pitch) < 0.005) {
        ({ dist: v.dist, pitch: v.pitch } = v.goal);
        v.goal = null;
      }
    }
    const dir = tmpV.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
    // Shifts the subject sideways on screen (positive: to the right), to make room for a dialog.
    v.shiftNow = (v.shiftNow ?? 0) + ((v.shift ?? 0) - (v.shiftNow ?? 0)) * Math.min(1, dt * 5);
    if (Math.abs(v.shiftNow) > 1e-3) {
      v.smooth.x -= Math.cos(v.yaw) * v.shiftNow;
      v.smooth.z += Math.sin(v.yaw) * v.shiftNow;
    }
    let dist = v.dist;
    // Free (watching unseen), nothing comes between the camera and you.
    if (this.world && collide && !this.free) {
      const hit = raycast(this.world, v.smooth.x, v.smooth.y, v.smooth.z, dir.x, dir.y, dir.z, dist + 0.3, (id) => OPAQUE[id] === 1 && !TREE_PART[id]);
      if (hit) dist = Math.max(0.6, hit.dist - 0.3);
      // (Nor what is made of snow, on a Real Snow Island.)
      if (this.life?.snow) dist = this.life.snow.clear(v.smooth, dir, dist);
    }
    // Snap in at once (never show the inside of a wall), ease back out.
    this.camDist = dist < (this.camDist ?? dist) ? dist : this.camDist + (dist - this.camDist) * Math.min(1, dt * 3);
    this.camera.position.copy(v.smooth).addScaledVector(dir, this.camDist);
    if (this.life && collide && !this.free) {
      this.life.ground.keepOver(this.camera.position);
      this.life.snow?.keepOver(this.camera.position);
    }
    this.camera.lookAt(v.smooth);
    this.finishCamera(dt);
    if (Math.abs(v.shiftNow) > 1e-3) {
      v.smooth.x += Math.cos(v.yaw) * v.shiftNow;
      v.smooth.z -= Math.sin(v.yaw) * v.shiftNow;
    }
    return this.camDist;
  }

  // In the Land of Nod, where up is another way everywhere: behind someone
  // (target, their feet), up the way the camera has it, fwd the way it looks
  // along the ground; pulled in if something solid of space's is in the way.
  // back: how far (0 to 1) it is drawn back and up, for a boss.
  nodCamera(dt, target, up, fwd, space, back = 0) {
    const v = this.view;
    v.target.set(target.x + up.x * 1.25, target.y + up.y * 1.25, target.z + up.z * 1.25);
    if (!v.ready) {
      v.smooth.copy(v.target);
      v.ready = true;
      this.camDist = v.dist;
    }
    v.smooth.lerp(v.target, 1 - Math.exp(-dt * 14));
    if (v.goal) {
      const k = 1 - Math.exp(-dt * 6);
      v.dist += (v.goal.dist - v.dist) * k;
      v.pitch += (v.goal.pitch - v.pitch) * k;
      if (Math.abs(v.goal.dist - v.dist) < 0.02 && Math.abs(v.goal.pitch - v.pitch) < 0.005) {
        ({ dist: v.dist, pitch: v.pitch } = v.goal);
        v.goal = null;
      }
    }
    const pitch = v.dist > 1.5 ? Math.min(1.2, v.pitch + back * 0.12) : v.pitch;
    const c = Math.cos(pitch);
    const s = Math.sin(pitch);
    const dir = tmpV.set(up.x * s - fwd.x * c, up.y * s - fwd.y * c, up.z * s - fwd.z * c);
    v.shiftNow = (v.shiftNow ?? 0) + ((v.shift ?? 0) - (v.shiftNow ?? 0)) * Math.min(1, dt * 5);
    tmpX.set(fwd.y * up.z - fwd.z * up.y, fwd.z * up.x - fwd.x * up.z, fwd.x * up.y - fwd.y * up.x);
    if (Math.abs(v.shiftNow) > 1e-3) v.smooth.addScaledVector(tmpX, -v.shiftNow);
    let dist = v.dist > 1.5 ? v.dist + back * 2.4 : v.dist;
    if (!this.free) {
      const hit = space.ray(v.smooth, dir, dist + 0.3, 0.25);
      if (hit < dist + 0.3) dist = Math.max(0.6, hit - 0.1);
    }
    this.camDist = dist < (this.camDist ?? dist) ? dist : this.camDist + (dist - this.camDist) * Math.min(1, dt * 3);
    this.camera.position.copy(v.smooth).addScaledVector(dir, this.camDist);
    this.camera.up.set(up.x, up.y, up.z);
    this.camera.lookAt(v.smooth);
    this.finishCamera(dt);
    if (Math.abs(v.shiftNow) > 1e-3) v.smooth.addScaledVector(tmpX, v.shiftNow);
    return this.camDist;
  }

  // What a blow does to the picture, and a lift of it, once the camera is where
  // it is to be.
  finishCamera(dt) {
    const v = this.view;
    // On a racing dragon (game.js flyView): leaning into its turns, and seeing
    // wider the faster it goes.
    if (v.bank) this.camera.rotateZ(v.bank);
    if (v.rush !== undefined && this.baseFov && !this.book) {
      const fov = Math.min(96, this.baseFov * (1 + 0.2 * v.rush));
      if (Math.abs(this.camera.fov - fov) > 0.02) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    }
    // A blow landing, or the ground shaking under you (render/jolt.js).
    const jolt = this.jolted.update(dt);
    if (jolt.roll) this.camera.rotateZ(jolt.roll);
    // Lifts the picture by a share of the screen's height (positive: up), as a
    // shift lens does: the camera stays put, so the subject keeps its shape
    // and the ground never comes between them.
    v.liftNow = (v.liftNow ?? 0) + ((v.lift ?? 0) - (v.liftNow ?? 0)) * Math.min(1, dt * 5);
    const cam = this.camera;
    if (Math.abs(v.liftNow) > 1e-3 || jolt.moved) {
      const wide = cam.aspect;
      const seen = 1 / (1 + jolt.zoom);
      cam.setViewOffset(wide, 1, (wide * (1 - seen)) / 2 - jolt.shiftX, (1 - seen) / 2 - jolt.shiftY + v.liftNow, wide * seen, seen);
    } else if (cam.view?.enabled) cam.clearViewOffset();
  }

  // A Dragon Race Island's course (shared/skyrace.js), its gates up in the
  // air; null for any other island.
  setCourse(course) {
    this.course?.dispose();
    this.course = course ? new SkyCourseView(course) : null;
    if (this.course) this.scene.add(this.course.group);
  }

  // Whether blocks right in front of the camera dissolve (render/terrain.js):
  // always, but looking through your own eyes.
  get nearFade() {
    return (this.camDist ?? 8) > 1.3;
  }

  // Whether what a ray from the camera meets dist along it is drawn mostly
  // see-through, being right in front of the camera: a tree crown the camera
  // slipped into, say. A tap goes through it, as the eye does.
  seeThrough(dist, dir) {
    if (!this.nearFade) return false;
    const ahead = this.camera.getWorldDirection(tmpV);
    return dist * (dir.x * ahead.x + dir.y * ahead.y + dir.z * ahead.z) < SEE_THROUGH;
  }

  // A pinch of fish food on the tank or bowl in cell (x, y, z): its flakes
  // come down and its fish dart over to them (render/terrain.js). Whether the
  // tank was found and fed.
  // Sparks fly up off the campfires near you, and a wisp of pale smoke.
  campfireSparks(dt, focus) {
    const fx = this.effects;
    for (const f of this.terrain.campfires.values()) {
      if (Math.hypot(f.x - focus.x, f.z - focus.z) > 40) continue;
      const x = f.x + 0.5;
      const z = f.z + 0.5;
      if (Math.random() < dt * 3) {
        fx.add('square', x + (Math.random() - 0.5) * 0.25, f.y + 0.5 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.25, {
          vx: (Math.random() - 0.5) * 0.6,
          vy: 1.2 + Math.random() * 1.2,
          vz: (Math.random() - 0.5) * 0.6,
          size: 0.025 + Math.random() * 0.025,
          drag: 0.8,
          life: 0.7 + Math.random() * 0.7,
          color: ['#ffd27a', '#ff9a2e', '#ffef9a'][Math.floor(Math.random() * 3)],
        });
      }
      if (Math.random() < dt * 0.6) {
        fx.add('puff', x + (Math.random() - 0.5) * 0.2, f.y + 1.1, z + (Math.random() - 0.5) * 0.2, {
          vx: (Math.random() - 0.5) * 0.2,
          vy: 0.6 + Math.random() * 0.3,
          vz: (Math.random() - 0.5) * 0.2,
          size: 0.14 + Math.random() * 0.08,
          grow: 0.25,
          drag: 0.2,
          life: 1.6 + Math.random() * 0.8,
          color: ['#b8b3ae', '#c6c1bc', '#a8a39e'][Math.floor(Math.random() * 3)],
        });
      }
    }
  }

  // How far the nearest campfire is from (x, y, z), or Infinity.
  nearestCampfire(x, y, z) {
    let best = Infinity;
    for (const f of this.terrain.campfires.values()) best = Math.min(best, Math.hypot(f.x + 0.5 - x, f.y + 0.5 - y, f.z + 0.5 - z));
    return best;
  }

  feedFish(x, y, z) {
    return this.terrain.feedFish(x, y, z);
  }

  // The ray from the camera through a point on the screen (-1..1 each way).
  ray(ndcX, ndcY) {
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(this.camera).sub(origin).normalize();
    return { origin, dir };
  }

  // The nearest animal the ray passes through, if any, and how far along
  // (but never the one numbered skip).
  pickCritter(ray, maxDist, skip = 0) {
    return this.pickFrom(this.critters, ray, maxDist, skip);
  }

  // ...and the nearest pet, by its owner (but never skip's).
  pickPet(ray, maxDist, skip = null) {
    return this.pickFrom(this.pets, ray, maxDist, skip);
  }

  // ...and the nearest monster.
  pickMonster(ray, maxDist) {
    return this.pickFrom(this.monsters, ray, maxDist);
  }

  // ...and the nearest of the players numbered in pids (a dizzy friend to help up).
  pickAvatar(ray, maxDist, pids) {
    const wanted = new Map();
    for (const pid of pids) {
      const a = this.avatars.get(pid);
      if (a) wanted.set(pid, { group: a.root, center: 0.6, pick: 0.7 });
    }
    return this.pickFrom(wanted, ray, maxDist);
  }

  pickFrom(models, ray, maxDist, skip = 0) {
    let best = null;
    for (const [id, m] of models) {
      if (id === skip) continue;
      const c = m.group.position;
      const cy = c.y + m.center;
      const r = m.pick;
      const ox = c.x - ray.origin.x;
      const oy = cy - ray.origin.y;
      const oz = c.z - ray.origin.z;
      const t = ox * ray.dir.x + oy * ray.dir.y + oz * ray.dir.z;
      if (t < 0 || t > maxDist) continue;
      const d2 = ox * ox + oy * oy + oz * oz - t * t;
      if (d2 > r * r) continue;
      if (!best || t < best.dist) best = { id, dist: t };
    }
    return best;
  }

  project(x, y, z) {
    const p = tmpV.set(x, y, z).project(this.camera);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, visible: p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.2 && Math.abs(p.y) < 1.2 };
  }

  // ------------------------------------------------ previews

  // cells: flat [x, y, z, id...]; mode 'add' shows see-through blocks, 'remove' outlines them.
  showPreview(cells, mode) {
    const n = Math.min(MAX_PREVIEW, cells ? cells.length / 4 : 0);
    const tint = this.atlas.studTint;
    for (let i = 0; i < n; i++) {
      const x = cells[i * 4];
      const y = cells[i * 4 + 1];
      const z = cells[i * 4 + 2];
      const id = cells[i * 4 + 3];
      tmpM.makeTranslation(x - 0.01, y - 0.01, z - 0.01);
      this.preview.setMatrixAt(i, tmpM);
      if (mode === 'remove') tmpC.setRGB(1, 0.35, 0.35);
      else if (mode === 'paint' || mode === 'add') tmpC.setRGB(tint[id * 3] / 255, tint[id * 3 + 1] / 255, tint[id * 3 + 2] / 255, THREE.SRGBColorSpace);
      else tmpC.setRGB(1, 1, 1);
      this.preview.setColorAt(i, tmpC);
    }
    this.preview.count = n;
    this.preview.instanceMatrix.needsUpdate = true;
    if (this.preview.instanceColor) this.preview.instanceColor.needsUpdate = true;
    this.previewMat.opacity = mode === 'remove' ? 0.3 : 0.5;
  }

  // plot: { x, z, size, y, ok } (its corner, the ground's top, and whether
  // it can be paid for: green if so, else orange), or null to hide it.
  showPlot(plot) {
    this.plotMark.visible = Boolean(plot);
    if (!plot) return;
    this.plotMark.position.set(plot.x, plot.y - 1.5, plot.z);
    this.plotMark.scale.set(plot.size, 2, plot.size);
    this.plotFill.material.color.setHex(plot.ok ? 0x7ed957 : 0xffa94d);
  }

  // plate: flat [gx, gy, gz, colour, ...] micro bricks (micro.js
  // microBrush), mode 'remove' in red; null to hide it.
  showMicroPreview(plate, mode) {
    const n = Math.min(MAX_MICRO_EDIT, plate ? plate.length / 4 : 0);
    for (let i = 0; i < n; i++) {
      const e = 0.05 / MICRO_N;
      tmpM.makeTranslation(plate[i * 4] / MICRO_N - e, plate[i * 4 + 1] / MICRO_N - e, plate[i * 4 + 2] / MICRO_N - e);
      this.microPreview.setMatrixAt(i, tmpM);
      const [r, g, b] = mode === 'remove' ? [255, 90, 90] : MICRO_RGB[plate[i * 4 + 3]];
      tmpC.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      this.microPreview.setColorAt(i, tmpC);
    }
    this.microPreview.count = n;
    this.microPreview.instanceMatrix.needsUpdate = true;
    if (this.microPreview.instanceColor) this.microPreview.instanceColor.needsUpdate = true;
    this.microMat.opacity = mode === 'remove' ? 0.4 : 0.6;
  }

  showOutline(cell) {
    if (!cell) {
      this.outline.visible = false;
      return;
    }
    this.outline.visible = true;
    this.outline.position.set(cell[0] - 0.015, cell[1] - 0.015, cell[2] - 0.015);
  }

  // ------------------------------------------------ a page of the Storybook

  // How wide (in degrees) the camera sees on a page of the Storybook: BOOK_VIEW_H
  // metres of it top to bottom from BOOK_D away, more on a tall narrow screen
  // (so there is always room to see where you are going).
  bookFov() {
    const a = this.camera.aspect || 1;
    const high = Math.min(24, Math.max(BOOK_VIEW_H, 12.5 / a));
    return (2 * Math.atan(high / 2 / BOOK_D) * 180) / Math.PI;
  }

  // How much of the page the camera sees: { w, h } metres.
  bookView() {
    const h = 2 * BOOK_D * Math.tan((this.camera.fov * Math.PI) / 360);
    return { w: h * this.camera.aspect, h };
  }

  // Each frame of a page of the Storybook (book/view.js): state { book (how the
  // story is going: book-game.js state), focus (where the camera looks) }.
  bookFrame(dt, state) {
    this.time += dt;
    const { book } = this;
    const cam = this.camera;
    // (A film's camera is its own: scripts/films/stage.js.)
    if (!state.freeCamera) {
      const fov = this.bookFov();
      if (Math.abs(cam.fov - fov) > 1e-3 || cam.far < 900) {
        cam.fov = fov;
        cam.far = 1500;
        cam.updateProjectionMatrix();
      }
      cam.up.set(0, 1, 0);
      cam.position.set(state.focus.x, state.focus.y, BOOK_D);
      cam.lookAt(state.focus.x, state.focus.y, 0);
      this.camDist = BOOK_D;
      this.finishCamera(dt);
    } else if (cam.far < 900) {
      cam.far = 1500;
      cam.updateProjectionMatrix();
    }
    const L = book.theme.light;
    const env = this.env;
    env.day = 1;
    env.daylight = 1;
    this.scene.fog = null;
    // Lit from in front and above, as a page is under a reading lamp.
    this.sun.color.set(L.key);
    this.sun.intensity = L.sun;
    tmpV.set(-0.35, 0.75, 0.9).normalize();
    env.sunDir = tmpV.clone();
    this.aimSun(state.focus, tmpV);
    this.hemi.position.set(0, 1, 0.4);
    this.hemi.color.set(L.sky);
    this.hemi.groundColor.set(L.earth);
    this.hemi.intensity = L.hemi;
    toyLight.studio.value = 1.0;
    toyLight.rim.value = 0.25;
    toyLight.rimColor.value.set('#ffffff');
    this.effects.setUp(null);
    if (this.focusPass) this.focusPass.enabled = false;
    book.frame(dt, { state: state.book, camera: cam });
    this.cards ??= new AvatarCards(this);
    this.cards.update(dt, { every: 1 / 30 });
    this.effects.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.update(dt));
    // (A soul weapon's swing, and a part of one up out of a golden chest.)
    const going = this.bossFx;
    this.bossFx = [];
    this.bossFx = going.filter((f) => f.update(dt)).concat(this.bossFx);
    if (this.drawing) this.draw();
    else {
      this.scene.updateMatrixWorld();
      this.camera.updateMatrixWorld();
    }
  }

  // ------------------------------------------------ a stage of Melody Isle

  // Each frame of a stage of Melody Isle (gig/view.js): state { gig (how it is
  // going: gig-game.js viewState) }. The view puts the camera where the
  // audience is.
  gigFrame(dt, state) {
    this.time += dt;
    const { gig } = this;
    const cam = this.camera;
    if (cam.far < 300) {
      cam.far = 400;
      cam.updateProjectionMatrix();
    }
    const { night, light: lit = 1 } = GIG_THEMES[gig.key] ?? {};
    const env = this.env;
    env.day = night ? 0.3 : 1;
    env.daylight = night ? 0.45 : 1;
    this.scene.fog = null;
    this.sun.color.set(night ? '#c9b8ff' : '#fff3dc');
    this.sun.intensity = (night ? 1.5 : 2.1) * lit;
    tmpV.set(-0.3, 0.8, 0.5).normalize();
    env.sunDir = tmpV.clone();
    this.aimSun({ x: 16, y: 2, z: 16 }, tmpV);
    this.hemi.position.set(0, 1, 0);
    this.hemi.color.set(night ? '#6a5aa8' : '#cfe8ff');
    this.hemi.groundColor.set(night ? '#2a1a3a' : '#e8d2a8');
    this.hemi.intensity = (night ? 1.1 : 1.25) * lit;
    toyLight.studio.value = (night ? 0.7 : 1.0) * lit;
    toyLight.rim.value = night ? 0.6 : 0.3;
    toyLight.rimColor.value.set(night ? '#c9a2ff' : '#fff6e0');
    this.effects.setUp(null);
    if (this.focusPass) this.focusPass.enabled = false;
    if (!state.freeCamera) gig.frame(dt, state.gig ?? {}, cam);
    else gig.frame(dt, state.gig ?? {}, new THREE.PerspectiveCamera());
    this.camDist = 12;
    this.finishCamera(dt);
    if (this.finish.shadows) {
      this.sweepIn -= dt;
      if (this.sweepIn <= 0) {
        this.sweepIn = 0.5;
        this.castShadows();
      }
    }
    this.effects.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.update(dt));
    const going = this.bossFx;
    this.bossFx = [];
    this.bossFx = going.filter((f) => f.update(dt)).concat(this.bossFx);
    if (this.drawing) this.draw();
    else {
      this.scene.updateMatrixWorld();
      this.camera.updateMatrixWorld();
    }
  }

  // ------------------------------------------------ each frame

  // Each frame of a dream of the Land of Nod (nod/view.js): state { focus (where
  // you are), up (which way is up there), lit, asleep, zones }.
  nodFrame(dt, state) {
    this.time += dt;
    const { nod } = this;
    nod.setZones(state.zones ?? []);
    nod.frame(dt, { up: state.up, focus: state.focus, camera: this.camera, lit: state.lit ?? 0, asleep: state.asleep, height: this.canvas.height });
    const L = nod.mood.light;
    const env = this.env;
    env.day = 1;
    env.daylight = 1;
    env.sunDir = nod.sunDir;
    this.scene.fog = null;
    this.sun.color.set(L.key);
    const lit = 1 - nod.dark * 0.8;
    this.sun.intensity = L.sun * lit;
    this.aimSun(state.focus, nod.sunDir);
    this.hemi.position.copy(nod.up);
    this.hemi.color.set(L.sky).lerp(WHITE, 0.35);
    this.hemi.groundColor.set(L.earth).multiplyScalar(0.8);
    this.hemi.intensity = (L.hemi ?? 1.5) * lit;
    nodLight.uSunLum.value = Math.max(1e-3, ((this.sun.color.r * 0.2126 + this.sun.color.g * 0.7152 + this.sun.color.b * 0.0722) * this.sun.intensity) / Math.PI);
    toyLight.studio.value = 0.85 * lit;
    toyLight.rim.value = 0.35;
    toyLight.rimColor.value.set(L.rim);
    this.effects.setUp(state.up);
    if (this.finish.shadows) {
      this.sweepIn -= dt;
      if (this.sweepIn <= 0) {
        this.sweepIn = 0.5;
        this.castShadows();
      }
    }
    if (this.focusPass) this.focusPass.enabled = false;
    this.effects.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.update(dt));
    const going = this.bossFx;
    this.bossFx = [];
    this.bossFx = going.filter((f) => f.update(dt)).concat(this.bossFx);
    if (this.drawing) this.draw();
    else {
      this.scene.updateMatrixWorld();
      this.camera.updateMatrixWorld();
    }
  }

  // A machine you play at (sticks/stage.js), drawn in the island's place, or
  // the island again (null).
  setStage(stage) {
    this.stage?.aside();
    this.stage = stage;
    if (this.vistaReady) this.vista.show(!stage && this.vistaOn);
  }

  frame(dt, state) {
    if (this.stage) {
      this.stage.frame(dt);
      return;
    }
    if (this.nod) {
      this.nodFrame(dt, state);
      return;
    }
    if (this.book) {
      this.bookFrame(dt, state);
      return;
    }
    if (this.gig) {
      this.gigFrame(dt, state);
      return;
    }
    this.time += dt;
    const env = environment(state.time, state.weather, this.world?.theme, this.env);
    if (this.vistaOn) {
      this.vistaFrame(dt, state, env);
      return;
    }
    this.snow = Math.min(1, Math.max(0, this.snow + dt * (state.weather === 'snow' ? SNOW_RATE : -MELT_RATE)));
    // A flash of lightning lights the sky and the island up white.
    const flash = this.sky.flash;
    if (flash) {
      env.top.lerp(FLASH, flash * 0.55);
      env.horizon.lerp(FLASH, flash * 0.65);
      env.fog.lerp(FLASH, flash * 0.45);
      env.daylight += (1 - env.daylight) * flash * 0.5;
      env.sun.lerp(FLASH, flash * 0.4);
    }
    const fogFar = this.free ? Math.max(this.fogFar ?? 150, FREE_FOG) : (this.fogFar ?? 150);
    this.terrain.setLighting({
      daylight: env.daylight,
      sun: env.sun,
      ambient: env.ambient,
      fog: env.fog,
      fogNear: fogFar * 0.45,
      fogFar,
      time: this.time,
      // Looking through your own eyes, nothing near should dissolve.
      nearFade: this.nearFade,
      shadowFocus: state.focus,
      shadowReach: this.shadowExtent * 0.95,
      snow: this.snow,
    });
    this.sky.setWeather(state.weather);
    this.focus.x = state.focus.x;
    this.focus.y = state.focus.y;
    this.focus.z = state.focus.z;
    this.sky.update(dt, this.time, env, this.camera, this.focus);
    this.tornado.update(dt, this.time, state.tornado ?? null, env.day);
    this.scene.fog = null;

    // Lights for the players and animals follow the sun.
    this.sun.color.copy(env.sun);
    this.sun.intensity = 0.8 + 1.6 * env.day;
    this.aimSun(state.focus, env.day > 0.15 ? env.sunDir : env.moonDir);
    this.hemi.color.copy(env.top).lerp(tmpC.setRGB(1, 0.98, 0.94), 0.5);
    this.hemi.groundColor.setRGB(0.55, 0.62, 0.45).multiplyScalar(0.5 + 0.5 * env.day);
    this.hemi.intensity = 1.05 + 0.65 * env.day + 0.8 * flash;
    if (this.life) this.lifeFrame(dt, state, env, flash);
    else if (this.real) {
      // A real sky (real.js) instead of the cartoon one, and real light: a
      // bright sun, the sky's own blue light, the haze far off.
      this.real.frame(dt, env, state.weather, this.camera, this.nearFade);
      for (const o of [this.sky.dome, this.sky.sun, this.sky.moon, this.sky.clouds]) o.visible = false;
      this.realFog.color.copy(env.fog);
      this.realFog.density = 0.55 / Math.max(60, fogFar);
      this.scene.fog = this.realFog;
      this.sun.intensity = (0.25 + 3.6 * env.day) * (state.weather === 'clear' || state.weather === 'rainbow' ? 1 : 0.55);
      this.hemi.color.copy(env.top).lerp(tmpC.setRGB(1, 1, 1), 0.25);
      this.hemi.groundColor.setRGB(0.36, 0.31, 0.24).multiplyScalar(0.4 + 0.6 * env.day);
      this.hemi.intensity = 0.5 + 1.15 * env.day + 0.8 * flash;
    } else {
      // (On Toon Isle its own cartoon clouds drift over it, not the toy
      // sky's, which are blocks: cartoon-clouds.js SkyClouds.)
      this.sky.dome.visible = true;
      this.sky.clouds.visible = !this.cartoon;
    }
    if (this.cartoon) {
      // A cartoon under the toy sky: the haze far off in its colour, and its
      // storybook light (cartoon-light.js) by the sun and the time of day.
      this.cartoon.frame(dt, env, this.camera, fogFar * 1.05, this.canvas.height);
      this.cartoonFog.color.copy(env.fog);
      this.cartoonFog.near = fogFar * 0.5;
      this.cartoonFog.far = fogFar * 1.05;
      this.scene.fog = this.cartoonFog;
      const lum = this.sun.color.r * 0.2126 + this.sun.color.g * 0.7152 + this.sun.color.b * 0.0722;
      // (The toys a little less brightly lit than elsewhere, as lit as the
      // island round them.)
      this.sun.intensity = 0.55 + 1.35 * env.day + 0.5 * flash;
      this.hemi.intensity = 0.75 + 0.5 * env.day + 0.8 * flash;
      cartoonLight.uSunLum.value = Math.max(1e-3, (lum * this.sun.intensity) / Math.PI);
      cartoonLight.uLightTint.value.copy(env.sun).lerp(WHITE, 0.6).multiplyScalar(0.34 + 0.64 * env.day + 0.5 * flash);
      cartoonLight.uRimColor.value.copy(env.top).lerp(WHITE, 0.5);
    }
    // The toys give back less of the studio's light at night, and the light
    // round their edges takes the sky's colour.
    toyLight.studio.value = this.life ? 1 : 0.3 + 0.7 * env.day;
    toyLight.rim.value = this.life ? 0 : 0.08 + 0.17 * env.day;
    toyLight.rimColor.value.copy(env.top).lerp(WHITE, 0.55);
    if (this.finish.shadows) {
      this.sweepIn -= dt;
      if (this.sweepIn <= 0) {
        this.sweepIn = 0.5;
        this.castShadows();
      }
    }
    // In focus: what the camera looks at (you), but everything when it looks
    // through your own eyes.
    if (this.focusPass) {
      const u = this.focusPass.uniforms;
      // (Not on an island drawn as the real thing: real places are sharp.)
      this.focusPass.enabled = this.nearFade && !this.real && !this.cartoon;
      u.focus.value = this.camDist ?? 8;
      u.cameraNear.value = this.camera.near;
      u.cameraFar.value = this.camera.far;
      u.resolution.value.set(this.canvas.width, this.canvas.height);
      u.maxBlur.value = Math.min(8, Math.max(2.5, this.canvas.height * 0.005));
    }

    this.terrain.update(state.focus, 6);
    this.terrain.updateVisibility(this.camera.position, fogFar);
    this.terrain.animate(this.time, state.time, state.satIn, state.swinging);
    this.seaBridges.frame(this.camera.position, fogFar, { dt, camera: this.camera, shadows: this.finish.shadows > 0 ? this.shadowExtent : 0 });
    this.fires.update(dt, state.focus);
    this.campfireSparks(dt, state.focus);
    this.effects.update(dt);
    this.drawings.update();
    this.goBoards.update();
    this.robotKits.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.update(dt));
    // One may start another as it ends (a hawk's bolt strikes where it lands):
    // that goes on a fresh list, not on this one, which is thrown away.
    const going = this.bossFx;
    this.bossFx = [];
    this.bossFx = going.filter((f) => f.update(dt)).concat(this.bossFx);
    const pulse = 0.55 + 0.35 * Math.sin(this.time * 6);
    this.outline.material.opacity = pulse;
    if (this.drawing) {
      this.draw();
    } else {
      // All that render() changes besides the picture.
      this.scene.updateMatrixWorld();
      this.camera.updateMatrixWorld();
    }
  }

  // Each frame on a Real Island (life/): the real sky, and all the light
  // there is from it.
  lifeFrame(dt, state, env, flash) {
    const { life } = this;
    life.frame(dt, env, state.weather, this.camera, this.nearFade, { focus: state.focus, snow: this.snow, flash, reach: this.shadowExtent, shadows: this.finish.shadows > 0, feet: this.feetNear(this.camera.position) });
    for (const o of [this.sky.dome, this.sky.sun, this.sky.moon, this.sky.clouds, this.sky.rainbow]) o.visible = false;
    if (life.snow) {
      // (Its own snow falls there: life/snow/flakes.js.)
      if (this.sky.weather) this.sky.weather.visible = false;
      life.snow.walk(this.walkersNear(this.camera.position));
    }
    if (this.scene.environment !== life.env) {
      this.scene.environment = life.env;
      setStudio(life.env);
    }
    this.realFog.color.copy(env.fog);
    this.realFog.density = 0.0012;
    this.scene.fog = this.realFog;
    this.sun.color.copy(life.sun);
    this.sun.intensity = 1;
    this.aimSun(state.focus, life.sunWay);
    this.hemi.color.setRGB(0.75, 0.85, 1);
    this.hemi.groundColor.setRGB(0.5, 0.5, 0.5);
    this.hemi.intensity = 18 * flash;
    this.gl.toneMappingExposure = life.exposure;
    // (Snow in the sun is bright, but does not shine of itself.)
    if (this.bloomPass) this.bloomPass.threshold = (life.snow ? 2.6 : 1.7) / life.exposure;
  }

  // Everyone about near you, for their feet to leave prints in deep snow
  // (life/snow/).
  walkersNear(eye) {
    const all = [];
    const near = (o) => Math.abs(o.position.x - eye.x) < 30 && Math.abs(o.position.z - eye.z) < 30;
    const add = (o, kind) => {
      if (o?.visible && near(o)) all.push({ o, x: o.position.x, y: o.position.y, z: o.position.z, kind });
    };
    for (const a of this.avatars.values()) if (a.anim !== ANIM.ride) add(a.root ?? a.group, 'player');
    for (const c of this.critters.values()) {
      const { ride, vehicle } = CRITTER_INFO[c.type];
      const kind = STEPS[c.type] ?? (!vehicle ? 'paws' : vehicle === 'land' && ride ? ride.radius * 0.72 : null);
      if (kind) add(c.root ?? c.group, kind);
    }
    for (const p of this.pets.values()) add(p.root ?? p.group, 'paws');
    return all;
  }

  // Those on foot nearest the camera, for the grass to bend round.
  feetNear(eye) {
    const all = [];
    for (const m of [this.avatars, this.critters, this.pets, this.monsters]) {
      for (const o of m.values()) {
        const p = (o.root ?? o.group)?.position;
        if (p && Math.abs(p.x - eye.x) < 16 && Math.abs(p.z - eye.z) < 16) all.push(p);
      }
    }
    return all.sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye)).slice(0, 4);
  }

  // Each frame on an island of the Lost Kingdom (vista/): the sun and the
  // sky's light as a real sky's are (the sky's own light, vista/host.js, lights
  // what the sun does not), and everything that moves as anywhere else.
  vistaFrame(dt, state, env) {
    const fogFar = this.free ? Math.max(this.fogFar ?? 150, FREE_FOG) : (this.fogFar ?? 150);
    this.scene.fog = null;
    this.focus.x = state.focus.x;
    this.focus.y = state.focus.y;
    this.focus.z = state.focus.z;
    this.tornado.update(dt, this.time, state.tornado ?? null, env.day);
    const clear = state.weather === 'clear' || state.weather === 'rainbow';
    this.sun.color.copy(env.sun);
    this.sun.intensity = (0.12 + 3.6 * env.day) * (clear ? 1 : 0.45);
    this.aimSun(state.focus, env.day > 0.15 ? env.sunDir : env.moonDir);
    this.hemi.color.copy(env.top);
    this.hemi.groundColor.setRGB(0.3, 0.27, 0.22);
    this.hemi.intensity = 0.05;
    if (this.finish.shadows) {
      this.sweepIn -= dt;
      if (this.sweepIn <= 0) {
        this.sweepIn = 0.5;
        this.castShadows();
      }
    }
    if (this.focusPass) this.focusPass.enabled = false;
    if (this.vistaReady) this.vista.frame(dt, env, state.weather, this.camera);
    this.terrain.update(state.focus, 6);
    this.terrain.updateVisibility(this.camera.position, fogFar);
    this.terrain.animate(this.time, state.time, state.satIn, state.swinging);
    this.fires.update(dt, state.focus);
    this.campfireSparks(dt, state.focus);
    this.effects.update(dt);
    this.shockwaves = this.shockwaves.filter((s) => s.update(dt));
    const going = this.bossFx;
    this.bossFx = [];
    this.bossFx = going.filter((f) => f.update(dt)).concat(this.bossFx);
    this.outline.material.opacity = 0.55 + 0.35 * Math.sin(this.time * 6);
    if (this.drawing) this.draw();
    else {
      this.scene.updateMatrixWorld();
      this.camera.updateMatrixWorld();
    }
  }

  // The sun (or the moon) shines on what is round focus, from dir. With
  // shadows, its aim moves in whole texels of the shadow map, so the shadows
  // of things standing still hold still as you walk.
  aimSun(focus, dir) {
    const target = tmpV.copy(focus);
    const size = this.finish.shadows;
    if (size) {
      const texel = (2 * this.shadowExtent) / size;
      // The shadow camera's own axes, as lookAt makes them.
      tmpZ.copy(dir).normalize();
      tmpX.crossVectors(UP, tmpZ);
      if (tmpX.lengthSq() < 1e-8) tmpX.set(1, 0, 0);
      tmpX.normalize();
      tmpY.crossVectors(tmpZ, tmpX);
      const x = target.dot(tmpX);
      const y = target.dot(tmpY);
      target.addScaledVector(tmpX, Math.round(x / texel) * texel - x).addScaledVector(tmpY, Math.round(y / texel) * texel - y);
    }
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).addScaledVector(dir, this.real || this.cartoon || this.vistaOn ? 150 : 50);
  }

  dispose() {
    this.disposePost();
    this.vista?.dispose();
    this.nod?.dispose();
    this.book?.dispose();
    this.gig?.dispose();
    this.cards?.dispose();
    this.studio.dispose();
    this.terrain.dispose();
    this.gl.dispose();
  }
}
