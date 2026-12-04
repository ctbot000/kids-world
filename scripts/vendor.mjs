// Copies the browser libraries the game uses from node_modules into
// public/vendor/, so the site needs no build step and no third-party CDN.
// Run after upgrading a package: npm run vendor
//
// three.js ships its ESM build as two files, three.module.js importing
// ./three.core.js, so both are copied (and minified) under the same names.
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { minify } from 'terser';

const modules = new URL('../node_modules/', import.meta.url);
const vendor = new URL('../public/vendor/', import.meta.url);

async function version(pkg) {
  return JSON.parse(await readFile(new URL(`${pkg}/package.json`, modules), 'utf8')).version;
}

async function read(pkg, file) {
  const source = await readFile(new URL(`${pkg}/${file}`, modules), 'utf8');
  // Source maps are not copied, so drop the comments that point at them.
  return source.replace(/^\/\/# sourceMappingURL=.*$/gm, '').trimEnd();
}

await mkdir(new URL('fonts/', vendor), { recursive: true });

const threeVersion = await version('three');
for (const name of ['three.core.js', 'three.module.js']) {
  const source = await read('three', `build/${name}`);
  const result = await minify(source, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  const banner = `/*! three.js r${threeVersion.split('.')[1]} | MIT License | https://threejs.org */\n`;
  await writeFile(new URL(name, vendor), `${banner}${result.code}\n`);
  console.log(`vendored three@${threeVersion} -> public/vendor/${name} (${Math.round(result.code.length / 1024)} KB)`);
}

// three.js's add-ons the renderer uses (the picture's finishing passes, the
// studio light glossy toys reflect, and turning the robot kit's view about),
// with every file they import, under three-addons/ as in examples/jsm/ (and
// nothing else: the folder is made afresh). Each import of 'three' is pointed
// at the vendored build, so add-ons and game share one copy of three.
const ADDONS = ['postprocessing/GTAOPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/ShaderPass.js', 'postprocessing/OutputPass.js', 'postprocessing/FXAAPass.js', 'environments/RoomEnvironment.js', 'geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js', 'controls/OrbitControls.js'];
const addons = new URL('three-addons/', vendor);
await rm(addons, { recursive: true, force: true });
const queue = [...ADDONS];
const done = new Set();
while (queue.length) {
  const file = queue.shift();
  if (done.has(file)) continue;
  done.add(file);
  let source = await read('three', `examples/jsm/${file}`);
  for (const [, spec] of source.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) queue.push(new URL(spec, `file:///${file}`).pathname.slice(1));
  source = source.replace(/from\s+['"]three['"]/g, `from '${'../'.repeat(file.split('/').length)}three.module.js'`);
  const result = await minify(source, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  const out = new URL(file, addons);
  await mkdir(new URL('.', out), { recursive: true });
  await writeFile(out, `/*! three.js r${threeVersion.split('.')[1]} add-on | MIT License | https://threejs.org */\n${result.code}\n`);
}
console.log(`vendored ${done.size} three.js add-ons -> public/vendor/three-addons/`);

// three.js's WebGPU renderer (three.webgpu.js, which shares three.core.js
// with the build above) and its shading language (three.tsl.js), with the
// add-ons the Lost Kingdom is drawn with (render/vista/): its sky and
// the passes that finish its picture, under
// three-gpu-addons/ as in examples/jsm/. The page loads them only there.
for (const name of ['three.webgpu.js', 'three.tsl.js']) {
  const source = (await read('three', `build/${name}`)).replace(/from\s+['"]three\/webgpu['"]/g, "from './three.webgpu.js'");
  const result = await minify(source, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  const banner = `/*! three.js r${threeVersion.split('.')[1]} | MIT License | https://threejs.org */\n`;
  await writeFile(new URL(name, vendor), `${banner}${result.code}\n`);
  console.log(`vendored three@${threeVersion} -> public/vendor/${name} (${Math.round(result.code.length / 1024)} KB)`);
}
const GPU_ADDONS = ['objects/SkyMesh.js', 'tsl/display/GTAONode.js', 'tsl/display/BloomNode.js', 'tsl/display/TRAANode.js', 'tsl/display/FXAANode.js'];
const gpuAddons = new URL('three-gpu-addons/', vendor);
await rm(gpuAddons, { recursive: true, force: true });
const gpuQueue = [...GPU_ADDONS];
const gpuDone = new Set();
while (gpuQueue.length) {
  const file = gpuQueue.shift();
  if (gpuDone.has(file)) continue;
  gpuDone.add(file);
  let source = await read('three', `examples/jsm/${file}`);
  for (const [, spec] of source.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) gpuQueue.push(new URL(spec, `file:///${file}`).pathname.slice(1));
  const up = '../'.repeat(file.split('/').length);
  source = source
    .replace(/from\s+['"]three\/webgpu['"]/g, `from '${up}three.webgpu.js'`)
    .replace(/from\s+['"]three\/tsl['"]/g, `from '${up}three.tsl.js'`)
    .replace(/from\s+['"]three['"]/g, `from '${up}three.webgpu.js'`);
  const result = await minify(source, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  const out = new URL(file, gpuAddons);
  await mkdir(new URL('.', out), { recursive: true });
  await writeFile(out, `/*! three.js r${threeVersion.split('.')[1]} add-on | MIT License | https://threejs.org */\n${result.code}\n`);
}
console.log(`vendored ${gpuDone.size} three.js WebGPU add-ons -> public/vendor/three-gpu-addons/`);

const peerVersion = await version('peerjs');
const peer = await read('peerjs', 'dist/peerjs.min.js');
await writeFile(new URL('peerjs.min.js', vendor), `/*! PeerJS ${peerVersion} | MIT License | https://github.com/peers/peerjs */\n${peer}\n`);
console.log(`vendored peerjs@${peerVersion} -> public/vendor/peerjs.min.js`);

const chartVersion = await version('chart.js');
const chart = await read('chart.js', 'dist/chart.umd.min.js');
await writeFile(new URL('chart.umd.min.js', vendor), `${chart}\n`);
console.log(`vendored chart.js@${chartVersion} -> public/vendor/chart.umd.min.js`);

const fontVersion = await version('@fontsource/fredoka');
for (const weight of [500, 700]) {
  const file = `fredoka-latin-${weight}-normal.woff2`;
  await copyFile(new URL(`@fontsource/fredoka/files/${file}`, modules), new URL(`fonts/${file}`, vendor));
}
await copyFile(new URL('@fontsource/fredoka/LICENSE', modules), new URL('fonts/OFL.txt', vendor));
console.log(`vendored @fontsource/fredoka@${fontVersion} -> public/vendor/fonts/`);

const idbVersion = await version('idb-keyval');
const idb = await read('idb-keyval', 'dist/index.js');
const idbMin = await minify(idb, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
await writeFile(new URL('idb-keyval.js', vendor), `/*! idb-keyval ${idbVersion} | Apache-2.0 License | https://github.com/jakearchibald/idb-keyval */\n${idbMin.code}\n`);
console.log(`vendored idb-keyval@${idbVersion} -> public/vendor/idb-keyval.js`);

// Pictures of the whole screen, buttons and all, for problem reports (report.js).
const shotVersion = await version('modern-screenshot');
const shot = await read('modern-screenshot', 'dist/index.mjs');
const shotMin = await minify(shot, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
await writeFile(new URL('modern-screenshot.js', vendor), `/*! modern-screenshot ${shotVersion} | MIT License | https://github.com/qq15725/modern-screenshot */\n${shotMin.code}\n`);
console.log(`vendored modern-screenshot@${shotVersion} -> public/vendor/modern-screenshot.js`);

// The admin page's CTB sessions (server/admin/ctb-sessions.js): Markdown
// as the workers' models and the issues write it (marked), made safe before
// it is shown (DOMPurify), and edits shown as diffs (jsdiff, its modules
// under diff/ as in its libesm/, every file they import).
const markedVersion = await version('marked');
const markedMin = await minify(await read('marked', 'lib/marked.esm.js'), { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
await writeFile(new URL('marked.js', vendor), `/*! marked ${markedVersion} | MIT License | https://github.com/markedjs/marked */\n${markedMin.code}\n`);
console.log(`vendored marked@${markedVersion} -> public/vendor/marked.js`);

const purifyVersion = await version('dompurify');
const purifyMin = await minify(await read('dompurify', 'dist/purify.es.mjs'), { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
await writeFile(new URL('purify.js', vendor), `/*! DOMPurify ${purifyVersion} | (MPL-2.0 OR Apache-2.0) | https://github.com/cure53/DOMPurify */\n${purifyMin.code}\n`);
console.log(`vendored dompurify@${purifyVersion} -> public/vendor/purify.js`);

const diffVersion = await version('diff');
const diffDir = new URL('diff/', vendor);
await rm(diffDir, { recursive: true, force: true });
const diffQueue = ['index.js'];
const diffDone = new Set();
while (diffQueue.length) {
  const file = diffQueue.shift();
  if (diffDone.has(file)) continue;
  diffDone.add(file);
  const source = await read('diff', `libesm/${file}`);
  for (const [, spec] of source.matchAll(/(?:from|import)\s+['"](\.{1,2}\/[^'"]+)['"]/g)) diffQueue.push(new URL(spec, `file:///${file}`).pathname.slice(1));
  const result = await minify(source, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
  const out = new URL(file, diffDir);
  await mkdir(new URL('.', out), { recursive: true });
  await writeFile(out, `/*! jsdiff ${diffVersion} | BSD-3-Clause License | https://github.com/kpdecker/jsdiff */\n${result.code}\n`);
}
console.log(`vendored diff@${diffVersion} -> public/vendor/diff/ (${diffDone.size} files)`);
