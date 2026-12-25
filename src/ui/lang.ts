import { rails } from '../audio/rails';
import type { Lang, PageId } from '../content/types';
import { PATHS, render } from '../pages/html';
import { save } from '../state/store';
import { ROOT, settle } from './address';
import { $, $$, calm, lang, speak, hold } from './dom';
import { Board } from './flap';
import { fresh, keep, stand } from './place';

const TEXTS = [
  'aria-label',
  'alt',
  'lang',
  'hreflang',
  'data-lang',
  'data-on',
  'data-off',
  'action',
];

/** Same markup in both languages, so the two trees are walked side by side and only words change hands. */
function translate(now: Element, next: Element): void {
  for (const a of [...TEXTS, 'href']) {
    const v = next.getAttribute(a);
    if (v !== null && v !== now.getAttribute(a)) now.setAttribute(a, v);
  }
  // a live piece belongs to the script that drew it; that script is told to draw it again
  if (now.hasAttribute('data-live')) return;
  const [a, b] = [[...now.childNodes], [...next.childNodes]];
  if (a.length !== b.length) {
    now.replaceChildren(...b.map((n) => document.importNode(n, true)));
    return;
  }
  a.forEach((n, i) => {
    const m = b[i];
    if (n instanceof Element && m instanceof Element) translate(n, m);
    else if (m && n.nodeValue !== m.nodeValue) n.nodeValue = m.nodeValue;
  });
}

const page = (): PageId => (document.documentElement.dataset.page ?? 'home') as PageId;
/** This page in one of the two languages. */
const address = (l: Lang): string => `${ROOT}${l === 'ru' ? 'ru/' : ''}${PATHS[page()]}`;
const here = (): Lang =>
  location.pathname.slice(new URL(ROOT).pathname.length).startsWith('ru/') ? 'ru' : 'en';
let board: Board | null = null;

const letters = (): Promise<unknown> =>
  document.fonts.load('860 40px Overpass', 'ЖRя').catch(() => undefined);

/** The page in the other language, made while the hand is still on its way to the button. */
const pages = new Map<Lang, Document>();
function prepare(to: Lang): Document {
  let d = pages.get(to);
  if (!d) {
    d = new DOMParser().parseFromString(render(page(), to), 'text/html');
    settle(d, address(to));
    pages.set(to, d);
  }
  return d;
}

/** Turns every word on the page over, in place: the train keeps rolling, the form keeps its entries. */
export function turn(to: Lang, push: boolean): void {
  // pressed twice, turned once
  if (to === lang) return;
  board?.finish();
  hold(1100);
  const h = document.documentElement;
  const next = prepare(to);
  const focus = document.activeElement;
  board = new Board();
  $('link[rel=icon]').setAttribute('href', `${ROOT}icon.svg`);
  if (push) {
    // the first turn is always one of these, so by the time somebody goes back nothing is relative
    settle(document, document.baseURI);
    keep();
    history.pushState(fresh(), '', address(to) + location.search + location.hash);
    // every new entry begins by leaving the place to the browser
    history.scrollRestoration = 'manual';
  }
  h.lang = next.documentElement.lang;
  document.title = next.title;
  for (const s of [
    'meta[name=description]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
  ])
    $(s).setAttribute('content', $(s, next).getAttribute('content') ?? '');
  $$('link[rel=alternate],link[rel=canonical]').forEach((l, i) => {
    const m = $$('link[rel=alternate],link[rel=canonical]', next)[i];
    if (m) l.setAttribute('href', m.getAttribute('href') ?? '');
  });
  translate(document.body, next.body);
  speak(to);
  save('lang', to);
  if (focus instanceof HTMLElement && document.activeElement !== focus)
    focus.focus({ preventScroll: true });
  $('[data-spoken]').textContent = to === 'ru' ? 'Страница на русском' : 'The page is in English';
  h.classList.add('turning');
  rails.flaps();
  void board.play().then(() => h.classList.remove('turning'));
}

export function languages(): void {
  // a lost page has no address in the other language to stay on: there the link is just a link
  if (page() === 'missing') return;
  const warm = (): void => void letters();
  const near = (): void => {
    warm();
    prepare(lang === 'ru' ? 'en' : 'ru');
  };
  const links = $$<HTMLAnchorElement>('[data-lang]');
  (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 900)))(() =>
    setTimeout(warm, 1200),
  );
  links.forEach((a) => {
    a.addEventListener('pointerenter', near);
    a.addEventListener('focus', near);
    a.addEventListener('click', (e) => {
      // the second half of a double press would only turn everything back
      if (e.detail > 1) return e.preventDefault();
      const to: Lang = a.dataset.lang === 'ru' ? 'ru' : 'en';
      save('lang', to);
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      // Safari leaves a clicked link without focus, and the next Tab would start from the top of the page
      a.focus({ preventScroll: true });
      const href = a.href;
      // the other alphabet has to be here first, or the flaps would fall onto fallback letters
      void Promise.race([letters(), new Promise((ok) => setTimeout(ok, 500))])
        .then(() => turn(to, true))
        .catch(() => location.assign(href));
    });
  });
  window.addEventListener('popstate', () => {
    history.scrollRestoration = 'manual';
    if (here() === lang) return;
    stand(scrollY);
    turn(here(), false);
  });
  const hush = (): void => board?.finish();
  addEventListener('wheel', hush, { passive: true });
  addEventListener('touchmove', hush, { passive: true });
  addEventListener('resize', hush);
  calm.addEventListener('change', hush);
}
