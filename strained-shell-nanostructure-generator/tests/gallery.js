/* The gallery: every example has a picture, the filter works, a click loads the example. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { open, run } = require('./browser.js');

run(async check => {
  const { browser, page, errors } = await open();
  const all = await page.evaluate(() => Object.values(EXAMPLES).flatMap(Object.keys).length);
  await page.click('#browse');
  const count = () => page.locator('#gallery [data-example]').count();
  check('all examples are there', (await count()) === all, `${await count()} of ${all}`);
  const missing = await page.evaluate(async () => {
    const lost = [];
    for (const { src } of document.querySelectorAll('#gallery img')) {
      const i = new Image();
      i.src = src;
      await i.decode().catch(() => lost.push(src.split('/').pop()));
    }
    return lost;
  });
  check('all have a picture', !missing.length, missing.join());
  await page.click('#gallery [data-rod="100"]');
  const some = await count();
  check('filter by rod direction', some > 0 && some < all, some);
  await page.click('[data-example="100:slanted"]');
  const now = await page.evaluate(() => [dir, shape, $('gallery').open].join());
  check('a click loads the example', now === '100,slanted,false', now);
  // Own drawings: keep, name, download all, delete, upload again.
  const own = () => page.locator('#gallery [data-own]').count();
  await page.waitForTimeout(500);
  const kept = await page.evaluate(() => JSON.stringify(Design.pack(designNow())));
  await page.click('#relaxedFig [data-keep]');
  await page.click('#models');
  await page.click('#gallery [data-rod=""]');
  check('a model put in appears with its picture', (await own()) === 1 && (await page.locator('.own img').count()) === 1);
  await page.fill('[data-name="0"]', 'A <b>"gear"</b>');
  await page.press('[data-name="0"]', 'Tab');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-all]')]);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ring-')), 'mine.json');
  await download.saveAs(file);
  await page.reload();
  await page.waitForFunction(() => typeof sys !== 'undefined' && sys);
  await page.evaluate(() => document.querySelector('[data-tab=rings]').click());
  await page.click('#models');
  check('it survives a reload', (await own()) === 1);
  await page.click('[data-drop="0"]');
  check('one click does not delete', (await own()) === 1);
  await page.click('[data-drop="0"]');
  check('the second one does', (await own()) === 0);
  await page.setInputFiles('#mineFile', [file, __filename]);
  await page.waitForFunction(() => /added/.test($('mineSays').textContent));
  const says = await page.evaluate(() => $('mineSays').textContent);
  check('upload', says === '1 added, 1 not readable.', says);
  check('the name comes back as text', (await page.inputValue('[data-name="0"]')) === 'A <b>"gear"</b>');
  await page.setInputFiles('#mineFile', file);
  await page.waitForFunction(() => /already/.test($('mineSays').textContent));
  check('the same file twice adds nothing', (await own()) === 1);
  await page.evaluate(() => openExample('110', 'thin'));
  await page.click('[data-own="0"]');
  await page.waitForTimeout(500);
  const again = await page.evaluate(() => JSON.stringify(Design.pack(designNow())));
  check('it opens as it was', again === kept, again.slice(0, 300) + kept.slice(0, 300));
  await page.goto(page.url().split('#')[0]);
  await page.goto(page.url().split('#')[0] + '#110-lantern');
  await page.reload();
  await page.waitForFunction(() => typeof sys !== 'undefined' && sys);
  await page.waitForTimeout(500);
  const linked = await page.evaluate(() => [dir, shape, !!$('relaxedFig').offsetParent, scrollY > 0].join());
  check('a link opens an example', linked === '110,lantern,true,true', linked);
  // The address names the open example and forgets it after a change.
  const address = () => page.evaluate(() => location.hash);
  const wait = () => page.waitForTimeout(700);
  check('address after a link', (await address()) === '#110-lantern', await address());
  const lost = [];
  for (const [d, k] of await page.evaluate(() => Object.keys(DIRNAME).flatMap(d => Object.keys(EXAMPLES[d]).map(k => [d, k])))) {
    await page.evaluate(([d, k]) => openExample(d, k), [d, k]);
    await page.waitForTimeout(150);
    if ((await address()) !== `#${d}-${k}`) lost.push(`${d}-${k}: ${await address()}`);
  }
  check('every example shows its address', !lost.length, lost.join());
  await page.click('#browse');
  await page.click('[data-example="110:gear"]');
  await wait();
  check('address after a click in the gallery', (await address()) === '#110-gear', await address());
  await page.click('[data-tab=pairs]');
  const inPairs = await address();
  await page.click('[data-tab=rings]');
  check('address follows the tabs', [inPairs, await address()].join() === '#pairs,#110-gear', [inPairs, await address()].join());
  await page.evaluate(() => {
    $('patch').value = 'none';
    $('patch').dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait();
  check('no example in the address after a change', (await address()) === '#rings', await address());
  await page.evaluate(() => (location.hash = '#110-gear-Si'));
  await wait();
  check(
    'a pasted link opens, with its crystal',
    (await page.evaluate(() => [dir, shape, mat, location.hash].join())) === '110,gear,Si,#110-gear-Si',
    await address()
  );
  await page.evaluate(() => (location.hash = '#110-year'));
  await wait();
  await page.evaluate(() => (location.hash = '#110-gear'));
  await wait();
  check('diamond again without a crystal in the link', (await page.evaluate(() => [shape, mat].join())) === 'gear,C');
  // From Pairs to a moving pair on the Rings page and back with the browser.
  await page.click('[data-tab=pairs]');
  await wait();
  await page.selectOption('#pairList', 'worm');
  await wait();
  const jumped = await address();
  await page.goBack();
  await wait();
  const returned = [await address(), await page.isVisible('#pairs')].join();
  check('address on the way from Pairs and back', [jumped, returned].join() === '#110-worm,#pairs,true', [jumped, returned].join());
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
