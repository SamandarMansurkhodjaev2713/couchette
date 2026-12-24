import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['', 'compartments/', 'route/', 'dining/', 'booking/'];

/** Collects everything the page complains about; every test ends by looking at it. */
function listen(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}
const goto = async (page: Page, i: number): Promise<void> => {
  await page.evaluate((n) => {
    const s = document.querySelectorAll<HTMLElement>('.stop')[n];
    scrollTo({ top: n && s ? s.offsetTop + 40 : 0, behavior: 'instant' });
  }, i);
};
async function pay(page: Page): Promise<void> {
  await page.locator('#name').fill('Anna Keller');
  await page.locator('#email').fill('anna@example.com');
  await page.locator('[data-pay]').click();
}

for (const lang of ['', 'ru/'])
  for (const path of PAGES)
    test(`page /${lang}${path} is readable, quiet and accessible`, async ({ page }) => {
      const errors = listen(page);
      await page.goto(`./${lang}${path}`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang ? 'ru' : 'en');
      await expect(page.locator('h1')).toBeVisible();
      const axe = await new AxeBuilder({ page }).exclude('canvas').analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      expect(errors).toEqual([]);
    });

test('mouse: from the first screen to a printed ticket', async ({ page }) => {
  const errors = listen(page);
  await page.goto('./');
  await page.locator('[data-ticket]').click();
  await expect(page).toHaveURL(/booking/);
  await expect(page.locator('[data-pay]')).toBeEnabled();
  await pay(page);
  await expect(page.locator('[data-done]')).toBeVisible();
  await expect(page.locator('[data-printed]')).toContainText('Anna Keller');
  expect(errors).toEqual([]);
});

test('keyboard: skip link, form, ticket', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile || browserName === 'webkit', 'Tab stops on links are a system setting there');
  await page.goto('./');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/booking/);
  await page.locator('#name').focus();
  await page.keyboard.type('Anna Keller');
  await page.keyboard.press('Tab');
  await page.keyboard.type('anna@example.com');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-done]')).toBeVisible();
});

test('form: mistakes are named, a declined payment keeps everything', async ({ page }) => {
  await page.goto('./booking/');
  await page.locator('[data-pay]').click();
  await expect(page.locator('#name-error')).not.toBeEmpty();
  await expect(page.locator('#name')).toBeFocused();
  await page.locator('#name').fill('Anna Keller');
  await page.locator('#email').fill('anna');
  await page.locator('[data-pay]').click();
  await expect(page.locator('#email-error')).not.toBeEmpty();
  await page.locator('summary').click();
  await page.locator('[data-decline]').check();
  await pay(page);
  await expect(page.locator('[data-pay-error]')).toBeVisible();
  await expect(page.locator('#name')).toHaveValue('Anna Keller');
  await page.locator('[data-pay]').click();
  await expect(page.locator('[data-done]')).toBeVisible();
});

test('the lit window, the ticket and the form agree', async ({ page }) => {
  await page.goto('./');
  await goto(page, 2);
  await expect(page.locator('#stop-2 .slip')).toBeInViewport({ ratio: 0.95 });
  await page.locator('[name=pick][value=two]').check({ force: true });
  await expect(page.locator('[data-ticket-kind]')).toHaveText('Sleeper for two');
  await page.locator('[data-ticket]').click();
  await expect(page.locator('[name=kind][value=two]')).toBeChecked();
});

test('timetable opens, closes with Escape and gives the focus back', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-menu]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.leaf').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.fold')).toBeHidden();
  await expect(page.locator('[data-menu]')).toBeFocused();
});

test('timetable changes its mind halfway without getting stuck', async ({ page }) => {
  await page.goto('./route/');
  const button = page.locator('[data-menu]');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(180);
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('dialog.fold')).toBeHidden();
  await button.click();
  await expect(page.locator('dialog.fold')).toHaveClass(/flat-out/);
  await expect(page.locator('.leaf[aria-current=page] b')).toHaveText('Route');
  await page.locator('.leaf').nth(4).click();
  await expect(page).toHaveURL(/\/booking\/$/);
});

test('the board turns to the other language in place and back again', async ({ page }) => {
  const errors = listen(page);
  await page.goto('./booking/?kind=two');
  await page.evaluate(() => ((window as unknown as { kept: boolean }).kept = true));
  await page.locator('#name').fill('Anna Keller');
  await page.locator('[data-lang]').click();
  await expect(page).toHaveURL(/\/ru\/booking\/\?kind=two$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page).toHaveTitle(/Билет/);
  await expect(page.locator('h1')).toHaveText('Купить билет');
  await expect(page.locator('#name')).toHaveValue('Anna Keller');
  await expect(page.locator('[name=kind][value=two]')).toBeChecked();
  await expect(page.locator('[data-pay-text]')).toContainText('Оплатить');
  await expect(page.locator('[data-lang]')).toBeFocused();
  await expect(page.locator('[data-spoken]')).toHaveText('Страница на русском');
  // files named from the old address must still be found from the new one
  const icon = await page.locator('link[rel=icon]').evaluate((l) => (l as HTMLLinkElement).href);
  expect((await page.request.get(icon)).status()).toBe(200);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-pay-text]')).toContainText('Pay');
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);
  await expect(page.locator('.flaps')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('an impatient visitor gets the finished picture at once', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/live/, { timeout: 30_000 });
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('html')).not.toHaveClass(/arriving/);
  await page.reload();
  // the second visit has no arrival, only the valley
  await expect(page.locator('html')).not.toHaveClass(/arriving/);
});

test('languages: first visit follows the browser, a chosen link wins', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ locale: 'ru-RU', baseURL: baseURL ?? '' });
  const page = await context.newPage();
  await page.goto('./');
  await expect(page).toHaveURL(/\/ru\/$/);
  await page.locator('[data-lang]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('./route/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await context.close();
});

test('an unknown address leads back', async ({ page }) => {
  const answer = await page.goto('./no/such/halt');
  expect(answer?.status()).toBe(404);
  await page.locator('.lost .punch').click();
  await expect(page.locator('.stop')).toHaveCount(6);
});

test('no WebGL: own frames and the whole text stay', async ({ page }) => {
  const errors = listen(page);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return kind.startsWith('webgl') ? null : Reflect.apply(real, this, [kind, ...rest]);
    } as typeof real;
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/flat/);
  await goto(page, 3);
  await expect(page.locator('.still:not(.still-first) img')).toHaveAttribute('src', /pass/);
  await expect(page.locator('.nights')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a processor pretending to be a graphics chip gets the still frames', async ({ page }) => {
  await page.addInitScript(() => {
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number): unknown {
      return name === 0x9246 || name === this.RENDERER
        ? 'Google SwiftShader'
        : read.call(this, name);
    };
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/flat/);
  await goto(page, 3);
  await expect(page.locator('.still:not(.still-first) img')).toHaveAttribute('src', /pass/);
});

test('a lost graphics card gives still frames and then a new scene', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'headless WebKit has no graphics card to lose');
  const errors = listen(page);
  await page.goto('./');
  const html = page.locator('html');
  await expect(html).toHaveClass(/whole/, { timeout: 30_000 });
  await page.evaluate(() =>
    document
      .querySelector<HTMLCanvasElement>('[data-stage]')
      ?.getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );
  await expect(html).toHaveClass(/flat/);
  await expect(page.locator('.still:not(.still-first) img')).toBeVisible();
  await expect(html).toHaveClass(/live/, { timeout: 30_000 });
  await expect(html).not.toHaveClass(/flat/);
  await expect(page.locator('[data-stage]')).toHaveCount(1);
  expect(errors.filter((e) => !/context/i.test(e))).toEqual([]);
});

test('reduced motion keeps the order and the path', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', baseURL: baseURL ?? '' });
  const page = await context.newPage();
  await page.goto('./');
  for (let i = 0; i < 6; i++) {
    await goto(page, i);
    await expect(page.locator(`#stop-${i} .slip`)).toBeInViewport();
  }
  await context.close();
});

test('blocked storage does not break the way to a ticket', async ({ page }) => {
  const errors = listen(page);
  await page.addInitScript(() => {
    for (const key of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, key, {
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
  });
  await page.goto('./booking/');
  await pay(page);
  await expect(page.locator('[data-done]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('without JavaScript the text and the way to a ticket are there', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '' });
  const page = await context.newPage();
  await page.goto('./');
  await expect(page.locator('#stop-5 h2')).toBeVisible();
  await expect(page.locator('[data-ticket]')).toBeVisible();
  await context.close();
});

test('long Russian words stay on their boards and on the timetable', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the size is fixed in this project');
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 740 });
    for (const path of ['ru/404.html', 'ru/booking/']) {
      await page.goto(`./${path}`);
      if (path.includes('booking')) await page.locator('[data-menu]').click();
      const out = await page.evaluate(() =>
        [...document.querySelectorAll('.plate, .plate h1, .tabs, .fold-head, .fold-head > *')]
          .filter(
            (e) =>
              e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2,
          )
          .map((e) => e.className || e.tagName),
      );
      expect(out, `${width} ${path}`).toEqual([]);
    }
  }
});

test('nothing sticks out sideways at any size', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the size is fixed in this project');
  test.setTimeout(90_000);
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1280, 720],
    [1200, 550],
    [768, 1024],
    [390, 844],
    [360, 740],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(`./${path}`);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, `${width}x${height} /${path}`).toBeLessThanOrEqual(0);
    }
  }
});
