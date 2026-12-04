/*! jsdiff 9.0.0 | BSD-3-Clause License | https://github.com/kpdecker/jsdiff */
import r from"./base.js";export const arrayDiff=new class extends r{tokenize(r){return r.slice()}join(r){return r}removeEmpty(r){return r}};export function diffArrays(r,e,t){return arrayDiff.diff(r,e,t)}
