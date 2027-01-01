// Touch screens: a swipe over a 3D view scrolls the page until the view is tapped, then it turns the part. The sketch draws only after a tap, too.
'use strict';
const { chromium, devices } = require('playwright');
const path = require('path');
const { run } = require('./browser.js');

const swipes = async (check, browser, hash, id, colour) => {
  const context = await browser.newContext(devices['Pixel 7']);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const folder = process.env.TOOL || path.join(__dirname, '..');
  await page.goto('file://' + path.resolve(folder, 'index.html') + '#' + hash);
  await page.waitForTimeout(4000);
  if (colour) await page.selectOption('#colour', colour);
  if (colour) await page.waitForTimeout(2000);
  if (id === 'flat') await page.click('[data-what=both]');
  if (id === 'flat') await page.waitForTimeout(3000);
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
  const centre = () =>
    page.evaluate(k => {
      const r = document.getElementById(k).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, id);
  await page.evaluate(k => document.getElementById(k).scrollIntoView({ block: 'center' }), id);
  await page.waitForTimeout(500);
  const state = () => page.evaluate(`[scrollY, document.getElementById('${id}').parentElement.classList.contains('free')]`);
  const picture = async () => {
    const [x, y] = await centre();
    return (await page.screenshot({ clip: { x: x - 100, y: y - 60, width: 200, height: 120 } })).toString('base64');
  };
  // Gives what the swipe did: whether the page moved and whether the part turned.
  const swipe = async () => {
    const [x, y] = await centre();
    const was = await state(),
      before = await picture();
    await touch('touchStart', [[x, y]]);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', [[x, y - 10 * i]]);
      await page.waitForTimeout(20);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(600);
    const now = await state();
    return { page: Math.abs(now[0] - was[0]) > 20, turned: before !== (await picture()), free: now[1] };
  };
  const hint = () =>
    page.evaluate(k => getComputedStyle(document.getElementById(k).parentElement.querySelector('.tapHint')).display !== 'none', id);

  check(`${id}: hint shows at first`, await hint());
  if (process.env.PICTURE) await page.screenshot({ path: `${process.env.PICTURE}-${id}-1.png` });
  let did = await swipe();
  check(`${id}: a swipe scrolls the page at first`, did.page && !did.free, JSON.stringify(did));
  await page.touchscreen.tap(...(await centre()));
  if (process.env.PICTURE) await page.screenshot({ path: `${process.env.PICTURE}-${id}-2.png` });
  did = await swipe();
  check(`${id}: after a tap it turns the part`, !did.page && did.turned && did.free && !(await hint()), JSON.stringify(did));
  const [x, y] = await centre();
  const top = await page.evaluate(k => document.getElementById(k).getBoundingClientRect().top, id);
  await page.touchscreen.tap(x, top - 12);
  await page.waitForTimeout(200);
  did = await swipe();
  check(`${id}: after a tap elsewhere it scrolls again`, did.page && !did.free, JSON.stringify(did));
  check(`${id}: no script errors`, !errors.length, errors.join('\n'));
  await context.close();
};

// The sketch: a swipe scrolls the page and draws nothing until the sketch is tapped. Its tools and arrows do not end the drawing.
const draws = async (check, browser, id) => {
  const context = await browser.newContext(devices['Pixel 7']);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const folder = process.env.TOOL || path.join(__dirname, '..');
  await page.goto('file://' + path.resolve(folder, 'index.html') + '#110-gear');
  await page.waitForTimeout(4000);
  if (id === 'tiled') await page.evaluate(() => (document.getElementById('tileBox').open = true));
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
  const show = () => page.evaluate(k => document.getElementById(k).scrollIntoView({ block: 'center' }), id);
  const centre = () =>
    page.evaluate(k => {
      const r = document.getElementById(k).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, id);
  const state = () =>
    page.evaluate(
      k => [scrollY, [...sites.keys()].sort().join(' '), document.getElementById(k).parentElement.classList.contains('free'), pan.join()],
      id
    );
  const swipe = async () => {
    await show();
    await page.waitForTimeout(400);
    const [x, y] = await centre(),
      was = await state();
    await touch('touchStart', [[x, y]]);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', [[x, y - 10 * i]]);
      await page.waitForTimeout(20);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(600);
    const now = await state();
    return { page: Math.abs(now[0] - was[0]) > 20, drawn: now[1] !== was[1], free: now[2], moved: now[3] !== was[3] };
  };
  await show();
  await page.waitForTimeout(400);
  if (process.env.PICTURE) await page.screenshot({ path: `${process.env.PICTURE}-${id}-1.png` });
  let did = await swipe();
  check(`${id}: a swipe scrolls the page and draws nothing at first`, did.page && !did.drawn && !did.free, JSON.stringify(did));
  await show();
  const before = (await state())[1];
  await page.touchscreen.tap(...(await centre()));
  await page.waitForTimeout(300);
  check(`${id}: the first tap draws nothing`, (await state())[1] === before && (await state())[2]);
  if (process.env.PICTURE) await page.screenshot({ path: `${process.env.PICTURE}-${id}-2.png` });
  did = await swipe();
  check(`${id}: after a tap it draws`, !did.page && did.drawn && did.free, JSON.stringify(did));
  // Two fingers: the first one lands on the drawing a moment earlier and must leave nothing behind.
  const pinch = async () => {
    await show();
    await page.waitForTimeout(400);
    const [x, y] = await centre(),
      look = () => page.evaluate(() => [view, pan[0], pan[1], past.length, [...sites].map(([k, v]) => k + v.el).join(' ')]),
      was = await look();
    await touch('touchStart', [[x - 30, y]]);
    await page.waitForTimeout(60);
    await touch('touchStart', [[x - 30, y], [x + 30, y]]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [[x - 30 - 5 * i + 2 * i, y], [x + 30 + 5 * i + 2 * i, y]]);
    await touch('touchEnd', [[x - 54, y]]);
    await touch('touchMove', [[x - 60, y - 30]]);
    await touch('touchEnd', []);
    await page.waitForTimeout(300);
    const now = await look();
    return { zoom: was[0] / now[0], pan: now[1] - was[1], same: now[3] === was[3] && now[4] === was[4] };
  };
  let two = await pinch();
  check(`${id}: two fingers zoom and pan and draw nothing`, Math.abs(two.zoom - 7 / 3) < 0.1 && two.pan < -0.5 && two.same, JSON.stringify(two));
  await page.click('#fit');
  await page.tap('#hand');
  did = await swipe();
  check(`${id}: after a tool is chosen it still works, here Move`, !did.page && did.moved && !did.drawn && did.free, JSON.stringify(did));
  await page.tap('#rub');
  await page.evaluate(() => document.querySelector('h1').scrollIntoView());
  await page.touchscreen.tap(
    ...(await page.evaluate(() => (r => [r.x + 5, r.y + 5])(document.querySelector('h1').getBoundingClientRect())))
  );
  did = await swipe();
  check(`${id}: after a tap elsewhere it scrolls again`, did.page && !did.drawn && !did.free, JSON.stringify(did));
  two = await pinch();
  check(`${id}: two fingers also work without the tap`, Math.abs(two.zoom - 7 / 3) < 0.1 && two.same, JSON.stringify(two));
  check(`${id}: no script errors`, !errors.length, errors.join('\n'));
  await context.close();
};

run(async check => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all([
    draws(check, browser, 'sketch'),
    draws(check, browser, 'tiled'),
    swipes(check, browser, '110-gear', 'relaxed'),
    swipes(check, browser, 'rings', 'flat'),
    swipes(check, browser, 'pairs', 'two'),
    swipes(check, browser, 'rings', 'film', 'out')
  ]);
  await browser.close();
});
