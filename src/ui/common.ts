import { rails } from '../audio/rails';
import { choice, fromAddress, watch, type Choice } from '../state/choice';
import { euro, brief, free, price } from '../state/nights';
import { load, save } from '../state/store';
import { onTicket, ticket, type Ticket } from '../state/ticket';
import { $, $$, calm, copy, lang, onSpeak } from './dom';
import { languages } from './lang';
import { menu } from './menu';
import { places } from './place';

const DOOR = 420;
/** Shutting is quicker than opening: nobody waits for a door, and the page is asked for meanwhile. */
const SHUT = 240;

/** The compartment door slides across before the browser leaves, and away again on the next page. */
function door(): void {
  const h = document.documentElement;
  const mark = (on: boolean): void => {
    try {
      if (on) sessionStorage.setItem('couchette:door', '1');
      else sessionStorage.removeItem('couchette:door');
    } catch {
      // without storage the next page simply opens without the door
    }
  };
  const open = (): void => {
    mark(false);
    h.classList.remove('door-closing');
    if (!h.classList.contains('door-shut')) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        h.classList.add('door-opening');
        h.classList.remove('door-shut');
        setTimeout(() => h.classList.remove('door-opening'), DOOR + 80);
      }),
    );
  };
  open();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) open();
  });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest('a');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target)
      return;
    const to = new URL(a.href, location.href);
    if (to.origin !== location.origin) return;
    if (to.pathname === location.pathname && (to.hash || to.search === location.search)) {
      if (to.hash) return;
      // the page somebody is on already: no journey through the door, only back to its beginning
      e.preventDefault();
      a.animate([{ translate: '0' }, { translate: '0 6px' }, { translate: '0' }], 240);
      dispatchEvent(new Event('start'));
      if (h.dataset.page !== 'home')
        scrollTo({
          top: 0,
          behavior: calm.matches || scrollY > innerHeight * 2 ? 'instant' : 'smooth',
        });
      return;
    }
    if (calm.matches) return;
    e.preventDefault();
    mark(true);
    h.classList.add('door-closing');
    rails.door();
    setTimeout(() => location.assign(to), SHUT);
  });
  // the hand is on the link: the page behind the door is fetched before the finger comes up
  const asked = new Set<string>();
  const ask = (e: Event): void => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
    if (!a || a.origin !== location.origin || a.pathname === location.pathname) return;
    const to = a.href.replace(/#.*/, '');
    if (asked.has(to)) return;
    asked.add(to);
    void fetch(to).catch(() => asked.delete(to));
  };
  document.addEventListener('pointerdown', ask, { passive: true });
  document.addEventListener('pointerover', ask, { passive: true });
}

/** The switch hangs in the header; on a phone it lives in the timetable, so there are two of them. */
function sound(): void {
  const all = $$('[data-sound]');
  let on = load('sound') === '1';
  const write = (): void =>
    all.forEach((x) => {
      x.setAttribute('aria-pressed', String(on));
      x.textContent = (on ? x.dataset.on : x.dataset.off) ?? '';
    });
  onSpeak(write);
  if (on) {
    // asked for last time; a browser lets it begin only with the first touch of this visit
    write();
    const wake = (e: Event): void => {
      removeEventListener('pointerup', wake);
      removeEventListener('keydown', wake);
      if (on && !(e.target as Element).closest?.('[data-sound]')) void rails.start();
    };
    addEventListener('pointerup', wake);
    addEventListener('keydown', wake);
  }
  all.forEach((b) =>
    b.addEventListener('click', () => {
      on = !on;
      save('sound', on ? '1' : '0');
      write();
      if (on) void rails.start().then(() => rails.click());
      else rails.stop();
    }),
  );
}

function sill(): void {
  const t = document.querySelector<HTMLElement>('[data-ticket]');
  if (!t) return;
  const write = (c: Readonly<Choice>): void => {
    const m = ticket();
    if (m) {
      $('[data-ticket-name]', t).textContent = copy.mine.cta;
      $('[data-ticket-kind]', t).textContent = place(m);
      $('[data-ticket-price]', t).textContent = brief(m.day, lang, false);
      return;
    }
    $('[data-ticket-name]', t).textContent = c.name.trim() || copy.ticket.cta;
    const k = copy.kinds[c.kind];
    $('[data-ticket-kind]', t).textContent = k.short ?? k.name;
    $('[data-ticket-price]', t).textContent =
      `${brief(c.day, lang, false)}, ${free(c.day, c.kind) ? euro(price(c.day, c.kind), lang) : copy.pass.full}`;
  };
  watch(write);
  onSpeak(() => write(choice()));
  onTicket(() => write(choice()));
}

/** Everything that used to sell the ticket now shows it: the board, the timetable, every punch. */
function owned(): void {
  const write = (): void => {
    const m = ticket();
    document.documentElement.classList.toggle('booked', !!m);
    const card = document.querySelector<HTMLElement>('[data-berth]');
    if (card) card.hidden = !m;
    $('.leaf-booking b').textContent = m ? copy.mine.cta : (copy.menu.items[4]?.[1] ?? '');
    $('.leaf-booking .leaf-front > span').textContent = m
      ? `${brief(m.day, lang, false)}, ${place(m)}`
      : (copy.menu.items[4]?.[2] ?? '');
    $$('[data-book]').forEach((b) => {
      const same = m && (!b.dataset.book || b.dataset.book === m.kind);
      $('span', b).textContent = same
        ? copy.mine.show
        : b.dataset.book
          ? copy.compartments.choose
          : copy.sea.go;
    });
    const line = document.querySelector<HTMLElement>('[data-own]');
    if (line) line.hidden = !m;
    if (!m || !card || !line) return;
    $('b', card).textContent = m.name;
    const berths = copy.kinds[m.kind].berths;
    $('span', card).textContent = line.textContent = [
      copy.booking.done.wagon,
      m.kind === 'two'
        ? (copy.kinds.two.short ?? '')
        : m.berths.map((i) => (berths[i] ?? '').toLowerCase()).join(', '),
      brief(m.day, lang, false),
    ].join(', ');
  };
  write();
  onSpeak(write);
  onTicket(write);
}
/** One berth by its own name, a party by the kind of place. */
function place(m: Readonly<Ticket>): string {
  const k = copy.kinds[m.kind];
  if (m.kind === 'two') return k.short ?? k.name;
  if (m.berths.length > 1) return `${k.name} × ${m.berths.length}`;
  return m.kind === 'seat'
    ? `${k.name} ${(m.berths[0] ?? 0) + 1}`
    : (k.berths[m.berths[0] ?? 0] ?? '');
}

/** The pliers close: the hole stays open long enough to be seen, and the disc falls out of the paper. */
function strike(e: HTMLElement): void {
  const paper = e.querySelector<HTMLElement>('.ticket-paper') ?? e;
  const b = paper.getBoundingClientRect();
  const x = b.right - (paper === e ? 28 : 26);
  const high = getComputedStyle(e).getPropertyValue('--hole-y');
  const y = b.top + (paper === e || high.includes('%') ? b.height / 2 : parseFloat(high));
  e.classList.add('struck');
  setTimeout(() => e.classList.remove('struck'), 220);
  rails.punch();
  if (calm.matches) return;
  const disc = document.createElement('i');
  disc.className = 'chad';
  disc.style.background = getComputedStyle(paper).backgroundColor;
  disc.style.left = `${x}px`;
  disc.style.top = `${y}px`;
  document.body.append(disc);
  const drift = (Math.random() - 0.5) * 46;
  // free fall, seen edge on every half turn: 1.1 m/s² on this scale, because paper floats
  const steps = [...Array(9).keys()].map((i) => {
    const t = i / 8;
    return {
      transform: `translate(${(drift * t).toFixed(1)}px,${(230 * t * t - 34 * t).toFixed(1)}px) rotate(${(drift * 4 * t).toFixed(0)}deg) scaleY(${Math.cos(t * 9).toFixed(2)})`,
      opacity: i === 8 ? 0 : 1,
    };
  });
  disc.animate(steps, { duration: 720 }).finished.then(
    () => disc.remove(),
    () => disc.remove(),
  );
}

export function common(): void {
  fromAddress();
  places();
  door();
  menu();
  sound();
  sill();
  owned();
  languages();
  const paper = (e: Event): HTMLElement | null =>
    (e.target as Element).closest<HTMLElement>('.punch:not(:disabled), .ticket');
  document.addEventListener('pointerdown', (e) => {
    const p = paper(e);
    if (p && !e.button) strike(p);
  });
  // a key has no pointer to follow, the click it makes says so
  document.addEventListener('click', (e) => {
    const p = paper(e);
    if (p && !e.detail) strike(p);
  });
}
