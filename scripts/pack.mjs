// Turns what Blender leaves in .work into what the page downloads. Run after any art/*.py.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const W = '.work/';
mkdirSync('public/models', { recursive: true });
mkdirSync('public/textures', { recursive: true });
const report = (f) => console.log(f, Math.round(statSync(f).size / 1024) + ' KB');

// Float UVs, because no texture transform survives on our own materials; everything else quantised.
const glb = (from, to, simplify, far) => {
  if (!existsSync(W + from)) return console.log('skip', from);
  const out = `public/models/${to}`;
  const args = [
    '-i',
    W + from,
    '-o',
    out,
    '-cc',
    '-kn',
    '-km',
    '-kv',
    '-vtf',
    '-vp',
    '16',
    '-vn',
    '10',
  ];
  if (simplify) args.push('-si', String(simplify), '-slb');
  // only ever seen from forty metres: three millimetres are fine enough, and nothing on it has a picture
  if (far) {
    args[args.indexOf('-vp') + 1] = '13';
    args[args.indexOf('-vn') + 1] = '8';
    args.splice(args.indexOf('-kv'), 2);
    args.push('-se', '0.0008');
  }
  execFileSync('node_modules/.bin/gltfpack', args, { stdio: 'inherit' });
  report(out);
};
glb('interior-wide.glb', 'room-wide.glb');
glb('interior-tall.glb', 'room-tall.glb');
glb('train.glb', 'train.glb', 0.6, true);
glb('twin.glb', 'twin.glb', 0.5);

const webp = async (from, to, width, opt) => {
  if (!existsSync(W + from)) return console.log('skip', from);
  const out = `public/textures/${to}`;
  await sharp(W + from)
    .resize(width, null, { withoutEnlargement: true })
    .webp(opt)
    .toFile(out);
  report(out);
};
// Three grey bakes side by side in one picture: chroma subsampling would smear them if they were RGB.
const bakes = async (name, size) => {
  for (const part of ['room', 'curtain', 'bed']) {
    const files = ['sky', 'lamp', 'ao'].map((k) => `${W}${name}-${part}-${k}.png`);
    if (!files.every(existsSync)) return console.log('skip', name);
    const s = Math.round(part === 'room' ? size : part === 'bed' ? size * 0.66 : 384);
    const tiles = await Promise.all(
      files.map((f) => sharp(f).resize(s, s).toColourspace('b-w').toBuffer()),
    );
    const out = `public/textures/${name}-${part}.webp`;
    await sharp({ create: { width: s * 3, height: s, channels: 3, background: '#000' } })
      .composite(tiles.map((input, i) => ({ input, left: i * s, top: 0 })))
      .webp({ quality: 84 })
      .toFile(out);
    report(out);
  }
};
await bakes('wide', 1536);
await bakes('tall', 1024);
await webp('twin-lm.png', 'twin.webp', 1536, { quality: 82 });
await webp('sprites.png', 'passing.webp', 3072, { quality: 80, alphaQuality: 88 });
await webp('sprites.png', 'passing-s.webp', 1536, { quality: 76, alphaQuality: 84 });
await webp('sprites-lit.png', 'passing-lit.webp', 1536, { quality: 60 });
// shape of the same sprites: normal to the right and up, depth in blue
await webp('sprites-relief.png', 'passing-form.webp', 2048, { quality: 80 });
await webp('sprites-relief.png', 'passing-form-s.webp', 1024, { quality: 74 });
for (const k of ['seat', 'four', 'two'])
  await webp(`room-${k}.png`, `room-${k}.webp`, 1440, { quality: 80 });
