import { rails } from '../audio/rails';
import type { Kind } from '../content/types';
import type { Stage } from '../gl/stage';
import { choice, choose, watch } from '../state/choice';
import { brief, euro, free, iso, KINDS, plus, price, today } from '../state/nights';
import { load, once, save } from '../state/store';
import { ticket } from '../state/ticket';
import { known as back } from './place';
import { chip, $, $$, calm, clamp, copy, lang, onSpeak, held } from './dom';

// the last one is the evening of the same day, when the train goes back from Trieste
const MINUTES = [
  21 * 60 + 4,
  22 * 60 + 30,
  24 * 60 + 15,
  27 * 60,
  29 * 60 + 50,
  31 * 60 + 12,
  44 * 60 + 48,
];

/** The page measured in screens: where every stop begins and where the footer covers the scene. */
interface Ruler {
  h: number;
  /** the height of the scene alone, without the sill */
  view: number;
  tops: number[];
  foot: number;
  /** where the footer is all up and the day begins to go by */
  noon: number;
  /** where the footer leaves nothing of the scene; most windows never get there */
  cover: number;
  /** how much of the scene the footer covers, 0 to 1 */
  floor: number;
}
/** Scroll turns into time: whole numbers are stops, the way between two stops takes one screen. */
function reading({ h, tops }: Ruler): number {
  const y = scrollY + h;
  let u = 0;
  for (let i = 1; i < tops.length; i++) u += clamp((y - (tops[i] ?? 0)) / h);
  return u;
}

function prices(): void {
  const m = ticket();
  $('[data-nights]').innerHTML = [...Array(6).keys()]
    .map((i) => {
      const d = plus(today(), i + (new Date().getHours() >= 21 ? 1 : 0));
      const cells = KINDS.map((k) => {
        const open = free(d, k) > 0;
        if (m?.kind === k && iso(m.day) === iso(d))
          return `<td class="mine">${copy.mine.yours}</td>`;
        return `<td class="${open ? '' : 'gone'}">${open ? euro(price(d, k), lang) : copy.pass.full}</td>`;
      }).join('');
      return `<tr><th scope="row"><a href="${new URL(`booking/?night=${iso(d)}`, document.baseURI).href}">${brief(d, lang)}</a></th>${cells}</tr>`;
    })
    .join('');
}

/** Three papers speak to somebody who already has a berth. */
function greet(): void {
  const m = ticket();
  if (!m) return;
  const first = m.name.trim().split(/\s+/)[0] ?? '';
  $('.strip h2').textContent = copy.mine.window;
  $('.strip-text p').textContent = copy.mine.lamp;
  $('.sheet .small').textContent = copy.mine.night.replace('{day}', brief(m.day, lang));
  if (first && first.length < 15)
    $('.arrive h2').replaceChildren(
      ...copy.mine.morning.split('. ').map((s, i, all) => {
        const line = document.createElement('span');
        line.textContent = s.replace('{name}', first) + (i < all.length - 1 ? '. ' : '');
        return line;
      }),
    );
}

const STILLS = ['valley', 'berth', 'twin', 'pass', 'dawn', 'sea'] as const;
const got = new Map<string, HTMLImageElement>();
/** One frame of the night, taken from the scene itself. Asked for early, it is there when it is needed. */
function frame(i: number): HTMLImageElement {
  // the word somebody left on the pane is in the language of the page
  const word = i === 1 && lang === 'ru' ? '-ru' : '';
  const name = `${STILLS[i] ?? 'valley'}${word}${innerWidth / innerHeight <= 0.8 ? '-tall' : ''}`;
  let img = got.get(name);
  if (!img) {
    const from = new URL(document.documentElement.dataset.root ?? './', document.baseURI);
    img = new Image();
    img.fetchPriority = 'low';
    img.src = new URL(`stills/${name}.webp`, from).href;
    got.set(name, img);
  }
  return img;
}
let shows = 0;
/** Until the scene is there, and wherever there is none, the picture keeps up with the clock. */
function still(i: number): void {
  shows = i;
  const next = frame(i);
  void next
    .decode()
    .catch(() => undefined)
    .then(() => {
      if (shows !== i) return;
      // the scene is out of sight now, so its slow step back can end without being seen
      document.documentElement.classList.remove('arriving', 'drifts');
      $<HTMLSourceElement>('.still source').srcset = next.src;
      $<HTMLImageElement>('.still img').src = next.src;
      if (i < STILLS.length - 1) frame(i + 1);
    });
}

export function night(): void {
  const stops = $$('.stop');
  const slips = stops.map((s) => $('.slip', s));
  const links = $$('[data-goto]');
  const train = $('.line-way');
  const narrow = matchMedia('(max-width: 760px)');
  const clock = $('[data-clock]');
  const lampButton = $<HTMLButtonElement>('[data-lamp]');
  let canvas = $<HTMLCanvasElement>('[data-stage]');
  let stage: Stage | null = null;
  let now = -1;
  let lampOn = false;
  /** the scene has what this minute needs, so it may be seen */
  let drawn = false;
  let waiting = false;
  prices();
  greet();

  // the page is measured when it changes shape, never while it moves
  const rule: Ruler = {
    h: innerHeight,
    view: innerHeight,
    tops: [],
    foot: 0,
    noon: 0,
    cover: 0,
    floor: 0,
  };
  const foot = $('.foot');
  const tail = $('.tail');
  const scene = $('.scene');
  const sill = $('.ledge');
  const measure = (): void => {
    // the scene is as high as the tallest state of a phone's window, so its address bar changes nothing
    rule.h = scene.offsetHeight + sill.offsetHeight || innerHeight;
    rule.view = scene.offsetHeight || innerHeight;
    rule.tops = stops.map((s) => s.offsetTop);
    rule.foot = tail.offsetTop;
    rule.noon = rule.foot + foot.offsetHeight + sill.offsetHeight - rule.h;
    rule.floor = foot.offsetHeight / Math.max(1, scene.offsetHeight);
    rule.cover = foot.offsetHeight < scene.offsetHeight ? Infinity : rule.foot;
  };
  measure();
  /** The page as a row of marks: every stop begins and ends its rest somewhere, then comes the footer. */
  const marks = (): number[] => [
    ...rule.tops.flatMap((top, i) => [
      top,
      Math.max(top, (rule.tops[i + 1] ?? rule.foot) - rule.h),
    ]),
    Math.max(rule.foot, document.documentElement.scrollHeight - rule.h),
  ];
  // Turned over or made narrower, the page has other heights; the traveller stays at the same minute.
  let known = marks();
  let left = scrollY;
  const reshape = (): void => {
    measure();
    const next = marks();
    if (next.some((m, i) => Math.abs(m - (known[i] ?? 0)) > 2) && left > 2 && bound < 0) {
      const i = Math.max(
        0,
        known.findLastIndex((m) => m <= left),
      );
      const [a = 0, b = a + 1] = [known[i], known[i + 1]];
      const [c = 0, d = c] = [next[i], next[i + 1]];
      left = c + (d - c) * clamp((left - a) / Math.max(1, b - a));
      scrollTo({ top: left, behavior: 'instant' });
    }
    known = next;
    if (!stage && shows) still(shows);
  };

  // The stop that somebody has asked for, while the curtain is in front of the window.
  let bound = -1;
  /**
   * To a neighbour the page rolls. Anything further away is not flown through: the curtain closes, the
   * page moves behind it, and the little train on the sill runs along its line to the new hour.
   */
  const jump = (i: number, focus: boolean, at: 'once' | 'ride' = 'ride'): void => {
    const s = stops[i];
    if (!s || bound === i) return;
    // far enough into the stop for its paper to be up
    const top = i === 0 ? 0 : s.offsetTop + Math.max(0, (s.offsetHeight - innerHeight) * 0.52);
    const go = (behavior: ScrollBehavior): void => scrollTo({ top, behavior });
    const way = Math.abs(top - scrollY);
    const far = way > rule.h * 1.5;
    if (way < 4 && at === 'ride' && !calm.matches)
      // here already: the board only gives a nod
      slips[i]?.animate(
        [{ translate: '0' }, { translate: '0 -9px', easing: 'ease-in' }, { translate: '0' }],
        260,
      );
    // a place that is not built yet has only its still, and there is no way to roll to a still
    if (at === 'once' || calm.matches || !stage?.there(i)) go('instant');
    else if (!far) go('smooth');
    else {
      bound = i;
      gliding = true;
      document.documentElement.classList.add('travels');
      papers(reading(rule));
      wake();
      stage?.travelTo(() => {
        land();
        go('instant');
        nudge();
      });
    }
    if (focus) {
      const h = $('h1,h2', s);
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  };
  const land = (): void => {
    bound = -1;
    shown = -1;
    document.documentElement.classList.remove('travels');
  };
  addEventListener('start', () => jump(0, false));
  // whoever takes the page back before the curtain is shut keeps the place
  const stay = (): void => {
    if (!stage?.stay()) return;
    land();
    nudge();
  };
  addEventListener('wheel', stay, { passive: true });
  addEventListener('touchmove', stay, { passive: true });
  links.forEach((a, i) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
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
      // the steamed pane has the whole screen first: it carries words of its own; the pass and the sea get
      // a glance; with nothing moving there is nothing to wait for
      const early =
        drawn &&
        !calm.matches &&
        (i === 1
          ? u >= 0.64 && u <= 1 && scrollY < (rule.tops[1] ?? 0) + rule.h * 0.28
          : (i === 5 || (i === 3 && narrow.matches)) && u < i - 0.14);
      // the last page slides over the last paper, which goes down before it is cut in half
      const under = i === 5 && scrollY + rule.h * 0.8 > rule.foot;
      const on = bound < 0 && !early && !under && (up[i] ? off < 0.36 : off < 0.3 && pace < 2.4);
      if (on === up[i]) return;
      up[i] = on;
      s.classList.toggle('away', !on);
      // the last paper has the button itself: the ticket leaves the sill
      if (i === 5) sill.classList.toggle('taken', on);
    });
    advise(u);
    clearTimeout(again);
    if (pace > 0) again = window.setTimeout(() => papers(reading(rule)), 90);
  };
  let minute = MINUTES[0];
  let shown = -1;
  // the clock and the little train on the sill; on a jump they travel by themselves
  let dial = 0;
  let gliding = false;
  const dials = (u: number): void => {
    dial = u;
    const at = Math.min(5, Math.floor(u));
    const m = Math.round(
      (MINUTES[at] ?? 0) + ((MINUTES[at + 1] ?? 0) - (MINUTES[at] ?? 0)) * (u - at),
    );
    if (m !== minute) {
      minute = m;
      clock.textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }
    train.style.transform = `translateX(${(((Math.min(u, 5) + (narrow.matches ? 0.5 : 0)) * 100) / 6).toFixed(2)}%)`;
    document.documentElement.classList.toggle('evening', u > 5.94);
  };
  const glide = (dt: number): void => {
    const to = bound < 0 ? shown : bound;
    const d = dial + (to - dial) * (1 - Math.exp(-dt / 0.17));
    gliding = bound >= 0 || Math.abs(to - d) > 0.004;
    dials(gliding ? d : to);
  };
  /** how much of the day behind the footer has gone by */
  const later = (): number => clamp((scrollY - rule.noon) / Math.max(1, rule.h * 0.58));
  const read = (): number => {
    left = scrollY;
    const u = reading(rule);
    const e = u < 5 ? 0 : later();
    // Whoever is faster than the scene sees a still of the stop, never another place under this clock.
    const there = !!stage?.there(u);
    const waits = !!stage && !there;
    if (there !== drawn || waits !== waiting) {
      drawn = there;
      waiting = waits;
      document.documentElement.classList.toggle('waits', waits);
      if (waits) still(Math.max(1, Math.round(u)));
      shown = -1;
    }
    if (stage) {
      stage.later = e;
      stage.floor = rule.floor;
    }
    if (u + e === shown && shown % 1) return u;
    shown = u + e;
    papers(u);
    if (!gliding) dials(shown);
    const j = Math.round(u);
    if (j !== now) {
      document.documentElement.dataset.stop = String(j);
      // the switch is there where the lamp has a compartment to light
      const idle = j === 0 || j === 3 || j === 5;
      if (idle && document.activeElement === lampButton) $('h1').focus({ preventScroll: true });
      lampButton.disabled = idle;
      $('.ledge-lamp').classList.toggle('idle', idle);
      // no scene yet, or none at all: the stills keep up with the page
      if (!drawn && (j || now > 0)) still(stage ? Math.max(1, j) : j);
      links.forEach((a, i) => {
        a.classList.toggle('past', i < j);
        if (i === j) a.setAttribute('aria-current', 'step');
        else a.removeAttribute('aria-current');
      });
      now = j;
    }
    return u;
  };

  const lampText = (): void => {
    $('[data-lamp-text]').textContent =
      (lampOn ? lampButton.dataset.on : lampButton.dataset.off) ?? '';
  };
  const setLamp = (on: boolean): void => {
    if (lampButton.disabled) return;
    lampOn = on;
    lampButton.setAttribute('aria-pressed', String(on));
    lampText();
    if (stage) stage.lamp = on;
    rails.click();
    learn('lamp');
    wake();
  };
  lampButton.addEventListener('click', () => setLamp(!lampOn));
  // the words beside the switch are part of it for whoever aims at them
  $('.clock').addEventListener('click', () => setLamp(!lampOn));

  // Two things here are done by hand, and nothing on the pane says so. A small plate names them one at a
  // time, does them itself when pressed, and what somebody has done once is never explained again.
  const advice = $('[data-advice]');
  const learned = new Set((load('hands') ?? '').split(','));
  let said = '';
  const advise = (u: number): void => {
    const at = drawn && bound < 0 && Math.abs(u - Math.round(u)) < 0.36 ? Math.round(u) : 0;
    let say = '';
    if ((at === 1 || at === 4) && !learned.has('wipe')) say = 'wipe';
    else if ((at === 1 || at === 2) && !learned.has('lamp') && !lampOn) say = 'lamp';
    if (say === said) return;
    said = say;
    advice.classList.toggle('on', !!say);
    lampButton.classList.toggle('asks', say === 'lamp');
    if (say) spell();
  };
  const spell = (): void => {
    const { hand, thumb, lamp } = copy.advice;
    const finger = matchMedia('(hover: none)').matches;
    advice.classList.toggle('of-lamp', said === 'lamp');
    $('[data-advice-text]').textContent = said === 'lamp' ? lamp : finger ? thumb : hand;
    $('[data-advice-key]').textContent = said === 'lamp' ? 'L' : 'W';
  };
  const learn = (what: 'wipe' | 'lamp'): void => {
    if (learned.has(what)) return;
    learned.add(what);
    save('hands', [...learned].filter(Boolean).join());
    advise(reading(rule));
  };
  const sleeve = (): void => {
    stage?.fog.sleeve();
    learn('wipe');
    nudge();
  };
  advice.addEventListener('click', () => {
    if (said === 'wipe') return sleeve();
    if (said !== 'lamp') return;
    if (document.activeElement === advice) lampButton.focus({ preventScroll: true });
    setLamp(true);
  });

  watch((c) => {
    $$<HTMLInputElement>('[name=pick]').forEach((r) => (r.checked = r.value === c.kind));
    $('[data-kind-line]').textContent = copy.kinds[c.kind].line;
    if (stage) stage.kind = c.kind;
  });
  const pick = (kind: Kind): void => {
    if (kind === choice().kind) return;
    choose({ kind });
    $('[data-kind-status]').textContent = copy.pick.lit[kind];
    rails.click();
    wake();
  };
  $$<HTMLInputElement>('[name=pick]').forEach((r) =>
    r.addEventListener('change', () => pick(r.value as Kind)),
  );
  onSpeak(() => {
    if (stage) stage.word = copy.wipe;
    if (shows === 1 && !drawn) still(1);
    prices();
    greet();
    lampText();
    if (said) spell();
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
    if (gliding) glide(dt);
    if (stage) {
      stage.target = u;
      stage.frame(dt);
      rails.set(stage.speed / 25, stage.closed, u, stage.travelling);
      settled = calm.matches ? settled + 1 : 0;
      if (settled > 30) return;
      wake();
    }
  };
  const covered = (): boolean => rule.foot > 0 && scrollY > rule.cover;
  const fold = $<HTMLDialogElement>('dialog.fold');
  const wake = (): void => {
    if (!raf && !document.hidden && !fold.open && (bound >= 0 || !covered()))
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
  fold.addEventListener('close', nudge);
  new ResizeObserver(() => {
    reshape();
    shown = -1;
    nudge();
  }).observe(document.body);
  read();
  // A link may lead to a stop. The name is taken off the address once it is used: later it would argue
  // with the place that the entry itself remembers.
  const first = /^#stop-(\d)$/.exec(location.hash);
  if (first) {
    if (!back) requestAnimationFrame(() => jump(Number(first[1]), false, 'once'));
    history.replaceState(history.state, '', location.pathname + location.search);
  }

  // whoever is in a hurry before the scene is ready gets no arrival at all
  let hasty = false;
  const hurry = (): void => {
    hasty = true;
    stage?.skipIntro();
  };
  // wet glass answers a hand that moves, a few times a second at most
  let heard = 0;
  let [px, py] = [0, 0];
  const squeak = (e: PointerEvent): void => {
    if (e.timeStamp < heard) return;
    const way = Math.hypot(e.clientX - px, e.clientY - py) / 90;
    [px, py] = [e.clientX, e.clientY];
    heard = e.timeStamp + 90;
    if (way > 0.15) rails.wipe(way);
    // a stroke or two of the hand, not a mouse on its way to the ticket
    if (way < 9) rubbed += (way * 90) / innerWidth;
    if (rubbed > 0.7) learn('wipe');
  };
  let rubbed = 0;
  let cursor = '';
  const point = (c: string): void => {
    if (c !== cursor) document.documentElement.style.cursor = cursor = c;
  };
  /** The scene ends at the sill, so a point is measured against the picture and not the window. */
  const aim = (e: PointerEvent): [number, number] => [
    (e.clientX / innerWidth) * 2 - 1,
    1 - (e.clientY / rule.view) * 2,
  ];
  const hand = (e: PointerEvent): void => {
    if (!stage || !drawn) return point('');
    const [x, y] = aim(e);
    if (e.pointerType === 'mouse') stage.point(x, y);
    const free = !(e.target as Element).closest?.('.slip, .ledge, .tail, .top, dialog');
    const on = free ? stage.touch(x, y) : null;
    const berth = free ? stage.across(x, y) : null;
    if (e.pointerType === 'mouse') point(berth ? 'pointer' : on ? 'grab' : '');
    if (on) {
      stage.fog.wipe(on.u, on.v, e.pointerType === 'mouse' ? 0.075 : 0.17);
      squeak(e);
    } else stage.fog.lift();
    nudge();
  };
  addEventListener('pointermove', hand, { passive: true });
  let press: PointerEvent | null = null;
  addEventListener('pointerdown', (e) => {
    hurry();
    stage?.fog.lift();
    hand(e);
    press = e;
  });
  // the lit windows across the track are the choice itself: a press on one takes that compartment
  addEventListener('pointerup', (e) => {
    const from = press;
    press = null;
    if (!stage || !drawn || !from || e.timeStamp - from.timeStamp > 600) return;
    if (Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 12) return;
    if ((e.target as Element).closest?.('.slip, .ledge, .tail, .top, dialog')) return;
    const berth = stage.across(...aim(e));
    if (berth) pick(berth);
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
    if (fold.open) return;
    if (e.code === 'KeyL') setLamp(!lampOn);
    if (e.code === 'KeyW') sleeve();
  });
  addEventListener('wheel', hurry, { passive: true });
  canvas.addEventListener(
    'animationend',
    () => document.documentElement.classList.remove('drifts'),
    { once: true },
  );

  const giveUp = (): void => {
    document.documentElement.classList.add('flat');
    document.documentElement.classList.remove('live', 'whole', 'arriving');
    still(Math.max(0, now));
  };
  // The graphics card can be taken away at any moment: a sleeping laptop, a tab in the background of a
  // phone. The still frames step in at once and a new scene is built when somebody is looking again.
  let losses = 0;
  const upright = (): boolean => innerWidth / innerHeight < 0.8;
  const replace = (s: Stage): void => {
    s.dispose();
    stage = null;
    land();
    gliding = false;
    // a new pane would begin the first slow step back all over again
    document.documentElement.classList.remove('drifts');
    const next = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(next);
    canvas = next;
    giveUp();
  };
  const lost = (s: Stage): void => {
    replace(s);
    if (++losses > 3) return;
    const again = (): void => {
      if (document.hidden) document.addEventListener('visibilitychange', again, { once: true });
      else setTimeout(() => void start().catch(giveUp), 700);
    };
    again();
  };
  const film = $<HTMLVideoElement>('[data-film]');
  const strike = (): void => $$('.tick').forEach((e) => e.classList.add('ticked'));
  /** Sets the train going before there is a scene to run it in. A phone has the whole name instead. */
  const roll = (): void => {
    if (!document.documentElement.classList.contains('arriving') || upright()) return;
    // on a slow line the scene itself comes first
    const line = (navigator as { connection?: { effectiveType?: string; saveData?: boolean } })
      .connection;
    if (line?.saveData || /2g|3g/.test(line?.effectiveType ?? '')) return;
    $$<HTMLSourceElement>('source', film).forEach((s) => (s.src = s.dataset.src ?? ''));
    film.muted = true;
    film.addEventListener(
      'playing',
      () => {
        film.classList.add('on');
        // the minute turns when the pull can be seen
        setTimeout(strike, 500);
      },
      { once: true },
    );
    film.load();
    // a browser that saves power keeps its still picture
    void film.play().catch(() => undefined);
  };
  const start = async (): Promise<void> => {
    if (!chip()) return giveUp();
    const tall = upright();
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
      onCurtain: (shut) => rails.curtain(shut),
      onPassing: () => rails.passing(),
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
    // somebody who has gone on while the scene was on its way gets no arrival
    if (hasty || !root.classList.contains('arriving')) s.skipIntro();
    s.u = s.target = reading(rule);
    last = performance.now();
    wake();
    // first the drawn picture takes over from the still one, then the brakes come off
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (gone) return;
        // the film is already under way: the scene goes on from the same metre of track
        const under = fresh && film.classList.contains('on');
        if (under) s.depart(film.currentTime);
        root.classList.remove('flat');
        root.classList.add('live');
        setTimeout(
          () => {
            film.pause();
            if (!under) s.depart();
            if (fresh) {
              strike();
              const snow = $('.flurry');
              snow.classList.add('leaving');
              setTimeout(() => snow.classList.remove('leaving'), 1500);
            }
            root.classList.remove('arriving');
          },
          fresh ? 260 : 0,
        );
      }),
    );
    let w = innerWidth;
    let turned = 0;
    const resized = (): void => {
      if (gone) return removeEventListener('resize', resized);
      // the address bar of a phone changes only the height; the scene is sized for the tallest state
      if (few && innerWidth === w) return;
      w = innerWidth;
      fit();
      // upright and lying the night is staged twice, with another compartment and another way to write
      clearTimeout(turned);
      if (upright() !== tall)
        turned = window.setTimeout(() => {
          if (gone || upright() === tall) return;
          gone = true;
          replace(s);
          void start().catch(giveUp);
        }, 350);
    };
    addEventListener('resize', resized);
    void s.rest.then(
      () => {
        if (gone) return;
        root.classList.add('whole');
        nudge();
      },
      // a file that never comes: the stops that need it stay with their stills
      () => undefined,
    );
  };
  // the next picture waits behind the first one, in case the visitor is faster than the scene
  addEventListener('load', () => {
    frame(1);
    // still waiting: the pictures of the whole night come ahead, one after another
    const rest = (i: number): void => {
      if (document.documentElement.classList.contains('whole') || i >= STILLS.length) return;
      void frame(i)
        .decode()
        .catch(() => undefined)
        .then(() => rest(i + 1));
    };
    setTimeout(() => rest(2), 2500);
  });
  // three.js waits until the first picture and the text are on screen
  roll();
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60));
  requestAnimationFrame(() => idle(() => void start().catch(giveUp)));
  // a slow line: after ten seconds the night goes on with its stills, and the scene joins when it is there
  setTimeout(() => {
    if (!stage) giveUp();
  }, 10_000);
}
