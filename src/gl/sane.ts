import { ShaderChunk } from 'three';

/**
 * The same guard as SANE in glsl.ts, for every material that three.js writes itself: whatever a surface
 * works out, only real light reaches the picture. Imported once, before anything is compiled.
 */
ShaderChunk.opaque_fragment += /* glsl */ `
if(any(equal(floatBitsToUint(gl_FragColor)&0x7f800000u,uvec4(0x7f800000u))))gl_FragColor=vec4(0.,0.,0.,1.);
gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,90.);`;
