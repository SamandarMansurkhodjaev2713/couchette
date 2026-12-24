/**
 * Sets a text the way a compositor would: no line ends on a short word, no price loses its currency.
 * A long word keeps the right to stand alone, or it would not fit on a phone.
 */
const set = (s: string): string =>
  s
    .replace(/ (?=(?:же|ли|бы)(?!\p{L}))/gu, '\u00a0')
    .replace(
      /(?<![\p{L}\p{N}])(?!(?:же|ли|бы) )([а-яё]{1,2}) (?=[\p{L}\p{N}«]{1,11}(?![\p{L}\p{N}]))/giu,
      '$1\u00a0',
    )
    .replace(/(\d) (?=(?:€|км|м|°)(?!\p{L}))/gu, '$1\u00a0')
    .replace(/(\d) (?=(?:дек|янв|фев|мар|апр|мая|июн|июл|авг|сен|окт|ноя)(?!\p{L}))/gu, '$1\u00a0');

export function tidy<T>(x: T): T {
  if (typeof x === 'string') return set(x) as T;
  if (Array.isArray(x)) return x.map((y) => tidy(y as unknown)) as T;
  if (x && typeof x === 'object')
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tidy(v as unknown)])) as T;
  return x;
}
