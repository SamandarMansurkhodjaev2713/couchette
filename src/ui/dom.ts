import { COPY } from '../pages/html';
import type { Copy, Lang } from '../content/types';

export const $ = <T extends Element = HTMLElement>(s: string, from: ParentNode = document): T => {
  const e = from.querySelector<T>(s);
  if (!e) throw new Error(`missing ${s}`);
  return e;
};
export const $$ = <T extends Element = HTMLElement>(
  s: string,
  from: ParentNode = document,
): T[] => [...from.querySelectorAll<T>(s)];

/** Both change in place when the board turns over; whoever draws words of its own listens to `onSpeak`. */
export let lang: Lang = document.documentElement.lang === 'ru' ? 'ru' : 'en';
export let copy: Copy = COPY[lang];
const heard = new Set<() => void>();
export const onSpeak = (f: () => void): void => void heard.add(f);
export function speak(to: Lang): void {
  lang = to;
  copy = COPY[to];
  heard.forEach((f) => f());
}
export const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const ease = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Is there a real graphics chip? Drawing this scene on the processor would freeze the page. */
export function chip(): boolean {
  const gl = document
    .createElement('canvas')
    .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

/** While paper unfolds or flaps fall, nobody else may take the graphics card. */
let taken = 0;
export const hold = (ms: number): void => void (taken = Math.max(taken, performance.now() + ms));
export const held = (): boolean => performance.now() < taken;
