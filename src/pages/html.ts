import { HAZE } from './haze';
import { en } from '../content/en';
import { ru } from '../content/ru';
import type { Copy, Kind, Lang, PageId } from '../content/types';

export const COPY: Record<Lang, Copy> = { en, ru };
export const PATHS: Record<PageId, string> = {
  home: '',
  compartments: 'compartments/',
  route: 'route/',
  dining: 'dining/',
  booking: 'booking/',
  missing: '404.html',
};
/** Messengers fetch the picture of a link only from a full address. */
const SITE = 'https://samandarmansurkhodjaev2713.github.io/couchette/';
const KINDS: Kind[] = ['seat', 'four', 'two'];

/** Everything a page needs to build its links: where the site root is and where its language lives. */
interface Ctx {
  t: Copy;
  lang: Lang;
  page: PageId;
  root: string;
  home: string;
}

const link = (c: Ctx, id: PageId): string => (c.home + PATHS[id] || './').replace(/^$/, './');
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const kinds = (
  c: Ctx,
  name: string,
): string => `<fieldset class="kinds"><legend class="${name === 'pick' ? 'vh' : ''}">${c.t.pick.legend}</legend>
${KINDS.map(
  (k) =>
    `<label class="kind"><input type="radio" name="${name}" value="${k}"${k === 'four' ? ' checked' : ''}><span class="kind-card"><b>${c.t.kinds[k].name}</b><i>${c.t.kinds[k].from}</i></span></label>`,
).join('\n')}</fieldset>`;

const ticket = (c: Ctx): string => `<a class="ticket" href="${link(c, 'booking')}" data-ticket>
<span class="ticket-paper"><b data-live data-ticket-name>${c.t.ticket.cta}</b><span class="ticket-row"><span data-live data-ticket-kind>${c.t.kinds.four.name}</span><span data-live data-ticket-price>${c.t.kinds.four.from}</span></span><i class="ticket-hole" aria-hidden="true"></i></span><i class="ticket-clip" aria-hidden="true"></i></a>`;

/** What a hand can do in the compartment, on a plate like those screwed under a carriage window. */
const ADVICE = `<button type="button" class="advice" data-advice><svg viewBox="0 0 34 24" aria-hidden="true"><path class="advice-way" d="M9 5L2 12L9 19M2 12H32M25 5L32 12L25 19"/><g class="advice-lamp"><circle cx="17" cy="12" r="10.5"/><path d="M17 6V18"/></g></svg><span data-live data-advice-text></span><kbd data-live data-advice-key></kbd></button>`;

const header = (
  c: Ctx,
): string => `<header class="top"><a class="skip" href="${link(c, 'booking')}">${c.t.skip}</a><a class="brand" href="${link(c, 'home')}" aria-label="${c.t.brandLabel}">Couchette</a>${c.page === 'home' ? ADVICE : ''}
<div class="tabs"><button type="button" class="tab" data-sound data-live aria-pressed="false" data-on="${c.t.sound.on}" data-off="${c.t.sound.off}">${c.t.sound.off}</button>
<a class="tab" data-lang="${c.lang === 'en' ? 'ru' : 'en'}" hreflang="${c.lang === 'en' ? 'ru' : 'en'}" lang="${c.lang === 'en' ? 'ru' : 'en'}" aria-label="${c.t.langSwitch.short}, ${c.t.langSwitch.label}" href="${c.lang === 'en' ? c.root + 'ru/' + (c.page === 'missing' ? '' : PATHS[c.page]) : c.root + (c.page === 'missing' ? '' : PATHS[c.page])}">${c.t.langSwitch.short}</a>
<a class="tab tab-paper" data-menu aria-haspopup="dialog" href="#timetable">${c.t.menu.open}</a></div></header>`;

/** One small ink drawing per leaf. The parts that move when you point at a leaf carry a class. */
const INK: Partial<Record<PageId, string>> = {
  home: `<circle cx="70" cy="62" r="50"/><g class="ink-thin">${[...Array(12).keys()].map((i) => `<path d="M70 18v7" transform="rotate(${i * 30} 70 62)"/>`).join('')}</g><path class="hand hand-h" d="M70 62V36"/><path class="hand hand-m" d="M70 62V24"/><circle class="ink-dot" cx="70" cy="62" r="3.5"/><path class="moon" d="M168 22a24 24 0 1 0 14 40a28 28 0 0 1-14-40Z"/>`,
  compartments: `<path d="M4 24Q4 12 16 12H196V100H16Q4 100 4 88Z"/><path class="ink-thin" d="M4 80H196M4 22H196"/>${[0, 1, 2, 3].map((i) => `<rect class="pane" style="--n:${i}" x="${18 + i * 44}" y="34" width="32" height="30" rx="4"/>`).join('')}<circle cx="42" cy="106" r="8"/><circle cx="66" cy="106" r="8"/><circle cx="142" cy="106" r="8"/><circle cx="166" cy="106" r="8"/>`,
  route: `<path class="ink-thin" d="M4 108L30 78L52 90L88 34L104 52L122 14L150 70L166 62L196 104"/><path class="climb" pathLength="1" d="M4 104L56 96L92 72L128 40L152 84L196 106"/><path class="ink-thin" d="M4 112H196"/><circle class="ink-dot" cx="128" cy="40" r="5"/>`,
  dining: `<path class="ink-thin" d="M8 100H192"/><path d="M36 92H164Q160 100 150 100H50Q40 100 36 92Z"/><g class="steam ink-thin"><path d="M84 80q-7-9 0-18t0-18"/><path d="M100 80q-7-9 0-18t0-18"/><path d="M116 80q-7-9 0-18t0-18"/></g><g class="cloche"><path d="M46 88a54 50 0 0 1 108 0Z"/><circle cx="100" cy="33" r="5"/></g>`,
  booking: `<path d="M16 26H184V48a10 10 0 0 0 0 22V94H16V70a10 10 0 0 0 0-22Z"/><path class="ink-thin" d="M34 46H104M34 60H88M34 74H96"/>${[0, 1, 2].map((i) => `<circle class="hole" style="--n:${i}" cx="${126 + i * 19}" cy="60" r="6.5"/>`).join('')}`,
};

const menu = (
  c: Ctx,
): string => `<dialog class="fold" id="timetable" aria-labelledby="fold-title"><div class="fold-map"><div class="fold-head"><h2 id="fold-title">${c.t.menu.title}</h2><p>${c.t.menu.note}</p><button type="button" class="tab fold-sound" data-sound data-live aria-pressed="false" data-on="${c.t.sound.on}" data-off="${c.t.sound.off}">${c.t.sound.off}</button><button type="button" class="fold-close" data-menu-close>${c.t.menu.close}</button><i class="leaf-shade" aria-hidden="true"></i></div>
<nav class="fold-leaves" aria-label="${c.t.menu.title}">${c.t.menu.items
  .map(
    ([id, name, note], i) =>
      `<a class="leaf leaf-${id}" href="${link(c, id)}"${id === c.page ? ' aria-current="page"' : ''}><span class="leaf-front"><time aria-hidden="true">${c.t.stops[[0, 1, 2, 3, 5][i] ?? 0]?.[0] ?? ''}</time><i class="leaf-line" aria-hidden="true"></i><svg class="ink" viewBox="0 0 200 116" aria-hidden="true">${INK[id] ?? ''}</svg><b>${name}</b><span>${note}</span></span><i class="leaf-back" aria-hidden="true"></i><i class="leaf-shade" aria-hidden="true"></i></a>`,
  )
  .join('')}</nav><i class="fold-train" aria-hidden="true" hidden></i></div></dialog>`;

// at home the page goes on for a while after the footer is up: the day goes by behind it
const footer = (c: Ctx): string =>
  `<div class="${c.page === 'home' ? 'tail' : ''}"><footer class="foot"><p class="foot-line">${c.t.foot.line}</p><table><caption>${c.t.foot.week}</caption><tbody>${c.t.foot.rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><p class="foot-demo"><a href="mailto:${c.t.foot.mail}">${c.t.foot.mail}</a><br>${c.t.foot.demo}</p></footer></div>`;

/** Snow in front of the first picture. It falls from the first paint on, whatever the page is still busy with. */
const FLURRY = `<div class="flurry">${[...Array(44).keys()]
  .map((i) => {
    const r = (n: number): number => {
      const x = Math.sin((i + 1) * n) * 43758.5453;
      return x - Math.floor(x);
    };
    // near flakes are large, soft and fast; most are far away
    const near = r(12.9898) ** 1.9;
    const [size, time] = [2.6 + near * 9, 7.6 - near * 5];
    return `<i style="--x:${(r(78.233) * 122).toFixed(1)}%;--s:${size.toFixed(1)}px;--d:${time.toFixed(1)}s;--r:-${(r(37.719) * time).toFixed(1)}s;--o:${(0.85 - near * 0.4).toFixed(2)}"></i>`;
  })
  .join('')}</div>`;

/** The station clock. Its last figure is still the old one while the train waits for the signal. */
const clock = (t: string): string =>
  `${t.slice(0, 2)}<span class="colon">:</span>${t.slice(3, -1)}<span class="tick" data-was="${Number(t.slice(-1)) - 1}">${t.slice(-1)}</span>`;

const home = (c: Ctx): string => {
  const { t } = c;
  const stop = (i: number, body: string): string =>
    `<section class="stop stop-${i}" id="stop-${i}" data-stop="${i}">${body}</section>`;
  return `<div class="scene" aria-hidden="true"><picture class="still"><source vite-ignore media="(max-aspect-ratio: 4/5)" srcset="${c.root}stills/valley-tall.webp"><img vite-ignore src="${c.root}stills/valley.webp" alt="" loading="lazy"></picture><picture class="still still-first"><source vite-ignore media="(max-aspect-ratio: 4/5)" srcset="${c.root}stills/first-tall.webp"><img vite-ignore src="${c.root}stills/first.webp" alt="" loading="lazy"></picture><video class="film" data-film muted playsinline preload="none" disablepictureinpicture tabindex="-1"><source vite-ignore data-src="${c.root}stills/leave.webm" type="video/webm"><source vite-ignore data-src="${c.root}stills/leave.mp4" type="video/mp4"></video><canvas data-stage></canvas>${FLURRY}</div>
<main id="main" class="night">
${stop(0, `<div class="slip plate"><i class="bolt"></i><i class="bolt"></i><i class="bolt"></i><i class="bolt"></i><h1><span class="vh">${t.hero.vh} </span><span class="run"><span>${t.hero.a}</span> <time>${clock(t.hero.at)}</time></span> <span class="run"><span>${t.hero.b}</span> <time>${t.hero.bt}</time></span></h1><p>${t.hero.line}</p><p class="berth" data-live data-berth hidden><b></b><span></span></p></div>`)}
${stop(1, `<div class="slip card away"><h2>${t.dinner.title}</h2><p><span class="roomy">${t.dinner.dishes} </span>${t.dinner.body}</p><p><a class="line-link" href="${link(c, 'dining')}">${t.dinner.link}</a></p></div>`)}
${stop(2, `<div class="slip strip away"><div class="strip-text"><h2>${t.pick.title}</h2><p>${t.pick.body}</p></div>${kinds(c, 'pick')}<p class="strip-more"><span data-live data-kind-line>${t.kinds.four.line}</span></p><p class="vh" role="status" data-live data-kind-status></p></div>`)}
${stop(3, `<div class="slip sheet away"><h2>${t.pass.title}</h2><table class="nights"><caption>${t.pass.caption}</caption><thead><tr><th scope="col">${t.pass.night}</th>${KINDS.map((k) => `<th scope="col"><span class="long">${t.kinds[k].name}</span><span class="short">${t.kinds[k].short ?? t.kinds[k].name}</span></th>`).join('')}</tr></thead><tbody data-live data-nights><tr><td colspan="4">${KINDS.map((k) => `${t.kinds[k].name} ${t.kinds[k].from}`).join(', ')}</td></tr></tbody></table><p class="small">${t.pass.note}</p></div>`)}
${stop(4, `<div class="slip sign away"><h2>${t.light.title}</h2><p>${t.light.body}</p></div>`)}
${stop(5, `<div class="slip arrive away"><h2>${t.sea.title.replace(/\. /, '. <span>').concat('</span>')}</h2><p class="own" data-live data-own hidden></p><form class="arrive-form" action="${link(c, 'booking')}" method="get"><label for="who">${t.sea.label}</label><input id="who" name="name" autocomplete="name" maxlength="28"><button class="punch" type="submit" data-book><span>${t.sea.go}</span></button></form></div>`)}
</main>${footer(c)}
<section class="ledge" aria-label="${t.night}"><div class="ledge-lamp idle"><button type="button" class="lamp" disabled data-lamp aria-pressed="false" data-on="${esc(t.lamp.on)}" data-off="${esc(t.lamp.off)}" aria-label="${t.lamp.label}"><i aria-hidden="true"></i></button><p class="clock" aria-hidden="true"><time data-live data-clock>${clock('21:04')}</time><span data-live data-lamp-text>${t.lamp.off}</span></p></div>
<nav class="line" aria-label="${t.night}"><ol>${t.stops.map(([time, name], i) => `<li><a href="#stop-${i}" data-goto="${i}"${i === 0 ? ' aria-current="step"' : ''}><time>${time}</time><span>${name}</span></a></li>`).join('')}</ol><i class="line-way" aria-hidden="true"><i class="line-train"></i></i></nav>
${ticket(c)}</section>`;
};

const bar = (c: Ctx): string =>
  `<section class="ledge ledge-short" aria-label="${c.t.menu.open}"><p class="ledge-note">${c.t.hero.a} ${c.t.hero.at}<br>${c.t.hero.b} ${c.t.hero.bt}</p>${c.page === 'booking' ? '' : ticket(c)}</section>`;

const compartments = (
  c: Ctx,
): string => `<main id="main" class="page"><div class="page-head"><h1>${c.t.compartments.title}</h1><p>${c.t.compartments.lead}</p></div>
${KINDS.map((k) => {
  const v = c.t.kinds[k];
  return `<article class="room room-${k}"><img vite-ignore src="${c.root}textures/room-${k}.webp" width="1440" height="1080" alt="${esc(v.alt)}"${k === 'seat' ? '' : ' loading="lazy"'}><div class="room-text"><h2>${v.name}</h2><p class="room-price">${v.from}</p><p>${v.line}</p><table><tbody>${v.facts.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><a class="punch" data-book="${k}" href="${link(c, 'booking')}?kind=${k}"><span>${c.t.compartments.choose}</span></a></div></article>`;
}).join('')}</main>${footer(c)}${bar(c)}`;

/** The profile is drawn from real numbers: x is the time of night, y the height above the sea. */
const profile = (c: Ctx): string => {
  const xs = [30, 262, 505, 790, 1068, 1260];
  const top = (m: number): number => Math.round(330 - (m / 1310) * 230);
  const hs = c.t.route.heights;
  const pts = hs.map(([, , m], i): [number, number] => [xs[i] ?? 0, top(m)]);
  const land =
    'M0 268L30 258L90 236L150 262L262 230L320 150L372 190L430 178L505 198L560 92L610 128L668 104L716 116L770 92L842 120L896 118L950 188L1010 196L1068 268L1130 250L1190 300L1260 326H1300V390H0Z';
  const label = ([x, y]: [number, number], i: number): string => {
    const [a, b, m] = hs[i] ?? ['', '', 0];
    const end = i === 0 ? 'start' : i === 5 ? 'end' : 'middle';
    return `<g><circle cx="${x}" cy="${y}" r="8"/><text x="${x}" y="${i === 3 ? y - 46 : y + 38}" text-anchor="${end}" class="t">${a}</text><text x="${x}" y="${i === 3 ? y - 22 : y + 62}" text-anchor="${end}">${b}, ${m} ${c.lang === 'ru' ? 'м' : 'm'}</text></g>`;
  };
  return `<svg class="profile" viewBox="0 0 1300 440" role="img" aria-label="${esc(c.t.route.mapLabel)}"><path class="mass" d="${land}"/><path class="rail" d="M${pts.map((p) => p.join(' ')).join('L')}"/>${pts.map(label).join('')}</svg>`;
};

const route = (c: Ctx): string =>
  `<main id="main" class="page page-route"><div class="page-head"><h1>${c.t.route.title}</h1><p>${c.t.route.lead}</p></div><div class="profile-wrap" tabindex="0" role="group" aria-label="${esc(c.t.route.mapLabel)}">${profile(c)}</div><table class="facts"><tbody>${c.t.route.facts.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></main>${footer(c)}${bar(c)}`;

const dining = (c: Ctx): string =>
  `<main id="main" class="page page-dining"><div class="table-top"><img vite-ignore src="${c.root}textures/dinner.webp" width="1600" height="900" alt="${esc(c.t.dining.alt)}" fetchpriority="high"></div><div class="page-head"><h1>${c.t.dining.title}</h1><p>${c.t.dining.lead}</p></div><div class="menus">${c.t.dining.blocks.map((b) => `<section><h2>${b.title}</h2><ul>${b.rows.map(([a, p]) => `<li><span>${a}</span>${p ? `<b>${p}</b>` : ''}</li>`).join('')}</ul></section>`).join('')}</div><p class="page-note">${c.t.dining.note}</p></main>${footer(c)}${bar(c)}`;

const booking = (c: Ctx): string => {
  const b = c.t.booking;
  const field = (id: string, label: string, input: string): string =>
    `<div class="field"><label for="${id}">${label}</label>${input}<p data-live class="error" id="${id}-error" role="alert"></p></div>`;
  return `<main id="main" class="page page-booking"><div class="page-head"><h1 tabindex="-1">${b.title}</h1><p>${b.demo}</p></div><noscript><p class="page-note">${b.nojs}</p></noscript>
<div class="desk"><form class="form" data-form novalidate><div class="row">${field('way', b.way, `<select id="way" name="way"><option value="zt">${b.ways[0]}</option><option value="tz">${b.ways[1]}</option></select>`)}${field('date', b.date, `<input id="date" name="date" type="date" aria-describedby="date-error">`)}${field('people', b.people, `<select id="people" name="people">${[1, 2, 3, 4].map((n) => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}</div>
<p class="when" data-live data-when></p><div class="full" role="status" data-live data-full></div>${kinds(c, 'kind')}<p data-live data-kind-line>${c.t.kinds.four.line}</p>
<fieldset class="places" data-places-set><legend>${b.places}</legend><div class="places-list" data-live data-places></div><p data-live class="error" id="places-error" role="alert"></p></fieldset>
<div class="row">${field('name', b.name, `<input id="name" name="name" autocomplete="name" maxlength="28" aria-describedby="name-error">`)}${field('email', b.email, `<input id="email" name="email" type="email" autocomplete="email" aria-describedby="email-error">`)}${field('food', b.food, `<input id="food" name="food" maxlength="60" aria-describedby="food-error">`)}</div>
<dl class="sum" data-live data-sum></dl><p class="error error-pay" role="alert" tabindex="-1" data-live data-pay-error></p><p class="why" id="why" data-live data-why hidden></p><button class="punch punch-big" type="submit" data-pay aria-describedby="why"><span data-live data-pay-text>${b.pay}</span></button><p class="small">${b.demo}</p>
<details><summary>${b.controls}</summary><label class="check"><input type="checkbox" data-decline> ${b.decline}</label></details></form>
<div class="view" aria-hidden="true">${KINDS.map((k) => `<img vite-ignore data-view="${k}" class="${k === 'four' ? 'on' : ''}" src="${c.root}textures/room-${k}.webp" width="1440" height="1080" alt="" loading="lazy">`).join('')}</div></div>
<div class="done" data-done hidden tabindex="-1"><h2>${b.done.title}</h2><div class="printed" data-live data-printed></div><p>${b.done.note}</p><p class="done-acts"><a class="line-link" href="${link(c, 'home')}">${b.done.home}</a> <button type="button" class="line-link" data-change>${b.done.change}</button> <button type="button" class="line-link" data-again>${b.done.again}</button></p></div></main>${footer(c)}${bar(c)}`;
};

const missing = (c: Ctx): string =>
  `<div class="scene" aria-hidden="true"><picture class="still"><img vite-ignore src="${c.root}stills/berth${c.lang === 'ru' ? '-ru' : ''}.webp" alt=""></picture><canvas data-stage></canvas></div><main id="main" class="lost"><div class="slip plate"><i class="bolt"></i><i class="bolt"></i><i class="bolt"></i><i class="bolt"></i><h1>${c.t.missing.title}</h1><p>${c.t.missing.body}</p><p><a class="punch" href="${c.home || './'}"><span>${c.t.missing.back}</span></a></p></div></main>`;

const BODY: Record<PageId, (c: Ctx) => string> = {
  home,
  compartments,
  route,
  dining,
  booking,
  missing,
};

// Back leads to the place that was left, before the page is seen.
const BACK = `(function(s,t,y){try{t=performance.getEntriesByType('navigation')[0].type;
y=sessionStorage.getItem('couchette:y:'+(s&&s.id||/back|reload/.test(t)&&location.pathname))}catch(e){}
y=+(y||s&&s.y||0);if(y)scrollTo(0,y)})(history.state)`;

// Runs before anything is painted: language of a first visit, the closed door, and what the browser can do.
const boot = (
  page: PageId,
  lang: Lang,
): string => `(function(d,w){var h=d.documentElement;h.classList.add('js');
try{w.history.scrollRestoration='manual'}catch(e){}
try{var s=w.localStorage.getItem('couchette:lang');}catch(e){s=null}
${
  lang === 'en' && page !== 'missing'
    ? `var ref='';try{ref=d.referrer&&new URL(d.referrer).host===w.location.host?'in':''}catch(e){}
if(!ref&&(s==='ru'||(!s&&/^ru\\b/i.test(w.navigator.language||'')))&&!/[?&]lang=en/.test(w.location.search)){w.location.replace(h.dataset.root+'ru/${PATHS[page]}'+w.location.search+w.location.hash);}`
    : ''
}
try{if(w.sessionStorage.getItem('couchette:door')==='1')h.classList.add('door-shut')}catch(e){}
${
  page === 'home'
    ? `var been=0;try{been=w.sessionStorage.getItem('couchette:intro')}catch(e){}
var fresh=!been&&!w.location.hash&&!(w.history.state&&w.history.state.id)&&!w.matchMedia('(prefers-reduced-motion: reduce)').matches&&!!w.WebGL2RenderingContext;
if(fresh)h.classList.add('arriving','drifts');
var n=(fresh?'first':'valley')+(w.innerWidth/w.innerHeight<=.8?'-tall':'');
h.style.setProperty('--haze','url(data:image/webp;base64,'+${JSON.stringify(HAZE)}[n]+')');
var l=d.createElement('link');l.rel='preload';l.as='image';l.fetchPriority='high';l.href=h.dataset.root+'stills/'+n+'.webp';d.head.appendChild(l);`
    : ''
}})(document,window)`;

export function render(page: PageId, lang: Lang): string {
  const t = COPY[lang];
  const deep = (lang === 'ru' ? 1 : 0) + (page === 'home' || page === 'missing' ? 0 : 1);
  const root = deep ? '../'.repeat(deep) : './';
  const up = page === 'home' || page === 'missing' ? '' : '../';
  const c: Ctx = { t, lang, page, root, home: up };
  // A lost page is served from any depth, so it has to work out where the site starts.
  const base =
    page === 'missing'
      ? `<script>(function(){var l=location,g=/\\.github\\.io$/.test(l.hostname),r=g?'/'+l.pathname.split('/')[1]+'/':'/';var ru=/\\/ru\\//.test(l.pathname);try{ru=ru||localStorage.getItem('couchette:lang')==='ru'}catch(e){}
document.write('<base href="'+r+'${lang === 'ru' ? 'ru/' : ''}">');${lang === 'en' ? `if(ru)l.replace(r+'ru/404.html')` : ''}})()</script>`
      : '';
  return `<!doctype html>
<html lang="${t.htmlLang}" data-root="${root}" data-page="${page}">
<head>
<meta charset="utf-8">
<style>html{background:#071a1a}</style>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${base}<title>${t.titles[page]}</title>
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#0a3331">
<meta property="og:title" content="${esc(t.titles[page])}">
<meta property="og:description" content="${esc(t.description)}">
<meta vite-ignore property="og:image" content="${SITE}stills/cover.jpg">
<link vite-ignore rel="icon" href="${root}icon.svg" type="image/svg+xml">
${page === 'missing' ? '<meta name="robots" content="noindex">' : `<link vite-ignore rel="alternate" hreflang="en" href="${root}${PATHS[page]}"><link vite-ignore rel="alternate" hreflang="ru" href="${root}ru/${PATHS[page]}">`}
${(lang === 'ru' ? ['overpass-c', 'overpass'] : ['overpass']).map((f) => `<link vite-ignore rel="preload" href="${root}fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('')}
<script>${boot(page, lang)}</script>
<link rel="stylesheet" href="/src/styles/main.css">
<script type="module" src="/src/main.ts"></script>
</head>
<body class="is-${page}">
${header(c)}
${BODY[page](c)}
${menu(c)}
<script>${BACK}</script>
<p class="vh" role="status" data-live data-spoken></p>
<div class="door" aria-hidden="true"><b>7</b><i></i></div>
</body>
</html>`;
}
