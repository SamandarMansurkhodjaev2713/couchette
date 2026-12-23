import {
  NoColorSpace,
  RedFormat,
  SRGBColorSpace,
  TextureLoader,
  type Group,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** The site lives in a subfolder on static hosting, so every page says where its root is. */
export const root = (): string => document.documentElement.dataset.root ?? './';

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const pics = new TextureLoader();

export const model = async (name: string): Promise<Group> =>
  (await gltf.loadAsync(`${root()}models/${name}.glb`)).scene;

export async function picture(name: string, colour: boolean, flip = false): Promise<Texture> {
  const t = await pics.loadAsync(`${root()}textures/${name}.webp`);
  t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  // light maps are grey: one byte per texel instead of four
  if (!colour) t.format = RedFormat;
  t.flipY = flip;
  t.anisotropy = 4;
  return t;
}
