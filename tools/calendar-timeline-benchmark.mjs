import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const frames = () =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const selectors = {
  viewport: '[data-slot=timeline-scroll]',
  row: '[data-slot=timeline-row]',
  tick: '[data-slot=timeline-tick]',
};

async function load(page, url, id, mobile = false, theme = 'light') {
  await page.goto(
    url +
      '/iframe.html?id=data-calendar--' +
      id +
      '&viewMode=story&globals=platform%3A' +
      (mobile ? 'mobile' : 'desktop') +
      '%3Btheme%3A' +
      theme,
    { waitUntil: 'networkidle', timeout: 30_000 },
  );
  await page.locator(selectors.viewport).waitFor();
  await page.evaluate(frames);
}

async function sample(page, url, count, rtl = false) {
  await load(page, url, rtl ? 'timeline-rtl' : 'timeline-scale-' + count);
  const viewport = page.locator(selectors.viewport);
  const metrics = () =>
    viewport.evaluate(
      (el, s) => ({
        rows: el.querySelectorAll(s.row).length,
        ticks: el.querySelectorAll(s.tick).length,
        nodes: el.closest('af-calendar').querySelectorAll('*').length,
        left: Math.round(el.scrollLeft),
        top: Math.round(el.scrollTop),
      }),
      selectors,
    );
  const initial = await metrics();
  assert.ok(initial.rows > 0 && initial.rows <= 14 && initial.ticks <= 18, JSON.stringify(initial));
  assert.ok(rtl ? initial.left < 0 : initial.left > 0, 'scroll logical direction');
  const card = viewport
    .locator('[data-slot=event][data-resource=r0]')
    .filter({ hasText: 'Sesión 1' })
    .first();
  await card.focus();
  await viewport.evaluate((el) => {
    el.scrollTop = 9000;
    el.scrollLeft += el.scrollLeft > 0 ? 2500 : -2500;
  });
  await page.evaluate(frames);
  const middle = await metrics();
  assert.ok(middle.top > 8000 && Math.abs(middle.left) > Math.abs(initial.left) + 1800);
  assert.ok(middle.rows <= 15 && middle.ticks <= 19);
  assert.ok(
    await card.evaluate((el) => el === document.activeElement),
    'lost focus after virtual scroll',
  );
  await viewport.evaluate((el, start) => {
    el.scrollTop = 0;
    el.scrollLeft = start;
  }, initial.left);
  await page.evaluate(frames);
  const drags = [];
  const navigation = [];
  for (let run = 0; run < 5; run++) {
    const b = await card.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 25);
    await page.mouse.down();
    const start = await page.evaluate(() => performance.now());
    await page.mouse.move(b.x + b.width / 2, b.y + 93);
    await page.waitForFunction(() => document.querySelector('[data-dragging=true]'), null, {
      timeout: 3000,
    });
    await page.evaluate(frames);
    drags.push(Math.round((await page.evaluate(() => performance.now())) - start));
    await page.mouse.up();
    for (const direction of ['next', 'previous']) {
      const elapsed = await page.evaluate(async (dir) => {
        const button = document.querySelectorAll('af-calendar-timeline .nav button')[
          dir === 'next' ? 2 : 0
        ];
        const title = document.querySelector('af-calendar-timeline .title strong');
        const before = title.textContent;
        const start = performance.now();
        button.click();
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        );
        if (title.textContent === before) throw Error('Navigation failed');
        return Math.round(performance.now() - start);
      }, direction);
      navigation.push(elapsed);
    }
    await card.waitFor();
  }
  const median = (values) => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const result = {
    count,
    events: count * 50,
    rtl,
    initial,
    middle,
    dragMs: median(drags),
    navigationMs: median(navigation),
    drags,
    navigation,
  };
  console.log(JSON.stringify(result));
  return result;
}

async function touch(browser, url, root, width) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  try {
    await load(page, url, 'resource-timeline', true, width === 390 ? 'dark' : 'light');
    const timeline = page.locator('[data-slot=timeline]');
    const viewport = timeline.locator(selectors.viewport);
    const capture = async (name) => {
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'page overflow ' + width,
      );
      await page.screenshot({
        path: resolve(root, 'data-calendar--touch-timeline-' + name + '-' + width + '.png'),
        fullPage: true,
      });
    };
    await capture('rows');
    const card = timeline.locator('[data-slot=event]').filter({ hasText: 'Trabajo táctico' });
    const box = await card.boundingBox();
    const session = await context.newCDPSession(page);
    const finger = (type, y) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y ? [{ x: box.x + 30, y, id: 1 }] : [],
      });
    await finger('touchStart', box.y + 7);
    for (let offset = 15; offset <= 83; offset += 8) {
      await finger('touchMove', box.y + offset);
      await page.evaluate(frames);
    }
    await page.evaluate(frames);
    await finger('touchEnd');
    await session.detach();
    await timeline
      .locator('[data-resource=sintetico][data-slot=event]')
      .filter({ hasText: 'Trabajo táctico' })
      .waitFor();
    await capture('reassigned');
    await timeline.locator('button[data-scale=week]').tap();
    await timeline.locator('button[data-scale=week][aria-pressed=true]').waitFor();
    const picker = timeline.locator('[data-slot=resource-filter] button').first();
    await picker.tap();
    await page.getByRole('option', { name: /Predio norte/ }).tap();
    await timeline
      .locator('.branch')
      .filter({ hasText: 'Equipo técnico' })
      .waitFor({ state: 'hidden' });
    await page.evaluate(frames);
    await capture('group');
    await picker.tap();
    await page.getByRole('option', { name: /Cancha 2/ }).tap();
    await timeline.locator('.branch').waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 844, height: width });
    await page.evaluate(frames);
    const ids = await viewport
      .locator('[data-slot=timeline-row]')
      .evaluateAll((rows) => [...new Set(rows.map((r) => r.dataset.resource))]);
    assert.deepEqual(ids, ['sintetico']);
    assert.ok(await viewport.locator('[data-date="2026-08-12"]').count(), 'lost date');
    await page.setViewportSize({ width, height: 844 });
    await timeline.locator('button[data-layout=date-first]').tap();
    await page.evaluate(frames);
    await timeline.locator('button[data-layout=date-first][aria-pressed=true]').waitFor();
    await capture('columns');
    console.log('Touch passed: ' + width);
  } catch (error) {
    await page.screenshot({
      path: resolve(root, 'data-calendar--touch-timeline-failure.png'),
      fullPage: true,
    });
    throw error;
  } finally {
    await context.close();
  }
}

export async function measureCalendarTimeline(browser, url, root) {
  await mkdir(root, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(8000);
  try {
    const results = [];
    results.push(await sample(page, url, 200));
    results.push(await sample(page, url, 400));
    assert.equal(results[0].middle.rows, results[1].middle.rows);
    assert.equal(results[0].initial.nodes, results[1].initial.nodes);
    results.push(await sample(page, url, 200, true));
    await writeFile(
      resolve(root, 'calendar-timeline.json'),
      JSON.stringify({ chromium: browser.version(), results }, null, 2),
    );
  } finally {
    await page.close();
  }
  for (const width of [320, 390, 430]) await touch(browser, url, root, width);
}
