/*! jsdiff 9.0.0 | BSD-3-Clause License | https://github.com/kpdecker/jsdiff */
export function convertChangesToDMP(e){const t=[];let n,o;for(let r=0;r<e.length;r++)n=e[r],o=n.added?1:n.removed?-1:0,t.push([o,n.value]);return t}
