import { rails } from '../audio/rails';
import { choice, fromAddress, watch, type Choice } from '../state/choice';
import { euro, nice, price } from '../state/nights';
import { $, $$, calm, copy, lang, onSpeak } from './dom';
import { languages } from './lang';
import { menu } from './menu';

const DOOR = 420;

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
    if (
      to.origin !== location.origin ||
      (to.pathname === location.pathname && (to.hash || to.search === location.search))
    )
      return;
    if (calm.matches) return;
    e.preventDefault();
    mark(true);
    h.classList.add('door-closing');
    setTimeout(() => location.assign(to), DOOR);
  });
}

/** The switch hangs in the header; on a phone it lives in the timetable, so there are two of them. */
function sound(): void {
  const all = $$('[data-sound]');
  let on = false;
  const write = (): void =>
    all.forEach((x) => {
      x.setAttribute('aria-pressed', String(on));
      x.textContent = (on ? x.dataset.on : x.dataset.off) ?? '';
    });
  onSpeak(write);
  all.forEach((b) =>
    b.addEventListener('click', () => {
      on = !on;
      write();
      if (on) void rails.start();
      else rails.stop();
    }),
  );
}

function ticket(): void {
  const t = document.querySelector<HTMLElement>('[data-ticket]');
  if (!t) return;
  const write = (c: Readonly<Choice>): void => {
    $('[data-ticket-name]', t).textContent = c.name.trim() || copy.ticket.cta;
    $('[data-ticket-kind]', t).textContent = copy.kinds[c.kind].name;
    $('[data-ticket-price]', t).textContent =
      `${nice(c.day, lang, { day: 'numeric', month: 'short' })}, ${euro(price(c.day, c.kind), lang)}`;
  };
  watch(write);
  onSpeak(() => write(choice()));
}

/** The pliers close: the hole stays open long enough to be seen, and the disc falls out of the paper. */
function strike(e: HTMLElement): void {
  const paper = e.querySelector<HTMLElement>('.ticket-paper') ?? e;
  const b = paper.getBoundingClientRect();
  const x = b.right - (paper === e ? 28 : 26);
  const y = paper === e ? b.top + b.height / 2 : b.top + 26;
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
  door();
  menu();
  sound();
  ticket();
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
