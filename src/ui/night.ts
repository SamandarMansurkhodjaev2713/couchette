import { rails } from '../audio/rails';
import type { Kind } from '../content/types';
import type { Stage } from '../gl/stage';
import { choice, choose, watch } from '../state/choice';
import { euro, free, iso, KINDS, nice, plus, price, today } from '../state/nights';
import { once } from '../state/store';
import { $, $$, calm, clamp, copy, ease, lang } from './dom';

const MINUTES = [21 * 60 + 4, 22 * 60 + 30, 24 * 60 + 15, 27 * 60, 29 * 60 + 50, 31 * 60 + 12];

/** Scroll turns into time: whole numbers are stops, the way between two stops takes one screen. */
function reading(stops: HTMLElement[]): number {
  const h = innerHeight;
  const y = scrollY + h;
  let u = 0;
  for (let i = 1; i < stops.length; i++) {
    const top = stops[i]?.offsetTop ?? 0;
    u += clamp((y - top) / h);
  }
  return u;
}

function prices(): void {
  $('[data-nights]').innerHTML = [...Array(6).keys()]
    .map((i) => {
      const d = plus(today(), i + (new Date().getHours() >= 21 ? 1 : 0));
      const cells = KINDS.map((k) => {
        const open = free(d, k) > 0;
        return `<td class="${open ? '' : 'gone'}">${open ? euro(price(d, k), lang) : copy.pass.full}</td>`;
      }).join('');
      return `<tr><th scope="row"><a href="booking/?night=${iso(d)}">${nice(d, lang)}</a></th>${cells}</tr>`;
    })
    .join('');
}

const STILLS = ['valley', 'berth', 'twin', 'pass', 'dawn', 'sea'] as const;
const flat = (): boolean => document.documentElement.classList.contains('flat');
/** Without WebGL the same six pictures are frames taken from the scene itself. */
function still(i: number): void {
  const name = STILLS[i] ?? 'valley';
  const from = new URL(document.documentElement.dataset.root ?? './', document.baseURI);
  $<HTMLSourceElement>('.still source').srcset = new URL(`stills/${name}-tall.webp`, from).href;
  $<HTMLImageElement>('.still img').src = new URL(`stills/${name}.webp`, from).href;
}

export function night(): void {
  const stops = $$('.stop');
  const slips = stops.map((s) => $('.slip', s));
  const links = $$('[data-goto]');
  const line = $('.line');
  const clock = $('[data-clock]');
  const lampButton = $('[data-lamp]');
  const canvas = $<HTMLCanvasElement>('[data-stage]');
  let stage: Stage | null = null;
  let now = -1;
  let lampOn = false;
  prices();

  const jump = (i: number, focus: boolean): void => {
    const s = stops[i];
    if (!s) return;
    scrollTo({
      top: i === 0 ? 0 : s.offsetTop + Math.max(0, (s.offsetHeight - innerHeight) * 0.35),
      behavior: calm.matches ? 'instant' : 'smooth',
    });
    if (focus) {
      const h = $('h1,h2', s);
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  };
  links.forEach((a, i) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      history.replaceState(null, '', `#stop-${i}`);
      jump(i, true);
    }),
  );
  // Papers wait below the ledge while their stop is far away; a Tab into one brings the night to it.
  slips.forEach((s, i) =>
    s.addEventListener('focusin', () => {
      if (Math.abs(reading(stops) - i) > 0.2) jump(i, false);
    }),
  );

  const read = (): number => {
    const u = reading(stops);
    slips.forEach((s, i) => {
      const away = Math.abs(u - i);
      const k = 1 - ease(0.05, 0.36, away);
      s.style.setProperty('--k', k.toFixed(3));
      s.classList.toggle('away', k <= 0);
    });
    const at = Math.min(4, Math.floor(u));
    const m = Math.round(
      (MINUTES[at] ?? 0) + ((MINUTES[at + 1] ?? 0) - (MINUTES[at] ?? 0)) * (u - at),
    );
    clock.textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    line.style.setProperty('--u', u.toFixed(4));
    const j = Math.round(u);
    if (j !== now) {
      now = j;
      document.documentElement.dataset.stop = String(j);
      if (flat()) still(j);
      links.forEach((a, i) => {
        a.classList.toggle('past', i < j);
        if (i === j) a.setAttribute('aria-current', 'step');
        else a.removeAttribute('aria-current');
      });
    }
    return u;
  };

  const setLamp = (on: boolean): void => {
    lampOn = on;
    lampButton.setAttribute('aria-pressed', String(on));
    $('[data-lamp-text]').textContent = (on ? lampButton.dataset.on : lampButton.dataset.off) ?? '';
    if (stage) stage.lamp = on;
    rails.click();
    wake();
  };
  lampButton.addEventListener('click', () => setLamp(!lampOn));

  watch((c) => {
    $$<HTMLInputElement>('[name=pick]').forEach((r) => (r.checked = r.value === c.kind));
    $('[data-kind-line]').textContent = copy.kinds[c.kind].line;
    if (stage) stage.kind = c.kind;
  });
  $$<HTMLInputElement>('[name=pick]').forEach((r) =>
    r.addEventListener('change', () => {
      choose({ kind: r.value as Kind });
      $('[data-kind-status]').textContent = copy.pick.lit[choice().kind];
      rails.click();
      wake();
    }),
  );
  const who = $<HTMLInputElement>('#who');
  who.value = choice().name;
  who.addEventListener('input', () => choose({ name: who.value }));

  // one loop; it stops when the tab is hidden, the menu is open, or nothing on screen can change
  let raf = 0;
  let last = 0;
  let settled = 0;
  const tick = (t: number): void => {
    raf = 0;
    const dt = Math.min(0.1, (t - last) / 1000 || 0.016);
    last = t;
    const u = read();
    if (stage) {
      stage.target = u;
      stage.frame(dt);
      rails.set(stage.speed / 25, stage.closed, u > 4.3 && u < 4.65 ? 1 : 0);
      settled = calm.matches ? settled + 1 : 0;
      if (settled > 30) return;
      wake();
    }
  };
  const covered = (): boolean => $('.foot').getBoundingClientRect().top < 0;
  const wake = (): void => {
    if (!raf && !document.hidden && !$<HTMLDialogElement>('dialog.fold').open && !covered())
      raf = requestAnimationFrame(tick);
  };
  const nudge = (): void => {
    settled = 0;
    read();
    wake();
  };
  addEventListener('scroll', nudge, { passive: true });
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    wake();
  });
  $<HTMLDialogElement>('dialog.fold').addEventListener('close', nudge);
  read();
  const first = /^#stop-(\d)$/.exec(location.hash);
  if (first) requestAnimationFrame(() => jump(Number(first[1]), false));

  const hand = (e: PointerEvent): void => {
    if (!stage) return;
    const x = (e.clientX / innerWidth) * 2 - 1;
    const y = 1 - (e.clientY / innerHeight) * 2;
    if (e.pointerType === 'mouse') stage.point(x, y);
    const on = !(e.target as Element).closest('.slip, .ledge, .top') ? stage.touch(x, y) : null;
    if (on) stage.fog.wipe(on.u, on.v, e.pointerType === 'mouse' ? 0.055 : 0.13);
    else stage.fog.lift();
    nudge();
  };
  addEventListener('pointermove', hand, { passive: true });
  addEventListener('pointerdown', (e) => {
    stage?.skipIntro();
    stage?.fog.lift();
    hand(e);
  });
  // while the page scrolls under a thumb the browser cancels pointer events, touch events go on
  addEventListener(
    'touchmove',
    (e) => {
      const p = e.touches[0];
      if (!stage || !p || (e.target as Element).closest('.slip, .ledge, .top')) return;
      const on = stage.touch((p.clientX / innerWidth) * 2 - 1, 1 - (p.clientY / innerHeight) * 2);
      if (on) stage.fog.wipe(on.u, on.v, 0.13);
    },
    { passive: true },
  );
  addEventListener('touchend', () => stage?.fog.lift(), { passive: true });
  addEventListener('keydown', (e) => {
    stage?.skipIntro();
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.target as Element).matches('input,select,textarea')
    )
      return;
    if (e.code === 'KeyL') setLamp(!lampOn);
    if (e.code === 'KeyW') stage?.fog.clear();
  });
  addEventListener('wheel', () => stage?.skipIntro(), { passive: true });

  const giveUp = (): void => {
    document.documentElement.classList.add('flat');
    document.documentElement.classList.remove('live');
    still(Math.max(0, now));
  };
  const start = async (): Promise<void> => {
    const probe = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!probe) return giveUp();
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    const tall = innerWidth / innerHeight < 0.8;
    const few = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    const { Stage } = await import('../gl/stage');
    const fresh = once('intro') && !first && scrollY < 40;
    const s = new Stage({
      canvas,
      tall,
      few,
      still: calm.matches,
      intro: fresh && !calm.matches,
      onJoint: (k) => rails.joint(k),
    });
    s.lamp = lampOn;
    s.kind = choice().kind;
    const fit = (): void => {
      const b = canvas.parentElement?.getBoundingClientRect();
      if (b) s.resize(Math.max(1, b.width), Math.max(1, b.height));
      nudge();
    };
    fit();
    await s.loadFirst();
    stage = s;
    s.u = s.target = reading(stops);
    last = performance.now();
    wake();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.documentElement.classList.add('live')),
    );
    let w = innerWidth;
    addEventListener('resize', () => {
      // the address bar of a phone changes only the height; the scene is sized for the tallest state
      if (few && innerWidth === w) return;
      w = innerWidth;
      fit();
    });
    void s.rest.then(() => {
      document.documentElement.classList.add('whole');
      nudge();
    });
  };
  // three.js waits until the first picture and the text are on screen
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60));
  requestAnimationFrame(() => idle(() => void start().catch(giveUp)));
}
