import { calm, chip, $ } from './dom';

/** The halt at the wrong address: the same window, one lamp goes by, nobody stops. */
export async function lost(): Promise<void> {
  const canvas = $<HTMLCanvasElement>('[data-stage]');
  if (!chip()) return;
  const { Stage } = await import('../gl/stage');
  const tall = innerWidth / innerHeight < 0.8;
  const s = new Stage({ canvas, tall, few: innerWidth < 760, still: calm.matches, intro: 'none' });
  s.lonely = true;
  let gone = false;
  // without the graphics card the still picture underneath is the page
  canvas.addEventListener('webglcontextlost', () => {
    gone = true;
    document.documentElement.classList.remove('live');
    document.documentElement.classList.add('flat');
  });
  const fit = (): void => s.resize(innerWidth, innerHeight);
  fit();
  addEventListener('resize', fit);
  await s.loadFirst();
  s.depart();
  await s.rest;
  s.u = s.target = 1;
  let last = performance.now();
  const tick = (t: number): void => {
    if (gone) return;
    s.frame((t - last) / 1000);
    last = t;
    if (!document.hidden && !calm.matches) requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (!document.hidden) requestAnimationFrame(tick);
  });
  addEventListener('pointermove', (e) => {
    const x = (e.clientX / innerWidth) * 2 - 1;
    const y = 1 - (e.clientY / innerHeight) * 2;
    s.point(x, y);
    const on = s.touch(x, y);
    if (on) s.fog.wipe(on.u, on.v, 0.07);
  });
  requestAnimationFrame(tick);
  document.documentElement.classList.add('live');
}
