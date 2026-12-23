import type { Kind, Lang } from '../content/types';

/** The timetable sells 120 nights ahead; which berths are gone is a stable hash of the date. */
export const PRICE: Record<Kind, number> = { seat: 49, four: 89, two: 189 };
export const PLACES: Record<Kind, number> = { seat: 6, four: 4, two: 2 };
export const KINDS: Kind[] = ['seat', 'four', 'two'];
export const HORIZON = 120;

export const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plus = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const today = (): Date => plus(new Date(), 0);
export const parse = (s: string): Date | null => {
  if (!/^\d{4}-\d\d-\d\d$/.test(s)) return null;
  const d = new Date(`${s}T00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const onSale = (d: Date): boolean => d >= today() && d <= plus(today(), HORIZON);

const hash = (s: string): number => {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
};
const BUSY = [0.32, 0.3, 0.34, 0.36, 0.55, 0.8, 0.62];

export function taken(d: Date, k: Kind): number[] {
  const busy = BUSY[d.getDay()] ?? 0.4;
  const all = [...Array(PLACES[k]).keys()];
  // a sleeper is sold whole, so it is either free or gone
  if (k === 'two') return hash(iso(d) + k) < busy * 0.79 ? all : [];
  return all.filter((j) => hash(iso(d) + k + j) < busy);
}
export const free = (d: Date, k: Kind): number => PLACES[k] - taken(d, k).length;

export function price(d: Date, k: Kind): number {
  const w = d.getDay();
  const weekend = w === 5 || w === 6 ? 1.24 : w === 0 ? 1.12 : 1;
  return Math.round(PRICE[k] * Math.max(1, weekend * (1 + 0.16 * hash(iso(d))) - 0.08));
}

/** Nearest night, either side, with room for the whole party. */
export function nearest(d: Date, k: Kind, need: number): { day: Date; free: number } | null {
  for (let i = 1; i < 40; i++)
    for (const s of [1, -1]) {
      const day = plus(d, i * s);
      if (onSale(day) && free(day, k) >= need) return { day, free: free(day, k) };
    }
  return null;
}

/** A night to start from: about two weeks ahead, with a choice of berths. */
export function firstNight(): Date {
  for (let i = 1; i < 50; i++) {
    const d = plus(today(), i);
    if (free(d, 'four') > 1 && free(d, 'two') === 2) return d;
  }
  return plus(today(), 17);
}

export const euro = (n: number, l: Lang): string => (l === 'ru' ? `${n}\u00a0€` : `€${n}`);
const LOCALE: Record<Lang, string> = { en: 'en-GB', ru: 'ru-RU' };
export const nice = (
  d: Date,
  l: Lang,
  o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' },
): string => d.toLocaleDateString(LOCALE[l], o).replace(/\.$/, '');
