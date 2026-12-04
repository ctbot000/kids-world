/*! jsdiff 9.0.0 | BSD-3-Clause License | https://github.com/kpdecker/jsdiff */
export default function(t,n,r){let e=!0,f=!1,u=!1,i=1;return function o(){if(e&&!u){if(f?i++:e=!1,t+i<=r)return t+i;u=!0}if(!f)return u||(e=!0),n<=t-i?t-i++:(f=!0,o())}}
