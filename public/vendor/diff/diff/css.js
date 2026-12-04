/*! jsdiff 9.0.0 | BSD-3-Clause License | https://github.com/kpdecker/jsdiff */
import s from"./base.js";export const cssDiff=new class extends s{tokenize(s){return s.split(/([{}:;,]|\s+)/)}};export function diffCss(s,e,f){return cssDiff.diff(s,e,f)}
