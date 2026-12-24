import { expect, test, type Page } from '@playwright/test';

/** Which of the six stills the picture on screen comes closest to. */
async function looksLike(page: Page): Promise<string> {
  // the picture alone: papers and signs come and go over it
  const bare = await page.screenshot({
    style: '.stop,.top,.ledge,.advice{visibility:hidden!important}',
  });
  const shot = `data:image/png;base64,${bare.toString('base64')}`;
  return page.evaluate(async (shot) => {
    const [W, H] = [24, 14];
    const read = async (src: string, cover: boolean): Promise<Uint8ClampedArray> => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const scene = document.querySelector<HTMLElement>('.scene');
      const [w, h] = [innerWidth, scene?.offsetHeight ?? innerHeight];
      const s = cover ? Math.max(w / img.width, h / img.height) : w / img.width;
      const [x, y] = cover ? [(w - img.width * s) / 2, (h - img.height * s) / 2] : [0, 0];
      const c = document.createElement('canvas');
      [c.width, c.height] = [W, H];
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.setTransform(W / w, 0, 0, H / h, 0, 0);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, x, y, img.width * s, img.height * s);
      return g.getImageData(0, 0, W, H).data;
    };
    const seen = await read(shot, false);
    const tall = innerWidth / innerHeight <= 0.8 ? '-tall' : '';
    const root = document.documentElement.dataset.root ?? './';
    let best = ['', Infinity] as [string, number];
    for (const name of ['valley', 'berth', 'twin', 'pass', 'dawn', 'sea']) {
      const own = await read(new URL(`stills/${name}${tall}.webp`, root).href, true);
      const off = own.reduce((sum, v, i) => sum + Math.abs(v - (seen[i] ?? 0)), 0);
      if (off < best[1]) best = [name, off];
    }
    return best[0];
  }, shot);
}

test('every stop has its own picture from the first moment', async ({ page }) => {
  test.skip(process.platform !== 'darwin', 'a processor that draws the scene has no first moment');
  test.setTimeout(150_000);
  const NAMES = ['valley', 'berth', 'twin', 'pass', 'dawn', 'sea'];
  await page.route(/\/models\/room-/, () => undefined);
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/live|flat/, { timeout: 60_000 });
  const html = page.locator('html');
  test.skip(/flat/.test((await html.getAttribute('class')) ?? ''), 'needs a graphics card');
  // only the valley is built: a still stands in for every other stop
  for (const i of [5, 3, 1, 4, 2, 0]) {
    await page.locator('[data-goto]').nth(i).click();
    await page.waitForTimeout(150);
    if (i) expect(await looksLike(page), `stop ${i} after 150 ms`).toBe(NAMES[i]);
    await page.waitForTimeout(850);
    expect(await looksLike(page), `stop ${i} after a second`).toBe(NAMES[i]);
  }
  await page.unrouteAll();
  await page.reload();
  await expect(html).toHaveClass(/whole/, { timeout: 90_000 });
  // a steamed pane is not like the wiped one of its still, so stop 1 is left to the eye
  for (const i of [4, 2, 5, 3, 0]) {
    await page.locator('[data-goto]').nth(i).click();
    await page.waitForTimeout(1500);
    expect(await looksLike(page), `stop ${i}, built`).toBe(NAMES[i]);
  }
});
