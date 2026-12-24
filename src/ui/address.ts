import { $$ } from './dom';

/** Where the site begins. Worked out once, while the address is still the one the page was served from. */
const html = document.documentElement;
export const ROOT = new URL(html.dataset.root ?? './', document.baseURI).href;
html.dataset.root = ROOT;

const NAMES = ['href', 'src', 'srcset', 'action'];
/**
 * Writes every address out in full. The language changes the address of the page itself, and whatever was
 * written relative to it would then lead somewhere else, even out of the site.
 */
export function settle(page: Document, at: string): void {
  for (const e of $$(NAMES.map((n) => `body [${n}]`).join(), page))
    for (const n of NAMES) {
      const to = e.getAttribute(n);
      if (to && !/^(#|data:|mailto:)/.test(to)) e.setAttribute(n, new URL(to, at).href);
    }
}
