// The Lost Kingdom's sky (render/vista/): a physical sky (three.js's
// SkyMesh: the sunlight scattered by the air, blue overhead, gold and red
// round a low sun, with its own drifting clouds), stars and the moon by
// night, and a second copy of it, without the sun's disc, that the island
// is lit by (the renderer makes its light from it now and then: host.js).
import * as THREE from '../../../vendor/three.webgpu.js';
import { SkyMesh } from '../../../vendor/three-gpu-addons/objects/SkyMesh.js';
import { cameraPosition, dot, float, floor, fract, Fn, max, normalize, positionWorld, pow, sin, smoothstep, time, uniform, vec3, vec4 } from '../../../vendor/three.tsl.js';

// A sky as this island has it, with its own clouds.
function makeSky(look, gain, extra = null) {
  const sky = new SkyMesh();
  sky.turbidity.value = look.turbidity;
  sky.rayleigh.value = look.rayleigh;
  sky.mieCoefficient.value = 0.005;
  sky.mieDirectionalG.value = 0.8;
  sky.cloudCoverage.value = look.clouds;
  sky.cloudDensity.value = 0.45;
  sky.cloudScale.value = 0.00022;
  sky.cloudSpeed.value = 0.00002;
  sky.cloudElevation.value = 0.55;
  sky.scale.setScalar(1000);
  sky.frustumCulled = false;
  const base = sky.material.colorNode;
  sky.material.colorNode = Fn(() => {
    const c = base.rgb.mul(gain).toVar();
    if (extra) c.addAssign(extra());
    return vec4(c, 1);
  })();
  return sky;
}

export class VistaSky {
  constructor(look) {
    this.look = look;
    // (The physical sky is far brighter than the game's lights: scaled to them.)
    this.gain = uniform(look.skyGain ?? 0.22);
    this.night = uniform(0);
    this.moonDir = uniform(new THREE.Vector3(0, 1, 0));
    // Stars, twinkling, and the moon with its glow, by night.
    const stars = () => {
      const dir = normalize(positionWorld.sub(cameraPosition));
      const cell = floor(dir.mul(180));
      const h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
      const twinkle = sin(time.mul(h.mul(3).add(1)).add(h.mul(40))).mul(0.35).add(0.65);
      const star = smoothstep(0.9965, 1, h).mul(twinkle).mul(smoothstep(-0.02, 0.15, dir.y)).mul(0.9);
      const m = dot(dir, this.moonDir);
      const moon = smoothstep(0.99955, 0.9997, m).mul(2.4);
      const glow = pow(max(m, 0), float(180)).mul(0.25).add(pow(max(m, 0), float(12)).mul(0.03));
      return vec3(star.add(moon)).add(vec3(0.6, 0.7, 1).mul(glow)).mul(this.night).add(vec3(0.004, 0.007, 0.016).mul(this.night));
    };
    this.mesh = makeSky(look, this.gain, stars);
    this.mesh.renderOrder = -10;
    // For the island's light: the same sky, without the sun's disc or stars.
    this.envSky = makeSky(look, this.gain);
    this.envSky.showSunDisc.value = 0;
    this.envScene = new THREE.Scene();
    this.envScene.add(this.envSky);
    this.sunDir = new THREE.Vector3(0, 1, 0);
  }

  // Each frame: the sun where the time of day has it (env from sky.js
  // environment), the clouds as the weather has them, round the camera.
  update(env, weather, camera) {
    const sun = env.sunDir;
    this.sunDir.copy(sun);
    const cover = weather === 'clear' || weather === 'rainbow' ? this.look.clouds : weather === 'cloudy' ? Math.min(0.95, this.look.clouds + 0.35) : 0.92;
    for (const s of [this.mesh, this.envSky]) {
      s.sunPosition.value.copy(sun).multiplyScalar(450000);
      s.cloudCoverage.value += (cover - s.cloudCoverage.value) * 0.02;
      s.turbidity.value = this.look.turbidity + (weather === 'clear' ? 0 : 4);
    }
    this.mesh.position.copy(camera.position);
    this.night.value = Math.max(0, Math.min(1, (0.12 - sun.y) / 0.25));
    this.moonDir.value.copy(env.moonDir ?? sun.clone().negate());
  }

  dispose() {
    for (const s of [this.mesh, this.envSky]) {
      s.geometry.dispose();
      s.material.dispose();
    }
  }
}

