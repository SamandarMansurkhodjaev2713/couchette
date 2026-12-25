import type { Kind } from '../content/types';
import { iso, parse, PLACES, plus, today } from './nights';
import { load, save } from './store';

/** What has been bought. The site keeps it until the morning after, and stops selling it again. */
export interface Ticket {
  kind: Kind;
  day: Date;
  berths: number[];
  name: string;
  /** from Trieste to Zürich */
  back: boolean;
  people: number;
  /** what the kitchen has to know */
  food?: string;
}

function read(): Ticket | null {
  try {
    const t = JSON.parse(load('ticket') ?? 'null') as
      (Omit<Ticket, 'day'> & { day: string }) | null;
    const day = parse(t?.day ?? '');
    if (!t || !day || !(t.kind in PLACES) || plus(day, 1) < today()) return null;
    return { ...t, day, berths: t.berths.filter((b) => b < PLACES[t.kind]) };
  } catch {
    return null;
  }
}
let mine = read();
const heard = new Set<() => void>();

export const ticket = (): Readonly<Ticket> | null => mine;
export function keep(t: Ticket | null): void {
  mine = t;
  save('ticket', t ? JSON.stringify({ ...t, day: iso(t.day) }) : '');
  heard.forEach((f) => f());
}
export const onTicket = (f: () => void): void => void heard.add(f);
// a page that comes back from the browser's memory may still be selling what has been bought since
addEventListener('pageshow', (e) => {
  if (e.persisted && JSON.stringify(read()) !== JSON.stringify(mine)) location.reload();
});
