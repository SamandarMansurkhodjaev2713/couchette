import { tab } from '../state/store';

/**
 * Every entry of the history keeps its own place on the page. The browser alone is not enough: the page
 * grows while it is being built. The entry carries a name and the place lies under that name in the tab.
 * Safari forgets the name of an entry that somebody comes back to a second time, so the place lies under
 * the address as well.
 */
interface Entry {
  id?: string;
  y?: number;
}
const entry = (): Entry => (history.state as Entry | null) ?? {};
export const fresh = (): Entry => ({
  id: Math.random().toString(36).slice(2, 10),
  y: Math.round(scrollY),
});

/** Has somebody been at this entry before? Then the page has put itself back before it was seen. */
export const known =
  !!entry().id ||
  /back|reload/.test(
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
      ?.type ?? '',
  );

export const keep = (): void => {
  const y = Math.round(scrollY);
  const { id } = entry();
  if (id) tab(`y:${id}`, String(y));
  tab(`y:${location.pathname}`, String(y));
  try {
    if (!id || entry().y !== y) history.replaceState({ ...fresh(), ...(id ? { id } : {}) }, '');
  } catch {
    // too many entries in too short a time: the next pause writes it
  }
};

export function places(): void {
  if (!known) keep();
  let pause = 0;
  addEventListener(
    'scroll',
    () => {
      clearTimeout(pause);
      pause = window.setTimeout(keep, 120);
    },
    { passive: true },
  );
  // whoever leaves in the middle of a movement is remembered as well
  document.addEventListener('click', keep, true);
}

/** Safari puts the page where it likes once more after a step back; the last word is the reader's place. */
export function stand(y: number): void {
  let moved = false;
  for (const n of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const)
    addEventListener(n, () => (moved = true), { once: true, passive: true });
  for (const wait of [0, 60, 200])
    setTimeout(() => {
      if (!moved && Math.abs(scrollY - y) > 2) scrollTo({ top: y, behavior: 'instant' });
    }, wait);
}
