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

const flat = async (page: Page): Promise<boolean> =>
  page.evaluate(() => document.documentElement.classList.contains('flat'));
/** Waits until the whole night is built; false where a machine has no graphics card and shows stills. */
async function built(page: Page): Promise<boolean> {
  test.setTimeout(150_000);
  const ready = await page
    .waitForFunction(() => /whole|flat/.test(document.documentElement.className), null, {
      timeout: 90_000,
    })
    .then(
      () => true,
      () => false,
    );
  // a rented machine draws with its processor and may never get there; on a real computer that is a fault
  if (process.platform === 'darwin') expect(ready).toBe(true);
  test.skip(!ready, 'needs a graphics card');
  return !(await flat(page));
}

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
  await expect(page.locator('[data-ticket-kind]')).toHaveText('Sleeper');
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

test('no address leads out of the site while the language changes', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  // The site lives in a folder, as it does where it is published: a wrong step up is then a step outside.
  const [site, folder] = [new URL(baseURL ?? ''), '/somebody/couchette/'];
  const outside: string[] = [];
  page.on('request', (r) => {
    const { protocol, pathname } = new URL(r.url());
    if (/^http/.test(protocol) && !pathname.startsWith(folder)) outside.push(pathname);
  });
  page.on('response', (r) => void (r.status() >= 400 && outside.push(`${r.status()} ${r.url()}`)));
  await page.route(`**${folder}**`, async (route) => {
    const url = new URL(route.request().url());
    url.pathname = site.pathname + url.pathname.slice(folder.length);
    await route.fulfill({ response: await route.fetch({ url: url.href }) });
  });
  const addresses = (): Promise<string[]> =>
    page.evaluate(() =>
      [...document.querySelectorAll('body [href], body [src], body [srcset]')].map((e) => {
        const to =
          e.getAttribute('srcset') ?? e.getAttribute('src') ?? e.getAttribute('href') ?? '';
        // which still is up depends on the hour, not on the language
        return new URL(to, document.baseURI).pathname.replace(/(stills\/).*/, '$1');
      }),
    );
  const html = page.locator('html');
  for (const path of ['', 'booking/']) {
    await page.goto(`${site.origin}${folder}${path}?lang=en`);
    await expect(html).toHaveAttribute('data-root', /^http/);
    const english = await addresses();
    // looked at on every frame, the ones between two languages too
    await page.evaluate((root) => {
      const strays = new Set<string>();
      Object.assign(window, { strays });
      const look = (): void => {
        for (const a of document.querySelectorAll('a'))
          if (a.protocol !== 'mailto:' && !a.pathname.startsWith(root)) strays.add(a.href);
        requestAnimationFrame(look);
      };
      look();
    }, folder);
    for (const lang of ['ru', 'en', 'ru', 'en']) {
      await page.locator('.top [data-lang]').dblclick();
      await expect(html).toHaveAttribute('lang', lang);
    }
    expect(new URL(page.url()).pathname).toBe(folder + path);
    expect(await addresses()).toEqual(english);
    // a double press was one step, so four steps back lead through all of them
    for (const lang of ['ru', 'en', 'ru', 'en']) {
      await page.goBack();
      await expect(html).toHaveAttribute('lang', lang);
      expect(new URL(page.url()).pathname).toBe(folder + (lang === 'ru' ? 'ru/' : '') + path);
    }
    expect(await addresses()).toEqual(english);
    expect(
      await page.evaluate(() => [...(window as unknown as { strays: Set<string> }).strays]),
    ).toEqual([]);
  }
  expect(outside).toEqual([]);
});

test('the other language keeps the place, the way back and the sign over the door', async ({
  page,
}) => {
  const errors = listen(page);
  const html = page.locator('html');
  const y = (): Promise<number> => page.evaluate(() => Math.round(scrollY));
  const path = (): string => new URL(page.url()).pathname;
  for (const [at, part] of [
    ['', 0.17],
    ['dining/', 1],
    ['compartments/', 0.5],
  ] as const) {
    await page.goto(`./ru/${at}`);
    await page.waitForLoadState('load');
    await page.evaluate((part) => {
      const way = document.documentElement.scrollHeight - innerHeight;
      scrollTo({ top: way * part, behavior: 'instant' });
    }, part);
    await page.waitForTimeout(400);
    const place = await y();
    expect(place).toBeGreaterThan(100);
    await page.locator('.top [data-lang]').click();
    await expect(html).toHaveAttribute('lang', 'en');
    expect(path()).toBe(`/${at}`);
    expect(Math.abs((await y()) - place)).toBeLessThan(120);
    await page.goBack();
    await expect(html).toHaveAttribute('lang', 'ru');
    expect(path()).toBe(`/ru/${at}`);
    await page.waitForTimeout(900);
    expect(Math.abs((await y()) - place)).toBeLessThan(120);
    // the sign leads home in the language somebody is reading, here and after another turn
    await page.locator('.top [data-lang]').click();
    await expect(html).toHaveAttribute('lang', 'en');
    expect(await page.locator('.brand').evaluate((a) => (a as HTMLAnchorElement).pathname)).toBe(
      '/',
    );
    expect(await page.locator('.top [data-lang]').getAttribute('href')).toMatch(
      new RegExp(`/ru/${at}$`),
    );
  }
  expect(errors).toEqual([]);
});

test('the night is there before a single picture has come', async ({ page, browserName }) => {
  // WebKit takes no screenshot while a file is on its way, so there the files are refused
  await page.route(/\/stills\/|\/models\//, (r) =>
    browserName === 'webkit' ? r.abort() : undefined,
  );
  for (const path of ['./', './ru/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toBeVisible();
    const bare = await page.screenshot({
      style: '.night,.top,.ledge,.flurry,.foot{visibility:hidden!important}',
    });
    const light = await page.evaluate(async (shot) => {
      const img = new Image();
      img.src = `data:image/png;base64,${shot}`;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [8, 8];
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.drawImage(img, 0, 0, img.width, img.height * 0.8, 0, 0, 8, 8);
      const d = g.getImageData(0, 0, 8, 8).data;
      return d.reduce((sum, v, i) => sum + (i % 4 === 1 ? v : 0), 0) / 64;
    }, bare.toString('base64'));
    // the empty window is #071a1a
    expect(light).toBeGreaterThan(45);
  }
});

test('the timetable opens with its words, not with the back of the paper', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-menu]').click();
  for (const wait of [600, 900]) {
    await page.waitForTimeout(wait);
    // the printed side is enamel, the back is rose: far less green in it
    const shot = (await page.locator('.leaf').first().screenshot()).toString('base64');
    const green = await page.evaluate(async (shot) => {
      const img = new Image();
      img.src = `data:image/png;base64,${shot}`;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [1, 1];
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, img.width * 0.7, img.height * 0.9, 4, 4, 0, 0, 1, 1);
      return [...g.getImageData(0, 0, 1, 1).data];
    }, shot);
    expect(green[1]).toBeGreaterThan(green[0] ?? 0);
  }
});

test('the timetable hangs over a cleared ledge', async ({ page }) => {
  await page.goto('./');
  const plate = page.locator('.plate');
  await expect(plate).toBeInViewport();
  await page.locator('[data-menu]').click();
  await expect(plate).toHaveCSS('opacity', '0');
  await page.keyboard.press('Escape');
  await expect(plate).toHaveCSS('opacity', '1');
  await expect(plate).toBeInViewport();
});

test('the first picture moves from the first second, and the sign does not blink', async ({
  page,
}) => {
  // nothing but the page itself: the scene never comes
  await page.route(/\/models\//, () => undefined);
  await page.goto('./');
  const look = (): Promise<{ lean: number; snow: number; blinks: string[]; figures: string[] }> =>
    page.evaluate(() => {
      const at = (s: string): DOMMatrix =>
        new DOMMatrix(getComputedStyle(document.querySelector(s) as Element).transform);
      return {
        lean: at('.still-first img').a,
        snow: at('.flurry i').f,
        blinks: [...document.querySelectorAll('.colon')]
          .filter((e) => e.getAnimations().length)
          .map((e) => (e.closest('h1') ? 'sign' : 'clock')),
        figures: [...document.querySelectorAll('h1 .tick, .clock .tick')].map(
          (e) => getComputedStyle(e, '::before').color,
        ),
      };
    });
  const first = await look();
  await page.waitForTimeout(400);
  const then = await look();
  const waiting = await page.evaluate(() =>
    document.documentElement.classList.contains('arriving'),
  );
  test.skip(!waiting, 'without a graphics card there is nothing to wait for');
  expect(first.lean - then.lean).toBeGreaterThan(0.002);
  expect(then.snow).not.toBeCloseTo(first.snow, 0);
  expect(then.blinks).toEqual(['clock']);
  // the minute before departure is written on both, and can be read on both
  expect(then.figures.length).toBeGreaterThan(1);
  for (const colour of then.figures) expect(colour).toMatch(/^rgb\(/);
});

test('an impatient visitor gets the finished picture at once', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveClass(/live|flat/, { timeout: 30_000 });
  test.skip(await flat(page), 'needs a graphics card');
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
  test.skip(!(await built(page)), 'needs a graphics card');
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

test('a far stop is reached behind the curtain and never by flying there', async ({ page }) => {
  const errors = listen(page);
  await page.goto('./');
  await built(page);
  await page.evaluate(() => {
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
    const look = (): void => {
      if (seen.at(-1) !== scrollY) seen.push(scrollY);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.locator('[data-goto]').nth(4).click();
  await expect(page.locator('html')).toHaveAttribute('data-stop', '4');
  await expect(page.locator('.sign')).not.toHaveClass(/away/);
  // two places and nothing between them
  const places = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(places.length).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('a hand on the wheel takes a started journey back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'there is no wheel on a phone');
  await page.goto('./');
  const html = page.locator('html');
  test.skip(!(await built(page)), 'needs a graphics card');
  await page.locator('[data-goto]').nth(5).click();
  await page.mouse.wheel(0, 40);
  await expect(html).not.toHaveClass(/travels/);
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(200);
  await expect(page.locator('.plate')).not.toHaveClass(/away/);
});

for (const lang of ['', 'ru/'])
  test(`Back returns to the same place on every page, ${lang || 'en/'}`, async ({ page }) => {
    test.setTimeout(90_000);
    const y = (): Promise<number> => page.evaluate(() => Math.round(scrollY));
    for (const path of ['', 'compartments/', 'route/', 'dining/']) {
      await page.goto(`./${lang}${path}${lang ? '' : '?lang=en'}`);
      // a stop that was visited stays in the address long after somebody has scrolled away from it
      if (!path) await page.locator('[data-goto]').nth(1).click();
      if (!path) await expect(page.locator('html')).toHaveAttribute('data-stop', '1');
      for (const share of path ? [0.6] : [0, 0.83]) {
        await page.evaluate(
          (f) =>
            scrollTo({
              top: (document.documentElement.scrollHeight - innerHeight) * f,
              behavior: 'instant',
            }),
          share,
        );
        await page.waitForTimeout(300);
        const left = await y();
        await page.evaluate(() => document.querySelector<HTMLElement>('[data-ticket]')?.click());
        await expect(page).toHaveURL(/booking/);
        await page.goBack();
        await expect(page).not.toHaveURL(/booking/);
        await expect.poll(y).toBe(left);
        await page.waitForTimeout(500);
        expect(await y()).toBe(left);
      }
    }
  });

test('whoever is faster than the scene sees the picture of every stop', async ({ page }) => {
  // the models never come
  await page.route(/\/models\//, () => undefined);
  await page.goto('./');
  const img = page.locator('.still:not(.still-first) img');
  for (const [i, name] of [
    [1, /berth/],
    [3, /pass/],
    [5, /sea/],
  ] as const) {
    await goto(page, i);
    await expect(img).toHaveAttribute('src', name);
    await expect(img).toBeVisible();
  }
  // and after ten seconds nobody waits any more
  await expect(page.locator('html')).toHaveClass(/flat/, { timeout: 15_000 });
  await expect(page.locator('.arrive')).not.toHaveClass(/away/);
});

test('a stop that is not built yet is a still, not another place', async ({ page }) => {
  const errors = listen(page);
  await page.route(/\/models\/room-/, () => undefined);
  await page.goto('./');
  const html = page.locator('html');
  await expect(html).toHaveClass(/live|flat/, { timeout: 60_000 });
  test.skip(await flat(page), 'needs a graphics card');
  await goto(page, 4);
  await expect(html).toHaveClass(/waits/);
  const img = page.locator('.still:not(.still-first) img');
  await expect(img).toHaveAttribute('src', /dawn/);
  await expect(img).toBeVisible();
  await expect(page.locator('[data-advice]')).toBeHidden();
  await goto(page, 0);
  await expect(html).not.toHaveClass(/waits/, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('a plate on the window says what a hand can do, once', async ({ page }) => {
  const errors = listen(page);
  await page.goto('./');
  test.skip(!(await built(page)), 'needs a graphics card');
  const plate = page.locator('[data-advice]');
  await expect(plate).toBeHidden();
  await goto(page, 1);
  await expect(plate).toBeVisible();
  await plate.click();
  await expect(plate).toContainText('lamp');
  await plate.click();
  await expect(plate).toBeHidden();
  await expect(page.locator('[data-lamp]')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await built(page);
  await goto(page, 1);
  await page.waitForTimeout(900);
  await expect(plate).toBeHidden();
  expect(errors).toEqual([]);
});

test('a lit window across the track is a choice', async ({ page }) => {
  await page.goto('./');
  test.skip(!(await built(page)), 'needs a graphics card');
  await goto(page, 2);
  await expect(page.locator('.strip')).not.toHaveClass(/away/);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  // the left window belongs to the seats, wherever the other train has stopped
  await expect(async () => {
    await page.mouse.click(width * (width > height ? 0.16 : 0.04), height * 0.4);
    await expect(page.locator('[name=pick][value=seat]')).toBeChecked({ timeout: 300 });
  }).toPass({ timeout: 8000 });
});

test('the page behind the open timetable stands still', async ({ page, isMobile }) => {
  await page.goto('./');
  await goto(page, 2);
  const at = await page.evaluate(() => scrollY);
  await page.locator('[data-menu]').click();
  await expect(page.locator('dialog.fold')).toHaveClass(/flat-out/);
  if (!isMobile) await page.mouse.wheel(0, 600);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.fold')).not.toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(at);
});

test('sound is silent until asked, and is remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'on a phone the switch is inside the timetable');
  await page.goto('./');
  const button = page.locator('.top [data-sound]');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.goto('./route/');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('a bought berth is remembered on every page, in both languages, until it is given back', async ({
  page,
}) => {
  await page.goto('./booking/');
  await pay(page);
  await expect(page.locator('[data-done]')).toBeVisible({ timeout: 10_000 });
  await page.goto('./');
  const card = page.locator('[data-berth]');
  await expect(card).toContainText('Anna Keller');
  await expect(page.locator('[data-ticket-name]')).toHaveText('Your ticket');
  await expect(page.locator('.arrive h2')).toContainText('Anna');
  await page.reload();
  await expect(card).toContainText('Carriage 5');
  await page.goto('./ru/');
  await expect(card).toContainText('Вагон 5');
  await expect(page.locator('[data-ticket-name]')).toHaveText('Ваш билет');
  // the counter shows the ticket and does not sell it a second time
  await page.locator('[data-ticket]').click();
  await expect(page.locator('[data-printed]')).toContainText('Anna Keller');
  await expect(page.locator('[data-form]')).toBeHidden();
  await page.locator('[data-again]').click();
  await expect(page.locator('[data-form]')).toBeVisible();
  await page.goto('./');
  await expect(card).toBeHidden();
});

test('a wrong address deep inside the Russian pages answers in Russian and leads back', async ({
  page,
}) => {
  const answer = await page.goto('./ru/no/such/halt');
  expect(answer?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('.lost h1')).toBeVisible();
  await page.locator('.lost .punch').click();
  await expect(page).toHaveURL(/\/ru\/$/);
  await expect(page.locator('.stop')).toHaveCount(6);
});

test('turning the screen over keeps the minute of the night', async ({ page }) => {
  await page.goto('./');
  await goto(page, 3);
  await expect(page.locator('html')).toHaveAttribute('data-stop', '3');
  const { width, height } = page.viewportSize() ?? { width: 390, height: 664 };
  await page.setViewportSize({ width: height, height: width });
  await page.waitForTimeout(700);
  await expect(page.locator('html')).toHaveAttribute('data-stop', '3');
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(700);
  await expect(page.locator('html')).toHaveAttribute('data-stop', '3');
  await expect(page.locator('[data-stage]')).toHaveCount(1);
});

test('a lost page keeps its way back after a ticket has been bought', async ({ page }) => {
  await page.goto('./booking/');
  await pay(page);
  await page.goto('./nowhere/');
  await expect(page.locator('.lost .punch')).toBeVisible();
  await expect(page.locator('.lost h1 + p')).toBeVisible();
});

test('a night without room says so under its date and names no price', async ({ page }) => {
  await page.goto('./booking/');
  // the next nights always have a sold-out one among them
  for (let i = 1; i < 60; i++) {
    const day = new Date();
    day.setDate(day.getDate() + i);
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    await page.locator('#date').fill(iso);
    if (await page.locator('[data-pay]').isDisabled()) break;
  }
  await expect(page.locator('[data-pay]')).toBeDisabled();
  await expect(page.locator('.when + .full p')).not.toBeEmpty();
  await expect(page.locator('[data-why]')).toBeVisible();
  await expect(page.locator('[data-sum]')).toBeHidden();
  await expect(page.locator('[data-pay-text]')).not.toContainText('€');
  await page.locator('.full button').click();
  await expect(page.locator('[data-pay]')).toBeEnabled();
  await expect(page.locator('[data-why]')).toBeHidden();
});

test('an allergy reaches the ticket, a slip in the address is called a slip', async ({ page }) => {
  await page.goto('./ru/booking/');
  await page.locator('#food').fill('орехи');
  await page.locator('#name').fill('Анна');
  await page.locator('[data-pay]').click();
  const empty = await page.locator('#email-error').textContent();
  await page.locator('#email').fill('anna@');
  await page.locator('[data-pay]').click();
  await expect(page.locator('#email-error')).not.toBeEmpty();
  await expect(page.locator('#email-error')).not.toHaveText(empty ?? '');
  await page.locator('#email').fill('anna@example.com');
  await page.locator('[data-pay]').click();
  await expect(page.locator('[data-printed]')).toContainText('орехи');
});

test('nothing on the sill or in the table of nights is cut', async ({ page }) => {
  for (const width of [320, 360, 390, 761, 1024, 1512]) {
    await page.setViewportSize({ width, height: width < 700 ? 720 : 830 });
    for (const kind of ['seat', 'four', 'two']) {
      await page.goto(`./ru/route/?kind=${kind}`);
      const cut = await page.locator('.ticket-paper').evaluate((paper) => {
        const r = document.createRange();
        const right = paper.getBoundingClientRect().right;
        return [...paper.querySelectorAll('b, .ticket-row > span')].some((e) => {
          r.selectNodeContents(e);
          return r.getBoundingClientRect().right > right - 4;
        });
      });
      expect(cut, `${width}, ${kind}`).toBe(false);
    }
    await page.goto('./ru/');
    const over = await page.locator('.sheet').evaluate((s) => {
      const pad = parseFloat(getComputedStyle(s).paddingRight);
      const t = s.querySelector('table') as HTMLElement;
      return t.getBoundingClientRect().right - (s.getBoundingClientRect().right - pad);
    });
    expect(over, `table at ${width}`).toBeLessThanOrEqual(1);
  }
});

test('the lamp is offered only where it lights something', async ({ page }) => {
  await page.goto('./');
  const lamp = page.locator('[data-lamp]');
  await expect(lamp).toBeHidden();
  await goto(page, 1);
  await expect(lamp).toBeVisible();
  await expect(lamp).toBeEnabled();
  await goto(page, 5);
  await expect(lamp).toBeHidden();
});

test('the train is under way before there is a scene', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone begins with the whole name');
  await page.route(/\/models\//, () => undefined);
  await page.goto('./');
  const film = page.locator('[data-film]');
  test.skip(!(await page.locator('html.arriving').count()), 'no intro on this machine');
  await expect(film).toHaveClass(/on/);
  await page.waitForTimeout(900);
  expect(await film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.3);
});
