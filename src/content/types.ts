export type Lang = 'en' | 'ru';
export type Kind = 'seat' | 'four' | 'two';
export type PageId = 'home' | 'compartments' | 'route' | 'dining' | 'booking' | 'missing';

export interface KindCopy {
  name: string;
  /** where a column is narrow */
  short?: string;
  from: string;
  line: string;
  alt: string;
  facts: [string, string][];
  berths: string[];
}

export interface Copy {
  htmlLang: string;
  titles: Record<PageId, string>;
  description: string;
  skip: string;
  brandLabel: string;
  menu: {
    open: string;
    close: string;
    title: string;
    note: string;
    items: [PageId, string, string][];
  };
  langSwitch: { label: string; short: string };
  sound: { on: string; off: string };
  lamp: { label: string; on: string; off: string };
  wipe: string;
  /** what the small enamel plate says to a mouse, to a finger, and about the lamp */
  advice: { hand: string; thumb: string; lamp: string };
  night: string;
  stops: [string, string][];
  ticket: { cta: string; from: string };
  /** what the site says once the ticket is bought; {name} and {day} are filled in */
  mine: {
    cta: string;
    show: string;
    yours: string;
    night: string;
    window: string;
    lamp: string;
    morning: string;
  };
  hero: { a: string; at: string; b: string; bt: string; line: string; vh: string };
  dinner: { title: string; dishes: string; body: string; link: string };
  pick: { title: string; body: string; legend: string; go: string; lit: Record<Kind, string> };
  pass: { title: string; caption: string; night: string; full: string; note: string };
  light: { title: string; body: string };
  sea: { title: string; label: string; go: string };
  foot: { line: string; week: string; rows: [string, string][]; mail: string; demo: string };
  kinds: Record<Kind, KindCopy>;
  compartments: { title: string; lead: string; choose: string };
  route: {
    title: string;
    lead: string;
    mapLabel: string;
    heights: [string, string, number][];
    facts: [string, string][];
  };
  dining: {
    title: string;
    lead: string;
    alt: string;
    blocks: { title: string; rows: [string, string][] }[];
    note: string;
  };
  booking: {
    title: string;
    demo: string;
    way: string;
    ways: [string, string];
    date: string;
    people: string;
    places: string;
    name: string;
    email: string;
    food: string;
    breakfast: string;
    included: string;
    notIncluded: string;
    total: string;
    pay: string;
    paying: string;
    taken: string;
    take: string;
    controls: string;
    decline: string;
    err: {
      date: string;
      places: string;
      name: string;
      email: string;
      mail: string;
      pay: string;
      two: string;
    };
    done: {
      title: string;
      note: string;
      valid: string;
      change: string;
      again: string;
      home: string;
      wagon: string;
      food: string;
    };
    nojs: string;
  };
  missing: { title: string; body: string; back: string };
}
