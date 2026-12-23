import { rails } from '../audio/rails';
import { fromAddress, watch } from '../state/choice';
import { euro, nice, price } from '../state/nights';
import { save } from '../state/store';
import { $, $$, calm, copy, lang } from './dom';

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

/** A paper timetable out of the seat pocket: it unfolds leaf by leaf and folds back the same way. */
function menu(): void {
  const d = $<HTMLDialogElement>('dialog.fold');
  const open = $('[data-menu]');
  open.setAttribute('role', 'button');
  const show = (e: Event): void => {
    e.preventDefault();
    if (d.open) return;
    d.showModal();
    requestAnimationFrame(() => d.classList.add('open'));
  };
  open.addEventListener('click', show);
  open.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === ' ') show(e);
  });
  const close = (): void => {
    d.classList.remove('open');
    setTimeout(() => d.close(), calm.matches ? 0 : 380);
  };
  $('[data-menu-close]', d).addEventListener('click', close);
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  d.addEventListener('click', (e) => {
    if (e.target === d) close();
  });
}

/** The switch hangs in the header; on a phone it lives in the timetable, so there are two of them. */
function sound(): void {
  const all = $$('[data-sound]');
  all.forEach((b) =>
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      all.forEach((x) => {
        x.setAttribute('aria-pressed', String(on));
        x.textContent = (on ? x.dataset.on : x.dataset.off) ?? '';
      });
      if (on) void rails.start();
      else rails.stop();
    }),
  );
}

function ticket(): void {
  const t = document.querySelector<HTMLElement>('[data-ticket]');
  if (!t) return;
  watch((c) => {
    $('[data-ticket-name]', t).textContent = c.name.trim() || copy.ticket.cta;
    $('[data-ticket-kind]', t).textContent = copy.kinds[c.kind].name;
    $('[data-ticket-price]', t).textContent =
      `${nice(c.day, lang, { day: 'numeric', month: 'short' })}, ${euro(price(c.day, c.kind), lang)}`;
  });
}

export function common(): void {
  fromAddress();
  door();
  menu();
  sound();
  ticket();
  $$<HTMLAnchorElement>('[data-lang]').forEach((a) =>
    a.addEventListener('click', () => save('lang', a.dataset.lang ?? 'en')),
  );
  document.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('.punch, .ticket')) rails.punch();
  });
}
