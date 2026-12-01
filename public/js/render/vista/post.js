// How each picture of the Lost Kingdom is finished (render/vista/), as a
// film's would be: the scene drawn with the depth, normals and movement of
// every pixel; shaded where things meet (ambient occlusion, GTAO, at the
// best quality); a soft glow round whatever shines brightest (bloom); its
// edges smoothed over the last pictures (temporal anti-aliasing at the best
// quality, FXAA below it); its light toned down into the screen's range
// (AgX) and graded — a touch richer, cool in the shade, warm in the light,
// the corners a little darker. And the haze in the air (fogNode): the sky's
// own colour in each direction, thicker low down, glowing towards the sun.
import * as THREE from '../../../vendor/three.webgpu.js';
import { ao } from '../../../vendor/three-gpu-addons/tsl/display/GTAONode.js';
import { bloom } from '../../../vendor/three-gpu-addons/tsl/display/BloomNode.js';
import { fxaa } from '../../../vendor/three-gpu-addons/tsl/display/FXAANode.js';
import { traa } from '../../../vendor/three-gpu-addons/tsl/display/TRAANode.js';
import { cameraPosition, clamp, colorToDirection, directionToColor, dot, exp, float, Fn, fog, length, max, min, mix, mrt, normalView, output, pass, pmremTexture, positionWorld, pow, renderOutput, sample, screenUV, smoothstep, uniform, vec2, vec3, vec4, velocity } from '../../../vendor/three.tsl.js';

// What each quality draws (renderer.js QUALITY's levels).
export const FINISH = {
  high: { ao: true, aa: 'traa', bloom: true },
  medium: { ao: false, aa: 'fxaa', bloom: true },
  low: { ao: false, aa: 'fxaa', bloom: false },
};

// The haze: uniforms { density, sea, sunDir, sunColor, night, tint } and the
// sky's light (a PMREM texture) for its colour in every direction.
export function hazeNode(env, u) {
  return Fn(() => {
    const toward = positionWorld.sub(cameraPosition);
    const dist = length(toward);
    const dir = toward.div(max(dist, 1e-3));
    // Thicker low down, over the sea, thinner up on the heights.
    const low = exp(positionWorld.y.sub(u.sea).mul(-0.045)).mul(0.65).add(0.35);
    const amount = float(1).sub(exp(dist.mul(u.density).mul(low).negate()));
    const sky = pmremTexture(env, dir, float(0.6)).rgb;
    const glow = pow(max(dot(dir, u.sunDir), 0), 10).mul(0.6);
    const colour = mix(sky.mul(u.tint), u.sunColor, glow.mul(float(1).sub(u.night)));
    return fog(colour, clamp(amount, 0, 0.97));
  })();
}

// The finishing for this quality: { pipeline, dispose }.
export function finishing(renderer, scene, camera, level) {
  const q = FINISH[level] ?? FINISH.low;
  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  const scenePass = pass(scene, camera);
  const outputs = { output };
  if (q.ao) outputs.normal = directionToColor(normalView);
  if (q.aa === 'traa') outputs.velocity = velocity;
  scenePass.setMRT(mrt(outputs));
  const colour = scenePass.getTextureNode('output');
  const depth = scenePass.getTextureNode('depth');
  let lit = colour;
  const parts = [];
  if (q.ao) {
    const normals = scenePass.getTextureNode('normal');
    const occlusion = ao(depth, sample((at) => colorToDirection(normals.sample(at))), camera);
    occlusion.resolutionScale = 0.5;
    occlusion.radius.value = 1.1;
    occlusion.thickness.value = 1.2;
    occlusion.distanceExponent.value = 1.5;
    occlusion.scale.value = 1.15;
    parts.push(occlusion);
    lit = vec4(colour.rgb.mul(occlusion.getTextureNode().r.mul(0.85).add(0.15)), colour.a);
  }
  let glowing = lit;
  if (q.bloom) {
    const halo = bloom(lit, 0.22, 0.45, 1.05);
    parts.push(halo);
    glowing = lit.add(halo);
  }
  let smooth = glowing;
  if (q.aa === 'traa') {
    const t = traa(glowing, depth, scenePass.getTextureNode('velocity'), camera);
    parts.push(t);
    smooth = t;
  }
  const grade = uniform(1);
  const shown = Fn(() => {
    const c = renderOutput(smooth).rgb.toVar();
    // A touch richer where the colours are dull, a gentle S of contrast,
    // the shade cooler and the light warmer, the corners a little darker.
    const l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    const sat = max(c.r, max(c.g, c.b)).sub(min(c.r, min(c.g, c.b)));
    c.assign(mix(vec3(l), c, float(1).add(float(0.22).mul(float(1).sub(sat)).mul(grade))));
    c.assign(clamp(c, 0, 1));
    c.assign(mix(c, c.mul(c).mul(float(3).sub(c.mul(2))), float(0.1).mul(grade)));
    c.mulAssign(mix(vec3(0.96, 0.99, 1.04), vec3(1.03, 1.0, 0.95), smoothstep(0.15, 0.85, l)));
    const d = screenUV.sub(0.5).mul(vec2(1, 0.8));
    c.mulAssign(float(1).sub(smoothstep(0.35, 0.8, length(d)).mul(0.22).mul(grade)));
    return vec4(c, 1);
  })();
  pipeline.outputNode = q.aa === 'fxaa' ? fxaa(shown) : shown;
  return {
    pipeline,
    grade,
    dispose() {
      for (const p of parts) p.dispose?.();
      pipeline.dispose();
    },
  };
}
