// The worker the real sweets are baked in (oven.js): an order in, what comes
// of it out.
import { bake, memoryOf } from './recipes.js';

self.onmessage = ({ data: { kind, q, left, whole } }) => {
  const baked = bake(kind, q, left, whole);
  self.postMessage({ kind, q, ...baked }, memoryOf(baked));
};
