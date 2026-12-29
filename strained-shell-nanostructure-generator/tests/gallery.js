/* The gallery: every example has a picture, the filter works, a click loads the example. */
'use strict';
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
  check('no script errors', !errors.length, errors.join('\n'));
  await browser.close();
});
