import { rails } from '../audio/rails';
import type { Kind } from '../content/types';
import type { Stage } from '../gl/stage';
import { choice, choose, watch } from '../state/choice';
import { brief, euro, free, iso, KINDS, plus, price, today } from '../state/nights';
import { once } from '../state/store';
import { chip, $, $$, calm, clamp, copy, lang, onSpeak, held } from './dom';

const MINUTES = [21 * 60 + 4, 22 * 60 + 30, 24 * 60 + 15, 27 * 60, 29 * 60 + 50, 31 * 60 + 12];

/** The page measured in screens: where every stop begins and where the footer covers the scene. */
interface Ruler {
  h: number;
  tops: number[];
  foot: number;
}
/** Scroll turns into time: whole numbers are stops, the way between two stops takes one screen. */
function reading({ h, tops }: Ruler): number {
  const y = scrollY + h;
  let u = 0;
  for (let i = 1; i < tops.length; i++) u += clamp((y - (tops[i] ?? 0)) / h);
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
      return `<tr><th scope="row"><a href="booking/?night=${iso(d)}">${brief(d, lang)}</a></th>${cells}</tr>`;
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
  const train = $('.line-way');
  const narrow = matchMedia('(max-width: 760px)');
  const clock = $('[data-clock]');
  const lampButton = $('[data-lamp]');
  let canvas = $<HTMLCanvasElement>('[data-stage]');
  let stage: Stage | null = null;
  let now = -1;
  let lampOn = false;
  prices();

  // the page is measured when it changes shape, never while it moves
  const rule: Ruler = { h: innerHeight, tops: [], foot: 0 };
  const foot = $('.foot');
  const measure = (): void => {
    rule.h = innerHeight;
    rule.tops = stops.map((s) => s.offsetTop);
    rule.foot = foot.offsetTop;
  };
  measure();

  const jump = (i: number, focus: boolean): void => {
    const s = stops[i];
    if (!s) return;
    scrollTo({
      top: i === 0 ? 0 : s.offsetTop + Math.max(0, (s.offsetHeight - innerHeight) * 0.42),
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
      if (s.classList.contains('away') || Math.abs(reading(rule) - i) > 0.2) jump(i, false);
    }),
  );

  // A paper is either on the ledge or behind it. It comes by itself once the night is near its stop and
  // the hand has slowed down, so wherever the scroll rests no paper is cut in half.
  const sill = $('.ledge');
  const up = slips.map((s) => !s.classList.contains('away'));
  let from = 0;
  let at0 = 0;
  let pace = 0;
  let again = 0;
  const papers = (u: number): void => {
    const t = performance.now();
    if (t > at0) pace = Math.abs(u - from) / Math.max(0.008, (t - at0) / 1000);
    [from, at0] = [u, t];
    slips.forEach((s, i) => {
      const off = Math.abs(u - i);
      // the steamed pane and the sea get the whole screen first, the paper comes with the next turn of
      // the wheel; with nothing moving there is nothing to wait for
      const early =
        (i === 1 || i === 5 || (i === 3 && narrow.matches)) &&
        u >= i - 0.36 &&
        u <= i &&
        !flat() &&
        !calm.matches &&
        scrollY < (rule.tops[i] ?? 0) + rule.h * 0.28;
      // the last page slides over the last paper, which goes down before it is cut in half
      const under = i === 5 && scrollY + rule.h * 0.8 > rule.foot;
      const on = !early && !under && (up[i] ? off < 0.36 : off < 0.3 && pace < 2.4);
      if (on === up[i]) return;
      up[i] = on;
      s.classList.toggle('away', !on);
      // the last paper has the button itself: the ticket leaves the sill
      if (i === 5) sill.classList.toggle('taken', on);
    });
    clearTimeout(again);
    if (pace > 0) again = window.setTimeout(() => papers(reading(rule)), 90);
  };
  let minute = -1;
  let shown = -1;
  const read = (): number => {
    const u = reading(rule);
    if (u === shown && u % 1) return u;
    shown = u;
    papers(u);
    const at = Math.min(4, Math.floor(u));
    const m = Math.round(
      (MINUTES[at] ?? 0) + ((MINUTES[at + 1] ?? 0) - (MINUTES[at] ?? 0)) * (u - at),
    );
    if (m !== minute) {
      minute = m;
      clock.textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }
    train.style.transform = `translateX(${(((u + (narrow.matches ? 0.5 : 0)) * 100) / 6).toFixed(2)}%)`;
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

  const lampText = (): void => {
    $('[data-lamp-text]').textContent =
      (lampOn ? lampButton.dataset.on : lampButton.dataset.off) ?? '';
  };
  const setLamp = (on: boolean): void => {
    lampOn = on;
    lampButton.setAttribute('aria-pressed', String(on));
    lampText();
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
  onSpeak(() => {
    if (stage) stage.word = copy.wipe;
    prices();
    lampText();
    $('[data-kind-line]').textContent = copy.kinds[choice().kind].line;
    $('[data-kind-status]').textContent = '';
  });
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
  const covered = (): boolean => rule.foot > 0 && scrollY > rule.foot;
  const fold = $<HTMLDialogElement>('dialog.fold');
  const wake = (): void => {
    if (!raf && !document.hidden && !fold.open && !covered()) raf = requestAnimationFrame(tick);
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
  fold.addEventListener('close', nudge);
  new ResizeObserver(() => {
    measure();
    shown = -1;
    nudge();
  }).observe(document.body);
  read();
  const first = /^#stop-(\d)$/.exec(location.hash);
  if (first) requestAnimationFrame(() => jump(Number(first[1]), false));

  // whoever is in a hurry before the scene is ready gets no arrival at all
  let hasty = false;
  const hurry = (): void => {
    hasty = true;
    stage?.skipIntro();
  };
  const hand = (e: PointerEvent): void => {
    if (!stage) return;
    const x = (e.clientX / innerWidth) * 2 - 1;
    const y = 1 - (e.clientY / innerHeight) * 2;
    if (e.pointerType === 'mouse') stage.point(x, y);
    const on = !(e.target as Element).closest('.slip, .ledge, .top') ? stage.touch(x, y) : null;
    if (on) stage.fog.wipe(on.u, on.v, e.pointerType === 'mouse' ? 0.075 : 0.17);
    else stage.fog.lift();
    nudge();
  };
  addEventListener('pointermove', hand, { passive: true });
  addEventListener('pointerdown', (e) => {
    hurry();
    stage?.fog.lift();
    hand(e);
  });
  addEventListener('touchend', () => stage?.fog.lift(), { passive: true });
  addEventListener('keydown', (e) => {
    hurry();
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.target as Element).matches('input,select,textarea')
    )
      return;
    if (e.code === 'KeyL') setLamp(!lampOn);
    if (e.code === 'KeyW') stage?.fog.sleeve();
  });
  addEventListener('wheel', hurry, { passive: true });

  const giveUp = (): void => {
    document.documentElement.classList.add('flat');
    document.documentElement.classList.remove('live', 'arriving');
    still(Math.max(0, now));
  };
  // The graphics card can be taken away at any moment: a sleeping laptop, a tab in the background of a
  // phone. The still frames step in at once and a new scene is built when somebody is looking again.
  let losses = 0;
  const lost = (s: Stage): void => {
    s.dispose();
    stage = null;
    const next = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(next);
    canvas = next;
    giveUp();
    if (++losses > 3) return;
    const again = (): void => {
      if (document.hidden) document.addEventListener('visibilitychange', again, { once: true });
      else setTimeout(() => void start().catch(giveUp), 700);
    };
    again();
  };
  const start = async (): Promise<void> => {
    if (!chip()) return giveUp();
    const tall = innerWidth / innerHeight < 0.8;
    const few = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
    const { Stage } = await import('../gl/stage');
    const root = document.documentElement;
    const fresh = root.classList.contains('arriving') && !hasty && scrollY < 40;
    once('intro');
    const s = new Stage({
      canvas,
      tall,
      few,
      still: calm.matches,
      intro: fresh && !calm.matches ? 'whole' : 'none',
      onJoint: (k) => rails.joint(k),
      busy: held,
    });
    let gone = false;
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        gone = true;
        lost(s);
      },
      { once: true },
    );
    s.lamp = lampOn;
    s.word = copy.wipe;
    s.kind = choice().kind;
    const fit = (): void => {
      const b = canvas.parentElement?.getBoundingClientRect();
      if (b) s.resize(Math.max(1, b.width), Math.max(1, b.height));
      nudge();
    };
    fit();
    await s.loadFirst();
    if (gone) return;
    stage = s;
    s.u = s.target = reading(rule);
    last = performance.now();
    wake();
    // first the drawn picture takes over from the still one, then the brakes come off
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (gone) return;
        root.classList.remove('flat');
        root.classList.add('live');
        setTimeout(
          () => {
            s.depart();
            if (fresh) $('.tick').classList.add('ticked');
            root.classList.remove('arriving');
          },
          fresh ? 260 : 0,
        );
      }),
    );
    let w = innerWidth;
    addEventListener('resize', () => {
      // the address bar of a phone changes only the height; the scene is sized for the tallest state
      if (gone || (few && innerWidth === w)) return;
      w = innerWidth;
      fit();
    });
    void s.rest.then(() => {
      if (gone) return;
      root.classList.add('whole');
      nudge();
    });
  };
  // three.js waits until the first picture and the text are on screen
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60));
  requestAnimationFrame(() => idle(() => void start().catch(giveUp)));
}
