import { rails } from '../audio/rails';
import type { Kind } from '../content/types';
import { choice, choose, watch } from '../state/choice';
import {
  euro,
  firstNight,
  free,
  HORIZON,
  iso,
  nearest,
  nice,
  onSale,
  parse,
  PLACES,
  plus,
  price,
  taken,
  today,
} from '../state/nights';
import { tab } from '../state/store';
import { keep, ticket } from '../state/ticket';
import { $, $$, calm, copy, lang, onSpeak } from './dom';

let t = copy.booking;
const LONG: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
const SHORT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };

/** Whole sentences per language: glued fragments would break Russian cases. */
const say = {
  legs(day: Date, forth: boolean): [string, string] {
    const [a, b] = [nice(day, lang, LONG), nice(plus(day, 1), lang, LONG)];
    if (lang === 'ru')
      return forth
        ? [`Отправление из Цюриха: ${a}, 21:04`, `Прибытие в Триест: ${b}, 07:12`]
        : [`Отправление из Триеста: ${a}, 20:48`, `Прибытие в Цюрих: ${b}, 06:56`];
    return forth
      ? [`Leaves Zürich HB ${a} at 21:04`, `Arrives Trieste ${b} at 07:12`]
      : [`Leaves Trieste ${a} at 20:48`, `Arrives Zürich HB ${b} at 06:56`];
  },
  full(k: Kind, day: Date, left: number): string {
    const d = nice(day, lang, SHORT);
    if (lang === 'ru') {
      if (left && k !== 'two') return `На ${d} осталось мест: ${left}.`;
      return `На ${d} ${{ seat: 'все кресла заняты', four: 'все кушетки заняты', two: 'купе занято' }[k]}.`;
    }
    if (left && k !== 'two') return `Only ${left} left on ${d}.`;
    return `${{ seat: 'The seats are', four: 'The couchettes are', two: 'The sleeper is' }[k]} full on ${d}.`;
  },
  other(day: Date, n: number): string {
    const d = nice(day, lang, LONG);
    if (lang === 'ru') return `Ближайшая свободная ночь: ${d}, мест: ${n}.`;
    return `${d} has ${n === 1 ? 'one' : n === 2 ? 'two' : n}.`;
  },
  more: (n: number): string => (lang === 'ru' ? `Выберите ещё: ${n}.` : `Pick ${n} more.`),
};

export function booking(): void {
  const form = $<HTMLFormElement>('[data-form]');
  const way = $<HTMLSelectElement>('#way');
  const date = $<HTMLInputElement>('#date');
  const people = $<HTMLSelectElement>('#people');
  const name = $<HTMLInputElement>('#name');
  const email = $<HTMLInputElement>('#email');
  const food = $<HTMLInputElement>('#food');
  const pay = $<HTMLButtonElement>('[data-pay]');
  const payText = $('[data-pay-text]');
  const payError = $('[data-pay-error]');
  const done = $('[data-done]');
  let pick: number[] = [];
  let total = 0;

  // what has been filled in waits for whoever looks something up and comes back
  const DRAFT = 'draft';
  const [w, n, address, diet] = (tab(DRAFT) ?? '').split('\n');
  if (w) way.value = w;
  if (n) people.value = n;
  if (address) email.value = address;
  if (diet) food.value = diet;
  form.addEventListener('input', () =>
    tab(DRAFT, [way.value, people.value, email.value, food.value].join('\n')),
  );
  date.min = iso(today());
  date.max = iso(plus(today(), HORIZON));
  name.value = choice().name;

  const fail = (id: string, text: string): void => {
    $(`#${id}-error`).textContent = text;
    const input = document.getElementById(id);
    if (text) input?.setAttribute('aria-invalid', 'true');
    else input?.removeAttribute('aria-invalid');
  };

  /** An empty line and a wrong one are two different mistakes. */
  const letterbox = (): string => {
    const e = email.value.trim();
    return !e ? t.err.email : /^\S+@\S+\.\S{2,}$/.test(e) ? '' : t.err.mail;
  };

  const draw = (): void => {
    const { kind, day } = choice();
    const party = Number(people.value);
    const need = kind === 'two' ? 2 : party;
    const gone = taken(day, kind);
    const left = free(day, kind);
    const fits = kind === 'two' ? party <= 2 && left === 2 : left >= need;
    date.value = iso(day);
    $('[data-when]').textContent = `${say.legs(day, way.value === 'zt').join('. ')}.`;
    const full = $('[data-full]');
    full.replaceChildren();
    if (!fits) {
      const p = document.createElement('p');
      if (kind === 'two' && party > 2) p.textContent = t.err.two;
      else {
        const alt = nearest(day, kind, need);
        p.textContent = say.full(kind, day, left) + (alt ? ` ${say.other(alt.day, alt.free)}` : '');
        if (alt) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'line-link';
          b.textContent = t.take;
          b.addEventListener('click', () => {
            choose({ day: alt.day });
            date.focus();
          });
          full.append(p, b);
        }
      }
      if (!p.parentNode) full.append(p);
    }
    pick = pick.filter((i) => !gone.includes(i) && i < PLACES[kind]);
    if (kind === 'two') pick = fits ? [0, 1] : [];
    else {
      for (let i = 0; i < PLACES[kind] && pick.length < need; i++)
        if (!gone.includes(i) && !pick.includes(i)) pick.push(i);
      pick = pick.slice(0, need);
    }
    $('[data-places]').innerHTML = copy.kinds[kind].berths
      .map((b, i) => {
        const off = gone.includes(i);
        return `<label class="place${off ? ' off' : ''}"><input type="checkbox" value="${i}"${off || kind === 'two' ? ' disabled' : ''}${pick.includes(i) ? ' checked' : ''}><span>${b}${off ? ` <i>${t.taken}</i>` : ''}</span></label>`;
      })
      .join('');
    // the reason stands under the date and once more at the button that does not press; no price is named
    const why = $('[data-why]');
    why.textContent = full.querySelector('p')?.textContent ?? '';
    why.hidden = fits;
    $('[data-sum]').hidden = !fits;
    $('[data-places-set]').hidden = !fits;
    const one = price(day, kind);
    total = kind === 'two' ? one : one * party;
    $('[data-sum]').innerHTML =
      `<div><dt>${copy.kinds[kind].name}</dt><dd>${kind === 'two' ? euro(one, lang) : `${party} × ${euro(one, lang)}`}</dd></div><div><dt>${t.breakfast}</dt><dd>${kind === 'seat' ? t.notIncluded : t.included}</dd></div><div class="sum-total"><dt>${t.total}</dt><dd>${euro(total, lang)}</dd></div>`;
    payText.textContent = fits ? `${t.pay} ${euro(total, lang)}` : t.pay;
    pay.disabled = !fits;
    $$('[data-view]').forEach((v) => v.classList.toggle('on', v.dataset.view === kind));
    $('[data-kind-line]').textContent = copy.kinds[kind].line;
    $$<HTMLInputElement>('[name=kind]').forEach((r) => (r.checked = r.value === kind));
  };

  watch(draw);
  $$<HTMLInputElement>('[name=kind]').forEach((r) =>
    r.addEventListener('change', () => {
      pick = [];
      choose({ kind: r.value as Kind });
    }),
  );
  people.addEventListener('change', draw);
  way.addEventListener('change', draw);
  name.addEventListener('input', () => {
    fail('name', '');
    choose({ name: name.value });
  });
  email.addEventListener('input', () => fail('email', ''));
  date.addEventListener('change', () => {
    const d = parse(date.value);
    if (!d || !onSale(d)) return fail('date', t.err.date);
    fail('date', '');
    choose({ day: d });
  });
  $('[data-places]').addEventListener('change', (e) => {
    const b = e.target as HTMLInputElement;
    const need = Number(people.value);
    const v = Number(b.value);
    if (b.checked) {
      pick.push(v);
      if (pick.length > need) pick.shift();
    } else pick = pick.filter((x) => x !== v);
    $$<HTMLInputElement>('[data-places] input').forEach(
      (x) => (x.checked = pick.includes(Number(x.value))),
    );
    $('#places-error').textContent = pick.length < need ? say.more(need - pick.length) : '';
  });

  onSpeak(() => {
    t = copy.booking;
    draw();
    // what was wrong stays wrong in the other language
    for (const id of ['date', 'name', 'email', 'places'] as const)
      if ($(`#${id}-error`).textContent)
        $(`#${id}-error`).textContent = id === 'email' ? letterbox() : t.err[id];
    if (!done.hidden) print();
    head();
  });

  const print = (): void => {
    const { kind, day } = choice();
    const [a, b] = say.legs(day, way.value === 'zt');
    const p = $('[data-printed]');
    p.replaceChildren();
    const row = (tag: string, text: string): void => {
      const e = document.createElement(tag);
      e.textContent = text;
      e.style.setProperty('--n', String(p.children.length));
      p.append(e);
    };
    row('small', copy.kinds[kind].name);
    row('b', name.value.trim());
    row('p', a);
    row('p', b);
    row('p', `${t.done.wagon}. ${pick.map((i) => copy.kinds[kind].berths[i] ?? '').join('. ')}`);
    if (food.value.trim()) row('p', `${t.done.food}: ${food.value.trim()}`);
    row('strong', euro(total, lang));
    row('em', t.done.valid);
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // pressed twice, paid once
    if (pay.hasAttribute('aria-busy')) return;
    payError.textContent = '';
    const need = choice().kind === 'two' ? 2 : Number(people.value);
    const bad: [string, string][] = [];
    const d = parse(date.value);
    if (!d || !onSale(d)) bad.push(['date', t.err.date]);
    if (pick.length < need) bad.push(['places', t.err.places]);
    if (!name.value.trim()) bad.push(['name', t.err.name]);
    if (letterbox()) bad.push(['email', letterbox()]);
    for (const id of ['date', 'places', 'name', 'email'])
      fail(id, bad.find((b) => b[0] === id)?.[1] ?? '');
    const first = bad[0];
    if (first) {
      rails.refuse();
      (
        document.getElementById(first[0]) ?? $<HTMLElement>('[data-places] input:not(:disabled)')
      ).focus();
      return;
    }
    pay.setAttribute('aria-busy', 'true');
    payText.textContent = t.paying;
    setTimeout(
      () => {
        pay.removeAttribute('aria-busy');
        payText.textContent = `${t.pay} ${euro(total, lang)}`;
        const no = $<HTMLInputElement>('[data-decline]');
        if (no.checked) {
          no.checked = false;
          rails.refuse();
          payError.textContent = t.err.pay;
          payError.focus();
          return;
        }
        const { kind, day } = choice();
        keep({
          kind,
          day,
          berths: [...pick].sort((a, b) => a - b),
          name: name.value.trim(),
          back: way.value === 'tz',
          people: Number(people.value),
          food: food.value.trim(),
        });
        rails.printed();
        show();
        done.focus({ preventScroll: true });
        scrollTo({ top: 0, behavior: 'instant' });
      },
      calm.matches ? 60 : 1100,
    );
  });
  const back = (): void => {
    done.hidden = true;
    $('.desk').hidden = false;
    head();
  };
  /** The counter closes and the printed ticket lies on it; the next visit finds it there. */
  const show = (): void => {
    print();
    $('.desk').hidden = true;
    done.hidden = false;
    head();
  };
  const head = (): void => {
    $('h1').textContent = done.hidden ? t.title : copy.mine.cta;
    $('.page-head p').hidden = !done.hidden;
  };
  const m = ticket();
  const asks = new URLSearchParams(location.search);
  if (m && (!asks.has('kind') || asks.get('kind') === m.kind) && !asks.has('night')) {
    way.value = m.back ? 'tz' : 'zt';
    people.value = String(m.people);
    name.value = m.name;
    food.value = m.food ?? '';
    pick = m.berths;
    choose({ kind: m.kind, day: m.day, name: m.name });
    show();
  }
  $('[data-change]').addEventListener('click', () => {
    back();
    date.focus();
  });
  $('[data-again]').addEventListener('click', () => {
    keep(null);
    tab(DRAFT, '');
    back();
    form.reset();
    pick = [];
    choose({ kind: 'four', day: firstNight(), name: '' });
    $('h1').focus();
  });
}
