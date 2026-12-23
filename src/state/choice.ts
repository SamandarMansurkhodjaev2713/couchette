import type { Kind } from '../content/types';
import { firstNight, iso, onSale, parse } from './nights';
import { load, save } from './store';

/** What the traveller has decided so far; shared by the lit window, the ticket and the form. */
export interface Choice {
  kind: Kind;
  day: Date;
  name: string;
}
type Listener = (c: Readonly<Choice>) => void;

const isKind = (s: string | null): s is Kind => s === 'seat' || s === 'four' || s === 'two';
const listeners = new Set<Listener>();
const storedKind = load('kind');
const storedDay = parse(load('day') ?? '');
const state: Choice = {
  kind: isKind(storedKind) ? storedKind : 'four',
  day: storedDay && onSale(storedDay) ? storedDay : firstNight(),
  name: load('name') ?? '',
};

export const choice = (): Readonly<Choice> => state;
export function choose(next: Partial<Choice>): void {
  Object.assign(state, next);
  if (next.kind) save('kind', next.kind);
  if (next.day) save('day', iso(next.day));
  if (next.name !== undefined) save('name', next.name);
  listeners.forEach((f) => f(state));
}
export function watch(f: Listener): void {
  listeners.add(f);
  f(state);
}
export function fromAddress(): void {
  const q = new URLSearchParams(location.search);
  const kind = q.get('kind');
  const day = parse(q.get('night') ?? '');
  const name = q.get('name');
  choose({
    ...(isKind(kind) ? { kind } : {}),
    ...(day && onSale(day) ? { day } : {}),
    ...(name !== null ? { name: name.slice(0, 28) } : {}),
  });
}
