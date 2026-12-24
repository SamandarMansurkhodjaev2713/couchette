import { rails } from '../audio/rails';
import type { Lang, PageId } from '../content/types';
import { PATHS, render } from '../pages/html';
import { save } from '../state/store';
import { $, $$, calm, lang, speak, hold } from './dom';
import { Board } from './flap';
import { fresh, keep } from './place';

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
const here = (): Lang => {
  const root = new URL(document.documentElement.dataset.root ?? './', document.baseURI).pathname;
  return location.pathname.slice(root.length).startsWith('ru/') ? 'ru' : 'en';
};
let board: Board | null = null;

const letters = (): Promise<unknown> =>
  document.fonts.load('860 40px Overpass', 'ЖRя').catch(() => undefined);

/** The page in the other language, made while the hand is still on its way to the button. */
const pages = new Map<Lang, Document>();
function prepare(to: Lang): Document {
  let d = pages.get(to);
  if (!d) {
    d = new DOMParser().parseFromString(render(page(), to), 'text/html');
    pages.set(to, d);
  }
  return d;
}

/** Turns every word on the page over, in place: the train keeps rolling, the form keeps its entries. */
export function turn(to: Lang, push: boolean): void {
  board?.finish();
  hold(1100);
  const h = document.documentElement;
  const next = prepare(to);
  const focus = document.activeElement;
  board = new Board();
  // pictures that have not been fetched yet must keep pointing at the same file from the new address
  $$<HTMLImageElement>('img').forEach((i) => {
    if (!i.complete || !i.naturalWidth)
      i.src = new URL(i.getAttribute('src') ?? '', document.baseURI).href;
  });
  $$<HTMLSourceElement>('source').forEach(
    (s) => (s.srcset = new URL(s.srcset, document.baseURI).href),
  );
  const root = new URL(h.dataset.root ?? './', document.baseURI).href;
  $('link[rel=icon]').setAttribute('href', `${root}icon.svg`);
  if (push) keep();
  if (push)
    history.pushState(
      fresh(),
      '',
      `${root}${to === 'ru' ? 'ru/' : ''}${PATHS[page()]}${location.search}${location.hash}`,
    );
  h.lang = next.documentElement.lang;
  h.dataset.root = next.documentElement.dataset.root ?? './';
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
    if (here() !== lang) turn(here(), false);
  });
  const hush = (): void => board?.finish();
  addEventListener('wheel', hush, { passive: true });
  addEventListener('touchmove', hush, { passive: true });
  addEventListener('resize', hush);
  calm.addEventListener('change', hush);
}
