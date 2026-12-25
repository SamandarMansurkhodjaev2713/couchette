import {
  ImageBitmapLoader,
  NoColorSpace,
  RedFormat,
  SRGBColorSpace,
  Texture,
  type Group,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** The site lives in a subfolder on static hosting, so every page says where its root is. */
export const root = (): string =>
  new URL(document.documentElement.dataset.root ?? './', document.baseURI).href;

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** The file is asked for at once and unpacked when there is time for it. */
export async function model(name: string, ready?: () => Promise<void>): Promise<Group> {
  const got = await fetch(`${root()}models/${name}.glb`);
  if (!got.ok) throw new Error(`${name}: ${got.status}`);
  const bytes = await got.arrayBuffer();
  await ready?.();
  return (await gltf.parseAsync(bytes, '')).scene;
}

/** Pictures are unpacked away from the main thread; the upload itself is then a plain copy. */
export async function picture(
  name: string,
  colour: boolean | 'raw',
  flip = false,
): Promise<Texture> {
  const loader = new ImageBitmapLoader();
  loader.setOptions({
    imageOrientation: flip ? 'flipY' : 'none',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const t = new Texture(await loader.loadAsync(`${root()}textures/${name}.webp`));
  t.colorSpace = colour === true ? SRGBColorSpace : NoColorSpace;
  // light maps are grey: one byte per texel instead of four
  if (!colour) t.format = RedFormat;
  t.flipY = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Once a picture is on the graphics chip its copy in memory is not needed any more. */
export function release(t: Texture): void {
  (t.image as ImageBitmap | undefined)?.close();
}
