import { calm, $ } from './dom';

/** The halt at the wrong address: the same window, one lamp goes by, nobody stops. */
export async function lost(): Promise<void> {
  const canvas = $<HTMLCanvasElement>('[data-stage]');
  if (
    !document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  )
    return;
  const { Stage } = await import('../gl/stage');
  const tall = innerWidth / innerHeight < 0.8;
  const s = new Stage({ canvas, tall, few: innerWidth < 760, still: calm.matches, intro: false });
  s.lonely = true;
  const fit = (): void => s.resize(innerWidth, innerHeight);
  fit();
  addEventListener('resize', fit);
  await s.loadFirst();
  await s.rest;
  s.u = s.target = 1;
  let last = performance.now();
  const tick = (t: number): void => {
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
    if (on) s.fog.wipe(on.u, on.v);
  });
  requestAnimationFrame(tick);
  document.documentElement.classList.add('live');
}
