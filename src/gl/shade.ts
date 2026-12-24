import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  RedFormat,
  UnsignedShortType,
  WebGLRenderTarget,
  type DirectionalLight,
} from 'three';

/**
 * A shadow map that holds only what is read. Left alone, three.js gives every map a colour picture
 * nobody looks at and four bytes of depth; over the two hundred metres of our moonlight two bytes are
 * three millimetres. That is three bytes a texel instead of eight.
 */
export function slimShadow(light: DirectionalLight, w: number, h: number): void {
  const { shadow } = light;
  shadow.mapSize.set(w, h);
  const map = new WebGLRenderTarget(w, h, { format: RedFormat });
  const depth = new DepthTexture(w, h, UnsignedShortType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = depth.magFilter = LinearFilter;
  map.depthTexture = depth;
  shadow.map = map;
  shadow.camera.updateProjectionMatrix();
  // nothing that throws a shadow here ever moves, so the map is drawn once
  shadow.autoUpdate = false;
  shadow.needsUpdate = true;
}
