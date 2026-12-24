// Things that no light falls on: three's basic materials, sprites and lines,
// and the little pictures of effects.js. They are as bright as their colour
// says, which is right where a colour goes to the screen as it is; but a Real
// Island (life/) is seen through a camera's eye, narrow by day and wide by
// night, that would show them grey at noon and glaring at midnight. So there
// they are drawn by how wide it is open:
//   UNLIT[0]: how much brighter, to look on the screen as they should;
//   UNLIT[1]: the same for what is really lit (smoke, dust, spray), by the
//             light there is.
// (Both 1 everywhere else. All materials share the one array, which three
// copies as it is into each one's uniforms.)
import * as THREE from '../../vendor/three.module.js';

export const UNLIT = new Float32Array([1, 1]);
export const setUnlit = (glow = 1, lit = 1) => UNLIT.set([glow, lit]);
export const UNLIT_PARS = 'uniform float uUnlit[2];';

for (const kind of ['basic', 'sprite', 'points', 'dashed']) {
  const lib = THREE.ShaderLib[kind];
  lib.uniforms.uUnlit = { value: UNLIT };
  lib.fragmentShader = lib.fragmentShader.replace('void main() {', `${UNLIT_PARS}\nvoid main() {`).replace('#include <opaque_fragment>', 'outgoingLight *= uUnlit[0];\n#include <opaque_fragment>');
}
