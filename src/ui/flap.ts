import { calm, clamp } from './dom';

/**
 * A split-flap board made of whatever text is on the screen. Before and after the words change we
 * note where every line stands; the lines that differ become rows of cells, and each cell drops its
 * upper half over the lower one. One canvas draws them all, so the page itself is laid out twice
 * and never touched again while the flaps fall.
 */
interface Line {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  font: string;
  space: string;
  ink: string;
  ground: string;
}
interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  at: number;
  rolls: number;
  done: boolean;
}
interface Row {
  x: number;
  y: number;
  right: number;
  foot: number;
  size: number;
}

const FALL = 150;
const RIPPLE = 430;

const ground = (e: Element | null): string => {
  for (let n = e; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && c !== 'transparent' && !c.endsWith(', 0)')) return c;
  }
  return '#0a3331';
};

/** Every visible line of text with its place and its look. All reads, no writes. */
function lines(): Line[] {
  const out: Line[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const [W, H] = [innerWidth, innerHeight];
  const seen = new Map<Element, { style: CSSStyleDeclaration; ground: string } | null>();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const host = n.parentElement;
    const text = n.nodeValue ?? '';
    if (!host || !text.trim() || host.closest('script,style,select,dialog,.vh,.away,.door'))
      continue;
    range.selectNodeContents(n);
    const box = range.getBoundingClientRect();
    if (box.width < 2 || box.bottom < 0 || box.top > H || box.right < 0 || box.left > W) continue;
    let look = seen.get(host);
    if (look === undefined) {
      const style = getComputedStyle(host);
      look = style.visibility === 'hidden' ? null : { style, ground: ground(host) };
      seen.set(host, look);
    }
    if (!look) continue;
    const top = document.elementFromPoint(
      clamp(box.left + box.width / 2, 1, W - 2),
      clamp(box.top + box.height / 2, 1, H - 2),
    );
    if (top && !top.contains(host) && !host.contains(top) && !top.matches('input,.punch,.lamp'))
      continue;
    const { style } = look;
    const svg = host instanceof SVGElement;
    const size = parseFloat(style.fontSize);
    let line: Line | null = null;
    // words that share a top edge stand on one line
    for (const m of text.matchAll(/\S+/g)) {
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      if (r.bottom < -4 || r.top > H + 4 || !r.width) continue;
      if (line && Math.abs(line.y - r.top) < r.height * 0.5) {
        line.text += ` ${m[0]}`;
        line.w = r.right - line.x;
        continue;
      }
      line = {
        text: m[0],
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
        size: svg ? size * (r.height / (size * 1.27)) : size,
        font: `${style.fontWeight} @px ${style.fontFamily}`,
        space: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing,
        ink: svg ? style.fill : style.color,
        ground: look.ground,
      };
      out.push(line);
    }
  }
  return out;
}

export class Board {
  private readonly before = lines();
  private raf = 0;
  private stop: (() => void) | null = null;

  /** Call once the new words are in place. Resolves when the last flap has fallen. */
  play(): Promise<void> {
    if (calm.matches) return Promise.resolve();
    const after = lines();
    const key = (l: Line): string => `${Math.round(l.x)}|${Math.round(l.y)}|${l.text}`;
    const [a, b] = [new Set(this.before.map(key)), new Set(after.map(key))];
    const gone = this.before.filter((l) => !b.has(key(l)));
    const come = after.filter((l) => !a.has(key(l)));
    const all = [...come, ...gone];
    if (!all.length) return Promise.resolve();
    const cells = this.cut(all);
    const [W, H] = [innerWidth, innerHeight];
    const dpr = Math.min(2, devicePixelRatio || 1);
    const sheet = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [Math.round(W * dpr), Math.round(H * dpr)];
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.scale(dpr, dpr);
      return [c, g];
    };
    const print = (g: CanvasRenderingContext2D, list: Line[]): void => {
      for (const l of [...gone, ...come]) {
        g.fillStyle = l.ground;
        g.fillRect(l.x - 1, l.y, l.w + 3, l.h);
      }
      g.textBaseline = 'alphabetic';
      for (const l of list) {
        g.font = l.font.replace('@', l.size.toFixed(2));
        g.letterSpacing = l.space;
        g.fillStyle = l.ink;
        const m = g.measureText(l.text);
        const [up, down] = [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent];
        g.fillText(l.text, l.x, l.y + (l.h - up - down) / 2 + up);
      }
    };
    const [old, og] = sheet();
    const [now, ng] = sheet();
    print(og, gone);
    print(ng, come);
    const [c, g] = sheet();
    c.className = 'flaps';
    c.setAttribute('aria-hidden', 'true');
    document.body.append(c);

    /** Draws one half of a cell, squeezed towards the hinge by k. */
    const half = (src: HTMLCanvasElement, q: Cell, up: boolean, k: number, dim: number): void => {
      const h = q.h / 2;
      const y = up ? q.y : q.y + h;
      const to = up ? q.y + h * (1 - k) : y;
      g.drawImage(src, q.x * dpr, y * dpr, q.w * dpr, h * dpr, q.x, to, q.w, h * k);
      if (dim <= 0.01) return;
      g.globalAlpha = dim;
      g.fillStyle = '#04100f';
      g.fillRect(q.x, to, q.w, h * k);
      g.globalAlpha = 1;
    };
    const end = Math.max(...cells.map((q) => q.at + q.rolls * FALL));
    const t0 = performance.now();
    return new Promise((ok) => {
      this.stop = (): void => {
        cancelAnimationFrame(this.raf);
        c.remove();
        // gives the memory back at once; Safari complains about a canvas without any size
        for (const q of [c, old, now]) q.width = q.height = 1;
        this.stop = null;
        ok();
      };
      const frame = (t: number): void => {
        const ms = t - t0;
        if (ms > end + 20) return this.stop?.();
        this.raf = requestAnimationFrame(frame);
        for (const q of cells) {
          if (q.done) continue;
          const p = clamp((ms - q.at) / FALL, 0, q.rolls);
          g.clearRect(q.x - 0.5, q.y - 0.5, q.w + 1, q.h + 1);
          if (p >= q.rolls) {
            q.done = true;
            continue;
          }
          const roll = Math.floor(p);
          const f = p - roll;
          const k = f * f * (1.6 - 0.6 * f);
          // the middle roll shows some other letters going by: a neighbour's cell from the old board
          const from = roll === 0 ? old : now;
          const to = roll === q.rolls - 1 ? now : old;
          half(to, q, true, 1, 0);
          half(from, q, false, 1, 0.12 * k);
          const turn = Math.cos(k * Math.PI);
          if (turn > 0) half(from, q, true, Math.max(0.02, turn), 0.35 * (1 - turn));
          else half(to, q, false, Math.max(0.02, -turn), 0.5 * (1 + turn));
          g.fillStyle = '#04100f';
          g.globalAlpha = 0.34;
          g.fillRect(q.x, q.y + q.h / 2 - 0.5, q.w, 1);
          g.fillRect(q.x + q.w - 0.5, q.y, 0.5, q.h);
          g.globalAlpha = 1;
        }
      };
      this.raf = requestAnimationFrame(frame);
      frame(t0);
    });
  }

  finish(): void {
    this.stop?.();
  }

  /** Large letters get a flap each, small print shares one between a few words. */
  private cut(all: Line[]): Cell[] {
    // an old line and the new one in its place are rarely equally long: one row of cells serves both
    const rows: Row[] = [];
    for (const l of [...all].sort((a, b) => a.x - b.x)) {
      const [x, y, right, foot] = [l.x - 2, l.y, l.x + l.w + 2, l.y + l.h];
      const r = rows.find(
        (q) => x < q.right + 3 && Math.min(foot, q.foot) - Math.max(y, q.y) > 0.45 * l.h,
      );
      if (!r) rows.push({ x, y, right, foot, size: l.size });
      else {
        r.right = Math.max(r.right, right);
        r.y = Math.min(r.y, y);
        r.foot = Math.max(r.foot, foot);
      }
    }
    const cells: Cell[] = [];
    for (const r of rows) {
      const big = r.size >= 30;
      const n = Math.max(
        1,
        Math.round((r.right - r.x) / (big ? r.size * 0.62 : Math.max(46, r.size * 4.2))),
      );
      const w = (r.right - r.x) / n;
      for (let i = 0; i < n; i++) {
        const x = r.x + i * w;
        const noise = Math.abs(Math.sin(x * 12.9 + r.y * 4.1));
        cells.push({
          x,
          y: r.y,
          w,
          h: r.foot - r.y,
          at: clamp((x + w / 2) / innerWidth) * RIPPLE + noise * 70,
          rolls: big ? 2 : 1,
          done: false,
        });
      }
    }
    return cells;
  }
}
