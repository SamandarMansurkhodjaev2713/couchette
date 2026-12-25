import { rails } from '../audio/rails';
import { $, $$, calm, clamp, hold } from './dom';

/**
 * The timetable is one sheet with five creases, kept folded in the pocket by the door. A single
 * number, 0 folded and 1 open, places every leaf: each hinge opens in its turn and carries the rest
 * of the packet with it. A spring moves that number, so the hand may change its mind halfway.
 */
interface Leaf {
  el: HTMLElement;
  shade: HTMLElement;
  /** length across the crease */
  w: number;
  /** where the hinge lies when the sheet is flat */
  at: number;
  /** the blank side of the paper is up */
  over: boolean;
}

/** how far the eye is from the sheet, as in fold.css */
const EYE = 2200;
const smooth = (x: number): number => x * x * (3 - 2 * x);

export function menu(): void {
  const d = $<HTMLDialogElement>('dialog.fold');
  const opener = $('[data-menu]');
  const map = $('.fold-map', d);
  const train = $('.fold-train', d);
  const parts = [$('.fold-head', d), ...$$('.leaf', d)];
  const narrow = matchMedia('(max-width: 760px)');
  let leaves: Leaf[] = [];
  let p = 0;
  let v = 0;
  let want = 0;
  let eye = 0;
  let raf = 0;
  let last = 0;
  opener.setAttribute('role', 'button');
  opener.setAttribute('aria-expanded', 'false');

  /** Where a piece of the sheet lies on the whole sheet, whatever it is nested in. */
  const spot = (el: HTMLElement, side: 'offsetTop' | 'offsetLeft'): number => {
    let sum = 0;
    for (let e: HTMLElement | null = el; e && e !== map; e = e.offsetParent as HTMLElement | null)
      sum += e[side];
    return sum;
  };
  const measure = (): void => {
    const down = narrow.matches;
    // from the pocket outwards: to the left on a wide window, downwards on a phone
    const order = down ? parts : [parts[0] as HTMLElement, ...parts.slice(1).reverse()];
    leaves = order.map((el) => ({
      el,
      shade: $('.leaf-shade', el),
      w: down ? el.offsetHeight : el.offsetWidth,
      at: down ? spot(el, 'offsetTop') : spot(el, 'offsetLeft') + el.offsetWidth,
      over: false,
    }));
    parts.forEach((el) => el.classList.remove('over'));
    // the eye of the stylesheet's perspective, on the axis along which the sheet unfolds
    eye = down ? innerHeight * 0.3 : d.clientWidth * 0.7 - map.offsetLeft;
  };

  /** Which side is up is worked out here: Safari may paint the blank back over the words. */
  const turnOver = (l: Leaf, over: boolean): void => {
    if (over === l.over) return;
    l.over = over;
    l.el.classList.toggle('over', over);
  };

  const place = (): void => {
    const down = narrow.matches;
    const first = leaves[0];
    if (!first) return;
    if (p >= 0.9995 && want === 1) {
      for (const l of leaves) {
        l.el.style.transform = '';
        l.shade.style.opacity = '0';
        turnOver(l, false);
      }
      map.style.transform = '';
      return;
    }
    const pull = smooth(clamp(p / 0.24));
    const out = (pull - 1) * (down ? first.w + 20 : map.offsetHeight + 30);
    map.style.transform = `translateY(${out.toFixed(1)}px)`;
    let turn = 0;
    let along = first.at;
    let z = 0;
    leaves.forEach((l, i) => {
      if (i) {
        const open = smooth(clamp((p - 0.12 - (i - 1) * 0.115) / 0.42));
        turn += (i % 2 ? 1 : -1) * (1 - open) * 180;
      }
      const lift = z + i * 0.6 * (1 - p);
      const shift = (along - l.at).toFixed(2);
      l.el.style.transform = down
        ? `translate3d(0,${shift}px,${lift.toFixed(2)}px) rotateX(${turn.toFixed(2)}deg)`
        : `translate3d(${shift}px,0,${lift.toFixed(2)}px) rotateY(${turn.toFixed(2)}deg)`;
      const a = (turn * Math.PI) / 180;
      // paper turned away from the lamp goes dark, paper turned towards it catches a little
      turnOver(l, Math.sin(a) * (down ? along - eye : eye - along) + Math.cos(a) * (EYE - z) < 0);
      l.shade.style.opacity = (0.62 * Math.abs(Math.sin(a)) * (i % 2 ? 1 : 0.7)).toFixed(3);
      along += (down ? 1 : -1) * l.w * Math.cos(a);
      z += l.w * Math.sin(a);
    });
  };

  const tick = (t: number): void => {
    raf = 0;
    const dt = Math.min(0.25, (t - last) / 1000 || 0.016);
    last = t;
    const k = want ? 12.5 : 15;
    // short steps keep the spring honest, and the sheet on time even where frames come seldom
    const n = Math.max(2, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      v += ((want - p) * k * k - 2 * k * v) * (dt / n);
      p = clamp(p + v * (dt / n));
    }
    if (Math.abs(want - p) < 0.002 && Math.abs(v) < 0.05) {
      p = want;
      v = 0;
    }
    place();
    if (p !== want) raf = requestAnimationFrame(tick);
    else if (want) d.classList.add('flat-out');
    else {
      d.close();
      document.documentElement.classList.remove('folded');
    }
  };
  const go = (to: number): void => {
    want = to;
    hold(900);
    d.classList.remove('flat-out');
    d.classList.toggle('open', to === 1);
    opener.setAttribute('aria-expanded', String(to === 1));
    document.documentElement.classList.toggle('unfolded', to === 1);
    if (calm.matches) p = to;
    if (raf) return;
    last = performance.now();
    if (calm.matches) return tick(last);
    raf = requestAnimationFrame(tick);
  };

  const current = (): HTMLElement | null => d.querySelector<HTMLElement>('.leaf[aria-current]');
  /** The little train runs along the printed line to the stop you are looking at. */
  const drive = (to: HTMLElement | null, at = false): void => {
    train.hidden = !to;
    if (!to) return;
    train.style.transitionDuration = at ? '0s' : '';
    train.style.transform = narrow.matches
      ? `translateY(${spot(to, 'offsetTop') + to.offsetHeight / 2}px)`
      : `translateX(${spot(to, 'offsetLeft') + 26}px)`;
  };
  $$('.leaf', d).forEach((l) => {
    l.addEventListener('pointerenter', () => drive(l));
    l.addEventListener('focus', () => drive(l));
  });
  $('.fold-leaves', d).addEventListener('pointerleave', () => drive(current()));

  const show = (e: Event): void => {
    e.preventDefault();
    if (d.open) return go(1);
    d.showModal();
    // the night behind the sheet stands still, whatever the wheel does over it
    document.documentElement.classList.add('folded');
    measure();
    drive(current(), true);
    place();
    rails.paper();
    go(1);
  };
  opener.addEventListener('click', show);
  opener.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === ' ') show(e);
  });
  const close = (): void => {
    if (!d.open) return;
    if (want) rails.paper(false);
    go(0);
  };
  $('[data-menu-close]', d).addEventListener('click', () => (want ? close() : go(1)));
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target === map || e.target === map.parentElement) close();
  });
  addEventListener('start', close);
  // a browser may shut the sheet by itself; the page under it must never stay locked
  d.addEventListener('close', () => {
    if (!want) return;
    [want, p, v] = [0, 0, 0];
    opener.setAttribute('aria-expanded', 'false');
    d.classList.remove('open', 'flat-out');
    document.documentElement.classList.remove('folded', 'unfolded');
  });
  // On a phone the sheet goes back up with the finger: it is held by the same number the spring moves.
  let [x0, y0, p0] = [0, 0, 1];
  let pulled = false;
  d.addEventListener(
    'touchstart',
    (e) => {
      const f = e.touches[0];
      if (f) [x0, y0, p0, pulled] = [f.clientX, f.clientY, p, false];
    },
    { passive: true },
  );
  d.addEventListener(
    'touchmove',
    (e) => {
      const f = e.touches[0];
      if (!f || !narrow.matches) return;
      const dy = f.clientY - y0;
      if (!pulled) {
        const end = d.scrollTop + d.clientHeight >= d.scrollHeight - 2;
        if (dy > -10 || Math.abs(f.clientX - x0) * 1.3 > -dy || !end) return;
        pulled = true;
        cancelAnimationFrame(raf);
        raf = 0;
        d.classList.remove('flat-out');
      }
      e.preventDefault();
      p = clamp(p0 + (dy + 10) / (innerHeight * 0.9), 0, 0.999);
      v = 0;
      place();
    },
    { passive: false },
  );
  d.addEventListener('touchend', () => {
    if (!pulled) return;
    pulled = false;
    if (p < 0.8) close();
    else go(1);
  });
  new ResizeObserver(() => {
    if (!d.open) return;
    measure();
    place();
    drive(current(), true);
  }).observe(map);
}
