/** A long job written as a generator: every `yield` is a place where the page may draw a frame. */
export type Job<T> = Generator<void, T, void>;

const breathe = (): Promise<void> =>
  new Promise((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => ok();
    c.port2.postMessage(0);
  });

/** Runs a job in slices of a few milliseconds, so building a valley never costs a frame. */
export async function sliced<T>(job: Job<T>, budget = 5): Promise<T> {
  let until = performance.now() + budget;
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
    if (performance.now() < until) continue;
    await breathe();
    until = performance.now() + budget;
  }
}
