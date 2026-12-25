// How light falls on an island of blocks, in the shaders of all that is lit as
// the blocks are (terrain.js, and what is drawn on or among them): by how
// much of the sky and of the lamps reaches a place, and the haze far off.
// Blocks right in front of the camera dissolve: from none of a surface at the
// first distance (along the view) to all of it at the second. Half is gone
// halfway between, and a tap goes through from there in (see Renderer.seeThrough).
export const NEAR_FADE = [0.9, 2.6];

export const LIGHT_GLSL = /* glsl */ `
  uniform float uDaylight;
  uniform vec3 uSunColor;
  uniform vec3 uLampColor;
  uniform vec3 uAmbient;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uTime;
  float curve(float level) { return pow(0.8, (1.0 - level) * 15.0); }
  vec3 decode(vec3 c) { return pow(c, vec3(2.2)); }
  // sunlit: how much of the sun gets through (see SHADOW_FRAG).
  vec3 lightOf(float sky, float lamp, float sunlit) {
    vec3 sun = uSunColor * curve(sky) * uDaylight * sunlit;
    vec3 bulb = uLampColor * pow(curve(lamp), 1.25);
    return max(max(sun, bulb), uAmbient);
  }
  vec3 lightOf(float sky, float lamp) { return lightOf(sky, lamp, 1.0); }
  vec3 fogged(vec3 col, float depth) {
    return mix(col, uFogColor, smoothstep(uFogNear, uFogFar, depth));
  }
  // Blocks right in front of the camera dissolve in a fine pattern, so a
  // tree crown or a wall behind you never fills the whole screen.
  float bayer(vec2 p) {
    vec2 q = mod(floor(p), 4.0);
    float i = q.x + q.y * 4.0;
    float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    return (m[int(i)] + 0.5) / 16.0;
  }
  uniform float uNearFade;
  void nearFade(float depth) {
    if (uNearFade < 0.5) return;
    float keep = smoothstep(${NEAR_FADE[0].toFixed(2)}, ${NEAR_FADE[1].toFixed(2)}, depth);
    if (keep < 1.0 && bayer(gl_FragCoord.xy) > keep) discard;
  }
`;

// Snow lying on the island (Renderer.snow, 0 to 1): it settles first in
// patches on the tops of blocks out under the open sky, each patch at a
// moment of its own, until the tops are all white; then it piles up thicker
// and creeps down over their edges. Faces are told apart by the slope of
// the surface on screen, as the blocks' meshes carry no normals.
export const SNOW_GLSL = /* glsl */ `
  uniform float uSnow;
  float snowHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // How white this point is, from 0 to 1. sky: the sky light reaching it.
  float snowCover(vec3 world, float sky, bool buried) {
    if (uSnow <= 0.0) return 0.0;
    #ifdef FOLIAGE
      // A crown's own leaves keep some sky off its top; snow lands anyway.
      float open = smoothstep(0.3, 0.5, sky);
    #else
      float open = smoothstep(0.45, 0.7, sky);
    #endif
    if (open <= 0.0) return 0.0;
    vec3 n = normalize(cross(dFdx(world), dFdy(world)));
    // Each quarter of a block top whitens at a moment of its own, a block's
    // patches near one another; all of it by two-thirds of the way.
    float at = mix(snowHash(floor(world.xz * 4.0)), snowHash(floor(world.xz) + 17.0), 0.45) * 0.6;
    float top = smoothstep(at, at + 0.06, uSnow);
    if (n.y > 0.6) return top * open;
    if (n.y < -0.3) return 0.0;
    // Down the sides: a band from the top edge, with a wavy hem, as deep as
    // the snow is thick (a quarter of a block at most).
    float deep = max(0.0, uSnow - 0.6) * 0.6;
    float along = dot(world.xz, vec2(1.0)) * 6.0;
    float hem = deep * (0.75 + 0.25 * sin(along) + 0.15 * sin(along * 2.7 + 1.3));
    float side = step(1.0 - hem, fract(world.y - 0.001)) * step(0.01, deep);
    if (buried) side = smoothstep(0.65, 0.75, uSnow);
    return max(side, 0.0) * top * open;
  }
  vec3 snowy(vec3 col, vec3 light, float cover) {
    return mix(col, decode(vec3(0.94, 0.97, 1.0)) * light, cover);
  }
`;
