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

export const lang: Lang = document.documentElement.lang === 'ru' ? 'ru' : 'en';
export const copy: Copy = COPY[lang];
export const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const ease = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
